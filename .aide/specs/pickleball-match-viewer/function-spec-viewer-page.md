# 関数仕様書: viewer-page

> 本書は設計WFフェーズ8の関数部分の内側処理（object-designer-prompt.md, mode: phase8_function_spec, 対象成果物: viewer-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。

## 概要

- 対象プログラム成果物: viewer-page（program-artifact-list.md #1）
- 設計モデル: 関数部分（layered-architecture.md 確定判定: 混合構成の関数部分＝プレゼンテーション層。クラス化部分は object-design-viewer-page-application.md / object-design-viewer-page-infrastructure.md）
- 上流成果物（設計入力）: gui-design.md（V-HOME・V-ALL・V-PICK・V-STATE、共通レイアウト、イベント制御表3.3、共通UIルール4章）、usecases（UC-001〜009）
- 採用プラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。エントリは `index.html`（`<div id="app">` と `main.ts` の読み込み）。ハッシュルーティング（`#/`・`#/all`）、`base=/pickle_league_manager/`。配置先（確定はphase10）: `src/presentation/viewer/`。
- 設計時の考慮事項（仕様拡張の可能性）: 画面追加（例: 過去イベント閲覧）は、ルート定義と描画関数の追加で足りる。表示文言は `messages` モジュールに集約し、文言変更が描画関数に波及しない。
- 方針:
  - **判断・変換と描画の分離**: 「どう表示するか」を決める純粋関数（`parseHash`・`describeFailure`・`footerTexts`・`slotText`・`decideAutoScroll`）と、DOMを操作する描画・ハンドラ関数を分ける。純粋関数はDOMなしで単体試験できる。
  - **XSS対策（UC-033・AI判断）**: すべての動的な文字列は `textContent` または `createElement` 経由で設定し、`innerHTML` は使わない（名前・チーム名は参加者以外が入力した値のため）。
  - **アクセシビリティ・UI規則**: gui-design.md 4章に従う（タップ領域48px以上・`role="status"`・フォーカス表示・`prefers-reduced-motion`）。見た目はCSS（スタイル定義）で表し、関数では扱わない。
  - 実行時にドメイン判断を行わない。アプリケーション層の `ViewerHomeQuery` の結果を表示する。

## 関数一覧

| # | 関数名 | 区分 | 役割（1文） |
|---|---|---|---|
| 1 | `main` | 起動 | コンポジションルート。具象クラスを組み立て、同期を開始し、画面を描画する |
| 2 | `parseHash` | 純粋 | URLのハッシュから画面ID（`home`/`all`）を決める |
| 3 | `describeFailure` | 純粋 | V-STATEの失敗原因から見出し・説明・再読み込みボタンの要否を決める |
| 4 | `footerTexts` | 純粋 | フッターの「試合表更新」「確認」「自動更新(30秒)」の文字列を作る |
| 5 | `slotText` | 純粋 | `Slot` を表示名（名前またはOPEN）にする |
| 6 | `describeNextMatch` | 純粋 | `NextMatchResult` を画面に出すカード種別と文字列群にする（今の試合・次の試合・休憩・欠席・終了・未登録） |
| 7 | `decideAutoScroll` | 純粋 | V-ALLの自動スクロールの要否を決める |
| 8 | `h` | DOM補助 | 要素を `textContent`・属性で安全に作る（`innerHTML` を使わない） |
| 9 | `renderApp` | 描画 | `SyncModel` から画面全体（ヘッダー・バナー・タブ・本文・フッター）を描き直す |
| 10 | `renderHome` | 描画 | V-HOME（選択名・次の試合カード・休憩カード・この後の予定・警告）を描く |
| 11 | `renderAll` | 描画 | V-ALL（行列表を `renderAllTable` で描画し、現在ラウンドへ移動するボタンを付ける。変更WF 202612021415） |
| 12 | `renderPickerSheet` | 描画 | V-PICK（ボトムシート。名簿の全員を1つの一覧で表示する名前ボタン。チーム見出しなし） |
| 13 | `renderStateScreen` | 描画 | V-STATE（取得エラー・空状態）を描く |
| 14 | `renderStaleBanner` | 描画 | 取得済みで更新失敗のときの警告バナーを描く |
| 15 | `renderConfigError` | 描画 | 設定不備（接続情報の欠落）の全画面メッセージを描く |
| 16 | `bindHandlers` | イベント | 各操作（名前を選ぶ・名前を変更・再読み込み・タブ・スクロール・Escape）のハンドラを登録する |
| 17 | `scrollToCurrentRound` | イベント | 現在ラウンドの行（V-ALL の領域内）までスクロールする |
| 18 | `renderAllTable` | 描画 | V-ALL の行列表（領域・見出し行・固定列・休憩列）を描く（変更WF 202612021415 で新規） |

