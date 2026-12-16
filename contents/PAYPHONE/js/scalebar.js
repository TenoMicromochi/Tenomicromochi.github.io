// サイト版の倍率のボタン（1x 2x 3x FULL SCREEN）。倍率は layout.scale に入れて applyScale を呼ぶだけ（保存はしない）。
// 全画面の間の倍率（画面に入る最大の整数倍）は render.js の currentScale が決める。
// 絵は SODENMIR の /images/buttons/ のボタン画像。選んでいる倍率は _on、ほかは _off（2026-12-17 Kaname。GALLERY と同じ）
import { layout, stage } from './context.js';
import { applyScale } from './render.js';

const STEPS = [
  { scale: '1x', asset: 'button_original_x1', label: '1x' },
  { scale: '2x', asset: 'button_x2', label: '2x' },
  { scale: '3x', asset: 'button_x3', label: '3x' },
];
const src = (asset, on) => `/images/buttons/${asset}_${on ? 'on' : 'off'}.png`;

function imageButton(asset, label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'scale-btn';
  b.setAttribute('aria-label', label);
  const img = document.createElement('img');
  img.src = src(asset, false);
  img.alt = '';
  b.append(img);
  return { b, img };
}

export function initScaleBar() {
  const bar = document.getElementById('scale-bar');
  if (!bar) return;
  const buttons = [];
  const sync = () => {
    for (const { s, b, img } of buttons) {
      const on = layout.scale === s.scale;
      b.setAttribute('aria-pressed', String(on));
      img.src = src(s.asset, on);
    }
  };
  for (const s of STEPS) {
    const { b, img } = imageButton(s.asset, s.label);
    b.addEventListener('click', () => { layout.scale = layout.scale === s.scale ? 'Auto' : s.scale; applyScale(); sync(); });
    buttons.push({ s, b, img });
    bar.append(b);
  }
  if (document.fullscreenEnabled) {
    const { b, img } = imageButton('button_fullscreen', 'Full screen');
    // 押せるボタンなので、指やカーソルが乗っている間だけ _on にする
    b.addEventListener('pointerenter', () => { img.src = src('button_fullscreen', true); });
    b.addEventListener('pointerleave', () => { img.src = src('button_fullscreen', false); });
    b.addEventListener('click', () => { stage.requestFullscreen().catch(() => {}); });
    bar.append(b);
  }
  document.addEventListener('fullscreenchange', () => { applyScale(); });
  sync();
}
