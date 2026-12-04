# 差分タスクリスト

> 作成: change-task-planner-prompt.md（impl-task-planning 共通スキル準拠）の手順を、サブエージェントを起動できないため本エージェント（フェーズスキル実行者）が文言を改変せず実行した。
> 入力（全行読了）: delta-design.md（索引）＋分割5本（navigation-logic・round-screen・handlers・styles-mockups・tests）、impact-analysis.md（更新版）、approach.md、delta-object-design.md・delta-program-structure.md・delta-ddd-modeling.md・delta-gui-design.md・delta-user-requirements.md、doc-index.md、program-structure.md、dev-environment.md、impl-task-planning/SKILL.md。
> feature_name: pickleball-match-viewer ／ changes_dir: `.aide/specs/pickleball-match-viewer/changes/202612041255-viewer-round-navigation`
> パスは、特記がなければプロジェクトルート（`pickle_league_manager/`）からの相対パス。
> 工程チェック表は同じフォルダの `impl-process-checklist.md`。

## 前提・運用ルール

### タスク構造
- 親タスク ＝ 1ファイル（実装ファイルと、その試験ファイルのペア）。同じファイルを変更する変更は1つの親タスクにまとめた。試験だけを変えるファイル、CSS・HTML・文書は、そのファイルを対象とする親タスクにした。
- サブタスク ＝ publicメソッド（関数）単位。**新規ファイルの公開関数にだけ**付ける。既存ファイルの変更は、サブタスクなし（変更箇所単位の親タスク。impl-task-planning「既存メソッド変更のみの場合はサブタスクなし」）。
- 1サブタスクで変更するファイルは1つだけ。複数ファイルにまたがるタスクは作っていない。
- 種別: 新規追加／既存変更／GUI実装（`src/presentation/` の描画・スタイルと `mockups/`）／削除。
- 設計書本体（gui-design.md・object-design-*.md ほか）は実装タスクでは変更しない（Step12 の doc-sync が反映する）。

### テスト方針（ユーザー指示）
- **実行して合格させる**: 単体試験（`npx vitest run --project unit <ファイル>`）・実ブラウザ試験（`npx vitest run --project browser <ファイル>`。DB 接続なしで動く）。型検査（`npm run typecheck`）・静的解析（`npm run lint`）・ビルド（`npm run build`）・配信物検査（`npm run check:dist`）・既存の全試験は、動作確認 Step（Step11）の工程①（リグレッション）で1回実施する。実装タスクでは計画しない。
- **作成・レビューまで。run_test は ⏸ 保留（pending-issues.md の PENDING-001 の対象に追加）**: 統合試験 `tests/presentation/viewer/handlers.integration.browser.test.ts`（試験用 Supabase が必要。追従の AC-014・015・025・026 など）。ダミー・スタブは作らない。同じ観点は `settlePins` の単体試験（D-003）と MT-027 の実機確認で補う。
- 非プログラム成果物（CSS・HTML のモック・文書）は、実装と設計準拠レビューだけを行い、専用の試験は作らない。CSS の値は `tests/presentation/styles/contrast.test.ts`（変更なし）と全画面試験（D-018）が検査する。
- コメントだけの変更（D-016・D-017）は、コードを変えないため、テストを作らず、既存の試験の実行で回帰を確認する。
- 工程間の途中状態: 型エラーや import の欠落が、依存の途中で一時的に出る場合は、依存関係の順（下の Wave）で解消する。実装タスクは自分のファイルとその試験だけを対象にし、型検査は Step11 の工程①で全体を通す。

### 実行しないもの
git の書き込み・Supabase への接続・本番へのデプロイは本リストの対象外。設計書本体の更新は Step12、動作確認は Step11。

### Wave とフェーズ
- **Wave**: 依存先がすべて完了したタスクを、1 Wave あたり最大6タスクで並列に実行する（coding-test-2review の1 Wave 上限）。同じ Wave のタスクは互いに依存せず、同一ファイル・同一試験ファイルを変更しない。構成は下の「Wave 構成」の表（W1〜W7）。
- **フェーズ**（論理的なまとまり）:
  - フェーズA ドメイン・アプリケーション層: D-001〜D-003
  - フェーズB 閲覧ページの表示ロジック・描画: D-004〜D-009
  - フェーズC 操作・起動・不要コードの削除: D-010〜D-013
  - フェーズD スタイル・コメント: D-014〜D-017
  - フェーズE 横断試験・統合試験: D-018・D-019
  - フェーズF モック・保留の記録: D-020〜D-026

## 依存関係グラフ

循環依存なし（トポロジカルソートで確認。Wave の割り当てが完了した）。同一ファイル・同一試験ファイルの競合は「同一ファイル競合チェック」で確認した。ノードは親タスク。

```mermaid
graph TD
  D001["D-001 NextMatchFinder.scheduleOf"]
  D002["D-002 round-navigation"]
  D003["D-003 ViewerHomeQuery"]
  D004["D-004 routing"]
  D005["D-005 view-text"]
  D006["D-006 render-round-nav"]
  D007["D-007 render-round"]
  D008["D-008 render-home"]
  D009["D-009 render-app"]
  D010["D-010 viewer handlers"]
  D011["D-011 viewer main"]
  D012["D-012 render-all削除"]
  D013["D-013 render-all-table削除"]
  D014["D-014 viewer.css"]
  D015["D-015 base.css"]
  D016["D-016 round-overview注記"]
  D017["D-017 render-events注記"]
  D018["D-018 全画面試験"]
  D019["D-019 handlers統合試験"]
  D020["D-020 mock style.css"]
  D021["D-021 mock viewer-round"]
  D022["D-022 mock viewer-home"]
  D023["D-023 mock viewer-state"]
  D024["D-024 mock index"]
  D025["D-025 mock viewer-all削除"]
  D026["D-026 pending-issues追記"]
  D001 --> D003
  D002 --> D003
  D002 --> D006
  D005 --> D006
  D014 --> D006
  D003 --> D007
  D005 --> D007
  D006 --> D007
  D014 --> D007
  D003 --> D008
  D005 --> D008
  D006 --> D008
  D014 --> D008
  D002 --> D009
  D003 --> D009
  D004 --> D009
  D005 --> D009
  D007 --> D009
  D008 --> D009
  D014 --> D009
  D015 --> D009
  D002 --> D010
  D003 --> D010
  D004 --> D010
  D005 --> D010
  D009 --> D010
  D002 --> D011
  D009 --> D011
  D010 --> D011
  D009 --> D012
  D007 --> D013
  D012 --> D013
  D002 --> D018
  D007 --> D018
  D008 --> D018
  D009 --> D018
  D014 --> D018
  D015 --> D018
  D002 --> D019
  D009 --> D019
  D010 --> D019
  D014 --> D020
  D020 --> D021
  D020 --> D022
  D021 --> D022
  D020 --> D023
  D021 --> D024
  D022 --> D025
  D024 --> D025
  D019 --> D026
```

