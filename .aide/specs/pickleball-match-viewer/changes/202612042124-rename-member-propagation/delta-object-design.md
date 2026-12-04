# 差分設計（オブジェクト設計・delta モード）

> 設計系共通スキル object-design（delta モード）の出力。対象: object-design-shared-logic-domain.md（ドメイン。.aide/specs 配下。345行。見出しと検索のみ。R-7）・object-design-admin-page-application.md（226行。MatchTableEditService・UndoRegistry・変更WF同期の節を全行読み）・object-design-admin-page-infrastructure.md（157行。ゲートウェイ・シリアライザ・マッパーの節を全行読み）。※ルート直下の object-design-shared-logic-domain.md は触らない。詳細: [domain-application](./delta-design-domain-application.md)・[presentation](./delta-design-presentation.md)。SOLID・テスタビリティの確認: 追加は新クラス（`RenamePlan`・`RestoreRenameOperation`）とゲートウェイの2操作の追加で、既存クラスの条件分岐を増やさない（O）。`RenamePlan` は純粋で、スタブ・ダミー不要（外部依存なし）。ゲートウェイの試験は試験用 Supabase の実RPC（実行は PENDING-001）。

| 設計書 | 節 | before | after |
|---|---|---|---|
| object-design-shared-logic-domain.md | `MatchTable` | 問い合わせ: `matchesOf`・`participantsOf`・`restPlayersOf`・`appears`・`slotAt` ほか | `slotRefsOf(name): SlotRef[]` を追加（名前の枠をラウンド・コート・位置の昇順で返す） |
| 同 | 値オブジェクト（新設） | `OpenPropagationPlan` | `RenamePlan`（`RenameScope`・`RenameRejection`・`RenameScopeCounts`）を追加。品質基準: 純粋・不変・テスト観点を domain-application.md A に記載 |
| object-design-admin-page-application.md | `MatchTableEditService` | `renameSlot(snapshot, ref, rawName)`・`EditOutcome{warnings, undoAvailable, openedSlotCount}` | `renameSlot(snapshot, ref, rawName, scope='SLOT', onUndoSkipped?)`・`planRename`・`EditOutcome` に4項目（`renamedSlotCount`・`rosterAdded`・`rosterRemoved`・`absenceRecorded`） |
| 同 | `UndoRegistry` と Undo操作 | 操作3種（`RestoreRoundOperation`・`RestoreOpenSlotsOperation`・`RestoreMatchTableOperation`） | 操作4種（`RestoreRenameOperation`〔ラベル『名前の変更』・5000ms・`RestoreRenameRequest` を保持〕を追加）。「1件のみ保持」の規則は不変（懸念3の確定） |
| 同 | ポート | `AdminCommandGateway` 10操作 | 12操作（`renameMember`・`restoreRenameMember`）・`GatewayErrorCode` 16種（+3）・`GatewayFailure.conflict`。`AdminOperationError.conflict` |
| object-design-admin-page-infrastructure.md | `SupabaseAdminCommandGateway` | 全10メソッド・呼ぶRPC10種（DBの `admin_*` は13） | 全12メソッド・呼ぶRPC12種（DBの `admin_*` は15）。表に `renameMember`・`restoreRenameMember` の行を追加 |
| 同 | `AdminRpcResultMapper` | `KNOWN_CODES` 13 | 16。`toFailure` が `name`・`rounds` を読む |
| 同 | `AdminRpcPayloadSerializer` | 3メソッド | 変更なし |
| object-design-admin-page-presentation（※別名のファイルは存在しない。プレゼンテーションの設計は function-spec-admin-page.md に記載） | — | — | function-spec 側で扱う（delta-design.md「更新が必要な設計資料」） |
