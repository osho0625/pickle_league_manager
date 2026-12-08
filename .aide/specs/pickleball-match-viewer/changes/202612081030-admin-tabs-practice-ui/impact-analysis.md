# 影響範囲分析（更新版・フェーズ2 Step6）

> Phase 1 版（軽量版）を、差分設計（delta-design.md と分割5本・delta-*.md 5本。QA APPROVED 済み）に基づいて精査した更新版。入力: change-requirements.md（REQ-C-001〜016）・approach.md・delta-design 一式・user-requirements.md（UR-033〜063 を確認）・system-requirements.md（localStorage 一覧・NFR を確認）・実装コード（Grep で全件）。Phase 1 版の「変更種別」「アクター視点の影響」「プログラム構成視点の影響」「起因元ドキュメントフォルダ」は維持し、本版で追加・訂正した箇所に【更新】を付ける。

## 変更種別

両方（追加＋変更＋廃止）。Phase 1 のとおり（上部タブ・練習の下部タブバー・タブごとの下部画面の記憶・名簿の⚙・初回の練習の自動選択を追加／練習の4画面の並びと切替・参加トグル・名簿のアイコン・対戦設定の内容・結果入力の1行・保存状態バー・最初に開く画面の決め方を変更／モード選択画面・「モード切替」・全員参加/不参加・結果あり/なし表示と「結果を消す」・「練習の記録をすべて消す」を廃止／試験用ダミーの公開キーの差し替え）。

## Phase 1 からの変更点【更新】

| # | 変更点 | 内容 |
|---|---|---|
| 1 | システム要件の記載を追加 | Phase 1 は「システム要件に影響なし」としたが、system-requirements.md の「端末の localStorage」の一覧（71行付近）に新しいキー `pickle.admin.bottomScreen.v1` を足す必要がある（記載の追加だけ。非機能要件は変更なし）。delta-design.md の「更新が必要な設計資料」に追加済み |
| 2 | 新規ファイルの確定 | 追加: ports/bottom-screen-memory.ts・infrastructure の local-storage-bottom-screen-memory.ts・presentation の screen-memory.ts・render-tab-bars.ts・icon-button.ts・render-practice-controls.ts・render-practice-member-setting.ts・handler-tabs.ts（8本）。廃止: render-mode-select.ts・render-practice-clear-confirm.ts（2本）。`handler-practice-settings.ts`・`handler-forms.ts`・`drum-roll*.ts` は変更なし（Phase 1 は「変更」「確認」としていたものの確定） |
| 3 | `ModeService` の公開メソッドの追加が確定 | `reset`・`selectInitial`・`flush`・`hasUnsynced`・`loadFailed` の追加と、`select`・`restoreFromServer` の意味・型の変更。`handler-support.ts` の `AdminServices.mode`（型は `ModeService` のまま）は変更なし（Phase 1 は「中」→ 低） |
| 4 | `AdminServices` に `screenMemory` が必須で増える | Phase 1 の依存関係に無かった。`AdminServices` を組み立てる箇所（main.ts・tests/support/admin-handler-kit.ts・handlers.integration.browser.test.ts）の更新が要る |
| 5 | `data-action`・id の属性変更 | `practice-settings-open` の `data-other` → `data-member`、個人設定を開くボタンの id の変更（`practice-settings-member-<id>` → `practice-member-gear-<id>`）。Phase 1 に無かった。該当の試験の更新が要る |
| 6 | 削除対象の CSS を特定 | `.practice-tabs*`・`.practice-bulk*`・`.mode-select*`。`contrast.test.ts` が `.practice-tabs` を参照している（Phase 1 では「全画面の白テーマ・コントラスト」とだけ記載） |
| 7 | 影響の再評価 | `practice-record-workspace.ts`・`practice-sync-service.ts`（`clearAll`）・ドメイン・RPC・DB は「残す」方針が確定し、影響は**変更なし**（Phase 1 は低〜高）。旧種別（`setAllParticipation`・`clearResult`）の未送信キューの再送は、変更しないファイルの既存試験で確認する |
| 8 | ユースケース UC-011・013・031・035 を維持と確認 | ログイン直後・再ログイン・再読み込みの遷移先がタブの画面に変わるだけで、各 UC の目的・主な流れは変わらない（UC の記述の更新は文言レベル） |

