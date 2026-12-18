# 関数仕様書: viewer-page

> 本書は設計WFフェーズ8の関数部分の内側処理（object-designer-prompt.md, mode: phase8_function_spec, 対象成果物: viewer-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。

## 概要

- 対象プログラム成果物: viewer-page（program-artifact-list.md #1）
- 設計モデル: 関数部分（layered-architecture.md 確定判定: 混合構成の関数部分＝プレゼンテーション層。クラス化部分は object-design-viewer-page-application.md / object-design-viewer-page-infrastructure.md）
- 上流成果物（設計入力）: gui-design.md（V-HOME・V-ROUND〔旧 V-ALL。変更WF 202612041255〕・V-PICK・V-STATE、共通レイアウト、イベント制御表3.3、共通UIルール4章）、usecases（UC-001〜009）
- 採用プラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。エントリは `index.html`（`<div id="app">` と `main.ts` の読み込み）。ハッシュルーティング（`#/`・`#/round`。`#/all` は `#/round` の別名）、`base=/pickle_league_manager/`。配置先（確定はphase10）: `src/presentation/viewer/`。
- 変更WF 202612071524-team-mode-redesign の反映: URL の `?team=<チームID>` でチームを決め、運営が選んだモード（交流戦／練習）に従って本文を切り替える。タブを廃止し、共通ヘッダー（パドルのアイコン・チーム表示名）を全画面に置いた。練習の表示は「今日の試合／通算成績」の2ビュー（ハッシュ `#/today`・`#/total`）。詳細は末尾の「チーム対応と練習の表示（変更WF 202612071524）」の章。
- 変更WF 202612081900-practice-simplify-header の反映（AC-063）: 公開ページの練習から、結果の列・「結果」の行・「今日の試合／通算成績」の切替と通算成績の表示を外した。`parseHash` は練習で常に `today`、`renderPracticeMain` は `route` を取らない。通算成績の関数（`viewToggle`・`renderTotal`・`renderStandingsTable`）は一時停止として残す。末尾の「公開ページの練習（結果と通算成績を出さない。変更WF 202612081900）」の章を参照。交流戦の表示・取得するデータ・サーバーは変更しない。
- 設計時の考慮事項（仕様拡張の可能性）: 画面追加（例: 過去イベント閲覧）は、ルート定義と描画関数の追加で足りる。表示文言は `messages` モジュールに集約し、文言変更が描画関数に波及しない。
- 方針:
  - **判断・変換と描画の分離**: 「どう表示するか」を決める純粋関数（`parseHash`・`describeFailure`・`footerTexts`・`slotText`・`describeRoundEntry`・`formatRoundPosition`。アプリケーション層の `resolveRoundNavigation`・`settlePinnedRound` も同じ純粋関数）と、DOMを操作する描画・ハンドラ関数を分ける。純粋関数はDOMなしで単体試験できる。
  - **XSS対策（UC-033・AI判断）**: すべての動的な文字列は `textContent` または `createElement` 経由で設定し、`innerHTML` は使わない（名前・チーム名は参加者以外が入力した値のため）。
  - **アクセシビリティ・UI規則**: gui-design.md 4章に従う（タップ領域48px以上・`role="status"`・フォーカス表示・`prefers-reduced-motion`）。見た目はCSS（スタイル定義）で表し、関数では扱わない。
  - 実行時にドメイン判断を行わない。アプリケーション層の `ViewerHomeQuery` の結果を表示する。

## 関数一覧

| # | 関数名 | 区分 | 役割（1文） |
|---|---|---|---|
| 1 | `main` | 起動 | コンポジションルート。旧キーを削除し、URLの `?team=` からチームを決め、同期を開始して画面を描画する（変更WF 202612071524） |
| 2 | `parseHash` | 純粋 | URLのハッシュと表示モードの種類から画面ID（交流戦 `home`/`round`、練習 `today`/`total`）を決める |
| 3 | `describeFailure` | 純粋 | V-STATEの失敗原因（交流戦モードの3種＋チーム削除）から見出し・説明・再読み込みボタンの要否を決める |
| 4 | `footerTexts` | 純粋 | フッターの「試合表更新」「確認」「自動更新(30秒)」の文字列を作る |
| 5 | `slotText` | 純粋 | `Slot` を表示名（名前またはOPEN）にする |
| 6 | `describeNextMatch` | 純粋 | `NextMatchResult` を画面に出すカード種別と文字列群にする（休憩・欠席・終了・未登録の判定と「この後の予定」〔基準ラウンドより後。変更WF 202612181031〕の組み立てに使う。ラウンドカードの題・「今の試合」「次の試合」は持たない。変更WF 202612171444） |
| 7 | `describeRoundEntry` | 純粋 | 自分のラウンド1つ分（試合・休憩・欠席）を、ラウンドカードの文字列群とバッジ種別にする（旧 `decideAutoScroll` を廃止。変更WF 202612041255） |
| 8 | `h` | DOM補助 | 要素を `textContent`・属性で安全に作る（`innerHTML` を使わない） |
| 9 | `renderApp` | 描画 | `SyncModel` の表示状態（チームエラー・未公開・交流戦・練習）から画面全体（共通ヘッダー・本文・フッター）を描き直す。タブは廃止 |
| 10 | `renderHome` | 描画 | V-HOME（選択名の1ボタン・表示ラウンド1枚のカード〔縦3行〕とその末尾の切替部品・戻るボタン・この後の予定・警告）を描く（変更WF 202612171444・202612181031） |
| 11 | `renderRound` | 描画 | V-ROUND（表示ラウンド1つ分の全コートの表・休憩者・ラウンド切替部品）を描く（旧 `renderAll`。変更WF 202612041255。コート一覧を表にした。変更WF 202612041629） |
| 12 | `renderPickerSheet` | 描画 | V-PICK（ボトムシート。名簿の全員を1つの一覧で表示する名前ボタン。チーム見出しなし。練習では練習の名簿の全員。`renderPracticePicker`） |
| 13 | `renderStateScreen` | 描画 | V-STATE（取得エラー・空状態）を描く |
| 14 | `renderStaleBanner` | 描画 | 取得済みで更新失敗のときの警告バナーを描く |
| 15 | `renderConfigError` | 描画 | 設定不備（接続情報の欠落）の全画面メッセージを描く |
| 16 | `bindHandlers` | イベント | 各操作（名前を選ぶ・選択名のボタン・再読み込み・ラウンド切替〔ドロー表〕・画面の切替による固定表示の解除・Escape）のハンドラを登録する |
| 17 | `renderRoundNav` | 描画 | ラウンド切替部品（← 位置 →・戻る）を描く。V-ROUND（ドロー表）と V-HOME（自分の試合のカードの末尾）が使う（変更WF 202612171444 で V-HOME からは外し、変更WF 202612181031 で V-HOME に戻した。旧 `scrollToCurrentRound` を廃止。変更WF 202612041255） |
| 18 | `formatRoundPosition` | 純粋 | 現在位置の文字列（`3 / 14`）を作る（旧 `renderAllTable` を廃止。変更WF 202612041255） |
| 19 | `resolveRoundNavigation` | 純粋（アプリケーション層） | 基準・固定表示・ラウンド数から、表示ラウンドと ← → ・戻るの移動先を決める（`round-navigation.ts`。変更WF 202612041255） |
| 20 | `settlePinnedRound` | 純粋（アプリケーション層） | 固定表示を、基準と同じ・範囲外なら解除して持ち越してよい値にする（`round-navigation.ts`。変更WF 202612041255） |
| 21 | `renderViewSwitch` | 描画 | 交流戦の2画面（自分の試合・ドロー表）の切替 `<nav>` を、現在の画面に `aria-current="page"` を付けたリンクの並びとして作る（`render-view-switch.ts`。変更WF 202612171444） |

> 変更WF 202612041255: 関数一覧は 18件 → 20件（廃止4: `decideAutoScroll`・`renderAll`・`scrollToCurrentRound`・`renderAllTable`、追加6: `describeRoundEntry`・`renderRound`・`renderRoundNav`・`formatRoundPosition`・`resolveRoundNavigation`・`settlePinnedRound`）。プレゼンテーション層は18件、アプリケーション層の関数が2件。

