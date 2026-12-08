# 差分設計: スタイル（`src/presentation/styles/admin.css`）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対応: REQ-C-001・005〜008・011（AC-002・021・022・027・032・036・049〜053）。**新しい色の変数・フォントは足さない**（使うのは `--accent`・`--accent-surface`・`--ok`・`--ok-surface`・`--ctl`・`--text`・`--surface`・`--bg`・`--line`・`--err`）。既存の実装・コメントは `admin.css`（939行）。値は幅360px基準で見積もった目安で、実装で実機に近い幅（360px・320px）の実ブラウザ試験により確認する。

## S-1. 上部タブ（新規）

### after
```css
.top-tabs { display: flex; gap: 8px; margin-top: 8px; }
.top-tab {
  flex: 1 1 0; min-width: 0; min-height: 48px; padding: 0 8px;
  border: 2px solid var(--ctl); border-radius: 10px;
  background: var(--surface); color: var(--text);
  font: inherit; font-size: 1rem; font-weight: 700; cursor: pointer;
}
.top-tab[aria-selected='true'] { border-color: var(--accent); background: var(--accent); color: var(--bg); }
.top-tab[aria-selected='true']::before { content: '✓ '; }
.top-tab:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
```
- 選択中は「面の反転（`--accent`）＋チェック記号」で、色以外でも区別できる（AC-002）。高さ 48px（`min-height`）。幅は2等分で、320px でも「練習」「✓ 交流戦」が収まる。
- 変更理由: REQ-C-001。既存の `.chip`・`.practice-tabs .chip[aria-selected='true']` と同じ配色の流儀（`--accent` の面＋`--bg` の文字）に揃える。

## S-2. 下部タブバー（変更）

### before
```css
.tabbar a { flex: 1; min-height: 56px; padding: 6px 0; color: var(--text); font-size: 0.9375rem; font-weight: 700; text-align: center; text-decoration: none; }
.tabbar a b { display: block; font-size: 1.25rem; }
.tabbar a.on { background: var(--accent); color: var(--bg); }
```
### after
セレクターを `.tabbar a, .tabbar button` / `.tabbar a b, .tabbar button b` / `.tabbar a.on, .tabbar button.on` に広げ、ボタンの既定の見た目を打ち消す宣言（`min-width: 0; border: 0; background: transparent; font-family: inherit; cursor: pointer;`）を `button` 側に足す。`a` の値は変えない（交流戦の見た目は不変。AC-025）。`.tabbar` 自体（固定表示・`z-index`・`padding-bottom: env(safe-area-inset-bottom)`）は変更しない。
- 幅320px: 4項目が各 80px。文字は 15px 前後で「対戦設定」（4文字＝約 60px）が収まり、折り返さない・横スクロールしない（AC-022）。
- ページ下の余白は base.css の `padding-bottom: calc(72px + env(safe-area-inset-bottom))` が練習にも効くため、保存状態バー・トーストが隠れない。

### 変更理由
REQ-C-005（AC-021）。2つの下部タブバーを同じ CSS で見せる。

## S-3. 参加トグル（変更）

### before
`.toggle`（`inline-flex`・`min-height: 44px`・`min-width: 88px`・`padding: 6px 14px`・`border: 2px solid var(--ctl)`・`border-radius: 999px`・文字つき）・`.toggle.on`・`.toggle:focus-visible`。

### after
```css
.toggle { display: inline-flex; align-items: center; justify-content: center; flex: none; min-width: 64px; min-height: 48px; padding: 0; border: 0; background: transparent; cursor: pointer; }
.toggle__track { position: relative; display: block; box-sizing: border-box; width: 52px; height: 30px; border: 2px solid var(--ctl); border-radius: 999px; background: var(--surface); }
.toggle__thumb { position: absolute; top: 2px; left: 2px; display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: 22px; height: 22px; border-radius: 50%; background: var(--ctl); color: var(--bg); font-size: 0.875rem; font-weight: 800; transition: transform 120ms ease-out; }
.toggle.on .toggle__track { border-color: var(--ok); background: var(--ok-surface); }
.toggle.on .toggle__thumb { background: var(--ok); transform: translateX(22px); }
.toggle:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
```
`@media (prefers-reduced-motion: reduce)` に `.toggle__thumb { transition: none; }` を足す（既存のドラムロールの記述と同じ場所）。
- ボタンの当たり判定は 64px×48px（AC-027）。溝は 52px×30px。つまみの位置（左＝不参加・右＝参加）と、参加のときの「✓」で状態が分かる（色だけに頼らない）。
- 変更理由: REQ-C-006。

## S-4. アイコンボタンと名簿の行（新規・変更）

