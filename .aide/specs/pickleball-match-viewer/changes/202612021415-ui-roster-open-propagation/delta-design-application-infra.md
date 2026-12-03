# 差分設計: アプリケーション層・インフラ層（ゲートウェイ・取込・編集・Undo・読み取り）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割
> 対象: `src/application/admin/ports/admin-command-gateway.ts`・`match-table-import-service.ts`・`match-table-edit-service.ts`・`event-admin-service.ts`・`undo/`（`restore-open-slots-operation.ts` 新規・`restore-match-table-operation.ts` 変更・`restore-slot-name-operation.ts` 削除）、`src/application/viewer/viewer-home-query.ts`、`src/infrastructure/supabase/snapshot-mapper.ts`、`src/infrastructure/admin/admin-rpc-payload-serializer.ts`・`supabase-admin-command-gateway.ts`。クラス・型の責務は delta-object-design.md の2・3章、契約（RPC の引数・戻り）は delta-infra-interface.md。本書は処理概要・事前/事後条件・エラー・before→after を定める。実装コードは書かない。

## 変更対象1: `AdminCommandGateway`（ポート）と結果型
### before
`replaceRoster(pin, eventId, roster)`・`replaceMatchTable(pin, eventId, table): GatewayResult<ReplaceMatchTableOutcome>`・`openSlot(pin, eventId, ref)` を含む10メソッド。
### after
- 削除: `replaceRoster`・`replaceMatchTable`・`openSlot`。型 `ReplaceMatchTableOutcome` も、`ImportMatchTableOutcome` に置き換える。
- 追加（シグネチャ。いずれも例外を送出せず `GatewayResult` で返す。PINはログ・例外に出さない）:
  - `importMatchTable(pin: string, eventId: EventId, table: MatchTable, roster: Roster | null): Promise<GatewayResult<ImportMatchTableOutcome>>` — `roster` が null なら DB が試合表から名簿を作る。指定があればその名簿・欠席者で復元する。冪等。
  - `openSlotFromRound(pin: string, eventId: EventId, ref: SlotRef): Promise<GatewayResult<OpenFromRoundOutcome>>` — 起点の枠の名前を、そのラウンド以降のすべての同名の枠で OPEN にし、欠席者を記録する。起点がすでに OPEN なら変更なしで成功。
  - `restoreOpenSlots(pin: string, eventId: EventId, name: PlayerName, slots: readonly SlotRef[], previousAbsentFromRound: RoundNumber | null): Promise<GatewayResult<RestoreOpenSlotsOutcome>>`
- 型:
  - `ImportMatchTableOutcome { roundCount: number; currentRoundReset: boolean; rosterCount: number }`
  - `OpenFromRoundOutcome { name: PlayerName | null; slots: readonly SlotRef[]; previousAbsentFromRound: RoundNumber | null }`（`name`・`slots` は変更なしのとき null・空）
  - `RestoreOpenSlotsOutcome { restoredCount: number; skippedCount: number }`
- `GatewayErrorCode` は変更しない。新RPC の失敗は既存の `VALIDATION`・`NOT_FOUND`・`PIN_INVALID`・`LOCKED`・`COMMUNICATION` 等で返す。
### 変更理由・後方互換
AC-003（途中まで反映された状態を見せない）には、DB 側の1回の呼び出しが要る。ポートの変更の影響を受けるのは、実装 `SupabaseAdminCommandGateway`、呼び出し元（`MatchTableImportService`・`MatchTableEditService`・`RestoreMatchTableOperation`・`EventAdminService`）、試験のみ（Grep 済み）。操作数は10のまま（3つを入れ替え）。

