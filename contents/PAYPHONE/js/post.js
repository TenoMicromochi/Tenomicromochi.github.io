// 光と暗さ（画面から切り離す）。画素は RGBA の Uint8 配列、マスクは 0〜1 の Float32Array（W*H）。

// 箱ぼかし3回でガウス（σ）を近似する。plane は Float32Array（W*H）。新しい配列を返す。
function boxSizes(sigma) {
  const n = 3;
  const wIdeal = Math.sqrt((12 * sigma * sigma) / n + 1);
  let wl = Math.floor(wIdeal); if (wl % 2 === 0) wl--;
  const wu = wl + 2;
  const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
  return [0, 1, 2].map((i) => ((i < m ? wl : wu) - 1) / 2);
}
// 端の添字（はみ出しは端の画素）を先に表にしておく。計算の順と値は1画素ずつ足し引きする形のまま。
function edgeIndex(len, r) {
  const first = new Int32Array(2 * r + 1), add = new Int32Array(len), sub = new Int32Array(len);
  for (let k = -r; k <= r; k++) first[k + r] = Math.min(len - 1, Math.max(0, k));
  for (let i = 0; i < len; i++) { add[i] = Math.min(len - 1, i + r + 1); sub[i] = Math.max(0, i - r); }
  return { first, add, sub };
}
// 0 でない画素がある行の範囲 [y0, y1] と列の範囲 [x0, x1]。全部 0 なら null。
// 範囲の外の行・列は、足し引きしても和がちょうど 0 のままなので、計算を飛ばして 0 を書けば結果は同じ。
function nonzeroBox(src, W, H) {
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) {
    const o = y * W;
    let a = -1, b = -1;
    for (let x = 0; x < W; x++) if (src[o + x] !== 0) { a = x; break; }
    if (a < 0) continue;
    for (let x = W - 1; x >= a; x--) if (src[o + x] !== 0) { b = x; break; }
    if (y < y0) y0 = y; y1 = y;
    if (a < x0) x0 = a; if (b > x1) x1 = b;
  }
  return y1 < 0 ? null : { x0, x1, y0, y1 };
}
function boxPass(src, dst, W, H, r, horizontal) {
  const inv = 1 / (2 * r + 1);
  const box = nonzeroBox(src, W, H);
  if (!box) { dst.fill(0); return; }
  if (horizontal) {
    const { first, add, sub } = edgeIndex(W, r);
    if (box.y0 > 0) dst.fill(0, 0, box.y0 * W);
    if (box.y1 < H - 1) dst.fill(0, (box.y1 + 1) * W);
    for (let base = box.y0 * W; base <= box.y1 * W; base += W) {
      let sum = 0;
      for (let k = 0; k < first.length; k++) sum += src[base + first[k]];
      for (let i = 0; i < W; i++) {
        dst[base + i] = sum * inv;
        sum += src[base + add[i]] - src[base + sub[i]];
      }
    }
    return;
  }
  // 縦：列ごとの和を配列に持ち、行の順に進む（メモリを順に読む）。列ごとの足し引きの順は横と同じ。
  const { first, add, sub } = edgeIndex(H, r);
  const { x0, x1 } = box;
  const sums = new Float64Array(W);
  for (let k = 0; k < first.length; k++) {
    const row = first[k] * W;
    for (let x = x0; x <= x1; x++) sums[x] += src[row + x];
  }
  for (let i = 0; i < H; i++) {
    const o = i * W, a = add[i] * W, s = sub[i] * W;
    if (x0 > 0) dst.fill(0, o, o + x0);
    if (x1 < W - 1) dst.fill(0, o + x1 + 1, o + W);
    for (let x = x0; x <= x1; x++) {
      dst[o + x] = sums[x] * inv;
      sums[x] += src[a + x] - src[s + x];
    }
  }
}
export function blurPlane(plane, W, H, sigma) {
  if (!(sigma > 0)) return plane;
  // 作業用の配列は1回の呼び出しで3本だけ確保して回す（入力の plane は書き換えない）
  const n = plane.length, t = new Float32Array(n), bufs = [new Float32Array(n), new Float32Array(n)];
  let a = plane, next = 0;
  for (const r of boxSizes(sigma)) {
    const r2 = Math.max(0, Math.round(r));
    if (r2 === 0) continue;
    const b = bufs[next]; next ^= 1;
    boxPass(a, t, W, H, r2, true);
    boxPass(t, b, W, H, r2, false);
    a = b;
  }
  return a;
}

export const luma = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

