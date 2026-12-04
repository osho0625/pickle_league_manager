# 差分タスクリスト

> 差分設計: [delta-design.md](./delta-design.md)（＋分割3件）。実装はこのリストの Wave 順（依存先が完了したタスクから、最大6タスク同時）。タスク ID は D-XXX。
> 1サブタスク＝1ファイル＝1 public メソッド（SQL は1関数）。既存ファイルの変更は1変更箇所＝1親タスク。

## 依存関係グラフ

```mermaid
graph TD
  D001["D-001 MatchTable.slotRef"]
  D001 --> D002
  D002 --> D003
  D004["D-004 AdminOperationErro"]
  D003 --> D005
  D004 --> D005
  D003 --> D006
  D002 --> D007
  D003 --> D007
  D004 --> D007
  D006 --> D007
  D003 --> D008
  D003 --> D009
  D008 --> D009
  D010["D-010 ui-state.ts の Dial"]
  D011["D-011 render-dialog.ts に"]
  D004 --> D012
  D007 --> D013
  D010 --> D013
  D011 --> D013
  D012 --> D013
  D013 --> D014
  D013 --> D015
  D010 --> D015
  D011 --> D015
  D016["D-016 admin.css（.choice-"]
  D017["D-017 マイグレーション9（private."]
  D017 --> D018
  D017 --> D019
  D017 --> D020
```

実行リンク（左が完了したら右を開始）:

- D-001 → D-002
- D-002 → D-003
- D-003, D-004 → D-005
- D-003 → D-006
- D-002, D-003, D-004, D-006 → D-007
- D-003 → D-008
- D-003, D-008 → D-009
- D-004 → D-012
- D-007, D-010, D-011, D-012 → D-013
- D-013 → D-014
- D-013, D-010, D-011 → D-015
- D-017 → D-018
- D-017 → D-019
- D-017 → D-020

依存先のないタスク（並列スタート）: D-001, D-004, D-010, D-011, D-016, D-017

## Wave 構成（1ウェーブ最大6タスク）

| Wave | タスク |
|---|---|
| 1 | D-001, D-004, D-010, D-011, D-016, D-017 |
| 2 | D-002, D-012, D-018, D-019, D-020 |
| 3 | D-003 |
| 4 | D-005, D-006, D-008 |
| 5 | D-007, D-009 |
| 6 | D-013 |
| 7 | D-014, D-015 |

## 進捗状況（Step10 実装ループ。W1〜W7）

| Wave | タスク | 状態 | 備考 |
|---|---|---|---|
| 1 | D-001 | ✅ 完了 | unit 54件合格 |
| 1 | D-004 | ✅ 完了 | unit 24件合格 |
| 1 | D-010 | ✅ 完了 | unit・browser 合格 |
| 1 | D-011 | ✅ 完了 | browser 合格（render-dialog・all-screens） |
| 1 | D-016 | ✅ 完了 | 非プログラム。実装＋設計準拠レビュー |
| 1 | D-017 | ✅ 作成・レビュー完了（run_test ⏸ 保留） | PENDING-001。構文解析OK・plan 103 |
| 2 | D-002 | ✅ 完了 | unit 39件合格 |
| 2 | D-012 | ✅ 完了 | unit 74件合格 |
| 2 | D-018 | ✅ 作成・レビュー完了（run_test ⏸ 保留） | PENDING-001。plan 150 |
| 2 | D-019 | ✅ 作成・レビュー完了（run_test ⏸ 保留） | PENDING-001。plan 152 |
| 2 | D-020 | ✅ 作成・レビュー完了（run_test ⏸ 保留） | PENDING-001。plan 68 |
| 3 | D-003 | ✅ 完了 | 型のみ（write_test・run_test は skip） |
| 4 | D-005 | ✅ 完了 | browser 39件合格 |
| 4 | D-006 | ✅ 完了 | browser 5件合格（D-009 後に再実行）。integration は作成のみ（PENDING-001） |
| 4 | D-008 | ✅ 完了 | unit 48件合格 |
| 5 | D-007 | ✅ 完了 | browser 47件合格（planRename 9・範囲指定14を含む）。integration は作成・更新のみ（PENDING-001）。DS-8 |
| 5 | D-009 | ✅ 完了 | browser 27件合格。typecheck 79件→0件。integration は作成のみ（PENDING-001） |
| 6 | D-013 | ✅ 完了 | browser 32件合格（handler-rename）。handlers.integration は更新のみ（PENDING-001）。DS-9・DS-10 |
| 7 | D-014 | ✅ 完了 | browser 92件合格（handler-actions） |
| 7 | D-015 | ✅ 完了 | browser 合格（handler-dispatch 23件・render-admin-app 84件） |

