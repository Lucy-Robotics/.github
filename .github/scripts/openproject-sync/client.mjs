const CONFLICT = 409;
const ATTEMPTS = 3;
const PAGE_SIZE = 200;

const idOf = (link) => (link?.href ? Number(link.href.split('/').pop()) : null);

export function createTracker(baseUrl, token, fetchImpl = fetch) {
  const authorization = `Basic ${Buffer.from(`apikey:${token}`).toString('base64')}`;

  async function request(method, path, body) {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: { authorization, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.ok) return response.json();
    const { message = '' } = await response.json().catch(() => ({}));
    throw Object.assign(new Error(`${method} ${path}: ${response.status} ${message}`.trim()), { status: response.status });
  }

  const read = (id) => request('GET', `/api/v3/work_packages/${Number(id)}`);

  async function statusLink(name) {
    const { _embedded } = await request('GET', '/api/v3/statuses');
    const status = _embedded.elements.find((candidate) => candidate.name === name);
    if (!status) throw new Error(`Unknown OpenProject status: ${name}`);
    return { href: `/api/v3/statuses/${status.id}` };
  }

  return {
    async get(id) {
      const { _links } = await read(id);
      return {
        id: Number(id),
        status: _links.status.title,
        assigneeId: idOf(_links.assignee),
        parentId: idOf(_links.parent),
      };
    },
    async children(id) {
      const filters = encodeURIComponent(JSON.stringify([{ parent: { operator: '=', values: [String(id)] } }]));
      const { _embedded } = await request('GET', `/api/v3/work_packages?pageSize=${PAGE_SIZE}&filters=${filters}`);
      return _embedded.elements.map((child) => ({ id: child.id, status: child._links.status.title }));
    },
    async update(id, { status, assigneeId }) {
      const links = {};
      if (status) links.status = await statusLink(status);
      if (assigneeId) links.assignee = { href: `/api/v3/users/${Number(assigneeId)}` };
      for (let attempt = 1; ; attempt += 1) {
        const { lockVersion } = await read(id);
        try {
          await request('PATCH', `/api/v3/work_packages/${Number(id)}`, { lockVersion, _links: links });
          return;
        } catch (error) {
          if (error.status !== CONFLICT || attempt === ATTEMPTS) throw error;
        }
      }
    },
  };
}
