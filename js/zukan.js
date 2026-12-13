// キャラクター図鑑（一覧・キャラの詳細・コンプリート時の「全員集合」演出）
import { GROUPS, TYPE_CHARACTERS, GUARDIANS } from './characters.js';
import { ENTRIES, SECTIONS, FACTOR_NAMES, discoveredMap, hintOf } from './collection.js';
import { partnersOf } from './compat.js';
import { getHistory, getFriends, getCompleteSeen, setCompleteSeen } from './storage.js';
import { hydrateSprites } from './pixel-art.js';
import { escapeHTML } from './views.js';
import { $, showScreen, ymd } from './ui.js';
import { openCompat } from './compat-page.js';

const ALL_CODES = Object.values(GROUPS).flatMap((g) => g.types);
let common = null;

export const currentDiscovered = () => discoveredMap(getHistory(), getFriends());

// ===== 共通部品：キャラのタイル =====
function tile(entry, found, { sub = '' } = {}) {
  const label = found ? escapeHTML(entry.name) : '？？？';
  const pose = entry.kind === 'guardian' ? `${FACTOR_NAMES[entry.key].replace('情緒安定性', '情緒安定')}・${entry.pose === 'high' ? '高' : '低'}` : '';
  const small = entry.kind === 'type' ? (found ? entry.code : '') : pose; // 守護キャラは未発見でも因子名を出す
  return `
    <button class="dex-tile ${found ? '' : 'locked'}" type="button" data-entry="${entry.id}" style="--tone:${entry.tone}">
      <span class="stage"><canvas data-sprite="${entry.id}" ${found ? '' : 'data-locked'} aria-hidden="true"></canvas></span>
      <span class="dex-name">${label}</span>
      <span class="dex-sub num">${sub || small}</span>
    </button>`;
}

// ===== 一覧 =====
export function renderZukan(data) {
  common = data;
  const found = currentDiscovered();
  const total = ENTRIES.length;
  const n = ENTRIES.filter((e) => found.has(e.id)).length;
  const complete = n === total;

  const chips = SECTIONS.map((s) => {
    const list = ENTRIES.filter((e) => e.group === s.key);
    const k = list.filter((e) => found.has(e.id)).length;
    return `
      <a class="dex-chip" href="#dex-${s.key}" style="--tone:${s.tone}">
        <span class="dex-chip-name">${s.short}</span>
        <span class="num">${k}<small>/${list.length}</small></span>
        <span class="dex-chip-bar"><i style="width:${(k / list.length) * 100}%"></i></span>
      </a>`;
  }).join('');

  const sections = SECTIONS.map((s) => {
    const list = ENTRIES.filter((e) => e.group === s.key);
    const k = list.filter((e) => found.has(e.id)).length;
    const race = GROUPS[s.key]?.race;
    return `
      <section class="dex-section" id="dex-${s.key}" style="--tone:${s.tone}">
        <h3 class="section-h dex-h"><span>${escapeHTML(s.label)}${s.key !== 'GD' ? `<small>（${s.key}・${escapeHTML(race)}）</small>` : '<small>（Big Five）</small>'}</span><span class="num">${k}/${list.length}</span></h3>
        <div class="dex-grid ${s.key === 'GD' ? 'dex-grid-gd' : ''}">${list.map((e) => tile(e, found.has(e.id))).join('')}</div>
      </section>`;
  }).join('');

  $('zukan-body').innerHTML = `
    <article class="card dex-hero">
      <div class="dex-count"><span class="num">${n}</span><small class="num">/ ${total}</small></div>
      <div class="dex-count-label">コンプリート率 <b class="num">${Math.round((n / total) * 100)}%</b></div>
      <div class="dex-bar"><i style="width:${(n / total) * 100}%"></i></div>
      <p class="hint">${complete
        ? '全員そろいました！'
        : '自分の診断結果や、フレンドの結果を登録すると、キャラが発見済みになります。'}</p>
      ${complete ? '<button id="btn-gather" class="btn-secondary" type="button">全員集合を見る</button>' : ''}
    </article>
    <nav class="dex-chips" aria-label="グループ別の達成度">${chips}</nav>
    ${sections}`;
  hydrateSprites($('zukan-body'));

  if (complete && !getCompleteSeen()) {
    setCompleteSeen();
    showCelebration();
  }
}

// ===== キャラの詳細 =====
export function openEntry(id, data = common) {
  common = data;
  const entry = ENTRIES.find((e) => e.id === id);
  if (!entry) return;
  const found = currentDiscovered();
  const info = found.get(id);
  const body = $('char-body');
  $('screen-char').style.setProperty('--tone', entry.tone);

  if (!info) {
    body.innerHTML = `
      <article class="card char-hero">
        <span class="char-label">未発見</span>
        <div class="stage"><canvas data-sprite="${id}" data-locked aria-label="未発見のキャラ"></canvas></div>
        <div class="type-name">？？？</div>
        <p class="bubble">${escapeHTML(hintOf(entry))}</p>
      </article>`;
  } else if (entry.kind === 'type') {
    body.innerHTML = typeDetail(entry, info, found);
  } else {
    body.innerHTML = guardianDetail(entry, info, found);
  }
  showScreen('char');
  hydrateSprites(body);
}

const discoveredLine = (info) => `
  <article class="card dex-found">
    <span>初めて発見した日</span>
    <b class="num">${ymd(info.date)}</b>
    <small>${escapeHTML(info.source)}</small>
  </article>`;

function partnerTiles(code, rank, found) {
  return partnersOf(code, rank, ALL_CODES).map((c) => {
    const e = ENTRIES.find((x) => x.id === `type:${c}`);
    return tile(e, found.has(e.id), { sub: c === code ? '同じタイプ' : c }); // 未発見でもタイプ名は見せる
  }).join('');
}

