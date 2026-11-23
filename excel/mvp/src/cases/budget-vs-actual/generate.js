// Deterministic data generator for Case 2, "The Budget vs Actual Brief".
// Pure JS, no Univer. Spec: excel/mvp/CASE-2-SPEC.md §3 and §6.
import { mulberry32, pick, between, intBetween, shuffle, toSerial, daysInMonth, split, MONTH_ABBR } from '../../engine/data.js';

export const YEAR = 2026;
export const VISIBLE_SEED = 20261124;
export const VISIBLE_MONTH = 10;
export const LINES = ['Salaries', 'Contractors', 'Software', 'Travel', 'Marketing', 'Rent'];
export const COA = [
  [6100, 'Salaries & wages', 'Salaries'], [6110, 'Payroll taxes', 'Salaries'],
  [6200, 'Contractors', 'Contractors'], [6210, 'Agency staff', 'Contractors'],
  [6300, 'SaaS subscriptions', 'Software'], [6310, 'Software licenses', 'Software'],
  [6400, 'Airfare', 'Travel'], [6410, 'Hotels & meals', 'Travel'],
  [6500, 'Paid media', 'Marketing'], [6510, 'Events', 'Marketing'],
  [6600, 'Office rent', 'Rent'], [6610, 'Utilities', 'Rent'],
];
const UNMAPPED_POOL = [[6450, 'Cloud hosting'], [6520, 'Sponsorships'], [6700, 'Bank fees'], [6320, 'Dev tools']];
export const CAUSES = {
  oneoff: 'One large one-off invoice',
  volume: 'More spend across many invoices',
  accrual: "Last month's accrual wasn't reversed",
};
export const CAUSE_OPTIONS = [CAUSES.oneoff, CAUSES.volume, CAUSES.accrual, 'Budget phasing', 'Data error'];
const COST_CENTERS = ['CC-110', 'CC-120', 'CC-210', 'CC-310', 'CC-410'];

const BASE = { Salaries: [60000, 80000], Contractors: [17000, 27000], Software: [9000, 15000], Travel: [6000, 11000], Marketing: [13000, 22000], Rent: [14000, 18000] };
const ROWS_PER_LINE = { Salaries: 4, Contractors: 8, Software: 11, Travel: 11, Marketing: 8, Rent: 3 };
// Lines with a fixed shape: [description, account, share of the line's normal spend]
const FIXED = {
  Salaries: [['Payroll run - 1st half', 6100, 0.42], ['Payroll run - 2nd half', 6100, 0.42], ['Employer payroll taxes', 6110, 0.09], ['Benefits - health plan', 6100, 0.07]],
  Rent: [['Office rent', 6600, 0.86], ['Electricity', 6610, 0.09], ['Water & waste', 6610, 0.05]],
};
const VENDORS = {
  Salaries: ['Payroll run - 1st half', 'Payroll run - 2nd half', 'Benefits - health plan', 'Commission payout'],
  Contractors: ['Northwind Consulting', 'Brightpath Agency', 'Kestrel Data', 'Lumen Design Co', 'Atlas Staffing'],
  Software: ['Figma', 'Slack', 'Notion', 'Atlassian', 'Salesforce', 'HubSpot', 'Zoom', 'GitHub'],
  Travel: ['United Airlines', 'Delta', 'Marriott', 'Hilton', 'Uber', 'Expense report'],
  Marketing: ['Google Ads', 'LinkedIn Ads', 'Meta Ads', 'Print collateral', 'Webinar platform'],
  Rent: ['Office rent', 'Electricity', 'Water & waste'],
};
const ONEOFF_DESC = {
  Salaries: 'Retention bonus payout',
  Contractors: 'Recruiting fee - executive placement',
  Software: 'Annual license - prepaid 12 months',
  Travel: 'Team offsite - flights and hotel',
  Marketing: 'Annual conference sponsorship',
  Rent: 'Office fit-out - one-off',
};
// account per line: first account most of the time
const accountsOf = (line) => COA.filter((a) => a[2] === line).map((a) => a[0]);

