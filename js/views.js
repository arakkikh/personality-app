// 結果画面のHTMLを組み立てる（表示する文章はすべてJSONと characters.js から読み込む）
// キャラは <canvas data-sprite="..."> として出力し、表示後に pixel-art.js の hydrateSprites() で描く
import { levelOf, compareTypes } from './scoring.js';
import { TYPE_CHARACTERS, GUARDIANS, GROUPS, groupOf } from './characters.js';

export const escapeHTML = (str) =>
  String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric' });

/** 守護キャラのポーズ：50点以上なら「高い」ポーズ */
export const guardianPose = (score) => (score >= 50 ? 'high' : 'low');

/** タイプのテーマカラー（グループ色） */
export const typeTone = (code) => GROUPS[groupOf(code)].color;

/** Big Five で一番高い因子（同点なら因子の並び順で先のもの） */
export function mainFactor(scores, order) {
  return order.reduce((best, k) => (scores[k] > scores[best] ? k : best), order[0]);
}

// 表示の順番：キャラ → スコア → 解説（--d で少しずつ遅らせて、ふわっと出す）
const delay = (sec) => `style="--d:${sec}s"`;

// ===== 共通部品：4軸の％バー =====
export function axisRows(axes) {
  return axes.map((a) => {
    const leftWin = a.letter === a.left;
    return `
      <div class="axis">
        <div class="axis-labels">
          <span class="${leftWin ? 'win' : ''}">${a.left} ${escapeHTML(a.leftName)} <b>${a.leftPct}%</b></span>
          ${a.balanced ? '<span class="axis-balanced">バランス型</span>' : ''}
          <span class="${leftWin ? '' : 'win'}"><b>${a.rightPct}%</b> ${escapeHTML(a.rightName)} ${a.right}</span>
        </div>
        <div class="axis-track">
          ${a.leftPct > 0 ? `<div class="axis-seg ${leftWin ? 'win' : ''}" style="width:${a.leftPct}%"></div>` : ''}
          ${a.rightPct > 0 ? `<div class="axis-seg ${leftWin ? '' : 'win'}" style="width:${a.rightPct}%"></div>` : ''}
        </div>
      </div>`;
  }).join('');
}

// ===== 共通部品：一致度 =====
function matchBlock(type16Result, estimated, note) {
  const m = compareTypes(type16Result, estimated);
  return `
    <div class="match">
      <div class="match-nums">
        <div><span class="match-big">${m.matches}<small>/${m.total}</small></span><span class="match-label">文字が一致</span></div>
        <div><span class="match-big">${m.similarity}<small>%</small></span><span class="match-label">類似度</span></div>
      </div>
      <p class="match-note">${note}</p>
    </div>`;
}

const typeLabel = (types, code) => `${code}「${escapeHTML(types[code]?.name ?? '')}」`;

// ===== Big Five の結果 =====
/**
 * @param {Object} p
 *   scores: 因子 → 0〜100, factorsData, types, estimated（推定タイプ）, latestType16（なければnull）
 */
