import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  KeyringError, assertAuthorizeUrl, beginHandoff, captureFragment, clearCachedKek, consumeHandoff, deriveSecret, encodeBytes,
  errorForStatus, handoffTranscript, loadCachedKek, openEnvelope, openKeyringStore, restoreReturnHash, safeReturnTo, sealEnvelope, stashReturnTo, wipeSeed,
} from '../src/keyring.js';

// Test double for the app's X-Wing WASM: the public key's first 32 bytes are SHA-256(seed), and the
// "packet" is AES-GCM under it with info and aad authenticated. Same shapes as the real one
// (1216-byte key, 1169-byte packet with version byte 1); not secure, only for the protocol checks.
const sha = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const aesKey = (raw, use) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [use]);
const adapter = {
  async generate() {
    const seed = crypto.getRandomValues(new Uint8Array(32));
    const publicKey = crypto.getRandomValues(new Uint8Array(1216));
    publicKey.set(await sha(seed));
    return { seed, publicKey };
  },
  async open(seed, info, aad, packet) {
    const key = await aesKey(await sha(seed), 'decrypt');
    const additionalData = new Uint8Array([...info, ...aad]);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: packet.slice(1, 13), additionalData }, key, packet.slice(13, 61)));
  },
};
async function senderSeal(publicKey, info, aad, subkey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const additionalData = new Uint8Array([...info, ...aad]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, await aesKey(publicKey.slice(0, 32), 'encrypt'), subkey));
  const packet = new Uint8Array(1169);
  packet[0] = 1;
  packet.set(iv, 1);
  packet.set(ct, 13);
  return packet;
}

function memoryStore() {
  const seeds = new Map();
  let kek;
  return {
    seeds,
    putSeed: async row => void seeds.set(row.keyring_pk, row),
    getSeed: async pk => seeds.get(pk),
    deleteSeed: async pk => void seeds.delete(pk),
    purgeSeeds: async now => { for (const [pk, row] of seeds) if (row.expiresAt <= now) seeds.delete(pk); },
    putKek: async record => void (kek = record),
    getKek: async () => kek,
    deleteKek: async () => void (kek = undefined),
  };
}

const RV = '3f2b8c1e-5d4a-4b6f-9a10-7c2e8d9f0a11';
const expected = { issuer: 'https://id.example', clientId: 'notes', redirectUri: 'https://notes.example/cb' };

// The sender's transcript, written out from the spec (docs/KEYRING.md) and not from handoffTranscript.
const senderTranscript = (b, kv, rv) => {
  const aad = new TextEncoder().encode(JSON.stringify(['ky-keyring/1', 'handoff-xwing/2', b.issuer, b.org_id, b.user_id, rv, b.client_id, kv, b.code, b.redirect_uri, b.keyring_pk, b.nonce]));
  return { aad, info: new Uint8Array([...new TextEncoder().encode('kyidentity/keyring-handoff/2\0'), ...aad]) };
};

