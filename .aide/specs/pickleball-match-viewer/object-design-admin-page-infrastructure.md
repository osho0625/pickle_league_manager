# インフラ層オブジェクト設計（運営固有）: admin-page

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_infrastructure, 対象成果物: admin-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 配置先（確定はphase10）: `src/infrastructure/admin/`。依存先: アプリケーション層のポート（object-design-admin-page-application.md）、ドメイン層、共通インフラ層（`SupabaseErrorTranslator`）。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）、`admin/index.html` エントリ。**SheetJS は運営ページでのみ動的 import する**（閲覧ページのバンドルへ混入させない。dev-environment.md 5章: `vendor/sheetjs/xlsx.mini.min.js`）。

## 設計方針

- 責務: PIN付きRPCの呼び出し、sessionStorageでのPIN保持、SheetJSによるCSV/xlsx解析（Shift_JIS再読込を含む）。supabase-js・SheetJS・Web Storageに直接触れるのはこの層だけ。
- 接続と変換の分離: 接続を伴うクラス（`SupabaseAdminCommandGateway`・`SheetJsMatchTableFileParser` のSheetJS呼び出し部分・`SessionStorageAdminPinStore`）と、純粋な変換・判定のクラス（`AdminRpcPayloadSerializer`・`AdminRpcResultMapper`・`ImportTextDecoder`・`ImportHeaderResolver`）を分ける。変換・判定は外部サービスなしで単体試験できる。
- エラー: supabase-jsのエラーはユーザー向けの分類（PIN無効・ロック中・通信エラー）に変換してアプリケーション層へ返す（system-requirements.md 6.4）。ゲートウェイは例外を送出せず `GatewayResult` で返す（ポート契約）。
- PIN: ログ・例外メッセージ・エラーの `cause` に含めない（UR-022）。`redactSecrets` を通したメッセージのみをログに出す。
- 設計時の考慮事項: (1)仕様拡張: 取込形式の追加は `MatchTableFileParser` の実装追加で対応。操作の追加は RPC＋ゲートウェイメソッドの追加。(2)GoF: ファイル解析は Adapter（SheetJSの出力を共通の行配列へ正規化）／Strategy（差し替え可能なパーサー）。

## クラス一覧

| クラス | 責務（1文） | 実装するポート／種別 | 依存（コンストラクタ引数） |
|---|---|---|---|
| `SupabaseAdminCommandGateway` | PIN付きRPCを呼び出し、結果を `GatewayResult` で返す | `AdminCommandGateway` | `client: SupabaseClient`、`serializer`、`resultMapper`、`translator: SupabaseErrorTranslator`、`logger`、`options: {requestTimeoutMs: number}` |
| `AdminRpcPayloadSerializer` | ドメインオブジェクトをRPC引数のJSONへ変換する（純粋） | 変換 | なし |
| `AdminRpcResultMapper` | RPCの戻り（jsonb）を `GatewayResult` に変換・検証する（純粋） | 変換 | なし |
| `SessionStorageAdminPinStore` | PINをタブ内のsessionStorageにのみ保持する | `AdminPinStore` | `storage: Storage \| null`、`logger` |
| `SheetJsMatchTableFileParser` | CSV/xlsxを共通の行配列へ解析する | `MatchTableFileParser` | `loadSheetJs: () => Promise<SheetJsModule>`（動的import）、`decoder: ImportTextDecoder`、`headerResolver: ImportHeaderResolver`、`options: {maxBytes: number}`、`logger` |
| `ImportTextDecoder` | CSVのバイト列をUTF-8、だめならShift_JISで文字列化する（純粋） | 変換 | なし（`TextDecoder` は標準API） |
| `ImportHeaderResolver` | ヘッダー行から必須4列の位置を決める（純粋） | 変換 | なし |

## `SupabaseAdminCommandGateway`

