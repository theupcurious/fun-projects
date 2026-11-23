// Case 3 Univer glue: build the workbook, read the candidate's cells, describe the hidden re-run.
// Loaded lazily with Univer. Scoring is pure (score.js). Spec: CASE-3-SPEC.md §2.
import { CUSTOMERS, TERMS, BUCKETS, RATES, generateCase3 } from './generate.js';
import { reference } from './reference.js';
import { s, n, rangeCells } from '../../engine/sheet.js';
export { score } from './score.js';

export const SHEETS = { ar: 'AR_Open', terms: 'Terms', sum: 'Aging_Summary' };
// Hidden sets: a later month-end, mid-year, and a longer list on the visible date.
export const HIDDEN_PLAN = [{ asOf: { y: 2026, m: 11 }, rows: 50 }, { asOf: { y: 2026, m: 6 }, rows: 55 }, { asOf: { y: 2026, m: 10 }, rows: 90 }];
export const HIDDEN_COUNT = HIDDEN_PLAN.length;
const AR_HEADERS = ['Invoice', 'Customer', 'Invoice_Date', 'Terms', 'Open_Balance', 'Due_Date', 'Days_Past_Due', 'Bucket'];
const BUCKET_COLS = ['B', 'C', 'D', 'E', 'F'];

const arRow = (r) => ({
  0: s(r.invoice),
  1: s(r.customer),
  2: n(r.date, { s: 'date' }),
  3: s(r.terms),
  4: n(r.amount, { s: 'money' }),
});

export function buildWorkbookData(ds, id) {
  const ar = { 0: Object.fromEntries(AR_HEADERS.map((h, i) => [i, s(h, { s: i >= 5 ? 'helperHead' : 'head' })])) };
  ds.rows.forEach((r, i) => {
    // Pre-format the helper columns so a date shows as a date and days as a number.
    ar[i + 1] = { ...arRow(r), 5: { s: 'date' }, 6: { s: 'int' } };
  });

  const terms = { 0: { 0: s('Terms', { s: 'head' }), 1: s('Days', { s: 'head' }) } };
  TERMS.forEach(([t, d], i) => { terms[i + 1] = { 0: s(t), 1: n(d) }; });

  const sum = {};
  sum[0] = { 0: s('As of', { s: 'head' }), 1: n(ds.asOf, { s: 'input' }), 2: s('← age everything off this date', { s: 'note' }) };
  sum[2] = Object.fromEntries(['Customer', ...BUCKETS, 'Total', '% Over 90'].map((h, i) => [i, s(h, { s: 'head' })]));
  CUSTOMERS.forEach((c, i) => { sum[3 + i] = { 0: s(c), ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((k) => [k, { s: 'money' }])), 7: { s: 'pct' } }; });
  sum[11] = { 0: s('Total', { s: 'head' }), ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((k) => [k, { s: 'moneyBold' }])), 7: { s: 'pct' } };
  sum[13] = { 0: s("Bad-debt reserve (Tom's, from last quarter)", { s: 'head' }) };
  sum[15] = Object.fromEntries(['Bucket', 'Balance', 'Rate', 'Reserve'].map((h, i) => [i, s(h, { s: 'head' })]));
  const tom = reference(ds).tomTyped;
  BUCKETS.forEach((b, j) => {
    const r = 17 + j;
    sum[16 + j] = {
      0: s(b),
      1: { f: `=${BUCKET_COLS[j]}12`, s: 'money' },
      2: n(RATES[j], { s: 'rateInput' }),
      3: j === 1 ? n(Math.round(tom * 100) / 100, { s: 'money2' }) // planted error B: typed number
        : j === 4 ? { f: `=B${r}*C${r - 1}`, s: 'money2' } // planted error A: Over 90 at the 61-90 rate
          : { f: `=B${r}*C${r}`, s: 'money2' },
    };
  });
  sum[21] = { 0: s('Total reserve', { s: 'head' }), 3: { f: '=SUM(D17:D21)', s: 'money2' } };

  const sheet = (sid, name, cellData, rowCount, colW, freezeRows = 1) => ({
    id: sid, name, cellData, rowCount, columnCount: 14,
    defaultColumnWidth: 96,
    columnData: Object.fromEntries((colW || []).map((w, i) => [i, { w }])),
    freeze: { xSplit: 0, ySplit: freezeRows, startRow: freezeRows, startColumn: 0 },
  });
  return {
    id,
    name: 'AR Aging',
    appVersion: '1.4.0',
    locale: 'enUS',
    sheetOrder: ['ar', 'terms', 'sum'],
    styles: {
      head: { bl: 1, bg: { rgb: '#EEF2EF' } },
      helperHead: { bl: 1, bg: { rgb: '#FFF4D6' } },
      input: { bl: 1, bg: { rgb: '#FFF4D6' }, n: { pattern: 'yyyy-mm-dd' } },
      rateInput: { n: { pattern: '0%' } },
      note: { it: 1, cl: { rgb: '#6F7A74' } },
      date: { n: { pattern: 'yyyy-mm-dd' } },
      int: { n: { pattern: '0' } },
      money: { n: { pattern: '#,##0' } },
      moneyBold: { bl: 1, n: { pattern: '#,##0' } },
      money2: { n: { pattern: '#,##0.00' } },
      pct: { n: { pattern: '0.0%' } },
    },
    sheets: {
      ar: sheet('ar', SHEETS.ar, ar, Math.max(140, ds.rows.length + 40), [92, 140, 96, 112, 100, 96, 104, 96]),
      terms: sheet('terms', SHEETS.terms, terms, 20, [130, 60]),
      sum: sheet('sum', SHEETS.sum, sum, 40, [190, 92, 92, 92, 92, 92, 100, 92], 0),
    },
  };
}

