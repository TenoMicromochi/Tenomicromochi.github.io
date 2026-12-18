// テレホンカードのパース投影と、差し込み・取り出しの状態。画面から切り離したロジック（Node でも動く）。
export const CARD_W = 88;
export const CARD_H = 140;
export const EJECT_REST = 40; // 排出口から出たカードが止まる深さ
export const CATCH_OVER = 30; // 差し込む前のカードを手で押し込める、catchDepth より奥の分
const DEG = Math.PI / 180;

// 上端からの距離 s の行が、差込口から離れている距離 t = s - d のときの {z, v, k}
function project(p, t) {
  const z = t * Math.sin(p.tilt * DEG);
  const v = t * Math.cos(p.tilt * DEG);
  const k = p.focal / (p.focal - z);
  return { z, v, k, y: p.slotY + v * k };
}
// 焦点に近づきすぎる（k が暴れる）所は描かない
const reachable = (p, t) => t * Math.sin(p.tilt * DEG) < p.focal * 0.9;

// 画面の行 y に写る s（0〜140）。写らなければ null。
export function cardRowAt(y, p, d) {
  const lo = Math.max(0, d);
  if (!reachable(p, lo - d)) return null;
  const yLo = project(p, lo - d).y;
  if (y < yLo) return null;
  if (y === yLo) return lo;
  let a = lo, b = CARD_H;
  if (!reachable(p, b - d)) {
    while (b - a > 1e-9 && !reachable(p, b - d)) b = (a + b) / 2; // 届く所まで縮める
  }
  if (y > project(p, b - d).y) return null;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (project(p, m - d).y < y) a = m; else b = m;
  }
  return (a + b) / 2;
}

// 描く行の一覧：{y, s, k, left, right}（left〜right を含む）。s < 140 の行だけ。
export function cardSpans(p, d) {
  const lo = Math.max(0, d);
  const out = [];
  if (lo >= CARD_H || !reachable(p, lo - d)) return out;
  const y0 = Math.ceil(project(p, lo - d).y);
  for (let y = y0; y < y0 + 2000; y++) {
    const s = cardRowAt(y, p, d);
    if (s === null || s >= CARD_H) break;
    const k = project(p, s - d).k;
    out.push({ y, s, k, left: Math.ceil(p.slotX - 44 * k), right: Math.ceil(p.slotX + 44 * k) - 1 });
  }
  return out;
}

// 画面の点 (x,y) に写る元の画素 {u, s}（整数）。外れなら null。
export function cardSourceAt(x, y, p, d) {
  const s = cardRowAt(y, p, d);
  if (s === null || s >= CARD_H) return null;
  const k = project(p, s - d).k;
  const u = Math.floor((x - p.slotX) / k + CARD_W / 2);
  if (u < 0 || u >= CARD_W) return null;
  return { u, s: Math.floor(s) };
}

// out(RGBA の Uint8ClampedArray, W×H) にカードを最近傍で写す。src は 88×140 の RGBA。透過画素は写さない。
export function renderCard(out, W, H, src, p, d) {
  for (const sp of cardSpans(p, d)) {
    if (sp.y < 0 || sp.y >= H) continue;
    const sy = Math.floor(sp.s);
    for (let x = Math.max(0, sp.left); x <= Math.min(W - 1, sp.right); x++) {
      const u = Math.floor((x - p.slotX) / sp.k + CARD_W / 2);
      if (u < 0 || u >= CARD_W) continue;
      const si = (sy * CARD_W + u) * 4;
      if (src[si + 3] !== 255) continue;
      const o = (sp.y * W + x) * 4;
      out[o] = src[si]; out[o + 1] = src[si + 1]; out[o + 2] = src[si + 2]; out[o + 3] = 255;
    }
  }
}

// カードが今いる口（insert = 挿入口、eject = 排出口）の位置で描くための params
export function slotParams(p, slot) {
  return slot === 'eject' ? { ...p, slotX: p.ejectX, slotY: p.ejectY } : p;
}

export const inSlot = (x, y, p) => Math.abs(x - p.slotX) <= 48 && Math.abs(y - p.slotY) <= 8;

