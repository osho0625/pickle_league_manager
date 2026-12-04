# アプリケーション層オブジェクト設計: admin-page

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_application, 対象成果物: admin-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 配置先（確定はphase10）: `src/application/admin/`。型表記はTypeScript風。依存先: ドメイン層（object-design-shared-logic-domain.md）。
> 内側処理1（ドメイン層設計）: admin-page は自前のドメイン層を持たない（layered-architecture.md）。shared-logic のドメイン層を利用するためドメイン層の新規設計は行わない（AI判断として記録）。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）、`admin/index.html` エントリ。SheetJS・qrcode はインフラ層（`SheetJsMatchTableFileParser`）とプレゼンテーション層の関数に限定し、本層・ドメイン層は依存しない。

## 設計方針

- 責務: 運営ユースケース UC-011〜039 のうち運営操作の手順（認証状態・取込・枠編集・ラウンド切替・イベント管理・Undo・他端末変更の反映）。
- 書き込みはすべて `AdminCommandGateway`（PIN付きRPC）経由の1操作=1RPC（原子的。UC-032・035）。読み取りは `EventRepository`・`MatchTableRepository`（ドメインのポート）。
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
| `AdminSession` | 認証状態（LoggedOut/Verifying/LoggedIn/Locked）とPINの保持・破棄を管理する | `gateway: AdminCommandGateway`、`pinStore: AdminPinStore`、`logger` |
| `AuthorizedCommandExecutor` | 保持PINを付けてRPCを呼び、結果を `AdminOperationError` へ分類し、PIN無効・ロックをセッションへ反映する | `session: AdminSession`、`logger` |
| `AdminWorkspace` | 編集対象イベントのスナップショットとイベント一覧を保持し、他端末の変更を検知して再取得する | `eventRepository`、`notifier: EventChangeNotifier`、`logger`、`config?: {pollIntervalMs}` |
| `MatchTableImportService` | ファイル解析→検証→保存の取込手順と、上書き前の試合表・名簿・欠席者の保持（Undo） | `parser: MatchTableFileParser`、`validator: MatchTableImportValidator`、`eventRepository`（旧 `matchTableRepository` を置換）、`gateway`、`executor`、`undo: UndoRegistry`、`logger` |
| `MatchTableEditService` | 枠の名前変更（範囲選択・名簿・欠席・取り消し付き。保存前の判断 `planRename`）・OPEN化（起点以降の同名の枠へ伝播）・休憩者割当（UC-020〜022） | `gateway`、`executor`、`undo`、`logger` |
| `RoundSwitchService` | 現在ラウンドの前後切替・直接切替（UC-017・018） | `gateway`、`executor`、`undo`、`logger` |
| `EventAdminService` | イベント作成・現在イベント選択・設定保存・一覧・過去イベント閲覧（UC-023〜027。名簿保存は変更WF 202612021415で削除） | `eventRepository`、`gateway`、`executor`、`logger` |
| `UndoRegistry` | 直前の取り消し可能な操作を1件だけ保持し、期限内なら実行する（UC-016・019・020） | なし |
| `UndoableOperation`（インターフェース） | 取り消し可能な操作（Command） | 実装: `RestoreRoundOperation`、`RestoreOpenSlotsOperation`、`RestoreRenameOperation`（変更WF 202612042124）、`RestoreMatchTableOperation` |
| `AdminCommandGateway`・`AdminPinStore`・`MatchTableFileParser`（ポート） | 後述 | 実装はインフラ層（`SupabaseAdminCommandGateway`・`SessionStorageAdminPinStore`・`SheetJsMatchTableFileParser`） |

## 共通の型・例外

