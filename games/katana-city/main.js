// @ts-check
// 카타나 : 네온 폐허 — a side-scrolling katana action game on pixelcore.
//
// Three stages (plans/*.json, written from briefs/*.json by tools/briefs.mjs): three districts of one burning future
// city (the outskirts, the elevated loop, the central spire), read from the user's two reference pictures. Each plan is the picture AND the collision (its play-plane slabs). The hero is the
// figure kit's biped with a katana drawn from its near hand; robots, bolts, slashes and sparks are drawn each frame
// with the batch (lit by the scene's light) and fx (after light). Progression lives in state.js, the Korean HUD,
// menus and touch buttons in ui.js (DOM over the canvas).
//
//   ?demo=1       autopilot: walks right, swings at whatever is near, fights the boss (recordings, checks)
//   ?stage=1..3   start on that stage (skips the title)
import cityPlan from './plans/city.json' with { type: 'json' };
import loopPlan from './plans/loop.json' with { type: 'json' };
import spirePlan from './plans/spire.json' with { type: 'json' };
import {
  createApp, STEP, setFrame, withUrlEnv, bakeScene, blockoutScene, planGrid, planShapeBox, Z, FACE_MIN_H,
  rampFrom, buildPalette, registerPalette, hexToLinear, makeStyle, font, FONT_BOLD,
  shapeMask, shapeFn, formRelief, formPlane, patternOf, paintSurface, shapeOf, formOf, materialOf,
  createTilemap, createMoverWorld, createPlatformer, createPilot, createVirtualInput, createCamera, createHero,
  createWind, createLife, createLamp, createCollider, liveFromLayer,
} from './engine/pixelcore.js';
import * as G from './state.js';
import { createUi } from './ui.js';
import { sfx } from './sfx.js';

const PLANS = [cityPlan, loopPlan, spirePlan];
const [W, H] = cityPlan.size, S = setFrame(W, H), px = S.px;

// ---- palette ramps for what is drawn each frame (dark → light) ---------------------------------------------------
const SKIN = rampFrom([0x2c1810, 0x6e4030, 0xb07858, 0xdcaa84, 0xf6dcc0], 6);
const TOP = rampFrom([0x1e2a4a, 0x34508a, 0x5a7cc0, 0x9ab8ea], 6);        // a steel-blue coat: it stands off red, teal and sand
const LEGS = rampFrom([0x182238, 0x2c3c5e, 0x4a6290], 5);   // dark navy trousers: cool against the warm street
const SCARF = rampFrom([0x4a0a14, 0xb01e2e, 0xff5a5a], 5);                 // the red scarf: the hero's accent
const HAIR = rampFrom([0x08080c, 0x1c1c28, 0x343448], 5);
const STEEL = [0x5a5878, 0xa4a0c8, 0xe4dcff, 0xfaf8ff];                     // the blade: a violet-white edge
const ROBOT = rampFrom([0x0c0b10, 0x1c1a22, 0x302c38, 0x4c4656, 0x746c80], 6);   // black armour
const EYE = [0xff2a2a, 0xff8a4a, 0xffd04a, 0x8a72ff];
const FX = [0xffffff, 0xe4dcff, 0xa48aff, 0xffe070, 0xff9a3a, 0xff3a2a, 0x8ab8ff];
const STAGE_EYE = [0xff2a2a, 0xff2a2a, 0xff2a2a];
const STAGE_METAL = [ROBOT, ROBOT, ROBOT];

// ---- the three stages, built on first use -------------------------------------------------------------------------
const AH = px(26), HERO_H = AH >= 20 && AH < FACE_MIN_H + 2 ? FACE_MIN_H + 2 : AH;
const END = Math.ceil(HERO_H / 2);

/** @type {any[]} */
const BUILT = [];
/** @param {number} i */
function stage(i) {
  if (BUILT[i]) return BUILT[i];
  const plan = PLANS[i];
  const PLAY = (plan.planes.find((/** @type {any} */ p) => p.depth === 0 && p.name !== 'sky') ?? {}).name;
  const isSlab = (/** @type {any} */ s) => s.plane === PLAY && s.material?.cast === 'slab' && s.figure !== true;
  const B = blockoutScene(plan, { view: [W, H], figures: false });
  const ART = blockoutScene({ ...plan, shapes: plan.shapes.filter((/** @type {any} */ s) => !isSlab(s)) }, { view: [W, H], figures: false, paint: { shapeOf, formOf, materialOf, paintSurface } });
  const GRID = planGrid(plan, [W, H], { slopes: true });
  const ground = plan.shapes.find((/** @type {any} */ s) => s.id === 'ground');
  const GROUND = plan.palette.ramps[ground.material.ramp];
  const ledge = plan.shapes.find((/** @type {any} */ s) => s.id === 'ledge1');
  const LEDGE = plan.palette.ramps[ledge.material.ramp];
  const GBODY = Math.min(GROUND.length - 2, Math.max(1, ground.material.body ?? GROUND.length >> 1));
  registerPalette(G.STAGES[i].id,
    buildPalette({ colors: B.colors, ramps: [SKIN, TOP, LEGS, SCARF, HAIR, STEEL, STAGE_METAL[i], EYE, FX] }));
  const ENV = withUrlEnv(B.stack.apply({ ...B.env, palette: G.STAGES[i].id, areas: [], bloom: { halo: 0 }, lights: { dither: 0.02 } }));
  const LIGHTS = B.lamps.map((l, k) => {
    const [w, h] = B.layerBox[l.layer], on = [0, 0];
    for (const s of /** @type {any[]} */ (plan.shapes)) {
      const b = B.layerOf[s.plane] === l.layer && !s.figure && planShapeBox(s.shape), u = b && l.x / w - b[0], v = b && l.y / h - b[1];
      if (b && u >= 0 && u <= b[2] && v >= 0 && v <= b[3]) on[/light|opening/.test(s.role) ? 0 : 1]++;
    }
    return { name: `lamp${k + 1}`, ...l, color: hexToLinear(l.color), kind: 'point', intensity: 1, ...(on[0] && on[1] ? { soft: true, intensity: 0.3 } : {}) };
  });
  let RAIL_Y = 240;
  /** the ground and the ledges, from the grid's own tiles @type {import('./engine/world/bake.js').StageDef} */
  const groundStage = {
    name: 'ground', paint(ctx) {
      const P = ctx.layers.surface, s = /** @type {NonNullable<typeof ctx.surface>} */ (ctx.surface), seed = ctx.seed;
      const groundTop = Math.round(GRID.pxH * 0.88) - 4;
      const isGround = (/** @type {number} */ y) => y >= groundTop;
      const body = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && isGround(y) ? 1 : 0));
      const ledges = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && !isGround(y) ? 1 : 0));
      const crust = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && s.up[y * s.w + x] <= 2 ? 1 : 0));
      paintSurface(P, body, formRelief({ surface: s, round: px(8), bumps: [[0.02 / S.k, S.len(9)], [0.06 / S.k, S.len(4)]], seed }),
        { ramp: GROUND, body: GBODY, pattern: patternOf('courses', { cell: [px(46), px(7)], seed: seed + 1 }), wear: 0.35, occ: 255, seed: seed + 1 }, { z: Z.SURFACE });
      paintSurface(P, ledges, formRelief({ surface: s, round: px(3), bumps: [[0.02 / S.k, S.len(5)]], seed: seed + 3 }),
        { ramp: LEDGE, body: Math.max(1, (LEDGE.length >> 1)), pattern: patternOf('panels', { cell: [px(16), px(8)], seed: seed + 4 }), wear: 0.25, occ: 255, seed: seed + 4 }, { z: Z.SURFACE });
      paintSurface(P, crust, formPlane({ pitch: 60 }), { ramp: GROUND, body: GBODY + 1, occ: 255 }, { z: Z.SURFACE, ztest: false });
      // a broken guard rail along the street, behind the actors (the reference's ruined balcony)
      const top = RAIL_Y, gaps = (/** @type {number} */ x) => ((x / 96) | 0) % 5 === 3 && x % 96 > 30;
      const rail = shapeFn(0, top - 15, s.w, 15, (x, y) => (gaps(x) ? 0 : (y === top - 15 || y === top - 14 || y === top - 8 || x % 24 < 2) ? 1 : 0));
      paintSurface(P, rail, formPlane({ pitch: 0 }), { ramp: LEDGE, body: 1, occ: 0 }, { z: 0.5 });
    },
  };
  const MAP = createTilemap(GRID, { inset: END });
  const HERO = createHero({ H: HERO_H, skin: SKIN, top: TOP, legs: LEGS, hair: HAIR, brow: LEGS[0], outline: 0x07070c, head: 0.32, z: Z.HERO,
    name: 'hero', face: true, cloth: { joint: 'neck', ramp: SCARF, n: 7 }, ground: (x, y) => MAP.groundBelow(x, y - 2, H) });
  /** the first standing place at or after column x @param {number} x */
  const standAt = (x) => {
    for (let e = (END >> 3) + 1, tx = Math.max(e, Math.min(GRID.w - 1 - e, x >> 3)); tx < GRID.w - e; tx++)
      for (let ty = GRID.h - 1; ty > 0; ty--) if (GRID.kinds[ty * GRID.w + tx] === 1 && GRID.kinds[(ty - 1) * GRID.w + tx] === 0) return [tx * 8 + 4, ty * 8];
    return [x, GRID.pxH - 8];
  };
  RAIL_Y = standAt(Math.round(B.start[0]))[1];
  let baked = null;
  const st = { i, plan, B, ART, GRID, MAP, ENV, LIGHTS, HERO, standAt, palette: G.STAGES[i].id,
    get baked() { return baked ??= bakeScene({ grid: GRID, layers: B.stack.layers, stages: [groundStage, ...ART.stages], view: [W, H], size: B.size, seed: B.seed }); } };
  BUILT[i] = st;
  return st;
}

