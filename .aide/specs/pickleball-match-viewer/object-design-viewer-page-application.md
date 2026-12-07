# アプリケーション層オブジェクト設計: viewer-page

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_application, 対象成果物: viewer-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 配置先（確定はphase10）: `src/application/viewer/`。型表記はTypeScript風。依存先: ドメイン層（object-design-shared-logic-domain.md）。
> 内側処理1（ドメイン層設計）: viewer-page は自前のドメイン層を持たない（layered-architecture.md）。shared-logic のドメイン層を利用するため、ドメイン層の新規設計は行わない（無理に作らない設計。AI判断として記録）。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）、閲覧ページは `index.html` エントリ。閲覧ページのバンドルに SheetJS・qrcode・admin側コードを含めない。

## 設計方針

- 責務: UC-001〜009 を実現する手順。(1)現在イベントの取得とデータ同期の状態管理（`ViewerSyncService`）、(2)取得したデータから画面表示用データの組み立て（`ViewerHomeQuery`）、(3)参加者の選択名の保持（`ParticipantSelection`）。
- 判断・変換・状態遷移を、ブラウザ・DOM・supabase-jsから分離する。外部アクセスはポート（`EventRepository`・`EventChangeNotifier`・`VisibilityNotifier`・`ParticipantNameStore`）経由のみ。タイマーは標準の `setTimeout`/`clearTimeout` を使い、間隔は設定値で与える（短い間隔で実サービス試験する。layered-architecture.md 試験方針）。
- 取得の責務（AI判断・layered-architecture.md との整合）: 確定判定表は「ViewerHomeQuery が現在イベントを取得する」と記載しているが、取得の成否が同期状態（Live/Polling/Stale/Failed）と不可分であるため、取得は `ViewerSyncService` に集約し、`ViewerHomeQuery` は取得済みスナップショットから表示用データを組み立てる純粋な問い合わせに限定した（クラス構成・ポートの確定判定は不変。責務の置き場所のみの詳細化）。これにより `ViewerHomeQuery` はモックなしで入力→出力を試験できる。
- 設計時の考慮事項:

| 観点 | 考慮内容 |
|---|---|
| (1) 仕様拡張 | 同期方式（ポーリング間隔・Realtime・画面復帰）の追加・調整は `SyncConfig` と状態クラスの変更に閉じる。過去イベント閲覧（Could）が閲覧ページに必要になっても `ViewerHomeQuery` を再利用できる（スナップショット入力のため） |
| (2) GoF | `ViewerSyncService` の同期状態は State パターン（状態ごとのクラス）。変更通知は Observer（`EventChangeNotifier`・`subscribe`）。状態クラスは同期サービス内部に閉じ、外部へ公開しない |

## クラス一覧

| クラス／インターフェース | 責務（1文） | 依存（コンストラクタ引数） |
|---|---|---|
| `ViewerSyncService` | 現在イベントの取得・購読・再取得の手順と、同期状態（Loading/Live/Polling/Stale/Failed）の遷移を管理し、状態を購読者へ通知する | `eventRepository: EventRepository`、`notifier: EventChangeNotifier`、`visibility: VisibilityNotifier`、`logger: Logger`、`config?: Partial<SyncConfig>`、`now?: () => Date` |
| `ViewerHomeQuery` | スナップショットと選択名・固定表示から、自分の試合（ラウンドカードを含む）・現在ラウンド（1ラウンド分）・名前選択の表示用データを組み立て、固定表示を整理する（変更WF 202612041255） | `finder: NextMatchFinder`、`overviewBuilder: RoundOverviewBuilder` |
| `ParticipantSelection` | 参加者の選択名を保持し（メモリ＋端末内保存）、保存領域が使えなくても動作を続ける | `store: ParticipantNameStore` |
| `VisibilityNotifier`（ポート） | 画面が見える状態に戻ったことを通知する | 実装: `BrowserVisibilityNotifier` |
| `ParticipantNameStore`（ポート） | 選択名を端末内のみに読み書きする（UR-004） | 実装: `LocalStorageNameStore` |

## `ViewerSyncService`

### 役割（具体）
- 入力: `EventRepository.loadCurrent()` の結果、`EventChangeNotifier` のChangeSignal・接続状態、`VisibilityNotifier` の復帰通知、利用者の「再読み込み」操作。
- 出力: `SyncModel`（購読者へ通知。画面が表示を決めるために必要な全情報）。
- 責務外: 表示用データの組み立て（`ViewerHomeQuery`）、選択名の保持（`ParticipantSelection`）、DOM操作、通信・購読の具体（インフラ層）。

