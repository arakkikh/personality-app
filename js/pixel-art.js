// ドット絵の描画（characters.js のデータを canvas に描く）
// canvas は 32×33 マス（ゆれる分の1マスを上に足している）で描き、CSS で拡大する。
// 拡大時にぼやけないよう、CSS で image-rendering: pixelated を指定すること。

import { TYPE_CHARACTERS, GUARDIANS } from './characters.js';

const SIZE = 32;
const timers = new WeakMap();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function paint(ctx, pixels, palette, offsetY, clear = true) {
  if (clear) ctx.clearRect(0, 0, SIZE, SIZE + 1);
  for (let y = 0; y < SIZE; y++) {
    const row = pixels[y];
    for (let x = 0; x < SIZE; x++) {
      const key = row[x];
      if (key === '.') continue;
      ctx.fillStyle = palette[key];
      ctx.fillRect(x, y + offsetY, 1, 1);
    }
  }
}

/**
 * キャラを描く。animate が true なら、2コマで上下にゆれる（待機モーション）。
 * @param {HTMLCanvasElement} canvas
 * @param {{ pixels: string[], palette: Object }} sprite
 * @param {{ animate?: boolean, interval?: number }} options
 */
export function drawSprite(canvas, { pixels, palette }, { animate = true, interval = 520 } = {}) {
  canvas.width = SIZE;
  canvas.height = SIZE + 1;
  const ctx = canvas.getContext('2d');
  clearInterval(timers.get(canvas));

  let frame = 0;
  paint(ctx, pixels, palette, 1);
  if (!animate || reduceMotion.matches) return;

  timers.set(canvas, setInterval(() => {
    if (!canvas.isConnected) { clearInterval(timers.get(canvas)); return; }
    frame ^= 1;
    paint(ctx, pixels, palette, frame ? 0 : 1); // 1マス上 ↔ 元の位置
  }, interval));
}

/** canvas 要素を作ってキャラを描く（class="pixel" を付ける） */
export function createSprite(sprite, options) {
  const canvas = document.createElement('canvas');
  canvas.className = 'pixel';
  canvas.setAttribute('role', 'img');
  drawSprite(canvas, sprite, options);
  return canvas;
}

// ===== キャラの指定方法 =====
// 'type:INTJ'（16タイプ）／ 'guardian:E:high'（Big Five の守護キャラ。high か low）

export function resolveSprite(ref) {
  const [kind, key, pose] = ref.split(':');
  if (kind === 'type') return TYPE_CHARACTERS[key] ?? null;
  const g = GUARDIANS[key];
  return g ? { palette: g.palette, pixels: g[pose === 'low' ? 'low' : 'high'].pixels } : null;
}

/** HTML 内の <canvas data-sprite="..."> に、まとめてキャラを描く */
export function hydrateSprites(root) {
  for (const canvas of root.querySelectorAll('canvas[data-sprite]')) {
    const sprite = resolveSprite(canvas.dataset.sprite);
    if (!sprite) continue;
    canvas.classList.add('pixel');
    if (canvas.dataset.locked !== undefined) {
      // 未発見のキャラ：黒いシルエットだけを描く
      const shadow = getComputedStyle(canvas).getPropertyValue('--sprite-locked').trim() || '#000';
      drawReveal(canvas, sprite, 0, shadow);
    } else {
      drawSprite(canvas, sprite, { animate: canvas.dataset.still === undefined });
    }
  }
}

/**
 * シルエットから浮かび上がる表示。progress（0〜1）が大きいほど本来の色に近づく。
 * @param {string} shadow シルエットの色
 */
export function drawReveal(canvas, { pixels, palette }, progress, shadow) {
  canvas.width = SIZE;
  canvas.height = SIZE + 1;
  const ctx = canvas.getContext('2d');
  clearInterval(timers.get(canvas));
  ctx.clearRect(0, 0, SIZE, SIZE + 1);
  paint(ctx, pixels, Object.fromEntries(Object.keys(palette).map((k) => [k, shadow])), 1);
  ctx.globalAlpha = Math.max(0, Math.min(1, progress)) ** 1.6; // 最初はゆっくり、後半で一気に見えてくる
  paint(ctx, pixels, palette, 1, false); // シルエットの上に重ねる
  ctx.globalAlpha = 1;
}

/** 結果画像用：別の canvas の (x, y) に、scale 倍でくっきり描く */
export function paintSpriteAt(ctx, { pixels, palette }, x, y, scale) {
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const key = pixels[py][px];
      if (key === '.') continue;
      ctx.fillStyle = palette[key];
      ctx.fillRect(x + px * scale, y + py * scale, scale, scale);
    }
  }
}
