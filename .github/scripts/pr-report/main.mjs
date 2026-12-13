import { collectWorkflows, parseWorkflowNames } from './collect.mjs';
import { repostComment } from './comments.mjs';
import { createClient } from './github.mjs';
import { renderReport, reportMarker } from './render.mjs';

const { GITHUB_REPOSITORY: repo, GH_TOKEN, HEAD_SHA: sha, PR_NUMBER: pr, REPORT_WORKFLOWS } = process.env;

const names = parseWorkflowNames(REPORT_WORKFLOWS);
const client = createClient(GH_TOKEN);
const workflows = await collectWorkflows(client, { repo, sha, names });
const body = renderReport({ sha, workflows });
const { deleted } = await repostComment(client, { repo, pr, marker: reportMarker, body });
process.stdout.write(`Posted the report and deleted ${deleted} earlier comment(s).\n`);
