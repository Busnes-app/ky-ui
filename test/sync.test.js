import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, writeFile, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import * as themes from '../src/themes.js';

test('sync preflights all worktrees, rejects symlinks and detects drift', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ky-ui-sync-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const consumers = JSON.parse(await readFile(new URL('../consumers.json', import.meta.url)));
  const run = (...args) => execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/sync-consumers.mjs', import.meta.url)), `--root=${root}`, ...args], { stdio: 'pipe' });
  const entries = Object.entries(consumers);
  for (const [repo, path] of entries) {
    await mkdir(join(root, repo, path), { recursive: true });
    await writeFile(join(root, repo, '.git'), 'gitdir: fixture\n');
  }
  const first = join(root, entries[0][0], entries[0][1]);
  const lastGit = join(root, entries.at(-1)[0], '.git');
  await rm(lastGit);
  assert.throws(() => run());
  await assert.rejects(readFile(join(first, 'VERSION')), { code: 'ENOENT' });
  await writeFile(lastGit, 'gitdir: fixture\n');
  const outside = join(root, 'outside.css');
  await writeFile(outside, 'untouched');
  await symlink(outside, join(first, 'tokens.css'));
  assert.throws(() => run(), /Non-regular consumer file/);
  assert.equal(await readFile(outside, 'utf8'), 'untouched');
  await rm(join(first, 'tokens.css'));
  run();
  run('--check');
  const shipped = JSON.parse(await readFile(join(first, 'VERSION'), 'utf8')).files;
  for (const file of ['appmarks.js', 'menu.js', 'menu.d.ts', 'update.js', 'update.d.ts', 'brand.json', 'brand-build.json', 'check-brand.mjs']) assert.ok(shipped[file], file);
  const buildPath = join(first, 'brand-build.json');
  const built = await readFile(buildPath, 'utf8');
  const generate = (...args) => execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/brand.mjs', import.meta.url)), ...args], { encoding: 'utf8' });
  assert.equal(generate(), built);
  const build = JSON.parse(built);
  assert.equal(build.suite, 'Zentri.me');
  assert.equal(build.strings.operatorLine, 'Zentri.me is a trade name of busnes.app LLC. Built on Ky Technologies.');
  assert.equal(build.strings.legalName, 'busnes.app LLC, doing business as Zentri.me');
  assert.equal(build.strings.encryptedMailSubject, '[Encrypted] Email sent by Zentri.me Mail');
  assert.deepEqual(build.products.kypost, {
    title: 'Zentri.me Mail',
    manifest: { name: 'Zentri.me Mail', short_name: 'Mail' },
    native: { name: 'Zentri.me Mail', launcherLabel: 'Mail' },
    store: { title: 'Zentri.me Mail' },
  });
  assert.equal(build.products['kyvault-extension'].manifest.short_name, 'Zentri.me');
  // The classic copy exposes the module's exports, unchanged, for synchronous head scripts.
  const window = {};
  runInNewContext(await readFile(join(first, 'themes-browser.js'), 'utf8'), { window });
  assert.deepEqual(Object.keys(window.kyThemes).sort(), Object.keys(themes).sort());
  for (const name of ['SYSTEM_THEME', 'THEME_CATALOG', 'THEME_PALETTES', 'THEME_VARIABLES']) {
    assert.equal(JSON.stringify(window.kyThemes[name]), JSON.stringify(themes[name]), name);
  }
  assert.equal(window.kyThemes.findTheme('Cliffs').id, 'white-cliffs');
  const props = new Map();
  const html = { style: { setProperty: (k, v) => props.set(k, v), removeProperty: k => props.delete(k), colorScheme: '' } };
  assert.equal(window.kyThemes.applyThemeVariables('Ocean', html), 'dark');
  assert.equal(props.get('--bg'), '#0f1b24');
  assert.equal(window.kyThemes.setServerDefaultTheme('ocean-pair'), 'ocean-pair');
  assert.equal(window.kyThemes.chooseTheme(null), 'ocean-pair', 'the classic copy keeps its own server default');
  assert.throws(() => run('--check', '--consumer=unknown'), /Unknown consumer/);
  const checker = join(first, 'check-vendor.mjs');
  execFileSync(process.execPath, [checker]);
  await writeFile(join(first, 'tokens.css'), 'stale');
  // An explicitly scoped check never needs access to the other repositories.
  run('--check', `--consumer=${entries[1][0]}`);
  assert.throws(() => run('--check', `--consumer=${entries[0][0]}`), /Stale consumer file/);
  assert.throws(() => run('--check'), /Stale consumer file/);
  assert.throws(() => execFileSync(process.execPath, [checker], { stdio: 'pipe' }));
  // A scoped release must repair only the named consumer, leaving every other file alone.
  const second = join(root, entries[1][0], entries[1][1]);
  await writeFile(join(second, 'tokens.css'), 'other work in progress');
  await rm(lastGit);
  run(`--consumer=${entries[0][0]}`);
  run('--check', `--consumer=${entries[0][0]}`);
  assert.equal(await readFile(join(second, 'tokens.css'), 'utf8'), 'other work in progress');
  assert.throws(() => run('--consumer=unknown'), /Unknown consumer/);

  const brand = JSON.parse(await readFile(join(first, 'brand.json'), 'utf8'));
  brand.suite = "Northstar & O'Brien";
  Object.assign(brand.products.kypost, { name: `${brand.suite} Mail`, short: 'Inbox', launcherLabel: 'Work Mail' });
  const config = join(root, 'enterprise.json');
  const configBytes = JSON.stringify(brand);
  await writeFile(config, configBytes);
  const scope = [`--consumer=${entries[0][0]}`, `--brand-config=${config}`];
  run(...scope);
  run('--check', ...scope);
  execFileSync(process.execPath, [checker]);
  assert.deepEqual(JSON.parse(await readFile(join(first, 'brand.json'), 'utf8')), brand);
  const enterprise = await readFile(buildPath, 'utf8');
  assert.equal(generate(config), enterprise);
  const name = `${brand.suite} Mail`;
  assert.deepEqual(JSON.parse(enterprise).products.kypost, {
    title: name, manifest: { name, short_name: 'Inbox' },
    native: { name, launcherLabel: 'Work Mail' }, store: { title: name },
  });
  delete brand.products.kypost.launcherLabel;
  await writeFile(config, JSON.stringify(brand));
  assert.throws(() => run(...scope), /kypost needs a name, short name and launcher label/);
  assert.equal(await readFile(buildPath, 'utf8'), enterprise);
  await writeFile(config, configBytes);
  await writeFile(buildPath, built);
  assert.throws(() => run('--check', ...scope), /Stale consumer file: .*brand-build\.json/);
  assert.throws(() => execFileSync(process.execPath, [checker], { stdio: 'pipe' }), /brand-build\.json/);
});

test('check:suite and the colour gate run from a checkout path with spaces and accents', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ky ui é '));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const dir of ['src', 'scripts']) await cp(new URL(`../${dir}`, import.meta.url), join(root, dir), { recursive: true });
  await cp(new URL('../package.json', import.meta.url), join(root, 'package.json'));
  await writeFile(join(root, 'consumers.json'), '{}');
  const out = execFileSync(process.execPath, [join(root, 'scripts/check-suite.mjs')], { encoding: 'utf8' });
  assert.match(out, /Checked 0 consumers/);
  assert.match(execFileSync(process.execPath, [join(root, 'scripts/check-status-colours.mjs')], { encoding: 'utf8' }), /checks pass across 12 halves/);
});
