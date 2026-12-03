# 差分設計: 全コート一覧（V-ALL）の行列表示（REQ-C-003）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割
> 対象: `src/presentation/viewer/render-all.ts`（変更）、`render-all-table.ts`（新規）、`handlers.ts`（変更。`ViewerUiState` の型に項目を追加）、`main.ts`（変更。`ViewerUiState` の初期化に項目を追加。50行）、`render-app.ts`（変更。画面の種類を `root.dataset.view` に設定）、`view-text.ts`（文言の追加。delta-design-now-here-text.md）、`src/application/viewer/viewer-home-query.ts`（`AllView` に項目を1つ追加）、`src/presentation/styles/viewer.css`（表のスタイル）・`base.css`（`.app[data-view='all']` の高さ。`.app` は `base.css` 53行）。`ViewerUiState` のオブジェクトリテラルを作る試験（`tests/support/` 配下の閲覧用のキット、`tests/presentation/viewer/handlers.*.test.ts`・`render-app.browser.test.ts` ほか。実装WFで Grep して全件を更新）も項目の追加に追従する。表示データ（組み合わせ・時刻・休憩者）は変えない（AC-007）。運営の A-EDIT・進行画面は現行のまま（U-2）。実装コードは書かない。

## 変更対象1: `AllView`（表示用データ）に項目を追加する
### before
`AllView extends HeaderInfo { rounds: readonly RoundOverview[] }`。コート数（列の数）は `AllView` に無く、ラウンドごとの `matches`（試合のあるコート）から分かるだけだった。
### after
`AllView` に `courtCount: number`（`snapshot.event.settings.courtCount`。試合表が未登録のときは設定の値のまま）を追加する。`ViewerHomeQuery.buildAll` が `courtCount` を詰める。`HomeView`・`PickerView` は変更しない。
### 変更理由
見出し行の列は「イベントのコート数分」のコート記号（A から `courtCount` 個）にする（AC-001）。ラウンドの途中のコートが無い試合表（例: 6面の設定で4面しか使わないラウンド）でも、列の数が行ごとにずれないようにするため。`RoundOverview`（ドメイン）は変更しない（表示用データの組み立ては application 層の責務）。
### 後方互換
`AllView` を読むのは `render-all.ts` と試験のみ（Grep 済み）。項目の追加のみで、既存の項目は変わらない。

## 変更対象2: `render-all.ts`（変更）
### before
`renderAll(view, selected)`: 試合表が無い／ラウンドが0件なら「試合表はまだ登録されていません」。あれば、ラウンドごとに `roundCard`（ラウンド見出し＋「今ここ」バッジ＋コート行 `courtRow`＋休憩者行 `restLine`）を縦に並べ、現在ラウンドがあれば「今ここへ移動」ボタン（`data-action="scroll-current"`・初期は `hidden`）を付ける。名前の描画関数 `nameNode`・`nameList`・`slotsList` も同じファイルにある。
### after
`renderAll(view, selected)` は次だけを行う（200行以下を保つ）:
- 試合表が無い／ラウンドが0件: 従来どおり「試合表はまだ登録されていません」（AC-008）。
- あれば、`renderAllTable(view, selected)` の結果（領域）と、現在ラウンドがあるときの移動ボタン（`data-action="scroll-current"`・初期は `hidden`・文言は `M.moveToCurrent`）を、**ラッパー `<div class="all-view">`** に入れて返す（`.all-view` は高さを領域まで伝えるための入れ物。変更対象4）。
`roundCard`・`courtRow`・`restLine`・`nameNode`・`nameList`・`slotsList` は `render-all-table.ts` へ移す（`roundCard`・`courtRow`・`restLine` は表の構造に作り替えるため廃止）。
### 変更理由
関数を表の描画に集め、`render-all.ts` を入口だけにする。