### 実行リンク（矢印の左が完了したら右を開始。依存先のないタスクは並列スタート）
- 並列スタート（依存先なし）: D-001、D-002、D-004、D-005、D-014、D-015、D-016、D-017
- D-001 → D-003、D-002 → D-003（ViewerHomeQuery は `scheduleOf` と `round-navigation` の型・関数に依存）
- D-002 → D-006、D-005 → D-006、D-014 → D-006（ラウンド切替部品は型・文言・CSS に依存）
- D-003 → D-007、D-006 → D-007、D-005 → D-007、D-014 → D-007（現在ラウンド画面は `RoundView`・切替部品・文言・CSS に依存）
- D-003 → D-008、D-006 → D-008、D-005 → D-008、D-014 → D-008（自分の試合は `HomeRoundCard`・切替部品・文言・CSS に依存）
- D-002・D-003・D-004・D-005・D-007・D-008・D-014・D-015 → D-009（画面全体は全部品に依存）
- D-009 → D-010 → D-011（ハンドラ → 起動処理。ハンドラの試験は `renderApp` を使う）
- D-009 → D-012 → D-013（`render-all.ts` が `render-all-table.ts` を import しているため、先に `render-all.ts` を消す）。D-007 → D-013（名前・OPEN の表示部品を `render-round.ts` へ移し終えてから削除）
- D-002・D-007・D-008・D-009・D-014・D-015 → D-018（全画面の横断試験）、D-002・D-009・D-010 → D-019（統合試験）
- D-014 → D-020 → D-021・D-022・D-023、D-021 → D-022・D-024、D-022・D-024 → D-025（モックのリンクを直してから `viewer-all.html` を削除）
- D-019 → D-026（保留の記録）
- D-016・D-017 は他に依存せず、他から依存されない。

### 同一ファイル競合チェック
同じファイルを変更する親タスクは無い（1親タスク=1ファイル。試験ファイルも `handlers.browser.test.ts`＝D-010、`handlers.integration.browser.test.ts`＝D-019、`render-app.browser.test.ts`＝D-009、`render-home.browser.test.ts`＝D-008、`all-screens-theme.browser.test.ts`＝D-018 と、1つずつ別の親タスクに属する）。共用の補助 `tests/support/*` は変更しない。

## Wave 構成
| Wave | タスク（並列に実行） | 件数 |
|---|---|---|
| W1 | D-001、D-002、D-004、D-005、D-014、D-015 | 6 |
| W2 | D-003、D-006、D-016、D-017、D-020 | 5 |
| W3 | D-007、D-008、D-021、D-023 | 4 |
| W4 | D-009、D-022、D-024 | 3 |
| W5 | D-010、D-012、D-018、D-025 | 4 |
| W6 | D-011、D-013、D-019 | 3 |
| W7 | D-026 | 1 |

- 全26親タスク・27実装単位。最大並列度6（W1）。

## タスク一覧

### フェーズA ドメイン・アプリケーション層

### タスク D-001: NextMatchFinder.scheduleOf の追加
- 種別: 既存変更
- 対象ファイル: src/domain/query/next-match-finder.ts
- テストファイル: tests/domain/query/next-match-finder.test.ts
- 依存先: なし
- 設計参照: delta-design-navigation-logic.md 「変更対象1: NextMatchFinder」（before→after）、delta-object-design.md 「NextMatchFinder.scheduleOf」
- 変更内容: `scheduleOf(snapshot, name): ParticipantRound[]` を追加。`find`・`participantRound`・コードは変えない（出場判定の1行だけ `find` と重ねて書く）。
- テスト観点:
  - 標準の試合表の全員の予定（試合・休憩の並び）、要素数＝ラウンド数、i 番目の `round.value` は i+1
  - 試合表のどこにも名前が無い人＝空、試合表なし＝空
  - 欠席者（欠席開始以降が Absent、開始より前の休憩は Rest）、OPEN に割り当てた休憩者の予定が Match
  - **`find` との整合の不変条件**（現在ラウンド 0〜最終の各値で、`status` が `NotInTable` でないとき `find(...).upcoming` が `scheduleOf(...)` の現在ラウンド以降（未開始は全体）と等しい）
  - 既存の `find` の試験が変更なしで通る
- 試験の扱い: 単体試験を実行して合格（`npx vitest run --project unit tests/domain/query/next-match-finder.test.ts`）

### タスク D-002: round-navigation.ts の新設
- 種別: 新規追加
- 対象ファイル: src/application/viewer/round-navigation.ts（新規。import は無し）
- テストファイル: tests/application/viewer/round-navigation.test.ts（新規。Node の単体）
- 依存先: なし
- 設計参照: delta-design-navigation-logic.md 「新規追加1: round-navigation.ts」、delta-object-design.md 「round-navigation.ts（型・関数表・不変条件）」
- テスト観点:
  - 固定なし（基準を表示）／固定あり（基準以外）／固定＝基準（基準扱い）／範囲外の固定・基準（端に丸める）
  - ラウンド1（`previous` が null）／最後のラウンド（`next` が null）／ラウンド数1（前後とも null）
  - `pin` の値（移動先が基準なら null、そうでなければその値）、不変条件（`isBase` ⇔ `back === null`、`previous.round === displayRound - 1`）を全ケースで確認
  - 入力検査（`roundCount` が0・小数、`baseRound` が小数で `RangeError`）
  - `settlePinnedRound`: 固定なし＝null／固定＝基準＝null／固定≠基準＝固定を返す／範囲外を丸めた結果が基準と同じ＝null／異なる＝丸めた値／`baseRound` が null＝null／`roundCount` が0＝null／固定が小数＝null
  - `NO_PINNED_ROUNDS` は2つとも null（読み取り専用）
- 試験の扱い: 単体試験を実行して合格（`npx vitest run --project unit tests/application/viewer/round-navigation.test.ts`）

#### サブタスク
- D-002-1: `resolveRoundNavigation`（初回: 型 `RoundMove`・`RoundNavigation`・`PinnedRounds` と定数 `NO_PINNED_ROUNDS` を定義し、最初の公開関数）
- D-002-2: `settlePinnedRound`

### タスク D-003: ViewerHomeQuery（`buildAll` の廃止・`buildRound`・`settlePins`・`buildHome` の拡張）
- 種別: 既存変更
- 対象ファイル: src/application/viewer/viewer-home-query.ts
- テストファイル: tests/application/viewer/viewer-home-query.test.ts
- 依存先: D-001, D-002
- 設計参照: delta-design-navigation-logic.md 「変更対象2: ViewerHomeQuery」（before→after・処理の詳細・基準の決め方・インターフェース影響）、delta-object-design.md 「ViewerHomeQuery」
- 変更内容: `AllView`・`buildAll` を削除。`RoundView`・`HomeRoundCard`・`RoundBaseKind` を追加。`buildRound`・`settlePins` を追加。`buildHome` に第3引数（既定値 null）と `roundCard`。基準の決め方は非公開 `baseOfRound`・`baseOfHome` の1か所に集約し、3つの公開メソッドが共用する。
- テスト観点:
  - `buildRound`: 現在ラウンドの表示（`overview.round`・`isCurrent`・`navigation.isBase`）／未開始→ラウンド1・`isNotStarted`・`isCurrent` false／最終ラウンド（`next` が null）／固定あり→固定の `overview`・`back`／固定＝基準→基準扱い／範囲外の固定→端／`courtCount` はイベント設定の値（使用コートが少なくても・試合表なしでも）／試合表なし→`overview`・`navigation` が null／休憩者を含む（欠席者は除く）
  - `buildHome` の `roundCard`: 次の試合あり→`baseKind: 'NextMatch'`／次の試合なし（最終ラウンドの Playing・Finished）→`'CurrentRound'`／固定あり→`entry` が `scheduleOf` の対応する要素・`back`／休憩・欠席のラウンドの `entry`／`NotInTable`・試合表なし・名前未選択→`roundCard` が無い／既定の第3引数で従来と同じ結果
  - `settlePins`: 固定＝基準で解除／別なら保持／範囲外／選択なしで home は null／試合表なしで両方 null／変化がなければ同じ参照を返す
  - **描画の基準と整理の基準が一致**（固定＝基準のとき `settlePins` が解除し、`buildRound`／`buildHome` の `navigation.isBase` が true）
  - `buildHome` の既存の試験が変更なしで通る
