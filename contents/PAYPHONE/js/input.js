// キャンバスのポインタ操作と当たり判定。押した場所に応じて actions.js / picker.js を呼び、ドラッグ中の状態を持つ。
import { DRAG_PX_PER_STEP } from './knob.js';
import { levelFromY, yFromLevel, SLIDER_PX } from './slider.js';
import { cardSourceAt, inSlot, CARD_W } from './card.js';
import { inPickArea, pickHit } from './cardpick.js';
import { W, canvas, layout, scene, player, imgs, state, view, card, receiver, flags, syncControls, cardP } from './context.js';
import { endCallRect } from './render.js';
import { inCall, endCallPress } from './actions.js';
import { endCallVisible, endHit } from './call_screen.js';
import { infoPointerDown, infoPointerMove } from './info_ui.js';
import { newShake } from './incoming.js';
import { PICK, openPicker, closePicker, pickMove, pickChoose } from './picker.js';
import { dialPress, dialRelease, buttonPress, buttonRelease, setSlider, setKnobTarget, toggleReceiver, cardEvents, controlsLocked } from './actions.js';

// ---------- 当たり判定 ----------
const rectHit = (px, py, x, y, w, h) => px >= x && px < x + w && py >= y && py < y + h;

function receiverHit(px, py) {
  const r = receiver.pos(layout);
  const x = px - r.x, y = py - r.y;
  const w = imgs.receiver.width;
  return x >= 0 && y >= 0 && x < w && y < imgs.receiver.height && view.receiverAlpha[y * w + x] > 0;
}

// 本体の部品のうち、(px, py) にあるもの（なければ null）
function hitTest(px, py) {
  if (receiverHit(px, py)) return { type: 'receiver' };
  for (let i = 0; i < scene.dial.length; i++) {
    const c = scene.dial[i];
    if (rectHit(px, py, c.x, c.y, 32, 32)) return { type: 'dial', i };
  }
  for (let i = 0; i < layout.sliders.length; i++) {
    const s = layout.sliders[i];
    const y = yFromLevel(s.y, state.sliderLevels[i]);
    if (rectHit(px, py, s.x, y, 24, 12)) return { type: 'slider', i };
  }
  for (let i = 0; i < scene.knobs.length; i++) {
    const k = scene.knobs[i];
    if (rectHit(px, py, k.x, k.y, 48, 48)) return { type: 'knob', i };
  }
  for (let i = 0; i < scene.buttons.length; i++) {
    const b = scene.buttons[i];
    if (rectHit(px, py, b.x, b.y, imgs.buttonUnpush.width, imgs.buttonUnpush.height)) return { type: 'button', i };
  }
  return null;
}

// 見えているカードの不透明な画素の上か
function cardHit(px, py) { return card.visible && cardSourceAt(px, py, cardP(), card.d) !== null && cardOpaque(px, py); }
function cardOpaque(px, py) {
  const s = cardSourceAt(px, py, cardP(), card.d);
  return s !== null && view.cardSrc[(s.s * CARD_W + s.u) * 4 + 3] === 255;
}

