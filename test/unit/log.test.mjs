// F-11
import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyDevice, load } from './load.mjs';

async function capture(dev) {
  const { log } = await load('src/lib/log.ts', emptyDevice(), { __DEV__: String(dev) });
  const lines = [];
  const original = console.log;
  console.log = (...a) => lines.push(a.join(' '));
  try {
    log('visit', 'opened', { visit: 'd1' });
  } finally {
    console.log = original;
  }
  return lines;
}

test('a release build writes nothing', async () => assert.deepEqual(await capture(false), []));
test('a development build writes the event and the id only', async () =>
  assert.deepEqual(await capture(true), ['[visit] opened d1']));
