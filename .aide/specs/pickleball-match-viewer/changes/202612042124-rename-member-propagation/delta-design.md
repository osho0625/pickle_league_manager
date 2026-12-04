# 差分設計書: 名前変更の範囲選択と名簿・欠席の伝播（変更WF 202612042124-rename-member-propagation）

> 分割構成（メイン＝索引＋全体俯瞰、分割ファイル3件）。入力: change-requirements.md・impact-analysis.md・approach.md、設計系共通スキルの差分（`delta-*.md` 7件）。ステータス: DONE_WITH_CONCERNS（末尾の「懸念事項」）。

## 設計方針
1. **既存を壊さない**: 既存のマイグレーション8本・既存RPC（`admin_rename_slot` ほか）・`get_snapshot` の応答の形・`OpenPropagationPlan`・`RestoreOpenSlotsOperation`・`UndoRegistry` の契約は変更しない。DBは新マイグレーション1本の追加のみ（テーブル・列・制約・RLS・Realtime の変更なし）。
2. **規則は1か所に集める**: 範囲ごとの変更枠・拒否・名簿/欠席の扱いは、ドメインの値オブジェクト `RenamePlan`（画面の件数・事前拒否・試験の期待値）と、DB の RPC（保存と結果の正）が**同じ規則**を持つ（二重防御。`OpenPropagationPlan` と同じ位置づけ）。
3. **全パターンを新しい流れに通す**: 「この枠だけ」・同名が他に無い場合も新RPC `admin_rename_member` で保存する。名簿への自動追加と取り消しを全パターンで揃える（REQ-C-001・005・D-C01）。
4. **失敗は書き込みの前に判定する**（plpgsql は `return` 後も書き込みが残るため）。拒否は何も書かず、ラウンドを示して知らせる。PIN 失敗の記録を消さないため期待される失敗は例外にしない（既存規約）。
5. **ルール**: 既存コードの流儀（`admin_open_slot_from_round`・`OpenPropagationPlan`・`RestoreOpenSlotsOperation`・`handler-actions.ts`）を優先。命名・エラー処理・docstring は既存に合わせる。

## 修正対象の差分設計
詳細は分割ファイルを参照:

- [delta-design-domain-application.md](./delta-design-domain-application.md) — `MatchTable.slotRefsOf` の追加、`AdminCommandGateway` の2操作・結果型・失敗コード3種の追加（`KNOWN_CODES`・分類・メッセージの3か所＋`AdminOperationError.conflict`）、`MatchTableEditService.renameSlot` の範囲対応（引数追加・`EditOutcome` 拡張）と `planRename`、ゲートウェイ実装の追加
- [delta-design-presentation.md](./delta-design-presentation.md) — 名前変更の流れ（DLG-5→DLG-9→保存）、`handler-actions.ts`・`handler-dispatch.ts`・`render-dialog.ts`・`ui-state.ts`・`messages.ts`・`admin.css` の変更、DLG-5 の警告文言、通知・メッセージの文言
- [delta-design-db-rpc.md](./delta-design-db-rpc.md) — 既存の pgTAP（01・04・06）の件数・計画数の更新（before→after）

## 新規追加の設計

- [delta-design-db-rpc.md](./delta-design-db-rpc.md) — マイグレーション9（`private.rewrite_roster`・`admin_rename_member`〔W14〕・`admin_restore_rename_member`〔W15〕）の仕様、名簿の詰め方と取り消しの戻し方、pgTAP 08 の観点、本番適用（リリース作業）
- [delta-design-domain-application.md](./delta-design-domain-application.md) — `RenamePlan`（`RenameScope`・`RenameRejection`）、`RestoreRenameOperation`
- [delta-design-presentation.md](./delta-design-presentation.md) — DLG-9「どこまで変更しますか」、`handler-rename.ts`

## GUI差分
[delta-design-presentation.md](./delta-design-presentation.md) E-1〜E-4 と [delta-gui-design.md](./delta-gui-design.md)。A-EDIT の名前変更に DLG-9 を挟む（同名の枠が他にもあるときだけ）。取り消しトースト（5秒）が名前変更にも出る。DLG-5 の警告文言を改める。通知欄に結果と拒否の理由を出す。既存画面のレイアウトは変えない。

