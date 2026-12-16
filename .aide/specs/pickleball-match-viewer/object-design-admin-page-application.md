# アプリケーション層オブジェクト設計: admin-page

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_application, 対象成果物: admin-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 配置先（確定はphase10）: `src/application/admin/`。型表記はTypeScript風。依存先: ドメイン層（object-design-shared-logic-domain.md）。
> 内側処理1（ドメイン層設計）: admin-page は自前のドメイン層を持たない（layered-architecture.md）。shared-logic のドメイン層を利用するためドメイン層の新規設計は行わない（AI判断として記録）。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）、`admin/index.html` エントリ。SheetJS・qrcode はインフラ層（`SheetJsMatchTableFileParser`）とプレゼンテーション層の関数に限定し、本層・ドメイン層は依存しない。

## 設計方針

- 責務: 運営ユースケース UC-011〜039 のうち運営操作の手順（認証状態・取込・枠編集・ラウンド切替・イベント管理・Undo・他端末変更の反映）と、チーム対応（変更WF 202612071524-team-mode-redesign）で加わったモード選択（`ModeService`）・練習の記録の自動保存と同期（`PracticeRecordWorkspace`・`PracticeSyncService` ほか。末尾の「練習（チーム対応後）」章）。
- 認可はトークン方式（チーム対応で PIN 方式から置換）: 運営はログイン画面で選んだチーム（一覧は `TeamChoiceService`。変更WF 202612111000）のIDと運営PINでログインし、サーバーが発行した `AdminToken` を端末に保存して以降の操作に付ける。PIN は保存しない。チームの範囲はトークンからサーバーが決める（コマンドの引数に `TeamId` は加えない。読み取りのリポジトリには `TeamId` を渡す）。認可の差し替え点は `AdminSession`・`AuthorizedCommandExecutor`・`AdminCommandGateway`・`AdminTokenStore` の4か所に集約し、サービス・Undo は署名の追従だけにとどめた（OCP。O-1）。
- 書き込みはすべて `AdminCommandGateway`（トークン付きRPC）経由の1操作=1RPC（原子的。UC-032・035）。読み取りは `EventRepository`・`MatchTableRepository`（ドメインのポート。先頭引数に `TeamId`）。**例外（バグ修正WF 202612161123-no-event-create-entry）: `EventAdminService.createAsCurrentEvent` は作成と現在化の2回のRPCを順に呼ぶ非原子の操作である。作成は同じ `eventId` なら作成済みとして成功する（冪等）ため、途中で失敗しても同じ `eventId` で再度呼べば回復する。ゲートウェイの各メソッドは1RPCのまま。**
- 入力検証の二重防御（UC-033）: 画面入力はまずドメインの値オブジェクトで検証（保存前に拒否）し、同じルールをRPC側でも検証する。
- 同時編集は後勝ち（phase5申し送り4・UC-034 AF-1）。楽観ロック（期待値付き更新）は導入しない（確定事項。AI判断として、競合はエラーコード `SLOT_NOT_OPEN`/`NOT_REST_PLAYER` による検出に限る）。
- 設計時の考慮事項:

| 観点 | 考慮内容 |
|---|---|
| (1) 仕様拡張 | Undo対象の追加は `UndoableOperation` 実装クラスの追加のみ（Command）。取込形式の追加は `MatchTableFileParser` の実装追加のみ（Strategy/Adapter）。操作の追加は Gateway メソッド＋サービスメソッドの追加 |
| (2) GoF | Command（`UndoableOperation`）、Strategy/Adapter（ファイル解析ポート）、Observer（`AdminSession`・`AdminWorkspace` の `subscribe`）。認証状態は列挙値＋遷移表で表現し State クラス階層にはしない（状態ごとに異なる振る舞いが小さいため。AI判断・YAGNI） |

- クラス追加の記録（AI判断）: layered-architecture.md の配置コンポーネントに加え、層内の詳細化として次の3クラスを追加した（確定判定表の構成・ポート・依存方向は不変）。`AdminWorkspace`（UC-034 の他端末変更反映と編集対象イベントの保持。既存6クラスのどれにも属さない責務のため）、`AuthorizedCommandExecutor`（PIN付与とエラー分類の重複を1か所にまとめる）、`AdminOperationError`（層内共通の例外）。

## クラス一覧

| クラス／インターフェース | 責務（1文） | 依存（コンストラクタ引数） |
|---|---|---|
| `AdminSession` | 認証状態（LoggedOut/Verifying/LoggedIn/Locked）とログイン（チームID＋PIN→トークン）の保持・破棄を管理する | `gateway: AdminCommandGateway`、`tokenStore: AdminTokenStore`、`logger` |
| `AuthorizedCommandExecutor` | 保持トークンを付けてRPCを呼び、結果を `AdminOperationError` へ分類し、トークン無効をセッションへ反映する | `session: AdminSession`、`logger`、`now?: () => Date` |
| `ModeService`（`mode-service.ts`） | 運営の上部タブの選択と同じ1つの値＝モード（練習／交流戦）と共通ヘッダーのチーム表示名を保持する。選択は画面のモードを先に切り替え、サーバーへの保存は並行して行い、保存できなかった選択は保存待ちとして残して再試行する（変更WF 202612081030-admin-tabs-practice-ui） | `gateway: AdminCommandGateway`、`executor: AuthorizedCommandExecutor`、`logger` |
| `TeamChoiceService`（`team-choice-service.ts`。変更WF 202612111000 で新規） | ログイン画面が選ぶチームの一覧と読み込み状態（Idle／Loading／Loaded／Failed）を保持する。ログイン後の処理・PIN・トークンには関与しない | `reader: TeamChoiceReader`、`logger: Logger` |
| `BottomScreenMemory`（ポート。`ports/bottom-screen-memory.ts`。新規。変更WF 202612081030） | 「練習」「交流戦」それぞれで最後に開いていた下部画面の名前を、チームごとに端末へ保存・読み出す窓口 | 実装はインフラ層 `LocalStorageBottomScreenMemory`（`object-design-admin-page-infrastructure.md`） |
| `AdminWorkspace` | 編集対象イベントのスナップショットとイベント一覧をチームの範囲で保持し、他端末の変更を検知して再取得する | `eventRepository`、`notifier: EventChangeNotifier`、`logger`、`config?: {pollIntervalMs}`、`now` |
| `MatchTableImportService` | ファイル解析→検証→保存の取込手順と、上書き前の試合表・名簿・欠席者の保持（Undo） | `parser: MatchTableFileParser`、`validator: MatchTableImportValidator`、`eventRepository`（旧 `matchTableRepository` を置換）、`gateway`、`executor`、`undo: UndoRegistry`、`logger` |
| `MatchTableEditService` | 枠の名前変更（範囲選択・名簿・欠席・取り消し付き。保存前の判断 `planRename`）・OPEN化（起点以降の同名の枠へ伝播）・休憩者割当（UC-020〜022） | `gateway`、`executor`、`undo`、`logger` |
| `RoundSwitchService` | 現在ラウンドの前後切替・直接切替（UC-017・018） | `gateway`、`executor`、`undo`、`logger` |
| `EventAdminService` | イベント作成・現在イベント選択・設定保存・一覧・過去イベント閲覧（UC-023〜027。名簿保存は変更WF 202612021415で削除。一覧・閲覧は `team` を受ける） | `eventRepository`、`gateway`、`executor`、`logger` |
| `UndoRegistry` | 直前の取り消し可能な操作を1件だけ保持し、期限内なら実行する（UC-016・019・020） | なし |
| `UndoableOperation`（インターフェース） | 取り消し可能な操作（Command） | 実装: `RestoreRoundOperation`、`RestoreOpenSlotsOperation`、`RestoreRenameOperation`（変更WF 202612042124）、`RestoreMatchTableOperation` |
| `AdminCommandGateway`・`AdminTokenStore`・`MatchTableFileParser`（ポート） | 後述 | 実装はインフラ層（`SupabaseAdminCommandGateway`・`LocalStorageAdminTokenStore`・`SheetJsMatchTableFileParser`）。`AdminToken`・`AdminLogin`・`AdminTokenStore` は `application/admin/ports/`（`admin-login.ts`・`admin-token-store.ts`）に置く（`infrastructure/admin` が import できるのは `application/admin/ports/` だけのため） |
| 練習のポート・サービス（新規） | 末尾「練習（チーム対応後）」章 | `PracticeCommandGateway`・`PracticeQueueStore`・`PracticeStateReader`・`PracticeStateCache`・`ConnectivityMonitor`（ポート）、`PracticeRecordWorkspace`・`PracticeSyncService`・`PracticeRecordRoundService`・`PracticeRecordRosterImportService`（サービス） |

## 共通の型・例外

- `AdminOperationError`（`Error` 継承）: `kind: 'NotLoggedIn' \| 'TokenRejected' \| 'PinRejected' \| 'Locked' \| 'Validation' \| 'Conflict' \| 'Communication' \| 'ServiceUnavailable' \| 'Unexpected'`（`TokenRejected` はチーム対応で追加。運営操作でトークンが無効だったとき。`PinRejected`・`Locked` はログイン画面専用。`TeamNotFound` は開発者側の `DevOperationError` のみ）、`issues?: ValidationIssue[]`（Validation時）、`code?: GatewayErrorCode`、`conflict?: { name: string; rounds: number[] }`（名前変更の拒否〔`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`〕のとき。変更WF 202612042124）、`retryAfterSeconds?: number`（Locked）、`serviceSuspected: boolean`（通信系の連続失敗が3回以上。UC-032 AF-2「停止の疑い」）。画面は `kind` から日本語メッセージを決める（system-requirements.md 6.4: 内部コード・スタックは見せない）。
- `GatewayResult<T>` = `{ ok: true; value: T } \| { ok: false; code: GatewayErrorCode; retryAfterSeconds?: number; issues?: ValidationIssue[] }`（残り回数 `remainingAttempts` は持たない。チーム対応で廃止。M-4）。
- `GatewayErrorCode`（17種。チーム対応で `TOKEN_INVALID` を追加）: `PIN_INVALID`・`LOCKED`・`PIN_NOT_SET`・`TOKEN_INVALID`・`VALIDATION`・`NOT_FOUND`・`SLOT_NOT_OPEN`・`NOT_REST_PLAYER`・`COURT_IN_USE`・`ROUND_OUT_OF_RANGE`・`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`（末尾の3つは変更WF 202612042124 で追加。`GatewayFailure.conflict?: { name, rounds }` を `NAME_*` のときに持つ）・`COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`・`UNEXPECTED`（RPCの戻りコードとの対応は infra-interface-design.md 1.3）。
- 分類（`AuthorizedCommandExecutor`）: `TOKEN_INVALID`→`TokenRejected`（`session.onTokenRejected()`）、`VALIDATION`→`Validation`。`PIN_INVALID`→`PinRejected`・`LOCKED`→`Locked`・`PIN_NOT_SET`→`ServiceUnavailable` の分類は**ログインの経路（`AdminSession.login`）にだけ残る**（運営操作のRPCはこれらを返さない）。そのほか: `NOT_FOUND`（チームを越えた参照も `NOT_FOUND`）・`SLOT_NOT_OPEN`・`NOT_REST_PLAYER`・`COURT_IN_USE`・`ROUND_OUT_OF_RANGE`・`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`→`Conflict`（`conflict` は `AdminOperationError` へ渡す）、`COMMUNICATION`・`TIMEOUT`→`Communication`、`SERVICE_UNAVAILABLE`→`ServiceUnavailable`、`UNEXPECTED`→`Unexpected`。
- 秘密の取り扱い規則（UR-022）: 運営PINは `AdminSession.login` の引数・ゲートウェイ `login` の引数にのみ現れ、**どこにも保存しない**（端末に保存するのは `AdminToken` とチームID）。トークン・PINはログ・例外メッセージ・`AdminOperationError` に含めない（`redactSecrets` の対象）。

## `AdminSession`