- 試験の扱い: 単体試験を実行して合格（`npx vitest run --project unit tests/application/viewer/viewer-home-query.test.ts`）。このタスクの `buildAll` の試験7件を削除して `buildRound` の試験に置き換える。

### フェーズB 閲覧ページの表示ロジック・描画

### タスク D-004: routing.ts（`#/round`・`#/all` の別名）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/routing.ts
- テストファイル: tests/presentation/viewer/routing.test.ts
- 依存先: なし
- 設計参照: delta-design-round-screen.md 「変更対象1: routing.ts」
- 変更内容: `ViewerRoute` を `'home' | 'round'` に。`parseHash` は `#/round` と `#/all`（別名）を round、それ以外を home。
- テスト観点: `#/all` の期待値を `round` に変更、`#/round` を追加、`#/round/`・`#/ROUND`・`#/all/`・`#/ALL`・`#all` は home、既存の home ケースを維持
- 試験の扱い: 単体試験を実行して合格（`npx vitest run --project unit tests/presentation/viewer/routing.test.ts`）

### タスク D-005: view-text.ts（文言・`describeRoundEntry`・`formatRoundPosition`・`decideAutoScroll` の廃止）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/view-text.ts
- テストファイル: tests/presentation/viewer/view-text.test.ts
- 依存先: なし
- 設計参照: delta-design-round-screen.md 「変更対象2: view-text.ts」（キーの改名・削除・追加の表、関数の追加・削除）
- 変更内容: `tabAll`→`tabRound`「現在ラウンド」、`viewAll`→`viewRound`「現在ラウンドを見る →」、`colRest`→`restPlayersLabel`、`moveToCurrent`・`colRound`・`allRegionLabel` を削除、新キー（`roundNavLabel`・`previousRound`・`nextRound`・`previousRoundButton`・`nextRoundButton`・`roundPositionLabel`・`backToCurrentRound`・`backToNextMatch`・`roundPlanTitle`・`notStartedNextRound`・`courtUnused`）を追加。`decideAutoScroll`・`AutoScrollState` を削除。`describeRoundEntry`・`formatRoundPosition` を追加（`toLines` は公開せず、`describeRoundEntry` だけが外へ出す）。
- テスト観点: 変更・追加キーの完全一致、`describe('decideAutoScroll')`（8ケース）を削除、`describeRoundEntry`（試合・休憩・欠席の `lines` と `badgeText`）・`formatRoundPosition`、「全値に『今ここ』が無い」の走査（既存）が新しいキーも対象になること、`describeNextMatch` の既存の試験は変更なしで通る
- 試験の扱い: 単体試験を実行して合格（`npx vitest run --project unit tests/presentation/viewer/view-text.test.ts`）

### タスク D-006: render-round-nav.ts（ラウンド切替部品。新設）
- 種別: GUI実装（新規ファイル）
- 対象ファイル: src/presentation/viewer/render-round-nav.ts
- テストファイル: tests/presentation/viewer/render-round-nav.browser.test.ts（新規。実ブラウザ）
- 依存先: D-002, D-005, D-014
- 設計参照: delta-design-round-screen.md 「新規追加2: render-round-nav.ts」、delta-gui-design.md 2.3.1
- テスト観点:
  - 先頭（前が無効）・途中（両方有効）・最後（次が無効）・ラウンド数1（両方無効）
  - `data-action="show-round"`・`data-round`・`data-pin` の値（移動先が基準なら `data-pin` が空、基準以外ならラウンド番号）
  - **無効のボタンは `disabled` 属性ではなく `aria-disabled="true"`、`data-action` を付けない。押下・Enter しても何も起きず、`document.activeElement` が同じ `id` のまま（フォーカスが外れない）**
  - 位置の表示（`3 / 14`）と隠し文字「ラウンド 」、`aria-label`（前のラウンド・次のラウンド）、`role="group"` と `aria-label`
  - 戻るボタン: `navigation.back` があるときだけ。名前は引数どおり
  - 大きさ・間隔: ボタンの高づ48px以上、ボタン間の間隔8px以上、360px・320px で横スクロールなし、`<button>` なのでキーボードで押せる、「今ここ」を含まない
  - 白テーマ: **有効な**ボタンの文字と背景（`--accent`／`--bg`）が 4.5:1 以上。3:1 の対象は有効なボタンだけ（無効は WCAG の例外で検査対象外）
- 試験の扱い: 実ブラウザ試験を実行して合格（`npx vitest run --project browser tests/presentation/viewer/render-round-nav.browser.test.ts`）

#### サブタスク
- D-006-1: `renderRoundNav`（初回を含む。1ファイル1関数）

### タスク D-007: render-round.ts（現在ラウンド画面。新設）
- 種別: GUI実装（新規ファイル）
- 対象ファイル: src/presentation/viewer/render-round.ts
- テストファイル: tests/presentation/viewer/render-round.browser.test.ts（新規。実ブラウザ）
- 依存先: D-003, D-005, D-006, D-014
- 設計参照: delta-design-round-screen.md 「新規追加1: render-round.ts」、delta-gui-design.md 2.3
- 変更内容: 名前・OPEN の表示部品（`nameNode`・`nameList`・`pairNode`。旧 `render-all-table.ts` のもの）をこのファイルへ移して使う（内容は旧実装と同じ。元ファイルの削除は D-013）。
- テスト観点:
  - 構造: 見出し（`R{n}` と開始時刻）、コートの行がコート数分、試合の無いコートは「—」、ペア1 対 ペア2、休憩者行（読点区切り・休憩者なしの文言）
  - 現在ラウンドの印: 現在ラウンドを表示中は `data-current="true"`・`aria-current="true"`・`▶`（`aria-hidden`）。別のラウンド・未開始では付かない。「今ここ」を含まない
  - 未開始: ラウンド1に「未開始（次のラウンド）」のバッジ、ラウンド2以降には出ない
  - OPEN（`.open`・文字 OPEN）、自分の名前の強調（`data-self`・`.me`・太字・下線・コントラスト 7 以上）、休憩者の中の自分の名前（旧 `render-all-table` の観点の引き継ぎ）
  - 空状態: 試合表なし→「試合表はまだ登録されていません」だけで、切替部品も戻るも無い
  - 切替部品との組み合わせ: 基準を表示中は戻るが無い／別のラウンドでは「現在ラウンドに戻る」
  - 安全性: 名前にマークアップ文字列（`<svg ...>`）を含んでも要素にならない
  - レイアウト: 幅360px・320px で横スクロールが出ない（名前が最長の20文字×4のコートを含むデータで）、コート6面・30ラウンドでも描画できる
- 試験の扱い: 実ブラウザ試験を実行して合格（`npx vitest run --project browser tests/presentation/viewer/render-round.browser.test.ts`）

