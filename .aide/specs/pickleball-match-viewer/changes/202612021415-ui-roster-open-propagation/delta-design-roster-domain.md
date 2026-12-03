# 差分設計: 名簿・欠席者・OPEN 伝播のドメイン（REQ-C-004・REQ-C-005）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割
> 対象（ドメイン層）: `src/domain/event/roster.ts`（変更）・`absent-entry.ts`（新規）・`roster-extractor.ts`（新規）・`event.ts`（型追従のみ）・`event-snapshot.ts`（変更）、`src/domain/match-table/match-table.ts`（変更）・`open-propagation-plan.ts`（新規）、`src/domain/match-table-import/`（`match-table-import-validator.ts`・`import-issue.ts`・`match-table-import-report.ts`の変更）。クラスの責務・公開メソッドの一覧は delta-object-design.md の1章。本書は、メソッドごとの処理概要・事前条件・事後条件・エラー・before→after を定める。実装コードは書かない。
> 規則の出典: approach.md「未決事項の決定」(a)〜(c)・「OPEN伝播の規則」・「名簿の自動作成の規則」。

## 変更対象1: `Roster`

### 1-1. 生成（`parse`・`of`・新しい `fromStoredTeams`）
#### before
- `Roster.parse(team1Lines: string[], team2Lines: string[]): Result<Roster, ValidationIssue[]>`: 行（空行は無視）を `PlayerName.parse` で検証し、全チーム横断の重複と「1チーム50名超」を指摘（`field: 'team1' | 'team2'`・`code: 'DUPLICATE' | 'TOO_LONG'`、`params.line`）。
- `Roster.of(team1, team2)`: 検証済みの名前の並びから生成。重複・50名超なら `DomainValidationError`。
#### after
- `Roster.parse`: **削除**（運営の名簿入力を廃止するため。呼び出し元は `EventAdminService.saveRoster` のみ）。
- `Roster.of(members: readonly PlayerName[], absent: readonly AbsentEntry[] = []): Roster`
  - 事前条件: `members` は `PlayerName.key`（正規化済みの値）が一意。件数は 0〜`Roster.MAX_MEMBERS`（100）。`absent` の各 `name` は `members` に含まれ、同じ名前は1回だけ。
  - 事後条件: `members` の順（保存順）を保つ。`absent` は `members` の順に整列して保持する。
  - エラー: 違反があれば `DomainValidationError`（`field: 'members' | 'absent'`・`code: 'DUPLICATE'`〔`params.name`〕・`'TOO_LONG'`〔`params.max=100`〕・`'INVALID_FORMAT'`〔`absent` の名前が `members` に無い〕）。
- `Roster.fromStoredTeams(team1: readonly PlayerName[], team2: readonly PlayerName[], absent: readonly AbsentEntry[] = []): Roster`（新規）: 保存済みの旧形（チーム別）を、team1 の後ろに team2 をつなげた1つの一覧にして `Roster.of` で生成する。`get_snapshot` に `members` が無い旧形の読み取りと、手入力で保存済みの既存イベント（U-5）のために使う。チームの区別は捨てる。
#### 変更理由
AC-002・AC-005（チームを分けない名簿・運営の名簿入力の廃止）と、U-5（既存イベントの名簿は再取込までそのまま1つの一覧として使う）。上限を全体100名にするのは approach.md 未決事項(b)（保存は既存の `team`・`position` の制約の中で、先頭50名を `team=1`、51人目以降を `team=2` に入れる）。

### 1-2. 問い合わせ（`allNames`・`contains`・`teamOf`・`size`・`isEmpty`・新規 `activeAt`・`isAbsentAt`・`absentFromRoundOf`）
| メソッド | before | after |
|---|---|---|
| `allNames()` | チーム1→チーム2の順の全員 | `members`（保存順）の全員。欠席者を含む |
| `contains(name)` | `teamOf(name) !== null` | `members` のいずれかが `name` と等しいか |
| `teamOf(name)` | 所属チーム（1・2・null） | **削除**（チームの概念を持たない。呼び出し元は `contains` のみ） |
| `size()`・`isEmpty()` | `team1.length + team2.length` | `members.length` |
| `activeAt(round: RoundNumber): PlayerName[]`（新規） | — | `members` から、`isAbsentAt(name, round)` が真の人を除いた並び（名簿順）。休憩者・割当候補の元になる |
| `isAbsentAt(name, round): boolean`（新規） | — | `absent` に `name` があり、その `fromRound.value <= round.value` なら真。名簿に無い名前は偽 |
| `absentFromRoundOf(name): RoundNumber \| null`（新規） | — | 欠席の開始ラウンド。欠席でなければ null |
| プロパティ `team1`・`team2` | あり | **削除**。代わりに `members`・`absent` |

