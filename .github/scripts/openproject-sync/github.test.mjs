import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGithub } from './github.mjs';

function github(routes) {
  const fetchImpl = async (url) => {
    const route = Object.keys(routes).find((part) => url.includes(part));
    return { ok: Boolean(route), status: route ? 200 : 404, json: async () => routes[route] };
  };
  return createGithub('token', 'org/repo', fetchImpl);
}

test('a release lists only the other merged pull requests behind its commits', async () => {
  const client = github({
    '/pulls/9/commits': [{ sha: 'a' }, { sha: 'b' }],
    '/commits/a/pulls': [{ number: 9, merged_at: null }, { number: 3, merged_at: 'then' }],
    '/commits/b/pulls': [{ number: 3, merged_at: 'then' }, { number: 4, merged_at: null }],
  });
  assert.deepEqual((await client.commitMessagesPullRequests(9)).map((pull) => pull.number), [3]);
});

test('a missing dev branch is reported as absent', async () => {
  assert.equal(await github({}).hasBranch('dev'), false);
});

test('open pull requests of other repositories keep their repository in the number', async () => {
  const client = github({
    '/repos/org/repo/pulls?': [],
    '/search/issues': { items: [{ repository_url: 'x/repos/org/other', number: 2, draft: true, body: 'OP#1' }] },
  });
  assert.deepEqual((await client.openPullRequests()).map((pull) => pull.number), ['other#2']);
});

test('a required check passes only when its latest run succeeded', async () => {
  const runs = (...conclusions) => ({ check_runs: conclusions.map((conclusion, id) => ({ id, conclusion })) });
  assert.equal(await github({ '/commits/a/check-runs': runs('skipped', 'success') }).checkPassed('a', 'ci-ok'), true);
  assert.equal(await github({ '/commits/a/check-runs': runs('success', 'skipped') }).checkPassed('a', 'ci-ok'), false);
  assert.equal(await github({ '/commits/a/check-runs': runs('success', null) }).checkPassed('a', 'ci-ok'), false);
  assert.equal(await github({ '/commits/a/check-runs': runs() }).checkPassed('a', 'ci-ok'), false);
});

test('reviewers are the authors of the submitted reviews, deleted accounts included', async () => {
  const client = github({ '/pulls/9/reviews': [{ user: { login: 'p2' } }, { user: null }] });
  assert.deepEqual(await client.reviewers(9), ['p2', undefined]);
});
