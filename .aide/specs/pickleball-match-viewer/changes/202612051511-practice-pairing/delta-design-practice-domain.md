# 差分設計: 練習のドメイン（`src/domain/practice/`）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。全クラスが**新規追加**（before は「存在しない」）。既存のドメインクラスは変更しない。
> 規約: 既存のドメイン層に従う（`Result<T, E>` と `parse`／`of` の対、`DomainValidationError`、`private constructor`＋静的生成、`readonly`、不変更新、日本語 JSDoc）。ドメイン層は `Math.random`・`Date.now`・引数なしの `new Date()`・`window`・`localStorage`・`fetch` を使わない（ESLint）。import は `@/domain/` のみ。
> 名前: ファイルは kebab-case、クラスは PascalCase（`program-structure.md` 4章）。

## 1. 値オブジェクト（メソッドのない・または小さなもの）

| ファイル | 型 | 定義 |
|---|---|---|
| `practice-session-id.ts` | `PracticeSessionId` | `static of(raw: string): PracticeSessionId`（小文字・ハイフン付き36文字の UUID。違反は `DomainValidationError([{field:'practiceSessionId', code:'INVALID_FORMAT'}])`）、`readonly value: string`、`equals(other)`。生成（UUID 採番）はドメインの外（運営ページのハンドラ）。`EventId` と同じ形 |
| `practice-session-name.ts` | `PracticeSessionName` | `static readonly DEFAULT = '練習'`、`static parse(raw): Result<PracticeSessionName, ValidationIssue>`（前後の空白を除去 → 空は `REQUIRED` → 40コードポイント超は `TOO_LONG`（`params:{max:40,actual}`）→ 制御文字・書式文字・`<`・`>` は `INVALID_CHAR`。field は `practiceSessionName`）、`static of(raw)`、`value`、`equals` |
| `practice-date.ts` | `PracticeDate` | `static parse(raw: string): Result<PracticeDate, ValidationIssue>`（`YYYY-MM-DD` の形で、実在する暦の日付。field `practiceDate`。違反は `INVALID_FORMAT`）、`static of(raw)`、`value: string`、`equals`、`compareDesc(other): number`（新しい順の並べ替え用。文字列の比較） |
| `practice-member-name.ts` | `PracticeMemberName` | `static parse(raw): Result<PracticeMemberName, ValidationIssue>`（前後の空白を除去。**NFKC・連続空白の畳み込み・区切り文字・予約語 OPEN の拒否はしない**（approach.md 3。AC-063）。空は `REQUIRED`、20コードポイント超は `TOO_LONG`（`max:20`）、`hasForbiddenChar` は `INVALID_CHAR`。field `practiceMemberName`）、`static of(raw)`、`value`、`equals`。`text-rules.ts` の `countCodePoints`・`hasForbiddenChar` を使う（`normalizeText` は使わない） |
| `member-id.ts` | `MemberId` | `static of(n: number): MemberId`（1以上の整数。違反は `DomainValidationError([{field:'memberId', code:'OUT_OF_RANGE'}])`）、`readonly value: number`、`equals`、`static compare(a, b): number` |
| `gender.ts` | `Gender`（型）・関数 | `type Gender = 'MALE' \| 'FEMALE' \| 'UNSET'`。`effectiveGender(g: Gender): 'MALE' \| 'FEMALE'`（`UNSET` は `MALE`。AC-009・AC-027）。`parseGenderToken(raw: string): Gender \| 'INVALID'`（CSV・手動入力の表記。「男」「男性」「M」→`MALE`、「女」「女性」「F」→`FEMALE`、空文字（空白のみを含む）→`UNSET`、それ以外→`INVALID`。M・F は大文字小文字を問わない。AC-008・AC-070）。前後の空白は除いて判定する |
| `pair-kind.ts` | `PairKind`（型）・関数 | `type PairKind = 'MM' \| 'FF' \| 'MX'`。`const PAIR_KINDS: readonly PairKind[] = ['MM','FF','MX']`。`pairKindOf(a: Gender, b: Gender): PairKind`（`effectiveGender` を通す。男男=MM、女女=FF、男女=MX） |
| `matchup-kind.ts` | `MatchupKind`（型）・関数 | `type MatchupKind = 'MM_MM' \| 'FF_FF' \| 'MX_MX' \| 'MM_FF' \| 'MM_MX' \| 'FF_MX'`。`const MATCHUP_KINDS`（この順）。`matchupKindOf(a: PairKind, b: PairKind): MatchupKind`（順序によらない。例 `('FF','MM')` → `MM_FF`） |
| `match-score.ts` | `ScoreValue`・`MatchScore` | `ScoreValue`: `static of(n): ScoreValue`（0〜99の整数。違反は `OUT_OF_RANGE`）、`value`、`static clamp(n: number): ScoreValue`（範囲外は端へ丸める）。`MatchScore`: `static empty(): MatchScore`（両ペア未入力）、`static of(a: number \| null, b: number \| null)`、`readonly a: ScoreValue \| null`・`b`、`isRecorded(): boolean`（両方が入っている。AC-045）、`hasAny(): boolean`（どちらかが入っている。AC-091・092 の消去判定）、`step(side: 'A' \| 'B', delta: number): MatchScore`（その側が未入力なら0を基準に `delta` を足し、0〜99に丸める。もう片方は変えない。AC-093〜095）、`winner(): 'A' \| 'B' \| 'DRAW' \| null`（未記録は null。同点は `DRAW`。AC-042・096） |
| `practice-error.ts` | `PracticeErrorCode`・`PracticeError` | 操作の失敗を値で返すための型。`type PracticeErrorCode = 'NAME_REQUIRED' \| 'NAME_TOO_LONG' \| 'NAME_INVALID_CHAR' \| 'NAME_DUPLICATE' \| 'ROSTER_FULL' \| 'MEMBER_NOT_FOUND' \| 'NOT_PARTICIPANT' \| 'ALREADY_PARTICIPANT' \| 'COURT_COUNT_INVALID' \| 'SELF_REFERENCE' \| 'FIXED_PARTNER_TAKEN' \| 'FIXED_AND_AVOID_PAIR' \| 'NO_ROUND' \| 'ROUND_LIMIT' \| 'NOT_ENOUGH_PARTICIPANTS' \| 'SESSION_NOT_FOUND' \| 'MATCH_NOT_FOUND' \| 'SWAP_INVALID'`。`interface PracticeError { readonly code: PracticeErrorCode; readonly params?: Readonly<Record<string, string \| number>> }`。`type PracticeResult<T> = Result<T, PracticeError>`。`fromIssue(issue: ValidationIssue, prefix: 'NAME'): PracticeError`（`REQUIRED`→`NAME_REQUIRED` など）。表示文言は持たない（プレゼンテーション層が日本語にする） |

