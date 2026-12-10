# インフラ層オブジェクト設計（運営固有）: admin-page

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_infrastructure, 対象成果物: admin-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 配置先（確定はphase10）: `src/infrastructure/admin/`（変更WF 202612071524-team-mode-redesign でトークン認可・練習のサーバー保存・端末の未送信キュー/写しの実装を反映）。依存先: アプリケーション層のポート（object-design-admin-page-application.md）、ドメイン層、共通インフラ層（`SupabaseErrorTranslator`）。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）、`admin/index.html` エントリ。**SheetJS は運営ページでのみ動的 import する**（閲覧ページのバンドルへ混入させない。dev-environment.md 5章: `vendor/sheetjs/xlsx.mini.min.js`）。

## 設計方針

- 責務: トークン付きRPCの呼び出し（運営操作・練習）、localStorageでのトークン・未送信キュー・練習の写しの保持、旧キーの削除、SheetJSによるCSV/xlsx解析（Shift_JIS再読込を含む）。supabase-js・SheetJS・Web Storageに直接触れるのはこの層だけ。
- 接続と変換の分離: 接続を伴うクラス（`SupabaseAdminCommandGateway`・`SupabasePracticeCommandGateway`・`SupabasePracticeStateReader`・`SheetJsMatchTableFileParser` のSheetJS呼び出し部分・`LocalStorage*`）と、純粋な変換・判定のクラス（`AdminRpcPayloadSerializer`・`AdminRpcResultMapper`・`PracticeRpcSerializer`・`PracticeRpcResultMapper`・`practice-state-mapper`・`ImportTextDecoder`・`ImportHeaderResolver`）を分ける。変換・判定は外部サービスなしで単体試験できる。
- エラー: supabase-jsのエラーはユーザー向けの分類（トークン無効・PIN無効・ロック中・通信エラー）に変換してアプリケーション層へ返す（system-requirements.md 6.4）。ゲートウェイは例外を送出せず `GatewayResult` で返す（ポート契約）。
- PIN・トークン: ログ・例外メッセージ・エラーの `cause` に含めない（UR-022）。`redactSecrets` を通したメッセージのみをログに出す。
- 設計時の考慮事項: (1)仕様拡張: 取込形式の追加は `MatchTableFileParser` の実装追加で対応。操作の追加は RPC＋ゲートウェイメソッドの追加。(2)GoF: ファイル解析は Adapter（SheetJSの出力を共通の行配列へ正規化）／Strategy（差し替え可能なパーサー）。

## クラス一覧

| クラス | 責務（1文） | 実装するポート／種別 | 依存（コンストラクタ引数） |
|---|---|---|---|
| `SupabaseAdminCommandGateway` | トークン付きRPC（ログイン・ログアウト・モード・交流戦の運営操作）を呼び出し、結果を `GatewayResult` で返す | `AdminCommandGateway` | `client: SupabaseClient`、`serializer`、`resultMapper`、`translator: SupabaseErrorTranslator`、`logger`、`options: {requestTimeoutMs: number}` |
| `AdminRpcPayloadSerializer` | ドメインオブジェクトをRPC引数のJSONへ変換する（純粋） | 変換 | なし |
| `AdminRpcResultMapper` | RPCの戻り（jsonb）を `GatewayResult` に変換・検証する（純粋） | 変換 | なし |
| `LocalStorageAdminTokenStore`（`local-storage-admin-token-store.ts`） | ログインの鍵（トークン）とチームIDを localStorage に保持する（PIN は保存しない） | `AdminTokenStore` | `storage: Storage \| null`、`logger` |
| `LocalStorageBottomScreenMemory`（`local-storage-bottom-screen-memory.ts`。新規。変更WF 202612081030） | タブ（練習・交流戦）ごとに最後に開いていた下部画面の名前を、チームごとに localStorage に保持する（画面名だけ。PIN・トークン・入力途中の文字・スクロール位置は保存しない） | `BottomScreenMemory` | `storage: Storage \| null`、`logger` |
| `LegacyStorageCleaner`（`legacy-storage-cleaner.ts`。運営版） | 起動時に旧データ（sessionStorage の旧PIN・localStorage の旧練習会）を読まずに削除する | なし（`main` が `AdminSession.restore()` より前に1回呼ぶ） | `local: Storage \| null`、`session: Storage \| null`、`logger` |
| `SupabasePracticeCommandGateway`・`PracticeRpcTransport`・`PracticeRpcSerializer`・`PracticeRpcResultMapper` | 練習の書き込みRPC（11本）をトークン付きで呼び出し、結果を `GatewayResult` で返す | `PracticeCommandGateway` | 下記「練習」章 |
| `SupabasePracticeStateReader`・`practice-state-mapper` | 運営の練習の状態（名簿・今日のラウンド・全期間の成績）を読み、`PracticeState` へ変換する | `PracticeStateReader` | 下記「練習」章 |
| `LocalStoragePracticeQueueStore`・`LocalStoragePracticeStateCache`・`BrowserConnectivityMonitor` | 未送信キュー・練習の状態の写し・オンライン検知 | `PracticeQueueStore`・`PracticeStateCache`・`ConnectivityMonitor` | 下記「練習」章 |
| `SheetJsMatchTableFileParser` | CSV/xlsxを共通の行配列へ解析する | `MatchTableFileParser` | `loadSheetJs: () => Promise<SheetJsModule>`（動的import）、`decoder: ImportTextDecoder`、`headerResolver: ImportHeaderResolver`、`options: {maxBytes: number}`、`logger` |
| `ImportTextDecoder` | CSVのバイト列をUTF-8、だめならShift_JISで文字列化する（純粋） | 変換 | なし（`TextDecoder` は標準API） |
| `ImportHeaderResolver` | ヘッダー行から必須4列の位置を決める（純粋） | 変換 | なし |

## `SupabaseAdminCommandGateway`

