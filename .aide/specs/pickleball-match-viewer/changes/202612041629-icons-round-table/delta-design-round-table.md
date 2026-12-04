# 差分設計: 現在ラウンドのコート一覧の表形式化（REQ-C-004・REQ-C-005）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象: `src/presentation/viewer/render-round.ts`・`view-text.ts`、`src/presentation/styles/viewer.css`、`mockups/viewer-round.html`・`mockups/style.css`、`tests/presentation/viewer/render-round.browser.test.ts`・`view-text.test.ts`。
> 画面の仕様（レイアウト・UI要素・列幅・色・アクセシビリティ）は [delta-gui-design.md](./delta-gui-design.md) の変更1〜5。関数の内部構成は [delta-object-design.md](./delta-object-design.md)。ここは実装できる粒度の before→after とインターフェースの影響を書く（実装コードは書かない）。

## 変更対象1: `src/presentation/viewer/view-text.ts`（`VIEWER_MESSAGES`）

### before
- 行40: `vsText: '対',`
- 表の題・列見出しの文言はない。

### after
- `vsText: 'vs',`
- 追加（`restPlayersLabel` の近く。値は文字列。キー名は削除済みの `colRound`・`colRest`・`allRegionLabel` と重ならない）:
  `roundTableCaption: 'コートごとの組み合わせ'`・`colCourt: 'コート'`・`colPair1First: 'ペア1の1人目'`・`colPair1Second: 'ペア1の2人目'`・`colPair2First: 'ペア2の1人目'`・`colPair2Second: 'ペア2の2人目'`。
- 他のキー・関数（`slotText` ほか）・型 `ViewerMessages`（`typeof VIEWER_MESSAGES` から導出）は変えない。

### 変更理由
AC-015（「vs」）・AC-023（支援技術向けの題・列見出し）。文言は `VIEWER_MESSAGES` に集約する既存の方針。

### 試験（`tests/presentation/viewer/view-text.test.ts`）
- 行69 `['vsText', '対']` → `['vsText', 'vs']`。
- 新キー6つの値の完全一致の試験を追加（`it.each`）。「今ここ」を含まない走査（行85〜90）は新しい値にも自動で効く。
- 注意: `view-text.ts` は231行で 200行の目安を既に超えている（変更WF 202612041255 の設計同期 #4 で理由を記録済み）。+7行の追加で分割しない（同じ理由）。

## 変更対象2: `src/presentation/viewer/render-round.ts`

### before（110行・全行読んだ）
- `nameNode(entry)`（行18〜23）・`nameList(entries, separator, className)`（行26〜35）・`pairNode(slots, selected)`（行37〜44）・`courtRow(court, match, selected)`（行47〜57）・`restRow`（行60〜71）・`headingOf`（行74〜84）・`renderRound`（行92〜110）。
- `courtRow` は `<li class="round-court" data-court>` に、コートのバッジと `<span class="round-pairs">`（`pairNode` ×2 と `<span class="vs">対</span>`、試合なしは `<span class="sub">—</span>`）を入れる。`renderRound` は `h('ul', { class: 'round-courts' }, courts)` を休憩者行の前に置く。
- 定数 `NAME_SEPARATOR = '・'`（ペア内の区切り）・`REST_SEPARATOR = '、'`・`NOW_MARK`。

### after
| 項目 | 内容 |
|---|---|
| 公開 | `renderRound(view: RoundView, selected: PlayerName | null): HTMLElement`（**不変**） |
| 削除 | `pairNode`、定数 `NAME_SEPARATOR` |
| 変更なし | `nameNode`・`nameList`（休憩者行が使う）・`restRow`・`headingOf`・`NOW_MARK`・`REST_SEPARATOR` |
| 新規（非公開） | `entryOf(slot: Slot, selected: PlayerName \| null): Entry`、`nameCell(entry: Entry): HTMLElement`、`vsCell(): HTMLElement`、`courtHead(court: CourtId): HTMLElement`、`courtTable(rows: readonly HTMLElement[]): HTMLElement` |
| 変更（非公開） | `courtRow(court, match, selected): HTMLElement`（戻りが `<tr>`）、`renderRound` の本文の `ul` → `courtTable(courts)` |