> 全20タスク完了（W7 まで）。最終の試験: typecheck 0・lint 0・unit 74ファイル1556件・browser 43ファイル1153件 全件合格・build・check:dist 成功。一覧の状態は、工程チェック表（impl-process-checklist.md）の全工程行が ✅ done・➖ skip・⏸ 保留 になったタスクを完了とした。

## タスク一覧

### タスク D-001: MatchTable.slotRefsOf の追加
- 種別: 既存変更
- 対象ファイル: src/domain/match-table/match-table.ts
- テストファイル: tests/domain/match-table/match-table.test.ts
- 依存先: なし
- 設計参照: delta-design-domain-application.md B
- テスト観点:
  - 名前の枠をラウンド・コート・位置の昇順で返す
  - 同じ名前が複数ラウンド・同じ試合の2枠にある
  - 見つからなければ空配列
  - 既存メソッドの動作は不変

### タスク D-002: RenamePlan（値オブジェクト）
- 種別: 新規追加
- 対象ファイル: src/domain/match-table/rename-plan.ts
- テストファイル: tests/domain/match-table/rename-plan.test.ts
- 依存先: D-001
- 設計参照: delta-design-domain-application.md A
- テスト観点:
  - 3範囲の slots（起点を含む・昇順）
  - N・M の数え方
  - 重複の拒否（同じ試合内・別コート・複数ラウンド）
  - 欠席の拒否（開始ラウンドちょうど・前・後）
  - 名簿 99・100・空・ALL で除外して収まる
  - 起点が OPEN・新しい名前＝旧名
  - 共通ケース表（pgTAP 08 と同じ番号・期待値）

#### サブタスク
- D-002-1: countsOf（コンストラクタ・型 RenameScope/RenameRejection/RenameScopeCounts を含む）
- D-002-2: of
- D-002-3: isNoChange

### タスク D-003: AdminCommandGateway（ポート）の2操作・結果型・失敗コード3種・GatewayFailure.conflict
- 種別: 既存変更
- 対象ファイル: src/application/admin/ports/admin-command-gateway.ts
- テストファイル: なし（型のみ。tsc の型検査と D-005・D-006・D-007・D-008・D-009 の試験で確認）
- 依存先: D-002
- 設計参照: delta-design-domain-application.md C-1・C-2
- テスト観点:
  - 型のみ（実行ロジックなし）。tsc の型検査と、実装側・利用側の試験で確認する

### タスク D-004: AdminOperationError に conflict を追加
- 種別: 既存変更
- 対象ファイル: src/application/admin/admin-operation-error.ts
- テストファイル: tests/application/admin/admin-operation-error.test.ts（無ければ新規）
- 依存先: なし
- 設計参照: delta-design-domain-application.md C-2（付随）
- テスト観点:
  - conflict を指定したときだけ設定される
  - 指定なしの既存の動作は不変

### タスク D-005: AuthorizedCommandExecutor の分類（KIND_OF_CODE）と conflict の受け渡し
- 種別: 既存変更
- 対象ファイル: src/application/admin/authorized-command-executor.ts
- テストファイル: tests/application/admin/authorized-command-executor.browser.test.ts
- 依存先: D-003, D-004
- 設計参照: delta-design-domain-application.md C-2 #2
- テスト観点:
  - 3コードとも Conflict
  - failure.conflict が AdminOperationError.conflict に渡る
  - 既存の分類は不変

### タスク D-006: RestoreRenameOperation（名前変更の取り消し）
- 種別: 新規追加
- 対象ファイル: src/application/admin/undo/restore-rename-operation.ts
- テストファイル: tests/application/admin/undo/restore-rename-operation.browser.test.ts ／ tests/application/admin/undo/restore-rename-operation.integration.test.ts（作成のみ。実行は PENDING-001）
- 依存先: D-003
- 設計参照: delta-design-domain-application.md C-4
- テスト観点:
  - label・ttlMs（5000）
  - executor 経由で gateway.restoreRenameMember を呼ぶ
  - skippedCount>0 または rosterRestored=false のとき onSkipped を1回
  - RPC 失敗は例外のまま（レジストリが保持）

#### サブタスク
- D-006-1: undo（コンストラクタ＋undo）

### タスク D-007: MatchTableEditService（renameSlot の範囲対応・planRename・EditOutcome 拡張）
- 種別: 既存変更
- 対象ファイル: src/application/admin/match-table-edit-service.ts
- テストファイル: tests/application/admin/match-table-edit-service.test.ts ／ tests/application/admin/match-table-edit-service.browser.test.ts ／ tests/application/admin/match-table-edit-service.integration.test.ts（更新のみ。実行は PENDING-001）
- 依存先: D-002, D-003, D-004, D-006
- 設計参照: delta-design-domain-application.md C-3
- テスト観点:
  - unchanged/direct/choose の判定
  - 変更なしは RPC を出さない
  - 拒否は RPC を出さず Conflict（code・conflict）
  - outcome.slots が空なら NO_CHANGE
  - name!==null のときだけ取り消しを登録
  - EditOutcome 4項目
  - 既存 findRenameWarnings 26件は不変

