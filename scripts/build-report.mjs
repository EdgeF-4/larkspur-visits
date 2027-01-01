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
const day = new Date(before.date).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const passed = fs.readFileSync(path.join(EVIDENCE, 'normal-fixed.txt'), 'utf8').match(/(\d+) of (\d+) journeys pass/);
if (passed[1] !== passed[2]) throw new Error('evidence/normal-fixed.txt: not every journey passes');
const Journeys = { 11: 'Eleven', 12: 'Twelve', 13: 'Thirteen' }[passed[1]];
const tag = (data) => data.version.match(/\((\w+)\)/)[1];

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

// The street: one front door per finding, worst first. report/street/street.py renders it
// and notes where each door is, in percent of the picture: left, top, right, bottom.
const DOORS = JSON.parse(fs.readFileSync(path.join(REPORT, 'street', 'doors.json'), 'utf8'));
const WIDTHS = fs.readFileSync(path.join(REPORT, 'street', 'street.py'), 'utf8').match(/RATINGS = (.+)/)[1].matchAll(/'(\w+)'\] \* (\d+)/g);
const drawn = [...WIDTHS].flatMap(([, name, n]) => Array(Number(n)).fill(name));
if (drawn.join() !== ranked.map((f) => f.severity).join()) throw new Error('the street was rendered for other severities: update RATINGS in report/street/street.py and render again');
const part = (x0, y0, x1, y1) => `background-size:${(1e4 / (x1 - x0)).toFixed(2)}% ${(1e4 / (y1 - y0)).toFixed(2)}%;background-position:${((x0 / (100 - (x1 - x0))) * 100).toFixed(3)}% ${((y0 / (100 - (y1 - y0))) * 100).toFixed(3)}%`;
const at = (x0, y0, x1, y1) => `left:${x0.toFixed(2)}%;top:${y0.toFixed(2)}%;width:${(x1 - x0).toFixed(2)}%;height:${(y1 - y0).toFixed(2)}%`;
const bay = (i) => {
  const col = i % 9;
  const edge = (c) => (c === 0 ? 0 : DOORS[c] && c < 9 ? DOORS[c][0] - 1 : 100);
  return [edge(col), i < 9 ? 0 : 51, edge(col + 1), i < 9 ? 51 : 100];
};
const tip = (f, i) => `${i + 1}. ${f.title}. ${f.severity} ${f.base.toFixed(1)}`;
const street = h`<div class="scroll"><div class="street" id="street">
${join(ranked.map((f, i) => raw(`<i style="${at(...bay(i))};${part(...bay(i))}"></i>`)))}
<img src="img/street-open.jpg" alt="A street of 17 front doors at dusk. All of them stand open, and the worst flaws stand widest."><img src="img/street-shut.jpg" alt="The same street. All 17 doors are shut.">
${join(ranked.map((f, i) => h`<a href="#${f.id}" aria-label="${tip(f, i)}" style="${at(...DOORS[i])}"></a>`))}
</div></div>`;
const leaf = (i) => {
  const [x0, y0, x1, y1] = DOORS[i];
  const box = [x0 - .35, y0 - .6, x1 + .35, y1 + 1.2];
  const style = raw(`aspect-ratio:${(box[2] - box[0]) * 3} / ${box[3] - box[1]};${part(...box)}`);
  return h`<div class="leaf" aria-hidden="true"><span class="was" style="${style}"></span><span class="now" style="${style}"></span></div>`;
};
const script = raw(`<script>
(() => {
  const street = document.getElementById('street'), slices = [...street.querySelectorAll('i')], links = [...street.querySelectorAll('a')];
  const buttons = [...document.querySelectorAll('.switch button')], line = document.querySelector('.caption .pick'), first = line.innerHTML;
  let timers = [];
  const show = (shut, step) => {
    timers.forEach(clearTimeout);
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(Boolean(i) === shut)));
    timers = slices.map((s, i) => setTimeout(() => s.classList.toggle('shut', shut), i * step));
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  buttons.forEach((b, i) => b.addEventListener('click', () => show(i === 1, still ? 0 : 70)));
  links.forEach((a) => {
    for (const e of ['mouseenter', 'focus']) a.addEventListener(e, () => { line.textContent = a.getAttribute('aria-label'); });
    for (const e of ['mouseleave', 'blur']) a.addEventListener(e, () => { line.innerHTML = first; });
  });
  if (!still) timers = [setTimeout(() => show(true, 170), 2600)];
})();
</script>`);

