# 差分設計書（変更WF 202612081900-practice-simplify-header）

> 分割構成（メイン＝索引）。本ファイルは、設計方針・原因調査（A）・分割ファイルの索引・インターフェース影響サマリ・更新が必要な設計資料をまとめる。before→after の本文は分割ファイルにある。
> 入力: change-requirements.md（REQ-C-001〜009・AC-001〜064）、impact-analysis.md、approach.md、HEAD 9888905 のコード（src/presentation/admin・src/presentation/viewer・styles）、設計系共通スキルの差分: [delta-user-requirements.md](./delta-user-requirements.md)・[delta-gui-design.md](./delta-gui-design.md)・[delta-object-design.md](./delta-object-design.md)・[delta-ddd-modeling.md](./delta-ddd-modeling.md)・[delta-program-structure.md](./delta-program-structure.md)。システム要件・インフラIF設計は影響なし（ドメイン・アプリケーション・インフラ層・Supabase のスキーマ/RPC を変更しないため）。
> 既存設計書は変更しない。

## 設計方針

1. **入口を外してコードは残す**（成績・結果入力・作り直し／入れ替えのボタン・イベント管理）。画面から呼ばなくなる関数は `export` を付けて残し、型検査（`noUnusedLocals`・`noUnusedParameters`）と lint を通す。未使用コードの扱いは次のとおり決める（approach.md の「設計で決める」事項）。
   - 非公開の関数 → `export` を付け、JSDoc に「一時停止中（画面から呼ばない）」と書く（`renderDrum`・`renderOperations`・`viewToggle`・`renderTotal`）。
   - 既に `export` の関数・型・定数 → 変更しない（`startSwap`・`cancelSwap`・`redoRound`・`commitScore`・`ScoreCommit`・`renderStandings`・`createDrumRoll`・`renderEvents` ほか）。
   - 使わなくなった引数・入力の項目 → 外す（`onScore`・`reducedMotion`・`settings`・`route`）。
   - 一時停止中の画面を指す定数 → `SUSPENDED_PRACTICE_VIEWS`（M-1）。再表示は `PRACTICE_VIEWS` に1項目を足すだけ。
2. **既存の仕組みに合わせる**: モーダルは `<dialog>`＋`showModal()`（既存の DLG-n と同じ作法でフォーカスの閉じ込め・Esc の `cancel` イベントを得る）。ただし DLG-n（`ui.dialog`・`render-dialog.ts`）の分岐は増やさず、別部品（`render-practice-modal.ts`）にする。フォーカス復帰は `ui.returnFocusKey`・`restoreFocus`（`focus-memory.ts`）を使う。入れ替えの保存は既存の `swapInLatestRound`＋`saveRound` の経路のまま。
3. **状態は既存を使う**: モーダルの状態は `settingsMemberId`・`editingMemberId` から導き、新しい状態を足さない。入れ替えの選択は既存の `swapFirst`。`swapMode` は一時停止中の方式の状態として型に残すが、画面は読まない。
4. **ドメイン・アプリケーション・インフラは変更しない**: 組み合わせが結果に依存しないこと、`swapInLatestRound` が U-1 の確定内容と一致することを確認済み（impact-analysis.md）。
5. **試験は受入基準に1対1で対応させる**（[delta-design-tests.md](./delta-design-tests.md)）。

## 原因調査（A）— 測定結果と原因

### 方法
`renderAdminApp` に実物の `admin.css`・`base.css` を読み込み、練習の画面（名簿・成績・試合）を、実ブラウザ（vitest browser・Chrome）でビューポート幅 1024px・360px・320px（高さ 700px）に設定して描き、`getBoundingClientRect`・`getComputedStyle`・`elementFromPoint` で寸法を測った。測定用の一時試験は測定後に削除した（リポジトリに残していない）。コードと DOM は先に読んだ（render-practice-roster.ts の `renderAddForm`、render-tab-bars.ts、admin.css の `.practice-add-form`・`.gender-buttons`・`.tabbar`・`table.practice-standings`）。

### 測定値（1024px・360px・320px で縦の寸法は同じ）

