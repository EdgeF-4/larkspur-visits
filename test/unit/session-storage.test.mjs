// F-08
import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyDevice, load } from './load.mjs';

const big = JSON.stringify({ refresh_token: 'r'.repeat(40), access_token: 'é'.repeat(5000) });

test('a large session round-trips through secure storage only', async () => {
  const device = emptyDevice();
  const { sessionStorage } = await load('src/lib/sessionStorage.ts', device);
  await sessionStorage.setItem('sb-x-auth-token', big);
  assert.equal(await sessionStorage.getItem('sb-x-auth-token'), big);
  assert.equal(device.plain.size, 0);
  for (const value of device.secure.values()) assert.ok(Buffer.byteLength(value) <= 2048);
});

test('a session left in plain storage by an old build is moved and erased', async () => {
  const device = emptyDevice();
  device.plain.set('sb-x-auth-token', big);
  const { sessionStorage } = await load('src/lib/sessionStorage.ts', device);
  assert.equal(await sessionStorage.getItem('sb-x-auth-token'), big);
  assert.equal(device.plain.size, 0);
});

test('signing out leaves nothing behind', async () => {
  const device = emptyDevice();
  const { sessionStorage } = await load('src/lib/sessionStorage.ts', device);
  await sessionStorage.setItem('k', big);
  await sessionStorage.setItem('k', 'short');
  await sessionStorage.removeItem('k');
  assert.equal(device.secure.size, 0);
  assert.equal(await sessionStorage.getItem('k'), null);
});
