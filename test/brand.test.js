import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const brand = JSON.parse(await readFile(new URL('../src/brand.json', import.meta.url), 'utf8'));

test('the brand line is the zentri.me footer sentence', () => {
  // The owner's line of 1 Dec 2026: a d/b/a, not a trademark, so no ™ or ®.
  assert.equal(brand.strings.operatorLine, 'Zentri.me is a trade name of busnes.app LLC. Built on Ky Technologies.');
  assert.equal(brand.strings.legalName, 'busnes.app LLC, doing business as Zentri.me');
  assert.doesNotMatch(JSON.stringify(brand), /[™®]|operated by busnes\.app/i);
  assert.equal(brand.strings.technologyLine, 'Built on Ky Technologies.');
  assert.equal(brand.strings.encryptedMailSubject, '[Encrypted] Email sent by Zentri.me Mail');
});

test('the suite and products get the approved display and launcher names without changing IDs', () => {
  assert.equal(brand.suite, 'Zentri.me');
  assert.equal(brand.brand, 'zentri');
  assert.equal(brand.site, 'https://zentri.me');
  const labels = {
    kypost: 'Mail', kydrive: 'Drive', kycalendar: 'Calendar', kynotes: 'Notes', kymessage: 'Chat',
    kyvault: 'Vault', kyidentity: 'Account', kyverify: 'Verify', kyauth: 'Auth', 'kyvault-extension': 'Vault',
  };
  const names = Object.fromEntries(Object.entries(labels).map(([id, label]) => [id,
    `Zentri.me ${label}${id === 'kyvault-extension' ? ' extension' : ''}`]));
  assert.deepEqual(Object.fromEntries(Object.entries(brand.products).map(([id, p]) => [id, p.name])), names);
  for (const [id, p] of Object.entries(brand.products)) {
    assert.equal(p.launcherLabel, labels[id], `${id} launcher label`);
    assert.equal(p.short, id === 'kyvault-extension' ? 'Zentri.me' : labels[id], `${id} short name`);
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
  await cp(new URL('../src/brand.json', import.meta.url), join(repo, 'web/src/ky-ui/brand.json'));
  const files = {
    'web/index.html': '<title>KyDrive</title>\n',
    'web/src/App.tsx': "// KyDrive comment\nconst a = KyDriveApp;\nconst b = 'kydrive-key';\n/* KyDrive\n   block without stars */\n{/* KyDrive */}\n<!-- KyDrive -->\n/* KyDrive */\nconst c = 'https://kyidentity.example';\n<h1>Zentri.me Drive</h1>\n",
    'web/src/Login.tsx': "<p>Continue with KyIdentity</p>\n",
    'web/src/App.test.tsx': "expect('KyDrive')\n",
    'web/README.md': 'KyDrive\n',
    'web/src/ky-ui/extra.js': "'KyPost'\n",
    'internal/config.go': 'const DefaultAppName = "KyDrive"\n',
  };
  for (const [file, body] of Object.entries(files)) await writeFile(join(repo, file), body);
  execFileSync('git', ['init', '-q'], { cwd: repo });
  execFileSync('git', ['add', '.'], { cwd: repo });
  const run = (...dirs) => spawnSync(process.execPath, ['web/src/ky-ui/check-brand.mjs', ...dirs], { cwd: repo, encoding: 'utf8' });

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

  await writeFile(join(repo, 'brand-allow.txt'), '# Exceptions\nweb/src/Login\\.tsx:KyIdentity  # SSO button, Zentri Account PR\n');
  result = run('web');
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, /Login\.tsx/);
  assert.match(result.stderr, /index\.html/);

  await writeFile(join(repo, 'web/index.html'), [
    '<title>Zentri.me Drive</title><p>Welcome to Zentri.</p>',
    '<p>Zentri users can share files.</p>',
    '<p>Zentri’s products</p>',
    '<p>Zentri.me Drive at Zentri.example or mail@Zentri.example</p>',
    '<a href="https://example.test/Zentri">Help</a>',
    '<a href="Zentri://account">Account</a>',
    '<p data-brand="zentri" data-client="Zentri-Drive" id="Zentri_Drive">Zentri.me is a trade name of busnes.app LLC. Built on Ky Technologies.</p>',
    '<footer>Zentri.me is operated by busnes.app LLC and built on Ky Technologies.</footer>',
    '<p class="ky-auth-legal">Operated by busnes.app LLC and built on Ky Technologies.</p>',
  ].join('\n'));
  result = run('web');
  assert.equal(result.status, 1);
  assert.deepEqual([...result.stderr.matchAll(/web\/index\.html:(\d+):/g)].map(match => match[1]), ['1', '2', '3', '8', '9']);

  await writeFile(join(repo, 'web/index.html'), '<title>Zentri.me Drive</title>\n');
  result = run('web');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /check-brand: 3 files clean/);

  // The capsule identity is caught once Go is scanned, and an allow line can keep it.
  assert.equal(run('web', 'internal').status, 1);
  await writeFile(join(repo, 'brand-allow.txt'), 'internal/config\\.go:DefaultAppName = "KyDrive"  # KyRecovery capsule identity\n', { flag: 'a' });
  assert.equal(run('web', 'internal').status, 0);
  assert.throws(() => execFileSync(process.execPath, ['web/src/ky-ui/check-brand.mjs'], { cwd: repo, stdio: 'pipe' }), /Usage/);

  const enterprise = {
    ...brand, brand: 'northstar', suite: 'Northstar',
    products: { kydrive: { name: 'Northstar Drive', short: 'Drive', launcherLabel: 'Files', legacy: [] } },
  };
  await writeFile(join(repo, 'web/src/ky-ui/brand.json'), JSON.stringify(enterprise));
  await writeFile(join(repo, 'web/index.html'), `<title>Northstar Drive</title><footer>${enterprise.strings.operatorLine}</footer>\n`);
  result = run('web');
  assert.equal(result.status, 0, result.stderr);
  await writeFile(join(repo, 'web/index.html'), '<title>Zentri Drive</title>\n');
  assert.match(run('web').stderr, /index\.html:1: <title>Zentri Drive/);
});
