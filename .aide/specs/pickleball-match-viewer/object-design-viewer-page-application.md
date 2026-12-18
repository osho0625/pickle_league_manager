# アプリケーション層オブジェクト設計: viewer-page

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_application, 対象成果物: viewer-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 配置先（確定はphase10）: `src/application/viewer/`。型表記はTypeScript風。依存先: ドメイン層（object-design-shared-logic-domain.md）。
> 内側処理1（ドメイン層設計）: viewer-page は自前のドメイン層を持たない（layered-architecture.md）。shared-logic のドメイン層を利用するため、ドメイン層の新規設計は行わない（無理に作らない設計。AI判断として記録）。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）、閲覧ページは `index.html` エントリ。閲覧ページのバンドルに SheetJS・qrcode・admin側コードを含めない。

## 設計方針

- 責務: UC-001〜009 を実現する手順。(1)チームの決定（`TeamResolver`）、(2)チームの公開状態（モード）に応じた取得とデータ同期の状態管理（`ViewerSyncService`）、(3)取得したデータから画面表示用データの組み立て（`ViewerHomeQuery`〔交流戦〕・`PracticeViewerService`〔練習〕）、(4)参加者の選択名の保持（`ParticipantSelection`）。
- 変更WF 202612071524-team-mode-redesign（チーム対応）で、チームの決定・モード別の取得・練習の閲覧の作り替えを反映した。交流戦の純粋な問い合わせ（`ViewerHomeQuery`・`round-navigation.ts`）はチームを知らないため変更しない（AC-102）。
- 判断・変換・状態遷移を、ブラウザ・DOM・supabase-jsから分離する。外部アクセスはポート（`TeamReader`・`EventRepository`・`PracticeViewReader`・`EventChangeNotifier`・`VisibilityNotifier`・`TeamStore`・`ParticipantNameStore`）経由のみ。タイマーは標準の `setTimeout`/`clearTimeout` を使い、間隔は設定値で与える（短い間隔で実サービス試験する。layered-architecture.md 試験方針）。
- 取得の責務（AI判断・layered-architecture.md との整合）: 確定判定表は「ViewerHomeQuery が現在イベントを取得する」と記載しているが、取得の成否が同期状態（Live/Polling/Stale/Failed）と不可分であるため、取得は `ViewerSyncService` に集約し、`ViewerHomeQuery` は取得済みスナップショットから表示用データを組み立てる純粋な問い合わせに限定した（クラス構成・ポートの確定判定は不変。責務の置き場所のみの詳細化）。これにより `ViewerHomeQuery` はモックなしで入力→出力を試験できる。
- 設計時の考慮事項:

| 観点 | 考慮内容 |
|---|---|
| (1) 仕様拡張 | 同期方式（ポーリング間隔・Realtime・画面復帰）の追加・調整は `SyncConfig` と状態クラスの変更に閉じる。過去イベント閲覧（Could）が閲覧ページに必要になっても `ViewerHomeQuery` を再利用できる（スナップショット入力のため） |
| (2) GoF | `ViewerSyncService` の同期状態は State パターン（状態ごとのクラス）。変更通知は Observer（`EventChangeNotifier`・`subscribe`）。状態クラスは同期サービス内部に閉じ、外部へ公開しない |

## クラス一覧

