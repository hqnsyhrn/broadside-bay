// BROADSIDE BAY — the chart screen between waves.
// A real painted chart of the Turquoise Reach: the four hunting grounds
// sit as islands on a painted sea, with a compass rose, wind arrows
// showing the wind that is blowing now, a dotted track of where the
// Jackdaw has sailed, and each ground's card carrying its port's prices
// — which good is cheap there, which is dear. Pick one (click, or keys
// 1-4) and the next wave sails to it, and the harbour of that ground waits.

import { CHART_MAP, COLOURS as C, GAME, GOODS, GROUNDS, PORTS, WINDS, groundPos } from './config.js';
import { chartSpeedFactor, pricesForPort } from './state.js';
import { drawShip } from './sprites.js';
import { drawWaves, seaWind } from './waves.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

// The charted sea: the painted sea fills this window, and the islands,
// the track, the wind arrows and the compass rose are drawn on it.
const MAP = CHART_MAP;
const CARD_W = 330;
const CARD_H = 140;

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

// Where each ground sits on the painted sea (GROUNDS carries the fractions).
function islandX(g) { return groundPos(g.id).x; }
function islandY(g) { return groundPos(g.id).y; }

function cardRect(g) {
  const x = Math.max(MAP.x, Math.min(MAP.x + MAP.w - CARD_W, islandX(g) - CARD_W / 2));
  const y = Math.min(islandY(g) + 36, MAP.y + MAP.h - CARD_H);
  return { x, y, w: CARD_W, h: CARD_H };
}

// The clickable ground: its island and its card, one box each — the boxes
// never overlap, so a click always picks exactly one ground.
export function chartGroundBoxes() {
  return GROUNDS.map((g, i) => {
    const c = cardRect(g);
    return { index: i, id: g.id, x: c.x, y: islandY(g) - 24, w: CARD_W, h: (c.y + CARD_H) - (islandY(g) - 24) };
  });
}

function wrap(ctx, text, maxW, maxLines = 2) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
      if (lines.length >= maxLines) break;
    } else line = test;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

// The cheapest and dearest good at a port, from the same prices the
// harbour market trades at — the chart never invents a price.
function priceNote(portName, officer) {
  const prices = pricesForPort(portName, officer);
  let cheap = prices[0];
  let dear = prices[0];
  for (const p of prices) {
    if (p.buy / p.base < cheap.buy / cheap.base) cheap = p;
    if (p.buy / p.base > dear.buy / dear.base) dear = p;
  }
  return { cheap: { name: cheap.name, buy: cheap.buy }, dear: { name: dear.name, buy: dear.buy } };
}

function priceLine(ctx, portName, officer) {
  const { cheap, dear } = priceNote(portName, officer);
  const full = `${portName} · ${cheap.name} cheap ${cheap.buy}/t · ${dear.name} dear ${dear.buy}/t`;
  ctx.font = `400 12px ${SANS}`;
  if (ctx.measureText(full).width > 300) return `${portName} · ${cheap.name} cheap ${cheap.buy}/t`;
  return full;
}

// Everything the chart shows, in data — the drawing below and the tests
// read the same numbers, so what you see is what is tested.
export function chartInfo(state) {
  const boxes = chartGroundBoxes();
  const grounds = GROUNDS.map((g, i) => {
    const port = PORTS[g.id];
    const { cheap, dear } = priceNote(port.name, state.player.officer);
    return { id: g.id, name: g.name, color: g.color, port: port.name, box: boxes[i], cheap, dear };
  });
  const track = (state.sailed || []).map((id) => {
    const g = GROUNDS.find((x) => x.id === id);
    return g ? { id, x: islandX(g), y: islandY(g) } : null;
  }).filter(Boolean);
  // The marker where she lies now, and the path she actually sailed to
  // get there — the track above is the grounds visited, this is the sea.
  const marker = state.chartShip
    ? { x: Math.round(state.chartShip.x), y: Math.round(state.chartShip.y) }
    : null;
  const path = (state.chartTrack || []).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
  const wind = WINDS[state.wind.index];
  return {
    grounds, track, marker, path,
    dest: state.chartDest || null,
    markerColor: C.gold,
    speedFactor: state.chartShip ? +chartSpeedFactor(state).toFixed(2) : null,
    wind: { name: wind.name, strength: state.wind.strength, veerIn: Math.ceil(state.wind.veerIn) },
  };
}

