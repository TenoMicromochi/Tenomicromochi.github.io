// 通話の音（Web Audio）：シードで選んだ素材を読み込み、ループ3役と飾り2役を鳴らす。選び方などの計算は call_audio.js。
// 呼び出しを始めたとき begin(seed, plan)、毎コマ update(dtMs, phase, t)。音量は光（phase）と連動する。
// 第8段：plan（call_audio.js の planCall）でつながらない通話はアナウンス→ツーツー、つながった通話は決めた秒数でグリッチ→ツーツー。
// stage：idle（呼び出し前）/ normal（ループと飾り。つながらないときはアナウンスを待つ）/ announce / glitch / gap（0.3〜0.5 秒の間）/ busy
import { callMix, decoTiming, decoWait, trimRange, lightVolume, glitchParams, repeatGain, crushCurve, noiseGate } from './call_audio.js';
import { VOICE_FILES } from './voice_files.js';
import { rmsOf } from './light_breath.js';

const LOOPS = [['base', 'base', 'base'], ['layerA', 'layer_a', 'layerA'], ['layerB', 'layer_b', 'layerB']]; // [mix のキー, フォルダ, 音量のキー]
const DECOS = [['decoA', 'deco_a', 'decoA'], ['decoB', 'deco_b', 'decoB']];
export const codeOf = (file) => file.split('_')[0];

export class CallSound {
  constructor(player, getCfg, getVolume, getLightMs, getOutcome) {
    this.player = player; this.getCfg = getCfg; this.getVolume = getVolume; this.getLightMs = getLightMs; this.getOutcome = getOutcome;
    this.stage = 'idle'; this.plan = null; this.seed = null; this.dropClock = 0; this.gapS = 0; this.glitch = null; this.glitchCount = 0; this.ann = null; this.busy = null; this.annSrc = null; this.busySrc = null;
    this.cache = new Map(); // パス → Promise<{buf, range}>
    this.mix = null; this.slots = null; this.phase = 'none';
    this.graph = null;
  }

  // 音のつなぎ：役ごとの GainNode → callGain → 全体の音量（player.gain）
  ensureGraph() {
    const ctx = this.player.ctx;
    if (!ctx) return null;
    if (this.graph) return this.graph;
    const callGain = ctx.createGain(); callGain.gain.value = 0;
    callGain.connect(this.player.gain);
    // 光の息づかい用の測定：callGain の手前（役ごとの音量のあと）から分ける。Call volume や光との連動では値が変わらない
    const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    this.meterBuf = new Float32Array(analyser.fftSize);
    const roles = {};
    for (const [, , vk] of [...LOOPS, ...DECOS]) { const g = ctx.createGain(); g.connect(callGain); g.connect(analyser); roles[vk] = g; }
    const out = {};
    for (const k of ['ann', 'busy', 'glitch']) { const g = ctx.createGain(); g.connect(callGain); g.connect(analyser); out[k] = g; }
    return (this.graph = { callGain, analyser, roles, out });
  }
  get callGain() { return this.graph ? this.graph.callGain : null; }
  // 今の音の大きさ（RMS）。音のつなぎが無ければ 0
  measure() {
    if (!this.graph) return 0;
    this.graph.analyser.getFloatTimeDomainData(this.meterBuf);
    return rmsOf(this.meterBuf);
  }

  load(role, file, loop) { return this.loadPath(`sound/voice/${role}/${file}`); }
  loadPath(path) {
    if (!this.cache.has(path)) {
      const ctx = this.player.ctx;
      this.cache.set(path, fetch(path).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((buf) => {
          const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
          return { buf, range: trimRange(chans, buf.sampleRate) };
        }));
    }
    return this.cache.get(path);
  }