> 変更WF 202612071524-team-mode-redesign: 関数一覧に、チーム・モード・パドル・練習の表示の関数を追加した（末尾の「チーム対応と練習の表示（変更WF 202612071524）」の章の 1. を参照。追加: `renderCommonHeader`・`renderPaddleIcon`・`bindPaddle`・`PaddleTapCounter.tap`・`renderTeamError`・`renderUnpublished`・`renderTeamErrorScreen`・`renderPracticeMain`・`renderPracticePicker`・`renderPracticeToday`・`renderStandingsTable`・`formatRoundTitle`・`formatCourtLabel`・`formatPointDiff`・`formatScore`）。旧「練習タブ」（`render-practice-list.ts`・`render-practice-detail.ts`・練習日の一覧・日別・手動更新）は廃止した。本書の 1〜20 のうち `main`・`parseHash`・`describeFailure`・`renderApp`・`bindHandlers` は、各項の「変更WF 202612071524」の注記が正である。

> 変更WF 202612171444: 関数一覧に `renderViewSwitch`（21）を追加した。`renderHome` は選択名の1ボタン・基準ラウンド1枚のカード（縦3行）に変わり、`renderRoundNav` を呼ばなくなった。`renderApp` は交流戦の本文の上に切替を差し込む。

> 変更WF 202612181031: 関数の追加・廃止はない（関数一覧は21件のまま）。`renderHome` は、カードの末尾に `renderRoundNav(roundCard.navigation, backLabel)` を呼ぶ（`backLabel` は `roundCard.baseKind === 'FirstMatch' ? M.homeBackToFirst : M.homeBackToCurrent`。`data-round` は表示ラウンド）。`renderApp` の `bodyOf` は `query.buildHome(snapshot, selected, deps.pinned.home)` を呼ぶ。`VIEWER_MESSAGES` に `homeBackToCurrent`（「現在のラウンドに戻る」）・`homeBackToFirst`（「最初の試合に戻る」）を追加した。`describeNextMatch` のコードは変えず、入力の `upcoming` が基準ラウンドより後になる。`handlers.ts`・`routing.ts` は変更なし。

## 各関数の仕様

型の前提: `SyncModel`・`HomeView`・`RoundView`・`PickerView`・`RoundNavigation`・`PinnedRounds` は object-design-viewer-page-application.md、`Slot`・`NextMatchResult`・`RoundOverview` は object-design-shared-logic-domain.md。

### 1. `main`
- **役割**: 起動処理とコンポジションルート（layered-architecture.md: 具体クラスの組み立てはmainのみ）。
- **引数**: なし（`import.meta.env`・`window`・`document` をグローバルから受ける）。
- **戻り値**: `void`。
- **副作用**: `createLogger`・`readConnectionConfig`→`SupabaseClientFactory.create` でクライアントを作り、`SupabaseEventRepository`・`SupabaseEventChangeNotifier`・`BrowserVisibilityNotifier`・`LocalStorageNameStore` を生成して `ViewerSyncService`・`ViewerHomeQuery`・`ParticipantSelection` に注入。`syncService.subscribe` で `renderApp` を呼ぶ。`hashchange` を購読。`syncService.start()`。INFOログ「閲覧ページを起動」。
- **例外**: `ConfigurationError` を捕捉して `renderConfigError` を表示（起動を止める）。その他の想定外例外は捕捉しERRORログのうえ `renderConfigError` と同じ全画面メッセージ（汎用文言）を表示。
- **依存**: 上記クラス群、`createLogger`・`readConnectionConfig`。
- **テスト観点**: 実ブラウザで、正しい環境変数のとき表示され、環境変数が欠けると設定エラー画面になる。
- **変更WF 202612071524（これが正）**: 起動順は (1) `LegacyStorageCleaner.clean()`（閲覧版。旧キー `pickle.viewer.selectedName.v1` を削除。AC-134）→ (2) `TeamResolver(teamReader, LocalStorageTeamStore, logger).resolve(new URLSearchParams(location.search).get('team'))`。`Resolved` でなければ `renderTeamErrorScreen(root, errorKindOf(resolution))` で終了（`?team=` は `#` の前にあるためハッシュと衝突しない）→ (3) `startViewer`: `SupabaseEventRepository`・`SupabasePracticeViewReader`・`SupabaseEventChangeNotifier`・`BrowserVisibilityNotifier`・`LocalStorageNameStore` を生成し、`ViewerSyncService`（`teamReader` を受ける）・`ViewerHomeQuery`・`ParticipantSelection(store, team)`・`PracticeViewerService` に注入。`route` は `parseHash(location.hash, model.team?.mode === 'practice' ? 'practice' : 'match')`。`syncService.start(team)`、`bindPaddle(root)`（パドルの10回タップ）。チームIDは `TeamResolver` が `TeamId.tryCreate` で検証したものだけを使う（M-8）。チームが決まらない・存在しない・削除済みでもパドルは表示する（AC-143）。

### 2. `parseHash`
- **引数**: `hash: string`（例 `#/round`）。**戻り値**: `'home' | 'round'`。`#/round` と `#/all`（従来の保存済みリンクを壊さない別名。変更WF 202612041255。旧は `'home' | 'all'` で `#/all` のみ `all`）が `round`、それ以外（空・`#/`・不明）は `home`。**副作用**: なし。**例外**: なし。**依存**: なし。
- **テスト観点**: `''`・`#/`・`#/round`・`#/all`・`#/all/`・`#/ALL`・`#all`・`#/x`。
- **変更WF 202612071524（これが正）**: 引数 `(hash: string, family: ViewerFamily = 'match')`、戻り値 `ViewerRoute = 'home' | 'round' | 'today' | 'total'`。`family === 'match'`（交流戦）は従来どおり（`#/round`・`#/all` → `round`、他は `home`）。`family === 'practice'`（練習）は `#/total` → `total`、それ以外（空・不明・`#/round` など）は `today`。表示モードに合わないハッシュは、そのモードの既定ビューにする（AC-019）。旧 `#/practice` と練習日の詳細のルートは廃止（モードで決まる）。`PRACTICE_HASHES = { today: '#/today', total: '#/total' }`。
- **変更WF 202612081900（これが正。AC-063）**: `family === 'practice'`（練習）は**常に `'today'`**（`#/total` を開いても今日の試合。旧: `#/total` → `total`）。`family === 'match'` の分岐は変更なし。`ViewerRoute` の `'total'`・`PRACTICE_HASHES`・`TOTAL_HASH` は残す（通算成績のコードを残す方針）。呼び出し元（`handlers.ts`・`main.ts`）の呼び方は同じ。テスト観点（`routing.test.ts`・`handlers.integration`）: 練習で `#/total` も `today`、交流戦の既存の表は変わらない。

### 3. `describeFailure`
- **引数**: `reason: FailureReason`。**戻り値**: `{ title: string; detail: string; showReload: boolean }`。gui-design.md 2.5の表に従う。`NoCurrentEvent`→「現在表示できる交流戦がありません」「運営が交流戦を選択すると表示されます」、`FetchFailed`→「試合表を取得できませんでした」「電波の良い場所で再読み込みしてください」、`ServiceSuspected`→「サービスが一時停止している可能性があります。運営にお知らせください」。3種とも `showReload=true`。
- **副作用**: なし。**例外**: なし。**依存**: `messages` 定数。**テスト観点**: 3種の文言の完全一致（UR-003・UC-009の文言を変更しない）。
- **変更WF 202612071524**: `FailureReason` に `TeamNotFound`（チームが削除された）を追加し、見出し「チームが見つかりません」・説明「リンクが正しいか、運営にご確認ください」を返す。既存3種（交流戦モードのときだけ出る）の文言は不変。チームを決められないときの画面は `renderTeamError`（本章の 2.）が描く。