// How she stands to the wind, in the captain's words — the marker's own
// way through the water against the direction the wind blows to.
function pointOfSail(state) {
  const m = state.chartShip;
  if (!m) return 'Trim your sails and away.';
  const sp = Math.hypot(m.vx, m.vy);
  if (sp < 15) return 'Becalmed — trim your sails.';
  const wind = WINDS[state.wind.index];
  const along = (m.vx * Math.cos(wind.angle) + m.vy * Math.sin(wind.angle)) / sp;
  if (along > 0.5) return 'Running before it — she flies.';
  if (along < -0.5) return 'Dead in her teeth — she labours.';
  return 'On the quarter — she holds her course.';
}

// The eight-point compass word for a bearing, canvas y down: north is up.
function compassPoint(dx, dy) {
  const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const bearing = Math.atan2(dx, -dy);
  return names[((Math.round(bearing / (Math.PI / 4)) % 8) + 8) % 8];
}

// What the hold carries, for the footer: only the goods she holds.
function cargoLine(state) {
  const bits = GOODS.filter((g) => (state.player.cargo[g.id] || 0) > 0)
    .map((g) => `${g.name} ${state.player.cargo[g.id]}`);
  return bits.length > 0 ? `Hold: ${bits.join(' · ')}` : 'Hold empty — buy cheap where the chart says so';
}

function drawIsland(ctx, g, i, visited) {
  const x = islandX(g);
  const y = islandY(g);
  ctx.save();
  // Sand ring, then the green island, then her palms.
  ctx.fillStyle = '#e8d9a8';
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x, y, 74, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7fae7d';
  ctx.beginPath(); ctx.ellipse(x, y, 62, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a6b3a';
  ctx.beginPath(); ctx.moveTo(x - 18, y - 6); ctx.lineTo(x - 28, y - 26); ctx.lineTo(x - 8, y - 26); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 14, y - 4); ctx.lineTo(x + 4, y - 22); ctx.lineTo(x + 24, y - 22); ctx.closePath(); ctx.fill();
  // The ground's number, on a badge in her own colour at the island's
  // edge — coral, violet, teal, slate — so a glance tells the grounds
  // apart before you read a name.
  ctx.fillStyle = g.color;
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x - 62, y - 10, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.panel;
  ctx.font = `700 13px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(i + 1), x - 62, y - 5);
  // A visited ground wears a ring on the chart — in her own colour.
  if (visited) {
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, 84, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawWindArrow(ctx, x, y, angle, strength) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = 'rgba(163,51,39,0.85)';
  ctx.fillStyle = 'rgba(163,51,39,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(12, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(24, 0); ctx.lineTo(12, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.font = `700 11px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(163,51,39,0.9)';
  ctx.fillText(`${strength} kn`, x, y + 22);
  ctx.restore();
}

