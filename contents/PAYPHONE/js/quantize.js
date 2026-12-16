// パレットへの寄せ（画面から切り離す）。
export const METRICS = ['rgb', 'redmean', 'oklab', 'ciede2000'];
export const DITHERS = ['none', 'bayer2', 'bayer4', 'floyd'];

const BAYER2 = [0, 2, 3, 1];
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
export function toOklab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function toLab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const x = f((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047);
  const y = f(0.2126729 * R + 0.7151522 * G + 0.072175 * B);
  const z = f((0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function deltaE2000(a, b) {
  const [L1, a1, b1] = a, [L2, a2, b2] = b;
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cm, 7) / (Math.pow(Cm, 7) + Math.pow(25, 7))));
  const ap1 = (1 + G) * a1, ap2 = (1 + G) * a2;
  const Cp1 = Math.hypot(ap1, b1), Cp2 = Math.hypot(ap2, b2);
  const hp = (y, x) => { if (x === 0 && y === 0) return 0; const h = Math.atan2(y, x) / rad; return h < 0 ? h + 360 : h; };
  const h1 = hp(b1, ap1), h2 = hp(b2, ap2);
  const dL = L2 - L1, dC = Cp2 - Cp1;
  let dh = 0;
  if (Cp1 * Cp2 !== 0) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin(dh * rad / 2);
  const Lm = (L1 + L2) / 2, Cpm = (Cp1 + Cp2) / 2;
  let hm = h1 + h2;
  if (Cp1 * Cp2 === 0) hm = h1 + h2;
  else if (Math.abs(h1 - h2) <= 180) hm = (h1 + h2) / 2;
  else hm = (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2;
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const Sl = 1 + 0.015 * (Lm - 50) * (Lm - 50) / Math.sqrt(20 + (Lm - 50) * (Lm - 50));
  const Sc = 1 + 0.045 * Cpm, Sh = 1 + 0.015 * Cpm * T;
  const dth = 30 * Math.exp(-(((hm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Math.pow(Cpm, 7) / (Math.pow(Cpm, 7) + Math.pow(25, 7)));
  const Rt = -Math.sin(2 * dth * rad) * Rc;
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
}

// imageData（{width,height,data}）から候補色を集める。32px マスの中心、重複除外、#FF00FF 除外。
export function buildPalette(img) {
  const seen = new Set(), colors = [];
  for (let y = 16; y < img.height; y += 32) {
    for (let x = 16; x < img.width; x += 32) {
      const o = (y * img.width + x) * 4;
      if (img.data[o + 3] !== 255) continue;
      const r = img.data[o], g = img.data[o + 1], b = img.data[o + 2];
      if (r === 255 && g === 0 && b === 255) continue;
      const k = (r << 16) | (g << 8) | b;
      if (seen.has(k)) continue;
      seen.add(k);
      colors.push([r, g, b]);
    }
  }
  return {
    colors,
    oklab: colors.map((c) => toOklab(c[0], c[1], c[2])),
    lab: colors.map((c) => toLab(c[0], c[1], c[2])),
    flat: Uint8Array.from(colors.flat()),
    lut: null, lutMetric: null, // 24bit の入力色 → 色の添字+1（0 は未計算）。今の方式の分だけ持つ
  };
}

// 最も近い色の添字
function nearestIndex(pal, r, g, b, metric) {
  const cs = pal.colors;
  let best = 0, bd = Infinity;
  if (metric === 'rgb') {
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i]; const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
  } else if (metric === 'redmean') {
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i]; const rm = (c[0] + r) / 2;
      const dr = c[0] - r, dg = c[1] - g, db = c[2] - b;
      const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
      if (d < bd) { bd = d; best = i; }
    }
  } else if (metric === 'oklab') {
    const t = toOklab(r, g, b);
    for (let i = 0; i < cs.length; i++) {
      const c = pal.oklab[i]; const d = (c[0] - t[0]) ** 2 + (c[1] - t[1]) ** 2 + (c[2] - t[2]) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
  } else {
    const t = toLab(r, g, b);
    for (let i = 0; i < cs.length; i++) {
      const d = deltaE2000(t, pal.lab[i]);
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}

// 入力色 → 最も近い色の添字。一度求めた色は 16M 要素の表に覚える（方式を変えたら作り直す）。
function lutFor(pal, metric) {
  if (pal.lutMetric !== metric || !pal.lut) { pal.lut = new Uint8Array(1 << 24); pal.lutMetric = metric; }
  return pal.lut;
}
function nearestIdx(pal, lut, r, g, b, metric) {
  const k = (r << 16) | (g << 8) | b;
  let v = lut[k];
  if (v === 0) { v = nearestIndex(pal, r, g, b, metric) + 1; lut[k] = v; }
  return v - 1;
}
// 最も近いパレットの色 [r,g,b]
export function nearest(r, g, b, metric, pal) {
  return pal.colors[nearestIdx(pal, lutFor(pal, metric), r, g, b, metric)];
}

const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

// rgba（Uint8ClampedArray）をその場でパレットの色にする。
export function quantize(rgba, W, H, pal, { metric = 'oklab', dither = 'none', strength = 0.5 } = {}) {
  const lut = lutFor(pal, metric), flat = pal.flat;
  if (dither === 'floyd') {
    const buf = new Float32Array(W * H * 3);
    for (let i = 0, j = 0; i < W * H; i++, j += 3) { buf[j] = rgba[i * 4]; buf[j + 1] = rgba[i * 4 + 1]; buf[j + 2] = rgba[i * 4 + 2]; }
    const add = (x, y, w, er, eg, eb) => {
      if (x < 0 || x >= W || y >= H) return;
      const j = (y * W + x) * 3; buf[j] += er * w; buf[j + 1] += eg * w; buf[j + 2] += eb * w;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const j = (y * W + x) * 3;
        const r = cl(Math.round(buf[j])), g = cl(Math.round(buf[j + 1])), b = cl(Math.round(buf[j + 2]));
        const ci = nearestIdx(pal, lut, r, g, b, metric) * 3;
        const c0 = flat[ci], c1 = flat[ci + 1], c2 = flat[ci + 2];
        const o = (y * W + x) * 4;
        rgba[o] = c0; rgba[o + 1] = c1; rgba[o + 2] = c2; rgba[o + 3] = 255;
        const er = (buf[j] - c0) * strength, eg = (buf[j + 1] - c1) * strength, eb = (buf[j + 2] - c2) * strength;
        add(x + 1, y, 7 / 16, er, eg, eb); add(x - 1, y + 1, 3 / 16, er, eg, eb);
        add(x, y + 1, 5 / 16, er, eg, eb); add(x + 1, y + 1, 1 / 16, er, eg, eb);
      }
    }
    return rgba;
  }
  const n = dither === 'bayer2' ? 2 : dither === 'bayer4' ? 4 : 0;
  const mat = n === 2 ? BAYER2 : BAYER4;
  const amp = strength * 32;
  // ずらし量は (x%n, y%n) だけで決まるので先に表にする（式は同じ）
  const offs = new Float64Array(16);
  for (let i = 0; i < n * n; i++) offs[i] = ((mat[i] + 0.5) / (n * n) - 0.5) * 2 * amp;
  for (let y = 0; y < H; y++) {
    const row = n ? (y % n) * n : 0;
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      let r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
      if (n) {
        const off = offs[row + (x % n)];
        r = cl(Math.round(r + off)); g = cl(Math.round(g + off)); b = cl(Math.round(b + off));
      }
      const ci = nearestIdx(pal, lut, r, g, b, metric) * 3;
      rgba[o] = flat[ci]; rgba[o + 1] = flat[ci + 1]; rgba[o + 2] = flat[ci + 2]; rgba[o + 3] = 255;
    }
  }
  return rgba;
}
