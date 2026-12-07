# 差分設計: ドラムロール部品（試合結果の入力）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。対象 REQ: REQ-C-012。段階 S7。
> 仕様の正は [delta-gui-design.md](./delta-gui-design.md) 2.6.4。依存パッケージは増やさない（D8）。

## 1. 構成（判断と描画の分離。O-4）

| ファイル | 責務 |
|---|---|
| `src/presentation/admin/drum-roll-model.ts` `DrumRollModel`（純粋ロジック。DOM を知らない） | 値 `0..30`・`ITEM_HEIGHT`（48px）・オフセットからの値の算出 |
| `src/presentation/admin/drum-roll.ts` `DrumRoll`（DOM・入力） | 描画（3行が見える窓）、ポインタ／ホイール／キーボードの入力、慣性、確定イベント `onCommit(value)` の発火 |

### 1.1 `DrumRollModel`（シグネチャ）

| メンバー | 規則 |
|---|---|
| `static readonly MIN = 0`・`MAX = 30`・`STEP_LARGE = 5` | AC-103 |
| `static clamp(value: number): number` | 0〜30 に丸める（整数化。NaN は 0）。端を越えても回らない |
| `static fromOffset(offsetPx: number, itemHeight: number): number` | `clamp(round(offsetPx / itemHeight))` |
| `static snapOffset(value: number, itemHeight: number): number` | `clamp(value) * itemHeight`（スナップ位置） |
| `static stepBy(value: number, steps: number): number` | `clamp(value + steps)`（ホイール・↑↓: ±1、PageUp/PageDown: ±5） |
| `static settle(offsetPx: number, velocityPxPerMs: number, itemHeight: number): number` | 慣性の終点: `fromOffset(offsetPx + velocityPxPerMs * 180, itemHeight)`（慣性の距離は速度×180ms の線形近似。範囲内に丸める） |
| `static keyToValue(key: string, value: number): number \| null` | `ArrowUp`→`stepBy(+1)`、`ArrowDown`→`stepBy(-1)`、`PageUp`→+5、`PageDown`→-5、`Home`→0、`End`→30、それ以外（数字キーを含む）は `null`。**ドラムロールは文字入力（数字キーなど）をしない。矢印キーでの操作は可能**（AC-073） |

向きの規則: 数字は上が小さく下が大きく並ぶ（時刻設定と同じ）。上へスワイプ（オフセットが増える）と値が増える。

## 2. `DrumRoll`（部品）

| 項目 | 設計 |
|---|---|
| 生成 | `createDrumRoll(options: { label: string; value: number \| null; onCommit(value: number): void; reducedMotion: boolean }): { element: HTMLElement; setValue(value: number \| null): void; destroy(): void }`。`value === null` は「未操作」（表示は 0）。AC-068 |
| 見た目 | 幅 56px 以上・高さ 144px（48px×3行）の窓。真ん中の行が選択位置（枠＋太字＋左右の区切り線。色以外でも区別）。上下に前後の数字が薄く見える。未操作のときは「0」が選択位置に見える |
| タッチ・マウスのドラッグ | `pointerdown`→`setPointerCapture`→`pointermove` で `offset` を更新→`pointerup` で `settle(...)` の値へスナップ（アニメーション。`reducedMotion` なら即時）。ドラムロール上のみ `touch-action: none`（縦スクロールとの競合防止） |
| マウスのホイール | `wheel` で `deltaY` の符号により `stepBy(±1)`（`preventDefault`）。ホイール操作の最後の1回から 400ms で確定 |
| キーボード | フォーカス可能（`tabindex="0"`）、`DrumRollModel.keyToValue`。数字キーは無視（直接入力しない） |
| 確定 | **操作が止まってスナップが終わってから 400ms（デバウンス）後**に `onCommit(value)` を1回だけ呼ぶ。回している途中では呼ばない（通信量の抑制。AC-067）。**値を実際に変えたときだけ `onCommit` を呼ぶ**（確定値が表示中の値と同じなら呼ばない。触れただけ・ドラッグして元に戻しただけでは「結果あり」にならない。未操作〔`null`〕の表示は 0 なので、0 のまま触れても呼ばない）。0対0 は、一度別の値で確定してから 0 に戻す操作で記録される（AC-071） |
| アクセシビリティ | `role="spinbutton"`・`aria-valuemin="0"`・`aria-valuemax="30"`・`aria-valuenow`・`aria-label`（「ペアAの得点」「ペアBの得点」）。確定時のみ `aria-live="polite"` で読み上げる（回している最中は読み上げない）。コントラスト 4.5:1 以上（AC-099） |
| `prefers-reduced-motion` | 慣性・スナップのアニメーションを省き、即スナップ |

## 3. 結果の確定と保存（`handler-practice-play.ts`）

1. 左右いずれかの `onCommit(side, value)` を受ける。
2. もう一方が未操作（`null`）なら 0 として扱い、`MatchResult.fromDrum(first, second)` で `Scored(a, b)` を作る（AC-069）。
3. `workspace.apply(op: PracticeOperation)`（`recordResult(matchId, a, b)` の操作を渡す。`clearResult` も同様）→ `PracticeChange(setResult)`。`targetKey = result:<matchId>`（連続した確定は最新へ畳み込み）。
4. 「結果を消す」: `record.clearResult(matchId)` → `PracticeChange(clearResult)`。両ドラムロールを `setValue(null)`（0表示・未操作）に戻す（AC-105）。
5. 範囲外（30超・0未満）は `DrumRollModel.clamp` で選べない。サーバー側 `RESULT_OUT_OF_RANGE` は二重防御（`Validation` として画面に示す）。

## 4. 試験の観点（delta-design-tests.md 2章）

純粋ロジック（`DrumRollModel`）: `clamp`（-1・0・30・31・NaN）、`fromOffset`、`snapOffset`、`stepBy`、`settle`、`keyToValue`（矢印・PageUp/Down・Home/End・数字キーは `null`）。ブラウザ: スワイプで回る・ホイール・マウスドラッグ・キーボード・初期0・0に戻して0対0を記録・端で止まる・`prefers-reduced-motion`・確定が1回だけ。

## 5. 変更理由

点数ボタン（−5/−1/＋1/＋5。`render-practice-score.ts`）をキーボードを使わない入力に置き換える要件（AC-066〜073）。既存部品に近いものがなく、新しい部品の追加だけで済む（既存の描画の条件分岐を増やさない）。後方互換: 旧ボタン式は廃止。
