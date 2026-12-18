# ドメイン層オブジェクト設計: shared-logic

> 本書は設計WFフェーズ8の内側処理1（domain-layer-object-designer-prompt.md, mode: phase8_domain, 対象成果物: shared-logic）の手順をオーケストレータが代行して作成した（サブエージェント起動不可の実行環境のため）。ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、判断はAIが安全側（堅実・ルール準拠・YAGNI）で行い、「AI判断」として理由を明記する。
> 配置先（確定はphase10）: `src/domain/`。型表記はTypeScript風（実装言語はTypeScript）。

## 設計方針

- DDD採用（軽量。layered-architecture.md の確定判定どおり）。戦術パターンは、エンティティ・値オブジェクト・集約・ドメインサービス・リポジトリIFのみを使う。ドメインイベント・Specification・汎用Factory・DIコンテナは導入しない。
- 集約は2つ: `Event`（イベントの識別・設定・名簿・現在ラウンド）と `MatchTable`（試合の集合）。集約間はIDで参照する（`MatchTable.eventId`）。
- ドメイン層は他の層・DOM・supabase-js・ブラウザ保存領域・ライブラリに依存しない。標準のTypeScript/JavaScript（`Intl`・`String.prototype.normalize`・`Date`を含む）のみを使う。現在時刻・乱数は読まない（時刻が必要な場面は引数で受け取る）。
- チーム対応（変更WF 202612071524-team-mode-redesign）: ドメインに `src/domain/team/`（`TeamId` ほか）を新設し、練習の集約を `PracticeSession`（練習会）から `PracticeRecord`（チームごとの連続した記録）へ置き換えた（末尾の「チーム・練習の記録」章）。交流戦のドメイン（`Event`・`MatchTable` ほか）はチームを知らない。チームの範囲はリポジトリ・ゲートウェイ・ポートの引数 `TeamId` で表す。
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
| 対抗チーム名（TeamName。交流戦の「チーム名」。チーム対応で呼称を変更。M-5） | 1〜20文字 | ヘッダー「チーム名 VS チーム名」に収まる長さ。新しい「チーム」（`Team`・`TeamId`。データを分ける単位）と区別するため、設計書上は「対抗チーム名」と呼ぶ（型・識別子・画面の文言は変更しない） |
| チームID（TeamId。変更WF 202612071524） | 3〜30文字・`[a-z0-9-]`・先頭末尾は英小文字か数字・予約語（34語）でない・作成後に変更不可 | 公開ページの URL（`?team=`）・QR に使う。DB の CHECK と同じ規則 |
| チーム表示名（TeamDisplayName。同） | 1〜20文字（禁止文字は他の名称と同じ） | 画面ヘッダーに出す。`TeamName`・`EventName` とは別の型（規則の変更が連動しないように。M-1） |
| 練習の結果（MatchResult。同） | 各ペア 0〜30 の整数。結果なし／結果あり（半入力なし。0対0は結果あり） | ドラムロールの範囲。DB の CHECK と同じ |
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
| `TeamName` | 対抗チーム名（交流戦の「チーム名」。新しい「チーム」〔`Team`〕と区別するための呼称。M-5） | `parse`、`of`、`value` | 1〜20文字・禁止文字 |
| `TeamNames` | 2つの対抗チームの名前 | `of(team1: TeamName, team2: TeamName)`、`team1`、`team2`、`label(): string`（`チーム名 VS チーム名`） | 2つとも必須。同名は許可（企画上の制約なし。AI判断・YAGNI） |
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
| `NextMatchResult` | 次の試合・休憩の判定結果（UC-001・002・004、gui-design.md 2.2の判定表） | `status: 'NotInTable' \| 'Waiting' \| 'Playing' \| 'Resting' \| 'Finished'`、`current: ParticipantRound \| null`（`Playing`/`Resting` のとき現在ラウンドの予定）、`next: ParticipantRound \| null`（次に出場するラウンド。無ければnull）、`base: ParticipantRound | null`（基準ラウンドの予定〔唯一の定義〕。`Waiting` は最初に出場するラウンド〔出場が無ければラウンド1〕、`Playing`/`Resting`/`Finished` は現在ラウンド、`NotInTable` は null。変更WF 202612181031）、`upcoming: ParticipantRound[]`（「この後の予定」。基準ラウンドより後を時刻順。基準ラウンドは含めない。変更WF 202612181031）。不変条件: `base !== null` のとき `upcoming` は `base.round.value` より大きいラウンドだけ |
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

| 条件 | status | current | next | base（変更WF 202612181031） | upcoming（基準ラウンドより後。変更WF 202612181031） |
|---|---|---|---|---|---|
| 試合表なし、または名前がどの枠にも無い（`!appears`） | `NotInTable`（警告「このイベントの試合表に名前がありません（欠席または未登録）」。UR-003） | null | null | null | 空 |
| 未開始（n=0）で名前が試合表にある | `Waiting` | null | 最初に出場するラウンド | 最初に出場するラウンド（出場が無ければラウンド1） | 基準の次から最終まで（基準より前の休憩は出ない） |
| n≥1 かつ play(n) | `Playing` | ラウンドnの試合 | n+1以降で最初の出場ラウンド（なければnull＝以降出場なし） | ラウンドnの試合 | n+1から最終まで |
| n≥1 かつ !play(n) かつ n以降に出場あり | `Resting` | ラウンドnの休憩 | n+1以降で最初の出場ラウンド | ラウンドnの休憩 | n+1から最終まで |
| n≥1 かつ !play(n) かつ以降の出場なし | `Finished`（「今日の試合は終了しました」） | ラウンドnの休憩 | null | ラウンドnの休憩 | n+1から最終まで（n が最終なら空） |

- 備考（AI判断）: 名簿に居るが試合表のどこにも出ない人は `NotInTable` とする（gui-design.md 2.2「試合表のどこにも名前なし→警告」に厳密に従う。「休憩のみ」を別扱いしない）。
- 欠席者の扱い（変更WF 202612021415 D-080）: 1ラウンド分の予定（`participantRound`）は、そのラウンドの出場者なら `Match`（欠席の記録があっても出場している以上は `Match`）、出場者でなく `snapshot.event.roster.isAbsentAt(name, round)` が真なら `Absent`、それ以外は `Rest`。判定（status）の分岐は変えない。試合表のどこにも名前が無い人（全ラウンド欠席を含む）は `NotInTable`。欠席開始以降に出場が無ければ `Finished`（未開始なら `Waiting`）。現在ラウンドが欠席で後のラウンドに出場があれば `Resting`（current は `Absent`）。`upcoming` には欠席のラウンドを `Absent` として含める。欠席の記録が無い人の結果は従来と同じ。
- `scheduleOf` の規則（変更WF 202612041255）: `table === null` または `!table.appears(name)` なら空配列。それ以外は、ラウンド1〜`roundCount` について、そのラウンドの出場者（`table.participantsOf`。OPEN に割り当てられた名前を含む）に名前があれば `Match`（コート・パートナー・相手）、無くて `roster.isAbsentAt(name, round)` が真なら `Absent`、それ以外は `Rest`（`participantRound` に委ねる。`find` のコードは変えない。判定の重なりは出場判定の1行だけ）。**`find` との整合の不変条件**: `find(...).status !== 'NotInTable'` のとき、`find(...).upcoming` は `scheduleOf(...).slice(base.round.value)`（基準ラウンドより後の部分）と等しい（試験で確かめる。変更WF 202612181031 で、現在ラウンド以降〔`slice(n - 1)`、未開始は全体〕から改めた）。戻り値の長さは `roundCount`（空配列のときは 0）、i 番目の要素の `round.value` は i+1。計算量はラウンド数（最大30）×コート数（最大6）で、同期ごとの描画で呼んでよい大きさ。
- 基準ラウンド `base` の定義（変更WF 202612181031）: 基準の二重定義を避けるため、判定（`find`）の結果の1か所に置いた（旧: 自分の試合の基準は `ViewerHomeQuery` の非公開メソッド `baseOfHome` が持っていた）。`upcoming` を基準より後に絞る規則もここに置き、画面側で絞り直さない。`rangeFrom(first)` は `first` が最終ラウンドを超えるとき空配列。`status` の決め方は不変。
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
| `loadCurrent` | `(team: TeamId)` | `Promise<EventSnapshot \| null>` | 指定チームの、参加者向けに選択された現在イベント（UR-014）の、イベント・名簿・試合表を**同一時点で整合して**読み取る。現在イベントが未選択ならnull。試合表が無ければ `matchTable=null`（phase9: `get_snapshot` RPC 1回）。**チームの範囲は引数 `team` で表し、`Event`・`MatchTable` はチームを知らない**（変更WF 202612071524） |
| `loadById` | `(team: TeamId, id: EventId)` | `Promise<EventSnapshot \| null>` | 指定イベントの整合した読み取り（運営の編集対象・過去イベント閲覧 UC-027）。存在しない、または**そのチームのイベントでない**ときはnull（チーム越えの参照を防ぐ） |
| `listSummaries` | `(team: TeamId)` | `Promise<EventSummary[]>` | そのチームの全イベントの一覧（更新の新しい順）。現在イベントに `isCurrent=true` |

