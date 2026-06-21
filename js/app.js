/* =====================================================================
   SPIN THE SPICE — App glue
   Wires UI + generator + storage. No business logic for rendering here.
   ===================================================================== */

(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const els = {};
  let state = null;
  let currentChallenge = null;
  let isSpinning = false;

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    state = window.SpiceStore.load();
    cacheElements();
    applyDarkMode(state.settings.darkMode);

    buildWheel();
    renderFilters();
    renderHistory();
    renderStats();
    wireGlobalHandlers();
  }

  // ---------- boot ----------
  function cacheElements() {
    els.wheelMount = $('#wheel-mount');
    els.challengeHost = $('#challenge-host');
    els.historyHost = $('#history-host');
    els.stats = $('#stats');
    els.filters = $('#filters');
    els.spinCount = $('#spin-count');
    els.streak = $('#streak');
    els.done = $('#done-count');
    els.darkToggle = $('#dark-toggle');
    els.completeModal = $('#complete-modal');
    els.modalRating = $('#modal-rating');
    els.modalNote = $('#modal-note');
    els.modalSave = $('#modal-save');
    els.modalSkip = $('#modal-skip');
  }

  function buildWheel() {
    const wheel = window.SpiceUI.buildWheel(els.wheelMount);
    wheel.addEventListener('spin-start', onSpinRequest);
  }

  function renderFilters() {
    const f = state.filters;
    els.filters.innerHTML = `
      <div class="filter">
        <label for="f-duration">Time</label>
        <select id="f-duration">
          ${opt('any','any time')}${opt('short','<1 hr',f.duration)}${opt('half','half day',f.duration)}${opt('full','full day',f.duration)}
        </select>
      </div>
      <div class="filter">
        <label for="f-budget">Budget</label>
        <select id="f-budget">
          ${opt('any','any')}${opt('free','free',f.budget)}${opt('low','<$5',f.budget)}${opt('med','$',f.budget)}${opt('high','$$$',f.budget)}
        </select>
      </div>
      <div class="filter">
        <label for="f-social">Crew</label>
        <select id="f-social">
          ${opt('any','any')}${opt('solo','solo',f.social)}${opt('duo','duo',f.social)}${opt('group','group',f.social)}
        </select>
      </div>
      <div class="filter">
        <label for="f-location">Place</label>
        <select id="f-location">
          ${opt('any','any')}${opt('home','home',f.location)}${opt('outdoor','outdoor',f.location)}
        </select>
      </div>
    `;
    $$('select', els.filters).forEach(sel => {
      sel.addEventListener('change', () => {
        const key = sel.id.replace('f-', '');
        window.SpiceStore.setFilter(state, key, sel.value);
        window.SpiceUI.toast(`Filter: ${sel.options[sel.selectedIndex].text}`);
      });
    });
  }

  function renderStats() {
    els.spinCount.textContent = state.settings.totalSpins || 0;
    els.streak.textContent = `🔥 ${state.streak.current}`;
    els.done.textContent = state.completed.length;
  }

  function renderHistory() {
    window.SpiceUI.renderHistory(state, els.historyHost);
  }

  function wireGlobalHandlers() {
    els.darkToggle.addEventListener('click', () => {
      const next = !state.settings.darkMode;
      applyDarkMode(next);
      state.settings.darkMode = next;
      window.SpiceStore.save(state);
    });

    // delegated: any reshuffle button inside challenge card
    els.challengeHost.addEventListener('click', (e) => {
      const reshuffleBtn = e.target.closest('[data-action="reshuffle"]');
      if (reshuffleBtn) {
        pickAndShow(/*honorWheel=*/false);
        return;
      }
      const completeBtn = e.target.closest('[data-action="complete"]');
      if (completeBtn && !completeBtn.disabled) {
        openCompleteModal();
      }
    });

    // modal handlers
    els.modalSave.addEventListener('click', onCompleteSave);
    els.modalSkip.addEventListener('click', closeCompleteModal);

    // keyboard: space spins, esc closes modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.completeModal.classList.contains('modal--hidden')) {
        closeCompleteModal();
      }
    });
  }

  function applyDarkMode(on) {
    document.documentElement.classList.toggle('dark', !!on);
    els.darkToggle.textContent = on ? '☀️' : '🌙';
    els.darkToggle.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  // ---------- spin / pick ----------
  async function onSpinRequest() {
    if (isSpinning) return;
    isSpinning = true;
    try {
      // pick a target category for the wheel to land on
      const target = window.SpiceCategories[
        Math.floor(Math.random() * window.SpiceCategories.length)
      ];

      await window.SpiceUI.spinWheel(els.wheelMount.querySelector('.wheel'), target.id, 4200);

      // small delay so user sees the segment settle
      await wait(350);

      window.SpiceStore.bumpSpinCount(state);
      renderStats();

      currentChallenge = window.SpiceGen.pick(state.filters, state.history, target.id);
      if (!currentChallenge) {
        window.SpiceUI.toast('No challenges match your filters — relax one and try again.');
        return;
      }
      showChallenge(currentChallenge);
    } finally {
      isSpinning = false;
    }
  }

  function pickAndShow(honorWheel) {
    currentChallenge = window.SpiceGen.pick(state.filters, state.history, null);
    if (!currentChallenge) {
      window.SpiceUI.toast('No challenges match your filters.');
      return;
    }
    if (honorWheel) {
      // visual: quick nudge so user feels something happened
      const wheel = els.wheelMount.querySelector('.wheel');
      window.SpiceUI.spinWheel(wheel, currentChallenge[2], 1800);
    }
    showChallenge(currentChallenge);
  }

  function showChallenge(challenge) {
    window.SpiceUI.renderChallengeCard(challenge, els.challengeHost);
    // smooth scroll into view on small screens
    if (window.innerWidth < 720) {
      els.challengeHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ---------- complete modal ----------
  function openCompleteModal() {
    els.completeModal.classList.remove('modal--hidden');
    els.modalRating.value = '0';
    els.modalNote.value = '';
    // reset star visuals (the inline script paints based on the value)
    els.modalRating.dispatchEvent(new Event('change', { bubbles: true }));
    els.modalNote.focus();
  }
  function closeCompleteModal() {
    els.completeModal.classList.add('modal--hidden');
  }

  function onCompleteSave() {
    if (!currentChallenge) return closeCompleteModal();

    const rating = parseInt(els.modalRating.value, 10) || 0;
    const note = els.modalNote.value.trim();

    window.SpiceStore.addCompleted(state, {
      id: currentChallenge[0],
      rating,
      note
    });
    closeCompleteModal();
    renderStats();
    renderHistory();
    celebrate();
  }

  function celebrate() {
    window.SpiceUI.confetti(document.body, { count: 90 });
    window.SpiceUI.toast('🎉 Logged. Streak +1.');
  }

  // ---------- utils ----------
  function opt(value, label, current) {
    const sel = current === value ? ' selected' : '';
    return `<option value="${value}"${sel}>${label}</option>`;
  }
  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

  // expose for debugging from console
  window.__spice = {
    state: () => state,
    reset: () => { state = window.SpiceStore.reset(); applyDarkMode(state.settings.darkMode); renderStats(); renderHistory(); },
    export: () => window.SpiceStore.exportJSON(state)
  };
})();
