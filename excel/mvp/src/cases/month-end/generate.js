// Deterministic data generator for Case 1, "The Month-End Boss Brief".
// Pure JS, no Univer: runs in the browser and under `node --test`.
// Spec: excel/mvp/CASE-SPEC.md §3 and §7.

export const REGIONS = ['North', 'South', 'East', 'West'];
export const CATEGORIES = ['Hardware', 'Software', 'Services'];
export const PRODUCTS = [
  ['HW-01', 'Hardware'],
  ['HW-02', 'Hardware'],
  ['SW-01', 'Software'],
  ['SW-02', 'Software'],
  ['SV-01', 'Services'],
];
export const OPEX_LINES = ['Salaries', 'Rent', 'Marketing', 'Freight'];
export const DRIVER_OPTIONS = ['Hardware volume', 'Software volume', 'Services volume', 'Discounting', 'Data error'];
export const VISIBLE_SEED = 20261123;

const COGS_RATIO = { Hardware: [0.58, 0.7], Software: [0.18, 0.3], Services: [0.42, 0.55] };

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

// Excel serial date (1900 system): days since 1899-12-30.
export const toSerial = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000);
export const serialMonth = (serial) => new Date(Date.UTC(1899, 11, 30) + serial * 86400000).getUTCMonth() + 1;

const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
const between = (rnd, lo, hi) => lo + rnd() * (hi - lo);
const withComma = (n) => n.toLocaleString('en-US');

function messRegion(rnd, region) {
  const r = rnd();
  if (r < 0.3) return `${region} `;
  if (r < 0.55) return ` ${region.toLowerCase()}`;
  if (r < 0.8) return region.toUpperCase();
  return `${region}  `;
}

/**
 * @param {number} seed
 * @param {{ rows?: number }} [opts] rows = number of clean Q3 invoices before the planted extras
 */
export function generateCase(seed, opts = {}) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const ds = tryGenerate(seed + attempt * 7919, opts);
    const problems = checkGuarantees(ds);
    if (problems.length === 0) return { ...ds, requestedSeed: seed };
  }
  throw new Error(`generateCase: could not satisfy guarantees for seed ${seed}`);
}