- 役割: `AdminCommandGateway` の具象。各メソッドは `client.rpc('<関数名>', <引数>)` を1回呼ぶ。RPCの引数・戻り値・エラーコードの契約は infra-interface-design.md 1章に定義する。
- 呼び出し規約: ログイン（`team_login`）以外のRPCは先頭引数に `p_token` を取る（`admin_*`・`team_logout`。引数名に禁止語〔`admin_pin`・`dev_pin` など〕を含めない。D-T13）。サービス層から渡された `token` を引数に入れる以外にトークンを扱わない。`team_login` は `p_team_id`・`p_pin` を取り、PINはこの1か所だけで扱う。タイムアウトは `AbortSignal.timeout(requestTimeoutMs)`（既定15000ms。bcrypt検証を含むため読み取りより長く設定。AI判断）。
- メソッドとRPCの対応（全13メソッド。変更WF 202612071524-team-mode-redesign で `verifyPin` を `login` に置換、`logout`・`setMode` を追加、`renameSlot` を削除し、全メソッドの第1引数を `token` にした。引数・戻りの詳細は infra-interface-design.md）。サーバーの旧RPC（`admin_verify_pin`・`admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot`・`admin_rename_slot` ほか）はチーム対応で DB からも削除した（後方互換なし）。ゲートウェイのメソッドは13、呼ぶ RPC は13種:

| メソッド | 呼び出すRPC | 渡す引数（ドメイン→JSON） | 結果の変換 |
|---|---|---|---|
| `login(teamId, pin)` | `team_login` | `p_team_id`、`p_pin` | `{ token, teamId, displayName, mode }`（`pickLogin`。ゲートウェイファイル内の非公開関数）。失敗は `PIN_INVALID`（残り回数なし）・`LOCKED`・`VALIDATION` |
| `logout(token)` | `team_logout` | `p_token` | `ok` |
| `setMode(token, mode)` | `admin_set_mode` | `p_token`、`p_mode`（`practice`・`match`） | `ok` |
| `createEvent(token, eventId, name)` | `admin_create_event` | `p_event_id`、`p_name` | `ok` |
| `setCurrentEvent(token, eventId)` | `admin_set_current_event` | `p_event_id` | `ok` |
| `updateEventSettings(token, event)` | `admin_update_event_settings` | `p_event_id`、`p_name`、`p_team1_name`、`p_team2_name`、`p_start_time`（`HH:MM`）、`p_match_minutes`、`p_court_count` | `ok` |
| `setCurrentRound(token, eventId, round)` | `admin_set_current_round` | `p_event_id`、`p_round`（0=未開始） | `ok` |
| `importMatchTable(token, eventId, table, roster)` | `admin_import_match_table` | `p_event_id`、`p_matches`（`serializer.matches(table)`）、`p_roster`（`roster === null` なら**引数のキーを送らない**〔省略。DB の既定値 NULL が使われる〕、指定があれば `serializer.roster(roster)` ＝ `{ members, absent: [{ name, from_round }] }``） | `{ roundCount, currentRoundReset, rosterCount }` |
| `openSlotFromRound(token, eventId, ref)` | `admin_open_slot_from_round` | `p_event_id`、`p_round`、`p_court`、`p_position` | `{ name, slots, previousAbsentFromRound }` |
| `restoreOpenSlots(token, eventId, name, slots, previousAbsentFromRound)` | `admin_restore_open_slots` | `p_event_id`、`p_name`、`p_slots`（`[{ round, court, position }]`）、`p_previous_absent_from_round`（整数または null）` | `{ restoredCount, skippedCount }` |
| `assignRestPlayer(token, eventId, ref, name)` | `admin_assign_rest_player` | 同上＋`p_name` | `ok` |
| `renameMember(token, eventId, ref, name, scope)` | `admin_rename_member` | `p_event_id`、`p_round`、`p_court`、`p_position`、`p_name`、`p_scope`（`SLOT`・`FROM_ROUND`・`ALL`） | `{ name, newName, scope, slots, previousAbsentFromRound, rosterAdded, rosterRemovedIndex, absenceRecorded }`（`name` は旧名。変更なし・起点が OPEN は null。形式不正は `UNEXPECTED`） |
| `restoreRenameMember(token, eventId, request)` | `admin_restore_rename_member` | `p_event_id`、`p_old_name`、`p_new_name`、`p_slots`（`[{ round, court, position }]`）、`p_scope`、`p_previous_absent_from_round`（整数または null）、`p_roster_added`、`p_roster_removed_index`（整数または null） | `{ restoredCount, skippedCount, rosterRestored }` |

- 処理の共通手順: (1)引数を `serializer` で変換→(2)`client.rpc(...)` 実行→(3)`error` あり（HTTP/通信）なら `translator.translate` の `DataAccessError.kind` を `COMMUNICATION`（Communication）・`TIMEOUT`（Timeout）・`SERVICE_UNAVAILABLE`（ServiceUnavailable）・`UNEXPECTED`（その他）の `GatewayResult` に変換→(4)`error` なしなら `resultMapper.toResult(data)`。想定外の例外も捕捉して `UNEXPECTED`。
- 書き込み結果が不明になる場合（タイムアウト・通信断）: 書き込みが実行済みかどうか分からない。呼び出し側（プレゼンテーション層）は、通信系エラーのあと必ず `AdminWorkspace.reload()` で最新を再取得してから再操作させる。各RPCは同じ操作の再送で結果が変わらない（冪等）ように設計する（infra-interface-design.md 1.1）。

## `AdminRpcPayloadSerializer`（純粋）

