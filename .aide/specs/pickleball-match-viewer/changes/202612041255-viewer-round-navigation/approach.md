# 対応方針書

## 方針概要

- **対応方針**: 両方（追加で対応する部分と、既存の閲覧ページを変更して対応する部分がある）
  - 追加: ラウンド切替の判断（基準ラウンドと前後の移動先）を決める純粋関数、ラウンド1つ分の表示データを作る問い合わせ、自分の全ラウンドの予定を返す問い合わせ、← → と「戻る」の部品、現在ラウンド画面の描画。
  - 変更: 閲覧ページのタブ・画面の切り替え、「自分の試合」の次の試合カード、画面状態（`ViewerUiState`）、文言、スタイル。
  - 削除: 全ラウンド×全コートの行列表と、自動スクロール・領域スクロールの仕組み。
- **OCP検討結果**: 既存変更が必要（ただし、判断の中心は新しい純粋関数・新しいメソッドの追加で足り、既存のドメインのクラスや `RoundOverviewBuilder`・運営ページには手を入れない）

## 関連箇所

### 変更対象
| ファイル | クラス/メソッド | 変更内容 |
|---|---|---|
| src/presentation/viewer/render-app.ts | `renderApp`・`contentScreen`・`tabs`・`markScreenKind`・`RenderDeps` | タブ名と遷移先を「現在ラウンド」に変更。本文の描画を、現在ラウンド画面（新設）と自分の試合に振り分ける。表示ラウンドの状態を `RenderDeps` で受ける。領域スクロール用の `data-view` の設定は、他に使う画面が無ければ廃止する |
| src/presentation/viewer/render-home.ts | `renderHome`・`resultCards`・`viewAllLink` | 「次の試合」のカードを、← →・戻るボタン付きのカードに置き換える。他のカード（今の試合・今は休憩・今は欠席・終了・この後の予定・名前の変更）は変えない。「全コートを見る →」を「現在ラウンドを見る →」に変更 |
| src/presentation/viewer/handlers.ts | `bindHandlers`・`ViewerUiState` | 自動スクロール・手動スクロール判定・領域スクロール位置の記録と復元・「現在ラウンドへ移動」の処理を削除。← →・戻るの操作と、表示ラウンドの状態（固定表示の有無）の更新を追加。他のタブへ移ったとき・名前を選んだときに表示ラウンドを初期に戻す |
| src/presentation/viewer/main.ts | `main` | `ViewerUiState` の初期値、`renderApp` に渡す状態の変更 |
| src/presentation/viewer/routing.ts | `ViewerRoute`・`parseHash` | 画面IDを現在ラウンド画面に合わせて改める（`#/round`）。従来のリンク `#/all` は同じ画面を開く別名として残す |
| src/presentation/viewer/view-text.ts | `VIEWER_MESSAGES`・`describeNextMatch`・`decideAutoScroll` | 文言の変更と追加（前のラウンド・次のラウンド・現在ラウンドに戻る・次の試合に戻る・未開始の表示ほか）。行列表専用の文言（`allRegionLabel`・`colRound`・`colRest`・`moveToCurrent`）と `decideAutoScroll`・`AutoScrollState` を削除。移動先ラウンドの表示用文字列を作る関数を追加 |
| src/application/viewer/viewer-home-query.ts | `ViewerHomeQuery.buildAll`・`AllView`・`buildHome`・`HomeSelection` | `buildAll`・`AllView`（全ラウンドを返す）を廃止し、ラウンド1つ分の表示データを返す `buildRound` に置き換える。`buildHome` の選択済みの結果に、自分の全ラウンドの予定と戻る先を足す（追加のみ） |
| src/presentation/styles/viewer.css | `.all-*` ほか行列表系のスタイル | 行列表のスタイル（`.all-view`・`.all-region`・`.all-table`・`.court-cell`・`.rest-cell`・`.now-mark`・`.floating-button` 等）を削除し、現在ラウンド画面・← →・戻るボタンのスタイルを追加 |
| src/presentation/styles/base.css | `.app[data-view='all']` | 領域内スクロールのための高さ制約を削除する（ページを通常の縦スクロールに戻す） |
| mockups/viewer-all.html・viewer-home.html・style.css・index.html・viewer-state.html | — | 現在ラウンド画面・← →・戻るボタンの見た目に更新（使い捨てのモック） |
| tests/presentation/viewer/（render-app・render-home・handlers・handlers.integration・view-text・routing の各試験） | — | 文言・タブ・状態の変更に追従。自動スクロール・領域スクロール・行列表の試験は削除。← →・戻る・追従の試験を追加 |
| tests/application/viewer/viewer-home-query.test.ts | — | `buildAll` の試験を `buildRound` の試験に置き換え。`buildHome` の追加項目の試験を追加 |
| tests/presentation/all-screens-theme.browser.test.ts | — | 新しい画面（現在ラウンド）が「今ここ」走査・白テーマの横断試験に含まれることを確認し、必要なら追従 |

