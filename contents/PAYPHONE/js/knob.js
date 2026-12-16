// ノブ：段 0〜9、主コマ 2n、中割 2n±1。
export const KNOB_MAX = 9;
export const KNOB_FRAME_COUNT = 19;
export const DRAG_PX_PER_STEP = 12;
export const DEFAULT_TWEEN_MS = 40;

export const clampLevel = (n) => Math.max(0, Math.min(KNOB_MAX, n));

// 段 level から dir(+1/-1) へ1段動くときに見せるコマの並び。端では空。
export function stepFrames(level, dir, tweenMs) {
  const to = level + dir;
  if (to < 0 || to > KNOB_MAX) return [];
  if (!(tweenMs > 0)) return [2 * to];
  return [2 * level + dir, 2 * to];
}

// from→to の全コマの並び（たまった段を1段ずつ中割を挟んで消化する）。
export function framesBetween(from, to, tweenMs) {
  const frames = [];
  let level = clampLevel(from);
  const target = clampLevel(to);
  while (level !== target) {
    const dir = target > level ? 1 : -1;
    frames.push(...stepFrames(level, dir, tweenMs));
    level += dir;
  }
  return frames;
}

// 1コマの座標（480x96 のシート、1行10コマ）。
export function frameRect(frame) {
  return { sx: (frame % 10) * 48, sy: Math.floor(frame / 10) * 48, w: 48, h: 48 };
}

export class Knob {
  constructor({ level = 0, tweenMs = DEFAULT_TWEEN_MS } = {}) {
    this.level = clampLevel(level);
    this.target = this.level;
    this.frame = 2 * this.level;
    this.tweenMs = tweenMs;
    this.pending = null; // {to, until}
  }

  setTarget(t) { this.target = clampLevel(Math.round(t)); }

  // 時刻 now(ms) までの進行。主コマに着いた段ごとに {type:'step', level} を返す。
  update(now) {
    const events = [];
    for (;;) {
      if (this.pending) {
        if (now < this.pending.until) break;
        this.level = this.pending.to;
        this.frame = 2 * this.level;
        this.pending = null;
        events.push({ type: 'step', level: this.level });
      } else if (this.level === this.target) {
        break;
      } else {
        const dir = this.target > this.level ? 1 : -1;
        const to = this.level + dir;
        if (!(this.tweenMs > 0)) {
          this.level = to;
          this.frame = 2 * to;
          events.push({ type: 'step', level: to });
        } else {
          this.frame = 2 * this.level + dir;
          this.pending = { to, until: now + this.tweenMs };
          break;
        }
      }
    }
    return events;
  }

  get busy() { return this.pending !== null || this.level !== this.target; }
}
