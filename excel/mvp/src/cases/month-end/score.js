// Scorer for Case 1. Pure function: plain cell data in, score + feedback out.
// Spec: excel/mvp/CASE-SPEC.md §4-§6.
import { REGIONS, OPEX_LINES } from './generate.js';
import { reference, pnlFrom } from './reference.js';
import { toNumber, isTrue, hasFormula, num, close, round1, cellCredit, columnMultiplier, timePoints, bandFor } from '../../engine/credit.js';

/**
 * A "cell" is { v, f } where f is the formula text ('' when typed in).
 * @typedef {{ v: any, f: string }} Cell
 * @typedef {{
 *   G: Cell[], H: Cell[], I: Cell[],              // Raw_Export helper columns, one per data row
 *   pnl: Record<string, Cell>,                     // PnL_Summary cells by A1 address: B2..G6, B13, B14
 * }} Extract
 * @typedef {{
 *   ds: object,                                    // visible dataset (generateCase)
 *   visible: Extract,
 *   hidden: { ds: object, cells: Extract | null }[], // cells null = could not run
 *   tampered: false | string,                      // message when inputs were edited
 *   task3: { freight: boolean, typed: boolean, decoyRent: boolean, decoySalaries: boolean },
 *   task4: { region: string, driver: string },
 *   elapsedSec: number,
 *   note?: string,
 * }} Submission
 */

const PNL_COLS = { B: 'rev', C: 'cogs', D: 'gp', E: 'gm', F: 'budget', G: 'var' };
const PCT_COLS = new Set(['E', 'G']);
const ROW_OF = { North: 2, South: 3, East: 4, West: 5, Total: 6 };

// Points per spec §4
const POINTS = {
  task1: { G: 8, H: 7, I: 10 },
  task2: { B: 10, C: 6, D: 4, E: 4, F: 3, G: 4 }, // rows 2-5, split evenly per region
  task2Totals: 4, // row 6, split over B6:G6
  task3: { B13: 8, B14: 8, boxes: 4 },
  task4: { region: 5, driver: 5 },
  time: 10,
};


function pnlCellsFor(refPnl) {
  const cells = [];
  for (const [reg, row] of Object.entries(ROW_OF)) {
    for (const [col, key] of Object.entries(PNL_COLS)) {
      const pts = reg === 'Total' ? POINTS.task2Totals / 6 : POINTS.task2[col] / 4;
      cells.push({ addr: `${col}${row}`, region: reg, col, key, pts, expect: refPnl[reg][key], pct: PCT_COLS.has(col) });
    }
  }
  return cells;
}

function helperValue(col, cell) {
  if (col === 'I') return isTrue(cell?.v);
  return cell?.v == null ? '' : String(cell.v);
}
function helperMatches(col, cell, expected) {
  if (col === 'G') return String(cell?.v ?? '').toLowerCase() === String(expected).toLowerCase(); // spec: case-insensitive
  if (col === 'H') return String(cell?.v ?? '') === String(expected);
  if (cell?.v == null || cell.v === '') return false; // blank never matches, even a FALSE answer
  return isTrue(cell.v) === expected;
}

