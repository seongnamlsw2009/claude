// Writes the three stage briefs (words only -> brief JSON). Scene: 4 frames wide, places are shares of the scene.
import fs from 'node:fs';
let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const F = 4;                           // frames wide
const fx = (x) => x / F;              // a share of one frame -> a share of the scene
function skyline(y0, yTop, n, wMin, wMax, step) {   // a stepped outline of towers / trees along the whole scene
  const pts = [[0, y0]]; let x = 0;
  while (x < 1) { const w = fx(wMin + rnd() * (wMax - wMin)); const h = yTop + rnd() * (y0 - yTop) * 0.7;
    pts.push([x, h]); if (step) pts.push([Math.min(1, x + w), h]); x += w; }
  pts.push([1, pts[pts.length - 1][1]], [1, y0]); return pts;
}
function wavy(y0, yTop, amp, n) { const pts = [[0, y0]]; for (let i = 0; i <= n; i++) { const x = i / n; pts.push([x, yTop + Math.sin(i * 1.7) * amp * 0.5 + Math.sin(i * 0.6 + 1) * amp * 0.5]); } pts.push([1, y0]); return pts; }
const ledges = (ys) => ys.map(([x, y, w], i) => ({ id: `ledge${i + 1}`, plane: 'play', box: [fx(x), y, fx(w), 0.03], cast: 'slab', group: 'ledge', form: 'flat', pattern: { kind: 'panels', cell: 0.04 } }));
const LEDGES = [[0.62, 0.72, 0.16], [0.95, 0.6, 0.14], [1.55, 0.72, 0.18], [1.85, 0.62, 0.12], [2.45, 0.72, 0.16], [2.75, 0.6, 0.14], [3.25, 0.72, 0.16]];
const base = { size: [480, 270], scene: [F, 1], start: [0.06, 1], planes: ['mid', 'far'], backdrop: true, motion: [] };

const city = { ...base, seed: 11,
  shapes: [
    { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.9], tone: '#8a3420', form: 'flat' },
    ...[0.05, 0.6, 1.3, 2.0, 2.7, 3.3].map((x, i) => ({ id: `smoke${i + 1}`, plane: 'far', group: 'smoke', kind: 'ellipse', box: [fx(x), 0.06 + rnd() * 0.12, fx(0.5 + rnd() * 0.3), 0.16 + rnd() * 0.08], tone: i & 1 ? '#3a1c1c' : '#4a2420', form: 'relief', pattern: { kind: 'clumps', cell: 0.06 } })),
    { id: 'skyline', plane: 'far', outline: skyline(0.9, 0.22, 0, 0.05, 0.12, true), tone: '#2a1820', form: 'relief', pattern: { kind: 'panels', cell: 0.05 } },
    ...Array.from({ length: 26 }, (_, i) => ({ id: `win${i + 1}`, plane: 'far', role: 'light', group: 'window', box: [fx(0.07 + i * 0.148 + rnd() * 0.05), 0.45 + rnd() * 0.35, fx(0.006 + rnd() * 0.018), 0.012 + rnd() * 0.03], tone: i % 3 ? '#ffb050' : '#ff7a30', emis: 70 + (i % 4) * 10, form: 'flat' })),
    ...[0.1, 0.9, 1.7, 2.5, 3.3].map((x, i) => ({ id: `tower${i + 1}`, plane: 'mid', group: 'tower', box: [fx(x + rnd() * 0.15), 0.18 + rnd() * 0.16, fx(0.16 + rnd() * 0.08), 0.75], tone: '#3e3038', form: { kind: 'plane', pitch: 0, yaw: 25, ridged: { along: 'v', period: 0.05, profile: 'step' } }, pattern: { kind: 'panels', cell: 0.05 }, edge: { kind: 'chip', amp: 0.02, cell: 0.05 } })),
    ...[0.22, 1.05, 1.86, 2.68, 3.45].map((x, i) => ({ id: `fire${i + 1}`, plane: 'mid', role: 'light', group: 'fire', box: [fx(x), 0.3 + rnd() * 0.1, fx(0.05), 0.05], tone: '#ff8a2a', emis: 120, form: 'flat' })),
    { id: 'ground', plane: 'play', box: [0, 0.88, 1, 0.12], tone: '#4a4650', form: 'flat', pattern: { kind: 'courses', cell: 0.03 }, cast: 'slab' },
    ...ledges(LEDGES).map((l) => ({ ...l, tone: '#6a6470' })),
    { id: 'car1', plane: 'play', box: [fx(0.4), 0.82, fx(0.12), 0.06], tone: '#6a4a3e', form: 'relief', group: 'car' },
    { id: 'car2', plane: 'play', box: [fx(2.15), 0.81, fx(0.14), 0.07], tone: '#5a4a4a', form: 'relief', group: 'car' },
    { id: 'neon', plane: 'play', role: 'light', box: [fx(1.3), 0.5, fx(0.06), 0.04], tone: '#40e8e0', emis: 110, form: 'flat' },
    { id: 'neonpost', plane: 'play', box: [fx(1.325), 0.54, fx(0.01), 0.34], tone: '#504a58', form: 'flat' },
  ],
  light: { key: { azimuth: 60, elevation: 35, color: '#ff9a5a', intensity: 0.9 }, fill: { near: 0.36, far: 0.5 }, haze: { color: '#8a3a2a', from: 0.15, to: 0.6 },
    lamps: [ ...[0.245, 1.075, 1.885, 2.705, 3.475].map((x) => ({ x: fx(x), y: 0.36, plane: 'mid', color: '#ff8a2a', radius: 0.4 })),
      { x: fx(1.33), y: 0.52, plane: 'play', color: '#40e8e0', radius: 0.35 } ], mirrors: [] },
  regions: [{ name: 'ground', box: [0, 0.88, 0.25, 0.12], shape: 'ground' }],
};

