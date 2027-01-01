// The whole assessment on both tagged versions. Saves everything under evidence/
// and fails if the results are not what the report says.
import fs from 'node:fs';
import path from 'node:path';
import { run, stopStack, ROOT } from './lib/env.mjs';
import { prepare } from './lib/prepare.mjs';
import { attack, print as printAttack } from './attack.mjs';
import { normal, print as printNormal } from './normal.mjs';
import { redact } from './lib/http.mjs';
import { screens } from './screens.mjs';

const OUT = path.join(ROOT, 'evidence');
fs.mkdirSync(OUT, { recursive: true });

const capture = (fn) => {
  const original = console.log;
  const lines = [];
  console.log = (line = '') => lines.push(line);
  try {
    fn();
  } finally {
    console.log = original;
  }
  return lines.join('\n');
};

function save(file, command, version, body) {
  const head = `# command: ${command}\n# date: ${new Date().toISOString()}\n# version: ${version}\n\n`;
  fs.writeFileSync(path.join(OUT, file), head + redact(body).trimEnd() + '\n');
}

const args = process.argv.slice(2);
const reportOnly = args.includes('--report-only');
const only = args.filter((a) => a !== '--report-only');
const refs = only.length ? only : ['vulnerable', 'fixed'];
const summary = [];
let failed = false;

try {
  for (const ref of refs) {
    const version = `${ref} (${run('git', ['rev-parse', '--short', `${ref}^{commit}`], { cwd: ROOT }).trim()})`;
    const ctx = await prepare(ref, `${ref}^{commit}`);
    const command = 'npm run retest';

    const a = await attack(ctx, { quiet: true });
    const attackText = capture(() => printAttack(ctx, a.results, a.checked));
    console.log(`\n=== attack: ${version}\n${attackText}`);
    save(`attack-${ref}.txt`, `${command}  (attack step)`, version, attackText);
    fs.writeFileSync(
      path.join(OUT, `attack-${ref}.json`),
      redact(JSON.stringify({ date: new Date().toISOString(), version, ...a }, null, 2)) + '\n',
    );

    const n = await normal(ctx, { quiet: true });
    const normalText = capture(() => printNormal(n));
    console.log(`\n=== normal use: ${version}\n${normalText}`);
    save(`normal-${ref}.txt`, `${command}  (normal step)`, version, normalText);

    const bytes = fs.readFileSync(ctx.bundle);
    const text = bytes.toString('latin1');
    const keys = [...new Set(text.match(/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}/g) ?? [])];
    const roles = keys.map((k) => JSON.parse(Buffer.from(k.split('.')[1], 'base64url')).role);
    save(
      `bundle-${ref}.txt`,
      'npx expo export --platform android  (then searched for keys and addresses)',
      version,
      [
        `file: ${path.basename(ctx.bundle)}`,
        `size: ${bytes.length} bytes`,
        `format: ${bytes.readUInt32LE(0) === 0x03bc1fc6 ? `Hermes bytecode, version ${bytes.readUInt32LE(8)}` : 'not Hermes bytecode'}`,
        `keys of the local stack found: ${keys.length}`,
        ...keys.map((k, i) => `  role ${roles[i]}: ${k}`),
        `local API address found: ${text.includes(ctx.stack.url) ? ctx.stack.url : 'no'}`,
      ].join('\n'),
    );
    fs.copyFileSync(ctx.manifest, path.join(OUT, `manifest-${ref}.xml`));

    let types = 'tsc --noEmit: no errors';
    try {
      run(process.execPath, [path.join(ctx.dir, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit'], { cwd: ctx.dir });
    } catch (err) {
      types = err.message;
      failed = true;
    }
    save(`types-${ref}.txt`, 'npx tsc --noEmit', version, types);

    await screens(ctx, path.join(ROOT, 'report', 'img', ref));

    const open = a.results.filter((r) => r.open).length;
    const passed = n.filter((r) => r.pass).length;
    const fine = a.checked.filter((c) => c.ok).length;
    summary.push(`${ref.padEnd(10)}  findings open ${open} of ${a.results.length}   normal journeys ${passed} of ${n.length}   checked-and-fine ${fine} of ${a.checked.length}`);
    const wanted = ref === 'vulnerable' ? a.results.length : 0;
    if (open !== wanted || passed !== n.length || (ref === 'fixed' && fine !== a.checked.length)) failed = true;
  }
} finally {
  stopStack();
}

const note =
  'Note on F-04: the first fix for F-04 was incomplete. It read the caller\'s own identity ' +
  'correctly, but still ran the export query with the service-role key, which ignores row ' +
  'level security, so a carer who had moved to another agency, or been removed outright, ' +
  'could still pull the old agency\'s visits. A second reviewer found this; it is closed in ' +
  'a second fix (commit "Fix F-04 (round 2)") that runs the export under the caller\'s own token instead.';

const text = `${summary.join('\n')}\n\n${note}\n\n${failed ? 'FAILED: results differ from what is expected' : 'As expected'}`;
console.log(`\n${text}`);
if (!only.length) save('retest-summary.txt', 'npm run retest', 'both tags', text);
if (failed && !reportOnly) process.exitCode = 1;
