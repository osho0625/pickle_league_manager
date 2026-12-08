# オブジェクト設計: dev-page（開発者ページ。アプリケーション層・インフラ層・プレゼンテーション層）

> 本書は変更WF 202612071524-team-mode-redesign で新設した成果物 **dev-page**（開発者ページ。`dev/index.html`）のオブジェクト設計である。差分設計 delta-object-design.md 3章・delta-design-team-auth.md 3章・delta-design-dev-page.md を、実装の最終形（design-sync-log.md の DS-13・DS-15・DS-47・DS-59〜63 の補足を含む）に合わせて反映した。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/` に履歴として残す。
> 配置先: `src/application/dev/`・`src/infrastructure/dev/`・`src/presentation/dev/`。ドメイン層は自前で持たず、shared-logic の `src/domain/team/`（`TeamId`・`TeamDisplayName`・`DisplayMode`・`ShareLinkBuilder`。object-design-shared-logic-domain.md の「T. チーム」）を使う。
> 開発者PIN・運営PINの値は、本書にもどのファイルにも書かない。

## 設計方針

- 責務: 開発者（チームを作り管理する人）の操作 REQ-C-014・015。チームの作成・一覧・表示名の変更・運営PINの再設定・削除と、公開 URL・QR の表示。
- **dev-page は viewer-page・admin-page を import しない**（例外: 運営PINの形式判定 `application/admin/pin-format.ts` の1ファイルだけ。逆方向は例外なし。3ページが共有してよいのは shared〔`src/domain`・`src/shared`〕だけ。ESLint の許可リスト。M-6）。閲覧バンドルに開発者のコード・書き込み RPC 名を含めない（`check:dist` の3エントリ分離。D1）。
- **開発者PINはメモリ内のみ**で保持する。localStorage・sessionStorage・ログ・結果・エラーのどこにも出さない。ページを閉じる・リロードすると消える（ログイン保持なし。AC-116）。各操作の RPC に開発者PINを毎回付ける（トークン方式ではない）。
- 画面は判断（入力検証・削除確認）をアプリケーション層に任せ、描画とイベントだけを持つ。外部アクセスは `DevGateway`（ポート）経由のみ。
- 設計時の考慮事項: (1)仕様拡張: 開発者の操作の追加は `DevGateway` のメソッド＋`TeamAdminService` のメソッド＋ダイアログの追加。(2)GoF: ポート（`DevGateway`）に対する Adapter（`SupabaseDevGateway`）。判断と描画の分離（`DevUiState` は純粋な状態関数）。

## クラス一覧

| クラス／インターフェース | 層 | 責務（1文） | 依存（コンストラクタ引数） |
|---|---|---|---|
| `DevSession`（`dev-session.ts`） | application | 開発者PINをメモリ内のみで保持するセッション。ログイン（`dev_login`）の成否だけを判断する | `gateway: DevGateway` |
| `TeamAdminService`（`team-admin-service.ts`） | application | チームの作成・一覧・表示名変更・運営PIN再設定・削除・公開 URL の組み立て。入力は先に検査し、不正なら送信しない | `session: DevSession`・`gateway: DevGateway`・`publicBaseUrl: string` |
| `DevOperationError`（`dev-operation-error.ts`） | application | 開発者操作の失敗の型（`kind`・`retryAfterSeconds?`） | なし |
| `DevGateway`（ポート。`ports/dev-gateway.ts`） | application | 開発者RPC（6操作）の契約 | 実装: `SupabaseDevGateway` |
| `SupabaseDevGateway`（`supabase-dev-gateway.ts`） | infrastructure | 開発者RPCを呼び出し、結果を `DevResult` で返す | `client`・`DevRpcSerializer`・`DevRpcResultMapper`・`translator`・`logger`・`{requestTimeoutMs}` |
| `DevRpcSerializer`・`DevRpcResultMapper`（`dev-rpc-serializer.ts`・`dev-rpc-result-mapper.ts`） | infrastructure | RPC引数の組み立て／応答 `{ok, code}` の写像（純粋） | なし |
| 画面（`main`・`render-dev-app`・`render-login`・`render-teams`・`render-dialogs`・`render-qr-code`・`handlers`・`messages`・`dev-ui-state`・`dom`・`public-url`） | presentation | 開発者ページの画面・操作・描画 | 下記 |

## アプリケーション層（`src/application/dev/`）

### `DevGateway`（ポート）と型

- `DevResult<T> = { ok: true; value: T } | DevFailure`。`DevFailure = { ok: false; code: DevErrorCode; retryAfterSeconds?: number }`。**残り回数 `remainingAttempts` は持たない**（サーバーも返さない。画面は「開発者PINが正しくありません」だけを表示。M-4）。
- `DevErrorCode`（12種）: `DEV_PIN_INVALID`・`DEV_LOCKED`・`DEV_PIN_NOT_SET`・`TEAM_ID_TAKEN`・`TEAM_ID_RESERVED`・`TEAM_NOT_FOUND`・`CONFIRM_MISMATCH`・`VALIDATION`・`COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`・`UNEXPECTED`。
- `DevTeamEntry = { id: TeamId; displayName: TeamDisplayName; mode: DisplayMode }`（`dev_list_teams` の戻りにモードが無いため、`SupabaseDevGateway` は常に `unselected` を返す。**一覧画面はモード列を出さない**。DS-47・DS-59）。
- メソッド（第1引数はいずれも開発者PIN。検証済みの型を受け取る。`deleteTeam` の確認IDだけ `string`＝`CONFIRM_MISMATCH` で受ける。DS-13）:

| メソッド | RPC | 引数 | 戻り |
|---|---|---|---|
| `login(pin)` | `dev_login` | `p_pin` | `DevResult<void>` |
| `listTeams(pin)` | `dev_list_teams` | `p_pin` | `DevResult<readonly DevTeamEntry[]>` |
| `createTeam(pin, teamId, displayName, newPin)` | `dev_create_team` | `p_pin`・`p_team_id`・`p_display_name`・`p_new_pin` | `DevResult<void>`（`TEAM_ID_TAKEN`・`TEAM_ID_RESERVED`・`VALIDATION`） |
| `renameTeam(pin, teamId, displayName)` | `dev_rename_team` | `p_pin`・`p_team_id`・`p_display_name` | `DevResult<void>`（ID は変えない。AC-088・109） |
| `resetOperatorPin(pin, teamId, newPin)` | `dev_reset_operator_pin` | `p_pin`・`p_team_id`・`p_new_pin` | `DevResult<void>`（そのチームの全トークンが失効する。AC-089・029） |
| `deleteTeam(pin, teamId, confirmTeamId)` | `dev_delete_team` | `p_pin`・`p_team_id`・`p_confirm_team_id` | `DevResult<void>`（`CONFIRM_MISMATCH`） |

- **引数名の規則（D-T13・M-1）**: クライアントのバンドルに出る名前（関数名・引数名・応答の項目名）に、`check:dist` の禁止語（`admin_pin`・`dev_pin`・`team_pin`・`pin_hash`・`token_hash`・`admin_token`）を含めない。開発者PINは `p_pin`、新しい運営PINは `p_new_pin`。旧案の `dev_reset_team_pin` は `team_pin` を含むため `dev_reset_operator_pin` に改名した。

### `DevSession`

- 役割: 入力＝開発者PIN・`dev_login` の結果。出力＝`DevLoginOutcome`。責務外: 通信の具体（ゲートウェイ）、画面。
- `DevLoginOutcome = { kind: 'Success' } | { kind: 'Rejected' } | { kind: 'Locked'; retryAfterSeconds } | { kind: 'NotSet' } | { kind: 'CommunicationError' }`（ログインで起きるのは `DEV_PIN_INVALID`・`DEV_LOCKED`・`DEV_PIN_NOT_SET` と通信系だけの想定。それ以外は `CommunicationError` に寄せる。DS-15）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `login` | `(pin: string)` | `Promise<DevLoginOutcome>` | `gateway.login(pin)`。成功で PIN をメモリに保持する | メモリ保持 | なし（結果で返す） |
| `isLoggedIn` | `()` | `boolean` | ログイン済みか | なし | なし |
| `pin` | `()` | `string` | 保持している開発者PIN（`TeamAdminService` からのみ参照する内部用。未ログインは例外） | なし | あり（未ログイン） |
| `logout` | `()` | `void` | PIN をメモリから消す（操作中に `DEV_PIN_INVALID`・`DEV_LOCKED` が返ったときも破棄してログイン画面へ戻す。DS-63） | メモリ消去 | なし |

### `TeamAdminService`

- 役割: 入力＝チームID・表示名・運営PIN（文字列）。出力＝一覧・成否。**不正な入力は送信しない**（`TeamId`・`TeamDisplayName`・`isValidPinFormat` で先に検査。サーバーも同じ規則で検証する二重防御）。

| メソッド | 引数 | 戻り値 | 処理概要 |
|---|---|---|---|
| `list` | `()` | `Promise<readonly DevTeamEntry[]>` | `listTeams`。失敗は `DevOperationError` |
| `create` | `(teamId: string, displayName: string, newPin: string)` | `Promise<void>` | `TeamId.create`・`TeamDisplayName.create`・`isValidPinFormat`（8〜64文字）で検査→`createTeam`。応答・画面に運営PINを再表示しない（AC-086・092・106〜111） |
| `rename` | `(teamId, displayName)` | `Promise<void>` | `renameTeam`（ID は変更不可。UI に ID の編集欄を置かない。AC-088） |
| `resetPin` | `(teamId, newPin)` | `Promise<void>` | `isValidPinFormat`→`resetOperatorPin`。成功の通知にPINを含めない（AC-089） |
| `remove` | `(teamId: string, confirmTeamId: string)` | `Promise<void>` | **`confirmTeamId` が `teamId` と一致しなければ送信せず `ConfirmMismatch`**（二重防御。サーバーも検査。AC-090・133） |
| `publicUrl` | `(teamId: string): string` | 公開ページの URL | `ShareLinkBuilder.publicUrl(TeamId, baseUrl)`（運営の共有画面と同じ関数。AC-091） |

### `DevOperationError`

- `kind`: `DevPinRejected`・`DevLocked`・`TeamIdTaken`・`TeamIdReserved`・`TeamNotFound`・`Validation`・`ConfirmMismatch`・`Communication`・`ServiceUnavailable`・`Unexpected`。`retryAfterSeconds?`（`DevLocked`）。入力した PIN（運営PIN・開発者PIN）を結果・エラーに含めない（AC-092。`redactSecrets` の対象）。通信失敗・`TEAM_NOT_FOUND` のあとは一覧を自動で読み直す（実行済みか不明なため。DS-62）。

## インフラ層（`src/infrastructure/dev/`）

- `SupabaseDevGateway`: `DevGateway` の実装。6つの RPC を `client.rpc(...)` で1回ずつ呼ぶ。タイムアウトは書き込み系と同じ（15秒。bcrypt 検証を含むため）。通信・HTTPの失敗は `SupabaseErrorTranslator` の種別を `COMMUNICATION`／`TIMEOUT`／`SERVICE_UNAVAILABLE`／`UNEXPECTED` の `DevResult` に変換する。**入力 PIN を例外メッセージ・ログに含めない**（`redactSecrets` を通す）。例外を送出しない。
- `DevRpcSerializer`（純粋）: 引数の組み立て（上表の引数名。検証済みの型の `.value` だけを使う）。
- `DevRpcResultMapper`（純粋）: 応答 `{ ok: true, ... }`・`{ ok: false, code, retry_after_seconds? }` を `DevResult` に写す。既知コード以外・形の不正は `UNEXPECTED`。`retry_after_seconds` は整数のみ採用。
- 変更理由・後方互換: 新規。閲覧バンドルが運営コード・qrcode・書き込み RPC 名を含めない `check:dist` の規則を緩めないため、開発者ページを別エントリにした（D1）。

## プレゼンテーション層（`src/presentation/dev/`）

| ファイル | 責務 |
|---|---|
| `main.ts` | コンポジションルート。`createSupabaseClient`（既存ファクトリ）→`SupabaseDevGateway`→`DevSession`・`TeamAdminService`→描画。**localStorage・sessionStorage は一切使わない**（AC-116）。`presentation/dev/main.ts` だけが `infrastructure/supabase`（ファクトリ）・`infrastructure/dev` を import できる |
| `dev-ui-state.ts` | 画面状態（純粋）: `DevUiState`（ログイン状態・チーム一覧・ダイアログ・メッセージ）。`DevDialog = Create \| Rename{teamId, currentName} \| ResetPin{teamId} \| Delete{teamId} \| Qr{teamId, url}`。関数 `createDevUiState`・`resetToLoggedOut`・`openDialog`・`closeDialog`・`isDeleteConfirmed(teamId, input)`（入力が一致するまで「削除する」を無効にする判定）。入力中の PIN 文字列は state に残さず、送信後に必ず空にする |
| `render-dev-app.ts` | 画面状態から全体を描く（DS-60。設計にない追加ファイル）。チームの一覧に「更新」ボタン（`data-action="reload"`。DS-61） |
| `render-login.ts` | D-LOGIN: 開発者PIN（`type=password`）・「ログイン」。失敗「開発者PINが正しくありません」（残り回数は出さない）、ロック「N分後に再試行してください」、未設定「開発者PINが設定されていません」 |
| `render-teams.ts` | D-TEAMS: 「チームを作成」＋一覧（チームID・表示名・各行「QR」「表示名を変更」「運営PINを再設定」「削除」〔赤〕）。0件は「チームはまだありません」。「公開ページへ戻る」リンク |
| `render-dialogs.ts` | D-DLG: 作成（チームID・表示名・運営PIN。説明「英小文字・数字・ハイフン。3〜30文字。作成後は変更できません」。エラーは該当欄の直下）、表示名の変更、運営PINの再設定（注記「このチームの全端末のログインが切れます」）、削除（削除するチームIDの入力欄。一致するまで無効）、QR（URL テキスト・コピー・QR）。PIN 欄の下に注記「推測されにくい PIN を使ってください（12文字以上を推奨。8文字未満は受け付けません）」（m-3。表示のみ） |
| `render-qr-code.ts` | `qrcode` を動的 import して QR を描画（運営の同名ファイルと同じ方式。3ページ相互 import 禁止のため重複を許容） |
| `handlers.ts`・`messages.ts` | 操作の束ね・文言（入力値を含まない）。`DEV_PIN_INVALID`・`DEV_LOCKED` が操作中に返ったらセッションを破棄してログイン画面へ戻す（DS-63） |
| `dom.ts`・`public-url.ts` | DOM 生成の小さな部品 `h`／公開ページのルート URL の組み立て `buildPublicBaseUrl(locationHref)`（`dev/` を除いた公開ページのルート。`location.origin + <base path>`。DS-60） |
| `styles/dev.css`（`src/presentation/styles/`） | 開発者ページのスタイル（DS-60。`base.css`・`admin.css` の部品クラスも再利用） |

- `dev/index.html`: HTML エントリ（`<div id="app">`・`<script type="module" src="/src/presentation/dev/main.ts">`）。アイコンは運営ページと同じ `public/icons/admin-*.png` を参照。`<meta name="robots" content="noindex">`。ビルドは `vite.config.ts` の `rollupOptions.input` に `dev: dev/index.html` を追加。公開ページからの接続点はパドルのアイコンを10回タップしたときの `dev/` への遷移だけ（公開ページの `PaddleTapCounter`）。
- チームID `dev` は予約語（パス `dev/` との衝突回避）。

## 依存関係とレイヤー規則

- 依存先: `src/domain/team/`（`TeamId`・`TeamDisplayName`・`DisplayMode`・`ShareLinkBuilder`）、共通の純粋関数（`Logger`・`redactSecrets`）、`src/domain/`・`src/shared/`・`application/dev/`、および運営ページの `application/admin/pin-format.ts`（`isValidPinFormat`。**この1ファイルだけ** ESLint の許可リストで import できる。運営PINの形式判定を運営ページと共用するため。状態・外部アクセスを持たない純粋関数）。依存元: `presentation/dev/main.ts` のみが具象を組み立てる。
- 禁止: viewer-page・admin-page への import（上記の `pin-format` 1ファイルを除く）、SheetJS・admin の練習コードへの依存。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | セッション（PIN保持）／チーム管理サービス／ゲートウェイ（通信）／変換（Serializer・Mapper）／画面状態／描画を分離 |
| O | 開発者操作の追加は RPC＋ゲートウェイ＋サービスのメソッド追加で対応 |
| L | `DevGateway` は例外を出さず `DevResult` で返す契約を守る |
| I | ポートは6操作に限る。画面はサービスだけを知る |
| D | 上位はポートに依存。具象は `main.ts` で注入 |
| テスタビリティ | `DevUiState`・`isDeleteConfirmed`・Serializer・Mapper は純粋で単体試験。ゲートウェイは試験用Supabase（専用チーム。globalSetup が作る。DS-92）の実RPC。ダミー不使用 |
| 秘密の取り扱い | 開発者PIN・運営PINはメモリ内のみ。ログ・結果・エラー・画面の再表示に出さない。PIN の値はどのファイルにも書かない |
