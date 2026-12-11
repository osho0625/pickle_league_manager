# 差分タスクリスト（変更WF 202612081900-practice-simplify-header）

> 入力: delta-design.md（索引）と分割ファイル6件（delta-design-header-routing.md・delta-design-practice-modal.md・delta-design-practice-play.md・delta-design-viewer.md・delta-design-css-layout.md・delta-design-tests.md）、impact-analysis.md（更新版）、approach.md、program-structure.md、dev-environment.md（テスト実行は `npx vitest run --project unit|browser`、型検査は `npm run typecheck`、lint は `npm run lint`）。
> タスク分解は impl-task-planning（差分モード）に従う。サブエージェントは起動できないため、実行者が change-task-planner-prompt.md の手順（ステップ1〜6）を自分で実行した。
> 規則: 1親タスク＝1つの変更対象ファイル（＋そのテストファイル）。新規の公開関数は1サブタスク＝1公開関数。既存関数の変更だけの親タスクはサブタスクなし。**同じウェーブで同じファイル（実装・試験とも）を複数タスクが触らない**。同じファイルを触るタスクは依存関係でウェーブをずらした。1ウェーブは最大6タスク（coding-test-2review の同時起動の上限）。
> 画面を共有する複数ファイルの試験（`admin-layout`・`render-admin-app`・`practice-screens`・`practice-flow`・`all-screens-theme`・`contrast`）は、所有するタスクを1つに決めた（下の「試験ファイルの所有」）。試験だけを更新する親タスクは D-030・D-031（対象ファイルは試験のみ）。

## 依存関係グラフ

```mermaid
graph TD
  D001[D-001 practice-ui-state] --> D014[D-014 render-tab-bars]
  D001 --> D015[D-015 screen-memory]
  D001 --> D016[D-016 handler-practice-modal 新規]
  D001 --> D017[D-017 render-practice-modal 新規]
  D001 --> D021[D-021 handler-practice]
  D001 --> D026[D-026 CSS 追加フォーム・タブバー・見出し]
  D002[D-002 icon-button] --> D018[D-018 render-practice-roster]
  D002 --> D022[D-022 render-admin-app ヘッダー]
  D002 --> D027[D-027 CSS ヘッダー]
  D003[D-003 admin routing] --> D025[D-025 handlers]
  D004[D-004 viewer routing] --> D007[D-007 viewer render-app]
  D005[D-005 viewer render-practice-today] --> D006[D-006 viewer render-practice]
  D006 --> D007
  D008[D-008 handler-practice-settings] --> D016
  D009[D-009 handler-practice-roster] --> D016
  D010[D-010 handler-practice-play] --> D021
  D011[D-011 render-practice-member-setting] --> D017
  D012[D-012 render-practice-round] --> D019[D-019 render-practice-play]
  D012 --> D029[D-029 CSS 名前ボタン・整理]
  D014 --> D022
  D014 --> D027
  D016 --> D021
  D016 --> D025
  D017 --> D023[D-023 render-admin-app 練習画面・モーダル]
  D017 --> D025
  D017 --> D028[D-028 CSS モーダル]
  D018 --> D020[D-020 render-practice]
  D018 --> D029
  D019 --> D020
  D019 --> D029
  D020 --> D023
  D022 --> D023
  D022 --> D027
  D023 --> D024[D-024 main]
  D023 --> D025
  D023 --> D028
  D026 --> D027
  D027 --> D028
  D028 --> D029
  D020 --> D030[D-030 練習の結合試験]
  D021 --> D030
  D023 --> D030
  D025 --> D030
  D029 --> D030
  D023 --> D031[D-031 テーマ・コントラスト試験]
  D027 --> D031
  D028 --> D031
  D029 --> D031
```

実行リンク（矢印の左が完了したら右を開始）:
- D-001 → D-014, D-015, D-016, D-017, D-021, D-026
- D-002 → D-018, D-022, D-027
- D-003 → D-025
- D-004, D-005 → D-006 → D-007
- D-008, D-009 → D-016 → D-021, D-025
- D-010 → D-021
- D-011 → D-017 → D-023, D-025, D-028
- D-012 → D-019 → D-020 → D-023 → D-024, D-025, D-028
- D-014, D-002 → D-022 → D-023, D-027
- D-026 → D-027 → D-028 → D-029 → D-030, D-031

## ウェーブ（依存先が全て前のウェーブで完了しているタスクの組。同じウェーブでファイルの衝突なし）

| ウェーブ | タスク（同時に実行できる組） | 触るファイル（実装／試験）の衝突確認 |
|---|---|---|
| ウェーブ1 | D-001, D-002, D-003, D-004, D-005, D-008 | practice-ui-state／icon-button／admin routing／viewer routing／viewer render-practice-today／handler-practice-settings と、それぞれの試験。すべて別ファイル |
| ウェーブ2 | D-006, D-009, D-010, D-011, D-012, D-014 | viewer render-practice／handler-practice-roster／handler-practice-play／render-practice-member-setting／render-practice-round／render-tab-bars と、それぞれの試験。すべて別ファイル |
| ウェーブ3 | D-013, D-015, D-016, D-017, D-018, D-019 | handler-tabs／screen-memory／handler-practice-modal（新規）／render-practice-modal（新規）／render-practice-roster／render-practice-play と、それぞれの試験（新規の試験を含む）。すべて別ファイル |
| ウェーブ4 | D-007, D-020, D-021, D-022, D-026 | viewer render-app／render-practice／handler-practice／render-admin-app／admin.css（admin-layout 試験）。すべて別ファイル |
| ウェーブ5 | D-023, D-027 | render-admin-app（D-022 はウェーブ4で完了済み）／admin.css（D-026 はウェーブ4で完了済み） |
| ウェーブ6 | D-024, D-025, D-028 | main.ts／handlers.ts／admin.css（D-027 はウェーブ5で完了済み）と render-practice-modal 試験（D-017 はウェーブ3で完了済み） |
| ウェーブ7 | D-029 | admin.css・admin-layout 試験（D-028 はウェーブ6で完了済み） |
| ウェーブ8 | D-030, D-031 | practice-screens・practice-flow 試験／all-screens-theme・contrast 試験。別ファイル |