## フェーズ1の懸念の確定（決定一覧）
| # | 懸念 | 決定 | 根拠・詳細 |
|---|---|---|---|
| 1 | 名簿から旧名を外すときの詰め方と、取り消しで元の位置へ戻す方法 | 全削除→並びどおり再挿入（`team=1+i/50`・`position=i%50`）で詰める。除外した名前の通し番号 `i` を RPC の戻り値 `roster_removed_index` に含め、取り消しの引数で `min(i, 現在の人数)` の位置へ戻す（欠席の記録も戻す） | db-rpc.md 1.2・1.3・2 |
| 2 | `GatewayErrorCode` を増やす場合の3か所 | 増やす（`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`）。`KNOWN_CODES`（`Record`）・`KIND_OF_CODE`（`Record`。`Conflict`）・`messageOfOperationError`（`Conflict` を `code` で出し分け）を更新。付随で `GatewayFailure.conflict`・`AdminOperationError.conflict`・マッパーの `toFailure` | domain-application.md C-2 |
| 3 | `UndoRegistry` が1件だけ保持する制約 | **既存どおり**（変更しない）。名前変更の直後に別の取り消し可能な操作を行うと取り消せなくなる（逆も同じ）。既存の操作と同じ扱いで、画面に説明は足さない | domain-application.md C-4 |
| 4 | pgTAP 01 の計画数の更新要否 | 01: `plan(140)`→`plan(150)`（+10）。**04: `plan(148)`→`plan(152)` と `admin_*` の件数 `13`→`15`、06: `plan(64)`→`plan(68)`（Phase 1 が見落とした追加影響）**。07 は不変。08 は新規 | db-rpc.md 3 |
| D-C02 | 名簿が空のとき（旧名簿＝未登録の扱い） | 新しい名前を名簿に**追加しない**（空の名簿に1人だけ入ると他の全員が「名簿にない名前」になり休憩者が壊れるため）。REQ-C-001 の「名簿に加わる」の例外（AI判断。懸念事項に記載） | db-rpc.md 1.2 |

## インターフェース影響サマリ
シグネチャ・型・RPC・エラーコード・CSS クラスの変更のうち、既存の識別子について src・tests・scripts・supabase・mockups を検索（Grep 相当。スクリプトで全ファイル走査）した結果。**変更要件のスコープ外のファイルも含む**。

