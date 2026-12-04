# 工程チェック表

## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）
- ⏸ 保留 : 実行を保留（本変更WF固有。ユーザー指示により、PENDING-001 の工程の `run_test` に付ける。作成とレビューは行う。実行は後日、ローカル Supabase のある環境で）

> 行キーはサブタスク ID 単位（サブタスクのない親タスクは親タスク ID）。`⏸ 保留` の工程があるタスクでも、`spec_review`・`quality_review` は `implement`・`write_test` の完了後に行う（ユーザー指示「pgTAP と統合試験は作成・レビューまで」）。

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001::implement | D-001 | MatchTable.slotRefsOf の追加 | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | MatchTable に POSITIONS 定数と slotRefsOf(name) を追加（match-table.ts）。既存メソッドの署名は不変 |
| D-001::write_test | D-001 | MatchTable.slotRefsOf の追加 | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | match-table.test.ts に describe「MatchTable.slotRefsOf」6件（全ラウンド・位置の昇順・同じ試合に2枠・無ければ空・renameSlot 後・既存の問い合わせ不変） |
| D-001::run_test | D-001 | MatchTable.slotRefsOf の追加 | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | unit: match-table.test.ts 54件合格（新規6件を含む）。テスト構成は設計の4観点を網羅 |
| D-001::spec_review | D-001 | MatchTable.slotRefsOf の追加 | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: シグネチャ・昇順・空配列が設計 B のとおり。OpenPropagationPlan の位置の定数と同じ順。import 向き（domain 内）適合。差分0件 |
| D-001::quality_review | D-001 | MatchTable.slotRefsOf の追加 | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。命名・JSDoc・1メソッド。WARNING なし。試験は実クラス使用（モックなし） |
| D-002-1::implement | D-002-1 | countsOf（コンストラクタ・型 RenameScope/RenameRejection/RenameScopeCounts を含む） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | rename-plan.ts に countsOf（型 RenameScope・RenameRejection・RenameScopeCounts を含む） を実装（同一ファイル。3メソッドを続けて実装） |
| D-002-1::write_test | D-002-1 | countsOf（コンストラクタ・型 RenameScope/RenameRejection/RenameScopeCounts を含む） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | rename-plan.test.ts 39件（共通ケース表 C1〜C18＋変更なし C17×3＋拒否の優先順位＋countsOf 8件）。pgTAP 08 と同じ番号・期待値 |
| D-002-1::run_test | D-002-1 | countsOf（コンストラクタ・型 RenameScope/RenameRejection/RenameScopeCounts を含む） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | unit: rename-plan.test.ts 39件合格。観点（3範囲・N/M・重複・欠席・名簿99/100/空・OPEN・同名）を網羅 |
| D-002-1::spec_review | D-002-1 | countsOf（コンストラクタ・型 RenameScope/RenameRejection/RenameScopeCounts を含む） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（design-sync DS-1・DS-2 を記録）: 型・メソッド・規則が設計 A と同一。差分は設計の未記載点（変更なしの scope・拒否時の参考値）の確定のみ |
| D-002-1::quality_review | D-002-1 | countsOf（コンストラクタ・型 RenameScope/RenameRejection/RenameScopeCounts を含む） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。private static 4本で of を短く保つ。Roster.MAX_MEMBERS を使い数値の直書きなし |
| D-002-2::implement | D-002-2 | of | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | rename-plan.ts に of（拒否の優先: 重複→欠席→名簿上限。名簿が空なら追加・除外・欠席なし） を実装（同一ファイル。3メソッドを続けて実装） |
| D-002-2::write_test | D-002-2 | of | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | rename-plan.test.ts 39件（共通ケース表 C1〜C18＋変更なし C17×3＋拒否の優先順位＋countsOf 8件）。pgTAP 08 と同じ番号・期待値 |
| D-002-2::run_test | D-002-2 | of | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | unit: rename-plan.test.ts 39件合格。観点（3範囲・N/M・重複・欠席・名簿99/100/空・OPEN・同名）を網羅 |
| D-002-2::spec_review | D-002-2 | of | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（design-sync DS-1・DS-2 を記録）: 型・メソッド・規則が設計 A と同一。差分は設計の未記載点（変更なしの scope・拒否時の参考値）の確定のみ |
| D-002-2::quality_review | D-002-2 | of | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。private static 4本で of を短く保つ。Roster.MAX_MEMBERS を使い数値の直書きなし |
| D-002-3::implement | D-002-3 | isNoChange | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | rename-plan.ts に isNoChange を実装（同一ファイル。3メソッドを続けて実装） |
| D-002-3::write_test | D-002-3 | isNoChange | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | rename-plan.test.ts 39件（共通ケース表 C1〜C18＋変更なし C17×3＋拒否の優先順位＋countsOf 8件）。pgTAP 08 と同じ番号・期待値 |
| D-002-3::run_test | D-002-3 | isNoChange | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | unit: rename-plan.test.ts 39件合格。観点（3範囲・N/M・重複・欠席・名簿99/100/空・OPEN・同名）を網羅 |
| D-002-3::spec_review | D-002-3 | isNoChange | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（design-sync DS-1・DS-2 を記録）: 型・メソッド・規則が設計 A と同一。差分は設計の未記載点（変更なしの scope・拒否時の参考値）の確定のみ |
| D-002-3::quality_review | D-002-3 | isNoChange | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。private static 4本で of を短く保つ。Roster.MAX_MEMBERS を使い数値の直書きなし |
| D-003::implement | D-003 | AdminCommandGateway（ポート）の2操作・結果型・失敗コード3種・GatewayFailure.conflict | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | admin-command-gateway.ts: GatewayErrorCode+3・GatewayFailure.conflict・RenameMemberOutcome・RestoreRenameRequest・RestoreRenameOutcome・renameMember・restoreRenameMember を追加（既存10操作は不変） |
| D-003::write_test | D-003 | AdminCommandGateway（ポート）の2操作・結果型・失敗コード3種・GatewayFailure.conflict | テスト実装 | ➖ skip | — | 型定義のみ（実行ロジックなし）のため対象外。tsc の型検査と利用側・実装側の試験で確認 |
| D-003::run_test | D-003 | AdminCommandGateway（ポート）の2操作・結果型・失敗コード3種・GatewayFailure.conflict | テスト実行 | ➖ skip | — | 型定義のみ（実行ロジックなし）のため対象外。tsc の型検査と利用側・実装側の試験で確認 |
| D-003::spec_review | D-003 | AdminCommandGateway（ポート）の2操作・結果型・失敗コード3種・GatewayFailure.conflict | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 C-1 の型・メソッド・8項目の outcome と一致。RenameScope は domain の rename-plan から import（application→domain の向きに適合） |
| D-003::quality_review | D-003 | AdminCommandGateway（ポート）の2操作・結果型・失敗コード3種・GatewayFailure.conflict | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。JSDoc あり。実装側（SupabaseAdminCommandGateway）は D-009（W5）。それまで tsc は実装不足で失敗（W4時点の既知） |
| D-004::implement | D-004 | AdminOperationError に conflict を追加 | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | AdminOperationErrorDetail・AdminOperationError に conflict を追加（指定があるときだけ設定） |
| D-004::write_test | D-004 | AdminOperationError に conflict を追加 | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | admin-operation-error.test.ts に describe「AdminOperationError.conflict」4件 |
| D-004::run_test | D-004 | AdminOperationError に conflict を追加 | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | unit: admin-operation-error.test.ts 24件合格。指摘F-1: 初回「'conflict' in error」を偽と仮定して失敗（クラスフィールドは undefined で存在する）→ 該当 assertion を削除して合格 |
| D-004::spec_review | D-004 | AdminOperationError に conflict を追加 | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 C-2（付随）のとおり。CONFLICT_CODE_OF_DOMAIN は不変 |
| D-004::quality_review | D-004 | AdminOperationError に conflict を追加 | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。code と同じ書き方で一貫 |
| D-005::implement | D-005 | AuthorizedCommandExecutor の分類（KIND_OF_CODE）と conflict の受け渡し | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | KIND_OF_CODE に3コード（Conflict）を追加。toError が failure.conflict を渡す |
| D-005::write_test | D-005 | AuthorizedCommandExecutor の分類（KIND_OF_CODE）と conflict の受け渡し | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | authorized-command-executor.browser.test.ts: 分類の表に3行＋conflict の受け渡し2件 |
| D-005::run_test | D-005 | AuthorizedCommandExecutor の分類（KIND_OF_CODE）と conflict の受け渡し | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: authorized-command-executor.browser.test.ts 39件合格（実の AdminSession・sessionStorage） |
| D-005::spec_review | D-005 | AuthorizedCommandExecutor の分類（KIND_OF_CODE）と conflict の受け渡し | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 C-2 #2 と一致（3コードとも Conflict・conflict を渡す） |
| D-005::quality_review | D-005 | AuthorizedCommandExecutor の分類（KIND_OF_CODE）と conflict の受け渡し | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。Record の型検査で漏れが検出される構造を維持 |
| D-006-1::implement | D-006-1 | undo（コンストラクタ＋undo） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | restore-rename-operation.ts（label「名前の変更」・ttl 5000・undo は executor 経由で restoreRenameMember。skipped>0 または rosterRestored=false で onSkipped を1回） |
| D-006-1::write_test | D-006-1 | undo（コンストラクタ＋undo） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | browser 5件（仕様値・未ログイン・接続不可・レジストリ2件）＋ integration 8件（作成のみ） |
| D-006-1::run_test | D-006-1 | undo（コンストラクタ＋undo） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: restore-rename-operation.browser.test.ts 5件合格（W5 の D-009 完了後に再実行。旧記録: W4 時点では2件が D-009 待ちで不合格）。integration 8件は作成のみ（PENDING-001） |
| D-006-1::spec_review | D-006-1 | undo（コンストラクタ＋undo） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（実装・試験の内容を確認。run_test の合格は W5 後）: 設計 C-4 の label・ttl・コンストラクタ・undo・onSkipped 条件と一致。UndoRegistry は不変 |
| D-006-1::quality_review | D-006-1 | undo（コンストラクタ＋undo） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。RestoreOpenSlotsOperation と同じ構造・JSDoc |
| D-007-1::implement | D-007-1 | renameSlot（scope・onUndoSkipped 追加、EditOutcome・NO_CHANGE の拡張を含む） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | match-table-edit-service.ts: renameSlot(snapshot, ref, rawName, scope='SLOT', onUndoSkipped?)。RenamePlan.of → 変更なしは NO_CHANGE・拒否は AdminOperationError(Conflict, code, conflict)・renameMember・slots 空は NO_CHANGE・name!==null のとき RestoreRenameOperation を登録。EditOutcome に4項目、NO_CHANGE を拡張。INFO ログは件数・範囲のみ |
| D-007-1::write_test | D-007-1 | renameSlot（scope・onUndoSkipped 追加、EditOutcome・NO_CHANGE の拡張を含む） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: 「範囲指定」14件（変更なし×3・重複拒否×2・欠席拒否・名簿上限・ALL で100名に収まる・SLOT の重複は拒否しない・通信失敗×2・OPEN 起点）＋既存 openSlot の期待値を7項目に更新。integration: 既存の toEqual を更新・範囲指定6件を追加（作成のみ）。unit: findRenameWarnings は不変 |
| D-007-1::run_test | D-007-1 | renameSlot（scope・onUndoSkipped 追加、EditOutcome・NO_CHANGE の拡張を含む） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: match-table-edit-service.browser.test.ts 47件合格。unit: match-table-edit-service.test.ts 合格（不変）。integration は PENDING-001 で未実行（保存成功・EditOutcome 4項目・取り消しの登録と実行を確かめる試験は作成済み） |
| D-007-1::spec_review | D-007-1 | renameSlot（scope・onUndoSkipped 追加、EditOutcome・NO_CHANGE の拡張を含む） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 C-3 の①〜⑧の順と一致。拒否は DB と同じコード・conflict（名前・整数のラウンド）。既存の呼び出しは無修正で動く。統合試験の1件（OPEN 化の取り消しの一部スキップ）は、名前変更が取り消しを置き換えるため、他の操作をゲートウェイの直接呼び出しに変更（UndoRegistry 1件保持の既存規則。設計 C-4） |
| D-007-1::quality_review | D-007-1 | renameSlot（scope・onUndoSkipped 追加、EditOutcome・NO_CHANGE の拡張を含む） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0）。WARNING 1: ファイルが297行（200行目安超。設計が同じクラスへの追加を指定。分割は範囲外）。parseName・skipLogger で OPEN 化との重複を排除。import は application→domain・port のみ |
| D-007-2::implement | D-007-2 | planRename（新規メソッド） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | planRename(snapshot, ref, rawName): RenameDecision（unchanged／direct／choose）。起点が OPEN は direct（design-sync DS-8） |
| D-007-2::write_test | D-007-2 | planRename（新規メソッド） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: 「planRename」9件（unchanged×2・choose・N の数え方・direct（1枠だけ）・OPEN 起点・Validation・試合表なし・枠なし） |
| D-007-2::run_test | D-007-2 | planRename（新規メソッド） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: match-table-edit-service.browser.test.ts 47件合格（planRename 9件を含む） |
| D-007-2::spec_review | D-007-2 | planRename（新規メソッド） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（DS-8 を記録）: 型 RenameDecision と判定（M=1 は direct・M≥2 は choose・同名は unchanged）は設計どおり。起点が OPEN のときだけ設計の unchanged でなく direct（入力を黙って捨てない。旧 renameSlot は OPEN の枠への名前の入力を許していた） |
| D-007-2::quality_review | D-007-2 | planRename（新規メソッド） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0）。RPC を出さない純粋な問い合わせ |
| D-008::implement | D-008 | AdminRpcResultMapper（KNOWN_CODES +3・toFailure が name/rounds を読む） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | KNOWN_CODES に3コード追加。readConflict を追加し toFailure が NAME_* のときだけ name・rounds を conflict に付ける（design-sync DS-3） |
| D-008::write_test | D-008 | AdminRpcResultMapper（KNOWN_CODES +3・toFailure が name/rounds を読む） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | admin-rpc-result-mapper.test.ts: ALL_CODES に3件＋conflict の読み取り（正常2・形不正6・ROSTER_FULL・空配列・他コード） |
| D-008::run_test | D-008 | AdminRpcResultMapper（KNOWN_CODES +3・toFailure が name/rounds を読む） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | unit: admin-rpc-result-mapper.test.ts 48件合格 |
| D-008::spec_review | D-008 | AdminRpcResultMapper（KNOWN_CODES +3・toFailure が name/rounds を読む） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 C-2 #1 と一致。形が違えば conflict を付けない |
| D-008::quality_review | D-008 | AdminRpcResultMapper（KNOWN_CODES +3・toFailure が name/rounds を読む） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。type guard で型を絞り、any なし |
| D-009-1::implement | D-009-1 | renameMember | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | supabase-admin-command-gateway.ts: renameMember（admin_rename_member。p_pin・p_event_id・p_round・p_court・p_position・p_name・p_scope）。pickRenameOutcome（name null・new_name・scope・slots・previous_absent_from_round・roster_added・roster_removed_index・absent_recorded）。形式不正は例外→ AdminRpcResultMapper が UNEXPECTED |
| D-009-1::write_test | D-009-1 | renameMember | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: 12メソッドの接続不可（+2）・PIN をログに出さない・送信本文の形（scope 3通り）。integration: renameMember・restoreRenameMember 8件を追加（作成のみ。成功の戻りの変換・conflict の読み取り・ROSTER_FULL） |
| D-009-1::run_test | D-009-1 | renameMember | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: supabase-admin-command-gateway.browser.test.ts 27件合格。成功の戻りの変換は統合試験でだけ確かめられる（PENDING-001。代替実装は作らない）。typecheck の79件のエラーは0件に解消 |
| D-009-1::spec_review | D-009-1 | renameMember | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 D と W14 の戻り（migration の jsonb_build_object）のキー名を照合。pickSlotRefs・pickAbsentRound を再利用。serializer は変更なし |
| D-009-1::quality_review | D-009-1 | renameMember | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0）。WARNING 1: ファイルが304行（既存229行。同じパターンの戻りの読み取り関数の繰り返し）。try は rpc 呼び出しのみ（既存どおり） |
| D-009-2::implement | D-009-2 | restoreRenameMember | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | restoreRenameMember（admin_restore_rename_member。p_old_name・p_new_name・p_slots・p_scope・p_previous_absent_from_round・p_roster_added・p_roster_removed_index）。pickRestoreRenameOutcome（restored_count・skipped_count・roster_restored） |
| D-009-2::write_test | D-009-2 | restoreRenameMember | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: 送信本文の形×2（全項目・null の項目）・接続不可。integration: 戻しの往復・一部スキップ（作成のみ） |
| D-009-2::run_test | D-009-2 | restoreRenameMember | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser 27件合格（D-009-1 と同じファイル）。D-006 の browser 2件も合格になった |
| D-009-2::spec_review | D-009-2 | restoreRenameMember | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: W15 の引数名9つと一致。rosterRemovedIndex は整数または null をそのまま渡す |
| D-009-2::quality_review | D-009-2 | restoreRenameMember | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0） |
| D-010::implement | D-010 | ui-state.ts の DialogContext に rename-scope を追加 | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | DialogContext に { kind: 'rename-scope'; ref; newName } を追加 |
| D-010::write_test | D-010 | ui-state.ts の DialogContext に rename-scope を追加 | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | ui-state.test.ts +1件、handler-support.browser.test.ts +1件（openDialog に rename-scope を渡して保持・closeDialog で消える） |
| D-010::run_test | D-010 | ui-state.ts の DialogContext に rename-scope を追加 | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | unit: ui-state.test.ts 4件合格／browser: handler-support.browser.test.ts 合格（render-dialog・all-screens と合わせた3ファイル133件合格） |
| D-010::spec_review | D-010 | ui-state.ts の DialogContext に rename-scope を追加 | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 E-2 のとおり。初期状態は不変 |
| D-010::quality_review | D-010 | ui-state.ts の DialogContext に rename-scope を追加 | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0 |
| D-011::implement | D-011 | render-dialog.ts に DLG-9 を追加 | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | render-dialog.ts: DialogProps に DLG-9、renameScopeDialog・scopeChoice を追加、ButtonSpec に scope（data-scope） |
| D-011::write_test | D-011 | render-dialog.ts に DLG-9 を追加 | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | render-dialog.browser.test.ts に describe「DLG-9」8件、all-screens-theme.browser.test.ts の DLG-9 を追加 |
| D-011::run_test | D-011 | render-dialog.ts に DLG-9 を追加 | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser 3ファイル133件合格（実 Chrome。タップ領域56px・360px幅・フォーカス・textContent を実測） |
| D-011::spec_review | D-011 | render-dialog.ts に DLG-9 を追加 | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 見出し・本文・選択肢3つ（件数入り）・補足・キャンセル既定フォーカス・aria-describedby・busy・textContent が設計 E-2 のとおり |
| D-011::quality_review | D-011 | render-dialog.ts に DLG-9 を追加 | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。WARNING 1: render-dialog.ts が約255行（200行目安超。設計 E-5 で認識済みの超過。分割は本変更の範囲外） |
| D-012::implement | D-012 | messages.ts（Conflict の専用文言 3種） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | messages.ts: conflictMessageOf・moreRoundsText を追加し Conflict を専用文言に分岐。conflict が無い・空は汎用文言 |
| D-012::write_test | D-012 | messages.ts（Conflict の専用文言 3種） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | messages.test.ts に describe「名前変更の拒否（Conflict）」13件 |
| D-012::run_test | D-012 | messages.ts（Conflict の専用文言 3種） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | unit: messages.test.ts 74件合格 |
| D-012::spec_review | D-012 | messages.ts（Conflict の専用文言 3種） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 E-4 の3文言・（ほかNラウンド）・action reload・汎用戻しが一致 |
| D-012::quality_review | D-012 | messages.ts（Conflict の専用文言 3種） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。内部コードを文言に出さない（試験で確認） |
| D-013-1::implement | D-013-1 | saveRename | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | handler-rename.ts: saveRename（planRename → unchanged は閉じるだけ・direct は SLOT で保存・choose は DLG-9 と rename-scope の文脈）。名前の不正は settleInputDialog |
| D-013-1::write_test | D-013-1 | saveRename | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | handler-rename.browser.test.ts「saveRename」8件。handlers.integration.browser.test.ts を更新（DLG-9 経由の保存・「このラウンド以降」・キャンセル・取り消し。作成のみ） |
| D-013-1::run_test | D-013-1 | saveRename | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: handler-rename.browser.test.ts 32件合格。integration は PENDING-001 で未実行 |
| D-013-1::spec_review | D-013-1 | saveRename | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 E-1（unchanged／direct／choose）・E-2（DLG-9 の props・DialogContext）と一致 |
| D-013-1::quality_review | D-013-1 | saveRename | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0）。共通の保存処理を save にまとめた |
| D-013-2::implement | D-013-2 | chooseRenameScope | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | chooseRenameScope（data-scope を3値で検証・ui.busy と DLG-9.busy で二重確定を無視・拒否は閉じて通知・通信失敗は開いたまま再試行可）。onUndoSkipped は ui.undoSkipped = true |
| D-013-2::write_test | D-013-2 | chooseRenameScope | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | 「chooseRenameScope」12件（不正な scope×3・重複・欠席・名簿上限・通信失敗×3・保存中×2・DLG-9 なし） |
| D-013-2::run_test | D-013-2 | chooseRenameScope | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: handler-rename.browser.test.ts 32件合格 |
| D-013-2::spec_review | D-013-2 | chooseRenameScope | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（DS-10 を記録）: 拒否で閉じる・二重確定の無視・scope の検証は設計どおり。通信失敗のときに開いたままにするのは設計の未記載点の確定（DLG-5 の settleInputDialog と同じ扱い） |
| D-013-2::quality_review | D-013-2 | chooseRenameScope | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0） |
| D-013-3::implement | D-013-3 | renameNoticeOf | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | renameNoticeOf(target: RenameTarget, outcome: EditOutcome): AdminNotice | null（純粋）。範囲の文（switch で3値を明示）・名簿への追加・警告（NOT_IN_ROSTER は出さない）。警告の文言と ABSENT_TEXT を移動（DS-9） |
| D-013-3::write_test | D-013-3 | renameNoticeOf | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | 「renameNoticeOf」12件（FROM_ROUND×2・ALL×2・SLOT×5・件数0×3） |
| D-013-3::run_test | D-013-3 | renameNoticeOf | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: handler-rename.browser.test.ts 32件合格 |
| D-013-3::spec_review | D-013-3 | renameNoticeOf | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 E-3 の文言・kind（ok／info）・「。」での接続と一致 |
| D-013-3::quality_review | D-013-3 | renameNoticeOf | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0）。ファイル189行 |
| D-014::implement | D-014 | handler-actions.ts（renameSlot の再エクスポート・DLG-5 警告文言・定数の移動） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | handler-actions.ts: renameSlot を saveRename の再エクスポートに置換・NOT_IN_ROSTER_TEXT を「名簿にない名前です。保存すると名簿に加わります」に・警告の文言を handler-rename.ts へ移動（386行→363行） |
| D-014::write_test | D-014 | handler-actions.ts（renameSlot の再エクスポート・DLG-5 警告文言・定数の移動） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | handler-actions.browser.test.ts: 旧文言の完全一致4箇所を新文言に、名簿が空なら警告なし・再エクスポート経由で DLG-9 が開くの2件を追加、通信失敗の試験は名前が1枠だけの試合表に変更 |
| D-014::run_test | D-014 | handler-actions.ts（renameSlot の再エクスポート・DLG-5 警告文言・定数の移動） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: handler-actions.browser.test.ts 92件合格 |
| D-014::spec_review | D-014 | handler-actions.ts（renameSlot の再エクスポート・DLG-5 警告文言・定数の移動） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 E-1・E-5 と一致。他の操作は不変。handlers.ts・handler-dispatch.ts の import は変更なし |
| D-014::quality_review | D-014 | handler-actions.ts（renameSlot の再エクスポート・DLG-5 警告文言・定数の移動） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0）。WARNING 1: 363行（既存の超過。減った） |
| D-015::implement | D-015 | handler-dispatch.ts（DLG-9 の確定・rename-scope の振り分け） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | handler-dispatch.ts: confirmDialog に case 'DLG-9'（DLG-4 と共有して何もしない）、rename-scope → chooseRenameScope |
| D-015::write_test | D-015 | handler-dispatch.ts（DLG-9 の確定・rename-scope の振り分け） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | handler-dispatch.browser.test.ts +3件（DLG-9 の確定は何もしない・rename-scope の振り分け・不正な scope）、render-admin-app.browser.test.ts +1件（DLG-9 がモーダルで開きキャンセルにフォーカス） |
| D-015::run_test | D-015 | handler-dispatch.ts（DLG-9 の確定・rename-scope の振り分け） | テスト実行 | ✅ done | 実行者（サブエージェント不可のため代行） | browser: handler-dispatch 23件・render-admin-app 84件合格 |
| D-015::spec_review | D-015 | handler-dispatch.ts（DLG-9 の確定・rename-scope の振り分け） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 E-5 と一致。未知の action は従来どおり無視 |
| D-015::quality_review | D-015 | handler-dispatch.ts（DLG-9 の確定・rename-scope の振り分け） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS（ERROR 0）。switch は型で網羅（DLG-1〜9） |
| D-017-1::implement | D-017-1 | private.rewrite_roster | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | supabase/migrations/20261204220000_rpc_rename_member.sql に private.rewrite_roster（全削除→並びどおり再挿入。team=1+i/50・position=i%50）。libpg-query で構文＋plpgsql 本体を解析OK（3関数） |
| D-017-1::write_test | D-017-1 | private.rewrite_roster | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | supabase/tests/database/08_rpc_rename_member.test.sql（plan 103。共通ケース C1〜C18・取り消し・検証・原子性・rewrite_roster）。libpg-query で構文解析OK・assertion 103件と plan 一致 |
| D-017-1::run_test | D-017-1 | private.rewrite_roster | テスト実行 | ⏸ 保留 | 実行者（サブエージェント不可のため代行） | 保留（PENDING-001）。ローカル Supabase が無いため作成と構文解析まで |
| D-017-1::spec_review | D-017-1 | private.rewrite_roster | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 db-rpc 1.1〜1.3・2 と一致（判定順・for update は check_pin の後に1か所・戻りの項目・冪等・名簿が空は触れない）。DS-6（OPEN 起点の名簿追加は取り消せない）を設計に追記 |
| D-017-1::quality_review | D-017-1 | private.rewrite_roster | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。既存の admin_* と同じ規約（security definer・search_path 空・失敗は戻り値）。WARNING 1: admin_rename_member が約170行（既存 admin_import_match_table と同程度。分割は plpgsql の変数共有で不利なため見送り） |
| D-017-2::implement | D-017-2 | public.admin_rename_member（権限の付与を含む） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | supabase/migrations/20261204220000_rpc_rename_member.sql に public.admin_rename_member（W14。検証・重複・欠席・名簿上限を書き込み前に判定。権限付与）。libpg-query で構文＋plpgsql 本体を解析OK（3関数） |
| D-017-2::write_test | D-017-2 | public.admin_rename_member（権限の付与を含む） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | supabase/tests/database/08_rpc_rename_member.test.sql（plan 103。共通ケース C1〜C18・取り消し・検証・原子性・rewrite_roster）。libpg-query で構文解析OK・assertion 103件と plan 一致 |
| D-017-2::run_test | D-017-2 | public.admin_rename_member（権限の付与を含む） | テスト実行 | ⏸ 保留 | 実行者（サブエージェント不可のため代行） | 保留（PENDING-001）。ローカル Supabase が無いため作成と構文解析まで |
| D-017-2::spec_review | D-017-2 | public.admin_rename_member（権限の付与を含む） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 db-rpc 1.1〜1.3・2 と一致（判定順・for update は check_pin の後に1か所・戻りの項目・冪等・名簿が空は触れない）。DS-6（OPEN 起点の名簿追加は取り消せない）を設計に追記 |
| D-017-2::quality_review | D-017-2 | public.admin_rename_member（権限の付与を含む） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。既存の admin_* と同じ規約（security definer・search_path 空・失敗は戻り値）。WARNING 1: admin_rename_member が約170行（既存 admin_import_match_table と同程度。分割は plpgsql の変数共有で不利なため見送り） |
| D-017-3::implement | D-017-3 | public.admin_restore_rename_member（権限の付与を含む） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | supabase/migrations/20261204220000_rpc_rename_member.sql に public.admin_restore_rename_member（W15。枠の戻し→名簿の戻し→1回だけ再配置。権限付与）。libpg-query で構文＋plpgsql 本体を解析OK（3関数） |
| D-017-3::write_test | D-017-3 | public.admin_restore_rename_member（権限の付与を含む） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | supabase/tests/database/08_rpc_rename_member.test.sql（plan 103。共通ケース C1〜C18・取り消し・検証・原子性・rewrite_roster）。libpg-query で構文解析OK・assertion 103件と plan 一致 |
| D-017-3::run_test | D-017-3 | public.admin_restore_rename_member（権限の付与を含む） | テスト実行 | ⏸ 保留 | 実行者（サブエージェント不可のため代行） | 保留（PENDING-001）。ローカル Supabase が無いため作成と構文解析まで |
| D-017-3::spec_review | D-017-3 | public.admin_restore_rename_member（権限の付与を含む） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 db-rpc 1.1〜1.3・2 と一致（判定順・for update は check_pin の後に1か所・戻りの項目・冪等・名簿が空は触れない）。DS-6（OPEN 起点の名簿追加は取り消せない）を設計に追記 |
| D-017-3::quality_review | D-017-3 | public.admin_restore_rename_member（権限の付与を含む） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。既存の admin_* と同じ規約（security definer・search_path 空・失敗は戻り値）。WARNING 1: admin_rename_member が約170行（既存 admin_import_match_table と同程度。分割は plpgsql の変数共有で不利なため見送り） |
| D-018::implement | D-018 | pgTAP 01 の更新（plan 140→150） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | 01_rls_and_grants.test.sql: plan 140→150（新RPC2本の権限・PUBLIC 非付与・rewrite_roster の権限と 42501）。libpg-query で構文解析OK |
| D-018::write_test | D-018 | pgTAP 01 の更新（plan 140→150） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | 自身がテストファイル。plan の差分（+10／+4／+4）を行の追加数から算出し、構文解析で確認 |
| D-018::run_test | D-018 | pgTAP 01 の更新（plan 140→150） | テスト実行 | ⏸ 保留 | 実行者（サブエージェント不可のため代行） | 保留（PENDING-001）。ローカル Supabase が無いため作成と構文解析まで |
| D-018::spec_review | D-018 | pgTAP 01 の更新（plan 140→150） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 db-rpc 3 の before→after と一致（plan の数・件数の期待値・列挙） |
| D-018::quality_review | D-018 | pgTAP 01 の更新（plan 140→150） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。既存の書き方・コメントを踏襲し、変更WF番号を見出しに追記 |
| D-019::implement | D-019 | pgTAP 04 の更新（plan 148→152・admin_* 13→15） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | 04_rpc_admin_event_and_settings.test.sql: plan 148→152・15関数×2ロール・admin_* 件数 13→15。libpg-query で構文解析OK |
| D-019::write_test | D-019 | pgTAP 04 の更新（plan 148→152・admin_* 13→15） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | 自身がテストファイル。plan の差分（+10／+4／+4）を行の追加数から算出し、構文解析で確認 |
| D-019::run_test | D-019 | pgTAP 04 の更新（plan 148→152・admin_* 13→15） | テスト実行 | ⏸ 保留 | 実行者（サブエージェント不可のため代行） | 保留（PENDING-001）。ローカル Supabase が無いため作成と構文解析まで |
| D-019::spec_review | D-019 | pgTAP 04 の更新（plan 148→152・admin_* 13→15） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 db-rpc 3 の before→after と一致（plan の数・件数の期待値・列挙） |
| D-019::quality_review | D-019 | pgTAP 04 の更新（plan 148→152・admin_* 13→15） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。既存の書き方・コメントを踏襲し、変更WF番号を見出しに追記 |
| D-020::implement | D-020 | pgTAP 06 の更新（plan 64→68・ロック順の列挙に2関数） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | 06_atomicity_and_idempotency.test.sql: plan 64→68・ロック順の2検査の列挙に2関数。libpg-query で構文解析OK |
| D-020::write_test | D-020 | pgTAP 06 の更新（plan 64→68・ロック順の列挙に2関数） | テスト実装 | ✅ done | 実行者（サブエージェント不可のため代行） | 自身がテストファイル。plan の差分（+10／+4／+4）を行の追加数から算出し、構文解析で確認 |
| D-020::run_test | D-020 | pgTAP 06 の更新（plan 64→68・ロック順の列挙に2関数） | テスト実行 | ⏸ 保留 | 実行者（サブエージェント不可のため代行） | 保留（PENDING-001）。ローカル Supabase が無いため作成と構文解析まで |
| D-020::spec_review | D-020 | pgTAP 06 の更新（plan 64→68・ロック順の列挙に2関数） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 設計 db-rpc 3 の before→after と一致（plan の数・件数の期待値・列挙） |
| D-020::quality_review | D-020 | pgTAP 06 の更新（plan 64→68・ロック順の列挙に2関数） | コード品質レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: ERROR 0。既存の書き方・コメントを踏襲し、変更WF番号を見出しに追記 |
| D-002::parent_check | D-002 | RenamePlan | 親タスク完了チェック | ✅ done | 実行者（サブエージェント不可のため代行） | 漏れなし（設計 A の型3つ・countsOf・of・isNoChange・読み取り属性8つ・規則・DS-1/2 を照合。本セッションの再レビュー） |
| D-006::parent_check | D-006 | RestoreRenameOperation | 親タスク完了チェック | ✅ done | 実行者（サブエージェント不可のため代行） | 漏れなし（label・ttlMs・コンストラクタ5引数・undo・onSkipped の条件） |
| D-007::parent_check | D-007 | MatchTableEditService | 親タスク完了チェック | ✅ done | 実行者（サブエージェント不可のため代行） | 漏れなし（renameSlot の5引数・planRename・RenameDecision・EditOutcome 7項目・NO_CHANGE・openSlot・assignRestPlayer の戻りの拡張・INFO ログ。EditWarning は不変） |
| D-009::parent_check | D-009 | SupabaseAdminCommandGateway | 親タスク完了チェック | ✅ done | 実行者（サブエージェント不可のため代行） | 漏れなし（ポート12メソッドをすべて実装。typecheck 0） |
| D-013::parent_check | D-013 | handler-rename.ts | 親タスク完了チェック | ✅ done | 実行者（サブエージェント不可のため代行） | 漏れなし（saveRename・chooseRenameScope・renameNoticeOf、E-6 の undoSkipped） |
| D-017::parent_check | D-017 | マイグレーション9 | 親タスク完了チェック | ✅ done | 実行者（サブエージェント不可のため代行） | 漏れなし（3関数・権限・判定順。本セッションで全行を読み直して照合） |

