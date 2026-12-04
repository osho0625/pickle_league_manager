# 影響範囲分析

> **更新版（フェーズ2 Step6）**: 末尾の「フェーズ2 更新版」が差分設計を踏まえた最新の内容。以降の Phase 1 版の記述と矛盾する点は末尾の更新版を優先する。

## 変更種別
両方（追加と変更）。追加: 範囲指定の名前変更のDB処理（RPC）と取り消し処理、範囲選択のダイアログ、名簿への自動追加・除外。変更: 既存の名前変更（`MatchTableEditService.renameSlot`・DLG-5・保存の流れ）。

## アクター視点の影響

### 影響を受けるユースケース
- UC-022: 試合表の名前を別の名前に変更したい — 中心。範囲の選択（新しい分岐）・名簿への自動追加・取り消し（従来は「Undoなし」）・重複と欠席の拒否が加わる
- UC-020: 欠席者の名前を消して、その枠をOPENにしたい — 欠席者の記録（`absent_from_round`）を、名前変更の「このラウンド以降」でも書く。OPEN化の Undo（5秒・1件のみ保持）と同じ取り消し枠を共有する
- UC-021: OPENの枠に、休憩者の中から1名を割り当てたい — 休憩者の一覧（名簿−出場者−欠席者）に、名前変更で名簿へ加わった名前が出る／外れた名前が出なくなる
- UC-019: 誤って切り替えた現在ラウンドを、すぐ元に戻したい — 取り消し（Undo）は1件のみ保持のため、名前変更の取り消しが後から登録されるとラウンド切替の取り消しは置き換わる（既存の UndoRegistry の規則。表示上の影響）
- UC-001・UC-004: 参加者が自分の名前を選んで次の試合・休憩を確認／名前が試合表に無いとき — 旧名が欠席者になると本人の画面は「欠席」表示（UR-036・D-080の既存の表示）。旧名が名簿から外れると、名前選択の一覧から消え、選択済みの端末では「名前がありません（欠席または未登録）」の表示になる（UR-003）。コードの変更は無い（結果の表示）
- UC-033: 不正な入力を保存前に拒否されたい — DLG-5 の入力検証は既存。新しい拒否（重複・欠席・名簿が上限）の知らせの文言を追加する
- UC-034: 他の運営者が行った変更を、自分の画面でも確認したい — 新しい操作の結果も `revision` の変更で他端末へ伝わる（既存の仕組みで足りる。ダイアログを開いたまま他端末が変更した場合の扱いは既存規則「ダイアログは閉じず、保存時にサーバー側の条件で検証」に従う）
- UC-032: 保存に失敗したとき、原因を知って再試行したい — 新RPCの失敗（通信・PIN無効・競合）も同じ扱い

### 影響を受けるアクター
- 運営者 — 名前変更の操作に、同名が他にもあるときだけ範囲の選択が1回増える。名簿・欠席の扱いが変わる。取り消しが使える
- 参加者 — 操作は増えない。旧名の人の画面が「欠席」または名簿から消える。新しい名前の人は休憩者の一覧に出る（運営が名前を割り当てたとき）
- Supabase（副アクター） — 新しい運営RPCと、取り消し用のRPC

## プログラム構成視点の影響