- 役割: 入力＝チームID・PIN文字列・RPCの結果・時刻。出力＝認証状態（購読者へ通知）。責務外: 通信の具体（ゲートウェイ）、保存の具体（`AdminTokenStore`）、画面遷移（プレゼンテーション層が状態を見てA-LOGINへ遷移）。
- コンストラクタ `(gateway: AdminCommandGateway, tokenStore: AdminTokenStore, logger)`。
- 状態 `AuthState = 'LoggedOut' \| 'Verifying' \| 'LoggedIn' \| 'Locked'`。`AdminSessionModel`: `state`、`lockedUntil: Date \| null`、`notice: 'TokenRejected' \| null`（UC-031のメッセージ表示用。ログイン成功でクリア）。**ログイン失敗の残り回数 `remainingAttempts` は持たない**（チーム対応で廃止。M-4。ログイン失敗の文言は「チームIDまたはPINが正しくありません」だけで、ロック時の秒数表示だけ残す）。
- 型: `AdminToken`（ブランド付き string。`ports/admin-login.ts`）、`AdminLogin = { token: AdminToken; teamId: TeamId }`。`LoginOutcome = LoginSuccess{login, displayName, mode} \| {kind:'InvalidFormat'} \| {kind:'Rejected'} \| {kind:'Locked', until} \| {kind:'CommunicationError'}`（`Rejected` は残り回数を持たない）。
- PINの形式（クライアント検証。AI判断）: 8〜64文字、制御文字を含まない（`isValidPinFormat`。`pin-format.ts`。ログイン画面と開発者ページの運営PIN入力で共用）。サーバー側でも同じ範囲で検証する。チームIDは `TeamId.tryCreate` で形式検証し、不正はサーバーへ送らず `InvalidFormat`。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `restore` | `()` | `void` | ページ起動時。`tokenStore.load()` にトークンがあれば `LoggedIn`（仮。次のRPCが `TOKEN_INVALID` なら `onTokenRejected`）、なければ `LoggedOut`（AC-025）。起動順は `LegacyStorageCleaner.clean()` → `restore()`（D-T06） | なし | なし |
| `login` | `(teamId: string, pin: string, now: Date)` | `Promise<LoginOutcome>` | チームID・PIN の形式検証（不正は `InvalidFormat`）→`Verifying`→`gateway.login(teamId, pin)`。成功→**別チームのトークンが端末にあれば先に `gateway.logout(旧トークン)` をベストエフォートで呼び（失敗は無視）**、`tokenStore.save({token, teamId})`・`LoggedIn`。`PIN_INVALID`→`Rejected`（チームの存在・不在で同じ形。残り回数なし）。`LOCKED`→`Locked`（`lockedUntil = now + retryAfterSeconds`。ロックはサーバーがチームごとに数える。AC-112）。通信系→`LoggedOut`＋`CommunicationError`。ロック中・`Verifying` 中の二重 `login` は新しいRPCを出さない（フェーズ5 設計同期 #1） | `tokenStore` 保存、INFO/WARNINGログ（PIN・トークン非出力） | なし（結果で返す） |
| `logout` | `()` | `Promise<void>` | `gateway.logout(token)` をベストエフォートで呼び（サーバー側のトークン失効）、`tokenStore.clear()` は**必ず**実行して `LoggedOut`（UC-013・AC-027。DS-23: 非同期）。後始末（`UndoRegistry.clear()`・`AdminWorkspace.stop()`・同期の停止）は `session-lifecycle.ts`（presentation）が購読して束ねる | トークン破棄 | なし |
| `requireToken` | `()` | `AdminToken` | `LoggedIn` のあいだトークンを返す（`AuthorizedCommandExecutor` 専用）。`LoggedIn` でなければ `NotLoggedIn`。旧 `requirePin` を置換 | なし | `AdminOperationError(NotLoggedIn)` |
| `current` | `()` | `AdminLogin \| null` | ログイン中のトークンとチームID（`LoggedIn` でなければ null）。ワークスペースの開始・読み取りのチーム指定に使う | なし | なし |
| `onTokenRejected` | `()` | `void` | RPCが `TOKEN_INVALID` を返したとき。`tokenStore.clear()`・`LoggedOut`＋`notice='TokenRejected'`（UC-031・AC-029）。旧 `onPinRejected` を置換。未送信キューは保持する（AC-041） | 破棄 | なし |
| `onLocked` | `(until: Date)` | `void` | RPCがロックを返したとき `Locked` へ（トークンは破棄）。ログイン経路で使う | 破棄 | なし |
| `tick` | `(now: Date)` | `void` | `Locked` で `now >= lockedUntil` なら `LoggedOut`（A-LOGINのカウントダウンが1秒ごとに呼ぶ。UC-012 AF-2） | 状態変更 | なし |
| `remainingLockSeconds` | `(now: Date)` | `number` | ロック残り秒（切り上げ。ロックでなければ0） | なし | なし |
| `subscribe` / `model` | `(listener)` / `()` | `Unsubscribe` / `AdminSessionModel` | 購読／現在値 | なし | なし |

- 状態遷移: `LoggedOut`→(login)→`Verifying`→{成功:`LoggedIn`／失敗:`LoggedOut`／ロック:`Locked`}、`Locked`→(60秒経過 tick)→`LoggedOut`、`LoggedIn`→(logout／`onTokenRejected`／`onLocked`)→`LoggedOut`／`Locked`。`Verifying` 中の二重 `login` は無視する。
- 有効期限: トークンに期限はない（ログアウト・運営PIN再設定・チーム削除で失効。AC-025・029）。
- テスト観点: 実RPC（試験用Supabase）で、正しいチームID＋PIN・誤PIN（チーム不在と同形の失敗）・5回連続失敗のロック（チームごと）・ロック中の正しいPINの拒否・60秒後の復帰・別チームのログインで旧トークンが破棄されること・`restore` 後の `TOKEN_INVALID` を確認する。時刻は引数で渡すので、遷移の判定は時計に依存しない。

## `AuthorizedCommandExecutor`

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `run` | `<T>(operation: (token: AdminToken) => Promise<GatewayResult<T>>)` | `Promise<T>` | `session.requireToken()` でトークンを取得して `operation` を実行。`ok` なら値を返す。`ok:false` は上記の分類で `AdminOperationError` を送出し、`TokenRejected` は `session.onTokenRejected()`（トークン破棄・ログイン画面へ戻す）を呼んでから送出。通信系の連続失敗回数を数え（成功でリセット）3回以上で `serviceSuspected=true`。`operation` が例外を投げた場合は `Unexpected` に包む。コンストラクタ `(session, logger, now = () => new Date())` | セッション状態の更新、ERRORログ（コードのみ） | `AdminOperationError` |

## `ModeService`（`mode-service.ts`。変更WF 202612081030-admin-tabs-practice-ui で作り替え）

- 役割: 運営の上部タブの選択と同じ1つの値＝モード（`DisplayMode`: `practice`・`match`・`unselected`）と、共通ヘッダーのチーム表示名を保持する（DS-113）。タブ専用の状態は別に持たない。`SelectableMode = 'practice' \| 'match'`。
- 責務外: 公開ページの表示（サーバーの `app_state.mode` を公開側が読む）、画面の移動（`handler-tabs.ts` の `switchTab`）、下部画面の記憶（`BottomScreenMemory`）。
- 内部状態: `mode`・`name`・`generation`（`restore`・`reset` のたびに進む世代）・`desired: SelectableMode | null`（保存が必要な最新の選択。保存できたら null）・`inflight: Promise<ModeOutcome> | null`（実行中の保存）・`failedToLoad: boolean`。
- 型: `ModeOutcome = { ok: true; mode: SelectableMode } \| { ok: false; error: AdminOperationError }`（`ok: true`＝サーバーへ保存できた。`ok: false`＝画面のモードは切り替わっているが保存できていない）。`RestoreResult = 'Restored' \| 'ConfirmedUnselected' \| 'Unchanged' \| 'Failed'`（`Restored`: サーバーのモードで置き換えた／`ConfirmedUnselected`: サーバーが「未選択」と確認できた〔初回の自動選択の条件〕／`Unchanged`: 取得中にログアウト・再ログイン・自分での選択があった、またはチームが見つからない／`Failed`: 取得に失敗した〔自動選択しない〕）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `current` | `()` | `DisplayMode` | 現在のモード（上部タブの選択） | なし | なし |
| `teamName` | `()` | `string` | 共通ヘッダーに出すチーム表示名（ログイン時は `LoginSuccess.displayName`、復元時は `get_team` から） | なし | なし |
| `restore` | `(mode: DisplayMode, displayName = '')` | `void` | サーバーが返したモード（ログイン応答）と表示名で置き換える。保存待ちの選択（`desired`・`inflight`）と取得失敗の印を捨て、世代を進める（実行中の保存を切り離す） | 状態更新 | なし |
| `reset` | `()` | `void` | **新規**。ログアウト・トークン無効で未確定（`unselected`・表示名なし）に戻す。`restore('unselected')` と同じ後始末（保存待ち・取得失敗の印を捨て、世代を進める）。従来のログアウト時の `restore('unselected')` の呼び出しを置き換える | 状態更新 | なし |
| `loadFailed` | `()` | `boolean` | **新規**。再読み込み時のモード取得に失敗し、まだモードが決まっていないか（画面が「上のタブから選んでください」を出す判定） | なし | なし |
| `restoreFromServer` | `(reader: TeamReader, teamId: TeamId)` | `Promise<RestoreResult>`（旧: `Promise<boolean>`） | 再読み込み時に公開の `get_team`（`TeamReader.find`）からモード・表示名を取り直す（AC-125・DS-99）。世代が変わっていたら `Unchanged`。取得できたら表示名を更新。`team === null`・`mode !== 'unselected'`（画面側で選択済み）・`desired !== null` → `Unchanged`。`team.mode === 'unselected'` → `ConfirmedUnselected`。それ以外はモードを置き換えて `Restored`。取得に失敗したら、世代が同じで `mode === 'unselected'` のときだけ `failedToLoad = true` にして `Failed`（自動選択しない。例外は送出しない） | 読み取り | なし |
| `select` | `(mode: SelectableMode)` | `Promise<ModeOutcome>`（**同期的に呼び出した瞬間に `current()` が変わる**。`async` 関数にせず `flush()` の Promise を返す） | **意味を変更**。旧: サーバーへ保存し成功したときだけ更新。新: `mode = 選択・desired = 選択・failedToLoad = false` を同期で行い、`flush()` で保存する。失敗しても画面のモードは戻さない（AC-076） | RPC（`admin_set_mode`。AC-021・123） | なし（結果で返す） |
| `selectInitial` | `()` | `Promise<ModeOutcome \| null>` | **新規**。モードが `unselected` のときだけ `select('practice')`（初回ログイン。AC-016）。すでに選ばれていれば何もせず null。事前条件: サーバーのモードが未選択と確認できていること（ログイン応答が `unselected`、または `restoreFromServer` が `ConfirmedUnselected`。呼び出し元の責任）。`restoreFromServer` が `Failed` のときは呼ばない（本番の交流戦を練習で上書きしないため） | RPC | なし |
| `flush` | `()` | `Promise<ModeOutcome>` | **新規**。保存できていない選択があればもう一度保存する（通信回復後の反映。AC-076）。実行中の保存があればその Promise を返す。保存待ちがなければ `{ ok: true, mode }` を返す（`mode` は現在が `match` なら `match`、それ以外は `practice`。保存待ちがないので呼び出し元は値を使わない） | RPC | なし |
| `hasUnsynced` | `()` | `boolean` | **新規**。保存できていない選択があるか | なし | なし |

