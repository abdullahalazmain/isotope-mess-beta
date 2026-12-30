// ============================================================
//  ISOTOPE MESS v4 — js/db.js
//  Clean 2-tier Firestore tree:
//    app/config                                (global settings & adminPasswordHash)
//    data/{prod|dev}/messes/{MESS_ID}/
//      ├─ config/primary                       (activeMonth, customAdjLabel)
//      ├─ config/members                       (master member registry)
//      └─ months/{YYYY-MM}                     (atomic single doc per month)
// ============================================================

import {
  DEFAULT_CUSTOM_ADJ_LABEL_BN, EMPTY_BILL_STATUS, EMPTY_FIXED_COSTS,
  FIREBASE_FIRESTORE_URL, MESS_ID, SCHEMA_VERSION,
} from './config.js';
import {
  assertWriteAllowed, computeMonthAuditHash, isLocalDevHost, resolveSafeEnv,
} from './security.js';
import {
  getYearFromKey, hydrateActiveMonth, reconstructMasterMembersFromMonths,
  saveActiveMonthToDict, state, syncMembersForMonth,
} from './store.js';

const LOCAL_STORAGE_KEY = 'isotope_mess_v4';
const PREFS_KEY = 'isotope_prefs_v4';

let cachedFsMod = null;
async function getFs() {
  if (!cachedFsMod) cachedFsMod = await import(FIREBASE_FIRESTORE_URL);
  return cachedFsMod;
}

function getBasePath(env = resolveSafeEnv(state.developerMode)) {
  return ['data', env, 'messes', MESS_ID];
}

// ---------- Local Preferences & Offline Cache ----------
export function savePrefsLocally() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      lang: state.lang,
      theme: state.theme,
      currentUserId: state.currentUserId,
      developerMode: isLocalDevHost() ? true : state.developerMode,
    }));
  } catch (e) {
    console.warn('Prefs save skipped:', e);
  }
}

export function loadPrefsLocally() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (p.lang === 'bn' || p.lang === 'en') state.lang = p.lang;
    if (p.theme === 'light' || p.theme === 'dark') state.theme = p.theme;
    if (typeof p.currentUserId === 'string' && p.currentUserId.trim()) {
      state.currentUserId = p.currentUserId.trim();
    }
    if (typeof p.developerMode === 'boolean' && !isLocalDevHost()) {
      state.developerMode = p.developerMode;
    }
  } catch (e) {
    console.warn('Prefs load skipped:', e);
  }
}

export function persistCacheLocally() {
  saveActiveMonthToDict();
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      activeMonth: state.activeMonth,
      customAdjLabel: state.customAdjLabel,
      masterMembers: state.masterMembers,
      months: state.months,
      paymentMethods: state.paymentMethods || [],
      contacts: state.contacts || [],
      wheelHistory: state.wheelHistory || [],
      updatedAt: new Date().toISOString(),
    }));
  } catch (e) {
    console.warn('Cache persist skipped:', e);
  }
}

export function loadCacheLocally() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return false;
    if (Array.isArray(parsed.masterMembers)) state.masterMembers = parsed.masterMembers;
    if (Array.isArray(parsed.paymentMethods)) state.paymentMethods = parsed.paymentMethods;
    if (Array.isArray(parsed.contacts)) state.contacts = parsed.contacts;
    if (Array.isArray(parsed.wheelHistory)) state.wheelHistory = parsed.wheelHistory;
    if (parsed.months && typeof parsed.months === 'object') state.months = parsed.months;
    if (parsed.activeMonth) state.activeMonth = parsed.activeMonth;
    if (parsed.customAdjLabel) state.customAdjLabel = parsed.customAdjLabel;
    return true;
  } catch (e) {
    console.warn('Cache load skipped:', e);
    return false;
  }
}

function normalizeMonthDoc(monthKey, raw) {
  return {
    monthKey,
    schemaVersion: raw?.schemaVersion || SCHEMA_VERSION,
    fixedCosts: { ...EMPTY_FIXED_COSTS, ...(raw?.fixedCosts || {}) },
    billStatus: { ...EMPTY_BILL_STATUS, ...(raw?.billStatus || {}) },
    customAdjLabel: raw?.customAdjLabel || state.customAdjLabel || DEFAULT_CUSTOM_ADJ_LABEL_BN,
    members: Array.isArray(raw?.members) ? raw.members.map(m => ({ ...m, rentPaid: Boolean(m.rentPaid) })) : [],
    notices: Array.isArray(raw?.notices) ? raw.notices.map(n => ({ ...n })) : [],
    transactions: Array.isArray(raw?.transactions) ? raw.transactions.map(t => ({ ...t })) : [],
    auditHash: raw?.auditHash || null,
    updatedAt: raw?.updatedAt || new Date().toISOString(),
  };
}

// ---------- Direct Database Password Save (app/config) ----------
export async function saveAdminPasswordHash(hash) {
  if (!window.firebaseDb) throw new Error('Database not connected');
  const { doc, setDoc } = await getFs();
  const now = new Date().toISOString();
  await setDoc(doc(window.firebaseDb, 'app', 'config'), {
    adminPasswordHash: hash,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: now,
  }, { merge: true });
  state.adminPasswordHash = hash;
  state.legacyPassword = null;
}