## 2. 名簿（`practice-roster.ts`・`practice-member.ts`）

### `PracticeMember`（エンティティ。集約内）
- フィールド: `readonly id: MemberId`、`readonly name: PracticeMemberName`、`readonly gender: Gender`、`readonly active: boolean`（名簿に残っているか。削除済みは `false`。AC-076・approach.md 4）。
- メソッド（すべて新しいインスタンスを返す）: `static of(id, name, gender): PracticeMember`（`active=true`）、`withName(name)`、`withGender(gender)`、`withActive(active)`。

### `PracticeRoster`（値オブジェクト。名簿）
- 定数: `static readonly MAX_ACTIVE = 100`、`static readonly MAX_TOTAL = 300`（削除済みを含む記録の上限。無制限の増加を防ぐ）。
- 生成: `static empty(): PracticeRoster`、`static restore(members: readonly PracticeMember[], nextId: number): PracticeRoster`（JSON からの復元。呼び出し側が整合を検証済み。メンバー ID の重複は `DomainValidationError`）。
- 参照: `readonly members: readonly PracticeMember[]`（追加順。削除済みを含む）、`active(): readonly PracticeMember[]`（`active=true` のみ・追加順）、`find(id: MemberId): PracticeMember | undefined`、`nameOf(id: MemberId): string`（削除済みも名前を返す。存在しなければ `DomainValidationError`）、`activeCount(): number`、`nextId: number`。
- 更新（`PracticeResult<{ roster: PracticeRoster; member: PracticeMember }>`）: `add(name: string, gender: Gender)`（`PracticeMemberName.parse`→空・長さ・文字の違反は `NAME_*`。名簿（`active` のみ）に同じ名前があれば `NAME_DUPLICATE`（AC-072）、`activeCount() >= 100` なら `ROSTER_FULL`（AC-074）、`members.length >= 300` も `ROSTER_FULL`。ID は `nextId` を割り当てて `nextId+1`）。
- 更新（`PracticeResult<PracticeRoster>`）: `rename(id, name: string)`（同じ検証。自分自身と同じ名前への変更は成功＝変更なし。他の `active` の人と同名なら `NAME_DUPLICATE`。AC-075）、`changeGender(id, gender)`（AC-075）、`remove(id)`（`active=false` にする。AC-076。すでに削除済みなら `MEMBER_NOT_FOUND`）。
- 変更理由・互換: すべて新規。交流戦の `Roster`（`src/domain/event/roster.ts`）は変更しない。