- 保存の処理（内部 `drain(generation)`）: `desired` が null になるまで繰り返す。`target = desired` を `executor.run(token => gateway.setMode(token, target))` で保存し、成功し、世代が変わっておらず `desired === target` なら `desired = null`（保存中に別のタブが押されて `desired` が変わっていたら次の周回で最新を保存）。失敗は `AdminOperationError`（種別だけをログ）にして `{ ok: false, error }` で返し、`desired` は残す。`inflight = null` は `desired === null` の最後の判定と同じ同期の区間で行う（終わりかけの保存の結果を別の `select` が受け取る隙間を作らない）。**世代が変わっていたら**（ログアウト・再ログイン）、共有の状態（`desired`・`inflight`・`mode`）に触れずに `AdminOperationError('Unexpected')` の `{ ok: false }` で終える（結果は呼び出し元が使わない。再ログイン直後に始めた新しい `select` を壊さない。DS-10）。
- エラーハンドリング: 例外を送出しない。`TokenRejected`・`NotLoggedIn` は実行器がセッションへ反映し、`session-lifecycle` が `reset()` を呼ぶため、この保存待ちは世代で破棄される。`Communication`・`ServiceUnavailable` などは保存待ちとして残し、`flush` で再試行する（`online`・15秒ごと。`handler-tabs.ts` の `retryModeSync`）。
- 変更理由: モード選択画面（A-MODE。旧 `selectMode`・`renderModeSelect`）の廃止と上部タブ化（REQ-C-001・002・004・AC-076）。モードを上部タブと同じ1つの値にし、通信できなくても画面は切り替わり、サーバーへの反映は通信回復後に行う。初回のモード確認に失敗したときに自動選択すると本番の交流戦を練習で上書きするおそれがあるため、確認できたとき（`ConfirmedUnselected` またはログイン応答が `unselected`）だけ自動選択する。`AdminWorkspace` にモードを持たせず、サービスに分けた（DS-113）。開発者が表示名を変えたときの運営ページへの反映は、次回の復元・再ログイン時（DS-114）。
- 呼び出し元: `select` は `handler-tabs.ts` の `switchTab`（旧 `handler-actions.ts` の `selectMode` は廃止）、`reset` は `session-lifecycle.ts` と `handler-actions.ts` の `performLogout`、`restoreFromServer`・`loadFailed` は `main.ts`、`selectInitial` は `handler-actions.ts` の `login` と `main.ts` の `onTeamLoggedIn`、`flush`・`hasUnsynced` は `handler-tabs.ts` の `retryModeSync`。`SessionLifecycleDeps.mode` は `Pick<ModeService, 'reset'>`（旧 `Pick<ModeService, 'restore'>`）。
- テスト観点（`mode-service.browser.test.ts`。`AdminCommandGateway` は `setMode` を成功・失敗・遅延させられる本物の実装クラス）: ①`select` は保存の完了を待たずに `current()` が変わる ②保存失敗でも `current()` は戻らず `hasUnsynced()` が true ③`flush` で再保存し成功すると false ④保存中に別のタブを選ぶと最後の選択だけが保存される ⑤`reset`・`restore` で保存待ちが消え、遅れて終わった保存が結果を反映しない ⑥`selectInitial` は未選択のときだけ練習を選び、選択済みなら null ⑦`restoreFromServer` の4結果 ⑧取得失敗のとき `loadFailed()` が true で `selectInitial` を呼ばない限り `unselected` のまま ⑨トークン無効のとき例外を出さず `ok: false`。

## `TeamChoiceService`（`team-choice-service.ts`。変更WF 202612111000 で新規）

- 役割: 運営ページのログイン画面が選択肢に出すチームの一覧（`Team`。表示名とチームIDだけ）と、その読み込み状態を保持する。入力: `TeamChoiceReader`（ドメインのポート）・`Logger`。出力: 状態（購読者へ通知）。
- 責務外: ログイン・PIN の扱い（`AdminSession`）、直近にログインしたチームの記憶（画面側）、選択肢の描画（プレゼンテーション層）。
- 型: `TeamChoiceStatus = 'Idle' | 'Loading' | 'Loaded' | 'Failed'`、`TeamChoiceModel = { status: TeamChoiceStatus; choices: readonly Team[] }`、`TeamChoiceListener = () => void`。

| メソッド | 引数 | 戻り値 | 処理概要 |
|---|---|---|---|
| `model` | `()` | `TeamChoiceModel` | 現在の状態と一覧を返す |
| `subscribe` | `(listener: TeamChoiceListener)` | `Unsubscribe` | 読み込みの完了（`Loaded`・`Failed`）を通知する購読を登録する。通知先の例外は握りつぶして記録し、他の購読者を止めない。解除は二重に呼んでも無害 |
| `ensureLoaded` | `()` | `void` | `Idle` のときだけ `load` を始める。それ以外は何もしない。開始時は通知しない |
| `load` | `()` | `Promise<void>` | 一覧を読み込み直す。`Loading` 中は進行中の読み込みを共有する。開始時は `Loading`・一覧は空にし、通知しない。完了で `Loaded` または `Failed` にして通知する。reject しない |
| `invalidate` | `()` | `void` | `Idle` に戻して一覧を捨てる。進行中の読み込みの結果は捨てる。通知しない |
| `contains` | `(teamId: string)` | `boolean` | `Loaded` で、そのチームIDが一覧にあるときだけ true |

- 不変条件: `Loaded` 以外では `choices` は空。通知は読み込みの完了のときだけ。`load`・`invalidate` のたびに世代番号を進め、世代が変わった後に返った古い結果は捨てる。自動の再試行はしない（再読み込みは利用者の操作で `load` を呼ぶ）。
- エラーハンドリング: `reader.list` の失敗は例外にせず `Failed` で表す。ログには応答の中身（チームID・表示名）を入れず、原因の種類だけを出す。
- テスト観点（`team-choice-service.test.ts`。`TeamChoiceReader` は試験用の本物の実装 `InMemoryTeamChoiceReader`）: `Idle` → `Loading` → `Loaded`／`Failed`、`ensureLoaded` が `Idle` でだけ読む、`Loading` 中の `load` が読み込みを共有する、`invalidate` 後に古い結果が反映されない、`Failed` から `load` で回復する、`contains`、購読の解除と通知先の例外。

## `BottomScreenMemory`（ポート。`ports/bottom-screen-memory.ts`。新規。変更WF 202612081030）

- 役割: 「練習」「交流戦」それぞれで最後に開いていた下部画面の名前を、チームごとに端末へ保存・読み出す窓口（AC-014・075・077）。入力: チームID・タブ・画面名。出力: 画面名または null。責務外: 画面名が正しいかの判定（画面側 `screen-memory.ts` が許可リストで判定する。application 層は presentation の型を知らず、文字列だけを受け渡す）。
```ts
/** 記憶の対象のタブ（`DisplayMode` の選べる値と同じ綴り）。 */
export type MemoryTab = 'practice' | 'match';
/** タブごとの下部画面の記憶（端末だけ。チームごと）。全メソッドは例外を送出しない。 */
export interface BottomScreenMemory {
  /** 記憶した画面名を返す。未保存・保存領域なし・壊れた内容は null。 */
  load(teamId: string, tab: MemoryTab): string | null;
  /** 画面名を保存する。保存できなくても何もしない（記憶なしとして動く）。 */
  save(teamId: string, tab: MemoryTab, screen: string): void;
}
```
- 不変条件: `save` した値は、同じ端末で同じ `teamId`・`tab` の次の `load` が返す（保存領域が使える間）。別チーム・別タブの値は影響しない。入力途中の文字・スクロール位置は保存しない（画面名だけ）。PIN・トークンは保存しない。
- 実装: `LocalStorageBottomScreenMemory`（`object-design-admin-page-infrastructure.md`）。`AdminTokenStore`・`PracticeStateCache` と同じ「ポート＋localStorage 実装」の作法。サーバーのテーブル・RPC・公開ページは変更しない。組み立ては `main.ts` だけで、`AdminServices.screenMemory`（`handler-support.ts`）として画面側へ渡す。
- テスト観点: 保存→読み出し／チームごとに独立／タブごとに独立／未保存は null（端末の保存領域に持つことの確認は実ブラウザの localStorage で行う）。
## `AdminWorkspace`

- 役割: 入力＝編集対象イベントの指定・`EventChangeNotifier` の通知・操作完了通知。出力＝`WorkspaceModel`（購読者へ通知）。責務外: 書き込み（各サービス）、表示。
- `WorkspaceModel`: `status: 'Idle' \| 'Loading' \| 'Ready' \| 'Error'`、`targetEventId: EventId \| null`、`snapshot: EventSnapshot \| null`、`summaries: EventSummary[]`、`currentEventId: EventId \| null`、`lastFetchedAt: Date \| null`、`connection: ConnectionState`、`error: 'Communication' \| 'NoEvent' \| null`、`teamId: TeamId \| null`（チーム対応で追加。取得・購読はこのチームの範囲）、`mode: DisplayMode`（チーム対応で追加。`get_team` の再取得で更新）。
- 他端末の変更の扱い（phase7申し送り「A-EDIT編集中の他端末変更受信時の挙動」の決定・AI判断）:
  1. 変更通知（revision変化）を受けたら、`snapshot` を常に最新へ更新する（裏の表示は更新される。UC-034）。
  2. **開いているダイアログ（名前操作・名前変更・休憩者割当・各確認）は閉じず、入力途中の内容も書き換えない**（ダイアログは開いた時点の値を自分で保持する）。A-SETTINGSの未保存入力も保持し、`snapshot.event.revision` が入力開始時から変わっていれば「他の運営者が設定を変更しました。保存すると上書きされます」を表示する（後勝ち）。
  3. 保存時にサーバー側の条件を満たさなければ競合として拒否される（OPENでない枠への割当＝`SLOT_NOT_OPEN`、休憩者でない名前〔欠席者を含む〕の割当＝`NOT_REST_PLAYER`）。画面は「他の運営者の変更により操作できませんでした。最新の内容を表示しています」と表示してダイアログを閉じる。**名前変更は枠が存在する限り成功する（後勝ち）。ただし範囲「このラウンド以降」「すべてのラウンド」では、新しい名前が対象のラウンドで重複・欠席のとき、および名簿が100名で新しい名前を足せないときは `Conflict`（`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`）で拒否する（DB の判定が正。変更WF 202612042124）。OPEN化も起点が存在する限り成功する（起点がすでに OPEN なら変更なしで成功。後勝ち）。OPEN化の Undo は、RPC が成功すれば、他の操作で埋まった枠を戻せなくても成功とし、その旨を、「元に戻しました」と合わせた1件の通知（『元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした』）で知らせる**（競合メッセージによる再取得は使わない。変更WF 202612021415）。
  4. 自分の操作の直後は通知を待たず即時に再取得する（`reload`）。自分の操作の通知による重複再取得は、取得中なら完了後に1回に畳む。
- 編集対象イベント: 初期値は現在イベント。`openEvent(id)` で任意のイベントへ切替（UC-025作成後・A-EVENTSからの選択・UC-027閲覧）。ページの再読込後は現在イベントに戻る（AI判断。編集対象の永続化はYAGNI）。
- 再取得の契機: ChangeSignal（対象イベントまたは `CurrentEventChanged`）、`notifier` が `Connected` でない間（接続前・切断。実装WFで「接続前」を含めた。設計同期の節参照）は `pollIntervalMs`（既定30000ms）ごとのポーリング、自分の操作の完了後、`reload` 呼び出し。取得は直列（`ViewerSyncService` と同じ方式）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `start` | `(team: TeamId)` | `void` | チームを指定して開始（O-8: チームIDは開始時の引数で渡し、コンストラクタに固定しない。別チームへ再ログインしたら `stop()`→`start(team)` で同じインスタンスを再利用する）。`notifier.start(team, listener)` を購読し、初回にそのチームの現在イベントを読み込む（`eventRepository.loadCurrent(team)`・`loadById(team, id)`・`listSummaries(team)`）。`ChangeSignal.ModeChanged` を受けたら `get_team` の再取得でモードを更新する（`admin-workspace-fetch.ts` の純粋関数） | 購読、タイマー | なし |
| `stop` | `()` | `void` | 購読を解除する（ログアウト・トークン無効・別チームのログイン時。`session-lifecycle.ts` が呼ぶ） | 解除 | なし |
| `openEvent` | `(id: EventId \| null)` | `Promise<void>` | 編集対象を切替えて読込（nullは現在イベント） | 読み取り | なし（`error` として状態に表す） |
| `reload` | `()` | `Promise<void>` | 対象イベントとイベント一覧を再取得 | 読み取り | なし |
| `subscribe` / `model` | | | 購読／現在値 | なし | なし |

## `MatchTableImportService`

