// BROADSIDE BAY — the chart screen between waves.
// A parchment chart of the Turquoise Reach with four hunting grounds.
// Pick one (click, or keys 1-4) and the next wave sails to it.

import { COLOURS as C, GAME, GROUNDS, WINDS } from './config.js';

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

export function chartGroundBoxes() {
  return GROUNDS.map((g, i) => ({
    index: i,
    id: g.id,
    x: 60 + (i % 2) * 600,
    y: 210 + Math.floor(i / 2) * 260,
    w: 560,
    h: 230,
  }));
}

export function renderChart(ctx, state, t) {
  const W = GAME.width;
  const H = GAME.height;
  // Full parchment background first — the canvas is never cleared for us.
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.parchment;
  ctx.fillRect(16, 16, W - 32, H - 32);

  // Faint chart grid.
  ctx.save();
  ctx.strokeStyle = 'rgba(74,50,32,0.12)';
  ctx.lineWidth = 1;
  for (let x = 60; x < W; x += 44) {
    ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, H - 24); ctx.stroke();
  }
  for (let y = 60; y < H; y += 44) {
    ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(W - 24, y); ctx.stroke();
  }
  ctx.restore();

  // Title.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 40px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('CHART OF THE TURQUOISE REACH', 640, 80);
  ctx.font = `400 16px ${SANS}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(state.chartNote, 640, 108);
  ctx.font = `700 15px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText('PICK THE NEXT HUNTING GROUND — click it, or press 1–4', 640, 150);
  ctx.restore();

  // Compass rose, top right of the chart.
  ctx.save();
  ctx.translate(1180, 130);
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `700 12px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.fillText('N', 0, -22);
  const wind = WINDS[state.wind.index];
  ctx.rotate(wind.angle);
  ctx.fillStyle = C.red;
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(5, 6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
  ctx.restore();

  // The four grounds.
  const boxes = chartGroundBoxes();
  boxes.forEach((box, i) => {
    const g = GROUNDS[i];
    panel(ctx, box.x, box.y, box.w, box.h);
    // Little island sketch.
    ctx.save();
    ctx.fillStyle = '#7fae7d';
    ctx.beginPath();
    ctx.ellipse(box.x + 70, box.y + 70, 44, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#4a6b3a';
    ctx.beginPath();
    ctx.moveTo(box.x + 70, box.y + 52);
    ctx.lineTo(box.x + 62, box.y + 70);
    ctx.lineTo(box.x + 78, box.y + 70);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `700 22px ${SERIF}`;
    ctx.fillStyle = C.red;
    ctx.fillText(`${i + 1} · ${g.name}`, box.x + 130, box.y + 52);
    ctx.font = `400 14px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText(g.blurb, box.x + 130, box.y + 78);
    ctx.font = `700 14px ${SANS}`;
    ctx.fillText(`Sails: ${g.foes}   Wind: ${g.wind}   Loot: ${g.loot}`, box.x + 24, box.y + 130);
    ctx.font = `400 13px ${SANS}`;
    ctx.fillStyle = C.inkSoft;
    ctx.fillText(g.note[0], box.x + 24, box.y + 168);
    ctx.fillText(g.note[1], box.x + 24, box.y + 190);
    ctx.restore();
  });

  // Footer strip.
  ctx.save();
  ctx.fillStyle = 'rgba(30,22,14,0.82)';
  ctx.fillRect(0, 740, W, 60);
  ctx.font = `400 14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText(`Score ${Math.floor(state.score)} · Gold ${state.player.gold} · Hull ${Math.ceil(state.player.hull)}/${state.player.hullMax} · Hold ${state.player.hold}/${state.player.holdMax} t · Day ${state.day}`, 640, 763);
  ctx.fillText('M — sail to the Shoals without picking', 640, 785);
  ctx.restore();
}
