// BROADSIDE BAY — the game state and its update step.
// Real-time side-view battle: the ship sails with inertia, the wind pushes
// her, enemies close in from the horizon, broadsides arc across the water.

import { AMMO, FOES, GAME, LANES, WAVES, WINDS } from './config.js';
import { isHeld, wasPressed } from './input.js';
import { playCannon, playEnemyCannon, playHit, playPickup, playSink, playSplash, playHorn, playVictory, playDefeat, ensureAudio } from './audio.js';

const RELOAD = 2.2;
const PLAYER_SPEED = 250;
const PLAYER_HULL = 480;

export function freshState() {
  return {
    screen: 'title',
    wave: 1,
    ground: null,
    time: 0,
    player: {
      x: 820, lane: 1, vx: 0, hull: PLAYER_HULL, hullMax: PLAYER_HULL,
      reload: 0, ammo: 0, crew: 96, hold: 0, gold: 0, braceT: 0,
    },
    wind: { index: 4, strength: 16, timer: 20, veerIn: 20 },
    foes: [],
    spawnQueue: [],
    spawnTimer: 0,
    balls: [],
    particles: [],
    floats: [],
    loot: [],
    banner: null,
    kills: 0,
    score: 0,
    shake: 0,
    best: 0,
    paused: false,
    muted: false,
    chartNote: '',
  };
}

export function loadBest(state) {
  try {
    state.best = Number(localStorage.getItem(GAME.bestKey) || 0) || 0;
  } catch { state.best = 0; }
}

export function saveBest(state) {
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem(GAME.bestKey, String(state.best)); } catch { /* offline play */ }
  }
}

function randomWind(state) {
  state.wind.index = Math.floor(Math.random() * WINDS.length);
  state.wind.strength = 8 + Math.floor(Math.random() * 19);
  state.wind.timer = 18 + Math.random() * 8;
  state.wind.veerIn = state.wind.timer;
}

export function startWave(state, wave) {
  state.wave = wave;
  state.foes = [];
  state.balls = [];
  state.loot = [];
  const waveDef = WAVES[wave - 1];
  state.spawnQueue = [...waveDef.foes];
  // Ground shapes the wave: shoals add a sloop, teeth speed the pack up,
  // rest softens their guns, the lair adds escorts for the boss.
  if (state.ground === 'shoals' && wave < 6) state.spawnQueue.push('sloop');
  if (state.ground === 'lair' && wave === 6) state.spawnQueue.push('sloop', 'sloop');
  state.spawnTimer = 0.5;
  state.screen = 'battle';
  setBanner(state, `WAVE ${wave} OF 6`, waveDef.note);
  playHorn();
}

function setBanner(state, text, sub = '') {
  state.banner = { text, sub, t: 0, max: 3.2 };
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, t: 0, max: 1.4 });
}

function burst(state, x, y, kind, n, spread = 60) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      kind,
      x: x + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * spread * 0.5,
      vx: (Math.random() - 0.5) * 60,
      vy: kind === 'smoke' ? -30 - Math.random() * 30 : -20 - Math.random() * 50,
      t: 0,
      max: kind === 'fire' ? 0.5 + Math.random() * 0.4 : 0.8 + Math.random() * 0.7,
      size: kind === 'smoke' ? 14 + Math.random() * 18 : 6 + Math.random() * 10,
    });
  }
}

function spawnFoe(state, kind) {
  const def = FOES[kind];
  const name = kind === 'boss' ? GAME.boss : kind === 'brig' ? GAME.enemyBrig : 'Sloop';
  const lane = Math.floor(Math.random() * 3);
  const foe = {
    kind, name, lane,
    x: -160, targetX: 300 + Math.random() * 220,
    hull: def.hull, hullMax: def.hull,
    reload: 1.5 + Math.random() * 2,
    speed: def.speed * (state.ground === 'teeth' ? 1.15 : 1),
    scale: 0.32, slowT: 0, phase: Math.random() * 6,
    sinking: 0, alpha: 1,
  };
  state.foes.push(foe);
}

