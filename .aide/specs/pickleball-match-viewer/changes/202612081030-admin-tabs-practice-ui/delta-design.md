# 差分設計: 運営ページの上部タブ化と練習の画面の整理

> 変更WF 202612081030-admin-tabs-practice-ui / change-delta-designer（mode: phase4）。入力: change-requirements.md（REQ-C-001〜016・AC-001〜082）・impact-analysis.md（Phase 1 版）・approach.md。広範囲変更のため設計系共通スキルの差分設計（delta-gui-design.md・delta-object-design.md・delta-user-requirements.md・delta-program-structure.md・delta-ddd-modeling.md）を先に作成し、本書と分割ファイルはそれらに従ってコード単位の before→after を記述する。
> 構成: 分割構成（メイン＝索引・インターフェース影響サマリ・更新が必要な設計資料。分割ファイル5本）。規模の目安: 修正対象の変更箇所が約30ファイル・before/after が長い項目が複数のため分割側に倒した。

## 設計方針
- **モードは1つの値**: 上部タブの選択は、サーバーに保存される表示モード（`ModeService.current()`）と同じ値だけから決める。タブ専用の状態は持たない。`#/mode`（A-MODE）は廃止し、ハッシュが反対側の画面を指すときはモード側の画面へ書き換える（approach.md）。
- **下部画面の記憶は端末だけ**: 新しいポート `BottomScreenMemory` と localStorage 実装を追加する（サーバー・RPC・公開ページは変更しない）。描き直しのたびに現在の下部画面を記録し（変わったときだけ書く）、ログイン後・再読み込み後に復元する。
- **通信できなくてもタブは切り替わる**: `ModeService.select` は画面のモードを先に切り替え、サーバーへの保存は並行して行う。失敗した選択は保存待ちとして残し、`online`・15秒ごとに再試行する。初回の自動選択は「サーバーが未選択と確認できたとき」だけ行う。
- **画面側の置き換えが中心**: 練習の画面内切替ボタン列は廃止して下部タブバーへ。交流戦と練習の下部タブバーは1つの描画関数が項目の一覧だけを変えて作る。名簿の行はトグルスイッチ＋名前＋3つのアイコンボタン、⚙の個人設定は既存の設定部品を名簿へ移して再利用する。結果入力は5つの部品の1行（CSS グリッド）。保存状態バーは成功時に何も出さない（要素を作らない）。
- **削除は画面からの入口だけ**: 「全員を参加／不参加」「結果を消す」「練習の記録をすべて消す」は UI・ハンドラ・画面状態から削除するが、ドメイン（`PracticeRecord.setAllParticipation`・`clearResult`）・未送信キュー・変更の再送・RPC・DB は残す。端末に残る旧種別の未送信の変更（`setAllParticipation`・`clearResult`）の再送と、`PracticeSyncService.clearAll`（1万試合超の自動削除の周辺）の互換を保つ。
- **ドラムロールは既存の `drum-roll.ts` をそのまま使う**（入力方式・確定・保存は変更しない）。幅は CSS だけで調整する。
- **新しい色の変数・フォント・外部素材は足さない**。アイコンはインラインSVG。

## 修正対象の差分設計

詳細は分割ファイルを参照:

- [delta-design-tabs-routing.md](./delta-design-tabs-routing.md) — 上部タブ・ルーティング・モード（`ModeService`）・下部画面の記憶・ログイン直後と再読み込みの流れ（REQ-C-001〜004）。render-admin-app.ts・routing.ts・handlers.ts・handler-actions.ts・handler-dispatch.ts・handler-support.ts・session-lifecycle.ts・main.ts・ui-state.ts・mode-service.ts の before→after
- [delta-design-practice-ui.md](./delta-design-practice-ui.md) — 練習の下部タブバー・名簿の行（トグル・⚙✐ゴミ箱・個人設定パネル）・対戦設定・結果入力の1行・保存状態バー・成績・削除する入口（REQ-C-005〜014）。render-practice*.ts・participation-toggle.ts・render-save-status.ts・practice-messages.ts・practice-ui-state.ts・handler-practice*.ts の before→after
- [delta-design-styles.md](./delta-design-styles.md) — admin.css の追加・変更・削除（上部タブ・下部タブバーのボタン・トグル・アイコンボタン・名簿の行・結果入力のグリッド・不要になったクラスの削除）
- [delta-design-tests-key.md](./delta-design-tests-key.md) — 影響を受ける試験の更新方針・新規試験・試験用ダミーの公開キーの差し替え（REQ-C-016）・旧種別のキュー再送の互換の確認

