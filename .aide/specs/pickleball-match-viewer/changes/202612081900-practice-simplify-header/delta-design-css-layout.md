# 差分設計: スタイル（admin.css）と重なり・見切れの修正（REQ-C-001）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象: `src/presentation/styles/admin.css`（`base.css`・`viewer.css` は変更しない）。原因は delta-design.md「原因調査（A）」の実測値に基づく。

## C-1: 追加フォーム（`.practice-add-form`・`.gender-buttons .chip`）

### before
- `.practice-add-form { margin: 0 0 12px; }` だけ。見出し（`.field-label`、下 4px）→入力欄（`input`、余白なし）→`.gender-buttons`（余白なし）→追加ボタン（`.btn`、上下 8px）が通常の流れで続く。実測: 入力欄の下端＝性別ボタンの上端（0px）。
- `.gender-buttons .chip { min-height: 44px; min-width: 64px; }`（`.chip` の 48px を上書き。実測 44px）。

### after
- `.practice-add-form { display: flex; flex-direction: column; gap: 8px; margin: 0 0 12px; }`。フォーム内の `.field-label`・`.btn` の外側の余白は 0 にする（`.practice-add-form .field-label { margin: 0; }`・`.practice-add-form .btn { margin: 0; }`）。余白は `gap` だけで決める（隣り合う部品の境界の間が必ず 8px 以上）。入力欄（`input`）は `width: 100%`（既存）。失敗の理由（`p.err`）は `margin: 0`。
- `.gender-buttons .chip { min-height: 48px; min-width: 64px; }`（48px 以上）。`.gender-buttons { gap: 8px; }`（既存）。
- 変更理由: 原因調査 A-1。AC-001（余白 8px 以上）・AC-002（各 48px 以上・矩形が交わらない）。

## C-2: 下部タブバー（`.tabbar`）

### before
- `.tabbar { position: fixed; right: 0; bottom: 0; left: 0; … }`（画面の全幅）。本文の列（`.app`）は最大 720px で中央。1024px のとき、タブバーは 0〜1024px、本文は 152〜872px。

### after
- `.tabbar` に `max-width: 720px; margin: 0 auto;` を足す（左右の `left: 0; right: 0` はそのまま。固定配置の自動余白で本文の列と同じ位置に中央寄せされる）。各項目は列の幅を等分する（3項目＝各 約240px）。幅が 720px 以下の画面（360px・320px）は変わらない。
- `body` の下余白（`padding-bottom: calc(72px + env(safe-area-inset-bottom))`）は変えない。タブバーの高さ（実測 66.5px）より 5px 以上大きいため、内容の末尾はタブバーに隠れない（AC-005）。
- 変更理由: 原因調査 A-2（タブバーが本文の列より広く、1024px で左右の項目が列の外側にはみ出す。「試合」は左端 0〜256px）。AC-003（3項目が列の中に全部見える）。交流戦の下部タブバーにも同じ効果が及ぶ（見た目の変更は 720px 超の画面だけ）。

## C-3: 成績の表の見出し（`table.practice-standings caption`）

### before
- `table.practice-standings caption { padding: 0; line-height: 0; }`。実測: 見出しの高さ 0px、表の上端と同じ位置（y=200.0）で、見出しの文字が表の1行目に重なる。

### after
- `table.practice-standings caption { padding: 0 0 8px; line-height: 1.5; text-align: left; font-weight: 700; }`。
- 変更理由: 原因調査 A-3。成績の画面は到達できなくなるが、コードを残す方針のため、再表示したときに重ならない状態にしておく（AC-004 の確認は試合・名簿・対戦設定の3画面。成績は表だけを描いて見出しの高さを検査する）。

## C-4: ヘッダー（`.admin-header` ほか）

### before
- `.admin-header`: 縦並びの余白付きの箱（`padding: calc(10px + env(safe-area-inset-top)) 16px 10px`）。`.admin-header .row`・`.admin-header .team-name`（`margin-bottom: 4px`・小さい文字）・`.event-button`・`.header-button`（2か所）・`.status-row`・`.top-tabs`・`.top-tab`（`:focus-visible` を含む）。

### after
- `.admin-header { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 8px; padding: calc(6px + env(safe-area-inset-top)) 12px 6px; border-bottom: 2px solid var(--line); background: var(--bg); }`。高さ＝6＋48＋6＋2＝62px（安全領域を除く）で、64px 以下。
- `.admin-header .team-name { flex: 1 1 0; min-width: 0; overflow: hidden; color: var(--text); font-size: 0.9375rem; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }`。
- `.mode-toggle { display: flex; flex: none; gap: 4px; }`
- `.mode-toggle-option { min-width: 48px; min-height: 48px; padding: 0 10px; border: 2px solid var(--ctl); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 0.9375rem; font-weight: 700; cursor: pointer; }`
- `.mode-toggle-option[aria-pressed='true'] { border-color: var(--accent); background: var(--accent); color: var(--bg); }`
- `.mode-toggle-option[aria-pressed='true']::before { content: '✓ '; }`
- `.mode-toggle-option:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }`
- `.admin-header .header-logout { margin-left: auto; }`（`.icon-btn` の寸法 48×48 は既存を使う）
- 削除する規則: `.admin-header .row`・`.event-button`・`.header-button`（2か所）・`.status-row`・`.top-tabs`・`.top-tab` と `.top-tab[aria-selected='true']`・`.top-tab[aria-selected='true']::before`・`.top-tab:focus-visible`。
- 変更理由: REQ-C-007（AC-043〜050）。`--accent`（#1d4ed8）の面に `--bg`（白）の文字は、既存の下部タブの選択状態と同じ組み合わせで 4.5:1 以上。

