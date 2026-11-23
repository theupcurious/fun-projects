// Dev-only acceptance harness: enters known solutions through the Univer API and grades them
// with the real pipeline (workbook.js + grade.js + score.js). Open /dev/harness.html.
import { generateCase, VISIBLE_SEED } from '../src/cases/month-end/generate.js';
import { reference } from '../src/cases/month-end/reference.js';
import * as impl from '../src/cases/month-end/impl.js';
import { waitForCalc } from '../src/engine/sheet.js';
import { gradeAttempt } from '../src/engine/grade.js';
import { createCaseUniver } from '../src/engine/univer.js';

const { buildWorkbookData, SHEETS } = impl;

const out = document.getElementById('out');
const lines = [];
const say = (s) => { lines.push(s); out.textContent = lines.join('\n'); };

const { univerAPI } = createCaseUniver('app');
window.univerAPI = univerAPI;
const ds = generateCase(VISIBLE_SEED);
const ref = reference(ds);
const N = ds.raw.length;
const SEEDS = [101, 202, 303];

async function freshWorkbook(id) {
  const prev = univerAPI.getActiveWorkbook();
  if (prev) univerAPI.disposeUnit(prev.getId());
  const wb = univerAPI.createWorkbook(buildWorkbookData(ds, id));
  await waitForCalc(univerAPI);
  return wb;
}

function fillDown(ws, col, tpl) {
  for (let r = 2; r <= N + 1; r++) ws.getRange(`${col}${r}`).setFormula(tpl.replaceAll('{r}', String(r)));
}

const SOLUTIONS = {
  reference: {
    G: '=PROPER(TRIM(C{r}))',
    H: '=XLOOKUP(D{r},Products!$A:$A,Products!$B:$B)',
    I: '=AND(MONTH(B{r})>=7,MONTH(B{r})<=9,COUNTIF($A$2:A{r},A{r})=1)',
    J: '=VALUE(SUBSTITUTE(E{r},",",""))',
    B: '=SUMIFS(Raw_Export!$J:$J,Raw_Export!$G:$G,$A{r},Raw_Export!$I:$I,TRUE)',
  },
  alternative: {
    G: '=TRIM(C{r})',
    H: '=INDEX(Products!$B$2:$B$6,MATCH(D{r},Products!$A$2:$A$6,0))',
    I: '=IF(COUNTIF($A$2:A{r},A{r})>1,FALSE,AND(B{r}>=DATE(2026,7,1),B{r}<=DATE(2026,9,30)))',
    J: '=--SUBSTITUTE(E{r},",","")',
    B: '=SUMPRODUCT((Raw_Export!$G$2:$G$500=$A{r})*(Raw_Export!$I$2:$I$500)*Raw_Export!$J$2:$J$500)',
  },
};

function enterSolution(wb, sol, { hardcodeEast = false, plainSumifs = false } = {}) {
  const raw = wb.getSheetByName(SHEETS.raw);
  for (const col of ['G', 'H', 'I', 'J']) fillDown(raw, col, sol[col]);
  const pnl = wb.getSheetByName(SHEETS.pnl);
  for (let r = 2; r <= 5; r++) {
    const bFormula = plainSumifs ? `=SUMIFS(Raw_Export!$E:$E,Raw_Export!$G:$G,$A${r},Raw_Export!$I:$I,TRUE)` : sol.B.replaceAll('{r}', r);
    pnl.getRange(`B${r}`).setFormula(bFormula);
    pnl.getRange(`C${r}`).setFormula(`=SUMIFS(Raw_Export!$F:$F,Raw_Export!$G:$G,$A${r},Raw_Export!$I:$I,TRUE)`);
    pnl.getRange(`D${r}`).setFormula(`=B${r}-C${r}`);
    pnl.getRange(`E${r}`).setFormula(`=IFERROR(D${r}/B${r},0)`);
    pnl.getRange(`F${r}`).setFormula(`=XLOOKUP($A${r},Budget!$A:$A,Budget!$B:$B)`);
    pnl.getRange(`G${r}`).setFormula(`=(B${r}-F${r})/F${r}`);
  }
  for (const c of 'BCDF') pnl.getRange(`${c}6`).setFormula(`=SUM(${c}2:${c}5)`);
  pnl.getRange('E6').setFormula('=D6/B6');
  pnl.getRange('G6').setFormula('=(B6-F6)/F6');
  pnl.getRange('B13').setFormula('=SUM(B9:B12)');
  pnl.getRange('B14').setFormula('=D6-B13');
  if (hardcodeEast) pnl.getRange('B4').setValue(ref.pnl.East.rev);
}

