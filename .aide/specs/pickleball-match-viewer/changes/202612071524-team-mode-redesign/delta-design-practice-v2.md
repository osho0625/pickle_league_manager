# 差分設計: 練習 v2（行単位データ・同期・オフライン再送・ペア決めの入力差し替え）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割。対象 REQ: REQ-C-007〜010・012・013（ドメイン・アプリケーション・インフラの部分）。段階 S6・S7（運営）・S8（公開の読み取り）。
> 画面（描画・操作）は [delta-design-presentation-admin.md](./delta-design-presentation-admin.md)・[delta-design-presentation-viewer.md](./delta-design-presentation-viewer.md)。ドラムロールは [delta-design-drum-roll.md](./delta-design-drum-roll.md)。DB は [delta-design-db-migration.md](./delta-design-db-migration.md) 5・6章。

## 1. ドメイン（`src/domain/practice/`）

### 1.1 廃止（練習会の概念）

| 廃止するファイル | 置換先 |
|---|---|
| `practice-session.ts`（`PracticeSession`）・`practice-session-id.ts`・`practice-session-name.ts`・`practice-session-summary.ts`・`practice-session-json.ts`・`practice-session-json-reader.ts` | `practice-record.ts`（`PracticeRecord`） |
| `practice-date.ts`（`PracticeDate`） | `play-date.ts`（`PlayDate`） |
| `src/domain/ports/practice-session-repository.ts` | `practice-view-reader.ts`（`PracticeViewReader`）。運営用は `application/admin/ports/practice-state-reader.ts` |

### 1.2 新規

| ファイル | 型・シグネチャ（設計レベル） | AC |
|---|---|---|
| `play-date.ts` | `PlayDate`（`YYYY-MM-DD` の JST の日付）。`static fromInstant(now: Date): PlayDate`（`Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Tokyo'})` で日付部分を取り出す。端末のタイムゾーンに依存しない）、`static parse(text)`、`value`、`compare(other)`、`equals` | AC-046・131・141 |
| `practice-round-number.ts` | `PracticeRoundNumber`（1以上の整数）。`static first()`・`next(existing: readonly PracticeRoundNumber[]): PracticeRoundNumber`（今日のラウンドの最大＋1。0件なら 1）。交流戦の `RoundNumber`（1〜30）とは別（I-PS5） | AC-141 |
| `participation.ts` | `Participation`（`Participating`／`NotParticipating`）。既定は `NotParticipating` | AC-048・120 |
| `match-result.ts` | `MatchResult`: `None`／`Scored(a, b)`（各 0〜30 の整数。範囲外は `PracticeError(RESULT_OUT_OF_RANGE)`）。`static none()`・`static scored(a, b)`・`static fromDrum(first: number \| null, second: number \| null): MatchResult`（どちらも `null` → `None`。片方でも動かしたら、動かさない側を 0 として `Scored`。AC-069）・`isScored()`・`winner(): 'A' \| 'B' \| 'DRAW' \| null`（同点は `DRAW`。0対0 も `DRAW`。AC-071・072）・`clear()` | AC-066〜072・103・105 |
| （`practice-retention.ts` は作らない） | 1万試合の保持（古い順の削除。AC-129・138）は**サーバー（W24）だけ**が行う。クライアントは削除せず、保存後に読み直した結果（`practice_get_state`）に従う。クライアントの `PracticeRetention.trim` は持たない（二重実装による食い違いを避ける） | AC-129・138 |
| `practice-record.ts` | `PracticeRecord`（チームごとに1つの連続した集約。チームIDは持たない）。下記 1.3 | AC-044〜047・049〜054 |

### 1.3 `PracticeRecord`（before: `PracticeSession` → after）

- 構成: `roster: PracticeRoster`・`matchups: MatchupRules`・`rounds: readonly PracticeRound[]`（今日のラウンドのみクライアントが保持。過去日は持たない。I-6）。
- 振る舞い（`PracticeResult<T>` を返す純粋メソッド。副作用なし。時刻・乱数は引数）:

| メソッド | 規則 | AC |
|---|---|---|
| `addMember(name, gender, id)`・`modifyMember(id, name, gender)`・`removeMember(id)` | 名簿100名以下・名前は完全一致で一意（既存の `practice-member-name.ts` の規則を維持）。追加は `NotParticipating`。削除は行ごと（`active`・`MAX_TOTAL` を廃止）。**改名（`modifyMember` で名前が変わるとき）は、今日の試合の4名の名前と休みの名前も新名に置き換える**（サーバーが同じトランザクションで行う更新と同じ結果にする。同じ人として扱うので、途中参加〔`newcomers`〕にはならない）。**名簿から削除した人だけ**、過去・今日の試合に名前を残す（スナップショット。名簿にいない名前は ID なしで表示する） | AC-064・120 |
| `importMembers(entries)` | 新しい人だけ追加（不参加）。すでにいる人（完全一致）は変えず `skipped` に数える。100名超は追加せず `skipped` | AC-065・135 |
| `setParticipation(id, participating)` | 冪等。作成済みのラウンド・結果は変えない。設定（`MemberSetting`）は変えない | AC-048・050・122 |
| `setAllParticipation(participating)` | 状態が変わる人だけを変える。アプリ層は**1件の `PracticeChange(setAllParticipation)`** にして、バッチ RPC `practice_set_all_participation(p_token, p_participating)` で1回だけ送る（m-1。人ごとの送信はしない。サーバー側は delta-infra-interface.md／db-migration） | AC-144 |
| `setMemberSetting(id, setting)`・`setMatchups(rules)` | 既存の検査（固定ペアの自己指定・矛盾）を維持。不参加の人の設定も受け付ける | AC-057・122 |
| `appendRound(plan: RoundPlan, today: PlayDate, courtCount)` | 日付 `today` の次の `PracticeRoundNumber` で追加。参加者が4人未満は呼び出し前に `NOT_ENOUGH_PARTICIPANTS`（文言「参加者が4人未満のため、ラウンドを作れません」を維持。AC-053）。試合の ID は呼び出し側（`PracticeRoundService`）が `PracticeWorkspaceDeps.newId()` で作って `RoundPlan` の変換時に渡す（`PracticeRecord` は乱数・時刻を持たない）。保持上限の削除はクライアントでは行わない（サーバーのみ） | AC-049・138・141 |
| `replaceLatestRound(plan)`・`swapInLatestRound(...)` | 現行 `PracticeSession` の同名メソッドを維持（作り直し・2人の入れ替え）。結果は `None` に戻る | AC-118 |
| `recordResult(matchId, a, b)`・`clearResult(matchId)`・`clearAllMatches()` | 結果の入力・消去・全消去（名簿・設定は残す）。**ドラムロールは値を実際に変えたときだけ `recordResult` を呼ぶ**（触れただけ・値が同じなら呼ばない。drum-roll 設計） | AC-105・130 |
| `todayRound(today): PracticeRound \| null`・`standings(): readonly PlayerStanding[]` | `standings()` は手元（今日）の結果ありの試合だけを数える（引き分け `draws` を含む）。全期間はサーバー集計（`PracticeProgress`） | AC-070・077 |

- 日付またぎ: `PracticeRecord` は今日（JST）のラウンドだけを持つ。**日付が変わったら**運営画面は新しい日の分だけを表示し、**前日の結果は修正できない（表示もしない）**。ペア決めの履歴（`windowGames`・`pairCounts` など）は**深夜0時を越えると新しい日でリセット**される（`playDate == today` のラウンドだけから作るため）。
- 同じラウンドを2台が同時に保存した場合は**後勝ち**（`practice_save_round` が置き換える。**入力済みの結果も置き換わる**。AC-128）。
- 不変条件: (1) 名簿100名以下・名前の一意。(2) ラウンド番号は日付ごとに 1 から連番。(3) 1ラウンドの試合は25以下。(4) 結果は `None` か 0〜30 の2値。(5) 参加状態の変更は作成済みのラウンドを変えない。
- 現行の `MemberId`（1以上の整数）は **uuid 文字列**に変える（I-PS7）。`ScoreValue` の上限は 99→30、`clamp` と半入力（`MatchScore` の片側 null）は廃止して `MatchResult` に統合する。`ScoredMatchRecord` は「結果ありの試合の記録」として維持（集計の入力）。

### 1.4 ペア決めの入力の差し替え（アルゴリズムは変更なし。AC-118）