// ---- progression ----------------------------------------------------------------------------------------------
const DOM = typeof document !== 'undefined' && typeof document.body?.append === 'function' && typeof matchMedia === 'function';
const params = new URLSearchParams(globalThis.location?.search ?? '');
const DEMO = params.get('demo') === '1';
let SAVE = (!DEMO && G.load()) || G.fresh();
const URL_STAGE = Number(params.get('stage') || 0);
if (URL_STAGE >= 1 && URL_STAGE <= 3) SAVE.stage = URL_STAGE - 1;

// ---- small helpers ----------------------------------------------------------------------------------------------
let seedN = 12345;
const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => (v < a ? a : v > b ? b : v);
const overlap = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/** enemy kinds: base numbers at stage 1; each stage and each loop scales them */
const KINDS = {
  walker: { hp: 34, dmg: 10, xp: 12, w: 12, h: 24, speed: 38 },
  drone: { hp: 20, dmg: 8, xp: 9, w: 12, h: 9, speed: 60 },
  gunner: { hp: 26, dmg: 9, xp: 11, w: 14, h: 18, speed: 0 },
  boss: { hp: 420, dmg: 16, xp: 160, w: 30, h: 62, speed: 46 },
};
/** spawn groups along a 1920 px stage: [x, kinds…] */
const WAVES = [
  [330, 'walker', 'drone'], [560, 'walker', 'gunner', 'walker'], [800, 'drone', 'drone', 'walker'],
  [1040, 'gunner', 'walker', 'walker'], [1260, 'drone', 'walker', 'gunner', 'drone'], [1480, 'walker', 'walker', 'drone', 'gunner'],
];

