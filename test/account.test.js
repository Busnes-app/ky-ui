import test from 'node:test';
import assert from 'node:assert/strict';
import { accountName, formatBytes, storageMeter } from '../src/account.js';

test('the footer name is the profile name, else the email, else "Account", never anything else', () => {
  assert.equal(accountName({ name: '  Matthew Beach ', email: 'm@example.test' }), 'Matthew Beach');
  assert.equal(accountName({ name: '   ', email: ' m@example.test ' }), 'm@example.test');
  assert.equal(accountName({ name: null, email: 'm@example.test' }), 'm@example.test');
  // A username, sub or internal ID passed alongside is never shown.
  assert.equal(accountName({ username: 'native-4b7f5e', sub: 'abc', email: 'm@example.test' }), 'm@example.test');
  // Never blank, and never the username, sub or ID in its place.
  assert.equal(accountName({ username: 'native-4b7f5e', sub: 'abc', id: 'u_1' }), 'Account');
  assert.equal(accountName({ name: ' ', email: '' }), 'Account');
  assert.equal(accountName(), 'Account');
  assert.equal(accountName(null), 'Account');
  assert.equal(accountName({ name: 42, email: 'm@example.test' }), 'm@example.test');
});

test('bytes read as KyDrive printed them', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1023), '1023 B');
  assert.equal(formatBytes(1536), '1.5 KiB');
  assert.equal(formatBytes(5 * 1048576), '5.0 MiB');
  assert.equal(formatBytes(10 * 2 ** 30), '10.0 GiB');
  assert.equal(formatBytes(90 * 2 ** 30), '90.0 GiB');
  assert.equal(formatBytes(3 * 2 ** 40), '3.0 TiB');
  // A figure that rounds up to the next unit reads in that unit.
  assert.equal(formatBytes(1048575), '1.0 MiB');
  assert.equal(formatBytes(1023.96 * 2 ** 30), '1.0 TiB');
  assert.equal(formatBytes(1024), '1.0 KiB');
  assert.equal(formatBytes(-1), '0 B');
  assert.equal(formatBytes(Number.NaN), '0 B');
});

test('the storage meter', () => {
  assert.deepEqual(storageMeter(5 * 2 ** 30, 20 * 2 ** 30), {
    text: '5.0 GiB of 20.0 GiB used', percent: 25, valuenow: 5 * 2 ** 30, valuemax: 20 * 2 ** 30,
  });
  assert.deepEqual(storageMeter(0, 10 * 2 ** 30), { text: '0 B of 10.0 GiB used', percent: 0, valuenow: 0, valuemax: 10 * 2 ** 30 });
  // Over quota: the words keep the real figure; the fill and valuenow stop at the size.
  assert.deepEqual(storageMeter(25 * 2 ** 30, 20 * 2 ** 30), {
    text: '25.0 GiB of 20.0 GiB used', percent: 100, valuenow: 20 * 2 ** 30, valuemax: 20 * 2 ** 30,
  });
  assert.deepEqual(storageMeter(-1, 20), { text: '0 B of 20 B used', percent: 0, valuenow: 0, valuemax: 20 });
  assert.equal(storageMeter(Number.NaN, 20).valuenow, 0);
  // No size, no meter: never a made-up quota (self-hosted, ErrNoPool).
  for (const size of [0, -1, undefined, null, Number.NaN, Infinity]) assert.equal(storageMeter(5, size), null);
});
