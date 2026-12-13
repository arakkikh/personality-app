import { scoreBigFive, scoreType16, estimateTypeFromBigFive } from './scoring.js';
import { drawRadar, drawTrend, redrawAll } from './charts.js';
import {
  addResult, getHistory, getResult, clearHistory, nearestOf,
  getProgress, saveProgress, clearProgress, getTheme, setTheme,
} from './storage.js';
import {
  bigFiveResultHTML, type16ResultHTML, historyHTML, escapeHTML, shortDate, shortDateTime, formatDateTime,
  mainFactor, guardianPose, typeTone,
} from './views.js';
import { GUARDIANS } from './characters.js';
import { hydrateSprites, resolveSprite, drawReveal } from './pixel-art.js';
import { loadJSON, loadCommon as loadCommonData, showLoadError } from './data.js';
import { $, showScreen } from './ui.js';
import { ENTRIES } from './collection.js';
import { renderZukan, initZukan, currentDiscovered, openEntry } from './zukan.js';
import { openCompat, openAddFriend, initCompat } from './compat-page.js';
import { createResultImage, shareImage } from './share-image.js';

// 診断の一覧（トップ画面のメニュー）
// icon はメニューに出すキャラ、tone はそのアクセント色
const TESTS = [
  { id: 'bigfive-short', title: 'Big Five 簡易版', meta: '10問・約2分', icon: 'guardian:O:high', tone: 'var(--series-5)' },
  { id: 'bigfive-full', title: 'Big Five 詳細版', meta: '50問・約8分', icon: 'guardian:E:high', tone: 'var(--series-1)' },
  { id: 'type16-questions', title: '16タイプ診断（MBTI風）', meta: '40問・約6分', icon: 'type:ENTP', tone: '#2fc6d6' },
];

// 7段階の選択肢（値が大きいほど「当てはまる」）
const CHOICE_LABELS = [
  '全く当てはまらない',
  '当てはまらない',
  'やや当てはまらない',
  'どちらともいえない',
  'やや当てはまる',
  '当てはまる',
  'よく当てはまる',
];

const THEMES = ['auto', 'light', 'dark'];
const THEME_LABELS = { auto: '表示：自動', light: '表示：ライト', dark: '表示：ダーク' };

const state = {
  testId: null,        // 実施中の診断ID
  test: null,          // 読み込んだ質問データ
  common: null,        // 共通データ（因子の解説・16タイプの解説・軸の定義）
  index: 0,            // 今の問題番号（0始まり）
  answers: {},         // 質問ID → 回答（1〜7）
  locked: false,       // 自動で次へ進む間の連打防止
  record: null,        // 表示中の結果
  historyKind: 'bigfive',
  compare: { bigfive: {}, type16: {} }, // 履歴で比較中の2件（種類ごと）
};

// 結果表示や履歴に使う共通データ（data.js で最初の1回だけ読み込む）
async function loadCommon() {
  state.common = await loadCommonData();
  return state.common;
}

// ===== トップ画面 =====
function renderHome() {
  $('menu').innerHTML = TESTS.map((t) => {
    const p = getProgress(t.id);
    const done = p ? Object.keys(p.answers).length : 0;
    return `
      <button class="menu-card ${p ? 'has-progress' : ''}" type="button" data-start="${t.id}" data-resume="${p ? 1 : 0}" style="--tone:${t.tone}">
        <span class="menu-icon"><canvas data-sprite="${t.icon}" data-still></canvas></span>
        <span class="menu-title">${escapeHTML(t.title)}</span>
        <span class="menu-meta">${escapeHTML(t.meta)}</span>
        ${p ? `<span class="resume">続きから再開（${done}問回答済み）</span>` : ''}
      </button>
      ${p ? `<button class="menu-sub" type="button" data-restart="${t.id}">最初からやり直す</button>` : ''}`;
  }).join('');

  showScreen('home');
  hydrateSprites(document.getElementById('screen-home'));
}

// ===== 診断の開始 =====
async function startTest(testId, { resume = false } = {}) {
  try {
    const [test] = await Promise.all([loadJSON(`data/${testId}.json`), loadCommon()]);
    const saved = resume ? getProgress(testId) : null;
    Object.assign(state, {
      testId,
      test,
      index: saved ? Math.min(saved.index, test.items.length - 1) : 0,
      answers: saved ? saved.answers : {},
      locked: false,
    });
    if (!resume) clearProgress(testId);
    showScreen('quiz');
    renderQuestion();
  } catch (err) {
    showLoadError(err);
  }
}

