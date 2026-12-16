// 表示窓の文字のロジック（画面から切り離す）。
// digit.png の並び：左から 0〜9、#、*。いちばん下の行に #FF0000 で各字の範囲の印がある。
export const GLYPH_CHARS = '0123456789#*';

// 番号の末尾に1字足す。max を超えたら古い字（左）から捨てる。
export function appendDigit(number, ch, max) {
  const s = number + ch;
  return s.length > max ? s.slice(s.length - max) : s;
}

// 各字の切り出しと、画面の x を決める。glyphs は GLYPH_CHARS の順の [x, w] の並び。
export function layoutGlyphs(number, glyphs, startX, spacing) {
  const out = [];
  let dx = startX;
  for (const ch of number) {
    const g = glyphs[GLYPH_CHARS.indexOf(ch)];
    if (!g) continue;
    out.push({ ch, sx: g[0], sw: g[1], dx });
    dx += g[1] + spacing;
  }
  return out;
}

// 最下行の #FF0000 の続きを左から読み、字ごとの [x, w] を返す。字の高さは印の行を除いた H − 1。
// 印の数が GLYPH_CHARS の字数より少ないときは Error を投げる。
export function glyphsFromMarker(rgba, W, H) {
  const y = H - 1, glyphs = [];
  let start = -1;
  for (let x = 0; x <= W; x++) {
    const i = (y * W + x) * 4;
    const red = x < W && rgba[i] === 255 && rgba[i + 1] === 0 && rgba[i + 2] === 0 && rgba[i + 3] === 255;
    if (red && start < 0) start = x;
    if (!red && start >= 0) { glyphs.push([start, x - start]); start = -1; }
  }
  // 先頭の12個が 0〜9・#・*。そのあとに続く印はバグ文字（bugGlyphs）。
  if (glyphs.length < GLYPH_CHARS.length) throw new Error(`digit.png: ${glyphs.length} glyph markers, expected at least ${GLYPH_CHARS.length}`);
  return { glyphs: glyphs.slice(0, GLYPH_CHARS.length), bugGlyphs: glyphs.slice(GLYPH_CHARS.length), h: H - 1 };
}

// 番号として覚えておく字数の上限（表示の上限 maxDigits とは別。これを超えたら古い字から捨てる）
export const NUMBER_KEEP = 64;
// ダイヤルで入る番号の上限（* と # も1桁）。超える押下は番号を増やさず overflow を返す
export const MAX_NUMBER_DIGITS = 30;
export function pushDialDigit(number, ch, max = MAX_NUMBER_DIGITS) {
  if (number.length >= max) return { number, overflow: true };
  return { number: number + ch, overflow: false };
}

// バグ表示：番号が max 字を超えたら、表示窓の max 字をすべてバグ文字にする。
// 桁 p のバグ文字は、その桁の字・1つ前の字・桁の位置・番号の全長を混ぜた整数ハッシュで選ぶ。
// 入れた番号だけで決まる（同じ番号なら同じ並び）。1字足すと全長と並ぶ字が変わり、並び全体が決め直される。
export function bugHash(c, prev, p, len) {
  let h = (c * 31 + prev * 7 + p * 17 + len * 13 + 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
export function bugIndices(number, max, count) {
  if (number.length <= max || count <= 0) return null;
  const tail = number.slice(-max), out = [];
  const idx = (ch) => Math.max(0, GLYPH_CHARS.indexOf(ch));
  for (let p = 0; p < tail.length; p++) {
    const prev = p > 0 ? idx(tail[p - 1]) : idx(number[number.length - max - 1]);
    out.push(bugHash(idx(tail[p]), prev, p, number.length) % count);
  }
  return out;
}

// バグ表示の字の並び：[{sx, sw, dx}]
export function layoutBug(indices, bugGlyphs, startX, spacing) {
  const out = [];
  let dx = startX;
  for (const i of indices) {
    const g = bugGlyphs[i];
    out.push({ sx: g[0], sw: g[1], dx });
    dx += g[1] + spacing;
  }
  return out;
}