### 4. `footerTexts`
- **引数**: `model: SyncModel`、`matchTableUpdatedAt: Date | null`。**戻り値**: `{ updated: string; checked: string; mode: string | null }`。`updated`＝「試合表更新 HH:MM」（nullなら「試合表更新 --:--」）、`checked`＝「確認 HH:MM:SS」（`lastFetchedAt` がnullなら「確認 --:--:--」）、`mode`＝`status==='Polling'` のとき「自動更新(30秒)」、それ以外null。
- **副作用**: なし。**例外**: なし。**依存**: `formatClock`。**テスト観点**: UR-007の2種類の時刻、Polling時の併記。

### 5. `slotText`
- **引数**: `slot: Slot`。**戻り値**: `string`（名前、またはOPENなら `OPEN`）。**副作用/例外**: なし。**依存**: なし。

### 6. `describeNextMatch`
- **引数**: `result: NextMatchResult`、`messages`。**戻り値**: `{ card: 'next' | 'now' | 'rest' | 'absent' | 'finished' | 'notInTable' | 'none'; lines: { round: string; time: string; court: string \| null; partner: string \| null; opponents: string \| null } \| null; next: 同形の lines \| null; upcoming: { label: string; kind: 'Match' \| 'Rest' \| 'Absent' }[] }`。判定表（gui-design.md 2.2）: `Waiting`→次の試合カード、`Playing`→「今の試合」カード＋次、`Resting`→休憩カード「今は休憩」＋次、`Finished`→「今日の試合は終了しました」、`NotInTable`→警告「このイベントの試合表に名前がありません（欠席または未登録）」。次の試合カードの行: ラウンド・時刻・コート・パートナー・相手。
- **欠席（変更WF 202612021415 D-080）**: `NextMatchResult` の `current`・`next`・`upcoming` の要素に `ParticipantRound.Absent` が入りうる。`upcoming` の要素は `kind: 'Absent'`（ラベルは「R3 19:41」。「欠席」バッジ `M.absentBadge`）、現在ラウンドが欠席のまま後に出場がある `Resting` はカード `'absent'`（「今は欠席」`M.absentNow`）。欠席開始以降に出場が無ければ従来の `Finished`（「今日の試合は終了しました」）。欠席の記録が無い休憩は従来どおり `Rest`（「休憩」）。
- **副作用/例外**: なし。**依存**: `slotText`、`messages`。**テスト観点**: 5状態の文言とカード種別、パートナーOPEN表示。

### 7. `describeRoundEntry`（変更WF 202612041255 で新規。旧 `decideAutoScroll` を廃止）
- **役割**: 自分のラウンド1つ分（`ParticipantRound`）を、ラウンドカードに出す文字列群とバッジの種別にする。
- **引数**: `entry: ParticipantRound`、`messages = VIEWER_MESSAGES`。**戻り値**: `{ lines: MatchLines; badgeText: string | null }`。`lines` は既存の非公開 `toLines`（ラウンド `R{n}`・開始時刻・試合ならコート・パートナー・相手）を使う（`toLines` は公開せず、この関数だけが外へ出す）。`badgeText` は `Rest` → `messages.restBadge`（「休憩」）、`Absent` → `messages.absentBadge`（「欠席」）、`Match` → null。
- **副作用/例外/依存**: なし。**テスト観点**: 試合・休憩・欠席の3種、OPEN のパートナー・相手の表示。
- 廃止: `decideAutoScroll`・`AutoScrollState`（V-ALL の自動スクロールの要否の判定。自動スクロールの廃止）。

### 8. `h`
- **引数**: `tag: string`、`props?: { text?: string; class?: string; attrs?: Record<string,string>; on?: Record<string, EventListener> }`、`children?: Node[]`。**戻り値**: `HTMLElement`。`text` は `textContent` に設定。`attrs` のうち `on*` で始まる名前と `href` の `javascript:` スキームを拒否する。
- **副作用**: 要素生成のみ（DOMへ挿入しない）。**例外**: 拒否された属性名に対し `Error`（開発時の誤用検出）。**依存**: `document`。**テスト観点**: `<script>` を含む文字列がテキストとして扱われること。

### 9. `renderApp`
- **引数**: `root: HTMLElement`、`model: SyncModel`、`deps: { query: ViewerHomeQuery; selection: ParticipantSelection; route: 'home'|'round'; pickerOpen: boolean; saveFailed: boolean; loadingSlow: boolean; pinned: PinnedRounds }`（`pinned` は変更WF 202612041255 で追加〔必須〕。`route` の `'all'` は `'round'` に改名）。**戻り値**: `void`。
- **処理**: `status` が `Loading`→スケルトンと「読み込み中…」（2秒以上で「通信状況を確認しています」を追記。タイマーは `bindHandlers` 側で管理）。`Failed`→`renderStateScreen`。それ以外→ヘッダー（`teamLabel`・更新状態）・バナー（視覚的に隠した「現在ラウンド 」＋「R3　19:41」／「未開始」。「今ここ」の語は使わない。変更WF 202612021415）・タブ（`role="tablist"`。「自分の試合」「現在ラウンド」）・本文（`route === 'home'` は `query.buildHome(snapshot, selected)`〔変更WF 202612171444 で固定表示の引数を廃止〕 → `renderHome`、`route === 'round'` は `query.buildRound(snapshot, pinned.round)` → `renderRound`）・フッター（`footerTexts`）。`Stale` のとき `renderStaleBanner`。`pickerOpen` なら `renderPickerSheet`。
- **副作用**: `root` の内容を置き換える（フォーカス・スクロール位置を維持する。フォーカス中の要素のIDを再描画後に復元）。**例外**: 描画中の例外は捕捉してERRORログ、`renderStateScreen('FetchFailed')` で代替表示（画面を真っ白にしない）。**依存**: 各描画関数、`footerTexts`。
- **テスト観点**: 状態5種それぞれの画面構成を実ブラウザで確認（Loading/Live/Polling/Stale/Failed）。
- **変更WF 202612171444（これが正。交流戦の本文）**: 試合表を取得できている間（`Match`。試合表が未登録の場合を含む）、ヘッダー・バナーの下、本文（`<main>`）の上に `renderViewSwitch(MATCH_VIEW_ITEMS, deps.route)` を差し込む（練習・チームエラー・未公開・読み込み中・取得失敗の画面には出さない）。本文は `route === 'home'` なら `query.buildHome(snapshot, selected, deps.pinned.home)`（自分の試合の固定表示を渡す。変更WF 202612181031。変更WF 202612171444 では渡さなかった）→ `renderHome`、`route === 'round'` なら従来どおり。
- **変更WF 202612071524（これが正）**: `deps` は `{ query; selection; route: ViewerRoute; pickerOpen; saveFailed; loadingSlow; pinned: PinnedRounds; practice: PracticeViewerService }`（`practice` を追加。練習の表示データを作る純粋な変換）。**タブ（`role="tablist"`）を廃止**し、本文の分岐は `viewStateOf(model)`（`ViewerSyncService` の純粋関数）の4種の1か所だけに置く: `TeamError`→`renderTeamError`、`Unpublished`（表示モードが未選択）→`renderUnpublished(チーム表示名)`、`Match(snapshot)`→従来の交流戦の画面（共通ヘッダー＋交流戦ヘッダー・バナー・本文・フッター。`renderHome`・`renderRound` は変更なし。AC-102）、`Practice(view)`→`renderPracticeMain`（共通ヘッダー＋本文＋フッター。バナー・フッターは交流戦と同じ部品）。`Loading` と `Failed`（交流戦の3状態）は従来どおり。共通ヘッダー（パドルのアイコン＋チーム表示名＋更新状態）は全画面（エラー・未公開を含む）に出す。ピッカー（`pickerOpen`）は、交流戦なら `renderPickerSheet`、練習なら `renderPracticePicker`。

