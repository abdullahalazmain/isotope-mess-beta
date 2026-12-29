// ============================================================
//  ISOTOPE MESS v4.9 — js/features.js
//  Payment Methods, Important Contacts, & Lucky Wheel
//  with scoped unlocks, auto-balancing % math, and setup-first UX.
// ============================================================

import { icon, I18N } from './config.js';
import { escapeHtml } from './security.js';
import { state } from './store.js';

const t = (k) => I18N[state.lang]?.[k] || I18N.en[k] || k;

export const WHEEL_COLORS = [
  '#193BA1', '#01635B', '#B350AC', '#EDB345',
  '#2C56A8', '#026C66', '#8B5014', '#206B38',
  '#B32228', '#3D444E',
];

export const wheelState = {
  stage: 'setup',        // 'setup' | 'wheel' | 'history'
  purpose: '',
  durationSec: 5,
  showWeights: false,
  entries: [],           // [{ id, name, pct, locked }]
  angle: 0,
  spinning: false,
  lastWinnerIndex: -1,
};

const canEdit = (scope) => Boolean(state.isAdmin || state.unlocked?.[scope]);

export function distributeEqualPercentages() {
  const n = wheelState.entries.length;
  if (n === 0) return;
  const base = Math.floor((1000 / n)) / 10;
  let used = 0;
  wheelState.entries.forEach((e, i) => {
    e.locked = false;
    if (i === n - 1) {
      e.pct = Math.max(0, Math.round((100 - used) * 10) / 10);
    } else {
      e.pct = base;
      used += base;
    }
  });
}

// Smart lock-aware rebalancing: locked entries keep exact manual %,
// remaining % splits evenly across all unlocked entries (sums to 100%).
export function rebalanceWheelPercentages(editedId, newPct) {
  const entries = wheelState.entries;
  const target = entries.find(e => e.id === editedId);
  if (!target) return;

  const othersLockedSum = entries
    .filter(e => e.id !== editedId && e.locked)
    .reduce((s, e) => s + Number(e.pct || 0), 0);

  const maxAllowed = Math.max(0, Math.round((100 - othersLockedSum) * 10) / 10);
  const clamped = Math.max(0, Math.min(maxAllowed, Math.round((Number(newPct) || 0) * 10) / 10));
  target.pct = clamped;
  target.locked = true;

  const unlocked = entries.filter(e => !e.locked);
  const lockedSum = entries.filter(e => e.locked).reduce((s, e) => s + Number(e.pct || 0), 0);
  const remaining = Math.max(0, Math.round((100 - lockedSum) * 10) / 10);

  if (unlocked.length > 0) {
    const share = Math.floor((remaining * 10) / unlocked.length) / 10;
    let used = 0;
    unlocked.forEach((e, i) => {
      if (i === unlocked.length - 1) {
        e.pct = Math.max(0, Math.round((remaining - used) * 10) / 10);
      } else {
        e.pct = share;
        used += share;
      }
    });
  }
}

export function initWheelEntriesFromMembers() {
  if (wheelState.entries.length > 0) return;
  resetWheelEntriesToMembers();
}

export function resetWheelEntriesToMembers() {
  const active = (state.members || []).length > 0
    ? state.members
    : (state.masterMembers || []).filter(m => m.isActive !== false);
  wheelState.entries = active.map((m, i) => ({
    id: `we-${i}-${Date.now()}`,
    name: m.name,
    pct: 0,
    locked: false,
  }));
  distributeEqualPercentages();
}

const backToMoreBtn = () => `
  <button type="button" class="iso-btn iso-btn--quiet iso-act" style="min-height:auto;padding:0;align-self:flex-start;text-decoration:none;" data-action="open-more">
    ${icon('chevLeft', 'icon-sm')}<span>${escapeHtml(t('navMore'))}</span>
  </button>`;

