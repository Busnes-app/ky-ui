import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildBrand } from '../scripts/brand.mjs';
import { legalFooterSnippet, SNIPPETS } from '../scripts/legal-footer.mjs';
import { LEGAL_LINKS, codeNotice, fillLegalFooter, legalFooterHTML, legalFooterModel, renderLegalFooter } from '../src/legal-footer.js';

const ky = JSON.parse(await readFile(new URL('../src/brand.json', import.meta.url), 'utf8'));
const krotri = JSON.parse(await readFile(new URL('../src/brand-krotri.json', import.meta.url), 'utf8'));
const NBSP = '\u00a0';

// A minimal DOM: enough to read back what the renderer built.
class Node {
  constructor(doc, tag) { Object.assign(this, { ownerDocument: doc, tagName: tag, attributes: {}, children: [], text: '' }); }
  set className(value) { this.attributes.class = value; }
  get className() { return this.attributes.class ?? ''; }
  get classList() { return { add: name => { this.className = [...new Set([...this.className.split(' ').filter(Boolean), name])].join(' '); } }; }
  set textContent(value) { this.text = value; this.children = []; }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.text = ''; this.children = nodes; }
}
const fakeDocument = () => { const doc = { createElement: tag => new Node(doc, tag) }; return doc; };
const shape = node => [node.tagName, node.attributes, node.text, node.children.map(shape)];

test('the Krotri footer is EULA · Privacy Policy, then the operator line, then the notice', () => {
  assert.deepEqual(LEGAL_LINKS.map(({ label }) => label), ['EULA', 'Privacy Policy']);
  const model = legalFooterModel(krotri);
  assert.deepEqual(model, {
    links: [
      { label: 'EULA', href: 'https://krotri.com/eula.html' },
      { label: 'Privacy Policy', href: 'https://krotri.com/privacy.html' },
    ],
    line: `Krotri, built on Ky${NBSP}Technologies.`,
    notice: "Code not verified: you're trusting Krotri's server for this page.",
  });
  assert.deepEqual(legalFooterModel(JSON.parse(buildBrand(krotri))), model, 'the generated build renders the same footer');
  assert.equal(legalFooterModel(krotri, { notice: false }).notice, null);
});

test('the Ky footer has no Krotri links: only its own line and notice', () => {
  const model = legalFooterModel(ky);
  assert.deepEqual(model, {
    links: [],
    line: 'Built on Ky Technologies.',
    notice: "Code not verified: you're trusting Ky's server for this page.",
  });
  assert.deepEqual(legalFooterModel(JSON.parse(buildBrand(ky))), model);
  assert.doesNotMatch(legalFooterHTML(ky), /krotri|EULA|Privacy/i);
});

test('the renderer refuses a footer it cannot draw correctly', () => {
  assert.throws(() => legalFooterModel({ ...krotri, strings: {} }), /operatorLine/);
  assert.throws(() => legalFooterModel({ ...krotri, strings: { operatorLine: '  ' } }), /operatorLine/);
  assert.throws(() => codeNotice({}), /suite/);
  for (const eula of ['javascript:alert(1)', 'http://krotri.com/eula.html', '/eula.html', 'https://x.test/"><script>', '', undefined]) {
    assert.throws(() => legalFooterModel({ ...krotri, legal: { ...krotri.legal, eula } }), /legal\.eula/, String(eula));
  }
  assert.throws(() => legalFooterModel({ ...krotri, legal: { eula: krotri.legal.eula } }), /legal\.privacy/);
});

test('renderLegalFooter and fillLegalFooter build the same DOM', () => {
  const doc = fakeDocument();
  const footer = renderLegalFooter(krotri, { document: doc });
  const link = (href, label) => ['a', { href, target: '_blank', rel: 'noopener noreferrer' }, label, []];
  const want = ['footer', { class: 'ky-legal-footer' }, '', [
    ['div', { class: 'ky-legal-links' }, '', [
      link(krotri.legal.eula, 'EULA'),
      ['span', { 'aria-hidden': 'true' }, '·', []],
      link(krotri.legal.privacy, 'Privacy Policy'),
    ]],
    ['p', { class: 'ky-legal-line' }, krotri.strings.operatorLine, []],
    ['p', { class: 'ky-code-notice', role: 'note' }, codeNotice(krotri), []],
  ]];
  assert.deepEqual(shape(footer), want);

  const owned = doc.createElement('footer');
  owned.className = 'ky-legal-footer';
  owned.append(doc.createElement('p'));
  assert.equal(fillLegalFooter(owned, krotri), owned);
  assert.deepEqual(shape(owned), want, 'filling replaces stale children');
  const bare = fillLegalFooter(doc.createElement('footer'), ky, { notice: false });
  assert.deepEqual(shape(bare), ['footer', { class: 'ky-legal-footer' }, '', [['p', { class: 'ky-legal-line' }, ky.strings.operatorLine, []]]]);
});