- `AdminOperationError`（`Error` 継承）: `kind: 'NotLoggedIn' \| 'PinRejected' \| 'Locked' \| 'Validation' \| 'Conflict' \| 'Communication' \| 'ServiceUnavailable' \| 'Unexpected'`、`issues?: ValidationIssue[]`（Validation時）、`code?: GatewayErrorCode`、`conflict?: { name: string; rounds: number[] }`（名前変更の拒否〔`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`〕のとき。変更WF 202612042124）、`retryAfterSeconds?: number`（Locked）、`remainingAttempts?: number`、`serviceSuspected: boolean`（通信系の連続失敗が3回以上。UC-032 AF-2「停止の疑い」）。画面は `kind` から日本語メッセージを決める（system-requirements.md 6.4: 内部コード・スタックは見せない）。
- `GatewayResult<T>` = `{ ok: true; value: T } \| { ok: false; code: GatewayErrorCode; remainingAttempts?: number; retryAfterSeconds?: number; issues?: ValidationIssue[] }`。
- `GatewayErrorCode`: `PIN_INVALID`・`LOCKED`・`PIN_NOT_SET`・`VALIDATION`・`NOT_FOUND`・`SLOT_NOT_OPEN`・`NOT_REST_PLAYER`・`COURT_IN_USE`・`ROUND_OUT_OF_RANGE`・`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`（末尾の3つは変更WF 202612042124 で追加。`GatewayFailure.conflict?: { name, rounds }` を `NAME_*` のときに持つ）・`COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`・`UNEXPECTED`（RPCの戻りコードとの対応は infra-interface-design.md 1.3）。
- 分類（`AuthorizedCommandExecutor`）: `PIN_INVALID`→`PinRejected`、`LOCKED`→`Locked`、`PIN_NOT_SET`→`ServiceUnavailable`（運営向け「PINが設定されていません」）、`VALIDATION`→`Validation`、`NOT_FOUND`・`SLOT_NOT_OPEN`・`NOT_REST_PLAYER`・`COURT_IN_USE`・`ROUND_OUT_OF_RANGE`・`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`→`Conflict`（`conflict` は `AdminOperationError` へ渡す）、`COMMUNICATION`・`TIMEOUT`→`Communication`、`SERVICE_UNAVAILABLE`→`ServiceUnavailable`、`UNEXPECTED`→`Unexpected`。
- PINの取り扱い規則（UR-022）: PINは `AdminSession`・`AdminPinStore`・ゲートウェイ引数にのみ現れる。ログ・例外メッセージ・`AdminOperationError` に含めない。

## `AdminSession`

- 役割: 入力＝PIN文字列・RPCの検証結果・時刻。出力＝認証状態（購読者へ通知）。責務外: 通信の具体（ゲートウェイ）、保存の具体（`AdminPinStore`）、画面遷移（プレゼンテーション層が状態を見てA-LOGINへ遷移）。
- 状態 `AuthState = 'LoggedOut' \| 'Verifying' \| 'LoggedIn' \| 'Locked'`。`AdminSessionModel`: `state`、`lockedUntil: Date \| null`、`remainingAttempts: number \| null`（直近の失敗時）、`notice: 'PinRejected' \| null`（UC-031のメッセージ表示用。ログイン成功でクリア）。
- PINの形式（クライアント検証。AI判断）: 8〜64文字、制御文字を含まない（推奨は英数字。gui-design.md 2.7の「8文字未満は無効化」と一致）。サーバー側でも同じ範囲で検証する。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `restore` | `()` | `void` | ページ起動時。`pinStore.load()` にPINがあれば `LoggedIn`（仮。次のRPCで検証される）、なければ `LoggedOut`。再読込・同一タブ内の復帰用（UC-035） | なし | なし |
| `login` | `(pin: string, now: Date)` | `Promise<LoginOutcome>` | 形式検証→`Verifying`→`gateway.verifyPin(pin)`。成功→`pinStore.save(pin)`・`LoggedIn`。`PIN_INVALID`→`LoggedOut`＋`remainingAttempts`。`LOCKED`→`Locked`（`lockedUntil = now + retryAfterSeconds`）。通信系→`LoggedOut`。`LoginOutcome = {kind:'Success'} \| {kind:'InvalidFormat'} \| {kind:'Rejected', remainingAttempts} \| {kind:'Locked', until} \| {kind:'CommunicationError'}` | `pinStore` 保存、INFO/WARNINGログ（PIN非出力） | なし（結果で返す） |
| `logout` | `()` | `void` | `pinStore.clear()`・`LoggedOut`（UC-013。サーバーにセッションは無い） | 破棄 | なし |
| `requirePin` | `()` | `string` | `LoggedIn` のあいだメモリ上に保持しているPINを返す（`AuthorizedCommandExecutor` 専用。`pinStore.save` が失敗しても、そのタブ内では操作を続けられる。`restore` はストアのみが頼り） | なし | `AdminOperationError(NotLoggedIn)` |
| `onPinRejected` | `()` | `void` | RPCがPIN無効を返したとき。PINを破棄し `LoggedOut`＋`notice='PinRejected'`（UC-031） | 破棄 | なし |
| `onLocked` | `(until: Date)` | `void` | RPCがロックを返したとき `Locked` へ（PINは破棄） | 破棄 | なし |
| `tick` | `(now: Date)` | `void` | `Locked` で `now >= lockedUntil` なら `LoggedOut`（A-LOGINのカウントダウンが1秒ごとに呼ぶ。UC-012 AF-2） | 状態変更 | なし |
| `remainingLockSeconds` | `(now: Date)` | `number` | ロック残り秒（切り上げ。ロックでなければ0） | なし | なし |
| `subscribe` / `model` | `(listener)` / `()` | `Unsubscribe` / `AdminSessionModel` | 購読／現在値 | なし | なし |