  // 呼び出しを始めたとき：素材を決めて、読み込みを始める
  begin(seed, plan) {
    this.stopAll();
    this.seed = seed; this.plan = plan || null; this.stage = 'normal'; this.dropClock = 0; this.gapS = 0; this.glitch = null;
    const asset = (path) => {
      const s = { status: 'loading', buf: null };
      if (this.player.ctx) this.loadPath(path).then((r) => { s.buf = r.buf; s.status = 'ready'; }, () => { s.status = 'failed'; });
      return s;
    };
    this.ann = this.plan && !this.plan.connected ? asset(`sound/ui/${this.plan.announceFile}.mp3`) : null;
    this.busy = this.plan ? asset('sound/ui/busy_tone.mp3') : null;
    const cfg = this.getCfg();
    this.mix = callMix(seed, VOICE_FILES, cfg);
    this.timing = { decoA: decoTiming(seed, 'deco_a', cfg), decoB: decoTiming(seed, 'deco_b', cfg) };
    const slot = (role, file, loop) => {
      const s = { role, file, loop, status: 'loading', buf: null, range: null, src: null };
      if (this.player.ctx) {
        this.load(role, file, loop).then((r) => { s.buf = r.buf; s.range = r.range; s.status = 'ready'; }, () => { s.status = 'failed'; });
      }
      return s;
    };
    this.slots = { loops: {}, decos: {} };
    for (const [mk, role] of LOOPS) this.slots.loops[mk] = this.mix[mk] ? slot(role, this.mix[mk], true) : null;
    for (const [mk, role] of DECOS) this.slots.decos[mk] = this.mix[mk].map((f) => slot(role, f, false));
    this.wait = { decoA: null, decoB: null };
    this.deco = new Set();
    this.ensureGraph();
  }

  get loopCount() { return this.slots ? Object.values(this.slots.loops).filter((s) => s && s.src).length : 0; }
  get decoPlaying() { return this.deco ? this.deco.size : 0; }
  nextDecoS(mk) { return this.wait && this.wait[mk] !== null ? this.wait[mk] : null; }

  stopAll() {
    this.stopLoopsAndDecos();
    for (const k of ['annSrc', 'busySrc']) if (this[k]) { try { this[k].stop(); } catch { /* 止まっている */ } this[k] = null; }
    this.endGlitchNodes();
  }
  stopLoopsAndDecos() {
    if (this.slots) for (const s of Object.values(this.slots.loops)) if (s && s.src) { try { s.src.stop(); } catch { /* 止まっている */ } s.src = null; }
    if (this.deco) { for (const src of this.deco) { try { src.stop(); } catch { /* 止まっている */ } } this.deco.clear(); }
    if (this.wait) this.wait = { decoA: null, decoB: null };
  }

  startLoop(s) {
    const ctx = this.player.ctx, g = this.graph, vk = s.role === 'base' ? 'base' : s.role === 'layer_a' ? 'layerA' : 'layerB';
    const src = ctx.createBufferSource();
    src.buffer = s.buf; src.loop = true;
    src.loopStart = s.range.start / s.buf.sampleRate; src.loopEnd = s.range.end / s.buf.sampleRate;
    src.connect(g.roles[vk]);
    src.start(0, src.loopStart);
    s.src = src; s.t0 = this.player.ctx.currentTime;
  }

  // 飾りを1つ鳴らす（読めている素材の中から Math.random() で）。鳴らせたら true
  playDeco(mk) {
    const g = this.graph;
    if (!g || !this.slots) return false;
    const ready = this.slots.decos[mk].filter((s) => s.status === 'ready');
    if (!ready.length) return false;
    const s = ready[Math.floor(Math.random() * ready.length)];
    const src = this.player.ctx.createBufferSource();
    src.buffer = s.buf;
    src.connect(g.roles[mk]);
    src.onended = () => this.deco.delete(src);
    this.deco.add(src);
    src.start();
    return true;
  }
  playDecoNow(mk) { return this.phase === 'lit' ? this.playDeco(mk) : false; }

