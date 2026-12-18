// 左の設定欄。部品（el / pair / numberField / checkbox / fieldset）と、欄ごとに分けた組み立て、buildPanel。
import { KNOB_MAX } from './knob.js';
import { SLIDER_MAX } from './slider.js';
import { EVENTS, SOUND_FILES, SCALES, DEFAULT_LAYOUT, saveLayout, layoutToJson, normalizeLayout } from './layout.js';
import { METRICS, DITHERS } from './quantize.js';
import { PANEL_LAMPS } from './side_panel.js';
import { W, H, body, layout, setLayout, scene, player, callSound, imgs, state, view, card, flags, controls, say, syncControls, lamps } from './context.js';
import { applyScale, lightColor } from './render.js';
import { openPicker, closePicker } from './picker.js';
import { COLOR_CHOICES } from './call_screen.js';
import { OUTCOME_FORCE } from './call_audio.js';
import { setNumber, setSlider, setKnobTarget, putCardAway, controlsLocked, modalOpen, dialPress, dialRelease, buttonPress, buttonRelease, liftOrHang, startIncoming } from './actions.js';

const persist = () => saveLayout(layout);
const touch = () => { flags.dirty = true; persist(); }; // 描き直して保存

// ---------- 部品 ----------
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') n.textContent = v; else n.setAttribute(k, v);
  }
  kids.forEach((c) => n.append(c));
  return n;
}
let uid = 0;
const nextId = (p) => `${p}-${++uid}`;

// range + number の対。get/set は数値。
function pair(parent, label, min, max, step, get, set) {
  const id = nextId('r');
  const range = el('input', { type: 'range', id, min, max, step });
  const num = el('input', { type: 'number', min, max, step, 'aria-label': `${label} (number)` });
  const row = el('div', { class: 'row' }, el('label', { for: id, text: label }), range, num);
  const sync = () => { range.value = get(); num.value = get(); };
  range.addEventListener('input', () => { set(Number(range.value)); sync(); });
  num.addEventListener('change', () => {
    let v = Number(num.value);
    if (!Number.isFinite(v)) v = get();
    v = Math.max(min, Math.min(max, v));
    set(v); sync();
  });
  sync(); controls.push(sync);
  parent.append(row);
  return { range, num, sync };
}
function numberField(parent, label, min, max, get, set) {
  const id = nextId('n');
  const num = el('input', { type: 'number', id, min, max, step: 1 });
  const row = el('div', { class: 'row inline' }, el('label', { for: id, text: label }), num);
  const sync = () => { num.value = get(); };
  num.addEventListener('change', () => {
    let v = Math.round(Number(num.value));
    if (!Number.isFinite(v)) v = get();
    set(Math.max(min, Math.min(max, v))); sync();
  });
  sync(); controls.push(sync);
  parent.append(row);
}
function checkbox(parent, label, get, set) {
  const id = nextId('c');
  const cb = el('input', { type: 'checkbox', id });
  const row = el('div', { class: 'row inline' }, cb, el('label', { for: id, text: label }));
  cb.addEventListener('change', () => set(cb.checked));
  const sync = () => { cb.checked = get(); };
  sync(); controls.push(sync);
  parent.append(row);
  return cb;
}
// 選択肢の欄。opts は [値, 表示] の並び、get/set は値
function selectRow(parent, label, opts, get, set) {
  const id = nextId('s');
  const sel = el('select', { id });
  opts.forEach(([v, t]) => sel.append(el('option', { value: v, text: t })));
  sel.addEventListener('change', () => set(sel.value, sel));
  const sync = () => { sel.value = get(); };
  sync(); controls.push(sync);
  parent.append(el('div', { class: 'row inline' }, el('label', { for: id, text: label }), sel));
}
const fieldset = (title, ...kids) => el('fieldset', {}, el('legend', { text: title }), ...kids);
// layout[group][key] の整数欄
const layoutNum = (parent, label, min, max, group, key) =>
  numberField(parent, label, min, max, () => layout[group][key], (v) => { layout[group][key] = v; touch(); });
