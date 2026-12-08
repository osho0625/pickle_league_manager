# 関数仕様書: shared-logic

> 本書は設計WFフェーズ8の関数部分の内側処理（object-designer-prompt.md, mode: phase8_function_spec, 対象成果物: shared-logic）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。

## 概要

- 対象プログラム成果物: shared-logic（program-artifact-list.md #3）
- 設計モデル: 関数部分（layered-architecture.md の設計モデル確定判定: 混合構成の関数部分。クラス化部分はドメイン層・共通インフラ層として object-design-shared-logic-domain.md / object-design-shared-logic-infrastructure.md に記載）
- 上流成果物（設計入力）: system-architecture.md（共有ロジック）、system-requirements.md 7章（ログ出力方針）、dev-environment.md 7章（環境変数）、gui-design.md 4.8（時刻の表記）
- 採用プラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。配置先（確定はphase10）: `src/shared/`。**どの層からも利用可。ただしドメイン層は利用しない**（ログをドメインに持ち込まない。layered-architecture.md 依存ルール）。共通の純粋関数は、ドメイン層・インフラ層に依存しない（循環防止）。
- 設計時の考慮事項（仕様拡張の可能性）: ログの出力先追加（将来の外部送信）は `Logger` の差し替えで対応できるよう、出力先を `LogSink`（関数型）として引数で渡せる形にする。環境変数の追加は `readConnectionConfig` の戻り値の拡張で吸収する。ただし現時点で外部送信は行わない（system-requirements.md 7.3・YAGNI）。

## 関数一覧

| # | 関数名 | 役割（1文） |
|---|---|---|
| 1 | `formatClock` | `Date` を端末のローカル時刻で `HH:MM`（または `HH:MM:SS`）に整形する |
| 2 | `formatLogLine` | ログ1行を `[ISO8601タイムスタンプ] [レベル] モジュール名: メッセージ` に整形する |
| 3 | `redactSecrets` | 文字列中の秘密情報らしき文字列（秘密キー・JWT）を伏字にする |
| 4 | `resolveLogLevel` | 環境変数の文字列からログレベルを決定する |
| 5 | `createLogger` | モジュール名付きのロガーを生成する |
| 6 | `readConnectionConfig` | 環境変数からSupabase接続設定（URL・公開キー）を読み出す |

型: `LogLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR'`（重み: DEBUG=10, INFO=20, WARNING=30, ERROR=40）。`LogSink = { debug(line: string): void; info(line: string): void; warn(line: string): void; error(line: string): void }`（既定は `console`）。`Logger = { debug(message: string): void; info(message: string): void; warning(message: string): void; error(message: string, cause?: unknown): void }`。`ConfigurationError extends Error`（設定の不備。メッセージに値を含めない。インフラ層の `SupabaseClientFactory` と各SPAの `main` が利用する）。

## 各関数の仕様

### `formatClock`
- **役割**: 画面の時刻表示（フッターの「試合表更新 HH:MM」「確認 HH:MM:SS」、運営ステータス行。gui-design.md 4.8）に使う。
- **引数**: `date: Date`（必須）、`withSeconds: boolean = false`。
- **戻り値**: `string`。24時間表記。`withSeconds=false` は `HH:MM`、`true` は `HH:MM:SS`。ゼロ埋め2桁。
- **副作用**: なし（純粋関数）。端末のタイムゾーンを使う（`Date#getHours` 等）。
- **例外**: `Date` が無効（`NaN`）のとき `RangeError`。
- **依存**: なし。
- **テスト観点**: `2026-11-30T19:05:08` → `19:05` / `19:05:08`。0時台・59秒・無効日時。タイムゾーン依存を避けるため、テストでは `Date` をローカル時刻のコンストラクタ（年月日時分秒）で作る。