## 変更対象2: `AbsentEntry`（新規）と `RosterExtractor`（新規）

### 2-1. `AbsentEntry`
- `static of(name: PlayerName, fromRound: RoundNumber): AbsentEntry`。`isAbsentAt(round)`＝`round.value >= fromRound.value`。`equals(other)`＝名前と開始ラウンドが等しい。不変。
- 変更理由: 欠席者を「名前＋開始ラウンド」の値として持つ（保存は `roster_members.absent_from_round`。DB の「そのラウンド以降は欠席」と1対1）。

### 2-2. `RosterExtractor.extract(matches: readonly Match[]): PlayerName[]`
- 処理概要: 試合を、ラウンド昇順→コート昇順に並べ（入力が順不同でも、内部で `match.round`・`match.court` で整列する）、各試合の枠を ペア1の1人目→ペア1の2人目→ペア2の1人目→ペア2の2人目の順に走査する。OPEN の枠は飛ばす。名前（`PlayerName.key`＝完全一致）が既出なら飛ばす。初出の順に並べて返す。
- 事前条件: なし（空配列は空配列を返す）。事後条件: 重複なし・OPEN を含まない。人数の上限は検証しない（呼び出し側が `Roster.MAX_MEMBERS` と比べる）。
- 出典・理由: approach.md「名簿の自動作成の規則」。名前の分け方（区切り文字「・」「/」「／」「,」「、」）は、既存の取込パーサー・検証（`parsePairCell`）が行った後の枠（OPEN は null 相当の `Slot.open()`）だけを入力にするため、OPEN の文字列が名簿に入らない（AC-007）。DB の `admin_import_match_table` が同じ規則（同じ並び・完全一致の重複排除）で名簿を作り、結果が一致することを統合試験で確認する（R4）。
- 使い方: ①`MatchTableImportValidator`（上限超過の検出）、②取込プレビューの「出場者◯名」。名簿の保存には使わない（保存の正は DB）。

## 変更対象3: `EventSnapshot`・`MatchTable`

### 3-1. `EventSnapshot.restPlayersOf(round)`
- before: 試合表が無ければ `roster.allNames()`。あれば `matchTable.restPlayersOf(round, roster)`。
- after: 試合表が無ければ `roster.activeAt(round)`。あれば `matchTable.restPlayersOf(round, roster)`（欠席者は除かれる）。
- 変更理由: AC-007（欠席者を休憩者・割当候補に出さない）。試合表が無いとき（取込前）は、名簿は空か手入力の旧名簿であり、欠席者の記録も無いため結果は従来と同じ。

### 3-2. `MatchTable`
| メソッド | before | after | 変更理由 |
|---|---|---|---|
| `restPlayersOf(round, roster)` | `roster.allNames()` から、そのラウンドの出場者を除く（名簿順） | `roster.activeAt(round)` から、そのラウンドの出場者を除く（名簿順） | 欠席者を除く |
| `assignRestPlayer(ref, name, roster)` | 枠が OPEN でなければ `SlotNotOpenError`。名前が `restPlayersOf` に無ければ `NotRestPlayerError` | 同じ。`restPlayersOf` が欠席者を除くため、欠席者を割り当てようとすると `NotRestPlayerError`（コードの追加なし） | AC-007 |
| `namesNotIn(roster)` | 試合表にあって名簿に無い名前 | **削除**（呼び出し元は `saveRoster` のみ。名簿は試合表から作るため、取込時には起こらない） | 未使用になる |
| `openSlot(ref)`・`renameSlot`・`slotAt`・`participantsOf`・`appears`・`highestUsedCourt` 等 | — | 変更なし | — |
- 後方互換: `restPlayersOf`・`assignRestPlayer` の引数・戻りの型は変わらない（`Roster` の中身が変わる）。

### 3-3. `Event`
`replaceRoster(roster)`・`isRosterMember(name)` は引数・戻りの型の追従のみ（変更なし）。取込・OPEN 化の保存結果は、ゲートウェイの成功後に `get_snapshot` を再取得して画面へ反映する（既存の `AdminWorkspace` の方式。ローカルでの状態の組み立ては行わない）。

