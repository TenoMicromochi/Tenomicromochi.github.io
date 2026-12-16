// 通話の音の、画面と Web Audio から切り離したロジック（Node でも動く）。
// シードからの取り出し・何を鳴らすか・飾りの待ち・無音を削る範囲・光と連動する音量。

// ---------- シードからの取り出し ----------
// seed.js と同じ FNV-1a 64bit → splitmix64 の仕上げ。文字列 `${seed}|${label}` を混ぜた 64bit（BigInt）
const FNV_OFFSET = 0xcbf29ce484222325n, FNV_PRIME = 0x100000001b3n, MASK = (1n << 64n) - 1n;
export function seedPick(seed, label) {
  const s = `${seed}|${label}`;
  let h = FNV_OFFSET;
  for (let i = 0; i < s.length; i++) { h ^= BigInt(s.charCodeAt(i)); h = (h * FNV_PRIME) & MASK; }
  h ^= h >> 30n; h = (h * 0xbf58476d1ce4e5b9n) & MASK;
  h ^= h >> 27n; h = (h * 0x94d049bb133111ebn) & MASK;
  h ^= h >> 31n;
  return h;
}
// 0 以上 1 未満
export const seedUnit = (seed, label) => Number(seedPick(seed, label) >> 11n) / 2 ** 53;
// 0〜n-1
export const seedIndex = (seed, label, n) => Number(seedPick(seed, label) % BigInt(n));

// ---------- 何を鳴らすか ----------
export const ROLES = ['base', 'layer_a', 'layer_b', 'deco_a', 'deco_b'];

// 飾りの役から素材を数個選ぶ。個数は :count（0 なら 2、1 なら 3）、:pick0 :pick1 :pick2 を順に。選び済みなら次の素材へ飛ばす
function pickDeco(seed, role, list) {
  const count = seedIndex(seed, `${role}:count`, 2) === 0 ? 2 : 3;
  const chosen = [];
  for (let k = 0; k < count && chosen.length < list.length; k++) {
    let i = seedIndex(seed, `${role}:pick${k}`, list.length);
    while (chosen.includes(i)) i = (i + 1) % list.length;
    chosen.push(i);
  }
  return chosen.map((i) => list[i]);
}

// シード・素材の一覧（VOICE_FILES の形）・設定（callSound）→ 鳴らすもの
// 返す値：{ base: 名前, layerA: 名前 | null, layerB: 名前 | null, decoA: [名前], decoB: [名前] }
export function callMix(seed, files, cfg) {
  const layer = (role) => (seedUnit(seed, `${role}:on`) < cfg.layerChance ? files[role][seedIndex(seed, `${role}:file`, files[role].length)] : null);
  return {
    base: files.base[seedIndex(seed, 'base:file', files.base.length)],
    layerA: layer('layer_a'),
    layerB: layer('layer_b'),
    decoA: pickDeco(seed, 'deco_a', files.deco_a),
    decoB: pickDeco(seed, 'deco_b', files.deco_b),
  };
}

// ---------- 飾りの間隔 ----------
// min より max が小さければ min と同じに扱う
export const decoRange = (cfg) => [cfg.decoMinS, Math.max(cfg.decoMinS, cfg.decoMaxS)];
// 役（'deco_a' / 'deco_b'）の平均の間隔とばらつき（シードで決まる）
export function decoTiming(seed, role, cfg) {
  const [lo, hi] = decoRange(cfg);
  return { mean: lo + seedUnit(seed, `${role}:mean`) * (hi - lo), jitter: seedUnit(seed, `${role}:jitter`) * 0.5 };
}
// 次に鳴るまでの秒。r は 0〜1（呼ぶ側が Math.random() を渡す）
export function decoWait(timing, cfg, r) {
  const [lo, hi] = decoRange(cfg);
  return Math.max(lo, Math.min(hi, timing.mean * (1 + timing.jitter * (2 * r - 1))));
}

// ---------- 無音を削る範囲 ----------
// channels は Float32Array の並び。すべてのチャンネルで絶対値が thr 未満の標本が無音。
// 返すのは { start, end }（end は含まない標本の番号）。削ったあとが minSec より短い・全部無音なら削らない（0 〜 長さ）
export function trimRange(channels, sampleRate, thr = 0.001, minSec = 0.05) {
  const len = channels.length ? channels[0].length : 0;
  const loud = (i) => { for (const c of channels) if (Math.abs(c[i]) >= thr) return true; return false; };
  let a = 0, b = len - 1;
  while (a < len && !loud(a)) a++;
  if (a >= len) return { start: 0, end: len };
  while (b > a && !loud(b)) b--;
  if (b + 1 - a < minSec * sampleRate) return { start: 0, end: len };
  return { start: a, end: b + 1 };
}

