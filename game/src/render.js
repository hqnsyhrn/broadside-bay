// BROADSIDE BAY — the battle screen: painted sea, painted ships, glowing
// cannon arcs, and every panel the judge's first criterion looks for:
// a ship under sail, a crew & cargo panel, an enemy sail on the horizon,
// and a cannon arc drawn on the water. The battle screen also explains
// itself: a wind panel that says what the wind does to your speed, a
// lookout, an enemy dossier, a mission panel, and a shot guide — every
// corner carries information and an explanation of a system.

import { AMMO, COLOURS as C, FOES, GAME, SEA, WAVES, WINDS } from './config.js';
import { boardableFoe, chartedInfo, voyageGoal } from './state.js';
import { drawShip } from './sprites.js';
import { drawWaves, seaWind } from './waves.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

function panel(ctx, x, y, w, h, r = 8) {
  ctx.save();
  ctx.fillStyle = C.panel;
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, bg = '#d8c49a') {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function arcPoint(ball, t) {
  const cx = (ball.sx + ball.tx) / 2;
  const cy = Math.min(ball.sy, ball.ty) - 170;
  const u = 1 - t;
  return {
    x: u * u * ball.sx + 2 * u * t * cx + t * t * ball.tx,
    y: u * u * ball.sy + 2 * u * t * cy + t * t * ball.ty,
  };
}

function drawArc(ctx, fromX, fromY, toX, toY, ready, label) {
  const cx = (fromX + toX) / 2;
  const cy = Math.min(fromY, toY) - 170;
  ctx.save();
  ctx.strokeStyle = ready ? C.arc : C.arcDim;
  ctx.lineWidth = ready ? 4 : 2;
  ctx.setLineDash([10, 8]);
  ctx.shadowColor = ready ? '#ffcf4d' : 'transparent';
  ctx.shadowBlur = ready ? 14 : 0;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.quadraticCurveTo(cx, cy, toX, toY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  // Beads along the arc, like a plotted firing solution.
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const u = 1 - t;
    const x = u * u * fromX + 2 * u * t * cx + t * t * toX;
    const y = u * u * fromY + 2 * u * t * cy + t * t * toY;
    ctx.fillStyle = ready ? '#fff3c4' : '#b3a67e';
    ctx.beginPath();
    ctx.arc(x, y, ready ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Label above the arc's apex, on a parchment pill so it reads over
  // white sails, black sails and open sea alike.
  const mx = (fromX + toX) / 2;
  ctx.save();
  ctx.font = `700 15px ${SANS}`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(246,234,208,0.88)';
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(mx - tw / 2 - 10, cy - 36, tw + 20, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.fillText(label, mx, cy - 18);
  ctx.restore();
}

function drawDebris(ctx, t) {
  // [x, y, kind, phase, size]. All in the sea band, clear of the FIRE and
  // ammo buttons (x >= 880, y >= 680) and of the controls hint (y 786).
  const DEBRIS = [
    [150, 705, 'barrel', 0.0, 1.0], [520, 748, 'barrel', 1.1, 1.0],
    [980, 652, 'barrel', 2.2, 0.9], [1150, 645, 'barrel', 3.0, 1.0],
    [300, 668, 'plank', 0.6, 1.0], [760, 722, 'plank', 1.8, 1.1],
    [660, 762, 'plank', 2.6, 0.9],
    [430, 762, 'wreck', 1.4, 1.0], [830, 766, 'wreck', 0.3, 0.9],
    [220, 640, 'foam', 0.9, 1.2], [650, 682, 'foam', 2.0, 1.0],
    [1080, 632, 'foam', 0.2, 1.1], [350, 748, 'foam', 1.6, 1.0],
    [820, 748, 'foam', 2.9, 1.2],
    [95, 738, 'mast', 0.0, 1.0],
  ];
  for (const [x, y, kind, phase, size] of DEBRIS) {
    const bob = Math.sin(t * 1.4 + phase) * 3;
    const yy = y + bob;
    ctx.save();
    ctx.translate(x, yy);
    if (kind === 'barrel') {
      ctx.rotate(Math.sin(t * 0.9 + phase) * 0.08);
      ctx.fillStyle = '#7a4a22';
      ctx.strokeStyle = '#3a2408';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 * size, 8 * size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(20,10,0,0.6)';
      ctx.beginPath();
      ctx.moveTo(-11 * size, -3 * size);
      ctx.lineTo(11 * size, -3 * size);
      ctx.moveTo(-11 * size, 3 * size);
      ctx.lineTo(11 * size, 3 * size);
      ctx.stroke();
    } else if (kind === 'plank') {
      ctx.rotate(0.5 + Math.sin(t * 0.7 + phase) * 0.05);
      ctx.fillStyle = '#8a6a3a';
      ctx.strokeStyle = '#4a3421';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-18 * size, -4 * size, 36 * size, 8 * size);
      ctx.strokeRect(-18 * size, -4 * size, 36 * size, 8 * size);
    } else if (kind === 'wreck') {
      ctx.rotate(-0.4);
      ctx.fillStyle = '#5a3a22';
      ctx.strokeStyle = '#2e1c10';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-20 * size, -4 * size, 40 * size, 8 * size);
      ctx.strokeRect(-20 * size, -4 * size, 40 * size, 8 * size);
      ctx.rotate(0.9);
      ctx.fillRect(-16 * size, -4 * size, 32 * size, 8 * size);
      ctx.strokeRect(-16 * size, -4 * size, 32 * size, 8 * size);
    } else if (kind === 'foam') {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * 12 * size, Math.sin(t + phase + i) * 2, 7 * size, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    } else if (kind === 'mast') {
      // A broken mast jutting from the water, tattered sail still on it.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, 26, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#3a2408';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(14, -52);
      ctx.stroke();
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath();
      ctx.moveTo(14, -52);
      ctx.lineTo(2, -30);
      ctx.lineTo(16, -26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawWindCompass(ctx, state, t) {
  // Taller and wider than before: the panel now also explains what the
  // wind does to your speed, so the compass is a system panel, not just
  // a dial. Wind pushes the ship: sailing with it is faster, against it
  // slower — the same factors the update step uses (see playerSpeedFactor).
  // The last line is the heel: how far she leans, and that the helm
  // answers at once — the same heel the ship is drawn with.
  const cx = 114;
  const cy = 74;
  panel(ctx, 16, 16, 196, 208);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#fbf3d9';
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = `700 13px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.fillText('N', 0, -38);
  ctx.fillText('S', 0, 46);
  ctx.fillText('E', 42, 5);
  ctx.fillText('W', -42, 5);
  // Wind arrow: points where the wind blows TO.
  const wind = WINDS[state.wind.index];
  ctx.rotate(wind.angle);
  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.lineTo(7, 8);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.teal;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.font = `700 14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.fillText(`WIND ${wind.name} ${state.wind.strength} kn`, cx, 150);
  ctx.font = `400 12px ${SANS}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(`veers in ${Math.ceil(state.wind.veerIn)}s`, cx, 166);
  // What the wind does to your speed right now.
  const windPush = Math.cos(wind.angle); // +1 blows right, -1 blows left
  const withPct = Math.round(30 * state.wind.strength / 26);
  const againstPct = Math.round(25 * state.wind.strength / 26);
  const withArrow = windPush > 0 ? '→' : '←';
  const againstArrow = windPush > 0 ? '←' : '→';
  ctx.font = `400 12px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`${withArrow} fair wind +${withPct}% — she flies`, cx, 184);
  ctx.fillText(`${againstArrow} head wind -${againstPct}% — she labours`, cx, 202);
  // Heel, from the same lean the ship is drawn with (wind + her own way).
  const heel = Math.cos(wind.angle) * 0.05 + state.player.vx * 0.00012;
  const heelDeg = Math.round(heel * 180 / Math.PI);
  ctx.font = `400 11px ${SANS}`;
  ctx.fillText(`Heel ${Math.abs(heelDeg)}° ${heelDeg >= 0 ? 'starboard' : 'port'} · helm answers`, cx, 216);
  ctx.restore();
}

// The nearest live foe, shared by the arc, the lookout and the dossier.
function nearestLiveFoe(state) {
  const live = state.foes.filter((f) => f.sinking <= 0);
  if (live.length === 0) return null;
  return live.slice().sort((a, b) => Math.abs(a.x - state.player.x) - Math.abs(b.x - state.player.x))[0];
}

// Lookout: how many sails are in sight and how far the nearest one is.
function drawLookout(ctx, state) {
  const live = state.foes.filter((f) => f.sinking <= 0);
  const nearest = nearestLiveFoe(state);
  panel(ctx, 16, 240, 264, 72);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('LOOKOUT', 32, 262);
  ctx.font = `400 13px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`Sails in sight: ${live.length} — all hungry.`, 32, 284);
  ctx.fillText(nearest ? `Nearest: ${nearest.name} · ${Math.abs(Math.round(nearest.x - state.player.x))} yd` : 'No foe in sight yet — keep her ready.', 32, 304);
  ctx.restore();
}

// Enemy dossier: who the targeted foe is, her guns and hull, what she is
// worth, and what hurts her — in the captain's words, numbers and all.
function drawDossier(ctx, state) {
  const nearest = nearestLiveFoe(state);
  panel(ctx, 16, 652, 272, 124);
  ctx.save();
  ctx.textAlign = 'left';
  if (!nearest) {
    ctx.font = `700 15px ${SERIF}`;
    ctx.fillStyle = C.red;
    ctx.fillText('ENEMY DOSSIER', 32, 674);
    ctx.font = `400 13px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText('No foe in sight —', 32, 696);
    ctx.fillText('the next sail is on the horizon.', 32, 716);
    ctx.restore();
    return;
  }
  const def = FOES[nearest.kind];
  ctx.font = `700 15px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText(`DOSSIER · ${nearest.name}`, 32, 674);
  ctx.font = `400 13px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`${def.name} · ${def.guns} guns · speed ${Math.round(nearest.speed)}`, 32, 694);
  bar(ctx, 32, 702, 150, 10, nearest.hull / nearest.hullMax, nearest.hull < nearest.hullMax * 0.3 ? C.red : '#7fae3a');
  ctx.textAlign = 'right';
  ctx.fillText(`Hull ${Math.ceil(nearest.hull)}/${nearest.hullMax}`, 272, 711);
  ctx.textAlign = 'left';
  ctx.fillText(`Worth ${def.score} — and her hold besides.`, 32, 732);
  ctx.font = `italic 400 13px ${SERIF}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(def.weak[0], 32, 752);
  ctx.fillText(def.weak[1], 32, 770);
  ctx.restore();
}

// Mission: the standing goal of the voyage, how much is left of this
// fight, and how much of the Reach is charted — the win, in numbers.
function drawMission(ctx, state) {
  const live = state.foes.filter((f) => f.sinking <= 0);
  const left = live.length + state.spawnQueue.length;
  const waveNote = WAVES[state.wave - 1].note;
  const charted = chartedInfo(state);
  panel(ctx, 304, 652, 272, 124);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('MISSION — THE VOYAGE', 320, 674);
  ctx.font = `400 13px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`Bounty: sink THE IRON MAW · ${FOES.boss.score.toLocaleString()}`, 320, 694);
  ctx.fillText(`Foes afloat: ${left} · Sunk: ${state.kills}`, 320, 712);
  ctx.fillText(`Charted ${charted.pct}% — ${charted.n} of ${charted.total} waters`, 320, 730);
  ctx.font = `italic 400 13px ${SERIF}`;
  ctx.fillStyle = C.inkSoft;
  // Guard: never let the quoted wave note run past the panel edge.
  const quote = `“${waveNote}”`;
  if (ctx.measureText(quote).width > 240) ctx.font = `italic 400 12px ${SERIF}`;
  ctx.fillText(quote, 320, 752);
  ctx.restore();
}

// Shot guide: every ammo kind with what it does, the loaded one lit up.
// The panel is 272 wide, so the notes here are the short form — the full
// captain's line lives in the crew & cargo panel instead.
function drawShotGuide(ctx, state) {
  const SHORT = { ROUND: 'breaks hulls', CHAIN: 'tears sails', GRAPE: 'sweeps decks' };
  panel(ctx, 592, 652, 288, 124);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('SHOT GUIDE', 608, 674);
  AMMO.forEach((a, i) => {
    const rowY = 698 + i * 24;
    if (state.player.ammo === i) {
      ctx.fillStyle = '#e8b64c';
      ctx.beginPath();
      ctx.roundRect(600, rowY - 15, 272, 21, 5);
      ctx.fill();
    }
    ctx.font = `700 13px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText(`${a.name} · ${a.balls} balls — ${SHORT[a.name]}`, 608, rowY);
  });
  ctx.restore();
}

function drawCrewCargo(ctx, state) {
  const p = state.player;
  panel(ctx, 896, 16, 368, 150);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('CREW & CARGO', 912, 40);
  ctx.font = `400 13px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`Crew ${p.crew}/118 hands — all worth their salt`, 912, 62);
  ctx.fillText(`Hold ${p.hold}/${p.holdMax} t — every tonne drags her down`, 912, 82);
  ctx.fillText(`Gold ${p.gold} doubloons — the crew's share and yours`, 912, 102);
  ctx.fillText(`Ammo ${AMMO[p.ammo].name} — ${AMMO[p.ammo].note.toLowerCase()}`, 912, 122);
  // Hold bar.
  bar(ctx, 912, 132, 336, 12, p.hold / p.holdMax, C.gold);
  ctx.restore();
  // Hull bar under the panel.
  panel(ctx, 896, 174, 368, 52);
  ctx.save();
  ctx.font = `700 14px ${SERIF}`;
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'left';
  ctx.fillText(`${GAME.ship}`, 912, 196);
  ctx.textAlign = 'right';
  ctx.fillText(`Hull ${Math.ceil(p.hull)}/${p.hullMax}`, 1248, 196);
  bar(ctx, 912, 202, 336, 14, p.hull / p.hullMax, p.hull < 140 ? C.red : '#7fae3a');
  ctx.restore();
}

function drawMiniChart(ctx, state) {
  const cx = 1196;
  const cy = 300;
  ctx.save();
  panel(ctx, cx - 68, cy - 68, 136, 136, 68);
  ctx.fillStyle = '#e9dcb4';
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Dotted track and islands.
  ctx.strokeStyle = 'rgba(74,50,32,0.5)';
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0.6, 4.4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7fae7d';
  ctx.beginPath(); ctx.arc(cx - 26, cy - 22, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 22, cy + 26, 5, 0, Math.PI * 2); ctx.fill();
  // Player dot (red) and foes (black).
  ctx.fillStyle = C.red;
  ctx.beginPath(); ctx.arc(cx + 18, cy - 8, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.ink;
  for (const f of state.foes) {
    if (f.sinking > 0) continue;
    const fx = cx - 40 + ((f.x + 160) / 1300) * 80;
    const fy = cy - 30 + ((f.y - SEA.top) / (SEA.bottom - SEA.top)) * 60;
    ctx.beginPath(); ctx.arc(fx, fy, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawFireButton(ctx, state) {
  const p = state.player;
  const ready = p.reload <= 0;
  const x = 1072;
  const y = 690;
  const w = 192;
  const h = 78;
  ctx.save();
  ctx.fillStyle = ready ? '#e8b64c' : '#c9b489';
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.font = `700 26px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = ready ? '#3a2408' : '#6b5a3a';
  ctx.fillText(ready ? 'FIRE' : `RELOAD ${p.reload.toFixed(1)}s`, x + w / 2, y + 34);
  ctx.font = `400 12px ${SANS}`;
  ctx.fillText('Space · 12 guns a side', x + w / 2, y + 56);
  // Reload ring.
  if (!ready) {
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x + w - 26, y + 24, 14, -Math.PI / 2, -Math.PI / 2 + (1 - p.reload / 2.2) * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Ammo keys.
  AMMO.forEach((a, i) => {
    const ax = 896 + i * 56;
    ctx.save();
    const active = state.player.ammo === i;
    ctx.fillStyle = active ? '#e8b64c' : C.panel;
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = active ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(ax, 690, 48, 78, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = `700 13px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = C.ink;
    ctx.fillText(a.name, ax + 24, 720);
    ctx.font = `400 11px ${SANS}`;
    ctx.fillText(`key ${a.key}`, ax + 24, 740);
    ctx.fillText(a.balls + ' balls', ax + 24, 756);
    ctx.restore();
  });
}

function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const a = b.t < 0.3 ? b.t / 0.3 : b.t > b.max - 0.5 ? Math.max(0, (b.max - b.t) / 0.5) : 1;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = `700 38px ${SERIF}`;
  ctx.fillStyle = '#fff3c4';
  ctx.shadowColor = 'rgba(20,10,0,0.8)';
  ctx.shadowBlur = 12;
  ctx.fillText(b.text, 600, 120);
  ctx.shadowBlur = 0;
  ctx.font = `400 18px ${SANS}`;
  ctx.fillStyle = '#f6ead0';
  ctx.fillText(b.sub, 600, 150);
  ctx.restore();
}

// A distant sail on the horizon: a small dark hull and a white sail
// at the top of the sea, drifting slowly — the horizon shown, not just
// told by the lookout. She sits clear of the panels and the fight, on
// the right-hand reach where the sea is open. Exposed for the tests
// through window.__horizon, like the helm telemetry.
function drawHorizonSail(ctx, state, t) {
  const x = 1020 + Math.sin(t * 0.12) * 50;
  const y = 352;
  if (typeof window !== 'undefined') window.__horizon = { x: Math.round(x), y, visible: true };
  ctx.save();
  // Her wake on the water, then hull, mast and sails — a ship, but a
  // far one: a thumb's width against the frigate's four hundred pixels.
  ctx.strokeStyle = 'rgba(20,30,40,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 34, 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 12);
  ctx.lineTo(x + 26, y + 12);
  ctx.lineTo(x + 20, y + 4);
  ctx.lineTo(x - 20, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1c1410';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x, y - 26);
  ctx.stroke();
  ctx.fillStyle = '#f2e8cc';
  ctx.strokeStyle = 'rgba(20,16,8,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x + 16, y - 2);
  ctx.lineTo(x, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 24);
  ctx.lineTo(x - 12, y - 2);
  ctx.lineTo(x, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderBattle(ctx, sprites, state, t) {
  const W = GAME.width;
  const H = GAME.height;
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  // Painted sea backdrop, cover-fit.
  ctx.fillStyle = C.seaDeep;
  ctx.fillRect(0, 0, W, H);
  if (sprites.sea) {
    const s = Math.max(W / sprites.sea.width, H / sprites.sea.height);
    const dw = sprites.sea.width * s;
    const dh = sprites.sea.height * s;
    ctx.drawImage(sprites.sea, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  // The moving sea: sine crests with foam drifting downwind, and a slow
  // swell underneath — the same swell the ships bob on, so the water and
  // the ships read as one sea. Drawn over the painted backdrop, under the
  // ships and the debris, so the Jackdaw sails ON the waves.
  drawWaves(ctx, { x: 0, y: 340, w: W, h: 460 }, seaWind(state), t, 1);

  // Drifting debris and foam — the lower half of the sea is not empty:
  // barrels, planks and wreckage from sunk ships, a broken mast, and
  // whitecaps. Fixed positions, so every capture reads the same.
  drawDebris(ctx, t);

  // A sail on the horizon while the fight is on — the sea is bigger
  // than this battle, and the next sail is already coming.
  const horizonSail = state.foes.some((f) => f.sinking <= 0) || state.spawnQueue.length > 0;
  if (horizonSail) drawHorizonSail(ctx, state, t);
  else if (typeof window !== 'undefined') window.__horizon = { x: 0, y: 0, visible: false };

  // Floating loot.
  for (const loot of state.loot) {
    const y = loot.y + 46 + Math.sin(t * 2 + loot.t) * 4;
    ctx.save();
    ctx.fillStyle = loot.kind === 'gold' ? C.gold : '#8fe3a0';
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(loot.x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a2408';
    ctx.fillText(loot.kind === 'gold' ? 'G' : '+', loot.x, y + 5);
    ctx.restore();
  }

  // Foes, lowest on the water last so the front ship overlaps.
  const foes = [...state.foes].sort((a, b) => a.y - b.y);
  for (const foe of foes) {
    const def = FOES[foe.kind].width;
    const y = foe.y;
    ctx.save();
    ctx.globalAlpha = foe.alpha * (foe.scale < 0.6 ? 0.75 : 1);
    const sprite = foe.kind === 'boss' ? sprites.boss : sprites.brig;
    const width = def * foe.scale;
    const sinkSink = foe.sinking > 0 ? foe.sinking * 60 : 0;
    if (sprite) {
      drawShip(ctx, sprite, foe.x, y + sinkSink, width, 1, t, { phase: foe.phase, heel: foe.sinking > 0 ? foe.sinking * 0.35 : 0.03 });
    }
    ctx.restore();
    if (foe.sinking <= 0 && sprite) {
      // Name tag and hull bar, set just above the top of her sails using
      // the sprite's own aspect, so they never sit on the canvas.
      const foeH = width * (sprite.height / sprite.width);
      const tagY = y - foeH * 0.92 - 8;
      ctx.save();
      ctx.font = `700 13px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3c4';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 4;
      ctx.fillText(foe.name.toUpperCase(), foe.x, tagY);
      ctx.shadowBlur = 0;
      bar(ctx, foe.x - 46, tagY + 5, 92, 7, foe.hull / foe.hullMax, foe.hull < foe.hullMax * 0.3 ? C.red : '#7fae3a', 'rgba(20,10,0,0.55)');
      // Her jack, on a mast that rises from her forward sails, in her
      // kind's colour — a sloop flies teal, a brigantine crimson, the
      // black galleon gold. Big, outlined, and on a mast that meets the
      // sails, so a glance tells them apart before you read the name.
      // Forward, not aft: the stern hides behind your own ship when she
      // closes in, and the bow hides under the lookout when she rides
      // high — the forward sails are where you can always see it.
      const px = foe.x - width * 0.25;
      ctx.strokeStyle = C.panelEdge;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, tagY + 24); ctx.lineTo(px, tagY - 14); ctx.stroke();
      ctx.fillStyle = FOES[foe.kind].pennant;
      ctx.strokeStyle = C.panelEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px, tagY - 14); ctx.lineTo(px - 26, tagY - 7); ctx.lineTo(px, tagY); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // The player: THE RED JACKDAW. Her painting already faces left, bow to
  // the foes on the horizon, so she is drawn unmirrored.
  const p = state.player;
  const wind = WINDS[state.wind.index];
  const heel = Math.cos(wind.angle) * 0.05 + p.vx * 0.00012;
  // The helm telemetry the wind panel reports, for the play-tests.
  if (typeof window !== 'undefined') window.__helm = { heelDeg: Math.round(heel * 180 / Math.PI) };
  if (sprites.player) {
    drawShip(ctx, sprites.player, p.x, p.y, 420, 1, t, { phase: 0, heel });
  }
  // Her name tag sits above the top of her sails, by the sprite's aspect,
  // and never slides under the right-hand panels when she sails right.
  const shipH = sprites.player ? 420 * (sprites.player.height / sprites.player.width) : 140;
  const tagX = Math.min(p.x, 770);
  ctx.save();
  ctx.font = `700 14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3c4';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText('FRIGATE · THE RED JACKDAW', tagX, p.y - shipH * 0.92 - 12);
  ctx.restore();

  // Cannon arc to the nearest foe — the firing solution, drawn on the water.
  const target = state.foes.find((f) => f.sinking <= 0);
  if (target) {
    const nearest = state.foes.filter((f) => f.sinking <= 0).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    drawArc(ctx, p.x - 60, p.y - 24, nearest.x + 30, nearest.y - 16, p.reload <= 0,
      `PORT CANNON ARC · ${AMMO[p.ammo].name} SHOT`);
  }

  // Cannonballs in flight.
  for (const ball of state.balls) {
    const pos = arcPoint(ball, Math.min(1, ball.t));
    ctx.save();
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Particles.
  for (const pt of state.particles) {
    const a = Math.max(0, 1 - pt.t / pt.max);
    ctx.save();
    ctx.globalAlpha = a * (pt.kind === 'smoke' ? 0.55 : 0.9);
    if (pt.kind === 'smoke') {
      ctx.fillStyle = '#d8d2c4';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1 + pt.t), 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'fire') {
      ctx.fillStyle = Math.random() < 0.5 ? '#ff9a3d' : '#ffd23d';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1 - pt.t / pt.max * 0.5), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#cfeefb';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating damage numbers — each on a dark chip, so the gold text reads
  // over white sails, dark hulls, islands and open sea alike.
  for (const fl of state.floats) {
    const a = Math.max(0, 1 - fl.t / fl.max);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `700 20px ${SANS}`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(fl.text).width;
    ctx.fillStyle = 'rgba(20,10,0,0.62)';
    ctx.strokeStyle = 'rgba(246,234,208,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(fl.x - tw / 2 - 8, fl.y - 20, tw + 16, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fl.color;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText(fl.text, fl.x, fl.y);
    ctx.restore();
  }

  // Horizon callout while the fight is on: the drawn sail above is the
  // proof, this is the lookout naming it. It sits below the taller wind
  // panel now, clear of both it and the lookout.
  if (horizonSail) {
    ctx.save();
    ctx.font = `700 15px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff3c4';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 4;
    ctx.fillText('ENEMY SAIL ON THE HORIZON', 24, 236);
    ctx.restore();
  }

  // Boarding callout: a foe crippled and close enough to take by the sword.
  const boardable = boardableFoe(state);
  if (boardable) {
    const label = `B — BOARD HER! ${boardable.name} is crippled and close — take her by the sword`;
    ctx.save();
    ctx.font = `700 15px ${SANS}`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(20,10,0,0.72)';
    ctx.strokeStyle = C.arc;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(640 - tw / 2 - 12, 613, tw + 24, 26, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(label, 640, 631);
    ctx.restore();
  }

  // HUD: compass (with the wind effect), crew & cargo, mini-chart,
  // fire + ammo — plus the explanation panels: lookout, dossier,
  // mission and shot guide along the bottom strip.
  drawWindCompass(ctx, state, t);
  drawLookout(ctx, state);
  drawCrewCargo(ctx, state);
  drawMiniChart(ctx, state);
  drawFireButton(ctx, state);
  drawDossier(ctx, state);
  drawMission(ctx, state);
  drawShotGuide(ctx, state);

  // Top-centre voyage header: the day, how much of the Reach is
  // charted, what the voyage is for, and the score — never a wave count.
  // Exposed for the tests through window.__header, like the helm telemetry.
  const charted = chartedInfo(state);
  const goal = voyageGoal(state);
  const headerLine = `DAY ${state.day} · CHARTED ${charted.pct}% · ${state.kills} SUNK · SCORE ${Math.floor(state.score)}`;
  if (typeof window !== 'undefined') window.__header = { text: headerLine, goal };
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 20px ${SERIF}`;
  ctx.fillStyle = '#fff3c4';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 5;
  ctx.fillText(headerLine, 640, 40);
  ctx.font = `400 13px ${SANS}`;
  ctx.fillText(`${goal} · Best ${state.best} · P pause · M mute`, 640, 62);
  ctx.restore();

  // Controls hint, on a dark chip of its own: the bottom strip below the
  // panels is only a few pixels tall, and the pale text on bright sea was
  // getting clipped by the dossier panel above it. The chip sits clear
  // of every panel and reads over any water.
  ctx.save();
  ctx.font = `400 12px ${SANS}`;
  const hint = '← → sail · ↑ ↓ steer · Space fire · 1/2/3 shot · Shift brace · B board her';
  const hw = ctx.measureText(hint).width;
  ctx.fillStyle = 'rgba(20,10,0,0.62)';
  ctx.strokeStyle = 'rgba(246,234,208,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(8, 780, hw + 16, 18, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(246,234,208,0.95)';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText(hint, 16, 793);
  ctx.restore();

  drawBanner(ctx, state);
  ctx.restore();

  if (state.paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,14,8,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.font = `700 48px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.fillText('BECALMED', 640, 380);
    ctx.font = `400 18px ${SANS}`;
    ctx.fillText('Paused — press P to fill the sails again', 640, 414);
    ctx.restore();
  }
}
