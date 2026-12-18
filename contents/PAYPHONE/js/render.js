// 描画：本体と部品を base に描く → 光と暗さ → パレットへ寄せて表示。発光マスク、コードの両端、倍率、window.paletteCheck。
import { frameRect } from './knob.js';
import { yFromLevel } from './slider.js';
import { shakeOffset } from './incoming.js';
import { quantize } from './quantize.js';
import { lightingParts, combineLighting, blurPlane } from './post.js';
import { cordPixelsAlong, bayer2Mix } from './cord.js';
import { drawOrder } from './lift.js';
import { renderCard, CARD_W, displayWord } from './card.js';
import { splitMask, assignRegions, composeMask } from './side_panel.js';
import { bugIndices, layoutGlyphs, layoutBug } from './display.js';
import { W, H, canvas, vctx, ctx, stage, layout, scene, imgs, state, view, card, cord, receiver, flags, lamps, cardP, syncPostMs } from './context.js';
import { drawPicker, pickTextCanvas } from './picker.js';
import { applyInfoDark, drawInfoText } from './info_ui.js';
import { cacheGet, applyBands } from './light_breath.js';
import { applyFx, buildLight, lightKey, callColor, fxActive, fxCoversScene, endCallVisible, endRect, END_TEXT, labelK, threshold } from './call_screen.js';

// コードの色：本体側 #223333 → 受話器側 #334444 を Bayer 2x2 で混ぜる（2026-12-15 Kaname。もとは単色 #001111）
const CORD_BODY_RGB = [0x22, 0x33, 0x33];
const CORD_RECEIVER_RGB = [0x33, 0x44, 0x44];
const ANCHOR_RGB = '#ffff33';

// ---------- 発光マスク ----------
// grow.png を、常に光る白の部分と、ランプごとの赤い塊に分けて覚える
export function buildMask() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(imgs.mask, 0, 0);
  const d = x.getImageData(0, 0, W, H).data;
  // 赤の塊は、重なるランプが点いているときだけ光る（小さいランプ lamp も含む）
  const { white, regions } = splitMask(d, W, H);
  const ls = scene.panelLamps.map((l) => ({ ...l }));
  if (scene.lamp) ls.push({ key: 'lamp', x: scene.lamp.x, y: scene.lamp.y, w: imgs.lampOn.width, h: imgs.lampOn.height });
  state.maskParts = { white, regions: assignRegions(regions, ls) };
  state.maskCache.clear();
}
// 今のランプの点き方に合ったマスクとぼかしたマスク（組み合わせごとに覚える）
function currentMask() {
  const on = { ...lamps(), lamp: state.lamp };
  const keys = state.maskParts.regions.filter((r) => r.key).map((r) => (on[r.key] ? 1 : 0)).join('');
  const key = `${keys}|${layout.dark.feather}`;
  let e = state.maskCache.get(key);
  if (!e) {
    if (state.maskCache.size >= 8) state.maskCache.clear();
    const mask = composeMask(state.maskParts.white, state.maskParts.regions, on);
    e = { mask, blur: blurPlane(mask, W, H, layout.dark.feather) };
    state.maskCache.set(key, e);
  }
  return e;
}

// ---------- 描画の流れ ----------
// 画面の描き直しは、中身かパラメータが変わった（dirty）ときだけ。動きの無いフレームでは呼ばれない（app.js の tick 参照）。
export function draw() {
  flags.dirty = false; flags.flickerDirty = false;
  if (fxCoversScene(state.callFx.phase)) { drawCallOnly(); return; } // 通話画面の間は公衆電話を描かない
  drawScene();
  postProcess();
}
// チラツキの分を足した光の強さ
const glowIntensity = () => Math.max(0, layout.glow.intensity + (layout.flicker.enabled ? state.flicker : 0));
// 光の強さだけが変わったとき：画面と光は前のまま、足し直してパレットへ寄せるだけ
export function drawFlicker() {
  flags.flickerDirty = false;
  if (!state.parts || !layout.glow.enabled || fxActive(state.callFx)) return; // 通話画面の間はチラツキを止める
  const t0 = performance.now();
  finish(combineLighting(state.parts, glowIntensity()));
  state.postMs = performance.now() - t0;
  syncPostMs();
}

// パレットへ寄せて（Compare なら右半分は寄せない）表示する
function finish(out) {
  let fin = out;
  if (layout.quant.enabled) {
    fin = new Uint8ClampedArray(out);
    quantize(fin, W, H, state.palette, { metric: layout.quant.metric, dither: layout.quant.dither, strength: layout.quant.ditherStrength });
    if (state.compare) {
      for (let y = 0; y < H; y++) fin.set(out.subarray((y * W + W / 2) * 4, (y * W + W) * 4), (y * W + W / 2) * 4);
    }
  }
  if (fxActive(state.callFx)) { // パレットへ寄せたあとの画面に網と光を重ねる（使う色はパレットの色と黒だけ）
    if (fin === out) fin = new Uint8ClampedArray(out);
    applyFx(fin, W, H, state.callFx, layout.callFx, lightImage());
  }
  if (state.info.open) { if (fin === out) fin = new Uint8ClampedArray(out); applyInfoDark(fin); } // Info：網で暗くする（光も寄せもかけない）
  vctx.putImageData(new ImageData(fin, W, H), 0, 0);
  if (state.pick.open) drawPicker();
  drawEndCall();
  if (state.info.open) drawInfoText();
}

