# 差分設計: アプリのアイコン（REQ-C-001〜003）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」「修正対象の差分設計」より分割。対象: `public/icons/`（PNG 6枚）、`scripts/lib/icon-design.mjs`・`icon-design.d.mts`、`scripts/make-icons.mjs`、`package.json`、`index.html`・`admin/index.html`、`tests/scripts/icon-design.test.ts`・`make-icons.test.ts`・`icon-assets.test.ts`、`tests/support/png-decoder.ts`・`png-decoder.test.ts`。
> 画面側の仕様（色・絵・ファイル名・HTML の書き方）は [delta-gui-design.md](./delta-gui-design.md) の 4.10。システム側の方針は [delta-system-requirements.md](./delta-system-requirements.md) の変更1〜4。実装コードは書かない。

## 設計判断（オーケストレータ判断を反映。approach.md と食い違う点は本書が正）
| # | 判断 | approach.md との関係 |
|---|---|---|
| D-I1 | アイコン画像は **PNG のみ**。SVG は作らない | approach.md は「SVG 2＋PNG 6前後」。本書が正（SVG と PNG の食い違いを避け、配信物検査を単純にする） |
| D-I2 | PNG は作成時に Playwright（既存 devDependency。`channel: 'chrome'`）で、HTML/CSS の図形と Windows のシステムフォントを描いてスクリーンショットにする | approach.md の「第一候補」を確定。代替（Node 標準の `zlib` で自前の塗り分け）は採用しない（フォントを使う「運」を描けないため） |
| D-I3 | 「運」は手書きの線ではなく、**フォントの文字**として描く。フォントは Yu Gothic UI → Meiryo の順で使う（32px での判読性のため） | approach.md の「線で1画ずつ描く」を置き換え |
| D-I4 | ピックルボールは、**円と穴（小円）の図形**だけで描く（文字・画像・外部素材なし） | approach.md と同じ |
| D-I5 | 画像は 32px（タブ用）・180px（`apple-touch-icon`）・192px（Android 向け）の3サイズ×2用途＝6枚。生成した PNG をコミットし、ビルド・CI では作らない。作成スクリプトは `scripts/` | approach.md と同じ（192px は「必要なら」→採用） |
| D-I6 | HTML の参照は `/icons/{用途}-{サイズ}.png`（先頭 `/`）。ビルドで Vite が `base`（`/pickle_league_manager/`）を付ける。`vite.config.ts` は変えない。`check:dist` が base 付きと実在を確かめる | approach.md と同じ |
| D-I7 | 作成スクリプトは、実際に使われたフォントの名前をブラウザから取得し、許可リスト（Yu Gothic UI・Yu Gothic・Meiryo）に無ければ中止する（フォントが無い環境で別のフォントの「運」を作ってしまわないため） | 新規（approach.md にない安全策） |
| D-I8 | Web マニフェスト（`manifest.webmanifest`）は作らない。Android Chrome は `<link rel="icon" sizes="192x192">` を使う。ホーム画面の名前は `<title>` のまま | YAGNI（要件はアイコンの設定のみ） |

## 新規追加1: `scripts/lib/icon-design.mjs`（＋ `icon-design.d.mts`）
ファイルを読まない純粋な定義と関数だけを置く（`dist-check.mjs` と同じ作り）。入出力は `make-icons.mjs` が担当する。

