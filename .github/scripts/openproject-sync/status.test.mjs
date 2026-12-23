import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextStatus } from './status.mjs';

test('moves forward in rank only', () => {
  assert.equal(nextStatus('New', 'In progress'), 'In progress');
  assert.equal(nextStatus('In Review', 'In progress'), null);
  assert.equal(nextStatus('New', 'Todo'), null);
  assert.equal(nextStatus('In Review', 'In Review'), null);
});

test('fails a review only from In progress or In Review', () => {
  assert.equal(nextStatus('In progress', 'Review Failed'), 'Review Failed');
  assert.equal(nextStatus('In Review', 'Review Failed'), 'Review Failed');
  assert.equal(nextStatus('New', 'Review Failed'), null);
  assert.equal(nextStatus('To Release', 'Review Failed'), null);
});

test('goes back to In progress only on rework', () => {
  assert.equal(nextStatus('In Review', 'In progress', { rework: true }), 'In progress');
  assert.equal(nextStatus('To Release', 'In progress', { rework: true }), null);
});

test('leaves Review Failed for review only on resubmit', () => {
  assert.equal(nextStatus('Review Failed', 'In Review'), null);
  assert.equal(nextStatus('Review Failed', 'In Review', { resubmit: true }), 'In Review');
  assert.equal(nextStatus('Review Failed', 'In progress'), null);
  assert.equal(nextStatus('Review Failed', 'In progress', { resubmit: true }), 'In progress');
  assert.equal(nextStatus('Review Failed', 'To Release'), 'To Release');
  assert.equal(nextStatus('Review Failed', 'Closed'), 'Closed');
});

test('never changes Closed or Rejected', () => {
  assert.equal(nextStatus('Closed', 'In progress', { rework: true }), null);
  assert.equal(nextStatus('Rejected', 'Closed'), null);
});