/**
 * @param {number} seed
 * @param {{ month?: number, rows?: number }} [opts] month = reporting month (1-12, YEAR); rows ≈ GL rows
 */
export function generateCase2(seed, opts = {}) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const ds = tryGenerate(seed + attempt * 7919, opts);
    if (ds && checkGuarantees(ds).length === 0) return { ...ds, requestedSeed: seed };
  }
  throw new Error(`generateCase2: could not satisfy guarantees for seed ${seed}`);
}

export function tryGenerate(seed, { month = VISIBLE_MONTH, rows = 55 } = {}) {
  const rnd = mulberry32(seed);
  const scale = rows / 55;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? YEAR - 1 : YEAR;
  const MON = MONTH_ABBR[month - 1], PREV = MONTH_ABBR[prevMonth - 1];

  // 1. Budget: 12 months per line (Rent flat).
  const budget = {};
  for (const line of LINES) {
    const base = between(rnd, ...BASE[line]);
    budget[line] = Array.from({ length: 12 }, () => Math.round((line === 'Rent' ? base : base * between(rnd, 0.9, 1.1)) / 100) * 100);
  }
  const B = (line) => budget[line][month - 1];

  // 2. Roles: one unfavourable answer, one favourable flag, one big-% small-$ line, the rest quiet.
  const order = shuffle(rnd, LINES.filter((l) => l !== 'Rent'));
  const answer = order.find((l) => 6500 / B(l) <= 0.38);
  if (!answer) return null;
  const favourable = order.find((l) => l !== answer && 6000 / B(l) <= 0.3);
  if (!favourable) return null;
  const small = order.find((l) => l !== answer && l !== favourable && 3500 / B(l) > 0.125);
  if (!small) return null;
  const v = {};
  for (const line of LINES) {
    const b = B(line);
    if (line === answer) { const lo = Math.max(0.13, 6500 / b); v[line] = between(rnd, lo, lo + 0.14); }
    else if (line === favourable) { const lo = Math.max(0.13, 6000 / b); v[line] = -between(rnd, lo, lo + 0.1); }
    else if (line === small) v[line] = (rnd() < 0.5 ? -1 : 1) * between(rnd, 0.12, Math.min(0.3, 3400 / b));
    else if (line === 'Rent') v[line] = between(rnd, -0.02, 0.02);
    else v[line] = between(rnd, -0.07, 0.07);
  }
  const actualTarget = Object.fromEntries(LINES.map((l) => [l, Math.round(B(l) * (1 + v[l]))]));

  // 3. GL rows for the month.
  const cause = pick(rnd, Object.keys(CAUSES));
  const pairLine = pick(rnd, LINES.filter((l) => l !== answer && l !== 'Rent' && l !== 'Salaries'));
  const day = () => intBetween(rnd, 1, 28);
  const inMonthDate = () => toSerial(YEAR, month, day());
  const gl = [];
  const add = (line, amount, desc, extra = {}) => {
    const accts = accountsOf(line);
    const account = extra.account ?? (rnd() < 0.75 ? accts[0] : accts[1]);
    gl.push({ date: extra.date ?? inMonthDate(), cc: pick(rnd, COST_CENTERS), account, desc, amount, line: extra.unmapped ? 'Unmapped' : line, kind: extra.kind || 'normal' });
  };
  let evidence = null;
  for (const line of LINES) {
    let k = Math.max(2, Math.round(ROWS_PER_LINE[line] * scale * between(rnd, 0.85, 1.15)));
    let rest = actualTarget[line];
    if (line === answer) {
      const O = actualTarget[line] - B(line);
      if (cause === 'oneoff') {
        const S = Math.round(O * between(rnd, 0.75, 0.95));
        add(line, S, ONEOFF_DESC[line], { kind: 'evidence' });
        evidence = { desc: ONEOFF_DESC[line], amount: S };
        rest -= S;
      } else if (cause === 'accrual') {
        const S = Math.round(O * between(rnd, 0.72, 0.92));
        const vendor = line === 'Salaries' ? 'Commission payout' : pick(rnd, VENDORS[line]);
        const desc = `Invoice - ${vendor} (${PREV} work, accrued in ${PREV})`;
        add(line, S, desc, { kind: 'evidence' });
        evidence = { desc, amount: S };
        rest -= S;
      } else {
        k += intBetween(rnd, 6, 9);
        evidence = { rows: k };
      }
    }
    if (FIXED[line] && !(line === answer && cause === 'volume')) {
      const shape = FIXED[line];
      let left = rest;
      shape.forEach(([desc, account, share], i) => {
        const amt = i === shape.length - 1 ? left : Math.round(rest * share * between(rnd, 0.97, 1.03));
        left -= amt;
        add(line, amt, `${desc} - ${MON}`, { account });
      });
    } else {
      const lo = line === answer && cause === 'volume' ? 0.85 : 0.6;
      const hi = line === answer && cause === 'volume' ? 1.15 : 1.4;
      const parts = split(rnd, rest, k, lo, hi);
      parts.forEach((amt, i) => {
        const vendor = VENDORS[line][i % VENDORS[line].length];
        const desc = `${vendor} - ${MON} ${line === 'Software' ? 'subscription' : line === 'Travel' ? 'travel' : 'services'}`;
        add(line, amt, desc);
      });
    }
    if (line === pairLine) {
      const X = Math.round(between(rnd, 4000, 9000));
      const vendor = pick(rnd, VENDORS[line]);
      add(line, -X, `Reversal of ${PREV} accrual - ${vendor}`, { kind: 'reversal' });
      add(line, X, `Invoice - ${vendor} (${PREV} work)`, { kind: 'reversed-invoice' });
    }
  }
  // Unmapped account, in month
  const [uAcct, uName] = pick(rnd, UNMAPPED_POOL);
  const uRows = intBetween(rnd, 2, 3);
  split(rnd, Math.round(between(rnd, 1000, 4000)), uRows).forEach((amt) => add('Software', amt, `${uName} - ${MON}`, { account: uAcct, unmapped: true, kind: 'unmapped' }));
  // Late postings from last month
  const lastDay = daysInMonth(prevYear, prevMonth);
  for (let i = 0; i < 2; i++) {
    const line = pick(rnd, LINES.filter((l) => l !== answer));
    add(line, Math.round(between(rnd, 800, 3000)), `${pick(rnd, VENDORS[line])} - ${PREV}`, { date: toSerial(prevYear, prevMonth, intBetween(rnd, lastDay - 3, lastDay)), kind: 'late' });
  }

  // 4. Order (roughly by date) and text-stored accounts on ~18-25% of rows.
  gl.sort((a, b) => a.date - b.date + (rnd() - 0.5) * 16);
  // helper formulas are filled down from row 2, so keep an ordinary in-month row first
  const firstNormal = gl.findIndex((r) => r.kind === 'normal');
  if (firstNormal > 0) gl.unshift(gl.splice(firstNormal, 1)[0]);
  const textN = Math.round(gl.length * between(rnd, 0.19, 0.24));
  shuffle(rnd, gl.map((_, i) => i)).slice(0, textN).forEach((i) => { gl[i].accountText = true; });

  // 5. Prior YTD actuals (Jan .. month-1).
  const priorYtd = Object.fromEntries(LINES.map((l) => [l, Math.round(budget[l].slice(0, month - 1).reduce((s, b) => s + b * between(rnd, 0.95, 1.05), 0))]));

  return {
    seed,
    year: YEAR,
    month,
    monthSerial: toSerial(YEAR, month, 1),
    gl: gl.map((r) => ({ date: r.date, cc: r.cc, account: r.accountText ? String(r.account) : r.account, desc: r.desc, amount: r.amount })),
    truth: gl,
    coa: COA,
    budget,
    priorYtd,
    roles: { answer, favourable, small },
    cause,
    causeLabel: CAUSES[cause],
    evidence,
    pairLine,
    unmapped: { account: uAcct, name: uName },
  };
}