function typeDetail(entry, info, found) {
  const c = TYPE_CHARACTERS[entry.code];
  const t = common.types[entry.code];
  const g = GROUPS[entry.group];
  return `
    <article class="card char-hero">
      <span class="char-label">${escapeHTML(g.name)}（${entry.group}）</span>
      <div class="stage"><canvas data-sprite="${entry.id}" aria-label="${escapeHTML(c.name)}"></canvas></div>
      <div class="type-code">${entry.code}</div>
      <div class="type-name">${escapeHTML(t.name)}</div>
      <div class="char-name">${escapeHTML(c.name)} ― ${escapeHTML(c.race)}</div>
      <p class="bubble">${escapeHTML(c.line)}</p>
      <dl class="traits2">
        <div><dt>得意技</dt><dd>${escapeHTML(c.skill)}</dd></div>
        <div><dt>弱点</dt><dd>${escapeHTML(c.weakness)}</dd></div>
      </dl>
    </article>

    <h3 class="section-h">性格の特徴</h3>
    <article class="card"><p class="body-text">${escapeHTML(t.description)}</p><p class="type-catch">${escapeHTML(t.catch)}</p></article>

    <h3 class="section-h">相性の良いキャラ</h3>
    <div class="dex-grid" data-pair-from="${entry.code}">${partnerTiles(entry.code, 'best', found)}</div>

    <h3 class="section-h">気をつけたいキャラ <small class="muted">（相性：刺激的）</small></h3>
    <div class="dex-grid" data-pair-from="${entry.code}">${partnerTiles(entry.code, 'spark', found)}</div>
    <p class="hint">考え方の違いが大きい相手です。ぶつかりやすいぶん、自分にない見方を教えてくれる存在でもあります。発見済みのキャラをタップすると、相性の詳しい解説を見られます。</p>

    ${discoveredLine(info)}
    <p class="notice">相性は遊びの目安で、科学的な根拠はありません。</p>`;
}

function guardianDetail(entry, info, found) {
  const g = GUARDIANS[entry.key];
  const f = common.factorsData.factors[entry.key];
  const other = ENTRIES.find((e) => e.kind === 'guardian' && e.key === entry.key && e.pose !== entry.pose);
  const poseLabel = entry.pose === 'high' ? '高い' : '低い';
  return `
    <article class="card char-hero">
      <span class="char-label">${escapeHTML(f.name)}が${poseLabel}ときの姿</span>
      <div class="stage"><canvas data-sprite="${entry.id}" aria-label="${escapeHTML(g.name)}"></canvas></div>
      <div class="type-name">${escapeHTML(g.title)} ${escapeHTML(g.name)}</div>
      <div class="char-name">Big Five ${escapeHTML(f.name)}の守護キャラ</div>
      <p class="bubble">${escapeHTML(g[entry.pose].line)}</p>
    </article>

    <h3 class="section-h">性格の特徴</h3>
    <article class="card">
      <p class="factor-summary" style="margin-top:0">${escapeHTML(f.summary)}</p>
      <div class="trait is-you"><div class="trait-h">${escapeHTML(f.name)}が${poseLabel}人の特徴</div><p>${escapeHTML(f[entry.pose])}</p></div>
    </article>

    <h3 class="section-h">対になる姿</h3>
    <div class="dex-grid">${tile(other, found.has(other.id))}</div>

    ${discoveredLine(info)}`;
}

// ===== 全員集合（コンプリート演出） =====
export function showCelebration() {
  const colors = ['#2fc6d6', '#f2709f', '#e8b840', '#f06a3c', '#8d9cff', '#00b894'];
  const confetti = Array.from({ length: 36 }, (_, i) =>
    `<i style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${((i * 0.29) % 3).toFixed(2)}s;animation-duration:${(2.6 + ((i * 7) % 10) / 10).toFixed(1)}s"></i>`).join('');
  const cast = ENTRIES.map((e, i) =>
    `<span class="gather-cell" style="--tone:${e.tone};--i:${i}"><canvas data-sprite="${e.id}" aria-label="${escapeHTML(e.name)}"></canvas></span>`).join('');
  const el = $('celebrate');
  el.innerHTML = `
    <div class="confetti" aria-hidden="true">${confetti}</div>
    <div class="gather-box">
      <p class="gather-kicker">COMPLETE!</p>
      <h2 class="gather-title">全員集合！</h2>
      <p class="gather-sub">26体すべてのキャラクターに出会いました。<br>図鑑コンプリート、おめでとうございます！</p>
      <div class="gather-grid">${cast}</div>
      <button id="btn-celebrate-close" class="btn-primary" type="button">図鑑に戻る</button>
    </div>`;
  el.hidden = false;
  hydrateSprites(el);
  $('btn-celebrate-close').addEventListener('click', () => { el.hidden = true; el.innerHTML = ''; });
}

// ===== イベント =====
export function initZukan() {
  $('zukan-body').addEventListener('click', (e) => {
    if (e.target.closest('#btn-gather')) { showCelebration(); return; }
    const t = e.target.closest('[data-entry]');
    if (t) openEntry(t.dataset.entry);
  });
  $('char-body').addEventListener('click', (e) => {
    const t = e.target.closest('[data-entry]');
    if (!t) return;
    const from = t.closest('[data-pair-from]')?.dataset.pairFrom;
    if (from) {
      // 相性の良い／気をつけたいキャラ：発見済みなら相性ページへ
      if (!t.classList.contains('locked')) openCompat({ a: `type:${from}`, b: t.dataset.entry });
      return;
    }
    openEntry(t.dataset.entry);
  });
  $('btn-char-back').addEventListener('click', () => { renderZukan(common); showScreen('zukan'); });
}
