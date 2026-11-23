import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCase3, VISIBLE_SEED, CUSTOMERS, BUCKETS, RATES } from '../src/cases/ar-aging/generate.js';
import { reference, agingFrom, reserveFrom } from '../src/cases/ar-aging/reference.js';
import { score, ROW_OF, BUCKET_COLS, RES_ROW } from '../src/cases/ar-aging/score.js';

const f = (s) => `=${s}`;

/** An extract as if the candidate answered with formulas. Overrides plant a mistake. */
function extractFrom(ds, o = {}) {
  const ref = reference(ds);
  const helpers = ref.helpers.map((h, i) => ({ ...h, ...(o.helper?.(h, i, ds) || {}) }));
  const aging = agingFrom(ds, helpers.map((h) => h.H));
  const sum = { B1: { v: ds.asOf, f: '' } };
  for (const c of CUSTOMERS) {
    const r = ROW_OF[c];
    BUCKET_COLS.forEach((col, j) => { sum[`${col}${r}`] = { v: aging.grid[c][j], f: f('SUMIFS(...)') }; });
    sum[`G${r}`] = { v: aging.total[c], f: f(`SUM(B${r}:F${r})`) };
    sum[`H${r}`] = { v: o.pctOfGrand ? aging.grid[c][4] / aging.grand : aging.pct[c], f: f(`F${r}/G${r}`) };
  }
  BUCKET_COLS.forEach((col, j) => { sum[`${col}12`] = { v: aging.colTotal[j], f: f(`SUM(${col}4:${col}11)`) }; });
  sum.G12 = { v: aging.grand, f: f('SUM(G4:G11)') };
  sum.H12 = { v: aging.grandPct, f: f('F12/G12') };
  const res = reserveFrom(aging.colTotal);
  RES_ROW.forEach((r, j) => {
    sum[`B${r}`] = { v: aging.colTotal[j], f: f(`${BUCKET_COLS[j]}12`) };
    sum[`C${r}`] = { v: RATES[j], f: '' };
    sum[`D${r}`] = { v: res.reserve[j], f: f(`B${r}*C${r}`) };
  });
  if (o.tom) {
    sum.D18 = { v: o.tomTyped, f: '' };
    sum.D21 = { v: aging.colTotal[4] * RATES[3], f: f('B21*C20') };
  }
  const d = RES_ROW.reduce((s, r) => s + sum[`D${r}`].v, 0);
  sum.D22 = { v: d, f: f('SUM(D17:D21)') };
  const fG = o.gFormula ?? f('Aging_Summary!$B$1-F2');
  return {
    F: helpers.map((h) => ({ v: h.F, f: o.fFormula ?? f('C2+XLOOKUP(TRIM(D2),Terms!A:A,Terms!B:B)') })),
    G: helpers.map((h) => ({ v: h.G, f: fG })),
    H: helpers.map((h) => ({ v: h.H, f: f('IF(G2<=0,"Current",...)') })),
    sum,
  };
}

const PLAN = [[11, { y: 2026, m: 11 }, 50], [22, { y: 2026, m: 6 }, 55], [33, { y: 2026, m: 10 }, 90]];
const hiddenSets = () => PLAN.map(([s, asOf, rows]) => generateCase3(s, { asOf, rows }));

function perfect() {
  const ds = generateCase3(VISIBLE_SEED);
  const ref = reference(ds);
  return {
    ds,
    visible: extractFrom(ds),
    hidden: hiddenSets().map((h) => ({ ds: h, cells: extractFrom(h) })),
    tampered: false,
    task3: { wrongRate: true, typed: true, decoyCurrent: false, decoyCredits: false },
    task4: { customer: ref.answerCustomer, over90: ref.over90.toLocaleString('en-US') },
    elapsedSec: 1200,
  };
}
const ids = (r) => r.feedback.map((x) => x.id);

test('case 3: perfect answer scores 100 and passes 3/3 hidden', () => {
  const r = score(perfect());
  assert.equal(r.total, 100, JSON.stringify(r.tasks));
  assert.equal(r.robust.passed, 3);
  assert.equal(r.band, 'Test-ready');
  assert.deepEqual(r.feedback, []);
});

test('case 3: MAX(0, …) for Days_Past_Due is accepted', () => {
  const sub = perfect();
  const clamp = (h) => ({ G: Math.max(0, h.G) });
  sub.visible = extractFrom(sub.ds, { helper: clamp });
  sub.hidden = sub.hidden.map((h) => ({ ...h, cells: extractFrom(h.ds, { helper: clamp }) }));
  assert.equal(score(sub).total, 100);
});

test('case 3: an empty submission scores 0', () => {
  const sub = perfect();
  const blank = { v: null, f: '' };
  const empty = (x) => ({ F: x.F.map(() => blank), G: x.G.map(() => blank), H: x.H.map(() => blank), sum: Object.fromEntries(Object.keys(x.sum).map((k) => [k, blank])) });
  sub.visible = empty(sub.visible);
  sub.hidden = sub.hidden.map((h) => ({ ...h, cells: empty(h.cells) }));
  sub.task3 = { wrongRate: false, typed: false, decoyCurrent: false, decoyCredits: false };
  sub.task4 = { customer: '', over90: '' };
  sub.elapsedSec = 60;
  const r = score(sub);
  assert.equal(r.total, 0, r.tasks.map((t) => `${t.id}:${t.pts}`).join(' '));
});