| 対象 | before | after |
|---|---|---|
| `pairing-context.ts` の `PairingContextBuilder.forNextRound(session: PracticeSession)`・`forRedo(session)` | 入力は `PracticeSession`（練習会の全ラウンド・`active` かつ参加選択の人） | 入力は `(record: PracticeRecord, today: PlayDate)`。`participants` は **`Participating` の人だけ**。履歴（`windowGames`・`totalGames`・`newcomers`・`pairCounts`・`opponentCounts`・`previous`）は `record.rounds` のうち **`playDate == today` のラウンド**から作る（O-6）。`PairingContext` の鍵（`windowGames`・`totalGames`・`pairKey` の引数）は `MemberId.value`（uuid 文字列）のままとし、添字への写像は作らない（DS-25。`PairingEvaluator`・`PairingPlanner` は内部で 0 始まりの添字に直すため、アルゴリズムの結果は変わらない）。`RoundPlan` の添字を `MemberId`／名前に戻すのは `PracticeRecord` |
| 固定ペアの相手が不参加 | 「参加者に含まれない固定ペアの相手は null」の扱い（DS-5） | 同じ扱い（`fixedPartner = null`）。設定自体は `MemberSetting` に残る（AC-122・137） |
| `PairingPlanner`・`PairingEvaluator`・`PairingSearch`・`PairingCost`・`PairingRandom`・`pairing-limits`・`pairing-combinations`・`round-plan`・`matchup-rules`・`pair-kind`・`gender` | — | **変更なし** |
| `practice-error.ts` | 18種 | `SESSION_NOT_FOUND`・`ALREADY_PARTICIPANT`・`NOT_PARTICIPANT` を削除、`RESULT_OUT_OF_RANGE` を追加 |

## 2. アプリケーション層（`src/application/admin/practice/`）

### 2.1 `PracticeWorkspace`（`practice-workspace.ts`・`practice-workspace-model.ts`）

| 項目 | before | after |
|---|---|---|
| コンストラクタ | `(store: PracticeSessionStore, deps: {newSessionId, today, now}, logger)` | `(reader: PracticeStateReader, sync: PracticeSyncService, deps: PracticeWorkspaceDeps, logger)`。`PracticeWorkspaceDeps = { today(): PlayDate; now(): Date; newId(): string }`（`newId` は `crypto.randomUUID()`。試合 ID の採番はこれだけを使う。m-2） |
| メソッド | `start()`・`startNew`・`open`・`importRemote`・`hasLocal`・`update(change)` | `start(): Promise<void>`（`practice_get_state` を読み込み `PracticeRecord` を復元。AC-042）・`apply(op: PracticeOperation): PracticeOpResult`（`PracticeOperation` は application 層の操作の型。ドメインの `PracticeRecord` の操作を実行して次状態を得て、`practice-change-factory.ts`（`src/application/admin/practice/`。操作と前後の状態から `PracticeChange[]` を作る**唯一の場所**）で `PracticeChange` に変換し、メモリを更新・購読者へ通知・`sync.enqueue(changes)`。**ドメイン（`PracticeRecord` など）は `PracticeChange` を知らない**）・`reload()`・`subscribe`・`model()` |
| モデル | `session`・`localSessions`・`saveStatus`・`saveFailure`・`storageAvailable`・`restoreIssue` | `record`・`syncState: SyncState`・`loadStatus: 'Idle' \| 'Loading' \| 'Ready' \| 'Failed'`・`progress: PracticeProgress` |
| 廃止 | `PracticeSessionStore`（ポート）・`PracticeWorkspaceDeps.newSessionId`（`newId` に置き換え） | — |
| 運営の成績の再取得（M-6） | — | `refreshProgress()`: `reader.read(token)` で全期間の `standings` を取り直す。**成績タブを開いたとき**・**キューが空になったとき（`SyncState` が `Saved` に変わった時）**・**成績タブの表示中は30秒ごと**に呼ぶ（タブを離れたら止める）。取得に失敗しても手元の表示は変えず、次の周期で再試行 |

