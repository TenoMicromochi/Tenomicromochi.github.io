// 入口。起動（素材の読み込み・scene・左の欄）と、1コマの更新 tick(now)・rAF ループ。
// 状態は context.js、描画は render.js、操作は actions.js / input.js、左の欄は ui.js。
import { Knob } from './knob.js';
import { NixieDriver } from './nixie.js';
import { loadLayout, SOUND_FILES } from './layout.js';
import { SoundPlayer } from './sounds.js';
import { CallSound } from './call_sound.js';
import { buildPalette } from './quantize.js';
import { flickerStep } from './post.js';
import { H, siteMode, layout, setLayout, scene, setScene, player, setPlayer, callSound, setCallSound, imgs, state, view, card, receiver, cord, flags, say, syncControls, cardP, clock, lamps, inCallNow } from './context.js';
import { loadAssets, buildScene, buildView, buildPaletteSet, paletteImage } from './assets.js';
import { draw, drawFlicker, buildMask, syncCord, applyScale, endCallRect } from './render.js';
import { cardEvents, playAll, updateSeed, toggleReceiver, startIncoming, incomingCtx, tickIncoming } from './actions.js';
import { canStart, shouldStart, stepShake } from './incoming.js';
import { fxStep, fxActive, endCallVisible } from './call_screen.js';
import { stepBreath } from './light_breath.js';
import './input.js';
import { loadInfo, openInfoPage, closeInfoPage, finishInfoNow, tickInfo } from './info_ui.js';
import { initScaleBar } from './scalebar.js';
import { buildPanel, updateCallSoundInfo, updateCallOutcomeInfo, updateCallFxInfo } from './ui.js';