| 名前 | 種類 | 内容 |
|---|---|---|
| `ICON_KINDS` | 定数 | `['admin', 'viewer']` |
| `ICON_SIZES` | 定数 | `[32, 180, 192]` |
| `ICON_COLORS` | 定数 | `{ admin: { ground: '#0B2A5B', glyph: '#FFFFFF' }, viewer: { ground: '#1D4ED8', ball: '#FACC15' } }`（gui-design.md 4.10 の値。16進。大文字で統一） |
| `GLYPH_TEXT` | 定数 | `'運'` |
| `GLYPH_FONT_FAMILIES` | 定数 | `['Yu Gothic UI', 'Meiryo']`（描画の優先順）。許可する実フォント名は `ALLOWED_GLYPH_FONTS = ['Yu Gothic UI', 'Yu Gothic', 'Meiryo', 'Meiryo UI']` |
| `GLYPH_SCALE` | 定数 | `0.8`（フォントの大きさ＝一辺×0.8。字の高さは約72%になる。55%以上が基準。AC-002） |
| `BALL_DIAMETER_RATIO` | 定数 | `0.72`（60%以上が基準。AC-006） |
| `HOLE_LAYOUT` | 定数 | 穴の中心と半径の割合（一辺に対する比）。中心の穴1つ＋周囲6つ（中心から 0.17 の距離で60度ごと）。穴の半径は 0.05。ボールの半径は 0.36 |
| `iconFileName(kind, size)` | 関数 | `'{kind}-{size}.png'`。`kind`・`size` が上の定数に無ければ `RangeError` |
| `contrastRatio(foregroundHex, backgroundHex)` | 関数 | WCAG 2.x の相対輝度から比（1〜21）。引数の順に依らない。16進（`#RRGGBB`）以外は `RangeError` |
| `buildIconHtml(kind, size)` | 関数 | そのサイズ・用途の画像を描く HTML 文書の文字列。`<body>` の余白0、一辺 `size`px の要素、地色の面。運営用: 「運」を中央に `GLYPH_FONT_FAMILIES`・太字・一辺×`GLYPH_SCALE` の大きさで描く。閲覧用: 地色の上に `BALL_DIAMETER_RATIO` の円（`ICON_COLORS.viewer.ball`）と、`HOLE_LAYOUT` の穴（円。色は地色）。外部の URL・`<img>`・`<link>`・`@import`・Web フォントを含まない。用途・サイズが不正なら `RangeError` |

## 新規追加2: `scripts/make-icons.mjs`
使い方: `npm run make:icons`（= `node scripts/make-icons.mjs`）。

| 引数 | 内容 |
|---|---|
| なし | 6枚を `public/icons/` に書き出す（既存を上書き） |
| `--out <dir>` | 出力先を変える（試験・確認用） |
| `--preview <dir>` | 作成時の目視確認用に、32px・48px・180px の画像を各用途ぶん追加で `<dir>` に書く（`preview-{用途}-{サイズ}.png`。配信物ではない。AC-002 のエビデンス） |
| `--dry-run` | Chrome を起動せず、作る予定のファイル（用途・サイズ・出力パス）を標準出力に出して終了コード0（`make-icons.test.ts` が使う） |

処理の流れ: ①引数を調べる（不正な引数は終了コード2）。②`--dry-run` なら計画を出して終了（このとき `playwright` は import しない。QA 指摘 F-2: `playwright` は③の直前に動的 import（`await import('playwright')`）する。静的 import にすると、`--dry-run` の試験が Playwright の読み込みに依存する）。③`chromium.launch({ channel: 'chrome' })`。④各（用途・サイズ）で、`deviceScaleFactor: 1`・ビューポート `size`×`size` のページに `buildIconHtml` を `setContent` し、運営用ではフォントの使用を確かめる（D-I7。CDP の `CSS.getPlatformFontsForNode` で実フォント名を取得し、許可リストに無ければ「Yu Gothic UI または Meiryo が必要です」と標準エラーに出して終了コード1）。⑤`page.screenshot({ type: 'png', clip: 0,0,size,size })` を `<out>/{iconFileName}` に書く。⑥作ったファイルの一覧とバイト数を標準出力に出す。
- 終了コード: 0＝成功、1＝フォント・ブラウザなど実行環境の問題、2＝引数の誤り。
- `scripts/` のスクリプトは `eslint .` の対象（`npm run lint`）。CI では実行しない（Windows のフォントと Chrome が前提）。

## 変更1: `index.html`・`admin/index.html`（`<head>`）
### before
`index.html`（14行）・`admin/index.html`（15行）の `<head>` に、`<meta charset>`・`viewport`・`color-scheme`（admin はさらに `robots`）・`<title>` があり、アイコンの `<link>` は無い。
### after（`<title>` の次に3行を追加。`{kind}` は閲覧＝`viewer`、運営＝`admin`）
```
<link rel="icon" type="image/png" sizes="32x32" href="/icons/{kind}-32.png" />
<link rel="icon" type="image/png" sizes="192x192" href="/icons/{kind}-192.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/icons/{kind}-180.png" />
```
### 変更理由
タブのアイコンの取得失敗（404）をなくし、ホーム画面に追加したときのアイコンを付けるため（AC-001・005）。他の記述は変えない（`color-scheme` の meta は `all-screens-theme.browser.test.ts` が検査している。変更しない）。