- ウェーブ数: 8。タスク数: 親タスク 31 件、サブタスク 7 件。
- ウェーブ内の同時起動の上限は 6（coding-test-2review）。最大のウェーブは 6 タスク（ウェーブ1〜3）。

## 試験ファイルの所有（複数のタスクが触りうる試験は、所有するタスクを1つに決める）

| 試験ファイル | 所有するタスク | 理由 |
|---|---|---|
| tests/presentation/admin/admin-layout.browser.test.ts | D-026（追加フォーム・タブバー・見出し）→ D-027（ヘッダー）→ D-029（名前ボタン・`mountScoreRow`・`mountRoster`・削除したスタイルの節）。ウェーブをずらして順に所有 | `admin.css` の変更と同じ順序（同じファイルの変更は逐次） |
| tests/presentation/admin/render-admin-app.browser.test.ts | D-022（ヘッダー・NoEvent）→ D-023（練習の画面・モーダルの描画） | 同上 |
| tests/presentation/admin/handlers.browser.test.ts・handlers.integration.browser.test.ts | D-025 | Esc・外側タップ・`.event-button`・logout・`.top-tab`・`#/events` をまとめて更新 |
| tests/presentation/admin/handler-practice.browser.test.ts・handler-dispatch.browser.test.ts | D-021 | 振り分けと `practice-settings-open` のトグルの試験 |
| tests/presentation/admin/render-practice-modal.browser.test.ts | D-017（描画の構造）→ D-028（幅 320px・中だけスクロール・白背景の寸法） | 新規ファイルを2つのタスクが順に所有 |
| tests/presentation/admin/practice-screens.browser.test.ts・tests/presentation/practice-flow.browser.test.ts | D-030（試験のみ） | 練習の通し。すべての実装が終わってから更新 |
| tests/presentation/all-screens-theme.browser.test.ts・tests/presentation/styles/contrast.test.ts | D-031（試験のみ） | 画面全体の白背景・コントラスト。CSS が終わってから更新 |
| tests/presentation/admin/dom.browser.test.ts（`#/events` 1か所） | D-022 | ヘッダーのイベント名ボタンの記述の確認 |

## タスク一覧

共通: 実装は src/presentation 配下。試験は `tests/presentation` 配下。各タスクの完了条件に「`npm run typecheck` の対象外のエラーを増やさない」（タスクの途中で呼び出し元の型エラーが残るのは、後続タスクで直す依存関係に従うため許容。最終は全タスク完了後に全体で通す）。

### ウェーブ1

### タスク D-001: practice-ui-state.ts（下部画面の許可リスト・モーダルの状態）
- 種別: 既存変更＋新規関数
- 対象ファイル: src/presentation/admin/practice-ui-state.ts
- テストファイル: tests/presentation/admin/practice-ui-state.test.ts
- 依存先: なし
- 設計参照: delta-design-practice-modal.md の M-1（before→after）、delta-object-design.md 1章・6章（`activePracticeModal`）
- 内容: `PRACTICE_VIEWS` を3値に、`SUSPENDED_PRACTICE_VIEWS = ['standings']` を追加、`PracticeView` を両方の和に。`PracticeModal` 型を追加。`PracticeUiState` のフィールドは変えない
- テスト観点:
  - `PRACTICE_VIEWS` が [play, roster, settings] の3値で、`PracticeView` は standings を含む
  - `activePracticeModal`: ⚙のみ・✐のみ・両方 null・両方あるときは⚙が優先
  - `createPracticeUiState` の初期値が変わらない

#### サブタスク
- D-001-1: activePracticeModal（新規。公開関数1つ）

### タスク D-002: icon-button.ts（ログアウトの絵・ポップアップの属性）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/icon-button.ts
- テストファイル: tests/presentation/admin/icon-button.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-header-routing.md の H-5
- 内容: `IconKind` に `'logout'` を追加し絵（扉と矢印）を `SHAPES` に追加。`renderIconButton` の options に `haspopup?: 'dialog'` を追加し、指定時だけ `aria-haspopup="dialog"` を付ける
- テスト観点:
  - logout のボタンが 48px×48px、絵は `aria-hidden`、見える文字なし
  - `haspopup` 指定時だけ `aria-haspopup="dialog"`。`expanded` の動作は変わらない
  - 既存の gear・pencil・trash の出力が変わらない

#### サブタスク
- D-002-1: renderIconButton（`haspopup` の追加と logout の絵。公開関数1つ）

### タスク D-003: routing.ts（運営ページ。#/events を既知から外す）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/routing.ts
- テストファイル: tests/presentation/admin/routing.test.ts
- 依存先: なし
- 設計参照: delta-design-header-routing.md の H-6
- 内容: `ROUTE_OF_HASH` から `'#/events'` を外す。`parseAdminHash` の規則4のコメントを更新。`AdminRoute` の `'events'`・`hashOfRoute` は残す
- テスト観点:
  - 交流戦・練習・未確定のいずれでも `#/events` が events を返さない（交流戦は記憶した画面、練習は practice、未確定は progress）
  - `isKnownAdminHash('#/events')` が false。他のハッシュの結果は変わらない