// 押している間だけ働くキーボード用ボタン（ダイヤルと右のボタン）
function holdButton(b, press, release, isDown) {
  const down = () => { player.unlock(); press(); };
  b.addEventListener('pointerdown', down);
  b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); down(); } });
  ['pointerup', 'pointerleave', 'blur'].forEach((t) => b.addEventListener(t, () => { if (isDown()) release(); }));
  b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
}

// ---------- 欄ごとの組み立て ----------
function displayFieldset() {
  const fs = fieldset('Display');
  selectRow(fs, 'Scale', SCALES.map((s) => [s, s]), () => layout.scale, (v) => { layout.scale = v; applyScale(); persist(); say(`Scale: ${layout.scale}`); });
  return fs;
}

function dialFieldset() {
  const fs = fieldset('Dial');
  const keys = el('div', { class: 'keys' });
  scene.dial.forEach((c, i) => {
    const b = el('button', { type: 'button', text: c.label, 'aria-label': `Dial ${c.label}` });
    holdButton(b, () => dialPress(i), dialRelease, () => state.dialPushed === i);
    keys.append(b);
  });
  fs.append(keys);
  return fs;
}

function knobFieldset() {
  const fs = fieldset('Knobs');
  scene.knobs.forEach((k, i) => {
    numberField(fs, `Knob ${i + 1} (0-${KNOB_MAX})`, 0, KNOB_MAX, () => k.knob.target, (v) => { setKnobTarget(i, v); say(`Knob ${i + 1}: ${v}`); });
  });
  pair(fs, 'Tween (ms)', 0, 300, 1, () => layout.knobTweenMs, (v) => {
    layout.knobTweenMs = v;
    scene.knobs.forEach((k) => { k.knob.tweenMs = v; });
    persist();
  });
  return fs;
}

function slideBarFieldset() {
  const fs = fieldset('Slide bars');
  // 位置は毎回 layout.sliders[i] を読む（Reset to defaults で layout ごと替わっても、今の設定を指す）
  layout.sliders.forEach((_, i) => {
    const sub = fieldset(`Slide bar ${i + 1}`);
    numberField(sub, 'Level (0-10)', 0, SLIDER_MAX, () => state.sliderLevels[i], (v) => { setSlider(i, v); });
    numberField(sub, 'Start X', 0, W - 24, () => layout.sliders[i].x, (v) => { layout.sliders[i].x = v; touch(); });
    numberField(sub, 'Start Y', 0, H - 12, () => layout.sliders[i].y, (v) => { layout.sliders[i].y = v; touch(); });
    fs.append(sub);
  });
  return fs;
}

const SIDE_LABELS = { call: 'Call', backspace: 'Backspace', digit_reset: 'Clear digits', switch_reset: 'Reset switches', info: 'Info' };
function sideButtonFieldset() {
  const fs = fieldset('Side buttons');
  const pk = el('div', { class: 'keys' });
  scene.buttons.forEach((bt, i) => {
    const b = el('button', { type: 'button', text: SIDE_LABELS[bt.key] });
    holdButton(b, () => buttonPress(i), buttonRelease, () => state.buttonPushed === i);
    pk.append(b);
  });
  fs.append(pk);
  const lampLine = el('p', { 'aria-live': 'polite' });
  const syncLampLine = () => {
    const on = lamps();
    lampLine.textContent = `Lamps on: ${PANEL_LAMPS.filter((k) => on[k]).map((k) => SIDE_LABELS[k]).join(', ') || 'none'}. Call: ${state.call}`;
  };
  syncLampLine(); controls.push(syncLampLine);
  const seedLine = el('p');
  const syncSeed = () => { seedLine.textContent = `Seed: ${state.seed ?? `waiting (${layout.seed.delay} s after the last change)`}`; };
  syncSeed(); controls.push(syncSeed);
  fs.append(lampLine, seedLine);
  pair(fs, 'Seed delay (s)', 0, 10, 0.5, () => layout.seed.delay, (v) => { layout.seed.delay = v; persist(); syncSeed(); });
  return fs;
}

