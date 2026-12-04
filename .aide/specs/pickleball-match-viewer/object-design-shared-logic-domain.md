# ドメイン層オブジェクト設計: shared-logic

> 本書は設計WFフェーズ8の内側処理1（domain-layer-object-designer-prompt.md, mode: phase8_domain, 対象成果物: shared-logic）の手順をオーケストレータが代行して作成した（サブエージェント起動不可の実行環境のため）。ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、判断はAIが安全側（堅実・ルール準拠・YAGNI）で行い、「AI判断」として理由を明記する。
> 配置先（確定はphase10）: `src/domain/`。型表記はTypeScript風（実装言語はTypeScript）。

## 設計方針

- DDD採用（軽量。layered-architecture.md の確定判定どおり）。戦術パターンは、エンティティ・値オブジェクト・集約・ドメインサービス・リポジトリIFのみを使う。ドメインイベント・Specification・汎用Factory・DIコンテナは導入しない。
- 集約は2つ: `Event`（イベントの識別・設定・名簿・現在ラウンド）と `MatchTable`（試合の集合）。集約間はIDで参照する（`MatchTable.eventId`）。
- ドメイン層は他の層・DOM・supabase-js・ブラウザ保存領域・ライブラリに依存しない。標準のTypeScript/JavaScript（`Intl`・`String.prototype.normalize`・`Date`を含む）のみを使う。現在時刻・乱数は読まない（時刻が必要な場面は引数で受け取る）。
- 全オブジェクトは不変。更新操作は新しいインスタンスを返す。これにより、Undo（切替・OPEN化・取込上書き）は「直前のインスタンスの保持」で実現できる（layered-architecture.md 共通設計原則）。
- 更新操作の位置づけ（AI判断）: 本物のデータは常にSupabase側が正である。ドメインの更新操作（`Event.switchRound` 等）は、(a)ルール検証を保存前に1か所で行う、(b)検証済みの値をRPC引数へ渡す、(c)Undo用に直前の状態を保持する、ための純粋関数であり、更新結果をそのまま画面に出さない（保存後に再取得する）。`revision`・`updatedAt` はサーバーが採番し、ドメイン操作では変更しない。
  - 変更WF 202612021415 の追記: 名簿は、運営が値を組み立てて保存するものではなく、取込時に DB が試合表から作る（クライアントの `RosterExtractor` は件数の事前検証と表示のみ）。OPEN の伝播は、`OpenPropagationPlan` が「どの枠が OPEN になるか」を計算して確認・表示・試験の期待値に使い、保存と結果の正は DB の RPC の戻り値とする。Undo は、(c)の「直前の状態の保持」に加え、OPEN 化ではサーバーが返した変更前の情報（変更した枠と欠席記録）を `restoreOpenSlots` へ渡して戻す。
- 二重防御: 同じルールをSQL側（RPC）でも検証する（UC-033）。ルールの定義は本書とinfra-interface-design.md（phase9）で一致させる。

### 設計時の考慮事項（拡張性・再利用性の引き継ぎ）

| 観点 | 考慮内容 |
|---|---|
| (1) 仕様拡張の可能性 | 休憩者・OPEN・次の試合のルール変更は `MatchTable`・`NextMatchFinder` の内部に閉じる。過去イベント閲覧（UC-027）は `EventRepository.loadById` と `RoundOverviewBuilder` の再利用のみで実現できる。Undo対象の追加はアプリケーション層のコマンド追加で足り、ドメイン変更は不要 |
| (2) GoFパターン | 値オブジェクトのファクトリメソッド（`of`/`parse`）、イミュータブル更新、`Slot` の2種（Named/Open）を判別共用体で表現（State/Strategyほど動的ではないため、クラス階層は作らない）。Observerは `EventChangeNotifier` ポートに限る。その他のパターンは適用の利点が小さいため採用しない（AI判断・YAGNI） |

## 共通の制約値（phase7 申し送り「名前等の最大文字数・許可文字」の決定）

AI判断。理由: 利用規模（40名程度）・スマホ表示幅360px・参加者名はニックネーム可（UR-027）から、実用上十分で保守的な値にする。SQL側（infra-interface-design.md）も同じ値で検証する。

| 項目 | 制約 | 理由 |
|---|---|---|
| 文字数の数え方 | Unicodeコードポイント数（`Array.from(s).length`。SQLは `char_length`） | サロゲートペア（絵文字）で両側の数え方を一致させる |
| 正規化 | 保存前にクライアントで NFKC → 前後空白除去 → 連続空白を1つの半角空白に畳む | 全角英数・半角カナ・空白揺れによる照合ミス（休憩者計算・名簿照合）を防ぐ |
| 参加者名（PlayerName） | 1〜20文字 | 360px幅の2列グリッドに収まる長さ |
| チーム名（TeamName） | 1〜20文字 | ヘッダー「チーム名 VS チーム名」に収まる長さ |
| イベント名（EventName） | 1〜40文字 | A-EVENTSの一覧・ヘッダーで折返し可能な長さ |
| 禁止文字（全名称共通） | 制御文字・書式文字・行/段落区切り（Unicode一般カテゴリ Cc/Cf/Zl/Zp）、`<`、`>` | HTMLタグ混入の入口を塞ぐ（描画側でもエスケープする二重防御。UC-033） |
| 参加者名の追加禁止 | 区切り文字 `・` `/` `,` `、`（NFKC後。`／` `，` は `/` `,` に正規化される）、予約語 `OPEN`（大文字小文字・全角半角を区別しない） | 取込CSVのペアセルの区切り・OPEN表記と衝突し、取込と編集で名前が往復できなくなるため |
| 名簿 | **全体で100名まで**（チームの区別なし。変更WF 202612021415）。名前は重複不可。空の名簿は許可（未登録として扱う）。欠席者は名簿の一員で、欠席の開始ラウンドは 1〜30 | 名前での選択・照合が名前の一意性に依存するため。上限100名は、1つの試合表に登場する出場者の想定（40名程度）の約2.5倍で、保存区画（`team=1` 先頭50名・`team=2` 51人目以降）の合計と一致する |
| ラウンド | 1〜30（最大30ラウンド）、1から欠番なく連続 | 想定14ラウンドの約2倍。取込ミスの検出基準 |
| コート | A〜F（`CourtId`）。同一ラウンド内で重複不可 | UR-019 |
| 試合の長さ | 1〜60分の整数 | gui-design.md 2.11 |
| コート数 | 1〜6の整数 | 同上 |
| 開始時刻 | 00:00〜23:59（分単位） | 同上。ラウンド時刻は24時間で折り返す（実運用で日付をまたがない前提。AI判断） |
| 同一ラウンドでの同名の重複出場 | 警告のみ（取込・名前変更とも保存可能） | 運営が当日の事情で一時的に重複させる可能性があり、保存を拒否すると進行が止まるため（AI判断。休憩者は集合演算なので計算は破綻しない） |

