// Scorer for Case 2. Pure function: plain cell data in, score + feedback out.
// Spec: excel/mvp/CASE-2-SPEC.md §4-§5.
import { LINES, CAUSES } from './generate.js';
import { reference, bvaFrom, FLAG_PCT, FLAG_USD } from './reference.js';
import { toNumber, isTrue, hasFormula, num, close, round1, cellCredit, columnMultiplier, timePoints, bandFor } from '../../engine/credit.js';
import { MONTH_NAME } from '../../engine/data.js';

/**
 * @typedef {{ v: any, f: string }} Cell
 * @typedef {{ F: Cell[], G: Cell[], bva: Record<string, Cell> }} Extract   // bva: B4:F10, B14:F19, E20 by address
 * @typedef {{
 *   ds: object, visible: Extract, hidden: { ds: object, cells: Extract | null }[], tampered: false | string,
 *   task3: { doubleMonth: boolean, missingLine: boolean, decoyYtd: boolean, decoyQuarterly: boolean },
 *   task4: { line: string, cause: string, unmapped: string }, elapsedSec: number,
 * }} Submission
 */

export const ROW_OF = Object.fromEntries([...LINES.map((l, i) => [l, 4 + i]), ['Total', 10]]);
export const LEO_ROW = Object.fromEntries(LINES.map((l, i) => [l, 14 + i]));
const COLS = { B: 'actual', C: 'budget', D: 'var', E: 'pct', F: 'flag' };
export const POINTS = {
  task1: { F: 10, G: 10 },
  task2: { B: 10, C: 8, D: 4, E: 5, F: 4 }, // split over 6 lines
  task2Totals: 4, // B10, C10, D10, E10
  task3: { D: 12, E20: 8, boxes: 5 },
  task4: { line: 4, cause: 4, unmapped: 2 },
  time: 10,
};

const helperOk = (col, cell, expected) => (col === 'F'
  ? String(cell?.v ?? '').trim().toLowerCase() === String(expected).toLowerCase()
  : cell?.v != null && cell.v !== '' && isTrue(cell.v) === expected);
const flagRule = (d, e) => Math.abs(e) > FLAG_PCT && Math.abs(d) > FLAG_USD;
const parseAnswer = (s) => toNumber(String(s ?? '').replace(/[$\s]/g, ''));

/** Graded BvA cells for a reference: [{ addr, line, col, key, pts, expect, pct, bool }] */
function bvaCells(ref) {
  const out = [];
  for (const line of LINES) {
    for (const [col, key] of Object.entries(COLS)) {
      out.push({ addr: `${col}${ROW_OF[line]}`, line, col, key, pts: POINTS.task2[col] / LINES.length, expect: ref.bva[line][key], pct: col === 'E', bool: col === 'F' });
    }
  }
  for (const [col, key] of Object.entries(COLS)) {
    if (col === 'F') continue;
    out.push({ addr: `${col}10`, line: 'Total', col, key, pts: POINTS.task2Totals / 4, expect: ref.bva.Total[key], pct: col === 'E', bool: false });
  }
  return out;
}
// A blank cell never matches, even where the answer is FALSE.
const blank = (cell) => cell?.v == null || cell.v === '';
const cellMatches = (c, cell, expect) => !blank(cell) && (c.bool ? isTrue(cell.v) === expect : close(num(cell), expect, c.pct));