## 変更対象2: `SupabaseAdminCommandGateway`・`AdminRpcPayloadSerializer`
### before
`replaceRoster` → `admin_replace_roster`（`p_team1`・`p_team2`）、`replaceMatchTable` → `admin_replace_match_table`、`openSlot` → `admin_open_slot`。`AdminRpcPayloadSerializer.roster(roster)` は `{ team1, team2 }`。
### after
| メソッド | 呼び出すRPC・引数 | 戻りの取り出し |
|---|---|---|
| `importMatchTable` | `admin_import_match_table`（`p_pin`・`p_event_id`・`p_matches`＝`serializer.matches(table)`・`p_roster`＝`roster === null` なら**キーを送らない**〔省略。DB の既定値 NULL が使われる。JSON の null を送らない〕、指定があれば `serializer.roster(roster)`。QA1回目 F-1） | 成功の `round_count`（整数）・`current_round_reset`（真偽）・`roster_count`（整数）→ `ImportMatchTableOutcome`。形式が想定と異なれば、既存の `pickReplaceOutcome` と同じく形式エラー（`GatewayResult` の失敗でなく内部の例外 → `call` が `UNEXPECTED` として返す既存の経路）として扱う |
| `openSlotFromRound` | `admin_open_slot_from_round`（`p_pin`・`p_event_id`・`slotArgs(ref)`） | 成功の `name`（文字列または null）・`slots`（`{round, court, position}` の配列）・`previous_absent_from_round`（整数または null）→ `OpenFromRoundOutcome`（名前は `PlayerName.of`、枠は `SlotRef`） |
| `restoreOpenSlots` | `admin_restore_open_slots`（`p_pin`・`p_event_id`・`p_name`・`p_slots`＝`slots` を `{round, court, position}` の配列に・`p_previous_absent_from_round`） | `restored_count`・`skipped_count` → `RestoreOpenSlotsOutcome` |
| `AdminRpcPayloadSerializer.roster(roster)` | 戻り `RosterPayload { members: string[]; absent: { name: string; from_round: number }[] }` | `members` は `roster.members` の値、`absent` は `roster.absent` の名前と開始ラウンド（`p_roster` 用） |
- 新RPC の VALIDATION の `issues` の `field`（`roster`・`slots`・`previousAbsentFromRound`・`name`・`position`・`matches`）は、運営画面のエラー表示（`messageOfIssue`。delta-design-ui-roster-open.md 変更対象2）が扱う。`ROSTER_TOO_LARGE` 相当（`field: roster`・`TOO_LONG`）は取込前の画面エラーと同じ文言で表示する（C-5）。
- 追加の純粋関数: ゲートウェイ内の `slotRefPayload(ref)`（`{round, court, position}` への変換）と、戻りの `slots` から `SlotRef` を作る変換（`CourtId.of`・`SlotPosition`・`RoundNumber.of`）。変換不能な値は形式エラー。
- 変更なし: 通信・HTTP レベルの失敗の分類（`transportFailure`・`CODE_OF_KIND`）、タイムアウト（書き込み15秒）、リトライしない方針（再送は利用者の再操作＋冪等RPC）。
### 変更理由
delta-infra-interface.md 2.3 の契約に1対1で対応する。`admin_replace_roster` 等の旧RPCは DB に残るが、新しいフロントは呼ばない。DB の `admin_*` の RPC は **13種**（旧3種を含む。ゲートウェイが呼ぶのは10種）。設計書（object-design-admin-page-infrastructure.md の「メソッドとRPCの対応」表）の before→after と、新3メソッドの RPC 引数名（`p_roster`・`p_name`・`p_slots`・`p_previous_absent_from_round` ほか）は delta-object-design.md 2.1.1 に示した。

