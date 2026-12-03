# 差分設計: オブジェクト設計（object-design-*.md）

> 作成: object-design (aide-powers skill) の差分設計プロセス（mode: delta。Step1〜3）を、サブエージェント object-designer を起動できないため本エージェントが実行した。既存の object-design-*.md は変更していない（参照のみ）。ユーザーへの合意確認は、オーケストレータの Step3 に委ねる。
> 影響レイヤー（impact-analysis.md のプログラム構成視点から特定）: ドメイン層（shared-logic）・アプリケーション層（admin-page / viewer-page）・インフラ層（shared-logic / admin-page）・プレゼンテーション層（関数部分。function-spec-*.md に記載。本書では関数名と契約の変更だけを示し、詳細は delta-design の分割ファイルに置く）。
> 参照したコード: src/domain/event/roster.ts・event.ts・event-snapshot.ts、src/domain/match-table/match-table.ts、src/domain/match-table-import/match-table-import-validator.ts・import-issue.ts、src/application/admin/*（edit・import・event-admin サービス、gateway、undo）、src/application/viewer/viewer-home-query.ts、src/infrastructure/supabase/snapshot-mapper.ts、src/infrastructure/admin/*。
> SOLID・テスタビリティの確認: 新しい振る舞い（名簿の抽出・OPEN 伝播の計画・伝播の取り消し）は新規クラスで追加し、既存クラスに条件分岐を足さない（O）。新クラスはすべて外部依存を持たない純粋なドメインロジック、または既存ポート（`AdminCommandGateway`）への依存だけで、スタブ・ダミーなしに単体試験できる（テスタビリティ）。ゲートウェイは1操作1メソッドの粒度を保つ（I）。

## 1. ドメイン層（object-design-shared-logic-domain.md）

### 1.1 Roster（変更）
| 項目 | before | after |
|---|---|---|
| 責務 | 名簿（2チーム分）。名前は名簿全体で一意、1チーム50名まで | 名簿（チームを分けない1つの一覧）と、欠席者の記録。名前は一意、全体で100名まで |
| 保持する値 | `team1: readonly PlayerName[]`・`team2: readonly PlayerName[]` | `members: readonly PlayerName[]`（保存順＝試合表への初出順）・`absent: readonly AbsentEntry[]` |
| 生成 | `Roster.parse(team1Lines, team2Lines): Result<Roster, ValidationIssue[]>`（テキスト行の検証）／`Roster.of(team1, team2)` | `Roster.of(members, absent = []): Roster`（検証済みの値から。`DomainValidationError`: 重複・100名超過・欠席者が members に無い）／`Roster.fromStoredTeams(team1, team2, absent = []): Roster`（旧形の名簿。team1 の後ろに team2 をつなげる。get_snapshot の旧形互換用）。`Roster.parse` は**削除**（名簿の入力欄を廃止するため） |
| 定数 | `MAX_PLAYERS_PER_TEAM = 50`（非公開） | `static readonly MAX_MEMBERS = 100`（公開。`RosterExtractor`・取込検証・DB の上限と同じ値） |
| 公開メソッド | `allNames()`・`contains(name)`・`teamOf(name)`・`isEmpty()`・`size()`・プロパティ `team1`・`team2` | `allNames()`（全員。欠席者を含む。members と同じ並び）・`contains(name)`・`isEmpty()`・`size()`・**新規** `activeAt(round: RoundNumber): PlayerName[]`（そのラウンドで欠席でない人。名簿順）・**新規** `isAbsentAt(name, round): boolean`・**新規** `absentFromRoundOf(name): RoundNumber \| null`・プロパティ `members`・`absent`。`teamOf`・`team1`・`team2` は**削除** |
| 不変条件 | 名前は名簿全体で一意。1チーム50名以内 | 名前は一意。全体100名以内。欠席者の名前は members に含まれ、重複しない。欠席開始ラウンドは 1〜30 |
- 変更理由: REQ-C-004（チームを分けない1つの名簿）・REQ-C-005（欠席者の保持。休憩者・割当候補から除く）。`team1`・`team2` を使っていた呼び出し元は、SnapshotMapper・viewer-home-query・serializer・settings-form の4か所のみ（Grep 済み）で、すべて本変更で書き換える。
- 後方互換: 公開 API の削除を含む（クラス内部の変更）。永続化形式の互換は `get_snapshot` の `roster.team1`・`roster.team2` を残すことで保つ（infra-interface 差分参照）。
- テスト観点: 重複・100名ちょうど/101名・欠席者が members に無い・欠席開始ラウンドの境界（`activeAt` が `fromRound` のラウンドで除外し、その前のラウンドでは含める）・`fromStoredTeams` の並び。

#### 1.1.1 共通の制約値（object-design-shared-logic-domain.md「共通の制約値」表の名簿行）の before→after
| 項目 | before（現行の表の行） | after |
|---|---|---|
| 名簿 | 「1チーム50名まで。名簿全体で名前は重複不可（チームをまたいでも不可）。空の名簿は許可（未登録として扱う）」。理由: 名前での選択・照合が名前の一意性に依存するため | 「**全体で100名まで**（チームの区別なし）。名前は重複不可。空の名簿は許可（未登録として扱う）。欠席者は名簿の一員で、開始ラウンドは 1〜30」。理由: 名前での選択・照合が名前の一意性に依存するため（変更なし）。上限100名は、1つの試合表に登場する出場者の想定（40名程度）の約2.5倍で、保存区画（`team=1` 先頭50名・`team=2` 51人目以降）の合計と一致する |
- `Roster.EMPTY`（静的定数）は残す。`members = []`・`absent = []` を保持する（`Roster.of([], [])` と等価）。空の名簿は「未登録」として扱う（`isEmpty()` が真）。
- 変更理由: 1.1 と同じ（REQ-C-004。チームを持たない名簿）。表の他の行（名前・チーム名・イベント名・ラウンド・コート等）は変更しない。

### 1.2 AbsentEntry（新規。値オブジェクト）
- 責務: 欠席者1人分の記録（名前と、そのラウンド以降は欠席という開始ラウンド）。
- 属性: `name: PlayerName`・`fromRound: RoundNumber`（読み取り専用）。
- メソッド: `static of(name, fromRound): AbsentEntry`／`isAbsentAt(round: RoundNumber): boolean`（`round.value >= fromRound.value`）／`equals(other)`。
- 不変条件: `fromRound` は 1〜30（`RoundNumber` が保証）。
- 配置: src/domain/event/absent-entry.ts（program-structure 差分参照）。ユビキタス言語: 「欠席者」（delta-ddd-modeling.md）。

### 1.3 RosterExtractor（新規。ドメインサービス）
- 責務: 試合表の試合から、出場者の名前の一覧（名簿の元）を作る。状態を持たない。
- メソッド: `extract(matches: readonly Match[]): PlayerName[]` — ラウンド・コート・位置（ペア1の1人目→ペア1の2人目→ペア2の1人目→ペア2の2人目）の順に全枠を走査し、OPEN を除き、名前（`PlayerName.key`＝正規化済みの値の完全一致）が同じものは最初の1回だけを残す。人数の上限は検証しない（上限の判定は呼び出し側が `Roster.MAX_MEMBERS` と比べる）。
- 使い方: ①取込検証（`MatchTableImportValidator`）が上限超過を検出する。②取込プレビューの「出場者◯名」の表示。③保存の正は DB の新RPC であり、結果が同じになることを統合試験で確認する（approach.md R4）。
- 変更理由: REQ-C-004 AC-001・007。分割単位: `MatchTable` に持たせず独立クラスにする理由は、取込検証が `MatchTable` を作る前（エラーのある行を含む段階）の `Match[]` に対しても上限を判定する必要があるため。

### 1.4 OpenPropagationPlan（新規。値オブジェクト）
- 責務: 試合表と起点の枠から、「OPEN になる枠の一覧」を計算する（保存の前に、確認・通知（通知欄）の件数・試験の期待値に使う）。保存の正は DB の新RPC の結果（approach.md「OPEN伝播の規則」6）。
- 生成: `static of(table: MatchTable, origin: SlotRef): OpenPropagationPlan`。`@throws SlotNotFoundError` 起点の枠が無いとき。
- 属性・メソッド: `originalName: PlayerName \| null`（起点の枠の名前。起点が OPEN なら null＝何も起きない計画）／`slots: readonly SlotRef[]`（OPEN になる枠。ラウンド・コート・位置の昇順。起点を含む。名前が null のときは空）／`absentFromRound: RoundNumber \| null`（起点のラウンド。欠席者として記録する開始ラウンド）／`isNoChange(): boolean`／`roundsAffected(): number`（影響を受けるラウンドの数）／`slotCount(): number`。
- 規則: ラウンド n（起点のラウンド）以降で、起点と同じ名前が入っている枠をすべて含める。すでに別の名前に置き換えられた枠・すでに OPEN の枠は含めない。名前が同じ枠が同じラウンドに複数あれば（同名の重複）すべて含める。n より前は含めない。休憩で出ていないラウンドは何も含めず、エラーにしない（AC-004）。
- テスト観点: n 以降のみ・同名のみ・別の人に置き換え済みの枠を変えない・起点が OPEN なら変更なし・同じラウンドの同名重複・最終ラウンドの起点。

### 1.5 Event（変更。軽微）
- `replaceRoster(roster: Roster): Event`・`isRosterMember(name)`: シグネチャは変更なし。引数の `Roster` の型が変わるため、呼び出し元の組み立て方が変わる。
- 追加なし。`Event.replaceRoster` は取込・Undo の保存結果を反映するために（ワークスペースの再取得後）使われる可能性があるが、保存の正は `get_snapshot` の再取得であり、本変更ではコードからの呼び出しは追加しない（試験での利用を含め現状を維持）。

### 1.6 EventSnapshot（変更）
| メソッド | before | after |
|---|---|---|
| `restPlayersOf(round: RoundNumber): PlayerName[]` | 試合表が無ければ `roster.allNames()`、あれば `matchTable.restPlayersOf(round, roster)` | 試合表が無ければ `roster.activeAt(round)`、あれば `matchTable.restPlayersOf(round, roster)`（欠席者は除かれる） |
- 変更理由: 欠席者を休憩者に出さない（AC-007）。シグネチャは変更なし。

### 1.7 MatchTable（変更）
| メソッド | before | after |
|---|---|---|
| `restPlayersOf(round, roster)` | `roster.allNames()` から出場者を除く | `roster.activeAt(round)` から出場者を除く |
| `assignRestPlayer(ref, name, roster)` | 休憩者（名簿 − 出場者）に含まれるか検証 | 同じ検証。欠席者は休憩者から除かれるため、`NotRestPlayerError` になる（コードの変更は `restPlayersOf` の変更の結果） |
| `namesNotIn(roster): PlayerName[]` | 試合表に登場するが名簿に無い名前 | **削除**（呼び出し元は `EventAdminService.saveRoster` のみ。saveRoster の削除に伴い未使用になる） |
- 追加するメソッドはない（OPEN 伝播は `OpenPropagationPlan` が計算し、保存は DB の新RPC が行う。`MatchTable.openSlot(ref)`（1枠）は残す）。

### 1.8 MatchTableImportValidator・ImportIssueCode・MatchTableImportReport（変更）
| 対象 | before | after |
|---|---|---|
| `validate(eventId, rows, settings, roster)` | 名簿を受け取り、`collectWarnings` で名簿照合の警告を出す | `validate(eventId, rows, settings)`（名簿の引数を削除）。警告は `NAME_DUPLICATE_IN_ROUND` のみ。完全に解析できた全行から `RosterExtractor.extract` を呼び、人数が `Roster.MAX_MEMBERS`（100）を超えたらエラー `ROSTER_TOO_LARGE`（`params: { count, max }`）を追加する（このとき `matchTable` は null）。コンストラクタは `RosterExtractor` を受け取る（既定値あり。`new MatchTableImportValidator()` の既存の呼び出しはそのまま動く） |
| `ImportIssueCode` | エラー13種＋警告3種（`NAME_NOT_IN_ROSTER`・`NAME_DUPLICATE_IN_ROUND`・`ROSTER_EMPTY_SKIPPED`） | `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` を**削除**。エラーに `ROSTER_TOO_LARGE` を追加 |
| `ImportSummary`（MatchTableImportReport） | `rowCount`・`roundCount`・`usedCourtCount` | 追加: `rosterCount: number`（出場者の人数。エラーで人数を数えられないときは 0） |
- 変更理由: REQ-C-004 AC-006（名簿照合の警告を外す）と、approach.md 未決事項(b)（100名超過の取込拒否）。

#### 1.8.1 `MatchTableImportValidator`（object-design-shared-logic-domain.md「`MatchTableImportValidator`」節）の before→after
| 項目 | before（現行の設計書） | after |
|---|---|---|
| 依存 | 「なし」 | `RosterExtractor`（コンストラクタ引数。既定値 `new RosterExtractor()` あり。状態を持たない） |
| `validate` のシグネチャ | `(eventId, rows, settings, roster: Roster)` | `(eventId, rows, settings)` |
| 手順1〜4（空ファイル・行ごとの検証・ペアセル・重複／欠番） | 手順1〜4 | 変更なし |
| 手順5（名簿照合） | 「名簿が空でない場合のみ、名簿に無い名前を `NAME_NOT_IN_ROSTER`（警告。名前ごとに1件。行番号は最初の出現行）。名簿が空なら `ROSTER_EMPTY_SKIPPED`（警告）を1件」 | **削除**（名簿照合・`ROSTER_EMPTY_SKIPPED` ともに行わない）。番号を繰り上げる |
| 手順6（同一ラウンドの同名重複） | `NAME_DUPLICATE_IN_ROUND`（警告） | 変更なし（新しい手順5） |
| 手順7の前（新規の手順6） | — | **追加**: 完全に解析できた全行（`isComplete`）から `Match` を作り、`rosterExtractor.extract(matches)` の件数が `Roster.MAX_MEMBERS`（100）を超えるとき、エラー `ROSTER_TOO_LARGE`（`rowNumber: null`・`column: null`・`params: { count, max }`）を1件追加する。他のエラーがあっても行う。`summary.rosterCount` に人数を設定する（解析できた行が無ければ 0） |
| 手順7（`MatchTable.create`） | エラーが0件なら生成 | 新しい手順7。変更なし（`ROSTER_TOO_LARGE` もエラーなので、100名超過のとき `matchTable` は null） |
| テスト観点（設計書の記述） | 「名簿未登録時の挙動」を含む | 「名簿未登録時の挙動」を削除し、「100名ちょうど/101名」「名簿照合の警告が出ない」「エラーがあっても上限判定が働く」「`rosterCount`」を追加 |
- 変更理由: 1.8 の表と同じ。設計書の手順の番号が変わることを、実装WFの設計同期で漏らさないために、手順単位で before→after を示した。

### 1.9 集約の境界・更新操作の位置づけ（object-design-shared-logic-domain.md の設計方針・「集約の境界」）の before→after
#### 1.9.1 「集約の境界」表（整合性の単位の列）
| 集約 | before | after |
|---|---|---|
| イベント集約（`Event`） | 「設定保存・**名簿保存**・現在ラウンド切替・イベント名/チーム名変更」 | 「設定保存・現在ラウンド切替・イベント名/チーム名変更」（**名簿保存を削除**。名簿はイベント集約の値オブジェクトとして保持するが、運営が単独で保存する操作は無くなる） |
| 試合表集約（`MatchTable`） | 「取込置換・1枠の変更（名前変更/OPEN化/休憩者割当）」 | 「取込置換・1枠の変更（名前変更/休憩者割当）・**OPEN化（起点以降の同名の枠をまとめて変更）**」 |
| 集約をまたぐ操作（新規の行） | — | 「**取込**（試合表の置換＋名簿・欠席者の再作成）と **OPEN の伝播**（試合表の枠の変更＋欠席者の記録）は `MatchTable` と `Event`（名簿）をまたぐ。1つの RPC（`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`）が1トランザクションで行い、整合性（途中までの反映を見せない。AC-003）は DB が担う。ドメイン側にサガ・ドメインイベントは導入しない」 |
- 既存の記述「集約をまたぐルール（現在ラウンドは試合表のラウンド数以下／コート数は使用中コート以上）は、アプリケーション層が引数として渡して検証し、サーバー側RPCも再検証する」は変更しない。上の取込・OPEN 伝播は、これに加える同じ方式の例（クライアントは計画・検証、サーバーが原子的に反映）。
#### 1.9.2 「更新操作の位置づけ」（設計方針の項）
| 項目 | before | after |
|---|---|---|
| 記述 | 「本物のデータは常にSupabase側が正である。ドメインの更新操作（`Event.switchRound` 等）は、(a)ルール検証を保存前に1か所で行う、(b)検証済みの値をRPC引数へ渡す、(c)Undo用に直前の状態を保持する、ための純粋関数であり、更新結果をそのまま画面に出さない（保存後に再取得する）」 | 同左。ただし次を追記する: 「名簿は、運営が値を組み立てて保存するものではなく、取込時に DB が試合表から作る（クライアントの `RosterExtractor` は件数の事前検証と表示のみ）。OPEN の伝播は、`OpenPropagationPlan` が『どの枠が OPEN になるか』を計算して確認・表示・試験の期待値に使い、保存と結果の正は DB の RPC の戻り値とする。Undo は、(c)の『直前の状態の保持』に加え、OPEN 化ではサーバーが返した変更前の情報（変更した枠と欠席記録）を `restoreOpenSlots` へ渡して戻す」 |
- 変更理由: AC-003 と、approach.md の「保存の正は DB」。Undo の方式が『直前のインスタンスの保持』だけでなくなる点を、設計書の記述と食い違わせないため。

### 1.10 ParticipantRound・NextMatchFinder（変更。Step11 OP-04 で発見した設計漏れ。D-080）
| 対象 | before | after |
|---|---|---|
| `ParticipantRound`（型） | `Match`（試合）／`Rest`（休憩） | 追加: `Absent`（`round`・`startTime`。欠席のラウンド） |
| `NextMatchFinder.participantRound`（非公開） | 出場者でなければ常に `Rest` | 出場者→`Match`。出場者でなく `roster.isAbsentAt(name, round)` が真→`Absent`。それ以外→`Rest`（`roster` は `snapshot.event.roster`） |
| `NextMatchFinder.find`（公開） | 判定の分岐（`NotInTable`・`Waiting`・`Playing`・`Resting`・`Finished`） | 変更なし（シグネチャ・分岐とも。`current`・`next`・`upcoming` の要素に `Absent` が入りうる） |
- 変更理由: Step11 OP-04 で発見した設計漏れ。欠席者の欠席開始以降が「休憩」と表示され、U-3・UR-003 に反した。詳細: delta-design-roster-domain.md 変更対象6。

## 2. アプリケーション層（object-design-admin-page-application.md・object-design-viewer-page-application.md）

### 2.1 AdminCommandGateway（変更。ポート）
| メソッド | before | after |
|---|---|---|
| `replaceRoster(pin, eventId, roster)` | あり | **削除**（呼び出し元は `EventAdminService.saveRoster` のみ。DB の `admin_replace_roster` は旧フロント互換のため残る） |
| `replaceMatchTable(pin, eventId, table)`: `GatewayResult<ReplaceMatchTableOutcome>` | あり | **削除**し、`importMatchTable` に置き換える（呼び出し元は `MatchTableImportService.commit` と `RestoreMatchTableOperation` のみ） |
| `importMatchTable(pin, eventId, table, roster: Roster \| null)`: `GatewayResult<ImportMatchTableOutcome>` | — | **新規**。試合表の置換と名簿の再作成を1回の呼び出し（同一トランザクション）で行う。`roster` が null なら試合表から名簿を作り、指定があれば（取込の Undo）その名簿・欠席者を復元する。冪等 |
| `openSlot(pin, eventId, ref)`: `GatewayResult<void>` | あり | **削除**し、`openSlotFromRound` に置き換える（呼び出し元は `MatchTableEditService.openSlot` のみ） |
| `openSlotFromRound(pin, eventId, ref)`: `GatewayResult<OpenFromRoundOutcome>` | — | **新規**。起点の枠の名前を、そのラウンド以降のすべての同名の枠で OPEN にし、欠席者を記録する。起点がすでに OPEN なら変更なしで成功（`slots` は空）|
| `restoreOpenSlots(pin, eventId, name, slots, previousAbsentFromRound)`: `GatewayResult<RestoreOpenSlotsOutcome>` | — | **新規**。伝播した枠を元の名前へ戻し、欠席者の記録を元の値へ戻す |
| 型 | `ReplaceMatchTableOutcome { roundCount, currentRoundReset }` | `ImportMatchTableOutcome { roundCount, currentRoundReset, rosterCount }`（`ReplaceMatchTableOutcome` を置き換える）／`OpenFromRoundOutcome { name: PlayerName \| null, slots: readonly SlotRef[], previousAbsentFromRound: RoundNumber \| null }`／`RestoreOpenSlotsOutcome { restoredCount: number, skippedCount: number }` |
- 変更理由: AC-003（途中まで反映された状態を見せない）には、DB 側の1回の呼び出しが要る。Gateway は1操作1メソッドの粒度（I）を保つ。他のメソッド（`verifyPin`・`createEvent`・`setCurrentEvent`・`updateEventSettings`・`setCurrentRound`・`renameSlot`・`assignRestPlayer`）は変更なし。`GatewayErrorCode` の種類も変更なし（新RPC の失敗は既存の `VALIDATION`・`NOT_FOUND`・`PIN_INVALID` などで表す）。
- 後方互換: ポートの変更は、実装 `SupabaseAdminCommandGateway` と、試験で使う実サービス経由のゲートウェイのみに影響する（スタブは使わない方針）。

#### 2.1.1 設計書の「ポート」表・「メソッドとRPCの対応」表の before→after
object-design-admin-page-application.md「ポート」表（`AdminCommandGateway`）:
| 行 | before（現行の設計書） | after |
|---|---|---|
| 名簿の置換 | `replaceRoster(pin, eventId, roster: Roster): Promise<GatewayResult<void>>`｜名簿の置換 | **削除** |
| 試合表の置換 | `replaceMatchTable(pin, eventId, table: MatchTable): Promise<GatewayResult<{ roundCount: number; currentRoundReset: boolean }>>`｜試合表の置換（原子的・冪等） | `importMatchTable(pin, eventId, table: MatchTable, roster: Roster \| null): Promise<GatewayResult<ImportMatchTableOutcome>>`｜試合表の置換と名簿の再作成（同一トランザクション・冪等）。`roster` が null なら試合表から作る |
| 枠の操作 | `renameSlot(...)` / `openSlot(pin, eventId, ref)` / `assignRestPlayer(...)`: `Promise<GatewayResult<void>>`｜枠の操作 | `renameSlot(...)` / `assignRestPlayer(...)`: `Promise<GatewayResult<void>>`｜枠の操作（`openSlot` を削除） |
| 新規の2行 | — | `openSlotFromRound(pin, eventId, ref): Promise<GatewayResult<OpenFromRoundOutcome>>`｜起点以降の同名の枠を OPEN にし、欠席を記録／`restoreOpenSlots(pin, eventId, name, slots, previousAbsentFromRound): Promise<GatewayResult<RestoreOpenSlotsOutcome>>`｜OPEN 伝播の取り消し |
object-design-admin-page-infrastructure.md「メソッドとRPCの対応」表（`SupabaseAdminCommandGateway`）:
| 項目 | before | after |
|---|---|---|
| 見出しの文 | 「全10メソッド」 | 「全10メソッド（変更なし）」＋次の注記を追加: 「DB には `admin_*` の RPC が13種ある（旧3種〔`admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot`〕は旧フロント互換のため DB に残るが、新しいフロントのゲートウェイは呼ばない）。ゲートウェイは10メソッドで、呼ぶ RPC は10種」 |
| `replaceRoster` の行 | `admin_replace_roster`｜`p_event_id`、`p_team1`、`p_team2`｜`ok` | **削除** |
| `replaceMatchTable` の行 | `admin_replace_match_table`｜`p_event_id`、`p_matches`｜`{ roundCount, currentRoundReset }` | `importMatchTable(pin, eventId, table, roster)`｜`admin_import_match_table`｜`p_event_id`、`p_matches`（`serializer.matches(table)`）、`p_roster`（`roster === null` なら**引数のキーを送らない**〔省略。DB の既定値 NULL が使われる〕、指定があれば `serializer.roster(roster)`。`{ members, absent: [{ name, from_round }] }`。QA1回目 F-1）｜`{ roundCount, currentRoundReset, rosterCount }` |
| `openSlot` の行 | `admin_open_slot`｜`p_event_id`、`p_round`、`p_court`、`p_position`｜`ok` | `openSlotFromRound(pin, eventId, ref)`｜`admin_open_slot_from_round`｜`p_event_id`、`p_round`、`p_court`、`p_position`｜`{ name, slots, previousAbsentFromRound }` |
| 新規の行 | — | `restoreOpenSlots(pin, eventId, name, slots, previousAbsentFromRound)`｜`admin_restore_open_slots`｜`p_event_id`、`p_name`、`p_slots`（`[{ round, court, position }]`）、`p_previous_absent_from_round`（整数または null）｜`{ restoredCount, skippedCount }` |
- 変更理由: 設計書の表と、2.1 の表・delta-infra-interface.md 2.3 の契約（引数名・戻り）が1対1で対応するようにするため。

### 2.2 MatchTableImportService（変更）
| 項目 | before | after |
|---|---|---|
| `analyze(file, snapshot)` | `validator.validate(event.id, rows, event.settings, event.roster)` | `validator.validate(event.id, rows, event.settings)`。`ImportPreview` は変更しない（名簿を持たせない。表示先が無く、Undo にも使わないため。QA1回目 D-3） |
| `commit(preview, confirmedOverwrite)` | 上書き前の試合表を `matchTableRepository.findByEventId` で最新取得（`loadPreviousTable`）→ `gateway.replaceMatchTable(pin, eventId, table)`。Undo に上書き前の試合表 | **commit の直前に `eventRepository.loadById(table.eventId)` で snapshot を再取得**し、そこから「上書き前の試合表（`snapshot.matchTable`）」と「上書き前の名簿・欠席者（`snapshot.event.roster`）」を**同じ時点の値として**取り出して保持する（`loadPreviousTable` はこの取得に置き換える。snapshot が null＝イベントが無いときは `Conflict`（コード NOT_FOUND）。「プレビュー後に他の運営者が取り込んでいた」判定の既存規則は、取得した `snapshot.matchTable` に対してそのまま適用する）。→ `gateway.importMatchTable(pin, eventId, table, null)`（名簿は DB が試合表から作る）→ 上書き前の試合表があれば `RestoreMatchTableOperation(…, previous, previousRoster)`（`previousRoster` は再取得した snapshot の名簿）を登録。`ImportCommitResult` に `rosterCount: number` を追加 |
| コンストラクタ | `(parser, validator, matchTableRepository, gateway, executor, undo, logger, now)` | `matchTableRepository` を `eventRepository: EventRepository`（`loadById` を使う）に**置き換える**（`findByEventId` はこのサービスで使わなくなるため）。他の引数は変更なし。呼び出し元（Grep 済み）: `src/presentation/admin/main.ts:86`、`tests/application/admin/match-table-import-service.browser.test.ts:40`・`.integration.test.ts:57`、`tests/presentation/admin/handlers.integration.browser.test.ts:66`、`tests/support/admin-handler-kit.ts:51` |
- 変更理由: AC-001（取込で名簿を自動作成）と未決事項(a)（Undo で名簿・欠席者も戻す）。**Undo で戻す名簿は、プレビュー時点ではなく commit 直前の最新を使う**（判断済み C-1）。プレビューを開いたあとで、他の端末の取込・OPEN 化（欠席者の記録の追加）が行われていても、取込直前の名簿・欠席者が正しく戻る。試合表と名簿を同じ `EventSnapshot` から取るため、2つが食い違った時点の値を戻すことも無い（`EventRepository.loadById` は同一時点で整合して読む契約）。**「名簿を変える運営操作は取込以外に無い」という前提（旧: approach.md R2 の運用前提に依拠した記述）は撤回する**: OPEN 化が欠席者の記録を変えるため成り立たない。複数端末での同時操作は後勝ち（approach.md R2）で変わらない。

### 2.3 MatchTableEditService（変更）
| メソッド | before | after |
|---|---|---|
| `openSlot(snapshot, ref)` → `openSlot(snapshot, ref, onUndoSkipped?)` | 名前のある枠だけ `gateway.openSlot` を呼び、`RestoreSlotNameOperation` を登録 | `OpenPropagationPlan.of(table, ref)` が変更なし（起点が OPEN）なら何もしない。それ以外は `gateway.openSlotFromRound(pin, eventId, ref)` を呼び、成功時の `OpenFromRoundOutcome`（実際に OPEN になった枠と変更前の欠席記録）で `RestoreOpenSlotsOperation`（`onUndoSkipped` を渡す。2.5）を登録する。戻り値 `EditOutcome` に `openedSlotCount: number` を追加（その他の操作は 0） |
| `findRenameWarnings(renamed, roster, ref, name)` | `NOT_IN_ROSTER`・`DUPLICATE_IN_ROUND` | 追加: `ABSENT_PLAYER`（入れる名前が `roster.isAbsentAt(name, ref.round)` のとき）。`EditWarning` 型は `'NOT_IN_ROSTER' \| 'DUPLICATE_IN_ROUND' \| 'ABSENT_PLAYER'` |
| `renameSlot`・`assignRestPlayer`・`restPlayersOf` | — | 引数・戻り値の型は変更なし。`restPlayersOf`・`assignRestPlayer` は欠席者を除いた結果を返す（`EventSnapshot`・`MatchTable` の変更の結果） |
- 変更理由: AC-001〜007。名前の変更（`renameSlot`）は従来どおり1枠だけ（AC-008）。

### 2.4 EventAdminService（変更）
- **削除**: `saveRoster(snapshot, draft)`・型 `RosterDraft`・`SaveRosterOutcome`（名簿の運営入力の廃止。AC-005）。`Roster` の import も不要になる。
- 変更なし: `createEvent`・`setCurrentEvent`・`saveSettings`・`previewSchedule`・`listEvents`・`loadForReview`。

### 2.5 UndoableOperation の実装（変更）
| 対象 | before | after |
|---|---|---|
| `RestoreSlotNameOperation` | OPEN にした1枠を `renameSlot` で元の名前に戻す（5秒） | **削除**（`MatchTableEditService.openSlot` が呼び出し元の唯一のため、未使用になる。単独の OPEN 化も「件数が1の伝播」として `RestoreOpenSlotsOperation` で戻す） |
| `RestoreOpenSlotsOperation`（新規） | — | コンストラクタ: `(executor, gateway, eventId, name: PlayerName, slots: readonly SlotRef[], previousAbsentFromRound: RoundNumber \| null, onSkipped?: (skippedCount: number) => void)`。`label = '枠のOPEN化'`・`ttlMs = 5000`。`undo(): Promise<void>`（型は変えない）: `gateway.restoreOpenSlots(...)` を1回呼ぶ。**RPC が成功したときは `skippedCount` の値にかかわらず例外にしない**（判断済み C-2。戻せた枠・欠席者の記録は戻っている）。`skippedCount > 0`（他の操作で埋まっていて戻せなかった枠がある）なら、`onSkipped(skippedCount)` を1回呼ぶ。`UndoRegistry.undoLast` は通常どおり成功（`'Undone'`）として操作を破棄する（再試行させない。再試行しても同じ枠は埋まったままで、戻せた枠は冪等で変わらないため）。RPC 自体の失敗（PIN 無効・通信失敗など）は既存の規則のまま（`AuthorizedCommandExecutor` が `AdminOperationError` にし、`UndoRegistry` は操作を保持して例外を伝える）。画面への通知は、`onSkipped` を `MatchTableEditService.openSlot(snapshot, ref, onUndoSkipped?)` の第3引数で受け取ってこの操作へ渡す（プレゼンテーションの `handler-actions.ts` の `openSlot` は、通知を出さず `AdminUiState.undoSkipped` を true にするだけの関数を渡す。`undoLast` が「元に戻しました」と合わせて1件の通知「元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした」（`kind: 'info'`）を出す。通知欄は1件だけで `ctx.notify` が上書きするため、`onSkipped` の中で別に通知してはならない。QA1回目 D-1）。件数そのものは画面の文言に出さない（簡素化）。`skippedCount` は `onSkipped` とログ（INFO。件数のみ）で扱う |
| `RestoreMatchTableOperation` | コンストラクタ `(executor, gateway, eventId, previous: MatchTable)`。`replaceMatchTable` | コンストラクタ `(executor, gateway, eventId, previous: MatchTable, previousRoster: Roster)`。`undo()` は `gateway.importMatchTable(pin, eventId, previous, previousRoster)` |
- 変更理由: 未決事項(a)。取込の Undo は試合表と名簿・欠席者を同じ1回の呼び出しで戻す。復元する名簿は commit 直前の最新（2.2。判断済み C-1）。
- `UndoRegistry` の記述の変更: before「`undoLast`: 期限内なら `op.undo()` を実行して破棄。`undo()` が失敗した場合は操作を保持したまま例外を伝える」→ after: 同じ。OPEN 化の Undo は、RPC が成功すれば一部の枠が戻せなくても『成功』（破棄）で、例外は RPC 自体の失敗のときだけ。`UndoableOperation`・`UndoRegistry` の型・メソッドは変えない。
- `MatchTableEditService.openSlot` の追加引数: `openSlot(snapshot, ref, onUndoSkipped?: (skippedCount: number) => void)`（2.3 の表に追記）。呼び出し元は `handler-actions.ts`（`openSlot`）のみ（Grep 済み）。

### 2.6 ViewerHomeQuery（変更。viewer-page-application）
| 項目 | before | after |
|---|---|---|
| `PickerView` | `{ teams: readonly PickerTeam[]; rosterEmpty: boolean }` | `{ names: readonly PickerName[]; rosterEmpty: boolean }`（名簿の全員を1つの一覧で。欠席者を含む） |
| `PickerTeam` | あり（`teamName`・`names`） | **削除** |
| `PickerName`（新規。表示用の読み取り専用の値） | — | `{ name: PlayerName; isSelected: boolean }`（旧 `PickerTeam.names` の要素と同じ形。object-design-viewer-page-application.md の型の記述に追加する） |
| `AllView` | `HeaderInfo ＋ rounds: RoundOverview[]` | `HeaderInfo ＋ rounds ＋ courtCount: number`（delta-design-all-court-table.md 変更対象1） |
| `buildAll(snapshot)` | 「ヘッダー情報と `rounds: RoundOverview[]`（`overviewBuilder.build`）。試合表なしなら `rounds=[]`・`hasMatchTable=false`」 | 追加: `courtCount: snapshot.event.settings.courtCount`（試合表が未登録のときも設定の値のまま詰める）。object-design-viewer-page-application.md の `buildAll` の行の「処理概要」にこの1項目を追記する |
| `buildPicker(snapshot, selected)` | チーム1・チーム2の順に2つの塊（設計書の記述:「チームごとの名前一覧 `{teamName, names: {name, isSelected}[]}[]`」） | 名簿の保存順（`roster.allNames()`）に1つの一覧 `PickerName[]`。名簿が空なら `rosterEmpty=true`（変更なし） |
| `buildHome(snapshot, selected)` | 判定結果（`NextMatchResult`）をそのまま持つ | **コード変更なし**（結果の `upcoming` などに `Absent` が入るのは 1.10 の変更の結果。素通しであることを試験で確認する。D-080） |
- 変更理由: AC-002（V-PICK はチーム見出しなしの1つの一覧）。`HeaderInfo.team1Name`・`team2Name`（バナーのチーム名の表示）は変更しない。

### 2.7 object-design-admin-page-application.md のクラス一覧・記述の文言の before→after
| 箇所（現行の設計書の文言） | before | after |
|---|---|---|
| クラス一覧 `MatchTableImportService` の責務 | 「ファイル解析→検証→保存の取込手順と、上書き前試合表の保持（Undo）」。依存に `matchTableRepository` | 「ファイル解析→検証→保存の取込手順と、**上書き前の試合表・名簿・欠席者の保持**（Undo）」。依存の `matchTableRepository` を `eventRepository` に置換（2.2） |
| クラス一覧 `EventAdminService` の責務 | 「イベント作成・現在イベント選択・設定/名簿保存・一覧・過去イベント閲覧（UC-023〜027）」 | 「イベント作成・現在イベント選択・**設定保存**・一覧・過去イベント閲覧（UC-023〜027）」（名簿保存を削除） |
| クラス一覧 `MatchTableEditService` の責務 | 「枠の名前変更・OPEN化・休憩者割当（UC-020〜022）」 | 「枠の名前変更・OPEN化（**起点以降の同名の枠へ伝播**）・休憩者割当（UC-020〜022）」 |
| クラス一覧 `UndoableOperation` の実装 | 「`RestoreRoundOperation`、`RestoreSlotNameOperation`、`RestoreMatchTableOperation`」 | 「`RestoreRoundOperation`、**`RestoreOpenSlotsOperation`**、`RestoreMatchTableOperation`」 |
| Undo操作の表（`RestoreSlotNameOperation` の行） | 「`eventId`、`SlotRef`、元の `PlayerName`｜`executor.run(gateway.renameSlot(…))`（枠は元は名前あり。後勝ち）」 | `RestoreOpenSlotsOperation`｜「`eventId`、元の `PlayerName`、OPEN になった `SlotRef[]`、変更前の欠席開始ラウンド（なければ null）、`onSkipped?`｜`executor.run(gateway.restoreOpenSlots(…))`。まだ OPEN の枠だけ戻す。戻せない枠があっても成功（`onSkipped` で通知）」 |
| Undo操作の表（`RestoreMatchTableOperation` の行） | 「`eventId`、上書き前の `MatchTable`｜`gateway.replaceMatchTable(…)`」 | 「`eventId`、上書き前の `MatchTable` **と `Roster`**｜`gateway.importMatchTable(pin, eventId, previous, previousRoster)`」 |
| 取込 `commit` の副作用の欄 | 「RPC（置換・原子的）、INFO/WARNINGログ（**名簿外の名前は件数のみ**）」 | 「RPC（試合表の置換と名簿の再作成・原子的）、INFO/WARNINGログ」（名簿外の名前の件数のログは、名簿照合が無くなるため**削除**。出場者数をログに加える場合も件数のみ） |
| 取込 `commit` の処理概要・上書きのUndo | 上書き前に `matchTableRepository.findByEventId` で最新の試合表を取得して保持→`replaceMatchTable`。「クライアントが上書き前の試合表を保持し、同じ取込RPCで復元する」 | commit 直前に `eventRepository.loadById` で再取得した snapshot から、上書き前の試合表と名簿・欠席者を保持→`importMatchTable`。「クライアントが上書き前の試合表と名簿・欠席者を保持し、同じ取込RPC（`p_roster` 指定）で復元する」（2.2） |
| 「他端末の変更の扱い」3（現行の記述） | 「保存時にサーバー側の条件を満たさなければ競合として拒否される（OPENでない枠への割当＝`SLOT_NOT_OPEN`、休憩者でない名前の割当＝`NOT_REST_PLAYER`）。画面は『他の運営者の変更により操作できませんでした。最新の内容を表示しています』と表示してダイアログを閉じる。**名前変更・OPEN化は枠が存在する限り常に成功する（後勝ち）**」 | 「…（同左）。欠席者の割当も `NOT_REST_PLAYER` として競合扱い（欠席者は休憩者でない）。**名前変更は枠が存在する限り常に成功する（後勝ち）。OPEN化も起点が存在する限り成功する（起点がすでに OPEN なら変更なしで成功。後勝ち）。OPEN化の Undo は、RPC が成功すれば、他の操作で埋まった枠を戻せなくても成功とし、その旨を、「元に戻しました」と合わせた1件の通知（『元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした』）で知らせる**（判断済み C-2。競合メッセージによる再取得は使わない）」 |
| `EditOutcome` の型の記述 | 「`EditOutcome = { warnings: ('NOT_IN_ROSTER' \| 'DUPLICATE_IN_ROUND')[]; undoAvailable: boolean }`」 | 「`EditOutcome = { warnings: ('NOT_IN_ROSTER' \| 'DUPLICATE_IN_ROUND' \| 'ABSENT_PLAYER')[]; undoAvailable: boolean; openedSlotCount: number }`」 |
| 「共通の型・例外」の設計同期の表（7: Undo操作のラベル・期限） | 「`RestoreSlotNameOperation`＝『枠のOPEN化』5000ms」 | 「`RestoreOpenSlotsOperation`＝『枠のOPEN化』5000ms」。`ReplaceMatchTableOutcome`（設計同期の表 6）は `ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome` に置換 |
- 変更理由: 設計書の本文・表が、2.1〜2.5 の変更と食い違ったまま残らないようにするため（実装WFの設計同期の作業単位）。

## 3. インフラ層（object-design-shared-logic-infrastructure.md・object-design-admin-page-infrastructure.md）

| 対象 | before | after |
|---|---|---|
| `SnapshotMapper.toRoster`（非公開関数） | `roster.team1`・`roster.team2` を読み `Roster.of(team1, team2)` | `roster.members`（文字列配列）と `roster.absent`（`{name, from_round}` の配列）があれば `Roster.of(members, absent)`。`members` が無い旧形のときは `Roster.fromStoredTeams(team1, team2)`（欠席者なし）。`api_version` は 1 のまま |
| `AdminRpcPayloadSerializer.roster(roster)` | `RosterPayload { team1, team2 }`（`admin_replace_roster` 用） | `RosterPayload { members: string[]; absent: { name: string; from_round: number }[] }`（`admin_import_match_table` の `p_roster` 用）。旧形の変換は不要になるため削除 |
| `AdminRpcResultMapper` | — | 変更なし（共通のエンベロープ変換）。新RPC の戻りの取り出しはゲートウェイ内の関数（`pickImportOutcome`・`pickOpenFromRound`・`pickRestoreOutcome`）が行う |
| `SupabaseAdminCommandGateway` | `replaceRoster`・`replaceMatchTable`・`openSlot` | 上記2.1のとおり `importMatchTable`（`admin_import_match_table`）・`openSlotFromRound`（`admin_open_slot_from_round`）・`restoreOpenSlots`（`admin_restore_open_slots`）に置き換える。戻りの形式が想定と異なるときは、既存の `pickReplaceOutcome` と同じく、形式エラーとして扱う |
- 変更理由: 2.1 と同じ。データマッピング（ドメイン↔JSON）の詳細は delta-infra-interface.md。
- テスト観点: 旧形の `get_snapshot`（`members` 無し）を読める／新形を読める／`absent` の不正値（欠席者が members に無い）は `DataAccessError(Unexpected)`。

## 4. プレゼンテーション層（関数部分。function-spec-viewer-page.md・function-spec-admin-page.md）
関数ごとの before→after は delta-design の分割ファイル（delta-design-all-court-table.md・delta-design-now-here-text.md・delta-design-ui-roster-open.md）に記載する。本書では、オブジェクト設計に関係する契約の変更だけを示す。
- 閲覧: `renderAll(view, selected)` の戻りは表の領域（`render-all-table.ts` の `renderAllTable` を呼ぶ）。`renderPickerSheet(view: PickerView)` は新しい `PickerView`。`handlers.ts` の自動スクロール判定の対象はページから表の領域へ。
- 運営: `SettingsFormValues` から `team1Roster`・`team2Roster` を削除。`SettingsUiState` から `rosterWarning` を削除。`DialogState`（DLG-5）の `rosterNames` は欠席者を除いた名簿から作る。

## 5. 整合性の確認
- レイヤー依存: 新クラス（`AbsentEntry`・`RosterExtractor`・`OpenPropagationPlan`）はドメイン層で、他の層・DOM・ライブラリに依存しない。アプリケーション層の `RestoreOpenSlotsOperation` はポート（`AdminCommandGateway`）にだけ依存する。依存方向（presentation → application → domain、infrastructure → domain・application の port）は変えない。
- ユビキタス言語: 「欠席者」「名簿」「現在ラウンド」「OPEN の伝播」を delta-ddd-modeling.md に定義した。クラス名は ~Manager・~Data・~Info・~Helper を含まない。
- ドメインモデル貧血症: `Roster` は `activeAt`・`isAbsentAt` を自分で持つ。休憩者の算出ロジックは `MatchTable`・`EventSnapshot` に残り、サービスへ移していない。
