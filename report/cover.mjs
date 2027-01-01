// Builds report/cover.png: 1600x1200, readable as a thumbnail.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT } from '../scripts/lib/env.mjs';
import { FINDINGS, PLANTED } from './findings.mjs';

const require = createRequire(import.meta.url);
const REPORT = path.join(ROOT, 'report');
const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const counts = Object.fromEntries(Object.keys(order).map((s) => [s, FINDINGS.filter((f) => f.severity === s).length]));
const total = FINDINGS.length;

const phone = fs.readFileSync(path.join(REPORT, 'img', 'fixed', 'visit.png')).toString('base64');
// Inlined as data: URIs: a file:// subresource does not reliably load inside
// Playwright's page.setContent(), so plain file:// font URLs rendered as a
// system-font fallback instead of the real ones (found by a second reviewer).
const font = (file) => fs.readFileSync(path.join(REPORT, 'fonts', file)).toString('base64');
const foundBySecondReviewer = FINDINGS.length - PLANTED;

const proof = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence', `attack-${name}.json`), 'utf8')).results.find((r) => r.id === 'F-02').proof[0].response;
const leak = proof('vulnerable').match(/"door_code":"[^"]+"/g).slice(0, 3).join(', ');
const refused = `${proof('fixed').slice(0, 3)} ${proof('fixed').match(/"message":"([^"]+)"/)[1]}`;
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Newsreader'; src: url('data:font/woff2;base64,${font('newsreader/newsreader-latin-600-normal.woff2')}') format('woff2'); font-weight: 600; }
@font-face { font-family: 'Newsreader'; src: url('data:font/woff2;base64,${font('newsreader/newsreader-latin-400-italic.woff2')}') format('woff2'); font-style: italic; }
@font-face { font-family: 'Source Sans 3'; src: url('data:font/woff2;base64,${font('source-sans-3/source-sans-3-latin-400-normal.woff2')}') format('woff2'); }
@font-face { font-family: 'Source Sans 3'; src: url('data:font/woff2;base64,${font('source-sans-3/source-sans-3-latin-700-normal.woff2')}') format('woff2'); font-weight: 700; }
@font-face { font-family: 'IBM Plex Mono'; src: url('data:font/woff2;base64,${font('ibm-plex-mono/ibm-plex-mono-latin-600-normal.woff2')}') format('woff2'); }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { width: 1600px; height: 1200px; background: #10131A; color: #ECE8DF; font-family: 'Source Sans 3', sans-serif; position: relative; overflow: hidden; }
.wrap { display: flex; height: 100%; }
.left { flex: 1; padding: 64px 56px; display: flex; flex-direction: column; justify-content: center; }
.label { color: #E8A33D; font-family: 'IBM Plex Mono', monospace; font-size: 20px; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 18px; }
h1 { font-family: 'Newsreader', serif; font-weight: 600; font-size: 58px; line-height: 1.12; margin-bottom: 18px; }
.sub { font-style: italic; font-family: 'Newsreader', serif; color: #9B978E; font-size: 24px; margin-bottom: 40px; }
table { border-collapse: collapse; width: 100%; }
th, td { text-align: left; padding: 14px 16px; border-bottom: 1px solid #2A2F3B; font-size: 22px; }
th { color: #E8A33D; font-family: 'IBM Plex Mono', monospace; font-size: 16px; text-transform: uppercase; letter-spacing: 0.05em; }
.n { font-family: 'IBM Plex Mono', monospace; font-weight: 600; }
.ask { font-family: 'IBM Plex Mono', monospace; font-size: 23px; line-height: 1.6; }
.ask:first-of-type, table + .ask { margin-top: 44px; }
.before { color: #FF8C7A; }
.after { color: #9FD6A8; }
.right { width: 560px; background: #161A23; display: flex; align-items: center; justify-content: center; padding: 48px; border-left: 1px solid #2A2F3B; }
.phone { width: 100%; border-radius: 14px; border: 1px solid #2A2F3B; box-shadow: 0 30px 70px rgba(0,0,0,0.55); }
</style></head><body>
<div class="wrap">
  <div class="left">
    <div class="label">Own demo project &middot; not client work</div>
    <h1>Larkspur Visits<br>mobile security assessment</h1>
    <div class="sub">${total} flaws found, fixed and attacked again. ${PLANTED} were planted, ${foundBySecondReviewer} were real.</div>
    <table>
      <tr><th>Severity</th><th>Found</th><th>After the fix</th></tr>
      ${Object.entries(counts).map(([sev, n]) => `<tr><td>${sev}</td><td class="n before">${n} open</td><td class="n after">${n ? '0 open' : 'none'}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="n before">${total} open</td><td class="n after">0 open</td></tr>
    </table>
    <div class="ask">GET /client_access &nbsp;not signed in</div>
    <div class="ask before">${leak}</div>
    <div class="ask after">${refused}</div>
  </div>
  <div class="right"><img class="phone" src="data:image/png;base64,${phone}"></div>
</div>
</body></html>`;

export async function buildCover() {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
  await page.setContent(html);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(REPORT, '..', 'cover.png') });
  await browser.close();
}

if (import.meta.url === `file://${process.argv[1]}`) await buildCover();