## 変更対象3: `SnapshotMapper`（`toRoster`）
### before
`roster.team1`・`roster.team2`（文字列配列）を読み、`Roster.of(team1, team2)`。
### after
`roster` オブジェクトを読み、次の順で `Roster` を作る。
1. `members`（文字列配列）が存在する → `members` を `PlayerName.of` で名前にし、`absent`（`{name, from_round}` の配列。無ければ空）を `AbsentEntry.of(PlayerName.of(name), RoundNumber.of(from_round))` にして `Roster.of(members, absent)`。
2. `members` が存在しない（旧形）→ `Roster.fromStoredTeams(team1, team2)`（欠席者なし）。
- エラー: `members`・`absent` の型が不正、`absent` の名前が `members` に無い（`Roster.of` が `DomainValidationError`）、`from_round` が 1〜30 の整数でない → 既存と同じく `DataAccessError(Unexpected)`（汎用文言。内部の項目名は利用者に見せない）。
- `api_version` の確認は変更しない（1 のまま）。
### 変更理由
新しい名簿の形を読み、旧形のまま動いている DB・試験用データも読めるようにする（互換）。

## 変更対象4: `MatchTableImportService`
### before
`analyze(file, snapshot)`: `validator.validate(event.id, parsed.rows, event.settings, event.roster)`。`commit(preview, confirmedOverwrite)`: 上書き前の試合表を `loadPreviousTable`（`findByEventId`）で取得 → `gateway.replaceMatchTable(pin, eventId, table)` → 上書きなら `RestoreMatchTableOperation(executor, gateway, eventId, previous)` を登録（10秒）。
### after
- `ImportPreview` は変更しない（名簿を持たせない。表示先が無く、Undo にも使わないため。QA1回目 D-3）。`ImportCommitResult` に `rosterCount: number` を追加する。`ImportMode`・`existing`・`canCommit`・`fileName`・`report` は変更なし。
- `analyze`: `validator.validate(event.id, parsed.rows, event.settings)`（名簿を渡さない）。取込前に、`report.summary.rosterCount` が「出場者◯名」の表示になる。`ROSTER_TOO_LARGE` があれば `canCommit=false`（既存の `report.canImport()` の判定）。
- `commit`:
  1. 既存の拒否規則（`canCommit` でない・上書き確認なしの上書き）はそのまま。
  2. **commit の直前に `eventRepository.loadById(table.eventId)` で snapshot を再取得する**（`loadPreviousTable` の取得元をこれに置き換える）。失敗は既存どおり `fromDataAccessError` で `AdminOperationError`。snapshot が null（イベントが無い）なら `Conflict`（コード NOT_FOUND）。
  3. 再取得した `snapshot.matchTable` を「上書き前の試合表（`previous`）」、`snapshot.event.roster` を「上書き前の名簿・欠席者（`previousRoster`。`commit` の局所変数）」として保持する（同じ snapshot から取るため、2つは同じ時点の値）。「プレビュー後に他の運営者が取り込んでいた（`mode==='New'` なのに `previous` がある）かつ上書きの確認なし」→ `Conflict` の規則は、`previous` に対して変えずに適用する。
  4. `gateway.importMatchTable(pin, table.eventId, table, null)`（名簿は DB が試合表から作る）。
  5. 上書き前の試合表があれば `RestoreMatchTableOperation(executor, gateway, eventId, previous, previousRoster)` を登録（10秒）。初回取込（`previous` が無い）には取り消しを付けない（既存方針）。
- コンストラクタ: `matchTableRepository: MatchTableRepository` を `eventRepository: EventRepository`（`loadById` を使う）に置き換える。他の引数・順序は変えない。呼び出し元（Grep 済み）: `src/presentation/admin/main.ts:86`、`tests/application/admin/match-table-import-service.browser.test.ts:40`・`match-table-import-service.integration.test.ts:57`、`tests/presentation/admin/handlers.integration.browser.test.ts:66`、`tests/support/admin-handler-kit.ts:51`。
- 変更なし: 上書き確認（`confirmedOverwrite`）なしの上書き拒否、プレビュー後に他の運営者が取り込んでいた場合の `Conflict`。
### 変更理由・留意点
AC-001（取込で名簿を自動作成）、未決事項(a)（取込の Undo は名簿・欠席者も戻す）。**Undo で戻す名簿は commit 直前の最新を使う（判断済み C-1）**。プレビュー時点の名簿を使うと、プレビュー後に他の端末の OPEN 化（欠席者の記録）や取込が入ったとき、古い名簿へ戻してしまう。旧記述の「取込以外に名簿を変える運営操作は無くなる」という前提は、OPEN 化が欠席者の記録を変えるため成り立たないので撤回する。`MatchTableRepository`（試合表のみ）の契約は広げず、既存のポート `EventRepository.loadById`（同一時点で整合した読み取り）を使う。複数端末での同時取込は後勝ち（approach.md R2）。