| クラス／インターフェース | 責務（1文） | 依存（コンストラクタ引数） |
|---|---|---|
| `TeamResolver`（`team-resolver.ts`） | 公開ページが開くチームを決める（URL の `?team=` → 端末が覚えているチーム → エラー）。存在確認と記憶の更新・消去も行う | `reader: TeamReader`、`store: TeamStore`、`logger: Logger` |
| `ViewerSyncService` | チームの公開状態（モード）に応じて、交流戦の現在イベントまたは練習の表示データを取得・購読・再取得する手順と、同期状態（Loading/Live/Polling/Stale/Failed）の遷移を管理し、状態を購読者へ通知する | `teamReader: TeamReader`、`eventRepository: EventRepository`、`practiceViewReader: PracticeViewReader`、`teamStore: TeamStore`、`notifier: EventChangeNotifier`、`visibility: VisibilityNotifier`、`logger: Logger`、`now?: () => Date`（`config?: Partial<SyncConfig>` は維持） |
| `ViewerHomeQuery` | スナップショットと選択名・固定表示から、自分の試合（表示ラウンド1枚のカードと前後・戻るの動作）・ドロー表（1ラウンド分）・名前選択の表示用データを組み立て、ドロー表と自分の試合の固定表示を整理する（変更WF 202612041255・202612171444・202612181031） | `finder: NextMatchFinder`、`overviewBuilder: RoundOverviewBuilder` |
| `PracticeViewerService`（`practice/practice-viewer-service.ts`） | 取得済みの練習の表示データ（`PracticeView`）から、今日の試合・通算成績・名前候補・選択者の状態を組み立てる純粋な変換（練習モード用） | なし（引数なし。DS-76） |
| `ParticipantSelection` | 参加者の選択名をチームごとに保持し（メモリ＋端末内保存）、保存領域が使えなくても動作を続ける | `store: ParticipantNameStore`、`teamId: TeamId` |
| `VisibilityNotifier`（ポート） | 画面が見える状態に戻ったことを通知する | 実装: `BrowserVisibilityNotifier` |
| `ParticipantNameStore`（ポート） | 選択名をチームごとに端末内のみに読み書きする（UR-004・AC-127） | 実装: `LocalStorageNameStore` |
| `TeamStore`（ポート。`ports/team-store.ts`） | 端末が覚えているチームIDを読み書きする | 実装: `LocalStorageTeamStore` |
| `TeamReader`・`PracticeViewReader`（ポート。ドメイン層 `src/domain/ports/`） | 公開のチーム情報（`get_team`）・練習の表示データ（`get_practice_view`）を読む | 実装: `SupabaseTeamReader`・`SupabasePracticeViewReader`（共通インフラ層） |

## `TeamResolver`（新規。変更WF 202612071524-team-mode-redesign）

### 役割（具体）
- 入力: URL の `?team=` の値（`string | null`）、`TeamStore` に覚えているチームID。出力: `TeamResolution`。
- `TeamResolution = Resolved{team: TeamSummary} | NotSpecified | NotFound{source: 'url' | 'memory'} | CommunicationError`。`TeamSummary = {id, displayName, mode: DisplayMode, currentEventId, revision, practiceRevision}`。
- 責務外: 取得・同期（`ViewerSyncService`）、選択名の保持（`ParticipantSelection`）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `resolve` | `(urlTeam: string \| null)` | `Promise<TeamResolution>` | (1) `urlTeam` があれば `TeamId.tryCreate`（不正なら `NotFound{url}`）→`TeamReader.find`。存在すれば `TeamStore.save` して `Resolved`。存在しなければ `NotFound{url}`（**記憶は変えない**。AC-126）。(2) なければ `TeamStore.load()`（`TeamId.tryCreate` を通らない値は破棄して `clear()`）。あれば `find`→存在で `Resolved`、不在で `TeamStore.clear()` して `NotFound{memory}`（AC-142）。(3) どちらもなければ `NotSpecified`。通信失敗は `CommunicationError` | `TeamStore` の保存・消去 | なし（失敗は結果として表す） |

- 検証順序（M-8）: 画面入力・URL・端末の記憶から得た文字列は、まず `TeamId.tryCreate` で形式検証する。**検証済みの `TeamId` だけ**を `get_team`・`get_snapshot`・`get_practice_view` の引数、Realtime の `filter`（`team_id=eq.<値>`）、URL の生成に渡す。
- 選択名のチーム切替: 実装では `ParticipantSelection` を受け取らない（DS-46）。選択名は `{teamId, name}` で保存され、`ParticipantSelection` は `Resolved` の結果の後で作る（別チームの名前は `load(teamId)` が読まない。AC-127）。
- テスト観点: URL 指定の存在・不存在・不正形式、記憶の存在・削除済み・不正値、両方なし、通信失敗。`TeamReader` は実サービス（試験用Supabase）で試験（ダミー不使用）。

## `ViewerSyncService`

### 役割（具体）
- 入力: チームID（`start(team: TeamId)`。`TeamResolver` が決めた検証済みの値）、`TeamReader.find(team)` の結果（`get_team`。モード・版数）、モードに応じた `EventRepository.loadCurrent(team)`（交流戦）または `PracticeViewReader.read(team)`（練習）の結果、`EventChangeNotifier` のChangeSignal・接続状態、`VisibilityNotifier` の復帰通知、利用者の「再読み込み」操作。
- 出力: `SyncModel`（購読者へ通知。画面が表示を決めるために必要な全情報）と、画面が使う判定の純粋関数 `viewStateOf(model): ViewState`。
- 責務外: 表示用データの組み立て（`ViewerHomeQuery`・`PracticeViewerService`）、選択名の保持（`ParticipantSelection`）、チームの決定（`TeamResolver`）、DOM操作、通信・購読の具体（インフラ層）。