## 変更対象3: `render-all-table.ts`（新規）— `renderAllTable(view: AllView, selected: PlayerName | null): HTMLElement`
- 責務: 全ラウンド・全コートを、行=ラウンド・列=コートの表にして、スクロール領域に入れて返す（DOM へは挿入しない）。純粋な描画関数（`h` を使い、`textContent` のみ。`innerHTML` は使わない）。
- 構造（要素と属性）:
  - 領域: `<div class="all-region" id="all-region" role="region" aria-label="全コート一覧" tabindex="0" data-scroll-region="true">`（`M.allRegionLabel`）。**`id="all-region"` は、再描画のあとのフォーカス復元のため**（`renderApp` の `captureFocus`/`restoreFocus` は要素の `id` で復元する。領域は `tabindex="0"` でフォーカスを受けるため、再描画で作り直されてもフォーカスが失われないようにする）。
  - 表: `<table class="all-table">`。`<thead>` の1行: `<th scope="col" class="corner">ラウンド</th>`、**コート記号 A〜（`view.courtCount` 個。A から数えてコート数分）**の `<th scope="col" class="court-col">`、`<th scope="col" class="rest-col">休憩</th>`。
  - 本体: ラウンドごとに `<tr data-round="{n}" data-current="{true|false}">`（現在ラウンドの行は `aria-current="true"` も付ける）。1つ目のセルは `<th scope="row" class="round-head">` で、現在ラウンドの行頭にだけ「▶」（`<span class="now-mark" aria-hidden="true">`）、続けて「R{n}」と開始時刻（`HH:MM`）を2段で表示する。
  - コートのマス: `<td class="court-cell">`。中身は「ペア1」「対」「ペア2」の3つの塊（`.pair`・`.vs`・`.pair`）。ペア内の名前は「・」で区切り、OPEN は `<span class="open">OPEN</span>`、自分の名前は `<span class="me" data-self="true">`（既存の `data-self` を維持）。その試合が無いコート（使っていないコート）のマスは空欄にせず `—`（`--sub` 色）。
  - 休憩のマス: `<td class="rest-cell">`。休憩者を読点（「、」）で区切って表示し（自分の名前は強調）、いなければ「休憩者なし」（`M.restNone`。`--sub` 色）。
- 並び: ラウンド昇順。コート列は A から `view.courtCount` 番目まで。各セルの列とコートは、`RoundOverview.matches[].court.letter` で対応づける。
- 例外: `view.rounds` が空のときは呼ばれない（`renderAll` が先に弾く）。