// ---- the running game --------------------------------------------------------------------------------------------
/** @param {any} app @param {number} si */
function createSim(app, si) {
  const T = stage(si), { GRID, MAP, HERO, B } = T;
  const [sx, sy] = T.standAt(Math.round(B.start[0]));
  const BOSS_X = GRID.pxW - 150, ARENA_L = GRID.pxW - 480;
  const cam = createCamera({ viewW: W, viewH: H, seed: B.seed });
  const scale = (1 + 0.6 * si) * (1 + 0.8 * SAVE.loops);
  const IDLE = createVirtualInput(app.input.actions ?? ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'skill1', 'skill2']);
  const sim = {
    cam, si, done: false, dead: false, t: 0,
    world: /** @type {any} */ (null), ctl: /** @type {any} */ (null), pilot: /** @type {any} */ (null), life: /** @type {any} */ (null), wind: /** @type {any} */ (null),
    p: { hp: 0, mp: 0, d: G.derived(SAVE), iframes: 0, swing: 0, swingCd: 0, swingId: 0, combo: 0, dash: 0, spin: 0, hurt: 0, stage: si, cd: /** @type {Record<string, number>} */ ({}), boss: /** @type {any} */ (null) },
    /** @type {any[]} */ foes: [], /** @type {any[]} */ shots: [], /** @type {any[]} */ waves: [], /** @type {any[]} */ sparks: [], /** @type {any[]} */ nums: [], /** @type {any[]} */ trail: [], /** @type {any[]} */ zaps: [],
    bossSpawned: false, bossDown: 0,
    reset() {
      seedN = 12345 + si * 977;
      sim.world = createMoverWorld(MAP);
      sim.ctl = createPlatformer(sim.world, sx - 4, sy - 16, { onEvent: (/** @type {string} */ type, /** @type {any} */ e) => app.events.emit(type, e) });
      Object.assign(sim.ctl.feel, { JUMP_SPEED: 300, RUN_MAX: sim.p.d.speed });
      sim.pilot = createPilot(sim.ctl, [{ to: GRID.pxW - 60 }], {});
      sim.done = false; sim.dead = false; sim.t = 0;
      const d = sim.p.d = G.derived(SAVE);
      Object.assign(sim.p, { hp: d.maxHp, mp: d.maxMp, iframes: 0, swing: 0, swingCd: 0, combo: 0, dash: 0, spin: 0, hurt: 0, cd: {}, boss: null });
      sim.foes.length = 0; sim.shots.length = 0; sim.sparks.length = 0; sim.nums.length = 0; sim.trail.length = 0; sim.zaps.length = 0;
      sim.waves = WAVES.map(([x, ...kinds]) => ({ x: /** @type {number} */ (x), kinds, spawned: false }));
      sim.bossSpawned = false; sim.bossDown = 0;
      HERO.reset(sim.ctl.anim.x, sim.ctl.anim.y, 1);
      sim.wind = createWind({ x: S.len(10), gust: S.len(16), seed: B.seed });
      T.ENV.areas.length = 0;
      sim.life = createLife({ wind: sim.wind, events: app.events, collider: createCollider({ tilemap: MAP }), view: [W, H], seed: B.seed, layers: B.stack });
      for (const [k, l] of B.lamps.entries()) {
        const plane = B.stack.planes.find((p) => p.name === l.layer);
        const { name, color, intensity, soft } = T.LIGHTS[k];
        sim.life.add(createLamp({ x: l.x, y: l.y, color, intensity, soft, radius: l.radius, model: l.color === 0xff7a2a ? 'fire' : 'steady', important: k === 0, name, ...(plane ? { plane } : {}) }));
      }
      cam.setScene({ pxW: GRID.pxW, pxH: GRID.pxH });
      cam.snap(sim.ctl.body);
    },
    /** stats changed in the menu: keep the hp / mp share, take the new speed */
    restat() {
      const old = sim.p.d, d = sim.p.d = G.derived(SAVE);
      sim.p.hp = Math.min(d.maxHp, sim.p.hp + (d.maxHp - old.maxHp)); sim.p.mp = Math.min(d.maxMp, sim.p.mp + (d.maxMp - old.maxMp));
      sim.ctl.feel.RUN_MAX = d.speed;
    },
    /** @param {string} kind @param {number} x @param {number} [y] */
    spawn(kind, x, y) {
      const K = /** @type {any} */ (KINDS)[kind], boss = kind === 'boss';
      const gy = MAP.groundBelow(x, 40, H) || GRID.pxH * 0.88;
      const f = { kind, boss, x, y: kind === 'drone' ? gy - 60 - rnd() * 30 : (y ?? gy), vy: 0, hp: K.hp * scale, maxHp: K.hp * scale, dmg: K.dmg * scale, xp: Math.round(K.xp * (1 + 0.5 * si) * (1 + 0.5 * SAVE.loops)),
        w: K.w, h: K.h, speed: K.speed, face: -1, t: rnd() * 3, state: 'move', st: 0, cd: 1 + rnd(), flash: 0, hitBy: -1, dead: 0, phase: rnd() * 6, base: 0 };
      f.base = f.y;
      sim.foes.push(f);
      if (boss) { sfx.boss(); sim.p.boss = { name: G.STAGES[si].boss, hp: f.hp, maxHp: f.maxHp }; cam.addTrauma(0.6); ui.toast(`⚠ ${G.STAGES[si].boss} 출현!`); }
      return f;
    },
    /** @param {any} f @param {number} dmg @param {{ crit?: boolean, chain?: boolean, kx?: number }} [o] */
    hurtFoe(f, dmg, o = {}) {
      if (f.dead) return;
      const real = Math.round(dmg * (0.9 + rnd() * 0.2));
      f.hp -= real; f.flash = 0.06;
      if (!f.boss && o.kx) f.x += o.kx;
      sim.nums.push({ x: f.x, y: f.y - f.h - 4, t: 0, text: String(real), color: o.crit ? 0xffe070 : o.chain ? 0x7cf0ff : 0xffffff, big: !!o.crit });
      for (let k = 0; k < (o.crit ? 10 : 5); k++) sim.sparks.push({ x: f.x, y: f.y - f.h * 0.5, vx: (rnd() - 0.5) * 160, vy: -rnd() * 120, t: 0.3 + rnd() * 0.2, c: o.chain ? FX[2] : FX[3 + (k & 1)] });
      cam.addTrauma(o.crit ? 0.25 : 0.12);
      if (o.crit) sfx.crit(); else sfx.hit();
      if (o.crit && !o.chain && G.hasSkill(SAVE, 'luk')) {           // 행운의 일격: the crit jumps to two foes nearby
        const near = sim.foes.filter((g) => g !== f && !g.dead && Math.abs(g.x - f.x) < 110 && Math.abs(g.y - f.y) < 80).slice(0, 2);
        for (const g of near) { sim.zaps.push({ x0: f.x, y0: f.y - f.h / 2, x1: g.x, y1: g.y - g.h / 2, t: 0.18 }); sim.hurtFoe(g, dmg * 0.6, { chain: true }); }
      }
      if (f.hp <= 0) {
        f.dead = 0.5; sfx.kill();
        SAVE.kills++;
        const xp = Math.round(f.xp * sim.p.d.xpMul);
        const ups = G.gainXp(SAVE, xp);
        sim.nums.push({ x: f.x, y: f.y - f.h - 14, t: 0, text: `+${xp} XP`, color: 0x7cf0c8, big: false });
        for (let k = 0; k < 16; k++) sim.sparks.push({ x: f.x, y: f.y - f.h * 0.5, vx: (rnd() - 0.5) * 220, vy: -rnd() * 200, t: 0.4 + rnd() * 0.4, c: FX[3 + (k % 3)] });
        cam.addTrauma(f.boss ? 1 : 0.3);
        if (ups) { sfx.levelUp(); const d = sim.p.d = G.derived(SAVE); sim.p.hp = d.maxHp; sim.p.mp = d.maxMp; ui.toast(`레벨 업! Lv ${SAVE.level} — 스킬 포인트 +${ups}`); }
        if (f.boss) { sim.p.boss = null; sim.bossDown = 2.2; }
        G.save(SAVE);
      } else if (f.boss && sim.p.boss) sim.p.boss.hp = f.hp;
    },
    /** @param {number} dmg @param {number} fromX */
    hurtHero(dmg, fromX) {
      const p = sim.p;
      if (p.iframes > 0 || p.dash > 0 || sim.dead || DEMO) return;
      const real = Math.max(1, Math.round(dmg - p.d.def));
      p.hp -= real; p.iframes = 0.9; p.hurt = 0.2; sfx.hurt();
      const dir = sim.ctl.anim.x < fromX ? -1 : 1;
      sim.ctl.vx = dir * 170; sim.ctl.vy = -170;
      sim.nums.push({ x: sim.ctl.anim.x, y: sim.ctl.anim.y - HERO_H - 4, t: 0, text: `-${real}`, color: 0xff5a5a, big: false });
      cam.addTrauma(0.5);
      if (p.hp <= 0) { sim.dead = true; G.save(SAVE); setTimeout(() => ui.show('dead'), 600); }
    },
    /** One fixed tick. @param {number} dt @param {any} input */
    step(dt, input) {
      const { world, ctl, pilot, life, wind, p } = sim;
      sim.t += dt;
      // the autopilot fights: it swings at what is near and holds still to finish a boss
      let inp = input;
      if (DEMO) {
        pilot.update(dt);
        const near = sim.foes.find((f) => !f.dead && Math.abs(f.x - ctl.anim.x) < 34 && f.y > ctl.anim.y - (f.boss ? 90 : 30));
        IDLE.set('attack', !!near && (sim.t * 60 | 0) % 4 < 2);
        const hx0 = ctl.anim.x, fc = ctl.anim.facing;
        IDLE.set('right', !near || near.x > hx0 + 20 || (near.x > hx0 + 3 && fc < 0)); IDLE.set('left', !!near && (near.x < hx0 - 20 || (near.x < hx0 - 3 && fc > 0)));
        IDLE.set('jump', !near && pilot.input.down('jump'));
        IDLE.update(); inp = IDLE;
      }
      if (!sim.dead) {
        world.update(dt);
        if (p.dash > 0) { p.dash -= dt; ctl.vx = ctl.facing * 430; ctl.vy = Math.min(ctl.vy, 0); }
        ctl.update(dt, sim.dead ? IDLE : inp);
        if (sim.bossSpawned && ctl.body.x < ARENA_L) { ctl.body.x = ARENA_L; ctl.vx = Math.max(0, ctl.vx); }
        if (ctl.body.y > GRID.pxH + px(40)) { ctl.place(sx - 4, sy - 16); sim.hurtHero(15, ctl.anim.x - 1); }
      }
      const A = ctl.anim, hx = A.x, hy = A.y;
      // regeneration, cooldowns
      p.mp = Math.min(p.d.maxMp, p.mp + p.d.mpRegen * dt);
      if (p.d.hpRegen && !sim.dead) p.hp = Math.min(p.d.maxHp, p.hp + p.d.maxHp * p.d.hpRegen * dt);
      for (const k in p.cd) p.cd[k] = Math.max(0, p.cd[k] - dt);
      p.iframes = Math.max(0, p.iframes - dt); p.hurt = Math.max(0, p.hurt - dt);
      p.swingCd = Math.max(0, p.swingCd - dt);
      // ---- the katana ----
      if (!sim.dead) {
        if (inp.pressed('attack') && p.swingCd <= 0) { p.swing = 0.2; p.swingCd = p.d.swing; p.swingId++; p.combo ^= 1; sfx.slash(); }
        if (inp.pressed('skill1') && G.hasSkill(SAVE, 'str') && !p.cd.spin && p.mp >= G.SKILLS.str.mp) {
          p.mp -= G.SKILLS.str.mp; p.cd.spin = G.SKILLS.str.cd; p.spin = 0.36; p.swingId++; sfx.spin();
          for (const f of sim.foes) if (!f.dead && Math.abs(f.x - hx) < 46 && Math.abs((f.y - f.h / 2) - (hy - 10)) < 40) sim.hurtFoe(f, p.d.atk * 1.9, { crit: rnd() < p.d.crit, kx: Math.sign(f.x - hx) * 10 });
          cam.addTrauma(0.3);
        }
        if (inp.pressed('dash') && G.hasSkill(SAVE, 'agi') && !p.cd.dash && p.mp >= G.SKILLS.agi.mp) {
          p.mp -= G.SKILLS.agi.mp; p.cd.dash = G.SKILLS.agi.cd; p.dash = 0.17; p.swingId++; sfx.dash(); p.iframes = Math.max(p.iframes, 0.3);
        }
        if (inp.pressed('skill2') && G.hasSkill(SAVE, 'int') && !p.cd.bolt && p.mp >= G.SKILLS.int.mp) {
          p.mp -= G.SKILLS.int.mp; p.cd.bolt = G.SKILLS.int.cd; sfx.bolt();
          sim.shots.push({ hero: true, x: hx + A.facing * 10, y: hy - 12, vx: A.facing * 250, vy: 0, t: 1.4, dmg: p.d.power * 1.6, hit: new Set() });
        }
      }
      if (p.swing > 0) {
        const k = 1 - p.swing / 0.2;
        if (k < 0.65) {
          const box = [A.facing > 0 ? hx - 4 : hx - 30, hy - 26, 34, 30];
          for (const f of sim.foes) if (!f.dead && f.hitBy !== p.swingId && overlap(box, [f.x - f.w / 2, f.y - f.h, f.w, f.h])) {
            f.hitBy = p.swingId; const crit = rnd() < p.d.crit; sim.hurtFoe(f, p.d.atk * (crit ? 2 : 1), { crit, kx: A.facing * 5 });
          }
        }
        p.swing -= dt;
      }
      if (p.dash > 0) {
        for (const f of sim.foes) if (!f.dead && f.hitBy !== p.swingId && Math.abs(f.x - hx) < 22 && Math.abs(f.y - f.h / 2 - (hy - 10)) < 26) {
          f.hitBy = p.swingId; const crit = rnd() < p.d.crit; sim.hurtFoe(f, p.d.atk * 1.5 * (crit ? 2 : 1), { crit });
        }
      }
      p.spin = Math.max(0, p.spin - dt);
      // ---- spawning ----
      for (const w of sim.waves) if (!w.spawned && hx > w.x - 260) {
        w.spawned = true;
        w.kinds.forEach((k, n) => sim.spawn(k, Math.min(GRID.pxW - 40, w.x + n * 34 + (n & 1 ? 10 : 0))));
      }
      if (!sim.bossSpawned && hx > ARENA_L + 40) { sim.bossSpawned = true; sim.spawn('boss', BOSS_X); }
      // ---- robots ----
      const hero = [hx - 4, hy - 18, 8, 18];
      for (const f of sim.foes) {
        f.t += dt; f.flash = Math.max(0, f.flash - dt);
        if (f.dead) { f.dead -= dt; continue; }
        const dx = hx - f.x, adx = Math.abs(dx);
        f.face = dx < 0 ? -1 : 1;
        if (f.kind === 'walker') {
          if (f.state === 'move') {
            if (adx > 18) { f.x += f.face * f.speed * dt; f.phase += dt * 8; }
            f.cd -= dt;
            if (adx < 24 && Math.abs(hy - f.y) < 20 && f.cd <= 0) { f.state = 'wind'; f.st = 0.45; }
          } else if (f.state === 'wind') { f.st -= dt; if (f.st <= 0) { f.state = 'hit'; f.st = 0.18; } }
          else if (f.state === 'hit') {
            if (overlap(hero, [f.face > 0 ? f.x : f.x - 22, f.y - 20, 22, 18])) sim.hurtHero(f.dmg, f.x);
            f.st -= dt; if (f.st <= 0) { f.state = 'move'; f.cd = 1 + rnd(); }
          }
          const gy = MAP.groundBelow(f.x, f.y - 8, 40); if (gy === gy) f.y = gy;
        } else if (f.kind === 'drone') {
          f.cd -= dt;
          if (f.state === 'move') {
            const tx = hx - f.face * 40, ty = hy - 46 + Math.sin(f.t * 2) * 8;
            f.x += clamp(tx - f.x, -f.speed * dt, f.speed * dt); f.y += clamp(ty - f.y, -40 * dt, 40 * dt);
            if (f.cd <= 0 && adx < 90) { f.state = 'wind'; f.st = 0.4; }
          } else if (f.state === 'wind') { f.st -= dt; if (f.st <= 0) { f.state = 'dive'; f.st = 0.5; f.vx = dx * 1.8; f.vy = (hy - 8 - f.y) * 1.8; } }
          else if (f.state === 'dive') {
            f.x += f.vx * dt; f.y += f.vy * dt; f.st -= dt;
            if (overlap(hero, [f.x - 6, f.y - 9, 12, 9])) sim.hurtHero(f.dmg, f.x);
            if (f.st <= 0) { f.state = 'move'; f.cd = 1.4 + rnd(); }
          }
        } else if (f.kind === 'gunner') {
          f.cd -= dt;
          if (f.cd <= 0 && adx < 260) {
            f.cd = 2.2 + rnd() * 0.6; sfx.shoot();
            const ang = Math.atan2(hy - 10 - (f.y - 14), dx);
            sim.shots.push({ hero: false, x: f.x + f.face * 8, y: f.y - 14, vx: Math.cos(ang) * 130, vy: Math.sin(ang) * 130, t: 2.5, dmg: f.dmg });
          }
          const gy = MAP.groundBelow(f.x, f.y - 8, 40); if (gy === gy) f.y = gy;
        } else if (f.kind === 'boss') {
          bossStep(f, dt, dx, adx, hx, hy, hero);
        }
        if (f.kind !== 'boss') f.x = clamp(f.x, 20, GRID.pxW - 20);
        if (f.kind !== 'drone' && f.kind !== 'boss' && f.state === 'move' && overlap(hero, [f.x - f.w / 2, f.y - f.h, f.w, f.h]) && f.kind === 'walker') sim.hurtHero(f.dmg * 0.5, f.x);
        if (f.kind === 'boss' && overlap(hero, [f.x - f.w / 2, f.y - f.h, f.w, f.h])) sim.hurtHero(f.dmg * 0.7, f.x);
      }
      for (let k = sim.foes.length - 1; k >= 0; k--) if (sim.foes[k].dead < 0) sim.foes.splice(k, 1);
      // ---- shots ----
      for (const s of sim.shots) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt;
        if (s.hero) { for (const f of sim.foes) if (!f.dead && !s.hit.has(f) && Math.abs(f.x - s.x) < f.w / 2 + 6 && s.y > f.y - f.h - 8 && s.y < f.y + 4) { s.hit.add(f); sim.hurtFoe(f, s.dmg, { chain: true }); } }
        else if (s.kind === 'wave') { if (A.grounded && Math.abs(s.x - hx) < 8) { sim.hurtHero(s.dmg, s.x - s.vx); s.t = 0; } }
        else if (overlap(hero, [s.x - 3, s.y - 3, 6, 6])) { sim.hurtHero(s.dmg, s.x - s.vx); s.t = 0; }
        if (!s.hero && s.kind !== 'wave' && MAP.rectSolid(s.x, s.y, 1, 1)) s.t = 0;
      }
      for (let k = sim.shots.length - 1; k >= 0; k--) if (sim.shots[k].t <= 0) sim.shots.splice(k, 1);
      for (const s of sim.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; s.t -= dt; }
      for (let k = sim.sparks.length - 1; k >= 0; k--) if (sim.sparks[k].t <= 0) sim.sparks.splice(k, 1);
      for (const n of sim.nums) n.t += dt;
      for (let k = sim.nums.length - 1; k >= 0; k--) if (sim.nums[k].t > 0.9) sim.nums.splice(k, 1);
      for (const z of sim.zaps) z.t -= dt;
      for (let k = sim.zaps.length - 1; k >= 0; k--) if (sim.zaps[k].t <= 0) sim.zaps.splice(k, 1);
      if (sim.bossDown > 0) { sim.bossDown -= dt; if (sim.bossDown <= 0 && !sim.done) { sim.done = true; stageClear(); } }
      // ---- the figure and the blade ----
      HERO.update(dt, A, wind.sample);
      poseBlade(A);
      life.actor(ctl.body, A.vx, A.vy);
      life.update(dt, cam);
      cam.update(dt, ctl.body);
    },
  };

  /** the boss: walks in, slams (a ground wave both ways: jump it), volleys bolts, charges */
  function bossStep(/** @type {any} */ f, /** @type {number} */ dt, /** @type {number} */ dx, /** @type {number} */ adx, /** @type {number} */ hx, /** @type {number} */ hy, /** @type {number[]} */ hero) {
    f.cd -= dt;
    const rage = f.hp < f.maxHp * 0.5 ? 1.35 : 1;
    if (f.state === 'move') {
      if (adx > 40) { f.x += f.face * f.speed * rage * dt; f.phase += dt * 5; }
      if (f.cd <= 0) { const r = rnd(); f.state = r < 0.4 ? 'slamWind' : r < 0.75 ? 'volley' : 'chargeWind'; f.st = 0.6 / rage; f.n = 0; }
    } else if (f.state === 'slamWind') { f.st -= dt; f.y = f.base - Math.sin(Math.min(1, 1 - f.st / 0.6) * Math.PI) * 18; if (f.st <= 0) { f.y = f.base; f.state = 'slam'; f.st = 0.4;
      for (const d of [-1, 1]) sim.shots.push({ hero: false, kind: 'wave', x: f.x + d * 16, y: f.base - 2, vx: d * 150 * rage, vy: 0, t: 2.2, dmg: f.dmg });
      cam.addTrauma(0.7); sfx.slam(); for (let k = 0; k < 18; k++) sim.sparks.push({ x: f.x + (rnd() - 0.5) * 40, y: f.base, vx: (rnd() - 0.5) * 200, vy: -rnd() * 160, t: 0.5, c: FX[4] }); } }
    else if (f.state === 'volley') {
      f.st -= dt;
      if (f.st <= 0) {
        const ang0 = Math.atan2(hy - 12 - (f.y - 48), dx);
        for (const a of [-0.25, 0, 0.25]) sim.shots.push({ hero: false, x: f.x + f.face * 14, y: f.y - 48, vx: Math.cos(ang0 + a) * 150, vy: Math.sin(ang0 + a) * 150, t: 3, dmg: f.dmg * 0.8 });
        f.n++; f.st = 0.35;
        if (f.n >= (rage > 1 ? 3 : 2)) { f.state = 'rest'; f.st = 0.8; }
      }
    } else if (f.state === 'chargeWind') { f.st -= dt; if (f.st <= 0) { f.state = 'charge'; f.st = 0.9; f.vx = f.face * 230 * rage; } }
    else if (f.state === 'charge') { f.x += f.vx * dt; f.phase += dt * 14; f.st -= dt; if (f.st <= 0 || f.x < ARENA_L + 30 || f.x > GRID.pxW - 40) { f.state = 'rest'; f.st = 0.9; cam.addTrauma(0.4); } }
    else if (f.state === 'slam' || f.state === 'rest') { f.st -= dt; if (f.st <= 0) { f.state = 'move'; f.cd = 1.2 + rnd() * 0.8; } }
    f.x = clamp(f.x, ARENA_L + 30, GRID.pxW - 40);
  }

  // the near hand holds the katana: in a swing it sweeps through an arc about the shoulder
  const TIP = new Float64Array(2), HAND = new Float64Array(2), SH = new Float64Array(2);
  const blade = { on: false, hx: 0, hy: 0, tx: 0, ty: 0 };
  function poseBlade(/** @type {any} */ A) {
    const R = HERO.R, J = R.J, p = sim.p, face = A.facing;
    let ang;
    if (p.spin > 0) ang = (1 - p.spin / 0.36) * Math.PI * 4 + Math.PI / 2;
    else if (p.swing > 0) { const k = Math.min(1, (1 - p.swing / 0.2) * 1.5), e = 1 - (1 - k) * (1 - k); ang = p.combo ? 2.1 - e * 3.0 : -0.9 + e * 3.0; }
    else if (p.dash > 0) ang = -0.15;
    else ang = NaN;
    if (ang === ang) {
      const shu = J.shU[0], shv = J.shV[0], r = HERO_H * 0.34;
      R.pose.hands[0] = shu + Math.cos(ang) * r; R.pose.hands[1] = shv + Math.sin(ang) * r;
      R.pose.hands[2] = shu + Math.cos(ang) * r * 0.7; R.pose.hands[3] = shv + Math.sin(ang) * r * 0.7;
      R.build();
      R.at(J.handU[0], J.handV[0], HAND);
      const L = HERO_H * 0.72;
      blade.on = true; blade.hx = HERO.x + HAND[0]; blade.hy = HERO.y + HAND[1];
      blade.tx = blade.hx + Math.cos(ang) * L * face; blade.ty = blade.hy - Math.sin(ang) * L;
      sim.trail.push({ x0: blade.hx, y0: blade.hy, x1: blade.tx, y1: blade.ty, t: 0.12 });
    } else {
      // at rest: held low behind, the edge trailing
      R.at(J.handU[0], J.handV[0], HAND);
      blade.on = true; blade.hx = HERO.x + HAND[0]; blade.hy = HERO.y + HAND[1];
      blade.tx = blade.hx - face * HERO_H * 0.62; blade.ty = blade.hy + HERO_H * 0.12;
    }
    for (const s of sim.trail) s.t -= STEP;
    while (sim.trail.length && sim.trail[0].t <= 0) sim.trail.shift();
  }
  sim.blade = blade;

  function stageClear() {
    sfx.clear();
    const last = si === G.STAGES.length - 1;
    SAVE.cleared = Math.max(SAVE.cleared, si + 1);
    if (last) { SAVE.stage = 0; SAVE.loops++; } else SAVE.stage = si + 1;
    G.save(SAVE);
    ui.clear(last ? '모든 스테이지 클리어!' : '스테이지 클리어!',
      last ? `기계 군단의 세 거점을 모두 무너뜨렸다.<br>Lv ${SAVE.level} · 처치 ${SAVE.kills}<br>다음 회차는 적이 더 강해진다.`
        : `${G.STAGES[si].boss} 격파!<br>다음: ${G.STAGES[si + 1].name}`, last);
    if (!DEMO) ui.show('clear');
  }

  sim.reset();
  return sim;
}

