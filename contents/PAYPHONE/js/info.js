// Info（使い方とライセンス）の画面から切り離したロジック。Node でも動く。
// 折り返し、CREDITS の1行の縮め方、ページ分け、網と行の進み、下の帯の置き方。描画とポインタは info_ui.js / render.js / input.js が呼ぶ。

export const INFO = {
  maxStep: 14, // 網の段（16段中）
  stepMs: 16, // 網が1段進む時間
  lineMs: 35, // 本文が1行出る時間（決め打ち）
  x: 16, y: 16, lineH: 14, right: 704, // 本文の左上と、折り返しの右端
  pageLines: 32,
  bandY: 488, closeX: 16, arrowGap: 24, hitPad: 4, triH: 9, triW: 5,
};

const CJK = /[　-鿿＀-￯]/;
// 文を「空白のかたまり・英単語・日本語の1字」に分ける
function tokens(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ') { let j = i; while (s[j] === ' ') j++; out.push(s.slice(i, j)); i = j; }
    else if (CJK.test(c)) { out.push(c); i++; }
    else { let j = i; while (j < s.length && s[j] !== ' ' && !CJK.test(s[j])) j++; out.push(s.slice(i, j)); i = j; }
  }
  return out;
}
// 1行を幅 maxW（measure(文字列) → 幅）に収まる行に分ける。英語は単語の切れ目、日本語は字の切れ目。先頭の空白は最初の行だけ残す
export function wrapLine(text, maxW, measure) {
  if (text === '') return [''];
  const lines = [];
  let cur = '';
  const push = () => { if (cur.trim() !== '') lines.push(cur.replace(/ +$/, '')); cur = ''; };
  for (const t of tokens(text)) {
    if (t[0] === ' ') { if (cur !== '' || lines.length === 0) cur += t; continue; }
    if (measure(cur + t) <= maxW) { cur += t; continue; }
    push();
    if (measure(t) <= maxW) { cur = t; continue; }
    for (const ch of t) { // 1語が幅を超えるときは字で切る
      if (measure(cur + ch) > maxW && cur !== '') push();
      cur += ch;
    }
  }
  push();
  return lines.length ? lines : [''];
}
export const wrapLines = (lines, maxW, measure) => lines.flatMap((l) => wrapLine(l, maxW, measure));
// 行を n 行ずつのページに分ける（空なら空のページ1つ）
export function paginate(lines, n = INFO.pageLines) {
  const pages = [];
  for (let i = 0; i < lines.length; i += n) pages.push(lines.slice(i, i + n));
  return pages.length ? pages : [[]];
}