// 暗くしたもの：base × (1 − amount × (1 − m))。mBlur はぼかしたマスク。RGB 3 面の Float32Array（0〜255）を返す。
export function dimImage(base, mBlur, amount) {
  const N = mBlur.length, out = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const k = 1 - amount * (1 - mBlur[i]);
    out[i * 3] = base[i * 4] * k; out[i * 3 + 1] = base[i * 4 + 1] * k; out[i * 3 + 2] = base[i * 4 + 2] * k;
  }
  return out;
}

// 発光の元：base × マスク、明るさが threshold 未満は 0、以上は (L−t)/(1−t) を掛ける。
export function glowSource(base, mask, threshold) {
  const N = mask.length, out = new Float32Array(N * 3);
  if (threshold >= 1) return out;
  for (let i = 0; i < N; i++) {
    if (mask[i] === 0) continue;
    const r = base[i * 4] * mask[i], g = base[i * 4 + 1] * mask[i], b = base[i * 4 + 2] * mask[i];
    const L = luma(r, g, b);
    if (L < threshold) continue;
    const k = (L - threshold) / (1 - threshold);
    out[i * 3] = r * k; out[i * 3 + 1] = g * k; out[i * 3 + 2] = b * k;
  }
  return out;
}

function channel(src3, c, N) {
  const p = new Float32Array(N);
  for (let i = 0; i < N; i++) p[i] = src3[i * 3 + c];
  return p;
}

// 色温度（K）の白の RGB（0〜1。Tanner Helland の近似式）
function kelvinRGB(k) {
  const t = k / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = (v) => Math.min(255, Math.max(0, v)) / 255;
  return [c(r), c(g), c(b)];
}
// 光に掛ける色：temp の白を 6500K の白で割ったもの（6500K で 1,1,1）。低いほど暖かい（橙）
export function glowTint(temp) {
  if (!(temp > 0) || temp === 6500) return [1, 1, 1];
  const a = kelvinRGB(temp), w = kelvinRGB(6500);
  return [a[0] / w[0], a[1] / w[1], a[2] / w[2]];
}

// 光：intensity × (blur(src, blur) + blur(src, reach)) / 2 × 色温度の色。RGB 3 面を返す。
// blurred(sigma) を渡すと、ぼかした3面をそこから受け取る（覚えておいた結果の使い回し用）。
export function glowImage(src3, W, H, { blur, reach, intensity, temp }, blurred) {
  const tint = glowTint(temp);
  const N = W * H, out = new Float32Array(N * 3);
  const get = blurred || ((sigma) => [0, 1, 2].map((c) => blurPlane(channel(src3, c, N), W, H, sigma)));
  const A = get(blur), B = get(reach);
  for (let c = 0; c < 3; c++) {
    const a = A[c], b = B[c];
    if (tint[c] === 1) { for (let i = 0; i < N; i++) out[i * 3 + c] = intensity * (a[i] + b[i]) / 2; }
    else { const t = tint[c]; for (let i = 0; i < N; i++) out[i * 3 + c] = intensity * (a[i] + b[i]) / 2 * t; }
  }
  return out;
}

// 直前の入力（元の画面と threshold）が同じなら、発光の元とぼかした結果を使い回す。
// 元の画面はバイト単位で比べるので、中身が1画素でも違えば作り直す。結果は使い回さない場合と同じ。
const cache = { base: null, threshold: NaN, src: null, planes: null, blurred: new Map() };
function cachedGlow(base, mask, W, H, threshold) {
  const N = W * H;
  let same = cache.base !== null && cache.base.length === base.length && cache.threshold === threshold && cache.mask === mask;
  if (same) { for (let i = 0; i < base.length; i++) if (cache.base[i] !== base[i]) { same = false; break; } }
  if (!same) {
    cache.base = new Uint8ClampedArray(base); cache.threshold = threshold; cache.mask = mask;
    cache.src = glowSource(base, mask, threshold);
    cache.planes = null; // 元の大きさの3面は、元の大きさで計算するときだけ作る
    cache.blurred = new Map();
    cache.small = new Map();
  }
  return (sigma, f = 1) => {
    const key = `${f}:${sigma > 0 ? sigma : 0}`;
    if (!cache.blurred.has(key)) {
      if (cache.blurred.size >= 8) cache.blurred.clear();
      if (f === 1) {
        if (!cache.planes) cache.planes = [0, 1, 2].map((c) => channel(cache.src, c, N));
        cache.blurred.set(key, cache.planes.map((p) => blurPlane(p, W, H, sigma)));
      } else {
        if (!cache.small.has(f)) cache.small.set(f, downsample3(cache.src, W, H, f));
        cache.blurred.set(key, cache.small.get(f).map((p) => blurPlane(p, W / f, H / f, sigma / f)));
      }
    }
    return cache.blurred.get(key);
  };
}

