# 差分設計: 既存コードの変更（before → after）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。既存のファイルに対する変更は、**画面の振り分け・タブ・起動処理・型の和集合の拡張だけ**（approach.md の方針概要）。既存の振る舞い（交流戦の閲覧・運営）は変えない（AC-068）。公開メソッド・関数の**引数・戻り値の変更はない**（フィールドの追加と、型の和集合への要素の追加のみ）。呼び出し元の追跡は delta-design.md「インターフェース影響サマリ」と impact-analysis.md に記載。
> 読んだ範囲: 変更対象の実コードは、`routing.ts`（運営・閲覧）・`render-admin-app.ts`・`ui-state.ts`・`handlers.ts`（運営・閲覧）・`main.ts`（運営・閲覧）・`render-app.ts`・`round-navigation.ts`・`render-login.ts`（31行以降）・`handler-dispatch.ts`（1〜80行・81行以降）・`handler-support.ts`（1〜120行）・`handler-forms.ts`（105〜120行）を全行または該当範囲で読んだ。未読: `handler-actions.ts` の `logout` 以外、`render-dialog.ts`・`messages.ts`（変更しない設計にしたため）、`view-text.ts`（`VIEWER_MESSAGES` の1項目の追加のみ）、CSS 3ファイルの既存の部分（追加のみ）。

## 1. 運営ページ

### 1.1 `src/presentation/admin/routing.ts`
- before:
  ```
  export type AdminRoute = 'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events';
  export const ADMIN_TAB_ROUTES = ['progress', 'edit', 'import', 'settings', 'share'] as const;
  ROUTE_OF_HASH = { '#/progress', '#/edit', '#/import', '#/settings', '#/share', '#/events' }
  parseAdminHash(hash, isLoggedIn): 未認証は常に 'login'。認証済みで空・不明は 'progress'
  ```
- after:
  ```
  export type AdminRoute = 'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice';
  export const ADMIN_TAB_ROUTES = ['progress', 'edit', 'import', 'settings', 'share', 'practice'] as const;
  ROUTE_OF_HASH に '#/practice': 'practice' を追加
  parseAdminHash(hash, isLoggedIn): hash が '#/practice' のときは認証状態によらず 'practice'（先頭で判定）。それ以外は従来どおり
  ```
- 変更理由: 練習の画面はログイン前から開ける（AC-001・002。approach.md 7）。
- 後方互換: 既存の画面IDとハッシュの対応は不変。未認証で `#/practice` 以外を開くと従来どおりログイン画面。
- 影響する呼び出し元: `handlers.ts:56`（`currentRoute`）・`handlers.ts:61`（タブか判定）・`render-admin-app.ts`・`handler-forms.ts:113`（`route === 'settings'` の比較だけ。影響なし）・試験（`routing.test.ts`・`render-admin-app.browser.test.ts`・`handlers.browser.test.ts`・`all-screens-theme.browser.test.ts`）。

### 1.2 `src/presentation/admin/render-admin-app.ts`
- before: `AdminRenderContext` は `session`・`workspace`・`route`・`now`・`pending`・`ui`・`publicUrl`・`previewSchedule`・`drawQr`。`TAB_LABELS` は5タブ。`renderAdminApp` は `loggedIn`（`LoggedIn` かつ `route !== 'login'`）のときだけ `appScreen`（ヘッダー・通知・本文・トースト・タブバー）を描き、そうでなければ `loginScreen`。ダイアログは `loggedIn && ui.dialog !== null` のときだけ描く。
- after:
  - `AdminRenderContext` に `readonly practice: PracticeWorkspaceModel`（練習会の作業場の現在値）を追加。
  - `TAB_LABELS` に `practice: { icon: '◎', text: '練習' }` を追加（6つ目のタブ）。
  - 新しい関数 `practiceScreen(ctx, loggedIn): HTMLElement[]`: ログイン済みなら既存の `header(ctx)`、未ログインなら練習用の簡素なヘッダー（「← ログイン画面へ」〔`#/login`〕と「練習（運営PINなしで使えます）」）、通知、`renderPractice({ model: ctx.practice, ui: ctx.ui.practice, loggedIn })`、トースト（ログイン済みのみ）、タブバー（ログイン済みのみ）。
  - `renderAdminApp`: `ctx.route === 'practice'` のときは認証状態によらず `practiceScreen` を描く。ダイアログは、`route === 'practice'` のとき `ctx.ui.practice.dialog !== null` なら `renderPracticeDialog` を描いて `showModal`（認証状態によらない）。それ以外は従来どおり。`drawQrIfShown` は従来どおり（練習の画面にはキャンバスがない）。`restoreFocus` の第4引数（ダイアログが開いているか）は `ctx.ui.dialog !== null || ctx.ui.practice.dialog !== null` にする（練習のダイアログが開いている間に、フォーカスを呼び出し元へ戻さない）。
