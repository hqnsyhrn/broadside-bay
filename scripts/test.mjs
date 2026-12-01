// BROADSIDE BAY — headless play-tests (Playwright + Chromium).
// Serves game/, plays it for real, and fails loudly on any console error
// or any request that leaves the machine.

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/node_modules/playwright');

const root = '/home/hatch/workspace/makefun/broadside-bay';
const PORT = 8901;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`  ok   ${name}`);
  } else {
    failed++;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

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
const external = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
page.on('request', (r) => {
  const url = r.url();
  if (!url.startsWith('http://localhost:')) external.push(url);
});
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} — ${r.failure()?.errorText || ''}`));

// 1. Title loads and the painted art arrives.
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
const title = await page.evaluate(() => window.__state.screen);
check('title screen loads', title === 'title', `screen=${title}`);
const sprites = await page.evaluate(() => Object.keys(window.__sprites || {}).sort().join(','));
check('all five painted sprites loaded', sprites === 'boss,brig,harbour,player,sea', sprites);

// 2. Enter starts wave 1; the ship sails with inertia.
await page.keyboard.press('Enter');
await sleep(500);
check('Enter starts the battle', await page.evaluate(() => window.__state.screen) === 'battle');
const x0 = await page.evaluate(() => window.__state.player.x);
await page.keyboard.down('ArrowLeft');
await sleep(700);
await page.keyboard.up('ArrowLeft');
const x1 = await page.evaluate(() => window.__state.player.x);
check('ship sails left with inertia', x1 < x0 - 30, `x ${x0} -> ${x1}`);
const y0 = await page.evaluate(() => window.__state.player.y);
await page.keyboard.down('ArrowUp');
await sleep(400);
await page.keyboard.up('ArrowUp');
const y1 = await page.evaluate(() => window.__state.player.y);
check('ship steers up continuously', y1 < y0 - 30, `y ${y0} -> ${y1}`);
await page.keyboard.down('ArrowDown');
await sleep(400);
await page.keyboard.up('ArrowDown');
const y2 = await page.evaluate(() => window.__state.player.y);
check('ship steers down continuously', y2 > y1 + 30, `y ${y1} -> ${y2}`);
check('vertical position is continuous, not a lane', y1 !== 368 && y1 !== 478 && y1 !== 588, `y ${y1}`);

// 3. Foes spawn from the horizon and close in.
await sleep(2500);
const foes = await page.evaluate(() => window.__state.foes.map((f) => ({ kind: f.kind, x: Math.round(f.x), scale: +f.scale.toFixed(2) })));
check('wave foes spawn from the horizon', foes.length >= 1, JSON.stringify(foes));
check('foes close in (x grows past -100)', foes.some((f) => f.x > -100), JSON.stringify(foes));

// 4. Fire a broadside: balls fly, reload starts, ammo switches.
await page.keyboard.press(' ');
await sleep(200);
const fire = await page.evaluate(() => ({
  balls: window.__state.balls.length,
  reload: +window.__state.player.reload.toFixed(2),
}));
check('Space fires a broadside', fire.balls >= 8 && fire.reload > 1.5, JSON.stringify(fire));
await page.keyboard.press('2');
await sleep(100);
check('ammo switches to chain', await page.evaluate(() => window.__state.player.ammo) === 1);
await page.keyboard.press('1');

// 5. Balls resolve: damage is dealt or splashes appear.
await sleep(2500);
const after = await page.evaluate(() => ({
  balls: window.__state.balls.length,
  particles: window.__state.particles.length,
  floats: window.__state.floats.length,
  foes: window.__state.foes.map((f) => Math.round(f.hull)),
}));
check('broadside resolves (damage or splash)', after.floats > 0 || after.particles > 0 || after.foes.some((h) => h < 95), JSON.stringify(after));

// 6. Pause works and the game keeps running after.
await page.keyboard.press('p');
await sleep(200);
check('P pauses', await page.evaluate(() => window.__state.paused) === true);
await page.keyboard.press('p');
await sleep(200);
check('P resumes', await page.evaluate(() => window.__state.paused) === false);

// 7. Chart screen: renders, and picking a ground leads to the harbour.
await page.goto(`http://localhost:${PORT}/?shot=chart&seed=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
await sleep(400);
check('chart screen renders', await page.evaluate(() => window.__state.screen) === 'chart');
await page.keyboard.press('2');
await sleep(400);
const afterChart = await page.evaluate(() => ({ screen: window.__state.screen, ground: window.__state.ground, port: window.__state.port ? window.__state.port.name : null }));
check('chart pick leads to the harbour', afterChart.screen === 'harbour' && afterChart.ground === 'teeth' && afterChart.port === 'BLACKROCK QUAY', JSON.stringify(afterChart));
// Set sail from the harbour: wages paid, a day passes, the next wave starts.
await page.keyboard.press('f');
await sleep(400);
const afterSail = await page.evaluate(() => ({ screen: window.__state.screen, wave: window.__state.wave, day: window.__state.day }));
check('harbour set sail starts the next wave', afterSail.screen === 'battle' && afterSail.wave === 4 && afterSail.day === 10, JSON.stringify(afterSail));

