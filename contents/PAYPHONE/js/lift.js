// 受話器とフックの動き（画面から切り離した計算）。座標は整数、受話器は回転しない。

export const LAYER_CORD = ['behindHook', 'between', 'front'];

// 進み具合 p（0=掛かっている、1=上がりきった）を target へ線形に動かす。ms=0 は一瞬。
export function stepProgress(p, target, dtMs, ms) {
  if (!(ms > 0)) return target;
  const d = dtMs / ms;
  return target > p ? Math.min(target, p + d) : Math.max(target, p - d);
}
export const amount = (p, px) => Math.round(p * px);

// 描く順（本体のあと）。
export function drawOrder(layer) {
  const base = layer.receiverFront ? ['hook', 'receiver'] : ['receiver', 'hook'];
  if (layer.cord === 'front') return [...base, 'cord'];
  if (layer.cord === 'behindHook') {
    const i = base.indexOf('hook');
    return [...base.slice(0, i), 'cord', ...base.slice(i)];
  }
  return [base[0], 'cord', base[1]];
}

// anchor が socket から maxDist を超えないよう、受話器の左上 pos を内側へ寄せる（整数）。
export function clampPos(pos, anchor, socket, maxDist) {
  const ax = pos.x + anchor.x, ay = pos.y + anchor.y;
  const dx = ax - socket.x, dy = ay - socket.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxDist) return { x: pos.x, y: pos.y };
  const k = maxDist / d;
  const nx = socket.x + Math.trunc(dx * k), ny = socket.y + Math.trunc(dy * k); // 0 に向けて切る
  return { x: nx - anchor.x, y: ny - anchor.y };
}

export class Receiver {
  constructor() {
    this.hung = true;
    this.hp = 0; // フックの進み
    this.rp = 0; // 受話器の進み
    this.target = 0;
    this.base = { x: 0, y: 0 }; // 取ったあとの受話器の基準位置（上がり量を引く前）
    this.grab = { x: 0, y: 0 };
  }

  hungPos(l) { return { x: l.hook.x + l.receiver.offsetX, y: l.hook.y + l.receiver.offsetY }; }
  hookLift(l) { return amount(this.hp, l.lift.hookPx); }
  recvLift(l) { return amount(this.rp, l.lift.receiverPx); }
  hookPos(l) { return { x: l.hook.x, y: l.hook.y - this.hookLift(l) }; }
  pos(l) {
    const b = this.hung ? this.hungPos(l) : this.base;
    return { x: b.x, y: b.y - this.recvLift(l) };
  }
  liftedPos(l) { const h = this.hungPos(l); return { x: h.x, y: h.y - l.lift.receiverPx }; }

  // 取る動きを始める。始まったら 'hookUp' を返す。
  startLift(l) {
    if (!this.hung) return [];
    this.base = this.hungPos(l);
    this.hung = false;
    this.target = 1;
    return ['hookUp'];
  }

  // つかむ（取る動きも始める）。pointer は論理座標。
  press(l, pointer) {
    const ev = this.startLift(l);
    this.target = 1;
    this.grab = { x: pointer.x - this.base.x, y: pointer.y - this.base.y };
    return ev;
  }

  drag(l, pointer, socket) {
    if (this.hung) return;
    const lift = this.recvLift(l);
    let pos = { x: pointer.x - this.grab.x, y: pointer.y - this.grab.y - lift };
    pos = clampPos(pos, { x: l.receiver.anchorX, y: l.receiver.anchorY }, socket, l.cord.length * 0.98);
    this.base = { x: pos.x, y: pos.y + lift };
  }

  // 離す。掛ける位置に近ければ戻す動きを始めて true。
  release(l) {
    if (this.hung) return false;
    const p = this.pos(l), t = this.liftedPos(l);
    if (Math.hypot(p.x - t.x, p.y - t.y) > l.receiver.snap) return false;
    this.hang(l);
    return true;
  }

  // 今の高さから戻す動きを始める（rp は書き換えない。上がり切る前に掛けても跳ね上がらない）。
  hang(l) {
    this.hung = true;
    this.target = 0;
  }

  // 時間を進める。戻りきったら 'hookDown'。
  update(l, dtMs) {
    const wasMoving = this.rp !== this.target || this.hp !== this.target;
    this.hp = stepProgress(this.hp, this.target, dtMs, l.lift.ms);
    this.rp = stepProgress(this.rp, this.target, dtMs, l.lift.ms);
    const ev = [];
    if (this.hung && this.target === 0 && this.rp === 0 && wasMoving) ev.push('hookDown');
    return { events: ev, moving: this.rp !== this.target || this.hp !== this.target || wasMoving };
  }
}