- 役割: `AdminCommandGateway` の具象。各メソッドは `client.rpc('<関数名>', <引数>)` を1回呼ぶ。RPCの引数・戻り値・エラーコードの契約は infra-interface-design.md 1章に定義する。
- 呼び出し規約: すべてのRPCは先頭引数に `p_pin` を取る。サービス層から渡された `pin` を引数に入れる以外にPINを扱わない。タイムアウトは `AbortSignal.timeout(requestTimeoutMs)`（既定15000ms。bcrypt検証を含むため読み取りより長く設定。AI判断）。
- メソッドとRPCの対応（全12メソッド。変更WF 202612021415で3メソッドを入れ替え、変更WF 202612042124で2メソッド〔`renameMember`・`restoreRenameMember`〕を追加。引数・戻りの詳細は infra-interface-design.md 1.2）。DB には `admin_*` の RPC が15種ある（旧3種〔`admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot`〕は旧フロント互換のため DB に残るが、新しいフロントのゲートウェイは呼ばない。`admin_rename_slot` は残るがフロントの通常の名前変更は新RPC `admin_rename_member` を呼ぶ）。ゲートウェイのメソッドは12、呼ぶ RPC は12種:

| メソッド | 呼び出すRPC | 渡す引数（ドメイン→JSON） | 結果の変換 |
|---|---|---|---|
| `verifyPin(pin)` | `admin_verify_pin` | `p_pin` | `ok` |
| `createEvent(pin, eventId, name)` | `admin_create_event` | `p_event_id`、`p_name` | `ok` |
| `setCurrentEvent(pin, eventId)` | `admin_set_current_event` | `p_event_id` | `ok` |
| `updateEventSettings(pin, event)` | `admin_update_event_settings` | `p_event_id`、`p_name`、`p_team1_name`、`p_team2_name`、`p_start_time`（`HH:MM`）、`p_match_minutes`、`p_court_count` | `ok` |
| `setCurrentRound(pin, eventId, round)` | `admin_set_current_round` | `p_event_id`、`p_round`（0=未開始） | `ok` |
| `importMatchTable(pin, eventId, table, roster)` | `admin_import_match_table` | `p_event_id`、`p_matches`（`serializer.matches(table)`）、`p_roster`（`roster === null` なら**引数のキーを送らない**〔省略。DB の既定値 NULL が使われる〕、指定があれば `serializer.roster(roster)` ＝ `{ members, absent: [{ name, from_round }] }``） | `{ roundCount, currentRoundReset, rosterCount }` |
| `renameSlot(pin, eventId, ref, name)` | `admin_rename_slot` | `p_event_id`、`p_round`、`p_court`、`p_position`、`p_name` | `ok` |
| `openSlotFromRound(pin, eventId, ref)` | `admin_open_slot_from_round` | `p_event_id`、`p_round`、`p_court`、`p_position` | `{ name, slots, previousAbsentFromRound }` |
| `restoreOpenSlots(pin, eventId, name, slots, previousAbsentFromRound)` | `admin_restore_open_slots` | `p_event_id`、`p_name`、`p_slots`（`[{ round, court, position }]`）、`p_previous_absent_from_round`（整数または null）` | `{ restoredCount, skippedCount }` |
| `assignRestPlayer(pin, eventId, ref, name)` | `admin_assign_rest_player` | 同上＋`p_name` | `ok` |
| `renameMember(pin, eventId, ref, name, scope)` | `admin_rename_member` | `p_event_id`、`p_round`、`p_court`、`p_position`、`p_name`、`p_scope`（`SLOT`・`FROM_ROUND`・`ALL`） | `{ name, newName, scope, slots, previousAbsentFromRound, rosterAdded, rosterRemovedIndex, absenceRecorded }`（`name` は旧名。変更なし・起点が OPEN は null。形式不正は `UNEXPECTED`） |
| `restoreRenameMember(pin, eventId, request)` | `admin_restore_rename_member` | `p_event_id`、`p_old_name`、`p_new_name`、`p_slots`（`[{ round, court, position }]`）、`p_scope`、`p_previous_absent_from_round`（整数または null）、`p_roster_added`、`p_roster_removed_index`（整数または null） | `{ restoredCount, skippedCount, rosterRestored }` |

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

- `toResult<T>(data: unknown, pick: (data) => T): GatewayResult<T>`: RPCの戻りjsonbが `{ok: true, ...}` なら `pick` で値を取り出して `ok:true`。`{ok: false, code, remaining_attempts?, retry_after_seconds?, issues?, name?, rounds?}` なら `ok:false` に変換（`code` が `GatewayErrorCode` に無ければ `UNEXPECTED`。既知コードは16種。変更WF 202612042124 で `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL` を追加し、`name`（文字列）・`rounds`（整数の配列）は前2者のときだけ読んで `conflict` に入れる。形が違えば付けない）。`data` の形が想定外なら `UNEXPECTED`。値・例外にPINを含めない。

