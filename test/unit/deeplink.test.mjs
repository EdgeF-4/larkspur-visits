// F-09
import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyDevice, load } from './load.mjs';

const { runLinkActions, safeNext } = await load('src/lib/deeplink.ts', emptyDevice());

test('a link never completes a visit', async () => {
  const calls = [];
  await runLinkActions(
    { id: 'x', action: 'complete' },
    { complete: async () => calls.push('complete'), openUrl: async () => calls.push('open') },
  );
  assert.deepEqual(calls, []);
});

test('only our own help site can be opened', () => {
  assert.equal(safeNext('https://help.larkspur.example/visits'), 'https://help.larkspur.example/visits');
  for (const bad of [
    'https://larkspur-login.invalid/signin',
    'http://help.larkspur.example/',
    'https://help.larkspur.example.evil.invalid/',
    'https://help.larkspur.example@evil.invalid/',
    'https://evil.invalid\\@help.larkspur.example/',
    'javascript:alert(1)',
    'intent://scan/#Intent;end',
  ]) {
    assert.equal(safeNext(bad), null, bad);
  }
});
