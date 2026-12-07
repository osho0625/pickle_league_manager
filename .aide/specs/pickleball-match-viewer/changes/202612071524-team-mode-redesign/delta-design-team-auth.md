# 差分設計: チーム・認可（トークン・運営PIN・開発者PIN）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」「修正対象の差分設計」より分割。
> 対象 REQ: REQ-C-001・002（チーム・移行の型の部分）・005・014・015・017。段階 S1〜S3・S5。
> 開発者PIN・運営PINの値は、本書にもどのファイルにも書かない。

## 1. 新規追加: チームのドメイン（`src/domain/team/`）

| ファイル | 型 | シグネチャ・規則（設計レベル） | AC |
|---|---|---|---|
| `team-id.ts` | `TeamId`（値オブジェクト） | `static create(raw: string): TeamId`（不正は `TeamIdError` を throw）／`static tryCreate(raw: string): TeamId \| null`／`value: string`／`equals(other)`。規則: 3〜30文字、`[a-z0-9-]`、先頭末尾は `[a-z0-9]`、予約語でない。順に検査し、最初の違反を返す（`TOO_SHORT`→`TOO_LONG`→`INVALID_CHARACTER`→`HYPHEN_AT_EDGE`→`RESERVED`）。変更用のメソッドを持たない | AC-001・106〜109 |
| `team-errors.ts` | `TeamIdError`・`TeamIdErrorCode`・`TeamDisplayNameError` | コードは上の5種と、表示名の `EMPTY`・`TOO_LONG` | AC-110 |
| `team-display-name.ts` | `TeamDisplayName` | `create(raw)`: 前後の空白を除き 1〜20文字。`value` | AC-110 |
| `reserved-team-ids.ts` | `ReservedTeamIds` | `static readonly LIST: readonly string[]`（34語。delta-infra-interface.md 1章）、`isReserved(id: string): boolean`（完全一致。`kpc-admin` は許可） | AC-108 |
| `team.ts` | `Team` | `{ id: TeamId; displayName: TeamDisplayName }`、`withDisplayName(name): Team`（ID は変えない） | AC-109 |
| `display-mode.ts` | `DisplayMode` | `'practice' \| 'match' \| 'unselected'`、`fromServer(raw: string \| null): DisplayMode` | AC-123・124 |
| `share-link-builder.ts` | `ShareLinkBuilder` | `static publicUrl(team: TeamId, baseUrl: string): string` → `${baseUrl}?team=${team.value}`（`baseUrl` は `#`・既存のクエリを含まない公開ページの絶対 URL。末尾の `/index.html` は付けない）。運営の共有画面と開発者ページの QR が共用 | AC-012・091・094・095 |

- テスト観点: 境界（2・3・30・31文字）、先頭末尾のハイフン、大文字・記号・日本語、予約語34語の全件、`kpc-admin`、表示名0・1・20・21文字・空白のみ。**DB の予約語との一致検証**（`tests/` が `supabase/migrations/20261210100000_team_mode.sql` を読み、一覧を抽出して `ReservedTeamIds.LIST` と集合比較。D-T02）。

## 2. 運営の認可（トークン）の差し替え

### 2.1 `AdminTokenStore`（ポート）と実装

| 項目 | before | after |
|---|---|---|
| ポート | `src/application/admin/ports/admin-pin-store.ts` の `AdminPinStore`（`load(): string \| null`・`save(pin): boolean`・`clear(): void`） | **削除**し、`src/application/admin/ports/admin-token-store.ts` の `AdminTokenStore`（`load(): AdminLogin \| null`・`save(login: AdminLogin): boolean`・`clear(): void`。例外を送出しない）を新設 |
| 型 | なし | `src/application/admin/ports/admin-login.ts`（`AdminTokenStore` と同じ `ports/` に置き、ポートから参照できるようにする）: `AdminLogin = { token: AdminToken; teamId: TeamId }`、`AdminToken`（ブランド付き string。ログ出力時は `redactSecrets` の対象） |
| 実装 | `infrastructure/admin/session-storage-admin-pin-store.ts`（sessionStorage `pickle.admin.pin.v1`） | **削除**し、`local-storage-admin-token-store.ts`（localStorage `pickle.admin.session.v1` に `{token, teamId}` の JSON。壊れた JSON・型不一致は破棄して `null`）。PIN は保存しない（AC-024） |
| 旧キー削除 | なし | `infrastructure/admin/legacy-storage-cleaner.ts`: `clean(): void`（sessionStorage `pickle.admin.pin.v1`、localStorage の `pickle.practice.` 接頭辞の全キーを削除。AC-134）。`main.ts` が `AdminSession.restore()` より前に1回呼ぶ（D-T06） |

### 2.2 `AdminSession`（`admin-session.ts`・`admin-session-model.ts`）