## `SessionStorageAdminPinStore`

- 役割: PINをタブ内のみ（`sessionStorage`）に保持する。タブを閉じると破棄される。`localStorage` は使わない（端末に残さないため。UR-022・UC-013）。
- 設定値: キー名 `pickle.admin.pin.v1`。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `load` | `()` | `string \| null` | `storage` がnullまたは未保存ならnull | なし | なし（捕捉してnull。WARNING） |
| `save` | `(pin: string)` | `boolean` | 保存。成功でtrue、保存領域が使えない場合はfalse（下記注のとおり `AdminSession` はメモリにも保持するため、失敗してもログイン状態は維持される） | sessionStorage書込 | なし |
| `clear` | `()` | `void` | 削除 | 削除 | なし |

- 注（AI判断・`AdminSession` との整合）: `save` が失敗（プライベートモード等）した場合に備え、`AdminSession` は `LoggedIn` のあいだメモリ上にもPINを保持する設計とする（`requirePin` はメモリ値を返す）。`restore`（再読込）はストアのみが頼りなので、保存失敗時はリロードで再ログインが必要になる。object-design-admin-page-application.md の `AdminSession` はこの前提で実装する。
- sessionStorageのXSSリスク: 同一オリジンのスクリプトにはPINが読める。本アプリは第三者スクリプトを読み込まず、動的文字列は `textContent` のみで描画する（function-spec-admin-page.md）ことで緩和する。リスクは「PINが盗まれてもRPC側のロックと運営PIN変更（SQL Editor）で回復できる」ことを許容する（企画書R1・R2の受容範囲。AI判断）。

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
| 外部ライブラリ使用方法 | SheetJS Community Edition 0.20.3（`vendor/sheetjs/xlsx.mini.min.js` を動的import）。使用API: `read`・`utils.sheet_to_json`。supabase-js v2: `rpc`・`abortSignal`。Web標準: `TextDecoder`・`sessionStorage` |
| API呼び出し手順 | RPC（`/rest/v1/rpc/<関数名>`、公開キーで実行、先頭引数にPIN）。戻りはjsonb |
| データ変換ルール | 取込: ファイル→行配列（本層）→`RawMatchRow[]`→検証（ドメイン）。保存: `MatchTable`→`serializer.matches`→RPC |
| エラーハンドリング方針 | ゲートウェイは例外を出さず `GatewayResult`。通信系は結果不明として再取得を促す。パーサーは `ParseOutcome` の issues で返す |
| リトライ・タイムアウト | ゲートウェイ内ではリトライしない（書き込みの再送は利用者の再操作＝冪等なRPC）。タイムアウト15秒 |
| 技術調査結果 | SheetJS: npm版0.18.5は古く既知の問題があるためCDN配布の0.20.3をvendor化、ライセンスApache-2.0（LICENSE同梱）、miniは約273KB、CSV・xlsxを同一ライブラリで読める。Shift_JIS CSVは公式資料で確認できず、`TextDecoder('shift_jis')` による再読込を実装し実ファイルで検証する（実装WF）。PIN保護は pgcrypto の `crypt`・失敗ロックを用いたRPC方式（tech-investigation/admin-pin-protection.md） |
| 参考ドキュメント（URL） | https://docs.sheetjs.com/docs/getting-started/installation/frameworks 、 https://github.com/SheetJS/sheetjs 、 https://supabase.com/docs/guides/database/functions 、 https://www.postgresql.org/docs/current/pgcrypto.html （企画WF tech-investigation で参照済み） |
| 未確認事項 | `xlsx.mini.min.js` の `read` がCSV文字列（`type:'string'`）を扱えること、`TextDecoder('shift_jis')` のブラウザ対応（iOS Safari含む）は実装WFで確認する |

## 依存関係とレイヤー規則

