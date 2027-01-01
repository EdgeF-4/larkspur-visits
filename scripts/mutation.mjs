// For every finding, undo exactly its own fix in a throwaway copy of the fixed
// tree, run the attack script against that copy, and check that the one
// finding this removed is the one (and only one) that opens. Saves a plain
// text summary to evidence/mutation.txt. This is slow (one full stack per
// finding) and is meant to be run on its own, not as part of every retest.
import fs from 'node:fs';
import path from 'node:path';
import { run, stopStack, ROOT, WORK, SOURCES } from './lib/env.mjs';
import { checkout, startStack, writeEnv } from './lib/env.mjs';
import { seed } from './lib/seed.mjs';
import { buildAndroid, bundleAppLogic } from './lib/build.mjs';
import { attack } from './attack.mjs';

const OUT = path.join(ROOT, 'evidence');
fs.mkdirSync(OUT, { recursive: true });

// What to undo for each finding, inside a tree already checked out at `fixed`.
// `commit` is how the subject of the commit that carries the fix begins; `paths`, if given, narrows the
// diff to just those files, for a commit that bundles more than one
// finding's fix (F-13, F-07, F-14, F-10 all land in one commit).
const FIXES = {
  'F-01': { commit: 'Fix F-01:' },
  // F-02 and F-05 add functions that later migrations use, so their commits
  // cannot be taken out of the middle. For these the hole is put back by
  // one extra migration at the end: the same open access the first build had,
  // on this finding's own tables only.
  'F-02': {
    sql: `grant select on public.client_access to anon;
create policy "mutation: open again" on public.client_access for select to anon using (true);`,
  },
  'F-05': {
    sql: `create policy "mutation: open again" on public.clients for select to authenticated using (true);
create policy "mutation: open again" on public.visit_notes for select to authenticated using (true);`,
  },
  'F-04': { commit: 'Fix F-04 (round 2):' }, // the real, final fix; round one ("Fix F-04:") stays in place either way
  // A later migration replaces one of this fix's rules: the public bucket is put back instead.
  'F-03': {
    sql: `update storage.buckets set public = true where id = 'visit-photos';
create policy "mutation: open again" on storage.objects for select using (bucket_id = 'visit-photos');`,
  },
  'F-06': { commit: 'Fix F-06:' },
  'F-12': { commit: 'Fix F-12:' },
  'F-08': { commit: 'Fix F-08:' },
  'F-09': { commit: 'Fix F-09:' },
  'F-11': { commit: 'Fix F-11:' },
  'F-16': { commit: 'Fix F-16:' },
  // A later commit added to the same list in app.json, so the setting itself is taken out.
  'F-17': {
    edit(dir) {
      const file = path.join(dir, 'app.json');
      const app = JSON.parse(fs.readFileSync(file, 'utf8'));
      delete app.expo.android.allowBackup;
      delete app.expo.android.blockedPermissions;
      fs.writeFileSync(file, JSON.stringify(app, null, 2));
    },
  },
  'F-13': { commit: 'Fix F-13, F-07, F-14:', paths: ['supabase/migrations/20260103000001_fix_f13_profiles_scope.sql'] },
  // Two migrations carry this one, so the hole is put back at the end: access by any visit, however old.
  'F-07': {
    sql: `create policy "mutation: open again" on public.client_access for select to authenticated using (public.can_see_client(client_id));`,
  },
  'F-14': { commit: 'Fix F-13, F-07, F-14:', paths: ['supabase/migrations/20260103000003_fix_f14_note_integrity.sql'] },
  'F-15': { commit: 'Fix F-15:' },
  'F-10': { commit: 'Fix F-13, F-07, F-14:', paths: ['supabase/config.toml'] },
};

// Commits are found by their subject, so this keeps working after a rebase.
const history = run('git', ['log', '--format=%H %s', 'fixed'], { cwd: ROOT }).trim().split('\n');
for (const fix of Object.values(FIXES)) {
  if (!fix.commit) continue;
  const found = history.filter((l) => l.slice(41).startsWith(fix.commit));
  if (found.length !== 1) throw new Error(`${found.length} commits start with "${fix.commit}"`);
  fix.commit = found[0].slice(0, 40);
}

