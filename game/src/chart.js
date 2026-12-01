// BROADSIDE BAY — the chart screen between waves.
// A real painted chart of the Turquoise Reach: the four hunting grounds
// sit as islands on a painted sea, with a compass rose, wind arrows
// showing the wind that is blowing now, a dotted track of where the
// Jackdaw has sailed, and each ground's card carrying its port's prices
// — which good is cheap there, which is dear. Pick one (click, or keys
// 1-4) and the next wave sails to it, and the harbour of that ground waits.

import { CHART_BAND_H, CHART_MAP, COLOURS as C, GAME, GOODS, GROUNDS, MINOR_ISLES, PORTS, WINDS, groundPos } from './config.js';
import { chartSpeedFactor, chartedInfo, pricesForPort, voyageGoal } from './state.js';
import { drawShip } from './sprites.js';
import { drawWaves, seaWind } from './waves.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

// The charted sea: the painted sea fills this window, and the islands,
// the track, the wind arrows and the compass rose are drawn on it.
const MAP = CHART_MAP;
// The side rail on the right of the sea (x 900–1256): the wind panel on
// top, then the four ground cards stacked — the sea stays visible
// instead of buried under cards, and the rail names every port at once.
const RAIL_X = 900;
const RAIL_W = 356;
const RAIL_CARD_H = 108;
const RAIL_CARD_GAP = 8;
const RAIL_CARD_Y0 = 232;
// The uncharted band along the bottom of the sea: water no captain has
// charted yet, with a legend that says to sail there and chart it.
const BAND_H = CHART_BAND_H;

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

function railCardRect(i) {
  return { x: RAIL_X, y: RAIL_CARD_Y0 + i * (RAIL_CARD_H + RAIL_CARD_GAP), w: RAIL_W, h: RAIL_CARD_H };
}

// The clickable ground: her island on the sea and her card in the rail —
// one box each, so a click on either marks her. The island box is the
// ground's box in chartInfo: it never overlaps another ground's, so a
// click always picks exactly one ground.
function islandBox(g) {
  const x = islandX(g);
  const y = islandY(g);
  return { x: x - 90, y: y - 90, w: 180, h: 180 };
}

