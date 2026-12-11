# 差分設計: 試合の画面（組み合わせの表示だけ・名前のタップで入れ替え）（REQ-C-004・005・006）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象: `render-practice-round.ts`・`render-practice-play.ts`・`render-practice.ts`（入力の型）・`handler-practice-play.ts`・`handler-practice.ts`（振り分け）。スタイルは [delta-design-css-layout.md](./delta-design-css-layout.md) の C-6。ドメイン・アプリケーション層は変更しない。

## P-1: render-practice-round.ts

### before
```
RoundCardInput { round, roster, formerNames?, isLatest, swapMode, swapFirst, onScore, reducedMotion }
renderName(input, id): 最新かつ swapMode のときだけ button.name-button[aria-pressed=(swapFirst===id)]、それ以外は span.practice-name
renderMatch(input, match): div.practice-score-row [pairA, drumA, vs, drumB, pairB]
renderOperations(input): swapMode でなければ [作り直し][入れ替え]、swapMode なら [案内文][取消]
renderRoundCard: 最新 = section.practice-round.latest [h3, renderOperations, …コートのカード, 休み]／過去 = details（閉）
```
### after
```
RoundCardInput { round, roster, formerNames?, isLatest, swapFirst }                     // swapMode・onScore・reducedMotion を外す
renderName(input, id): isLatest なら常に button.name-button[type=button][id=practice-swap-r<ラウンド>-m<id>][data-action=practice-swap-pick][data-member=<id>][aria-pressed=(swapFirst===id.value)]、そうでなければ span.practice-name（文字のみ）
renderMatch(input, match): div.card.practice-match.court-card[data-match-court]
                             div.practice-match-head [span.court-badge]
                             div.practice-pairs [ div.practice-side[data-side=A][aria-label=ペアの読み上げ名] > div.practice-pair > renderName×2,
                                                  p.practice-vs「vs」,
                                                  div.practice-side[data-side=B] … ]
renderRoundCard: 最新 = section.practice-round.latest [h3, …コートのカード, 休み]／過去 = details（閉。名前は文字のみ）
export renderDrum(input: DrumInput, match, side): HTMLElement | null     // 呼ばない。DrumInput = { onScore: ScoreCommit; reducedMotion: boolean }
export renderOperations(input: OperationsInput): HTMLElement             // 呼ばない。OperationsInput = { swapMode: boolean; swapFirst: string | null }
export type ScoreCommit                                                   // 残す（commitScore・renderDrum が使う）
```
- 結果に関する文字（点数・勝敗・「結果あり」「結果なし」）と、ドラムロールの要素を出さない（AC-023・024）。
- 休みの人（`renderResting`）の名前は `renderName` を使うため、最新のラウンドでは名前ボタンになる。休みの人どうしを選んだときの入れ替えは、既存の規則（`SWAP_INVALID`）で理由を出す。
- `renderDrum`・`renderOperations` は、使っていない非公開関数が型検査（`noUnusedLocals`）と lint で失敗するのを避けるため `export` を付けて残す。JSDoc に「一時停止中（画面から呼ばない）。再表示するときは `renderMatch`・`renderRoundCard` から呼ぶ」と書く。

### 変更理由
AC-022〜025（組み合わせだけを表示）・AC-030〜031（ボタンの廃止）・AC-033・036（最新のラウンドだけ名前がボタン、`aria-pressed`）・AC-041（タップ領域 48px 以上）。型を分けたのは、残すコードを呼ぶ側の入力の型（`RoundCardInput`）を小さく保ち、使わない引数を持ち回らないため。

## P-2: render-practice-play.ts・render-practice.ts

### before
- `PlayRenderInput { record, today, ui, onScore, reducedMotion }`。`renderPlay` は `renderRoundCard({ …, swapMode: ui.swapMode, swapFirst: ui.swapFirst, onScore, reducedMotion })`。
- `PracticeRenderInput { model, ui, today, onScore, reducedMotion }`。`renderBody` の `case 'play'` は `renderPlay({ record, today, ui, onScore, reducedMotion })`。

