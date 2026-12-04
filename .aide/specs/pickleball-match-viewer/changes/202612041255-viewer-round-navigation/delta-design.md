# 差分設計書: 閲覧ページのラウンド切替（現在ラウンド画面・自分の試合の前後切替）

> 変更WF 202612041255-viewer-round-navigation。対象: pickleball-match-viewer の閲覧ページ（`src/presentation/viewer/`・`src/application/viewer/`・`src/domain/query/`・`src/presentation/styles/`・`mockups/`・`tests/`）。
> 作成: `change-delta-designer-prompt.md`（mode: phase4）の手順を、サブエージェントを起動できないためフェーズスキル実行者が代行した。設計系共通スキル（user-requirements-definition・gui-design・object-design・ddd-modeling・program-structure-design。いずれも mode: delta）の差分設計結果は、`delta-user-requirements.md`・`delta-gui-design.md`・`delta-object-design.md`・`delta-ddd-modeling.md`・`delta-program-structure.md` に作成済みで、本書の分割ファイルはそれと整合させた。
> 構成: **分割構成**（本書＝索引＋設計方針＋インターフェース影響サマリ＋更新が必要な設計資料、分割ファイル5本）。実装コードは書かない。既存設計書（gui-design.md・object-design-*.md ほか）と `src/` は変更しない。

## 設計方針

### 目的と範囲
閲覧ページの「全コート」画面（全ラウンド×全コートの行列表）を、表示しているラウンド1つ分の全コートを見せる「現在ラウンド」画面に置き換える（REQ-C-001）。この画面と「自分の試合」の「次の試合」カードで、ラウンドを ← → のボタンで前後に移れるようにする（REQ-C-002・004）。基準のラウンド以外を見ているときだけ「戻る」を出し、運営が現在ラウンドを進めても、基準を見ている人には追従し、基準以外を見ている人の表示は動かさない（REQ-C-003・005）。DB・RPC・運営ページ・`RoundOverview`・`RoundOverviewBuilder`・同期サービス・V-PICK・V-STATE は変えない（REQ-C-006）。変更は src 15 ファイル（新規3・削除2・変更10。CSS 2本を含む）と、それに伴う試験・モック。

