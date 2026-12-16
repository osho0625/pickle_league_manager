# インフラ層オブジェクト設計（共通）: shared-logic

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_infrastructure, 対象成果物: shared-logic）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 配置先（確定はphase10）: `src/infrastructure/`。型表記はTypeScript風。依存先ドメイン設計: object-design-shared-logic-domain.md。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。`src/` 配下にフォルダ制約なし。viewerのバンドルに運営用ライブラリ（SheetJS・qrcode）を混入させないため、これらに依存するコードは本層（共通）に置かない（layered-architecture.md shared-logic 節）。

## 設計方針

- 責務: ドメイン層が定義したポート（`EventRepository`・`MatchTableRepository`・`EventChangeNotifier`・`TeamReader`・`PracticeViewReader`）を、Supabaseの公開キー（RLSでSELECTのみ可能）で実装する。チームの範囲（変更WF 202612071524-team-mode-redesign）は、ポートの先頭引数 `TeamId`（形式検証済みの値だけ。M-8）で表し、RPC の `p_team_id`・テーブルの `team_id` 条件・Realtime のフィルタに渡す。DB行・JSONとドメインオブジェクトの変換はここで行い、ORM型・DB列名・supabase-jsの型をドメイン・アプリケーションへ持ち込まない（`DataAccessError` に変換する）。
- 接続と変換の分離（テスタビリティ）: 接続を伴うクラス（`SupabaseClientFactory`・各Repository・Notifier）と、純粋な変換・判定のクラス（`SnapshotMapper`・`SupabaseErrorTranslator`）を分ける。変換・判定は実サービスなしで単体テストできる。接続を伴うクラスは試験用Supabase環境の実サービスで試験する（スタブ・ダミーは作らない）。
- このクラス群は参加者の公開キーで動作する（ただし `SupabaseTeamChoiceReader` は運営ページのログイン画面だけが使う。運営のトークン付きRPCは admin-page 固有のインフラ層 `SupabaseAdminCommandGateway`・`SupabasePracticeCommandGateway`、開発者のRPCは dev-page 固有の `SupabaseDevGateway` が担当）。
- 使用するRPC・テーブルの契約は infra-interface-design.md（phase9）に定義する。本書は呼び出し側のクラス設計のみを定める（契約の要点: `get_snapshot(p_team_id text, p_event_id uuid)` が整合した読み取りを1回で返す。`get_team(p_team_id)`・`get_practice_view(p_team_id)` も公開の読み取り）。

### 設計時の考慮事項（拡張性）

| 観点 | 考慮内容 |
|---|---|
| (1) 仕様拡張 | バックエンドをSupabaseから別のものへ移行する場合は、本層の実装クラス3つとファクトリを差し替えるだけでよい（ポートは不変）。取得項目の追加は `SnapshotMapper` の変更に閉じる |
| (2) GoF | `SupabaseClientFactory` はFactory Method。`SupabaseEventChangeNotifier` はObserver（ポートに対するリスナー登録）。Adapter（Supabaseの応答→ドメイン）として `SnapshotMapper` を位置づける |

## クラス一覧

