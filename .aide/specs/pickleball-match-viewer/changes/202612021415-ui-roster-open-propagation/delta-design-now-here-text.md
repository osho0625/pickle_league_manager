# 差分設計: 画面表示の「今ここ」の文字の置換（REQ-C-002）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割
> 対象: 閲覧ページ（`view-text.ts`・`render-app.ts`・`render-home.ts`・`render-all.ts`・`handlers.ts`）と運営ページ（`render-admin-app.ts`・`render-progress.ts`・`render-dialog.ts`）、モック（`mockups/`）。画面に表示される・読み上げられる文字列だけが対象。設計書・コード内の用語・コメントとしての「今ここ（現在ラウンド）」は変えない。実装コードは書かない。

## 変更対象1: 閲覧ページの文言（`view-text.ts` の `VIEWER_MESSAGES`）
| キー | before | after | 変更理由 |
|---|---|---|---|
| `nowLabel` | `今ここ` | `現在ラウンド`（V-HOME の「今の試合」カードのバッジに使う） | AC-001（表示に「今ここ」を含めない）。#2・#5 |
| `moveToCurrent` | `今ここへ移動 ↑` | `現在ラウンドへ移動 ↑` | #4（U-1 の確定内容） |
| `nowBannerLabel`（新規） | — | `現在ラウンド `（末尾に空白1つ。バナーの先頭に付ける、視覚的に隠した文字） | #1。バナーが何の値かを支援技術に伝える（`aria-label` は使わない） |
| `restNone`（新規） | — | `休憩者なし`（V-ALL の休憩列の「いない」表示。delta-design-all-court-table.md） | REQ-C-003 AC-003 |
| `colRound`・`colRest`・`vsText`・`allRegionLabel`（新規） | — | `ラウンド`・`休憩`・`対`・`全コート一覧` | V-ALL の表の見出し・「ペア1 対 ペア2」・領域の読み上げ名 |
- 追加する文言は、既存の「文言の変更が描画関数に波及しないよう `VIEWER_MESSAGES` に集約する」方針に従う。`ViewerMessages` 型は `typeof VIEWER_MESSAGES` のため、自動で追従する。

## 変更対象2: 閲覧ページの描画
| # | 場所 | before | after |
|---|---|---|---|
| 1 | `render-app.ts` 35〜39行 のバナー（`now-banner`）の組み立て（`nowText`）と、35行の JSDoc | `nowText(currentRound): string` が `` `${M.nowLabel}: ${detail}` `` の**文字列**を返す（`detail` は未開始なら `M.notStarted`、開始後は `R{n}　{HH:MM}`）。JSDoc（35行）は「『今ここ: R3　19:41』の文字列」 | 「今ここ: R3　19:41」／「今ここ: 未開始」の接頭語を廃止し、表示は「R3　19:41」／「未開始」。**`nowText` は text 文字列を返すのをやめ、子要素（ノードの並び）で組み立てる**: 先頭に視覚的に隠した `<span class="visually-hidden">`（内容 `M.nowBannerLabel`＝「現在ラウンド 」）、続けて本文（`detail`）の要素・テキスト。戻りは `Node[]`（または `.now-banner` の子として渡せる形）にし、呼び出し元（`.now-banner` の生成部）が `text` ではなく子要素として渡す。**`nowText` が使う文言は `nowBannerLabel` と `detail`（`M.notStarted`・ラウンド・時刻）だけ**。`nowLabel`（「現在ラウンド」）は **V-HOME の「今の試合」カードのバッジ専用**で、バナーには使わない（バナーの先頭語は `nowBannerLabel`）。`aria-label`・`title` は付けない。支援技術には「現在ラウンド R3 19:41」と読まれる。**JSDoc（35行）を更新**: 「バナーの子要素（隠した『現在ラウンド 』＋『R3　19:41』または『未開始』）。『今ここ』の語は使わない」。ファイル内の他の「今ここ」を含むコメントがあれば、画面の文言でない用語としての記述に限り残す（変更しないことの表を参照） |
| 2 | `render-home.ts` 67行付近 `nowLabel` を使うバッジ | バッジの文字 `今ここ` | バッジの文字 `現在ラウンド`（値は `M.nowLabel`。コードの変更は文言のみ） |
| 3 | `render-all.ts` 68行 ラウンド見出しの `badge now`（`M.nowLabel`） | 現在ラウンドのカードに「今ここ」バッジ | **バッジを廃止**する（`render-all.ts` の `roundCard` ごと廃止し、`renderAllTable` へ置き換える。delta-design-all-court-table.md）。現在ラウンドは行の強調で示す |
| 4 | `render-all.ts` の移動ボタン（`M.moveToCurrent`） | ボタン文字「今ここへ移動 ↑」 | `M.moveToCurrent` の値の変更による（「現在ラウンドへ移動 ↑」） |
- 追加のスタイル: `.visually-hidden`（視覚的に隠す標準的な指定。画面外へ配置し、幅・高さ 1px・`overflow: hidden`・`clip` 相当）を `base.css` に追加する（運営ページでも使える共通クラス）。