/** @param {Submission} sub */
export function score(sub) {
  const { ds, visible } = sub;
  const ref = reference(ds);
  const hidden = sub.hidden.map((h) => ({ ...h, ref: reference(h.ds) }));
  const robustSkipped = !!sub.tampered || hidden.length === 0 || hidden.some((h) => !h.cells);
  const cells = []; // per graded item, for the report
  const feedback = [];

  // ---------- Task 1: helper columns ----------
  let t1 = 0;
  for (const col of ['G', 'H', 'I']) {
    const colCells = visible[col] || [];
    const n = ds.raw.length;
    let right = 0;
    for (let i = 0; i < n; i++) if (helperMatches(col, colCells[i], ref.helpers[i][col])) right++;
    const share = right / n;
    const allFormula = colCells.length >= n && colCells.slice(0, n).every(hasFormula);
    let robustOk = true;
    if (!robustSkipped) {
      for (const h of hidden) {
        const hc = h.cells[col] || [];
        for (let i = 0; i < h.ds.raw.length; i++) if (!helperMatches(col, hc[i], h.ref.helpers[i][col])) { robustOk = false; break; }
      }
    }
    const mult = columnMultiplier(allFormula, robustSkipped ? null : robustOk);
    const pts = POINTS.task1[col] * share * mult;
    t1 += pts;
    cells.push({ task: 1, addr: `Raw_Export!${col}`, pts, max: POINTS.task1[col], share, hardcoded: !allFormula, robust: robustSkipped ? null : robustOk });
  }

  // ---------- Task 2: regional P&L ----------
  const candHelpers = ds.raw.map((_, i) => ({ G: helperValue('G', visible.G?.[i]), H: helperValue('H', visible.H?.[i]), I: helperValue('I', visible.I?.[i]) }));
  const cascade = pnlFrom(ds, candHelpers);
  let t2 = 0;
  for (const c of pnlCellsFor(ref.pnl)) {
    const cell = visible.pnl[c.addr];
    const v = num(cell);
    const formula = hasFormula(cell);
    const valueOk = close(v, c.expect, c.pct);
    const robust = robustSkipped ? null : hidden.every((h) => close(num(h.cells.pnl[c.addr]), h.ref.pnl[c.region][c.key], c.pct));
    const { credit, why } = cellCredit({ valueOk, formula, robust, cascadeOk: close(v, cascade[c.region][c.key], c.pct) });
    t2 += c.pts * credit;
    cells.push({ task: 2, addr: c.addr, pts: c.pts * credit, max: c.pts, why, got: v, want: c.expect, formula: cell?.f || '' , robust });
  }

  // ---------- Task 3: Sam's section ----------
  let t3 = 0;
  const opexTotal = ref.totalOpex;
  {
    const cell = visible.pnl.B13;
    const valueOk = close(num(cell), opexTotal);
    const robust = robustSkipped ? null : hidden.every((h) => close(num(h.cells.pnl.B13), h.ref.totalOpex));
    const credit = valueOk && hasFormula(cell) ? (robust === false ? 0.6 : robust === null ? 0.6 : 1) : valueOk ? 0.25 : 0;
    t3 += POINTS.task3.B13 * credit;
    cells.push({ task: 3, addr: 'B13', pts: POINTS.task3.B13 * credit, max: POINTS.task3.B13, got: num(cell), want: opexTotal, formula: cell?.f || '', robust });
  }
  {
    const cell = visible.pnl.B14;
    const valueOk = close(num(cell), ref.op);
    const formula = hasFormula(cell);
    const robust = robustSkipped ? null : hidden.every((h) => close(num(h.cells.pnl.B14), h.ref.op));
    let credit = 0;
    if (valueOk && formula) credit = robust === true ? 1 : 0.6;
    else if (valueOk) credit = 0.25;
    else if (formula && close(num(cell), num(visible.pnl.D6) - num(visible.pnl.B13))) credit = 0.6; // cascade
    t3 += POINTS.task3.B14 * credit;
    cells.push({ task: 3, addr: 'B14', pts: POINTS.task3.B14 * credit, max: POINTS.task3.B14, got: num(cell), want: ref.op, formula: cell?.f || '', robust });
  }
  const boxes = sub.task3 || {};
  // Leaving a decoy unticked only counts once at least one box is ticked.
  const anyTicked = Object.values(boxes).some((x) => x === true);
  const boxScore = [boxes.freight === true, boxes.typed === true, anyTicked && !boxes.decoyRent, anyTicked && !boxes.decoySalaries].filter(Boolean).length;
  t3 += boxScore; // 1 pt each
  cells.push({ task: 3, addr: 'checkboxes', pts: boxScore, max: POINTS.task3.boxes });

  // ---------- Task 4: takeaway ----------
  let t4 = 0;
  const pick = sub.task4 || {};
  const candVar = Object.fromEntries(REGIONS.map((r) => [r, num(visible.pnl[`G${ROW_OF[r]}`])]));
  const candMiss = REGIONS.filter((r) => candVar[r] < -0.1);
  if (pick.region === ref.missRegion) t4 += POINTS.task4.region;
  else if (pick.region && candMiss.length === 1 && candMiss[0] === pick.region) t4 += 2; // consistent with own table
  if (pick.driver === ref.driver) t4 += POINTS.task4.driver;
  cells.push({ task: 4, addr: 'takeaway', pts: t4, max: 10, picked: pick, want: { region: ref.missRegion, driver: ref.driver } });

  // ---------- Time ----------
  // Speed only counts for work done: a blank submission at 0:01 earns no time points.
  const timePts = timePoints(sub.elapsedSec, { fullSec: 1200, zeroSec: 1500, max: POINTS.time, earned: t1 + t2 + t3 + t4, earnable: 90 });

  // ---------- Robustness summary ----------
  let robustPassed = 0;
  const broken = new Set();
  if (!robustSkipped) {
    hidden.forEach((h) => {
      let ok = true;
      for (const c of pnlCellsFor(h.ref.pnl)) if (!close(num(h.cells.pnl[c.addr]), c.expect, c.pct)) { ok = false; broken.add(c.addr); }
      if (!close(num(h.cells.pnl.B13), h.ref.totalOpex)) { ok = false; broken.add('B13'); }
      if (!close(num(h.cells.pnl.B14), h.ref.op)) { ok = false; broken.add('B14'); }
      if (ok) robustPassed++;
    });
  }

  // ---------- Feedback rules (spec §5.3) ----------
  feedback.push(...diagnose(sub, ref, cells));

  const total = Math.round((t1 + t2 + t3 + t4 + timePts) * 10) / 10;
  // A workbook that breaks on next month's data (or skipped the check by editing inputs) is not test-ready.
  const band = bandFor(total, robustSkipped || robustPassed < hidden.length);
  return {
    total,
    band,
    tasks: [
      { id: 1, name: 'Clean the export', pts: round1(t1), max: 25 },
      { id: 2, name: 'Regional P&L', pts: round1(t2), max: 35 },
      { id: 3, name: "Fix Sam's section", pts: round1(t3), max: 20 },
      { id: 4, name: 'Takeaway', pts: round1(t4), max: 10 },
      { id: 5, name: 'Time', pts: round1(timePts), max: 10 },
    ],
    robust: { skipped: robustSkipped, reason: sub.tampered || null, passed: robustPassed, total: hidden.length, broken: [...broken] },
    cells,
    feedback,
    ref: { missRegion: ref.missRegion, driver: ref.driver },
  };
}