## 変更対象4: スタイル（`viewer.css`。配色は delta-design-white-theme.md の変数を使う）
| 項目 | 規則 | 変更理由 |
|---|---|---|
| 画面の種類の目印（`render-app.ts`） | （なし） | **`renderApp` が `root.dataset.view = route`（`'home'`・`'all'` など）を設定し、ローディング画面・失敗画面（`state-screen`）の描画では `delete root.dataset.view`（属性を解除）する**。CSS は属性セレクタで V-ALL のときだけ有効にする | V-ALL 専用の高さの規則（下）を、他の画面（V-HOME・ローディング・失敗）に及ぼさないため |
| 高さ（`.app[data-view='all']`。`base.css` の `.app` は 53行） | `.app` は通常の高さ（内容に合わせてページ全体が縦にスクロール） | `.app[data-view='all'] { height: calc(100vh - 72px - env(safe-area-inset-bottom)); height: calc(100dvh - 72px - env(safe-area-inset-bottom)); display: flex; flex-direction: column; }`。**`100vh` の宣言を先に、続けて `100dvh` の宣言**を書く（`dvh` を解釈できないブラウザは先の `vh` の値を使い、解釈できるブラウザは後の `dvh` で上書きする）。72px は「ヘッダー・バナー・タブ・フッターの高さの合計の見積もり」で、実装WFでモックと実機で合わせる（`.viewer-header` は `position: sticky` で上端に固定） | AC-004。V-ALL 表示中は、ページ本体の縦スクロールを出さず、領域だけが縦にスクロールする（見出し行を縦スクロール中も固定するため） |
| 領域までの入れ子の高さ | `.viewer-main { padding: 16px }` と、`renderAll` の返す要素（ラウンドカードの並び） | **`.viewer-main`（`.app[data-view='all']` の中）と、`renderAll` のラッパー（新クラス `.all-view`）に `flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column;`**。`renderAll` は、領域と移動ボタンを `<div class="all-view">` に包んで返す。領域 `.all-region` に `flex: 1 1 auto; min-height: 0;` を与える（`min-height: 0` が無いと、フレックスの子が内容の高さまで広がり、領域内のスクロールが働かない） | 高さの制約を `.app` から領域まで途切れさせずに伝えるため |
| 領域 | `.all-region { overflow: auto; overscroll-behavior: contain; padding-bottom: （移動ボタンの高さ分）; }` と、領域の `id="all-region"`（構造の項）。横にはみ出す内容は領域の内側だけがスクロールする。`overscroll-behavior: contain` で、領域の端まで行ったスクロールがページ（や OS の「引っ張って更新」）へ連鎖しない | AC-004（ページが横にずれない）と、見出し行を縦スクロール中も固定するため（領域が縦横の両方のスクロール領域になる） |
| 移動ボタン（`.floating-button`。`viewer.css` 223行） | `position: fixed`（右下）。V-ALL のときだけ表示 | **固定位置のまま変えない**。領域に `padding-bottom`（ボタンの高さ＋余白）を足して、最終行が常にボタンの上までスクロールできるようにし、最終行とボタンが重ならないようにする。**領域の横スクロールバー（領域の下端）とボタンが重なることは許容する**（判断済み。横スクロールバーはスクロール中だけ見える一時的な表示のため） | ボタンを領域の内側に置く（`sticky`）案は、スクロール位置の保持・フォーカス復元の仕組みを複雑にするため採らない |
| 折り返しの禁止（`.all-table`） | （なし） | `.all-table { overflow-wrap: normal; }`。**休憩者の各名前（`.rest-cell` の名前の要素）・`.round-head`・`th` に `white-space: nowrap`**（名前・ラウンド・見出しが途中で折れない。休憩セルは、名前の単位〔読点の区切り〕で折り返す） | AC-002（名前が途中で折り返されない） |
| 表 | `border-collapse: separate; border-spacing: 0;`（`sticky` と罫線の相性のため）。罫線は各セルの下・右に `1px solid var(--line)`（3.90:1） | 固定セルがスクロール中に罫線を崩さないため |
| 見出し行 | `thead th { position: sticky; top: 0; background: var(--surface); z-index: 2 }` | AC-004（見出し行の固定）。不透明な背景でスクロールした内容が透けない |
| ラウンド列 | `.round-head { position: sticky; left: 0; background: var(--surface); z-index: 1 }`。角のセル（`.corner`）は `left: 0; top: 0; z-index: 3` | AC-004（ラウンド列の固定） |
| 列の最小幅 | `.court-col`・`.court-cell { min-width: 11em }`、`.rest-col`・`.rest-cell { min-width: 9em }`、ラウンド列は内容幅（約 4.5em） | 幅360px で A 列の途中まで見え、右に続きがあると分かる |
| マス内の折り返し | `.pair { display: inline-block; white-space: nowrap }`、`.vs { display: inline-block; margin: 0 .25em }`。マスの幅の中で「ペア1」「対」「ペア2」の塊の単位で改行する | AC-002（ペアの途中で改行されない） |
| 現在ラウンドの行 | `tr[data-current='true'] > td, > th { background: var(--accent-surface) }`、`.round-head` の左に `box-shadow: inset 4px 0 0 var(--accent)`（左の太い実線）、「▶」は `--accent` 色 | REQ-C-002 AC-003・004（色＋太い枠＋記号） |
| 自分の名前 | `.me`: `background: var(--highlight)`・太字・下線（既存の指定を、休憩セルにも適用する） | AC-006 |
| OPEN | `.open`: 太い破線の枠（`--warn`）・背景 `--warn-surface`・文字「OPEN」 | AC-002 |
| 廃止するスタイル（V-ALL 専用のもの**だけ**） | `.court-row`（140行）・`.court-row:first-of-type`（147行）・`.pairs`（151行）・`.rest-line`（183行）・`.card[data-current='true']`（`.card.accent` との複合ルールのうち `[data-current='true']` 側のセレクタだけ）・`.card[data-round]`（scroll-margin。V-ALL のカードだけが持つ属性）・480px 以上の `@media`（189行。`.pairs`・`.vs` の横並び）・V-ALL 用の `.pair`（156行）・`.vs`（160行）の `display: block` 指定（表のマスでは `.pair`・`.vs` を `inline-block` に置き換える） | V-ALL のラウンドカードの構造が表に変わるため。**V-HOME が使うものは廃止しない**: `.card.accent`（V-HOME の「今の試合」カードの枠）・`.badge.now`（V-HOME の「現在ラウンド」バッジ）・`.court-badge`（V-HOME のコート表示）・`.card-title`・`.badge.rest`・`.match-time`・`.card`（V-HOME の「次の試合」カード）は残す（Grep で使用箇所を確認してから、廃止するものを実装WFで削除する） |

