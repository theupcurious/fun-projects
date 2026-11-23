// Case 2 Univer glue: build the workbook, read the candidate's cells, describe the hidden re-run.
// Loaded lazily with Univer. Scoring is pure (score.js). Spec: CASE-2-SPEC.md §3, §5.
import { LINES, COA, YEAR, generateCase2 } from './generate.js';
import { s, n, rangeCells } from '../../engine/sheet.js';
import { toSerial } from '../../engine/data.js';
export { score } from './score.js';

export const SHEETS = { gl: 'GL_Export', coa: 'Chart_of_Accounts', budget: 'Budget', prior: 'Prior_YTD', bva: 'BvA_Summary' };
// Hidden sets: a different month, mid-year, and a longer export for the visible month.
export const HIDDEN_PLAN = [{ month: 11, rows: 50 }, { month: 6, rows: 55 }, { month: 10, rows: 90 }];
export const HIDDEN_COUNT = HIDDEN_PLAN.length;
const GL_HEADERS = ['Posting_Date', 'Cost_Center', 'Account', 'Description', 'Amount', 'Line', 'In_Month'];

const glRow = (r) => ({
  0: n(r.date, { s: 'date' }),
  1: s(r.cc),
  2: typeof r.account === 'string' ? s(r.account) : n(r.account),
  3: s(r.desc),
  4: n(r.amount, { s: 'money' }),
});
const monthHeaders = () => Array.from({ length: 12 }, (_, i) => toSerial(YEAR, i + 1, 1));

export function buildWorkbookData(ds, id) {
  const gl = { 0: Object.fromEntries(GL_HEADERS.map((h, i) => [i, s(h, { s: i >= 5 ? 'helperHead' : 'head' })])) };
  ds.gl.forEach((r, i) => { gl[i + 1] = glRow(r); });

  const coa = { 0: { 0: s('Account', { s: 'head' }), 1: s('Account_Name', { s: 'head' }), 2: s('Line', { s: 'head' }) } };
  COA.forEach(([a, name, line], i) => { coa[i + 1] = { 0: n(a), 1: s(name), 2: s(line) }; });

  const budget = { 0: { 0: s('Line', { s: 'head' }), ...Object.fromEntries(monthHeaders().map((d, i) => [i + 1, n(d, { s: 'monHead' })])) } };
  LINES.forEach((l, i) => { budget[i + 1] = { 0: s(l), ...Object.fromEntries(ds.budget[l].map((v, m) => [m + 1, n(v, { s: 'money' })])) }; });

  const prior = { 0: { 0: s('Line', { s: 'head' }), 1: s('Prior_YTD_Actual', { s: 'head' }) } };
  LINES.forEach((l, i) => { prior[i + 1] = { 0: s(l), 1: n(ds.priorYtd[l], { s: 'money' }) }; });

  const bva = {};
  bva[0] = { 0: s('Reporting month', { s: 'head' }), 1: n(ds.monthSerial, { s: 'input' }), 2: s('← change this and everything should follow', { s: 'note' }) };
  bva[2] = Object.fromEntries(['Line', 'Actual', 'Budget', 'Var $', 'Var %', 'Flag'].map((h, i) => [i, s(h, { s: 'head' })]));
  LINES.forEach((l, i) => { bva[3 + i] = { 0: s(l) }; });
  bva[9] = { 0: s('Total', { s: 'head' }) };
  bva[11] = { 0: s('Full-year outlook (Leo)', { s: 'head' }) };
  bva[12] = Object.fromEntries(['Line', 'Prior YTD', 'Month Actual', 'Remaining Budget', 'Latest Estimate', 'FY Budget'].map((h, i) => [i, s(h, { s: 'head' })]));
  LINES.forEach((l, i) => {
    const r = 14 + i, b = 2 + i;
    bva[13 + i] = {
      0: s(l),
      1: { f: `=XLOOKUP($A${r},Prior_YTD!$A:$A,Prior_YTD!$B:$B)`, s: 'money' },
      2: { f: `=B${4 + i}`, s: 'money' },
      3: { f: `=SUM(Budget!K${b}:M${b})`, s: 'money' }, // planted error A: Oct-Dec, fixed
      4: { f: `=B${r}+C${r}+D${r}`, s: 'money' },
      5: { f: `=SUM(Budget!B${b}:M${b})`, s: 'money' },
    };
  });
  bva[19] = {
    0: s('Total', { s: 'head' }),
    1: { f: '=SUM(B14:B19)', s: 'money' },
    2: { f: '=SUM(C14:C19)', s: 'money' },
    3: { f: '=SUM(D14:D19)', s: 'money' },
    4: { f: '=SUM(E14:E18)', s: 'money' }, // planted error B: misses Rent
    5: { f: '=SUM(F14:F19)', s: 'money' },
  };

  const sheet = (sid, name, cellData, rowCount, colW, freezeRows = 1) => ({
    id: sid, name, cellData, rowCount, columnCount: 14,
    defaultColumnWidth: 96,
    columnData: Object.fromEntries((colW || []).map((w, i) => [i, { w }])),
    freeze: { xSplit: 0, ySplit: freezeRows, startRow: freezeRows, startColumn: 0 },
  });
  return {
    id,
    name: 'October BvA',
    appVersion: '1.4.0',
    locale: 'enUS',
    sheetOrder: ['gl', 'coa', 'budget', 'prior', 'bva'],
    styles: {
      head: { bl: 1, bg: { rgb: '#EEF2EF' } },
      helperHead: { bl: 1, bg: { rgb: '#FFF4D6' } },
      input: { bl: 1, bg: { rgb: '#FFF4D6' }, n: { pattern: 'mmm-yy' } },
      note: { it: 1, cl: { rgb: '#6F7A74' } },
      date: { n: { pattern: 'yyyy-mm-dd' } },
      monHead: { bl: 1, bg: { rgb: '#EEF2EF' }, n: { pattern: 'mmm-yy' } },
      money: { n: { pattern: '#,##0' } },
    },
    sheets: {
      gl: sheet('gl', SHEETS.gl, gl, Math.max(140, ds.gl.length + 40), [96, 84, 72, 300, 84, 104, 84]),
      coa: sheet('coa', SHEETS.coa, coa, 40, [80, 150, 100]),
      budget: sheet('budget', SHEETS.budget, budget, 30, [100, ...Array(12).fill(72)]),
      prior: sheet('prior', SHEETS.prior, prior, 30, [100, 140]),
      bva: sheet('bva', SHEETS.bva, bva, 60, [190, 104, 104, 120, 110, 96], 0),
    },
  };
}

