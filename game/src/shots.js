// BROADSIDE BAY — deterministic states for the screenshots.
// Each shot is a real game state, built the same way the game builds them,
// frozen at a moment that shows the game at its best. The screenshots are
// real renders of these states, never edited.

import { FOES } from './config.js';
import { freshState } from './state.js';

function baseBattle(wave, score, kills) {
  const s = freshState();
  s.screen = 'battle';
  s.wave = wave;
  s.score = score;
  s.kills = kills;
  s.best = 1840;
  s.time = 12;
  return s;
}

function foe(kind, name, x, lane, hull, hullMax, scale = 1) {
  return {
    kind, name, lane, x, targetX: x,
    hull, hullMax,
    reload: 2.0, speed: FOES[kind].speed, scale, slowT: 0, phase: 1.3,
    sinking: 0, alpha: 1,
  };
}

function shotCover() {
  const s = baseBattle(3, 1240, 5);
  s.player.x = 700;
  s.player.lane = 1;
  s.player.hull = 402;
  s.player.gold = 340;
  s.player.hold = 12;
  s.player.crew = 96;
  s.player.reload = 0;
  s.player.ammo = 0;
  s.wind = { index: 4, strength: 18, timer: 14, veerIn: 14 };
  s.foes = [
    foe('brig', 'THE PALE WIDOW', 380, 1, 95, 95),
    foe('sloop', 'Sloop', 60, 0, 42, 42, 0.38),
  ];
  // A broadside mid-flight toward the brigantine.
  for (let i = 0; i < 7; i++) {
    s.balls.push({
      fromPlayer: true, ammo: 'round', damage: 9,
      sx: 660, sy: 460, tx: 400 + i * 14, ty: 468 + (i % 3) * 14,
      t: 0.45 + i * 0.03, dur: 1.6, target: s.foes[0],
    });
  }
  s.particles.push(
    { kind: 'smoke', x: 650, y: 452, vx: -20, vy: -30, t: 0.2, max: 1.4, size: 22 },
    { kind: 'smoke', x: 630, y: 462, vx: -30, vy: -20, t: 0.4, max: 1.4, size: 18 },
    { kind: 'fire', x: 400, y: 440, vx: 0, vy: -20, t: 0.1, max: 0.8, size: 14 },
  );
  s.floats.push({ x: 380, y: 330, text: '-127 HULL', color: '#ffd76a', t: 0.3, max: 1.4 });
  s.loot = [
    { kind: 'gold', x: 560, lane: 2, t: 1.2 },
    { kind: 'repair', x: 640, lane: 2, t: 2.4 },
  ];
  s.banner = { text: 'BROADSIDE! 12 GUNS · 9 HITS', sub: 'The Pale Widow reels — her hull is open', t: 0.5, max: 3.2 };
  return s;
}

function shotBattle() {
  const s = baseBattle(2, 620, 2);
  s.player.x = 760;
  s.player.lane = 0;
  s.player.hull = 448;
  s.player.gold = 150;
  s.player.hold = 6;
  s.player.reload = 1.1;
  s.player.ammo = 1;
  s.wind = { index: 0, strength: 12, timer: 9, veerIn: 9 };
  s.foes = [
    foe('brig', 'THE PALE WIDOW', 430, 0, 70, 95),
    foe('sloop', 'Sloop', 300, 2, 30, 42),
  ];
  // The brigantine fires back; her balls arc toward the player's old lane.
  for (let i = 0; i < 3; i++) {
    s.balls.push({
      fromPlayer: false, ammo: 'round', damage: 5,
      sx: 460, sy: 350, tx: 740 + i * 20, ty: 368,
      t: 0.5 + i * 0.05, dur: 1.6, target: null, targetLane: 0,
    });
  }
  s.particles.push(
    { kind: 'splash', x: 700, y: 380, vx: 0, vy: -30, t: 0.2, max: 0.9, size: 10 },
    { kind: 'smoke', x: 460, y: 350, vx: 20, vy: -25, t: 0.3, max: 1.2, size: 16 },
  );
  s.floats.push({ x: 430, y: 320, text: '-31 HULL', color: '#ffd76a', t: 0.4, max: 1.4 });
  return s;
}

function shotChart() {
  const s = freshState();
  s.screen = 'chart';
  s.wave = 3;
  s.score = 1240;
  s.kills = 5;
  s.best = 1840;
  s.player.gold = 340;
  s.player.hull = 402;
  s.player.hold = 12;
  s.chartNote = 'Wave 3 cleared — pick the next hunting ground.';
  s.wind = { index: 4, strength: 18, timer: 14, veerIn: 14 };
  return s;
}

function shotBoss() {
  const s = baseBattle(6, 3120, 11);
  s.player.x = 700;
  s.player.lane = 1;
  s.player.hull = 310;
  s.player.gold = 980;
  s.player.hold = 22;
  s.player.reload = 0;
  s.player.ammo = 2;
  s.wind = { index: 3, strength: 22, timer: 7, veerIn: 7 };
  s.foes = [
    foe('boss', 'THE IRON MAW', 420, 1, 218, 340),
    foe('sloop', 'Sloop', 240, 2, 42, 42, 0.8),
  ];
  for (let i = 0; i < 10; i++) {
    s.balls.push({
      fromPlayer: true, ammo: 'grape', damage: 5,
      sx: 670, sy: 460, tx: 430 + i * 12, ty: 450 + (i % 4) * 18,
      t: 0.4 + i * 0.02, dur: 1.6, target: s.foes[0],
    });
  }
  s.particles.push(
    { kind: 'smoke', x: 660, y: 452, vx: -20, vy: -30, t: 0.2, max: 1.4, size: 24 },
    { kind: 'fire', x: 430, y: 430, vx: 0, vy: -25, t: 0.1, max: 0.9, size: 18 },
    { kind: 'fire', x: 470, y: 450, vx: 0, vy: -20, t: 0.2, max: 0.9, size: 12 },
  );
  s.floats.push({ x: 420, y: 350, text: '-86 HULL', color: '#ffd76a', t: 0.3, max: 1.4 });
  s.banner = { text: 'MAST DOWN!', sub: 'The Iron Maw loses her topmast — she cannot run', t: 0.5, max: 3.2 };
  return s;
}

export function shotState(name) {
  if (name === 'cover') return shotCover();
  if (name === 'battle') return shotBattle();
  if (name === 'chart') return shotChart();
  if (name === 'boss') return shotBoss();
  return null;
}
