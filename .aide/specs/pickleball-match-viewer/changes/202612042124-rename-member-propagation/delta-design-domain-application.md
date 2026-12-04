# 差分設計: ドメイン・アプリケーション・インフラ（ゲートウェイ）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」「修正対象の差分設計」より分割
> 実装コードは書かない。シグネチャ・処理概要・事前事後条件のみ。レイヤー規則（domain←application←infrastructure/presentation）は変えない。

## A. 新規追加: `RenamePlan`（`src/domain/match-table/rename-plan.ts`）

- **役割**: 起点の枠・新しい名前・範囲から、変更される枠・名簿の追加・除外・欠席の記録・拒否の理由を求める値オブジェクト（`OpenPropagationPlan` と同じ形）。画面の確認（件数）・サービスの事前拒否・試験の期待値に使う。**保存と結果の正は DB の RPC の戻り値**（他の端末が先に変更した場合は DB の判定が正）。外部依存なし（純粋）。
- **型**:
  - `type RenameScope = 'SLOT' | 'FROM_ROUND' | 'ALL'`（この枠だけ／このラウンド以降／すべてのラウンド。ゲートウェイの引数とRPCの `p_scope` と同じ文字列）
  - `type RenameRejection = { kind: 'NAME_ALREADY_IN_ROUND'; name: PlayerName; rounds: readonly RoundNumber[] } | { kind: 'NAME_ABSENT_IN_ROUND'; name: PlayerName; rounds: readonly RoundNumber[] } | { kind: 'ROSTER_FULL' }`
  - `interface RenameScopeCounts { readonly fromRoundCount: number; readonly allCount: number }`（N・M。起点の枠を含む）
- **メソッド**:

| メソッド | シグネチャ | 処理概要 | 例外 |
|---|---|---|---|
| `RenamePlan.countsOf` | `static countsOf(table: MatchTable, origin: SlotRef): RenameScopeCounts \| null` | 起点が OPEN なら null。それ以外は旧名の枠の数を、起点のラウンド以降（N）とすべて（M）で数える | `SlotNotFoundError` |
| `RenamePlan.of` | `static of(table: MatchTable, roster: Roster, origin: SlotRef, newName: PlayerName, scope: RenameScope): RenamePlan` | 下の規則で計画を作る（RPC の規則と同一） | `SlotNotFoundError` |
| `isNoChange` | `(): boolean` | 起点の旧名が新しい名前と同じ（変更なし）なら真 | なし |
| 読み取り属性 | `originalName: PlayerName \| null`、`scope: RenameScope`（有効な範囲。旧名が無い＝起点が OPEN なら `SLOT`）、`slots: readonly SlotRef[]`（ラウンド・コート・位置の昇順。起点を含む）、`rosterAdds: boolean`、`rosterRemovesOriginal: boolean`、`recordsAbsence: boolean`、`absentFromRound: RoundNumber \| null`（`FROM_ROUND` のとき起点のラウンドの目安）、`rejection: RenameRejection \| null` | — | — |

