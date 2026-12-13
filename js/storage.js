// localStorage への保存（結果の履歴・回答の途中保存・表示テーマ）
// 保存できない環境（プライベートブラウズの一部など）でも、アプリ自体は動くようにする

const PREFIX = 'personality-app:';
const HISTORY_KEY = `${PREFIX}history:v1`;
const PROGRESS_KEY = (testId) => `${PREFIX}progress:${testId}`;
const THEME_KEY = `${PREFIX}theme`;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function remove(key) {
  try { localStorage.removeItem(key); } catch { /* 何もしない */ }
}

// ===== 結果の履歴 =====

/** 履歴（古い順） */
export function getHistory() {
  return read(HISTORY_KEY, []);
}

/**
 * 結果を履歴に追加する。
 * @param {Object} record { kind: 'bigfive'|'type16', testId, title, ...結果 }
 */
export function addResult(record) {
  const history = getHistory();
  const saved = { id: `${Date.now()}`, date: new Date().toISOString(), ...record };
  history.push(saved);
  write(HISTORY_KEY, history);
  return saved;
}

export function getResult(id) {
  return getHistory().find((r) => r.id === id) ?? null;
}

export function deleteResult(id) {
  write(HISTORY_KEY, getHistory().filter((r) => r.id !== id));
}

export function clearHistory() {
  remove(HISTORY_KEY);
}

/** 指定した種類の、最新の結果（なければ null） */
export function latestOf(kind) {
  const list = getHistory().filter((r) => r.kind === kind);
  return list.length ? list[list.length - 1] : null;
}

/**
 * 指定した種類の結果のうち、日時が最も近いもの（なければ null）。
 * 履歴から過去の結果を開いたときに、比較相手を選ぶために使う。
 */
export function nearestOf(kind, isoDate) {
  const t = new Date(isoDate).getTime();
  let best = null;
  let bestDiff = Infinity;
  for (const r of getHistory()) {
    if (r.kind !== kind) continue;
    const diff = Math.abs(new Date(r.date).getTime() - t);
    if (diff <= bestDiff) { best = r; bestDiff = diff; } // 同じ差なら新しい方
  }
  return best;
}

// ===== 回答の途中保存 =====

/** @returns {{ index: number, answers: Object, savedAt: string } | null} */
export function getProgress(testId) {
  return read(PROGRESS_KEY(testId), null);
}

export function saveProgress(testId, index, answers) {
  write(PROGRESS_KEY(testId), { index, answers, savedAt: new Date().toISOString() });
}

export function clearProgress(testId) {
  remove(PROGRESS_KEY(testId));
}

// ===== 表示テーマ（'auto' | 'light' | 'dark'） =====

export function getTheme() {
  return read(THEME_KEY, 'auto');
}

export function setTheme(theme) {
  write(THEME_KEY, theme);
}

// ===== フレンド =====
// { id, name, addedAt, type16: { code, pcts: [E/S/T/J寄りの％ ×4] } | null, bigfive: { E, A, C, S, O } | null }
const FRIENDS_KEY = `${PREFIX}friends:v1`;

export function getFriends() {
  return read(FRIENDS_KEY, []);
}

export function getFriend(id) {
  return getFriends().find((f) => f.id === id) ?? null;
}

export function addFriend({ name, type16, bigfive }) {
  const list = getFriends();
  const friend = { id: `f${Date.now()}`, name, addedAt: new Date().toISOString(), type16, bigfive };
  list.push(friend);
  write(FRIENDS_KEY, list);
  return friend;
}

export function renameFriend(id, name) {
  write(FRIENDS_KEY, getFriends().map((f) => (f.id === id ? { ...f, name } : f)));
}

export function deleteFriend(id) {
  write(FRIENDS_KEY, getFriends().filter((f) => f.id !== id));
}

// ===== その他の設定 =====
const MY_NAME_KEY = `${PREFIX}my-name`;           // 共有するときに名乗る名前
const COMPLETE_KEY = `${PREFIX}complete-seen`;    // 全員集合の演出を見たか

export const getMyName = () => read(MY_NAME_KEY, '');
export const setMyName = (name) => write(MY_NAME_KEY, name);
export const getCompleteSeen = () => read(COMPLETE_KEY, false);
export const setCompleteSeen = () => write(COMPLETE_KEY, true);
