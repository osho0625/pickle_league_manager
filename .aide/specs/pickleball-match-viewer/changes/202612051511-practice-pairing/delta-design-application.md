# 差分設計: アプリケーション層（運営の `application/admin/practice/`・閲覧の `application/viewer/practice/`）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。すべて**新規追加**。既存のアプリケーション層のクラス（`AdminSession`・`AuthorizedCommandExecutor`・`AdminCommandGateway`・`AdminWorkspace`・`ViewerSyncService` ほか）は変更しない。
> 規約: 既存の application 層に従う（コンストラクタで依存を受け取る、`Logger` を受け取る、時刻は関数で注入、画面向けの失敗は値で返す、`subscribe`／`model()` の形）。import は `@/domain/`・`@/shared/`・同じページの `@/application/{admin|viewer}/` だけ（ESLint）。ログに名前・PIN を出さない（件数・種別・コードだけ）。

## 1. 運営: ポート（`application/admin/ports/`）

### `practice-session-store.ts` — `PracticeSessionStore`（端末内の保存の契約。同期的。例外を送出しない）
```
type StoreFailureReason = 'UNAVAILABLE' | 'QUOTA' | 'FAILED';        // 保存領域なし／容量超過／その他
type StoreSaveOutcome = { readonly ok: true } | { readonly ok: false; readonly reason: StoreFailureReason };
type StoreLoadOutcome = { readonly ok: true; readonly session: PracticeSession } | { readonly ok: false; readonly reason: 'NOT_FOUND' | 'CORRUPT' | 'UNAVAILABLE' };
type StoreListOutcome = { readonly ok: true; readonly entries: readonly PracticeSessionSummary[] } | { readonly ok: false; readonly reason: 'UNAVAILABLE' };
interface PracticeSessionStore {
  list(): StoreListOutcome;                                       // 端末内の練習会の一覧（日付の新しい順。更新時刻の新しい順で補う）
  load(id: PracticeSessionId): StoreLoadOutcome;                  // 本体を読んで復元する。壊れていれば CORRUPT
  save(session: PracticeSession, savedAt: Date): StoreSaveOutcome; // 本体と一覧を書き、最後に開いた練習会にする。1つの練習会の本体全体を毎回書く（AC-099）
  markOpened(id: PracticeSessionId): StoreSaveOutcome;           // 最後に開いた練習会だけを更新する
  lastOpenedId(): PracticeSessionId | null;                       // 最後に開いた練習会。なければ null
}
```
- 変更理由: ローカルストレージへの保存を契約にして、アプリケーション層が `localStorage` に触れないようにする（層の依存方向）。失敗を値で返し、画面が「保存できなかった」を示せる（AC-098）。

### `practice-upload-gateway.ts` — `PracticeUploadGateway`（PIN付きのアップロード・削除。既存の `AdminCommandGateway` とは別）
```
type PracticeUploadErrorCode = 'PIN_INVALID' | 'LOCKED' | 'PIN_NOT_SET' | 'VALIDATION' | 'LIMIT_EXCEEDED' | 'COMMUNICATION' | 'TIMEOUT' | 'SERVICE_UNAVAILABLE' | 'UNEXPECTED';
interface PracticeUploadFailure { readonly ok: false; readonly code: PracticeUploadErrorCode; readonly remainingAttempts?: number; readonly retryAfterSeconds?: number }
type PracticeUploadResult<T> = { readonly ok: true; readonly value: T } | PracticeUploadFailure;
interface PracticeUploadGateway {
  upload(pin: string, session: PracticeSession): Promise<PracticeUploadResult<{ readonly created: boolean }>>;   // 同じ練習会IDは上書き（冪等）
  remove(pin: string, id: PracticeSessionId): Promise<PracticeUploadResult<{ readonly deleted: boolean }>>;      // すでに無くても成功（deleted=false）
}
```
- 変更理由: `AdminCommandGateway` の失敗コード（`GatewayErrorCode`）に `LIMIT_EXCEEDED` を足すと、それを網羅する既存の分岐（`AdminRpcResultMapper`・`messageOfOperationError`）が壊れる。練習用に別のポートを作り、既存の12操作を変更しない（approach.md 8）。例外を送出しない。PIN を保持・ログ出力しない。

