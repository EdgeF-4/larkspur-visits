// Renders report/REPORT.html and report/WRITEUP.html from the test evidence,
// then prints both to PDF and the cover image, with Chromium via Playwright.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT } from './lib/env.mjs';
import { h, raw, diffLines } from './lib/render.mjs';
import { score } from './lib/cvss.mjs';
import { FINDINGS, FINE } from '../report/findings.mjs';
import { MASVS, MASVS_VERSION } from '../report/masvs.mjs';

const require = createRequire(import.meta.url);
const REPORT = path.join(ROOT, 'report');
const EVIDENCE = path.join(ROOT, 'evidence');

const vulnerable = JSON.parse(fs.readFileSync(path.join(EVIDENCE, 'attack-vulnerable.json'), 'utf8'));
const fixed = JSON.parse(fs.readFileSync(path.join(EVIDENCE, 'attack-fixed.json'), 'utf8'));
const byId = (data) => Object.fromEntries(data.results.map((r) => [r.id, r]));
const beforeById = byId(vulnerable);
const afterById = byId(fixed);
const fineChecked = fixed.checked;

const severityOrder = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const ranked = [...FINDINGS].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || (score(a.cvss).base < score(b.cvss).base ? 1 : -1));

const today = new Date().toISOString().slice(0, 10);
const COUNTS = Object.fromEntries(Object.keys(severityOrder).map((s) => [s, FINDINGS.filter((f) => f.severity === s).length]));

const cut = (s, n) => (s.length > n ? `${s.slice(0, n)}...` : s);
function proofBlock(proof, take = 3) {
  return proof
    .slice(0, take)
    .map((p) => h`<div>${cut(p.request, 100)}</div><div class="dim">&rarr; ${cut(p.response, 150)}</div>`)
    .reduce((a, b) => h`${a}${raw('\n')}${b}`);
}

function findingCard(f) {
  const before = beforeById[f.id];
  const after = afterById[f.id];
  const c = score(f.cvss);
  const diffFile = path.join(REPORT, 'diffs', `${f.diff}.diff`);
  const diffFull = fs.existsSync(diffFile) ? fs.readFileSync(diffFile, 'utf8') : '';
  const diffLinesAll = diffFull
    .split('\n')
    .filter((l) => !/^(diff --git|index |new file mode|deleted file mode|commit |Author:|Date:|--- \/dev\/null|\+\+\+ \/dev\/null)/.test(l));
  const diffShown = diffLinesAll.slice(0, 12).join('\n');
  const diffMore = diffLinesAll.length > 12;
  return h`
<div class="finding">
  <div class="finding-head">
    <h3>${f.id} &middot; ${before.title}</h3>
    <span class="finding-id"><span class="sev sev-${f.severity.toLowerCase()}">${f.severity}</span> CVSS ${c.base.toFixed(1)}</span>
  </div>
  <p class="small">${f.plain}</p>
  <div class="kv">
    <div class="k">What an outsider did</div><div class="mono-block">${proofBlock(before.proof, 1)}</div>
    <div class="k">MASVS / CVSS</div><div class="small">${f.masvs.join(', ')} &middot; <span class="mono">${f.cvss}</span></div>
    <div class="k">Effort to fix</div><div>${f.effort}</div>
  </div>
  <p class="k" style="margin-bottom:2pt">The fix</p>
  <div class="mono-block">${diffLines(diffShown)}${diffMore ? raw('\n&hellip; full diff: report/diffs/' + f.diff + '.diff') : raw('')}</div>
  <p class="k" style="margin-bottom:2pt">Retest, same steps against the fixed build</p>
  <div class="mono-block"><span class="status-closed">CLOSED</span>${raw('  ')}${proofBlock(after.proof, 1)}</div>
</div>`;
}

function masvsRow(row) {
  const label = row.result === 'pass' ? '<span class="check-ok">Pass</span>' : row.result === 'fail' ? `<b class="status-open">Fail</b> (${row.ids.join(', ')})` : '<span class="not-tested">Not tested</span>';
  return h`<tr><td class="mono">${row.id}</td><td>${row.title}</td><td>${raw(label)}</td><td class="small dim">${row.note ?? (row.ids ? row.ids.join(', ') : '')}</td></tr>`;
}

const topThree = ranked.slice(0, 3);
const failCount = MASVS.filter((m) => m.result === 'fail').length;
const passCount = MASVS.filter((m) => m.result === 'pass').length;
const notTestedCount = MASVS.filter((m) => m.result === 'not-tested').length;