### `MatchTableRepository`

| メソッド | 引数 | 戻り値 | 契約 |
|---|---|---|---|
| `findByEventId` | `(team: TeamId, eventId: EventId)` | `Promise<MatchTable \| null>` | 試合表のみの読み取り（チームの範囲内。他チームのイベントなら null）。取込上書き直前に「上書き前の試合表」を最新で取得する用途（UC-016 Undo）。試合表が未取込ならnull |

> 設計メモ（phase7確定のポート3種は変更せず、EventRepository の戻り値を `EventSnapshot`（値オブジェクト）とした）: 取得を別々の呼び出しにするとイベントと試合表で版が食い違う「読み取りのずれ」が起こり得るため、整合読み取りをEventRepositoryの責務とした（AI判断）。MatchTableRepository は試合表のみが必要な箇所に限定して残す。

### `EventChangeNotifier`

| メソッド | 引数 | 戻り値 | 契約 |
|---|---|---|---|
| `start` | `(team: TeamId, listener: EventChangeListener)` | `Unsubscribe`（`() => void`） | 指定チームの変更だけの購読を開始する（メソッド名は実体の `start` に統一。O-9）。`listener.onChange(signal)` を変更のたびに、`listener.onConnectionChange(state)` を接続状態の変化のたびに呼ぶ。切断時の再接続は実装（インフラ層）が自動で行い、再接続後に `Connected` を通知する。戻り値の関数で購読を解除する（二重解除は無害） |
| `connectionState` | `()` | `ConnectionState` | 現在の接続状態（`'Connecting' \| 'Connected' \| 'Disconnected'`） |

- `EventChangeListener`: `{ onChange(signal: ChangeSignal): void; onConnectionChange(state: ConnectionState): void }`。`Unsubscribe = () => void`。リスナーの例外は通知側（インフラ）が捕捉し、他のリスナー・購読を止めない。
- `ChangeSignal`: `{ kind: 'EventUpdated'; eventId: EventId; revision: number } \| { kind: 'CurrentEventChanged'; eventId: EventId \| null } \| { kind: 'ModeChanged' } \| { kind: 'PracticeChanged'; practiceRevision: number }`（後ろ2つはチーム対応で追加。モードの変更・練習の変更〔版数の増加〕）。ペイロードは再取得の契機にのみ使い、データ本体は必ずリポジトリから再取得する（Realtimeメッセージの内容を表示に使わない。revision方式）。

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

> チーム対応（変更WF 202612071524-team-mode-redesign）の注記: 本節は当時の実装の記録（履歴）である。リポジトリ・通知ポートの署名は、上の「リポジトリインターフェース」章（先頭引数 `TeamId`）が現行である。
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

---

## チーム・練習の記録（変更WF 202612071524-team-mode-redesign で作り替え）

> 本章は変更WF 202612071524-team-mode-redesign の差分設計（delta-ddd-modeling.md・delta-design-team-auth.md 1章・delta-design-practice-v2.md 1章・delta-object-design.md 5.5）を、実装の最終形（design-sync-log.md の DS-2〜DS-105 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/` に履歴として残す。変更WF 202612051511-practice-pairing の「練習会」中心の設計（`PracticeSession`・`PracticeSessionId`・`PracticeSessionName`・`PracticeSessionSummary`・`PracticeSessionJson`・`PracticeSessionJsonReader`・`PracticeDate`・`MatchScore`・`PracticeSessionRepository`・数値の `MemberId`・`PracticeMember.active`・`PracticeRoster.MAX_TOTAL`・点数ボタンの `step`）は、練習会の廃止（REQ-C-008）・行単位保存・結果のドラムロール入力（REQ-C-012）で全面的に置き換え、本章に残していない。
>
> 交流戦のドメイン（`Event`・`MatchTable`・`Roster`・`RenamePlan` ほか）は**チームを知らない**（変更なし）。チームの範囲はリポジトリ・ゲートウェイ・ポートの引数 `TeamId` で表す（approach.md OCP）。

### T. チーム（`src/domain/team/`。新規）

| ファイル | 型 | 定義 |
|---|---|---|
| `team-id.ts` | `TeamId`（値オブジェクト） | `static create(raw): TeamId`（不正は `TeamIdError`〔`reason`〕を送出）、`static tryCreate(raw): TeamId \| null`、`readonly value`、`equals`。規則: 3〜30文字・`[a-z0-9-]`・先頭末尾は `[a-z0-9]`・予約語でない。順に検査して最初の違反を返す（`TOO_SHORT`→`TOO_LONG`→`INVALID_CHARACTER`→`HYPHEN_AT_EDGE`→`RESERVED`）。**作成後に変更するメソッドを持たない**（AC-109）。画面入力・URL・端末の記憶から得た文字列は、まず `tryCreate` で検証し、検証済みの `TeamId` だけを RPC 引数・Realtime のフィルタ・URL に渡す（M-8） |
| `team-errors.ts` | `TeamIdError`・`TeamDisplayNameError`・`TeamIdErrorCode`・`TeamDisplayNameErrorCode` | `DomainError` 継承。`reason`: チームIDは上の5種、表示名は `EMPTY`・`TOO_LONG` |
| `team-display-name.ts` | `TeamDisplayName` | `static create(raw)`: 前後の空白を除き 1〜20文字（コードポイント数。DS-14）。**サーバーの `private.name_issue` と同じ禁止文字検査**（制御文字・不可視文字・`<` `>`）を持つ。**交流戦の `EventName`・対抗チーム名 `TeamName` とは別の型**（規則の数値が同じでも共用しない。M-1） |
| `reserved-team-ids.ts` | `ReservedTeamIds` | `static readonly LIST: readonly string[]`（予約語34語）、`static isReserved(id): boolean`（完全一致。`kpc-admin` は許可）。DB の CHECK と同じ集合であることを試験で検証する（D-T02。DS-6: 開発者RPC 内にも同じ定数を持つ） |
| `team.ts` | `Team` | `{ id: TeamId; displayName: TeamDisplayName }`。`static of(id, displayName)`・`withDisplayName(name): Team`（ID は変えない。DS-12） |
| `display-mode.ts` | `DisplayMode` | 型 `'practice' \| 'match' \| 'unselected'` と同名の定数オブジェクト。`fromServer(raw: string \| null): DisplayMode`（未知の値・null は `unselected`）。公開ページの表示と運営のモードの共通語（M-2） |
| `share-link-builder.ts` | `ShareLinkBuilder`（定数オブジェクト。純粋） | `publicUrl(team: TeamId, baseUrl: string): string`（`${baseUrl}?team=${team.value}`。`baseUrl` は `#`・既存のクエリを含まない公開ページの絶対 URL）。**運営ページと開発者ページで共用する**（3ページは互いに import しないため、共有できる `src/domain/team/` に置く） |