### `RosterCsvParser`（ドメインサービス。`roster-csv-parser.ts`。純粋）
- `parse(text: string): RosterCsvParseResult`。
  - `RosterCsvParseResult = { readonly entries: readonly RosterCsvEntry[]; readonly skippedLines: readonly RosterCsvSkip[] }`、`RosterCsvEntry = { readonly name: string; readonly gender: Gender }`（名前は未検証の生の文字列。検証・同名・上限は名簿の `add` が行う）、`RosterCsvSkip = { readonly lineNumber: number; readonly reason: 'EMPTY_NAME' \| 'INVALID_GENDER' }`。
  - 規則: BOM（`\uFEFF`）を除く。改行は CRLF・LF・CR。空行は無視（飛ばした件数に数えない）。ダブルクォートで囲んだセル（`""` は引用符1つ・クォート内のカンマ・改行を許す）に対応する。列は1列または2列以上（3列目以降は無視）。**1行目の先頭セルが「名前」で始まるとき**（前後の空白を除く。AC-007）はその行を見出しとして飛ばす（飛ばした件数に数えない）。名前が空の行は `EMPTY_NAME`、性別セルが `parseGenderToken` で `INVALID` の行は `INVALID_GENDER`（AC-073）。1列だけの行の性別は `UNSET`（AC-006）、2列で空の性別は `UNSET`（AC-008）。
  - 追加できなかった行（同名・長さ・上限）の集計は `PracticeRosterImportService`（アプリケーション層）が `add` の結果から数える（AC-073「飛ばした件数」は、読み取れない行＋同名等で追加されなかった行の合計）。
- テスト観点: 見出しあり・なし、2列・1列、クォート・改行を含むセル、`m`・`F` など表記、空の性別、空の名前、不正な性別、BOM、CRLF、空行、`名前,性別` 以外の見出し（例「氏名」）は見出しにならず1人として読む（AC-007 は「名前」で始まる場合に限る）。

## 3. 試合全体・人ごとの設定

### `MatchupRules`（`matchup-rules.ts`）
- `static allAllowed(): MatchupRules`（6通りすべて許可。AC-082）、`static restore(allowed: Readonly<Record<MatchupKind, boolean>>)`、`isAllowed(kind: MatchupKind): boolean`、`with(kind, allowed: boolean): MatchupRules`（新しいインスタンス）、`toRecord(): Readonly<Record<MatchupKind, boolean>>`。AC-024。

