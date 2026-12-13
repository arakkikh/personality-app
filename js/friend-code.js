// フレンドコード：結果を短い文字列にして、URL のパラメータで受け渡す（サーバーは使わない）
//
// 形式（英数字・大文字小文字は区別しない）
//   1文字目   … 中身の種類　A＝16タイプ＋Big Five / T＝16タイプのみ / B＝Big Fiveのみ
//   続き      … 数値（0〜100）を1つにつき2文字の36進数で並べる
//               16タイプ：4軸の E/S/T/J 寄りの％ ×4、Big Five：E A C S O の点数 ×5
//   最後の1文字 … 打ち間違いを見つけるための確認用の文字
//   表示するときは、読みやすいよう4文字ごとに「-」を入れる

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BF_KEYS = ['E', 'A', 'C', 'S', 'O'];

const enc = (n) => DIGITS[Math.floor(n / 36)] + DIGITS[n % 36];
// 確認用の文字：位置ごとの重みを 36 と互いに素な数にして、どの1文字の打ち間違いも見つけられるようにする
const WEIGHTS = [1, 5, 7, 11, 13, 17, 19, 23, 25, 29, 31, 35];
const checkChar = (body) =>
  DIGITS[[...body].reduce((sum, ch, i) => sum + DIGITS.indexOf(ch) * WEIGHTS[i % WEIGHTS.length], 0) % 36];

/**
 * @param {{ type16?: { pcts: number[] }, bigfive?: Object }} data
 * @returns {string|null} どちらの結果もなければ null
 */
export function encodeFriendCode({ type16, bigfive }) {
  if (!type16 && !bigfive) return null;
  const head = type16 && bigfive ? 'A' : type16 ? 'T' : 'B';
  let body = head;
  if (type16) body += type16.pcts.map(enc).join('');
  if (bigfive) body += BF_KEYS.map((k) => enc(bigfive[k])).join('');
  return body + checkChar(body);
}

/**
 * コードを読み取る。読めないときは null。
 * @returns {{ type16: { pcts: number[] } | null, bigfive: Object | null } | null}
 */
export function decodeFriendCode(input) {
  const code = String(input).toUpperCase().replace(/[^0-9A-Z]/g, ''); // 区切りの「-」や空白を除く
  const head = code[0];
  const lengths = { A: 1 + 8 + 10 + 1, T: 1 + 8 + 1, B: 1 + 10 + 1 };
  if (!lengths[head] || code.length !== lengths[head]) return null;
  const body = code.slice(0, -1);
  if (checkChar(body) !== code.at(-1)) return null;

  const nums = [];
  for (let i = 1; i < body.length; i += 2) {
    const n = DIGITS.indexOf(body[i]) * 36 + DIGITS.indexOf(body[i + 1]);
    if (n > 100) return null;
    nums.push(n);
  }
  const type16 = head === 'B' ? null : { pcts: nums.slice(0, 4) };
  const bf = head === 'T' ? null : nums.slice(head === 'A' ? 4 : 0);
  const bigfive = bf ? Object.fromEntries(BF_KEYS.map((k, i) => [k, bf[i]])) : null;
  return { type16, bigfive };
}

/** 表示用：4文字ごとに「-」で区切る */
export const formatCode = (code) => code.match(/.{1,4}/g).join('-');

/** 共有用の URL（このページの URL に ?friend=コード&name=名前 を付ける） */
export function friendURL(code, name) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('friend', code);
  if (name) url.searchParams.set('name', name);
  return url.toString();
}