// The opening story, read from the evidence of F-02.
const keys = (code) => h`<span class="keys" role="img" aria-label="Door code ${code}">${join([...code].map((c) => h`<span>${c}</span>`))}</span>`;
const taken = get(before, 'F-02').proof[0];
const homes = [...taken.response.matchAll(/"door_code":"([^"]+)","contact_name":"([^"]+)","contact_phone":"([^"]*)/g)].slice(0, 3);
if (homes.length !== 3) throw new Error('F-02: three door codes expected in the saved answer');
const now = get(after, 'F-02').proof[0];
const stranger = h`<div><h2>What any stranger got</h2>
<p class="req">${taken.request}</p>
<ul class="homes">${join(homes.map(([, code, who, phone]) => h`<li>${keys(code)}<p>${who}${phone.length === 8 ? `, ${phone}` : ''}</p></li>`))}</ul></div>
<div class="no"><h2>What a stranger gets now</h2>
<p class="req">${now.request}</p>
<p class="answer">${answer(now.response)}</p>
<p>The same request, sent again after the fix. The database itself refuses, so it does not matter what the app shows or hides.</p>${leaf(ranked.findIndex((f) => f.id === 'F-02'))}</div>`;

const finding = (f, i) => h`
<section class="finding" id="${f.id}">
  ${leaf(i)}<div>
  <div class="head"><h3><span class="num">${i + 1}</span>&ensp;${f.title}</h3><span class="score">${f.severity} ${f.base.toFixed(1)}</span></div>
  <p>${f.plain}</p>
  ${example(f.id)}
  <div class="diff">${diffOf(f.id)}</div>
  ${EXCERPTS[f.id].more ? h`<p>${EXCERPTS[f.id].more}</p>` : ''}
  <p class="refs">Fix: ${f.effort} File: ${EXCERPTS[f.id].file}<br>${f.masvs.join(', ')}${f.api ? `. ${f.api}` : ''}. ${f.cvss.replace('CVSS:3.1/', 'CVSS 3.1 ')}</p>
  </div></section>`;

const LABEL = { pass: 'Pass', fail: 'Fail', gap: 'Missing', 'not-applicable': 'Does not apply', 'not-tested': 'Not tested' };
const tone = { pass: 'closed', fail: 'open' };
const control = (c) => h`<tr><td class="num">${c.id.replace('MASVS-', '')}</td><td>${c.title}${c.note ? h`<br><span class="dim">${c.note}</span>` : c.ids.length ? h`<br><span class="dim">${c.ids.join(', ')}</span>` : ''}</td><td data-l="Before" class="${tone[c.before] ?? 'dim'}">${LABEL[c.before]}</td><td data-l="After" class="${tone[c.after] ?? 'dim'}">${LABEL[c.after]}</td></tr>`;
const masvs = (when, result) => MASVS.filter((c) => c[when] === result).length;

const page = (title, body, cls = '') => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><link rel="stylesheet" href="style.css"></head><body class="${cls}">${body.s}</body></html>`;

const list = (rows) => h`<table class="list"><thead><tr><th>No.</th><th>Finding</th><th>Severity</th><th>Attacked again</th></tr></thead><tbody>${join(rows.map((f) => h`<tr><td class="num">${ranked.indexOf(f) + 1}</td><td><a href="#${f.id}">${f.title}</a></td><td class="score">${f.severity} ${f.base.toFixed(1)}</td><td class="closed">closed</td></tr>`))}</tbody></table>`;

// What the installed builds did on the emulator: evidence/device/README.md.
const DEVICE = [
  ['F-01', 'Master key inside the APK', 'Found', 'Not found'],
  ['F-08', 'Login session in the app\'s files', 'Readable', 'Encrypted'],
  ['F-09', 'A link from outside', 'Marked the visit done and opened the page', 'Did neither'],
  ['F-11', 'Tokens in the device log', 'Yes', 'None'],
  ['F-15', 'Door code, note and photo on disk after signing out', 'Not run on its own', 'Gone. Found here, before its fix'],
  ['F-15', 'The photo picker\'s copy of an attached photo', 'Not run on its own', 'Gone. Found here, before its fix'],
  ['F-16', 'Plain HTTP', 'Allowed', 'Refused by Android'],
  ['F-17', 'Android backup', 'Allowed', 'Refused'],
  ['', 'Screenshot of the door code screen', 'Not blocked, by reading the code', 'Blocked'],
];

const report = h`
<header class="opening">
<p class="own">Larkspur Visits, mobile app security assessment. Own demo project, not client work. The company and the people are invented.</p>
<div class="say"><h1>Anyone on the internet could read the door codes.</h1>
<div class="switch" role="group" aria-label="Show the street"><button type="button" aria-pressed="true">First build: ${total} open</button><button type="button" aria-pressed="false">After fixes: 0 open</button></div></div>
${street}
<div class="caption"><span class="pick">Each front door is one security flaw. The wider it stands, the worse the flaw.</span><span class="dim">The same test for each flaw, before and after the fixes.</span></div>
</header>
<main><section class="ask3"><div><h2>What the carer sees</h2><img class="phone" src="img/fixed/visit.png" alt="The visit screen of the app: Mrs. Adeyemi's front door, her door code and a care note with a photo"></div>
${stranger}</section>
<div class="text">
<p class="verdict">As first built, this app should not ship: the master key to its database is inside the download. All ${total} findings are fixed, and the same attacks now fail.</p>
<p>Larkspur Visits is a home care app. Carers use it to see where to go, how to get in, and to write up each visit. It is built with Expo (React Native) and Supabase. ${PLANTED} of these flaws were planted for the exercise; the other ${extra} were real mistakes in the version already called fixed. A second pass found ${extra - 1}, and running the app on an Android emulator showed the last. A final review then found two of the fixes incomplete, F-05 and F-15. Both are closed and tested here.</p>
${list(ranked)}