function diagnose(sub, ref, cells) {
  const { ds, visible } = sub;
  const out = [];
  const add = (id, msg, weight) => out.push({ id, msg, weight });

  // D1 untrimmed regions
  const G = visible.G || [];
  if (ds.raw.some((r, i) => r.region !== r.region.trim() && String(G[i]?.v ?? '') !== String(G[i]?.v ?? '').trim())
      || (ds.raw.some((r) => r.region !== r.region.trim()) && G.length && !G.some((c) => /TRIM|CLEAN/i.test(c?.f || '')))) {
    add('D1', 'Some region names have extra spaces. TRIM them before summing.', 9);
  }
  // D2 text revenue skipped
  const textRows = ref.textRevenueRows;
  if (textRows.length) {
    const textByRegion = {};
    textRows.forEach((i) => { const reg = ref.helpers[i].G; textByRegion[reg] = (textByRegion[reg] || 0) + toNumber(ds.raw[i].revenue); });
    const skipped = Object.entries(textByRegion).some(([reg, amt]) => close(num(visible.pnl[`B${ROW_OF[reg]}`]), ref.pnl[reg].rev - amt));
    if (skipped) add('D2', `${textRows.length} revenue values are stored as text (e.g. "${ds.raw[textRows[0]].revenue}"), so SUMIFS skipped them.`, 10);
  }
  // D3 June included / D4 duplicate twice
  const I = visible.I || [];
  if (ds.raw.some((r, i) => !ref.helpers[i].I && isTrue(I[i]?.v) && ds.raw.findIndex((x) => x.invoice === r.invoice) === i)) {
    add('D3', 'June invoices are Q2. Exclude them by date.', 8);
  }
  const dupInv = ds.raw.find((r, i) => ds.raw.findIndex((x) => x.invoice === r.invoice) !== i)?.invoice;
  if (dupInv) {
    const idx = ds.raw.map((r, i) => (r.invoice === dupInv ? i : -1)).filter((i) => i >= 0);
    if (idx.every((i) => isTrue(I[i]?.v))) add('D4', `${dupInv} is in the export twice and both copies are included.`, 8);
  }
  // D5 approximate VLOOKUP
  const H = visible.H || [];
  if (H.some((c) => /VLOOKUP\(([^()]|\([^()]*\))*\)/i.test(c?.f || '') && !/,\s*(FALSE|0)\s*\)/i.test(c.f))) {
    add('D5', 'VLOOKUP without FALSE does an approximate match. Use exact match.', 7);
  }
  // D6 hard-coded cells
  const typed = cells.filter((c) => c.task >= 2 && c.why === 'hard-coded').map((c) => c.addr);
  const b14typed = visible.pnl.B14 && !hasFormula(visible.pnl.B14);
  if (typed.length) add('D6', `${typed.slice(0, 3).join(', ')}${typed.length > 3 ? '…' : ''} ${typed.length === 1 ? 'is' : 'are'} typed in. ${typed.length === 1 ? 'It' : 'They'} won't update next month.`, 9);
  // D7 average of margins
  const e6 = visible.pnl.E6;
  const avgGm = REGIONS.reduce((s, r) => s + num(visible.pnl[`E${ROW_OF[r]}`]), 0) / 4;
  if (/AVERAGE/i.test(e6?.f || '') || (!close(num(e6), ref.pnl.Total.gm, true) && close(num(e6), avgGm, true))) {
    add('D7', 'Total margin should be total gross profit ÷ total revenue, not an average of percentages.', 6);
  }
  // D8 freight still double counted
  if (close(num(visible.pnl.B13), ref.totalOpex + ds.opex.Freight)) add('D8', 'Freight is still counted twice in Total Opex.', 8);
  // D9 operating profit typed
  if (b14typed) add('D9', 'Operating Profit is still a typed number.', 8);
  // D10 variance sign flipped
  if (REGIONS.some((r) => close(num(visible.pnl[`G${ROW_OF[r]}`]), -ref.pnl[r].var, true) && Math.abs(ref.pnl[r].var) > 0.001)) {
    add('D10', 'Variance is (Actual − Budget) ÷ Budget. Your sign is reversed.', 6);
  }
  // D11 fixed ranges that stop at the last row (breaks on longer exports)
  const lastRow = ds.raw.length + 1;
  const pnlFormulas = Object.values(visible.pnl).map((c) => c?.f || '').join(' ');
  if (new RegExp(`\\$?[A-Z]\\$?${lastRow}\\b`).test(pnlFormulas) && cells.some((c) => c.task === 2 && c.why === 'breaks on hidden data')) {
    add('D11', `Your ranges stop at row ${lastRow}. Next month's export is longer. Use whole columns (e.g. Raw_Export!E:E).`, 9);
  }
  return out.sort((a, b) => b.weight - a.weight).slice(0, 5);
}

export { OPEX_LINES };
