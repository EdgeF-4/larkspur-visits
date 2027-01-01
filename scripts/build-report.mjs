// Renders report/REPORT.html and report/WRITEUP.html from the saved evidence,
// then prints both to PDF with Chromium. Nothing measured is typed here: the
// requests and answers come from evidence/*.json, the scores from the CVSS
// calculator, and every fix line is checked against the real git diff.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT, run } from './lib/env.mjs';
import { h, raw } from './lib/render.mjs';
import { score } from './lib/cvss.mjs';
import { FINDINGS, FINE, PLANTED } from '../report/findings.mjs';
import { EXCERPTS } from '../report/excerpts.mjs';
import { MASVS, MASVS_VERSION } from '../report/masvs.mjs';

const require = createRequire(import.meta.url);
const REPORT = path.join(ROOT, 'report');
const EVIDENCE = path.join(ROOT, 'evidence');
const read = (name) => JSON.parse(fs.readFileSync(path.join(EVIDENCE, name), 'utf8'));
const before = read('attack-vulnerable.json');
const after = read('attack-fixed.json');
const get = (data, id) => data.results.find((r) => r.id === id);
const mutation = fs.readFileSync(path.join(EVIDENCE, 'mutation.txt'), 'utf8');
if (FINDINGS.some((f) => !mutation.includes(`${f.id}: OK`))) throw new Error('evidence/mutation.txt does not show every fix isolated; the report says it does');
const join = (list) => raw(list.map((x) => x.s ?? x).join(''));

const ORDER = ['Critical', 'High', 'Medium', 'Low'];
const scored = FINDINGS.map((f) => {
  const s = score(f.cvss);
  if (s.rating !== f.severity) throw new Error(`${f.id}: severity says ${f.severity}, the vector scores ${s.base} ${s.rating}`);
  if (!get(before, f.id).open || get(after, f.id).open) throw new Error(`${f.id}: the evidence does not say open, then closed`);
  return { ...f, base: s.base, title: get(before, f.id).title };
});
const ranked = scored.sort((a, b) => b.base - a.base || a.id.localeCompare(b.id));
const total = ranked.length;
const extra = total - PLANTED;
const count = (sev) => ranked.filter((f) => f.severity === sev).length;
const date = before.date.slice(0, 10);

// Every + and - line in the excerpts must be a line of the real diff.
function diffOf(id) {
  const { file, lines } = EXCERPTS[id];
  const real = new Set(run('git', ['diff', 'vulnerable', 'fixed', '--', file], { cwd: ROOT }).split('\n').map((l) => l.trimEnd()));
  const list = lines.replace(/^\n/, '').split('\n');
  for (const l of list) if (l !== '...' && !real.has(l)) throw new Error(`${id}: not in the diff of ${file}: ${l}`);
  const indent = Math.min(...list.filter((l) => l !== '...').map((l) => l.slice(1).search(/\S/)));
  return join(list.map((l) => (l === '...'
    ? h`<span class="dim">...</span>`
    : h`<span class="${l[0] === '+' ? 'add' : 'del'}">${l[0]} ${l.slice(1 + indent)}</span>`)));
}