// ---- drawing --------------------------------------------------------------------------------------------------
const ST = {
  body: makeStyle({ z: Z.ACTOR, emis: 0, shade: 'bevel', occ: 0, outline: null }),
  round: makeStyle({ z: Z.ACTOR, emis: 0, shade: 'round', occ: 0, outline: null }),
  flat: makeStyle({ z: Z.ACTOR, emis: 0, shade: 'flat', occ: 0, outline: null }),
  eye: makeStyle({ z: Z.ACTOR - 0.004, emis: 200, shade: 'flat', occ: 0, outline: null }),
  hot: makeStyle({ z: Z.ACTOR - 0.004, emis: 255, shade: 'flat', occ: 0, outline: null }),
  flash: makeStyle({ z: Z.ACTOR - 0.002, emis: 160, shade: 'flat', occ: 0, outline: null }),
  blade: makeStyle({ z: Z.HERO - 0.006, emis: 40, shade: 'flat', occ: 0, outline: null }),
  hilt: makeStyle({ z: Z.HERO - 0.005, emis: 0, shade: 'flat', occ: 0, outline: null }),
};

/** a bipedal robot: legs, torso, head with a glowing eye; `s` scales it (the boss is the same body, larger) */
function drawMech(/** @type {any} */ b, /** @type {any} */ f, /** @type {number} */ s, /** @type {number[]} */ M, /** @type {number} */ eye) {
  const x = Math.round(f.x), y = Math.round(f.y), face = f.face, ph = f.phase, flash = f.flash > 0;
  const step = Math.round(Math.sin(ph) * 3 * s), lift = Math.round(Math.max(0, Math.cos(ph)) * 2 * s);
  const hipY = y - Math.round(11 * s), bob = Math.round(Math.abs(Math.sin(ph)) * s);
  b.style(flash ? ST.flash : ST.round);
  b.capsule(x - 2 * s, hipY - bob, x - 2 * s - step, y - lift, 2 * s, 1.6 * s, flash ? 0xffffff : M[1]);
  b.capsule(x + 2 * s, hipY - bob, x + 2 * s + step, y - (2 * s - lift), 2 * s, 1.6 * s, flash ? 0xffffff : M[2]);
  b.style(flash ? ST.flash : ST.body);
  b.rect(x - 3 * s - step - 1, y - 2, 6 * s, 2, flash ? 0xffffff : M[1]);
  b.rect(x + 3 * s + step - 2 * s, y - 2, 6 * s, 2, flash ? 0xffffff : M[1]);
  const ty = hipY - bob - Math.round(10 * s);
  b.rect(x - Math.round(6 * s), ty, Math.round(12 * s), Math.round(10 * s), flash ? 0xffffff : M[3]);
  b.rect(x - Math.round(5 * s), ty + Math.round(7 * s), Math.round(10 * s), Math.round(2 * s), flash ? 0xffffff : M[2]);
  // the arm: raised in the wind-up, thrust out in the hit
  const wind = f.state === 'wind' || f.state === 'slamWind' || f.state === 'chargeWind', hit = f.state === 'hit' || f.state === 'charge';
  const ax = x + face * Math.round((hit ? 13 : wind ? -2 : 6) * s), ay = ty + Math.round((wind ? -6 : hit ? 4 : 9) * s);
  b.style(flash ? ST.flash : ST.round);
  b.capsule(x + face * 4 * s, ty + 3 * s, ax, ay, 1.8 * s, 1.5 * s, flash ? 0xffffff : M[2]);
  b.style(flash ? ST.flash : ST.body);
  b.rect(ax - 2 * s, ay - 1 * s, 4 * s, 3 * s, flash ? 0xffffff : M[4]);
  const hy = ty - Math.round(6 * s);
  b.rect(x - Math.round(4 * s) + face, hy, Math.round(8 * s), Math.round(6 * s), flash ? 0xffffff : M[3]);
  b.style(wind ? ST.hot : ST.eye);
  b.rect(x + face * Math.round(2 * s) - (face < 0 ? Math.round(2 * s) : 0), hy + Math.round(2 * s), Math.max(2, Math.round(2.5 * s)), Math.max(1, Math.round(1.2 * s)), wind ? 0xffd04a : eye);
  if (s > 2) {   // the boss: the reference's mech with one red circular eye in its chest
    b.style(flash ? ST.flash : ST.body); b.circle(x, ty + Math.round(4.5 * s), Math.round(2.2 * s), M[1]);
    b.style(wind ? ST.hot : ST.eye); b.circle(x, ty + Math.round(4.5 * s), Math.round(1.3 * s), wind ? 0xffd04a : eye);
  }
}
function drawDrone(/** @type {any} */ b, /** @type {any} */ f, /** @type {number[]} */ M, /** @type {number} */ eye, /** @type {number} */ t) {
  // the reference's drone: a black core with a red eye between two ring rotors on short arms, legs hanging
  const x = Math.round(f.x), y = Math.round(f.y), flash = f.flash > 0, c = flash ? 0xffffff : M[3], wind = f.state === 'wind' || f.state === 'dive';
  b.style(flash ? ST.flash : ST.round);
  b.ellipse(x, y - 5, 4, 3, 0, c);
  b.style(flash ? ST.flash : ST.body);
  b.rect(x - 9, y - 7, 18, 1, M[2]);
  for (const sx of [-1, 1]) {
    const rx = x + sx * 10, ry = y - 8, spin = ((t * 20) | 0) & 1;
    b.line(rx - 5, ry, rx - 3, ry - 1, 1, M[4]); b.line(rx - 3, ry - 1, rx + 3, ry - 1, 1, M[4]); b.line(rx + 3, ry - 1, rx + 5, ry, 1, M[4]);
    b.line(rx - 5, ry, rx - 3, ry + 1, 1, M[3]); b.line(rx - 3, ry + 1, rx + 3, ry + 1, 1, M[3]); b.line(rx + 3, ry + 1, rx + 5, ry, 1, M[3]);
    b.rect(rx - 3 + spin * 4, ry, 2, 1, M[4]);
    b.line(x + sx * 3, y - 2, x + sx * 5, y + 2, 1, M[2]);
  }
  b.style(wind ? ST.hot : ST.eye);
  b.rect(x + f.face * 1 - 1, y - 6, 3, 2, wind ? 0xffd04a : eye);
}
function drawGunner(/** @type {any} */ b, /** @type {any} */ f, /** @type {number[]} */ M, /** @type {number} */ eye) {
  const x = Math.round(f.x), y = Math.round(f.y), face = f.face, flash = f.flash > 0, aim = f.cd < 0.5;
  b.style(flash ? ST.flash : ST.body);
  b.rect(x - 8, y - 5, 16, 5, flash ? 0xffffff : M[1]);
  for (let k = 0; k < 4; k++) b.rect(x - 7 + k * 4, y - 2, 2, 2, M[3]);
  b.rect(x - 6, y - 14, 12, 9, flash ? 0xffffff : M[3]);
  b.style(flash ? ST.flash : ST.round);
  b.circle(x, y - 15, 4, flash ? 0xffffff : M[2]);
  b.style(ST.body);
  b.line(x + face * 2, y - 15, x + face * 11, y - 15 - (aim ? 2 : 0), 2, M[4]);
  b.style(aim ? ST.hot : ST.eye);
  b.rect(x + face * 1 - 1, y - 17, 2, 2, aim ? 0xffd04a : eye);
}

