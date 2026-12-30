// ============================================================
//  ISOTOPE MESS v4 — js/app.js
//  Main orchestrator: event delegation, modals, exports, init
// ============================================================

import {
  BILL_KEYS, cellGlyph, DEFAULT_CUSTOM_ADJ_LABEL_BN, DEFAULT_YEAR,
  EMPTY_BILL_STATUS, EMPTY_FIXED_COSTS, fmtMeals, fmtMoney, formatMonthLabel,
  getNoticeTypeMeta, icon, NOTICE_TYPES,
} from './config.js';
import {
  loadCacheLocally, loadFromFirestore, loadPrefsLocally,
  resetYearInFirestore, saveAdminPasswordHash, saveAllToFirestore,
  savePrefsLocally, saveServerDevMode, syncProdToDev,
} from './db.js';
import {
  escapeHtml, isLocalDevHost, normalizeName,
  sanitizeMeals, sanitizeMoney, sanitizeText, sha256, verifyPassword,
} from './security.js';
import {
  computeMonthMetrics, createYearMonths, generateMemberId,
  getYearFromKey, hydrateActiveMonth, saveActiveMonthToDict,
  state, syncMembersForMonth,
} from './store.js';
import {
  computeBazarDaysForRank, drawLuckyWheel, getDaysInMonth,
  resetWheelEntriesToMembers, resetWheelRatios,
  setWheelEntryRatio, spinLuckyWheel, toggleContactExpand, wheelState,
} from './features.js';
import {
  renderMainView, renderOnboardingScreen, setAdminTab,
  setHighlightedMessMember, setSelectedDepositMember,
  setSelectedEditMember, setSelectedJoinMonth, setSelectedNoticeType,
  setTxnFilter, showToast, t,
} from './ui.js';

let pendingOnboardingId = '';
let pendingConfirmFn = null;
let pendingUnlockScope = 'admin';

function openConfirmSheet(title, message, onConfirm, isDanger = false) {
  pendingConfirmFn = onConfirm;
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;${isDanger ? 'color:var(--status-danger-fg);' : ''}">${escapeHtml(title)}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <p class="t-body secondary" style="margin:0;">${escapeHtml(message)}</p>
    <div class="modal-actions">
      <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="iso-btn ${isDanger ? 'iso-btn--danger' : 'iso-btn--primary'} iso-act" data-action="confirm-yes">${escapeHtml(t('confirm'))}</button>
    </div>`);
}

function openOtherReasonSheet(amount = 0, returnToCalcMonth = null) {
  const label = state.customAdjLabel || t('otherLabel');
  openSheet(`
    <div class="modal-head">
      <div class="row-inline">
        ${returnToCalcMonth ? `<button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;" data-action="back-to-calc" data-month="${escapeHtml(returnToCalcMonth)}" aria-label="${escapeHtml(t('backBtn'))}">${icon('chevLeft', 'icon-sm')}</button>` : ''}
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('otherReasonTitle'))}</h2>
      </div>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="list-group">
      <div class="iso-row">
        ${cellGlyph(2, 'k-utility')}
        <div class="row-title">${escapeHtml(label)}</div>
        <div class="t-amount num">${escapeHtml(fmtMoney(Number(amount || 0), true))}</div>
      </div>
    </div>`);
}

function openUtilityBreakdownSheet(monthKey = state.activeMonth) {
  const mDoc = state.months[monthKey] || { fixedCosts: state.fixedCosts, billStatus: state.billStatus, members: state.members, transactions: state.transactions };
  const m = computeMonthMetrics(mDoc);
  openSheet(`
    <div class="modal-head">
      <div class="row-inline">
        <button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;" data-action="back-to-calc" data-month="${escapeHtml(monthKey)}" aria-label="${escapeHtml(t('backBtn'))}">${icon('chevLeft', 'icon-sm')}</button>
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('utilityBills'))}</h2>
      </div>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="list-group">
      ${BILL_KEYS.map(k => `
        <div class="iso-row">
          ${cellGlyph(2, 'k-utility')}
          <div style="min-width:0;">
            <div class="row-title truncate">${escapeHtml(t(k))}</div>
            <div class="row-sub num">${escapeHtml(t('total'))}: ${escapeHtml(fmtMoney(m.fixedCosts[k]))}</div>
          </div>
          <div class="t-amount num">${escapeHtml(fmtMoney(m.perHead[k], true))}</div>
        </div>`).join('')}
      <div class="iso-row" style="background:var(--bg-surface-subtle);">
        ${cellGlyph(2, 'k-utility')}
        <div class="row-title" style="font-weight:var(--weight-bold);">${escapeHtml(t('perHead'))} ${escapeHtml(t('total'))}</div>
        <div class="t-title-md num">${escapeHtml(fmtMoney(m.utilitiesPerHead, true))}</div>
      </div>
    </div>`);
}

function openAdminTabPicker() {
  const tabs = [
    ['deposit', t('tabDeposit')],
    ['bills', t('tabBills')],
    ['edit', t('tabEdit')],
    ['members', t('tabMembers')],
    ['notices', t('tabNotices')],
    ['tools', t('tabTools')],
  ];
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('adminPanel'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="member-pick-list">
      ${tabs.map(([id, label]) => `
        <button type="button" class="member-pick-btn iso-act" data-action="pick-admin-tab" data-tab="${id}">
          <span class="t-body" style="flex:1;">${escapeHtml(label)}</span>
          ${icon('chevRight', 'icon-xs')}
        </button>`).join('')}
    </div>`);
}

let calcNavStack = [];

function openCalcBreakdownSheet(monthKey = state.activeMonth) {
  const isCurrent = monthKey === state.activeMonth;
  const mDoc = isCurrent
    ? { fixedCosts: state.fixedCosts, billStatus: state.billStatus, members: state.members, transactions: state.transactions }
    : (state.months[monthKey] || null);
  if (!mDoc) return;

  const m = computeMonthMetrics(mDoc);
  const sel = state.members.find(x => x.id === state.currentUserId || normalizeName(x.name) === normalizeName(state.currentUserId)) || state.members[0];
  const me = m.memberRows.find(r => (sel && (r.id === sel.id || normalizeName(r.name) === normalizeName(sel.name)))) || m.memberRows[0];
  if (!me) return;

  const isJan = monthKey.endsWith('-01');
  const [yStr, moStr] = monthKey.split('-');
  const prevMonthKey = isJan ? null : `${yStr}-${String(parseInt(moStr, 10) - 1).padStart(2, '0')}`;
  const net = me.netWithRent;
  const finalLabel = net > 0.005 ? `${t('netPayableWithRent')} (${t('due')})`
    : net < -0.005 ? `${t('netPayableWithRent')} (${t('credit')})`
    : `${t('netPayableWithRent')} (${t('allClear')})`;
  const hasBack = calcNavStack.length > 0;

  openSheet(`
    <div class="modal-head">
      <div class="row-inline">
        ${hasBack ? `<button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;" data-action="back-to-calc" aria-label="${escapeHtml(t('backBtn'))}">${icon('chevLeft', 'icon-sm')}</button>` : ''}
        <div>
          <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('calcBreakdownTitle'))}</h2>
          <div class="t-caption muted">${escapeHtml(formatMonthLabel(monthKey, state.lang))}</div>
        </div>
      </div>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="calc-step-list">
      <div class="calc-step">
        <div class="calc-step-label">
          <span class="t-label">${escapeHtml(t('mealRate'))}</span>
          <span class="calc-step-sub num">${escapeHtml(fmtMoney(m.totalBazar))} ÷ ${escapeHtml(fmtMeals(m.totalMeals))}</span>
        </div>
        <span class="t-amount num">${escapeHtml(fmtMoney(m.mealRate, true))}</span>
      </div>
      <div class="calc-step calc-step--op-add">
        <div class="calc-step-label">
          <span class="t-label">+ ${escapeHtml(t('meals'))}</span>
          <span class="calc-step-sub num">${escapeHtml(fmtMeals(me.meals))} × ${escapeHtml(fmtMoney(m.mealRate, true))}</span>
        </div>
        <span class="t-amount num">${escapeHtml(fmtMoney(me.mealCost, true))}</span>
      </div>
      <button type="button" class="calc-step calc-step--op-add iso-act" style="border:0;width:100%;text-align:left;cursor:pointer;" data-action="open-util-detail" data-month="${escapeHtml(monthKey)}">
        <div class="calc-step-label">
          <span class="t-label row-inline" style="gap:2px;">+ ${escapeHtml(t('utility'))}${icon('chevRight', 'icon-xs')}</span>
          <span class="calc-step-sub num">${escapeHtml(fmtMoney(m.fixedTotal))} ÷ ${m.memberCount}</span>
        </div>
        <span class="t-amount num">${escapeHtml(fmtMoney(me.utilitiesPerHead, true))}</span>
      </button>
      <button type="button" class="calc-step calc-step--op-add iso-act" style="border:0;width:100%;text-align:left;cursor:pointer;" data-action="open-other-from-calc" data-amount="${me.fridgeAdj}" data-month="${escapeHtml(monthKey)}">
        <div class="calc-step-label"><span class="t-label row-inline" style="gap:2px;">+ ${escapeHtml(t('otherLabel'))}${icon('chevRight', 'icon-xs')}</span></div>
        <span class="t-amount num">${escapeHtml(fmtMoney(me.fridgeAdj, true))}</span>
      </button>
      ${prevMonthKey ? `
        <button type="button" class="calc-step calc-step--op-add iso-act" style="border:0;width:100%;text-align:left;cursor:pointer;" data-action="open-prev-calc" data-prev="${escapeHtml(prevMonthKey)}" data-return="${escapeHtml(monthKey)}">
          <div class="calc-step-label"><span class="t-label row-inline" style="gap:2px;">+ ${escapeHtml(t('prevBalance'))}${icon('chevRight', 'icon-xs')}</span></div>
          <span class="t-amount num">${escapeHtml(fmtMoney(me.prevAdj, true))}</span>
        </button>` : `
        <div class="calc-step calc-step--op-add">
          <div class="calc-step-label"><span class="t-label">+ ${escapeHtml(t('prevBalance'))}</span></div>
          <span class="t-amount num">${escapeHtml(fmtMoney(me.prevAdj, true))}</span>
        </div>`}
      <div class="calc-step calc-step--op-add">
        <div class="calc-step-label"><span class="t-label">+ ${escapeHtml(t('seatRent'))}</span></div>
        <span class="t-amount num">${escapeHtml(fmtMoney(me.rent))}</span>
      </div>
      <div class="calc-step calc-step--op-sub">
        <div class="calc-step-label"><span class="t-label">− ${escapeHtml(t('yourBazar'))}</span></div>
        <span class="t-amount num">−${escapeHtml(fmtMoney(me.bazar))}</span>
      </div>
      <button type="button" class="calc-step calc-step--op-sub iso-act" style="border:0;width:100%;text-align:left;cursor:pointer;" data-action="go-my-txns" data-name="${escapeHtml(me.name)}">
        <div class="calc-step-label"><span class="t-label row-inline" style="gap:2px;">− ${escapeHtml(t('totalDeposit'))}${icon('chevRight', 'icon-xs')}</span></div>
        <span class="t-amount num">−${escapeHtml(fmtMoney(me.totalDeposit))}</span>
      </button>
      <div class="calc-step calc-step--total">
        <span class="t-label">${escapeHtml(finalLabel)}</span>
        <span class="t-kpi num">${escapeHtml(fmtMoney(Math.abs(net), true))}</span>
      </div>
    </div>`);
}

// ---------- Modal / Drawer Shell ----------
function openSheet(html) {
  const host = document.getElementById('modalHost');
  if (!host) return;
  host.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><div class="modal-sheet" role="dialog" aria-modal="true" data-stop-prop="true">${html}</div></div>`;
}

function closeSheet() {
  const host = document.getElementById('modalHost');
  if (host) host.innerHTML = '';
}

