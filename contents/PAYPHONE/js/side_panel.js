// 本体右側のボタンとランプ、呼び出しの流れ、ランプごとの発光マスク。画面から切り離したロジック（Node でも動く）。

// 上から順に：ランプの名前（image/lamp/<名前>_on/off.png）
export const PANEL_LAMPS = ['call', 'backspace', 'digit_reset', 'switch_reset', 'info'];
export const BLINK_MS = 500; // 通話中の call のランプ：点 0.5 秒 → 消 0.5 秒

// ランプの点き方。call は番号が1字でもあれば、ほかは使えるときに点く。
// inCall（call を押して呼び出しが始まってから、公衆電話の画面に戻るまで）は、call 以外が全部消え、call は callMs（押してからの ms）で 0.5 秒ごとに点滅（押した瞬間は点）
export const OVERFLOW_BLINK_MS = 330; // あふれのブザー中の backspace・digit_reset：点 0.33 秒 → 消 0.33 秒
// incoming：着信の phase（null / dialing / ringing / thanks など）。incomingMs は ringing に入ってからの時間
// cardIn：カードが入っている（card.mode === 'in'）、hung：受話器が掛かっている
export function lampStates({ number, knobLevels, sliderLevels, inCall = false, callMs = 0, overflow = false, overflowMs = 0, incoming = null, incomingMs = 0, cardIn = true, hung = true }) {
  const has = number.length > 0;
  const moved = knobLevels.some((v) => v !== 0) || sliderLevels.some((v) => v !== 0);
  if (inCall) return { call: Math.floor(Math.max(0, callMs) / BLINK_MS) % 2 === 0, backspace: false, digit_reset: false, switch_reset: false, info: false };
  // 着信の間は全部消え、向こう側の番号が入り終わって鳴っている間（ringing）だけ call が 0.5 秒ごとに点滅（2026-12-18 Kaname）。incomingMs は ringing に入ってからの時間
  if (incoming) { const ring = incoming === 'ringing'; return { call: ring && Math.floor(Math.max(0, incomingMs) / BLINK_MS) % 2 === 0, backspace: false, digit_reset: false, switch_reset: false, info: false }; }
  if (overflow) { const b = Math.floor(Math.max(0, overflowMs) / OVERFLOW_BLINK_MS) % 2 === 0; return { call: false, backspace: b, digit_reset: b, switch_reset: moved, info: true }; }
  // 待ち受け：カードが入っていなければ番号の操作は全部消える（排出中・thanks 中）。受話器が上がっている間は call も消える（2026-12-18 BUG-01・04）
  return { call: has && cardIn && hung, backspace: has && cardIn, digit_reset: has && cardIn, switch_reset: moved, info: true };
}

// 呼び出しの流れ：idle → ringing（呼び出し音をループ）→ connected（受話器を上げた）
// 入力に対して次の状態と、やること（'ringStart' / 'ringStop'）を返す
export function callStep(phase, input, ctx = {}) {
  const out = (next, ...acts) => ({ phase: next, acts });
  switch (input) {
    case 'callButton':
      if (phase === 'idle' && ctx.number) return out('ringing', 'ringStart');
      if (phase === 'ringing') return out('idle', 'ringStop'); // もう一度押すとやめる
      return out(phase);
    case 'lift':
      if (phase === 'ringing') return out('connected', 'ringStop');
      return out(phase);
    case 'hang':
      if (phase === 'connected') return out('idle');
      return out(phase);
    case 'numberChanged':
      if (phase === 'ringing' && !ctx.number) return out('idle', 'ringStop');
      return out(phase);
    default:
      return out(phase);
  }
}

// 発光マスク（RGBA）を、白＝いつも光る部分と、赤（#FF0000）＝ランプが点いているときだけ光る塊に分ける。
// 塊は8近傍のつながり。返す regions は [{x, y, w, h, pixels: Int32Array}]（上から、同じ高さなら左から）。
export function splitMask(rgba, W, H) {
  const N = W * H, white = new Float32Array(N), redAt = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 4, r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
    if (r === 255 && g === 0 && b === 0) redAt[i] = 1;
    else white[i] = r / 255;
  }
  const regions = [];
  for (let s = 0; s < N; s++) {
    if (redAt[s] !== 1) continue;
    redAt[s] = 2;
    const stack = [s], px = [];
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    while (stack.length) {
      const p = stack.pop(); px.push(p);
      const x = p % W, y = (p - x) / W;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (redAt[q] === 1) { redAt[q] = 2; stack.push(q); }
      }
    }
    regions.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, pixels: Int32Array.from(px) });
  }
  regions.sort((a, b) => a.y - b.y || a.x - b.x);
  return { white, regions };
}

// 塊がどのランプの矩形に重なるか。lamps は [{key, x, y, w, h}]。重ならない塊は key: null（光らない）
export function assignRegions(regions, lamps) {
  return regions.map((r) => {
    const l = lamps.find((m) => r.x < m.x + m.w && m.x < r.x + r.w && r.y < m.y + m.h && m.y < r.y + r.h);
    return { ...r, key: l ? l.key : null };
  });
}

// 白の部分に、点いているランプの塊を 1 で足したマスク
export function composeMask(white, regions, on) {
  const m = new Float32Array(white);
  for (const r of regions) if (r.key && on[r.key]) for (const p of r.pixels) m[p] = 1;
  return m;
}
