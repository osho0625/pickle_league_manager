# 関数仕様書: dev-page

> 本書は変更WF 202612071524-team-mode-redesign（チーム対応と運営・公開ページの作り直し）で新設した成果物 **dev-page**（開発者ページ。`dev/index.html`）の関数部分（プレゼンテーション層）の仕様である。差分設計 delta-design-dev-page.md と delta-gui-design.md 2.7 を、実装（`src/presentation/dev/`）に合わせて反映した。差分設計の原本は `changes/202612071524-team-mode-redesign/` に履歴として残す。
> **開発者PIN・運営PINの値は、本書にもどのファイルにも書かない。**

## 概要

- 対象プログラム成果物: dev-page（開発者ページ。公開ページ・運営ページとは別の HTML エントリ。3エントリ分離は `check:dist` で検査する）
- 設計モデル: 関数部分＝プレゼンテーション層。クラス化部分（`DevSession`・`TeamAdminService`・`DevGateway`・`SupabaseDevGateway`・`DevOperationError`）は object-design-dev-page.md。ドメイン（`TeamId`・`TeamDisplayName`・`ShareLinkBuilder`）は object-design-shared-logic-domain.md の「T. チーム」。
- 上流成果物: gui-design.md（D-LOGIN・D-TEAMS・D-DLG）、usecases（UC-052・UC-053）、user-requirements.md（UR-064・UR-065）
- 配置先: `dev/index.html`（`<div id="app">`・`src/presentation/dev/main.ts` を読み込む。`noindex`。アイコンは運営ページと同じ `public/icons/admin-*.png`）、`src/presentation/dev/`（`main.ts`・`dev-ui-state.ts`・`render-dev-app.ts`・`render-login.ts`・`render-teams.ts`・`render-dialogs.ts`・`render-qr-code.ts`・`handlers.ts`・`messages.ts`・`public-url.ts`・`dom.ts`）、`src/presentation/styles/dev.css`。
- 方針: (1) 判断・変換（`describeLogin`・`describeOperationError`・`isDeleteConfirmed`・`buildPublicBaseUrl`）と描画・ハンドラを分ける。(2) 動的文字列は `textContent`・`createElement` 経由のみで、`innerHTML` を使わない（`dom.ts` の `h`。閲覧・運営の `h` と同じ仕様。ページ間でコードを共有しない＝相互 import 禁止のため重複を許容）。(3) **localStorage・sessionStorage を一切使わない**（AC-116）。開発者PINはメモリ内（`DevSession`）だけで保持し、入力欄の値は送信後に必ず空にする。(4) 文言に入力値・PIN・内部コードを含めない。(5) 保存系ボタンは送信中（`busy`）は無効にする。

## 関数一覧

| # | 関数名 | 区分 | 役割（1文） |
|---|---|---|---|
| 1 | `main` | 起動 | コンポジションルート。`DevGateway`・`DevSession`・`TeamAdminService` を組み立てて描画する |
| 2 | `createDevUiState` / `resetToLoggedOut` / `openDialog` / `closeDialog` / `isDeleteConfirmed` | 状態 | 画面状態の生成・遷移・削除確認の一致判定（純粋） |
| 3 | `describeLogin` | 純粋 | ログイン結果（`DevLoginOutcome`）を文言にする |
| 4 | `describeOperationError` | 純粋 | `DevOperationError` を、表示する欄と文言にする |
| 5 | `lockedText` | 純粋 | ロック解除までの秒数を「N分後に再試行してください」にする（分に切り上げ。最小1分） |
| 6 | `buildPublicBaseUrl` | 純粋 | 開発者ページの現在のURLから、公開ページのルートURL（`dev/` を除く）を作る |
| 7 | `renderDevApp` / `renderDevConfigError` | 描画 | 画面全体（ログイン前後・ダイアログ）／設定不備の全画面メッセージ |
| 8 | `renderDevLogin` | 描画 | D-LOGIN（開発者PIN入力・ログイン・公開ページへ戻るリンク） |
| 9 | `renderDevTeams` | 描画 | D-TEAMS（チームを作成・一覧・各行の操作） |
| 10 | `renderDevDialog` | 描画 | D-DLG（作成・表示名の変更・運営PINの再設定・削除・QR） |
| 11 | `renderQrCode` | 描画 | 公開ページURLのQRを `<canvas>` に描く（`qrcode` を動的 import） |
| 12 | `bindDevHandlers` | イベント | 各操作のハンドラを登録する（クリック・送信・入力の委譲） |