### 型
- `SyncStatus = 'Loading' | 'Live' | 'Polling' | 'Stale' | 'Failed'`
- `FailureReason = 'NoCurrentEvent' | 'FetchFailed' | 'ServiceSuspected' | 'TeamNotFound'`（`Failed` のときのみ。`NoCurrentEvent` は交流戦モードで現在の大会が未選択のときだけ。練習モードでは起こらない。`TeamNotFound` は `get_team` が `team: null`〔チーム削除〕を返したとき。DS-64）
- `SyncModel`（読み取り専用）: `status: SyncStatus`、`snapshot: EventSnapshot \| null`（取得済みの最新。Stale・Pollingでも保持）、`team: TeamSummary \| null`（`mode`・`displayName`・`revision`・`practiceRevision`）、`practice: PracticeView \| null`（練習モードの取得済みの最新）、`lastFetchedAt: Date \| null`（フッターの「確認 HH:MM:SS」）、`failure: FailureReason \| null`、`consecutiveFailures: number`、`connection: ConnectionState`
- `ViewState = TeamError | Unpublished（mode == unselected）| Match(snapshot) | Practice(view) | Pending`（`viewStateOf(model)` の戻り。`Pending` は取得前・取得中）。チームが無い（`TeamNotFound`）→ `TeamError`、モード未選択 → `Unpublished`、`match`・`practice` は取得済みの内容があるときだけ。
- `SyncConfig`（設定値）: `pollIntervalMs = 15000`、`maxBackoffMs = 30000`、`staleAfterFailures = 2`、`suspectAfterFailures = 3`。値の根拠: 成功基準S3、AC-037（公開側のポーリングは15秒。取得に失敗したらバックオフし、間隔の上限は30秒。成功で15秒に戻す。m-5）、gui-design.md 3.4「2回連続のポーリング失敗」、2.5「取得が連続失敗」（AI判断: 連続3回でサービス停止の疑いとする）。旧値（30秒・120秒）はチーム対応で改めた。

### パブリックメソッド

| メソッド | 引数 | 戻り値 | 処理概要（責務の対応） | 副作用 | 例外 |
|---|---|---|---|---|---|
| `start` | `(team: TeamId)` | `void` | 状態をLoadingにして初回取得を開始し、`notifier.start(team, listener)`・`visibility.start` を購読する（入力: 通知源）。1回の取得は `teamReader.find(team)`（`get_team`）→ `mode` が `match` なら `eventRepository.loadCurrent(team)`、`practice` なら `practiceViewReader.read(team)`。`find` が `null`（チーム削除）なら `Failed(TeamNotFound)` にして `teamStore.clear()`（AC-142）。すでに開始済みなら一度止めてからやり直す | 購読開始、タイマー設定、INFOログ | なし（失敗は状態として表す） |
| `stop` | `()` | `void` | タイマーと購読を解除する（ページ離脱・テスト終了時） | 解除 | なし |
| `refresh` | `()` | `Promise<void>` | 即時に1回再取得する。取得中に呼ばれた場合は完了後にもう1回だけ実行する（通知の取りこぼし防止。同時に2本のリクエストを出さない） | ネットワーク読み取り | なし |
| `retry` | `()` | `Promise<void>` | 「再読み込み」操作。FailedからLoadingへ遷移して即時取得 | 同上 | なし |
| `subscribe` | `(listener: (model: SyncModel) => void)` | `Unsubscribe` | 購読者を登録し、登録時に現在の `SyncModel` を1回通知する（出力） | 登録 | なし |
| `model` | `()` | `SyncModel` | 現在の状態を返す | なし | なし |

### 状態遷移（gui-design.md 3.4を具体化。`conn` = 現在の接続状態）

