# 差分設計（プログラム構成・delta モード）: program-structure.md ・ dev-environment.md

> 設計系共通スキル program-structure-design（delta モード）の出力。program-structure.md（715行）は見出し・関連行の検索のみ読み（R-7: 範囲読み。実装時の doc-sync で該当節を全行読む）。import ルール（5章）・命名規則（4章）・CI（9章）・モック規約（8章）は変更しない。layered-architecture.md との整合: 追加ファイルはいずれも既存のレイヤー規則内（domain は外部依存なし／application は domain とポートのみ／presentation は application を使う）。

## 追加するファイル
| ファイル | 区分 | 内容 | 1ファイル1クラス・行数目安 |
|---|---|---|---|
| `supabase/migrations/20261204220000_rpc_rename_member.sql` | 追加 | マイグレーション9（補助関数1・RPC2・権限） | SQL。1本で完結（既存の20261202100100 は634行。同程度を想定） |
| `supabase/tests/database/08_rpc_rename_member.test.sql` | 追加 | pgTAP（観点13項目） | 実行は PENDING-001 |
| `src/domain/match-table/rename-plan.ts` | 追加 | `RenamePlan`（＋型 `RenameScope`・`RenameRejection`・`RenameScopeCounts`。型は小さい補助として同居） | 約150行 |
| `src/application/admin/undo/restore-rename-operation.ts` | 追加 | `RestoreRenameOperation` | 約45行 |
| `src/presentation/admin/handler-rename.ts` | 追加 | `saveRename`・`chooseRenameScope`・`renameNoticeOf` | 約140行 |
| tests（下記） | 追加 | 単体・実ブラウザ・統合 | — |

## 変更するファイル
`src/domain/match-table/match-table.ts`（`slotRefsOf`）、`src/application/admin/ports/admin-command-gateway.ts`、`src/application/admin/admin-operation-error.ts`、`src/application/admin/authorized-command-executor.ts`、`src/application/admin/match-table-edit-service.ts`、`src/infrastructure/admin/supabase-admin-command-gateway.ts`、`src/infrastructure/admin/admin-rpc-result-mapper.ts`、`src/presentation/admin/handler-actions.ts`・`handler-dispatch.ts`・`render-dialog.ts`・`ui-state.ts`・`messages.ts`、`src/presentation/styles/admin.css`、pgTAP 01・04・06（件数・計画数のみ）。

## import ルール・依存方向の確認
| 新規の依存 | 向き | 適合 |
|---|---|---|
| `rename-plan.ts` → `match-table.ts`・`roster.ts`・`slot-ref.ts`・`player-name.ts`・`round-number.ts` | domain 内 | ○（外部依存なし） |
| `admin-command-gateway.ts`（port）→ `rename-plan.ts`（型 `RenameScope`） | application → domain | ○ |
| `match-table-edit-service.ts` → `rename-plan.ts`・`restore-rename-operation.ts` | application → domain / application | ○ |
| `handler-rename.ts` → `handler-support.ts`・`match-table-edit-service.ts`（型）・`messages.ts` | presentation → application | ○（infrastructure を import しない） |
| 禁止の再確認 | domain → application/infrastructure/presentation、application → infrastructure/presentation | 新規ファイルに違反なし |

## 試験ファイル（`tests/` は `src/` と同じ構造。program-structure.md 6章）
追加: `tests/domain/match-table/rename-plan.test.ts`、`tests/application/admin/undo/restore-rename-operation.browser.test.ts`（実ブラウザ。ゲートウェイは接続できないホストへ向けた実物。既存の `restore-operations.browser.test.ts` と同じ流儀）・`restore-rename-operation.integration.test.ts`（試験用 Supabase。PENDING-001）、`tests/presentation/admin/handler-rename.browser.test.ts`。変更: `match-table-edit-service.test.ts`・`.browser.test.ts`・`.integration.test.ts`、`match-table.test.ts`、`supabase-admin-command-gateway.browser.test.ts`・`.integration.test.ts`、`admin-rpc-result-mapper.test.ts`、`authorized-command-executor.browser.test.ts`、`messages.test.ts`、`render-dialog.browser.test.ts`、`handler-actions.browser.test.ts`、`handler-dispatch.browser.test.ts`、`handler-support.browser.test.ts`、`ui-state.test.ts`、`all-screens-theme.browser.test.ts`、`render-admin-app.browser.test.ts`（トーストのラベル確認が含まれる場合）。

## 件数・記述の更新（program-structure.md 11章・1章 ほか、dev-environment.md 10.3）
`supabase/migrations/` 8→9 本、`supabase/tests/database/` 7→8 本。admin-page の関数・ファイル数は handler-rename.ts の追加（presentation/admin 25→26 ファイル）。`dev-environment.md` 10.3 の「8本」→「9本」、pgTAP の本数・合計計画数の記述（該当があれば）を更新する。