### 変更対象ファイル
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| supabase/migrations/（新規1本。例: 20261204…_rpc_rename_member.sql） | 追加 | 新RPC（範囲指定の名前変更・その取り消し）。補助関数。実行権限。既存8本は編集しない。テーブル・列の変更は無い（`roster_members.absent_from_round` と team/position を使う）。`get_snapshot` は変更しない |
| supabase/tests/database/08_rpc_rename_member.test.sql（新規） | 追加 | 新RPCの pgTAP（PINなし拒否・原子性・3つの範囲・名簿の追加と除外・欠席・重複と欠席の拒否・名簿100名・取り消し・冪等）。実行は PENDING-001（ローカル Supabase が無い）のため未実行 |
| supabase/tests/database/01_rls_and_grants.test.sql | 変更（要確認） | 新RPCの実行権限（anon・authenticated に付与、PUBLIC には付与しない）を検査に追加する可能性。計画数（現在140）の更新を伴う。先頭80行のみ読み、権限検査の構成は実装時に確認 |
| src/application/admin/ports/admin-command-gateway.ts | 変更 | ポートに範囲指定の名前変更・取り消しの2操作と結果型を追加。既存の `renameSlot` は残す。`GatewayErrorCode` に新しい失敗コード（例: 新名の重複・欠席・名簿が上限）を追加する場合は `KNOWN_CODES`（Record）の更新が必要 |
| src/infrastructure/admin/supabase-admin-command-gateway.ts | 変更 | 新RPC2本の呼び出しと戻りの変換を追加 |
| src/infrastructure/admin/admin-rpc-result-mapper.ts | 変更（条件付き） | 新しい失敗コードを追加する場合、`KNOWN_CODES` に足す（`Record<GatewayErrorCode,true>` のため型検査で漏れに気づく） |
| src/infrastructure/admin/admin-rpc-payload-serializer.ts | 変更（条件付き） | 取り消しの引数の整形が必要な場合のみ |
| src/application/admin/match-table-edit-service.ts | 変更 | `renameSlot` を範囲指定に対応（範囲の判定・計画作成・新RPC呼び出し・取り消し登録）。`findRenameWarnings`・`EditWarning`・`EditOutcome` の拡張（名簿に加わった・欠席にした件数など）。同名の他の枠の件数（N・M）を数える問い合わせの追加 |
| src/application/admin/admin-operation-error.ts | 変更（条件付き） | 新しい失敗コードの分類（Conflict/Validation）の追加 |
| src/application/admin/authorized-command-executor.ts | 変更（条件付き） | 新しい失敗コードを `AdminOperationError` に分類する場合 |
| src/application/admin/undo/（新規1ファイル。例: restore-rename-operation.ts） | 追加 | 名前変更の取り消し操作（`UndoableOperation` の実装）。既存の `RestoreOpenSlotsOperation` は変更しない |
| src/domain/match-table/（新規。例: rename-plan.ts） | 追加 | 範囲指定の名前変更で、変更される枠・重複・欠席の衝突を求める値オブジェクト（`OpenPropagationPlan` と同じ形）。`MatchTable`・`Roster` の小さな拡張（名簿への追加・除外の問い合わせ）の可能性 |
| src/presentation/admin/render-dialog.ts | 変更 | 範囲選択のダイアログ（新しい種別。DLG-9）の追加。DLG-5 の警告文言（名簿に加わる旨） |
| src/presentation/admin/ui-state.ts | 変更 | `DialogContext` に範囲選択用の種別を追加 |
| src/presentation/admin/handler-actions.ts | 変更 | `renameSlot`（保存）で、範囲選択が必要なときは DLG-9 を開く。DLG-9 の確定・結果の通知（件数・拒否の文言）。`rosterWarningOf` の文言。取り消しの通知。ファイルは既に385行で200行超（分割は本変更の範囲外か要判断） |
| src/presentation/admin/handler-dispatch.ts | 変更 | `confirmDialog` に DLG-9、範囲の選択の `data-action` の振り分け |
| src/presentation/admin/handler-support.ts | 変更（条件付き） | `settleInputDialog` が新しいダイアログに対応する場合 |
| src/presentation/admin/messages.ts | 変更 | 新しい失敗の日本語メッセージ（R{n}にはすでに{名前}さんがいます等） |
| src/presentation/styles/admin.css | 変更（条件付き） | DLG-9 の選択肢の見た目（既存の `name-grid`・`btn` の再利用で足りる場合は不要） |
| mockups/admin-edit.html | 変更（条件付き） | DLG-5 を含むモック（使い捨て。更新するかは差分設計で判断） |
| scripts/smoke-prod-rpc.mjs | 変更（任意） | 新RPCの本番スモークの追加。PIN付きの実行は今回しない（ユーザー決定）。追加するかは差分設計で判断 |

