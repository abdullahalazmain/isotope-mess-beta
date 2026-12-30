// ============================================================
//  ISOTOPE MESS v4 — js/ui.js
//  Refined UI: clean hierarchy, dot badges, card-based Mess view,
//  full-screen onboarding page, notices inside topbar bell sheet.
// ============================================================

import {
  BILL_KEYS, cellGlyph, fmtMeals, fmtMoney, formatMonthLabel, getNoticeTypeMeta, I18N, icon,
} from './config.js';
import { escapeHtml, isLocalDevHost, normalizeName } from './security.js';
import {
  drawLuckyWheel, renderContactsView, renderInstallView, renderPaymentsView, renderWheelView,
} from './features.js';
import {
  computeMonthMetrics, getSelectedMember, getYearFromKey, isMemberActiveInMonth, state,
} from './store.js';

export const t = (key) => I18N[state.lang]?.[key] || I18N.en[key] || key;

let activeAdminTab = 'deposit';
let txnFilterMember = '';
let selectedEditMember = '';
let selectedDepositMember = '';
let selectedJoinMonth = '';
let selectedNoticeType = 'info';
let highlightedMessMember = '';

export function setAdminTab(tab) { activeAdminTab = tab; }
export function getAdminTab() { return activeAdminTab; }
export function setTxnFilter(memberName) { txnFilterMember = memberName || ''; }
export function setSelectedEditMember(name) { selectedEditMember = name || ''; }
export function setSelectedDepositMember(name) { selectedDepositMember = name || ''; }
export function setSelectedJoinMonth(key) { selectedJoinMonth = key || ''; }
export function setSelectedNoticeType(type) { selectedNoticeType = type || 'info'; }
export function getSelectedJoinMonth() { return selectedJoinMonth || state.activeMonth; }
export function getSelectedNoticeType() { return selectedNoticeType || 'info'; }
export function setHighlightedMessMember(name) { highlightedMessMember = name || ''; }

function dotPill(kind, label) {
  return `<span class="state-pill state-pill--${kind}"><span class="status-dot status-dot--${kind}"></span>${escapeHtml(label)}</span>`;
}

