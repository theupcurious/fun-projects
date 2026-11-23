// Answer key for Case 1, computed in plain JS from the dataset (never from the workbook).
import { REGIONS, CATEGORIES, OPEX_LINES, serialMonth } from './generate.js';
import { toNumber, isTrue } from '../../engine/credit.js';

export { toNumber, isTrue };

export const properTrim = (s) => String(s).trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());

/** Expected helper columns G (Region_Clean), H (Category), I (Include) for each raw row. */
export function expectedHelpers(ds) {
  const map = Object.fromEntries(ds.products.map(([c, cat]) => [c.toUpperCase(), cat]));
  const seen = new Set();
  return ds.raw.map((r) => {
    const m = serialMonth(r.date);
    const first = !seen.has(r.invoice);
    seen.add(r.invoice);
    return {
      G: properTrim(r.region),
      H: map[String(r.code).toUpperCase()] ?? null,
      I: m >= 7 && m <= 9 && first,
    };
  });
}

/**
 * P&L from rows + helper columns. With `helpers` = expectedHelpers(ds) this is the answer key;
 * with the candidate's own helper values it gives the "cascade" expectation (spec §5.1).
 * Region match is case-insensitive but space-sensitive, like SUMIFS.
 */
export function pnlFrom(ds, helpers) {
  const byRegion = Object.fromEntries(REGIONS.map((r) => [r, { rev: 0, cogs: 0 }]));
  ds.raw.forEach((r, i) => {
    const h = helpers[i];
    if (!h || !isTrue(h.I)) return;
    const key = REGIONS.find((reg) => reg.toLowerCase() === String(h.G ?? '').toLowerCase());
    if (!key) return;
    byRegion[key].rev += toNumber(r.revenue);
    byRegion[key].cogs += r.cogs;
  });
  const rows = {};
  for (const reg of REGIONS) {
    const { rev, cogs } = byRegion[reg];
    const budget = ds.budget[reg];
    rows[reg] = { rev, cogs, gp: rev - cogs, gm: rev ? (rev - cogs) / rev : 0, budget, var: (rev - budget) / budget };
  }
  const t = REGIONS.reduce((a, r) => ({ rev: a.rev + rows[r].rev, cogs: a.cogs + rows[r].cogs, budget: a.budget + rows[r].budget }), { rev: 0, cogs: 0, budget: 0 });
  rows.Total = { rev: t.rev, cogs: t.cogs, gp: t.rev - t.cogs, gm: (t.rev - t.cogs) / t.rev, budget: t.budget, var: (t.rev - t.budget) / t.budget };
  return rows;
}


export function reference(ds) {
  const helpers = expectedHelpers(ds);
  const pnl = pnlFrom(ds, helpers);
  const totalOpex = OPEX_LINES.reduce((s, k) => s + ds.opex[k], 0);
  const op = pnl.Total.gp - totalOpex;
  const missRegion = REGIONS.find((r) => pnl[r].var < -0.1);
  let driver = null;
  if (missRegion) {
    // Spec §4 Task 4: shortfall_c = budget x priorShare_c - actual revenue in category c (Include rows only).
    const actualByCat = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
    ds.raw.forEach((r, i) => {
      if (helpers[i].I && helpers[i].G === missRegion) actualByCat[helpers[i].H] += toNumber(r.revenue);
    });
    const sf = CATEGORIES.map((c) => ({ c, s: ds.budget[missRegion] * ds.priorMix[missRegion][c] - actualByCat[c] }));
    driver = `${sf.sort((a, b) => b.s - a.s)[0].c} volume`;
  }
  return { helpers, pnl, totalOpex, op, missRegion, driver, textRevenueRows: ds.raw.map((r, i) => (typeof r.revenue === 'string' ? i : -1)).filter((i) => i >= 0) };
}