function lampFieldset() {
  const fs = fieldset('Lamp');
  // 表示だけ（ランプはカードの出し入れだけで点く・消える）
  checkbox(fs, 'Lamp on', () => state.lamp, () => {}).disabled = true;
  return fs;
}

function nixieFieldset() {
  const fs = fieldset('Nixie tubes');
  const applyMode = (mode) => {
    state.nixie.setMode(mode, performance.now());
    flags.dirty = true;
    syncControls();
    say(`Nixie: ${{ seed: 'seed', off: 'stopped', random: 'random digits', test: 'test 0-9' }[mode]}`);
  };
  checkbox(fs, 'Show seed (xxx-xxxx / xxx-xxxx)', () => state.nixie.mode === 'seed', (v) => applyMode(v ? 'seed' : 'off'));
  checkbox(fs, 'Random digits', () => state.nixie.mode === 'random', (v) => applyMode(v ? 'random' : 'off'));
  pair(fs, 'Interval (s)', 0.1, 5, 0.1, () => state.nixie.intervalMs / 1000, (v) => state.nixie.setInterval(Math.round(v * 10) / 10));
  checkbox(fs, 'Test 0-9', () => state.nixie.mode === 'test', (v) => applyMode(v ? 'test' : 'off'));
  return fs;
}

// digit.png の字（0〜9・#・*・バグ文字）を2倍で並べたプレビュー
function glyphFieldset() {
  const fs = fieldset('Glyphs (from red markers in digit.png)');
  const prev = el('canvas', { 'aria-label': 'Glyph preview: 0 to 9, #, *, then glitch glyphs' });
  const gs = view.glyphs.concat(view.bugGlyphs), DH = view.digitH;
  const total = gs.reduce((a, g) => a + g[1], 0) + 2 * (gs.length - 1);
  prev.width = total * 2; prev.height = DH * 2;
  const pc = prev.getContext('2d');
  pc.imageSmoothingEnabled = false;
  pc.fillStyle = '#000000'; pc.fillRect(0, 0, prev.width, prev.height);
  let px = 0;
  for (const g of gs) { pc.drawImage(imgs.digit, g[0], 0, g[1], DH, px * 2, 0, g[1] * 2, DH * 2); px += g[1] + 2; }
  fs.append(el('div', { class: 'preview-wrap' }, prev));
  return fs;
}
function displayTextFieldset() {
  const fs = fieldset('Display text');
  const tnum = (label, min, max, key) => pair(fs, label, min, max, 1, () => layout.text[key], (v) => { layout.text[key] = v; touch(); });
  tnum('Waiting X', -720, 1440, 'waitingX'); tnum('Waiting Y', -512, 1024, 'waitingY');
  tnum('Digit X', -720, 1440, 'digitX'); tnum('Digit Y', -512, 1024, 'digitY');
  tnum('Spacing', -4, 8, 'spacing');
  pair(fs, 'Max digits', 1, 24, 1, () => layout.text.maxDigits, (v) => {
    layout.text.maxDigits = v;
    touch(); syncControls();
  });
  const bClear = el('button', { type: 'button', text: 'Clear number' });
  bClear.addEventListener('click', () => { if (!controlsLocked() && !modalOpen()) setNumber(''); });
  fs.append(el('div', { class: 'btns' }, bClear));
  const numLine = el('p', { class: 'note', 'aria-live': 'polite' });
  const syncNum = () => { numLine.textContent = `Number: ${state.number}` + (state.number.length > layout.text.maxDigits ? ' (glitched)' : ''); };
  syncNum(); controls.push(syncNum);
  fs.append(numLine);
  fs.append(glyphFieldset());
  return fs;
}