- 変更理由: 練習の画面を認証前から描く経路と、6つ目のタブが必要（approach.md 7）。
- 後方互換: `practice` は必須フィールドの追加。呼び出し元（`main.ts` と `all-screens-theme.browser.test.ts` の `adminContext`）で渡す（デフォルト値を許さない＝渡し忘れを型で検出する）。

### 1.3 `src/presentation/admin/ui-state.ts`
- before: `AdminUiState` は交流戦の画面の入力・状態（`pinInput`・`editRound`・`settings`・`dialog` ほか）。`createAdminUiState` が初期値を返す。
- after: `AdminUiState` に `practice: PracticeUiState`（delta-design-presentation-admin.md 1章）を追加。`createAdminUiState` が `practice: createPracticeUiState()` を返す。`DialogContext`・`DialogProps` は変更しない（練習のダイアログは `ui.practice.dialog` で別に持つ）。
- 後方互換: 既存フィールドは不変。`createAdminUiState()` を呼ぶ既存の試験は、追加フィールドを無視して動く（`ui-state.test.ts` の初期値の検査は更新が必要）。

### 1.4 `src/presentation/admin/handler-support.ts`
- before: `AdminServices` は `session`・`workspace`・`undo`・`importService`・`editService`・`roundSwitch`・`eventAdmin`。
- after: `AdminServices` に `readonly practice: PracticeServices` を追加。`PracticeServices = { workspace: PracticeWorkspace; rounds: PracticeRoundService; rosterImport: PracticeRosterImportService; remote: PracticeRemoteService }`（型は `application/admin/practice/` から import。`practice-services.ts` に定義）。`ActionContext` は変更しない（`services` 経由で使う）。
- 影響する呼び出し元: `main.ts`（組み立て）、`tests/support/admin-handler-kit.ts`（`AdminServices` のオブジェクトを作る箇所。実クラスの `PracticeWorkspace`＋`InMemoryPracticeSessionStore` を足す）。

### 1.5 `src/presentation/admin/handler-dispatch.ts`
- before: `dispatchAction(ctx, element, goBack)` は `dispatchSessionAndEditAction` が false のとき `dispatchPageAction` へ。
- after: `action` が `practice-` で始まるときは `dispatchPracticeAction(ctx, element)`（`handler-practice.ts`）を呼んで終了する（先頭で判定。未知の `practice-*` は無視）。それ以外は従来どおり。
- 後方互換: 既存の `data-action` は `practice-` で始まらないため影響しない。