| クラス | 責務（1文） | 実装するポート／種別 | 依存（コンストラクタ引数） |
|---|---|---|---|
| `SupabaseClientFactory` | 公開URL・公開キーのみで supabase-js クライアントを生成し、秘密キーの混入を拒否する | 生成 | なし（静的メソッド） |
| `SupabaseEventRepository` | チームの現在イベント・指定イベントの整合した読み取りとイベント一覧の取得 | `EventRepository` | `client: SupabaseClient`、`mapper: SnapshotMapper`、`translator: SupabaseErrorTranslator`、`options: {requestTimeoutMs: number}` |
| `SupabaseMatchTableRepository` | 試合表のみの読み取り | `MatchTableRepository` | 同上 |
| `SupabaseTeamReader`（`supabase-team-reader.ts`。新規） | チームの存在確認とモード・版数の読み取り（`get_team`）。公開ページのチーム決定・同期の起点 | `TeamReader` | `client`、`translator`、`options: {requestTimeoutMs}` |
| `SupabaseTeamChoiceReader`（`supabase-team-choice-reader.ts`。変更WF 202612111000 で新規。運営ページだけが使う） | ログイン画面の選択肢のためのチームの一覧の読み取り（`list_team_choices`） | `TeamChoiceReader` | `client`、`translator`、`options: {requestTimeoutMs}` |
| `SupabasePracticeViewReader`（`supabase-practice-view-reader.ts`。新規） | 公開用の練習データ（今日の試合・名簿・全期間の成績）の読み取り（`get_practice_view`） | `PracticeViewReader`（`src/domain/ports/`） | 同上 |
| `SupabaseEventChangeNotifier` | チームのイベント・現在イベント・モード・練習の変更をRealtimeで購読し、ChangeSignalと接続状態をリスナーへ通知する | `EventChangeNotifier` | `client: SupabaseClient`、`options: {channelName: string}` |
| `SnapshotMapper` | `get_snapshot` のJSONおよび一覧行を、ドメインオブジェクトへ変換・検証する（純粋。`team_id` は読み飛ばす） | 変換 | なし |
| `practice-row-mapper.ts`（新規。純粋な関数群） | 公開用の練習データの行単位の変換（性別コード・点数・試合の4名・成績の行）。閲覧バンドルに運営のコードを入れないため、運営側の `practice-state-mapper.ts` とは別に持つ（DS-89） | 変換 | なし |
| `SupabaseErrorTranslator` | supabase-js・fetch由来のエラーを `DataAccessError` に分類する（純粋） | 変換 | なし |

## 各クラスの設計

### `SupabaseClientFactory`

- 役割: ブラウザに置いてよい情報（URLと公開キー）だけでクライアントを作る入口。誤って秘密キー（`sb_secret_...`・`service_role` のJWT）をビルドに混入させた場合に、起動時に失敗させる（UR-022・UC-039の実行時防御）。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `create`（静的） | `config: SupabaseConnectionConfig`（`url: string`、`publishableKey: string`） | `SupabaseClient` | (1)URLが `https://` で始まる（または `127.0.0.1`・`localhost` の `http://`。CI の使い捨てローカル Supabase 用。それ以外の `http://`・`127.0.0.1.example.com` のようなホストは拒否。DS-106）ことを検証。(2)`publishableKey` が `sb_publishable_` で始まることを検証。`sb_secret_` で始まる、またはJWT形式で `role` が `service_role` のものは拒否。旧形式 `anon` のJWTは警告ログのうえ許可（移行期間の互換。2027年初頭の非推奨に備え `sb_publishable_` を既定とする。AI判断）。(3)`createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}})` で生成する。Authは使わないため認証関連機能を無効化する（system-requirements.md 4.1） | `console` への警告ログ（旧形式キー時のみ） | `ConfigurationError`（検証失敗。メッセージに値そのものを含めない） |

- `ConfigurationError`: 共通の純粋関数（`src/shared`。function-spec-shared-logic.md）で定義する例外（`Error` 継承）。`readConnectionConfig` と本ファクトリが送出し、起動処理（main）がユーザー向けの「設定エラー」画面へ変換する。
- 技術的実装情報: 下記共通表を参照。

### `SupabaseEventRepository`

- 役割: `EventRepository` の具象。整合した読み取りは `get_snapshot` RPC 1回で行う。
- 実装するポートの全メソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `loadCurrent` | `(team: TeamId)` | `Promise<EventSnapshot \| null>` | `client.rpc('get_snapshot', {p_team_id: team.value})` を実行し（現在イベントを指すときは `p_event_id` のキーを送らない）、`mapper.toSnapshot(json)` で変換。`current_event_id` がnull（未選択）ならnull | 読み取りのみ（ネットワークI/O） | `DataAccessError`（通信・タイムアウト・停止・形式不正） |
| `loadById` | `(team: TeamId, id: EventId)` | `Promise<EventSnapshot \| null>` | `rpc('get_snapshot', {p_team_id: team.value, p_event_id: id.value})`。該当イベント、またはチームが違うイベントなら `event` がnullのJSONが返りnull | 同上 | 同上 |
| `listSummaries` | `(team: TeamId)` | `Promise<EventSummary[]>` | `from('events').select('id,name,updated_at,matches_updated_at,round_count').eq('team_id', team.value).order('created_at', {ascending: false})` と `from('app_state').select('current_event_id').eq('team_id', team.value).single()`（`app_state` はチームごとに1行になったため `team_id` の絞り込みが必須）の2つを並行実行し、`mapper.toSummaries` で結合 | 同上 | 同上 |