### `MemberSetting`・`MemberSettingsBook`（`member-settings.ts`）
- `interface MemberSetting { readonly allowedPairKinds: readonly PairKind[]; readonly avoidPair: readonly MemberId[]; readonly avoidOpponent: readonly MemberId[]; readonly fixedPartner: MemberId \| null }`。既定は3種類すべて許可・相手指定なし（AC-083）。
- `MemberSettingsBook`（人ごとの設定の集まり。値オブジェクト）:
  - `static empty()`、`static restore(entries: ReadonlyArray<{ id: MemberId; setting: MemberSetting }>)`（JSON から。整合は呼び出し側で検証済み）。
  - `get(id: MemberId): MemberSetting`（登録がなければ既定値）、`entries(): ReadonlyArray<{ id; setting }>`（既定値と異なる人だけ。JSON 用）。
  - `withPairKindAllowed(id, kind: PairKind, allowed: boolean): MemberSettingsBook`（AC-028）。
  - `withAvoidPair(a, b, on: boolean): PracticeResult<MemberSettingsBook>`（**お互いに効く**: `a` の集合に `b`、`b` の集合に `a` を同時に入れる／外す。AC-030・AC-084。`a == b` は `SELF_REFERENCE`。`on` で `a`・`b` が固定ペアなら `FIXED_AND_AVOID_PAIR`。AC-086）。
  - `withAvoidOpponent(a, b, on): PracticeResult<MemberSettingsBook>`（同上の相互。`SELF_REFERENCE` のみ拒否。AC-031）。
  - `withFixedPartner(a, b: MemberId \| null): PracticeResult<MemberSettingsBook>`（相互。`b` を指定: `a == b` は `SELF_REFERENCE`、`a`・`b` が「ペアにしない」同士なら `FIXED_AND_AVOID_PAIR`（AC-086）、`a` か `b` がすでに別の人と固定なら `FIXED_PARTNER_TAKEN`（1人につき1人まで。approach の設計事項「複数の固定ペア相手」の決定）、同じ相手への再指定は変更なしで成功。`null`: `a` の固定ペアを解除し、相手側も解除。AC-032）。
  - `dropMember(id): MemberSettingsBook`（名簿から削除された人の設定と、他の人の集合・固定ペアの参照を外す。AC-076）。
- 変更理由: 新規。矛盾する設定を保存させない不変条件（AC-086）と相互性（AC-084）を、設定の集まり自身が持つ。

## 4. ラウンド・試合

| ファイル | 型 | 定義 |
|---|---|---|
| `practice-match.ts` | `PracticeMatch` | `static of(courtNumber: number, pairA: readonly [MemberId, MemberId], pairB: readonly [MemberId, MemberId], score = MatchScore.empty()): PracticeMatch`（コート番号は1以上の整数。4人が重複しないこと。違反は `DomainValidationError`）。`members(): readonly MemberId[]`（A1,A2,B1,B2 の順）、`has(id): boolean`、`withScore(score): PracticeMatch`、`sameLineupAs(other): boolean`（ペアAの2人集合・ペアBの2人集合が同じ。ペア内の順は問わない） |
| `practice-round.ts` | `PracticeRound` | `static of(number: number, participants: readonly MemberId[], matches: readonly PracticeMatch[], resting: readonly MemberId[]): PracticeRound`（番号は1以上。試合の人は `participants` に含まれ、試合の人どうしは重複せず、`resting` は `participants` のうち試合に出ない人と一致すること。違反は `DomainValidationError`）。`playing(): readonly MemberId[]`、`withMatches(matches, resting)`、`matchAt(courtNumber): PracticeMatch \| undefined` |
| `round-plan.ts` | `RoundPlan` | `interface RoundPlan { readonly matches: ReadonlyArray<{ readonly pairA: readonly [MemberId, MemberId]; readonly pairB: readonly [MemberId, MemberId] }>; readonly resting: readonly MemberId[] }`。`PairingPlanner` が作り、`PracticeSession.appendRound`・`replaceLatestRound` が受け取る値（コート番号は試合の並び順＝1から順に付ける） |

## 5. 集約 `PracticeSession`（`practice-session.ts`）

