/* =====================================================================
   SPIN THE SPICE — Challenge Aggregator
   Loads all 3 pool files (must be loaded BEFORE this file) and exposes
   a single window.CHALLENGES array + helper index.
   ===================================================================== */

(function () {
  const all = []
    .concat(window.CHALLENGES_A || [])
    .concat(window.CHALLENGES_B || [])
    .concat(window.CHALLENGES_C || []);

  window.CHALLENGES = all;

  // Build a quick lookup by id and by category
  window.CHALLENGES_BY_ID = Object.create(null);
  window.CHALLENGES_BY_CATEGORY = Object.create(null);

  for (const c of all) {
    const [id, , category] = c;
    window.CHALLENGES_BY_ID[id] = c;
    if (!window.CHALLENGES_BY_CATEGORY[category]) {
      window.CHALLENGES_BY_CATEGORY[category] = [];
    }
    window.CHALLENGES_BY_CATEGORY[category].push(c);
  }

  if (all.length < 70) {
    console.warn('[spin-the-spice] Challenge pool is small:', all.length);
  } else {
    console.log('[spin-the-spice] Loaded', all.length, 'challenges across',
      Object.keys(window.CHALLENGES_BY_CATEGORY).length, 'categories');
  }
})();