### 設計判断（AI判断。ユーザーの委任指示「最後まで進めてよい」により安全側で決めた）
| # | 判断 | 理由 |
|---|---|---|
| D-N01 | 「全ラウンド終了」の添え書きは見送る。最終ラウンドが現在ラウンドの間は、最終ラウンドを現在ラウンドとして表示する（→ は無効） | 現在ラウンドの値に「終了」状態が無く、DB 変更なしの方針と両立しない（AC-017。フェーズ1の判断を差分設計にも明記する） |
| D-N02 | 「基準ラウンド」と「固定表示」の2つだけで、追従するかどうかを決める。固定表示が無い間は常に基準を表示し、固定表示がある間は動かさない。固定表示が基準と同じになったら解除する | 場合分けが増えず、AC-014・015・025・026 を1つの規則で満たせる |
| D-N03 | ラウンド切替の判断（表示ラウンド・前後の移動先・戻り・固定の整理）は、クラスにせず、アプリケーション層の純粋関数 `resolveRoundNavigation`・`settlePinnedRound` に集める（`src/application/viewer/round-navigation.ts`）。2画面から同じ関数と同じ描画部品 `renderRoundNav` を使う | 「同じ操作体系」（確認結果4）を1か所で保つ。状態も差し替える振る舞いも持たないため関数で足りる（delta-ddd-modeling.md 変更1）。DOM なしで端・未開始・追従を網羅して試験できる |
| D-N04 | `NextMatchFinder` に `scheduleOf` を追加し、`find` は変えない。判定（出場・休憩・欠席）は既存の `participantRound` を使い、出場判定の1行だけ `find` と重ねて書く | 現在より前の自分のラウンドは `find` の戻り値に無い。メソッド追加なら既存の挙動・試験に影響しない（OCP）。`find` に手を入れて共通化すると、回帰のリスクの方が大きい |
| D-N05 | 固定表示は画面ごと（`home`・`round`）に持つ（`ViewerUiState.pinned`）。他のタブへ移ったとき・名前を選び直したときに解除する。端末の画面内だけの状態で、サーバーにも `localStorage` にも書かない | approach.md の方針。AC-016・021・023 |
| D-N06 | 画面ID は `round`（ルート `#/round`）。旧 `#/all` は同じ画面を開く別名として残す | 案内・QR に載せた旧リンクを壊さない |
| D-N07 | 自動スクロール・手動スクロール検知・領域スクロールの位置の記録・「現在ラウンドへ移動 ↑」・`root.dataset.view`・`.app[data-view='all']` を廃止する | 1ラウンドの縦並びでは、ページ本体が通常に縦スクロールすれば足りる。残すと使われないコードと試験が増える（YAGNI。ユーザー要望） |
| D-N08 | ← →・戻るは、同じ `data-action="show-round"` と `data-round`・`data-pin`（押したあとに固定として覚える値。空は解除）で表す。ハンドラは基準を知らずに値を保存するだけにする | 判断を `resolveRoundNavigation` に集め、ハンドラとボタンの両方に基準のルールを持たせない |
| D-N09 | 現在ラウンド画面は、イベント設定のコート数ぶんのコートを並べ、試合の無いコートは「—」を出す。ペアは折り返しを許す | AC-002（コート数分）。旧行列表の「—」と同じ扱い。ページ全体が通常のスクロールで、320px でも横にずれない（4.6） |
| D-N10 | 名前・OPEN の表示部品（`nameNode`・`nameList`・`pairNode`）は、新しい `render-round.ts` へ移して再利用する | 自分の名前の強調（`data-self`）・OPEN の表示を従来どおりに保つ（AC-005） |
| D-N11 | 端のボタンは `disabled` 属性を使わず、`aria-disabled="true"` で無効を示す（`data-action` は付けない。押下・Enter では何も起きない）。見た目は不透明度40%（既存の無効状態の規則 4.4 と同じ値）で薄くする。ボタンは `<button>` のままフォーカスを受けられるので、押した結果端に着いてもフォーカスが外れない（オーケストレータ判断の反映。fix モード） | `disabled` 属性だとフォーカスが外れ、キーボード・スクリーンリーダー利用者が続けて操作できない。`aria-disabled` なら位置も保たれ、支援技術には「無効」と伝わる。薄い見た目の境界コントラストは WCAG 2.x の無効部品の例外として扱う（懸念事項 #8・AC-029 の注記） |
| D-N12 | 白テーマとの整合: 色は既存の変数だけ（新しい変数・直書きなし）。使う組み合わせはすべて gui-design.md 4.2 の表に既にある（文字 4.5:1 以上、部品の境界 3:1 以上）。「今ここ」を使わない。タップ領域は 48px 以上、間隔8px以上。自分の名前は `data-self`＋`--highlight`＋太字＋下線。休憩・欠席は文字バッジ（D-080）。現在ラウンドの印は `▶`＋`aria-current`＋左の太い実線＋背景（色だけに頼らない） | 直前の変更（202612021415）で導入した規則をそのまま適用する（AC-009・029） |
| D-N13 | 切替はボタンだけ。スワイプは設けない | 確認結果3（change-requirements.md 前提条件）。スクロールや端末の戻る操作と取り違えやすい |
| D-N14 | 固定表示の「整理」（基準と同じになった・範囲外になった）の判断は `ViewerHomeQuery.settlePins` に置き、ハンドラは結果を保存するだけにする | 追従の正しさがこの整理に依存するため、基準の決め方（`buildHome`・`buildRound`）と同じ場所に置く |
| D-N15 | 変えないもの: DB・マイグレーション・RPC・運営ページ（A-LOGIN〜A-EVENTS・DLG）・`RoundOverview`・`RoundOverviewBuilder`・`ParticipantSelection`・`ViewerSyncService`・V-PICK・V-STATE・フッター・バナー・`EventSnapshot` | AC-027・028・030 |