## 例外クラス

| クラス | 継承 | 送出条件 | 保持する情報 |
|---|---|---|---|
| `DomainError` | `Error` | 基底。ドメイン固有の例外の共通親 | `code: string` |
| `DomainValidationError` | `DomainError` | 値オブジェクト・ドメイン操作の入力が制約を満たさない（`of` 系・更新操作） | `issues: ValidationIssue[]` |
| `SlotNotFoundError` | `DomainError` | 存在しないラウンド・コートの枠を指定した | `ref: SlotRef` |
| `SlotNotOpenError` | `DomainError` | OPENでない枠への休憩者割当 | `ref: SlotRef` |
| `NotRestPlayerError` | `DomainError` | 休憩者でない名前をOPENへ割当 | `ref`, `playerName`（`Error.name` と衝突するため `name` から変更。実装WFの設計同期） |
| `CourtInUseError` | `DomainError` | 使用中のコートより小さいコート数へ変更 | `highestUsedCourt: CourtId` |
| `RoundOutOfRangeError` | `DomainError` | 現在ラウンドを範囲外（未開始〜最終ラウンド以外）へ切替 | `target: number`, `roundCount: number \| null`（`previous` が未開始より前へ戻る場合は上限が無関係のため null。実装WFの設計同期） |
| `DataAccessError` | `DomainError` | リポジトリ・通知ポートの失敗をアプリケーション層へ伝える共通型。インフラ固有の型（PostgrestError等）をドメインへ持ち込まないため、ここに種別だけを定義する | `kind: 'Communication' \| 'Timeout' \| 'ServiceUnavailable' \| 'Unexpected'`, `cause?: unknown` |

`ValidationIssue`（値オブジェクト）: `field: string`、`code: 'REQUIRED' \| 'TOO_LONG' \| 'OUT_OF_RANGE' \| 'INVALID_CHAR' \| 'RESERVED_WORD' \| 'DUPLICATE' \| 'INVALID_FORMAT'`、`params?: Record<string, string \| number>`。ユーザー向け日本語メッセージへの変換はプレゼンテーション層の関数（function-spec-admin-page.md の `messageOfIssue`）が行う（ドメインに表示文言を持たせない）。

内部ヘルパー（非公開。ドメイン層内のモジュール）: `normalizeText(raw)`（NFKC→前後空白除去→連続空白の畳み込み）、`countCodePoints(s)`、`hasForbiddenChar(s)`。名称系の値オブジェクトが共有する。共通の純粋関数（`src/shared`）はドメイン層から利用しないため、ドメイン内に置く。

`Result<T, E>`: `{ ok: true; value: T } | { ok: false; error: E }`。`parse` 系ファクトリの戻り値。`of` 系は `parse` が失敗なら `DomainValidationError` を送出する。

## 値オブジェクト

全て不変。`of(raw)` は失敗で `DomainValidationError`、`parse(raw)` は `Result` を返す。等価性は値で判定する（`equals`）。

### 名称系

| クラス | 役割 | 主な公開メソッド / プロパティ | 不変条件・備考 |
|---|---|---|---|
| `EventId` | イベントの識別子 | `of(raw: string): EventId`、`value: string`、`equals` | UUID文字列（小文字・ハイフン付き36文字）。採番はサーバー（DB）が行う。ドメインは生成しない |
| `PlayerName` | 参加者の表示名 | `parse(raw: string): Result<PlayerName, ValidationIssue>`、`of`、`isOpenToken(raw: string): boolean`（静的）、`value: string`、`key: string`（照合キー。正規化済み値と同一）、`equals` | 共通の制約値（1〜20文字・禁止文字・区切り文字・OPEN予約語）。正規化（NFKC・空白畳み）後の値を保持する |
| `TeamName` | チーム名 | `parse`、`of`、`value` | 1〜20文字・禁止文字 |
| `TeamNames` | 2チームの名前 | `of(team1: TeamName, team2: TeamName)`、`team1`、`team2`、`label(): string`（`チーム名 VS チーム名`） | 2つとも必須。同名は許可（企画上の制約なし。AI判断・YAGNI） |
| `EventName` | イベント名 | `parse`、`of`、`value` | 1〜40文字・禁止文字 |

### 時刻・ラウンド・コート系

| クラス | 役割 | 主な公開メソッド / プロパティ | 不変条件・備考 |
|---|---|---|---|
| `TimeOfDay` | 時刻（分単位） | `of(hour, minute)`、`parse(text: string)`（`HH:MM` または `HH:MM:SS`。DBのtime型の表記に対応）、`plusMinutes(n: number): TimeOfDay`、`format(): string`（`HH:MM`）、`totalMinutes: number`、`compareTo` | 0〜1439分。`plusMinutes` は24時間で折り返す |
| `EventSettings` | 試合設定（開始時刻・1試合の長さ・コート数） | `DEFAULT`（19:25・8分・6コート。UR-019の初期値）、`parse(raw: {startTime: string; matchMinutes: number\|string; courtCount: number\|string}): Result<EventSettings, ValidationIssue[]>`（欄ごとの問題を全て返す。UC-033）、`of`、`startTime`、`matchMinutes`、`courtCount`、`courtIds(): CourtId[]` | 試合の長さ1〜60の整数、コート数1〜6の整数 |
| `RoundNumber` | ラウンド番号 | `of(n: number): RoundNumber`、`parse`、`value: number`、`equals`、`compareTo` | 1〜30の整数 |
| `CurrentRound` | 現在ラウンド（「今ここ」）。未開始を表現する（phase5申し送り1・phase7申し送り2の決定） | `NOT_STARTED`（静的定数）、`of(n: number, roundCount: number): CurrentRound`（0=未開始、1〜roundCountの整数のみ許可）、`isNotStarted(): boolean`、`roundNumber(): RoundNumber \| null`、`toInt(): number`（DB保存用。未開始=0）、`next(roundCount): CurrentRound`、`previous(): CurrentRound`、`canGoNext(roundCount)`、`canGoPrevious()` | 0〜roundCount。`next` は最終ラウンドで `RoundOutOfRangeError`、`previous` は未開始で同例外。未開始の次は1（試合表が空=roundCount0のとき `next` は不可） |
| `CourtId` | コート識別子 | `parse(raw: string): Result<CourtId, ValidationIssue>`（NFKC・大文字化後に `A`〜`F`）、`of`、`all(): CourtId[]`、`upTo(courtCount: number): CourtId[]`、`letter: string`、`index: number`（A=0）、`isWithin(courtCount): boolean`、`compareTo` | A〜Fのいずれか |
| `RoundSchedule` | ラウンドの開始時刻の算出（UR-010） | `of(settings: EventSettings)`、`startTimeOf(round: RoundNumber): TimeOfDay`（= 開始時刻 + (n−1)×試合の長さ）、`timesFor(roundCount: number): TimeOfDay[]`（設定画面の時刻プレビュー用。A-SETTINGS） | 純粋計算。例: 19:25・8分→R1 19:25 / R2 19:33 / R3 19:41 |