export function bigFiveResultHTML({ scores, factorsData, types, estimated, latestType16 }) {
  const { order, factors, levels } = factorsData;
  const main = mainFactor(scores, order);
  const mg = GUARDIANS[main];
  const mainPose = guardianPose(scores[main]);

  const cards = order.map((key, i) => {
    const f = factors[key];
    const g = GUARDIANS[key];
    const score = scores[key];
    const level = levelOf(score, levels);
    const pose = guardianPose(score);
    const side = (type, heading) => `
      <div class="trait ${level === type ? 'is-you' : ''}">
        <div class="trait-h">${heading}${level === type ? '<span class="you-tag">あなたはこちら寄り</span>' : ''}</div>
        <p>${escapeHTML(f[type])}</p>
      </div>`;
    return `
      <article class="card factor-card reveal" style="--fc:var(${g.accent});--d:${(1.1 + i * 0.12).toFixed(2)}s">
        <div class="factor-head">
          <div class="stage"><canvas data-sprite="guardian:${key}:${pose}" aria-label="${escapeHTML(g.title)}${escapeHTML(g.name)}"></canvas></div>
          <div class="factor-title">
            <span class="factor-name">${escapeHTML(f.name)}<span class="badge badge-${level}">${levels[level].label}</span></span>
            <span class="guardian-name">守護キャラ：<span class="nw">${escapeHTML(g.title)}</span> <span class="nw">${escapeHTML(g.name)}</span></span>
          </div>
          <span class="factor-score">${score}</span>
        </div>
        <div class="score-track"><div class="score-fill" style="width:${score}%"></div></div>
        <p class="guardian-line">「${escapeHTML(g[pose].line)}」</p>
        <p class="factor-summary">${escapeHTML(f.summary)}</p>
        ${level === 'mid' ? `<p class="mid-note">${escapeHTML(f.mid)}</p>` : ''}
        ${side('high', '高い人の特徴')}
        ${side('low', '低い人の特徴')}
      </article>`;
  }).join('');

  const estChar = TYPE_CHARACTERS[estimated.code];
  const est = types[estimated.code];
  const match = latestType16
    ? matchBlock(latestType16, estimated,
        `${formatDate(latestType16.date)}の16タイプ診断の結果 ${typeLabel(types, latestType16.code)} との比較です。`)
    : '<p class="hint">16タイプ診断も受けると、この推定との一致度が表示されます。</p>';

  return `
    <article class="card char-hero" style="--tone:var(${mg.accent})">
      <span class="char-label reveal" ${delay(0.5)}>あなたのメインキャラ</span>
      <div class="stage"><canvas data-sprite="guardian:${main}:${mainPose}" aria-label="${escapeHTML(mg.title)}${escapeHTML(mg.name)}"></canvas></div>
      <div class="reveal" ${delay(0.55)}>
        <div class="type-name">${escapeHTML(mg.title)} ${escapeHTML(mg.name)}</div>
        <div class="char-name">いちばん高い因子：${escapeHTML(factors[main].name)} <b class="num">${scores[main]}</b></div>
        <p class="bubble">${escapeHTML(mg[mainPose].line)}</p>
      </div>
    </article>

    <h3 class="section-h reveal" ${delay(0.8)}>5つの因子のバランス</h3>
    <div class="reveal" ${delay(0.85)}>
      <div class="chart-box"><canvas id="radar" aria-label="Big Five のレーダーチャート" role="img"></canvas></div>
      <p class="hint">点数は「平均的な人と比べた順位」ではなく、回答の傾きを0〜100に換算したものです（50が中間）。守護キャラは、50点以上なら「高い」、50点未満なら「低い」ときの姿で登場します。</p>
    </div>

    <h3 class="section-h reveal" ${delay(1.05)}>因子ごとの解説</h3>
    <div class="stack">${cards}</div>

    <h3 class="section-h reveal" ${delay(1.8)}>近い16タイプ（推定）</h3>
    <article class="card reveal" style="--tone:${typeTone(estimated.code)};--d:1.85s">
      <div class="type-mini">
        <div class="stage"><canvas data-sprite="type:${estimated.code}"></canvas></div>
        <div>
          <span class="type-code-sm">${estimated.code}</span>
          <span class="type-name-sm">${escapeHTML(est?.name ?? '')}</span>
          <div class="guardian-name">${escapeHTML(estChar?.name ?? '')}（${escapeHTML(estChar?.race ?? '')}）</div>
        </div>
      </div>
      <p class="factor-summary">${escapeHTML(est?.catch ?? '')}</p>
      <div style="margin-top:14px">${axisRows(estimated.axes)}</div>
      <p class="hint">外向性→E/I、開放性→S/N、協調性→T/F、誠実性→J/P の対応から推定しています。情緒安定性は対応する軸がないため使っていません。</p>
      ${match}
    </article>`;
}

// ===== 16タイプの結果 =====
/**
 * @param {Object} p result（scoreType16の結果）, types, estimated（最新のBig Fiveからの推定。なければnull）, latestBigFive
 */