### 10〜15. 描画関数（`renderHome`・`renderRound`・`renderPickerSheet`・`renderStateScreen`・`renderStaleBanner`・`renderConfigError`）
| 関数 | 引数 | 戻り値 | 副作用 | 例外 | 依存 |
|---|---|---|---|---|---|
| `renderHome` | `view: HomeView`、`options: { saveFailed }` | `HTMLElement` | なし（要素生成のみ） | なし | `describeNextMatch`・`describeRoundEntry`・`h`。変更WF 202612171444（これが正）: 名前未選択→「自分の名前を選んでください」＋「名前を選ぶ」（`id="open-picker"`）。選択済み→選択名のボタン（`<button class="btn secondary selected-name-button" id="open-picker" data-action="open-picker">`。文言「{名前} さんの試合を表示中」）、保存失敗の通知、状態の知らせ（終了＝「今日の試合は終了しました」`role="status"`、名前なし＝警告「このイベントの試合表に名前がありません（欠席または未登録）」）、表示ラウンド1枚のカード（`roundCard !== null` のとき。`<section class="card accent round-card" data-round>`〔変更WF 202612181031: `data-round` は `navigation.displayRound`〕。題・バッジの題は持たない。上部 `<p class="match-time">`「R{n}　{開始時刻}」、続けて `.match-line` の縦3行〔1行目＝コート記号のバッジ＋「コート」（`.match-court`）、「ペア：」＋名前、「相手：」＋名前〔OPEN は `.open`〕〕。休憩・欠席のラウンドは3行の代わりに `.badge.rest`「休憩」「欠席」だけ。変更WF 202612181031: カードの内側の末尾に `renderRoundNav(roundCard.navigation, backLabel)` で切替部品と戻るボタンを置く。`backLabel` は `roundCard.baseKind === 'FirstMatch'` なら `M.homeBackToFirst`「最初の試合に戻る」、それ以外は `M.homeBackToCurrent`「現在のラウンドに戻る」。カード内の切替部品の上に `.round-card .round-nav-block { margin-top: 8px }` の余白）、この後の予定（基準ラウンドより後。0件ならカードを出さない）。試合表が未登録のときは選択名のボタンと「試合表はまだ登録されていません」だけ。「現在ラウンドを見る →」は持たない。文言は `VIEWER_MESSAGES`（`viewingSuffix`・`pairLabel`・`opponentsLabel`・`court` ほか） |
| `renderRound` | `view: RoundView`、`selected: PlayerName \| null` | `HTMLElement` | なし | なし | `renderRoundNav`・`h`。`view.overview === null`（試合表なし）→「試合表はまだ登録されていません」（`role="status"`。切替部品・戻るは出さない）。それ以外は `<section class="round-view" data-round data-current>`: 見出し `<h2>`（現在ラウンドを表示中だけ `aria-current="true"`・行頭「▶」・`data-current="true"`。ラウンド番号 `R{n}`・開始時刻。`view.isNotStarted` かつ表示ラウンドが1のとき「未開始（次のラウンド）」バッジ）、`renderRoundNav(navigation, 「現在ラウンドに戻る」)`、コートの一覧 `<table class="round-table">`（`courtCount` 個のコート A〜。題 `<caption>`〔視覚的に隠す〕・列見出し `<thead>` の6つの `<th scope="col">`〔視覚的に隠す・高さ0〕・1コート＝1つの `<tr class="round-court" data-court>`: 行見出し `<th scope="row">`〔コート記号のバッジ。隠し文字「コート 」を前置〕＋名前のマス `<td>`×2＋vs のマス `<td>`＋名前のマス `<td>`×2。1つのマスに1人の名前または OPEN。OPEN 以外の名前のマスは `<td title="{名前の全文}">`。試合の無いコートは、行見出し＋`<td colspan="5">`「—」）。区切りの文字は「vs」（`VIEWER_MESSAGES.vsText`。「対」は表示しない）。変更WF 202612041629、休憩者行（読点区切り・いなければ「休憩者なし」）。OPEN は文字と破線の枠、選択名は `data-self="true"`。名前の表示部品は `nameNode`（休憩者行と共用）と、マス用の `nameCell`（OPEN は `.open` を入れた `<td>`、それ以外は `title`＝全文＋ `.name`〔最大2行・「…」〕）。非公開関数 `entryOf`・`nameCell`・`vsCell`・`courtHead`・`courtRow`（`<tr>`）・`courtTable` を新設し、`pairNode`・`NAME_SEPARATOR` は廃止した（`nameList` は休憩者行だけが使う。変更WF 202612041629。公開の関数・引数・戻り値は変わらない）。`nameNode`・`nameList` は旧 `render-all-table.ts` から移した（変更WF 202612041255） |
| `renderPickerSheet` | `view: PickerView`、`onPick`・`onClose` | `HTMLElement`（`<dialog>`） | なし。表示時にフォーカスをダイアログ内に閉じ込め、Escapeで閉じ、閉じたら呼び出し元へフォーカスを戻す | なし | `h` |
| `renderStateScreen` | `reason: FailureReason`、`onReload` | `HTMLElement` | なし | なし | `describeFailure` |
| `renderStaleBanner` | `lastFetchedAt: Date \| null` | `HTMLElement` | なし | なし | `formatClock`。文言「最新の情報を取得できていません（最終取得 HH:MM:SS）。自動で再試行しています」 |
| `renderConfigError` | `root`、`kind: 'config' \| 'unexpected'` | `void` | `root` を置き換える | なし | `messages`。文言は「設定が不足しています。運営にお知らせください」等（キー・URLの値は表示しない） |
- **テスト観点（共通）**: 360px幅でのレイアウト・横スクロールなし・各UI要素の存在（gui-design.md 2.2〜2.5のUI要素表と1対1）・アクセシビリティ属性。名前に `<img onerror=...>` を含むデータで実行されないこと。

### 16. `bindHandlers`
- **引数**: `ctx: { root; syncService: ViewerSyncService; selection: ParticipantSelection; query: ViewerHomeQuery; rerender: () => void }`。**戻り値**: `Unbind`（解除関数）。
- **処理**: クリックの委譲で「名前を選ぶ」「名前を変更」（シートを開く）、名前ボタン（`selection.select` → シートを閉じて再描画。保存不可なら「この端末では選択を保存できません」を表示）、「再読み込み」（`syncService.retry()`）、ラウンド切替（`data-action="show-round"`。押された要素の `data-round`・`data-pin` を検査し〔`data-round` が1以上の整数でない、`data-pin` が空でも1以上の整数でもない、`data-pin` が整数なのに `data-round` と違う場合は何もしない〕、有効なら今の画面（`parseHash(location.hash)`）の固定表示を `data-pin`〔空なら null〕にして再描画）、閉じる・Escape（選択を変更せず閉じる）、タブ切替（`hashchange` で全画面の固定表示を解除し、`location.hash` を更新）。名前選択の成功時は自分の試合の固定表示を解除する。同期の更新（`refresh`）では `ctx.query.settlePins` で固定表示を整理（基準と同じ・範囲外なら解除）してから再描画する。自動スクロール・手動スクロール検知（`wheel`・`touchmove`・`keydown`・`scroll`）・領域スクロール位置の記録は廃止した（変更WF 202612041255）。
- **副作用**: イベントリスナー登録、`localStorage` への書き込みは `selection.select` 経由のみ。**例外**: ハンドラ内の例外は捕捉してERRORログ（画面を止めない）。**依存**: アプリケーション層のクラス。
- **変更WF 202612181031（これが正）**: 自分の試合も `show-round` の固定表示を持つ（`pinned.home`。ドロー表の `pinned.round` とは独立。`show-round` は今の画面〔`parseHash(location.hash)`〕の固定表示だけを更新する汎用処理のため `handlers.ts`・`routing.ts` は変更なし）。`settlePins` は home も基準（`NextMatchResult.base`）に照らして整理する。名前選択の成功で home を解除し、`hashchange` で両画面の固定表示を解除する（既存の処理）。
- **変更WF 202612171444**（旧）: 自分の試合の固定表示は設定されなかった（`settlePins` が home を常に null にそろえていた）。「名前を変更」は選択名のボタン（`data-action="open-picker"`）に置き換わった（動作は同じ）。
- **変更WF 202612071524（これが正）**: 「タブ切替（`hashchange`）」は、モード内の2ビュー切替（交流戦: 自分の試合／ドロー表、練習: 今日の試合／通算成績）の `hashchange` で固定表示を解除する意味に読み替える。練習日の選択・練習の手動更新・`practice-*` の旧操作は廃止。名前選択は交流戦・練習の両方で開ける（候補は交流戦では名簿の全員、練習では練習の名簿の全員）。選んだ名前は `ParticipantSelection`（チームごとに保存。チームが変わったら消える。AC-127）。**交流戦から練習へ切り替わったとき、選んでいた名前が練習の名簿にいなければ選択を外す**（いれば維持。AC-076）。パドルのタップは `bindPaddle(root)` が別に受ける（本章の 1.）。
- **テスト観点**: 初回2タップで次の試合が表示される（UR-002・成功基準S2の3タップ以内）、選択後は再読込で0タップ表示（UC-002）、シートのキャンセルで選択が変わらない（UC-003 AF-1）。変更WF 202612041255: `show-round` のクリックで固定表示が更新される（固定あり／基準へ戻る＝null）、不正な属性は無視、`pick-name` 成功で home の固定が解除、`hashchange` で両方解除、`refresh` が `settlePins` を呼ぶ（統合試験）。

