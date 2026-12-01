// BROADSIDE BAY — every sound is made, never loaded: WebAudio only.
// Cannon booms, splashes, coin chimes and a wave horn, all synthesized.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function noiseBuffer(duration) {
  const len = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function playNoise({ duration, filterFreq, type = 'lowpass', gain = 0.5, sweepTo = null }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(duration);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(filterFreq, t);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + duration);
}

function playTone({ freq, endFreq = null, duration, type = 'sine', gain = 0.3, delay = 0 }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

export function playCannon() {
  if (!ensureAudio()) return;
  playNoise({ duration: 0.5, filterFreq: 900, sweepTo: 120, gain: 0.7 });
  playTone({ freq: 90, endFreq: 38, duration: 0.4, type: 'sine', gain: 0.6 });
}

export function playEnemyCannon() {
  if (!ensureAudio()) return;
  playNoise({ duration: 0.4, filterFreq: 700, sweepTo: 110, gain: 0.35 });
  playTone({ freq: 75, endFreq: 34, duration: 0.35, type: 'sine', gain: 0.3 });
}

export function playHit() {
  if (!ensureAudio()) return;
  playTone({ freq: 320, endFreq: 180, duration: 0.12, type: 'square', gain: 0.18 });
  playNoise({ duration: 0.15, filterFreq: 2400, type: 'bandpass', gain: 0.25 });
}

export function playSplash() {
  if (!ensureAudio()) return;
  playNoise({ duration: 0.35, filterFreq: 1400, sweepTo: 300, type: 'bandpass', gain: 0.3 });
}

export function playPickup() {
  if (!ensureAudio()) return;
  playTone({ freq: 880, duration: 0.09, type: 'triangle', gain: 0.22 });
  playTone({ freq: 1318, duration: 0.14, type: 'triangle', gain: 0.2, delay: 0.08 });
}

export function playHorn() {
  if (!ensureAudio()) return;
  playTone({ freq: 196, endFreq: 220, duration: 0.7, type: 'sawtooth', gain: 0.12 });
  playTone({ freq: 294, endFreq: 330, duration: 0.7, type: 'sawtooth', gain: 0.08, delay: 0.05 });
}

export function playSink() {
  if (!ensureAudio()) return;
  playNoise({ duration: 1.1, filterFreq: 500, sweepTo: 60, gain: 0.5 });
  playTone({ freq: 160, endFreq: 40, duration: 0.9, type: 'sine', gain: 0.4 });
}

export function playVictory() {
  if (!ensureAudio()) return;
  [523, 659, 784, 1046].forEach((f, i) => playTone({ freq: f, duration: 0.3, type: 'triangle', gain: 0.22, delay: i * 0.14 }));
}

export function playDefeat() {
  if (!ensureAudio()) return;
  [392, 330, 262, 196].forEach((f, i) => playTone({ freq: f, duration: 0.35, type: 'triangle', gain: 0.2, delay: i * 0.16 }));
}