function openMoreDrawer() {
  const host = document.getElementById('drawerHost');
  if (!host) return;
  host.innerHTML = `
    <div class="drawer-backdrop" data-action="close-drawer">
      <aside class="drawer-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('moreTitle'))}" data-stop-prop="true">
        <div class="modal-head">
          <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('moreTitle'))}</h2>
          <button type="button" class="iso-icon-btn iso-act" data-action="close-drawer" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
        </div>

        <div class="list-group">
          <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="open-admin-entry">
            ${icon('shield')}
            <div>
              <div class="row-title">${escapeHtml(t('adminPanel'))}</div>
              <div class="row-sub">${escapeHtml(state.isAdmin ? t('active') : t('adminUnlock'))}</div>
            </div>
            ${icon('chevRight', 'icon-sm')}
          </button>

          <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="open-feature" data-tab="payments">
            ${icon('receipt')}
            <div>
              <div class="row-title">${escapeHtml(t('paymentMethods'))}</div>
              <div class="row-sub">${escapeHtml(t('paymentMethodsSub'))}</div>
            </div>
            ${icon('chevRight', 'icon-sm')}
          </button>

          <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="open-feature" data-tab="contacts">
            ${icon('users')}
            <div>
              <div class="row-title">${escapeHtml(t('contacts'))}</div>
              <div class="row-sub">${escapeHtml(t('contactsSub'))}</div>
            </div>
            ${icon('chevRight', 'icon-sm')}
          </button>

          <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="open-feature" data-tab="wheel">
            ${icon('settings')}
            <div>
              <div class="row-title">${escapeHtml(t('luckyWheel'))}</div>
              <div class="row-sub">${escapeHtml(t('luckyWheelSub'))}</div>
            </div>
            ${icon('chevRight', 'icon-sm')}
          </button>

          <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="open-feature" data-tab="install">
            ${icon('download')}
            <div>
              <div class="row-title">${escapeHtml(t('installApp'))}</div>
              <div class="row-sub">${escapeHtml(t('installAppSub'))}</div>
            </div>
            ${icon('chevRight', 'icon-sm')}
          </button>

          <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="open-member-picker">
            ${icon('user')}
            <div>
              <div class="row-title">${escapeHtml(t('switchMember'))}</div>
              <div class="row-sub">${escapeHtml(state.members.find(m => m.id === state.currentUserId || normalizeName(m.name) === normalizeName(state.currentUserId))?.name || '—')}</div>
            </div>
            ${icon('chevRight', 'icon-sm')}
          </button>

          <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="toggle-lang">
            ${icon('globe')}
            <div>
              <div class="row-title">${escapeHtml(t('language'))}</div>
              <div class="row-sub">${state.lang === 'bn' ? 'বাংলা' : 'English'}</div>
            </div>
            <span class="state-chip state-chip--neutral">${state.lang === 'bn' ? 'EN' : 'বাং'}</span>
          </button>

          <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="toggle-theme">
            ${icon(state.theme === 'dark' ? 'sun' : 'moon')}
            <div>
              <div class="row-title">${escapeHtml(t('theme'))}</div>
              <div class="row-sub">${escapeHtml(state.theme === 'dark' ? t('dark') : t('light'))}</div>
            </div>
            <span class="state-pill state-pill--neutral">${escapeHtml(state.theme === 'dark' ? t('light') : t('dark'))}</span>
          </button>
        </div>

        <div class="stack-tight">
          <div class="t-label muted" style="padding-inline:var(--space-1);">${escapeHtml(t('exportsTitle'))}</div>
          <div class="list-group">
            <button type="button" class="iso-row iso-act" style="width:100%;border:0;text-align:left;cursor:pointer;" data-action="open-export-sheet" data-scope="personal">
              ${icon('download', 'icon-sm')}
              <div>
                <div class="row-title">${escapeHtml(t('saveDataBtn'))}</div>
                <div class="row-sub">${escapeHtml(t('personalExportHint'))}</div>
              </div>
              ${icon('chevRight', 'icon-xs')}
            </button>
          </div>
        </div>

        <div class="drawer-footer-brand">
          <div class="t-caption" style="font-weight:var(--weight-semibold);color:var(--text-primary);">Isotope Mess · v4.7 (${escapeHtml((isLocalDevHost() || state.developerMode) ? t('devLabel') : t('prodLabel'))})</div>
          <div class="t-micro muted">© 2026–2027 Abdullah Al Azmain</div>
        </div>
      </aside>
    </div>`;
}

function closeMoreDrawer() {
  const host = document.getElementById('drawerHost');
  if (host) host.innerHTML = '';
}

// ---------- Specific Modals ----------
function openMonthPicker() {
  const year = getYearFromKey(state.activeMonth);
  const items = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    const active = key === state.activeMonth;
    return `<button type="button" class="member-pick-btn iso-act" aria-pressed="${active}" data-action="select-month" data-month="${key}">${icon('calendar', 'icon-sm')}<span>${escapeHtml(formatMonthLabel(key, state.lang))}</span></button>`;
  }).join('');
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${year}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="member-pick-list">${items}</div>`);
}

function openNoticesSheet() {
  const list = state.notices || [];
  const body = list.length === 0
    ? `<div class="empty-state" style="padding:var(--space-6);">${icon('bell', 'icon-lg')}<div class="t-body muted">${escapeHtml(t('noNotices'))}</div></div>`
    : `<div class="stack">${list.map(n => {
        const nm = getNoticeTypeMeta(n.type);
        const nl = state.lang === 'bn' ? nm.bn : nm.en;
        return `<div class="notice-item ${nm.cls}">${icon('bell', 'icon-sm')}<div style="flex:1;min-width:0;"><div class="t-caption" style="font-weight:var(--weight-bold);margin-bottom:2px;">${escapeHtml(nl)}</div><div class="t-body-lg" style="word-break:break-word;">${escapeHtml(n.text)}</div></div></div>`;
      }).join('')}</div>`;
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('notices'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    ${body}`);
}

function openMemberPicker() {
  pendingOnboardingId = state.currentUserId || '';
  renderOnboardingScreen(true, pendingOnboardingId);
}

function openAdminUnlockModal(showChange = false, scope = 'admin') {
  pendingUnlockScope = scope || 'admin';
  const needsSetup = !state.adminPasswordHash && !state.legacyPassword;
  if (needsSetup) {
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('adminPanel'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <form class="stack" data-form="admin-setup">
        <p class="t-caption muted" style="margin:0;">Set an admin password to store securely in Firestore (app/config).</p>
        <div class="field-group">
          <label class="field-label" for="admSetupPass">${escapeHtml(t('newPassword'))}</label>
          <input id="admSetupPass" name="newPass" type="password" minlength="4" class="iso-field" required autofocus autocomplete="new-password">
        </div>
        <div class="modal-actions">
          <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
          <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('save'))}</button>
        </div>
      </form>`);
    return;
  }

  if (showChange) {
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('changePassword'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <form class="stack" data-form="change-pass">
        <div class="field-group">
          <label class="field-label" for="cpCurr">${escapeHtml(t('currPassword'))}</label>
          <input id="cpCurr" name="currPass" type="password" class="iso-field" required autofocus autocomplete="current-password">
        </div>
        <div class="field-group">
          <label class="field-label" for="cpNew">${escapeHtml(t('newPassword'))}</label>
          <input id="cpNew" name="newPass" type="password" minlength="4" class="iso-field" required autocomplete="new-password">
        </div>
        <div class="modal-actions">
          <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="open-admin-unlock">${escapeHtml(t('cancel'))}</button>
          <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('save'))}</button>
        </div>
      </form>`);
    return;
  }

  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('adminUnlock'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <form class="stack" data-form="admin-unlock">
      <div class="field-group">
        <label class="field-label" for="admPassInput">${escapeHtml(t('password'))}</label>
        <input id="admPassInput" name="password" type="password" class="iso-field" required autofocus autocomplete="current-password">
      </div>
      <div class="row-between">
        <button type="button" class="iso-btn iso-btn--quiet iso-act" style="padding:0;min-height:auto;font:var(--caption);" data-action="open-change-pass">${escapeHtml(t('changePassword'))}</button>
        <div class="modal-actions">
          <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
          <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('confirm'))}</button>
        </div>
      </div>
    </form>`);
}

function openTxnEditModal(txn = null) {
  const names = state.members.map(m => m.name);
  const isEdit = Boolean(txn);
  const amt = isEdit ? Number(txn.amount || 0) : '';
  const type = isEdit && amt < 0 ? 'withdraw' : 'deposit';

  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(isEdit ? t('edit') : t('addTxn'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <form class="stack" data-form="txn-modal">
      <input type="hidden" name="id" value="${isEdit ? escapeHtml(txn.id) : ''}">
      <div class="iso-seg">
        <button type="button" data-action="modal-txn-type" data-type="deposit" aria-pressed="${type === 'deposit'}" id="mBtnDep">${escapeHtml(t('deposit'))}</button>
        <button type="button" data-action="modal-txn-type" data-type="withdraw" aria-pressed="${type === 'withdraw'}" id="mBtnWdr">${escapeHtml(t('withdraw'))}</button>
      </div>
      <input type="hidden" name="txnType" id="modalTxnType" value="${type}">
      <div class="field-group">
        <label class="field-label" for="mTxnMem">${escapeHtml(t('memberName'))}</label>
        <select id="mTxnMem" name="member" class="iso-field" required>
          ${names.map(n => `<option value="${escapeHtml(n)}" ${isEdit && txn.member === n ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="mTxnAmt">${escapeHtml(t('amount'))}</label>
        <input id="mTxnAmt" name="amount" type="number" step="0.01" inputmode="decimal" class="iso-field" value="${isEdit ? Math.abs(amt) : ''}" required>
      </div>
      <div class="field-group">
        <label class="field-label" for="mTxnDateStr">${escapeHtml(t('dateTime'))}</label>
        <input id="mTxnDateStr" name="rawDateStr" type="text" class="iso-field" value="${isEdit ? escapeHtml(txn.date || '') : ''}" placeholder="${escapeHtml(t('autoNow'))}">
      </div>
      <div class="field-group">
        <label class="field-label" for="mTxnNote">${escapeHtml(t('note'))}</label>
        <input id="mTxnNote" name="note" type="text" class="iso-field" value="${isEdit ? escapeHtml(txn.note || '') : ''}" placeholder="${escapeHtml(t('defaultCashNote'))}">
      </div>
      <div class="modal-actions">
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('save'))}</button>
      </div>
    </form>`);
}

function openRemoveMemberSheet(memberId) {
  const m = state.masterMembers.find(x => x.id === memberId);
  if (!m) return;
  const year = getYearFromKey(state.activeMonth);
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);

  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('remove'))}: ${escapeHtml(m.name)}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <form class="stack" data-form="remove-member">
      <input type="hidden" name="id" value="${escapeHtml(m.id)}">
      <div class="field-group">
        <label class="field-label" for="rmLeave">${escapeHtml(t('leaveMonth'))}</label>
        <select id="rmLeave" name="leaveMonth" class="iso-field">
          ${months.map(k => `<option value="${k}" ${k === state.activeMonth ? 'selected' : ''}>${escapeHtml(formatMonthLabel(k, state.lang))}</option>`).join('')}
        </select>
        <span class="t-caption muted">${escapeHtml(t('leaveHint'))}</span>
      </div>
      <div class="modal-actions">
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="iso-btn iso-btn--danger iso-act">${escapeHtml(t('remove'))}</button>
      </div>
    </form>`);
}

let calViewYear = new Date().getFullYear();
let calViewMonth = new Date().getMonth();

function openDatePickerSheet() {
  const curVal = document.getElementById('admTxnDateOnly')?.value || '';
  const today = new Date();
  if (curVal) {
    const [y, m] = curVal.split('-').map(Number);
    if (y && m) { calViewYear = y; calViewMonth = m - 1; }
  }
  renderCalendarSheet(curVal, today);
}

function renderCalendarSheet(selectedStr, today = new Date()) {
  const firstDay = new Date(calViewYear, calViewMonth, 1).getDay();
  const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
  const monthKey = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}`;
  const weekdays = state.lang === 'bn' ? ['রবি','সোম','মঙ্গল','বুধ','বৃহঃ','শুক্র','শনি'] : ['Su','Mo','Tu','We','Th','Fr','Sa'];

  let cells = '';
  for (let i = 0; i < firstDay; i++) cells += '<span></span>';
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = today.getFullYear() === calViewYear && today.getMonth() === calViewMonth && today.getDate() === d;
    const isSel = selectedStr === ds;
    cells += `<button type="button" class="cal-day iso-act ${isToday ? 'is-today' : ''}" aria-pressed="${isSel}" data-action="pick-cal-date" data-date="${ds}">${d}</button>`;
  }

  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('pickDate'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="cal-head">
      <button type="button" class="iso-icon-btn iso-act" data-action="cal-nav" data-delta="-1">${icon('chevLeft', 'icon-sm')}</button>
      <div class="t-title-md">${escapeHtml(formatMonthLabel(monthKey, state.lang))}</div>
      <button type="button" class="iso-icon-btn iso-act" data-action="cal-nav" data-delta="1">${icon('chevRight', 'icon-sm')}</button>
    </div>
    <div class="cal-weekdays">${weekdays.map(w => `<div class="cal-weekday">${w}</div>`).join('')}</div>
    <div class="cal-days">${cells}</div>`);
}

