// ============================================================
//  ISOTOPE MESS v5.0 — js/features.js
//  Compact Payment Methods, Collapsible Important Contacts,
//  Step-by-Step Install App Guide, & Ratio-based Lucky Wheel.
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

const expandedContacts = new Set();
export function toggleContactExpand(id) {
  if (expandedContacts.has(id)) expandedContacts.delete(id);
  else expandedContacts.add(id);
}

export const wheelState = {
  stage: 'setup',        // 'setup' | 'wheel' | 'history'
  activeDraw: false,     // stays true until admin clicks Finish (সমাপ্ত)
  completed: false,      // true when only 1 member remains & auto-recorded
  drawId: '',            // unique ID per draw session so history never merges draws
  purposeKey: 'bazar',   // 'bazar' | 'clean' | 'other'
  purpose: '',
  targetMonth: '',       // e.g. '2027-01' for bazar day split
  dayMode: 'auto',       // 'auto' | 'custom'
  totalDrawMembers: 0,
  durationSec: 5,
  showRatio: false,
  entries: [],           // [{ id, name, ratio }]
  angle: 0,
  spinning: false,
  lastWinnerIndex: -1,
};

export function getDaysInMonth(monthKey) {
  const [yStr, mStr] = String(monthKey || '').split('-');
  const y = parseInt(yStr, 10) || new Date().getFullYear();
  const m = parseInt(mStr, 10) || 1;
  return new Date(y, m, 0).getDate();
}

// Distribute month days across N ranked members (1..N).
// Remainder days are given starting from the LAST rank (N, N-1, ...) upwards.
export function computeBazarDaysForRank(rank, totalMembers, monthKey) {
  const n = Math.max(1, Number(totalMembers) || 1);
  const days = getDaysInMonth(monthKey);
  const base = Math.floor(days / n);
  const rem = days % n;
  const r = Math.max(1, Math.min(n, Number(rank) || 1));
  const getsExtra = r > (n - rem);
  return base + (getsExtra ? 1 : 0);
}

const canEdit = (scope) => Boolean(state.isAdmin || state.unlocked?.[scope]);

export function getEntrySharePct(entry) {
  const total = wheelState.entries.reduce((s, e) => s + Math.max(1, Number(e.ratio || 1)), 0) || 1;
  return Math.round((Math.max(1, Number(entry.ratio || 1)) / total) * 100);
}

export function setWheelEntryRatio(id, nextRatio) {
  const entry = wheelState.entries.find(e => e.id === id);
  if (!entry) return;
  entry.ratio = Math.max(1, Math.min(20, Math.round(Number(nextRatio) || 1)));
}

export function resetWheelRatios() {
  wheelState.entries.forEach(e => { e.ratio = 1; });
}

export function isAppInstalled() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator?.standalone === true;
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
    ratio: 1,
  }));
}

const backToMoreBtn = () => `
  <button type="button" class="iso-btn iso-btn--quiet iso-act" style="min-height:auto;padding:0;align-self:flex-start;text-decoration:none;" data-action="open-more">
    ${icon('chevLeft', 'icon-sm')}<span>${escapeHtml(t('backBtn'))}</span>
  </button>`;