// ---------- 通話画面 ----------
// 光の画像は、色か callFx の値が変わるまで覚えておく
export const lightColor = () => callColor(layout.callFx.color, state.callSeed, state.callPlan ? state.callPlan.connected : true);
function lightImage() {
  const name = lightColor(), fx = layout.callFx;
  const lit = state.callFx.phase === 'lit' && state.breath.peakNow !== null; // lit の間だけ、音で動く強さを使う
  const f = lit ? { ...fx, peak: state.breath.peakNow } : fx;
  const base = cacheGet(state.lightCache, lightKey(f, name), () => buildLight(f, name, W, H), 32);
  if (!lit || !state.breath.bands) return base;
  const g = state.glitchImg;
  if (!g || g.bands !== state.breath.bands || g.base !== base) state.glitchImg = { bands: state.breath.bands, base, data: applyBands(base, W, H, state.breath.bands) };
  return state.glitchImg.data;
}
// 公衆電話を描かない phase：黒か光だけの画面
function drawCallOnly() {
  const fin = new Uint8ClampedArray(W * H * 4);
  applyFx(fin, W, H, state.callFx, layout.callFx, lightImage());
  vctx.putImageData(new ImageData(fin, W, H), 0, 0);
  drawEndCall();
}
// End call の文字の矩形（押せる範囲の元）
export function endCallRect() {
  const t = pickTextCanvas(END_TEXT);
  return endRect(layout.callFx, W, H, t.width, t.height);
}
// 掛けた先の番号（デモ）：画面中央と最下部のあいだの真ん中に、光と同じ網で浮かび上がらせる
const CALL_LABEL_Y = Math.round((H / 2 + H) / 2) - 6;
const labelPix = new Map(); // 文字ごとの、白い画素の並び
function drawCallLabel() {
  const k = labelK(state.callFx, layout.callFx);
  if (k <= 0 || !state.callLabel) return;
  let px = labelPix.get(state.callLabel);
  if (!px) {
    const t = pickTextCanvas(state.callLabel);
    const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
    const pts = [];
    for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) if (d[(y * t.width + x) * 4 + 3]) pts.push(x, y);
    px = { w: t.width, pts };
    if (labelPix.size > 16) labelPix.clear();
    labelPix.set(state.callLabel, px);
  }
  const ox = Math.floor((W - px.w) / 2), oy = CALL_LABEL_Y;
  vctx.fillStyle = '#ffffff';
  for (let i = 0; i < px.pts.length; i += 2) {
    const x = ox + px.pts[i], y = oy + px.pts[i + 1];
    if (threshold(x, y) < k / 16) vctx.fillRect(x, y, 1, 1);
  }
}
function drawEndCall() {
  drawCallLabel();
  if (!endCallVisible(state.callFx, layout.callFx)) return;
  const r = endCallRect();
  vctx.drawImage(pickTextCanvas(END_TEXT), r.x, r.y);
}

// 後処理：暗さ・光 → パレットへ寄せる。base（ctx）から最終画面（vctx）を作る。
function postProcess() {
  const t0 = performance.now();
  const base = ctx.getImageData(0, 0, W, H);
  let out = base.data;
  if (layout.glow.enabled) {
    const m = currentMask();
    state.parts = lightingParts(base.data, m.mask, W, H, layout.glow, layout.dark, m.blur);
    out = combineLighting(state.parts, glowIntensity());
  }
  finish(out);
  state.postMs = performance.now() - t0;
  syncPostMs();
}