// ---- the air of the burning city (all three districts): fire along every tower's foot, smoke, the spire's ring with
// traffic on it, ships crossing, glitching billboard emblems, cars on the highway, embers. Everything behind the play
// plane is placed in its own layer px (liveFromLayer) and given that plane's depth, so it scrolls with its layer.
const LP = { x: 0, y: 0 };
/** a whole-px hash noise in 0..1 @param {number} n */
const h01 = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
/** the plan's things the air needs, in layer px @param {any} T */
function airOf(T) {
  const B = T.B, plane = (/** @type {string} */ n) => B.stack.planes.find((/** @type {any} */ p) => p.name === B.layerOf[n]);
  const box = (/** @type {any} */ s) => { const b = planShapeBox(s.shape), [w, h] = B.layerBox[B.layerOf[s.plane]]; return [b[0] * w, b[1] * h, b[2] * w, b[3] * h]; };
  const shapes = /** @type {any[]} */ (T.plan.shapes);
  const spire = shapes.find((s) => s.id === 'spire'), hw = shapes.find((s) => s.id === 'highway');
  return {
    back: plane('back'), far: plane('far'), mid: plane('mid'), spirePl: plane(spire.plane),
    backW: B.layerBox[B.layerOf.back][0], midW: B.layerBox[B.layerOf.mid][0],
    spire: box(spire), highway: box(hw),
    towers: shapes.filter((s) => s.group === 'tower').map(box),
    boards: shapes.filter((s) => s.group === 'billboard').map((s) => ({ b: box(s), pl: plane(s.plane), k: h01(box(s)[0]) })),
  };
}
function atmosphere(/** @type {any} */ r, /** @type {any} */ T, /** @type {any} */ s, /** @type {number} */ si) {
  const fx = r.fx, cam = r.camera, t = s.t, held = Math.floor(t * 10), A = T.air ??= airOf(T);
  const seen = (/** @type {number} */ x, /** @type {number} */ m) => x > cam.x - m && x < cam.x + W + m;
  // the spire's ring: a dark band with a lit rim, traffic running round it
  // the fire glow along the horizon, behind every skyline: the light the dark towers stand against
  const bp = A.back;
  fx.style({ blend: 'add', lit: false, z: bp.z + 0.01 });
  for (let k = 0; k < 6; k++) fx.rect(Math.round(cam.x) - 2, Math.round(cam.y) + H - 40 - k * 18, W + 4, 18, k < 2 ? 0xff6a2a : 0xc8381c, 0.2 - k * 0.03);
  const [sx, sy, sw, sh] = A.spire, sp = A.spirePl;
  liveFromLayer(LP, sx + sw / 2, sy + sh * 0.34, sp.parallax ?? 1, cam);
  const RR = sw * 1.6;
  fx.style({ blend: 'alpha', lit: false, z: sp.z });
  fx.ring(LP.x, LP.y, RR, 3, 0x1a0e14, 0.95, 0.2);
  fx.style({ blend: 'add', lit: false, z: sp.z });
  fx.ring(LP.x, LP.y - 1, RR, 1, 0xff8a4a, 0.6, 0.2);
  for (let k = 0; k < 10; k++) { const a = t * (k & 1 ? 0.25 : -0.2) + k * 0.63; fx.rect(Math.round(LP.x + Math.cos(a) * RR), Math.round(LP.y + Math.sin(a) * RR * 0.2), 2, 1, k & 1 ? 0xffffff : 0xff4a3a, 0.9); }
  // ships crossing the back plane, their lights blue-white
  for (let k = 0; k < 3; k++) {
    const lx = ((h01(k * 9 + si) * A.backW + t * (6 + k * 4) * (k & 1 ? -1 : 1)) % A.backW + A.backW) % A.backW, ly = 26 + k * 22 + h01(k) * 10;
    liveFromLayer(LP, lx, ly, bp.parallax ?? 1, cam);
    if (!seen(LP.x, 40)) continue;
    const d = k & 1 ? -1 : 1, x = Math.round(LP.x), y = Math.round(LP.y), L = 14 - k * 3;
    fx.style({ blend: 'alpha', lit: false, z: bp.z });
    fx.poly([x - L, y, x - L + 3, y - 3, x + L - 4, y - 3, x + L, y, x + L - 3, y + 2, x - L + 3, y + 2], 0x120a10, 0.95, 6);
    fx.style({ blend: 'add', lit: false, z: bp.z });
    fx.rect(x + d * (L - 2), y - 1, 2, 1, 0xbfd8ff, 1); fx.rect(x - d * (L - 1), y, 2, 1, 0x8ab8ff, 0.9);
    if (((t * 2 + k) | 0) & 1) fx.rect(x, y + 2, 1, 1, 0xff3a2a, 1);
  }
  // smoke rising from every tower's foot, and the fire there in tongues that change in held steps
  const mp = A.mid;
  for (const [k, [tx, ty, tw, th]] of A.towers.entries()) {
    liveFromLayer(LP, tx, ty + th, mp.parallax ?? 1, cam);
    if (!seen(LP.x, tw + 60)) continue;
    const bx = LP.x, by = LP.y - 22;
    fx.style({ blend: 'alpha', lit: false, z: mp.z });
    for (let n = 0; n < 5; n++) {
      const a = (t * 0.12 + n / 5 + k * 0.17) % 1;
      fx.ellipse(Math.round(bx + tw * (0.2 + 0.6 * h01(n + k * 5)) + a * 26), Math.round(by - a * 150), Math.round(8 + a * 26), Math.round(6 + a * 16), 0x1c0e12, 0.42 * (1 - a));
    }
    fx.style({ blend: 'add', lit: false, z: mp.z, gain: 1.4 });
    fx.glow(Math.round(bx + tw / 2), by, tw * 0.8, 0xff5a1a, 0.35);
    for (let x = -10; x < tw + 10; x += 4) {
      const n = h01(x * 0.71 + k * 17), base = by + 6 - Math.round(n * 8);
      const hgt = 8 + Math.round(h01(held * 3 + x * 0.37 + k * 31) * 14 + n * 18), x0 = Math.round(bx + x), lean = Math.round(h01(held + x) * 6 - 3);
      fx.tri(x0 - 4, base, x0 + 4, base, x0 + lean, base - hgt, 0xc8301a, 0.85);
      fx.tri(x0 - 3, base, x0 + 3, base, x0 + lean, base - Math.round(hgt * 0.72), 0xff8a2a, 0.85);
      if (n > 0.4) fx.tri(x0 - 2, base, x0 + 2, base, x0 + (lean >> 1), base - Math.round(hgt * 0.4), 0xffe070, 0.9);
    }
  }
  // cars on the elevated highway
  const [, hy] = A.highway;
  fx.style({ blend: 'add', lit: false, z: mp.z - 0.01 });
  for (let k = 0; k < 16; k++) {
    const dir = k & 1 ? 1 : -1, lx = ((h01(k * 3.3) * A.midW + dir * t * (30 + h01(k) * 30)) % A.midW + A.midW) % A.midW;
    liveFromLayer(LP, lx, hy - 1, mp.parallax ?? 1, cam);
    if (!seen(LP.x, 4)) continue;
    fx.rect(Math.round(LP.x), Math.round(LP.y), 2, 1, dir > 0 ? 0xfff4e0 : 0xff3a2a, 0.95);
  }
  // billboards: the triangle emblem of the reference, glitching now and then
  fx.style({ blend: 'add', lit: false, z: 0 });
  for (const { b: [bx0, by0, bw, bh], pl, k } of A.boards) {
    const glitch = h01(held * 0.7 + k * 13) > 0.9;
    if (glitch && h01(held + k) > 0.5) continue;
    liveFromLayer(LP, bx0 + bw / 2 + (glitch ? 2 : 0), by0 + bh / 2, pl.parallax ?? 1, cam);
    if (!seen(LP.x, bw)) continue;
    fx.style({ blend: 'add', lit: false, z: pl.z - 0.005 });
    const cx = Math.round(LP.x), cy = Math.round(LP.y), e = Math.max(3, Math.round(Math.min(bw, bh) * 0.32));
    fx.line(cx - e, cy + e * 0.6, cx + e, cy + e * 0.6, 1, 0xf0ecff, 0.9); fx.line(cx - e, cy + e * 0.6, cx, cy - e, 1, 0xf0ecff, 0.9); fx.line(cx + e, cy + e * 0.6, cx, cy - e, 1, 0xf0ecff, 0.9);
    fx.line(cx - e * 0.5, cy - e * 0.2, cx + e * 0.5, cy - e * 0.2, 1, 0xc8b8ff, 0.8); fx.line(cx - e * 0.5, cy - e * 0.2, cx, cy + e * 0.6, 1, 0xc8b8ff, 0.8); fx.line(cx + e * 0.5, cy - e * 0.2, cx, cy + e * 0.6, 1, 0xc8b8ff, 0.8);
  }
  // embers drifting up through the view (the play plane)
  fx.style({ blend: 'add', lit: false, z: 0, gain: 1.2 });
  for (let n = 0; n < 40; n++) {
    const sp = 14 + h01(n) * 22, x = cam.x + ((h01(n * 3.1) * W + t * (8 + h01(n * 5) * 10)) % W), y = cam.y + H - ((h01(n * 7.7) * H + t * sp) % H);
    fx.rect(Math.round(x + Math.sin(t * 2 + n) * 3), Math.round(y), n % 3 ? 1 : 2, 1, n & 1 ? 0xffd04a : 0xff7a30, 0.9);
  }
}

