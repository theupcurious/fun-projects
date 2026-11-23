import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCase2, VISIBLE_SEED, LINES } from '../src/cases/budget-vs-actual/generate.js';
import { reference, bvaFrom } from '../src/cases/budget-vs-actual/reference.js';
import { score, ROW_OF, LEO_ROW } from '../src/cases/budget-vs-actual/score.js';

const f = (s) => `=${s}`;

/** An extract as if the candidate answered with formulas. Overrides let a test plant a mistake. */
function extractFrom(ds, o = {}) {
  const ref = reference(ds);
  const helpers = o.helpers ?? ref.helpers;
  const rows = o.rows ?? bvaFrom(ds, helpers).rows;
  const bva = {};
  for (const l of LINES) {
    const r = ROW_OF[l], x = rows[l];
    bva[`B${r}`] = { v: x.actual, f: f('SUMIFS(...)') };
    bva[`C${r}`] = { v: o.budget?.[l] ?? x.budget, f: f('INDEX(...)') };
    const d = x.actual - (o.budget?.[l] ?? x.budget);
    bva[`D${r}`] = { v: d, f: f(`B${r}-C${r}`) };
    bva[`E${r}`] = { v: o.pct?.[l] ?? d / (o.budget?.[l] ?? x.budget), f: f(`D${r}/C${r}`) };
    bva[`F${r}`] = { v: o.flag?.[l] ?? (Math.abs(d / x.budget) > 0.1 && Math.abs(d) > 5000), f: f('AND(...)') };
  }
  const t = LINES.reduce((a, l) => ({ b: a.b + num(bva[`B${ROW_OF[l]}`]), c: a.c + num(bva[`C${ROW_OF[l]}`]) }), { b: 0, c: 0 });
  bva.B10 = { v: t.b, f: f('SUM(B4:B9)') }; bva.C10 = { v: t.c, f: f('SUM(C4:C9)') };
  bva.D10 = { v: t.b - t.c, f: f('B10-C10') }; bva.E10 = { v: (t.b - t.c) / t.c, f: f('D10/C10') };
  let le = 0;
  for (const l of LINES) {
    const r = LEO_ROW[l];
    const rem = o.remaining?.[l] ?? ref.remaining[l];
    bva[`D${r}`] = { v: rem, f: o.remainingFormula ?? f('SUMIFS(Budget!...,">"&$B$1)') };
    const e = ds.priorYtd[l] + rows[l].actual + rem;
    bva[`E${r}`] = { v: e, f: f(`B${r}+C${r}+D${r}`) };
    le += e;
  }
  bva.E20 = { v: o.e20 ?? le, f: f('SUM(E14:E19)') };
  return {
    F: helpers.map((h) => ({ v: h.F, f: f('IFERROR(XLOOKUP(--C2,...),"Unmapped")') })),
    G: helpers.map((h) => ({ v: h.G, f: f('AND(A2>=$B$1,A2<=EOMONTH($B$1,0))') })),
    bva,
  };
}
const num = (c) => Number(c.v);

const hiddenSets = () => [[11, 11, 50], [22, 6, 55], [33, 10, 90]].map(([s, month, rows]) => generateCase2(s, { month, rows }));

function perfect() {
  const ds = generateCase2(VISIBLE_SEED);
  const ref = reference(ds);
  return {
    ds,
    visible: extractFrom(ds),
    hidden: hiddenSets().map((h) => ({ ds: h, cells: extractFrom(h) })),
    tampered: false,
    task3: { doubleMonth: true, missingLine: true, decoyYtd: false, decoyQuarterly: false },
    task4: { line: ref.answerLine, cause: ref.cause, unmapped: String(ref.unmapped) },
    elapsedSec: 1200,
  };
}
const ids = (r) => r.feedback.map((x) => x.id);

test('case 2 acceptance 1: perfect submission scores 100 and passes 3/3', () => {
  const r = score(perfect());
  assert.equal(r.total, 100, JSON.stringify(r.tasks));
  assert.equal(r.robust.passed, 3);
  assert.equal(r.band, 'Test-ready');
  assert.deepEqual(r.feedback, []);
});

test('case 2 acceptance 3: budget hard-wired to October breaks on Nov/Jun data (E4)', () => {
  const sub = perfect();
  sub.hidden = sub.hidden.map((h) => ({ ...h, cells: extractFrom(h.ds, { budget: Object.fromEntries(LINES.map((l) => [l, h.ds.budget[l][9]])) }) }));
  const r = score(sub);
  assert.ok(ids(r).includes('E4'), ids(r).join());
  assert.equal(r.robust.passed, 1, 'only the October hidden set survives');
  assert.equal(r.band, 'Borderline');
  assert.ok(r.robust.details.some((d) => d.includes('November')));
});