function lightingFieldset() {
  const fs = fieldset('Lighting and palette');
  const gset = (g, k) => (v) => { layout[g][k] = v; touch(); };
  checkbox(fs, 'Lighting', () => layout.glow.enabled, (v) => { layout.glow.enabled = v; touch(); });
  pair(fs, 'Glow blur (px)', 0, 32, 0.5, () => layout.glow.blur, gset('glow', 'blur'));
  pair(fs, 'Glow intensity', 0, 4, 0.05, () => layout.glow.intensity, gset('glow', 'intensity'));
  pair(fs, 'Glow threshold', 0, 1, 0.01, () => layout.glow.threshold, gset('glow', 'threshold'));
  pair(fs, 'Glow reach (px)', 0, 64, 0.5, () => layout.glow.reach, gset('glow', 'reach'));
  pair(fs, 'Glow temperature (K, lower = warmer)', 1500, 12000, 100, () => layout.glow.temp, gset('glow', 'temp'));
  checkbox(fs, 'Flicker', () => layout.flicker.enabled, (v) => { layout.flicker.enabled = v; state.flicker = 0; touch(); });
  pair(fs, 'Flicker amount (± intensity)', 0, 2, 0.01, () => layout.flicker.amount, gset('flicker', 'amount'));
  pair(fs, 'Flicker interval (ms)', 16, 1000, 1, () => layout.flicker.ms, gset('flicker', 'ms'));
  // 光を計算する大きさ（Auto は、ぼかしが大きいほど縮めて計算する。Full は元の大きさ）
  selectRow(fs, 'Glow resolution', [['auto', 'Auto'], ['1', 'Full'], ['2', 'Half'], ['4', 'Quarter']], () => layout.glow.res,
    (v, sel) => { layout.glow.res = v; touch(); say(`Glow resolution: ${sel.options[sel.selectedIndex].text}`); });
  pair(fs, 'Darkness', 0, 1, 0.01, () => layout.dark.amount, gset('dark', 'amount'));
  pair(fs, 'Darkness feather (px)', 0, 32, 0.5, () => layout.dark.feather, gset('dark', 'feather'));
  checkbox(fs, 'Quantize to palette', () => layout.quant.enabled, (v) => { layout.quant.enabled = v; touch(); });
  const qsel = (label, key, opts) => selectRow(fs, label, opts.map((o) => [o, o]), () => layout.quant[key],
    (v) => { layout.quant[key] = v; touch(); say(`${label}: ${v}`); });
  qsel('Color distance', 'metric', METRICS);
  qsel('Dither', 'dither', DITHERS);
  pair(fs, 'Dither strength', 0, 1, 0.05, () => layout.quant.ditherStrength, gset('quant', 'ditherStrength'));
  checkbox(fs, 'Compare (right half unquantized)', () => state.compare, (v) => { state.compare = v; flags.dirty = true; });
  return fs;
}

