const BRANCH = /^(?:refs\/heads\/)?[a-z]{3}\/#(\d+)\//;
const BODY = /(?:\bOP#|\/(?:wp|work_packages)\/)(\d+)\b/g;

export function ticketsFor(branchRef, body) {
  const branch = BRANCH.exec(branchRef ?? '');
  if (branch) return [Number(branch[1])];
  return [...new Set([...(body ?? '').matchAll(BODY)].map((found) => Number(found[1])))];
}