// ---------- Header, Nav, Bell Dot, Theme ----------
export function renderChrome() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.documentElement.setAttribute('lang', state.lang);

  const mlEl = document.getElementById('activeMonthLabel');
  if (mlEl) mlEl.textContent = formatMonthLabel(state.activeMonth, state.lang);

  // Notice bell indicator dot
  const bellDot = document.getElementById('noticeBellDot');
  if (bellDot) bellDot.hidden = !(state.notices && state.notices.length > 0);

  // Nav active states & labels
  document.querySelectorAll('[data-nav]').forEach(btn => {
    const target = btn.getAttribute('data-nav');
    const isActive = (target === state.activeTab) || (target === 'more' && ['admin', 'payments', 'contacts', 'wheel', 'install'].includes(state.activeTab));
    if (isActive) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  const labelMap = {
    home: t('navHome'),
    mess: t('navMess'),
    txns: t('navTxns'),
    more: t('navMore'),
  };
  document.querySelectorAll('[data-nav-label]').forEach(el => {
    const k = el.getAttribute('data-nav-label');
    if (labelMap[k]) el.textContent = labelMap[k];
  });
}

// ---------- Full-Screen Onboarding / Member Selection Page ----------
export function renderOnboardingScreen(show = false, pendingId = '') {
  const screen = document.getElementById('onboardingScreen');
  const shell = document.getElementById('appShell');
  if (!screen || !shell) return;

  if (!show) {
    screen.hidden = true;
    screen.innerHTML = '';
    shell.hidden = false;
    return;
  }

  const allMembers = state.members.length > 0 ? state.members : state.masterMembers.filter(m => m.isActive !== false);
  const currentPick = pendingId || state.currentUserId || '';

  shell.hidden = true;
  screen.hidden = false;
  screen.innerHTML = `
    <div class="onboarding-card">
      <div class="onboarding-brand">
        <img src="/assets/isotope-mark.svg" alt="" class="onboarding-logo onboarding-logo--light" aria-hidden="true">
        <img src="/assets/isotope-mark-reverse.svg" alt="" class="onboarding-logo onboarding-logo--dark" aria-hidden="true">
        <div class="wordmark" lang="en" style="font-size:1.75rem;">Is<span class="o-light">o</span>t<span class="o-heavy">o</span>pe</div>
        <div>
          <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('pickMemberTitle'))}</h1>
          <p class="t-body secondary" style="margin:var(--space-1) 0 0;">${escapeHtml(t('pickMemberSub'))}</p>
        </div>
      </div>

      <div class="onboarding-list">
        ${allMembers.map(m => {
          const id = m.id || m.name;
          const isSel = id === currentPick || normalizeName(m.name) === normalizeName(currentPick);
          return `
            <button type="button" class="member-pick-btn iso-act" aria-pressed="${isSel}" data-action="onboard-select" data-id="${escapeHtml(id)}">
              <div class="iso-avatar" aria-hidden="true">${escapeHtml(m.name.charAt(0).toUpperCase())}</div>
              <span class="t-body" style="flex:1;font-weight:var(--weight-medium);">${escapeHtml(m.name)}</span>
              ${isSel ? icon('check', 'icon-sm') : ''}
            </button>`;
        }).join('')}
      </div>

      <button type="button" class="iso-btn iso-btn--primary iso-act" style="width:100%;" data-action="onboard-confirm" ${currentPick ? '' : 'disabled'}>
        ${escapeHtml(t('continueBtn'))}
      </button>
    </div>`;
}

// ---------- Main View Router ----------
export function renderMainView() {
  renderChrome();
  const root = document.getElementById('appContent');
  if (!root) return;

  const integrityBanner = state.integrityWarning
    ? `<div class="notice-item notice-item--warning">${icon('alert', 'icon-sm')}<div class="t-label">${escapeHtml(t('integrityWarn'))}</div></div>`
    : '';
  const devBanner = state.developerMode
    ? `<div class="notice-item notice-item--warning">${icon('code', 'icon-sm')}<div class="t-label">${escapeHtml(t('devActiveBanner'))}</div></div>`
    : '';

  let body = '';
  if (state.activeTab === 'home') body = renderHomeView();
  else if (state.activeTab === 'mess') body = renderMessView();
  else if (state.activeTab === 'txns') body = renderTxnsView();
  else if (state.activeTab === 'payments') body = renderPaymentsView();
  else if (state.activeTab === 'contacts') body = renderContactsView();
  else if (state.activeTab === 'wheel') body = renderWheelView();
  else if (state.activeTab === 'install') body = renderInstallView();
  else if (state.activeTab === 'admin') body = state.isAdmin ? renderAdminView() : renderMessView();

  root.innerHTML = integrityBanner + devBanner + body;
  if (state.activeTab === 'wheel') drawLuckyWheel();
}

// ---------- 1. HOME VIEW (Clean Personal Account, NO Formula Clutter, NO Per-Member Bill Badges) ----------
function renderHomeView() {
  const metrics = computeMonthMetrics({
    fixedCosts: state.fixedCosts,
    billStatus: state.billStatus,
    members: state.members,
    transactions: state.transactions,
  });

  if (metrics.memberRows.length === 0) {
    return `
      <div class="iso-card empty-state">
        ${icon('users', 'icon-lg')}
        <div class="t-title-md">${escapeHtml(t('noMembersYet'))}</div>
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="open-more">${escapeHtml(t('adminPanel'))}</button>
      </div>`;
  }

  const sel = getSelectedMember(metrics.memberRows);
  const me = metrics.memberRows.find(r => r.id === sel?.id || normalizeName(r.name) === normalizeName(sel?.name)) || metrics.memberRows[0];

  const net = me.netWithRent;
  const isDue = net > 0.005;
  const isCredit = net < -0.005;
  const pill = isDue
    ? dotPill('due', t('due'))
    : isCredit
      ? dotPill('credit', t('credit'))
      : dotPill('paid', t('allClear'));

  const myTxns = (state.transactions || []).filter(tx => normalizeName(tx.member) === normalizeName(me.name));
  const isJan = state.activeMonth.endsWith('-01');
  const prevVal = Number(me.prevAdj || 0);
  const prevColor = prevVal > 0.005 ? 'var(--status-danger-fg)' : prevVal < -0.005 ? 'var(--status-success-fg)' : 'var(--text-primary)';
  const prevTag = prevVal > 0.005 ? t('due') : prevVal < -0.005 ? t('credit') : '';
  const totalOtherAll = metrics.memberRows.reduce((s, r) => s + Number(r.fridgeAdj || 0), 0);
  const myTotalBill = Number((metrics.utilitiesPerHead + Number(me.fridgeAdj || 0)).toFixed(2));

  // FIXED QUAD ORDER: 1 Meals (TL), 2 Utility (TR), 3 Seat rent (BL), 4 Your bazar (BR)
  return `
    <section class="stack-section">
      <div class="hero-card">
        <div class="hero-main">
          <div class="hero-user">
            <div class="iso-avatar iso-avatar--lg" aria-hidden="true">${escapeHtml(me.name.charAt(0).toUpperCase())}</div>
            <div style="min-width:0;">
              <div class="hero-welcome">${escapeHtml(t('welcome'))}</div>
              <div class="hero-name truncate">${escapeHtml(me.name)}</div>
            </div>
          </div>

          <div class="hero-balance">
            ${pill}
            <div class="hero-figure num">${escapeHtml(fmtMoney(Math.abs(net), true))}</div>
            <button type="button" class="iso-btn iso-btn--quiet iso-act" style="min-height:auto;padding:0;font:var(--caption);color:var(--text-secondary);" data-action="open-calc-breakdown">${escapeHtml(t('howCalculated'))}</button>
          </div>
        </div>

        <div class="hero-meta-bar">
          <button type="button" class="hero-stat-btn iso-act" data-action="go-prev-month" ${isJan ? 'disabled' : ''}>
            <span class="hero-stat-label row-inline" style="gap:2px;">${escapeHtml(t('prevBalance'))}${isJan ? '' : icon('chevRight', 'icon-xs')}</span>
            <span class="hero-stat-value num" style="color:${prevColor};">${escapeHtml(fmtMoney(Math.abs(prevVal), true))}${prevTag ? ` <span class="t-caption">(${escapeHtml(prevTag)})</span>` : ''}</span>
          </button>
          <button type="button" class="hero-stat-btn iso-act" style="align-items:flex-end;text-align:right;" data-action="go-my-txns" data-name="${escapeHtml(me.name)}">
            <span class="hero-stat-label row-inline" style="gap:2px;">${escapeHtml(t('totalDeposit'))}${icon('chevRight', 'icon-xs')}</span>
            <span class="hero-stat-value num">${escapeHtml(fmtMoney(me.totalDeposit))}</span>
          </button>
        </div>
      </div>

      <div class="quad-wrap">
        <div class="quad">
          <div class="cell-tile iso-charge k-meals is-due">
            <div class="cell-tile-head">
              <span class="cell-tile-label">${escapeHtml(t('meals'))}</span>
              ${cellGlyph(1, 'k-meals')}
            </div>
            <div class="cell-tile-figure num">${escapeHtml(fmtMoney(me.mealCost, true))}</div>
            <div class="cell-tile-meta num">${escapeHtml(fmtMeals(me.meals))} ${escapeHtml(t('meals'))}</div>
          </div>

          <div class="cell-tile iso-charge k-utility is-due">
            <div class="cell-tile-head">
              <span class="cell-tile-label">${escapeHtml(t('utility'))}</span>
              ${cellGlyph(2, 'k-utility')}
            </div>
            <div class="cell-tile-figure num">${escapeHtml(fmtMoney(me.utilitiesPerHead, true))}</div>
            <div class="cell-tile-meta">${escapeHtml(t('perHead'))}</div>
          </div>

          <div class="cell-tile iso-charge k-rent is-due">
            <div class="cell-tile-head">
              <span class="cell-tile-label">${escapeHtml(t('seatRent'))}</span>
              ${cellGlyph(3, 'k-rent')}
            </div>
            <div class="cell-tile-figure num">${escapeHtml(fmtMoney(me.rent))}</div>
            <div class="cell-tile-meta">${escapeHtml(t('seatRent'))}</div>
          </div>

          <div class="cell-tile iso-charge k-bazar is-settled">
            <div class="cell-tile-head">
              <span class="cell-tile-label">${escapeHtml(t('yourBazar'))}</span>
              ${cellGlyph(4, 'k-bazar')}
            </div>
            <div class="cell-tile-figure num">${escapeHtml(fmtMoney(me.bazar))}</div>
            <div class="cell-tile-meta">${escapeHtml(t('prevBalance'))}: ${escapeHtml(fmtMoney(me.prevAdj))}</div>
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="row-between">
          <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('utilityBills'))}</h2>
          <button type="button" class="iso-btn iso-btn--quiet iso-act" style="min-height:auto;padding:0;" data-action="go-tab" data-tab="mess">${escapeHtml(t('viewMess'))}</button>
        </div>
        <div class="list-group">
          ${BILL_KEYS.map(key => `
            <div class="iso-row">
              ${cellGlyph(2, 'k-utility')}
              <div style="min-width:0;">
                <div class="row-title truncate">${escapeHtml(t(key))}</div>
                <div class="row-sub num">${escapeHtml(t('total'))}: ${escapeHtml(fmtMoney(metrics.fixedCosts[key]))}</div>
              </div>
              <div class="t-amount num">${escapeHtml(fmtMoney(metrics.perHead[key], true))}</div>
            </div>`).join('')}
          <div class="iso-row">
            ${cellGlyph(2, 'k-utility')}
            <div style="min-width:0;">
              <button type="button" class="info-inline-btn row-title" data-action="open-other-reason" data-amount="${me.fridgeAdj}">
                <span>${escapeHtml(t('otherLabel'))}</span>${icon('chevRight', 'icon-xs')}
              </button>
              <div class="row-sub num">${escapeHtml(t('total'))}: ${escapeHtml(fmtMoney(totalOtherAll))}</div>
            </div>
            <div class="t-amount num">${escapeHtml(fmtMoney(me.fridgeAdj, true))}</div>
          </div>
          <div class="iso-row" style="background:var(--bg-surface-subtle);">
            ${cellGlyph(2, 'k-utility')}
            <div class="row-title" style="font-weight:var(--weight-bold);">${escapeHtml(t('totalBillLabel'))}</div>
            <div class="t-title-md num" style="font-weight:var(--weight-bold);">${escapeHtml(fmtMoney(myTotalBill, true))}</div>
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="row-between">
          <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('yourTxns'))}</h2>
          <button type="button" class="iso-btn iso-btn--quiet iso-act" style="min-height:auto;padding:0;" data-action="go-tab" data-tab="txns">${escapeHtml(t('transactions'))}</button>
        </div>
        ${myTxns.length === 0
          ? `<div class="iso-card empty-state" style="padding:var(--space-5);"><span class="muted t-caption">${escapeHtml(t('noTxns'))}</span></div>`
          : `<div class="list-group">${myTxns.slice().reverse().map(tx => {
              const amt = Number(tx.amount || 0);
              const isWdr = amt < 0;
              return `
                <div class="iso-row">
                  ${cellGlyph(isWdr ? 3 : 4, isWdr ? 'k-rent' : 'k-bazar')}
                  <div style="min-width:0;">
                    <div class="row-title truncate">${escapeHtml(tx.note || (isWdr ? t('withdraw') : t('deposit')))}</div>
                    <div class="row-sub">${escapeHtml(tx.date || '')}</div>
                  </div>
                  <div class="t-amount num" style="color:${isWdr ? 'var(--status-danger-fg)' : 'var(--status-success-fg)'};">${escapeHtml(fmtMoney(amt))}</div>
                </div>`;
            }).join('')}</div>`}
      </div>
    </section>`;
}

// ---------- 2. MESS VIEW (Modern Cards + Auto-Scroll Member Selector + Total Bill Paid/Pending) ----------
function renderMessView() {
  const metrics = computeMonthMetrics({
    fixedCosts: state.fixedCosts,
    billStatus: state.billStatus,
    members: state.members,
    transactions: state.transactions,
  });
  const sel = getSelectedMember(metrics.memberRows);
  const customLabel = state.customAdjLabel || t('customAdj');
  const billsPaidCount = BILL_KEYS.filter(k => Boolean(metrics.billStatus[k])).length;
  const activeJump = highlightedMessMember || sel?.name || '';

  const totalOtherAll = metrics.memberRows.reduce((s, r) => s + Number(r.fridgeAdj || 0), 0);
  const grandTotalBill = Number((metrics.fixedTotal + totalOtherAll).toFixed(2));
  const activeMemberCard = metrics.memberRows.find(m => normalizeName(m.name) === normalizeName(activeJump)) || metrics.memberRows[0];

  return `
    <section class="stack-section">
      <div class="kpi-grid">
        <button type="button" class="kpi-card iso-act" data-action="kpi-breakdown" data-kind="bazar">
          <div class="kpi-top"><span class="kpi-label">${escapeHtml(t('totalBazar'))}</span>${icon('chevRight', 'icon-xs')}</div>
          <span class="kpi-value num">${escapeHtml(fmtMoney(metrics.totalBazar))}</span>
        </button>
        <button type="button" class="kpi-card iso-act" data-action="kpi-breakdown" data-kind="meals">
          <div class="kpi-top"><span class="kpi-label">${escapeHtml(t('totalMeals'))}</span>${icon('chevRight', 'icon-xs')}</div>
          <span class="kpi-value num">${escapeHtml(fmtMeals(metrics.totalMeals))}</span>
        </button>
        <button type="button" class="kpi-card iso-act" data-action="kpi-breakdown" data-kind="mealRate">
          <div class="kpi-top"><span class="kpi-label">${escapeHtml(t('mealRate'))}</span>${icon('chevRight', 'icon-xs')}</div>
          <span class="kpi-value num">${escapeHtml(fmtMoney(metrics.mealRate, true))}</span>
        </button>
        <button type="button" class="kpi-card iso-act" data-action="kpi-breakdown" data-kind="rent">
          <div class="kpi-top"><span class="kpi-label">${escapeHtml(t('totalSeatRent'))}</span>${icon('chevRight', 'icon-xs')}</div>
          <span class="kpi-value num">${escapeHtml(fmtMoney(metrics.totalSeatRent))}</span>
        </button>
      </div>

      <div class="stack">
        <div class="row-between">
          <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('utilityBills'))}</h2>
          ${dotPill(billsPaidCount === BILL_KEYS.length ? 'paid' : 'due', `${billsPaidCount}/${BILL_KEYS.length} ${t('billPaid')}`)}
        </div>
        <div class="list-group">
          ${BILL_KEYS.map(key => {
            const paid = Boolean(metrics.billStatus[key]);
            return `
              <div class="iso-row">
                ${cellGlyph(2, 'k-utility')}
                <div style="min-width:0;">
                  <div class="row-title truncate">${escapeHtml(t(key))}</div>
                  <div class="row-sub num">${escapeHtml(t('perHead'))}: ${escapeHtml(fmtMoney(metrics.perHead[key], true))}</div>
                </div>
                <div class="row-right">
                  <div class="t-amount num">${escapeHtml(fmtMoney(metrics.fixedCosts[key]))}</div>
                  ${dotPill(paid ? 'paid' : 'due', paid ? t('billPaid') : t('billPending'))}
                </div>
              </div>`;
          }).join('')}
          <div class="iso-row">
            ${cellGlyph(2, 'k-utility')}
            <div style="min-width:0;">
              <button type="button" class="info-inline-btn row-title" data-action="open-other-reason" data-amount="${totalOtherAll}">
                <span>${escapeHtml(t('otherLabel'))}</span>${icon('chevRight', 'icon-xs')}
              </button>
              <div class="row-sub num">${escapeHtml(t('perHead'))}: ${escapeHtml(fmtMoney(totalOtherAll / (metrics.memberCount || 1), true))}</div>
            </div>
            <div class="t-amount num">${escapeHtml(fmtMoney(totalOtherAll))}</div>
          </div>
          <div class="iso-row" style="background:var(--bg-surface-subtle);">
            ${cellGlyph(2, 'k-utility')}
            <div class="row-title" style="font-weight:var(--weight-bold);">${escapeHtml(t('totalBillLabel'))}</div>
            <div class="t-title-md num" style="font-weight:var(--weight-bold);">${escapeHtml(fmtMoney(grandTotalBill))}</div>
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="row-between">
          <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('memberSummary'))}</h2>
          <span class="t-caption muted">${metrics.memberRows.length}</span>
        </div>

        ${metrics.memberRows.length > 0 && activeMemberCard ? `
          <button type="button" class="iso-select-trigger iso-act" data-action="open-mess-member-picker">
            <span class="row-inline" style="min-width:0;">
              <span class="iso-avatar" style="width:1.75rem;height:1.75rem;font:var(--caption);" aria-hidden="true">${escapeHtml(activeMemberCard.name.charAt(0).toUpperCase())}</span>
              <span class="truncate">${escapeHtml(activeMemberCard.name)}</span>
            </span>
            ${icon('chevDown', 'icon-sm')}
          </button>

          ${(() => {
            const m = activeMemberCard;
            const due = m.netWithRent > 0.005;
            const credit = m.netWithRent < -0.005;
            return `
              <article class="iso-card member-card is-highlighted">
                <div class="member-card-top">
                  <div class="row-inline" style="min-width:0;">
                    <div class="iso-avatar iso-avatar--lg" aria-hidden="true">${escapeHtml(m.name.charAt(0).toUpperCase())}</div>
                    <div style="min-width:0;">
                      <div class="t-title-lg truncate">${escapeHtml(m.name)}</div>
                      <div class="t-label muted num">${escapeHtml(fmtMeals(m.meals))} ${escapeHtml(t('meals'))}</div>
                    </div>
                  </div>
                </div>

                <div class="member-card-net" style="align-items:center;">
                  <div>
                    <div class="t-caption muted">${escapeHtml(t('netPayableWithRent'))}</div>
                    <div class="t-kpi num" style="font-size:1.75rem;">${escapeHtml(fmtMoney(Math.abs(m.netWithRent), true))}</div>
                  </div>
                  <div class="t-title-lg" style="font-weight:var(--weight-bold);color:${due ? 'var(--status-danger-fg)' : credit ? 'var(--status-info-fg)' : 'var(--status-success-fg)'};">
                    ${escapeHtml(due ? t('due') : credit ? t('credit') : t('allClear'))}
                  </div>
                </div>

                <div class="member-card-rows">
                  <div class="mini-stat"><span class="mini-stat-label">${escapeHtml(t('meals'))}</span><span class="mini-stat-value num">${escapeHtml(fmtMoney(m.mealCost, true))}</span></div>
                  <div class="mini-stat"><span class="mini-stat-label">${escapeHtml(t('utility'))}</span><span class="mini-stat-value num">${escapeHtml(fmtMoney(m.utilitiesPerHead, true))}</span></div>
                  <div class="mini-stat"><span class="mini-stat-label">${escapeHtml(t('bazarDeposit'))}</span><span class="mini-stat-value num">${escapeHtml(fmtMoney(m.bazar))}</span></div>
                  <div class="mini-stat"><span class="mini-stat-label">${escapeHtml(t('totalDeposit'))}</span><span class="mini-stat-value num">${escapeHtml(fmtMoney(m.totalDeposit))}</span></div>
                  <div class="mini-stat"><span class="mini-stat-label">${escapeHtml(t('seatRent'))}</span><span class="mini-stat-value num">${escapeHtml(fmtMoney(m.rent))}</span></div>
                  <div class="mini-stat"><span class="mini-stat-label">${escapeHtml(t('prevBalance'))}</span><span class="mini-stat-value num">${escapeHtml(fmtMoney(m.prevAdj, true))}</span></div>
                  <div class="mini-stat">
                    <button type="button" class="info-inline-btn mini-stat-label" data-action="open-other-reason" data-amount="${m.fridgeAdj}">
                      <span>${escapeHtml(t('otherLabel'))}</span>${icon('chevRight', 'icon-xs')}
                    </button>
                    <span class="mini-stat-value num">${escapeHtml(fmtMoney(m.fridgeAdj, true))}</span>
                  </div>
                  <div class="mini-stat"><span class="mini-stat-label">${escapeHtml(t('totalExpenseNoRent'))}</span><span class="mini-stat-value num">${escapeHtml(fmtMoney(m.totalExpenseNoRent, true))}</span></div>
                </div>
              </article>`;
          })()}`
        : `<div class="iso-card empty-state">${icon('users', 'icon-lg')}<div class="t-body">${escapeHtml(t('noMembersYet'))}</div></div>`}
      </div>
    </section>`;
}

// ---------- 3. TRANSACTIONS VIEW (Read-only public view; mutations live cleanly in Admin Panel) ----------
function renderTxnsView() {
  const filtered = (state.transactions || []).filter(tx =>
    !txnFilterMember || normalizeName(tx.member) === normalizeName(txnFilterMember)
  );
  const totalCollected = filtered.reduce((s, tx) => s + Number(tx.amount || 0), 0);

  const metrics = computeMonthMetrics({
    fixedCosts: state.fixedCosts, billStatus: state.billStatus,
    members: state.members, transactions: state.transactions,
  });
  const targetRows = txnFilterMember
    ? metrics.memberRows.filter(r => normalizeName(r.name) === normalizeName(txnFilterMember))
    : metrics.memberRows;
  const expectedTotal = Math.max(0, targetRows.reduce((s, r) => s + Math.max(0, r.totalExpenseNoRent - r.bazar + r.rent), 0));
  const remaining = Math.max(0, expectedTotal - totalCollected);
  const pct = expectedTotal > 0 ? Math.min(100, Math.max(0, Math.round((totalCollected / expectedTotal) * 100))) : 0;

  return `
    <section class="stack-section">
      <h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('transactions'))}</h1>

      <div class="txn-hero">
        <div class="row-between">
          <div>
            <div class="t-label muted">${escapeHtml(t('totalDeposit'))}</div>
            <div class="hero-figure num" style="font-size:2rem;">${escapeHtml(fmtMoney(totalCollected))}</div>
          </div>
          ${dotPill('paid', `${pct}%`)}
        </div>
        <div class="txn-progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="txn-progress-fill" style="width:${pct}%;"></div>
        </div>
        <div class="row-between t-caption muted">
          <span>${escapeHtml(t('collected'))}: <strong class="num" style="color:var(--text-primary);">${escapeHtml(fmtMoney(totalCollected))}</strong></span>
          <span>${escapeHtml(t('remaining'))}: <strong class="num" style="color:var(--text-primary);">${escapeHtml(fmtMoney(remaining))}</strong></span>
        </div>
      </div>

      <button type="button" class="iso-select-trigger iso-act" data-action="open-txn-filter-picker">
        <span class="row-inline" style="min-width:0;">
          ${icon('users', 'icon-sm')}
          <span class="truncate">${escapeHtml(txnFilterMember || t('allMembers'))}</span>
        </span>
        ${icon('chevDown', 'icon-sm')}
      </button>

      ${filtered.length === 0
        ? `<div class="iso-card empty-state">${icon('receipt', 'icon-lg')}<div class="t-body">${escapeHtml(t('noTxns'))}</div></div>`
        : `<div class="list-group">${filtered.slice().reverse().map(tx => {
            const amt = Number(tx.amount || 0);
            const isWdr = amt < 0;
            return `
              <div class="iso-row">
                ${cellGlyph(isWdr ? 3 : 4, isWdr ? 'k-rent' : 'k-bazar')}
                <div style="min-width:0;">
                  <div class="row-title truncate">${escapeHtml(tx.member)}</div>
                  <div class="row-sub truncate">${escapeHtml(tx.note || (isWdr ? t('withdraw') : t('deposit')))} · ${escapeHtml(tx.date || '')}</div>
                </div>
                <div class="t-amount num" style="color:${isWdr ? 'var(--status-danger-fg)' : 'var(--status-success-fg)'};">${escapeHtml(fmtMoney(amt))}</div>
              </div>`;
          }).join('')}</div>`}
    </section>`;
}

// ---------- 4. ADMIN PANEL VIEW ----------
function renderAdminView() {
  const tabs = [
    ['deposit', t('tabDeposit')],
    ['bills', t('tabBills')],
    ['edit', t('tabEdit')],
    ['members', t('tabMembers')],
    ['notices', t('tabNotices')],
    ['tools', t('tabTools')],
  ];

  let panel = '';
  if (activeAdminTab === 'deposit') panel = renderAdminDepositTab();
  else if (activeAdminTab === 'bills') panel = renderAdminBillsTab();
  else if (activeAdminTab === 'edit') panel = renderAdminMemberEditTab();
  else if (activeAdminTab === 'members') panel = renderAdminMembersTab();
  else if (activeAdminTab === 'notices') panel = renderAdminNoticesTab();
  else if (activeAdminTab === 'tools') panel = renderAdminToolsTab();

  const activeTabLabel = (tabs.find(([id]) => id === activeAdminTab) || tabs[0])[1];

  return `
    <section class="stack-section">
      <div class="row-between">
        <div class="row-inline">${icon('shield')}<h1 class="t-title-lg" style="margin:0;">${escapeHtml(t('adminPanel'))}</h1></div>
        <button type="button" class="iso-btn iso-btn--secondary iso-act" data-action="admin-logout">${escapeHtml(t('adminLock'))}</button>
      </div>

      <form class="iso-card stack" style="padding:var(--space-3) var(--space-4);gap:var(--space-2);" data-form="quick-bills">
        <div class="row-between">
          <div class="t-label" style="font-weight:var(--weight-bold);color:var(--text-primary);">${escapeHtml(t('billQuickToggles'))}</div>
          <button type="submit" class="iso-btn iso-btn--primary iso-act" style="min-height:2rem;padding:0 var(--space-3);font:var(--micro);">${escapeHtml(t('saveConfirmBills'))}</button>
        </div>
        <div class="quick-bill-list">
          ${BILL_KEYS.map(key => {
            const paid = Boolean(state.billStatus[key]);
            return `
              <div class="quick-bill-row">
                <span class="t-caption truncate" style="font-weight:var(--weight-semibold);color:var(--text-primary);">${escapeHtml(t(key))}</span>
                <label class="iso-switch-wrap" title="${escapeHtml(paid ? t('billPaid') : t('billPending'))}">
                  <input type="checkbox" class="sr-only iso-switch-input" name="qstatus_${key}" ${paid ? 'checked' : ''}>
                  <span class="iso-switch" aria-hidden="true"></span>
                  <span class="iso-switch-label">${escapeHtml(paid ? t('billPaid') : t('billPending'))}</span>
                </label>
              </div>`;
          }).join('')}
        </div>
      </form>

      <button type="button" class="iso-select-trigger iso-act" data-action="open-admin-tab-picker">
        <span class="truncate">${escapeHtml(activeTabLabel)}</span>
        ${icon('chevDown', 'icon-sm')}
      </button>

      ${panel}
    </section>`;
}

function renderAdminDepositTab() {
  const names = state.members.map(m => m.name);
  const activeDepMem = names.includes(selectedDepositMember) ? selectedDepositMember : (names[0] || '');
  selectedDepositMember = activeDepMem;

  return `
    <div class="admin-grid">
      <form class="iso-card stack" data-form="deposit">
        <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('tabDeposit'))}</h2>
        ${names.length === 0 ? `<div class="muted t-body">${escapeHtml(t('noMembersYet'))}</div>` : `
          <div class="iso-seg">
            <button type="button" data-action="set-txn-type" data-type="deposit" aria-pressed="true" id="btnTypeDeposit">${escapeHtml(t('deposit'))}</button>
            <button type="button" data-action="set-txn-type" data-type="withdraw" aria-pressed="false" id="btnTypeWithdraw">${escapeHtml(t('withdraw'))}</button>
          </div>
          <input type="hidden" name="txnType" id="adminTxnType" value="deposit">
          <div class="form-grid">
            <div class="field-group">
              <label class="field-label">${escapeHtml(t('memberName'))}</label>
              <input type="hidden" name="member" value="${escapeHtml(activeDepMem)}">
              <button type="button" class="iso-select-trigger iso-act" style="max-width:none;" data-action="open-adm-dep-member-picker">
                <span class="row-inline" style="min-width:0;">
                  <span class="iso-avatar" style="width:1.5rem;height:1.5rem;font:var(--micro);" aria-hidden="true">${escapeHtml((activeDepMem || '?').charAt(0).toUpperCase())}</span>
                  <span class="truncate">${escapeHtml(activeDepMem)}</span>
                </span>
                ${icon('chevDown', 'icon-xs')}
              </button>
            </div>
            <div class="field-group">
              <label class="field-label" for="admTxnAmt">${escapeHtml(t('amount'))}</label>
              <input id="admTxnAmt" name="amount" type="number" step="0.01" inputmode="decimal" class="iso-field" required placeholder="1000">
            </div>
          </div>

          <div class="field-group">
            <label class="field-label">${escapeHtml(t('dateTime'))}</label>
            <input type="hidden" id="admTxnDateOnly" name="dateOnly" value="">
            <input type="hidden" id="admTxnTimeOnly" name="timeOnly" value="">
            <div class="form-grid">
              <button type="button" class="iso-select-trigger iso-act" style="max-width:none;" data-action="open-date-picker">
                <span class="row-inline">${icon('calendar', 'icon-sm')}<span id="admTxnDateLabel">${escapeHtml(t('autoNow'))}</span></span>
                ${icon('chevDown', 'icon-xs')}
              </button>
              <button type="button" class="iso-select-trigger iso-act" style="max-width:none;" data-action="open-time-picker">
                <span class="row-inline">${icon('clock', 'icon-sm')}<span id="admTxnTimeLabel">${escapeHtml(t('autoNow'))}</span></span>
                ${icon('chevDown', 'icon-xs')}
              </button>
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="admTxnNote">${escapeHtml(t('note'))}</label>
            <input id="admTxnNote" name="note" type="text" class="iso-field" placeholder="${escapeHtml(t('defaultCashNote'))}">
          </div>
          <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('saveTxn'))}</button>`}
      </form>

      <div class="iso-card stack">
        <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('manageTxns'))} (${state.transactions.length})</h2>
        ${state.transactions.length === 0 ? `<div class="muted t-body">${escapeHtml(t('noTxns'))}</div>` : `
          <div class="list-group">
            ${state.transactions.slice().reverse().map(tx => {
              const amt = Number(tx.amount || 0);
              const isWdr = amt < 0;
              return `
                <div class="iso-row">
                  ${cellGlyph(isWdr ? 3 : 4, isWdr ? 'k-rent' : 'k-bazar')}
                  <div style="min-width:0;">
                    <div class="row-title truncate">${escapeHtml(tx.member)}</div>
                    <div class="row-sub truncate">${escapeHtml(tx.note || (isWdr ? t('withdraw') : t('deposit')))} · ${escapeHtml(tx.date || '')}</div>
                  </div>
                  <div class="row-right">
                    <div class="t-amount num" style="color:${isWdr ? 'var(--status-danger-fg)' : 'var(--status-success-fg)'};">${escapeHtml(fmtMoney(amt))}</div>
                    <div class="row-inline" style="gap:0;">
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;" data-action="edit-txn" data-id="${escapeHtml(tx.id)}" aria-label="${escapeHtml(t('edit'))}">${icon('pencil', 'icon-xs')}</button>
                      <button type="button" class="iso-icon-btn iso-act" style="width:2rem;height:2rem;color:var(--status-danger-fg);" data-action="delete-txn" data-id="${escapeHtml(tx.id)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-xs')}</button>
                    </div>
                  </div>
                </div>`;
            }).join('')}
          </div>`}
      </div>
    </div>`;
}

