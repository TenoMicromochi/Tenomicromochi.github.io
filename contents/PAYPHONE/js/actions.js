// 電話の操作：ダイヤル・番号・スライドバー・ノブ・ランプ・右のボタン・通話・受話器・カードのイベント・収納・シード。
// 状態を変え、音を鳴らし、ステータス行に出し、左の欄を合わせ直す。ポインタの受け付けは input.js、左の欄の部品は ui.js。
import { clampSlider } from './slider.js';
import { callStep } from './side_panel.js';
import { callSeed, seedKey } from './seed.js';
import { pushDialDigit } from './display.js';
import { fxStart, fxActive, fxPressEnd, callLabel } from './call_screen.js';
import { planCall } from './call_audio.js';
import { openInfoPage } from './info_ui.js';
import { DTMF_TONE_MS, planIncoming, newIncoming, isLocked, answer, applyActs, statusText, canStart, stepIncoming } from './incoming.js';
import { layout, scene, player, callSound, state, view, card, receiver, flags, say, syncControls, lamps, clock, inCallNow } from './context.js';

// ---------- シード ----------
// 通話のシード（14桁）。ノブは止まる先の段で数える
// カードは手元に出してから（away 以外）シードに入る
const seedInput = () => ({ number: state.number, knobLevels: scene.knobs.map((k) => k.knob.target), sliderLevels: state.sliderLevels, card: card.mode === 'away' ? null : state.cardKind });
const seedNow = () => callSeed(seedInput());
// ダイヤル・ノブ・スライドバーの状態が変わるたびに待ち直し、layout.seed.delay 秒変わらなければ state.seed に出す。
// 変わってから出るまでの間は state.seed = null（欄には waiting）
const seedWatch = { key: null, at: 0 };
export function updateSeed(now) {
  const key = seedKey(seedInput());
  if (key !== seedWatch.key) {
    seedWatch.key = key; seedWatch.at = now;
    if (state.seed !== null) { state.seed = null; syncControls(); }
    return;
  }
  if (state.seed === null && now - seedWatch.at >= layout.seed.delay * 1000) {
    state.seed = seedNow();
    if (state.nixie.setSeed(state.seed)) flags.dirty = true;
    say(`Seed: ${state.seed}`);
    syncControls();
  }
}

// ---------- 番号と通話 ----------
// あふれのブザーを止める（鳴っていなければ何もしない）
function stopOverflow() {
  if (!state.overflow) return;
  state.overflow = false; state.overflowMs = 0;
  player.stopLoop('overflow');
  flags.dirty = true;
}
export function setNumber(n) {
  stopOverflow();
  state.number = n;
  flags.dirty = true;
  say(`Number: ${n}`);
  callInput('numberChanged');
  syncControls();
}
// 呼び出しを始めたときに通話のシードと今の日時を取り、つながり方・切れる時間を決め、通話の音の素材を選んで読み込みを始める（1回だけ）
function takeCallSeed() {
  state.callSeed = seedNow();
  state.callPlan = planCall(state.callSeed, clock.now(), layout.callOutcome);
  if (callSound) callSound.begin(state.callSeed, state.callPlan);
  return state.callSeed;
}
// 通話の流れ（side_panel.js の callStep）に入力を渡し、着信音とステータスを合わせる
function callInput(input) {
  const r = callStep(state.call, input, { number: state.number });
  if (r.phase === state.call && !r.acts.length) return;
  if (state.call === 'idle' && r.phase === 'ringing') state.callMs = 0; // 押した瞬間から点で始める
  const wasConnected = state.call === 'connected';
  state.call = r.phase;
  if (state.call === 'connected' && !wasConnected) { stopOverflow(); state.callLabel = callLabel(scene.knobs.map((k) => k.knob.target), state.number, state.sliderLevels); fxStart(state.callFx); } // 通話画面へ（暗転から）
  for (const a of r.acts) { if (a === 'ringStart') player.startLoop('ring'); else player.stopLoop('ring'); }
  if (input !== 'numberChanged' || r.acts.length) say(state.call === 'ringing' ? `Calling ${state.number}... Seed: ${takeCallSeed()}` : state.call === 'connected' ? 'Call: connected' : 'Call: idle');
  flags.dirty = true;
  syncControls();
}