const forest = { ...base, seed: 23,
  shapes: [
    { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.9], tone: '#1e3a3a', form: 'flat' },
    { id: 'canopy', plane: 'far', outline: wavy(0.9, 0.3, 0.12, 40), tone: '#28483e', form: 'relief', pattern: { kind: 'clumps', cell: 0.04 } },
    ...[0.08, 0.55, 1.0, 1.5, 2.0, 2.45, 2.95, 3.5].map((x, i) => ({ id: `trunk${i + 1}`, plane: 'mid', group: 'trunk', box: [fx(x + rnd() * 0.1), 0, fx(0.07 + rnd() * 0.04), 0.9], tone: '#4a4438', form: { kind: 'round', of: 'cylinder' }, pattern: { kind: 'streaks', cell: 0.03 } })),
    ...[0.3, 1.25, 2.25, 3.2].map((x, i) => ({ id: `gear${i + 1}`, plane: 'mid', group: 'gear', kind: 'ellipse', box: [fx(x), 0.35 + rnd() * 0.2, fx(0.12), 0.21], tone: '#8a7a58', form: { kind: 'round', of: 'cylinder' }, pattern: { kind: 'none' }, edge: { kind: 'step', amp: 0.025, cell: 0.03 } })),
    ...[0.18, 0.78, 1.38, 2.18, 2.78, 3.38].map((x, i) => ({ id: `node${i + 1}`, plane: 'mid', role: 'light', group: 'node', box: [fx(x), 0.45 + rnd() * 0.2, fx(0.025), 0.025], tone: '#6aff9a', emis: 110, form: 'flat' })),
    { id: 'ground', plane: 'play', box: [0, 0.88, 1, 0.12], tone: '#3e5038', form: 'flat', pattern: { kind: 'clumps', cell: 0.03 }, cast: 'slab' },
    ...ledges(LEDGES).map((l) => ({ ...l, tone: '#806e58' })),
    { id: 'pipe', plane: 'play', box: [fx(1.1), 0.8, fx(0.3), 0.08], tone: '#6a6050', form: { kind: 'round', of: 'cylinderX' } },
  ],
  light: { key: { azimuth: 110, elevation: 55, color: '#c8ffd8', intensity: 0.8 }, fill: { near: 0.38, far: 0.5 }, haze: { color: '#4a8a78', from: 0.15, to: 0.6 },
    lamps: [0.18, 0.78, 1.38, 2.18, 2.78, 3.38].map((x) => ({ x: fx(x + 0.012), y: 0.55, plane: 'mid', color: '#6aff9a', radius: 0.3 })), mirrors: [] },
  regions: [{ name: 'ground', box: [0, 0.88, 0.25, 0.12], shape: 'ground' }],
};