// 8. Boarding: rounds resolve, capture pays, Esc cuts and runs.
await page.goto(`http://localhost:${PORT}/?shot=boarding&seed=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
await sleep(400);
const board0 = await page.evaluate(() => ({ screen: window.__state.screen, our: window.__state.board.our, foe: window.__state.board.foeHands, round: window.__state.board.round }));
check('boarding shot renders with live hands', board0.screen === 'boarding' && board0.our === 84 && board0.foe === 22 && board0.round === 2, JSON.stringify(board0));
await page.keyboard.press('1');
await sleep(300);
const board1 = await page.evaluate(() => window.__state.board ? ({ round: window.__state.board.round, our: window.__state.board.our, foe: window.__state.board.foeHands }) : null);
check('boarding round resolves', !!board1 && board1.round === 3 && board1.our < 84 && board1.foe < 22, JSON.stringify(board1));
// Force the capture: one hand left on the foe, one more round takes her.
await page.evaluate(() => { window.__state.board.foeHands = 1; });
await page.keyboard.press('2');
await sleep(300);
const capture = await page.evaluate(() => ({ screen: window.__state.screen, gold: window.__state.player.gold, foes: window.__state.foes.length, kills: window.__state.kills }));
check('boarding capture pays gold and clears the wave', capture.screen === 'chart' && capture.gold === 470 && capture.foes === 0 && capture.kills === 6, JSON.stringify(capture));
// Cut and run: Esc returns to the helm with the crew intact.
await page.goto(`http://localhost:${PORT}/?shot=boarding&seed=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
await sleep(400);
await page.keyboard.press('Escape');
await sleep(300);
const run = await page.evaluate(() => ({ screen: window.__state.screen, board: window.__state.board }));
check('Esc cuts and runs back to the helm', run.screen === 'battle' && run.board === null, JSON.stringify(run));

// 9. Harbour: the market trades, the tavern hires, the shipyard repairs.
await page.goto(`http://localhost:${PORT}/?shot=harbour&seed=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
await sleep(400);
const harb0 = await page.evaluate(() => ({ screen: window.__state.screen, port: window.__state.port.name, gold: window.__state.player.gold }));
check('harbour shot renders at Pearl Jetty', harb0.screen === 'harbour' && harb0.port === 'PEARL JETTY' && harb0.gold === 340, JSON.stringify(harb0));
// Buy 5 rum (the hold already carries 5), then sell it all back.
await page.mouse.click(279, 291);
await sleep(200);
const buy = await page.evaluate(() => ({ cargo: window.__state.player.cargo.rum, hold: window.__state.player.hold, gold: window.__state.player.gold }));
check('market buy changes gold and hold', buy.cargo === 10 && buy.hold === 17 && buy.gold < 340, JSON.stringify(buy));
await page.mouse.click(357, 291);
await sleep(200);
const sell = await page.evaluate(() => ({ cargo: window.__state.player.cargo.rum, hold: window.__state.player.hold, gold: window.__state.player.gold }));
check('market sell returns gold', sell.cargo === 0 && sell.hold === 7 && sell.gold > buy.gold, JSON.stringify(sell));
// Hire 10 hands in the tavern.
await page.mouse.click(608, 305);
await sleep(200);
const hire = await page.evaluate(() => ({ crew: window.__state.player.crew, morale: window.__state.player.morale, gold: window.__state.player.gold }));
check('tavern hire adds crew and morale', hire.crew === 106 && hire.morale === 85, JSON.stringify(hire));
// Repair the hull in the shipyard.
await page.mouse.click(1194, 585);
await sleep(200);
const rep = await page.evaluate(() => ({ hull: Math.ceil(window.__state.player.hull), gold: window.__state.player.gold }));
check('shipyard repair restores the hull', rep.hull === 480 && rep.gold < hire.gold, JSON.stringify(rep));
// Sign the Widow's Head contract.
await page.mouse.click(786, 586);
await sleep(200);
const cont = await page.evaluate(() => window.__state.contracts.length);
check('contract board signs a second contract', cont === 2, `contracts=${cont}`);

// 10. Boss shot renders.
await page.goto(`http://localhost:${PORT}/?shot=boss&seed=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
await sleep(400);
const boss = await page.evaluate(() => ({
  screen: window.__state.screen,
  foes: window.__state.foes.map((f) => f.kind),
  balls: window.__state.balls.length,
}));
check('boss shot renders with the Iron Maw', boss.screen === 'battle' && boss.foes.includes('boss') && boss.balls > 0, JSON.stringify(boss));

// 11. Cover shot renders.
await page.goto(`http://localhost:${PORT}/?shot=cover&seed=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
await sleep(400);
const cover = await page.evaluate(() => ({
  screen: window.__state.screen,
  banner: window.__state.banner ? window.__state.banner.text : null,
  floats: window.__state.floats.length,
}));
check('cover shot renders with banner and damage tag', cover.screen === 'battle' && !!cover.banner && cover.floats > 0, JSON.stringify(cover));

// 12. No console errors, no external requests anywhere.
check('0 console errors', errors.length === 0, errors.join(' | '));
check('0 external requests', external.length === 0, external.join(' | '));

async function shutdown(code) {
  server.kill('SIGKILL');
  await new Promise((r) => { server.on('exit', r); setTimeout(r, 2000); });
  process.exit(code);
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
await shutdown(failed > 0 ? 1 : 0);