- エラー処理: すべての呼び出しに `AbortSignal.timeout(requestTimeoutMs)`（既定10000ms。設定値）を付け、`{data, error}` の `error` と例外を `translator.translate` へ渡して `DataAccessError` を送出する。リトライはここでは行わない（再試行の方針はアプリケーション層 `ViewerSyncService` が持つ。責務の重複を避ける）。

### `SupabaseMatchTableRepository`

- 役割: `MatchTableRepository.findByEventId(team, eventId)`。`get_snapshot(team, eventId)` を呼び、`mapper.toMatchTable(json)`（試合表が無ければnull）を返す。エラー処理・タイムアウトは `SupabaseEventRepository` と同じ。
- AI判断: 専用のRPCを設けず `get_snapshot` を共用する。理由: 取込上書き直前の1回限りの用途であり、RPCを増やすとRLS・権限の確認対象が増える（YAGNI・セキュリティ面の安全側）。

### `SupabaseEventChangeNotifier`

- 役割: `EventChangeNotifier` の具象。Realtime（Postgres Changes）で、**指定したチームの** `events`（INSERT/UPDATE）と `app_state`（UPDATE）を1つのチャンネルで購読する（フィルタ `team_id=eq.<チームID>`。チャンネル名は `pickle-changes-<teamId>`。`<チームID>` は `TeamId.tryCreate` を通った値だけ）。DELETEは購読しない（RLSがDELETEに適用されないため。tech-investigation/supabase-free-tier-and-realtime.md）。`matches`・`roster_members` は購読しない（revision方式。1回の操作につき通知を1件に抑える）。
- 実装するポートの全メソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `start` | `(team: TeamId, listener: EventChangeListener)` | `Unsubscribe` | チームのチャンネルを作成し、`events` の変更を `ChangeSignal{kind:'EventUpdated', eventId, revision}`、`app_state` の変更を `ChangeSignal{kind:'CurrentEventChanged', eventId}`・`{kind:'ModeChanged'}`（`app_state` の UPDATE ごとに、`mode` が文字列または null〔未選択〕として読めれば出す。モードの値は載せず、受け側が `get_team` で取り直す。DS-66・DS-112）・`{kind:'PracticeChanged', practiceRevision}`（`practice_revision` が前回見た値より増えたときだけ。初回は基準値を覚えるだけ）へ変換して `listener.onChange` に渡す。「読み取り不能」（警告）と「変化なし」（`NO_SIGNAL`。警告しない）を区別する（DS-110）。`subscribe` のステータスを `SUBSCRIBED`→`Connected`、`CHANNEL_ERROR`/`TIMED_OUT`/`CLOSED`→`Disconnected`、購読要求中→`Connecting` に対応させて `listener.onConnectionChange` に渡す。戻り値の関数は `client.removeChannel` で購読を解除する | WebSocket接続・購読 | なし（接続失敗は `Disconnected` の通知で表す。Promiseを返さない） |
| `connectionState` | `()` | `ConnectionState` | 直近の通知状態を返す（初期値 `Connecting`） | なし | なし |

