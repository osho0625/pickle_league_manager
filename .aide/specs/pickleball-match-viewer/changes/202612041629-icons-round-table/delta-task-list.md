# 差分タスクリスト

> 作成: change-task-planner-prompt.md（impl-task-planning 共通スキル準拠）の手順を、サブエージェントを起動できないため本エージェント（フェーズスキル実行者）が文言を改変せず実行した（R-3。自己申告）。
> 入力（全行読了）: delta-design.md（索引）＋分割3本（round-table・dist-check・icons）、impact-analysis.md（更新版）、approach.md、delta-object-design.md・delta-program-structure.md・delta-ddd-modeling.md・delta-gui-design.md・delta-user-requirements.md・delta-system-requirements.md、doc-index.md、program-structure.md（行範囲）、dev-environment.md（1〜102行）、impl-task-planning/SKILL.md。
> feature_name: pickleball-match-viewer ／ changes_dir: `.aide/specs/pickleball-match-viewer/changes/202612041629-icons-round-table`
> パスは、特記がなければプロジェクトルート（`pickle_league_manager/`）からの相対パス。工程チェック表は同じフォルダの `impl-process-checklist.md`。

## 前提・運用ルール

### タスク構造
- 親タスク ＝ 1ファイル（実装ファイルと、その試験ファイルのペア）。同じファイルを変更する変更は1つの親タスクにまとめた。試験だけを変えるファイル、CSS・HTML・JSON・型宣言・証跡の文書は、そのファイルを対象とする親タスクにした。
- サブタスク ＝ publicメソッド（関数）単位。**新規ファイルの公開関数にだけ**付ける。既存ファイルの変更（既存ファイルへの公開関数の追加を含む）は、サブタスクなし（`impl-task-planning`「既存メソッド変更のみの場合はサブタスクなし」。直前の変更WF 202612041255 の運用と同じ）。
- 1サブタスクで変更するファイルは1つだけ。複数ファイルにまたがるタスクは作っていない。
- 種別: 新規追加／既存変更／GUI実装（`src/presentation/` の描画・スタイルと `mockups/`）／確認（実行して証跡を残す）。
- 設計書本体（gui-design.md・user-requirements.md ほか）は実装タスクでは変更しない（Step12 の doc-sync が反映する）。

### テスト方針（ユーザー指示）
- **単体試験・実ブラウザ試験は実行して合格させる**: 単体は `npx vitest run --project unit <ファイル>`、実ブラウザは `npx vitest run --project browser <ファイル>`（DB 接続なし）。型検査（`npm run typecheck`）・静的解析（`npm run lint`）・ビルド（`npm run build`）・配信物検査（`npm run check:dist`）・既存の全試験は、動作確認 Step（Step11）の工程①（リグレッション）で全体を通す（実装タスクでは自分のファイルと試験だけを対象にする）。D-019 は AC-012 のためにビルド・配信物検査・manifest の比較を専用に行う。
- **アイコン生成スクリプトの実行と生成物の目視確認はタスクに含める**（D-016）。`npm run make:icons` を実行して PNG を作り、32px・48px・180px の画像を目で見て、運営用は「運」が読めること、閲覧用は穴の開いたボールと分かることを確認する。読めなければ `icon-design.mjs` の `GLYPH_SCALE`・太さを調整して作り直す（D-010 に戻り設計同期として記録）。
- 非プログラム成果物（CSS・HTML・JSON・型宣言・モック・証跡）は、実装と設計準拠レビューだけを行い、専用の試験は作らない。CSS の値は `render-round.browser.test.ts`（D-004）・`contrast.test.ts`（変更なし。色の直書きの検査）・`all-screens-theme.browser.test.ts`（変更なし）が検査する。
- 実ブラウザ試験の描画先: 幅に関わる試験は `main.viewer-main` の中に置く補助 `drawLikeApp` を使う（delta-design-round-table.md「試験の描画先」）。
- ダミー・スタブは作らない（実ブラウザ・実関数・実際の符号化を使う）。
- 保留（⏸）にする工程はない（試験用 Supabase を使う統合試験はこの変更の対象外）。