/** Violated guarantees (empty = OK). Spec §6. Recomputes everything from the rows. */
export function checkGuarantees(ds) {
  const p = [];
  const t = ds.truth;
  const map = Object.fromEntries(COA.map((a) => [a[0], a[2]]));
  const actual = Object.fromEntries(LINES.map((l) => [l, 0]));
  const byLine = Object.fromEntries(LINES.map((l) => [l, []]));
  let unmapped = 0;
  for (const r of t) {
    if (r.kind === 'late') continue;
    const line = map[r.account];
    if (!line) { unmapped += r.amount; continue; }
    actual[line] += r.amount;
    byLine[line].push(r);
  }
  const b = (l) => ds.budget[l][ds.month - 1];
  const flaggedUnfav = [], flaggedFav = [], smallPct = [];
  for (const l of LINES) {
    const d = actual[l] - b(l), pct = d / b(l);
    const flagged = Math.abs(pct) > 0.1 && Math.abs(d) > 5000;
    if (flagged && d > 0) flaggedUnfav.push(l);
    else if (flagged) flaggedFav.push(l);
    else if (Math.abs(pct) > 0.1) smallPct.push(l);
    else if (Math.abs(pct) > 0.08) p.push(`${l} variance ${pct.toFixed(3)} too close to 10%`);
    if (flagged && Math.abs(pct) < 0.115) p.push(`${l} flagged too close to 10%`);
    if (Math.abs(pct) > 0.1 && Math.abs(Math.abs(d) - 5000) < 400) p.push(`${l} variance $ too close to 5,000`);
  }
  if (flaggedUnfav.length !== 1 || flaggedUnfav[0] !== ds.roles.answer) p.push(`unfavourable flags: ${flaggedUnfav.join(',')}`);
  if (flaggedFav.length !== 1 || flaggedFav[0] !== ds.roles.favourable) p.push(`favourable flags: ${flaggedFav.join(',')}`);
  if (smallPct.length !== 1 || smallPct[0] !== ds.roles.small) p.push(`small-$ lines: ${smallPct.join(',')}`);

  const textShare = t.filter((r) => r.accountText).length / t.length;
  if (textShare < 0.17 || textShare > 0.26) p.push(`text share ${textShare.toFixed(2)}`);
  if (t.filter((r) => r.accountText && map[r.account]).length < 3) p.push('need ≥3 mapped text accounts');
  if (t.filter((r) => r.kind === 'late').length !== 2) p.push('need 2 late postings');
  if (t.filter((r) => r.kind === 'reversal').length !== 1 || ds.pairLine === ds.roles.answer) p.push('accrual pair');
  const uRows = t.filter((r) => r.kind === 'unmapped');
  const uTotal = uRows.reduce((s, r) => s + r.amount, 0);
  if (uRows.length < 2 || uTotal < 1000 || uTotal > 4000 || Math.abs(uTotal - unmapped) > 0.01) p.push('unmapped');

  const ans = ds.roles.answer, O = actual[ans] - b(ans);
  if (ds.cause === 'volume') {
    if (byLine[ans].length < 8) p.push('volume: too few rows');
    if (Math.max(...byLine[ans].map((r) => r.amount)) >= 0.35 * O) p.push('volume: one row too large');
  } else {
    const ev = byLine[ans].find((r) => r.kind === 'evidence');
    const need = ds.cause === 'accrual' ? 0.6 : 0.55;
    if (!ev || ev.amount < need * O) p.push(`${ds.cause}: evidence too small`);
  }
  // the first data row must be an ordinary in-month row (helper formulas are filled down from row 2)
  if (t[0].kind !== 'normal') p.push('row 2 is a planted row');
  return p;
}