#### サブタスク
- D-007-1: renameSlot（scope・onUndoSkipped 追加、EditOutcome・NO_CHANGE の拡張を含む）
- D-007-2: planRename（新規メソッド）

### タスク D-008: AdminRpcResultMapper（KNOWN_CODES +3・toFailure が name/rounds を読む）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/admin/admin-rpc-result-mapper.ts
- テストファイル: tests/infrastructure/admin/admin-rpc-result-mapper.test.ts
- 依存先: D-003
- 設計参照: delta-design-domain-application.md C-2 #1
- テスト観点:
  - 3コードが既知
  - conflict の name・rounds を読む（形が違えば付けない）
  - 既存の失敗の読み取りは不変

### タスク D-009: SupabaseAdminCommandGateway（renameMember・restoreRenameMember）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/admin/supabase-admin-command-gateway.ts
- テストファイル: tests/infrastructure/admin/supabase-admin-command-gateway.browser.test.ts ／ tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（更新のみ。実行は PENDING-001）
- 依存先: D-003, D-008
- 設計参照: delta-design-domain-application.md D
- テスト観点:
  - RPC 名・引数（p_scope ほか）の対応
  - 戻りの変換（name null・slots・欠席・roster 項目）
  - 形式不正は UNEXPECTED
  - 既存メソッドは不変

#### サブタスク
- D-009-1: renameMember
- D-009-2: restoreRenameMember

### タスク D-010: ui-state.ts の DialogContext に rename-scope を追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/ui-state.ts
- テストファイル: tests/presentation/admin/ui-state.test.ts ／ tests/presentation/admin/handler-support.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-presentation.md E-2
- テスト観点:
  - 型の追加（網羅の型検査）
  - 既存の初期状態は不変

### タスク D-011: render-dialog.ts に DLG-9 を追加
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-dialog.ts
- テストファイル: tests/presentation/admin/render-dialog.browser.test.ts ／ tests/presentation/all-screens-theme.browser.test.ts
- 依存先: なし
- 設計参照: delta-design-presentation.md E-2
- テスト観点:
  - 見出し・本文・選択肢3つ（件数入り）・補足1行・キャンセル（既定フォーカス）
  - data-action=rename-scope と data-scope
  - aria-describedby
  - 名前は textContent（HTML として解釈されない）
  - busy で無効
  - DLG-5 の旧文言テストの更新確認
  - 全画面の白テーマ網羅に DLG-9 を含める

### タスク D-012: messages.ts（Conflict の専用文言 3種）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/messages.ts
- テストファイル: tests/presentation/admin/messages.test.ts
- 依存先: D-004
- 設計参照: delta-design-presentation.md E-4
- テスト観点:
  - R{n} にはすでに{名前}さんがいます（複数は「ほかNラウンド」）
  - 欠席の文言
  - 名簿がいっぱい
  - conflict が無いときは汎用の Conflict 文言
  - 既存の全種別は不変

### タスク D-013: handler-rename.ts（名前変更の保存・範囲選択・通知）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/handler-rename.ts
- テストファイル: tests/presentation/admin/handler-rename.browser.test.ts ／ tests/presentation/admin/handlers.integration.browser.test.ts（更新のみ。実行は PENDING-001）
- 依存先: D-007, D-010, D-011, D-012
- 設計参照: delta-design-presentation.md E-1・E-3・E-5・E-6
- テスト観点:
  - unchanged→閉じるだけ
  - direct→SLOT で保存
  - choose→DLG-9（保存しない・キャンセルで何も変わらない）
  - scope の不正値は無視
  - 拒否時はダイアログを閉じて通知
  - 通知文言（範囲・名簿・欠席・警告）
  - 二重確定の無視
  - 取り消しの undoSkipped

#### サブタスク
- D-013-1: saveRename
- D-013-2: chooseRenameScope
- D-013-3: renameNoticeOf

### タスク D-014: handler-actions.ts（renameSlot の再エクスポート・DLG-5 警告文言・定数の移動）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-actions.ts
- テストファイル: tests/presentation/admin/handler-actions.browser.test.ts
- 依存先: D-013
- 設計参照: delta-design-presentation.md E-1・E-5
- テスト観点:
  - rosterWarningOf の新文言
  - 名簿が空なら警告なし
  - renameSlot が従来の import 経路で使える
  - 他の操作は不変

### タスク D-015: handler-dispatch.ts（DLG-9 の確定・rename-scope の振り分け）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-dispatch.ts
- テストファイル: tests/presentation/admin/handler-dispatch.browser.test.ts ／ tests/presentation/admin/render-admin-app.browser.test.ts
- 依存先: D-013, D-010, D-011
- 設計参照: delta-design-presentation.md E-5
- テスト観点:
  - confirmDialog の DLG-9 は何もしない
  - rename-scope の data-action が chooseRenameScope に届く
  - 未知の action は無視（既存）

