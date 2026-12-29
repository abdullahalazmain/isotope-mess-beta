// ============================================================
//  ISOTOPE MESS v4 — js/store.js
//  Single source of truth for state, member lifecycle, & math
// ============================================================

import {
  BILL_KEYS, DEFAULT_CUSTOM_ADJ_LABEL_BN, DEFAULT_MONTH_KEY,
  DEFAULT_YEAR, EMPTY_BILL_STATUS, EMPTY_FIXED_COSTS, SCHEMA_VERSION,
} from './config.js';
import { normalizeName, sanitizeMeals, sanitizeMoney } from './security.js';

export const state = {
  lang: 'bn',              // Default Bengali
  theme: 'light',
  activeTab: 'home',       // 'home' | 'mess' | 'txns'
  activeMonth: DEFAULT_MONTH_KEY,
  currentUserId: null,     // selected member id/name stored locally
  isAdmin: false,
  unlocked: { admin: false, payments: false, contacts: false, wheel: false },
  developerMode: false,
  adminPasswordHash: null,
  legacyPassword: null,
  customAdjLabel: DEFAULT_CUSTOM_ADJ_LABEL_BN,
  masterMembers: [],
  months: {},              // { "2027-01": MonthDoc }
  paymentMethods: [],      // Manager display-only payment accounts
  contacts: [],            // Important mess contacts (multiple phones each)
  wheelHistory: [],        // Previous Lucky Wheel draw winners
  // Active month shortcuts updated via hydrateActiveMonth()
  fixedCosts: { ...EMPTY_FIXED_COSTS },
  billStatus: { ...EMPTY_BILL_STATUS },
  members: [],
  notices: [],
  transactions: [],
  integrityWarning: false,
};

// ---------- Member Lifecycle (exact protection preserved) ----------
export function isMemberActiveInMonth(member, monthKey) {
  const jm = member.joinMonth || `${getYearFromKey(monthKey)}-01`;
  if (jm > monthKey) return false;
  if (member.leaveMonth && member.leaveMonth < monthKey) return false;
  return true;
}

export function getActiveMembersForMonth(monthKey, master = state.masterMembers) {
  return (master || []).filter(m => isMemberActiveInMonth(m, monthKey));
}

export function generateMemberId(joinMonth, serial) {
  const ym = String(joinMonth || `${DEFAULT_YEAR}-01`).replace(/[^0-9]/g, '');
  return `ISO-${ym}-${String(serial || 1).padStart(3, '0')}`;
}

export function syncMembersForMonth(monthKey, existingMembers = []) {
  const activeMaster = getActiveMembersForMonth(monthKey);
  if (activeMaster.length === 0) {
    return Array.isArray(existingMembers) ? existingMembers.map(m => ({ ...m })) : [];
  }

  const list = Array.isArray(existingMembers) ? existingMembers : [];
  const byIdOrName = (m) => activeMaster.find(am => (am.id && m.id && am.id === m.id) || normalizeName(am.name) === normalizeName(m.name));

  // Filter out inactive members for this month
  const synced = list
    .filter(m => Boolean(byIdOrName(m)))
    .map(m => ({
      ...m,
      rentPaid: Boolean(m.rentPaid),
      meals: sanitizeMeals(m.meals),
      bazarDeposit: sanitizeMoney(m.bazarDeposit),
      rent: sanitizeMoney(m.rent),
      prevAdj: sanitizeMoney(m.prevAdj, { allowNegative: true }),
      fridgeAdj: sanitizeMoney(m.fridgeAdj, { allowNegative: true }),
    }));

  // Ensure every active master member exists in the month
  for (const am of activeMaster) {
    const found = synced.find(m => (am.id && m.id && m.id === am.id) || normalizeName(m.name) === normalizeName(am.name));
    if (!found) {
      synced.push({
        id: am.id,
        name: am.name,
        meals: 0,
        bazarDeposit: 0,
        rent: sanitizeMoney(am.defaultRent || 0),
        rentPaid: false,
        prevAdj: 0,
        fridgeAdj: 0,
      });
    } else {
      if (!found.id && am.id) found.id = am.id;
      if (found.rent === undefined || found.rent === null) found.rent = sanitizeMoney(am.defaultRent || 0);
    }
  }

  // Order by masterMembers order
  const orderIndex = (m) => {
    const idx = state.masterMembers.findIndex(o => (o.id && m.id && o.id === m.id) || normalizeName(o.name) === normalizeName(m.name));
    return idx === -1 ? 999 : idx;
  };
  synced.sort((a, b) => orderIndex(a) - orderIndex(b));
  return synced;
}