#### サブタスク
- D-007-1: `renderRound`（初回を含む。1ファイル1関数。名前の表示部品は非公開の補助）

### タスク D-008: render-home.ts（ラウンドカード）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-home.ts
- テストファイル: tests/presentation/viewer/render-home.browser.test.ts
- 依存先: D-003, D-005, D-006, D-014
- 設計参照: delta-design-round-screen.md 「変更対象4: render-home.ts」
- 変更内容: `resultCards` から `kind === 'next'` の `nextCard` と `next !== null` の `nextCard` を除く。`roundCardElement` を新設（題・戻るボタンの名前・休憩/欠席バッジ・`data-round`）。本文の並び: 選択名 → 保存失敗 → 判定結果のカード → ラウンドカード → この後の予定 → リンク。`viewAllLink` を `href="#/round"`・`M.viewRound` に。`card()` にオプション（追加のクラス名・`data-round`）を足す（戻り値の型・既存の呼び出しは変えない）。
- テスト観点: リンクの `href="#/round"`・「現在ラウンドを見る →」／ラウンドカード（題「次の試合」・「現在ラウンド」・「ラウンドの予定」。ラウンド・時刻・コート・パートナー・相手）／別のラウンドの休憩・欠席（バッジ「休憩」「欠席」）／切替部品の有無（先頭・最後の無効）／戻るボタンの名前（次の試合に戻る・現在ラウンドに戻る）／名前未選択・名前が試合表に無い・試合表なしでは出ない／既存カード（今の試合・今は休憩・今は欠席・この後の予定・保存失敗）が変わらない（既存の期待の題の並びを変更なしで通る見込み。実行して確認）
- 試験の扱い: 実ブラウザ試験を実行して合格（`npx vitest run --project browser tests/presentation/viewer/render-home.browser.test.ts`）

### タスク D-009: render-app.ts（タブ・画面の分岐・`RenderDeps.pinned`）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-app.ts
- テストファイル: tests/presentation/viewer/render-app.browser.test.ts
- 依存先: D-002, D-003, D-004, D-005, D-007, D-008, D-014, D-015
- 設計参照: delta-design-round-screen.md 「変更対象3: render-app.ts」（フォーカスの扱いを含む）
- 変更内容: `RenderDeps.pinned: PinnedRounds`（必須）を追加。`tabs` を `tab('round', M.tabRound, '#/round')`。`contentScreen` を home（`buildHome` の第3引数＝`pinned.home`）と round（`buildRound`＝`pinned.round`、`renderRound`）で分岐。`markScreenKind` と `delete root.dataset['view']` を削除。`render-all` の import を削除。ヘッダー・バナー・フッター・Stale・設定エラー・ピッカー・フォーカス復元・`window.scrollTo(0, scrollY)` は変えない。
- テスト観点: `depsOf` に `pinned: NO_PINNED_ROUNDS` を追加。タブの期待値を `['現在ラウンド', '#/round']`。`route: 'all'` → `'round'`、行列表の期待（`tbody > tr[data-round]` の3件）を「`section.round-view[data-round]`・切替部品がある」に。`describe('画面の種類の目印（root.dataset.view）')` の4件を削除。追加: `pinned.round` 指定→固定のラウンド表示と「現在ラウンドに戻る」／`pinned.home` 指定→ラウンドカードが固定のラウンド／360px・320px で横スクロールなし（`route: 'round'`）／切替ボタンを押して再描画してもフォーカスが戻る。既存の Stale・設定エラー・ピッカー・フッターの試験は変更なしで通る。
- 試験の扱い: 実ブラウザ試験を実行して合格（`npx vitest run --project browser tests/presentation/viewer/render-app.browser.test.ts`）

### フェーズC 操作・起動・不要コードの削除

### タスク D-010: handlers.ts（`ViewerUiState`・`show-round`・固定の整理・スクロール系の削除）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/handlers.ts
- テストファイル: tests/presentation/viewer/handlers.browser.test.ts
- 依存先: D-002, D-003, D-004, D-005, D-009
- 設計参照: delta-design-handlers.md 「変更対象1: ViewerUiState」「変更対象2: bindHandlers」（追従と固定表示の確認表・キーボード・フォーカス）
- 変更内容: `ViewerUiState` から `userScrolled`・`firstRender`・`lastCurrentRound`・`allScroll` を削除し、`pinned: PinnedRounds` を追加。`show-round`（`data-round`・`data-pin` を検査して不正な値は無視、今の画面のキーだけを更新）・`pick-name` 成功時に `home` の固定を解除・`hashchange` で両方解除・`refresh` で `settlePins` を呼ぶ。`scroll-current`・`wheel`・`touchmove`・`keydown`・`scroll` のリスナーと `onUserScroll`・`onKeyDown`・`onRegionScroll`・`applyAutoScroll`・`updateMoveButton`・`restoreRegionScroll`・`headerHeight`、定数 `CURRENT_ROUND_SELECTOR`・`SCROLL_REGION_SELECTOR`・`SCROLL_KEYS`、公開関数 `scrollToCurrentRound`、`decideAutoScroll` の import を削除。`bindHandlers(ctx)` のシグネチャは不変。
- テスト観点: `newUi` を新しい形に。削除: `describe('scrollToCurrentRound')`（5件）、手動スクロール・キー入力・領域内スクロールの試験、`describe('bindHandlers: 表の領域のスクロール位置')`（5件）、`describe('bindHandlers: 「現在ラウンドへ移動」ボタン')`（3件）、補助（`manyRoundSpecs`・`drawTallAll`・`headHeight`・`offsetBelowHeader`）と未使用の import。維持: クリックの委譲（`open-picker`・`close-picker`・例外の握りつぶし）、再読み込み、読み込み中、解除、Escape。変更: `onHashChange` の試験は「固定表示が両方 null に戻る・再描画される」に。追加: `show-round`（有効な `data-pin` で `ui.pinned` が更新される・空の `data-pin` で null・`data-round` と食い違う・不正な値は無視・今の画面のキーだけが更新）、`unbind` 後はクリックを無視、ヘッダーコメントとファイル冒頭の説明の更新。
- 試験の扱い: 実ブラウザ試験を実行して合格（`npx vitest run --project browser tests/presentation/viewer/handlers.browser.test.ts`）。`settlePins` を呼ぶ `refresh` の実際の解除は取得済みスナップショットが必要なため D-019（統合試験・保留）で確かめる。

### タスク D-011: main.ts（`ui` の初期値・`rerender`）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/main.ts
- テストファイル: なし（組み立てのみ。program-structure.md 6章「テストを置かないファイル」。ビルドと Step11 の型検査・実機確認で検証）
- 依存先: D-002, D-009, D-010
- 設計参照: delta-design-handlers.md 「変更対象3: main.ts」
- 変更内容: `ui` を `{ pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS }` に、`rerender` が `pinned: ui.pinned` を `renderApp` に渡す。具象クラスの組み立ては変えない。
- 試験の扱い: 試験なし（テスト工程は「対象外」とする）。型の整合は Step11 工程①の `npm run typecheck`・`npm run build` で確かめる

