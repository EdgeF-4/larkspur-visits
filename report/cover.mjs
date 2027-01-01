// Builds report/cover.png: 1600x1200, readable as a thumbnail.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT } from '../scripts/lib/env.mjs';
import { FINDINGS } from './findings.mjs';

const require = createRequire(import.meta.url);
const REPORT = path.join(ROOT, 'report');
const data = (file, type) => `data:${type};base64,${fs.readFileSync(path.join(REPORT, file)).toString('base64')}`;
const open = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence', `attack-${name}.json`), 'utf8')).results.filter((r) => r.open && FINDINGS.some((f) => f.id === r.id)).length;
const [was, is] = [open('vulnerable'), open('fixed')];
if (was !== FINDINGS.length || is !== 0) throw new Error('the cover says every flaw was open and none is now; the evidence does not');

// Fonts and pictures are inlined: setContent() does not load file:// reliably.
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Besley'; src: url('${data('fonts/besley-latin-800-normal.woff2', 'font/woff2')}') format('woff2'); }
@font-face { font-family: 'Cabin'; src: url('${data('fonts/cabin-latin-600-normal.woff2', 'font/woff2')}') format('woff2'); }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { width: 1600px; height: 1200px; background: #231a1c; color: #f5eee6; font-family: 'Cabin'; position: relative; overflow: hidden; }
h1 { font: 62px/1 'Besley'; letter-spacing: -.015em; padding: 20px 40px 0; height: 92px; }
.row { position: relative; height: 490px; background-size: 1600px 600px; background-position: 0 -57px; }
.open { background-image: url('${data('img/street-open.jpg', 'image/jpeg')}'); }
.shut { background-image: url('${data('img/street-shut.jpg', 'image/jpeg')}'); }
.say { padding: 0 40px; font-size: 29px; line-height: 44px; height: 46px; }
.say.a { color: #ffb469; } .say.b { color: #8fd9ae; }
footer { position: absolute; left: 40px; right: 40px; bottom: 5px; font-size: 20px; color: #c6b6b1; display: flex; justify-content: space-between; }
</style></head><body>
<h1>${was} ways into one care app. Now ${is}.</h1>
<p class="say a">First build: every attack gets in</p>
<div class="row open"></div>
<p class="say b">After the fixes: the same ${was} attacks, none get in</p>
<div class="row shut"></div>
<footer><span>Larkspur Visits: mobile app security assessment, Expo and Supabase</span><span>Own demo project, not client work</span></footer>
</body></html>`;

export async function buildCover() {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
  await page.setContent(html);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(REPORT, '..', 'cover.png') });
  await browser.close();
}

if (import.meta.url === `file://${process.argv[1]}`) await buildCover();
