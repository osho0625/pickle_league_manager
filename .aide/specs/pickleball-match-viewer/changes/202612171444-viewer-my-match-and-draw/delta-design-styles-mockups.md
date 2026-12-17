# 差分設計: スタイル（viewer.css）と設計確認用モック（mockups/）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割
> 対象: `src/presentation/styles/viewer.css`（D-009）、`mockups/style.css`（D-010）、`mockups/viewer-home.html`（D-011）、`mockups/viewer-round.html`（D-012）。色は既存の変数（`--accent`・`--bg`・`--text`・`--ctl`・`--line`・`--sub`）だけを使い、新しい色は追加しない（AC-061）。

## 変更対象1: `viewer.css` — 選択名の規則

### before（`.upcoming` の次、`.viewer-footer` の前）
```css
.selected-name { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 12px; }
.selected-name .btn { display: inline-block; width: auto; min-height: 48px; margin: 0; padding: 0 14px; font-size: 1rem; }
```
### after
```css
/* 選択名のボタン「{名前} さんの試合を表示中」。長い名前は折り返して全文を読めるようにする。配色・高さ・余白は .btn / .btn.secondary をそのまま使う（交流戦は secondary、練習は primary）。 */
.selected-name-button { padding: 8px 14px; line-height: 1.4; white-space: normal; overflow-wrap: anywhere; }
```
### 変更理由
AC-040〜AC-044。ボタンは `.btn` の全幅・高さ 48px 以上（secondary は 48px、primary は 56px）を使い、長い名前（全角10文字以上）が 320px でも横にずれない。`.selected-name` は使われなくなるため削除する。

## 変更対象2: `viewer.css` — 縦並びの試合内容

### after（追加。`.court-badge` の規則の次）
```css
/* 試合内容の縦並び（交流戦のラウンドカード・練習の自分のカード）。1行1ブロック・16px以上・長い名前は折り返す。 */
.match-line { margin: 8px 0 0; font-size: 1.125rem; line-height: 1.4; overflow-wrap: anywhere; }
.match-line .court-badge { margin-right: 4px; vertical-align: middle; }
```
### 変更理由
AC-030・AC-033・AC-034（各行は別のブロックで横に続かない。文字 16px 以上。省略せず折り返す）。コート記号は既存の `.court-badge` の見た目を保つ。

## 変更対象3: `viewer.css` — 2 画面の切替

### after（追加。`.selected-name-button` の次）
```css
/* 閲覧ページ（交流戦）の2画面の切替。項目は高さ48px以上・間隔8px・横並び1行。選択中は反転＋内側の枠（二重の枠）で示し、色だけに頼らない。 */
.view-switch { display: flex; gap: 8px; padding: 10px 16px; border-bottom: 1px solid var(--line); background: var(--bg); }
.view-switch-item { flex: 1 1 0; min-width: 0; min-height: 48px; border: 2px solid var(--ctl); border-radius: 12px;
  color: var(--text); font-weight: 700; line-height: 44px; text-align: center; text-decoration: none; white-space: nowrap; }
.view-switch-item[aria-current='page'] { border-color: var(--accent); background: var(--accent); color: var(--bg);
  box-shadow: inset 0 0 0 3px var(--bg); font-weight: 800; }
```
### 変更理由
AC-001〜AC-005。`.tabs`/`.tab` は admin 側と別 WF のタブ行と規則を共有するため再利用せず、専用のクラスにする（approach.md の「同等の規則を追加」）。幅 320px で項目の幅は (320−32−8)÷2＝140px、最長の「自分の試合」（5 文字・16px）は約 90px で 1 行に収まる。

## 変更対象4: `viewer.css` — 不要になる規則の削除

### before
`.round-card .round-nav-block { margin-top: 8px; }`（ホームのラウンドカード内の切替部品の余白）。
### after
削除する。`.round-nav`・`.round-nav .btn`・`.round-nav-button[aria-disabled='true']`・`.round-nav-position`・`.round-nav-back`（ドロー表が使う）、`.card`・`.card-title`・`.badge`（この後の予定・休憩バッジが使う）、`.match-time`・`.court-badge`・`.open` は残す。
### 変更理由
ホームのカードから切替部品が無くなるため。

## 競合回避

`viewer.css` の編集は、`.selected-name`〜（変更対象1・3）の置き換えと、`.court-badge` の次への追加（変更対象2）、`.round-card .round-nav-block` の 1 規則の削除（変更対象4）の 3 か所に限る。別 WF が `.tabs`・`.tab` や末尾に追記する場合と同じ行を触らない。

## 変更対象5: `mockups/`（設計確認用。doc-index 対象外）

### before
`viewer-home.html` は「今の試合」「次の試合」「ラウンドの予定」の複数カード・`round-nav`・選択名の見出しと「名前を変更」・「現在ラウンドを見る」を並べた状態 A〜D の参考表示。`viewer-round.html` の切替は `<nav class="tabs" role="tablist">自分の試合／現在ラウンド</nav>`。`style.css` に `.tabs` の規則。
### after
- `style.css`: `.view-switch`・`.view-switch-item`・`.match-line`・`.selected-name-button` の規則を、`viewer.css` の変更対象1〜3 と同じ内容で追加する（モックの変数名に合わせる）。
- `viewer-home.html`: 上部の切替を `<nav class="view-switch" aria-label="表示の切り替え">`（「自分の試合」を `aria-current="page"`、「ドロー表」を `viewer-round.html` へのリンク）に置き換える。状態を「試合」「休憩」「欠席」「終了（終了の知らせ＋現在ラウンドの休憩）」「名前未選択」「名前なし」「試合表なし」に整理し、各カードを 1 枚・題なし・縦 3 行にする。選択名は「{名前} さんの試合を表示中」の 1 ボタンにする。`round-nav`・「ラウンドの予定」・「次の試合に戻る」・「現在ラウンドを見る」の参考表示を削除する。
- `viewer-round.html`: 切替を同じ `view-switch`（「ドロー表」を `aria-current="page"`）に置き換え、画面の見出しの名前を「ドロー表」にする。表・休憩者・`round-nav` は変えない。
### 変更理由
設計確認用のモックを、gui-design.md の姿（delta-gui-design.md の 1・2・3）と一致させる。