## 各関数の仕様

### 1. `main`
- **役割**: 起動処理（コンポジションルート）。
- **処理**: `readConnectionConfig`→`SupabaseClientFactory.create`→`SupabaseDevGateway(client, DevRpcSerializer, DevRpcResultMapper, SupabaseErrorTranslator, logger, { requestTimeoutMs: 15_000 })`→`DevSession(gateway)`→`TeamAdminService(session, gateway, buildPublicBaseUrl(location.href))`→`createDevUiState()`→`bindDevHandlers({ root, session, admin, ui, render, drawQr: renderQrCode, copyText: navigator.clipboard.writeText })`→`render()`。INFOログ「開発者ページを起動」。
- **例外**: `ConfigurationError`・想定外は `renderDevConfigError` を表示（キー・URL の値は出さない）。**localStorage・sessionStorage は参照しない**。
- **テスト観点**: 環境変数欠落で設定エラー、起動直後は必ずログイン画面（PIN は復元しない。AC-116）。

### 2. 画面状態（`dev-ui-state.ts`）
- `DevDialog = { kind: 'Create' } | { kind: 'Rename'; teamId; currentName } | { kind: 'ResetPin'; teamId } | { kind: 'Delete'; teamId } | { kind: 'Qr'; teamId; url }`。
- `DevUiState = { screen: 'LoggedOut' | 'LoggedIn'; loginMessage: DevMessage | null; verifying: boolean; teams: readonly DevTeamEntry[]; listFailed: boolean; notice: string | null; dialog: DevDialog | null; dialogError: DevOperationMessage | null; busy: boolean }`。**入力中の PIN 文字列は持たない**。
- `createDevUiState(): DevUiState`（ログアウトの初期値）、`resetToLoggedOut(state, message | null): void`（一覧・ダイアログ・通知を捨ててログアウトへ。開発者PINの拒否・ロック時に呼ぶ）、`openDialog(state, dialog)`・`closeDialog(state)`（エラー・busy も初期化）、`isDeleteConfirmed(teamId: string, input: string): boolean`（入力が削除対象のチームIDと完全一致のとき true。削除ボタンの有効化に使う）。
- テスト観点: ログアウトで一覧・通知が残らない、削除確認の完全一致（大文字小文字・前後空白は不一致）。

### 3. `describeLogin(outcome: DevLoginOutcome): DevMessage | null`
- `Success`→`null`、`Rejected`→error「開発者PINが正しくありません」（残り回数は出さない。運営PINでも同じ。AC-084）、`Locked`→warn（`lockedText(retryAfterSeconds)`）、`NotSet`→error「開発者PINが設定されていません」、`CommunicationError`→error「通信に失敗しました。接続を確認してもう一度お試しください」。

