// コード（ひも）：位置ベース（PBD）の鎖。画面から切り離してあり、Node からも読める。
// 座標は y が下向き。angle は度で、0=右、90=下。

export const CORD_DEFAULTS = {
  segments: 48,
  length: 240,
  gravity: 900,
  stiffness: 0.35,
  endStiffness: 0.6,
  damping: 0.04,
  iterations: 30,
};
export const DT = 1 / 120;
export const MAX_STEPS = 8;
const END_NODES = 4;

const dirOf = (deg) => ({ x: Math.cos((deg * Math.PI) / 180), y: Math.sin((deg * Math.PI) / 180) });

// 解析解：両端 p0, p1・全長 length のカテナリー曲線を、弧長で n 等分した n+1 個の点。
// （length が両端の距離以下なら、直線）
export function catenary(p0, p1, length, n) {
  const chord = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const line = () => Array.from({ length: n + 1 }, (_, i) => ({ x: p0.x + ((p1.x - p0.x) * i) / n, y: p0.y + ((p1.y - p0.y) * i) / n }));
  if (length <= chord + 1e-9) return line();
  // 左を x0 にそろえ、y を上向きに直して解く
  const flip = p0.x > p1.x;
  const a0 = flip ? p1 : p0, a1 = flip ? p0 : p1;
  const dx = a1.x - a0.x;
  const dY = -(a1.y - a0.y);
  const target = Math.sqrt(length * length - dY * dY);
  if (dx < 1e-6) return line();
  // 2a sinh(dx/2a) = target を a について二分法（左辺は a について単調に減る）
  let lo = dx / 1400, hi = 1e9;
  for (let k = 0; k < 200; k++) {
    const a = (lo + hi) / 2;
    if (2 * a * Math.sinh(dx / (2 * a)) > target) lo = a; else hi = a;
  }
  const a = (lo + hi) / 2;
  const um = Math.atanh(dY / length);
  const u0 = um - dx / (2 * a);
  const xc = a0.x - a * u0;
  const s0 = a * Math.sinh(u0);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = Math.asinh((s0 + (length * i) / n) / a);
    pts.push({ x: xc + a * u, y: -(-a0.y + a * (Math.cosh(u) - Math.cosh(u0))) });
  }
  return flip ? pts.reverse() : pts;
}

export class Cord {
  constructor(params = {}) {
    this.params = { ...CORD_DEFAULTS, ...params };
    this.acc = 0;
    this.pinA = { x: 0, y: 0, angle: 90 };
    this.pinB = { x: 0, y: 0, angle: 90 };
    this.reset();
  }

  get count() { return this.params.segments + 1; }
  get rest() { return this.params.length / this.params.segments; }

  // 両端（x, y, 出る向き）。毎フレーム呼ぶ。
  setEnds(a, b) {
    this.pinA = { x: a.x, y: a.y, angle: a.angle ?? 90 };
    this.pinB = { x: b.x, y: b.y, angle: b.angle ?? 90 };
  }

  // 節点数が変わったら作り直し、それ以外は値だけ入れ替える。
  configure(params) {
    const segChanged = params.segments !== this.params.segments;
    this.params = { ...this.params, ...params };
    if (segChanged) this.reset();
  }

  reset() {
    const pts = catenary(this.pinA, this.pinB, this.params.length, this.params.segments);
    this.x = Float64Array.from(pts, (p) => p.x);
    this.y = Float64Array.from(pts, (p) => p.y);
    this.px = Float64Array.from(this.x);
    this.py = Float64Array.from(this.y);
    this.moving = true;
  }

  points() {
    return Array.from(this.x, (x, i) => ({ x, y: this.y[i] }));
  }

  // 描画フレームの経過秒を渡す。固定刻みで進め、遅れても 1 フレームは MAX_STEPS 刻みまで。
  advance(frameSec) {
    this.acc += Math.max(0, frameSec);
    let steps = 0;
    while (this.acc >= DT && steps < MAX_STEPS) { this.step(DT); this.acc -= DT; steps++; }
    if (steps === MAX_STEPS) this.acc = 0;
    return steps;
  }

  step(dt) {
    const { gravity, damping, iterations } = this.params;
    const n = this.count, last = n - 1;
    const x = this.x, y = this.y, px = this.px, py = this.py;
    const keep = Math.pow(1 - damping, dt * 60);
    let moved = 0;
    for (let i = 1; i < last; i++) {
      const vx = (x[i] - px[i]) * keep, vy = (y[i] - py[i]) * keep;
      px[i] = x[i]; py[i] = y[i];
      x[i] += vx; y[i] += vy + gravity * dt * dt;
      moved = Math.max(moved, Math.abs(vx) + Math.abs(vy));
    }
    this.moving = moved > 0.02;
    this.pin();
    const per = (k) => 1 - Math.pow(1 - k, 1 / iterations); // 反復ごとの強さ
    const kb = per(this.params.stiffness), ke = per(this.params.endStiffness);
    for (let it = 0; it < iterations; it++) {
      if (kb > 0) this.bend(kb);
      if (ke > 0) this.ends(ke);
      this.pin();
      this.stretch(it % 2 === 0);
      this.pin();
    }
    // 仕上げ：長さを必ず守る（曲げ・端の補正で伸びた分を戻す）
    for (let k = 0; k < 4; k++) { this.stretch(k % 2 === 0); this.pin(); }
  }