- 状態遷移: `LoggedOut`→(login)→`Verifying`→{成功:`LoggedIn`／失敗:`LoggedOut`／ロック:`Locked`}、`Locked`→(60秒経過 tick)→`LoggedOut`、`LoggedIn`→(logout／`onPinRejected`／`onLocked`)→`LoggedOut`／`Locked`。`Verifying` 中の二重 `login` は無視する。
- テスト観点: 実RPC（試験用Supabase）で、正しいPIN・誤PIN（残り回数）・5回連続失敗のロック・ロック中の正しいPINの拒否・60秒後の復帰を確認する。時刻は引数で渡すので、遷移の判定は時計に依存しない。

## `AuthorizedCommandExecutor`

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `run` | `<T>(operation: (pin: string) => Promise<GatewayResult<T>>)` | `Promise<T>` | `session.requirePin()` でPINを取得して `operation` を実行。`ok` なら値を返す。`ok:false` は上記の分類で `AdminOperationError` を送出し、`PinRejected` は `session.onPinRejected()`、`Locked` は `session.onLocked()` を呼んでから送出。通信系の連続失敗回数を数え（成功でリセット）3回以上で `serviceSuspected=true`。`operation` が例外を投げた場合は `Unexpected` に包む | セッション状態の更新、ERRORログ（コードのみ） | `AdminOperationError` |

## `AdminWorkspace`