### タスク D-004: routing.ts（閲覧ページ。練習の #/total を今日に）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/routing.ts
- テストファイル: tests/presentation/viewer/routing.test.ts
- 依存先: なし
- 設計参照: delta-design-viewer.md の V-3
- 内容: `parseHash(hash, 'practice')` が常に `'today'`。交流戦の分岐は変えない。`PRACTICE_HASHES`・`ViewerRoute` は残す
- テスト観点:
  - 練習で `#/total`・`#/today`・空・不明のいずれも `today`
  - 交流戦の `#/round`・`#/all`・空の結果が変わらない

### タスク D-005: render-practice-today.ts（閲覧ページ。結果の列・「結果」の行を外す）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/render-practice-today.ts
- テストファイル: tests/presentation/viewer/render-practice-today.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-viewer.md の V-1
- 内容: コート表を「コート｜ペア1｜ペア2」の3列に。自分のカードの「結果」行を出さない。`formatScore` の import を外す
- テスト観点:
  - コート表の見出しが3つで「結果」がない。各行が3セル
  - 自分のカードが「コート・パートナー」「相手」の2行。休み・不参加・出ていないときの表示が変わらない
  - 結果が入っているデータを渡しても点数・「—」が出ない

### タスク D-008: handler-practice-settings.ts（⚙を開く・閉じる）
- 種別: 既存変更＋新規関数
- 対象ファイル: src/presentation/admin/handler-practice-settings.ts
- テストファイル: tests/presentation/admin/handler-practice-settings.browser.test.ts（新規）、tests/presentation/admin/render-practice-settings.browser.test.ts（`practice-settings-open` の1か所の更新）
- 依存先: なし
- 設計参照: delta-design-practice-modal.md の M-4
- 内容: `openMemberSettings` をトグルでなく「開く」に。✐の状態（`editingMemberId`・入力・`editError`）を捨て、`ui.returnFocusKey = '#practice-member-gear-<id>'` を記録。`closeMemberSettings(ctx)` を追加
- テスト観点:
  - 開く: `settingsMemberId` が設定され、同じ人をもう一度呼んでも閉じない。✐が開いていれば捨てる。`returnFocusKey` が記録される。名簿にいない人は無視
  - `closeMemberSettings`: `settingsMemberId`・`settingsError` が null。再描画が1回
  - 他の設定操作（ペア種類・ペアにしない・対戦させない・固定ペア）が変わらない

#### サブタスク
- D-008-1: openMemberSettings（既存変更。公開関数1つ）
- D-008-2: closeMemberSettings（新規。公開関数1つ）

### ウェーブ2

### タスク D-006: render-practice.ts（閲覧ページ。切替・通算成績を描かない）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/render-practice.ts
- テストファイル: tests/presentation/viewer/render-practice-no-result.browser.test.ts（新規）
- 依存先: D-005
- 設計参照: delta-design-viewer.md の V-2
- 内容: `renderPracticeMain(model)`（`route` を外す）は「名前を選ぶボタン＋今日の試合」だけ。`viewToggle`・`renderTotal` に `export` を付けて残し、JSDocを「一時停止中」に直す
- テスト観点:
  - 練習の本文に「今日の試合／通算成績」の切替と通算成績の表と注記がない（AC-063）
  - 結果の列・「結果」の行・「—」・点数がない。組み合わせと休みの人だけを出す
  - `viewToggle`・`renderTotal` を直接呼んで従来どおりの表示（残したコードが動く）

### タスク D-009: handler-practice-roster.ts（✐を開く）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-practice-roster.ts
- テストファイル: tests/presentation/admin/handler-practice-roster.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-practice-modal.md の M-4
- 内容: `startEditMember` が、⚙の状態（`settingsMemberId`・`settingsError`）を捨て、`ui.returnFocusKey = '#practice-member-edit-<id>'` を記録する。`saveMember`・`cancelEditMember`・`removeMember` は変えない
- テスト観点:
  - ✐を開くと⚙の状態が捨てられ、フォーカス復帰先が記録される
  - 保存成功で閉じる（`editingMemberId` が null）、失敗で開いたまま理由を出す
  - `cancelEditMember` が入力を破棄して名前・性別が変わらない

### タスク D-010: handler-practice-play.ts（名前のタップで選んで入れ替える）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-practice-play.ts
- テストファイル: tests/presentation/admin/handler-practice-play.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-practice-play.md の P-3
- 内容: `pickSwap` が `swapMode` を見ない（1回目＝選択、同じ名前＝解除、別の名前＝入れ替え、成否にかかわらず選択を解除）。`startSwap`・`cancelSwap`・`redoRound`・`commitScore`・`startRound` は変えない
- テスト観点:
  - モードを開始しなくても、名前を1回タップで選択、2回目に同じ名前で解除、別の名前で入れ替え（AC-033〜035）
  - 別コート・休みの人・同じペアの相手と入れ替えできる（AC-034・037）。休みどうしは理由を出し、選択を解除
  - 禁止設定・固定ペアに反する入れ替えも警告なしで受け付ける（AC-038）
  - 保存失敗（拒否）で選択が解除され、`roundError` に理由が入る（AC-039）
  - 人が変わった試合の結果が「結果なし」に戻り、変わらない試合は変わらない（AC-042）
  - 新しいラウンドを組むと選択が解除される（AC-040）。`commitScore` が関数として動く

### タスク D-011: render-practice-member-setting.ts（⚙の中身。見出しを出さない）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice-member-setting.ts
- テストファイル: tests/presentation/admin/render-practice-member-setting.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-practice-modal.md の M-2
- 内容: `renderMemberSetting` の先頭の `h3`（「〇〇さんの設定」）を出さない。他の項目・id・`data-*` は変えない
- テスト観点:
  - 見出し（`h3`）がない。ペア種類・ペアにしない・対戦させない・固定ペア・解除・注記・理由（`role=alert`）が今と同じ（AC-009・015）
  - 相手の候補は名簿の全員（本人を除く）

