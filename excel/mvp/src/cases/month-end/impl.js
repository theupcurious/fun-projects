// Case 1 Univer glue: build the workbook, read the candidate's cells, describe the hidden re-run.
// Loaded lazily with Univer. Scoring is pure (score.js).
import { REGIONS, OPEX_LINES, generateCase } from './generate.js';
import { s, n, rangeCells } from '../../engine/sheet.js';
export { score } from './score.js';

export const SHEETS = { raw: 'Raw_Export', products: 'Products', budget: 'Budget', pnl: 'PnL_Summary' };
export const HIDDEN_ROWS = [32, 48, 36]; // clean invoices per hidden set; +3 planted rows each
export const HIDDEN_COUNT = HIDDEN_ROWS.length;
const RAW_HEADERS = ['Invoice_ID', 'Invoice_Date', 'Region', 'Product_Code', 'Revenue', 'COGS', 'Region_Clean', 'Category', 'Include'];
const PNL_ADDRS = [];
for (let r = 2; r <= 6; r++) for (const c of 'BCDEFG') PNL_ADDRS.push(`${c}${r}`);
PNL_ADDRS.push('B13', 'B14');

const rawRow = (r) => ({
  0: s(r.invoice),
  1: n(r.date, { s: 'date' }),
  2: s(r.region),
  3: s(r.code),
  4: typeof r.revenue === 'string' ? s(r.revenue) : n(r.revenue, { s: 'money' }),
  5: n(r.cogs, { s: 'money' }),
});

/** IWorkbookData for a dataset. `id` must be unique per live unit. */
export function buildWorkbookData(ds, id) {
  const raw = { 0: Object.fromEntries(RAW_HEADERS.map((h, i) => [i, s(h, { s: i >= 6 ? 'helperHead' : 'head' })])) };
  ds.raw.forEach((r, i) => { raw[i + 1] = rawRow(r); });

  const products = { 0: { 0: s('Product_Code', { s: 'head' }), 1: s('Category', { s: 'head' }) } };
  ds.products.forEach(([c, cat], i) => { products[i + 1] = { 0: s(c), 1: s(cat) }; });

  const budget = { 0: { 0: s('Region', { s: 'head' }), 1: s('Q3_Revenue_Budget', { s: 'head' }) } };
  REGIONS.forEach((r, i) => { budget[i + 1] = { 0: s(r), 1: n(ds.budget[r], { s: 'money' }) }; });

  const heads = ['Region', 'Revenue', 'COGS', 'Gross Profit', 'GM %', 'Budget', 'Var % vs Budget'];
  const pnl = { 0: Object.fromEntries(heads.map((h, i) => [i, s(h, { s: 'head' })])) };
  [...REGIONS, 'Total'].forEach((r, i) => { pnl[i + 1] = { 0: s(r, { s: r === 'Total' ? 'head' : undefined }) }; });
  pnl[7] = { 0: s('Operating expenses (Sam)', { s: 'head' }) };
  OPEX_LINES.forEach((k, i) => { pnl[8 + i] = { 0: s(k), 1: n(ds.opex[k], { s: 'money' }) }; });
  pnl[12] = { 0: s('Total Opex', { s: 'head' }), 1: { f: '=SUM(B9:B12)+B12', s: 'money' } }; // planted error A
  pnl[13] = { 0: s('Operating Profit', { s: 'head' }), 1: n(ds.staleOP, { s: 'money' }) }; // planted error B

  const sheet = (sid, name, cellData, rowCount, colW) => ({
    id: sid, name, cellData, rowCount, columnCount: 14,
    defaultColumnWidth: 96,
    columnData: Object.fromEntries((colW || []).map((w, i) => [i, { w }])),
    freeze: { xSplit: 0, ySplit: 1, startRow: 1, startColumn: 0 },
  });
  return {
    id,
    name: 'Q3 board pack',
    appVersion: '1.4.0',
    locale: 'enUS',
    sheetOrder: ['raw', 'products', 'budget', 'pnl'],
    styles: {
      head: { bl: 1, bg: { rgb: '#EEF2EF' } },
      helperHead: { bl: 1, bg: { rgb: '#FFF4D6' } },
      date: { n: { pattern: 'yyyy-mm-dd' } },
      money: { n: { pattern: '#,##0' } },
    },
    sheets: {
      raw: sheet('raw', SHEETS.raw, raw, Math.max(120, ds.raw.length + 40), [92, 96, 96, 100, 84, 84, 112, 96, 80]),
      products: sheet('products', SHEETS.products, products, 40, [110, 110]),
      budget: sheet('budget', SHEETS.budget, budget, 40, [90, 140]),
      pnl: sheet('pnl', SHEETS.pnl, pnl, 60, [170, 96, 96, 104, 80, 96, 120]),
    },
  };
}

