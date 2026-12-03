import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  SYSTEM_THEME, THEME_CATALOG, THEME_PAIRS, THEME_PALETTES, THEME_VARIABLES,
  pairsForBrand, catalogForBrand, findPair, findTheme, applyThemeVariables,
  canonicalChoice, chooseTheme, setServerDefaultTheme, serverDefaultTheme,
} from '../src/themes.js';
import { previewCss } from '../scripts/appearance-themes.mjs';

const tokens = await readFile(new URL('../src/tokens.css', import.meta.url), 'utf8');

test('catalog keeps 14 unique saved IDs, names and aliases in seven light/dark pairs (six per brand)', () => {
  assert.equal(THEME_CATALOG.length, 14);
  const keys = [SYSTEM_THEME, ...THEME_CATALOG].flatMap(t => [t.id, t.name, ...t.aliases]);
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(THEME_PAIRS.map(p => [p.id, p.name, p.light, p.dark, p.brand]), [
    ['busnes-pair', 'Busnes', 'busnes-light', 'busnes-dark', 'ky'],
    ['heather-pair', 'Heather', 'heather-light', 'heather-dark', 'krotri'],
    ['matter-pair', 'Matter', 'light-matter', 'dark-matter', null],
    ['keystone-pair', 'Keystone', 'keystone-light', 'keystone-dark', null],
    ['forest-pair', 'Forest', 'forest-light', 'forest', null],
    ['damson-pair', 'Damson', 'damson-light', 'damson-dark', null],
    ['nord-pair', 'Nord', 'paper', 'nord', null],
  ]);
  for (const pair of THEME_PAIRS) {
    assert.ok(!keys.includes(pair.id), `${pair.id} collides with a half`);
    assert.deepEqual(THEME_CATALOG.filter(t => t.pair === pair.id).map(t => [t.id, t.scheme, t.brand]), [
      [pair.light, 'light', pair.brand],
      [pair.dark, 'dark', pair.brand],
    ]);
  }
  assert.ok(THEME_CATALOG.every(t => !t.id.endsWith('-pair')));
  assert.deepEqual(pairsForBrand('ky').map(p => p.id), ['busnes-pair', 'matter-pair', 'keystone-pair', 'forest-pair', 'damson-pair', 'nord-pair']);
  assert.deepEqual(pairsForBrand('krotri').map(p => p.id), ['heather-pair', 'matter-pair', 'keystone-pair', 'forest-pair', 'damson-pair', 'nord-pair']);
  assert.equal(catalogForBrand('ky').length, 12);
  assert.equal(catalogForBrand('krotri').length, 12);
  assert.ok(!catalogForBrand('ky').some(t => t.pair === 'heather-pair'));
  assert.ok(!catalogForBrand('krotri').some(t => t.pair === 'busnes-pair'));
});

test('removed IDs and their names resolve to nothing, so products fall back to the default', () => {
  for (const id of [
    'tropics', 'tropic-night', 'coffee', 'cyber-punk', 'neon-purple', 'space', 'sky', 'sun', 'cyber', 'oled',
    'Old Light', 'Old Dark', 'Cyber Dark', 'OLED Black',
    'white-cliffs', 'ocean', 'ocean-pair', 'White Cliffs', 'Cliffs', 'Ocean', 'Ocean Light', 'Ocean Dark',
    'polished-ky', 'patina-ky', 'ky-pair', 'Polished Ky', 'Patina Ky', 'patina', 'Patina Ky (base)', 'Ky Light', 'Ky Dark',
  ]) assert.equal(findTheme(id), undefined, id);
  const props = new Map();
  const root = { style: { setProperty: (k, v) => props.set(k, v), removeProperty: k => props.delete(k), colorScheme: '' } };
  applyThemeVariables('keystone-dark', root);
  assert.equal(applyThemeVariables('ocean', root), null);
  assert.equal(props.size, 0);
});