- 役割: 入力＝ファイル（名前＋バイト列）・現在のスナップショット・確定操作。出力＝`ImportPreview`・保存結果。責務外: ファイルの具体的な解析（パーサー）、検証ルール（ドメインの `MatchTableImportValidator`）。
- 型: `ImportFileInput = { fileName: string; bytes: ArrayBuffer }`。`ImportPreview = { fileName; report: MatchTableImportReport; mode: 'New' \| 'Overwrite'; existing: { roundCount: number; updatedAt: Date \| null } \| null; canCommit: boolean }`（名簿は持たせない）。`ImportCommitResult = { roundCount: number; currentRoundReset: boolean; undoAvailable: boolean; rosterCount: number }`（rosterCount は変更WF 202612021415で追加）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `analyze` | `(file: ImportFileInput, snapshot: EventSnapshot)` | `Promise<ImportPreview>` | `parser.parse`。解析失敗なら `report.errors` に解析の指摘のみを持つプレビュー（`canCommit=false`）。成功なら `validator.validate(event.id, rows, event.settings)`（名簿は渡さない。変更WF 202612021415）。`snapshot.matchTable` があれば `mode='Overwrite'`・`existing` に現行のラウンド数と `matchTableUpdatedAt`（UC-016のバナー・DLG-1用）。`report.summary.rosterCount` が「出場者◯名」の表示になり、`ROSTER_TOO_LARGE` があれば `canCommit=false` | なし（保存しない。UC-030: 中止してもサーバーは無変更） | なし（解析不能も `report` で表す） |
| `commit` | `(preview: ImportPreview, confirmedOverwrite: boolean)` | `Promise<ImportCommitResult>` | `canCommit` でなければ拒否。`mode==='Overwrite'` で `confirmedOverwrite` がfalseなら拒否（UR-016の確認をアプリケーション層でも強制）。**commit の直前に `eventRepository.loadById(team, table.eventId)` で snapshot を再取得**し（`team` は先頭引数。呼び出し元は `session.current()?.teamId`。DS-65。チームを越えた `eventId` は取得で null になり、下の「snapshot が null なら `Conflict`(NOT_FOUND)」が働く）（失敗は `fromDataAccessError`、snapshot が null なら `Conflict`(NOT_FOUND)）、そこから「上書き前の試合表（`snapshot.matchTable`）」と「上書き前の名簿・欠席者（`snapshot.event.roster`）」を同じ時点の値として保持する。→ `executor.run(token => gateway.importMatchTable(token, eventId, table, null))`（名簿は DB が試合表から作る）。成功後、上書き前の試合表があれば `RestoreMatchTableOperation(…, previous, previousRoster)` を `undo.register`（10秒） | RPC（試合表の置換と名簿の再作成・原子的）、INFO/WARNINGログ（出場者数は件数のみ。「名簿外の名前の件数」のログは名簿照合の廃止により削除） | `AdminOperationError`（Validation=サーバー側検証拒否、PinRejected 等）、`Error`（`canCommit=false` や未確認上書き。プログラミング誤りとして区別） |

- 取込上書きのUndo（phase7申し送り3。変更WF 202612021415で名簿・欠席者も対象に拡張）: クライアントが上書き前の試合表と名簿・欠席者を保持し、同じ取込RPC（`p_roster` 指定）で復元する。取込RPCは置換で冪等（infra-interface-design.md）。サーバーに履歴は持たない（UR-032）。**戻す名簿・欠席者は、プレビュー時点ではなく commit 直前に再取得した最新の値**（プレビュー後に他の端末の OPEN 化・取込が入っても古い名簿へ戻さない。「名簿を変える運営操作は取込以外に無い」という前提は、OPEN 化が欠席者の記録を変えるため撤回）。復元時に現在ラウンドが復元後のラウンド数を超える場合はRPCが未開始へ戻す（`currentRoundReset`）。初回取込（`mode='New'`）にはUndoを付けない（戻す先がない）。
- テスト観点: 実際のExcel保存CSV（UTF-8・Shift_JIS）とxlsxを入力に、実パーサー・実検証で `analyze` を検証。`commit` は試験用Supabaseの実RPCで、置換・Undo復元・未確認上書きの拒否を検証。

## `MatchTableEditService`

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `renameSlot` | `(snapshot: EventSnapshot, ref: SlotRef, rawName: string, scope: RenameScope = 'SLOT', onUndoSkipped?: (skippedCount: number) => void)` | `Promise<EditOutcome>` | `PlayerName.parse`（不正は `Validation`）→ `RenamePlan.of(table, roster, ref, name, scope)`（枠なしは `Conflict`）→ 変更なし（`isNoChange`）なら RPC を出さず何もしない → 拒否（`rejection`）があれば RPC を出さず `AdminOperationError('Conflict', {code, conflict})` を送出 → `gateway.renameMember`（枠・名簿・欠席を1トランザクションで）→ 変えた枠が0件なら他端末が先に変更したとして変更なし → 旧名があれば `RestoreRenameOperation`（5秒）を登録 → 名簿外の名前、同一ラウンド内の同名重複は `warnings`（`'NOT_IN_ROSTER'`・`'DUPLICATE_IN_ROUND'`。入れる名前が欠席者なら `'ABSENT_PLAYER'`。下の `EditOutcome`）で返す（保存は成功。UC-022 AF-1・AF-3）。変更WF 202612042124 で範囲・名簿・欠席・取り消しを追加（引数は末尾追加で後方互換） | RPC、INFOログ（範囲・件数・名簿追加の有無。名前・PINは出さない） | `AdminOperationError` |
| `planRename` | `(snapshot: EventSnapshot, ref: SlotRef, rawName: string)` | `RenameDecision` | 保存の前に範囲の選択（DLG-9）が要るかを決める（RPC を出さない）。新しい名前＝旧名なら `unchanged`、旧名の枠が全体で1つ、または起点が OPEN なら `direct`（起点が OPEN は DS-8: 入力を捨てないため）、旧名の枠が2つ以上なら `choose`（`originalName`・`newName`・`fromRoundCount`・`allCount`）。`RenameDecision = {kind:'unchanged'} \| {kind:'direct'} \| {kind:'choose'; ...}` | なし | `AdminOperationError`（名前が不正は `Validation`、枠なしは `Conflict`） |
| `openSlot` | `(snapshot, ref, onUndoSkipped?: (skippedCount: number) => void)` | `Promise<EditOutcome>` | `OpenPropagationPlan.of(table, ref)` が変更なし（起点がすでに OPEN）なら何もしない（冪等）。それ以外は `gateway.openSlotFromRound(token, eventId, ref)`（実行器が `token` を付与）を呼び、成功時の `OpenFromRoundOutcome`（実際に OPEN になった枠と変更前の欠席記録）で `RestoreOpenSlotsOperation`（5秒。`onUndoSkipped` を渡す）を登録する。`outcome.name` が null（他の端末が先に OPEN にしていた）なら変更なし。戻り値の `openedSlotCount` は実際に OPEN になった枠数 | RPC | `AdminOperationError` |
| `assignRestPlayer` | `(snapshot, ref, name: PlayerName)` | `Promise<EditOutcome>` | `table.assignRestPlayer(ref, name, roster)` で検証（OPEN枠か・休憩者か）→`gateway.assignRestPlayer`。競合（他端末が先に埋めた）は `Conflict` | RPC | `AdminOperationError` |
| `restPlayersOf` | `(snapshot, round: RoundNumber)` | `PlayerName[]` | DLG-6の候補（`table.restPlayersOf`。休憩者0名なら空配列） | なし | なし |

- `EditOutcome = { warnings: ('NOT_IN_ROSTER' \| 'DUPLICATE_IN_ROUND' \| 'ABSENT_PLAYER')[]; undoAvailable: boolean; openedSlotCount: number; renamedSlotCount: number; rosterAdded: boolean; rosterRemoved: boolean; absenceRecorded: boolean }`（`ABSENT_PLAYER` は入れる名前が欠席者のとき。`openedSlotCount` はOPEN化以外では 0。変更WF 202612021415。後ろの4項目は変更WF 202612042124 で追加し、名前変更以外では 0・false。`renamedSlotCount` は実際に名前が変わった枠数、`rosterAdded`・`rosterRemoved`・`absenceRecorded` は名簿への追加・旧名の除外・旧名の欠席の記録。通知の文言を実際の結果に合わせるため）。ドメインの例外（`SlotNotOpenError` 等）は `Conflict` へ変換する。

## `RoundSwitchService`

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `next` / `previous` | `(snapshot)` | `Promise<SwitchOutcome>` | `event.nextRound(roundCount)` / `previousRound()` で検証→`switchTo`。確認ダイアログは出さない（UC-017） | RPC | `AdminOperationError`（端はドメイン例外→`Conflict`） |
| `jumpTo` | `(snapshot, target: number)` | `Promise<SwitchOutcome>` | 0（未開始）または1〜最終ラウンドの直接切替（UC-018。確認はプレゼンテーション層のDLG-2） | RPC | 同上 |

- `switchTo`（内部）: 現在と同じ値なら何もしない。`gateway.setCurrentRound` 成功後、`RestoreRoundOperation`（切替前のラウンドへ戻す。5秒）を登録。`SwitchOutcome = { changed: boolean }`。

## `EventAdminService`

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `createEvent` | `(eventId: EventId, rawName: string)` | `Promise<EventId>` | `EventName.parse`→`gateway.createEvent(token, eventId, name)`（チームはトークンからサーバーが決める）。`eventId` は「新規イベント名入力ダイアログ（DLG-7）を開いたとき」にプレゼンテーション層が採番し、再試行でも同じ値を渡す（冪等）。作成しただけでは参加者の表示は変わらない（UC-025） | RPC | `AdminOperationError` |
| `createAsCurrentEvent` | `(eventId: EventId, rawName: string)` | `Promise<EventId>` | `this.createEvent(eventId, rawName)` を呼び、成功したら `this.setCurrentEvent(eventId)` を呼んで `eventId` を返す（バグ修正WF 202612161123-no-event-create-entry）。`createEvent` の失敗（名前不正は Validation、保存失敗）はそのまま送出し、`setCurrentEvent` は呼ばない。`setCurrentEvent` の失敗（Conflict・保存失敗）もそのまま送出する。呼び出し側は同じ `eventId` で再度呼べる（作成は冪等なので、現在化だけがやり直せる）。事後条件: 成功時は、そのチームの現在のイベントが `eventId` になっている。作成済みのイベントの名前は再呼び出しで変わらない。呼び出し元は、現在のイベントが無いチームの交流戦の本文から開く DLG-7 の確定（`handler-actions.ts` の `createEvent`）だけ | RPC×2（非原子） | `AdminOperationError` |
| `setCurrentEvent` | `(id: EventId)` | `Promise<void>` | `gateway.setCurrentEvent`（確認はプレゼンテーション層のDLG-3） | RPC | 同上 |
| `saveSettings` | `(snapshot, draft: SettingsDraft)` | `Promise<void>` | `SettingsDraft = {eventName, team1Name, team2Name, startTime, matchMinutes, courtCount}`（すべて文字列）。各値オブジェクトで検証し、全ての問題を `issues` にまとめて `Validation` で返す（欄ごとの表示。UC-033）。`event.changeSettings(settings, table?.highestUsedCourt())` で使用中コート超過を検出→欄 `courtCount` の問題へ変換。通過したら `gateway.updateEventSettings` | RPC | 同上 |
| `previewSchedule` | `(draft: {startTime: string; matchMinutes: string}, roundCount: number)` | `{ times: string[] } \| { issues: ValidationIssue[] }` | A-SETTINGSの時刻プレビュー（`RoundSchedule.timesFor(max(roundCount, 3))`）。純粋で保存しない | なし | なし |
| `listEvents` | `(team: TeamId)` | `Promise<EventSummary[]>` | `eventRepository.listSummaries(team)`（A-EVENTS） | 読み取り | `DataAccessError`→`AdminOperationError(Communication)` |
| `loadForReview` | `(team: TeamId, id: EventId)` | `Promise<EventSnapshot \| null>` | 過去イベントの読み取り専用表示（`eventRepository.loadById(team, id)`。UC-027。表示場所の決定: **運営ページ内のA-EVENTSからの読み取り専用表示**。閲覧ページには出さない。理由: UC-027の主アクターは運営者で、閲覧ページに運営向け機能を置かない方針と整合。AI判断。表示は `RoundOverviewBuilder` の結果を運営ページ内の読み取り専用の表示（全ラウンドの組み合わせ）で描画。閲覧ページの V-ALL は変更WF 202612041255 で廃止されたため「V-ALLと同形式」の参照を改めた。表示は変えない） | 読み取り | 同上 |

## `UndoRegistry` と Undo操作

