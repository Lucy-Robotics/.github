export function createFake() {
  const fake = { tickets: {}, open: [], released: [], pulls: {}, green: [], updates: [], logs: [] };

  fake.add = (id, status, extra = {}) => {
    fake.tickets[id] = { id, status, assigneeId: null, parentId: null, ...extra };
  };

  fake.ctx = {
    users: { cma: 7 },
    hasDev: true,
    log: (message) => fake.logs.push(message),
    tracker: {
      get: async (id) => {
        if (!fake.tickets[id]) throw new Error('not found');
        return { ...fake.tickets[id] };
      },
      children: async (id) => Object.values(fake.tickets).filter((ticket) => ticket.parentId === id),
      update: async (id, changes) => {
        fake.updates.push([id, changes]);
        Object.assign(fake.tickets[id], changes);
      },
    },
    github: {
      openPullRequests: async () => fake.open,
      commitMessagesPullRequests: async () => fake.released,
      pullRequest: async (number) => fake.pulls[number] ?? null,
      checkPassed: async (sha) => fake.green.includes(sha),
    },
  };
  return fake;
}

export const pullRequest = (extra = {}) => ({
  number: 90,
  draft: false,
  merged: false,
  body: '',
  state: 'open',
  head: { ref: 'cma/#82/sync', sha: 'head' },
  base: { ref: 'dev' },
  user: { login: 'cma' },
  ...extra,
});