function renderAdminBillsTab() {
  const f = state.fixedCosts;
  const s = state.billStatus;
  const switchHtml = (key, checked) => `
    <label class="iso-switch-wrap">
      <input type="checkbox" class="sr-only iso-switch-input" name="status_${key}" ${checked ? 'checked' : ''}>
      <span class="iso-switch" aria-hidden="true"></span>
      <span class="iso-switch-label">${escapeHtml(checked ? t('billPaid') : t('billPending'))}</span>
    </label>`;

  return `
    <form class="iso-card stack" data-form="bills">
      <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('utilityBills'))}</h2>
      <div class="stack-tight">
        <div class="bill-row-admin">
          <div class="field-group"><label class="field-label" for="b_elec">${escapeHtml(t('electricity'))} (৳)</label><input id="b_elec" name="electricity" type="number" step="0.01" min="0" inputmode="decimal" class="iso-field" value="${f.electricity || 0}"></div>
          ${switchHtml('electricity', s.electricity)}
        </div>
        <div class="bill-row-admin">
          <div class="field-group"><label class="field-label" for="b_gas">${escapeHtml(t('gas'))} (৳)</label><input id="b_gas" name="gas" type="number" step="0.01" min="0" inputmode="decimal" class="iso-field" value="${f.gas || 0}"></div>
          ${switchHtml('gas', s.gas)}
        </div>
        <div class="iso-card" style="background:var(--bg-surface-subtle);padding:var(--space-3);border:0;">
          <div class="form-grid">
            <div class="field-group"><label class="field-label" for="b_wcount">${escapeHtml(t('bottles'))}</label><input id="b_wcount" name="waterBottleCount" type="number" min="0" inputmode="numeric" class="iso-field" value="${f.waterBottleCount || 0}" data-input="water-calc"></div>
            <div class="field-group"><label class="field-label" for="b_wprice">${escapeHtml(t('perBottle'))} (৳)</label><input id="b_wprice" name="waterBottlePrice" type="number" step="0.01" min="0" inputmode="decimal" class="iso-field" value="${f.waterBottlePrice || 0}" data-input="water-calc"></div>
            <div class="field-group"><label class="field-label" for="b_water">${escapeHtml(t('totalWater'))} (৳)</label><input id="b_water" name="waterBill" type="number" step="0.01" min="0" class="iso-field" value="${f.waterBill || 0}" readonly></div>
          </div>
          <div style="margin-top:var(--space-2);">${switchHtml('waterBill', s.waterBill)}</div>
        </div>
        <div class="bill-row-admin">
          <div class="field-group"><label class="field-label" for="b_wifi">${escapeHtml(t('wifi'))} (৳)</label><input id="b_wifi" name="wifi" type="number" step="0.01" min="0" inputmode="decimal" class="iso-field" value="${f.wifi || 0}"></div>
          ${switchHtml('wifi', s.wifi)}
        </div>
        <div class="bill-row-admin">
          <div class="field-group"><label class="field-label" for="b_khala">${escapeHtml(t('khala'))} (৳)</label><input id="b_khala" name="khala" type="number" step="0.01" min="0" inputmode="decimal" class="iso-field" value="${f.khala || 0}"></div>
          ${switchHtml('khala', s.khala)}
        </div>
        <div class="bill-row-admin">
          <div class="field-group"><label class="field-label" for="b_waste">${escapeHtml(t('waste'))} (৳)</label><input id="b_waste" name="waste" type="number" step="0.01" min="0" inputmode="decimal" class="iso-field" value="${f.waste || 0}"></div>
          ${switchHtml('waste', s.waste)}
        </div>
        <div class="field-group" style="margin-top:var(--space-2);">
          <label class="field-label" for="b_adjlabel">${escapeHtml(t('customAdjLabel'))}</label>
          <input id="b_adjlabel" name="customAdjLabel" type="text" class="iso-field" value="${escapeHtml(state.customAdjLabel || '')}">
        </div>
      </div>
      <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('save'))}</button>
    </form>`;
}