| メソッド | 引数 | 戻り値 | 処理 |
|---|---|---|---|
| `matches` | `(table: MatchTable)` | `{round: number; court: string; slots: (string \| null)[]}[]` | 各 `Match` を `{round: 数値, court: 'A'〜'F', slots: [pair1の2枠, pair2の2枠]}` に変換。OPEN枠は `null`。ラウンド・コート順 |
| `roster` | `(roster: Roster)` | `{members: string[]; absent: {name: string; from_round: number}[]}` | 名簿（保存順）と欠席者（名前と開始ラウンド）。`admin_import_match_table` の `p_roster` 用（変更WF 202612021415。旧 `{team1, team2}` を置換。`AbsentPayload { name; from_round }` の型も公開） |
| `event` | `(event: Event)` | 設定保存RPC用のフラットな引数 | `startTime` は `HH:MM` 形式 |

- 逆方向（DB→ドメイン）は共通インフラ層 `SnapshotMapper`。この2つのJSON形式は infra-interface-design.md 2.5・4.2 で同一に定義し、往復で同じ試合表になることを試験する（Undoの復元がここに依存する）。

## `AdminRpcResultMapper`（純粋）

- `toResult<T>(data: unknown, pick: (data) => T): GatewayResult<T>`: RPCの戻りjsonbが `{ok: true, ...}` なら `pick` で値を取り出して `ok:true`。`{ok: false, code, retry_after_seconds?, issues?, name?, rounds?}` なら `ok:false` に変換（`code` が `GatewayErrorCode` に無ければ `UNEXPECTED`。既知コードは17種〔チーム対応で `TOKEN_INVALID` を追加。`remaining_attempts` は読まない〕。変更WF 202612042124 で `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL` を追加し、`name`（文字列）・`rounds`（整数の配列）は前2者のときだけ読んで `conflict` に入れる。形が違えば付けない）。`data` の形が想定外なら `UNEXPECTED`。値・例外にPINを含めない。

## `LocalStorageAdminTokenStore`（旧 `SessionStorageAdminPinStore` を置換）

- 役割: ログインの鍵（トークン）とチームIDを端末の `localStorage` に保持する。**PIN は保存しない**（AC-024）。再読み込み・端末の再起動後もログイン状態を保つ（AC-025）。ログアウト・運営PIN再設定・チーム削除（サーバー側の失効）で使えなくなる。旧方式（タブを閉じると破棄する sessionStorage）は廃止した。
- 設定値: キー名 `pickle.admin.session.v1`（`ADMIN_SESSION_STORAGE_KEY`）。値は `{token, teamId}` の JSON。
- パブリックメソッド（`AdminTokenStore`）:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `load` | `()` | `AdminLogin \| null` | `storage` がnullまたは未保存ならnull。壊れた JSON・型不一致・`TeamId.tryCreate` を通らないチームIDは破棄してnull（ログアウト扱い） | なし | なし（捕捉してnull。WARNING） |
| `save` | `(login: AdminLogin)` | `boolean` | 保存。成功でtrue、保存領域が使えない場合はfalse（`AdminSession` は `LoggedIn` のあいだメモリにも保持するため、失敗してもそのタブ内ではログイン状態は維持される。再読み込みでは再ログインが必要） | localStorage書込 | なし |
| `clear` | `()` | `void` | 削除（ログアウト・トークン無効時） | 削除 | なし |

- トークンの取り扱い: ログに出さない（`redactSecrets` の対象）。同一オリジンのスクリプトには読めるため、本アプリは第三者スクリプトを読み込まず、動的文字列は `textContent` のみで描画する（function-spec-admin-page.md）ことで緩和する。盗まれても、サーバー側で運営PINの再設定（開発者ページ）かログアウトにより全トークンを失効して回復できる（企画書R1・R2の受容範囲。AI判断）。

## `LocalStorageBottomScreenMemory`（新規。変更WF 202612081030-admin-tabs-practice-ui）

- 役割: ポート `BottomScreenMemory`（`application/admin/ports/bottom-screen-memory.ts`）の localStorage 実装。「練習」「交流戦」それぞれで最後に開いていた下部画面の名前を、チームごと・端末ごとに覚える（AC-014・075・077）。サーバー・RPC・公開ページは変更しない。別の端末へは引き継がない。
- 型: `class LocalStorageBottomScreenMemory implements BottomScreenMemory`。コンストラクタ `(storage: Storage | null, logger: Logger)`（`LocalStorageAdminTokenStore` と同じ。保存領域が使えない環境では呼び出し側が null を渡す）。
- 定数: `export const BOTTOM_SCREEN_STORAGE_KEY = 'pickle.admin.bottomScreen.v1'`（版数付き）。保存形式は JSON `{ "<teamId>": { "practice"?: "<画面名>", "match"?: "<画面名>" } }`。画面名は **1〜20文字**（空文字・20文字超は不正。変更WF 202612081030 DS-11）。
- 内部状態: キャッシュを持たない。毎回 `storage.getItem` から読む（別タブの変更に追従。件数は端末のチーム数だけで小さい）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `load` | `(teamId: string, tab: MemoryTab)` | `string \| null` | 保存領域なし・未保存・読み取り失敗・JSON が壊れている・形が違う（オブジェクトでない・値が文字列でない・1〜20文字でない）ときは null。壊れた JSON は警告ログ（種別のみ）を出すが**削除しない**（他チームの記憶を巻き込まないため。次の `save` で正しい形に上書きされる） | なし | なし（捕捉して null） |
| `save` | `(teamId: string, tab: MemoryTab, screen: string)` | `void` | 読み出して該当の位置だけを書き換えて書き戻す（他チーム・他タブの値は保つ）。**他チームの壊れた部分は取り除き、形が正しい画面名だけを残して書き戻す**（DS-11）。画面名が1〜20文字でないとき・`storage === null` のときは何もしない。容量超過・保存無効は握りつぶして警告ログ（例外の種別だけ）に出す | localStorage 書込 | なし |