## 新規追加の設計

- [delta-design-tabs-routing.md](./delta-design-tabs-routing.md)「新規」節 — `BottomScreenMemory`・`LocalStorageBottomScreenMemory`・`screen-memory.ts`・`render-tab-bars.ts`・`handler-tabs.ts`（クラス・関数のシグネチャは delta-object-design.md の O-1〜O-4）
- [delta-design-practice-ui.md](./delta-design-practice-ui.md)「新規」節 — `icon-button.ts`・`render-practice-controls.ts`・`render-practice-member-setting.ts`
- [delta-design-ac-decisions.md](./delta-design-ac-decisions.md) — 受入基準（AC-001〜082）と設計箇所の対応表・設計判断（D-T1〜）・未決・懸念事項（索引ではなく補足）

## インターフェース影響サマリ

呼び出し元は Grep（src・tests・scripts・mockups）で全件検索した。**変更要件のスコープ外のファイルも含む**。件数は「ファイル(該当行数)」。

| # | 変更したシグネチャ・公開要素（before → after） | 呼び出し元・参照元（Grep 結果） | 後方互換 |
|---|---|---|---|
| I-1 | `parseAdminHash(hash, isLoggedIn, entry='Restored', mode='match')` → `parseAdminHash(hash, isLoggedIn, mode, matchScreen='progress')`。`RouteEntry` 型・`AdminRoute` の `'mode'`・`#/mode` を削除。`MatchScreenRoute`・`hashOfRoute`・`isKnownAdminHash` を追加 | src: handlers.ts(2)・routing.ts。tests: handlers.browser.test.ts(3)・routing.test.ts(29)・render-admin-app.browser.test.ts(`#/mode` 1) | なし（引数の順序・意味が変わる。試験を更新） |
| I-2 | `ModeService.select(mode)`: 保存成功後に更新 → 画面のモードを先に更新し保存は並行。`restoreFromServer`: `Promise<boolean>` → `Promise<RestoreResult>`。`reset`・`selectInitial`・`flush`・`hasUnsynced`・`loadFailed` を追加。`restore('unselected')` によるログアウト時の初期化を `reset()` へ | src: handler-actions.ts（`selectMode`・`performLogout`）・main.ts（`restoreFromServer`）・session-lifecycle.ts（`restore`）。tests: mode-service.browser.test.ts（`restoreFromServer` 17・`restore` 3）・handlers.browser.test.ts(1)・session-lifecycle.test.ts(2)。`AdminServices.mode`（handler-support.ts）は型が `ModeService` のまま | `select`・`restoreFromServer` は意味・型が変わる。試験を更新 |
| I-3 | `SessionLifecycleDeps.mode`: `Pick<ModeService,'restore'>` → `Pick<ModeService,'reset'>` | src: main.ts（実体を渡す）。tests: session-lifecycle.test.ts | なし |
| I-4 | `AdminUiState.modeSaving`・`modeError` を削除 | src: handler-actions.ts(各4)・render-admin-app.ts(各1)・ui-state.ts。tests: ui-state.test.ts(各1) | なし |
| I-5 | `PracticeUiState.clearConfirmOpen`・`clearBusy`・`clearFailed` を削除。`PracticeView` の並びを 試合・名簿・対戦設定・成績 に（型の要素は同じ）。`PRACTICE_VIEWS` を追加 | src: handler-actions.ts(1)・handler-practice.ts(`clearConfirmOpen` 4・`clearBusy` 4・`clearFailed` 3)・handlers.ts(1)・render-admin-app.ts(`clearConfirmOpen` 2・`clearBusy` 1)・render-practice.ts(`clearFailed` 1)・render-save-status.ts(3)。tests: handler-actions.browser.test.ts(4)・handlers.browser.test.ts(3)・practice-screens.browser.test.ts(3)・render-admin-app.browser.test.ts(3)・ui-state.test.ts(1)・all-screens-theme.browser.test.ts(1) | なし |
| I-6 | `renderSaveStatus(input): HTMLElement` → `HTMLElement | null`（成功時は null）。`SaveStatusInput.clearFailed` を削除。`SAVE_TEXT` から `saved`・`sending`・`loading`・`clearFailed` を削除 | src: render-practice.ts(2)・render-save-status.ts・practice-messages.ts。tests: practice-screens.browser.test.ts(7) | なし |
| I-7 | `renderSettings`（練習。render-practice-settings.ts）の入力 `{ rules, roster, settings, ui }` → `{ rules }`。`renderMemberSetting`・`renderSwitch`・`renderMemberButtons` を新規ファイルへ移動（`render-practice-settings.ts` から削除）。`renderRoster` の入力に `settings` を追加 | src: render-practice.ts（`renderSettings`・`renderRoster`）。同名の `renderSettings`（交流戦。render-settings.ts）は別関数で対象外（render-admin-app.ts・render-settings.browser.test.ts は変更なし）。`renderMemberSetting`・`renderSwitch`・`renderMemberButtons` は render-practice-settings.ts 内だけで使用（他に参照なし） | なし |
| I-8 | `AdminRenderContext` に `modeLoadFailed?: boolean` を追加（任意）。`mode` の意味: モード選択の「選択中」→上部タブの選択 | src: main.ts（唯一の組み立て）。tests: render-admin-app.browser.test.ts・all-screens-theme.browser.test.ts ほか（`renderAdminApp` を呼ぶ試験） | あり（任意項目の追加） |
| I-9 | `AdminServices` に `screenMemory: BottomScreenMemory` を追加。`DialogContext`（`unsaved`）に `mode?: SelectableMode` を追加（任意） | src: main.ts（組み立て）。tests: tests/support/admin-handler-kit.ts・handlers.integration.browser.test.ts（`AdminServices` を組み立てる試験の補助）。ほかに `services` を組み立てる箇所は Grep で確認済み（main.ts と上記のみ） | `screenMemory` は必須項目の追加（試験の補助を更新） |
| I-10 | 削除する公開要素: `renderModeSelect`（`SELECTED_BADGE_TEXT`・`SAVING_TEXT`・`MODE_NOTE_TEXT`）・`renderPracticeClearConfirm`・`selectMode`・`closeClearConfirm`（handler-practice.ts）・`setAllParticipation`（handler-practice-roster.ts のハンドラ。ドメイン・ポート・RPC は残す）・`clearResult`（handler-practice-play.ts のハンドラ。ドメイン・ポート・RPC は残す）・`data-action`（`select-mode`・`practice-participation-all`・`practice-participation-none`・`practice-clear-result`・`practice-clear-open`・`practice-clear-cancel`・`practice-clear-confirm`） | `renderModeSelect`: render-admin-app.ts(2)・render-mode-select.browser.test.ts(13)。`renderPracticeClearConfirm`: render-admin-app.ts(2)。`selectMode`: handler-actions.ts・handler-dispatch.ts(2)。`closeClearConfirm`: handler-practice.ts(2)・handlers.ts(2)。UI 側の `setAllParticipation`・`clearResult` の呼び出し: handler-practice.ts(各2〜3)。**ドメイン・同期・RPC 側の同名要素は呼び出し元が多数（practice-record.ts・practice-roster.ts・practice-change*.ts・practice-rpc-serializer.ts・supabase-practice-command-gateway.ts ほか。上の Grep 参照）だが、変更しない** | 旧種別の未送信の変更の再送は変更なし |
| I-11 | `data-action="practice-settings-open"` の対象の属性: `data-other`（人を選ぶボタン列） → `data-member`（行の⚙）。個人設定を開くボタンの id: `practice-settings-member-<id>`（人を選ぶボタン列。廃止） → `practice-member-gear-<id>`（行の⚙）。個人設定の中のボタンの id（`practice-pairkind-…`・`practice-avoid-pair-…`・`practice-avoid-opponent-…`・`practice-fixed-…`・`practice-fixed-clear-…`）・`practice-settings-error` は維持。`data-action="practice-view"`・`data-view`・`id="practice-tab-<view>"` は維持（下部タブバーの項目が同じ属性・id を持つ） | src: handler-practice.ts（`dispatchSettings`）・render-practice-member-setting.ts（新規）。tests: practice-screens.browser.test.ts・practice-flow.browser.test.ts・handler-dispatch.browser.test.ts（`practice-view`・`practice-settings-open`） | なし |
| I-12 | CSS クラスの削除: `.practice-tabs`・`.practice-bulk`・`.mode-select*`。追加: `.top-tabs`・`.top-tab`・`.icon-btn`・`.practice-member-item`・`.practice-score-row` ほか | `.practice-tabs`: admin.css(3)・render-practice.ts・contrast.test.ts。`.practice-bulk`: admin.css(2)・render-practice-roster.ts。`.mode-select`: admin.css(4)・render-mode-select.ts・render-admin-app.ts。mockups/ は運営のモック（実装の CSS を共有しない）で変更なし | なし |
| I-13 | 変更なし（影響を確認）: `drum-roll.ts`（`createDrumRoll`）・`ScoreCommit`・`commitScore`・`RoundCardInput`・`renderRoundCard`・`renderParticipationToggle(member)`（引数・戻り値の型は同じ。出力の DOM だけ変わる）・`dispatchAction`・`ActionContext`・`AdminHandlerContext`・`openMemberSettings`・`changeSetting` 系（`toggleAvoidPair` など）・`AdminCommandGateway.setMode`・公開ページ（src/presentation/viewer・src/application/viewer）・DB・RPC・pgTAP | — | あり |