  update(dtMs, phase, t) {
    this.phase = phase;
    const cfg = this.getCfg(), g = this.graph, oc = this.getOutcome();
    if (g) {
      g.callGain.gain.value = lightVolume(phase, t, this.getLightMs()) * cfg.volume / 100;
      for (const [, , vk] of [...LOOPS, ...DECOS]) g.roles[vk].gain.value = cfg[vk] / 100;
      g.out.ann.gain.value = oc.announceVolume / 100; g.out.busy.gain.value = oc.busyVolume / 100; g.out.glitch.gain.value = oc.glitchVolume / 100;
    }
    if (this.player.gain) this.player.gain.gain.value = this.getVolume() / 100; // 初回通話前でも毎コマ反映（Volume を動かしたらすぐ聞こえる）
    if (!this.slots) return;
    const live = phase === 'lightIn' || phase === 'lit';
    if (!live && phase !== 'lightOut') { this.stopAll(); return; }
    if (!g) return;
    const connected = !this.plan || this.plan.connected;
    if (live) {
      this.player.resume();
      if (connected && (this.stage === 'normal' || this.stage === 'glitch')) {
        for (const s of Object.values(this.slots.loops)) if (s && !s.src && s.status === 'ready') this.startLoop(s);
        for (const [mk, role] of DECOS) {
          if (this.wait[mk] === null) this.wait[mk] = decoWait(this.timing[mk], cfg, Math.random());
          this.wait[mk] -= dtMs / 1000;
          if (this.wait[mk] <= 0) { this.playDeco(mk); this.wait[mk] = decoWait(this.timing[mk], cfg, Math.random()); }
        }
        // 切れるまで：lightIn に入ったときから数える（切れる処理は live の間だけ。lightOut ではしない）
        if (this.plan && this.stage === 'normal') {
          this.dropClock += dtMs / 1000;
          if (this.dropClock >= this.plan.dropS) this.startGlitch();
        }
      }
      if (!connected && this.stage === 'normal') this.startAnnounce();
      if (this.stage === 'gap') { // lightOut の間はツーツーへ進まない
        this.gapS -= dtMs / 1000;
        if (this.gapS <= 0) this.startBusy();
      }
    }
  }

  // ---------- つながらないとき ----------
  startAnnounce() {
    const a = this.ann, g = this.graph;
    if (!a || a.status === 'loading') return;
    if (a.status === 'failed' || !g) { this.stage = 'gap'; this.gapS = 0.5; return; }
    const src = this.player.ctx.createBufferSource();
    src.buffer = a.buf; src.connect(g.out.ann);
    src.onended = () => { if (this.annSrc === src) { this.annSrc = null; this.stage = 'gap'; this.gapS = 0.5; } };
    this.annSrc = src; this.stage = 'announce';
    src.start();
  }
  // ツーツー：ファイル全体のままループする（無音を削らない）
  startBusy() {
    const b = this.busy, g = this.graph;
    if (b && b.status === 'loading') return; // まだ読み込み中：gap のまま、次のコマでまた試す
    this.stage = 'busy';
    if (!b || b.status !== 'ready' || !g) return;
    const src = this.player.ctx.createBufferSource();
    src.buffer = b.buf; src.loop = true; src.connect(g.out.busy);
    src.start();
    this.busySrc = src;
  }