export function tryGenerate(seed, { rows = 36 } = {}) {
  const rnd = mulberry32(seed);

  // 1. Clean Q3 invoices, with a balanced-ish region mix.
  const base = [];
  for (let i = 0; i < rows; i++) {
    const region = rnd() < 0.25 ? pick(rnd, REGIONS) : REGIONS[i % 4];
    const [code, category] = pick(rnd, PRODUCTS);
    const month = 7 + Math.floor(rnd() * 3);
    const day = 1 + Math.floor(rnd() * 28);
    const revenue = Math.round(between(rnd, 800, 6200));
    const cogs = Math.round(revenue * between(rnd, ...COGS_RATIO[category]));
    base.push({ region, code, category, date: toSerial(2026, month, day), revenue, cogs });
  }
  // shuffle by date-ish noise
  base.sort((a, b) => a.date - b.date + (rnd() - 0.5) * 20);

  // 2. Planted extras: 2 June rows (Q2) and a duplicate.
  const june = [0, 1].map(() => {
    const [code, category] = pick(rnd, PRODUCTS);
    const revenue = Math.round(between(rnd, 1500, 5000));
    return {
      region: pick(rnd, REGIONS), code, category,
      date: toSerial(2026, 6, 10 + Math.floor(rnd() * 20)),
      revenue, cogs: Math.round(revenue * between(rnd, ...COGS_RATIO[category])), june: true,
    };
  });
  const rowsAll = [...base];
  for (const j of june) rowsAll.splice(2 + Math.floor(rnd() * (rowsAll.length - 3)), 0, j);

  // invoice ids in display order
  let inv = 30000 + Math.floor(rnd() * 900);
  rowsAll.forEach((r) => { inv += 1 + Math.floor(rnd() * 9); r.invoice = `INV-${inv}`; });

  // duplicate: copy a non-June row that is not the first row; insert later.
  let dupSrc = 1 + Math.floor(rnd() * (rowsAll.length - 6));
  while (rowsAll[dupSrc].june) dupSrc += 1;
  const src = rowsAll[dupSrc];
  const dup = { ...src, duplicate: true };
  rowsAll.splice(dupSrc + 2 + Math.floor(rnd() * 4), 0, dup);

  // 3. Messiness on display values.
  const out = rowsAll.map((r) => ({
    invoice: r.invoice,
    date: r.date,
    regionTrue: r.region,
    region: r.region,
    code: r.code,
    category: r.category,
    revenueTrue: r.revenue,
    revenue: r.revenue,
    cogs: r.cogs,
    june: !!r.june,
    duplicate: !!r.duplicate,
  }));
  // region spacing / case on ~30% of rows (duplicate copies keep identical fields)
  const messTarget = Math.round(out.length * between(rnd, 0.26, 0.34));
  const candidates = out.map((_, i) => i).filter((i) => !out[i].duplicate);
  for (let k = 0; k < messTarget; k++) {
    const i = candidates.splice(Math.floor(rnd() * candidates.length), 1)[0];
    out[i].region = messRegion(rnd, out[i].regionTrue);
  }
  // text revenue on 2 included, non-duplicated rows with revenue >= 1000
  const dupInvoice = dup.invoice;
  const textable = out.map((r, i) => i).filter((i) => !out[i].june && out[i].invoice !== dupInvoice && out[i].revenueTrue >= 1000);
  const textIdx = [];
  for (let k = 0; k < 2; k++) textIdx.push(textable.splice(Math.floor(rnd() * textable.length), 1)[0]);
  for (const i of textIdx) out[i].revenue = withComma(out[i].revenueTrue);
  // one lowercase product code (decoy)
  const lowable = out.map((r, i) => i).filter((i) => out[i].invoice !== dupInvoice && !textIdx.includes(i));
  const lowIdx = pick(rnd, lowable);
  out[lowIdx].code = out[lowIdx].code.toLowerCase();
  // duplicates must stay identical to their source
  const first = out.find((r) => r.invoice === dupInvoice && !r.duplicate);
  const second = out.find((r) => r.duplicate);
  Object.assign(second, { region: first.region, code: first.code, revenue: first.revenue, revenueTrue: first.revenueTrue, cogs: first.cogs, date: first.date, regionTrue: first.regionTrue, category: first.category });

  // 4. Actuals (true answer) to size budget, prior mix and opex.
  const act = actualsByRegion(out);

  // Exactly one region misses budget by 12-24%; others within -4%..+8%.
  const missRegion = pick(rnd, REGIONS);
  const driverCat = pick(rnd, CATEGORIES);
  const budget = {};
  const priorMix = {};
  for (const reg of REGIONS) {
    const a = act[reg];
    if (reg === missRegion) {
      const v = -between(rnd, 0.12, 0.24);
      const b = Math.round(a.rev / (1 + v) / 100) * 100;
      const gap = b - a.rev;
      const other = pick(rnd, CATEGORIES.filter((c) => c !== driverCat));
      const extra = { [driverCat]: gap * 0.85, [other]: gap * 0.15 };
      priorMix[reg] = Object.fromEntries(CATEGORIES.map((c) => [c, round4((a.byCat[c] + (extra[c] || 0)) / b)]));
      budget[reg] = b;
    } else {
      const v = between(rnd, -0.04, 0.08);
      budget[reg] = Math.round(a.rev / (1 + v) / 100) * 100;
      priorMix[reg] = Object.fromEntries(CATEGORIES.map((c) => [c, round4(a.byCat[c] / a.rev)]));
    }
  }

  // Opex sized so operating profit is a healthy positive number.
  const totalGP = REGIONS.reduce((s, r) => s + act[r].rev - act[r].cogs, 0);
  const opexTotal = totalGP * between(rnd, 0.45, 0.65);
  const split = [0.5, 0.18, 0.2, 0.12].map((w) => w * between(rnd, 0.85, 1.15));
  const sumW = split.reduce((s, w) => s + w, 0);
  const opex = Object.fromEntries(OPEX_LINES.map((k, i) => [k, Math.round((opexTotal * split[i]) / sumW / 10) * 10]));
  const trueOP = totalGP - OPEX_LINES.reduce((s, k) => s + opex[k], 0);
  const staleOP = Math.round((trueOP * (1 + (rnd() < 0.5 ? -1 : 1) * between(rnd, 0.06, 0.11))) / 10) * 10;

  return {
    seed,
    raw: out.map(({ invoice, date, region, code, revenue, cogs }) => ({ invoice, date, region, code, revenue, cogs })),
    truth: out,
    products: PRODUCTS,
    budget,
    priorMix,
    opex,
    staleOP,
    missRegion,
    driver: `${driverCat} volume`,
  };
}