// ---------- Direct Server Developer Mode Save (app/config) ----------
export async function saveServerDevMode(enabled) {
  if (!window.firebaseDb) throw new Error('Database not connected');
  const { doc, setDoc } = await getFs();
  await setDoc(doc(window.firebaseDb, 'app', 'config'), {
    developerMode: Boolean(enabled),
    updatedAt: new Date().toISOString(),
  }, { merge: true });
  state.developerMode = Boolean(enabled);
}

// ---------- Atomic Batch Save to Firestore ----------
export async function saveAllToFirestore({ includeConfig = true } = {}) {
  persistCacheLocally();
  if (!window.firebaseDb) return { saved: false, reason: 'offline' };

  const targetEnv = resolveSafeEnv(state.developerMode);
  assertWriteAllowed(targetEnv);

  const { doc, writeBatch } = await getFs();
  const base = getBasePath(targetEnv);
  const batch = writeBatch(window.firebaseDb);
  const now = new Date().toISOString();

  if (includeConfig) {
    batch.set(doc(window.firebaseDb, ...base), {
      messId: MESS_ID,
      name: 'Isotope Mess',
      environment: targetEnv,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: now,
    }, { merge: true });

    batch.set(doc(window.firebaseDb, ...base, 'config', 'primary'), {
      activeMonth: state.activeMonth,
      customAdjLabel: state.customAdjLabel || DEFAULT_CUSTOM_ADJ_LABEL_BN,
      currency: 'BDT',
      paymentMethods: state.paymentMethods || [],
      contacts: state.contacts || [],
      wheelHistory: state.wheelHistory || [],
      environment: targetEnv,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: now,
    }, { merge: true });

    batch.set(doc(window.firebaseDb, ...base, 'config', 'members'), {
      list: state.masterMembers,
      total: state.masterMembers.length,
      environment: targetEnv,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: now,
    }, { merge: true });
  }

  const mKey = state.activeMonth;
  const monthDoc = normalizeMonthDoc(mKey, state.months[mKey]);
  monthDoc.auditHash = await computeMonthAuditHash(monthDoc);
  monthDoc.schemaVersion = SCHEMA_VERSION;
  monthDoc.environment = targetEnv;
  monthDoc.updatedAt = now;

  batch.set(doc(window.firebaseDb, ...base, 'months', mKey), monthDoc);
  await batch.commit();
  return { saved: true, env: targetEnv };
}

// ---------- Load Full Year from Firestore ----------
export async function loadFromFirestore() {
  if (!window.firebaseDb) return false;
  const targetEnv = resolveSafeEnv(state.developerMode);
  const { doc, getDoc } = await getFs();
  const base = getBasePath(targetEnv);
  const db = window.firebaseDb;
  state.integrityWarning = false;

  try {
    // 1. Global app config (stores adminPasswordHash directly in DB)
    const [appCfgRes, cfgV4, cfgV3] = await Promise.allSettled([
      getDoc(doc(db, 'app', 'config')),
      getDoc(doc(db, ...base, 'config', 'primary')),
      getDoc(doc(db, ...base, 'settings', 'primary')),
    ]);

    const appCfg = (appCfgRes.status === 'fulfilled' && appCfgRes.value.exists()) ? appCfgRes.value.data() : null;
    if (appCfg?.adminPasswordHash) state.adminPasswordHash = appCfg.adminPasswordHash;
    if (typeof appCfg?.developerMode === 'boolean' && !isLocalDevHost()) {
      state.developerMode = appCfg.developerMode;
    }

    const cfgData = (cfgV4.status === 'fulfilled' && cfgV4.value.exists())
      ? cfgV4.value.data()
      : (cfgV3.status === 'fulfilled' && cfgV3.value.exists()) ? cfgV3.value.data() : null;

    if (cfgData) {
      if (!state.adminPasswordHash && cfgData.adminPasswordHash) state.adminPasswordHash = cfgData.adminPasswordHash;
      if (!state.adminPasswordHash && cfgData.adminPassword) state.legacyPassword = cfgData.adminPassword;
      if (cfgData.customAdjLabel) state.customAdjLabel = cfgData.customAdjLabel;
      if (cfgData.activeMonth) state.activeMonth = cfgData.activeMonth;
      if (Array.isArray(cfgData.paymentMethods)) state.paymentMethods = cfgData.paymentMethods;
      if (Array.isArray(cfgData.contacts)) state.contacts = cfgData.contacts;
      if (Array.isArray(cfgData.wheelHistory)) state.wheelHistory = cfgData.wheelHistory;
    }

    // 2. Member registry (fallback to legacy members/registry)
    const [memV4, memV3] = await Promise.allSettled([
      getDoc(doc(db, ...base, 'config', 'members')),
      getDoc(doc(db, ...base, 'members', 'registry')),
    ]);
    const memDoc = (memV4.status === 'fulfilled' && memV4.value.exists())
      ? memV4.value.data()
      : (memV3.status === 'fulfilled' && memV3.value.exists()) ? memV3.value.data() : null;

    if (memDoc && Array.isArray(memDoc.list) && memDoc.list.length > 0) {
      state.masterMembers = memDoc.list;
    }

    // 3. Load all 12 months in parallel
    const year = getYearFromKey(state.activeMonth);
    const monthKeys = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
    const results = await Promise.all(monthKeys.map(async (monthKey) => {
      try {
        const snap = await getDoc(doc(db, ...base, 'months', monthKey));
        return { monthKey, data: snap.exists() ? snap.data() : null };
      } catch (err) {
        console.warn(`Month read warning (${monthKey}):`, err);
        return { monthKey, data: null };
      }
    }));

    const loadedMap = {};
    for (const { monthKey, data } of results) {
      if (data) loadedMap[monthKey] = normalizeMonthDoc(monthKey, data);
    }

    if (!state.masterMembers || state.masterMembers.length === 0) {
      const rebuilt = reconstructMasterMembersFromMonths(loadedMap);
      if (rebuilt.length > 0) state.masterMembers = rebuilt;
    }

    const activeRaw = loadedMap[state.activeMonth];
    if (activeRaw?.auditHash) {
      const expected = await computeMonthAuditHash(activeRaw);
      if (expected !== activeRaw.auditHash) {
        state.integrityWarning = true;
        console.warn('SECURITY: Integrity checksum mismatch for', state.activeMonth);
      }
    }

    for (const key of monthKeys) {
      const raw = loadedMap[key] || state.months[key] || normalizeMonthDoc(key, null);
      raw.members = syncMembersForMonth(key, raw.members);
      state.months[key] = raw;
    }

    hydrateActiveMonth(state.activeMonth);
    persistCacheLocally();
    return true;
  } catch (err) {
    console.error('Firestore load error:', err);
    return false;
  }
}

