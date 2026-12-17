# 差分タスクリスト

> 変更WF 202612171444-viewer-my-match-and-draw のフェーズ2 Step8。実行者が change-task-planner-prompt.md と impl-task-planning の規則に従って作成した（名前付きエージェントを起動できない環境のため、テンプレートの手順を代行。fs-change-phase2-report.txt に記録）。
> 設計参照: delta-design.md（索引）と分割ファイル 6 件（delta-design-home-query.md・delta-design-home-screen.md・delta-design-view-switch.md・delta-design-practice-viewer.md・delta-design-styles-mockups.md・delta-design-tests.md）。

## 運用ルール（実装ループ coding-test-2review への申し送り）

1. **ウェーブ**: 依存先がすべて完了したタスクを、最大 6 タスクずつ同時に起動する。同じファイルを触るタスクは無い（下の網羅性チェックで確認）。
2. **実装タスクと試験タスクは別タスク**（ユーザー委任の指示。impl-task-planning の既定〔実装と試験を同じタスクにまとめる〕とは異なる。判断の記録は fs-change-phase2-report.txt の Step8）。試験タスクは対応する実装タスクに依存する。実装タスクの工程「テスト実装」は `➖ skip`（試験は別タスクで行う）、「テスト実行」は、そのタスクのファイルの型検査・lint と、関連する既存の試験の実行にとどめる。試験タスクの工程「実装」は試験コードの作成・更新、「テスト実装」は `➖ skip`（試験コードそのものがタスクの成果物のため）、「テスト実行」は当該試験ファイルの実行。
3. **ウェーブ途中の全体型検査・全体試験は失敗しうる**: 型 `HomeRoundCard`・関数 `buildHome` が変わる D-003 の完了から、`render-home.ts`（D-006）・`render-app.ts`（D-007）の完了までは、全体の `npm run typecheck` が通らない。ウェーブの途中は、当該タスクのファイルと依存先だけを検査し、全体の型検査・lint・単体・ブラウザ試験は全タスク完了後（動作確認 Step で 1 回）に実行する。
4. **競合しやすいファイルの扱い**: `render-app.ts`（D-007）・`viewer.css`（D-004）・`view-text.ts`（D-001）は、delta-design-view-switch.md・delta-design-styles-mockups.md・delta-design-home-screen.md に定めた最小の差分に限る。別 WF のマージに備え、定めた箇所以外の整形・リファクタリングをしない。着手前に `origin/main` を取り込み、差を確認する（記録は実装ループ側）。
5. **禁止事項**: git の操作（commit・push 等）をしない。運営 PIN・開発者 PIN・鍵の値をコード・試験・記録に書かない。本番への書き込みをしない。
6. 削除するキー・クラス（`VIEWER_MESSAGES` の 12 キー、`PRACTICE_VIEWER_MESSAGES` の 3 キー、`.selected-name`、`.round-card .round-nav-block`）は、`src/`・`tests/` の参照が無いことを検索で確認してから削除する（参照が残るものは残し、報告する）。

## 依存関係グラフ

