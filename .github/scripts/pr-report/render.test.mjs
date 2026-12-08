import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { jobState, overallState, renderReport, reportMarker } from './render.mjs';

const job = (name, status, conclusion) => ({ name, status, conclusion, html_url: `https://example.test/${name}` });
const render = (jobs) => renderReport({ sha: 'abcdef1234567', workflows: [{ name: 'CI', jobs }] });

describe('jobState', () => {
  it('reports a job that is not completed as running', () => {
    assert.equal(jobState(job('a', 'in_progress', null)), 'running');
    assert.equal(jobState(job('a', 'queued', null)), 'running');
  });

  it('maps each conclusion to its state', () => {
    assert.equal(jobState(job('a', 'completed', 'success')), 'passed');
    assert.equal(jobState(job('a', 'completed', 'skipped')), 'skipped');
    assert.equal(jobState(job('a', 'completed', 'cancelled')), 'cancelled');
    assert.equal(jobState(job('a', 'completed', 'failure')), 'failed');
    assert.equal(jobState(job('a', 'completed', 'timed_out')), 'failed');
  });
});

describe('overallState', () => {
  it('lets a failure win over a running job', () => {
    assert.equal(overallState(['passed', 'running', 'failed']), 'failed');
  });

  it('reports running while a job is still running and nothing failed', () => {
    assert.equal(overallState(['passed', 'running']), 'running');
  });

  it('counts skipped jobs as passed', () => {
    assert.equal(overallState(['passed', 'skipped']), 'passed');
  });
});

describe('renderReport', () => {
  it('starts with the marker used to find the previous comment', () => {
    assert.ok(render([]).startsWith(reportMarker));
  });

  it('shows the short commit and the overall status', () => {
    const report = render([job('Build', 'completed', 'failure')]);
    assert.ok(report.includes('## CI report: failed'));
    assert.ok(report.includes('`abcdef1`'));
  });

  it('lists each job with its status and link', () => {
    const report = render([job('Build', 'completed', 'success')]);
    assert.ok(report.includes('| [Build](https://example.test/Build) | passed |'));
  });

  it('strips markdown from a job name so it cannot break the table', () => {
    const odd = { ...job('x', 'completed', 'success'), name: 'a | b [x](y)' };
    const row = render([odd]).split('\n').find((line) => line.includes('example.test'));
    assert.equal(row.split('|').length, 4);
    assert.ok(row.includes('[a   b  x  y](https://example.test/x)'));
  });
});
