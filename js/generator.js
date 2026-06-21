/* =====================================================================
   SPIN THE SPICE — Generator
   Picks a challenge that:
     1) matches user filters (or any, if filter is 'any')
     2) hasn't been done in the last RECENT_WINDOW completions
     3) balances categories (less-recently-picked categories weighted higher)
     4) optionally applies a "twist" (constraint overlay) from the challenge's twists[]
   ===================================================================== */

const RECENT_WINDOW = 30;        // exclude challenges done in the last N completions
const BALANCE_WEIGHT = 0.6;      // 0 = pure random, 1 = strongly favor underused categories
const CATEGORY_FORCE_BIAS = 0.7; // prob we honor a wheel-spun category, vs override

const SpiceGen = {
  // Pick a challenge given filters + history.
  // If preferredCategory provided (from wheel spin), honor it ~70% of the time.
  pick(filters, history, preferredCategory = null) {
    const pool = window.CHALLENGES || [];
    if (!pool.length) return null;

    const recentIds = new Set(history.slice(-RECENT_WINDOW));
    const filtered = pool.filter(c => matchesFilters(c, filters));

    let candidates = filtered.filter(c => !recentIds.has(c[0]));
    if (!candidates.length) candidates = filtered; // recycle if exhausted
    if (!candidates.length) return null;

    // category preference
    let narrowed = candidates;
    if (preferredCategory && Math.random() < CATEGORY_FORCE_BIAS) {
      const inCat = candidates.filter(c => c[2] === preferredCategory);
      if (inCat.length) narrowed = inCat;
    }

    // balanced category weighting
    const categoryCounts = countByCategory(history, pool);
    const weights = narrowed.map(c => {
      const cat = c[2];
      const usage = categoryCounts[cat] || 0;
      const avg = averageCount(categoryCounts);
      // underused categories get a boost; overused get reduced
      const ratio = avg > 0 ? usage / avg : 1;
      // map ratio → weight in roughly [0.5, 1.6]
      const w = 1.6 - Math.min(1.1, ratio * BALANCE_WEIGHT);
      return Math.max(0.3, w);
    });

    const pick = weightedPick(narrowed, weights);
    return pick ? withTwist(pick) : null;
  },

  // Apply an explicit twist (e.g., "do it phone-free") to a challenge
  applyTwist(challenge, twistText) {
    if (!challenge || !twistText) return challenge;
    const c = challenge.slice();
    c[9] = c[9].slice();            // copy steps
    c[9].unshift(`🎲 Twist: ${twistText}`);
    return c;
  },

  // Compute a fun 1-line preview that includes a possible twist
  previewLine(challenge) {
    if (!challenge) return '';
    const twists = challenge[10] || [];
    if (!twists.length) return '';
    const t = twists[Math.floor(Math.random() * twists.length)];
    return `🎲 Twist idea: ${t}`;
  }
};

function matchesFilters(c, f) {
  if (!f) return true;
  // c indices: 4=duration, 5=budget, 6=social, 7=location
  if (f.duration && f.duration !== 'any' && c[4] !== f.duration) {
    // 'short'/'half'/'full' strict; allow 'short' challenges when filter 'any'
    if (c[4] !== f.duration) return false;
  }
  if (f.budget && f.budget !== 'any' && c[5] !== f.budget) return false;
  if (f.social && f.social !== 'any') {
    if (c[6] !== f.social && c[6] !== 'any') return false;
  }
  if (f.location && f.location !== 'any') {
    if (c[7] !== f.location && c[7] !== 'any') return false;
  }
  return true;
}

function countByCategory(history, pool) {
  const counts = Object.create(null);
  const idIndex = Object.create(null);
  for (const c of pool) idIndex[c[0]] = c[2];
  for (const id of history) {
    const cat = idIndex[id];
    if (cat) counts[cat] = (counts[cat] || 0) + 1;
  }
  return counts;
}

function averageCount(counts) {
  const vals = Object.values(counts);
  if (!vals.length) return 0;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function weightedPick(items, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function withTwist(challenge) {
  // 25% chance to auto-apply a twist as a visible overlay
  const twists = challenge[10] || [];
  if (!twists.length || Math.random() > 0.25) return challenge;
  return SpiceGen.applyTwist(challenge, twists[Math.floor(Math.random() * twists.length)]);
}

window.SpiceGen = SpiceGen;