### 枠・ペア・名簿系

| クラス | 役割 | 主な公開メソッド / プロパティ | 不変条件・備考 |
|---|---|---|---|
| `Slot` | 試合の1枠（名前あり or OPEN）。編集の単位（phase5申し送り2の決定） | `named(name: PlayerName): Slot`、`open(): Slot`、`isOpen(): boolean`、`name(): PlayerName \| null`、`equals` | Named または Open のどちらか一方。判別共用体の内部表現（`kind: 'Named' \| 'Open'`） |
| `SlotPosition` | 1試合内の枠の位置 | `of(n: 0\|1\|2\|3)`、`PAIR1_FIRST=0`/`PAIR1_SECOND=1`/`PAIR2_FIRST=2`/`PAIR2_SECOND=3`、`pairIndex(): 1 \| 2`、`partner(): SlotPosition`（同じペアのもう一方） | 0〜3 |
| `SlotRef` | 枠の特定（ラウンド・コート・位置） | `of(round: RoundNumber, court: CourtId, position: SlotPosition)`、各プロパティ、`equals` | 3要素とも必須 |
| `Pair` | 2枠からなるペア | `of(first: Slot, second: Slot)`、`slots(): [Slot, Slot]`、`names(): PlayerName[]`（名前ありのみ）、`isFullyOpen(): boolean`、`withSlot(index: 0\|1, slot: Slot): Pair` | 常に2枠。ペアセルが `OPEN` の取込は2枠ともOPEN（phase5申し送り2）。片方だけOPENも許容（申し送り3） |
| `Roster` | 名簿（チームを分けない1つの一覧）と、欠席者の記録（変更WF 202612021415） | `of(members: PlayerName[], absent: AbsentEntry[] = []): Roster`（検証済みの値から。`DomainValidationError`〔`field: 'members' | 'absent'`〕: 重複・100名超過・欠席者が members に無い）、`fromStoredTeams(team1, team2, absent = [])`（旧形〔チーム別〕の保存値から。team1 の後ろに team2 をつなげる。get_snapshot の旧形互換と既存イベント用）、`EMPTY`、`MAX_MEMBERS = 100`（公開定数）、`members`、`absent`、`allNames()`（全員。欠席者を含む。保存順）、`contains(name)`、`activeAt(round): PlayerName[]`（そのラウンドで欠席でない人。名簿順）、`isAbsentAt(name, round): boolean`、`absentFromRoundOf(name): RoundNumber \| null`、`isEmpty()`、`size()`。`parse`・`teamOf`・`team1`・`team2` は削除 | 名前は一意、全体100名以内。欠席者の名前は members に含まれ重複しない。欠席開始ラウンドは 1〜30 |
| `AbsentEntry` | 欠席者1人分の記録（変更WF 202612021415。名前と、そのラウンド以降は欠席という開始ラウンド） | `of(name: PlayerName, fromRound: RoundNumber)`、`isAbsentAt(round): boolean`（`round.value >= fromRound.value`）、`equals`、`name`、`fromRound` | 不変。保存は roster_members.absent_from_round（infra-interface-design.md） |
| `RawMatchRow` | 取込ファイル1行の未検証データ（パーサーの出力） | `rowNumber: number`（ファイル内の行番号。ヘッダー行を1とする）、`round: string`、`court: string`、`pair1: string`、`pair2: string` | 検証前の文字列のみを持つ。検証は `MatchTableImportValidator` が行う |

## 結果の値オブジェクト（問い合わせの戻り値）

| クラス | 役割 | 構成 |
|---|---|---|
| `ParticipantRound` | 1人の参加者の1ラウンド分の予定（NextMatchResult の部品） | `round: RoundNumber`、`startTime: TimeOfDay`、`kind: 'Match' \| 'Rest' \| 'Absent'`（Absent は変更WF 202612021415 D-080 で追加。欠席のラウンド。Rest と同じ形）、（`Match`のとき）`court: CourtId`、`partner: Slot`（OPENなら「OPEN」）、`opponents: [Slot, Slot]` |
| `NextMatchResult` | 次の試合・休憩の判定結果（UC-001・002・004、gui-design.md 2.2の判定表） | `status: 'NotInTable' \| 'Waiting' \| 'Playing' \| 'Resting' \| 'Finished'`、`current: ParticipantRound \| null`（`Playing`/`Resting` のとき現在ラウンドの予定）、`next: ParticipantRound \| null`（次に出場するラウンド。無ければnull）、`upcoming: ParticipantRound[]`（「この後の予定」。現在ラウンド以降を時刻順。未開始は全ラウンド） |
| `RoundOverview` | 1ラウンド分の全コート表示用データ（V-ROUND〔旧 V-ALL〕・過去イベント閲覧・A-PROGRESS/A-EDITの表示。UC-005・027） | `round: RoundNumber`、`startTime: TimeOfDay`、`isCurrent: boolean`、`matches: MatchOverview[]`（`court`、`pair1: [Slot, Slot]`、`pair2: [Slot, Slot]`）、`restPlayers: PlayerName[]` |
| `ImportIssue` | 取込検証の指摘1件 | `rowNumber: number \| null`、`column: 'ラウンド' \| 'コート' \| 'ペア1' \| 'ペア2' \| null`、`code`（下表）、`params?` |
| `MatchTableImportReport` | 取込検証結果（UC-015） | `errors: ImportIssue[]`、`warnings: ImportIssue[]`、`summary: {rowCount, roundCount, usedCourtCount, rosterCount}`（rosterCount は出場者の人数。数えられないときは 0）、`matchTable: MatchTable \| null`（エラーが0件のときのみ生成）、`canImport(): boolean`（errors が0件かつ matchTable あり） |
| `EventSummary` | イベント一覧の1行（A-EVENTS） | `id`、`name`、`updatedAt: Date`、`matchTableUpdatedAt: Date \| null`、`roundCount: number`、`isCurrent: boolean` |
| `EventSnapshot` | 同一時点で整合して読み取ったイベント＋試合表（読み取りの単位） | `event: Event`、`matchTable: MatchTable \| null`（試合表が未取込ならnull）、`roundCount(): number`（試合表なしは0）、`schedule(): RoundSchedule`、`restPlayersOf(round)`（`matchTable` が無ければ `roster.activeAt(round)`、あれば `matchTable.restPlayersOf(round, roster)`。欠席者は除かれる） |
| `OpenPropagationPlan` | OPEN の伝播の計画（変更WF 202612021415。保存の前に「OPEN になる枠の一覧」を計算する値。保存の正は DB の新RPCの結果） | `of(table: MatchTable, origin: SlotRef): OpenPropagationPlan`（起点の枠が無ければ `SlotNotFoundError`）、`originalName: PlayerName \| null`（起点が OPEN なら null＝変更なしの計画）、`slots: SlotRef[]`（OPEN になる枠。ラウンド・コート・位置の昇順。起点を含む）、`absentFromRound: RoundNumber \| null`（表示用の目安。確定値は RPC の結果＝すでに欠席記録があれば小さい方）、`isNoChange()`、`slotCount()`、`roundsAffected()` | 起点のラウンド以降で、起点と同じ名前が入っている枠をすべて含める。別の名前に置き換え済みの枠・すでに OPEN の枠・起点より前のラウンドは含めない。休憩で出ていないラウンドは何も含めず、エラーにしない |
| `RenamePlan` | 名前変更の計画（変更WF 202612042124。保存の前に「変更される枠・名簿の追加と除外・欠席の記録・拒否の理由」を計算する値。保存と結果の正は DB の `admin_rename_member`。外部依存なし） | `countsOf(table, origin): { fromRoundCount, allCount } \| null`（静的。起点が OPEN なら null。起点を含む件数）、`of(table, roster, origin, newName, scope: RenameScope): RenamePlan`（静的。起点の枠が無ければ `SlotNotFoundError`）、`originalName: PlayerName \| null`、`scope`（有効な範囲。起点が OPEN なら `SLOT`。変更なしの計画は渡された範囲）、`slots: SlotRef[]`（ラウンド・コート・位置の昇順。起点を含む。変更なしは空）、`rosterAdds`、`rosterRemovesOriginal`、`recordsAbsence`、`absentFromRound`、`rejection: RenameRejection \| null`、`isNoChange()` | `RenameScope = 'SLOT' \| 'FROM_ROUND' \| 'ALL'`。`RenameRejection = NAME_ALREADY_IN_ROUND{name, rounds} \| NAME_ABSENT_IN_ROUND{name, rounds} \| ROSTER_FULL`。拒否は `FROM_ROUND`・`ALL` の重複・欠席と、全範囲の名簿上限。名簿が空のときは追加・除外・欠席の記録をしない（D-C02）。拒否のときの `slots` と名簿・欠席の項目は参考値 |

