export const reportMarker = '<!-- lucy-ci-report -->';

const plain = (value) => value.replace(/[|\r\n[\]()<>`*_]/g, ' ').trim();

export function jobState(job) {
  if (job.status !== 'completed') return 'running';
  if (job.conclusion === 'success') return 'passed';
  if (job.conclusion === 'skipped') return 'skipped';
  if (job.conclusion === 'cancelled') return 'cancelled';
  return 'failed';
}

export function overallState(states) {
  for (const state of ['failed', 'running', 'cancelled']) {
    if (states.includes(state)) return state;
  }
  return 'passed';
}

function jobsTable(workflow) {
  const rows = workflow.jobs.map((job) => `| [${plain(job.name)}](${job.html_url}) | ${jobState(job)} |`);
  return [`### ${plain(workflow.name)}`, '', '| Job | Status |', '| --- | --- |', ...rows].join('\n');
}

export function renderReport({ sha, workflows }) {
  const overall = overallState(workflows.flatMap((workflow) => workflow.jobs.map(jobState)));
  const sections = [
    `${reportMarker}\n## CI report: ${overall}\n\nCommit \`${sha.slice(0, 7)}\``,
    ...workflows.map(jobsTable),
  ];
  return `${sections.join('\n\n')}\n`;
}
