import { test, expect } from '@playwright/test';

// The real IndexedDB store: a seed round-trips and is gone after use, and the cached subkey
// survives a reload as a non-extractable CryptoKey that cannot be exported.
test('the IndexedDB store keeps a non-extractable key across reload and drops it on clear', async ({ page }) => {
  await page.goto('/');
  const app = `t${Date.now()}`;
  const first = await page.evaluate(async app => {
    const k = await import('/keyring.js');
    const store = k.openKeyringStore(app);
    await store.putSeed({ keyring_pk: 'pk', seed: new Uint8Array([1, 2, 3]), expiresAt: 1 });
    const seed = [...(await store.getSeed('pk')).seed];
    await store.deleteSeed('pk');
    await store.putSeed({ keyring_pk: 'old', seed: new Uint8Array(1), expiresAt: 5 });
    await store.putSeed({ keyring_pk: 'live', seed: new Uint8Array(1), expiresAt: 50 });
    await store.purgeSeeds(10);
    const left = [(await store.getSeed('old')) === undefined, (await store.getSeed('live')) !== undefined];
    await store.deleteSeed('live');
    const kek = await crypto.subtle.importKey('raw', crypto.getRandomValues(new Uint8Array(32)), 'HKDF', false, ['deriveKey', 'deriveBits']);
    await store.putKek({ scope: ['i', 'o', 'u', 'c'], keyring_version: 'v', key_version: 1, kek, cachedAt: 1 });
    return { left, seed, gone: (await store.getSeed('pk')) === undefined };
  }, app);
  expect(first).toEqual({ left: [true, true], seed: [1, 2, 3], gone: true });
  await page.reload();
  const second = await page.evaluate(async app => {
    const k = await import('/keyring.js');
    const store = k.openKeyringStore(app);
    const record = await k.loadCachedKek(store, ['i', 'o', 'u', 'c']);
    const ctx = { app: 'notes', orgId: 'o', userId: 'u', purpose: 'p', keyVersion: 1 };
    const env = await k.sealEnvelope(record.kek, ctx, new Uint8Array([7]));
    let exported = false;
    try { await crypto.subtle.exportKey('raw', record.kek); } catch { exported = true; }
    const other = await k.loadCachedKek(store, ['i', 'o', 'u2', 'c']);
    return { extractable: record.kek.extractable, round: [...(await k.openEnvelope(record.kek, ctx, env))], exported, other, after: await store.getKek() };
  }, app);
  expect(second).toEqual({ extractable: false, round: [7], exported: true, other: null, after: undefined });
});

test('a memory-only handoff leaves no key in IndexedDB after reload', async ({ page }) => {
  await page.goto('/');
  const app = `t${Date.now()}`;
  const opened = await page.evaluate(async app => {
    const { consumeHandoff, encodeBytes, openKeyringStore } = await import('/keyring.js');
    const store = openKeyringStore(app);
    const expected = { issuer: 'https://id.example', clientId: 'vault', redirectUri: 'https://vault.example/cb' };
    const binding = {
      issuer: expected.issuer, client_id: expected.clientId, redirect_uri: expected.redirectUri,
      org_id: 'org', user_id: 'user', code: 'code', nonce: 'nonce', keyring_pk: 'pk',
    };
    const oldKek = await crypto.subtle.importKey('raw', new Uint8Array(32), 'HKDF', false, ['deriveKey']);
    await store.putKek({ scope: [binding.issuer, binding.org_id, binding.user_id, binding.client_id],
      keyring_version: '3f2b8c1e-5d4a-4b6f-9a10-7c2e8d9f0a11', key_version: 1, kek: oldKek, cachedAt: 1 });
    await store.putSeed({ keyring_pk: 'pk', seed: new Uint8Array(32), expiresAt: Date.now() + 60_000 });
    const packet = new Uint8Array(1169);
    packet[0] = 1;
    const fragment = { kh: encodeBytes(packet), kh_pk: 'xwing:1', kh_kv: '1', kh_rv: '3f2b8c1e-5d4a-4b6f-9a10-7c2e8d9f0a11' };
    const adapter = { open: async () => new Uint8Array(32) };
    const { kek } = await consumeHandoff({ fragment, binding, expected, adapter, store, persistKek: false });
    return { extractable: kek.extractable, seedGone: (await store.getSeed('pk')) === undefined };
  }, app);
  expect(opened).toEqual({ extractable: false, seedGone: true });
  await page.reload();
  expect(await page.evaluate(async app => {
    const { openKeyringStore } = await import('/keyring.js');
    return (await openKeyringStore(app).getKek()) === undefined;
  }, app)).toBe(true);
});

test('the store works again after the browser closed its connection', async ({ page, baseURL }) => {
  await page.goto('/');
  await page.evaluate(async app => {
    const { openKeyringStore } = await import('/keyring.js');
    window.store = openKeyringStore(app);
    await window.store.putSeed({ keyring_pk: 'pk', seed: new Uint8Array(1), expiresAt: 1 });
  }, `t${Date.now()}`);
  const browser = await page.context().newCDPSession(page);
  await browser.send('Storage.clearDataForOrigin', { origin: baseURL, storageTypes: 'indexeddb' });
  await expect.poll(() => page.evaluate(async () => {
    try { return (await window.store.getSeed('pk')) === undefined; } catch { return 'closed'; }
  })).toBe(true);
});
