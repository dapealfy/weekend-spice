/* =====================================================================
   SPIN THE SPICE — UI
   Rendering helpers for: wheel, spice card, checklist, confetti, history.
   No business logic here — just DOM + animation.
   ===================================================================== */

const CATEGORIES = [
  { id: 'create',   label: 'Create',   emoji: '🎨', color: '#FF8B6A' },
  { id: 'move',     label: 'Move',     emoji: '🚶', color: '#F5C361' },
  { id: 'learn',    label: 'Learn',    emoji: '🧠', color: '#6BCB9E' },
  { id: 'connect',  label: 'Connect',  emoji: '🤝', color: '#B695C9' },
  { id: 'rest',     label: 'Rest',     emoji: '😴', color: '#6FB4D2' },
  { id: 'wildcard', label: 'Wildcard', emoji: '🎲', color: '#F47B92' }
];

const SpiceUI = {

  // ---------- WHEEL ----------
  buildWheel(rootEl) {
    rootEl.innerHTML = '';
    const wheel = document.createElement('div');
    wheel.className = 'wheel';

    // SVG-based pie. Each slice is a proper arc path; labels live inside
    // the SVG so they rotate naturally with the wheel during a spin.
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 200');
    svg.classList.add('wheel__svg');
    svg.setAttribute('aria-hidden', 'true');

    const cx = 100, cy = 100, r = 92;
    const sliceAngle = 360 / CATEGORIES.length;

    // <defs> holds invisible arc paths that labels follow via <textPath>.
    // Text along a clockwise arc has its top pointing AWAY from center
    // (the "left side" of the path direction), which is the wheel-of-fortune
    // look — labels read radially outward and curve with each slice.
    const defs = document.createElementNS(NS, 'defs');
    svg.appendChild(defs);

    const textArcRadius = r * 0.68;   // arc sits inside the slice, away from hub
    const wedgePadding = 5;            // degrees of space at each side of the arc

    CATEGORIES.forEach((cat, i) => {
      const startAngle = i * sliceAngle;             // 0° at top, clockwise
      const endAngle = startAngle + sliceAngle;

      // 1) Filled wedge (pie slice) — the colored shape
      const wedge = document.createElementNS(NS, 'path');
      wedge.classList.add('wheel__slice');
      wedge.dataset.cat = cat.id;
      wedge.setAttribute('d', pieSlicePath(cx, cy, r, startAngle, endAngle));
      wedge.setAttribute('fill', cat.color);
      svg.appendChild(wedge);

      // 2) Invisible arc path inside <defs> — text follows this curve
      const arcId = `arc-${cat.id}`;
      const arcPath = document.createElementNS(NS, 'path');
      arcPath.id = arcId;
      arcPath.setAttribute('d',
        arcOnlyPath(cx, cy, textArcRadius, startAngle + wedgePadding, endAngle - wedgePadding)
      );
      defs.appendChild(arcPath);

      // 3) Text along the arc, centered at the midpoint of the slice
      const text = document.createElementNS(NS, 'text');
      text.classList.add('wheel__slice-label');
      const tpath = document.createElementNS(NS, 'textPath');
      tpath.setAttribute('href', `#${arcId}`);
      tpath.setAttribute('startOffset', '50%');
      tpath.setAttribute('text-anchor', 'middle');
      tpath.textContent = `${cat.emoji} ${cat.label}`;
      text.appendChild(tpath);
      svg.appendChild(text);
    });

    wheel.appendChild(svg);

    // Pointer (the little triangle on top, points down at the wheel)
    const pointer = document.createElement('div');
    pointer.className = 'wheel__pointer';
    pointer.innerHTML = '▼';
    wheel.appendChild(pointer);

    // Hub: the central SPIN button (HTML overlay, not SVG, so it stays clickable)
    const hub = document.createElement('button');
    hub.className = 'wheel__hub';
    hub.type = 'button';
    hub.textContent = 'SPIN';
    hub.setAttribute('aria-label', 'Spin the wheel');
    hub.addEventListener('click', () => {
      wheel.dispatchEvent(new CustomEvent('spin-start'));
    });
    wheel.appendChild(hub);

    rootEl.appendChild(wheel);
    return wheel;
  },

  // Animate the wheel to a target category
  spinWheel(wheelEl, targetCat, durationMs = 4200) {
    return new Promise(resolve => {
      const idx = CATEGORIES.findIndex(c => c.id === targetCat);
      if (idx < 0) return resolve();

      const segAngle = 360 / CATEGORIES.length;
      const baseTurns = 5;
      // We want the midpoint of slice idx to land at the top (under the pointer).
      // Slices start at angle 0 (top) and go clockwise; rotating the SVG by
      // -(idx*segAngle + segAngle/2) brings that midpoint to the top.
      const finalAngle = baseTurns * 360 - (idx * segAngle + segAngle / 2);

      const svg = wheelEl.querySelector('.wheel__svg');
      if (!svg) return resolve();

      // Try the Web Animations API first (cleanest, returns .finished promise).
      // Fall back to setTimeout if WAAPI isn't available.
      const startAngle = this._currentAngle || 0;
      this._currentAngle = finalAngle;

      if (typeof svg.animate === 'function') {
        try {
          const anim = svg.animate(
            [
              { transform: `rotate(${startAngle}deg)` },
              { transform: `rotate(${finalAngle}deg)` }
            ],
            {
              duration: durationMs,
              easing: 'cubic-bezier(0.17, 0.67, 0.18, 1.0)',
              fill: 'forwards'
            }
          );
          anim.onfinish = () => {
            svg.style.transform = `rotate(${finalAngle}deg)`;
            anim.cancel();
            resolve();
          };
          anim.oncancel = () => resolve();
          // safety net
          setTimeout(() => {
            svg.style.transform = `rotate(${finalAngle}deg)`;
            try { anim.cancel(); } catch (e) {}
            resolve();
          }, durationMs + 400);
          return;
        } catch (e) {
          // fall through to legacy path
        }
      }

      // Legacy CSS-transition path
      svg.style.transition = `transform ${durationMs}ms cubic-bezier(0.17, 0.67, 0.18, 1.0)`;
      svg.style.transform = `rotate(${finalAngle}deg)`;

      let resolved = false;
      const finish = () => {
        if (resolved) return;
        resolved = true;
        svg.removeEventListener('transitionend', finish);
        resolve();
      };
      svg.addEventListener('transitionend', finish);
      setTimeout(finish, durationMs + 400); // safety net
    });
  },

  // ---------- CHALLENGE CARD ----------
  renderChallengeCard(challenge, containerEl) {
    const [id, title, cat, emoji, dur, budget, social, loc, desc, steps] = challenge;
    const catMeta = CATEGORIES.find(c => c.id === cat) || {};
    containerEl.innerHTML = `
      <article class="card spice-card" data-id="${escapeHtml(id)}">
        <header class="spice-card__header" style="--cat-color:${catMeta.color || '#999'}">
          <span class="spice-card__emoji" aria-hidden="true">${emoji}</span>
          <span class="spice-card__cat">${catMeta.emoji || ''} ${catMeta.label || cat}</span>
        </header>
        <h2 class="spice-card__title">${escapeHtml(title)}</h2>
        <p class="spice-card__desc">${escapeHtml(desc)}</p>
        <ul class="chip-row" aria-label="Constraints">
          ${chip('⏱️', durLabel(dur))}
          ${chip('💰', budgetLabel(budget))}
          ${chip('👥', socialLabel(social))}
          ${chip('📍', locLabel(loc))}
        </ul>
        <section class="checklist" aria-label="Steps">
          <h3 class="checklist__heading">Your checklist</h3>
          <ol class="checklist__list">
            ${steps.map((s, i) => `
              <li class="checklist__item" data-i="${i}">
                <button type="button" class="checklist__btn" aria-pressed="false">
                  <span class="checklist__box" aria-hidden="true"></span>
                  <span class="checklist__text">${escapeHtml(s)}</span>
                </button>
              </li>
            `).join('')}
          </ol>
          <div class="checklist__progress" aria-hidden="true">
            <div class="checklist__bar"></div>
          </div>
          <p class="checklist__counter"><span class="done-count">0</span> / ${steps.length} done</p>
        </section>
        <div class="spice-card__actions">
          <button type="button" class="btn btn--ghost" data-action="reshuffle">
            🔁 New challenge
          </button>
          <button type="button" class="btn btn--primary" data-action="complete" disabled>
            Mark complete 🎉
          </button>
        </div>
      </article>
    `;
    attachChecklistHandlers(containerEl, steps.length);
    return containerEl.querySelector('.spice-card');
  },

  // ---------- HISTORY ----------
  renderHistory(state, containerEl) {
    const done = (state.completed || []).slice().reverse();
    if (!done.length) {
      containerEl.innerHTML = `
        <div class="empty">
          <p>No completed challenges yet.</p>
          <p class="empty__hint">Spin the wheel — your weekend is waiting.</p>
        </div>`;
      return;
    }

    const items = done.map(entry => {
      const c = window.CHALLENGES_BY_ID[entry.id];
      if (!c) return '';
      const [id, title, cat, emoji] = c;
      const date = new Date(entry.date);
      const dateStr = date.toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', year: 'numeric'
      });
      const catMeta = CATEGORIES.find(x => x.id === cat) || {};
      return `
        <li class="history__item" style="--cat-color:${catMeta.color || '#999'}">
          <span class="history__emoji" aria-hidden="true">${emoji}</span>
          <div class="history__body">
            <p class="history__title">${escapeHtml(title)}</p>
            <p class="history__meta">
              <span class="history__cat">${catMeta.emoji || ''} ${catMeta.label || cat}</span>
              <span class="history__dot">·</span>
              <span>${dateStr}</span>
              ${entry.rating ? `<span class="history__dot">·</span><span>${'★'.repeat(entry.rating)}${'☆'.repeat(5 - entry.rating)}</span>` : ''}
            </p>
            ${entry.note ? `<p class="history__note">"${escapeHtml(entry.note)}"</p>` : ''}
          </div>
        </li>`;
    }).join('');

    containerEl.innerHTML = `<ul class="history">${items}</ul>`;
  },

  // ---------- CONFETTI ----------
  confetti(hostEl, opts = {}) {
    const count = opts.count || 80;
    const colors = ['#FF8B6A', '#F5C361', '#6BCB9E', '#B695C9', '#6FB4D2', '#F47B92'];
    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    hostEl.appendChild(layer);

    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'confetti-piece';
      p.style.background = colors[Math.floor(Math.random() * colors.length)];
      p.style.left = Math.random() * 100 + '%';
      p.style.animationDelay = (Math.random() * 0.6) + 's';
      p.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      const size = 6 + Math.random() * 8;
      p.style.width = size + 'px';
      p.style.height = (size * 0.4) + 'px';
      layer.appendChild(p);
    }
    setTimeout(() => layer.remove(), 3500);
  },

  // ---------- TOAST ----------
  toast(msg, ms = 2400) {
    let host = document.querySelector('.toast-host');
    if (!host) {
      host = document.createElement('div');
      host.className = 'toast-host';
      document.body.appendChild(host);
    }
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    host.appendChild(t);
    requestAnimationFrame(() => t.classList.add('toast--in'));
    setTimeout(() => {
      t.classList.remove('toast--in');
      setTimeout(() => t.remove(), 250);
    }, ms);
  }
};