## 各関数の仕様

型の前提: `SyncModel`・`HomeView`・`AllView`・`PickerView` は object-design-viewer-page-application.md、`Slot`・`NextMatchResult`・`RoundOverview` は object-design-shared-logic-domain.md。

### 1. `main`
- **役割**: 起動処理とコンポジションルート（layered-architecture.md: 具体クラスの組み立てはmainのみ）。
- **引数**: なし（`import.meta.env`・`window`・`document` をグローバルから受ける）。
- **戻り値**: `void`。
- **副作用**: `createLogger`・`readConnectionConfig`→`SupabaseClientFactory.create` でクライアントを作り、`SupabaseEventRepository`・`SupabaseEventChangeNotifier`・`BrowserVisibilityNotifier`・`LocalStorageNameStore` を生成して `ViewerSyncService`・`ViewerHomeQuery`・`ParticipantSelection` に注入。`syncService.subscribe` で `renderApp` を呼ぶ。`hashchange` を購読。`syncService.start()`。INFOログ「閲覧ページを起動」。
- **例外**: `ConfigurationError` を捕捉して `renderConfigError` を表示（起動を止める）。その他の想定外例外は捕捉しERRORログのうえ `renderConfigError` と同じ全画面メッセージ（汎用文言）を表示。
- **依存**: 上記クラス群、`createLogger`・`readConnectionConfig`。
- **テスト観点**: 実ブラウザで、正しい環境変数のとき表示され、環境変数が欠けると設定エラー画面になる。

### 2. `parseHash`
- **引数**: `hash: string`（例 `#/all`）。**戻り値**: `'home' | 'all'`。`#/all` のみ `all`、それ以外（空・`#/`・不明）は `home`。**副作用**: なし。**例外**: なし。**依存**: なし。
- **テスト観点**: `''`・`#/`・`#/all`・`#/all/`・`#/x`。

### 3. `describeFailure`
- **引数**: `reason: FailureReason`。**戻り値**: `{ title: string; detail: string; showReload: boolean }`。gui-design.md 2.5の表に従う。`NoCurrentEvent`→「現在表示できる交流戦がありません」「運営が交流戦を選択すると表示されます」、`FetchFailed`→「試合表を取得できませんでした」「電波の良い場所で再読み込みしてください」、`ServiceSuspected`→「サービスが一時停止している可能性があります。運営にお知らせください」。3種とも `showReload=true`。
- **副作用**: なし。**例外**: なし。**依存**: `messages` 定数。**テスト観点**: 3種の文言の完全一致（UR-003・UC-009の文言を変更しない）。

### 4. `footerTexts`
- **引数**: `model: SyncModel`、`matchTableUpdatedAt: Date | null`。**戻り値**: `{ updated: string; checked: string; mode: string | null }`。`updated`＝「試合表更新 HH:MM」（nullなら「試合表更新 --:--」）、`checked`＝「確認 HH:MM:SS」（`lastFetchedAt` がnullなら「確認 --:--:--」）、`mode`＝`status==='Polling'` のとき「自動更新(30秒)」、それ以外null。
- **副作用**: なし。**例外**: なし。**依存**: `formatClock`。**テスト観点**: UR-007の2種類の時刻、Polling時の併記。

### 5. `slotText`
- **引数**: `slot: Slot`。**戻り値**: `string`（名前、またはOPENなら `OPEN`）。**副作用/例外**: なし。**依存**: なし。