// ---- the UI -----------------------------------------------------------------------------------------------------
/** @type {any} */
let sim = null;
/** @type {any} */
let app = null;
const noUi = { panel: '', back: '', show() {}, title() {}, stats() {}, clear() {}, toast() {}, hud() {} };
/** @type {any} */
let ui = noUi;

// ---- the scenes ---------------------------------------------------------------------------------------------------
let lifeStats = () => /** @type {any} */ (null);
/** @param {number} si */
const makeLevel = (si) => (/** @type {any} */ a) => {
  const T = stage(si);
  const s = createSim(a, si);
  return {
    camera: s.cam,
    enter() {
      sim = s; lifeStats = () => s.life.stats;
      a.renderer.setEnvironment(T.ENV);
      a.renderer.preloadPalette(T.palette);
      a.setLayers(T.baked);
    },
    update(/** @type {number} */ dt) {
      const inp = a.input;
      if ((inp.pressed('menu') || inp.pressed('pause')) && (ui.panel === '' || ui.panel === 'stats') && !s.dead && !s.done) {
        if (ui.panel === 'stats') ui.show(ui.back || ''); else ui.show('stats', SAVE);
      }
      if (ui.panel !== '' && !DEMO) { s.cam.update(dt, s.ctl.body); return; }
      s.step(dt, inp);
      if (DOM) ui.hud(SAVE, s.p);
    },
    time(/** @type {number} */ t) { s.reset(); for (let i = 0, n = Math.round(t / STEP); i < n; i++) s.step(STEP, s.idle ?? (s.idle = createVirtualInput(a.input.actions))); },
    render(/** @type {any} */ r) {
      const b = r.batch, M = STAGE_METAL[si], eye = STAGE_EYE[si], p = s.p;
      s.life.draw(b, 0, r.camera);
      // the katana's faint violet glow: a cool fill from the front, so the backlit hero reads off the dark street
      { const A = s.ctl.anim; r.addLight({ x: A.x + A.facing * 8, y: A.y - 12, color: [0.62, 0.55, 1], intensity: 0.55, radius: 34, kind: 'spark', gi: 0 }); }
      for (const f of s.foes) {
        if (f.dead && ((f.dead * 30) | 0) & 1) continue;
        if (f.kind === 'walker') drawMech(b, f, 1, M, eye);
        else if (f.kind === 'boss') drawMech(b, f, 2.6, M, eye);
        else if (f.kind === 'drone') drawDrone(b, f, M, eye, s.t);
        else drawGunner(b, f, M, eye);
      }
      // the hero blinks while it cannot be hurt
      if (!(p.iframes > 0 && p.dash <= 0 && ((p.iframes * 20) | 0) & 1) && !(s.dead && ((s.t * 10) | 0) & 1)) {
        const B_ = s.blade;
        if (B_.on) {
          b.style(ST.hilt); b.line(B_.hx, B_.hy, B_.hx + (B_.tx - B_.hx) * 0.18, B_.hy + (B_.ty - B_.hy) * 0.18, 2, 0x2a1a14);
          b.style(ST.blade); b.line(B_.hx + (B_.tx - B_.hx) * 0.18, B_.hy + (B_.ty - B_.hy) * 0.18, B_.tx, B_.ty, 1, STEEL[2]);
        }
        T.HERO.draw(r);
      }
      s.life.draw(b, 1);
      s.life.drawFx(r.fx);
      // fx after the light: the slash, the bolts, the sparks
      const fx = r.fx;
      fx.style({ blend: 'add', lit: false, z: 0 });
      for (let k = 1; k < s.trail.length; k++) {
        const a0 = s.trail[k - 1], a1 = s.trail[k], al = Math.min(a0.t, a1.t) / 0.12;
        fx.tri(a0.x1, a0.y1, a1.x1, a1.y1, (a0.x0 + a0.x1) / 2, (a0.y0 + a0.y1) / 2, FX[1], 0.55 * al);
        fx.tri(a1.x1, a1.y1, (a1.x0 + a1.x1) / 2, (a1.y0 + a1.y1) / 2, (a0.x0 + a0.x1) / 2, (a0.y0 + a0.y1) / 2, FX[2], 0.35 * al);
      }
      if (p.spin > 0) fx.ring(s.ctl.anim.x, s.ctl.anim.y - 10, 40 * (1 - p.spin / 0.36) + 8, 3, FX[1], 0.6 * (p.spin / 0.36), 0.55);
      if (p.dash > 0) fx.band(s.ctl.anim.x - s.ctl.facing * 40, s.ctl.anim.y - 10, s.ctl.anim.x, s.ctl.anim.y - 10, 1, 8, FX[2], 0.5);
      for (const sh of s.shots) {
        if (sh.hero) { fx.band(sh.x - Math.sign(sh.vx) * 18, sh.y, sh.x, sh.y, 2, 12, FX[2], 0.7); fx.circle(sh.x, sh.y, 4, FX[0], 0.9); r.addLight({ x: sh.x, y: sh.y, color: [0.3, 0.8, 1], intensity: 1.2, radius: 50, kind: 'spark', gi: 0 }); }
        else if (sh.kind === 'wave') { fx.tri(sh.x - 6, sh.y + 2, sh.x + 6, sh.y + 2, sh.x, sh.y - 10, FX[4], 0.8); fx.tri(sh.x - 3, sh.y + 2, sh.x + 3, sh.y + 2, sh.x, sh.y - 6, FX[3], 0.9); }
        else { fx.circle(sh.x, sh.y, 3, FX[5], 0.9); fx.circle(sh.x, sh.y, 1.5, FX[3], 1); r.addLight({ x: sh.x, y: sh.y, color: [1, 0.25, 0.15], intensity: 1, radius: 36, kind: 'spark', gi: 0 }); }
      }
      for (const z of s.zaps) { const mx = (z.x0 + z.x1) / 2 + (rnd() - 0.5) * 10, my = (z.y0 + z.y1) / 2 + (rnd() - 0.5) * 10; fx.line(z.x0, z.y0, mx, my, 1, FX[2], 0.9); fx.line(mx, my, z.x1, z.y1, 1, FX[1], 0.9); }
      for (const sp of s.sparks) fx.rect(Math.round(sp.x), Math.round(sp.y), 2, 1, sp.c, Math.min(1, sp.t * 3));
      atmosphere(r, T, s, si);
      s.life.lights(r);
      s.life.areas(T.ENV);
    },
    drawUi(/** @type {any} */ u) {
      const cx = Math.round(s.cam.x), cy = Math.round(s.cam.y);
      for (const f of s.foes) {
        if (f.dead || f.boss || f.hp >= f.maxHp) continue;
        const bx = Math.round(f.x - 7) - cx, by = Math.round(f.y - f.h - 5) - cy;
        u.rect(bx - 1, by - 1, 16, 4, 0x000000, 0.8); u.rect(bx, by, Math.max(1, Math.round(14 * f.hp / f.maxHp)), 2, 0xff5a3a, 1);
      }
      for (const n of s.nums) {
        font.draw(u, n.text, Math.round(n.x) - cx, Math.round(n.y - n.t * 18) - cy, { font: FONT_BOLD, color: n.color, align: 'center', outline: 0x000000 });
      }
    },
    inspect() {
      const A = s.ctl.anim;
      return { x: Math.round(A.x), y: Math.round(A.y), vx: Math.round(A.vx), vy: Math.round(A.vy), grounded: !!A.grounded, state: A.state, pose: T.HERO.states.state,
        camX: Math.round(s.cam.x), hp: Math.round(s.p.hp), lv: SAVE.level, xp: SAVE.xp, foes: s.foes.length, kills: SAVE.kills, boss: s.p.boss ? Math.round(s.p.boss.hp) : -1, done: s.done, dead: s.dead,
        warnings: [...T.B.warnings, ...s.life.warnings], lamps: T.B.lamps.length, regions: T.B.regions.length, life: { ...s.life.stats } };
    },
    boxes() {
      const A = s.ctl.anim;
      const out = [{ name: 'hero', role: 'hero', state: T.HERO.states.state, x: A.x - px(8), y: A.y - HERO_H - 2, w: px(16), h: HERO_H + 2 }];
      for (const [k, f] of s.foes.entries()) if (!f.dead) out.push({ name: `${f.kind}${k}`, role: 'figure', state: f.state, x: f.x - f.w / 2 - 2, y: f.y - f.h - 2, w: f.w + 4, h: f.h + 4 });
      return out;
    },
  };
};

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const first = G.STAGES[SAVE.stage].id;
app = await createApp({ canvas, width: W, height: H, seed: 11, initial: first,
  scenes: { city: makeLevel(0), loop: makeLevel(1), spire: makeLevel(2) },
  input: { preset: 'platformer', extraActions: ['skill1', 'skill2', 'menu'], extraKeys: { KeyQ: ['skill1'], KeyU: ['skill1'], KeyR: ['skill2'], KeyO: ['skill2'], KeyM: ['menu'], Tab: ['menu'] } },
  rendererOptions: { depth: stage(SAVE.stage).B.stack.depth }, audio: { manifest: {}, storageKey: 'katana.audio' } });

