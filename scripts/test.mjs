// BROADSIDE BAY — headless play-tests (Playwright + Chromium).
// Serves game/, plays it for real, and fails loudly on any console error
// or any request that leaves the machine.

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { FOES, GOODS } from '../game/src/config.js';
import { waveCrestY, foamDrift } from '../game/src/waves.js';

// The market price hash, reimplemented here so the test checks the chart's
// price notes against an independent computation, not the game's own code.
function hash2(a, b) {
  let h = 7;
  const s = `${a}|${b}`;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100000;
  return h;
}
function priceFor(port, good) {
  const h = hash2(port, good.id);
  return Math.max(4, Math.round(good.base * (0.85 + (h % 30) / 100)));
}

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

// 0. The sea moves: the wave crest phase advances with time, and the
// foam drifts downwind — pure functions, checked without a browser.
check('wave crest phase advances with time', waveCrestY(100, 0, 0) !== waveCrestY(100, 1, 0), `crest(0)=${waveCrestY(100, 0, 0).toFixed(2)} crest(1)=${waveCrestY(100, 1, 0).toFixed(2)}`);
check('wave crest is deterministic at one time', waveCrestY(100, 0.5, 1) === waveCrestY(100, 0.5, 1));
check('wave crest stays a sine in range', Math.abs(waveCrestY(500, 3, 2)) <= 7);
check('foam drifts downwind over time', foamDrift(3, 0, 0).x !== foamDrift(3, 2, 0).x, JSON.stringify({ t0: foamDrift(3, 0, 0), t2: foamDrift(3, 2, 0) }));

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
const foes = await page.evaluate(() => window.__state.foes.map((f) => ({ kind: f.kind, x: Math.round(f.x), targetX: Math.round(f.targetX), scale: +f.scale.toFixed(2) })));
check('wave foes spawn from the horizon', foes.length >= 1, JSON.stringify(foes));
check('foes close in (x grows past -100)', foes.some((f) => f.x > -100), JSON.stringify(foes));
check('foes hold near the centre of the frame', foes.length >= 1 && foes.every((f) => f.targetX >= 560 && f.targetX <= 720), JSON.stringify(foes));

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