- 再接続: supabase-js（realtime-js）の自動再接続に委ねる。再接続でも `Connected` が再通知される前提で、状態を二重管理しない。スマホのバックグラウンド復帰時に再接続されない場合に備え、アプリケーション層が画面復帰時の再取得とポーリングで補う（UR-006）。**実機（iOS Safari・Android Chrome）での再接続挙動は実装WFで確認する**（handover-notes.md D・user-requirements.md 4の#4）。
- ペイロード: 通知の `new` から `id`・`revision`・`current_event_id`・`mode`・`practice_revision` のみを読む。表示データには使わない。`app_state` の UPDATE の `old` には主キー（`team_id`）しか入らないため、種別の判別は、通知する側が直前に見た版数を保持して新しい値と比較して行う（I-14。U-4）。再取得の要否の最終判定は受け側が `get_team` の再取得結果で行う。import RPC は events を1回だけ更新するようにして通知を1件にした（DS-109）。

### `SnapshotMapper`（純粋）

| メソッド | 引数 | 戻り値 | 処理概要 | 例外 |
|---|---|---|---|---|
| `toSnapshot` | `(json: unknown)` | `EventSnapshot \| null` | `get_snapshot` のJSON（契約は infra-interface-design.md 2.5。`team_id` は読み飛ばす。`api_version` は 1 のまま）を検証して `Event.restore`・`MatchTable.create` へ変換。`event` がnullならnull。試合配列が空なら `matchTable=null` | `DataAccessError(kind: 'Unexpected')`（形式不正・ドメイン不整合。原因を `cause` に保持） |
| `toMatchTable` | `(json: unknown)` | `MatchTable \| null` | 上記の試合表部分のみ | 同上 |
| `toSummaries` | `(rows: unknown, currentEventId: string \| null)` | `EventSummary[]` | 一覧行を変換し、現在イベントに `isCurrent=true` | 同上 |

- 変換ルール（DB→ドメイン。逆方向は admin 側ゲートウェイが担う）: `start_time`（`HH:MM:SS`）→`TimeOfDay.parse`、`updated_at`・`matches_updated_at`（ISO8601）→`Date`、`slots`（長さ4の配列。null=OPEN）→`Slot`4つ→`Pair`2つ→`Match`、`current_round`（整数）→`CurrentRound.of(n, round_count)`。詳細な対応表は infra-interface-design.md 4.2。
- `toRoster`（非公開。変更WF 202612021415）: `roster.members`（文字列配列）と `roster.absent`（`{name, from_round}` の配列。無ければ空）があれば `Roster.of(members, absent)`（`AbsentEntry.of(PlayerName.of(name), RoundNumber.of(from_round))`）。`members` が無い旧形のときは `Roster.fromStoredTeams(team1, team2)`（欠席者なし。チームの区別は捨てる）。型不正・欠席者が members に無い・`from_round` が 1〜30 の整数でない場合は `DataAccessError(Unexpected)`。`api_version` は 1 のまま。

### `SupabaseErrorTranslator`（純粋）

| メソッド | 引数 | 戻り値 | 処理概要 |
|---|---|---|---|
| `translate` | `(cause: unknown, context: string)` | `DataAccessError` | 業務コード（`TOKEN_INVALID`・`TEAM_NOT_FOUND`・`NOT_FOUND` ほか。`{ok:false, code}` の応答）は**扱わない**（運営は `AdminRpcResultMapper`、開発者は `DevRpcResultMapper`、公開は `get_team` の `team: null` で処理する。変更しない）。分類: `AbortError`/`TimeoutError`→`Timeout`。HTTPステータス503・502・504、PostgRESTのスキーマキャッシュ未準備→`ServiceUnavailable`。ネットワーク失敗（`TypeError: Failed to fetch`・ステータス0）→`Communication`。それ以外→`Unexpected`。メッセージは日本語の汎用文言のみ（内部コード・スタックをユーザーへ出さない。system-requirements.md 6.4）。詳細は `console.error` にログ（キー・PINは出力しない） |

## 技術的実装情報（外部ライブラリ・外部サービス連携）