- 「チーム」の語の整理（M-5）: 交流戦で使っていた「チーム名（チームA・チームB）」は、設計書上は「対抗チーム名」と呼ぶ（型 `TeamName`・`TeamNames`・識別子 `team1Name`・`team2Name` は変更しない。画面の文言も変えない）。新しい `Team`・`TeamId` は「データを分ける単位」。
- テスト観点: 境界（2・3・30・31文字）、先頭末尾のハイフン、大文字・記号・日本語、予約語34語の全件、`kpc-admin`、表示名0・1・20・21文字・空白のみ・禁止文字、`TeamId.tryCreate` の null、DB の予約語との集合一致。

### A. 練習のドメイン（`src/domain/practice/`）

> 練習の記録は、チームごとに1つの連続した集約 `PracticeRecord`（名簿・対戦設定・設定・ラウンド）。永続化は行単位（サーバーのテーブル）で、集約全体の JSON はない。クライアントのメモリは名簿・設定・**今日（JST）のラウンドだけ**を持ち、全期間の通算成績はサーバー集計を使う（M-4）。総試合数1万の保持（古い順の削除）は**サーバー（`practice_save_round`）だけ**が行い、クライアントのドメインには持たない（M-3・m-8。`PracticeRetention` は作らない）。

#### 1. 値オブジェクト

| ファイル | 型 | 定義 |
|---|---|---|
| `play-date.ts` | `PlayDate` | JST の日付（`YYYY-MM-DD`）。`static fromInstant(now: Date): PlayDate`（`Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Tokyo'})`。**端末の時刻帯に依存しない**。T-147）、`static parse(raw): Result<PlayDate, ValidationIssue>`（field `playDate`・実在する暦の日付）、`static of(raw)`、`value`、`equals`、`compare(other)`。旧 `PracticeDate`（練習会の日付）を置換 |
| `practice-round-number.ts` | `PracticeRoundNumber` | 1以上の整数（上限 `MAX = 200`）。**日付ごとに1から採番**。`static first()`・`static next(existing: readonly PracticeRoundNumber[]): Result<PracticeRoundNumber, ValidationIssue>`（今日のラウンドの最大＋1。上限超過は `OUT_OF_RANGE`。DS-2: 例外でなく Result）・`parse`・`of`・`equals`・`compareTo`。交流戦の `RoundNumber`（1〜30）とは**別の型**（名前の衝突回避。I-PS5） |
| `participation.ts` | `Participation` | `'Participating' \| 'NotParticipating'`（型と同名の定数オブジェクト）。`default()`＝`NotParticipating`（追加した人は不参加から始まる。AC-120）、`fromBoolean`・`isParticipating`・`toggle` |
| `match-result.ts` | `MatchResult` | 試合の結果。`None`（結果なし）または `Scored(a, b)`（各 0〜30 の整数）。`static none()`・`static scored(a, b): PracticeResult<MatchResult>`（範囲外は `RESULT_OUT_OF_RANGE`。DS-11: 例外でなく値で返す）・`static fromDrum(first: number \| null, second: number \| null): PracticeResult<MatchResult>`（どちらも null → `None`。片方でも動かしたら、動かさない側を 0 として `Scored`。AC-069）・`isScored()`・`get a()`/`get b()`（結果なしは null）・`winner(): 'A' \| 'B' \| 'DRAW' \| null`（同点は `DRAW`。**0対0 も結果あり＝引き分け**。AC-071・072）・`clear()`・`equals`。定数 `MIN = 0`・`MAX = 30`。**半入力（片側だけ入力）は存在しない**（DB の CHECK「両方 NULL か両方 0〜30」と一致）。旧 `MatchScore`（`step` による ±ボタンの増減・`hasAny`）は廃止 |
| `match-score.ts` | `ScoreValue` | 1ペアの点数（0〜30の整数。`static of(n)`・`MIN`・`MAX`・`value`）。`MatchResult` が使う。旧 99 上限・`clamp` は廃止 |
| `member-id.ts` | `MemberId` | 練習の名簿の人の識別子。**端末が採番する uuid 文字列**（サーバーの `practice_members.id`。人ごとの設定の相手指定にも使う）。`static of(text: string)`（8-4-4-4-12 の16進。大文字は小文字にそろえる。形式違反は `DomainValidationError`〔`INVALID_FORMAT`。DS-27〕）、`value: string`、`equals`、`static compare(a, b)`。名前の修正で変わらない。旧「練習会の中の通し番号」（数値）を置換 |
| `practice-member-name.ts` | `PracticeMemberName` | （変更なし）前後の空白を除去。NFKC・連続空白の畳み込み・区切り文字・予約語 OPEN の拒否はしない。空は `REQUIRED`、20コードポイント超は `TOO_LONG`、`hasForbiddenChar` は `INVALID_CHAR`。サーバーの名簿の名前検査（REQUIRED・TOO_LONG・INVALID_CHAR）と同じ |
| `gender.ts`・`pair-kind.ts`・`matchup-kind.ts` | `Gender`・`PairKind`・`MatchupKind` | （変更なし）`Gender = 'MALE' \| 'FEMALE' \| 'UNSET'`・`effectiveGender`（`UNSET` は男）・`parseGenderToken`、`PairKind = 'MM' \| 'FF' \| 'MX'`（サーバーの値も `MX`。DS-7）、`MatchupKind`（6通り） |
| `practice-error.ts` | `PracticeError`・`PracticeResult<T>`・`PracticeErrorCode` | 操作の失敗を値で返す型。`PracticeErrorCode` は 16 種: `NAME_REQUIRED`・`NAME_TOO_LONG`・`NAME_INVALID_CHAR`・`NAME_DUPLICATE`・`ROSTER_FULL`・`MEMBER_NOT_FOUND`・`COURT_COUNT_INVALID`・`SELF_REFERENCE`・`FIXED_PARTNER_TAKEN`・`FIXED_AND_AVOID_PAIR`・`NO_ROUND`・`ROUND_LIMIT`・`NOT_ENOUGH_PARTICIPANTS`・`MATCH_NOT_FOUND`・`SWAP_INVALID`・`RESULT_OUT_OF_RANGE`（追加）。**廃止**: `SESSION_NOT_FOUND`・`ALREADY_PARTICIPANT`・`NOT_PARTICIPANT`（`setParticipation` が冪等になるため。DS-1 の暫定残しは削除済み）。`fromIssue(issue, 'NAME')`。表示文言は持たない |

#### 2. 名簿（`practice-roster.ts`・`practice-member.ts`）

##### `PracticeMember`（エンティティ。集約内）
- フィールド: `id: MemberId`・`name: PracticeMemberName`・`gender: Gender`・`participation: Participation`（既定 `NotParticipating`）。**`active`（削除済み印）は廃止**（名簿から削除した人は行ごと消える。過去の試合の名前は試合の側に残る＝スナップショット。U-1）。
- メソッド（新しいインスタンスを返す）: `static of(id, name, gender, participation?)`・`withName`・`withGender`・`withParticipation`・`isParticipating()`。