| 現在の状態 | イベント | 次の状態 | 備考 |
|---|---|---|---|
| Loading | 取得成功（snapshotあり） | `conn=Disconnected` なら Polling、それ以外は Live | `consecutiveFailures=0`。Realtime購読は `start` 時に開始済み |
| Loading | 取得成功（現在イベント未選択=null） | Failed（`NoCurrentEvent`） | 失敗ではないが V-STATE（「現在表示できる交流戦がありません」）を出すため |
| Loading | 取得失敗 | Failed（失敗回数が3以上なら `ServiceSuspected`、未満なら `FetchFailed`） | ERRORログ |
| Live | 取得成功 | Live | snapshot・lastFetchedAt更新 |
| Live | 取得失敗 | 失敗回数が2以上で Stale、未満なら Live のまま | WARNINGログ |
| Live | 接続切断（Disconnected） | Polling | WARNINGログ「Realtime切断を検知。ポーリングに切替」 |
| Polling | 接続復帰（Connected） | Live | INFOログ |
| Polling | 取得失敗 | 失敗回数が2以上で Stale | |
| Stale | 取得成功 | `conn=Disconnected` なら Polling、それ以外は Live | |
| Stale | 取得失敗 | Stale のまま | 取得済みsnapshotを保持（警告バナー表示） |
| Failed | `retry` | Loading | 「再読み込み」ボタン |
| Failed | 自動再取得に成功 | Live または Polling。ただし結果が `NoCurrentEvent` なら Failed のまま | 画面を放置している場合の自動復旧（AI判断。gui-design.md の遷移図にはボタン経由のみ記載だが、イベント制御表「取得失敗: 再試行（間隔を延ばす）」と整合するため自動再取得も継続する） |
| 任意 | ChangeSignal受信／画面復帰／ポーリングタイマー | （上記「取得」を実行） | 取得中なら完了後に1回追加。ただし `EventUpdated` は、`eventId` が表示中のイベントと異なる場合（運営が次のイベントを準備中）は再取得しない（表示中のイベントが未選択=nullのときは再取得する）。`CurrentEventChanged` は常に再取得（infra-interface-design.md 2.6）。`ModeChanged` は常に再取得（`get_team` から取り直し、モードに応じた詳細も取る。AC-021・123）。`PracticeChanged` は練習モードのときだけ再取得（AC-037）。ポーリングは `get_team` の版数（`revision`・`practiceRevision`）を比べて詳細の再取得を判断する |

- 再取得のタイミング: (a)`notifier` のChangeSignal（`CurrentEventChanged`・`EventUpdated`・`ModeChanged`・`PracticeChanged`）、(b)`pollIntervalMs` ごと（Realtime接続中も省略しない。安全のため）、(c)画面復帰、(d)`refresh`/`retry`。(b)の間隔は失敗が続くと延長する: 連続失敗0〜1回は `pollIntervalMs`、以降は `min(pollIntervalMs × 2^(失敗回数−1), maxBackoffMs)`（15秒→30秒で頭打ち）。成功で `pollIntervalMs`（15秒）に戻す。
- 競合・順序: 取得は常に直列（1本のみ）。完了順＝要求順のため、古い結果が新しい結果を上書きしない。
- ログ（system-requirements.md 7章）: INFO 「Realtime購読を開始」、WARNING 「Realtime切断を検知。ポーリングに切替」「再取得に失敗（連続N回）」、ERROR 「初回取得に失敗」。ペイロードの中身・個人名をINFO以上に出さない。
- エラーハンドリング: `DataAccessError` を捕捉し、`kind` に関わらず同じ状態遷移とする（原因別の文言は画面側。通信・タイムアウト・停止の違いはログのみ）。想定外の例外は握りつぶさずERRORログのうえ失敗として扱う。

### テスト観点
- 状態遷移表の各行を、**実サービス（試験用Supabase）の実Realtime・実ポーリング**で検証する。短い間隔（例: `pollIntervalMs=500`）を設定値で渡す。失敗の再現は、到達不能なホストを指す実クライアントで行う（ダミー実装ではなく実の通信失敗）。ダミー実装は作らない。
- 取得の直列化（取得中の通知で追加1回）、停止後にタイマーが残らないこと。

## `ViewerHomeQuery`