function renderAdminMemberEditTab() {
  if (state.members.length === 0) {
    return `<div class="iso-card empty-state">${icon('users', 'icon-lg')}<div class="t-body">${escapeHtml(t('noMembersYet'))}</div></div>`;
  }
  const active = state.members.find(m => m.name === selectedEditMember) || state.members[0];
  selectedEditMember = active.name;
  const isJan = state.activeMonth.endsWith('-01');

  return `
    <div class="iso-card stack">
      <div class="field-group">
        <label class="field-label">${escapeHtml(t('selectMember'))}</label>
        <button type="button" class="iso-select-trigger iso-act" style="max-width:none;" data-action="open-adm-edit-member-picker">
          <span class="row-inline" style="min-width:0;">
            <span class="iso-avatar" style="width:1.5rem;height:1.5rem;font:var(--micro);" aria-hidden="true">${escapeHtml(active.name.charAt(0).toUpperCase())}</span>
            <span class="truncate">${escapeHtml(active.name)}</span>
          </span>
          ${icon('chevDown', 'icon-xs')}
        </button>
      </div>

      <form class="stack" data-form="edit-member">
        <input type="hidden" name="name" value="${escapeHtml(active.name)}">
        <div class="form-grid">
          <div class="field-group"><label class="field-label" for="em_meals">${escapeHtml(t('mealsCount'))}</label><input id="em_meals" name="meals" type="number" step="0.5" min="0" inputmode="decimal" class="iso-field" value="${active.meals || 0}"></div>
          <div class="field-group"><label class="field-label" for="em_bazar">${escapeHtml(t('bazarDeposit'))}</label><input id="em_bazar" name="bazarDeposit" type="number" step="0.01" min="0" inputmode="decimal" class="iso-field" value="${active.bazarDeposit || 0}"></div>
          <div class="field-group"><label class="field-label" for="em_rent">${escapeHtml(t('seatRent'))} (৳)</label><input id="em_rent" name="rent" type="number" step="0.01" min="0" inputmode="decimal" class="iso-field" value="${active.rent || 0}"></div>
          <div class="field-group"><label class="field-label" for="em_adj">${escapeHtml(state.customAdjLabel || t('customAdj'))} (৳)</label><input id="em_adj" name="fridgeAdj" type="number" step="0.01" inputmode="decimal" class="iso-field" value="${active.fridgeAdj || 0}"></div>
          ${isJan
            ? `<div class="field-group"><label class="field-label" for="em_prev">${escapeHtml(t('prevBalance'))} (৳)</label><input id="em_prev" name="prevAdj" type="number" step="0.01" inputmode="decimal" class="iso-field" value="${active.prevAdj || 0}"></div>`
            : `<div class="field-group"><label class="field-label">${escapeHtml(t('prevBalance'))}</label><div class="iso-field" style="background:var(--bg-surface-subtle);display:flex;align-items:center;" aria-readonly="true">${escapeHtml(fmtMoney(active.prevAdj || 0, true))}</div></div>`}
        </div>

        <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('save'))}</button>
      </form>
    </div>`;
}