### `formatLogLine`
- **役割**: system-requirements.md 7.4 のログ書式に整形する。
- **引数**: `timestamp: Date`、`level: LogLevel`、`module: string`（例: `admin/upload`）、`message: string`。
- **戻り値**: `string`。`[{timestamp.toISOString()}] [{level}] {module}: {message}`。
- **副作用**: なし。
- **例外**: なし（無効な `Date` は `Invalid Date` 文字列にせず、現在時刻の代わりに `0000-00-00T00:00:00.000Z` を使う。ログ出力で例外を出さないため。AI判断）。
- **依存**: `redactSecrets`（message を伏字化してから整形する）。
- **テスト観点**: 例 `[2026-11-30T14:20:00.000Z] [INFO] admin/upload: 試合表の取込を開始` の完全一致。秘密キーを含むメッセージが伏字になること。

### `redactSecrets`
- **役割**: 公開物・コンソールに秘密情報が出ないようにする最後の防御（UR-022）。
- **引数**: `text: string`。
- **戻り値**: `string`。`sb_secret_` で始まる英数字列、JWT形式（`eyJ` で始まり `.` で3分割される文字列）を `[REDACTED]` に置換。
- **副作用**: なし。**例外**: なし。**依存**: なし。
- **備考（AI判断）**: PINそのものは形式が決まっていないため検出できない。PINをログ・例外メッセージに渡さないことは呼び出し側の規則とする（infra・application の設計書に明記）。
- **テスト観点**: 秘密キー・JWT・通常文（変化なし）・複数出現。

### `resolveLogLevel`
- **役割**: ビルド時の `VITE_LOG_LEVEL`（system-requirements.md 7.6）から出力しきい値を決める。
- **引数**: `raw: string | undefined`。
- **戻り値**: `LogLevel`。大文字小文字を区別せず `DEBUG`/`INFO`/`WARNING`（`WARN`も可）/`ERROR` に一致すればそれ、未指定・不正値は `INFO`。
- **副作用**: なし。**例外**: なし。**依存**: なし。
- **テスト観点**: 各値・小文字・空文字・不正値。本番既定 `INFO`（DEBUGを本番で出さない）。

### `createLogger`
- **役割**: モジュール名を固定した `Logger` を作り、しきい値未満の出力を捨てる。
- **引数**: `module: string`、`options?: { level?: LogLevel; sink?: LogSink; now?: () => Date }`。`level` の既定は `resolveLogLevel(import.meta.env.VITE_LOG_LEVEL)` の結果。`now` の既定は `() => new Date()`。
- **戻り値**: `Logger`。`debug`→`sink.debug`、`info`→`sink.info`、`warning`→`sink.warn`、`error`→`sink.error`。`error` は `cause` があれば `redactSecrets` を通したメッセージ文字列を末尾に付す（スタックはDEBUG時のみ）。
- **副作用**: `sink`（既定 `console`）への出力。
- **例外**: なし（出力処理の例外は握りつぶさず、呼び出し元に影響させないため内部で捕捉し無視する。ログ失敗が業務処理を止めないため。AI判断）。
- **依存**: `formatLogLine`、`resolveLogLevel`。
- **テスト観点**: しきい値による出力の有無（実際の `console` 互換オブジェクトを `sink` に渡して記録する。スタブではなく出力先の実体を渡す設計）。本番相当（INFO）でDEBUGが出ないこと。

### `readConnectionConfig`
- **役割**: ビルド時に埋め込まれた環境変数から接続設定を読み出す（dev-environment.md 7章）。
- **引数**: `env: Record<string, string | undefined>`（Vite では `import.meta.env` を渡す。呼び出し側がenvを渡すことで、実環境変数なしでテストできる）。
- **戻り値**: `SupabaseConnectionConfig = { url: string; publishableKey: string }`。`VITE_SUPABASE_URL`・`VITE_SUPABASE_PUBLISHABLE_KEY` を前後空白除去して返す。
- **副作用**: なし。
- **例外**: `ConfigurationError`（どちらかが未設定・空）。メッセージは「設定が不足しています: VITE_SUPABASE_URL」のように**変数名のみ**を含み、値を含めない。キーの形式検証（`sb_publishable_` 等）は `SupabaseClientFactory.create` が行う（責務分離）。
- **依存**: なし。
- **テスト観点**: 両方あり・片方欠け・空白のみ。