```mermaid
graph TD
  D001[D-001 view-text.ts]
  D002[D-002 practice-view-text.ts]
  D003[D-003 viewer-home-query.ts]
  D004[D-004 viewer.css]
  D005[D-005 render-view-switch.ts 新規]
  D006[D-006 render-home.ts]
  D007[D-007 render-app.ts]
  D008[D-008 render-practice-today.ts]
  D009[D-009 render-practice.ts]
  D010[D-010 mockups/style.css]
  D011[D-011 mockups/viewer-home.html]
  D012[D-012 mockups/viewer-round.html]
  D013[D-013 viewer-home-query.test.ts]
  D014[D-014 view-text.test.ts]
  D015[D-015 practice-view-text.test.ts]
  D016[D-016 render-view-switch.browser.test.ts 新規]
  D017[D-017 render-home.browser.test.ts]
  D018[D-018 render-app.browser.test.ts]
  D019[D-019 handlers.browser.test.ts]
  D020[D-020 handlers.integration.browser.test.ts]
  D021[D-021 render-practice-today.browser.test.ts]
  D022[D-022 render-practice-no-result.browser.test.ts]
  D023[D-023 all-screens-theme.browser.test.ts]
  D024[D-024 contrast.test.ts]
  D001 --> D005
  D001 --> D006
  D003 --> D006
  D003 --> D007
  D005 --> D007
  D006 --> D007
  D002 --> D008
  D002 --> D009
  D004 --> D010
  D010 --> D011
  D010 --> D012
  D003 --> D013
  D001 --> D014
  D002 --> D015
  D005 --> D016
  D004 --> D016
  D006 --> D017
  D004 --> D017
  D007 --> D018
  D005 --> D018
  D007 --> D019
  D007 --> D020
  D004 --> D020
  D008 --> D021
  D004 --> D021
  D009 --> D022
  D007 --> D023
  D004 --> D023
  D004 --> D024
```

実行リンク（矢印の左が完了したら右を開始）:
D-001 → D-005, D-006, D-014 ／ D-002 → D-008, D-009, D-015 ／ D-003 → D-006, D-007, D-013 ／ D-004 → D-010, D-016, D-017, D-020, D-021, D-023, D-024 ／ D-005 → D-007, D-016, D-018 ／ D-006 → D-007, D-017 ／ D-007 → D-018, D-019, D-020, D-023 ／ D-008 → D-021 ／ D-009 → D-022 ／ D-010 → D-011, D-012。
依存先なし（並列スタート可）: D-001, D-002, D-003, D-004。循環依存なし（トポロジカルソートで確認: D-001〜D-004 → D-005・D-006・D-008・D-009・D-010・D-013〜D-015・D-024 → D-007・D-011・D-012・D-016・D-017・D-021・D-022 → D-018〜D-020・D-023）。

## タスク進捗

| タスクID | 状態 |
|---|---|
| D-001 | ✅ done |
| D-002 | ✅ done |
| D-003 | ✅ done |
| D-004 | ✅ done |
| D-005 | ✅ done |
| D-006 | ✅ done |
| D-007 | ✅ done |
| D-008 | ✅ done |
| D-009 | ✅ done |
| D-010 | ✅ done |
| D-011 | ✅ done |
| D-012 | ✅ done |
| D-013 | ✅ done |
| D-014 | ✅ done |
| D-015 | ✅ done |
| D-016 | ✅ done |
| D-017 | ✅ done |
| D-018 | ✅ done |
| D-019 | ✅ done |
| D-020 | ✅ done |
| D-021 | ✅ done |
| D-022 | ✅ done |
| D-023 | ✅ done |
| D-024 | ✅ done |

## タスク一覧

### タスク D-001: 閲覧ページの表示文言（VIEWER_MESSAGES）の入れ替え
- 種別: 既存変更
- 対象ファイル: `src/presentation/viewer/view-text.ts`
- テストファイル: 別タスク D-014
- 依存先: なし
- 設計参照: delta-design-home-screen.md「変更対象1: view-text.ts の VIEWER_MESSAGES」
- テスト観点:
  - 新キー `viewSwitchLabel`・`viewHome`・`viewDraw`・`viewingSuffix`（先頭に半角スペース 1 つ）・`pairLabel`（全角コロン）・`opponentsLabel` の値
  - 削除キーの参照が `src/` に残らないこと（型検査・検索）

### タスク D-002: 練習の表示文言と縦並び用の補助関数
- 種別: 既存変更
- 対象ファイル: `src/presentation/viewer/practice-view-text.ts`
- テストファイル: 別タスク D-015
- 依存先: なし
- 設計参照: delta-design-practice-viewer.md「変更対象1」
- テスト観点:
  - `PRACTICE_VIEWER_MESSAGES` の新キー `viewingSuffix`・`pairLabel`・`opponentsLabel`、削除キー `partner`・`opponents`・`changeName` の参照が残らない
  - `formatSelfCourtLabel(n)` が `{n}コート`、`formatCourtLabel` は変更なし

