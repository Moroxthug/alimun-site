/**
 * The free limit (docs/APP_PLAN.md, owner's decisions of 12 Nov 2026): what a free account may use, online and
 * offline. scripts/split-material.js cuts the public files to this at deploy time; api/material.js serves the rest
 * to learners with an active plan, approved teachers and admins.
 */
const FREE = {
  bookUnits: 3,       // the first 3 units of every course book
  libraryPieces: 0,   // owner, 7 Dec 2026 ("a couple units and exercises, the free minutes of tutor, and that's it"): no library texts
  practiceBlocks: 3,  // the first 3 exercise kinds of every "Every kind of exercise" set
  testPapers: 0,      // owner, 7 Dec 2026: no mock test papers
  classLessons: 0,    // owner, 7 Dec 2026: the class lessons (teachers' plans and board pages) only for teachers and learners with a place
};

module.exports = { FREE };
