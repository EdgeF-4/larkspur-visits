// Bundle one app module for Node, with native modules replaced by the stubs.
import path from 'node:path';
import { build } from 'esbuild';

let n = 0;
export async function load(file, device, define = {}) {
  const stub = (name) => path.resolve('test/stubs', name);
  const out = path.resolve('.work/unit', `${path.basename(file, '.ts')}-${process.pid}-${++n}.mjs`);
  await build({
    entryPoints: [file],
    outfile: out,
    bundle: true,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
    define,
    alias: {
      '@react-native-async-storage/async-storage': stub('async-storage.mjs'),
      'expo-secure-store': stub('secure-store.mjs'),
      'react-native': stub('react-native.mjs'),
    },
  });
  globalThis.__device = device;
  return import(out);
}
export const emptyDevice = () => ({ plain: new Map(), secure: new Map() });
