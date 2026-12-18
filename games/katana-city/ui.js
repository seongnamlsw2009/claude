// @ts-check
// The DOM layer over the canvas: HUD, menus and touch controls, all in Korean (the engine's bitmap fonts are ASCII).
// The stats screen is a terminal on a monitor in the burning city: a bezel, a scanlined violet screen, a menu of the
// five stats picked with ↑↓ (or a tap), a detail pane, and a log line that answers each command.
import { STATS, STAT_INFO, SKILLS, SKILL_AT, STAGES, xpNeed, derived, hasSkill } from './state.js';

const STAT_EN = { str: 'STR', agi: 'AGI', vit: 'VIT', int: 'INT', luk: 'LUK' };

const CSS = `
#ui { position: fixed; inset: 0; pointer-events: none; font-family: 'Galmuri11', 'NeoDunggeunmo', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', monospace; color: #f2ece4; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
#ui * { box-sizing: border-box; }
.hud { position: absolute; left: 12px; top: 10px; width: min(330px, 46vw); text-shadow: 0 1px 0 #000, 0 0 3px #000; }
.hud .row { display: flex; align-items: center; gap: 8px; font-size: 13px; margin-bottom: 4px; }
.bar { position: relative; height: 10px; flex: 1; background: #120e12; border: 2px solid #000; box-shadow: 0 0 0 1px #5a4a6a; }
.bar > i { position: absolute; left: 0; top: 0; bottom: 0; display: block; }
.bar.hp > i { background: linear-gradient(#ff7060, #c22a2a); } .bar.mp > i { background: linear-gradient(#b8a4ff, #5a3ad0); }
.bar.xp { height: 6px; } .bar.xp > i { background: linear-gradient(#ffe070, #d09a20); }
.lbl { width: 26px; font-size: 11px; color: #c8b8c8; }
.num { font-size: 11px; width: 58px; }
.lv { font-size: 15px; font-weight: bold; color: #ffd870; }
.pts { color: #b8a4ff; font-size: 12px; animation: blink 1s steps(2) infinite; }
@keyframes blink { 50% { opacity: .35; } }
.stage { position: absolute; right: 12px; top: 10px; font-size: 13px; text-align: right; text-shadow: 0 1px 0 #000; color: #e8d8e8; }
.skills { position: absolute; right: 12px; top: 34px; display: flex; gap: 6px; }
.sk { min-width: 46px; padding: 0 4px; white-space: nowrap; height: 44px; border: 2px solid #000; box-shadow: 0 0 0 1px #5a4a6a; background: #120c18cc; position: relative; font-size: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; line-height: 1.1; }
.sk.off { opacity: .35; } .sk b { font-size: 12px; color: #c8b8ff; }
.sk .cd { position: absolute; left: 0; right: 0; bottom: 0; background: #000a; }
.boss { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); width: min(520px, 70vw); text-align: center; font-size: 13px; text-shadow: 0 1px 0 #000; display: none; }
.boss .bar > i { background: linear-gradient(#ff7a50, #b0201a); }
.toasts { position: absolute; left: 50%; top: 22%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; }
.toast { padding: 6px 14px; background: #0c0612cc; border: 2px solid #000; box-shadow: 0 0 0 1px #ffd870; font-size: 15px; color: #ffe8a0; animation: tin .25s steps(3); white-space: nowrap; }
.toast.skill { box-shadow: 0 0 0 1px #b8a4ff, 0 0 12px #7a5aff; color: #e4dcff; font-size: 17px; }
@keyframes tin { from { transform: translateY(8px); opacity: 0; } }
.panel { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: #0603088c; pointer-events: auto; padding: 8px; }
.panel.on { display: flex; }
.box { background: #120a16; border: 3px solid #000; box-shadow: 0 0 0 2px #5a4a7a, 0 0 24px #4a2aa055, 0 8px 0 #0008; padding: 18px 22px; max-width: min(560px, 94vw); max-height: 92vh; overflow: auto; }
.box h1 { margin: 0 0 4px; font-size: 26px; color: #ffd870; letter-spacing: 2px; text-shadow: 0 2px 0 #7a1a1a; }
.box h2 { margin: 0 0 10px; font-size: 18px; color: #ffd870; }
.box p { margin: 6px 0; font-size: 13px; color: #d8c8d0; line-height: 1.5; }
.btn { display: block; width: 100%; margin: 8px 0 0; padding: 10px 12px; min-height: 44px; font: inherit; font-size: 15px; color: #f2ece4; background: #2e1e3a; border: 2px solid #000; box-shadow: 0 0 0 1px #7a6a9a, inset 0 -3px 0 #0006; cursor: pointer; }
.btn:hover, .btn:focus-visible { background: #4a2e5a; outline: none; } .btn:disabled { opacity: .4; cursor: default; }
.keys { font-size: 11px; color: #a898a8; margin-top: 10px; line-height: 1.6; }

/* ---- the terminal: a monitor bolted into the ruins ---- */
.mon { position: relative; width: min(720px, 96vw); display: flex; flex-direction: column; align-items: center; animation: monOn .28s steps(4); }
@keyframes monOn { from { transform: scaleY(.02); filter: brightness(3); } 60% { transform: scaleY(1); filter: brightness(1.6); } }
.bezel { width: 100%; padding: 14px 14px 22px; background: linear-gradient(#2a2430, #17131c); border: 3px solid #000; border-radius: 10px; box-shadow: inset 0 2px 0 #4a4256, inset 0 -3px 0 #0a080c, 0 0 0 2px #0a080c, 0 12px 30px #000c; position: relative; }
.bezel::after { content: 'KTN-27  ◆  신체 강화 단말기'; position: absolute; left: 0; right: 0; bottom: 4px; text-align: center; font-size: 10px; color: #6a6078; letter-spacing: 2px; }
.screw { position: absolute; width: 8px; height: 8px; border-radius: 50%; background: radial-gradient(#6a6276 30%, #241e2a 70%); }
.led { position: absolute; right: 16px; bottom: 6px; width: 7px; height: 7px; border-radius: 50%; background: #ff3a2a; box-shadow: 0 0 6px #ff3a2a; animation: blink 1.4s steps(2) infinite; }
.screen { position: relative; overflow: hidden; border-radius: 6px; border: 2px solid #000; background: radial-gradient(ellipse at 50% 40%, #1c1030 0%, #0c0616 70%, #06030c 100%); color: #cfc4ff; text-shadow: 0 0 4px #8a6affaa; }
.scr { padding: 12px 14px 10px; max-height: calc(100vh - 76px); overflow-y: auto; }
.screen::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(#0000 0 2px, #00000055 2px 3px); z-index: 2; }
.screen::after { content: ''; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 40px #000c; z-index: 2; }
.tbar { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: #8a7ac8; border-bottom: 1px dashed #4a3a7a; padding-bottom: 6px; margin-bottom: 8px; }
.tbar b { color: #ffb050; text-shadow: 0 0 4px #ff7a2a; font-weight: normal; }
.cols { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 12px; }
@media (max-width: 560px) { .cols { grid-template-columns: minmax(0, 1fr); } }
.menu { list-style: none; margin: 0; padding: 0; }
.menu li { display: grid; grid-template-columns: 14px 34px 30px minmax(0, 1fr) 24px; align-items: center; gap: 6px; padding: 7px 6px; min-height: 40px; cursor: pointer; font-size: 14px; border: 1px solid transparent; }
.menu li .cur { color: #ffb050; visibility: hidden; }
.menu li.sel { background: #6a52ff26; border-color: #7a62ff88; color: #f0ecff; }
.menu li.sel .cur { visibility: visible; animation: blink .8s steps(2) infinite; }
.menu li small { font-size: 10px; color: #7a6ab8; }
.menu li .v { text-align: right; color: #ffd870; text-shadow: 0 0 4px #ff9a2a; }
.gauge { display: grid; grid-template-columns: repeat(${SKILL_AT}, 1fr); gap: 2px; height: 8px; }
.gauge i { background: #2a2046; } .gauge i.on { background: #a48aff; box-shadow: 0 0 4px #8a6aff; } .gauge i.on.full { background: #ffd870; box-shadow: 0 0 4px #ffb050; }
.detail { border: 1px solid #3a2a6a; padding: 10px; background: #0a061488; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.detail h3 { margin: 0; font-size: 18px; color: #f0ecff; font-weight: normal; } .detail h3 small { font-size: 11px; color: #7a6ab8; margin-left: 6px; }
.detail p { margin: 0; font-size: 12px; color: #b8acee; line-height: 1.5; }
.chip { border: 1px dashed #5a4a8a; padding: 7px 8px; font-size: 12px; line-height: 1.45; }
.chip.on { border: 1px solid #ffd870; color: #ffe8b0; text-shadow: 0 0 4px #ff9a2a; }
.chip .t { color: #ffb050; } .chip.on .t { color: #ffd870; }
.dl { display: grid; grid-template-columns: auto auto; gap: 2px 10px; font-size: 11px; color: #9a8ad8; } .dl b { color: #e4dcff; font-weight: normal; text-align: right; }
.dl b.up { color: #7cf0c8; }
.cmd { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
.cmd .pts2 { flex: 1 1 140px; font-size: 13px; color: #ffd870; }
.cbtn { font: inherit; font-size: 14px; min-height: 44px; min-width: 120px; padding: 8px 14px; color: #f0ecff; background: #2a1a5a; border: 1px solid #8a6aff; box-shadow: 0 0 8px #6a4aff66, inset 0 -3px 0 #0006; cursor: pointer; text-shadow: 0 0 4px #8a6aff; position: relative; z-index: 3; }
.cbtn:hover, .cbtn:focus-visible { background: #3e2a80; outline: none; } .cbtn:disabled { opacity: .35; cursor: default; box-shadow: none; }
.cbtn.alt { background: #1a1424; border-color: #5a4a6a; box-shadow: none; }
.log { margin-top: 8px; font-size: 12px; color: #8a7ac8; min-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.log::after { content: '_'; animation: blink .9s steps(2) infinite; }
.log.ok { color: #7cf0c8; } .log.err { color: #ff8a7a; } .log.big { color: #ffd870; }
.menu, .detail, .cmd, .tbar, .log { position: relative; z-index: 3; }

/* ---- touch controls: large, thumb-sized ---- */
.touch { position: absolute; inset: 0; display: none; --b: clamp(84px, 21vmin, 128px); --s: clamp(66px, 16vmin, 98px); --g: 12px; --e: 18px; }
.touch.on { display: block; }
.tb { position: absolute; pointer-events: auto; width: var(--b); height: var(--b); border-radius: 50%; background: #ffffff1e; border: 3px solid #ffffff66; color: #fff; font-size: 17px; display: flex; align-items: center; justify-content: center; touch-action: none; text-shadow: 0 1px 2px #000; }
.tb.down { background: #b8a4ff55; border-color: #e4dcff; }
.tb.sm { width: var(--s); height: var(--s); font-size: 14px; }
.tb.arrow { font-size: 26px; }
.menuBtn { position: absolute; pointer-events: auto; right: 12px; top: 86px; min-height: 40px; padding: 8px 12px; font: inherit; font-size: 13px; color: #fff; background: #2a1a3acc; border: 2px solid #000; box-shadow: 0 0 0 1px #8a6aff; }
@media (max-height: 520px) {
  .hud { width: min(260px, 38vw); } .hud .row { font-size: 11px; margin-bottom: 2px; } .num { font-size: 10px; width: 50px; }
  .stage { font-size: 11px; } .skills { top: 28px; } .sk { height: 38px; font-size: 9px; } .menuBtn { top: 72px; min-height: 36px; padding: 6px 10px; }
  .bezel { padding: 8px 10px 16px; } .bezel::after { bottom: 1px; font-size: 9px; } .scr { padding: 8px 10px 6px; max-height: calc(100vh - 44px); }
  .tbar { padding-bottom: 4px; margin-bottom: 4px; } .menu li { min-height: 34px; padding: 4px 6px; } .detail { padding: 7px; gap: 5px; } .detail h3 { font-size: 15px; }
  .dl { grid-template-columns: auto auto auto auto; } .detail p, .chip { font-size: 11px; } .chip { padding: 5px 7px; } .cmd { margin-top: 6px; } .cbtn { min-height: 40px; min-width: 100px; padding: 6px 10px; font-size: 13px; } .log { margin-top: 4px; }
}
@media (prefers-reduced-motion: reduce) { .mon, .pts, .led, .menu li.sel .cur, .log::after { animation: none; } }
`;