function renderAdminMembersTab() {
  const year = getYearFromKey(state.activeMonth);
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const activeList = state.masterMembers.filter(m => m.isActive !== false);
  const releasedList = state.masterMembers.filter(m => m.isActive === false);

  const memberRow = (m) => {
    const isActHere = isMemberActiveInMonth(m, state.activeMonth);
    return `
      <div class="mgr-member-card">
        <div class="row-inline" style="min-width:0;flex:1;">
          <div class="iso-avatar iso-avatar--lg" aria-hidden="true">${escapeHtml(m.name.charAt(0).toUpperCase())}</div>
          <div style="min-width:0;">
            <div class="row-inline" style="gap:6px;flex-wrap:wrap;">
              <span class="t-body" style="font-weight:var(--weight-semibold);">${escapeHtml(m.name)}</span>
              ${dotPill(isActHere ? 'paid' : 'due', isActHere ? t('active') : t('removed'))}
            </div>
            <div class="mgr-meta-row">
              <span>${escapeHtml(formatMonthLabel(m.joinMonth || `${year}-01`, state.lang))}${m.leaveMonth ? ` → ${escapeHtml(formatMonthLabel(m.leaveMonth, state.lang))}` : ''}</span>
              <span class="num">· ${escapeHtml(fmtMoney(m.defaultRent || 0))}</span>
            </div>
          </div>
        </div>
        ${m.isActive !== false
          ? `<button type="button" class="iso-btn iso-btn--danger iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--micro);flex:none;" data-action="open-remove-member" data-id="${escapeHtml(m.id)}">${escapeHtml(t('remove'))}</button>`
          : `<button type="button" class="iso-btn iso-btn--secondary iso-act" style="min-height:2.25rem;padding:0 var(--space-3);font:var(--micro);flex:none;" data-action="reactivate-member" data-id="${escapeHtml(m.id)}">${escapeHtml(t('reactivate'))}</button>`}
      </div>`;
  };

  const joinKey = selectedJoinMonth || state.activeMonth;
  return `
    <div class="admin-grid">
      <form class="iso-card stack" data-form="add-member">
        <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('addMember'))}</h2>
        <div class="field-group"><label class="field-label" for="nm_name">${escapeHtml(t('memberName'))}</label><input id="nm_name" name="name" type="text" class="iso-field" required></div>
        <div class="field-group">
          <label class="field-label">${escapeHtml(t('joinMonth'))}</label>
          <input type="hidden" name="joinMonth" value="${escapeHtml(joinKey)}">
          <button type="button" class="iso-select-trigger iso-act" style="max-width:none;" data-action="open-adm-join-month-picker">
            <span class="row-inline">${icon('calendar', 'icon-sm')}<span>${escapeHtml(formatMonthLabel(joinKey, state.lang))}</span></span>
            ${icon('chevDown', 'icon-xs')}
          </button>
        </div>
        <div class="field-group"><label class="field-label" for="nm_rent">${escapeHtml(t('defaultRent'))}</label><input id="nm_rent" name="defaultRent" type="number" min="0" step="0.01" inputmode="decimal" class="iso-field" value="0"></div>
        <div class="field-group"><label class="field-label" for="nm_phone">${escapeHtml(t('phone'))}</label><input id="nm_phone" name="phone" type="tel" class="iso-field"></div>
        <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('addMember'))}</button>
      </form>

      <div class="stack">
        <div class="iso-card stack">
          <div class="row-between">
            <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('activeMembers'))}</h2>
            ${dotPill('paid', String(activeList.length))}
          </div>
          ${activeList.length === 0 ? `<div class="muted t-caption">${escapeHtml(t('noMembersYet'))}</div>` : `<div class="list-group">${activeList.map(memberRow).join('')}</div>`}
        </div>

        ${releasedList.length > 0 ? `
          <div class="iso-card stack">
            <div class="row-between">
              <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('releasedMembers'))}</h2>
              ${dotPill('due', String(releasedList.length))}
            </div>
            <div class="list-group">${releasedList.map(memberRow).join('')}</div>
          </div>` : ''}
      </div>
    </div>`;
}