// 7. Chart screen: a painted, SAILABLE chart — the Jackdaw's marker
// moves across the sea under helm and wind, her dotted track is where
// she actually sailed, and sailing into a ground's ring docks there.
// The harbour waits at the ring, and the track grows with the dock.
await page.goto(`http://localhost:${PORT}/?shot=chart&seed=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
await sleep(400);
check('chart screen renders', await page.evaluate(() => window.__state.screen) === 'chart');
const chart = await page.evaluate(() => window.__chart);
check('chart shows four grounds', chart && chart.grounds.length === 4, JSON.stringify(chart && chart.grounds.map((g) => g.id)));
const colors = chart && chart.grounds.map((g) => g.color);
check('each ground flies its own colour', !!colors && new Set(colors).size === 4, JSON.stringify(colors));
check('the Jackdaw’s marker is gold, a colour no ground flies', !!chart && chart.markerColor && !colors.includes(chart.markerColor), JSON.stringify(chart && chart.markerColor));
const boxesOk = chart && chart.grounds.every((g) => {
  const b = g.box;
  return b.x >= 0 && b.y >= 0 && b.x + b.w <= 1280 && b.y + b.h <= 800;
});
check('chart ground boxes sit inside the canvas', !!boxesOk, JSON.stringify(chart && chart.grounds.map((g) => g.box)));
const noOverlap = chart && chart.grounds.every((g, i) => chart.grounds.every((h, j) => {
  if (i >= j) return true;
  const a = g.box;
  const b = h.box;
  return a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
}));
check('chart ground boxes never overlap', !!noOverlap, JSON.stringify(chart && chart.grounds.map((g) => g.box)));
const pricesOk = chart && chart.grounds.every((g) => {
  let cheap = null;
  let dear = null;
  for (const good of GOODS) {
    const buy = priceFor(g.port, good);
    const ratio = buy / good.base;
    if (!cheap || ratio < cheap.ratio) cheap = { name: good.name, buy, ratio };
    if (!dear || ratio > dear.ratio) dear = { name: good.name, buy, ratio };
  }
  return g.cheap.name === cheap.name && g.cheap.buy === cheap.buy && g.dear.name === dear.name && g.dear.buy === dear.buy;
});
check('chart price notes match the port hash', !!pricesOk, JSON.stringify(chart && chart.grounds.map((g) => `${g.port}: ${g.cheap.name} ${g.cheap.buy}, ${g.dear.name} ${g.dear.buy}`)));
// The chart is a sea, not a menu: eight small named isles on the water,
// and the four ground cards live in the side rail — off the sea, so the
// painted water stays visible instead of buried under cards.
const isles = chart && chart.minorIsles;
check('the chart shows eight small named isles', !!isles && isles.length === 8 && new Set(isles.map((m) => m.name)).size === 8, JSON.stringify(isles && isles.map((m) => m.name)));
const islesInSea = !!isles && isles.every((m) => m.x > chart.sea.x && m.x < chart.sea.x + chart.sea.w && m.y > chart.sea.y && m.y < chart.sea.y + chart.sea.h);
check('every minor isle lies on the painted sea', islesInSea, JSON.stringify(isles));
const rail = chart && chart.railCards;
const railOk = !!rail && rail.length === 4 && rail.every((c) => c.x >= chart.sea.x + chart.sea.w && c.x + c.w <= 1280 && c.y >= 0 && c.y + c.h <= 800);
check('the four ground cards live in the side rail, off the sea', railOk, JSON.stringify(rail));
check('chart track shows the sailed grounds', chart && chart.track.length === 2 && chart.track[0].id === 'shoals' && chart.track[1].id === 'teeth', JSON.stringify(chart && chart.track));
// The marker lies where the Jackdaw lies: at the last ground sailed to.
const m0 = chart && chart.marker;
// The shot catches her mid-passage, between the islands — in open water,
// not sitting on any island, her track behind her.
const islands = [[230, 296], [557, 262], [282, 498], [609, 509]];
const clearOfIslands = m0 && islands.every(([ix, iy]) => Math.hypot(m0.x - ix, m0.y - iy) > 120);
check('chart marker lies mid-passage in open water', !!m0 && m0.x > 24 && m0.x < 1256 && m0.y > 128 && m0.y < 688 && clearOfIslands, JSON.stringify(m0));
// She answers the helm: steer right and the marker runs right.
await page.keyboard.down('ArrowRight');
await sleep(700);
await page.keyboard.up('ArrowRight');
const m1 = await page.evaluate(() => window.__chart.marker);
check('chart marker sails with the helm', !!m1 && m1.x > m0.x + 20, JSON.stringify({ from: m0, to: m1 }));
// The wind pushes her with no helm: NW wind blows to the south-east.
const drift0 = await page.evaluate(() => {
  window.__state.chartShip.vx = 0;
  window.__state.chartShip.vy = 0;
  return { x: window.__state.chartShip.x, y: window.__state.chartShip.y };
});
await sleep(1500);
const drift1 = await page.evaluate(() => ({ x: window.__state.chartShip.x, y: window.__state.chartShip.y }));
check('the wind pushes her with no helm', drift1.x > drift0.x + 8 && drift1.y > drift0.y + 8, JSON.stringify({ from: drift0, to: drift1 }));
// A full hold drags her down: the same speed factor the battle uses.
await page.evaluate(() => { window.__state.chartShip.vx = 100; window.__state.chartShip.vy = 0; });
await sleep(120);
const factorLight = await page.evaluate(() => window.__chart.speedFactor);
await page.evaluate(() => { window.__state.player.hold = 40; window.__state.chartShip.vx = 100; window.__state.chartShip.vy = 0; });
await sleep(120);
const factorHeavy = await page.evaluate(() => window.__chart.speedFactor);
await page.evaluate(() => { window.__state.player.hold = 12; });
check('a full hold drags her down', factorLight > 0.85 && factorHeavy < 0.8 && factorHeavy < factorLight, `light=${factorLight} heavy=${factorHeavy}`);
// Pin the Jackdaw mid-passage before the click: the wind has been
// pushing her south-east toward the Lair's ring while the helm and
// hold checks ran, and a drift-dock would answer the click for her.
// (430, 400) is open water, 170+ px from every island.
await page.evaluate(() => {
  const s = window.__state;
  s.chartShip = { x: 430, y: 400, vx: 0, vy: 0, facing: 1, startId: 'teeth', leftStart: true };
});
// Click the Shoals card itself — the click marks the ground, it does not
// dock her. The destination is a bearing to sail for.
const shoalsBox = chart.grounds[0].box;
await page.mouse.click(shoalsBox.x + shoalsBox.w / 2, shoalsBox.y + shoalsBox.h / 2);
await sleep(300);
const marked = await page.evaluate(() => ({ screen: window.__state.screen, dest: window.__chart.dest }));
check('chart click marks the destination, not the dock', marked.screen === 'chart' && marked.dest === 'shoals', JSON.stringify(marked));
// Sail her into the Shoals' ring and the harbour opens. The marker
// lies at the last ground sailed to when a chart opens, so put her back
// at the Teeth — the shot caught her mid-passage for the picture.
await page.evaluate(() => {
  const s = window.__state;
  s.chartShip = { x: 557, y: 262, vx: 0, vy: 0, facing: 1, startId: 'teeth', leftStart: false };
  s.chartTrack = [{ x: 557, y: 262 }];
});
await page.keyboard.down('ArrowLeft');
let docked = false;
try {
  await page.waitForFunction(() => window.__state.screen === 'harbour', { timeout: 10000 });
  docked = true;
} catch { /* still on the chart */ }
await page.keyboard.up('ArrowLeft');
const afterChart = await page.evaluate(() => ({ screen: window.__state.screen, ground: window.__state.ground, port: window.__state.port ? window.__state.port.name : null }));
check('sailing into the ring docks at the harbour', docked && afterChart.screen === 'harbour' && afterChart.ground === 'shoals' && afterChart.port === 'PEARL JETTY', JSON.stringify(afterChart));
// The dock is sailed: back on the chart, the track has grown by one.
await page.evaluate(() => { window.__state.screen = 'chart'; });
await sleep(300);
const chart2 = await page.evaluate(() => window.__chart);
check('chart track grows with the dock', chart2 && chart2.track.length === 3 && chart2.track[2].id === 'shoals', JSON.stringify(chart2 && chart2.track));
// The voyage, in data: docking charted the grounds she sailed to, and
// the chart names the standing goal — the Iron Maw's bounty.
const voyage = await page.evaluate(() => window.__chart.charted);
check('docking charts the grounds: 2 of 12 waters charted', !!voyage && voyage.n >= 2 && voyage.total === 12 && voyage.pct > 0, JSON.stringify(voyage));
const goal = await page.evaluate(() => window.__chart.goal);
check('the chart names the standing goal: the Iron Maw bounty', !!goal && goal.includes('IRON MAW'), goal);
// Sailing to a named isle charts it: pin her on Gull Rock.
await page.evaluate(() => {
  const s = window.__state;
  s.chartShip = { x: 93, y: 184, vx: 0, vy: 0, facing: 1, startId: 'shoals', leftStart: true };
});
await sleep(300);
const isleCharted = await page.evaluate(() => window.__chart.charted.isles);
check('sailing to an isle charts it', !!isleCharted && isleCharted.includes('gull-rock'), JSON.stringify(isleCharted));
// Sailing into the uncharted band charts a new isle: pin her in the
// dark water and the band gives up its nearest isle, Wreck Rock.
await page.evaluate(() => {
  const s = window.__state;
  s.chartShip = { x: 500, y: 650, vx: 0, vy: 0, facing: 1, startId: 'shoals', leftStart: true };
});
await sleep(300);
const bandCharted = await page.evaluate(() => window.__chart.charted.isles);
check('the uncharted band gives up a new isle', !!bandCharted && bandCharted.includes('wreck-rock'), JSON.stringify(bandCharted));
await page.evaluate(() => { window.__state.screen = 'harbour'; });
await sleep(200);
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
// The header is a voyage, never a wave count: the day, the charted
// percentage, the bounty — half the Reach charted by the final sail.
const header = await page.evaluate(() => window.__header);
check('the battle header shows the voyage, never a wave count', !!header && !header.text.includes('WAVE') && header.text.includes('CHARTED 50%') && header.goal.includes('IRON MAW'), JSON.stringify(header));
// The horizon is shown, not just told: a distant sail is drawn on the
// water's edge while the fight is on — even in the boss fight, where
// every foe is already close and the lookout text alone used to lie.
const horizon = await page.evaluate(() => window.__horizon);
check('a sail is drawn on the horizon in the boss fight', !!horizon && horizon.visible === true && horizon.y === 352 && horizon.x >= 900 && horizon.x <= 1100, JSON.stringify(horizon));
// The Maw is truly huge: 780 px across, towering over the 420 px frigate.
check('the Iron Maw is huge: 780 px, towering over the 420 px frigate', FOES.boss.width === 780 && FOES.boss.width > 420, `boss width ${FOES.boss.width} vs frigate 420`);
const maw = await page.evaluate(() => {
  const f = window.__state.foes.find((x) => x.kind === 'boss');
  return { scale: f.scale, x: Math.round(f.x), y: Math.round(f.y) };
});
check('the Maw holds the centre at full size', maw.scale === 1 && maw.x >= 480 && maw.x <= 640, JSON.stringify(maw));
// Broadsides still land on the huge Maw.
const mawHull0 = await page.evaluate(() => window.__state.foes.find((f) => f.kind === 'boss').hull);
await page.keyboard.press(' ');
await sleep(2500);
const mawHull1 = await page.evaluate(() => window.__state.foes.find((f) => f.kind === 'boss').hull);
check('broadsides still land on the huge Maw', mawHull1 < mawHull0, `hull ${mawHull0} -> ${mawHull1}`);
// And she is still boardable by the sword.
await page.evaluate(() => {
  const s = window.__state;
  const b = s.foes.find((f) => f.kind === 'boss');
  b.hull = 100;
  s.player.x = 700;
  s.player.y = 500;
});
await page.keyboard.press('b');
await sleep(300);
const mawBoard = await page.evaluate(() => ({ screen: window.__state.screen, foe: window.__state.board ? window.__state.board.foe.kind : null }));
check('the huge Maw is still boardable', mawBoard.screen === 'boarding' && mawBoard.foe === 'boss', JSON.stringify(mawBoard));
await page.keyboard.press('Escape');
await sleep(300);

// 11. Helm telemetry and enemy pennants: the wind panel reports the
// heel the ship is drawn with, and every foe kind flies its own colour.
const pennants = [FOES.sloop.pennant, FOES.brig.pennant, FOES.boss.pennant];
check('every foe kind flies a different pennant', new Set(pennants).size === 3, pennants.join(', '));
await page.goto(`http://localhost:${PORT}/?shot=boss&seed=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__artReady === true, { timeout: 15000 });
await sleep(400);
const helm = await page.evaluate(() => window.__helm);
check('heel telemetry matches the wind (W wind, no way on)', helm && helm.heelDeg === -3, JSON.stringify(helm));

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