- 役割: 入力＝編集対象イベントの指定・`EventChangeNotifier` の通知・操作完了通知。出力＝`WorkspaceModel`（購読者へ通知）。責務外: 書き込み（各サービス）、表示。
- `WorkspaceModel`: `status: 'Idle' \| 'Loading' \| 'Ready' \| 'Error'`、`targetEventId: EventId \| null`、`snapshot: EventSnapshot \| null`、`summaries: EventSummary[]`、`currentEventId: EventId \| null`、`lastFetchedAt: Date \| null`、`connection: ConnectionState`、`error: 'Communication' \| 'NoEvent' \| null`。
- 他端末の変更の扱い（phase7申し送り「A-EDIT編集中の他端末変更受信時の挙動」の決定・AI判断）:
  1. 変更通知（revision変化）を受けたら、`snapshot` を常に最新へ更新する（裏の表示は更新される。UC-034）。
  2. **開いているダイアログ（名前操作・名前変更・休憩者割当・各確認）は閉じず、入力途中の内容も書き換えない**（ダイアログは開いた時点の値を自分で保持する）。A-SETTINGSの未保存入力も保持し、`snapshot.event.revision` が入力開始時から変わっていれば「他の運営者が設定を変更しました。保存すると上書きされます」を表示する（後勝ち）。
  3. 保存時にサーバー側の条件を満たさなければ競合として拒否される（OPENでない枠への割当＝`SLOT_NOT_OPEN`、休憩者でない名前〔欠席者を含む〕の割当＝`NOT_REST_PLAYER`）。画面は「他の運営者の変更により操作できませんでした。最新の内容を表示しています」と表示してダイアログを閉じる。**名前変更は枠が存在する限り成功する（後勝ち）。ただし範囲「このラウンド以降」「すべてのラウンド」では、新しい名前が対象のラウンドで重複・欠席のとき、および名簿が100名で新しい名前を足せないときは `Conflict`（`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`）で拒否する（DB の判定が正。変更WF 202612042124）。OPEN化も起点が存在する限り成功する（起点がすでに OPEN なら変更なしで成功。後勝ち）。OPEN化の Undo は、RPC が成功すれば、他の操作で埋まった枠を戻せなくても成功とし、その旨を、「元に戻しました」と合わせた1件の通知（『元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした』）で知らせる**（競合メッセージによる再取得は使わない。変更WF 202612021415）。
  4. 自分の操作の直後は通知を待たず即時に再取得する（`reload`）。自分の操作の通知による重複再取得は、取得中なら完了後に1回に畳む。
- 編集対象イベント: 初期値は現在イベント。`openEvent(id)` で任意のイベントへ切替（UC-025作成後・A-EVENTSからの選択・UC-027閲覧）。ページの再読込後は現在イベントに戻る（AI判断。編集対象の永続化はYAGNI）。
- 再取得の契機: ChangeSignal（対象イベントまたは `CurrentEventChanged`）、`notifier` が `Connected` でない間（接続前・切断。実装WFで「接続前」を含めた。設計同期の節参照）は `pollIntervalMs`（既定30000ms）ごとのポーリング、自分の操作の完了後、`reload` 呼び出し。取得は直列（`ViewerSyncService` と同じ方式）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `start` / `stop` | `()` | `void` | `notifier.start` を購読／解除し、初回に現在イベントを読み込む | 購読、タイマー | なし |
| `openEvent` | `(id: EventId \| null)` | `Promise<void>` | 編集対象を切替えて読込（nullは現在イベント） | 読み取り | なし（`error` として状態に表す） |
| `reload` | `()` | `Promise<void>` | 対象イベントとイベント一覧を再取得 | 読み取り | なし |
| `subscribe` / `model` | | | 購読／現在値 | なし | なし |

## `MatchTableImportService`

- 役割: 入力＝ファイル（名前＋バイト列）・現在のスナップショット・確定操作。出力＝`ImportPreview`・保存結果。責務外: ファイルの具体的な解析（パーサー）、検証ルール（ドメインの `MatchTableImportValidator`）。
- 型: `ImportFileInput = { fileName: string; bytes: ArrayBuffer }`。`ImportPreview = { fileName; report: MatchTableImportReport; mode: 'New' \| 'Overwrite'; existing: { roundCount: number; updatedAt: Date \| null } \| null; canCommit: boolean }`（名簿は持たせない）。`ImportCommitResult = { roundCount: number; currentRoundReset: boolean; undoAvailable: boolean; rosterCount: number }`（rosterCount は変更WF 202612021415で追加）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `analyze` | `(file: ImportFileInput, snapshot: EventSnapshot)` | `Promise<ImportPreview>` | `parser.parse`。解析失敗なら `report.errors` に解析の指摘のみを持つプレビュー（`canCommit=false`）。成功なら `validator.validate(event.id, rows, event.settings)`（名簿は渡さない。変更WF 202612021415）。`snapshot.matchTable` があれば `mode='Overwrite'`・`existing` に現行のラウンド数と `matchTableUpdatedAt`（UC-016のバナー・DLG-1用）。`report.summary.rosterCount` が「出場者◯名」の表示になり、`ROSTER_TOO_LARGE` があれば `canCommit=false` | なし（保存しない。UC-030: 中止してもサーバーは無変更） | なし（解析不能も `report` で表す） |
| `commit` | `(preview: ImportPreview, confirmedOverwrite: boolean)` | `Promise<ImportCommitResult>` | `canCommit` でなければ拒否。`mode==='Overwrite'` で `confirmedOverwrite` がfalseなら拒否（UR-016の確認をアプリケーション層でも強制）。**commit の直前に `eventRepository.loadById(table.eventId)` で snapshot を再取得**し（失敗は `fromDataAccessError`、snapshot が null なら `Conflict`(NOT_FOUND)）、そこから「上書き前の試合表（`snapshot.matchTable`）」と「上書き前の名簿・欠席者（`snapshot.event.roster`）」を同じ時点の値として保持する。→ `executor.run(gateway.importMatchTable(pin, eventId, table, null))`（名簿は DB が試合表から作る）。成功後、上書き前の試合表があれば `RestoreMatchTableOperation(…, previous, previousRoster)` を `undo.register`（10秒） | RPC（試合表の置換と名簿の再作成・原子的）、INFO/WARNINGログ（出場者数は件数のみ。「名簿外の名前の件数」のログは名簿照合の廃止により削除） | `AdminOperationError`（Validation=サーバー側検証拒否、PinRejected 等）、`Error`（`canCommit=false` や未確認上書き。プログラミング誤りとして区別） |

