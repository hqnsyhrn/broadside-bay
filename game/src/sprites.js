// BROADSIDE BAY — painted sprites: chroma-keyed ships and the painted sea.
// The ship images are oil paintings on flat pure green (#00FF00). At load,
// green-dominant pixels are keyed out, the fringe is cleaned, and any green
// spill on the ship itself is pulled back. A magenta (#FF00FF) background is
// keyed the same way as a fallback. If neither key colour is found, the image
// is faded out with an oval mask so it never shows a hard rectangle.

const KEY_GREEN = { r: 0, g: 255, b: 0 };
const KEY_MAGENTA = { r: 255, g: 0, b: 255 };

export const SPRITE_FILES = {
  player: 'assets/media-generation-player-frigate-0-e5c29815-4fee-4ea7-8d8d-b3b2693825cc.webp',
  brig: 'assets/media-generation-enemy-brigantine-0-e0d695a6-9acd-4190-a805-b1b5ec191c8a.webp',
  boss: 'assets/media-generation-boss-galleon-0-e4f84eb8-5176-4fd7-957f-c031045c4da5.webp',
  sea: 'assets/media-generation-sea-backdrop-0-cd16a0b1-b892-4106-b5fd-b87c565f6a3b.webp',
  harbour: 'assets/media-generation-harbour-scene-0-7c90126c-c912-412c-b95d-b7b0d5041df4.webp',
};

function isKeyPixel(r, g, b, key) {
  if (key === KEY_GREEN) return g > 110 && g > r + 45 && g > b + 45;
  return r > 200 && b > 200 && g < 110;
}

function keyOut(source, key) {
  const w = source.width;
  const h = source.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const alpha = new Uint8Array(w * h);
  let keyed = 0;
  for (let i = 0; i < w * h; i++) {
    const r = d[i * 4];
    const g = d[i * 4 + 1];
    const b = d[i * 4 + 2];
    if (isKeyPixel(r, g, b, key)) {
      alpha[i] = 0;
      keyed++;
    } else {
      alpha[i] = 255;
    }
  }
  // Fringe pass: pixels touching a keyed pixel get a soft edge, and any green
  // spill left on the ship (reflected green in pale sails) is pulled back.
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (alpha[i] === 0) { out[i] = 0; continue; }
      let touchesKey = false;
      for (let dy = -1; dy <= 1 && !touchesKey; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          if (alpha[ny * w + nx] === 0) { touchesKey = true; break; }
        }
      }
      const p = i * 4;
      // Spill suppression: green may never outrun red and blue on the ship.
      if (d[p + 1] > d[p] + 20 && d[p + 1] > d[p + 2] + 20) {
        d[p + 1] = Math.max(d[p], d[p + 2]);
      }
      out[i] = touchesKey ? 128 : 255;
    }
  }
  for (let i = 0; i < w * h; i++) d[i * 4 + 3] = out[i];
  ctx.putImageData(img, 0, 0);
  return { canvas, keyed, total: w * h };
}

function ovalFade(source) {
  const w = source.width;
  const h = source.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const cx = w / 2;
  const cy = h / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - cx) / (w * 0.52);
      const ny = (y - cy) / (h * 0.52);
      const dist = Math.sqrt(nx * nx + ny * ny);
      const a = dist >= 1 ? 0 : dist > 0.85 ? Math.round(255 * (1 - dist) / 0.15) : 255;
      d[(y * w + x) * 4 + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, keyed: 0, total: w * h };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`cannot load ${src}`));
    img.src = src;
  });
}

export async function loadSprites() {
  const sprites = {};
  for (const [name, file] of Object.entries(SPRITE_FILES)) {
    const img = await loadImage(file);
    if (name === 'sea' || name === 'harbour') {
      sprites[name] = img;
      continue;
    }
    const green = keyOut(img, KEY_GREEN);
    if (green.keyed > green.total * 0.05) {
      sprites[name] = green.canvas;
    } else {
      const magenta = keyOut(img, KEY_MAGENTA);
      sprites[name] = magenta.keyed > magenta.total * 0.05 ? magenta.canvas : ovalFade(img).canvas;
    }
  }
  return sprites;
}

// Draw a ship sprite at (x, waterY) facing left, heeled and bobbing.
// width is the on-screen width; the sprite's own aspect sets the height.
export function drawShip(ctx, sprite, x, waterY, width, facing, t, opts = {}) {
  const h = width * (sprite.height / sprite.width);
  const bob = Math.sin(t * 1.4 + (opts.phase || 0)) * 4;
  const heel = (opts.heel || 0) + Math.sin(t * 0.9 + (opts.phase || 0)) * 0.02;
  // Soft shadow ellipse on the water just under the hull.
  ctx.save();
  ctx.fillStyle = 'rgba(8,42,54,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, waterY + 6, width * 0.46, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, waterY + bob);
  ctx.rotate(heel);
  ctx.scale(facing, 1);
  // The hull bottom sits about 0.92 of the image height; draw so it rests
  // just below the waterline.
  ctx.drawImage(sprite, -width / 2, -h * 0.90, width, h);
  ctx.restore();
}