| 項目 | before | after |
|---|---|---|
| コンストラクタ | `(gateway, pinStore, logger)` | `(gateway, tokenStore, logger)` |
| ログイン | `login(pin, now): Promise<LoginOutcome>`（`verifyPin`→PIN をメモリ保持） | `login(teamId: string, pin: string, now: Date): Promise<LoginOutcome>`。(1) `TeamId.tryCreate` と `isValidPinFormat` で形式検査（不正は `InvalidFormat`。サーバーへ送らない）。(2) `gateway.login(teamId, pin)`。(3) 成功: 別チームのトークンが端末にあれば `gateway.logout(旧token)` をベストエフォートで呼び（失敗は無視）、`tokenStore.save({token, teamId})`、`Success{login, displayName, mode}`。(4) 失敗: `Rejected`（**残り回数を持たない**。サーバーの `PIN_INVALID` は、チームの存在・不在で同じ形で `remaining_attempts` を含まない。M-4）／`Locked{until}`／`CommunicationError`。AC-114・136 |
| PIN の保持 | `requirePin(): string`（メモリ） | **削除**。`requireToken(): AdminToken`（`LoggedIn` でなければ `NotLoggedIn`）と `current(): AdminLogin \| null` |
| 拒否通知 | `onPinRejected()`・`notice: 'PinRejected'` | `onTokenRejected()`（`tokenStore.clear()`＋`LoggedOut`＋`notice: 'TokenRejected'`）。`AdminSessionModel.notice` の型を `'TokenRejected' \| null` に |
| 復元 | `restore()`（PIN の有無で `LoggedIn`） | `restore()`（トークンの有無で仮に `LoggedIn`。次の RPC が `TOKEN_INVALID` なら `onTokenRejected`）。AC-025 |
| ログアウト | `logout()` | `logout()`: `gateway.logout(token)` をベストエフォート、`tokenStore.clear()` は必ず実行（AC-027）。後始末（`UndoRegistry.clear()`・`AdminWorkspace.stop()`・未送信キューの停止）は `main.ts` が束ねる |
| 維持 | `onLocked`・`tick`・`remainingLockSeconds`・`isValidPinFormat`（8〜64文字・制御文字なし） | 変更なし（AC-111・112。ロックはサーバーがチームごとに数える） |

### 2.3 `AuthorizedCommandExecutor`・`AdminCommandGateway`・`AdminOperationError`

| 対象 | before | after |
|---|---|---|
| `AuthorizedCommandExecutor.run<T>` | `operation: (pin: string) => Promise<GatewayResult<T>>`。`PIN_INVALID`→`PinRejected` | `operation: (token: AdminToken) => Promise<GatewayResult<T>>`。`TOKEN_INVALID`→`TokenRejected`（`session.onTokenRejected()`）。`PIN_INVALID`・`LOCKED`・`PIN_NOT_SET` の分類は `AdminSession.login` の経路にだけ残す。通信系の連続3回で `serviceSuspected`・`now` の注入は維持 |
| `AdminCommandGateway`（ポート） | `verifyPin`＋11メソッド（`renameSlot` を含む）。第1引数 `pin: string` | **13メソッド**。`login(teamId: string, pin: string): Promise<GatewayResult<LoginResult>>`、`logout(token)`、`setMode(token, mode: 'practice' \| 'match')` を追加。`verifyPin`・`renameSlot` を削除。他の10メソッド（`createEvent`・`setCurrentEvent`・`updateEventSettings`・`setCurrentRound`・`importMatchTable`・`openSlotFromRound`・`restoreOpenSlots`・`renameMember`・`restoreRenameMember`・`assignRestPlayer`）は第1引数を `token: AdminToken` に変更（10＋`login`・`logout`・`setMode` ＝13）。`GatewayErrorCode` に `TOKEN_INVALID` を追加（16→17種）。`LoginResult = { token; teamId; displayName; mode: DisplayMode }` |
| `AdminOperationError.kind` | `NotLoggedIn`・`PinRejected`・`Locked`・`Validation`・`Conflict`・`Communication`・`ServiceUnavailable`・`Unexpected` | ＋`TokenRejected`。`PinRejected`・`Locked` はログイン画面専用 |
| `SupabaseAdminCommandGateway`・`AdminRpcResultMapper` | RPC 引数 `p_pin`。`admin_verify_pin` | 引数 `p_token`。`login`→`team_login(p_team_id, p_pin)`、`logout`→`team_logout(p_token)`、`setMode`→`admin_set_mode(p_token, p_mode)`。`renameSlot`（`admin_rename_slot`）を削除。マッパーの既知コードに `TOKEN_INVALID` を追加。`AdminRpcPayloadSerializer` は変更なし |

- 呼び出し元の検索（インターフェース影響）: `requirePin`・`onPinRejected`・`AdminPinStore`・`verifyPin`・`PinRejected` を `src/`・`tests/` で検索し、すべて本節の置換先に追従する（影響は delta-design-existing-changes.md 3章に列挙）。