- 依存先: アプリケーション層のポート、ドメイン層、共通インフラ層（`SupabaseErrorTranslator`）、共通関数（`Logger`・`redactSecrets`）。依存元: 運営ページの `main` のみ。
- 禁止: アプリケーション層・プレゼンテーション層の具象への依存、viewer-page 側コードへの依存。QRコード生成（qrcode）はこの層に含めない（UI専用のためプレゼンテーション層の関数。layered-architecture.md）。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | 呼び出し（Gateway）／変換（Serializer・ResultMapper）／保持（PinStore）／解析（Parser）／文字コード（Decoder）／ヘッダー（Resolver）に分離 |
| O | 取込形式・RPCの追加は実装クラス／メソッドの追加で対応 |
| L | ポート契約（例外を出さず結果で返す）を守る |
| I | `AdminCommandGateway` は操作単位のメソッド。パーサーは1メソッド |
| D | 上位はポートに依存、具象は `main` で注入。SheetJSは `loadSheetJs` 経由で注入し、ライブラリの型を外へ出さない |
| テスタビリティ | 変換・判定は純粋でモック不要。ゲートウェイは試験用Supabaseの実RPC（許可・拒否の両方）、パーサーは実SheetJS・実Excel保存CSV（Shift_JIS）・実xlsxで試験。sessionStorageは実ブラウザ。ダミー不使用 |
| 外部連携の記載 | 技術調査結果・参考ドキュメントURL（4件）を記載 |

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

## 練習機能の追加（変更WF 202612051511-practice-pairing。Step12 で差分設計から反映）