## 変更対象3: 運営ページの描画
| # | 場所 | before | after |
|---|---|---|---|
| 6 | `render-admin-app.ts` 53行 ステータス行（未開始時） | 「今ここ: --」 | 「現在ラウンド: --」 |
| 7 | `render-admin-app.ts` 58行 ステータス行 | 「今ここ: {R番号} ・ {更新時刻}」 | 「現在ラウンド: {R番号} ・ {更新時刻}」 |
| 8 | `render-progress.ts` 60行 進行画面の見出し | 「今ここ」 | 「現在ラウンド」（R番号と開始時刻の72px級の大表示は変えない） |
| 9 | `render-dialog.ts` 93行 DLG-2（直接切替の確認） | 「今ここをR7に切り替えます。全員の画面が変わります」 | 「現在ラウンドをR7に切り替えます。全員の画面が変わります」 |
- 運営の画面には「今ここ」を略す文脈（バナーのような値だけの表示）が無いため、「現在ラウンド」と文字で示す（U-1 の確定内容）。

## 変更対象4: `aria-label`・`title`・`alt` ほか属性
- before: 「今ここ」を含む `aria-label`・`title`・`alt` は現状なし（src を全件検索して確認済み。approach.md #10）。
- after: 新規に付ける `aria-label`・`title`・`alt`（V-ALL の領域の `aria-label="全コート一覧"` など）にも「今ここ」を使わない。

## 変更しないこと（コメント・用語）
| ファイル | 内容 |
|---|---|
| `viewer-home-query.ts` 10行・`current-round.ts` 6行・`viewer/handlers.ts` 56・84行・`render-all.ts` 64・78行 | コード内コメントの用語「今ここ（現在ラウンド）」。画面には出ないため残す（`render-all.ts` はファイルが `render-all-table.ts` 呼び出しに変わるため、コメントの該当箇所は整理されうる） |
| 型名 `CurrentRoundView`（「今ここ」の表示用データ）のコメント | 同上。用語は設計書（ユビキタス言語）と対応しているため残す |
| `decideAutoScroll`・`scrollToCurrentRound`・`data-action="scroll-current"` | 動作・名前とも変更なし（AC-006） |

## モック（`mockups/`）
admin-edit 1・admin-import 1・admin-progress 3・admin-settings 1・admin-share 1・viewer-all 3・viewer-home 2・viewer-name-picker 1 の計13箇所を、同じ置換表で直す。モックは使い捨てのため、実装WFのモック確認（白テーマ・行列表と一緒に再作成）で対応する。

## 期待値を更新する既存の試験（「今ここ」を期待しているもの。Grep 済み）
実装WFで、次の箇所の期待値を新しい文言・構造へ書き換える。
| 区分 | ファイル:行 | 現在の期待 | 更新後 |
|---|---|---|---|
| 運営 | `tests/presentation/admin/handlers.integration.browser.test.ts:162` | 「今ここ」を含む文字列 | 「現在ラウンド: …」（運営のステータス行） |
| 運営 | `tests/presentation/admin/render-admin-app.browser.test.ts:101・107・112・118` | ステータス行「今ここ: --」「今ここ: R…」 | 「現在ラウンド: --」「現在ラウンド: R…」 |
| 運営 | `tests/presentation/admin/render-dialog.browser.test.ts:81・87` | DLG-2「今ここをR…に切り替えます」 | 「現在ラウンドをR…に切り替えます」 |
| 閲覧 | `tests/presentation/viewer/handlers.browser.test.ts:316` | `describe` 名に「今ここ」 | 「現在ラウンド」（試験の説明名も画面の用語に合わせる） |
| 閲覧 | `tests/presentation/viewer/handlers.integration.browser.test.ts:160` | バナーが「今ここ」で始まること（`startsWith` 判定） | 新しい構造に合わせる: 見える部分（隠した要素を除いた `innerText`）が「R」で始まる、または `textContent` が「現在ラウンド 」で始まること |
| 閲覧 | `tests/presentation/viewer/render-all.browser.test.ts:46` | 現在ラウンドのカードに「今ここ」バッジがあること | **バッジの廃止**に伴い、現在ラウンドの**行**の `data-current="true"`・`aria-current="true"`・「▶」の検証に書き換える（delta-design-all-court-table.md のテスト観点） |
| 閲覧 | `tests/presentation/viewer/render-all.browser.test.ts:123` | 「今ここへ移動」ボタンの文言 | 「現在ラウンドへ移動 ↑」 |
| 閲覧 | `tests/presentation/viewer/render-app.browser.test.ts:93・100` | バナーの文字列「今ここ: …」 | 隠した「現在ラウンド 」＋「R3　19:41」／「未開始」の構造と文字列 |
| 閲覧 | `tests/presentation/viewer/render-home.browser.test.ts:59` | V-HOME のバッジ「今ここ」 | 「現在ラウンド」 |
- 変更理由: 画面文言の置換で期待値が変わる試験を、実装WFの試験更新の作業単位として漏らさないため（影響分析の約43ファイルに含まれる）。

## テスト観点（AC-001・002・006）
- 「今ここ」を期待している既存の試験の一覧（上の表。運営7か所・閲覧7か所のファイル:行）を、すべて新しい文言・構造へ更新する。更新漏れは、下の全画面走査の試験で検出される。
- 全画面（V-HOME・V-ALL・V-PICK・V-STATE、A-LOGIN〜A-EVENTS・ダイアログ DLG-1〜8・トースト）を実ブラウザで描画し、`document.body.innerText`（視覚的に隠した文字を含む `textContent`）と全要素の `aria-label`・`title`・`alt` を走査して、文字列「今ここ」が無いこと。
- バナーの `textContent` が「現在ラウンド R3　19:41」となり、見える部分が「R3　19:41」であること（隠した要素を除いた `innerText` で確認）。
- V-ALL の移動ボタンが、現在ラウンドの行が領域の外にあるときだけ表示されること（AC-006）。
