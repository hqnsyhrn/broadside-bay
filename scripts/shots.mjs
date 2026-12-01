// BROADSIDE BAY — takes the four screenshots into screenshots/.
// Real Playwright captures of the game's own code, never edited.
// Usage: node scripts/shots.mjs

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/node_modules/playwright');

const root = '/home/hatch/workspace/makefun/broadside-bay';
const PORT = 8902;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const shots = JSON.parse(readFileSync(`${root}/shots.json`, 'utf-8'));

async function waitForServer(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  return false;
}

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: root, stdio: 'ignore' });
const up = await waitForServer(`http://localhost:${PORT}/`);
if (!up) {
  console.error('server did not come up');
  server.kill();
  process.exit(1);
}

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

for (let i = 0; i < shots.length; i++) {
  const shot = shots[i];
  const name = `${i + 1}-${shot.name}.jpg`;
  await page.goto(`http://localhost:${PORT}/${shot.url}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
  } catch { /* art not ready — capture anyway */ }
  await sleep(700);
  await page.screenshot({ path: `${root}/screenshots/${name}`, type: 'jpeg', quality: 80 });
  const bytes = statSync(`${root}/screenshots/${name}`).size;
  console.log(`${name}: ${bytes} bytes${bytes > 262144 ? ' — OVER 256 KiB!' : ''}`);
}

await browser.close();
server.kill('SIGKILL');
await new Promise((r) => { server.on('exit', r); setTimeout(r, 2000); });
if (errors.length > 0) {
  console.error('ERRORS:');
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}
console.log('screenshots done, 0 console errors');