// ---------- 本体と部品 ----------
function drawScene() {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(imgs.background, 0, 0); // 最奥の背景
  ctx.drawImage(scene.base, 0, 0);
  scene.tubes.forEach((t, i) => ctx.drawImage(imgs.nixie[state.nixie.digits[i]], t.x, t.y));
  if (scene.lamp) ctx.drawImage(state.lamp ? imgs.lampOn : imgs.lampOff, scene.lamp.x, scene.lamp.y);
  const on = lamps();
  scene.panelLamps.forEach((l) => ctx.drawImage(on[l.key] ? imgs.panel[l.key].on : imgs.panel[l.key].off, l.x, l.y));
  scene.buttons.forEach((b, i) => ctx.drawImage(state.buttonPushed === i ? imgs.buttonPush : imgs.buttonUnpush, b.x, b.y));
  scene.knobs.forEach((k) => {
    const f = frameRect(k.knob.frame);
    ctx.drawImage(k.sheet, f.sx, f.sy, f.w, f.h, k.x, k.y, 48, 48);
  });
  scene.dial.forEach((c, i) => {
    const set = imgs.dial[c.key];
    ctx.drawImage(state.dialPushed === i ? set.push : set.def, c.x, c.y);
  });
  layout.sliders.forEach((s, i) => ctx.drawImage(imgs.slide[i], s.x, yFromLevel(s.y, state.sliderLevels[i]) + shakeOffset(state.sliderShake[i])));
  drawDisplayText();
  if (card.visible) drawCard();
  for (const part of drawOrder(layout.layer)) {
    if (part === 'hook') { const h = receiver.hookPos(layout); ctx.drawImage(imgs.hook, h.x, h.y); }
    else if (part === 'receiver') { const r = receiver.pos(layout); ctx.drawImage(imgs.receiver, r.x, r.y); }
    else drawCord();
  }
  if (view.anchors) {
    ctx.fillStyle = ANCHOR_RGB;
    ctx.fillRect(layout.card.slotX - CARD_W / 2, layout.card.slotY, CARD_W, 1);
    ctx.fillRect(layout.card.ejectX - CARD_W / 2, layout.card.ejectY, CARD_W, 1);
    const e = cordEnds();
    ctx.fillStyle = ANCHOR_RGB;
    for (const p of [e.a, e.b]) ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
  }
}

// 表示窓の文字（言葉は Waiting / Remaining / Thanks を同じ位置に。言葉でなければ数字）
function drawDisplayText() {
  const t = layout.text;
  const word = displayWord(card, state.number, state.incoming);
  if (word) { ctx.drawImage(imgs[word], t.waitingX, t.waitingY); return; }
  // max 字を超えたらバグ表示（バグ文字が digit.png に無ければ、右の max 字を普通に出す）
  const bug = bugIndices(state.number, t.maxDigits, view.bugGlyphs.length);
  const list = bug ? layoutBug(bug, view.bugGlyphs, t.digitX, t.spacing)
    : layoutGlyphs(state.number.slice(-t.maxDigits), view.glyphs, t.digitX, t.spacing);
  for (const g of list) {
    ctx.drawImage(imgs.digit, g.sx, 0, g.sw, view.digitH, g.dx, t.digitY, g.sw, view.digitH);
  }
}

function drawCard() {
  const buf = view.cardImage.data;
  buf.fill(0);
  renderCard(buf, W, H, view.cardSrc, cardP(), card.d);
  view.cardCanvas.getContext('2d').putImageData(view.cardImage, 0, 0);
  ctx.drawImage(view.cardCanvas, 0, 0);
}

function drawCord() {
  const pix = cordPixelsAlong(cord.points(), W, H, 10); // t：0 = 本体側の取り付け口、1 = 受話器側
  const buf = view.cordImage.data;
  buf.fill(0);
  for (const [k, t] of pix) {
    const o = k * 4, x = k % W, y = (k - x) / W;
    const c = bayer2Mix(CORD_BODY_RGB, CORD_RECEIVER_RGB, t, x, y);
    buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255;
  }
  view.cordCanvas.getContext('2d').putImageData(view.cordImage, 0, 0);
  ctx.drawImage(view.cordCanvas, 0, 0);
}

// コードの両端：本体側の取り付け口と、受話器の anchor
function cordEnds() {
  const r = receiver.pos(layout), c = layout.cord;
  return {
    a: { x: c.socketX, y: c.socketY, angle: c.socketAngle },
    b: { x: r.x + layout.receiver.anchorX, y: r.y + layout.receiver.anchorY, angle: c.receiverAngle },
  };
}
// layout の値をコードの物理に反映し、両端を置き直す（毎コマ）
export function syncCord() {
  const { segments, length, gravity, stiffness, endStiffness, damping, iterations } = layout.cord;
  cord.configure({ segments, length, gravity, stiffness, endStiffness, damping, iterations });
  const e = cordEnds();
  cord.setEnds(e.a, e.b);
}

// 画面の全ピクセルが palette.png の色に収まっているか数える（画面外の色の数を返す）
window.paletteCheck = () => {
  draw();
  const d = vctx.getImageData(0, 0, W, H).data;
  let bad = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (!state.paletteSet.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) bad++;
  }
  return bad;
};

// ---------- 倍率 ----------
function currentScale() {
  const full = document.fullscreenElement === stage; // サイト版の全画面：選んだ倍率に関わらず、入る最大の整数倍
  if (layout.scale !== 'Auto' && !full) return parseInt(layout.scale, 10);
  const cs = getComputedStyle(stage);
  const bar = full ? null : document.getElementById('scale-bar'); // サイト版：ボタンの行の分は絵に使えない
  const aw = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const ah = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (bar ? bar.offsetHeight : 0);
  return Math.max(1, Math.floor(Math.min(aw / W, ah / H)));
}
export function applyScale() {
  const s = currentScale();
  canvas.style.width = W * s + 'px';
  canvas.style.height = H * s + 'px';
  return s;
}
