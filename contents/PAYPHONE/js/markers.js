// 色の印の読み取りと部品の置き方。画面から切り離したロジック（Node でも動く）。
export const MARKER_COLORS = {
  red: [255, 0, 0],
  yellow: [255, 255, 0],
  green: [0, 255, 0],
  cyan: [0, 255, 255],
  blue: [0, 0, 255],
  olive: [0x88, 0x88, 0], // 右側のボタンの穴
  maroon: [0x88, 0, 0], // 右側のランプの穴
};

export const DIAL_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'asterisk', '0', 'sharp'];
export const DIAL_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

// imageData: {data, width, height}（RGBA）。完全一致の色の4近傍のつながりを塊にする。
export function findMarkers(imageData) {
  const { data, width, height } = imageData;
  const result = {};
  for (const [name, [r, g, b]] of Object.entries(MARKER_COLORS)) {
    const seen = new Uint8Array(width * height);
    const rects = [];
    const hit = (i) => data[i * 4] === r && data[i * 4 + 1] === g && data[i * 4 + 2] === b && data[i * 4 + 3] === 255;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const s = y * width + x;
        if (seen[s] || !hit(s)) continue;
        let x0 = x, y0 = y, x1 = x, y1 = y;
        const stack = [s];
        seen[s] = 1;
        while (stack.length) {
          const p = stack.pop();
          const px = p % width, py = (p - px) / width;
          if (px < x0) x0 = px;
          if (px > x1) x1 = px;
          if (py < y0) y0 = py;
          if (py > y1) y1 = py;
          if (px > 0 && !seen[p - 1] && hit(p - 1)) { seen[p - 1] = 1; stack.push(p - 1); }
          if (px < width - 1 && !seen[p + 1] && hit(p + 1)) { seen[p + 1] = 1; stack.push(p + 1); }
          if (py > 0 && !seen[p - width] && hit(p - width)) { seen[p - width] = 1; stack.push(p - width); }
          if (py < height - 1 && !seen[p + width] && hit(p + width)) { seen[p + width] = 1; stack.push(p + width); }
        }
        rects.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
      }
    }
    rects.sort((a, b) => a.y - b.y || a.x - b.x);
    result[name] = rects;
  }
  return result;
}

// 印の画素をすべてアルファ 0 にする（imageData を直接書き換える）。
export function eraseMarkers(imageData) {
  const { data } = imageData;
  const cols = Object.values(MARKER_COLORS);
  for (let i = 0; i < data.length; i += 4) {
    for (const [r, g, b] of cols) {
      if (data[i] === r && data[i + 1] === g && data[i + 2] === b) { data[i + 3] = 0; break; }
    }
  }
}

// green の塊を 32x32 で割り、'1 2 3 / 4 5 6 / 7 8 9 / * 0 #' の順に。
export function dialCells(rect) {
  const cells = [];
  const cols = Math.floor(rect.w / 32), rows = Math.floor(rect.h / 32);
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (k >= DIAL_KEYS.length) break;
      cells.push({ key: DIAL_KEYS[k], label: DIAL_LABELS[k], x: rect.x + c * 32, y: rect.y + r * 32 });
      k++;
    }
  }
  return cells;
}

// cyan の塊（y→x 順）から、管の左上座標を上の行の左の組から順に。
export function nixieTubes(rects) {
  const tubes = [];
  for (const r of rects) {
    const n = Math.floor(r.w / 20);
    const left = r.x + Math.floor((r.w - n * 20) / 2);
    for (let i = 0; i < n; i++) tubes.push({ x: left + i * 20, y: r.y });
  }
  return tubes;
}

// red と yellow を合わせて y→x 順に並べ、ノブの置き場所にする。
export function knobPlacements(markers) {
  const all = [
    ...markers.red.map((r) => ({ x: r.x, y: r.y, color: 'red' })),
    ...markers.yellow.map((r) => ({ x: r.x, y: r.y, color: 'white' })),
  ];
  all.sort((a, b) => a.y - b.y || a.x - b.x);
  return all;
}