/** @param {Submission} sub */
export function score(sub) {
  const { ds, visible } = sub;
  const ref = reference(ds);
  const hidden = sub.hidden.map((h) => ({ ...h, ref: reference(h.ds) }));
  const robustSkipped = !!sub.tampered || hidden.length === 0 || hidden.some((h) => !h.cells);
  const cells = [];
  const V = visible.bva || {};

  // ---------- Task 1: helper columns ----------
  let t1 = 0;
  for (const col of ['F', 'G']) {
    const colCells = visible[col] || [];
    const n = ds.gl.length;
    let right = 0;
    for (let i = 0; i < n; i++) if (helperOk(col, colCells[i], ref.helpers[i][col])) right++;
    const share = right / n;
    const allFormula = colCells.length >= n && colCells.slice(0, n).every(hasFormula);
    let robustOk = true;
    if (!robustSkipped) {
      for (const h of hidden) {
        const hc = h.cells[col] || [];
        for (let i = 0; i < h.ds.gl.length; i++) if (!helperOk(col, hc[i], h.ref.helpers[i][col])) { robustOk = false; break; }
      }
    }
    const pts = POINTS.task1[col] * share * columnMultiplier(allFormula, robustSkipped ? null : robustOk);
    t1 += pts;
    cells.push({ task: 1, addr: `GL_Export!${col}`, pts, max: POINTS.task1[col], share, hardcoded: !allFormula, robust: robustSkipped ? null : robustOk });
  }

  // ---------- Task 2: BvA table ----------
  // Cascade = consistent with the candidate's own upstream cells.
  const candHelpers = ds.gl.map((_, i) => ({ F: visible.F?.[i]?.v, G: visible.G?.[i]?.v }));
  const fromOwnHelpers = bvaFrom(ds, candHelpers).rows;
  const own = (addr) => num(V[addr]);
  const ownTotal = (col) => LINES.reduce((s, l) => s + own(`${col}${ROW_OF[l]}`), 0);
  function cascadeOk(c) {
    const r = ROW_OF[c.line];
    const cell = V[c.addr];
    if (c.line === 'Total') {
      if (c.col === 'B' || c.col === 'C') return close(num(cell), ownTotal(c.col));
      if (c.col === 'D') return close(num(cell), own('B10') - own('C10'));
      return close(num(cell), own('D10') / own('C10'), true);
    }
    if (c.col === 'B') return close(num(cell), fromOwnHelpers[c.line].actual);
    if (c.col === 'C') return false;
    if (c.col === 'D') return close(num(cell), own(`B${r}`) - own(`C${r}`));
    if (c.col === 'E') return close(num(cell), own(`D${r}`) / own(`C${r}`), true);
    return isTrue(cell?.v) === flagRule(own(`D${r}`), own(`E${r}`));
  }
  let t2 = 0;
  for (const c of bvaCells(ref)) {
    const cell = V[c.addr];
    const valueOk = cellMatches(c, cell, c.expect);
    const formula = hasFormula(cell);
    const robust = robustSkipped ? null : hidden.every((h) => cellMatches(c, h.cells.bva[c.addr], c.line === 'Total' ? h.ref.bva.Total[c.key] : h.ref.bva[c.line][c.key]));
    const { credit, why } = cellCredit({ valueOk, formula, robust, cascadeOk: cascadeOk(c) });
    t2 += c.pts * credit;
    cells.push({ task: 2, addr: c.addr, pts: c.pts * credit, max: c.pts, why, got: c.bool ? cell?.v : num(cell), want: c.expect, formula: cell?.f || '', robust });
  }

  // ---------- Task 3: Leo's outlook ----------
  let t3 = 0;
  for (const line of LINES) {
    const addr = `D${LEO_ROW[line]}`;
    const cell = V[addr];
    const valueOk = close(num(cell), ref.remaining[line]);
    const robust = robustSkipped ? null : hidden.every((h) => close(num(h.cells.bva[addr]), h.ref.remaining[line]));
    const { credit, why } = cellCredit({ valueOk, formula: hasFormula(cell), robust });
    const max = POINTS.task3.D / LINES.length;
    t3 += max * credit;
    cells.push({ task: 3, addr, pts: max * credit, max, why, got: num(cell), want: ref.remaining[line], formula: cell?.f || '', robust });
  }
  {
    const cell = V.E20;
    const ownSum = LINES.reduce((s, l) => s + own(`E${LEO_ROW[l]}`), 0);
    const valueOk = close(num(cell), ref.leTotal);
    const robust = robustSkipped ? null : hidden.every((h) => close(num(h.cells.bva.E20), h.ref.leTotal));
    const { credit, why } = cellCredit({ valueOk, formula: hasFormula(cell), robust, cascadeOk: close(num(cell), ownSum) });
    t3 += POINTS.task3.E20 * credit;
    cells.push({ task: 3, addr: 'E20', pts: POINTS.task3.E20 * credit, max: POINTS.task3.E20, why, got: num(cell), want: ref.leTotal, formula: cell?.f || '', robust });
  }
  const b = sub.task3 || {};
  // Leaving a decoy unticked only counts once at least one box is ticked.
  const anyTicked = Object.values(b).some((x) => x === true);
  const boxScore = [b.doubleMonth === true, b.missingLine === true, anyTicked && !b.decoyYtd, anyTicked && !b.decoyQuarterly].filter(Boolean).length * (POINTS.task3.boxes / 4);
  t3 += boxScore;
  cells.push({ task: 3, addr: 'checkboxes', pts: boxScore, max: POINTS.task3.boxes });

  // ---------- Task 4: explain it ----------
  const a = sub.task4 || {};
  let t4 = 0;
  const ownUnfav = LINES.filter((l) => isTrue(V[`F${ROW_OF[l]}`]?.v) && own(`D${ROW_OF[l]}`) > 0).sort((x, y) => own(`D${ROW_OF[y]}`) - own(`D${ROW_OF[x]}`));
  if (a.line === ref.answerLine) t4 += POINTS.task4.line;
  else if (a.line && ownUnfav[0] === a.line) t4 += 2; // consistent with their own table
  if (a.cause === ref.cause) t4 += POINTS.task4.cause;
  const unmappedOk = close(parseAnswer(a.unmapped), ref.unmapped);
  if (unmappedOk) t4 += POINTS.task4.unmapped;
  cells.push({ task: 4, addr: 'answers', pts: t4, max: 10, picked: a, want: { line: ref.answerLine, cause: ref.cause, unmapped: ref.unmapped } });

  // ---------- Time (30-minute case) ----------
  const timePts = timePoints(sub.elapsedSec, { fullSec: 25 * 60, zeroSec: 30 * 60, max: POINTS.time, earned: t1 + t2 + t3 + t4, earnable: 90 });

  // ---------- Robustness summary ----------
  let robustPassed = 0;
  const broken = new Set();
  const details = [];
  if (!robustSkipped) {
    hidden.forEach((h) => {
      const bad = [];
      for (const c of bvaCells(h.ref)) if (!cellMatches(c, h.cells.bva[c.addr], c.expect)) bad.push(c.addr);
      for (const l of LINES) if (!close(num(h.cells.bva[`D${LEO_ROW[l]}`]), h.ref.remaining[l])) bad.push(`D${LEO_ROW[l]}`);
      if (!close(num(h.cells.bva.E20), h.ref.leTotal)) bad.push('E20');
      bad.forEach((x) => broken.add(x));
      if (!bad.length) robustPassed++;
      else if (h.ds.month !== ds.month) details.push(`On ${MONTH_NAME[h.ds.month - 1]}'s data, ${bad.length} of your cells gave the wrong answer.`);
      else details.push(`On a longer ${MONTH_NAME[h.ds.month - 1]} export, ${bad.length} of your cells gave the wrong answer.`);
    });
  }

  const feedback = diagnose(sub, ref, hidden, cells, robustSkipped);
  const total = Math.round((t1 + t2 + t3 + t4 + timePts) * 10) / 10;
  return {
    total,
    band: bandFor(total, robustSkipped || robustPassed < hidden.length),
    tasks: [
      { id: 1, name: 'Tag the export', pts: round1(t1), max: 20 },
      { id: 2, name: 'Budget vs actual', pts: round1(t2), max: 35 },
      { id: 3, name: "Fix Leo's outlook", pts: round1(t3), max: 25 },
      { id: 4, name: 'Explain it', pts: round1(t4), max: 10 },
      { id: 5, name: 'Time', pts: round1(timePts), max: 10 },
    ],
    robust: { skipped: robustSkipped, reason: sub.tampered || null, passed: robustPassed, total: hidden.length, broken: [...broken], details },
    cells,
    feedback,
    ref: { answerLine: ref.answerLine, cause: ref.cause, unmapped: ref.unmapped },
  };
}