### タスク D-012: render-all.ts の削除（と試験）
- 種別: 削除
- 対象ファイル: src/presentation/viewer/render-all.ts（削除）
- テストファイル: tests/presentation/viewer/render-all.browser.test.ts（削除）
- 依存先: D-009
- 設計参照: delta-design-round-screen.md 「削除: render-all.ts・render-all-table.ts」、delta-design-tests.md 1
- 変更内容: 2ファイルを削除する。削除前に `render-all` を import するファイルが無いこと（`render-app.ts` は D-009 で解消済み）を検索で確認する。
- 試験の扱い: 対象の試験ファイルを削除するため実行する試験は無い。`render-all` を参照する残りが無いこと（検索結果）を設計準拠レビューで確認する

### タスク D-013: render-all-table.ts の削除（と試験）
- 種別: 削除
- 対象ファイル: src/presentation/viewer/render-all-table.ts（削除）
- テストファイル: tests/presentation/viewer/render-all-table.browser.test.ts（削除。名前・OPEN・休憩者・自分の名前の強調の観点は D-007 の試験へ引き継ぎ済み）
- 依存先: D-007, D-012
- 設計参照: delta-design-round-screen.md 「削除」、delta-design-tests.md 1
- 変更内容: 2ファイルを削除する。`nameNode`・`nameList`・`pairNode` が `render-round.ts` に移っていること（D-007）、`render-all-table` を import するファイルが無いことを検索で確認する。
- 試験の扱い: D-012 と同じ（実行する試験は無い。参照の残りが無いことを検索で確認）

### フェーズD スタイル・コメント

### タスク D-014: viewer.css（行列表系の削除・ラウンド画面・切替部品の追加）
- 種別: GUI実装（非プログラム成果物。CSS）
- 対象ファイル: src/presentation/styles/viewer.css
- テストファイル: なし（値は `tests/presentation/styles/contrast.test.ts`（変更なしで通る）と D-018 の全画面試験が検査する）
- 依存先: なし
- 設計参照: delta-design-styles-mockups.md 「変更対象2: viewer.css」（削除する規則・追加する規則の表・`.round-nav-button[aria-disabled='true']`・変更理由・影響）、delta-gui-design.md 4.2・4.4・4.6
- 変更内容: 削除（`.app[data-view='all'] …`・`.all-view`・`.all-region`・`.all-table*`・`.round-head`・`.corner`・旧 `.round-no`・`.round-time`・`.court-col`・`.court-cell`・`.rest-col`・`.rest-cell`・`tr[data-current]`・`.floating-button`）、変更（`.now-mark`・`.pair`）、追加（`.round-view`・`.round-heading`・`.round-courts`・`.round-court`・`.round-pairs`・`.round-rest`・`.round-nav`・`.round-nav .btn`・`.round-nav-button[aria-disabled='true']`・`.round-nav-position`・`.round-nav-back`・`.round-card .round-nav-block`）。色は変数のみ（新しい変数・16進/rgb の直書きを足さない。`.sheet::backdrop` の `rgb(17 24 39 / 55%)` は不変）。`.rest-names > span`・`.vs`・`.open`・`.me`・`.court-badge` は変更しない。
- 試験の扱い: 実行する専用試験は無い（実装と設計準拠レビューを行う）。実装後に `npx vitest run --project unit tests/presentation/styles/contrast.test.ts` を実行して合格を確かめ、結果を output に記入する

### タスク D-015: base.css（`.app[data-view='all']` の削除）
- 種別: GUI実装（非プログラム成果物。CSS）
- 対象ファイル: src/presentation/styles/base.css
- テストファイル: なし
- 依存先: なし
- 設計参照: delta-design-styles-mockups.md 「変更対象1: base.css」
- 変更内容: 64〜71行付近の `.app[data-view='all'] { … }`（コメントを含む）を削除。これ以外を変えない（`.btn:disabled` はそのまま）。
- 試験の扱い: 実行する専用試験は無い。実装後に `contrast.test.ts` を実行して合格を output に記入する

### タスク D-016: round-overview.ts のコメント（Phase 1 未検出。コメントのみ）
- 種別: 既存変更（コメントのみ。コードは不変）
- 対象ファイル: src/domain/query/round-overview.ts（14行目のコメント）
- テストファイル: なし
- 依存先: なし
- 設計参照: impact-analysis.md 「変更対象ファイル」の `round-overview.ts` 行（コメントの「V-ALL」を「現在ラウンド画面（V-ROUND）」に。理由は delta-ddd-modeling.md の V-ALL → V-ROUND の読み替えと同じ）
- 変更内容: `/** 1ラウンド分の全コート表示用データ（V-ALL・過去イベント閲覧・A-PROGRESS/A-EDIT の表示）。 */` の「V-ALL」を「現在ラウンド（V-ROUND）」に直す。クラス・型・シグネチャ・ロジックは変えない。
- 試験の扱い: 専用試験は無い。`npx vitest run --project unit tests/domain/query/round-overview-builder.test.ts` を実行して回帰を確かめる

### タスク D-017: render-events.ts のコメント（運営ページ。コメントのみ）
- 種別: 既存変更（コメントのみ。コードは不変）
- 対象ファイル: src/presentation/admin/render-events.ts（64行目のコメント）
- テストファイル: なし
- 依存先: なし
- 設計参照: delta-gui-design.md 6.3（A-EVENTS の「全コート一覧と同形式」の文言）、delta-design.md 「更新が必要な設計資料」の「運営ページのコード（`render-events.ts` のコメント）」
- 変更内容: コメントの「過去イベントの閲覧は読み取り専用で、全コート一覧と同形式で表示する」を、「全ラウンドの組み合わせを、運営ページ内の読み取り専用表示で見せる」という意味に直す（コード・表示は変えない）。
- 試験の扱い: 専用試験は無い。`npx vitest run --project browser tests/presentation/admin/render-edit.browser.test.ts tests/presentation/admin/render-progress.browser.test.ts` 等の運営ページの試験（変更なし）を実行して回帰を確かめる

### フェーズE 横断試験・統合試験

### タスク D-018: all-screens-theme.browser.test.ts（新しい画面・状態を横断走査に追加）
- 種別: 既存変更（試験ファイル）
- 対象ファイル: tests/presentation/all-screens-theme.browser.test.ts（このファイル自体が試験）
- テストファイル: 同上
- 依存先: D-002, D-007, D-008, D-009, D-014, D-015
- 設計参照: delta-design-tests.md 3（`all-screens-theme.browser.test.ts` の行）
- 変更内容: `viewerDeps` に `pinned` を追加（既定は `NO_PINNED_ROUNDS`）。`viewerAll_*` の2件を `route: 'round'` に変更（現在ラウンド・未開始）。追加: 別のラウンドを固定表示（戻るボタンあり）／最後のラウンド／自分の試合のラウンドカード（基準・別のラウンド〔休憩〕・欠席のラウンド）。いずれも既存の走査（「今ここ」の文字・属性が無い、白背景、旧ダークテーマの色が残っていない）に含める。`renderApp` の呼び出しで `pinned` を渡す（8箇所）。「走査の自己確認」は変更なし。
- テスト観点: 上記。無効ボタン（`aria-disabled="true"`）はコントラストの対象外（例外）として扱う。
- 試験の扱い: 実ブラウザ試験を実行して合格（`npx vitest run --project browser tests/presentation/all-screens-theme.browser.test.ts`）

