// ============================================================
//  ISOTOPE MESS v4 — js/security.js
//  Password hashing (DB-only, ZERO hardcoded passwords),
//  SHA-256 tamper-evident checksums, strict validation, XSS escape.
// ============================================================

const HASH_SALT = 'ISO-MESS-V4-2027::';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sha256(input) {
  const data = new TextEncoder().encode(HASH_SALT + String(input));
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Verifies strictly against database-stored credentials (never hardcoded in JS)
export async function verifyPassword(candidate, storedHash, dbLegacyPlain = null) {
  const clean = String(candidate || '').trim();
  if (!clean) return false;
  if (storedHash) {
    const h = await sha256(clean);
    if (constantTimeEqual(h, storedHash)) return true;
  }
  if (dbLegacyPlain && constantTimeEqual(clean, String(dbLegacyPlain))) return true;
  return false;
}

// Canonical integrity checksum for month financial records
export async function computeMonthAuditHash(monthDoc) {
  const payload = {
    monthKey: monthDoc.monthKey,
    fixedCosts: monthDoc.fixedCosts,
    billStatus: monthDoc.billStatus,
    members: (monthDoc.members || []).map(m => ({
      id: m.id, name: m.name, meals: Number(m.meals || 0),
      bazarDeposit: Number(m.bazarDeposit || 0), rent: Number(m.rent || 0),
      prevAdj: Number(m.prevAdj || 0),
      fridgeAdj: Number(m.fridgeAdj || 0),
    })),
    transactions: (monthDoc.transactions || []).map(t => ({
      id: t.id, member: t.member, amount: Number(t.amount || 0), date: t.date || '',
    })),
  };
  return sha256(JSON.stringify(payload));
}

export function sanitizeMoney(val, { allowNegative = false, max = 10_000_000 } = {}) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  const clamped = Math.max(allowNegative ? -max : 0, Math.min(max, n));
  return Math.round(clamped * 100) / 100;
}

export function sanitizeMeals(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(1000, Math.round(n * 10) / 10);
}

export function sanitizeText(val, maxLen = 200) {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function normalizeName(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isLocalDevHost() {
  if (typeof window === 'undefined') return false;
  return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
}

export function resolveSafeEnv(developerMode = false) {
  return (isLocalDevHost() || developerMode) ? 'dev' : 'prod';
}

export function assertWriteAllowed(targetEnv) {
  if (isLocalDevHost() && targetEnv === 'prod') {
    throw new Error('SECURITY BLOCK: Local development cannot write to production database.');
  }
}