### 17. `renderRoundNav`（変更WF 202612041255 で新規。旧 `scrollToCurrentRound` を廃止）
- **引数**: `navigation: RoundNavigation`、`backLabel: string`。**戻り値**: `HTMLElement`（`.round-nav-block`）。V-ROUND（ドロー表）と V-HOME（自分の試合のラウンドカードの末尾。変更WF 202612181031 で復活）が使うラウンド切替部品（gui-design.md 2.3.1。変更WF 202612171444 では V-HOME から外していた）。戻るボタンの文言は呼び出し側が `backLabel` で決める。
- **処理**: `role="group"`・`aria-label="ラウンドの切り替え"` の行に、前のラウンドのボタン（`id="round-nav-prev"`・`aria-label="前のラウンド"`・見える文字「← 前」）、位置の `<output>`（隠し文字「ラウンド 」＋`formatRoundPosition(displayRound, roundCount)`）、次のラウンドのボタン（`id="round-nav-next"`・`aria-label="次のラウンド"`・「次 →」）を並べる。`navigation.previous`／`next` が有効なボタンには `data-action="show-round"`・`data-round`（移動先）・`data-pin`（移動先が基準なら空）を付ける。null のボタンには `disabled` 属性を使わず `aria-disabled="true"` を付け、`data-action` 等は付けない（押下・Enter で何も起きず、フォーカスは外れない。見た目は CSS で不透明度40%）。`navigation.back !== null` のときだけ、戻るボタン（`id="round-nav-back"`・`data-action="show-round"`・`data-round`＝基準・`data-pin` は空・文言は `backLabel`）を出す。
- **副作用**: なし（要素生成のみ）。**例外**: なし。**依存**: `h`・`formatRoundPosition`・`VIEWER_MESSAGES`。
- **テスト観点（実ブラウザ）**: 先頭・途中・最後・ラウンド数1の有効／無効、`data-round`・`data-pin` の値、戻るの有無と名前、`aria-label`、ボタンの高さ48px以上と間隔8px以上、キーボードで押せること。

### 18. `formatRoundPosition`（変更WF 202612041255 で新規。旧 `renderAllTable` を廃止）
- **引数**: `round: number`、`roundCount: number`。**戻り値**: `string`（`"{round} / {roundCount}"`。例 `3 / 14`）。**副作用/例外/依存**: なし。**テスト観点**: 1桁・2桁のラウンド。

### アプリケーション層の関数（変更WF 202612041255 で新設。`src/application/viewer/round-navigation.ts`）

> 表示ラウンドと前後の移動先の判断は、画面（presentation）に置くと V-HOME と V-ROUND が別々に規則を持ちやすいため、アプリケーション層の純粋関数にした（`ViewerHomeQuery` が `RoundNavigation` を表示用データに含めるので依存の向きとも合う）。クラスにしない理由は layered-architecture.md（状態を持たず、差し替える振る舞いも無い1判断）。型: `RoundMove { round; pin: number | null }`・`RoundNavigation { displayRound; baseRound; roundCount; isBase; previous: RoundMove | null; next: RoundMove | null; back: RoundMove | null }`・`PinnedRounds { home: number | null; round: number | null }`・定数 `NO_PINNED_ROUNDS`。

### 19. `resolveRoundNavigation`
- **引数**: `input: { baseRound: number; pinnedRound: number | null; roundCount: number }`。**戻り値**: `RoundNavigation`。
- **処理**: ①入力検査（`roundCount` が1以上の整数でない、`baseRound`・`pinnedRound`〔null 以外〕が整数でない → `RangeError`）。②`clamp(n) = min(max(n, 1), roundCount)`、`base = clamp(baseRound)`、`pinned = pinnedRound === null ? null : clamp(pinnedRound)`。③`displayRound = pinned ?? base`、`isBase = displayRound === base`。④`moveTo(r) = { round: r, pin: r === base ? null : r }`。⑤`previous = displayRound > 1 ? moveTo(displayRound - 1) : null`、`next = displayRound < roundCount ? moveTo(displayRound + 1) : null`、`back = isBase ? null : { round: base, pin: null }`。
- **不変条件**: `isBase` ⇔ `back === null`。`previous?.round === displayRound - 1`、`next?.round === displayRound + 1`。`pin` は null か基準以外のラウンド（`pin === round`）。
- **副作用**: なし（純粋）。**例外**: `RangeError`（上記）。試合表なし（`roundCount=0`）は呼び出し側で除く。**依存**: なし。
- **テスト観点（DOM なし）**: 固定なし／固定あり／固定＝基準／範囲外の丸め／ラウンド1・最終ラウンド・ラウンド数1の端／`pin` の値／不正入力の `RangeError`。

### 20. `settlePinnedRound`
- **引数**: `input: { baseRound: number | null; pinnedRound: number | null; roundCount: number }`。**戻り値**: `number | null`（持ち越してよい固定表示）。
- **処理**: `pinnedRound` が null・整数でない、`baseRound` が null、`roundCount < 1` → null。そうでなければ `pinned = clamp(pinnedRound)`、`base = clamp(baseRound)`。`pinned === base` なら null、違えば `pinned`。
- **副作用**: なし（純粋）。**例外**: なし（不正な入力は null で返す。画面の状態は壊れてよい入力を受けるため）。**依存**: なし。**テスト観点**: 各ケース（null・範囲外・基準と同じ・違う）。

### 21. `renderViewSwitch`（変更WF 202612171444 で新規。`render-view-switch.ts`）
- **引数**: `items: readonly ViewSwitchItem[]`（`{ route: ViewerRoute; hash: string; label: string }`。左から並べる順。1件以上）、`current: ViewerRoute`。**戻り値**: `HTMLElement`（`<nav class="view-switch" aria-label="表示の切り替え">`）。定数 `MATCH_VIEW_ITEMS`（`home`＝`#/`・「自分の試合」、`round`＝`#/round`・「ドロー表」）と型 `ViewSwitchItem` を併せて export する。
- **処理**: 各項目を `<a class="view-switch-item" href="{hash}">{label}</a>` にし、`route === current` の項目だけに `aria-current="page"` を付ける（ラベルは `textContent`）。状態は持たず、画面は URL のハッシュで決まる。
- **副作用**: なし（要素生成のみ。DOMへは挿入しない）。**例外**: なし。**依存**: `h`・`VIEWER_MESSAGES`（`viewSwitchLabel`・`viewHome`・`viewDraw`）・型 `ViewerRoute`。
- **テスト観点（実ブラウザ）**: 現在の画面の項目だけに `aria-current="page"`、リンク先、項目の並び、ラベルが `textContent`、項目を足すと並びに追加されること。

## 外部連携の技術的実装情報

| カテゴリ | 内容 |
|---|---|
| 外部連携 | なし（Supabase連携はインフラ層・アプリケーション層。本層はDOM・標準ブラウザAPIのみ） |
| 参考 | Vite マルチページ構成: https://vite.dev/guide/build.html （tech-references/vite-multi-page-structure.md） |