| 項目 | 測定値 | 要件との差 |
|---|---|---|
| ヘッダー全体の高さ | 176px（チーム名 21px＋ログアウト／イベント名の行＋状態表示＋上部タブ 48px） | 64px 以下が必要 |
| 追加フォーム: 見出し（`label`）の高さ・見出しと入力欄の間 | 27px・4px | 8px 以上が必要 |
| 追加フォーム: 入力欄（48px）の下端と性別ボタンの上端の間 | **0px**（下端 271.0＝上端 271.0。接している） | 8px 以上が必要 |
| 追加フォーム: 性別ボタン3つの高さ | **44px**（幅 64px・64px・101px） | 48px 以上が必要 |
| 追加フォーム: 性別ボタンと追加ボタンの間 | 8px（追加ボタンの上マージン） | 満たす |
| 下部タブバー（4項目）: 位置・幅 | `position: fixed`・左端 0、幅は画面の全幅（1024px／360px／320px）。各項目 256px／90px／80px。ビューポート内で全項目が最前面（`elementFromPoint` の結果は各項目自身） | — |
| 本文の列（`.app`）の位置・幅 | 1024px のとき x=152〜872（幅 720px）。タブバーは x=0〜1024 | 列とタブバーの幅が揃っていない |
| 成績の見出し（`caption`）の高さ | **0px**（表の上端と同じ y=200.0。`line-height: 0`）。表の最初の行（`thead`）は y=200.5 から | 見出しと表が重なる |
| 内容の末尾と下部タブバー | `body` の下余白 72px ＞ タブバーの高さ 66.5px。内容の末尾はタブバーに隠れない | 満たす |

### 原因
- **A-1（追加フォームの重なり）**: `.practice-add-form` がフォーム内の部品の間隔を決めておらず（`margin: 0 0 12px` だけ）、入力欄と性別ボタンの間が 0px で接している。さらに `.gender-buttons .chip { min-height: 44px }` が `.chip` の 48px を上書きし、タップ領域が AC-002 の 48px を下回る。余白は入力欄の上（見出しとの 4px）と追加ボタンの上下（8px）にしか無い。
- **A-2（下部タブの「試合」の見切れ）**: 1024px・360px・320px のいずれでも、測定ではタブバーの4項目はビューポートの中に全部収まり、他の要素に隠れていなかった（現象は測定では再現しなかった）。一方で、タブバーは画面の全幅（0〜1024px）に広がり、本文の列は中央の 720px（152〜872px）で、両者の幅が揃っていない。「試合」は左端の項目（x=0〜256px）で、本文の列の外側 152px にはみ出している。ユーザーのスクリーンショットが本文の列を基準に見えている（または本文の列の外が切れる）表示環境では、左端の「試合」が見えなくなる。**原因はこの幅の不一致と推定する**（実機の再現は確認できていないため確定ではない）。対策は C-2（タブバーを列と同じ最大 720px に揃える）で、受入基準側は「全項目が列の中に見える・前面にある」を3つの幅で試験する。
- **A-3（成績の見出しが表の上端に重なる）**: `table.practice-standings caption { padding: 0; line-height: 0 }` により見出しの箱の高さが 0px になり、文字が表の最初の行に重なって描かれる。成績の画面は REQ-C-003 で到達できなくなるが、コードは残るため直す（C-3）。試合・名簿・対戦設定の3画面には同じ設定の見出しはなく、測定でも見出しと直下の部品の重なりは出なかった（AC-004 は試験で3画面を確認する）。
- ヘッダーが 176px あり、固定のヘッダーと下部タブバーで画面の約 242px を占めていた。ヘッダーの簡素化（REQ-C-007）で 62px になり、本文の見える範囲が広がる。

## 修正対象の差分設計

詳細は分割ファイルを参照:

- [delta-design-header-routing.md](./delta-design-header-routing.md) — ヘッダーを3部品・1段にし、上部タブを2つ並びの切替に置き換え、ログアウトをアイコン化し、イベント名ボタン・状態表示・イベント管理の入口（`#/events`・NoEvent のリンク）を外す（REQ-C-007・008）
- [delta-design-practice-modal.md](./delta-design-practice-modal.md) — 名簿の⚙・✐をモーダルにし、下部画面から成績を外し（`PracticeView` の分け方）、Esc・外側タップ・フォーカス復帰の振り分けを足す（REQ-C-002・003）
- [delta-design-practice-play.md](./delta-design-practice-play.md) — 試合の画面を組み合わせの表示だけにし、「作り直し」「入れ替え」のボタンを外し、名前のタップで選んで入れ替える（REQ-C-004・005・006）
- [delta-design-viewer.md](./delta-design-viewer.md) — 公開ページの練習から結果の列・「結果」の行・通算成績の切替と表示を外す（AC-063）
- [delta-design-css-layout.md](./delta-design-css-layout.md) — 追加フォームの余白、下部タブバーの幅、成績の見出し、ヘッダー・モーダル・名前ボタンのスタイルと、不要になった規則の整理（REQ-C-001・007・002・006）

## 新規追加の設計

- [delta-design-practice-modal.md](./delta-design-practice-modal.md)（M-3・M-4）— `render-practice-modal.ts`（練習用モーダルの `<dialog>` を作る）と `handler-practice-modal.ts`（開いているモーダルを閉じる）
- [delta-design-tests.md](./delta-design-tests.md) — 新規・更新する試験と受入基準の対応（新規ファイル: `render-practice-modal.browser.test.ts`・`handler-practice-modal.browser.test.ts`・`render-practice-no-result.browser.test.ts`）