- `UndoableOperation`: `label: string`（トースト表示用。例「ラウンド切替」）、`ttlMs: number`（切替5000・OPEN化5000・名前の変更5000・取込上書き10000）、`undo(): Promise<void>`。
- `UndoRegistry`（1件のみ保持。新しい操作の登録で前の操作は取り消し不可になる。サーバーへ履歴は持たない）:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `register` | `(op: UndoableOperation, now: Date)` | `void` | 操作と期限（`now + ttlMs`）を保持（既存を置換） | 状態保持 | なし |
| `pending` | `(now: Date)` | `{ label: string; remainingMs: number } \| null` | 期限内の操作情報（トースト用）。期限切れなら破棄してnull | 期限切れの破棄 | なし |
| `undoLast` | `(now: Date)` | `Promise<'Undone' \| 'Expired' \| 'Nothing'>` | 期限内なら `op.undo()` を実行して破棄。`undo()` が失敗した場合は操作を保持したまま例外を伝える（期限内なら再試行可） | `undo()` の副作用 | `AdminOperationError`（`undo()` 内のRPC失敗） |
| `clear` | `()` | `void` | 破棄（ログアウト時） | 破棄 | なし |

| 操作クラス | 保持する情報 | `undo()` の処理 |
|---|---|---|
| `RestoreRoundOperation` | `eventId`、切替前の `CurrentRound` | `executor.run(token => gateway.setCurrentRound(token, eventId, previous))` |
| `RestoreOpenSlotsOperation`（変更WF 202612021415で `RestoreSlotNameOperation` を置換） | `eventId`、元の `PlayerName`、OPEN になった `SlotRef[]`、変更前の欠席開始ラウンド（なければ null）、`onSkipped?` | `executor.run(gateway.restoreOpenSlots(…))`。まだ OPEN の枠だけ戻す。`RPC` が成功すれば `skippedCount > 0` でも例外にしない（`onSkipped(skippedCount)` を1回呼ぶ。件数は画面の文言に出さず INFO ログに件数のみ）。`undoLast` は成功として操作を破棄する（再試行させない）。RPC 自体の失敗は既存どおり操作を保持して例外を伝える。通知は `onSkipped` で `AdminUiState.undoSkipped` を立て、`undoLast` が「元に戻しました」と合わせた1件の通知を出す（通知欄は1件だけのため）。ラベル「枠のOPEN化」・5000ms |
| `RestoreRenameOperation`（変更WF 202612042124） | `eventId`、`RestoreRenameRequest`（旧名・新しい名前・変更した枠・範囲・変更前の欠席開始ラウンド・名簿へ追加したか・名簿から外した位置）、`onSkipped?` | `executor.run(gateway.restoreRenameMember(…))`。新しい名前の枠だけ旧名へ戻し、名簿への追加・除外・欠席の記録も戻す。RPC が成功すれば、`skippedCount > 0` または `rosterRestored === false` でも例外にせず `onSkipped(skippedCount)` を1回呼ぶ（`RestoreOpenSlotsOperation` と同じ。通知は `AdminUiState.undoSkipped` を立てる）。RPC 自体の失敗は操作を保持して例外を伝える。ラベル「名前の変更」・5000ms |
| `RestoreMatchTableOperation` | `eventId`、上書き前の `MatchTable` と `Roster`（名簿・欠席者） | `executor.run(token => gateway.importMatchTable(token, eventId, previous, previousRoster))` |

- テスト観点: 期限内/期限切れ/置換/失敗後の再試行を、`now` を引数で渡して時間に依存せず検証。`undo()` は試験用Supabaseの実RPCで検証。

## ポート

| ポート | メソッド | 契約 |
|---|---|---|
| `AdminCommandGateway`（13操作。チーム対応で `verifyPin` を `login` に置換、`logout`・`setMode` を追加、`renameSlot` を削除。第1引数はすべて `token: AdminToken`） | `login(teamId: string, pin: string): Promise<GatewayResult<LoginResult>>` | チームIDとPINでログイン（ロック・失敗回数の更新はサーバーがチームごとに行う）。`LoginResult = { token; teamId; displayName; mode: DisplayMode }`。応答は残り回数を持たない（RPC `team_login`） |
| | `logout(token): Promise<GatewayResult<void>>` | トークンを失効する（RPC `team_logout`）。ベストエフォートで呼ぶ |
| | `setMode(token, mode: 'practice' \| 'match'): Promise<GatewayResult<void>>` | 公開ページ・運営のモードを切り替える（RPC `admin_set_mode`。AC-021・123） |
| | `createEvent(token, eventId: EventId, name: EventName): Promise<GatewayResult<void>>` | イベント作成。`eventId` はクライアントが作成操作ごとに採番して渡す（通信断後の再試行で二重作成にならないよう、RPCは同じIDなら作成済みとして成功を返す。冪等） |
| | `setCurrentEvent(token, eventId): Promise<GatewayResult<void>>` | 現在イベントの選択 |
| | `updateEventSettings(token, event: Event): Promise<GatewayResult<void>>` | `event` の名前・チーム名・設定を保存（検証済みの値を渡す） |
| | `setCurrentRound(token, eventId, round: CurrentRound): Promise<GatewayResult<void>>` | 現在ラウンドの設定（0=未開始） |
| | `importMatchTable(token, eventId, table: MatchTable, roster: Roster \| null): Promise<GatewayResult<ImportMatchTableOutcome>>` | 試合表の置換と名簿の再作成（同一トランザクション・冪等）。`roster` が null なら試合表から作る（変更WF 202612021415。旧 `replaceMatchTable` を置換）。`ImportMatchTableOutcome { roundCount, currentRoundReset, rosterCount }` |
| | `assignRestPlayer(token, eventId, ref, name)`: `Promise<GatewayResult<void>>` | 休憩者の割当（`openSlot` は変更WF 202612021415 で、`renameSlot`〔`admin_rename_slot`〕はチーム対応で削除。名前変更は `renameMember` に一本化。ドメインの `MatchTable.renameSlot` は別物で変更なし） |
| | `openSlotFromRound(token, eventId, ref): Promise<GatewayResult<OpenFromRoundOutcome>>` | 起点の枠の名前を、そのラウンド以降のすべての同名の枠で OPEN にし、欠席者を記録する。起点がすでに OPEN なら変更なしで成功（`slots` は空）。`OpenFromRoundOutcome { name: PlayerName \| null, slots: SlotRef[], previousAbsentFromRound: RoundNumber \| null }` |
| | `restoreOpenSlots(token, eventId, name, slots, previousAbsentFromRound): Promise<GatewayResult<RestoreOpenSlotsOutcome>>` | OPEN 伝播の取り消し（伝播した枠を元の名前へ戻し、欠席者の記録を元の値へ戻す）。`RestoreOpenSlotsOutcome { restoredCount, skippedCount }` |
| | `renameMember(token, eventId, ref, name, scope: RenameScope): Promise<GatewayResult<RenameMemberOutcome>>` | 範囲を指定した名前の変更（枠・名簿・欠席の記録を1トランザクションで。変更WF 202612042124）。`RenameMemberOutcome { name: PlayerName \| null（旧名。変更なし・起点が OPEN は null）, newName, scope, slots: SlotRef[], previousAbsentFromRound, rosterAdded, rosterRemovedIndex: number \| null, absenceRecorded }`。拒否は失敗の `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`。旧 `renameSlot` はチーム対応で削除 |
| | `restoreRenameMember(token, eventId, request: RestoreRenameRequest): Promise<GatewayResult<RestoreRenameOutcome>>` | 名前変更の取り消し（枠・名簿・欠席の記録を戻す。別の名前に変わった枠は戻さず件数に数える）。`RestoreRenameOutcome { restoredCount, skippedCount, rosterRestored }` |
| | （共通契約） | 例外を送出せず、通信失敗も `ok:false`（`COMMUNICATION`/`TIMEOUT`/`SERVICE_UNAVAILABLE`）で返す。トークン・PINはログに出さない。`TOKEN_INVALID` は `ok:false` の `code` で返す |
| `AdminTokenStore`（`ports/admin-token-store.ts`。旧 `AdminPinStore` を置換） | `load(): AdminLogin \| null` / `save(login: AdminLogin): boolean` / `clear(): void` | トークンとチームIDを端末に保持（再読み込み・再起動後も有効。PIN は保存しない）。例外を送出しない |
| `MatchTableFileParser` | `parse(input: ImportFileInput): Promise<ParseOutcome>` | `ParseOutcome = { ok: true; rows: RawMatchRow[]; detectedEncoding: 'UTF-8' \| 'Shift_JIS' \| 'xlsx' } \| { ok: false; issues: ImportIssue[] }`。内容の検証は行わず、列の欠落・文字コード・形式の問題のみ報告。例外を送出しない |

## 依存関係とレイヤー規則

- 依存先: ドメイン層、共通の純粋関数（`Logger`）。依存元: プレゼンテーション層（関数群・`main`）。具象の組み立ては `main` のみ。
- 禁止: インフラ層・プレゼンテーション層・DOM・supabase-js・SheetJS・qrcode・viewer-page への `import`。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | 認証／トークン付き実行／モード／編集対象の同期／取込／枠編集／ラウンド切替／イベント管理／Undoを別クラスに分離。いずれも単一アクター（運営者）で、各クラスの変更理由は1つ |
| O | Undo対象・取込形式・Gatewayの操作は実装クラスの追加で拡張。既存クラスの条件分岐追加を要しない |
| L | ポートの契約（例外を出さず結果で返す）を明記。`UndoableOperation` 実装は同じ契約（`undo` 失敗は例外で通知・状態保持） |
| I | ゲートウェイは利用単位のメソッドに分離（フラグで切り替えない）。サービスは必要なポートのみ受け取る |
| D | すべてコンストラクタ注入。上位はポートに依存 |
| テスタビリティ | 判断・検証・分類（`AuthorizedCommandExecutor` の分類・`UndoRegistry`・`AdminSession` の遷移）は外部アクセスから分離。外部アクセスを伴う部分は試験用Supabaseの実RPCで試験（ダミー不使用） |
| ユビキタス言語 | ubiquitous-language.md の `MatchTableImportService.importMatchTable`→本書では `analyze`/`commit` に分割（辞書を更新）。その他のメソッド名（`login`・`logout`・`undoLast`・`setCurrentEvent`）は一致 |

## 実装WFでの設計同期の履歴（以下の各節）

> チーム対応（変更WF 202612071524-team-mode-redesign）の注記: 以下の「実装WFでの設計同期」各節は、当時の実装の記録（履歴）である。PIN 方式の記述（`AdminPinStore`・`requirePin`・`onPinRejected`・`verifyPin`・`pinStore`・`remainingAttempts`・PIN 無効の分類・`renameSlot` のゲートウェイ操作）は、チーム対応でトークン方式（`AdminTokenStore`・`requireToken`・`onTokenRejected`・`login`）に置換済みである。現行の仕様は本書の上の各表と、末尾の「練習（チーム対応後）」章を正とする。

## 実装WFでの設計同期（フェーズ5: 運営基盤。2026-12-02）

実装・レビューで判明した、設計との差分を実装側に合わせて追記した（すべて軽微・1クラス以内。ユーザー事前承認指示「確認は不要。最後まで回し切ること」に基づきAIが安全側で判断）。

> 履歴注記（変更WF 202612021415）: 本節（フェーズ5）は当時の実装の記録である。#7 の `RestoreSlotNameOperation` は削除済みで、現行は `RestoreOpenSlotsOperation`（ラベル「枠のOPEN化」・5000ms。上の「UndoRegistry と Undo操作」の表）。現行仕様は本書の上の各表と末尾の「変更WF 202612021415」節を正とする。

