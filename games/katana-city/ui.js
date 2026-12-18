// @ts-check
// The DOM layer over the canvas: HUD, menus and touch controls, all in Korean (the engine's bitmap fonts are ASCII).
import { STATS, STAT_INFO, SKILLS, SKILL_AT, STAGES, xpNeed, derived, hasSkill } from './state.js';

const CSS = `
#ui { position: fixed; inset: 0; pointer-events: none; font-family: 'Galmuri11', 'NeoDunggeunmo', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', monospace; color: #f2ece4; user-select: none; -webkit-user-select: none; }
#ui * { box-sizing: border-box; }
.hud { position: absolute; left: 12px; top: 10px; width: min(330px, 46vw); text-shadow: 0 1px 0 #000, 0 0 3px #000; }
.hud .row { display: flex; align-items: center; gap: 8px; font-size: 13px; margin-bottom: 4px; }
.bar { position: relative; height: 10px; flex: 1; background: #120e12; border: 2px solid #000; box-shadow: 0 0 0 1px #6a5a60; }
.bar > i { position: absolute; left: 0; top: 0; bottom: 0; display: block; }
.bar.hp > i { background: linear-gradient(#ff7060, #c22a2a); } .bar.mp > i { background: linear-gradient(#70c8ff, #2a5ac2); }
.bar.xp { height: 6px; } .bar.xp > i { background: linear-gradient(#ffe070, #d09a20); }
.lbl { width: 26px; font-size: 11px; color: #c8b8b0; }
.lv { font-size: 15px; font-weight: bold; color: #ffd870; }
.pts { color: #7cf0c8; font-size: 12px; animation: blink 1s steps(2) infinite; }
@keyframes blink { 50% { opacity: .35; } }
.stage { position: absolute; right: 12px; top: 10px; font-size: 13px; text-align: right; text-shadow: 0 1px 0 #000; color: #e8d8c8; }
.skills { position: absolute; right: 12px; top: 34px; display: flex; gap: 6px; }
.sk { width: 44px; height: 44px; border: 2px solid #000; box-shadow: 0 0 0 1px #6a5a60; background: #1a1418cc; position: relative; font-size: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; line-height: 1.1; }
.sk.off { opacity: .35; } .sk b { font-size: 12px; color: #ffd870; }
.sk .cd { position: absolute; left: 0; right: 0; bottom: 0; background: #000a; }
.boss { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); width: min(520px, 70vw); text-align: center; font-size: 13px; text-shadow: 0 1px 0 #000; display: none; }
.boss .bar > i { background: linear-gradient(#ffb050, #c24a1a); }
.toasts { position: absolute; left: 50%; top: 22%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; }
.toast { padding: 6px 14px; background: #0c080ccc; border: 2px solid #000; box-shadow: 0 0 0 1px #ffd870; font-size: 15px; color: #ffe8a0; animation: tin .25s steps(3); white-space: nowrap; }
.toast.skill { box-shadow: 0 0 0 1px #7cf0c8; color: #a8ffe0; font-size: 17px; }
@keyframes tin { from { transform: translateY(8px); opacity: 0; } }
.panel { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: #05030599; pointer-events: auto; }
.panel.on { display: flex; }
.box { background: #16101a; border: 3px solid #000; box-shadow: 0 0 0 2px #6a5a60, 0 8px 0 #0008; padding: 18px 22px; max-width: min(560px, 94vw); max-height: 92vh; overflow: auto; }
.box h1 { margin: 0 0 4px; font-size: 26px; color: #ffd870; letter-spacing: 2px; text-shadow: 0 2px 0 #7a2a1a; }
.box h2 { margin: 0 0 10px; font-size: 18px; color: #ffd870; }
.box p { margin: 6px 0; font-size: 13px; color: #d8c8c0; line-height: 1.5; }
.btn { display: block; width: 100%; margin: 8px 0 0; padding: 9px 12px; font: inherit; font-size: 15px; color: #f2ece4; background: #3a2630; border: 2px solid #000; box-shadow: 0 0 0 1px #8a6a70, inset 0 -3px 0 #0006; cursor: pointer; }
.btn:hover, .btn:focus { background: #5a3640; outline: none; } .btn:disabled { opacity: .4; cursor: default; }
.stat { display: grid; grid-template-columns: 54px 34px 1fr 40px; align-items: center; gap: 8px; padding: 5px 0; border-bottom: 1px solid #2a2028; font-size: 14px; }
.stat .v { color: #ffd870; text-align: right; } .stat small { color: #a89890; font-size: 11px; }
.stat button { font: inherit; font-size: 18px; width: 36px; height: 30px; color: #0c1a14; background: #7cf0c8; border: 2px solid #000; cursor: pointer; }
.stat button:disabled { background: #3a3a3a; color: #777; cursor: default; }
.sklist { margin-top: 10px; font-size: 12px; } .sklist div { padding: 3px 0; color: #8a7a78; } .sklist div.on { color: #a8ffe0; }
.keys { font-size: 11px; color: #a89890; margin-top: 10px; line-height: 1.6; }
.touch { position: absolute; inset: 0; display: none; }
.touch.on { display: block; }
.tb { position: absolute; pointer-events: auto; width: 64px; height: 64px; border-radius: 50%; background: #ffffff1c; border: 2px solid #ffffff55; color: #fff; font-size: 13px; display: flex; align-items: center; justify-content: center; touch-action: none; }
.tb.down { background: #ffffff44; }
.tb.sm { width: 50px; height: 50px; font-size: 11px; }
.menuBtn { position: absolute; pointer-events: auto; right: 12px; top: 86px; padding: 6px 10px; font: inherit; font-size: 12px; color: #fff; background: #3a2630cc; border: 2px solid #000; box-shadow: 0 0 0 1px #8a6a70; }
`;

