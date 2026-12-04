# 差分設計: 試験（tests/）と動作確認試験書

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割。既存の試験ファイルは最終行まで全行読んだうえで、削除・書き換え・追加を決めた（読んだファイルと行数は fs-change-phase2-report.txt の Step1）。方針は approach.md 6章どおり: 純粋関数は単体試験（Node）、描画・操作は実ブラウザ試験（モック・ダミーを使わない）、運営が現在ラウンドを進めたときの追従は既存の統合試験の仕組み（試験用 Supabase の実 Realtime）。
> 実行できる範囲: 単体試験（`npm test`）と実ブラウザ試験（`npm run test:browser`）は DB 接続なしで実行できる。統合試験（`*.integration.*`）はローカル Supabase が必要で、現状は pending-issues.md PENDING-001 により保留中（動作確認Step で実行可否を確認し、実行できなければ同じ観点を MT の手順に載せる）。

## 1. 削除する試験

| ファイル | 理由 |
|---|---|
| `tests/presentation/viewer/render-all.browser.test.ts`（137行・約17件） | `renderAll` の廃止 |
| `tests/presentation/viewer/render-all-table.browser.test.ts`（192行・約17件） | `renderAllTable` の廃止（名前・OPEN・休憩者・自分の名前の強調の観点は `render-round.browser.test.ts` へ引き継ぐ） |

## 2. 新規の試験

### 2.1 `tests/application/viewer/round-navigation.test.ts`（単体・Node。`src/application/viewer/round-navigation.ts` と1対1）
- `resolveRoundNavigation`: 固定なし→基準を表示（`isBase`・`back` なし）／固定あり（基準以外）→固定を表示（`back = { round: 基準, pin: null }`）／固定＝基準→基準扱い／固定が範囲外（0・負・ラウンド数超過）→端に丸める／基準が範囲外→端に丸める／ラウンド1（`previous` が null・`next` あり）／最後のラウンド（`next` が null）／ラウンド数1（前後とも null）／`previous`・`next` の `pin`（移動先が基準なら null、基準以外ならその値）／入力検査（`roundCount` が0・小数、`baseRound` が小数で `RangeError`）。不変条件（`isBase` ⇔ `back === null`、`previous.round === displayRound - 1`）を全ケースで確認。
- `settlePinnedRound`: 固定なし→null／固定＝基準→null／固定≠基準→固定を返す／範囲外の固定を丸めた結果が基準と同じ→null／丸めた結果が基準と違う→丸めた値／`baseRound` が null→null／`roundCount` が0→null／固定が小数→null。
- `NO_PINNED_ROUNDS`: 2つとも null（読み取り専用）。

### 2.2 `tests/presentation/viewer/render-round.browser.test.ts`（実ブラウザ。`render-round.ts` と1対1）
- 構造: 見出し（`R{n}` と開始時刻）、コートの行がコート数分（設定のコート数）、試合の無いコートは「—」、ペア1 対 ペア2、休憩者行（読点区切り・休憩者なしの文言）。
- 現在ラウンドの印: 現在ラウンドを表示中は `data-current="true"`・`aria-current="true"`・`▶`（`aria-hidden`）。別のラウンド（固定表示）では付かない。未開始のときは付かない。「今ここ」を含まない（AC-009）。
- 未開始: ラウンド1に「未開始（次のラウンド）」のバッジ。ラウンド2以降には出ない（AC-012）。
- OPEN（`.open`・文字 OPEN・破線）、自分の名前の強調（`data-self`・`.me`・太字・下線・コントラスト 7 以上）、休憩者の中の自分の名前（旧 `render-all-table` の観点の引き継ぎ）。
- 空状態: 試合表なし→「試合表はまだ登録されていません」だけで、切替部品も戻るも無い（AC-006）。
- 切替部品との組み合わせ: 基準を表示中は戻るが無い／別のラウンドでは「現在ラウンドに戻る」。
- 安全性: 名前にマークアップ文字列（`&lt;svg …&gt;`）を含んでも要素にならない（既存方針）。
- レイアウト: 幅360px・320px で横スクロールが出ない（名前が最長20文字×4のコートを含むデータで）。コートが6面・30ラウンドでも描画できる。