##### `PracticeRoster`（値オブジェクト。名簿）
- 定数: `MAX_ACTIVE = 100`（名簿の上限。旧 `MAX_TOTAL = 300` は廃止）。
- 生成: `static empty()`・`static restore(members)`（サーバーの状態から。ID の重複は `DomainValidationError`）。
- 参照: `members`（登録順）・`count()`・`find(id)`・`nameOf(id)`・`participants()`（**`Participating` の人だけ**。登録順）。
- 更新: `addWithId(id, name, gender): PracticeResult<RosterAddition>`（ID は呼び出し側＝端末が採番して渡す。名前検査の違反は `NAME_*`、同名は `NAME_DUPLICATE`〔完全一致。NFKC＋前後空白除去の判定。DS-21〕、100名超は `ROSTER_FULL`。追加は `NotParticipating`）、`rename(id, name)`・`changeGender(id, gender)`、`removeRow(id)`（行ごと削除）、`setParticipation(id, participating)`（冪等）、`setAllParticipation(participating): PracticeRoster`（状態が変わる人だけ変える。AC-144）。
- 交流戦の `Roster`（`src/domain/event/roster.ts`）は変更しない。

##### `RosterCsvParser`（ドメインサービス。`roster-csv-parser.ts`。純粋。**変更なし**）
- `parse(text: string): RosterCsvParseResult`（`entries[{name, gender}]`・`skippedLines[{lineNumber, reason: 'EMPTY_NAME' \| 'INVALID_GENDER'}]`）。BOM・CRLF/LF/CR・ダブルクォート・1列または2列以上・1行目が「名前」で始まれば見出しとして飛ばす・性別の表記（男・女・M・F・空）は従来どおり。追加できなかった行（同名・長さ・上限）の集計はアプリケーション層の取込サービスが数える。取り込んだ人は**不参加**で加える（AC-135）。

#### 3. 試合全体・人ごとの設定

- `MatchupRules`（`matchup-rules.ts`。**変更なし**。名前は `MatchupPolicy` に改名しない。I-PS6）: `allAllowed()`・`restore(allowed)`・`isAllowed(kind)`・`with(kind, allowed)`・`toRecord()`。
- `MemberSetting`・`MemberSettingEntry`・`MemberSettingsBook`（`member-settings.ts`）: `MemberSetting = { allowedPairKinds; avoidPair; avoidOpponent; fixedPartner }`（既定は3種類すべて許可・相手指定なし）。`MemberSettingsBook`: `empty()`・`restore(entries)`・`get(id)`・**`effective(id, participants: ReadonlySet<string>): MemberSetting`**（参加者に含まれない相手を外した設定。**固定ペアの相手が不参加なら `fixedPartner = null`**＝その条件を適用しない。設定自体は保持。AC-122・137）・**`withSetting(id, setting): PracticeResult<MemberSettingsBook>`**（人ごとの設定の一括更新。矛盾は拒否）・`entries()`・`withPairKindAllowed`・`withAvoidPair`・`withAvoidOpponent`（相互。`SELF_REFERENCE`・`FIXED_AND_AVOID_PAIR`）・`withFixedPartner`（相互。`FIXED_PARTNER_TAKEN`）・`dropMember(id)`（名簿から削除された人の設定と他の人の参照を外す）。不参加の人の設定も受け付け、保持する（AC-122）。

#### 4. ラウンド・試合

| ファイル | 型 | 定義 |
|---|---|---|
| `practice-match.ts` | `PracticeMatch` | `courtNumber`・`pairA`・`pairB`（`MemberPair = readonly [MemberId, MemberId]`）・**`result: MatchResult`**（旧 `score: MatchScore`）・**`id: string \| null`**（端末が採番する試合の ID〔uuid〕。`null` は旧データ互換で残る。DS-35・104）。4人が重複しないこと。`members()`・`has(id)`・**`withResult(result)`**・`sameLineupAs(other)` |
| `practice-round.ts` | `PracticeRound` | `number`（`PracticeRoundNumber` の値）・`participants`・`matches`・`resting`・**`playDate: PlayDate \| null`**（日付ごとに番号を採番。`null` は旧データ互換で残る。DS-35・104）。`get roundNumber()`・`playing()`・`withMatches(matches, resting)`・**`matchById(matchId)`**・`matchAt(courtNumber)`。試合の人は `participants` に含まれ、重複せず、`resting` は試合に出ない参加者と一致する |
| `round-plan.ts` | `RoundPlan` | `{ matches: [{pairA, pairB}]; resting: MemberId[] }`。`PairingPlanner` が作り、`PracticeRecord.appendRound`・`replaceLatestRound` が受け取る値（変更なし） |

#### 5. 集約 `PracticeRecord`（`practice-record.ts`）

- 目的: チームごとの練習の記録。更新は常に新しいインスタンスを返す（不変）。失敗は例外でなく `PracticeResult` で返す。**チームIDは持たない**（チームの範囲はリポジトリ・ゲートウェイの引数）。時刻・乱数は読まず、引数で受ける。
- フィールド: `roster: PracticeRoster`・`matchups: MatchupRules`・`settings: MemberSettingsBook`・`rounds: readonly PracticeRound[]`（**クライアントは今日のラウンドだけ保持**。過去日は持たない）・**`formerNames: ReadonlyMap<string, string>`**（名簿から削除した人〔ラウンドには ID が残る〕の `MemberId.value` → 名前の控え。サーバーの試合・休みの名前のスナップショットに当たる。変更WF 202612081030 D-045）。
- 生成: `static empty()`・`static restore(parts)`（サーバーの状態から。`parts.formerNames` は省略可で、省略時は空。`parts = { roster, matchups, settings, rounds, formerNames? }`）。
- 定数: `export const REMOVED_MEMBER_NAME = '（削除した人）'`（名簿にも控えにもない人の代替表示）。
- **`displayNameOf(id: MemberId): string`**（新規）: 表示用の名前。名簿にいればその名前、いなければ `formerNames` の控え、どちらも無ければ `REMOVED_MEMBER_NAME`。**例外を投げない**（旧: 名簿にいない ID は `nameOf` で例外になり、画面が壊れた〔PRR-11〕）。成績（`scoredRecords`）と `saveRound` の名前はこれを使い、ID 文字列（UUID・合成 ID）は画面に出さない。控えは端末の写し（envelope）には追加保存せず、読み込み時に `practice-state-mapper` が再構成する。