処理概要（設計。コードではない）:
1. `entryOf`: `{ text: slotText(slot), isOpen: slot.isOpen(), isSelf: selected !== null && slot.name()?.equals(selected) === true }`。
2. `nameCell(entry)`: 戻りは `<td class="name-cell">`。OPEN は `.open` の `<span>`（`nameNode(entry)`）を入れ、`title` は付けない。OPEN 以外は `title` 属性に `entry.text`（名前の全文）を付け、`<span class="name">` の中に `nameNode(entry)`（自分の名前なら `.me`＋`data-self="true"`）を入れる。`.name` は CSS で最大2行・「…」（DOM のテキストは省略しない）。
3. `vsCell()`: `<td class="vs-cell" text=M.vsText>`。
4. `courtHead(court)`: `<th scope="row" class="court-cell">`の中に、既存の `courtRow` のバッジと同じ `<span class="court-badge">`（隠し文字「コート 」＋コート記号）。
5. `courtRow`: `<tr class="round-court" data-court="A">`。試合ありは `[courtHead, nameCell(pair1[0]), nameCell(pair1[1]), vsCell(), nameCell(pair2[0]), nameCell(pair2[1])]`。試合なしは `[courtHead, <td class="unused-cell" colspan="5"><span class="sub">—</span></td>]`（`M.courtUnused`）。
6. `courtTable(rows)`: `<table class="round-table">`＝`<caption><span class="visually-hidden">題</span></caption>`、`<colgroup>`（`col.col-court`・`col`×2・`col.col-vs`・`col`×2）、`<thead><tr>`（6つの `<th scope="col">`。各 `<span class="visually-hidden">` の列見出し。vs の列は `M.vsText`）、`<tbody>`（`rows`）。
7. `renderRound`: 見出し・`renderRoundNav`・`courtTable(courts)`・`restRow` の順。`aria-current`・`data-round`・`data-current` は変えない。

### 変更理由
表形式にして名前を探しやすくする（REQ-C-004）。省略した名前の全文を DOM と `title` で確認できるようにする（REQ-C-005）。`renderRound` の引数・戻り値・休憩者行・現在ラウンドの印・空状態を保つ（AC-017・021・031）。

### インターフェースへの影響
- `renderRound` の呼び出し元は `src/presentation/viewer/render-app.ts`（行10・97。`bodyOf`）のみ。シグネチャ不変のため変更不要。
- `h()`（`dom.ts`）は `attrs` で `title`・`colspan`・`scope` を設定できる（`on*` と `javascript:` の `href` 以外は許可）。変更不要。

## 変更対象3: `src/presentation/styles/viewer.css`（373行・全行読んだ）

### before（該当の規則）
| 行 | 規則 |
|---|---|
| 1〜5 | 冒頭のコメント「…320pxでもページが横にずれない（V-ROUND の名前は折り返す）」 |
| 113〜117 | `.round-courts`（`margin: 12px 0; padding: 0; list-style: none`） |
| 119〜125 | `.round-court`（`display: flex; align-items: flex-start; gap: 10px; padding: 8px 0; border-top: 1px solid var(--line)`） |
| 127〜129 | `.round-court:first-child`（`border-top: 0`） |
| 131〜134 | `.round-pairs`（`min-width: 0; flex: 1 1 auto`） |
| 136〜140 | `.round-pairs .pair`（`display: inline-block; max-width: 100%; white-space: normal`） |
| 232〜243 | `.court-badge`（36px の四角。V-HOME・運営の別ファイル admin.css と同名） |
| 245〜248 | `.pair`（`display: inline-block`。「ペア1 対 ペア2」の1ペア分） |
| 250〜255 | `.vs`（`display: inline-block; margin: 0 0.25em; color: var(--sub); font-size: 1rem`） |
| 257〜266 | `.open`（`padding: 0 6px; border: 3px dashed var(--warn); …`） |