### 1.6 `src/presentation/admin/handlers.ts`
- before: `onSubmit` は `login`・`settings`・`dialog-input` の3つ。`onInput` は `pin`・`dialog-text`・設定欄だけを扱う（`HTMLInputElement`・`HTMLTextAreaElement`）。`onChange` は取込ファイルだけ。`onCancel` は `HTMLDialogElement` を閉じて `closeDialog`。購読は `session`・`workspace`。
- after:
  - `onSubmit`: `data-form` が `practice-` で始まるものは `submitPracticeForm(actionContext, form)` を呼ぶ（`default` の分岐）。
  - `onInput`: 既存の分岐の最後に `handlePracticeInput(actionContext, field, value)`（`data-input` が `practice-` で始まる入力欄）。
  - `onChange`: 対象が `HTMLInputElement`・`HTMLSelectElement` で `data-input` が `practice-` で始まるときは `handlePracticeInput` を呼び、`practice-court-count`・`practice-session-date` は確定の操作へ、`practice-roster-file`（ファイル）は `importCsv` へ。
  - `onCancel`: `ui.practice.dialog !== null` なら `cancelDialog`（練習のダイアログを閉じる）。それ以外は従来どおり。
  - 購読: `services.practice.workspace.subscribe(() => refresh())` を追加し、解除関数の中で解除する。
  - `onHashChange`: 変更なし。
- 変更理由: 練習の画面の入力・操作・ダイアログを既存の委譲の仕組みに載せる。
- 後方互換: 既存の分岐の順序・条件は不変。

### 1.7 `src/presentation/admin/handler-actions.ts`（`logout` のみ）
- before: `logout` は PIN・取込・設定・ダイアログなどの状態を消す。
- after: 練習のダイアログと PIN 欄も閉じて空にする（`ui.practice.dialog = null; ui.practice.dialogContext = null; ui.practice.dialogPin = ''`）。**端末内の練習の内容（`PracticeWorkspace`）は消さない**（ログアウトしても練習は消えない。UC-013 の確認事項）。
- 変更理由: ダイアログが残ったままログイン画面へ戻るのを防ぐ。
- 実装時の補足（DS-19）: 初期化は `handler-practice-remote.ts` の `closeDialog`（ダイアログ・コンテキスト・PIN・エラー・送信中の5項目）を使う。

### 1.8 `src/presentation/admin/render-login.ts`
- before: ログイン画面の最後に「参加者向けページへ戻る」のリンク。
- after: その上（フォームの下）に「練習（PINなしで使えます）」のリンク `<a href="#/practice">` を追加する（練習の画面への入口。ログイン前の導線）。
- 後方互換: ログインのフォーム・文言は不変。
- 実装時の補足（DS-19）: 練習のリンクは独立の段落（`p.sub.small`）で、参加者向けリンクの段落の上に置く。文言は定数 `PRACTICE_LINK_TEXT`。

### 1.9 `src/presentation/admin/main.ts`（コンポジションルート）
- before: Supabase クライアント・リポジトリ・通知・ゲートウェイ・パーサー・セッション・各サービスを組み立て、`bindAdminHandlers`・`renderAdminApp`・`session.restore()`・`workspace.start()`。
- after: 練習用の具象クラスを組み立てる: `LocalStoragePracticeSessionStore(resolveLocalStorage(), logger)`、`PairingPlanner(new MathPairingRandom())`、`PracticeWorkspace(store, { newSessionId: () => crypto.randomUUID(), today: () => formatLocalDate(new Date()), now: () => new Date() }, logger)`、`PracticeRoundService`、`PracticeRosterImportService(workspace, new TextDecoderRosterCsvReader(new ImportTextDecoder(), { maxBytes: 1_048_576 }), new RosterCsvParser())`、`PracticeRemoteService(new SupabasePracticeSessionRepository(client, new PracticeSessionMapper(), translator, { requestTimeoutMs: READ_TIMEOUT_MS }), new SupabasePracticeUploadGateway(client, new PracticeUploadResultMapper(), translator, logger, { requestTimeoutMs: WRITE_TIMEOUT_MS }), workspace, logger)`。`services.practice` に渡し、`renderAdminApp` の入力に `practice: practiceWorkspace.model()` を足す。`practiceWorkspace.start()` は `bindAdminHandlers` の前に呼ぶ（最初の描画で練習会が復元済みになる）。`resolveLocalStorage()` は閲覧ページの `resolveStorage` と同じ形（取得時に例外が出る環境で null）。
- 新規の小さな共有部品: `src/shared/format-date.ts` の `formatLocalDate(date: Date): string`（端末の現地の日付を `YYYY-MM-DD` で返す。年月日はゼロ埋め）。
- 後方互換: 既存の組み立ては不変。練習の組み立てが失敗しても（例: 保存領域なし）交流戦の機能は動く（`LocalStoragePracticeSessionStore` は例外を出さない）。