## 変更対象4: `OpenPropagationPlan`（新規）
- `static of(table: MatchTable, origin: SlotRef): OpenPropagationPlan`
  - 処理概要: `table.slotAt(origin)` で起点の枠を取る（無ければ `SlotNotFoundError`）。起点が OPEN なら、`originalName = null`・`slots = []`・`absentFromRound = null` の「変更なし」の計画を返す。名前 N があれば、`table.matches` のうち `round >= origin.round` の全試合の全枠（位置0〜3）を走査し、名前が N と等しい枠の `SlotRef`（ラウンド・コート・位置）を集める。起点は必ず含まれる。`absentFromRound = origin.round`。
  - 事後条件: `slots` はラウンド・コート・位置の昇順。N が休憩で出ていないラウンドの枠は含まれない（エラーにしない。AC-004）。すでに別の名前に置き換えられた枠は含まれない（U-7）。起点より前のラウンドの枠は含まれない（AC-002）。
  - 使い方: ①`MatchTableEditService.openSlot` が「変更なし」を判定する、②通知（通知欄）の件数の期待値、③試験の期待値。保存と Undo の正は DB の新RPC の結果（計画と結果が食い違えば、結果の件数を表示する）。
  - **`absentFromRound` は「表示用の目安」**（判断済み C-3）。計画では起点のラウンドを入れるが、確定値は RPC の戻り値に基づく: DB は欠席の開始ラウンドを `least(coalesce(previous, p_round), p_round)`（すでに欠席記録があれば、小さい方のラウンド）として保存する。画面（欠席の表示・警告・休憩者の算出）は、RPC 成功後に `get_snapshot` を再取得して得た `roster.absent`（確定値）で更新し、`OpenPropagationPlan.absentFromRound` を画面状態の更新に使わない。例: すでにラウンド2から欠席として記録された人を、ラウンド4で再び OPEN にした場合、計画は4、確定値は2（RPC の `previous_absent_from_round` が2）。試験の期待値には「計画と確定値が異なるのは、すでに欠席の記録があるときだけ」を含める。
- メソッド: `isNoChange(): boolean`・`slotCount(): number`・`roundsAffected(): number`（`slots` のラウンドの種類数）。
- 変更理由: 「どの枠が OPEN になるか」はドメインのルール（U-7・AC-001〜004）であり、画面・サービスに分散させず1か所に持つ。`MatchTable.openSlot(ref)`（1枠）は別の操作（枠単位）として残す。

## 変更対象5: 取込検証（`MatchTableImportValidator`・`ImportIssueCode`・`MatchTableImportReport`）
### before
`validate(eventId, rows, settings, roster)`: 解析（ラウンド・コート・ペア）→ 重複・欠番の検査 → `collectWarnings(parsed, roster)`（名簿が空なら `ROSTER_EMPTY_SKIPPED`、そうでなければ名簿に無い名前を `NAME_NOT_IN_ROSTER`）と同一ラウンドの同名重複 `NAME_DUPLICATE_IN_ROUND` → エラーが無ければ `MatchTable.create`。
### after
- `validate(eventId, rows, settings)`（名簿の引数を削除）。
- 警告は同一ラウンドの同名重複 `NAME_DUPLICATE_IN_ROUND` のみ（`collectWarnings` から名簿照合を削除）。
- 名簿の上限: 完全に解析できた全行（`isComplete`）から `Match` を作り、`RosterExtractor.extract` の件数が `Roster.MAX_MEMBERS`（100）を超えるとき、エラー `ROSTER_TOO_LARGE`（`rowNumber: null`・`column: null`・`params: { count, max }`）を1件追加する。他のエラーがあってもこの判定は行う（運営が1回の検証で全指摘を見られるように。既存の「全指摘を1回で返す」方針）。
- `ImportSummary` に `rosterCount: number`（完全に解析できた行からの出場者数。解析できた行が無ければ 0）を追加する。
- コンストラクタ: `constructor(private readonly rosterExtractor: RosterExtractor = new RosterExtractor())`（既定値あり。既存の `new MatchTableImportValidator()` の呼び出しはそのまま動く）。
- `ImportIssueCode`: `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` を削除。エラーに `ROSTER_TOO_LARGE` を追加。
### 変更理由
AC-006（名簿照合の警告を外す。列の欠け・コート数の超過の検出は変えない）と、approach.md 未決事項(b)（100名超過は取込を拒否）。

## 変更対象6: 次の試合・休憩の判定（`ParticipantRound`・`NextMatchFinder`）と V-HOME の表示（`view-text.ts`・`render-home.ts`）