### 設計上の確認事項（レビュー用の要約）
- 追従の網羅: 固定なし→基準へ追従、固定あり→不動、固定＝基準→解除、タブ切替・名前の選び直し・再読み込み→初期表示（delta-design-handlers.md の確認表）。
- 端: ラウンド1で ← が無効、最後で → が無効、ラウンド数1で両方無効（`resolveRoundNavigation`）。
- 名前が試合表に無い・未選択・試合表なしでは自分の試合の前後ボタンを出さない（`roundCard: null`）。現在ラウンド画面は、試合表なしのとき「試合表はまだ登録されていません」だけ。

## 修正対象の差分設計

詳細は分割ファイルを参照:

- [delta-design-navigation-logic.md](./delta-design-navigation-logic.md) — `NextMatchFinder.scheduleOf` の追加、`round-navigation.ts`（`resolveRoundNavigation`・`settlePinnedRound`）の新設、`ViewerHomeQuery`（`buildAll` の廃止・`buildRound`・`settlePins`・`buildHome` の拡張）
- [delta-design-round-screen.md](./delta-design-round-screen.md) — `routing.ts`（`#/round`・`#/all` の別名）、`view-text.ts`（文言・`describeRoundEntry`・`formatRoundPosition`・`decideAutoScroll` の廃止）、`render-app.ts`（タブ・`RenderDeps.pinned`・`data-view` の廃止）、`render-home.ts`（ラウンドカード）、`render-round.ts`・`render-round-nav.ts` の新設、`render-all.ts`・`render-all-table.ts` の削除
- [delta-design-handlers.md](./delta-design-handlers.md) — `ViewerUiState`（4フィールドの削除・`pinned` の追加）、`bindHandlers`（`show-round`・固定の整理・解除、スクロール系の廃止）、`main.ts`
- [delta-design-styles-mockups.md](./delta-design-styles-mockups.md) — `viewer.css`・`base.css`（行列表系の削除・ラウンド画面と切替部品の追加）、`mockups/`（`viewer-round.html` の追加ほか）
- [delta-design-tests.md](./delta-design-tests.md) — 削除・新規・書き換えの試験、動作確認試験書の更新方針

## GUI差分

画面の追加・削除・変更の before→after は、設計系共通スキルの出力 [delta-gui-design.md](./delta-gui-design.md)（画面一覧・レイアウト・UI要素・操作フロー・状態表示・遷移図・遷移フロー・イベント制御表・共通UIルール・要件対応表・申し送り）に記載した。描画関数・CSS・モックへの落とし込みは [delta-design-round-screen.md](./delta-design-round-screen.md)・[delta-design-styles-mockups.md](./delta-design-styles-mockups.md)。要旨:
- 画面: V-ALL（全コート一覧）を V-ROUND（現在ラウンド）に置き換え。V-HOME の「次の試合」カードをラウンドカードに置き換え。共用部品「ラウンド切替部品」（← 位置 →・戻る）を新設。V-PICK・V-STATE・運営ページは不変。
- 遷移: V-HOME ⇄ V-ROUND（タブ。旧 `#/all` は別名）。← →・戻るは同じ画面の中の操作。
- 共通UIルール: 色の変数は追加しない。無効状態・タップ領域・折り返し・アクセシビリティの追記。

## 新規追加の設計

- 新規ファイル（`src/`）: `src/application/viewer/round-navigation.ts`（[delta-design-navigation-logic.md](./delta-design-navigation-logic.md)）、`src/presentation/viewer/render-round.ts`・`render-round-nav.ts`（[delta-design-round-screen.md](./delta-design-round-screen.md)）
- 追加メソッド: `NextMatchFinder.scheduleOf`、`ViewerHomeQuery.buildRound`・`settlePins`（[delta-design-navigation-logic.md](./delta-design-navigation-logic.md)）
- 新規の試験: `round-navigation.test.ts`・`render-round.browser.test.ts`・`render-round-nav.browser.test.ts`（[delta-design-tests.md](./delta-design-tests.md)）
- 新規のモック: `mockups/viewer-round.html`（[delta-design-styles-mockups.md](./delta-design-styles-mockups.md)）

## 削除する機能・ファイル
- 全ラウンド×全コートの行列表（UR-034）: `render-all.ts`・`render-all-table.ts`・`.all-*` ほかの CSS・`AllView`・`ViewerHomeQuery.buildAll`・試験2本・`mockups/viewer-all.html`。
- 自動スクロール・手動スクロール検知・領域スクロール位置・「現在ラウンドへ移動 ↑」: `decideAutoScroll`・`AutoScrollState`・`scrollToCurrentRound`・`ViewerUiState` の4フィールド・`scroll-current` の処理・`root.dataset.view`・`.floating-button`。