- 目的: 1つの練習会。更新は常に新しいインスタンスを返す（不変）。失敗は例外でなく `PracticeResult` で返す（入力の誤りは通常の事象のため）。
- フィールド（`readonly`）: `id: PracticeSessionId`、`name: PracticeSessionName`、`date: PracticeDate`、`roster: PracticeRoster`、`participants: readonly MemberId[]`（名簿の `active` の部分集合。名簿の追加順に並べる）、`courtCount: number`（1〜25。初期値2）、`matchupRules: MatchupRules`、`settings: MemberSettingsBook`、`rounds: readonly PracticeRound[]`（番号は1から連番）。
- 生成: `static create(input: { id: PracticeSessionId; name: PracticeSessionName; date: PracticeDate }): PracticeSession`（空の名簿・参加者なし・コート数2・対戦種類すべて許可・ラウンドなし。AC-082）、`static restore(parts)`（JSON から。整合は `PracticeSessionJson` が検証済み）。`carryRosterTo(input: { id; name; date }): PracticeSession`（「新しい練習会を始める」で名簿の引き継ぎを選んだとき。`active` の人の名前・性別だけを新しい ID 1.. で引き継ぎ、参加者・設定・ラウンドは空。AC-111）。
- 練習会の情報: `withName(name: PracticeSessionName)`、`withDate(date: PracticeDate)`（AC-107・108。ID は変わらない。AC-109）。
- 名簿: `addMember(name: string, gender: Gender): PracticeResult<PracticeSession>`（追加した人の ID は画面が使わないため返さない。名簿の `PracticeRoster.add` は人も返す）、`addMembers(entries: ReadonlyArray<{ name: string; gender: Gender }>): { session: PracticeSession; added: number; skipped: number }`（CSV の一括。1人ずつ `add` を試し、失敗は飛ばして数える。AC-073。1件も失敗で止まらない）、`renameMember(id, name: string): PracticeResult<PracticeSession>`、`changeGender(id, gender): PracticeResult<PracticeSession>`、`removeMember(id): PracticeResult<PracticeSession>`（名簿から外し、参加者・設定からも外す。作成済みのラウンドは変えない。AC-076）。
- 参加者: `withParticipants(ids: readonly MemberId[]): PracticeResult<PracticeSession>`（すべて `active` であること。違反は `MEMBER_NOT_FOUND`。重複は除く）、`addParticipant(id): PracticeResult<PracticeSession>`（`ALREADY_PARTICIPANT`・`MEMBER_NOT_FOUND`）、`removeParticipant(id): PracticeResult<PracticeSession>`（`NOT_PARTICIPANT`）。作成済みラウンドと点数は変えない（AC-018）。`withCourtCount(n: number): PracticeResult<PracticeSession>`（1〜25の整数。違反は `COURT_COUNT_INVALID`）。
- 設定: `withMatchupAllowed(kind, allowed): PracticeSession`、`withPairKindAllowed(id, kind, allowed): PracticeSession`、`withAvoidPair(a, b, on)`・`withAvoidOpponent(a, b, on)`・`withFixedPartner(a, b \| null)`（それぞれ `PracticeResult<PracticeSession>`。両方が名簿にいること＝`MEMBER_NOT_FOUND` を追加で検査し、`MemberSettingsBook` に委ねる）。
- ラウンド:
  - `appendRound(plan: RoundPlan): PracticeResult<PracticeSession>`: 新しいラウンドを `rounds` の末尾に加える。ラウンドの `participants` は呼び出し時点の `this.participants`。`plan` の人がすべて参加者に含まれ、重複がないこと（違反は `MEMBER_NOT_FOUND`）。ラウンドが100を超えるなら `ROUND_LIMIT`（`PracticeErrorCode` に追加）。
  - `replaceLatestRound(plan: RoundPlan): PracticeResult<PracticeSession>`: 最新のラウンドの試合・休みを `plan` で置き換える。ラウンドの `participants` は変えない。**そのラウンドの全試合の点数は未入力に戻る**（AC-092）。ラウンドがなければ `NO_ROUND`。
  - `swapInLatestRound(a: MemberId, b: MemberId): PracticeResult<PracticeSession>`: 最新のラウンドで2人を入れ替える（試合中どうし・休みと試合中。AC-037・038）。2人とも最新ラウンドの参加者であること、2人とも休みの組は不可、`a == b` は不可（違反は `SWAP_INVALID`）。条件に反する入れ替えも受け付ける（AC-090）。入れ替え後に、2人のどちらかが入っていた試合のうち**ペアA・ペアBの顔ぶれが変わった試合**の点数は未入力に戻し、顔ぶれが変わらない試合（同じペア内の入れ替えなど）と過去のラウンドの点数は変えない（AC-091）。
  - `recordScore(roundNumber: number, courtNumber: number, side: 'A' \| 'B', delta: number): PracticeResult<PracticeSession>`: 試合の点数を、`MatchScore.step` で増減する（過去のラウンドも修正できる。AC-040）。試合がなければ `MATCH_NOT_FOUND`。