test('a pair ID resolves to the half for the scheme, by default the OS one', t => {
  for (const pair of THEME_PAIRS) {
    assert.equal(findTheme(pair.id, false).id, pair.light);
    assert.equal(findTheme(pair.id, true).id, pair.dark);
  }
  assert.equal(findPair('keystone-pair').name, 'Keystone');
  assert.equal(findPair('heather-pair').name, 'Heather');
  assert.equal(findPair('damson-pair').name, 'Damson');
  assert.equal(findPair('ocean-pair'), undefined);
  assert.equal(findPair('ky-pair'), undefined);
  assert.equal(findPair('keystone-dark'), undefined);
  assert.equal(findPair('Keystone'), undefined, 'pairs are saved by ID only');
  let dark = false;
  const original = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  Object.defineProperty(globalThis, 'matchMedia', { configurable: true, value: () => ({ matches: dark }) });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'matchMedia', original); else delete globalThis.matchMedia; });
  const props = new Map();
  const root = { style: { setProperty: (k, v) => props.set(k, v), removeProperty: k => props.delete(k), colorScheme: '' } };
  assert.equal(findTheme('nord-pair').id, 'paper');
  assert.equal(applyThemeVariables('nord-pair', root), 'light');
  assert.equal(props.get('--bg'), '#eceff4');
  dark = true;
  assert.equal(applyThemeVariables('nord-pair', root), 'dark');
  assert.equal(props.get('--bg'), '#2e3440');
  assert.equal(applyThemeVariables('heather-pair', root), 'dark');
  assert.equal(props.get('--bg'), '#1e212b');
  assert.equal(applyThemeVariables('busnes-pair', root), null, 'Busnes halves come from tokens.css');
  assert.equal(props.size, 0);
});

test('every non-Busnes theme has a complete palette whose scheme matches its background', () => {
  const named = THEME_CATALOG.filter(t => !t.id.startsWith('busnes-'));
  assert.deepEqual(Object.keys(THEME_PALETTES).sort(), named.map(t => t.id).sort());
  for (const theme of named) {
    const palette = THEME_PALETTES[theme.id];
    const own = {
      nord: ['danger', 'success'],
      'forest-light': ['success'],
      forest: ['success'],
      'damson-light': ['danger'],
      'damson-dark': ['danger'],
    }[theme.id] ?? [];
    assert.deepEqual(Object.keys(palette), [...Object.keys(THEME_VARIABLES).slice(0, 14), ...own], theme.id);
    const n = parseInt(palette.bg.slice(1), 16);
    const luma = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    assert.equal(theme.scheme, luma > 0.55 ? 'light' : 'dark', theme.id);
  }
});

test('legacy names and aliases resolve without rewriting the saved value', () => {
  assert.equal(findTheme('Current').id, 'dark-matter');
  assert.equal(findTheme('paper').name, 'Nord Light');
  assert.equal(findTheme('Paper Clean').id, 'paper');
  assert.equal(findTheme('nord').name, 'Nord Dark');
  assert.equal(findTheme('Nord').id, 'nord');
  assert.equal(findTheme('Light Matter').id, 'light-matter');
  assert.equal(findTheme('Forest').id, 'forest');
  assert.equal(findTheme('Nord Slate').id, 'nord');
  assert.equal(findTheme('Heather Light').id, 'heather-light');
  assert.equal(findTheme('Heather Dark').id, 'heather-dark');
  assert.equal(findTheme('Keystone Light').id, 'keystone-light');
  assert.equal(findTheme('Keystone Dark').id, 'keystone-dark');
  assert.equal(findTheme('Damson Light').id, 'damson-light');
  assert.equal(findTheme('Damson Dark').id, 'damson-dark');
  assert.equal(findTheme('system'), SYSTEM_THEME);
  assert.equal(findTheme('constructor'), undefined);
  assert.equal(findTheme(undefined), undefined);
});

