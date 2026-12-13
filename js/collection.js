// キャラクター図鑑：全26体の一覧と「発見済み」の判定
// 発見済みかどうかは保存せず、履歴とフレンドから毎回計算する（過去の結果もさかのぼって反映される）
import { GROUPS, TYPE_CHARACTERS, GUARDIANS } from './characters.js';

export const GUARDIAN_ORDER = ['E', 'A', 'C', 'S', 'O'];
export const FACTOR_NAMES = { E: '外向性', A: '協調性', C: '誠実性', S: '情緒安定性', O: '開放性' };

/** 守護キャラの姿：50点以上なら「高い」 */
export const poseOf = (score) => (score >= 50 ? 'high' : 'low');

/**
 * 図鑑の全エントリー（16タイプ → 守護キャラの順）
 * id は pixel-art.js の resolveSprite() にそのまま渡せる形（'type:INTJ' / 'guardian:E:high'）
 */
export const ENTRIES = [
  ...Object.entries(GROUPS).flatMap(([gKey, g]) => g.types.map((code) => ({
    id: `type:${code}`, kind: 'type', code, group: gKey, tone: g.color, name: TYPE_CHARACTERS[code].name,
  }))),
  ...GUARDIAN_ORDER.flatMap((key) => ['high', 'low'].map((pose) => ({
    id: `guardian:${key}:${pose}`, kind: 'guardian', key, pose, group: 'GD',
    tone: `var(${GUARDIANS[key].accent})`, name: GUARDIANS[key].name,
  }))),
];

/** 図鑑のグループ（達成度の表示用） */
export const SECTIONS = [
  ...Object.entries(GROUPS).map(([key, g]) => ({ key, label: g.name, short: key, tone: g.color })),
  { key: 'GD', label: '守護キャラ', short: '守護', tone: 'var(--accent)' },
];

/**
 * 発見済みのキャラを求める。
 * @returns {Map<string, { date: string, source: string }>} id → 初めて発見した日時ときっかけ
 */
export function discoveredMap(history, friends) {
  const found = new Map();
  const mark = (id, date, source) => {
    const prev = found.get(id);
    if (!prev || date < prev.date) found.set(id, { date, source });
  };
  const markBigFive = (scores, date, source) => {
    for (const k of GUARDIAN_ORDER) if (scores[k] != null) mark(`guardian:${k}:${poseOf(scores[k])}`, date, source);
  };
  for (const r of history) {
    if (r.kind === 'type16') mark(`type:${r.code}`, r.date, '自分の診断');
    else markBigFive(r.scores, r.date, '自分の診断');
  }
  for (const f of friends) {
    const source = `フレンド「${f.name}」`;
    if (f.type16) mark(`type:${f.type16.code}`, f.addedAt, source);
    if (f.bigfive) markBigFive(f.bigfive, f.addedAt, source);
  }
  return found;
}

/** 未発見のキャラに出すヒント */
const GROUP_HINTS = {
  NT: '直観（N）と思考（T）が強い人のところに現れるらしい',
  NF: '直観（N）と感情（F）が強い人のところに現れるらしい',
  SJ: '感覚（S）と計画（J）が強い人のところに現れるらしい',
  SP: '感覚（S）と柔軟（P）が強い人のところに現れるらしい',
};
export function hintOf(entry) {
  if (entry.kind === 'type') return `16タイプ診断で出会えるキャラ。${GROUP_HINTS[entry.group]}。`;
  return `Big Five で${FACTOR_NAMES[entry.key]}が${entry.pose === 'high' ? '50点以上' : '50点未満'}だと出会えるキャラ。`;
}