> **変更理由: Step11 OP-04 で発見した設計漏れ**（追加日: 2026-12-02。タスク D-080）。当初の差分設計は「`NextMatchFinder`・`participant-round.ts` は名簿を直接参照しない。`restPlayersOf` 経由のため変更なし」としたが、欠席者（OPEN にした人）が閲覧ページで自分の名前を選ぶと、欠席開始以降のラウンドが「休憩」と表示された（試験 OP-04 で「R3 休憩／R4 休憩」）。変更要件 U-3（欠席者は休憩者として扱わない）と、impact-analysis.md の UR-003 の行（欠席者は「欠席または未登録」の表示）に反する。休憩者の一覧（`restPlayersOf`）は正しく欠席者を除いていたが、本人向けの「自分の予定」の組み立ては別経路（`participantRound`）で、名簿の欠席者の記録を見ていなかった。

### 6-1. `ParticipantRound`（`src/domain/query/participant-round.ts`）
- before: `Match`（試合）か `Rest`（休憩。`round`・`startTime`）の2種。
- after: 3種目 `Absent`（欠席。`round`・`startTime`）を追加する。`Rest` と同じ形（試合の詳細を持たない）。
- 変更理由: 欠席と休憩を型で区別し、表示側が取り違えない（OCP: 既存の2種は変えない）。

### 6-2. `NextMatchFinder`（`src/domain/query/next-match-finder.ts`）
- before: 1ラウンド分の予定は、名前がそのラウンドの出場者なら `Match`、そうでなければ常に `Rest`。
- after: そのラウンドの出場者なら `Match`（欠席の記録があっても、出場している以上は `Match`。R7 の食い違いで欠席者が試合に出ている場合を含む）。出場者でなく、`snapshot.event.roster.isAbsentAt(name, round)` が真なら `Absent`。それ以外は `Rest`。
- 判定（`find`）の分岐は変えない。
  - 試合表のどこにも名前が無い（全ラウンド欠席を含む）→ 従来どおり `NotInTable`（「欠席または未登録」）。
  - 欠席開始より前のラウンド → 従来どおり（`Match` か `Rest`）。
  - 欠席開始以降に出場が無いとき、`next` は `null` のため、現在ラウンドが欠席開始以降なら従来の規則どおり `Finished`（「今日の試合は終了しました」）、未開始なら `Waiting`（`next` は欠席開始より前の最初の出場。無ければ `null`）になる。次の試合のカードに欠席のラウンドは出ない（`next` は出場するラウンドだけ）。
  - 現在ラウンドが欠席で、後のラウンドに出場がある（R7 の食い違い）ときは `Resting`（`current` は `Absent`、`next` は後の出場）。
- 「この後の予定」（`upcoming`）には、欠席のラウンドを `Absent` として時刻順に含める。
- 事前・事後条件: 引数・戻りの型は変えない。`roster` は `snapshot.event.roster` から読む（`NextMatchFinder` の引数は増やさない）。欠席の記録が無い人の結果は、従来と同じ。

### 6-3. `NextMatchResult`（`next-match-result.ts`）・`ViewerHomeQuery`（`viewer-home-query.ts`）
- 型・コードの変更なし。`NextMatchResult.current/next/upcoming` の要素型 `ParticipantRound` が3種になるだけで、`ViewerHomeQuery.buildHome` は判定結果を素通しする。実装WFでは、この素通し（欠席者の `upcoming` に `Absent` が入る）を `viewer-home-query.test.ts` の試験で確認する。

### 6-4. `view-text.ts`（表示文言と文字列化）
| 項目 | before | after |
|---|---|---|
| `VIEWER_MESSAGES` | `restNow`「今は休憩」・`restBadge`「休憩」ほか | 追加: `absentNow: '今は欠席'`、`absentBadge: '欠席'`（既存の言い回し・命名に合わせる。他の文言は変更しない。UR-003・UC-009 の文言は変更しない） |
| `toLines(entry)`（非公開） | `Rest` は試合の詳細（コート・パートナー・相手）が `null` | `Absent` も `Rest` と同じく詳細が `null` |
| `toUpcoming(entry)`（非公開） | `Rest`→`{ label: 'R3 19:41', kind: 'Rest' }`、`Match`→コート付き | `Absent`→`{ label: 'R3 19:41', kind: 'Absent' }`。`UpcomingLine.kind` は `'Match' \| 'Rest' \| 'Absent'` |
| `describeNextMatch(result)` | `Resting`→カード `rest` | 同じ。ただし `current` が `Absent` の `Resting`（R7 の食い違い）→カード `absent`（`lines` に現在ラウンド、`next` に次の試合）。`NextMatchCardKind` に `'absent'` を追加 |

