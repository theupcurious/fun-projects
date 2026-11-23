// Scorer for Case 3. Pure function: plain cell data in, score + feedback out.
// Spec: excel/mvp/CASE-3-SPEC.md §4, §6.
import { CUSTOMERS, BUCKETS, RATES } from './generate.js';
import { reference, agingFrom, parseAmount } from './reference.js';
import { hasFormula, num, close, round1, cellCredit, columnMultiplier, timePoints, bandFor } from '../../engine/credit.js';
import { MONTH_NAME, fromSerial } from '../../engine/data.js';

/**
 * @typedef {{ v: any, f: string }} Cell
 * @typedef {{ F: Cell[], G: Cell[], H: Cell[], sum: Record<string, Cell> }} Extract   // sum: B4:H12, B17:D22, B1
 * @typedef {{
 *   ds: object, visible: Extract, hidden: { ds: object, cells: Extract | null }[], tampered: false | string,
 *   task3: { wrongRate: boolean, typed: boolean, decoyCurrent: boolean, decoyCredits: boolean },
 *   task4: { customer: string, over90: string }, elapsedSec: number,
 * }} Submission
 */

export const ROW_OF = Object.fromEntries([...CUSTOMERS.map((c, i) => [c, 4 + i]), ['Total', 12]]);
export const BUCKET_COLS = ['B', 'C', 'D', 'E', 'F'];
export const RES_ROW = BUCKETS.map((_, j) => 17 + j); // D17..D21
export const POINTS = {
  task1: { F: 6, G: 6, H: 8 },
  task2: { grid: 20, G: 5, H: 5, totals: 5 },
  task3: { D: 12, D22: 8, boxes: 5 },
  task4: { customer: 5, over90: 5 },
  time: 10,
};

// A blank cell never matches, even where the answer is 0 or FALSE.
const blank = (cell) => cell?.v == null || cell.v === '';
function helperOk(col, cell, h) {
  if (blank(cell)) return false;
  if (col === 'H') return String(cell.v).toLowerCase() === h.H.toLowerCase();
  if (col === 'G') return close(num(cell), h.G) || close(num(cell), Math.max(0, h.G));
  return close(num(cell), h.F);
}

/** Graded summary cells for a reference: [{ addr, kind, customer, j, pts, expect, pct }] */
function summaryCells(ref) {
  const a = ref.aging, out = [];
  for (const c of CUSTOMERS) {
    const r = ROW_OF[c];
    BUCKET_COLS.forEach((col, j) => out.push({ addr: `${col}${r}`, kind: 'grid', customer: c, j, pts: POINTS.task2.grid / 40, expect: a.grid[c][j] }));
    out.push({ addr: `G${r}`, kind: 'total', customer: c, pts: POINTS.task2.G / 8, expect: a.total[c] });
    out.push({ addr: `H${r}`, kind: 'pct', customer: c, pts: POINTS.task2.H / 8, expect: a.pct[c], pct: true });
  }
  BUCKET_COLS.forEach((col, j) => out.push({ addr: `${col}12`, kind: 'colTotal', j, pts: POINTS.task2.totals / 7, expect: a.colTotal[j] }));
  out.push({ addr: 'G12', kind: 'grand', pts: POINTS.task2.totals / 7, expect: a.grand });
  out.push({ addr: 'H12', kind: 'grandPct', pts: POINTS.task2.totals / 7, expect: a.grandPct, pct: true });
  return out;
}
// Only the cells Tom got wrong are graded: D17, D19 and D20 are correct as handed over.
const reserveCells = (ref) => [
  { addr: 'D18', j: 1, pts: POINTS.task3.D / 2, expect: ref.reserve[1] },
  { addr: 'D21', j: 4, pts: POINTS.task3.D / 2, expect: ref.reserve[4] },
  { addr: 'D22', pts: POINTS.task3.D22, expect: ref.reserveTotal },
];
const matches = (c, cell, expect) => !blank(cell) && close(num(cell), expect, c.pct);