### 役割（具体）
- 入力: `EventSnapshot`、選択名（`PlayerName \| null`）、固定表示（表示ラウンドを固定して見ているラウンド。null は固定なし）。固定表示を入力に取るのは `buildHome`（自分の試合）・`buildRound`（ドロー表）・`settlePins` である（`buildHome` の第3引数は変更WF 202612171444 で廃止し、変更WF 202612181031 で復活）。
- 出力: 画面ごとの表示用データ（`HomeView`・`RoundView`・`PickerView` の3種）と、整理した固定表示（`PinnedRounds`。`home` は基準に照らして整理した値）。`HomeView` のラウンドカードは、表示ラウンドの予定・基準の種類・前後と戻るの移動先（`HomeRoundCard { baseKind, entry, navigation }`）を持つ（変更WF 202612181031）。表示文言の整形（日本語のメッセージ）は行わない（プレゼンテーション層の関数が担う）。
- 基準ラウンドの決め方（変更WF 202612041255。現在ラウンド画面は非公開メソッド `baseOfRound`、自分の試合は判定の結果 `NextMatchResult.base`（ドメイン層。変更WF 202612181031 で `baseOfHome` から移した）が持ち、`buildHome`・`buildRound`・`settlePins` が共用する。描画と固定表示の整理で基準がずれないようにするため）:
  - 現在ラウンド画面: `roundCount >= 1` のとき `max(現在ラウンド, 1)`（未開始＝ラウンド1。最終ラウンドが現在ラウンドなら最終ラウンド）。`roundCount = 0`（試合表なし）は基準なし。
  - 自分の試合（変更WF 202612171444。定義の置き場所は変更WF 202612181031 で `NextMatchResult.base` へ）: `find(...)` が `NotInTable` なら `base` は null（`roundCard` は null）。`Waiting`（未開始）は最初に出場するラウンド（`result.next`。無ければ 1）、それ以外（`Playing`・`Resting`・`Finished`）は現在ラウンド（出場・休憩・欠席のいずれでも）。
- 表示ラウンドと前後の移動先の判断は、アプリケーション層の純粋関数 `resolveRoundNavigation`・`settlePinnedRound`（`src/application/viewer/round-navigation.ts`。型 `RoundMove`・`RoundNavigation`・`PinnedRounds`・定数 `NO_PINNED_ROUNDS`）が行い、`ViewerHomeQuery` が使う。クラスにしない（状態を持たず、差し替える振る舞いも無い1判断のため）。仕様は function-spec-viewer-page.md。
- 責務外: 取得・同期（`ViewerSyncService`）、保存（`ParticipantSelection`）、判断ルールそのもの（ドメイン層の `NextMatchFinder`・`RoundOverviewBuilder`）。

### パブリックメソッド

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `buildHome` | `(snapshot: EventSnapshot, selected: PlayerName \| null, pinnedRound: number \| null = null)` | `HomeView` | ヘッダー情報（`teamLabel`＝`TeamNames.label()`、現在ラウンドとその開始時刻、`matchTableUpdatedAt`）と、選択状態を返す。選択なし→`{kind:'NoSelection'}`。選択あり→`{kind:'Selected', name, result: NextMatchResult, roundCard: HomeRoundCard \| null}`（`finder.find`）。`roundCard` は、`result.base` が null（`NotInTable`。試合表なしを含む）なら null。そうでなければ `finder.scheduleOf` の結果と `resolveRoundNavigation({ baseRound: result.base.round.value, pinnedRound, roundCount: schedule.length })` から、表示ラウンドの予定（`entry = schedule[displayRound - 1]`）・基準の種類（`baseKind`＝`Waiting` なら `FirstMatch`、それ以外は `CurrentRound`）・前後と戻るの移動先（`navigation`）を返す。試合表なし→`hasMatchTable=false`（変更WF 202612171444 で第3引数を廃止し、変更WF 202612181031 で `pinnedRound`〔省略可〕として復活） | なし | なし |
| `buildRound` | `(snapshot: EventSnapshot, pinnedRound: number \| null = null)` | `RoundView` | ヘッダー情報＋`roundCount`・`courtCount`（`snapshot.event.settings.courtCount`）・`isNotStarted`。試合表があれば `navigation`（基準＝`baseOfRound`）と、表示ラウンドの `overview`（`overviewBuilder.buildRound`。`isCurrent` は表示ラウンドが現在ラウンドのときだけ true）。試合表が無ければ `overview`・`navigation` は null（「試合表はまだ登録されていません」）。旧 `buildAll`（全ラウンドの `AllView`）を置き換えた（変更WF 202612041255） | なし | なし |
| `settlePins` | `(snapshot: EventSnapshot, selected: PlayerName \| null, pinned: PinnedRounds)` | `PinnedRounds` | `round` はドロー表の基準で `settlePinnedRound` を適用し、固定表示が基準と同じになったとき・範囲外になったときに解除する（追従に戻す）。`home` は、選択名があれば `finder.find(snapshot, selected).base` のラウンド番号を基準に、その人のラウンド数（`finder.scheduleOf(...).length`）の範囲で `settlePinnedRound` を適用し（基準と同じ・範囲外は解除／丸め）、選択名が無い・試合表に名前が無いときは null にする（変更WF 202612181031。変更WF 202612171444 では常に null だった）。`round`・`home` とも入力と同じなら入力と同じオブジェクトを返す | なし | なし |
| `buildPicker` | `(snapshot: EventSnapshot, selected: PlayerName \| null)` | `PickerView` | 名簿の全員（`roster.allNames()`。保存順＝試合表への初出順。欠席者を含む）を1つの一覧 `PickerName[]`（`{name: PlayerName; isSelected: boolean}`）にする。チームごとの塊は無い（変更WF 202612021415）。名簿が空なら `rosterEmpty=true`（「名簿が登録されていません」） | なし | なし |