> 補足（実装との差。2026-12-07。DS-67〜DS-72）:
> - `apply` の引数は `PracticeOperation` ではなく `compute: (record) => PracticeResult<{ record, operation: PracticeOperation | null }>`。`PracticeOperation` は対象だけを指す型でドメイン操作の結果を持てないため、ドメイン操作の実行は呼び出し側（ラウンドサービス・ハンドラ）が `compute` 内で行い、`operation` を返す。`operation` が `null` のときは記録の更新のみでキューへ積まない（取り込みで追加0件）。
> - コンストラクタに `AuthorizedCommandExecutor` を追加し `(reader, executor, sync, deps, logger)` とする。`reader.read` が `GatewayResult` を返し、トークン失効を `executor.run` で扱うため。
> - `PracticeWorkspaceDeps.today` は `PlayDate` を返す。`today()`・`newId()` を workspace が公開し、ラウンドサービスが試合 ID の採番に使う。
> - 新旧共存のため実装は `PracticeRecordWorkspace`・`PracticeRecordRoundService`・`PracticeRecordRosterImportService`・`PracticeRecordServices` の新規ファイル。画面差し替え時に旧名へ戻す。`PracticeRecordImportOutcome` に `NO_SESSION` はない。`progress` は `workspace.model().progress` を使う。

### 2.2 同期とキュー

| 型 | 内容 |
|---|---|
| `application/admin/ports/practice-change.ts` `PracticeChange`（`SyncState` は同じ `ports/` の `sync-state.ts`。M-2） | `{ id: string; rpc: 'upsertMember' \| 'importMembers' \| 'deleteMember' \| 'setParticipation' \| 'setMatchups' \| 'setMemberSettings' \| 'setAllParticipation' \| 'saveRound' \| 'setResult' \| 'clearResult'; args: Record<string, unknown>; targetKey: string; queuedAt: string }`。`targetKey` は畳み込みの単位（古い変更を取り除き末尾に追加する。例 `member:<id>`・`participation:<id>`・`participation:all`・`result:<matchId>`・`round:<date>:<no>`・`matchups`） |
| `application/admin/ports/practice-command-gateway.ts` `PracticeCommandGateway` | W19〜W29（W29 がバッチ RPC `practice_set_all_participation`）に対応するメソッド（`upsertMember(token, member)` … `clearAll(token)`・`setAllParticipation(token, participating)`）。**ポート本体と、ポートが使う型（`AdminToken`・`AdminLogin`・`PracticeChange`・`SyncState`）は `src/application/admin/ports/` に置く**（既存の ESLint 許可リストに合わせる。M-2。配置は delta-program-structure.md）。戻りは `GatewayResult<T>`（`TOKEN_INVALID`・`VALIDATION`・`ROSTER_FULL`・`DUPLICATE`・`NOT_FOUND`・`RESULT_OUT_OF_RANGE`・`COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`） |
| `application/admin/ports/practice-queue-store.ts` | `load(teamId): readonly PracticeChange[]`・`save(teamId, queue): boolean`・`clear(teamId)`。例外を送出しない |
| `application/admin/ports/practice-state-reader.ts` | `read(token): Promise<PracticeState>`（R5） |
| `application/admin/ports/connectivity-monitor.ts` | `start(onOnline: () => void): void`・`stop()`（ブラウザの `online` イベント） |
| `practice-sync-service.ts` `PracticeSyncService` | `constructor(gateway, queue, executor: AuthorizedCommandExecutor, connectivity, clock, logger)`。`enqueue(changes)`: **畳み込み規則: `upsertMember`（`targetKey` = `member:<id>`）は、同じ `targetKey` の未送信があれば元の位置のまま引数だけ置き換える（作成が後続の `participation`・`settings` より先にサーバーへ届くように位置を保つ）。それ以外の `targetKey` は、同じ `targetKey` の古い未送信を取り除き、新しい変更を末尾に追加する。ただし送信中（`Sending` で送信を始めた先頭の1件）の項目は、置き換えも取り除きもせず、新しい項目を末尾に追加する**（送信結果とキューの整合を保つため。O-3。`participation:all` を積むときはそれ以前の `participation:<id>` を取り除く。`deleteMember` と `upsertMember` の順序は保つ。**`saveRound` が同じラウンドを置き換えるときは、そのラウンドの試合に対する未送信の `setResult`・`clearResult` を同時に除く**。置き換え後は試合 ID が変わり、残すと永久に `NOT_FOUND` でキューが詰まるため。M-5）、キューを `PracticeQueueStore` に保存してから送信を開始。送信は先頭から1件ずつ。成功で除去、通信失敗・タイムアウト・サービス停止は 5→10→20→40→60秒で再送（`online` で即時。I-8）、`TOKEN_INVALID` はキューを**保持**して `AwaitingLogin`（再ログイン後に `resume()`。AC-041）、**結果系（`setResult`・`clearResult`）の `NOT_FOUND` は冪等に成功扱いで捨てる**（対象の試合が既に無い。サーバー側の規定は delta-infra-interface.md）。**`VALIDATION`・`RESULT_OUT_OF_RANGE`・`DUPLICATE` など恒久的な拒否は、その変更を先頭から外して `Rejected(reason)` として通知し、後続を続けて送る**（キューを止めない）。外した変更は `rejected` の一覧に保持し、画面に「**破棄**」（一覧から消す）と「**サーバーの状態を読み込み直す**」（`PracticeWorkspace.reload()`。未送信のキューが残っていれば先に送ってから読む）の2操作を置く。`syncState(): SyncState`（`Saved`／`Sending`／`Pending(n)`／`Rejected(reasons)`／`AwaitingLogin`）と `subscribe`、`discardRejected()`。状態遷移: `Sending` →（成功）次の1件／`Saved` →（NOT_FOUND〔結果系〕）捨てて次へ →（恒久拒否）`Rejected` に積み、後続があれば `Sending` を続ける →（一時的失敗）`Pending(n)` で再送待ち →（`TOKEN_INVALID`）`AwaitingLogin`。キューが空になり `Rejected` が無ければ `Saved`、空で `Rejected` があれば `Rejected` のまま（破棄か再読み込みで解消）。`clearAll()` はキューを経由せず直接送る（O-5）。`restore(teamId)` は起動時にキューを読み、未送信があれば送信を再開（AC-040）。再ログイン時は `awaitingLogin` も解除して再開する（2.2.1）。テスト観点（sync）: `participation:<id>` と `participation:all` を交互に積む並び（古い変更が取り除かれ、最終状態が積んだ順どおりになる）・`upsertMember` 以外の同じ `targetKey` の変更が末尾に移る・送信中の項目と同じ `targetKey` の変更を積んでも送信中の項目は残り、新しい項目が末尾に追加される・未送信の「追加→参加→改名」の並び（`upsertMember` が元の位置に残り、順序が 追加（改名後の引数）→参加 になる）・「追加→設定→改名」の並び（同様に 追加→設定）・ラウンド置き換えで結果系が同時に除かれる・結果系 NOT_FOUND が捨てられキューが進む・VALIDATION が先頭から外れて後続が進む・破棄と再読み込みで `Rejected` が解消する |