- 試験補助: `tests/support/admin-handler-kit.ts` が `clearBottomScreenMemory()`（実ブラウザの localStorage から `BOTTOM_SCREEN_STORAGE_KEY` を削除）を export し、`createHandlerKit` の開始時にも呼ぶ（試験間の持ち越し防止。DS-12）。製品コードの公開 API ではない。
- テスト観点（実ブラウザの `localStorage`。`local-storage-admin-token-store.browser.test.ts` と同じ流儀）: 保存→読み出し／チーム別・タブ別の独立／未保存は null／壊れた JSON・型違い・空・長すぎる値は null／`storage === null` で例外を出さない／`setItem` が例外を投げる本物の `Storage` 互換オブジェクトで `save` が例外を出さない。
- 変更理由: REQ-C-003。サーバーのテーブル・RPC・公開ページに手を入れずに端末だけの記憶を持つため。保存領域が使えないときも運営操作に影響しない（記憶なしとして動く）既存の作法を踏襲する。

## `LegacyStorageCleaner`（運営版。新規）

- 役割: チーム対応前の端末内データを読まずに削除する（AC-134）。sessionStorage の旧PIN `pickle.admin.pin.v1` と、localStorage の `pickle.practice.` 接頭辞のキー（旧練習会の一覧・本体）を削除する。閲覧版（`src/infrastructure/viewer/legacy-storage-cleaner.ts`）とは別ファイル（閲覧バンドルに運営のコードを入れない）。
- コンストラクタ `(local: Storage \| null, session: Storage \| null, logger)`。`clean(): void`: 例外を送出しない（保存領域が使えなくても何もしない）。`main` が `AdminSession.restore()` より前に1回呼ぶ（D-T06。DS-24・DS-30: 旧練習の配線が残る間の暫定の順序は削除タスク後に直した）。
## `SheetJsMatchTableFileParser`

- 役割: CSV・xlsxを、`RawMatchRow[]` へ正規化する。内容の妥当性（ラウンドの値・名前など）は検証しない（ドメインの `MatchTableImportValidator` の責務）。
- 解析手順（`parse(input)`）:
  1. サイズ検証: `bytes.byteLength > maxBytes`（既定1,048,576＝1MB。想定ファイルは数KB。AI判断）→ `{ok:false, issues:[FILE_TOO_LARGE]}`。
  2. 形式判定: 拡張子 `.csv`/`.xlsx`（大文字小文字を区別しない）以外、または `.xlsx` で先頭が `PK\x03\x04`（zip）でない場合は `FILE_UNSUPPORTED`（`.xls` は対象外とする。要件はCSV・xlsx）。
  3. CSV: `decoder.decode(bytes)`（UTF-8（BOM除去）→不正ならShift_JIS）で文字列化。両方失敗または置換文字（U+FFFD）を含む場合は `ENCODING_SUSPECT`。`XLSX.read(text, {type: 'string'})` で解析。
  4. xlsx: `XLSX.read(bytes, {type: 'array'})`。先頭シートのみを使う。
  5. 共通: `XLSX.utils.sheet_to_json(sheet, {header: 1, raw: false, blankrows: false, defval: ''})` で行配列（文字列）に変換。先頭行をヘッダーとして `headerResolver.resolve` で4列の位置を決め、欠落列があれば列ごとに `MISSING_COLUMN`（`column` 付き）を返して終了（回復不能。UC-015 AF-3）。
  6. 2行目以降を `RawMatchRow{rowNumber: 実際の行番号（ヘッダー=1）, round, court, pair1, pair2}` に変換。全セルが空の行は読み飛ばす。
  7. 戻り値 `{ok:true, rows, detectedEncoding}`。
- 例外: 送出しない。SheetJSの読み込み失敗（`loadSheetJs` の拒否）・解析例外は `FILE_UNSUPPORTED`（内容が壊れている）として返し、ERRORログ（ファイル名は出さない）。
- 動的読み込み: `loadSheetJs` は `main` が `() => import('../../vendor/sheetjs/xlsx.mini.min.js')` を渡す（パスは phase10 で確定）。初回の解析時に初めて読み込む（運営ページの初期表示を軽くする）。`mini` ビルドでCSV・xlsxが読めることは実装WFで確認し、不足なら `full` ビルドに切り替える（tech-investigation/xlsx-import-library.md の推奨に従う。差し替えは `loadSheetJs` のみで済む）。

### `ImportTextDecoder`（純粋）
- `decode(bytes: ArrayBuffer): { text: string; encoding: 'UTF-8' \| 'Shift_JIS' } \| null`: `new TextDecoder('utf-8', {fatal: true})` で試行。BOM（U+FEFF）は除去。失敗したら `new TextDecoder('shift_jis')`。結果に U+FFFD を含めば null（`ENCODING_SUSPECT`）。例外は捕捉してnull。

### `ImportHeaderResolver`（純粋）
- `resolve(headerRow: string[]): { ok: true; index: {round: number; court: number; pair1: number; pair2: number} } \| { ok: false; missing: string[] }`: 各セルをNFKC・前後空白除去・空白除去して `ラウンド`・`コート`・`ペア1`・`ペア2`（`ペア１` は NFKC で `ペア1`）と照合。重複列は最初のものを採用。順序は問わない。

## 技術的実装情報

