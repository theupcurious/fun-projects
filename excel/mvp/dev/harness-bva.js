// Dev-only acceptance harness for Case 2: enters known solutions through the Univer API
// (with the fill handle, so shared formulas are exercised) and grades them with the real pipeline.
import { generateCase2, VISIBLE_SEED, LINES } from '../src/cases/budget-vs-actual/generate.js';
import { reference } from '../src/cases/budget-vs-actual/reference.js';
import * as impl from '../src/cases/budget-vs-actual/impl.js';
import { waitForCalc } from '../src/engine/sheet.js';
import { gradeAttempt } from '../src/engine/grade.js';
import { createCaseUniver } from '../src/engine/univer.js';

const { buildWorkbookData, SHEETS } = impl;
const out = document.getElementById('out');
const lines = [];
const say = (s) => { lines.push(s); out.textContent = lines.join('\n'); };

const { univerAPI } = createCaseUniver('app');
window.univerAPI = univerAPI;
const ds = generateCase2(VISIBLE_SEED);
const ref = reference(ds);
const N = ds.gl.length;
const SEEDS = [101, 202, 303];

async function freshWorkbook(id) {
  const prev = univerAPI.getActiveWorkbook();
  if (prev) univerAPI.disposeUnit(prev.getId());
  const wb = univerAPI.createWorkbook(buildWorkbookData(ds, id));
  await waitForCalc(univerAPI);
  return wb;
}

const fill = async (ws, a1From, a1To) => ws.getRange(a1From).autoFill(ws.getRange(a1To));

const SOLUTIONS = {
  reference: {
    F: '=IFERROR(XLOOKUP(--C2,Chart_of_Accounts!$A:$A,Chart_of_Accounts!$C:$C),"Unmapped")',
    G: '=AND(A2>=BvA_Summary!$B$1,A2<=EOMONTH(BvA_Summary!$B$1,0))',
    B: '=SUMIFS(GL_Export!$E:$E,GL_Export!$F:$F,$A4,GL_Export!$G:$G,TRUE)',
    C: '=INDEX(Budget!$B$2:$M$7,MATCH($A4,Budget!$A$2:$A$7,0),MATCH($B$1,Budget!$B$1:$M$1,0))',
    flag: '=AND(ABS(E4)>0.1,ABS(D4)>5000)',
    D14: '=SUMIFS(Budget!$B2:$M2,Budget!$B$1:$M$1,">"&$B$1)',
  },
  alternative: {
    F: '=IFERROR(VLOOKUP(VALUE(C2),Chart_of_Accounts!$A$2:$C$13,3,FALSE),"Unmapped")',
    G: '=AND(MONTH(A2)=MONTH(BvA_Summary!$B$1),YEAR(A2)=YEAR(BvA_Summary!$B$1))',
    B: '=SUMPRODUCT((GL_Export!$F$2:$F$500=$A4)*(GL_Export!$G$2:$G$500)*GL_Export!$E$2:$E$500)',
    C: '=OFFSET(Budget!$A$1,MATCH($A4,Budget!$A$2:$A$7,0),MONTH($B$1))',
    flag: '=IF(AND(ABS(D4)>5000,ABS(E4)>0.1),TRUE,FALSE)',
    D14: '=SUMPRODUCT((Budget!$B$1:$M$1>$B$1)*Budget!$B2:$M2)',
  },
};