## 実装WFでの設計同期（フェーズ1・タスク8〜12。design-sync Phase 4 の記録）

- 軽微（1ファイル以内）。設計の確定事項は変更していない。
- `log-level.ts` は `LogLevel` に加えて、重みの表 `LOG_LEVEL_WEIGHT`（DEBUG=10・INFO=20・WARNING=30・ERROR=40）と既定値 `DEFAULT_LOG_LEVEL`（INFO）を公開する（`createLogger` が出力判定に使う。設計の「重み」「未指定・不正値は INFO」を定数にしたもの）。
- `logger.ts` は `Logger`・`LogSink` に加えて、`createLogger` の第2引数の型 `LoggerOptions`（`level`・`sink`・`now`）を公開する。
- `connection-config.ts` は `SupabaseConnectionConfig` の型を公開する（設計に記載済み）。
- 例外メッセージは変数名のみを含み値を含めない（`readConnectionConfig`）。複数の変数が不足している場合は `, ` で区切って列挙する。

## 変更WF 202612051511（練習機能）による追加

### formatLocalDate（`src/shared/format-date.ts`）
- **シグネチャ**: `formatLocalDate(date: Date): string`
- **処理概要**: 端末の現地の日付を `YYYY-MM-DD`（年4桁・月日2桁の0埋め）に整形する。無効な `Date`（`NaN`）は `RangeError`。依存なし（共通の純粋関数）。
- **テスト観点**: 月・日の0埋め、年またぎ、端末の現地時間であること、無効日時。
- **（変更WF 202612071524 で更新）現在の位置づけ**: 練習の「今日」は端末の時刻帯によらず日本時間で求めるため、`main.ts` の `deps.today` と `render-admin-app.ts` の `today` 既定値は `PlayDate.fromInstant(now)`（`Asia/Tokyo`。後述）に変えた（T-147・DS-127）。**`formatLocalDate` の src 内の使用者は無くなった**。`src/shared/format-date.ts`・`tests/shared/format-date.test.ts`、および `PlayDate` の試験（端末の日付との差の比較）のために**残置**している（DS-128。デッドコードの削除は Low 指摘で別件）。練習の日付をこの関数で求めてはならない（端末が UTC のとき JST の 0〜9 時にサーバーの「今日」とずれる）。

## 変更WF 202612071524-team-mode-redesign（チーム対応・練習 v2）による変更

> 本書の設計時の入力（delta-design.md 7.6 の「更新が必要な設計資料」）にはこの2本の関数仕様書が載っていなかったが、本変更でドメインの純粋関数・ポートの引数が変わったため実装に合わせて反映した（対象表の漏れ。懸念事項として記録済み）。クラス設計・ポートの全体は object-design-shared-logic-domain.md（T 章・A 章・C 章）が正で、本章は**関数として呼ばれる静的メソッド・定数オブジェクト**の仕様だけを要約する。

### 1. `src/shared/` の変更
- **なし**（`formatClock`・`formatLogLine`・`redactSecrets`・`resolveLogLevel`・`createLogger`・`readConnectionConfig`・`ConfigurationError` の仕様は不変。`formatLocalDate` は上記のとおり残置のみ）。
- **ログ・例外へ渡さない値が増えた**: `redactSecrets` は PIN を検出できない（前述）。本変更で新たに**運営トークン（32バイトの16進＝64文字）・開発者PIN・運営PIN（`p_pin`・`p_new_pin`）**もログ・例外メッセージ・戻り値に渡さない（呼び出し側の規則。infra-interface-design.md 1.1 共通規約「PIN・トークンの扱い」）。トークン文字列は `sb_secret_`・JWT の形式ではないため `redactSecrets` では伏字にならない（AI判断。形式を決め打ちして誤検出するより、渡さない規則を優先する）。