- **規則（RPC と同一。D-C02 を含む）**: `slots` = `SLOT`:起点1枠／`FROM_ROUND`: `MatchTable.slotRefsOf(旧名)` のうち起点のラウンド以降／`ALL`: すべて。**拒否は `FROM_ROUND`・`ALL` のみ**: (1) 新しい名前が、対象のラウンド（`slots` のあるラウンド）の `slots` 以外の枠にいる → `NAME_ALREADY_IN_ROUND`（ラウンド昇順）、(2) (1)が無く、`roster.absentFromRoundOf(新しい名前)` が対象のラウンドのどれか以下 → `NAME_ABSENT_IN_ROUND`、(3) 名簿が空でなく、除外（`ALL` かつ旧名が名簿にある）後の人数＋追加（新しい名前が名簿に無い）が `Roster.MAX_MEMBERS` を超える → `ROSTER_FULL`（`SLOT` でも判定）。名簿が空のときは追加・除外・欠席の記録をしない。
- **不変条件**: `rejection !== null` のとき `slots` は計画の参考値で、保存しない。`isNoChange()` のとき `slots` は空。
- **実装で確定した補足（design-sync DS-1・DS-2。設計実施WF 実装 W2・D-002）**: ①変更なしの計画（`isNoChange()`）の `scope` は、有効な範囲ではなく**呼び出し時に渡された範囲**をそのまま持つ（RPC の変更なしの戻り値 `scope: p_scope` と同じ）。②拒否のときの `rosterAdds`・`rosterRemovesOriginal`・`recordsAbsence`・`absentFromRound` は参考値（RPC は何も書かない）。共通ケース表（C1〜C18）は、拒否のケースでは `slots` と `rejection` だけを突き合わせ、保存できるケースでは名簿・欠席の項目も突き合わせる。③`isNoChange()` は `slots` が空であることで判定する（変更なし以外の計画は必ず起点の1枠を含む）。
- **二重実装の乖離防止（QA指摘 F2 への対応）**: 同じ規則が `RenamePlan`（TS）と RPC（SQL）にあるため、**共通のケース表**（入力: 試合表・名簿・欠席・起点・新しい名前・範囲 → 期待: 変更される枠・名簿の追加/除外・欠席の記録・拒否の種類とラウンド）を1つ決め、`tests/domain/match-table/rename-plan.test.ts`（TS）と `supabase/tests/database/08_rpc_rename_member.test.sql`（SQL）が**同じ番号・同じ期待値**で検証する（ケースの見出しに番号を付けて対応づける）。pgTAP 08 は PENDING-001 で未実行のため、乖離の最終確認は DB 実行時（統合試験・pgTAP）に行う。クライアントの事前拒否は補助で、DB の判定が正。
- **テスト観点**: 3範囲の `slots`／N・M の数え方（起点のラウンドを含む・OPEN・別の名前は数えない）／重複（同じ試合内・別コート・複数ラウンド・先頭ラウンドと件数）／欠席（開始ラウンドちょうど・前・後）／名簿 99・100名・空／`ALL` で除外して100名に収まる／起点が OPEN／新しい名前＝旧名。

## B. 修正対象: `MatchTable`（`src/domain/match-table/match-table.ts`）— 小さな問い合わせの追加

| before | after | 変更理由 |
|---|---|---|
| 名前から枠を引く問い合わせが無い（`appears(name)` のみ） | `slotRefsOf(name: PlayerName): SlotRef[]` を追加（全試合を走査し、名前が一致する枠の `SlotRef` をラウンド・コート・位置の昇順で返す。無ければ空配列） | `RenamePlan` が `OpenPropagationPlan` の位置の定数を重複して持たずに済むようにする。既存メソッドの署名は変えない（後方互換あり） |

## C. 修正対象: アプリケーション層

### C-1. `AdminCommandGateway`（`src/application/admin/ports/admin-command-gateway.ts`）
| before | after |
|---|---|
| `renameSlot`・`openSlotFromRound`・`restoreOpenSlots` ほか10操作 | 既存10操作は**そのまま残す**（`renameSlot` も残す。旧RPC互換）。2操作と型を**追加**する |

追加するもの:
- `renameMember(pin: string, eventId: EventId, ref: SlotRef, name: PlayerName, scope: RenameScope): Promise<GatewayResult<RenameMemberOutcome>>`
- `restoreRenameMember(pin: string, eventId: EventId, request: RestoreRenameRequest): Promise<GatewayResult<RestoreRenameOutcome>>`
- `interface RenameMemberOutcome { name: PlayerName \| null; newName: PlayerName; scope: RenameScope; slots: readonly SlotRef[]; previousAbsentFromRound: RoundNumber \| null; rosterAdded: boolean; rosterRemovedIndex: number \| null; absenceRecorded: boolean }`（変更なし・起点が OPEN だったときは `name === null`）
- `interface RestoreRenameRequest { oldName: PlayerName; newName: PlayerName; slots: readonly SlotRef[]; scope: RenameScope; previousAbsentFromRound: RoundNumber \| null; rosterAdded: boolean; rosterRemovedIndex: number \| null }`
- `interface RestoreRenameOutcome { restoredCount: number; skippedCount: number; rosterRestored: boolean }`
- `GatewayErrorCode` に `'NAME_ALREADY_IN_ROUND' | 'NAME_ABSENT_IN_ROUND' | 'ROSTER_FULL'` を追加。`GatewayFailure` に `conflict?: { readonly name: string; readonly rounds: readonly number[] }`（`NAME_*` のとき）を追加。
- 理由: 要求（REQ-C-001〜005）。既存の契約を壊さずに（OCP）追加する。実装クラスは `SupabaseAdminCommandGateway` のみ（`tests/support/*` は型として参照するだけで実装していない。確認済み）。

