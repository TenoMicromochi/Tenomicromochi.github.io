// カード選択画面の UI：文字の2値化、描画、開く・閉じる・左右・選ぶ、キー操作。純ロジックは cardpick.js。
import { CARD_KINDS, pickLabel, PICK_DIM, pickLayout, stepIndex, arrowPixels } from './cardpick.js';
import { W, H, vctx, layout, imgs, state, view, card, flags, say, syncControls, player, inCallNow } from './context.js';

export const PICK = pickLayout(W, H);
const pickText = new Map(); // 名前ごとの文字の絵（白、透明か不透明かの2値）

// ブラウザは 12px でも字の縁をぼかすので、10倍の大きさで描き、1マスの中ほどが塗られていれば白にする（ドットどおりの2値）
export function pickTextCanvas(name) {
  if (pickText.has(name)) return pickText.get(name);
  const shown = name.replace(/\u25FC\uFE0F?/g, '\u25A0'); // ◼️ は絵文字の字体で灰色になるので、フォントの ■ で描く
  const S = 10, font = `700 ${12 * S}px PixelMplus12`;
  const big = document.createElement('canvas');
  const bm = big.getContext('2d');
  bm.font = font;
  const w = Math.max(1, Math.round(bm.measureText(shown).width / S));
  big.width = w * S; big.height = 12 * S;
  bm.font = font; bm.textBaseline = 'top'; bm.fillStyle = '#ffffff';
  bm.fillText(shown, 0, 0);
  const src = bm.getImageData(0, 0, big.width, big.height).data;
  const c = document.createElement('canvas');
  c.width = w; c.height = 12;
  const m = c.getContext('2d');
  const out = m.createImageData(w, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < w; x++) {
    let on = 0;
    for (let yy = 2; yy < S - 2; yy++) for (let xx = 2; xx < S - 2; xx++) on += src[((y * S + yy) * big.width + x * S + xx) * 4 + 3] > 127 ? 1 : 0;
    if (on * 2 > (S - 4) * (S - 4)) { const o = (y * w + x) * 4; out.data[o] = out.data[o + 1] = out.data[o + 2] = out.data[o + 3] = 255; }
  }
  m.putImageData(out, 0, 0);
  pickText.set(name, c);
  return c;
}

// 画面の上に、暗幕・今のカード・名前・左右の矢印を重ねる
export function drawPicker() {
  const k = state.pick.index;
  vctx.fillStyle = `rgba(0,0,0,${PICK_DIM})`;
  vctx.fillRect(0, 0, W, H);
  vctx.drawImage(imgs.cards[k], PICK.card.x, PICK.card.y);
  const t = pickTextCanvas(pickLabel(k));
  vctx.drawImage(t, Math.floor((W - t.width) / 2), PICK.textY);
  vctx.fillStyle = '#ffffff';
  for (const [dir, r] of [[-1, PICK.prev], [1, PICK.next]]) for (const p of arrowPixels(dir)) vctx.fillRect(r.x + p.x, r.y + p.y, 1, 1);
}

export function openPicker() {
  if (card.mode !== 'away' || state.incoming || state.info.open || inCallNow()) return; // Info が開いている間・着信や通話の間は開かない
  state.pick.open = true; flags.dirty = true;
  say(`Choose a card: ${CARD_KINDS[state.pick.index].key}`);
  syncControls();
}
export function closePicker(msg = 'Card: closed') { state.pick.open = false; flags.dirty = true; say(msg); syncControls(); }
export function pickMove(dir) {
  state.pick.index = stepIndex(state.pick.index, dir); flags.dirty = true;
  player.playEvent('dialDown'); // 右の4つのボタンの音（buttonDown）とは分ける
  say(`Choose a card: ${CARD_KINDS[state.pick.index].key}`);
}
export function pickChoose() {
  const k = CARD_KINDS[state.pick.index];
  state.cardKind = k.key;
  view.cardSrc = view.cardSrcs[k.key];
  state.pick.open = false;
  card.take(layout.card);
  flags.dirty = true;
  say(`Card: ${k.key} taken. Drag it into the slot`);
  syncControls();
}

// 選択画面が開いているときのキー操作
window.addEventListener('keydown', (e) => {
  if (!flags.ready || !state.pick.open) return;
  if (e.key === 'ArrowLeft') pickMove(-1);
  else if (e.key === 'ArrowRight') pickMove(1);
  else if (e.key === 'Enter') pickChoose();
  else if (e.key === 'Escape') closePicker();
  else return;
  e.preventDefault();
});