- 取込上書きのUndo（phase7申し送り3。変更WF 202612021415で名簿・欠席者も対象に拡張）: クライアントが上書き前の試合表と名簿・欠席者を保持し、同じ取込RPC（`p_roster` 指定）で復元する。取込RPCは置換で冪等（infra-interface-design.md）。サーバーに履歴は持たない（UR-032）。**戻す名簿・欠席者は、プレビュー時点ではなく commit 直前に再取得した最新の値**（プレビュー後に他の端末の OPEN 化・取込が入っても古い名簿へ戻さない。「名簿を変える運営操作は取込以外に無い」という前提は、OPEN 化が欠席者の記録を変えるため撤回）。復元時に現在ラウンドが復元後のラウンド数を超える場合はRPCが未開始へ戻す（`currentRoundReset`）。初回取込（`mode='New'`）にはUndoを付けない（戻す先がない）。
- テスト観点: 実際のExcel保存CSV（UTF-8・Shift_JIS）とxlsxを入力に、実パーサー・実検証で `analyze` を検証。`commit` は試験用Supabaseの実RPCで、置換・Undo復元・未確認上書きの拒否を検証。

## `MatchTableEditService`

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `renameSlot` | `(snapshot: EventSnapshot, ref: SlotRef, rawName: string, scope: RenameScope = 'SLOT', onUndoSkipped?: (skippedCount: number) => void)` | `Promise<EditOutcome>` | `PlayerName.parse`（不正は `Validation`）→ `RenamePlan.of(table, roster, ref, name, scope)`（枠なしは `Conflict`）→ 変更なし（`isNoChange`）なら RPC を出さず何もしない → 拒否（`rejection`）があれば RPC を出さず `AdminOperationError('Conflict', {code, conflict})` を送出 → `gateway.renameMember`（枠・名簿・欠席を1トランザクションで）→ 変えた枠が0件なら他端末が先に変更したとして変更なし → 旧名があれば `RestoreRenameOperation`（5秒）を登録 → 名簿外の名前、同一ラウンド内の同名重複は `warnings`（`'NOT_IN_ROSTER'`・`'DUPLICATE_IN_ROUND'`。入れる名前が欠席者なら `'ABSENT_PLAYER'`。下の `EditOutcome`）で返す（保存は成功。UC-022 AF-1・AF-3）。変更WF 202612042124 で範囲・名簿・欠席・取り消しを追加（引数は末尾追加で後方互換） | RPC、INFOログ（範囲・件数・名簿追加の有無。名前・PINは出さない） | `AdminOperationError` |
| `planRename` | `(snapshot: EventSnapshot, ref: SlotRef, rawName: string)` | `RenameDecision` | 保存の前に範囲の選択（DLG-9）が要るかを決める（RPC を出さない）。新しい名前＝旧名なら `unchanged`、旧名の枠が全体で1つ、または起点が OPEN なら `direct`（起点が OPEN は DS-8: 入力を捨てないため）、旧名の枠が2つ以上なら `choose`（`originalName`・`newName`・`fromRoundCount`・`allCount`）。`RenameDecision = {kind:'unchanged'} \| {kind:'direct'} \| {kind:'choose'; ...}` | なし | `AdminOperationError`（名前が不正は `Validation`、枠なしは `Conflict`） |
| `openSlot` | `(snapshot, ref, onUndoSkipped?: (skippedCount: number) => void)` | `Promise<EditOutcome>` | `OpenPropagationPlan.of(table, ref)` が変更なし（起点がすでに OPEN）なら何もしない（冪等）。それ以外は `gateway.openSlotFromRound(pin, eventId, ref)` を呼び、成功時の `OpenFromRoundOutcome`（実際に OPEN になった枠と変更前の欠席記録）で `RestoreOpenSlotsOperation`（5秒。`onUndoSkipped` を渡す）を登録する。`outcome.name` が null（他の端末が先に OPEN にしていた）なら変更なし。戻り値の `openedSlotCount` は実際に OPEN になった枠数 | RPC | `AdminOperationError` |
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
| `createEvent` | `(eventId: EventId, rawName: string)` | `Promise<EventId>` | `EventName.parse`→`gateway.createEvent(pin, eventId, name)`。`eventId` は「新規イベント名入力ダイアログ（DLG-7）を開いたとき」にプレゼンテーション層が採番し、再試行でも同じ値を渡す（冪等）。作成しただけでは参加者の表示は変わらない（UC-025） | RPC | `AdminOperationError` |
| `setCurrentEvent` | `(id: EventId)` | `Promise<void>` | `gateway.setCurrentEvent`（確認はプレゼンテーション層のDLG-3） | RPC | 同上 |
| `saveSettings` | `(snapshot, draft: SettingsDraft)` | `Promise<void>` | `SettingsDraft = {eventName, team1Name, team2Name, startTime, matchMinutes, courtCount}`（すべて文字列）。各値オブジェクトで検証し、全ての問題を `issues` にまとめて `Validation` で返す（欄ごとの表示。UC-033）。`event.changeSettings(settings, table?.highestUsedCourt())` で使用中コート超過を検出→欄 `courtCount` の問題へ変換。通過したら `gateway.updateEventSettings` | RPC | 同上 |
| `previewSchedule` | `(draft: {startTime: string; matchMinutes: string}, roundCount: number)` | `{ times: string[] } \| { issues: ValidationIssue[] }` | A-SETTINGSの時刻プレビュー（`RoundSchedule.timesFor(max(roundCount, 3))`）。純粋で保存しない | なし | なし |
| `listEvents` | `()` | `Promise<EventSummary[]>` | `eventRepository.listSummaries`（A-EVENTS） | 読み取り | `DataAccessError`→`AdminOperationError(Communication)` |
| `loadForReview` | `(id: EventId)` | `Promise<EventSnapshot \| null>` | 過去イベントの読み取り専用表示（UC-027。表示場所の決定: **運営ページ内のA-EVENTSからの読み取り専用表示**。閲覧ページには出さない。理由: UC-027の主アクターは運営者で、閲覧ページに運営向け機能を置かない方針と整合。AI判断。表示は `RoundOverviewBuilder` の結果を運営ページ内の読み取り専用の表示（全ラウンドの組み合わせ）で描画。閲覧ページの V-ALL は変更WF 202612041255 で廃止されたため「V-ALLと同形式」の参照を改めた。表示は変えない） | 読み取り | 同上 |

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
| `RestoreRoundOperation` | `eventId`、切替前の `CurrentRound` | `executor.run(gateway.setCurrentRound(pin, eventId, previous))` |
| `RestoreOpenSlotsOperation`（変更WF 202612021415で `RestoreSlotNameOperation` を置換） | `eventId`、元の `PlayerName`、OPEN になった `SlotRef[]`、変更前の欠席開始ラウンド（なければ null）、`onSkipped?` | `executor.run(gateway.restoreOpenSlots(…))`。まだ OPEN の枠だけ戻す。`RPC` が成功すれば `skippedCount > 0` でも例外にしない（`onSkipped(skippedCount)` を1回呼ぶ。件数は画面の文言に出さず INFO ログに件数のみ）。`undoLast` は成功として操作を破棄する（再試行させない）。RPC 自体の失敗は既存どおり操作を保持して例外を伝える。通知は `onSkipped` で `AdminUiState.undoSkipped` を立て、`undoLast` が「元に戻しました」と合わせた1件の通知を出す（通知欄は1件だけのため）。ラベル「枠のOPEN化」・5000ms |
| `RestoreRenameOperation`（変更WF 202612042124） | `eventId`、`RestoreRenameRequest`（旧名・新しい名前・変更した枠・範囲・変更前の欠席開始ラウンド・名簿へ追加したか・名簿から外した位置）、`onSkipped?` | `executor.run(gateway.restoreRenameMember(…))`。新しい名前の枠だけ旧名へ戻し、名簿への追加・除外・欠席の記録も戻す。RPC が成功すれば、`skippedCount > 0` または `rosterRestored === false` でも例外にせず `onSkipped(skippedCount)` を1回呼ぶ（`RestoreOpenSlotsOperation` と同じ。通知は `AdminUiState.undoSkipped` を立てる）。RPC 自体の失敗は操作を保持して例外を伝える。ラベル「名前の変更」・5000ms |
| `RestoreMatchTableOperation` | `eventId`、上書き前の `MatchTable` と `Roster`（名簿・欠席者） | `executor.run(gateway.importMatchTable(pin, eventId, previous, previousRoster))` |