## 実装WFでの設計同期（フェーズ4。すべて軽微・追記のみ。設計の確定事項は変更していない）

> 実装時に判明した差分を、ユーザー事前承認指示（確認は不要）に基づきAIが安全側で追記した。

| # | 対象 | 追記内容 | 理由 |
|---|---|---|---|
| 1 | `renderApp` の `deps` | `saveFailed: boolean`（保存失敗の表示）と `loadingSlow: boolean`（2秒以上の読み込み表示）を追加。ほかに `route` は型 `ViewerRoute`（`routing.ts`） | 画面の状態を `main`・`bindHandlers` が持ち、描画は入力だけで決める（純粋さ維持） |
| 2 | `renderHome` の引数 | `(view, options: { saveFailed })` とし、`handlers` 引数は持たない。操作は要素の `data-action` 属性だけを付け、処理は `bindHandlers` のクリック委譲が行う | 描画関数から操作処理を分離（`renderAll`・`renderPickerSheet`・`renderStateScreen` も同様。`onPick`・`onClose`・`onReload` 引数は持たない） |
| 3 | `bindHandlers` の `ctx` | `ui: ViewerUiState`（`pickerOpen`・`saveFailed`・`loadingSlow`・`userScrolled`・`firstRender`・`lastCurrentRound`。**変更WF 202612041255 で `pickerOpen`・`saveFailed`・`loadingSlow`・`pinned: PinnedRounds` に変更。旧4フィールドは廃止**）を追加。型は `handlers.ts` が公開し、`main` が生成して `renderApp` にも渡す | 画面状態の置き場を1か所にするため |
| 4 | `bindHandlers` の名前選択 | 押された名前が名簿にあるか確認し、無ければ無視する | 画面の属性が書き換えられても名簿外の名前を保存しない（UR-004の安全側） |
| 5 | `describeFailure` | `ServiceSuspected` は見出し「サービスが一時停止している可能性があります。」＋説明「運営にお知らせください」とし、連結すると gui-design.md 2.5 の文言と完全一致する | UR-003の文言を変えない |
| 6 | `h` | `javascript:` の判定で、先頭の空白・制御文字と途中のタブ・改行を除いてから判定する | 迂回の防止 |
| 7 | 試験方針 | 名称型（`PlayerName` 等）は `<` `>` を禁止するため、描画のXSS試験はHTMLエンティティ文字列（`&lt;svg ...&gt;`）が文字として表示されることで確認する | 型の制約により `<` を含む名前は作れない（多重防御） |
| 8 | テストファイル | 取得済みデータが必要な操作の試験は `*.integration.browser.test.ts`（実ブラウザ＋試験用Supabase）に分け、接続不要の試験は `*.browser.test.ts` に置く（例: `viewer-sync-service`・`handlers`・`participant-selection`）。`render-app`・`handlers` の試験を追加 | program-structure.md 第6章と整合 |
| 9 | 変更WF 202612021415（名簿の自動作成・OPEN の伝播・白テーマ・行列表・「今ここ」の文字の削除・欠席者の表示）。**【履歴注記】①〔行列表〕②の `AllView.courtCount`・③の `allScroll`・`root.dataset.view`・④の `moveToCurrent`・`colRound`・`colRest`・`allRegionLabel` は、変更WF 202612041255 でラウンド切替（V-ROUND・`renderRound`・`RoundView`・`pinned`）に置き換えて廃止した。経緯の記録として残し、現行の仕様は上の各関数の節と #10 を正とする。** | ①`renderAll` は入口になり、行列表は新規の `renderAllTable(view, selected)`（`render-all-table.ts`）が描く。領域 `<div class="all-region" id="all-region" role="region" aria-label="全コート一覧" tabindex="0" data-scroll-region="true">`、`<table class="all-table">`、見出し行（ラウンド・コート A〜`view.courtCount` 個・休憩）、ラウンドごとの `<tr data-round data-current>`（現在ラウンドは `aria-current="true"` と「▶」）、コートのマス（「ペア1 対 ペア2」・OPEN は文字と破線の枠・自分の名前は `data-self`・使っていないコートは「—」）、休憩のマス（読点区切り・いなければ「休憩者なし」）。②`AllView.courtCount` を追加、`PickerView` は `{names, rosterEmpty}` に変更（`PickerTeam` 削除）。③`ViewerUiState` に `allScroll: {top, left}` を追加（`main.ts` の初期化も）。`renderApp` は V-ALL で `root.dataset.view = 'all'` を設定し、ローディング・失敗・描画例外で解除する。④バナーは `nowContent`（`Node[]`）で、視覚的に隠した「現在ラウンド 」＋本文。`VIEWER_MESSAGES` の `nowLabel`＝「現在ラウンド」、`moveToCurrent`＝「現在ラウンドへ移動 ↑」、`nowBannerLabel`・`restNone`（「休憩者なし」）・`colRound`・`colRest`・`vsText`・`allRegionLabel`・`absentNow`（「今は欠席」）・`absentBadge`（「欠席」）を追加。⑤欠席者（D-080）: `ParticipantRound.Absent`・`UpcomingLine.kind` に `'Absent'`・`NextMatchCardKind` に `'absent'`（`render-home.ts` は「欠席」バッジ〔休憩と同じ部品〕と「今は欠席」カード）。⑥`isRosterName` は `buildPicker(...).names.some(...)`。 | 設計: changes/202612021415-ui-roster-open-propagation/delta-design-all-court-table.md・delta-design-now-here-text.md・delta-design-ui-roster-open.md・delta-design-roster-domain.md 変更対象6 |
| 10 | 変更WF 202612041255（閲覧ページのラウンド切替） | ①現在ラウンド画面（V-ROUND。`#/round`、旧 `#/all` は別名）・ラウンド切替部品（`renderRoundNav`）・自分の試合のラウンドカード・固定表示（`ViewerUiState.pinned`）を追加し、行列表（`renderAll`・`renderAllTable`）・自動スクロール（`decideAutoScroll`・`scrollToCurrentRound`）・`ViewerUiState` の旧4フィールド・`root.dataset.view`・`.floating-button` を廃止。②`describeRoundEntry` は、戻り値の型を名前付き型 `RoundEntryDescription` にし、`render-app.ts` の本文の分岐を非公開 `bodyOf` に切り出し、`card()` のオプション名を具体化した（実装時の軽微な形式差。design-sync-log.md SYNC-1〜3。あわせて `bindHandlers` の非公開補助 `showRound` を追加し、`pickName` の戻り値を `boolean` にした〔SYNC-5〕）。③approach.md の「無効状態は `disabled`」より差分設計の `aria-disabled` を正とした（SYNC-4）。④`handlers.integration.browser.test.ts` の追従の統合試験は試験用 Supabase が無く保留（PENDING-001）。 | 設計: changes/202612041255-viewer-round-navigation/（delta-design.md ほか）。変更の経緯は同フォルダの history.md |
| 11 | 変更WF 202612041629（アプリのアイコン・現在ラウンドのコート一覧の表形式化） | ①`renderRound` のコート一覧を `<ul>/<li>` から `<table class="round-table">`（1コート＝1行・6列・1マス1名前。題・列見出し・行見出しつき）に変更し、区切りを「対」から「vs」にした。`VIEWER_MESSAGES` に `roundTableCaption`・`colCourt`・`colPair1First`・`colPair1Second`・`colPair2First`・`colPair2Second` を追加し、`vsText` を `vs` にした。②名前のマス `<td>` に `title`＝名前の全文（OPEN を除く）を付けた。省略は CSS（最大2行・「…」）。タッチ・キーボードでは title が出ない制約を gui-design.md 4.7 に記録（別の手段は足さない）。③`.pair`・`.round-pairs`・`.round-courts` の CSS クラスと `pairNode` を廃止（mockups の `.vs` は運営のモックが使うため残した。S-2）。④関数の件数は20のまま（公開関数の増減なし）。⑤アイコン（`public/icons/`・`scripts/make-icons.mjs`・`scripts/lib/icon-design.mjs`）は scripts の成果物で、関数仕様書の対象外。 | 設計: changes/202612041629-icons-round-table/（delta-design.md ほか。設計同期 S-1〜S-6）。変更の経緯は同フォルダの history.md |