## 変更対象5: `handlers.ts`（スクロールの判定と状態）
### before
- 手動スクロールの判定（`ui.userScrolled` を立てる契機。`handlers.ts` 176〜182行・193〜194行）: **`window` の `wheel`・`touchmove`、`keydown`（`SCROLL_KEYS` ＝ `ArrowDown`・`ArrowUp`・`PageDown`・`PageUp`・`Home`・`End`・` `）の3種だけ**。**`scroll` は手動判定に使わない**: `window` の `scroll`（193〜196行）の購読は `updateMoveButton(root)` を呼ぶだけ（`onScroll`。184行）。
- `scrollToCurrentRound(root, smooth)`（47〜54行）: 現在ラウンドのカード（`[data-current="true"]`、なければ先頭の `[data-round]`）を `scrollIntoView({block: 'start'})`。
- `updateMoveButton(root)`（57〜65行）: 現在ラウンドのカードが画面（`window.innerHeight`）の外にあるときだけボタンを表示。
- `ViewerUiState`（`handlers.ts` が公開する型。function-spec-viewer-page.md の記述）: `pickerOpen`・`saveFailed`・`loadingSlow`・`userScrolled`・`firstRender`・`lastCurrentRound` の6項目。`main.ts` 50行で `{ pickerOpen: false, saveFailed: false, loadingSlow: false, userScrolled: false, firstRender: true, lastCurrentRound: null }` として生成する。
- `isRosterName`: `buildPicker(...).teams` を走査して名簿の名前か判定。
### after
| 項目 | 内容 | 変更理由 |
|---|---|---|
| 手動スクロールの判定 | `wheel`・`touchmove`・`keydown` は `window` への登録のまま**変更しない**（領域の中のホイール・タッチ操作はバブリングで `window` に届く。届くことを実ブラウザ試験で確認する）。`SCROLL_KEYS` に `ArrowLeft`・`ArrowRight` を追加する（横スクロールのキー操作）。**`scroll` イベントでは `userScrolled` を立てない**（手動判定は `wheel`・`touchmove`・`keydown` のみ。自動スクロール `scrollTo` も `scroll` を発火させるため、`scroll` で手動と判定すると自動スクロール自体で手動扱いになってしまう）。`scroll` の購読は、領域の `scroll` をキャプチャ（`addEventListener('scroll', handler, true)`。`scroll` はバブルしないため）で受け、`updateMoveButton` の呼び出しと `ui.allScroll` の更新だけを行う。**キャプチャは window でほかの要素（名前選択シートなど）の `scroll` も受けるため、`event.target` が `[data-scroll-region]` の要素のときだけ `ui.allScroll` を更新し、`updateMoveButton` を呼ぶ**（QA1回目 F-3。それ以外の要素のスクロールで領域の位置を上書きしない）。登録解除（`Unbind`）も合わせる | `window` のスクロールは V-ALL では起きなくなるため、`scroll` の購読先を領域（キャプチャ）に移す。自動スクロールを手動と取り違えないため |
| `scrollToCurrentRound(root, smooth)` | 領域（`[data-scroll-region]`）の `scrollTo({ top, left, behavior })`。**`top` ＝ `row.getBoundingClientRect().top - region.getBoundingClientRect().top + region.scrollTop - thead.offsetHeight`**（`row` は現在ラウンドの行、なければ先頭の行。`thead` は見出し行）。**`left` は領域の現在の `scrollLeft` を保つ**（現在ラウンドへの移動で横位置は動かさない）。`prefers-reduced-motion` なら即時（既存規則）。領域が無ければ何もしない | `scrollIntoView` はページ全体も動かし、固定の見出し行の下に行が隠れるため。横は読んでいる途中の位置を保つ |
| `updateMoveButton(root)` | 現在ラウンドの行が、領域の見える範囲（見出し行の下〜領域の下端）の外にあるときだけボタンを表示。行が無い（未開始）ときは何もしない | 判定の対象を `window` から領域へ変える |
| `ViewerUiState` | **before（6項目）**: `pickerOpen`・`saveFailed`・`loadingSlow`・`userScrolled`・`firstRender`・`lastCurrentRound`。**after**: 項目を追加: `allScroll: { top: number; left: number }`（領域のスクロール位置）。`scroll` イベントで更新する。ハッシュ変更（画面の切替）で `{ top: 0, left: 0 }` に戻す。**`main.ts` 50行の初期化を `{ pickerOpen: false, saveFailed: false, loadingSlow: false, userScrolled: false, firstRender: true, lastCurrentRound: null, allScroll: { top: 0, left: 0 } }` にする**。`ViewerUiState` のリテラルを作る試験・キット（実装WFで Grep して全件）にも `allScroll` を追加する | 再描画のたびに領域が作り直されるため、読んでいる途中の位置（縦・横）を保つ。型に必須項目を足すと、リテラルを作る全箇所がコンパイルエラーになるため、箇所を設計に挙げる |
| `refresh()` | `rerender()` の直後、`applyAutoScroll()` の前に、領域があれば `ui.allScroll` の位置を復元する。`firstRender` のときは復元せず、自動スクロールに任せる | 30秒ごと・通知ごとの再描画で、領域の位置が先頭に戻らないようにする |
| `applyAutoScroll()` | 判定規則 `decideAutoScroll`（初回は必ず・手動後は動かさない）は変更しない。スクロール先が領域になる | AC-005 |
| `isRosterName(ctx, name)` | `buildPicker(snapshot, null).names.some(...)` へ（`PickerView` が1つの一覧になるため） | delta-design-ui-roster-open.md のV-PICK |
| `CURRENT_ROUND_SELECTOR` | `'[data-current="true"]'` のまま（行の属性が同じ名前） | 変更不要 |