### 6-5. `render-home.ts`（V-HOME）
| 項目 | before | after |
|---|---|---|
| 「この後の予定」の行 | 休憩の行は時刻の後に「休憩」バッジ | 欠席の行は時刻の後に「欠席」バッジ（見た目は休憩のバッジと同じ部品 `badge rest` を使い、文字だけ `M.absentBadge`。新しい色は作らない） |
| カード | `rest`→「今は休憩」＋「休憩」バッジ | 追加: `absent`→「今は欠席」＋「欠席」バッジ（`rest` と同じ構造） |
| 欠席者の表示（例: R1・R2 に出場、R3 から欠席。現在ラウンド R3、イベントは4ラウンド） | 「今日の試合は終了しました」＋「この後の予定」に `R3 休憩`・`R4 休憩` | 「今日の試合は終了しました」＋「この後の予定」に `R3 欠席`・`R4 欠席`（「休憩」の文字は出ない） |

- V-ALL（全コート一覧）は変更しない（休憩者の列は `restPlayersOf` で、欠席者は元から除かれている）。

### 6-6. テスト観点（実装WFのテスト設計へ。D-080）
- `NextMatchFinder`: 欠席開始（n）より前は `Match`/`Rest` のまま／開始ラウンドちょうどと以降は `Absent`（境界: n-1・n・n+1）／全ラウンド欠席（試合表に名前なし）は `NotInTable`／欠席者でも出場しているラウンドは `Match`／現在ラウンドが欠席開始以降で後に出場なし→`Finished`、`upcoming` は `Absent` を含み `Rest` を含まない／未開始（`Waiting`）で `next` は欠席開始より前の出場／現在ラウンドが欠席で後に出場あり→`Resting`（`current.kind === 'Absent'`）／欠席の記録が無い人は従来どおり `Rest`。
- `ViewerHomeQuery.buildHome`: 欠席者を選ぶと `result.upcoming` に `Absent` が入る（素通し）。
- `view-text`: `describeNextMatch` が `Absent` を `kind: 'Absent'` の行にする／`absent` カード／文言 `absentNow`・`absentBadge`／欠席者の「この後の予定」に「休憩」の行が無い。
- `render-home`（実ブラウザ）: 欠席者の V-HOME に「欠席」バッジが並び「休憩」バッジが無い。欠席の記録が無い休憩者は従来どおり「休憩」。幅360px で崩れない。

## 例外・不変条件のまとめ
| 型 | 追加・変更 |
|---|---|
| `DomainValidationError`（既存） | `Roster.of` が `field: 'members' \| 'absent'` の指摘を持つ |
| `NotRestPlayerError`（既存） | 欠席者の割当でも使う（新しい例外型は作らない） |
| `SlotNotFoundError`（既存） | `OpenPropagationPlan.of` の起点が無いとき |
| 不変条件 | 名簿は一意・100名以内。欠席者は名簿の一員。欠席の開始ラウンドは 1〜30 |

## テスト観点（実装WFのテスト設計へ）
- `Roster`: 空・1名・100名ちょうど・101名（拒否）／重複／欠席者が members に無い／`activeAt` の境界（開始ラウンドの前後）／`fromStoredTeams` の並び・チームを問わない一意性。
- `RosterExtractor`: 並び（ラウンド・コート・位置の初出順。入力が順不同でも同じ）／OPEN の除外／完全一致の重複排除（大文字小文字・全角半角は正規化後の値で比べる）／空。
- `OpenPropagationPlan`: n 以降のみ・同名のみ・別の人に置き換え済みの枠は含めない・起点が OPEN なら変更なし・同じラウンドの同名重複（すべて含める）・休憩のラウンドはスキップ・最終ラウンドの起点・存在しない起点。
- `MatchTable.restPlayersOf`・`assignRestPlayer`: 欠席者を除外／欠席者を割り当てようとすると `NotRestPlayerError`／開始ラウンドより前のラウンドでは休憩者に含まれる。
- 取込検証: 100名ちょうど OK・101名で `ROSTER_TOO_LARGE`／名簿照合の警告が出ない／`rosterCount`／エラーがあっても上限判定が働く。