| カテゴリ | 内容 |
|---|---|
| 外部ライブラリ使用方法 | `@supabase/supabase-js` v2系。`createClient`、`rpc`、`from().select()`、`channel().on('postgres_changes', ...).subscribe(statusCallback)`、`removeChannel` を使用。バージョンは `package.json` で固定し、更新は検証後 |
| API呼び出し手順 | 読み取りは公開キー（`sb_publishable_...`）で `get_snapshot`（RPC）と `events`・`app_state` のSELECT。書き込みは本層では行わない |
| エラーハンドリング方針 | `{data, error}` と例外をまとめて `SupabaseErrorTranslator` で分類し `DataAccessError` に変換。リトライは上位（`ViewerSyncService`）が実施 |
| タイムアウト | 1リクエスト10秒（設定値 `requestTimeoutMs`）。Realtimeはライブラリ既定 |
| 設定値・定数 | URL・公開キーは `VITE_SUPABASE_URL`・`VITE_SUPABASE_PUBLISHABLE_KEY`（dev-environment.md 7章）。チャンネル名 `pickle-changes-<teamId>`（`options.channelName` は接頭辞 `pickle-changes`）。ローカル接続の `http://` は `127.0.0.1`・`localhost` のみ許可（CI の使い捨て Supabase 用。DS-106。`isAllowedUrl`）。 |
| 技術調査結果 | 公開キーはブラウザ露出前提でRLSの範囲にのみ届く／Realtimeの上限（Free: 同時接続200・メッセージ200万/月）に対し本件は約50接続で余裕あり／DELETEにはRLSが適用されないため購読しない／スマホのバックグラウンドで切断され得る（tech-investigation/supabase-free-tier-and-realtime.md、admin-pin-protection.md） |
| 参考ドキュメント（URL） | https://supabase.com/docs/guides/api/api-keys 、 https://supabase.com/docs/guides/realtime/postgres-changes 、 https://supabase.com/docs/guides/realtime/limits 、 https://supabase.com/docs/guides/database/functions （企画WF tech-investigation で参照済み） |
| 未確認事項 | supabase-js の `abortSignal` 指定方法とRealtimeの再接続の詳細はこの環境の公式ページで確認していない。実装WFで確認する |

## 依存関係とレイヤー規則

- 依存先: ドメイン層（ポート・値オブジェクト・`DataAccessError`）、共通の純粋関数（ログ）、supabase-js（本層のみ）。
- 依存元: 各SPAの `main`（コンポジションルート）だけが本層の具象クラスを生成する。アプリケーション層・プレゼンテーション層は具象クラスを知らない。
- 禁止: ドメイン・アプリケーション層からの本層への `import`。viewer/admin 固有コードへの依存。SheetJS・qrcodeへの依存。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S（単一責任） | 接続・読み取り（Repository）、購読（Notifier）、変換（Mapper）、エラー分類（Translator）、生成（Factory）に分離。各クラスの変更理由は1つ |
| O | 取得項目の追加は `SnapshotMapper`、別バックエンドは実装クラスの追加で対応 |
| L | 各Repositoryはポートの契約（失敗は `DataAccessError`、未存在はnull）を守る |
| I | ポートは利用単位で分かれている（Repository／Notifier）。ファクトリ初期化の事前呼び出しをクライアントに強制しない |
| D | 上位（ドメイン・アプリ）はポートに依存。具象は `main` でコンストラクタ注入 |
| テスタビリティ | 変換（Mapper）・分類（Translator）は純粋で単体テスト可。接続クラスは試験用Supabase環境の実サービスで試験（ダミー・スタブ不使用。layered-architecture.md 試験方針） |
| 外部連携の記載 | 技術調査結果・参考ドキュメントURLを上表に記載（URL 4件） |

## 実装WFでの設計同期の履歴（以下の各節）

> チーム対応（変更WF 202612071524-team-mode-redesign）の注記: 以下の各節は当時の実装の記録（履歴）である。リポジトリ・通知の署名（先頭引数 TeamId・start(team, listener)）・get_snapshot の引数（p_team_id の追加）・練習会の読み取り（SupabasePracticeSessionRepository・PracticeSessionMapper）は、本書の上の各表と末尾の「練習（チーム対応後）」章のとおり置換済みである。現行の仕様はそちらを正とする。

## 実装WFでの設計同期（2026-12-01。すべて軽微。ユーザーの事前承認指示によりAIが安全側で判断）

