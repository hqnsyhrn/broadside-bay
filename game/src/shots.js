// BROADSIDE BAY — deterministic states for the screenshots.
// Each shot is a real game state, built the same way the game builds them,
// frozen at a moment that shows the game at its best. The screenshots are
// real renders of these states, never edited.

import { CONTRACTS, FOES, PORTS } from './config.js';
import { freshState } from './state.js';

function baseBattle(wave, score, kills) {
  const s = freshState();
  s.screen = 'battle';
  s.wave = wave;
  s.score = score;
  s.kills = kills;
  s.best = 1840;
  s.time = 12;
  s.day = 11;
  // The voyage so far: two grounds docked at, two isles charted — the
  // header reads as a voyage in progress, not a fresh wave.
  s.sailed = ['shoals', 'teeth'];
  s.chartedIsles = ['gull-rock', 'salt-cay'];
  return s;
}

function foe(kind, name, x, y, hull, hullMax, scale = 1) {
  return {
    kind, name, y, x, targetX: x,
    hull, hullMax,
    reload: 2.0, speed: FOES[kind].speed, scale, slowT: 0, phase: 1.3,
    sinking: 0, alpha: 1,
  };
}

function shotCover() {
  const s = baseBattle(3, 1240, 5);
  s.player.x = 760;
  s.player.y = 470;
  s.player.hull = 402;
  s.player.gold = 340;
  s.player.hold = 12;
  s.player.cargo = { rum: 5, coffee: 3, silk: 2, iron: 2, timber: 0, tea: 0 };
  s.player.crew = 96;
  s.player.reload = 0;
  s.player.ammo = 0;
  s.wind = { index: 4, strength: 18, timer: 14, veerIn: 14 };
  // The fight in the middle: the Widow holds the centre, the Jackdaw
  // comes alongside her, the arc and the damage crossing the frame.
  s.foes = [
    foe('brig', 'THE PALE WIDOW', 520, 480, 95, 95),
    foe('sloop', 'Sloop', 280, 380, 42, 42, 0.38),
  ];
  // A broadside mid-flight toward the brigantine.
  for (let i = 0; i < 7; i++) {
    s.balls.push({
      fromPlayer: true, ammo: 'round', damage: 9,
      sx: 730, sy: 446, tx: 550 + i * 12, ty: 460 + (i % 3) * 12,
      t: 0.45 + i * 0.03, dur: 1.6, target: s.foes[0],
    });
  }
  s.particles.push(
    { kind: 'smoke', x: 720, y: 440, vx: -20, vy: -30, t: 0.2, max: 1.4, size: 22 },
    { kind: 'smoke', x: 700, y: 450, vx: -30, vy: -20, t: 0.4, max: 1.4, size: 18 },
    { kind: 'fire', x: 550, y: 440, vx: 0, vy: -20, t: 0.1, max: 0.8, size: 14 },
  );
  s.floats.push({ x: 325, y: 339, text: '-127 HULL', color: '#ffd76a', t: 0.3, max: 1.4 });
  s.loot = [
    { kind: 'gold', x: 580, y: 600, t: 1.2 },
    { kind: 'repair', x: 680, y: 600, t: 2.4 },
  ];
  s.banner = { text: 'BROADSIDE! 12 GUNS · 9 HITS', sub: 'The Pale Widow reels — her hull is open', t: 0.5, max: 3.2 };
  return s;
}

// The boarding action: the Pale Widow crippled, grappled, round 2 under way.
function shotBoarding() {
  const s = baseBattle(3, 1240, 5);
  s.player.x = 700;
  s.player.y = 478;
  s.player.hull = 402;
  s.player.gold = 340;
  s.player.hold = 12;
  s.player.crew = 96;
  s.player.reload = 0;
  s.player.ammo = 0;
  s.player.morale = 82;
  s.wind = { index: 4, strength: 18, timer: 14, veerIn: 14 };
  const foeShip = foe('brig', 'THE PALE WIDOW', 380, 478, 28, 95);
  s.foes = [foeShip];
  s.board = {
    foe: foeShip,
    round: 2,
    our: 84,
    foeHands: 22,
    log: [
      'Round 1: our Musket Volley breaks their Cutlass Charge — we lose 3, they lose 9.',
      'Round 2: pick a move — volley beats charge, charge beats hold, hold beats volley.',
    ],
  };
  s.screen = 'boarding';
  return s;
}