### タスク D-019: handlers.integration.browser.test.ts（追従・固定表示の統合試験。作成・レビューまで）
- 種別: 既存変更（試験ファイル）
- 対象ファイル: tests/presentation/viewer/handlers.integration.browser.test.ts
- テストファイル: 同上
- 依存先: D-002, D-009, D-010
- 設計参照: delta-design-tests.md 3（`handlers.integration.browser.test.ts` の行）、delta-design-handlers.md 「追従と固定表示の動作（確認表）」
- 変更内容: `ui` の生成を新しい形（`pinned: NO_PINNED_ROUNDS`）に、`rerender` に `pinned: ui.pinned`。`describe('閲覧ページの追従と全コート一覧')` の `allCourts_*` 3件（`firstRender`・`lastCurrentRound`・手動スクロール後の追従）を削除し、追加: 現在ラウンド画面（`#/round`）の固定なしでの追従（AC-015）／固定ありでは動かない・戻るで新しい現在ラウンドへ（AC-014）／固定が基準に追いついたあとは追従に戻る／自分の試合の初期表示の追従（AC-026）と固定（AC-025）／名前を選び直すと初期表示に戻る（AC-021）／他のタブへ移って戻ると初期表示（AC-016）。既存の名前選択・Realtime 追従（バナー）の試験は変更なし。
- 試験の扱い: **作成・レビューまで。run_test は ⏸ 保留**（試験用 Supabase＝ローカル Supabase が必要。pending-issues.md PENDING-001 の対象に D-026 で追加する）。同じ観点を D-003 の `settlePins` 単体試験と、Step11 で作る MT-027 の実機確認で補う。

### フェーズF モック・保留の記録

### タスク D-020: mockups/style.css
- 種別: GUI実装（モック。非プログラム成果物）
- 対象ファイル: mockups/style.css
- テストファイル: なし
- 依存先: D-014
- 設計参照: delta-design-styles-mockups.md 「変更対象3: mockups/」（`style.css` の行）
- 変更内容: `.app[data-view='all']`・`.all-*`・`.floating`・`.pair`（nowrap）・`.court-col` 等の規則を削除・更新し、D-014 の viewer.css と同じ内容（ラウンド画面・切替部品・`[aria-disabled='true']`）を足す（コピー。`src/` を参照・import しない。変数は `:root` のまま）。
- 試験の扱い: 試験なし（実装と設計準拠レビュー）

### タスク D-021: mockups/viewer-round.html（新規）
- 種別: GUI実装（モック。新規ファイル）
- 対象ファイル: mockups/viewer-round.html
- テストファイル: なし
- 依存先: D-020
- 設計参照: delta-design-styles-mockups.md 「変更対象3: mockups/」（`viewer-round.html` の行）、delta-gui-design.md 2.3
- 変更内容: V-ROUND のモック（幅60px、縦に5状態）: ①現在ラウンド表示中（R3・▶・薄い青・← → 有効・戻るなし・コート A〜C・OPEN・自分の名前・休憩者）、②別のラウンド（R5・▶ なし・「現在ラウンドに戻る」）、③未開始（R1・「未開始（次のラウンド）」・← 無効）、④最後のラウンド（→ 無効）、⑤空状態。タブ「自分の試合／現在ラウンド」・バナー・フッターは従来どおり。無効の端は `aria-disabled="true"`。テスト用データ・実名・実キーを埋め込まない。
- 試験の扱い: 試験なし（実装と設計準拠レビュー）

### タスク D-022: mockups/viewer-home.html
- 種別: GUI実装（モック）
- 対象ファイル: mockups/viewer-home.html
- テストファイル: なし
- 依存先: D-020, D-021
- 設計参照: delta-design-styles-mockups.md 「変更対象3: mockups/」（`viewer-home.html` の行）、delta-gui-design.md 2.2
- 変更内容: 「次の試合」カードをラウンドカード（← 位置 →）に置き換え。参考状態を追加（別のラウンド（休憩）を表示中＝題「ラウンドの予定」・「休憩」バッジ・「次の試合に戻る」／欠席のラウンド／次の試合が無く現在ラウンドが基準　題「現在ラウンド」・「現在ラウンドに戻る」）。リンク「現在ラウンドを見る →」を `viewer-round.html` へ。タブ名「現在ラウンド」。
- 試験の扱い: 試験なし（実装と設計準拠レビュー）

### タスク D-023: mockups/viewer-state.html
- 種別: GUI実装（モック）
- 対象ファイル: mockups/viewer-state.html
- テストファイル: なし
- 依存先: D-020
- 設計参照: delta-design-styles-mockups.md 「変更対象3: mockups/」（`viewer-state.html` の行）
- 変更内容: 4つ目の `<section>` の補足「全コート一覧の空状態」を「現在ラウンド画面の空状態」に。
- 試験の扱い: 試験なし（実装と設計準拠レビュー）

### タスク D-024: mockups/index.html
- 種別: GUI実装（モック）
- 対象ファイル: mockups/index.html
- テストファイル: なし
- 依存先: D-021
- 設計参照: delta-design-styles-mockups.md 「変更対象3: mockups/」（`index.html` の行）
- 変更内容: 閲覧の一覧の「V-ALL 全コート一覧」（`viewer-all.html`）を「V-ROUND 現在ラウンド」（`viewer-round.html`）に。
- 試験の扱い: 試験なし（実装と設計準拠レビュー）

### タスク D-025: mockups/viewer-all.html の削除
- 種別: 削除（モック）
- 対象ファイル: mockups/viewer-all.html（削除）
- テストファイル: なし
- 依存先: D-022, D-024
- 設計参照: delta-design-styles-mockups.md 「変更対象3: mockups/」（`viewer-all.html` の行：削除）
- 変更内容: 削除。削除前に `viewer-all` へのリンクが `mockups/` に残っていないこと（D-022・D-024 で解消済み）を検索で確認する。
- 試験の扱い: 試験なし（リンクの残りが無いことを検索で確認）

### タスク D-026: pending-issues.md に保留の試験を追記（PENDING-001 の対象に追加）
- 種別: 既存変更（文書。非プログラム成果物）
- 対象ファイル: .aide/specs/pickleball-match-viewer/pending-issues.md
- テストファイル: なし
- 依存先: D-019
- 設計参照: delta-design-tests.md「実行できる範囲」（統合試験は PENDING-001 で保留）、本リストの「テスト方針」
- 変更内容: PENDING-001 に追記（既存の記述を変更しない）: 変更WF 202612041255-viewer-round-navigation で `tests/presentation/viewer/handlers.integration.browser.test.ts` を更新し（追従・固定表示・名前の選び直し・タブ切替の統合試験。AC-014・015・016・021・025・026）、作成・レビューまでで run_test を保留したこと。解消条件（ローカル Supabase で全件成功）は従来どおり。補う手段（`settlePins` の単体試験・MT-027）を記載。「対応状況」は「未対応」のまま、「最終更新」の行を追記する。
- 試験の扱い: 試験なし（実装と設計準拠レビュー）

## 網羅性チェック結果

### チェック回数と結果
- チェック回数: 2回（1回目: delta-design.md＋分割5本の変更項目を一覧化してタスクと照合し、「試験の『変更しない』項目」「設計資料」「コメントのみの変更」「PENDING-001 への追記」がタスクに無いことを検出して D-016・D-017・D-026 を追加。2回目: 全呼び出し元を照合し、漏れゼロを確認）
- 設計書の総変更項目数: 45件（下の C-01〜C-45）
- タスクリストの総タスク数: 親タスク 26件／実装単位 27件（サブタスク4件：D-002-1・D-002-2・D-006-1・D-007-1。サブタスクを持つ親タスク3件、持たない親タスク23件。23＋4＝27。下の「タスクサマリー」参照）
- 最終結果: **漏れなし**

