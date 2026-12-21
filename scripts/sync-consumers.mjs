import { mkdir, readFile, writeFile, stat, lstat, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBrand } from './brand.mjs';
import { legalFooterSnippet, SNIPPETS } from './legal-footer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const consumers = JSON.parse(await readFile(join(root, 'consumers.json'), 'utf8'));
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
let suite = resolve(root, '..');
let check = false;
let overrides = {};
let brandConfig = join(root, 'src', 'brand.json');
const selected = new Set();
for (const arg of process.argv.slice(2)) {
  if (arg === '--check') check = true;
  else if (arg.startsWith('--root=')) suite = resolve(arg.slice(7));
  else if (arg.startsWith('--paths=')) overrides = JSON.parse(await readFile(resolve(arg.slice(8)), 'utf8'));
  else if (arg.startsWith('--brand-config=')) brandConfig = resolve(arg.slice('--brand-config='.length));
  else if (arg.startsWith('--consumer=')) selected.add(arg.slice(11));
  else throw new Error(`Unknown argument: ${arg}`);
}
for (const repo of selected) {
  if (!Object.hasOwn(consumers, repo)) throw new Error(`Unknown consumer: ${repo}`);
}
if (!overrides || Array.isArray(overrides) || typeof overrides !== 'object') throw new Error('Paths must be an object');
for (const [key, path] of Object.entries(overrides)) {
  if (!(key in consumers)) throw new Error(`Unknown consumer: ${key}`);
  if (typeof path !== 'string' || !path) throw new Error(`Invalid checkout path: ${key}`);
}
const files = ['tokens.css', 'navigation.css', 'shell.css', 'appearance.css', 'appearance-themes.css', 'themes.js', 'themes.d.ts', 'theme.js', 'theme.d.ts', 'appmarks.js', 'appmarks.d.ts', 'menu.js', 'menu.d.ts', 'account.js', 'account.d.ts', 'update.js', 'update.d.ts', 'keyring.js', 'keyring.d.ts', 'legal-footer.js', 'legal-footer.d.ts', 'check-vendor.mjs', 'brand.json', 'brand-krotri.json', 'check-brand.mjs'];
const bytes = Object.fromEntries(await Promise.all(files.map(async file => [file, await readFile(file === 'brand.json' ? brandConfig : join(root, 'src', file))])));
for (const suffix of ['', '-krotri']) {
  bytes[`brand-build${suffix}.json`] = buildBrand(JSON.parse(bytes[`brand${suffix}.json`]));
  files.push(`brand-build${suffix}.json`);
}
// The static legal footers (app pages and static sites), from the same profile bytes as the builds.
for (const [file, { source, site }] of Object.entries(SNIPPETS)) {
  bytes[file] = Buffer.from(legalFooterSnippet(JSON.parse(bytes[source]), source, { site }));
  files.push(file);
}
// Palette previews and stylesheet-free consumers derive from the CSS source.
const css = bytes['tokens.css'].toString();
const palettes = {};
for (const [label, id] of [['Busnes Light', 'busnes-light'], ['Busnes Dark', 'busnes-dark']]) {
  const block = css.match(new RegExp(`:root\\[data-ky-theme="${id}"\\] \\{([^}]+)`))[1];
  const palette = {};
  for (const match of block.matchAll(/--ky-([a-z-]+):\s*([^;]+);/g)) {
    if (['bg', 'panel', 'ink', 'ink-strong', 'accent', 'accent-soft', 'line', 'sidebar-start', 'sidebar-end', 'button-text'].includes(match[1])) {
      palette[match[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = match[2].trim();
    }
  }
  palette.glow = 'transparent';
  palettes[label] = palette;
}
bytes['palettes.ts'] = Buffer.from(`// Generated from ky-ui tokens.css; refresh with sync-consumers.mjs.\nexport const busnesPalettes = ${JSON.stringify(palettes, null, 2)};\n`);
bytes['palettes-browser.js'] = Buffer.from(`// Generated from ky-ui tokens.css.\nwindow.kyBusnesPalettes = ${JSON.stringify(palettes)};\n`);
// A classic-script copy of the catalog, so a synchronous head script can apply a saved
// theme before first paint. themes.js stays the only source and must stay import-free.
const themes = bytes['themes.js'].toString();
const exported = [...themes.matchAll(/^export (?:const|function) (\w+)/gm)].map(match => match[1]);
if (/^\s*import\b/m.test(themes) || themes.match(/^export\b/gm).length !== exported.length) throw new Error('themes.js must use only import-free `export const`/`export function`');
bytes['themes-browser.js'] = Buffer.from(`// Generated from ky-ui themes.js; refresh with sync-consumers.mjs.\nwindow.kyThemes = (() => {\n'use strict';\n${themes.replace(/^export /gm, '')}\nreturn Object.freeze({ ${exported.join(', ')} });\n})();\n`);
files.push('palettes.ts', 'palettes-browser.js', 'themes-browser.js');
const manifest = { version: pkg.version, source: 'https://github.com/Busnes-app/ky-ui', files: Object.fromEntries(files.map(file => [file, createHash('sha256').update(bytes[file]).digest('hex')])) };
bytes.VERSION = Buffer.from(JSON.stringify(manifest, null, 2) + '\n');

// Validate every checkout before writing anything. Worktrees use a .git file.
const targets = [];
for (const [repo, assetPath] of Object.entries(consumers)) {
  if (selected.size && !selected.has(repo)) continue;
  const checkout = await realpath(overrides[repo] ?? join(suite, repo));
  await stat(join(checkout, '.git'));
  const parent = await realpath(dirname(join(checkout, assetPath)));
  const rel = relative(checkout, parent);
  if (rel.startsWith('..') || isAbsolute(rel)) throw new Error(`Asset path escapes ${repo}`);
  const target = join(parent, 'ky-ui');
  try {
    if (await realpath(target) !== target) throw new Error(`Symlink target refused: ${target}`);
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const file of Object.keys(bytes)) {
    try {
      if (!(await lstat(join(target, file))).isFile()) throw new Error(`Non-regular consumer file refused: ${join(target, file)}`);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  targets.push(target);
}
// --check reports every stale or missing file in every consumer, then fails once.
const stale = [];
for (const target of targets) {
  if (!check) await mkdir(target, { recursive: true });
  for (const [file, expected] of Object.entries(bytes)) {
    const path = join(target, file);
    if (!check) await writeFile(path, expected);
    else if (!(await readFile(path).catch(error => { if (error.code === 'ENOENT') return null; throw error; }))?.equals(expected)) stale.push(path);
  }
}
if (stale.length) {
  console.error(`Stale consumer files (${stale.length}):\n${stale.join('\n')}`);
  process.exit(1);
}
console.log(`${check ? 'Checked' : 'Updated'} ${targets.length} consumers at ${pkg.version}`);
