import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, writeFile, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import * as themes from '../src/themes.js';

test('sync preflights all worktrees, rejects symlinks and detects drift', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ky-ui-sync-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const consumers = JSON.parse(await readFile(new URL('../consumers.json', import.meta.url)));
  const run = (...args) => execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/sync-consumers.mjs', import.meta.url)), `--root=${root}`, ...args], {
    stdio: 'pipe', env: { ...process.env, KY_BRAND: 'krotri' },
  });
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
  for (const file of ['appmarks.js', 'menu.js', 'menu.d.ts', 'update.js', 'update.d.ts', 'keyring.js', 'keyring.d.ts', 'legal-footer.js', 'legal-footer.d.ts', 'legal-footer.html', 'legal-footer-krotri.html', 'legal-footer-site.html', 'legal-footer-krotri-site.html', 'brand.json', 'brand-build.json', 'brand-krotri.json', 'brand-build-krotri.json', 'check-brand.mjs']) assert.ok(shipped[file], file);
  // The synced static footers are the committed snippets, generated from the same profiles.
  for (const file of ['legal-footer.html', 'legal-footer-krotri.html', 'legal-footer-site.html', 'legal-footer-krotri-site.html']) {
    assert.equal(await readFile(join(first, file), 'utf8'), await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8'), file);
  }
  const buildPath = join(first, 'brand-build.json');
  const built = await readFile(buildPath, 'utf8');
  const krotriPath = join(first, 'brand-build-krotri.json');
  const krotri = await readFile(krotriPath, 'utf8');
  const generate = (profile, ...args) => execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/brand.mjs', import.meta.url)), ...args], {
    encoding: 'utf8', env: { ...process.env, KY_BRAND: profile },
  });
  for (const profile of [undefined, 'ky', 'Krotri', 'krotri ', 'unknown']) assert.equal(generate(profile), built);
  assert.equal(generate('krotri'), krotri);
  const ky = JSON.parse(built);
  assert.equal(ky.suite, 'Ky');
  assert.equal(ky.strings.encryptedMailSubject, '[Encrypted] Email Sent by KyPost');
  assert.deepEqual(ky.products.kypost, {
    title: 'KyPost',
    manifest: { name: 'KyPost', short_name: 'KyPost' },
    native: { name: 'KyPost', launcherLabel: 'KyPost' },
    store: { title: 'KyPost' },
  });
  const build = JSON.parse(krotri);
  assert.equal(build.suite, 'Krotri');
  assert.equal(build.strings.operatorLine, 'Krotri, built on Ky Technologies.');
  assert.deepEqual(build.legal, { eula: 'https://krotri.com/eula.html', privacy: 'https://krotri.com/privacy.html' });
  assert.equal(Object.hasOwn(ky, 'legal'), false);
  assert.equal(build.strings.encryptedMailSubject, '[Encrypted] Email sent by Krotri Mail');
  assert.deepEqual(build.products.kypost, {
    title: 'Krotri Mail',
    manifest: { name: 'Krotri Mail', short_name: 'Mail' },
    native: { name: 'Krotri Mail', launcherLabel: 'Mail' },
    store: { title: 'Krotri Mail' },
  });
  assert.equal(build.products['kyvault-extension'].manifest.short_name, 'Krotri');
  // The classic copy exposes the module's exports, unchanged, for synchronous head scripts.
  const window = {};
  runInNewContext(await readFile(join(first, 'themes-browser.js'), 'utf8'), { window });
  assert.deepEqual(Object.keys(window.kyThemes).sort(), Object.keys(themes).sort());
  for (const name of ['SYSTEM_THEME', 'THEME_CATALOG', 'THEME_PALETTES', 'THEME_VARIABLES']) {
    assert.equal(JSON.stringify(window.kyThemes[name]), JSON.stringify(themes[name]), name);
  }
  assert.equal(window.kyThemes.findTheme('Current').id, 'dark-matter');
  const props = new Map();
  const html = { style: { setProperty: (k, v) => props.set(k, v), removeProperty: k => props.delete(k), colorScheme: '' } };
  assert.equal(window.kyThemes.applyThemeVariables('Keystone Dark', html), 'dark');
  assert.equal(props.get('--bg'), '#13141f');
  assert.equal(window.kyThemes.setServerDefaultTheme('heather-pair'), 'heather-pair');
  assert.equal(window.kyThemes.chooseTheme(null), 'heather-pair', 'the classic copy keeps its own server default');
  assert.throws(() => run('--check', '--consumer=unknown'), /Unknown consumer/);
  const checker = join(first, 'check-vendor.mjs');
  execFileSync(process.execPath, [checker]);
  const firstConsumer = `--consumer=${entries[0][0]}`;
  await writeFile(krotriPath, built);
  assert.throws(() => run('--check', firstConsumer), /Stale consumer files \(1\):\n.*brand-build-krotri\.json\n/);
  assert.throws(() => execFileSync(process.execPath, [checker], { stdio: 'pipe' }), /brand-build-krotri\.json/);
  await writeFile(krotriPath, krotri);
  await writeFile(join(first, 'tokens.css'), 'stale');
  // An explicitly scoped check never needs access to the other repositories.
  run('--check', `--consumer=${entries[1][0]}`);
  assert.throws(() => run('--check', `--consumer=${entries[0][0]}`), /Stale consumer file/);
  assert.throws(() => run('--check'), /Stale consumer file/);
  // Every stale or missing file in every consumer is listed, not just the first.
  const other = join(root, entries[1][0], entries[1][1]);
  const secondThemes = await readFile(join(other, 'themes.js'));
  await writeFile(join(other, 'themes.js'), 'stale');
  const lastVersion = join(root, entries.at(-1)[0], entries.at(-1)[1], 'VERSION');
  const version = await readFile(lastVersion);
  await rm(lastVersion);
  const all = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/sync-consumers.mjs', import.meta.url)), `--root=${root}`, '--check'], { encoding: 'utf8' });
  assert.equal(all.status, 1);
  assert.deepEqual(all.stderr.trim().split('\n'), ['Stale consumer files (3):', join(first, 'tokens.css'), join(other, 'themes.js'), lastVersion]);
  await writeFile(join(other, 'themes.js'), secondThemes);
  await writeFile(lastVersion, version);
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
  assert.equal(generate(undefined, config), enterprise);
  assert.equal(await readFile(krotriPath, 'utf8'), krotri, 'the override never replaces the hosted profile');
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
  assert.throws(() => run('--check', ...scope), /Stale consumer files \(1\):\n.*brand-build\.json\n/);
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
  assert.match(execFileSync(process.execPath, [join(root, 'scripts/check-status-colours.mjs')], { encoding: 'utf8' }), /checks pass across 14 halves/);
});