---

## チーム対応と練習の表示（変更WF 202612071524-team-mode-redesign。Step12 で差分設計から反映）

> 本章は変更WF 202612071524-team-mode-redesign の差分設計（delta-design-presentation-viewer.md・delta-gui-design.md 2.1〜2.4）を、実装（`src/presentation/viewer/`）に合わせて反映したものである。**旧「練習機能の追加（変更WF 202612051511-practice-pairing）」の章（練習タブ・練習日の一覧・日別・手動更新・`render-practice-list.ts`・`render-practice-detail.ts`・`handler-practice.ts` の練習日選択）は、練習会の廃止（UR-049〜051）に伴い本章に置き換えた。** 旧章の原本は `changes/202612051511-practice-pairing/` に履歴として残る。
> チームの決定（`TeamResolver`・`TeamStore`）・同期（`ViewerSyncService`・`viewStateOf`）・練習の表示データ（`PracticeViewerService`）は application 層（object-design-viewer-page-application.md）。本章は presentation 層の関数だけを扱う。

### 1. 共通ヘッダーとパドルのアイコン（新規）

| 関数 | 引数 → 戻り値 | 内容 |
|---|---|---|
| `renderCommonHeader(teamName: string \| null, indicator = '')` （`render-header.ts`） | → `HTMLElement` | 全画面（チームエラー・未公開・交流戦・練習）の最上部。左上に `renderPaddleIcon()`、続けてチーム表示名（`null` なら空）と更新状態の文字（`indicator`。「●リアルタイム」「●30秒ごと」「▲更新できません」。色だけに頼らない）。チームID・RPC名は出さない |
| `renderPaddleIcon()` （`paddle-icon.ts`） | → `HTMLElement`（`<button class="paddle-icon" data-action="paddle-tap" aria-label="ピックルボール">`） | パドルの SVG（`paddle-icon.svg` を `?raw` で import し `DOMParser` で要素化。5KB以下）。タップ領域48px以上。視覚的なフィードバックはない（隠しタップ。AC-081・082・117） |
| `bindPaddle(root: HTMLElement, options: { navigate?; nowMs?; devUrl? } = {})` | → 解除関数 | `root` でクリックを委譲し、`[data-action="paddle-tap"]` のタップを `PaddleTapCounter` に渡す。`tap()` が `true` になったら `navigate(devUrl)`（既定 `location.assign(<BASE_URL>dev/)`）。描き直しの影響を受けない（ルート要素で受ける。AC-143） |
| `PaddleTapCounter.tap(nowMs: number): boolean` （`paddle-tap-counter.ts`。純粋ロジック） | → `boolean` | 最初のタップから `WINDOW_MS`（5000ms）以内の10回目（`REQUIRED_TAPS`）で `true`（成功後は数え直す）。5秒を超えたら、そのタップを最初として数え直す（AC-083） |

- 閲覧バンドルに含めない制約: 開発者のコード・書き込み RPC 名・`qrcode`・SheetJS（`check:dist`）。パドルは `dev/` への遷移だけを行う。
- テスト観点: 10回目で遷移・9回では遷移しない・5秒超で数え直し・エラー画面でもパドルが出る。

### 2. チームのエラーと未公開（新規）

| 関数 | 内容 |
|---|---|
| `renderTeamError(kind: TeamErrorKind): HTMLElement[]`（`render-team-error.ts`） | `TeamErrorKind = 'NotSpecified' \| 'NotFound' \| 'Communication'`。共通ヘッダー（チーム名なし）＋`<main class="state-screen">` の `role="alert"` カード。`NotSpecified`＝「チームが指定されていません」「運営から案内されたリンクまたは QR から開いてください」、`NotFound`（存在しない・削除済み）＝「チームが見つかりません」「リンクが正しいか、運営にご確認ください」、`Communication`＝「チームを確認できませんでした」「電波の良い場所で再読み込みしてください」＋「再読み込み」ボタン（`data-action="reload-page"`）。**チームの一覧・選択操作・チームID・RPC名は出さない**（AC-013〜015） |
| `renderUnpublished(teamName: string): HTMLElement[]`（`render-unpublished.ts`） | 表示モードが未選択のとき。共通ヘッダー＋`role="status"` のカード「まだ公開されていません」「公開されると自動で表示されます」。15秒ごとの自動再取得は同期サービスが行う（AC-124） |
| `renderTeamErrorScreen(root: HTMLElement, kind: TeamErrorKind): void`（`render-app.ts`） | 起動時にチームが決まらなかったときに `root` を置き換えて `renderTeamError` を描く（同期を開始しない） |

- 状態の種類: `viewStateOf(model)`（アプリケーション層）が `TeamError`（削除されたとき `describeFailure` の `TeamNotFound` も同じ文言）・`Unpublished`・`Match`・`Practice` を返す。`renderApp` の分岐はここの1か所だけ。
- テスト観点: 3種のエラー文言の完全一致、選択操作が無いこと、`role`、未公開から15秒以内に自動で内容が出る。

### 3. 練習の表示（新規。旧練習タブの置き換え）

| 関数 | 内容 |
|---|---|
| `renderPracticeMain(model: PracticeViewerModel): HTMLElement`（`render-practice.ts`。**変更WF 202612081900: 旧 `(model, route)` から `route` を外した**） | `<main class="viewer-main practice-main">`。上から名前選択のボタン（未選択は「名前を選ぶ」、選択済みは「{名前} さんの試合を表示中」の1ボタン。変更WF 202612171444）、本文（今日の試合 `renderPracticeToday`）だけ。**「今日の試合」「通算成績」の切替・通算成績の本文は描かない**（AC-063。旧: 切替の `<nav>`〔`#/today`・`#/total`〕と、`route === 'total'` のときの通算成績）。**更新ボタン・練習日の一覧・日別・「← 一覧へ」は持たない**（自動更新のみ。30秒以内に反映。AC-037・075・080）。一時停止して `export` で残す関数（呼び出し元が無く、非公開のままだと未使用エラーになるため。JSDoc に「一時停止中（画面から呼ばない）。再表示するときは `renderPracticeMain` から呼ぶ」）: `export function viewToggle(route: ViewerRoute): HTMLElement`（「今日の試合」「通算成績」のリンク）・`export function renderTotal(model: PracticeViewerModel): HTMLElement`（`renderStandingsTable`＋注記）。呼び出し元 `render-app.ts` は `renderPracticeMain(practice)`（`deps.route` は交流戦の `'round'` 判定にだけ使う）。`PRACTICE_HASHES`・`ViewerRoute` の import は `viewToggle` が使うため残す。`renderPracticePicker` は変更なし |
| `renderPracticeToday(model: PracticeViewerModel): HTMLElement`（`render-practice-today.ts`。**変更WF 202612081900: 結果を出さない**） | 名前を選んでいれば先頭に自分のカード（`role="status"`）: 自分の試合なら縦3行（`formatSelfCourtLabel(n)`＝「{n}コート」、「ペア：{パートナー}」、「相手：{相手1}・{相手2}」。変更WF 202612171444）（**旧の「結果: 11 − 9」の行を出さない**。`own`・`other` の計算を削除）、休みなら「休み」、そのラウンドに出ていなければ「このラウンドには出ていません」、不参加なら「今日は不参加です」（休み・不参加・出ていないときの表示は変えない）。続けて最新ラウンドの見出し「ラウンド N」、コートの表（`<table class="practice-round-table">`。**列: コート・ペア1・ペア2 の3列**〔`matchRow` は `th.practice-court`・`td`（ペアA）・`td`（ペアB）。旧: 結果の列「11 − 9」・結果なしは「—」〕。選択した名前は `data-self="true"` で強調）、休みの人（「休み: A、B」）。`formatScore` の import を外す（`practice-view-text.ts` の `formatScore`・`MESSAGES.result`・`MESSAGES.unrecorded` は定義のまま残す）。今日の試合が未開始なら「今日の試合はまだ始まっていません」（`role="status"`。AC-140）。名前は `textContent` で入れる |
| `renderStandingsTable(rows: readonly PlayerStanding[], caption: string): HTMLElement`（`render-practice-standings.ts`。**一時停止中（変更WF 202612081900）: 公開ページの練習から通算成績を外したため `renderTotal` 経由では呼ばれない。コードは残す**） | 順位・名前・勝・敗・分・得点・失点・得失点差（`STANDINGS_COLUMNS`。サーバー集計の全期間。得失点差は `formatPointDiff`＝「+3」「0」「−2」）。注記「名前は完全一致で合算します（全角と半角・空白の違う名前は、別の人として数えます）」（`totalNote`）。結果が入っている試合だけを数える（AC-075〜079・131・132） |
| `renderPracticePicker(model: PracticeViewerModel): HTMLElement`（`render-practice.ts`） | 名前選択のボトムシート（`<dialog class="sheet">`）。**候補は練習の名簿の全員**で、不参加の人には「（不参加）」を付ける（AC-139）。名簿が空なら「名簿が登録されていません」。選択中は「✓ 」を前置、`aria-pressed`。名前は `data-action="pick-name"`・`data-name` |
| `formatRoundTitle(n)`・`formatCourtLabel(n)`・`formatSelfCourtLabel(n)`（変更WF 202612171444。自分のカードのコート行「{n}コート」）・`formatScore(a, b)`・`formatPointDiff(diff)`（`practice-view-text.ts`） | 「ラウンド N」・「コートN」・結果（`null` は「—」）・符号付きの得失点差。文言は `PRACTICE_VIEWER_MESSAGES` に集約 |