### 型
- `SyncStatus = 'Loading' | 'Live' | 'Polling' | 'Stale' | 'Failed'`
- `FailureReason = 'NoCurrentEvent' | 'FetchFailed' | 'ServiceSuspected'`（`Failed` のときのみ）
- `SyncModel`（読み取り専用）: `status: SyncStatus`、`snapshot: EventSnapshot \| null`（取得済みの最新。Stale・Pollingでも保持）、`lastFetchedAt: Date \| null`（フッターの「確認 HH:MM:SS」）、`failure: FailureReason \| null`、`consecutiveFailures: number`、`connection: ConnectionState`
- `SyncConfig`（設定値）: `pollIntervalMs = 30000`、`maxBackoffMs = 120000`、`staleAfterFailures = 2`、`suspectAfterFailures = 3`。値の根拠: 成功基準S3（30秒以内の反映）、gui-design.md 3.4「2回連続のポーリング失敗」、2.5「取得が連続失敗」（AI判断: 連続3回でサービス停止の疑いとする）

### パブリックメソッド

| メソッド | 引数 | 戻り値 | 処理概要（責務の対応） | 副作用 | 例外 |
|---|---|---|---|---|---|
| `start` | `()` | `void` | 状態をLoadingにして初回取得を開始し、`notifier.start`・`visibility.start` を購読する（入力: 通知源） | 購読開始、タイマー設定、INFOログ | なし（失敗は状態として表す） |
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
| 任意 | ChangeSignal受信／画面復帰／ポーリングタイマー | （上記「取得」を実行） | 取得中なら完了後に1回追加。ただし `EventUpdated` は、`eventId` が表示中のイベントと異なる場合（運営が次のイベントを準備中）は再取得しない（表示中のイベントが未選択=nullのときは再取得する）。`CurrentEventChanged` は常に再取得（infra-interface-design.md 2.6） |

- 再取得のタイミング: (a)`notifier` のChangeSignal、(b)`pollIntervalMs` ごと（Realtime接続中も省略しない。安全のため）、(c)画面復帰、(d)`refresh`/`retry`。(b)の間隔は失敗が続くと延長する: 連続失敗0〜1回は `pollIntervalMs`、以降は `min(pollIntervalMs × 2^(失敗回数−1), maxBackoffMs)`（30秒→60秒→120秒で頭打ち）。成功で `pollIntervalMs` に戻す。
- 競合・順序: 取得は常に直列（1本のみ）。完了順＝要求順のため、古い結果が新しい結果を上書きしない。
- ログ（system-requirements.md 7章）: INFO 「Realtime購読を開始」、WARNING 「Realtime切断を検知。ポーリングに切替」「再取得に失敗（連続N回）」、ERROR 「初回取得に失敗」。ペイロードの中身・個人名をINFO以上に出さない。
- エラーハンドリング: `DataAccessError` を捕捉し、`kind` に関わらず同じ状態遷移とする（原因別の文言は画面側。通信・タイムアウト・停止の違いはログのみ）。想定外の例外は握りつぶさずERRORログのうえ失敗として扱う。

### テスト観点
- 状態遷移表の各行を、**実サービス（試験用Supabase）の実Realtime・実ポーリング**で検証する。短い間隔（例: `pollIntervalMs=500`）を設定値で渡す。失敗の再現は、到達不能なホストを指す実クライアントで行う（ダミー実装ではなく実の通信失敗）。ダミー実装は作らない。
- 取得の直列化（取得中の通知で追加1回）、停止後にタイマーが残らないこと。

## `ViewerHomeQuery`

### 役割（具体）
- 入力: `EventSnapshot`、選択名（`PlayerName \| null`）、固定表示（表示ラウンドを固定して見ているラウンド。null は固定なし）。
- 出力: 画面ごとの表示用データ（`HomeView`・`RoundView`・`PickerView` の3種）と、整理した固定表示（`PinnedRounds`）。表示文言の整形（日本語のメッセージ）は行わない（プレゼンテーション層の関数が担う）。
- 基準ラウンドの決め方（変更WF 202612041255。画面ごとに1か所＝非公開メソッド `baseOfRound`・`baseOfHome` が持ち、`buildHome`・`buildRound`・`settlePins` が共用する。描画と固定表示の整理で基準がずれないようにするため）:
  - 現在ラウンド画面: `roundCount >= 1` のとき `max(現在ラウンド, 1)`（未開始＝ラウンド1。最終ラウンドが現在ラウンドなら最終ラウンド）。`roundCount = 0`（試合表なし）は基準なし。
  - 自分の試合: `find(...)` が `NotInTable` なら基準なし（`roundCard` は null）。それ以外は、`result.next` があればそのラウンド（`baseKind: 'NextMatch'`）、無ければ `max(現在ラウンド, 1)`（`baseKind: 'CurrentRound'`）。