// ---------- ポインタ ----------
let drag = null;
// 画面の座標 → 720x512 の論理座標
function logical(e) {
  const r = canvas.getBoundingClientRect();
  const s = r.width / W;
  return { x: Math.floor((e.clientX - r.left) / s), y: Math.floor((e.clientY - r.top) / s) };
}
canvas.addEventListener('pointerdown', (e) => {
  if (!flags.ready) return;
  player.unlock();
  if (e.button !== 0) return; // 右・中ボタンは受け付けない
  if (drag) return; // ドラッグ中の別のポインタ（2 本目の指）は無視
  onDown(e);
  if (drag) { drag.pointerId = e.pointerId; drag.locked = controlsLocked(); }
});
function onDown(e) {
  const p = logical(e);
  if (state.info.open) { infoPointerDown(p.x, p.y); return; } // Info が開いている間は ◀ ▶ CLOSE だけ
  // 通話画面の間は End call 以外の操作を受け付けない
  if (inCall()) {
    if (endCallVisible(state.callFx, layout.callFx) && endHit(p.x, p.y, endCallRect())) endCallPress();
    return;
  }
  // 着信の流れの間：受話器は効く。右のボタン・ノブ・スライドバーは触れるが働かない（音とつまみの揺れだけ）。ほかは何も起きない
  // 呼び出し中（ringing）も同じ扱い：ダイヤルは押し込みと音だけ（番号は増えない）。受話器は通常どおり
  if (state.incoming || state.call === 'ringing') {
    const h = hitTest(p.x, p.y);
    if (!h) return;
    if (h.type === 'receiver') { toggleReceiver(); return; }
    if (h.type === 'dial' && !state.incoming) { canvas.setPointerCapture(e.pointerId); dialPress(h.i); drag = { type: 'dial' }; return; }
    if (h.type === 'button') { canvas.setPointerCapture(e.pointerId); buttonPress(h.i); drag = { type: 'button' }; }
    else if (h.type === 'knob') { canvas.setPointerCapture(e.pointerId); player.playEvent('knobLocked'); drag = { type: 'knobLock', startY: p.y, n: 0 }; }
    else if (h.type === 'slider') {
      canvas.setPointerCapture(e.pointerId); player.playEvent('sliderLocked');
      drag = { type: 'sliderLock', i: h.i, grab: p.y - yFromLevel(layout.sliders[h.i].y, state.sliderLevels[h.i]), lvl: state.sliderLevels[h.i], lastY: p.y };
    }
    return;
  }
  if (state.pick.open) {
    const h = pickHit(p.x, p.y, PICK);
    if (h === 'prev') pickMove(-1); else if (h === 'next') pickMove(1); else if (h === 'card') pickChoose(); else closePicker();
    return;
  }
  if (card.visible && !card.busy && cardHit(p.x, p.y)) {
    canvas.setPointerCapture(e.pointerId);
    card.startDrag(p.y);
    drag = { type: 'card' };
    canvas.style.cursor = 'grabbing';
    return;
  }
  if (card.mode === 'in' && inSlot(p.x, p.y, layout.card)) { cardEvents(card.clickSlot()); return; }
  if (card.mode === 'away' && inPickArea(p.x, p.y)) { openPicker(); return; }
  const hit = hitTest(p.x, p.y);
  if (!hit) return;
  canvas.setPointerCapture(e.pointerId);
  if (hit.type === 'dial') { dialPress(hit.i); drag = { type: 'dial' }; }
  else if (hit.type === 'button') { buttonPress(hit.i); drag = { type: 'button' }; }
  else if (hit.type === 'receiver') { toggleReceiver(); drag = null; return; }
  else if (hit.type === 'knob') drag = { type: 'knob', i: hit.i, startY: p.y, startLevel: scene.knobs[hit.i].knob.target };
  else if (hit.type === 'slider') {
    const s = layout.sliders[hit.i];
    drag = { type: 'slider', i: hit.i, grab: p.y - yFromLevel(s.y, state.sliderLevels[hit.i]) };
  }
}
canvas.addEventListener('pointermove', (e) => {
  if (!flags.ready) return;
  if (drag && e.pointerId !== drag.pointerId) return; // 別のポインタの動きは無視
  if (drag && drag.locked !== controlsLocked()) { endDrag(); return; } // 着信・呼び出しの始まりや終わりをまたいだドラッグは切る
  const p = logical(e);
  if (state.info.open) { infoPointerMove(p.x, p.y); return; }
  if (inCall()) { // 通話画面の間：End call の上だけ pointer
    canvas.style.cursor = endCallVisible(state.callFx, layout.callFx) && endHit(p.x, p.y, endCallRect()) ? 'pointer' : 'default';
    return;
  }
  if (!drag) {
    if (state.incoming || state.call === 'ringing') {
      if (!state.incoming && card.mode === 'in' && inSlot(p.x, p.y, layout.card)) { canvas.style.cursor = 'default'; return; } // 呼び出し中の差込口は触れない
      const h = hitTest(p.x, p.y); canvas.style.cursor = h && (h.type === 'receiver' || h.type === 'button' || (h.type === 'dial' && !state.incoming)) ? 'pointer' : h && (h.type === 'knob' || h.type === 'slider') ? 'ns-resize' : 'default'; return;
    }
    if (state.pick.open) { const ph = pickHit(p.x, p.y, PICK); canvas.style.cursor = ph ? 'pointer' : 'default'; return; }
    if (card.visible && !card.busy && cardHit(p.x, p.y)) { canvas.style.cursor = 'grab'; return; } // 見えているカードは裏の部品より優先
    if (card.mode === 'in' && inSlot(p.x, p.y, layout.card)) { canvas.style.cursor = 'pointer'; return; }
    if (card.mode === 'away' && inPickArea(p.x, p.y)) { canvas.style.cursor = 'pointer'; return; }
    const h = hitTest(p.x, p.y);
    canvas.style.cursor = h ? (h.type === 'knob' || h.type === 'slider' ? 'ns-resize' : 'pointer') : 'default';
    return;
  }
  if (drag.type === 'card') {
    card.dragTo(p.y, cardP());
    const st = card.pull(cardP());
    if (st.length) { drag = null; canvas.style.cursor = 'default'; cardEvents(st); }
    flags.dirty = true;
    syncControls();
  } else if (drag.type === 'knobLock') { // 動かさない。ふだん段が変わる量を動かすたびに鳴らす
    const n = Math.trunc((drag.startY - p.y) / DRAG_PX_PER_STEP);
    if (n !== drag.n) { drag.n = n; player.playEvent('knobLocked'); }
  } else if (drag.type === 'sliderLock') { // 段は変えない。ふだん段が変わる位置を越えるたびに鳴らし、つまみをドラッグの向きに 1px 揺らす
    const lvl = Math.round((layout.sliders[drag.i].y - (p.y - drag.grab)) / SLIDER_PX); // 端でも数える（段の範囲で丸めない）
    if (lvl !== drag.lvl) {
      drag.lvl = lvl; player.playEvent('sliderLocked');
      state.sliderShake[drag.i] = newShake(p.y < drag.lastY ? -1 : 1); flags.dirty = true;
    }
    drag.lastY = p.y;
  } else if (drag.type === 'knob') {
    setKnobTarget(drag.i, drag.startLevel + Math.trunc((drag.startY - p.y) / DRAG_PX_PER_STEP));
  } else if (drag.type === 'slider') {
    setSlider(drag.i, levelFromY(layout.sliders[drag.i].y, p.y - drag.grab));
  }
});
function endDrag() {
  if (!drag) return;
  if (drag.type === 'dial') dialRelease();
  if (drag.type === 'button') buttonRelease();
  if (drag.type === 'card') { cardEvents(card.release(cardP())); flags.dirty = true; canvas.style.cursor = 'default'; }
  drag = null;
}
// 自分のポインタが終わったときだけ畳む
const endOwn = (e) => { if (!flags.ready) return; if (drag && e.pointerId !== drag.pointerId) return; endDrag(); };
canvas.addEventListener('pointerup', endOwn);
canvas.addEventListener('pointercancel', endOwn);
canvas.addEventListener('lostpointercapture', endOwn);
window.addEventListener('blur', () => { if (flags.ready) endDrag(); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- タッチ ----------
// 部品の上に触れたときだけブラウザのスクロールを止める（部品の外ならそのままスクロールする）
function partAt(p) {
  if (state.info.open || state.pick.open) return true;
  if (inCall()) return endCallVisible(state.callFx, layout.callFx) && endHit(p.x, p.y, endCallRect());
  if (card.visible && !card.busy && cardHit(p.x, p.y)) return true;
  if (card.mode === 'in' && inSlot(p.x, p.y, layout.card)) return true;
  if (card.mode === 'away' && inPickArea(p.x, p.y)) return true;
  return !!hitTest(p.x, p.y);
}
canvas.addEventListener('touchstart', (e) => {
  if (!flags.ready || !e.cancelable || !e.touches.length) return;
  if (Array.from(e.changedTouches).some((t) => partAt(logical(t)))) e.preventDefault(); // 2本目の指が部品に触れた場合も止める
}, { passive: false });
