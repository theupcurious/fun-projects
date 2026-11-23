// Answer key for Case 3, computed in plain JS from the dataset (never from the workbook).
import { CUSTOMERS, TERMS, BUCKETS, RATES, bucketOf } from './generate.js';
import { toNumber } from '../../engine/credit.js';

const TERM_DAYS = Object.fromEntries(TERMS.map(([t, d]) => [t.toLowerCase(), d]));

/** Expected helpers per row: F Due_Date, G Days_Past_Due (B1 − due), H Bucket. */
export function expectedHelpers(ds) {
  return ds.rows.map((r) => {
    const due = r.date + TERM_DAYS[r.terms.trim().toLowerCase()];
    const dpd = ds.asOf - due;
    return { F: due, G: dpd, H: BUCKETS[bucketOf(dpd)] };
  });
}

/** Normalise a bucket label the way SUMIFS matches it (case-insensitive, exact otherwise). */
const bucketIndex = (v) => BUCKETS.findIndex((b) => b.toLowerCase() === String(v ?? '').toLowerCase());

/**
 * Aging grid from rows + bucket labels. With expectedHelpers this is the answer key; with the
 * candidate's own H column it gives the cascade expectation.
 */
export function agingFrom(ds, buckets) {
  const grid = Object.fromEntries(CUSTOMERS.map((c) => [c, BUCKETS.map(() => 0)]));
  ds.rows.forEach((r, i) => {
    const b = bucketIndex(buckets[i]);
    if (b >= 0 && grid[r.customer]) grid[r.customer][b] += r.amount;
  });
  const total = Object.fromEntries(CUSTOMERS.map((c) => [c, grid[c].reduce((s, x) => s + x, 0)]));
  const pct = Object.fromEntries(CUSTOMERS.map((c) => [c, total[c] ? grid[c][4] / total[c] : 0]));
  const colTotal = BUCKETS.map((_, j) => CUSTOMERS.reduce((s, c) => s + grid[c][j], 0));
  const grand = colTotal.reduce((s, x) => s + x, 0);
  return { grid, total, pct, colTotal, grand, grandPct: grand ? colTotal[4] / grand : 0 };
}

export function reserveFrom(colTotal) {
  const reserve = colTotal.map((b, j) => b * RATES[j]);
  return { reserve, total: reserve.reduce((s, x) => s + x, 0) };
}

export function reference(ds) {
  const helpers = expectedHelpers(ds);
  const aging = agingFrom(ds, helpers.map((h) => h.H));
  const res = reserveFrom(aging.colTotal);
  const byOver = [...CUSTOMERS].sort((a, b) => aging.grid[b][4] - aging.grid[a][4]);
  return {
    helpers,
    aging,
    reserve: res.reserve,
    reserveTotal: res.total,
    answerCustomer: byOver[0],
    over90: aging.colTotal[4],
    // Tom's planted cells on this dataset
    tomTyped: res.reserve[1],
    tomWrongRate: aging.colTotal[4] * RATES[3],
  };
}

export const parseAmount = (s) => toNumber(String(s ?? '').replace(/[$\s]/g, ''));
