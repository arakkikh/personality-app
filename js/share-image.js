// 結果を SNS 向けの画像（1080×1350）として描き、保存・共有する
// html2canvas などは使わず、Canvas に直接描く（iPhone の Safari でも崩れないようにするため）
import { TYPE_CHARACTERS, GUARDIANS, GROUPS, groupOf } from './characters.js';
import { paintSpriteAt } from './pixel-art.js';
import { mainFactor, guardianPose } from './views.js';

const W = 1080;
const H = 1350;
const PAD = 80;
const FONT = '"Noto Sans JP", "Hiragino Sans", "Hiragino Kaku Gothic ProN", sans-serif';
const FONT_NUM = '"DM Mono", ui-monospace, Menlo, monospace'; // 数字は等幅

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function palette() {
  return {
    bg: cssVar('--bg'),
    surface: cssVar('--surface'),
    text: cssVar('--text'),
    muted: cssVar('--muted'),
    line: cssVar('--line'),
    accent: cssVar('--accent'),
    accentSoft: cssVar('--accent-soft'),
  };
}

const font = (size, weight = 400, num = false) => `${weight} ${size}px ${num ? FONT_NUM : FONT}`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** 1文字ずつ測って、幅に収まるよう改行する（日本語は単語の区切りがないため） */
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' });

// 画像の枠（背景・見出し・注意書き）を描き、本文を描く場所を返す
function frame(ctx, c, title, iso) {
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  // 本文のカード
  ctx.fillStyle = c.surface;
  roundRect(ctx, PAD / 2, PAD / 2, W - PAD, H - PAD, 40);
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = c.muted;
  ctx.font = font(30, 700);
  ctx.fillText('性格診断の結果', PAD + 20, PAD + 70);
  ctx.fillStyle = c.text;
  ctx.font = font(48, 900);
  ctx.fillText(title, PAD + 20, PAD + 140);
  ctx.fillStyle = c.muted;
  ctx.font = font(30);
  ctx.textAlign = 'right';
  ctx.fillText(formatDate(iso), W - PAD - 20, PAD + 70);

  // 注意書き
  ctx.textAlign = 'center';
  ctx.font = font(26);
  ctx.fillText('※医学的診断ではなく、自己理解のための目安です', W / 2, H - PAD - 10);
  ctx.textAlign = 'left';
}