const round4 = (x) => Math.round(x * 10000) / 10000;

function actualsByRegion(rows) {
  const seen = new Set();
  const act = Object.fromEntries(REGIONS.map((r) => [r, { rev: 0, cogs: 0, byCat: { Hardware: 0, Software: 0, Services: 0 } }]));
  for (const r of rows) {
    if (r.june || serialMonth(r.date) < 7 || serialMonth(r.date) > 9) continue;
    if (seen.has(r.invoice)) continue;
    seen.add(r.invoice);
    const a = act[r.regionTrue];
    a.rev += r.revenueTrue;
    a.cogs += r.cogs;
    a.byCat[r.category] += r.revenueTrue;
  }
  return act;
}

/** Returns a list of violated guarantees (empty = OK). Spec §7. */
export function checkGuarantees(ds) {
  const p = [];
  const t = ds.truth;
  const padded = t.filter((r) => r.region !== r.regionTrue).length / t.length;
  if (padded < 0.2 || padded > 0.4) p.push(`region mess share ${padded.toFixed(2)}`);
  const dups = t.filter((r) => r.duplicate);
  if (dups.length !== 1) p.push('need exactly one duplicate');
  else {
    const iFirst = t.findIndex((r) => r.invoice === dups[0].invoice);
    if (iFirst < 1) p.push('duplicate source in row 2');
    if (t[iFirst].june) p.push('duplicate is a June row');
  }
  if (t.filter((r) => r.june).length !== 2) p.push('need 2 June rows');
  if (t.filter((r) => typeof r.revenue === 'string').length !== 2) p.push('need 2 text revenues');
  if (t.filter((r) => r.code !== r.code.toUpperCase()).length < 1) p.push('need a lowercase code');

  const act = actualsByRegion(t);
  const total = REGIONS.reduce((s, r) => s + act[r].rev, 0);
  const misses = [];
  for (const r of REGIONS) {
    const share = act[r].rev / total;
    if (share < 0.15 || share > 0.4) p.push(`${r} share ${share.toFixed(2)}`);
    const v = (act[r].rev - ds.budget[r]) / ds.budget[r];
    if (v < -0.1) misses.push(r);
    else if (v < -0.05) p.push(`${r} variance ${v.toFixed(3)} too close to the threshold`);
  }
  if (misses.length !== 1) p.push(`misses: ${misses.join(',') || 'none'}`);
  else if (misses[0] !== ds.missRegion) p.push('miss region mismatch');

  // driver: largest shortfall vs budget x prior mix; must carry >= 60% of the positive shortfall
  if (misses.length === 1) {
    const r = misses[0];
    const sf = CATEGORIES.map((c) => ({ c, s: ds.budget[r] * ds.priorMix[r][c] - act[r].byCat[c] }));
    const pos = sf.filter((x) => x.s > 0).reduce((s, x) => s + x.s, 0);
    const top = sf.sort((a, b) => b.s - a.s)[0];
    if (`${top.c} volume` !== ds.driver) p.push('driver mismatch');
    if (top.s / pos < 0.6) p.push('driver not dominant');
  }

  const gp = REGIONS.reduce((s, r) => s + act[r].rev - act[r].cogs, 0);
  // The "average of margins" trap (rule D7) must be visible: simple average != weighted total margin.
  const avgGm = REGIONS.reduce((s, r) => s + (act[r].rev - act[r].cogs) / act[r].rev, 0) / REGIONS.length;
  if (Math.abs(avgGm - gp / total) < 0.005) p.push('average margin too close to total margin');
  const op = gp - OPEX_LINES.reduce((s, k) => s + ds.opex[k], 0);
  const off = Math.abs(ds.staleOP - op) / Math.abs(op);
  if (off < 0.05 || off > 0.12) p.push(`stale OP off by ${off.toFixed(3)}`);
  if (op <= 0) p.push('operating profit not positive');
  return p;
}
