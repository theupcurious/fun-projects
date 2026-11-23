// Case 3 page definition: copy, panel and report labels. Spec: CASE-3-SPEC.md.
import { generateCase3, VISIBLE_SEED, CUSTOMERS, BUCKETS } from './generate.js';

const COL_LABEL = { B: BUCKETS[0], C: BUCKETS[1], D: BUCKETS[2], E: BUCKETS[3], F: BUCKETS[4], G: 'Total', H: '% Over 90' };
const HELPER = { F: 'Due_Date', G: 'Days_Past_Due', H: 'Bucket' };

function cellName(addr) {
  const h = /^AR_Open!([FGH])$/.exec(addr);
  if (h) return `AR_Open column ${h[1]} (${HELPER[h[1]]})`;
  if (addr === 'D22') return 'Total reserve (D22)';
  const m = /^([A-Z])(\d+)$/.exec(addr);
  if (!m) return addr;
  const r = Number(m[2]);
  if (r >= 17 && r <= 21 && m[1] === 'D') return `${BUCKETS[r - 17]} reserve (${addr})`;
  if (r >= 4 && r <= 12 && COL_LABEL[m[1]]) return `${r === 12 ? 'Total' : CUSTOMERS[r - 4]} ${COL_LABEL[m[1]]} (${addr})`;
  return addr;
}

export const arAging = {
  id: 'case3',
  saveKey: 'bossbrief.case3.v1',
  limitSec: 30 * 60,
  caseLabel: 'Case 3 · AR Aging Brief',
  eyebrow: 'Case 3 · Accounting / AR',
  title: 'The AR Aging Brief',
  managerFirst: 'Marcus',
  shareText: '30-minute AR aging Excel case. Open on a laptop.',
  taskShape: 'age, summarise, fix, explain',
  startLede: "Your Controller needs the month-end AR aging and a bad-debt reserve before the credit meeting. The open-items list is messy, and the reserve was built by someone who's on leave. You have <strong>30 minutes</strong>.",
  startHint: "Don't delete or sort rows in <code>AR_Open</code> A–E. The hidden check <strong>changes the as-of date in B1</strong>, so age everything off B1, not today's date.",
  visibleDataset: () => generateCase3(VISIBLE_SEED),
  loadImpl: () => import('./impl.js'),
  briefHtml: () => `
    <article class="mail">
      <dl class="mail-head">
        <div><dt>From</dt><dd>Marcus Reid, Controller</dd></div>
        <div><dt>Subject</dt><dd>October AR aging before the credit meeting</dd></div>
      </dl>
      <p>Hi, the open-items list for October 31 is in. I need the aging and the reserve for the credit meeting this afternoon.</p>
      <ol class="tasks">
        <li><strong>Age the open items</strong> in <code>AR_Open</code>: due date (invoice date + the days for its terms in <code>Terms</code>), days past due as of <code>Aging_Summary!B1</code>, and a bucket.</li>
        <li><strong>Build the aging</strong> in <code>Aging_Summary</code>: each customer by bucket, a total, and the % of each customer's balance that's over 90 days.</li>
        <li><strong>Check Tom's bad-debt reserve</strong> at the bottom. He built it last quarter and it feels light to me.</li>
        <li><strong>Tell me</strong> who goes on credit hold (the most money over 90 days) and how much of our AR is over 90 in total.</li>
      </ol>
      <p>We run this every month-end, so it has to work when I change the date in B1. Thanks, Marcus</p>
    </article>
    <details class="rules" open>
      <summary>Rules</summary>
      <ul>
        <li>Use formulas. Typed-in numbers are marked as hard-coded.</li>
        <li>Don't delete, sort or retype rows in <code>AR_Open</code> A–E.</li>
        <li>Helper columns go in <code>AR_Open</code> <strong>F–H</strong> as headed, one formula per column, filled down.</li>
        <li>Days past due = <strong>B1 − Due_Date</strong>. Buckets: <code>Current</code> (not yet due), <code>1-30 days</code>, <code>31-60 days</code>, <code>61-90 days</code>, <code>Over 90</code>. Use the labels exactly as in row 3 of the summary.</li>
        <li>Credit notes (negative balances) age like any other item.</li>
        <li>After you submit, your workbook is re-run on 3 hidden datasets, <strong>including different as-of dates</strong>. Leave B1 on October 31 when you submit.</li>
      </ul>
    </details>`,
  checks: {
    title: "What was wrong in Tom's reserve?",
    hint: 'Tick everything that was wrong. Fix the cells in the workbook too.',
    items: [
      { name: 'decoyCurrent', label: "Current balances shouldn't carry a reserve" },
      { name: 'wrongRate', label: 'Over 90 is reserved at the 61-90 rate' },
      { name: 'decoyCredits', label: 'Credit notes should be left out of the reserve' },
      { name: 'typed', label: 'The 1-30 days reserve is a typed number' },
    ],
  },
  answers: {
    title: 'Your answer to Marcus',
    fields: [
      { type: 'select', name: 'customer', label: 'Put on credit hold', placeholder: 'Choose a customer…', options: CUSTOMERS },
      { type: 'number', name: 'over90', label: 'Total AR over 90 days', placeholder: 'e.g. 12,500' },
    ],
    notePlaceholder: 'e.g. [Customer] has $X over 90 days, mostly …',
  },
  missing: (a) => (!a.task4.customer || !a.task4.over90 ? ['Task 4 answers in the panel'] : []),
  report: {
    cellName,
    noteTitle: 'Your note to Marcus',
  },
};