### タスク D-003: ViewerHomeQuery の基準ラウンドと HomeRoundCard
- 種別: 既存変更
- 対象ファイル: `src/application/viewer/viewer-home-query.ts`
- テストファイル: 別タスク D-013
- 依存先: なし
- 設計参照: delta-design-home-query.md「変更対象1〜4」
- テスト観点:
  - `baseOfHome`: 未開始＝最初の出場（無ければ 1）、開始後＝現在ラウンド、`NotInTable`＝null
  - `buildHome` が 2 引数、`HomeRoundCard` が `{ entry }`、`settlePins` の home が常に null で round は現行どおり
  - 範囲外の現在ラウンドは最終ラウンドに丸める

### タスク D-004: viewer.css（選択名ボタン・縦並び・2 画面の切替・不要規則の削除）
- 種別: GUI実装
- 対象ファイル: `src/presentation/styles/viewer.css`
- テストファイル: 別タスク D-016・D-017・D-020・D-021・D-023・D-024（CSS に依存するブラウザ試験・コントラスト試験）
- 依存先: なし
- 設計参照: delta-design-styles-mockups.md「変更対象1〜4」
- テスト観点:
  - `.selected-name-button`・`.match-line`・`.view-switch`・`.view-switch-item`（`[aria-current='page']`）の規則、`.selected-name`・`.selected-name .btn`・`.round-card .round-nav-block` の削除
  - 色は既存の変数だけ。幅 360px・320px で切替が 1 行

### タスク D-005: 2 画面の切替部品 render-view-switch.ts（新規）
- 種別: 新規追加
- 対象ファイル: `src/presentation/viewer/render-view-switch.ts`
- テストファイル: 別タスク D-016
- 依存先: D-001
- 設計参照: delta-design-view-switch.md「新規追加1」
- テスト観点:
  - `renderViewSwitch(MATCH_VIEW_ITEMS, 'home'|'round')` の項目・順序・リンク先・`aria-current="page"` が現在の画面だけ
  - ラベルは `textContent`（`innerHTML` を使わない）。例外を投げない

### タスク D-006: 自分の試合の画面 renderHome（1 枚のカード・縦並び・選択名の 1 ボタン）
- 種別: GUI実装
- 対象ファイル: `src/presentation/viewer/render-home.ts`
- テストファイル: 別タスク D-017
- 依存先: D-001, D-003
- 設計参照: delta-design-home-screen.md「変更対象2: renderHome」
- テスト観点:
  - 名前未選択・選択済み・試合表なし・名前なし・終了・休憩・欠席の各表示（題とバッジが出ない、切替部品・戻る・リンクが無い、縦 3 行）
  - OPEN は `.open`、値は `textContent`

### タスク D-007: renderApp への 2 画面の切替の差し込みと buildHome の呼び出し
- 種別: GUI実装
- 対象ファイル: `src/presentation/viewer/render-app.ts`
- テストファイル: 別タスク D-018・D-019・D-020・D-023
- 依存先: D-003, D-005, D-006
- 設計参照: delta-design-view-switch.md「変更対象1・2」
- テスト観点:
  - 交流戦（試合表あり・なし）にだけ切替が出て、ヘッダー・バナーの下・本文の上にある。練習・チームエラー・未公開・読み込み中・取得失敗には出ない
  - 編集は import 1 行・戻り配列 1 項目・`bodyOf` の 1 行とコメントに限る

### タスク D-008: 練習の自分のカードの縦並び
- 種別: 既存変更
- 対象ファイル: `src/presentation/viewer/render-practice-today.ts`
- テストファイル: 別タスク D-021
- 依存先: D-002
- 設計参照: delta-design-practice-viewer.md「変更対象2: selfCard」
- テスト観点:
  - 縦 3 行（`{n}コート`・`ペア：…`・`相手：…・…`）、別ブロック、休み・不参加・休憩の文言と、コート一覧の表は変更なし