function playerSpeedFactor(state) {
  const wind = WINDS[state.wind.index];
  // Wind blowing left helps sailing left, hinders sailing right, and so on.
  const windPush = Math.cos(wind.angle); // +1 blows right, -1 blows left
  const dir = state.player.vx >= 0 ? 1 : -1;
  const withWind = windPush * dir > 0 ? 1 + 0.3 * (state.wind.strength / 26) : 1 - 0.25 * (state.wind.strength / 26);
  const hold = 1 - Math.min(0.4, state.player.hold * 0.015);
  return Math.max(0.4, withWind * hold);
}

function fireBroadside(state) {
  const p = state.player;
  const ammo = AMMO[p.ammo];
  const target = nearestFoe(state);
  const fromX = p.x - 30;
  const fromY = LANES[p.lane] - 18;
  const toX = target ? target.x + 20 : 120;
  const toY = target ? LANES[target.lane] - 10 : LANES[p.lane];
  for (let i = 0; i < ammo.balls; i++) {
    const jitter = (Math.random() - 0.5) * 2 * ammo.spread * 260;
    state.balls.push({
      fromPlayer: true, ammo: ammo.id, damage: ammo.damage,
      sx: fromX, sy: fromY, tx: toX + jitter, ty: toY + (Math.random() - 0.5) * 60,
      t: 0, dur: 0.55 + Math.random() * 0.25, target,
    });
  }
  burst(state, fromX, fromY, 'smoke', 8, 40);
  p.reload = RELOAD;
  state.shake = Math.max(state.shake, 5);
  playCannon();
}