const fmt = (x) => Math.round(x).toLocaleString('en-US');

function diagnose(sub, ref, hidden, cells, robustSkipped) {
  const { ds, visible } = sub;
  const V = visible.bva || {};
  const F = visible.F || [], G = visible.G || [];
  const out = [];
  const add = (id, msg, weight) => out.push({ id, msg, weight });
  const cell = (addr) => cells.find((c) => c.addr === addr);

  // E1 text accounts not converted
  const textRows = ds.gl.map((r, i) => (typeof r.account === 'string' && ref.helpers[i].F !== 'Unmapped' ? i : -1)).filter((i) => i >= 0);
  const textWrong = textRows.filter((i) => String(F[i]?.v ?? '').trim().toLowerCase() !== ref.helpers[i].F.toLowerCase());
  if (textRows.length && textWrong.length >= Math.ceil(textRows.length / 2)) {
    add('E1', `${textWrong.length} account numbers are stored as text (e.g. "${ds.gl[textWrong[0]].account}"), so the lookup can't find them. Convert with -- or VALUE first.`, 10);
  }
  // E2 credits dropped
  for (const line of LINES) {
    const neg = ds.gl.reduce((s, r, i) => s + (r.amount < 0 && ref.helpers[i].F === line && ref.helpers[i].G ? r.amount : 0), 0);
    if (neg < 0 && close(num(V[`B${ROW_OF[line]}`]), ref.bva[line].actual - neg)) {
      add('E2', `Your ${line} actual leaves out negative amounts. The accrual reversal and its invoice both count; they net to zero.`, 9);
      break;
    }
  }
  // E3 late postings counted
  if (ds.gl.some((r, i) => !ref.helpers[i].G && isTrue(G[i]?.v))) add('E3', 'Two rows are dated last month. In_Month should compare each date with the reporting month in B1.', 8);
  // E4 budget lookup fixed to one month
  if (!robustSkipped && LINES.some((l) => cell(`C${ROW_OF[l]}`)?.why === 'breaks on hidden data')) {
    add('E4', `Your budget lookup always reads ${MONTH_NAME[ds.month - 1]}. Look up the column whose header matches B1.`, 10);
  }
  // E5 In_Month uses a typed date
  const gCell = cell('GL_Export!G');
  if (gCell && gCell.share === 1 && gCell.robust === false) add('E5', 'In_Month uses a typed date, so it breaks when B1 changes. Compare against B1 instead.', 9);
  // E6 Var % divided by actual
  if (LINES.some((l) => { const r = ROW_OF[l]; const e = num(V[`E${r}`]), d = num(V[`D${r}`]), bb = num(V[`B${r}`]); return Math.abs(ref.bva[l].pct) > 0.02 && close(e, d / bb, true) && !close(e, d / num(V[`C${r}`]), true); })) {
    add('E6', 'Var % is Var $ ÷ Budget, not ÷ Actual.', 7);
  }
  // E7 favourable line not flagged / E8 small-$ line flagged
  const fav = ds.roles.favourable, small = ds.roles.small;
  if (close(num(V[`E${ROW_OF[fav]}`]), ref.bva[fav].pct, true) && !isTrue(V[`F${ROW_OF[fav]}`]?.v)) add('E7', `${fav} is under budget by more than 10% and $5,000. Underspends get flagged too: use ABS.`, 7);
  if (close(num(V[`E${ROW_OF[small]}`]), ref.bva[small].pct, true) && isTrue(V[`F${ROW_OF[small]}`]?.v)) add('E8', `${small} is over 10% but under $5,000, so it shouldn't be flagged. Use AND, not OR.`, 7);
  // E9 outlook still counts the reporting month
  if (LINES.some((l) => close(num(V[`D${LEO_ROW[l]}`]), ref.remaining[l] + ds.budget[l][ds.month - 1]))) {
    add('E9', `The outlook still adds ${MONTH_NAME[ds.month - 1]}'s budget on top of its actual. Remaining Budget should start the month after B1.`, 9);
  } else if (!robustSkipped && LINES.some((l) => cell(`D${LEO_ROW[l]}`)?.why === 'breaks on hidden data')) {
    add('E9', 'Remaining Budget is right for this month only. It has to follow B1, so a fixed range breaks next month.', 9);
  }
  // E10 total misses a row
  const ownSum5 = LINES.slice(0, 5).reduce((s, l) => s + num(V[`E${LEO_ROW[l]}`]), 0);
  if (close(num(V.E20), ownSum5)) add('E10', 'Total Latest Estimate still leaves out Rent (row 19).', 8);
  // E11 unmapped
  const a = sub.task4 || {};
  if (!close(parseAnswer(a.unmapped), ref.unmapped)) add('E11', `Account ${ds.unmapped.account} isn't in the chart of accounts. Priya needs to know how much is sitting in Unmapped this month.`, 5);
  // E12 typed cells
  const typed = cells.filter((c) => (c.task === 2 || c.task === 3) && c.why === 'hard-coded').map((c) => c.addr);
  if (typed.length) add('E12', `${typed.slice(0, 3).join(', ')}${typed.length > 3 ? '…' : ''} ${typed.length === 1 ? 'is' : 'are'} typed in. ${typed.length === 1 ? 'It' : 'They'} won't update next month.`, 9);
  // E13 ranges stopping at the last row
  const lastRow = ds.gl.length + 1;
  const formulas = Object.values(V).map((c) => c?.f || '').join(' ');
  if (new RegExp(`\\$?[A-Z]\\$?${lastRow}\\b`).test(formulas) && cells.some((c) => c.task === 2 && c.why === 'breaks on hidden data')) {
    add('E13', `Your ranges stop at row ${lastRow}. Next month's export is longer. Use whole columns (e.g. GL_Export!E:E).`, 9);
  }
  // E15 evidence for the cause
  if (a.cause && a.cause !== ref.cause && ref.answerLine === ds.roles.answer) {
    const ev = ds.evidence;
    const msg = ds.cause === 'volume'
      ? `The ${ds.roles.answer} overspend is spread over ${ev.rows} ordinary invoices with no single big one: more spend, not a one-off.`
      : ds.cause === 'oneoff'
        ? `The ${ds.roles.answer} overspend is mostly one row: "${ev.desc}" (${fmt(ev.amount)}). That's a one-off.`
        : `The ${ds.roles.answer} overspend is mostly "${ev.desc}" (${fmt(ev.amount)}), and there's no reversal of last month's accrual for it. That's a double count.`;
    add('E15', msg, 6);
  }
  return out.sort((x, y) => y.weight - x.weight).slice(0, 5);
}

export { CAUSES };
