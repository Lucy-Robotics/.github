import { nextStatus } from './status.mjs';

const STARTED = ['In progress', 'Review Failed', 'In Review', 'To Release', 'Closed'];

async function allClosed(tracker, id) {
  const live = (await tracker.children(id)).filter((child) => child.status !== 'Rejected');
  return live.length > 0 && live.every((child) => child.status === 'Closed');
}

export async function followParent(ctx, ticket, status) {
  if (!ticket.parentId || !STARTED.includes(status)) return;
  const parent = await ctx.tracker.get(ticket.parentId);
  const complete = status === 'Closed' && (await allClosed(ctx.tracker, parent.id));
  const next = nextStatus(parent.status, complete ? 'Closed' : 'In progress');
  if (!next) return;
  await ctx.tracker.update(parent.id, { status: next });
  ctx.log(`ticket ${parent.id}: ${parent.status} -> ${next} (child ${ticket.id})`);
  await followParent(ctx, parent, next);
}