## 設計系共通スキルの差分設計結果（広範囲変更）

| 領域 | 出力ファイル | 要旨 |
|---|---|---|
| ユーザー要件 | [delta-user-requirements.md](./delta-user-requirements.md) | UR-001・UR-002 の改訂、UR-005 の補足、UR-034 の廃止（Won't へ）、UR-037・UR-038 の追加、用語（表示ラウンド・基準ラウンド・固定表示）の追加 |
| GUI設計 | [delta-gui-design.md](./delta-gui-design.md) | V-ALL → V-ROUND（全面置換）、ラウンド切替部品（2.3.1）の新設、V-HOME のラウンドカード、遷移図・遷移フロー（F18〜F21）・イベント制御表、4.2・4.4・4.6・4.7 の追記、5章の対応表・6章の申し送り |
| オブジェクト設計 | [delta-object-design.md](./delta-object-design.md) | `scheduleOf`・`round-navigation.ts`・`ViewerHomeQuery` の定義と品質基準チェック、プレゼンテーション層の関数の廃止・追加（function-spec 18→20件） |
| ユビキタス言語・レイヤー | [delta-ddd-modeling.md](./delta-ddd-modeling.md) | layered-architecture.md の viewer-page の関数部分（アプリケーション層の関数）・責務の文言、用語6件・動詞4件の追加、V-ALL → V-ROUND の読み替え |
| プログラム構成 | [delta-program-structure.md](./delta-program-structure.md) | ファイルの削除・追加、ツリー・役割・件数の更新。import ルールは変更なし |

## インターフェース影響サマリ

シグネチャ・公開の形が変わるものを Grep（`src`・`tests`・`mockups`・`scripts`・`docs`・設計書）で検索し、スコープ内外を問わず全呼び出し元を挙げた。