| メソッド | 戻り値 | 規則 |
|---|---|---|
| `addMember(name, gender, id)` | `PracticeResult<PracticeRecord>` | 名簿に不参加で追加（ID は端末採番）。同名・100名超・名前不正は `NAME_*`・`ROSTER_FULL` |
| `modifyMember(id, name, gender)` | 同上 | 改名・性別変更。**同じ人として扱うため、改名で途中参加〔`newcomers`〕にならない**（M-4。サーバーが同じトランザクションで試合・休みの名前も更新するため、クライアントも同じ結果にする。試合は ID で人を参照するので、手元の今日の試合は自然に新名で表示される） |
| `removeMember(id)` | 同上 | 名簿から行ごと削除し、設定・参照も外す。**ラウンド（試合・休み）にいた人の名前は `formerNames` に控える**（今日のラウンドの参加者に含まれる場合だけ。変更WF 202612081030 D-045。旧: 名前は持たず、名簿にいない人は ID 文字列で出して名前への変換を `practice-state-mapper` が行う〔DS-38〕→ 廃止）。表示・成績・サーバーへの送信は `displayNameOf` の名前を使う |
| `importMembers(entries: RecordImportEntry[])` | `RecordImportResult{record, added, skipped}` | 新しい人だけ不参加で追加（`RecordImportEntry = {id, name, gender}`。ID は呼び出し側が採番。DS-37）。すでにいる人（完全一致）は変えず `skipped`。100名超は追加せず `skipped`（AC-065・135） |
| `setParticipation(id, participating)`・`setAllParticipation(participating)` | `PracticeResult<PracticeRecord>`・`PracticeRecord` | 冪等。**作成済みのラウンド・結果・設定は変えない**（AC-050・122）。全員版は状態が変わる人だけを変える（AC-144。アプリ層はバッチ RPC 1回で送る） |
| `setMemberSetting(id, setting)`・`setMatchups(rules)`・`setMatchup(kind, allowed)` | 同上 | 既存の検査（固定ペアの自己指定・矛盾）を維持。不参加の人の設定も受け付ける |
| `appendRound(plan: RoundPlan, today: PlayDate, courtCount, matchIds)` | `PracticeResult<PracticeRecord>` | 今日の次の `PracticeRoundNumber` で追加。参加者が4人未満は `NOT_ENOUGH_PARTICIPANTS`（AC-053）、コート数が1〜25の整数でなければ `COURT_COUNT_INVALID`、1ラウンド25試合超・番号の上限超は `ROUND_LIMIT`。**試合の ID は `matchIds` で呼び出し側が渡す**（`PracticeRecord` は乱数・時刻を持たない。DS-37）。保持上限の削除はしない |
| `replaceLatestRound(plan, matchIds)` | 同上 | 今日の最新ラウンドの作り直し。**結果は `None` に戻る**。ラウンドがなければ `NO_ROUND`。**名簿から削除した人（名簿にいない人）は、作り直した最新ラウンドの参加者から外す**（変更WF 202612081030 D-045。ペア決めの入力〔`forRedo`〕でも外している。外した結果が4人未満なら `PairingPlanner` が `NOT_ENOUGH_PARTICIPANTS` を返し、ラウンドは作り直されない）。番号・日付は変わらない |
| `swapInLatestRound(a, b)` | 同上 | 最新ラウンドで2人を入れ替える（試合中どうし・休みと試合中）。**人が変わった試合の結果は `None` に戻り**、顔ぶれが変わらない試合の結果は変えない。条件違反は `SWAP_INVALID` |
| `recordResult(matchId, a, b)` | 同上 | 結果を入力（0〜30。範囲外は `RESULT_OUT_OF_RANGE`）。試合がなければ `MATCH_NOT_FOUND`。**ドラムロールは値を実際に変えたときだけ呼ぶ**（presentation 側の規則） |
| `clearResult(matchId)`・`clearAllMatches()` | 同上・`PracticeRecord` | 結果の消去・全試合の消去（名簿・設定は残る。AC-130）。**ドメインの操作として残す**（運営画面の「結果を消す」「練習の記録をすべて消す」の入口は変更WF 202612081030 で廃止。未送信の旧種別の再送・`PracticeSyncService.clearAll` の互換のため。`setAllParticipation` も同様。AC-057・058・068・069・071 の不変条件は変更しない） |
| `todayRound(today)`・`roundsOf(today)` | `PracticeRound \| null`・`readonly PracticeRound[]` | 今日（`playDate == today`）のラウンド。履歴の範囲の基準（ペア決めの入力） |
| `standings()`・`scoredRecords()` | `readonly PlayerStanding[]`・`readonly ScoredMatchRecord[]` | **手元（今日）の結果ありの試合だけ**を数える（引き分け `draws` を含む）。全期間はサーバー集計（アプリ層の `PracticeProgress`） |

- 不変条件: (1) 名簿100名以下・名前は完全一致で一意。(2) ラウンド番号は日付ごとに1から連番。(3) 1ラウンドの試合は25以下。(4) 結果は `None` か 0〜30 の2値。(5) 参加状態の変更は作成済みのラウンドを変えない。(6) 参加者が4人未満ではラウンドを作れない。
- 日付またぎ（m-8）: クライアントは今日（JST）の分だけを持つ。日付が変わったら前日の結果は表示も修正もできない。ペア決めの履歴は深夜0時で新しい日にリセットされる。同じラウンドを2台が同時に保存したときは後勝ち（入力済みの結果も置き換わる。AC-128）。
- テスト観点: 参加者だけで組む・固定ペア相手が不参加・途中参加の優先・日をまたぐとラウンド番号が1に戻る・結果なしを成績に数えない・0対0は結果あり・改名で途中参加にならない・削除した人の名前が試合に残る・全員トグルは状態が変わる人だけ・作成済みラウンドが参加状態の変更で変わらない。

#### 6. 成績 `PracticeStandings`（`practice-standings.ts`。純粋。変更なし）
- `PlayerStanding { name; wins; losses; draws; pointsFor; pointsAgainst; pointDiff }`。`static of(records: readonly ScoredMatchRecord[]): PracticeStandings`（`rows`）。ペアAの2人は得点＝`scoreA`・失点＝`scoreB`、ペアBは逆。同点は両者 `draws`（勝敗に数えない）。名前は完全一致で合算。並びは勝数の多い順 → 得失点差の大きい順 → 名前の昇順（コードポイント順）。
- 運営の画面の人ごとの成績（手元の今日の記録）に使う。**全期間の通算成績はサーバー集計**（`practice_get_state`・`get_practice_view` の `standings`。`draws` を含む。U-2・I-12）。`ScoredMatchRecord`（`scored-match-record.ts`）: `{ names: [string × 4]; scoreA; scoreB }`（変更なし）。

#### 7. 廃止した型
`PracticeSession`・`PracticeSessionId`・`PracticeSessionName`・`PracticeSessionSummary`・`PracticeSessionJson`・`PracticeSessionJsonReader`（`practice-session-json-reader.ts`）・`PracticeDate`・`MatchScore`・過渡措置の `legacy-member-id.ts`（DS-26）・`PracticeSessionRepository`。これらを import していた実体（`LocalStoragePracticeSessionStore`・`SupabasePracticeUploadGateway`・`PracticeSessionMapper` ほか）は application・infrastructure 設計書で廃止・置換済み。

#### 8. 実装時の補足（変更WF 202612071524。design-sync-log.md より）
- 結果・日付などは値で返す（DS-2・DS-11）: `PracticeRoundNumber.next`・`MatchResult.scored`/`fromDrum` は `Result`。
- `PracticeRound.playDate`・`PracticeMatch.id` は旧データ互換の null 許容を残した（必須化は別件。DS-35・104。PENDING）。`round-plan.ts` のコメントに旧型名が残る（DS-105。PENDING）。
- 旧 `PracticeSession` が使っていた `active`・`MAX_TOTAL`・`addMember`/`remove` は削除済み（DS-34 の暫定併設は T-138 で解消）。`forRedo_withMemberRemovedFromRoster`（削除した人の性別の引き継ぎ）は廃止（DS-102）。
- 名簿から削除した人の扱い（変更WF 202612081030-admin-tabs-practice-ui D-044〜D-045）: サーバーの `practice_matches`（p1a〜p2b）・`practice_rounds.rest_names` は名前の控えだけを持ち ID を持たないため、クライアントにも同じ控え `formerNames` を持つ。`displayNameOf`（名簿 → 控え →「（削除した人）」）が唯一の名前の引き口。名簿にいない名前に割り当てる合成 ID は `practice-state-mapper`（`object-design-admin-page-infrastructure.md`）が作る。名簿に削除した人と同じ名前への改名で読み込みが失敗しうる点・`formerNames` が消えない点は既知の Low 指摘として pending-issues.md で管理する。
- テスト観点（追加）: 削除した人がラウンドにいると `displayNameOf` が控えの名前を返す／控えも無ければ「（削除した人）」で例外を出さない／削除した人がいる最新ラウンドの作り直しで参加者から外れ、4人未満なら失敗／作り直しの `previous` が削除した人を含むとき null。


