// 効果音：mp3 を AudioBuffer にして、鳴らすたびに新しい source で重ねて鳴らす。
export const THROTTLED = { knobStep: 30, sliderStep: 30 };

// 30ms 以内の連打を間引く判定（純粋）。
export function makeThrottle(table = THROTTLED) {
  const last = new Map();
  return (event, now) => {
    const gap = table[event];
    if (gap && last.has(event) && now - last.get(event) < gap) return false;
    last.set(event, now);
    return true;
  };
}

export class SoundPlayer {
  constructor(files, getSounds, getVolume) {
    this.files = files;
    this.getSounds = getSounds;
    this.getVolume = getVolume;
    this.ctx = null;
    this.buffers = new Map();
    this.allow = makeThrottle();
  }

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.gain = this.ctx.createGain();
    this.gain.connect(this.ctx.destination);
    for (const name of this.files) {
      fetch(`sound/ui/${name}.mp3`)
        .then((r) => r.arrayBuffer())
        .then((ab) => this.ctx.decodeAudioData(ab))
        .then((buf) => this.buffers.set(name, buf))
        .catch(() => {});
    }
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  playFile(name) {
    if (!this.ctx || name === 'none') return;
    this.resume();
    const buf = this.buffers.get(name);
    if (!buf) return;
    this.gain.gain.value = this.getVolume() / 100;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.gain);
    src.start();
  }

  // event の音をループで鳴らし続ける（同じ event は1本だけ）。stopLoop で止める
  startLoop(event) {
    this.stopLoop(event);
    const name = this.getSounds()[event];
    if (!this.ctx || !name || name === 'none') return;
    this.resume();
    const buf = this.buffers.get(name);
    if (!buf) return;
    this.gain.gain.value = this.getVolume() / 100;
    // ファイル全体をそのままループする（後ろの無音は、ベルとベルの間として素材に入っている）
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.connect(this.gain);
    src.start();
    (this.loops || (this.loops = new Map())).set(event, src);
  }
  stopLoop(event) {
    const src = this.loops && this.loops.get(event);
    if (!src) return;
    try { src.stop(); } catch { /* 止まっている */ }
    this.loops.delete(event);
  }

  playEvent(event) {
    if (!this.allow(event, performance.now())) return;
    this.playFile(this.getSounds()[event]);
  }
}
