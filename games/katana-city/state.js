// @ts-check
// Progression: level, experience, skill points, the five stats and the skills they unlock. Saved in localStorage.
// Pure data and rules: no engine import, so node-run.mjs and the UI read the same numbers.

export const STATS = /** @type {const} */ (['str', 'agi', 'vit', 'int', 'luk']);
/** @typedef {typeof STATS[number]} StatId */

export const STAT_INFO = {
  str: { name: '힘', desc: '카타나 공격력' },
  agi: { name: '민첩', desc: '이동 속도 · 공격 속도' },
  vit: { name: '체력', desc: '최대 HP · 방어' },
  int: { name: '지능', desc: '최대 MP · 스킬 위력' },
  luk: { name: '운', desc: '치명타 확률 · 경험치 보너스' },
};

/** a stat at SKILL_AT or more unlocks its skill */
export const SKILL_AT = 10;
export const START_STAT = 5;

export const SKILLS = {
  str: { id: 'spin', name: '회전베기', key: 'Q', active: true, mp: 12, cd: 3.0, desc: '주변의 모든 적을 크게 베어낸다' },
  agi: { id: 'dash', name: '질풍베기', key: 'C', active: true, mp: 6, cd: 1.2, desc: '순식간에 돌진하며 지나간 적을 벤다 (무적)' },
  vit: { id: 'regen', name: '재생', key: '', active: false, mp: 0, cd: 0, desc: 'HP와 MP가 계속 회복된다' },
  int: { id: 'bolt', name: '전격파', key: 'R', active: true, mp: 15, cd: 2.5, desc: '적을 관통하는 전기 파동을 날린다' },
  luk: { id: 'chain', name: '행운의 일격', key: '', active: false, mp: 0, cd: 0, desc: '치명타가 주변 적에게 번개로 연쇄된다' },
};

export const STAGES = [
  { id: 'city', name: '불타는 미래도시 · 외곽 폐허', boss: '화염 집행기 VULCAN' },
  { id: 'loop', name: '불타는 미래도시 · 고가 순환로', boss: '감시 요새 ARGUS' },
  { id: 'spire', name: '불타는 미래도시 · 중앙 첨탑', boss: '첨탑 수호기 OBELISK' },
];

const KEY = 'katana-city.save.v1';

export function fresh() {
  return { level: 1, xp: 0, points: 0, stats: { str: START_STAT, agi: START_STAT, vit: START_STAT, int: START_STAT, luk: START_STAT },
    stage: 0, cleared: 0, loops: 0, kills: 0 };
}
/** @typedef {ReturnType<typeof fresh>} Save */

/** xp needed to go from `level` to the next */
export const xpNeed = (/** @type {number} */ level) => 30 + level * 20;

/** @param {Save} s */
export function derived(s) {
  const t = s.stats;
  return {
    maxHp: 60 + t.vit * 12,
    maxMp: 20 + t.int * 6,
    atk: 8 + t.str * 2.5,
    def: t.vit * 0.6,
    speed: 104 + t.agi * 3.2,
    swing: Math.max(0.16, 0.42 - t.agi * 0.013),   // seconds between swings
    power: 10 + t.int * 4,                           // skill damage base
    crit: Math.min(0.6, 0.03 + t.luk * 0.015),
    xpMul: 1 + t.luk * 0.02,
    hpRegen: t.vit >= SKILL_AT ? 0.015 : 0,          // share of max HP per second
    mpRegen: 2 + t.int * 0.2 + (t.vit >= SKILL_AT ? 2 : 0),
  };
}

/** @param {Save} s @param {StatId} id */
export const hasSkill = (s, id) => s.stats[id] >= SKILL_AT;

/**
 * Add xp; returns how many levels were gained.
 * @param {Save} s @param {number} amount
 */
export function gainXp(s, amount) {
  s.xp += amount;
  let ups = 0;
  while (s.xp >= xpNeed(s.level)) { s.xp -= xpNeed(s.level); s.level++; s.points++; ups++; }
  return ups;
}

/**
 * Spend one point; returns the skill unlocked by it, or null.
 * @param {Save} s @param {StatId} id
 */
export function spend(s, id) {
  if (s.points <= 0) return null;
  const before = hasSkill(s, id);
  s.stats[id]++; s.points--;
  return !before && hasSkill(s, id) ? SKILLS[id] : null;
}

export function load() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) { const v = JSON.parse(raw); const f = fresh(); return { ...f, ...v, stats: { ...f.stats, ...(v.stats || {}) } }; }
  } catch { /* no storage: a fresh run */ }
  return null;
}
/** @param {Save} s */
export function save(s) { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }
export function wipe() { try { globalThis.localStorage?.removeItem(KEY); } catch { /* ignore */ } }