- `HomeView`・`RoundView`・`PickerView` は読み取り専用の値（インターフェース）。`currentRound` の表示は `{kind:'NotStarted'} \| {kind:'Round', round, startTime}`。
- 型（変更WF 202612041255。`HomeRoundCard` は 変更WF 202612171444 で縮小し `RoundBaseKind` を廃止したが、変更WF 202612181031 で `RoundBaseKind`（`'FirstMatch' | 'CurrentRound'`）を再び追加し `HomeRoundCard { baseKind: RoundBaseKind; entry: ParticipantRound; navigation: RoundNavigation }` にした）: `RoundView extends HeaderInfo { roundCount: number; courtCount: number; isNotStarted: boolean; overview: RoundOverview \| null; navigation: RoundNavigation \| null }`。旧 `AllView`・`buildAll` は削除した（行列表の廃止。運営ページは `RoundOverviewBuilder.build` を直接使っており影響なし）。
- 非公開メソッド `baseOfRound(snapshot): number \| null`: 上記「基準ラウンドの決め方」の現在ラウンド画面の唯一の定義。自分の試合の基準は `NextMatchResult.base`（`baseOfHome` は変更WF 202612181031 で廃止）。非公開メソッド `settleHomePin(snapshot, selected, pinnedHome): number \| null`: 自分の試合の固定表示の整理（`settlePins` の `home` 側）。
- `PickerView = { names: PickerName[]; rosterEmpty: boolean }`（変更WF 202612021415。旧 `{ teams: PickerTeam[]; rosterEmpty }` の `PickerTeam` は削除）。欠席者を選ぶと `result.upcoming` に `ParticipantRound.Absent` が入る（判定結果を素通しする。D-080。変更WF 202612181031 後は基準ラウンドより後の欠席だけ）。
- 純粋（状態を持たない）。同じ入力に常に同じ出力。
- テスタビリティ: ドメインの実データ（実CSV行から作った試合表）を入力にして検証でき、モック不要。
- テスト観点（変更WF 202612041255）: `buildRound`（未開始＝ラウンド1・進行中・最終・固定なし／あり／基準と同じ固定・試合表なし・コート数＝設定値・`isCurrent` は現在ラウンドを表示しているときだけ true）、`buildHome` の `roundCard`（未開始＝最初の出場ラウンド・開始後＝現在ラウンド〔出場・休憩・欠席〕・終了＝現在ラウンド・NotInTable・試合表なし・名前未選択は `NoSelection`。変更WF 202612171444。変更WF 202612181031: `baseKind`・`navigation`〔固定なし／あり／基準と同じ固定／範囲外〕・`entry`＝固定のラウンド）、`settlePins`（round: 固定＝基準で解除・範囲外で丸め／home: 基準と同じで解除・範囲外で丸め・選択名なしや名前が表に無いと null・round と home は独立・変化なしで同じ参照）、描画の基準と固定表示の整理の基準が一致すること、`buildHome` の既存の試験が変わらず通ること。

## `ParticipantSelection`

### 役割（具体）
- 入力: ページ起動時の保存済み選択名（現在のチームのもの）、利用者の名前選択。出力: 現在の選択名。
- 責務外: 名簿・試合表との照合（`ViewerHomeQuery`＋ドメイン）、保存の具体（`LocalStorageNameStore`）。
- コンストラクタ `(store: ParticipantNameStore, teamId: TeamId)`。生成時に `store.load(teamId)` の結果で初期化する。選択名はチームごとに管理し、保存は `{teamId, name}`。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `current` | `()` | `PlayerName \| null` | 現在の選択名（生成時に `store.load(teamId)` の結果で初期化。以降はメモリ値） | なし | なし |
| `select` | `(name: PlayerName)` | `{ persisted: boolean }` | メモリ値を更新し `store.save(teamId, name)` を呼ぶ。保存に失敗しても選択はメモリで有効（そのタブ内の間は表示が続く）。`persisted=false` の場合、画面は「この端末では選択を保存できません」を出せる | 端末内保存（ポート経由） | なし（ポートは例外を送出しない契約） |
| `resetForTeam` | `(teamId: TeamId)` | `void` | 別チームに変わったとき、選択を外し、そのチームの保存済みの名前（なければ未選択）にする。同じチームなら何もしない（AC-127） | 端末内保存の読み取り | なし |
| `clear` | `()` | `void` | 選択を外す（メモリと保存の両方）。交流戦から練習へ切り替わったとき、練習の名簿にいない名前を外すために使う（DS-49。名簿にいれば維持。m-8） | 端末内保存の消去 | なし |

