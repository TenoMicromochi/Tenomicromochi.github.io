// 第9段：通話画面の中央の光が、音で息をし、切れると乱れる。画面と Web Audio から切り離したロジック（Node でも動く）。
// 音の大きさ（RMS）→ なめらかな level → 光の強さ peakNow。glitch の間は光の画像を横の帯に分けてずらす。

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// 1/8 段刻みに丸める
export const roundEighth = (v) => Math.round(v * 8) / 8;

// 時間領域の値（-1〜1）の RMS
export function rmsOf(buf) {
  if (!buf.length) return 0;
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}
// RMS → 0〜1（ref の RMS で 1）
export const levelFromRms = (rms, ref) => Math.min(1, Math.max(0, rms) / Math.max(1e-6, ref));

// 追いかけ：上がるときは attackMs、下がるときは releaseMs の時定数。s は今の値、target は目標（0〜1）
export function followLevel(s, target, dtMs, attackMs, releaseMs) {
  if (!(dtMs > 0)) return s;
  const tau = Math.max(1e-6, target > s ? attackMs : releaseMs);
  const v = s + (target - s) * (1 - Math.exp(-dtMs / tau));
  return clamp(v, 0, 1);
}

// 音の stage と level（0〜1）から光の強さ（0〜8、1/8 刻み）。lit の間だけ使う
export function peakNow(stage, level, fx) {
  let p;
  if (stage === 'normal' || stage === 'announce') p = fx.peak + fx.breath * (level - 0.5) * 2;
  else if (stage === 'gap') p = 0;
  else if (stage === 'busy') p = fx.busyPeak * level;
  else p = fx.peak; // glitch・idle
  return roundEighth(clamp(p, 0, 8));
}

// ---------- 崩れ方 ----------
// 高さ H を、高さ 4〜16px の帯に分ける（最後の帯だけ余りで短くなる）。ずれは -16〜+16（整数）、30% は黒。rand は 0 以上 1 未満を返す関数
export function makeBands(H, rand) {
  const bands = [];
  for (let y = 0; y < H;) {
    const h = Math.min(H - y, 4 + Math.floor(rand() * 13));
    const dx = Math.floor(rand() * 33) - 16;
    const black = rand() < 0.3;
    bands.push({ y, h, dx, black });
    y += h;
  }
  return bands;
}
// 光の画像（RGBA）を帯ごとに横へずらし、黒の帯は真っ黒にした新しい配列を返す。はみ出た所は黒（不透明）
export function applyBands(light, W, H, bands) {
  const out = new Uint8ClampedArray(light.length);
  for (let i = 3; i < out.length; i += 4) out[i] = 255;
  for (const b of bands) {
    if (b.black) continue;
    for (let y = b.y; y < b.y + b.h && y < H; y++) {
      const row = y * W * 4;
      for (let x = 0; x < W; x++) {
        const sx = x - b.dx;
        if (sx < 0 || sx >= W) continue;
        const o = row + x * 4, s = row + sx * 4;
        out[o] = light[s]; out[o + 1] = light[s + 1]; out[o + 2] = light[s + 2];
      }
    }
  }
  return out;
}

// ---------- 光の画像の記憶（古いものから捨てる。最大 max 枚） ----------
export function cacheGet(map, key, build, max = 32) {
  if (map.has(key)) { const v = map.get(key); map.delete(key); map.set(key, v); return v; }
  const v = build();
  map.set(key, v);
  while (map.size > max) map.delete(map.keys().next().value);
  return v;
}

// ---------- 1コマの更新 ----------
// b：{ level, override, peakNow, bands, bandT }。stage は callSound.stage、phase は通話画面の phase。
// 光の見た目が変わったら true（描き直しが要る）
export function stepBreath(b, dtMs, { stage, phase, fx, rms, H, rand }) {
  b.level = b.override === null || b.override === undefined
    ? followLevel(b.level, levelFromRms(rms, fx.levelRef), dtMs, fx.levelAttackMs, fx.levelReleaseMs)
    : clamp(b.override, 0, 1);
  const lit = phase === 'lit';
  const prevPeak = b.peakNow, prevBands = b.bands;
  b.peakNow = lit ? peakNow(stage, b.level, fx) : null;
  if (lit && stage === 'glitch' && fx.glitchVisual) {
    b.bandT += dtMs;
    if (!b.bands || b.bandT >= fx.glitchVisualMs) { b.bands = makeBands(H, rand); b.bandT = 0; }
  } else { b.bands = null; b.bandT = 0; }
  return b.peakNow !== prevPeak || b.bands !== prevBands;
}
export const newBreath = () => ({ level: 0, override: null, peakNow: null, bands: null, bandT: 0 });
