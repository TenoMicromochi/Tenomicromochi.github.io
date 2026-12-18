// Info（使い方とライセンス）の画面：読み込み・開閉・ページ送り・網と文字の描画。純ロジックは info.js。
import { INFO, buildPages, openInfo, closeInfo, finishInfo, stepInfo, gotoPage, bandVisible, bandLabel, bandLayout, bandHit, triPixels } from './info.js';
import { threshold } from './call_screen.js';
import { W, H, vctx, layout, state, flags, say, player, syncControls, inCallNow } from './context.js';
import { pickTextCanvas } from './picker.js';

const S = 10;
let mctx = null;
// 文字の幅（pickTextCanvas と同じ測り方）
const measure = (s) => {
  if (!mctx) { mctx = document.createElement('canvas').getContext('2d'); mctx.font = `700 ${12 * S}px PixelMplus12`; }
  return Math.max(1, Math.round(mctx.measureText(s).width / S));
};

// 起動時：使い方とライセンスの文を読み、ページに分ける
export async function loadInfo() {
  const get = (u) => fetch(u).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  const [howTo, staff, uiLicense, credits] = await Promise.all([get('info/how_to_use.txt'), get('info/staff.txt'), get('sound/ui/License.txt'), get('sound/voice/CREDITS.txt')]);
  state.info.pages = buildPages({ howTo, staff, uiLicense, credits }, measure);
  // ◀ がフォントに無ければ（存在しない字と同じ絵になるので）、三角をコードで描く
  ARROWS.glyph = pickTextCanvas('\u25C0').toDataURL() !== pickTextCanvas('\uE000').toDataURL();
}

// 画面を描き直す印：光とパレットへの寄せだけ足し直せるときは軽い方で
function redraw() {
  if (state.parts && layout.glow.enabled) flags.flickerDirty = true; else flags.dirty = true;
}

export function openInfoPage(page = 0) {
  if (!state.info.pages.length) return;
  if (state.pick.open || state.incoming || inCallNow()) return; // カード一覧が開いている間・着信や通話の間は開かない
  openInfo(state.info, page);
  say('Info: open');
  redraw(); syncControls();
}
export function closeInfoPage() {
  if (!state.info.open) return;
  closeInfo(state.info);
  canvasCursor('default');
  say('Info: closed');
  redraw(); syncControls();
}
export function finishInfoNow() { finishInfo(state.info); redraw(); }
export function infoGoto(p) {
  if (!gotoPage(state.info, p)) return false;
  say(`Info: ${bandLabel(state.info)}`);
  redraw();
  return true;
}
export const infoMove = (d) => infoGoto(state.info.page + d);
export function tickInfo(dtMs) { if (stepInfo(state.info, dtMs)) redraw(); }
function canvasCursor(c) { document.getElementById('screen').style.cursor = c; }

// ---------- 帯の置き方と当たり判定 ----------
// ◀ ▶ がフォントにあれば文字で、無ければ高さ 9px の三角をコードで描く
const ARROWS = { glyph: false };
const arrowW = () => (ARROWS.glyph ? pickTextCanvas('◀').width : INFO.triW);
export function bandRects() {
  const info = state.info;
  return bandLayout(info, W, pickTextCanvas(bandLabel(info)).width, pickTextCanvas('CLOSE').width, arrowW());
}
// 押した：どれかを実行して true（網の下の電話は何も受けない）
export function infoPointerDown(px, py) {
  if (!bandVisible(state.info)) return true;
  const h = bandHit(px, py, bandRects());
  if (h === 'close') closeInfoPage(); else if (h === 'prev') infoMove(-1); else if (h === 'next') infoMove(1);
  if (h) player.playEvent('buttonDown');
  return true;
}
export function infoPointerMove(px, py) {
  canvasCursor(bandVisible(state.info) && bandHit(px, py, bandRects()) ? 'pointer' : 'default');
}
window.addEventListener('keydown', (e) => {
  if (!flags.ready || !state.info.open || !bandVisible(state.info)) return; // 暗転中は効かない（クリックと同じ）
  let acted;
  if (e.key === 'ArrowLeft') acted = infoMove(-1);
  else if (e.key === 'ArrowRight') acted = infoMove(1);
  else if (e.key === 'Escape') { closeInfoPage(); acted = true; }
  else return;
  if (acted) player.playEvent('buttonDown'); // 先頭・末尾で動かないときは鳴らさない（クリックでは矢印が出ないのと揃える）
  e.preventDefault();
});

// ---------- 描画 ----------
// 暗転：最終画面 fin（RGBA）の、網で選ばれた画素を黒にする
export function applyInfoDark(fin) {
  const k = state.info.darkStep;
  if (k <= 0) return;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (threshold(x, y) < k / 16) { const o = (y * W + x) * 4; fin[o] = 0; fin[o + 1] = 0; fin[o + 2] = 0; fin[o + 3] = 255; }
  }
}
const drawText = (s, x, y) => { if (s !== '') vctx.drawImage(pickTextCanvas(s), x, y); };
// 本文と下の帯（vctx に白で重ねる）
export function drawInfoText() {
  const info = state.info, page = info.pages[info.page];
  for (let i = 0; i < info.lines && i < page.lines.length; i++) drawText(page.lines[i], INFO.x, INFO.y + i * INFO.lineH);
  if (!bandVisible(info)) return;
  const b = bandRects();
  drawText(bandLabel(info), b.label.x, b.label.y);
  drawText('CLOSE', b.close.x, b.close.y);
  vctx.fillStyle = '#ffffff';
  for (const [dir, r] of [[-1, b.prev], [1, b.next]]) {
    if (!r) continue;
    if (ARROWS.glyph) drawText(dir < 0 ? '◀' : '▶', r.x, b.label.y);
    else for (const p of triPixels(dir)) vctx.fillRect(r.x + p.x, r.y + p.y, 1, 1);
  }
}
