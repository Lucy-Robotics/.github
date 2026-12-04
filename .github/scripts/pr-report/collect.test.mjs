import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { collectWorkflows, parseWorkflowNames } from './collect.mjs';

const run = (id, name, createdAt) => ({ id, name, created_at: createdAt });

function fakeClient(runs, jobs = []) {
  return {
    rest: async (method, path) => {
      const id = /runs\/(\d+)\/jobs/.exec(path)?.[1];
      if (id === undefined) return { workflow_runs: runs };
      return { jobs: [{ name: `run ${id}` }, ...jobs] };
    },
  };
}

const collect = (client) => collectWorkflows(client, { repo: 'o/r', sha: 'abc', names: ['CI', 'Nightly'] });

describe('parseWorkflowNames', () => {
  it('splits on commas, trims and drops empty entries', () => {
    assert.deepEqual(parseWorkflowNames(' CI, Robot package CI ,,'), ['CI', 'Robot package CI']);
  });

  it('refuses a missing or empty list', () => {
    assert.throws(() => parseWorkflowNames(undefined), /REPORT_WORKFLOWS/);
    assert.throws(() => parseWorkflowNames(' , '), /REPORT_WORKFLOWS/);
  });
});

describe('collectWorkflows', () => {
  it('keeps only the workflows the report covers', async () => {
    const workflows = await collect(fakeClient([run(1, 'CI', '1'), run(2, 'Security', '1')]));
    assert.deepEqual(workflows.map((workflow) => workflow.name), ['CI']);
  });

  it('keeps the newest run of a workflow', async () => {
    const workflows = await collect(fakeClient([run(2, 'CI', '2026-01-02'), run(1, 'CI', '2026-01-01')]));
    assert.deepEqual(workflows.map((workflow) => workflow.jobs.map((job) => job.name)), [['run 2']]);
  });

  it('orders the workflows by name', async () => {
    const workflows = await collect(fakeClient([run(1, 'Nightly', '1'), run(2, 'CI', '1')]));
    assert.deepEqual(workflows.map((workflow) => workflow.name), ['CI', 'Nightly']);
  });

  it('leaves out the report job itself', async () => {
    const [workflow] = await collect(fakeClient([run(1, 'CI', '1')], [{ name: 'PR report' }, { name: 'Build' }]));
    assert.deepEqual(workflow.jobs.map((job) => job.name), ['run 1', 'Build']);
  });

  it('leaves out the report job of a reusable workflow call', async () => {
    const [workflow] = await collect(fakeClient([run(1, 'CI', '1')], [{ name: 'report / PR report' }]));
    assert.deepEqual(workflow.jobs.map((job) => job.name), ['run 1']);
  });

  it('fails when no listed workflow ran for the commit', async () => {
    await assert.rejects(collect(fakeClient([run(1, 'Security', '1')])), /No run of CI, Nightly/);
  });
});
