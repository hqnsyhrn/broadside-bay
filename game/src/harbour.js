// BROADSIDE BAY — the harbour screen between waves.
// One dense screen, three columns, all of it real: the market trades
// cargo at live prices, the tavern hires hands and an officer, the
// shipyard refits the Jackdaw, and the contract board pays for real work.
// The harbour is the port of the ground you picked on the chart.

import { COLOURS as C, CONTRACTS, GAME, GOODS, REFITS } from './config.js';
import { buyGood, buyRefit, buyRepair, hireCrew, hireOfficer, marketNote, marketPrices, refitLevel, repairCost, sellGood, setSail, signContract } from './state.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

// Layout: the same numbers drive the drawing and the click boxes.
const L = {
  market: { x: 16, y: 180, w: 400, h: 556 },
  tavern: { x: 432, y: 180, w: 416, h: 270 },
  contracts: { x: 432, y: 462, w: 416, h: 274 },
  shipyard: { x: 864, y: 180, w: 400, h: 556 },
};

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

function button(ctx, x, y, w, h, label, enabled, sub = '') {
  ctx.save();
  ctx.fillStyle = enabled ? '#e8b64c' : '#c9b489';
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `700 13px ${SANS}`;
  ctx.fillStyle = enabled ? '#3a2408' : '#6b5a3a';
  ctx.fillText(label, x + w / 2, sub ? y + 15 : y + 19);
  if (sub) {
    ctx.font = `400 11px ${SANS}`;
    ctx.fillText(sub, x + w / 2, y + 28);
  }
  ctx.restore();
}