> 本章は変更WF 202612051511-practice-pairing の差分設計（delta-design-infrastructure.md 3〜5章）を、実装の最終形（design-sync-log.md の DS-1〜DS-27 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/` に履歴として残す。

### 3. 運営のインフラ（`src/infrastructure/admin/`）

#### `LocalStoragePracticeSessionStore`（`local-storage-practice-session-store.ts`）— `PracticeSessionStore` の localStorage 実装
- `constructor(storage: Storage | null, logger: Logger)`（取得時に例外が出る環境では呼び出し側が null を渡す。`LocalStorageNameStore` と同じ）。
- キー（版数つき。既存の `pickle.viewer.*`・`pickle.admin.*` と衝突しない接頭辞。approach.md 5）:
  - 一覧と最後に開いた練習会: `pickle.practice.index.v1`＝`{ "schemaVersion": 1, "lastOpenedId": "<uuid>"|null, "entries": [{ "id", "name", "date", "memberCount", "roundCount", "scoredMatchCount", "savedAt": "<ISO>"|null }] }`
  - 練習会の本体: `pickle.practice.session.<練習会ID>.v1`＝`PracticeSessionJson.toText` の文字列（アップロードと同じ形式）
- `list()`: 一覧を読み、日付の新しい順（同じ日は `savedAt` の新しい順）で返す。一覧が壊れている（JSON として読めない・形が違う）ときは、空の一覧として扱いログに警告を出す（本体は消さない）。保存領域がないときは `UNAVAILABLE`。
- `load(id)`: 本体を読み `PracticeSessionJson.parseText` で復元。キーがなければ `NOT_FOUND`、読めなければ `CORRUPT`。
- `save(session, savedAt)`: ①本体を `setItem` ②**保存の時点の一覧を読み直して**、該当項目だけを置き換え（なければ追加）、`lastOpenedId` を更新して `setItem`（読み取りと書き込みの間に他のタブが加えた項目を消さないため。複数タブの同時使用。AC-099）。例外は種別に分類する: `QuotaExceededError`（名前・コード22・1014）は `QUOTA`、保存領域なしは `UNAVAILABLE`、その他は `FAILED`。どれも例外を送出せず値で返す。**毎回、その練習会の本体全体を書く**（最後に保存した内容が残る。AC-099。他タブ・他端末の変更の検知・統合はしない）。
- `markOpened(id)`・`lastOpenedId()`: 一覧の `lastOpenedId` を更新・読み取り。
- 容量: 1練習会は数十KB（名簿100名＋ラウンド20程度で約50KB）。複数の練習会を残せる（AC-110）が、超えたときは `QUOTA` を返して画面に知らせる（AC-098）。端末内の練習会を消す専用の操作は設けない（YAGNI。必要ならブラウザのサイトデータの削除で消える）。
- 試験: 実ブラウザ（実際の `localStorage`・容量超過は `tests/support/storage-quota.ts` の既存の方法）。

#### `SupabasePracticeUploadGateway`（`supabase-practice-upload-gateway.ts`）— `PracticeUploadGateway` の実装
- `constructor(client: SupabaseClient, mapper: PracticeUploadResultMapper, translator: SupabaseErrorTranslator, logger: Logger, options: { requestTimeoutMs: number })`
- `upload(pin, session)`: `client.rpc('admin_upload_practice_session', { p_pin: pin, p_session_id: session.id.value, p_payload: PracticeSessionJson.toJson(session) })` を、タイムアウト（15秒。既存の書き込みと同じ）つきで実行。応答は `mapper.toUploadResult(data)`。通信・HTTP の失敗は `translator.translate` の種別から `COMMUNICATION`／`TIMEOUT`／`SERVICE_UNAVAILABLE`／`UNEXPECTED` に変換する（`SupabaseAdminCommandGateway` の `CODE_OF_KIND` と同じ対応）。例外を送出しない。**PIN・本文をログに出さない**。
- `remove(pin, id)`: `client.rpc('admin_delete_practice_session', { p_pin: pin, p_session_id: id.value })`。同様。

#### `PracticeUploadResultMapper`（`practice-upload-result-mapper.ts`。純粋）
- `toUploadResult(data: unknown): PracticeUploadResult<{ created: boolean }>`、`toRemoveResult(data: unknown): PracticeUploadResult<{ deleted: boolean }>`。応答の形（`{ ok: true, created: boolean }`・`{ ok: true, deleted: boolean }`・`{ ok: false, code, remaining_attempts?, retry_after_seconds? }`）を読み、既知のコード以外・形の不正は `UNEXPECTED`。既知のコードは `PIN_INVALID`・`LOCKED`・`PIN_NOT_SET`・`VALIDATION`・`LIMIT_EXCEEDED`。
- 変更理由: `AdminRpcResultMapper` は `GatewayErrorCode` を網羅する `Record` で作られており、新しいコードを足すと既存の型検査・分岐が壊れる。別のマッパーを作り、既存を変更しない。

#### `TextDecoderRosterCsvReader`（`text-decoder-roster-csv-reader.ts`）— `RosterCsvReader` の実装
- `constructor(decoder: ImportTextDecoder, options: { maxBytes: number })`（`maxBytes` の既定は 1MB＝1,048,576）。
- `read(bytes)`: `bytes.byteLength` が上限を超えたら `TOO_LARGE`。`decoder.decode(bytes)` が null（UTF-8 でも Shift_JIS でも読めない、または環境が Shift_JIS 非対応）なら `UNREADABLE`。成功なら `{ ok: true, text }`（UTF-8 の BOM は `TextDecoder` が除く）。AC-071（UTF-8 と Shift_JIS で同じ名簿）。
- 試験: 実ブラウザで、実際のバイト列（UTF-8 と Shift_JIS で保存した同じ内容）を読む（既存の `ImportTextDecoder` の試験と同じ方法）。

#### `MathPairingRandom`（`math-pairing-random.ts`）— `PairingRandom` の実装
- `nextInt(maxExclusive: number): number`: `Math.floor(Math.random() * maxExclusive)`。`maxExclusive` が1以上の整数でなければ `RangeError`。ドメイン層の外（インフラ）に置く（ESLint のドメインの `Math.random` 禁止）。試験では `tests/support/seeded-pairing-random.ts` の `SeededPairingRandom`（同じ種から同じ列を返す実クラス。線形合同法）を使う。

### 4. テスト用の実クラス（`tests/support/`）
- `SeededPairingRandom`（種つきの `PairingRandom`）、`InMemoryPracticeSessionStore`（`PracticeSessionStore` の実装。メモリ上の `Map` に保存し、失敗を注入できる `failNext(reason)` を持つ。ダミーでなく実際に保存・復元する）、`RecordingPracticeUploadGateway`（`PracticeUploadGateway` の実装。呼ばれた引数を記録し、固定の応答を返す。ネットワークは使わない）、`InMemoryPracticeSessionRepository`（`PracticeSessionRepository` の実装。メモリ上の練習会と記録を返す）。これらは「接続できない相手」ではなく、振る舞いを持つ実クラスである（layered-architecture.md「テスト用ダミー実装の設計方針」と同じ流儀。実サービスとの確認は統合試験）。

### 5. 実装時の補足（変更WF Step10。design-sync-log.md の DS-7）
- `InMemoryPracticeSessionStore` は `failNext` の理由に `QUOTA`・`UNAVAILABLE`・`FAILED` を受け、`setUnavailable(boolean)`（保存領域なし）と `corrupt(id)`（保存済みの本体を壊す）を持つ。
- `InMemoryPracticeSessionRepository` は `put`・`delete`、呼び出し回数 `callCounts`、`failNext(method, error)`、`holdNext(method)`（次の1回の応答を解除関数を呼ぶまで保留。応答の順序を試験で決める）を持つ。通算の元データは練習会の点数入りの試合から作る。

### 実装時の補足（変更WF 202612051511 の design-sync-log.md より。実装の最終形）

> 差分設計の記述と実装の最終形が異なる箇所は、本表の「対応（実装）」が正である。全件は program-design-index.md の「実装時の設計補足一覧」と changes/202612051511-practice-pairing/design-sync-log.md にある。（DS-12 の原本は消失しており、復元版の推定を含む。PENDING-009）

| ID | 日付 | 対象タスク | 種別 | 食い違いの内容 | 対応（実装） | 反映（設計書） |
|---|---|---|---|---|---|---|
| DS-7 | 2026-12-05 | D-046・D-051 | 設計の不足（試験用の実クラスの機能） | 設計は `InMemoryPracticeSessionStore` に `failNext`（QUOTA・UNAVAILABLE）を、`InMemoryPracticeSessionRepository` に「呼び出し回数の記録・失敗の注入」を決めているが、後続の試験（D-047 の「壊れていれば restoreIssue」、保存領域なし、D-055 の「古い応答で上書きしない」）に必要な操作が足りない | ストアに `setUnavailable(boolean)`・`corrupt(id)`、`failNext` の理由に `FAILED` を追加。リポジトリに `put`・`delete`・`failNext(method, error)`・`holdNext(method)`（応答を保留して順序を試験で決める）を追加。いずれも `tests/support/` 内の実クラスの機能で、本番コードに影響しない | delta-design-infrastructure.md 4章に追記（未反映の場合は Step12 で反映） |
| DS-14 | 2026-12-05 | D-058・D-080・D-076 | 設計の不足・ファイル分割 | (a) `local-storage-practice-session-store.ts` が229行になり「1ファイル200行以下」の目安を超えた。(b) 描画（D-070）が出す `practice-member-edit-cancel`（修正の取消）の処理が D-076 の関数一覧にない。(c) `dispatchPracticeAction` の戻り値（未知の `practice-*` を true にするか）、チェック欄・ファイル欄の入力の値の渡し方、名前・日付の入力欄を空にして保存したときの扱いが未定。入力が空文字のままだと「まだ触っていない」と区別できず、「空にして保存」の拒否（AC-108）に届かない | (a) 一覧の保存形式（検査・直列化・要約との変換）を `src/infrastructure/admin/practice-store-index.ts`（新規・約110行・同じフォルダ内の分割で依存方向に影響しない）へ分けた。(b) `handler-practice-roster.ts` に `cancelEditMember(ctx)` を追加（D-076 の補足。試験1件を追加）。(c) `dispatchPracticeAction` は `practice-` で始まる操作を（未知のものも）扱ったとして true を返し、既存の振り分けへ進ませない。`practice-carry-roster` の値は `'true'`／`'false'`（D-086 が `String(checked)` を渡す）、`practice-roster-file`（ファイル欄）は D-086 が `importCsv(ctx, file)` へ渡す。名前・日付の入力欄が空になったときは空白1つを入れて「空にした」ことを表し、確定時に REQUIRED／INVALID_FORMAT で拒否する（空文字は「触っていない」＝今の値のまま）。人の ID の属性は安全な整数だけ受け付ける | delta-design-presentation-admin.md 3章・delta-program-structure.md に追記（Step12 で反映） |

