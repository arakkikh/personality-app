// 採点ロジック（画面処理とは切り離し、単体で確認できるようにしている）

/**
 * 1つの回答を採点用の値に変換する。逆転項目は (scale + 1 - 回答) にする。
 * 例：7段階で回答7 → 逆転項目なら1
 */
export function itemValue(answer, reverse, scale) {
  return reverse ? scale + 1 - answer : answer;
}

/**
 * Big Five の採点。
 * @param {Array} items   質問データ（factor, reverse を持つ）
 * @param {Object} answers 質問ID → 回答（1〜scale）
 * @param {number} scale  段階数（7）
 * @returns {Object} 因子 → { mean: 平均（1〜scale）, score: 0〜100 }
 */
export function scoreBigFive(items, answers, scale) {
  const sums = {};
  for (const item of items) {
    const a = answers[item.id];
    if (a == null) continue; // 未回答は除外
    const s = (sums[item.factor] ??= { total: 0, count: 0 });
    s.total += itemValue(a, item.reverse, scale);
    s.count += 1;
  }
  const result = {};
  for (const [factor, { total, count }] of Object.entries(sums)) {
    const mean = total / count;
    result[factor] = {
      mean,
      score: Math.round(((mean - 1) / (scale - 1)) * 100),
    };
  }
  return result;
}

/**
 * 点数を「高め／中間／低め」に分類する。境界値は bigfive-factors.json の levels で決める。
 * @returns {'high'|'mid'|'low'}
 */
export function levelOf(score, levels) {
  if (score >= levels.high.min) return 'high';
  if (score <= levels.low.max) return 'low';
  return 'mid';
}

// ===== 16タイプ（MBTI風） =====

/**
 * 1つの軸の結果をつくる。leftPct は左の極（E/S/T/J）寄りの割合（0〜100）。
 * ちょうど50%のときは「バランス型」とし、文字は右の極（I/N/F/P）を表示する。
 */
function buildAxis(def, leftPct, lean) {
  const balanced = lean === 0;
  return {
    id: def.id,
    left: def.left,
    right: def.right,
    leftName: def.leftName,
    rightName: def.rightName,
    leftPct,
    rightPct: 100 - leftPct,
    letter: lean > 0 ? def.left : def.right,
    balanced,
  };
}

const codeOf = (axes) => axes.map((a) => a.letter).join('');

/**
 * 16タイプ診断の採点。
 * 回答（1〜scale）を中央0の値（7段階なら -3〜+3）にし、
 * 左の極寄りの文はそのまま、右の極寄りの文は符号を反転して軸ごとに合計する。
 * 合計を -最大〜+最大 → 0〜100% に換算する。
 */
export function scoreType16(test, answers) {
  const { axes: defs, items, scale } = test;
  const center = (scale + 1) / 2;
  const half = (scale - 1) / 2;
  const axes = defs.map((def) => {
    let sum = 0;
    let count = 0;
    for (const item of items) {
      if (item.axis !== def.id) continue;
      const a = answers[item.id];
      if (a == null) continue;
      const c = a - center;
      sum += item.pole === def.left ? c : -c;
      count += 1;
    }
    const max = count * half || 1;
    const leftPct = Math.round(50 + (sum / max) * 50);
    return buildAxis(def, leftPct, Math.sign(sum));
  });
  return { code: codeOf(axes), axes };
}

/**
 * Big Five の点数から、近い16タイプを推定する。
 * 対応（McCrae & Costa, 1989 の知見に基づく）：
 *   外向性 → E、開放性 → N、協調性 → F、誠実性 → J。情緒安定性は使わない。
 * @param {Object} scores 因子 → 0〜100
 * @param {Array} defs 軸の定義（type16-questions.json の axes）
 */
export function estimateTypeFromBigFive(scores, defs) {
  const leftPctById = {
    EI: scores.E,        // 外向性が高い → E寄り
    SN: 100 - scores.O,  // 開放性が高い → N寄り
    TF: 100 - scores.A,  // 協調性が高い → F寄り
    JP: scores.C,        // 誠実性が高い → J寄り
  };
  const axes = defs.map((def) => {
    const leftPct = leftPctById[def.id];
    return buildAxis(def, leftPct, Math.sign(leftPct - 50));
  });
  return { code: codeOf(axes), axes };
}

/**
 * 4軸の％（E/S/T/J 寄りの割合）から、タイプの結果を組み立て直す。
 * フレンドコードから復元するときに使う（50%ちょうどはバランス型として I/N/F/P 側）。
 */
export function type16FromPcts(pcts, defs) {
  const axes = defs.map((def, i) => buildAxis(def, pcts[i], Math.sign(pcts[i] - 50)));
  return { code: codeOf(axes), axes };
}

/**
 * 2つのタイプ結果の一致度。
 * - matches: 4文字のうち一致した数
 * - similarity: 軸ごとの％の差の平均を 100 から引いたもの（0〜100）
 */
export function compareTypes(a, b) {
  let matches = 0;
  let diff = 0;
  for (let i = 0; i < a.axes.length; i++) {
    if (a.axes[i].letter === b.axes[i].letter) matches += 1;
    diff += Math.abs(a.axes[i].leftPct - b.axes[i].leftPct);
  }
  return { matches, total: a.axes.length, similarity: Math.round(100 - diff / a.axes.length) };
}