## 2. 閲覧ページ

### 2.1 `src/application/viewer/round-navigation.ts`
- before: `PinnedRounds` の説明「キーは画面ID（`ViewerRoute`）と同じ」。`interface PinnedRounds { home: number | null; round: number | null }`。
- after: `export type RoundScreen = 'home' | 'round'`（ラウンドを持つ画面）を追加。`PinnedRounds` の説明を「キーは `RoundScreen` と同じ」に改める。型の形・`NO_PINNED_ROUNDS`・関数は不変。
- 変更理由: `ViewerRoute` に `practice` が加わっても、固定表示のキーの型が壊れないようにする（impact-analysis.md の型の整合）。呼び出し元: `viewer-home-query.ts`・`handlers.ts`（影響なし）。

### 2.2 `src/presentation/viewer/routing.ts`
- before: `type ViewerRoute = 'home' | 'round'`。`parseHash` は `#/round`・`#/all` で `round`、それ以外は `home`。
- after: `type ViewerRoute = RoundScreen | 'practice'`。`isRoundScreen(route: ViewerRoute): route is RoundScreen` を追加。`parseHash` は `#/practice` で `practice`（先頭で判定）。その他は従来どおり。
- 呼び出し元: `render-app.ts`・`handlers.ts:67`・`main.ts:56`。試験（`routing.test.ts` ほか）。

### 2.3 `src/presentation/viewer/render-app.ts`
- before: `RenderDeps` は `query`・`selection`・`route`・`pickerOpen`・`saveFailed`・`loadingSlow`・`pinned`。`tabs(route)` は2つ。`buildScreen` は同期状態が `Failed`／`Loading` ならタブごと状態画面に置き換える。`bodyOf` は `route === 'home'` かそれ以外（現在ラウンド）。
- after:
  - `RenderDeps` に `readonly practice: PracticeViewerModel` と `readonly practiceView: 'list' \| 'total'` を追加。
  - `tabs(route)` に3つ目のタブ `tab('practice', M.tabPractice, '#/practice')`。
  - `buildScreen`: **先頭で `deps.route === 'practice'` を判定し、同期状態によらず** `renderPracticeScreen({ model: deps.practice, view: deps.practiceView, now }, tabs(route))` を返す（イベント未選択・取得失敗でも練習タブを開ける。approach.md 9）。それ以外は従来どおり。
  - `bodyOf` は `isRoundScreen(route)` の分岐の型のため `route` の絞り込みを行う（`practice` は到達しない）。
  - 名前選択のシート（`pickerOpen`）は練習タブでは開かない（`renderApp` の `deps.pickerOpen && model.snapshot !== null` の条件に `deps.route !== 'practice'` を加える）。
- 変更理由: 練習タブを同期状態の分岐の外で描く経路と3つ目のタブ。
- 後方互換: 既存の2タブの描画は不変。

### 2.4 `src/presentation/viewer/handlers.ts`
- before: `HandlerContext` は `root`・`syncService`・`selection`・`query`・`rerender`・`ui`。`ViewerUiState` は `pickerOpen`・`saveFailed`・`loadingSlow`・`pinned`。`showRound` は `parseHash(location.hash)` をキーに固定表示を更新。`onHashChange` は固定表示をリセットして `refresh`。購読は `syncService`。
- after:
  - `HandlerContext` に `readonly practice: PracticeViewerService`。`ViewerUiState` に `practiceView: 'list' \| 'total'`（初期 `list`）。
  - `showRound`: `const route = parseHash(location.hash); if (!isRoundScreen(route)) return false;` を先頭に加え、キーに `route` を使う（`practice` で固定表示を作らない）。
  - `onClick` の `switch` の `default` の前に、`practice-*` を `handlePracticeAction`（`handler-practice.ts`）へ振り分ける。
  - `onHashChange`: 固定表示のリセットのあと、`parseHash(location.hash) === 'practice'` なら `practice.closeSession()` と `void practice.load()`（タブを開いたときに読む。AC-103）。
  - 起動時: `bindHandlers` の最後に、最初から `#/practice` で開かれていれば `void practice.load()`。
  - 購読: `practice.subscribe(() => refresh())` を追加し、解除関数の中で解除する。`syncService` の購読・再取得（`retry`）は練習タブと無関係に従来どおり。