### 実行しないもの
git の書き込み・Supabase への接続・本番へのデプロイは本リストの対象外。設計書本体の更新は Step12、動作確認（ユーザー実施の実機確認を含む）は Step11。`dist/` は D-019 でビルドして確認するが、コミットしない（`.gitignore` 対象）。

### Wave とフェーズ
- **Wave**: 依存先がすべて完了したタスクを、1 Wave あたり最大6タスクで並列に実行する。同じ Wave のタスクは互いに依存せず、同一ファイル・同一試験ファイルを変更しない。構成は下の「Wave 構成」（W1〜W6）。
- **フェーズ**（論理的なまとまり）:
  - フェーズA 事前の記録: D-001
  - フェーズB 現在ラウンドの表: D-002〜D-005
  - フェーズC 配信物検査: D-006〜D-008
  - フェーズD アイコンの定義・作成・配置: D-009〜D-016
  - フェーズE モック・確認: D-017〜D-019

## 依存関係グラフ

循環依存なし（トポロジカルソートで確認）。同一ファイル・同一試験ファイルの競合は無い（各親タスクが別の実装ファイルと別の試験ファイルを持つ）。ノードは親タスク。

```mermaid
graph TD
  D001["D-001 変更前の manifest 記録"]
  D002["D-002 view-text"]
  D003["D-003 viewer.css"]
  D004["D-004 render-round"]
  D005["D-005 render-app 試験"]
  D006["D-006 dist-check 型宣言"]
  D007["D-007 dist-check"]
  D008["D-008 check-dist"]
  D009["D-009 icon-design 型宣言"]
  D010["D-010 icon-design"]
  D011["D-011 png-decoder"]
  D012["D-012 make-icons"]
  D013["D-013 package.json"]
  D014["D-014 index.html"]
  D015["D-015 admin/index.html"]
  D016["D-016 アイコン画像と生成物試験"]
  D017["D-017 mock style.css"]
  D018["D-018 mock viewer-round"]
  D019["D-019 ビルド確認"]
  D001 --> D002
  D001 --> D003
  D001 --> D014
  D001 --> D015
  D002 --> D004
  D003 --> D004
  D004 --> D005
  D006 --> D007
  D007 --> D008
  D007 --> D010
  D009 --> D010
  D010 --> D012
  D007 --> D016
  D010 --> D016
  D011 --> D016
  D012 --> D016
  D013 --> D016
  D014 --> D016
  D015 --> D016
  D017 --> D018
  D001 --> D019
  D004 --> D019
  D008 --> D019
  D016 --> D019
```

実行リンク（左が完了したら右を開始）:
D-001 → D-002, D-003, D-014, D-015, D-019 ／ D-002 → D-004 ／ D-003 → D-004 ／ D-004 → D-005, D-019 ／ D-006 → D-007 ／ D-007 → D-008, D-010, D-016 ／ D-008 → D-019 ／ D-009 → D-010 ／ D-010 → D-012, D-016 ／ D-011 → D-016 ／ D-012 → D-016 ／ D-013 → D-016 ／ D-014 → D-016 ／ D-015 → D-016 ／ D-016 → D-019 ／ D-017 → D-018
並列スタート可能（依存先なし）: D-001・D-006・D-009・D-011・D-013・D-017

### Wave 構成
| Wave | タスク | 並列数 | 前提（完了していること） |
|---|---|---|---|
| W1 | D-001, D-006, D-009, D-011, D-013, D-017 | 6 | なし |
| W2 | D-002, D-003, D-007, D-014, D-015, D-018 | 6 | D-001, D-006, D-017 |
| W3 | D-004, D-008, D-010 | 3 | D-002, D-003, D-007, D-009 |
| W4 | D-005, D-012 | 2 | D-004, D-010 |
| W5 | D-016 | 1 | D-007, D-010〜D-015 |
| W6 | D-019 | 1 | D-001, D-004, D-008, D-016 |

## タスク一覧