| # | 対象 | 設計への追記内容 | 理由 |
|---|---|---|---|
| 1 | `AdminSession.login` | ロック中（`Locked` かつ `now < lockedUntil`）は新しいRPCを出さず `{kind:'Locked', until}` を返す。確認中（`Verifying`）の二重 `login` は新しいRPCを出さず、確認中の結果を共有して返す。ゲートウェイが例外を送出しても `Verifying` のまま固まらず `LoggedOut`＋`CommunicationError` にする | A-LOGINは入力を無効化済みで最終防御はサーバー側のロック。無駄なbcrypt検証を避ける。ポート契約違反への耐性 |
| 2 | `AdminSession.login` の失敗分類 | `PIN_INVALID`→`Rejected`、`LOCKED`→`Locked`、それ以外（`PIN_NOT_SET` を含む）→`LoggedOut`＋`CommunicationError`。`PIN_NOT_SET` はERRORログ（コードのみ）で区別する。画面の「運営PINが設定されていません」表示（`messageOfOperationError` の `ServiceUnavailable`）は、`login` 以外の操作でPIN未設定が返ったときの文言であり、`login` の `LoginOutcome` には専用の種別を設けない（種別追加はフェーズ7の画面実装で必要になれば設計同期で行う） | `LoginOutcome` は5種別で確定済み。YAGNI |
| 3 | `AdminSession` の分割 | 型・定数を `admin-session-model.ts`、PIN形式判定を `pin-format.ts` に分離（`isValidPinFormat`・`PIN_MIN_LENGTH`・`PIN_MAX_LENGTH`）。`describeLogin`（function-spec-admin-page.md 3）の「AdminSession と同じ形式」は `isValidPinFormat` を呼ぶ | 1ファイル200行以下（program-structure.md 第3章の方針）。画面とセッションで同じ判定を共有 |
| 4 | `AuthorizedCommandExecutor` | コンストラクタの第3引数に時計 `now: () => Date`（既定 `() => new Date()`）を追加。`Locked` の解除時刻 `now + retryAfterSeconds` の算出に使う。ロック秒数が無い場合は60秒。通信系（`COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`）の連続失敗を数え、サーバーの応答（成功・業務失敗）で0に戻す | `AdminSession` と同じく時刻を注入できるようにし、試験を時計に依存させない |
| 5 | `AdminWorkspace` | 再取得のポーリングは「`Connected` でない間（接続前 `Connecting`・切断 `Disconnected`）」に行う（設計は `Disconnected` のみ）。時計 `now` を第5引数に追加。型・初期値を `admin-workspace-model.ts`、取得と状態変更への変換（純粋）を `admin-workspace-fetch.ts` に分離 | 接続が確立する前に失敗した場合も取得が止まらないようにする。1ファイル200行以下 |
| 6 | ポート | `GatewayFailure`（失敗側の型）・`ReplaceMatchTableOutcome`（試合表置換の成功値）・`DetectedEncoding` を型として公開 | 型の名前付け。`GatewayResult<T>` の定義は不変 |
| 7 | Undo操作のラベル・期限 | `RestoreRoundOperation`＝「ラウンド切替」5000ms、`RestoreSlotNameOperation`＝「枠のOPEN化」5000ms、`RestoreMatchTableOperation`＝「試合表の取込」10000ms。`UndoRegistry.undoLast` は取り消し中の二重呼び出しを `Nothing` で無視し、取り消し中に新しい操作が登録されたら新しい操作を保持する | トースト表示用の名称の確定。連打でRPCが二重に出ないようにする |

## 実装WFでの設計同期（フェーズ6: 運営ユースケースサービス。2026-12-03）

実装・レビューで判明した、設計との差分を実装側に合わせて追記した（すべて軽微・1クラス以内。ユーザー事前承認指示「確認は不要。最後まで回し切ること」に基づきAIが安全側で判断）。

> 履歴注記（変更WF 202612021415）: 本節（フェーズ6）は当時の実装の記録である。#5 の `openSlot`（名前のある枠だけ RPC を出す・`RestoreSlotNameOperation`）と #8 の `saveRoster`・`missingFromRoster` は現行仕様ではない（`saveRoster`・`RestoreSlotNameOperation` は削除済み。`openSlot` は起点以降の同名の枠へ伝播し `RestoreOpenSlotsOperation` を登録する）。#5 の `renameSlot` の警告判定のうち名簿が空のとき照合しない規則・`findRenameWarnings` は現行も有効で、警告に `ABSENT_PLAYER`（欠席者の名前）が加わった。現行仕様は本書の上の各表と末尾の「変更WF 202612021415」節を正とする。

| # | 対象 | 設計への追記内容 | 理由 |
|---|---|---|---|
| 1 | 時計の注入 | `MatchTableImportService`（第8引数）・`MatchTableEditService`・`RoundSwitchService`（第5引数）に時計 `now: () => Date`（既定 `() => new Date()`）を追加。Undo の期限の起点（`undo.register(op, now())`）に使う | `AuthorizedCommandExecutor`（フェーズ5 設計同期#4）と同じく、試験を時計に依存させない |
| 2 | `MatchTableImportService.commit` | 上書き前の試合表は、初回取込（`mode='New'`）でも**常に最新を取得**する。取得に失敗したら（`DataAccessError`）保存せず `AdminOperationError`（Communication 等）で中止する。プレビュー後に他の運営者が試合表を取り込んでいた（`mode='New'` なのに最新が存在し、上書きの確認も無い）ときは `Conflict` で中止し、意図しない上書きを防ぐ。確認済み（`confirmedOverwrite=true`）なら最新を上書き前として保持して取り消しを登録する | UR-016（上書き確認）をアプリケーション層でも強制する。取得失敗のまま上書きすると取り消せなくなるため安全側で中止 |
| 3 | 取込の型 | `ImportMode`（`'New' \| 'Overwrite'`）・`ImportPreview`・`ImportCommitResult` を `match-table-import-service.ts` から export。解析失敗（列欠落・形式不正・文字化け疑い）のプレビューは、解析の指摘だけを `report.errors` に持ち、サマリは行数・ラウンド数・コート数とも0、`mode`/`existing` は現在のスナップショットから決める（`canCommit=false`） | 型名の付与。画面が上書き警告の要否を解析失敗時も同じ形で扱える |
| 4 | エラー変換 | `admin-operation-error.ts` に `fromDataAccessError(error)`（`DataAccessError.kind`: Communication/Timeout→`Communication`、ServiceUnavailable→`ServiceUnavailable`、他→`Unexpected`。原因は `cause`）と `fromDomainError(error)`（`DomainValidationError`→`Validation`＋`issues`＋`code:'VALIDATION'`、`SlotNotFoundError`→`Conflict(NOT_FOUND)`、`SlotNotOpenError`→`Conflict(SLOT_NOT_OPEN)`、`NotRestPlayerError`→`Conflict(NOT_REST_PLAYER)`、`CourtInUseError`→`Conflict(COURT_IN_USE)`、`RoundOutOfRangeError`→`Conflict(ROUND_OUT_OF_RANGE)`、他→`Unexpected`）を追加 | 3サービスで同じ変換を重複させない。ドメインの事前検証で拒否した場合も、サーバー側の拒否と同じ `Conflict` ＋同じコードで画面が扱える |
| 5 | `MatchTableEditService` | 試合表が無い、または枠が存在しないときは RPC を出さず `Conflict(NOT_FOUND)`。`renameSlot` の警告（`NOT_IN_ROSTER`・`DUPLICATE_IN_ROUND`）の判定は純粋関数 `findRenameWarnings(renamed, roster, ref, name)` として export（保存成功後に返すが、判定は外部アクセスから分離して単体試験する）。名簿が空のときは名簿の照合を行わない。`DUPLICATE_IN_ROUND` は同じラウンドの全試合の枠を数え、同じ試合内の2枠が同名の場合も含む。`openSlot` は名前のある枠だけ RPC を出し `RestoreSlotNameOperation`（5秒）を登録、すでにOPENなら RPC もUndoも無し。`restPlayersOf` は `snapshot.restPlayersOf(round)`（試合表が無いときは名簿の全員）を返す | 設計「処理概要」の具体化。テスタビリティ（判断と外部アクセスの分離） |
| 6 | `RoundSwitchService` | `next`・`previous` の端、`jumpTo` の範囲外はドメイン例外を `Conflict(ROUND_OUT_OF_RANGE)`、整数でない・負の値は `Validation`（欄 `currentRound`）に変換して RPC を出さない。現在と同じラウンドへの切替は RPC もUndoも無し（`changed:false`） | 設計「`switchTo`（内部）」の具体化 |
| 7 | `EventAdminService.saveSettings` | `SettingsDraft` の欄の識別子は `eventName`・`team1Name`・`team2Name`・`startTime`・`matchMinutes`・`courtCount`（チーム名の指摘は `teamName` から `team1Name`/`team2Name` へ付け替える）。使用中コートがコート数に収まらないときは `Validation`（`issues:[{field:'courtCount', code:'OUT_OF_RANGE', params:{min: 使用中の最大コート番号, max: 6}}]`、`code:'COURT_IN_USE'`）にする。`ValidationIssueCode` に新しい種別は追加しない | 画面が欄に指摘を出せる形にする。値オブジェクトの指摘種別（ドメイン確定事項）を変えない |
| 8 | `EventAdminService` のその他 | `previewSchedule` は時刻プレビューに最低3ラウンド分を出し、30ラウンドで頭打ちにする（入力の検証には時刻と試合の長さだけを使い、コート数に依存しない）。`listEvents`・`loadForReview` の `DataAccessError` は ERROR ログのうえ `fromDataAccessError` で `AdminOperationError` にする。`saveRoster` の `missingFromRoster` は保存成功後に `table.namesNotIn(roster)` から返す（試合表が無ければ空） | 設計の具体化 |
| 9 | 試験 | 各サービスは、サーバーの応答を要しない部分（入力検証・ドメイン検証・休憩者候補・RPCを出さない冪等操作・取込の解析と検証・読み取り失敗の変換）を実ブラウザ試験（`*.browser.test.ts`。接続できないホストを向いた実のゲートウェイ・リポジトリ。`tests/support/admin-service-kit.ts`）で確かめる。保存成功・上書き・Undo復元・警告・競合は `*.integration.test.ts`（試験用Supabase。実行は PENDING-001 で保留） | モック禁止（layered-architecture.md）。DBなしで実行できる範囲を最大化 |

## 実装WFでの設計同期（変更WF 202612021415: 名簿の自動作成・OPEN の伝播）

差分設計（changes/202612021415-ui-roster-open-propagation/delta-object-design.md 2章・delta-design-application-infra.md）の内容を本書へ反映した。主な変更: ① `AdminCommandGateway` の `replaceRoster`・`replaceMatchTable`・`openSlot` を `importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` に入れ替え（結果型 `ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`）。② `MatchTableImportService` のコンストラクタの `matchTableRepository` を `eventRepository` へ置換し、commit 直前の再取得で上書き前の試合表と名簿・欠席者を保持。③ `MatchTableEditService.openSlot` を伝播（`OpenPropagationPlan` と新RPC）に変更し、警告に `ABSENT_PLAYER` を追加。④ `EventAdminService.saveRoster`・`RosterDraft`・`SaveRosterOutcome` を削除。⑤ `RestoreSlotNameOperation` を削除し `RestoreOpenSlotsOperation` を新設、`RestoreMatchTableOperation` に `previousRoster` を追加。実装WFでの設計同期（W5・W6）: 取り消しで戻せなかった枠の INFO ログは `MatchTableEditService.openSlot` が `onSkipped` を包む関数の中で出す（`RestoreOpenSlotsOperation` 自体はロガーを持たず `onSkipped` を1回呼ぶだけ）。取込の INFO ログに出場者数を加えた（件数のみ）。

## 実装WFでの設計同期（変更WF 202612042124: 名前の変更の範囲選択と名簿・欠席の伝播）

差分設計（changes/202612042124-rename-member-propagation/delta-design-domain-application.md C・delta-object-design.md）の内容を本書へ反映した（上の各表に「変更WF 202612042124」と注記した箇所）。主な変更: ① `AdminCommandGateway` に `renameMember`・`restoreRenameMember` と結果型（`RenameMemberOutcome`・`RestoreRenameRequest`・`RestoreRenameOutcome`）を追加（12操作。既存の10操作は残す）、`GatewayErrorCode` に3種（`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`）と `GatewayFailure.conflict`・`AdminOperationError.conflict` を追加（分類は3種とも `Conflict`）。② `MatchTableEditService.renameSlot` に `scope`・`onUndoSkipped` を末尾追加し、`planRename` を新設、`EditOutcome` に4項目を追加。③ `RestoreRenameOperation` を新設（`UndoRegistry` は1件のみ保持の規則のまま。名前変更の直後に別の取り消し可能な操作を行うと名前変更は取り消せなくなる）。実装で確定した補足: `planRename` は起点が OPEN のとき `direct` を返す（design-sync DS-8）。`RestoreRenameOperation` の `onSkipped` は `skippedCount > 0` または `rosterRestored === false` のとき1回呼ぶ（件数は画面に出さず、INFO ログに件数のみ）。`AdminRpcPayloadSerializer` は変更しない（引数は数値・文字列・真偽値・枠の配列のみで、枠の整形はゲートウェイ内の `slotRefPayload`）。

---

## 練習（チーム対応後。変更WF 202612071524-team-mode-redesign で作り替え）

