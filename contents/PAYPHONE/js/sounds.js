// 効果音：mp3 を AudioBuffer にして、鳴らすたびに新しい source で重ねて鳴らす。
import { dtmfFile, DTMF_FILES, dtmfUrl } from './dtmf.js';

export const THROTTLED = { knobStep: 30, sliderStep: 30, knobLocked: 30, sliderLocked: 30 };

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

// 音が始まる位置（秒）。mp3 の頭に入る詰め物の無音（8kHz の DTMF では 140ms）を飛ばすのに使う。
// 最大振幅の ratio 倍を初めて越えた所から、PRE 秒だけ手前。純粋
export function leadSilence(data, sampleRate, ratio = 0.1, pre = 0.002) {
  let peak = 0;
  for (let i = 0; i < data.length; i++) { const v = Math.abs(data[i]); if (v > peak) peak = v; }
  if (peak === 0) return 0;
  const th = peak * ratio;
  for (let i = 0; i < data.length; i++) if (Math.abs(data[i]) > th) return Math.max(0, i / sampleRate - pre);
  return 0;
}
const DTMF_FADE = 0.005; // DTMF を止める・切るときのフェード（秒）。プツッというノイズを消す

export class SoundPlayer {
  constructor(files, getSounds, getVolume) {
    this.files = files;
    this.getSounds = getSounds;
    this.getVolume = getVolume;
    this.ctx = null;
    this.buffers = new Map();
    this.allow = makeThrottle();
    this.gestureAt = -Infinity; // 最後にユーザーが触った時刻
    this.pendingLoops = new Map(); // 読み込み中に頼まれたループ：event → 頼まれた時点の true
    this.dtmfLead = new Map(); // DTMF のファイル名 → 音が始まる位置（秒）
  }

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.gain = this.ctx.createGain();
    this.gain.connect(this.ctx.destination);
    const load = (name, url) => fetch(url)
      .then((r) => r.arrayBuffer())
      .then((ab) => this.ctx.decodeAudioData(ab))
      .then((buf) => { this.buffers.set(name, buf); this.flushLoops(); })
      .catch(() => {});
    for (const name of this.files) load(name, `sound/ui/${name}.mp3`);
    for (const name of DTMF_FILES) load(name, dtmfUrl(name)).then(() => { const b = this.buffers.get(name); if (b) this.dtmfLead.set(name, leadSilence(b.getChannelData(0), b.sampleRate)); });
  }

  // DTMF は1本だけ：新しく鳴らすと、鳴っている前の DTMF は短くフェードして止める（ほかの音は止めない）。
  // 頭の無音は飛ばして鳴らす。lenMs を渡すと、その長さで切る（着信の自動ダイヤル。実機は 80ms、2026-12-18 Kaname）
  playDtmf(key, lenMs = null) {
    const name = dtmfFile(key);
    if (!this.ctx || !name) return;
    this.whenRunning(() => this.dtmfNow(name, lenMs));
  }
  dtmfNow(name, lenMs = null) {
    const buf = this.buffers.get(name);
    if (!buf) return;
    const t = this.ctx.currentTime;
    if (this.dtmf) {
      const { src, g } = this.dtmf;
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + DTMF_FADE);
      try { src.stop(t + DTMF_FADE); } catch { /* 鳴り終わっている */ }
      this.dtmf = null;
    }
    this.gain.gain.value = this.getVolume() / 100;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = buf;
    src.connect(g); g.connect(this.gain);
    const cur = { src, g };
    src.onended = () => { g.disconnect(); if (this.dtmf === cur) this.dtmf = null; };
    src.start(t, this.dtmfLead.get(name) || 0);
    if (lenMs != null) {
      const end = t + lenMs / 1000;
      g.gain.setValueAtTime(1, Math.max(t, end - DTMF_FADE)); g.gain.linearRampToValueAtTime(0, end);
      src.stop(end);
    }
    this.dtmf = cur;
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  // ユーザーが触った：時刻を覚えて resume する（このあとの短い間だけ、止まっていた音を鳴らし直す）
  unlock() { this.gestureAt = performance.now(); this.resume(); }
  // ワンショットは、動いているときだけ鳴らす。止まっているとき：触って 200ms 以内なら動き出してから鳴らし、それ以外は捨てる
  // （放置中に溜まった音が、初回クリックでいっぺんに鳴るのを防ぐ）
  whenRunning(fn) {
    if (this.ctx.state === 'running') { fn(); return; }
    if (performance.now() - this.gestureAt > 200) return;
    this.ctx.resume().then(() => { if (this.ctx.state === 'running') fn(); }, () => {});
  }

  playFile(name) {
    if (!this.ctx || name === 'none') return;
    this.whenRunning(() => this.fileNow(name));
  }
  fileNow(name) {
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
    if (!buf) { this.pendingLoops.set(event, true); return; } // 読み込み中：済んだときにまだ要るなら鳴らす
    this.gain.gain.value = this.getVolume() / 100;
    // ファイル全体をそのままループする（後ろの無音は、ベルとベルの間として素材に入っている）
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.connect(this.gain);
    src.start();
    (this.loops || (this.loops = new Map())).set(event, src);
  }
  flushLoops() {
    for (const event of [...this.pendingLoops.keys()]) {
      const name = this.getSounds()[event];
      if (this.buffers.has(name)) { this.pendingLoops.delete(event); this.startLoop(event); }
    }
  }
  stopLoop(event) {
    this.pendingLoops.delete(event);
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