// An error answer is shown as its status and message; the full JSON is in evidence/.
function answer(text) {
  const status = text.match(/^(\d{3}) /)?.[1];
  const message = text.match(/"(?:message|error)":"([^"]+)"[^"]*(?:"|}|$)/g)?.at(-1)?.match(/:"([^"]+)"/)?.[1];
  if (status && Number(status) >= 400 && message) return text.includes('refused') ? text : `${status} ${message}`;
  if (/refused; first refusal/.test(text)) return text.replace(/\{.*"message":"([^"]+)".*/, '$1');
  const cut = text.length > 210 ? `${text.slice(0, 210).replace(/\.\.\.$/, '')}...` : text;
  return cut.replace(/\},\{/g, '},\n {');
}

function example(id) {
  const b = get(before, id).proof;
  const a = get(after, id).proof;
  return h`<dl class="ex">${join(EXCERPTS[id].show.map((i) => {
    const same = b[i].request === a[i].request;
    return h`<dt>Ask</dt><dd>${b[i].request}</dd><dt>Before</dt><dd class="open">${answer(b[i].response)}</dd>${same ? '' : h`<dt>Ask again</dt><dd>${a[i].request}</dd>`}<dt>After</dt><dd class="closed">${answer(a[i].response)}</dd>`;
  }))}</dl>`;
}

const finding = (f) => h`
<section class="finding" id="${f.id}">
  <div class="head"><h3><span class="num dim">${f.id}</span>&ensp;${f.title}</h3><span class="rating ${f.severity}">${f.severity} ${f.base.toFixed(1)}</span></div>
  <p>${f.plain}</p>
  ${example(f.id)}
  <div class="diff">${diffOf(f.id)}</div>
  ${EXCERPTS[f.id].more ? h`<p>${EXCERPTS[f.id].more}</p>` : ''}
  <p class="refs">Fix: ${f.effort} File: ${EXCERPTS[f.id].file}<br>${f.masvs.join(', ')}${f.api ? `. ${f.api}` : ''}. ${f.cvss.replace('CVSS:3.1/', 'CVSS 3.1 ')}</p>
</section>`;

const LABEL = { pass: 'Pass', fail: 'Fail', gap: 'Missing', 'not-applicable': 'Does not apply', 'not-tested': 'Not tested' };
const tone = { pass: 'closed', fail: 'open' };
const control = (c) => h`<tr><td class="num">${c.id.replace('MASVS-', '')}</td><td>${c.title}${c.note ? h`<br><span class="dim">${c.note}</span>` : c.ids.length ? h`<br><span class="dim">${c.ids.join(', ')}</span>` : ''}</td><td data-l="Before" class="${tone[c.before] ?? 'dim'}">${LABEL[c.before]}</td><td data-l="After" class="${tone[c.after] ?? 'dim'}">${LABEL[c.after]}</td></tr>`;
const masvs = (when, result) => MASVS.filter((c) => c[when] === result).length;

const page = (title, body, cls = '') => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><link rel="stylesheet" href="style.css"></head><body class="${cls}">${body.s}</body></html>`;

const list = (rows) => h`<table class="list"><thead><tr><th></th><th>Finding</th><th>Severity</th><th>Retest</th></tr></thead><tbody>${join(rows.map((f) => h`<tr><td class="num dim">${f.id}</td><td>${f.title}</td><td class="num">${f.severity} ${f.base.toFixed(1)}</td><td class="closed">closed</td></tr>`))}</tbody></table>`;

const report = h`
<p class="tag">Own demo project, not client work. The company and the people are invented.</p>
<h1>Larkspur Visits: mobile app security assessment</h1>
<p class="verdict">As first built, this app should not ship: the master key to its database is inside the download. All ${total} findings are fixed, and the same attacks now fail.</p>
<p>Larkspur Visits is a home care app. Carers use it to see where to go, how to get in, and to write up each visit. It is built with Expo (React Native) and Supabase. ${PLANTED} of these flaws were planted for the exercise; the other ${extra} were real mistakes that a second reviewer found in the version already called fixed.</p>
${list(ranked)}

<div class="keep"><h2>Still open</h2>
<p>The fixes close the findings. They do not make the app finished. Measured against ${MASVS_VERSION}, ${masvs('after', 'pass')} of 24 controls pass now (${masvs('before', 'pass')} did before), and these do not:</p>
<ul>
<li>The app still installs on Android 7, which no longer gets security updates, and its JavaScript is not obfuscated.</li>
<li>Five things an app holding health data should have are missing: a second check before sensitive changes, certificate pinning, a way to force an update, a privacy notice, and account deletion and export.</li>
<li>Nothing was run on a phone. The Android SDK could not be downloaded on the test machine, so there was no installed app to attack. That leaves ${masvs('after', 'not-tested')} controls untested.</li>
</ul></div>

<h2>How it was tested</h2>
<p>The back end findings are real requests against a local copy of Supabase, holding two invented agencies. Each attack ran against the first build and again against the fixed one. Eleven everyday journeys, such as signing in, saving a note and inviting a carer, pass on both, so the fixes did not break the app.</p>
<p>The app itself was read, not run: the exported Android JavaScript bundle and the generated Android project. The session, log and link findings run the app's own modules in Node, with stand-ins for the phone's storage and log.</p>
<p>As a last check, each fix was taken out again on its own. Each time, exactly that one finding came back.</p>

<h2>Findings</h2>
<p>Most severe first. Each one shows the request, the answer before and after the fix, and the lines that changed. Long answers are cut, and error answers are shown as status and message; the full ones are in <span class="mono">evidence/</span>. All keys belong to a local test stack.</p>
${join(ranked.map(finding))}

<div class="keep"><h2>Looks wrong, is fine</h2>
${join(FINE.map((c) => h`<p><b>${c.title}.</b> ${c.note}</p>`))}</div>

<h2 class="newpage">${MASVS_VERSION}, all 24 controls</h2>
<p class="dim">Wording from github.com/OWASP/masvs, release v2.1.0. "Missing" means the app has no such feature.</p>
<table class="masvs"><thead><tr><th></th><th>Control</th><th class="res">Before</th><th class="res">After</th></tr></thead><tbody>${join(MASVS.map(control))}</tbody></table>

<div class="keep"><h2>Not tested, and what it would take</h2>
<ul>
<li>The installed Android app (tampering, debugging, traffic on the device): a signed build and an emulator or phone.</li>
<li>iOS: a Mac with Xcode. The app is set up for iOS, but only Android was built.</li>
<li>Native libraries: a scan that reads Gradle packages. Only <span class="mono">npm audit</span> ran, and its 3 moderate warnings are in a build tool that does not ship.</li>
<li>Load, and Supabase's own code. Both were left out on purpose.</li>
</ul></div>

<div class="keep"><h2>Run it again</h2>
<p><span class="mono">npm install</span>, then <span class="mono">npm run retest</span>. It needs Docker and about ten minutes, runs every attack on both versions, and fails if any result differs from this report. <span class="mono">npm run mutation</span> takes each fix out in turn. Tests ran on ${date}.</p></div>`;
fs.writeFileSync(path.join(REPORT, 'REPORT.html'), page('Larkspur Visits: mobile app security assessment', report));

const writeup = h`
<p class="tag">Own demo project, not client work. The company and the people are invented.</p>
<div class="top"><div>
<h1>Finding and fixing what leaks in a care app</h1>
<p class="verdict">${total} security flaws found in an Expo and Supabase app, ${count('Critical')} of them critical. All fixed, and every attack was run again to prove it.</p>
<p>Larkspur Visits tells carers where to go and how to get in, so it holds door codes, addresses and health notes. In the first build, one request with no sign-in was enough to read them:</p>
</div><img src="img/fixed/visit.png" alt="The visit screen of the app, with a door code and care notes"></div>
<dl class="ex"><dt>Ask</dt><dd>${get(before, 'F-02').proof[0].request}</dd><dt>Before</dt><dd class="open">${answer(get(before, 'F-02').proof[0].response)}</dd><dt>After</dt><dd class="closed">${answer(get(after, 'F-02').proof[0].response)}</dd></dl>
<h3>The work</h3>
<ul>
<li>Took the Android bundle apart, and found the master database key inside it.</li>
<li>Attacked the back end as a stranger, a carer from another agency and a client's family, to see whether one agency could reach another's data. It could.</li>
<li>Fixed each flaw, then ran the same attacks again. Eleven everyday journeys still pass.</li>
<li>Took each fix out again, one at a time. Only its own flaw came back, so each one is needed.</li>
<li>Had a second reviewer attack the fixed version. That found ${extra} more real flaws and one fix that was only half a fix. Those are closed too.</li>
</ul>
<h3>The ${count('Critical') + count('High')} that matter most</h3>
${list(ranked.filter((f) => f.base >= 7))}
<p class="dim" style="margin-top:12px">${PLANTED} of the ${total} flaws were planted for the exercise. Nothing was run on a real phone. After the fixes ${masvs('after', 'pass')} of 24 ${MASVS_VERSION} controls pass, ${masvs('after', 'fail')} fail, ${masvs('after', 'gap')} are missing features, ${masvs('after', 'not-tested')} are untested and ${masvs('after', 'not-applicable')} do not apply. The report lists them all.</p>`;
fs.writeFileSync(path.join(REPORT, 'WRITEUP.html'), page('Larkspur Visits: one-page summary', writeup, 'onepage'));

export async function printPdfs() {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  for (const name of ['REPORT', 'WRITEUP']) {
    const tab = await browser.newPage();
    await tab.goto(`file://${path.join(REPORT, `${name}.html`)}`);
    await tab.evaluate(() => document.fonts.ready);
    await tab.pdf({ path: path.join(REPORT, `${name}.pdf`), preferCSSPageSize: true, printBackground: true });
    await tab.close();
  }
  await browser.close();
}

if (import.meta.url === `file://${process.argv[1]}`) await printPdfs();