function nearestFoe(state) {
  let best = null;
  let bestD = Infinity;
  for (const f of state.foes) {
    if (f.sinking > 0) continue;
    const d = Math.abs(f.x - state.player.x);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

function foeFire(state, foe) {
  const def = FOES[foe.kind];
  const shots = foe.kind === 'boss' ? 3 : 1;
  const p = state.player;
  for (let s = 0; s < shots; s++) {
    const spread = foe.kind === 'boss' ? (s - 1) * 90 : (Math.random() - 0.5) * 80;
    state.balls.push({
      fromPlayer: false, ammo: 'round', damage: def.gunDamage,
      sx: foe.x + 30, sy: LANES[foe.lane] - 14,
      tx: p.x + spread, ty: LANES[p.lane],
      t: 0, dur: 0.8 + Math.random() * 0.3, target: null, targetLane: p.lane,
    });
  }
  burst(state, foe.x + 30, LANES[foe.lane] - 14, 'smoke', 4, 30);
  foe.reload = foe.kind === 'boss' ? 3.4 : 2.6 + Math.random() * 1.6;
  playEnemyCannon();
}

function sinkFoe(state, foe) {
  foe.sinking = 0.01;
  const def = FOES[foe.kind];
  state.kills++;
  state.score += def.score;
  burst(state, foe.x, LANES[foe.lane] - 30, 'fire', 16, 90);
  burst(state, foe.x, LANES[foe.lane] - 10, 'smoke', 14, 110);
  setBanner(state, foe.kind === 'boss' ? 'THE IRON MAW IS SUNK!' : 'MAST DOWN!', `${foe.name} goes to the deep — +${def.score} score`);
  // Loot drifts on the water where she went down.
  for (let i = 0; i < def.loot; i++) {
    state.loot.push({
      kind: Math.random() < 0.6 || state.ground === 'rest' ? (Math.random() < 0.5 ? 'gold' : 'repair') : 'gold',
      x: foe.x + (Math.random() - 0.5) * 120,
      lane: foe.lane,
      t: Math.random() * 6,
    });
  }
  playSink();
}

// Damage numbers spawn at the foe's left edge, above her name tag — clear
// of the cannon-arc label pill, which hangs over the arc's midpoint between
// the two ships. Foe sprites are 3:1 (aspect 1/3); the player's frigate is
// 3:2 (aspect 2/3) at 420 px wide.
function foeDrawnW(foe) {
  return { sloop: 230, brig: 330, boss: 520 }[foe.kind] * foe.scale;
}
function foeFloatY(foe) {
  return LANES[foe.lane] - foeDrawnW(foe) * (1 / 3) * 0.92 - 40;
}
function foeFloatX(foe) {
  return Math.max(foe.x - foeDrawnW(foe) / 2 - 30, 70);
}
// The player's damage numbers sit ON her own hull, rising up her sails —
// never above the sails, where they would cross the wave header and the
// banner (lane 0's tag already sits at y ~98, just under the header).
function playerFloatY(lane) {
  return LANES[lane] - 60;
}

function resolveBall(state, ball) {
  if (ball.fromPlayer) {
    const target = ball.target;
    const inRange = target && target.sinking <= 0;
    const dist = target ? Math.abs(target.x - state.player.x) : 900;
    const hitChance = inRange ? (dist < 420 ? 0.72 : 0.45) : 0;
    if (Math.random() < hitChance) {
      const ammo = AMMO[state.player.ammo];
      target.hull -= ball.damage;
      addFloat(state, foeFloatX(target), foeFloatY(target), `-${ball.damage} HULL`, '#ffd76a');
      burst(state, ball.tx, ball.ty, 'fire', 4, 30);
      playHit();
      if (ammo.id === 'chain') {
        target.slowT = 5;
        addFloat(state, foeFloatX(target), foeFloatY(target) - 26, 'SAILS TORN', '#e8e0c8');
      }
      if (ammo.id === 'grape') {
        for (const other of state.foes) {
          if (other !== target && other.sinking <= 0 && other.lane === target.lane && Math.abs(other.x - target.x) < 260) {
            other.hull -= Math.round(ball.damage * 0.6);
            addFloat(state, foeFloatX(other), foeFloatY(other), `-${Math.round(ball.damage * 0.6)} HULL`, '#ffd76a');
            if (other.hull <= 0) sinkFoe(state, other);
          }
        }
      }
      if (target.hull <= 0) sinkFoe(state, target);
    } else {
      burst(state, ball.tx, ball.ty + 8, 'splash', 6, 26);
      playSplash();
    }
  } else {
    const p = state.player;
    if (ball.targetLane === p.lane) {
      const dmg = p.braceT > 0 ? Math.ceil(ball.damage / 2) : ball.damage;
      p.hull -= dmg;
      addFloat(state, p.x, playerFloatY(p.lane), `-${dmg} HULL`, '#ff9a7a');
      burst(state, ball.tx, ball.ty - 20, 'fire', 4, 30);
      state.shake = Math.max(state.shake, 6);
      playHit();
      if (p.hull <= 0) {
        p.hull = 0;
        state.screen = 'over';
        saveBest(state);
        playDefeat();
      }
    } else {
      burst(state, ball.tx, ball.ty + 8, 'splash', 6, 26);
      playSplash();
    }
  }
}

function updateBattle(state, dt) {
  const p = state.player;
  state.time += dt;

  // Wind veers on its timer.
  state.wind.timer -= dt;
  state.wind.veerIn = Math.max(0, state.wind.timer);
  if (state.wind.timer <= 0) {
    randomWind(state);
    setBanner(state, 'WIND VEERS', `Now blowing ${WINDS[state.wind.index].text} · ${state.wind.strength} kn`);
  }

  // Helm: left and right with inertia, wind pushing, hold dragging.
  const accel = 900;
  if (isHeld('arrowleft') || isHeld('a')) p.vx -= accel * dt;
  if (isHeld('arrowright') || isHeld('d')) p.vx += accel * dt;
  const wind = WINDS[state.wind.index];
  p.vx += Math.cos(wind.angle) * state.wind.strength * 2.2 * dt;
  p.vx *= Math.pow(0.12, dt); // drag: the sea never lets her run away
  const cap = PLAYER_SPEED * playerSpeedFactor(state) * (p.braceT > 0 ? 0.5 : 1);
  p.vx = Math.max(-cap, Math.min(cap, p.vx));
  p.x += p.vx * dt;
  p.x = Math.max(150, Math.min(1140, p.x));
  if (wasPressed('arrowup') || wasPressed('w')) p.lane = Math.max(0, p.lane - 1);
  if (wasPressed('arrowdown') || wasPressed('s')) p.lane = Math.min(2, p.lane + 1);

  // Ammo and brace.
  if (wasPressed('1')) p.ammo = 0;
  if (wasPressed('2')) p.ammo = 1;
  if (wasPressed('3')) p.ammo = 2;
  if (wasPressed('shift')) p.braceT = 0.9;
  if (p.braceT > 0) p.braceT -= dt;
  if (p.reload > 0) p.reload -= dt;

  // Fire!
  if ((wasPressed(' ') || wasPressed('e')) && p.reload <= 0) fireBroadside(state);

  // Spawn the wave's foes one by one from the horizon.
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnFoe(state, state.spawnQueue.shift());
      state.spawnTimer = 1.6;
    }
  }

  // Foes close in, then hold their ground and fire.
  for (const foe of state.foes) {
    if (foe.sinking > 0) {
      foe.sinking += dt;
      foe.alpha = Math.max(0, 1 - foe.sinking / 1.2);
      continue;
    }
    const def = FOES[foe.kind];
    const slowed = foe.slowT > 0 ? 0.5 : 1;
    if (foe.slowT > 0) foe.slowT -= dt;
    if (foe.x < foe.targetX) {
      foe.x += def.speed * slowed * dt;
      foe.scale = Math.min(1, 0.32 + (foe.x + 160) / 500);
    } else {
      foe.reload -= dt;
      const dist = Math.abs(foe.x - p.x);
      if (foe.reload <= 0 && dist < 720) foeFire(state, foe);
    }
  }
  state.foes = state.foes.filter((f) => !(f.sinking > 0 && f.sinking > 1.2));

  // Cannonballs fly their arcs.
  for (const ball of state.balls) {
    ball.t += dt / ball.dur;
    if (ball.t >= 1) resolveBall(state, ball);
  }
  state.balls = state.balls.filter((b) => b.t < 1);

  // Particles and floating numbers.
  for (const pt of state.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += pt.kind === 'splash' ? 160 * dt : -8 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.t < pt.max);
  for (const fl of state.floats) {
    fl.t += dt;
    fl.y -= 34 * dt;
  }
  state.floats = state.floats.filter((fl) => fl.t < fl.max);

  // Loot bobs; sail over it in her lane to take it.
  for (const loot of state.loot) {
    loot.t += dt;
    if (Math.abs(loot.x - p.x) < 55 && loot.lane === p.lane) {
      loot.taken = true;
      p.hold = Math.min(GAME.holdMax, p.hold + 1);
      if (loot.kind === 'gold') {
        p.gold += 25;
        state.score += 25;
        addFloat(state, p.x, playerFloatY(p.lane), '+25 GOLD', '#ffd76a');
      } else {
        p.hull = Math.min(p.hullMax, p.hull + 25);
        addFloat(state, p.x, playerFloatY(p.lane), '+25 HULL', '#8fe3a0');
      }
      playPickup();
    }
  }
  state.loot = state.loot.filter((l) => !l.taken);

  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.max) state.banner = null;
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - 30 * dt);

  // Wave cleared: every foe sunk and the last ball spent.
  if (state.spawnQueue.length === 0 && state.foes.length === 0 && state.balls.length === 0) {
    if (state.wave >= 6) {
      state.screen = 'victory';
      saveBest(state);
      playVictory();
    } else {
      state.screen = 'chart';
      state.chartNote = state.wave === 5
        ? 'Wave 5 cleared — the Iron Maw waits at the Lair. Pick your ground.'
        : `Wave ${state.wave} cleared — pick the next hunting ground.`;
    }
  }
}

export function update(state, dt) {
  if (state.screen === 'battle') updateBattle(state, dt);
}

export function handleGlobalKeys(state) {
  if (wasPressed('p') && (state.screen === 'battle' || state.screen === 'chart')) {
    state.paused = !state.paused;
  }
  if (wasPressed('m')) {
    ensureAudio();
    state.muted = toggleMute();
  }
  if (wasPressed('r') && (state.screen === 'over' || state.screen === 'victory')) {
    const best = state.best;
    Object.assign(state, freshState(), { best });
    loadBest(state);
    startWave(state, 1);
  }
  if (wasPressed('enter') || wasPressed(' ')) {
    if (state.screen === 'title') {
      ensureAudio();
      loadBest(state);
      startWave(state, 1);
    }
  }
}

export function chartPick(state, index) {
  const grounds = ['shoals', 'teeth', 'rest', 'lair'];
  state.ground = grounds[index] || 'shoals';
  startWave(state, state.wave + 1);
}