### 新規追加
| ファイル | クラス/メソッド | 追加内容 |
|---|---|---|
| src/application/viewer/round-navigation.ts | 関数 `resolveRoundNavigation` ほか | 基準ラウンド・固定表示のラウンド・ラウンド数から、実際に表示するラウンド・前後の移動先（端なら無し）・基準かどうかを返す純粋関数。現在ラウンド画面と「自分の試合」の両方が使う（「同じ操作体系」を1か所で保証する） |
| src/domain/query/next-match-finder.ts（既存ファイルへのメソッド追加） | `NextMatchFinder.scheduleOf(snapshot, name)` | 選んだ名前の、全ラウンド（ラウンド1〜最終）分の `ParticipantRound`（試合・休憩・欠席）をラウンド順に返す。名前が試合表に無いときは空。既存の `find` は変えない |
| src/presentation/viewer/render-round.ts | `renderRound` | 現在ラウンド画面の描画（ラウンド番号・開始時刻・現在ラウンドの印・各コートの「ペア1 対 ペア2」・休憩者・自分の名前の強調・OPEN の表示）。旧 `render-all.ts` を置き換える |
| src/presentation/viewer/render-round-nav.ts | `renderRoundNav` | ← → ボタン・現在の表示位置・戻るボタンの部品。現在ラウンド画面と「自分の試合」で共用する |
| tests/application/viewer/round-navigation.test.ts | — | 基準・固定表示・端の扱いの純粋関数の試験 |
| tests/presentation/viewer/render-round.browser.test.ts・render-round-nav.browser.test.ts | — | 描画と操作部品の実ブラウザ試験 |
| tests/domain/query/next-match-finder.test.ts（既存への追記） | — | `scheduleOf` の試験 |

## 変更方針の詳細

### 1. 現在ラウンド画面（REQ-C-001・REQ-C-002・REQ-C-003）
- **方針**: 行列表（`renderAllTable`）をやめ、ラウンド1つ分を縦に並べる画面（`renderRound`）に置き換える。表示データは、既存の `RoundOverviewBuilder.buildRound`（運営ページでも使っており、変えない）を、`ViewerHomeQuery.buildRound` から呼んで得る。現在ラウンドが未開始のときは、基準をラウンド1にして「未開始」と分かる表示（バナーの「未開始」に加え、画面内にも「次のラウンド」であることを示す）を添える（AC-012）。ラウンド数が0（試合表未登録）のときは「試合表はまだ登録されていません」を出す。タブ名は「現在ラウンド」。画面の識別子は `#/round`（従来の `#/all` は別名として同じ画面を開く）。
- **理由**: ラウンド1つ分の表示データはすでにドメインにあり、新しい判断を足さずに済む。行列表の部品（領域・固定列）は横スクロールを前提にしており、1ラウンドの縦並びとは別物のため、部品ごと廃止する（YAGNI）。名前・OPEN の表示部品（`nameNode`・`nameList`・`pairNode`）は新しい描画ファイルへ移して再利用し、選んだ名前の強調（`data-self`）を維持する。

### 2. ラウンドの前後切替と「戻る」（REQ-C-002・REQ-C-003・REQ-C-005）
- **方針**: 「何を基準に表示するか」と「固定して見ているラウンドが有るか」の2つを区別する。基準は、現在ラウンド画面では現在ラウンド（未開始なら1）、「自分の試合」では「次の試合」（無ければ現在ラウンド）。利用者が ← → で基準以外のラウンドへ移ると、そのラウンドを「固定表示」として覚える（`ViewerUiState` に、画面ごとの固定表示のラウンドを持つ）。固定表示が無い間は常に基準を表示するため、運営が現在ラウンドを進めると自動で追従する（AC-015・AC-026）。固定表示があるときは動かさず、「現在ラウンドに戻る」「次の試合に戻る」を出す（AC-014・AC-025）。固定表示のラウンドが基準と同じになったら固定を解除する。移動先の計算（端では無効）は新しい純粋関数 `resolveRoundNavigation` に集め、ボタンには移動先のラウンド番号を持たせる。範囲外（ラウンド数が減った場合）は端に丸める。
- **理由**: 固定表示の有無だけで「追従する／しない」が決まり、場合分けが増えない。純粋関数にすると DOM なしで端・未開始・追従を網羅して試験できる。2つの画面で同じ関数と同じ部品（`renderRoundNav`）を使うので、「同じ操作体系」（ユーザー確認4）が1か所で保てる。
- **初期へ戻す操作**: 他のタブへ切り替えたとき（`hashchange`）、名前を選び直したときは、固定表示を解除する（AC-016・AC-021）。再読み込みは状態が消えるため初期表示になる。