export function type16ResultHTML({ result, types, estimated, latestBigFive }) {
  const t = types[result.code];
  const c = TYPE_CHARACTERS[result.code];
  const g = GROUPS[groupOf(result.code)];
  const list = (arr) => `<ul class="list">${arr.map((s) => `<li>${escapeHTML(s)}</li>`).join('')}</ul>`;
  const balancedNote = result.axes.some((a) => a.balanced)
    ? '<p class="hint">ちょうど50%の軸は「バランス型」です。タイプ名の文字は、便宜上 I・N・F・P 側で表示しています。</p>'
    : '';

  const match = estimated
    ? `<h3 class="section-h reveal" ${delay(1.6)}>Big Five との一致度</h3>
       <article class="card reveal" ${delay(1.65)}>
         <p class="factor-summary" style="margin-top:0">${formatDate(latestBigFive.date)}の${escapeHTML(latestBigFive.title)}から推定したタイプは ${typeLabel(types, estimated.code)} です。</p>
         ${matchBlock(result, estimated, '一致度は、4つの軸の％がどれだけ近いかで計算しています。')}
       </article>`
    : `<p class="hint reveal" ${delay(1.6)}>Big Five 診断も受けると、2つの診断の一致度が表示されます。</p>`;

  return `
    <article class="card char-hero">
      <span class="char-label reveal" ${delay(0.5)}>${escapeHTML(g.name)}（${groupOf(result.code)}）</span>
      <div class="stage"><canvas data-sprite="type:${result.code}" aria-label="${escapeHTML(c.name)}"></canvas></div>
      <div class="reveal" ${delay(0.55)}>
        <div class="type-code">${result.code}</div>
        <div class="type-name">${escapeHTML(t.name)}</div>
        <div class="char-name">${escapeHTML(c.name)} ― ${escapeHTML(c.race)}</div>
        <p class="bubble">${escapeHTML(c.line)}</p>
        <dl class="traits2">
          <div><dt>得意技</dt><dd>${escapeHTML(c.skill)}</dd></div>
          <div><dt>弱点</dt><dd>${escapeHTML(c.weakness)}</dd></div>
        </dl>
      </div>
    </article>

    <h3 class="section-h reveal" ${delay(0.8)}>4つの軸の傾き</h3>
    <article class="card reveal" ${delay(0.85)}>${axisRows(result.axes)}${balancedNote}</article>

    <h3 class="section-h reveal" ${delay(1.05)}>特徴</h3>
    <article class="card reveal" ${delay(1.1)}><p class="body-text">${escapeHTML(t.description)}</p><p class="type-catch">${escapeHTML(t.catch)}</p></article>

    <h3 class="section-h reveal" ${delay(1.2)}>強み</h3>
    <article class="card reveal" ${delay(1.25)}>${list(t.strengths)}</article>

    <h3 class="section-h reveal" ${delay(1.3)}>注意点</h3>
    <article class="card reveal" ${delay(1.35)}>${list(t.cautions)}</article>

    <h3 class="section-h reveal" ${delay(1.4)}>向いている働き方</h3>
    <article class="card reveal" ${delay(1.45)}>${list(t.work)}</article>

    ${match}
    <p class="notice">16タイプ診断は独自の質問によるもので、公式MBTI®とは関係ありません。</p>`;
}

// ===== 履歴 =====
export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export const shortDate = (iso) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

export const shortDateTime = (iso) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const shortTitle = (r) => r.title.replace('Big Five ', '').replace('（MBTI風）', '');
const optionLabel = (r) => `${formatDateTime(r.date)}（${shortTitle(r)}）`;

function selectHTML(id, list, selectedId) {
  return `<select id="${id}">${list.map((r) =>
    `<option value="${r.id}" ${r.id === selectedId ? 'selected' : ''}>${escapeHTML(optionLabel(r))}</option>`).join('')}</select>`;
}

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');

// 履歴アイコン：16タイプはそのキャラ、Big Five はメインキャラ（いちばん高い因子の守護キャラ）
const BF_ORDER = ['E', 'A', 'C', 'S', 'O'];
function iconRef(r) {
  if (r.kind === 'type16') return `type:${r.code}`;
  const k = mainFactor(r.scores, BF_ORDER);
  return `guardian:${k}:${guardianPose(r.scores[k])}`;
}
const iconTone = (r) => (r.kind === 'type16' ? typeTone(r.code) : `var(${GUARDIANS[mainFactor(r.scores, BF_ORDER)].accent})`);

function listHTML(list, summary) {
  return `<div class="history-list">${[...list].reverse().map((r) => `
    <button class="history-item" type="button" data-open="${r.id}" style="--tone:${iconTone(r)}">
      <span class="h-icon"><canvas data-sprite="${iconRef(r)}"></canvas></span>
      <span class="h-main">
        <span class="h-title">${escapeHTML(formatDateTime(r.date))}</span><br>
        <span class="h-meta">${escapeHTML(shortTitle(r))}　${summary(r)}</span>
      </span>
      <span class="h-arrow">›</span>
    </button>`).join('')}</div>`;
}

/**
 * 履歴（種類ごと）のHTML。グラフは呼び出し側で canvas に描く。
 * @param {Object} p kind, list（古い順）, newerId, olderId, factorsData, axes
 */