### タスク D-012: render-practice-round.ts（組み合わせだけ・名前をボタンに）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice-round.ts
- テストファイル: tests/presentation/admin/render-practice-round.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-practice-play.md の P-1
- 内容: `RoundCardInput` から `swapMode`・`onScore`・`reducedMotion` を外す。`renderName` を最新のラウンドなら常にボタン（`aria-pressed`）に。`renderMatch` を `div.practice-pairs`（ペアA・vs・ペアBの縦並び・ドラムなし）に。`renderDrum`・`renderOperations` は `export` を付けて残し、専用の入力の型（`DrumInput`・`OperationsInput`）に切り出す。`renderRoundCard` から `renderOperations` を呼ばない
- テスト観点:
  - 最新ラウンド: コートの4人と休みの人の名前がボタン（`data-action="practice-swap-pick"`・`aria-pressed`）。`swapFirst` の人だけ true
  - 最新でないラウンド: 名前は文字だけ（ボタンでない）
  - ドラムロール・点数・「結果あり」「結果なし」・「作り直し」「入れ替え」「取消」が出ない（AC-023・024・030・031）
  - 名簿にいない人は名前の控え・「（削除した人）」で表示。休みの人の行が残る
  - `renderDrum`・`renderOperations` を直接呼んで従来どおりの要素を返す（残したコードが動く。AC-026）

### タスク D-014: render-tab-bars.ts（ヘッダー内の切替・下部タブの項目数）
- 種別: 既存変更＋新規関数
- 対象ファイル: src/presentation/admin/render-tab-bars.ts
- テストファイル: tests/presentation/admin/render-tab-bars.browser.test.ts
- 依存先: D-001
- 設計参照: delta-design-header-routing.md の H-4
- 内容: `renderTopTabs`・`TOP_TAB_MODES` を削除し `renderModeToggle(mode)` を追加。`PRACTICE_TAB_ITEMS` の JSDoc を「3項目」に。`PRACTICE_TAB_LABELS` は `standings` を含めたまま
- テスト観点:
  - `renderModeToggle`: `div.mode-toggle[role=group]`・2つのボタン・文言「練習」「交流戦」・`aria-pressed`・`data-action="switch-tab"`・`data-mode`。未確定でどちらも false（AC-045・046）
  - `PRACTICE_TAB_ITEMS` が [play, roster, settings] の3項目・「成績」がない・並びが `PRACTICE_VIEWS` と一致（AC-017）
  - `renderBottomTabBar` の役割・属性が変わらない（AC-021）

#### サブタスク
- D-014-1: renderModeToggle（新規。公開関数1つ）

### ウェーブ3

### タスク D-013: handler-tabs.ts（イベント管理から戻る分岐を外す）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-tabs.ts
- テストファイル: tests/presentation/admin/handler-tabs.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-header-routing.md の H-6
- 内容: `EVENTS_HASH` と、同じタブの再押しで `#/events` から戻る分岐を削除。`switchTab` のその他（保存・DLG-8・通信失敗時の通知）は変えない
- テスト観点:
  - 同じモードの再押しは何もしない（ナビゲートしない・保存しない）
  - 切替の動作（モードの切替・ハッシュ移動・DLG-8・通信できないときの通知・公開ページへの反映）が変わらない（AC-046）

### タスク D-015: screen-memory.ts（記憶が「成績」の端末は「試合」）
- 種別: 既存変更（コメントのみ）
- 対象ファイル: src/presentation/admin/screen-memory.ts
- テストファイル: tests/presentation/admin/screen-memory.browser.test.ts
- 依存先: D-001
- 設計参照: delta-design-header-routing.md の H-6（screen-memory）
- 内容: JSDoc（許可リストの「4画面」→「3画面」）の更新のみ。コードは変えない
- テスト観点:
  - 記憶が `standings` のとき `rememberedPracticeView` が `play` を返し、`rememberScreens` が記憶を `play` に書き換える（AC-020。再読み込み・再ログインを想定）
  - 記憶が play・roster・settings のときはそのまま復元される

### タスク D-016: handler-practice-modal.ts（新規。モーダルを閉じる）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/handler-practice-modal.ts
- テストファイル: tests/presentation/admin/handler-practice-modal.browser.test.ts（新規）
- 依存先: D-001, D-008, D-009
- 設計参照: delta-design-practice-modal.md の M-4、delta-object-design.md の 3章・6章
- 内容: `closePracticeModal(ctx)`（`activePracticeModal` が edit なら `cancelEditMember`、settings なら `closeMemberSettings`、null なら何もしない）
- テスト観点:
  - ✐を閉じると入力内容が破棄され、名前・性別が変わらない（確認を出さない。AC-015）
  - ⚙を閉じても設定が残る
  - 何も開いていないときは状態も再描画も変えない
  - `returnFocusKey` を変更しない

#### サブタスク
- D-016-1: closePracticeModal（新規。公開関数1つ）

### タスク D-017: render-practice-modal.ts（新規。練習用モーダルの描画）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/render-practice-modal.ts
- テストファイル: tests/presentation/admin/render-practice-modal.browser.test.ts（新規。構造の試験。寸法の試験は D-028 が引き継ぐ）
- 依存先: D-001, D-011
- 設計参照: delta-design-practice-modal.md の M-3、delta-object-design.md の 2章・6章・7章
- 内容: `PRACTICE_MODAL_ID` と `renderPracticeModal(input)`。⚙（`renderMemberSetting`）と✐（入力欄・性別ボタン・保存・失敗理由）の `<dialog>`、見出し、「閉じる」ボタン。名簿にいない人・何も開いていないときは null
- テスト観点:
  - `role="dialog"`・`aria-modal="true"`・`aria-labelledby`・見出しに対象の人の名前（AC-011）
  - 「閉じる」ボタン（`data-action="practice-modal-close"`）があり高さ 48px 以上（AC-013）
  - ⚙: 今のパネルと同じ項目、相手は名簿の全員（本人を除く）（AC-009）
  - ✐: 入力欄に現在の名前・性別ボタンと選択・保存ボタン・失敗理由（`role=alert`）。入力欄が `autofocus`（AC-010・012）
  - ⚙と✐が両方設定されているときは⚙。名簿にいない ID は null