### 2.3 `tests/presentation/viewer/render-round-nav.browser.test.ts`（実ブラウザ。`render-round-nav.ts` と1対1）
- 先頭（前が無効）・途中（両方有効）・最後（次が無効）・ラウンド数1（両方無効）。
- `data-action="show-round"`・`data-round`・`data-pin` の値（移動先が基準なら `data-pin` が空、基準以外ならラウンド番号）。無効のボタンは `disabled` 属性ではなく `aria-disabled="true"` で、`data-action` を付けない。無効のボタンを押下・Enter しても何も起きず、フォーカスが外れない（`document.activeElement` が同じ `id` のまま）こと。有効なボタンだけコントラスト 3:1 以上を検査し、無効のボタンは検査対象外（WCAG の例外）。
- 位置の表示（`3 / 14`）と隠し文字「ラウンド 」。`aria-label`（前のラウンド・次のラウンド）。`role="group"` と `aria-label`。
- 戻るボタン: `navigation.back` があるときだけ。名前は引数のとおり。
- 大きさ・間隔: ボタンの高さ48px以上、ボタン間の間隔8px以上、360px・320px で横スクロールなし。キーボード（`<button>`）で押せる。「今ここ」を含まない。
- 白テーマ: ボタンの文字と背景（`--accent`／`--bg`）が 4.5:1 以上（既存のコントラスト関数で実測）。

## 3. 書き換える試験（既存）