### 試験ファイルへの影響（検索で特定。個別の中身は実装・差分設計で確認）
| ファイル | 変更種別 | 概要 |
|---|---|---|
| tests/application/admin/match-table-edit-service.test.ts（findRenameWarnings 26件ほか） | 変更 | 警告判定・範囲判定の追加。既存の試験は従来の動作（1枠だけ）として残す |
| tests/application/admin/match-table-edit-service.browser.test.ts・.integration.test.ts | 変更 | 範囲指定の名前変更（検証・RPCを出さない冪等・保存成功・取り消し）。integration は PENDING-001 で未実行 |
| tests/application/admin/undo/（新規: 取り消し操作の試験。既存 restore-operations.browser.test.ts・restore-open-slots-operation.integration.test.ts は変更なし） | 追加 | 名前変更の取り消し |
| tests/domain/match-table/（新規: 範囲指定の計画の単体試験） | 追加 | 3つの範囲・重複・欠席の衝突・N/Mの数え方 |
| tests/infrastructure/admin/supabase-admin-command-gateway.browser.test.ts・.integration.test.ts | 変更 | 新RPC2本の戻りの変換。既存の `renameSlot` の試験は変更しない |
| tests/presentation/admin/handler-actions.browser.test.ts（renameSlot・rosterWarningOf・openRenameDialog 周辺） | 変更 | 範囲選択ダイアログの流れ・拒否の通知・取り消しの通知 |
| tests/presentation/admin/render-dialog.browser.test.ts・handler-support.browser.test.ts・ui-state.test.ts・tests/presentation/all-screens-theme.browser.test.ts | 変更 | DLG-9 の描画・種別の追加・配色の網羅 |
| tests/presentation/admin/handlers.integration.browser.test.ts | 変更（任意） | 保存・取り消しの通し試験（PENDING-001 で未実行） |
| tests/support/admin-service-kit.ts・admin-handler-kit.ts | 変更（条件付き） | 新しいサービスの引数・部品が増える場合 |
| tests/scripts/smoke-prod-rpc.test.ts | 変更（条件付き） | smoke スクリプトを更新する場合 |

### 依存関係（変更対象を参照しているファイル）
| ファイル | 依存内容 | 影響の可能性 |
|---|---|---|
| src/presentation/admin/handler-actions.ts | `MatchTableEditService.renameSlot`・`EditWarning`・`rosterWarningOf`・DLG-5 の状態 | 高（保存の流れを分岐させる） |
| src/presentation/admin/handler-dispatch.ts | `renameSlot`・`openRenameDialog`・`confirmDialog` の `switch (dialog.kind)`（網羅） | 高（DLG-9 の追加で `switch` の網羅が型検査で漏れを検出する） |
| src/presentation/admin/render-dialog.ts | `DialogProps`（判別可能な共用体）・`renderDialog` の `switch` | 高（新しい種別の追加） |
| src/presentation/admin/ui-state.ts | `DialogContext` | 中 |
| src/presentation/admin/render-admin-app.ts（251行） | `renderDialog`・`renderUndoToast`・`dialog` の開閉 | 低〜中（ダイアログ種別の追加で表示の経路が増える。取り消しトーストのラベルは `UndoableOperation.label`） |
| src/presentation/admin/main.ts（`MatchTableEditService` の組み立て） | コンストラクタ引数 | 中（新しい部品を足す場合のみ） |
| src/application/admin/undo/undo-registry.ts | `UndoableOperation` の新しい実装を登録 | 低（契約は変わらない） |
| src/domain/event/roster.ts・match-table.ts・event-snapshot.ts | 名簿の追加・除外、休憩者の算出（`restPlayersOf`・`activeAt`） | 中（既存の規則は変えない。必要なら新しい問い合わせを追加する） |
| src/infrastructure/supabase/snapshot-mapper.ts | `get_snapshot` の `roster.members`・`roster.absent` の読み取り | 低（応答の形を変えないため変更不要。名簿の順序・team/position の保存形式の影響のみ確認） |
| src/application/viewer/viewer-home-query.ts・src/domain/query/next-match-finder.ts | `roster.allNames()`（名前選択の一覧）・`roster.isAbsentAt`（欠席表示） | 低（読み取りのみ。変更しない。旧名の除外・欠席の結果が表示に出る） |
| supabase/migrations/20261201100400_rpc_admin.sql の `admin_rename_slot`・20261202100100 の `admin_open_slot_from_round`・`admin_restore_open_slots` | 範囲指定の処理の元になる規則（欠席の `least`・team 容量50・position 0〜49・取り消しの「OPENの枠だけ戻す」） | 低（編集しない。新しい処理が同じ規則を持つ） |

