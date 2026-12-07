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
- **処理概要**: 端末の現地の日付を `YYYY-MM-DD` に整形する（練習会の日付の初期値。`main.ts` が `PracticeWorkspace` に注入する。ドメインは時刻を読まない）。
- **依存**: なし（共通の純粋関数）。
- **テスト観点**: 月・日の0埋め、年またぎ、端末の現地時間であること。
