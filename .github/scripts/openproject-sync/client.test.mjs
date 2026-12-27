import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTracker } from './client.mjs';
import { parseUsers } from './users.mjs';

function server(patchStatuses = [200]) {
  const calls = [];
  let lockVersion = 0;
  const fetchImpl = async (url, { method, body }) => {
    calls.push({ method, url, body: body && JSON.parse(body) });
    const reply = (status, json) => ({ ok: status < 300, status, json: async () => json });
    if (method === 'PATCH') return reply(patchStatuses.shift() ?? 200, { message: 'the reason' });
    if (url.endsWith('/statuses')) return reply(200, { _embedded: { elements: [{ id: 9, name: 'In Review' }] } });
    lockVersion += 1;
    return reply(200, {
      lockVersion,
      _links: { status: { title: 'New' }, assignee: { href: null }, parent: { href: '/api/v3/work_packages/440' } },
    });
  };
  return { calls, tracker: createTracker('https://op.test', 'secret', fetchImpl) };
}

const patches = (calls) => calls.filter((call) => call.method === 'PATCH');

test('get reads status, assignee and parent', async () => {
  const { tracker } = server();
  assert.deepEqual(await tracker.get(481), { id: 481, status: 'New', assigneeId: null, parentId: 440 });
});

test('update retries a conflict with a fresh lock version', async () => {
  const { calls, tracker } = server([409, 200]);
  await tracker.update(481, { status: 'In Review' });
  assert.deepEqual(patches(calls).map((call) => call.body.lockVersion), [1, 2]);
});

test('update gives up on a refused transition without retrying', async () => {
  const { calls, tracker } = server([422]);
  await assert.rejects(tracker.update(481, { status: 'In Review' }), /422/);
  assert.equal(patches(calls).length, 1);
});

test('a refused update says why', async () => {
  const { tracker } = server([403]);
  await assert.rejects(tracker.update(481, { status: 'In Review' }), /403 the reason$/);
});

test('update refuses a status OpenProject does not have', async () => {
  const { tracker } = server();
  await assert.rejects(tracker.update(481, { status: 'Done' }), /Unknown OpenProject status/);
});

test('invalid user map warns and assigns nobody', () => {
  const lines = [];
  assert.deepEqual(parseUsers('{', (line) => lines.push(line)), {});
  assert.match(lines[0], /^::warning::/);
});
