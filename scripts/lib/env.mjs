import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const WORK = path.join(ROOT, '.work');
export const PROJECT = 'larkspur-visits';
const SUPABASE = path.join(ROOT, 'node_modules', '.bin', 'supabase');

export const childEnv = (extra = {}) => ({
  ...process.env,
  DO_NOT_TRACK: '1',
  SUPABASE_TELEMETRY_DISABLED: '1',
  EXPO_NO_TELEMETRY: '1',
  EXPO_OFFLINE: '1',
  CI: '1',
  ...extra,
});

export function run(cmd, args, opts = {}) {
  try {
    return execFileSync(cmd, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
      ...opts,
      env: childEnv(opts.env),
    });
  } catch (err) {
    const tail = `${err.stdout ?? ''}\n${err.stderr ?? ''}`.split('\n').slice(-30).join('\n');
    throw new Error(`${cmd} ${args.join(' ')} failed\n${tail}`);
  }
}

// The two versions under test. A clone without the tags gets them here, so every script can use the names.
for (const [tag, commit] of Object.entries({
  vulnerable: '1bca116ba15fdaf46f63f102722d3f65af896681',
  fixed: '6b3bf80d30e737b0e40ec7b854e84f6db78cd9e2',
})) {
  if (!run('git', ['tag', '--list', tag], { cwd: ROOT }).trim()) run('git', ['tag', tag, commit], { cwd: ROOT });
}

export const SOURCES = ['app', 'src', 'supabase', 'app.json', 'package.json', 'package-lock.json', 'tsconfig.json', '.env.example'];

// Copy one version of the app (a git ref, or the working tree) into .work/src/<name>.
export function checkout(name, ref) {
  const dir = path.join(WORK, 'src', name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  if (ref) {
    const tar = path.join(WORK, `${name}.tar`);
    run('git', ['archive', '--format=tar', '-o', tar, ref], { cwd: ROOT });
    run('tar', ['-xf', tar, '-C', dir, ...SOURCES]);
    fs.rmSync(tar);
  } else {
    for (const item of SOURCES) {
      fs.cpSync(path.join(ROOT, item), path.join(dir, item), { recursive: true });
    }
  }
  // Hard links, so each copy has its own module root without using more disk.
  run('cp', ['-al', path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules')]);
  return dir;
}

export function stopStack() {
  run(SUPABASE, ['stop', '--no-backup', '--project-id', PROJECT], { cwd: ROOT });
}

// Start a fresh database with this version's migrations and a new signing secret.
export function startStack(dir) {
  stopStack();
  const secret = crypto.randomBytes(32).toString('hex');
  const env = { LARKSPUR_JWT_SECRET: secret };
  run(SUPABASE, ['start', '--workdir', dir], { env, cwd: dir });
  const out = run(SUPABASE, ['status', '-o', 'env', '--workdir', dir], { env, cwd: dir });
  const vars = Object.fromEntries([...out.matchAll(/^([A-Z0-9_]+)="(.*)"$/gm)].map((m) => [m[1], m[2]]));
  return { url: vars.API_URL, anon: vars.ANON_KEY, service: vars.SERVICE_ROLE_KEY, mail: vars.MAILPIT_URL };
}

// The developer's .env. Every version gets the same three values; what ends up
// inside the app depends on what that version's code reads.
export function writeEnv(dir, stack) {
  fs.writeFileSync(
    path.join(dir, '.env'),
    `EXPO_PUBLIC_SUPABASE_URL=${stack.url}\n` +
      `EXPO_PUBLIC_SUPABASE_ANON_KEY=${stack.anon}\n` +
      `EXPO_PUBLIC_SUPABASE_SERVICE_KEY=${stack.service}\n`,
  );
}
