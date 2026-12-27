import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { buildBrand } from '../scripts/brand.mjs';
import { catalogForBrand, chooseTheme, findPair, findTheme, pairsForBrand, setServerDefaultTheme } from '../src/themes.js';

const ky = JSON.parse(await readFile(new URL('../src/brand.json', import.meta.url), 'utf8'));
const brand = JSON.parse(await readFile(new URL('../src/brand-krotri.json', import.meta.url), 'utf8'));

const envFor = profile => ({ ...process.env, KY_BRAND: profile });

// The two flavours, as ky-launch#11 tables them. Icons are not a ky-ui asset: each app's
// build copies them (generic Ky icons, or krotri-brand-assets for hosted builds).
const NBSP = '\u00a0';
const FLAVOURS = {
  ky: {
    source: ky, suite: 'Ky', theme: 'system', light: 'busnes-light', dark: 'busnes-dark', other: 'heather-pair',
    operatorLine: 'Built on Ky Technologies.',
    names: ['KyPost', 'KyDrive', 'KyCalendar', 'KyNotes', 'KyMessages', 'KyVault', 'KyIdentity', 'KyVerify', 'KyAuth', 'KyVault'],
  },
  krotri: {
    source: brand, suite: 'Krotri', theme: 'heather-pair', light: 'heather-light', dark: 'heather-dark', other: 'busnes-pair',
    operatorLine: `Krotri, built on Ky${NBSP}Technologies.`,
    names: ['Krotri Mail', 'Krotri Drive', 'Krotri Calendar', 'Krotri Notes', 'Krotri Chat', 'Krotri Vault',
      'Krotri Account', 'Krotri Verify', 'Krotri Auth', 'Krotri Vault extension'],
  },
};

test('each flavour matches the ky-launch#11 table: names, theme and operator line', () => {
  for (const [profile, want] of Object.entries(FLAVOURS)) {
    const { source } = want;
    const built = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/brand.mjs', import.meta.url))], { env: envFor(profile) }));
    assert.equal(source.brand, profile, 'the slug names the flavour that catalogForBrand filters on');
    assert.equal(source.suite, want.suite);
    assert.deepEqual(Object.values(source.products).map(p => p.name), want.names);
    assert.deepEqual(Object.values(built.products).map(p => p.title), want.names);
    assert.equal(source.strings.operatorLine, want.operatorLine);
    assert.equal(built.strings.operatorLine, want.operatorLine);
    assert.equal(built.defaultTheme, want.theme);
    // The picker offers the flavour's own pair and never the other flavour's.
    const ids = catalogForBrand(source.brand).map(t => t.id);
    assert.ok(ids.includes(want.light) && ids.includes(want.dark), `${profile} picker`);
    assert.ok(pairsForBrand(source.brand).some(p => p.id === findTheme(want.light).pair));
    assert.ok(!pairsForBrand(source.brand).some(p => p.id === want.other), `${profile} hides ${want.other}`);
  }
});

test('brand builds resolve the initial theme against the shipped catalog', () => {
  assert.equal(ky.defaultTheme, 'system');
  assert.equal(brand.defaultTheme, 'heather-pair');
  const generator = fileURLToPath(new URL('../scripts/brand.mjs', import.meta.url));
  const generate = profile => JSON.parse(execFileSync(process.execPath, [generator], { env: envFor(profile) }));
  assert.equal(generate().defaultTheme, 'system');
  assert.equal(generate('krotri').defaultTheme, findPair('heather-pair') ? 'heather-pair' : 'system');
  assert.equal(JSON.parse(buildBrand({ ...ky, defaultTheme: 'not-in-the-catalog' })).defaultTheme, 'system');
});

test('the brand default applies only until a suite default or user choice wins', t => {
  t.after(() => setServerDefaultTheme(null));
  const { defaultTheme } = JSON.parse(buildBrand(brand));
  setServerDefaultTheme(defaultTheme);
  assert.equal(chooseTheme(null), defaultTheme);
  assert.equal(chooseTheme('busnes-dark'), 'busnes-dark');
  assert.equal(chooseTheme('system'), 'system');
  setServerDefaultTheme('nord-pair');
  assert.equal(chooseTheme(null), 'nord-pair');
  assert.equal(chooseTheme('system'), 'system');
});