- 参照: `latestRound(): PracticeRound \| undefined`、`isParticipant(id)`、`scoredRecords(): readonly ScoredMatchRecord[]`（点数が両方入った試合ごとに、4人の**現在の名前**と2つの点数。削除済みの人の名前も出す）、`summarize(updatedAt: Date \| null): PracticeSessionSummary`。
- `ScoredMatchRecord`（`scored-match-record.ts`）: `interface ScoredMatchRecord { readonly names: readonly [string, string, string, string]; readonly scoreA: number; readonly scoreB: number }`。`PracticeSessionSummary`（`practice-session-summary.ts`）: `{ id: PracticeSessionId; name: PracticeSessionName; date: PracticeDate; memberCount: number; roundCount: number; scoredMatchCount: number; updatedAt: Date \| null }`。
- 不変条件: ラウンド番号は1から連番。ラウンド内の人はそのラウンドの `participants` の部分集合。設定が参照する ID は名簿に存在する。名簿の `active` は100名以内。
- テスト観点: AC-016〜018（参加者の追加・抜けでラウンド・点数が不変）、AC-036〜039・089〜092（作り直し・入れ替えと点数の消去）、AC-040〜045（点数）、AC-072〜076（名簿）、AC-084〜086（設定）、`restore`/`carryRosterTo`。

## 6. 成績 `PracticeStandings`（`practice-standings.ts`。純粋）
- `interface PlayerStanding { readonly name: string; readonly wins: number; readonly losses: number; readonly draws: number; readonly pointsFor: number; readonly pointsAgainst: number; readonly pointDiff: number }`。
- `static of(records: readonly ScoredMatchRecord[]): PracticeStandings`、`readonly rows: readonly PlayerStanding[]`。
  - 試合ごとに、ペアAの2人は得点＝`scoreA`・失点＝`scoreB`、ペアBの2人は逆。`scoreA > scoreB` ならペアAが勝ち・ペアBが負け、同点は2人とも `draws` に数え勝敗には数えない。得点・失点は同点でも加える（AC-096）。名前は**完全一致で合算**（AC-063）。
  - 並び: 勝数の多い順 → 得失点差の大きい順 → 名前の昇順（コードポイントの順。**日本語の読み順ではない**。AC-097 の例で「山口（U+5C71）」が「田中（U+7530）」より前になる）。
- 検証例（AC-064）: X で山口が2勝1敗（30-25）、Y で山口が1勝1敗（18-17）→ 3勝2敗・得点48・失点42・差＋6。AC-097・AC-104 の並び。
- 変更理由: 運営の「人ごとの成績」（練習会1件）と閲覧の「通算成績」（複数件の合算）が同じ実装を使う（規則を1か所に置く。UR-048・UR-051）。

