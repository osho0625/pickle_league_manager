# 差分設計（オブジェクト設計・関数仕様）: renderRound の表形式化と文言

> object-design (aide-powers skill) の mode: delta の手順（影響を受けるレイヤー特定→既存設計書の参照→before→after→SOLID・テスタビリティの確認）を実行者が代行した。既存の object-design-*.md・function-spec-viewer-page.md は変更しない（Step12 で反映）。ユーザー合意はユーザー委任によりAIが承認として記録する（R-2。自己申告）。
> 読んだ既存設計書: function-spec-viewer-page.md（158行・全行）、program-structure.md 3.5（presentation の関数一覧）。object-design-viewer-page-application.md・object-design-shared-logic-domain.md は、application・domain 層に変更が無いため読んでいない（レポートに明記）。

## 影響を受けるレイヤー
| レイヤー | 影響 | 理由 |
|---|---|---|
| presentation（関数部分。function-spec-viewer-page.md） | あり | `renderRound` のコート一覧の描画、`VIEWER_MESSAGES` の文言（`vsText`・表の題と列見出し）。`renderRound` の公開シグネチャは変えない |
| application（`ViewerHomeQuery`・`RoundView` ほか） | なし | `RoundView` の形は変えない（AC-028）。表の行・マスは `RoundOverview.matches`・`restPlayers` からそのまま作る |
| domain・infrastructure | なし | 試合表・名簿・同期は変更なし |
| scripts（`dist-check.mjs`・`check-dist.mjs`・`icon-design.mjs`・`make-icons.mjs`） | あり（設計書の対象外） | scripts は関数仕様書の対象外（既存の `check-dist.mjs` と同じ扱い）。差分設計は delta-design-icons.md・delta-design-dist-check.md に記載 |

## 変更1: function-spec-viewer-page.md「10〜15. 描画関数」表の `renderRound` の行
### before（役割・処理）
`renderRound`: 「コートの一覧 `<ul>`（`courtCount` 個のコート A〜。コート記号のバッジ〔隠し文字「コート 」を前置〕とペア1・`vs`・ペア2。試合の無いコートは「—」）」。名前の表示部品（`nameNode`・`nameList`・`pairNode`）は旧 `render-all-table.ts` から移した。
### after（役割・処理）
`renderRound`: 「コートの一覧 `<table class="round-table">`（`courtCount` 個のコート A〜。題 `<caption>`〔視覚的に隠す〕・列見出し `<thead>` の6つの `<th scope="col">`〔視覚的に隠す・高さ0〕・1コート＝1つの `<tr class="round-court" data-court>`: 行見出し `<th scope="row">`〔コート記号のバッジ。隠し文字「コート 」を前置〕＋名前のマス `<td>`×2＋vs のマス `<td>`＋名前のマス `<td>`×2。1つのマスに1人の名前または OPEN。OPEN 以外の名前のマスは `<td title="{名前の全文}">`。試合の無いコートは、行見出し＋`<td colspan="5">`「—」）」。休憩者行・見出し・切替部品・空状態・`aria-current`・`data-self` は変えない。名前の表示部品は `nameNode`（休憩者行と共用）と、マス用の `nameCell`。`pairNode`・`NAME_SEPARATOR`・`.pair`・`.round-pairs` は廃止する。
### 変更理由
名前を1マス1人の表にして探しやすくするため（UR-001・UR-040、REQ-C-004・005）。

