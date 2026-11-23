// Case 2 page definition: copy, panel and report labels. Spec: CASE-2-SPEC.md §2, §4.
import { generateCase2, VISIBLE_SEED, LINES, CAUSE_OPTIONS } from './generate.js';

const COL_LABEL = { B: 'Actual', C: 'Budget', D: 'Var $', E: 'Var %', F: 'Flag' };
const rowLine = (r) => (r === 10 ? 'Total' : LINES[r - 4]);

function cellName(addr) {
  if (addr === 'GL_Export!F') return 'GL_Export column F (Line)';
  if (addr === 'GL_Export!G') return 'GL_Export column G (In_Month)';
  if (addr === 'E20') return 'Total Latest Estimate (E20)';
  const m = /^([A-Z])(\d+)$/.exec(addr);
  if (!m) return addr;
  const r = Number(m[2]);
  if (r >= 14 && r <= 19 && m[1] === 'D') return `${LINES[r - 14]} Remaining Budget (${addr})`;
  if (r >= 4 && r <= 10 && COL_LABEL[m[1]]) return `${rowLine(r)} ${COL_LABEL[m[1]]} (${addr})`;
  return addr;
}

export const budgetVsActual = {
  id: 'case2',
  saveKey: 'bossbrief.case2.v1',
  limitSec: 30 * 60,
  caseLabel: 'Case 2 · Budget vs Actual Brief',
  eyebrow: 'Case 2 · FP&A Analyst',
  title: 'The Budget vs Actual Brief',
  managerFirst: 'Priya',
  shareText: '30-minute FP&A Excel case. Open on a laptop.',
  taskShape: 'tag, compare, fix, explain',
  startLede: "Your FP&A Director needs October's budget vs actual for tomorrow's business review. The GL export is messy, and the analyst who built the forecast is out. You have <strong>30 minutes</strong>.",
  startHint: "Don't delete or sort rows in <code>GL_Export</code> A–E. The hidden check <strong>changes the reporting month in B1</strong>, so build everything off B1.",
  visibleDataset: () => generateCase2(VISIBLE_SEED),
  loadImpl: () => import('./impl.js'),
  briefHtml: () => `
    <article class="mail">
      <dl class="mail-head">
        <div><dt>From</dt><dd>Priya Nair, FP&amp;A Director</dd></div>
        <div><dt>Subject</dt><dd>October BvA for tomorrow's business review</dd></div>
      </dl>
      <p>Hi, Leo is out today and I need the October budget vs actual for tomorrow morning. The GL export is in, but it's the usual mess.</p>
      <ol class="tasks">
        <li><strong>Tag the GL export</strong> in <code>GL_Export</code>: which P&amp;L line each row belongs to, and whether it's in the reporting month. If an account isn't in the chart of accounts, call it <code>Unmapped</code>.</li>
        <li><strong>Build the BvA</strong> in <code>BvA_Summary</code>: actual, budget, variance $ and %, and flag anything over <strong>both 10% and $5,000</strong> either way.</li>
        <li><strong>Check Leo's full-year outlook</strong> at the bottom. The total looks off to me.</li>
        <li><strong>Tell me</strong> which line is the biggest problem, what caused it, and how much is sitting in Unmapped.</li>
      </ol>
      <p>Use the reporting month in <code>B1</code> everywhere. We run this every month, so it has to work when I change that cell. Thanks, Priya</p>
    </article>
    <details class="rules" open>
      <summary>Rules</summary>
      <ul>
        <li>Use formulas. Typed-in numbers are marked as hard-coded.</li>
        <li>Don't delete, sort or retype rows in <code>GL_Export</code> A–E. Exclude rows with formulas.</li>
        <li>Helper columns go in <code>GL_Export</code> <strong>F–G</strong> as headed, one formula per column, filled down.</li>
        <li>Variance = <strong>Actual − Budget</strong> (positive = overspend). Var % = Var $ ÷ Budget.</li>
        <li>After you submit, your workbook is re-run on 3 hidden datasets, <strong>including different months</strong>. Leave B1 on October when you submit.</li>
      </ul>
    </details>`,
  checks: {
    title: "What was wrong in Leo's outlook?",
    hint: 'Tick everything that was wrong. Fix the cells in the workbook too.',
    items: [
      { name: 'decoyYtd', label: 'Prior YTD already includes this month' },
      { name: 'doubleMonth', label: "It counts this month's budget on top of its actual" },
      { name: 'decoyQuarterly', label: 'FY Budget adds up quarters, not months' },
      { name: 'missingLine', label: 'The total leaves out a line' },
    ],
  },
  answers: {
    title: 'Your answer to Priya',
    fields: [
      { type: 'select', name: 'line', label: 'Biggest problem line', placeholder: 'Choose a line…', options: LINES },
      { type: 'select', name: 'cause', label: 'What caused it', placeholder: 'Choose a cause…', options: CAUSE_OPTIONS },
      { type: 'number', name: 'unmapped', label: 'Amount sitting in Unmapped this month', placeholder: 'e.g. 1,250' },
    ],
    notePlaceholder: 'e.g. [Line] is X% over budget because …',
  },
  missing: (a) => (!a.task4.line || !a.task4.cause || !a.task4.unmapped ? ['Task 4 answers in the panel'] : []),
  report: {
    cellName,
    noteTitle: 'Your note to Priya',
  },
};
