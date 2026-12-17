# 差分設計: 自分の試合の画面（renderHome）と表示文言（view-text）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割
> 対象: `src/presentation/viewer/render-home.ts`（D-005）、`src/presentation/viewer/view-text.ts`（D-001）。表示内容の根拠は delta-gui-design.md の 2.2。

## 変更対象1: `view-text.ts` の `VIEWER_MESSAGES`

### before
`selectButton: '名前を選ぶ'`、`changeName: '名前を変更'`、`nameSuffix: 'さん'`、`viewRound: '現在ラウンドを見る →'`、`nextMatch: '次の試合'`、`nowMatch: '今の試合'`、`restNow: '今は休憩'`、`restBadge: '休憩'`、`absentNow: '今は欠席'`、`absentBadge: '欠席'`、`nowLabel: '現在ラウンド'`、`roundPlanTitle: 'ラウンドの予定'`、`backToNextMatch: '次の試合に戻る'`、`partner: 'パートナー'`、`opponents: '相手'`、`court: 'コート'`、`backToCurrentRound: '現在ラウンドに戻る'`。
### after
削除: `changeName`・`nameSuffix`・`viewRound`・`nextMatch`・`nowMatch`・`restNow`・`absentNow`・`nowLabel`・`roundPlanTitle`・`backToNextMatch`・`partner`・`opponents`（実装時に `src/` 内の参照が無いことを検索で確認してから削除する。確認時点で 1 件でも残るキーは残す）。
追加（既存の `selectButton` の次に）:
```ts
viewSwitchLabel: '表示の切り替え',
viewHome: '自分の試合',
viewDraw: 'ドロー表',
/** 選択名ボタンの末尾。名前と「さん」の間は半角スペース1つ。 */
viewingSuffix: ' さんの試合を表示中',
pairLabel: 'ペア：',
opponentsLabel: '相手：',
```
`court`（`render-round.ts` の隠しラベルと縦並びの「コート」に使う）・`restBadge`・`absentBadge`・`finished`・`notInTable`・`noMatchTable`・`selectPrompt`・`selectButton`・`backToCurrentRound`・`saveFailed` は変更しない。コメント「UR-003・UC-009 の文言は変更しない」は維持する。
### 変更理由
画面から無くなる文言（題・「名前を変更」・リンク）を残さない（辞書の食い違い防止）。新しい文言は描画関数にベタ書きせず、既存の方針（文言を `view-text.ts` に集約）に従う。

## 変更対象2: `renderHome`（`render-home.ts`）

### before
- 名前未選択: `card(selectPrompt, [名前を選ぶボタン, viewRoundLink()])`＋（試合表なしなら警告）。
- 選択済み: `nameRow`（`h2.selected-name`: `${name} さん` ＋ 「名前を変更」ボタン）、`notice`（保存失敗）、試合表なしなら警告＋`viewRoundLink()`。それ以外は `[nameRow, notice, ...resultCards(description), ...roundCard(題つき・切替部品つき), ...upcomingCard, viewRoundLink()]`。
- `matchBody` は 1 行目に時刻・「コート」・コート記号、続けて `detailLine`（「パートナー: 値」「相手: 値」。`<p>ラベル: <b>値</b></p>`）。
- `resultCards` は `now`・`rest`・`absent`・`finished`・`notInTable` の各カードを返す。
### after
```ts
// 選択名のボタン（名前選択シートを開く。id・data-action は現行の open-picker を維持）
function selectedNameButton(name: string): HTMLElement {
  return h('button', { class: 'btn secondary selected-name-button', text: `${name}${M.viewingSuffix}`,
    attrs: { type: 'button', id: 'open-picker', 'data-action': 'open-picker' } });
}
```
- 名前未選択: `card(selectPrompt, [名前を選ぶボタン])`＋（試合表なしなら警告）。**`viewRoundLink()` を削除**。
- 選択済み・試合表なし: `[selectedNameButton, ...notice, 警告「試合表はまだ登録されていません」]`（リンクなし）。
- 選択済み・試合表あり: `[selectedNameButton, ...notice, ...stateNotice(description), ...roundCard, ...upcomingCard(description.upcoming)]`。
  - `stateNotice`（旧 `resultCards` を縮小）: `finished` なら `<p class="card" role="status">今日の試合は終了しました</p>`、`notInTable` なら警告 `<p class="warn" role="status">…</p>`。それ以外（`next`・`now`・`rest`・`absent`・`none`）は空。
  - `roundCard`: `selection.roundCard === null` なら出さない。それ以外は `roundCardElement(card)` 1 枚。