test('Ky restores the historical display names and mail subject without changing the schema or IDs', () => {
  assert.deepEqual(Object.keys(ky), Object.keys(brand).filter(key => key !== 'legal'));
  assert.deepEqual(Object.keys(ky.strings), Object.keys(brand.strings));
  assert.equal(ky.schema, brand.schema);
  assert.equal(ky.suite, 'Ky');
  assert.deepEqual(ky.strings, {
    operatorLine: 'Built on Ky Technologies.',
    technologyLine: 'Built on Ky Technologies.',
    encryptedMailSubject: '[Encrypted] Email Sent by KyPost',
    browserTrustLine: 'In a browser, you trust this server to send you the right code each time you open the app.',
    phoneAppsLine: "The phone apps are signed and don't load their code from the server.",
    phoneSignInLine: '',
  });
  const names = {
    kypost: 'KyPost', kydrive: 'KyDrive', kycalendar: 'KyCalendar', kynotes: 'KyNotes', kymessage: 'KyMessages',
    kyvault: 'KyVault', kyidentity: 'KyIdentity', kyverify: 'KyVerify', kyauth: 'KyAuth', 'kyvault-extension': 'KyVault',
  };
  assert.deepEqual(Object.keys(ky.products), Object.keys(brand.products));
  for (const [id, product] of Object.entries(ky.products)) {
    assert.deepEqual(Object.keys(product), Object.keys(brand.products[id]));
    assert.equal(product.name, names[id]);
    assert.equal(product.short, names[id]);
    assert.equal(product.launcherLabel, names[id]);
    assert.ok(!product.legacy.includes(product.name));
  }
  assert.doesNotMatch(JSON.stringify(ky), /krotri|busnes\.app/i);
});

test('the brand line is the krotri.com footer sentence', () => {
  // Owner, 5 Dec 2026: Krotri is a registered d/b/a, so the line names Krotri, not the LLC. No ™ or ®.
  assert.equal(brand.strings.operatorLine, 'Krotri, built on Ky Technologies.');
  assert.equal(brand.operator, 'busnes.app LLC');
  const shown = JSON.stringify({ ...brand, products: Object.values(brand.products).map(({ name, short, launcherLabel }) => [name, short, launcherLabel]) });
  assert.doesNotMatch(shown, /[™®]|trade name|doing business as|Zentri/);
  assert.equal(brand.strings.technologyLine, 'Built on Ky Technologies.');
  assert.equal(brand.strings.encryptedMailSubject, '[Encrypted] Email sent by Krotri Mail');
  assert.equal(brand.strings.browserTrustLine, "In a browser, you trust Krotri's server to send you the right code each time you open the app.");
  assert.equal(brand.strings.phoneAppsLine, "The phone apps are signed and don't load their own code from the server.");
  assert.equal(brand.strings.phoneSignInLine, 'Signing in to them opens a Krotri Account page in the browser, and you trust that page the same way.');
});

test('only the Krotri brand build supplies legal links, without changing the profile strings', () => {
  const generator = fileURLToPath(new URL('../scripts/brand.mjs', import.meta.url));
  for (const [profile, source] of [['ky', ky], ['krotri', brand]]) {
    const built = JSON.parse(execFileSync(process.execPath, [generator], { env: envFor(profile) }));
    assert.deepEqual(built.strings, source.strings);
    if (profile === 'ky') {
      assert.equal(Object.hasOwn(source, 'legal'), false);
      assert.equal(Object.hasOwn(built, 'legal'), false);
    } else {
      assert.deepEqual(built.legal, { eula: 'https://krotri.com/eula.html', privacy: 'https://krotri.com/privacy.html' });
    }
  }
});