## 変更対象5: `MatchTableEditService`
| メソッド | before | after |
|---|---|---|
| `openSlot(snapshot, ref)` → `openSlot(snapshot, ref, onUndoSkipped?: (skippedCount: number) => void)` | `table.slotAt(ref).name()` が null（すでに OPEN）なら何もしない（`NO_CHANGE`）。名前があれば `gateway.openSlot` → `RestoreSlotNameOperation(executor, gateway, eventId, ref, original)` を登録（5秒）→ `{warnings: [], undoAvailable: true}` | `OpenPropagationPlan.of(table, ref)`（`SlotNotFoundError` は `guard` で `Conflict`）。`plan.isNoChange()` なら何もしない（`NO_CHANGE`）。そうでなければ `gateway.openSlotFromRound(pin, eventId, ref)` → 成功時の `OpenFromRoundOutcome` が `name` を持つ（変更あり）とき、`RestoreOpenSlotsOperation(executor, gateway, eventId, outcome.name, outcome.slots, outcome.previousAbsentFromRound, onUndoSkipped)` を登録（5秒）→ `{warnings: [], undoAvailable: true, openedSlotCount: outcome.slots.length}`。`outcome.name` が null（他の端末が先に OPEN にしていた）なら `NO_CHANGE` |
| `findRenameWarnings(renamed, roster, ref, name)`（純粋関数） | `NOT_IN_ROSTER`（名簿が空でなく、名簿に無い名前）・`DUPLICATE_IN_ROUND` | 追加: `ABSENT_PLAYER`（`roster.isAbsentAt(name, ref.round)` が真）。`EditWarning` に `'ABSENT_PLAYER'` を追加。警告の順序は `NOT_IN_ROSTER`・`ABSENT_PLAYER`・`DUPLICATE_IN_ROUND` |
| `renameSlot(snapshot, ref, rawName)` | 1枠だけを変更（`gateway.renameSlot`）。警告つきで保存成功 | 変更なし（1枠だけ。伝播しない。AC-008）。警告の種類が増えるのみ |
| `assignRestPlayer(snapshot, ref, name)` | `table.assignRestPlayer(ref, name, roster)` で検証 → `gateway.assignRestPlayer` | 変更なし（欠席者は `NotRestPlayerError` → `Conflict`。DB も二重に拒否する） |
| `restPlayersOf(snapshot, round)` | `snapshot.restPlayersOf(round)` | 変更なし（欠席者を除いた結果を返す） |
- `EditOutcome`: `{ warnings; undoAvailable; openedSlotCount: number }`（`NO_CHANGE`・名前変更・割当では `openedSlotCount: 0`）。
- ログ: `logger.info('枠をOPENにしました（N件）')`（名前・PINは含めない）。

## 変更対象6: `EventAdminService`
- 削除: `saveRoster(snapshot, draft)`・`RosterDraft`・`SaveRosterOutcome`、`Roster`・`PlayerName` の不要になった import。
- 変更なし: `createEvent`・`setCurrentEvent`・`saveSettings`（イベント名・チーム名・設定のみ）・`previewSchedule`・`listEvents`・`loadForReview`。
- 変更理由: AC-005（運営の名簿入力欄の廃止）。名簿は取込で作られ、別の保存操作が無くなる。

