// 通話画面（暗転・中央の光・End call）の画面から切り離したロジック。Node でも動く。
// 網（4x4 Bayer、17段）、phase の進み、中央の光の段、シードから色。描画とポインタは render.js / input.js が呼ぶ。

import { seedIndex } from './call_audio.js';

export const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
// x, y は 720x512 の論理座標。0〜1 の間の値
export const threshold = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;
// 進み具合 p（0〜1）→ 17段の k（0〜16）
export const stepK = (p) => Math.max(0, Math.min(16, Math.floor(p * 16 + 1e-9)));

export const COLOR_NAMES = ['white', 'red', 'green', 'yellow', 'blue', 'purple'];
export const COLOR_CHOICES = ['seed', ...COLOR_NAMES];
// 0 段目は黒。1〜8 段目は palette.png の行の左半分を暗い順に
export const RAMPS = {
  white: ['222222', '444444', '555555', '777777', '888888', 'AAAAAA', 'CCCCCC', 'EEEEEE'],
  red: ['330000', '551111', '881111', 'BB2222', 'EE2233', 'FF6655', 'EE9999', 'EECCCC'],
  green: ['002211', '113322', '115533', '117744', '119955', '33BB66', '66CC88', '99EEBB'],
  yellow: ['221100', '333300', '554400', '776600', '997700', 'BB9922', 'CCBB55', 'EEDD88'],
  blue: ['001144', '112277', '2222BB', '3344EE', '5566FF', '7799FF', '99BBFF', 'CCDDEE'],
  purple: ['221133', '441155', '662288', '8822BB', 'BB33EE', 'CC66EE', 'DD99EE', 'DDCCEE'],
};
export const rampRgb = (name) => [[0, 0, 0], ...RAMPS[name].map((h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)])];

// ---------- 色 ----------
// シードから取り出す：seedPick(seed, 'lightColor') % 6（js/call_audio.js）
export function colorIndexFromSeed(seed) {
  return seed == null ? 0 : seedIndex(seed, 'lightColor', 6);
}
// callFx.color（seed か色の名前）と callSeed から、使う色の名前
export const resolveColor = (setting, seed) => (COLOR_NAMES.includes(setting) ? setting : COLOR_NAMES[colorIndexFromSeed(seed)]);

// 通話の光の色：色に固定していればその色。seed のときは、つながらない通話だけ red、それ以外はシードの色
export const callColor = (setting, seed, connected) => (COLOR_NAMES.includes(setting) ? setting : connected === false ? 'red' : resolveColor(setting, seed));

// ---------- 中央の光 ----------
const smooth = (f) => f * f * (3 - 2 * f);
// (x, y) の画素の段（0〜8）
export function lightLevel(x, y, fx) {
  const r = Math.sqrt(((x - fx.centerX) / fx.radiusX) ** 2 + ((y - fx.centerY) / fx.radiusY) ** 2);
  const f = Math.max(0, 1 - r);
  const v = fx.peak * smooth(f);
  const lo = Math.floor(v), fr = v - lo;
  return Math.min(8, threshold(x, y) < fr ? lo + 1 : lo);
}
// 画面全体の光の画像（RGBA）。段 0 は黒（不透明）
export function buildLight(fx, colorName, W, H) {
  const rgb = rampRgb(colorName);
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = rgb[lightLevel(x, y, fx)], o = (y * W + x) * 4;
    out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
  }
  return out;
}
// 光の画像を作り直すかどうかの鍵（色と、光に効く値）
export const lightKey = (fx, colorName) => [colorName, fx.peak, fx.radiusX, fx.radiusY, fx.centerX, fx.centerY].join('|');

// ---------- phase の進み ----------
export const PHASES = ['none', 'fadeOut', 'black1', 'lightIn', 'lit', 'lightOut', 'black2', 'fadeIn'];
const NEXT = { fadeOut: 'black1', black1: 'lightIn', lightIn: 'lit', lightOut: 'black2', black2: 'fadeIn', fadeIn: 'none' };
const LENGTH = { fadeOut: 'fadeMs', black1: 'pauseMs', lightIn: 'lightMs', lightOut: 'lightMs', black2: 'pauseMs', fadeIn: 'fadeMs' };