const answers = () => ({
  answers: {
    task3: { freight: true, typed: true, decoyRent: false, decoySalaries: false },
    task4: { region: ref.missRegion, driver: ref.driver },
  },
  elapsedSec: 900,
  seeds: SEEDS,
});

async function runCase(name, sol, opts) {
  const t = performance.now();
  const wb = await freshWorkbook(`visible-${name}`);
  enterSolution(wb, sol, opts);
  await waitForCalc(univerAPI);
  const { result } = await gradeAttempt(univerAPI, wb, impl, ds, answers());
  const ms = Math.round(performance.now() - t);
  say(`\n■ ${name}: ${result.total} (${result.band}) · hidden ${result.robust.passed}/${result.robust.total}${result.robust.skipped ? ' SKIPPED: ' + result.robust.reason : ''} · ${ms} ms`);
  say('  tasks: ' + result.tasks.map((x) => `${x.id}:${x.pts}/${x.max}`).join(' '));
  const lost = result.cells.filter((c) => c.max && c.pts < c.max - 1e-9).map((c) => `${c.addr} ${c.why || ''} got=${c.got ?? c.share} want=${c.want ?? ''}`);
  if (lost.length) say('  lost: ' + lost.slice(0, 8).join(' | '));
  if (result.feedback.length) say('  feedback: ' + result.feedback.map((f) => f.id).join(', '));
  return result;
}

async function main() {
  say(`dataset: ${N} rows, miss ${ref.missRegion}, driver ${ref.driver}`);
  // ---- engine checks the spike did not cover ----
  const wb = await freshWorkbook('checks');
  const raw = wb.getSheetByName(SHEETS.raw);
  const textRow = ds.raw.findIndex((r) => typeof r.revenue === 'string') + 2;
  const tv = raw.getRange(`E${textRow}`).getValue();
  say(`text revenue E${textRow}: ${JSON.stringify(tv)} (${typeof tv}) ${typeof tv === 'string' ? '✔ stays text' : '✘ converted to number'}`);
  raw.getRange('K2').setFormula(`=SUM(E2:E${N + 1})`);
  raw.getRange('L2').setFormula(`=MONTH(B2)`);
  raw.getRange('M2').setFormula(`=VALUE(SUBSTITUTE(E${textRow},",",""))`);
  raw.getRange('N2').setFormula(`=SUMIFS(E:E,E:E,">0")`);
  await waitForCalc(univerAPI);
  const sumAll = raw.getRange('K2').getValue();
  const numericSum = ds.raw.reduce((s, r) => s + (typeof r.revenue === 'number' ? r.revenue : 0), 0);
  say(`SUM skips text revenue: ${sumAll} vs numeric-only ${numericSum} ${sumAll === numericSum ? '✔' : '✘'}`);
  say(`SUMIFS skips text: ${raw.getRange('N2').getValue()} ${raw.getRange('N2').getValue() === numericSum ? '✔' : '✘'}`);
  say(`MONTH(B2) = ${raw.getRange('L2').getValue()} ${raw.getRange('L2').getValue() >= 6 ? '✔' : '✘'}`);
  say(`VALUE(SUBSTITUTE("${tv}")) = ${raw.getRange('M2').getValue()}`);
  const b13 = wb.getSheetByName(SHEETS.pnl).getRange('B13').getRawValue();
  say(`Sam's Total Opex (double count) = ${b13} vs true ${ref.totalOpex} ${b13 === ref.totalOpex + ds.opex.Freight ? '✔ planted' : '✘'}`);

  const results = {};
  results.reference = await runCase('reference', SOLUTIONS.reference);
  results.alternative = await runCase('alternative', SOLUTIONS.alternative);
  results.hardcoded = await runCase('hard-coded East', SOLUTIONS.reference, { hardcodeEast: true });
  results.plainSumifs = await runCase('plain SUMIFS on text revenue', SOLUTIONS.reference, { plainSumifs: true });
  say('\nDONE');
  window.__harness = { results, lines };
}

main().catch((e) => { say('CRASH ' + (e?.stack || e)); window.__harness = { error: String(e), lines }; });