### A. 差分設計の全変更項目 → タスク
| # | 変更項目（出所） | タスク |
|---|---|---|
| C-01 | `NextMatchFinder.scheduleOf` の追加（navigation-logic 変更対象1） | D-001 |
| C-02 | `round-navigation.ts` の新設（`resolveRoundNavigation`・`settlePinnedRound`・型・`NO_PINNED_ROUNDS`。navigation-logic 新規追加1） | D-002（D-002-1・D-002-2） |
| C-03 | `ViewerHomeQuery`: `AllView`・`buildAll` の削除（変更対象2） | D-003 |
| C-04 | `ViewerHomeQuery`: `RoundView`・`buildRound` の追加 | D-003 |
| C-05 | `ViewerHomeQuery`: `settlePins` の追加 | D-003 |
| C-06 | `ViewerHomeQuery`: `buildHome` の第3引数・`HomeSelection.Selected.roundCard`・`HomeRoundCard`・`RoundBaseKind` | D-003 |
| C-07 | `ViewerHomeQuery`: 基準の決め方を非公開 `baseOfRound`・`baseOfHome` に集約（W-O1） | D-003 |
| C-08 | `routing.ts`（`ViewerRoute`・`parseHash`・`#/round`・`#/all` の別名。round-screen 変更対象1） | D-004 |
| C-09 | `view-text.ts`: 文言キーの改名・削除・追加（変更対象2） | D-005 |
| C-10 | `view-text.ts`: `describeRoundEntry`・`formatRoundPosition` の追加 | D-005 |
| C-11 | `view-text.ts`: `decideAutoScroll`・`AutoScrollState` の削除 | D-005 |
| C-12 | `render-app.ts`: タブ・`RenderDeps.pinned`・画面の分岐・`markScreenKind`/`data-view` の廃止（変更対象3） | D-009 |
| C-13 | `render-home.ts`: ラウンドカード・リンク・`card()` オプション（変更対象4） | D-008 |
| C-14 | `render-round.ts` の新設（`renderRound`。名前・OPEN の表示部品の移設。新規追加1） | D-007（D-007-1） |
| C-15 | `render-round-nav.ts` の新設（`renderRoundNav`。`aria-disabled`。新規追加2） | D-006（D-006-1） |
| C-16 | `render-all.ts` の削除 | D-012 |
| C-17 | `render-all-table.ts` の削除 | D-013 |
| C-18 | `ViewerUiState`（4フィールド削除・`pinned` 追加。handlers 変更対象1） | D-010 |
| C-19 | `bindHandlers`（`show-round`・`pick-name`/`hashchange` の解除・`refresh`→`settlePins`・スクロール系と `scrollToCurrentRound` の削除。変更対象2） | D-010 |
| C-20 | `main.ts`（`ui` の初期値・`rerender`。変更対象3） | D-011 |
| C-21 | `base.css`（`.app[data-view='all']` の削除。styles 変更対象1） | D-015 |
| C-22 | `viewer.css`（削除・変更・追加・`[aria-disabled]`。変更対象2） | D-014 |
| C-23 | `mockups/style.css` | D-020 |
| C-24 | `mockups/viewer-round.html`（新規） | D-021 |
| C-25 | `mockups/viewer-home.html` | D-022 |
| C-26 | `mockups/viewer-state.html` | D-023 |
| C-27 | `mockups/index.html` | D-024 |
| C-28 | `mockups/viewer-all.html` の削除 | D-025 |
| C-29 | 試験: `render-all.browser.test.ts` の削除（tests 1） | D-012 |
| C-30 | 試験: `render-all-table.browser.test.ts` の削除（tests 1） | D-013 |
| C-31 | 試験: `round-navigation.test.ts`（新規。tests 2.1） | D-002 |
| C-32 | 試験: `render-round.browser.test.ts`（新規。tests 2.2） | D-007 |
| C-33 | 試験: `render-round-nav.browser.test.ts`（新規。tests 2.3） | D-006 |
| C-34 | 試験: `next-match-finder.test.ts`（tests 3） | D-001 |
| C-35 | 試験: `viewer-home-query.test.ts` | D-003 |
| C-36 | 試験: `view-text.test.ts` | D-005 |
| C-37 | 試験: `routing.test.ts` | D-004 |
| C-38 | 試験: `render-app.browser.test.ts` | D-009 |
| C-39 | 試験: `render-home.browser.test.ts` | D-008 |
| C-40 | 試験: `handlers.browser.test.ts` | D-010 |
| C-41 | 試験: `handlers.integration.browser.test.ts`（作成・レビューまで。保留） | D-019 |
| C-42 | 試験: `all-screens-theme.browser.test.ts` | D-018 |
| C-43 | `render-events.ts` のコメント（delta-design.md「更新が必要な設計資料」・delta-gui-design.md 6.3） | D-017 |
| C-44 | `round-overview.ts` のコメント（impact-analysis.md。Phase 1 未検出） | D-016 |
| C-45 | PENDING-001 への追記（統合試験の保留。delta-design-tests.md「実行できる範囲」） | D-026 |

**タスクにしないもの（理由付き）**: ①既存の設計書本体の更新（delta-design.md「更新が必要な設計資料」の表。Step12 の doc-sync）。②動作確認試験書（`testing/manual-test-plan.md` の MT-001・003・009・022 の改訂、MT-027〜029 の追加。Step11 工程②）。③リグレッション（既存試験の全実行、`npm run typecheck`・`lint`・`build`・`check:dist`。Step11 工程①）。④変更しない試験（`dom.browser.test.ts`・`contrast.test.ts`・`render-picker.browser.test.ts`・`render-state.browser.test.ts`・`tests/support/*`・運営ページの試験。delta-design-tests.md 4）。