### タスク D-016: admin.css（.choice-list の2ルール）
- 種別: GUI実装
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: なし（非プログラム成果物）
- 依存先: なし
- 設計参照: delta-design-presentation.md E-2
- テスト観点:
  - 既存の変数のみ使用
  - 縦並び・幅いっぱい・高さ56px以上

### タスク D-017: マイグレーション9（private.rewrite_roster・admin_rename_member・admin_restore_rename_member）
- 種別: 新規追加
- 対象ファイル: supabase/migrations/20261204220000_rpc_rename_member.sql
- テストファイル: supabase/tests/database/08_rpc_rename_member.test.sql（作成のみ。実行は PENDING-001）
- 依存先: なし
- 設計参照: delta-design-db-rpc.md 1〜3
- テスト観点:
  - 観点1〜13（delta-design-db-rpc.md 3）
  - 共通ケース表（rename-plan.test.ts と同じ番号）
  - for update を check_pin の後に1か所（06 の検査）

#### サブタスク
- D-017-1: private.rewrite_roster
- D-017-2: public.admin_rename_member（権限の付与を含む）
- D-017-3: public.admin_restore_rename_member（権限の付与を含む）

### タスク D-018: pgTAP 01 の更新（plan 140→150）
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/01_rls_and_grants.test.sql
- テストファイル: （自身がテストファイル。実行は PENDING-001）
- 依存先: D-017
- 設計参照: delta-design-db-rpc.md 3
- テスト観点:
  - 新RPC2本の権限・PUBLIC 非付与・private.rewrite_roster の権限と拒否
  - plan(150) と実数の一致

### タスク D-019: pgTAP 04 の更新（plan 148→152・admin_* 13→15）
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/04_rpc_admin_event_and_settings.test.sql
- テストファイル: （自身がテストファイル。実行は PENDING-001）
- 依存先: D-017
- 設計参照: delta-design-db-rpc.md 3
- テスト観点:
  - 権限検査に2関数を追加
  - 件数 15::bigint と説明文
  - plan(152) と実数の一致

### タスク D-020: pgTAP 06 の更新（plan 64→68・ロック順の列挙に2関数）
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/06_atomicity_and_idempotency.test.sql
- テストファイル: （自身がテストファイル。実行は PENDING-001）
- 依存先: D-017
- 設計参照: delta-design-db-rpc.md 3
- テスト観点:
  - 2つの検査（for update・check_pin の順）に2関数を追加
  - plan(68) と実数の一致

## 網羅性チェック結果
- チェック回数: 2回（1回目: delta-design.md の変更項目を一覧化して照合し、pgTAP 04・06 を追加。2回目: 漏れなし）
- 設計書の総変更項目数: 20件（DB: マイグレーション9〔3関数〕＋pgTAP 01・04・06・08。ドメイン: MatchTable.slotRefsOf・RenamePlan。アプリ: ポート・AdminOperationError・Executor・RestoreRenameOperation・MatchTableEditService。インフラ: マッパー・ゲートウェイ。プレゼン: ui-state・render-dialog・messages・handler-rename・handler-actions・handler-dispatch・admin.css）
- タスクリストの総タスク数: 20件（サブタスク 14件）
- 最終結果: 漏れなし（serializer・SnapshotMapper・handlers.ts・main.ts・render-admin-app.ts は設計で「変更なし」と確定したためタスクなし）

## タスクサマリー
- 新規追加タスク: 4件
- 既存変更タスク: 14件
- GUI実装タスク: 2件
- 合計: 20件

## 保留する工程（PENDING-001）
ローカル Supabase が無いため、次は**作成とレビューまで**行い、`run_test` は `⏸ 保留` とする: pgTAP（D-017 の 08・D-018〜D-020 の 01・04・06）、統合試験（`*.integration.test.ts`・`handlers.integration.browser.test.ts`。D-006・D-007・D-009・D-013）。単体・実ブラウザ試験は実行して合格させる。保留した範囲は pending-issues.md の PENDING-001 に追記する（Step12・後処理）。

## リリース作業（実装タスクではない。オーケストレータが行う。別枠）
1. 本番 DB のバックアップ → 2. `supabase db push`（新しい1本 `20261204220000` だけが適用される） → 3. PIN を使わない範囲の確認（新RPC2本が PIN なしで拒否される・anon がテーブルを直接書けない・`get_snapshot` の互換） → 4. フロントの公開（DB 先 → フロントの順） → 5. 運営操作の実機確認は公開後にユーザーがスマホで行う（`smoke-prod-rpc.mjs` の PIN 付き確認は今回実行しない）。
