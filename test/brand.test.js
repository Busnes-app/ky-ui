import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const brand = JSON.parse(await readFile(new URL('../src/brand.json', import.meta.url), 'utf8'));

test('the brand line is the zentri.me footer sentence without its subject', () => {
  const footer = 'Zentri.me is operated by busnes.app LLC and built on Ky Technologies.';
  assert.equal(brand.strings.operatorLine, 'O' + footer.slice('Zentri.me is o'.length));
  assert.equal(brand.strings.technologyLine, 'Built on Ky Technologies.');
  assert.equal(brand.strings.encryptedMailSubject, '[Encrypted] Email sent by Zentri Mail');
});

test('products keep their client IDs and get the approved Zentri names', () => {
  const names = Object.fromEntries(Object.entries(brand.products).map(([id, p]) => [id, p.name]));
  assert.deepEqual(names, {
    kypost: 'Zentri Mail', kydrive: 'Zentri Drive', kycalendar: 'Zentri Calendar', kynotes: 'Zentri Notes',
    kymessage: 'Zentri Chat', kyvault: 'Zentri Vault', kyidentity: 'Zentri Account', kyverify: 'Zentri Verify',
    kyauth: 'Zentri Auth', 'kyvault-extension': 'Zentri Vault extension',
  });
  for (const [id, p] of Object.entries(brand.products)) {
    assert.ok(p.short && p.short.length <= 12, `${id} short name`);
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
    'web/src/App.tsx': "// KyDrive comment\nconst a = KyDriveApp;\nconst b = 'kydrive-key';\n/* KyDrive\n   block without stars */\n{/* KyDrive */}\n<!-- KyDrive -->\n/* KyDrive */\nconst c = 'https://kyidentity.example';\n<h1>Zentri Drive</h1>\n",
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

  await writeFile(join(repo, 'web/index.html'), '<title>Zentri Drive</title>\n');
  result = run('web');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /check-brand: 3 files clean/);

  // The capsule identity is caught once Go is scanned, and an allow line can keep it.
  assert.equal(run('web', 'internal').status, 1);
  await writeFile(join(repo, 'brand-allow.txt'), 'internal/config\\.go:DefaultAppName = "KyDrive"  # KyRecovery capsule identity\n', { flag: 'a' });
  assert.equal(run('web', 'internal').status, 0);
  assert.throws(() => execFileSync(process.execPath, ['web/src/ky-ui/check-brand.mjs'], { cwd: repo, stdio: 'pipe' }), /Usage/);
});
