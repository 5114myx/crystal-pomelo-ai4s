import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyModule,
  computeEffect,
  holmAdjust,
  kruskalWallis,
  mannWhitney,
  parseCsv,
  quantile,
  stringifyCsv,
} from './lib.mjs';

test('parseCsv handles quotes, escaped quotes, and CRLF', () => {
  const parsed = parseCsv('name,value,note\r\n"Ferulic, Acid",12,"quoted ""ok"""\r\n');
  assert.deepEqual(parsed, [{ name: 'Ferulic, Acid', value: '12', note: 'quoted "ok"' }]);
});

test('stringifyCsv round-trips problematic characters', () => {
  const rows = [{ name: 'A, B', value: '1', note: 'say "hi"' }];
  const csv = stringifyCsv(rows, ['name', 'value', 'note']);
  assert.deepEqual(parseCsv(csv), rows);
});

test('computeEffect calculates ratio, direction, and zero-safe pseudocount', () => {
  const ratio = computeEffect(100, 400);
  assert.equal(ratio.log2fc, 2);
  assert.equal(ratio.foldChange, 4);
  assert.equal(ratio.direction, 'Up');
  assert.equal(ratio.formula, 'log2(treatment/control)');

  const zeroSafe = computeEffect(0, 3);
  assert.equal(zeroSafe.formula, 'log2((treatment+1)/(control+1))');
  assert.equal(zeroSafe.log2fc, 2);
});

test('quantile uses linear interpolation', () => {
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(quantile([1, 2, 3, 4], 0.25), 1.75);
});

test('module keyword rules cover the four main evidence families', () => {
  assert.equal(classifyModule('Ferulic Acid'), 'phenylpropanoid_lignin');
  assert.equal(classifyModule('Kaempferol 3-O-robinobioside'), 'flavonoid');
  assert.equal(classifyModule('D-Glucose'), 'sugar_carbohydrate');
  assert.equal(classifyModule('LysoPC 18:1 (2n isomer)'), 'lipid_lipidlike');
  assert.equal(classifyModule('Succinic acid'), 'organic_acid');
});

test('Kruskal-Wallis matches the closed-form three-group example', () => {
  const result = kruskalWallis([
    { values: [1, 2, 3] },
    { values: [4, 5, 6] },
    { values: [7, 8, 9] },
  ]);
  assert.ok(Math.abs(result.h - 7.2) < 1e-10);
  assert.ok(Math.abs(result.pValue - Math.exp(-3.6)) < 1e-8);
  assert.equal(result.df, 2);
});

test('Mann-Whitney returns opposite rank-biserial directions for swapped groups', () => {
  const forward = mannWhitney([1, 2, 3], [4, 5, 6]);
  const reverse = mannWhitney([4, 5, 6], [1, 2, 3]);
  assert.equal(forward.rankBiserial, -1);
  assert.equal(reverse.rankBiserial, 1);
  assert.ok(forward.pValue > 0.05 && forward.pValue < 0.1);
});

test('Holm correction is monotonic and capped at one', () => {
  assert.deepEqual(holmAdjust([0.01, 0.04, 0.03]), [0.03, 0.06, 0.06]);
  const adjusted = holmAdjust([0.2, 0.6, 0.9]);
  assert.ok(Math.abs(adjusted[0] - 0.6) < 1e-12);
  assert.equal(adjusted[1], 1);
  assert.equal(adjusted[2], 1);
});
