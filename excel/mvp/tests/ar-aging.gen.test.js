import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCase3, tryGenerate, checkGuarantees, VISIBLE_SEED, CUSTOMERS, BUCKETS } from '../src/cases/ar-aging/generate.js';
import { reference } from '../src/cases/ar-aging/reference.js';

const PLANS = [[{ y: 2026, m: 10 }, 55], [{ y: 2026, m: 11 }, 50], [{ y: 2026, m: 6 }, 55], [{ y: 2026, m: 10 }, 90]];

test('case 3 generator: 1,000 seeds x 4 plans satisfy the spec §5 guarantees', () => {
  for (let s = 1; s <= 1000; s++) {
    for (const [asOf, rows] of PLANS) {
      const ds = generateCase3(s * 97, { asOf, rows });
      assert.deepEqual(checkGuarantees(ds), [], `seed ${s * 97}`);
      const ref = reference(ds);
      assert.equal(ref.answerCustomer, ds.roles.answer, `answer seed ${s * 97}`);
      assert.ok(Math.abs(ds.rows.length - rows) <= 8, `rows ${ds.rows.length} vs ${rows}`);
    }
  }
});

test('case 3 generator: first-try success rate is reasonable', () => {
  let ok = 0;
  for (let s = 1; s <= 500; s++) { const ds = tryGenerate(s); if (ds && !checkGuarantees(ds).length) ok++; }
  assert.ok(ok / 500 > 0.25, `first-try ${ok / 500}`);
});

test('case 3 generator: visible dataset is deterministic and has every trap', () => {
  const a = generateCase3(VISIBLE_SEED), b = generateCase3(VISIBLE_SEED);
  assert.deepEqual(a.rows, b.rows);
  assert.ok(a.rows.some((r) => r.terms.endsWith(' ')), 'trailing-space terms');
  assert.ok(a.rows.some((r) => r.terms === r.terms.toUpperCase()), 'upper-case terms');
  assert.ok(a.rows.some((r) => r.amount < 0 && r.invoice.startsWith('CN-')), 'credit notes');
  assert.ok(a.rows.some((r) => r.terms === 'Due on receipt'), 'due on receipt');
  const ref = reference(a);
  const dpds = new Set(ref.helpers.map((h) => h.G));
  for (const d of [30, 31, 60, 61, 90, 91]) assert.ok(dpds.has(d), `boundary ${d}`);
  assert.equal(new Set(a.rows.map((r) => r.customer)).size, CUSTOMERS.length, 'every customer has rows');
  assert.notEqual(ref.answerCustomer, a.roles.decoy);
  assert.ok(Math.abs(ref.aging.grand - a.rows.reduce((s, r) => s + r.amount, 0)) < 1e-6, 'grid adds up');
  assert.equal(BUCKETS.length, 5);
});