- テスト観点: 期限内/期限切れ/置換/失敗後の再試行を、`now` を引数で渡して時間に依存せず検証。`undo()` は試験用Supabaseの実RPCで検証。

## ポート

| ポート | メソッド | 契約 |
|---|---|---|
| `AdminCommandGateway` | `verifyPin(pin): Promise<GatewayResult<void>>` | PINを検証（ロック・失敗回数の更新を含む） |
| | `createEvent(pin, eventId: EventId, name: EventName): Promise<GatewayResult<void>>` | イベント作成。`eventId` はクライアントが作成操作ごとに採番して渡す（通信断後の再試行で二重作成にならないよう、RPCは同じIDなら作成済みとして成功を返す。冪等） |
| | `setCurrentEvent(pin, eventId): Promise<GatewayResult<void>>` | 現在イベントの選択 |
| | `updateEventSettings(pin, event: Event): Promise<GatewayResult<void>>` | `event` の名前・チーム名・設定を保存（検証済みの値を渡す） |
| | `setCurrentRound(pin, eventId, round: CurrentRound): Promise<GatewayResult<void>>` | 現在ラウンドの設定（0=未開始） |
| | `importMatchTable(pin, eventId, table: MatchTable, roster: Roster \| null): Promise<GatewayResult<ImportMatchTableOutcome>>` | 試合表の置換と名簿の再作成（同一トランザクション・冪等）。`roster` が null なら試合表から作る（変更WF 202612021415。旧 `replaceMatchTable` を置換）。`ImportMatchTableOutcome { roundCount, currentRoundReset, rosterCount }` |
| | `renameSlot(pin, eventId, ref: SlotRef, name: PlayerName)` / `assignRestPlayer(pin, eventId, ref, name)`: `Promise<GatewayResult<void>>` | 枠の操作（`openSlot` を削除。変更WF 202612021415） |
| | `openSlotFromRound(pin, eventId, ref): Promise<GatewayResult<OpenFromRoundOutcome>>` | 起点の枠の名前を、そのラウンド以降のすべての同名の枠で OPEN にし、欠席者を記録する。起点がすでに OPEN なら変更なしで成功（`slots` は空）。`OpenFromRoundOutcome { name: PlayerName \| null, slots: SlotRef[], previousAbsentFromRound: RoundNumber \| null }` |
| | `restoreOpenSlots(pin, eventId, name, slots, previousAbsentFromRound): Promise<GatewayResult<RestoreOpenSlotsOutcome>>` | OPEN 伝播の取り消し（伝播した枠を元の名前へ戻し、欠席者の記録を元の値へ戻す）。`RestoreOpenSlotsOutcome { restoredCount, skippedCount }` |
| | `renameMember(pin, eventId, ref, name, scope: RenameScope): Promise<GatewayResult<RenameMemberOutcome>>` | 範囲を指定した名前の変更（枠・名簿・欠席の記録を1トランザクションで。変更WF 202612042124）。`RenameMemberOutcome { name: PlayerName \| null（旧名。変更なし・起点が OPEN は null）, newName, scope, slots: SlotRef[], previousAbsentFromRound, rosterAdded, rosterRemovedIndex: number \| null, absenceRecorded }`。拒否は失敗の `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`。既存の `renameSlot` は残す（旧RPC互換） |
| | `restoreRenameMember(pin, eventId, request: RestoreRenameRequest): Promise<GatewayResult<RestoreRenameOutcome>>` | 名前変更の取り消し（枠・名簿・欠席の記録を戻す。別の名前に変わった枠は戻さず件数に数える）。`RestoreRenameOutcome { restoredCount, skippedCount, rosterRestored }` |
| | （共通契約） | 例外を送出せず、通信失敗も `ok:false`（`COMMUNICATION`/`TIMEOUT`/`SERVICE_UNAVAILABLE`）で返す。PINはログに出さない |
| `AdminPinStore` | `load(): string \| null` / `save(pin: string): boolean` / `clear(): void` | タブ内のみの保持（タブを閉じると破棄）。例外を送出しない |
| `MatchTableFileParser` | `parse(input: ImportFileInput): Promise<ParseOutcome>` | `ParseOutcome = { ok: true; rows: RawMatchRow[]; detectedEncoding: 'UTF-8' \| 'Shift_JIS' \| 'xlsx' } \| { ok: false; issues: ImportIssue[] }`。内容の検証は行わず、列の欠落・文字コード・形式の問題のみ報告。例外を送出しない |