// 通話画面の欄の最後の行：phase・色・今の level と光の強さ（tick から更新する）
const fxInfo = { line: null, last: '' };
export function updateCallFxInfo() {
  if (!fxInfo.line) return;
  const pk = state.peakNow === null || state.peakNow === undefined ? layout.callFx.peak : state.peakNow;
  const text = `Phase: ${state.callFx.phase} / Color: ${lightColor()} (${layout.callFx.color})\nLevel: ${state.lightLevel.toFixed(2)} / Peak: ${pk.toFixed(2)}`;
  if (text === fxInfo.last) return;
  fxInfo.last = text; fxInfo.line.textContent = text;
}
function callFxFieldset() {
  const fs = fieldset('Call screen');
  const cp = (label, min, max, step, key) => pair(fs, label, min, max, step, () => layout.callFx[key], (v) => { layout.callFx[key] = v; touch(); });
  cp('Fade (ms)', 0, 5000, 50, 'fadeMs');
  cp('Black pause (ms)', 0, 5000, 50, 'pauseMs');
  cp('Light fade (ms)', 0, 5000, 50, 'lightMs');
  cp('Light intensity (steps)', 0, 8, 0.5, 'peak');
  cp('Light radius X (px)', 16, 720, 1, 'radiusX');
  cp('Light radius Y (px)', 16, 512, 1, 'radiusY');
  cp('Light center X', 0, 720, 1, 'centerX');
  cp('Light center Y', 0, 512, 1, 'centerY');
  cp('End call delay (ms)', 0, 10000, 100, 'endDelayMs');
  cp('End call margin (px)', 0, 64, 1, 'endMargin');
  selectRow(fs, 'Light color', COLOR_CHOICES.map((c) => [c, c]), () => layout.callFx.color, (v) => { layout.callFx.color = v; touch(); syncControls(); });
  cp('Breath (steps)', 0, 4, 0.125, 'breath');
  cp('Level reference (RMS)', 0.01, 1, 0.01, 'levelRef');
  cp('Level attack (ms)', 1, 1000, 1, 'levelAttackMs');
  cp('Level release (ms)', 1, 3000, 1, 'levelReleaseMs');
  cp('Busy light (steps)', 0, 8, 0.125, 'busyPeak');
  checkbox(fs, 'Glitch visual', () => layout.callFx.glitchVisual, (v) => { layout.callFx.glitchVisual = v; touch(); });
  cp('Glitch visual interval (ms)', 10, 500, 1, 'glitchVisualMs');
  fxInfo.line = el('p', { class: 'note', 'aria-live': 'polite', style: 'white-space:pre-line' });
  fxInfo.last = ''; updateCallFxInfo();
  controls.push(updateCallFxInfo);
  fs.append(fxInfo.line);
  return fs;
}

// 通話の音の欄：選んだ素材の行と、次の飾りまでの残り秒（tick から updateCallSoundInfo で更新する）
const soundInfo = { lines: null, a: null, b: null, last: '' };
export function updateCallSoundInfo() {
  if (!soundInfo.lines || !callSound) return;
  const text = [...callSound.describe(), callSound.describeNext('decoA', 'deco A'), callSound.describeNext('decoB', 'deco B')].join('\n');
  if (text === soundInfo.last) return;
  soundInfo.last = text;
  const parts = text.split('\n');
  soundInfo.lines.textContent = parts.slice(0, 5).join('\n');
  soundInfo.a.textContent = parts[5]; soundInfo.b.textContent = parts[6];
}
function callSoundFieldset() {
  const fs = fieldset('Call sound');
  const sp = (label, min, max, step, key) => pair(fs, label, min, max, step, () => layout.callSound[key], (v) => { layout.callSound[key] = v; persist(); });
  sp('Call volume', 0, 100, 1, 'volume');
  sp('Base volume', 0, 100, 1, 'base');
  sp('Layer A volume', 0, 100, 1, 'layerA');
  sp('Layer B volume', 0, 100, 1, 'layerB');
  sp('Deco A volume', 0, 100, 1, 'decoA');
  sp('Deco B volume', 0, 100, 1, 'decoB');
  sp('Layer chance', 0, 1, 0.05, 'layerChance');
  sp('Deco min (s)', 1, 120, 1, 'decoMinS');
  sp('Deco max (s)', 1, 120, 1, 'decoMaxS');
  soundInfo.lines = el('p', { class: 'note', style: 'white-space:pre-line' });
  soundInfo.a = el('p', { class: 'note' }); soundInfo.b = el('p', { class: 'note' });
  const bA = el('button', { type: 'button', text: 'Play deco A now' }), bB = el('button', { type: 'button', text: 'Play deco B now' });
  bA.addEventListener('click', () => { player.unlock(); if (!callSound.playDecoNow('decoA')) say('Deco A: only while the light is on'); });
  bB.addEventListener('click', () => { player.unlock(); if (!callSound.playDecoNow('decoB')) say('Deco B: only while the light is on'); });
  fs.append(soundInfo.lines, soundInfo.a, soundInfo.b, el('div', { class: 'btns' }, bA, bB));
  soundInfo.last = ''; updateCallSoundInfo();
  return fs;
}