// 縮小して光を計算するときの倍率。res が 'auto' なら、ぼかしの小さい方 σ を倍率で割っても 1.5px 以上残る最大の 4/2/1。
// W, H が倍率で割り切れないときは 1。
export function glowScale(glow, W, H) {
  let f = glow.res === '2' ? 2 : glow.res === '4' ? 4 : glow.res === '1' ? 1 : 0;
  if (f === 0) {
    const s = Math.min(glow.blur, glow.reach);
    f = s / 4 >= 1.5 ? 4 : s / 2 >= 1.5 ? 2 : 1;
  }
  return W % f === 0 && H % f === 0 ? f : 1;
}

// f×f の箱で平均して縮める
export function downsample(p, W, H, f) {
  const w = W / f, h = H / f, out = new Float32Array(w * h), inv = 1 / (f * f);
  for (let y = 0; y < H; y++) {
    const o = y * W, so = ((y / f) | 0) * w;
    for (let x = 0; x < W; x++) out[so + ((x / f) | 0)] += p[o + x];
  }
  for (let i = 0; i < out.length; i++) out[i] *= inv;
  return out;
}

// RGB が並んだ src3 を f×f の箱で平均して縮め、3面にして返す
export function downsample3(src3, W, H, f) {
  const w = W / f, h = H / f, n = w * h, inv = 1 / (f * f);
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
  const col = new Int32Array(W);
  for (let x = 0; x < W; x++) col[x] = (x / f) | 0;
  for (let y = 0; y < H; y++) {
    const so = ((y / f) | 0) * w;
    let j = y * W * 3;
    for (let x = 0; x < W; x++, j += 3) {
      const r = src3[j], g = src3[j + 1], b = src3[j + 2];
      if (r === 0 && g === 0 && b === 0) continue;
      const k = so + col[x];
      R[k] += r; G[k] += g; B[k] += b;
    }
  }
  for (let i = 0; i < n; i++) { R[i] *= inv; G[i] *= inv; B[i] *= inv; }
  return [R, G, B];
}

// 縮めた面（w×h）を、画素の中心どうしで双線形に補って W×H の値を返す関数を作る
function bilinearRows(W, H, f) {
  const w = W / f, h = H / f;
  const x0 = new Int32Array(W), x1 = new Int32Array(W), fx = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    let u = (x + 0.5) / f - 0.5; if (u < 0) u = 0; if (u > w - 1) u = w - 1;
    x0[x] = u | 0; x1[x] = Math.min(w - 1, x0[x] + 1); fx[x] = u - x0[x];
  }
  const y0 = new Int32Array(H), y1 = new Int32Array(H), fy = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    let v = (y + 0.5) / f - 0.5; if (v < 0) v = 0; if (v > h - 1) v = h - 1;
    y0[y] = v | 0; y1[y] = Math.min(h - 1, y0[y] + 1); fy[y] = v - y0[y];
  }
  return { w, x0, x1, fx, y0, y1, fy };
}

// out = dim + glow を rgba（Uint8ClampedArray）へ。mBlur はぼかしたマスク（呼び出し側で使い回せる）。
export function lighting(base, mask, W, H, glow, dark, mBlur) {
  const N = W * H;
  const mb = mBlur || blurPlane(mask, W, H, dark.feather);
  const get = cachedGlow(base, mask, W, H, glow.threshold);
  const f = glowScale(glow, W, H);
  if (f > 1) return lightingScaled(base, mb, W, H, glow, dark, get, f);
  const dim = dimImage(base, mb, dark.amount);
  const g = glowImage(null, W, H, glow, get);
  const out = new Uint8ClampedArray(N * 4);
  for (let i = 0; i < N; i++) {
    out[i * 4] = dim[i * 3] + g[i * 3]; out[i * 4 + 1] = dim[i * 3 + 1] + g[i * 3 + 1]; out[i * 4 + 2] = dim[i * 3 + 2] + g[i * 3 + 2]; out[i * 4 + 3] = 255;
  }
  return out;
}