## 変更2: 関数の内部構成（非公開関数の差分。function-spec の表には出さない設計メモ）
### before（render-round.ts の非公開関数）
`nameNode(entry)`・`nameList(entries, separator, className)`・`pairNode(slots, selected)`・`courtRow(court, match, selected)`・`restRow`・`headingOf`。
### after
| 非公開関数 | 役割 | 差分 |
|---|---|---|
| `nameNode(entry)` | 1つの名前または OPEN の `<span>`（`.me`・`.open`・プレーン） | **変更なし**（休憩者行 `restRow` と共用。AC-017） |
| `nameList(entries, separator, className)` | 名前を区切り文字でつなぐ | **変更なし**（休憩者行だけが使う）。`pairNode` からの呼び出しは廃止 |
| `entryOf(slot, selected)` | `Slot` を `{text, isOpen, isSelf}` にする | **新規**（旧 `pairNode` の中の `map` を取り出した。純粋） |
| `nameCell(entry)` | 名前のマス `<td>`。OPEN は `.open` を入れた `<td>`、それ以外は `title`＝全文＋ `.name`（最大2行・「…」）の中に `nameNode` | **新規** |
| `vsCell()` | `<td class="vs-cell">vs</td>` | **新規** |
| `courtHead(court)` | `<th scope="row">`＋コート記号のバッジ（`.court-badge`。隠し文字「コート 」を前置） | **新規**（旧 `courtRow` の `badge` を取り出した） |
| `courtRow(court, match, selected)` | 1コート分の `<tr>`（6マス。試合なしは行見出し＋`colspan=5` の「—」） | **変更**（`<li>` → `<tr>`） |
| `courtTable(rows)` | `<table>`・`<caption>`・`<colgroup>`・`<thead>`・`<tbody>` を組み立てる | **新規** |
| `pairNode` | 廃止 | 削除 |
### 変更理由
1つの関数に1つの役割（単一責任）を保ち、各関数を実ブラウザで小さく試験できるようにするため。`renderRound` の引数・戻り値は変えない（呼び出し元 `render-app.ts` は変更不要）。

## 変更3: `VIEWER_MESSAGES`（view-text.ts）の文言
### before
`vsText: '対'`。表の題・列見出しの文言なし。
### after
- `vsText: 'vs'`（AC-015。「対」は表示しない）。
- 追加（視覚的に隠す題・列見出しの文言。支援技術向け。AC-023）: `roundTableCaption: 'コートごとの組み合わせ'`、`colCourt: 'コート'`、`colPair1First: 'ペア1の1人目'`、`colPair1Second: 'ペア1の2人目'`、`colPair2First: 'ペア2の1人目'`、`colPair2Second: 'ペア2の2人目'`（vs の列見出しは `vsText` を再利用）。キー名は、削除済みの `colRound`・`colRest`・`allRegionLabel` と重ならない（view-text.test.ts が削除済みキーの不在を検査している）。
- 値の中に「今ここ」を含めない（view-text.test.ts の走査・all-screens-theme.browser.test.ts の走査）。
### 変更理由
文言を `VIEWER_MESSAGES` に集約する既存の方針（function-spec-viewer-page.md の方針）に従う。

## 品質基準の確認（object-design）
| 観点 | 確認 |
|---|---|
| S（単一責任） | `renderRound` は組み立てだけ。マス・行・表の各部品は非公開関数に分けた。判断（どのコートに試合があるか）は `RoundOverview`（ドメイン）の結果をそのまま使い、presentation は表示だけ |
| O・L・I・D | 抽象クラス・継承・新しい依存は増えない（DOM 生成の関数だけ）。import は `h`・`renderRoundNav`・`view-text`・`CourtId`・型のみ（既存と同じ。program-structure.md 5.2 の許可の範囲内） |
| テスタビリティ | DOM のスタブ・ダミーなし。実ブラウザ（`*.browser.test.ts`）で、`renderRound` の戻りの DOM と CSS の結果（列幅・行の高さ・横スクロール・OPEN の収まり）を確かめる |
| 呼び出し元の影響 | `renderRound` の戻り値の型（`HTMLElement`）と引数は不変。`render-app.ts` の `bodyOf` は変更不要。CSS のクラスを直接見ている試験（`render-round.browser.test.ts`）は更新する |
| 関数件数 | function-spec-viewer-page.md の関数一覧は 20 件のまま（公開関数の増減なし） |
| ユビキタス言語 | 「マス」「表」を delta-ddd-modeling.md に追加 |