// ---------- Atomic Full-Year Reset in Firestore ----------
export async function resetYearInFirestore(year) {
  persistCacheLocally();
  if (!window.firebaseDb) return { saved: false, reason: 'offline' };

  const targetEnv = resolveSafeEnv(state.developerMode);
  assertWriteAllowed(targetEnv);

  const { doc, writeBatch } = await getFs();
  const base = getBasePath(targetEnv);
  const batch = writeBatch(window.firebaseDb);
  const now = new Date().toISOString();
  const activeMonth = `${year}-01`;

  batch.set(doc(window.firebaseDb, ...base), {
    messId: MESS_ID,
    name: 'Isotope Mess',
    activeYear: year,
    environment: targetEnv,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: now,
  }, { merge: true });

  batch.set(doc(window.firebaseDb, ...base, 'config', 'primary'), {
    activeMonth,
    activeYear: year,
    customAdjLabel: '',
    currency: 'BDT',
    environment: targetEnv,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: now,
  }, { merge: true });

  // Preserve masterMembers (with join dates and all member info), paymentMethods, contacts, wheelHistory.
  // Only reset accounting data across all 12 months.
  const preservedMembers = Array.isArray(state.masterMembers) ? state.masterMembers : [];
  for (let m = 1; m <= 12; m++) {
    const mKey = `${year}-${String(m).padStart(2, '0')}`;
    const zeroedMembers = preservedMembers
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
    const docData = normalizeMonthDoc(mKey, {
      monthKey: mKey,
      customAdjLabel: '',
      fixedCosts: { ...EMPTY_FIXED_COSTS },
      billStatus: { ...EMPTY_BILL_STATUS },
      members: zeroedMembers,
      notices: [],
      transactions: [],
    });
    docData.auditHash = await computeMonthAuditHash(docData);
    docData.environment = targetEnv;
    docData.updatedAt = now;
    batch.set(doc(window.firebaseDb, ...base, 'months', mKey), docData);
  }

  await batch.commit();
  return { saved: true, env: targetEnv, year };
}

// ---------- Safe One-Way Sync: Production -> Dev ----------
export async function syncProdToDev() {
  if (isLocalDevHost()) {
    throw new Error('Local development cannot pull directly from production.');
  }
  if (!window.firebaseDb) throw new Error('Firebase not connected.');

  const { doc, getDoc, writeBatch } = await getFs();
  const db = window.firebaseDb;
  const prodBase = getBasePath('prod');
  const devBase = getBasePath('dev');
  const batch = writeBatch(db);
  const now = new Date().toISOString();

  for (const path of [['config', 'primary'], ['config', 'members'], ['settings', 'primary'], ['members', 'registry']]) {
    const snap = await getDoc(doc(db, ...prodBase, ...path));
    if (snap.exists()) {
      batch.set(doc(db, ...devBase, ...path), { ...snap.data(), environment: 'dev', syncedFromProdAt: now });
    }
  }

  const year = getYearFromKey(state.activeMonth);
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    const snap = await getDoc(doc(db, ...prodBase, 'months', key));
    if (snap.exists()) {
      batch.set(doc(db, ...devBase, 'months', key), { ...snap.data(), environment: 'dev', syncedFromProdAt: now });
    }
  }

  await batch.commit();
  return true;
}
