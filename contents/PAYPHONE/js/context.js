// 共有する状態の置き場。画面の部品・状態・フラグ・say()・左の欄の再同期（syncControls）。他のモジュールはここだけを見て状態を読み書きする。
import { DEFAULT_LAYOUT, normalizeLayout } from './layout.js';
import { Receiver } from './lift.js';
import { Cord } from './cord.js';
import { CardState, slotParams } from './card.js';
import { lampStates } from './side_panel.js';
import { newFx, fxActive } from './call_screen.js';
import { newInfo } from './info.js';
import { newBreath } from './light_breath.js';

export const W = 720, H = 512;

// ---------- 画面の部品 ----------
export const canvas = document.getElementById('screen');
export const vctx = canvas.getContext('2d', { willReadFrequently: true }); // 最終の表示
vctx.imageSmoothingEnabled = false;
// 元の画面（base）はオフスクリーンに描く
export const sceneCanvas = document.createElement('canvas');
sceneCanvas.width = W; sceneCanvas.height = H;
export const ctx = sceneCanvas.getContext('2d', { willReadFrequently: true });
ctx.imageSmoothingEnabled = false;
// サイト版（SODENMIR）かどうか：左の欄（#panel）が無ければサイト版
export const siteMode = !document.getElementById('panel');
export const stage = document.getElementById('stage');
export const body = document.getElementById('panel-body');
const statusEl = document.getElementById('status');
const postEl = document.getElementById('post-ms');

export const say = (t) => { if (statusEl) statusEl.textContent = t; };
export const syncPostMs = () => { if (postEl) postEl.textContent = `Post: ${Math.round(state.postMs)} ms`; };

// ---------- 今の日時 ----------
// 月日・時はここ1か所から取る。テストとスナップショットのため setClock(isoString | null) で固定できる（null で今に戻す）
export const clock = {
  fixed: null,
  now() { return this.fixed ? new Date(this.fixed.getTime()) : new Date(); },
  set(iso) {
    if (iso == null) { this.fixed = null; return; }
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) throw new Error('bad clock: ' + iso);
    this.fixed = d;
  },
};

// ---------- 状態 ----------
// 起動時（または Reset to defaults）に差し替わるものは let の束縛で出す（他のモジュールからは常に最新が読める。書くのは set〜 だけ）
export let layout = normalizeLayout(DEFAULT_LAYOUT);
export let scene = null; // {base(canvas), dial:[cells], tubes:[], knobs:[], lamp:{x,y}, panelLamps, buttons}
export let player = null; // SoundPlayer
export let callSound = null; // CallSound（通話の音）
export const setLayout = (l) => { layout = l; };
export const setScene = (s) => { scene = s; };
export const setPlayer = (p) => { player = p; };
export const setCallSound = (c) => { callSound = c; };

export const imgs = { dial: {}, nixie: [], slide: [] };
export const state = { sliderLevels: [0, 0, 0, 0], lamp: false, dialPushed: -1, number: '', nixie: null, paletteSet: null, palette: null, compare: false, postMs: 0, buttonPushed: -1, call: 'idle', seed: null, flicker: 0, flickerAt: 0, maskParts: null, maskCache: new Map(), pick: { open: false, index: 0 }, cardKind: null, callSeed: null, callPlan: null, callFx: newFx(), lightCache: new Map(), glitchImg: null, breath: newBreath(), lightLevel: 0, peakNow: null, info: newInfo(), callMs: 0, overflow: false, overflowMs: 0, autoHangMs: null, callLabel: '', incoming: null, sliderShake: [null, null, null, null] };
export const receiver = new Receiver();
export const cord = new Cord();
export const card = new CardState();
export const view = { showFinished: false, anchors: false, cordCanvas: null, cordImage: null, receiverAlpha: null, cardCanvas: null, cardImage: null, cardSrc: null };

// 描き直しの印。dirty は中身かパラメータが変わった、flickerDirty は光の強さだけが変わった
// ready は start() の初期化が全部済んでから true（それまでは入力を受け付けない）
export const flags = { dirty: true, flickerDirty: false, ready: false };

// ---------- 左の欄との同期 ----------
export const controls = []; // 欄の各部品が入れる「いまの値に表示を合わせる」関数
export const syncControls = () => { controls.forEach((f) => f()); };

// ---------- 小さな導出 ----------
export const cardP = () => slotParams(layout.card, card.slot);
// 通話中：call を押して呼び出しが始まってから、End call の逆回しが終わって公衆電話の画面に戻るまで
export const inCallNow = () => state.call !== 'idle' || fxActive(state.callFx);
export const lamps = () => lampStates({ number: state.number, knobLevels: scene.knobs.map((k) => k.knob.target), sliderLevels: state.sliderLevels, inCall: inCallNow(), callMs: state.callMs, overflow: state.overflow, overflowMs: state.overflowMs, incoming: state.incoming ? state.incoming.phase : null, incomingMs: state.incoming && state.incoming.phase === 'ringing' ? state.incoming.ms : 0, cardIn: card.mode === 'in', hung: receiver.hung && !state.ejectOnHang }); // 掛けてカードを出すまでの降下中も call は消す
