// Seeded randomness and Excel date helpers shared by case generators. Pure JS.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
export const between = (rnd, lo, hi) => lo + rnd() * (hi - lo);
export const intBetween = (rnd, lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
export function shuffle(rnd, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Excel serial dates (1900 system): days since 1899-12-30.
const EPOCH = Date.UTC(1899, 11, 30);
export const toSerial = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86400000);
export const fromSerial = (serial) => { const d = new Date(EPOCH + serial * 86400000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; };
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Split `total` into `k` positive whole-number parts with weights in [lo, hi]; parts sum exactly to total. */
export function split(rnd, total, k, lo = 0.6, hi = 1.4) {
  const w = Array.from({ length: k }, () => between(rnd, lo, hi));
  const sum = w.reduce((s, x) => s + x, 0);
  const parts = w.map((x) => Math.round((total * x) / sum));
  parts[k - 1] = total - parts.slice(0, -1).reduce((s, x) => s + x, 0);
  return parts;
}