function renderAdminNoticesTab() {
  const meta = getNoticeTypeMeta(selectedNoticeType);
  const label = state.lang === 'bn' ? meta.bn : meta.en;
  return `
    <div class="admin-grid">
      <form class="iso-card stack" data-form="add-notice">
        <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('addNotice'))}</h2>
        <div class="field-group"><label class="field-label" for="nt_text">${escapeHtml(t('noticeText'))}</label><textarea id="nt_text" name="text" class="iso-field" rows="3" required></textarea></div>
        <div class="field-group">
          <label class="field-label">${escapeHtml(t('noticeType'))}</label>
          <input type="hidden" name="type" value="${escapeHtml(meta.key)}">
          <button type="button" class="iso-select-trigger iso-act" style="max-width:none;" data-action="open-adm-notice-type-picker">
            <span class="row-inline">${dotPill(meta.pill, label)}</span>
            ${icon('chevDown', 'icon-xs')}
          </button>
        </div>
        <button type="submit" class="iso-btn iso-btn--primary iso-act">${escapeHtml(t('addNotice'))}</button>
      </form>

      <div class="iso-card stack">
        <div class="row-between">
          <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('notices'))}</h2>
          ${dotPill(state.notices.length > 0 ? 'credit' : 'neutral', String(state.notices.length))}
        </div>
        ${state.notices.length === 0 ? `<div class="muted t-body">${escapeHtml(t('noNotices'))}</div>` : `
          <div class="stack-tight">
            ${state.notices.map(n => {
              const nm = getNoticeTypeMeta(n.type);
              const nl = state.lang === 'bn' ? nm.bn : nm.en;
              return `
                <div class="notice-admin-card ${nm.cls}">
                  <div style="flex:1;min-width:0;">
                    <div class="t-body" style="word-break:break-word;">${escapeHtml(n.text)}</div>
                    <div style="margin-top:6px;">${dotPill(nm.pill, nl)}</div>
                  </div>
                  <button type="button" class="iso-icon-btn iso-act" style="width:2.25rem;height:2.25rem;color:var(--status-danger-fg);" data-action="delete-notice" data-id="${escapeHtml(n.id)}" aria-label="${escapeHtml(t('delete'))}">${icon('trash', 'icon-sm')}</button>
                </div>`;
            }).join('')}
          </div>`}
      </div>
    </div>`;
}