## 変更対象7: Undo 操作
| 操作 | before | after |
|---|---|---|
| `RestoreOpenSlotsOperation`（新規） | — | `implements UndoableOperation`。`label = '枠のOPEN化'`・`ttlMs = 5000`（`RestoreSlotNameOperation` と同じ期限）。コンストラクタ `(executor, gateway, eventId, name, slots, previousAbsentFromRound)`。コンストラクタの末尾に `onSkipped?: (skippedCount: number) => void` を受け取る。`undo(): Promise<void>`（型は変えない）: `executor.run((pin) => gateway.restoreOpenSlots(pin, eventId, name, slots, previousAbsentFromRound))`。**RPC が成功したときは `skippedCount > 0` でも例外にしない**（判断済み C-2。戻せた枠と欠席者の記録は戻っている）。`skippedCount > 0` なら `onSkipped(skippedCount)` を1回呼び、INFO ログに件数だけを出す。`UndoRegistry.undoLast` は成功（`'Undone'`）として操作を破棄する（再試行させない）。`onSkipped` は通知欄を直接呼ばず、画面側（`handler-actions.ts`）が `AdminUiState.undoSkipped` を立てるだけの関数を渡す。`undoLast` が「元に戻しました」と合わせて1件の通知「元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした」（`kind: 'info'`）を出す（通知欄は1件だけで上書きされるため。delta-design-ui-roster-open.md 変更対象3。QA1回目 D-1）。RPC 自体の失敗（PIN無効・通信失敗など）は既存どおり `AuthorizedCommandExecutor` が `AdminOperationError` にし、`UndoRegistry` は操作を保持して例外を伝える（期限内なら再試行可。既存規則のまま）（delta-object-design.md 2.5） |
| `RestoreSlotNameOperation` | OPEN にした1枠を `gateway.renameSlot` で元の名前へ戻す（5秒） | **削除**（呼び出し元が `RestoreOpenSlotsOperation` に置き換わるため） |
| `RestoreMatchTableOperation` | `undo()`: `gateway.replaceMatchTable(pin, eventId, previous)` | コンストラクタに `previousRoster: Roster` を追加（値は commit 直前に再取得した snapshot の名簿・欠席者。変更対象4）。`undo()`: `gateway.importMatchTable(pin, eventId, previous, previousRoster)`（上書き前の試合表と名簿・欠席者を同時に戻す）。期限10秒は変更なし |
| `RestoreRoundOperation`・`UndoRegistry`・`UndoableOperation` | — | 型・メソッドは変更なし。`UndoRegistry` の挙動の記述: OPEN 化の Undo は RPC が成功すれば（一部が戻せなくても）成功として操作を破棄する（上の `RestoreOpenSlotsOperation` の行） |

## 変更対象8: `ViewerHomeQuery`（viewer-page-application）
| 項目 | before | after |
|---|---|---|
| `AllView` | `HeaderInfo ＋ rounds` | `HeaderInfo ＋ rounds ＋ courtCount: number`（delta-design-all-court-table.md） |
| `PickerView` | `{ teams: PickerTeam[]; rosterEmpty: boolean }` | `{ names: PickerName[]; rosterEmpty: boolean }`。`PickerTeam` を削除。`PickerName`（新規）は `{ name: PlayerName; isSelected: boolean }`（旧 `PickerTeam.names` の要素と同じ形） |
| `buildPicker(snapshot, selected)` | `roster.team1`・`roster.team2` を2つの塊に | `roster.allNames()` を保存順に1つの一覧にする。`rosterEmpty` は `roster.isEmpty()`（変更なし） |
| `buildAll(snapshot)` | `{ ...header, rounds }` | `{ ...header, rounds, courtCount: snapshot.event.settings.courtCount }` |
- 変更理由: AC-002（V-PICK は1つの一覧）・AC-001（列は「イベントのコート数分」）。

