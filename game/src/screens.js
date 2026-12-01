// BROADSIDE BAY — title, victory and game-over screens.
// Painted sea behind, big serif title, the ship at anchor in the middle.

import { COLOURS as C, GAME } from './config.js';
import { drawShip } from './sprites.js';
import { chartedInfo } from './state.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

function backdrop(ctx, sprites, t) {
  const W = GAME.width;
  const H = GAME.height;
  ctx.fillStyle = C.seaDeep;
  ctx.fillRect(0, 0, W, H);
  if (sprites.sea) {
    const s = Math.max(W / sprites.sea.width, H / sprites.sea.height);
    const dw = sprites.sea.width * s;
    const dh = sprites.sea.height * s;
    ctx.drawImage(sprites.sea, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  ctx.save();
  ctx.fillStyle = 'rgba(10,30,44,0.25)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function titleBlock(ctx, big, small, y) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 64px ${SERIF}`;
  ctx.fillStyle = '#fff3c4';
  ctx.shadowColor = 'rgba(20,10,0,0.85)';
  ctx.shadowBlur = 14;
  ctx.fillText(big, 640, y);
  ctx.shadowBlur = 0;
  ctx.font = `400 20px ${SANS}`;
  ctx.fillStyle = '#f6ead0';
  ctx.fillText(small, 640, y + 36);
  ctx.restore();
}

export function renderTitle(ctx, sprites, state, t) {
  backdrop(ctx, sprites, t);
  if (sprites.player) drawShip(ctx, sprites.player, 640, 560, 560, 1, t, { phase: 0, heel: 0.03 });
  titleBlock(ctx, GAME.title, GAME.subtitle, 150);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `400 17px ${SANS}`;
  ctx.fillStyle = '#f6ead0';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 5;
  ctx.fillText('Frigate THE RED JACKDAW · Capt. Anselm Vane · the Turquoise Reach', 640, 210);
  ctx.fillText('Twelve waters to chart. Board the crippled, trade in every port — and sink THE IRON MAW.', 640, 238);
  ctx.font = `700 22px ${SERIF}`;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Press ENTER to sail', 640, 690);
  ctx.font = `400 15px ${SANS}`;
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('← → sail · ↑ ↓ steer · Space fire a broadside · 1/2/3 shot · Shift brace · B board her · P pause · M mute', 640, 726);
  if (state.best > 0) {
    ctx.font = `700 16px ${SANS}`;
    ctx.fillText(`Best score ${state.best}`, 640, 756);
  }
  ctx.restore();
}

export function renderVictory(ctx, sprites, state, t) {
  backdrop(ctx, sprites, t);
  if (sprites.player) drawShip(ctx, sprites.player, 640, 560, 560, 1, t, { phase: 0, heel: 0.02 });
  titleBlock(ctx, 'THE IRON MAW IS SUNK!', 'The Turquoise Reach is yours, Captain Vane.', 170);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `400 20px ${SANS}`;
  ctx.fillStyle = '#f6ead0';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 5;
  ctx.fillText(`Score ${Math.floor(state.score)} · ${state.kills} ships sunk · ${state.player.gold} doubloons taken · Charted ${chartedInfo(state).pct}% of the Reach`, 640, 240);
  ctx.fillText(`Best score ${state.best}`, 640, 272);
  ctx.font = `700 22px ${SERIF}`;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Press R to sail again', 640, 690);
  ctx.restore();
}

export function renderGameOver(ctx, sprites, state, t) {
  backdrop(ctx, sprites, t);
  ctx.save();
  ctx.globalAlpha = 0.45;
  if (sprites.player) drawShip(ctx, sprites.player, 640, 620, 560, 1, t, { phase: 0, heel: 0.35 });
  ctx.restore();
  titleBlock(ctx, 'THE RED JACKDAW GOES DOWN', 'The Reach keeps her bones — and her gold.', 170);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `400 20px ${SANS}`;
  ctx.fillStyle = '#f6ead0';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 5;
  ctx.fillText(`Day ${state.day} · Charted ${chartedInfo(state).pct}% · Score ${Math.floor(state.score)} · ${state.kills} ships sunk`, 640, 240);
  ctx.fillText(`Best score ${state.best}`, 640, 272);
  ctx.font = `700 22px ${SERIF}`;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Press R to sail again', 640, 690);
  ctx.restore();
}