- `roundCardElement`（題なし）:
  ```
  const { lines, badgeText } = describeRoundEntry(entry);
  <section class="card accent round-card" data-round="{n}">
    <p class="match-time">{lines.round}　{lines.time}</p>
    // 試合のとき（lines.court・partner・opponents が全て非 null）:
    <p class="match-line match-court"><span class="court-badge">{court}</span>{M.court}</p>
    <p class="match-line">{M.pairLabel}<b>{nameNodes(partner)}</b></p>
    <p class="match-line">{M.opponentsLabel}<b>{nameNodes(opponents)}</b></p>
    // 休憩・欠席のとき:
    <p class="match-line"><span class="badge rest">{badgeText}</span></p>
  </section>
  ```
  `data-round` には `entry.round.value` を使う。名前・OPEN は `nameNodes`（`textContent` で入れる。`innerHTML` は使わない。OPEN は `span.open`）。カードに `h3.card-title`・`renderRoundNav`・戻るボタンを持たない。
- `card()`・`badge()`・`CardOptions` は「この後の予定」のカードで使うため残す。`detailLine`・`roundCardTitle`・`viewRoundLink`・`HomeRoundCard` の `baseKind`/`navigation` の参照・`import { renderRoundNav }`・`M.nowLabel` 等の参照を削除する。`matchBody` は上記の縦並びに置き換える（旧 `detailLine` は廃止）。
- `openPickerButton(text, secondary)` は、`secondary` 引数と `class` の分岐を削除し、`openPickerButton(text: string)`（クラスは `btn` 固定。名前未選択の「名前を選ぶ」ボタン専用）にする。呼び出しは名前未選択の分岐の 1 か所だけになる。選択済みのボタンは `selectedNameButton` が作る。 `btn` 固定。名前未選択の「名前を選ぶ」ボタン専用）にする。呼び出しは名前未選択の分岐の 1 か所だけになる。選択済みのボタンは `selectedNameButton` が作る。
- ファイル冒頭の JSDoc を「自分の試合（V-HOME）を描く。名前未選択なら名前選択の入口、選択済みなら基準ラウンド 1 枚のカードとこの後の予定」に改める。
- シグネチャ `renderHome(view: HomeView, options: HomeRenderOptions): HTMLElement` は変更しない。
### 変更理由
REQ-C-002（AC-010〜AC-019）・REQ-C-003（AC-030〜AC-034）・REQ-C-004（AC-040〜AC-043）。縦並びは「1 行 1 ブロック」で、各行の文字を 16px 以上にする（CSS は delta-design-styles-mockups.md）。名前の値は `textContent` で入れる（AC-065）。

## 変更しないもの

`upcomingItem`・`upcomingCard`・`nameNodes`、OPEN の見た目（`.open`）、保存失敗の表示、`HomeRenderOptions`。

## テスト観点（D-017）

AC-010〜AC-019・AC-021・AC-030〜AC-034・AC-040〜AC-043・AC-065 を、ブラウザ試験で確認する（題・バッジの文字が出ない、`.round-nav` が無い、`a[href='#/round']` が無い、縦 3 行の textContent、OPEN の `.open`、休憩・欠席で 3 行が出ない、`textContent` で入る）。