#### サブタスク
- D-017-1: renderPracticeModal（新規。公開関数1つ）

### タスク D-018: render-practice-roster.ts（行の展開を廃止・追加フォームの構造）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice-roster.ts
- テストファイル: tests/presentation/admin/render-practice-roster.browser.test.ts
- 依存先: D-002
- 設計参照: delta-design-practice-modal.md の M-2
- 内容: `RosterRenderInput` から `settings` を外す（`MemberSettingsBook` の import も削除）。`renderMemberRow` の行内展開（設定パネル）と `renderEditRow` を廃止。⚙・✐に `haspopup: 'dialog'` を付け、`expanded` をやめる。追加フォームの DOM 順は変えない
- テスト観点:
  - ⚙・✐を押す前後で名簿の行の並び・高さが変わらない。行の下に展開する要素（`.practice-member-setting`・修正行）が存在しない（AC-007・008）
  - ⚙・✐に `aria-haspopup="dialog"` があり `aria-expanded` がない。id・`data-action`・`aria-label` が変わらない
  - 追加フォーム・CSV・人数・参加トグル・ゴミ箱が変わらない（AC-006・059）

### タスク D-019: render-practice-play.ts（試合の画面の入力）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice-play.ts
- テストファイル: tests/presentation/admin/render-practice-play.browser.test.ts（新規）
- 依存先: D-012
- 設計参照: delta-design-practice-play.md の P-2
- 内容: `PlayRenderInput` から `onScore`・`reducedMotion` を外す。`renderPlay` が `renderRoundCard` へ `swapMode`・`onScore`・`reducedMotion` を渡さず、`swapFirst: ui.swapFirst` だけを渡す。「次の試合を組む」・コート数・人数不足の案内・名簿が空の案内・今日のラウンドの絞り込みと並びは変えない
- テスト観点:
  - 今日のラウンドが新しい順・最新だけ名前がボタン（AC-036）。`ui.swapFirst` の人が選択状態
  - ドラムロール・「作り直し」「入れ替え」がない。「次の試合を組む」とコート数の入力がある（AC-029）
  - 参加者が4人未満で理由を出す・名簿が空で案内を出す

### ウェーブ4

### タスク D-007: render-app.ts（閲覧ページ。練習の本文の呼び出し）
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/render-app.ts
- テストファイル: tests/presentation/viewer/render-app.browser.test.ts、tests/presentation/viewer/handlers.browser.test.ts、tests/presentation/viewer/handlers.integration.browser.test.ts（`#/total` の期待の更新）
- 依存先: D-004, D-006
- 設計参照: delta-design-viewer.md の V-3
- 内容: `renderPracticeMain(practice)`（`deps.route` を渡さない）。交流戦の `deps.route === 'round'` の判定は変えない
- テスト観点:
  - 練習の公開ページ全体で、結果・通算成績・切替（`practice-show-total`）がない（AC-063・AC-058）
  - `#/total` を開いても今日の試合を出す。交流戦の表示が変わらない
  - 名前選択・休み・不参加の表示が変わらない

### タスク D-020: render-practice.ts（練習の本文の入力）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice.ts
- テストファイル: tests/presentation/admin/render-practice.browser.test.ts
- 依存先: D-018, D-019
- 設計参照: delta-design-practice-play.md の P-2、delta-design-practice-modal.md の M-2
- 内容: `PracticeRenderInput` から `onScore`・`reducedMotion` を外す（`ScoreCommit` の import を削除）。`renderRoster({ roster, ui })`、`renderPlay({ record, today, ui })`。`standings` の case と `renderStandingsPanel` は残す
- テスト観点:
  - 試合・名簿・対戦設定の各画面が描かれる。`ui.view = 'standings'` を直接設定したときは成績の表示が従来どおり動く（残したコード。AC-019）
  - 読み込み中のスケルトンと保存状態バーが変わらない（AC-060）

### タスク D-021: handler-practice.ts（操作の振り分け）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-practice.ts
- テストファイル: tests/presentation/admin/handler-practice.browser.test.ts、tests/presentation/admin/handler-dispatch.browser.test.ts
- 依存先: D-001, D-010, D-016
- 設計参照: delta-design-practice-modal.md の M-5、delta-design-practice-play.md の P-4
- 内容: `dispatchRoster` から `practice-member-edit-cancel`、`dispatchPlay` から `practice-redo`・`practice-swap-start`・`practice-swap-cancel` を外し、不要になった import（`cancelEditMember`・`cancelSwap`・`redoRound`・`startSwap`）を削除。`practice-modal-close` を `closePracticeModal` へ振り分け。`practice-view` で `swapFirst = null`。`syncStandingsRefresh` 系は変えない
- テスト観点:
  - `practice-modal-close` で開いているモーダルが閉じる。`practice-redo`・`practice-swap-start`・`practice-swap-cancel`・`practice-member-edit-cancel` を送っても状態が変わらない（未知の `practice-*` として無視。AC-030・031）
  - `practice-view` で `standings` を指定しても画面が切り替わらない。切り替えで選択状態が解除される（AC-018・040）
  - `practice-settings-open` がトグルでなく開く動作になったこと、`syncStandingsRefresh` の試験（`view = 'standings'` を直接設定）が変わらず成功する

