// ============================================================
//  ISOTOPE MESS v4.7 — js/features.js
//  Payment Methods (display-only), Important Contacts (multi-phone),
//  and Lucky Wheel (wheelofnames.com style with weights & history).
// ============================================================

import { icon, I18N } from './config.js';
import { escapeHtml } from './security.js';
import { state } from './store.js';

const t = (k) => I18N[state.lang]?.[k] || I18N.en[k] || k;

// Vibrant Isotope v4 wheel palette (high contrast, zero harsh neon)
export const WHEEL_COLORS = [
  '#193BA1', '#01635B', '#B350AC', '#EDB345',
  '#2C56A8', '#026C66', '#8B5014', '#206B38',
  '#B32228', '#3D444E',
];

// ---------- Lucky Wheel Session State ----------
export const wheelState = {
  stage: 'setup',        // 'setup' | 'wheel' | 'history'
  purpose: '',
  durationSec: 5,
  showWeights: false,
  entries: [],           // [{ id, name, weight }]
  angle: 0,
  spinning: false,
  lastWinnerIndex: -1,
};

export function initWheelEntriesFromMembers() {
  if (wheelState.entries.length > 0) return;
  const active = (state.members || []).length > 0
    ? state.members
    : (state.masterMembers || []).filter(m => m.isActive !== false);
  wheelState.entries = active.map((m, i) => ({
    id: `we-${i}-${Date.now()}`,
    name: m.name,
    weight: 1,
  }));
}

export function resetWheelEntriesToMembers() {
  const active = (state.members || []).length > 0
    ? state.members
    : (state.masterMembers || []).filter(m => m.isActive !== false);
  wheelState.entries = active.map((m, i) => ({
    id: `we-${i}-${Date.now()}`,
    name: m.name,
    weight: 1,
  }));
}

const backToMoreBtn = () => `
  <button type="button" class="iso-btn iso-btn--quiet iso-act" style="min-height:auto;padding:0;align-self:flex-start;text-decoration:none;" data-action="open-more">
    ${icon('chevLeft', 'icon-sm')}<span>${escapeHtml(t('navMore'))}</span>
  </button>`;