// Reconstruct masterMembers safely if Firestore registry is empty (lifecycle-aware)
export function reconstructMasterMembersFromMonths(monthsMap) {
  const keys = Object.keys(monthsMap || {}).sort();
  let latestKey = null;
  for (let i = keys.length - 1; i >= 0; i--) {
    if (Array.isArray(monthsMap[keys[i]]?.members) && monthsMap[keys[i]].members.length > 0) {
      latestKey = keys[i];
      break;
    }
  }
  if (!latestKey) return [];

  const activeNames = new Set(monthsMap[latestKey].members.map(m => normalizeName(m.name)));
  const seen = new Map();

  for (const key of keys) {
    for (const m of (monthsMap[key]?.members || [])) {
      const norm = normalizeName(m.name);
      if (!norm) continue;
      if (!seen.has(norm)) {
        seen.set(norm, {
          id: m.id || generateMemberId(key, seen.size + 1),
          name: m.name,
          firstMonth: key,
          lastMonth: key,
          defaultRent: sanitizeMoney(m.rent || 0),
          phone: m.phone || '',
        });
      } else {
        const entry = seen.get(norm);
        entry.lastMonth = key;
        if (m.rent) entry.defaultRent = sanitizeMoney(m.rent);
      }
    }
  }

  return Array.from(seen.values()).map(info => {
    const isActive = activeNames.has(normalizeName(info.name));
    return {
      id: info.id,
      name: info.name,
      joinMonth: info.firstMonth,
      leaveMonth: isActive ? null : info.lastMonth,
      defaultRent: info.defaultRent,
      phone: info.phone,
      isActive,
      createdAt: new Date().toISOString(),
      removedAt: isActive ? null : new Date().toISOString(),
    };
  });
}

// ---------- Month Helpers ----------
export function getYearFromKey(monthKey) {
  const y = Number(String(monthKey || DEFAULT_MONTH_KEY).split('-')[0]);
  return Number.isFinite(y) ? y : DEFAULT_YEAR;
}