### 2.2.1 復元・端末の写し・チーム切替（Step11 動作確認 NG の差し戻し。T-146。DS-118〜126）

- **復元時の重ね合わせ（TP-022/023）**: `PracticeRecordWorkspace.start()` は、サーバー状態（`PracticeStateReader.read`）に未送信キュー（`PracticeSyncService.pendingChanges()`）を先頭から順に重ねて `record` を作る。重ね方は新規の `practice-change-replayer.ts`（`replayChanges`）。重ねられない変更・変化のない変更は飛ばし、件数に数える。通信不可のときは、サーバー状態の代わりに**端末の写し**を使い、同じようにキューを重ねる。写しが無い・通信不可の初回は従来どおり `Failed`。
- **端末の写し（`PracticeStateCache`。ポート `ports/practice-state-cache.ts`・実装 `infrastructure/admin/local-storage-practice-state-cache.ts`）**: `practice_get_state` の戻りを成功のたびに localStorage `pickle.admin.practiceState.v1.<チームID>` へ保存する。リーダーは COMMUNICATION／TIMEOUT／SERVICE_UNAVAILABLE のときだけ写しを返し（`PracticeState.fromCache: true`）、TOKEN_INVALID などでは使わない。写しを採用するのは **`start()` の初回表示だけ**。`refreshProgress` は `fromCache` の結果を採用せず何も変えない（Saved 直後・定期の取得とも。巻き戻り防止。DS-121）。
- **Saved 後の再取得と版番号（DS-120）**: `SyncState` が `Saved` になった時と `refreshProgress(true)` の読み終えた時点で、record をサーバーの状態に合わせる。workspace は `start` 世代と版（`apply`・`start`・`refreshProgress` ごとに進める）を持ち、読み取り開始時から版が進んでいたら結果を採用しない（読み取り中の入力を古い結果で消さない）。await 後に `start` 世代が変わっていたら結果を捨てる。
- **start() の初期化（DS-126）**: `start()` は読み込みの前に record と成績を空に戻す（チーム切替で前チームの record を残さない）。読み込み失敗時は名簿が空（キューがあれば空の record に重ねて表示。`loadStatus` は `Failed` のまま）。再読み込みの読み取り失敗でも空になる点は許容する。
- **`restore()`（DS-122）**: `PracticeSyncService.restore(teamId)` は `awaitingLogin`・`retryCount` を戻し、待機中の再ログイン送信を再開する（AC-041）。
- **チーム切替の隔離（世代。DS-123）**: `restore` でチームが変わるとき、`PracticeSyncService` は世代を進め、`rejectedList`・`inFlightId` を空にし、再送タイマーを止める。`pump` は世代を持ち、await 後に世代が変わっていたら状態を触らず終了する（成功・拒否で終えた変更だけ元チームのキーの保存済みキューから外す。login・retry は元チームのキューに残す）。古い pump の終了後に新チームのキューの送信を始める。`SupabasePracticeStateReader` は teamId を呼び出し前に取得し、完了時点でチームが変わっていたら（成功・通信失敗とも）写しを返さず `UNEXPECTED` の失敗を返す。保存直前にも現在のチームを確認する。`ModeService.restoreFromServer` は restore ごとに進む世代番号を取得前後で比べ、変わっていたら名前もモードも代入しない。
- **ログアウト・チーム切替と写し・キュー（DS-124・125）**: 運営のログアウト（`LoggedOut` かつ notice なし）と別チームのログインで、前チームの写しを消す（`session-lifecycle.ts` の `deviceCopyToClear`／`applyDeviceCopyPolicy`。`lastTeamId` はメモリで保持）。トークン無効（TokenRejected）・ロック・同チーム再ログインでは消さない。**未送信キューは明示ログアウト後も端末に残す**（AC-040・AC-041 を優先。同じチームで再ログインすると送られる）。キューの `upsertMember` 引数に名簿の名前が含まれるため、ログアウトで名前が端末に残る。ログアウト時に未送信があれば DLG-10 で知らせる（delta-gui-design.md 2.5）。
- 既知の残課題（Low。pending-issues.md PENDING-043〜046）: A→B→A の飛行中変更の二重送信、古い送信の TOKEN_INVALID／LOCKED が現在セッションへ反映される競合、Locked／Verifying 中の読み取り完了で `UNEXPECTED`、ページ再読み込み後に別チームでログインしたとき前チームの写しが残る（`lastTeamId` はメモリのみ）。

