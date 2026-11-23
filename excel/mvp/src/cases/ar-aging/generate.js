// Deterministic data generator for Case 3, "The AR Aging Brief".
// Pure JS, no Univer. Spec: excel/mvp/CASE-3-SPEC.md §2, §3, §5.
import { mulberry32, pick, between, intBetween, shuffle, toSerial, daysInMonth } from '../../engine/data.js';

export const VISIBLE_SEED = 20261131;
export const VISIBLE_AS_OF = { y: 2026, m: 10 };
// Fixed in every dataset: Aging_Summary column A is pre-filled with these names.
export const CUSTOMERS = ['Apex Retail', 'Brightline Media', 'Cobalt Health', 'Driftwood Hotels', 'Evergreen Foods', 'Fulton Logistics', 'Granite Builders', 'Harbor Labs'];
export const TERMS = [['Due on receipt', 0], ['Net 15', 15], ['Net 30', 30], ['Net 45', 45], ['Net 60', 60]];
export const BUCKETS = ['Current', '1-30 days', '31-60 days', '61-90 days', 'Over 90'];
export const RATES = [0.01, 0.03, 0.1, 0.25, 0.5];

const TERM_WEIGHTS = [['Net 30', 0.45], ['Net 45', 0.2], ['Net 15', 0.13], ['Net 60', 0.12], ['Due on receipt', 0.1]];
const PROFILE = {
  normal: [0.5, 0.24, 0.13, 0.08, 0.05],
  answer: [0.3, 0.2, 0.12, 0.1, 0.28],
  decoy: [0.72, 0.24, 0.04, 0, 0],
};
// days past due ranges per bucket (Current is set from the terms so the invoice date is never after the as-of date)
const DPD = [null, [1, 30], [31, 60], [61, 90], [91, 210]];

const termDays = (t) => TERMS.find(([name]) => name.toLowerCase() === t.trim().toLowerCase())[1];
export const bucketOf = (dpd) => (dpd <= 0 ? 0 : dpd <= 30 ? 1 : dpd <= 60 ? 2 : dpd <= 90 ? 3 : 4);

function weighted(rnd, pairs) {
  let x = rnd() * pairs.reduce((s, p) => s + p[1], 0);
  for (const [v, w] of pairs) { if ((x -= w) <= 0) return v; }
  return pairs[pairs.length - 1][0];
}

/**
 * @param {number} seed
 * @param {{ asOf?: { y: number, m: number }, rows?: number }} [opts] as-of = month-end; rows ≈ open items
 */
export function generateCase3(seed, opts = {}) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const ds = tryGenerate(seed + attempt * 7919, opts);
    if (ds && checkGuarantees(ds).length === 0) return { ...ds, requestedSeed: seed };
  }
  throw new Error(`generateCase3: could not satisfy guarantees for seed ${seed}`);
}

