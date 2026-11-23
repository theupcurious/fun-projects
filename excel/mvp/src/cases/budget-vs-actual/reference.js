// Answer key for Case 2, computed in plain JS from the dataset (never from the workbook).
import { LINES } from './generate.js';
import { toNumber, isTrue } from '../../engine/credit.js';
import { fromSerial } from '../../engine/data.js';

export const FLAG_PCT = 0.1;
export const FLAG_USD = 5000;

/** Expected helper columns F (Line) and G (In_Month) for each GL row. */
export function expectedHelpers(ds) {
  const map = Object.fromEntries(ds.coa.map((a) => [a[0], a[2]]));
  return ds.gl.map((r) => {
    const d = fromSerial(r.date);
    return { F: map[toNumber(r.account)] ?? 'Unmapped', G: d.y === ds.year && d.m === ds.month };
  });
}

/**
 * BvA table from GL rows + helper columns. With expectedHelpers this is the answer key; with the
 * candidate's own helper values it gives the cascade expectation (spec §5). Line match is case-insensitive.
 */
export function bvaFrom(ds, helpers) {
  const rows = {};
  for (const line of LINES) rows[line] = { actual: 0, budget: ds.budget[line][ds.month - 1] };
  let unmapped = 0;
  ds.gl.forEach((r, i) => {
    const h = helpers[i];
    if (!h || !isTrue(h.G)) return;
    const label = String(h.F ?? '').trim().toLowerCase();
    const line = LINES.find((l) => l.toLowerCase() === label);
    if (line) rows[line].actual += r.amount;
    else if (label === 'unmapped') unmapped += r.amount;
  });
  for (const line of LINES) {
    const x = rows[line];
    x.var = x.actual - x.budget;
    x.pct = x.var / x.budget;
    x.flag = Math.abs(x.pct) > FLAG_PCT && Math.abs(x.var) > FLAG_USD;
  }
  const t = LINES.reduce((a, l) => ({ actual: a.actual + rows[l].actual, budget: a.budget + rows[l].budget }), { actual: 0, budget: 0 });
  rows.Total = { actual: t.actual, budget: t.budget, var: t.actual - t.budget, pct: (t.actual - t.budget) / t.budget };
  return { rows, unmapped };
}

export const remainingBudget = (ds, line) => ds.budget[line].slice(ds.month).reduce((s, x) => s + x, 0);
export const fyBudget = (ds, line) => ds.budget[line].reduce((s, x) => s + x, 0);

export function reference(ds) {
  const helpers = expectedHelpers(ds);
  const { rows, unmapped } = bvaFrom(ds, helpers);
  const remaining = Object.fromEntries(LINES.map((l) => [l, remainingBudget(ds, l)]));
  const le = Object.fromEntries(LINES.map((l) => [l, ds.priorYtd[l] + rows[l].actual + remaining[l]]));
  const leTotal = LINES.reduce((s, l) => s + le[l], 0);
  const unfav = LINES.filter((l) => rows[l].flag && rows[l].var > 0).sort((a, b) => rows[b].var - rows[a].var);
  return {
    helpers, bva: rows, unmapped, remaining, le, leTotal,
    answerLine: unfav[0] ?? null,
    cause: ds.causeLabel,
    // planted error A on this month: Leo's fixed Oct-Dec range (always columns K:M)
    leoRemaining: Object.fromEntries(LINES.map((l) => [l, ds.budget[l].slice(9).reduce((s, x) => s + x, 0)])),
  };
}