  pin() {
    const last = this.count - 1;
    this.x[0] = this.pinA.x; this.y[0] = this.pinA.y;
    this.x[last] = this.pinB.x; this.y[last] = this.pinB.y;
  }

  // 隣り合う節点の距離を rest に（両端は動かさない）
  stretch(forward) {
    const n = this.count, last = n - 1, rest = this.rest;
    const x = this.x, y = this.y;
    for (let k = 0; k < last; k++) {
      const i = forward ? k : last - 1 - k, j = i + 1;
      const dx = x[j] - x[i], dy = y[j] - y[i];
      const d = Math.hypot(dx, dy) || 1e-9;
      const diff = (d - rest) / d;
      const wi = i === 0 ? 0 : 1, wj = j === last ? 0 : 1, w = wi + wj;
      if (!w) continue;
      x[i] += (dx * diff * wi) / w; y[i] += (dy * diff * wi) / w;
      x[j] -= (dx * diff * wj) / w; y[j] -= (dy * diff * wj) / w;
    }
  }

  // 曲げ：i-1 と i+1 の距離を 2*rest（まっすぐ）へ近づける
  bend(k) {
    const last = this.count - 1, target = 2 * this.rest;
    const x = this.x, y = this.y;
    for (let i = 1; i < last; i++) {
      const a = i - 1, b = i + 1;
      const dx = x[b] - x[a], dy = y[b] - y[a];
      const d = Math.hypot(dx, dy) || 1e-9;
      const diff = ((d - target) / d) * k;
      const wa = a === 0 ? 0 : 1, wb = b === last ? 0 : 1, w = wa + wb;
      if (!w) continue;
      x[a] += (dx * diff * wa) / w; y[a] += (dy * diff * wa) / w;
      x[b] -= (dx * diff * wb) / w; y[b] -= (dy * diff * wb) / w;
    }
  }

  // 両端から 4 節点まで、出る向きに沿わせる（端に近いほど強く）
  ends(k) {
    const last = this.count - 1, rest = this.rest;
    const da = dirOf(this.pinA.angle), db = dirOf(this.pinB.angle);
    for (let m = 1; m <= END_NODES && m < last; m++) {
      const w = k * (1 - (m - 1) / END_NODES);
      const tx = this.pinA.x + da.x * rest * m, ty = this.pinA.y + da.y * rest * m;
      this.x[m] += (tx - this.x[m]) * w; this.y[m] += (ty - this.y[m]) * w;
      const j = last - m;
      if (j <= m) continue;
      const ux = this.pinB.x + db.x * rest * m, uy = this.pinB.y + db.y * rest * m;
      this.x[j] += (ux - this.x[j]) * w; this.y[j] += (uy - this.y[j]) * w;
    }
  }
}

// 太さ diameter の円の画素の並び（中心は画素の角）。整数だけで作る。
export function circleOffsets(diameter) {
  const out = [];
  const r2 = diameter * diameter; // (2*dist)^2 <= d^2
  const lo = -(diameter >> 1), hi = lo + diameter - 1; // 10 なら -5..4
  for (let dy = lo; dy <= hi; dy++) {
    for (let dx = lo; dx <= hi; dx++) {
      const ex = 2 * dx + 1, ey = 2 * dy + 1; // 画素の中心を 2 倍した座標
      if (ex * ex + ey * ey <= r2) out.push([dx, dy]);
    }
  }
  return out;
}

// 折れ線を 1px おきに標本化し、丸めて円を押す。押された画素の Set（キーは y*width+x）を返す。
export function cordPixels(points, width, height, diameter = 10) {
  return new Set(cordPixelsAlong(points, width, height, diameter).keys());
}

// cordPixels と同じ画素を、コードに沿った位置 t（0 = points[0] の端、1 = 最後の端。弧長の割合）つきで返す（Map：画素の番号 → t）。
// 丸の判子が重なる画素は、あとから押した（t の大きい）側の値になる
export function cordPixelsAlong(points, width, height, diameter = 10) {
  const mask = circleOffsets(diameter);
  const map = new Map();
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  const stamp = (cx, cy, t) => {
    for (const [dx, dy] of mask) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && x < width && y >= 0 && y < height) map.set(y * width + x, t);
    }
  };
  if (points.length) stamp(Math.round(points[0].x), Math.round(points[0].y), 0);
  let run = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const m = Math.max(1, Math.ceil(len));
    for (let k = 1; k <= m; k++) {
      const t = total > 0 ? (run + (len * k) / m) / total : 0;
      stamp(Math.round(a.x + ((b.x - a.x) * k) / m), Math.round(a.y + ((b.y - a.y) * k) / m), t);
    }
    run += len;
  }
  return map;
}

// 2色のあいだを Bayer 2x2（5段）で混ぜる。t = 0 で from、1 で to。(x, y) は画面の画素
const BAYER2 = [[0, 2], [3, 1]];
export function bayer2Mix(from, to, t, x, y) {
  const k = Math.round(Math.max(0, Math.min(1, t)) * 4); // 0〜4 の5段
  return (BAYER2[y & 1][x & 1] < k) ? to : from;
}