function sectionTitle(ctx, x, y, text, right = '') {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 16px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText(text, x, y);
  if (right) {
    ctx.textAlign = 'right';
    ctx.font = `400 13px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText(right, x + 368, y);
  }
  ctx.restore();
}

export function harbourButtons(state) {
  const btns = [{ id: 'setsail', x: 1064, y: 16, w: 200, h: 48 }];
  const prices = marketPrices(state);
  for (let i = 0; i < prices.length; i++) {
    const y = 236 + i * 80;
    btns.push({ id: `buy-${prices[i].id}`, x: 246, y: y + 40, w: 66, h: 30 });
    btns.push({ id: `sell-${prices[i].id}`, x: 318, y: y + 40, w: 78, h: 30 });
  }
  btns.push({ id: 'hire1', x: 448, y: 288, w: 96, h: 34 });
  btns.push({ id: 'hire10', x: 556, y: 288, w: 104, h: 34 });
  btns.push({ id: 'officer', x: 700, y: 396, w: 128, h: 30 });
  for (let i = 0; i < CONTRACTS.length; i++) {
    btns.push({ id: `sign-${i}`, x: 740, y: 508 + i * 56 + 6, w: 92, h: 32 });
  }
  for (let i = 0; i < REFITS.length; i++) {
    btns.push({ id: `refit-${i}`, x: 1140, y: 288 + i * 66 + 12, w: 108, h: 30 });
  }
  btns.push({ id: 'repair', x: 1140, y: 570, w: 108, h: 30 });
  return btns;
}

export function renderHarbour(ctx, sprites, state, t) {
  const W = GAME.width;
  const H = GAME.height;
  const p = state.player;
  const port = state.port || { name: 'PEARL JETTY', faction: 'The Salt Merchants', blurb: '' };
  const prices = marketPrices(state);

  // Full dark background first — the canvas is never cleared for us.
  ctx.fillStyle = '#1a2f3a';
  ctx.fillRect(0, 0, W, H);

  // Header: the port, its faction, your gold, the day, SET SAIL.
  ctx.fillStyle = C.panel;
  ctx.fillRect(0, 0, W, 76);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 32px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText(port.name, 32, 44);
  ctx.font = `400 14px ${SANS}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(port.faction, 32, 66);
  ctx.textAlign = 'right';
  ctx.font = `700 20px ${SERIF}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`${p.gold.toLocaleString('en-US')} doubloons`, 1048, 40);
  ctx.font = `400 14px ${SANS}`;
  ctx.fillText(`Day ${state.day}`, 1048, 62);
  ctx.restore();
  button(ctx, 1064, 16, 200, 48, 'SET SAIL [F]', true);

  // Backdrop band: a slice of the painted harbour, town and ships and quay.
  if (sprites.harbour) {
    const him = sprites.harbour;
    const sw = him.width;
    const sh = Math.round(sw * 92 / W);
    const sy = Math.round(him.height * 0.55);
    ctx.drawImage(him, 0, sy, sw, sh, 0, 76, W, 92);
  } else {
    const bg = ctx.createLinearGradient(0, 76, 0, 168);
    bg.addColorStop(0, '#8ec8e8');
    bg.addColorStop(1, '#cfeefb');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 76, W, 92);
    ctx.fillStyle = '#7fae7d';
    ctx.beginPath();
    ctx.moveTo(0, 168); ctx.lineTo(0, 150); ctx.lineTo(300, 140); ctx.lineTo(700, 152); ctx.lineTo(1100, 142); ctx.lineTo(1280, 154); ctx.lineTo(1280, 168);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 26px ${SERIF}`;
  ctx.fillStyle = '#fff3c4';
  ctx.shadowColor = 'rgba(20,10,0,0.8)';
  ctx.shadowBlur = 8;
  ctx.fillText('MARKET · TAVERN · SHIPYARD', 640, 118);
  ctx.font = `400 14px ${SANS}`;
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('6 GOODS · 4 REFITS · 4 CONTRACTS · 1 OFFICER FOR HIRE', 640, 142);
  ctx.restore();

  // ---- MARKET · CARGO ----
  panel(ctx, L.market.x, L.market.y, L.market.w, L.market.h);
  sectionTitle(ctx, 32, 208, 'MARKET · CARGO', `Hold ${p.hold}/${p.holdMax} t`);
  prices.forEach((pr, i) => {
    const y = 236 + i * 80;
    const canBuy = p.gold >= pr.buy && p.hold < p.holdMax;
    const canSell = pr.hold > 0;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `700 15px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText(pr.name, 32, y + 22);
    ctx.font = `italic 400 12px ${SERIF}`;
    ctx.fillStyle = C.inkSoft;
    ctx.fillText(marketNote(pr), 32, y + 42);
    ctx.font = `400 13px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText(`BUY ${pr.buy} · SELL ${pr.sell} · HOLD ${pr.hold}`, 32, y + 64);
    ctx.restore();
    button(ctx, 246, y + 40, 66, 30, 'Buy 5', canBuy);
    button(ctx, 318, y + 40, 78, 30, 'Sell all', canSell);
  });
  // The best buy in this port, worked out live from the prices — and only
  // claimed when a good is genuinely cheap here.
  const best = prices.slice().sort((a, b) => a.buy / a.base - b.buy / b.base)[0];
  const tip = best.buy < best.base
    ? `Best buy here: ${best.name} at ${best.buy} — sell it where it is dear.`
    : 'Nothing is cheap in this port — sell what you hold, and sail on.';
  ctx.save();
  ctx.font = `italic 400 13px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(tip, 32, 726);
  ctx.restore();

  // ---- TAVERN · CREW ----
  panel(ctx, L.tavern.x, L.tavern.y, L.tavern.w, L.tavern.h);
  sectionTitle(ctx, 448, 208, 'TAVERN · CREW');
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `400 13px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText('The crew drinks, the fiddles play.', 448, 230);
  ctx.fillText(`Crew ${p.crew}/118 hands`, 448, 254);
  bar(ctx, 448, 262, 220, 12, p.morale / 100, p.morale < 50 ? C.red : '#7fae3a');
  ctx.fillText(`Morale ${p.morale < 50 ? 'Shaky' : p.morale < 75 ? 'Steady' : 'High'} · ${p.morale}`, 680, 274);
  ctx.fillText(`Wages ${p.crew} a day, all hands — paid when you sail.`, 448, 340);
  ctx.restore();
  button(ctx, 448, 288, 96, 34, 'Hire 1', p.gold >= 25 && p.crew < 118, '25 gold');
  button(ctx, 556, 288, 104, 34, 'Hire 10', p.gold >= 220 && p.crew < 118, '220 gold');
  // The officer for hire: one woman, worth every coin.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${SERIF}`;
  ctx.fillStyle = C.red;
  ctx.fillText('Quartermaster Brin Tal', 448, 380);
  ctx.font = `400 13px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText('-6% prices, steadier morale.', 448, 400);
  ctx.font = `italic 400 13px ${SERIF}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText('Twenty years on this quay.', 448, 420);
  ctx.restore();
  if (p.officer) {
    button(ctx, 700, 396, 128, 30, 'HIRED ✓', false);
  } else {
    button(ctx, 700, 396, 128, 30, 'Hire · 300g', p.gold >= 300);
  }

  // ---- CONTRACT BOARD ----
  panel(ctx, L.contracts.x, L.contracts.y, L.contracts.w, L.contracts.h);
  sectionTitle(ctx, 448, 490, 'CONTRACT BOARD', `${state.contracts.length}/2 signed`);
  CONTRACTS.forEach((c, i) => {
    const y = 508 + i * 56;
    const signed = state.contracts.find((x) => x.id === c.id);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `700 14px ${SERIF}`;
    ctx.fillStyle = C.red;
    ctx.fillText(c.name, 448, y + 18);
    ctx.font = `400 12px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText(`${c.desc} — ${c.reward} doubloons.`, 448, y + 38);
    ctx.restore();
    if (signed) {
      button(ctx, 740, y + 6, 92, 32, `${signed.have}/${signed.need}`, false);
    } else {
      button(ctx, 740, y + 6, 92, 32, 'Sign', state.contracts.length < 2);
    }
  });

  // ---- SHIPYARD · REFIT ----
  panel(ctx, L.shipyard.x, L.shipyard.y, L.shipyard.w, L.shipyard.h);
  sectionTitle(ctx, 880, 208, 'SHIPYARD · REFIT');
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 14px ${SERIF}`;
  ctx.fillStyle = C.ink;
  ctx.fillText('THE RED JACKDAW · Frigate — yours', 880, 234);
  bar(ctx, 880, 244, 240, 12, p.hull / p.hullMax, p.hull < 140 ? C.red : '#7fae3a');
  ctx.font = `400 13px ${SANS}`;
  ctx.fillText(`Hull ${Math.ceil(p.hull)}/${p.hullMax}`, 1130, 254);
  ctx.restore();
  REFITS.forEach((r, i) => {
    const y = 288 + i * 66;
    const lvl = refitLevel(state, r.id);
    const maxed = lvl >= r.max;
    const afford = p.gold >= r.price;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `700 15px ${SANS}`;
    ctx.fillStyle = C.ink;
    ctx.fillText(r.name, 880, y + 20);
    ctx.font = `400 12px ${SANS}`;
    ctx.fillStyle = C.inkSoft;
    ctx.fillText(r.desc, 880, y + 40);
    ctx.font = `700 13px ${SANS}`;
    ctx.fillStyle = C.red;
    ctx.fillText('●'.repeat(lvl) + '○'.repeat(r.max - lvl), 880, y + 58);
    ctx.restore();
    button(ctx, 1140, y + 12, 108, 30, maxed ? 'MAX' : `${r.price}g`, !maxed && afford);
  });
  const rc = repairCost(state);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${SANS}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(`Repair hull & canvas: ${rc}`, 880, 588);
  ctx.font = `italic 400 13px ${SERIF}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText('Tar and sawdust — she will be ready by dawn.', 880, 640);
  ctx.restore();
  button(ctx, 1140, 570, 108, 30, rc <= 0 ? 'SOUND' : `Pay ${rc}g`, rc > 0 && p.gold >= rc);

  // Footer: the tip, and how to sail.
  ctx.save();
  ctx.fillStyle = 'rgba(30,22,14,0.82)';
  ctx.fillRect(0, 740, W, 60);
  ctx.font = `400 14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText(port.blurb, 640, 763);
  ctx.fillText('F or Enter — set sail for the next waters', 640, 785);
  ctx.restore();
}

// Handle a click inside the harbour. Returns true when a button was hit.
export function harbourClick(state, id) {
  if (id === 'setsail') {
    setSail(state);
    return true;
  }
  if (id.startsWith('buy-')) return buyGood(state, id.slice(4));
  if (id.startsWith('sell-')) return sellGood(state, id.slice(5)) > 0;
  if (id === 'hire1') return hireCrew(state, 1);
  if (id === 'hire10') return hireCrew(state, 10);
  if (id === 'officer') return hireOfficer(state);
  if (id.startsWith('sign-')) return signContract(state, CONTRACTS[Number(id.slice(5))].id);
  if (id.startsWith('refit-')) return buyRefit(state, REFITS[Number(id.slice(6))].id);
  if (id === 'repair') return buyRepair(state);
  return false;
}
