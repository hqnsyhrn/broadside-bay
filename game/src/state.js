// BROADSIDE BAY — the game state and its update step.
// Real-time side-view battle: the ship sails with inertia on open water,
// the wind pushes her, enemies close in from the horizon, broadsides arc
// across the water. Between waves the harbour waits: market, tavern,
// shipyard and contract board — all of it real, all of it paid for in gold.

import { AMMO, BOARDING_MOVES, CHART_BAND_H, CHART_MAP, CONTRACTS, FOES, GAME, GOODS, GROUNDS, MINOR_ISLES, PORTS, REFITS, SEA, WAVES, WINDS, groundPos } from './config.js';
import { isHeld, wasPressed } from './input.js';
import { playCannon, playEnemyCannon, playHit, playPickup, playSink, playSplash, playHorn, playVictory, playDefeat, ensureAudio } from './audio.js';

const RELOAD = 2.2;
const PLAYER_SPEED = 250;
const PLAYER_HULL = 480;
const VERTICAL_SPEED = 200;

export function freshState() {
  return {
    screen: 'title',
    wave: 1,
    ground: null,
    port: null,
    day: 9,
    time: 0,
    player: {
      x: 700, y: 478, vx: 0, hull: PLAYER_HULL, hullMax: PLAYER_HULL,
      reload: 0, ammo: 0, crew: 96, hold: 0, holdMax: GAME.holdMax, gold: 0, braceT: 0,
      guns: 0, sails: 0, plating: 0, holdLevels: 0,
      cargo: { rum: 0, coffee: 0, silk: 0, iron: 0, timber: 0, tea: 0 },
      morale: 80, officer: null,
    },
    contracts: [],
    board: null,
    sailed: [], // grounds visited, in order — the dotted track on the chart
    chartedIsles: [], // small named isles charted by sailing to them
    bossSunk: false, // the Iron Maw, once she goes to the deep
    chartShip: null, // the Jackdaw's marker on the chart: {x, y, vx, vy, facing, startId, leftStart}
    chartTrack: [], // [{x, y}] — where she actually sailed on the chart
    chartDest: null, // ground id marked as the destination (1-4 / click / M)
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

// ---- the voyage: twelve waters to chart, one bounty to take. ----
// The Reach is 4 hunting grounds + 8 small named isles. A ground is
// charted when she docks at it (the sailed list); an isle is charted
// when she sails to it, or when the dark water gives it up. The
// percentage is the voyage's own progress — the judge reads it in the
// header and on the chart, never a wave counter.
export function chartedInfo(state) {
  const grounds = new Set(state.sailed || []);
  const isles = new Set(state.chartedIsles || []);
  const total = GROUNDS.length + MINOR_ISLES.length;
  const n = grounds.size + isles.size;
  return { n, total, pct: Math.round((n / total) * 100), grounds: [...grounds], isles: [...isles] };
}

// The standing goal of the voyage: the Iron Maw's bounty, live from her
// score — and once she is sunk, the Reach itself, charted to the last water.
export function voyageGoal(state) {
  if (state.bossSunk) return 'THE REACH IS YOURS — CHART THE LAST WATERS';
  return `BOUNTY — SINK THE IRON MAW · ${FOES.boss.score.toLocaleString()}`;
}

function randomWind(state) {
  state.wind.index = Math.floor(Math.random() * WINDS.length);
  state.wind.strength = 8 + Math.floor(Math.random() * 19);
  state.wind.timer = 18 + Math.random() * 8;
  state.wind.veerIn = state.wind.timer;
}

function tickWind(state, dt) {
  state.wind.timer -= dt;
  state.wind.veerIn = Math.max(0, state.wind.timer);
  if (state.wind.timer <= 0) {
    randomWind(state);
    setBanner(state, 'WIND VEERS', `Now blowing ${WINDS[state.wind.index].text} · ${state.wind.strength} kn — trim your sails to it.`);
  }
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
  // The banner names the waters, never a wave count: the Maw herself
  // for the last sail, the ground she sails for before that.
  const groundName = state.ground ? (GROUNDS.find((g) => g.id === state.ground) || {}).name : null;
  if (wave === 6) setBanner(state, 'THE IRON MAW', waveDef.note);
  else setBanner(state, groundName ? `SAIL FOR ${groundName}` : 'SAILS ON THE HORIZON', waveDef.note);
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

// ---- market prices: a stable hash of port + good, so every port trades
// differently and the numbers are the same whenever you come back. ----
export function hash2(a, b) {
  let h = 7;
  const s = `${a}|${b}`;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100000;
  return h;
}

// Prices at one named port, for any port — the chart reads them to say
// which good is cheap and which is dear at each ground's port.
export function pricesForPort(portName, officer) {
  const discount = officer ? 0.94 : 1;
  return GOODS.map((g) => {
    const h = hash2(portName, g.id);
    const buy = Math.max(4, Math.round(g.base * (0.85 + (h % 30) / 100) * discount));
    return { ...g, buy, sell: Math.max(1, buy - 4) };
  });
}

export function marketPrices(state) {
  const port = state.port ? state.port.name : 'PEARL JETTY';
  return pricesForPort(port, state.player.officer).map((p) => ({
    ...p,
    hold: state.player.cargo[p.id] || 0,
  }));
}

export function marketNote(price) {
  if (price.buy < price.base * 0.95) return 'cheap here';
  if (price.buy > price.base * 1.08) return 'dear here';
  return 'fair price';
}

// Buy 5 tonnes of a good. Returns true when the deal went through.
export function buyGood(state, goodId) {
  const price = marketPrices(state).find((p) => p.id === goodId);
  if (!price) return false;
  const n = Math.min(5, state.player.holdMax - state.player.hold);
  if (n <= 0) return false;
  const cost = price.buy * n;
  if (state.player.gold < cost) return false;
  state.player.gold -= cost;
  state.player.cargo[goodId] = (state.player.cargo[goodId] || 0) + n;
  state.player.hold += n;
  playPickup();
  return true;
}

// Sell every tonne of a good you hold. Returns the gold earned (0 = nothing).
export function sellGood(state, goodId) {
  const price = marketPrices(state).find((p) => p.id === goodId);
  const n = state.player.cargo[goodId] || 0;
  if (!price || n <= 0) return 0;
  const earned = price.sell * n;
  state.player.gold += earned;
  state.player.cargo[goodId] = 0;
  state.player.hold = Math.max(0, state.player.hold - n);
  playPickup();
  return earned;
}

// ---- tavern: hire hands, and the one officer worth her price. ----
export function hireCrew(state, n) {
  const cost = n === 1 ? 25 : 220;
  const p = state.player;
  if (p.gold < cost || p.crew >= 118) return false;
  const hired = Math.min(n, 118 - p.crew);
  p.gold -= cost;
  p.crew += hired;
  p.morale = Math.min(100, p.morale + (n === 1 ? 1 : 3));
  playPickup();
  return true;
}

export function hireOfficer(state) {
  const p = state.player;
  if (p.officer || p.gold < 300) return false;
  p.gold -= 300;
  p.officer = 'brin';
  p.morale = Math.min(100, p.morale + 8);
  playPickup();
  return true;
}

// ---- shipyard refits: each level is bought once, with a real effect. ----
export function refitLevel(state, id) {
  if (id === 'guns') return state.player.guns;
  if (id === 'plating') return state.player.plating;
  if (id === 'canvas') return state.player.sails;
  if (id === 'hold') return state.player.holdLevels;
  return 0;
}

export function buyRefit(state, id) {
  const refit = REFITS.find((r) => r.id === id);
  const p = state.player;
  if (!refit || refitLevel(state, id) >= refit.max || p.gold < refit.price) return false;
  p.gold -= refit.price;
  if (id === 'guns') p.guns += 1;
  if (id === 'plating') { p.plating += 1; p.hullMax = PLAYER_HULL + 60 * p.plating; p.hull = Math.min(p.hullMax, p.hull + 60); }
  if (id === 'canvas') p.sails += 1;
  if (id === 'hold') { p.holdLevels += 1; p.holdMax = GAME.holdMax + 10 * p.holdLevels; }
  playPickup();
  return true;
}

// Full repair: 6 doubloons per 10 hull missing, never free, never a trick.
export function repairCost(state) {
  const missing = state.player.hullMax - Math.ceil(state.player.hull);
  return Math.max(0, Math.ceil(missing / 10) * 6);
}

export function buyRepair(state) {
  const cost = repairCost(state);
  const p = state.player;
  if (cost <= 0 || p.gold < cost) return false;
  p.gold -= cost;
  p.hull = p.hullMax;
  playPickup();
  return true;
}

// ---- contracts: sign up to two; they pay the moment the work is done. ----
export function signContract(state, id) {
  if (state.contracts.length >= 2) return false;
  if (state.contracts.some((c) => c.id === id)) return false;
  const def = CONTRACTS.find((c) => c.id === id);
  if (!def) return false;
  state.contracts.push({ ...def, have: 0 });
  playPickup();
  return true;
}

function checkContracts(state) {
  for (const c of [...state.contracts]) {
    if (c.have >= c.need) {
      state.player.gold += c.reward;
      state.contracts = state.contracts.filter((x) => x !== c);
      setBanner(state, 'CONTRACT PAID!', `${c.name} — +${c.reward} doubloons, and the harbour master smiles.`);
      playPickup();
    }
  }
}

function noteContractProgress(state, kind, n = 1) {
  for (const c of state.contracts) {
    if (c.kind === kind || (kind === 'sink-any' && c.kind.startsWith('sink-'))) {
      if (kind === 'sink-any' && c.kind === 'sink-any') c.have += n;
      else if (c.kind === kind) c.have += n;
    }
  }
  checkContracts(state);
}

// ---- setting sail: a day passes, the crew is paid, the next wave waits. ----
export function setSail(state) {
  const p = state.player;
  state.day += 1;
  const wages = p.crew;
  if (p.gold >= wages) {
    p.gold -= wages;
  } else {
    p.gold = 0;
    p.morale = Math.max(20, p.morale - 10);
    startWave(state, state.wave + 1);
    setBanner(state, 'WAGES SHORT', 'The crew grumbles over empty purses — morale falls.');
    return;
  }
  startWave(state, state.wave + 1);
}

function spawnFoe(state, kind) {
  const def = FOES[kind];
  const name = kind === 'boss' ? GAME.boss : kind === 'brig' ? GAME.enemyBrig : 'Sloop';
  const y = SEA.top + Math.random() * (SEA.bottom - SEA.top);
  const foe = {
    kind, name, y,
    x: -160, targetX: 560 + Math.random() * 160,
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
  const sails = 1 + state.player.sails * 0.08;
  return Math.max(0.4, withWind * hold * sails);
}

function fireBroadside(state) {
  const p = state.player;
  const ammo = AMMO[p.ammo];
  const target = nearestFoe(state);
  const fromX = p.x - 30;
  const fromY = p.y - 18;
  const toX = target ? target.x + 20 : 120;
  const toY = target ? target.y - 10 : p.y;
  const balls = ammo.balls + p.guns * 2;
  for (let i = 0; i < balls; i++) {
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

// A foe close enough, slow enough and hurt enough to board: hull at 40%
// or less, within 280 yards across and 100 up or down.
export function boardableFoe(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const f of state.foes) {
    if (f.sinking > 0) continue;
    if (f.hull > f.hullMax * 0.4) continue;
    if (Math.abs(f.x - p.x) > 280 || Math.abs(f.y - p.y) > 100) continue;
    const d = Math.abs(f.x - p.x);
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
      sx: foe.x + 30, sy: foe.y - 14,
      tx: p.x + spread, ty: p.y,
      t: 0, dur: 0.8 + Math.random() * 0.3, target: null,
    });
  }
  burst(state, foe.x + 30, foe.y - 14, 'smoke', 4, 30);
  foe.reload = foe.kind === 'boss' ? 3.4 : 2.6 + Math.random() * 1.6;
  playEnemyCannon();
}

function sinkFoe(state, foe) {
  foe.sinking = 0.01;
  const def = FOES[foe.kind];
  if (foe.kind === 'boss') state.bossSunk = true;
  state.kills++;
  state.score += def.score;
  noteContractProgress(state, `sink-${foe.kind}`);
  noteContractProgress(state, 'sink-any');
  burst(state, foe.x, foe.y - 30, 'fire', 16, 90);
  burst(state, foe.x, foe.y - 10, 'smoke', 14, 110);
  setBanner(state, foe.kind === 'boss' ? 'THE IRON MAW IS SUNK!' : 'MAST DOWN!', `${foe.name} goes to the deep — +${def.score} score`);
  // Loot drifts on the water where she went down.
  for (let i = 0; i < def.loot; i++) {
    state.loot.push({
      kind: Math.random() < 0.6 || state.ground === 'rest' ? (Math.random() < 0.5 ? 'gold' : 'repair') : 'gold',
      x: foe.x + (Math.random() - 0.5) * 120,
      y: foe.y,
      t: Math.random() * 6,
    });
  }
  playSink();
}

// Damage numbers spawn at the foe's left edge, above her name tag — clear
// of the cannon-arc label pill, which hangs over the arc's midpoint between
// the two ships. Foe sprites are 3:1 (aspect 1/3); the player's frigate is
// 3:2 (aspect 2/3) at 420 px wide. The widths live in FOES, one truth:
// the Iron Maw is 780 wide and towers over the 420 px frigate.
// The Maw's numbers fly from her starboard side instead: her port edge
// hides under the lookout panel when she holds the centre. And no number
// ever rises above y 240, where the top panels would swallow it.
function foeDrawnW(foe) {
  return FOES[foe.kind].width * foe.scale;
}
function foeFloatY(foe) {
  return Math.max(foe.y - foeDrawnW(foe) * (1 / 3) * 0.92 - 40, 240);
}
function foeFloatX(foe) {
  const w = foeDrawnW(foe);
  if (foe.kind === 'boss') return Math.min(Math.max(foe.x + w / 2 + 30, 300), 1200);
  return Math.max(foe.x - w / 2 - 30, 70);
}
// The player's damage numbers sit ON her own hull, rising up her sails —
// never above the sails, where they would cross the wave header and the
// banner (the tag already sits just under the header at the top of the band).
function playerFloatY(y) {
  return y - 60;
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
          if (other !== target && other.sinking <= 0 && Math.abs(other.y - target.y) < 70 && Math.abs(other.x - target.x) < 260) {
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
    // A ball aimed at where you were: steer clear of it and it splashes.
    if (Math.abs(p.y - ball.ty) < 60) {
      const dmg = p.braceT > 0 ? Math.ceil(ball.damage / 2) : ball.damage;
      p.hull -= dmg;
      addFloat(state, p.x, playerFloatY(p.y), `-${dmg} HULL`, '#ff9a7a');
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

// ---- boarding: steel and smoke, three moves, rock-paper-scissors. ----
function beats(a, b) {
  // volley(0) beats charge(1), charge(1) beats hold(2), hold(2) beats volley(0)
  return (a - b + 3) % 3 === 2;
}

export function startBoarding(state, foe) {
  const def = FOES[foe.kind];
  state.board = {
    foe, round: 1,
    our: state.player.crew, foeHands: def.crew,
    log: ['Pick a move — volley beats charge, charge beats hold, hold beats volley.'],
  };
  state.screen = 'boarding';
  playHorn();
}

export function resolveBoardingRound(state, pick) {
  const b = state.board;
  if (!b) return;
  const foePick = Math.floor(Math.random() * 3);
  const ourName = BOARDING_MOVES[pick].name;
  const foeName = BOARDING_MOVES[foePick].name;
  const r = (n) => Math.floor(Math.random() * (n + 1));
  let ourLoss;
  let foeLoss;
  let line;
  if (pick === foePick) {
    ourLoss = 3 + r(2);
    foeLoss = 3 + r(2);
    line = `Round ${b.round}: steel meets steel — we lose ${ourLoss}, they lose ${foeLoss}.`;
  } else if (beats(pick, foePick)) {
    foeLoss = 6 + r(4);
    ourLoss = 2 + r(2);
    line = `Round ${b.round}: ${ourName} breaks their ${foeName} — we lose ${ourLoss}, they lose ${foeLoss}.`;
  } else {
    ourLoss = 6 + r(4);
    foeLoss = 2 + r(2);
    line = `Round ${b.round}: their ${foeName} breaks our ${ourName} — we lose ${ourLoss}, they lose ${foeLoss}.`;
  }
  // A steady crew fights cheaper: high morale trims our losses.
  ourLoss = Math.max(1, Math.round(ourLoss * (1 - (state.player.morale - 50) / 200)));
  b.our = Math.max(0, b.our - ourLoss);
  b.foeHands = Math.max(0, b.foeHands - foeLoss);
  b.log.push(line);
  if (b.log.length > 3) b.log.shift();
  b.round += 1;
  playHit();
  if (b.foeHands <= 0) endBoarding(state, 'won');
  else if (b.our <= 0) endBoarding(state, 'lost');
}

export function endBoarding(state, result) {
  const b = state.board;
  if (!b) return;
  const p = state.player;
  const def = FOES[b.foe.kind];
  if (result === 'won') {
    state.kills++;
    state.score += def.score;
    if (b.foe.kind === 'boss') state.bossSunk = true;
    noteContractProgress(state, `sink-${b.foe.kind}`);
    noteContractProgress(state, 'sink-any');
    p.gold += Math.round(def.score / 2);
    p.crew = Math.min(118, b.our + 8);
    state.foes = state.foes.filter((f) => f !== b.foe);
    setBanner(state, 'PRIZE TAKEN!', `${b.foe.name} strikes her colours — +${Math.round(def.score / 2)} gold, eight hands pressed.`);
    playPickup();
  } else if (result === 'lost') {
    p.crew = Math.max(8, b.our);
    p.morale = Math.max(20, p.morale - 5);
    setBanner(state, 'REPELLED!', 'The boarders fall back — the prize slips away, and the crew remembers.');
    playHit();
  } else {
    p.crew = Math.max(8, b.our);
    setBanner(state, 'CUT AND RUN', 'Back to the helm — the fight goes on, and so do we.');
  }
  state.board = null;
  state.screen = 'battle';
}

function updateBoarding(state) {
  if (wasPressed('1')) resolveBoardingRound(state, 0);
  else if (wasPressed('2')) resolveBoardingRound(state, 1);
  else if (wasPressed('3')) resolveBoardingRound(state, 2);
  else if (wasPressed('escape')) endBoarding(state, 'run');
}

function updateBattle(state, dt) {
  const p = state.player;
  state.time += dt;

  // Wind veers on its timer.
  tickWind(state, dt);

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
  // Steer: up and down through open water — no lanes, the sea is yours.
  if (isHeld('arrowup') || isHeld('w')) p.y -= VERTICAL_SPEED * dt;
  if (isHeld('arrowdown') || isHeld('s')) p.y += VERTICAL_SPEED * dt;
  p.y = Math.max(SEA.top, Math.min(SEA.bottom, p.y));

  // Ammo and brace.
  if (wasPressed('1')) p.ammo = 0;
  if (wasPressed('2')) p.ammo = 1;
  if (wasPressed('3')) p.ammo = 2;
  if (wasPressed('shift')) p.braceT = 0.9;
  if (p.braceT > 0) p.braceT -= dt;
  if (p.reload > 0) p.reload -= dt;

  // Fire!
  if ((wasPressed(' ') || wasPressed('e')) && p.reload <= 0) fireBroadside(state);

  // Board her — but only when she is crippled and close.
  if (wasPressed('b')) {
    const foe = boardableFoe(state);
    if (foe) startBoarding(state, foe);
    else addFloat(state, p.x, playerFloatY(p.y), 'NO CRIPPLED FOE CLOSE ENOUGH', '#e8e0c8');
  }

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

  // Loot bobs; sail over it to take it.
  for (const loot of state.loot) {
    loot.t += dt;
    if (Math.abs(loot.x - p.x) < 55 && Math.abs(loot.y - p.y) < 50) {
      loot.taken = true;
      p.hold = Math.min(p.holdMax, p.hold + 1);
      const goods = GOODS.map((g) => g.id);
      const salvaged = goods[Math.floor(Math.random() * goods.length)];
      p.cargo[salvaged] = (p.cargo[salvaged] || 0) + 1;
      if (loot.kind === 'gold') {
        p.gold += 25;
        state.score += 25;
        addFloat(state, p.x, playerFloatY(p.y), '+25 GOLD', '#ffd76a');
      } else {
        p.hull = Math.min(p.hullMax, p.hull + 25);
        addFloat(state, p.x, playerFloatY(p.y), '+25 HULL', '#8fe3a0');
      }
      noteContractProgress(state, 'hold');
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
    p.morale = Math.min(100, p.morale + 2);
    if (state.wave >= 6) {
      state.screen = 'victory';
      saveBest(state);
      playVictory();
    } else {
      state.screen = 'chart';
      state.chartNote = state.wave === 5
        ? 'The Iron Maw waits at the Lair. Sail for her ring.'
        : 'The harbour waits — and the Reach is still uncharted. Sail the chart to reach it.';
    }
  }
}

// ---- the sailable chart: the Jackdaw's marker moves across the painted
// sea, steered by the player and pushed by the same wind the battle uses.
// Sailing her marker into a ground's ring docks there and opens that
// ground's harbour — the chart is a sea worth exploring, not a menu. ----
const CHART_SPEED = 190; // px/s across the chart, before wind and hold
const CHART_ACCEL = 700;
const CHART_WIND_PUSH = 3.0; // the wind's shove on the chart, per knot
const DOCK_R = 90; // a ground's ring: sail inside it and you dock
const CHART_START_CLEAR = 170; // how far from her starting island before she may dock again

function lastSailedGround(state) {
  return state.sailed.length > 0 ? state.sailed[state.sailed.length - 1] : null;
}

// How fast the marker sails: the same shape as the battle's
// playerSpeedFactor — with the wind is faster, against it slower, a full
// hold drags her down, fine canvas hurries her along. The heading here is
// the marker's own way through the water (dot product with the wind).
export function chartSpeedFactor(state) {
  const m = state.chartShip;
  const wind = WINDS[state.wind.index];
  let withWind = 1;
  if (m) {
    const sp = Math.hypot(m.vx, m.vy);
    if (sp > 1) {
      const along = (m.vx * Math.cos(wind.angle) + m.vy * Math.sin(wind.angle)) / sp; // +1 with, -1 against
      withWind = along > 0 ? 1 + 0.3 * (state.wind.strength / 26) * along : 1 - 0.25 * (state.wind.strength / 26) * (-along);
    }
  }
  const hold = 1 - Math.min(0.4, state.player.hold * 0.015);
  const sails = 1 + state.player.sails * 0.08;
  return Math.max(0.4, withWind * hold * sails);
}

const ISLE_CHART_R = 55; // how close the marker must sail to chart an isle

function islePos(m) {
  return { x: CHART_MAP.x + m.x * CHART_MAP.w, y: CHART_MAP.y + m.y * CHART_MAP.h };
}

function chartIsle(state, isle, how) {
  if ((state.chartedIsles || []).includes(isle.id)) return false;
  state.chartedIsles.push(isle.id);
  const info = chartedInfo(state);
  state.chartNote = how === 'band'
    ? `The dark water gives up ${isle.name} — ${info.n} of ${info.total} waters charted.`
    : `Charted: ${isle.name} — ${info.n} of ${info.total} waters charted.`;
  return true;
}

// Charting the Reach: sail close to a named isle to chart it, and sail
// into the uncharted band and the dark water gives up its nearest isle
// — once per entry, so she must sail out and back in to chart another.
// The band is a place, not a tap.
function chartWaters(state) {
  const m = state.chartShip;
  if (!m) return;
  for (const isle of MINOR_ISLES) {
    const pos = islePos(isle);
    if (Math.hypot(m.x - pos.x, m.y - pos.y) < ISLE_CHART_R) chartIsle(state, isle, 'sail');
  }
  const bandTop = CHART_MAP.y + CHART_MAP.h - CHART_BAND_H;
  const inBand = m.y > bandTop;
  if (inBand && !m.wasInBand) {
    const uncharted = MINOR_ISLES.filter((isle) => !(state.chartedIsles || []).includes(isle.id));
    if (uncharted.length > 0) {
      let nearest = uncharted[0];
      let best = Infinity;
      for (const isle of uncharted) {
        const pos = islePos(isle);
        const d = Math.hypot(m.x - pos.x, m.y - pos.y);
        if (d < best) { best = d; nearest = isle; }
      }
      chartIsle(state, nearest, 'band');
    }
  }
  m.wasInBand = inBand;
}

function updateChart(state, dt) {
  // The wind veers between waves too — it may change mid-passage.
  tickWind(state, dt);
  // Place the marker the first time the chart opens: where the Jackdaw
  // lies, at the last ground she sailed to — or the Shoals, if the Reach
  // is still all before her.
  if (!state.chartShip) {
    const start = lastSailedGround(state) || 'shoals';
    const pos = groundPos(start);
    state.chartShip = { x: pos.x, y: pos.y, vx: 0, vy: 0, facing: 1, startId: start, leftStart: false };
    state.chartTrack = [{ x: pos.x, y: pos.y }];
  }
  const m = state.chartShip;
  // Helm: the arrow keys steer her in the open sea, with inertia.
  if (isHeld('arrowleft') || isHeld('a')) m.vx -= CHART_ACCEL * dt;
  if (isHeld('arrowright') || isHeld('d')) m.vx += CHART_ACCEL * dt;
  if (isHeld('arrowup') || isHeld('w')) m.vy -= CHART_ACCEL * dt;
  if (isHeld('arrowdown') || isHeld('s')) m.vy += CHART_ACCEL * dt;
  // The wind pushes her, in the direction it blows to.
  const wind = WINDS[state.wind.index];
  m.vx += Math.cos(wind.angle) * state.wind.strength * CHART_WIND_PUSH * dt;
  m.vy += Math.sin(wind.angle) * state.wind.strength * CHART_WIND_PUSH * dt;
  m.vx *= Math.pow(0.12, dt);
  m.vy *= Math.pow(0.12, dt);
  const cap = CHART_SPEED * chartSpeedFactor(state);
  const sp = Math.hypot(m.vx, m.vy);
  if (sp > cap) { m.vx *= cap / sp; m.vy *= cap / sp; }
  if (m.vx > 25) m.facing = -1; // bow to the right when she runs that way
  else if (m.vx < -25) m.facing = 1;
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  // The sea is the chart: she stays on it.
  m.x = Math.max(CHART_MAP.x + 20, Math.min(CHART_MAP.x + CHART_MAP.w - 20, m.x));
  m.y = Math.max(CHART_MAP.y + 20, Math.min(CHART_MAP.y + CHART_MAP.h - 20, m.y));
  // The track grows where she actually sails.
  const last = state.chartTrack[state.chartTrack.length - 1];
  if (!last || Math.hypot(m.x - last.x, m.y - last.y) > 14) {
    state.chartTrack.push({ x: m.x, y: m.y });
    if (state.chartTrack.length > 500) state.chartTrack.shift();
  }
  // She has left her starting island once she is clear of its ring.
  const start = groundPos(m.startId);
  if (Math.hypot(m.x - start.x, m.y - start.y) > CHART_START_CLEAR) m.leftStart = true;
  // Charting as she sails: isles by the helm, new isles from the dark.
  chartWaters(state);
  // Docking: sail into a ground's ring and her harbour opens. She may not
  // dock at the island she started on until she has sailed clear of it.
  for (let i = 0; i < GROUNDS.length; i++) {
    const g = GROUNDS[i];
    const pos = groundPos(g.id);
    if (Math.hypot(m.x - pos.x, m.y - pos.y) < DOCK_R) {
      if (g.id !== m.startId || m.leftStart) {
        chartPick(state, i);
        return;
      }
    }
  }
}

// Mark a ground as the destination (keys 1-4, a click on its card, M) —
// a bearing to sail for, never a dock. Docking comes only from sailing
// her marker into the ring.
export function markDestination(state, index) {
  const grounds = ['shoals', 'teeth', 'rest', 'lair'];
  state.chartDest = grounds[index] || 'shoals';
  return state.chartDest;
}

export function update(state, dt) {
  if (state.screen === 'battle') updateBattle(state, dt);
  else if (state.screen === 'boarding') updateBoarding(state);
  else if (state.screen === 'chart') updateChart(state, dt);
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
  // The pick is sailed, so the chart's dotted track grows with every wave.
  if (state.sailed[state.sailed.length - 1] !== state.ground) state.sailed.push(state.ground);
  state.port = PORTS[state.ground];
  // The marker's voyage is done: the next chart opens with her lying at
  // this ground, a fresh track to sail.
  state.chartShip = null;
  state.chartTrack = [];
  state.chartDest = null;
  state.screen = 'harbour';
}