## 依存関係とレイヤー規則

- 依存先: ドメイン層、共通の純粋関数（`Logger`）。依存元: プレゼンテーション層（関数群・`main`）。具象の組み立ては `main` のみ。
- 禁止: インフラ層・プレゼンテーション層・DOM・supabase-js・SheetJS・qrcode・viewer-page への `import`。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | 認証／PIN付き実行／編集対象の同期／取込／枠編集／ラウンド切替／イベント管理／Undoを別クラスに分離。いずれも単一アクター（運営者）で、各クラスの変更理由は1つ |
| O | Undo対象・取込形式・Gatewayの操作は実装クラスの追加で拡張。既存クラスの条件分岐追加を要しない |
| L | ポートの契約（例外を出さず結果で返す）を明記。`UndoableOperation` 実装は同じ契約（`undo` 失敗は例外で通知・状態保持） |
| I | ゲートウェイは利用単位のメソッドに分離（フラグで切り替えない）。サービスは必要なポートのみ受け取る |
| D | すべてコンストラクタ注入。上位はポートに依存 |
| テスタビリティ | 判断・検証・分類（`AuthorizedCommandExecutor` の分類・`UndoRegistry`・`AdminSession` の遷移）は外部アクセスから分離。外部アクセスを伴う部分は試験用Supabaseの実RPCで試験（ダミー不使用） |
| ユビキタス言語 | ubiquitous-language.md の `MatchTableImportService.importMatchTable`→本書では `analyze`/`commit` に分割（辞書を更新）。その他のメソッド名（`login`・`logout`・`undoLast`・`setCurrentEvent`）は一致 |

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