- 後方互換: 既存の操作・条件は不変。

### 2.5 `src/presentation/viewer/main.ts`
- before: `SupabaseEventRepository`・`ViewerSyncService`・`ParticipantSelection`・`ViewerHomeQuery` を組み立て、`rerender` で `renderApp` に既存の `RenderDeps` を渡す。
- after: `PracticeViewerService(new SupabasePracticeSessionRepository(client, new PracticeSessionMapper(), translator, { requestTimeoutMs: REQUEST_TIMEOUT_MS }), logger, () => new Date())` を組み立て、`bindHandlers` に渡し、`rerender` の `RenderDeps` に `practice: practice.model()`・`practiceView: ui.practiceView` を足す。`SupabaseErrorTranslator` は既存の1インスタンスを共有する。
- 後方互換: `syncService.start()`・既存の同期は不変。

### 2.6 `src/presentation/viewer/view-text.ts`
- before: `VIEWER_MESSAGES` に `tabHome`・`tabRound` など。
- after: `tabPractice: '練習'` を1項目追加する。練習タブの本文の文言は新規 `practice-view-text.ts`（`view-text.ts` は231行で目安超過のため増やさない）。

## 3. CSS（追加のみ）
- `src/presentation/styles/admin.css`: 練習の画面の部品（`.practice-*`: 切り替えボタン列・点数の部品〔`.practice-score`〕・ラウンドカード・成績の表・設定のスイッチ・人の選択ボタン列・取込結果）。既存のクラスと変数（`--accent`・`--line`・`--surface` など）を使い、新しい色の変数は足さない。タップ領域は48px以上、幅320pxで横にずれない。`.tabbar` は6タブでも幅360pxで収まるよう `flex: 1 1 0; min-width: 0` の既存の指定を確認し、足りなければ文字を小さくせず `padding` を詰める。
- `src/presentation/styles/viewer.css`: 練習タブの部品（`.practice-*`: 練習日のボタン・切り替え・成績の表・ラウンドカード）。`.tabs` は3つで収まる幅を確認。
- `src/presentation/styles/base.css`: 変更なし（見込み）。
- 試験: `tests/presentation/styles/contrast.test.ts` は CSS の変数から色の組み合わせを検査する。新しい組み合わせ（既存の変数どうし）を足す場合は、試験の組み合わせの一覧に追加する。

## 4. 変更しないもの（確認結果）
- `src/presentation/admin/render-dialog.ts`・`messages.ts`・`render-edit.ts` ほか交流戦の画面: 変更なし（練習のダイアログ・文言は別ファイル）。
- `AdminCommandGateway`・`AdminSession`・`AuthorizedCommandExecutor`・`AdminWorkspace`・`EventRepository`・`ViewerSyncService`・`SnapshotMapper`・`get_snapshot`・既存テーブル・既存RPC・既存の9本のマイグレーション・`scripts/check-dist.mjs`・`scripts/lib/dist-check.mjs`・`deploy.yml`・`package.json`・`eslint.config.js`。
- ESLint の確認結果: 新しいフォルダ（`src/domain/practice/`・`src/application/admin/practice/`・`src/application/viewer/practice/`）は既存の `files` パターン（`src/domain/**`・`src/application/admin/**`・`src/application/viewer/**`）の範囲内。`infrastructure/supabase/` は `@/domain/`・`@/shared/` だけ、`infrastructure/admin/` は `application/admin/ports/` と `supabase-error-translator` を許す既存の許可リストで足りる。変更不要。
