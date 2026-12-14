import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createFake } from './fake.mjs';
import { followParent } from './parents.mjs';

let fake;

beforeEach(() => {
  fake = createFake();
  fake.add(1, 'New');
  fake.add(2, 'Closed', { parentId: 1 });
  fake.add(3, 'Rejected', { parentId: 1 });
});

const follow = (status) => followParent(fake.ctx, fake.tickets[2], status);

test('a started child starts its parent and grandparent', async () => {
  fake.add(4, 'Todo');
  fake.tickets[1].parentId = 4;
  await follow('In progress');
  assert.deepEqual([fake.tickets[1].status, fake.tickets[4].status], ['In progress', 'In progress']);
});

test('never moves the parent backward', async () => {
  fake.tickets[1].status = 'In Review';
  await follow('In progress');
  assert.deepEqual(fake.updates, []);
});

test('closes the parent when every child not rejected is closed', async () => {
  await follow('Closed');
  assert.equal(fake.tickets[1].status, 'Closed');
});

test('keeps the parent open while a child is open', async () => {
  fake.add(5, 'To Release', { parentId: 1 });
  await follow('Closed');
  assert.equal(fake.tickets[1].status, 'In progress');
});