// 通話の結果の欄：決まった結果の行と、切れるまでの残り秒
const outcomeInfo = { plan: null, drop: null, last: '' };
export function updateCallOutcomeInfo() {
  if (!outcomeInfo.plan || !callSound) return;
  const d = callSound.dropIn();
  const plan = state.callPlan ? state.callPlan.text : '(no call yet)';
  const drop = d === 'dropped' ? 'Dropped' : `Drop in: ${d === null ? '-' : `${d.toFixed(1)} s`}`;
  if (plan + drop === outcomeInfo.last) return;
  outcomeInfo.last = plan + drop;
  outcomeInfo.plan.textContent = plan; outcomeInfo.drop.textContent = drop;
}
function callOutcomeFieldset() {
  const fs = fieldset('Call outcome');
  const op = (label, min, max, step, key) => pair(fs, label, min, max, step, () => layout.callOutcome[key], (v) => { layout.callOutcome[key] = v; persist(); });
  op('Connect chance', 0, 1, 0.05, 'connectChance');
  op('Drop min (s)', 1, 300, 1, 'dropMinS');
  op('Drop max (s)', 1, 300, 1, 'dropMaxS');
  op('Announcement volume', 0, 100, 1, 'announceVolume');
  op('Busy tone volume', 0, 100, 1, 'busyVolume');
  op('Glitch volume', 0, 100, 1, 'glitchVolume');
  selectRow(fs, 'Outcome', OUTCOME_FORCE.map((c) => [c, c]), () => layout.callOutcome.force, (v) => { layout.callOutcome.force = v; persist(); say(`Outcome: ${v} (from the next call)`); });
  outcomeInfo.plan = el('p', { class: 'note' }); outcomeInfo.drop = el('p', { class: 'note' });
  const bDrop = el('button', { type: 'button', text: 'Drop now' });
  bDrop.addEventListener('click', () => { player.unlock(); if (!callSound.dropNow()) say('Drop now: only while a connected call is lit'); });
  // 作業台版だけ：待ち受けなら抽選を待たずに、向こう側からの着信の流れを始める
  const bIncoming = el('button', { type: 'button', text: 'Incoming call' });
  bIncoming.addEventListener('click', () => { player.unlock(); startIncoming(); });
  fs.append(outcomeInfo.plan, outcomeInfo.drop, el('div', { class: 'btns' }, bDrop, bIncoming));
  outcomeInfo.last = ''; updateCallOutcomeInfo();
  return fs;
}

function receiverFieldset() {
  const fs = fieldset('Receiver and hook');
  const bLift = el('button', { type: 'button', text: 'Lift / Hang' });
  bLift.addEventListener('click', () => {
    player.unlock();
    liftOrHang();
  });
  fs.append(el('div', { class: 'btns' }, bLift));
  checkbox(fs, 'Show anchors', () => view.anchors, (v) => { view.anchors = v; flags.dirty = true; });
  layoutNum(fs, 'Hook X', -720, 1440, 'hook', 'x');
  layoutNum(fs, 'Hook Y', -512, 1024, 'hook', 'y');
  layoutNum(fs, 'Receiver offset X (from hook)', -720, 720, 'receiver', 'offsetX');
  layoutNum(fs, 'Receiver offset Y (from hook)', -512, 512, 'receiver', 'offsetY');
  layoutNum(fs, 'Receiver anchor X', 0, 56, 'receiver', 'anchorX');
  layoutNum(fs, 'Receiver anchor Y', 0, 232, 'receiver', 'anchorY');
  pair(fs, 'Hook rise (px)', 0, 32, 1, () => layout.lift.hookPx, (v) => { layout.lift.hookPx = v; touch(); });
  pair(fs, 'Receiver rise (px)', 0, 64, 1, () => layout.lift.receiverPx, (v) => { layout.lift.receiverPx = v; touch(); });
  pair(fs, 'Lift time (ms)', 0, 1000, 1, () => layout.lift.ms, (v) => { layout.lift.ms = v; touch(); });
  return fs;
}

