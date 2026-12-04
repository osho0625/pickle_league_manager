# 差分設計: スタイル（CSS）とモック

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象: `src/presentation/styles/viewer.css`・`base.css`、`mockups/` の閲覧ページ関連（`viewer-all.html`・`viewer-home.html`・`viewer-state.html`・`index.html`・`style.css`）。見た目の仕様は delta-gui-design.md。
> 白テーマ整合の規則（直前の変更 202612021415 で導入）: 色は `base.css` の `:root` の変数だけを使い、色の値（16進・rgb）を `viewer.css` に直書きしない（`tests/presentation/styles/contrast.test.ts` の「固定色の残り」が、`viewer.css` に残ってよいのは `.sheet::backdrop` の `rgb(17 24 39 / 55%)` だけと検査する）。新しい色の変数は追加しない。コントラスト比の基準（通常文字 4.5:1／部品の境界・状態記号 3:1）は gui-design.md 4.2 の表の組み合わせの範囲内（delta-gui-design.md 7.1）。タップ領域は 48px 以上（4.4）。

## 変更対象1: `src/presentation/styles/base.css`

### before（64〜71行付近）
```css
/* V-ALL（全コート一覧）では、ページ本体の縦スクロールを出さず、表の領域だけをスクロールさせる。
   100vh を先に、続けて 100dvh を宣言する …。72px はヘッダー・タブ・フッターの高さの見積もり。 */
.app[data-view='all'] {
  height: calc(100vh - 72px - env(safe-area-inset-bottom));
  height: calc(100dvh - 72px - env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
}
```
### after
上の規則（コメントを含む）を削除する。ほかの規則は変更しない。
### 変更理由
領域内スクロールの廃止で、ページ本体を通常の縦スクロールに戻す（approach.md）。`root.dataset.view` の設定も廃止するため、この規則は無効になる（管理ページの CSS・描画には `data-view` の使用が無い。Grep で確認）。

## 変更対象2: `src/presentation/styles/viewer.css`

### before（削除する規則。行番号は現在のファイル）
- 78〜92行: V-ALL の高さの制約（`.app[data-view='all'] .viewer-header`・`.tabs`・`.viewer-main`・`.all-view`）。
- 93〜102行: `.all-region`（領域のスクロール）。
- 103〜146行: 表の規則（`.all-table`・`th/td`・`thead th`・`.round-head`・`.corner`）。
- 147〜167行: `.round-no`・`.round-time`・`.court-col`・`.court-cell`・`.rest-col`・`.rest-cell`。（168〜171行の `.rest-names > span` は残す）
- 173〜182行: 現在ラウンドの行 `.all-table tr[data-current='true'] …`。
- 183〜189行: `.now-mark`（行頭用の `position: absolute; left: 8px`。変更する）。
- 248〜253行: `.pair`（`display: inline-block; white-space: nowrap`。表のマス用。変更する）。`.vs`（254行〜）は残す。
- 301行付近〜: `.floating-button`（右下固定の「現在ラウンドへ移動」ボタン）。

### after
削除: 上記の `.app[data-view='all'] …`・`.all-view`・`.all-region`・`.all-table*`・`.round-head`・`.corner`・`.round-no`（旧・表用）・`.round-time`（旧・表用）・`.court-col`・`.court-cell`・`.rest-col`・`.rest-cell`・`tr[data-current]` の規則・`.floating-button`。（`.round-heading .round-no/.round-time` は下の追加で新しく定義する）

残す（変更なし）: `.rest-names > span`（休憩者の文字色 `--info`・`white-space: nowrap`）、`.vs`、`.open`、`.me`、`.court-badge`、`.badge` 群、`.card` 群、`.match-time`、`.upcoming`、`.selected-name`、ヘッダー・バナー・タブ・フッター・シート・名前グリッド。

変更: `.now-mark`（表の行頭用の `position: absolute; left: 8px` をやめ、見出しの中に並べる）、`.pair`（表のマス用の `white-space: nowrap` をやめる）。