`ImportIssue.code` の一覧:

| 区分 | code | 意味・発生条件 |
|---|---|---|
| エラー（取込不可） | `ENCODING_SUSPECT` | 文字化けの疑い（パーサーが出力。UC-015 AF-2） |
| エラー | `MISSING_COLUMN` | 必須列（ラウンド・コート・ペア1・ペア2）の欠落。`params.column` に列名（パーサーが出力。回復不能。UC-015 AF-3） |
| エラー | `FILE_TOO_LARGE` | ファイルが上限（1MB）を超える（パーサーが出力） |
| エラー | `FILE_UNSUPPORTED` | 拡張子が `.csv`/`.xlsx` 以外、または内容が壊れていて読めない（パーサーが出力） |
| エラー | `EMPTY_FILE` | データ行が0件 |
| エラー | `ROUND_INVALID` | ラウンドが1以上の整数でない |
| エラー | `ROUND_TOO_LARGE` | ラウンドが30を超える |
| エラー | `ROUND_MISSING` | 1〜最大ラウンドに試合が1件も無いラウンドがある（欠番）。`params.round` |
| エラー | `COURT_INVALID` | コートが A〜F でない |
| エラー | `COURT_OVER_LIMIT` | コートが設定のコート数を超える。`params.courtCount` |
| エラー | `COURT_DUPLICATE` | 同一ラウンドで同じコートが複数行ある |
| エラー | `PAIR_NOT_TWO_NAMES` | ペアセルを区切って2名（または `OPEN`）にならない |
| エラー | `NAME_INVALID` | 名前が制約違反（長さ・禁止文字・予約語）。`params.reason`（`TOO_LONG`/`INVALID_CHAR`/`REQUIRED`） |
| エラー | `ROSTER_TOO_LARGE` | 出場者（名簿に入る人）が上限（100名）を超える（変更WF 202612021415 で追加）。`params: { count, max }`、`rowNumber`・`column` は null |
| 警告 | `NAME_DUPLICATE_IN_ROUND` | 同一ラウンドに同じ名前が複数ある |

## エンティティ

### `Match`（エンティティ。MatchTable の内部。外部から直接参照しない）

- 役割: 1ラウンド・1コートの1試合（ペア1とペア2）。
- 識別: `(round, court)`。同じ `MatchTable` 内で一意。
- プロパティ（読み取り専用）: `round: RoundNumber`、`court: CourtId`、`pair1: Pair`、`pair2: Pair`。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `of` | `(round, court, pair1, pair2)` | `Match` | 生成 | なし | なし |
| `slotAt` | `(position: SlotPosition)` | `Slot` | 位置の枠を返す | なし | なし |
| `withSlot` | `(position: SlotPosition, slot: Slot)` | `Match` | 位置の枠を差し替えた新しい `Match` を返す | なし | なし |
| `participants` | `()` | `PlayerName[]` | 名前あり枠の名前（重複除去）を返す | なし | なし |
| `includes` | `(name: PlayerName)` | `boolean` | 名前あり枠に名前があるか | なし | なし |

- 不変条件: 4枠すべてが存在する（`Pair` が常に2枠）。

### `Event`（集約ルート）

- 役割: イベント（交流戦1回分）の識別・名称・チーム名・設定・名簿・現在ラウンドを保持し、その変更ルールを持つ。試合表（`MatchTable`）は別の集約で、IDでのみ関連づく。
- 識別: `id: EventId`。
- プロパティ（読み取り専用）: `id`、`name: EventName`、`teamNames: TeamNames`、`settings: EventSettings`、`roster: Roster`、`currentRound: CurrentRound`、`revision: number`（サーバー採番の版数。UR-006の変更検知）、`updatedAt: Date`（イベントのいずれかの変更時刻）、`matchTableUpdatedAt: Date \| null`（試合表の最終更新時刻。UR-007の「試合表更新」。試合表が未取込ならnull）。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `restore` | `(props)`（静的） | `Event` | 永続化された状態からの再構成（リポジトリ専用） | なし | `DomainValidationError`（不整合データ） |
| `rename` | `(name: EventName)` | `Event` | イベント名を変更 | なし | なし |
| `changeTeamNames` | `(teamNames: TeamNames)` | `Event` | チーム名を変更 | なし | なし |
| `changeSettings` | `(settings: EventSettings, highestUsedCourt: CourtId \| null)` | `Event` | 設定を変更。使用中のコート（試合表で使われている最大のコート）が新しいコート数に収まらない場合は拒否（UC-023 AF-1） | なし | `CourtInUseError` |
| `replaceRoster` | `(roster: Roster)` | `Event` | 名簿を置き換える | なし | なし |
| `switchRound` | `(target: CurrentRound, roundCount: number)` | `Event` | 現在ラウンドを切り替える。範囲は 未開始〜`roundCount` | なし | `RoundOutOfRangeError` |
| `nextRound` / `previousRound` | `(roundCount)` / `()` | `Event` | ±1の切替。端では例外 | なし | `RoundOutOfRangeError` |
| `isRosterMember` | `(name: PlayerName)` | `boolean` | 名簿に含まれるか（警告判定用） | なし | なし |