function drawCompassRose(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(246,234,208,0.85)';
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // The eight-point star.
  ctx.fillStyle = C.inkSoft;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = C.ink;
  ctx.font = `700 13px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -42);
  // The wind needle, pointing where the wind blows to.
  ctx.rotate(angle);
  ctx.fillStyle = C.red;
  ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function renderChart(ctx, sprites, state, t) {
  const W = GAME.width;
  const H = GAME.height;
  const wind = WINDS[state.wind.index];
  const info = chartInfo(state);
  // Full parchment background first — the canvas is never cleared for us.
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.parchment;
  ctx.fillRect(16, 16, W - 32, H - 32);

  // Title.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 38px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('CHART OF THE TURQUOISE REACH', 640, 56);
  ctx.font = `400 16px ${SANS}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(state.chartNote, 640, 84);
  ctx.font = `700 15px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText('SAIL THE CHART — arrow keys steer her, cross a ground’s ring to dock', 640, 112);
  ctx.restore();

  // The painted sea, charted: the same bright-day painting the battle
  // sails on, with faint latitude lines over it so it reads as a chart.
  ctx.save();
  ctx.fillStyle = C.seaDeep;
  ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
  if (sprites.sea) {
    const s = Math.max(MAP.w / sprites.sea.width, MAP.h / sprites.sea.height);
    const dw = sprites.sea.width * s;
    const dh = sprites.sea.height * s;
    ctx.drawImage(sprites.sea, MAP.x + (MAP.w - dw) / 2, MAP.y + (MAP.h - dh) / 2, dw, dh);
  }
  ctx.strokeStyle = 'rgba(20,40,60,0.14)';
  ctx.lineWidth = 1;
  for (let x = MAP.x + 44; x < MAP.x + MAP.w; x += 44) {
    ctx.beginPath(); ctx.moveTo(x, MAP.y); ctx.lineTo(x, MAP.y + MAP.h); ctx.stroke();
  }
  for (let y = MAP.y + 44; y < MAP.y + MAP.h; y += 44) {
    ctx.beginPath(); ctx.moveTo(MAP.x, y); ctx.lineTo(MAP.x + MAP.w, y); ctx.stroke();
  }
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(MAP.x, MAP.y, MAP.w, MAP.h);
  ctx.restore();

  // The same moving sea the battle sails on, run lighter here so the
  // chart stays readable: crests and foam drifting downwind under the
  // islands, the track and the cards.
  drawWaves(ctx, MAP, seaWind(state), t, 0.6);

  // Wind arrows on the sea, all pointing where the wind blows to.
  const arrows = [[180, 200], [1080, 300], [200, 620], [1150, 640]];
  for (const [ax, ay] of arrows) drawWindArrow(ctx, ax, ay, wind.angle, state.wind.strength);

  // The dotted track of where the Jackdaw has actually sailed — the
  // marker's own path across the sea, not the islands joined by a ruler.
  // Gold, the Jackdaw's own colour: no ground flies it. The marker at
  // its end is drawn after the cards, so the visited ring never strikes
  // through her name.
  if (info.path.length > 1) {
    ctx.save();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([2, 8]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    info.path.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // The islands, with their number badges and visited rings.
  const visited = new Set(state.sailed || []);
  GROUNDS.forEach((g, i) => drawIsland(ctx, g, i, visited.has(g.id)));

  // Compass rose, top right of the sea.
  drawCompassRose(ctx, 1145, 208, wind.angle);

  // Today's wind, in words, on the right of the sea — and how she stands
  // to it, live from the marker's own way through the water.
  panel(ctx, 1052, 440, 188, 148);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 14px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText("TODAY'S WIND", 1068, 464);
  ctx.font = `700 17px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`${wind.name} ${state.wind.strength} kn`, 1068, 490);
  ctx.font = `400 12px ${SANS}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(`veers in ${Math.ceil(state.wind.veerIn)}s`, 1068, 508);
  ctx.font = `italic 400 12px ${SERIF}`;
  ctx.fillText('Fair wind — she flies.', 1068, 530);
  ctx.fillText('Head wind — she labours.', 1068, 548);
  ctx.fillText(pointOfSail(state), 1068, 566);
  ctx.restore();

  // Each ground's card: her name, her waters, her sails and wind, her
  // port's prices, and the captain's own two lines about the place.
  GROUNDS.forEach((g, i) => {
    const box = cardRect(g);
    const ground = info.grounds[i];
    panel(ctx, box.x, box.y, box.w, box.h);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `700 19px ${SERIF}`;
    ctx.fillStyle = g.color;
    ctx.fillText(`${i + 1} · ${g.name}`, box.x + 16, box.y + 26);
    ctx.font = `400 13px ${SANS}`;
    ctx.fillStyle = C.ink;
    const blurb = wrap(ctx, g.blurb, box.w - 32);
    blurb.forEach((line, li) => ctx.fillText(line, box.x + 16, box.y + 48 + li * 16));
    ctx.font = `700 13px ${SANS}`;
    ctx.fillText(`Sails: ${g.foes} · Wind: ${g.wind} · Loot: ${g.loot}`, box.x + 16, box.y + 84);
    ctx.font = `400 12px ${SANS}`;
    ctx.fillStyle = g.color;
    ctx.fillText(priceLine(ctx, ground.port, state.player.officer), box.x + 16, box.y + 102);
    ctx.font = `italic 400 12px ${SERIF}`;
    ctx.fillStyle = C.inkSoft;
    ctx.fillText(g.note[0], box.x + 16, box.y + 120);
    ctx.fillText(g.note[1], box.x + 16, box.y + 134);
    ctx.restore();
  });

  // The marked destination: a dashed bearing from the Jackdaw to the
  // ground, with the yards to sail — the chart tells you where to go,
  // and the ring tells you when you are there. The bearing flies the
  // destination ground's own colour, so you sail for the colour.
  if (info.dest && info.marker) {
    const dp = groundPos(info.dest);
    const dg = GROUNDS.find((g) => g.id === info.dest);
    const dist = Math.round(Math.hypot(dp.x - info.marker.x, dp.y - info.marker.y));
    ctx.save();
    ctx.strokeStyle = dg.color;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(info.marker.x, info.marker.y);
    ctx.lineTo(dp.x, dp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const label = `${dist} yd`;
    ctx.font = `700 13px ${SANS}`;
    const tw = ctx.measureText(label).width;
    const lx = (info.marker.x + dp.x) / 2;
    const ly = (info.marker.y + dp.y) / 2;
    ctx.fillStyle = C.panel;
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(lx - tw / 2 - 8, ly - 11, tw + 16, 22, 6); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = dg.color;
    ctx.fillText(label, lx, ly + 5);
    ctx.restore();
  }

  // The Jackdaw herself, mid-passage: her painted sails on the chart,
  // bow to her way, heeled a little by the wind that pushes her.
  if (info.marker && sprites.player) {
    const m = state.chartShip;
    const heel = Math.cos(wind.angle) * 0.04;
    drawShip(ctx, sprites.player, info.marker.x, info.marker.y, 110, m.facing || 1, t, { phase: 0, heel });
  }

  // The Jackdaw lies at the end of her own track: her name on a
  // parchment chip, so no ring or wave line ever strikes through it,
  // and a gold marker where her sails touch the sea — gold is hers,
  // no ground flies it.
  if (info.marker) {
    const last = info.marker;
    ctx.save();
    ctx.font = `700 13px ${SANS}`;
    const label = 'THE RED JACKDAW';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = C.panel;
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(last.x - tw / 2 - 10, last.y - 72, tw + 20, 22, 6); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = C.red;
    ctx.fillText(label, last.x, last.y - 56);
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y - 44);
    ctx.lineTo(last.x - 9, last.y - 28);
    ctx.lineTo(last.x + 9, last.y - 28);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // The captain's line under the sea: what the dotted track means, and
  // where the marked ground lies, if one is marked.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `italic 400 14px ${SERIF}`;
  ctx.fillStyle = C.inkSoft;
  let captainLine;
  if (info.dest && info.marker) {
    const dg = GROUNDS.find((g) => g.id === info.dest);
    const dp = groundPos(info.dest);
    const dist = Math.round(Math.hypot(dp.x - info.marker.x, dp.y - info.marker.y));
    const dir = compassPoint(dp.x - info.marker.x, dp.y - info.marker.y);
    captainLine = `Marked: ${dg.name} — ${dist} yd to the ${dir}. Sail for her ring, and the harbour opens.`;
  } else if (info.path.length > 1) {
    captainLine = 'The dotted line is where you have sailed; the red mark is where the Jackdaw lies — mark a ground with 1–4, then sail for her ring.';
  } else {
    captainLine = 'No ports on the line yet — the Reach is all before you. Steer her with the arrow keys, and the harbour waits at the ring.';
  }
  ctx.fillText(captainLine, 640, 716);
  ctx.restore();

  // Footer strip.
  ctx.save();
  ctx.fillStyle = 'rgba(30,22,14,0.82)';
  ctx.fillRect(0, 740, W, 60);
  ctx.font = `400 14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText(`Score ${Math.floor(state.score)} · Gold ${state.player.gold} · Hull ${Math.ceil(state.player.hull)}/${state.player.hullMax} · Hold ${state.player.hold}/${state.player.holdMax} t · Day ${state.day}`, 640, 763);
  ctx.fillText(`Arrow keys sail her · 1–4 mark a ground · cross its ring to dock — ${cargoLine(state)}`, 640, 785);
  ctx.restore();
}