export function getPrevMonthKey(monthKey) {
  const [yStr, mStr] = String(monthKey).split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (m <= 1) return null;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function createEmptyMonth(monthKey = DEFAULT_MONTH_KEY) {
  return {
    monthKey,
    schemaVersion: SCHEMA_VERSION,
    fixedCosts: { ...EMPTY_FIXED_COSTS },
    billStatus: { ...EMPTY_BILL_STATUS },
    customAdjLabel: state.customAdjLabel || DEFAULT_CUSTOM_ADJ_LABEL_BN,
    members: getActiveMembersForMonth(monthKey).map(m => ({
      id: m.id,
      name: m.name,
      meals: 0,
      bazarDeposit: 0,
      rent: sanitizeMoney(m.defaultRent || 0),
      rentPaid: false,
      prevAdj: 0,
      fridgeAdj: 0,
    })),
    notices: [],
    transactions: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createYearMonths(year = DEFAULT_YEAR) {
  const out = {};
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    out[key] = createEmptyMonth(key);
  }
  return out;
}

// ---------- Single Source of Truth Calculation Engine ----------
export function computeMonthMetrics(monthDoc) {
  const members = Array.isArray(monthDoc?.members) ? monthDoc.members : [];
  const fixed = { ...EMPTY_FIXED_COSTS, ...(monthDoc?.fixedCosts || {}) };
  const billStatus = { ...EMPTY_BILL_STATUS, ...(monthDoc?.billStatus || {}) };
  const txns = Array.isArray(monthDoc?.transactions) ? monthDoc.transactions : [];
  const count = members.length || 1;

  const perHead = {};
  let fixedTotal = 0;
  for (const key of BILL_KEYS) {
    const v = Number(fixed[key] || 0);
    fixedTotal += v;
    perHead[key] = v / count;
  }
  const utilitiesPerHead = fixedTotal / count;

  const totalMeals = members.reduce((s, m) => s + Number(m.meals || 0), 0);
  const totalBazar = members.reduce((s, m) => s + Number(m.bazarDeposit || 0), 0);
  const totalSeatRent = members.reduce((s, m) => s + Number(m.rent || 0), 0);
  const rawMealRate = totalMeals > 0 ? totalBazar / totalMeals : 0;
  const mealRate = Math.round(rawMealRate * 100) / 100;

  // O(n) single-pass deposit map
  const depositMap = new Map();
  let txnTotal = 0;
  for (const t of txns) {
    const amt = Number(t.amount || 0);
    txnTotal += amt;
    const norm = normalizeName(t.member);
    depositMap.set(norm, (depositMap.get(norm) || 0) + amt);
  }

  const memberRows = members.map(m => {
    const meals = Number(m.meals || 0);
    const mealCost = Number((meals * mealRate).toFixed(2));
    const prevAdj = Number(m.prevAdj || 0);
    const fridgeAdj = Number(m.fridgeAdj || 0);
    const bazar = Number(m.bazarDeposit || 0);
    const rent = Number(m.rent || 0);
    const totalExpenseNoRent = Number((utilitiesPerHead + mealCost + prevAdj + fridgeAdj).toFixed(2));
    const netNoRent = Number((totalExpenseNoRent - bazar).toFixed(2));
    const totalDeposit = Number((depositMap.get(normalizeName(m.name)) || 0).toFixed(2));
    const netWithRent = Number(((netNoRent + rent) - totalDeposit).toFixed(2));
    return {
      ...m,
      meals,
      mealCost,
      prevAdj,
      fridgeAdj,
      bazar,
      rent,
      rentPaid: Boolean(m.rentPaid),
      utilitiesPerHead: Number(utilitiesPerHead.toFixed(2)),
      totalExpenseNoRent,
      netNoRent,
      totalDeposit,
      netWithRent,
    };
  });

  return {
    memberCount: members.length,
    fixedCosts: fixed,
    billStatus,
    perHead,
    fixedTotal: Number(fixedTotal.toFixed(2)),
    utilitiesPerHead: Number(utilitiesPerHead.toFixed(2)),
    totalMeals: Math.round(totalMeals * 10) / 10,
    totalBazar: Number(totalBazar.toFixed(2)),
    totalSeatRent: Number(totalSeatRent.toFixed(2)),
    totalMessExpense: Number((totalBazar + fixedTotal).toFixed(2)),
    mealRate,
    txnTotal: Number(txnTotal.toFixed(2)),
    memberRows,
  };
}

export function recalculateAllPrevBalances(year = getYearFromKey(state.activeMonth)) {
  for (let m = 2; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    const prevKey = `${year}-${String(m - 1).padStart(2, '0')}`;
    const curr = state.months[key];
    const prev = state.months[prevKey];
    if (!curr || !Array.isArray(curr.members)) continue;

    if (!prev || !Array.isArray(prev.members) || prev.members.length === 0) {
      curr.members.forEach(mem => { mem.prevAdj = 0; });
      continue;
    }

    const prevMetrics = computeMonthMetrics(prev);
    const byName = new Map(prevMetrics.memberRows.map(r => [normalizeName(r.name), r.netWithRent]));
    curr.members.forEach(mem => {
      mem.prevAdj = byName.get(normalizeName(mem.name)) ?? 0;
    });
  }
}

export function saveActiveMonthToDict() {
  if (!state.activeMonth) return;
  state.months[state.activeMonth] = {
    monthKey: state.activeMonth,
    schemaVersion: SCHEMA_VERSION,
    fixedCosts: { ...state.fixedCosts },
    billStatus: { ...state.billStatus },
    customAdjLabel: state.customAdjLabel,
    members: state.members.map(m => ({ ...m })),
    notices: state.notices.map(n => ({ ...n })),
    transactions: state.transactions.map(t => ({ ...t })),
    updatedAt: new Date().toISOString(),
  };
}

export function hydrateActiveMonth(monthKey) {
  state.activeMonth = monthKey;
  if (!state.months[monthKey]) {
    state.months[monthKey] = createEmptyMonth(monthKey);
  }
  const doc = state.months[monthKey];
  state.fixedCosts = { ...EMPTY_FIXED_COSTS, ...(doc.fixedCosts || {}) };
  state.billStatus = { ...EMPTY_BILL_STATUS, ...(doc.billStatus || {}) };
  state.customAdjLabel = doc.customAdjLabel || state.customAdjLabel || DEFAULT_CUSTOM_ADJ_LABEL_BN;
  state.notices = Array.isArray(doc.notices) ? doc.notices.map(n => ({ ...n })) : [];
  state.transactions = Array.isArray(doc.transactions) ? doc.transactions.map(t => ({ ...t })) : [];
  state.members = syncMembersForMonth(monthKey, doc.members || []);
  recalculateAllPrevBalances(getYearFromKey(monthKey));
  // Reflect updated prevAdj into active shortcut
  const updated = state.months[monthKey]?.members || [];
  const prevMap = new Map(updated.map(m => [normalizeName(m.name), m.prevAdj]));
  state.members.forEach(m => {
    if (!monthKey.endsWith('-01') && prevMap.has(normalizeName(m.name))) {
      m.prevAdj = prevMap.get(normalizeName(m.name));
    }
  });
}

export function getSelectedMember(membersList = state.members) {
  if (!membersList || membersList.length === 0) return null;
  if (state.currentUserId) {
    const found = membersList.find(m => m.id === state.currentUserId || normalizeName(m.name) === normalizeName(state.currentUserId));
    if (found) return found;
  }
  return membersList[0];
}