| カテゴリ | 内容 |
|---|---|
| 外部ライブラリ使用方法 | SheetJS Community Edition 0.20.3（`vendor/sheetjs/xlsx.mini.min.js` を動的import）。使用API: `read`・`utils.sheet_to_json`。supabase-js v2: `rpc`・`abortSignal`。Web標準: `TextDecoder`・`localStorage`・`online` イベント |
| API呼び出し手順 | RPC（`/rest/v1/rpc/<関数名>`、公開キーで実行、先頭引数にトークン `p_token`。ログインだけ `p_team_id`・`p_pin`）。戻りはjsonb |
| データ変換ルール | 取込: ファイル→行配列（本層）→`RawMatchRow[]`→検証（ドメイン）。保存: `MatchTable`→`serializer.matches`→RPC |
| エラーハンドリング方針 | ゲートウェイは例外を出さず `GatewayResult`。通信系は結果不明として再取得を促す。パーサーは `ParseOutcome` の issues で返す |
| リトライ・タイムアウト | ゲートウェイ内ではリトライしない（書き込みの再送は利用者の再操作＝冪等なRPC）。タイムアウト15秒 |
| 技術調査結果 | SheetJS: npm版0.18.5は古く既知の問題があるためCDN配布の0.20.3をvendor化、ライセンスApache-2.0（LICENSE同梱）、miniは約273KB、CSV・xlsxを同一ライブラリで読める。Shift_JIS CSVは公式資料で確認できず、`TextDecoder('shift_jis')` による再読込を実装し実ファイルで検証する（実装WF）。PIN保護は pgcrypto の `crypt`・チームごとの失敗ロックを用いたRPC方式（ログイン後はトークン認可。トークンはサーバーが SHA-256 のハッシュだけを保持し、有効期限なし）（tech-investigation/admin-pin-protection.md） |
| 参考ドキュメント（URL） | https://docs.sheetjs.com/docs/getting-started/installation/frameworks 、 https://github.com/SheetJS/sheetjs 、 https://supabase.com/docs/guides/database/functions 、 https://www.postgresql.org/docs/current/pgcrypto.html （企画WF tech-investigation で参照済み） |
| 未確認事項 | `xlsx.mini.min.js` の `read` がCSV文字列（`type:'string'`）を扱えること、`TextDecoder('shift_jis')` のブラウザ対応（iOS Safari含む）は実装WFで確認する |

## 依存関係とレイヤー規則

- 依存先: アプリケーション層のポート、ドメイン層、共通インフラ層（`SupabaseErrorTranslator`）、共通関数（`Logger`・`redactSecrets`）。依存元: 運営ページの `main` のみ。
- 禁止: アプリケーション層・プレゼンテーション層の具象への依存、viewer-page 側コードへの依存。QRコード生成（qrcode）はこの層に含めない（UI専用のためプレゼンテーション層の関数。layered-architecture.md）。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | 呼び出し（Gateway）／変換（Serializer・ResultMapper）／保持（TokenStore・QueueStore・StateCache）／解析（Parser）／文字コード（Decoder）／ヘッダー（Resolver）に分離 |
| O | 取込形式・RPCの追加は実装クラス／メソッドの追加で対応 |
| L | ポート契約（例外を出さず結果で返す）を守る |
| I | `AdminCommandGateway` は操作単位のメソッド。パーサーは1メソッド |
| D | 上位はポートに依存、具象は `main` で注入。SheetJSは `loadSheetJs` 経由で注入し、ライブラリの型を外へ出さない |
| テスタビリティ | 変換・判定は純粋でモック不要。ゲートウェイは試験用Supabaseの実RPC（許可・拒否の両方）、パーサーは実SheetJS・実Excel保存CSV（Shift_JIS）・実xlsxで試験。localStorage は実ブラウザ。ダミー不使用 |
| 外部連携の記載 | 技術調査結果・参考ドキュメントURL（4件）を記載 |

## 実装WFでの設計同期の履歴（以下の各節）

> チーム対応（変更WF 202612071524-team-mode-redesign）の注記: 以下の「実装WFでの設計同期」各節は、当時の実装の記録（履歴）である。SessionStorageAdminPinStore・AdminPinStore・PIN 付きの p_pin 呼び出し・
enameSlot・erifyPin・練習会の端末内保存・PIN 付きアップロードの記述は、チーム対応で置換・削除済みである。現行の仕様は本書の上の各表と、末尾の「練習（チーム対応後）」章を正とする。

## 実装WFでの設計同期（フェーズ5: 運営基盤。2026-12-02）

実装・レビューで判明した、設計との差分を実装側に合わせて追記した（すべて軽微・1クラス以内。ユーザー事前承認指示に基づきAIが安全側で判断）。

| # | 対象 | 設計への追記内容 | 理由 |
|---|---|---|---|
| 1 | `SupabaseAdminCommandGateway` のログ | 通信・HTTPレベルの失敗は `SupabaseErrorTranslator`（共通インフラ）がERRORログに残す。ゲートウェイ自身はDEBUGログ（RPC名と失敗種別のみ）を残し、WARNING以上では重ねて出さない | 同じ失敗のログの二重計上を避ける（error-handling-review 5.1） |
| 2 | `SupabaseAdminCommandGateway.call` の `try` の範囲 | `client.rpc(...)` の実行だけを `try` で囲む（結果の変換は囲まない） | `try` の範囲を最小にし、変換処理の想定外の例外を握りつぶさない |
| 3 | `AdminRpcResultMapper.toResult` | `pick` に渡す引数の型を公開（`RpcEnvelope`）。`pick` が例外を投げたときは `UNEXPECTED`（設計どおり。原因は結果のコードとして呼び出し側がログに残す）。`issues` は形の正しい要素だけを残し、`params` は文字列・数値のみ残す。`remaining_attempts`・`retry_after_seconds` は整数のみ採用 | 想定外の形の防御（設計「想定外は UNEXPECTED」の具体化） |
| 4 | `SessionStorageAdminPinStore.load` | 空文字の保存値は未保存（null）として扱う | 空のPINでログイン状態が復元されないようにする |
| 5 | 試験 | sessionStorage は実ブラウザ（`*.browser.test.ts`）、ゲートウェイの通信失敗は接続を受け付けないホスト（実の通信失敗）、RPCの成功・拒否・ロックは試験用Supabase（`*.integration.test.ts`。実行はPENDING-001で保留） | モック禁止（layered-architecture.md）に従った実環境での試験 |

## 実装WFでの設計同期（フェーズ6: 運営ユースケースサービス。2026-12-03）