function undoFix(dir, id) {
  // Reverse-apply exactly that commit's own diff (optionally narrowed to a
  // few files) onto the checked-out tree, the same as `git revert` would.
  // This undoes only that one change, even when a later, unrelated fix
  // touched the same file, or the same commit carries more than one fix.
  // Narrowed to the files this checkout actually has (SOURCES): the fix
  // commits also touch tests and report screenshots, which prepare()/
  // checkout() never copies into .work/, so a patch touching them would
  // have nothing to apply to.
  const fix = FIXES[id];
  if (fix.edit) return fix.edit(dir);
  if (fix.sql) {
    fs.writeFileSync(path.join(dir, 'supabase', 'migrations', '20260199000000_mutation.sql'), `${fix.sql}\n`);
    return;
  }
  const inSources = (file) => SOURCES.some((s) => file === s || file.startsWith(`${s}/`));
  const paths = (fix.paths ?? run('git', ['diff', '--name-only', `${fix.commit}^`, fix.commit], { cwd: ROOT }).trim().split('\n')).filter(inSources);
  if (!paths.length) throw new Error(`no in-scope files changed by ${id}'s commit (${fix.commit})`);
  // Zero context lines: a plain three-line-context diff can fail to reverse
  // cleanly when a later, unrelated commit touched a nearby line in the same
  // file (the surrounding context no longer matches); a zero-context diff
  // only depends on the lines this commit itself changed.
  const patch = run('git', ['diff', '--unified=0', '--binary', `${fix.commit}^`, fix.commit, '--', ...paths], { cwd: ROOT });
  if (!patch.trim()) throw new Error(`no diff found to undo for ${id} (commit ${fix.commit}, paths ${paths.join(', ')})`);
  const patchFile = path.join(WORK, `${id}.patch`);
  fs.writeFileSync(patchFile, patch);
  // Not `git apply`: the checkout lives under `.work/`, which is gitignored,
  // and `git apply` silently skips a patch whose target path is ignored
  // (exit code 0, nothing changed). Plain `patch` has no such notion.
  run('patch', ['-p1', '-R', '-d', dir, '-i', patchFile]);
  fs.rmSync(patchFile, { force: true });
}

async function prepareMutated(id) {
  const name = `mut-${id}`;
  const dir = checkout(name, 'fixed^{commit}');
  undoFix(dir, id);
  const stack = startStack(dir);
  writeEnv(dir, stack);
  const seeded = await seed(stack);
  const artifacts = buildAndroid(dir);
  const logic = path.join(WORK, `app-${name}.mjs`);
  await bundleAppLogic(dir, logic);
  return { name, dir, stack, logic, ...seeded, ...artifacts };
}

const only = process.argv.slice(2);
const ids = only.length ? only : Object.keys(FIXES).sort();
const lines = [];
let allGood = true;

for (const id of ids) {
  console.error(`[mutation] ${id}: undoing its fix and re-running the attack script`);
  let ctx;
  try {
    ctx = await prepareMutated(id);
    const { results } = await attack(ctx, { quiet: true });
    const open = results.filter((r) => r.open).map((r) => r.id);
    const onlyThisOpen = open.length === 1 && open[0] === id;
    if (!onlyThisOpen) allGood = false;
    const how = FIXES[id].sql ? 'putting the open access back' : 'removing its fix';
    lines.push(`${id}: ${onlyThisOpen ? 'OK' : 'UNEXPECTED'}  ${how} opened: ${open.length ? open.join(', ') : 'nothing'}`);
  } catch (err) {
    allGood = false;
    lines.push(`${id}: ERROR  ${err.message}`);
  } finally {
    stopStack();
    // Give Docker a moment to fully release the fixed local ports before the
    // next mutation's stack tries to bind them again.
    await new Promise((done) => setTimeout(done, 12000));
  }
}

const text = [
  '# command: node scripts/mutation.mjs',
  `# date: ${new Date().toISOString()}`,
  '# For each finding: undo only that finding\'s own fix in a copy of `fixed`, run the attack',
  '# script, and check that exactly that finding opens and no other one does.',
  '',
  ...lines,
  '',
  allGood ? 'Every fix is load-bearing: removing it, and only it, opens its own finding.' : 'Some findings did not isolate cleanly; see above.',
].join('\n');

fs.writeFileSync(path.join(OUT, 'mutation.txt'), text + '\n');
console.log(text);
if (!allGood) process.exitCode = 1;
