import { followParent } from './parents.mjs';
import { ticketsFor } from './refs.mjs';
import { isFinal, nextStatus } from './status.mjs';

const PR_ACTIONS = ['opened', 'reopened', 'edited', 'ready_for_review', 'converted_to_draft'];
const LONG_LIVED = ['refs/heads/dev', 'refs/heads/master'];

const ticketsOf = (pr) => ticketsFor(pr.head.ref, pr.body);

async function otherOpenPullRequests(ctx, id, number) {
  const open = await ctx.github.openPullRequests();
  return open.filter((pr) => pr.number !== number && ticketsOf(pr).includes(id));
}

async function sync(ctx, id, { target, login, flags, waits }) {
  const ticket = await ctx.tracker.get(id);
  if (isFinal(ticket.status)) return;
  const changes = {};
  const next = nextStatus(ticket.status, target, flags);
  if (next && !(await waits?.(id))) changes.status = next;
  const userId = ctx.users[login];
  if (!ticket.assigneeId && userId) changes.assigneeId = userId;
  if (Object.keys(changes).length === 0) return;
  await ctx.tracker.update(id, changes);
  ctx.log(`ticket ${id}: ${JSON.stringify(changes)}`);
  if (changes.status) await followParent(ctx, ticket, changes.status);
}

async function syncAll(ctx, ids, source, move) {
  if (ids.length === 0) ctx.log(`::warning::no ticket found for ${source}`);
  for (const id of ids) {
    try {
      await sync(ctx, id, move);
    } catch (error) {
      ctx.log(`::warning::ticket ${id}: ${error.message}`);
    }
  }
}

async function onPush(ctx, event) {
  const { ref, deleted, sender } = event;
  if (deleted || !ref.startsWith('refs/heads/') || LONG_LIVED.includes(ref)) return;
  await syncAll(ctx, ticketsFor(ref, null), ref, { target: 'In progress', login: sender.login });
}

async function onMerge(ctx, pr) {
  const base = pr.base.ref;
  const release = ctx.hasDev && pr.head.ref.startsWith('release/');
  const toDev = ctx.hasDev && base === 'dev';
  if (toDev ? release : base !== 'master') return;
  const sources = release ? await ctx.github.commitMessagesPullRequests(pr.number) : [pr];
  const ids = [...new Set(sources.flatMap(ticketsOf))];
  await syncAll(ctx, ids, `pull request ${pr.number}`, {
    target: toDev ? 'To Release' : 'Closed',
    waits: async (id) => (await otherOpenPullRequests(ctx, id, pr.number)).length > 0,
  });
}

async function checksGreen(ctx, pr) {
  return !ctx.requiredCheck || ctx.github.checkPassed(pr.head.sha, ctx.requiredCheck);
}

async function syncOpen(ctx, pr, { draft = pr.draft, rework = false, resubmit = false } = {}) {
  const inReview = !draft && (await checksGreen(ctx, pr));
  const draftElsewhere = async (id) => (await otherOpenPullRequests(ctx, id, pr.number)).some((other) => other.draft);
  await syncAll(ctx, ticketsOf(pr), `pull request ${pr.number}`, {
    target: inReview ? 'In Review' : 'In progress',
    login: pr.user.login,
    flags: { rework, resubmit },
    waits: inReview ? draftElsewhere : undefined,
  });
}

async function onPullRequest(ctx, { action, pull_request: pr }) {
  if (action === 'closed') {
    if (pr.merged) await onMerge(ctx, pr);
    return;
  }
  if (!PR_ACTIONS.includes(action) || pr.state === 'closed') return;
  await syncOpen(ctx, pr, {
    draft: pr.draft || action === 'converted_to_draft',
    rework: action === 'converted_to_draft',
    resubmit: action === 'ready_for_review',
  });
}

async function onWorkflowRun(ctx, { action, workflow_run: run }) {
  if (action !== 'completed' || run.event !== 'pull_request') return;
  for (const { number } of run.pull_requests) {
    const pr = await ctx.github.pullRequest(number);
    if (pr?.state === 'open' && !pr.draft && pr.head.sha === run.head_sha) await syncOpen(ctx, pr);
  }
}

async function onReview(ctx, { action, review, pull_request: pr }) {
  if (action !== 'submitted' || review.state !== 'changes_requested') return;
  await syncAll(ctx, ticketsOf(pr), `pull request ${pr.number}`, { target: 'Review Failed' });
}

const HANDLERS = {
  push: onPush,
  pull_request: onPullRequest,
  pull_request_review: onReview,
  workflow_run: onWorkflowRun,
};

export async function handle(ctx, eventName, event) {
  await HANDLERS[eventName]?.(ctx, event);
}