実装・レビューで判明した、設計との差分を実装側に合わせて追記した（すべて軽微・1クラス以内。ユーザー事前承認指示「確認は不要。最後まで回し切ること」に基づきAIが安全側で判断）。

| # | 対象 | 設計への追記内容 | 理由 |
|---|---|---|---|
| 1 | **SheetJS の読込方式（タスクリスト運用ルール#9の決定）** | vendor は `xlsx.mini.min.js`（UMD）のまま使う。ESM の `xlsx.mjs`（本番チャンク約488KB）への切替はしない。`package.json` が `type: module` のため、`vite dev`・Vitest ブラウザ・本番ビルドのいずれでも UMD は ES モジュールとして評価され、`import()` の戻りは公開APIを持たず、代わりにライブラリ自身が `globalThis.XLSX` へ公開する。そこで `loadSheetJsModule(importer, scope?)`（`sheetjs-match-table-file-parser.ts` から export）を設け、`import()` の戻り（名前空間→`default`→`globalThis.XLSX` の順）から `read` と `utils.sheet_to_json` を持つものを取り出す。`main` は `loadSheetJs = () => loadSheetJsModule(() => import('@vendor/sheetjs/xlsx.mini.min.js'))` を渡す | 実測（2026-12-03・実Chrome）: Vitestブラウザ（vite dev相当）で UTF-8/Shift_JIS CSV・xlsx を解析できた。本番ビルド（vite build）+ vite preview でも `globalThis.XLSX` から取得でき、遅延読込の別チャンクは 257,155 バイト（約251KiB。初期表示に含めない）。full（約930KB）や `xlsx.mjs`（約488KB）より小さく、vendor ファイルを増やさずに済む安全側の選択 |
| 2 | `SheetJsModule` 型 | パーサー側（`sheetjs-match-table-file-parser.ts`）に、使用する公開API（`read`・`utils.sheet_to_json`）だけの最小の型 `SheetJsModule` を定義する。インフラ層は vendor を import できない（ESLint の許可リスト）ため、vendor の型宣言（`src/types/vendor-sheetjs.d.ts`）とは別に持つ。`vendor-sheetjs.d.ts` には `read` の `raw?`、`sheet_to_json` の `range` を追記 | 層の外へライブラリの型を出さない（設計の「D」基準）。構造が同じため `main` の動的 import の戻りをそのまま渡せる |
| 3 | 解析手順 3・5 の SheetJS 呼び出しオプション | CSV の読込は `XLSX.read(text, {type:'string', raw:true})`（`raw:true` で数値・日付への推測変換を止め、`01` や `1-2` を文字のまま読む）。行配列化は `sheet_to_json(sheet, {header:1, raw:false, blankrows:true, defval:'', range:0})`（設計の `blankrows:false` を `true` に変更し、`range:0` を追加）。全セル空の行はパーサーが自分で読み飛ばす | `blankrows:false` では空行が詰められて「実際の行番号（ヘッダー=1）」を保てない。`range:0` で先頭の空行も数え、エラー表示の「N行目」がExcelの行番号と一致する |
| 4 | 空ファイル・ヘッダーのみ | 全セルが空（0バイトを含む）、またはヘッダーだけでデータ行が無いときは `{ok:true, rows:[]}` を返す（`MISSING_COLUMN` にしない）。検証側が `EMPTY_FILE` にする | 利用者に「ファイルが空です」と伝える方が、「必須の列がありません」より原因に近い |
| 5 | 指摘の形 | `MISSING_COLUMN` は `rowNumber:null`・`column:<列名>`・`params:{column:<列名>}`（欠けた列ごとに1件。ラウンド・コート・ペア1・ペア2の順）。`FILE_TOO_LARGE` は `params:{maxBytes}`。既定の最大バイト数は `DEFAULT_MAX_IMPORT_BYTES`（1,048,576）として export | 画面の `describeImportIssue` が `column`／`params.column` のどちらでも読める。上限値を試験と画面で共有する |
| 6 | `ImportTextDecoder`・`ImportHeaderResolver` の型 | `decode` の戻り型を `DecodedText`（`{text, encoding: TextEncodingName}`）、`resolve` の戻り型を `HeaderResolution`（成功時 `index: ColumnIndex`、失敗時 `missing: ImportColumn[]`）として export。ヘッダーの正規化は NFKC・全空白（全角含む）・BOM（U+FEFF）の除去 | 型名の付与。先頭セルにBOMが残る場合（xlsx・BOM重複）の取りこぼし防止 |
| 7 | ログ | 解析成功は INFO（文字コード・データ行数のみ。ファイル名・内容は出さない）、SheetJSの読込失敗・解析例外は ERROR（`cause` 付き・ファイル名なし）。サイズ超過・形式不正・列欠落・文字化け疑いは利用者操作で起きる想定内のためログに出さない（指摘で返す） | 設計「ERRORログ（ファイル名は出さない）」の範囲の具体化。error-handling-review 5.1（二重計上回避） |
| 8 | 試験 | `ImportTextDecoder`・`ImportHeaderResolver` は Node の単体試験（実バイト列の実ファイルを使用）。`SheetJsMatchTableFileParser` は実ブラウザ試験（`*.browser.test.ts`）で、実SheetJS・実ファイル（`tests/fixtures` の UTF-8 CSV（BOM付き・CRLF）・Shift_JIS CSV（Windows-31J・CRLF）・xlsx・内容不正CSV。生成スクリプト `tests/fixtures/generate-match-table-fixtures.mjs`）を使う。Node の統合試験は `type: module` のため `import` では UMD の公開APIを得られず、`tests/support/load-sheetjs-for-node.ts`（vendor を `vm` で評価）で実物のライブラリを使う。実際の Excel 保存ファイルでの確認は動作確認試験書 MT-015（ユーザー確認） | モック禁止（layered-architecture.md）。実Excel保存ファイルは AI では作れないため、Excel 保存相当のバイト列で代替し、実物の確認をユーザー項目にした |

