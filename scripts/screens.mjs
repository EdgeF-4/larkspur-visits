// Screenshots of the running app (Expo web export) against the local stack.
// Run after a prepare step: node scripts/screens.mjs [name]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { run, ROOT } from './lib/env.mjs';
import { IDS, PASSWORD, PEOPLE } from './lib/seed.mjs';

const require = createRequire(import.meta.url);

function loadPlaywright() {
  try {
    return require('playwright');
  } catch {
    const globalRoot = run('npm', ['root', '-g']).trim();
    return require(path.join(globalRoot, 'playwright'));
  }
}

export async function screens(ctx, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const expo = path.join(ctx.dir, 'node_modules', 'expo', 'bin', 'cli');
  run(process.execPath, [expo, 'export', '--platform', 'web', '--output-dir', 'web', '--clear'], { cwd: ctx.dir });
  const site = path.join(ctx.dir, 'web');
  const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf' };
  const server = http.createServer((req, res) => {
    let file = path.join(site, path.normalize(decodeURIComponent(req.url.split('?')[0])));
    if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(site, 'index.html');
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((done) => server.listen(56380, '127.0.0.1', done));
  const browser = await loadPlaywright().chromium.launch();
  const problems = [];
  try {
    for (const [who, shots] of [
      ['carer', [['visits', '/'], ['visit', `/visit/${IDS.visit1}`]]],
      ['manager', [['team', '/team']]],
    ]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
      page.on('pageerror', (e) => problems.push(e.message));
      await page.goto('http://127.0.0.1:56380/sign-in');
      await page.getByTestId('email').waitFor();
      if (who === 'carer') await page.screenshot({ path: path.join(outDir, 'sign-in.png') });
      await page.getByTestId('email').fill(PEOPLE[who].email);
      await page.getByTestId('password').fill(PASSWORD);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await page.getByText('Sign out').waitFor();
      for (const [name, route] of shots) {
        if (route !== '/') await page.goto(`http://127.0.0.1:56380${route}`);
        await page.getByText(name === 'team' ? 'Add a carer' : name === 'visit' ? 'Getting in' : 'Mr. Holloway').first().waitFor();
        await page.waitForTimeout(800);
        await page.screenshot({ path: path.join(outDir, `${name}.png`) });
      }
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (problems.length) throw new Error(`page errors: ${problems.join('; ')}`);
  return outDir;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { prepare } = await import('./lib/prepare.mjs');
  await screens(await prepare('current'), path.join(ROOT, 'report', 'img'));
}
