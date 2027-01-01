// Fills in the two generated sections of README.md from report/findings.mjs
// and report/masvs.mjs, so the finding count, the severity counts, and the
// MASVS pass/fail counts are never typed twice. Run by `npm run report`.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/env.mjs';
import { score } from './lib/cvss.mjs';
import { FINDINGS, FINE } from '../report/findings.mjs';
import { MASVS } from '../report/masvs.mjs';

const README = path.join(ROOT, 'README.md');
const severityOrder = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const ranked = [...FINDINGS].sort(
  (a, b) => severityOrder[a.severity] - severityOrder[b.severity] || score(b.cvss).base - score(a.cvss).base,
);

const fixed = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence', 'attack-fixed.json'), 'utf8'));
const titleById = Object.fromEntries(fixed.results.map((r) => [r.id, r.title]));

const PLANTED = 12;
const foundBySecondReviewer = FINDINGS.length - PLANTED;

const rows = ranked
  .map((f) => `| ${f.id} | ${f.severity} | ${score(f.cvss).base.toFixed(1)} | ${titleById[f.id] ?? f.plain} |`)
  .join('\n');

const fineList = FINE.map((c) => c.title).join('; ');

const findingsSection = `| # | Severity | CVSS 3.1 | Finding |
|---|---|---|---|
${rows}

All ${FINDINGS.length}: **OPEN** on \`vulnerable\`, **CLOSED** on \`fixed\` (${PLANTED} were
planted for this exercise; a second review of the fixed build found ${foundBySecondReviewer}
more, real ones that were never planted, also present on \`vulnerable\`), measured
by \`npm run retest\` (evidence/attack-vulnerable.txt, evidence/attack-fixed.txt,
evidence/retest-summary.txt; the F-04 row there also explains a first fix that
was incomplete, caught by a second reviewer, and closed by a second fix). Normal
user journeys pass on both tags (evidence/normal-vulnerable.txt,
evidence/normal-fixed.txt). Also checked, same method, and found fine: ${fineList}
-- see REPORT.pdf, "Checked and found fine."`;

const beforeFail = MASVS.filter((m) => m.before === 'fail').length;
const afterPass = MASVS.filter((m) => m.after === 'pass').length;
const afterFail = MASVS.filter((m) => m.after === 'fail').length;
const afterGap = MASVS.filter((m) => m.after === 'gap').length;
const afterNotTested = MASVS.filter((m) => m.after === 'not-tested').length;

const masvsSection = `OWASP MASVS v2.1.0 (8 categories, 24 controls, including MASVS-PRIVACY;
github.com/OWASP/masvs, release v2.1.0). Two columns in REPORT.pdf, as found
and after fixes: ${beforeFail} controls failed as found; after fixes,
${afterPass} pass, ${afterFail} fail, ${afterGap} are gaps (a feature the app
does not have, not a coded defect), ${afterNotTested} are not tested. Every
"not tested" row says why and what it would need (mostly: an installed APK on
a device/emulator, which this environment cannot do -- see Limits); minSdk,
certificate pinning, and JS bundle obfuscation were all checked statically,
without a device, and are not counted as "not tested."`;

function fill(content, marker, body) {
  const start = `<!-- ${marker}:start -->`;
  const end = `<!-- ${marker}:end -->`;
  const from = content.indexOf(start);
  const to = content.indexOf(end);
  if (from === -1 || to === -1) throw new Error(`README.md is missing the ${marker} markers`);
  return `${content.slice(0, from + start.length)}\n${body}\n${content.slice(to)}`;
}

let text = fs.readFileSync(README, 'utf8');
text = fill(text, 'findings-table', findingsSection);
text = fill(text, 'masvs-summary', masvsSection);
fs.writeFileSync(README, text);
console.log('README.md: findings table and MASVS summary regenerated from report/findings.mjs and report/masvs.mjs');
