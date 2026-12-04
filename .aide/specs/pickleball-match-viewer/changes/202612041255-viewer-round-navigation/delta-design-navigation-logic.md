# 差分設計: ラウンド切替の判断（ドメイン・アプリケーション層）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割。対象: `NextMatchFinder.scheduleOf`（追加）・`round-navigation.ts`（新規）・`ViewerHomeQuery`（変更）。型・役割・公開メソッドの一覧は delta-object-design.md、層の位置づけは delta-ddd-modeling.md を参照。ここには before→after と処理の詳細を書く（実装コードは書かない）。

## 変更対象1: `NextMatchFinder`（src/domain/query/next-match-finder.ts）

### before
```ts
export class NextMatchFinder {
  find(snapshot: EventSnapshot, name: PlayerName): NextMatchResult { … }
  private participantRound(snapshot, name, round, plays): ParticipantRound { … }
}
```
`find` が返す `upcoming` は現在ラウンド以降（未開始は全ラウンド）だけで、現在より前の自分のラウンドを取り出す手段が無い。

### after
```ts
export class NextMatchFinder {
  find(snapshot: EventSnapshot, name: PlayerName): NextMatchResult { … }   // 変更なし（コードも変えない）
  /** 選んだ名前の、ラウンド1〜最終ラウンドの予定をラウンド順に返す。名前が試合表に無い・試合表が無いときは空。 */
  scheduleOf(snapshot: EventSnapshot, name: PlayerName): ParticipantRound[]   // 追加
  private participantRound(…) { … }                                          // 変更なし
}
```
処理（`scheduleOf`）:
1. `table = snapshot.matchTable`。`table === null` または `!table.appears(name)` なら `[]`。
2. `roundCount = table.roundCount()`。1〜`roundCount` の各ラウンド r について、`plays = table.participantsOf(RoundNumber.of(r)).some(p => p.equals(name))` を求め、`this.participantRound(snapshot, name, r, plays)` を要素とする。（`find` の内部の同じ判定を、`find` に手を入れずに1行だけ重ねて書く。D-N04）
3. 結果の i 番目の要素の `round.value` は i+1。

### 変更理由
前のラウンドへ戻る（AC-019）ために、現在より前の自分のラウンドが要る。既存の `find` を変えずにメソッドを追加すれば、既存の挙動・試験に影響しない（OCP）。休憩・欠席の判定（D-080）は既存の `participantRound` を使うので二重にならない。後方互換: あり（追加のみ）。

### インターフェース影響
`find`・`NextMatchResult`・`ParticipantRound` のシグネチャは変わらない。`scheduleOf` の呼び出し元は `ViewerHomeQuery.buildHome`・`settlePins` だけ（新規）。

## 新規追加1: `round-navigation.ts`（src/application/viewer/round-navigation.ts）

型 `RoundMove`・`RoundNavigation`・`PinnedRounds`・定数 `NO_PINNED_ROUNDS`、関数 `resolveRoundNavigation`・`settlePinnedRound` を定義する（型と規則の全文は delta-object-design.md）。この節では処理の確定事項と、2画面での使い方を示す。

### `resolveRoundNavigation` の処理（疑似手順）
1. 入力検査: `roundCount` が1以上の整数でない、`baseRound`・`pinnedRound`（null でないとき）が整数でない → `RangeError`。
2. `clamp(n) = min(max(n, 1), roundCount)`。`base = clamp(baseRound)`、`pinned = pinnedRound === null ? null : clamp(pinnedRound)`。
3. `displayRound = pinned ?? base`、`isBase = displayRound === base`。
4. `moveTo(r) = { round: r, pin: r === base ? null : r }`。
5. `previous = displayRound > 1 ? moveTo(displayRound - 1) : null`、`next = displayRound < roundCount ? moveTo(displayRound + 1) : null`、`back = isBase ? null : { round: base, pin: null }`。

### `settlePinnedRound` の処理
1. `pinnedRound === null` → null。`roundCount < 1`・`baseRound === null`・`pinnedRound` が整数でない → null（持ち越さない）。
2. `pinned = clamp(pinnedRound)`、`base = clamp(baseRound)`（`clamp` は同じ定義）。`pinned === base` なら null、そうでなければ `pinned`。

### 使い方（2画面で同じ）
| 画面 | baseRound | pinnedRound | roundCount |
|---|---|---|---|
| V-ROUND | `max(現在ラウンド, 1)` | `ViewerUiState.pinned.round` | 試合表のラウンド数 |
| V-HOME（ラウンドカード） | 次の試合のラウンド。無ければ `max(現在ラウンド, 1)` | `ViewerUiState.pinned.home` | 自分の予定の数（＝試合表のラウンド数） |