// ---------- 1. PAYMENT METHODS VIEW ----------
export function renderPaymentsView() {
  const list = state.paymentMethods || [];
  const editable = canEdit('payments');
  return `
    <section class="stack-section">
      ${backToMoreBtn()}
      <div class="row-between">
        <div>
          <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('paymentMethods'))}</h1>
          <div class="t-caption muted">${escapeHtml(t('paymentMethodsSub'))}</div>
        </div>
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="feature-edit-pay">
          ${icon(editable ? 'plus' : 'lock', 'icon-sm')}
          <span>${escapeHtml(editable ? t('addPaymentMethod') : t('edit'))}</span>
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
                  ${editable ? `
                    <div class="row-inline" style="gap:0;">
                      <button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;" data-action="edit-pay-item" data-id="${escapeHtml(pm.id)}" aria-label="${escapeHtml(t('edit'))}">${icon('pencil', 'icon-xs')}</button>
                      <button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;color:var(--status-danger-fg);" data-action="delete-pay-item" data-id="${escapeHtml(pm.id)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-xs')}</button>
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
  const editable = canEdit('contacts');
  return `
    <section class="stack-section">
      ${backToMoreBtn()}
      <div class="row-between">
        <div>
          <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('contacts'))}</h1>
          <div class="t-caption muted">${escapeHtml(t('contactsSub'))}</div>
        </div>
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="feature-edit-contact">
          ${icon(editable ? 'plus' : 'lock', 'icon-sm')}
          <span>${escapeHtml(editable ? t('addContact') : t('edit'))}</span>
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
                  ${editable ? `
                    <div class="row-inline" style="gap:0;">
                      <button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;" data-action="edit-contact-item" data-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(t('edit'))}">${icon('pencil', 'icon-xs')}</button>
                      <button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;color:var(--status-danger-fg);" data-action="delete-contact-item" data-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-xs')}</button>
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

// ---------- 3. LUCKY WHEEL VIEW ----------
export function renderWheelView() {
  initWheelEntriesFromMembers();
  const editable = canEdit('wheel');

  if (!editable && wheelState.stage !== 'history') {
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
        ${editable
          ? `<button type="button" class="jump-pill iso-act" aria-pressed="${wheelState.stage !== 'history'}" data-action="wheel-stage" data-stage="setup">${escapeHtml(t('luckyWheel'))}</button>`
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
                    ${editable ? `<button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;color:var(--status-danger-fg);" data-action="wheel-delete-group" data-purpose="${escapeHtml(purpose)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-sm')}</button>` : ''}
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
          <div class="row-inline" style="flex-wrap:wrap;justify-content:center;">
            <button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-shuffle">${escapeHtml(t('shuffleBtn'))}</button>
            <button type="button" class="iso-btn ${wheelState.showWeights ? 'iso-btn--primary' : 'iso-btn--secondary'} iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-toggle-weights">${escapeHtml(t('advancedWeights'))}</button>
            <button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-reset-entries" title="Reset">↺</button>
          </div>
        </div>

        <div class="iso-card stack">
          <form class="row-inline" style="width:100%;" data-form="wheel-add-entry">
            <input name="name" type="text" class="iso-field" style="flex:1;" placeholder="${escapeHtml(t('memberName'))}" required>
            <button type="submit" class="iso-btn iso-btn--primary iso-act" style="flex:none;">${icon('plus', 'icon-sm')}</button>
          </form>

          <div class="stack-tight" style="max-height:24rem;overflow-y:auto;">
            ${wheelState.entries.map((entry, idx) => {
              const color = WHEEL_COLORS[idx % WHEEL_COLORS.length];
              return `
                <div class="wheel-entry-row">
                  <span class="wheel-swatch" style="background:${color};"></span>
                  <span class="t-body truncate" style="flex:1;font-weight:var(--weight-medium);">${escapeHtml(entry.name)}</span>
                  ${wheelState.showWeights
                    ? `<input type="number" min="0" max="100" step="0.5" class="iso-field" style="width:4.5rem;min-height:2.1rem;padding:2px 6px;font:var(--caption);text-align:right;" value="${entry.pct}" data-wheel-pct="${escapeHtml(entry.id)}" aria-label="%"><span class="t-caption muted">%</span>`
                    : `<span class="t-caption muted num" style="min-width:2.75rem;text-align:right;font-weight:var(--weight-semibold);">${entry.pct}%</span>`}
                  <button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;" data-action="wheel-dup-entry" data-id="${escapeHtml(entry.id)}" title="${escapeHtml(t('duplicate'))}" aria-label="${escapeHtml(t('duplicate'))}">${icon('copy', 'icon-sm')}</button>
                  <button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;color:var(--status-danger-fg);" data-action="wheel-del-entry" data-id="${escapeHtml(entry.id)}" title="${escapeHtml(t('delete'))}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-sm')}</button>
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    </section>`;
}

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

  const totalPct = entries.reduce((s, e) => s + Math.max(0.01, Number(e.pct || 0)), 0) || 1;
  let start = wheelState.angle;

  entries.forEach((entry, idx) => {
    const slice = (Math.max(0.01, Number(entry.pct || 0)) / totalPct) * Math.PI * 2;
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

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20, 31, 44, 0.14)';
  ctx.stroke();
}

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
      const normAngle = ((0 - wheelState.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const totalPct = wheelState.entries.reduce((s, e) => s + Math.max(0.01, Number(e.pct || 0)), 0) || 1;
      let acc = 0;
      let winnerIdx = 0;
      for (let i = 0; i < wheelState.entries.length; i++) {
        acc += (Math.max(0.01, Number(wheelState.entries[i].pct || 0)) / totalPct) * Math.PI * 2;
        if (normAngle <= acc) { winnerIdx = i; break; }
      }
      wheelState.lastWinnerIndex = winnerIdx;
      if (typeof onFinish === 'function') onFinish(wheelState.entries[winnerIdx], winnerIdx);
    }
  }

  requestAnimationFrame(frame);
}