## 変更対象6: `render-app.ts`・`main.ts`（画面の種類の目印と状態の初期化）
| ファイル | before | after | 変更理由 |
|---|---|---|---|
| `render-app.ts`（`renderApp(root, model, deps)`。120行付近） | `root.replaceChildren(...buildScreen(model, deps))`。画面の種類（ルート）を `root` に記録しない | 描画の成功後（通常の画面）に `root.dataset.view = route`（`deps` の現在のルート。V-ALL は `'all'`）を設定する。ローディング画面・失敗画面（`renderStateScreen`・`catch` 内の `replaceChildren`）では `delete root.dataset.view` で解除する | V-ALL だけ高さを画面に固定する CSS（`.app[data-view='all']`。変更対象4）を、ローディング・失敗画面に及ぼさないため |
| `main.ts` 50行 | `const ui: ViewerUiState = { pickerOpen: false, saveFailed: false, loadingSlow: false, userScrolled: false, firstRender: true, lastCurrentRound: null };` | 末尾に `allScroll: { top: 0, left: 0 }` を追加 | 変更対象5の `ViewerUiState` の項目追加に追従する（必須項目のため。型エラーを避ける） |
- 後方互換: `root.dataset.view` の追加のみ。既存の描画・フォーカス復元（`captureFocus`・`restoreFocus`。`id` で復元）は変えない。`window.scrollTo(0, scrollY)`（ページのスクロール位置の保持）は V-ALL ではページがスクロールしないため無効になるだけで、残す。