### `roster-csv-reader.ts` — `RosterCsvReader`
```
type RosterCsvReadOutcome = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly reason: 'TOO_LARGE' | 'UNREADABLE' };
interface RosterCsvReader { read(bytes: ArrayBuffer): RosterCsvReadOutcome }   // バイト列を文字列にする（UTF-8 → Shift_JIS）。例外を送出しない
```
- 変更理由: プレゼンテーション層はインフラ層（`ImportTextDecoder`）を直接 import できない（ESLint）。ポートを介して既存の文字コード判定を再利用する（approach.md 11）。

## 2. 運営: `application/admin/practice/`

### 共通の型（`practice-workspace-model.ts`）
```
type PracticeSaveStatus = 'Saved' | 'Unsaved' | 'Failed';          // 保存済み／まだ保存していない／保存できなかった
interface PracticeWorkspaceModel {
  readonly session: PracticeSession | null;                       // 開いている練習会（起動前は null）
  readonly localSessions: readonly PracticeSessionSummary[];      // 端末内の練習会の一覧
  readonly saveStatus: PracticeSaveStatus;
  readonly saveFailure: StoreFailureReason | null;                // saveStatus が Failed のとき
  readonly storageAvailable: boolean;                             // 端末内の保存領域が使えるか（使えないときは常に警告を出す）
  readonly restoreIssue: 'CORRUPT' | null;                        // 最後に開いた練習会が壊れていて開けなかった
}
type PracticeOpResult = { readonly ok: true } | { readonly ok: false; readonly error: PracticeError };
```

### `PracticeWorkspace`（`practice-workspace.ts`。練習会の作業場）
- `constructor(store: PracticeSessionStore, deps: { readonly newSessionId: () => string; readonly today: () => string; readonly now: () => Date }, logger: Logger)`
- `model(): PracticeWorkspaceModel`、`subscribe(listener: (model: PracticeWorkspaceModel) => void): () => void`（購読の解除関数を返す）。
- `start(): void`: 端末内の一覧を読み、最後に開いた練習会を復元する（AC-047）。復元できない（なし・壊れている・保存領域なし）ときは新しい練習会を作って開く。壊れていたときは `restoreIssue='CORRUPT'`。保存領域が使えないときは `storageAvailable=false`。
- `startNew(options: { readonly carryRoster: boolean }): PracticeOpResult`: 新しい練習会（ID は `newSessionId()`、日付は `today()`、名前は既定）を作って開く。それまで開いていた練習会は変えず端末に残る（AC-111）。`carryRoster` が真なら、直前に開いていた練習会の `active` の名簿（名前・性別）を引き継ぐ（`PracticeSession.carryRosterTo`）。
- `open(id: PracticeSessionId): PracticeOpResult`: 端末内の練習会を読み込んで開く（AC-110）。読めなければ失敗（`MEMBER_NOT_FOUND` ではなく、画面向けの `PracticeError` を使わず `ok:false` に `restoreIssue` を設定して通知する。`PracticeErrorCode` に `SESSION_NOT_FOUND` を追加する）。
- `importRemote(session: PracticeSession): PracticeOpResult`: アップロード済みの練習会を開く。同じ ID が端末にあれば**上書き**する（呼び出し側が確認済みであること。AC-102）。
- `hasLocal(id: PracticeSessionId): boolean`: 端末内の一覧に同じ ID があるか（上書き確認の判定。AC-102）。
- `update(change: (session: PracticeSession) => PracticeResult<PracticeSession>): PracticeOpResult`: 開いている練習会を更新し、**1操作ごとに端末へ保存する**（`store.save(session, now())`）。`change` が失敗を返したら何も変えずに失敗を返す。保存に失敗したら、メモリ上の更新は残し（画面の操作は続けられる）、`saveStatus='Failed'`・`saveFailure` を設定して購読者へ通知する（AC-098）。保存に成功したら `Saved`。練習会がなければ `SESSION_NOT_FOUND`。
- 不変条件: 開いている練習会は常に `model().session`。更新は必ず `update` を通る（保存し忘れを防ぐ）。1操作の中で `save` は1回。
- 変更理由: 新規。ローカル保存（REQ-C-011）・複数管理（REQ-C-017）の単一の窓口。