/** Read helper columns G-I and the P&L cells from a workbook facade. */
export function extract(wb, ds) {
  const raw = wb.getSheetByName(SHEETS.raw);
  const helpers = rangeCells(raw, `G2:I${ds.raw.length + 1}`);
  const pnlWs = wb.getSheetByName(SHEETS.pnl);
  const pnl = {};
  for (const a of PNL_ADDRS) pnl[a] = rangeCells(pnlWs, a)[0][0];
  return { G: helpers.map((r) => r[0]), H: helpers.map((r) => r[1]), I: helpers.map((r) => r[2]), pnl };
}

/** Did the candidate edit/delete/sort inputs? Returns false or a message. */
export function tamperCheck(wb, ds) {
  const raw = wb.getSheetByName(SHEETS.raw);
  const vals = raw.getRange(`A1:I${ds.raw.length + 3}`).getRawValues();
  const heads = vals[0];
  if (heads[6] !== 'Region_Clean' || heads[7] !== 'Category' || heads[8] !== 'Include') {
    return 'Your helper columns moved (columns were inserted or deleted). The hidden-data check needs them in G–I.';
  }
  for (let i = 0; i < ds.raw.length; i++) {
    const r = ds.raw[i], v = vals[i + 1];
    const same = v[0] === r.invoice && Number(v[1]) === r.date && v[2] === r.region && v[3] === r.code
      && String(v[4]) === String(r.revenue) && Number(v[5]) === r.cogs;
    if (!same) return `You edited, deleted or sorted rows in Raw_Export (first change at row ${i + 2}). Dana's October export won't have those edits.`;
  }
  if (vals[ds.raw.length + 1]?.[0]) return 'You added rows to Raw_Export. Keep the export as it came.';
  const opex = wb.getSheetByName(SHEETS.pnl).getRange('B9:B12').getRawValues().map((r) => Number(r[0]));
  if (OPEX_LINES.some((k, i) => opex[i] !== ds.opex[k])) return "You changed Sam's opex inputs (B9:B12). Fix the formulas, not the inputs.";
  return false;
}

export const hiddenDatasets = (seeds) => seeds.map((seed, i) => generateCase(seed, { rows: HIDDEN_ROWS[i % HIDDEN_ROWS.length] }));

export const hidden = {
  sheet: SHEETS.raw,
  firstHelper: 6,
  lastCol: 13,
  rows: (ds) => ds.raw,
  rowCells: rawRow,
  writeInputs(sheetNamed, ds) {
    const bud = sheetNamed(SHEETS.budget).cellData;
    REGIONS.forEach((r, i) => { if (bud[i + 1]?.[0]?.v === r) bud[i + 1][1] = n(ds.budget[r], { s: 'money' }); });
    const pnl = sheetNamed(SHEETS.pnl).cellData;
    OPEX_LINES.forEach((k, i) => { pnl[8 + i] = pnl[8 + i] || {}; pnl[8 + i][1] = n(ds.opex[k], { s: 'money' }); });
  },
  ready(hwb) {
    const v = hwb.getSheetByName(SHEETS.pnl).getRange('B2').getRawValue();
    return v !== null && v !== '' && Number.isFinite(Number(v));
  },
};

/** Which task a manual edit belongs to (for task_first_edit tracking). */
export function editTask(sheet, row) {
  if (sheet === SHEETS.raw) return 1;
  if (sheet === SHEETS.pnl) return row >= 9 ? 3 : 2;
  return null;
}