// The harbour: Pearl Jetty, market full, one contract signed, refits started.
function shotHarbour() {
  const s = freshState();
  s.screen = 'harbour';
  s.wave = 3;
  s.score = 1240;
  s.kills = 5;
  s.best = 1840;
  s.day = 12;
  s.ground = 'shoals';
  s.port = PORTS.shoals;
  s.player.gold = 340;
  s.player.hull = 402;
  s.player.hold = 12;
  s.player.cargo = { rum: 5, coffee: 3, silk: 2, iron: 2, timber: 0, tea: 0 };
  s.player.crew = 96;
  s.player.morale = 82;
  s.player.guns = 1;
  s.player.sails = 1;
  s.contracts = [{ ...CONTRACTS[0], have: 1 }];
  s.chartNote = 'The harbour waits — and the Reach is still uncharted. Sail the chart to reach it.';
  s.sailed = ['shoals', 'teeth'];
  s.chartedIsles = ['gull-rock', 'salt-cay'];
  s.wind = { index: 4, strength: 18, timer: 14, veerIn: 14 };
  return s;
}

// The chart between waves (used by the tests; one of the 4 screenshots).
// The Jackdaw is caught mid-passage: she has sailed Shoals → Teeth and
// is running for Gull's Rest, her dotted track behind her and the Rest
// marked as her destination. The marker proves the chart is sailed, not
// picked — she lies between the islands, in open water, under way.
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
  s.player.cargo = { rum: 5, coffee: 3, silk: 2, iron: 2, timber: 0, tea: 0 };
  s.sailed = ['shoals', 'teeth'];
  s.chartedIsles = ['gull-rock', 'salt-cay', 'heron-isle'];
  s.chartShip = { x: 390, y: 350, vx: -25, vy: 10, facing: 1, startId: 'teeth', leftStart: true };
  s.chartTrack = [
    { x: 230, y: 296 }, { x: 320, y: 280 }, { x: 420, y: 265 }, { x: 500, y: 260 },
    { x: 557, y: 262 }, { x: 530, y: 310 }, { x: 480, y: 340 }, { x: 430, y: 348 },
    { x: 390, y: 350 },
  ];
  s.chartDest = 'rest';
  s.chartNote = 'The harbour waits — and the Reach is still uncharted. Sail the chart to reach it.';
  s.wind = { index: 4, strength: 18, timer: 14, veerIn: 14 };
  return s;
}

function shotBoss() {
  const s = baseBattle(6, 3120, 11);
  s.day = 14;
  // Half the Reach charted by the final sail: three grounds, three isles.
  s.sailed = ['shoals', 'teeth', 'rest'];
  s.chartedIsles = ['gull-rock', 'salt-cay', 'turtle-rock'];
  s.player.x = 760;
  s.player.y = 455;
  s.player.hull = 310;
  s.player.gold = 980;
  s.player.hold = 22;
  s.player.cargo = { rum: 8, coffee: 5, silk: 4, iron: 3, timber: 2, tea: 0 };
  s.player.reload = 0;
  s.player.ammo = 2;
  s.wind = { index: 3, strength: 22, timer: 7, veerIn: 7 };
  // The Iron Maw, truly huge — 780 px across, holding the centre of the
  // frame, the Jackdaw coming alongside her for the final broadside.
  // Her damage number flies from her starboard side, clear of the
  // lookout and the arc label, as the game itself places it.
  s.foes = [
    foe('boss', 'THE IRON MAW', 520, 545, 218, 340),
    foe('sloop', 'Sloop', 330, 595, 42, 42, 0.8),
  ];
  for (let i = 0; i < 10; i++) {
    s.balls.push({
      fromPlayer: true, ammo: 'grape', damage: 5,
      sx: 730, sy: 431, tx: 550 + i * 12, ty: 520 + (i % 4) * 14,
      t: 0.4 + i * 0.02, dur: 1.6, target: s.foes[0],
    });
  }
  s.particles.push(
    { kind: 'smoke', x: 720, y: 425, vx: -20, vy: -30, t: 0.2, max: 1.4, size: 24 },
    { kind: 'fire', x: 560, y: 500, vx: 0, vy: -25, t: 0.1, max: 0.9, size: 18 },
    { kind: 'fire', x: 620, y: 520, vx: 0, vy: -20, t: 0.2, max: 0.9, size: 12 },
  );
  s.floats.push({ x: 940, y: 266, text: '-86 HULL', color: '#ffd76a', t: 0.3, max: 1.4 });
  s.banner = { text: 'MAST DOWN!', sub: 'The Iron Maw loses her topmast — she cannot run', t: 0.5, max: 3.2 };
  return s;
}

export function shotState(name) {
  if (name === 'cover') return shotCover();
  if (name === 'boarding') return shotBoarding();
  if (name === 'harbour') return shotHarbour();
  if (name === 'chart') return shotChart();
  if (name === 'boss') return shotBoss();
  return null;
}