<table class="about"><tbody>
<tr><th>Tested</th><td>The Android app, and the back end it talks to: database rules, server functions, photo storage, sign-up and sign-in</td></tr>
<tr><th>Left out</th><td>iOS, native libraries, load, Supabase's own code</td></tr>
<tr><th>Versions</th><td>First build <span class="mono">${tag(before)}</span>, fixed build <span class="mono">${tag(after)}</span></td></tr>
<tr><th>Date</th><td>${day}</td></tr>
<tr><th>By</th><td>Edge, who also built the demo. In paid work the app is yours and nothing is planted</td></tr>
<tr><th>Severity</th><td>CVSS 3.1 base score. Critical from 9.0, High from 7.0, Medium from 4.0, Low below that</td></tr>
</tbody></table>

<div class="keep"><h2>Still open</h2>
<p>The fixes close the findings. They do not make the app finished. Measured against ${MASVS_VERSION}, ${masvs('after', 'pass')} of 24 controls pass now (${masvs('before', 'pass')} did before), and these do not:</p>
<ul>
<li>The app still installs on Android 7, which no longer gets security updates, and its JavaScript is not obfuscated.</li>
<li>Six things an app holding health data should have are missing: a second check before sensitive changes, certificate pinning, a check for a rooted phone, a way to force an update, a privacy notice, and account deletion and export.</li>
<li>No real phone was used, only an emulator, and ${masvs('after', 'not-tested')} controls were not tested.</li>
</ul></div>

<h2>How it was tested</h2>
<p>The back end findings are real requests against a local copy of Supabase, holding two invented agencies. Each attack ran against the first build and again against the fixed one. ${Journeys} everyday journeys, such as signing in, saving a note and inviting a carer, pass on both, so the fixes did not break the app.</p>
<p>The app was tested three ways. Its JavaScript bundle and Android project were read. Its own modules were run in Node, with stand-ins for the phone's storage and log, so those attacks can be repeated in minutes. And both builds were installed and used on an Android emulator. That also caught an ordinary bug the Node run could not see: sending a photo from the phone failed. It works in the fixed build.</p>
<p>As a last check, each fix was taken out again on its own, or for four of them the old access was put back. Each time, exactly that one finding came back.</p>

<h2 class="newpage">Findings</h2>
<p>Most severe first. Each one shows the request, the answer before and after the fix, and the lines that changed. Long answers are cut, and error answers are shown as status and message; the full ones are in <span class="mono">evidence/</span>. All keys belong to a local test stack.</p>
${join(ranked.map(finding))}

