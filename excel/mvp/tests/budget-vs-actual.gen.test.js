import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCase2, checkGuarantees, VISIBLE_SEED, VISIBLE_MONTH, LINES } from '../src/cases/budget-vs-actual/generate.js';
import { reference } from '../src/cases/budget-vs-actual/reference.js';

test('case 2 generator: 1,000 seeds x 3 months satisfy the spec §6 guarantees', () => {
  for (let s = 1; s <= 1000; s++) {
    for (const [month, rows] of [[10, 55], [11, 50], [6, 90]]) {
      const ds = generateCase2(s * 97, { month, rows });
      assert.deepEqual(checkGuarantees(ds), [], `seed ${s * 97} month ${month}`);
      const ref = reference(ds);
      assert.equal(ref.answerLine, ds.roles.answer, `answer line seed ${s * 97}`);
    }
  }
});

test('case 2 generator: visible dataset is deterministic and has every trap', () => {
  const a = generateCase2(VISIBLE_SEED), b = generateCase2(VISIBLE_SEED);
  assert.deepEqual(a.gl, b.gl);
  assert.equal(a.month, VISIBLE_MONTH);
  assert.ok(a.gl.length >= 45 && a.gl.length <= 70, `rows ${a.gl.length}`);
  assert.ok(a.gl.some((r) => typeof r.account === 'string'), 'text accounts');
  assert.ok(a.gl.some((r) => r.amount < 0), 'a reversal');
  const ref = reference(a);
  assert.ok(ref.unmapped >= 1000 && ref.unmapped <= 4000);
  assert.equal(ref.helpers.filter((h) => !h.G).length, 2, 'two late postings');
  assert.equal(LINES.filter((l) => ref.bva[l].flag).length, 2, 'two flagged lines');
});

test('case 2 reference: Leo planted error A double counts the reporting month in October', () => {
  const ds = generateCase2(VISIBLE_SEED);
  const ref = reference(ds);
  for (const l of LINES) assert.equal(ref.leoRemaining[l] - ref.remaining[l], ds.budget[l][9]);
});