test('case 3: no TRIM loses the trailing-space rows, cascades downstream and triggers A1', () => {
  const sub = perfect();
  const noTrim = (h, i, ds) => (ds.rows[i].terms.endsWith(' ') ? { F: '#N/A', G: '#N/A', H: '#N/A' } : {});
  sub.visible = extractFrom(sub.ds, { helper: noTrim });
  sub.hidden = sub.hidden.map((h) => ({ ...h, cells: extractFrom(h.ds, { helper: noTrim }) }));
  const r = score(sub);
  assert.ok(ids(r).includes('A1'), ids(r).join());
  assert.equal(r.robust.passed, 0);
  assert.ok(r.cells.some((c) => c.task === 2 && c.why === 'right method, wrong input from an earlier task'));
  assert.ok(r.total < 90 && r.total > 50, `total ${r.total}`);
});

test('case 3: boundary off-by-one (< instead of <=) triggers A2', () => {
  const sub = perfect();
  const strict = (h) => (h.G > 0 && h.G % 30 === 0 && h.G <= 90 ? { H: BUCKETS[BUCKETS.indexOf(h.H) + 1] } : {});
  sub.visible = extractFrom(sub.ds, { helper: strict });
  sub.hidden = sub.hidden.map((h) => ({ ...h, cells: extractFrom(h.ds, { helper: strict }) }));
  const r = score(sub);
  assert.ok(ids(r).includes('A2'), ids(r).join());
  assert.ok(r.tasks[0].pts < 20);
});

test('case 3: TODAY() triggers A3 and fails hidden data', () => {
  const sub = perfect();
  const today = 46349; // 2026-11-23
  const t = (h, i, ds) => { const G = today - h.F; return { G, H: BUCKETS[G <= 0 ? 0 : G <= 30 ? 1 : G <= 60 ? 2 : G <= 90 ? 3 : 4] }; };
  sub.visible = extractFrom(sub.ds, { helper: t, gFormula: '=TODAY()-F2' });
  sub.hidden = sub.hidden.map((h) => ({ ...h, cells: extractFrom(h.ds, { helper: t, gFormula: '=TODAY()-F2' }) }));
  const r = score(sub);
  assert.ok(ids(r).includes('A3'), ids(r).join());
  assert.ok(!ids(r).includes('A4'));
  assert.equal(r.robust.passed, 0);
});

test('case 3: typed as-of date passes only the same-date hidden set and triggers A4', () => {
  const sub = perfect();
  const fixedAsOf = sub.ds.asOf;
  const typed = (h, i, ds) => { const G = fixedAsOf - h.F; return { G, H: BUCKETS[G <= 0 ? 0 : G <= 30 ? 1 : G <= 60 ? 2 : G <= 90 ? 3 : 4] }; };
  sub.hidden = sub.hidden.map((h) => ({ ...h, cells: extractFrom(h.ds, { helper: typed, gFormula: '=DATE(2026,10,31)-F2' }) }));
  sub.visible = extractFrom(sub.ds, { gFormula: '=DATE(2026,10,31)-F2' });
  const r = score(sub);
  assert.equal(r.robust.passed, 1);
  assert.ok(ids(r).includes('A4'), ids(r).join());
  assert.equal(r.band, 'Borderline');
});

test("case 3: leaving Tom's reserve as is triggers A7 and A8 and loses Task 3", () => {
  const sub = perfect();
  const tomTyped = reference(sub.ds).tomTyped;
  sub.visible = extractFrom(sub.ds, { tom: true, tomTyped });
  sub.hidden = sub.hidden.map((h) => ({ ...h, cells: extractFrom(h.ds, { tom: true, tomTyped }) }));
  sub.task3 = { wrongRate: false, typed: false, decoyCurrent: false, decoyCredits: false };
  const r = score(sub);
  assert.ok(ids(r).includes('A7') && ids(r).includes('A8'), ids(r).join());
  assert.equal(r.tasks[2].pts, 0, `task3 ${r.tasks[2].pts}`);
  assert.equal(r.robust.passed, 0);
});

test('case 3: % Over 90 over the grand total triggers A6', () => {
  const sub = perfect();
  sub.visible = extractFrom(sub.ds, { pctOfGrand: true });
  const r = score(sub);
  assert.ok(ids(r).includes('A6'), ids(r).join());
});

test('case 3: picking the decoy customer triggers A9; own-table leader gets 2', () => {
  const sub = perfect();
  sub.task4 = { ...sub.task4, customer: sub.ds.roles.decoy };
  const r = score(sub);
  assert.ok(ids(r).includes('A9'));
  assert.equal(r.tasks[3].pts, 5);
});

test('case 3: typed summary cells are hard-coded and fail hidden data', () => {
  const sub = perfect();
  for (const k of Object.keys(sub.visible.sum)) if (/^[B-F](4|5|6)$/.test(k)) sub.visible.sum[k] = { ...sub.visible.sum[k], f: '' };
  for (const h of sub.hidden) for (const k of Object.keys(h.cells.sum)) if (/^[B-F](4|5|6)$/.test(k)) h.cells.sum[k] = { v: sub.visible.sum[k].v, f: '' };
  const r = score(sub);
  assert.ok(ids(r).includes('A11'), ids(r).join());
  assert.equal(r.robust.passed, 0);
});

test("case 3: Tom's untouched reserve on an empty summary earns nothing in Task 3", () => {
  const sub = perfect();
  const blank = { v: null, f: '' };
  for (const k of Object.keys(sub.visible.sum)) if (k !== 'B1') sub.visible.sum[k] = blank;
  sub.visible.sum.D18 = { v: 1351.74, f: '' };
  sub.visible.sum.D21 = { v: 0, f: '=B21*C20' };
  sub.visible.sum.D22 = { v: 1351.74, f: '=SUM(D17:D21)' };
  sub.task3 = { wrongRate: false, typed: false, decoyCurrent: false, decoyCredits: false };
  assert.equal(score(sub).tasks[2].pts, 0);
});