### タスク D-001: 変更前のビルド結果（manifest）の記録
- 状態: ✅ 完了（Step10）
- 種別: 確認
- 対象ファイル: `.aide/specs/pickleball-match-viewer/changes/202612041629-icons-round-table/testing/baseline-manifest.json`
- テストファイル: なし（非プログラム成果物。証跡）
- 依存先: なし
- 設計参照: delta-design-dist-check.md「ビルド確認（AC-012）」1
- 内容: **他の src・html を変更する前に**、`npm run build` を実行し、`dist/.vite/manifest.json` の `index.html` の `file`・`imports`・`css` と、閲覧ページが静的にたどるチャンクの一覧（元のファイル名・出力ファイル名）、`dist/` のファイル一覧（`.vite/` を除く）を JSON にして保存する。ビルドが失敗した場合は原因を記録して止める（変更前の不具合）。
- テスト観点: なし（JSON が存在し、`index.html` の imports を含むことを確認する）

### タスク D-002: 表示文言（vs・表の題と列見出し）
- 状態: ✅ 完了（Step10）
- 種別: 既存変更
- 対象ファイル: `src/presentation/viewer/view-text.ts`
- テストファイル: `tests/presentation/viewer/view-text.test.ts`
- 依存先: D-001
- 設計参照: delta-design-round-table.md 変更対象1、delta-object-design.md 変更3
- テスト観点:
  - `vsText` が `'vs'`（`it.each` の行を更新）
  - 追加6キー（`roundTableCaption`・`colCourt`・`colPair1First`・`colPair1Second`・`colPair2First`・`colPair2Second`）の値の完全一致
  - 値に「今ここ」を含まない（既存の走査が新しい値にも効く）
  - 削除済みキー（`colRound` ほか）が無い（既存の試験がそのまま通る）

### タスク D-003: 現在ラウンドの表のスタイル
- 状態: ✅ 完了（Step10）
- 種別: GUI実装（非プログラム成果物。CSS）
- 対象ファイル: `src/presentation/styles/viewer.css`
- テストファイル: なし（`render-round.browser.test.ts`〔D-004〕・`contrast.test.ts`〔変更なし〕が検査する）
- 依存先: D-001
- 設計参照: delta-design-round-table.md 変更対象3、delta-gui-design.md 変更1・4
- 内容: `.round-courts`・`.round-court`・`.round-court:first-child`・`.round-pairs`・`.round-pairs .pair`・`.pair`・`.vs` を削除し、`.round-table` 系（表・列幅・行の高さ・罫線・名前の2行の省略・OPEN・コートのバッジ・試合なしのマス）を追加する。冒頭のコメントの「折り返す」を「最大2行で省略する」に直す。**色の直書き（16進・`rgb(...)`）を書かない。コメントにも16進を書かない**（`contrast.test.ts` の制約）。`.court-badge`（V-HOME と共有）・`.open`・`.me` は変えない。
- テスト観点: `npx vitest run --project unit tests/presentation/styles/contrast.test.ts` が通る（色の直書き）

### タスク D-004: 現在ラウンドのコート一覧を表にする
- 状態: ✅ 完了（Step10）
- 種別: 既存変更
- 対象ファイル: `src/presentation/viewer/render-round.ts`
- テストファイル: `tests/presentation/viewer/render-round.browser.test.ts`
- 依存先: D-002, D-003
- 設計参照: delta-design-round-table.md 変更対象2・5（試験の描画先を含む）、delta-object-design.md 変更1・2
- サブタスクなし（`renderRound` は既存の公開関数の変更。非公開関数の追加・削除は同じファイル内）
- テスト観点（delta-design-round-table.md 変更対象5の表のとおり）:
  - 既存の試験を表の構造に更新（`tr.round-court`・6マスの textContent・`th .court-badge`・`td.unused-cell[colspan=5]`・OPEN が `td` の中・`closest('tr.round-court')`・`td.name-cell` 24個・マークアップ名がテキスト）
  - 追加: 表・caption・列見出し・行見出し／1行6マス／vs と「対」なし／試合なし行の高さ／横スクロールなし・表の中のスクロール領域なし／OPEN が1行・破線・3px以上で収まる（360・320px。`drawLikeApp`）／20文字×4で列幅・行の高さ不変・全文が DOM に残る／`title`＝全文（OPEN は無し）／16px以上・コントラスト／現在ラウンドの印・自分の名前の強調
  - 実行: `npx vitest run --project browser tests/presentation/viewer/render-round.browser.test.ts`（合格させる）

