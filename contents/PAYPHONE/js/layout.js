import { METRICS, DITHERS } from './quantize.js';
import { COLOR_CHOICES } from './call_screen.js';
import { OUTCOME_FORCE } from './call_audio.js';
// 設定（位置・音の選択・音量・倍率）の持ち方・読み書き。
export const EVENTS = ['dialDown', 'dialUp', 'knobStep', 'sliderStep', 'lampToggle', 'hookUp', 'hookDown', 'cardInsert', 'cardEject', 'cardBeep', 'buttonDown', 'buttonUp', 'ring', 'overflow', 'knobLocked', 'sliderLocked'];
export const SOUND_FILES = ['beep-01', 'buzzer', 'call', 'card-01', 'card-02', 'card-03', 'card-04', 'click-01', 'click-02', 'click-03', 'click-04', 'hookswitch_down', 'hookswitch_up', 'lock-01', 'lock-02'];
export const SCALES = ['Auto', '1x', '2x', '3x'];
export const CORD_LAYERS = ['behindHook', 'between', 'front'];
export const STORAGE_KEY = 'payphone.layout';

export const DEFAULT_LAYOUT = {
  scale: 'Auto',
  volume: 80,
  knobTweenMs: 30,
  sliders: [
    { x: 390, y: 276 },
    { x: 418, y: 276 },
    { x: 446, y: 276 },
    { x: 474, y: 276 },
  ],
  hook: { x: 129, y: 200 },
  receiver: { offsetX: 7, offsetY: -170, anchorX: 28, anchorY: 231, snap: 12 },
  lift: { hookPx: 4, receiverPx: 8, ms: 120 },
  cord: {
    socketX: 218, socketY: 86, socketAngle: 90, receiverAngle: 90,
    segments: 48, length: 240, gravity: 900, stiffness: 0.35, endStiffness: 0.6, damping: 0.04, iterations: 30,
  },
  layer: { receiverFront: true, cord: 'between' },
  card: { slotX: 317, slotY: 250, ejectX: 317, ejectY: 289, tilt: 55, focal: 420, approach: 60, dragRatio: 1.5, catchDepth: 30, feedSpeed: 180, removeAt: 10 },
  // 光のチラツキ：intensity を ±amount の中でランダムに上下させる。次に変わるまで ms×(0.5〜1.5)
  flicker: { enabled: true, amount: 0.08, ms: 60 },
  seed: { delay: 2 }, // 操作が止まってから、シードを出すまでの秒数
  text: {
    waitingX: 254, waitingY: 38, digitX: 258, digitY: 44, spacing: 1, maxDigits: 12,
  },
  glow: { enabled: true, blur: 3, intensity: 1.2, threshold: 0.25, reach: 12, res: 'auto', temp: 6500 },
  dark: { amount: 0.6, feather: 4 },
  quant: { enabled: true, metric: 'oklab', dither: 'none', ditherStrength: 0.5 },
  // 通話画面（第6段）。時間は ms、色は seed（シードで選ぶ）か固定
  callFx: { fadeMs: 900, pauseMs: 400, lightMs: 1200, peak: 2.5, radiusX: 248, radiusY: 178, centerX: 360, centerY: 256, endDelayMs: 3000, endMargin: 8, color: 'seed', breath: 0.5, levelRef: 0.2, levelAttackMs: 40, levelReleaseMs: 300, busyPeak: 2, glitchVisual: true, glitchVisualMs: 50 },
  // 通話の音（第7段）。音量は 0〜100、layerChance は重ねA・B がそれぞれ鳴る確率、decoMinS / decoMaxS は飾りの間隔の範囲（秒）
  callSound: { volume: 100, base: 100, layerA: 80, layerB: 80, decoA: 90, decoB: 90, layerChance: 0.7, decoMinS: 5, decoMaxS: 30 },
  // つながり方と、通話が切れること（第8段）。音量は 0〜100、dropMinS / dropMaxS は切れるまでの秒、force は確かめる用（seed / connected / failed）
  callOutcome: { connectChance: 0.9, dropMinS: 5, dropMaxS: 30, announceVolume: 100, busyVolume: 70, glitchVolume: 90, force: 'seed' },
  sounds: {
    dialDown: 'click-01',
    dialUp: 'none',
    knobStep: 'click-02',
    sliderStep: 'click-03',
    lampToggle: 'click-01',
    hookUp: 'hookswitch_up',
    hookDown: 'hookswitch_down',
    cardInsert: 'card-01',
    cardEject: 'card-02',
    cardBeep: 'beep-01',
    buttonDown: 'click-04',
    buttonUp: 'none',
    ring: 'call',
    overflow: 'buzzer',
    knobLocked: 'lock-01',
    sliderLocked: 'lock-02',
  },
};

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function mergeOne(def, over) {
  if (Array.isArray(def)) {
    return def.map((d, i) => mergeOne(d, Array.isArray(over) ? over[i] : undefined));
  }
  if (isObj(def)) {
    const out = {};
    for (const k of Object.keys(def)) out[k] = mergeOne(def[k], isObj(over) ? over[k] : undefined);
    return out;
  }
  return typeof over === typeof def && !(typeof over === 'number' && !Number.isFinite(over)) ? over : def;
}