const BVA_ADDRS = [];
for (let r = 4; r <= 10; r++) for (const c of 'BCDEF') BVA_ADDRS.push(`${c}${r}`);
for (let r = 14; r <= 19; r++) for (const c of 'BCDEF') BVA_ADDRS.push(`${c}${r}`);
BVA_ADDRS.push('E20', 'B1');

export function extract(wb, ds) {
  const gl = wb.getSheetByName(SHEETS.gl);
  const helpers = rangeCells(gl, `F2:G${ds.gl.length + 1}`);
  const grid = rangeCells(wb.getSheetByName(SHEETS.bva), 'A1:F20');
  const bva = {};
  for (const a of BVA_ADDRS) {
    const col = a.charCodeAt(0) - 65, row = Number(a.slice(1)) - 1;
    bva[a] = grid[row][col];
  }
  return { F: helpers.map((r) => r[0]), G: helpers.map((r) => r[1]), bva };
}

export function tamperCheck(wb, ds) {
  const gl = wb.getSheetByName(SHEETS.gl);
  const vals = gl.getRange(`A1:G${ds.gl.length + 3}`).getRawValues();
  if (vals[0][5] !== 'Line' || vals[0][6] !== 'In_Month') return 'Your helper columns moved (columns were inserted or deleted). The hidden-data check needs them in F–G.';
  for (let i = 0; i < ds.gl.length; i++) {
    const r = ds.gl[i], v = vals[i + 1];
    const acctSame = typeof r.account === 'string' ? v[2] === r.account : Number(v[2]) === r.account && typeof v[2] === 'number';
    const same = Number(v[0]) === r.date && v[1] === r.cc && acctSame && v[3] === r.desc && Number(v[4]) === r.amount;
    if (!same) return `You edited, deleted or sorted rows in GL_Export (first change at row ${i + 2}). Next month's export won't have those edits.`;
  }
  if (vals[ds.gl.length + 1]?.[0]) return 'You added rows to GL_Export. Keep the export as it came.';
  const b1 = wb.getSheetByName(SHEETS.bva).getRange('B1').getRawValue();
  if (Number(b1) !== ds.monthSerial) return 'B1 was left on a different month. Set it back to the reporting month before you submit.';
  const budget = wb.getSheetByName(SHEETS.budget).getRange('B2:M7').getRawValues();
  if (LINES.some((l, i) => ds.budget[l].some((x, m) => Number(budget[i][m]) !== x))) return 'You changed numbers in the Budget tab. Fix the formulas, not the inputs.';
  const prior = wb.getSheetByName(SHEETS.prior).getRange('B2:B7').getRawValues();
  if (LINES.some((l, i) => Number(prior[i][0]) !== ds.priorYtd[l])) return 'You changed the Prior_YTD inputs. Fix the formulas, not the inputs.';
  const coa = wb.getSheetByName(SHEETS.coa).getRange('A2:C13').getRawValues();
  if (COA.some(([a, , line], i) => Number(coa[i][0]) !== a || coa[i][2] !== line)) return 'You changed the chart of accounts. Map unknown accounts with formulas instead.';
  return false;
}

export const hiddenDatasets = (seeds) => seeds.map((seed, i) => generateCase2(seed, HIDDEN_PLAN[i % HIDDEN_PLAN.length]));

export const hidden = {
  sheet: SHEETS.gl,
  firstHelper: 5,
  lastCol: 13,
  rows: (ds) => ds.gl,
  rowCells: glRow,
  writeInputs(sheetNamed, ds) {
    const bud = sheetNamed(SHEETS.budget).cellData;
    LINES.forEach((l, i) => { for (let m = 0; m < 12; m++) bud[i + 1][m + 1] = n(ds.budget[l][m], { s: 'money' }); });
    const prior = sheetNamed(SHEETS.prior).cellData;
    LINES.forEach((l, i) => { prior[i + 1][1] = n(ds.priorYtd[l], { s: 'money' }); });
    const bva = sheetNamed(SHEETS.bva).cellData;
    bva[0] = bva[0] || {};
    bva[0][1] = n(ds.monthSerial, { s: 'input' });
  },
  ready(hwb) {
    const v = hwb.getSheetByName(SHEETS.bva).getRange('D14').getRawValue();
    return v !== null && v !== '' && Number.isFinite(Number(v));
  },
};

export function editTask(sheet, row) {
  if (sheet === SHEETS.gl) return 1;
  if (sheet === SHEETS.bva) return row <= 10 ? 2 : 3;
  return null;
}