### タスク D-005: render-app の試験の期待の更新（Phase 1 未検出）
- 状態: ✅ 完了（Step10）
- 種別: 既存変更（試験のみ）
- 対象ファイル: `tests/presentation/viewer/render-app.browser.test.ts`
- テストファイル: 自身（試験ファイル自体）
- 依存先: D-004
- 設計参照: delta-design-round-table.md 変更対象6
- テスト観点: 行89 の `querySelector('table')).toBeNull()` を「`table` が1つで `table.round-table`、`table.all-table` は無い」に更新。`renderApp` 経由で 360px・320px の V-ROUND を描き、全行（`tr.round-court`）の高さが等しい試験を1件追加。既存の `renderApp_at%dpx_hasNoHorizontalScrollInBothRoutes` が通ることを確認。実行: `npx vitest run --project browser tests/presentation/viewer/render-app.browser.test.ts`

### タスク D-006: dist-check の型宣言
- 状態: ✅ 完了（Step10）
- 種別: 既存変更（非プログラム成果物。型宣言）
- 対象ファイル: `scripts/lib/dist-check.d.mts`
- テストファイル: なし（型検査は D-007 の試験が通ることで確認）
- 依存先: なし
- 設計参照: delta-design-dist-check.md 変更2
- 内容: `DIST_BASE`・`ICON_MAX_BYTES`・`ICON_TOTAL_MAX_BYTES`・型 `IconFileInfo`・`checkIconLinks` の宣言を追加（`.mjs` の公開と1対1）。

### タスク D-007: アイコンの参照の検査（純粋関数）
- 状態: ✅ 完了（Step10）
- 種別: 既存変更（既存ファイルへの公開関数の追加）
- 対象ファイル: `scripts/lib/dist-check.mjs`
- テストファイル: `tests/scripts/dist-check.test.ts`
- 依存先: D-006
- 設計参照: delta-design-dist-check.md 変更1・変更4（dist-check.test.ts）
- サブタスクなし
- テスト観点: 正常（3つの `<link>`・2ページ）で指摘なし／属性の順・引用符の違い／`rel="shortcut icon"`／`href` の `?v=1`・`#`／`href` なし／base なし・外部 URL／ファイルなし／`..` を含む参照／`icon_too_large`／重複ファイルを合計に二重に数えない／合計超過／`pages` 空・`base` 空で `RangeError`／結果に `href` の値が含まれない。既存の試験は変更しない。実行: `npx vitest run --project unit tests/scripts/dist-check.test.ts`

### タスク D-008: check-dist にアイコンの検査を組み込む
- 状態: ✅ 完了（Step10）
- 種別: 既存変更
- 対象ファイル: `scripts/check-dist.mjs`
- テストファイル: `tests/scripts/check-dist.test.ts`
- 依存先: D-007
- 設計参照: delta-design-dist-check.md 変更3・変更4（check-dist.test.ts）
- サブタスクなし（`run` は非公開。スクリプトを実行して検査する）
- テスト観点: `makeDist` の既定にアイコンの `<link>` 3本×2ページと6ファイル（小さな固定バイト列）を持たせる（`extra` は文字列と `Buffer`）。異常系5件（ファイルなし→`icon_file_missing`／base なし→`icon_href_without_base`／apple-touch-icon なし→`apple_touch_icon_missing`／51201バイト→`icon_too_large`／6枚×40KB→`icons_total_too_large`。いずれも終了コード1）。既存4件の結果は変わらない。実行: `npx vitest run --project unit tests/scripts/check-dist.test.ts`