### B. シグネチャ変更の全呼び出し元（impact-analysis.md。ファイル単位） → タスク
| # | 変更 | 呼び出し元ファイル → タスク |
|---|---|---|
| 1 | `ViewerUiState` | handlers.ts→D-010、main.ts→D-011、view-text.ts→D-005、handlers.browser.test.ts→D-010、handlers.integration.browser.test.ts→D-019、view-text.test.ts→D-005 |
| 2 | `RenderDeps.pinned`（**Phase 1 未検出を含む**） | render-app.ts→D-009、main.ts→D-011、render-app.browser.test.ts→D-009、all-screens-theme.browser.test.ts→D-018、handlers.browser.test.ts→D-010、handlers.integration.browser.test.ts→D-019 |
| 3 | `ViewerRoute`・`parseHash`・`#/all` | render-app.ts→D-009、render-home.ts→D-008、routing.ts→D-004、handlers.ts→D-010、main.ts→D-011、routing.test.ts→D-004、render-app.browser.test.ts→D-009、render-home.browser.test.ts→D-008、handlers.browser.test.ts→D-010、handlers.integration.browser.test.ts→D-019、all-screens-theme.browser.test.ts→D-018、dom.browser.test.ts→変更なし（サンプル文字列） |
| 4 | `buildAll`・`AllView` の削除 | viewer-home-query.ts→D-003、render-app.ts→D-009、render-all.ts→D-012、render-all-table.ts→D-013、viewer-home-query.test.ts→D-003、render-all.browser.test.ts→D-012、render-all-table.browser.test.ts→D-013 |
| 5 | `buildHome` の第3引数・`roundCard` | viewer-home-query.ts→D-003、render-app.ts→D-009、render-home.ts→D-008、viewer-home-query.test.ts→D-003、render-home.browser.test.ts→D-008、handlers.ts（`buildPicker` のみ。変更不要） |
| 6 | `NextMatchFinder.scheduleOf` | 新規の呼び出し：viewer-home-query.ts→D-003、試験 next-match-finder.test.ts→D-001 |
| 7 | `renderAll`・`renderAllTable` | render-app.ts→D-009、render-all.ts→D-012、render-all-table.ts→D-013、試験2本→D-012・D-013 |
| 8 | `decideAutoScroll`・`AutoScrollState`・`scrollToCurrentRound`・`scroll-current` | handlers.ts→D-010、view-text.ts→D-005、view-text.test.ts→D-005、handlers.browser.test.ts→D-010、render-all.ts→D-012、render-all.browser.test.ts→D-012、mockups/viewer-all.html→D-025 |
| 9 | `VIEWER_MESSAGES` のキー | render-app.ts→D-009、render-home.ts→D-008、render-all.ts→D-012、render-all-table.ts→D-013、view-text.ts→D-005、view-text.test.ts→D-005、文字列依存の試験 render-app.browser→D-009・render-home.browser→D-008・handlers.integration.browser→D-019、render-picker.ts・render-state.ts→変更しないキーのみで変更不要 |
| 10 | `data-view`・`markScreenKind` | base.css→D-015、viewer.css→D-014、render-app.ts→D-009、render-app.browser.test.ts→D-009、mockups/style.css→D-020、mockups/viewer-all.html→D-025 |
| 11 | CSS クラス（`.all-*`・`.court-cell` 等・`.now-mark`・`.pair`） | viewer.css→D-014、mockups/style.css→D-020、mockups/viewer-all.html→D-025、render-all*.ts→D-012・D-013、試験2本→D-012・D-013、all-screens-theme.browser.test.ts→D-018、tests/support/browser-dom.ts（**Phase 1 未検出**。viewer.css を読むだけで変更不要。Step11 工程①で全閲覧ブラウザ試験を実行して確認） |
| 12 | `mockups/viewer-all.html` へのリンク | mockups/index.html→D-024、mockups/viewer-home.html→D-022、削除本体→D-025 |
| 13 | 変更しない型・関数（`RoundOverviewBuilder`・`RoundOverview` 等） | 変更不要。共用する運営ページの試験を Step11 工程①で全件実行（D-016 で `round-overview-builder.test.ts` も実行） |
| 14 | 新規ファイルの import 適合（`eslint.config.js`・`scripts/lib/dist-check.mjs`） | **Phase 1 未検出**。D-002・D-006・D-007 の設計準拠・コード品質レビューで import 先を確認し、Step11 工程①で `npm run lint`・`npm run build`・`npm run check:dist` を実行 |

- Phase 1 で未検出だった呼び出し元のタスク化: `handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts` の `renderApp` の `deps` → D-010・D-019・D-018、`round-overview.ts` のコメント → D-016。確認のみのもの（`tests/support/browser-dom.ts`・`eslint.config.js`・`dist-check.mjs`）→ Step11 工程①。
- タスクの無い変更・呼び出し元は、上記「タスクにしないもの」を除いて 0 件。

## タスクサマリー
- 親タスク 26件（新規追加 1・GUI実装 11・既存変更 11・削除 3）
  - 新規追加: D-002
  - GUI実装: D-006、D-007、D-008、D-009、D-014、D-015、D-020、D-021、D-022、D-023、D-024
  - 既存変更: D-001、D-003、D-004、D-005、D-010、D-011、D-016、D-017、D-018、D-019、D-026
  - 削除: D-012、D-013、D-025
- 実装単位 27件（サブタスク 4件：D-002-1、D-002-2、D-006-1、D-007-1。サブタスクを持たない親タスク 23件）
- Wave: 7。最大並列度 6（W1）。構成は W1：6・W2：5・W3：4・W4：3・W5：4・W6：3・W7：1
- テストを実行するタスク: D-001、D-002、D-003、D-004、D-005、D-006、D-007、D-008、D-009、D-010、D-018（単体 5・実ブラウザ 6）、回帰確認のみ実行するタスク: D-014、D-015（`contrast.test.ts`）、D-016（`round-overview-builder.test.ts`）、D-017（運営ページの試験）
- **⏸ 保留（run_test）: D-019（1件。統合試験。PENDING-001 の対象）**
- 試験なし（工程「対象外」）: D-011（main.ts）、D-012・D-013・D-025（削除）、D-020〜D-024（モック）、D-026（文書）

## IMPL-PROGRESS-MARKER
## 実装進捗（Step10。タスクごとに更新。完了＝全工程 ✅ done／➖ skip。詳細は impl-process-checklist.md）

| タスク | Wave | 状態 |
|---|---|---|
| D-001 | W1 | ✅ 完了 |
| D-002（D-002-1・D-002-2） | W1 | ✅ 完了 |
| D-004 | W1 | ✅ 完了 |
| D-005 | W1 | ✅ 完了 |
| D-014 | W1 | ✅ 完了（contrast.test.ts 85件パス） |
| D-015 | W1 | ✅ 完了（contrast.test.ts 85件パス） |
| D-003 | W2 | ✅ 完了（53件パス） |
| D-006（D-006-1） | W2 | ✅ 完了（ブラウザ27件パス） |
| D-016 | W2 | ✅ 完了 |
| D-017 | W2 | ✅ 完了 |
| D-020 | W2 | ✅ 完了 |
| D-007（D-007-1） | W3 | ✅ 完了（ブラウザ27件パス） |
| D-008 | W3 | ✅ 完了（ブラウザ42件パス） |
| D-021 | W3 | ✅ 完了 |
| D-023 | W3 | ✅ 完了 |
| D-009 | W4 | ✅ 完了（ブラウザ36件パス） |
| D-022 | W4 | ✅ 完了 |
| D-024 | W4 | ✅ 完了 |

| D-010 | W5 | ✅ 完了（ブラウザ26件パス） |
| D-012 | W5 | ✅ 完了（削除。参照の残り0件） |
| D-018 | W5 | ✅ 完了（ブラウザ54件パス） |
| D-025 | W5 | ✅ 完了（削除。mockups 4画面をヘッドレス Chrome 幅360pxで確認） |
| D-011 | W6 | ✅ 完了（typecheck・build 成功） |
| D-013 | W6 | ✅ 完了（削除。参照の残り0件） |
| D-019 | W6 | 作成・レビュー完了。run_test は ⏸ 保留（PENDING-001 の対象） |
| D-026 | W7 | ✅ 完了（PENDING-001 に追記） |

Step10 の全体検査（W7 完了後）: typecheck 成功／lint 0件／単体 69ファイル 1370件パス／ブラウザ 41ファイル 1054件パス／build 成功／check:dist 成功。
工程チェック表の集計: ✅ done 98・➖ skip 39・⏸ 保留 1（D-019::run_test）・⬜ todo 0。