### シグネチャ変更の波及追跡（Grep でメソッド名の全呼び出し元を検索）
- `MatchTableEditService.renameSlot(snapshot, ref, rawName)`: 呼び出し元は `src/presentation/admin/handler-actions.ts` の `renameSlot`（保存）と試験（match-table-edit-service の3ファイル、handler-actions.browser.test.ts、handlers.integration.browser.test.ts）。戻り値 `EditOutcome` の拡張（`undoAvailable` が真になる場合がある）と、範囲の引数の追加が発生する場合は、これらすべてに影響する（影響の可能性: 高）。既存シグネチャを維持し、範囲指定は別メソッドで追加する案（OCP）が差分設計の選択肢（approach.md で扱う）
- `EditOutcome`・`EditWarning`: `handler-actions.ts`（`EDIT_WARNING_TEXT` の `Record<EditWarning,string>` は型検査で漏れを検出）。警告種別を足すと影響する（高）
- `AdminCommandGateway`（インターフェース）: 実装は `SupabaseAdminCommandGateway` のみ（ダミー禁止のためテスト用の別実装は無い）。メソッド追加は実装クラスの追加実装を伴う（高）
- `DialogProps`・`DialogContext`: `switch` の網羅（`renderDialog`・`confirmDialog`）。種別の追加は型検査で検出される（高）
- `GatewayErrorCode`: `KNOWN_CODES`（`Record<GatewayErrorCode,true>`）・`AuthorizedCommandExecutor` の分類・`messageOfOperationError`。コードの追加は3か所に影響（高）

### 設計書への影響（更新が必要な設計資料）
| 設計書 | 影響 |
|---|---|
| user-requirements.md | UR-017（名前変更の範囲と名簿・欠席の扱い）を改訂。UR-035（新しい名前が名簿に加わる）・UR-036（「このラウンド以降」での欠席の扱いを共有）の追記。用語の「欠席者」の定義に名前変更が加わる。新しい要件（範囲選択・重複の拒否・取り消し）は UR-017 の拡張または新規 UR（番号は差分設計で決める） |
| system-requirements.md | 名簿の保存・名簿への追加・除外（3.2 `roster_members`）、エラーハンドリング（6.1）に新しい拒否の追記 |
| gui-design.md | DLG-4・DLG-5 の記述、新ダイアログ DLG-9 の追加（2.14 の一覧・文言）、F15 の遷移、取り消しトースト（名前変更の取り消し）、UR-017 の対応表（5章） |
| usecases/usecase-UC-022.md・usecase-UC-020.md・usecase-list.md・usecase-analysis.md | UC-022 に代替フロー（範囲の選択・重複の拒否・欠席の拒否・名簿の上限・取り消し）を追加。Undoなしの評価の更新 |
| layered-architecture.md・ubiquitous-language.md・program-design-index.md | 新しい値オブジェクト・取り消し操作・用語（範囲指定の名前変更）の追加 |
| object-design-shared-logic-domain.md（.aide/specs 配下） | 新しいドメインの値オブジェクトの追加。`MatchTable.renameSlot` の記述は維持。※ルート直下の同名ファイルは触らない |
| object-design-admin-page-application.md | `MatchTableEditService`（`renameSlot`・新メソッド）・`EditOutcome`・新しい Undo 操作・`AdminCommandGateway` の2操作の追加 |
| object-design-admin-page-infrastructure.md・infra-interface-design.md・function-spec-supabase-schema-and-rpc.md | 新RPC（W14・W15 など）・マイグレーション9・補助関数・失敗コード。`get_snapshot` と既存RPCは変更なしと明記 |
| function-spec-admin-page.md | `renderDialog` の DLG-9、`bindAdminHandlers` の処理（名前変更の範囲選択・取り消し通知）、`messageOfOperationError` の新メッセージ |
| program-structure.md・dev-environment.md | 追加ファイル（マイグレーション9本目・pgTAP 8本目・新しいソース・試験）と件数（migrations 9・pgTAP 8）。dev-environment.md 10.3 の「8本」を9本へ |
| testing/manual-test-plan.md・testing/procedures/MT-024.md | 動作確認の項目の追加（範囲の選択・重複の拒否・取り消し。MT-024 の手順6「押した1枠だけが変わる」は範囲選択の導入で書き換えが必要） |
| doc-index.md・pending-issues.md | 登録・PENDING-001 への保留試験の追記（pgTAP 08・統合試験）。ユーザー実施の動作確認の項目を新しい PENDING に登録する可能性 |