- 不変条件: 現在ラウンドは常に 0（未開始）以上。コート数は設定の範囲内。名簿内に重複名なし。revision・updatedAtはサーバーのみが進める（ドメイン操作では変更しない）。
- テスト観点: 範囲外切替・端での前後切替・コート数縮小の拒否を、モックなしで入力→期待出力で検証できる純粋ロジック。

### `MatchTable`（集約ルート）

- 役割: 1イベントの全試合（`Match` の集合）を持ち、枠の編集ルール・休憩者の算出・出場者の問い合わせを提供する（UR-011・UR-017）。
- 識別: `eventId: EventId`（1イベントに高々1つ）。
- 集約境界: `Match`・`Pair`・`Slot` はこの集約の内部。外部は `MatchTable` のメソッドだけを通して枠を読み書きする。1回のRPC（置換・1枠更新）が1トランザクションに対応する。
- プロパティ: `eventId`、`matches: readonly Match[]`（ラウンド昇順・コートA〜F昇順に整列）。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `create` | `(eventId: EventId, matches: Match[])`（静的） | `MatchTable` | 不変条件を検証して生成。取込検証・リポジトリ復元で使う | なし | `DomainValidationError`（ラウンドが1から連続でない・30超・同一ラウンドでコート重複・0件） |
| `roundCount` | `()` | `number` | 最大ラウンド番号 | なし | なし |
| `matchesOf` | `(round: RoundNumber)` | `Match[]` | そのラウンドの試合（コート順） | なし | なし |
| `highestUsedCourt` | `()` | `CourtId \| null` | 使用中の最大コート（`Event.changeSettings` に渡す） | なし | なし |
| `participantsOf` | `(round: RoundNumber)` | `PlayerName[]` | そのラウンドの出場者（名前あり枠。OPENに割り当てた名前を含む。重複除去） | なし | なし |
| `restPlayersOf` | `(round: RoundNumber, roster: Roster)` | `PlayerName[]` | 休憩者＝名簿のそのラウンドの欠席でない人（`roster.activeAt(round)`）−そのラウンドの出場者。名簿順（UR-011。欠席者は除く）。保存しない算出値 | なし | なし |
| `appears` | `(name: PlayerName)` | `boolean` | 試合表のいずれかの枠に名前があるか（UR-003） | なし | なし |
| `slotRefsOf` | `(name: PlayerName)` | `SlotRef[]` | 名前が入っている枠を、ラウンド・コート・位置の昇順で返す。無ければ空配列（`RenamePlan` が使う。変更WF 202612042124） | なし | なし |
| `slotAt` | `(ref: SlotRef)` | `Slot` | 枠を返す | なし | `SlotNotFoundError` |
| `renameSlot` | `(ref: SlotRef, name: PlayerName)` | `MatchTable` | 枠の名前を変更（名前ありでもOPENでも可。UC-022）。名簿外の名前は呼び出し側で警告（ここでは拒否しない） | なし | `SlotNotFoundError` |
| `openSlot` | `(ref: SlotRef)` | `MatchTable` | 枠をOPENにする（UC-020）。すでにOPENなら同じ内容を返す（冪等） | なし | `SlotNotFoundError` |
| `assignRestPlayer` | `(ref: SlotRef, name: PlayerName, roster: Roster)` | `MatchTable` | OPEN枠に休憩者を割り当てる（UC-021）。割当後はそのラウンドの出場者として扱われる。欠席者は休憩者から除かれるため、割り当てようとすると `NotRestPlayerError` | なし | `SlotNotFoundError`、`SlotNotOpenError`、`NotRestPlayerError` |

- 不変条件: ラウンドは1から欠番なく連続、同一ラウンドでコートは重複しない、`SlotRef` は存在する枠のみ。
- 設計判断（AI判断）: 同名の重複出場は拒否しない（警告のみ。「共通の制約値」参照）。理由: 当日の運営が一時的に重複させる場合に保存を止めない。休憩者は集合演算のため重複があっても破綻しない。
- テスト観点: 休憩者の算出（OPEN割当前後）・枠編集の各例外・名簿が空のとき・同名重複を、実データ（実CSV行から作った試合表）で検証する。

## 集約の境界

| 集約 | ルート | 内部オブジェクト | 参照方式 | 整合性の単位（1トランザクション＝1RPC） |
|---|---|---|---|---|
| イベント集約 | `Event` | `EventSettings`・`Roster`（欠席者の記録を含む）・`CurrentRound`・`TeamNames`・`EventName`（値オブジェクト） | `EventId` | 設定保存・現在ラウンド切替・イベント名/チーム名変更（名簿保存は変更WF 202612021415 で削除。名簿は値オブジェクトとして保持するが、運営が単独で保存する操作は無い） |
| 試合表集約 | `MatchTable` | `Match`・`Pair`・`Slot` | `eventId: EventId`（Eventをオブジェクトで持たない） | 取込置換・1枠の変更（名前変更/休憩者割当）・OPEN化（起点以降の同名の枠をまとめて変更） |
| 集約をまたぐ操作 | — | — | — | **取込**（試合表の置換＋名簿・欠席者の再作成）と **OPEN の伝播**（試合表の枠の変更＋欠席者の記録）は `MatchTable` と `Event`（名簿）をまたぐ。1つの RPC（admin_import_match_table・admin_open_slot_from_round・admin_restore_open_slots）が1トランザクションで行い、整合性（途中までの反映を見せない）は DB が担う。ドメイン側にサガ・ドメインイベントは導入しない（変更WF 202612021415） |

- 1集約あたりのエンティティ数: Event は内部エンティティなし。MatchTable は最大 30ラウンド×6コート=180 の `Match`（目安の3〜5個を超えるが、1試合表が1回の置換・全件表示の単位であり、分割すると取込の原子性（UC-035）を保てないため意図的に1集約とする。AI判断）。
- 集約をまたぐルール（現在ラウンドは試合表のラウンド数以下／コート数は使用中コート以上）は、アプリケーション層が `MatchTable.roundCount()`・`highestUsedCourt()` を引数としてEvent側の操作に渡して検証し、サーバー側RPCも同じ条件を再検証する（トランザクション整合）。ドメインイベント・サガは導入しない（YAGNI）。

## ドメインサービス

### `NextMatchFinder`