function cardFieldset() {
  const fs = fieldset('Card');
  const bCard = el('button', { type: 'button' });
  const syncCardBtn = () => { bCard.textContent = card.mode === 'away' ? (state.pick.open ? 'Close card list' : 'Choose card') : 'Put card away'; bCard.disabled = card.mode !== 'away' && card.mode !== 'free'; };
  bCard.addEventListener('click', () => {
    player.unlock();
    if (card.mode === 'away') { if (state.pick.open) closePicker(); else openPicker(); return; }
    putCardAway(); // 出ているカードをしまい、番号・カードの種類も戻す
    flags.dirty = true; syncControls();
  });
  syncCardBtn(); controls.push(syncCardBtn);
  fs.append(el('div', { class: 'btns' }, bCard));
  const cpair = (label, min, max, step, key) => pair(fs, label, min, max, step, () => layout.card[key], (v) => { layout.card[key] = v; touch(); });
  cpair('Insert slot X', 0, 720, 1, 'slotX');
  cpair('Insert slot Y', 0, 512, 1, 'slotY');
  cpair('Eject slot X', 0, 720, 1, 'ejectX');
  cpair('Eject slot Y', 0, 512, 1, 'ejectY');

  cpair('Tilt (deg)', 5, 90, 1, 'tilt');
  cpair('Focal (px)', 150, 2000, 10, 'focal');
  cpair('Approach (px)', 0, 200, 1, 'approach');
  cpair('Drag ratio', 0.5, 4, 0.1, 'dragRatio');
  cpair('Catch depth', 0, 140, 1, 'catchDepth');
  cpair('Remove at (px in front)', 0, 200, 1, 'removeAt');
  cpair('Feed speed (px/s)', 30, 600, 10, 'feedSpeed');
  return fs;
}

function cordFieldset() {
  const fs = fieldset('Cord');
  layoutNum(fs, 'Socket X', -720, 1440, 'cord', 'socketX');
  layoutNum(fs, 'Socket Y', -512, 1024, 'cord', 'socketY');
  layoutNum(fs, 'Socket angle (deg, 90 = down)', 0, 359, 'cord', 'socketAngle');
  layoutNum(fs, 'Receiver angle (deg, 90 = down)', 0, 359, 'cord', 'receiverAngle');
  layoutNum(fs, 'Segments', 8, 128, 'cord', 'segments');
  const cp = (label, min, max, step, key) => pair(fs, label, min, max, step, () => layout.cord[key], (v) => { layout.cord[key] = v; touch(); });
  cp('Length (px)', 60, 600, 1, 'length');
  cp('Gravity (px/s2)', 0, 3000, 10, 'gravity');
  cp('Stiffness', 0, 1, 0.01, 'stiffness');
  cp('End stiffness', 0, 1, 0.01, 'endStiffness');
  cp('Damping', 0, 0.3, 0.005, 'damping');
  cp('Iterations', 5, 80, 1, 'iterations');
  checkbox(fs, 'Receiver in front of hook', () => layout.layer.receiverFront, (v) => { layout.layer.receiverFront = v; touch(); });
  selectRow(fs, 'Cord layer', [['behindHook', 'Behind hook'], ['between', 'Between hook and receiver'], ['front', 'In front of all']],
    () => layout.layer.cord, (v) => { layout.layer.cord = v; touch(); });
  return fs;
}

