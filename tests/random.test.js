import test from 'node:test';
import assert from 'node:assert/strict';
import { cryptoRandomInt, getPageForIndex, pickRandomItem } from '../src/lib/random.js';

test('cryptoRandomInt rejects invalid upper bounds', () => {
  for (const invalid of [0, -1, -100, 1.5, NaN, Infinity, 0x100000000]) {
    assert.throws(() => cryptoRandomInt(invalid), RangeError);
  }
});

test('cryptoRandomInt returns 0 when maxExclusive is 1', () => {
  for (let i = 0; i < 20; i += 1) {
    assert.equal(cryptoRandomInt(1), 0);
  }
});

test('cryptoRandomInt stays within [0, maxExclusive)', () => {
  const max = 17;
  for (let i = 0; i < 500; i += 1) {
    const val = cryptoRandomInt(max);
    assert.ok(Number.isInteger(val));
    assert.ok(val >= 0 && val < max);
  }
});

test('cryptoRandomInt produces a uniform distribution (chi-square check)', () => {
  const buckets = 10;
  const trials = 20000;
  const counts = new Array(buckets).fill(0);

  for (let i = 0; i < trials; i += 1) {
    counts[cryptoRandomInt(buckets)] += 1;
  }

  const expected = trials / buckets;
  const chiSquare = counts.reduce((sum, c) => sum + ((c - expected) ** 2) / expected, 0);
  // With df = 9, critical value at p = 0.0001 is ~33.7; uniform CSPRNG stays well below
  assert.ok(chiSquare < 33.7, `chi-square too high: ${chiSquare}`);
});

test('pickRandomItem handles empty, single, and multi-item arrays', () => {
  assert.equal(pickRandomItem([]), null);
  assert.equal(pickRandomItem(null), null);

  const single = [{ id: 'a' }];
  assert.deepEqual(pickRandomItem(single), { item: { id: 'a' }, index: 0 });

  const many = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const picked = pickRandomItem(many);
  assert.ok(picked !== null);
  assert.ok(picked.index >= 0 && picked.index < many.length);
  assert.equal(picked.item, many[picked.index]);
});

test('getPageForIndex computes 1-based page numbers safely', () => {
  assert.equal(getPageForIndex(0, 20), 1);
  assert.equal(getPageForIndex(19, 20), 1);
  assert.equal(getPageForIndex(20, 20), 2);
  assert.equal(getPageForIndex(45, 20), 3);
  assert.equal(getPageForIndex(-1, 20), 1);
  assert.equal(getPageForIndex(5, 0), 1);
});