### 設計判断
- D-N03: クラスにしない。状態を持たず、差し替える振る舞いも無い1判断なので、純粋関数で足りる（delta-ddd-modeling.md 変更1）。ファイルをアプリケーション層に置く理由: 画面（presentation）に置くと V-HOME と V-ROUND が別々に規則を持ちやすく、`ViewerHomeQuery`（アプリケーション層）が `RoundNavigation` を表示用データに含めるため、依存の向き（presentation → application）に合わせる。
- 押したあとの `pin` を関数が決めて返す（`RoundMove.pin`）。ハンドラは `data-pin` の値を保存するだけで、基準を知らなくてよい。
- AC-008・AC-020: 端では `previous`/`next` が null。`roundCount` が1のときは前後とも null（ボタンは両方無効）。

## 変更対象2: `ViewerHomeQuery`（src/application/viewer/viewer-home-query.ts）

### before
```ts
export interface AllView extends HeaderInfo { readonly rounds: readonly RoundOverview[]; readonly courtCount: number }
export type HomeSelection =
  | { kind: 'NoSelection' }
  | { kind: 'Selected'; name: PlayerName; result: NextMatchResult };
export class ViewerHomeQuery {
  buildHome(snapshot: EventSnapshot, selected: PlayerName | null): HomeView
  buildAll(snapshot: EventSnapshot): AllView        // 全ラウンド（overviewBuilder.build）
  buildPicker(snapshot, selected): PickerView
  private buildHeader(snapshot): HeaderInfo
}
```

### after
```ts
export type RoundBaseKind = 'NextMatch' | 'CurrentRound';
export interface HomeRoundCard { readonly baseKind: RoundBaseKind; readonly entry: ParticipantRound; readonly navigation: RoundNavigation }
export type HomeSelection =
  | { kind: 'NoSelection' }
  | { kind: 'Selected'; name: PlayerName; result: NextMatchResult; roundCard: HomeRoundCard | null };
export interface RoundView extends HeaderInfo {
  readonly roundCount: number;          // 試合表のラウンド数（未登録は 0）
  readonly courtCount: number;          // イベント設定のコート数
  readonly isNotStarted: boolean;       // 現在ラウンドが未開始（基準＝ラウンド1）
  readonly overview: RoundOverview | null;       // 表示ラウンド1つ分。試合表なしは null
  readonly navigation: RoundNavigation | null;   // 同上
}
export class ViewerHomeQuery {
  buildHome(snapshot, selected, pinnedRound: number | null = null): HomeView   // 引数追加（既定値あり）
  buildRound(snapshot: EventSnapshot, pinnedRound: number | null = null): RoundView          // 新設
  settlePins(snapshot: EventSnapshot, selected: PlayerName | null, pinned: PinnedRounds): PinnedRounds   // 新設
  buildPicker(snapshot, selected): PickerView       // 変更なし
  private buildHeader(snapshot): HeaderInfo         // 変更なし
  private baseOfRound(snapshot: EventSnapshot): number | null                                   // 新設: 現在ラウンド画面の基準（唯一の定義）
  private baseOfHome(snapshot: EventSnapshot, result: NextMatchResult): { round: number; kind: RoundBaseKind } | null   // 新設: 自分の試合の基準（唯一の定義）
}
```
`AllView`・`buildAll` は削除する。

### 処理の詳細
**`buildHome`（`Selected` のとき）**
1. `result = finder.find(snapshot, selected)`（従来どおり）。
2. `result.status === 'NotInTable'` → `roundCard: null`（AC-018。試合表なしもここに入る）。
3. それ以外: `schedule = finder.scheduleOf(snapshot, selected)`（長さ＝ラウンド数）。基準は**非公開メソッド `baseOfHome(snapshot, result)`**で決める（下記「基準の決め方」。AC-021）。`navigation = resolveRoundNavigation({ baseRound, pinnedRound, roundCount: schedule.length })`。`entry = schedule[navigation.displayRound - 1]`。`entry` が無ければ（想定外）`roundCard: null`。
4. `{ kind: 'Selected', name, result, roundCard: { baseKind, entry, navigation } }`。`NoSelection` は従来どおり。