// ---------- internal helpers ----------
// Build an SVG `d` attribute for a pie wedge from startAngle to endAngle
// (both in degrees, 0 = top, going clockwise).
function pieSlicePath(cx, cy, r, startAngle, endAngle) {
  const polar = (angle) => {
    const rad = (angle - 90) * Math.PI / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const [x1, y1] = polar(startAngle);
  const [x2, y2] = polar(endAngle);
  const largeArc = (endAngle - startAngle) > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} ` +
         `A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

// Build an SVG `d` attribute for just an arc segment (no lines to/from center).
// sweep-flag=1 → arc curves clockwise in screen coords (text drawn along it
// reads clockwise around the wheel with letter tops pointing outward).
function arcOnlyPath(cx, cy, r, startAngle, endAngle) {
  const polar = (angle) => {
    const rad = (angle - 90) * Math.PI / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const [x1, y1] = polar(startAngle);
  const [x2, y2] = polar(endAngle);
  const largeArc = (endAngle - startAngle) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} ` +
         `A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function attachChecklistHandlers(cardEl, total) {
  const items = cardEl.querySelectorAll('.checklist__item');
  const bar = cardEl.querySelector('.checklist__bar');
  const counter = cardEl.querySelector('.done-count');
  const completeBtn = cardEl.querySelector('[data-action="complete"]');

  items.forEach(li => {
    const btn = li.querySelector('.checklist__btn');
    btn.addEventListener('click', () => {
      li.classList.toggle('checklist__item--done');
      btn.setAttribute('aria-pressed', li.classList.contains('checklist__item--done') ? 'true' : 'false');
      const done = cardEl.querySelectorAll('.checklist__item--done').length;
      counter.textContent = done;
      bar.style.width = (done / total * 100) + '%';
      completeBtn.disabled = done < total;
    });
  });
}

function chip(icon, label) {
  return `<li class="chip"><span aria-hidden="true">${icon}</span> ${escapeHtml(label)}</li>`;
}

function durLabel(d) {
  return { short: '<1 hr', half: 'half day', full: 'full day' }[d] || d;
}
function budgetLabel(b) {
  return { free: 'free', low: '<$5', med: '$', high: '$$$' }[b] || b;
}
function socialLabel(s) {
  return { solo: 'solo', duo: 'duo', group: 'group', any: 'any' }[s] || s;
}
function locLabel(l) {
  return { home: 'home', outdoor: 'outdoor', anywhere: 'anywhere' }[l] || l;
}

function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

window.SpiceUI = SpiceUI;
window.SpiceCategories = CATEGORIES;