| ファイル | 変更内容 |
|---|---|
| `tests/domain/query/next-match-finder.test.ts`（227行） | 末尾に `describe('NextMatchFinder.scheduleOf')` を追記: 標準の試合表の全員（試合・休憩の並び）／試合表のどこにも名前が無い人は空／試合表なしは空／欠席者（欠席開始以降が `Absent`、開始前の休憩は `Rest`）／OPEN に割り当てた休憩者の予定が `Match`／要素数がラウンド数で、i 番目の `round.value` が i+1／**`find` との整合の不変条件**（現在ラウンド 0〜最終の各値で、`status` が `NotInTable` でなければ `find(...).upcoming` が `scheduleOf(...)` の現在ラウンド以降〔未開始は全体〕と等しい）。既存の `find` の試験は変更なし |
| `tests/application/viewer/viewer-home-query.test.ts`（188行） | `describe('ViewerHomeQuery.buildAll')` の7件を削除し、`describe('ViewerHomeQuery.buildRound')` に置き換え: 現在ラウンドの表示（`overview.round`・`isCurrent`・`navigation.isBase`）／未開始→ラウンド1・`isNotStarted`・`isCurrent` false／最終ラウンド（`next` が null）／固定あり→固定のラウンドの `overview`・`back`／固定＝基準→基準扱い／範囲外の固定→端／`courtCount` はイベント設定の値（使用コートが少なくても。試合表なしでも）／試合表なし→`overview`・`navigation` が null・`hasMatchTable` false／休憩者が含まれる（欠席者は除く）。`buildHome` の既存7件は変更なし。追記: `roundCard`（次の試合あり→`baseKind: 'NextMatch'` と基準のラウンド／次の試合なし〔最終ラウンドの Playing・Finished〕→`'CurrentRound'`／固定あり→`entry` が `scheduleOf` の対応する要素・`back`／休憩・欠席のラウンドの `entry`／`NotInTable`・試合表なし・名前未選択→`roundCard` が無い／既定の第3引数で従来と同じ結果）。`describe('ViewerHomeQuery.settlePins')` を追加（固定＝基準で解除／別なら保持／範囲外／選択なしで home は null／試合表なしで両方 null／変化がなければ同じ参照を返す） |
| `tests/presentation/viewer/view-text.test.ts`（228行） | `VIEWER_MESSAGES` の項目の期待値を、削除・改名・追加したキーに合わせて書き換える（`moveToCurrent`・`colRound`・`allRegionLabel` の検査を削除し、`restPlayersLabel`・`courtUnused`・`tabRound`・`viewRound`・`previousRound`・`nextRound`・`backToCurrentRound`・`backToNextMatch`・`notStartedNextRound` などの完全一致を追加）。`describe('decideAutoScroll')`（8ケース）を削除。`describeRoundEntry`（試合・休憩・欠席の `lines` と `badgeText`）・`formatRoundPosition` の試験を追加。「全値に『今ここ』が無い」の走査（既存）は新しいキーも対象になる |
| `tests/presentation/viewer/routing.test.ts`（22行） | `#/all` の期待値を `round` に変更し、`#/round` を追加。`#/round/`・`#/ROUND` は home。既存の home ケースは維持 |
| `tests/presentation/viewer/render-app.browser.test.ts`（278行） | `depsOf` に `pinned: NO_PINNED_ROUNDS` を追加。タブの期待値を `['現在ラウンド', '#/round']` に。`route: 'all'` を `'round'` に変更し、「行列表」の期待（`tbody > tr[data-round]` の3件）を「`section.round-view[data-round]`・切替部品がある」に変更。`describe('画面の種類の目印（root.dataset.view）')` の4件を削除。追加: `pinned.round` を指定→固定のラウンドが表示され「現在ラウンドに戻る」が出る／`pinned.home` を指定→ラウンドカードが固定のラウンドになる／360px・320px で横スクロールなし（`route: 'round'`）／ラウンド切替ボタンを押して再描画してもフォーカスが戻る（有効なまま） |
| `tests/presentation/viewer/render-home.browser.test.ts`（263行） | 「全コートを見る →」のリンクの期待を `href="#/round"`・「現在ラウンドを見る →」に変更。追加: ラウンドカード（題「次の試合」・「現在ラウンド」〔最終ラウンドの Playing・Finished〕・「ラウンドの予定」〔固定のとき〕。ラウンド・時刻・コート・パートナー・相手）／別のラウンドの休憩・欠席（バッジ「休憩」「欠席」）／切替部品の有無（先頭・最後の無効）／戻るボタンの名前（次の試合に戻る・現在ラウンドに戻る）／名前未選択・名前が試合表に無い・試合表なしでは出ない／既存カード（今の試合・今は休憩・今は欠席・この後の予定）が変わらない。既存の期待（カードの題の並びなど）は、ラウンドカードの題が従来の「次の試合」と同じため変更なしで通る見込み（実装時に実行して確認） |
| `tests/presentation/viewer/handlers.browser.test.ts`（452行） | `newUi` を新しい `ViewerUiState`（`pinned`）に合わせる。削除: `describe('scrollToCurrentRound')`（5件）、`bindHandlers: Escape・スクロール・タブ切替` のうち手動スクロール・キー入力・領域内スクロールの各試験、`describe('bindHandlers: 表の領域のスクロール位置')`（5件）、`describe('bindHandlers: 「現在ラウンドへ移動」ボタン')`（3件）、関連の補助（`manyRoundSpecs`・`drawTallAll`・`headHeight`・`offsetBelowHeader`）と未使用の import。維持: クリックの委譲（`open-picker`・`close-picker`・例外の握りつぶし）、再読み込み、読み込み中、解除、Escape。変更: `onHashChange` の試験は「固定表示が両方 null に戻る・再描画される」に。追加: `show-round`（有効な `data-pin` で `ui.pinned` が更新される・空の `data-pin` で null・`data-round` と食い違う・不正な値は無視・今の画面のキーだけが更新される）、`unbind` 後はクリックを無視、ヘッダーのコメントの更新（「取得済みデータを前提にする操作」の例から「自動スクロール」を除く）。ファイル冒頭の説明も更新 |
| `tests/presentation/viewer/handlers.integration.browser.test.ts`（185行） | `ui` の生成を新しい形に（`pinned: NO_PINNED_ROUNDS`）、`rerender` に `pinned: ui.pinned`。`describe('閲覧ページの追従と全コート一覧')` のうち `allCourts_*` の3件（`firstRender`・`lastCurrentRound`・手動スクロール後の追従）を削除し、追加: 現在ラウンド画面（`#/round`）の固定なしでの追従（運営が現在ラウンドを進めると、表示のラウンドが変わる。AC-015）／固定ありでは動かない・戻るで新しい現在ラウンドへ（AC-014）／固定が基準に追いついたあとは追従に戻る／自分の試合の初期表示の追従（AC-026）と固定（AC-025）／名前を選び直すと初期表示に戻る（AC-021）／他のタブへ移って戻ると初期表示（AC-016）。既存の名前選択・Realtime 追従（バナー）の試験は変更なし |
| `tests/presentation/all-screens-theme.browser.test.ts`（357行） | `viewerDeps` に `pinned` を追加（既定は `NO_PINNED_ROUNDS`）。`viewerAll_*` の2件を `route: 'round'` に変更（現在ラウンド・未開始）。追加: 別のラウンドを固定表示（戻るボタンあり）／最後のラウンド／自分の試合のラウンドカード（基準・別のラウンド〔休憩〕・欠席のラウンド）。いずれも既存の走査（「今ここ」の文字・属性が無い、白背景、旧ダークテーマの色が残っていない）に含まれる。「走査の自己確認」は変更なし |
| `tests/presentation/viewer/dom.browser.test.ts`（94行） | 変更なし（`'#/all'`・`'全コート'` は属性値のサンプル文字列として使うだけで、値を変えなくても通る） |