/**
 * @param {{ input: any, onNew: () => void, onContinue: () => void, onSpend: (id: any) => void, onResume: () => void,
 *   onRetry: () => void, onNext: () => void, onTitle: () => void, onStage: (i: number) => void, onStats: () => void }} h
 */
export function createUi(h) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const root = document.createElement('div'); root.id = 'ui'; document.body.append(root);
  root.innerHTML = `
  <div class="hud">
    <div class="row"><span class="lv" id="lv">Lv 1</span><span class="pts" id="pts"></span></div>
    <div class="row"><span class="lbl">HP</span><div class="bar hp"><i id="hp"></i></div><span id="hpt" style="font-size:11px;width:58px"></span></div>
    <div class="row"><span class="lbl">MP</span><div class="bar mp"><i id="mp"></i></div><span id="mpt" style="font-size:11px;width:58px"></span></div>
    <div class="row"><span class="lbl">EXP</span><div class="bar xp"><i id="xp"></i></div><span id="xpt" style="font-size:11px;width:58px"></span></div>
  </div>
  <div class="stage" id="stage"></div>
  <div class="skills" id="skills"></div>
  <button class="menuBtn" id="menuBtn">능력치 (I)</button>
  <div class="boss" id="boss"><div id="bossName" style="margin-bottom:3px"></div><div class="bar"><i id="bossHp"></i></div></div>
  <div class="toasts" id="toasts"></div>
  <div class="touch" id="touch"></div>
  <div class="panel" id="p-title"><div class="box">
    <h1>카타나 : 네온 폐허</h1>
    <p>기계들이 반란을 일으킨 미래. 마지막 사무라이가 카타나 한 자루로 로봇 군단에 맞선다.</p>
    <p>적을 베어 경험치를 모으면 레벨이 오르고 <b style="color:#7cf0c8">스킬 포인트</b>를 얻는다.
       능력치를 ${SKILL_AT}까지 올리면 그 능력치의 스킬이 열린다.</p>
    <button class="btn" id="b-continue">이어하기</button>
    <button class="btn" id="b-new">새로 시작</button>
    <div id="stageSel"></div>
    <div class="keys">이동 ←→ / A D · 점프 Z / Space · 베기 X / J · 질풍베기 C · 회전베기 Q · 전격파 R · 능력치 I / Esc</div>
  </div></div>
  <div class="panel" id="p-stats"><div class="box">
    <h2>능력치 <span id="sp" style="font-size:13px;color:#7cf0c8"></span></h2>
    <div id="statRows"></div>
    <div id="derived" class="keys"></div>
    <div class="sklist" id="skList"></div>
    <button class="btn" id="b-resume">계속하기</button>
    <button class="btn" id="b-quit" style="background:#2a2228">타이틀로</button>
  </div></div>
  <div class="panel" id="p-dead"><div class="box" style="text-align:center">
    <h1 style="color:#ff7060">쓰러졌다…</h1>
    <p>레벨과 능력치는 그대로 남는다. 스테이지 처음부터 다시 도전하자.</p>
    <button class="btn" id="b-retry">다시 도전</button>
    <button class="btn" id="b-deadStats">능력치 분배</button>
  </div></div>
  <div class="panel" id="p-clear"><div class="box" style="text-align:center">
    <h1 id="clearTitle">스테이지 클리어!</h1>
    <p id="clearText"></p>
    <button class="btn" id="b-next">다음 스테이지</button>
    <button class="btn" id="b-clearStats">능력치 분배</button>
  </div></div>`;
  const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (root.querySelector('#' + id));

  // ---- touch controls: each button holds the key the keyboard would ------------------------------------------
  const touchKeys = [
    { label: '◀', code: 'ArrowLeft', l: 18, b: 34 }, { label: '▶', code: 'ArrowRight', l: 96, b: 34 },
    { label: '베기', code: 'KeyX', r: 96, b: 34 }, { label: '점프', code: 'KeyZ', r: 18, b: 84 },
    { label: '질풍', code: 'KeyC', r: 18, b: 12, sm: true }, { label: '회전', code: 'KeyQ', r: 170, b: 34, sm: true },
    { label: '전격', code: 'KeyR', r: 108, b: 112, sm: true },
  ];
  const touch = $('touch');
  for (const k of touchKeys) {
    const b = document.createElement('div');
    b.className = 'tb' + (k.sm ? ' sm' : ''); b.textContent = k.label;
    if (k.l !== undefined) b.style.left = k.l + 'px'; if (k.r !== undefined) b.style.right = k.r + 'px'; b.style.bottom = k.b + 'px';
    const on = (/** @type {Event} */ e) => { e.preventDefault(); b.classList.add('down'); h.input.handleKey(k.code, true); };
    const off = (/** @type {Event} */ e) => { e.preventDefault(); b.classList.remove('down'); h.input.handleKey(k.code, false); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    touch.append(b);
  }
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in globalThis;
  if (isTouch) touch.classList.add('on');
  addEventListener('touchstart', () => touch.classList.add('on'), { once: true, passive: true });

  $('menuBtn').addEventListener('click', () => h.onStats());
  $('b-new').addEventListener('click', () => h.onNew());
  $('b-continue').addEventListener('click', () => h.onContinue());
  $('b-resume').addEventListener('click', () => h.onResume());
  $('b-quit').addEventListener('click', () => h.onTitle());
  $('b-retry').addEventListener('click', () => h.onRetry());
  $('b-next').addEventListener('click', () => h.onNext());
  $('b-deadStats').addEventListener('click', () => h.onStats());
  $('b-clearStats').addEventListener('click', () => h.onStats());

  let panel = '', back = '';
  const ui = {
    get panel() { return panel; },
    /** @param {string} name '' hides every panel @param {any} [save] */
    show(name, save) {
      if (name === 'stats') back = panel === 'stats' ? back : panel;
      for (const p of ['title', 'stats', 'dead', 'clear']) $('p-' + p).classList.toggle('on', p === name);
      for (const c of ['.hud', '.stage', '.skills', '#menuBtn', '#touch']) /** @type {HTMLElement} */ (root.querySelector(c)).style.visibility = name === 'title' ? 'hidden' : '';
      panel = name;
      if (save && name === 'title') ui.title(save);
      if (save && name === 'stats') ui.stats(save);
      const first = /** @type {HTMLElement | null} */ (root.querySelector(`#p-${name} .btn:not([disabled])`));
      if (first && !isTouch) first.focus();
    },
    /** the panel the stats menu returns to */
    get back() { return back; },
    /** @param {any} s */
    title(s) {
      const has = s && (s.level > 1 || s.xp > 0 || s.stage > 0);
      /** @type {HTMLButtonElement} */ ($('b-continue')).disabled = !has;
      $('b-continue').textContent = has ? `이어하기 (Lv ${s.level} · ${STAGES[s.stage].name})` : '이어하기';
      const sel = $('stageSel'); sel.innerHTML = '';
      if (s && s.cleared > 0) {
        for (let i = 0; i < Math.min(STAGES.length, s.cleared + 1); i++) {
          const b = document.createElement('button'); b.className = 'btn'; b.style.background = '#2a2228';
          b.textContent = `스테이지 ${i + 1} · ${STAGES[i].name}`; b.addEventListener('click', () => h.onStage(i)); sel.append(b);
        }
      }
    },
    /** @param {any} s */
    stats(s) {
      $('sp').textContent = s.points > 0 ? `남은 포인트 ${s.points}` : '포인트 없음';
      const rows = $('statRows'); rows.innerHTML = '';
      STATS.forEach((id, i) => {
        const r = document.createElement('div'); r.className = 'stat';
        r.innerHTML = `<span>${STAT_INFO[id].name}</span><span class="v">${s.stats[id]}</span><small>${STAT_INFO[id].desc}${s.stats[id] < SKILL_AT ? ` · ${SKILL_AT}에 '${SKILLS[id].name}'` : ''}</small>`;
        const b = document.createElement('button'); b.textContent = '+'; b.title = `${i + 1}`; b.disabled = s.points <= 0;
        b.addEventListener('click', () => { h.onSpend(id); ui.stats(s); });
        r.append(b); rows.append(r);
      });
      const d = derived(s);
      $('derived').innerHTML = `최대 HP ${d.maxHp} · 최대 MP ${d.maxMp} · 공격력 ${d.atk.toFixed(0)} · 스킬 위력 ${d.power} · 치명타 ${(d.crit * 100).toFixed(0)}% · 이동 ${d.speed.toFixed(0)}<br>키보드: 숫자 1~5로 포인트 분배`;
      $('skList').innerHTML = '<div style="color:#d8c8c0">스킬</div>' + STATS.map((id) => {
        const k = SKILLS[id], on = hasSkill(s, id);
        return `<div class="${on ? 'on' : ''}">${on ? '◆' : '◇'} ${k.name}${k.key ? ` [${k.key}]` : ' (패시브)'} — ${k.desc}${on ? '' : ` · ${STAT_INFO[id].name} ${SKILL_AT} 필요`}</div>`;
      }).join('');
    },
    /** @param {string} title @param {string} text @param {boolean} last */
    clear(title, text, last) { $('clearTitle').textContent = title; $('clearText').innerHTML = text; $('b-next').textContent = last ? '다음 회차 (적 강화)' : '다음 스테이지'; },
    /** @param {string} text @param {'skill' | ''} [kind] */
    toast(text, kind = '') {
      const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text; $('toasts').append(t);
      setTimeout(() => t.remove(), kind ? 3200 : 2200);
    },
    /** per frame: the numbers the HUD shows @param {any} s @param {any} p */
    hud(s, p) {
      const d = p.d;
      $('lv').textContent = `Lv ${s.level}`;
      $('pts').textContent = s.points > 0 ? `포인트 ${s.points} — I 키로 분배` : '';
      $('hp').style.width = `${(100 * Math.max(0, p.hp) / d.maxHp).toFixed(1)}%`; $('hpt').textContent = `${Math.ceil(Math.max(0, p.hp))}/${d.maxHp}`;
      $('mp').style.width = `${(100 * p.mp / d.maxMp).toFixed(1)}%`; $('mpt').textContent = `${Math.floor(p.mp)}/${d.maxMp}`;
      $('xp').style.width = `${(100 * s.xp / xpNeed(s.level)).toFixed(1)}%`; $('xpt').textContent = `${s.xp}/${xpNeed(s.level)}`;
      $('stage').textContent = `${s.loops > 0 ? `${s.loops + 1}회차 · ` : ''}스테이지 ${p.stage + 1} · ${STAGES[p.stage].name}`;
      const sk = $('skills'); let html = '';
      for (const id of /** @type {const} */ (['str', 'agi', 'int'])) {
        const k = SKILLS[id], on = hasSkill(s, id), cd = p.cd[k.id] || 0;
        html += `<div class="sk ${on ? '' : 'off'}"><b>${k.key}</b>${k.name}${on && cd > 0 ? `<div class="cd" style="height:${(100 * cd / k.cd).toFixed(0)}%"></div>` : ''}</div>`;
      }
      if (sk.innerHTML !== html) sk.innerHTML = html;
      const boss = $('boss');
      if (p.boss) { boss.style.display = 'block'; $('bossName').textContent = p.boss.name; $('bossHp').style.width = `${(100 * Math.max(0, p.boss.hp) / p.boss.maxHp).toFixed(1)}%`; }
      else boss.style.display = 'none';
    },
  };
  return ui;
}
