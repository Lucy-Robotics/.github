import { readFileSync } from 'node:fs';
import { createTracker } from './client.mjs';
import { createGithub } from './github.mjs';
import { handle } from './handlers.mjs';
import { parseUsers } from './users.mjs';

const log = (message) => process.stdout.write(`${message}\n`);

async function main(env) {
  if (!env.OPENPROJECT_TOKEN) {
    log('::warning::OPENPROJECT_TOKEN is not available, work packages left as is');
    return;
  }
  const github = createGithub(env.GH_TOKEN, env.GITHUB_REPOSITORY);
  const ctx = {
    tracker: createTracker(env.OPENPROJECT_URL, env.OPENPROJECT_TOKEN),
    github,
    users: parseUsers(env.OPENPROJECT_USERS, log),
    hasDev: await github.hasBranch('dev'),
    requiredCheck: env.REQUIRED_CHECK,
    log,
  };
  await handle(ctx, env.GITHUB_EVENT_NAME, JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')));
}

main(process.env).catch((error) => log(`::warning::OpenProject sync failed: ${error.message}`));