### DB 変更の影響（まとめ）
- 新しいマイグレーションを1本追加（新RPC2本と補助関数。テーブル・列・制約・RLS・Realtime の変更なし）。既存マイグレーション8本は編集しない。旧RPC（`admin_rename_slot` ほか）は残し、`get_snapshot` の応答の形は変えない
- 新RPCは SECURITY DEFINER・`search_path=''`・先頭で `private.check_pin`（PINなしは拒否）・イベント行の FOR UPDATE・1 RPC = 1 トランザクション・書き込み後に `touch_event(…, true)` という既存の規約に従う
- 名簿の末尾への追加は、既存の保存方式（先頭50名を team 1、51人目以降を team 2。position は 0〜49）に合わせ、100名の上限を検査する。名簿からの除外は、除外後に残りの並びを詰めず、取り消しで元の位置へ戻せる情報（旧名の team・position・欠席の記録）を戻り値で返す必要がある（設計の判断）
- 本番への適用はユーザー承認済み（本番の確認は PIN を使わない範囲に限る）。ローカル Supabase が無いため test:db・test:integration は未実行（PENDING-001）

## 分析時点の注意事項
- この分析は軽量版の結果である。差分設計完了後に影響範囲を再精査する
- **読んだ範囲（全行）**: change-requirements.md、user-requirements.md（140行）、system-requirements.md（187行）、dev-environment.md（150行）、program-structure.md（715行）、doc-index.md（124行）、object-design-admin-page-application.md（226行）、usecase-UC-022.md、src/application/admin/match-table-edit-service.ts・ports/admin-command-gateway.ts・undo/restore-open-slots-operation.ts、src/domain/match-table/match-table.ts・open-propagation-plan.ts、src/domain/event/roster.ts・absent-entry.ts・event-snapshot.ts、src/infrastructure/admin/supabase-admin-command-gateway.ts・admin-rpc-payload-serializer.ts・admin-rpc-result-mapper.ts、src/presentation/admin/render-dialog.ts・ui-state.ts・handler-dispatch.ts・handler-support.ts・handler-actions.ts、supabase/migrations/20261202100100_rpc_import_and_open_propagation.sql、20261201100400 の admin_rename_slot の節（455〜509行）、changes/202612021415 の history.md
- **読んでいない範囲（検索の該当行・先頭部分のみ）**: gui-design.md・function-spec-admin-page.md・infra-interface-design.md・function-spec-supabase-schema-and-rpc.md・ubiquitous-language.md・object-design-shared-logic-domain.md・object-design-admin-page-infrastructure.md・MT-024.md・usecase-UC-033.md（いずれも検索した該当行と前後のみ）、changes/202612021415 の change-requirements.md（先頭60行のみ）、supabase/tests/database/01_rls_and_grants.test.sql（先頭80行のみ）、src/presentation/admin/messages.ts・render-admin-app.ts・main.ts・admin-operation-error.ts・authorized-command-executor.ts・undo-registry.ts・viewer-home-query.ts・next-match-finder.ts・snapshot-mapper.ts（名前の検索のみ。内容は読んでいない）、tests/ の各ファイル（検索で件数のみ）。差分設計（フェーズ2）で変更対象を全行読み直す

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612021415-ui-roster-open-propagation/
- コミットハッシュ: 60f6af1（フロント。`MatchTableEditService`・`handler-actions.ts`・`render-dialog.ts`・ゲートウェイの現在の形）、4d55788（DB。新RPC3本とマイグレーション `20261202100100`）
- コミットメッセージ1行目: feat: 白テーマ・全コートの行列表・名簿の自動作成・OPENの伝播を実装／feat: 名簿の自動作成とOPENの伝播のためのDBマイグレーションとスモーク確認スクリプトを追加
- 検証結果: 関連あり。git blame と git log で、欠席の記録（`absent_from_round`）・名簿の自動作成・OPEN の伝播（`OpenPropagationPlan`・新RPC・`RestoreOpenSlotsOperation`）・`ABSENT_PLAYER` の警告が 202612021415 の変更WFで作られたことを確認した。今回の変更はこれらの仕組みを再利用・拡張する。一方、`renameSlot`・DLG-5 の骨格自体は 6a0eae8・450a848（Docs: フッターなし。変更WF導入前の実装WF）にある。両方を踏まえ、起因元は 202612021415 とする

## 完了条件の自己チェック（completeness_check）
| チェック項目 | 結果 |
|---|---|
| アクター視点の影響 | ✅ 関連ユースケース・アクターを記載 |
| プログラム構成視点の影響 | ✅ 関連ファイル・依存関係・シグネチャ変更箇所を記載 |
| 起因元ドキュメントフォルダ | ✅ パス・コミットハッシュ・コミットメッセージ・関連性検証結果を記載 |

