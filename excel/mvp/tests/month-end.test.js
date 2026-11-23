import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCase, checkGuarantees, VISIBLE_SEED, REGIONS } from '../src/cases/month-end/generate.js';
import { reference, pnlFrom } from '../src/cases/month-end/reference.js';
import { score } from '../src/cases/month-end/score.js';

const ROW = { North: 2, South: 3, East: 4, West: 5, Total: 6 };
const COLS = { B: 'rev', C: 'cogs', D: 'gp', E: 'gm', F: 'budget', G: 'var' };

// Build an "extract" as if a candidate had answered with formulas.
function extractFrom(ds, { helpers, pnl, opex, op } = {}) {
  const ref = reference(ds);
  const h = helpers ?? ref.helpers;
  const p = pnl ?? pnlFrom(ds, h);
  const cells = {};
  for (const [reg, row] of Object.entries(ROW)) for (const [col, key] of Object.entries(COLS)) cells[`${col}${row}`] = { v: p[reg][key], f: `=${col}${row}formula` };
  cells.B13 = { v: opex ?? ref.totalOpex, f: '=SUM(B9:B12)' };
  cells.B14 = { v: op ?? p.Total.gp - (opex ?? ref.totalOpex), f: '=D6-B13' };
  return {
    G: h.map((x) => ({ v: x.G, f: '=PROPER(TRIM(C2))' })),
    H: h.map((x) => ({ v: x.H, f: '=XLOOKUP(D2,Products!A:A,Products!B:B)' })),
    I: h.map((x) => ({ v: x.I, f: '=AND(MONTH(B2)>=7,COUNTIF($A$2:A2,A2)=1)' })),
    pnl: cells,
  };
}

const hiddenSets = () => [11, 22, 33].map((s, i) => generateCase(s, { rows: [32, 48, 36][i] }));

function perfectSubmission() {
  const ds = generateCase(VISIBLE_SEED);
  const ref = reference(ds);
  return {
    ds,
    visible: extractFrom(ds),
    hidden: hiddenSets().map((h) => ({ ds: h, cells: extractFrom(h) })),
    tampered: false,
    task3: { freight: true, typed: true, decoyRent: false, decoySalaries: false },
    task4: { region: ref.missRegion, driver: ref.driver },
    elapsedSec: 900,
  };
}

test('generator: 1,000 seeds all satisfy the spec §7 guarantees', () => {
  for (let s = 1; s <= 1000; s++) {
    const ds = generateCase(s * 101);
    assert.deepEqual(checkGuarantees(ds), [], `seed ${s * 101}`);
    const ref = reference(ds);
    assert.equal(ref.missRegion, ds.missRegion);
    assert.equal(ref.driver, ds.driver);
  }
});

test('generator: visible dataset is deterministic and has all five kinds of mess', () => {
  const a = generateCase(VISIBLE_SEED), b = generateCase(VISIBLE_SEED);
  assert.deepEqual(a.raw, b.raw);
  assert.ok(a.raw.some((r) => r.region !== r.region.trim()));
  assert.equal(a.raw.filter((r) => typeof r.revenue === 'string').length, 2);
  assert.equal(new Set(a.raw.map((r) => r.invoice)).size, a.raw.length - 1);
  assert.ok(a.raw.some((r) => r.code !== r.code.toUpperCase()));
});

test('acceptance 1: perfect answer scores 100 and passes 3/3 hidden', () => {
  const r = score(perfectSubmission());
  assert.equal(r.total, 100, JSON.stringify(r.tasks));
  assert.equal(r.robust.passed, 3);
  assert.equal(r.band, 'Test-ready');
  assert.deepEqual(r.feedback, []);
});

test('acceptance 3: hard-coded East revenue gets 25% on that cell, D6 and fails hidden', () => {
  const sub = perfectSubmission();
  sub.visible.pnl.B4 = { v: sub.visible.pnl.B4.v, f: '' };
  sub.hidden.forEach((h) => { h.cells.pnl.B4 = { v: sub.visible.pnl.B4.v, f: '' }; });
  const r = score(sub);
  const b4 = r.cells.find((c) => c.addr === 'B4');
  assert.equal(b4.why, 'hard-coded');
  assert.ok(Math.abs(b4.pts - b4.max * 0.25) < 1e-9);
  assert.ok(r.feedback.some((f) => f.id === 'D6'));
  assert.equal(r.robust.passed, 0);
  assert.ok(r.robust.broken.includes('B4'));
  assert.equal(r.band, 'Borderline', 'high score but breaks on hidden data is capped');
});