- 表示ラウンドと前後の移動先の判断は、アプリケーション層の純粋関数 `resolveRoundNavigation`・`settlePinnedRound`（`src/application/viewer/round-navigation.ts`。型 `RoundMove`・`RoundNavigation`・`PinnedRounds`・定数 `NO_PINNED_ROUNDS`）が行い、`ViewerHomeQuery` が使う。クラスにしない（状態を持たず、差し替える振る舞いも無い1判断のため）。仕様は function-spec-viewer-page.md。
- 責務外: 取得・同期（`ViewerSyncService`）、保存（`ParticipantSelection`）、判断ルールそのもの（ドメイン層の `NextMatchFinder`・`RoundOverviewBuilder`）。

### パブリックメソッド

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `buildHome` | `(snapshot: EventSnapshot, selected: PlayerName \| null, pinnedRound: number \| null = null)` | `HomeView` | ヘッダー情報（`teamLabel`＝`TeamNames.label()`、現在ラウンドとその開始時刻、`matchTableUpdatedAt`）と、選択状態を返す。選択なし→`{kind:'NoSelection'}`。選択あり→`{kind:'Selected', name, result: NextMatchResult, roundCard: HomeRoundCard \| null}`（`finder.find`）。`roundCard` は、`NotInTable`（試合表なしを含む）でなければ、`finder.scheduleOf` の結果から表示ラウンドの予定（`entry`）・基準の種類（`baseKind`）・前後の移動先（`navigation`）を返す。`NotInTable` は `roundCard: null`。試合表なし→`hasMatchTable=false`（変更WF 202612041255。第3引数は既定値ありで、既存の呼び出しはそのまま動く） | なし | なし |
| `buildRound` | `(snapshot: EventSnapshot, pinnedRound: number \| null = null)` | `RoundView` | ヘッダー情報＋`roundCount`・`courtCount`（`snapshot.event.settings.courtCount`）・`isNotStarted`。試合表があれば `navigation`（基準＝`baseOfRound`）と、表示ラウンドの `overview`（`overviewBuilder.buildRound`。`isCurrent` は表示ラウンドが現在ラウンドのときだけ true）。試合表が無ければ `overview`・`navigation` は null（「試合表はまだ登録されていません」）。旧 `buildAll`（全ラウンドの `AllView`）を置き換えた（変更WF 202612041255） | なし | なし |
| `settlePins` | `(snapshot: EventSnapshot, selected: PlayerName \| null, pinned: PinnedRounds)` | `PinnedRounds` | `round` は現在ラウンド画面の基準、`home` は自分の試合の基準（選択なし・名前が試合表に無いときは null）で `settlePinnedRound` を適用し、固定表示が基準と同じになったとき・範囲外になったときに解除する（追従に戻す）。変化が無ければ入力と同じオブジェクトを返す | なし | なし |
| `buildPicker` | `(snapshot: EventSnapshot, selected: PlayerName \| null)` | `PickerView` | 名簿の全員（`roster.allNames()`。保存順＝試合表への初出順。欠席者を含む）を1つの一覧 `PickerName[]`（`{name: PlayerName; isSelected: boolean}`）にする。チームごとの塊は無い（変更WF 202612021415）。名簿が空なら `rosterEmpty=true`（「名簿が登録されていません」） | なし | なし |

- `HomeView`・`RoundView`・`PickerView` は読み取り専用の値（インターフェース）。`currentRound` の表示は `{kind:'NotStarted'} \| {kind:'Round', round, startTime}`。
- 型（変更WF 202612041255）: `RoundBaseKind = 'NextMatch' \| 'CurrentRound'`、`HomeRoundCard { baseKind: RoundBaseKind; entry: ParticipantRound; navigation: RoundNavigation }`、`RoundView extends HeaderInfo { roundCount: number; courtCount: number; isNotStarted: boolean; overview: RoundOverview \| null; navigation: RoundNavigation \| null }`。旧 `AllView`・`buildAll` は削除した（行列表の廃止。運営ページは `RoundOverviewBuilder.build` を直接使っており影響なし）。
- 非公開メソッド `baseOfRound(snapshot): number \| null`・`baseOfHome(snapshot, result): { round; kind } \| null`: 上記「基準ラウンドの決め方」の唯一の定義。
- `PickerView = { names: PickerName[]; rosterEmpty: boolean }`（変更WF 202612021415。旧 `{ teams: PickerTeam[]; rosterEmpty }` の `PickerTeam` は削除）。`buildHome` はコード変更なし（欠席者を選ぶと `result.upcoming` に `ParticipantRound.Absent` が入る。判定結果を素通しする。D-080）。
- 純粋（状態を持たない）。同じ入力に常に同じ出力。
- テスタビリティ: ドメインの実データ（実CSV行から作った試合表）を入力にして検証でき、モック不要。
- テスト観点（変更WF 202612041255）: `buildRound`（未開始＝ラウンド1・進行中・最終・固定なし／あり／基準と同じ固定・試合表なし・コート数＝設定値・`isCurrent` は現在ラウンドを表示しているときだけ true）、`buildHome` の `roundCard`（次の試合あり／なし・休憩の移動先〔Rest〕・欠席の移動先〔Absent〕・NotInTable・試合表なし・名前未選択は `NoSelection`）、`settlePins`（固定＝基準で解除・範囲外で丸め・選択なしで home は null・変化なしで同じ参照）、描画の基準と固定表示の整理の基準が一致すること、`buildHome` の既存の試験が変わらず通ること。