export const newFx = () => ({ phase: 'none', t: 0 });
export const fxActive = (fx) => fx.phase !== 'none';
// 公衆電話の画面を描かなくてよい phase（黒か光だけ）
export const fxCoversScene = (phase) => phase !== 'none' && phase !== 'fadeOut' && phase !== 'fadeIn';
// connected になったとき
export function fxStart(fx) { fx.phase = 'fadeOut'; fx.t = 0; }
// lit に入ってから endDelayMs 経ったら End call が出る（lit の間だけ）
export const endCallVisible = (fx, cfg) => fx.phase === 'lit' && fx.t >= cfg.endDelayMs;
// End call を押した。出ているときだけ lightOut へ。押せたら true
export function fxPressEnd(fx, cfg) {
  if (!endCallVisible(fx, cfg)) return false;
  fx.phase = 'lightOut'; fx.t = 0;
  return true;
}
// dtMs 進める。返すのは出来事の並び（'hang' = fadeIn が終わって none に戻った）。時間が 0 の phase は即座に次へ
export function fxStep(fx, dtMs, cfg) {
  const events = [];
  if (fx.phase === 'none') return events;
  fx.t += dtMs;
  for (let guard = 0; guard < 16; guard++) {
    if (fx.phase === 'lit' || fx.phase === 'none') break;
    const len = cfg[LENGTH[fx.phase]];
    if (fx.t < len) break; // 長さ 0 は t >= 0 なので、そのまま次へ進む
    fx.t -= len;
    fx.phase = NEXT[fx.phase];
    if (fx.phase === 'none') { fx.t = 0; events.push('hang'); break; }
  }
  return events;
}
// 今の phase の進み具合（0〜1）。長さ 0 なら 1
export function fxProgress(fx, cfg) {
  const key = LENGTH[fx.phase];
  if (!key) return 0;
  const len = cfg[key];
  return len > 0 ? Math.max(0, Math.min(1, fx.t / len)) : 1;
}

// ---------- 網を重ねる ----------
// 画面 fin（RGBA、パレットへ寄せたあと）に、今の phase の網と光を重ねる。light は buildLight の画像
export function applyFx(fin, W, H, fx, cfg, light) {
  const ph = fx.phase;
  if (ph === 'none') return;
  let mode, k = 0;
  if (ph === 'fadeOut') { mode = 'fade'; k = stepK(fxProgress(fx, cfg)); }
  else if (ph === 'fadeIn') { mode = 'fade'; k = 16 - stepK(fxProgress(fx, cfg)); }
  else if (ph === 'black1' || ph === 'black2') mode = 'black';
  else if (ph === 'lightIn') { mode = 'light'; k = stepK(fxProgress(fx, cfg)); }
  else if (ph === 'lightOut') { mode = 'light'; k = 16 - stepK(fxProgress(fx, cfg)); }
  else mode = 'lit';
  if (mode === 'fade' && k === 0) return;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    const sw = threshold(x, y) < k / 16;
    if (mode === 'fade') { if (sw) { fin[o] = 0; fin[o + 1] = 0; fin[o + 2] = 0; fin[o + 3] = 255; } continue; }
    if (mode === 'black' || (mode === 'light' && !sw)) { fin[o] = 0; fin[o + 1] = 0; fin[o + 2] = 0; fin[o + 3] = 255; continue; }
    fin[o] = light[o]; fin[o + 1] = light[o + 1]; fin[o + 2] = light[o + 2]; fin[o + 3] = 255;
  }
}

// ---------- End call ----------
export const END_TEXT = 'End call';
export const END_PAD = 4;
// 文字の矩形（右端が W - margin、下端が H - margin）。w, h は文字の絵の大きさ
export const endRect = (cfg, W, H, w, h) => ({ x: W - cfg.endMargin - w, y: H - cfg.endMargin - h, w, h });
// 押せる範囲は文字の矩形の周り 4px まで
export const endHit = (px, py, r) => px >= r.x - END_PAD && px < r.x + r.w + END_PAD && py >= r.y - END_PAD && py < r.y + r.h + END_PAD;

// ---------- 掛けた先の番号（デモ） ----------
// 「ノブ4つ - 番号 - スライダー4つ」。例：'(3,0,9,1) - 0123 - [0,5,10,2]'
export const callLabel = (knobLevels, number, sliderLevels) => `(${knobLevels.join(',')}) - ${number} - [${sliderLevels.join(',')}]`;
// 文字が見えている割合（0〜16 段）。光と同じ網で、lightIn で浮かび、lightOut で沈む。黒の間は 0
export function labelK(fx, cfg) {
  const ph = fx.phase;
  if (ph === 'lightIn') return stepK(fxProgress(fx, cfg));
  if (ph === 'lit') return 16;
  if (ph === 'lightOut') return 16 - stepK(fxProgress(fx, cfg));
  return 0;
}