test('case 2 acceptance 4: no text conversion mislabels rows, cascades, and flags E1', () => {
  const sub = perfect();
  const ds = sub.ds, ref = reference(ds);
  const helpers = ref.helpers.map((h, i) => (typeof ds.gl[i].account === 'string' ? { ...h, F: 'Unmapped' } : h));
  sub.visible = extractFrom(ds, { helpers });
  const r = score(sub);
  assert.ok(ids(r).includes('E1'), ids(r).join());
  assert.ok(r.cells.some((c) => c.task === 2 && c.why.startsWith('right method')), 'cascade credit');
  assert.ok(r.tasks[0].pts < 20);
});

test('case 2 acceptance 5: dropping negative amounts flags E2', () => {
  const sub = perfect();
  const ds = sub.ds, ref = reference(ds);
  const rows = structuredClone(bvaFrom(ds, ref.helpers).rows);
  const neg = ds.gl.reduce((s, r, i) => s + (r.amount < 0 && ref.helpers[i].F === ds.pairLine ? r.amount : 0), 0);
  rows[ds.pairLine].actual -= neg;
  sub.visible = extractFrom(ds, { rows });
  assert.ok(ids(score(sub)).includes('E2'));
});

test('case 2 acceptance 6: flag with OR and no ABS gives E7 and E8', () => {
  const sub = perfect();
  const { favourable, small } = sub.ds.roles;
  sub.visible = extractFrom(sub.ds, { flag: { [favourable]: false, [small]: true } });
  const r = score(sub);
  assert.ok(ids(r).includes('E7') && ids(r).includes('E8'), ids(r).join());
});

test("case 2 acceptance 7: Leo's range left as Oct-Dec gives E9; fixed only for October breaks on hidden", () => {
  const sub = perfect();
  const ref = reference(sub.ds);
  sub.visible = extractFrom(sub.ds, { remaining: ref.leoRemaining });
  assert.ok(ids(score(sub)).includes('E9'));

  const sub2 = perfect();
  sub2.visible = extractFrom(sub2.ds, { remainingFormula: '=SUM(Budget!L2:M2)' });
  sub2.hidden = sub2.hidden.map((h) => ({ ...h, cells: extractFrom(h.ds, { remaining: Object.fromEntries(LINES.map((l) => [l, h.ds.budget[l][10] + h.ds.budget[l][11]])) }) }));
  const r2 = score(sub2);
  assert.ok(r2.cells.filter((c) => /^D1[4-9]$/.test(c.addr)).every((c) => c.why === 'breaks on hidden data'));
  assert.ok(ids(r2).includes('E9'));
});

test('case 2: total that leaves out Rent gives E10', () => {
  const sub = perfect();
  const ref = reference(sub.ds);
  sub.visible = extractFrom(sub.ds, { e20: ref.leTotal - ref.le.Rent });
  assert.ok(ids(score(sub)).includes('E10'));
});

test('case 2: task 4 scoring, unmapped parsing and evidence feedback', () => {
  const sub = perfect();
  const ref = reference(sub.ds);
  sub.task4 = { line: ref.answerLine, cause: 'Budget phasing', unmapped: `$${ref.unmapped.toLocaleString('en-US')}` };
  const r = score(sub);
  assert.equal(r.cells.find((c) => c.addr === 'answers').pts, 6);
  assert.ok(ids(r).includes('E15'));
});

test('case 2: blank submission is Not yet with no time points', () => {
  const sub = perfect();
  const blank = { v: null, f: '' };
  sub.visible = { F: sub.visible.F.map(() => blank), G: sub.visible.G.map(() => blank), bva: {} };
  sub.task3 = { doubleMonth: false, missingLine: false, decoyYtd: false, decoyQuarterly: false };
  sub.task4 = { line: '', cause: '', unmapped: '' };
  sub.elapsedSec = 5;
  const r = score(sub);
  assert.equal(r.band, 'Not yet');
  assert.ok(r.tasks[4].pts < 1);
});

test('an empty submission scores 0: blank flags and unticked decoys earn nothing', () => {
  const sub = perfect();
  const blank = { v: null, f: '' };
  sub.visible.F = sub.visible.F.map(() => blank);
  sub.visible.G = sub.visible.G.map(() => blank);
  for (const k of Object.keys(sub.visible.bva)) sub.visible.bva[k] = blank;
  for (const h of sub.hidden) {
    h.cells.F = h.cells.F.map(() => blank); h.cells.G = h.cells.G.map(() => blank);
    for (const k of Object.keys(h.cells.bva)) h.cells.bva[k] = blank;
  }
  sub.task3 = { doubleMonth: false, missingLine: false, decoyYtd: false, decoyQuarterly: false };
  sub.task4 = { line: '', cause: '', unmapped: '' };
  sub.elapsedSec = 60;
  const r = score(sub);
  assert.equal(r.total, 0, r.tasks.map((t) => `${t.id}:${t.pts}`).join(' '));
  assert.ok(!ids(r).includes('E12'), 'blank cells are not "typed in"');
});