### 4. `describeOperationError(error: DevOperationError): { field: 'teamId' | 'form'; text: string }`
- `TeamIdTaken`→teamId「このチームIDはすでに使われています」、`TeamIdReserved`→teamId「このチームIDは予約されているため使えません」、`TeamNotFound`→form「チームが見つかりません。一覧を更新しました」、`ConfirmMismatch`→form「確認のチームIDが一致しません」、`Validation`→form「入力内容を確認してください（チームID・表示名・運営PINの形式）」、`DevPinRejected`→form「開発者PINが正しくありません」、`DevLocked`→form（`lockedText`）、`Communication`→form「通信に失敗しました。一覧を読み直して結果を確認してください」、`ServiceUnavailable`→form「サービスを利用できません。しばらくしてからお試しください」、`Unexpected`→form「予期しないエラーが発生しました」。`field === 'teamId'` はチームID欄の直下、`form` はダイアログ内（`role="alert"`）に出す。入力値を文言に含めない。
- 補助定数: `PIN_ADVICE`「推測されにくい PIN を使ってください（12文字以上を推奨。8文字未満は受け付けません）」（作成・運営PIN再設定の PIN 欄の下。表示のみで保存・拒否はしない。サーバーの検査は8〜64文字）、`TEAM_ID_HINT`「英小文字・数字・ハイフン。3〜30文字。作成後は変更できません」、`RESET_PIN_NOTE`「このチームの全端末のログインが切れます」、`EMPTY_TEAMS_TEXT`「チームはまだありません」、`LIST_FAILED_TEXT`「チーム一覧を取得できませんでした」、`SUCCESS_TEXT`（作成「チームを作成しました」・変更「表示名を変更しました」・再設定「運営PINを再設定しました」・削除「チームを削除しました」。PIN・入力値を含めない）。

### 5〜6. `lockedText` と `buildPublicBaseUrl`
- `lockedText(retryAfterSeconds: number): string`: `Math.max(1, Math.ceil(秒 / 60))` 分として「{N}分後に再試行してください」。
- `buildPublicBaseUrl(locationHref: string): string`: 開発者ページ `…/dev/`（`dev/index.html`・`dev`）以降（クエリ・ハッシュ含む）を除いた公開ページのルート（末尾は `/`）。不正な URL は `TypeError`。`TeamAdminService.publicUrl(teamId)` が `ShareLinkBuilder.publicUrl(teamId, baseUrl)`（`<ルート>?team=<チームID>`）で QR の URL を作る（AC-091）。

### 7〜10. 描画関数

| 関数 | 引数 → 戻り値 | 内容 |
|---|---|---|
| `renderDevApp(root, ui)` | → `void` | `ui.screen` により `renderDevLogin`／`renderDevTeams` を描き、`ui.dialog` があれば `renderDevDialog` を `showModal` する。再描画で入力欄のフォーカスを維持する。描画例外は捕捉してERRORログ |
| `renderDevConfigError(root)` | → `void` | 設定不備の全画面メッセージ（値は出さない） |
| `renderDevLogin(props: DevLoginProps)` | → `HTMLElement` | 開発者PIN欄（`DEV_PIN_INPUT_ID`＝`dev-pin-input`・`type="password"`）・「ログイン」（`DEV_LOGIN_SUBMIT_ID`＝`dev-login-submit`。確認中は無効）・メッセージ（error は `role="alert"`、warn は `role="status"`）・「公開ページへ戻る」リンク（`BACK_LINK_TEXT`） |
| `renderDevTeams(props: DevTeamsProps)` | → `HTMLElement` | 「チームを作成」ボタン（`data-action="create"`）、成功通知（`role="status"`）、一覧（チームID・表示名と、各行「QR」「表示名を変更」「運営PINを再設定」「削除」〔赤。48px以上〕）。0件は `EMPTY_TEAMS_TEXT`、取得失敗は `LIST_FAILED_TEXT`＋「再読み込み」。「更新」ボタン（`data-action="reload"`）と「公開ページへ戻る」リンク。ログアウトのボタンは置かない（ページを離れるとメモリ内の PIN が消える） |
| `renderDevDialog(props: DevDialogProps)` | → `HTMLElement`（`<dialog id="dev-dialog">`） | 種別ごと: **Create**（チームID `dev-team-id`・表示名 `dev-display-name`・運営PIN `dev-new-pin`。`TEAM_ID_HINT`・`PIN_ADVICE`。エラーは該当欄の直下）、**Rename**（表示名のみ。チームIDの編集欄は置かない。AC-088・109）、**ResetPin**（運営PIN `dev-new-pin`。`RESET_PIN_NOTE`・`PIN_ADVICE`）、**Delete**（削除するチームIDの確認入力 `dev-confirm-id`。**`isDeleteConfirmed` が true になるまで「削除する」を無効**。キャンセルが既定フォーカス）、**Qr**（URL のテキスト `dev-qr-url`・「コピー」・QR の `<canvas id="dev-qr-canvas">`）。Escape・キャンセルで閉じる。PIN 欄は `type="password"` `autocomplete="off"` |