### タスク D-022: render-admin-app.ts（A: ヘッダー・NoEvent）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-admin-app.ts
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts、tests/presentation/admin/dom.browser.test.ts（`#/events` の1か所の確認）
- 依存先: D-002, D-014
- 設計参照: delta-design-header-routing.md の H-1・H-2
- 内容: `header` を「チーム名（`title`・`aria-label`）・`renderModeToggle`・ログアウトのアイコン（`header-logout`）」の3部品に。`headerStatusText`・`showEventEntry` を削除（`formatClock` の import も削除）。`MessageAction` から `'events'` を外し、NoEvent の文言を「現在のイベントがありません」（リンクなし）に。`body()` の `events` の分岐は残す
- テスト観点:
  - ログイン後のすべての画面（練習・交流戦・メッセージ・読み込み中）でヘッダーがチーム名・切替・ログアウトの3部品だけ・この順（AC-043）
  - イベント名ボタン・状態表示・「運営」「モード切替」がない。交流戦でも同じ（AC-051・052）
  - チーム名の省略用の属性（`title`・`aria-label`）。名前が空のときは要素を作らない（AC-044）
  - ログアウトは `aria-label="ログアウト"`、見える文字なし、`data-action="logout"`（AC-047）
  - NoEvent にイベント管理へのリンクがない（AC-053）。交流戦の下部タブ・本文が変わらない（AC-055）

### タスク D-026: admin.css（追加フォーム・タブバーの幅・成績の見出し）
- 種別: 既存変更（CSS）
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: tests/presentation/admin/admin-layout.browser.test.ts
- 依存先: D-001
- 設計参照: delta-design-css-layout.md の C-1・C-2・C-3、delta-design.md の「原因調査（A）」
- 内容: `.practice-add-form` を縦並び（`gap: 8px`、子の外側余白 0）に。`.gender-buttons .chip { min-height: 48px }`。`.tabbar` に `max-width: 720px; margin: 0 auto`。`table.practice-standings caption` を行の高さ通常・下余白 8px に
- テスト観点（幅 1024px・360px・320px。`page.viewport` で設定）:
  - 追加フォーム: 入力欄・性別ボタン3つ・追加ボタンの矩形が互いに交わらない、連続する部品の境界の間が 8px 以上、各 48px 以上（AC-001・002）
  - 練習の下部タブバー3項目が列（最大 720px）の中に左から順に並び、文字が欠けず、`elementFromPoint` で各項目の中心が自分自身（AC-003）。内容の末尾が下部タブバーの上端より上までスクロールできる（AC-005）
  - 試合・名簿・対戦設定の各画面で見出しの下端が直下の部品の上端以下。成績の表の `caption` の高さが 0 でない（AC-004）
  - 交流戦の下部タブバーが 320px 以下で変わらない（既存の S-2 の試験が成功する）

### ウェーブ5

### タスク D-023: render-admin-app.ts（B: 練習の画面・モーダルの描画・フォーカス）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-admin-app.ts
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts
- 依存先: D-017, D-020, D-022
- 設計参照: delta-design-header-routing.md の H-2（practiceActions）・H-3
- 内容: `AdminRenderContext.practiceActions` を `{ today }` に（`ScoreCommit` の import を削除）。`practiceScreen` が `renderPractice({ model, ui, today })` を呼ぶ（`window.matchMedia` を呼ばない）。`renderAdminApp` で練習のモーダルを `root.append`・`showModal()`、`.practice-modal-body` のスクロール位置を引き継ぎ、`restoreFocus` の第4引数を「ダイアログまたはモーダルが開いている」にし、練習でダイアログもモーダルもないときフォーカス復帰を使い切ったあと `returnFocusKey` を null にする
- テスト観点:
  - ⚙・✐が開いているとき `dialog#practice-modal` が描かれ open（`showModal`）。閉じているときはない。DLG-10 の描画と両立しない（AC-011・012）
  - 開いたときフォーカスがモーダル内の最初の操作部品（⚙は最初のスイッチ、✐は入力欄）、背景の部品にフォーカスできない、閉じたとき開いた⚙／✐へ戻る、戻ったあとの描き直しでフォーカスを奪わない（AC-012）
  - モーダルを開いたまま設定を変えて再描画しても、本体のスクロール位置が保たれる（AC-014）
  - `practiceActions` が `onScore` を持たなくても練習の画面が描かれる。練習の保存状態バー・トースト・下部タブバーが変わらない

### タスク D-027: admin.css（ヘッダーと切替。不要な規則の削除）
- 種別: 既存変更（CSS）
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: tests/presentation/admin/admin-layout.browser.test.ts
- 依存先: D-002, D-014, D-022, D-026
- 設計参照: delta-design-css-layout.md の C-4
- 内容: `.admin-header`（1段・高さ 64px 以下）、`.admin-header .team-name`、`.mode-toggle`、`.mode-toggle-option`（`aria-pressed` の選択表示・「✓」・`:focus-visible`）、`.admin-header .header-logout`。`.admin-header .row`・`.event-button`・`.header-button`（2か所）・`.status-row`・`.top-tabs`・`.top-tab` 系を削除
- テスト観点（幅 1024px・360px・320px）:
  - ヘッダー全体の高さが 64px 以下、1段で並び、各部品が重ならず、横スクロールが出ない（AC-048）
  - 切替の各ボタンが高さ 48px 以上。選択中が「✓」と面の色で区別できる（AC-045）
  - ログアウトのアイコンが 48px 以上・右端（AC-047）。長いチーム名が1行で「…」に省略される（`text-overflow: ellipsis`。AC-044）
  - ヘッダーが画面上部に固定（`position: sticky`。AC-049）
  - 削除した規則のセレクタが admin.css に残らない

### ウェーブ6