## 実装WFでの設計同期（変更WF 202612021415: 名簿の自動作成・OPEN の伝播）

`SupabaseAdminCommandGateway` の `replaceRoster`・`replaceMatchTable`・`openSlot` を `importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` に入れ替えた（上の「メソッドとRPCの対応」表）。`AdminRpcPayloadSerializer.roster` の戻りは `{members, absent}`。戻りの読み取り（`pickImportOutcome`・`pickOpenOutcome`・`pickRestoreOutcome`）はゲートウェイファイル内の非公開関数にした。`p_roster` の「キーを送らない」ことは、実ブラウザ試験で実の `fetch` を包んで送信本文を観測して確かめた（差し替えではない）。成功の戻りの形式の読み取りは統合試験（保留。PENDING-001）でだけ確かめられる。詳細: changes/202612021415-ui-roster-open-propagation/delta-design-application-infra.md 変更対象2。

## 実装WFでの設計同期（変更WF 202612042124: 名前の変更の範囲選択と名簿・欠席の伝播）

`SupabaseAdminCommandGateway` に `renameMember`・`restoreRenameMember` を追加した（上の「メソッドとRPCの対応」表。既存10メソッドは残す）。戻りの読み取り（`pickRenameOutcome`・`pickRestoreRenameOutcome`・`pickScope`・`pickBoolean`）はゲートウェイファイル内の非公開関数で、`slots` は既存の `pickSlotRefs`、変更前の欠席は `pickAbsentRound` を再利用する。`AdminRpcResultMapper` は既知コードを13から16種へ、`toFailure` が `name`・`rounds` を読む（`NAME_*` のときだけ）。`AdminRpcPayloadSerializer` は変更しない（引数は数値・文字列・真偽値・枠の配列のみで、枠の整形はゲートウェイ内の `slotRefPayload`）。`SnapshotMapper` ほか読み取り側も変更しない（`get_snapshot` の形が不変）。成功の戻りの形式の読み取りと実DBでの動作は統合試験（保留。PENDING-001）でだけ確かめられる。詳細: changes/202612042124-rename-member-propagation/delta-design-domain-application.md D・delta-infra-interface.md。

---

## 練習（チーム対応後。変更WF 202612071524-team-mode-redesign で作り替え）