completeness_check: PASS

---

# フェーズ2 更新版（差分設計後の再精査。Step6）

> 上の「影響範囲分析」は Phase 1 版（軽量版）で、本節が差分設計（delta-design.md＋分割3件＋delta-*.md 7件。QA APPROVED 済み）を踏まえた**更新版**。矛盾する記述は本節が優先する。

## 6-1. Phase 1 からの変更点（ユーザー確認用に強調）
| # | 区分 | 内容 |
|---|---|---|
| 1 | **Phase 1 未検出（追加）** | pgTAP `04_rpc_admin_event_and_settings.test.sql`（`plan(148)`→152、`admin_*` の件数 `13`→`15`、権限検査の関数13→15）と `06_atomicity_and_idempotency.test.sql`（`plan(64)`→68、ロック順の検査の列挙11→13関数）。Phase 1 は 01 のみ想定。01 は `plan(140)`→`150`（+10） |
| 2 | **Phase 1 未検出（追加）** | `handlers.ts`・`main.ts`・`render-admin-app.ts`・`handler-support.ts`・`handler-forms.ts`・`admin-rpc-payload-serializer.ts` は**変更なしで確定**（Phase 1 は「見込み」「条件付き」）。ただし `handlers.ts` が `handler-actions`・`handler-dispatch` を import するため、そこで再エクスポート（`renameSlot`）を保つ必要がある |
| 3 | **Phase 1 未検出（試験ファイル）** | `tests/presentation/admin/handler-dispatch.browser.test.ts`・`render-admin-app.browser.test.ts`・`handler-forms.browser.test.ts`・`handler-support.browser.test.ts`（ダイアログ種別・DLG 列挙・`DialogContext`）、`tests/presentation/admin/handlers.integration.browser.test.ts`・`render-dialog.browser.test.ts`（「名簿にない名前です」の旧文言を含む）、`tests/application/admin/authorized-command-executor.browser.test.ts`・`tests/infrastructure/admin/admin-rpc-result-mapper.test.ts`・`tests/presentation/admin/messages.test.ts`（失敗コード）、`tests/domain/match-table/match-table.test.ts`（`slotRefsOf`） |
| 4 | 設計で確定 | 新RPC2本（W14・W15）・補助関数1本・マイグレーション `20261204220000_rpc_rename_member.sql`。`RenamePlan`・`MatchTable.slotRefsOf`・`RestoreRenameOperation`・`handler-rename.ts`・DLG-9。`EditOutcome` に4項目、`GatewayErrorCode` に3種、`AdminOperationError.conflict` |
| 5 | 設計で確定（要確認の決定） | **名簿が空のとき新しい名前を追加しない（D-C02）**。取り消しは名前変更の全範囲で登録（D-C01）。`UndoRegistry` は変更しない（1件保持のまま） |
| 6 | 変更しない（確認） | `mockups/admin-edit.html`（旧文言を含むが使い捨て）、`scripts/smoke-prod-rpc.mjs`・`tests/scripts/smoke-prod-rpc.test.ts`（PIN 付き。今回実行しない）、`scripts/run-db-tests.mjs`（`*.test.sql` を自動で拾う）、`scripts/verify-db-concurrency.mjs`（旧RPCのみ使用） |

## 6-2. シグネチャ変更の全件追跡テーブル（src・tests・scripts・supabase・mockups・.github をスクリプトで全文検索）
変更・追加した識別子ごとの参照元。件数は「ファイル内の出現数」。

