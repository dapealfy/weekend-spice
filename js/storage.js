/* =====================================================================
   SPIN THE SPICE — Storage
   Single localStorage key holds all app state. Includes:
     - completed[]:    {id, date, rating, note}
     - history[]:      challenge ids in completion order (for never-repeat)
     - streak:         {current, longest, lastWeekendISO}
     - filters:        {duration, budget, social, location}
     - settings:       {darkMode, wheelSpins}
     - weeklyLog:      { [yyyy-ww]: { challengeId, completedAt } }
   ===================================================================== */

const STORAGE_KEY = 'spin-the-spice:v1';

const DEFAULT_STATE = {
  completed: [],
  history: [],
  streak: { current: 0, longest: 0, lastWeekendISO: null },
  filters: {
    duration: 'any',  // any | short | half | full
    budget: 'any',    // any | free | low | med | high
    social: 'any',    // any | solo | duo | group
    location: 'any'   // any | home | outdoor
  },
  settings: {
    darkMode: false,
    totalSpins: 0
  },
  weeklyLog: {}
};

const Store = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      // shallow-merge with defaults to tolerate older versions
      return mergeDefaults(parsed, DEFAULT_STATE);
    } catch (e) {
      console.warn('[spin-the-spice] storage corrupt, resetting', e);
      return clone(DEFAULT_STATE);
    }
  },

  save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('[spin-the-spice] could not save state', e);
    }
  },

  reset() {
    localStorage.removeItem(STORAGE_KEY);
    return clone(DEFAULT_STATE);
  },

  // ---------- high-level helpers ----------
  addCompleted(state, { id, rating = null, note = '' }) {
    const now = new Date();
    const entry = {
      id,
      date: now.toISOString(),
      rating,
      note
    };
    state.completed.push(entry);
    state.history.push(id);

    const weekKey = isoWeekKey(now);
    state.weeklyLog[weekKey] = {
      challengeId: id,
      completedAt: now.toISOString()
    };

    // update streak
    updateStreak(state, now);

    Store.save(state);
    return entry;
  },

  setFilter(state, key, value) {
    state.filters[key] = value;
    Store.save(state);
  },

  setDarkMode(state, on) {
    state.settings.darkMode = !!on;
    document.documentElement.classList.toggle('dark', !!on);
    Store.save(state);
  },

  bumpSpinCount(state) {
    state.settings.totalSpins = (state.settings.totalSpins || 0) + 1;
    Store.save(state);
  },

  exportJSON(state) {
    return JSON.stringify(state, null, 2);
  },

  importJSON(state, jsonString) {
    try {
      const incoming = JSON.parse(jsonString);
      return mergeDefaults(incoming, DEFAULT_STATE);
    } catch (e) {
      throw new Error('Invalid JSON');
    }
  }
};

// ---------- internal helpers ----------
function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function mergeDefaults(loaded, defaults) {
  const out = clone(defaults);
  for (const k of Object.keys(loaded || {})) {
    if (loaded[k] && typeof loaded[k] === 'object' && !Array.isArray(loaded[k])) {
      out[k] = { ...out[k], ...loaded[k] };
    } else {
      out[k] = loaded[k];
    }
  }
  return out;
}

function isoWeekKey(date) {
  // ISO week: yyyy-Www
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

function updateStreak(state, now) {
  const s = state.streak;
  if (!s.lastWeekendISO) {
    s.current = 1;
    s.longest = Math.max(s.longest, 1);
    s.lastWeekendISO = now.toISOString();
    return;
  }
  const last = new Date(s.lastWeekendISO);
  const lastKey = isoWeekKey(last);
  const nowKey = isoWeekKey(now);
  if (lastKey === nowKey) {
    // already counted this weekend — no streak change
    return;
  }
  // was last weekend within 1 week gap? then continue, else reset
  const diffDays = (now - last) / 86400000;
  if (diffDays <= 8) {
    s.current += 1;
  } else {
    s.current = 1;
  }
  s.longest = Math.max(s.longest, s.current);
  s.lastWeekendISO = now.toISOString();
}

window.SpiceStore = Store;
window.SpiceDefaults = DEFAULT_STATE;
