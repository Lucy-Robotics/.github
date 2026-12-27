import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createFake, pullRequest } from './fake.mjs';
import { handle } from './handlers.mjs';

let fake;

beforeEach(() => {
  fake = createFake();
  fake.add(82, 'New');
});

const status = (id = 82) => fake.tickets[id].status;
const push = (extra) => handle(fake.ctx, 'push', { ref: 'refs/heads/cma/#82/x', sender: { login: 'cma' }, ...extra });
const pr = (action, extra) => handle(fake.ctx, 'pull_request', { action, pull_request: pullRequest(extra) });
const merge = (base, head = 'cma/#82/sync') =>
  pr('closed', { merged: true, base: { ref: base }, head: { ref: head } });

test('a push starts and assigns the ticket', async () => {
  await push();
  assert.deepEqual(fake.updates, [[82, { status: 'In progress', assigneeId: 7 }]]);
});

test('a push keeps the assignee and ignores unmapped users', async () => {
  fake.tickets[82].assigneeId = 3;
  await push();
  fake.add(83, 'New');
  await push({ ref: 'refs/heads/cma/#83/x', sender: { login: 'other' } });
  assert.equal(fake.tickets[82].assigneeId, 3);
  assert.equal(fake.tickets[83].assigneeId, null);
});

test('ignores deletions, tags and long lived branches', async () => {
  await push({ deleted: true });
  await push({ ref: 'refs/heads/dev' });
  await push({ ref: 'refs/heads/master' });
  await push({ ref: 'refs/tags/v1' });
  assert.deepEqual([fake.updates, fake.logs], [[], []]);
});

test('warns once when there is no ticket', async () => {
  await push({ ref: 'refs/heads/feat' });
  assert.equal(fake.logs.length, 1);
  assert.match(fake.logs[0], /^::warning::/);
});

test('a draft pull request starts and a ready one asks for review', async () => {
  await pr('opened', { draft: true });
  assert.equal(status(), 'In progress');
  await pr('ready_for_review');
  assert.equal(status(), 'In Review');
  await pr('converted_to_draft');
  assert.equal(status(), 'In progress');
});

test('review waits for another draft naming the ticket', async () => {
  fake.open = [pullRequest({ number: 91, draft: true })];
  await pr('opened');
  assert.equal(status(), 'New');
  assert.equal(fake.tickets[82].assigneeId, 7);
});

test('requested changes fail the review until it is resubmitted', async () => {
  fake.tickets[82].status = 'In Review';
  const review = { action: 'submitted', review: { state: 'changes_requested' }, pull_request: pullRequest() };
  await handle(fake.ctx, 'pull_request_review', review);
  await pr('edited');
  assert.equal(status(), 'Review Failed');
  await pr('ready_for_review');
  assert.equal(status(), 'In Review');
});

test('asking a reviewer again resubmits a failed review, asking someone new does not', async () => {
  fake.tickets[82].status = 'Review Failed';
  fake.reviewers = ['p2'];
  const ask = (login) =>
    handle(fake.ctx, 'pull_request', {
      action: 'review_requested',
      pull_request: pullRequest(),
      requested_reviewer: { login },
    });
  await ask('p3');
  assert.equal(status(), 'Review Failed');
  await ask('p2');
  assert.equal(status(), 'In Review');
});

test('merging follows the base branch', async () => {
  await merge('cma/#80/stack');
  await merge('dev', 'release/1');
  assert.deepEqual([fake.updates, fake.logs], [[], []]);
  await merge('dev');
  assert.equal(status(), 'To Release');
  await merge('master');
  assert.equal(status(), 'Closed');
});

test('a release closes the tickets of its pull requests', async () => {
  fake.add(83, 'To Release');
  fake.released = [pullRequest({ head: { ref: 'cma/#83/x' } })];
  await merge('master', 'release/1');
  assert.deepEqual([status(83), status()], ['Closed', 'New']);
});

test('without dev a merge into master closes', async () => {
  fake.ctx.hasDev = false;
  await merge('master');
  assert.equal(status(), 'Closed');
});

test('merging waits for another open pull request', async () => {
  fake.open = [pullRequest({ number: 91 })];
  await merge('dev');
  await merge('master');
  assert.equal(status(), 'New');
});

test('a failing ticket does not stop the others', async () => {
  await pr('opened', { head: { ref: 'feat' }, body: 'OP#1 OP#82' });
  assert.equal(status(), 'In Review');
  assert.ok(fake.logs.includes('::warning::ticket 1: not found'));
});

test('a ready pull request waits for its required check before review', async () => {
  fake.ctx.requiredCheck = 'ci-ok';
  await pr('ready_for_review');
  assert.equal(status(), 'In progress');
  fake.green = ['head'];
  await pr('edited');
  assert.equal(status(), 'In Review');
});

test('a red or pending check keeps a reviewed ticket in review', async () => {
  fake.ctx.requiredCheck = 'ci-ok';
  fake.tickets[82].status = 'In Review';
  await pr('edited');
  assert.equal(status(), 'In Review');
});

test('a push to a ready pull request asks for review once CI is green', async () => {
  fake.ctx.requiredCheck = 'ci-ok';
  await pr('synchronize');
  assert.equal(status(), 'In progress');
  fake.green = ['head'];
  await pr('synchronize');
  assert.equal(status(), 'In Review');
});

test('a push to a draft never asks for review', async () => {
  fake.ctx.requiredCheck = 'ci-ok';
  fake.green = ['head'];
  await pr('synchronize', { draft: true });
  assert.equal(status(), 'In progress');
});

test('a resubmitted review waits for CI after changes were requested', async () => {
  fake.ctx.requiredCheck = 'ci-ok';
  fake.tickets[82].status = 'Review Failed';
  fake.green = ['head'];
  await pr('synchronize');
  assert.equal(status(), 'Review Failed');
  fake.green = [];
  await pr('ready_for_review');
  assert.equal(status(), 'In progress');
  fake.green = ['head'];
  await pr('ready_for_review');
  assert.equal(status(), 'In Review');
});