function openTimePickerSheet() {
  const curVal = document.getElementById('admTxnTimeOnly')?.value || '';
  const now = new Date();
  const [curH, curM] = curVal ? curVal.split(':').map(Number) : [now.getHours(), now.getMinutes()];
  const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
  const mins = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('pickTime'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="time-grid">
      <div class="stack-tight">
        <div class="t-caption muted" style="text-align:center;">HH</div>
        <div class="time-col" id="timeHourCol">
          ${hours.map(h => `<button type="button" class="time-opt iso-act" aria-pressed="${Number(h) === curH}" data-action="pick-time-hour" data-val="${h}">${h}</button>`).join('')}
        </div>
      </div>
      <div class="stack-tight">
        <div class="t-caption muted" style="text-align:center;">MM</div>
        <div class="time-col" id="timeMinCol">
          ${mins.map(m => `<button type="button" class="time-opt iso-act" aria-pressed="${Math.floor(curM / 5) * 5 === Number(m)}" data-action="pick-time-min" data-val="${m}">${m}</button>`).join('')}
        </div>
      </div>
    </div>
    <div class="modal-actions">
      <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="iso-btn iso-btn--primary iso-act" data-action="confirm-time-pick">${escapeHtml(t('confirm'))}</button>
    </div>`);
}

function openKpiBreakdown(kind) {
  const m = computeMonthMetrics({
    fixedCosts: state.fixedCosts, billStatus: state.billStatus,
    members: state.members, transactions: state.transactions,
  });

  if (kind === 'mealRate') {
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('mealRate'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <div class="list-group">
        <div class="iso-row">${cellGlyph(4, 'k-bazar')}<div class="row-title">${escapeHtml(t('totalBazar'))}</div><div class="t-amount num">${escapeHtml(fmtMoney(m.totalBazar))}</div></div>
        <div class="iso-row">${cellGlyph(1, 'k-meals')}<div class="row-title">${escapeHtml(t('totalMeals'))}</div><div class="t-amount num">${escapeHtml(fmtMeals(m.totalMeals))}</div></div>
        <div class="iso-row" style="background:var(--bg-surface-subtle);">${cellGlyph(1, 'k-meals')}<div class="row-title">${escapeHtml(t('mealRate'))}</div><div class="t-kpi num">${escapeHtml(fmtMoney(m.mealRate, true))}</div></div>
      </div>`);
    return;
  }

  const cfg = kind === 'bazar'
    ? { title: t('totalBazar'), glyph: cellGlyph(4, 'k-bazar'), total: fmtMoney(m.totalBazar), val: r => fmtMoney(r.bazar) }
    : kind === 'meals'
      ? { title: t('totalMeals'), glyph: cellGlyph(1, 'k-meals'), total: fmtMeals(m.totalMeals), val: r => fmtMeals(r.meals) }
      : { title: t('totalSeatRent'), glyph: cellGlyph(3, 'k-rent'), total: fmtMoney(m.totalSeatRent), val: r => fmtMoney(r.rent) };

  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(cfg.title)} · ${escapeHtml(t('breakdown'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="list-group">
      ${m.memberRows.map(r => `
        <div class="iso-row">
          <div class="iso-avatar" aria-hidden="true">${escapeHtml(r.name.charAt(0).toUpperCase())}</div>
          <div class="row-title truncate">${escapeHtml(r.name)}</div>
          <div class="t-amount num">${escapeHtml(cfg.val(r))}</div>
        </div>`).join('')}
      <div class="iso-row" style="background:var(--bg-surface-subtle);">
        ${cfg.glyph}
        <div class="row-title" style="font-weight:var(--weight-bold);">${escapeHtml(t('total'))}</div>
        <div class="t-title-md num">${escapeHtml(cfg.total)}</div>
      </div>
    </div>`);
}

function openResetYearSheet() {
  const realYear = new Date().getFullYear();
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;color:var(--status-danger-fg);">${escapeHtml(t('resetYear'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <form class="stack" data-form="reset-year">
      <p class="t-caption muted" style="margin:0;">${escapeHtml(t('resetWarn'))}</p>
      <div class="export-grid">
        <button type="button" class="export-tile iso-act" data-action="export-excel" data-scope="admin" data-full-year="true">${icon('download', 'icon-sm')}<span>Excel</span></button>
        <button type="button" class="export-tile iso-act" data-action="export-csv" data-scope="admin" data-full-year="true">${icon('download', 'icon-sm')}<span>CSV</span></button>
        <button type="button" class="export-tile iso-act" data-action="export-md" data-scope="admin" data-full-year="true">${icon('download', 'icon-sm')}<span>Markdown</span></button>
        <button type="button" class="export-tile iso-act" data-action="export-json" data-scope="admin">${icon('download', 'icon-sm')}<span>JSON</span></button>
        <button type="button" class="export-tile iso-act" data-action="print-pdf" data-scope="admin" data-full-year="true">${icon('printer', 'icon-sm')}<span>PDF</span></button>
      </div>
      <div class="field-group">
        <label class="field-label" for="ryYear">${escapeHtml(t('resetYearLabel'))}</label>
        <input id="ryYear" name="targetYear" type="number" min="2020" max="2100" class="iso-field" value="${realYear}" required>
      </div>
      <label class="row-inline" style="cursor:pointer;">
        <input type="checkbox" name="backupDone" required style="width:1.25rem;height:1.25rem;">
        <span class="t-label">Backup downloaded</span>
      </label>
      ${isLocalDevHost() ? '' : `
      <div class="field-group">
        <label class="field-label" for="ryPass">${escapeHtml(t('password'))}</label>
        <input id="ryPass" name="password" type="password" class="iso-field" required>
      </div>`}
      <div class="field-group">
        <label class="field-label" for="ryCode">Type: RESET</label>
        <input id="ryCode" name="code" type="text" class="iso-field" required placeholder="RESET">
      </div>
      <div class="modal-actions">
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="iso-btn iso-btn--danger iso-act">${escapeHtml(t('resetYear'))}</button>
      </div>
    </form>`);
}

function openMessMemberPicker() {
  const members = state.members || [];
  if (members.length === 0) return;
  const current = state.currentUserId || '';
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('selectMember'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="member-pick-list">
      ${members.map(m => {
        const isSel = m.id === current || normalizeName(m.name) === normalizeName(current);
        return `
          <button type="button" class="member-pick-btn iso-act" aria-pressed="${isSel}" data-action="jump-member" data-name="${escapeHtml(m.name)}">
            <div class="iso-avatar" aria-hidden="true">${escapeHtml(m.name.charAt(0).toUpperCase())}</div>
            <span class="t-body" style="flex:1;">${escapeHtml(m.name)}</span>
            ${isSel ? icon('check', 'icon-sm') : ''}
          </button>`;
      }).join('')}
    </div>`);
}

function openTxnFilterPicker() {
  const members = state.members || [];
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('filterMember'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <div class="member-pick-list">
      <button type="button" class="member-pick-btn iso-act" data-action="txn-filter-pill" data-name="">
        ${icon('users', 'icon-sm')}
        <span class="t-body" style="flex:1;">${escapeHtml(t('allMembers'))}</span>
      </button>
      ${members.map(m => `
        <button type="button" class="member-pick-btn iso-act" data-action="txn-filter-pill" data-name="${escapeHtml(m.name)}">
          <div class="iso-avatar" aria-hidden="true">${escapeHtml(m.name.charAt(0).toUpperCase())}</div>
          <span class="t-body" style="flex:1;">${escapeHtml(m.name)}</span>
        </button>`).join('')}
    </div>`);
}

function openExportSheet(scope = 'personal') {
  const isAdminScope = scope === 'admin' && state.isAdmin;
  const effectiveScope = isAdminScope ? 'admin' : 'personal';
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('exportsTitle'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <p class="t-caption muted" style="margin:0;">${escapeHtml(isAdminScope ? t('fullExportHint') : t('personalExportHint'))}</p>
    <div class="export-grid">
      <button type="button" class="export-tile iso-act" data-action="export-excel" data-scope="${effectiveScope}">${icon('download', 'icon-sm')}<span>${escapeHtml(t('exportExcel'))}</span></button>
      <button type="button" class="export-tile iso-act" data-action="export-csv" data-scope="${effectiveScope}">${icon('download', 'icon-sm')}<span>${escapeHtml(t('exportCSV'))}</span></button>
      <button type="button" class="export-tile iso-act" data-action="export-md" data-scope="${effectiveScope}">${icon('download', 'icon-sm')}<span>${escapeHtml(t('exportMD'))}</span></button>
      <button type="button" class="export-tile iso-act" data-action="export-json" data-scope="${effectiveScope}">${icon('download', 'icon-sm')}<span>${escapeHtml(t('exportJSON'))}</span></button>
      <button type="button" class="export-tile iso-act" data-action="print-pdf" data-scope="${effectiveScope}">${icon('printer', 'icon-sm')}<span>${escapeHtml(t('printPDF'))}</span></button>
    </div>`);
}

// ---------- Exports (Single Source of Truth via computeMonthMetrics) ----------
function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function getExportContext(scope = 'personal') {
  const m = computeMonthMetrics({
    fixedCosts: state.fixedCosts, billStatus: state.billStatus,
    members: state.members, transactions: state.transactions,
  });
  const isAdminScope = scope === 'admin' && state.isAdmin;
  const sel = state.members.find(x => x.id === state.currentUserId || normalizeName(x.name) === normalizeName(state.currentUserId)) || state.members[0];
  const rows = isAdminScope
    ? m.memberRows
    : (sel ? m.memberRows.filter(r => r.id === sel.id || normalizeName(r.name) === normalizeName(sel.name)) : []);
  const txns = isAdminScope
    ? (state.transactions || [])
    : (sel ? (state.transactions || []).filter(tx => normalizeName(tx.member) === normalizeName(sel.name)) : []);
  const tag = isAdminScope ? 'Full_Mess' : (sel?.name || 'Member').replace(/\s+/g, '_');
  return { m, isAdminScope, sel, rows, txns, tag };
}

function getYearMonthKeys() {
  saveActiveMonthToDict();
  const year = getYearFromKey(state.activeMonth);
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}

function getMonthExportData(monthKey, scope = 'personal') {
  const mDoc = monthKey === state.activeMonth
    ? { fixedCosts: state.fixedCosts, billStatus: state.billStatus, members: state.members, transactions: state.transactions }
    : (state.months[monthKey] || { fixedCosts: {}, billStatus: {}, members: [], transactions: [] });
  const m = computeMonthMetrics(mDoc);
  const isAdminScope = scope === 'admin' && state.isAdmin;
  const sel = (mDoc.members || []).find(x => x.id === state.currentUserId || normalizeName(x.name) === normalizeName(state.currentUserId)) || (mDoc.members || [])[0];
  const rows = isAdminScope
    ? m.memberRows
    : (sel ? m.memberRows.filter(r => r.id === sel.id || normalizeName(r.name) === normalizeName(sel.name)) : []);
  const txns = isAdminScope
    ? (mDoc.transactions || [])
    : (sel ? (mDoc.transactions || []).filter(tx => normalizeName(tx.member) === normalizeName(sel.name)) : []);
  return { m, isAdminScope, sel, rows, txns };
}

function exportCSV(scope = 'personal', fullYear = false) {
  const keys = fullYear ? getYearMonthKeys() : [state.activeMonth];
  const year = getYearFromKey(state.activeMonth);
  const tag = (scope === 'admin' && state.isAdmin) ? 'Full_Mess' : 'Member';
  let csv = '\uFEFF';
  for (const mk of keys) {
    const { m, isAdminScope, rows, txns } = getMonthExportData(mk, scope);
    csv += `"=== ${formatMonthLabel(mk, state.lang)} ==="\n`;
    csv += '"Item","Total","Per Head","Status"\n';
    for (const k of BILL_KEYS) {
      csv += `"${t(k)}","${isAdminScope ? m.fixedCosts[k] : ''}","${m.perHead[k].toFixed(2)}","${isAdminScope ? (m.billStatus[k] ? 'Paid' : 'Pending') : ''}"\n`;
    }
    csv += `"${t('totalMeals')}","${m.totalMeals}","-","-"\n`;
    csv += `"${t('totalBazar')}","${m.totalBazar}","${t('mealRate')}: ${m.mealRate.toFixed(2)}","-"\n\n`;
    csv += `"Member","Meals","Meal Cost","Utility","Prev Adj","Other","Rent","Bazar","Deposit","Net Due (incl. rent)"\n`;
    for (const r of rows) {
      csv += `"${r.name}","${r.meals}","${r.mealCost}","${r.utilitiesPerHead}","${r.prevAdj}","${r.fridgeAdj}","${r.rent}","${r.bazar}","${r.totalDeposit}","${r.netWithRent}"\n`;
    }
    csv += `\n"Date","Member","Note","Amount"\n`;
    for (const tx of txns) {
      csv += `"${tx.date || ''}","${tx.member}","${tx.note || ''}","${tx.amount}"\n`;
    }
    csv += '\n';
  }
  const fname = fullYear ? `Isotope_Mess_${tag}_FullYear_${year}.csv` : `Isotope_Mess_${tag}_${state.activeMonth}.csv`;
  downloadFile(fname, csv, 'text/csv;charset=utf-8;');
  showToast('CSV downloaded', 'success');
}

function exportExcel(scope = 'personal', fullYear = false) {
  const keys = fullYear ? getYearMonthKeys() : [state.activeMonth];
  const year = getYearFromKey(state.activeMonth);
  const tag = (scope === 'admin' && state.isAdmin) ? 'Full_Mess' : 'Member';

  if (fullYear) {
    const sheets = keys.map(mk => {
      const { m, isAdminScope, rows, txns } = getMonthExportData(mk, scope);
      const shortName = mk.slice(5);
      const sRows = BILL_KEYS.map(k => `<Row><Cell><Data ss:Type="String">${escapeHtml(t(k))}</Data></Cell><Cell><Data ss:Type="Number">${isAdminScope ? m.fixedCosts[k] : 0}</Data></Cell><Cell><Data ss:Type="Number">${m.perHead[k].toFixed(2)}</Data></Cell><Cell><Data ss:Type="String">${m.billStatus[k] ? 'Paid' : 'Pending'}</Data></Cell></Row>`).join('');
      const mRows = rows.map(r => `<Row><Cell><Data ss:Type="String">${escapeHtml(r.name)}</Data></Cell><Cell><Data ss:Type="Number">${r.meals}</Data></Cell><Cell><Data ss:Type="Number">${r.mealCost}</Data></Cell><Cell><Data ss:Type="Number">${r.utilitiesPerHead}</Data></Cell><Cell><Data ss:Type="Number">${r.prevAdj}</Data></Cell><Cell><Data ss:Type="Number">${r.fridgeAdj}</Data></Cell><Cell><Data ss:Type="Number">${r.rent}</Data></Cell><Cell><Data ss:Type="Number">${r.bazar}</Data></Cell><Cell><Data ss:Type="Number">${r.totalDeposit}</Data></Cell><Cell><Data ss:Type="Number">${r.netWithRent}</Data></Cell></Row>`).join('');
      const tRows = txns.map(tx => `<Row><Cell><Data ss:Type="String">${escapeHtml(tx.date || '')}</Data></Cell><Cell><Data ss:Type="String">${escapeHtml(tx.member)}</Data></Cell><Cell><Data ss:Type="String">${escapeHtml(tx.note || '')}</Data></Cell><Cell><Data ss:Type="Number">${Number(tx.amount || 0)}</Data></Cell></Row>`).join('');
      return `<Worksheet ss:Name="M-${shortName}"><Table>
        <Row><Cell><Data ss:Type="String">${escapeHtml(formatMonthLabel(mk, state.lang))}</Data></Cell></Row>
        <Row><Cell><Data ss:Type="String">Item</Data></Cell><Cell><Data ss:Type="String">Total</Data></Cell><Cell><Data ss:Type="String">Per Head</Data></Cell><Cell><Data ss:Type="String">Status</Data></Cell></Row>${sRows}
        <Row></Row>
        <Row><Cell><Data ss:Type="String">Member</Data></Cell><Cell><Data ss:Type="String">Meals</Data></Cell><Cell><Data ss:Type="String">Meal Cost</Data></Cell><Cell><Data ss:Type="String">Utility</Data></Cell><Cell><Data ss:Type="String">Prev Adj</Data></Cell><Cell><Data ss:Type="String">Other</Data></Cell><Cell><Data ss:Type="String">Rent</Data></Cell><Cell><Data ss:Type="String">Bazar</Data></Cell><Cell><Data ss:Type="String">Deposit</Data></Cell><Cell><Data ss:Type="String">Net Due</Data></Cell></Row>${mRows}
        <Row></Row>
        <Row><Cell><Data ss:Type="String">Date</Data></Cell><Cell><Data ss:Type="String">Member</Data></Cell><Cell><Data ss:Type="String">Note</Data></Cell><Cell><Data ss:Type="String">Amount</Data></Cell></Row>${tRows}
      </Table></Worksheet>`;
    }).join('');
    const xmlFull = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheets}</Workbook>`;
    downloadFile(`Isotope_Mess_${tag}_FullYear_${year}.xls`, xmlFull, 'application/vnd.ms-excel;charset=utf-8;');
    showToast('Excel downloaded', 'success');
    return;
  }

  const { m, isAdminScope, rows, txns } = getExportContext(scope);
  const summaryRows = BILL_KEYS.map(k => `
    <Row>
      <Cell><Data ss:Type="String">${escapeHtml(t(k))}</Data></Cell>
      <Cell><Data ss:Type="Number">${isAdminScope ? m.fixedCosts[k] : 0}</Data></Cell>
      <Cell><Data ss:Type="Number">${m.perHead[k].toFixed(2)}</Data></Cell>
      <Cell><Data ss:Type="String">${m.billStatus[k] ? 'Paid' : 'Pending'}</Data></Cell>
    </Row>`).join('');

  const memRows = rows.map(r => `
    <Row>
      <Cell><Data ss:Type="String">${escapeHtml(r.name)}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.meals}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.mealCost}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.utilitiesPerHead}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.prevAdj}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.fridgeAdj}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.rent}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.bazar}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.totalDeposit}</Data></Cell>
      <Cell><Data ss:Type="Number">${r.netWithRent}</Data></Cell>
    </Row>`).join('');

  const txnRows = txns.map(tx => `
    <Row>
      <Cell><Data ss:Type="String">${escapeHtml(tx.date || '')}</Data></Cell>
      <Cell><Data ss:Type="String">${escapeHtml(tx.member)}</Data></Cell>
      <Cell><Data ss:Type="String">${escapeHtml(tx.note || '')}</Data></Cell>
      <Cell><Data ss:Type="Number">${Number(tx.amount || 0)}</Data></Cell>
    </Row>`).join('');

  const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>
    <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
      <Worksheet ss:Name="Summary"><Table>
        <Row><Cell><Data ss:Type="String">Item</Data></Cell><Cell><Data ss:Type="String">Total</Data></Cell><Cell><Data ss:Type="String">Per Head</Data></Cell><Cell><Data ss:Type="String">Status</Data></Cell></Row>
        ${summaryRows}
      </Table></Worksheet>
      <Worksheet ss:Name="Members"><Table>
        <Row><Cell><Data ss:Type="String">Member</Data></Cell><Cell><Data ss:Type="String">Meals</Data></Cell><Cell><Data ss:Type="String">Meal Cost</Data></Cell><Cell><Data ss:Type="String">Utility</Data></Cell><Cell><Data ss:Type="String">Prev Adj</Data></Cell><Cell><Data ss:Type="String">Other</Data></Cell><Cell><Data ss:Type="String">Rent</Data></Cell><Cell><Data ss:Type="String">Bazar</Data></Cell><Cell><Data ss:Type="String">Deposit</Data></Cell><Cell><Data ss:Type="String">Net Due</Data></Cell></Row>
        ${memRows}
      </Table></Worksheet>
      <Worksheet ss:Name="Transactions"><Table>
        <Row><Cell><Data ss:Type="String">Date</Data></Cell><Cell><Data ss:Type="String">Member</Data></Cell><Cell><Data ss:Type="String">Note</Data></Cell><Cell><Data ss:Type="String">Amount</Data></Cell></Row>
        ${txnRows}
      </Table></Worksheet>
    </Workbook>`;
  downloadFile(`Isotope_Mess_${tag}_${state.activeMonth}.xls`, xml, 'application/vnd.ms-excel;charset=utf-8;');
  showToast('Excel downloaded', 'success');
}

function exportJSON(scope = 'personal') {
  const { isAdminScope, rows, txns, tag } = getExportContext(scope);
  const backup = isAdminScope
    ? {
        schemaVersion: '4.0',
        exportedAt: new Date().toISOString(),
        activeMonth: state.activeMonth,
        masterMembers: state.masterMembers,
        months: state.months,
      }
    : {
        schemaVersion: '4.0',
        exportedAt: new Date().toISOString(),
        month: state.activeMonth,
        member: rows[0] || null,
        transactions: txns,
      };
  downloadFile(`Isotope_Mess_${tag}_${state.activeMonth}.json`, JSON.stringify(backup, null, 2), 'application/json');
  showToast('JSON backup downloaded', 'success');
}

function exportMarkdown(scope = 'personal', fullYear = false) {
  const keys = fullYear ? getYearMonthKeys() : [state.activeMonth];
  const year = getYearFromKey(state.activeMonth);
  const tag = (scope === 'admin' && state.isAdmin) ? 'Full_Mess' : 'Member';
  let md = fullYear ? `# Isotope Mess — Full Year ${year}\n\n` : '';
  for (const mk of keys) {
    const { m, isAdminScope, rows, txns } = getMonthExportData(mk, scope);
    md += `${fullYear ? '##' : '#'} Isotope Mess — ${formatMonthLabel(mk, state.lang)}\n\n`;
    md += `**${t('totalBazar')}:** ${fmtMoney(m.totalBazar)} | **${t('totalMeals')}:** ${fmtMeals(m.totalMeals)} | **${t('mealRate')}:** ${fmtMoney(m.mealRate, true)} | **${t('totalSeatRent')}:** ${fmtMoney(m.totalSeatRent)}\n\n`;
    md += `### ${t('utilityBills')}\n\n| ${t('item')} | ${t('total')} | ${t('perHead')} | ${t('status')} |\n|---|---:|---:|---|\n`;
    for (const k of BILL_KEYS) {
      md += `| ${t(k)} | ${isAdminScope ? fmtMoney(m.fixedCosts[k]) : '—'} | ${fmtMoney(m.perHead[k], true)} | ${isAdminScope ? (m.billStatus[k] ? t('billPaid') : t('billPending')) : '—'} |\n`;
    }
    md += `\n### ${t('memberSummary')}\n\n| ${t('memberName')} | ${t('meals')} | ${t('utility')} | ${t('seatRent')} | ${t('bazarDeposit')} | ${t('totalDeposit')} | ${t('netPayableWithRent')} |\n|---|---:|---:|---:|---:|---:|---:|\n`;
    for (const r of rows) {
      md += `| ${r.name} | ${fmtMeals(r.meals)} | ${fmtMoney(r.utilitiesPerHead, true)} | ${fmtMoney(r.rent)} | ${fmtMoney(r.bazar)} | ${fmtMoney(r.totalDeposit)} | ${fmtMoney(r.netWithRent, true)} |\n`;
    }
    md += `\n### ${t('transactions')}\n\n| ${t('date')} | ${t('memberName')} | ${t('note')} | ${t('amount')} |\n|---|---|---|---:|\n`;
    for (const tx of txns) {
      md += `| ${tx.date || ''} | ${tx.member} | ${tx.note || ''} | ${fmtMoney(tx.amount)} |\n`;
    }
    md += `\n---\n\n`;
  }
  const fname = fullYear ? `Isotope_Mess_${tag}_FullYear_${year}.md` : `Isotope_Mess_${tag}_${state.activeMonth}.md`;
  downloadFile(fname, md, 'text/markdown;charset=utf-8;');
  showToast('Markdown downloaded', 'success');
}

function printReport(scope = 'personal', fullYear = false) {
  const keys = fullYear ? getYearMonthKeys() : [state.activeMonth];
  const isAdminScope = scope === 'admin' && state.isAdmin;
  const orient = isAdminScope ? 'landscape' : 'portrait';
  const year = getYearFromKey(state.activeMonth);
  const title = fullYear
    ? `Isotope Mess — ${year}`
    : (isAdminScope ? `Isotope Mess — ${formatMonthLabel(state.activeMonth, state.lang)}` : `${(state.members[0]?.name || '')} — ${formatMonthLabel(state.activeMonth, state.lang)}`);

  const sections = keys.map((mk, idx) => {
    const { m, rows, txns } = getMonthExportData(mk, scope);
    const monthLabel = formatMonthLabel(mk, state.lang);
    const summaryTable = `
      <h2>${escapeHtml(monthLabel)} — ${escapeHtml(t('messSummary'))}</h2>
      <table>
        <thead><tr><th>${escapeHtml(t('item'))}</th><th class="r">${escapeHtml(t('total'))}</th><th class="r">${escapeHtml(t('perHead'))}</th><th class="r">${escapeHtml(t('status'))}</th></tr></thead>
        <tbody>
          <tr><td>${escapeHtml(t('totalBazar'))}</td><td class="r">${escapeHtml(fmtMoney(m.totalBazar))}</td><td class="r">${escapeHtml(t('mealRate'))}: ${escapeHtml(fmtMoney(m.mealRate, true))}</td><td class="r">—</td></tr>
          <tr><td>${escapeHtml(t('totalMeals'))}</td><td class="r">${escapeHtml(fmtMeals(m.totalMeals))}</td><td class="r">${m.memberCount}</td><td class="r">—</td></tr>
          ${BILL_KEYS.map(k => `<tr><td>${escapeHtml(t(k))}</td><td class="r">${escapeHtml(fmtMoney(m.fixedCosts[k]))}</td><td class="r">${escapeHtml(fmtMoney(m.perHead[k], true))}</td><td class="r">${escapeHtml(m.billStatus[k] ? t('billPaid') : t('billPending'))}</td></tr>`).join('')}
          <tr class="tot"><td>${escapeHtml(t('utilityBills'))}</td><td class="r">${escapeHtml(fmtMoney(m.fixedTotal))}</td><td class="r">${escapeHtml(fmtMoney(m.utilitiesPerHead, true))}</td><td class="r">—</td></tr>
        </tbody>
      </table>`;

    const memberTable = `
      <h3>${escapeHtml(t('memberSummary'))}</h3>
      <table>
        <thead><tr>
          <th>${escapeHtml(t('memberName'))}</th><th class="r">${escapeHtml(t('meals'))}</th><th class="r">${escapeHtml(t('utility'))}</th>
          <th class="r">${escapeHtml(t('prevBalance'))}</th><th class="r">${escapeHtml(t('seatRent'))}</th><th class="r">${escapeHtml(t('bazarDeposit'))}</th>
          <th class="r">${escapeHtml(t('totalDeposit'))}</th><th class="r">${escapeHtml(t('netPayableWithRent'))}</th>
        </tr></thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td>${escapeHtml(r.name)}</td><td class="r">${escapeHtml(fmtMeals(r.meals))} (${escapeHtml(fmtMoney(r.mealCost, true))})</td>
            <td class="r">${escapeHtml(fmtMoney(r.utilitiesPerHead, true))}</td><td class="r">${escapeHtml(fmtMoney(r.prevAdj, true))}</td>
            <td class="r">${escapeHtml(fmtMoney(r.rent))}</td><td class="r">${escapeHtml(fmtMoney(r.bazar))}</td>
            <td class="r">${escapeHtml(fmtMoney(r.totalDeposit))}</td><td class="r"><strong>${escapeHtml(fmtMoney(r.netWithRent, true))}</strong></td>
          </tr>`).join('')}
        </tbody>
      </table>`;

    const txnTable = `
      <h3>${escapeHtml(t('transactions'))}</h3>
      <table>
        <thead><tr><th>${escapeHtml(t('date'))}</th>${isAdminScope ? `<th>${escapeHtml(t('memberName'))}</th>` : ''}<th>${escapeHtml(t('note'))}</th><th class="r">${escapeHtml(t('amount'))}</th></tr></thead>
        <tbody>
          ${txns.length === 0 ? `<tr><td colspan="${isAdminScope ? 4 : 3}">${escapeHtml(t('noTxns'))}</td></tr>`
            : txns.map(tx => `<tr><td>${escapeHtml(tx.date || '')}</td>${isAdminScope ? `<td>${escapeHtml(tx.member || '')}</td>` : ''}<td>${escapeHtml(tx.note || '')}</td><td class="r">${escapeHtml(fmtMoney(tx.amount))}</td></tr>`).join('')}
        </tbody>
      </table>`;

    return `<section class="${idx > 0 ? 'page-brk' : ''}">${summaryTable}${memberTable}${txnTable}</section>`;
  }).join('');

  const html = `<!DOCTYPE html><html lang="${state.lang}"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>
      @page { size: A4 ${orient}; margin: 14mm; }
      body { font-family: 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif; color: #131A24; font-size: 12px; }
      .hdr { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #141F2C; padding-bottom: 10px; margin-bottom: 16px; }
      .brand { display: flex; align-items: center; gap: 10px; }
      .brand img { width: 28px; height: 28px; }
      h1 { font-size: 18px; margin: 0; }
      h2 { font-size: 14px; margin: 16px 0 8px; color: #141F2C; }
      h3 { font-size: 12px; margin: 12px 0 6px; color: #334155; }
      .page-brk { page-break-before: always; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
      th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
      th { background: #f1f5f9; font-weight: 600; }
      .r { text-align: right; white-space: nowrap; }
      .tot td { background: #f8fafc; font-weight: 700; }
    </style></head><body>
    <div class="hdr"><div class="brand"><img src="${location.origin}/assets/isotope-mark.svg" alt=""><div><h1>Isotope Mess</h1><div>${escapeHtml(title)}</div></div></div><div>${escapeHtml(new Date().toLocaleDateString('en-GB'))}</div></div>
    ${sections}
    <script>window.onload = () => { window.print(); };</script>
  </body></html>`;

  const w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); }
  else showToast('Popup blocked — allow popups to print', 'error');
}

// ---------- Month Switching ----------
function switchMonth(monthKey) {
  saveActiveMonthToDict();
  hydrateActiveMonth(monthKey);
  closeSheet();
  renderMainView();
  showToast(formatMonthLabel(monthKey, state.lang), 'info');
}

function stepMonth(delta) {
  const [yStr, mStr] = state.activeMonth.split('-');
  const next = parseInt(mStr, 10) + delta;
  if (next < 1 || next > 12) return;
  switchMonth(`${yStr}-${String(next).padStart(2, '0')}`);
}

// ---------- Save Wrapper ----------
async function commitSave(includeConfig = true) {
  saveActiveMonthToDict();
  hydrateActiveMonth(state.activeMonth);
  renderMainView();
  try {
    await saveAllToFirestore({ includeConfig });
    showToast(t('savedOk'), 'success');
  } catch (err) {
    console.error('Save failed:', err);
    showToast(err.message || 'Save failed', 'error');
  }
}

// ---------- Event Delegation ----------
document.addEventListener('click', async (e) => {
  const stopEl = e.target.closest('[data-stop-prop]');
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;
  if (stopEl && !actionEl.closest('[data-stop-prop]')) return;

  const action = actionEl.getAttribute('data-action');
  // Backdrop clicks ignore inner dialog clicks
  if ((action === 'close-modal' || action === 'close-drawer') && e.target !== actionEl && actionEl.classList.contains('modal-backdrop')) return;
  if (action === 'close-drawer' && e.target !== actionEl && actionEl.classList.contains('drawer-backdrop')) return;

  if (action === 'nav') {
    const target = actionEl.getAttribute('data-nav');
    if (target === 'more') openMoreDrawer();
    else { state.activeTab = target; renderMainView(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  } else if (action === 'go-tab') {
    state.activeTab = actionEl.getAttribute('data-tab');
    renderMainView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (action === 'open-more') openMoreDrawer();
  else if (action === 'close-drawer') closeMoreDrawer();
  else if (action === 'close-modal') { pendingConfirmFn = null; closeSheet(); }
  else if (action === 'confirm-yes') {
    const fn = pendingConfirmFn;
    pendingConfirmFn = null;
    closeSheet();
    if (typeof fn === 'function') await fn();
  } else if (action === 'prev-month' || action === 'go-prev-month') stepMonth(-1);
  else if (action === 'next-month') stepMonth(1);
  else if (action === 'open-month-picker') openMonthPicker();
  else if (action === 'select-month') switchMonth(actionEl.getAttribute('data-month'));
  else if (action === 'open-notices') openNoticesSheet();
  else if (action === 'open-other-reason') openOtherReasonSheet(actionEl.getAttribute('data-amount'));
  else if (action === 'open-calc-breakdown') { calcNavStack = []; openCalcBreakdownSheet(); }
  else if (action === 'open-util-detail') openUtilityBreakdownSheet(actionEl.getAttribute('data-month') || state.activeMonth);
  else if (action === 'open-other-from-calc') openOtherReasonSheet(actionEl.getAttribute('data-amount'), actionEl.getAttribute('data-month') || state.activeMonth);
  else if (action === 'open-prev-calc') {
    calcNavStack.push(actionEl.getAttribute('data-return') || state.activeMonth);
    openCalcBreakdownSheet(actionEl.getAttribute('data-prev'));
  } else if (action === 'back-to-calc') {
    const explicitMonth = actionEl.getAttribute('data-month');
    if (explicitMonth) openCalcBreakdownSheet(explicitMonth);
    else openCalcBreakdownSheet(calcNavStack.pop() || state.activeMonth);
  }
  else if (action === 'go-my-txns') {
    const name = actionEl.getAttribute('data-name') || '';
    setTxnFilter(name);
    closeSheet();
    state.activeTab = 'txns';
    renderMainView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  else if (action === 'open-admin-tab-picker') openAdminTabPicker();
  else if (action === 'pick-admin-tab') {
    setAdminTab(actionEl.getAttribute('data-tab'));
    closeSheet();
    renderMainView();
  } else if (action === 'open-mess-member-picker') openMessMemberPicker();
  else if (action === 'open-txn-filter-picker') openTxnFilterPicker();
  else if (action === 'open-export-sheet') {
    closeMoreDrawer();
    openExportSheet(actionEl.getAttribute('data-scope') || 'personal');
  } else if (action === 'quick-toggle-bill') {
    const key = actionEl.getAttribute('data-key');
    if (BILL_KEYS.includes(key)) {
      state.billStatus[key] = !Boolean(state.billStatus[key]);
      await commitSave(false);
    }
  } else if (action === 'open-date-picker') openDatePickerSheet();
  else if (action === 'open-time-picker') openTimePickerSheet();
  else if (action === 'cal-nav') {
    const delta = parseInt(actionEl.getAttribute('data-delta'), 10);
    calViewMonth += delta;
    if (calViewMonth < 0) { calViewMonth = 11; calViewYear--; }
    if (calViewMonth > 11) { calViewMonth = 0; calViewYear++; }
    renderCalendarSheet(document.getElementById('admTxnDateOnly')?.value || '');
  } else if (action === 'pick-cal-date') {
    const ds = actionEl.getAttribute('data-date');
    const inp = document.getElementById('admTxnDateOnly');
    const lbl = document.getElementById('admTxnDateLabel');
    if (inp) inp.value = ds;
    if (lbl) lbl.textContent = ds;
    closeSheet();
  } else if (action === 'pick-time-hour') {
    document.querySelectorAll('#timeHourCol .time-opt').forEach(b => b.setAttribute('aria-pressed', 'false'));
    actionEl.setAttribute('aria-pressed', 'true');
  } else if (action === 'pick-time-min') {
    document.querySelectorAll('#timeMinCol .time-opt').forEach(b => b.setAttribute('aria-pressed', 'false'));
    actionEl.setAttribute('aria-pressed', 'true');
  } else if (action === 'confirm-time-pick') {
    const h = document.querySelector('#timeHourCol .time-opt[aria-pressed="true"]')?.getAttribute('data-val') || String(new Date().getHours()).padStart(2,'0');
    const m = document.querySelector('#timeMinCol .time-opt[aria-pressed="true"]')?.getAttribute('data-val') || String(new Date().getMinutes()).padStart(2,'0');
    const inp = document.getElementById('admTxnTimeOnly');
    const lbl = document.getElementById('admTxnTimeLabel');
    if (inp) inp.value = `${h}:${m}`;
    if (lbl) lbl.textContent = `${h}:${m}`;
    closeSheet();
  } else if (action === 'kpi-breakdown') openKpiBreakdown(actionEl.getAttribute('data-kind'));
  else if (action === 'txn-filter-pill') {
    setTxnFilter(actionEl.getAttribute('data-name') || '');
    closeSheet();
    renderMainView();
  } else if (action === 'jump-member') {
    const name = actionEl.getAttribute('data-name');
    setHighlightedMessMember(name);
    closeSheet();
    renderMainView();
  } else if (action === 'onboard-select') {
    pendingOnboardingId = actionEl.getAttribute('data-id');
    renderOnboardingScreen(true, pendingOnboardingId);
  } else if (action === 'onboard-confirm') {
    if (!pendingOnboardingId) return;
    state.currentUserId = pendingOnboardingId;
    savePrefsLocally();
    renderOnboardingScreen(false);
    renderMainView();
  } else if (action === 'open-admin-unlock') openAdminUnlockModal(false);
  else if (action === 'open-change-pass') openAdminUnlockModal(true);
  else if (action === 'toggle-lang') {
    state.lang = state.lang === 'bn' ? 'en' : 'bn';
    savePrefsLocally();
    closeMoreDrawer();
    renderMainView();
  } else if (action === 'toggle-theme') {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    savePrefsLocally();
    closeMoreDrawer();
    renderMainView();
  } else if (action === 'open-member-picker') {
    closeMoreDrawer();
    openMemberPicker(false);
  } else if (action === 'pick-user') {
    state.currentUserId = actionEl.getAttribute('data-id');
    savePrefsLocally();
    closeSheet();
    renderMainView();
  } else if (action === 'open-admin-entry') {
    closeMoreDrawer();
    // Passwordless bypass strictly on local development host (never active in production)
    if (state.isAdmin || isLocalDevHost()) {
      state.isAdmin = true;
      state.activeTab = 'admin';
      renderMainView();
    } else {
      openAdminUnlockModal();
    }
  } else if (action === 'admin-logout') {
    state.isAdmin = false;
    state.activeTab = 'home';
    renderMainView();
  } else if (action === 'admin-tab') {
    setAdminTab(actionEl.getAttribute('data-tab'));
    renderMainView();
  } else if (action === 'set-txn-type') {
    const type = actionEl.getAttribute('data-type');
    document.getElementById('adminTxnType').value = type;
    document.getElementById('btnTypeDeposit')?.setAttribute('aria-pressed', String(type === 'deposit'));
    document.getElementById('btnTypeWithdraw')?.setAttribute('aria-pressed', String(type === 'withdraw'));
  } else if (action === 'modal-txn-type') {
    const type = actionEl.getAttribute('data-type');
    document.getElementById('modalTxnType').value = type;
    document.getElementById('mBtnDep')?.setAttribute('aria-pressed', String(type === 'deposit'));
    document.getElementById('mBtnWdr')?.setAttribute('aria-pressed', String(type === 'withdraw'));
  } else if (action === 'open-txn-modal') openTxnEditModal(null);
  else if (action === 'edit-txn') {
    const id = actionEl.getAttribute('data-id');
    const found = state.transactions.find(tx => String(tx.id) === String(id));
    if (found) openTxnEditModal(found);
  } else if (action === 'delete-txn') {
    const id = actionEl.getAttribute('data-id');
    openConfirmSheet(t('confirmActionTitle'), t('confirmDeleteMsg'), async () => {
      state.transactions = state.transactions.filter(tx => String(tx.id) !== String(id));
      await commitSave(false);
    }, true);
  } else if (action === 'open-remove-member') {
    openRemoveMemberSheet(actionEl.getAttribute('data-id'));
  } else if (action === 'reactivate-member') {
    const m = state.masterMembers.find(x => x.id === actionEl.getAttribute('data-id'));
    if (m) {
      openConfirmSheet(t('confirmActionTitle'), t('confirmReactivateMsg'), async () => {
        m.isActive = true;
        m.leaveMonth = null;
        m.removedAt = null;
        Object.keys(state.months).forEach(k => { state.months[k].members = syncMembersForMonth(k, state.months[k].members); });
        state.members = syncMembersForMonth(state.activeMonth, state.members);
        await commitSave(true);
      });
    }
  } else if (action === 'delete-notice') {
    const id = actionEl.getAttribute('data-id');
    openConfirmSheet(t('confirmActionTitle'), t('confirmDeleteMsg'), async () => {
      state.notices = state.notices.filter(n => String(n.id) !== String(id));
      await commitSave(false);
    }, true);
  } else if (action === 'export-csv') { closeSheet(); exportCSV(actionEl.getAttribute('data-scope') || 'personal', actionEl.getAttribute('data-full-year') === 'true'); }
  else if (action === 'export-excel') { closeSheet(); exportExcel(actionEl.getAttribute('data-scope') || 'personal', actionEl.getAttribute('data-full-year') === 'true'); }
  else if (action === 'export-json') { closeSheet(); exportJSON(actionEl.getAttribute('data-scope') || 'personal'); }
  else if (action === 'export-md') { closeSheet(); exportMarkdown(actionEl.getAttribute('data-scope') || 'personal', actionEl.getAttribute('data-full-year') === 'true'); }
  else if (action === 'print-pdf') { closeSheet(); printReport(actionEl.getAttribute('data-scope') || 'personal', actionEl.getAttribute('data-full-year') === 'true'); }
  else if (action === 'open-reset-year') openResetYearSheet();
  else if (action === 'toggle-dev-mode') {
    if (isLocalDevHost()) return;
    const next = !state.developerMode;
    try {
      if (next) {
        showToast('Syncing Prod → Dev...', 'info');
        await syncProdToDev();
      }
      await saveServerDevMode(next);
      savePrefsLocally();
      await loadFromFirestore();
      renderMainView();
      showToast(next ? t('devOn') : t('devOff'), 'success');
    } catch (err) {
      console.error('Dev mode toggle error:', err);
      showToast(err.message || 'Sync error', 'error');
    }
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.getAttribute('data-change') === 'txn-filter') {
    setTxnFilter(el.value);
    renderMainView();
  } else if (el.getAttribute('data-change') === 'edit-member-select') {
    setSelectedEditMember(el.value);
    renderMainView();
  } else if (el.classList.contains('iso-switch-input')) {
    const lbl = el.parentElement?.querySelector('.iso-switch-label');
    if (lbl) lbl.textContent = el.checked ? t('billPaid') : t('billPending');
  }
});

document.addEventListener('input', (e) => {
  if (e.target.getAttribute('data-input') === 'water-calc') {
    const c = sanitizeMoney(document.getElementById('b_wcount')?.value || 0);
    const p = sanitizeMoney(document.getElementById('b_wprice')?.value || 0);
    const out = document.getElementById('b_water');
    if (out) out.value = Math.round(c * p * 100) / 100;
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.getAttribute('data-form');
  const fd = new FormData(form);

  if (kind === 'admin-setup') {
    const next = String(fd.get('newPass') || '').trim();
    if (next.length < 4) return;
    try {
      const hash = await sha256(next);
      await saveAdminPasswordHash(hash);
      state.isAdmin = true;
      closeSheet();
      state.activeTab = 'admin';
      renderMainView();
      showToast(t('savedOk'), 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save password', 'error');
    }
  } else if (kind === 'admin-unlock') {
    const ok = await verifyPassword(fd.get('password'), state.adminPasswordHash, state.legacyPassword);
    if (!ok) { showToast(t('wrongPassword'), 'error'); return; }
    const scope = pendingUnlockScope || 'admin';
    pendingUnlockScope = 'admin';
    if (!state.unlocked) state.unlocked = { admin: false, payments: false, contacts: false, wheel: false };
    state.unlocked[scope] = true;
    closeSheet();
    if (scope === 'admin') {
      state.isAdmin = true;
      state.activeTab = 'admin';
    } else if (scope === 'wheel') {
      wheelState.stage = 'setup';
    }
    renderMainView();
  } else if (kind === 'quick-bills') {
    const nextStatus = {};
    for (const k of BILL_KEYS) {
      nextStatus[k] = Boolean(form.elements[`qstatus_${k}`]?.checked);
    }
    openConfirmSheet(t('confirmActionTitle'), t('confirmSaveMsg'), async () => {
      state.billStatus = nextStatus;
      await commitSave(false);
    });
  } else if (kind === 'deposit' || kind === 'txn-modal') {
    const id = fd.get('id') ? String(fd.get('id')) : String(Date.now());
    const type = fd.get('txnType') === 'withdraw' ? -1 : 1;
    const rawAmt = Math.abs(sanitizeMoney(fd.get('amount')));
    if (rawAmt <= 0) return;
    const now = new Date();
    const dOnly = fd.get('dateOnly') ? String(fd.get('dateOnly')).trim() : '';
    const tOnly = fd.get('timeOnly') ? String(fd.get('timeOnly')).trim() : '';
    const manualDateStr = fd.get('rawDateStr') ? String(fd.get('rawDateStr')).trim() : '';
    let dateStr = '';
    if (manualDateStr) {
      dateStr = manualDateStr;
    } else {
      let rawDate = now;
      if (dOnly) {
        const timePart = tOnly || `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        rawDate = new Date(`${dOnly}T${timePart}`);
      } else if (tOnly) {
        const datePart = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
        rawDate = new Date(`${datePart}T${tOnly}`);
      }
      dateStr = isNaN(rawDate.getTime()) ? now.toLocaleString('en-GB') : rawDate.toLocaleString('en-GB');
    }
    const noteText = sanitizeText(fd.get('note'), 140) || t('defaultCashNote');
    const entry = {
      id,
      member: sanitizeText(fd.get('member'), 80),
      amount: type * rawAmt,
      note: noteText,
      date: dateStr,
    };
    openConfirmSheet(t('confirmActionTitle'), t('confirmSaveMsg'), async () => {
      const idx = state.transactions.findIndex(x => String(x.id) === id);
      if (idx >= 0) state.transactions[idx] = entry;
      else state.transactions.push(entry);
      await commitSave(false);
    });
  } else if (kind === 'bills') {
    const wCount = sanitizeMoney(fd.get('waterBottleCount'));
    const wPrice = sanitizeMoney(fd.get('waterBottlePrice'));
    const nextFixed = {
      electricity: sanitizeMoney(fd.get('electricity')),
      gas: sanitizeMoney(fd.get('gas')),
      waterBottleCount: wCount,
      waterBottlePrice: wPrice,
      waterBill: Math.round(wCount * wPrice * 100) / 100 || sanitizeMoney(fd.get('waterBill')),
      wifi: sanitizeMoney(fd.get('wifi')),
      khala: sanitizeMoney(fd.get('khala')),
      waste: sanitizeMoney(fd.get('waste')),
    };
    const nextStatus = {
      electricity: form.elements.status_electricity.checked,
      gas: form.elements.status_gas.checked,
      waterBill: form.elements.status_waterBill.checked,
      wifi: form.elements.status_wifi.checked,
      khala: form.elements.status_khala.checked,
      waste: form.elements.status_waste.checked,
    };
    const nextLabel = sanitizeText(fd.get('customAdjLabel'), 60);
    openConfirmSheet(t('confirmActionTitle'), t('confirmSaveMsg'), async () => {
      state.fixedCosts = nextFixed;
      state.billStatus = nextStatus;
      state.customAdjLabel = nextLabel;
      await commitSave(true);
    });
  } else if (kind === 'edit-member') {
    const name = String(fd.get('name'));
    const m = state.members.find(x => x.name === name);
    if (!m) return;
    const vals = {
      meals: sanitizeMeals(fd.get('meals')),
      bazarDeposit: sanitizeMoney(fd.get('bazarDeposit')),
      rent: sanitizeMoney(fd.get('rent')),
      fridgeAdj: sanitizeMoney(fd.get('fridgeAdj'), { allowNegative: true }),
      prevAdj: (state.activeMonth.endsWith('-01') && form.elements.prevAdj)
        ? sanitizeMoney(fd.get('prevAdj'), { allowNegative: true })
        : m.prevAdj,
    };
    openConfirmSheet(t('confirmActionTitle'), t('confirmSaveMsg'), async () => {
      Object.assign(m, vals);
      await commitSave(false);
    });
  } else if (kind === 'add-member') {
    const name = sanitizeText(fd.get('name'), 80);
    if (!name) return;
    if (state.masterMembers.some(m => normalizeName(m.name) === normalizeName(name))) {
      showToast('Member already exists', 'error'); return;
    }
    const joinMonth = String(fd.get('joinMonth') || state.activeMonth);
    const defaultRent = sanitizeMoney(fd.get('defaultRent'));
    const phone = sanitizeText(fd.get('phone'), 25);
    openConfirmSheet(t('confirmActionTitle'), t('confirmAddMemberMsg'), async () => {
      const id = generateMemberId(joinMonth, state.masterMembers.length + 1);
      state.masterMembers.push({
        id, name, joinMonth, leaveMonth: null,
        defaultRent, phone, isActive: true,
        createdAt: new Date().toISOString(), removedAt: null,
      });
      Object.keys(state.months).forEach(k => { state.months[k].members = syncMembersForMonth(k, state.months[k].members); });
      state.members = syncMembersForMonth(state.activeMonth, state.members);
      form.reset();
      await commitSave(true);
    });
  } else if (kind === 'remove-member') {
    const m = state.masterMembers.find(x => x.id === String(fd.get('id')));
    if (!m) return;
    m.leaveMonth = String(fd.get('leaveMonth') || state.activeMonth);
    m.isActive = false;
    m.removedAt = new Date().toISOString();
    Object.keys(state.months).forEach(k => { state.months[k].members = syncMembersForMonth(k, state.months[k].members); });
    state.members = syncMembersForMonth(state.activeMonth, state.members);
    closeSheet();
    await commitSave(true);
  } else if (kind === 'add-notice') {
    const text = sanitizeText(fd.get('text'), 500);
    if (!text) return;
    const type = String(fd.get('type') || 'info');
    const displayMode = String(fd.get('displayMode') || 'board');
    openConfirmSheet(t('confirmActionTitle'), t('confirmSaveMsg'), async () => {
      state.notices.push({
        id: String(Date.now()),
        text, type, displayMode,
        createdAt: new Date().toISOString(),
      });
      form.reset();
      await commitSave(false);
    });
  } else if (kind === 'change-pass') {
    const ok = await verifyPassword(fd.get('currPass'), state.adminPasswordHash, state.legacyPassword);
    if (!ok) { showToast(t('wrongPassword'), 'error'); return; }
    const next = String(fd.get('newPass') || '').trim();
    if (next.length < 4) return;
    try {
      const hash = await sha256(next);
      await saveAdminPasswordHash(hash);
      form.reset();
      closeSheet();
      showToast(t('savedOk'), 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update password', 'error');
    }
  } else if (kind === 'reset-year') {
    const rawYear = parseInt(String(fd.get('targetYear') || ''), 10);
    const year = (Number.isFinite(rawYear) && rawYear >= 2020 && rawYear <= 2100) ? rawYear : new Date().getFullYear();
    if (!isLocalDevHost()) {
      const ok = await verifyPassword(fd.get('password'), state.adminPasswordHash, state.legacyPassword);
      if (!ok) { showToast(t('wrongPassword'), 'error'); return; }
    }
    const code = String(fd.get('code') || '').trim().toUpperCase();
    if (code !== `RESET ${year}` && code !== 'RESET') return;
    // Preserve masterMembers, paymentMethods, contacts, and wheelHistory.
    // Reset only accounting data for all 12 months.
    state.customAdjLabel = '';
    state.months = createYearMonths(year);
    const activeZeroed = (state.masterMembers || [])
      .filter(mm => mm && mm.isActive !== false)
      .map(mm => ({
        id: mm.id,
        name: mm.name,
        meals: 0,
        bazarDeposit: 0,
        rent: 0,
        rentPaid: false,
        prevAdj: 0,
        fridgeAdj: 0,
      }));
    Object.keys(state.months).forEach(k => {
      state.months[k].customAdjLabel = '';
      state.months[k].members = activeZeroed.map(x => ({ ...x }));
    });
    state.activeMonth = `${year}-01`;
    state.fixedCosts = { ...EMPTY_FIXED_COSTS };
    state.billStatus = { ...EMPTY_BILL_STATUS };
    state.members = activeZeroed.map(x => ({ ...x }));
    state.notices = [];
    state.transactions = [];
    closeSheet();
    state.activeTab = 'home';
    renderMainView();
    try {
      await resetYearInFirestore(year);
      showToast(`${year} — ${t('savedOk')}`, 'success');
    } catch (err) {
      showToast(err.message || 'Reset failed', 'error');
    }
  }
});

// ---------- New Features: Payment Methods, Contacts, Lucky Wheel ----------
function openPaymentMethodSheet(item = null) {
  const isEdit = Boolean(item);
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(isEdit ? t('edit') : t('addPaymentMethod'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <form class="stack" data-form="save-payment">
      <input type="hidden" name="id" value="${isEdit ? escapeHtml(item.id) : ''}">
      <div class="field-group">
        <label class="field-label" for="pm_prov">${escapeHtml(t('providerLabel'))}</label>
        <input id="pm_prov" name="provider" type="text" class="iso-field" value="${isEdit ? escapeHtml(item.provider || '') : 'bKash'}" required placeholder="bKash / Nagad / Rocket / DBBL">
      </div>
      <div class="field-group">
        <label class="field-label" for="pm_type">${escapeHtml(t('accountType'))}</label>
        <input id="pm_type" name="type" type="text" class="iso-field" value="${isEdit ? escapeHtml(item.type || '') : 'Personal'}" placeholder="Personal / Agent / Bank">
      </div>
      <div class="field-group">
        <label class="field-label" for="pm_name">${escapeHtml(t('accountName'))}</label>
        <input id="pm_name" name="accountName" type="text" class="iso-field" value="${isEdit ? escapeHtml(item.accountName || '') : ''}">
      </div>
      <div class="field-group">
        <label class="field-label" for="pm_num">${escapeHtml(t('accountNumber'))}</label>
        <input id="pm_num" name="number" type="text" class="iso-field" value="${isEdit ? escapeHtml(item.number || '') : ''}" required>
      </div>
      <div class="field-group">
        <label class="field-label" for="pm_branch">${escapeHtml(t('branchName'))}</label>
        <input id="pm_branch" name="branch" type="text" class="iso-field" value="${isEdit ? escapeHtml(item.branch || '') : ''}">
      </div>
      <div class="modal-actions">
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('save'))}</button>
      </div>
    </form>`);
}

function openContactSheet(item = null) {
  const isEdit = Boolean(item);
  const phonesStr = isEdit
    ? (Array.isArray(item.phones) ? item.phones.join(', ') : (item.phone || ''))
    : '';
  openSheet(`
    <div class="modal-head">
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(isEdit ? t('edit') : t('addContact'))}</h2>
      <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
    </div>
    <form class="stack" data-form="save-contact">
      <input type="hidden" name="id" value="${isEdit ? escapeHtml(item.id) : ''}">
      <div class="field-group">
        <label class="field-label" for="ct_name">${escapeHtml(t('memberName'))}</label>
        <input id="ct_name" name="name" type="text" class="iso-field" value="${isEdit ? escapeHtml(item.name || '') : ''}" required>
      </div>
      <div class="field-group">
        <label class="field-label" for="ct_cat">${escapeHtml(t('providerLabel'))}</label>
        <input id="ct_cat" name="category" type="text" class="iso-field" value="${isEdit ? escapeHtml(item.category || '') : ''}" placeholder="Wi-Fi / Water / Landlord / Khala / Manager">
      </div>
      <div class="field-group">
        <label class="field-label" for="ct_phones">${escapeHtml(t('phone'))}</label>
        <textarea id="ct_phones" name="phones" class="iso-field" rows="2" required placeholder="017XXXXXXXX, 018XXXXXXXX">${escapeHtml(phonesStr)}</textarea>
        <span class="t-caption muted">${escapeHtml(t('phoneNumbersHint'))}</span>
      </div>
      <div class="modal-actions">
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="close-modal">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('save'))}</button>
      </div>
    </form>`);
}

function getTakenDatesForDraw(drawId) {
  const taken = new Set();
  for (const h of (state.wheelHistory || [])) {
    if (drawId && h.drawId === drawId && Array.isArray(h.dates)) {
      h.dates.forEach(d => taken.add(Number(d)));
    }
  }
  return taken;
}

function openDrawCompletedSheet() {
  openSheet(`
    <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:var(--space-3);padding-block:var(--space-4);">
      <div class="iso-avatar iso-avatar--lg" style="width:3.5rem;height:3.5rem;background:var(--status-success-bg);color:var(--status-success-fg);">${icon('check', 'icon-lg')}</div>
      <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('drawCompletedTitle'))}</h2>
      <div class="t-body muted">${escapeHtml(wheelState.purpose || t('luckyWheel'))}</div>
    </div>
    <div class="modal-actions" style="justify-content:center;">
      <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="wheel-restart-draw">${escapeHtml(t('restartDrawBtn'))}</button>
      <button type="button" class="iso-btn iso-btn--primary iso-act" data-action="wheel-finish-to-history">${escapeHtml(t('finishDrawBtn'))}</button>
    </div>`);
}

function openWinnerSheet(entry, idx) {
  const purpose = wheelState.purpose || t('luckyWheel');
  const drawId = wheelState.drawId || `draw-${Date.now()}`;
  wheelState.drawId = drawId;
  const prevCount = (state.wheelHistory || []).filter(h => (h.drawId || h.purpose) === drawId).length;
  const rank = prevCount + 1;
  const totalForDraw = Math.max(rank, Number(wheelState.totalDrawMembers) || wheelState.entries.length || 1);
  const isCustomBazar = wheelState.purposeKey === 'bazar' && wheelState.dayMode === 'custom';
  const monthKey = wheelState.targetMonth || state.activeMonth;
  const [yStr, mStr] = String(monthKey).split('-');
  const yNum = parseInt(yStr, 10) || new Date().getFullYear();
  const mIdx = (parseInt(mStr, 10) || 1) - 1;
  const maxDays = getDaysInMonth(monthKey);
  const firstDow = new Date(yNum, mIdx, 1).getDay();
  const takenDates = isCustomBazar ? getTakenDatesForDraw(drawId) : new Set();

  const autoDays = (wheelState.purposeKey === 'bazar' && wheelState.targetMonth)
    ? computeBazarDaysForRank(rank, totalForDraw, wheelState.targetMonth)
    : null;
  const days = isCustomBazar ? 0 : autoDays;

  state.wheelHistory = Array.isArray(state.wheelHistory) ? state.wheelHistory : [];
  const rec = {
    id: String(Date.now()),
    drawId,
    purpose,
    winner: entry.name,
    rank,
    days,
    dates: [],
    date: new Date().toLocaleString('en-GB'),
  };
  state.wheelHistory.push(rec);
  saveAllToFirestore({ includeConfig: true }).catch(() => {});

  const wDays = state.lang === 'bn'
    ? ['রবি','সোম','মঙ্গল','বুধ','বৃহ','শুক্র','শনি']
    : ['Su','Mo','Tu','We','Th','Fr','Sa'];

  const dayGridHtml = isCustomBazar ? `
    <div class="field-group" style="width:100%;text-align:left;margin-top:var(--space-2);">
      <div class="row-between">
        <label class="field-label" style="margin:0;">${escapeHtml(t('pickDayCount'))}</label>
        <span class="t-caption muted">${escapeHtml(formatMonthLabel(monthKey, state.lang))}</span>
      </div>
      <div class="cal-weekdays">${wDays.map(w => `<div class="cal-weekday">${w}</div>`).join('')}</div>
      <div class="cal-days">
        ${Array.from({ length: firstDow }, () => `<div></div>`).join('')}
        ${Array.from({ length: maxDays }, (_, i) => {
          const d = i + 1;
          const isTaken = takenDates.has(d);
          return `<button type="button" class="cal-day iso-act${isTaken ? ' is-taken' : ''}" data-action="wheel-custom-day-toggle" data-rec-id="${escapeHtml(rec.id)}" data-day="${d}" aria-pressed="false" ${isTaken ? 'disabled' : ''}>${d}</button>`;
        }).join('')}
      </div>
    </div>` : '';

  openSheet(`
    <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:var(--space-3);padding-block:var(--space-2);">
      <span class="state-pill state-pill--paid">#${rank} · ${escapeHtml(purpose)}</span>
      <div class="iso-avatar iso-avatar--lg" style="width:3.5rem;height:3.5rem;font-size:1.5rem;">${escapeHtml(entry.name.charAt(0).toUpperCase())}</div>
      <h2 class="t-title-lg" style="margin:0;font-size:1.625rem;">${escapeHtml(entry.name)}</h2>
      ${autoDays !== null && !isCustomBazar ? `<div class="t-title-md num" style="color:var(--brand-secondary);">${autoDays} ${escapeHtml(t('daysUnit'))}</div>` : ''}
      ${isCustomBazar ? `<div id="wheelCustomDayLbl" class="t-label num" style="color:var(--brand-secondary);">0 ${escapeHtml(t('daysUnit'))}</div>` : ''}
      ${dayGridHtml}
    </div>
    <div class="modal-actions" style="justify-content:center;">
      <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="wheel-keep">${escapeHtml(t('keepBtn'))}</button>
      <button type="button" class="iso-btn iso-btn--danger iso-act" data-action="wheel-remove-winner" data-idx="${idx}">${escapeHtml(t('removeBtn'))}</button>
    </div>`);
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const act = el.getAttribute('data-action');

  if (act === 'open-feature') {
    closeMoreDrawer();
    state.activeTab = el.getAttribute('data-tab');
    renderMainView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (act === 'copy-text') {
    const txt = el.getAttribute('data-text') || '';
    try { await navigator.clipboard.writeText(txt); showToast(t('copiedOk'), 'success'); }
    catch { showToast(txt, 'info'); }
  } else if (act === 'feature-edit-pay') {
    if (!state.isAdmin && !state.unlocked?.payments && !isLocalDevHost()) { openAdminUnlockModal(false, 'payments'); return; }
    if (!state.unlocked) state.unlocked = { admin: false, payments: false, contacts: false, wheel: false };
    state.unlocked.payments = true;
    openPaymentMethodSheet(null);
  } else if (act === 'edit-pay-item') {
    const found = (state.paymentMethods || []).find(x => String(x.id) === el.getAttribute('data-id'));
    if (found) openPaymentMethodSheet(found);
  } else if (act === 'delete-pay-item') {
    const id = el.getAttribute('data-id');
    openConfirmSheet(t('confirmActionTitle'), t('confirmDeleteMsg'), async () => {
      state.paymentMethods = (state.paymentMethods || []).filter(x => String(x.id) !== String(id));
      await commitSave(true);
    }, true);
  } else if (act === 'feature-edit-contact') {
    if (!state.isAdmin && !state.unlocked?.contacts && !isLocalDevHost()) { openAdminUnlockModal(false, 'contacts'); return; }
    if (!state.unlocked) state.unlocked = { admin: false, payments: false, contacts: false, wheel: false };
    state.unlocked.contacts = true;
    openContactSheet(null);
  } else if (act === 'edit-contact-item') {
    const found = (state.contacts || []).find(x => String(x.id) === el.getAttribute('data-id'));
    if (found) openContactSheet(found);
  } else if (act === 'delete-contact-item') {
    const id = el.getAttribute('data-id');
    openConfirmSheet(t('confirmActionTitle'), t('confirmDeleteMsg'), async () => {
      state.contacts = (state.contacts || []).filter(x => String(x.id) !== String(id));
      await commitSave(true);
    }, true);
  } else if (act === 'wheel-stage') {
    const nextStage = el.getAttribute('data-stage');
    if (nextStage !== 'history' && !state.isAdmin && !state.unlocked?.wheel && !isLocalDevHost()) {
      openAdminUnlockModal(false, 'wheel');
      return;
    }
    if (nextStage !== 'history') {
      if (!state.unlocked) state.unlocked = { admin: false, payments: false, contacts: false, wheel: false };
      state.unlocked.wheel = true;
    }
    wheelState.stage = nextStage;
    renderMainView();
  } else if (act === 'wheel-unlock-admin') {
    if (isLocalDevHost()) {
      if (!state.unlocked) state.unlocked = { admin: false, payments: false, contacts: false, wheel: false };
      state.unlocked.wheel = true;
      wheelState.stage = 'setup';
      renderMainView();
      return;
    }
    openAdminUnlockModal(false, 'wheel');
  } else if (act === 'wheel-delete-group') {
    if (!state.isAdmin && !state.unlocked?.wheel && !isLocalDevHost()) { openAdminUnlockModal(false, 'wheel'); return; }
    const drawId = el.getAttribute('data-draw-id');
    openConfirmSheet(t('confirmActionTitle'), t('confirmDeleteMsg'), async () => {
      state.wheelHistory = (state.wheelHistory || []).filter(h => (h.drawId || h.purpose || 'General') !== drawId);
      await commitSave(true);
    }, true);
  } else if (act === 'open-wheel-month-picker') {
    const year = getYearFromKey(state.activeMonth);
    const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
    const cur = wheelState.targetMonth || state.activeMonth;
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('targetMonthLabel'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <div class="member-pick-list">
        ${months.map(k => `
          <button type="button" class="member-pick-btn iso-act" aria-pressed="${k === cur}" data-action="pick-wheel-month" data-month="${k}">
            ${icon('calendar', 'icon-sm')}
            <span class="t-body" style="flex:1;">${escapeHtml(formatMonthLabel(k, state.lang))} (${getDaysInMonth(k)} ${escapeHtml(t('daysUnit'))})</span>
            ${k === cur ? icon('check', 'icon-sm') : ''}
          </button>`).join('')}
      </div>`);
  } else if (act === 'pick-wheel-month') {
    wheelState.targetMonth = el.getAttribute('data-month') || state.activeMonth;
    closeSheet();
    renderMainView();
  } else if (act === 'open-wheel-duration-picker') {
    const cur = Number(wheelState.durationSec) || 5;
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('spinDuration'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <div class="member-pick-list">
        ${[3, 5, 8, 12].map(s => `
          <button type="button" class="member-pick-btn iso-act" aria-pressed="${s === cur}" data-action="pick-wheel-duration" data-sec="${s}">
            ${icon('clock', 'icon-sm')}
            <span class="t-body" style="flex:1;">${s}s</span>
            ${s === cur ? icon('check', 'icon-sm') : ''}
          </button>`).join('')}
      </div>`);
  } else if (act === 'pick-wheel-duration') {
    wheelState.durationSec = parseInt(el.getAttribute('data-sec'), 10) || 5;
    closeSheet();
    renderMainView();
  } else if (act === 'open-adm-dep-member-picker') {
    const members = state.members || [];
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('memberName'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <div class="member-pick-list">
        ${members.map(m => `
          <button type="button" class="member-pick-btn iso-act" data-action="pick-adm-dep-member" data-name="${escapeHtml(m.name)}">
            <div class="iso-avatar" aria-hidden="true">${escapeHtml(m.name.charAt(0).toUpperCase())}</div>
            <span class="t-body" style="flex:1;">${escapeHtml(m.name)}</span>
          </button>`).join('')}
      </div>`);
  } else if (act === 'pick-adm-dep-member') {
    setSelectedDepositMember(el.getAttribute('data-name'));
    closeSheet();
    renderMainView();
  } else if (act === 'open-adm-edit-member-picker') {
    const members = state.members || [];
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('selectMember'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <div class="member-pick-list">
        ${members.map(m => `
          <button type="button" class="member-pick-btn iso-act" data-action="pick-adm-edit-member" data-name="${escapeHtml(m.name)}">
            <div class="iso-avatar" aria-hidden="true">${escapeHtml(m.name.charAt(0).toUpperCase())}</div>
            <span class="t-body" style="flex:1;">${escapeHtml(m.name)}</span>
          </button>`).join('')}
      </div>`);
  } else if (act === 'pick-adm-edit-member') {
    setSelectedEditMember(el.getAttribute('data-name'));
    closeSheet();
    renderMainView();
  } else if (act === 'open-adm-join-month-picker') {
    const year = getYearFromKey(state.activeMonth);
    const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('joinMonth'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <div class="member-pick-list">
        ${months.map(k => `
          <button type="button" class="member-pick-btn iso-act" data-action="pick-adm-join-month" data-month="${k}">
            ${icon('calendar', 'icon-sm')}
            <span class="t-body" style="flex:1;">${escapeHtml(formatMonthLabel(k, state.lang))}</span>
          </button>`).join('')}
      </div>`);
  } else if (act === 'pick-adm-join-month') {
    setSelectedJoinMonth(el.getAttribute('data-month'));
    closeSheet();
    renderMainView();
  } else if (act === 'open-adm-notice-type-picker') {
    openSheet(`
      <div class="modal-head">
        <h2 class="t-title-lg" style="margin:0;">${escapeHtml(t('noticeType'))}</h2>
        <button type="button" class="iso-icon-btn iso-act" data-action="close-modal" aria-label="${escapeHtml(t('close'))}">${icon('x')}</button>
      </div>
      <div class="member-pick-list">
        ${NOTICE_TYPES.map(nt => `
          <button type="button" class="member-pick-btn iso-act" data-action="pick-adm-notice-type" data-type="${nt.key}">
            <span class="notice-item ${nt.cls}" style="padding:3px 10px;border-radius:var(--radius-pill);font:var(--micro);">${escapeHtml(state.lang === 'bn' ? nt.bn : nt.en)}</span>
          </button>`).join('')}
      </div>`);
  } else if (act === 'pick-adm-notice-type') {
    setSelectedNoticeType(el.getAttribute('data-type'));
    closeSheet();
    renderMainView();
  } else if (act === 'wheel-purpose-pick') {
    wheelState.purposeKey = el.getAttribute('data-key') || 'bazar';
    renderMainView();
  } else if (act === 'wheel-day-mode-pick') {
    wheelState.dayMode = el.getAttribute('data-mode') || 'auto';
    renderMainView();
  } else if (act === 'wheel-custom-day-toggle') {
    const recId = el.getAttribute('data-rec-id');
    const day = parseInt(el.getAttribute('data-day'), 10);
    const rec = (state.wheelHistory || []).find(h => String(h.id) === String(recId));
    if (rec && Number.isFinite(day)) {
      rec.dates = Array.isArray(rec.dates) ? rec.dates : [];
      const pos = rec.dates.indexOf(day);
      if (pos >= 0) {
        rec.dates.splice(pos, 1);
        el.setAttribute('aria-pressed', 'false');
      } else {
        rec.dates.push(day);
        rec.dates.sort((a, b) => a - b);
        el.setAttribute('aria-pressed', 'true');
      }
      rec.days = rec.dates.length;
      saveAllToFirestore({ includeConfig: true }).catch(() => {});
      const lbl = document.getElementById('wheelCustomDayLbl');
      if (lbl) lbl.textContent = rec.dates.length ? `${rec.dates.join(', ')} (${rec.dates.length} ${t('daysUnit')})` : `0 ${t('daysUnit')}`;
    }
  } else if (act === 'wheel-finish-to-history') {
    closeSheet();
    wheelState.activeDraw = false;
    wheelState.completed = false;
    wheelState.drawId = '';
    wheelState.stage = 'history';
    resetWheelEntriesToMembers();
    renderMainView();
  } else if (act === 'wheel-restart-draw') {
    closeSheet();
    const curDrawId = wheelState.drawId;
    if (curDrawId) {
      state.wheelHistory = (state.wheelHistory || []).filter(h => h.drawId !== curDrawId);
      saveAllToFirestore({ includeConfig: true }).catch(() => {});
    }
    resetWheelEntriesToMembers();
    wheelState.completed = false;
    wheelState.drawId = `draw-${Date.now()}`;
    wheelState.totalDrawMembers = wheelState.entries.length;
    renderMainView();
  } else if (act === 'wheel-finish-draw') {
    openConfirmSheet(t('confirmActionTitle'), t('finishDrawBtn') + '?', () => {
      wheelState.activeDraw = false;
      wheelState.completed = false;
      wheelState.drawId = '';
      wheelState.stage = 'setup';
      resetWheelEntriesToMembers();
      renderMainView();
    });
  } else if (act === 'wheel-spin') {
    if (!state.isAdmin && !isLocalDevHost()) { openAdminUnlockModal(false); return; }
    spinLuckyWheel((winner, idx) => openWinnerSheet(winner, idx));
  } else if (act === 'wheel-keep') {
    closeSheet();
  } else if (act === 'wheel-remove-winner') {
    const idx = parseInt(el.getAttribute('data-idx'), 10);
    if (Number.isFinite(idx)) {
      wheelState.entries.splice(idx, 1);
    }
    if (wheelState.entries.length === 1) {
      const last = wheelState.entries[0];
      const purpose = wheelState.purpose || t('luckyWheel');
      const drawId = wheelState.drawId || `draw-${Date.now()}`;
      wheelState.drawId = drawId;
      const prevCount = (state.wheelHistory || []).filter(h => (h.drawId || h.purpose) === drawId).length;
      const rank = prevCount + 1;
      const totalForDraw = Math.max(rank, Number(wheelState.totalDrawMembers) || rank);
      let days = null;
      let dates = [];
      if (wheelState.purposeKey === 'bazar' && wheelState.targetMonth) {
        if (wheelState.dayMode === 'custom') {
          const taken = getTakenDatesForDraw(drawId);
          const maxDays = getDaysInMonth(wheelState.targetMonth);
          for (let d = 1; d <= maxDays; d++) {
            if (!taken.has(d)) dates.push(d);
          }
          days = dates.length;
        } else {
          days = computeBazarDaysForRank(rank, totalForDraw, wheelState.targetMonth);
        }
      }
      state.wheelHistory = Array.isArray(state.wheelHistory) ? state.wheelHistory : [];
      state.wheelHistory.push({
        id: String(Date.now() + 1),
        drawId,
        purpose,
        winner: last.name,
        rank,
        days,
        dates,
        date: new Date().toLocaleString('en-GB'),
      });
      saveAllToFirestore({ includeConfig: true }).catch(() => {});
      wheelState.completed = true;
      renderMainView();
      openDrawCompletedSheet();
      return;
    }
    closeSheet();
    renderMainView();
  } else if (act === 'wheel-shuffle') {
    for (let i = wheelState.entries.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wheelState.entries[i], wheelState.entries[j]] = [wheelState.entries[j], wheelState.entries[i]];
    }
    renderMainView();
  } else if (act === 'wheel-toggle-ratio') {
    wheelState.showRatio = !wheelState.showRatio;
    renderMainView();
  } else if (act === 'wheel-ratio-step') {
    const id = el.getAttribute('data-id');
    const delta = parseInt(el.getAttribute('data-delta'), 10) || 0;
    const entry = wheelState.entries.find(x => x.id === id);
    if (entry) {
      setWheelEntryRatio(id, (Number(entry.ratio) || 1) + delta);
      renderMainView();
    }
  } else if (act === 'toggle-contact-phones') {
    toggleContactExpand(el.getAttribute('data-id'));
    renderMainView();
  } else if (act === 'wheel-reset-entries') {
    resetWheelEntriesToMembers();
    renderMainView();
  } else if (act === 'wheel-reset-ratio') {
    resetWheelRatios();
    renderMainView();
  } else if (act === 'trigger-pwa-install') {
    const promptEvt = window.__deferredInstallPrompt;
    if (!promptEvt) return;
    promptEvt.prompt();
    const choice = await promptEvt.userChoice.catch(() => null);
    if (choice?.outcome === 'accepted') {
      window.__deferredInstallPrompt = null;
      showToast(t('savedOk'), 'success');
    }
    renderMainView();
  } else if (act === 'wheel-dup-entry') {
    const found = wheelState.entries.find(x => x.id === el.getAttribute('data-id'));
    if (found) {
      wheelState.entries.push({ id: `we-${Date.now()}-${Math.random().toString(36).slice(2,5)}`, name: found.name, ratio: found.ratio || 1 });
      renderMainView();
    }
  } else if (act === 'wheel-del-entry') {
    const id = el.getAttribute('data-id');
    wheelState.entries = wheelState.entries.filter(x => x.id !== id);
    renderMainView();
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  const kind = form.getAttribute('data-form');
  if (!['save-payment', 'save-contact', 'wheel-setup', 'wheel-add-entry'].includes(kind)) return;
  e.preventDefault();
  const fd = new FormData(form);

  if (kind === 'save-payment') {
    const id = fd.get('id') ? String(fd.get('id')) : String(Date.now());
    const item = {
      id,
      provider: sanitizeText(fd.get('provider'), 40),
      type: sanitizeText(fd.get('type'), 40),
      accountName: sanitizeText(fd.get('accountName'), 80),
      number: sanitizeText(fd.get('number'), 60),
      branch: sanitizeText(fd.get('branch'), 80),
    };
    openConfirmSheet(t('confirmActionTitle'), t('confirmSaveMsg'), async () => {
      state.paymentMethods = Array.isArray(state.paymentMethods) ? state.paymentMethods : [];
      const idx = state.paymentMethods.findIndex(x => String(x.id) === id);
      if (idx >= 0) state.paymentMethods[idx] = item;
      else state.paymentMethods.push(item);
      await commitSave(true);
    });
  } else if (kind === 'save-contact') {
    const id = fd.get('id') ? String(fd.get('id')) : String(Date.now());
    const phones = String(fd.get('phones') || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    if (phones.length === 0) return;
    const item = {
      id,
      name: sanitizeText(fd.get('name'), 80),
      category: sanitizeText(fd.get('category'), 50),
      phones,
    };
    openConfirmSheet(t('confirmActionTitle'), t('confirmSaveMsg'), async () => {
      state.contacts = Array.isArray(state.contacts) ? state.contacts : [];
      const idx = state.contacts.findIndex(x => String(x.id) === id);
      if (idx >= 0) state.contacts[idx] = item;
      else state.contacts.push(item);
      await commitSave(true);
    });
  } else if (kind === 'wheel-setup') {
    const pKey = String(fd.get('purposeKey') || 'bazar');
    wheelState.purposeKey = pKey;
    const tMonth = fd.get('targetMonth') ? String(fd.get('targetMonth')) : state.activeMonth;
    wheelState.targetMonth = tMonth;
    if (pKey === 'bazar') {
      wheelState.purpose = `${t('purposeBazar')} — ${formatMonthLabel(tMonth, state.lang)}`;
    } else if (pKey === 'clean') {
      wheelState.purpose = t('purposeClean');
    } else {
      wheelState.purpose = sanitizeText(fd.get('purpose'), 80) || t('purposeOther');
    }
    wheelState.dayMode = String(fd.get('dayMode') || 'auto');
    wheelState.completed = false;
    wheelState.drawId = `draw-${Date.now()}`;
    wheelState.durationSec = Math.max(2, Math.min(15, Number(fd.get('durationSec')) || 5));
    wheelState.totalDrawMembers = wheelState.entries.length;
    wheelState.activeDraw = true;
    wheelState.stage = 'wheel';
    renderMainView();
  } else if (kind === 'wheel-add-entry') {
    const name = sanitizeText(fd.get('name'), 60);
    if (!name) return;
    wheelState.entries.push({ id: `we-${Date.now()}`, name, ratio: 1 });
    form.reset();
    renderMainView();
  }
});