// 状態：away（無い）→ free（出ている。ドラッグできる）→ feeding（送り込み）→ in（入っている）→ ejecting（送り出し）→ free
// slot：take で insert（挿入口）、取り出しで eject（排出口）。排出口から出たカードは引き出せるが、差し込みはしない
export class CardState {
  constructor() { this.mode = 'away'; this.d = 0; this.drag = null; this.slot = 'insert'; this.raw = 0; }
  get visible() { return this.mode === 'free' || this.mode === 'feeding' || this.mode === 'ejecting'; }
  get busy() { return this.mode === 'feeding' || this.mode === 'ejecting'; }

  take(p) { if (this.mode !== 'away') return false; this.mode = 'free'; this.slot = 'insert'; this.d = -p.approach; return true; }
  putAway() { if (this.mode !== 'free') return false; this.mode = 'away'; this.slot = 'insert'; this.drag = null; return true; }

  startDrag(y) { if (this.mode !== 'free') return false; this.drag = { y, d: this.d }; this.raw = this.d; return true; }
  dragTo(y, p) {
    if (!this.drag) return;
    const d = this.drag.d + (this.drag.y - y) * p.dragRatio;
    // 排出口のカードは止まった深さより奥へ押せない（押し込むと見えなくなって詰む）。差し込む前のカードは catchDepth + 30 まで（完全に隠れるまで押せない）
    const max = this.slot === 'eject' ? EJECT_REST : Math.min(CARD_H, p.catchDepth + CATCH_OVER);
    this.raw = d; // 頭打ち前の値（差し込む前のカードを手前に引いてしまうとき用）
    this.d = Math.max(-p.approach, Math.min(max, d));
  }
  // 戻り値：鳴らすイベントの配列
  release(p) {
    if (!this.drag) return [];
    this.drag = null;
    if (this.mode === 'free' && this.slot === 'insert' && this.d >= p.catchDepth) { this.mode = 'feeding'; return ['cardInsert']; }
    return [];
  }
  // ドラッグで動かすたびに呼ぶ（差し込む前のカードは pull の上のほうの分岐）。排出口のカードが口から removeAt px 手前（d <= -removeAt）まで来たら、
  // 抜けたとしてその場で消し、インベントリへ収納（away に戻る）。approach より先へは引けないので、そこで頭打ち
  pull(p) {
    if (this.mode !== 'free') return [];
    if (this.slot === 'insert') { // 差し込む前：手前の頭打ち（-approach）からさらに removeAt 分引いたら、その場でしまう（見た目は頭打ちのまま）
      if (!(this.raw <= -(p.approach + p.removeAt))) return [];
      this.mode = 'away'; this.drag = null;
      return ['cardStore'];
    }
    if (this.d > -Math.min(p.removeAt, p.approach)) return [];
    this.mode = 'away'; this.slot = 'insert'; this.drag = null;
    return ['cardStore'];
  }
  // 入っている間の差込口クリック。戻り値：鳴らすイベント
  clickSlot() {
    if (this.mode !== 'in') return [];
    this.mode = 'ejecting'; this.slot = 'eject'; this.d = CARD_H;
    return ['cardEject'];
  }
  // dtMs 進める。戻り値：{events, lamp}（lamp は null か true/false の指示）
  update(p, dtMs) {
    const out = { events: [], lamp: null };
    const step = (p.feedSpeed * dtMs) / 1000;
    if (this.mode === 'feeding') {
      this.d = Math.min(CARD_H, this.d + step);
      if (this.d >= CARD_H) { this.mode = 'in'; out.events.push('cardBeep'); out.lamp = true; }
    } else if (this.mode === 'ejecting') {
      this.d = Math.max(EJECT_REST, this.d - step);
      if (this.d <= EJECT_REST) this.mode = 'free';
    }
    return out;
  }
}

// 表示窓に出す言葉。排出中〜引き抜くまで thanks、挿入済みで番号が空なら remaining、どちらでもなく番号が空なら waiting、それ以外は null（数字を出す）
// incoming（着信の状態）が thanks の間も thanks
export function displayWord(c, number, incoming = null) {
  if (incoming && incoming.phase === 'thanks') return 'thanks';
  if (c.slot === 'eject' && (c.mode === 'ejecting' || c.mode === 'free')) return 'thanks';
  if (number) return null;
  return c.mode === 'in' ? 'remaining' : 'waiting';
}