test('the static snippets are generated from the profiles and current', async () => {
  assert.deepEqual(Object.keys(SNIPPETS).sort(), ['legal-footer-krotri-site.html', 'legal-footer-krotri.html', 'legal-footer-site.html', 'legal-footer.html']);
  for (const [file, { source, site }] of Object.entries(SNIPPETS)) {
    const brand = JSON.parse(await readFile(new URL(`../src/${source}`, import.meta.url), 'utf8'));
    const snippet = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.equal(snippet, legalFooterSnippet(brand, source, { site }), `${file}: run npm run generate:legal-footer`);
    assert.equal(site, file.endsWith('-site.html'), file);
    // App pages carry the notice; static sites are not app pages and never do.
    assert.equal(snippet.includes('Code not verified'), !site, file);
    assert.ok(snippet.includes(legalFooterHTML(brand, { notice: !site })), file);
  }
  const krotriSite = await readFile(new URL('../src/legal-footer-krotri-site.html', import.meta.url), 'utf8');
  assert.equal(krotriSite.split('\n')[1], legalFooterHTML(krotri, { notice: false }));
  assert.match(krotriSite, /EULA<\/a>.*Privacy Policy<\/a><\/div><p class="ky-legal-line">Krotri, built on Ky&nbsp;Technologies\.<\/p><\/footer>/);
  assert.equal(legalFooterHTML(krotri), '<footer class="ky-legal-footer"><div class="ky-legal-links">'
    + '<a href="https://krotri.com/eula.html" target="_blank" rel="noopener noreferrer">EULA</a><span aria-hidden="true">·</span>'
    + '<a href="https://krotri.com/privacy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a></div>'
    + '<p class="ky-legal-line">Krotri, built on Ky&nbsp;Technologies.</p>'
    + '<p class="ky-code-notice" role="note">Code not verified: you\'re trusting Krotri\'s server for this page.</p></footer>');
  assert.equal(legalFooterHTML({ suite: 'A&B', strings: { operatorLine: '<b>A & B</b>' } }, { notice: false }),
    '<footer class="ky-legal-footer"><p class="ky-legal-line">&lt;b&gt;A &amp; B&lt;/b&gt;</p></footer>');
});

test('the README shows the generated Krotri snippet, not a hand-written copy', async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const section = readme.slice(readme.indexOf('### Legal footer'), readme.indexOf('### Account footer'));
  assert.ok(section.includes(`\n${legalFooterHTML(krotri)}\n`));
  assert.doesNotMatch(section, /<a href=\{brand/, 'no JSX copy of the markup');
});