### `PracticeRoundService`（`practice-round-service.ts`）
- `constructor(workspace: PracticeWorkspace, planner: PairingPlanner)`
- `createNextRound(): PracticeOpResult`: 開いている練習会から `PairingContextBuilder.forNextRound` で入力を作り、`planner.plan` の結果を `appendRound` で加えて保存する（`workspace.update` 経由）。参加者が4人未満なら `NOT_ENOUGH_PARTICIPANTS`（AC-078。ラウンドは作らない）。最初のラウンド（「試合を始める」）と2つ目以降（「次のラウンド」）で同じ操作（AC-012・015）。
- `redoLatest(): PracticeOpResult`: `forRedo` で入力を作り、`planner.redo` の結果で `replaceLatestRound` する（AC-036・092）。ラウンドがなければ `NO_ROUND`。
- 変更理由: ペア決め（ドメインサービス）と集約の更新・保存をつなぐ。`PracticeSession` が `PairingPlanner` を import しない構成を保つ（approach.md 12）。

### `PracticeRosterImportService`（`practice-roster-import-service.ts`）
- `constructor(workspace: PracticeWorkspace, reader: RosterCsvReader, parser: RosterCsvParser)`
- `importCsv(bytes: ArrayBuffer): PracticeImportOutcome`。`PracticeImportOutcome = { ok: true; added: number; skipped: number } | { ok: false; reason: 'TOO_LARGE' | 'UNREADABLE' | 'NO_SESSION' }`。
  - `reader.read(bytes)` → 失敗はそのまま返す。成功なら `parser.parse(text)` → `entries` を `session.addMembers`（同名・長さ・上限で追加できない人を数える）で名簿に加え、`skipped = parser の skippedLines 件数 + addMembers が飛ばした件数`（AC-073）。名簿への追加を1回の `workspace.update` で保存する（`update` に渡す関数の中で `addMembers` の件数を取り出して返す）。取込全体がエラーで止まることはない。追加件数が0でも成功（`added=0`）。
- 手動の追加は `workspace.update(s => s.addMember(...))`（画面ハンドラから直接）。

### `PracticeRemoteService`（`practice-remote-service.ts`。アップロード・読み込み・削除）
- `constructor(repository: PracticeSessionRepository, gateway: PracticeUploadGateway, workspace: PracticeWorkspace, logger: Logger)`
- 型: `PracticeRemoteFailure = { readonly kind: 'PinRejected'; readonly remainingAttempts: number \| null } \| { readonly kind: 'Locked'; readonly retryAfterSeconds: number } \| { readonly kind: 'PinNotSet' } \| { readonly kind: 'Rejected' } \| { readonly kind: 'LimitExceeded' } \| { readonly kind: 'Communication' } \| { readonly kind: 'Unexpected' }`。
- `listRemote(): Promise<{ ok: true; sessions: readonly PracticeSessionSummary[] } \| { ok: false; failure: PracticeRemoteFailure }>`: アップロード済みの一覧（PINなし。AC-053）。
- `loadRemote(id: PracticeSessionId, confirmedOverwrite: boolean): Promise<LoadRemoteOutcome>`: `hasLocal(id)` かつ `confirmedOverwrite=false` なら `{ ok: false; needsConfirm: true }`（AC-102。何も読まない）。そうでなければ `repository.loadSession(id)` で読み、`workspace.importRemote` で開く（AC-054・101）。サーバーに無ければ `{ ok:false; notFound:true }`。通信失敗は `failure`。
- `upload(pin: string): Promise<UploadOutcome>`: 開いている練習会を `gateway.upload(pin, session)` で送る（AC-049〜051）。成功なら `{ ok: true; created }`。失敗は `PracticeRemoteFailure`（`PIN_INVALID`→`PinRejected`、`LOCKED`→`Locked`、`PIN_NOT_SET`→`PinNotSet`、`VALIDATION`→`Rejected`、`LIMIT_EXCEEDED`→`LimitExceeded`、通信系→`Communication`、その他→`Unexpected`）。**失敗しても端末の内容は変えない**（AC-052）。**PIN はこのメソッドの引数としてだけ使い、フィールドに保持せず、ログに出さない**。
- `remove(pin: string, id: PracticeSessionId): Promise<RemoveOutcome>`: `gateway.remove(pin, id)`（AC-055）。端末内の写しは残す（approach.md 5）。
- 変更理由: PIN を毎回受け取って捨てる（approach.md 8）。`AdminSession`・`AuthorizedCommandExecutor`（PIN 拒否でセッションのPINを破棄してログイン画面へ戻す）を使わない。失敗ロックは DB 側（`private.check_pin`）で共有される（AC-100）。
- テスト観点: PIN をログ・フィールドに残さない（ロガーの記録に PIN の文字列が含まれない）、失敗コードの対応、失敗でも端末の内容が不変、上書き確認、`LOCKED` の秒数の受け渡し。

