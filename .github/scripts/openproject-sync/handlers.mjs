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

async function onPullRequest(ctx, { action, pull_request: pr }) {
  if (action === 'closed') {
    if (pr.merged) await onMerge(ctx, pr);
    return;
  }
  if (!PR_ACTIONS.includes(action) || pr.state === 'closed') return;
  const draft = pr.draft || action === 'converted_to_draft';
  const draftElsewhere = async (id) => (await otherOpenPullRequests(ctx, id, pr.number)).some((other) => other.draft);
  await syncAll(ctx, ticketsOf(pr), `pull request ${pr.number}`, {
    target: draft ? 'In progress' : 'In Review',
    login: pr.user.login,
    flags: { rework: action === 'converted_to_draft', resubmit: action === 'ready_for_review' },
    waits: draft ? undefined : draftElsewhere,
  });
}

async function onReview(ctx, { action, review, pull_request: pr }) {
  if (action !== 'submitted' || review.state !== 'changes_requested') return;
  await syncAll(ctx, ticketsOf(pr), `pull request ${pr.number}`, { target: 'Review Failed' });
}

const HANDLERS = { push: onPush, pull_request: onPullRequest, pull_request_review: onReview };

export async function handle(ctx, eventName, event) {
  await HANDLERS[eventName]?.(ctx, event);
}
