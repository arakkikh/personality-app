// 相性診断の画面（2人を選ぶ → 相性ランク・解説・Big Five の比較）と、フレンドの管理
import { GROUPS, TYPE_CHARACTERS, GUARDIANS, groupOf } from './characters.js';
import { compatDetail } from './compat.js';
import { GUARDIAN_ORDER, FACTOR_NAMES, poseOf } from './collection.js';
import { type16FromPcts } from './scoring.js';
import {
  latestOf, getFriends, getFriend, addFriend, renameFriend, deleteFriend, getMyName, setMyName,
} from './storage.js';
import { encodeFriendCode, decodeFriendCode, formatCode, friendURL } from './friend-code.js';
import { hydrateSprites } from './pixel-art.js';
import { drawRadar } from './charts.js';
import { escapeHTML } from './views.js';
import { $, showScreen, openSheet, closeSheet, toast, ymd } from './ui.js';
import { loadCommon, showLoadError } from './data.js';

const ALL_CODES = Object.values(GROUPS).flatMap((g) => g.types);
const pick = { a: 'me', b: null }; // 選んでいる2人（'me' / 'friend:ID' / 'type:CODE'）
let common = null;

// ===== 人の情報（自分・フレンド・タイプ指定）をそろえる =====
/** @returns {{ id, label, type16: {code, axes?}|null, bigfive: Object|null } | null} */
function person(id) {
  if (id === 'me') {
    const t = latestOf('type16');
    const b = latestOf('bigfive');
    return { id, label: getMyName() || 'あなた', type16: t ? { code: t.code, axes: t.axes } : null, bigfive: b?.scores ?? null };
  }
  if (id?.startsWith('friend:')) {
    const f = getFriend(id.slice(7));
    if (!f) return null;
    return {
      id, label: f.name,
      type16: f.type16 ? type16FromPcts(f.type16.pcts, common.axes) : null,
      bigfive: f.bigfive,
    };
  }
  if (id?.startsWith('type:')) {
    const code = id.slice(5);
    return { id, label: TYPE_CHARACTERS[code].name, type16: { code }, bigfive: null };
  }
  return null;
}

/** その人を表すキャラ（16タイプがあればそのキャラ、なければ Big Five のメインキャラ） */
function spriteOf(p) {
  if (p.type16) return { ref: `type:${p.type16.code}`, tone: GROUPS[groupOf(p.type16.code)].color };
  if (p.bigfive) {
    const k = GUARDIAN_ORDER.reduce((best, x) => (p.bigfive[x] > p.bigfive[best] ? x : best), 'E');
    return { ref: `guardian:${k}:${poseOf(p.bigfive[k])}`, tone: `var(${GUARDIANS[k].accent})` };
  }
  return null;
}