- `PracticeViewerService.build(view, selected): PracticeViewerModel`（純粋な変換）と `reconcileSelection(view, selection): boolean`（練習の名簿にいない選択名を外す）はアプリケーション層。
- テスト観点: 自分の試合・休み・不参加・未開始の4状態、**結果の列・「結果」の行・通算成績の切替が出ないこと（変更WF 202612081900。`render-practice-no-result.browser.test.ts`）**、不参加の人の候補表示、日付が変わると前日の試合が出ない（日本時間）。`renderStandingsTable` と通算成績の注記は一時停止中（画面から呼ばない。コードは残す）。

### 4. 既存関数の変更の補足

| 対象 | 変更 |
|---|---|
| `render-app.ts` `renderApp`・`bodyOf`・`practiceScreen`・`buildScreen` | 本書 9. の変更WF注記のとおり。タブ（`tablist`）と練習タブ（`#/practice`）を廃止。交流戦の本文（`renderHome`・`renderRound`・`renderRoundNav`）は変更なし（AC-100・102） |
| `routing.ts` | 本書 2. のとおり（`ViewerRoute`・`ViewerFamily`・`PRACTICE_HASHES`）。`RoundScreen`（`home`・`round`）は `isRoundScreen` で判定 |
| `handlers.ts` `ViewerUiState` | `pickerOpen`・`saveFailed`・`loadingSlow`・`pinned` は維持。練習日の選択・手動更新の状態は持たない |
| `render-picker.ts`（交流戦のピッカー） | 変更なし（候補は交流戦の名簿の全員）。練習の候補は `renderPracticePicker` が持つ |
| 廃止 | `render-practice-list.ts`・`render-practice-detail.ts`・練習の更新ボタン・練習日の選択（`practice-open-*`）・手動更新・「取得 HH:MM:SS」のフッター（練習のフッターも交流戦と同じ `footerElement`）・旧 `#/practice` |
| CSS | `viewer.css` に `.paddle-icon`・`.practice-*` を追加。タブの CSS を削除。白背景・コントラスト 4.5:1 以上（AC-099） |

### 5. 外部連携の技術的実装情報（追加）

| カテゴリ | 内容 |
|---|---|
| 外部連携 | なし（DOM・標準ブラウザAPIのみ。`get_team`・`get_practice_view`・`get_snapshot` はインフラ層が呼ぶ。閲覧バンドルは `admin_*`・`dev_*`・`team_login`・`practice_*` の書き込み RPC 名を含めない） |
| 未確認事項 | postgres_changes の `filter` が主キー付け替え後の `app_state` で動くこと（実機確認。delta-design.md の懸念事項） |

---

## 公開ページの練習（結果と通算成績を出さない。変更WF 202612081900-practice-simplify-header）

> 差分設計 delta-design-viewer.md（V-1〜V-4）を実装（`src/presentation/viewer/`）に合わせて反映した。交流戦の公開ページ・取得するデータ（`practice-viewer-service.ts`・`practice-viewer-model.ts`・`supabase-practice-view-reader.ts`）・サーバーは変更しない。上の各項の注記と本章が食い違うときは本章が正。

### 変更・一時停止するシンボル（before → after）

| ファイル | シンボル | 区分 | before → after |
|---|---|---|---|
| `render-practice-today.ts` | `matchRow`（非公開） | 変更 | 4列（コート・ペアA・結果「11 − 9」・ペアB）→ 3列（`th.practice-court`・`td` ペアA・`td` ペアB）。`score` の計算と結果の `td` を削除 |
| `render-practice-today.ts` | `roundTable`（非公開） | 変更 | 見出し行「コート」「ペア1」「結果」「ペア2」→「コート」「ペア1」「ペア2」 |
| `render-practice-today.ts` | `selfCard`（非公開） | 変更 | 試合に出ている人の3行（コートN・パートナー・相手＋「結果: 〜」）→ 2行（「結果」の行を出さない）。`own`・`other` の計算を削除。休み・不参加・出ていないときの表示は変えない。`formatScore` の import を外す |
| `render-practice.ts` | `renderPracticeMain` | 変更 | `renderPracticeMain(model, route)` → `renderPracticeMain(model: PracticeViewerModel)`。`selectButton(model)`・`renderPracticeToday(model)` だけを `main.viewer-main.practice-main` に置く（旧: `viewToggle`・`total ? renderTotal(model) : renderPracticeToday(model)`） |
| `render-practice.ts` | `viewToggle(route: ViewerRoute): HTMLElement`・`renderTotal(model: PracticeViewerModel): HTMLElement` | 変更（呼ばない） | 非公開 → `export`（一時停止中。JSDoc に「画面から呼ばない。再表示するときは `renderPracticeMain` から呼ぶ」）。`PRACTICE_HASHES`・`ViewerRoute` の import は残す |
| `render-practice.ts` | `renderPracticePicker` | 変更なし | — |
| `routing.ts`（viewer） | `parseHash(hash, family)` | 変更 | 練習で `#/total` → `'total'` を、常に `'today'` に。交流戦（`'match'`）の分岐は変更なし。`ViewerRoute` の `'total'`・`PRACTICE_HASHES`・`TOTAL_HASH` は残す |
| `render-app.ts` | `renderApp` の練習の本文 | 変更 | `renderPracticeMain(practice, deps.route)` → `renderPracticeMain(practice)`。`deps.route` は交流戦の `deps.route === 'round'` の判定にだけ使う |

### 影響を受けない・残すもの
- `render-practice-standings.ts`（`renderStandingsTable`）・`practice-view-text.ts` の通算成績の文言（`formatScore`・`MESSAGES.result`・`MESSAGES.unrecorded` ほか）・`viewer.css` の `.practice-toggles`・`.practice-score`・`.practice-total*` の規則: 変更しない（呼ばれなくなるだけ）。
- 公開ページの練習の「名前を選ぶ」ボタン・名前選択のシート（`renderPracticePicker`）・休み・不参加・「今日の試合はまだ始まっていません」・自動更新（取得の間隔）・ヘッダー・フッター: 変更しない。
- インターフェース影響: `renderPracticeMain` は呼び出し元が `render-app.ts` だけ（試験は `renderApp` 経由で間接に使う）。`parseHash` の戻り値が変わる（呼び出し元 `handlers.ts`・`main.ts`。試験 `routing.test.ts`・`handlers.integration` を更新）。公開 API・RPC・DB は変更なし。