### 6. `describeNextMatch`
- **引数**: `result: NextMatchResult`、`messages`。**戻り値**: `{ card: 'next' | 'now' | 'rest' | 'absent' | 'finished' | 'notInTable' | 'none'; lines: { round: string; time: string; court: string \| null; partner: string \| null; opponents: string \| null } \| null; next: 同形の lines \| null; upcoming: { label: string; kind: 'Match' \| 'Rest' \| 'Absent' }[] }`。判定表（gui-design.md 2.2）: `Waiting`→次の試合カード、`Playing`→「今の試合」カード＋次、`Resting`→休憩カード「今は休憩」＋次、`Finished`→「今日の試合は終了しました」、`NotInTable`→警告「このイベントの試合表に名前がありません（欠席または未登録）」。次の試合カードの行: ラウンド・時刻・コート・パートナー・相手。
- **欠席（変更WF 202612021415 D-080）**: `NextMatchResult` の `current`・`next`・`upcoming` の要素に `ParticipantRound.Absent` が入りうる。`upcoming` の要素は `kind: 'Absent'`（ラベルは「R3 19:41」。「欠席」バッジ `M.absentBadge`）、現在ラウンドが欠席のまま後に出場がある `Resting` はカード `'absent'`（「今は欠席」`M.absentNow`）。欠席開始以降に出場が無ければ従来の `Finished`（「今日の試合は終了しました」）。欠席の記録が無い休憩は従来どおり `Rest`（「休憩」）。
- **副作用/例外**: なし。**依存**: `slotText`、`messages`。**テスト観点**: 5状態の文言とカード種別、パートナーOPEN表示。

### 7. `decideAutoScroll`
- **引数**: `state: { userScrolled: boolean; firstRender: boolean; currentRoundChanged: boolean }`。**戻り値**: `boolean`。初回描画は常にtrue（現在ラウンドへ。未開始なら先頭）。ユーザーが手動スクロールした後は、現在ラウンドが変わってもfalse（読んでいる最中に画面を動かさない。gui-design.md 2.3）。
- **副作用/例外/依存**: なし。**テスト観点**: 3条件の組み合わせ。

### 8. `h`
- **引数**: `tag: string`、`props?: { text?: string; class?: string; attrs?: Record<string,string>; on?: Record<string, EventListener> }`、`children?: Node[]`。**戻り値**: `HTMLElement`。`text` は `textContent` に設定。`attrs` のうち `on*` で始まる名前と `href` の `javascript:` スキームを拒否する。
- **副作用**: 要素生成のみ（DOMへ挿入しない）。**例外**: 拒否された属性名に対し `Error`（開発時の誤用検出）。**依存**: `document`。**テスト観点**: `<script>` を含む文字列がテキストとして扱われること。

### 9. `renderApp`
- **引数**: `root: HTMLElement`、`model: SyncModel`、`deps: { query: ViewerHomeQuery; selection: ParticipantSelection; route: 'home'|'all'; pickerOpen: boolean }`。**戻り値**: `void`。
- **処理**: `status` が `Loading`→スケルトンと「読み込み中…」（2秒以上で「通信状況を確認しています」を追記。タイマーは `bindHandlers` 側で管理）。`Failed`→`renderStateScreen`。それ以外→ヘッダー（`teamLabel`・更新状態）・バナー（視覚的に隠した「現在ラウンド 」＋「R3　19:41」／「未開始」。「今ここ」の語は使わない。変更WF 202612021415）・タブ（`role="tablist"`）・本文（`renderHome` または `renderAll`）・フッター（`footerTexts`）。`Stale` のとき `renderStaleBanner`。`pickerOpen` なら `renderPickerSheet`。
- **副作用**: `root` の内容を置き換える（フォーカス・スクロール位置を維持する。フォーカス中の要素のIDを再描画後に復元）。**例外**: 描画中の例外は捕捉してERRORログ、`renderStateScreen('FetchFailed')` で代替表示（画面を真っ白にしない）。**依存**: 各描画関数、`footerTexts`。
- **テスト観点**: 状態5種それぞれの画面構成を実ブラウザで確認（Loading/Live/Polling/Stale/Failed）。