const desert = { ...base, seed: 37,
  shapes: [
    { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.9], tone: '#e8a870', form: 'flat' },
    ...[0.1, 0.9, 1.8, 2.6, 3.4].map((x, i) => ({ id: `dust${i + 1}`, plane: 'far', group: 'dust', kind: 'ellipse', box: [fx(x), 0.1 + rnd() * 0.15, fx(0.6 + rnd() * 0.3), 0.1 + rnd() * 0.06], tone: '#f0c494', form: 'relief', pattern: { kind: 'streaks', cell: 0.06 } })),
    { id: 'dunes', plane: 'far', outline: wavy(0.9, 0.55, 0.12, 24), tone: '#c88a5a', form: 'relief', pattern: { kind: 'streaks', cell: 0.04 } },
    ...[0.2, 1.1, 2.0, 2.9].map((x, i) => ({ id: `hulk${i + 1}`, plane: 'mid', group: 'hulk', outline: [[fx(x), 0.9], [fx(x + 0.04), 0.45 + rnd() * 0.1], [fx(x + 0.14), 0.38 + rnd() * 0.1], [fx(x + 0.22), 0.5], [fx(x + 0.26), 0.9]], tone: '#8a6450', form: { kind: 'plane', pitch: 0, yaw: -25, ridged: { along: 'v', period: 0.06, profile: 'step' } }, pattern: { kind: 'panels', cell: 0.05 }, edge: { kind: 'chip', amp: 0.02, cell: 0.05 } })),
    ...[0.6, 1.6, 2.5, 3.5].map((x, i) => ({ id: `pylon${i + 1}`, plane: 'mid', group: 'pylon', box: [fx(x), 0.3 + rnd() * 0.1, fx(0.03), 0.6], tone: '#7a5848', form: { kind: 'round', of: 'cylinder' } })),
    ...[0.615, 1.615, 2.515, 3.515].map((x, i) => ({ id: `beacon${i + 1}`, plane: 'mid', role: 'light', group: 'beacon', box: [fx(x), 0.28, fx(0.02), 0.025], tone: '#ff4a3a', emis: 110, form: 'flat' })),
    { id: 'ground', plane: 'play', box: [0, 0.88, 1, 0.12], tone: '#c8a070', form: 'flat', pattern: { kind: 'streaks', cell: 0.03 }, cast: 'slab' },
    ...ledges(LEDGES).map((l) => ({ ...l, tone: '#7a5a44' })),
    { id: 'rock1', plane: 'play', box: [fx(0.45), 0.8, fx(0.1), 0.08], tone: '#a07a58', form: 'relief', group: 'rock' },
    { id: 'rock2', plane: 'play', box: [fx(2.2), 0.79, fx(0.12), 0.09], tone: '#9a7454', form: 'relief', group: 'rock' },
  ],
  light: { key: { azimuth: 140, elevation: 50, color: '#fff0d0', intensity: 1.2 }, fill: { near: 0.45, far: 0.6 }, haze: { color: '#f0c090', from: 0.15, to: 0.6 },
    lamps: [0.625, 1.625, 2.525, 3.525].map((x) => ({ x: fx(x), y: 0.29, plane: 'mid', color: '#ff4a3a', radius: 0.2 })), mirrors: [] },
  regions: [{ name: 'ground', box: [0, 0.88, 0.25, 0.12], shape: 'ground' }],
};
fs.mkdirSync('briefs', { recursive: true });
for (const [n, b] of Object.entries({ city, forest, desert })) fs.writeFileSync(`briefs/${n}.json`, JSON.stringify(b, null, 1));