export function chartGroundBoxes() {
  const boxes = [];
  GROUNDS.forEach((g, i) => {
    boxes.push({ index: i, id: g.id, ...islandBox(g) });
    const c = railCardRect(i);
    boxes.push({ index: i, id: g.id, x: c.x, y: c.y, w: c.w, h: c.h });
  });
  return boxes;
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
    return { id: g.id, name: g.name, color: g.color, port: port.name, box: islandBox(g), cheap, dear, visited: (state.sailed || []).includes(g.id) };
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
    // The voyage, in data: how much of the Reach is charted, the
    // standing goal, and which isles are charted — the tests read the
    // same numbers the drawing does.
    charted: chartedInfo(state),
    goal: voyageGoal(state),
    // What makes the chart a sea, not a menu: the small named isles, the
    // rail cards, and the sea window itself — the tests read the same
    // numbers the drawing does.
    sea: { x: MAP.x, y: MAP.y, w: MAP.w, h: MAP.h },
    minorIsles: MINOR_ISLES.map((m) => ({ name: m.name, id: m.id, x: Math.round(MAP.x + m.x * MAP.w), y: Math.round(MAP.y + m.y * MAP.h), charted: (state.chartedIsles || []).includes(m.id) })),
    railCards: GROUNDS.map((g, i) => ({ id: g.id, ...railCardRect(i) })),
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

// A small named isle: a sand ring, a green crown, her name in ink —
// a chart mark only, no card and no docking. Eight of them make the
// water read as charted and sailed, not four dots in an empty sea.
// A charted isle wears a gold check in a gold disc, so the chart shows
// at a glance which waters are charted and which are still dark.
function drawMinorIsle(ctx, m, charted) {
  const x = MAP.x + m.x * MAP.w;
  const y = MAP.y + m.y * MAP.h;
  ctx.save();
  ctx.fillStyle = '#e8d9a8';
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(x, y, 30, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7fae7d';
  ctx.beginPath(); ctx.ellipse(x, y, 22, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a6b3a';
  ctx.beginPath(); ctx.moveTo(x - 6, y - 2); ctx.lineTo(x - 11, y - 12); ctx.lineTo(x - 1, y - 12); ctx.closePath(); ctx.fill();
  ctx.font = `700 10px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.fillText(m.name, x, y + 24);
  if (charted) {
    ctx.fillStyle = C.gold;
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y - 18, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#3a2408';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 4, y - 18); ctx.lineTo(x - 1, y - 14); ctx.lineTo(x + 5, y - 22); ctx.stroke();
  }
  ctx.restore();
}

// A current drawn on the water: a dashed set running downwind, with an
// arrowhead and the word CURRENT — a chart marking, the way a real chart
// marks the water that moves.
function drawCurrent(ctx, x1, y1, x2, y2) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - 6;
  const cx = (x1 + x2) / 2;
  const cy = Math.min(y1, y2) - 14;
  ctx.save();
  ctx.strokeStyle = 'rgba(20,60,80,0.55)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrowhead at the end, along the curve's last leg.
  const ang = Math.atan2(y2 - cy, x2 - cx);
  ctx.fillStyle = 'rgba(20,60,80,0.55)';
  ctx.translate(x2, y2);
  ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-12, -5); ctx.lineTo(-12, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.font = `700 10px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,60,80,0.75)';
  ctx.fillText('CURRENT', mx, my - 4);
  ctx.restore();
}

// A squall on the chart: a dark cloud with rain under it, and the word
// SQUALL — weather the captain can see coming and sail around.
function drawSquall(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(40,44,58,0.75)';
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x - 16, y, 22, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x + 14, y + 2, 20, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y - 8, 20, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,60,90,0.6)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 12, y + 12);
    ctx.lineTo(x + i * 12 - 4, y + 24);
    ctx.stroke();
  }
  ctx.font = `700 10px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(40,44,58,0.9)';
  ctx.fillText('SQUALL', x, y + 38);
  ctx.restore();
}

// The uncharted band along the bottom of the sea: hatched dark water
// with a legend — sail there to chart it. Drawn over the sea, under the
// islands and the track, so it reads as water, not a panel. The legend
// counts what is charted, so the band empties as the voyage goes on.
function drawUnchartedBand(ctx, charted) {
  const y0 = MAP.y + MAP.h - BAND_H;
  ctx.save();
  ctx.fillStyle = 'rgba(16,24,44,0.28)';
  ctx.fillRect(MAP.x, y0, MAP.w, BAND_H);
  ctx.strokeStyle = 'rgba(16,24,44,0.35)';
  ctx.lineWidth = 1;
  for (let x = MAP.x - BAND_H; x < MAP.x + MAP.w; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, y0 + BAND_H);
    ctx.lineTo(x + BAND_H, y0);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(246,234,208,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MAP.x, y0);
  ctx.lineTo(MAP.x + MAP.w, y0);
  ctx.stroke();
  ctx.font = `700 13px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(246,234,208,0.95)';
  const label = charted.n >= charted.total
    ? `THE REACH IS CHARTED — ${charted.n} OF ${charted.total} WATERS`
    : `UNCHARTED WATER — SAIL THERE TO CHART IT · ${charted.n} OF ${charted.total} CHARTED`;
  ctx.fillText(label, MAP.x + MAP.w / 2, y0 + BAND_H / 2 + 5);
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

  // Title, centred over the sea — and the rail's own header, over the
  // rail, so the right-hand column is named before it is read.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 38px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('CHART OF THE TURQUOISE REACH', MAP.x + MAP.w / 2, 56);
  ctx.font = `400 16px ${SANS}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(state.chartNote, MAP.x + MAP.w / 2, 84);
  // The voyage, under the title: how much of the Reach is charted,
  // and what the voyage is for — the chart is a voyage, not a menu.
  ctx.font = `700 15px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`CHARTED ${info.charted.pct}% · ${info.charted.n} OF ${info.charted.total} WATERS · ${info.goal}`, MAP.x + MAP.w / 2, 112);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 20px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('PORTS OF THE REACH', RAIL_X + 16, 58);
  ctx.font = `400 12px ${SANS}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText('Four grounds, four harbours — click one to mark her', RAIL_X + 16, 80);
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

  // The sea itself, charted: the uncharted band along the bottom, two
  // currents and two squalls drawn on the water, and the eight small
  // named isles — so the chart reads as a sea to explore, not four
  // dots in an empty window.
  drawUnchartedBand(ctx, info.charted);
  drawCurrent(ctx, 290, 215, 440, 230);
  drawCurrent(ctx, 350, 560, 480, 575);
  drawSquall(ctx, 640, 175);
  drawSquall(ctx, 170, 628);
  MINOR_ISLES.forEach((m) => drawMinorIsle(ctx, m, (state.chartedIsles || []).includes(m.id)));

  // Wind arrows on the sea, all pointing where the wind blows to.
  const arrows = [[160, 190], [720, 300], [200, 585], [700, 600]];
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
  drawCompassRose(ctx, 790, 195, wind.angle);

  // The side rail: a divider off the sea, then the wind panel on top
  // and the four ground cards stacked under it — the sea stays visible,
  // and every port's prices are read at once.
  ctx.save();
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(RAIL_X - 8, MAP.y);
  ctx.lineTo(RAIL_X - 8, MAP.y + MAP.h);
  ctx.stroke();
  ctx.restore();

  // Today's wind, in words, at the top of the rail — and how she stands
  // to it, live from the marker's own way through the water.
  panel(ctx, RAIL_X, MAP.y, RAIL_W, 96);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 14px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText("TODAY'S WIND", RAIL_X + 16, MAP.y + 22);
  ctx.font = `700 17px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`${wind.name} ${state.wind.strength} kn`, RAIL_X + 16, MAP.y + 46);
  ctx.font = `400 12px ${SANS}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(`veers in ${Math.ceil(state.wind.veerIn)}s`, RAIL_X + 16, MAP.y + 64);
  ctx.font = `italic 400 12px ${SERIF}`;
  ctx.fillText(pointOfSail(state), RAIL_X + 16, MAP.y + 84);
  ctx.restore();

  // Each ground's card, in the rail: her name, her waters, her sails
  // and wind, and her port's prices — the captain's lines about the
  // place live in the blurb; the sea is left to be a sea.
  GROUNDS.forEach((g, i) => {
    const box = railCardRect(i);
    const ground = info.grounds[i];
    panel(ctx, box.x, box.y, box.w, box.h);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `700 17px ${SERIF}`;
    ctx.fillStyle = g.color;
    ctx.fillText(`${i + 1} · ${g.name}`, box.x + 16, box.y + 22);
    ctx.font = `400 12px ${SANS}`;
    ctx.fillStyle = C.ink;
    const blurb = wrap(ctx, g.blurb, box.w - 32);
    blurb.forEach((line, li) => ctx.fillText(line, box.x + 16, box.y + 40 + li * 15));
    ctx.font = `700 12px ${SANS}`;
    ctx.fillText(`Sails: ${g.foes} · Wind: ${g.wind} · Loot: ${g.loot}`, box.x + 16, box.y + 74);
    ctx.font = `400 12px ${SANS}`;
    ctx.fillStyle = g.color;
    ctx.fillText(priceLine(ctx, ground.port, state.player.officer), box.x + 16, box.y + 92);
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
  ctx.fillText(`Score ${Math.floor(state.score)} · Gold ${state.player.gold} · Hull ${Math.ceil(state.player.hull)}/${state.player.hullMax} · Hold ${state.player.hold}/${state.player.holdMax} t · Day ${state.day} · Charted ${info.charted.pct}%`, 640, 763);
  ctx.fillText(`Arrow keys sail her · 1–4 mark a ground · cross its ring to dock — ${cargoLine(state)}`, 640, 785);
  ctx.restore();
}
