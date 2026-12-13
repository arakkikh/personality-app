# 性格診断（Big Five ＆ 16タイプ）

HTML / CSS / JavaScript だけで動く性格診断アプリです。ビルドは不要です。

- Big Five 簡易版（10問）／詳細版（50問）
- 16タイプ診断（MBTI風・40問）
- 回答の途中保存、結果の履歴と日付比較、結果画像の保存、ダークモード

> この診断は医学的診断ではなく、自己理解のための目安です。
> 16タイプ診断は独自の質問によるもので、公式MBTI®とは関係ありません。
> Big Five の質問は、パブリックドメインの IPIP（International Personality Item Pool）を参考に作った独自の日本語文です。

## ローカルで動かす

質問データを `fetch()` で読むため、`index.html` をダブルクリックで開いても動きません。簡易サーバーを使います。

```sh
cd personality-app
python3 -m http.server 8000
```

ブラウザで http://localhost:8000 を開きます。

iPhone で確認するときは、Mac と同じ Wi-Fi につなぎ、`ipconfig getifaddr en0` で調べた IP を使って
`http://<IP>:8000` を開きます。

## GitHub Pages で公開する

1. GitHub に新しいリポジトリを作り、このフォルダの中身をそのまま push する
2. リポジトリの **Settings → Pages** で、Source を「Deploy from a branch」、Branch を `main` / `(root)` にする
3. 数分後に `https://<ユーザー名>.github.io/<リポジトリ名>/` で公開される

## ファイル構成

```
index.html                 画面の骨組み
css/style.css              見た目（ライト／ダークの色もここ）
js/app.js                  画面の切り替え・診断の進行
js/scoring.js              採点（逆転項目・％換算・タイプ推定・一致度）
js/views.js                結果画面・履歴画面の組み立て
js/charts.js               グラフ（Chart.js）
js/share-image.js          結果画像の作成と共有
js/storage.js              保存（履歴・途中保存・テーマ）
data/bigfive-short.json    Big Five 簡易版の質問
data/bigfive-full.json     Big Five 詳細版の質問
data/bigfive-factors.json  5因子の名前・解説・「高め／低め」の境界
data/type16-questions.json 16タイプの質問と4つの軸
data/type16-types.json     16タイプの名前・特徴・強み・注意点・働き方
```

## 質問を追加・修正する

JSON を書き換えるだけで反映されます（JS の変更は不要）。

**Big Five**（`bigfive-short.json` / `bigfive-full.json`）

```json
{ "id": "E11", "factor": "E", "text": "質問文", "reverse": false }
```

- `factor`: `E` 外向性 / `A` 協調性 / `C` 誠実性 / `S` 情緒安定性 / `O` 開放性
- `reverse`: 当てはまるほど点数が**下がる**質問なら `true`（逆転項目）
- `id` はファイル内で重複しないようにする

**16タイプ**（`type16-questions.json`）

```json
{ "id": "EI11", "axis": "EI", "pole": "E", "text": "質問文" }
```

- `axis`: `EI` / `SN` / `TF` / `JP`
- `pole`: 当てはまるほど寄る側の文字（`EI` なら `E` か `I`）
- 各軸で、両側の質問数をそろえると偏りが出にくい

## 採点のしくみ

- 回答は7段階（1 = 全く当てはまらない 〜 7 = よく当てはまる）
- **Big Five**：逆転項目は `8 − 回答` に変換し、因子ごとの平均を `(平均 − 1) ÷ 6 × 100` で 0〜100 にする
- **16タイプ**：回答を −3〜+3 にし、左側（E/S/T/J）寄りの文はそのまま、右側寄りの文は符号を反転して合計 → 0〜100% に換算。ちょうど 50% は「バランス型」とし、文字は I/N/F/P 側で表示
- **Big Five → 16タイプの推定**：外向性→E、開放性→N、協調性→F、誠実性→J（McCrae & Costa, 1989 の知見に基づく）。情緒安定性は使わない
- **一致度**：4文字の一致数と、4軸の％の差の平均を 100 から引いた類似度

## 保存されるデータ

すべてブラウザの localStorage に保存され、外部には送信されません。
ブラウザのデータを消去すると、履歴も消えます。

## ドット絵キャラクターの編集

- キャラのデータは `js/characters.js` にまとまっています（画像ファイルは使っていません）。
- 各キャラは `pixels`（32文字 × 32行）と `palette`（文字 → 色）でできています。`.` は透明です。
- 16タイプのキャラは `TYPE_CHARACTERS`、Big Five の守護キャラは `GUARDIANS` にあります。守護キャラには、スコアが高いとき（`high`）と低いとき（`low`）の2パターンがあります。
- 全キャラの一覧は `preview.html` で確認できます（アプリからはリンクしていません）。

## 図鑑・相性診断・フレンド

- **図鑑**（`js/zukan.js`, `js/collection.js`）：発見済みかどうかは保存せず、履歴とフレンドから毎回計算します。Big Five の結果1回で、5体の守護キャラがそれぞれの姿（50点以上＝高い）で発見済みになります。
- **相性**（`js/compat.js`）：4軸のルールで計算します（S/Nが同じ +2、T/Fが同じ +1、E/Iが違う +1、J/Pが違う +1 → 4〜5点＝最高、3点＝良い、2点＝普通、0〜1点＝刺激的）。特別な組み合わせは `OVERRIDES` で上書きできます。遊びの目安で、科学的な根拠はありません。
- **フレンドコード**（`js/friend-code.js`）：最新の結果を20文字ほどの英数字にして、`?friend=コード&name=名前` のURLで渡します。サーバーは使いません。最後の1文字は打ち間違いを見つけるための確認用です。