## 変更しないこと
`decideAutoScroll` の規則、V-ALL の初期表示で現在ラウンドへ移動する動作、未開始なら先頭、ボタンの `data-action="scroll-current"`、V-HOME・V-STATE の描画、`AllView.rounds`・`RoundOverview` の中身。

## テスト観点（AC-001〜008）
- 描画（実ブラウザ。`render-all-table.browser.test.ts`）: 見出し行がコート数分の列＋休憩列、ラウンド数分の行／各マスが「ペア1 対 ペア2」／OPEN が文字と破線の枠／休憩者がいない行が「休憩者なし」／現在ラウンドの行に `data-current`・`aria-current`・「▶」があり、文字「今ここ」が無い／自分の名前が `data-self` と強調で、マスと休憩列の両方／使っていないコートのマスが「—」。
- 構造（実ブラウザ）: 領域が `role="region"`・`aria-label="全コート一覧"`・`tabindex="0"`。幅360px で `document.documentElement.scrollWidth` が `clientWidth` を超えない（ページが横にずれない）。ラウンド列・見出し行が `position: sticky` で、領域を横・縦にスクロールしても表示位置が固定されている（`getBoundingClientRect` で確認）。
- 追加（E-3）: `renderApp` が V-ALL で `root.dataset.view === 'all'` にし、ローディング・失敗画面で解除する／`scrollToCurrentRound` が現在の `scrollLeft` を保つ／自動スクロール（`scrollTo`）が `userScrolled` を立てない（`scroll` では手動判定しない）／領域が再描画後も `id="all-region"` のフォーカスを保つ／最終行が移動ボタンの下に隠れない（領域の `padding-bottom`）。
- 最大規模: 30ラウンド×6コートを描画できる（AC-007）。
- スクロール（実ブラウザ。`handlers.browser.test.ts`）: 画面を開いたとき領域が現在ラウンドの行に合う（未開始は先頭）／手動スクロール後に現在ラウンドが変わっても動かない／再描画（同期）後も縦横の位置が保たれる／現在ラウンドの行が領域の外にあるときだけ移動ボタンが出る。
- 手動（実機。manual-test-plan.md）: iOS Safari・Android Chrome の幅360pxで、固定列・固定見出し行・領域内スクロールが機種によりずれない／引っかからない。問題があれば、見出し行の固定をやめる案をユーザーへ相談する（approach.md R6）。