| 変更 | 呼び出し元・参照元（検索結果） | 後方互換 | Phase 1 未検出 |
|---|---|---|---|
| `MatchTableEditService.renameSlot(snapshot, ref, rawName)` → 末尾に `scope = 'SLOT'`・`onUndoSkipped?` を追加 | src: `handler-actions.ts`（保存）、`handler-dispatch.ts`（import）。tests: `match-table-edit-service.test.ts`(3)・`.browser.test.ts`(11)・`.integration.test.ts`(17)、`handler-actions.browser.test.ts`(7)、`handlers.integration.browser.test.ts`(1)。`restore-open-slots-operation.integration.test.ts`(2)・`supabase-admin-command-gateway.*.test.ts` は**ゲートウェイの `renameSlot`（残す）を直接呼ぶ**ため変更不要。ほか `MatchTable.renameSlot`（別メソッド）の参照は不変 | あり（引数追加・既定値あり）。ただし保存先が新RPCになり取り消しが登録される | `restore-open-slots-operation.integration.test.ts` はゲートウェイを直接呼ぶと確認（変更不要） |
| `EditOutcome` に4項目を追加 | src: `match-table-edit-service.ts`（`NO_CHANGE`・`renameSlot`・`openSlot`・`assignRestPlayer`）、`handler-actions.ts`（`openedSlotCount`）。tests: `match-table-edit-service.browser.test.ts`(1)・`.integration.test.ts`(5) が `openedSlotCount` を検査（`toEqual` に新項目を足す必要） | 読み取り側は互換。オブジェクトを丸ごと比較する試験は更新が必要 | — |
| `EditWarning` | 変更しない。`Record<EditWarning,string>`（`EDIT_WARNING_TEXT`）は `handler-rename.ts` へ移動 | 互換 | — |
| `AdminCommandGateway` に2操作を追加 | 実装は `SupabaseAdminCommandGateway` のみ。型としての参照: src の `undo/*`・`admin-session.ts`・`event-admin-service.ts`・`match-table-import-service.ts`・`round-switch-service.ts`・`main.ts`、tests の `support/admin-integration.ts`・`support/admin-unreachable.ts`・`supabase-admin-command-gateway.*.test.ts` | 互換（追加のみ）。`implements` する別実装は無い（検索 `implements AdminCommandGateway` は gateway 1件） | `tests/support/admin-unreachable.ts`・`admin-integration.ts` を確認（型参照のみで変更不要） |
| `GatewayErrorCode` +3 | `admin-operation-error.ts`・`authorized-command-executor.ts`・`admin-rpc-result-mapper.ts`・`supabase-admin-command-gateway.ts`、tests: `authorized-command-executor.browser.test.ts`(3)・`admin-rpc-result-mapper.test.ts`(2) | `Record` の型検査で漏れを検出 | — |
| `DialogProps`・`DialogContext` に種別を追加 | src: `render-dialog.ts`・`ui-state.ts`・`handler-support.ts`・`handler-actions.ts`(24)・`handler-dispatch.ts`。tests: `render-dialog.browser.test.ts`・`handler-actions.browser.test.ts`・`handler-support.browser.test.ts`・`handler-forms.browser.test.ts`・`ui-state.test.ts`・`all-screens-theme.browser.test.ts`・`handler-dispatch.browser.test.ts`・`render-admin-app.browser.test.ts` | `switch` の網羅は型検査で検出 | `handler-dispatch.browser.test.ts`・`render-admin-app.browser.test.ts`・`handler-forms.browser.test.ts`（ダイアログ種別の列挙・DLG の件数）を確認 |
| `rosterWarningOf` の文言変更（「名簿にない名前です」→「名簿にない名前です。保存すると名簿に加わります」） | src: `handler-actions.ts`。tests: `handler-actions.browser.test.ts`(4件)・`handlers.integration.browser.test.ts`(2件)・`render-dialog.browser.test.ts`(2件)が旧文言を含む。mockups: `admin-edit.html`(1件・更新しない) | 文言の一致で検査していれば更新が必要 | `handlers.integration.browser.test.ts`・`render-dialog.browser.test.ts` を追加で確認 |
| `handler-actions.renameSlot` → 再エクスポート | `handler-dispatch.ts`、`handler-actions.browser.test.ts` の import は不変 | 互換 | — |
| `admin_*` RPC 件数 13→15（DB） | pgTAP: `04`（権限13関数・`13::bigint`・計画数）、`06`（ロック順の列挙11関数・計画数）、`01`（計画数）。scripts: `run-db-tests.mjs`（`*.test.sql` を自動で拾う。変更不要）、`verify-db-concurrency.mjs`（旧RPCのみ使用。変更不要）、`smoke-prod-rpc.mjs`（3本のRPCのみ。変更しない） | pgTAP は更新が必要 | **04・06 は Phase 1 未検出**（Phase 1 は 01 のみ想定） |
| `UndoableOperation` の実装を1つ追加 | `undo-registry.ts`（契約不変）。tests: `restore-operations.browser.test.ts` ほか | 互換 | — |
| CSS `.choice-list`（新規クラス） | `admin.css` のみ。`name-grid`・`two`・`dialog-actions` は変更しない | 互換 | — |
| `handlers.ts`・`main.ts`・`render-admin-app.ts` | 変更不要（確認済み） | — | Phase 1 は「変更なしの見込み」→ **確定: 変更なし** |

