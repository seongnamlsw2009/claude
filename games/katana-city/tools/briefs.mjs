// Writes the stage briefs: three districts of ONE burning future city, read from the user's two reference pictures
// (a crimson sky of lit smoke; a central spire ringed by an elevated loop; dark towers striped with violet-white neon
// and violet holo billboards; elevated highways; fire at every tower's foot; ships with blue-white lights; dark rubble
// in front). Scene: 4 frames wide, places are shares of the scene.
//   node tools/briefs.mjs   then   refkit.mjs plan --brief briefs/<name>.json --out plans/<name>.json
import fs from 'node:fs';

const F = 4;                           // frames wide
const fx = (x) => x / F;              // a share of one frame -> a share of the scene
const LEDGES = [[0.62, 0.75, 0.16], [0.95, 0.63, 0.14], [1.55, 0.75, 0.18], [1.85, 0.63, 0.12], [2.45, 0.75, 0.16], [2.75, 0.63, 0.14], [3.25, 0.75, 0.16]];

/**
 * @param {number} seed
 * @param {{ spire: number, spireTop: number, towers: number, highway: number, sky: string, haze: string }} o
 */
function district(seed, o) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const shapes = [], lamps = [];
  // ---- sky: crimson, darkest at the top; banks of smoke lit from the fires below (back plane, drifting)
  shapes.push({ id: 'sky', plane: 'sky', box: [0, 0, 1, 0.9], tone: o.sky, form: 'flat' });
  for (let i = 0; i < 12; i++) shapes.push({ id: `smoke${i + 1}`, plane: 'back', group: 'smoke', kind: 'ellipse',
    box: [fx(i * 0.36 - 0.2 + rnd() * 0.2), -0.04 + rnd() * 0.26, fx(0.3 + rnd() * 0.6), 0.1 + rnd() * 0.16], tone: ['#2a0e12', '#3a1418', '#4a1a1a'][i % 3], form: 'relief',
    edge: { kind: 'scallop', amp: 0.025, cell: 0.045 }, pattern: { kind: 'clumps', cell: 0.05 } });
  // ---- back: the distant city and the central spire
  const pts = [[0, 0.9]]; let x = 0;
  while (x < 1) { const w = fx(0.03 + rnd() * 0.06), h = 0.42 + rnd() * 0.3; pts.push([x, h], [Math.min(1, x + w), h]); x += w; }
  pts.push([1, 0.9]);
  shapes.push({ id: 'distant', plane: 'back', outline: pts, tone: '#2a1218', form: 'relief', pattern: { kind: 'panels', cell: 0.04 } });
  const c = o.spire, k = o.spireTop;
  shapes.push({ id: 'spire', plane: 'far', tone: '#1c1016', form: { kind: 'plane', yaw: 20, ridged: { along: 'v', period: 0.05, profile: 'step' } }, pattern: { kind: 'panels', cell: 0.04 },
    outline: [[c - fx(0.07), 0.9], [c - fx(0.07), k + 0.42], [c - fx(0.05), k + 0.42], [c - fx(0.05), k + 0.26], [c - fx(0.034), k + 0.26], [c - fx(0.034), k + 0.12], [c - fx(0.014), k + 0.12], [c, k],
      [c + fx(0.014), k + 0.12], [c + fx(0.034), k + 0.12], [c + fx(0.034), k + 0.26], [c + fx(0.05), k + 0.26], [c + fx(0.05), k + 0.42], [c + fx(0.07), k + 0.42], [c + fx(0.07), 0.9]] });
  for (let i = 0; i < 5; i++) shapes.push({ id: `spireStrip${i + 1}`, plane: 'far', role: 'light', group: 'strip', box: [c + fx(-0.04 + i * 0.02), k + 0.16 + (i % 2) * 0.1, fx(0.004), 0.1 + (i % 3) * 0.05], tone: '#d8ccff', emis: 95, form: 'flat' });
  // ---- far: the dense skyline, its windows, neon strips and billboards
  const fpts = [[0, 0.9]]; x = 0;
  while (x < 1) { const w = fx(0.05 + rnd() * 0.09), h = 0.3 + rnd() * 0.34; fpts.push([x, h], [Math.min(1, x + w), h]); x += w; }
  fpts.push([1, 0.9]);
  shapes.push({ id: 'skyline', plane: 'far', outline: fpts, tone: '#1a0c12', form: { kind: 'plane', yaw: -15, ridged: { along: 'v', period: 0.04, profile: 'step' } }, pattern: { kind: 'panels', cell: 0.05 } });
  for (let i = 0; i < 22; i++) shapes.push({ id: `win${i + 1}`, plane: 'far', role: 'light', group: 'window', box: [fx(0.06 + i * 0.178 + rnd() * 0.06), 0.5 + rnd() * 0.3, fx(0.006 + rnd() * 0.016), 0.012 + rnd() * 0.03], tone: i % 3 ? '#ffa850' : '#ff7a30', emis: 70 + (i % 4) * 10, form: 'flat' });
  for (let i = 0; i < 12; i++) shapes.push({ id: `strip${i + 1}`, plane: 'far', role: 'light', group: 'strip', box: [fx(0.15 + i * 0.32 + rnd() * 0.1), 0.42 + rnd() * 0.2, fx(0.004), 0.07 + rnd() * 0.08], tone: '#cfc4ff', emis: 90, form: 'flat' });
  for (let i = 0; i < 5; i++) shapes.push({ id: `fboard${i + 1}`, plane: 'far', role: 'light', group: 'billboard', box: [fx(0.4 + i * 0.78 + rnd() * 0.15), 0.45 + rnd() * 0.15, fx(0.035), 0.07], tone: '#7a62ff', emis: 90, form: 'flat' });
  // ---- mid: the big towers with billboards and neon, the elevated highway on its pillars
  for (let i = 0; i < o.towers; i++) {
    const tx = 0.1 + i * (3.7 / o.towers) + rnd() * 0.15, w = 0.16 + rnd() * 0.08, top = 0.1 + rnd() * 0.2;
    shapes.push({ id: `tower${i + 1}`, plane: 'mid', group: 'tower', box: [fx(tx), top, fx(w), 0.9 - top], tone: '#1e161c', form: { kind: 'plane', yaw: 25, ridged: { along: 'v', period: 0.05, profile: 'step' } }, pattern: { kind: 'panels', cell: 0.05 }, edge: { kind: 'chip', amp: 0.015, cell: 0.05 } });
    shapes.push({ id: `board${i + 1}`, plane: 'mid', role: 'light', group: 'billboard', box: [fx(tx + w * 0.22), top + 0.08 + rnd() * 0.1, fx(w * 0.5), 0.13], tone: '#7a62ff', emis: 95, form: 'flat' });
    shapes.push({ id: `mstrip${i + 1}a`, plane: 'mid', role: 'light', group: 'strip', box: [fx(tx + w * 0.08), top + 0.05, fx(0.005), 0.22 + rnd() * 0.15], tone: '#e0d8ff', emis: 95, form: 'flat' });
    shapes.push({ id: `mstrip${i + 1}b`, plane: 'mid', role: 'light', group: 'strip', box: [fx(tx + w * 0.86), top + 0.3, fx(0.005), 0.15 + rnd() * 0.12], tone: '#e0d8ff', emis: 95, form: 'flat' });
    lamps.push({ x: fx(tx + w * 0.47), y: top + 0.14, plane: 'mid', color: '#8a6aff', radius: 0.22 });
    lamps.push({ x: fx(tx + w * 0.5), y: 0.84, plane: 'mid', color: '#ff7a2a', radius: 0.42 });
  }
  shapes.push({ id: 'highway', plane: 'mid', box: [0, o.highway, 1, 0.03], tone: '#2a1e24', form: { kind: 'plane', pitch: 30 }, pattern: { kind: 'panels', cell: 0.03 } });
  for (let i = 0; i < 9; i++) shapes.push({ id: `pillar${i + 1}`, plane: 'mid', group: 'pillar', box: [fx(0.2 + i * 0.44), o.highway + 0.03, fx(0.025), 0.87 - o.highway], tone: '#22181e', form: { kind: 'round', of: 'cylinder' } });
  // ---- play: the street, steel catwalks, wrecks, a violet holo sign
  shapes.push({ id: 'ground', plane: 'play', box: [0, 0.88, 1, 0.12], tone: '#3c3640', form: 'flat', pattern: { kind: 'courses', cell: 0.03 }, cast: 'slab' });
  LEDGES.forEach(([lx, y, w], i) => shapes.push({ id: `ledge${i + 1}`, plane: 'play', box: [fx(lx), y, fx(w), 0.03], cast: 'slab', group: 'ledge', form: 'flat', pattern: { kind: 'panels', cell: 0.04 }, tone: '#5a5262' }));
  shapes.push({ id: 'car1', plane: 'play', box: [fx(0.4), 0.82, fx(0.12), 0.06], tone: '#4a3a3e', form: 'relief', group: 'car' });
  shapes.push({ id: 'car2', plane: 'play', box: [fx(2.15), 0.81, fx(0.14), 0.07], tone: '#3e3640', form: 'relief', group: 'car' });
  shapes.push({ id: 'holo', plane: 'play', role: 'light', box: [fx(1.3), 0.5, fx(0.06), 0.05], tone: '#8a72ff', emis: 110, form: 'flat' });
  shapes.push({ id: 'holopost', plane: 'play', box: [fx(1.325), 0.55, fx(0.01), 0.33], tone: '#3a3444', form: 'flat' });
  lamps.push({ x: fx(1.33), y: 0.53, plane: 'play', color: '#8a72ff', radius: 0.35 });
  // ---- fore: dark rubble along the foot of the frame
  for (let i = 0; i < 9; i++) {
    const rx = i * 0.47 + rnd() * 0.2, rw = 0.1 + rnd() * 0.1, ry = 0.93 + rnd() * 0.03;
    shapes.push({ id: `rubble${i + 1}`, plane: 'fore', group: 'rubble', outline: [[fx(rx), 1.0], [fx(rx + rw * 0.15), ry + 0.01], [fx(rx + rw * 0.4), ry], [fx(rx + rw * 0.55), ry + 0.02], [fx(rx + rw * 0.8), ry - 0.005], [fx(rx + rw), 1.0]], tone: i & 1 ? '#140c10' : '#1c1216', form: 'relief' });
  }
  return { size: [480, 270], scene: [F, 1], start: [0.06, 1], planes: ['mid', 'far', 'back'], backdrop: true, motion: [], seed,
    shapes,
    light: { key: { azimuth: 250, elevation: 30, behind: true, color: '#ff8a4a', intensity: 1.1 }, fill: { near: 0.3, far: 0.4 }, haze: { color: o.haze, from: 0.08, to: 0.4 }, lamps, mirrors: [] },
    regions: [{ name: 'ground', box: [0, 0.88, 0.25, 0.12], shape: 'ground' }] };
}

fs.mkdirSync('briefs', { recursive: true });
const D = {
  city: district(11, { spire: 0.5, spireTop: 0.04, towers: 6, highway: 0.56, sky: '#5a1418', haze: '#7a2220' }),        // 외곽 폐허
  loop: district(23, { spire: 0.42, spireTop: 0.0, towers: 7, highway: 0.5, sky: '#52141c', haze: '#74202a' }),        // 고가 순환로
  spire: district(37, { spire: 0.62, spireTop: -0.06, towers: 8, highway: 0.6, sky: '#4a1222', haze: '#6e1e34' }),     // 중앙 첨탑
};
for (const [n, b] of Object.entries(D)) fs.writeFileSync(`briefs/${n}.json`, JSON.stringify(b, null, 1));
for (const old of ['forest', 'desert']) { try { fs.rmSync(`briefs/${old}.json`); } catch { /* gone */ } }