**`buildRound`**
1. `header = buildHeader(snapshot)`、`roundCount = snapshot.roundCount()`、`courtCount = snapshot.event.settings.courtCount`、`isNotStarted = snapshot.event.currentRound.isNotStarted()`。
2. `roundCount === 0`（試合表なし）→ `overview: null, navigation: null`（AC-006）。
3. それ以外: `baseRound = baseOfRound(snapshot)`（下記「基準の決め方」）。`navigation = resolveRoundNavigation({ baseRound, pinnedRound, roundCount })`。`overview = overviewBuilder.buildRound(snapshot, RoundNumber.of(navigation.displayRound))`（`isCurrent` は表示ラウンドが現在ラウンドのときだけ true。AC-009）。

**`settlePins`**
1. `roundCount = snapshot.roundCount()`。`round = settlePinnedRound({ baseRound: baseOfRound(snapshot), pinnedRound: pinned.round, roundCount })`。
2. `home`: `selected === null` なら null。それ以外は `result = finder.find(snapshot, selected)` を求め、`baseOfHome(snapshot, result)`（`NotInTable` は null）の `round` を基準にして `settlePinnedRound({ baseRound, pinnedRound: pinned.home, roundCount })`。
3. `round === pinned.round && home === pinned.home` なら `pinned` をそのまま返す。違えば `{ home, round }`。

### 基準の決め方（非公開メソッドに1か所ずつ。W-O1 の修正）
基準のラウンドの決め方は、`buildHome`・`buildRound`・`settlePins` が別々に書かず、次の非公開メソッドを共用する。追従の正しさ（AC-015・026）は、描画に使う基準と固定表示の整理に使う基準が同じであることに依存するため、定義を1か所にする。
| メソッド | 入力 | 出力 | 規則 |
|---|---|---|---|
| `baseOfRound` | `snapshot` | `number \| null` | `snapshot.roundCount() >= 1` なら `max(snapshot.event.currentRound.toInt(), 1)`（未開始＝ラウンド1。最終ラウンドが現在ラウンドなら最終ラウンド＝AC-017）。試合表なし（0）は null |
| `baseOfHome` | `snapshot`・`result: NextMatchResult` | `{ round: number; kind: RoundBaseKind } \| null` | `result.status === 'NotInTable'` は null。`result.next !== null` なら `{ round: result.next.round.value, kind: 'NextMatch' }`。無ければ `{ round: max(現在ラウンド, 1), kind: 'CurrentRound' }`（AC-021） |
- 試験: 非公開メソッドを直接は試験せず、`buildRound`・`buildHome`・`settlePins` の結果で、描画の基準と整理の基準が一致すること（固定＝基準のとき `settlePins` が解除し、`buildRound`／`buildHome` の `navigation.isBase` が true になる）を確かめる（delta-design-tests.md）。

### 変更理由
- `buildAll`→`buildRound`: 全ラウンドを返す必要が無くなり（UR-034 廃止）、表示ラウンド1つ分で足りる。`RoundOverviewBuilder.buildRound` は既にあり、運営ページと共用のため変えない。
- `buildHome` の引数追加と `roundCard` の追加: 既存のフィールドは変えず、前後切替に必要な情報だけを足す。基準の決め方を `ViewerHomeQuery` に置くのは、判断が画面（`NextMatchResult` の読み取り）に依存するため。
- `settlePins`: 追従の正しさ（AC-015・026）は「固定表示が基準と同じになったら解除する」ことに依存する。基準の決め方を `buildHome`／`buildRound` と同じ場所に置き、ハンドラは結果を保存するだけにする。

### インターフェース影響
| 変更 | 呼び出し元（Grep 結果） | 影響 |
|---|---|---|
| `buildAll`・`AllView` の削除 | `render-app.ts`（`buildAll`・型は `render-all.ts`・`render-all-table.ts` が使う）、試験（`viewer-home-query.test.ts`〔`buildAll` 7件〕・`render-all.browser.test.ts`・`render-all-table.browser.test.ts`） | 削除・置き換え（運営ページは使わない） |
| `buildHome` の第3引数 | `render-app.ts`・`handlers.ts`（`isRosterName` は `buildPicker`）、試験（`viewer-home-query.test.ts`・`render-home.browser.test.ts`・`view-text.test.ts` は `buildHome` を直接は呼ばない） | 既定値があり、既存の呼び出しはそのまま動く |
| `HomeSelection.Selected.roundCard` | `render-home.ts`・試験（`toEqual` で `selection` 全体を比較している箇所が無いことを確認済み。`result` だけを比較している） | 追加のみ |
