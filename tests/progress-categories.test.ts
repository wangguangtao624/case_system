import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupProgressCases } from '../src/lib/progress-categories';

test('all 114 project cases appear once, including the 41 functional safety cases', () => {
  const cases = [
    ...Array.from({ length: 64 }, () => ({ moduleId: 1, testCategory: 'FW Function Test' })),
    ...Array.from({ length: 41 }, () => ({ moduleId: 7, testCategory: 'Function Safety Test' })),
    ...Array.from({ length: 9 }, () => ({ moduleId: 8, testCategory: 'FW Stress Test' })),
  ];
  const groups = groupProgressCases(cases);
  assert.equal(groups.function.length, 105);
  assert.equal(groups.function.filter(item => item.moduleId === 7).length, 41);
  assert.equal(groups.stress.length, 9);
  assert.equal(groups.other.length, 0);
  assert.equal(new Set(Object.values(groups).flat()).size, cases.length);
});

test('mixed categories preserve original values and keep unknown or blank cases visible', () => {
  const original = ['Function Test', ' FW   Functional Safety TEST ', 'Stress Test', '', null, 'custom'];
  const cases = original.map(testCategory => ({ moduleId: 1, testCategory }));
  const groups = groupProgressCases(cases);
  assert.deepEqual(groups.function, cases.slice(0, 2));
  assert.deepEqual(groups.stress, cases.slice(2, 3));
  assert.deepEqual(groups.other, cases.slice(3));
  assert.deepEqual(cases.map(item => item.testCategory), original);
});