test('acceptance 4: edited inputs skip the hidden re-run and cap credit at 60%', () => {
  const sub = perfectSubmission();
  sub.tampered = 'You edited the input rows.';
  const r = score(sub);
  assert.equal(r.robust.skipped, true);
  assert.ok(r.total < 100 && r.total > 50, String(r.total));
});

test('acceptance 5: no TRIM loses Task 1 G and gets 60% cascade credit downstream, with D1', () => {
  const sub = perfectSubmission();
  const ds = sub.ds;
  const ref = reference(ds);
  const helpers = ref.helpers.map((h, i) => ({ ...h, G: ds.raw[i].region })); // untrimmed
  sub.visible = extractFrom(ds, { helpers });
  sub.visible.G.forEach((c) => { c.f = '=C2'; });
  sub.hidden = sub.hidden.map((h) => {
    const hr = reference(h.ds);
    const hh = hr.helpers.map((x, i) => ({ ...x, G: h.ds.raw[i].region }));
    return { ds: h.ds, cells: extractFrom(h.ds, { helpers: hh }) };
  });
  const r = score(sub);
  const g = r.cells.find((c) => c.addr === 'Raw_Export!G');
  assert.ok(g.share < 0.9);
  const cascaded = r.cells.filter((c) => c.why === 'right method, wrong input from an earlier task');
  assert.ok(cascaded.length > 0, 'expected cascade credit');
  assert.ok(r.feedback.some((f) => f.id === 'D1'));
});

test('acceptance 6: AVERAGE for total margin triggers D7 and loses E6', () => {
  const sub = perfectSubmission();
  const p = sub.visible.pnl;
  const avg = REGIONS.reduce((s, reg) => s + p[`E${ROW[reg]}`].v, 0) / 4;
  p.E6 = { v: avg, f: '=AVERAGE(E2:E5)' };
  const r = score(sub);
  assert.ok(r.feedback.some((f) => f.id === 'D7'));
  assert.equal(r.cells.find((c) => c.addr === 'E6').pts, 0);
});

test('acceptance 7: approximate VLOOKUP triggers D5', () => {
  const sub = perfectSubmission();
  sub.visible.H.forEach((c) => { c.f = '=VLOOKUP(D2,Products!A:B,2)'; });
  assert.ok(score(sub).feedback.some((f) => f.id === 'D5'));
});

test('Task 3: leaving Sams double-counted Freight and typed OP triggers D8 and D9', () => {
  const sub = perfectSubmission();
  const ref = reference(sub.ds);
  sub.visible.pnl.B13 = { v: ref.totalOpex + sub.ds.opex.Freight, f: '=SUM(B9:B12)+B12' };
  sub.visible.pnl.B14 = { v: sub.ds.staleOP, f: '' };
  const r = score(sub);
  assert.ok(r.feedback.some((f) => f.id === 'D8'));
  assert.ok(r.feedback.some((f) => f.id === 'D9'));
  assert.ok(r.tasks[2].pts <= 4);
});

test('Task 4: wrong region consistent with own table gets 2 of 5', () => {
  const sub = perfectSubmission();
  const ref = reference(sub.ds);
  const other = REGIONS.find((r) => r !== ref.missRegion);
  for (const reg of REGIONS) sub.visible.pnl[`G${ROW[reg]}`].v = reg === other ? -0.2 : 0.01;
  sub.task4.region = other;
  const r = score(sub);
  assert.equal(r.cells.find((c) => c.addr === 'takeaway').pts, 2 + 5);
});

test('time: full marks at 20:00, zero at 25:00', () => {
  const a = perfectSubmission(); a.elapsedSec = 1200;
  const b = perfectSubmission(); b.elapsedSec = 1500;
  assert.equal(score(a).tasks[4].pts, 10);
  assert.equal(score(b).tasks[4].pts, 0);
});

test('time points scale with work done: an empty fast submission earns none', () => {
  const sub = perfectSubmission();
  const blank = { v: null, f: '' };
  for (const col of ['G', 'H', 'I']) sub.visible[col] = sub.visible[col].map(() => blank);
  for (const k of Object.keys(sub.visible.pnl)) sub.visible.pnl[k] = blank;
  sub.task3 = { freight: false, typed: false, decoyRent: false, decoySalaries: false };
  sub.task4 = { region: '', driver: '' };
  sub.elapsedSec = 1;
  const r = score(sub);
  assert.ok(r.tasks[4].pts < 1, `time pts ${r.tasks[4].pts}`);
  assert.equal(r.tasks[2].pts, 0, 'unticked decoys alone earn nothing');
  assert.equal(r.tasks[0].pts, 0, 'blank helper cells earn nothing');
  assert.equal(r.band, 'Not yet');
});