// ---------- 光と連動する音量 ----------
// phase とその経過 t（ms）から 0〜1。lightMs が 0 なら即座に切り替わる
export function lightVolume(phase, t, lightMs) {
  if (phase === 'lit') return 1;
  if (phase === 'lightIn') return lightMs > 0 ? Math.max(0, Math.min(1, t / lightMs)) : 1;
  if (phase === 'lightOut') return lightMs > 0 ? 1 - Math.max(0, Math.min(1, t / lightMs)) : 0;
  return 0;
}

// ---------- つながり方と、通話が切れること（第8段） ----------
export const ANNOUNCE_FILES = ['ann_unreachable', 'ann_closed', 'ann_unavailable'];
export const OUTCOME_FORCE = ['seed', 'connected', 'failed'];
const pad2 = (n) => String(n).padStart(2, '0');
// Date（端末のタイムゾーン）→ 月日の4桁と時の2桁
export const dateKeys = (d) => ({ mmdd: pad2(d.getMonth() + 1) + pad2(d.getDate()), hh: pad2(d.getHours()) });
// つながるか：シード＋月日で決まる。chance 1 で必ず、0 で必ずつながらない
export const willConnect = (seed, mmdd, chance) => seedUnit(seed, `connect:${mmdd}`) < chance;
// つながらないときのアナウンスの番号（0〜2）
export const announceIndex = (seed) => seedIndex(seed, 'announce', 3);
// 切れるまでの秒：シード＋時で決まる。max が min より小さければ min と同じに扱う
export function dropSeconds(seed, hh, cfg) {
  const lo = cfg.dropMinS, hi = Math.max(lo, cfg.dropMaxS);
  return lo + seedUnit(seed, `drop:${hh}`) * (hi - lo);
}
// 呼び出しを始めたときに決める計画。force が connected / failed ならつながり方だけそちらに
export function planCall(seed, date, cfg) {
  const { mmdd, hh } = dateKeys(date);
  const connected = cfg.force === 'connected' ? true : cfg.force === 'failed' ? false : willConnect(seed, mmdd, cfg.connectChance);
  const announce = announceIndex(seed);
  const dropS = dropSeconds(seed, hh, cfg);
  const head = `${mmdd.slice(0, 2)}/${mmdd.slice(2)} ${hh}h`;
  const text = connected ? `${head}: connected, drop at ${dropS.toFixed(1)} s` : `${head}: failed (${ANNOUNCE_FILES[announce]})`;
  return { connected, announce, announceFile: ANNOUNCE_FILES[announce], dropS, mmdd, hh, text };
}

// グリッチの値（シードで決まる）。slice は秒、bits は段の数（ビット）、noiseRatio はノイズが鳴る割合
export function glitchParams(seed) {
  const slice = 0.03 + seedUnit(seed, 'glitch:slice') * 0.06;
  const repeats = 4 + seedIndex(seed, 'glitch:repeats', 9);
  const bits = 3 + seedIndex(seed, 'glitch:bits', 4);
  const noiseRatio = 0.3 + seedUnit(seed, 'glitch:noise') * 0.4;
  return { slice, repeats, bits, noiseRatio, length: slice * repeats };
}
// 刻みの k 番目（0 始まり）の音量。くり返すたびに少しずつ下がる
export const repeatGain = (k, repeats) => 1 - 0.7 * (k / repeats);
// 粗くする WaveShaper の曲線：-1〜1 を 2^(bits-1) 段に丸める。値の種類は 2^bits + 1 個
export function crushCurve(bits, size = 1025) {
  const steps = 2 ** (bits - 1), c = new Float32Array(size);
  for (let i = 0; i < size; i++) c[i] = Math.round((-1 + (2 * i) / (size - 1)) * steps) / steps;
  return c;
}
// ノイズの途切れ方：10〜40ms ごとに、割合 ratio で鳴る。dur 秒ぶんの { at, len, on } の並び。rand は 0〜1 を返す関数
export function noiseGate(dur, ratio, rand) {
  const out = [];
  for (let t = 0; t < dur - 1e-9;) {
    const len = Math.min(dur - t, 0.01 + rand() * 0.03);
    out.push({ at: t, len, on: rand() < ratio });
    t += len;
  }
  return out;
}
