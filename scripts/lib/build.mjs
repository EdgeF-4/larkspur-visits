import fs from 'node:fs';
import path from 'node:path';
import { run, ROOT } from './env.mjs';

const expo = (dir) => path.join(dir, 'node_modules', 'expo', 'bin', 'cli');

// The real artifacts: the Hermes bytecode bundle and the generated Android project.
export function buildAndroid(dir) {
  run(process.execPath, [expo(dir), 'export', '--platform', 'android', '--output-dir', 'dist', '--clear'], { cwd: dir });
  run(process.execPath, [expo(dir), 'prebuild', '--platform', 'android', '--no-install'], { cwd: dir });
  const jsDir = path.join(dir, 'dist', '_expo', 'static', 'js', 'android');
  const bundle = path.join(jsDir, fs.readdirSync(jsDir).find((f) => f.endsWith('.hbc')));
  const manifest = path.join(dir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  return { bundle, manifest };
}

// Bundle the app's own data layer for Node, with the native modules replaced by
// stand-ins that record what the app hands to the device.
export async function bundleAppLogic(dir, outFile) {
  const { build } = await import('esbuild');
  const env = Object.fromEntries(
    [...fs.readFileSync(path.join(dir, '.env'), 'utf8').matchAll(/^(\w+)=(.*)$/gm)].map((m) => [m[1], m[2]]),
  );
  const stub = (name) => path.join(ROOT, 'test', 'stubs', name);
  const lib = (name) => path.join(dir, 'src', 'lib', name);
  await build({
    stdin: {
      contents: ['api', 'admin', 'deeplink', 'supabase']
        .map((m) => `export * as ${m} from ${JSON.stringify(lib(`${m}.ts`))};`)
        .join('\n'),
      resolveDir: dir,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile,
    logLevel: 'silent',
    define: Object.fromEntries(Object.entries(env).map(([k, v]) => [`process.env.${k}`, JSON.stringify(v)])),
    alias: {
      '@react-native-async-storage/async-storage': stub('async-storage.mjs'),
      'expo-secure-store': stub('secure-store.mjs'),
      'react-native-url-polyfill/auto': stub('empty.mjs'),
      'react-native': stub('react-native.mjs'),
    },
  });
}

// A "phone": a fresh copy of the app logic with its own empty device storage.
let phones = 0;
export async function phone(file, device) {
  const store = device ?? { plain: new Map(), secure: new Map(), logs: [] };
  globalThis.__device = store;
  const app = await import(`${file}?phone=${++phones}`);
  return { app, device: store };
}

// The app prints its own log lines; keep them out of the test output.
export async function hush(run) {
  const original = console.log;
  console.log = () => {};
  try {
    return await run();
  } finally {
    console.log = original;
  }
}