// ---------- 1. PAYMENT METHODS VIEW ----------
export function renderPaymentsView() {
  const list = state.paymentMethods || [];
  return `
    <section class="stack-section">
      ${backToMoreBtn()}
      <div class="row-between">
        <div>
          <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('paymentMethods'))}</h1>
          <div class="t-caption muted">${escapeHtml(t('paymentMethodsSub'))}</div>
        </div>
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="feature-edit-pay">
          ${icon(state.isAdmin ? 'plus' : 'lock', 'icon-sm')}
          <span>${escapeHtml(state.isAdmin ? t('addPaymentMethod') : t('edit'))}</span>
        </button>
      </div>

      ${list.length === 0
        ? `<div class="iso-card empty-state">${icon('receipt', 'icon-lg')}<div class="t-body muted">${escapeHtml(t('noPaymentMethods'))}</div></div>`
        : `<div class="info-card-grid">${list.map(pm => {
            const isBank = String(pm.type || '').toLowerCase().includes('bank') || String(pm.provider || '').toLowerCase().includes('bank');
            return `
              <article class="iso-card pay-card">
                <div class="row-between">
                  <div>
                    <div class="t-title-md">${escapeHtml(pm.provider || 'bKash')}</div>
                    <div class="t-caption muted">${escapeHtml(pm.type || (isBank ? 'Bank' : 'Personal'))}</div>
                  </div>
                  ${state.isAdmin ? `
                    <div class="row-inline" style="gap:0;">
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;" data-action="edit-pay-item" data-id="${escapeHtml(pm.id)}" aria-label="${escapeHtml(t('edit'))}">${icon('pencil', 'icon-xs')}</button>
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;color:var(--status-danger-fg);" data-action="delete-pay-item" data-id="${escapeHtml(pm.id)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-xs')}</button>
                    </div>` : ''}
                </div>
                ${pm.accountName ? `<div class="t-label secondary">${escapeHtml(t('accountName'))}: <strong style="color:var(--text-primary);">${escapeHtml(pm.accountName)}</strong></div>` : ''}
                ${pm.branch ? `<div class="t-caption muted">${escapeHtml(pm.branch)}</div>` : ''}
                <div class="pay-number-box">
                  <span class="pay-number num">${escapeHtml(pm.number || '')}</span>
                  <button type="button" class="mini-action-btn iso-act" data-action="copy-text" data-text="${escapeHtml(pm.number || '')}">${escapeHtml(t('copyBtn'))}</button>
                </div>
              </article>`;
          }).join('')}</div>`}
    </section>`;
}

// ---------- 2. IMPORTANT CONTACTS VIEW ----------
export function renderContactsView() {
  const list = state.contacts || [];
  return `
    <section class="stack-section">
      ${backToMoreBtn()}
      <div class="row-between">
        <div>
          <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('contacts'))}</h1>
          <div class="t-caption muted">${escapeHtml(t('contactsSub'))}</div>
        </div>
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="feature-edit-contact">
          ${icon(state.isAdmin ? 'plus' : 'lock', 'icon-sm')}
          <span>${escapeHtml(state.isAdmin ? t('addContact') : t('edit'))}</span>
        </button>
      </div>

      ${list.length === 0
        ? `<div class="iso-card empty-state">${icon('users', 'icon-lg')}<div class="t-body muted">${escapeHtml(t('noContacts'))}</div></div>`
        : `<div class="info-card-grid">${list.map(c => {
            const phones = Array.isArray(c.phones) ? c.phones : (c.phone ? [c.phone] : []);
            return `
              <article class="iso-card contact-card">
                <div class="row-between">
                  <div>
                    <div class="t-title-md">${escapeHtml(c.name || '')}</div>
                    <div class="t-caption muted">${escapeHtml(c.category || '')}</div>
                  </div>
                  ${state.isAdmin ? `
                    <div class="row-inline" style="gap:0;">
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;" data-action="edit-contact-item" data-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(t('edit'))}">${icon('pencil', 'icon-xs')}</button>
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;color:var(--status-danger-fg);" data-action="delete-contact-item" data-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-xs')}</button>
                    </div>` : ''}
                </div>
                <div class="stack-tight">
                  ${phones.map(p => `
                    <div class="contact-phone-row">
                      <span class="t-amount num">${escapeHtml(p)}</span>
                      <div class="row-inline" style="gap:4px;">
                        <a class="mini-action-btn iso-act" href="tel:${escapeHtml(p)}">${escapeHtml(t('callBtn'))}</a>
                        <button type="button" class="mini-action-btn iso-act" data-action="copy-text" data-text="${escapeHtml(p)}">${escapeHtml(t('copyBtn'))}</button>
                      </div>
                    </div>`).join('')}
                </div>
              </article>`;
          }).join('')}</div>`}
    </section>`;
}

// ---------- 3. LUCKY WHEEL VIEW (Admin-only spin/edit; public read-only winner history) ----------
export function renderWheelView() {
  initWheelEntriesFromMembers();
  const isAdm = Boolean(state.isAdmin);
  // Non-admins default strictly to Previous Winners history view
  if (!isAdm && wheelState.stage !== 'history') {
    wheelState.stage = 'history';
  }

  const navBar = `
    ${backToMoreBtn()}
    <div class="row-between">
      <div>
        <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('luckyWheel'))}</h1>
        <div class="t-caption muted">${escapeHtml(t('luckyWheelSub'))}</div>
      </div>
      <div class="row-inline">
        ${isAdm
          ? `<button type="button" class="jump-pill iso-act" aria-pressed="${wheelState.stage !== 'history'}" data-action="wheel-stage" data-stage="wheel">${escapeHtml(t('luckyWheel'))}</button>`
          : `<button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-unlock-admin">${icon('lock', 'icon-xs')}<span>${escapeHtml(t('adminUnlock'))}</span></button>`}
        <button type="button" class="jump-pill iso-act" aria-pressed="${wheelState.stage === 'history'}" data-action="wheel-stage" data-stage="history">${escapeHtml(t('winnerHistory'))}</button>
      </div>
    </div>`;

  if (wheelState.stage === 'setup') {
    return `
      <section class="stack-section">
        ${navBar}
        <form class="iso-card stack" style="max-width:30rem;" data-form="wheel-setup">
          <div class="field-group">
            <label class="field-label" for="whPurpose">${escapeHtml(t('drawPurpose'))}</label>
            <input id="whPurpose" name="purpose" type="text" class="iso-field" value="${escapeHtml(wheelState.purpose)}" placeholder="${escapeHtml(t('drawPurposePh'))}" required>
          </div>
          <div class="field-group">
            <label class="field-label" for="whDur">${escapeHtml(t('spinDuration'))}</label>
            <select id="whDur" name="durationSec" class="iso-field">
              ${[3, 5, 8, 12].map(s => `<option value="${s}" ${wheelState.durationSec === s ? 'selected' : ''}>${s}s</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('startDraw'))}</button>
        </form>
      </section>`;
  }

  if (wheelState.stage === 'history') {
    const history = state.wheelHistory || [];
    const grouped = new Map();
    for (const item of history) {
      const key = item.purpose || 'General';
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(item);
    }

    return `
      <section class="stack-section">
        ${navBar}
        ${grouped.size === 0
          ? `<div class="iso-card empty-state">${icon('clock', 'icon-lg')}<div class="t-body muted">${escapeHtml(t('noWinnersYet'))}</div></div>`
          : `<div class="stack">${Array.from(grouped.entries()).map(([purpose, items]) => `
              <div class="iso-card stack">
                <div class="row-between">
                  <h2 class="t-title-md" style="margin:0;">${escapeHtml(purpose)}</h2>
                  <div class="row-inline">
                    <span class="state-pill state-pill--neutral">${items.length}</span>
                    ${isAdm ? `<button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;color:var(--status-danger-fg);" data-action="wheel-delete-group" data-purpose="${escapeHtml(purpose)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-xs')}</button>` : ''}
                  </div>
                </div>
                <div class="list-group">
                  ${items.slice().reverse().map((it, idx) => `
                    <div class="iso-row">
                      <div class="iso-avatar" aria-hidden="true">${items.length - idx}</div>
                      <div style="min-width:0;">
                        <div class="row-title truncate">${escapeHtml(it.winner)}</div>
                        <div class="row-sub">${escapeHtml(it.date || '')}</div>
                      </div>
                      <span class="state-pill state-pill--paid">#${it.rank || (items.length - idx)}</span>
                    </div>`).join('')}
                </div>
              </div>`).join('')}</div>`}
      </section>`;
  }

  // Active Wheel Stage
  const totalWeight = wheelState.entries.reduce((s, e) => s + Math.max(0.1, Number(e.weight || 1)), 0) || 1;
  return `
    <section class="stack-section">
      ${navBar}
      <div class="wheel-layout">
        <div class="iso-card wheel-stage">
          <div class="row-between" style="width:100%;">
            <span class="t-title-md">${escapeHtml(wheelState.purpose || t('luckyWheel'))}</span>
            <button type="button" class="mini-action-btn iso-act" data-action="wheel-stage" data-stage="setup">${escapeHtml(t('edit'))}</button>
          </div>
          <div class="wheel-canvas-wrap">
            <canvas id="luckyWheelCanvas" class="wheel-canvas" width="440" height="440"></canvas>
            <div class="wheel-pointer" aria-hidden="true"></div>
            <button type="button" class="wheel-center-btn iso-act" id="wheelSpinBtn" data-action="wheel-spin" ${wheelState.spinning || wheelState.entries.length < 2 ? 'disabled' : ''}>
              ${escapeHtml(t('spinBtn'))}
            </button>
          </div>
          <div class="row-inline">
            <button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-shuffle">${escapeHtml(t('shuffleBtn'))}</button>
            <button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-toggle-weights">${escapeHtml(t('advancedWeights'))}</button>
            <button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-reset-entries">↺</button>
          </div>
        </div>

        <div class="iso-card stack">
          <form class="row-inline" style="width:100%;" data-form="wheel-add-entry">
            <input name="name" type="text" class="iso-field" style="flex:1;" placeholder="${escapeHtml(t('memberName'))}" required>
            <button type="submit" class="iso-btn iso-btn--primary iso-act" style="flex:none;">${icon('plus', 'icon-sm')}</button>
          </form>

          <div class="stack-tight" style="max-height:22rem;overflow-y:auto;">
            ${wheelState.entries.map((entry, idx) => {
              const color = WHEEL_COLORS[idx % WHEEL_COLORS.length];
              const pct = Math.round((Math.max(0.1, Number(entry.weight || 1)) / totalWeight) * 100);
              return `
                <div class="wheel-entry-row">
                  <span class="wheel-swatch" style="background:${color};"></span>
                  <span class="t-body truncate" style="flex:1;">${escapeHtml(entry.name)}</span>
                  ${wheelState.showWeights
                    ? `<input type="number" min="0.1" step="0.5" class="iso-field" style="width:4.5rem;min-height:2rem;padding:2px 6px;font:var(--caption);" value="${entry.weight}" data-wheel-weight="${escapeHtml(entry.id)}" aria-label="%"> <span class="t-caption muted" style="min-width:2.25rem;text-align:right;">${pct}%</span>`
                    : `<span class="t-caption muted">${pct}%</span>`}
                  <button type="button" class="mini-action-btn iso-act" style="padding:0 6px;" data-action="wheel-dup-entry" data-id="${escapeHtml(entry.id)}" title="${escapeHtml(t('duplicate'))}">+</button>
                  <button type="button" class="mini-action-btn iso-act" style="padding:0 6px;color:var(--status-danger-fg);" data-action="wheel-del-entry" data-id="${escapeHtml(entry.id)}" title="${escapeHtml(t('delete'))}">×</button>
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    </section>`;
}

// ---------- Canvas Wheel Renderer ----------
export function drawLuckyWheel() {
  const canvas = document.getElementById('luckyWheelCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const r = cx - 8;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const entries = wheelState.entries;
  if (!entries || entries.length === 0) return;

  const totalW = entries.reduce((s, e) => s + Math.max(0.1, Number(e.weight || 1)), 0);
  let start = wheelState.angle;

  entries.forEach((entry, idx) => {
    const slice = (Math.max(0.1, Number(entry.weight || 1)) / totalW) * Math.PI * 2;
    const end = start + slice;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.closePath();
    ctx.fillStyle = WHEEL_COLORS[idx % WHEEL_COLORS.length];
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // Label
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 18px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
    const label = entry.name.length > 14 ? entry.name.slice(0, 13) + '…' : entry.name;
    ctx.fillText(label, r - 20, 6);
    ctx.restore();

    start = end;
  });

  // Crisp outer rim ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20, 31, 44, 0.14)';
  ctx.stroke();
}

// Spin animation with exact pointer angle winner math (pointer is at 0 rad / right)
export function spinLuckyWheel(onFinish) {
  if (wheelState.spinning || wheelState.entries.length < 2) return;
  wheelState.spinning = true;
  const btn = document.getElementById('wheelSpinBtn');
  if (btn) btn.disabled = true;

  const startAngle = wheelState.angle;
  const extraSpins = 5 + Math.random() * 4;
  const targetAngle = startAngle + extraSpins * Math.PI * 2;
  const durationMs = (Number(wheelState.durationSec) || 5) * 1000;
  const t0 = performance.now();

  const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

  function frame(now) {
    const progress = Math.min(1, (now - t0) / durationMs);
    wheelState.angle = startAngle + (targetAngle - startAngle) * easeOutCubic(progress);
    drawLuckyWheel();

    if (progress < 1) {
      requestAnimationFrame(frame);
    } else {
      wheelState.spinning = false;
      if (btn) btn.disabled = false;
      // Determine winner under pointer at 0 radians (mod 2*PI)
      const normAngle = ((0 - wheelState.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const totalW = wheelState.entries.reduce((s, e) => s + Math.max(0.1, Number(e.weight || 1)), 0);
      let acc = 0;
      let winnerIdx = 0;
      for (let i = 0; i < wheelState.entries.length; i++) {
        acc += (Math.max(0.1, Number(wheelState.entries[i].weight || 1)) / totalW) * Math.PI * 2;
        if (normAngle <= acc) { winnerIdx = i; break; }
      }
      wheelState.lastWinnerIndex = winnerIdx;
      if (typeof onFinish === 'function') onFinish(wheelState.entries[winnerIdx], winnerIdx);
    }
  }

  requestAnimationFrame(frame);
}