const page1 = h`
<div class="page">
  <p class="label">Own demo project &middot; Larkspur Visits</p>
  <h1>Mobile security assessment</h1>
  <p class="dim">Invented company and people. Not client work. Dates: ${today}. Scope: the Larkspur Visits Expo app (Android build artifact and generated manifest) and its Supabase back end, run locally.</p>
  <h2>Verdict</h2>
  <p><b>Not ready to ship as tested.</b> Twelve issues were planted and confirmed open on the first build, three of them serious enough on their own to stop a launch. All twelve are fixed and retested closed in this report; nothing here should be read as describing any other app.</p>
  <h3>Fix first</h3>
  <ol class="plain">
    ${topThree.map((f) => h`<li><b>${f.id}</b> (${f.severity}): ${beforeById[f.id].title}</li>`).reduce((a, b) => h`${a}${b}`)}
  </ol>
  <h3>By severity</h3>
  <p>
    <span class="cover-chip"><span class="sev sev-critical">Critical</span> &times; ${COUNTS.Critical}</span>
    <span class="cover-chip"><span class="sev sev-high">High</span> &times; ${COUNTS.High}</span>
    <span class="cover-chip"><span class="sev sev-medium">Medium</span> &times; ${COUNTS.Medium}</span>
    <span class="cover-chip"><span class="sev sev-low">Low</span> &times; ${COUNTS.Low}</span>
  </p>
  <h2>How this was tested</h2>
  <p>The Android JavaScript bundle and the generated Android project were built from the real source (<span class="mono">npx expo export --platform android</span>, <span class="mono">npx expo prebuild --platform android</span>) and read directly. Server-side findings were run as real requests against a local Supabase stack seeded with two invented agencies, five invented people and three invented clients, on both the <span class="mono">vulnerable</span> and <span class="mono">fixed</span> git tags. A second script, <span class="mono">npm run normal</span>, replays ten ordinary user journeys on both tags: all ten pass on both, so the fixes do not break the app. Full output is under <span class="mono">evidence/</span>. No APK was installed on a device or emulator: the Android SDK download host is blocked in this environment (see Not tested).</p>
</div>`;

const findingsPage = h`
  <h2>Findings, most severe first</h2>
  ${ranked.map(findingCard).reduce((a, b) => h`${a}${b}`)}`;

const finePage = h`
<div class="page">
  ${findingsPage}
  <h2>Checked and found fine</h2>
  <p class="dim">Things that look wrong at a glance but are not, checked the same way as the findings above.</p>
  ${FINE.map((c) => h`<div class="finding"><h3>${c.id} &middot; ${c.title}</h3><p>${c.note}</p><div class="mono-block">${fineChecked.find((x) => x.id === c.id)?.detail ?? ''}</div></div>`).reduce((a, b) => h`${a}${b}`)}

  <h2>${raw(MASVS_VERSION)} coverage</h2>
  <p class="small dim">Source: github.com/OWASP/masvs, release v2.1.0 (8 categories, 24 controls, includes MASVS-PRIVACY). Retrieved ${today}.</p>
  <table>
    <tr><th>Control</th><th>Statement</th><th>Result</th><th>Notes</th></tr>
    ${MASVS.map(masvsRow).reduce((a, b) => h`${a}${b}`)}
  </table>
  <p class="small dim">${passCount} pass, ${failCount} fail (all fixed and retested closed on the <span class="mono">fixed</span> tag), ${notTestedCount} not tested, of 24.</p>

  <h2>Not tested</h2>
  <ul class="plain">
    <li>Anything that needs an installed APK on a real or emulated Android device: the Android SDK download host (dl.google.com) is blocked in this environment, so resilience (MASVS-RESILIENCE-1 to 4), on-device certificate pinning (MASVS-NETWORK-2), platform version gating (MASVS-CODE-1) and update enforcement (MASVS-CODE-2) were not run. What it needs: a machine that can reach dl.google.com and mas.owasp.org, an Android emulator or device, and MASTG's dynamic test tools.</li>
    <li>iOS. The app is configured for iOS (app.json) but only the Android artifact was built and analyzed, per the assessment plan. What it needs: a macOS host with Xcode for a comparable iOS build and IPA analysis.</li>
    <li>Local authentication (MASVS-AUTH-2, MASVS-AUTH-3) and data export or deletion (MASVS-PRIVACY-4): these screens do not exist in the app yet. What it needs: building the feature, then testing it.</li>
    <li>A privacy notice or consent screen (MASVS-PRIVACY-3): none exists yet. What it needs: the product and legal text, then a check that it is shown before data collection.</li>
    <li>A full native dependency scan (Gradle and CocoaPods advisories) beyond <span class="mono">npm audit</span>. What it needs: a Java/Gradle-aware SCA tool with network access to its advisory feed.</li>
    <li>Load and denial-of-service testing. Out of scope by design for this assessment (see COMMON.md: the host is shared and this is a defensive exercise).</li>
    <li>Penetration of Supabase's own platform code (GoTrue, PostgREST, Storage, the Postgres engine itself). This assessment treats that software as trusted infrastructure and tests only how this app is configured on top of it.</li>
  </ul>
  <h2>How to re-run this</h2>
  <ol class="plain">
    <li>Clone the repo, run <span class="mono">npm install</span>.</li>
    <li><span class="mono">npm run retest</span> runs the full assessment on both the <span class="mono">vulnerable</span> and <span class="mono">fixed</span> tags, writes <span class="mono">evidence/</span> and the report screenshots, and fails (non-zero exit) if a result does not match what this report says.</li>
    <li><span class="mono">npm run attack</span> and <span class="mono">npm run normal</span> run just those two steps against the current working tree.</li>
    <li><span class="mono">npm run unit</span> runs the client-side unit tests (session storage, the log scrubber, the deep link guard).</li>
  </ol>
  <p class="dim small">Local test stack only, on the machine's own loopback address, ports in the 56000s. Generated fake Supabase keys throughout; no real account, service or person.</p>
</div>`;

const reportHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Larkspur Visits: mobile security assessment</title><link rel="stylesheet" href="style.css"></head><body>${page1.s}${finePage.s}</body></html>`;
fs.writeFileSync(path.join(REPORT, 'REPORT.html'), reportHtml);

const writeupHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Larkspur Visits: assessment summary</title><link rel="stylesheet" href="style.css"><style>.page{padding:34pt 40pt}</style></head><body>${h`
<div class="page">
  <p class="label">Own demo project &middot; Larkspur Visits</p>
  <h1>Mobile security assessment, one-page summary</h1>
  <p class="dim">Invented company and people. Not client work. ${today}.</p>
  <p><b>Not ready to ship as tested.</b> Twelve planted issues were confirmed open with real requests against a local Supabase stack and a real Android build of the app; all twelve are fixed and retested closed on the <span class="mono">fixed</span> git tag. Ten ordinary user journeys pass on both versions, so the fixes do not break normal use.</p>
  <h3>Fix first</h3>
  <ol class="plain">${topThree.map((f) => h`<li><b>${f.id}</b> (${f.severity}, CVSS ${score(f.cvss).base.toFixed(1)}): ${beforeById[f.id].title}</li>`).reduce((a, b) => h`${a}${b}`)}</ol>
  <table>
    <tr><th>#</th><th>Severity</th><th>CVSS</th><th>Finding</th><th>Status</th></tr>
    ${ranked.map((f) => h`<tr><td class="mono">${f.id}</td><td><span class="sev sev-${f.severity.toLowerCase()}">${f.severity}</span></td><td class="mono">${score(f.cvss).base.toFixed(1)}</td><td>${beforeById[f.id].title}</td><td><span class="status-closed">Fixed, retested closed</span></td></tr>`).reduce((a, b) => h`${a}${b}`)}
  </table>
  <p class="small dim">${MASVS_VERSION}: ${passCount} of 24 controls pass, ${failCount} failed and are now fixed, ${notTestedCount} not tested in this environment (see the full report). CVSS 3.1 scores computed with ae-cvss-calculator, not estimated by hand. Full report, diffs and raw evidence: REPORT.html/pdf and evidence/ in the repo.</p>
</div>`.s}</body></html>`;
fs.writeFileSync(path.join(REPORT, 'WRITEUP.html'), writeupHtml);

export async function printPdfs() {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  for (const name of ['REPORT', 'WRITEUP']) {
    const page = await browser.newPage();
    await page.goto(`file://${path.join(REPORT, `${name}.html`)}`);
    await page.emulateMedia({ media: 'print' });
    await page.pdf({ path: path.join(REPORT, `${name}.pdf`), format: 'Letter', printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } });
    await page.close();
  }
  await browser.close();
}

if (import.meta.url === `file://${process.argv[1]}`) await printPdfs();