function soundFieldset() {
  const fs = fieldset('Sound');
  pair(fs, 'Volume', 0, 100, 1, () => layout.volume, (v) => { layout.volume = v; persist(); });
  EVENTS.forEach((ev) => {
    const id = nextId('e');
    const sel = el('select', { id });
    sel.append(el('option', { value: 'none', text: '(none)' }));
    SOUND_FILES.forEach((f) => sel.append(el('option', { value: f, text: f })));
    sel.addEventListener('change', () => { layout.sounds[ev] = sel.value; persist(); say(`${ev}: ${sel.value === 'none' ? '(none)' : sel.value}`); });
    const play = el('button', { type: 'button', text: 'Play', 'aria-label': `Play ${ev}` });
    play.addEventListener('click', () => { player.unlock(); player.playFile(layout.sounds[ev]); });
    const sync = () => { sel.value = layout.sounds[ev]; };
    sync(); controls.push(sync);
    fs.append(el('div', { class: 'row' }, el('label', { for: id, text: ev }), sel, play));
  });
  return fs;
}

// 書き出し・コピー・初期化と、設定の済んだ欄の表示切り替え（finished は隠す側の欄）
function layoutFieldset(finished) {
  const fs = fieldset('Layout');
  const btns = el('div', { class: 'btns' });
  const bExport = el('button', { type: 'button', text: 'Export layout.json' });
  bExport.addEventListener('click', () => {
    const a = el('a', { href: URL.createObjectURL(new Blob([layoutToJson(layout)], { type: 'application/json' })), download: 'layout.json' });
    document.body.append(a); a.click(); a.remove();
    say('Exported layout.json');
  });
  const bCopy = el('button', { type: 'button', text: 'Copy JSON' });
  bCopy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(layoutToJson(layout)); say('Copied JSON'); } catch { say('Copy failed'); }
  });
  const bReset = el('button', { type: 'button', text: 'Reset to defaults' });
  bReset.addEventListener('click', () => {
    setLayout(normalizeLayout(DEFAULT_LAYOUT));
    scene.knobs.forEach((k) => { k.knob.tweenMs = layout.knobTweenMs; });
    persist(); applyScale(); flags.dirty = true; syncControls();
    say('Reset to defaults');
  });
  btns.append(bExport, bCopy, bReset);
  fs.append(btns);
  // 設定の済んだ欄は隠す（2026-12-15 Kaname）。Show finished settings で出せる
  const syncFinished = () => finished.forEach((f) => { f.hidden = !view.showFinished; });
  checkbox(fs, 'Show finished settings', () => view.showFinished, (v) => { view.showFinished = v; syncFinished(); });
  syncFinished();
  return fs;
}

// ---------- 全体 ----------
// 欄を上から順に作って body に並べる。作る順で id の番号が決まるので、並びは変えない
export function buildPanel() {
  controls.length = 0;
  body.textContent = '';
  const fsDisplay = displayFieldset();
  const fsDial = dialFieldset();
  const fsKnob = knobFieldset();
  const fsSlide = slideBarFieldset();
  const fsPanel = sideButtonFieldset();
  const fsLamp = lampFieldset();
  const fsNixie = nixieFieldset();
  const fsText = displayTextFieldset();
  const fsLight = lightingFieldset();
  const fsCallFx = callFxFieldset();
  const fsCallSound = callSoundFieldset();
  const fsCallOutcome = callOutcomeFieldset();
  const fsRecv = receiverFieldset();
  const fsCard = cardFieldset();
  const fsCord = cordFieldset();
  const fsSound = soundFieldset();
  const fsLayout = layoutFieldset([fsDial, fsKnob, fsSlide, fsPanel, fsLamp, fsNixie, fsText, fsRecv]);
  body.append(fsDisplay, fsDial, fsKnob, fsSlide, fsPanel, fsLamp, fsNixie, fsText, fsLight, fsCallFx, fsCallSound, fsCallOutcome, fsRecv, fsCard, fsCord, fsSound, fsLayout);
}