### after
- 冒頭のコメントの「（V-ROUND の名前は折り返す）」→「（V-ROUND の名前は最大2行で省略する）」。
- **削除**: `.round-courts`・`.round-court`・`.round-court:first-child`・`.round-pairs`・`.round-pairs .pair`・`.pair`・`.vs`（`.pair`・`.vs` は閲覧ページでは `render-round.ts` だけが使う。運営ページは `admin.css` に同名の自前の規則を持ち、`viewer.css` を読み込まない）。
- **追加**（下の表。値は設計）。**注意（contrast.test.ts の制約）**: `tests/presentation/styles/contrast.test.ts` は `viewer.css` の `:root` 以外に色の直書き（16進・`rgb(...)`、コメント内の文字列も数える）が `rgb(17 24 39 / 55%)` の1つしか無いことを検査している（`literalColors_viewer_onlyAllowedOnesRemain`）。追加する規則・コメントには色の直書きを一切書かない（`var(--…)` だけ。コメントに `#` 付きの16進を書かない）。

| セレクタ | 宣言（設計値） | 目的 |
|---|---|---|
| `.round-table` | `width: calc(100% + 12px); margin: 12px -6px; table-layout: fixed; border-collapse: collapse; font-size: 1rem;` | 本文の幅いっぱい＋左右に6pxずつ広げる（列を広く取る）。領域内スクロールなし。名前・OPEN・vs は 16px |
| `.round-table col.col-court` | `width: 30px;` | コート列 |
| `.round-table col.col-vs` | `width: 22px;` | vs 列 |
| `.round-table th, .round-table td` | `height: 48px; padding: 4px 0; border: 1px solid var(--line); text-align: center; vertical-align: middle; overflow: hidden;` | 全行の高さをそろえる（試合なしの行も同じ。AC-016）。罫線は `--line`。はみ出しはマスの中で切る（ページが横にずれない） |
| `.round-table thead th` | `height: 0; padding: 0; border: 0; line-height: 0;` | 列見出しは見えない（中は `.visually-hidden`）。高さ0 |
| `.round-table caption` | `padding: 0; line-height: 0;` | 題は見えない（中は `.visually-hidden`） |
| `.round-table .name` | `display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; line-height: 1.25;` | 最大2行で「…」（AC-024）。`-webkit-box` は Chrome・Safari・Firefox で `line-clamp` の既存の実装 |
| `.round-table .vs-cell` | `color: var(--sub);` | 「vs」 |
| `.round-table .unused-cell` | `text-align: left; padding-left: 6px;` | 試合なしの「—」 |
| `.round-table .court-cell` | `width: 30px; padding: 0 1px;` | 行見出し |
| `.round-table .court-badge` | `width: 28px; height: 28px; line-height: 28px; font-size: 1rem;` | 表の中のバッジ（V-HOME の 36px は変えない） |
| `.round-table .open` | `display: block; padding: 0; white-space: nowrap;` | OPEN をマスの中に収める（3px の破線の枠・色は既存の `.open` のまま） |

- 変えない: `.court-badge`（V-HOME）、`.open`・`.me`（既存の規則。表では上の追加が上書きする）、`.rest-names`、`.round-nav*`、`.round-view*`、`.card*`、`.badge*`。
- 現在ラウンドの行の背景は、`.round-view[data-current='true']` の `--accent-surface` がマスを透かして見える（マスに背景色は付けない）。

### 変更理由
REQ-C-004 の6列の表の実現。値は delta-gui-design.md の「列幅の配分」の実測に基づく（320px で名前の内側 54px、OPEN 枠込みの幅 48〜53px）。

## 変更対象4: `mockups/style.css`・`mockups/viewer-round.html`

### before
`style.css` 行54〜61: `.round-courts`・`.round-court`・`.round-court:first-child`・`.round-pairs`・`.round-pairs .pair`・`.pair`（行58）・`.rest-names`。`viewer-round.html` の4か所（①②③④）の `<ul class="round-courts">` に `<li class="round-court">`（`.cb`・`.round-pairs`・`.pair`・`.vs` 「対」）。

### after
`style.css` に上の `.round-table` 系と同じ規則（モックは使い捨てで、変数は `mockups/style.css` の `:root` を使う）を追加し、`.round-courts` 系を削除。`viewer-round.html` の4か所を `<table class="round-table">` に置き換える（6列・OPEN・自分の名前・試合なしの行・長い名前の1例を含める。「対」→「vs」）。