export function tryGenerate(seed, { asOf = VISIBLE_AS_OF, rows = 55 } = {}) {
  const rnd = mulberry32(seed);
  const asOfSerial = toSerial(asOf.y, asOf.m, daysInMonth(asOf.y, asOf.m));
  const [answer, decoy] = shuffle(rnd, CUSTOMERS);
  const items = [];
  const add = (customer, dpd, terms, amount, kind = 'normal') => {
    const date = asOfSerial - termDays(terms) - dpd;
    items.push({ customer, date, terms, amount, kind, dpd });
  };
  const randomDpd = (b, terms) => (b === 0 ? -intBetween(rnd, 0, termDays(terms)) : intBetween(rnd, ...DPD[b]));

  // 1. Ordinary open items. Planted rows below make up the rest of the count.
  const planted = 6 + 3 + 3;
  const base = Math.max(30, rows - planted);
  const share = Object.fromEntries(CUSTOMERS.map((c) => [c, c === decoy ? 1.7 : c === answer ? 1.2 : between(rnd, 0.7, 1.1)]));
  const shareSum = Object.values(share).reduce((s, x) => s + x, 0);
  for (const c of CUSTOMERS) {
    const role = c === answer ? 'answer' : c === decoy ? 'decoy' : 'normal';
    const k = Math.max(2, Math.round((base * share[c]) / shareSum));
    for (let i = 0; i < k; i++) {
      const b = weighted(rnd, PROFILE[role].map((w, j) => [j, w]));
      const terms = weighted(rnd, TERM_WEIGHTS);
      const amount = Math.round(role === 'decoy' ? between(rnd, 4000, 24000) : between(rnd, 800, 11000));
      add(c, randomDpd(b, terms), terms, amount);
    }
  }
  // 2. The answer's long-overdue invoices.
  for (let i = 0; i < 3; i++) add(answer, intBetween(rnd, 95, 200), pick(rnd, ['Net 30', 'Net 45']), Math.round(between(rnd, 5000, 14000)), 'overdue');
  // 3. Boundary rows at exactly 30, 31, 60, 61, 90, 91 days past due (small, non-answer customers).
  const others = CUSTOMERS.filter((c) => c !== answer && c !== decoy);
  for (const d of [30, 31, 60, 61, 90, 91]) add(pick(rnd, others), d, pick(rnd, ['Net 30', 'Net 45', 'Net 15']), Math.round(between(rnd, 600, 3500)), 'boundary');
  // 4. Credit notes.
  const cnN = intBetween(rnd, 2, 3);
  for (let i = 0; i < cnN; i++) add(pick(rnd, others.concat(decoy)), intBetween(rnd, -0, 25), 'Due on receipt', -Math.round(between(rnd, 500, 3000)), 'credit');

  // 5. Order by invoice date, number them, then keep a clean Net 30 invoice first.
  items.sort((a, b) => a.date - b.date + (rnd() - 0.5) * 6);
  const first = items.findIndex((it) => it.kind === 'normal' && it.terms === 'Net 30' && it.amount > 0);
  if (first < 0) return null;
  if (first > 0) items.unshift(items.splice(first, 1)[0]);
  let inv = intBetween(rnd, 10200, 10800), cn = intBetween(rnd, 300, 700);
  for (const it of items) it.invoice = it.kind === 'credit' ? `CN-${cn++}` : `INV-${inv++}`;

  // 6. Messy terms text: trailing spaces and odd case (never row 2).
  const pool = shuffle(rnd, items.slice(1).map((_, i) => i + 1).filter((i) => items[i].terms.startsWith('Net')));
  const trailN = intBetween(rnd, 3, 5), caseN = intBetween(rnd, 2, 3);
  pool.slice(0, trailN).forEach((i) => { items[i].termsText = `${items[i].terms} `; items[i].mess = 'trailing'; });
  pool.slice(trailN, trailN + caseN).forEach((i) => { items[i].termsText = items[i].terms.toUpperCase(); items[i].mess = 'case'; });

  return {
    seed,
    asOf: asOfSerial,
    asOfMonth: asOf,
    rows: items.map((it) => ({ invoice: it.invoice, customer: it.customer, date: it.date, terms: it.termsText ?? it.terms, amount: it.amount })),
    truth: items,
    roles: { answer, decoy },
  };
}

/** Violated guarantees (empty = OK). Spec §5. Recomputes from the rows. */
export function checkGuarantees(ds) {
  const p = [];
  const over90 = Object.fromEntries(CUSTOMERS.map((c) => [c, 0]));
  const total = Object.fromEntries(CUSTOMERS.map((c) => [c, 0]));
  const dpds = new Set();
  for (const r of ds.rows) {
    const dpd = ds.asOf - (r.date + termDays(r.terms));
    dpds.add(dpd);
    total[r.customer] += r.amount;
    if (bucketOf(dpd) === 4) over90[r.customer] += r.amount;
    if (r.date > ds.asOf) p.push(`${r.invoice} dated after the as-of date`);
  }
  const byOver = [...CUSTOMERS].sort((a, b) => over90[b] - over90[a]);
  const byTotal = [...CUSTOMERS].sort((a, b) => total[b] - total[a]);
  const { answer, decoy } = ds.roles;
  if (byOver[0] !== answer) p.push(`over-90 leader ${byOver[0]}`);
  else if (over90[answer] < 1.15 * over90[byOver[1]] || over90[answer] - over90[byOver[1]] < 3000) p.push('over-90 lead too small');
  if (byTotal[0] !== decoy || decoy === answer) p.push(`largest total ${byTotal[0]}`);
  else if (total[decoy] < 1.1 * total[byTotal[1]]) p.push('decoy lead too small');
  for (const c of CUSTOMERS) {
    if (total[c] <= 0) p.push(`${c} total not positive`);
    if (c !== answer && over90[c] > 8000 && over90[c] > 0.6 * total[c]) p.push(`${c} looks like a second answer`);
  }
  for (const d of [30, 31, 60, 61, 90, 91]) if (!dpds.has(d)) p.push(`no row at ${d} days`);
  const t = ds.truth;
  if (t.filter((r) => r.mess === 'trailing').length < 3) p.push('trailing-space terms');
  if (t.filter((r) => r.mess === 'case').length < 2) p.push('odd-case terms');
  const cns = t.filter((r) => r.kind === 'credit');
  if (cns.length < 2 || cns.some((r) => r.customer === answer)) p.push('credit notes');
  if (t[0].kind !== 'normal' || ds.rows[0].terms !== 'Net 30') p.push('row 2 is not a clean Net 30 invoice');
  return p;
}
