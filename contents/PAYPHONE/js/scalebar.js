// サイト版の倍率のボタン（1x 2x 3x FULL SCREEN）。倍率は layout.scale に入れて applyScale を呼ぶだけ（保存はしない）。
// 全画面の間の倍率（画面に入る最大の整数倍）は render.js の currentScale が決める。
import { layout, stage } from './context.js';
import { applyScale } from './render.js';

const STEPS = ['1x', '2x', '3x'];

export function initScaleBar() {
  const bar = document.getElementById('scale-bar');
  if (!bar) return;
  const buttons = new Map();
  const sync = () => { for (const [s, b] of buttons) b.setAttribute('aria-pressed', String(layout.scale === s)); };
  for (const s of STEPS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn secondary';
    b.textContent = s;
    b.addEventListener('click', () => { layout.scale = layout.scale === s ? 'Auto' : s; applyScale(); sync(); });
    buttons.set(s, b);
    bar.append(b);
  }
  if (document.fullscreenEnabled) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn secondary';
    b.textContent = 'FULL SCREEN';
    b.addEventListener('click', () => { stage.requestFullscreen().catch(() => {}); });
    bar.append(b);
  }
  document.addEventListener('fullscreenchange', () => { applyScale(); });
  sync();
}