### タスク D-009: 練習の選択名ボタンの文言
- 種別: 既存変更
- 対象ファイル: `src/presentation/viewer/render-practice.ts`
- テストファイル: 別タスク D-022
- 依存先: D-002
- 設計参照: delta-design-practice-viewer.md「変更対象3: selectButton」
- テスト観点:
  - 選択済みは「{名前} さんの試合を表示中」（`id="open-picker"`・`data-action="open-picker"`・追加クラス `selected-name-button`）、未選択は「名前を選ぶ」

### タスク D-010: 設計確認用モックのスタイル
- 種別: GUI実装
- 対象ファイル: `mockups/style.css`
- テストファイル: なし（設計確認用の静的ファイルで実行ロジックが無い。目視と、`viewer.css` との規則の一致確認）
- 依存先: D-004
- 設計参照: delta-design-styles-mockups.md「変更対象5」
- テスト観点:
  - `.view-switch`・`.view-switch-item`・`.match-line`・`.selected-name-button` の規則が `viewer.css` と同じ内容

### タスク D-011: モック viewer-home.html
- 種別: GUI実装
- 対象ファイル: `mockups/viewer-home.html`
- テストファイル: なし（同上）
- 依存先: D-010
- 設計参照: delta-design-styles-mockups.md「変更対象5」・delta-gui-design.md の 2（2.2）
- テスト観点:
  - 2 画面の切替・1 枚のカード・縦 3 行・選択名の 1 ボタン。「次の試合」「ラウンドの予定」「名前を変更」「現在ラウンドを見る」「round-nav」が残らない

### タスク D-012: モック viewer-round.html
- 種別: GUI実装
- 対象ファイル: `mockups/viewer-round.html`
- テストファイル: なし（同上）
- 依存先: D-010
- 設計参照: delta-design-styles-mockups.md「変更対象5」・delta-gui-design.md の 3（2.3）
- テスト観点:
  - 切替が `view-switch`（「ドロー表」が `aria-current="page"`）。表・休憩者・`round-nav` は不変

### タスク D-013: 試験（viewer-home-query.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/application/viewer/viewer-home-query.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-003
- 設計参照: delta-design-tests.md の T1・delta-design-home-query.md「テスト観点」
- テスト観点:
  - 基準ラウンド（未開始・出場・休憩・欠席・出場なし・名前なし）、`HomeRoundCard`、`buildHome` の引数、`settlePins` の home

### タスク D-014: 試験（view-text.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/viewer/view-text.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-001
- 設計参照: delta-design-tests.md の T2
- テスト観点:
  - 旧キー（`viewRound`・`backToNextMatch`・`roundPlanTitle` ほか）の検査を除き、新キーの値を検査。`describeNextMatch`・`describeRoundEntry` の検査は変更しない

### タスク D-015: 試験（practice-view-text.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/viewer/practice-view-text.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-002
- 設計参照: delta-design-tests.md の T3
- テスト観点:
  - `formatSelfCourtLabel(3)==='3コート'`、`formatCourtLabel` は変更なし、新文言の値