const SUM_ADDRS = ['B1'];
for (let r = 4; r <= 12; r++) for (const c of 'BCDEFGH') SUM_ADDRS.push(`${c}${r}`);
for (let r = 17; r <= 21; r++) for (const c of 'BCD') SUM_ADDRS.push(`${c}${r}`);
SUM_ADDRS.push('D22');

export function extract(wb, ds) {
  const ar = wb.getSheetByName(SHEETS.ar);
  const helpers = rangeCells(ar, `F2:H${ds.rows.length + 1}`);
  const grid = rangeCells(wb.getSheetByName(SHEETS.sum), 'A1:H22');
  const sum = {};
  for (const a of SUM_ADDRS) sum[a] = grid[Number(a.slice(1)) - 1][a.charCodeAt(0) - 65];
  return { F: helpers.map((r) => r[0]), G: helpers.map((r) => r[1]), H: helpers.map((r) => r[2]), sum };
}

export function tamperCheck(wb, ds) {
  const ar = wb.getSheetByName(SHEETS.ar);
  const vals = ar.getRange(`A1:H${ds.rows.length + 3}`).getRawValues();
  if (vals[0][5] !== 'Due_Date' || vals[0][6] !== 'Days_Past_Due' || vals[0][7] !== 'Bucket') return 'Your helper columns moved (columns were inserted or deleted). The hidden-data check needs them in F–H.';
  for (let i = 0; i < ds.rows.length; i++) {
    const r = ds.rows[i], v = vals[i + 1];
    const same = v[0] === r.invoice && v[1] === r.customer && Number(v[2]) === r.date && v[3] === r.terms && Number(v[4]) === r.amount;
    if (!same) return `You edited, deleted or sorted rows in AR_Open (first change at row ${i + 2}). Next month's list won't have those edits.`;
  }
  if (vals[ds.rows.length + 1]?.[0]) return 'You added rows to AR_Open. Keep the list as it came.';
  const sum = wb.getSheetByName(SHEETS.sum);
  if (Number(sum.getRange('B1').getRawValue()) !== ds.asOf) return 'B1 was left on a different date. Set it back to the as-of date before you submit.';
  const names = sum.getRange('A4:A11').getRawValues();
  if (CUSTOMERS.some((c, i) => names[i][0] !== c)) return 'You changed the customer names in Aging_Summary. Keep them as given.';
  const rates = sum.getRange('C17:C21').getRawValues();
  if (RATES.some((x, j) => Number(rates[j][0]) !== x)) return 'You changed the reserve rates. Fix the formulas, not the inputs.';
  const t = wb.getSheetByName(SHEETS.terms).getRange('A2:B6').getRawValues();
  if (TERMS.some(([name, d], i) => t[i][0] !== name || Number(t[i][1]) !== d)) return 'You changed the Terms table. Clean the terms with formulas instead.';
  return false;
}

export const hiddenDatasets = (seeds) => seeds.map((seed, i) => generateCase3(seed, HIDDEN_PLAN[i % HIDDEN_PLAN.length]));

export const hidden = {
  sheet: SHEETS.ar,
  firstHelper: 5,
  lastCol: 13,
  rows: (ds) => ds.rows,
  rowCells: arRow,
  writeInputs(sheetNamed, ds) {
    const sum = sheetNamed(SHEETS.sum).cellData;
    sum[0] = sum[0] || {};
    sum[0][1] = n(ds.asOf, { s: 'input' });
  },
  // D22 is a planted formula (never the typed D18), so a number there means calc ran.
  ready(hwb) {
    const v = hwb.getSheetByName(SHEETS.sum).getRange('D22').getRawValue();
    return v !== null && v !== '' && Number.isFinite(Number(v));
  },
};

export function editTask(sheet, row) {
  if (sheet === SHEETS.ar) return 1;
  if (sheet === SHEETS.sum) return row <= 12 ? 2 : 3;
  return null;
}
