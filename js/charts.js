// グラフ描画（Chart.js は index.html で CDN から読み込み、window.Chart として使う）
// 色はすべて CSS 変数から読むので、ライト／ダークの切り替えに追従する

const charts = new Map(); // canvas → { chart, draw }

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** 系列の色（--series-1〜5。ライト／ダークで別の値をCSSに定義） */
export function seriesColor(i) {
  return cssVar(`--series-${i + 1}`);
}

// 16進カラーに透明度を足す（#rrggbb → #rrggbbaa）
const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

function ensureChart(canvas) {
  if (window.Chart) return true;
  // CDN が読めなかった場合は、グラフなしでも内容が見られるようにする
  canvas.closest('.chart-box')?.setAttribute('hidden', '');
  return false;
}

function mount(canvas, draw) {
  if (!ensureChart(canvas)) return;
  charts.get(canvas)?.chart.destroy();
  charts.set(canvas, { chart: draw(), draw });
}

/** テーマが変わったとき、表示中のグラフを今の色で描き直す */
export function redrawAll() {
  for (const [canvas, entry] of charts) {
    if (!canvas.isConnected) { entry.chart.destroy(); charts.delete(canvas); continue; }
    entry.chart.destroy();
    entry.chart = entry.draw();
  }
}

/**
 * Big Five のレーダーチャート。
 * @param {HTMLCanvasElement} canvas
 * @param {string[]} labels 因子名
 * @param {{label: string, data: number[]}[]} datasets 1つなら単独表示、2つなら比較表示
 *   比較時は 1つ目＝新しい方（系列1・青）、2つ目＝古い方（系列2・橙）
 */
export function drawRadar(canvas, labels, datasets) {
  mount(canvas, () => {
    const single = datasets.length === 1;
    const text = cssVar('--text');
    const line = cssVar('--line');
    const surface = cssVar('--surface');
    const colors = single ? [cssVar('--accent')] : [seriesColor(0), seriesColor(1)];

    return new window.Chart(canvas, {
      type: 'radar',
      data: {
        labels,
        datasets: datasets.map((d, i) => ({
          label: d.label,
          data: d.data,
          borderColor: colors[i],
          backgroundColor: alpha(colors[i], single ? 0.2 : 0.12),
          borderWidth: 2,
          pointBackgroundColor: colors[i],
          pointBorderColor: surface, // 重なった点を見分けやすくする縁取り
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHitRadius: 14,
        })),
      },
      options: {
        responsive: true,
        aspectRatio: 1,
        animation: { duration: 400 },
        plugins: {
          legend: {
            display: !single,
            position: 'bottom',
            labels: { color: text, usePointStyle: true, boxWidth: 8, padding: 16, font: { size: 13 } },
          },
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}：${ctx.raw} 点` } },
        },
        scales: {
          r: {
            min: 0,
            max: 100,
            ticks: { stepSize: 25, display: false },
            grid: { color: line },
            angleLines: { color: line },
            pointLabels: {
              color: text,
              font: { size: 14, weight: '600' },
              // 単独表示のときは、ラベルの下に点数も出す
              callback: (label, i) => (single ? [label, String(datasets[0].data[i])] : label),
            },
          },
        },
      },
    });
  });
}

/**
 * 推移の折れ線グラフ（Big Five の5因子 など）。
 * @param {HTMLCanvasElement} canvas
 * @param {string[]} xLabels 日付ラベル
 * @param {{label: string, data: number[]}[]} series 系列の順番で色が決まる（固定順）
 */
export function drawTrend(canvas, xLabels, series) {
  mount(canvas, () => {
    const text = cssVar('--text');
    const muted = cssVar('--muted');
    const line = cssVar('--line');
    const surface = cssVar('--surface');

    return new window.Chart(canvas, {
      type: 'line',
      data: {
        labels: xLabels,
        datasets: series.map((s, i) => ({
          label: s.label,
          data: s.data,
          borderColor: seriesColor(i),
          backgroundColor: seriesColor(i),
          borderWidth: 2,
          pointRadius: 4,
          pointBorderColor: surface,
          pointBorderWidth: 2,
          pointHitRadius: 14,
          tension: 0,
          clip: 8, // グラフ領域の端（0点・100点）の点が欠けないようにする
        })),
      },
      options: {
        responsive: true,
        aspectRatio: 1.25,
        animation: { duration: 400 },
        interaction: { mode: 'index', intersect: false }, // 縦線上の全系列をまとめて表示
        layout: { padding: { top: 8 } },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: text, usePointStyle: true, boxWidth: 8, padding: 14, font: { size: 13 } },
          },
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}：${ctx.raw}` } },
        },
        scales: {
          y: {
            min: 0,
            max: 100,
            ticks: { stepSize: 25, color: muted },
            grid: { color: line },
            border: { display: false },
          },
          x: {
            ticks: { color: muted, maxRotation: 0, autoSkip: true },
            grid: { display: false },
          },
        },
      },
    });
  });
}