### 10〜15. 描画関数（`renderHome`・`renderAll`・`renderPickerSheet`・`renderStateScreen`・`renderStaleBanner`・`renderConfigError`）
| 関数 | 引数 | 戻り値 | 副作用 | 例外 | 依存 |
|---|---|---|---|---|---|
| `renderHome` | `view: HomeView`、`handlers` | `HTMLElement` | なし（要素生成のみ） | なし | `describeNextMatch`・`h` |
| `renderAll` | `view: AllView`、`selected: PlayerName \| null` | `HTMLElement` | なし | なし | `renderAllTable`・`h`。試合表が無ければ「試合表はまだ登録されていません」。あれば `<div class="all-view">` に領域（`renderAllTable` の結果）と、現在ラウンドがあるときの移動ボタン（`data-action="scroll-current"`・初期は `hidden`・文言「現在ラウンドへ移動 ↑」）を入れて返す。現在ラウンドの行に `data-current="true"`・`aria-current="true"`・行頭「▶」、選択名の枠に `data-self="true"` |
| `renderPickerSheet` | `view: PickerView`、`onPick`・`onClose` | `HTMLElement`（`<dialog>`） | なし。表示時にフォーカスをダイアログ内に閉じ込め、Escapeで閉じ、閉じたら呼び出し元へフォーカスを戻す | なし | `h` |
| `renderStateScreen` | `reason: FailureReason`、`onReload` | `HTMLElement` | なし | なし | `describeFailure` |
| `renderStaleBanner` | `lastFetchedAt: Date \| null` | `HTMLElement` | なし | なし | `formatClock`。文言「最新の情報を取得できていません（最終取得 HH:MM:SS）。自動で再試行しています」 |
| `renderConfigError` | `root`、`kind: 'config' \| 'unexpected'` | `void` | `root` を置き換える | なし | `messages`。文言は「設定が不足しています。運営にお知らせください」等（キー・URLの値は表示しない） |
- **テスト観点（共通）**: 360px幅でのレイアウト・横スクロールなし・各UI要素の存在（gui-design.md 2.2〜2.5のUI要素表と1対1）・アクセシビリティ属性。名前に `<img onerror=...>` を含むデータで実行されないこと。

### 16. `bindHandlers`
- **引数**: `ctx: { root; syncService: ViewerSyncService; selection: ParticipantSelection; query: ViewerHomeQuery; rerender: () => void }`。**戻り値**: `Unbind`（解除関数）。
- **処理**: クリックの委譲で「名前を選ぶ」「名前を変更」（シートを開く）、名前ボタン（`selection.select` → シートを閉じて再描画。保存不可なら「この端末では選択を保存できません」を表示）、「再読み込み」（`syncService.retry()`）、「現在ラウンドへ移動」（`scrollToCurrentRound`）、閉じる・Escape（選択を変更せず閉じる）、V-ALLの手動スクロール検知（`wheel`・`touchmove`・`keydown`〔左右キーを含む〕で `userScrolled` を記録。`scroll` では記録しない。領域の `scroll` はキャプチャで受け、`event.target` が `[data-scroll-region]` のときだけ `ui.allScroll` と移動ボタンを更新する）、タブ切替（`location.hash` を更新）。
- **副作用**: イベントリスナー登録、`localStorage` への書き込みは `selection.select` 経由のみ。**例外**: ハンドラ内の例外は捕捉してERRORログ（画面を止めない）。**依存**: アプリケーション層のクラス。
- **テスト観点**: 初回2タップで次の試合が表示される（UR-002・成功基準S2の3タップ以内）、選択後は再読込で0タップ表示（UC-002）、シートのキャンセルで選択が変わらない（UC-003 AF-1）。