/**
 * @param {{ input: any, onNew: () => void, onContinue: () => void, onSpend: (id: any) => any, onResume: () => void,
 *   onRetry: () => void, onNext: () => void, onTitle: () => void, onStage: (i: number) => void, onStats: () => void }} h
 */
export function createUi(h) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const root = document.createElement('div'); root.id = 'ui'; document.body.append(root);
  root.innerHTML = `
  <div class="hud">
    <div class="row"><span class="lv" id="lv">Lv 1</span><span class="pts" id="pts"></span></div>
    <div class="row"><span class="lbl">HP</span><div class="bar hp"><i id="hp"></i></div><span id="hpt" class="num"></span></div>
    <div class="row"><span class="lbl">MP</span><div class="bar mp"><i id="mp"></i></div><span id="mpt" class="num"></span></div>
    <div class="row"><span class="lbl">EXP</span><div class="bar xp"><i id="xp"></i></div><span id="xpt" class="num"></span></div>
  </div>
  <div class="stage" id="stage"></div>
  <div class="skills" id="skills"></div>
  <button class="menuBtn" id="menuBtn">강화 단말기 (I)</button>
  <div class="boss" id="boss"><div id="bossName" style="margin-bottom:3px"></div><div class="bar"><i id="bossHp"></i></div></div>
  <div class="toasts" id="toasts"></div>
  <div class="touch" id="touch"></div>
  <div class="panel" id="p-title"><div class="box">
    <h1>카타나 : 네온 폐허</h1>
    <p>기계들이 반란을 일으켜 도시가 불타고 있다. 마지막 사무라이가 카타나 한 자루로 로봇 군단을 베어 중앙 첨탑으로 향한다.</p>
    <p>적을 베어 경험치를 모으면 레벨이 오르고 <b style="color:#b8a4ff">스킬 포인트</b>를 얻는다.
       강화 단말기에서 능력치를 ${SKILL_AT}까지 올리면 그 능력치의 스킬이 열린다.</p>
    <button class="btn" id="b-continue">이어하기</button>
    <button class="btn" id="b-new">새로 시작</button>
    <div id="stageSel"></div>
    <div class="keys">이동 ←→ / A D · 점프 Z / Space · 베기 X / J · 질풍베기 C · 회전베기 Q · 전격파 R · 강화 단말기 I / Esc</div>
  </div></div>
  <div class="panel" id="p-stats"><div class="mon">
    <div class="bezel">
      <i class="screw" style="left:6px;top:6px"></i><i class="screw" style="right:6px;top:6px"></i><i class="screw" style="left:6px;bottom:6px"></i><i class="screw" style="right:6px;bottom:6px"></i>
      <div class="screen"><div class="scr">
        <div class="tbar"><span>&gt; KTN-OS v2.7 // 신체 강화 프로토콜</span><b id="tLv">LV 1</b></div>
        <div class="cols">
          <ul class="menu" id="statMenu"></ul>
          <div class="detail" id="statDetail"></div>
        </div>
        <div class="cmd">
          <span class="pts2" id="sp"></span>
          <button class="cbtn" id="b-up">강화 실행 [ENTER]</button>
          <button class="cbtn alt" id="b-resume">접속 종료 [ESC]</button>
          <button class="cbtn alt" id="b-quit">타이틀</button>
        </div>
        <div class="log" id="log"></div>
      </div></div>
      <i class="led"></i>
    </div>
  </div></div>
  <div class="panel" id="p-dead"><div class="box" style="text-align:center">
    <h1 style="color:#ff7060">쓰러졌다…</h1>
    <p>레벨과 능력치는 그대로 남는다. 구역 처음부터 다시 도전하자.</p>
    <button class="btn" id="b-retry">다시 도전</button>
    <button class="btn" id="b-deadStats">강화 단말기 접속</button>
  </div></div>
  <div class="panel" id="p-clear"><div class="box" style="text-align:center">
    <h1 id="clearTitle">구역 돌파!</h1>
    <p id="clearText"></p>
    <button class="btn" id="b-next">다음 구역</button>
    <button class="btn" id="b-clearStats">강화 단말기 접속</button>
  </div></div>`;
  const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (root.querySelector('#' + id));

  // ---- touch controls: each button holds the key the keyboard would ------------------------------------------
  // the right thumb: jump and slash large; dash, spin and bolt smaller above and beside them
  const touchKeys = [
    { label: '◀', code: 'ArrowLeft', cls: 'arrow', pos: 'left: var(--e); bottom: var(--e)' },
    { label: '▶', code: 'ArrowRight', cls: 'arrow', pos: 'left: calc(var(--e) + var(--b) + var(--g)); bottom: var(--e)' },
    { label: '점프', code: 'KeyZ', cls: '', pos: 'right: var(--e); bottom: var(--e)' },
    { label: '베기', code: 'KeyX', cls: '', pos: 'right: calc(var(--e) + var(--b) + var(--g)); bottom: var(--e)' },
    { label: '질풍', code: 'KeyC', cls: 'sm', pos: 'right: calc(var(--e) + (var(--b) - var(--s)) / 2); bottom: calc(var(--e) + var(--b) + var(--g))' },
    { label: '회전', code: 'KeyQ', cls: 'sm', pos: 'right: calc(var(--e) + var(--b) + var(--g) + (var(--b) - var(--s)) / 2); bottom: calc(var(--e) + var(--b) + var(--g))' },
    { label: '전격', code: 'KeyR', cls: 'sm', pos: 'right: calc(var(--e) + 2 * var(--b) + 2 * var(--g)); bottom: calc(var(--e) + (var(--b) - var(--s)) / 2)' },
  ];
  const touch = $('touch');
  for (const k of touchKeys) {
    const b = document.createElement('div');
    b.className = 'tb ' + k.cls; b.textContent = k.label; b.setAttribute('style', k.pos);
    let held = false;
    const on = (/** @type {Event} */ e) => { e.preventDefault(); if (held) return; held = true; b.classList.add('down'); h.input.handleKey(k.code, true); };
    const off = (/** @type {Event} */ e) => { e.preventDefault(); if (!held) return; held = false; b.classList.remove('down'); h.input.handleKey(k.code, false); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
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

  // ---- the terminal --------------------------------------------------------------------------------------------
  let sel = 0, save = /** @type {any} */ (null);
  /** @param {string} text @param {'' | 'ok' | 'err' | 'big'} [kind] */
  const log = (text, kind = '') => { const l = $('log'); l.className = 'log ' + kind; l.textContent = '> ' + text; };
  const select = (/** @type {number} */ i) => { sel = (i + STATS.length) % STATS.length; if (save) ui.stats(save); };
  const up = () => {
    if (!save) return;
    const id = STATS[sel], before = save.stats[id];
    if (save.points <= 0) { log('스킬 포인트가 부족합니다. 적을 처치해 레벨을 올리십시오.', 'err'); return; }
    const sk = h.onSpend(id);
    ui.stats(save);
    if (sk) log(`새 전투 모듈 설치 완료: ${sk.name}${sk.key ? ` [${sk.key}]` : ' (상시 적용)'}`, 'big');
    else log(`${STAT_INFO[id].name}(${STAT_EN[id]}) 강화 완료: ${before} → ${save.stats[id]}`, 'ok');
  };
  $('b-up').addEventListener('click', up);
  addEventListener('keydown', (e) => {
    if (panel !== 'stats') return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); select(sel - 1); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); select(sel + 1); }
    else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'NumpadAdd' || e.code === 'Equal') { e.preventDefault(); if (!e.repeat) up(); }
    else if (/^Digit[1-5]$/.test(e.code)) { e.preventDefault(); sel = Number(e.code[5]) - 1; up(); }
  });

  let panel = '', back = '';
  const ui = {
    get panel() { return panel; },
    /** @param {string} name '' hides every panel @param {any} [s] */
    show(name, s) {
      if (name === 'stats' && panel !== 'stats') { back = panel; sel = 0; }
      for (const p of ['title', 'stats', 'dead', 'clear']) $('p-' + p).classList.toggle('on', p === name);
      for (const c of ['.hud', '.stage', '.skills', '#menuBtn', '#touch']) /** @type {HTMLElement} */ (root.querySelector(c)).style.visibility = name === 'title' || name === 'stats' ? 'hidden' : '';
      panel = name;
      if (s && name === 'title') ui.title(s);
      if (s && name === 'stats') { ui.stats(s); log(s.points > 0 ? `접속 승인. 미사용 포인트 ${s.points}개가 감지되었습니다.` : '접속 승인. 강화할 포인트가 없습니다.', s.points > 0 ? 'ok' : ''); }
      const first = /** @type {HTMLElement | null} */ (root.querySelector(`#p-${name} .btn:not([disabled])`));
      if (first && !isTouch) first.focus();
    },
    /** the panel the stats screen returns to */
    get back() { return back; },
    /** @param {any} s */
    title(s) {
      const has = s && (s.level > 1 || s.xp > 0 || s.stage > 0);
      /** @type {HTMLButtonElement} */ ($('b-continue')).disabled = !has;
      $('b-continue').textContent = has ? `이어하기 (Lv ${s.level} · ${STAGES[s.stage].name})` : '이어하기';
      const box = $('stageSel'); box.innerHTML = '';
      if (s && s.cleared > 0) {
        for (let i = 0; i < Math.min(STAGES.length, s.cleared + 1); i++) {
          const b = document.createElement('button'); b.className = 'btn'; b.style.background = '#1e1428';
          b.textContent = `구역 ${i + 1} · ${STAGES[i].name}`; b.addEventListener('click', () => h.onStage(i)); box.append(b);
        }
      }
    },
    /** draw the terminal for this save @param {any} s */
    stats(s) {
      save = s;
      const d = derived(s);
      $('tLv').textContent = `LV ${s.level}  ·  처치 ${s.kills}`;
      $('sp').textContent = `잔여 포인트 : ${s.points}`;
      /** @type {HTMLButtonElement} */ ($('b-up')).disabled = s.points <= 0;
      const menu = $('statMenu');
      menu.innerHTML = STATS.map((id, i) => {
        const v = s.stats[id], segs = Array.from({ length: SKILL_AT }, (_, k) => `<i class="${k < v ? 'on' : ''}${v >= SKILL_AT ? ' full' : ''}"></i>`).join('');
        return `<li class="${i === sel ? 'sel' : ''}" data-i="${i}"><span class="cur">▶</span><span>${STAT_INFO[id].name}</span><small>${STAT_EN[id]}</small><div class="gauge">${segs}</div><span class="v">${String(v).padStart(2, '0')}</span></li>`;
      }).join('');
      for (const li of menu.querySelectorAll('li')) li.addEventListener('click', () => { const i = Number(/** @type {HTMLElement} */ (li).dataset.i); if (i === sel && isTouch) up(); else select(i); });
      const id = STATS[sel], k = SKILLS[id], on = hasSkill(s, id), v = s.stats[id];
      // what one more point does
      const next = { ...s, stats: { ...s.stats, [id]: v + 1 } }, n = derived(next);
      const rows = /** @type {[string, string, string][]} */ ([
        ['최대 HP', `${d.maxHp}`, `${n.maxHp}`], ['최대 MP', `${d.maxMp}`, `${n.maxMp}`], ['공격력', d.atk.toFixed(0), n.atk.toFixed(0)],
        ['스킬 위력', `${d.power}`, `${n.power}`], ['치명타', `${(d.crit * 100).toFixed(0)}%`, `${(n.crit * 100).toFixed(0)}%`], ['이동 속도', d.speed.toFixed(0), n.speed.toFixed(0)],
      ]);
      $('statDetail').innerHTML = `
        <h3>${STAT_INFO[id].name}<small>${STAT_EN[id]} · 현재 ${v}</small></h3>
        <p>${STAT_INFO[id].desc}에 관여합니다.</p>
        <div class="chip ${on ? 'on' : ''}"><span class="t">${on ? '◆ 설치됨' : `◇ 잠김 · ${STAT_INFO[id].name} ${SKILL_AT} 필요 (${Math.max(0, SKILL_AT - v)} 남음)`}</span><br>
          ${k.name}${k.key ? ` [${k.key}]` : ' (패시브)'}${k.mp ? ` · MP ${k.mp}` : ''}<br><span style="color:#9a8ad8">${k.desc}</span></div>
        <div class="dl">${rows.map(([a, b, c]) => `<span>${a}</span><b class="${b !== c ? 'up' : ''}">${b}${b !== c ? ` → ${c}` : ''}</b>`).join('')}</div>`;
    },
    /** @param {string} title @param {string} text @param {boolean} last */
    clear(title, text, last) { $('clearTitle').textContent = title; $('clearText').innerHTML = text; $('b-next').textContent = last ? '다음 회차 (적 강화)' : '다음 구역'; },
    /** @param {string} text @param {'skill' | ''} [kind] */
    toast(text, kind = '') {
      const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text; $('toasts').append(t);
      setTimeout(() => t.remove(), kind ? 3200 : 2200);
    },
    /** per frame: the numbers the HUD shows @param {any} s @param {any} p */
    hud(s, p) {
      const d = p.d;
      $('lv').textContent = `Lv ${s.level}`;
      $('pts').textContent = s.points > 0 ? `포인트 ${s.points} — I 키로 강화` : '';
      $('hp').style.width = `${(100 * Math.max(0, p.hp) / d.maxHp).toFixed(1)}%`; $('hpt').textContent = `${Math.ceil(Math.max(0, p.hp))}/${d.maxHp}`;
      $('mp').style.width = `${(100 * p.mp / d.maxMp).toFixed(1)}%`; $('mpt').textContent = `${Math.floor(p.mp)}/${d.maxMp}`;
      $('xp').style.width = `${(100 * s.xp / xpNeed(s.level)).toFixed(1)}%`; $('xpt').textContent = `${s.xp}/${xpNeed(s.level)}`;
      $('stage').textContent = `${s.loops > 0 ? `${s.loops + 1}회차 · ` : ''}구역 ${p.stage + 1} · ${STAGES[p.stage].name}`;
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
