// ---------- Dates ----------
export const pad = (n) => String(n).padStart(2, '0');

// "YYYY-MM-DDTHH:mm" in local time (for <input type="datetime-local">)
export const toLocalInput = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (s) => {
  const t = new Date(s).getTime();
  return Number.isFinite(t) ? t : Date.now();
};
export const toDateInput = (ms) => toLocalInput(ms).slice(0, 10);

export const parseDateInput = (s, endOfDayFlag = false) => {
  const [y, m, d] = s.split('-').map(Number);
  return endOfDayFlag
    ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
    : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
};

export const startOfDay = (v) => {
  const d = new Date(v);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
export const endOfDay = (v) => {
  const d = new Date(v);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
};

// Returns [from, to] in ms for a preset. Weeks start on Monday.
export function presetRange(preset) {
  const now = new Date();
  if (preset === 'today') return [startOfDay(now), endOfDay(now)];
  if (preset === 'week') {
    const d = new Date(now);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return [startOfDay(d), endOfDay(now)];
  }
  if (preset === 'month') return [new Date(now.getFullYear(), now.getMonth(), 1).getTime(), endOfDay(now)];
  return [-Infinity, Infinity];
}

export const monthKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const shiftMonth = (key, delta) => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' });
};

export const formatDateTime = (ms) =>
  new Date(ms).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

// ---------- Money ----------
const fmt = (n) => Number(n).toLocaleString('en-PK', { maximumFractionDigits: 2 });
export const money = (n, currency) => `${n < 0 ? '-' : ''}${currency} ${fmt(Math.abs(n))}`;

// ---------- Workspace key ----------
export const normalizeKey = (v) => String(v || '').trim().toLowerCase();

export function validateKey(key) {
  if (key.length < 8) return 'Use at least 8 characters so your key is hard to guess.';
  if (key.length > 64) return 'Keep the key under 64 characters.';
  if (!/^[a-z0-9_.-]+$/.test(key)) return 'Use only letters, numbers, dash (-), underscore (_) or dot (.). No spaces.';
  if (key.startsWith('__') || key === '.' || key === '..') return 'Please choose a different key.';
  return '';
}

export function generateKey() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12)].map((g) => g.join('')).join('-');
}

// ---------- Local PIN (casual privacy lock, not encryption) ----------
export function hashPin(pin) {
  const s = `pd:${pin}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

// ---------- Export helpers ----------
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // avoid spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (rows) => '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

export function downloadFile(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