- テスト観点（共通）: 360px 幅で横スクロールなし、タップ領域48px以上、ダイアログのフォーカストラップ・Escape、危険操作（削除）の確認、色以外（文言・記号）でも区別できる。

### 11. `renderQrCode(canvas: HTMLCanvasElement, url: string): Promise<void>`
- 運営ページの同名関数と同じ方式（`await import('qrcode')`・誤り訂正M・白地黒・余白4）。生成失敗は例外を送出し、呼び出し側が URL 表示を継続する。QR の内容は公開ページのチーム別URL（AC-091・095）。

### 12. `bindDevHandlers(deps: DevHandlerDeps): void`
- `DevHandlerDeps = { root; session: DevSession; admin: TeamAdminService; ui: DevUiState; render: () => void; drawQr; copyText }`。`root` で委譲する。
- **クリック（`data-action`）**: `create`（作成ダイアログを開く）・`rename`／`reset-pin`／`delete`／`show-qr`（`data-team-id` のチームのダイアログを開く。QR は `admin.publicUrl(teamId)`）・`close-dialog`・`reload`（一覧の再取得）・`copy-url`（`copyText`）・（ログアウトのボタンはない。開発者PINの拒否・ロック時に `session.logout()`→`resetToLoggedOut` を内部で呼ぶ）。
- **送信（`data-form`）**: `login`（`DevSession.login(pin)`→`describeLogin`。成功で `TeamAdminService.list()`・`screen='LoggedIn'`。入力欄を空にする）、`create`（`TeamAdminService.create`）・`rename`・`reset-pin`（`resetPin`。RPC は `dev_reset_operator_pin`）・`delete`（`remove`。確認入力の不一致は `ConfirmMismatch` を送信前に返す＝二重防御。サーバーも `CONFIRM_MISMATCH`）。成功でダイアログを閉じ、一覧を再取得し、`SUCCESS_TEXT` を出す。**PIN 欄（`dev-new-pin` ほか）は送信の成否によらず空にする**（`clearPinFields`）。
- **入力（`input`）**: 削除の確認入力の変化で「削除する」の有効・無効を更新する（再描画しない）。
- **失敗**: `DevPinRejected`・`DevLocked`（開発者PINの拒否・ロック）→ `resetToLoggedOut`＋`describeLogin` の文言でログイン画面へ戻す（メモリ内の PIN を破棄）。`Communication`・`TeamNotFound` → 一覧を読み直し、ダイアログ内に `describeOperationError` の文言を出す。その他 → ダイアログ内に表示（`field` により欄の直下またはダイアログ全体）。例外は外へ送出しない（ERRORログ）。
- テスト観点: 作成の検証エラー（チームID重複・予約語・形式）、表示名の変更でチームIDが変わらない、削除は一致するまで押せない、PIN 欄が成否によらず空になる、開発者PINの失敗・ロックでログイン画面に戻る、運営PINでは入れない（AC-084・086〜092・133）。

## 外部連携の技術的実装情報

| カテゴリ | 内容 |
|---|---|
| 外部ライブラリ | `qrcode` 1.5.4系（動的 import。運営ページと同じ） |
| RPC（インフラ層が呼ぶ。書込み RPC 名は閲覧バンドルに含めない） | `dev_login`・`dev_list_teams`・`dev_create_team`・`dev_rename_team`・`dev_reset_operator_pin`・`dev_delete_team`（開発者PINは毎回 `p_pin` として送る。メモリ内保持。infra-interface-design.md） |
| ビルド・検査 | `vite.config.ts` の `rollupOptions.input` に `dev: dev/index.html`。`check:dist` は3エントリ（閲覧・運営・開発者）を検査し、開発者バンドルに運営・閲覧のソース・SheetJS を含めない。`eslint` の import ルールで dev を第3の独立ページとして相互 import を禁止 |
| 未確認事項 | `navigator.clipboard` の iOS Safari での権限挙動（実機確認） |