| # | 対象 | 内容 | 理由 |
|---|---|---|---|
| 1 | `SupabaseClientFactory.create` | `createClient` の `db.retry` を `false` にする | supabase-js 2.119 は読み取り（GET）を 502/503 等で自動リトライする既定がある。本書「リトライはここでは行わない（上位が持つ）」と infra-interface-design.md 3.3 を守るため |
| 2 | 補助ファイル | `json-reader.ts`（型検証関数 `asRecord`・`asArray`・`asString`・`asNullableString`・`asInteger`・`asDate`・`asNullableDate` と `FormatError`）と `read-query.ts`（`executeReadQuery`・`QueryResponse`）を `supabase/` に追加 | `SnapshotMapper` を200行以内に保つ分割と、2つのリポジトリで同じ「タイムアウト付き1回実行＋失敗変換」を重複させないため。公開クラスの責務・メソッドは変えていない |
| 3 | `SupabaseEventRepository` / `SupabaseMatchTableRepository` | タイムアウトは `AbortSignal.timeout(requestTimeoutMs)` を `.abortSignal(signal)` で渡す。`listSummaries` の `app_state` 取得は型の都合で `select → abortSignal → single` の順に呼ぶ | supabase-js の型（`single()` の戻りに `abortSignal` が無い）。infra-interface-design.md 5.3 の未確認事項6（abortSignal の指定方法）を解消 |
| 4 | `SupabaseErrorTranslator.translate` | 失敗の原因として、Error のほか `message`・`code`・`hint`・`status` を持つオブジェクト（PostgREST の失敗）を受ける。`PGRST000`・`PGRST001`・`PGRST002` も `ServiceUnavailable`。タイムアウト判定は `AbortError`/`TimeoutError` の名前、`AbortError:` で始まるメッセージ、「aborted」を含むヒントのいずれか | postgrest-js は失敗を例外ではなくエラー値（`message: "AbortError: ..."`、status 0）で返すため |
| 5 | `SupabaseEventChangeNotifier.start` | 購読は同時に1つ。再度 `start` すると前の購読を解除する。解除後の `connectionState()` は `Disconnected`。通知の内容が読めない場合は警告ログを出して無視する | 設計は単一購読を前提としつつ明記が無かったため |
| 6 | `SnapshotMapper` | `api_version` が1以外なら `DataAccessError(Unexpected)`。`start_time` は `HH:MM` も許容（ドメインの `TimeOfDay.parse` の仕様） | infra-interface-design.md 2.5 の互換規定に従う |
| 7 | `SnapshotMapper.toRoster`（変更WF 202612021415） | 新形（`members`・`absent`）と旧形（`team1`・`team2`）の両方を読む（上の変換ルール）。詳細: delta-design-application-infra.md 変更対象3 | 名簿を1つの一覧＋欠席者へ変更したため。旧形のままの DB・試験用データも読める（互換） |

---

## 練習・チームの読み取り（チーム対応後。変更WF 202612071524-team-mode-redesign で作り替え）

