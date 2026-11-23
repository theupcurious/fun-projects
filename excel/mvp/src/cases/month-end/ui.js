// Case 1 page definition: copy, panel and report labels. Spec: CASE-SPEC.md §2, §4.
import { generateCase, VISIBLE_SEED, REGIONS, CATEGORIES, DRIVER_OPTIONS } from './generate.js';

const CELL_LABEL = { B: 'Revenue', C: 'COGS', D: 'Gross Profit', E: 'GM %', F: 'Budget', G: 'Var %' };
const ROW_LABEL = { 2: 'North', 3: 'South', 4: 'East', 5: 'West', 6: 'Total' };

function cellName(addr) {
  if (addr.startsWith('Raw_Export!')) return `Raw_Export column ${addr.slice(-1)}`;
  if (addr === 'B13') return 'Total Opex (B13)';
  if (addr === 'B14') return 'Operating Profit (B14)';
  const m = /^([A-Z])(\d+)$/.exec(addr);
  return m && CELL_LABEL[m[1]] ? `${ROW_LABEL[m[2]]} ${CELL_LABEL[m[1]]} (${addr})` : addr;
}

function priorMixTable(ds) {
  const rows = REGIONS.map((r) => `<tr><th scope="row">${r}</th>${CATEGORIES.map((c) => `<td>${Math.round(ds.priorMix[r][c] * 100)}%</td>`).join('')}</tr>`).join('');
  return `<table class="mix"><thead><tr><th></th>${CATEGORIES.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
}

export const monthEnd = {
  id: 'case1',
  saveKey: 'bossbrief.case1.v1',
  limitSec: 25 * 60,
  caseLabel: 'Case 1 · Month-End Boss Brief',
  eyebrow: 'Case 1 · Financial Analyst',
  title: 'The Month-End Boss Brief',
  managerFirst: 'Dana',
  shareText: 'Free 25-minute Excel case. Open on a laptop.',
  taskShape: 'clean, summarise, fix, conclude',
  startLede: 'Your VP Finance needs Q3 numbers for the board deck. The export is messy and the analyst who started left a broken workbook. You have <strong>25 minutes</strong>.',
  startHint: "Don't delete or sort rows in <code>Raw_Export</code> A–F. Exclude bad rows with formulas instead.",
  visibleDataset: () => generateCase(VISIBLE_SEED),
  loadImpl: () => import('./impl.js'),
  briefHtml: (ds) => `
    <article class="mail">
      <dl class="mail-head">
        <div><dt>From</dt><dd>Dana Reyes, VP Finance</dd></div>
        <div><dt>Subject</dt><dd>Q3 numbers for the 2pm board deck</dd></div>
      </dl>
      <p>Hi, the Q3 regional numbers need to be in the board deck by 2pm. Sam started on the workbook before leaving, but the export is messy and I don't trust the summary.</p>
      <ol class="tasks">
        <li><strong>Clean up the export</strong> in <code>Raw_Export</code> so we only count real Q3 sales, once each.</li>
        <li><strong>Finish the regional P&amp;L</strong> in <code>PnL_Summary</code>: revenue, COGS, gross margin and variance against budget for each region.</li>
        <li><strong>Check Sam's operating profit section.</strong> Something in it is off. Fix it.</li>
        <li><strong>Tell me in one line</strong> which region missed budget and what drove it.</li>
      </ol>
      <p>Build it with formulas, please. Finance will re-run this workbook on the October export, so it has to work if the data changes. Thanks, Dana</p>
    </article>
    <details class="rules" open>
      <summary>Rules</summary>
      <ul>
        <li>Use formulas. Typed-in numbers are marked as hard-coded.</li>
        <li>Don't delete, sort or retype rows in <code>Raw_Export</code> A–F. Exclude bad rows with formulas.</li>
        <li>Helper columns go in <code>Raw_Export</code> <strong>G–I</strong> as headed, one formula per column, filled down.</li>
        <li>Any correct method counts: XLOOKUP, VLOOKUP, INDEX/MATCH, SUMIFS, SUMPRODUCT.</li>
        <li>After you submit, your workbook is re-run on 3 hidden datasets.</li>
      </ul>
    </details>
    <section class="block">
      <h2>Last quarter's revenue mix</h2>
      <p class="hint">Share of each region's revenue by category, Q2. Use it with the budget for Task 4.</p>
      ${priorMixTable(ds)}
    </section>`,
  checks: {
    title: "What was wrong in Sam's section?",
    hint: 'Tick everything that was wrong. Fix the cells in the workbook too.',
    items: [
      { name: 'decoyRent', label: 'Rent is booked in the wrong quarter' },
      { name: 'freight', label: 'Freight is counted twice in Total Opex' },
      { name: 'decoySalaries', label: 'Salaries are missing payroll tax' },
      { name: 'typed', label: 'Operating Profit is typed in, not calculated' },
    ],
  },
  answers: {
    title: 'Your one line to Dana',
    fields: [
      { type: 'select', name: 'region', label: 'Region that missed budget', placeholder: 'Choose a region…', options: REGIONS },
      { type: 'select', name: 'driver', label: 'What drove the miss', placeholder: 'Choose a driver…', options: DRIVER_OPTIONS },
    ],
    notePlaceholder: 'e.g. [Region] missed budget by X%, mostly [category].',
  },
  missing: (a) => (!a.task4.region || !a.task4.driver ? ['Task 4 answers in the panel'] : []),
  report: { cellName, noteTitle: 'Your note to Dana' },
};