/** @param {Submission} sub */
export function score(sub) {
  const { ds, visible } = sub;
  const ref = reference(ds);
  const hidden = sub.hidden.map((h) => ({ ...h, ref: reference(h.ds) }));
  const robustSkipped = !!sub.tampered || hidden.length === 0 || hidden.some((h) => !h.cells);
  const cells = [];
  const S = visible.sum || {};
  const own = (addr) => num(S[addr]);

  // ---------- Task 1: helper columns ----------
  let t1 = 0;
  for (const col of ['F', 'G', 'H']) {
    const colCells = visible[col] || [];
    const n = ds.rows.length;
    let right = 0;
    for (let i = 0; i < n; i++) if (helperOk(col, colCells[i], ref.helpers[i])) right++;
    const share = right / n;
    const allFormula = colCells.length >= n && colCells.slice(0, n).every(hasFormula);
    let robustOk = true;
    if (!robustSkipped) {
      for (const h of hidden) {
        const hc = h.cells[col] || [];
        for (let i = 0; i < h.ds.rows.length; i++) if (!helperOk(col, hc[i], h.ref.helpers[i])) { robustOk = false; break; }
      }
    }
    const pts = POINTS.task1[col] * share * columnMultiplier(allFormula, robustSkipped ? null : robustOk);
    t1 += pts;
    cells.push({ task: 1, addr: `AR_Open!${col}`, pts, max: POINTS.task1[col], share, hardcoded: !allFormula, robust: robustSkipped ? null : robustOk });
  }

  // ---------- Task 2: aging summary ----------
  const ownAging = agingFrom(ds, ds.rows.map((_, i) => visible.H?.[i]?.v));
  function cascadeOk(c) {
    const v = num(S[c.addr]);
    if (c.kind === 'grid') return close(v, ownAging.grid[c.customer][c.j]);
    if (c.kind === 'total') return close(v, BUCKET_COLS.reduce((s, col) => s + own(`${col}${ROW_OF[c.customer]}`), 0));
    if (c.kind === 'pct') { const r = ROW_OF[c.customer]; return close(v, own(`F${r}`) / own(`G${r}`), true); }
    if (c.kind === 'colTotal') return close(v, CUSTOMERS.reduce((s, cu) => s + own(`${BUCKET_COLS[c.j]}${ROW_OF[cu]}`), 0));
    if (c.kind === 'grand') return close(v, BUCKET_COLS.reduce((s, col) => s + own(`${col}12`), 0)) || close(v, CUSTOMERS.reduce((s, cu) => s + own(`G${ROW_OF[cu]}`), 0));
    return close(v, own('F12') / own('G12'), true);
  }
  let t2 = 0;
  for (const c of summaryCells(ref)) {
    const cell = S[c.addr];
    const robust = robustSkipped ? null : hidden.every((h) => matches(c, h.cells.sum[c.addr], summaryCells(h.ref).find((x) => x.addr === c.addr).expect));
    const { credit, why } = cellCredit({ valueOk: matches(c, cell, c.expect), formula: hasFormula(cell), robust, cascadeOk: cascadeOk(c) });
    t2 += c.pts * credit;
    cells.push({ task: 2, addr: c.addr, kind: c.kind, pts: c.pts * credit, max: c.pts, why, got: num(cell), want: c.expect, formula: cell?.f || '', robust });
  }

  // ---------- Task 3: Tom's reserve ----------
  let t3 = 0;
  for (const c of reserveCells(ref)) {
    const cell = S[c.addr];
    const robust = robustSkipped ? null : hidden.every((h) => matches(c, h.cells.sum[c.addr], reserveCells(h.ref).find((x) => x.addr === c.addr).expect));
    // D22 is Tom's own (correct) SUM: cascade credit only once both of his errors are fixed.
    const tomFixed = hasFormula(S.D18) && close(own('D18'), own('B18') * RATES[1]) && close(own('D21'), own('B21') * RATES[4]);
    const cascade = c.addr === 'D22'
      ? tomFixed && close(num(cell), RES_ROW.reduce((sum, r) => sum + own(`D${r}`), 0))
      : own(`B${RES_ROW[c.j]}`) !== 0 && Number.isFinite(own(`B${RES_ROW[c.j]}`)) && close(num(cell), own(`B${RES_ROW[c.j]}`) * RATES[c.j]);
    const formula = hasFormula(cell);
    let { credit, why } = cellCredit({ valueOk: matches(c, cell, c.expect), formula, robust, cascadeOk: cascade });
    if (c.addr === 'D18' && !formula) { credit = 0; why = 'hard-coded'; } // Tom's typed number earns nothing
    t3 += c.pts * credit;
    cells.push({ task: 3, addr: c.addr, pts: c.pts * credit, max: c.pts, why, got: num(cell), want: c.expect, formula: cell?.f || '', robust });
  }
  const b = sub.task3 || {};
  // Leaving a decoy unticked only counts once at least one box is ticked.
  const anyTicked = Object.values(b).some((x) => x === true);
  const boxScore = [b.wrongRate === true, b.typed === true, anyTicked && !b.decoyCurrent, anyTicked && !b.decoyCredits].filter(Boolean).length * (POINTS.task3.boxes / 4);
  t3 += boxScore;
  cells.push({ task: 3, addr: 'checkboxes', pts: boxScore, max: POINTS.task3.boxes });

  // ---------- Task 4: explain it ----------
  const a = sub.task4 || {};
  let t4 = 0;
  const ownLeader = [...CUSTOMERS].sort((x, y) => own(`F${ROW_OF[y]}`) - own(`F${ROW_OF[x]}`))[0];
  if (a.customer === ref.answerCustomer) t4 += POINTS.task4.customer;
  else if (a.customer && a.customer === ownLeader && own(`F${ROW_OF[ownLeader]}`) > 0) t4 += 2; // consistent with their own table
  const over90Ok = close(parseAmount(a.over90), ref.over90);
  if (over90Ok) t4 += POINTS.task4.over90;
  cells.push({ task: 4, addr: 'answers', pts: t4, max: 10, picked: a, want: { customer: ref.answerCustomer, over90: ref.over90 } });

  // ---------- Time (30-minute case) ----------
  const timePts = timePoints(sub.elapsedSec, { fullSec: 25 * 60, zeroSec: 30 * 60, max: POINTS.time, earned: t1 + t2 + t3 + t4, earnable: 90 });

  // ---------- Robustness summary ----------
  let robustPassed = 0;
  const broken = new Set();
  const details = [];
  if (!robustSkipped) {
    hidden.forEach((h) => {
      const bad = [];
      for (const c of [...summaryCells(h.ref), ...reserveCells(h.ref)]) if (!matches(c, h.cells.sum[c.addr], c.expect)) bad.push(c.addr);
      bad.forEach((x) => broken.add(x));
      if (!bad.length) robustPassed++;
      else {
        const { m, d } = fromSerial(h.ds.asOf);
        const when = h.ds.asOf === ds.asOf ? `a longer ${MONTH_NAME[m - 1]} ${d} export` : `${MONTH_NAME[m - 1]} ${d}`;
        details.push(`Aged as of ${when}, ${bad.length} of your cells gave the wrong answer.`);
      }
    });
  }

  const feedback = diagnose(sub, ref, cells, robustSkipped);
  const total = Math.round((t1 + t2 + t3 + t4 + timePts) * 10) / 10;
  return {
    total,
    band: bandFor(total, robustSkipped || robustPassed < hidden.length),
    tasks: [
      { id: 1, name: 'Age the open items', pts: round1(t1), max: 20 },
      { id: 2, name: 'Aging summary', pts: round1(t2), max: 35 },
      { id: 3, name: "Fix Tom's reserve", pts: round1(t3), max: 25 },
      { id: 4, name: 'Explain it', pts: round1(t4), max: 10 },
      { id: 5, name: 'Time', pts: round1(timePts), max: 10 },
    ],
    robust: { skipped: robustSkipped, reason: sub.tampered || null, passed: robustPassed, total: hidden.length, broken: [...broken], details },
    cells,
    feedback,
    ref: { answerCustomer: ref.answerCustomer, over90: ref.over90, reserveTotal: ref.reserveTotal },
  };
}