<div class="keep device"><h2>On the installed app</h2>
<div><img class="phone" src="img/device/visits.webp" alt="The fixed app running on an Android emulator, showing two visits"><div>
<p>Both builds, compiled and installed on an Android 11 emulator with root access.</p>
<table><thead><tr><th>Check</th><th>First build</th><th>Fixed build</th></tr></thead><tbody>${join(DEVICE.map(([id, what, was, is]) => h`<tr><td><span class="mono">${id}</span>${id ? ' ' : ''}${what}</td><td class="open">${was}</td><td class="closed">${is}</td></tr>`))}</tbody></table>
<p class="dim">The fixed column is the app code this report calls fixed, built and run again after the last change to it. F-15 was found and measured on the earlier build that was first called fixed. The first build was not searched for it. The logs, and what this run does not cover, are in <span class="mono">evidence/device/</span>.</p></div></div></div>

<div class="keep"><h2>Looks wrong, is fine</h2>
${join(FINE.map((c) => h`<p><b>${c.title}.</b> ${c.note}</p>`))}</div>

<div class="keep"><h2>Run it again</h2>
<p><span class="mono">npm install</span>, then <span class="mono">npm run retest</span>. It needs Docker and about ten minutes, runs every attack on both versions, and fails if any result differs from this report. <span class="mono">npm run mutation</span> takes each fix out in turn. Tests ran on ${date}.</p></div>

<h2 class="newpage">${MASVS_VERSION}, all 24 controls</h2>
<p class="dim">Wording from github.com/OWASP/masvs, release v2.1.0. "Missing" means the app has no such feature.</p>
<table class="masvs"><thead><tr><th>MASVS</th><th>Control</th><th class="res">Before</th><th class="res">After</th></tr></thead><tbody>${join(MASVS.map(control))}</tbody></table>

<div class="keep"><h2>Not tested, and what it would take</h2>
<ul>
<li>Tampering and live debugging of the installed app: a tool such as Frida, and a repackaged build.</li>
<li>A real phone, and Android versions other than 11.</li>
<li>iOS: a Mac with Xcode. The app is set up for iOS, but only Android was built.</li>
<li>Native libraries: a scan that reads Gradle packages. Only <span class="mono">npm audit</span> ran, and its 3 moderate warnings are in a build tool that does not ship.</li>
<li>Load, and Supabase's own code. Both were left out on purpose.</li>
</ul></div>
</div></main>${script}`;
fs.writeFileSync(path.join(REPORT, 'REPORT.html'), page('Larkspur Visits: mobile app security assessment', report));

const writeup = h`
<header class="opening">
<p class="own">Larkspur Visits. Own demo project, not client work. The company and the people are invented.</p>
<div class="say"><h1>Anyone on the internet could read the door codes.</h1></div>
<div class="pair"><figure><img src="img/street-open.jpg" alt="17 front doors standing open"><figcaption>First build: ${total} flaws, ${total} doors open. The wider, the worse.</figcaption></figure><figure><img src="img/street-shut.jpg" alt="The same 17 doors, shut"><figcaption>After the fixes: the same ${total} tests, 0 doors open.</figcaption></figure></div>
</header><main class="text">
<p>Larkspur Visits is an Expo and Supabase app that tells home carers where to go and how to get in. In the first build, one request with no sign-in was enough:</p>
<dl class="ex"><dt>Ask</dt><dd>${taken.request}</dd><dt>Before</dt><dd class="open">${answer(taken.response)}</dd><dt>After</dt><dd class="closed">${answer(now.response)}</dd></dl>
<h2>The work</h2>
<ul>
<li>Took the Android bundle apart, and found the master database key inside it.</li>
<li>Attacked the back end as a stranger, a carer from another agency and a client's family, to see whether one agency could reach another's data. It could.</li>
<li>Fixed each flaw, then ran the same attacks again. ${Journeys} everyday journeys still pass.</li>
<li>Undid each fix, one at a time. Only its own flaw came back, so each one is needed.</li>
<li>Attacked the fixed version in a second pass, started without the notes of the first. That found ${extra - 1} more real flaws and one fix that was only half a fix.</li>
<li>Installed both builds on an Android emulator. Door codes were still on the device after signing out. That is closed too.</li>
</ul>
<h2>The ${count('Critical') + count('High')} that matter most</h2>
${list(ranked.filter((f) => f.base >= 7))}
<p class="dim" style="margin-top:12px">${PLANTED} of the ${total} flaws were planted for the exercise. An emulator was used, not a real phone. After the fixes ${masvs('after', 'pass')} of 24 ${MASVS_VERSION} controls pass, ${masvs('after', 'fail')} fail, ${masvs('after', 'gap')} are missing features, ${masvs('after', 'not-tested')} are untested and ${masvs('after', 'not-applicable')} do not apply. The report lists them all.</p></main>`;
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