### 2. ドメイン層の純粋関数（`src/domain/`。いずれも副作用なし・時刻を読まない）
| # | 関数（配置） | 引数 → 戻り値 | 仕様 | 例外・失敗 | テスト観点 |
|---|---|---|---|---|---|
| 1 | `TeamId.create(raw)`（`team/team-id.ts`） | `string → TeamId` | 3〜30文字・`[a-z0-9-]`・先頭末尾は `[a-z0-9]`・予約語でない。順に検査し最初の違反を返す。作成後に変更するメソッドは持たない（AC-109） | `TeamIdError`（`reason`: `TOO_SHORT`→`TOO_LONG`→`INVALID_CHARACTER`→`HYPHEN_AT_EDGE`→`RESERVED`） | 境界（2・3・30・31文字）、先頭末尾のハイフン、大文字・記号・日本語、予約語 |
| 2 | `TeamId.tryCreate(raw)` | `string → TeamId \| null` | `create` が失敗したら例外でなく `null`。URL・端末の記憶・画面入力は必ずこれで検証してから RPC 引数・Realtime のフィルタ・URL に渡す | なし | 不正値は null |
| 3 | `ReservedTeamIds.isReserved(id)`（`team/reserved-team-ids.ts`） | `string → boolean` | 予約語 `LIST`（34語）との完全一致（`kpc-admin` は許可）。DB の `teams.id` の CHECK と同じ集合（試験 `reserved-team-ids-migration.test.ts` が一致を検証） | なし | 34語の全件、`kpc-admin` |
| 4 | `ShareLinkBuilder.publicUrl(team, baseUrl)`（`team/share-link-builder.ts`） | `(TeamId, string) → string` | `${baseUrl}?team=${team.value}`。`baseUrl` は `#`・既存のクエリを含まない公開ページの絶対 URL。運営ページ・開発者ページで共用 | なし | 組み立ての完全一致 |
| 5 | `DisplayMode.fromServer(raw)`（`team/display-mode.ts`） | `string \| null → DisplayMode`（`'practice' \| 'match' \| 'unselected'`） | `'practice'`・`'match'` はそのまま、未知の値・null は `unselected` | なし | 3値・null・未知の値 |
| 6 | `PlayDate.fromInstant(now)`（`practice/play-date.ts`） | `Date → PlayDate` | **日本時間（`Asia/Tokyo`）の日付**（`Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Tokyo'})`）。端末の時刻帯に依存しない。サーバーの「今日」（`(now() at time zone 'Asia/Tokyo')::date`）と一致する | 無効な `Date` は `Intl.DateTimeFormat#formatToParts` が `RangeError`（独自の検査は持たない） | UTC 15:00 境界（JST 0:00）の前後、端末の時刻帯が UTC・JST のどちらでも同じ結果 |
| 7 | `PlayDate.parse(raw)`・`PlayDate.of(raw)` | `string → Result<PlayDate, ValidationIssue>`・`string → PlayDate` | `YYYY-MM-DD` かつ実在する暦の日付（field `playDate`）。`of` は不正で `DomainValidationError` | 同左 | 存在しない日付（2026-02-30）、形式違反 |
| 8 | `PracticeRoundNumber.next(existing)`（`practice/practice-round-number.ts`） | `readonly PracticeRoundNumber[] → Result<PracticeRoundNumber, ValidationIssue>` | 今日のラウンドの最大＋1（空なら 1）。上限 200 超は `OUT_OF_RANGE`（例外にしない） | 値で返す | 空・連番・上限 |
| 9 | `MatchResult.scored(a, b)`（`practice/match-result.ts`） | `(number, number) → PracticeResult<MatchResult>` | 各 0〜30 の整数。範囲外は `RESULT_OUT_OF_RANGE`。同点（0対0 を含む）は結果あり＝引き分け | 値で返す | 0・30・31・負・小数 |
| 10 | `MatchResult.fromDrum(first, second)` | `(number \| null, number \| null) → PracticeResult<MatchResult>` | どちらも null → 結果なし。片方でも動かしたら、動かさない側を 0 として結果あり（AC-069）。半入力は存在しない | 値で返す | null×null・片方のみ・両方 |
| 11 | `MemberId.of(text)`（`practice/member-id.ts`） | `string → MemberId` | **端末が採番する uuid 文字列**（8-4-4-4-12 の16進）。大文字は小文字にそろえる。名前の修正で変わらない。旧「通し番号（数値）」を置換 | 形式違反は `DomainValidationError`（`INVALID_FORMAT`） | 大文字・形式違反 |
| 12 | `MemberId.compare(a, b)` | `(MemberId, MemberId) → number` | 値の辞書順 | なし | 順序 |
| 13 | `PracticeStandings.of(records)`（`practice/practice-standings.ts`） | `readonly ScoredMatchRecord[] → PracticeStandings` | **手元（今日）の記録だけ**を数える。同点は両者 `draws`。並びは勝数↓→得失点差↓→名前。**全期間の通算成績はサーバー集計**（`practice_get_state`・`get_practice_view` の `standings`。function-spec-supabase-schema-and-rpc.md の `private.practice_standings`）。名前の集計は完全一致 | なし | 同点・0対0・並び |