- 役割: 選んだ名前の次の試合・休憩・今日の終了・未登録を判定する（UC-001・002・004。gui-design.md 2.2の判定表）。複数のエンティティ（`Event`＋`MatchTable`）にまたがる判定のため、サービスとする。
- 依存: なし（引数のみ。コンストラクタ引数なし。状態を持たない）。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `find` | `(snapshot: EventSnapshot, name: PlayerName)` | `NextMatchResult` | 下表の判定を行う | なし | なし |
| `scheduleOf` | `(snapshot: EventSnapshot, name: PlayerName)` | `ParticipantRound[]` | その名前の、ラウンド1〜最終ラウンドの予定をラウンド順に返す（変更WF 202612041255 で追加。閲覧ページの自分の試合で前のラウンドへも移れるようにするため）。試合表なし・名前が試合表のどこにも無いときは空配列。1ラウンド分の判定は既存の非公開メソッド `participantRound`（`find` と同じ）を使う | なし | なし |

判定規則（`n` = 現在ラウンド。`play(r)` = ラウンドrの出場者に名前がある。OPENに割り当てられた名前は出場者）:

| 条件 | status | current | next | upcoming |
|---|---|---|---|---|
| 試合表なし、または名前がどの枠にも無い（`!appears`） | `NotInTable`（警告「このイベントの試合表に名前がありません（欠席または未登録）」。UR-003） | null | null | 空 |
| 未開始（n=0）で名前が試合表にある | `Waiting` | null | 最初に出場するラウンド | 全ラウンド |
| n≥1 かつ play(n) | `Playing` | ラウンドnの試合 | n+1以降で最初の出場ラウンド（なければnull＝以降出場なし） | nから最終まで |
| n≥1 かつ !play(n) かつ n以降に出場あり | `Resting` | ラウンドnの休憩 | n+1以降で最初の出場ラウンド | nから最終まで |
| n≥1 かつ !play(n) かつ以降の出場なし | `Finished`（「今日の試合は終了しました」） | ラウンドnの休憩 | null | nから最終まで |

- 備考（AI判断）: 名簿に居るが試合表のどこにも出ない人は `NotInTable` とする（gui-design.md 2.2「試合表のどこにも名前なし→警告」に厳密に従う。「休憩のみ」を別扱いしない）。
- 欠席者の扱い（変更WF 202612021415 D-080）: 1ラウンド分の予定（`participantRound`）は、そのラウンドの出場者なら `Match`（欠席の記録があっても出場している以上は `Match`）、出場者でなく `snapshot.event.roster.isAbsentAt(name, round)` が真なら `Absent`、それ以外は `Rest`。判定（status）の分岐は変えない。試合表のどこにも名前が無い人（全ラウンド欠席を含む）は `NotInTable`。欠席開始以降に出場が無ければ `Finished`（未開始なら `Waiting`）。現在ラウンドが欠席で後のラウンドに出場があれば `Resting`（current は `Absent`）。`upcoming` には欠席のラウンドを `Absent` として含める。欠席の記録が無い人の結果は従来と同じ。
- `scheduleOf` の規則（変更WF 202612041255）: `table === null` または `!table.appears(name)` なら空配列。それ以外は、ラウンド1〜`roundCount` について、そのラウンドの出場者（`table.participantsOf`。OPEN に割り当てられた名前を含む）に名前があれば `Match`（コート・パートナー・相手）、無くて `roster.isAbsentAt(name, round)` が真なら `Absent`、それ以外は `Rest`（`participantRound` に委ねる。`find` のコードは変えない。判定の重なりは出場判定の1行だけ）。**`find` との整合の不変条件**: `find(...).status !== 'NotInTable'` のとき、現在ラウンド n（1以上）では `find(...).upcoming` は `scheduleOf(...).slice(n - 1)` と等しく、未開始（n=0）では全体と等しい（試験で確かめる）。戻り値の長さは `roundCount`（空配列のときは 0）、i 番目の要素の `round.value` は i+1。計算量はラウンド数（最大30）×コート数（最大6）で、同期ごとの描画で呼んでよい大きさ。
- `scheduleOf` のテスト観点: 標準の試合表（3ラウンド×2コート・OPEN あり）の全員、休憩（Rest）、欠席開始以降（Absent。開始より前の休憩は Rest のまま）、OPEN に割り当てられた休憩者（Match）、試合表のどこにも名前が無い人（空）、試合表なし（空）、`find` との整合の不変条件（現在ラウンド 0〜最終の各値で）、`find` の既存の試験が変わらず通ること。
- テスト観点: 5状態×未開始/途中/最終ラウンド、OPEN割当後の出場扱い、パートナーOPEN表示を、実CSV由来の試合表で検証する。

### `RoundOverviewBuilder`

- 役割: 全ラウンド・全コートの表示用データ（時刻・休憩者を含む）を組み立てる（UC-005・027、A-PROGRESS/A-EDITの表示）。閲覧と運営で同じ結果を保証するため（UR-010・011）、ドメインに置く。
- 依存: なし。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `build` | `(snapshot: EventSnapshot)` | `RoundOverview[]` | 各ラウンドについて `RoundSchedule.startTimeOf`・`matchesOf`・`restPlayersOf` を合成する。`isCurrent` は `Event.currentRound` と一致するラウンド | なし | なし |
| `buildRound` | `(snapshot, round: RoundNumber)` | `RoundOverview` | 1ラウンド分（A-EDITの選択ラウンド） | なし | `RoundOutOfRangeError`（範囲外ラウンド） |

### `MatchTableImportValidator`

- 役割: 取込ファイルの行（`RawMatchRow[]`）を検証し、エラー・警告・サマリと（エラーなしのとき）`MatchTable` を返す（UC-014・015）。
- 依存: なし。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `validate` | `(eventId: EventId, rows: RawMatchRow[], settings: EventSettings)`（名簿の引数は変更WF 202612021415 で削除） | `MatchTableImportReport` | 下記の手順で全行を検証し、検出した全指摘を1回で返す（最初の1件で止めない） | なし | なし（不正データは例外ではなくレポートで返す） |

検証手順:
1. 0行なら `EMPTY_FILE`。
2. 各行: ラウンドをNFKC正規化して1以上の整数か（`ROUND_INVALID`）、30以下か（`ROUND_TOO_LARGE`）。コートを `CourtId.parse`（`COURT_INVALID`）し、`settings.courtCount` 以内か（`COURT_OVER_LIMIT`）。
3. ペアセル: NFKC正規化し、区切り文字（`・` `/` `,` `、`）で分割して空要素を除く。トークンが `OPEN`（大文字小文字・全角半角を区別しない）のみなら2枠OPEN。2トークンなら各トークンが `OPEN` ならOPEN枠、そうでなければ `PlayerName.parse`（`NAME_INVALID`）。1トークンまたは3トークン以上は `PAIR_NOT_TWO_NAMES`。
4. 同一ラウンド・同一コートの重複行を `COURT_DUPLICATE`。ラウンド1〜最大ラウンドに試合が無いラウンドを `ROUND_MISSING`。
5. 同一ラウンドの同名重複を `NAME_DUPLICATE_IN_ROUND`（警告）。（名簿照合 `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` は変更WF 202612021415 で削除。名簿は同じ試合表から作るため取込時に起こらない）
6. 完全に解析できた全行（`isComplete`）から `Match` を作り、`RosterExtractor.extract` の件数が `Roster.MAX_MEMBERS`（100）を超えるとき、エラー `ROSTER_TOO_LARGE`（`rowNumber: null`・`column: null`・`params: { count, max }`）を1件追加する（他のエラーがあっても行う。このとき `matchTable` は null）。`summary.rosterCount` に人数を設定する（解析できた行が無ければ 0）。
7. エラーが0件なら `MatchTable.create` で生成して `matchTable` に設定する。
- 依存: `RosterExtractor`（コンストラクタ引数。既定値 `new RosterExtractor()` あり。既存の `new MatchTableImportValidator()` の呼び出しはそのまま動く）。
- テスト観点: gui-design.md の例文（「3行目: コート番号が不正です」）に対応するエラーの行番号・列名、区切り文字5種、`OPEN` の表記揺れ（`open`・`ＯＰＥＮ`）、100名ちょうど/101名、名簿照合の警告が出ないこと、エラーがあっても上限判定が働くこと、`rosterCount` を、実際のExcel由来のCSV行で検証する。