> 変更WF 202612051511-practice-pairing で追加した「練習会」中心の設計（`PracticeSession`・端末内の複数練習会・PIN 付きアップロード）は、チーム対応で全面的に置き換えた。廃止したもの: `PracticeSessionStore`（ポート）・`PracticeUploadGateway`（ポート）・`PracticeRemoteService`・旧 `PracticeWorkspace`（`startNew`・`open`・`importRemote`・`hasLocal`・`update`・`localSessions`・`restoreIssue`・`storageAvailable`）・旧 `PracticeRoundService`・旧 `PracticeRosterImportService`・旧 `PracticeServices`。練習の記録はチームごとに1つの連続した記録（`PracticeRecord`）で、変更は小さな RPC と端末の未送信キューで**自動保存**する（アップロード操作はない。AC-036〜043）。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/`（delta-object-design.md 2.3・delta-design-practice-v2.md 2章）に履歴として残す。
>
> **クラス名について（DS-69）**: 差分設計は `PracticeWorkspace` ほかの名前を維持するとしたが、新旧共存期間に導入した名前のまま実装が完成した。実際の名前は `PracticeRecordWorkspace`・`PracticeRecordRoundService`・`PracticeRecordRosterImportService`・`PracticeRecordServices`（旧クラスの削除後も改名していない）。本書は**実装の名前**で書く。

### 1. ポート（`application/admin/ports/`。ポートが使う型も同じ `ports/` に置く。M-2）

| ポート／型 | 内容 |
|---|---|
| `PracticeChange`（`practice-change.ts`） | 端末の未送信キューの1件。`{ id: string; rpc: PracticeRpcName; args: Readonly<Record<string, unknown>>; targetKey: string; queuedAt: string }`。`PracticeRpcName = 'upsertMember' \| 'importMembers' \| 'deleteMember' \| 'setParticipation' \| 'setMatchups' \| 'setMemberSettings' \| 'setAllParticipation' \| 'saveRound' \| 'setResult' \| 'clearResult'`。`targetKey`（畳み込みの単位）は `member:<id>`・`memberDelete:<id>`（削除。`upsertMember` と別にして順序を保つ。DS-43）・`participation:<id>`・`participation:all`・`result:<matchId>`・`round:<date>:<no>`・`matchups`・`import:<uuid>`（畳み込まない）。`setResult`・`clearResult`・`saveRound` の `args` は `roundKey`（`<playDate>:<round_no>`）を持ち、serializer が RPC 送信前に除く（DS-42）。`memberArgs` は `position`（名簿の位置）を持ち、`saveRound` の試合の `p1a〜p2b` は MemberId ではなく名前（DS-57） |
| `SyncState`（`sync-state.ts`） | 保存状態の判別共用体（DS-44）: `Saved` / `Sending` / `Pending{count}` / `Rejected{rejected: RejectedChange[]}` / `AwaitingLogin{count}`。`RejectedChange = { changeId; rpc; reason: 'Validation' \| 'Conflict' \| 'Unexpected' }` |
| `PracticeCommandGateway`（`practice-command-gateway.ts`） | `upsertMember`・`importMembers`・`deleteMember`・`setParticipation`・`setMatchups`・`setMemberSettings`・`setAllParticipation`（バッチ RPC 1回。m-1）・`saveRound`・`setResult`・`clearResult`（各 `(token: AdminToken, args: PracticeChange['args']) => Promise<GatewayResult<void>>`。引数の整形は serializer が行う。DS-40）、`clearAll(token)`。失敗は `GatewayResult`（`TOKEN_INVALID`・`VALIDATION`・`NOT_FOUND`・`COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE` ほか。`DUPLICATE`・`RESULT_OUT_OF_RANGE` は結果マッパーが `VALIDATION` に写す。DS-41）。例外を送出しない |
| `PracticeQueueStore`（`practice-queue-store.ts`） | `load(teamId): readonly PracticeChange[]`・`save(teamId, queue): boolean`・`clear(teamId): void`。未送信キューの端末内保存（実装キー `pickle.admin.practiceQueue.v1.<teamId>`）。例外を送出しない。容量超過は `false`（`Rejected` で知らせる） |
| `PracticeStateReader`（`practice-state-reader.ts`） | `read(token): Promise<GatewayResult<PracticeState>>`（RPC `practice_get_state`。DS-55: インフラ層は `AdminOperationError` を import できないため `GatewayResult` で返し、呼び出し側が `executor.run` で包む）。`PracticeState = { record: PracticeRecord; standings: readonly PlayerStanding[]; fromCache?: true }`（`standings` は全期間のサーバー集計で `draws` を含む。`fromCache` は端末の写しから作った結果のとき付く） |
| `PracticeStateCache`（`practice-state-cache.ts`） | `practice_get_state` の戻りの端末内の写し（`pickle.admin.practiceState.v1.<チームID>`）。`load(teamId)`・`save(teamId, envelope)`・`clear(teamId)`。全メソッドは例外を送出しない。通信できないまま開き直したときの土台にする（AC-040。DS-118）。`PracticeStateCacheBinding = { store; teamId: () => string \| null }`（読み取り口が使う結び付き） |
| `ConnectivityMonitor`（`connectivity-monitor.ts`） | `start(onOnline: () => void): void`・`stop(): void`（ブラウザの `online` イベント） |
| `AdminLogin`・`AdminToken`・`AdminTokenStore` | 2.1・ポート表を参照 |
| `RosterCsvReader`（`roster-csv-reader.ts`。維持） | `read(bytes: ArrayBuffer): { ok: true; text } \| { ok: false; reason: 'TOO_LARGE' \| 'UNREADABLE' }`。既存の文字コード判定（`ImportTextDecoder`）をポート越しに再利用する（変更なし） |

### 2. `application/admin/practice/`

#### `PracticeRecordWorkspace`（`practice-record-workspace.ts`。練習の記録の作業場）

- 役割: 運営画面が操作するメモリ上の `PracticeRecord`（名簿・対戦設定・**今日（JST）のラウンドだけ**）と、サーバー集計の通算成績を保持し、操作を未送信キューへ渡す。
- コンストラクタ `(reader: PracticeStateReader, executor: AuthorizedCommandExecutor, sync: PracticeSyncService, deps: PracticeRecordWorkspaceDeps, logger)`。`PracticeRecordWorkspaceDeps = { today(): PlayDate; now(): Date; newId(): string }`。`today` は常に日本時間（`PlayDate.fromInstant(now)`。端末の時刻帯によらない。T-147・DS-127）、`newId` は `crypto.randomUUID()` で試合 ID の採番はこれだけを使う（DS-68・DS-70）。
- `PracticeRecordWorkspaceModel`（`practice-record-workspace-model.ts`）: `record: PracticeRecord`・`syncState: SyncState`・`loadStatus: 'Idle' \| 'Loading' \| 'Ready' \| 'Failed'`・`progress: PracticeProgress`。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `model` / `subscribe` | `()` / `(listener)` | `PracticeRecordWorkspaceModel` / 解除関数 | 現在値／購読 | なし | なし |
| `today` / `newId` | `()` | `PlayDate` / `string` | ラウンドサービスが日付・試合 ID の採番に使う（DS-70） | なし | なし |
| `start` | `()` | `Promise<void>` | 読み込みの前に record・成績を空に戻す（チーム切替で前チームの記録を残さない。DS-126）。`practice_get_state` を `executor.run` で読み、**サーバー状態に未送信キュー（`sync.pendingChanges()`）を先頭から順に重ねて** record を作る（`replayChanges`。重ねられない・変化のない変更は飛ばして件数に数える。TP-022/023）。読み取り中に送信が確定してキューから消えた変更（拒否されたものを除く）も、結果の先頭に重ねる（T-148・DS-130）。通信不可（`COMMUNICATION`/`TIMEOUT`/`SERVICE_UNAVAILABLE`）のときは端末の写しを使い同様に重ねる（初回表示だけ）。写しもなければ `loadStatus='Failed'`（キューがあれば空の record に重ねて表示）。読み取りの採用順は開始順の通し番号 `readSeq` で揃え、後から始めた読み取りが記録を採用済みなら古い `start` は上書きしない（DS-129・132）。重ね直しがあり `Saved` なら完了後に `refreshProgress(true)` を1回起動する（DS-131） | `practice_get_state` の呼び出し | なし（`loadStatus` で表す） |
| `reload` | `()` | `Promise<void>` | サーバーの状態の読み直し（保存できなかった変更の「読み込み直す」。全消去の後処理 DS-86）。未送信のキューが残っていれば先に送ってから読む | 読み取り | なし |
| `apply` | `(compute: (record: PracticeRecord) => PracticeResult<PracticeComputed>)` | `PracticeApplyResult` | `compute` の中でドメイン操作（`PracticeRecord` のメソッド）を実行して次状態と `operation: PracticeOperation \| null` を返す。成功すれば**メモリの record を更新して購読者へ通知**し、`createPracticeChanges(operation, 次状態, deps)` で `PracticeChange[]` を作って `sync.enqueue` へ渡す。`operation` が `null` のときは記録の更新のみでキューへ積まない（取り込みで追加0件）。ドメインの失敗は `{ ok: false; error: PracticeError }`（DS-67。差分設計の `apply(op)` から変更） | キューへの追加 | なし |
| `refreshProgress` | `(syncRecord = false)` | `Promise<void>` | 全期間の成績（`practice_get_state`）を取り直す。成績タブを開いたとき・キューが空になったとき（`Saved` への遷移時）・成績タブ表示中の30秒ごとに呼ぶ（M-6）。`syncRecord=true` のときは record もサーバーの状態に合わせる。**写し（`fromCache`）由来の結果は採用しない**（巻き戻り防止。DS-121）。読み取り開始時から版（`apply`・`start`・`refreshProgress` ごとに進む）が進んでいたら結果を採用しない（読み取り中の入力を守る。DS-120）。取得に失敗しても手元の表示は変えない | 読み取り | なし |
| `dispose` | `()` | `void` | 購読・タイマーの解除 | 解除 | なし |

- 世代と版: workspace は `start` 世代（チーム切替で変わる）と版を持つ。await 後に世代が変わっていたら結果を捨てる（DS-120・123）。
- 変更理由: REQ-C-007（自動保存）・REQ-C-008（練習会の廃止）。旧 `update`（練習会1件を端末へ保存）→ `apply`（メモリ更新＋キュー投入）。

#### `PracticeOperation` と `practice-change-factory.ts`（`PracticeChange` を作る唯一の場所。O-7）

- `PracticeOperation`: `{kind: 'upsertMember', id} \| {kind: 'importMembers', ids} \| {kind: 'deleteMember', id} \| {kind: 'setParticipation', id} \| {kind: 'setAllParticipation', participating} \| {kind: 'setMemberSetting', ids} \| {kind: 'setMatchups'} \| {kind: 'saveRound', round} \| {kind: 'setResult', matchId} \| {kind: 'clearResult', matchId}`（対象だけを指す型。ドメイン操作の結果は持たない。DS-67）。
- `createPracticeChanges(op: PracticeOperation, after: PracticeRecord, deps: { newId(): string; now(): Date }): PracticeChange[]`: 操作と**操作後の状態**から `PracticeChange` を組み立てる純粋関数。ドメイン（`PracticeRecord` など）は `PracticeChange` を知らない。ハンドラ・サービスも `PracticeChange` を組み立てない。
- `setAllParticipation` は、状態が変わる人がいれば**1件**の `PracticeChange` を作る（バッチ RPC 1回。いなければ何も返さない。AC-144・m-1）。
- **`saveRound`（変更WF 202612081900 D-032。AC-042）**: ドメインが持つ各試合の結果をそのまま送る（`matches` の各要素の `score1`・`score2` は、結果ありなら点数、結果なしなら null）。**before**: 全試合を結果なしで送っていたため、サーバーの `practice_save_round`（ラウンド全体を delete → insert で置き換える）で、入れ替えで人が変わらない試合の記録済みの結果までサーバー側で消えていた（既存不具合）。**after**: 結果の扱いはドメインだけが決める。新しいラウンド・作り直しは結果なし、入れ替え（`PracticeRecord.swapInLatestRound`）は人が変わった試合だけ結果なし、人が変わらない試合は結果を残す。`op.round`・`after` は従来どおり（`roundKey`・`playDate`・`roundNo`・`courtCount`・`restNames`・`matches` の組み立ては変更なし）。サーバーはラウンド全体を置き換えるため、別端末が後から変えた結果は全体置換で送った側が後勝ちになる。ドメイン・インフラ・DB・RPC・畳み込みの規則（`round:<roundKey>` の `targetKey`）は変更しない。変更範囲はこのファイル（`src/application/admin/practice/practice-change-factory.ts`）の1件だけ（design-sync-log.md DS-004・DS-005）。テスト観点: 結果ありの試合の `score1`・`score2` が送られる、結果なしは null、入れ替えで人が変わった試合だけ null、変わらない試合は点数が残る。

#### `PracticeSyncService`（`practice-sync-service.ts`。未送信キューと自動送信）

- 役割: 練習の変更（`PracticeChange`）を**端末の未送信キューに追加し、先頭から1件ずつ自動送信**する。成功した分をキューから外す。保存状態 `SyncState` を購読者へ通知する（保存状態バー。AC-038〜041）。
- コンストラクタ: ゲートウェイ（`PracticeCommandGateway`）・`PracticeQueueStore`・`AuthorizedCommandExecutor`・`ConnectivityMonitor`・`Scheduler`（`(fn, delayMs) => 取消関数`。再送タイマーを注入。DS-45）・ロガー。再送の間隔 `RETRY_DELAYS_MS = [5000, 10000, 20000, 40000, 60000]`（`online` イベントでも即時再送。I-8）。
- 畳み込みの規則（O-3）: `upsertMember`（`member:<id>`）は、同じ `targetKey` の未送信があれば**元の位置のまま引数だけ置き換える**（作成が後続の `participation`・`settings` より先に届くように）。それ以外の `targetKey` は、同じ `targetKey` の古い未送信を取り除き、新しい変更を**末尾に追加する**。ただし**送信中の項目**は置き換えも取り除きもしない（結果とキューの整合を保つ）。`participation:all` を積むときはそれ以前の `participation:<id>` を取り除く。`saveRound` が同じラウンドを置き換えるときは、そのラウンドの試合に対する未送信の `setResult`・`clearResult` を同時に除く（置き換え後は試合 ID が変わり、残すと `NOT_FOUND` でキューが詰まるため。M-5）。
- 失敗の扱い: 通信失敗・タイムアウト・サービス停止は `Pending(n)` で再送待ち。`TOKEN_INVALID` はキューを**保持**して `AwaitingLogin`（再ログイン後に `restore`/`resume` で再開。AC-041）。**結果系（`setResult`・`clearResult`）の `NOT_FOUND` は冪等に成功扱いで捨てる**。`VALIDATION` など恒久的な拒否は、その変更を先頭から外して `Rejected` の一覧に積み、後続の送信は続ける（キューを止めない。M-5）。キューが空で `Rejected` が無ければ `Saved`、空で `Rejected` があれば `Rejected` のまま。

| メソッド | 処理概要 |
|---|---|
| `enqueue(changes)` | 畳み込んで `PracticeQueueStore` に保存してから送信を開始 |
| `syncState()` / `subscribe(listener)` | 現在の `SyncState`／購読 |
| `pendingChanges()` / `rejected()` | 未送信の変更の一覧（`PracticeRecordWorkspace.start` が重ね合わせに使う）／恒久拒否された変更の一覧 |
| `restore(teamId)` | 起動時・再ログイン時にキューを読み、`awaitingLogin`・`retryCount` を戻して送信を再開（AC-040・041。DS-122）。チームが変わる restore では**世代を進め**、`rejectedList`・`inFlightId` を空にし、再送タイマーを止める。古い送信（pump）は世代を持ち、await 後に世代が変わっていたら状態を触らず終了する（成功・拒否で終えた変更だけ元チームのキーの保存済みキューから外す。DS-123） |
| `resume()` | 再送の即時実行（保存状態バーの「再送する」。DS-87） |
| `discardRejected()` | `Rejected` の一覧を破棄する（保存状態バーの「破棄」） |
| `clearAll()` | 練習の記録の全消去。**キューを経由せず直接送る**（確認後の即時実行。O-5）。成功後に `workspace.reload()` する（DS-86）。**運営画面からの入口（成績の「練習の記録をすべて消す」と確認ダイアログ）は変更WF 202612081030 で廃止**。メソッド自体は1万試合超の自動削除の周辺の互換のため残す |
| `flush()` / `idle()` | キューの送信完了を待つ（試験・`reload` が使う） |
| `dispose()` | タイマー・接続監視の停止（ログアウト・チーム切替時） |

- 未送信キューの扱い（AC-040・041。DS-125）: **明示ログアウト後も未送信キューは端末に残す**（同じチームで再ログインすると送られる）。ログアウト時に未送信があれば確認ダイアログ（DLG-10）で知らせる（画面側）。

#### `practice-change-replayer.ts`（`replayChanges`。復元時の重ね合わせ）

- `replayChanges(base: PracticeRecord, changes: readonly PracticeChange[]): { record: PracticeRecord; skipped: number }`: サーバー状態（または端末の写し）から作った record に、未送信の変更を先頭から順に適用して「いまの端末の見え方」を復元する純粋関数。重ねられない変更・変化のない変更は飛ばして `skipped` に数える（DS-119）。適用できないときは例外にしない。`saveRound` の試合・休みの名前から ID を引くときは、名簿を優先し、なければ `base.formerNames`（名前の控え）でも引く。復元する record には `formerNames` を引き継ぐ（変更WF 202612081030 D-045。DS-3）。

#### 運営画面から入口を外した操作（変更WF 202612081030-admin-tabs-practice-ui）
- 運営画面の「全員を参加／不参加」「結果を消す」「練習の記録をすべて消す」は、UI・ハンドラ・画面状態から削除した（`handler-practice-roster.ts` の `setAllParticipation`・`handler-practice-play.ts` の `clearResult`・`handler-practice.ts` の `closeClearConfirm`・`confirmClear`・`practice-clear-*`）。**アプリケーション層・ドメイン層・ポート・RPC・DB は残す**: `PracticeRecord.setAllParticipation`・`clearResult`、`PracticeOperation` の `setAllParticipation`・`clearResult` と `createPracticeChanges` の対応、`PracticeCommandGateway.setAllParticipation`・`clearResult`・`clearAll`、`PracticeSyncService.clearAll`（1万試合超の自動削除の周辺の互換）。端末に残っている旧種別の未送信の変更（`setAllParticipation`・`clearResult`）は、これまでどおり再送し、`replayChanges` でも重ねられる（旧種別のキュー再送の互換。画面から新たに積むことはない）。

#### サービス

| クラス | 内容 |
|---|---|
| `PracticeRecordRoundService`（`practice-record-round-service.ts`） | コンストラクタ `(workspace, planner: PairingPlanner)`。`createNextRound(courtCount: number): PracticeApplyResult`: `RecordPairingContextBuilder.forNextRound(record, today, courtCount)`（**参加者だけ**・今日のラウンド。DS-36）→`planner.plan`→`record.appendRound(plan, today, courtCount, matchIds)`（試合 ID は `workspace.newId()` で採番して渡す。DS-37）を `workspace.apply` で呼び、`saveRound` の `PracticeChange` を作る。参加者が4人未満は `NOT_ENOUGH_PARTICIPANTS`。`redoLatest(courtCount)`: `forRedo`→`replaceLatestRound`→`saveRound`（結果は `None` に戻る）。**名簿から削除した人（名簿にいない人）が最新ラウンドにいるときは、作り直しの参加者から外す**（変更WF 202612081030 D-045。`forRedo` が参加者・`newcomers` から外し、直前の配置に削除した人がいるときは `previous = null`＝直前配置を避ける対象にしない。`replaceLatestRound` も参加者から外す。外した結果が4人未満なら `NOT_ENOUGH_PARTICIPANTS`）。`saveRound` の名前は `record.displayNameOf`（名簿 → 名前の控え → 「（削除した人）」）で作る。入れ替え（`swapInLatestRound`）・結果入力（`recordResult`・`clearResult`）・トグル（`setParticipation`・`setAllParticipation`）・設定（`setMemberSetting`・`setMatchups`）はハンドラが `workspace.apply` を直接呼ぶ（現行の `update(s => s.…)` と同じ形） |
| `PracticeRecordRosterImportService`（`practice-record-roster-import-service.ts`） | コンストラクタ `(workspace, reader: RosterCsvReader, parser: RosterCsvParser)`。`importCsv(bytes): PracticeRecordImportOutcome`（`{ok: true; added; skipped} \| {ok: false; reason: 'TOO_LARGE' \| 'UNREADABLE'}`。`NO_SESSION` はない。DS-71）。`RosterCsvReader`・`RosterCsvParser` の結果を `importMembers` の変更に変換する。新しい人は不参加（AC-135）。すでにいる人（完全一致）は変えず `skipped` に数える。追加0件でもキューへ積まない（`operation=null`） |
| `PracticeRecordServices`（`practice-record-services.ts`） | 組み立て: `{ workspace, rounds, rosterImport, sync }`。`progress` は持たず `workspace.model().progress` を使う（DS-72） |
| `PracticeProgress`（`practice-progress.ts`） | 画面に渡す読み取り専用モデル `{ record: PracticeRecord; standings: readonly PlayerStanding[]; fromServer: boolean }`。`buildProgress(record, serverStandings)`: 全期間の通算成績はサーバー集計（`draws` を含む）。サーバー集計がない間は手元の今日の記録から計算する |

- 日付またぎ・同時保存（m-8）: `PracticeRecord` は今日（JST）のラウンドだけを持つ。日付が変わったら前日の結果は表示も修正もできない。ペア決めの履歴は深夜0時で新しい日にリセットされる。同じラウンドを2台が同時に保存したときは後勝ち（入力済みの結果も置き換わる。AC-128）。
- テスト観点（同期）: `participation:<id>` と `participation:all` を交互に積む並び、`upsertMember` 以外の同じ `targetKey` が末尾に移る、送信中の項目と同じ `targetKey` を積んでも送信中の項目は残る、「追加→参加→改名」の並び、ラウンド置き換えで結果系が同時に除かれる、結果系 `NOT_FOUND` が捨てられる、`VALIDATION` が先頭から外れて後続が進む、破棄と再読み込みで `Rejected` が解消する、`TOKEN_INVALID` で `AwaitingLogin` になり `restore` で再開する、チーム切替で古い送信が新チームの状態を触らない。復元（`start`）: キューの重ね合わせ・通信不可の写し・読み取り中に確定した変更の重ね直し・採用順。

### 3. 認証状態の変化に応じた後始末（プレゼンテーション層にある部品。本層の部品を束ねる）

> 配置は `src/presentation/admin/`（object-design は presentation を持たないため、ここに要点を記す）。

- `session-lifecycle.ts`（`createSessionLifecycle(deps): AdminSessionListener`）: `AdminSession` の状態変化を購読して後始末を束ねる。`LoggedIn` 以外（ログアウト・トークン無効・ロック）→ `UndoRegistry.clear()`・`ModeService.reset()`（変更WF 202612081030 で `restore('unselected')` から置換。`deps.mode` は `Pick<ModeService, 'reset'>`）・（ログイン中だったとき）`AdminWorkspace.stop()`・`PracticeSyncService.dispose()`。**下部画面の記憶（`BottomScreenMemory`）は端末に残し、消さない**（再ログインで記憶した画面で開く。AC-013）。`LoggedIn` でチームが新しくなった → （別チームから切り替わったときは）`UndoRegistry.clear()`、`AdminWorkspace.start(team)`・`PracticeSyncService.restore(teamId)`・`PracticeRecordWorkspace.start()`・`onTeamLoggedIn`（最後のチームの記録・モードの復元などの画面側の後処理）（AC-027・114・136。D-T06）。
- `device-copy-policy.ts`（`deviceCopyToClear(context, model): string \| null`・`applyDeviceCopyPolicy(cache, context, model)`）: 端末の写し（`PracticeStateCache`）を消すべきチームを決める純粋関数。**明示的なログアウト**（`LoggedIn`→`LoggedOut` でトークン無効の通知なし）と**別チームへのログイン**で前チームの写しを消す（共有端末に名簿の名前・成績を残さない）。トークン無効・ロック・同じチームへの再ログインでは消さない。最後にログインしたチーム `lastTeamId` はメモリだけで保持する（ページ再読み込みで失われる点は既知の残課題。PENDING-046。DS-124）。