- 廃止（呼び出し元ごと削除）: `PracticeDate`・`MatchScore`（`step` による ±ボタンの増減・99上限）・`PracticeSessionJsonReader`・旧 `MemberId`（数値）・過渡措置の `legacy-member-id.ts`（object-design-shared-logic-domain.md A章7）。

### 3. ポートの引数変更（関数仕様ではなく契約。全体は object-design-shared-logic-domain.md C章）
- `EventRepository`・`MatchTableRepository`・`EventChangeNotifier` は先頭引数に `TeamId` を加えた（例 `loadCurrent(team)`・`start(team, listener)`）。新規: `TeamReader.find(id: TeamId): Promise<TeamSummary | null>`（存在しなければ null。失敗は `DataAccessError`）、`PracticeViewReader.read(team: TeamId): Promise<PracticeView>`（旧 `PracticeSessionRepository` を置換。失敗は `DataAccessError`）。RPC との対応は function-spec-supabase-schema-and-rpc.md の「チーム制・練習 v2」章。

## 変更WF 202612081030-admin-tabs-practice-ui（運営ページの上部タブ化と練習の画面の整理）による変更

> 本変更でドメインの関数仕様が変わったのは、名簿から削除した人がラウンドにいるときの名前の扱い（差し戻し D-044〜D-046 の D-045）だけである。`src/shared/` と、それ以外のドメインの純粋関数（上の2章の #1〜#13）は変更しない。クラス設計の全体は object-design-shared-logic-domain.md（A章5「集約 `PracticeRecord`」）が正で、本章は関数として呼ばれるメソッドと純粋関数の仕様を要約する。

