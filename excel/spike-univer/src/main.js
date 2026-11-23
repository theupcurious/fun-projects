// Univer spike: can it carry the "Boss Brief" grader?
// Checks: (1) load time, (2) TRIM/XLOOKUP/SUMIFS/INDEX-MATCH work,
// (3) we can read formulas as well as values, (4) we can re-run the
// candidate's workbook on a hidden dataset without showing it,
// (5) a hard-coded answer is caught by the hidden-data rerun.
const t0 = performance.now();

import { createUniver, LocaleType, mergeLocales } from '@univerjs/presets';
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core';
import sheetsCoreEnUS from '@univerjs/preset-sheets-core/locales/en-US';
import '@univerjs/preset-sheets-core/lib/index.css';

const out = document.getElementById('out');
const results = { checks: [], timings: {} };
const log = (name, pass, detail = '') => {
  results.checks.push({ name, pass, detail });
  out.innerHTML = results.checks
    .map((c) => `<div class="${c.pass ? 'ok' : 'bad'}">${c.pass ? '✔' : '✘'} ${c.name}${c.detail ? ` <span class="meta">— ${c.detail}</span>` : ''}</div>`)
    .join('') + `<pre class="meta">${JSON.stringify(results.timings, null, 1)}</pre>`;
};

// ---------- data ----------
const REGIONS = ['North', 'South', 'East', 'West'];
const CODES = [['P-100', 'Hardware'], ['P-200', 'Software'], ['P-300', 'Services']];

function makeRaw(seed, n) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const region = REGIONS[Math.floor(rnd() * 4)];
    const messy = rnd() < 0.3 ? `${region} ` : rnd() < 0.15 ? ` ${region}` : region; // trailing/leading spaces
    const code = CODES[Math.floor(rnd() * 3)][0];
    const revenue = Math.round(500 + rnd() * 4500);
    const cost = Math.round(revenue * (0.35 + rnd() * 0.4));
    rows.push({ inv: `INV-${1000 + i}`, region: messy, code, revenue, cost });
  }
  return rows;
}

function expected(rows) {
  const byRegion = Object.fromEntries(REGIONS.map((r) => [r, { rev: 0, cost: 0 }]));
  for (const r of rows) { const k = r.region.trim(); byRegion[k].rev += r.revenue; byRegion[k].cost += r.cost; }
  return byRegion;
}

const cell = (v) => (typeof v === 'string' && v.startsWith('=') ? { f: v } : { v });

// Candidate workbook: Raw (inputs + candidate helper columns), Map (lookup), Summary (candidate answers).
function buildWorkbook(id, rows, { hardcodeEast = null } = {}) {
  const raw = { 0: { 0: cell('Invoice'), 1: cell('Region'), 2: cell('Code'), 3: cell('Revenue'), 4: cell('Cost'), 5: cell('Region_clean'), 6: cell('Category') } };
  rows.forEach((r, i) => {
    const row = i + 1, x = row + 1;
    raw[row] = {
      0: cell(r.inv), 1: cell(r.region), 2: cell(r.code), 3: cell(r.revenue), 4: cell(r.cost),
      5: cell(`=TRIM(B${x})`), // candidate cleanup
      6: cell(`=XLOOKUP(C${x},Map!$A$2:$A$4,Map!$B$2:$B$4,"?")`), // candidate lookup
    };
  });
  const map = { 0: { 0: cell('Code'), 1: cell('Category') } };
  CODES.forEach(([c, cat], i) => { map[i + 1] = { 0: cell(c), 1: cell(cat) }; });

  const sum = { 0: { 0: cell('Region'), 1: cell('Revenue'), 2: cell('COGS'), 3: cell('Gross margin %'), 4: cell('Rev (INDEX/MATCH check)') } };
  REGIONS.forEach((reg, i) => {
    const x = i + 2;
    sum[i + 1] = {
      0: cell(reg),
      1: hardcodeEast !== null && reg === 'East' ? cell(hardcodeEast) : cell(`=SUMIFS(Raw!$D:$D,Raw!$F:$F,A${x})`),
      2: cell(`=SUMIFS(Raw!$E:$E,Raw!$F:$F,A${x})`),
      3: cell(`=IFERROR((B${x}-C${x})/B${x},0)`),
      4: cell(`=SUMIFS(Raw!$D:$D,Raw!$F:$F,INDEX($A$2:$A$5,MATCH(A${x},$A$2:$A$5,0)))`),
    };
  });

  const sheet = (sid, name, cellData, rowCount) => ({ id: sid, name, cellData, rowCount: Math.max(rowCount, 100), columnCount: 12 });
  return {
    id,
    name: id,
    appVersion: '1.4.0',
    locale: LocaleType.EN_US,
    sheetOrder: ['raw', 'map', 'sum'],
    styles: {},
    sheets: {
      raw: sheet('raw', 'Raw', raw, rows.length + 1),
      map: sheet('map', 'Map', map, 5),
      sum: sheet('sum', 'Summary', sum, 6),
    },
  };
}