### タスク D-016: 試験（render-view-switch.browser.test.ts）の新規作成
- 種別: 新規追加（試験）
- 対象ファイル: `tests/presentation/viewer/render-view-switch.browser.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-004, D-005
- 設計参照: delta-design-tests.md の T4・delta-design-view-switch.md「テスト観点」
- テスト観点:
  - 項目数・順序・リンク先・ラベル・`aria-current`・高さ 48px 以上・間隔 8px 以上・幅 360px/320px で 1 行

### タスク D-017: 試験（render-home.browser.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/viewer/render-home.browser.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-004, D-006
- 設計参照: delta-design-tests.md の T5・delta-design-home-screen.md「テスト観点」
- テスト観点:
  - AC-010〜AC-019・AC-021・AC-030〜AC-034・AC-040・AC-042・AC-043・AC-065

### タスク D-018: 試験（render-app.browser.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/viewer/render-app.browser.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-005, D-007
- 設計参照: delta-design-tests.md の T6
- テスト観点:
  - 切替の表示条件（試験の旧 `renderApp_withHomePin_…` を削除または置き換え）、ハッシュに応じた選択状態、シートを閉じたあとのフォーカス戻り

### タスク D-019: 試験（handlers.browser.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/viewer/handlers.browser.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-007
- 設計参照: delta-design-tests.md の T7
- テスト観点:
  - `show-round` はドロー表の画面で、ハッシュ変更で固定表示が解除される。スナップショット無しで固定表示を保つ試験は現行のまま通る

### タスク D-020: 試験（handlers.integration.browser.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/viewer/handlers.integration.browser.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-004, D-007
- 設計参照: delta-design-tests.md の T8
- テスト観点:
  - 選択名のボタン `.selected-name-button`（4 箇所の `.selected-name` を置き換え）、切替の押下、自分の試合の追従、ドロー表の固定

### タスク D-021: 試験（render-practice-today.browser.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/viewer/render-practice-today.browser.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-004, D-008
- 設計参照: delta-design-tests.md の T11
- テスト観点:
  - 縦 3 行・別ブロック・休み・不参加・コート一覧の表の不変

### タスク D-022: 試験（render-practice-no-result.browser.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/viewer/render-practice-no-result.browser.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-009
- 設計参照: delta-design-tests.md の T12
- テスト観点:
  - 選択名のボタンの文言（選択済み・未選択）と `id`・`data-action`。結果・通算成績を描かない検査は不変

### タスク D-023: 試験（all-screens-theme.browser.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/all-screens-theme.browser.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-004, D-007
- 設計参照: delta-design-tests.md の T13
- テスト観点:
  - 新しい要素（切替・選択名ボタン・縦並び）の配色、幅 360px・320px で横にずれない（長い名前・OPEN）。`roundCard` を参照する箇所を新しい形に合わせる

### タスク D-024: 試験（contrast.test.ts）の更新
- 種別: 既存変更（試験）
- 対象ファイル: `tests/presentation/styles/contrast.test.ts`
- テストファイル: 本ファイルが試験そのもの
- 依存先: D-004
- 設計参照: delta-design-tests.md の T14
- テスト観点:
  - 切替の選択中・非選択、選択名ボタンの組が 4.5:1 以上

## 網羅性チェック結果
- チェック回数: 2回（1 回目: delta-design.md と分割ファイル 6 件の変更項目を一覧化して照合し、`mockups/style.css` と試験 T13（all-screens-theme）のタスク化漏れを検出して追加。2 回目: 追加後に再照合して漏れ 0）
- 設計書の総変更項目数: 24件（アプリのファイル 9 件〔view-text.ts・practice-view-text.ts・viewer-home-query.ts・viewer.css・render-view-switch.ts（新規）・render-home.ts・render-app.ts・render-practice-today.ts・render-practice.ts〕、モック 3 件〔style.css・viewer-home.html・viewer-round.html〕、試験 12 件〔T1〜T8・T11〜T14。T4 は新規〕。同一ファイルへの複数の変更項目〔render-app.ts の contentScreen と bodyOf など〕は 1 ファイル 1 項目として数える）
- タスクリストの総タスク数: 24件
- 照合: T1→D-013、T2→D-014、T3→D-015、T4→D-016、T5→D-017、T6→D-018、T7→D-019、T8→D-020、T11→D-021、T12→D-022、T13→D-023、T14→D-024。アプリのファイル 9 件→D-001〜D-009。モック 3 件→D-010〜D-012。
- 最終結果: 漏れなし（同一ファイルを変更するタスクは無い。同一試験ファイルに書き込むタスクも無い）

## タスクサマリー
- 新規追加タスク: 2件（D-005, D-016）
- 既存変更タスク: 16件（D-001, D-002, D-003, D-008, D-009, D-013, D-014, D-015, D-017〜D-024）
- GUI実装タスク: 6件（D-004, D-006, D-007, D-010, D-011, D-012）
- 合計: 24件