### タスク D-009: icon-design の型宣言
- 状態: ✅ 完了（Step10）
- 種別: 新規追加（非プログラム成果物。型宣言）
- 対象ファイル: `scripts/lib/icon-design.d.mts`
- テストファイル: なし（型検査は D-010 の試験が通ることで確認）
- 依存先: なし
- 設計参照: delta-design-icons.md「新規追加1」
- 内容: `ICON_KINDS`・`ICON_SIZES`・`ICON_COLORS`・`GLYPH_TEXT`・`GLYPH_FONT_FAMILIES`・`ALLOWED_GLYPH_FONTS`・`GLYPH_SCALE`・`BALL_DIAMETER_RATIO`・`HOLE_LAYOUT` の型、`iconFileName`・`contrastRatio`・`buildIconHtml` の宣言（`.mjs` の公開と1対1）。

### タスク D-010: アイコンの定義と純粋関数
- 状態: ✅ 完了（Step10）
- 種別: 新規追加
- 対象ファイル: `scripts/lib/icon-design.mjs`
- テストファイル: `tests/scripts/icon-design.test.ts`
- 依存先: D-007（上限値を突き合わせる試験が `dist-check.mjs` を import する）, D-009
- 設計参照: delta-design-icons.md「新規追加1」・「試験の設計」

#### サブタスク
- D-010-1: `iconFileName`（初回: 定数 `ICON_KINDS`・`ICON_SIZES` ほかと最初の公開関数。`{kind}-{size}.png`。不正は `RangeError`）
- D-010-2: `contrastRatio`（WCAG 2.x。16進以外は `RangeError`。`ICON_COLORS` の比: 運営用 ≥4.5、閲覧用ボール/地 ≥3、2つの地色が異なる）
- D-010-3: `buildIconHtml`（6通りの HTML。運営用: 「運」・許可フォント名・一辺×`GLYPH_SCALE`。閲覧用: 円・穴7つ。外部 URL・`<img>`・`<link>`・`@import`・`url(` を含まない。不正は `RangeError`）

- テスト観点: `iconFileName` の6通りと不正／`contrastRatio`（黒/白＝21・同色＝1・順序に依らない・不正）／色の比と地色の違い（AC-003・007・008）／`buildIconHtml` の6通りの構造と外部参照なし（AC-010）／`ICON_MAX_BYTES`（`dist-check.mjs`）との整合。実行: `npx vitest run --project unit tests/scripts/icon-design.test.ts`

### タスク D-011: PNG の読み取り（試験補助）
- 状態: ✅ 完了（Step10）
- 種別: 新規追加
- 対象ファイル: `tests/support/png-decoder.ts`
- テストファイル: `tests/support/png-decoder.test.ts`
- 依存先: なし
- 設計参照: delta-design-icons.md「試験の設計」の `png-decoder`

#### サブタスク
- D-011-1: `decodePng(bytes: Uint8Array): { width: number; height: number; channels: number; data: Uint8Array }`（署名・IHDR・IDAT（`node:zlib` で展開）・フィルタ0〜4の戻し・色種別2（RGB）と6（RGBA）・8bit・非インターレース。それ以外は例外。`tests/support/` の実関数でダミーではない）

- テスト観点: フィルタ種別ごと（0〜4）の小さな画像を `zlib.deflateSync` で組み立てて期待の画素になること／RGB・RGBA／署名不正・非対応（インターレース・16bit・パレット）で例外。実行: `npx vitest run --project unit tests/support/png-decoder.test.ts`

### タスク D-012: アイコン作成スクリプト
- 状態: ✅ 完了（Step10）
- 種別: 新規追加
- 対象ファイル: `scripts/make-icons.mjs`
- テストファイル: `tests/scripts/make-icons.test.ts`
- 依存先: D-010
- 設計参照: delta-design-icons.md「新規追加2」（引数・処理の流れ・D-I7 のフォント確認・`--dry-run` では playwright を import しない）
- サブタスクなし（スクリプト。公開関数なし）
- テスト観点: `--dry-run` が終了コード0で6つのファイル名（`iconFileName`）を含む／`--out <dir>` を反映したパス／不正な引数・値のない `--out` が終了コード2／Chrome を起動しない（所要時間が短い）。実行: `npx vitest run --project unit tests/scripts/make-icons.test.ts`。実際の描画は D-016 で実行して確認する。