// ===== 質問の表示 =====
function renderQuestion() {
  const { items, scale } = state.test;
  const item = items[state.index];
  const total = items.length;

  $('progress-text').textContent = `${state.index + 1} / ${total}`;
  $('progress-bar').style.width = `${(state.index / total) * 100}%`;
  $('question-text').textContent = item.text;
  $('btn-back').disabled = state.index === 0;
  updateSilhouette();

  const box = $('choices');
  box.innerHTML = '';
  const current = state.answers[item.id];
  for (let v = scale; v >= 1; v--) { // 「よく当てはまる」を上に並べる
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice' + (current === v ? ' selected' : '');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', current === v ? 'true' : 'false');
    btn.innerHTML = `<span class="dot"></span><span>${CHOICE_LABELS[v - 1]}</span>`;
    btn.addEventListener('click', () => answer(item.id, v, btn));
    box.appendChild(btn);
  }
}

function answer(itemId, value, btn) {
  if (state.locked) return;
  state.locked = true;
  state.answers[itemId] = value;

  // 選んだことが分かるよう少し見せてから次へ
  for (const el of $('choices').children) el.classList.remove('selected');
  btn.classList.add('selected');
  $('progress-bar').style.width = `${((state.index + 1) / state.test.items.length) * 100}%`;
  updateSilhouette();

  const isLast = state.index >= state.test.items.length - 1;
  // 途中保存（回答するたびに保存。最後の問題なら結果の保存に進む）
  if (!isLast) saveProgress(state.testId, state.index + 1, state.answers);

  setTimeout(() => {
    state.locked = false;
    if (!isLast) {
      state.index += 1;
      renderQuestion();
    } else {
      finishTest();
    }
  }, 220);
}

// ===== シルエット：ここまでの回答から暫定のキャラを選び、回答が進むほど色を付ける =====
function provisionalSprite() {
  const { test, answers, common } = state;
  if (test.kind === 'bigfive') {
    const raw = scoreBigFive(test.items, answers, test.scale);
    const scores = Object.fromEntries(common.factorsData.order.map((k) => [k, raw[k]?.score ?? 50]));
    const key = mainFactor(scores, common.factorsData.order);
    return { ref: `guardian:${key}:${guardianPose(scores[key])}`, tone: `var(${GUARDIANS[key].accent})` };
  }
  const { code } = scoreType16(test, answers);
  return { ref: `type:${code}`, tone: typeTone(code) };
}

function updateSilhouette() {
  const done = Object.keys(state.answers).length;
  const ratio = done / state.test.items.length;
  const { ref, tone } = provisionalSprite();
  const shadow = getComputedStyle(document.documentElement).getPropertyValue('--sprite-shadow').trim();
  drawReveal($('silhouette'), resolveSprite(ref), ratio, shadow);
  // 色のヒントは、3割ほど答えてから出す（それまでは共通のアクセント色）
  $('screen-quiz').style.setProperty('--tone', ratio >= 0.3 ? tone : 'var(--accent)');
  $('silhouette-hint').textContent =
    ratio === 0 ? '答えるほど、あなたのキャラが姿を現します'
    : ratio < 0.5 ? 'だれかの影が見えてきた……'
    : ratio < 0.85 ? 'だんだん姿がはっきりしてきた！'
    : 'もうすぐ会えそう！';
}

function goBack() {
  if (state.locked || state.index === 0) return;
  state.index -= 1;
  saveProgress(state.testId, state.index, state.answers);
  renderQuestion();
}

// ===== 採点して保存 =====
function finishTest() {
  const { test, answers, testId, common } = state;
  const before = currentDiscovered();
  let record;
  if (test.kind === 'bigfive') {
    const raw = scoreBigFive(test.items, answers, test.scale);
    const scores = Object.fromEntries(common.factorsData.order.map((k) => [k, raw[k]?.score ?? 0]));
    record = addResult({ kind: 'bigfive', testId, title: test.title, scores });
  } else {
    const result = scoreType16(test, answers);
    record = addResult({ kind: 'type16', testId, title: test.title, code: result.code, axes: result.axes });
  }
  clearProgress(testId);
  showResult(record);
  showNewDiscoveries(before);
}

/** 診断で新しく図鑑に載ったキャラを、結果の下で知らせる */
function showNewDiscoveries(before) {
  const after = currentDiscovered();
  const fresh = ENTRIES.filter((e) => after.has(e.id) && !before.has(e.id));
  if (!fresh.length) return;
  const box = $('result-discover');
  box.innerHTML = `
    <article class="card discover reveal" style="--d:2s">
      <div class="discover-h">図鑑に新しいキャラが登録されました <b class="num">+${fresh.length}</b></div>
      <div class="discover-row">${fresh.map((e) => `
        <button class="dex-tile" type="button" data-entry="${e.id}" style="--tone:${e.tone}">
          <span class="stage"><canvas data-sprite="${e.id}" data-still></canvas></span>
          <span class="dex-name">${escapeHTML(e.name)}</span>
        </button>`).join('')}</div>
      <p class="hint">${after.size} / ${ENTRIES.length} 体を発見済み</p>
    </article>`;
  hydrateSprites(box);
}