test('the suite and products get the approved display and launcher names without changing IDs', () => {
  assert.equal(brand.suite, 'Krotri');
  assert.equal(brand.site, 'https://krotri.com');
  const labels = {
    kypost: 'Mail', kydrive: 'Drive', kycalendar: 'Calendar', kynotes: 'Notes', kymessage: 'Chat',
    kyvault: 'Vault', kyidentity: 'Account', kyverify: 'Verify', kyauth: 'Auth', 'kyvault-extension': 'Vault',
  };
  const names = Object.fromEntries(Object.entries(labels).map(([id, label]) => [id,
    `Krotri ${label}${id === 'kyvault-extension' ? ' extension' : ''}`]));
  assert.deepEqual(Object.fromEntries(Object.entries(brand.products).map(([id, p]) => [id, p.name])), names);
  for (const [id, p] of Object.entries(brand.products)) {
    assert.equal(p.launcherLabel, labels[id], `${id} launcher label`);
    assert.equal(p.short, id === 'kyvault-extension' ? 'Krotri' : labels[id], `${id} short name`);
    assert.ok(p.legacy.length, `${id} legacy names`);
    for (const old of p.legacy) assert.ok(!Object.values(names).includes(old), `${id}: ${old} is a current name`);
  }
});

test('check-brand flags old names in user-facing files and honours reasoned exceptions', async t => {
  const repo = await mkdtemp(join(tmpdir(), 'ky-ui-brand-test-'));
  t.after(() => rm(repo, { recursive: true, force: true }));
  await mkdir(join(repo, 'web/src/ky-ui'), { recursive: true });
  await mkdir(join(repo, 'internal'));
  await cp(new URL('../src/check-brand.mjs', import.meta.url), join(repo, 'web/src/ky-ui/check-brand.mjs'));
  for (const file of ['brand.json', 'brand-krotri.json']) {
    await cp(new URL(`../src/${file}`, import.meta.url), join(repo, 'web/src/ky-ui', file));
  }
  const files = {
    'web/index.html': '<title>KyDrive</title>\n',
    'web/src/App.tsx': "// KyDrive comment\nconst a = KyDriveApp;\nconst b = 'kydrive-key';\n/* KyDrive\n   block without stars */\n{/* KyDrive */}\n<!-- KyDrive -->\n/* KyDrive */\nconst c = 'https://kyidentity.example';\n<h1>Krotri Drive</h1>\n",
    'web/src/Login.tsx': "<p>Continue with KyIdentity</p>\n",
    'web/src/App.test.tsx': "expect('KyDrive')\n",
    'web/README.md': 'KyDrive\n',
    'web/src/ky-ui/extra.js': "'KyPost'\n",
    'internal/config.go': 'const DefaultAppName = "KyDrive"\n',
  };
  for (const [file, body] of Object.entries(files)) await writeFile(join(repo, file), body);
  execFileSync('git', ['init', '-q'], { cwd: repo });
  execFileSync('git', ['add', '.'], { cwd: repo });
  const runAs = (profile, ...dirs) => spawnSync(process.execPath, ['web/src/ky-ui/check-brand.mjs', ...dirs], {
    cwd: repo, encoding: 'utf8', env: envFor(profile),
  });
  const run = (...dirs) => runAs('krotri', ...dirs);
  const publicCheck = runAs(undefined, 'web');
  assert.equal(publicCheck.status, 1);
  assert.match(publicCheck.stderr, /App\.tsx:.*Krotri Drive/);
  assert.doesNotMatch(publicCheck.stderr, /index\.html|Login\.tsx/);

  let result = run('web');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /web\/index\.html:1: <title>KyDrive<\/title>/);
  assert.match(result.stderr, /web\/src\/Login\.tsx:1: /);
  await writeFile(join(repo, 'web/src/Late.tsx'), [
    "const u = 'KyPost'; // ok",
    "const v = 'https://x.example/KyNotes';",
    '<p>Help // KyDrive</p>',
    "/* label */ const title = 'KyDrive';",
    '/* opens',
    "   still a comment, KyDrive */ const after = 'KyAuth';",
    'const value = 1; /*',
    '   KyDrive only in a comment */',
    '<input accept="image/*" /> KyNotes',
    "const t = 'KyVerify'; /* opens",
    '   closes */',
    '// Handles /assets/*',
    "const late = 'KyPost';",
    'const x = 1; // see /*',
    "const later = 'KyDrive';",
    'const label = "Don\'t"; /* KyDrive */',
    'const s = "x\\" /* "; const t = \'KyNotes\';',
    '',
  ].join('\n'));
  execFileSync('git', ['add', '.'], { cwd: repo });
  const late = run('web').stderr;
  assert.match(late, /Late\.tsx:1: /, 'a trailing comment does not hide a literal');
  assert.match(late, /Late\.tsx:2: /, 'a URL is not a comment');
  assert.match(late, /Late\.tsx:3: /, 'an inline // in JSX text is copy');
  assert.match(late, /Late\.tsx:4: /, 'code after a block comment is scanned');
  assert.match(late, /Late\.tsx:6: .*KyAuth/, 'code after a block closes is scanned');
  assert.doesNotMatch(late, /Late\.tsx:(5|7|8): /, 'block comments, also opened after code, are skipped');
  assert.match(late, /Late\.tsx:9: /, 'a /* inside a string opens no comment');
  assert.match(late, /Late\.tsx:10: .*KyVerify/, 'code before a block opens is scanned');
  assert.match(late, /Late\.tsx:13: .*KyPost/, 'a /* in a whole-line // comment opens no block');
  assert.match(late, /Late\.tsx:15: .*KyDrive/, 'a /* after an inline // opens no block');
  assert.doesNotMatch(late, /Late\.tsx:16: /, 'an apostrophe inside a double-quoted string is not a quote');
  assert.match(late, /Late\.tsx:17: .*KyNotes/, 'an escaped quote does not end the string');
  await rm(join(repo, 'web/src/Late.tsx'));
  execFileSync('git', ['add', '-A'], { cwd: repo });
  // Comments, identifiers, lowercase IDs, tests, docs, the ky-ui copy and unscanned dirs pass.
  assert.doesNotMatch(result.stderr, /App\.tsx|App\.test|README|extra\.js|config\.go/);

  await writeFile(join(repo, 'brand-allow.txt'), 'web/index\\.html:KyDrive\n');
  assert.match(run('web').stderr, /needs `path-regex:line-regex {2}# reason`/);
  await writeFile(join(repo, 'brand-allow.txt'), 'web/index\\.html:KyDrive  #\n');
  assert.match(run('web').stderr, /needs `path-regex:line-regex {2}# reason`/, 'an empty reason fails');
  // The path regex must match the whole path.
  await writeFile(join(repo, 'brand-allow.txt'), 'web/src/Login:KyIdentity  # wrong path\nsrc/Login\\.tsx:KyIdentity  # partial path\n');
  assert.match(run('web').stderr, /Login\.tsx:1/);

  await writeFile(join(repo, 'brand-allow.txt'), '# Exceptions\nweb/src/Login\\.tsx:KyIdentity  # SSO button, Krotri Account PR\n');
  result = run('web');
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, /Login\.tsx/);
  assert.match(result.stderr, /index\.html/);

  await writeFile(join(repo, 'web/index.html'), [
    '<title>Krotri Drive</title><p>Welcome to Zentri.</p>',
    '<p>Zentri users can share files.</p>',
    '<p>Zentri’s products</p>',
    '<p>Zentri.me Drive at krotri.example or mail@Zentri.example</p>',
    '<a href="https://example.test/Zentri">Help</a>',
    '<a href="Zentri://account">Account</a>',
    '<p data-brand="zentri" data-client="Zentri-Drive" id="Zentri_Drive">Krotri, built on Ky Technologies.</p>',
    "<p>Docs at Zentri.example and Zentri.media</p><script>const host = 'Zentri.example';</script>",
  ].join('\n'));
  result = run('web');
  assert.equal(result.status, 1);
  assert.deepEqual([...result.stderr.matchAll(/web\/index\.html:(\d+):/g)].map(match => match[1]), ['1', '2', '3', '4']);

  await writeFile(join(repo, 'web/index.html'), '<title>Krotri Drive</title>\n');
  result = run('web');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /check-brand: 3 files clean/);

  // The capsule identity is caught once Go is scanned, and an allow line can keep it.
  assert.equal(run('web', 'internal').status, 1);
  await writeFile(join(repo, 'brand-allow.txt'), 'internal/config\\.go:DefaultAppName = "KyDrive"  # KyRecovery capsule identity\n', { flag: 'a' });
  assert.equal(run('web', 'internal').status, 0);
  assert.throws(() => execFileSync(process.execPath, ['web/src/ky-ui/check-brand.mjs'], { cwd: repo, stdio: 'pipe' }), /Usage/);

  const enterprise = {
    ...ky, brand: 'northstar', suite: 'Northstar',
    products: { kydrive: { name: 'Northstar Drive', short: 'Drive', launcherLabel: 'Files', legacy: [] } },
  };
  await writeFile(join(repo, 'web/src/ky-ui/brand.json'), JSON.stringify(enterprise));
  await writeFile(join(repo, 'web/src/App.tsx'), '<h1>Northstar Drive</h1>\n');
  await writeFile(join(repo, 'web/index.html'), `<title>Northstar Drive</title><footer>${enterprise.strings.operatorLine}</footer>\n`);
  result = runAs(undefined, 'web');
  assert.equal(result.status, 0, result.stderr);
  await writeFile(join(repo, 'web/index.html'), '<title>Zentri Drive</title>\n');
  assert.match(runAs(undefined, 'web').stderr, /index\.html:1: <title>Zentri Drive/);
});

