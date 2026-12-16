// キャンバスのポインタ操作と当たり判定。押した場所に応じて actions.js / picker.js を呼び、ドラッグ中の状態を持つ。
import { DRAG_PX_PER_STEP } from './knob.js';
import { levelFromY, yFromLevel } from './slider.js';
import { cardSourceAt, inSlot, CARD_W } from './card.js';
import { inPickArea, pickHit } from './cardpick.js';
import { W, canvas, layout, scene, player, imgs, state, view, card, receiver, flags, syncControls, cardP } from './context.js';
import { endCallRect } from './render.js';
import { inCall, endCallPress } from './actions.js';
import { endCallVisible, endHit } from './call_screen.js';
import { infoPointerDown, infoPointerMove } from './info_ui.js';
import { PICK, openPicker, closePicker, pickMove, pickChoose } from './picker.js';
import { dialPress, dialRelease, buttonPress, buttonRelease, setSlider, setLamp, setKnobTarget, toggleReceiver, cardEvents } from './actions.js';

// ---------- 当たり判定 ----------
const rectHit = (px, py, x, y, w, h) => px >= x && px < x + w && py >= y && py < y + h;
const LAMP_PAD = 3;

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
  if (scene.lamp && rectHit(px, py, scene.lamp.x - LAMP_PAD, scene.lamp.y - LAMP_PAD, 6 + LAMP_PAD * 2, 7 + LAMP_PAD * 2)) return { type: 'lamp' };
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
  player.resume();
  const p = logical(e);
  if (state.info.open) { infoPointerDown(p.x, p.y); return; } // Info が開いている間は ◀ ▶ CLOSE だけ
  // 通話画面の間は End call 以外の操作を受け付けない
  if (inCall()) {
    if (endCallVisible(state.callFx, layout.callFx) && endHit(p.x, p.y, endCallRect())) endCallPress();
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
  } else if (hit.type === 'lamp') { setLamp(!state.lamp); drag = { type: 'lamp' }; }
});
canvas.addEventListener('pointermove', (e) => {
  const p = logical(e);
  if (state.info.open) { infoPointerMove(p.x, p.y); return; }
  if (inCall()) { // 通話画面の間：End call の上だけ pointer
    canvas.style.cursor = endCallVisible(state.callFx, layout.callFx) && endHit(p.x, p.y, endCallRect()) ? 'pointer' : 'default';
    return;
  }
  if (!drag) {
    if (state.pick.open) { const ph = pickHit(p.x, p.y, PICK); canvas.style.cursor = ph ? 'pointer' : 'default'; return; }
    if (card.mode === 'away' && inPickArea(p.x, p.y)) { canvas.style.cursor = 'pointer'; return; }
    const h = hitTest(p.x, p.y);
    canvas.style.cursor = h ? (h.type === 'knob' || h.type === 'slider' ? 'ns-resize' : 'pointer') : 'default';
    return;
  }
  if (drag.type === 'card') {
    card.dragTo(p.y, cardP());
    const st = card.pull(cardP());
    if (st.length) { drag = null; cardEvents(st); }
    flags.dirty = true;
    syncControls();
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
  if (drag.type === 'card') { cardEvents(card.release(cardP())); flags.dirty = true; }
  drag = null;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
