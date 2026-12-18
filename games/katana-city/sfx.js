// @ts-check
// Tiny procedural sound effects (Web Audio): no files. Silent until the first key or touch unlocks audio.
/** @type {AudioContext | null} */
let ctx = null;
let muted = false;
const unlock = () => {
  if (ctx || typeof AudioContext === 'undefined') return;
  try { ctx = new AudioContext(); } catch { ctx = null; }
};
if (typeof addEventListener === 'function') { addEventListener('keydown', unlock, { once: false }); addEventListener('pointerdown', unlock, { once: false }); }

/** noise burst through a band-pass: a swish, a hit, a crash @param {number} dur @param {number} f0 @param {number} f1 @param {number} gain */
function noise(dur, f0, f1, gain) {
  if (!ctx || muted) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(f0, ctx.currentTime); bp.frequency.exponentialRampToValueAtTime(f1, ctx.currentTime + dur);
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(bp).connect(g).connect(ctx.destination); src.start();
}
/** a square / saw tone sliding from f0 to f1 @param {OscillatorType} type @param {number} dur @param {number} f0 @param {number} f1 @param {number} gain @param {number} [at] */
function tone(type, dur, f0, f1, gain, at = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  slash() { noise(0.12, 4000, 900, 0.25); },
  hit() { noise(0.08, 1800, 600, 0.35); tone('square', 0.06, 320, 120, 0.06); },
  crit() { noise(0.1, 2600, 500, 0.4); tone('square', 0.12, 880, 220, 0.08); },
  kill() { noise(0.35, 900, 120, 0.4); tone('sawtooth', 0.3, 200, 40, 0.08); },
  hurt() { tone('sawtooth', 0.2, 220, 70, 0.12); },
  levelUp() { [523, 659, 784, 1047].forEach((f, i) => tone('square', 0.14, f, f, 0.07, i * 0.09)); },
  blip() { tone('square', 0.05, 1320, 1320, 0.05); tone('square', 0.06, 1760, 1760, 0.05, 0.05); },
  skill() { [659, 988, 1319].forEach((f, i) => tone('triangle', 0.2, f, f, 0.1, i * 0.1)); },
  spin() { noise(0.3, 6000, 600, 0.3); },
  dash() { noise(0.18, 1500, 5000, 0.25); },
  bolt() { tone('sawtooth', 0.25, 1400, 200, 0.07); noise(0.2, 5000, 2000, 0.12); },
  shoot() { tone('square', 0.08, 900, 300, 0.04); },
  slam() { noise(0.5, 300, 60, 0.6); tone('sine', 0.4, 90, 30, 0.3); },
  boss() { tone('sawtooth', 0.7, 110, 55, 0.12); tone('sawtooth', 0.7, 113, 56, 0.12); },
  clear() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone('square', 0.16, f, f, 0.07, i * 0.12)); },
  /** @param {boolean} on */ mute(on) { muted = on; },
};