async function enterSolution(wb, sol, o = {}) {
  const gl = wb.getSheetByName(SHEETS.gl);
  gl.getRange('F2').setFormula(o.noTextFix ? '=IFERROR(XLOOKUP(C2,Chart_of_Accounts!$A:$A,Chart_of_Accounts!$C:$C),"Unmapped")' : sol.F);
  gl.getRange('G2').setFormula(o.typedMonth ? '=AND(A2>=DATE(2026,10,1),A2<=DATE(2026,10,31))' : sol.G);
  await fill(gl, 'F2:G2', `F2:G${N + 1}`);
  const b = wb.getSheetByName(SHEETS.bva);
  b.getRange('B4').setFormula(sol.B);
  b.getRange('C4').setFormula(o.octoberBudget ? '=Budget!K2' : sol.C);
  b.getRange('D4').setFormula('=B4-C4');
  b.getRange('E4').setFormula('=D4/C4');
  b.getRange('F4').setFormula(o.flagOr ? '=OR(E4>0.1,D4>5000)' : sol.flag);
  await fill(b, 'B4:F4', 'B4:F9');
  b.getRange('B10:E10').setFormulas([['=SUM(B4:B9)', '=SUM(C4:C9)', '=B10-C10', '=D10/C10']]);
  if (!o.leaveLeo) {
    b.getRange('D14').setFormula(sol.D14);
    await fill(b, 'D14', 'D14:D19');
    b.getRange('E20').setFormula('=SUM(E14:E19)');
  }
}

const answers = () => ({
  answers: {
    task3: { doubleMonth: true, missingLine: true, decoyYtd: false, decoyQuarterly: false },
    task4: { line: ref.answerLine, cause: ref.cause, unmapped: String(ref.unmapped) },
  },
  elapsedSec: 1200,
  seeds: SEEDS,
});

async function runCase(name, sol, opts) {
  const t = performance.now();
  const wb = await freshWorkbook(`bva-${name.replace(/\W+/g, '-')}`);
  await enterSolution(wb, sol, opts);
  await waitForCalc(univerAPI);
  const { result } = await gradeAttempt(univerAPI, wb, impl, ds, answers());
  say(`\n■ ${name}: ${result.total} (${result.band}) · hidden ${result.robust.passed}/${result.robust.total}${result.robust.skipped ? ' SKIPPED: ' + result.robust.reason : ''} · ${Math.round(performance.now() - t)} ms`);
  say('  tasks: ' + result.tasks.map((x) => `${x.id}:${x.pts}/${x.max}`).join(' '));
  const lost = result.cells.filter((c) => c.max && c.pts < c.max - 1e-9).map((c) => `${c.addr} ${c.why || ''} got=${c.got ?? c.share} want=${c.want ?? ''}`);
  if (lost.length) say('  lost: ' + lost.slice(0, 6).join(' | '));
  if (result.feedback.length) say('  feedback: ' + result.feedback.map((f) => f.id).join(', '));
  if (result.robust.details?.length) say('  ' + result.robust.details.join(' '));
  return result;
}

async function main() {
  say(`dataset: ${N} GL rows, month ${ds.month}, answer ${ref.answerLine} (${ds.cause}), unmapped ${ref.unmapped}`);
  const wb = await freshWorkbook('bva-checks');
  const b = wb.getSheetByName(SHEETS.bva);
  const d14 = b.getRange('D14').getRawValue(), e20 = b.getRange('E20').getRawValue();
  say(`Leo's D14 (Oct-Dec) = ${d14} vs correct ${ref.remaining.Salaries} ${d14 === ref.leoRemaining.Salaries ? '✔ planted' : '✘'}`);
  say(`Leo's E20 renders: ${e20} ${Number.isFinite(e20) ? '✔' : '✘'}`);

  const results = {};
  results.reference = await runCase('reference', SOLUTIONS.reference);
  results.alternative = await runCase('alternative (VLOOKUP/SUMPRODUCT/OFFSET)', SOLUTIONS.alternative);
  results.october = await runCase('budget hard-wired to October', SOLUTIONS.reference, { octoberBudget: true });
  results.typedMonth = await runCase('In_Month with typed dates', SOLUTIONS.reference, { typedMonth: true });
  results.noTextFix = await runCase('no text-account conversion', SOLUTIONS.reference, { noTextFix: true });
  results.flagOr = await runCase('flag with OR, no ABS', SOLUTIONS.reference, { flagOr: true });
  results.leo = await runCase("Leo's outlook left as is", SOLUTIONS.reference, { leaveLeo: true });
  say('\nDONE');
  window.__harness = { results, lines };
}

main().catch((e) => { say('CRASH ' + (e?.stack || e)); window.__harness = { error: String(e), lines }; });