| 変更 | 参照元 | 影響・要否 |
|---|---|---|
| `MatchTableEditService.renameSlot` の末尾に `scope`・`onUndoSkipped` を追加（既存の呼び出しは無修正で動く） | src: `handler-actions.ts`(2)・`handler-dispatch.ts`(2)・`match-table-edit-service.ts`(3)。tests: `match-table-edit-service.test.ts`(3)・`.browser.test.ts`(11)・`.integration.test.ts`(17)、`handler-actions.browser.test.ts`(7)、`handlers.integration.browser.test.ts`(1)。別メソッドの `MatchTable.renameSlot`: `match-table.ts`(1)・`match-table.test.ts`(13)・`open-propagation-plan.test.ts`(1)（不変）。`restore-open-slots-operation.integration.test.ts`(2)・`supabase-admin-command-gateway.*.test.ts`(2/6) は**ゲートウェイの `renameSlot` を直接呼ぶ**（残す） | 動作が変わる（新RPC・取り消し登録）。`.browser`・`.integration` の期待値を更新 |
| `EditOutcome` に `renamedSlotCount`・`rosterAdded`・`rosterRemoved`・`absenceRecorded` を追加 | src: `match-table-edit-service.ts`(5)。tests: `match-table-edit-service.browser.test.ts`(1)・`.integration.test.ts`(5)（`toEqual({warnings, undoAvailable, openedSlotCount})` の丸ごと比較が複数） | 丸ごと比較の試験を更新（高）。`match-table-import-service.ts` の `undoAvailable` は別の型（無関係） |
| `EditWarning` | src: `match-table-edit-service.ts`(4)・`handler-actions.ts`(2→`handler-rename.ts` へ移動) | 型は不変。`Record<EditWarning,string>` の場所が移る |
| `AdminCommandGateway` に `renameMember`・`restoreRenameMember` を追加 | 実装: `supabase-admin-command-gateway.ts` のみ（`implements`）。型参照: `restore-match-table-operation.ts`・`restore-open-slots-operation.ts`・`restore-round-operation.ts`・`admin-session.ts`・`event-admin-service.ts`・`match-table-edit-service.ts`・`match-table-import-service.ts`・`round-switch-service.ts`・`main.ts`、tests: `support/admin-integration.ts`(3)・`support/admin-unreachable.ts`(3)・`supabase-admin-command-gateway.browser.test.ts`(7)・`.integration.test.ts`(3) | 追加のみ。型参照側は無修正。実装クラスの追加実装＋試験の追加 |
| `GatewayErrorCode` に3種を追加 | src: `admin-command-gateway.ts`(2)・`admin-operation-error.ts`(4)・`authorized-command-executor.ts`(3)・`admin-rpc-result-mapper.ts`(4)・`supabase-admin-command-gateway.ts`(2)。tests: `authorized-command-executor.browser.test.ts`(3)・`admin-rpc-result-mapper.test.ts`(2) | `KNOWN_CODES`・`KIND_OF_CODE`（`Record`）の型検査が漏れを示す。試験を追加 |
| `GatewayFailure.conflict`・`AdminOperationError.conflict` | `admin-rpc-result-mapper.ts`・`authorized-command-executor.ts`・`admin-operation-error.ts`・`messages.ts` | 追加のみ（任意の項目） |
| `DialogProps`（`DLG-9`）・`DialogContext`（`rename-scope`） | src: `render-dialog.ts`(9)・`ui-state.ts`(2+3)・`handler-support.ts`(2+4)・`handler-actions.ts`(24)・`handler-dispatch.ts`(3)。tests: `render-dialog.browser.test.ts`(5)・`handler-actions.browser.test.ts`(8)・`handler-forms.browser.test.ts`(1)・`handler-support.browser.test.ts`(5)・`ui-state.test.ts`(1)・`all-screens-theme.browser.test.ts`(2)・`handler-dispatch.browser.test.ts`・`render-admin-app.browser.test.ts` | `switch` の網羅は型検査で検出。DLG の列挙・件数を検査する試験を更新 |
| `rosterWarningOf` の文言（NOT_IN_ROSTER_TEXT）変更 | src: `handler-actions.ts`。tests: `handler-actions.browser.test.ts`(16 + 旧文言4)・`handlers.integration.browser.test.ts`(旧文言2)・`render-dialog.browser.test.ts`(旧文言2)。mockups: `admin-edit.html`(旧文言1・更新しない) | 旧文言を完全一致で検査する試験を更新 |
| `renameSlot`（handler）の再エクスポート | `handler-dispatch.ts`・`handler-actions.browser.test.ts` の import は不変 | 互換 |
| `UndoableOperation` の新実装（ラベル『名前の変更』） | `undo-registry.ts`（契約不変）、tests: `restore-operations.browser.test.ts`・`undo-registry.test.ts`（不変） | 互換 |
| SQL: `admin_*` 13→15、`private.rewrite_roster` 追加 | pgTAP: `01`・`04`・`06`（更新）、`02`・`03`・`05`・`07`（不変）、新規 `08`。scripts: `run-db-tests.mjs`・`verify-db-concurrency.mjs`・`smoke-prod-rpc.mjs`（不変）。migrations: 既存8本（不変） | pgTAP の計画数・件数の更新（上の 6-1 の 1） |
| CSS `.choice-list` 追加 | `admin.css` のみ。`mockups/style.css` は別（使い捨て・更新しない） | 互換 |