### after
```css
.icon-btn { display: inline-flex; align-items: center; justify-content: center; flex: none; box-sizing: border-box; width: 48px; min-width: 48px; height: 48px; margin: 0; padding: 0; border: 2px solid var(--ctl); border-radius: 10px; background: var(--surface); color: var(--text); cursor: pointer; }
.icon-btn svg { width: 24px; height: 24px; }
.icon-btn[aria-expanded='true'] { border-color: var(--accent); background: var(--accent-surface); }
.icon-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.practice-member-item { border-top: 1px solid var(--line); }
.practice-member { display: flex; flex-wrap: nowrap; align-items: center; gap: 4px; min-height: 56px; padding: 4px 0; }
.practice-member__text { display: flex; flex: 1 1 0; flex-wrap: wrap; align-items: center; gap: 2px 6px; min-width: 0; }
.practice-member .practice-name { flex: 0 1 auto; min-width: 0; overflow-wrap: anywhere; }
.practice-member-item > .practice-member-setting { padding: 8px 0 12px; }
```
### before との差分
- `.practice-member`（`li` に付いていた）: `flex-wrap: wrap`・`gap: 8px`・`border-top: 1px solid var(--line)`・`padding: 6px 0` → 上のとおり `div`（行）に移し、`border-top` は `li.practice-member-item` へ。`.practice-member .practice-name { flex: 1 1 8em }` は上の `.practice-member__text` の構成に置き換える。
- `li.practice-member.editing`（修正中の行）は従来どおり `display: block` を保つため `.practice-member.editing { display: block; border-top: 1px solid var(--line); padding: 6px 0; }` を残す（`.practice-member .btn { width: auto; flex: none; margin: 0; padding: 0 12px; }` も修正中の行のボタン用に残す）。
- 幅320px: トグル 64px＋アイコン 3×48px＋隙間 4×4px＝224px。行の内側 288px との差 64px が名前の欄（名前はこの欄の中で折り返す）。アイコンは重ならず（隣と 4px）、すべて 48px 以上（AC-032）。性別バッジは名前の欄の中で折り返して次の行に回りうる。
- アイコンのコントラスト: `--text` と `--surface` の組み合わせで 3:1 以上（既存の `contrast.test.ts` に組み合わせを追加して確認。AC-036）。枠 `--ctl` は既存の操作部品と同じ。

### 変更理由
REQ-C-007・008。

## S-5. 結果入力の1行（変更）

### after
```css
.practice-score-row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto auto minmax(0, 1fr); align-items: center; column-gap: 4px; }
.practice-score-row .practice-side { min-width: 0; }
.practice-score-row .practice-pair { display: flex; flex-direction: column; flex-wrap: nowrap; gap: 2px; font-weight: 700; }
.practice-score-row .practice-side[data-side='A'] .practice-pair { align-items: flex-end; text-align: right; }
.practice-score-row .practice-side[data-side='B'] .practice-pair { align-items: flex-start; text-align: left; }
.practice-score-row .practice-name { overflow-wrap: anywhere; }
.practice-score-row .practice-pair .name-button { flex: none; width: auto; max-width: 100%; }
.practice-score-row .drum-roll { min-width: 56px; margin: 0; }
.practice-score-row .practice-vs { margin: 0 4px; }
```
- この規則は `.court-card .drum-roll { margin: 0 4px; }` と `.practice-pair`（`flex-wrap: wrap`）・`.practice-pair .name-button { flex: 1 1 40% }` より**後ろ**に置く（同じ詳しさで上書きする）。
- 名前の列（`1fr`）は左右で同じ幅なので、ドラムロール2つと「vs」は名前の長さによらずカードの中央に固定される（AC-050）。幅360px: カードの内側 約300px − ドラムロール 2×56px − vs 約 24px − 隙間 16px ≒ 148px が名前の2列（片側 約74px）。幅320px: 片側 約54px。5つの部品は常に1行（`grid`）で、横スクロールは出ない（名前は `overflow-wrap: anywhere` で折り返す。AC-051）。
- 1人1行の縦並びで、名前は省略記号を使わず全文が見える（AC-052）。ドラムロールの高さ（`drum-roll.ts` が付ける 144px）・数字の見え方・操作は変えない（`.drum-roll` の `min-width` だけを 72px → 56px）。
- 変更理由: REQ-C-011。**懸念（delta-design-ac-decisions.md D-C1 参照）**: 1人の名前が片側の幅（約4〜5文字）を超えると、その人の行が折り返して2行を超える。名前20文字では 4〜5行になる。「最大2行」は、ペアの2人がそれぞれ1行に収まる長さまでを満たす。

## S-6. 削除するスタイル
- `.practice-tabs`・`.practice-tabs .chip`・`.practice-tabs .chip[aria-selected='true']`（admin.css 565〜579行付近）。
- `.practice-bulk`・`.practice-bulk .btn`（587〜595行付近）。
- `/* A-MODE */` 以下の `.mode-select__buttons`・`.mode-select__button`・`.mode-select__button.is-selected`・`.mode-select__badge`（877〜880行付近）。`.header-button` の行（881行）は「ログアウト」ボタンが使うため残す。
- 未使用が確認された古い規則（`.practice-participants*`・`.practice-score*` ほか、前々回以前の遺物）は**本変更の対象外**（触れない）。

## S-7. 変更しないスタイル
`.save-status*`（バーを出さないときは要素が無いため、CSS の変更は不要）・`.gender-buttons*`・`.drum-roll*`（`min-width` は S-5 の文脈でだけ上書き）・`.practice-member-buttons`・`.btn.secondary.practice-switch`・`.name-button`・`.court-card`・`.practice-round*`・`.toast`・`.notice`。

## S-8. 設計同期の追補 （設計同期。Step11 動作確認 NG の差し戻し D-044〜D-046 と、ウェーブ実装中の設計との差。詳細は design-sync-log.md の DS 番号）
- S-2 の追補（DS-5。D-046）: `.tabbar button` に `line-height: inherit;` を追加する。交流戦の下部タブは a（本文の行間 1.5 を継承）、練習は button（ブラウザ既定の normal）で、1 項目の高さが 1〜2px（CI では 65px 前後）違っていた。AC-021 の「1項目の高さが同じ」を満たすため。試験: admin-layout.browser.test.ts で練習と交流戦の高さの差が 1px 以内。
- S-5 の追補（DS-9）: ペア名は省略せず、折り返す行数は名前の長さによる（AC-052 の「最大2行」は通常の名前で満たす）。