| # | 変更 | 全呼び出し元・使用箇所 | 後方互換 | 対応 |
|---|---|---|---|---|
| 1 | `ViewerUiState`（handlers.ts）: `userScrolled`・`firstRender`・`lastCurrentRound`・`allScroll` を削除、`pinned` を追加 | `main.ts`（`ui` の初期値）、`handlers.ts`（`bindHandlers`）、`tests/presentation/viewer/handlers.browser.test.ts`（`newUi`・`setup`）、`handlers.integration.browser.test.ts`（`ui` のリテラル） | なし（型が変わる） | 同時に直す。試験の `ui.userScrolled` 等を読み書きする記述は削除・書き換え（delta-design-tests.md） |
| 2 | `RenderDeps`（render-app.ts）: `pinned` を追加（必須） | `main.ts`（`rerender`）、`render-app.browser.test.ts`（`depsOf`）、`all-screens-theme.browser.test.ts`（`viewerDeps`）、`handlers.browser.test.ts`（`drawTallAll`〔削除〕）、`handlers.integration.browser.test.ts`（`rerender`） | なし（必須項目） | 同時に直す |
| 3 | `ViewerRoute`: `'all'` → `'round'`、`parseHash('#/all')` の戻り | `render-app.ts`（型・`tabs`・`contentScreen`）、`handlers.ts`（`parseHash` を import）、`main.ts`、`routing.test.ts`、`render-app.browser.test.ts`、`handlers.browser.test.ts`（`#/all`）、`handlers.integration.browser.test.ts`（`#/all`）、`all-screens-theme.browser.test.ts`、`dom.browser.test.ts`（文字列のサンプルのみ） | `#/all` のリンクは別名で維持。型の値 `'all'` は不可 | 同時に直す。`dom.browser.test.ts` は変更不要 |
| 4 | `ViewerHomeQuery.buildAll`・`AllView` の削除 | `render-app.ts`、`render-all.ts`・`render-all-table.ts`（削除）、`viewer-home-query.test.ts`（7件）、`render-all.browser.test.ts`・`render-all-table.browser.test.ts`（削除）。運営ページは使わない（`RoundOverviewBuilder.build` を直接使用） | なし（削除） | `buildRound` に置き換え |
| 5 | `ViewerHomeQuery.buildHome` の第3引数（既定値あり）、`HomeSelection.Selected.roundCard`（追加） | `render-app.ts`、`render-home.ts`、`viewer-home-query.test.ts`、`render-home.browser.test.ts`（`buildHome` の呼び出し）、`handlers.ts`（`buildPicker` のみ） | あり（既定値・追加フィールド） | 既存の呼び出し・既存の期待値はそのまま通る見込み |
| 6 | `VIEWER_MESSAGES` のキー: `tabAll`・`viewAll`・`moveToCurrent`・`colRound`・`colRest`・`allRegionLabel` を削除・改名 | `render-app.ts`（`tabAll`）、`render-home.ts`（`viewAll`）、`render-all.ts`（`moveToCurrent`）・`render-all-table.ts`（`colRound`・`colRest`・`allRegionLabel`。ともに削除）、`view-text.test.ts` | なし | 同時に直す |
| 7 | `decideAutoScroll`・`AutoScrollState`・`scrollToCurrentRound` の削除 | `handlers.ts`、`view-text.test.ts`、`handlers.browser.test.ts` | なし | 試験の該当部を削除 |
| 8 | `renderAll`・`renderAllTable` の削除 | `render-app.ts`、試験2本 | なし | `renderRound` に置き換え |
| 9 | `root.dataset.view`・`.app[data-view='all']`・`markScreenKind` の廃止 | `render-app.ts`・`base.css`・`viewer.css`・`render-app.browser.test.ts`（4件）。管理ページ・他の CSS・試験に使用なし | なし | 同時に直す |
| 10 | `NextMatchFinder.scheduleOf` の追加 | 既存の呼び出し元なし | あり（追加のみ） | `find` の既存試験で回帰を確認 |
| 11 | `RoundOverviewBuilder.build`／`buildRound`・`RoundOverview`・`ParticipantRound`・`NextMatchResult` | 変更なし（運営ページの `render-progress.ts`・`render-edit.ts`・`render-events.ts`・`render-admin-app.ts` が使用） | あり | 不変を試験（admin の試験は変更なし）で確認 |
| 12 | CSS: `.all-*`・`.court-cell`・`.rest-cell`・`.court-col`・`.rest-col`・`.floating-button`・`.round-head`・`.corner` の削除、`.pair`・`.now-mark` の変更 | 使用は `render-all.ts`・`render-all-table.ts`（削除）のみ。`contrast.test.ts`・`all-screens-theme.browser.test.ts` は色の変数・走査のみで影響なし | なし | 同時に直す |
| 13 | `mockups/viewer-all.html` の削除・`viewer-round.html` の追加 | `mockups/index.html`・`viewer-home.html`（リンク）、`testing/manual-test-plan.md`（MT-001・MT-003）、`program-structure.md` 8章 | なし | モックと試験書を更新 |

- 運営ページ・DB・RPC・環境変数・ビルド設定・`scripts/`・`docs/operations-checklist.md` の使用は無い（Grep で確認済み。変更なし）。

## 更新が必要な設計資料

既存の設計書本体は本 Step では変更しない。Step12（設計書反映・doc-sync）で、次の内容を反映する。