### 2.3 サービス

| クラス | before → after |
|---|---|
| `PracticeRoundService`（`practice-round-service.ts`） | コンストラクタ `(workspace, planner)` は維持。`createNextRound()`・`redoLatest()` → `createNextRound(courtCount: number)`・`redoLatest()`。内部: `PairingContextBuilder.forNextRound(record, today)`→`planner.plan`→`record.appendRound(plan, today, courtCount)`→`PracticeChange(saveRound)`。AC-119 |
| `PracticeRosterImportService`（`practice-roster-import-service.ts`） | `importCsv(bytes)` の結果を `importMembers` の `PracticeChange` に変換（新しい人は不参加。既存は変えず `skipped`。AC-135）。`RosterCsvReader`・`RosterCsvParser` は変更なし（AC-065） |
| `PracticeServices`（`practice-services.ts`） | `remote`（`PracticeRemoteService`）・`PracticeSessionStore` を外し、`sync`・`reader`・`progress` を加える組み立て |
| `PracticeRemoteService`・`ports/practice-upload-gateway.ts`・`ports/practice-session-store.ts` | **削除**（AC-043） |
| `practice-progress.ts` `PracticeProgress`（新規） | 画面に渡す読み取り専用モデル: 今日の `PracticeRecord` と、サーバー集計の全期間 `standings`（`name・wins・losses・draws・pointsFor・pointsAgainst`）。`draws` を持つ（I-12） |

## 3. インフラ層