// A full handoff the way KyIdentity would produce it. `sealed` overrides what the sender sealed for.
async function setup({ now = () => 1_000_000, mutate, sealed = {}, kv = 1, rv = RV } = {}) {
  const store = memoryStore();
  const keyringPk = await beginHandoff({ adapter, store, now });
  const row = store.seeds.get(keyringPk);
  const publicKey = Uint8Array.from(atob(keyringPk.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
  const binding = { issuer: expected.issuer, org_id: 'org-1', user_id: 'user-1', client_id: expected.clientId, redirect_uri: expected.redirectUri, code: 'code-1', nonce: 'nonce-1', keyring_pk: keyringPk };
  const subkey = crypto.getRandomValues(new Uint8Array(32));
  const { info, aad } = senderTranscript({ ...binding, ...sealed }, kv, rv);
  const packet = await senderSeal(publicKey, info, aad, subkey);
  const fragment = { kh: encodeBytes(packet), kh_pk: 'xwing:1', kh_kv: String(kv), kh_rv: rv };
  const ctx = { store, binding, fragment, row, subkey };
  mutate?.(ctx);
  return ctx;
}
const run = ({ store, binding, fragment }, now = () => 1_000_001) => consumeHandoff({ fragment, binding, expected, adapter, store, now });
const rejects = (promise, code) => assert.rejects(promise, err => err instanceof KeyringError && err.code === code);

test('beginHandoff drops seeds whose TTL has passed and keeps live ones', async () => {
  const store = memoryStore();
  const old = await beginHandoff({ adapter, store, now: () => 1_000 });
  const live = await beginHandoff({ adapter, store, now: () => 1_000 + 599_999 });
  const fresh = await beginHandoff({ adapter, store, now: () => 1_000 + 600_000 });
  assert.deepEqual([...store.seeds.keys()].sort(), [live, fresh].sort());
  assert.ok(!store.seeds.has(old));
});

test('beginHandoff stores a 1622-character keyring_pk and a seed that expires in ten minutes', async () => {
  const { binding, row } = await setup();
  assert.equal(binding.keyring_pk.length, 1622);
  assert.equal(row.expiresAt, 1_000_000 + 600_000);
});

test('a handoff opens, caches a non-extractable key and deletes the seed', async () => {
  const ctx = await setup();
  const seed = ctx.row.seed;
  const record = await run(ctx);
  assert.equal(record.kek.extractable, false);
  assert.deepEqual(record.scope, ['https://id.example', 'org-1', 'user-1', 'notes']);
  assert.equal(record.key_version, 1);
  assert.equal(ctx.store.seeds.size, 0);
  assert.ok(seed.every(b => b === 0), 'seed zeroed');
  assert.ok(ctx.subkey.some(b => b !== 0));
  const ctxWrap = { app: 'notes', orgId: 'org-1', userId: 'user-1', purpose: 'identity', keyVersion: 1 };
  const env = await sealEnvelope(record.kek, ctxWrap, new Uint8Array([1, 2, 3]));
  assert.deepEqual([...await openEnvelope((await ctx.store.getKek()).kek, ctxWrap, env)], [1, 2, 3]);
});

test('a memory-only handoff returns a usable key without writing or deleting when the cache is empty', async () => {
  const { store, binding, fragment, subkey } = await setup();
  const kekIO = test.mock.fn(async () => { throw new Error('KEK storage unavailable'); });
  store.putKek = kekIO;
  store.deleteKek = kekIO;
  const { kek } = await consumeHandoff({ fragment, binding, expected, adapter, store, persistKek: false, now: () => 1_000_001 });
  const direct = await crypto.subtle.importKey('raw', subkey, 'HKDF', false, ['deriveBits']);
  const wrap = { app: 'notes', orgId: 'org-1', userId: 'user-1', purpose: 'master', keyVersion: 1 };
  assert.deepEqual(await deriveSecret(kek, wrap), await deriveSecret(direct, wrap));
  assert.equal(kek.extractable, false);
  assert.equal(kekIO.mock.callCount(), 0);
  assert.equal(await store.getKek(), undefined);
  assert.equal(store.seeds.size, 0);
});

test('rejects a memory-only handoff when an older cache entry cannot be deleted', async () => {
  const { store, binding, fragment } = await setup();
  store.getKek = async () => ({});
  store.deleteKek = async () => { throw new Error('KEK storage unavailable'); };
  await rejects(consumeHandoff({ fragment, binding, expected, adapter, store, persistKek: false, now: () => 1_000_001 }), 'storage_unavailable');
  assert.equal(store.seeds.size, 0);
});

test('the key is exactly the sealed subkey (a second sealing under it matches a direct import)', async () => {
  const ctx = await setup();
  const record = await run(ctx);
  const direct = await crypto.subtle.importKey('raw', ctx.subkey, 'HKDF', false, ['deriveBits']);
  const wrap = { app: 'notes', orgId: 'org-1', userId: 'user-1', purpose: 'master', keyVersion: 1 };
  assert.deepEqual(await deriveSecret(record.kek, wrap), await deriveSecret(direct, wrap));
});

// Sealed by the sender for other coordinates, and a binding that says the same: only the app's own
// expectation (never the URL) can refuse these.
for (const [name, other] of [['issuer', { issuer: 'https://evil.example' }], ['client', { client_id: 'drive' }], ['redirect_uri', { redirect_uri: 'https://evil.example/cb' }]]) {
  test(`refused: a self-consistent handoff for another ${name}`, async () => {
    const ctx = await setup({ sealed: other, mutate: c => Object.assign(c.binding, other) });
    await rejects(run(ctx), 'decrypt_failed');
  });
}

test('the same subkey sealed for another client does not open for this one', async () => {
  const ctx = await setup({ sealed: { client_id: 'drive' } });
  await rejects(run(ctx), 'decrypt_failed');
});

for (const [name, opts] of [['kh_kv 0', { kv: 0 }], ['kh_kv above 2^31-1', { kv: 2147483648 }], ['a non-UUIDv4 kh_rv', { rv: '3f2b8c1e-5d4a-1b6f-9a10-7c2e8d9f0a11' }]]) {
  test(`refused: ${name}, even when sealed consistently`, async () => {
    await rejects(run(await setup(opts)), 'decrypt_failed');
  });
}

test('a replayed binding finds no seed', async () => {
  const ctx = await setup();
  await run(ctx);
  await rejects(run(ctx), 'seed_missing');
});

for (const [name, mutate, code] of [
  ['another client_id', c => { c.binding.client_id = 'drive'; }, 'decrypt_failed'],
  ['a tampered code', c => { c.binding.code = 'code-2'; }, 'decrypt_failed'],
  ['a tampered nonce', c => { c.binding.nonce = 'nonce-2'; }, 'decrypt_failed'],
  ['a tampered org_id', c => { c.binding.org_id = 'org-2'; }, 'decrypt_failed'],
  ['a tampered user_id', c => { c.binding.user_id = 'user-2'; }, 'decrypt_failed'],
  ['a tampered keyring_version', c => { c.fragment.kh_rv = '3f2b8c1e-5d4a-4b6f-9a10-7c2e8d9f0a12'; }, 'decrypt_failed'],
  ['a tampered key_version', c => { c.fragment.kh_kv = '2'; }, 'decrypt_failed'],
  ['a flipped ciphertext byte', c => { const b = Uint8Array.from(atob(c.fragment.kh.replaceAll('-', '+').replaceAll('_', '/')), x => x.charCodeAt(0)); b[20] ^= 1; c.fragment.kh = encodeBytes(b); }, 'decrypt_failed'],
  ['a non-UUIDv4 kh_rv', c => { c.fragment.kh_rv = 'not-a-uuid'; }, 'decrypt_failed'],
  ['kh_kv zero', c => { c.fragment.kh_kv = '0'; }, 'decrypt_failed'],
  ['kh_kv above 2^31-1', c => { c.fragment.kh_kv = '2147483648'; }, 'decrypt_failed'],
  ['kh_kv with a sign', c => { c.fragment.kh_kv = '+1'; }, 'decrypt_failed'],
  ['a classical kh_pk', c => { c.fragment.kh_pk = 'P-256'; }, 'downgrade_refused'],
  ['a missing kh_pk', c => { c.fragment.kh_pk = null; }, 'downgrade_refused'],
  ['packet version 2', c => { const b = Uint8Array.from(atob(c.fragment.kh.replaceAll('-', '+').replaceAll('_', '/')), x => x.charCodeAt(0)); b[0] = 2; c.fragment.kh = encodeBytes(b); }, 'downgrade_refused'],
  ['a 60-byte legacy packet', c => { c.fragment.kh = encodeBytes(new Uint8Array(60)); }, 'downgrade_refused'],
  ['a non-canonical kh', c => { c.fragment.kh += '='; }, 'downgrade_refused'],
  ['no kh at all', c => { c.fragment = { kh: null, kh_pk: null, kh_kv: null, kh_rv: null }; }, 'continued_without_key'],
  ['no fragment', c => { c.fragment = null; }, 'continued_without_key'],
  ['a seed past its TTL', c => { c.late = true; }, 'seed_missing'],
  ['an empty nonce field type', c => { c.binding.nonce = undefined; }, 'decrypt_failed'],
]) {
  test(`refused: ${name}`, async () => {
    const ctx = await setup({ mutate });
    await rejects(run(ctx, ctx.late ? () => 1_700_000 : undefined), code);
    assert.equal(ctx.store.seeds.size, 0, 'seed wiped');
    assert.equal(await ctx.store.getKek(), undefined, 'nothing cached');
  });
}

test('a 404 binding is binding_expired and the caller wipes the seed', async () => {
  const ctx = await setup();
  await rejects(run({ ...ctx, binding: null }), 'binding_expired');
  await wipeSeed(ctx.store, ctx.row.keyring_pk);
  assert.equal(ctx.store.seeds.size, 0);
});

test('a binding for another keyring_pk finds no seed and leaves nothing cached', async () => {
  const ctx = await setup();
  const other = { ...ctx.binding, keyring_pk: ctx.binding.keyring_pk.slice(0, -1) + (ctx.binding.keyring_pk.endsWith('A') ? 'B' : 'A') };
  await rejects(run({ ...ctx, binding: other }), 'seed_missing');
  assert.equal(await ctx.store.getKek(), undefined);
});

test('a failed adapter open is decrypt_failed and keeps an earlier cache', async () => {
  const ctx = await setup();
  const earlier = await run(await setup());
  await ctx.store.putKek(earlier);
  const broken = { open: async () => { throw new Error('wasm'); } };
  await rejects(consumeHandoff({ fragment: ctx.fragment, binding: ctx.binding, expected, adapter: broken, store: ctx.store, now: () => 1_000_001 }), 'decrypt_failed');
  assert.equal(await ctx.store.getKek(), earlier);
});

test('wipeSeed and errorForStatus', async () => {
  const ctx = await setup();
  await wipeSeed(ctx.store, ctx.binding.keyring_pk);
  assert.equal(ctx.store.seeds.size, 0);
  assert.equal(errorForStatus(404).code, 'binding_expired');
  assert.equal(errorForStatus(429).code, 'rate_limited');
  assert.equal(errorForStatus(200), null);
});

test('beginHandoff reports an unwritable store as storage_unavailable', async () => {
  const store = { putSeed: async () => { throw new Error('blocked'); } };
  await rejects(beginHandoff({ adapter, store }), 'storage_unavailable');
});

test('beginHandoff refuses a public key of the wrong size', async () => {
  const small = { generate: async () => ({ seed: new Uint8Array(32), publicKey: new Uint8Array(65) }) };
  await rejects(beginHandoff({ adapter: small, store: memoryStore() }), 'downgrade_refused');
});

const KEYRING_PK = 'A'.repeat(1622);
const issuerOrigin = 'https://id.example';
test('assertAuthorizeUrl accepts only the issuer origin with our own keyring_pk', () => {
  const url = `${issuerOrigin}/oauth/authorize?client_id=notes&keyring_pk=${KEYRING_PK}`;
  assert.equal(assertAuthorizeUrl(url, { issuerOrigin, keyringPk: KEYRING_PK }), url);
  for (const bad of [
    `https://evil.example/oauth/authorize?keyring_pk=${KEYRING_PK}`,
    `http://id.example/oauth/authorize?keyring_pk=${KEYRING_PK}`,
    `https://id.example.evil.example/oauth/authorize?keyring_pk=${KEYRING_PK}`,
    `${issuerOrigin}/oauth/authorize?keyring_pk=${'B'.repeat(1622)}`,
    `${issuerOrigin}/oauth/authorize`,
    `${issuerOrigin}/oauth/authorize?keyring_pk=${KEYRING_PK}&keyring_pk=${'B'.repeat(1622)}`,
    'not a url',
  ]) assert.throws(() => assertAuthorizeUrl(bad, { issuerOrigin, keyringPk: KEYRING_PK }), err => err.code === 'invalid_authorize_url', bad);
});

test('safeReturnTo keeps same-origin paths only', () => {
  for (const ok of ['/', '/notes?x=1', '/a/b']) assert.equal(safeReturnTo(ok), ok);
  for (const bad of ['https://evil.example/', '//evil.example', '/\\evil.example', '\\\\evil.example', 'evil', '', '/a\nb', '///evil.example', '/\t/evil.example', undefined]) {
    assert.throws(() => safeReturnTo(bad), err => err.code === 'invalid_return_to', String(bad));
  }
});

const fakeStorage = () => { const m = new Map(); return { m, setItem: (k, v) => m.set(k, v), getItem: k => m.get(k) ?? null, removeItem: k => m.delete(k) }; };

test('returnTo hash moves to sessionStorage and comes back once', () => {
  const storage = fakeStorage();
  assert.equal(stashReturnTo('/#/settings/devices', storage), '/');
  assert.deepEqual([...storage.m.values()], ['#/settings/devices']);
  const calls = [];
  const env = { storage, location: { pathname: '/', search: '?a=1' }, history: { state: null, replaceState: (...a) => calls.push(a) } };
  assert.equal(restoreReturnHash(env), true);
  assert.equal(calls[0][2], '/?a=1#/settings/devices');
  assert.equal(restoreReturnHash(env), false);
  assert.throws(() => stashReturnTo('//evil.example#x', storage));
});

test('a stashed hash that looks like a handoff fragment is not restored', () => {
  const storage = fakeStorage();
  storage.setItem('ky-keyring-return-hash', '#kh=abc');
  assert.equal(restoreReturnHash({ storage, location: { pathname: '/', search: '' }, history: { replaceState() { assert.fail(); } } }), false);
});

test('captureFragment strips the hash and returns the raw fields', () => {
  const calls = [];
  const location = { hash: `#kh=abc&kh_pk=xwing%3A1&kh_kv=1&kh_rv=${RV}`, pathname: '/app', search: '?q=1' };
  const history = { state: 's', replaceState: (...a) => calls.push(a) };
  assert.deepEqual(captureFragment({ location, history }), { kh: 'abc', kh_pk: 'xwing:1', kh_kv: '1', kh_rv: RV });
  assert.deepEqual(calls, [['s', '', '/app?q=1']]);
  assert.equal(captureFragment({ location: { hash: '#/settings', pathname: '/', search: '' }, history: { replaceState: () => assert.fail() } }), null);
  assert.equal(captureFragment({ location: { hash: '#kh=a&kh=b', pathname: '/', search: '' }, history: { replaceState() {} } }).kh, null);
});

test('loadCachedKek returns only the exact scope and drops anything else', async () => {
  const ctx = await setup();
  const record = await run(ctx);
  const scope = ['https://id.example', 'org-1', 'user-1', 'notes'];
  assert.equal(await loadCachedKek(ctx.store, scope), record);
  for (const other of [['https://id.example', 'org-2', 'user-1', 'notes'], ['https://id.example', 'org-1', 'user-2', 'notes'], ['https://id.example', 'org-1', 'user-1', 'drive'], ['https://other.example', 'org-1', 'user-1', 'notes']]) {
    await ctx.store.putKek(record);
    assert.equal(await loadCachedKek(ctx.store, other), null);
    assert.equal(await ctx.store.getKek(), undefined);
  }
  await ctx.store.putKek(record);
  await clearCachedKek(ctx.store);
  assert.equal(await loadCachedKek(ctx.store, scope), null);
});

test('loadCachedKek refuses and drops an extractable key', async () => {
  const store = memoryStore();
  const kek = await crypto.subtle.importKey('raw', new Uint8Array(32), 'AES-GCM', true, ['encrypt']);
  await store.putKek({ scope: ['a', 'b', 'c', 'd'], kek });
  assert.equal(await loadCachedKek(store, ['a', 'b', 'c', 'd']), null);
  assert.equal(await store.getKek(), undefined);
});

const hkdfKey = (byte = 7) => crypto.subtle.importKey('raw', new Uint8Array(32).fill(byte), 'HKDF', false, ['deriveKey', 'deriveBits']);
const W = { app: 'drive', orgId: 'org-1', userId: 'user-1', purpose: 'recovery', keyVersion: 1 };

test('keyring/1 envelope layout and round trip', async () => {
  const kek = await hkdfKey();
  const env = await sealEnvelope(kek, { ...W, keyVersion: 258 }, new Uint8Array(5).fill(9));
  assert.equal(env.length, 1 + 4 + 12 + 5 + 16);
  assert.deepEqual([...env.slice(0, 5)], [1, 0, 0, 1, 2]);
  assert.deepEqual([...await openEnvelope(kek, { ...W, keyVersion: 258 }, env)], [9, 9, 9, 9, 9]);
  assert.notDeepEqual(await sealEnvelope(kek, W, new Uint8Array(5)), await sealEnvelope(kek, W, new Uint8Array(5)));
});

for (const [name, wrong] of [
  ['key', { kek: 'other' }], ['org_id', { orgId: 'org-2' }], ['user_id', { userId: 'user-2' }], ['key_version', { keyVersion: 2 }],
  ['purpose', { purpose: 'other' }], ['app', { app: 'notes' }],
]) {
  test(`an envelope fails to open under a wrong ${name}`, async () => {
    const env = await sealEnvelope(await hkdfKey(), W, new Uint8Array(32));
    await rejects(openEnvelope(wrong.kek ? await hkdfKey(8) : await hkdfKey(), { ...W, ...wrong, ...(wrong.kek ? { kek: undefined } : {}) }, env), 'decrypt_failed');
  });
}

test('an envelope rejects tampering, truncation and a bad version byte', async () => {
  const kek = await hkdfKey();
  const env = await sealEnvelope(kek, W, new Uint8Array(32));
  for (const i of [0, 3, 8, 30, env.length - 1]) {
    const bad = env.slice();
    bad[i] ^= 1;
    await rejects(openEnvelope(kek, W, bad), 'decrypt_failed');
  }
  await rejects(openEnvelope(kek, W, env.slice(0, 20)), 'decrypt_failed');
  await rejects(openEnvelope(kek, W, 'x'), 'decrypt_failed');
});

test('a context field with a NUL or an empty value is refused', async () => {
  const kek = await hkdfKey();
  for (const bad of [{ orgId: 'a\0b' }, { userId: '' }, { purpose: 'x\0y' }, { app: 'a\0' }, { keyVersion: 0 }, { keyVersion: 1.5 }, { keyVersion: 2 ** 31 }]) {
    await assert.rejects(sealEnvelope(kek, { ...W, ...bad }, new Uint8Array(1)), TypeError, JSON.stringify(bad));
  }
});

test('a derived secret is never the key behind an envelope, and the purposes are kept apart', async () => {
  const kek = await hkdfKey();
  for (const purpose of ['master', 'backup']) {
    const ctx = { ...W, app: 'messages', purpose };
    await assert.rejects(sealEnvelope(kek, ctx, new Uint8Array(1)), TypeError);
    await assert.rejects(openEnvelope(kek, ctx, new Uint8Array(40)), TypeError);
  }
  await assert.rejects(deriveSecret(kek, { ...W, purpose: 'recovery' }), TypeError);
  // Same context, different roles: the secret does not decrypt an envelope sealed for it.
  const env = await sealEnvelope(kek, { ...W, app: 'messages', purpose: 'recovery' }, new Uint8Array(32));
  const secret = await deriveSecret(kek, { ...W, app: 'messages', purpose: 'master' });
  const info = new TextEncoder().encode(['messages/keyring-wrap/v1', 'org-1', 'user-1', 'recovery', '1'].join('\0'));
  const raw = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['decrypt']);
  await assert.rejects(crypto.subtle.decrypt({ name: 'AES-GCM', iv: env.slice(5, 17), additionalData: info }, raw, env.slice(17)));
});

test('deriveSecret is 32 bytes and distinct per purpose, org, user and version', async () => {
  const kek = await hkdfKey();
  const master = await deriveSecret(kek, { ...W, app: 'messages', purpose: 'master' });
  const seen = new Set([encodeBytes(master)]);
  for (const v of [{ purpose: 'backup' }, { orgId: 'o2' }, { userId: 'u2' }, { keyVersion: 2 }]) seen.add(encodeBytes(await deriveSecret(kek, { ...W, app: 'messages', purpose: 'master', ...v })));
  assert.equal(master.length, 32);
  assert.equal(seen.size, 5);
});

test('envelope key material is derived, not the cached key: the HKDF key cannot be exported', async () => {
  const ctx = await setup();
  const { kek } = await run(ctx);
  await assert.rejects(crypto.subtle.exportKey('raw', kek));
});

const vectors = JSON.parse(readFileSync(new URL('./fixtures/keyring-handoff-vectors.json', import.meta.url), 'utf8'));
const fromHex = hex => Uint8Array.from(hex.match(/.{2}/g), b => parseInt(b, 16));
const toHex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');

test('cross-language canonical transcript, handoff, deriveSecret and keyring/1 vectors match byte for byte', async () => {
  const utf8 = new TextEncoder();
  for (const tc of vectors.canonical_transcripts) {
    assert.equal(toHex(utf8.encode(JSON.stringify(tc.parts))), tc.expected_utf8_hex, tc.name);
  }
  for (const tc of vectors.handoff_xwing) {
    const { info, aad } = handoffTranscript(tc.binding, { kh_kv: tc.key_version, kh_rv: tc.keyring_version });
    assert.equal(toHex(aad), tc.aad_hex, `${tc.name} aad`);
    assert.equal(toHex(info), tc.info_hex, `${tc.name} info`);
  }
  for (const tc of vectors.derive_secret) {
    const kek = await crypto.subtle.importKey('raw', fromHex(tc.subkey_hex), 'HKDF', false, ['deriveKey', 'deriveBits']);
    const got = await deriveSecret(kek, { app: tc.app, orgId: tc.org_id, userId: tc.user_id, purpose: tc.purpose, keyVersion: tc.key_version });
    assert.equal(toHex(got), tc.expected_hex, `derive ${tc.app}/${tc.purpose}`);
  }
  for (const tc of vectors.keyring_v1_envelopes) {
    const kek = await crypto.subtle.importKey('raw', fromHex(tc.subkey_hex), 'HKDF', false, ['deriveKey', 'deriveBits']);
    const pt = await openEnvelope(kek, { app: tc.app, orgId: tc.org_id, userId: tc.user_id, purpose: tc.purpose, keyVersion: tc.key_version }, fromHex(tc.envelope_hex));
    assert.equal(toHex(pt), tc.plaintext_hex, `envelope ${tc.app}/${tc.purpose}`);
  }
});

test('handoffTranscript and wrapInfo reject unpaired UTF-16 surrogates', async () => {
  const base = vectors.handoff_xwing[0];
  const kek = await hkdfKey();
  for (const tc of vectors.invalid_transcripts) {
    const bad = String.fromCharCode(...tc.utf16_code_units);
    assert.throws(
      () => handoffTranscript({ ...base.binding, nonce: bad }, { kh_kv: base.key_version, kh_rv: base.keyring_version }),
      err => err instanceof KeyringError && err.code === 'decrypt_failed',
      `handoffTranscript should reject ${tc.name}`,
    );
    await assert.rejects(sealEnvelope(kek, { ...W, orgId: bad }, new Uint8Array(1)), TypeError, `wrapInfo should reject ${tc.name}`);
  }
});

// IndexedDB as far as openKeyringStore uses it. `openings` counts the attempts, `failures` fails the next ones.
function fakeIndexedDb() {
  const idb = { openings: 0, failures: 0, connections: [], open() {
    idb.openings++;
    if (idb.throws) throw new Error('refused');
    const req = {};
    if (idb.failures > 0) {
      idb.failures--;
      queueMicrotask(() => req.onerror());
      return req;
    }
    req.result = { transaction() {
      if (req.result.closed) throw new DOMException('closed', 'InvalidStateError');
      const tx = { objectStore: () => ({ get: () => ({ result: 'row' }) }) };
      queueMicrotask(() => tx.oncomplete());
      return tx;
    } };
    idb.connections.push(req.result);
    queueMicrotask(() => req.onsuccess());
    return req;
  } };
  return idb;
}

test('the store opens again after a failed opening', async () => {
  const idb = fakeIndexedDb();
  const store = openKeyringStore('test', idb);
  idb.failures = 1;
  await Promise.all([rejects(store.getKek(), 'storage_unavailable'), rejects(store.getSeed('pk'), 'storage_unavailable')]);
  assert.equal(idb.openings, 1); // both waited for the same one
  assert.equal(await store.getKek(), 'row');
  idb.throws = true;
  await rejects(openKeyringStore('test', idb).getKek(), 'storage_unavailable');
  assert.equal(await store.getKek(), 'row');
  assert.equal(idb.openings, 3); // a connection that works is kept
});

test('the store opens again after the browser closed its connection', async () => {
  const idb = fakeIndexedDb();
  const store = openKeyringStore('test', idb);
  await store.getKek();
  const [first] = idb.connections;
  first.closed = true;
  first.onclose();
  assert.equal(await store.getKek(), 'row');
  assert.equal(idb.openings, 2);
  first.onclose(); // a late event of the old connection leaves the new one alone
  await store.getKek();
  assert.equal(idb.openings, 2);
  idb.connections[1].closed = true; // no close event
  await rejects(store.getKek(), 'storage_unavailable');
  assert.equal(await store.getKek(), 'row');
  assert.equal(idb.openings, 3);
});