- localStorage利用不可時の動作（phase7申し送りの決定。UC-002 AF-2）: 起動時は「名前未選択」。選択はそのタブのメモリ内でのみ有効で、リロードで失われる。サーバーへは一切書き込まない（UR-004）。

## ポート

| ポート | メソッド | 契約 |
|---|---|---|
| `VisibilityNotifier` | `start(onVisible: () => void): Unsubscribe` | 画面が非表示→表示に戻るたびに `onVisible` を呼ぶ。購読解除は戻り値の関数。例外を送出しない |
| `ParticipantNameStore` | `load(teamId: TeamId): PlayerName \| null` | 保存済みの選択名。未保存・利用不可・保存値が `PlayerName` として不正・**保存された `teamId` が引数と違う**ときはnull。例外を送出しない |
| | `save(teamId: TeamId, name: PlayerName): boolean` | 保存に成功すればtrue。容量超過・プライベートモード等で失敗ならfalse。例外を送出しない |
| | `clear(): void` | 保存済みの選択名を消す（チームが変わったとき・練習の名簿にいない名前を外すとき）。例外を送出しない |
| `TeamStore` | `load(): TeamId \| null` | 覚えているチームID。未保存・利用不可・形式不正のときはnull。例外を送出しない |
| | `save(id: TeamId): boolean` | 保存に成功すればtrue。失敗ならfalse。例外を送出しない |
| | `clear(): void` | 記憶を消す（削除済みのチームを覚えていたとき。AC-142）。例外を送出しない |
| `TeamReader`（`src/domain/ports/`） | `find(teamId: TeamId): Promise<TeamSummary \| null>` | `get_team`。存在しなければ `null`。失敗は `DataAccessError` で reject |
| `PracticeViewReader`（`src/domain/ports/`） | `read(team: TeamId): Promise<PracticeView>` | `get_practice_view`。失敗は `DataAccessError` で reject |

## 依存関係とレイヤー規則

- 依存先: ドメイン層（`EventRepository`・`EventChangeNotifier`・`TeamReader`・`PracticeViewReader`・`TeamId`・`DisplayMode`・`EventSnapshot`・`NextMatchFinder`・`RoundOverviewBuilder`・`PlayerName`・`DataAccessError` 等）、共通の純粋関数（`Logger`）。
- 依存元: プレゼンテーション層（画面の関数群・`main`）。具象クラスの組み立ては `main` のみ。アプリケーション層の関数部分 `round-navigation.ts`（`resolveRoundNavigation`・`settlePinnedRound`）は、`ViewerHomeQuery` とプレゼンテーション層（`ViewerUiState`・`render-round-nav.ts`）から使われる（変更WF 202612041255）。
- 禁止: インフラ層・プレゼンテーション層・DOM・supabase-js・SheetJS・qrcode・admin-page への `import`。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | チーム決定／同期状態管理／表示用データ組み立て（交流戦・練習）／選択名保持を別クラスに分離。各クラスは「参加者の閲覧」という単一アクターのみ |
| O | 同期状態の追加は状態クラスの追加。表示ビューの追加は `ViewerHomeQuery` のメソッド追加（既存メソッドは不変。変更WF 202612041255 では `buildAll` を画面の廃止に伴って削除し、`buildHome` は引数の追加のみ、`buildRound`・`settlePins` を追加。変更WF 202612171444 では `buildHome` の第3引数を削除。変更WF 202612181031 では `buildHome` の第3引数〔省略可〕を復活し、`HomeRoundCard` に `baseKind`・`navigation` を追加、非公開 `baseOfHome` を廃止） |
| L | 各ポートの契約（例外を送出しない・null/falseで表す）を実装が守る前提を明記 |
| I | ポートは用途単位で最小（`VisibilityNotifier` は1メソッド、`ParticipantNameStore` は2メソッド）。フラグで用途を切り替えない |
| D | すべての外部アクセスをポート化し、コンストラクタで注入。`main` が具象を組み立てる |
| テスタビリティ | `ViewerHomeQuery` は純粋。`ViewerSyncService` は実サービス・実タイマーで試験（短い間隔を設定値で指定）。スタブ・ダミー不使用 |
| ユビキタス言語 | ubiquitous-language.md の `ViewerSyncService.refresh`・`ParticipantNameStore.save` と一致 |