### B. 自動ペア決め（`src/domain/practice/pairing-*`）

#### 1. ファイル一覧

| ファイル | 型 | 役割 |
|---|---|---|
| `pairing-limits.ts` | 定数 | 探索の上限と重み（下の2章）。1か所に置き、試験が同じ値を参照する |
| `pairing-random.ts` | `PairingRandom`（インターフェース） | `nextInt(maxExclusive: number): number`（0以上 `maxExclusive` 未満の整数。`maxExclusive >= 1`）。実装は運営のインフラ層（`MathPairingRandom`）、試験では種つきの実クラス（`SeededPairingRandom`。`tests/support/`） |
| `pairing-context.ts` | `PairingContext`・`PairingParticipant`・`RecordPairingContextBuilder`・`pairKey` | ペア決めの入力（純粋なデータ）。`PracticeRecord` と今日（JST）から作る |
| `pairing-cost.ts` | `PairingCost` | 費用の組（辞書順）と比較 |
| `pairing-evaluator.ts` | `PairingEvaluator` | 1つの配置（誰がどのコートのどのペアか）の費用を計算する。人数が多くても速いよう、人を0〜n-1の番号に置き換えた表（型付き配列）を使う |
| `pairing-search.ts` | `PairingSearch` | 全探索と山登り（回数上限つき）で、費用が最小の配置を探す |
| `pairing-planner.ts` | `PairingPlanner` | 出場者の候補（①）を決め、探索を呼び、`RoundPlan` を組み立てる。作り直し（別の候補）も担う |

import の向き: `pairing-planner` → `pairing-search` → `pairing-evaluator` → `pairing-cost`・`pairing-context`。`PracticeRecord`（集約）は `pairing-*` を import しない。`pairing-context.ts` だけが `PracticeRecord` の型を import する（読み取りのみ）。**ペア決めのアルゴリズム（`PairingPlanner`・`PairingEvaluator`・`PairingSearch`・`PairingCost`・`PairingRandom`・`pairing-limits`・`pairing-combinations`）は、チーム対応（変更WF 202612071524）で変更していない（AC-118）。変えたのは入力の組み立て（参加者・履歴の範囲）だけ。**

#### 2. 定数（`pairing-limits.ts`）
| 名前 | 値 | 意味・根拠 |
|---|---|---|
| `EXHAUSTIVE_LIMIT` | 200,000 | 配置の総数（出場者の選び方×ペア・コートの割り付け）がこの数以下なら、すべて調べる。8人・2コートは315通り、12人・3コートは155,925通り。条件を満たす配置が存在するなら必ず見つける保証の範囲（AC-020・026・033・087・088 の検証例は4〜8人） |
| `HILL_CLIMB_RESTARTS` | 10 | 全探索できないときの、乱数による初期配置の数 |
| `HILL_CLIMB_STEPS` | 2,500 | 初期配置ごとの改善の試行回数。合計の評価回数の上限は 25,000 回（時間をドメインで読めないため、回数で区切る） |
| `PAIR_REPEAT_WEIGHT` | 8 | 過去に同じペアだった組が再びペアになるとき、1回の繰り返しにつき加える費用。AC-081（同じペアの繰り返し1回は、同じ相手との対戦の繰り返し1回より重い）を満たす |
| `OPPONENT_REPEAT_WEIGHT` | 1 | 過去に対戦した2人が再び敵側になるとき、1回の繰り返しにつき加える費用。1試合に敵側の組が4つあるため、同じ4人の対戦の繰り返しは 4 で、同じペアの繰り返し1回（8）より軽い |
| `MAX_COURT_COUNT` | 25 | コート数の上限（名簿100名の実質上限。運営画面のコート数入力が使う。`PracticeRecord.appendRound` の試合数の上限〔1ラウンド25試合〕と一致） |

#### 3. 入力 `PairingContext`（`pairing-context.ts`）

```
interface PairingParticipant {
  readonly id: MemberId;
  readonly gender: 'MALE' | 'FEMALE';              // 未設定は男に置き換え済み（AC-009・027）
  readonly allowedPairKinds: readonly PairKind[];
  readonly avoidPair: readonly MemberId[];          // 相互化済み
  readonly avoidOpponent: readonly MemberId[];      // 相互化済み
  readonly fixedPartner: MemberId | null;           // 相互化済み
}
interface PairingContext {
  readonly participants: readonly PairingParticipant[];       // 名簿の追加順（人の並びの基準）
  readonly courtCount: number;                                // 指定のコート数
  readonly matchupRules: MatchupRules;
  readonly windowGames: ReadonlyMap<string, number>;          // メンバーID.value（uuid 文字列）→ 試合数の窓（下記）
  readonly totalGames: ReadonlyMap<string, number>;           // メンバーID.value（uuid 文字列）→ これまでの全試合数
  readonly newcomers: readonly MemberId[];                    // 直前のラウンドに参加者でなかった人
  readonly pairCounts: ReadonlyMap<string, number>;           // "小さいID-大きいID" → これまでにペアだった回数
  readonly opponentCounts: ReadonlyMap<string, number>;       // 同上 → これまでに敵側だった回数
  readonly previous: RoundPlan | null;                        // 作り直しのときだけ。直前の配置（これと同じものを避ける）
}
```

##### `RecordPairingContextBuilder`（旧 `PairingContextBuilder`。型と同名でなく定数オブジェクト。DS-36）
- 入力が `PracticeSession` から **`(record: PracticeRecord, today: PlayDate, courtCount: number)`** に変わった（変更WF 202612071524。アルゴリズムは変更なし）。履歴（`windowGames`・`totalGames`・`newcomers`・`pairCounts`・`opponentCounts`・`previous`）は、`record.roundsOf(today)`＝**`playDate == today`（JST）のラウンドだけ**から作る（O-6。練習会1件から今日1日へ変更。深夜0時を越えると新しい日でリセットされる）。鍵は `MemberId.value`（uuid 文字列）のまま使い、添字への写像は作らない（DS-25。`PairingEvaluator` は内部で 0 始まりの添字に直すためアルゴリズムの結果は変わらない）。`courtCount` は `PairingContext.courtCount` に渡すため引数に加えた。
- `forNextRound(record, today, courtCount): PairingContext`
  - `participants` = **`Participating` の人だけ**（`record.roster.participants()`。名簿の追加順。性別は `effectiveGender`、設定は `record.settings.effective(id, 参加者の集合)`＝設定の相手が参加者に含まれない場合はその相手を外し、**固定ペアの相手が不参加なら `fixedPartner = null`**〔条件を適用しない。設定自体は保持。AC-122・137〕）。`previous` = null。
  - `newcomers`: 今日のラウンドがまだ無いときは空（最初のラウンドは全員が同じ状態）。あるときは、参加者のうち今日の最新ラウンドの `participants` に含まれない人（途中参加の人・外れて戻った人。**改名では途中参加にならない**〔同じ人として扱う。M-4〕）。
  - `windowGames`: 試合数の窓。`newcomers` が空でないときは窓が新しく始まるため全員0。空のときは、各ラウンド r について「r が最初のラウンド、または r の参加者に r-1 の参加者でない人がいる」を満たす最大の r を窓の開始 s とし、s 以降のラウンドでその人が出場した回数を数える。入力の `participants` の人だけを数える。
  - `totalGames`・`pairCounts`・`opponentCounts`: 今日のラウンドの出場回数・ペア回数・敵側の回数（ペアAの2人、ペアBの2人は `pairCounts`。A側×B側の4組は `opponentCounts`）。