async function start() {
  await loadAssets();
  setLayout(await loadLayout(globalThis.localStorage, globalThis.fetch, siteMode));
  setScene(buildScene());
  scene.knobs = scene.knobPos.map((p) => ({
    x: p.x, y: p.y, sheet: p.color === 'red' ? imgs.knobRed : imgs.knobWhite,
    knob: new Knob({ level: 0, tweenMs: layout.knobTweenMs }),
  }));
  state.nixie = new NixieDriver(scene.tubes.length);
  state.paletteSet = buildPaletteSet();
  state.palette = buildPalette(paletteImage());
  buildMask();
  buildView();
  setPlayer(new SoundPlayer(SOUND_FILES, () => layout.sounds, () => layout.volume));
  player.init();
  setCallSound(new CallSound(player, () => layout.callSound, () => layout.volume, () => layout.callFx.lightMs, () => layout.callOutcome));
  window.addEventListener('keydown', () => player.unlock(), { capture: true }); // picker・info の keydown より先に（初回のキーの音を捨てない）
  await loadInfo();
  if (siteMode) initScaleBar(); else buildPanel();
  applyScale();
  new ResizeObserver(() => { applyScale(); }).observe(document.getElementById('stage'));

  syncCord();
  cord.reset();
  let last = performance.now(), lastLampKey = '', recvMoving = false;
  // 1コマ分の更新と描画。tests/browser_snapshot.js は manual.on にして、これを決まった時刻で直に呼ぶ
  // ?manual を付けて開くと、最初から実時間では進めない（比べるときに読み込み直後のコマが混ざらない）
  const manual = { on: new URLSearchParams(location.search).has('manual') };
  const tick = (now) => {
    const dtMs = Math.min(100, Math.max(0, now - last));
    last = now;
    const modeBefore = card.mode;
    const cs = card.update(cardP(), dtMs);
    if (card.busy || cs.events.length) { flags.dirty = true; if (cs.lamp !== null) state.lamp = cs.lamp; cardEvents(cs.events); }
    if (card.mode !== modeBefore) syncControls();
    // 通話画面（暗転・光・End call）。fadeIn が終わったら、受話器が上がっていれば掛ける
    const fxPhase = state.callFx.phase, fxEnd = endCallVisible(state.callFx, layout.callFx);
    const fxEvents = fxStep(state.callFx, dtMs, layout.callFx);
    const ph = state.callFx.phase;
    if (ph !== fxPhase || endCallVisible(state.callFx, layout.callFx) !== fxEnd) { flags.dirty = true; syncControls(); }
    if (ph === 'fadeOut' || ph === 'fadeIn' || ph === 'lightIn' || ph === 'lightOut') flags.dirty = true;
    callSound.update(dtMs, ph, state.callFx.t);
    // 光の息づかい：音の大きさで光の強さを動かし、glitch の間は崩す。見た目が変わったコマだけ描き直す
    if (stepBreath(state.breath, dtMs, { stage: callSound.stage, phase: ph, fx: layout.callFx, rms: callSound.measure(), H, rand: Math.random })) flags.dirty = true;
    state.lightLevel = state.breath.level; state.peakNow = state.breath.peakNow;
    updateCallSoundInfo();
    updateCallFxInfo();
    updateCallOutcomeInfo();
    if (fxEvents.includes('hang') && !receiver.hung) toggleReceiver();
    // 呼び出し中でないときに取った受話器は、0.5 秒でひとりでに下がる
    if (state.autoHangMs != null) {
      state.autoHangMs -= dtMs;
      if (state.autoHangMs <= 0) { state.autoHangMs = null; if (!receiver.hung && state.call === 'idle') toggleReceiver({ auto: true }); }
    }
    const rs = receiver.update(layout, dtMs);
    playAll(rs.events);
    // 受話器を掛けても番号は残す（消すのは右側の Clear digits）
    if (rs.moving) flags.dirty = true;
    recvMoving = rs.moving;
    // カードが入ったまま受話器を掛けたら、掛け終わったところで排出口から出す
    if (state.ejectOnHang && receiver.hung && !rs.moving) {
      state.ejectOnHang = false;
      if (card.mode === 'in') cardEvents(card.clickSlot());
    }
    syncCord();
    cord.advance(dtMs / 1000);
    if (cord.moving) flags.dirty = true;
    // 向こう側からの着信：待ち受けの間だけ抽選する（?manual のときは抽選しない。Incoming call ボタンで始める）。流れが始まっていれば進める
    if (!manual.on && !state.incoming && canStart(incomingCtx(rs.moving)) && shouldStart(dtMs, Math.random())) startIncoming(Math.random, rs.moving);
    tickIncoming(state.incoming, dtMs, state.call === 'idle' && !fxActive(state.callFx) && receiver.hung && !rs.moving);
    scene.knobs.forEach((k, i) => {
      const before = k.knob.frame;
      const ev = k.knob.update(now);
      if (k.knob.frame !== before) flags.dirty = true;
      if (ev.length) {
        if (!fxActive(state.callFx)) player.playEvent('knobStep'); // 通話画面の間は回るだけで鳴らさない
        say(`Knob ${i + 1}: ${k.knob.level}`);
        syncControls();
      }
    });
    if (state.nixie.update(now)) flags.dirty = true;
    // 呼び出しが始まってからの時間（call のランプの点滅）。点き方が変わったら描き直す
    if (inCallNow()) state.callMs += dtMs; else state.callMs = 0;
    if (state.overflow) state.overflowMs += dtMs; else state.overflowMs = 0;
    state.sliderShake.forEach((sh, i) => { if (sh) { state.sliderShake[i] = stepShake(sh, dtMs); flags.dirty = true; } });
    const lampKey = Object.values(lamps()).join();
    if (lampKey !== lastLampKey) { lastLampKey = lampKey; flags.dirty = true; syncControls(); }
    tickInfo(dtMs);
    updateSeed(now);
    if (layout.flicker.enabled && layout.glow.enabled && !fxActive(state.callFx) && now >= state.flickerAt) {
      const f = flickerStep(layout.flicker);
      state.flicker = f.offset; state.flickerAt = now + f.wait; flags.flickerDirty = true;
    }
    if (flags.dirty) draw(); else if (flags.flickerDirty) drawFlicker();
  };
  const loop = (now) => { if (!manual.on) tick(now); requestAnimationFrame(loop); };
  draw();
  requestAnimationFrame(loop);
  window.payphone = { tick, incoming: () => startIncoming(Math.random, recvMoving), setClock: (iso) => clock.set(iso), setLevelOverride: (v) => { state.breath.override = v === null || v === undefined ? null : Math.max(0, Math.min(1, Number(v))); }, manual, endCallRect, openInfo: openInfoPage, closeInfo: closeInfoPage, finishInfo: finishInfoNow, callSound, card, state, scene, player, receiver, cord, view, get layout() { return layout; } };
  flags.ready = true;
  say('Ready');
}
start().catch((e) => { say('Error: ' + e.message); console.error(e); });