/** @param {number} i */
const goStage = (i) => { SAVE.stage = i; G.save(SAVE); ui.show(''); if (sim && sim.si === i) sim.reset(); else app.switchTo(G.STAGES[i].id); };

if (DOM && !DEMO) {
  ui = createUi({
    input: app.input,
    onNew: () => { G.wipe(); SAVE = G.fresh(); G.save(SAVE); goStage(0); sim?.reset(); },
    onContinue: () => goStage(SAVE.stage),
    onStage: (i) => goStage(i),
    onSpend: (id) => { const sk = G.spend(SAVE, id); G.save(SAVE); sim?.restat(); if (sk) { sfx.skill(); ui.toast(`새 스킬 획득: ${sk.name}${sk.key ? ` [${sk.key}]` : ''}`, 'skill'); } else sfx.blip(); return sk; },
    onResume: () => ui.show(ui.back === 'stats' ? '' : ui.back || ''),
    onRetry: () => { ui.show(''); sim?.reset(); },
    onNext: () => goStage(SAVE.stage),
    onTitle: () => ui.show('title', SAVE),
    onStats: () => ui.show('stats', SAVE),
  });
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyI' || e.code === 'Tab') e.preventDefault();
    if (e.code === 'KeyI' && (ui.panel === '' || ui.panel === 'stats') && sim && !sim.dead && !sim.done) { if (ui.panel === 'stats') ui.show(ui.back || ''); else ui.show('stats', SAVE); }
  });
  if (!(URL_STAGE >= 1)) ui.show('title', SAVE);
}

const page = /** @type {any} */ (globalThis).__px;
if (page) { page.goStage = goStage; page.life = () => lifeStats(); page.lights = () => (sim ? stage(sim.si).LIGHTS : []); page.save = () => SAVE; }
app.start();
canvas.focus();