- `forRedo(record, today, courtCount): PairingContext | null`: 今日のラウンドがなければ null。最新ラウンドを作り直す入力。`participants` は**最新ラウンドの `participants`**（作り直しは「同じ参加者」）。名簿から**削除された人は名簿にいないため参加者に含めない**（旧設計の「削除済みの人も名簿の記録から性別を引き継ぐ」は廃止。DS-102）。`newcomers` も名簿にいる人だけから求める（名簿にいない人を外す。変更WF 202612081030 D-045・DS-3）。履歴は最新ラウンドを除いたもの。`newcomers` は最新ラウンドとその1つ前のラウンドの参加者の差。`previous` は最新ラウンドの `RoundPlan`。**ただし直前の配置（試合・休み）に名簿にいない人がいるときは `previous = null`**（その配置は削除した人を含むため再現できず、「直前と同じ配置を避ける」対象にも返す対象にもしない。変更WF 202612081030）。
- テスト観点: 参加者だけで組む、固定ペア相手が不参加、窓の開始（追加なし・追加あり・追加後の外れ・外れて戻る）、最初のラウンドの `newcomers` が空、日をまたぐと履歴が空になりラウンド番号が1に戻る、作り直しの履歴から最新を除く。試験の入力は `tests/support/pairing-scenario.ts`（`PairingScenario`＝記録＋コート数。DS-103）。
#### 4. 費用 `PairingCost`（`pairing-cost.ts`）と評価 `PairingEvaluator`（`pairing-evaluator.ts`）

##### `PairingCost`
- 5つの整数の組を辞書順で比べる。左ほど強い。`type PairingCost = readonly [fixedPair: number, memberSetting: number, matchupKind: number, repeat: number, totalGames: number]`。
- `PairingCost.compare(a, b): number`（負＝a が良い）、`PairingCost.compareConditions(a, b): number`（先頭の3つ＝条件だけを比べる。作り直しの判定用）。固定ペアの片方だけが出場する配置を好む項は設けない（片方が休みでも、残った人が出場から外される理由にしない。AC-085）、`PairingCost.ZERO`、`PairingCost.isPerfect(cost): boolean`（先頭の4つが0＝条件を満たし、重複なし。山登りの早期終了）。
- 意味（AC-034 の順序）:
  1. `fixedPair`: 固定ペアの2人が**ともに出場する**のに同じペアになっていない組の数（AC-032）。片方が休みなら数えない（AC-085）。
  2. `memberSetting`: 人ごとの設定の違反の数。(a) 入ってよいペア種類でないペアに入った人の数（人ごとに1。AC-029）、(b) 「ペアにしない」の2人が同じペアの組の数（AC-030）、(c) 「対戦させない」の2人が同じ試合の敵側の組の数（AC-031）。
  3. `matchupKind`: 禁止（OFF）の対戦種類になった試合の数（AC-025）。
  4. `repeat`: Σ（新しいペアの過去の回数×`PAIR_REPEAT_WEIGHT`）＋Σ（敵側になる組の過去の回数×`OPPONENT_REPEAT_WEIGHT`）（AC-021・081）。
  5. `totalGames`: 出場する人のこれまでの全試合数の合計（同じ条件なら、これまでの試合数が少ない人を出す最後の決め手）。

##### `PairingEvaluator`
- `constructor(context: PairingContext)`: 人を0〜n-1の番号に置き換え、型付き配列で次の表を作る: 性別（0=男・1=女）、許可するペア種類のビット（MM=1・FF=2・MX=4）、n×n の「ペアにしない」「対戦させない」の印、固定ペアの相手の番号（なし=-1）、n×n の過去のペア回数・対戦回数、全試合数。
- `evaluate(slots: ArrayLike<number>, matchCount: number): PairingCost`: `slots` は長さ 4×matchCount の人の番号（4つずつが1試合 `[A1,A2,B1,B2]`）。試合数 25（100人）で1回あたり数百回の配列参照で済む。
- `costOfPlan(plan: RoundPlan): PairingCost`: `RoundPlan`（メンバーID）を番号に直して評価する（試験・作り直しの比較用。`plan` の人は `participants` に含まれること）。
- 不変条件・テスト観点: 検証例 AC-087（男4人・固定ペアA・B・Cが「Aとは対戦させない」→ A・B 対 C・D が最小）、AC-088（A の男子ダブルスOFF、全体の MM_FF・MX_MX がOFF → A はミックスの組）、AC-081（ペア繰り返し1回減・対戦繰り返し1回増の候補が良い）。

#### 5. 探索 `PairingSearch`（`pairing-search.ts`）
- `constructor(evaluator: PairingEvaluator, random: PairingRandom)`
- `static countArrangements(poolSize: number, pick: number, courts: number): number`: 配置の総数 = C(poolSize, pick) × (4·courts 人を courts 試合に分ける数)。1試合あたり「4人のうち最小番号の人の相棒と相手の組」の選び方 = C(m-1, 3)×3（m は残りの人数）。上限（`EXHAUSTIVE_LIMIT`+1）を超えたら打ち切って返す（大きな数の計算を避ける）。
- `searchExhaustive(input: SearchInput): SearchOutcome`: 出場者の選び方（`pool` から `pick` 人を辞書順に）×配置を、すべて評価する。費用が最小のものを残し、同じ費用の配置が複数あるときは乱数（リザーバー抽出: k 個目の同費用で 1/k の確率で置き換え）で1つ選ぶ。`forbiddenKey` と同じ配置は評価しない。
- `searchHillClimb(input: SearchInput): SearchOutcome`: `HILL_CLIMB_RESTARTS` 回、(1) 出場者を `required` ＋ `pool` から乱数で選び、配置を乱数で並べる、(2) `HILL_CLIMB_STEPS` 回、乱数で「出場者2人の位置の入れ替え」（80%）または「出場者1人と、休みの `pool` の人1人の交代」（20%。`pool` に休みの人がいるとき）を試し、費用が同じか良くなれば採用、悪ければ戻す。(3) 費用が `isPerfect` になったら早期に終える。全体で最良のものを返す。`forbiddenKey` と同じ配置になる手は採用しない。
- `SearchInput = { readonly required: readonly number[]; readonly pool: readonly number[]; readonly pick: number; readonly matchCount: number; readonly forbiddenKey: string \| null }`（番号は `PairingEvaluator` の人の番号）。`SearchOutcome = { readonly slots: readonly number[]; readonly cost: PairingCost } \| null`（`forbiddenKey` を避けると配置が1つも残らないとき null）。
- `static arrangementKey(slots: ArrayLike<number>, matchCount: number): string`: 試合ごとに「ペアAの2人を昇順・ペアBの2人を昇順、2つのペアを昇順」にそろえ、試合を昇順に並べた文字列（コート順・ペアの左右・ペア内の順によらず同じ配置は同じキー）。
- テスト観点: 全探索が最小費用を返す（小さな入力で手計算と一致）、同費用の候補から乱数で選ぶ（種を変えると別の候補が出る）、山登りが早期終了する、上限の回数を超えて評価しない（評価回数の記録で検査）、`forbiddenKey`、`countArrangements`（8人・2コート=315、12人・3コート=155,925、打ち切り）。