### タスク D-013: package.json の npm script
- 状態: ✅ 完了（Step10）
- 種別: 既存変更（非プログラム成果物。JSON）
- 対象ファイル: `package.json`
- テストファイル: なし
- 依存先: なし
- 設計参照: delta-design-icons.md 変更2
- 内容: `scripts` の末尾に `"make:icons": "node scripts/make-icons.mjs"` を追加。`dependencies`・`devDependencies`・`engines`・`build` は変えない（`package-lock.json` も変えない）。

### タスク D-014: 閲覧ページのアイコンの <link>
- 状態: ✅ 完了（Step10）
- 種別: 既存変更（非プログラム成果物。HTML）
- 対象ファイル: `index.html`
- テストファイル: なし（参照の検査は D-016 の `icon-assets.test.ts`、実ビルドでの base 付与は D-019）
- 依存先: D-001
- 設計参照: delta-design-icons.md 変更1
- 内容: `<title>` の次に `<link rel="icon" type="image/png" sizes="32x32" href="/icons/viewer-32.png" />`・`<link rel="icon" type="image/png" sizes="192x192" href="/icons/viewer-192.png" />`・`<link rel="apple-touch-icon" sizes="180x180" href="/icons/viewer-180.png" />` を追加。`color-scheme` の meta を含む他の行は変えない。

### タスク D-015: 運営ページのアイコンの <link>
- 状態: ✅ 完了（Step10）
- 種別: 既存変更（非プログラム成果物。HTML）
- 対象ファイル: `admin/index.html`
- テストファイル: なし（D-016 の `icon-assets.test.ts` と D-019）
- 依存先: D-001
- 設計参照: delta-design-icons.md 変更1
- 内容: D-014 と同じ 3本を `admin-32.png`・`admin-192.png`・`admin-180.png` で追加（`robots` の meta など他の行は変えない）。

### タスク D-016: アイコン画像の生成・目視確認と生成物の試験
- 状態: ✅ 完了（Step10）
- 種別: 新規追加（生成物）
- 対象ファイル: `public/icons/`（`viewer-32.png`・`viewer-180.png`・`viewer-192.png`・`admin-32.png`・`admin-180.png`・`admin-192.png` の6枚。「生成物」を対象にする1タスクとして扱う）
- テストファイル: `tests/scripts/icon-assets.test.ts`（生成物と `index.html`・`admin/index.html` の `<link>` を検査。program-structure.md 6章の例外として登録）
- 依存先: D-007, D-010, D-011, D-012, D-013, D-014, D-015
- 設計参照: delta-design-icons.md「新規追加3」・「試験の設計」、delta-gui-design.md 4.10
- 実行手順（実装工程）: ① `npm run make:icons -- --preview <changes_dir>/testing/evidence`（Windows・Google Chrome。フォントは Yu Gothic UI → Meiryo）を実行して 6枚を作る（失敗したらフォント・Chrome の有無を報告して停止）。② `testing/evidence/` の 32px・48px・180px のプレビュー画像（運営用・閲覧用）を目で見て、「運」が読めること・穴の開いたボールと分かることを文章で記録する。**32px で「運」が読めない場合**は、`icon-design.mjs`（D-010）の `GLYPH_SCALE`・太さを調整して作り直し、設計同期として記録する。③ `npx vitest run --project unit tests/scripts/icon-assets.test.ts` を合格させる。
- テスト観点: 寸法・地色（左上の画素。±3）・「運」の字の高さが一辺の55%以上・180/192px に白い画素・ボールの外接幅が60%以上・中心が穴（地色）・ボールの黄の画素、2つの地色が異なる、1枚50KB以下・合計200KB以下、`index.html`・`admin/index.html` の `<link>` が設計どおり。

### タスク D-017: モックのスタイル
- 状態: ✅ 完了（Step10）
- 種別: GUI実装（非プログラム成果物。CSS。使い捨てのモック）
- 対象ファイル: `mockups/style.css`
- テストファイル: なし
- 依存先: なし
- 設計参照: delta-design-round-table.md 変更対象4
- 内容: `.round-courts`・`.round-court`・`.round-court:first-child`・`.round-pairs`・`.round-pairs .pair`・`.pair`・`.vs`（モック側の行30・54〜59）を削除し、`.round-table` 系を追加（モックの `:root` の変数を使う）。他のモック・`.rest-names` は変えない。