### C-2. エラーコードの3か所＋付随（フェーズ1の懸念2の確定）
| # | 場所 | before | after |
|---|---|---|---|
| 1 | `KNOWN_CODES`（`admin-rpc-result-mapper.ts`。`Record<GatewayErrorCode,true>`） | 13コード | 3コードを足す（足さないと型検査で失敗する）。`toFailure` は `name`（文字列）・`rounds`（整数の配列）を読み、ない/形が違えば `conflict` を付けない。**読むのは `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND` のときだけ**（`ROSTER_FULL` ほかの失敗に `name`・`rounds` が付いていても無視する。design-sync DS-3。C-1 の「`NAME_*` のとき」と整合させた確定） |
| 2 | 分類（`authorized-command-executor.ts` の `KIND_OF_CODE`。`Record`） | 13コード | 3コードとも `'Conflict'`。`toError` が `failure.conflict` を `AdminOperationError` の `conflict` へ渡す |
| 3 | 日本語メッセージ（`messages.ts` の `messageOfOperationError`） | `Conflict` は汎用「他の運営者の変更により…」 | `Conflict` のとき `error.code` を見て3コードを専用文言にする（presentation.md E）。`action` は `reload` |
| 付随 | `AdminOperationErrorDetail`・`AdminOperationError`（`admin-operation-error.ts`） | `issues`・`code` ほか | `conflict?: { name: string; rounds: readonly number[] }` を追加（`code` と同様、指定があるときだけ設定） |
| 付随 | `CONFLICT_CODE_OF_DOMAIN`（`admin-operation-error.ts`） | ドメイン例外→コード | **変更しない**（`RenamePlan` の拒否はドメイン例外でなく値のため、サービスが `AdminOperationError('Conflict', {code, conflict})` を直接作る） |

### C-3. `MatchTableEditService`（`src/application/admin/match-table-edit-service.ts`）
| メソッド | before | after | 変更理由・後方互換 |
|---|---|---|---|
| `renameSlot` | `(snapshot, ref, rawName): Promise<EditOutcome>`。1枠だけ。`gateway.renameSlot`。取り消しなし | `(snapshot, ref, rawName, scope: RenameScope = 'SLOT', onUndoSkipped?: (skippedCount: number) => void): Promise<EditOutcome>`。処理: ①`PlayerName.parse`（不正は `Validation`）②`RenamePlan.of`（`guard` で枠なしを `Conflict`）③`isNoChange` なら `NO_CHANGE`（RPCを出さない。AC-010）④`rejection` があれば `AdminOperationError('Conflict', {code, conflict})` を送出（RPCを出さない。AC-015・016・003）⑤`gateway.renameMember` ⑥`outcome.slots` が空なら「他の端末が先に変更した」として `NO_CHANGE` ⑦`outcome.name !== null` なら `RestoreRenameOperation`（5秒）を登録 ⑧警告は従来の `findRenameWarnings(table.renameSlot(ref,name), roster, ref, name)`（呼び出し前の名簿で判定。`NOT_IN_ROSTER` は「名簿に加わった」を意味する）を返す | 引数は**末尾に追加（既定値あり）**で既存の呼び出し・試験は無修正で動く（動作は新RPC経由になり、取り消しが登録される点が変わる）。`EditOutcome` の拡張（下）で結果を返す |
| `planRename`（新規） | — | `(snapshot, ref, rawName): RenameDecision`。`PlayerName.parse` → `RenamePlan.countsOf`。`RenameDecision = { kind: 'unchanged' } \| { kind: 'direct' } \| { kind: 'choose'; originalName: string; newName: string; fromRoundCount: number; allCount: number }`。新しい名前＝旧名（または起点が OPEN）→ `unchanged`／旧名の枠が全体で1つ（M=1）→ `direct`（確認なし。AC-009）／M≥2 → `choose` | 画面が DLG-9 を出すか決める純粋な問い合わせ。RPCを出さない |
| `openSlot`・`assignRestPlayer`・`restPlayersOf` | — | 変更なし | — |

