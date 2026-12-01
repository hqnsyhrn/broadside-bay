// BROADSIDE BAY — the boarding action.
// Two painted ships grappled side by side, steel and smoke, three moves a
// round: musket volley beats a charge, cutlass charge beats holding the
// rail, holding the rail beats a volley. The hands on both sides are live,
// the log remembers every round, and the prize is a ship, not a number.

import { BOARDING_MOVES, COLOURS as C, FOES, GAME } from './config.js';
import { drawShip } from './sprites.js';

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

export function boardingButtons() {
  return [
    { id: 'move-0', x: 140, y: 668, w: 320, h: 56 },
    { id: 'move-1', x: 472, y: 668, w: 320, h: 56 },
    { id: 'move-2', x: 804, y: 668, w: 320, h: 56 },
    { id: 'cut', x: 990, y: 570, w: 150, h: 30 },
  ];
}

export function renderBoarding(ctx, sprites, state, t) {
  const b = state.board;
  const W = GAME.width;
  const H = GAME.height;
  const foe = b ? b.foe : null;
  const def = foe ? FOES[foe.kind] : FOES.brig;

  // Painted sea behind, darkened so the grappled ships stand out.
  ctx.fillStyle = C.seaDeep;
  ctx.fillRect(0, 0, W, H);
  if (sprites.sea) {
    const s = Math.max(W / sprites.sea.width, H / sprites.sea.height);
    const dw = sprites.sea.width * s;
    const dh = sprites.sea.height * s;
    ctx.drawImage(sprites.sea, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  ctx.fillStyle = 'rgba(10,30,44,0.30)';
  ctx.fillRect(0, 0, W, H);

  // The banner: hands against hands, and what the fight is.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 38px ${SERIF}`;
  ctx.fillStyle = '#fff3c4';
  ctx.shadowColor = 'rgba(20,10,0,0.85)';
  ctx.shadowBlur = 12;
  ctx.fillText(b ? `BOARDING ACTION · ${b.our} HANDS AGAINST ${b.foeHands}` : 'BOARDING ACTION', 640, 92);
  ctx.shadowBlur = 0;
  ctx.font = `400 18px ${SANS}`;
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('Steel and smoke — take her, or die trying.', 640, 124);
  ctx.restore();

  // The two ships, grappled: the foe on the left, the Jackdaw on the
  // right, hulls alongside so the grapple reads as contact with weight —
  // no open water between them, the planks across where the hulls meet.
  const foeW = { sloop: 260, brig: 340, boss: 460 }[foe ? foe.kind : 'brig'];
  const foeSprite = foe && foe.kind === 'boss' ? sprites.boss : sprites.brig;
  const shipY = 440;
  const foeX = 460;
  const playerX = 800;
  if (foeSprite) drawShip(ctx, foeSprite, foeX, shipY, foeW, 1, t, { phase: 1.3, heel: 0.04 });
  if (sprites.player) drawShip(ctx, sprites.player, playerX, shipY, 420, 1, t, { phase: 0, heel: -0.03 });
  // Grappling planks across the hulls where they meet, and smoke where
  // the guns spoke.
  ctx.save();
  ctx.fillStyle = '#5a3a22';
  ctx.strokeStyle = '#2e1c10';
  ctx.lineWidth = 1.5;
  for (const [px, py, rot] of [[606, 452, -0.12], [620, 470, 0.10], [632, 436, -0.05]]) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillRect(-34, -4, 68, 8);
    ctx.strokeRect(-34, -4, 68, 8);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(216,210,196,0.5)';
  for (const [sx, sy, sr] of [[600, 420, 18], [636, 400, 24], [584, 448, 14]]) {
    ctx.beginPath();
    ctx.arc(sx + Math.sin(t + sx) * 4, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Name tags above the masts.
  ctx.save();
  ctx.font = `700 14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3c4';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  if (foe) ctx.fillText(foe.name, foeX, shipY - foeW * (1 / 3) * 0.92 - 14);
  ctx.fillText('FRIGATE · THE RED JACKDAW', playerX, shipY - 280 * 0.92 - 14);
  ctx.restore();

  // The round panel: hands on both sides, three moves, the log of the fight.
  panel(ctx, 120, 560, 1040, 220);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 17px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText(b && foe ? `BOARDING ${foe.name} · ROUND ${b.round}` : 'BOARDING ACTION', 140, 588);
  ctx.restore();
  // Cut and run: top-right of the panel.
  ctx.save();
  ctx.fillStyle = C.panel;
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(990, 570, 150, 30, 6);
  ctx.fill();
  ctx.stroke();
  ctx.font = `700 12px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.fillText('CUT AND RUN [Esc]', 1065, 589);
  ctx.restore();
  // Hands bars.
  if (b) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `400 13px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText(`Our boarders: ${b.our}`, 140, 616);
    bar(ctx, 260, 604, 560, 14, b.our / 118, '#1a6f6b');
    ctx.fillText(`Defenders: ${b.foeHands}`, 140, 644);
    bar(ctx, 260, 632, 560, 14, b.foeHands / def.crew, C.red);
    ctx.restore();
    // The three moves.
    BOARDING_MOVES.forEach((m, i) => {
      const box = boardingButtons()[i];
      ctx.save();
      ctx.fillStyle = '#e8b64c';
      ctx.strokeStyle = C.panelEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = `700 15px ${SANS}`;
      ctx.fillStyle = '#3a2408';
      ctx.fillText(`${m.key} · ${m.name}`, box.x + box.w / 2, box.y + 24);
      ctx.font = `400 12px ${SANS}`;
      ctx.fillStyle = '#6b543a';
      ctx.fillText(m.beats, box.x + box.w / 2, box.y + 44);
      ctx.restore();
    });
    // The log: the last rounds, in the captain's words.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `400 13px ${SANS}`;
    ctx.fillStyle = C.inkSoft;
    b.log.slice(-2).forEach((line, i) => {
      ctx.fillText(line, 140, 748 + i * 18);
    });
    ctx.restore();
  }
}