// ===== 結果の表示（新しい結果・履歴から開いた結果の両方） =====
function showResult(record, { fromHistory = false } = {}) {
  const { types, axes, factorsData } = state.common;
  state.record = record;
  state.testId = record.testId;
  $('result-title').textContent = fromHistory ? `${record.title}（${formatDateTime(record.date)}）` : record.title;
  $('btn-to-history').hidden = !fromHistory;
  $('result-discover').innerHTML = '';

  if (record.kind === 'bigfive') {
    const estimated = estimateTypeFromBigFive(record.scores, axes);
    const latestType16 = nearestOf('type16', record.date); // 日時が最も近い16タイプの結果と比べる
    $('result-body').innerHTML = bigFiveResultHTML({ scores: record.scores, factorsData, types, estimated, latestType16 });
    const main = mainFactor(record.scores, factorsData.order);
    $('screen-result').style.setProperty('--tone', `var(${GUARDIANS[main].accent})`);
    showScreen('result');
    hydrateSprites($('result-body'));
    // 画面が表示されてから描かないとサイズが0になるため、表示後に描画する
    const { order, factors } = factorsData;
    drawRadar($('radar'), order.map((k) => factors[k].name), [{ label: 'あなた', data: order.map((k) => record.scores[k]) }]);
  } else {
    const latestBigFive = nearestOf('bigfive', record.date);
    const estimated = latestBigFive ? estimateTypeFromBigFive(latestBigFive.scores, axes) : null;
    $('result-body').innerHTML = type16ResultHTML({ result: record, types, estimated, latestBigFive });
    $('screen-result').style.setProperty('--tone', typeTone(record.code));
    showScreen('result');
    hydrateSprites($('result-body'));
  }
}

// ===== 履歴 =====
async function openHistory() {
  try {
    await loadCommon();
  } catch (err) {
    showLoadError(err);
    return;
  }
  showScreen('history');
  renderHistory();
}

function renderHistory() {
  const kind = state.historyKind;
  const { factorsData, axes } = state.common;
  const list = getHistory().filter((r) => r.kind === kind);

  for (const tab of document.querySelectorAll('.tab')) {
    const active = tab.dataset.kind === kind;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  }

  // 比較する2件（未選択・削除済みなら、最新とその1つ前）
  const ids = new Set(list.map((r) => r.id));
  const cmp = state.compare[kind];
  if (!ids.has(cmp.newer)) cmp.newer = list.at(-1)?.id;
  if (!ids.has(cmp.older)) cmp.older = list.at(-2)?.id;
  // 「新しい方」に古い日付が選ばれたら入れ替える
  const dateOf = (id) => list.find((r) => r.id === id)?.date ?? '';
  if (list.length >= 2 && dateOf(cmp.older) > dateOf(cmp.newer)) [cmp.newer, cmp.older] = [cmp.older, cmp.newer];

  $('history-body').innerHTML = historyHTML({ kind, list, newerId: cmp.newer, olderId: cmp.older, factorsData, axes });
  $('btn-clear-history').hidden = getHistory().length === 0;
  hydrateSprites($('history-body'));

  if (list.length < 2) return;
  const byId = Object.fromEntries(list.map((r) => [r.id, r]));
  const newer = byId[cmp.newer];
  const older = byId[cmp.older];
  // 同じ日付が複数あるときは、時刻も付けて区別する
  let dates = list.map((r) => shortDate(r.date));
  if (new Set(dates).size < dates.length) dates = list.map((r) => shortDateTime(r.date));

  if (kind === 'bigfive') {
    const { order, factors } = factorsData;
    const names = order.map((k) => factors[k].name);
    const label = shortDate(newer.date) === shortDate(older.date) ? shortDateTime : shortDate;
    drawRadar($('cmp-radar'), names, [
      { label: `${label(newer.date)}（新）`, data: order.map((k) => newer.scores[k]) },
      { label: `${label(older.date)}（旧）`, data: order.map((k) => older.scores[k]) },
    ]);
    drawTrend($('trend'), dates, order.map((k) => ({ label: factors[k].name, data: list.map((r) => r.scores[k]) })));
  } else {
    drawTrend($('trend'), dates, axes.map((def, i) => ({
      label: `${def.left}（${def.leftName}）寄り`,
      data: list.map((r) => r.axes[i].leftPct),
    })));
  }

  $('cmp-newer').addEventListener('change', (e) => { cmp.newer = e.target.value; renderHistory(); });
  $('cmp-older').addEventListener('change', (e) => { cmp.older = e.target.value; renderHistory(); });
}