## `ParticipantSelection`

### 役割（具体）
- 入力: ページ起動時の保存済み選択名、利用者の名前選択。出力: 現在の選択名。
- 責務外: 名簿・試合表との照合（`ViewerHomeQuery`＋ドメイン）、保存の具体（`LocalStorageNameStore`）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `current` | `()` | `PlayerName \| null` | 現在の選択名（生成時に `store.load()` の結果で初期化。以降はメモリ値） | なし | なし |
| `select` | `(name: PlayerName)` | `{ persisted: boolean }` | メモリ値を更新し `store.save(name)` を呼ぶ。保存に失敗しても選択はメモリで有効（そのタブ内の間は表示が続く）。`persisted=false` の場合、画面は「この端末では選択を保存できません」を出せる | 端末内保存（ポート経由） | なし（ポートは例外を送出しない契約） |

- localStorage利用不可時の動作（phase7申し送りの決定。UC-002 AF-2）: 起動時は「名前未選択」。選択はそのタブのメモリ内でのみ有効で、リロードで失われる。サーバーへは一切書き込まない（UR-004）。

## ポート

| ポート | メソッド | 契約 |
|---|---|---|
| `VisibilityNotifier` | `start(onVisible: () => void): Unsubscribe` | 画面が非表示→表示に戻るたびに `onVisible` を呼ぶ。購読解除は戻り値の関数。例外を送出しない |
| `ParticipantNameStore` | `load(): PlayerName \| null` | 保存済みの選択名。未保存・利用不可・保存値が `PlayerName` として不正のときはnull。例外を送出しない |
| | `save(name: PlayerName): boolean` | 保存に成功すればtrue。容量超過・プライベートモード等で失敗ならfalse。例外を送出しない |

## 依存関係とレイヤー規則

- 依存先: ドメイン層（`EventRepository`・`EventChangeNotifier`・`EventSnapshot`・`NextMatchFinder`・`RoundOverviewBuilder`・`PlayerName`・`DataAccessError` 等）、共通の純粋関数（`Logger`）。
- 依存元: プレゼンテーション層（画面の関数群・`main`）。具象クラスの組み立ては `main` のみ。アプリケーション層の関数部分 `round-navigation.ts`（`resolveRoundNavigation`・`settlePinnedRound`）は、`ViewerHomeQuery` とプレゼンテーション層（`ViewerUiState`・`render-round-nav.ts`）から使われる（変更WF 202612041255）。
- 禁止: インフラ層・プレゼンテーション層・DOM・supabase-js・SheetJS・qrcode・admin-page への `import`。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | 同期状態管理／表示用データ組み立て／選択名保持の3責務を別クラスに分離。各クラスは「参加者の閲覧」という単一アクターのみ |
| O | 同期状態の追加は状態クラスの追加。表示ビューの追加は `ViewerHomeQuery` のメソッド追加（既存メソッドは不変。変更WF 202612041255 では `buildAll` を画面の廃止に伴って削除し、`buildHome` は引数の追加のみ、`buildRound`・`settlePins` を追加） |
| L | 各ポートの契約（例外を送出しない・null/falseで表す）を実装が守る前提を明記 |
| I | ポートは用途単位で最小（`VisibilityNotifier` は1メソッド、`ParticipantNameStore` は2メソッド）。フラグで用途を切り替えない |
| D | すべての外部アクセスをポート化し、コンストラクタで注入。`main` が具象を組み立てる |
| テスタビリティ | `ViewerHomeQuery` は純粋。`ViewerSyncService` は実サービス・実タイマーで試験（短い間隔を設定値で指定）。スタブ・ダミー不使用 |
| ユビキタス言語 | ubiquitous-language.md の `ViewerSyncService.refresh`・`ParticipantNameStore.save` と一致 |

---

## 練習機能の追加（変更WF 202612051511-practice-pairing。Step12 で差分設計から反映）

> 本章は変更WF 202612051511-practice-pairing の差分設計（delta-design-application.md 3章）を、実装の最終形（design-sync-log.md の DS-1〜DS-27 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/` に履歴として残す。

### 3. 閲覧: `application/viewer/practice/`

#### `PracticeViewerService`（`practice-viewer-service.ts`。「練習」タブの表示データの取得と保持）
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