### 変更理由
program-structure.md 8章のとおり、モックは設計確認用。表形式を目で確認できるようにする。`mockups/` は ESLint・TypeScript・Vite の対象外で、公開物に含まれない。

## 変更対象5: `tests/presentation/viewer/render-round.browser.test.ts`（267行・全行読んだ）

### before（表の構造に依存する箇所）
| 行 | 内容 |
|---|---|
| 50 | `courtRows`＝`li.round-court` |
| 51 | `pairsOf`＝`.pair` の textContent |
| 62〜69 | `renderRound_courtRows_showPair1VersusPair2PerCourt`（`.vs` が「対」。ペアの textContent） |
| 71〜76 | `renderRound_courtBadge_hasCourtLetterWithHiddenCourtWord`（`.court-badge`） |
| 78〜84 | `renderRound_withDefaultCourtCount_showsUnusedCourtsWithDash`（`.round-pairs` が「—」・`.pair`） |
| 86〜95 | `renderRound_whenFirstCourtIsUnusedInRound_keepsCourtOrderWithDash` |
| 97〜104 | `renderRound_openSlot_showsOpenTextInOpenElement`（`courtRows(root)[1]!.contains(opens[0])`） |
| 160〜166 | `renderRound_withSelectedName_marksNameInCourtRows`（`closest('li.round-court')`） |
| 222〜233 | 長い名前 360・320px の横スクロールなし |
| 240〜255 | 30ラウンド6コート（`.pair` が12個） |
| 257〜266 | マークアップ名がテキスト（`textContent` に `${svgName}・佐藤`） |

### after（更新する試験）
`courtRows`＝`tr.round-court`。`renderRound_courtRows_*`: 各行の子の textContent が `['コート A','山田','佐藤','vs','鈴木','高橋']`。バッジの試験は `th .court-badge` で同じ内容。未使用コートの試験: `td.unused-cell`（`colspan="5"`・「—」）。OPEN の試験: `td` の中の `.open`。強調の試験: `closest('tr.round-court')`・`td`。30ラウンドの試験: `td.name-cell` が24個（6コート×4）、行が6。マークアップ名の試験: 該当 `td` の textContent が `${svgName}` に一致、`<svg>`・`<img>` が無い。

### after（追加する試験。名前は既存の命名規則 `renderRound_<条件>_<結果>`）
| 試験 | 確かめること | AC |
|---|---|---|
| `renderRound_courtList_isOneTableWithCaptionAndColumnHeaders` | `table.round-table` が1つ。`caption` の文字が「コートごとの組み合わせ」。`thead th[scope=col]` が6つで文字が列見出し。各行に `th[scope=row]` | AC-023 |
| `renderRound_courtRow_hasSixCellsWithOneNameEach` | 試合のある行は6マス（コート・名前・名前・vs・名前・名前）で、名前のマスは1人の名前（または OPEN）だけ。行の順がコート A から | AC-014 |
| `renderRound_vsCell_isVsAndNeverShowsTai` | vs のマスの文字が「vs」で、root 全体の文字に「対」が無い | AC-015 |
| `renderRound_unusedCourtRow_hasSameHeightAsMatchRows` | 試合なしの行と試合のある行の高さが同じ（±0.5px。360・320px） | AC-016 |
| `renderRound_restRow_isUnchanged` | 休憩者行の文字・構造が従来どおり（既存の試験を残す） | AC-017 |
| `renderRound_at%spx_pageDoesNotScrollHorizontallyAndTableHasNoScrollArea` | 長い名前でも root の横スクロールなし。表の祖先に `overflow-x` が `auto`・`scroll` のものがない | AC-018 |
| `renderRound_openCell_fitsInCellWithDashedBorderAndNoWrap`（360・320） | OPEN の `.open` が1行（高さが2行分未満）、幅がマスの内側以内、`border-style: dashed`・`border-width` が3px 以上、文字「OPEN」 | AC-019 |
| `renderRound_longNames_keepColumnWidthsAndRowHeights`（360・320） | 20文字の名前×4の行でも、全行の高さが等しく、各列の幅が行ごとに同じ。`td` の textContent は全文のまま、`.name` の高さが2行以内 | AC-024・025 |
| `renderRound_nameCells_haveFullNameAsTitleExceptOpen` | OPEN 以外のすべての名前のマスの `title` が名前の全文（textContent と一致）。OPEN のマスに `title` が無い | AC-026 |
| `renderRound_tableText_isAtLeast16pxAndHighContrast` | 名前・vs・OPEN の文字が 16px 以上。名前の文字 vs 行の背景が 4.5:1 以上、罫線 vs 背景が 3:1 以上（`contrastRatio` を使用） | AC-022 |
| `renderRound_currentRoundMarks_remainWithTable` | 現在ラウンドの印（`aria-current`・`data-current`・▶・背景色）が表になっても付く（既存の試験の維持） | AC-021 |
| `renderRound_selectedName_isHighlightedInsideCell` | 自分の名前の `td` の中に `[data-self="true"]`（太字・下線・背景）。休憩者行も維持 | AC-020 |

