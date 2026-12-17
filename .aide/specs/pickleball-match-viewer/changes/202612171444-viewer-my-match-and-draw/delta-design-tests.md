# 差分設計: 試験（既存試験の更新と新規試験）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割
> 対象: tests/ 配下（delta-task-list.md の試験タスク）。受入基準（change-requirements.md の AC）を試験の根拠にする（プロダクト仕様書は無い。PENDING-056）。試験は純粋関数（vitest）とブラウザ試験（`*.browser.test.ts`）。幅 360px・320px の確認は、既存のレイアウト試験の方式（`tests/presentation/all-screens-theme.browser.test.ts` の幅ごとの検査）に従う。

## 方針

- 実装を変えるファイルごとに、対応する試験ファイルを別の試験タスクとして更新・追加する（試験タスクは対応する実装タスクに依存する）。同じ試験ファイルを複数のタスクが触らない。
- 変更しない実装の試験（`round-navigation.test.ts`・`routing.test.ts`・`render-round.browser.test.ts` の表の検査・`next-match-finder.test.ts`）は、回帰として変更しない（全試験の実行は動作確認 Step で行う）。ただし文言・構造が変わって失敗するものは、下記の該当タスクで直す。検索で確認した結果、`render-round-nav.browser.test.ts`（部品の引数で戻る文言を渡しており旧キーの参照なし）・`render-round.browser.test.ts`（`buildRound` と固定表示の試験で、ドロー表の内容は不変）は、変更の対象外（回帰として実行する）。

## 試験ごとの before → after

