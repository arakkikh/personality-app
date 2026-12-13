// 画面の切り替え・下部のタブバー・小さなダイアログなど、画面共通の部品
export const $ = (id) => document.getElementById(id);

// 画面 → タブバーで明るくするタブ
const TAB_OF = { home: 'home', quiz: 'home', result: 'home', zukan: 'zukan', char: 'zukan', compat: 'compat', history: 'history' };

/** 画面を切り替える（質問中はタブバーを隠す） */
export function showScreen(name, { keepScroll = false } = {}) {
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== `screen-${name}`;
  document.body.dataset.screen = name;
  for (const btn of document.querySelectorAll('.tabbar button')) {
    const active = btn.dataset.tab === TAB_OF[name];
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }
  if (!keepScroll) window.scrollTo(0, 0);
}

/**
 * 下から出るシート（フレンドの登録・名前の変更・共有など）
 * @param {string} title 見出し
 * @param {string} html 中身
 * @returns {HTMLElement} 中身の要素（ボタンのイベントを付けるのに使う）
 */
export function openSheet(title, html) {
  $('sheet-title').textContent = title;
  $('sheet-body').innerHTML = html;
  $('sheet').hidden = false;
  return $('sheet-body');
}
export function closeSheet() {
  $('sheet').hidden = true;
  $('sheet-body').innerHTML = '';
}

let toastTimer = null;
/** 画面下に短いメッセージを出す */
export function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

/** 日付（年/月/日） */
export const ymd = (iso) => new Date(iso).toLocaleDateString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric' });