### タスク D-024: main.ts（運営ページのコンポジションルート）
- 種別: 既存変更（軽微）
- 対象ファイル: src/presentation/admin/main.ts
- テストファイル: なし（コンポジションルート。型検査・lint・`npm run build` で担保する。このファイルを直接試験する既存の試験はない）
- 依存先: D-023
- 設計参照: delta-design-header-routing.md の H-6
- 内容: `practiceActions` を `{ today: practiceWorkspace.today().value }` にし、`commitScore` の import を削除
- テスト観点: `npm run typecheck`・`npm run lint`・`npm run build` が通る。`onScore` を渡さない。`commitScore` が handler-practice-play.ts に残り、既存の試験が成功する

### タスク D-025: handlers.ts（Esc・外側タップ・選択の解除）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handlers.ts
- テストファイル: tests/presentation/admin/handlers.browser.test.ts、tests/presentation/admin/handlers.integration.browser.test.ts
- 依存先: D-003, D-016, D-017, D-023
- 設計参照: delta-design-practice-modal.md の M-5、delta-design-header-routing.md の H-6
- 内容: `onCancel` が `id === PRACTICE_MODAL_ID` の `HTMLDialogElement` なら `closePracticeModal`、それ以外は `closeDialog`。`onClick` の先頭で、target が練習用モーダルの dialog 自身（背景のクリック）なら `closePracticeModal`。`refresh()` で route が practice 以外、または下部画面が play 以外のとき `swapFirst = null`
- テスト観点:
  - Esc（`cancel` イベント）で練習用モーダルが閉じる。確認ダイアログ（DLG-n）の Esc は従来どおり（AC-013）
  - 暗い背景（dialog 自身を target とする click）で閉じる。モーダルの中身（子要素を target とする click）では閉じない
  - ✐の入力途中を3経路で閉じても入力が破棄され、⚙は設定が残る（AC-015）
  - 名前の選択状態が他の画面へ移る・練習→交流戦の切替で解除される（AC-040）
  - `.event-button`・`#/events`・ログアウト・`.top-tab` を参照する既存の試験を新しい判定に更新。`#/events` を直接指定してもイベント管理が開かない（AC-053）

### タスク D-028: admin.css（練習用モーダル）
- 種別: 既存変更（CSS）
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: tests/presentation/admin/render-practice-modal.browser.test.ts（D-017 が作成した試験に寸法の試験を追記）
- 依存先: D-017, D-023, D-027
- 設計参照: delta-design-css-layout.md の C-5
- 内容: `.sheet.practice-modal`（余白 0・白背景・overflow hidden）、`.practice-modal[open]`（flex 縦並び）、`.practice-modal-body`（中だけ縦スクロール・横スクロールなし）、`.practice-modal-footer`、`.practice-modal .practice-member-setting`、`.practice-modal .name-button[aria-pressed='true']::before`
- テスト観点（幅 320px・360px・1024px）:
  - モーダルが画面内に収まり、高さがビューポートの 85% 以下。中身が長いとき（相手が多い⚙）本体だけがスクロールし、「閉じる」ボタンが常に見え、横スクロールが出ない（AC-014）
  - 背景色が白（`--bg`）。閉じるボタンが 48px 以上（AC-013・016）
  - 選択中の相手ボタンに「✓」が出る（色以外の区別）
  - 開いていないとき dialog が表示されない（`display: none` を壊さない）

### ウェーブ7

### タスク D-029: admin.css（名前ボタン・コートのカード・不要な規則の整理）
- 種別: 既存変更（CSS）
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: tests/presentation/admin/admin-layout.browser.test.ts
- 依存先: D-012, D-018, D-019, D-028
- 設計参照: delta-design-css-layout.md の C-6・C-7・C-8
- 内容: `.practice-score-row` 系を `.practice-pairs`（縦並び・480px 以上で 3列）に置き換え。`.practice-pairs .name-button`・`.practice-name`・`.practice-resting .name-button`、選択中の太い枠。`.practice-member-item > .practice-member-setting`・`.practice-member.editing` 系を削除。残す規則（`.drum-roll*`・`.practice-score*`・`.practice-round-ops*`・`table.practice-standings*`・`.event-*`）は削除しない。admin-layout 試験の旧「結果入力の1行」の節を名前ボタンの節に置き換え、`mountRoster`（`settings` を渡さない）・`mountScoreRow`（新しい `RoundCardInput`）・「削除したスタイル」の節・下部タブの3項目を直す
- テスト観点（幅 320px・360px）:
  - 最新ラウンドの名前ボタンが高さ 48px 以上、20 文字の名前が 320px で 2 行まで、横スクロールが出ない（AC-041）
  - 選択状態が「✓」・太い枠・`aria-pressed` で区別できる（AC-033）
  - 名簿の行・アイコンボタンの既存の試験（S-3・S-4）が成功する
  - 削除した規則（`.event-button`・`.status-row`・`.top-tab`・`.header-button`・`.practice-score-row`）が残らず、残す規則（`.drum-roll`・`table.practice-standings`）が残っている

### ウェーブ8

### タスク D-030: 練習の結合試験の更新（試験のみ）
- 種別: 既存変更（試験のみ）
- 対象ファイル: なし（実装ファイルは変更しない）
- テストファイル: tests/presentation/admin/practice-screens.browser.test.ts、tests/presentation/practice-flow.browser.test.ts
- 依存先: D-020, D-021, D-023, D-025, D-029
- 設計参照: delta-design-tests.md の T-1・T-2
- 内容: `onScore`・`reducedMotion`・`settings` の入力を外し、練習の通し（名簿→対戦設定→ラウンド→名前で入れ替え）を更新。成績は下部タブを押す代わりに `ui.practice.view = 'standings'` を直接設定して描く。`#practice-tab-standings` を押す操作を削除。結果の入力は `commitScore` の関数の試験として残す
- テスト観点:
  - 名簿で人を追加し、⚙モーダルで設定し、ラウンドを組み、名前を2回タップして入れ替え、保存される通し（AC-007〜016・033〜040）
  - 組み合わせが作られ、結果を入力する手段が画面にない（AC-023〜025）。成績の表示コードを直接呼ぶと動く（AC-019）