> 変更WF 202612051511-practice-pairing で追加した端末内の複数練習会の保存（`LocalStoragePracticeSessionStore`・`practice-store-index.ts`）・PIN 付きのアップロード・削除（`SupabasePracticeUploadGateway`・`PracticeUploadResultMapper`）・それらの試験用の実クラス（`InMemoryPracticeSessionStore`・`RecordingPracticeUploadGateway`・`InMemoryPracticeSessionRepository`）は廃止した。練習の記録はサーバーが持つ行単位のテーブルで、端末には**未送信キュー**と**状態の写し**だけを持つ。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/`（delta-object-design.md 4章・delta-design-practice-v2.md 3章）に履歴として残す。

### 1. 練習の書き込み・読み取り（`src/infrastructure/admin/`）

| クラス | 責務 | 主な契約 |
|---|---|---|
| `PracticeRpcTransport`（`practice-rpc-transport.ts`。DS-56） | 練習のRPCの共通の送信口。RPC 1回呼び・タイムアウト（書き込み15秒）・通信失敗の `GatewayResult` 化。通信・HTTPの失敗は `SupabaseErrorTranslator` の種別を `COMMUNICATION`／`TIMEOUT`／`SERVICE_UNAVAILABLE`／`UNEXPECTED` に変換 | `constructor(client, mapper: PracticeRpcResultMapper, translator, logger, { requestTimeoutMs })`。`invoke(fn, params): Promise<GatewayResult<RpcEnvelope>>`。トークン・本文をログに出さない |
| `PracticeRpcSerializer`（`practice-rpc-serializer.ts`。純粋） | `PracticeChange`（`rpc`・`args`）をRPC名と引数へ変換。引数名は `p_token`・`p_member_id` ほか。禁止語（`admin_pin` など）を引数名に含めない。名簿の人の `position`（DS-57）、試合の `p1a〜p2b` は名前、`roundKey` は送信前に除く（DS-42） | `serialize(rpc: PracticeRpcName, token: string, args): { fn: string; params }` |
| `PracticeRpcResultMapper`（`practice-rpc-result-mapper.ts`。純粋） | 応答の形を `GatewayResult` へ変換。既存の `AdminRpcResultMapper` に委譲し、`toVoid`・`toEnvelope`（成功の本体を返す）を持つ。`DUPLICATE`・`RESULT_OUT_OF_RANGE` は `VALIDATION` に写す（DS-41） | `constructor(base: AdminRpcResultMapper)` |
| `SupabasePracticeCommandGateway`（`supabase-practice-command-gateway.ts`） | `PracticeCommandGateway` の実装。書き込みRPC 11本（`practice_upsert_member`・`practice_import_members`・`practice_delete_member`・`practice_set_participation`・`practice_set_matchups`・`practice_set_member_settings`・`practice_set_all_participation`・`practice_save_round`・`practice_set_result`・`practice_clear_result`・`practice_clear_all`）を呼ぶ。`roundKey` を除いてから serializer へ渡す。例外を送出しない | `constructor(transport, serializer)`。`clearAll(token)` は `practice_clear_all(p_token)` を直接呼ぶ |
| `SupabasePracticeStateReader`（`supabase-practice-state-reader.ts`。R5） | `PracticeStateReader` の実装。`practice_get_state(p_token)` を読み、`mapPracticeState` で `PracticeState` へ変換する。成功のたびに `PracticeStateCache` へ写しを保存する。**COMMUNICATION／TIMEOUT／SERVICE_UNAVAILABLE のときだけ**写しを返し（`fromCache: true`）、`TOKEN_INVALID` などでは使わない。呼び出し前にチームIDを取得し、完了時点でチームが変わっていたら（成功・失敗とも）写しを返さず `UNEXPECTED` を返す。保存直前にも現在のチームを確認する（DS-123） | `constructor(transport, logger, cache?: PracticeStateCacheBinding)`。`read(token): Promise<GatewayResult<PracticeState>>` |
| `practice-state-mapper.ts`（`mapPracticeState(envelope): PracticeState`。純粋） | `practice_get_state` の JSON を `PracticeRecord`（名簿・対戦設定・今日のラウンド）＋全期間 `standings`（`draws` を含む）へ変換する。性別 `M/F/U`→`Gender`、`allowed_pair_kinds`（`MM`・`FF`・`MX`）、試合の4名・休みの名前↔`MemberId`（名簿との突き合わせ。**名簿にいない名前には、名前から決まる合成 ID を割り当てる**。形式は uuid（8-4-4-4-12）で先頭8桁が `ffffffff`〔サーバーが振る行 ID と区別〕、FNV-1a（32bit）の2本で名前から計算するため、同じ名前なら読み込みのたびに同じ ID。名簿に同名の人がいれば名簿の ID を優先する。割り当てた ID と名前は `PracticeRecord.formerNames`（名前の控え）に入れる。合成 ID はサーバーに送らない〔`saveRound` は名前だけを送る〕。変更WF 202612081030 D-045・DS-1・DS-2。旧: 名簿にいない名前は ID なしで扱う）、点数 `score1`・`score2`→`MatchResult`（範囲外は未入力扱い）。今日の試合・休みの名前は名簿の現在の名前で来る（改名はサーバーが同じトランザクションで更新する。M-4）。閲覧用の `src/infrastructure/supabase/practice-row-mapper.ts`（行単位の関数だけ。閲覧バンドルに運営のコードを入れない）と同じ変換を自前で持つ（DS-89） | 例外を送出しない契約はポート側（`read`）で包む。JSON の形が想定外なら失敗として扱う |

- 閲覧用の読み取り（`SupabasePracticeViewReader`・`SupabaseTeamReader`）は共通インフラ層（object-design-shared-logic-infrastructure.md）。

### 2. 端末内の保存（`src/infrastructure/admin/`）

| クラス | 責務 | 契約 |
|---|---|---|
| `LocalStoragePracticeQueueStore`（`local-storage-practice-queue-store.ts`） | 未送信キューの端末内保存。キー `pickle.admin.practiceQueue.v1.<teamId>`（チームごと）。壊れた内容は破棄して空 | `PracticeQueueStore`（`load`・`save`・`clear`）。容量超過は `save` が false を返し、同期サービスが「保存できません」を `Rejected` で伝える。例外を送出しない |
| `LocalStoragePracticeStateCache`（`local-storage-practice-state-cache.ts`） | `practice_get_state` の戻りの写し。キー `pickle.admin.practiceState.v1.<teamId>`。名簿の名前・成績が端末に残る（DS-118）。ログアウト・別チームのログインで前チームの写しを消す（`device-copy-policy`。DS-124） | `PracticeStateCache`（`load`・`save`・`clear`）。全メソッドが例外を送出しない |
| `BrowserConnectivityMonitor`（`browser-connectivity-monitor.ts`） | ブラウザの `online` イベントを通知する | `ConnectivityMonitor`（`start(onOnline)`・`stop()`）。`constructor(target: Pick<EventTarget, 'addEventListener' \| 'removeEventListener'>)` |

- 端末に保存するのは、トークン・チームID・未送信キュー・状態の写しだけ。旧データ（`pickle.practice.*`・`pickle.admin.pin.v1`）は `LegacyStorageCleaner` が削除する。保存の失敗（容量超過・保存領域なし）は値で返し、画面は「保存状態バー」で示す（AC-038〜041）。

### 3. 維持するクラス（変更なし。練習の名簿取込・ペア決めが使う）

#### `TextDecoderRosterCsvReader`（`text-decoder-roster-csv-reader.ts`）— `RosterCsvReader` の実装
- `constructor(decoder: ImportTextDecoder, options: { maxBytes: number })`（`maxBytes` の既定は 1MB＝1,048,576）。
- `read(bytes)`: `bytes.byteLength` が上限を超えたら `TOO_LARGE`。`decoder.decode(bytes)` が null（UTF-8 でも Shift_JIS でも読めない、または環境が Shift_JIS 非対応）なら `UNREADABLE`。成功なら `{ ok: true, text }`（UTF-8 の BOM は `TextDecoder` が除く）。AC-065（UTF-8 と Shift_JIS で同じ名簿）。
- 試験: 実ブラウザで、実際のバイト列（UTF-8 と Shift_JIS で保存した同じ内容）を読む（既存の `ImportTextDecoder` の試験と同じ方法）。

#### `MathPairingRandom`（`math-pairing-random.ts`）— `PairingRandom` の実装
- `nextInt(maxExclusive: number): number`: `Math.floor(Math.random() * maxExclusive)`。`maxExclusive` が1以上の整数でなければ `RangeError`。ドメイン層の外（インフラ）に置く（ESLint のドメインの `Math.random` 禁止）。試験では `tests/support/seeded-pairing-random.ts` の `SeededPairingRandom`（同じ種から同じ列を返す実クラス。線形合同法）を使う。

### 4. テスト用の実クラス（`tests/support/`）
- `SeededPairingRandom`（種つきの `PairingRandom`）。練習の統合試験は、使い捨てのローカル Supabase に対して実RPCを呼ぶ（専用チームを `globalSetup` が作る。DS-92・DS-107・DS-111）。`InMemoryPracticeSessionStore`・`RecordingPracticeUploadGateway`・`InMemoryPracticeSessionRepository` は廃止した。