export function historyHTML({ kind, list, newerId, olderId, factorsData, axes }) {
  if (!list.length) {
    return `<p class="empty">まだ${kind === 'bigfive' ? ' Big Five ' : ' 16タイプ '}診断の結果がありません。</p>`;
  }
  const byId = Object.fromEntries(list.map((r) => [r.id, r]));
  const newer = byId[newerId];
  const older = byId[olderId];
  const hasTwo = list.length >= 2;
  // 比較する2件が同じ日なら、列見出しに時刻も付ける
  const sameDay = hasTwo && shortDate(newer.date) === shortDate(older.date);
  const colDate = (iso) => (sameDay ? shortDateTime(iso) : shortDate(iso));
  const pickers = hasTwo ? `
    <div class="compare-pick">
      <label><span><span class="dot-legend" style="background:var(--series-1)"></span>新しい方</span>${selectHTML('cmp-newer', list, newerId)}</label>
      <label><span><span class="dot-legend" style="background:var(--series-2)"></span>古い方</span>${selectHTML('cmp-older', list, olderId)}</label>
    </div>` : '';

  if (kind === 'bigfive') {
    const { order, factors } = factorsData;
    const compare = hasTwo ? `
      <h3 class="section-h">2つの日付を比較</h3>
      <article class="card">
        ${pickers}
        <div class="chart-box chart-plain"><canvas id="cmp-radar" role="img" aria-label="2つの結果のレーダーチャート"></canvas></div>
        <table class="table">
          <thead><tr><th>因子</th><th>${colDate(older.date)}</th><th>${colDate(newer.date)}</th><th>変化</th></tr></thead>
          <tbody>${order.map((k) => `
            <tr><td>${escapeHTML(factors[k].name)}</td><td>${older.scores[k]}</td><td>${newer.scores[k]}</td>
            <td><b>${signed(newer.scores[k] - older.scores[k])}</b></td></tr>`).join('')}</tbody>
        </table>
        <p class="hint">簡易版（10問）は詳細版（50問）より誤差が大きいため、10点前後の変化は回答時の気分などでも起こります。</p>
      </article>

      <h3 class="section-h">推移</h3>
      <article class="card">
        <div class="chart-box chart-plain"><canvas id="trend" role="img" aria-label="5因子の点数の推移"></canvas></div>
        <details class="table-details">
          <summary>数値の表で見る</summary>
          <div class="table-scroll"><table class="table">
            <thead><tr><th>日付</th>${order.map((k) => `<th>${escapeHTML(factors[k].name)}</th>`).join('')}</tr></thead>
            <tbody>${list.map((r) => `<tr><td>${shortDate(r.date)}</td>${order.map((k) => `<td>${r.scores[k]}</td>`).join('')}</tr>`).join('')}</tbody>
          </table></div>
        </details>
      </article>` : '<p class="hint">2回以上診断すると、日付ごとの比較と推移グラフが表示されます。</p>';

    const summary = (r) => order.map((k) => `<span class="nw">${factors[k].name.slice(0, 2)}<span class="num">${r.scores[k]}</span></span>`).join(' ');
    return `${compare}<h3 class="section-h">すべての結果</h3>${listHTML(list, summary)}`;
  }

  // 16タイプ
  const compare = hasTwo ? `
    <h3 class="section-h">2つの日付を比較</h3>
    <article class="card">
      ${pickers}
      <table class="table">
        <thead><tr><th>軸</th><th>${colDate(older.date)}</th><th>${colDate(newer.date)}</th><th>変化</th></tr></thead>
        <tbody>
          <tr><td>タイプ</td><td><b>${older.code}</b></td><td><b>${newer.code}</b></td><td></td></tr>
          ${axes.map((def, i) => `
          <tr><td>${def.left} ${escapeHTML(def.leftName)}寄り</td><td>${older.axes[i].leftPct}%</td><td>${newer.axes[i].leftPct}%</td>
          <td><b>${signed(newer.axes[i].leftPct - older.axes[i].leftPct)}</b></td></tr>`).join('')}
        </tbody>
      </table>
    </article>

    <h3 class="section-h">推移</h3>
    <article class="card">
      <div class="chart-box chart-plain"><canvas id="trend" role="img" aria-label="4つの軸の推移"></canvas></div>
      <p class="hint">それぞれ E・S・T・J 側に寄っている割合です。50% より上なら E・S・T・J、下なら I・N・F・P 寄りです。</p>
      <details class="table-details">
        <summary>数値の表で見る</summary>
        <div class="table-scroll"><table class="table">
          <thead><tr><th>日付</th><th>タイプ</th>${axes.map((d) => `<th>${d.left}</th>`).join('')}</tr></thead>
          <tbody>${list.map((r) => `<tr><td>${shortDate(r.date)}</td><td>${r.code}</td>${r.axes.map((a) => `<td>${a.leftPct}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>
      </details>
    </article>` : '<p class="hint">2回以上診断すると、日付ごとの比較と推移グラフが表示されます。</p>';

  const summary = (r) => `<b class="h-code">${r.code}</b>`;
  return `${compare}<h3 class="section-h">すべての結果</h3>${listHTML(list, summary)}`;
}