function renderAdminToolsTab() {
  return `
    <div class="admin-grid">
      <div class="iso-card stack">
        <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('exportsTitle'))}</h2>
        <p class="t-caption muted" style="margin:0;">${escapeHtml(t('fullExportHint'))}</p>
        <button type="button" class="iso-btn iso-btn--primary iso-act" data-action="open-export-sheet" data-scope="admin">${icon('download', 'icon-sm')}<span>${escapeHtml(t('chooseFormat'))}</span></button>
      </div>

      <div class="iso-card stack">
        <h2 class="t-title-md" style="margin:0;">${escapeHtml(t('devMode'))}</h2>
        <p class="t-caption muted" style="margin:0;">${escapeHtml(t('devProdNotice'))}</p>
        <button type="button" class="iso-btn ${state.developerMode ? 'iso-btn--primary' : 'iso-btn--secondary'} iso-act" data-action="toggle-dev-mode" ${isLocalDevHost() ? 'disabled' : ''}>
          ${icon('code', 'icon-sm')}<span>${escapeHtml(state.developerMode ? t('devOn') : t('devOff'))}</span>
        </button>

        <hr style="border:0;border-top:var(--line-divider);width:100%;">

        <form class="stack" data-form="change-pass">
          <h3 class="t-title-md" style="margin:0;">${escapeHtml(t('changePassword'))}</h3>
          <input name="currPass" type="password" class="iso-field" placeholder="${escapeHtml(t('currPassword'))}" required autocomplete="current-password">
          <input name="newPass" type="password" class="iso-field" placeholder="${escapeHtml(t('newPassword'))}" minlength="4" required autocomplete="new-password">
          <button type="submit" class="iso-btn iso-btn--secondary iso-act">${escapeHtml(t('save'))}</button>
        </form>
      </div>

      <div class="iso-card stack">
        <h2 class="t-title-md" style="margin:0;color:var(--status-danger-fg);">${escapeHtml(t('resetYear'))}</h2>
        <p class="t-caption muted" style="margin:0;">${escapeHtml(t('resetWarn'))}</p>
        <button type="button" class="iso-btn iso-btn--danger iso-act" data-action="open-reset-year">${escapeHtml(t('resetYear'))}</button>
      </div>
    </div>`;
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => { el.remove(); }, 3200);
}