## インターフェース影響サマリ

変更の種類: プレゼンテーション層の内部の関数・型だけ（公開 API・RPC・DB・ドメイン層・アプリケーション層は変更なし）。呼び出し元は `src/` と `tests/` を全件検索した（変更要件のスコープ外のファイルも含めた）。

| 変更するシグネチャ（before → after） | 呼び出し元・参照元（src） | 呼び出し元・参照元（tests） | 後方互換 |
|---|---|---|---|
| `renderTopTabs(mode)` → `renderModeToggle(mode)`（名前と DOM の変更） | render-admin-app.ts（header） | admin-layout・render-tab-bars | なし（置換。呼び出し元は同時に更新） |
| `PRACTICE_VIEWS`: 4値 → 3値。`PracticeView` は `PRACTICE_VIEWS`＋`SUSPENDED_PRACTICE_VIEWS` の和（値の範囲は同じ4値） | handler-practice.ts・practice-ui-state.ts・render-tab-bars.ts・screen-memory.ts | handler-practice・practice-ui-state・render-practice・render-tab-bars・all-screens-theme | `PRACTICE_VIEWS` を使う側は3値になる。`PracticeView` を使う側（switch）は変更不要 |
| `PRACTICE_TAB_ITEMS`: 4項目 → 3項目 | render-admin-app.ts・render-tab-bars.ts | admin-layout・render-tab-bars・practice-flow | 項目数が変わる（試験を更新） |
| `RoundCardInput` から `swapMode`・`onScore`・`reducedMotion` を削除 | render-practice-play.ts（唯一の呼び出し元） | admin-layout（2）・render-practice-round（16） | なし（型の縮小。呼び出し元は同時に更新） |
| `PlayRenderInput` から `onScore`・`reducedMotion` を削除 | render-practice.ts | practice-screens・render-practice | 同上 |
| `PracticeRenderInput` から `onScore`・`reducedMotion` を削除 | render-admin-app.ts | render-practice・practice-screens・practice-flow | 同上 |
| `AdminRenderContext.practiceActions`: `{ today, onScore }` → `{ today }` | render-admin-app.ts・main.ts | （直接の参照なし。`renderAdminApp` の呼び出し側の試験は省略可能な項目のため影響なし） | 後方互換あり（項目の削減。省略可能な項目） |
| `RosterRenderInput` から `settings` を削除 | render-practice.ts（唯一の呼び出し元） | render-practice-roster.browser.test.ts・admin-layout.browser.test.ts（`renderRoster` の直接呼び出しはこの2試験。ほかは `renderPractice` 経由） | なし（呼び出し元は同時に更新） |
| `renderMemberSetting`: 先頭の見出し（`h3`）を出さない（引数は同じ） | render-practice-roster.ts → render-practice-modal.ts | render-practice-member-setting（13） | 出力の DOM が変わる（試験を更新） |
| `renderPracticeMain(model, route)` → `renderPracticeMain(model)`（viewer） | viewer/render-app.ts（唯一の呼び出し元。`renderApp` 経由） | 直接の呼び出しなし（`renderApp` を呼ぶ render-app.browser.test.ts・handlers.browser.test.ts が間接に使う） | なし |
| `parseHash(hash, 'practice')`: `#/total` → `'today'` | viewer/handlers.ts・main.ts（呼び出しは同じ） | viewer/routing.test.ts・handlers.integration | 戻り値が変わる（試験を更新） |
| `parseAdminHash`・`isKnownAdminHash`: `#/events` を既知から外す | handlers.ts（2） | routing.test.ts・handlers.browser.test.ts | 戻り値が変わる（試験を更新） |
| `openMemberSettings`: トグルをやめる／`startEditMember`: もう一方の状態を捨てる | handler-practice.ts | handler-practice・handler-practice-roster | 動作が変わる（試験を更新） |
| `pickSwap`: `swapMode` を前提にしない | handler-practice.ts | handler-practice-play | 動作が変わる（試験を更新） |
| `IconKind` に `'logout'`、`renderIconButton` に `haspopup?` を追加 | render-admin-app.ts・render-practice-roster.ts | icon-button | 後方互換あり（追加のみ） |
| `AdminRoute` の `'events'`・`hashOfRoute` | 変更なし | — | — |
| `startSwap`・`cancelSwap`・`redoRound`・`commitScore`・`ScoreCommit`・`renderStandings`・`createDrumRoll`・`renderEvents` | 変更なし（呼び出し元だけが減る） | 既存の試験が成功し続ける | 後方互換あり |
| `renderDrum`・`renderOperations`・`viewToggle`・`renderTotal` | 非公開 → `export`（呼び出し元は減る。引数の型を専用の型に切り出す） | 追加の試験（短い直接呼び出し）のみ | 後方互換あり |