// ---------- CREDITS ----------
const LICENSE_SHORT = { 'Creative Commons 0': 'CC0', 'Attribution 4.0': 'CC BY 4.0', 'Attribution 3.0': 'CC BY 3.0' };
// `path | Title by Author -- URL -- License: X` → `Title / Author / X / freesound.org/s/123456`。形が合わない行はそのまま
export function shortenCredit(line) {
  const m = /^[^|]*\|\s*(.+) by (.+?) -- (\S+) -- License: (.+?)\s*$/.exec(line);
  if (!m) return line;
  const [, title, author, url, lic] = m;
  return `${title} / ${author} / ${LICENSE_SHORT[lic] || lic} / ${url.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
}
const toLines = (txt) => txt.replace(/\r\n?/g, '\n').split('\n');
const trimEnd = (a) => { while (a.length && a[a.length - 1].trim() === '') a.pop(); return a; };
// Licenses の本文の行（折り返す前）
export function licenseLines(uiLicense, credits) {
  return [
    'Font: PixelMplus by itouhiro (M+ FONT LICENSE)', '',
    'Sounds (UI):', ...trimEnd(toLines(uiLicense)), '',
    'Sounds (call): from Freesound. Trimmed and converted to 8 kbps telephone band.',
    ...trimEnd(toLines(credits)).map(shortenCredit),
  ];
}
export const LOAD_FAIL = 'License files could not be loaded.';
// 全ページ [{name, lines}]。howTo / uiLicense / credits は文字列（読めなかったら null）。measure は文字の幅を測る関数
// 1ページ目は使い方、2ページ目はスタッフ（info/staff.txt。読めなければページごと出さない。2026-12-17 Kaname）、そのあとライセンス
export function buildPages({ howTo, staff, uiLicense, credits }, measure, maxW = INFO.right - INFO.x) {
  const pages = [{ name: 'How to use', lines: paginate(wrapLines(trimEnd(toLines(howTo ?? 'Text could not be loaded.')), maxW, measure))[0] }];
  if (staff != null) pages.push({ name: 'Staff', lines: paginate(wrapLines(trimEnd(toLines(staff)), maxW, measure))[0] });
  const lic = uiLicense == null || credits == null ? [LOAD_FAIL] : wrapLines(licenseLines(uiLicense, credits), maxW, measure);
  for (const lines of paginate(lic)) pages.push({ name: 'Licenses', lines });
  return pages;
}

// ---------- 網と行の進み ----------
export const newInfo = () => ({ open: false, page: 0, lines: 0, darkStep: 0, stepT: 0, lineT: 0, pages: [] });
export const bandVisible = (info) => info.open && info.darkStep >= INFO.maxStep;
export function openInfo(info, page = 0) {
  info.open = true; info.page = Math.max(0, Math.min(info.pages.length - 1, page));
  info.lines = 0; info.darkStep = 0; info.stepT = 0; info.lineT = 0;
}
export function closeInfo(info) { info.open = false; info.lines = 0; info.darkStep = 0; info.stepT = 0; info.lineT = 0; }
// ページを替える（本文は空に戻して1行目から）。替わったら true
export function gotoPage(info, p) {
  if (p < 0 || p >= info.pages.length || p === info.page) return false;
  info.page = p; info.lines = 0; info.lineT = 0;
  return true;
}
// 網と行を即座に出しきる
export function finishInfo(info) {
  if (!info.open) return;
  const n = info.pages[info.page].lines.length;
  info.darkStep = INFO.maxStep; info.lines = n; info.lineT = Math.max(info.lineT, n * INFO.lineMs);
}
// dtMs 進める。見た目が変わったら true
export function stepInfo(info, dtMs) {
  if (!info.open) return false;
  const before = `${info.darkStep}|${info.lines}`;
  if (info.darkStep < INFO.maxStep) {
    info.stepT += dtMs;
    while (info.stepT >= INFO.stepMs && info.darkStep < INFO.maxStep) { info.stepT -= INFO.stepMs; info.darkStep++; }
    if (info.darkStep >= INFO.maxStep) info.lineT = info.stepT; // 着いたときの余りから行を数え始める
    else return `${info.darkStep}|${info.lines}` !== before;
  } else info.lineT += dtMs;
  const total = info.pages[info.page].lines.length;
  info.lines = Math.min(total, Math.floor(info.lineT / INFO.lineMs) + 1);
  return `${info.darkStep}|${info.lines}` !== before;
}

// ---------- 下の帯 ----------
export const bandLabel = (info) => `${info.page + 1}/${info.pages.length} ${info.pages[info.page].name}`;
const pad = (r, p = INFO.hitPad) => ({ x: r.x - p, y: r.y - p, w: r.w + p * 2, h: r.h + p * 2 });
export const inRect = (px, py, r) => px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
// 帯の部品の矩形。labelW・closeW・arrowW は文字の幅。arrowW は ◀ ▶ の幅（三角なら triW）
export function bandLayout(info, W, labelW, closeW, arrowW, textH = 12) {
  const lx = Math.floor((W - labelW) / 2), y = INFO.bandY;
  const ay = y + Math.floor((textH - INFO.triH) / 2);
  const out = {
    label: { x: lx, y, w: labelW, h: textH },
    close: { x: INFO.closeX, y, w: closeW, h: textH },
    prev: null, next: null,
  };
  if (info.page > 0) out.prev = { x: lx - INFO.arrowGap - arrowW, y: ay, w: arrowW, h: INFO.triH };
  if (info.page < info.pages.length - 1) out.next = { x: lx + labelW + INFO.arrowGap, y: ay, w: arrowW, h: INFO.triH };
  return out;
}
// (px, py) にあるもの：'prev' | 'next' | 'close' | null。当たりは各矩形の周り 4px
export function bandHit(px, py, b) {
  for (const k of ['prev', 'next', 'close']) if (b[k] && inRect(px, py, pad(b[k]))) return k;
  return null;
}
// 塗りつぶしの三角（高さ 9・幅 5）の画素。dir -1 = ◀、1 = ▶
export function triPixels(dir) {
  const out = [];
  for (let r = 0; r < INFO.triH; r++) {
    const w = INFO.triW - Math.abs(r - (INFO.triH >> 1));
    for (let i = 0; i < w; i++) out.push({ x: dir < 0 ? INFO.triW - w + i : i, y: r });
  }
  return out;
}