// 知らないキーは捨て、足りないキーは既定値で埋める。overrides は後ろほど優先。
export function mergeLayout(defaults, ...overrides) {
  let cur = mergeOne(defaults, undefined);
  for (const o of overrides) {
    if (o == null) continue;
    cur = mergeOne(cur, o);
  }
  return cur;
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// 範囲と選択肢の検査（壊れた保存値を直す）。
export function normalizeLayout(l) {
  const out = mergeLayout(DEFAULT_LAYOUT, l);
  if (!SCALES.includes(out.scale)) out.scale = DEFAULT_LAYOUT.scale;
  out.volume = clamp(Math.round(out.volume), 0, 100);
  out.knobTweenMs = clamp(Math.round(out.knobTweenMs), 0, 300);
  out.sliders = out.sliders.map((s) => ({ x: Math.round(s.x), y: Math.round(s.y) }));
  const ri = (v, lo, hi) => clamp(Math.round(v), lo, hi);
  const rf = (v, lo, hi) => clamp(v, lo, hi);
  out.hook = { x: ri(out.hook.x, -720, 1440), y: ri(out.hook.y, -512, 1024) };
  const r = out.receiver;
  out.receiver = {
    offsetX: ri(r.offsetX, -720, 720), offsetY: ri(r.offsetY, -512, 512),
    anchorX: ri(r.anchorX, 0, 56), anchorY: ri(r.anchorY, 0, 232), snap: ri(r.snap, 0, 64),
  };
  out.lift = { hookPx: ri(out.lift.hookPx, 0, 32), receiverPx: ri(out.lift.receiverPx, 0, 64), ms: ri(out.lift.ms, 0, 1000) };
  const c = out.cord;
  out.cord = {
    socketX: ri(c.socketX, -720, 1440), socketY: ri(c.socketY, -512, 1024),
    socketAngle: ((ri(c.socketAngle, -720, 720) % 360) + 360) % 360,
    receiverAngle: ((ri(c.receiverAngle, -720, 720) % 360) + 360) % 360,
    segments: ri(c.segments, 8, 128), length: ri(c.length, 60, 600), gravity: ri(c.gravity, 0, 3000),
    stiffness: rf(c.stiffness, 0, 1), endStiffness: rf(c.endStiffness, 0, 1), damping: rf(c.damping, 0, 0.3),
    iterations: ri(c.iterations, 5, 80),
  };
  const k = out.card;
  out.card = {
    slotX: ri(k.slotX, 0, 720), slotY: ri(k.slotY, 0, 512), ejectX: ri(k.ejectX, 0, 720), ejectY: ri(k.ejectY, 0, 512), tilt: rf(k.tilt, 5, 90), focal: ri(k.focal, 150, 2000),
    approach: ri(k.approach, 0, 200), dragRatio: rf(k.dragRatio, 0.5, 4), catchDepth: ri(k.catchDepth, 0, 140), feedSpeed: ri(k.feedSpeed, 30, 600), removeAt: ri(k.removeAt, 0, 200),
  };
  const t = out.text;
  out.flicker = { enabled: !!out.flicker.enabled, amount: clamp(Math.round(out.flicker.amount * 100) / 100, 0, 2), ms: clamp(Math.round(out.flicker.ms), 16, 1000) };
  out.seed = { delay: clamp(Math.round(out.seed.delay * 2) / 2, 0, 10) };
  out.text = {
    waitingX: ri(t.waitingX, -720, 1440), waitingY: ri(t.waitingY, -512, 1024),
    digitX: ri(t.digitX, -720, 1440), digitY: ri(t.digitY, -512, 1024),
    spacing: ri(t.spacing, -4, 8), maxDigits: ri(t.maxDigits, 1, 24),
  };
  const gl = out.glow, dk = out.dark, qn = out.quant;
  const h = (v, lo, hi) => clamp(Math.round(v * 20) / 20, lo, hi);
  out.glow = {
    enabled: !!gl.enabled, blur: clamp(Math.round(gl.blur * 2) / 2, 0, 32), intensity: h(gl.intensity, 0, 4),
    threshold: clamp(Math.round(gl.threshold * 100) / 100, 0, 1), reach: clamp(Math.round(gl.reach * 2) / 2, 0, 64),
    res: ['auto', '1', '2', '4'].includes(gl.res) ? gl.res : 'auto',
    temp: clamp(Math.round(gl.temp / 100) * 100, 1500, 12000),
  };
  out.dark = { amount: clamp(Math.round(dk.amount * 100) / 100, 0, 1), feather: clamp(Math.round(dk.feather * 2) / 2, 0, 32) };
  out.quant = {
    enabled: !!qn.enabled,
    metric: METRICS.includes(qn.metric) ? qn.metric : DEFAULT_LAYOUT.quant.metric,
    dither: DITHERS.includes(qn.dither) ? qn.dither : DEFAULT_LAYOUT.quant.dither,
    ditherStrength: h(qn.ditherStrength, 0, 1),
  };
  // 通話画面：範囲の外は既定に戻す
  const cf = out.callFx, D = DEFAULT_LAYOUT.callFx;
  const inRange = (v, lo, hi, step, d) => (v >= lo && v <= hi && Math.abs(v / step - Math.round(v / step)) < 1e-9 ? v : d);
  out.callFx = {
    fadeMs: inRange(cf.fadeMs, 0, 5000, 50, D.fadeMs), pauseMs: inRange(cf.pauseMs, 0, 5000, 50, D.pauseMs), lightMs: inRange(cf.lightMs, 0, 5000, 50, D.lightMs),
    peak: inRange(cf.peak, 0, 8, 0.5, D.peak), radiusX: inRange(cf.radiusX, 16, 720, 1, D.radiusX), radiusY: inRange(cf.radiusY, 16, 512, 1, D.radiusY),
    centerX: inRange(cf.centerX, 0, 720, 1, D.centerX), centerY: inRange(cf.centerY, 0, 512, 1, D.centerY),
    endDelayMs: inRange(cf.endDelayMs, 0, 10000, 100, D.endDelayMs), endMargin: inRange(cf.endMargin, 0, 64, 1, D.endMargin),
    color: COLOR_CHOICES.includes(cf.color) ? cf.color : D.color,
    breath: inRange(cf.breath, 0, 4, 0.125, D.breath), levelRef: inRange(cf.levelRef, 0.01, 1, 0.01, D.levelRef),
    levelAttackMs: inRange(cf.levelAttackMs, 1, 1000, 1, D.levelAttackMs), levelReleaseMs: inRange(cf.levelReleaseMs, 1, 3000, 1, D.levelReleaseMs),
    busyPeak: inRange(cf.busyPeak, 0, 8, 0.125, D.busyPeak), glitchVisual: typeof cf.glitchVisual === 'boolean' ? cf.glitchVisual : D.glitchVisual,
    glitchVisualMs: inRange(cf.glitchVisualMs, 10, 500, 1, D.glitchVisualMs),
  };
  const cs = out.callSound;
  const vol = (v) => clamp(Math.round(v), 0, 100);
  out.callSound = {
    volume: vol(cs.volume), base: vol(cs.base), layerA: vol(cs.layerA), layerB: vol(cs.layerB), decoA: vol(cs.decoA), decoB: vol(cs.decoB),
    layerChance: clamp(Math.round(cs.layerChance * 20) / 20, 0, 1),
    decoMinS: clamp(Math.round(cs.decoMinS), 1, 120), decoMaxS: clamp(Math.round(cs.decoMaxS), 1, 120),
  };
  const co = out.callOutcome;
  out.callOutcome = {
    connectChance: clamp(Math.round(co.connectChance * 20) / 20, 0, 1),
    dropMinS: clamp(Math.round(co.dropMinS), 1, 300), dropMaxS: clamp(Math.round(co.dropMaxS), 1, 300),
    announceVolume: vol(co.announceVolume), busyVolume: vol(co.busyVolume), glitchVolume: vol(co.glitchVolume),
    force: OUTCOME_FORCE.includes(co.force) ? co.force : DEFAULT_LAYOUT.callOutcome.force,
  };
  if (!CORD_LAYERS.includes(out.layer.cord)) out.layer.cord = DEFAULT_LAYOUT.layer.cord;
  for (const ev of EVENTS) {
    if (out.sounds[ev] !== 'none' && !SOUND_FILES.includes(out.sounds[ev])) out.sounds[ev] = DEFAULT_LAYOUT.sounds[ev];
  }
  return out;
}

// 既定値 ← layout.json（あれば。404 は無視）← localStorage。site（サイト版）のときは localStorage を読まず、倍率は Auto で始める
export async function loadLayout(storage = globalThis.localStorage, fetchFn = globalThis.fetch, site = false) {
  let fromFile = null;
  try {
    const res = await fetchFn('layout.json', { cache: 'no-store' });
    if (res.ok) fromFile = await res.json();
  } catch { /* 無くても動く */ }
  let fromStorage = null;
  if (!site) try { fromStorage = JSON.parse(storage.getItem(STORAGE_KEY)); } catch { /* 壊れていたら無視 */ }
  const out = normalizeLayout(mergeLayout(DEFAULT_LAYOUT, fromFile, fromStorage));
  if (site) out.scale = 'Auto';
  return out;
}

export function saveLayout(layout, storage = globalThis.localStorage, site = false) {
  if (site) return;
  try { storage.setItem(STORAGE_KEY, JSON.stringify(layout)); } catch { /* 容量など */ }
}

export const layoutToJson = (layout) => JSON.stringify(layout, null, 2) + '\n';