**Phase 1 の依存関係テーブルに無かった呼び出し元（追加）**: `handlers.ts`（再エクスポート経由で `handler-actions` と結合）、`tests/support/admin-unreachable.ts`・`tests/support/admin-integration.ts`（型参照のみ）、`tests/presentation/admin/handler-dispatch.browser.test.ts`・`render-admin-app.browser.test.ts`・`handler-forms.browser.test.ts`・`handler-support.browser.test.ts`、pgTAP `04`・`06`。

## 6-3. テスト対象機能
| 区分 | 機能 | 内容 |
|---|---|---|
| 新規テスト | 範囲指定の名前変更（3範囲）・名簿への自動追加・欠席の記録・名簿からの除外 | REQ-C-001〜003（AC-001〜014） |
| 新規テスト | 拒否（重複・欠席・名簿100名）・何も変えない | REQ-C-004（AC-015〜017）・AC-003 |
| 新規テスト | 名前変更の取り消し（全範囲・戻せない枠・名簿を戻せない場合） | REQ-C-005（AC-018〜021） |
| 新規テスト | DLG-9・DLG-5 の警告文言・通知・メッセージ | REQ-C-002・001（AC-004・005・009・010） |
| 新規テスト | RPC W14・W15（PIN・原子性・冪等・権限・件数） | REQ-C-006（AC-022〜024）。実行は PENDING-001 |
| リグレッション | OPEN の伝播と取り消し・休憩者の割当・ラウンド切替・取込と取込の取り消し・設定・過去イベント閲覧 | AC-025。既存の単体・実ブラウザ試験を全実行（動作確認Stepで1回） |
| リグレッション | 閲覧ページ（名前選択・自分の試合・現在ラウンド・欠席表示） | 名簿・欠席の結果が表示に出る（コードは不変）。`get_snapshot` の形の互換 |
| リグレッション | RLS・PIN・ロック・既存RPC | pgTAP 01〜07（実行は PENDING-001） |

## 6-4. 説明対象アクター
- 運営者: 名前変更の操作に範囲選択（DLG-9）が加わる、取り消しが使える、拒否の理由が出る → 説明が必要（MT-024 の手順書の改訂）。
- 参加者: 操作は変わらない。旧名の人は「欠席」または名簿から消える（UR-003 の表示）→ 運営から参加者へ口頭で伝える運用の注意（コードの変更なし）。
- Supabase（副アクター）: 新しいRPC2本。本番適用はオーケストレータが行う。

## 6-5. 既存要件・システム要件との矛盾確認
- user-requirements.md（140行・全行読了）との矛盾: **なし**。UR-017 の「名前の変更は従来どおり1枠だけ」を改訂する（delta-user-requirements.md）。UR-035・UR-036 の拡張。UR-018・021・022・003・011・012・013 は不変。要確認は D-C02（名簿が空のときは追加しない）のみ。
- system-requirements.md への影響: 3.2（名簿の保存）・6.1（警告の記述）・6.3・7.2 の追記のみ。非機能要件（性能・可用性・セキュリティ）への影響なし。

## 6-6. 読んだ範囲
全行読了: change-requirements.md・approach.md・impact-analysis.md（Phase 1 版）・user-requirements.md・function-spec-supabase-schema-and-rpc.md・各 src 20ファイル・admin のアプリ・インフラ・プレゼンの該当ファイル・SQL（20261201100000〜100400・20261202100000・100100）・pgTAP 01。範囲読み: 設計書は delta-design.md「懸念事項5」に記載。

## 6-7. 完了条件の自己チェック
C1 ✅ シグネチャ変更の全件追跡（6-2）／C2 ✅ 既存要件との矛盾確認（6-5）／C3 ✅ システム要件への影響確認（6-5）／C4 ✅ テスト対象機能の特定（6-3）／C5 ✅ 説明対象アクター（6-4）／C6 ✅ 本ファイルを更新版として出力／C7 ✅ 分割ファイル3件を全行読了。Status: DONE_WITH_CONCERNS（懸念: Phase 1 が 04・06・試験ファイル群を見落としていたこと。D-C02 の確認）