## 7. 保存形式 `PracticeSessionJson`（`practice-session-json.ts`。純粋）
- `static toJson(session: PracticeSession): PracticeSessionJsonValue`、`static toText(session: PracticeSession): string`（`JSON.stringify`）、`static fromJson(value: unknown): Result<PracticeSession, PracticeJsonIssue>`、`static parseText(text: string): Result<PracticeSession, PracticeJsonIssue>`（JSON として不正は `FORMAT`）。
- `PracticeJsonIssue = { readonly path: string; readonly code: 'FORMAT' \| 'VERSION' \| 'REFERENCE' \| 'RANGE' \| 'DUPLICATE' }`。値は含めない（ログに名前が出ないように、パスだけ）。
- **形式（`schemaVersion: 1`）**:
  ```
  { "schemaVersion": 1, "id": "<uuid>", "name": "練習", "date": "2026-12-05", "courtCount": 2,
    "members": [{ "id": 1, "name": "山口", "gender": "M"|"F"|"U", "active": true }],
    "nextMemberId": 2, "participants": [1, 2, …],
    "matchupRules": { "MM_MM": true, "FF_FF": true, "MX_MX": true, "MM_FF": true, "MM_MX": true, "FF_MX": true },
    "memberSettings": [{ "id": 1, "pairKinds": ["MM","FF","MX"], "avoidPair": [2], "avoidOpponent": [], "fixedPartner": null }],
    "rounds": [{ "number": 1, "participants": [1,2,…], "resting": [5],
                 "matches": [{ "court": 1, "a": [1,2], "b": [3,4], "scoreA": 11, "scoreB": null }] }] }
  ```
  `memberSettings` は既定値と異なる人だけを出す。`gender` は `M`（男）・`F`（女）・`U`（未設定）。未知のキーは無視する（前方互換）。
- 検証（`fromJson`）: `schemaVersion` が1でなければ `VERSION`。型・必須キーの不足は `FORMAT`。ID の重複は `DUPLICATE`。ラウンド・試合・設定が名簿にない ID を参照するときは `REFERENCE`。名前の長さ・点数 0〜99・コート数・件数の上限（名簿300・ラウンド100・1ラウンドの試合25）の超過は `RANGE`。名前は `PracticeMemberName.parse`・`PracticeSessionName.parse` を通す。
- 変更理由: ローカル保存・アップロード・DB 読み取りで同じ形式を使い、読み込んだものをそのまま続きの編集に使えるようにする（AC-101。approach.md 5）。形式を1か所に置き、DB の検査（delta-design-db-rpc.md）はこの形式の最小限の写しにする。

## 8. 実装時の補足（変更WF Step10。design-sync-log.md の DS-2〜4）
- コート数・ラウンド数の定数（DS-2）: `PracticeSession` は `static readonly DEFAULT_COURT_COUNT = 2`・`MAX_COURT_COUNT = 25`・`MAX_ROUNDS = 100` を持つ。集約は `pairing-*` を import しないため `pairing-limits.ts` の `MAX_COURT_COUNT` と同じ値を重ねて持ち、試験で一致を確かめる。`withCourtCount` と `appendRound` の上限はこの定数を使う。
- 補助型（DS-3）: `RosterAddition`・`MemberPair`・`PracticeSessionInput`・`PracticeSessionParts`・`BulkAddResult`・`MatchWinner`・`GenderToken`・`MemberSettingEntry`。`PairingCost` は型と同名の定数オブジェクトで実装する。
- 解釈（DS-4）: `fromIssue` は `REQUIRED`・`TOO_LONG` 以外を `NAME_INVALID_CHAR` にする。`PracticeRound.of` の整合違反は `{field:'round', code:'DUPLICATE'}`。`appendRound`・`replaceLatestRound` の取りこぼし・重複・参加者外は `MEMBER_NOT_FOUND`。`withPairKindAllowed` は名簿に残っていない人なら変更しない。CSV の `lineNumber` はレコード開始の物理行（1始まり）で、見出しは空行を除いた最初のレコードで判定する。
- 保存形式の読み取り（DS-6）: `practice-session-json.ts` は `PracticeSessionJson` と名簿・設定・対戦種類の読み取りを持ち、共通の読み取り部品とラウンド・試合の読み取りは `practice-session-json-reader.ts` に分けた（200行以下の目安）。公開の形は変わらない。