## アクター視点の影響

### 影響を受けるユースケース
Phase 1 のとおり（UC-046・048・011・013・031・035・040・041・042・049・050・051 を改訂、UC-045 は公開ページ側で変更なし、UC-014・016・020〜023・025〜026 は変更なしを確認）。UC-051（練習の記録をすべて消す）は廃止。

### 影響を受けるアクター
- 運営者: 導線が全面的に変わる（モード選択→上部タブ、練習の切替が画面内→下部タブバー、名簿の操作、結果入力）。最大の影響。
- 参加者: 公開ページの表示の切替の契機が「モード選択」から「運営の上部タブ」に変わるだけ。公開ページの見た目・機能は不変（AC-070）。新しいチームは初回ログインで練習になるため「まだ公開されていません」が出る期間が短くなる。
- 開発者: 影響なし（REQ-C-016 の試験用キーの差し替えは保守作業。値は文書に書かない）。

### 説明対象アクター【更新】
| アクター | 変更について説明が必要な内容 |
|---|---|
| 運営者 | ①「モード切替」が無くなり、画面上部のタブで練習・交流戦を切り替える（切り替えると参加者の画面も切り替わる）②タブごとに最後に開いていた下部画面を覚えている（この端末だけ）③練習の4画面が画面下の切替バーに移り、並びが 試合→名簿→対戦設定→成績 になった④名簿の行の「修正」「削除」がアイコンに、個人ごとの対戦設定は⚙から。対戦設定の画面は全体の設定だけ⑤結果入力は1行で、「結果を消す」「結果あり」「全員を参加」「練習の記録をすべて消す」は無くなった⑥「保存しました」は出ず、問題のときだけ表示される |
| 参加者 | 説明は不要（公開ページの機能は不変）。「まだ公開されていません」の表示が出る期間が短くなる旨のみ運営者へ伝える |
| 開発者 | 試験用ダミーの公開キーの差し替え（REQ-C-016）。混入検査 `scripts/check-secret-leak.mjs` を、本番の運営PINを持つ人が実行して確認する（AC-079） |

## プログラム構成視点の影響【更新】

### 変更対象ファイル
Phase 1 の表（src/presentation/admin 20ファイル超・styles/admin.css・application/admin/mode-service.ts・ports 新規・infrastructure 新規・試験用ダミーキー）を、delta-program-structure.md P-1 の確定版に置き換える。要点:

| 区分 | ファイル |
|---|---|
| 追加（src） | `application/admin/ports/bottom-screen-memory.ts`・`infrastructure/admin/local-storage-bottom-screen-memory.ts`・`presentation/admin/screen-memory.ts`・`render-tab-bars.ts`・`icon-button.ts`・`render-practice-controls.ts`・`render-practice-member-setting.ts`・`handler-tabs.ts` |
| 廃止（src） | `presentation/admin/render-mode-select.ts`・`render-practice-clear-confirm.ts` |
| 変更（src） | presentation/admin: `render-admin-app.ts`・`routing.ts`・`handlers.ts`・`handler-actions.ts`・`handler-dispatch.ts`・`handler-support.ts`・`handler-practice.ts`・`handler-practice-roster.ts`・`handler-practice-play.ts`・`render-practice.ts`・`render-practice-roster.ts`・`render-practice-settings.ts`・`render-practice-round.ts`・`render-save-status.ts`・`practice-messages.ts`・`participation-toggle.ts`・`practice-ui-state.ts`・`ui-state.ts`・`session-lifecycle.ts`・`main.ts`／application/admin: `mode-service.ts`／styles: `admin.css` |
| 変更なし（確認済み） | `handler-practice-settings.ts`・`handler-forms.ts`・`drum-roll.ts`・`drum-roll-model.ts`・`render-practice-play.ts`・`render-practice-standings.ts`・`gender-buttons.ts`・`dom.ts`・ドメイン・application/admin/practice/**・infrastructure/admin の練習系・supabase/**・公開ページ・開発者ページ |
| 試験用ダミーキー | `tests/infrastructure/supabase/supabase-client-factory.test.ts` の `PUBLISHABLE_KEY`（ほかに同じ値を使う試験・スクリプトなし） |

### シグネチャ変更の追跡結果（全件追跡。変更要件のスコープ外のファイルを含む）【更新】
delta-design.md の before→after から、変更・削除・意味変更のあるシグネチャ・公開要素を全件列挙し、src・tests・scripts・mockups を Grep した（件数は「ファイル(該当行数)」）。Phase 1 の依存関係に**無かった**呼び出し元は「新規」を付ける。

| # | シグネチャ・公開要素（before → after） | 呼び出し元・参照元（全件） | Phase 1 で未検出 |
|---|---|---|---|
| S-1 | `parseAdminHash(hash, isLoggedIn, entry, mode)` → `(hash, isLoggedIn, mode, matchScreen)`。`RouteEntry`・`'mode'` ルート・`#/mode` を削除 | src: handlers.ts(2)・routing.ts。tests: handlers.browser.test.ts(3)・routing.test.ts(29)・render-admin-app.browser.test.ts（`#/mode` 1） | なし |
| S-2 | `ModeService.select`（意味変更）・`restoreFromServer`（`boolean` → `RestoreResult`）・`reset`／`selectInitial`／`flush`／`hasUnsynced`／`loadFailed`（追加）・`restore('unselected')` のログアウト用途を `reset()` へ | src: handler-actions.ts(3)・main.ts・session-lifecycle.ts。tests: mode-service.browser.test.ts（`restoreFromServer` 17・`restore` 3）・handlers.browser.test.ts(2)・handlers.integration.browser.test.ts(2)・session-lifecycle.test.ts(2) | tests: session-lifecycle.test.ts・handlers.integration.browser.test.ts は**新規** |
| S-3 | `SessionLifecycleDeps.mode`: `Pick<ModeService,'restore'>` → `Pick<ModeService,'reset'>` | src: session-lifecycle.ts・main.ts。tests: session-lifecycle.test.ts(3) | tests: **新規** |
| S-4 | `AdminUiState.modeSaving`・`modeError` を削除 | src: handler-actions.ts(各4)・render-admin-app.ts(各1)・ui-state.ts(各2)。tests: ui-state.test.ts(各1) | なし |
| S-5 | `PracticeUiState.clearConfirmOpen`・`clearBusy`・`clearFailed` を削除 | src: handler-actions.ts(1)・handler-practice.ts(4・4・3)・handlers.ts(1)・render-admin-app.ts(2・1)・render-practice.ts(1)・render-save-status.ts(3)・practice-ui-state.ts(各2)。tests: handler-actions.browser.test.ts(4)・handlers.browser.test.ts(3)・practice-screens.browser.test.ts(3)・render-admin-app.browser.test.ts(3)・ui-state.test.ts(1)・all-screens-theme.browser.test.ts(1) | tests: all-screens-theme.browser.test.ts は**新規** |
| S-6 | `renderSaveStatus` → `HTMLElement \| null`・`SaveStatusInput.clearFailed` を削除・`SAVE_TEXT` の4キーを削除 | src: render-practice.ts(2)・render-save-status.ts(6)・practice-messages.ts。tests: practice-screens.browser.test.ts(7) | なし |
| S-7 | 練習の `renderSettings` の入力縮小・`renderRoster` に `settings` 追加・`renderMemberSetting`／`renderSwitch`／`renderMemberButtons` の移動 | src: render-practice.ts・render-practice-settings.ts・render-practice-roster.ts。tests: practice-screens.browser.test.ts・practice-flow.browser.test.ts（間接）。同名の交流戦の `renderSettings`（render-settings.ts）は別関数で対象外 | なし |
| S-8 | `AdminRenderContext`: `modeLoadFailed?` 追加・`mode` の意味変更 | src: main.ts。tests: render-admin-app.browser.test.ts(12 呼び出し・4 型参照)・all-screens-theme.browser.test.ts(1・3)・handlers.browser.test.ts(1)・handlers.integration.browser.test.ts(1) | tests: handlers 系は**新規** |
| S-9 | `AdminServices` に `screenMemory` を必須で追加。`DialogContext`（`unsaved`）に `mode?` を追加 | src: handler-support.ts・handlers.ts・main.ts・ui-state.ts。tests: admin-handler-kit.ts(3)・handlers.integration.browser.test.ts(3)・handler-dispatch.browser.test.ts（`unsaved` 2）・handler-support.browser.test.ts（`unsaved` 3） | **新規**（Phase 1 に無い） |
| S-10 | 削除: `renderModeSelect`・`renderPracticeClearConfirm`・`selectMode`・`closeClearConfirm`・UI 側の `setAllParticipation`／`clearResult` ハンドラ・`data-action`（`select-mode`・`practice-participation-all`／`-none`・`practice-clear-*`）・id（`practice-participation-all`・`-none`・`practice-clear-open` ほか） | src: render-admin-app.ts・handler-dispatch.ts(2)・handler-practice.ts・handlers.ts(2)・handler-practice-roster.ts(2)・handler-practice-play.ts(3)。tests: render-mode-select.browser.test.ts(13)・practice-screens.browser.test.ts・practice-flow.browser.test.ts・handlers.browser.test.ts・render-admin-app.browser.test.ts | なし |
| S-11 | `data-action="practice-settings-open"` の `data-other` → `data-member`／個人設定を開くボタンの id の変更 | src: handler-practice.ts(1)・render-practice-settings.ts(1)。tests: practice-screens.browser.test.ts・practice-flow.browser.test.ts（id の参照） | **新規** |
| S-12 | CSS: `.practice-tabs*`・`.practice-bulk*`・`.mode-select*` を削除。`.top-tab`・`.icon-btn`・`.toggle__*`・`.practice-score-row` ほかを追加。`.tabbar` のセレクターを拡張 | `.practice-tabs`: admin.css(3)・render-practice.ts・**contrast.test.ts(1)（新規）**。`.practice-bulk`: admin.css(2)・render-practice-roster.ts。`.mode-select`: admin.css(4)・render-mode-select.ts・render-admin-app.ts・render-mode-select.browser.test.ts。mockups/ は共有しない | contrast.test.ts は**新規** |
| S-13 | `renderParticipationToggle`・`renderRoundCard`・`createDrumRoll`・`commitScore`・`ScoreCommit`・`dispatchAction`・`ActionContext`・`openMemberSettings`・`AdminCommandGateway.setMode` | 変更なし（引数・戻り値の型は同じ。`renderParticipationToggle`・`renderRoundCard` は DOM の出力だけ変わる） | — |

### 依存関係（変更対象を参照しているファイル・シグネチャ変更の波及）【更新】
| ファイル | 依存内容 | 影響の可能性 |
|---|---|---|
| src/presentation/admin/handler-forms.ts | `AdminRoute` 型を import。型から `'mode'` が減るだけ | 低（変更なし。型検査で確認） |
| src/presentation/admin/handler-support.ts | `AdminServices` に `screenMemory` を追加（必須）。`ModeService` 型は不変 | 中（変更あり） |
| src/presentation/admin/session-lifecycle.ts | `mode.reset()` に置き換え | 中（変更あり） |
| src/presentation/admin/handler-practice.ts（成績の定期取得） | 取得の開始・停止を `syncStandingsRefresh`（描き直しの中）に一本化。上部タブ切替・ログアウトでも止まる | 中（変更あり。Phase 1 の「停止の呼び出し漏れ」の懸念は設計で解消） |
| src/application/admin/practice/**・src/domain/practice/**・ports/practice-*・infrastructure/admin の練習系・supabase/** | `clearAll`・`setAllParticipation`・`clearResult` を残す。旧種別の未送信の変更の再送を保つ | 変更なし（既存試験で確認） |
| src/presentation/viewer/**・src/application/viewer/**・src/infrastructure/supabase/supabase-team-reader.ts | `team.mode` を読むだけ | 変更なし（AC-070） |
| scripts/check-secret-leak.mjs・scripts/lib/secret-leak.mjs | 差し替え後に「リポジトリのファイル」の項目が OK になるかを確認（実行は PIN を持つ人） | 低 |
| .github/workflows/**（lint・typecheck・test・build・check:dist） | 新規ファイルも既存の検査対象。import 規則（eslint）に違反しないこと | 低 |
| system-requirements.md | localStorage の一覧に1行追加 | 低（記載の追加のみ） |

### 影響を受ける試験（更新・追加・廃止）【更新】
詳細は delta-design-tests-key.md の T-2・T-3。件数: 新規10ファイル／廃止1ファイル（render-mode-select.browser.test.ts）／更新17ファイル。

| 区分 | ファイル | 影響 |
|---|---|---|
| 廃止 | tests/presentation/admin/render-mode-select.browser.test.ts | A-MODE の描画試験。ファイルごと削除 |
| 更新（高） | routing.test.ts・render-admin-app.browser.test.ts・handlers.browser.test.ts・handlers.integration.browser.test.ts・tests/support/admin-handler-kit.ts・handler-actions.browser.test.ts・handler-dispatch.browser.test.ts・ui-state.test.ts・practice-screens.browser.test.ts・tests/presentation/practice-flow.browser.test.ts・tests/application/admin/mode-service.browser.test.ts・tests/infrastructure/supabase/supabase-client-factory.test.ts | 旧仕様（`#/mode`・全消去・全員参加・結果あり/なし・文字ボタン・保存しました・画面内の切替）の記述の差し替え |
| 更新（中） | session-lifecycle.test.ts（`mode.reset()`）・all-screens-theme.browser.test.ts・tests/presentation/styles/contrast.test.ts（`.practice-tabs` → `.top-tab`・`.icon-btn`・`.toggle__*`） | 白テーマ・コントラストの対象の差し替え。**統合試験（tests/integration/mode-switch.integration.test.ts・practice-autosave.integration.test.ts）と補助（integration-seed.ts・practice-services-kit.ts）は変更なしに確定**（RPC・アプリケーション層の `clearAll` が対象で、画面側の入口の記述を含まない。タスク計画時に再確認。Step11 のリグレッションで成功を確認する） |
| 更新（低・確認） | handler-forms.browser.test.ts・handler-support.browser.test.ts・render-edit.browser.test.ts・render-settings.browser.test.ts | 交流戦の「保存しました」「モード切替」の文言を含むが、交流戦側は不変（AC-065）。ヘッダーに上部タブが入る影響のみ確認 |
| 変更なし（既存のまま成功することを確認） | tests/application/admin/practice/practice-change-factory.test.ts・practice-sync-service.test.ts・tests/domain/practice/practice-record.test.ts・practice-roster.test.ts・tests/infrastructure/admin/practice-rpc-serializer.test.ts・tests/support/practice-restore-kit.ts・practice-builders.ts・drum-roll の試験 | `setAllParticipation`・`clearResult` の再送の互換（旧種別のキュー）、ドラムロールの操作（AC-054） |
| 新規 | local-storage-bottom-screen-memory.browser.test.ts・screen-memory.browser.test.ts・render-tab-bars.browser.test.ts・icon-button.browser.test.ts・handler-tabs.browser.test.ts・render-practice-roster.browser.test.ts・render-practice-member-setting.browser.test.ts・render-practice-settings.browser.test.ts・render-practice-round.browser.test.ts・render-save-status.browser.test.ts | 新モジュール・変更したモジュールの受入基準の検証 |

### テスト対象機能の特定【更新】
**新規テスト（直接変更・追加する機能）**
| # | 機能 | 対応する受入基準 | 備考 |
|---|---|---|---|
| N-1 | 運営ページの上部タブ（表示・属性・選択表示・切替） | AC-001〜004・006 | 全画面（練習・交流戦・イベント管理・読み込み中）で表示 |
| N-2 | タブと公開ページの連動・通信不可でのタブ切替 | AC-007〜010・076 | 実機・本番の公開ページ側の確認（ユーザー実施分を含む） |
| N-3 | タブごとの下部画面の記憶・復元（再読み込み・再ログイン・別端末） | AC-011〜015・075・077 | 実ブラウザの localStorage |
| N-4 | 最初に開くタブ（初回の自動選択・`kpc-yokohama`） | AC-016〜019 | 統合試験（ローカル Supabase）＋手動 |
| N-5 | 練習の下部タブバー（並び・見た目の同一・320px・選択表示） | AC-020〜025 | |
| N-6 | 参加トグル（スイッチ・色以外の区別・48px） | AC-026〜029 | |
| N-7 | 名簿の⚙・✐・ゴミ箱（読み上げ名・見える文字なし・48px・320px・削除は確認なし） | AC-030〜036 | |
| N-8 | 個人ごとの対戦設定を⚙から設定（全員が相手候補・矛盾の理由・既存値の保持） | AC-037〜041・078 | 既存の設定値が変更後も使われる（AC-039）は既存の組み合わせの試験で担保 |
| N-9 | 対戦設定の画面（全体設定だけ・注記なし） | AC-042〜046 | |
| N-10 | 全員参加/不参加の削除 | AC-047・048 | |
| N-11 | 結果入力の1行（360px・320px・中央固定・名前の全文・余計な文字なし） | AC-049〜054 | 長い名前は実機でも確認（懸念 D-C1） |
| N-12 | 結果あり/なし表示・結果を消すの削除 | AC-055〜059 | |
| N-13 | 保存状態バー（成功時は何も出さない・未送信・拒否・ログインが必要・空の帯なし） | AC-060〜065 | |
| N-14 | 全消去の削除 | AC-066〜069 | 1万試合の自動削除は既存の試験 |
| N-15 | 試験用ダミーの公開キー | AC-079〜082 | 混入検査はユーザー実施 |

**リグレッションテスト（影響を受ける可能性がある既存機能）**
| # | 機能 | 理由 |
|---|---|---|
| R-1 | 運営ログイン・ログアウト・再読み込み・トークン無効（UC-011・013・031・035） | ログイン直後・再読み込みの遷移先の決め方が変わる |
| R-2 | 交流戦の5タブ（進行・編集・取込・設定・共有）とイベント管理（UC-014・016・020〜023・025・026） | 下部タブバーの描画関数・ヘッダー・CSS の共通部分を変更。見た目・動作は不変（AC-025・065・073） |
| R-3 | 練習の名簿の追加・修正・CSV取込・人数表示（UC-040） | 行の構成を変更。追加フォーム・修正行は不変 |
| R-4 | 練習の「次の試合を組む」・コート数・作り直し・入れ替え・ドラムロール確定・成績（UC-041・042） | 結果入力の配置を変更。組み合わせ・計算は不変（AC-071・072） |
| R-5 | 練習の自動保存・未送信・再送・拒否・破棄・読み込み直し（UC-049） | 保存状態バーの描画を変更。同期の仕組みは不変 |
| R-6 | 旧種別の未送信キューの再送（`setAllParticipation`・`clearResult`） | UI の入口だけを削除。ドメイン・同期は不変 |
| R-7 | 公開ページ（交流戦・練習）と運営のモードの連動（UC-045・048） | 切替の契機が変わる。公開ページのコードは不変（AC-070） |
| R-8 | 白テーマ・コントラスト・幅360px／320px（UR-033。AC-074） | 新しい部品（上部タブ・トグル・アイコン）を含める |
| R-9 | 開発者ページ・チーム管理・DB・RPC | 変更なし（影響しないことの確認） |
| R-10 | 1万試合の自動削除（AC-068・069） | UI 入口の削除の影響なし |

### 既存要件・システム要件との矛盾確認【更新】
- **user-requirements.md**: 矛盾なし。UR-056・054・044・046・048・057・058・059・060・062 の改訂（delta-user-requirements.md）が必要で、いずれも変更要求（REQ-C-001〜014）と整合する。UR-033（白テーマ・コントラスト）は新しい部品が満たす設計（G-10・S-3・S-4。`--text`／`--surface` の組み合わせを contrast.test.ts で確認）。UR-063（公開ページの練習で「結果なし」を表示）は公開ページの表示で、本変更の対象外（運営ページの表示だけ廃止）。UR-015（当日その場で組み換え）・UR-039（アイコン）・UR-052〜055 は影響なし。
- **system-requirements.md**: 非機能要件への影響なし（性能・セキュリティ・可用性の方針は不変）。新しい保存先 `pickle.admin.bottomScreen.v1` は画面名だけで PIN・トークン・個人情報を持たない（セキュリティ方針の「PIN を端末に保存しない」に影響しない）。許可リストで検証して読み込む。記載の更新: 「端末の localStorage」の一覧（71行付近）に1行追加。
- 既存要件と矛盾する点は検出されなかった（ユーザーへの対処方針の確認は不要）。

### 影響を受ける設計書【更新】
delta-design.md「更新が必要な設計資料」と同じ（user-requirements.md・gui-design.md・function-spec-admin-page.md・object-design-admin-page-application.md・object-design-admin-page-infrastructure.md・program-structure.md・ubiquitous-language.md・system-requirements.md〔記載の追加のみ〕・usecases/UC-046・048・011・013・031・035・040・041・042・049・050・051・usecase-list.md・usecase-analysis.md・testing/manual-test-plan.md）。dev-environment.md・docs/release-*.md・infra-interface-design.md・function-spec-supabase-schema-and-rpc.md は変更なし。

## 分析時点の注意事項
- この更新版は、delta-design 一式の QA（APPROVED）後の再精査である。読んだ範囲・読んでいない範囲: src/presentation/admin の変更対象は全行読んだ（routing・render-admin-app・handlers・handler-actions・handler-dispatch・handler-practice・handler-practice-roster・handler-practice-settings・handler-practice-play・render-practice・render-practice-roster・render-practice-settings・render-practice-round・render-practice-play・render-save-status・practice-messages・participation-toggle・practice-ui-state・ui-state・main・session-lifecycle・render-mode-select・drum-roll・dom）。src/application/admin/mode-service.ts・infrastructure の local-storage-admin-token-store・ports/practice-state-cache は全行読んだ。admin.css は該当部分（1〜110行・545〜770行・870〜939行）を読み、全行は読んでいない。試験ファイルは件数・ファイル名・該当行の Grep で確認し、全行は読んでいない（実装タスクの設計準拠レビューに委ねる）。gui-design.md は2.6〜2.7・2.15・3.1〜3.5・4.1 付近を読み、全行は読んでいない。user-requirements.md は UR-033〜063 付近、system-requirements.md は localStorage・NFR の該当行を読み、全行は読んでいない（違反履歴 #290 の R-7 に自己申告）。
- DB（supabase/migrations・RPC・pgTAP）の変更は不要（Phase 1 の見込みのとおり確定）。
- 下部画面の記憶は端末ごと（C-7）。サーバー側のデータ・RPC・公開ページには影響しない。
- 運営ページの「モード」（サーバーに保存され公開ページの表示を決める値）と上部タブは同じ値。通信できないときも画面は切り替わり、保存は通信回復後に反映される（AC-076。設計 O-3）。
- `kpc-yokohama`（モード `match` で移行済み）は、記憶の有無にかかわらず「交流戦」タブで始まる（AC-018。ログイン応答のモード）。
- 未コミットの `object-design-shared-logic-domain.md`（リポジトリ直下）は本変更の対象外。

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/
- コミットハッシュ: 3fd16f6
- コミットメッセージ1行目: feat: チーム対応と運営・公開ページの作り直し（変更WF 202612071524 完了。設計書反映・進捗・履歴）
- 検証結果: 関連あり（Phase 1 のとおり。対象コードの行は、前WFの完了コミット 3fd16f6 の Docs: フッターが指す設計書の実装。本変更の change-requirements.md が置き換える前WFの AC〔AC-031・034・105・123〜125・130・144 ほか〕と一致）。補足: 練習の画面の元の設計は 202612051511-practice-pairing だが、現行のコードは 202612071524 で作り直されており、直近の起因元は 202612071524。