---

## 練習の閲覧（変更WF 202612071524-team-mode-redesign で作り替え）

> 変更WF 202612051511-practice-pairing で追加した「練習」タブ用の `PracticeViewerService`（練習日の一覧・日別・手動更新）は、チーム対応（練習会の廃止・タブの廃止・自動更新）で作り替えた。旧設計（`PracticeViewerStatus`・`PracticeDetailModel`・`openSession`・`closeSession`・`load`・`PracticeSessionRepository` への依存）は廃止した。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/`（delta-object-design.md 2.4・delta-design-practice-v2.md 4章・delta-design-presentation-viewer.md 1章）に履歴として残す。

### `PracticeViewerService`（`application/viewer/practice/practice-viewer-service.ts`。練習モードの表示データの組み立て）

- 役割: `ViewerSyncService` が取得した `PracticeView`（`get_practice_view`。`today`・`members`・`currentRound`・`todayRounds`・`standings`）と選択名から、画面の表示データ `PracticeViewerModel` を作る**純粋な変換**。読み取り（`PracticeViewReader`）・ポーリング・Realtime の購読は `ViewerSyncService` が持つ（このクラスは取得も保持もしない）。
- コンストラクタ: 引数なし（DS-76。ロガー・時刻が不要な純粋変換のため）。
- 型（`practice-viewer-model.ts`）:
  ```
  type PracticeSelectedStatus = 'None' | 'Participating' | 'NotParticipating';
  interface PracticeNameCandidate extends PracticeViewMember { readonly isSelected: boolean }
  interface PracticeViewerModel {
    readonly today: PlayDate;
    readonly currentRound: PracticeViewRound | null;       // 今日の最後のラウンド
    readonly todayRounds: readonly PracticeViewRound[];     // 今日のラウンド
    readonly members: readonly PracticeNameCandidate[];     // 名簿の全員（参加・不参加を問わない。AC-139）
    readonly standings: readonly PlayerStanding[];          // 通算成績（サーバー集計の全期間。draws を含む。結果ありの試合だけ）
    readonly selected: PlayerName | null;
    readonly selectedStatus: PracticeSelectedStatus;        // 選択者が不参加なら 'NotParticipating'
  }
  ```

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `build` | `(view: PracticeView, selected: PlayerName \| null)` | `PracticeViewerModel` | 今日の試合（`TodayRound`＝今のラウンドのコートごとの組み合わせ・休み・結果）・通算成績・名前候補（名簿の全員）・選択者の状態（参加／不参加／未選択）を組み立てる。名簿にいない名前は未選択として扱う。「自分の試合」（相手・パートナー・結果）の抽出は画面側がこのモデルから行う（AC-076・075〜080・139・140） | なし | なし |
| `reconcileSelection` | `(view: PracticeView, selection: ParticipantSelection)` | `boolean` | 交流戦から練習へ切り替わったとき、選んでいた名前が練習の名簿にいなければ `selection.clear()` で選択を外す（保存済みの名前も消す）。名簿にいれば維持。外したら true（AC-127・m-8） | 選択名の端末内保存の消去 | なし |

- 更新の規則: 旧設計の「練習タブを開いたときと手動の更新のときだけ読む」を廃止した。モードが練習の間は `ViewerSyncService` のポーリング（15秒。失敗時のバックオフ上限30秒）と `PracticeChanged` 通知で自動更新する（AC-037）。練習日の一覧・日別・手動更新ボタンはない（AC-045・080）。
- 通算成績: サーバー集計（全期間）の結果をそのまま表示する。クライアントの `PracticeStandings` で再集計しない。引き分け（`draws`）の列を持つ（U-2・I-12）。
- テスト観点: 参加・不参加・名簿にいない選択名・今日の試合なし（`currentRound = null`）・不参加の選択者・名前候補が名簿の全員であること・`reconcileSelection`（名簿にいる／いない）。ドメインの実データを入力にでき、モック不要。
- 変更理由: 練習会の廃止（REQ-C-008）・タブの廃止（REQ-C-004）・自動更新（REQ-C-007）。交流戦の同期（`ViewerSyncService`）と取得を統合し、モード別に本文を切り替える。