## 変更2: `package.json`（`scripts`）
### before
`scripts` に `dev` から `check:dist` までの11個（`dev`・`build`・`preview`・`typecheck`・`lint`・`test`・`test:browser`・`test:integration`・`test:db`・`verify:db-concurrency`・`check:dist`）。
### after
`"make:icons": "node scripts/make-icons.mjs"` を末尾に追加。`dependencies`・`devDependencies`・`engines` は変えない。
### 変更理由
アイコンの作り直しをコマンド1つにする（AC-010）。`build` には含めない。

## 新規追加3: `public/icons/*.png`（生成物。6枚）
- ファイル: `admin-32.png`・`admin-180.png`・`admin-192.png`・`viewer-32.png`・`viewer-180.png`・`viewer-192.png`。
- 満たす性質（`icon-assets.test.ts` が検査。画素の色の比較は、アンチエイリアスとブラウザの色管理による差を見込んで、各チャンネル ±3 の許容とする。QA 指摘 F-4）: ①PNG として読め、幅・高さがファイル名のサイズ（AC-011）。②左上の画素が用途の地色。③運営用: 地色と異なる画素の外接の高さが一辺の55%以上（AC-002）、180px・192px に文字色（白）の画素がある。④閲覧用: 外接の幅が一辺の60%以上、中心の画素が地色（穴）、ボールの画素の色（黄）が実在する（AC-006）。⑤2つの地色が異なる（AC-008）。⑥1枚50KB以下・合計200KB以下（AC-013）。
- 目視（実行タスク）: 32px・48px・180px を見て、運営用は「運」が読める、閲覧用は「穴の開いたボール」と分かることを確かめ、`testing/evidence/` に残す。32px で読めない場合は `GLYPH_SCALE`・太さを調整して作り直す（`icon-design.mjs` を変えるため、設計同期として記録）。

## 試験の設計
| 試験ファイル | 種別 | 内容（AC） |
|---|---|---|
| `tests/scripts/icon-design.test.ts` | 単体（Node） | `iconFileName`（6通りの名前・不正は例外）、`contrastRatio`（既知の組：黒/白＝21、同色＝1、順序に依らない）、`ICON_COLORS` の比（運営用 ≥4.5、閲覧用ボール/地 ≥3。AC-003・007）、2つの地色が違う（AC-008）、`buildIconHtml` が6通りで外部参照・`<img>`・`<link>`・`@import`・`url(` を含まない（AC-010）、運営用の HTML に「運」と許可するフォント名が入る |
| `tests/scripts/make-icons.test.ts` | 単体（Node。`spawnSync`） | `--dry-run` が終了コード0で6つのファイル名（`iconFileName`）を含む、不正な引数が終了コード2。Chrome・フォントには依存しない（CI の unit で実行できる） |
| `tests/scripts/icon-assets.test.ts` | 単体（Node） | 上の「満たす性質」①〜⑥。`index.html`・`admin/index.html` の `<link>` が `/icons/{kind}-{size}.png` を参照している（AC-001・005）。Playwright・Chrome は使わない（コミット済みの PNG を `png-decoder` で読む） |
| `tests/support/png-decoder.ts`＋`png-decoder.test.ts` | 単体（Node） | `decodePng(bytes)`: 署名・IHDR・IDAT（zlib）・フィルタ0〜4の戻し・色種別2（RGB）と6（RGBA）・8bit・非インターレースを読み、`{ width, height, channels, data }` を返す。それ以外は例外。試験では、フィルタ種別ごとの小さな画像を `zlib.deflateSync` で組み立てて、期待の画素になることを確かめる（ダミーではなく実の符号化） |

## 影響・懸念
- 実機（iOS Safari・Android Chrome）で「ホーム画面に追加」して表示を見る確認（AC-004・009）はユーザー実施。動作確認試験書に手順を載せる。
- 作成には Windows のフォントと Chrome が要るため、CI・他の OS では作り直せない（作り直しは Windows の開発機。コミット済みの PNG を使うので公開には影響しない）。
- PNG はテキストでないため `check:dist` の禁止パターン検索の対象外（図形だけから作るので秘密情報の入る経路は無い）。