const fmt = (x) => Math.round(x).toLocaleString('en-US');

function diagnose(sub, ref, cells, robustSkipped) {
  const { ds, visible } = sub;
  const S = visible.sum || {};
  const own = (addr) => num(S[addr]);
  const F = visible.F || [], G = visible.G || [], H = visible.H || [];
  const out = [];
  const add = (id, msg, weight) => out.push({ id, msg, weight });
  const cell = (addr) => cells.find((c) => c.addr === addr);
  const helperFormulas = [...F, ...G, ...H].map((c) => c?.f || '').join(' ').toUpperCase();

  // A1 trailing spaces in Terms
  const trailing = ds.rows.map((r, i) => (r.terms.endsWith(' ') ? i : -1)).filter((i) => i >= 0);
  const trailWrong = trailing.filter((i) => !helperOk('F', F[i], ref.helpers[i]));
  if (trailing.length && trailWrong.length >= Math.ceil(trailing.length / 2)) {
    add('A1', `${trailWrong.length} Terms values end in a space (e.g. row ${trailWrong[0] + 2}, "${ds.rows[trailWrong[0]].terms}"), so the lookup can't find them. Wrap the terms in TRIM.`, 10);
  }
  // A2 bucket boundaries off by one
  const step = { 30: 1, 60: 1, 90: 1, 31: -1, 61: -1, 91: -1 };
  const boundaryWrong = ref.helpers.map((h, i) => [h, i]).filter(([h, i]) => step[h.G] && helperOk('G', G[i], h) && String(H[i]?.v ?? '').toLowerCase() === (BUCKETS[BUCKETS.indexOf(h.H) + step[h.G]] || '').toLowerCase());
  if (boundaryWrong.length) {
    const [h, i] = boundaryWrong[0];
    add('A2', `Row ${i + 2} is ${h.G} days past due, so it belongs in "${h.H}", not "${H[i]?.v}". Check < versus <= at 30, 60 and 90.`, 9);
  }
  // A3 TODAY()
  if (helperFormulas.includes('TODAY(')) add('A3', `Your helpers use TODAY(). The aging is as of ${fmtDate(ds.asOf)} in B1, and has to follow B1 when it changes.`, 10);
  // A4 typed as-of date
  const gCell = cell('AR_Open!G');
  if (!helperFormulas.includes('TODAY(') && gCell && gCell.share === 1 && gCell.robust === false) add('A4', 'Days_Past_Due uses a typed date, so it breaks when B1 changes. Subtract from Aging_Summary!$B$1 instead.', 9);
  // A5 summary hard-wired while helpers are fine
  const hCell = cell('AR_Open!H');
  if (!robustSkipped && hCell?.robust && cells.some((c) => c.task === 2 && c.kind === 'grid' && c.why === 'breaks on hidden data')) {
    add('A5', 'Your summary gives the right numbers today but not on new data. Build each cell with SUMIFS on Customer and Bucket.', 8);
  }
  // A6 % Over 90 over the grand total
  if (CUSTOMERS.some((c) => { const r = ROW_OF[c]; const v = own(`H${r}`); return own(`F${r}`) > 0 && close(v, own(`F${r}`) / own('G12'), true) && !close(v, own(`F${r}`) / own(`G${r}`), true); })) {
    add('A6', "% Over 90 is each customer's Over 90 ÷ that customer's own total, not the grand total.", 7);
  }
  // A7 Over 90 still at the 61-90 rate
  if (/C20\b/.test((S.D21?.f || '').toUpperCase()) || (own('B21') > 0 && close(own('D21'), own('B21') * RATES[3]))) {
    add('A7', `Tom's Over 90 reserve (D21) multiplies by C20, the 61-90 rate (25%), not C21 (50%).`, 9);
  }
  // A8 typed reserve
  if (!hasFormula(S.D18)) add('A8', "D18 (1-30 days reserve) is a typed number. It's right today and wrong as soon as the data changes. Use =B18*C18.", 9);
  // A9 picked the decoy
  const a = sub.task4 || {};
  if (a.customer && a.customer === ds.roles.decoy) {
    add('A9', `${ds.roles.decoy} has the biggest balance, but almost none of it is over 90 days. ${ref.answerCustomer} has ${fmt(ref.aging.grid[ref.answerCustomer][4])} over 90.`, 7);
  }
  // A10 ranges stopping at the last row
  const lastRow = ds.rows.length + 1;
  const formulas = Object.values(S).map((c) => c?.f || '').join(' ');
  if (new RegExp(`\\$?[A-Z]\\$?${lastRow}\\b`).test(formulas) && cells.some((c) => c.task === 2 && c.why === 'breaks on hidden data')) {
    add('A10', `Your ranges stop at row ${lastRow}. Next month's list is longer. Use whole columns (e.g. AR_Open!E:E).`, 9);
  }
  // A11 other typed cells
  const typed = cells.filter((c) => (c.task === 2 || c.task === 3) && c.why === 'hard-coded' && c.addr !== 'D18').map((c) => c.addr);
  if (typed.length) add('A11', `${typed.slice(0, 3).join(', ')}${typed.length > 3 ? '…' : ''} ${typed.length === 1 ? 'is' : 'are'} typed in. ${typed.length === 1 ? 'It' : 'They'} won't update next month.`, 8);
  // A12 over-90 total
  if (a.over90 && !close(parseAmount(a.over90), ref.over90)) add('A12', `Total over 90 days is the Over 90 total in F12: ${fmt(ref.over90)}.`, 4);
  return out.sort((x, y) => y.weight - x.weight).slice(0, 5);
}

function fmtDate(serial) {
  const { y, m, d } = fromSerial(serial);
  return `${MONTH_NAME[m - 1]} ${d}, ${y}`;
}
