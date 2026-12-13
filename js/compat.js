// 16タイプ同士の相性（遊びの目安。科学的な根拠はありません）
//
// 【ルール】4つの軸ごとに点を足し、0〜5点でランクを決める
//   S/N が同じ … +2（ものの見方が近く、話がかみ合う）
//   T/F が同じ … +1（判断の基準が近い）
//   E/I が違う … +1（話す役・聞く役でペースを補い合える）
//   J/P が違う … +1（計画役・臨機応変役で役割分担しやすい）
//   4〜5点＝最高 / 3点＝良い / 2点＝普通 / 0〜1点＝刺激的
// どのタイプから見ても、相手16タイプが 最高4・良い4・普通4・刺激的4 に分かれる。
//
// 特別な組み合わせは、下の OVERRIDES で上書きできる（ランク・ひとことの片方だけでもよい）。

export const RANKS = {
  best: { label: '最高', stars: 4, summary: 'おたがいの足りないところを自然に補い合える、名コンビの相性。' },
  good: { label: '良い', stars: 3, summary: '価値観が近く、一緒にいて居心地のいい相性。' },
  normal: { label: '普通', stars: 2, summary: '似ているところと違うところが半々。知るほど深まっていく相性。' },
  spark: { label: '刺激的', stars: 1, summary: '考え方の違いが多いぶん、新しい発見をくれる相性。違いを面白がるのがコツ。' },
};
export const RANK_ORDER = ['best', 'good', 'normal', 'spark'];

/**
 * 特別な組み合わせ。キーはタイプコードをアルファベット順に並べて「×」でつなぐ。
 * 例：'ENFP×INTJ': { rank: 'best', summary: '…' }
 */
const OVERRIDES = {
  'ENFP×INTJ': { summary: 'ひらめきの花火と、未来の設計図。夢を語る人と形にする人の、名コンビ。' },
  'ESTP×ISFJ': { summary: '飛び出す人と、帰りを待つ人。ペースは正反対でも、おたがいが安心できる場所になれる。' },
};

// 軸ごとの文章：うまくいくポイント（good）と、すれ違いやすいポイント（rub）
// same.X … 2人ともX、diff … 2人が違うとき
const AXIS_TEXTS = {
  SN: {
    same: {
      N: { good: '将来の夢やアイデアの話で、どこまでも盛り上がれる。', rub: '2人とも話が飛びがちで、具体的な段取りが後回しになりやすい。' },
      S: { good: '目の前の出来事や体験の話で、自然と会話がはずむ。', rub: 'いつもの楽しみ方に落ち着いて、新しい刺激が少なくなりがち。' },
    },
    diff: {
      good: '夢を描く人と、それを形にする人。アイデアが現実になる組み合わせ。',
      rub: '話の抽象度が合わず「で、結局どうするの？」「それって何の役に立つの？」とすれ違いやすい。たとえ話と具体例をセットで話すと伝わりやすい。',
    },
  },
  TF: {
    same: {
      T: { good: '筋の通った話し合いができて、決めごとがスムーズ。', rub: 'どちらも気持ちを言葉にしないので、寂しさに気づきにくい。たまには「ありがとう」を声に出して。' },
      F: { good: '気持ちを大切にする者同士、そばにいるだけで安心できる。', rub: 'おたがいに気をつかいすぎて、言いたいことを飲みこみがち。' },
    },
    diff: {
      good: '理屈と気持ち、両方の目線で考えられる。迷ったときに頼りになるペア。',
      rub: '率直なひと言が冷たく、気づかいがまわりくどく感じることも。言い方より「伝えたい中身」を受け取ろう。',
    },
  },
  EI: {
    same: {
      E: { good: '一緒に出かけると、楽しさがどんどん大きくなる。', rub: 'どちらも話したくて、聞き役が不在になりがち。' },
      I: { good: '会話がなくても気まずくならない、静かで心地いい関係。', rub: 'どちらも自分から誘わないので、気づけば間があいてしまう。' },
    },
    diff: {
      good: '話す役と聞く役が自然に分かれて、会話のバランスがいい。',
      rub: '会いたい頻度や、にぎやかさの好みがずれやすい。ひとりの時間を「嫌われた」と受け取らないで。',
    },
  },
  JP: {
    same: {
      J: { good: '約束や段取りの感覚が合って、予定がきっちり進む。', rub: 'どちらも計画を譲らず、主導権の取り合いになることも。' },
      P: { good: '思いつきの寄り道を、一緒に楽しめる。', rub: 'どちらも決めないので、予定が流れがち。締め切りだけは一緒に決めよう。' },
    },
    diff: {
      good: '計画役と臨機応変役で、旅も仕事も回っていく。',
      rub: '予定を決めたい人と、その場で決めたい人で、もやっとしがち。「ここまでは決める」の線を一緒に引こう。',
    },
  },
};

