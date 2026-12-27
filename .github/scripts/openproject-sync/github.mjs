const API = 'https://api.github.com';
const PAGE_SIZE = 100;

export function createGithub(token, repository, fetchImpl = fetch) {
  const [owner] = repository.split('/');

  async function request(path) {
    const response = await fetchImpl(`${API}${path}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GET ${path}: ${response.status}`);
    return response.json();
  }

  async function paginate(path, pick = (page) => page) {
    const all = [];
    for (let page = 1; ; page += 1) {
      const separator = path.includes('?') ? '&' : '?';
      const items = pick(await request(`${path}${separator}per_page=${PAGE_SIZE}&page=${page}`));
      all.push(...items);
      if (items.length < PAGE_SIZE) return all;
    }
  }

  async function elsewhere() {
    const query = encodeURIComponent(`org:${owner} is:pr is:open`);
    const found = await paginate(`/search/issues?q=${query}`, (page) => page.items);
    return found
      .filter((item) => !item.repository_url.endsWith(`/repos/${repository}`))
      .map((item) => ({
        number: `${item.repository_url.split('/').pop()}#${item.number}`,
        draft: item.draft,
        body: item.body,
        head: { ref: '' },
      }));
  }

  return {
    async hasBranch(name) {
      return (await request(`/repos/${repository}/branches/${name}`)) !== null;
    },
    async openPullRequests() {
      const here = await paginate(`/repos/${repository}/pulls?state=open`);
      return [...here, ...(await elsewhere())];
    },
    async reviewers(number) {
      const reviews = await paginate(`/repos/${repository}/pulls/${number}/reviews`);
      return reviews.map((review) => review.user?.login);
    },
    async checkPassed(sha, name) {
      const query = `check_name=${encodeURIComponent(name)}&filter=latest`;
      const { check_runs: runs } = await request(`/repos/${repository}/commits/${sha}/check-runs?${query}`);
      if (runs.length === 0) return false;
      return runs.reduce((last, run) => (run.id > last.id ? run : last)).conclusion === 'success';
    },
    async commitMessagesPullRequests(number) {
      const commits = await paginate(`/repos/${repository}/pulls/${number}/commits`);
      const found = new Map();
      for (const { sha } of commits) {
        const pulls = (await request(`/repos/${repository}/commits/${sha}/pulls`)) ?? [];
        for (const pull of pulls) if (pull.number !== number && pull.merged_at) found.set(pull.number, pull);
      }
      return [...found.values()];
    },
  };
}
