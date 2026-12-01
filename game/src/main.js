// BROADSIDE BAY — boot, game loop and screen router.
// Canvas 1280x800, scaled to the window. Fully offline, no network.

import { freshState, update, handleGlobalKeys, loadBest, setSail, endBoarding, resolveBoardingRound, markDestination, chartedInfo } from './state.js';
import { renderBattle } from './render.js';
import { renderChart, chartGroundBoxes, chartInfo } from './chart.js';
import { renderBoarding, boardingButtons } from './boarding.js';
import { renderHarbour, harbourButtons, harbourClick } from './harbour.js';
import { renderTitle, renderVictory, renderGameOver } from './screens.js';
import { loadSprites } from './sprites.js';
import { attachInput, consumeClick, endFrame, wasPressed } from './input.js';
import { shotState } from './shots.js';
import { GAME } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = GAME.width;
const H = GAME.height;
canvas.width = W;
canvas.height = H;

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

attachInput(canvas);
loadSprites().then((sprites) => {
  window.__sprites = sprites;
  window.__artReady = true;
}).catch(() => {
  window.__sprites = {};
  window.__artReady = true;
});

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
let state;
if (shotName) {
  state = shotState(shotName) || freshState();
  state.paused = false;
} else {
  state = freshState();
  loadBest(state);
}
window.__state = state;

let last = performance.now();

function handleChartClick() {
  const click = consumeClick();
  if (!click) return;
  for (const box of chartGroundBoxes()) {
    if (click.x >= box.x && click.x <= box.x + box.w && click.y >= box.y && click.y <= box.y + box.h) {
      // A click marks the ground — a bearing to sail for. Docking comes
      // only from sailing the marker into the ring.
      markDestination(state, box.index);
      return;
    }
  }
}

function handleBoardingClick() {
  const click = consumeClick();
  if (!click) return;
  for (const box of boardingButtons()) {
    if (click.x >= box.x && click.x <= box.x + box.w && click.y >= box.y && click.y <= box.y + box.h) {
      if (box.id === 'cut') {
        endBoarding(state, 'run');
      } else if (box.id.startsWith('move-')) {
        resolveBoardingRound(state, Number(box.id.slice(5)));
      }
      return;
    }
  }
}

function handleHarbourClick() {
  const click = consumeClick();
  if (!click) return;
  for (const box of harbourButtons(state)) {
    if (click.x >= box.x && click.x <= box.x + box.w && click.y >= box.y && click.y <= box.y + box.h) {
      harbourClick(state, box.id);
      return;
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  handleGlobalKeys(state);
  if (state.screen === 'chart') {
    handleChartClick();
    if (wasPressed('1')) markDestination(state, 0);
    if (wasPressed('2')) markDestination(state, 1);
    if (wasPressed('3')) markDestination(state, 2);
    if (wasPressed('4')) markDestination(state, 3);
    if (wasPressed('m') || wasPressed('enter')) markDestination(state, 0);
  } else if (state.screen === 'boarding') {
    handleBoardingClick();
  } else if (state.screen === 'harbour') {
    handleHarbourClick();
    if (wasPressed('f') || wasPressed('enter')) setSail(state);
  }
  if (!state.paused) update(state, dt);

  const sprites = window.__sprites || {};
  if (state.screen === 'title') renderTitle(ctx, sprites, state, t);
  else if (state.screen === 'battle') renderBattle(ctx, sprites, state, t);
  else if (state.screen === 'chart') {
    renderChart(ctx, sprites, state, t);
    window.__chart = chartInfo(state);
  }
  else if (state.screen === 'boarding') renderBoarding(ctx, sprites, state, t);
  else if (state.screen === 'harbour') renderHarbour(ctx, sprites, state, t);
  else if (state.screen === 'victory') renderVictory(ctx, sprites, state, t);
  else if (state.screen === 'over') renderGameOver(ctx, sprites, state, t);

  const status = document.getElementById('status');
  if (status) {
    status.textContent = `${GAME.title}: ${state.screen} screen. Day ${state.day}, charted ${chartedInfo(state).pct}%, score ${Math.floor(state.score)}, hull ${Math.ceil(state.player.hull)} of ${state.player.hullMax}, gold ${state.player.gold}.`;
  }
  endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
