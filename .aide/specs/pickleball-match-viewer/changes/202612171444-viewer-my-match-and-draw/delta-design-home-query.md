# 差分設計: ViewerHomeQuery（自分の試合の基準ラウンド）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割
> 対象: `src/application/viewer/viewer-home-query.ts`（D-003）。`round-navigation.ts`・ドメイン層は変更しない。

## 変更対象1: 型 `RoundBaseKind`・`HomeBase`・`HomeRoundCard`

### before
```ts
/** 自分の試合のラウンドカードの基準。次の試合があればそのラウンド、無ければ現在ラウンド。 */
export type RoundBaseKind = 'NextMatch' | 'CurrentRound';
export interface HomeRoundCard {
  readonly baseKind: RoundBaseKind;
  readonly entry: ParticipantRound;
  readonly navigation: RoundNavigation;
}
interface HomeBase { readonly round: number; readonly kind: RoundBaseKind; }
```
### after
```ts
/** V-HOME の基準ラウンド1つ分の予定。名前が試合表に無い・試合表が無いときは持たない（null）。 */
export interface HomeRoundCard {
  readonly entry: ParticipantRound;
}
```
`RoundBaseKind`・`HomeBase` を削除する。`HomeSelection`・`HomeView` は型の形を変えない（`roundCard: HomeRoundCard | null` のまま）。`RoundNavigation` の import は `RoundView` が使うため残す。
### 変更理由
カードの題（次の試合／現在ラウンド）と前後切替・戻るが画面から無くなる（REQ-C-002・AC-017・AC-018）ため、題の種類と切替の動作を持つ必要が無い。

## 変更対象2: `ViewerHomeQuery.buildHome` と `buildRoundCard`

### before
`buildHome(snapshot, selected, pinnedRound: number | null = null)`。`buildRoundCard(snapshot, selected, result, pinnedRound)` が `baseOfHome` で基準を求め、`resolveRoundNavigation({ baseRound, pinnedRound, roundCount: schedule.length })` で表示ラウンドを決めて `{ baseKind, entry, navigation }` を返す。
### after
```ts
buildHome(snapshot: EventSnapshot, selected: PlayerName | null): HomeView
// private buildRoundCard(snapshot, selected, result): HomeRoundCard | null
//   const base = this.baseOfHome(snapshot, result);          // number | null
//   if (base === null) return null;
//   const schedule = this.finder.scheduleOf(snapshot, selected);
//   const entry = schedule[Math.min(base, schedule.length) - 1];   // 範囲外は最終ラウンドへ丸める（現行の clamp と同じ結果）
//   return entry === undefined ? null : { entry };
```
処理: ヘッダー組み立てと `NoSelection` の返しは現行どおり。`result = finder.find(...)` はカード・終了判定・「この後の予定」に使うため引き続き 1 回だけ呼ぶ。固定表示の引数を受け取らない。
### 変更理由
自分の試合は固定表示を持たない（UR-038 の改訂・AC-020）。範囲外の丸めは、現行の `resolveRoundNavigation` の `clamp` と同じ結果を保つ（試合表のラウンド数を超えた現在ラウンドの扱いを変えない）。

## 変更対象3: `baseOfHome`（基準ラウンドの唯一の定義）

### before
```ts
private baseOfHome(snapshot, result): HomeBase | null {
  if (result.status === 'NotInTable') return null;
  if (result.next !== null) return { round: result.next.round.value, kind: 'NextMatch' };
  return { round: Math.max(snapshot.event.currentRound.toInt(), 1), kind: 'CurrentRound' };
}
```
### after
```ts
/** 自分の試合の基準ラウンド（唯一の定義）。名前が試合表に無ければ null。未開始は最初に出場するラウンド（無ければ 1）、開始後は現在ラウンド。 */
private baseOfHome(snapshot: EventSnapshot, result: NextMatchResult): number | null {
  if (result.status === 'NotInTable') return null;
  if (result.status === 'Waiting') return result.next?.round.value ?? 1;
  return Math.max(snapshot.event.currentRound.toInt(), 1);
}
```
処理概要: `NextMatchFinder.find` の `status` で分岐する。`Playing`・`Resting`・`Finished` はいずれも現在ラウンド（AC-012〜AC-015）。`Waiting` は `find` が `next = firstPlayAfter(0)`（最初に出場するラウンド）を返す（AC-011）。
### 変更理由
ユーザー要望「今のラウンドが休憩なら休憩と出す」。「次の試合」でなく「現在ラウンド優先」にする（approach.md の解釈の記録：差し替えは本メソッド 1 か所）。ドメイン層は変えず、既存の `status`・`next`・`currentRound` で組める。

## 変更対象4: `ViewerHomeQuery.settlePins`

### before
```ts
const round = settlePinnedRound({ baseRound: this.baseOfRound(snapshot), pinnedRound: pinned.round, roundCount });
const homeBase = selected === null ? null : this.baseOfHome(snapshot, this.finder.find(snapshot, selected));
const home = settlePinnedRound({ baseRound: homeBase === null ? null : homeBase.round, pinnedRound: pinned.home, roundCount });
return round === pinned.round && home === pinned.home ? pinned : { home, round };
```
### after
```ts
const round = settlePinnedRound({ baseRound: this.baseOfRound(snapshot), pinnedRound: pinned.round, roundCount });
return round === pinned.round && pinned.home === null ? pinned : { home: null, round };
```
シグネチャ `settlePins(snapshot, selected, pinned): PinnedRounds` は変更しない（`selected` は使わなくなるが、呼び出し元 `handlers.ts` を変えないために引数の位置と名前を残す。`selected` は未使用引数のうち最後ではない（後ろの `pinned` が使われる）ため、lint の `no-unused-vars`〔既定の `args: after-used`〕に掛からない。実装時に lint で確認し、掛かる場合は名前を `_selected` に改める）。docコメントの `@param selected` は「現在は使わない（呼び出し側の互換のために残す）」と書く。
### 変更理由
自分の試合は固定表示を持たないため、`home` は常に解除（null）にそろえる。万一 `home` が設定されても（属性の書き換え等）、次の再描画で無害化される（`handlers.ts` を変更せずに済む）。

## 変更しないもの

`buildRound`・`baseOfRound`・`buildPicker`・`buildHeader`、`round-navigation.ts`（`PinnedRounds`・`NO_PINNED_ROUNDS`・`resolveRoundNavigation`・`settlePinnedRound`）、`NextMatchFinder`。

## テスト観点（D-013）

- 基準ラウンド: 未開始＋最初の出場ラウンドあり→そのラウンド、現在ラウンドが出場→そのラウンド、現在ラウンドが休憩→そのラウンド（kind=Rest）、欠席（OPEN にされた人の欠席開始以降）→そのラウンド（kind=Absent）、現在ラウンド以降に出場なし→現在ラウンド（`result.status==='Finished'` も確認）、名前が試合表に無い→`roundCard` が null。
- 範囲外の現在ラウンド（試合表のラウンド数を超える）は最終ラウンドへ丸める。
- `buildHome` は第 3 引数を受け取らない（型検査）。`settlePins` は `home` を常に null にそろえ、`round` は現行どおり整理する。