// Sticky topbar hairline on scroll
window.addEventListener('scroll', () => {
  document.getElementById('topbar')?.classList.toggle('is-scrolled', window.scrollY > 4);
}, { passive: true });

// ---------- Init ----------
async function init() {
  loadPrefsLocally();
  if (isLocalDevHost()) state.developerMode = true;
  if (!loadCacheLocally() || Object.keys(state.months).length === 0) {
    state.months = createYearMonths(DEFAULT_YEAR);
  }
  hydrateActiveMonth(state.activeMonth);
  renderMainView();

  const onFirebaseReady = async () => {
    const loaded = await loadFromFirestore();
    if (loaded) {
      renderMainView();
      if (!state.currentUserId && state.members.length > 0) {
        renderOnboardingScreen(true, '');
      }
    }
  };

  if (window.firebaseDb) await onFirebaseReady();
  else window.addEventListener('firebase-ready', onFirebaseReady, { once: true });

  if (!state.currentUserId && state.members.length > 0) {
    renderOnboardingScreen(true, '');
  }
}

window.addEventListener('online', async () => {
  showToast(t('onlineMsg'), 'success');
  if (window.firebaseDb) {
    await loadFromFirestore();
    renderMainView();
  }
});

window.addEventListener('offline', () => {
  showToast(t('offlineMsg'), 'info');
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__deferredInstallPrompt = e;
  if (state.activeTab === 'install') renderMainView();
});

window.addEventListener('appinstalled', () => {
  window.__deferredInstallPrompt = null;
  if (state.activeTab === 'install') renderMainView();
});

document.addEventListener('DOMContentLoaded', init);