// 色を混ぜる（#rrggbb 同士。t は b の割合）。明るい背景で淡い色の文字が読みにくいときに使う
function mix(a, b, t) {
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [hex(a), hex(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** キャラの後ろに、アクセント色の丸い光をしく */
function glow(ctx, cx, cy, r, color) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color + '55');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

const SPRITE = 32; // キャラは 32×32 マス

// ===== Big Five =====
function drawBigFive(ctx, c, record, factorsData) {
  const { order, factors } = factorsData;
  const colorOf = (k) => cssVar(GUARDIANS[k].accent);
  const main = mainFactor(record.scores, order);
  const g = GUARDIANS[main];
  const pose = guardianPose(record.scores[main]);
  const tone = colorOf(main);

  // メインキャラ（左）と紹介（右）
  const scale = 9;
  const sx = PAD + 20;
  const sy = 250;
  glow(ctx, sx + (SPRITE * scale) / 2, sy + (SPRITE * scale) / 2 + 20, 200, tone);
  paintSpriteAt(ctx, { palette: g.palette, pixels: g[pose].pixels }, sx, sy, scale);

  const tx = sx + SPRITE * scale + 40;
  const tw = W - PAD - 20 - tx;
  ctx.textAlign = 'left';
  ctx.font = font(28, 700);
  const label = 'あなたのメインキャラ';
  ctx.fillStyle = tone;
  roundRect(ctx, tx, 262, ctx.measureText(label).width + 44, 52, 26); ctx.fill(); // 文字の幅に合わせる
  ctx.fillStyle = '#111111';
  ctx.fillText(label, tx + 22, 298);
  ctx.fillStyle = c.muted;
  ctx.font = font(30, 500);
  ctx.fillText(g.title, tx, 372);
  ctx.fillStyle = c.text;
  ctx.font = font(64, 900);
  ctx.fillText(g.name, tx, 442);
  ctx.fillStyle = c.muted;
  ctx.font = font(30, 500);
  ctx.fillText(`いちばん高い因子：${factors[main].name} ${record.scores[main]}`, tx, 494);
  ctx.fillStyle = c.text;
  ctx.font = font(30, 500);
  wrapText(ctx, `「${g[pose].line}」`, tw).slice(0, 2).forEach((line, i) => ctx.fillText(line, tx, 548 + i * 44));

  // 5つの因子：守護キャラ＋横棒
  const iconScale = 3;
  const left = PAD + 30;
  const nameX = left + SPRITE * iconScale + 24;
  const barX = nameX + 170;
  const right = W - PAD - 30;
  const barW = right - 130 - barX; // 右端に「100」が入る幅を空ける
  let y = 660;
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(left, y - 20); ctx.lineTo(right, y - 20); ctx.stroke();
  order.forEach((k) => {
    const gd = GUARDIANS[k];
    const score = record.scores[k];
    paintSpriteAt(ctx, { palette: gd.palette, pixels: gd[guardianPose(score)].pixels }, left, y, iconScale);
    const mid = y + (SPRITE * iconScale) / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = c.text;
    ctx.font = font(32, 700);
    ctx.fillText(factors[k].name, nameX, mid - 2);
    ctx.fillStyle = c.muted;
    ctx.font = font(22, 500);
    ctx.fillText(gd.name, nameX, mid + 30);
    ctx.fillStyle = c.line;
    roundRect(ctx, barX, mid - 10, barW, 20, 10); ctx.fill();
    ctx.fillStyle = colorOf(k);
    roundRect(ctx, barX, mid - 10, Math.max((barW * score) / 100, 20), 20, 10); ctx.fill();
    ctx.fillStyle = c.text;
    ctx.font = font(44, 500, true);
    ctx.textAlign = 'right';
    ctx.fillText(String(score), right, mid + 15);
    y += 108;
  });
}

// ===== 16タイプ =====
function drawType16(ctx, c, record, types) {
  const t = types[record.code];
  const ch = TYPE_CHARACTERS[record.code];
  const group = GROUPS[groupOf(record.code)];
  const tone = group.color;
  const toneText = mix(tone, c.text, 0.3); // 明るい背景でも読める濃さにする

  // キャラ（中央・大きく）
  const scale = 10;
  const size = SPRITE * scale;
  const sx = (W - size) / 2;
  const sy = 205;
  glow(ctx, W / 2, sy + size / 2 + 20, 230, tone);
  paintSpriteAt(ctx, ch, sx, sy, scale);

  ctx.textAlign = 'center';
  ctx.fillStyle = toneText;
  ctx.font = font(120, 500, true);
  ctx.fillText(record.code, W / 2, 640);
  ctx.fillStyle = c.text;
  ctx.font = font(54, 900);
  ctx.fillText(t.name, W / 2, 718);
  ctx.fillStyle = c.muted;
  ctx.font = font(30, 500);
  ctx.fillText(`${ch.name} ― ${ch.race}（${group.name}）`, W / 2, 770);
  ctx.fillStyle = c.text;
  ctx.font = font(30, 500);
  wrapText(ctx, `「${ch.line}」`, W - PAD * 2 - 80).slice(0, 2).forEach((line, i) => ctx.fillText(line, W / 2, 830 + i * 42));

  // 4つの軸
  const left = PAD + 40;
  const right = W - PAD - 40;
  let y = 935;
  for (const a of record.axes) {
    const leftWin = a.letter === a.left;
    ctx.font = font(30, leftWin ? 700 : 400);
    ctx.fillStyle = leftWin ? c.text : c.muted;
    ctx.textAlign = 'left';
    ctx.fillText(`${a.left} ${a.leftName} ${a.leftPct}%`, left, y);
    ctx.font = font(30, leftWin ? 400 : 700);
    ctx.fillStyle = leftWin ? c.muted : c.text;
    ctx.textAlign = 'right';
    ctx.fillText(`${a.rightPct}% ${a.rightName} ${a.right}`, right, y);

    const barY = y + 16;
    const w = right - left;
    ctx.fillStyle = c.line;
    roundRect(ctx, left, barY, w, 18, 9); ctx.fill();
    ctx.fillStyle = tone;
    const winW = (w * (leftWin ? a.leftPct : a.rightPct)) / 100;
    if (winW > 0) {
      roundRect(ctx, leftWin ? left : right - winW, barY, winW, 18, 9);
      ctx.fill();
    }
    y += 82;
  }
}

/** Webフォントを読み込んでから描く（読み込めなくても1.5秒で先に進む） */
async function loadFonts(text) {
  if (!document.fonts?.load) return;
  const wait = Promise.all([400, 500, 700, 900].map((w) => document.fonts.load(`${w} 40px "Noto Sans JP"`, text)))
    .then(() => document.fonts.load('500 40px "DM Mono"', '0123456789%'));
  await Promise.race([wait, new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
}

/** 結果の画像を作る（Blob を返す） */
export async function createResultImage(record, data) {
  await loadFonts(`性格診断の結果${record.title}あなたのメインキャラいちばん高い因子守護外向性協調性誠実性情緒安定性開放性${JSON.stringify(TYPE_CHARACTERS[record.code] ?? GUARDIANS)}${JSON.stringify(data.types[record.code] ?? '')}医学的診断ではなく、自己理解のための目安です年月日`);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const c = palette();

  frame(ctx, c, record.title, record.date);
  if (record.kind === 'bigfive') drawBigFive(ctx, c, record, data.factorsData);
  else drawType16(ctx, c, record, data.types);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/**
 * 画像を共有シートで渡す。共有できない環境では false を返す（呼び出し側で画像を表示する）。
 * ユーザーが共有をキャンセルした場合は true（何もしない）。
 */
export async function shareImage(blob, filename) {
  const file = new File([blob], filename, { type: 'image/png' });
  if (!navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file] });
    return true;
  } catch (err) {
    if (err.name === 'AbortError') return true; // キャンセル
    return false; // 許可されなかった等 → 画像表示に切り替える
  }
}