// ===== 画像として保存 =====
let imageURL = null;

async function saveImage() {
  const btn = $('btn-image');
  btn.disabled = true;
  try {
    const blob = await createResultImage(state.record, state.common);
    const filename = `性格診断_${state.record.kind === 'bigfive' ? 'BigFive' : state.record.code}_${shortDate(state.record.date).replace('/', '-')}.png`;
    const shared = await shareImage(blob, filename);
    if (!shared) {
      // 共有シートが使えない環境：画像を表示して長押し保存／ダウンロードしてもらう
      if (imageURL) URL.revokeObjectURL(imageURL);
      imageURL = URL.createObjectURL(blob);
      $('image-preview').src = imageURL;
      $('image-download').href = imageURL;
      $('image-download').download = filename;
      $('image-modal').hidden = false;
    }
  } catch (err) {
    alert(`画像を作れませんでした。\n${err.message}`);
  } finally {
    btn.disabled = false;
  }
}

function closeImage() {
  $('image-modal').hidden = true;
}

// ===== 表示テーマ =====
function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme;
  else root.dataset.theme = theme;
  $('btn-theme').textContent = THEME_LABELS[theme];
  $('theme-color').content = getComputedStyle(root).getPropertyValue('--bg').trim();
  redrawAll(); // グラフの色を描き直す
  if (state.test && !$('screen-quiz').hidden) updateSilhouette(); // シルエットの色も合わせる
}

function cycleTheme() {
  const next = THEMES[(THEMES.indexOf(getTheme()) + 1) % THEMES.length];
  setTheme(next);
  applyTheme(next);
}

// ===== イベント =====
$('menu').addEventListener('click', (e) => {
  const start = e.target.closest('[data-start]');
  if (start) startTest(start.dataset.start, { resume: start.dataset.resume === '1' });
  const restart = e.target.closest('[data-restart]');
  if (restart && confirm('途中までの回答を消して、最初からやり直しますか？')) startTest(restart.dataset.restart);
});
$('btn-back').addEventListener('click', goBack);
$('btn-quit').addEventListener('click', renderHome); // 回答は保存済みなので、そのままトップへ
$('btn-home').addEventListener('click', renderHome);
$('btn-retry').addEventListener('click', () => startTest(state.testId));
$('btn-image').addEventListener('click', saveImage);
$('btn-image-close').addEventListener('click', closeImage);
$('image-modal').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeImage(); });
$('btn-to-history').addEventListener('click', openHistory);
$('btn-theme').addEventListener('click', cycleTheme);

for (const tab of document.querySelectorAll('.tab')) {
  tab.addEventListener('click', () => { state.historyKind = tab.dataset.kind; renderHistory(); });
}
$('history-body').addEventListener('click', (e) => {
  const item = e.target.closest('[data-open]');
  if (item) showResult(getResult(item.dataset.open), { fromHistory: true });
});
$('btn-clear-history').addEventListener('click', () => {
  if (confirm('すべての診断結果を削除します。元に戻せません。よろしいですか？')) {
    clearHistory();
    renderHistory();
  }
});

// 下部のタブバー
async function openZukan() {
  try { renderZukan(await loadCommon()); showScreen('zukan'); } catch (err) { showLoadError(err); }
}
const TAB_ACTIONS = { home: renderHome, zukan: openZukan, compat: () => openCompat(), history: openHistory };
for (const btn of document.querySelectorAll('.tabbar button')) {
  btn.addEventListener('click', () => TAB_ACTIONS[btn.dataset.tab]());
}
// 結果画面の「新しいキャラ」から図鑑の詳細へ
$('result-discover').addEventListener('click', async (e) => {
  const t = e.target.closest('[data-entry]');
  if (t) openEntry(t.dataset.entry, await loadCommon());
});
initZukan();
initCompat();

// OSの設定が変わったとき（「自動」の場合）にグラフの色を追従させる
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(getTheme()));

applyTheme(getTheme());
renderHome();

// フレンドのURL（?friend=コード&name=名前）から開いたときは、登録画面を出す
const params = new URLSearchParams(location.search);
if (params.has('friend')) {
  const preset = { code: params.get('friend'), name: params.get('name') ?? '' };
  history.replaceState(null, '', location.pathname); // 再読み込みで何度も出ないよう、URLから消す
  openCompat().then(() => openAddFriend(preset));
}