| 対象 | before → after |
|---|---|
| 運営 `src/infrastructure/admin/` | 削除: `local-storage-practice-session-store.ts`・`practice-store-index.ts`・`supabase-practice-upload-gateway.ts`・`practice-upload-result-mapper.ts`。新規: `supabase-practice-command-gateway.ts`（W19〜W29。タイムアウト書き込み15秒）・`practice-rpc-serializer.ts`（引数名は `p_token`・`p_member_id` など。禁止語を含む引数名は使わない）・`practice-rpc-result-mapper.ts`・`local-storage-practice-queue-store.ts`（キー `pickle.admin.practiceQueue.v1.<teamId>`。容量超過は `Rejected`）・`supabase-practice-state-reader.ts`（R5）・`browser-connectivity-monitor.ts` |
| 共用 `src/infrastructure/supabase/` | 削除: `supabase-practice-session-repository.ts`・`practice-session-mapper.ts`。新規: `supabase-practice-view-reader.ts`（R4。`get_practice_view`。閲覧が使う）・`practice-row-mapper.ts`（行 ↔ ドメイン。性別 `M/F/U` ↔ `Gender`、`standings` → `PlayerStanding`〔`draws` 含む〕、試合の4名の名前 ↔ `MemberId`〔名簿との突き合わせ。名簿にいない名前は ID なし。**今日の試合・休みの名前は名簿の現在の名前で表示する**（改名は M-4 のとおりサーバーが試合の名前も更新済み。マッパーは名前を変換せず、`PracticeRecord.modifyMember` が手元の今日の試合・休みの名前を新名に置き換える）〕。RPC 名を含まない） |
| `PracticeViewReader`（`src/domain/ports/practice-view-reader.ts`） | `read(team: TeamId): Promise<PracticeView>`（失敗は `DataAccessError` で reject） |

- 起動時の旧データ削除: 運営は `LegacyStorageCleaner.clean()`（`src/infrastructure/admin/`。team-auth 2.1）、閲覧は閲覧版の `LegacyStorageCleaner`（`src/infrastructure/viewer/`。m-7。旧 `pickle.viewer.selectedName.v1` を削除）が `pickle.practice.` 接頭辞などの旧 localStorage を削除。以後サーバーのデータだけを表示する（AC-134）。

## 4. 公開ページの練習の読み取り（`src/application/viewer/practice/`）

| 対象 | before → after |
|---|---|
| `PracticeViewerService`（`practice-viewer-service.ts`・`practice-viewer-model.ts`） | コンストラクタ `(repository, logger, now)`・`load()`・`openSession`・`closeSession`・手動更新のみ → `(logger, now)`。`ViewerSyncService` が取得した `PracticeView` を入力に `PracticeViewerModel`（`today: PlayDate`・`currentRound`・`todayRounds`・`members`・`standings`・`selected: PlayerName \| null`）を作る純粋な変換に変更。`openSession`・`closeSession`・`sessions`・`detail` を廃止。自動更新（**ポーリング15秒・失敗時のバックオフ上限30秒**＋`PracticeChanged`。AC-037。m-5）。**交流戦から練習へ切り替えたとき、公開ページで選んでいた名前が練習の名簿にいなければ選択を外す**（`selected = null`。保存済みの名前も `clear`）。名前候補は名簿の全員（AC-139）。選択者が不参加なら `selectedStatus: 'NotParticipating'` |
| `ViewerSyncService`・`TeamResolver` | delta-design-presentation-viewer.md 2章 |

## 5. 変更理由・後方互換

- 変更理由: 練習会の廃止（REQ-C-008）・自動保存（REQ-C-007）・行単位の後勝ち（AC-128）・1万試合の上限（サーバーのみで実施。AC-129・138）を、JSON 1本の集約では満たせないため。ペア決めのアルゴリズムは入力の組み立て（参加者・履歴の範囲）だけを差し替える。
- 後方互換: なし（旧 localStorage の練習会データは読まずに削除。AC-134）。
- 呼び出し元の検索（シグネチャ変更のあるもの）: `PracticeSession`・`PracticeDate`・`MemberId.value`・`ScoreValue`・`MatchScore`・`PracticeWorkspace.update`・`PracticeRemoteService` を `src/`・`tests/` で検索し、影響ファイルは delta-design-existing-changes.md 2〜3章に列挙した。