### `RosterExtractor`（変更WF 202612021415 で新規）

- 役割: 試合表の試合から、出場者の名前の一覧（名簿の元）を作る。状態を持たない。依存: なし。
- `extract(matches: readonly Match[]): PlayerName[]`: 試合を、ラウンド昇順→コート昇順に整列（入力が順不同でも同じ結果）し、各試合の枠を ペア1の1人目→ペア1の2人目→ペア2の1人目→ペア2の2人目の順に走査する。OPEN を除き、名前（`PlayerName.key`＝正規化済みの値の完全一致）が同じものは最初の1回だけを残す。人数の上限は検証しない（呼び出し側が `Roster.MAX_MEMBERS` と比べる）。
- 使い方: ①取込検証（`MatchTableImportValidator`）が上限超過を検出する。②取込プレビューの「出場者◯名」。③保存の正は DB の新RPC（`admin_import_match_table`）で、同じ規則（同じ並び・完全一致の重複排除）で名簿を作り、結果が一致することを統合試験で確認する。
- 独立クラスにする理由: 取込検証が `MatchTable` を作る前（エラーのある行を含む段階）の `Match[]` に対しても上限を判定する必要があるため。

## リポジトリインターフェース（ポート）

ドメイン層に定義し、実装はインフラ層（shared-logic）。メソッドシグネチャと契約（事前条件・事後条件）。全メソッドは失敗時に `DataAccessError` を送出する（Promise reject）。

### `EventRepository`

| メソッド | 引数 | 戻り値 | 契約 |
|---|---|---|---|
| `loadCurrent` | `()` | `Promise<EventSnapshot \| null>` | 参加者向けに選択された現在イベント（UR-014）の、イベント・名簿・試合表を**同一時点で整合して**読み取る。現在イベントが未選択ならnull。試合表が無ければ `matchTable=null`（phase9: `get_snapshot` RPC 1回） |
| `loadById` | `(id: EventId)` | `Promise<EventSnapshot \| null>` | 指定イベントの整合した読み取り（運営の編集対象・過去イベント閲覧 UC-027）。存在しなければnull |
| `listSummaries` | `()` | `Promise<EventSummary[]>` | 全イベントの一覧（更新の新しい順）。現在イベントに `isCurrent=true` |

### `MatchTableRepository`

| メソッド | 引数 | 戻り値 | 契約 |
|---|---|---|---|
| `findByEventId` | `(eventId: EventId)` | `Promise<MatchTable \| null>` | 試合表のみの読み取り。取込上書き直前に「上書き前の試合表」を最新で取得する用途（UC-016 Undo）。試合表が未取込ならnull |

> 設計メモ（phase7確定のポート3種は変更せず、EventRepository の戻り値を `EventSnapshot`（値オブジェクト）とした）: 取得を別々の呼び出しにするとイベントと試合表で版が食い違う「読み取りのずれ」が起こり得るため、整合読み取りをEventRepositoryの責務とした（AI判断）。MatchTableRepository は試合表のみが必要な箇所に限定して残す。

### `EventChangeNotifier`

| メソッド | 引数 | 戻り値 | 契約 |
|---|---|---|---|
| `start` | `(listener: EventChangeListener)` | `Unsubscribe`（`() => void`） | 購読を開始する。`listener.onChange(signal)` を変更のたびに、`listener.onConnectionChange(state)` を接続状態の変化のたびに呼ぶ。切断時の再接続は実装（インフラ層）が自動で行い、再接続後に `Connected` を通知する。戻り値の関数で購読を解除する（二重解除は無害） |
| `connectionState` | `()` | `ConnectionState` | 現在の接続状態（`'Connecting' \| 'Connected' \| 'Disconnected'`） |

- `EventChangeListener`: `{ onChange(signal: ChangeSignal): void; onConnectionChange(state: ConnectionState): void }`。`Unsubscribe = () => void`。リスナーの例外は通知側（インフラ）が捕捉し、他のリスナー・購読を止めない。
- `ChangeSignal`: `{ kind: 'EventUpdated'; eventId: EventId; revision: number } \| { kind: 'CurrentEventChanged'; eventId: EventId \| null }`。ペイロードは再取得の契機にのみ使い、データ本体は必ずリポジトリから再取得する（Realtimeメッセージの内容を表示に使わない。revision方式）。

## ユビキタス言語との整合（phase7申し送り6の実施結果）

ubiquitous-language.md の用語・型名を本書のクラス名・メソッド名と突き合わせ、更新した（更新内容は ubiquitous-language.md 末尾の「phase8での詳細化」を参照）。技術的命名（~Manager・~Data・~Info・~Helper）は本層に存在しない。

## ドメイン設計の品質基準チェック

| 基準 | 結果 |
|---|---|
| ドメインモデル貧血症の防止 | `Event`・`MatchTable`・値オブジェクトがルール（範囲検証・休憩者算出・枠編集・コート整合）を自身のメソッドで持つ。getter/setterのみのクラスは無い（`RawMatchRow`・`ImportIssue`・`ValidationIssue` は入力・結果の転送用データであり、ルールを持たない値の入れ物として意図的に素のデータ型とする） |
| インフラ浸食の防止 | DB型・ORM制約・supabase-js・DOM・ブラウザ保存領域・ライブラリへの `import` なし。ポートの引数・戻り値はドメイン型のみ（エラーも `DataAccessError` に抽象化）。時刻・乱数を読まない（`TimeOfDay`・`Date` は値として受け取る） |
| テスタビリティ | 全メソッドが外部依存なしの純粋ロジック。スタブ・ダミー不要。実データ（実CSV行）で単体テストする |
| 集約の境界 | 上記「集約の境界」。集約間はID参照 |
| 例外 | ドメイン固有の例外クラスを定義済み。値の不備は `Result` または `DomainValidationError` |
| ユビキタス言語 | ubiquitous-language.md と一致 |

