import fs from 'node:fs';
import path from 'node:path';
import { checkout, startStack, writeEnv, WORK } from './env.mjs';
import { seed } from './seed.mjs';
import { buildAndroid, bundleAppLogic } from './build.mjs';

// Fresh database, seed data, Android bundle and manifest for one version.
export async function prepare(name, ref, say = (m) => console.error(`[prepare ${name}] ${m}`)) {
  fs.mkdirSync(WORK, { recursive: true });
  say(`copying ${ref ?? 'working tree'}`);
  const dir = checkout(name, ref);
  say('starting local Supabase (first run downloads images)');
  const stack = startStack(dir);
  writeEnv(dir, stack);
  say('seeding demo data');
  const seeded = await seed(stack);
  say('building the Android bundle and project');
  const artifacts = buildAndroid(dir);
  const logic = path.join(WORK, `app-${name}.mjs`);
  await bundleAppLogic(dir, logic);
  return { name, dir, stack, logic, ...seeded, ...artifacts };
}
