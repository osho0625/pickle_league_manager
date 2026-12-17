# 差分設計: 練習の公開ページ（選択名ボタンの文言と自分のカードの縦並び）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割
> 対象: `src/presentation/viewer/practice-view-text.ts`（D-002）、`render-practice-today.ts`（D-007）、`render-practice.ts`（D-008）。根拠: delta-gui-design.md の 5（2.16）。練習の画面構成・コート一覧の表・休み・不参加の表示は変えない（AC-064）。

## 変更対象1: `PRACTICE_VIEWER_MESSAGES` と補助関数（`practice-view-text.ts`）

### before
`partner: 'パートナー'`、`opponents: '相手'`、`changeName: '名前を変更'`。`formatCourtLabel(n)` は `コート{n}`（自分のカードとコート一覧の行見出しの両方が使う）。
### after
```ts
/** 選択名ボタンの末尾。名前と「さん」の間は半角スペース1つ。 */
viewingSuffix: ' さんの試合を表示中',
pairLabel: 'ペア：',
opponentsLabel: '相手：',
```
削除: `partner`・`opponents`・`changeName`（`src/` 内の参照が無いことを検索で確認してから）。追加する関数:
```ts
/** 自分のカードのコート行（例: 「1コート」）。 */
export function formatSelfCourtLabel(courtNumber: number): string { return `${courtNumber}コート`; }
```
`formatCourtLabel`（`コート{n}`。コート一覧の表で使う）・`formatRoundTitle`・`STANDINGS_COLUMNS`・`formatPointDiff`・`formatScore` は変更しない。
### 変更理由
AC-033・AC-040。コート一覧の表は変えない（AC-064）ため、一覧用の `formatCourtLabel` は別のまま残し、自分のカード用の「{番号}コート」を別関数にする。

## 変更対象2: `selfCard`（`render-practice-today.ts`）

### before
```ts
return card([
  h('p', { text: `${formatCourtLabel(match.court)}　${MESSAGES.partner}: ${partner}` }),
  h('p', { text: `${MESSAGES.opponents}: ${opponents.join(NAME_SEPARATOR)}` }),
]);
```
### after
```ts
return card([
  h('p', { class: 'match-line', text: formatSelfCourtLabel(match.court) }),
  h('p', { class: 'match-line', text: `${MESSAGES.pairLabel}${partner}` }),
  h('p', { class: 'match-line', text: `${MESSAGES.opponentsLabel}${opponents.join(NAME_SEPARATOR)}` }),
]);
```
`import` に `formatSelfCourtLabel` を足す（`formatCourtLabel` は `matchRow` が使うため残す）。「今日は不参加です」「休み」「このラウンドには出ていません」の分岐と `role="status"` は変更しない。値は `text`（`textContent`）で入れる。
### 変更理由
AC-033・AC-034（各行を別ブロックにし、16px 以上・折り返し可。CSS は `.match-line`）。

## 変更対象3: `selectButton`（`render-practice.ts`）

### before
```ts
const text = me === null ? MESSAGES.selectButton : `${me.value}さん　${MESSAGES.changeName}`;
return h('button', { class: 'btn', text, attrs: { type: 'button', id: 'open-picker', 'data-action': 'open-picker' } });
```
### after
```ts
const text = me === null ? MESSAGES.selectButton : `${me.value}${MESSAGES.viewingSuffix}`;
return h('button', { class: me === null ? 'btn' : 'btn selected-name-button', text, attrs: { type: 'button', id: 'open-picker', 'data-action': 'open-picker' } });
```
練習のボタンの配色は現行のプライマリ（`btn`）のまま変えない（画面構成を変えない。AC-064）。`selected-name-button` は折り返しと全文表示のための追加クラス（delta-design-styles-mockups.md）。`id`・`data-action` を維持するため、シートを閉じたあとフォーカスがこのボタンに戻る既存の処理（`render-app.ts` の `OPEN_PICKER_ID`）が働く。
### 変更理由
AC-040〜AC-043（練習にも適用）。

## インターフェース影響

`formatSelfCourtLabel` は新規。`PRACTICE_VIEWER_MESSAGES.partner`・`opponents`・`changeName` の参照元は `render-practice-today.ts`・`render-practice.ts` のみ（検索で確認。試験は delta-design-tests.md）。

## テスト観点

D-015: `formatSelfCourtLabel`・新しい文言。D-023: 縦 3 行（別ブロック・textContent・「ペア：」「相手：」・全角コロン）、休み・不参加・休憩の文言は現行どおり、コート一覧の表は変わらない。D-025: 通しの試験の文言（選択名ボタン）。
