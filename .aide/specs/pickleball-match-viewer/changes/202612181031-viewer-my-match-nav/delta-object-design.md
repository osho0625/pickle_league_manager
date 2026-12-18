# 差分設計（オブジェクト設計）: 基準ラウンドの一元化・前後切替の表示用データ

> 設計系共通スキル（object-design）の mode: delta の結果。既存のオブジェクト設計書・関数仕様書は変更しない。反映は doc-sync が行う。
> 入力: change-requirements.md・impact-analysis.md・approach.md・delta-gui-design.md。GUI への変更要求: なし（GUI の差分のままでクラス・関数を設計できた）。

## 1. NextMatchResult（ドメイン層。`src/domain/query/next-match-result.ts`）

### before
```
NextMatchResult {
  status: 'NotInTable' | 'Waiting' | 'Playing' | 'Resting' | 'Finished'
  current: ParticipantRound | null   // Playing / Resting / Finished のとき現在ラウンドの予定
  next: ParticipantRound | null      // 次に出場するラウンドの予定
  upcoming: ParticipantRound[]       // 「この後の予定」。現在ラウンド以降を時刻順（未開始は全ラウンド）
}
```

### after
```
NextMatchResult {
  status, current, next                 // 不変
  base: ParticipantRound | null         // 追加。基準ラウンドの予定。NotInTable は null
  upcoming: ParticipantRound[]          // 基準ラウンドより後のラウンドを時刻順（基準を含めない）
}
```
- `base` の定義（唯一の定義）: `Waiting`＝自分が最初に出場するラウンド（`next`。出場が無ければラウンド 1）、`Playing`・`Resting`・`Finished`＝現在ラウンド（`current`）、`NotInTable`＝null。
- 不変条件: `base !== null` のとき `upcoming` は `base.round.value` より大きいラウンドだけで、ラウンド順。`current` と `base` は `Waiting` 以外で同じ予定。

### 変更理由
基準ラウンドの決め方が、判定（`find`）と表示用データ（`ViewerHomeQuery.baseOfHome`）の 2 か所で同じ規則になるのを避け、1 か所（判定の結果）に定義する。「この後の予定」を基準より後に絞る規則もそこに置く（画面側で絞り直さない）。

## 2. NextMatchFinder.find（ドメイン層）

### before
- `table === null` または名前が表に無い → `{ status: 'NotInTable', current: null, next: null, upcoming: [] }`
- 未開始（現在ラウンド 0）→ `{ status: 'Waiting', current: null, next: firstPlayAfter(0), upcoming: rangeFrom(1) }`
- 開始後（現在ラウンド n）→ `upcoming = rangeFrom(n)`、`current = roundOf(n)`、`next = firstPlayAfter(n)`。出場なら `Playing`、そうでなければ `next === null` で `Finished`・それ以外 `Resting`

### after
- NotInTable → `{ status: 'NotInTable', current: null, next: null, base: null, upcoming: [] }`
- 未開始 → `next = firstPlayAfter(0)`、`base = next ?? roundOf(1)`、`upcoming = rangeFrom(base.round.value + 1)`。`{ status: 'Waiting', current: null, next, base, upcoming }`
- 開始後（現在ラウンド n）→ `current = roundOf(n)`、`base = current`、`upcoming = rangeFrom(n + 1)`。`status` の決め方（`Playing`・`Finished`・`Resting`）は不変。
- `rangeFrom(first)` は `first` が最終ラウンドを超えるとき空配列（現行どおり）。

### 変更理由
要望「この後の予定には、現在のラウンドは入れない」。未開始では、表示の起点（最初の出場ラウンド）が基準になるため、それより後だけを予定にする（基準より前の休憩のラウンドは予定に出ない）。

### 整合の不変条件の更新（`scheduleOf` との関係）
- before: `status !== 'NotInTable'` のとき、現在ラウンド n（1 以上）では `find(...).upcoming` は `scheduleOf(...).slice(n - 1)` と等しく、未開始（n=0）では全体と等しい。
- after: `status !== 'NotInTable'` のとき、`find(...).upcoming` は `scheduleOf(...).slice(base.round.value)` と等しい（基準ラウンドより後の部分。`base.round.value` は 1 始まりのラウンド番号なので、添字は基準の次から）。`scheduleOf` は不変。

## 3. ViewerHomeQuery（アプリケーション層。`src/application/viewer/viewer-home-query.ts`）

### 3.1 型 `RoundBaseKind`・`HomeRoundCard`
- before: `HomeRoundCard { entry: ParticipantRound }`（基準ラウンド 1 件の予定だけ）
- after:
  ```
  type RoundBaseKind = 'FirstMatch' | 'CurrentRound'   // 追加。未開始の最初の出場／開始後の現在ラウンド
  HomeRoundCard {
    baseKind: RoundBaseKind
    entry: ParticipantRound            // 表示ラウンドの予定（固定表示があればそのラウンド）
    navigation: RoundNavigation        // 表示ラウンド・前後・戻るの移動先（resolveRoundNavigation の結果）
  }
  ```