### 3. 「自分の試合」の前後切替（REQ-C-004・REQ-C-005）
- **方針**: 「次の試合」カードを、表示ラウンドの内容を出すカードに置き換える。初期（固定表示なし）は従来どおり次の試合を表示する。移動先のラウンドの内容は、ドメインに追加する `NextMatchFinder.scheduleOf` が返す `ParticipantRound`（試合なら コート・パートナー・相手、休憩・欠席ならその種別）を、既存の `describeNextMatch` と同じ文字列整形で表示する。`ViewerHomeQuery.buildHome` の選択済みの結果に、全ラウンドの予定と基準のラウンドを足す（追加のみ。既存のフィールドは変えない）。基準が「次の試合」のときの戻るボタンの名前は「次の試合に戻る」、次の試合が無く現在ラウンドが基準のときは「現在ラウンドに戻る」とする（AC-024）。選んだ名前が試合表に無いとき（`NotInTable`）は、移動先が無いためカードも ← → も出さない。今の試合・今は休憩・今は欠席・「この後の予定」は変えない。
- **理由**: 現在より前の自分のラウンドは `find` の戻り値に含まれず、判断の追加が要る。既存の `find` を変えずにメソッドを追加すれば、既存の挙動と試験に影響しない（OCP）。表示ラウンドの組み立ても、ラウンドごとに `ParticipantRound` が決まるため単純になる。

### 4. 削除する仕組み
- **方針**: 行列表（`render-all-table.ts` を削除）、自動スクロール（`applyAutoScroll`・`decideAutoScroll`・`scrollToCurrentRound`）、手動スクロール検知（`wheel`・`touchmove`・`keydown`）、領域のスクロール位置の記録（`allScroll`）、「現在ラウンドへ移動 ↑」ボタンを削除する。`ViewerUiState` から `userScrolled`・`firstRender`・`lastCurrentRound`・`allScroll` を外す。関連する試験も削除する。
- **理由**: 1ラウンドの縦並びではページ自体が通常に縦スクロールすれば足り、領域内スクロールが不要になる。残すと、使われないコードと試験が増えて保守を重くする（ユーザー要望「全コートの試合表は見れなくていい」）。

### 5. 変えないもの
- DB・マイグレーション・RPC・運営ページ・`RoundOverview`・`RoundOverviewBuilder`・同期サービス・`ParticipantSelection`・V-PICK・V-STATE・フッター・バナー（現在ラウンドの印）は変えない（AC-027・AC-028・AC-030）。
- 追加する文言・属性に「今ここ」を含めない。ボタンは文字ラベルと `aria-label`、タップ領域は既存の共通UIルール（48px以上）に合わせる。無効状態は `disabled` で示す。

### 6. 試験の方針
- 純粋関数（`resolveRoundNavigation`・`scheduleOf`・`buildRound`・`buildHome` の追加項目）は単体試験（Node）。描画・操作は実ブラウザ試験（モック・ダミーを使わない既存方針）。運営が現在ラウンドを進めたときの追従は、既存の統合試験の仕組み（実Supabase）で確認する。
- 既存の横断試験（「今ここ」走査・白テーマ・コントラスト）を、新しい画面に適用して通す。

### 注記の記載

対応方針で示す変更箇所は、１次検討結果である。その後の影響範囲調査等により、
その範囲が変更することは当然許容される

## リファクタリング検討結果
- **検討結果**: 不要
- **理由**: 今回の変更は、既存の拡張点（`ViewerHomeQuery` へのメソッド追加、`NextMatchFinder` へのメソッド追加、`RoundOverviewBuilder.buildRound` の再利用）と、新しい純粋関数・描画部品の追加で対応できる。行列表と領域スクロールは廃止対象で、置き換えは削除と新規追加であり、既存コードを整理し直す必要は無い。同じ種類の変更（別の見せ方の追加）が続いても、新しい `build*` メソッドと描画関数の追加で対応できる。

## 実装時の注記（Step10・自己実行）

- 5章の「無効状態は `disabled` で示す」は、差分設計（delta-design-round-screen.md の `renderRoundNav`、delta-design-styles-mockups.md の `.round-nav-button[aria-disabled='true']`）の「`disabled` 属性を使わず `aria-disabled="true"` で無効を示す（フォーカスが外れないため。D-N11）」を正とする。実装は差分設計に従っている。方針書の本文は変更しない。
