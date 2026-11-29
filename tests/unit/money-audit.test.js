// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
// Security audit, Phase 4 (money), second pass: docs/audit/2026-11/FINDINGS.md P4-07, P4-09, P4-10.
const test = require('node:test');
const assert = require('node:assert');
const { fakeDb } = require('./_fake-db.js');
const { roomAccess } = require('../../api/_lib/plan.js');
const E = require('../../api/_lib/entitlements.js');

const NOW = Date.parse('2026-12-01T12:00:00Z');

test('P4-09: a room opens on its own entitlement, not on another plan the learner pays for', () => {
  assert.strictEqual(roomAccess([{ status: 'active', ends_at: null }], null, NOW), true);
  assert.strictEqual(roomAccess([{ status: 'active', ends_at: '2026-12-20T00:00:00Z' }], null, NOW), true);
  assert.strictEqual(roomAccess([{ status: 'active', ends_at: '2026-11-20T00:00:00Z' }], null, NOW), false);
  assert.strictEqual(roomAccess([{ status: 'pending_room' }], null, NOW), true, 'start-day charge in flight');
  for (const s of ['paused', 'ended', 'refunded']) assert.strictEqual(roomAccess([{ status: s }], { stripe_subscription_status: 'active' }, NOW), false, s);
  assert.strictEqual(roomAccess([], { stripe_subscription_status: 'active' }, NOW), false, 'an app subscription does not open a pack room');
  assert.strictEqual(roomAccess([], { plan_given_until: '2027-01-01T00:00:00Z' }, NOW), true, 'a plan the admin gave still does');
});

test('P4-09: join-session checks the room\'s own entitlement for room classes', () => {
  const src = require('fs').readFileSync(require.resolve('../../api/join-session.js'), 'utf8');
  assert.match(src, /session\.cohorts\?\.product_key/);
  assert.match(src, /roomAccess\(roomEnts, studentProfile\)/);
  assert.match(src, /product_key, teacher_profiles/, 'the session query loads the cohort\'s product_key');
});

function ctxOf(tables, extra) {
  const told = [];
  const rpcs = {
    tutor_add_credit: (a) => { tables.ledger = (tables.ledger || []).concat(a); return { data: a.p_seconds, error: null }; },
    sync_access: () => ({ data: null, error: null }),
  };
  const stripe = Object.assign({
    subscriptions: { retrieve: async (id) => (extra.subs || {})[id], cancel: async () => ({}) },
    paymentIntents: { create: async (p) => ({ id: 'pi_9', status: extra.piStatus || 'succeeded', amount: p.amount, metadata: p.metadata }) },
  }, extra.stripe || {});
  return { told, ctx: { sb: fakeDb(tables, rpcs), stripe, markerSecret: 's',
    notify: { paymentFailed: async (u, i) => { told.push(['learner', u, i]); }, owner: async (s) => { told.push(['owner', s]); } } } };
}
const ev = (type, object, prev) => ({ id: 'evt_' + Math.random(), type, data: { object, previous_attributes: prev } });

test('P4-10: a failed first payment of a reserved pack is marked, so its seat is released after 3 days', async () => {
  const tables = { entitlements: [{ id: 'e1', user_id: 'u1', status: 'pending_room', stripe_subscription_id: 'sub_1', payment_failed_at: null }], student_profiles: [] };
  const sub = { id: 'sub_1', status: 'past_due', metadata: { type: 'pricing_v2' } };
  const { ctx, told } = ctxOf(tables, { subs: { sub_1: sub } });
  await E.processEvent(ctx, ev('invoice.payment_failed', { id: 'in_1', subscription: 'sub_1', subscription_details: { metadata: { type: 'pricing_v2' } } }));
  assert.ok(tables.entitlements[0].payment_failed_at);
  assert.strictEqual(told[0][0], 'learner');
});

test('P4-10: an upfront start-day payment that neither succeeds nor errors is marked failed', async () => {
  const ent = { id: 'aaaaaaaa-0000-4000-8000-000000000009', user_id: 'u1', product_key: 'level_en', variant: 'list', band: 'B', currency: 'eur', cadence: 'upfront',
    status: 'pending_room', stripe_payment_method_id: 'pm_1', payment_failed_at: null };
  const tables = { entitlements: [ent], student_profiles: [{ user_id: 'u1', stripe_customer_id: 'cus_1' }],
    price_book: [{ product_key: 'level_en', band: 'B', variant: 'list', cadence: 'upfront', currency: 'eur', unit_amount: 16999, stripe_price_id: 'p', active: true }] };
  const { ctx } = ctxOf(tables, { piStatus: 'requires_action' });
  const r = await E.startPack(ctx, ent, new Date(Date.now() + 5 * 86400000));
  assert.strictEqual(r.status, 'needs_action');
  assert.ok(tables.entitlements[0].payment_failed_at);
});

test('P4-07: each partial refund takes back only its own share of the minutes', async () => {
  assert.strictEqual(E.refundShare({ amount: 1000, amount_refunded: 500 }, { amount_refunded: 0 }), 0.5);
  assert.strictEqual(E.refundShare({ amount: 1000, amount_refunded: 750 }, { amount_refunded: 500 }), 0.25);
  assert.strictEqual(E.refundShare({ amount: 1000, amount_refunded: 1000 }, undefined), 1);
  const tables = { quotes: [{ id: 'q1', user_id: 'u1', product_key: 'minutes_120', stripe_invoice_id: 'in_m', entitlement_id: null }],
    entitlements: [], student_profiles: [{ id: 'sp1', user_id: 'u1' }] };
  const { ctx } = ctxOf(tables, {});
  await E.processEvent(ctx, ev('charge.refunded', { id: 'ch_1', invoice: 'in_m', amount: 1000, amount_refunded: 500 }, { amount_refunded: 0 }));
  await E.processEvent(ctx, ev('charge.refunded', { id: 'ch_1', invoice: 'in_m', amount: 1000, amount_refunded: 750 }, { amount_refunded: 500 }));
  assert.deepStrictEqual(tables.ledger.map((x) => x.p_seconds), [-3600, -1800]);
});