test('check-brand gates untracked build output, not just input sources', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ky-ui-brand-build-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'dist/assets'), { recursive: true });
  const checker = new URL('../src/check-brand.mjs', import.meta.url);
  const generator = new URL('../scripts/brand.mjs', import.meta.url);
  const build = async profile => {
    const { products, strings } = JSON.parse(execFileSync(process.execPath, [fileURLToPath(generator)], { env: envFor(profile) }));
    const mail = products.kypost;
    await writeFile(join(root, 'dist/index.html'), `<title>${mail.title}</title><footer>${strings.technologyLine}</footer>`);
    await writeFile(join(root, 'dist/manifest.webmanifest'), JSON.stringify({ id: 'kypost', ...mail.manifest }));
    await writeFile(join(root, 'dist/assets/brand.js'), `const subject = ${JSON.stringify(strings.encryptedMailSubject)};`);
  };
  const check = profile => spawnSync(process.execPath, [checker.pathname, '--built', 'dist'], {
    cwd: root, encoding: 'utf8', env: envFor(profile),
  });
  await build(undefined);
  assert.equal(check(undefined).status, 0);
  const kyAsHosted = check('krotri');
  assert.equal(kyAsHosted.status, 1);
  assert.match(kyAsHosted.stderr, /dist\/index\.html:1: <title>KyPost/);
  assert.match(kyAsHosted.stderr, /missing Krotri display branding/);

  await build('krotri');
  assert.equal(check('krotri').status, 0);
  for (const profile of [undefined, 'ky', 'Krotri', 'krotri ', 'unknown']) {
    const hostedAsKy = check(profile);
    assert.equal(hostedAsKy.status, 1, `KY_BRAND=${JSON.stringify(profile)}`);
    assert.match(hostedAsKy.stderr, /dist\/index\.html:1: <title>Krotri Mail/);
    assert.match(hostedAsKy.stderr, /dist\/manifest\.webmanifest:1:/);
  }

  await writeFile(join(root, 'dist/index.html'), '<title>KyPost</title>');
  const mixed = check('krotri');
  assert.equal(mixed.status, 1);
  assert.match(mixed.stderr, /dist\/index\.html:1: <title>KyPost/);
  assert.doesNotMatch(mixed.stderr, /missing Krotri/);
  assert.equal(check().status, 1, 'a public build also rejects mixed output');

  await rm(join(root, 'dist/manifest.webmanifest'));
  await rm(join(root, 'dist/assets/brand.js'));
  await writeFile(join(root, 'dist/index.html'), '<!-- Krotri --><a href="https://Krotri.com">Help</a>');
  const missing = check('krotri');
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /missing Krotri display branding/);
  assert.equal(check().status, 1, 'a hosted URL still ships in public output');
});