## テスト観点（実装WFのテスト設計へ）
- 実サービス経由の統合試験（`*.integration.test.ts`。後日実行）: ゲートウェイの `importMatchTable`（名簿の自動作成が `RosterExtractor` の結果と一致する／`p_roster` 指定の復元／100名超過の拒否）・`openSlotFromRound`（伝播の範囲と戻りが `OpenPropagationPlan` の期待と一致する）・`restoreOpenSlots`（復元と一部の skipped）。
- 単体・実ブラウザ試験（DB 接続なし。今回の実装WFで実行する）: `findRenameWarnings`（`ABSENT_PLAYER`）・`SnapshotMapper`（新旧の `roster` の形）・`AdminRpcPayloadSerializer.roster`・`ViewerHomeQuery`（`buildPicker`・`buildAll.courtCount`）。
- ゲートウェイを要する振る舞い（実サービスの統合試験に置く。後日実行＝PENDING-001）: `MatchTableEditService.openSlot`（起点が OPEN なら呼び出しなし／`outcome.name` が null なら `NO_CHANGE`／Undo 登録）・`RestoreOpenSlotsOperation`（`skippedCount > 0` でも例外にならず `onSkipped` が呼ばれる／RPC 失敗は例外）・`MatchTableImportService.commit`（commit 直前に再取得した名簿・欠席者が Undo に渡る。プレビュー後に名簿が変わっても最新が戻る）。ダミー・スタブは使わない方針（layered-architecture.md の試験方針）のため、ゲートウェイを差し替える試験は作らない。
- 今回の実行で検証できない範囲の明記（QA1回目 D-4）: 上の「ゲートウェイを要する振る舞い」は、今回の実装WFでは実行されない（統合試験が後日のため）。補う手段は、①本番の動作確認スクリプト（RPC 側の skipped_count・往復。delta-design-rollout-tests.md 変更対象2）、②公開後の手動試験 MT-024（OPEN 化の Undo で一部が戻せない場合の通知）・MT-025（取込の Undo。取込直前の名簿が戻る）。これは approach.md R1・R2 に加わるリスクとして、delta-design-rollout-tests.md「リスクの扱い」に記載した。

### 設計同期の記録（実装WF Step10・W5/W6 で追記）
- 取り消しで戻せなかった枠の件数の INFO ログ（変更対象7）: `RestoreOpenSlotsOperation` のコンストラクタにロガーが無い（設計のシグネチャのまま）ため、INFO ログ（件数のみ）は `MatchTableEditService.openSlot` が `onSkipped` を包む関数の中で出す（「取り消しで戻せなかった枠があります（N件）」。名前・PIN は含めない）。`RestoreOpenSlotsOperation` 自体は `onSkipped` を1回呼ぶだけ。
- `MatchTableImportService`（変更対象4）: ログ「試合表を取り込みました（Nラウンド・出場者M名・上書きあり/なし）」に出場者数を加えた（件数のみ）。「名簿外の名前の件数」のログは、もともと本サービスに無く（名簿照合を廃止した変更の前から件数ログは `analyze` のエラー・警告件数だけ）、削除するものは無かった。コンストラクタの `eventRepository` は、試験では既存の `UnreachableKit.repository`（接続できないホスト向けの実の `SupabaseEventRepository`）を渡す。
- `SupabaseAdminCommandGateway`（変更対象2）: 戻りを読む関数（`pickImportOutcome`・`pickOpenOutcome`・`pickRestoreOutcome` ほか）はファイル内の非公開関数にした。`p_roster` の「キーを送らない」ことは、実ブラウザ試験で、実の `fetch` を包んで送信本文を控える方法（送信は実際に行い接続できないホストで失敗する。差し替えではなく観測）で確かめた。戻りの形式の読み取り（成功の戻りの解釈）は統合試験（保留。PENDING-001）でだけ確かめられる。
- `AdminRpcPayloadSerializer.roster`（変更対象2）: 型名 `RosterPayload`（`members`・`absent`）に加え、欠席者1名の型 `AbsentPayload { name; from_round }` を公開した（`absent` の要素型）。
