// 結果を SNS 向けの画像（1080×1350）として描き、保存・共有する
// html2canvas などは使わず、Canvas に直接描く（iPhone の Safari でも崩れないようにするため）

const W = 1080;
const H = 1350;
const PAD = 80;
const FONT = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';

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

const font = (size, weight = 400) => `${weight} ${size}px ${FONT}`;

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
  ctx.font = font(30, 600);
  ctx.fillText('性格診断の結果', PAD + 20, PAD + 70);
  ctx.fillStyle = c.text;
  ctx.font = font(52, 700);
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

// ===== Big Five =====
function drawBigFive(ctx, c, record, factorsData) {
  const { order, factors } = factorsData;
  const scores = order.map((k) => record.scores[k]);
  const names = order.map((k) => factors[k].name);

  // レーダーチャート
  const cx = W / 2;
  const cy = 600;
  const r = 225;
  const angle = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / order.length;
  const point = (i, ratio) => [cx + Math.cos(angle(i)) * r * ratio, cy + Math.sin(angle(i)) * r * ratio];

  ctx.strokeStyle = c.line;
  ctx.lineWidth = 2;
  for (const ratio of [0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    order.forEach((_, i) => {
      const [x, y] = point(i, ratio);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }
  order.forEach((_, i) => {
    const [x, y] = point(i, 1);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
  });

  ctx.beginPath();
  scores.forEach((s, i) => {
    const [x, y] = point(i, s / 100);
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = c.accent;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 5;
  ctx.stroke();
  scores.forEach((s, i) => {
    const [x, y] = point(i, s / 100);
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = c.accent; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = c.surface; ctx.stroke();
  });

  // 軸ラベル（因子名＋点数）
  ctx.textAlign = 'center';
  names.forEach((name, i) => {
    const [x, y] = point(i, 1.28);
    ctx.fillStyle = c.text;
    ctx.font = font(34, 700);
    ctx.fillText(name, x, y);
    ctx.font = font(34, 800);
    ctx.fillStyle = c.accent;
    ctx.fillText(String(scores[i]), x, y + 42);
  });

  // 因子ごとの横棒
  const left = PAD + 40;
  const barX = left + 210;
  const barW = W - PAD - 40 - 90 - barX;
  let y = 950;
  ctx.textAlign = 'left';
  names.forEach((name, i) => {
    ctx.fillStyle = c.text;
    ctx.font = font(32, 600);
    ctx.fillText(name, left, y + 12);
    ctx.fillStyle = c.line;
    roundRect(ctx, barX, y - 10, barW, 20, 10); ctx.fill();
    ctx.fillStyle = c.accent;
    roundRect(ctx, barX, y - 10, Math.max(barW * scores[i] / 100, 20), 20, 10); ctx.fill();
    ctx.fillStyle = c.text;
    ctx.font = font(34, 800);
    ctx.textAlign = 'right';
    ctx.fillText(String(scores[i]), W - PAD - 40, y + 13);
    ctx.textAlign = 'left';
    y += 58;
  });
}

// ===== 16タイプ =====
function drawType16(ctx, c, record, types) {
  const t = types[record.code];

  ctx.textAlign = 'center';
  ctx.fillStyle = c.accent;
  ctx.font = font(190, 800);
  ctx.fillText(record.code, W / 2, 470);
  ctx.fillStyle = c.text;
  ctx.font = font(60, 700);
  ctx.fillText(t.name, W / 2, 570);
  ctx.fillStyle = c.muted;
  ctx.font = font(34);
  wrapText(ctx, t.catch, W - PAD * 2 - 80).forEach((line, i) => ctx.fillText(line, W / 2, 635 + i * 48));

  // 4つの軸
  const left = PAD + 40;
  const right = W - PAD - 40;
  let y = 790;
  for (const a of record.axes) {
    const leftWin = a.letter === a.left;
    ctx.font = font(32, leftWin ? 700 : 400);
    ctx.fillStyle = leftWin ? c.text : c.muted;
    ctx.textAlign = 'left';
    ctx.fillText(`${a.left} ${a.leftName} ${a.leftPct}%`, left, y);
    ctx.font = font(32, leftWin ? 400 : 700);
    ctx.fillStyle = leftWin ? c.muted : c.text;
    ctx.textAlign = 'right';
    ctx.fillText(`${a.rightPct}% ${a.rightName} ${a.right}`, right, y);

    const barY = y + 22;
    const w = right - left;
    ctx.fillStyle = c.line;
    roundRect(ctx, left, barY, w, 22, 11); ctx.fill();
    ctx.fillStyle = c.accent;
    const winW = (w * (leftWin ? a.leftPct : a.rightPct)) / 100;
    if (winW > 0) {
      roundRect(ctx, leftWin ? left : right - winW, barY, winW, 22, 11);
      ctx.fill();
    }
    y += 112;
  }
}

/** 結果の画像を作る（Blob を返す） */
export async function createResultImage(record, data) {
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
