/**
 * Whether a student's plan is active: an active Stripe subscription, or a plan
 * an admin gave without payment that has not ended yet (plan_given_until).
 * Keep in step with public.can_join_waitlist() and public.tutor_plan_allowance().
 */
function planActive(profile, now) {
  if (!profile) return false;
  if (profile.stripe_subscription_status === 'active') return true;
  const until = profile.plan_given_until ? Date.parse(profile.plan_given_until) : NaN;
  const at = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.now();
  return Number.isFinite(until) && until > at;
}

/**
 * Whether a learner may join a class of a room (a cohort with a product_key: packs, open classes, company rooms).
 * The room's own entitlement decides, not "some plan is active": an active one, or one still waiting for its first
 * charge (pending_room, the start-day payment in flight or within its 3 days). A paused, ended or refunded
 * entitlement does not open the room even when the learner pays for something else, such as the app (security audit
 * P4-09). A plan an admin gave (plan_given_until) still does.
 * ents: the learner's entitlements for this cohort ({ status, ends_at }).
 */
function roomAccess(ents, profile, now) {
  const at = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.now();
  for (const e of ents || []) {
    if (!e) continue;
    if (e.status === 'pending_room') return true;
    if (e.status === 'active' && (!e.ends_at || Date.parse(e.ends_at) > at)) return true;
  }
  const until = profile && profile.plan_given_until ? Date.parse(profile.plan_given_until) : NaN;
  return Number.isFinite(until) && until > at;
}

module.exports = { planActive, roomAccess };