### タスク D-018: モック viewer-round.html
- 状態: ✅ 完了（Step10）
- 種別: GUI実装（非プログラム成果物。HTML）
- 対象ファイル: `mockups/viewer-round.html`
- テストファイル: なし
- 依存先: D-017
- 設計参照: delta-design-round-table.md 変更対象4
- 内容: 4か所（①現在ラウンド②別のラウンド③未開始④最後）の `<ul class="round-courts">` を `<table class="round-table">`（6列・caption・列見出し・行見出し）に置き換える。OPEN・自分の名前・試合なしの行・長い名前の1例を含め、「対」を「vs」にする。休憩者行・切替部品・空状態は変えない。

### タスク D-019: ビルド・配信物検査・manifest の確認（AC-011・012）
- 状態: ✅ 完了（Step10）
- 種別: 確認
- 対象ファイル: `.aide/specs/pickleball-match-viewer/changes/202612041629-icons-round-table/testing/build-check-evidence.md`
- テストファイル: なし（非プログラム成果物。証跡）
- 依存先: D-001, D-004, D-008, D-016
- 設計参照: delta-design-dist-check.md「ビルド確認（AC-012）」2・3
- 内容: `npm run build` → `npm run check:dist`（成功）→ `dist/index.html`・`dist/admin/index.html` の `<link>` が `/pickle_league_manager/icons/...` で、`dist/icons/` に6枚あることを確かめる。`dist/.vite/manifest.json` を `baseline-manifest.json`（D-001）と比べ、**ハッシュを除いて** `index.html` の `imports` の集合・静的にたどるチャンク数・元のファイル名の集合が同じことを確かめて記録する。`dist/` はコミットしない。失敗した場合は原因（例: base が付かない）を記録して停止する。

## 網羅性チェック結果
- チェック回数: 3回（1回目: 設計とタスクを照合し 「render-app.browser.test.ts」「contrast.test.ts（変更なし・制約）」のタスク化漏れを確認→D-005 を追加、2回目: `package.json`・型宣言（2本）・モック2本・baseline/ビルド確認の漏れを確認→D-001・D-006・D-009・D-013・D-017・D-018・D-019 を追加、3回目: 漏れなし）
- 設計書の総変更項目数: 27件（view-text.ts・view-text.test.ts・render-round.ts・render-round.browser.test.ts・viewer.css・render-app.browser.test.ts・mockups/style.css・mockups/viewer-round.html・dist-check.d.mts・dist-check.mjs・dist-check.test.ts・check-dist.mjs・check-dist.test.ts・icon-design.d.mts・icon-design.mjs・icon-design.test.ts・png-decoder.ts・png-decoder.test.ts・make-icons.mjs・make-icons.test.ts・package.json・index.html・admin/index.html・public/icons/の6枚（生成物と1項目）・icon-assets.test.ts・baseline-manifest.json・build-check-evidence.md）
- タスクリストの総タスク数（親タスク）: 19件（実装単位21件＝サブタスクを持つ親 D-010・D-011 のサブタスク4件＋サブタスクなしの親17件）。変更項目27件は実装ファイル＋試験ファイルのペアで親タスクに対応付け済み
- 最終結果: 漏れなし
- 設計書本体の更新（user-requirements.md ほか。delta-design.md「更新が必要な設計資料」）は Step12（doc-sync）で行うため、実装タスクに含めない

## タスクサマリー
- 新規追加タスク: 5件（D-009・D-010・D-011・D-012・D-016）
- 既存変更タスク: 9件（D-002・D-004・D-005・D-006・D-007・D-008・D-013・D-014・D-015）
- GUI実装タスク: 3件（D-003・D-017・D-018）
- 確認タスク: 2件（D-001・D-019）
- 合計: 19件（サブタスク4件。Wave 6。保留工程 0件）
