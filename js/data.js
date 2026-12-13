// 質問・解説データ（JSON）の読み込み
let common = null;

export async function loadJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path} を読み込めませんでした（${res.status}）`);
  return res.json();
}

/** 結果表示・図鑑・相性で使う共通データ（因子の解説・16タイプの解説・軸の定義）。最初の1回だけ読み込む */
export async function loadCommon() {
  if (common) return common;
  const [factorsData, type16Test, typesData] = await Promise.all([
    loadJSON('data/bigfive-factors.json'),
    loadJSON('data/type16-questions.json'),
    loadJSON('data/type16-types.json'),
  ]);
  common = { factorsData, axes: type16Test.axes, types: typesData.types };
  return common;
}

export function showLoadError(err) {
  alert(`読み込みに失敗しました。\n${err.message}\n\nローカルで確認する場合は、簡易サーバー経由で開いてください。`);
}