// ===== 選択肢 =====
function optionsHTML(selected) {
  const opt = (value, label) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${escapeHTML(label)}</option>`;
  const me = person('me');
  const friends = getFriends();
  return `
    ${opt('me', `自分（${me.type16?.code ?? (me.bigfive ? 'Big Five' : '結果なし')}）`)}
    ${friends.length ? `<optgroup label="フレンド">${friends.map((f) => opt(`friend:${f.id}`, `${f.name}（${f.type16?.code ?? 'Big Five'}）`)).join('')}</optgroup>` : ''}
    <optgroup label="タイプを指定">${ALL_CODES.map((c) => opt(`type:${c}`, `${c}　${TYPE_CHARACTERS[c].name}`)).join('')}</optgroup>`;
}

// ===== 相性の表示 =====
function renderResult() {
  const A = person(pick.a);
  const B = person(pick.b);
  const box = $('compat-result');
  if (!A || !B) { box.innerHTML = ''; return; }
  const sa = spriteOf(A);
  const sb = spriteOf(B);
  const fighter = (p, s, side) => `
    <div class="duo-side ${side}" style="--tone:${s?.tone ?? 'var(--line)'}">
      <div class="stage">${s ? `<canvas data-sprite="${s.ref}" aria-label="${escapeHTML(p.label)}のキャラ"></canvas>` : '<span class="duo-empty">？</span>'}</div>
      <div class="duo-name">${escapeHTML(p.label)}</div>
      <div class="duo-code num">${p.type16?.code ?? (p.bigfive ? 'Big Five のみ' : '結果なし')}</div>
    </div>`;

  let typeHTML;
  let rankHTML = '<div class="duo-vs">VS</div>';
  if (A.type16 && B.type16) {
    const d = compatDetail(A.type16.code, B.type16.code);
    const list = (arr) => `<ul class="list">${arr.map((x) => `<li>${escapeHTML(x)}</li>`).join('')}</ul>`;
    rankHTML = `
      <div class="duo-rank rank-${d.rank}">
        <span class="rank-label">相性</span>
        <b>${d.label}</b>
        <span class="rank-stars" aria-label="4段階中${d.stars}">${'★'.repeat(d.stars)}<span>${'★'.repeat(4 - d.stars)}</span></span>
      </div>`;
    typeHTML = `
      <p class="bubble duo-summary reveal" style="--d:.5s">${escapeHTML(d.summary)}</p>
      <h3 class="section-h reveal" style="--d:.6s">うまくいくポイント</h3>
      <article class="card reveal" style="--d:.65s">${list(d.goods)}</article>
      <h3 class="section-h reveal" style="--d:.7s">すれ違いやすいポイント</h3>
      <article class="card reveal" style="--d:.75s">${list(d.rubs)}</article>
      <h3 class="section-h reveal" style="--d:.8s">おすすめの過ごし方</h3>
      <article class="card reveal" style="--d:.85s">${list(d.activities)}</article>`;
  } else {
    typeHTML = `<p class="hint">2人とも16タイプの結果があると、相性ランクと解説が表示されます。</p>`;
  }

  box.innerHTML = `
    <article class="card duo">
      ${fighter(A, sa, 'left')}
      ${rankHTML}
      ${fighter(B, sb, 'right')}
    </article>
    ${typeHTML}
    ${bigFiveHTML(A, B)}`;
  hydrateSprites(box);
  if (A.bigfive && B.bigfive) {
    const order = common.factorsData.order;
    drawRadar($('compat-radar'), order.map((k) => common.factorsData.factors[k].name), [
      { label: A.label, data: order.map((k) => A.bigfive[k]) },
      { label: B.label, data: order.map((k) => B.bigfive[k]) },
    ]);
  }
}

// Big Five：差が小さい因子＝似ている、大きい因子＝違う
const DIFF_TIPS = {
  E: '会う頻度やにぎやかさの好みが違うかも。誘う役と休む役を、交代でどうぞ。',
  A: '意見の伝え方に差が出やすい組み合わせ。率直さとやさしさ、どちらも大事な持ち味です。',
  C: '段取りへのこだわりが違います。役割を先に決めておくと、ぶつかりにくくなります。',
  S: '不安の感じ方が違います。落ち着いている側が、そっと支えてあげて。',
  O: '新しいもの好きと、定番好き。行き先を交互に選ぶと、どちらも楽しめます。',
};
function bigFiveHTML(A, B) {
  if (!(A.bigfive && B.bigfive)) {
    return '<p class="hint">2人とも Big Five の結果があると、5つの因子を重ねて比べられます。</p>';
  }
  const order = common.factorsData.order;
  const diffs = order.map((k) => ({ k, a: A.bigfive[k], b: B.bigfive[k], d: Math.abs(A.bigfive[k] - B.bigfive[k]) }));
  const similarity = Math.round(100 - diffs.reduce((s, x) => s + x.d, 0) / diffs.length);
  const row = (x) => `<span class="nw">${escapeHTML(FACTOR_NAMES[x.k])}</span> <span class="num muted">${x.a} / ${x.b}</span>`;
  const similar = diffs.filter((x) => x.d < 15);
  const different = diffs.filter((x) => x.d >= 30);
  return `
    <h3 class="section-h reveal" style="--d:.9s">Big Five で比べる</h3>
    <article class="card reveal" style="--d:.95s">
      <div class="chart-box chart-plain"><canvas id="compat-radar" role="img" aria-label="2人の Big Five を重ねたレーダーチャート"></canvas></div>
      <div class="match-nums one"><div><span class="match-big">${similarity}<small>%</small></span><span class="match-label">スコアの近さ</span></div></div>
      <h4 class="sub-h">似ている因子 <small class="muted">（差が15点未満）</small></h4>
      ${similar.length
        ? `<ul class="list">${similar.map((x) => `<li>${row(x)}：感じ方が近く、説明しなくても通じやすい部分です。</li>`).join('')}</ul>`
        : '<p class="hint">ほぼ同じ因子はありませんでした。</p>'}
      <h4 class="sub-h">違う因子 <small class="muted">（差が30点以上）</small></h4>
      ${different.length
        ? `<ul class="list">${different.map((x) => `<li>${row(x)}：${escapeHTML(DIFF_TIPS[x.k])}</li>`).join('')}</ul>`
        : '<p class="hint">大きく違う因子はありませんでした。</p>'}
      <p class="hint">数字は「${escapeHTML(A.label)} / ${escapeHTML(B.label)}」の順です。</p>
    </article>`;
}

// ===== フレンド一覧 =====
function renderFriends() {
  const friends = getFriends();
  $('friends-list').innerHTML = friends.length
    ? friends.map((f) => {
      const p = person(`friend:${f.id}`);
      const s = spriteOf(p);
      return `
        <div class="friend-row" style="--tone:${s?.tone ?? 'var(--line)'}">
          <span class="h-icon">${s ? `<canvas data-sprite="${s.ref}" data-still></canvas>` : ''}</span>
          <span class="h-main">
            <span class="h-title">${escapeHTML(f.name)}</span>
            <span class="h-meta"><b class="h-code">${f.type16 ? p.type16.code : ''}</b>${f.type16 && f.bigfive ? '・' : ''}${f.bigfive ? 'Big Five' : ''}　${ymd(f.addedAt)}に登録</span>
          </span>
          <span class="friend-actions">
            <button class="chip-btn primary" type="button" data-compat="${f.id}">相性</button>
            <button class="chip-btn" type="button" data-rename="${f.id}" aria-label="${escapeHTML(f.name)}の名前を変える">名前</button>
            <button class="chip-btn danger" type="button" data-delete="${f.id}" aria-label="${escapeHTML(f.name)}を削除">削除</button>
          </span>
        </div>`;
    }).join('')
    : '<p class="empty">まだフレンドはいません。<br>コードやURLをもらったら、ここに登録できます。</p>';
  hydrateSprites($('friends-list'));
}

// ===== 画面を開く =====
/** @param {{a?: string, b?: string}} sel 選ぶ2人 */
export async function openCompat(sel = {}) {
  try { common = await loadCommon(); } catch (err) { showLoadError(err); return; }
  if (sel.a) pick.a = sel.a;
  if (sel.b) pick.b = sel.b;
  if (!person(pick.a)) pick.a = 'me';
  if (!person(pick.b)) pick.b = getFriends()[0] ? `friend:${getFriends()[0].id}` : 'type:ENFP';
  $('compat-a').innerHTML = optionsHTML(pick.a);
  $('compat-b').innerHTML = optionsHTML(pick.b);
  showScreen('compat');
  renderResult();
  renderFriends();
}

// ===== 共有シート =====
function myCodeData() {
  const t = latestOf('type16');
  const b = latestOf('bigfive');
  return {
    type16: t ? { pcts: t.axes.map((a) => a.leftPct) } : null,
    bigfive: b ? Object.fromEntries(GUARDIAN_ORDER.map((k) => [k, b.scores[k]])) : null,
  };
}

function openShareSheet() {
  const code = encodeFriendCode(myCodeData());
  if (!code) {
    openSheet('自分のコードを共有', `
      <p class="body-text">まだ診断結果がありません。16タイプか Big Five の診断を受けると、フレンドコードを作れます。</p>
      <button class="btn-primary" type="button" data-close>閉じる</button>`);
    return;
  }
  const body = openSheet('自分のコードを共有', `
    <p class="hint" style="margin-top:0">最新の16タイプと Big Five の結果が入ります。相手がこのURLを開くか、コードを入力すると登録できます。</p>
    <label class="field">相手に表示する名前（なくてもかまいません）
      <input id="share-name" type="text" maxlength="16" autocomplete="nickname" value="${escapeHTML(getMyName())}" placeholder="例：たろう">
    </label>
    <div class="code-box"><span class="code-label">フレンドコード</span><b class="num" id="share-code">${formatCode(code)}</b></div>
    <button id="btn-share-url" class="btn-primary" type="button">URLを共有する</button>
    <button id="btn-copy-code" class="btn-secondary" type="button">コードをコピー</button>
    <button class="btn-text sheet-close" type="button" data-close>閉じる</button>`);
  const nameInput = body.querySelector('#share-name');
  const url = () => friendURL(code, nameInput.value.trim());
  nameInput.addEventListener('change', () => setMyName(nameInput.value.trim()));
  body.querySelector('#btn-share-url').addEventListener('click', async () => {
    setMyName(nameInput.value.trim());
    const text = '性格診断のフレンドコードです。開くと相性を見られます。';
    if (navigator.share) {
      try { await navigator.share({ title: '性格診断のフレンドコード', text, url: url() }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    await copy(url(), 'URLをコピーしました');
  });
  body.querySelector('#btn-copy-code').addEventListener('click', () => copy(formatCode(code), 'コードをコピーしました'));
}

async function copy(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    prompt('コピーできませんでした。下の文字を長押ししてコピーしてください。', text);
  }
}

// ===== フレンドの登録 =====
/** @param {{code?: string, name?: string}} preset URLから開いたときの値 */
export async function openAddFriend(preset = {}) {
  try { common = await loadCommon(); } catch (err) { showLoadError(err); return; }
  const body = openSheet('フレンドを登録', `
    <label class="field">フレンドコード
      <input id="add-code" type="text" inputmode="latin" autocapitalize="characters" autocomplete="off" spellcheck="false"
        placeholder="例：A230-H1E2-…" value="${escapeHTML(preset.code ? formatCode(preset.code.toUpperCase().replace(/[^0-9A-Z]/g, '')) : '')}">
    </label>
    <div id="add-preview" class="add-preview"></div>
    <label class="field">名前
      <input id="add-name" type="text" maxlength="16" placeholder="例：はなこ" value="${escapeHTML(preset.name ?? '')}">
    </label>
    <button id="btn-add-save" class="btn-primary" type="button" disabled>登録する</button>
    <button class="btn-text sheet-close" type="button" data-close>やめる</button>`);
  const codeInput = body.querySelector('#add-code');
  const nameInput = body.querySelector('#add-name');
  const save = body.querySelector('#btn-add-save');
  let decoded = null;
  const update = () => {
    decoded = decodeFriendCode(codeInput.value);
    const preview = body.querySelector('#add-preview');
    if (!codeInput.value.trim()) preview.innerHTML = '';
    else if (!decoded) preview.innerHTML = '<p class="field-error">コードを読み取れません。文字の打ち間違いがないか確認してください。</p>';
    else {
      const p = { label: '', type16: decoded.type16 ? type16FromPcts(decoded.type16.pcts, common.axes) : null, bigfive: decoded.bigfive };
      const s = spriteOf(p);
      preview.innerHTML = `
        <div class="friend-row" style="--tone:${s.tone}">
          <span class="h-icon"><canvas data-sprite="${s.ref}"></canvas></span>
          <span class="h-main"><span class="h-title">${p.type16 ? `${p.type16.code}　${escapeHTML(TYPE_CHARACTERS[p.type16.code].name)}` : 'Big Five の結果'}</span>
          <span class="h-meta">${[p.type16 && '16タイプ', p.bigfive && 'Big Five'].filter(Boolean).join('・')}の結果が入っています</span></span>
        </div>`;
      hydrateSprites(preview);
    }
    save.disabled = !(decoded && nameInput.value.trim());
  };
  codeInput.addEventListener('input', update);
  nameInput.addEventListener('input', update);
  update();
  (preset.code ? nameInput : codeInput).focus();
  save.addEventListener('click', () => {
    if (!decoded) return;
    const p = { type16: decoded.type16 ? type16FromPcts(decoded.type16.pcts, common.axes) : null };
    const friend = addFriend({
      name: nameInput.value.trim(),
      type16: decoded.type16 ? { code: p.type16.code, pcts: decoded.type16.pcts } : null,
      bigfive: decoded.bigfive,
    });
    closeSheet();
    toast(`${friend.name}さんを登録しました。図鑑にも反映されます`);
    openCompat({ a: 'me', b: `friend:${friend.id}` });
  });
}

function openRename(id) {
  const f = getFriend(id);
  if (!f) return;
  const body = openSheet('名前を変える', `
    <label class="field">名前
      <input id="rename-input" type="text" maxlength="16" value="${escapeHTML(f.name)}">
    </label>
    <button id="btn-rename-save" class="btn-primary" type="button">保存する</button>
    <button class="btn-text sheet-close" type="button" data-close>やめる</button>`);
  const input = body.querySelector('#rename-input');
  input.focus();
  body.querySelector('#btn-rename-save').addEventListener('click', () => {
    const name = input.value.trim();
    if (!name) { input.focus(); return; }
    renameFriend(id, name);
    closeSheet();
    openCompat();
  });
}

// ===== イベント =====
export function initCompat() {
  $('compat-a').addEventListener('change', (e) => { pick.a = e.target.value; renderResult(); });
  $('compat-b').addEventListener('change', (e) => { pick.b = e.target.value; renderResult(); });
  $('btn-compat-swap').addEventListener('click', () => {
    [pick.a, pick.b] = [pick.b, pick.a];
    $('compat-a').value = pick.a;
    $('compat-b').value = pick.b;
    renderResult();
  });
  $('btn-share-code').addEventListener('click', openShareSheet);
  $('btn-add-friend').addEventListener('click', () => openAddFriend());
  $('friends-list').addEventListener('click', (e) => {
    const c = e.target.closest('[data-compat]');
    if (c) { openCompat({ a: 'me', b: `friend:${c.dataset.compat}` }); return; }
    const r = e.target.closest('[data-rename]');
    if (r) { openRename(r.dataset.rename); return; }
    const d = e.target.closest('[data-delete]');
    if (d) {
      const f = getFriend(d.dataset.delete);
      if (f && confirm(`${f.name}さんをフレンドから削除しますか？\n（図鑑の発見済みからも外れることがあります）`)) {
        deleteFriend(f.id);
        openCompat();
      }
    }
  });
  $('sheet').addEventListener('click', (e) => {
    if (e.target === e.currentTarget || e.target.closest('[data-close]')) closeSheet();
  });
}
