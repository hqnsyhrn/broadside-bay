// BROADSIDE BAY — the moving sea.
// The painted sea backdrop is a still painting, so the water itself gets
// a wave layer on top of it: sine crests with foam that drift with the
// wind, and a slow undulating swell underneath. The ships already bob on
// this swell — they bob at 1.4 rad/s, and the crests run at the same
// 1.4 rad/s — so the sea and the ships read as one water, not a picture
// with boats pasted on it. Cheap for Canvas 2D: a few sine curves and
// drifting foam streaks, no particle storm. Pure functions where the
// motion lives, so the tests can check the sea actually moves.

import { WINDS } from './config.js';

// The crest line's height at x, time t, row r — a sine that runs with the
// swell. Deterministic in (x, t, r): the same time always draws the same
// sea, and a different time always draws a different one.
export function waveCrestY(x, t, row) {
  return Math.sin(x * 0.012 + t * 1.4 + row * 1.7) * 7;
}

// A foam streak's place on the water: it drifts downwind and bobs on the
// swell. Deterministic in (i, t, windAngle) — the streaks are fixed
// seeds, the wind and the clock move them.
export function foamDrift(i, t, windAngle) {
  const W = 1280;
  const TOP = 340;
  const BAND = 300; // the sea the streaks drift in
  const speed = 26; // px/s downwind
  const baseX = (i * 173 + 61) % W;
  const baseY = TOP + ((i * 97 + 40) % BAND);
  const dx = Math.cos(windAngle) * speed * t;
  const dy = Math.sin(windAngle) * speed * t;
  const x = (((baseX + dx) % W) + W) % W;
  const y = TOP + ((((baseY - TOP) + dy) % BAND) + BAND) % BAND + Math.sin(t * 1.4 + i * 1.3) * 3;
  return { x, y };
}

// Draw the moving sea over a painted backdrop, inside rect (canvas px).
// strength scales the crest height and the foam alpha — the battle runs
// it full, the chart runs it lighter so the chart stays readable.
export function drawWaves(ctx, rect, wind, t, strength = 1) {
  const { x, y, w, h } = rect;
  ctx.save();
  // Slow swell: two wide, faint bands that breathe with the sea.
  for (let s = 0; s < 2; s++) {
    const yy = y + h * (0.3 + s * 0.4) + Math.sin(t * 0.3 + s * 2.1) * 12;
    ctx.strokeStyle = `rgba(255,255,255,${0.06 * strength})`;
    ctx.lineWidth = 26;
    ctx.beginPath();
    for (let px = x; px <= x + w; px += 24) {
      const py = yy + Math.sin(px * 0.004 + t * 0.3 + s * 1.9) * 10;
      if (px === x) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Crest rows: sine lines that run with the swell, bright enough to read
  // as waves on the painting.
  ctx.strokeStyle = `rgba(255,255,255,${0.32 * strength})`;
  ctx.lineWidth = 2.5;
  for (let row = 0; row < 4; row++) {
    const cy = y + h * (0.18 + row * 0.22);
    ctx.beginPath();
    for (let px = x; px <= x + w; px += 16) {
      const py = cy + waveCrestY(px, t, row);
      if (px === x) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Foam streaks drifting downwind, each a short dash along the wind.
  ctx.strokeStyle = `rgba(255,255,255,${0.42 * strength})`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const p = foamDrift(i, t, wind.angle);
    if (p.x < x || p.x > x + w || p.y < y || p.y > y + h) continue;
    const ux = Math.cos(wind.angle);
    const uy = Math.sin(wind.angle);
    ctx.beginPath();
    ctx.moveTo(p.x - ux * 10, p.y - uy * 10);
    ctx.lineTo(p.x + ux * 10, p.y + uy * 10);
    ctx.stroke();
  }
  ctx.restore();
}

// The wind object the waves need — the same wind the battle sails by.
export function seaWind(state) {
  return WINDS[state.wind.index];
}