// 縮小した面で光を計算し、双線形で戻して足す。暗さは元の大きさのまま。
function lightingScaled(base, mb, W, H, glow, dark, get, f) {
  const A = get(glow.blur, f), B = get(glow.reach, f);
  const { w, x0, x1, fx, y0, y1, fy } = bilinearRows(W, H, f);
  const half = glow.intensity / 2, n = A[0].length, tint = glowTint(glow.temp);
  // 縮めた光を RGB の並びにまとめる
  const S = new Float32Array(n * 3);
  for (let c = 0; c < 3; c++) { const a = A[c], b = B[c], hc = half * tint[c]; for (let i = 0, j = c; i < n; i++, j += 3) S[j] = (a[i] + b[i]) * hc; }
  // 横方向の補間を、縮めた行ごとに先に済ませる（W×h×3）。縦は使う2行だけを混ぜる
  const rowsX = new Float32Array(W * (H / f) * 3);
  for (let r = 0; r < H / f; r++) {
    const ro = r * w * 3, oo = r * W * 3;
    for (let x = 0; x < W; x++) {
      const a = ro + x0[x] * 3, b = ro + x1[x] * 3, t = fx[x], o = oo + x * 3;
      rowsX[o] = S[a] + (S[b] - S[a]) * t; rowsX[o + 1] = S[a + 1] + (S[b + 1] - S[a + 1]) * t; rowsX[o + 2] = S[a + 2] + (S[b + 2] - S[a + 2]) * t;
    }
  }
  const out = new Uint8ClampedArray(W * H * 4), amt = dark.amount, W3 = W * 3;
  for (let y = 0; y < H; y++) {
    const p = y0[y] * W3, q = y1[y] * W3, ty = fy[y];
    for (let x = 0, i = y * W, j = 0; x < W; x++, i++, j += 3) {
      const o = i * 4, k = 1 - amt * (1 - mb[i]);
      const t0 = rowsX[p + j], t1 = rowsX[p + j + 1], t2 = rowsX[p + j + 2];
      out[o] = base[o] * k + t0 + (rowsX[q + j] - t0) * ty;
      out[o + 1] = base[o + 1] * k + t1 + (rowsX[q + j + 1] - t1) * ty;
      out[o + 2] = base[o + 2] * k + t2 + (rowsX[q + j + 2] - t2) * ty;
      out[o + 3] = 255;
    }
  }
  return out;
}

// チラツキ：次の intensity のずれと、次に変わるまでの時間。rng は 0〜1 を返す関数
export function flickerStep({ amount, ms }, rng = Math.random) {
  return { offset: (rng() * 2 - 1) * amount, wait: ms * (0.5 + rng()) };
}

// 暗くした画面 dim と、intensity 1 の光 g1 を分けて返す（どちらも RGB の並びの Float32Array）。
// intensity だけ変えるとき（チラツキ）は combineLighting で足し直すだけで済む。
export function lightingParts(base, mask, W, H, glow, dark, mBlur) {
  const mb = mBlur || blurPlane(mask, W, H, dark.feather);
  const dim = dimImage(base, mb, dark.amount);
  const get = cachedGlow(base, mask, W, H, glow.threshold);
  const f = glowScale(glow, W, H);
  const g1 = f > 1 ? glowUpsampled(W, H, { ...glow, intensity: 1 }, get, f) : glowImage(null, W, H, { ...glow, intensity: 1 }, get);
  return { dim, g1 };
}
export function combineLighting({ dim, g1 }, intensity) {
  const n = dim.length / 3, out = new Uint8ClampedArray(n * 4);
  for (let i = 0, j = 0, o = 0; i < n; i++, j += 3, o += 4) {
    out[o] = dim[j] + g1[j] * intensity; out[o + 1] = dim[j + 1] + g1[j + 1] * intensity; out[o + 2] = dim[j + 2] + g1[j + 2] * intensity; out[o + 3] = 255;
  }
  return out;
}
// 縮小した面の光を双線形で元の大きさに戻す（lightingScaled と同じ補い方）
function glowUpsampled(W, H, glow, get, f) {
  const A = get(glow.blur, f), B = get(glow.reach, f);
  const { w, x0, x1, fx, y0, y1, fy } = bilinearRows(W, H, f);
  const half = glow.intensity / 2, n = A[0].length, tint = glowTint(glow.temp), h = H / f;
  const S = new Float32Array(n * 3);
  for (let c = 0; c < 3; c++) { const a = A[c], b = B[c], hc = half * tint[c]; for (let i = 0, j = c; i < n; i++, j += 3) S[j] = (a[i] + b[i]) * hc; }
  const rowsX = new Float32Array(W * h * 3);
  for (let r = 0; r < h; r++) {
    const ro = r * w * 3, oo = r * W * 3;
    for (let x = 0; x < W; x++) {
      const a = ro + x0[x] * 3, b = ro + x1[x] * 3, t = fx[x], o = oo + x * 3;
      rowsX[o] = S[a] + (S[b] - S[a]) * t; rowsX[o + 1] = S[a + 1] + (S[b + 1] - S[a + 1]) * t; rowsX[o + 2] = S[a + 2] + (S[b + 2] - S[a + 2]) * t;
    }
  }
  const out = new Float32Array(W * H * 3), W3 = W * 3;
  for (let y = 0; y < H; y++) {
    const p = y0[y] * W3, q = y1[y] * W3, ty = fy[y], o = y * W3;
    for (let j = 0; j < W3; j++) { const t0 = rowsX[p + j]; out[o + j] = t0 + (rowsX[q + j] - t0) * ty; }
  }
  return out;
}