## 非プログラム成果物タスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-016::implement | D-016 | admin.css（.choice-list の2ルール） | 実装 | ✅ done | 実行者（サブエージェント不可のため代行） | admin.css に .choice-list と .choice-list .btn の2ルール（既存の変数のみ。design-sync DS-4） |
| D-016::write_test | D-016 | admin.css（.choice-list の2ルール） | テスト実装 | ➖ skip | — | 非プログラム成果物（CSS。実行ロジックなし）のため対象外。見た目は D-011 の実ブラウザ試験で確認 |
| D-016::run_test | D-016 | admin.css（.choice-list の2ルール） | テスト実行 | ➖ skip | — | 非プログラム成果物（CSS。実行ロジックなし）のため対象外。見た目は D-011 の実ブラウザ試験で確認 |
| D-016::spec_review | D-016 | admin.css（.choice-list の2ルール） | 設計準拠レビュー | ✅ done | 実行者（サブエージェント不可のため代行） | PASS: 縦並び（grid）・幅いっぱい・高さ56px以上。新しい色・変数なし。実ブラウザで 56px 以上・360px 幅を render-dialog 試験が確認 |
| D-016::quality_review | D-016 | admin.css（.choice-list の2ルール） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（CSS。実行ロジックなし）のため対象外。見た目は D-011 の実ブラウザ試験で確認 |

## 補足
- 統合試験（`*.integration.test.ts`）を持つ D-006・D-007・D-009・D-013 の `run_test` は、**単体・実ブラウザ試験を実行して合格**させる。統合試験は作成・レビューまで行い、実行できなかった範囲を output に明記する（PENDING-001）。
- 親タスク完了チェック（`{親}::parent_check`）は実行時に coding-test-2review が追加生成する（D-002・D-006・D-007・D-009・D-013・D-017）。
