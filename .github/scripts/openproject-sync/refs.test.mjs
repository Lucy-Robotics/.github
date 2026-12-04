import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ticketsFor } from './refs.mjs';

test('the branch ticket wins over the body', () => {
  assert.deepEqual(ticketsFor('cma/#82/sync', 'OP#5'), [82]);
  assert.deepEqual(ticketsFor('refs/heads/mbo/#15/redis', null), [15]);
});

test('reads every body reference once and ignores bare numbers', () => {
  const body = 'OP#5, https://op.test/wp/6 https://op.test/projects/x/work_packages/7/activity OP#5 #8';
  assert.deepEqual(ticketsFor('feat/x', body), [5, 6, 7]);
});

test('finds nothing without a reference', () => {
  assert.deepEqual(ticketsFor('dev', null), []);
});
