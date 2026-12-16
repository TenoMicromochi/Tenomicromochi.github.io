// スライドバー：初期位置（一番下）から 4px ずつ上に 10段（段 0〜10）。
export const SLIDER_MAX = 10;
export const SLIDER_PX = 4;

export const clampSlider = (n) => Math.max(0, Math.min(SLIDER_MAX, n));
export const yFromLevel = (initY, level) => initY - SLIDER_PX * level;
// マウスの y に一番近い段。
export const levelFromY = (initY, mouseY) => clampSlider(Math.round((initY - mouseY) / SLIDER_PX));
