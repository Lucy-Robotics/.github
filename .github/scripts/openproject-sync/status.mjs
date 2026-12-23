const RANKS = {
  New: 0,
  Todo: 0,
  'In progress': 1,
  'Review Failed': 1,
  'In Review': 2,
  'To Release': 3,
  Closed: 4,
};

const FINAL = ['Closed', 'Rejected'];

export const isFinal = (status) => FINAL.includes(status);

export function nextStatus(current, target, { rework = false, resubmit = false } = {}) {
  if (current === target || isFinal(current) || !(current in RANKS)) return null;
  if (target === 'Review Failed') return ['In progress', 'In Review'].includes(current) ? target : null;
  if (rework && current === 'In Review' && target === 'In progress') return target;
  if (current === 'Review Failed' && ['In Review', 'In progress'].includes(target)) return resubmit ? target : null;
  return RANKS[target] > RANKS[current] ? target : null;
}