追加（すべて変数のみ。以下は規則の要点で、値はセレクタごとの宣言）:
| セレクタ | 宣言の要点 | 根拠（gui-design） |
|---|---|---|
| `.round-view` | `margin-bottom: 20px; padding: 12px; border: 2px solid var(--line); border-radius: 12px; background: var(--surface)` | `.card` と同じ見た目（`--line`/`--surface` は 3.57:1） |
| `.round-view[data-current='true']` | `background: var(--accent-surface); box-shadow: inset 4px 0 0 var(--accent)` | 現在ラウンドの印（背景・左の太い実線。`▶` と `aria-current` と併用）。`--text`/`--accent-surface` 14.39:1、`--accent`/`--accent-surface` 5.43:1 |
| `.round-heading` | `display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; margin: 0 0 8px; font-size: 1.5rem` | 見出し（R3 と時刻・▶・未開始バッジ） |
| `.now-mark` | `color: var(--accent); font-weight: 700` | `▶`（`aria-hidden`） |
| `.round-heading .round-time` | `color: var(--sub); font-size: 1.125rem; font-weight: 400` | `--sub`/`--surface` 6.92:1、`--sub`/`--accent-surface` 6.13:1 |
| `.round-courts` | `margin: 12px 0; padding: 0; list-style: none` | コートの一覧 |
| `.round-court` | `display: flex; align-items: flex-start; gap: 10px; padding: 8px 0; border-top: 1px solid var(--line)` | 区切り線（`--line`/`--surface` 3.57:1、`--accent-surface` 上 3.16:1 ともに 3 以上） |
| `.round-court:first-child` | `border-top: 0` | 先頭は線なし |
| `.round-pairs` | `flex: 1 1 auto; min-width: 0` | 折り返しを許す（320px で横にずれない） |
| `.round-pairs .pair` | `display: inline-block; max-width: 100%; white-space: normal` | ペアは塊で改行し、長い名前は塊の中でも折り返す |
| `.round-rest` | `margin: 8px 0 0` | 休憩者行 |
| `.round-nav` | `display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; margin: 8px 0` | 前・位置・次（ボタン間 8px 以上） |
| `.round-nav .btn` | `margin: 0; min-height: 48px; padding: 0 8px`（幅は列いっぱい。最小 64px） | タップ領域 48px 以上。`.btn.secondary` の配色（`--accent`/`--bg` 6.70:1） |
| `.round-nav-button[aria-disabled='true']` | `opacity: 0.4; cursor: not-allowed`（`disabled` 属性は使わない。フォーカスリングは通常のまま残す） | 無効状態の既存規則（4.4）と同じ値。無効部品は WCAG のコントラスト例外 |
| `.round-nav-position` | `min-width: 4.5em; text-align: center; font-weight: 700` | 位置の文字（`--text`） |
| `.round-nav-back` | `margin-top: 0`（`.btn` の `display: block; width: 100%` を使う） | 戻るボタン（全幅） |
| `.round-card .round-nav-block` | `margin-top: 8px` | ラウンドカード内の切替部品 |

### 変更理由
行列表・領域スクロール・固定ボタンの廃止（UR-034）と、1ラウンドの縦並びおよび切替部品の追加（UR-001・037）。端のボタンは `disabled` 属性を使わず `aria-disabled="true"` で無効を示すため、`base.css` の `.btn:disabled`（不透明度40%）は当たらない。同じ見た目（不透明度40%・`cursor: not-allowed`）を `viewer.css` の `.round-nav-button[aria-disabled='true']` に追加する（値は 4.4 の既存規則と同じ。色は変数のみ・新しい色は足さない。AC-029 の 3:1 は有効なボタンが対象で、無効は WCAG の例外。delta-design.md 懸念事項 #8）。

### 影響
- `contrast.test.ts` の対象セレクタ（`.btn`・`.btn.secondary`・`.now-banner`・`.tab[aria-selected='true']`・`.badge.now`・`.name-button[aria-pressed='true']` ほか）は削除対象に含まれない。試験の変更は不要。
- `.court-badge`・`.me`・`.open` などの再利用する規則は変更しない（`render-home.ts` が使うため）。
- `all-screens-theme.browser.test.ts` の「旧ダークテーマの色が残っていない」走査（computed の色）は、新しい要素にも適用される。変数のみを使うので通る。

## 変更対象3: `mockups/`（使い捨てのモック。実コードと分離。gui-design.md の反映確認用）

| ファイル | before | after |
|---|---|---|
| `viewer-all.html` | V-ALL（行列表・固定列・移動ボタン）の静的モック | **削除**（画面の廃止） |
| `viewer-round.html`（新規） | — | V-ROUND（現在ラウンド）のモック（スマホ幅360px）。次の状態を縦に並べて示す: ① 現在ラウンドを表示中（R3・`▶`・薄い青・← → 有効・戻るなし・コート A〜C・OPEN・自分の名前・休憩者）、② 別のラウンドを表示中（R5・`▶` なし・「現在ラウンドに戻る」あり）、③ 未開始（R1・「未開始（次のラウンド）」・← 無効）、④ 最後のラウンド（→ 無効）、⑤ 空状態（試合表なし）。バナー・タブ「自分の試合／現在ラウンド」・フッターは従来どおり |
| `viewer-home.html` | 状態A: 「今の試合」「次の試合」「この後の予定」。リンク「全コートを見る →」。タブ名「全コート」 | 「次の試合」カードをラウンドカード（← 位置 →）に置き換え。追加の参考状態: 別のラウンド（休憩）を表示中（題「ラウンドの予定」・「休憩」バッジ・「次の試合に戻る」）、欠席のラウンド、次の試合が無く現在ラウンドが基準（題「現在ラウンド」・戻る「現在ラウンドに戻る」）。リンク「現在ラウンドを見る →」。タブ名「現在ラウンド」 |
| `viewer-state.html` | 4つ目の `<section>` の補足「全コート一覧の空状態」 | 「現在ラウンド画面の空状態」 |
| `index.html` | 閲覧の一覧に「V-ALL 全コート一覧」（`viewer-all.html`） | 「V-ROUND 現在ラウンド」（`viewer-round.html`） |
| `style.css` | `.app[data-view='all']`・`.all-*`・`.floating`・`.pair`（nowrap）・`.court-col`… の規則 | 上記 viewer.css の削除・追加と同じ内容に更新（変数は `:root` のまま） |
| `viewer-name-picker.html`・`admin-*.html`・`admin.css` | — | 変更なし |

### 変更理由
gui-design.md の変更（V-ROUND・ラウンドカード）を実装前に実ブラウザで確認できるようにする（実装WFのモック確認 `fs-impl-phase3-gui-mockup`）。モックは使い捨てで、`src/` から参照しない・ビルドの対象外（program-structure.md 第8章）。ファイル名の規則（`viewer-` 始まり・小文字ケバブケース）に沿って `viewer-round.html` とする。