### タスク D-031: テーマ・コントラストの試験の更新（試験のみ）
- 種別: 既存変更（試験のみ）
- 対象ファイル: なし（実装ファイルは変更しない）
- テストファイル: tests/presentation/all-screens-theme.browser.test.ts、tests/presentation/styles/contrast.test.ts
- 依存先: D-023, D-027, D-028, D-029
- 設計参照: delta-design-tests.md の T-1（AC-016・049・058・062）・T-2
- 内容: `.top-tab` を参照する判定を `.mode-toggle-option` に変え、練習の下部タブを 3項目、`#practice-tab-standings` を参照する箇所を外す。練習用モーダル・名前ボタン・ログアウトアイコンをテーマ・コントラストの対象に追加
- テスト観点:
  - すべての画面（モーダルを開いた状態を含む）が白背景で、文字・操作部品が UR-033 のコントラスト基準（通常文字 4.5:1 以上、操作部品 3:1 以上）を満たす（AC-016・049・062）
  - 切替の選択中・未選択、名前ボタンの選択中の組み合わせが基準を満たす
  - 公開ページの試験（`#/total` を含む）が新しい仕様で成功する（AC-063）

### タスク D-032: saveRound は結果をドメインの値のまま送る（Step11 動作確認 NG からの差し戻し）
- 種別: 既存変更（不具合修正。Step11 動作確認で PPP-A4 が NG になり差し戻し。CI run 48495062864）
- 対象ファイル: src/application/admin/practice/practice-change-factory.ts
- テストファイル: tests/application/admin/practice/practice-change-factory.test.ts
- 依存先: D-010
- 設計参照: change-requirements.md の AC-042（人が変わらなかった試合の結果は変わらない）・U-1、delta-design-practice-play.md（保存の経路）、design-sync-log.md DS-004・DS-005
- 内容: `case 'saveRound'` の `matches` が全試合を `score1: null, score2: null` で上書きして送っていたため、サーバーの `practice_save_round`（ラウンド全体を delete → insert）で、人が変わらない試合の点数まで消えていた。`matchArgs` の結果（ドメインの値。結果なしは null）をそのまま送る。関数コメントを更新する
- テスト観点:
  - 結果つきラウンドで人が変わらない試合は点数が送られ、人が変わった試合は null になる（AC-042）
  - 結果なしの試合は null、結果ありの試合は点数のまま送られる
  - 作り直し（replaceLatestRound）・新ラウンド（appendRound）の送信値は null のまま
## 網羅性チェック結果

- チェック回数: 2回（1回目で「イリーガルな共有試験」を洗い出して D-030・D-031 を追加、2回目で漏れなしを確認）
- 設計書の総変更項目数: 28 件（H-1〜H-6・M-1〜M-5・P-1〜P-4・V-1〜V-3・C-1〜C-8・T-1〜T-2。V-4 は変更なしの確認のため数えない）
- タスクリストの総タスク数: 31 件（親タスク）＋サブタスク 7 件
- 最終結果: 漏れなし

| delta-design の変更項目 | 対応タスク |
|---|---|
| H-1 header（ヘッダー3部品）・H-2 messageScreen/NoEvent/AdminRenderContext | D-022（header・NoEvent）、D-023（`practiceActions` の型） |
| H-3 practiceScreen・renderAdminApp（モーダル・スクロール・フォーカス） | D-023 |
| H-4 render-tab-bars | D-014 |
| H-5 icon-button | D-002 |
| H-6 routing・handler-tabs・main.ts・screen-memory | D-003、D-013、D-024、D-015 |
| M-1 practice-ui-state | D-001 |
| M-2 render-practice-roster・render-practice-member-setting・render-practice | D-018、D-011、D-020 |
| M-3 render-practice-modal（新規） | D-017 |
| M-4 handler-practice-settings・handler-practice-roster・handler-practice-modal（新規） | D-008、D-009、D-016 |
| M-5 handler-practice（振り分け）・handlers（Esc・外側・解除） | D-021、D-025 |
| P-1 render-practice-round | D-012 |
| P-2 render-practice-play・render-practice（入力の型） | D-019、D-020 |
| P-3 handler-practice-play | D-010 |
| P-4 handler-practice（振り分け） | D-021 |
| V-1 viewer render-practice-today | D-005 |
| V-2 viewer render-practice | D-006 |
| V-3 viewer routing・render-app | D-004、D-007 |
| C-1・C-2・C-3 追加フォーム・タブバーの幅・成績の見出し | D-026 |
| C-4 ヘッダー | D-027 |
| C-5 モーダル | D-028 |
| C-6・C-7・C-8 名前ボタン・不要な規則 | D-029 |
| T-1・T-2 結合試験・テーマ・コントラスト | D-030、D-031 |
| delta-design-tests.md の新規試験（render-practice-modal・handler-practice-modal・render-practice-no-result） | D-017・D-028、D-016、D-006 |

## タスクサマリー
- 新規追加タスク: 2 件（D-016・D-017）
- 既存変更タスク: 25 件（コード 23 件＋試験のみ 2 件〔D-030・D-031〕）
- GUI（CSS）実装タスク: 4 件（D-026・D-027・D-028・D-029）
- 合計: 31 件（ウェーブ 8 本）。サブタスク 7 件（D-001-1・D-002-1・D-008-1・D-008-2・D-014-1・D-016-1・D-017-1）
