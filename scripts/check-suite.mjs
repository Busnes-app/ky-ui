// Fetch public default branches, then reuse the exact release-copy checker.
// Archived products are excluded from the active inventory.
// No consumer scripts are executed and no credentials or write access are needed.
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir, devNull } from 'node:os';
import { join } from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const consumers = JSON.parse(await readFile(new URL('../consumers.json', import.meta.url)));
// Private consumers run this same --check in their own CI against ky-ui's main: ky-ui holds
// no token that could clone them.
const privateRepos = new Set(['kyguard-server', 'zentri-billing']);
const publicRepos = Object.keys(consumers).filter(repo => !privateRepos.has(repo));
const root = await mkdtemp(join(tmpdir(), 'ky-ui-freshness-'));
try {
  for (const repo of publicRepos) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repo)) throw new Error('Invalid consumer repository');
    const checkout = join(root, repo);
    await exec('git', ['clone', '--quiet', '--depth=1', '--', `https://github.com/Busnes-app/${repo}.git`, checkout], {
      env: { ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: 'false' }, timeout: 120000,
    });
    const { stdout } = await exec('git', ['-C', checkout, 'rev-parse', 'HEAD']);
    console.log(`${repo}: ${stdout.trim()}`);
  }
  // Show the checker's full stale list, not just its exit status.
  const { status } = spawnSync(process.execPath, [fileURLToPath(new URL('./sync-consumers.mjs', import.meta.url)), `--root=${root}`, '--check', ...publicRepos.map(repo => `--consumer=${repo}`)], { stdio: 'inherit' });
  process.exitCode = status ?? 1;
} finally {
  await rm(root, { recursive: true, force: true });
}