  // ---------- 切れる：コードで作るグリッチ ----------
  // 鳴っているベースを今の位置から slice 秒ずつ repeats 回くり返し（だんだん小さく）、帯域を絞ったノイズを途切れさせながら重ね、bits 段に丸める
  startGlitch() {
    const ctx = this.player.ctx, g = this.graph;
    this.stage = 'glitch';
    if (!ctx || !g) { this.finishGlitch(); return; }
    const gp = glitchParams(this.seed), t0 = ctx.currentTime + 0.02;
    const nodes = [], srcs = [];
    const shaper = ctx.createWaveShaper(); shaper.curve = crushCurve(gp.bits); shaper.oversample = 'none'; shaper.connect(g.out.glitch);
    const bus = ctx.createGain(); bus.connect(shaper); nodes.push(shaper, bus);
    const base = this.slots && this.slots.loops.base;
    if (base && base.src && base.buf) {
      const len = base.range.end - base.range.start, loopS = len / base.buf.sampleRate, ls = base.range.start / base.buf.sampleRate;
      let pos = ls + ((ctx.currentTime - base.t0) % loopS);
      pos = Math.max(0, Math.min(pos, ls + loopS - gp.slice));
      for (let k = 0; k < gp.repeats; k++) {
        const gk = ctx.createGain(); gk.gain.value = repeatGain(k, gp.repeats); gk.connect(bus);
        const src = ctx.createBufferSource(); src.buffer = base.buf; src.connect(gk);
        src.start(t0 + k * gp.slice, pos, gp.slice);
        nodes.push(gk); srcs.push(src);
      }
    }
    const sr = ctx.sampleRate, nb = ctx.createBuffer(1, Math.max(1, Math.ceil(gp.length * sr)), sr), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = nb;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400;
    const gate = ctx.createGain(); gate.gain.value = 0;
    const level = ctx.createGain(); level.gain.value = 0.6;
    noise.connect(hp); hp.connect(lp); lp.connect(gate); gate.connect(level); level.connect(bus);
    for (const seg of noiseGate(gp.length, gp.noiseRatio, Math.random)) gate.gain.setValueAtTime(seg.on ? 1 : 0, t0 + seg.at);
    gate.gain.setValueAtTime(0, t0 + gp.length);
    nodes.push(hp, lp, gate, level, noise, ...srcs);
    const gl = { nodes, sources: srcs.length + 1, params: gp };
    noise.onended = () => { if (this.glitch === gl) this.finishGlitch(); };
    noise.start(t0);
    this.glitch = gl; this.glitchCount++;
  }
  // グリッチが終わった瞬間：ループと飾りを止め、0.3 秒あけてツーツー
  finishGlitch() {
    this.stopLoopsAndDecos();
    this.endGlitchNodes();
    this.stage = 'gap'; this.gapS = 0.3;
  }
  endGlitchNodes() {
    if (!this.glitch) return;
    for (const n of this.glitch.nodes) { try { if (n.stop) n.stop(); } catch { /* 止まっている */ } try { n.disconnect(); } catch { /* 切れている */ } }
    this.glitch = null;
  }
  // 欄の Drop now：つながった通話の lit の間だけ、すぐ切れる処理をする
  dropNow() {
    if (!this.plan || !this.plan.connected || this.stage !== 'normal' || this.phase !== 'lit') return false;
    this.startGlitch();
    return true;
  }
  // 欄に出す：切れるまでの残り秒（つながった通話の normal の間）。切れたあとは 'dropped'、それ以外は null
  dropIn() {
    if (!this.plan || !this.plan.connected || this.stage === 'idle') return null;
    if (this.stage === 'normal') return Math.max(0, this.plan.dropS - this.dropClock);
    return 'dropped';
  }
  // 確かめる用に外へ出す状態
  debug() {
    return {
      stage: this.stage, loops: this.loopCount, decos: this.decoPlaying, glitchCount: this.glitchCount,
      glitchActive: !!this.glitch, glitchSources: this.glitch ? this.glitch.sources : 0,
      announcePlaying: !!this.annSrc, busyPlaying: !!this.busySrc, ctxState: this.player.ctx ? this.player.ctx.state : 'none',
    };
  }

  // 欄に出す、選んだ素材の行
  describe() {
    if (!this.slots) return ['(no call yet)'];
    if (this.plan && !this.plan.connected) return ['(failed call: no loops)', '', '', '', ''];
    const nm = (s) => (s.status === 'failed' ? `${codeOf(s.file)} (failed)` : codeOf(s.file));
    const loop = (label, mk) => `${label}: ${this.slots.loops[mk] ? nm(this.slots.loops[mk]) : 'off'}`;
    const deco = (label, mk) => `${label}: ${this.slots.decos[mk].map(nm).join(', ')}`;
    return [loop('Base', 'base'), loop('Layer A', 'layerA'), loop('Layer B', 'layerB'), deco('Deco A', 'decoA'), deco('Deco B', 'decoB')];
  }
  describeNext(mk, label) {
    const w = this.nextDecoS(mk);
    return `Next ${label}: ${w === null ? '-' : `${Math.max(0, w).toFixed(1)} s`}`;
  }
}