### 17. `scrollToCurrentRound`
- **引数**: `root: HTMLElement`、`smooth: boolean`。**戻り値**: `void`。V-ALL の領域（`[data-scroll-region]`）の `scrollTo({ top, left, behavior })` で、現在ラウンドの行（`data-current="true"`、なければ先頭の `[data-round]`）を見出し行の高さ分を引いた位置へ合わせる（`left` は現在の `scrollLeft` を保つ）。`prefers-reduced-motion` が有効なら `smooth` を無視して即時。領域が無ければ何もしない。**副作用**: スクロール位置の変更。**例外/依存**: なし。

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
| 3 | `bindHandlers` の `ctx` | `ui: ViewerUiState`（`pickerOpen`・`saveFailed`・`loadingSlow`・`userScrolled`・`firstRender`・`lastCurrentRound`）を追加。型は `handlers.ts` が公開し、`main` が生成して `renderApp` にも渡す | 画面状態の置き場を1か所にするため |
| 4 | `bindHandlers` の名前選択 | 押された名前が名簿にあるか確認し、無ければ無視する | 画面の属性が書き換えられても名簿外の名前を保存しない（UR-004の安全側） |
| 5 | `describeFailure` | `ServiceSuspected` は見出し「サービスが一時停止している可能性があります。」＋説明「運営にお知らせください」とし、連結すると gui-design.md 2.5 の文言と完全一致する | UR-003の文言を変えない |
| 6 | `h` | `javascript:` の判定で、先頭の空白・制御文字と途中のタブ・改行を除いてから判定する | 迂回の防止 |
| 7 | 試験方針 | 名称型（`PlayerName` 等）は `<` `>` を禁止するため、描画のXSS試験はHTMLエンティティ文字列（`&lt;svg ...&gt;`）が文字として表示されることで確認する | 型の制約により `<` を含む名前は作れない（多重防御） |
| 8 | テストファイル | 取得済みデータが必要な操作の試験は `*.integration.browser.test.ts`（実ブラウザ＋試験用Supabase）に分け、接続不要の試験は `*.browser.test.ts` に置く（例: `viewer-sync-service`・`handlers`・`participant-selection`）。`render-app`・`handlers` の試験を追加 | program-structure.md 第6章と整合 |
| 9 | 変更WF 202612021415（名簿の自動作成・OPEN の伝播・白テーマ・行列表・「今ここ」の文字の削除・欠席者の表示） | ①`renderAll` は入口になり、行列表は新規の `renderAllTable(view, selected)`（`render-all-table.ts`）が描く。領域 `<div class="all-region" id="all-region" role="region" aria-label="全コート一覧" tabindex="0" data-scroll-region="true">`、`<table class="all-table">`、見出し行（ラウンド・コート A〜`view.courtCount` 個・休憩）、ラウンドごとの `<tr data-round data-current>`（現在ラウンドは `aria-current="true"` と「▶」）、コートのマス（「ペア1 対 ペア2」・OPEN は文字と破線の枠・自分の名前は `data-self`・使っていないコートは「—」）、休憩のマス（読点区切り・いなければ「休憩者なし」）。②`AllView.courtCount` を追加、`PickerView` は `{names, rosterEmpty}` に変更（`PickerTeam` 削除）。③`ViewerUiState` に `allScroll: {top, left}` を追加（`main.ts` の初期化も）。`renderApp` は V-ALL で `root.dataset.view = 'all'` を設定し、ローディング・失敗・描画例外で解除する。④バナーは `nowContent`（`Node[]`）で、視覚的に隠した「現在ラウンド 」＋本文。`VIEWER_MESSAGES` の `nowLabel`＝「現在ラウンド」、`moveToCurrent`＝「現在ラウンドへ移動 ↑」、`nowBannerLabel`・`restNone`（「休憩者なし」）・`colRound`・`colRest`・`vsText`・`allRegionLabel`・`absentNow`（「今は欠席」）・`absentBadge`（「欠席」）を追加。⑤欠席者（D-080）: `ParticipantRound.Absent`・`UpcomingLine.kind` に `'Absent'`・`NextMatchCardKind` に `'absent'`（`render-home.ts` は「欠席」バッジ〔休憩と同じ部品〕と「今は欠席」カード）。⑥`isRosterName` は `buildPicker(...).names.some(...)`。 | 設計: changes/202612021415-ui-roster-open-propagation/delta-design-all-court-table.md・delta-design-now-here-text.md・delta-design-ui-roster-open.md・delta-design-roster-domain.md 変更対象6 |