### 試験の描画先（QA 指摘 F-1 の対応。Step5 で追記）
- 既存の `draw()` は、描画先 `#app`（幅 W px）の直下に `renderRound` の結果を置く。実際の画面では `main.viewer-main`（左右の余白 16px）の中に置かれるため、`draw()` の中の表は実機より左右 32px 広くなり、320px の収まりを再現できない。
- 幅・省略・OPEN の収まりに関する試験（AC-018・019・024、行の高さ・列の幅）は、新しい補助 `drawLikeApp(view, selected, width)` を使う: `mountRoot(width)` の中に `<main class="viewer-main">` を作り、その中に `renderRound` の結果を置く（実際の `render-app.ts` の構造と同じ。`main.viewer-main` のクラスは `viewer.css` の `padding: 16px`）。これで、設計の列幅の配分（320px で名前の内側 54px・360px で 64px）と同じ幅で検査できる。
- 構造・文言・属性の試験は従来の `draw()` のままでよい（幅に依存しない）。
- 追加の試験: `renderApp` を通した描画（`render-app.browser.test.ts` の既存の補助を再利用）で、360px・320px の V-ROUND を描き、`main.viewer-main` の中で横スクロールが出ず、全行の高さが等しいことを1件確かめる（アプリ全体の構造での確認）。

## 変更対象6: `tests/presentation/viewer/render-app.browser.test.ts`（312行・全行読んだ。QA 指摘 F-5。Phase 1 で未検出）

### before
- 行79〜89 `renderApp_whenRouteIsRound_showsCurrentRoundWithNavigation`: 最後の期待が `expect(root.querySelector('table')).toBeNull();`（変更WF 202612041255 で全ラウンドの行列表を廃止したことの確認）。**表形式化の後は V-ROUND に `<table>` があるため、この試験は失敗する。**
- 行216〜226 `renderApp_at%dpx_hasNoHorizontalScrollInBothRoutes`（320・360px。`renderApp` 経由で `main.viewer-main` の中に描く）。

### after
- 行89 を `expect(root.querySelectorAll('table')).toHaveLength(1); expect(root.querySelector('table.round-table')).not.toBeNull();`（V-ROUND の表は1つだけで、旧行列表〔`.all-table`〕は無い）に置き換える。試験の意図（行列表が無い）は、`root.querySelector('table.all-table')` が null、で保つ。
- 行216〜226 の試験は残す（`main.viewer-main` を含む実構造での横スクロールなし。表を含む V-ROUND でも通る見込み）。同じ `describe` に、`renderApp` 経由で 360px・320px の V-ROUND を描き、表の全行（`tr.round-court`）の高さが等しいことを確かめる試験を1件追加する（上の「試験の描画先」の追加の試験）。
### 変更理由
表形式化で、既存の試験の期待（V-ROUND に `<table>` が無い）が変わるため。意図は「旧行列表を復活させない」ことで、`table.all-table` の不在で保つ。

### 変更しない試験の確認
`render-home.browser.test.ts`（`.court-badge` は V-HOME のため不変）・`render-round-nav.browser.test.ts`・`handlers.*`・`all-screens-theme.browser.test.ts`・`contrast.test.ts` は変更しない見込み。実装タスクで全件実行して確かめる（`contrast.test.ts` は viewer.css の色の直書きを検査するため、上の注意を守る）。