test('named palettes set product variables and Busnes or system clears them', () => {
  const props = new Map();
  const root = { style: { setProperty: (k, v) => props.set(k, v), removeProperty: k => props.delete(k), colorScheme: '' } };
  assert.equal(applyThemeVariables('Keystone Dark', root), 'dark');
  assert.equal(props.get('--ink-strong'), '#eff0fa');
  assert.equal(props.get('--sidebar-start'), '#171927');
  assert.equal(props.size, 17, 'named palettes include scheme-bound status colours');
  assert.equal(props.get('--ink-muted'), 'color-mix(in srgb, #b5b8cf 90%, #1c1e2e)', 'muted text follows the palette, not Busnes');
  assert.equal(props.get('--danger'), 'var(--ky-danger-dark)');
  assert.equal(props.get('--success'), 'var(--ky-success-dark)');
  assert.equal(props.get('--warning'), 'var(--ky-warning-dark)');
  assert.equal(props.get('--panel-hover'), 'color-mix(in srgb, #1c1e2e 93%, #eff0fa)');
  applyThemeVariables('damson-dark', root);
  assert.equal(props.get('--danger'), '#ff9173', 'Damson keeps its own vermilion danger');
  assert.equal(props.get('--success'), 'var(--ky-success-dark)');
  applyThemeVariables('nord', root);
  assert.equal(props.get('--line-strong'), '#5e81ac');
  assert.equal(props.get('--danger'), '#ecc4c8');
  assert.equal(props.size, 17);
  assert.equal(applyThemeVariables('busnes-light', root), null);
  assert.equal(props.size, 0);
  assert.equal(root.style.colorScheme, '', 'Busnes scheme comes from tokens.css');
  applyThemeVariables('paper', root);
  assert.equal(root.style.colorScheme, 'light');
  applyThemeVariables('forest-light', root);
  assert.equal(props.get('--danger'), 'var(--ky-danger-light)');
  assert.equal(props.get('--success'), '#00737a', 'Forest keeps its own teal success');
  assert.equal(props.get('--warning'), 'var(--ky-warning-light)');
  assert.equal(applyThemeVariables('system', root), null);
  assert.equal(props.size, 0);
  assert.equal(root.style.colorScheme, '', 'system scheme follows tokens.css');
});

test('revised halves carry the pairs spec values with sidebarStart = sidebarEnd and no glow', () => {
  const spec = {
    'heather-light': '#f3f4f7 #ffffff #4c5061 #1b1e2b #5b4482 #ece8f5 #c8cbd6 #e9ebf0 #ffffff',
    'heather-dark': '#1e212b #282c38 #bcc1d4 #eff1f7 #baa6e3 #35314a #43485c #232632 #1e212b',
    'light-matter': '#f5efe5 #fff8ee #4c3d32 #2d1f15 #805a39 #e2d0b8 #d4c7b5 #ede2d2 #ffffff',
    'dark-matter': '#1d1b19 #292725 #cfc6bb #f0e9df #c29a72 #49392c #45403a #25221f #24170f',
    'keystone-light': '#f4f4f9 #ffffff #4b4d63 #181926 #4c42b3 #eae8fa #cacad9 #ececf4 #ffffff',
    'keystone-dark': '#13141f #1c1e2e #b5b8cf #eff0fa #a59eff #28284a #383a54 #171927 #13141f',
    'forest-light': '#f3f6ef #fcfdf9 #435342 #203322 #4b6b37 #e2ebda #c5d0bc #e8eee1 #ffffff',
    'damson-light': '#f5f4f6 #ffffff #504b57 #1f1b24 #882c5b #f6e5ee #cfc9d4 #eceaef #ffffff',
    'damson-dark': '#1d1d26 #272733 #c2bfd0 #f2f0f7 #e391c2 #412a3b #454457 #22222c #1d1d26',
    paper: '#eceff4 #ffffff #4c566a #2e3440 #4a6a94 #dbe4ef #c5cdd9 #e5e9f0 #ffffff',
  };
  for (const [id, values] of Object.entries(spec)) {
    const v = THEME_PALETTES[id];
    assert.equal([v.bg, v.panel, v.ink, v.inkStrong, v.accent, v.accentSoft, v.line, v.sidebarStart, v.buttonText].join(' '), values, id);
    assert.deepEqual([v.sidebarEnd, v.glow], [v.sidebarStart, 'transparent'], id);
  }
});