- `EditOutcome`: before `{ warnings; undoAvailable; openedSlotCount }` → after `{ warnings; undoAvailable; openedSlotCount; renamedSlotCount: number; rosterAdded: boolean; rosterRemoved: boolean; absenceRecorded: boolean }`（`renamedSlotCount`＝実際に名前が変わった枠数、`rosterAdded`＝名簿へ追加した、`rosterRemoved`＝旧名を名簿から外した、`absenceRecorded`＝旧名の欠席を記録した。名前変更以外は 0・false。通知の文言を実際の結果に合わせるため）。`NO_CHANGE` 定数と `openSlot`・`assignRestPlayer` の戻りに2項目を足す。`EditWarning` は変更しない（`Record<EditWarning,string>` の漏れ検出は維持）。
- INFO ログ: 変更した枠の件数・範囲・名簿への追加の有無を件数のみで出す（名前・PINを出さない）。
- **実装で確定した補足（design-sync DS-8。W5・D-007）**: `planRename` は、起点が OPEN のとき `unchanged` ではなく `direct` を返す（「この枠だけ」で保存する）。理由: `unchanged` は DLG-5 を閉じるだけで入力を捨てる。起点が OPEN になるのは他の端末が先に OPEN にした競合だけで（OPEN の枠を押すと DLG-6 が開くため）、従来の `renameSlot` も OPEN の枠への名前の入力を保存していた。保存時の扱い（範囲を `SLOT` にする）は RPC・`RenamePlan.of` と同じ。

### C-4. 新規: `RestoreRenameOperation`（`src/application/admin/undo/restore-rename-operation.ts`）
- `UndoableOperation` の実装。`label = '名前の変更'`・`ttlMs = 5000`。コンストラクタ `(executor, gateway, eventId, request: RestoreRenameRequest, onSkipped?)`。`undo()`: `executor.run((pin) => gateway.restoreRenameMember(pin, eventId, request))`。`skippedCount > 0` または `rosterRestored === false` のとき `onSkipped(skippedCount)` を1回呼ぶ（RPC が成功すれば例外にしない。`RestoreOpenSlotsOperation` と同じ）。RPC の失敗は例外のまま（レジストリは保持して期限内の再試行を許す）。
- **UndoRegistry は変更しない（フェーズ1の懸念3の確定）**: 1件のみ保持の既存規則のまま。名前変更の直後に別の取り消し可能な操作（ラウンド切替・OPEN化）を行うと名前変更は取り消せなくなる。逆も同じ。画面に説明は出さない（既存の操作と同じ扱い）。`UndoRegistry` の契約・`UndoableOperation` の契約も不変。

## D. 修正対象: インフラ層（`SupabaseAdminCommandGateway`・マッパー・シリアライザ）
| 対象 | before | after |
|---|---|---|
| `SupabaseAdminCommandGateway` | 10メソッド | `renameMember`（`admin_rename_member`。引数 `p_pin`・`p_event_id`・`p_round`・`p_court`・`p_position`・`p_name`・`p_scope`。戻りを `RenameMemberOutcome` へ変換。`slots` は既存の `pickSlotRefs`、欠席は `pickAbsentRound` を再利用。`name` は文字列または null、`roster_removed_index` は整数または null、`roster_added` は真偽値）、`restoreRenameMember`（`admin_restore_rename_member`。`p_slots` は既存の `slotRefPayload`。戻りを `RestoreRenameOutcome` へ）を追加。形式不正は `UNEXPECTED`（既存の `AdminRpcResultMapper` の方針） |
| `AdminRpcResultMapper` | `KNOWN_CODES` 13・`toFailure` が issues 等のみ | C-2 の #1 |
| `AdminRpcPayloadSerializer` | 変更なし | **変更しない**。引数は数値・文字列・真偽値・枠の配列のみで、枠の整形はゲートウェイ内の既存関数 `slotRefPayload` で足りる（既存の `restoreOpenSlots` と同じ） |
| `SnapshotMapper` ほか読み取り側 | — | **変更しない**（`get_snapshot` の形が不変） |