### 1. `PracticeRecord`（`src/domain/practice/practice-record.ts`）の変更
| # | 関数（配置） | 引数 → 戻り値 | 仕様（before → after） | 例外・失敗 | テスト観点 |
|---|---|---|---|---|---|
| 14 | `REMOVED_MEMBER_NAME`（定数） | `'（削除した人）'` | 新規。名簿にも名前の控えにもない人の代替表示 | なし | 値の完全一致 |
| 15 | `PracticeRecord.displayNameOf(id)` | `MemberId → string` | **新規**。名簿にいればその名前、いなければ `formerNames.get(id.value)`、どちらも無ければ `REMOVED_MEMBER_NAME`。旧: 名簿にいない ID は `nameOf` で例外になり画面が壊れた（PRR-11）。成績（`scoredRecords`）と `saveRound` の名前に使う。ID の文字列（UUID・合成 ID）は出さない | なし（例外を投げない） | 名簿 → 控え → 代替の3段・控えの名前が成績に出る |
| 16 | `PracticeRecord.formerNames`（読み取り専用フィールド） | `ReadonlyMap<string, string>`（`MemberId.value` → 名前） | **新規**。名簿から削除した人（ラウンドにいた人）の名前の控え。サーバーの `practice_matches`（p1a〜p2b）・`practice_rounds.rest_names` の名前のスナップショットに当たる。端末の写し（envelope）には追加保存せず、読み込み時に `practice-state-mapper` が再構成する | — | 削除→控えに入る・ラウンドにいない人は入らない |
| 17 | `PracticeRecord.restore(parts)` | `{ roster, matchups, settings, rounds, formerNames? } → PracticeRecord` | `formerNames` を**省略可**の引数に追加（省略時は空） | なし | 省略時は空・指定時は保持 |
| 18 | `PracticeRecord.removeMember(id)` | `MemberId → PracticeResult<PracticeRecord>` | 旧: 行ごと削除し設定・参照を外す。新: 加えて、**今日のラウンド（試合・休み）の参加者にいた人の名前を `formerNames` に控える** | `MEMBER_NOT_FOUND` | ラウンドにいた人だけ控える・いなければ控えない |
| 19 | `PracticeRecord.replaceLatestRound(plan, matchIds)` | `(RoundPlan, readonly string[]) → PracticeResult<PracticeRecord>` | 旧: 最新ラウンドの参加者のまま作り直す。新: **名簿にいない人（削除した人）を参加者から外して**作り直す。番号・日付・結果の初期化は従来どおり。入力の `plan` は `forRedo` が同じ前提で作る | `NO_ROUND` | 削除した人が参加者から外れる |
| 20 | `RecordPairingContextBuilder.forRedo(record, today, courtCount)`（`pairing-context.ts`） | `→ PairingContext \| null` | 旧: 参加者は最新ラウンドの `participants`。新: **名簿にいない人を参加者と `newcomers` から外す**。直前の配置（試合・休み）に名簿にいない人がいるときは `previous = null`（再現できない配置を「避ける・返す」対象にしない）。ラウンドがなければ null。外した結果が4人未満なら `PairingPlanner.plan` が `NOT_ENOUGH_PARTICIPANTS` を返す | なし（null で返す） | 削除した人がいる直前配置で `previous` が null・参加者から外れる |

- 廃止・変更なし: `setAllParticipation`・`clearResult`・`clearAllMatches` はドメインの操作として**残す**（運営画面の入口だけ削除。未送信の旧種別の再送・`clearAll` の互換のため。AC-057・058・068・069・071 の不変条件は変更しない）。`standings`・`scoredRecords` は名簿にいない人を `displayNameOf` の名前で出す（旧: ID 文字列）。

### 2. `practice-state-mapper.ts`（`src/infrastructure/admin/`）の純粋関数
| # | 関数 | 引数 → 戻り値 | 仕様 | 例外・失敗 | テスト観点 |
|---|---|---|---|---|---|
| 21 | 合成 ID の生成（非公開。`fnv1a(text, seed)` と ID の組み立て） | `string（名前） → MemberId` | **新規**。名簿にいない名前（試合・休みに名前の控えだけが残る人）に、名前から決まる ID を割り当てる。形式は uuid（8-4-4-4-12）で先頭8桁が `ffffffff`（サーバーが振る行 ID と区別）。FNV-1a（32bit。暗号用途ではない）を2種の種（`0x811c9dc5`・`0x9747b28c`）で計算し、同じ名前なら読み込みのたびに同じ ID。名簿に同名の人がいれば名簿の ID を優先する。割り当てた ID と名前は `formerNames` に入れる。サーバーには送らない（`saveRound` は名前だけを送る） | なし | 同じ名前で同じ ID・先頭 `ffffffff`・名簿優先・`MemberId.of` が受理する形 |
| 22 | `mapPracticeState(envelope: Json): PracticeState` | 変更点のみ | 試合・休みの名前が名簿にいないとき、上の合成 ID を割り当てて `PracticeRecord.restore({ …, formerNames })` に渡す（旧: 名簿にいない名前は ID なしで扱った） | JSON の形が想定外なら失敗として扱う（ポート側で包む） | 削除した人が試合にいる状態で読み込める（PRR-11 の再現）・同名の再読み込みで ID が不変 |

### 3. 補足
- 削除した人と同じ名前への改名で読み込みが失敗しうる点、`formerNames` が消えない点、名前の控えの3段フォールバックの二重実装は、独立レビューの Low 指摘として pending-issues.md で管理する（設計・コードは変更しない。design-sync-log.md「未同期として残すもの」）。