| 設計書 | 更新内容 | 差分の出所 |
|---|---|---|
| user-requirements.md | UR-001・UR-002・UR-005 の改訂、UR-034 を Won't へ、UR-037・UR-038 を Must に追加、用語定義の追加、判定根拠の追加 | delta-user-requirements.md |
| gui-design.md | 概要の設計判断、1.1・2.1・2.2・2.3（V-ROUND に置換）・2.3.1（新設）、3.1・3.2・3.3、4.2・4.4・4.6・4.7、5章、6章、2.13/3.3 の A-EVENTS の1行 | delta-gui-design.md |
| function-spec-viewer-page.md | 関数一覧（18→20件）、`parseHash`・`renderApp`・`renderHome`・`bindHandlers`・`main` の仕様、廃止4関数の削除、新規6関数（`renderRound`・`renderRoundNav`・`describeRoundEntry`・`formatRoundPosition`・`resolveRoundNavigation`・`settlePinnedRound`）の仕様、概要のルート（`#/round`）、設計同期の表の `ViewerUiState`・V-ALL の記述に履歴注記 | delta-object-design.md・delta-design-round-screen.md・delta-design-handlers.md |
| object-design-viewer-page-application.md | `ViewerHomeQuery`（`buildAll`・`AllView` の削除、`buildRound`・`settlePins`・`RoundView`・`HomeRoundCard`、`buildHome` の拡張）、`round-navigation.ts` への参照 | delta-object-design.md |
| object-design-shared-logic-domain.md（`.aide/specs` 配下の本物。ルート直下の同名ファイルは別物で触らない） | `NextMatchFinder.scheduleOf` の追記（判定規則の表の後）、設計同期の表に1行 | delta-object-design.md |
| layered-architecture.md | 確定判定表 #1 の内訳・viewer-page の各レイヤーの責務の文言 | delta-ddd-modeling.md |
| ubiquitous-language.md | 用語・動詞の追加、V-ALL → V-ROUND の読み替え | delta-ddd-modeling.md |
| program-structure.md | 1章のツリー・2章・3.2・3.4・3.5・6章・8章・11.1 の更新、設計同期の節の追加 | delta-program-structure.md |
| program-design-index.md | クラス一覧の `ViewerHomeQuery` の役割文言（全コート表示用データ → ラウンド1つ分の表示用データ）、変更WF の反映の行の追記 | delta-object-design.md |
| usecases: UC-005（全面改訂。「現在ラウンドの組み合わせと前後のラウンドを確認したい」）・UC-006・UC-001・UC-004、UC-017・UC-018（閲覧側の反映先の文言）、UC-027（「全コート一覧と同形式」の文言）、usecase-list.md（UC-005 の題と UR 対応表）、usecase-analysis.md（UC-005 の行） | 基本フロー・代替フロー・関連画面・UR との対応を改訂 | delta-user-requirements.md・delta-gui-design.md |
| testing/manual-test-plan.md・procedures/MT-017.md | MT-001・003・009・022 の改訂、MT-027〜029 の追加（案） | delta-design-tests.md |
| doc-index.md（後処理の doc-index-maintenance） | 上記の説明文の更新（変更WF 202612041255 の記載）、changes フォルダの説明 | — |
| infra-interface-design.md（68行）・system-architecture.md（153・188行）・development-plan.md（40・61・69・105行）・function-spec-admin-page.md（renderEvents の説明）・object-design-admin-page-application.md・planning-proposal.md・handover-notes.md・session-notes.md | 「全コート一覧」「V-ALL」への言及のうち現行仕様に当たるものを「現在ラウンド」「V-ROUND」に改める。企画・経緯の履歴の記述は変更WFの履歴注記で足りる | grep 結果に基づく（反映時に全行読む） |
| 運営ページのコード（`render-events.ts` のコメント） | 「全コート一覧と同形式」のコメントの文言（コメントのみ。実装タスクで直す） | delta-gui-design.md 6.3 |

- `docs/operations-checklist.md`・README・scripts: 使用箇所なし（Grep）。

## 受入基準（AC-001〜AC-030）と設計の対応

