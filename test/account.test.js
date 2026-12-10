import test from 'node:test';
import assert from 'node:assert/strict';
import { accountName, formatBytes, storagePercent, storageText } from '../src/account.js';

test('the footer name is the profile name, else the email, never anything else', () => {
  assert.equal(accountName({ name: '  Matthew Beach ', email: 'm@example.test' }), 'Matthew Beach');
  assert.equal(accountName({ name: '   ', email: ' m@example.test ' }), 'm@example.test');
  assert.equal(accountName({ name: null, email: 'm@example.test' }), 'm@example.test');
  // A username, sub or internal ID passed alongside is never shown.
  assert.equal(accountName({ username: 'native-4b7f5e', sub: 'abc', email: 'm@example.test' }), 'm@example.test');
  assert.equal(accountName({ username: 'native-4b7f5e' }), '');
  assert.equal(accountName(), '');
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

test('the meter text and fill', () => {
  assert.equal(storageText(0, 10 * 2 ** 30), '0 B of 10.0 GiB used');
  assert.equal(storageText(5 * 2 ** 30, 20 * 2 ** 30), '5.0 GiB of 20.0 GiB used');
  // No size, no meter: never a made-up quota.
  assert.equal(storageText(5, 0), '');
  assert.equal(storageText(5, undefined), '');
  assert.equal(storagePercent(5, 20), 25);
  assert.equal(storagePercent(30, 20), 100);
  assert.equal(storagePercent(-1, 20), 0);
  assert.equal(storagePercent(1, 0), 0);
});