## 3. 閲覧: `application/viewer/practice/`

### `PracticeViewerService`（`practice-viewer-service.ts`。「練習」タブの表示データの取得と保持）
- 型（`practice-viewer-model.ts`）:
  ```
  type PracticeViewerStatus = 'Idle' | 'Loading' | 'Loaded' | 'Failed';
  type PracticeDetailModel =
    | { readonly kind: 'None' }
    | { readonly kind: 'Loading'; readonly id: string }
    | { readonly kind: 'Loaded'; readonly session: PracticeSession; readonly standings: readonly PlayerStanding[] }
    | { readonly kind: 'Failed'; readonly id: string; readonly reason: 'NotFound' | 'Communication' | 'Unexpected' };
  interface PracticeViewerModel {
    readonly status: PracticeViewerStatus;
    readonly sessions: readonly PracticeSessionSummary[];      // 練習日の一覧（日付の新しい順。同じ日は更新の新しい順）
    readonly standings: readonly PlayerStanding[];             // 通算成績（全練習会を合算）
    readonly loadedAt: Date | null;                            // 最後に読み込めた時刻
    readonly failure: 'Communication' | 'Unexpected' | null;
    readonly detail: PracticeDetailModel;
  }
  ```
- `constructor(repository: PracticeSessionRepository, logger: Logger, now: () => Date)`
- `model(): PracticeViewerModel`、`subscribe(listener): () => void`。
- `load(): Promise<void>`: 練習日の一覧と通算の元データを並行して取得し（`repository.listSessions()`・`loadScoredRecords()`）、`PracticeStandings.of(records).rows` を通算成績にする（AC-062〜067・104）。読み込み中は `Loading`、成功は `Loaded`（0件でも `Loaded`。AC-061）、失敗は `Failed`（取得済みの一覧は残さず、再度の `load` で回復）。**呼ばれるのは、練習タブを開いたときと手動の更新のときだけ**（定期更新・Realtime・画面復帰の再取得の対象にしない。AC-103）。連続して呼ばれたときは、後の呼び出しの結果だけを採用する（世代番号。古い応答で上書きしない）。
- `openSession(id: string): Promise<void>`: 練習日を選んだとき、`repository.loadSession(PracticeSessionId.of(id))` で本体を読み、`detail` を `Loaded`（その練習会の `PracticeStandings` つき）にする（AC-059）。無ければ `NotFound`、失敗は `Communication`／`Unexpected`。ID の形式が不正なら `Unexpected`（画面の属性が書き換えられても状態を壊さない）。
- `closeSession(): void`: `detail` を `None` にする（一覧へ戻る）。
- 変更理由: 交流戦の同期（`ViewerSyncService`）と独立した状態にして、イベント未選択・取得失敗でも練習タブを開けるようにする（approach.md 9）。