## 実装WFでの設計同期（フェーズ1・タスク13〜51。design-sync Phase 4 の記録）

> ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、AIが安全側で判断し、設計の確定事項（クラス構成・ルール・制約値）は変更せず、実装上必要になった詳細（型・補助型・生成口・命名の衝突回避）だけを追記した。分類はすべて「軽微（1クラス以内）」。

| # | 対象 | 同期内容 | 理由 |
|---|---|---|---|
| 1 | `NotRestPlayerError` | 保持情報の `name` を `playerName` に変更（上の例外表にも反映済み） | `Error.name`（文字列）と型が衝突するため |
| 2 | `RoundOutOfRangeError` | `roundCount: number \| null`（上の例外表にも反映済み） | `CurrentRound.previous()` は上限を持たず、未開始より前へ戻る場合は上限が無関係なため |
| 3 | `DomainError` | コンストラクタ `(code, message, options?)`。`name` はクラス名を設定する。`DataAccessError` は `(kind, message, cause?)` で `cause` を標準の `Error.cause` に保持する | 設計は保持情報のみを定めていたため。実装の詳細を確定 |
| 4 | `RoundNumber` | 静的定数 `MAX = 30` を追加 | 「共通の制約値」の最大30ラウンドを取込検証・表示で共有するため |
| 5 | `SlotPosition` | プロパティ `index: 0\|1\|2\|3` と型 `SlotIndex` を追加 | `of(n)` の対となる読み取り口が設計に無かったため |
| 6 | `CurrentRound.of(n, roundCount)` | 整数でない・負は `DomainValidationError`、`roundCount` 超過は `RoundOutOfRangeError` | 設計は「0〜roundCount の整数のみ許可」までで例外の種別が未記載だったため |
| 7 | `TimeOfDay.parse` | 戻り値を `Result<TimeOfDay, ValidationIssue>`（欄名は `time`）とする。秒は検証のみで保持しない。NFKC・空白除去を行う | 設計は引数のみ記載。`EventSettings.parse` が欄名 `startTime` に付け替えて集約する |
| 8 | `EventSettings.of` | `(startTime: TimeOfDay, matchMinutes: number, courtCount: number)`。違反は `DomainValidationError`。`parse` の入力型を `RawEventSettings` として公開 | 設計は `of` の引数が未記載だったため |
| 9 | `EventSnapshot` / `MatchTableImportReport` | 生成口を静的 `of(...)`（`MatchTableImportReport.of` は、エラーがあるのに `matchTable` がある場合 `DomainValidationError`）とする | 他の値オブジェクトの生成方式（`of`）と揃え、報告書の不変条件（エラー0件のときのみ試験表あり）を守るため |
| 10 | `Event` | `restore(props: EventProps)`。各値はプロパティ（getter）で読み取る。`restore` は版数（0以上の整数）と日時（有効な日時）を検証する | 設計は「不整合データ」の具体が未記載だったため |
| 11 | `MatchTable.create` の検査 | ラウンド欠番は `OUT_OF_RANGE`（`params.missingRound`）、コート重複は `DUPLICATE`（`params.round`・`court`）、0件は `REQUIRED` で報告する。ラウンド31以上の `Match` は `RoundNumber` の時点で作れない | 指摘コードの割当てを確定 |
| 12 | 結果の補助型 | `ValidationIssueCode`・`ValidationIssueParams`・`DataAccessErrorKind`・`NextMatchStatus`・`ImportColumn`・`ImportSummary`・`EventProps` を型名として公開 | 設計の表記（共用体）に名前を付けただけ |
| 13 | `PlayerName` の名前の正規化 | タブ・改行は空白として扱われ、連続空白と一緒に半角空白1つに畳まれる（禁止文字として拒否しない）。それ以外の制御文字・書式文字は拒否 | 「NFKC→前後空白除去→連続空白を畳む」を先に行う設計の帰結。名前の実害がないため許容 |
| 14 | `MatchTableImportValidator` の集計 | `summary.usedCourtCount` は使われているコートの種類数。ラウンド・コートが不正な行は `roundCount` に含めない | `usedCourtCount` の定義が設計に無かったため |
| 15 | `match-table-import-validator.ts` の長さ | 約250行（目安200行超）。列ごとの検証が同一パターンで並ぶためファイルは分割せず、program-structure.md のファイル構成を維持する | 分割はファイル構成の変更を伴うため |
| 16 | `Roster`・`AbsentEntry`・`RosterExtractor`・`OpenPropagationPlan` ほか（変更WF 202612021415 の設計同期） | 名簿をチーム別から1つの一覧＋欠席者へ。`Roster.parse`・`teamOf`・`team1`・`team2`・`MatchTable.namesNotIn` を削除。`ParticipantRound` に `Absent` を追加（D-080）。`MatchTableImportValidator.validate` から名簿の引数を削除し、`ROSTER_TOO_LARGE` を追加。詳細・before/after は changes/202612021415-ui-roster-open-propagation/delta-object-design.md・delta-design-roster-domain.md | 名簿の自動作成（REQ-C-004）・OPEN の伝播（REQ-C-005）・欠席者の表示（D-080） |
| 17 | `NextMatchFinder.scheduleOf`（変更WF 202612041255 の設計同期） | `scheduleOf(snapshot, name): ParticipantRound[]` を追加（追加のみ。`find`・`NextMatchResult`・`ParticipantRound` は不変）。詳細・before/after は changes/202612041255-viewer-round-navigation/delta-design-navigation-logic.md・delta-object-design.md | 閲覧ページの自分の試合で、現在より前のラウンドへも移れるようにするため（`find` の `upcoming` は現在ラウンド以降だけ） |
| 18 | `RenamePlan`・`RenameScope`・`RenameRejection`・`RenameScopeCounts`・`MatchTable.slotRefsOf`（変更WF 202612042124 の設計同期） | `RenamePlan` を追加（純粋な値オブジェクト。`countsOf`・`of`・`isNoChange`・`originalName`・`scope`・`slots`・`rosterAdds`・`rosterRemovesOriginal`・`recordsAbsence`・`absentFromRound`・`rejection`）。`MatchTable.slotRefsOf(name)` を追加（追加のみ。既存メソッドは不変）。実装で確定した補足: 変更なしの計画の `scope` は渡された範囲を持つ・拒否のときの名簿・欠席の項目は参考値・`isNoChange()` は `slots` が空で判定する（design-sync DS-1・DS-2）。TS の `RenamePlan` と DB の `admin_rename_member` が同じ規則を持つため、共通ケース表（C1〜C18）を `rename-plan.test.ts` と pgTAP 08 が同じ番号・期待値で検証する。詳細・before/after は changes/202612042124-rename-member-propagation/delta-design-domain-application.md A・B | 名前の変更の範囲選択と名簿・欠席の伝播（UR-041〜043） |
