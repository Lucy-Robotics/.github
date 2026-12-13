export const reportJobName = 'PR report';

export function parseWorkflowNames(value = '') {
  const names = value
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  if (names.length === 0) throw new Error('REPORT_WORKFLOWS must list at least one workflow name');
  return names;
}

function latestRuns(runs, names) {
  const latest = new Map();
  for (const run of runs) {
    const known = latest.get(run.name);
    if (names.includes(run.name) && (known === undefined || run.created_at > known.created_at)) {
      latest.set(run.name, run);
    }
  }
  return [...latest.values()].toSorted((a, b) => a.name.localeCompare(b.name));
}

const isReportJob = (name) => name === reportJobName || name.endsWith(` / ${reportJobName}`);

async function describeRun(client, repo, run) {
  const { jobs } = await client.rest('GET', `/repos/${repo}/actions/runs/${run.id}/jobs?per_page=100`);
  return { name: run.name, jobs: jobs.filter((job) => !isReportJob(job.name)) };
}

export async function collectWorkflows(client, { repo, sha, names }) {
  const { workflow_runs: runs } = await client.rest('GET', `/repos/${repo}/actions/runs?head_sha=${sha}&per_page=100`);
  const latest = latestRuns(runs, names);
  if (latest.length === 0) throw new Error(`No run of ${names.join(', ')} for commit ${sha}`);
  return Promise.all(latest.map((run) => describeRun(client, repo, run)));
}