// ---------- 1. COMPACT PAYMENT METHODS VIEW ----------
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
        <button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="feature-edit-pay">
          ${icon(editable ? 'plus' : 'lock', 'icon-xs')}
          <span>${escapeHtml(editable ? t('addPaymentMethod') : t('edit'))}</span>
        </button>
      </div>

      ${list.length === 0
        ? `<div class="iso-card empty-state">${icon('receipt', 'icon-lg')}<div class="t-body muted">${escapeHtml(t('noPaymentMethods'))}</div></div>`
        : `<div class="compact-list">${list.map(pm => {
            const isBank = String(pm.type || '').toLowerCase().includes('bank') || String(pm.provider || '').toLowerCase().includes('bank');
            return `
              <div class="compact-item">
                <div class="compact-item-top">
                  <div class="compact-item-meta">
                    <span class="t-body" style="font-weight:var(--weight-bold);">${escapeHtml(pm.provider || 'bKash')}</span>
                    <span class="state-pill state-pill--neutral">${escapeHtml(pm.type || (isBank ? 'Bank' : 'Personal'))}</span>
                    ${pm.accountName ? `<span class="t-caption muted truncate">${escapeHtml(pm.accountName)}</span>` : ''}
                  </div>
                  ${editable ? `
                    <div class="row-inline" style="gap:0;flex:none;">
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;" data-action="edit-pay-item" data-id="${escapeHtml(pm.id)}" aria-label="${escapeHtml(t('edit'))}">${icon('pencil', 'icon-xs')}</button>
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;color:var(--status-danger-fg);" data-action="delete-pay-item" data-id="${escapeHtml(pm.id)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-xs')}</button>
                    </div>` : ''}
                </div>
                ${pm.branch ? `<div class="t-caption muted">${escapeHtml(pm.branch)}</div>` : ''}
                <div class="compact-num-row">
                  <span class="compact-num-text num">${escapeHtml(pm.number || '')}</span>
                  <button type="button" class="mini-action-btn iso-act" data-action="copy-text" data-text="${escapeHtml(pm.number || '')}">${icon('copy', 'icon-xs')}<span>${escapeHtml(t('copyBtn'))}</span></button>
                </div>
              </div>`;
          }).join('')}</div>`}
    </section>`;
}

// ---------- 2. COMPACT IMPORTANT CONTACTS VIEW (Primary + Expandable Extra Numbers) ----------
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
        <button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="feature-edit-contact">
          ${icon(editable ? 'plus' : 'lock', 'icon-xs')}
          <span>${escapeHtml(editable ? t('addContact') : t('edit'))}</span>
        </button>
      </div>

      ${list.length === 0
        ? `<div class="iso-card empty-state">${icon('users', 'icon-lg')}<div class="t-body muted">${escapeHtml(t('noContacts'))}</div></div>`
        : `<div class="compact-list">${list.map(c => {
            const phones = Array.isArray(c.phones) ? c.phones.filter(Boolean) : (c.phone ? [c.phone] : []);
            const primary = phones[0] || '';
            const extras = phones.slice(1);
            const isOpen = expandedContacts.has(String(c.id));
            return `
              <div class="compact-item">
                <div class="compact-item-top">
                  <div class="compact-item-meta">
                    <span class="t-body" style="font-weight:var(--weight-bold);">${escapeHtml(c.name || '')}</span>
                    ${c.category ? `<span class="state-pill state-pill--neutral">${escapeHtml(c.category)}</span>` : ''}
                  </div>
                  <div class="row-inline" style="gap:2px;flex:none;">
                    ${extras.length > 0 ? `
                      <button type="button" class="mini-action-btn iso-act" data-action="toggle-contact-phones" data-id="${escapeHtml(c.id)}">
                        <span>${isOpen ? escapeHtml(t('lessNumbers')) : `+${extras.length} ${escapeHtml(t('moreNumbers'))}`}</span>
                        ${icon(isOpen ? 'chevDown' : 'chevRight', 'icon-xs')}
                      </button>` : ''}
                    ${editable ? `
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;" data-action="edit-contact-item" data-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(t('edit'))}">${icon('pencil', 'icon-xs')}</button>
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;color:var(--status-danger-fg);" data-action="delete-contact-item" data-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-xs')}</button>` : ''}
                  </div>
                </div>
                ${primary ? `
                  <div class="compact-num-row">
                    <span class="compact-num-text num">${escapeHtml(primary)}</span>
                    <div class="row-inline" style="gap:4px;">
                      <a class="mini-action-btn iso-act" href="tel:${escapeHtml(primary)}">${escapeHtml(t('callBtn'))}</a>
                      <button type="button" class="mini-action-btn iso-act" data-action="copy-text" data-text="${escapeHtml(primary)}">${escapeHtml(t('copyBtn'))}</button>
                    </div>
                  </div>` : ''}
                ${(isOpen && extras.length > 0) ? `
                  <div class="compact-extra-phones">
                    ${extras.map(p => `
                      <div class="compact-num-row">
                        <span class="compact-num-text num">${escapeHtml(p)}</span>
                        <div class="row-inline" style="gap:4px;">
                          <a class="mini-action-btn iso-act" href="tel:${escapeHtml(p)}">${escapeHtml(t('callBtn'))}</a>
                          <button type="button" class="mini-action-btn iso-act" data-action="copy-text" data-text="${escapeHtml(p)}">${escapeHtml(t('copyBtn'))}</button>
                        </div>
                      </div>`).join('')}
                  </div>` : ''}
              </div>`;
          }).join('')}</div>`}
    </section>`;
}

// ---------- 3. STEP-BY-STEP INSTALL APP GUIDE ----------
const INSTALL_STEPS = [
  { file: 'Step-01.jpeg', bn: 'ব্রাউজারে অ্যাপটি ওপেন করে মেনু (⋮) আইকনে ট্যাপ করুন।', en: 'Open the app in Chrome and tap the menu (⋮) icon.' },
  { file: 'Step-02.jpeg', bn: 'মেনু থেকে "Add to Home screen" বা "Install app" নির্বাচন করুন।', en: 'Select "Add to Home screen" or "Install app" from the menu.' },
  { file: 'Step-03.jpeg', bn: 'পপআপে "Install" অপশনে ট্যাপ করুন।', en: 'Tap "Install" on the confirmation prompt.' },
  { file: 'Step-04.jpeg', bn: 'ইনস্টল প্রক্রিয়াটি সম্পন্ন হতে কয়েক সেকেন্ড অপেক্ষা করুন।', en: 'Wait a few seconds for the installation to complete.' },
  { file: 'Step-05.jpeg', bn: 'হোম স্ক্রিনে Isotope Mess আইকনটি যুক্ত হয়ে যাবে।', en: 'The Isotope Mess icon will appear on your home screen.' },
  { file: 'Step-06.jpeg', bn: 'আইকনে ট্যাপ করে অ্যাপের মতো ফুল-স্ক্রিনে ব্যবহার করুন।', en: 'Tap the icon anytime to open it like a native app.' },
];

export function renderInstallView() {
  const installed = isAppInstalled();
  const canPrompt = Boolean(typeof window !== 'undefined' && window.__deferredInstallPrompt);
  return `
    <section class="stack-section">
      ${backToMoreBtn()}
      <div>
        <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('installApp'))}</h1>
        <div class="t-caption muted">${escapeHtml(t('installAppSub'))}</div>
      </div>

      <div class="iso-card stack">
        ${installed
          ? `<div class="row-inline" style="color:var(--status-success-fg);">${icon('check', 'icon-sm')}<span class="t-body" style="font-weight:var(--weight-semibold);">${escapeHtml(t('installInstalledMsg'))}</span></div>`
          : canPrompt
            ? `<button type="button" class="iso-btn iso-btn--primary iso-act" style="width:100%;" data-action="trigger-pwa-install">${icon('download', 'icon-sm')}<span>${escapeHtml(t('installNowBtn'))}</span></button>`
            : `<div class="t-caption secondary">${escapeHtml(t('installFallbackHint'))}</div>`}
      </div>

      <div class="install-steps-grid">
        ${INSTALL_STEPS.map((st, idx) => `
          <article class="install-step-card">
            <div class="install-step-head">
              <span class="install-step-num">${idx + 1}</span>
              <span class="t-label" style="font-weight:var(--weight-bold);">${escapeHtml(t('installStep'))} ${idx + 1}</span>
            </div>
            <p class="t-caption secondary" style="margin:0;">${escapeHtml(state.lang === 'bn' ? st.bn : st.en)}</p>
            <img src="/assets/install/${st.file}" alt="${escapeHtml(t('installStep'))} ${idx + 1}" class="install-step-img" loading="lazy">
          </article>`).join('')}
      </div>
    </section>`;
}

// ---------- 4. LUCKY WHEEL VIEW (Ratio Mode) ----------
export function renderWheelView() {
  initWheelEntriesFromMembers();
  const editable = canEdit('wheel');

  if (!editable && wheelState.stage !== 'history') {
    wheelState.stage = 'history';
  }

  const wheelTabTarget = wheelState.activeDraw ? 'wheel' : 'setup';
  const navBar = `
    ${backToMoreBtn()}
    <div class="row-between">
      <div>
        <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('luckyWheel'))}</h1>
        <div class="t-caption muted">${escapeHtml(t('luckyWheelSub'))}</div>
      </div>
      <div class="row-inline">
        ${editable
          ? `<button type="button" class="jump-pill iso-act" aria-pressed="${wheelState.stage !== 'history'}" data-action="wheel-stage" data-stage="${wheelTabTarget}">${escapeHtml(t('luckyWheel'))}</button>`
          : `<button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-unlock-admin">${icon('lock', 'icon-xs')}<span>${escapeHtml(t('adminUnlock'))}</span></button>`}
        <button type="button" class="jump-pill iso-act" aria-pressed="${wheelState.stage === 'history'}" data-action="wheel-stage" data-stage="history">${escapeHtml(t('winnerHistory'))}</button>
      </div>
    </div>`;

  if (wheelState.stage === 'setup') {
    const pKey = wheelState.purposeKey || 'bazar';
    const year = parseInt(String(state.activeMonth || '').split('-')[0], 10) || new Date().getFullYear();
    const targetMonth = wheelState.targetMonth || state.activeMonth;
    const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
    const monthNames = state.lang === 'bn'
      ? ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর']
      : ['January','February','March','April','May','June','July','August','September','October','November','December'];

    return `
      <section class="stack-section">
        ${navBar}
        <form class="iso-card stack" style="max-width:30rem;" data-form="wheel-setup">
          <div class="field-group">
            <label class="field-label">${escapeHtml(t('drawPurpose'))}</label>
            <div class="iso-seg">
              <button type="button" data-action="wheel-purpose-pick" data-key="bazar" aria-pressed="${pKey === 'bazar'}">${escapeHtml(t('purposeBazar'))}</button>
              <button type="button" data-action="wheel-purpose-pick" data-key="clean" aria-pressed="${pKey === 'clean'}">${escapeHtml(t('purposeClean'))}</button>
              <button type="button" data-action="wheel-purpose-pick" data-key="other" aria-pressed="${pKey === 'other'}">${escapeHtml(t('purposeOther'))}</button>
            </div>
            <input type="hidden" name="purposeKey" value="${escapeHtml(pKey)}">
          </div>

          ${pKey === 'other' ? `
            <div class="field-group">
              <label class="field-label" for="whPurpose">${escapeHtml(t('drawPurpose'))}</label>
              <input id="whPurpose" name="purpose" type="text" class="iso-field" value="${escapeHtml(wheelState.purpose)}" placeholder="${escapeHtml(t('drawPurposePh'))}" required>
            </div>` : ''}

          ${pKey === 'bazar' ? `
            <div class="field-group">
              <label class="field-label">${escapeHtml(t('drawDayMode'))}</label>
              <div class="iso-seg">
                <button type="button" data-action="wheel-day-mode-pick" data-mode="auto" aria-pressed="${wheelState.dayMode !== 'custom'}">${escapeHtml(t('modeAuto'))}</button>
                <button type="button" data-action="wheel-day-mode-pick" data-mode="custom" aria-pressed="${wheelState.dayMode === 'custom'}">${escapeHtml(t('modeCustom'))}</button>
              </div>
              <input type="hidden" name="dayMode" value="${escapeHtml(wheelState.dayMode || 'auto')}">
            </div>
            <div class="field-group">
              <label class="field-label">${escapeHtml(t('targetMonthLabel'))}</label>
              <button type="button" class="iso-field iso-act" style="display:flex;align-items:center;justify-content:space-between;text-align:left;cursor:pointer;" data-action="open-wheel-month-picker">
                <span>${escapeHtml(monthNames[(parseInt(String(targetMonth).split('-')[1], 10) || 1) - 1])} ${year} (${getDaysInMonth(targetMonth)} ${escapeHtml(t('daysUnit'))})</span>
                ${icon('chevDown', 'icon-sm')}
              </button>
              <input type="hidden" name="targetMonth" value="${escapeHtml(targetMonth)}">
            </div>` : ''}

          <div class="field-group">
            <label class="field-label">${escapeHtml(t('spinDuration'))}</label>
            <button type="button" class="iso-field iso-act" style="display:flex;align-items:center;justify-content:space-between;text-align:left;cursor:pointer;" data-action="open-wheel-duration-picker">
              <span>${wheelState.durationSec}s</span>
              ${icon('chevDown', 'icon-sm')}
            </button>
            <input type="hidden" name="durationSec" value="${wheelState.durationSec}">
          </div>
          <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('startDraw'))}</button>
        </form>
      </section>`;
  }

  if (wheelState.stage === 'history') {
    const history = state.wheelHistory || [];
    const grouped = new Map();
    for (const item of history) {
      const key = item.drawId || item.purpose || 'General';
      if (!grouped.has(key)) grouped.set(key, { purpose: item.purpose || 'General', drawId: key, date: item.date || '', items: [] });
      grouped.get(key).items.push(item);
    }

    return `
      <section class="stack-section">
        ${navBar}
        ${grouped.size === 0
          ? `<div class="iso-card empty-state">${icon('clock', 'icon-lg')}<div class="t-body muted">${escapeHtml(t('noWinnersYet'))}</div></div>`
          : `<div class="stack">${Array.from(grouped.values()).reverse().map((grp) => {
              const sorted = grp.items.slice().sort((a, b) => Number(a.rank || 0) - Number(b.rank || 0));
              return `
                <div class="iso-card stack">
                  <div class="row-between">
                    <div>
                      <h2 class="t-title-md" style="margin:0;">${escapeHtml(grp.purpose)}</h2>
                      ${grp.date ? `<div class="t-caption muted">${escapeHtml(grp.date)}</div>` : ''}
                    </div>
                    <div class="row-inline">
                      <span class="state-pill state-pill--neutral">${sorted.length}</span>
                      ${editable ? `<button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;color:var(--status-danger-fg);" data-action="wheel-delete-group" data-draw-id="${escapeHtml(grp.drawId)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-sm')}</button>` : ''}
                    </div>
                  </div>
                  <div class="list-group">
                    ${sorted.map((it, idx) => `
                      <div class="iso-row">
                        <div class="iso-avatar" aria-hidden="true">${it.rank || (idx + 1)}</div>
                        <div style="min-width:0;">
                          <div class="row-title truncate">${escapeHtml(it.winner)}</div>
                          <div class="row-sub">${Array.isArray(it.dates) && it.dates.length ? `${it.dates.join(', ')}` : escapeHtml(it.date || '')}</div>
                        </div>
                        <div class="row-right">
                          <span class="state-pill state-pill--paid">#${it.rank || (idx + 1)}</span>
                          ${it.days ? `<span class="t-caption muted num">${it.days} ${escapeHtml(t('daysUnit'))}</span>` : ''}
                        </div>
                      </div>`).join('')}
                  </div>
                </div>`;
            }).join('')}</div>`}
      </section>`;
  }

  return `
    <section class="stack-section">
      ${navBar}
      ${wheelState.completed ? `
        <div class="iso-card stack" style="border-color:var(--status-paid-fg);background:var(--status-paid-bg);">
          <div class="row-between">
            <h2 class="t-title-md" style="margin:0;color:var(--status-paid-fg);">${escapeHtml(t('drawCompletedTitle'))}</h2>
            <div class="row-inline">
              <button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-restart-draw">${escapeHtml(t('restartDrawBtn'))}</button>
              <button type="button" class="iso-btn iso-btn--primary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-finish-to-history">${escapeHtml(t('finishDrawBtn'))}</button>
            </div>
          </div>
        </div>` : ''}
      <div class="wheel-layout">
        <div class="iso-card wheel-stage">
          <div class="row-between" style="width:100%;">
            <span class="t-title-md">${escapeHtml(wheelState.purpose || t('luckyWheel'))}</span>
            <button type="button" class="iso-btn iso-btn--danger iso-act" style="min-height:2rem;padding:0 var(--space-3);font:var(--micro);" data-action="wheel-finish-draw">${escapeHtml(t('finishDrawBtn'))}</button>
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
            <button type="button" class="iso-btn ${wheelState.showRatio ? 'iso-btn--primary' : 'iso-btn--secondary'} iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-toggle-ratio">${escapeHtml(t('advancedWeights'))}</button>
            ${wheelState.showRatio
              ? `<button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--label);" data-action="wheel-reset-ratio">${escapeHtml(t('resetRatioBtn'))}</button>`
              : ''}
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
              const share = getEntrySharePct(entry);
              const rVal = Math.max(1, Number(entry.ratio || 1));
              return `
                <div class="wheel-entry-row">
                  <span class="wheel-swatch" style="background:${color};"></span>
                  <span class="t-body truncate" style="flex:1;font-weight:var(--weight-medium);">${escapeHtml(entry.name)}</span>
                  ${wheelState.showRatio
                    ? `<div class="ratio-stepper">
                         <button type="button" class="ratio-btn" data-action="wheel-ratio-step" data-id="${escapeHtml(entry.id)}" data-delta="-1" aria-label="-">−</button>
                         <span class="ratio-val num">${rVal}×</span>
                         <button type="button" class="ratio-btn" data-action="wheel-ratio-step" data-id="${escapeHtml(entry.id)}" data-delta="1" aria-label="+">+</button>
                       </div>
                       <span class="t-caption muted num" style="min-width:2.25rem;text-align:right;">${share}%</span>`
                    : `<span class="t-caption muted num" style="min-width:2.5rem;text-align:right;font-weight:var(--weight-semibold);">${rVal}× (${share}%)</span>`}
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

  const totalRatio = entries.reduce((s, e) => s + Math.max(1, Number(e.ratio || 1)), 0) || 1;
  let start = wheelState.angle;

  entries.forEach((entry, idx) => {
    const slice = (Math.max(1, Number(entry.ratio || 1)) / totalRatio) * Math.PI * 2;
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
      const totalRatio = wheelState.entries.reduce((s, e) => s + Math.max(1, Number(e.ratio || 1)), 0) || 1;
      let acc = 0;
      let winnerIdx = 0;
      for (let i = 0; i < wheelState.entries.length; i++) {
        acc += (Math.max(1, Number(wheelState.entries[i].ratio || 1)) / totalRatio) * Math.PI * 2;
        if (normAngle <= acc) { winnerIdx = i; break; }
      }
      wheelState.lastWinnerIndex = winnerIdx;
      if (typeof onFinish === 'function') onFinish(wheelState.entries[winnerIdx], winnerIdx);
    }
  }

  requestAnimationFrame(frame);
}