// ---------- 右側のボタン ----------
// ランプが点いている（使える）ときだけ働く。消えているときは押せるが何もしない
function panelAction(key) {
  const on = lamps();
  if (state.overflow && !inCallNow() && (key === 'backspace' || key === 'digit_reset')) on[key] = true; // ブザー中は点滅で消えている間も働く
  if (key === 'call' && state.call === 'ringing') on.call = true; // 呼び出し中は、ランプが消えている間も call で止められる
  if (!on[key]) { say(`${key}: not available`); return; }
  if (key === 'call') callInput('callButton');
  else if (key === 'backspace') setNumber(state.number.slice(0, -1));
  else if (key === 'digit_reset') setNumber('');
  else if (key === 'info') openInfoPage(0);
  else if (key === 'switch_reset') {
    scene.knobs.forEach((k, i) => setKnobTarget(i, 0));
    syncControls();
    state.sliderLevels.forEach((v, i) => setSlider(i, 0, false));
    say('Knobs and slide bars reset');
  }
}
export function buttonPress(i) {
  if (state.buttonPushed === i || modalOpen() || inCall()) return;
  state.buttonPushed = i;
  flags.dirty = true;
  player.playEvent('buttonDown');
  if (incomingActive()) { say('Incoming: locked'); return; } // 着信の間：押し込みと音は出るが、働かない
  panelAction(scene.buttons[i].key);
}
export function buttonRelease() {
  if (state.buttonPushed < 0) return;
  state.buttonPushed = -1;
  flags.dirty = true;
  player.playEvent('buttonUp');
}

// ---------- ダイヤル・スライドバー・ノブ・ランプ ----------
// 番号・ノブ・スライドバーを変えられない間：着信の流れ・呼び出し中・通話画面（force 指定の着信の自動操作は除く）
export const controlsLocked = () => incomingActive() || inCallNow();
// Info・カード一覧が開いている間（作業台の左の欄からも、裏の電話は動かさない）
export const modalOpen = () => state.info.open || state.pick.open;
export function dialPress(i) {
  if (state.dialPushed === i || modalOpen() || incomingActive() || inCall()) return;
  state.dialPushed = i;
  flags.dirty = true;
  const ch = scene.dial[i].key === 'asterisk' ? '*' : scene.dial[i].key === 'sharp' ? '#' : scene.dial[i].key;
  player.playEvent('dialDown');
  if (card.mode === 'in') player.playDtmf(ch); // クリック音に重ねる。カードが入りきっている間だけ（ブザー中・呼び出し中も鳴る。2026-12-18 Kaname）
  if (controlsLocked()) { say('Calling: locked'); return; } // 呼び出し中：押し込みと音だけ。番号は増えない（30 桁のブザーも起こさない）
  if (card.mode !== 'in') { say('Insert a card to dial'); return; } // カードが入るまで番号は増えない（押し込みと音だけ）
  const r = pushDialDigit(state.number, ch);
  if (r.overflow) {
    if (!state.overflow) { state.overflow = true; state.overflowMs = 0; player.startLoop('overflow'); flags.dirty = true; syncControls(); }
    say(`Dial: ${scene.dial[i].label} pressed. Number is full (${state.number.length} digits)`);
    return;
  }
  state.number = r.number;
  callInput('numberChanged');
  say(`Dial: ${scene.dial[i].label} pressed. Number: ${state.number}`);
  syncControls();
}
export function dialRelease() {
  if (state.dialPushed < 0) return;
  state.dialPushed = -1;
  flags.dirty = true;
  player.playEvent('dialUp');
}
export function setSlider(i, level, announce = true, force = false) {
  if (!force && (controlsLocked() || modalOpen())) return;
  level = clampSlider(level);
  if (level === state.sliderLevels[i]) return;
  state.sliderLevels[i] = level;
  flags.dirty = true;
  player.playEvent('sliderStep');
  if (announce) say(`Slide bar ${i + 1}: ${level}`);
  syncControls();
}
export function setKnobTarget(i, level, force = false) {
  if (!force && (controlsLocked() || modalOpen())) return;
  const k = scene.knobs[i].knob, before = k.target;
  k.setTarget(level);
  flags.dirty = true;
  if (k.target !== before) syncControls(); // シードとランプは止まる先の段で決まるので、すぐ出し直す
}

// ---------- 通話画面 ----------
// 暗転が始まってから公衆電話の画面が戻りきるまで。この間は End call 以外の操作を受け付けない
export const inCall = () => fxActive(state.callFx);
export function endCallPress() {
  if (!fxPressEnd(state.callFx, layout.callFx)) return false;
  player.playEvent('buttonDown');
  say('Call: ending');
  flags.dirty = true;
  syncControls();
  return true;
}
// 左の欄の Lift / Hang。通話画面の間は何もしない
export function liftOrHang() {
  if (modalOpen()) return;
  if (receiver.hung && isLocked(state.incoming)) { say('Incoming: wait'); return; }
  if (inCall()) { say('In call: use End call'); return; }
  toggleReceiver();
}

// ---------- 受話器 ----------
export function playAll(events) { events.forEach((ev) => player.playEvent(ev)); }
// 受話器はクリックで取る／掛けるを切り替えるだけ（Y 方向の動きのみ。ドラッグはしない）
// 呼び出し中でないときに取った受話器は、AUTO_HANG_MS 後にひとりでに下がる（2026-12-17 Kaname、0.5 秒→0.25 秒）。
// 上げたまま call を押して呼び出しと受話器がずれるのを防ぐ。ひとりでに下がるときも、カードが入っていれば掛け終わりで出す（2026-12-17 Kaname）
export const AUTO_HANG_MS = 250;
export function toggleReceiver({ auto = false } = {}) {
  if (receiver.hung && isLocked(state.incoming)) return; // 着信の流れ（番号を入れている間）は受話器も効かない
  if (receiver.hung) {
    state.autoHangMs = state.call === 'ringing' || state.incoming?.phase === 'ringing' ? null : AUTO_HANG_MS;
    playAll(receiver.startLift(layout)); say('Receiver: lifted'); callInput('lift');
    if (answer(state.incoming)) connectIncoming();
  } else {
    state.autoHangMs = null;
    receiver.hang(layout); say(auto ? 'Receiver: put back' : 'Receiver: hanging up'); callInput('hang');
    if (card.mode === 'in') state.ejectOnHang = true; // 掛け終わったらカードを出す
  }
  flags.dirty = true;
}