### 試験の変更理由（before → after の対応）
| ファイル | before（現在の試験） | 変更理由 |
|---|---|---|
| `next-match-finder.test.ts` | `find` の試験のみ | `scheduleOf` の追加（D-N04）。`find` との整合を不変条件で縛り、回帰を防ぐ |
| `viewer-home-query.test.ts` | `buildAll` 7件・`buildHome` 7件・`buildPicker`・欠席者 | `buildAll` の廃止、`buildRound`・`settlePins`・`roundCard` の追加（D-N02・D-N14） |
| `view-text.test.ts` | 旧キーの文言・`decideAutoScroll` 8ケース | 文言の改名・削除・追加、`decideAutoScroll` の廃止、`describeRoundEntry`・`formatRoundPosition` の追加 |
| `routing.test.ts` | `#/all`→all | 画面IDの改名と別名の維持（D-N06） |
| `render-app.browser.test.ts` | タブ名「全コート」・行列表・`data-view` 4件 | タブ名・画面の置き換え・`data-view` の廃止（D-N07）・`RenderDeps.pinned` の追加 |
| `render-home.browser.test.ts` | 「全コートを見る →」・次の試合カード | リンク文言の変更とラウンドカードの追加（UR-002・037） |
| `handlers.browser.test.ts` | スクロール・領域・移動ボタン・`ViewerUiState` の旧4フィールド | 自動スクロール系の廃止（D-N07）・`show-round`・固定表示の追加（D-N05・D-N08） |
| `handlers.integration.browser.test.ts` | `allCourts_*` 3件・旧 `ViewerUiState` | 追従・固定の統合試験への置き換え（AC-014・015・025・026） |
| `all-screens-theme.browser.test.ts` | `viewerAll_*` 2件・`viewerDeps` | 新しい画面・状態を「今ここ」・白テーマの走査に含める（AC-009・029） |

## 4. 変更しない試験（影響確認済み）
`tests/presentation/styles/contrast.test.ts`（配色変数・対象セレクタに変更なし。`viewer.css` の直書きの色は引き続き `rgb(17 24 39 / 55%)` だけ）、`render-picker.browser.test.ts`・`render-state.browser.test.ts`・`tests/application/viewer/` のほかの試験・`tests/infrastructure/viewer/`・admin 側すべて・`tests/support/`（`domain-builders.ts`・`browser-dom.ts`。新しい補助は不要）。

## 5. 動作確認試験書（testing/manual-test-plan.md）の更新方針（Step11 で試験書として作成）
- 更新: MT-001・MT-003（モックの画面名「viewer-all」→「viewer-round」）、MT-009（「全コート」タブ→「現在ラウンド」タブ。全ラウンドの表・自動スクロール・「現在ラウンドへ移動 ↑」の確認を、1ラウンド表示と ← →・「現在ラウンドに戻る」の確認に差し替え）、MT-022（行列表の確認→廃止。履歴として結果欄に追記）、procedures/MT-017.md の手順5（「閲覧ページ（全コート）」→「現在ラウンド」）。
- 追加（案）: MT-027 現在ラウンド画面の前後切替・戻る・運営の切替への追従（固定の有無で追従が変わる。本番での実機確認）、MT-028 自分の試合の前後切替・戻る・休憩・欠席のラウンドの表示、MT-029 幅360px・320px・白テーマ・タップ領域・端の無効表示・キーボード操作の実機確認。

## 6. 回帰の確認
- 変更した層の既存の単体試験・ブラウザ試験を全件実行する（リグレッションテスト。Step11 工程①）。`scripts/check-dist.mjs`（閲覧ページのバンドルに運営用コードが入らない検査）と `npm run lint`（import 規則）も通す。
- 運営ページ（admin）の試験は変更しない・全件パスのまま（AC-028）。
