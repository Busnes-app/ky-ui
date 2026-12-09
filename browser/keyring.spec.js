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
    let exported = 'no error';
    try { await crypto.subtle.exportKey('raw', record.kek); } catch (e) { exported = e.name; }
    const other = await k.loadCachedKek(store, ['i', 'o', 'u2', 'c']);
    return { extractable: record.kek.extractable, round: [...(await k.openEnvelope(record.kek, ctx, env))], exported, other, after: await store.getKek() };
  }, app);
  expect(second).toEqual({ extractable: false, round: [7], exported: 'NotSupportedError', other: null, after: undefined });
});