- 検索で見つかった、Phase 1 の依存関係テーブルに無い呼び出し元: なし（Phase 1 の表は網羅していた。試験側は上表のとおり件数まで確認した）。
- 変更なしを明記するもの: `ActionContext`・`AdminServices`・`dispatchAction`・`switchTab`・`handleAction` の公開シグネチャ、`PracticeRecord`・`PracticeRound`・`PracticeMatch`・`PracticeRecordWorkspace` ほかドメイン・アプリケーション層の全シグネチャ。

## 更新が必要な設計資料（既存設計書は直接変更しない。Step12 の doc-sync で反映）

| 設計書 | 更新内容 | 根拠となる差分 |
|---|---|---|
| user-requirements.md | UR-044・046・047・048・056・058・062・063 と、イベント選択・過去イベント閲覧（UR-021 の一部・UR-029）の変更 | delta-user-requirements.md |
| usecases/usecase-list.md・usecase-UC-040〜UC-046・UC-025〜UC-027 | 名簿のモーダル、名前タップの入れ替え、結果入力・成績の一時停止、ヘッダーの切替、イベント管理の入口の廃止 | delta-user-requirements.md |
| gui-design.md | 2.6・2.13・2.15（2.15.1〜2.15.6）・2.16・3.5・4.11 | delta-gui-design.md |
| function-spec-admin-page.md（運営ページのプレゼンテーション層の関数仕様。既存設計はここにある） | §2.3 `renderAdminApp`（ヘッダーの3部品・モーダルの描画・フォーカス復帰）、§4.1 `practice-ui-state.ts`（`PRACTICE_VIEWS`・`PracticeView`・`activePracticeModal`・`PracticeUiState` の説明）、§4.2 `renderPractice`（入力の型）、§4.4 名簿（行の展開と `renderEditRow` の廃止・`renderMemberSetting`・追加フォームの余白）、§4.5 試合（`renderRoundCard`・`RoundCardInput`・`pickSwap`・`startSwap`・`redoRound` の位置づけ）、§4.6 ドラムロール・§4.8 成績（一時停止の注記）、§4.9 操作の振り分け、§5.1 `renderTopTabs`→`renderModeToggle`・`PRACTICE_TAB_ITEMS`、§5.2 `IconKind`、§5.4 `switchTab`（`#/events` の分岐の削除）、§5.5 `handlers.ts`（Esc・外側タップ・選択の解除）、`routing.ts` の `parseAdminHash`（§2 の変更WF 202612081030 の記述）。関数一覧に `render-practice-modal.ts`・`handler-practice-modal.ts` を追加する | delta-object-design.md 1・6章、delta-design-*.md |
| function-spec-viewer-page.md（閲覧ページの関数仕様） | §2 `parseHash`（練習は常に `today`）、§3「練習の表示」の `renderPracticeMain`（`route` を外す）・`renderPracticeToday`（結果の列・「結果」の行の廃止） | delta-design-viewer.md |
| object-design-admin-page-application.md・object-design-viewer-page-application.md | 更新しない（対象のシンボルを持たない。プレゼンテーション層は関数構成で、設計は function-spec にある。ドメイン・アプリケーション層の変更もない） | delta-object-design.md 冒頭 |
| program-structure.md | §1 フォルダ構成ツリーと §3 各ファイルの役割に `render-practice-modal.ts`・`handler-practice-modal.ts` を追加、`render-tab-bars.ts`・`render-practice-roster.ts`・`render-practice-member-setting.ts`・`render-practice-round.ts`・`routing.ts` の役割の変更、§6 テスト構成に新規3試験、§11 網羅確認に新規2ファイル | delta-program-structure.md |
| ubiquitous-language.md | 「運営ページの上部タブ化と練習の画面の整理」の節（223行付近）の用語「上部タブ」を廃止し、「練習／交流戦の切替」「選択状態（名前）」「モーダル（練習用モーダル）」「一時停止」を追加、「入れ替え」「作り直し」の定義を変更 | delta-ddd-modeling.md |
| testing/manual-test-plan.md | 「試験項目」表の、運営ページの練習（結果入力・成績・入れ替え・作り直し・⚙✐の行内展開）・ヘッダー（上部タブ・イベント名ボタン・状態表示）・公開ページの練習（結果・通算成績）を扱う項目を、新しい操作（モーダル・名前タップ・ヘッダーの切替・結果非表示）に差し替える | delta-design-tests.md |
| doc-index.md | 新規ファイル（変更WFの成果物）の登録 | doc-index-maintenance（後処理） |