> 変更WF 202612051511-practice-pairing で追加した `SupabasePracticeSessionRepository`（`list_practice_sessions`・`get_practice_session`・`get_practice_records` の呼び出し）と `PracticeSessionMapper` は廃止した（練習会の廃止・RPC の削除）。後継は `SupabasePracticeViewReader`（公開）と運営側の `SupabasePracticeStateReader`（object-design-admin-page-infrastructure.md）。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/`（delta-object-design.md 4章）に履歴として残す。RPC 名は閲覧バンドルの検査（`check:dist`）に掛からない `get_team`・`get_practice_view`・`get_snapshot` だけを使い、運営の書き込み RPC 名（`admin_*`・`practice_*` の書き込み）を閲覧バンドルに含めない。

### `SupabaseTeamReader`（`supabase-team-reader.ts`）— `TeamReader` の実装
- `constructor(client: SupabaseClient, translator: SupabaseErrorTranslator, options: { requestTimeoutMs: number })`
- `find(id: TeamId): Promise<TeamSummary | null>`: `client.rpc('get_team', { p_team_id: id.value })` を `executeReadQuery` で実行し、`toTeamSummary(data)`（純粋な変換。公開）で変換する。応答の `team` が null（存在しない・削除済み）なら null。`team` が `{ id, displayName, mode, currentEventId, revision, practiceRevision }` に読めなければ `DataAccessError('Unexpected')`。`mode` は `DisplayMode.fromServer`（`practice`・`match`・未選択）。通信失敗は `DataAccessError`（reject）。
- 設計判断（D-T14）: `teams` は匿名に直接 SELECT させず、`get_team`（SECURITY DEFINER）だけを公開する。チームIDは秘密ではない（公開ページの URL・QR に載る）。`teams` の直接読み取りを作らない。チームの一覧は、返す列をチームIDと表示名に固定した専用の `list_team_choices` だけで返す（下の `SupabaseTeamChoiceReader`。変更WF 202612111000）。

### `SupabaseTeamChoiceReader`（`supabase-team-choice-reader.ts`）— `TeamChoiceReader` の実装（変更WF 202612111000）
- `constructor(client: SupabaseClient, translator: SupabaseErrorTranslator, options: { requestTimeoutMs: number })`
- `list(): Promise<readonly Team[]>`: `client.rpc('list_team_choices')` を `executeReadQuery`（タイムアウトは `requestTimeoutMs`）で1回実行し、`toTeamChoices(data: unknown)`（純粋な変換。公開）で `Team`（`TeamId.tryCreate`・`TeamDisplayName.create` で写す）の配列にする。応答は `{ ok: true, teams: [{ id, display_name }] }`。並びはサーバーのまま（作成日時の昇順）で、0件は空の配列。
- 失敗: `ok` が true でない・`teams` が配列でない・要素の `id`／`display_name` が形式不正のときは `FormatError` を `DataAccessError('Unexpected')`（原因に `FormatError`）に包む。1件でも不正なら全体を失敗にする（部分的な一覧は誤った選択につながるため）。通信・タイムアウトの失敗は `DataAccessError`（reject）。
- 運営ページだけが使う。閲覧ページの配信物には含めない（RPC 名 `list_team_choices` と元ファイル名は `check:dist` の禁止対象）。
### `SupabasePracticeViewReader`（`supabase-practice-view-reader.ts`）— `PracticeViewReader` の実装
- `constructor`: `SupabaseTeamReader` と同じ形。`read(team: TeamId): Promise<PracticeView>`: `client.rpc('get_practice_view', { p_team_id: team.value })` → `toPracticeView(data)`（純粋な変換。公開）。応答 `{ ok: true, api_version: 1, today, members, current_round, today_rounds, standings }`（DS-16・DS-17）。`ok: false`（`NOT_FOUND`）は `DataAccessError`。`PracticeView` は `today: PlayDate`・`members[{name, gender, participating}]`・`currentRound`・`todayRounds`・`standings`（`PlayerStanding`。`draws` を含む。サーバーが全期間で集計）。**今日（JST）の試合の4名は名前のスナップショット**で、名簿から外れた人の名前も残る。範囲外の点数など不正な行は変換で例外にし（閲覧は全体を失敗にする。運営側の写し込みは未入力扱いにする点が違う。DS-89）、`DataAccessError('Unexpected')` に包む。
- 変換の部品は `practice-row-mapper.ts`（`genderOfCode`・`matchResultOfRow`・`matchNamesOfRow`・`standingOfRow`）に置き、閲覧バンドルだけが使う（運営側の `practice-state-mapper.ts` は同じ変換を自前で持つ。閲覧バンドルに運営のコードを入れない）。

### ポートの署名の追従（再掲）
- `SupabaseEventRepository`: `loadCurrent(team)`・`loadById(team, id)`・`listSummaries(team)`（上の表）。`SupabaseMatchTableRepository`: `findByEventId(team, eventId)`。`SupabaseEventChangeNotifier`: `start(team, listener)`（上の表）。
- 変更しないもの: `SupabaseClientFactory`（ローカル接続の `http://` 許可を除く）・`read-query.ts`・`json-reader.ts`・`SupabaseErrorTranslator`。