// ---------- univer ----------
const { univerAPI } = createUniver({
  locale: LocaleType.EN_US,
  locales: { [LocaleType.EN_US]: mergeLocales(sheetsCoreEnUS) },
  presets: [UniverSheetsCorePreset({ container: 'app' })],
});
results.timings.createUniverMs = Math.round(performance.now() - t0);
window.univerAPI = univerAPI; // spike only: lets us inspect typed input from devtools

const settle = (ms = 8000) => new Promise((resolve) => {
  let done = false;
  const finish = (why) => { if (!done) { done = true; sub?.dispose?.(); resolve(why); } };
  const sub = univerAPI.getFormula().calculationEnd(() => setTimeout(() => finish('calculationEnd'), 50));
  setTimeout(() => finish('timeout'), ms);
});

function readSummary(wb) {
  const ws = wb.getSheetByName('Summary');
  const vals = ws.getRange('A2:E5').getValues();
  const fs = ws.getRange('A2:E5').getFormulas();
  return vals.map((r, i) => ({ region: r[0], rev: r[1], cogs: r[2], margin: r[3], revIdx: r[4], formulas: fs[i] }));
}

const near = (a, b) => Math.abs(Number(a) - Number(b)) < 1e-6;

async function run() {
  const visibleRows = makeRaw(7, 50);
  const visExp = expected(visibleRows);

  // Visible workbook. Candidate hard-codes East revenue with the right number for the visible data.
  const t1 = performance.now();
  const wb = univerAPI.createWorkbook(buildWorkbook('candidate', visibleRows, { hardcodeEast: visExp.East.rev }));
  await settle();
  results.timings.firstCalcMs = Math.round(performance.now() - t1);

  const raw = wb.getSheetByName('Raw');
  log('TRIM works', raw.getRange('F2:F51').getValues().every((r, i) => r[0] === visibleRows[i].region.trim()), `e.g. "${visibleRows.find((r) => r.region !== r.region.trim())?.region}" → trimmed`);
  log('XLOOKUP works', raw.getRange('G2:G51').getValues().every((r, i) => r[0] === Object.fromEntries(CODES)[visibleRows[i].code]));

  const s = readSummary(wb);
  log('SUMIFS (whole-column refs) works', s.every((r) => near(r.cogs, visExp[r.region].cost)));
  log('INDEX/MATCH inside SUMIFS works', s.every((r) => near(r.revIdx, visExp[r.region].rev)));
  log('Margin % (IFERROR) works', s.every((r) => near(r.margin, (r.rev - r.cogs) / r.rev)));
  log('Visible data: hard-coded East looks correct', s.every((r) => near(r.rev, visExp[r.region].rev)), 'a value-only grader would pass it');

  const eastFormula = s.find((r) => r.region === 'East').formulas[1];
  const northFormula = s.find((r) => r.region === 'North').formulas[1];
  log('Can read formulas, not just values', northFormula.startsWith('=SUMIFS'), `North B2: ${northFormula}`);
  log('Can see a hard-coded cell (no formula)', eastFormula === '', `East B4 formula: "${eastFormula}"`);

  // ---------- hidden dataset rerun ----------
  // Take the candidate's workbook as-is, swap ONLY the input columns (A-E of Raw) for hidden data
  // with different numbers AND more rows, load it as a second, non-visible unit, recalc, read.
  const t2 = performance.now();
  const snapshot = wb.save();
  const hiddenRows = makeRaw(4242, 64); // 14 extra rows
  const hidExp = expected(hiddenRows);
  const hidden = structuredClone(snapshot);
  hidden.id = 'hidden-1';
  const hraw = hidden.sheets.raw.cellData;
  const template = hraw[1]; // reuse the candidate's own row-2 formulas, filled down like Excel would
  for (let i = 0; i < hiddenRows.length; i++) {
    const r = hiddenRows[i], row = i + 1;
    const existing = hraw[row];
    const fill = (col) => {
      const src = existing?.[col]?.f ?? template[col]?.f;
      return src ? { f: src.replace(/([A-Z])2\b/g, `$1${row + 1}`) } : undefined;
    };
    hraw[row] = { 0: { v: r.inv }, 1: { v: r.region }, 2: { v: r.code }, 3: { v: r.revenue }, 4: { v: r.cost }, 5: fill(5), 6: fill(6) };
  }
  hidden.sheets.raw.rowCount = Math.max(hidden.sheets.raw.rowCount, hiddenRows.length + 5);
  // strip cached values of formula cells so nothing stale survives
  for (const sh of Object.values(hidden.sheets)) for (const r of Object.values(sh.cellData)) for (const c of Object.values(r)) if (c && (c.f || c.si)) delete c.v;

  const hwb = univerAPI.createWorkbook(hidden, { makeCurrent: false });
  await settle();
  results.timings.hiddenRerunMs = Math.round(performance.now() - t2);

  const stillVisible = univerAPI.getActiveWorkbook()?.getId();
  log('Hidden workbook did not replace the visible one', stillVisible === 'candidate', `active unit: ${stillVisible}`);

  const hs = readSummary(hwb);
  const robust = hs.map((r) => ({ region: r.region, ok: near(r.rev, hidExp[r.region].rev), got: r.rev, want: hidExp[r.region].rev }));
  log('Hidden rerun recomputes real formulas', robust.filter((r) => r.region !== 'East').every((r) => r.ok), robust.filter((r) => r.region !== 'East').map((r) => `${r.region} ${r.got}`).join(', '));
  const east = robust.find((r) => r.region === 'East');
  log('Hidden rerun catches the hard-coded East cell', !east.ok, `got ${east.got}, hidden data needs ${east.want}`);
  log('Visible grid untouched by hidden rerun', near(readSummary(wb).find((r) => r.region === 'North').rev, visExp.North.rev));

  const tDispose = univerAPI.disposeUnit('hidden-1');
  log('Hidden unit disposed', tDispose === true);

  // ---------- formula parsing for diagnostics ----------
  try {
    const tree = univerAPI.getFormula().sequenceNodesBuilder(northFormula);
    const refs = tree.filter((n) => typeof n === 'object').map((n) => n.token);
    log('Can parse a formula into tokens (for diagnostics)', refs.length > 0, refs.join(' '));
  } catch (e) { log('Can parse a formula into tokens (for diagnostics)', false, String(e)); }

  results.timings.totalMs = Math.round(performance.now() - t0);
  log('Done', true);
  window.__spike = results;
}

run().catch((e) => { log('Spike crashed', false, String(e?.stack || e)); window.__spike = results; });