#### 6. 組み立て `PairingPlanner`（`pairing-planner.ts`）
- `constructor(random: PairingRandom)`
- 型: `PairingFailure = { readonly code: 'NOT_ENOUGH_PARTICIPANTS'; readonly participantCount: number }`、`PairingOutcome = { readonly ok: true; readonly plan: RoundPlan; readonly usedCourts: number } \| { readonly ok: false; readonly failure: PairingFailure }`。
- `plan(context: PairingContext): PairingOutcome`
  1. 参加者数 n が4未満なら `NOT_ENOUGH_PARTICIPANTS`（AC-078。ラウンドは作らない）。
  2. 使うコート数 `c = min(context.courtCount, floor(n/4))`、出場人数 `k = 4c`（AC-077）。
  3. **出場者の候補（①。AC-019・AC-079・AC-080）**: 窓の試合数が最小の人を L（最小+1以上の人を H）とする。`newcomers` が k 人以下なら全員を必須（`required`）、k 人を超えるときは、これまでの全試合数が少ない順（同数なら乱数）に k 人を必須にし、ほかは休みに固定する（出場枠を超える途中参加の扱い。AI決定）。`|L| >= k` なら、必須でない L の人から `pick = k - |required|` 人を選ぶ（H は休み）。`|L| < k` なら L の全員が必須に加わり、不足分を H から選ぶ。これで、どの出場者の選び方でも、ラウンド作成後の窓の試合数の最大と最小の差が1以下に保たれる。
  4. 配置の総数（`PairingSearch.countArrangements`）が `EXHAUSTIVE_LIMIT` 以下なら `searchExhaustive`、超えるなら `searchHillClimb`。
  5. 結果の配置から `RoundPlan` を作る。1試合の4人は `[A1,A2,B1,B2]`。ペア内は名簿順、2つのペアは「名簿順が小さい人を含む方」を A に、試合は「試合内の最小の名簿順」の昇順に並べる（コート1から順。見た目が毎回安定する）。`resting` は参加者のうち出場しない人（名簿順）。
- `redo(context: PairingContext): PairingOutcome`（`context.previous` が非 null のとき。null なら `plan` と同じ）
  1. `plan` と同じ手順で、`forbiddenKey = arrangementKey(previous)` を指定して探索する。
  2. 見つかった配置の費用の先頭3つ（条件）が、`previous` の費用の先頭3つ以下（良いか同じ）なら、その配置を返す（AC-036: 条件を満たす別の候補があるとき、直前と異なる組み合わせになる）。
  3. 別の配置が見つからない、または見つかった配置の条件が悪化するときは、`previous` をそのまま返す（候補が1つしかない、または別の候補が条件を悪化させるとき。AC-036 の「①②を満たす別の候補があるとき」の範囲外）。
- `costOf(context: PairingContext, plan: RoundPlan): PairingCost`: 試験用に、`PairingEvaluator` で評価する。
- 失敗の扱い: ドメインの不変条件違反（`context` の矛盾）は `DomainValidationError`。人数不足は例外にせず `PairingOutcome` で返す。
- 計算量・性能: 評価1回は出場者数（最大100）に比例。評価回数は全探索 ≤ 200,000（出場者12人以下）、山登り ≤ 25,000。100名・25コートで全員が出場する場合は選び方が1通りで、山登りの評価 25,000 回×約400回の配列参照＝約1,000万回で、スマホでも1秒以内の見込み（試験で測る。delta-design-tests.md）。
- テスト観点（固定乱数で決定的に）: AC-019（人数・コート数を変えて複数ラウンドを作り、窓の試合数の差が常に1以下）、AC-022（8人・2コート・条件なし・3ラウンドで、同じ2人が2回ペアにならず、同じ2組が2回対戦しない）、AC-026（男4・女4・2コート・MM_FF・MM_MX・FF_MX をOFF → MM_MM＋FF_FF か MX_MX＋MX_MX）、AC-033（男4人・1コート・MM_MM をOFF でも4人が入る）、AC-077（10人・3コート→2コート・休み2人）、AC-078（3人は失敗）、AC-079・080（5人・1コート・3ラウンド後に1人参加→最初のラウンドで出場、窓の6人の試合数の差が1以下）、AC-087・088、AC-081、AC-085（固定ペアの片方が休み→残った人が条件なしで組まれる）、AC-036（作り直しで別の配置・点数が消える・候補が1つなら同じ）、乱数を変えても保証が崩れない（種を100通り）、性能（100人・25コート）。

#### 7. 実装時の補足（変更WF 202612051511 Step10 DS-5 と 202612071524 DS-36）
- `RecordPairingContextBuilder` は、状態を持たない `forNextRound`・`forRedo` の2つを持つ定数オブジェクトで実装した（`PairingCost` と同じ流儀）。`pairKey(a, b)`（「小さいID-大きいID」の鍵）を `pairing-context.ts` からエクスポートし、評価・探索が同じ鍵を使う。
- 窓の試合数（`windowGames`）・全試合数（`totalGames`）は、入力の `participants` の人だけを数える（すでに参加者でない人の出場は入れない）。設定の相手・固定ペアは、参加者に含まれる人だけを残す（含まれない固定ペアの相手は null。AC-085・137）。

### C. ドメインのポート（`src/domain/ports/`。チーム対応後）

- `EventRepository`・`MatchTableRepository`・`EventChangeNotifier`（上の「リポジトリインターフェース」章）はチーム対応で先頭引数に `TeamId` を加えた。
- **`TeamReader`**（`team-reader.ts`。新規）: `find(id: TeamId): Promise<TeamSummary | null>`。`TeamSummary = { id: TeamId; displayName: string; mode: DisplayMode; currentEventId: string | null; revision: number; practiceRevision: number }`。存在しなければ null。失敗は `DataAccessError` で reject（実装: `SupabaseTeamReader`）。
- **`TeamChoiceReader`**（`team-choice-reader.ts`。変更WF 202612111000 で新規）: `list(): Promise<readonly Team[]>`。運営ページのログイン画面に出すチームの一覧（表示名とチームIDだけを持つ `Team`）を読む。ID を指定する `TeamReader` とは別で、全件を返す。並びは作成日時の昇順（同じなら ID の昇順）で、チームが無ければ空の配列。失敗（通信・タイムアウト・停止・応答の形式不正）は `DataAccessError` で reject（実装: `SupabaseTeamChoiceReader`）。PIN・トークン・モード・イベントの取得は扱わない。ポートを `TeamReader` から分けるのは、全件の一覧と ID 指定の1件が使う側も変わる理由も異なるため（I）、アプリケーション層が具象ではなくポートに依存するため（D）、既存のポートを変えずに追加できるため（O）。
- **`PracticeViewReader`**（`practice-view-reader.ts`。旧 `PracticeSessionRepository` を置換）: `read(team: TeamId): Promise<PracticeView>`。`PracticeView = { today: PlayDate; members: PracticeViewMember[]; currentRound: PracticeViewRound | null; todayRounds: PracticeViewRound[]; standings: PlayerStanding[] }`（DS-48）。`PracticeViewMember = { name; gender; participating }`（ID・設定は含めない）、`PracticeViewRound = { roundNumber; courtCount; restNames; matches[{court, names[4], result}] }`（試合の4名は名前のスナップショット）、`standings` はサーバーが全期間で集計（`draws` を含む）。失敗は `DataAccessError` で reject（実装: `SupabasePracticeViewReader`）。運営側の読み取りは application 層のポート `PracticeStateReader` で、閲覧と運営でバンドルを分ける（運営の RPC 名を閲覧バンドルに含めない）。
