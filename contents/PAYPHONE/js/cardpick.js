// テレホンカードの選択画面。画面から切り離したロジック（Node でも動く）。
export const CARD_KINDS = [
// 並びはファイル名の番号の順（2026-12-16 Kaname）。key はシードに混ぜるので、名前やファイル名を変えても変えない
  { key: 'normal', file: 'telephone_card_1_normal.png', name: '普通のテレホンカード' },
  { key: 'weird', file: 'telephone_card_2_weird.png', name: '普通のテレホンカード' },
  { key: 'danchi', file: 'telephone_card_3_danchi.png', name: '希望が丘団地記念' },
  { key: 'tunnel_A', file: 'telephone_card_4_tunnel_A.png', name: '■◼️建設30周年記念' },
  { key: 'observatory', file: 'telephone_card_5_observatory.png', name: '展望台' },
  { key: 'tunnel_B', file: 'telephone_card_6_tunnel_B.png', name: '◼️◼️◼️隧道' },
  { key: 'hell', file: 'telephone_card_7_hell.png', name: '■■■' },
];

// 選択画面の名前の行：「名前 1/7」
export const pickLabel = (i, n = CARD_KINDS.length) => `${CARD_KINDS[i].name} ${i + 1}/${n}`;

// カードの挿入部分（左上基準 x268 y204 〜 x367 y295、端を含む）
export const PICK_AREA = { x0: 268, y0: 204, x1: 367, y1: 295 };
export const inPickArea = (x, y) => x >= PICK_AREA.x0 && x <= PICK_AREA.x1 && y >= PICK_AREA.y0 && y <= PICK_AREA.y1;

export const PICK_DIM = 0.8; // 背景の黒の不透明度
const CARD_IW = 136, CARD_IH = 88, GAP = 16, TEXT_H = 12, ARROW_W = 8, ARROW_H = 15, ARROW_GAP = 24, PAD = 6;

// 画面 W×H の中央に置く：カードの絵、その下に名前、名前の行の左右に三角
export function pickLayout(W, H) {
  const top = Math.floor((H - (CARD_IH + GAP + TEXT_H)) / 2);
  const card = { x: Math.floor((W - CARD_IW) / 2), y: top, w: CARD_IW, h: CARD_IH };
  const textY = top + CARD_IH + GAP;
  const ay = textY + Math.floor(TEXT_H / 2) - Math.floor(ARROW_H / 2);
  return {
    card,
    textY,
    prev: { x: card.x - ARROW_GAP - ARROW_W, y: ay, w: ARROW_W, h: ARROW_H },
    next: { x: card.x + CARD_IW + ARROW_GAP, y: ay, w: ARROW_W, h: ARROW_H },
  };
}

const inRect = (x, y, r, pad = 0) => x >= r.x - pad && x < r.x + r.w + pad && y >= r.y - pad && y < r.y + r.h + pad;
// 戻り値：'prev' | 'next' | 'card' | null（外：閉じる）
export function pickHit(x, y, L) {
  if (inRect(x, y, L.prev, PAD)) return 'prev';
  if (inRect(x, y, L.next, PAD)) return 'next';
  if (inRect(x, y, L.card)) return 'card';
  return null;
}

export const stepIndex = (i, dir, n = CARD_KINDS.length) => ((i + dir) % n + n) % n;

// 三角の画素：dir -1 は左向き（◁）、+1 は右向き（▷）。塗りつぶしの {x,y} の一覧（L の矩形内の相対座標）
export function arrowPixels(dir) {
  const out = [];
  const mid = Math.floor(ARROW_H / 2);
  for (let y = 0; y < ARROW_H; y++) {
    const len = ARROW_W - Math.ceil(Math.abs(y - mid) * ARROW_W / (mid + 1));
    for (let i = 0; i < len; i++) out.push({ x: dir < 0 ? ARROW_W - 1 - i : i, y });
  }
  return out;
}

// 選択画面の絵（横長 w×h の RGBA）を右に90度倒し、差し込み用の outW×outH に入れる。
// 倒すと h×w になる。足りない行は下（手前の端）を透明で埋め、はみ出す分は捨てる
export function insertSprite(rgba, w, h, outW, outH) {
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let ny = 0; ny < Math.min(w, outH); ny++) {
    for (let nx = 0; nx < Math.min(h, outW); nx++) {
      const si = ((h - 1 - nx) * w + ny) * 4; // 右回り：新しい (nx, ny) は元の (ny, h-1-nx)
      const o = (ny * outW + nx) * 4;
      out[o] = rgba[si]; out[o + 1] = rgba[si + 1]; out[o + 2] = rgba[si + 2]; out[o + 3] = rgba[si + 3];
    }
  }
  return out;
}