## 更新が必要な設計資料
既存設計書は本フェーズでは変更しない（Step12 の doc-sync で `delta-*.md` と本書をマージする）。
| 設計書 | 更新内容 | 差分の出所 |
|---|---|---|
| user-requirements.md | UR-017 改訂、UR-035・036 追記、UR-041・042・043 新設（範囲選択／拒否／取り消し）、用語（欠席者・名簿） | delta-user-requirements.md |
| system-requirements.md | 3.2・6.1・6.3・7.2 | delta-system-requirements.md |
| gui-design.md | 2.9・2.14（DLG-5 改訂・DLG-9 追加）・3.2（F15）・3.3・5章 | delta-gui-design.md |
| usecases/usecase-UC-022.md・usecase-UC-020.md・usecase-list.md・usecase-analysis.md | UC-022 に代替フロー（範囲選択・拒否・名簿上限・取り消し）。「Undoなし」の評価の更新 | 本書・presentation.md |
| ubiquitous-language.md・layered-architecture.md・program-design-index.md | 用語の追加。layered-architecture.md は構成変更なし（用語・一覧のみ） | delta-ddd-modeling.md |
| object-design-shared-logic-domain.md（.aide/specs 配下）・object-design-admin-page-application.md・object-design-admin-page-infrastructure.md | 各節の before→after | delta-object-design.md |
| infra-interface-design.md・function-spec-supabase-schema-and-rpc.md | W14・W15・失敗コード・マイグレーション9・関数一覧 | delta-infra-interface.md |
| function-spec-admin-page.md | `renderDialog`（DLG-9）・`bindAdminHandlers`（範囲選択・取り消し）・`messageOfOperationError`（3コード）。関数一覧に `saveRename`・`chooseRenameScope`・`renameNoticeOf` | presentation.md |
| program-structure.md・dev-environment.md | 追加ファイル・件数（migrations 9・pgTAP 8）・10.3 | delta-program-structure.md |
| testing/manual-test-plan.md・testing/procedures/MT-024.md | 範囲の選択・重複の拒否・取り消し。MT-024 の手順6（押した1枠だけが変わる）の書き換え | Step11・12 |
| doc-index.md・pending-issues.md | 登録。PENDING-001 に pgTAP 04・06・08 と統合試験を追記。ユーザー実施の実機確認を新規 PENDING に | Step12・後処理 |

## 懸念事項（DONE_WITH_CONCERNS の理由）
1. **D-C02（名簿が空のとき追加しない）は REQ-C-001 の例外**。要件文は無条件に「名簿に加わる」。空の名簿＝旧データ（名簿を手で入れていない旧イベント）でのみ起こり、新しい取込では起きない。安全側の判断としてユーザー報告対象。
2. 範囲選択の変更後の取り消し・拒否は、`FROM_ROUND`・`ALL` の拒否が **RPC（DB）の判定が正**で、クライアントの事前拒否は他端末の変更で古くなりうる（その場合は DB が拒否し、同じ文言で知らせる）。
3. `render-dialog.ts` は約260行（200行目安超え。既存215行から悪化）。分割は本変更の範囲外（`frame`・`button`・`cancel` を共有するため）。
4. 取り消しで名簿が100名で旧名を戻せない稀な場合は `roster_restored=false`（枠は戻る）。通知は既存の「一部は戻しませんでした」を共有する。
5. 実装時に確認するもの（本フェーズで全行を読めていない）: layered-architecture.md・ubiquitous-language.md（全行）・program-structure.md（該当節）・system-requirements.md（全行）・gui-design.md の他の章・usecase-UC-022.md・MT-024.md・tests/ の各ファイル。差分設計の範囲外へ影響を広げる指摘が出た場合は design-sync で扱う。

## 完了条件の自己チェック（DONE 報告前）
- ✅ `delta-design.md`（索引）と分割ファイル3件が存在する。✅ 設計方針・新規追加・既存変更・GUI差分・インターフェース影響サマリ・更新が必要な設計資料が記載されている。✅ 既存変更の各項目に before / after / 変更理由がある（分割ファイル内）。✅ シグネチャ変更の呼び出し元を検索して記載した。✅ 既存設計書・src を変更していない。✅ 実装コードは書いていない（シグネチャ・処理概要・規則のみ）。