## 3. 開発者の認可（新規。`src/application/dev/`・`src/infrastructure/dev/`）

| ファイル | 内容 | AC |
|---|---|---|
| `application/dev/ports/dev-gateway.ts` | `DevGateway`: `login(pin)`・`listTeams(pin)`・`createTeam(pin, teamId, displayName, newPin)`・`renameTeam(pin, teamId, name)`・`resetOperatorPin(pin, teamId, newPin)`・`deleteTeam(pin, teamId, confirmTeamId)`。戻りは `DevResult<T>`（`ok` ／ `code`・`retryAfterSeconds`。残り回数は持たない） | AC-084・086〜093 |
| `application/dev/dev-session.ts` | `DevSession`: `login(pin): Promise<DevLoginOutcome>`、`pin(): string`（メモリ内。`LoggedIn` のときだけ）、`logout()`。PIN を localStorage・sessionStorage・ログに出さない。ページのリロードで消える | AC-116 |
| `application/dev/team-admin-service.ts` | `TeamAdminService`: `list()`・`create(teamId, displayName, newPin)`・`rename`・`resetPin`（`DevGateway.resetOperatorPin` を呼ぶ）・`remove(teamId, confirmTeamId)`（一致しなければ**送信せず** `ConfirmMismatch`）・`publicUrl(teamId)`（`ShareLinkBuilder`）。create・resetPin の前に `TeamId`・`TeamDisplayName`・`isValidPinFormat` で検査 | AC-086・091・111・133 |
| `application/dev/dev-operation-error.ts` | `DevOperationError.kind`: `DevPinRejected`・`DevLocked`・`TeamIdTaken`・`TeamIdReserved`・`TeamNotFound`・`Validation`・`ConfirmMismatch`・`Communication`・`ServiceUnavailable`・`Unexpected` | |
| `infrastructure/dev/supabase-dev-gateway.ts` | RPC `dev_login`・`dev_list_teams`・`dev_create_team`・`dev_rename_team`・`dev_reset_operator_pin`・`dev_delete_team`（引数名は `p_pin`・`p_new_pin`。4章の規則）。引数の PIN を例外メッセージ・ログに含めない（`redactSecrets` を通す） | AC-092 |
| `infrastructure/dev/dev-rpc-serializer.ts`・`dev-rpc-result-mapper.ts` | 引数の組み立てと `{ok, code}` の写像（`DEV_PIN_INVALID`・`DEV_LOCKED`・`DEV_PIN_NOT_SET`・`TEAM_ID_TAKEN`・`TEAM_ID_RESERVED`・`TEAM_NOT_FOUND`・`CONFIRM_MISMATCH`・`VALIDATION`） | |

## 4. TeamId の検証順序と RPC の命名規則（M-8・担当1 M-1）

- **検証順序（M-8）**: 画面入力・URL の `?team=`・localStorage から得た文字列は、まず `TeamId.tryCreate` で形式検証する。**検証済みの `TeamId` だけ**を `get_team`・`get_snapshot`・`get_practice_view` の引数、Realtime の `filter`（`team_id=eq.<値>`）、共有 URL の生成に渡す。`null`（不正）のときはサーバーへ送らず、「チームが見つからない」と同じ扱いにする（`TeamResolver` の分岐。公開側の設計は delta-design-presentation-viewer.md／担当2）。文字列連結でフィルタ・URL を組み立てる箇所は `TeamId.value` だけを使う（型で強制するため、これらのポートの引数は `string` ではなく `TeamId` にする）。
- **RPC の引数名の規則**: クライアントのバンドルに出る名前（関数名・引数名・応答の項目名）に、`check:dist` の禁止語（`admin_pin`・`dev_pin`・`team_pin`・`pin_hash`・`token_hash`・`admin_token`）を含めない。運営ログインと開発者の PIN は `p_pin`、開発者 RPC が受ける新しい運営 PIN は `p_new_pin`、トークンは `p_token`。開発者 RPC `dev_reset_team_pin` は `team_pin` を含むため **`dev_reset_operator_pin`** に改名した（delta-design-db-migration.md 4.3）。

## 5. 変更理由・後方互換

- 変更理由: 操作ごとに PIN を送る方式では、チームの識別・全端末のログイン失効・ログイン保持（AC-025〜029）を満たせない。認可の取得は `AdminSession`・`AuthorizedCommandExecutor`・ゲートウェイの3か所に集約済みのため、サービス・Undo は署名追従だけで済む（O-1）。
- 後方互換: **なし**（旧 PIN 方式の RPC・`AdminPinStore` は削除。D2。本番は全段階完了後に1回で切り替える。delta-design-release.md）。
- 失効の仕組み: 運営PIN再設定（`dev_reset_operator_pin`）とチーム削除はサーバーでそのチームの全トークン行を削除する。クライアントの次の RPC は `TOKEN_INVALID` を受け、ログイン画面へ戻る（AC-029・AC-041。未送信キューは保持）。