| AC | 設計の箇所 |
|---|---|
| AC-001（タブ名） | delta-design-round-screen.md 変更対象2（`tabRound`）・3（`tabs`）、delta-gui-design.md 2・3 |
| AC-002（現在ラウンドの全コート・ラウンド番号・開始時刻） | delta-design-round-screen.md 新規追加1（`renderRound`）、delta-design-navigation-logic.md `buildRound`、delta-gui-design.md 2.3 UI要素 #1・#5 |
| AC-003（行列表の廃止） | 本書「削除する機能・ファイル」、delta-design-round-screen.md 削除 |
| AC-004（「現在ラウンドを見る →」） | delta-design-round-screen.md 変更対象2（`viewRound`）・4（`viewAllLink`）、delta-gui-design.md 4.2 #7 |
| AC-005（名前の強調・OPEN） | delta-design-round-screen.md 新規追加1（名前の表示部品の移設）、D-N10 |
| AC-006（試合表なし） | delta-design-round-screen.md 新規追加1（空状態）、delta-design-navigation-logic.md `buildRound` 手順2 |
| AC-007（→ ← で前後のラウンドの内容・番号・時刻が変わる） | delta-design-navigation-logic.md `resolveRoundNavigation`・`buildRound` 手順3、delta-design-handlers.md `show-round` |
| AC-008（端で無効） | delta-design-navigation-logic.md `resolveRoundNavigation` 手順5、delta-design-round-screen.md 新規追加2 |
| AC-009（現在ラウンドの印・「今ここ」不使用） | delta-design-round-screen.md 新規追加1（`isCurrent` のときだけ）、D-N12、delta-gui-design.md 2.3 UI要素 #1・7.1 |
| AC-010（書き込みなし・運営の現在ラウンドを変えない） | delta-design-handlers.md（`ui.pinned` は画面内の状態）、D-N05、delta-gui-design.md 2.3 操作フロー6 |
| AC-011（クリック・キーボード・名前・スワイプなし） | delta-design-round-screen.md 新規追加2（`<button>`・`aria-label`）、D-N13、delta-gui-design.md 2.3.1 |
| AC-012（未開始はラウンド1・「未開始」の表示） | delta-design-navigation-logic.md（基準＝`max(現在, 1)`）、delta-design-round-screen.md 新規追加1（バッジ） |
| AC-013（戻るボタン） | delta-design-navigation-logic.md `back`、delta-design-round-screen.md 新規追加2 |
| AC-014（運営が進めても動かない） | delta-design-handlers.md 追従と固定表示の確認表、D-N02 |
| AC-015（現在ラウンドを見ている人は追従） | 同上（`settlePins`）、D-N14 |
| AC-016（タブ切替・再読み込みで初期表示） | delta-design-handlers.md（`hashchange` で解除） |
| AC-017（最終ラウンドが現在ラウンド） | D-N01、delta-gui-design.md 2.3 状態表示 |
| AC-018（名前未選択・試合表に名前なしでは出さない） | delta-design-navigation-logic.md `buildHome` 手順2（`roundCard: null`）、delta-gui-design.md 4.2 |
| AC-019（自分のラウンドの前後・休憩・欠席の表示） | delta-design-navigation-logic.md `scheduleOf`・`buildHome`、delta-design-round-screen.md 変更対象2（`describeRoundEntry`）・4 |
| AC-020（端で無効） | AC-008 と同じ（`roundCard.navigation`） |
| AC-021（初期表示＝次の試合。なければ現在ラウンド。名前の選び直しで初期へ） | delta-design-navigation-logic.md `buildHome` 手順3、delta-design-handlers.md（`pick-name` の解除） |
| AC-022（既存カードは変えない） | delta-design-round-screen.md 変更対象4（`resultCards` の変更範囲） |
| AC-023（書き込みなし・選択名を変えない） | delta-design-handlers.md、D-N05 |
| AC-024（次の試合に戻る／現在ラウンドに戻る） | delta-design-round-screen.md 変更対象4（戻るの名前）、delta-design-navigation-logic.md `baseKind` |
| AC-025・026（運営が進めたとき） | delta-design-handlers.md 追従と固定表示の確認表、`settlePins` |
| AC-027（DB変更なし・追加の読み取りなし） | D-N15（`scheduleOf`・`buildRound` は取得済みのスナップショットだけを使う） |
| AC-028（運営ページ不変） | D-N15、インターフェース影響サマリ #11 |
| AC-029（コントラスト・タップ領域） | D-N12、delta-gui-design.md 7.1・7.2、delta-design-styles-mockups.md（変数のみ・48px以上）。無効状態の扱いは懸念事項 #8 |
| AC-030（既存機能は従来どおり） | D-N15、delta-design-tests.md 4・6（変更しない試験と回帰） |