### 設計同期の記録（実装WF Step10・W5/W6 で追記）
- `render-app.ts`: `nowText`（文字列を返す）は設計どおり `nowContent`（`Node[]` を返す）に作り替えた。画面の種類の目印は、非公開関数 `markScreenKind(root, model, route)` が設定・解除する（ローディング・失敗・描画例外の3経路で解除。実ブラウザ試験で確認）。
- `renderAllTable`（変更対象3）: 行頭の見出しは「▶」（`.now-mark`）・「R{n}」（`.round-no`）・開始時刻（`.round-time`）の3つの要素にした（「2段」の表示は `viewer.css`〔D-061〕が `.round-no`・`.round-time` を縦に並べて実現する）。列は `CourtId.upTo(view.courtCount)`。「—」「休憩者なし」は `<span class="sub">` に入れた。
- テスト観点のうち、`viewer.css`・`base.css` の変更（D-061・D-060 の続き）を要するもの（見出し行・ラウンド列の `position: sticky`、幅360pxで横にずれないこと、領域の `padding-bottom`、`.app[data-view='all']` の高さ）は、W5/W6 の試験（`render-all-table.browser.test.ts`・`render-all.browser.test.ts`）では確かめられない（CSS がまだ表の構造に対応していない）ため、D-061 の完了後に D-066（全画面試験）と `handlers.browser.test.ts`（D-035）で確かめる。W5/W6 では構造・属性・文言・自分の名前の強調・規模（30ラウンド×6コート）を確かめた。
- `render-app.browser.test.ts`: 「再描画後もページのスクロール位置が保たれる」の試験は、V-ALL の表だけではページが縦に伸びなくなったため、試験側で高い余白の要素を `document.body` に足してから確認する形にした（`renderApp` の動作は変更なし）。

### 設計同期の記録（実装WF Step10・W7/W8 で追記）
- `handlers.ts`（D-035、変更対象5）:
  - 領域のスクロールを受ける `onRegionScroll` は、`window.addEventListener('scroll', handler, { capture: true, passive: true })` で登録し、解除も `{ capture: true }` で行う。`event.target` が `[data-scroll-region]` の要素で、`root` の内側のときだけ `ui.allScroll` とボタンを更新する（設計どおり）。`userScrolled` は立てない。
  - 領域の補助関数 `headerHeight`（見出し行 `thead` の高さ）・`restoreRegionScroll`（再描画後の位置の復元）を追加した。これにより `handlers.ts` は259行になり、200行の目安を超える（W6 までは213行で、すでに目安超え）。責務の分割先（新ファイル）は設計に無いため、ファイルは分けない。
  - `scrollToCurrentRound` の行の探索は、領域の中で `[data-current="true"]`、無ければ先頭の `[data-round]`。領域・行が無ければ何もしない。
  - `ViewerUiState.allScroll` を追加したため、`main.ts` の初期化（D-036・W10）が型エラーになる（計画どおり。D-036 で解消）。
- `viewer.css`（D-061、変更対象4）:
  - D-035 の試験は領域をスクロールさせるため CSS を要する。D-061（依存先 D-060 は W2 で完了済み）を W7 の D-035 より先に実施した（前倒し）。
  - 設計の「行頭の記号」は `.now-mark`（`position: absolute`）で行頭に出す。ラウンド列は左の余白（`padding-left: 24px`）を取り、現在ラウンドでない行も位置が揃う。`.rest-names > span` の文字色は `--info`（`.me` の背景 `--highlight` の上でも 4.77:1）。
  - `.open` は太い破線（3px）・背景 `--warn-surface` に変更した（V-HOME の「OPEN」も同じ部品を使う）。そのため `render-home.browser.test.ts` の期待値（枠の太さ 2px）を、3px・dashed・背景色 `rgb(255, 241, 204)` に更新した。
- 試験（`handlers.browser.test.ts`）: 領域がスクロールできる高さにするため、標準の3ラウンドの試合表を30ラウンドに繰り返した試合表を使う。直前の試験の後片付け（`hash` を空に戻す）が起こす `hashchange` が次の試験の登録後に届くことがあるため、実際の `scroll` イベントを待つ試験の先頭で短く待って流す。
- `render-app.ts`: W6 で関数コメントに混入した制御文字（`` `r `` が改行に化けた1か所）を直した。動作の変更なし。