// ---------- カード ----------
// card.js が返したイベントに、音・ランプ・ステータスを合わせる
export function cardEvents(events) {
  for (const ev of events) {
    if (ev === 'cardStore') { storeCard(); continue; } // 収納は音なし（EVENTS に無い）
    player.playEvent(ev);
    if (ev === 'cardEject') { stopOverflow(); if (state.call === 'ringing') callInput('callButton'); } // 呼び出し中に排出されたら呼び出しも止める
    if (ev === 'cardInsert') say('Card: inserting');
    if (ev === 'cardEject') { state.lamp = false; say('Card: ejecting'); }
    if (ev === 'cardBeep') { state.lamp = true; say('Card: inserted'); }
  }
  if (events.length) { flags.dirty = true; syncControls(); }
}

// カードを手元に出したまま・排出口から出たままにせず、しまう（作業台の Put card away）。しまえたら storeCard と同じ後始末
export function putCardAway() {
  if (modalOpen() || !card.putAway()) return false;
  storeCard();
  return true;
}
// 引き抜いたカードをしまい、番号・通話・カードの種類を戻す（ノブとスライドバーはそのまま。2026-12-15 Kaname）
function storeCard() {
  state.cardKind = null;
  view.cardSrc = view.cardSrcBlue;
  state.ejectOnHang = false;
  setNumber('');
  // 管も待たずにすぐ今のシードに替える（ノブ・スライドバーも 0 なら 000-0000 / 000-0000。次の updateSeed で出る）
  seedWatch.key = seedKey(seedInput()); seedWatch.at = -Infinity; state.seed = null;
  say('Card: stored. Ready');
}

// ---------- 向こう側からの着信 ----------
// 着信の流れの間（通話になるまで・thanks まで）は、受話器以外の操作を受け付けない
export const incomingActive = () => !!state.incoming;
export const incomingCtx = (receiverMoving) => ({ cardMode: card.mode, hung: receiver.hung, receiverMoving, call: state.call, callScreen: inCallNow(), infoOpen: state.info.open, pickOpen: state.pick.open, incoming: state.incoming });
// 着信を始める（待ち受けでなければ false）。rand は 0 以上 1 未満を返す関数
export function startIncoming(rand = Math.random, receiverMoving = false) {
  if (!canStart(incomingCtx(receiverMoving))) { say('Incoming: not idle'); return false; }
  setNumber('');
  state.incoming = newIncoming(planIncoming(rand));
  say(statusText(state.incoming));
  flags.dirty = true; syncControls();
  return true;
}
// 15 秒以内に受話器を上げた：着信音を止め、必ずつながる通話にする
function connectIncoming() {
  player.stopLoop('ring');
  state.autoHangMs = null;
  state.callSeed = seedNow();
  state.callPlan = planCall(state.callSeed, clock.now(), { ...layout.callOutcome, force: 'connected' });
  if (callSound) callSound.begin(state.callSeed, state.callPlan);
  state.call = 'connected';
  state.callLabel = callLabel(scene.knobs.map((k) => k.knob.target), state.number, state.sliderLevels);
  fxStart(state.callFx);
  say(statusText(state.incoming));
  flags.dirty = true; syncControls();
}
const incomingIo = {
  knob: (i, level) => { setKnobTarget(i, level, true); },
  slider: (i, level) => { setSlider(i, level, true, true); },
  digit: (ch) => { player.playDtmf(ch, DTMF_TONE_MS); setNumber(state.number + ch); },
  ringStart: () => { player.startLoop('ring'); say(statusText(state.incoming)); flags.dirty = true; syncControls(); },
  ringStop: () => { player.stopLoop('ring'); },
  clearNumber: () => { setNumber(''); },
  thanks: () => { say(statusText(state.incoming)); flags.dirty = true; syncControls(); },
  end: (kind) => { state.incoming = null; say(kind === 'missed' ? 'Incoming: missed' : 'Ready'); flags.dirty = true; syncControls(); },
};
// 1コマ分進める。callOver：通話画面から戻り、受話器が掛かりきった
export function tickIncoming(inc, dtMs, callOver) {
  if (!inc) return;
  applyActs(stepIncoming(inc, dtMs, { knobBusy: scene.knobs.some((k) => k.knob.busy), sliderLevels: state.sliderLevels, callOver }), incomingIo);
}