## 未決・懸念事項
| # | 内容 | 扱い |
|---|---|---|
| 1 | 押した結果、端のラウンドに着いたボタンでフォーカスが外れる懸念 | **解消**: `disabled` 属性を使わず `aria-disabled="true"` にしたため、フォーカスは外れない（D-N11。実機では念のため MT-029 のキーボード操作で確認する） |
| 2 | ローカル Supabase が無く、統合試験（追従の AC-014・015・025・026）は保留中（PENDING-001） | 単体試験・実ブラウザ試験で `settlePins`・`resolveRoundNavigation`・描画・操作を確認し、追従は MT-027 の実機確認に載せる |
| 3 | 既存の `render-home.browser.test.ts` が変更なしで通る見込みは、コードを読んだ範囲の判断（題の並び・OPEN の件数・文字列の完全一致を確認）。実行は実装タスクで行う | 実装時に全件実行して確認 |
| 4 | `describeNextMatch` の戻りの `next`・カード `'next'` は、V-HOME の描画で使わなくなる | 戻り値の形は変えない（YAGNI。関数の試験を保つ）。不要になれば別の変更で整理 |
| 5 | 固定表示を画面ごとに持つが、タブ切替で両方を解除するため同時に2つは存在しない（単純化の余地） | approach.md の方針に従い維持。将来、画面ごとの固定を維持したくなったときに備える |
| 6 | 「全ラウンド終了」の添え書きは見送り（D-N01） | ユーザー確認済みの前提の変更（フェーズ1で記録済み） |
| 7 | ユーザーの承認（Step3）は、委任指示によりAIが代行して記録する | レポートに「AIが代行した判断」として記録 |
| 8 | AC-029 は「操作部品の境界 3:1 以上」を求めるが、端の無効ボタン（`aria-disabled="true"`）は不透明度40%（既存の無効状態の規則。運営ページの「次へ／前へ」も同じ値）で、境界は 3:1 を下回る。WCAG 2.x は無効な部品をコントラスト要件の対象外とする。**AC-029 の注記**: 無効のボタン（`aria-disabled="true"`）は WCAG の無効部品の例外として AC-029 の 3:1 の対象外とし、有効なボタンだけを対象にする（試験もそのとおりに検査する） | 設計は WCAG の例外に従い、無効であることは `aria-disabled="true"`・位置表示（「1 / 14」）で示す（色だけに頼らない）。有効なボタン・押せる部品はすべて 3:1／4.5:1 以上。ユーザーが「無効も 3:1 を満たす」ことを求める場合は、無効の見た目の規則（gui-design.md 4.4）を別の変更で見直す |
| 9 | 現在ラウンドが未開始のとき、ラウンド1以外を見ている間の戻るボタンの名前は「現在ラウンドに戻る」（AC-013）だが、未開始では「現在ラウンド」が存在せず（基準はラウンド1）、利用者が迷う可能性がある | AC-013 の文言どおりにする（要件の変更はしない）。実機で迷いが出る場合は、未開始のときだけ名前を「ラウンド1に戻る」にする案を別の変更で相談する（バナーは「未開始」と出ており、見出しにも「未開始（次のラウンド）」が出る） |
| 10 | 次の試合が無く現在ラウンドが基準（最後の出場ラウンドを今見ている・終了）のとき、「今の試合」カードとラウンドカード（題「現在ラウンド」）が同じラウンドを重ねて表示する | AC-021 のとおり（次の試合が無いとき現在ラウンドを表示する）。表示は許容する（オーケストレータ判断）。**実機確認で違和感があれば変更WFで対応する**（この場合だけ「今の試合」カードを省く案など） |

## 完了条件の自己チェック（DONE 報告前）

**ファイル存在チェック**
- [x] `delta-design.md`（本書）を作成した
- [x] 分割ファイル5本（navigation-logic・round-screen・handlers・styles-mockups・tests）を作成した
- [x] メインの「修正対象の差分設計」「新規追加の設計」は索引（リンクと一行サマリ）になっている

**セクション網羅性チェック**
- [x] 設計方針 / 新規追加 / 既存変更 / GUI差分（delta-gui-design.md・delta-design-round-screen.md）
- [x] 既存変更の各項目に before / after / 変更理由の3点セットがある（分割ファイル・delta-*.md）
- [x] インターフェース影響サマリ（全13項目）・更新が必要な設計資料

**品質チェック**
- [x] before → after 形式。各既存変更に変更理由あり
- [x] シグネチャ変更は Grep で全呼び出し元を検索し、影響サマリに記載（スコープ外のファイルも含む）
- [x] 既存設計書・`src/` を直接変更していない
