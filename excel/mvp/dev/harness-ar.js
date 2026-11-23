// Dev-only acceptance harness for Case 3: enters known solutions through the Univer API
// (with the fill handle, so shared formulas are exercised) and grades them with the real pipeline.
import { generateCase3, VISIBLE_SEED } from '../src/cases/ar-aging/generate.js';
import { reference } from '../src/cases/ar-aging/reference.js';
import * as impl from '../src/cases/ar-aging/impl.js';
import { waitForCalc } from '../src/engine/sheet.js';
import { gradeAttempt } from '../src/engine/grade.js';
import { createCaseUniver } from '../src/engine/univer.js';

const { buildWorkbookData, SHEETS } = impl;
const out = document.getElementById('out');
const lines = [];
const say = (s) => { lines.push(s); out.textContent = lines.join('\n'); };

const { univerAPI } = createCaseUniver('app');
window.univerAPI = univerAPI;
const ds = generateCase3(VISIBLE_SEED);
const ref = reference(ds);
const N = ds.rows.length;
const SEEDS = [101, 202, 303];

async function freshWorkbook(id) {
  const prev = univerAPI.getActiveWorkbook();
  if (prev) univerAPI.disposeUnit(prev.getId());
  const wb = univerAPI.createWorkbook(buildWorkbookData(ds, id));
  await waitForCalc(univerAPI);
  return wb;
}
const fill = async (ws, from, to) => ws.getRange(from).autoFill(ws.getRange(to));
const ifs = (lt = '<=') => `=IF(G2${lt}0,"Current",IF(G2${lt}30,"1-30 days",IF(G2${lt}60,"31-60 days",IF(G2${lt}90,"61-90 days","Over 90"))))`;

const SOLUTIONS = {
  reference: {
    F: '=C2+XLOOKUP(TRIM(D2),Terms!$A:$A,Terms!$B:$B)',
    G: '=Aging_Summary!$B$1-F2',
    H: ifs(),
    grid: '=SUMIFS(AR_Open!$E:$E,AR_Open!$B:$B,$A4,AR_Open!$H:$H,B$3)',
  },
  alternative: {
    F: '=C2+VLOOKUP(TRIM(D2),Terms!$A$2:$B$6,2,FALSE)',
    G: '=MAX(0,Aging_Summary!$B$1-F2)',
    H: '=LOOKUP(G2,{-99999,1,31,61,91},{"Current","1-30 days","31-60 days","61-90 days","Over 90"})',
    grid: '=SUMPRODUCT((AR_Open!$B$2:$B$500=$A4)*(AR_Open!$H$2:$H$500=B$3)*AR_Open!$E$2:$E$500)',
  },
};

async function enterSolution(wb, sol, o = {}) {
  const ar = wb.getSheetByName(SHEETS.ar);
  ar.getRange('F2').setFormula(o.noTrim ? '=C2+XLOOKUP(D2,Terms!$A:$A,Terms!$B:$B)' : sol.F);
  ar.getRange('G2').setFormula(o.today ? '=TODAY()-F2' : o.typedAsOf ? '=DATE(2026,10,31)-F2' : sol.G);
  ar.getRange('H2').setFormula(o.strict ? ifs('<').replace('G2<0', 'G2<=0') : sol.H);
  await fill(ar, 'F2:H2', `F2:H${N + 1}`);
  const s = wb.getSheetByName(SHEETS.sum);
  s.getRange('B4').setFormula(sol.grid);
  await fill(s, 'B4', 'B4:F4');
  await fill(s, 'B4:F4', 'B4:F11');
  s.getRange('G4').setFormula('=SUM(B4:F4)');
  s.getRange('H4').setFormula(o.pctGrand ? '=F4/$G$12' : '=F4/G4');
  await fill(s, 'G4:H4', 'G4:H11');
  s.getRange('B12').setFormula('=SUM(B4:B11)');
  await fill(s, 'B12', 'B12:G12');
  s.getRange('H12').setFormula('=F12/G12');
  if (!o.leaveTom) {
    s.getRange('D18').setFormula('=B18*C18');
    s.getRange('D21').setFormula('=B21*C21');
  }
}

const answers = () => ({
  answers: {
    task3: { wrongRate: true, typed: true, decoyCurrent: false, decoyCredits: false },
    task4: { customer: ref.answerCustomer, over90: String(ref.over90) },
  },
  elapsedSec: 1200,
  seeds: SEEDS,
});

async function runCase(name, sol, opts) {
  const t = performance.now();
  const wb = await freshWorkbook(`ar-${name.replace(/\W+/g, '-')}`);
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
  say(`dataset: ${N} rows, as of ${ds.asOf}, answer ${ref.answerCustomer} (decoy ${ds.roles.decoy}), over 90 ${ref.over90}, reserve ${ref.reserveTotal.toFixed(2)}`);
  const wb = await freshWorkbook('ar-checks');
  const s = wb.getSheetByName(SHEETS.sum);
  say(`Tom's D21 formula: ${s.getRange('D21').getFormula()} · D18 typed: ${s.getRange('D18').getRawValue()} vs ref ${ref.tomTyped.toFixed(2)}`);
  const results = {};
  results.reference = await runCase('reference', SOLUTIONS.reference);
  results.alternative = await runCase('alternative (VLOOKUP/MAX/LOOKUP/SUMPRODUCT)', SOLUTIONS.alternative);
  results.noTrim = await runCase('no TRIM on terms', SOLUTIONS.reference, { noTrim: true });
  results.strict = await runCase('bucket boundaries with <', SOLUTIONS.reference, { strict: true });
  results.today = await runCase('TODAY() instead of B1', SOLUTIONS.reference, { today: true });
  results.typedAsOf = await runCase('typed as-of date', SOLUTIONS.reference, { typedAsOf: true });
  results.pctGrand = await runCase('% Over 90 over the grand total', SOLUTIONS.reference, { pctGrand: true });
  results.tom = await runCase("Tom's reserve left as is", SOLUTIONS.reference, { leaveTom: true });
  say('\nDONE');
  window.__harness = { results, lines };
}

main().catch((e) => { say('CRASH ' + (e?.stack || e)); window.__harness = { error: String(e), lines }; });