- 変更理由: 描画側で再計算せず、前後切替・戻るの動作と戻るボタンの文言の出し分けを、表示用データとして渡すため。`RoundBaseKind` の値は、画面上の言い方（「最初の試合」「現在のラウンド」）に対応させる。

### 3.2 `buildHome`
- before: `buildHome(snapshot: EventSnapshot, selected: PlayerName | null): HomeView`（固定表示を受けない）
- after: `buildHome(snapshot: EventSnapshot, selected: PlayerName | null, pinnedRound: number | null = null): HomeView`
  - 選択なし → `NoSelection`（不変）。選択あり → `result = finder.find(...)`、`roundCard = buildRoundCard(snapshot, selected, result, pinnedRound)`。
- 変更理由: 固定表示のラウンドを受けて表示ラウンドを決めるため。既定値 null により、固定表示を持たない呼び出しはそのまま動く。

### 3.3 `buildRoundCard`（非公開）
- before: 基準 `base`（`baseOfHome`）を取り、`schedule = finder.scheduleOf(...)`、`entry = schedule[base - 1]`、`{ entry }` を返す。
- after: `result.base === null`（NotInTable）なら null。そうでなければ `schedule = finder.scheduleOf(snapshot, selected)`。`schedule` が空なら null。`navigation = resolveRoundNavigation({ baseRound: result.base.round.value, pinnedRound, roundCount: schedule.length })`、`entry = schedule[navigation.displayRound - 1]`、`baseKind = result.status === 'Waiting' ? 'FirstMatch' : 'CurrentRound'`。`{ baseKind, entry, navigation }` を返す。
- 変更理由: 表示ラウンドと切替の動作を、ドロー表と同じ純粋関数で決めるため。

### 3.4 `baseOfHome`（非公開）
- before: 結果の状態と現在ラウンドから基準ラウンド番号を返す（唯一の定義）。
- after: 廃止。基準の定義は `NextMatchResult.base`（ドメイン）に移す。
- 変更理由: 二重定義を避けるため（上の 1）。

### 3.5 `settlePins`
- before: `settlePins(snapshot, _selected, pinned)`。`round` はドロー表の基準で整理し、`home` は常に null にそろえる。
- after: `settlePins(snapshot, selected, pinned)`。`round` は不変。`home` は、選択名があれば `finder.find(snapshot, selected).base` のラウンド番号を基準にして `settlePinnedRound`（基準と同じ・範囲外は解除／丸め）で整理し、選択名が無い（または試合表に名前が無い）ときは null。`round`・`home` とも入力と同じなら入力と同じオブジェクトを返す。
- 変更理由: 自分の試合の固定表示を、基準の変化・名前の変化に応じて整理するため。

### 3.6 役割定義（入力・出力・責務外）の更新（`ViewerHomeQuery`）
- before: 入力＝`EventSnapshot`・選択名・固定表示（`buildRound`・`settlePins` だけが取る）。出力＝`HomeView`・`RoundView`・`PickerView` と整理した固定表示（`home` は常に null）。`HomeRoundCard` は基準ラウンド 1 件の予定だけ。
- after: 入力の固定表示は `buildHome`・`buildRound`・`settlePins` が取る（対応する受信経路＝各メソッドの引数）。出力の `HomeView` のラウンドカードは、表示ラウンドの予定・基準の種類・前後と戻るの移動先を持つ。整理した固定表示の `home` は基準に照らして整理した値。責務外（日本語の文言の整形・描画・端末内保存・取得）は変えない。
- 変更理由: 役割定義の入力・出力と、public メソッドの引数・戻り値との対応を保つため。

## 4. 変更しないもの（確認済み）
- `resolveRoundNavigation`・`settlePinnedRound`・`RoundNavigation`・`RoundMove`・`PinnedRounds`・`NO_PINNED_ROUNDS`（`round-navigation.ts`）。`PinnedRounds.home` は型のまま使い始める。
- `NextMatchFinder.scheduleOf`・`ParticipantRound`・`RoundOverviewBuilder`・`buildRound`・`buildPicker`。
- `handlers.ts` の `showRound`（現在の画面の固定へ書く汎用処理）・`pick-name` での自分の試合の固定解除・`onHashChange` の全解除。
- プレゼンテーション層の関数（`renderHome`・`renderApp` の `bodyOf`・`describeNextMatch`・メッセージ）の差分は delta-design.md に記載する。

## 5. テスト観点
- `find`: 開始後の出場・休憩・欠席・終了で `base` が現在ラウンド、`upcoming` が現在ラウンドより後。未開始で最初の出場が R1・R2 以降（手前に休憩）・出場なし（出場が無いのに表に名前がある場合の防御）。最終ラウンドが基準のとき `upcoming` が空。`upcoming` と `scheduleOf(...).slice(base.round.value)` の一致。NotInTable は `base: null`。
- `buildHome`: `roundCard` の `baseKind`（未開始＝FirstMatch・開始後＝CurrentRound）・`navigation`（固定なし／あり／基準と同じ固定／範囲外）・`entry`（固定のラウンド）。NoSelection・NotInTable・試合表なしで `roundCard` が null。
- `settlePins`: home が基準と同じなら解除、範囲外は端に丸める、選択名なしで null、round の整理は不変、変化が無いと同じ参照。