// おすすめの過ごし方（2人の組み合わせで選ぶ）
const ACTIVITIES = {
  EI: { EE: 'にぎやかなイベントやフェスに、2人で飛びこむ', II: 'カフェや家で、本や映画をゆっくり楽しむ', mix: '少人数の食事会。誘うのは外向派、お店選びは内向派で' },
  SN: { NN: '美術館や星空の下で、未来の話をする', SS: '料理や手づくり体験など、手を動かして楽しむ', mix: '旅行の計画。行き先のアイデアは直観派、手配は感覚派にまかせる' },
  JP: { JJ: '予定をしっかり組んだ日帰り旅行', PP: '行き先を決めずに、気の向くまま街歩き', mix: '大まかな予定だけ決めて、あとは自由行動' },
};

const AXIS_INDEX = { EI: 0, SN: 1, TF: 2, JP: 3 };
const pairKey = (a, b) => [a, b].sort().join('×');

/** 相性の点数（0〜5）と、軸ごとの一致 */
export function compatScore(a, b) {
  const same = (axis) => a[AXIS_INDEX[axis]] === b[AXIS_INDEX[axis]];
  const points = {
    SN: same('SN') ? 2 : 0,
    TF: same('TF') ? 1 : 0,
    EI: same('EI') ? 0 : 1,
    JP: same('JP') ? 0 : 1,
  };
  return { score: points.SN + points.TF + points.EI + points.JP, points, same };
}

const rankOfScore = (score) => (score >= 4 ? 'best' : score === 3 ? 'good' : score === 2 ? 'normal' : 'spark');

/** 相性ランクだけを求める（図鑑の一覧などで使う） */
export function compatRank(a, b) {
  return OVERRIDES[pairKey(a, b)]?.rank ?? rankOfScore(compatScore(a, b).score);
}

/** 指定したランクの相手タイプ（自分自身も含む） */
export function partnersOf(code, rank, allCodes) {
  return allCodes.filter((c) => compatRank(code, c) === rank);
}

/**
 * 相性の詳しい結果
 * @returns {{ rank, label, stars, score, summary, goods: string[], rubs: string[], activities: string[] }}
 */
export function compatDetail(a, b) {
  const { score, points, same } = compatScore(a, b);
  const over = OVERRIDES[pairKey(a, b)] ?? {};
  const rank = over.rank ?? rankOfScore(score);
  const letter = (axis, code) => code[AXIS_INDEX[axis]];

  // 点が入った軸を「うまくいく」、入らなかった軸を「すれ違いやすい」の先頭に並べる
  const axes = ['SN', 'TF', 'EI', 'JP'];
  const textOf = (axis) => (same(axis) ? AXIS_TEXTS[axis].same[letter(axis, a)] : AXIS_TEXTS[axis].diff);
  const scored = axes.filter((x) => points[x] > 0);
  const unscored = axes.filter((x) => points[x] === 0);
  const goods = [...scored, ...unscored].slice(0, 3).map((x) => textOf(x).good);
  const rubs = [...unscored, ...scored].slice(0, 2).map((x) => textOf(x).rub);

  const act = (axis) => {
    const [x, y] = [letter(axis, a), letter(axis, b)];
    return x === y ? ACTIVITIES[axis][x + y] : ACTIVITIES[axis].mix;
  };
  const sameType = a === b;
  return {
    rank,
    ...RANKS[rank],
    score,
    summary: over.summary ?? (sameType
      ? '鏡のような相性。言わなくても分かり合えるけれど、弱点まで同じ。ときどき外の風を入れて。'
      : RANKS[rank].summary),
    goods,
    rubs,
    activities: [act('EI'), act('SN'), act('JP')],
  };
}
