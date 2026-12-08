# 差分設計（プログラム構成）: 運営ページの上部タブ化と練習の画面の整理

> 変更WF 202612081030-admin-tabs-practice-ui / program-structure-design (aide-powers skill) の delta モード。既存 program-structure.md は変更しない（反映は Step12）。DB（supabase/）・ドメイン層（src/domain/**）・公開ページ（src/presentation/viewer・src/application/viewer）・開発者ページ（src/presentation/dev）は変更しない。

## P-1. ファイルの追加・廃止・変更（ファイル単位）

### 追加（src）
| ファイル | 内容 | 層 |
|---|---|---|
| `src/application/admin/ports/bottom-screen-memory.ts` | ポート `BottomScreenMemory`・型 `MemoryTab`（1ファイル1ポート） | application |
| `src/infrastructure/admin/local-storage-bottom-screen-memory.ts` | `LocalStorageBottomScreenMemory`・定数 `BOTTOM_SCREEN_STORAGE_KEY`（`pickle.admin.bottomScreen.v1`） | infrastructure |
| `src/presentation/admin/screen-memory.ts` | `rememberedMatchScreen`・`rememberedPracticeView`・`rememberScreens` | presentation |
| `src/presentation/admin/render-tab-bars.ts` | `renderTopTabs`・`renderBottomTabBar`・`MATCH_TAB_ITEMS`・`PRACTICE_TAB_ITEMS` | presentation |
| `src/presentation/admin/icon-button.ts` | `renderIconButton`（歯車・鉛筆・ゴミ箱のインラインSVG） | presentation |
| `src/presentation/admin/render-practice-controls.ts` | `renderSwitch`・`renderMemberButtons`（`render-practice-settings.ts` から移す） | presentation |
| `src/presentation/admin/render-practice-member-setting.ts` | `renderMemberSetting`（`render-practice-settings.ts` から移し、名簿の⚙のパネルとして使う） | presentation |
| `src/presentation/admin/handler-tabs.ts` | `switchTab`・`entryHash`・`retryModeSync`・`reportModeOutcome` | presentation |

### 廃止（src）
| ファイル | 理由 |
|---|---|
| `src/presentation/admin/render-mode-select.ts` | A-MODE の廃止（REQ-C-001） |
| `src/presentation/admin/render-practice-clear-confirm.ts` | 全消去ダイアログの廃止（REQ-C-014） |

### 変更（src）
`src/presentation/admin/` の次のファイルを変更する（変更内容は delta-design.md の各分割ファイル）: `render-admin-app.ts`・`routing.ts`・`handlers.ts`・`handler-actions.ts`・`handler-dispatch.ts`・`handler-support.ts`・`handler-practice.ts`・`handler-practice-roster.ts`・`handler-practice-play.ts`・`render-practice.ts`・`render-practice-roster.ts`・`render-practice-settings.ts`・`render-practice-round.ts`・`render-save-status.ts`・`practice-messages.ts`・`participation-toggle.ts`・`practice-ui-state.ts`・`ui-state.ts`・`session-lifecycle.ts`・`main.ts`。`src/application/admin/mode-service.ts`。`src/presentation/styles/admin.css`。
変更なし（確認）: `handler-practice-settings.ts`（`openMemberSettings` は ID の受け取りだけで、⚙起点でも同じ関数を使える）・`handler-forms.ts`（`AdminRoute` 型の要素が減るだけ）・`drum-roll.ts`・`drum-roll-model.ts`（1行並びでも入力方式は不変）・`render-practice-play.ts`・`render-practice-standings.ts`・`gender-buttons.ts`。

### 変更（試験用ダミーキー。REQ-C-016）
`tests/infrastructure/supabase/supabase-client-factory.test.ts`（定数 `PUBLISHABLE_KEY` の値の差し替えのみ。値は本書に書かない）。同じ値を使うほかの試験・スクリプトは、Grep の結果（`sb_publishable_` を含む tests・scripts・src・.github）で確認した。ほかの試験のダミー値（`…unreachable_host_for_tests`・`…fake_key_for_test`・`…dummy`・`…dummyvalue123` など）は同じ値ではなく、検査（8文字以上の PIN の値の一致）にも当たらないため変更しない。

### 追加・変更（tests）
| 区分 | ファイル |
|---|---|
| 新規（19本） | `tests/infrastructure/admin/local-storage-bottom-screen-memory.browser.test.ts`（1本）／`tests/presentation/admin/` の `screen-memory`・`render-tab-bars`・`icon-button`・`handler-tabs`・`render-practice-roster`・`render-practice-settings`・`render-practice-round`・`render-save-status`・`render-practice-member-setting`・`render-practice-controls`・`render-practice`・`participation-toggle`・`handler-practice-roster`・`handler-practice-play`・`handler-practice`・`admin-layout` の各 `.browser.test.ts`（16本）／`practice-ui-state.test.ts`・`practice-messages.test.ts`（2本） |
| 廃止 | `tests/presentation/admin/render-mode-select.browser.test.ts` |
| 更新 | `routing.test.ts`・`render-admin-app.browser.test.ts`・`handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`handler-actions.browser.test.ts`・`handler-dispatch.browser.test.ts`・`session-lifecycle.test.ts`・`ui-state.test.ts`・`practice-screens.browser.test.ts`・`tests/presentation/practice-flow.browser.test.ts`・`tests/presentation/all-screens-theme.browser.test.ts`・`tests/presentation/styles/contrast.test.ts`・`tests/application/admin/mode-service.browser.test.ts`・`tests/support/admin-handler-kit.ts`・`tests/infrastructure/supabase/supabase-client-factory.test.ts`。**変更しない（確認のみ）**: `tests/integration/mode-switch.integration.test.ts`・`practice-autosave.integration.test.ts`・`tests/support/integration-seed.ts`・`practice-services-kit.ts`（RPC・アプリケーション層の `clearAll` を対象とし、本変更で入口を外す画面側の記述を含まない。Step11 のリグレッションで成功を確認する） |

## P-2. 件数・規模の差分
- `src/presentation/admin/` のファイル数: 現在47（実測。`main.ts` を含む）→ 6追加・2廃止で **51**。関数仕様書（function-spec-admin-page.md）の「関数一覧 22件」は、公開関数の追加・削除を行わない方針のため据え置く（`renderModeSelect`・`selectMode` を一覧から外す扱いは Step12 で確認する。画面・部品・ハンドラの補助関数は件数に数えない従来の扱い）。
- `src/application/admin/ports/`: 12 → 13。`src/infrastructure/admin/`: `local-storage-*` が3 → 4。
- 行数: `handler-actions.ts`（約412行）・`handlers.ts`（約341行）は既に200行の目安を超える（設計 E-5 で容認済み）。本変更は `selectMode` の削除（約20行減）とログインの小変更で、増やさない。タブの処理・記憶の橋渡しは新規の `handler-tabs.ts`・`screen-memory.ts` に置き、肥大化を避ける。`handlers.ts` は `refresh` の追加（約25行）と `onCancel` の削減（数行）・`online` の登録（約6行）で約370行になる見込み（E-5 の範囲で容認。**懸念として記録**）。

## P-3. import ルールの確認（5章・eslint の規則）
- `handler-tabs.ts` → `handler-support.ts`（`ActionContext`）・`routing.ts`・`screen-memory.ts`・`@/application/admin/mode-service`（型）・`@/application/admin/ports/bottom-screen-memory`（型）: presentation → application のポート・サービス型への依存で、許可されている向き。
- `screen-memory.ts` → `routing.ts`・`practice-ui-state.ts`: presentation 内の依存。`routing.ts` は `practice-ui-state.ts` を import しない（循環なし）。
- `render-practice-roster.ts` → `render-practice-member-setting.ts` → `render-practice-controls.ts`・`icon-button.ts`。`render-practice-settings.ts` → `render-practice-controls.ts`。相互参照なし（共通部品を `render-practice-controls.ts` に出したことで循環を避けた）。
- `render-admin-app.ts` → `render-tab-bars.ts`・`routing.ts`。`render-tab-bars.ts` → `dom.ts`・`routing.ts`（`MATCH_TAB_ITEMS` の画面ID）・`practice-ui-state.ts`（`PRACTICE_VIEWS`）・`@/domain/team/display-mode`（型）。
- `local-storage-bottom-screen-memory.ts` → `@/application/admin/ports/bottom-screen-memory`・`@/shared/logger`。domain への新しい依存なし。
- 禁止の確認: presentation が infrastructure を import しない（組み立ては `main.ts` だけ）。viewer・dev が admin を import しない（変更なし）。

## P-4. 命名規則（4章）の確認
ポートは `ports/` に1ファイル1ポート、実装は「技術名＋役割名」: `ports/bottom-screen-memory.ts` → `local-storage-bottom-screen-memory.ts`（規則どおり）。画面側の関数ファイルは `render-*.ts`（描画）・`handler-*.ts`（操作）・その他（`screen-memory.ts`・`icon-button.ts`）の既存の命名に合わせた。

## P-5. 配信物（dist）の確認
運営ページのバンドルに増えるのは画面側とポートの実装だけ。閲覧ページ・開発者ページのバンドルへ運営のコードが入らないこと（`npm run check:dist` の分離の検査）は変わらない。新しい外部ライブラリ・環境変数・ビルド設定の変更はない。