test('generated preview CSS is current and Busnes previews come from tokens.css', async () => {
  const css = previewCss(tokens);
  assert.equal(await readFile(new URL('../src/appearance-themes.css', import.meta.url), 'utf8'), css);
  assert.match(css, /\[data-ky-preview="busnes-light"\] \{ --ky-preview-bg: #f8f6f0;.*--ky-preview-accent: #bf3f18; \}/);
  assert.match(css, /\[data-ky-preview="busnes-dark"\] \{ --ky-preview-bg: #182326;/);
  assert.match(css, /:root\[data-ky-brand="krotri"\] \[data-ky-preview="system"\] \{ --ky-preview-bg: #f3f4f7; --ky-preview-sidebar: #232632; --ky-preview-ink: #1b1e2b; --ky-preview-accent: #5b4482; \}/);
  assert.match(css, /\[data-ky-preview="heather-pair"\] \{ --ky-preview-bg: #f3f4f7;.* --ky-preview-dark-bg: #1e212b;/);
  assert.match(css, /\[data-ky-preview="keystone-pair"\] \{ --ky-preview-bg: #f4f4f9;.* --ky-preview-dark-bg: #13141f;/);
  assert.match(css, /\[data-ky-preview="damson-pair"\] \{ --ky-preview-bg: #f5f4f6;.* --ky-preview-dark-bg: #1d1d26;/);
  assert.equal(css.match(/data-ky-preview=/g).length, 23);
  assert.match(css, /\[data-ky-preview="busnes-pair"\] \{ --ky-preview-bg: #f8f6f0;.* --ky-preview-dark-bg: #182326;/);
  assert.doesNotMatch(css, /undefined/);
  assert.match(tokens, /:root\[data-ky-brand="krotri"\]:not\(\[data-theme\]\):not\(\[data-ky-theme\]\)/);
});

test('a saved choice beats the server default, which beats Match system', t => {
  t.after(() => setServerDefaultTheme(null));
  assert.equal(setServerDefaultTheme('heather-pair'), 'heather-pair');
  assert.equal(serverDefaultTheme(), 'heather-pair');
  assert.equal(chooseTheme('nord'), 'nord', 'stored half beats server');
  assert.equal(chooseTheme('forest-pair'), 'forest-pair', 'stored pair beats server');
  assert.equal(chooseTheme('system'), 'system', 'a saved Match system is a choice too');
  assert.equal(chooseTheme('Current'), 'dark-matter', 'legacy names stay choices');
  assert.equal(chooseTheme(null), 'heather-pair', 'nothing saved: server default');
  assert.equal(chooseTheme('ocean'), 'heather-pair', 'a removed ID falls through to the server default');
  setServerDefaultTheme(null);
  assert.equal(chooseTheme(null), 'system', 'no server default: built-in default');
});

test('an app that never sets a server default resolves exactly as before', () => {
  assert.equal(serverDefaultTheme(), null);
  for (const saved of [null, undefined, '', 'sky', 'ocean', 'patina-ky', 42]) assert.equal(chooseTheme(saved), 'system');
  for (const saved of ['system', 'busnes-light', 'heather-pair', 'keystone-dark', 'damson-light', 'nord-pair']) assert.equal(chooseTheme(saved), saved);
});

test('the server default accepts only catalog IDs, canonicalised', t => {
  t.after(() => setServerDefaultTheme(null));
  assert.equal(setServerDefaultTheme('Current'), 'dark-matter', 'alias resolves to its ID');
  assert.equal(canonicalChoice('busnes-pair'), 'busnes-pair');
  assert.equal(canonicalChoice('heather-pair'), 'heather-pair');
  for (const bad of ['sky', 'ocean', 'patina-ky', '', 'javascript:alert(1)', {}, 7, undefined]) {
    setServerDefaultTheme('nord');
    assert.equal(setServerDefaultTheme(bad), null, String(bad));
    assert.equal(chooseTheme(null), 'system', 'an unknown default clears rather than keeping the old one');
  }
});