test('legal-footer.js is import-free and names no flavour, so any build can bundle it', async () => {
  const source = await readFile(new URL('../src/legal-footer.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /^\s*import\b/m);
  assert.doesNotMatch(source, /krotri|zentri/i);
});

test('check-brand --built fails a Krotri sign-in or shell page without the exact legal footer', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ky-ui-legal-built-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'dist/assets'), { recursive: true });
  const checker = new URL('../src/check-brand.mjs', import.meta.url).pathname;
  const check = profile => spawnSync(process.execPath, [checker, '--built', 'dist'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, KY_BRAND: profile },
  });
  const footer = legalFooterHTML(krotri);
  const page = (body, cls = 'ky-auth') => `<!doctype html><title>Krotri Mail</title><main class="${cls}"><div class="ky-auth-body"><h1>Krotri Mail</h1></div>${body}</main>`;
  const write = (file, body) => writeFile(join(root, 'dist', file), body);

  await write('index.html', page(footer));
  assert.equal(check('krotri').status, 0, check('krotri').stderr);
  // The notice is not gated: the site variant passes the links-and-line check as well.
  await write('index.html', page(legalFooterHTML(krotri, { notice: false })));
  assert.equal(check('krotri').status, 0);
  await write('index.html', page(footer, 'ky-app shell'));
  assert.equal(check('krotri').status, 0);
  // Go's html/template and hand-written pages may spell the line's U+00A0 differently.
  for (const spelled of [NBSP, '&#160;', '&#xA0;']) {
    await write('index.html', page(footer.replace('&nbsp;', spelled)));
    assert.equal(check('krotri').status, 0, spelled);
  }

  const fails = async (body, pattern, cls) => {
    await write('index.html', page(body, cls));
    const result = check('krotri');
    assert.equal(result.status, 1, body);
    assert.match(result.stderr, pattern);
  };
  await fails('', /dist\/index\.html: Krotri sign-in or shell page legal footer: no <footer class="ky-legal-footer">/);
  // A nested tag or an out-of-range entity neither hides a wrong line nor crashes the check.
  await fails(footer.replace('Krotri, built', 'Krotri<<b>x>, built'), /line "Krotrix>, built on Ky.Technologies\.", want/);
  await fails(footer.replace('Krotri, built', '&#99999999;Krotri, built'), /line "&#99999999;Krotri/);
  await fails(`<!-- ${footer} -->`, /no <footer/, 'ky-app');
  await fails(footer.replace('&nbsp;', ' '), /line "Krotri, built on Ky Technologies\.", want/);
  await fails(footer.replace(/<p class="ky-legal-line">.*?<\/p>/, ''), /no <p class="ky-legal-line">/);
  await fails(footer.replace('eula.html', 'terms.html'), /links .*terms\.html.*, want/);
  await fails(footer.replace(/<div class="ky-legal-links">.*?<\/div>/, ''), /links \[\], want/);
  await fails(footer.replace('>EULA<', '>Terms<'), /links \[\["Terms"/);
  const swapped = footer.replace(/(<a [^>]*>EULA<\/a>)(<span[^>]*>·<\/span>)(<a [^>]*>Privacy Policy<\/a>)/, '$3$2$1');
  await fails(swapped, /links \[\["Privacy Policy"/);
  const after = footer.replace(/(<div class="ky-legal-links">.*?<\/div>)(<p class="ky-legal-line">.*?<\/p>)/, '$2$1');
  await fails(after, /links after the operator line/);

  // A page that is neither sign-in nor shell, and every Ky build, is not gated.
  await write('index.html', '<!doctype html><title>Krotri Mail</title><div id="root"></div><div class="ky-auth-legal"></div>');
  assert.equal(check('krotri').status, 0);
  await write('index.html', page('').replaceAll('Krotri Mail', 'KyPost'));
  assert.equal(check('ky').status, 0, 'the Ky build has its own footer rules');
});

test('check-brand --built reads an SPA shell and its footer across script chunks', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ky-ui-legal-spa-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'dist/assets'), { recursive: true });
  const checker = new URL('../src/check-brand.mjs', import.meta.url).pathname;
  const check = () => spawnSync(process.execPath, [checker, '--built', 'dist'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, KY_BRAND: 'krotri' },
  });
  await writeFile(join(root, 'dist/index.html'), '<!doctype html><title>Krotri Mail</title><div id="root"></div><script type="module" src="/assets/index.js"></script>');
  await writeFile(join(root, 'dist/assets/index.js'), 'const a=e("main",{className:"ky-app"});');
  let result = check();
  assert.equal(result.status, 1);
  for (const what of ['ky-legal-footer class', 'ky-legal-line class', 'EULA label', 'EULA URL', 'Privacy Policy label', 'Privacy Policy URL', 'operator line']) {
    assert.match(result.stderr, new RegExp(`dist/assets/index\\.js: Krotri sign-in or shell script legal footer: no ${what}`));
  }
  // The renderer in one chunk and the brand build (minified, U+00A0 escaped) in another pass.
  await writeFile(join(root, 'dist/assets/footer.js'), await readFile(new URL('../src/legal-footer.js', import.meta.url), 'utf8'));
  const build = JSON.stringify(JSON.parse(buildBrand(krotri))).replace(NBSP, '\\xA0').replaceAll('/', '\\/');
  await writeFile(join(root, 'dist/assets/brand.js'), `const b=${build};`);
  result = check();
  assert.equal(result.status, 0, result.stderr);
  await writeFile(join(root, 'dist/assets/brand.js'), `const b=${build.replace('\\xA0', ' ')};`);
  assert.match(check().stderr, /script legal footer: no operator line/, 'a plain space is not the line');
});