## 更新が必要な設計資料
既存設計書は本書では変更しない。反映先（Step12 の doc-sync）:

| 設計書 | 更新内容 |
|---|---|
| user-requirements.md | UR-044・046・048・054・056・057・058・059・060・062 の改訂、用語（delta-user-requirements.md） |
| gui-design.md | 2.6（共通レイアウト）・2.7.2（A-MODE 廃止）・2.15（練習。下部タブバー・名簿の行・結果入力・保存状態・全消去の廃止）・3.1〜3.3・3.5・4.4・4.5・4.7・4.11・画面一覧・5章（delta-gui-design.md） |
| function-spec-admin-page.md | `renderModeSelect`・`selectMode`・`parseAdminHash`・`renderPractice`・`renderSaveStatus` ほかの関数仕様、関数一覧（delta-program-structure.md P-2） |
| object-design-admin-page-application.md | `ModeService` の変更、`BottomScreenMemory` の追加（delta-object-design.md O-1・O-3） |
| object-design-admin-page-infrastructure.md | `LocalStorageBottomScreenMemory` の追加（O-2） |
| program-structure.md | 追加・廃止・変更ファイル、件数、import ルール（delta-program-structure.md） |
| ubiquitous-language.md | 用語の追加・廃止（delta-ddd-modeling.md） |
| usecases/usecase-UC-046・048・011・013・031・035・040・041・042・049・050・051.md・usecase-list.md・usecase-analysis.md | 改訂・UC-051 の廃止（impact-analysis.md の「影響を受けるユースケース」） |
| testing/manual-test-plan.md | 動作確認項目の追加（ユーザー実施分）。実機でしか確認できない項目（下部タブバーの固定表示・アイコンのタップ・スマホ幅360px の結果入力）を含める |
| dev-environment.md・docs/release-*.md | 影響なし（確認のみ。`PUBLISHABLE_KEY` の差し替えは試験コードの定数だけで、環境変数・手順は変わらない） |
| system-requirements.md | 3章の「端末の localStorage」の一覧（line 71 付近）に、下部画面の記憶 `pickle.admin.bottomScreen.v1`（チームごと・タブごとの画面名だけ。PIN・トークンは保存しない）を1行追加する。非機能要件・技術制約は変更なし（Step6 の再精査で追加。Step1 の「システム要件は変更なし」を補正） |
| infra-interface-design.md・function-spec-supabase-schema-and-rpc.md | 変更なし（RPC・テーブルは不変。`clearAll` の RPC は残す方針） |
