// 画像とフォントの読み込み、元画面（scene）と描画用の元データ（view）の組み立て、パレットの集合。
import { findMarkers, eraseMarkers, dialCells, nixieTubes, knobPlacements } from './markers.js';
import { PANEL_LAMPS } from './side_panel.js';
import { CARD_KINDS, insertSprite } from './cardpick.js';
import { CARD_W, CARD_H } from './card.js';
import { glyphsFromMarker } from './display.js';
import { W, H, imgs, view, siteMode } from './context.js';

const DIAL_NAMES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'asterisk', 'sharp'];

const loadImage = (src) => new Promise((res, rej) => {
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => rej(new Error('failed: ' + src));
  im.src = src;
});

// 全部の画像と、選択画面の字のフォントを読み込む
export async function loadAssets() {
  const jobs = [];
  const put = (target, key, src) => jobs.push(loadImage(src).then((im) => { target[key] = im; }));
  put(imgs, 'background', 'image/main/background.png'); // 画面の最奥（本体と同じ 720x512）
  put(imgs, 'enclosure', 'image/main/enclosure.png');
  put(imgs, 'mask', 'image/mask/grow.png');
  put(imgs, 'palette', 'image/palette.png');
  put(imgs, 'hook', 'image/main/hook_switch.png');
  put(imgs, 'receiver', 'image/main/receiver.png');
  put(imgs, 'waiting', 'image/text/waiting.png');
  put(imgs, 'thanks', 'image/text/thanks.png');
  put(imgs, 'remaining', 'image/text/remaining.png');
  put(imgs, 'digit', 'image/text/digit.png');
  put(imgs, 'card', 'image/telephone_card_blue.png');
  put(imgs, 'lampOn', 'image/lamp/lamp_on.png');
  put(imgs, 'lampOff', 'image/lamp/lamp_off.png');
  imgs.panel = {};
  for (const n of PANEL_LAMPS) { imgs.panel[n] = {}; put(imgs.panel[n], 'on', `image/lamp/${n}_on.png`); put(imgs.panel[n], 'off', `image/lamp/${n}_off.png`); }
  put(imgs, 'buttonPush', 'image/button/push.png');
  put(imgs, 'buttonUnpush', 'image/button/unpush.png');
  put(imgs, 'knobRed', 'image/knob/knob_red.png');
  put(imgs, 'knobWhite', 'image/knob/knob_white.png');
  for (const n of DIAL_NAMES) {
    imgs.dial[n] = {};
    put(imgs.dial[n], 'def', `image/dial/dial_default_${n}.png`);
    put(imgs.dial[n], 'push', `image/dial/dial_push_${n}.png`);
  }
  imgs.cards = [];
  CARD_KINDS.forEach((k, i) => put(imgs.cards, i, `image/card/${k.file}`));
  jobs.push(new FontFace('PixelMplus12', `url(${siteMode ? '/fonts' : 'fonts'}/PixelMplus12-Bold.ttf)`, { weight: '700' }).load().then((f) => { document.fonts.add(f); }));
  for (let i = 0; i < 10; i++) put(imgs.nixie, i, `image/nixie/nixie_${i}.png`);
  for (let i = 0; i < 4; i++) put(imgs.slide, i, `image/slide_bar/slide_bar_${i + 1}.png`);
  await Promise.all(jobs);
}

// 画像を ImageData にして返す
function readPixels(im) {
  const c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
}

// 本体の絵から印を読み取り、印を消した背景（base）と、ダイヤル・ニキシー管・ノブ・ランプ・ボタンの位置を作る
export function buildScene() {
  const off = document.createElement('canvas');
  off.width = W; off.height = H;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.imageSmoothingEnabled = false;
  octx.drawImage(imgs.enclosure, 0, 0);
  const data = octx.getImageData(0, 0, W, H);
  const markers = findMarkers(data);
  eraseMarkers(data);
  octx.putImageData(data, 0, 0);
  const tubes = nixieTubes(markers.cyan);
  return {
    markers,
    base: off,
    dial: markers.green.length ? dialCells(markers.green[0]) : [],
    tubes,
    knobPos: knobPlacements(markers),
    lamp: markers.blue.length ? { x: markers.blue[0].x, y: markers.blue[0].y } : null,
    // 右側：#880000 の穴にランプ（上から PANEL_LAMPS の順）、#888800 の穴にボタン（16px の絵を穴の中心に）
    panelLamps: markers.maroon.slice().sort((a, b) => a.y - b.y).map((r, i) => ({ key: PANEL_LAMPS[i], x: r.x, y: r.y, w: r.w, h: r.h })).filter((l) => l.key),
    buttons: markers.olive.slice().sort((a, b) => a.y - b.y).map((r, i) => ({
      key: PANEL_LAMPS[i], x: r.x + Math.floor((r.w - imgs.buttonUnpush.width) / 2), y: r.y + Math.floor((r.h - imgs.buttonUnpush.height) / 2),
    })).filter((b) => b.key),
  };
}

// 描画用の元データ：コードと選んだカードのバッファ、カードの元絵、受話器のアルファ、数字のグリフ
export function buildView() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  view.cordCanvas = c;
  view.cordImage = c.getContext('2d').createImageData(W, H);
  const cc = document.createElement('canvas');
  cc.width = W; cc.height = H;
  view.cardCanvas = cc;
  view.cardImage = cc.getContext('2d').createImageData(W, H);
  const ci = imgs.card;
  const ct = document.createElement('canvas');
  ct.width = ci.width; ct.height = ci.height;
  const cx = ct.getContext('2d', { willReadFrequently: true });
  cx.drawImage(ci, 0, 0);
  view.cardSrc = view.cardSrcBlue = cx.getImageData(0, 0, ci.width, ci.height).data;
  // 選択画面の5枚を右に90度倒して差し込み用にする（136×88 → 88×136、下の4行は透明）
  view.cardSrcs = {};
  CARD_KINDS.forEach((k, i) => {
    const im = imgs.cards[i];
    cx.clearRect(0, 0, ct.width, ct.height);
    ct.width = im.width; ct.height = im.height;
    cx.drawImage(im, 0, 0);
    view.cardSrcs[k.key] = insertSprite(cx.getImageData(0, 0, im.width, im.height).data, im.width, im.height, CARD_W, CARD_H);
  });
  const r = imgs.receiver;
  const d = readPixels(r).data;
  view.receiverAlpha = new Uint8Array(r.width * r.height);
  for (let i = 0; i < view.receiverAlpha.length; i++) view.receiverAlpha[i] = d[i * 4 + 3];
  // 数字のフォント：最下行の赤い印から字の範囲を読む
  const di = imgs.digit;
  const dg = glyphsFromMarker(readPixels(di).data, di.width, di.height);
  view.glyphs = dg.glyphs; view.bugGlyphs = dg.bugGlyphs; view.digitH = dg.h;
}

// palette.png の ImageData（buildPalette に渡す）
export const paletteImage = () => readPixels(imgs.palette);

// palette.png にある色の集合（透過色の印は除く）。window.paletteCheck が使う
export function buildPaletteSet() {
  const d = readPixels(imgs.palette).data;
  const set = new Set();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] !== 255) continue;
    if (d[i] === 255 && d[i + 1] === 0 && d[i + 2] === 255) continue; // 透過色の印
    set.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
  }
  return set;
}
