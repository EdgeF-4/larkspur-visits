// F-01: nothing in the app code may read a server key.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const files = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );

test('app and src never mention a service key', () => {
  for (const file of [...files('app'), ...files('src')]) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /SERVICE_(ROLE_)?KEY|service_role/, file);
  }
});