## C-5: モーダル（`.practice-modal`）新設

### before
- なし（`.sheet` は確認ダイアログ用の「画面の下から出るシート」。`background: var(--surface)`、`padding: 16px …`、`overflow: auto`）。

### after
- `.sheet.practice-modal { padding: 0; overflow: hidden; background: var(--bg); }`（余白をなくし、ダイアログ要素そのものへのクリック＝暗い背景のクリックだけにする）。
- `.practice-modal[open] { display: flex; flex-direction: column; }`（閉じているときの `display: none` を壊さないよう `[open]` に限る）。`max-height: 85vh` は `.sheet` を引き継ぐ。
- `.practice-modal-body { flex: 1 1 auto; min-height: 0; padding: 16px; overflow-x: hidden; overflow-y: auto; }`（中だけがスクロール。横スクロールなし）。`.practice-modal-body h2 { margin: 0 0 12px; overflow-wrap: anywhere; }`
- `.practice-modal-footer { flex: none; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); border-top: 2px solid var(--line); background: var(--bg); }`、`.practice-modal-footer .btn { margin: 0; }`（閉じるボタン。`.btn.secondary` の高さ 48px）。
- `.practice-modal .practice-member-setting { margin: 0; }`
- 選択中の名前ボタンの記号: モーダルは `.practice` の外（`#app` の直下）に置くため、既存の `.practice .name-button[aria-pressed='true']::before` が効かない。`.practice-modal .name-button[aria-pressed='true']::before { content: '✓ '; }` を足す（色以外でも選択中と分かる。⚙のモーダルの「ペアにしない」などの相手のボタン）。
- `.sheet::backdrop` は既存のまま（`rgb(17 24 39 / 55%)`）。
- 変更理由: AC-011〜016。白背景（AC-016）、中だけスクロール（AC-014）、閉じるボタンを常に見せる（AC-013）。

## C-6: 試合の画面（名前ボタン・コートのカード）

### before
- `.practice-score-row`（5列グリッド）とその子の規則（`.practice-side[data-side]` の寄せ・`.drum-roll` の幅・`.practice-vs`）。`.practice-pair .name-button { width: auto; flex: 1 1 40%; padding: 0 8px; }`。

### after
- `.practice-score-row` の規則一式を `.practice-pairs` に置き換える:
  - `.practice-pairs { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }`
  - `.practice-pairs .practice-pair { display: flex; flex-direction: column; flex-wrap: nowrap; gap: 4px; font-weight: 700; }`
  - `.practice-pairs .practice-name { min-height: 48px; display: flex; align-items: center; padding: 0 8px; }`（最新でないラウンドの名前の文字の行）
  - `.practice-pairs .name-button { width: 100%; min-height: 48px; padding: 6px 8px; font-size: 1rem; line-height: 1.3; text-align: left; white-space: normal; overflow-wrap: anywhere; }`
  - `.practice-pairs .practice-vs { margin: 0; text-align: center; }`
  - `@media (min-width: 480px) { .practice-pairs { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; column-gap: 8px; } .practice-pairs .practice-vs { margin: 0 4px; } }`
- `.practice-resting .name-button { width: auto; min-width: 48px; padding: 6px 12px; font-size: 1rem; }`（休みの人の名前ボタン。1行に並べて折り返す）。
- 残す規則（ドラムロール・一時停止中の操作列）: `.drum-roll*`・`.court-card .drum-roll`・`.practice-score*`・`.practice-round-ops*`・`@media (prefers-reduced-motion)` の `.drum-roll__strip`。
- 選択状態の表示は既存の `.name-button[aria-pressed='true']`（`--accent` の面・白い文字）と `.practice .name-button[aria-pressed='true']::before { content: '✓ '; }` を使う（色以外の区別は「✓」記号）。太い枠: `.practice .name-button[aria-pressed='true'] { border-width: 3px; }` を足す。
- 変更理由: AC-033・041（48px 以上・幅 320px で名前が2行まで・横スクロールなし）。測定の根拠: 幅 320px のカードの内側は約 260px。1行の名前ボタンに全角で約 15 文字入り、最大 20 文字は2行に収まる。横並びの5列（旧）は片側 約 3 文字分で3行以上になるため縦並びにした。

## C-7: 名簿の行（不要になった規則の整理）

### before
- `.practice-member-item > .practice-member-setting { padding: 8px 0 12px; }`（行の下のパネル用）。`.practice-member.editing`・`.practice-member.editing form`（修正行用）。

### after
- 上記3つの規則を削除する（行の展開と修正行がなくなるため）。`.icon-btn[aria-expanded='true']` の規則は残す（他の用途に備えた既存規則で、害がない）。

## C-8: 不要になった規則の一覧（削除）

`.event-button`・`.header-button`（2か所）・`.status-row`・`.top-tabs`・`.top-tab` 系・`.practice-score-row` 系（C-6）・`.practice-member-item > .practice-member-setting`・`.practice-member.editing` 系。削除後も、残すコード（ドラムロール・成績・イベント管理）が使う規則は削除しない（`.drum-roll*`・`table.practice-standings*`・`.event-list`・`.event-card` など）。