### after
- `PlayRenderInput { record, today, ui }`。`renderPlay` は `renderRoundCard({ round, roster, formerNames, isLatest, swapFirst: ui.swapFirst })`。
- `PracticeRenderInput { model, ui, today }`。`renderBody` の `case 'play'` は `renderPlay({ record, today, ui })`。`case 'standings'`・`renderStandingsPanel` は変更しない（到達しないが残す）。`case 'roster'` は M-2 のとおり。
- 「次の試合を組む」ボタン・コート数の入力・参加者の人数不足の案内・名簿が空のときの案内・今日のラウンドの絞り込みと並び（新しい順）は変更しない（AC-029）。

### 変更理由
`onScore`・`reducedMotion` を使う描画をやめるため、型から外す（使わない引数を残すと `noUnusedParameters` で失敗し、読み手に誤解を与える）。

## P-3: handler-practice-play.ts

### before
```
pickSwap(ctx, id): swapMode でなければ何もしない。swapFirst===null → 選ぶ／同じ → 解除／別 → swapInLatestRound を saveRound で適用（成否にかかわらず swapFirst=null、成功なら resetSwap）
startSwap / cancelSwap / redoRound: 入れ替えのモード開始・取消／最新ラウンドの作り直し
commitScore(workspace, matchId, side, value): 結果の保存
```
### after
```
pickSwap(ctx, id): swapMode を見ない。
  - swapFirst === null            → swapFirst = id.value、roundError = null
  - swapFirst === id.value        → swapFirst = null（解除。何も入れ替えない）
  - それ以外                      → swapInLatestRound(first, id) を saveRound で適用。roundError = 結果の失敗（なければ null）。swapFirst = null。成功なら resetSwap（swapMode=false, swapFirst=null）
  再描画する。
startSwap / cancelSwap / redoRound / commitScore: 変更なし（画面の入口を外すだけで、関数は残す）
```
- 保存の経路（`workspace.apply` → `operation: { kind: 'saveRound', round }`）、`PracticeRecord.swapInLatestRound`（最新ラウンドの人どうしの入れ替え。人が変わった試合の結果を `none()` に戻す。人が変わらない試合の結果は残す）。`practice-change-factory.ts` の `saveRound` は、ドメインが持つ各試合の結果をそのまま送る（結果なしは `score1`・`score2` とも null。人が変わった試合だけが結果なしになる）。サーバーの `practice_save_round` はラウンド全体を delete → insert で置き換えるため、全試合を結果なしで送ると人が変わらない試合の点数まで消える（AC-042・U-1）。別端末が後から結果を変えていた場合は、全体置換のため送った側の内容が後勝ちになる（D-032）、保存状態の表示（拒否時の理由・破棄・読み込み直し）は変更しない（AC-039・042）。
- `reflectRoundResult`（新しいラウンドを組んだとき）は成功で `resetSwap` する今の動作を保つ（AC-040）。
- 最新でないラウンドの名前は画面がボタンにしないため、`pickSwap` に最新判定は持たせない。ただし属性が書き換えられて名簿にいない人の ID が来たときは、`swapInLatestRound` が `SWAP_INVALID` 等の失敗を返し、理由が出て選択が解除される（従来と同じ）。

### 変更理由
AC-033〜037・039〜040。入れ替えのモード（開始・取消のボタン）をなくし、1操作目が「選択」、2操作目が「入れ替え」になる。

## P-4: handler-practice.ts の振り分け

### before
- `dispatchPlay`: `practice-round-start`・`practice-redo`・`practice-swap-start`・`practice-swap-pick`・`practice-swap-cancel`。先頭の import は `cancelSwap, pickSwap, redoRound, startRound, startSwap`。

### after
- `dispatchPlay`: `practice-round-start` と `practice-swap-pick` だけ。import は `pickSwap, startRound`。`redoRound`・`startSwap`・`cancelSwap` は呼ばない（関数は handler-practice-play.ts に残る）。未知の `practice-*`（過去の画面や書き換えられた属性による `practice-redo` など）は今の方針どおり何も変えずに無視する（AC-030・031 の「操作が存在しない」）。
- `syncStandingsRefresh`・`startStandingsRefresh`・`stopStandingsRefresh`・`STANDINGS_REFRESH_MS`: 変更なし（成績の画面が開かれないため動かない。コードは残す）。

### 変更理由
AC-018・019・030・031・032（成績・作り直し・入れ替えボタンの入口を外し、コードは残す）。