| # | 試験ファイル | before（現行が検査していること） | after（今回の変更後に検査すること） | 実装の依存 |
|---|---|---|---|---|
| T1 | tests/application/viewer/viewer-home-query.test.ts（更新） | `buildHome` の基準（次の試合優先・`baseKind`・`navigation`・固定表示 `pinnedRound`）、`settlePins` の home | 基準ラウンドの新定義（未開始＝最初の出場、開始後＝現在ラウンド。出場・休憩・欠席・出場なし・名前なし）、`HomeRoundCard` が `{ entry }` だけ、`buildHome` が 2 引数、`settlePins` が home を常に null、round の整理は現行どおり | viewer-home-query.ts |
| T2 | tests/presentation/viewer/view-text.test.ts（更新） | `VIEWER_MESSAGES` の旧キーの値（題・「名前を変更」ほか）、`describeNextMatch`・`describeRoundEntry` | 旧キーの検査を除き、新キー（`viewSwitchLabel`・`viewHome`・`viewDraw`・`viewingSuffix`・`pairLabel`・`opponentsLabel`）の値（全角コロン・半角スペース 1 つ）。`describeNextMatch`・`describeRoundEntry` の検査は変えない | view-text.ts |
| T3 | tests/presentation/viewer/practice-view-text.test.ts（更新） | 練習の文言・`formatCourtLabel` ほか | `formatSelfCourtLabel(3)==='3コート'`、新文言の値、`formatCourtLabel` は変更なし | practice-view-text.ts |
| T4 | tests/presentation/viewer/render-view-switch.browser.test.ts（新規） | — | 項目数・順序・リンク先（`#/`・`#/round`）・ラベル・`aria-current` が現在の画面の項目だけ・ラベルが `textContent`（AC-001〜AC-003 の DOM） | render-view-switch.ts・viewer.css |
| T5 | tests/presentation/viewer/render-home.browser.test.ts（更新） | 題つき複数カード・切替部品・戻る・「名前を変更」・「現在ラウンドを見る」 | AC-010〜AC-019・AC-021・AC-030〜AC-032・AC-034・AC-040・AC-042・AC-043・AC-065（上記 delta-design-home-screen.md の試験観点） | render-home.ts・viewer.css |
| T6 | tests/presentation/viewer/render-app.browser.test.ts（更新） | 切替なしの本文構成、`renderApp_withHomePin_showsRoundCardOfPinnedRound`（自分の試合に固定表示 `home: 2` を渡して別ラウンドのカードを出す試験）| 切替が交流戦（試合表あり・なしの両方）だけに出て、ヘッダー・バナーの下・本文の上にある。練習・チームエラー・未公開・読み込み中・取得失敗には出ない（AC-001）。ハッシュに応じた選択状態（`#/round`・`#/all`→ドロー表、空・`#/`・未知→自分の試合。AC-002）。名前選択シートを閉じたあと選択名のボタンへフォーカスが戻る（AC-041） | render-app.ts |
| T7 | tests/presentation/viewer/handlers.browser.test.ts（更新） | `show-round` の通し（自分の試合・ドロー表）、`pinned: { home, round }` を使う試験 | 自分の試合の画面での `show-round` の試験を、ドロー表の画面での `show-round` に改める。ハッシュ変更でドロー表の固定表示が解除される（AC-004）。名前選択・シートの開閉は現行どおり。スナップショットが無いとき固定表示を保つ試験（`pinned: { home: 3, round: 4 }`）は、`settlePins` を呼ばないため現行のまま通ることを確認する | render-app.ts（handlers.ts は変更なし） |
| T8 | tests/presentation/viewer/handlers.integration.browser.test.ts（更新） | 選択名の表示を `.selected-name` で取り出して `山田 さん` を含むと検査（4 箇所）、自分の試合の前後切替・戻るを含む通しの操作 | 選択名のボタン `.selected-name-button` の文言が「{名前} さんの試合を表示中」であることを検査する。前後切替・戻るはドロー表で行う通しの操作に改める。2 画面の切替の押下（`location.hash` が `#/round`・`#/`）。運営の現在ラウンドの変更に自分の試合が追従する（AC-020）。別のラウンドを見ている間はドロー表が追従しない（AC-053） | render-app.ts・viewer.css |
| T11 | tests/presentation/viewer/render-practice-today.browser.test.ts（更新） | 自分のカードが「コート{n}　パートナー: …」「相手: …」の 2 行 | 縦 3 行（「{n}コート」「ペア：…」「相手：…・…」）、別ブロック、休み・不参加・休憩の文言は現行どおり、コート一覧の表は変更なし（AC-033・AC-064） | render-practice-today.ts |
| T12 | tests/presentation/viewer/render-practice-no-result.browser.test.ts（更新） | `renderPracticeMain` の本文（結果・通算成績を描かない）の検査。選択名ボタンの文言は検査していない（検索で確認） | 名前選択済みのとき選択名のボタンの文言が「{名前} さんの試合を表示中」で `id="open-picker"`・`data-action="open-picker"`、未選択のとき「名前を選ぶ」（AC-040・AC-042）。結果・通算成績を描かない検査は変更なし | render-practice.ts |
| T13 | tests/presentation/all-screens-theme.browser.test.ts（更新） | 閲覧ページ全画面の配色・幅 360px/320px の検査 | 新しい要素（切替・選択名ボタン・縦並びの行）を検査対象に含める。幅 360px・320px で切替が 1 行・ページが横にずれない・長い名前・OPEN を含む（AC-005・AC-043・AC-060） | viewer.css・render-app.ts |
| T14 | tests/presentation/styles/contrast.test.ts（更新） | 閲覧ページの色の組のコントラスト比 | 切替の選択中（`--bg` on `--accent`）・非選択（`--text` on `--bg`・枠 `--ctl`）・選択名ボタンの組を 4.5:1 以上の検査対象に加える（AC-044・AC-061） | viewer.css |

## 試験タスクの依存（delta-task-list.md に反映）

各試験は、対応する実装タスクが完了してから書く（実装の API・文言・クラス名が確定してから）。CSS に依存するブラウザ試験（T4・T5・T13・T14）は viewer.css のタスクにも依存する。

## 試験に書かないもの

PIN・鍵の値を試験データ・記録に書かない。実機（iOS Safari・Android Chrome）の確認は、ユーザー実施の動作確認とし、自動試験の対象に含めない。
