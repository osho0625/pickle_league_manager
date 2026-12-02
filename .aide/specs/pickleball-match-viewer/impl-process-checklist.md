# 工程チェック表

> impl-task-planning (aide-powers skill)「工程チェック表の生成（必須）」に従い、1工程=1行で生成した。行キーはサブタスクID単位（サブタスクがない親タスクは親タスクID）。担当本人が自分の行のみを更新する。

## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。非プログラム成果物でスキップする工程。output に判定理由）
- ⏸ 保留 : 実行不能・実行見送りで未完了（理由と再開条件を output に記入。完了扱い（✅ done）にしない。pending-issues.md に解消項目を登録する。全工程 ✅ done／➖ skip の条件を満たさないため、解消するまで実装WFの最終チェックに進めない）

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| 8::implement | 8 | resolveLogLevel / LogLevel | 実装 | ✅ done | micro-impl-agent代行(implement) | 先行作成済みの src/shared/log-level.ts を設計(function-spec resolveLogLevel)と全行照合して採用。WARN→WARNING・大小文字無視・空白除去・不正値INFOを確認。 |
| 8::write_test | 8 | resolveLogLevel / LogLevel | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/shared/log-level.test.ts（先行作成）を全行確認。各値・小文字・WARN・空白・undefined・空・不正値・既定INFO・重み表を網羅(12件)。 |
| 8::run_test | 8 | resolveLogLevel / LogLevel | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/shared: 55件中 log-level 12件パス。観点網羅OK。 |
| 8::spec_review | 8 | resolveLogLevel / LogLevel | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。LogLevel型・重み(10/20/30/40)・WARN扱い・不正値INFO・副作用なし・例外なしを照合。LOG_LEVEL_WEIGHT/DEFAULT_LOG_LEVEL のexportは設計記載の重み/既定値の公開で乖離ではない(AI判断)。import @/ ルール違反なし。 |
| 8::quality_review | 8 | resolveLogLevel / LogLevel | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名OK、マジックナンバーは定数表、ダミー無し、テストは実値で独立、モック無し。 |
| 9.1::implement | 9.1 | formatLogLine | 実装 | ✅ done | micro-impl-agent代行(implement) | 先行作成済み formatLogLine を設計と照合し採用。形式[ISO] [LEVEL] module: message、メッセージ伏字、無効日時は0000-00-00T00:00:00.000Zで例外なし。 |
| 9.1::write_test | 9.1 | formatLogLine | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/shared/log-format.test.ts 新規。設計例の完全一致・4レベル・秘密キー伏字・無効日時・空メッセージ。 |
| 9.1::run_test | 9.1 | formatLogLine | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | log-format 14件パス(shared 計55件)。 |
| 9.1::spec_review | 9.1 | formatLogLine | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。書式・redact依存・無効Date代替・例外なしが設計どおり。 |
| 9.1::quality_review | 9.1 | formatLogLine | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化済み、TSDoc有、命名規約OK。 |
| 9.2::implement | 9.2 | redactSecrets | 実装 | ✅ done | micro-impl-agent代行(implement) | 先行作成済み redactSecrets を採用。sb_secret_ と JWT3分割を[REDACTED]へ。 |
| 9.2::write_test | 9.2 | redactSecrets | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | redactSecrets 6ケース(秘密キー・JWT・通常文・複数・空文字・第3セグメント欠落)。 |
| 9.2::run_test | 9.2 | redactSecrets | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | パス(上記同一ラン)。 |
| 9.2::spec_review | 9.2 | redactSecrets | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。仕様(秘密キー・JWT置換、通常文不変、複数出現)を満たす。PINは検出対象外と明記済み。 |
| 9.2::quality_review | 9.2 | redactSecrets | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。正規表現は定数化・TSDoc有。 |
| 10::implement | 10 | createLogger / Logger / LogSink | 実装 | ✅ done | micro-impl-agent代行(implement) | 先行作成済み createLogger/Logger/LogSink/LoggerOptions を設計と照合し採用。しきい値・sink写像(warning→warn)・cause付与(redact・DEBUG時スタック)・sink例外の内部捕捉。 |
| 10::write_test | 10 | createLogger / Logger / LogSink | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/shared/logger.test.ts 新規(14件)。4しきい値・既定の環境変数連動・cause(Error/非Error/秘密/スタック有無)・例外sink・console既定。出力先は実体(RecordingSink)でスタブではない。 |
| 10::run_test | 10 | createLogger / Logger / LogSink | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | logger 14件パス。 |
| 10::spec_review | 10 | createLogger / Logger / LogSink | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の引数・戻り値・副作用・例外(捕捉して握りつぶす)・依存(formatLogLine/resolveLogLevel)と一致。握りつぶしは設計書に明記された例外(AI判断として設計済み)。 |
| 10::quality_review | 10 | createLogger / Logger / LogSink | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。try範囲は出力呼び出しのみ。空catchは設計根拠をコメントで明示。ログ二重計上なし。 |
| 11::implement | 11 | formatClock | 実装 | ✅ done | micro-impl-agent代行(implement) | 先行作成済み formatClock を採用。ゼロ埋め・秒オプション・NaNでRangeError。 |
| 11::write_test | 11 | formatClock | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/shared/format-clock.test.ts 新規(7件)。設計例19:05/19:05:08・0時台・59秒・無効日時。ローカル時刻コンストラクタで作成。 |
| 11::run_test | 11 | formatClock | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | format-clock 7件パス。 |
| 11::spec_review | 11 | formatClock | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計と完全一致。 |
| 11::quality_review | 11 | formatClock | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。pad2ヘルパー・TSDoc有。 |
| 12::implement | 12 | readConnectionConfig / ConfigurationError | 実装 | ✅ done | micro-impl-agent代行(implement) | 先行作成済み readConnectionConfig/ConfigurationError/SupabaseConnectionConfig を採用。メッセージは変数名のみ・値を含めない。 |
| 12::write_test | 12 | readConnectionConfig / ConfigurationError | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/shared/connection-config.test.ts 新規(8件)。両方あり・空白除去・片方欠け(2)・両方欠け・空白のみ・値の非漏えい・ConfigurationError。 |
| 12::run_test | 12 | readConnectionConfig / ConfigurationError | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | connection-config 8件パス。 |
| 12::spec_review | 12 | readConnectionConfig / ConfigurationError | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の例外メッセージ書式「設定が不足しています: VAR」と一致、キー形式検証は対象外(責務分離)。 |
| 12::quality_review | 12 | readConnectionConfig / ConfigurationError | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。error.name設定・TSDoc有。 |
| 15.1::implement | 15.1 | normalizeText | 実装 | ✅ done | micro-impl-agent代行(implement) | text-rules.ts normalizeText: NFKC→空白畳み→trim。 |
| 15.1::write_test | 15.1 | normalizeText | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 全角英数・半角カナ・全角空白・連続空白・空白のみ・全角区切り(／，)の7ケース。 |
| 15.1::run_test | 15.1 | normalizeText | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/common/text-rules.test.ts: 26件パス(unit全体 542件パス) |
| 15.1::spec_review | 15.1 | normalizeText | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。NFKC→前後空白除去→連続空白1つに畳むの手順と一致。 |
| 15.1::quality_review | 15.1 | normalizeText | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。純粋関数・TSDoc有。 |
| 15.2::implement | 15.2 | countCodePoints | 実装 | ✅ done | micro-impl-agent代行(implement) | countCodePoints: Array.from で数える。 |
| 15.2::write_test | 15.2 | countCodePoints | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | ASCII・日本語・絵文字(サロゲート)・空文字。 |
| 15.2::run_test | 15.2 | countCodePoints | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/common/text-rules.test.ts: 26件パス(unit全体 542件パス) |
| 15.2::spec_review | 15.2 | countCodePoints | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。Unicodeコードポイント数(Array.from)の設計と一致。 |
| 15.2::quality_review | 15.2 | countCodePoints | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。1行実装・TSDoc有。 |
| 15.3::implement | 15.3 | hasForbiddenChar | 実装 | ✅ done | micro-impl-agent代行(implement) | hasForbiddenChar: /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/u。 |
| 15.3::write_test | 15.3 | hasForbiddenChar | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 制御・書式・行/段落区切り・<・>の8禁止ケースと許可6ケース。 |
| 15.3::run_test | 15.3 | hasForbiddenChar | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/common/text-rules.test.ts: 26件パス(unit全体 542件パス) |
| 15.3::spec_review | 15.3 | hasForbiddenChar | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。禁止文字(Cc/Cf/Zl/Zp・<・>)と一致。 |
| 15.3::quality_review | 15.3 | hasForbiddenChar | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。正規表現は定数化。 |
| 16::implement | 16 | DomainError 系7例外 | 実装 | ✅ done | micro-impl-agent代行(implement) | domain-errors.ts: DomainError(code)・DomainValidationError(issues)・SlotNotFoundError・SlotNotOpenError・NotRestPlayerError(ref,playerName)・CourtInUseError・RoundOutOfRangeError(target,roundCount／null)。型循環は import type のみ。 |
| 16::write_test | 16 | DomainError 系7例外 | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 7例外すべての継承・code・保持情報・メッセージ。 |
| 16::run_test | 16 | DomainError 系7例外 | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/errors/domain-errors.test.ts: 9件パス(unit全体 542件パス) |
| 16::spec_review | 16 | DomainError 系7例外 | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。例外7種の継承・保持情報を照合。乖離2件(NotRestPlayerError.name→playerName、RoundOutOfRangeError.roundCount を null 許容)は FAIL_DESIGN と判定し design-sync で設計書を更新済み(Error.name衝突回避・previous の上限なし)。 |
| 16::quality_review | 16 | DomainError 系7例外 | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。1ファイルに例外クラスを集約(program-structure.md 3.2・4で定義済みの例外)。cause対応(options)・機密情報を含まないメッセージ。 |
| 17::implement | 17 | DataAccessError | 実装 | ✅ done | micro-impl-agent代行(implement) | data-access-error.ts: DataAccessError(kind 4種, message, cause?)。cause は標準 Error.cause に保持。 |
| 17::write_test | 17 | DataAccessError | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 4 kind・継承・cause有無・非Error cause。 |
| 17::run_test | 17 | DataAccessError | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/errors/data-access-error.test.ts: 7件パス(unit全体 542件パス) |
| 17::spec_review | 17 | DataAccessError | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。kind 4種・cause?・DomainError継承を照合。インフラ型を持ち込まない。 |
| 17::quality_review | 17 | DataAccessError | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。cause 未指定時は cause プロパティを作らない。 |
| 18::implement | 18 | EventId | 実装 | ✅ done | micro-impl-agent代行(implement) | event-id.ts: EventId.of(UUID小文字36桁)・value・equals。 |
| 18::write_test | 18 | EventId | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 正常・8種の不正形式(大文字/32桁/35・37文字/空白/非16進)・equals。 |
| 18::run_test | 18 | EventId | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/names/event-id.test.ts: 11件パス(unit全体 542件パス) |
| 18::spec_review | 18 | EventId | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。UUID形式・of/equals と一致。採番しない。 |
| 18::quality_review | 18 | EventId | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。正規表現を定数化。 |
| 19::implement | 19 | PlayerName | 実装 | ✅ done | micro-impl-agent代行(implement) | player-name.ts: parse/of/isOpenToken/key/equals。NFKC・空白畳み・1〜20字・禁止文字・区切り文字(・/,、)・予約語OPEN。 |
| 19::write_test | 19 | PlayerName | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 正規化・20/21文字境界・絵文字・禁止文字4・区切り7・予約語6・OPEN含む名前許可・isOpenToken・key/equals。 |
| 19::run_test | 19 | PlayerName | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/names/player-name.test.ts: 38件パス(unit全体 542件パス) |
| 19::spec_review | 19 | PlayerName | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。共通の制約値(1〜20・禁止文字・区切り・OPEN予約語)・Result戻り・isOpenToken静的メソッドを照合。 |
| 19::quality_review | 19 | PlayerName | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。境界値(20/21)・異常系(全 code)を網羅。if/elseの分岐は早期returnで網羅。 |
| 20::implement | 20 | TeamName | 実装 | ✅ done | micro-impl-agent代行(implement) | team-name.ts: parse/of・1〜20字・禁止文字(区切り・OPENは許可)。 |
| 20::write_test | 20 | TeamName | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 正規化・20/21境界・空・禁止文字・区切りとOPEN許可。 |
| 20::run_test | 20 | TeamName | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/names/team-name.test.ts: 9件パス(unit全体 542件パス) |
| 20::spec_review | 20 | TeamName | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。チーム名の制約(1〜20・禁止文字)と一致。参加者名の追加禁止は適用しない。 |
| 20::quality_review | 20 | TeamName | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。PlayerName/EventName と同形の検証。共通化は text-rules の関数で済ませている。 |
| 21::implement | 21 | TeamNames | 実装 | ✅ done | micro-impl-agent代行(implement) | team-names.ts: TeamNames.of・team1/team2・label()。 |
| 21::write_test | 21 | TeamNames | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 保持・label・同名許可。 |
| 21::run_test | 21 | TeamNames | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/names/team-names.test.ts: 3件パス(unit全体 542件パス) |
| 21::spec_review | 21 | TeamNames | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。`チーム名 VS チーム名` ラベル・同名許可(YAGNI)と一致。 |
| 21::quality_review | 21 | TeamNames | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変・TSDoc有。 |
| 22::implement | 22 | EventName | 実装 | ✅ done | micro-impl-agent代行(implement) | event-name.ts: parse/of・1〜40字・禁止文字。 |
| 22::write_test | 22 | EventName | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 正規化・40/41境界・21字許可・空・禁止文字。 |
| 22::run_test | 22 | EventName | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/names/event-name.test.ts: 9件パス(unit全体 542件パス) |
| 22::spec_review | 22 | EventName | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。イベント名の制約(1〜40・禁止文字)と一致。 |
| 22::quality_review | 22 | EventName | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。境界値・異常系を網羅。 |
| 23::implement | 23 | TimeOfDay | 実装 | ✅ done | micro-impl-agent代行(implement) | time-of-day.ts: of/parse/plusMinutes/format/compareTo/totalMinutes。0〜1439分・24時間折り返し。 |
| 23::write_test | 23 | TimeOfDay | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | of境界(0:00・23:59・範囲外6種)・parse(8正常・空・不正書式7・範囲外4)・折り返し(0:00跨ぎ・負)・format・compareTo。 |
| 23::run_test | 23 | TimeOfDay | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/schedule/time-of-day.test.ts: 40件パス(unit全体 542件パス) |
| 23::spec_review | 23 | TimeOfDay | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。分単位0〜1439・HH:MM/HH:MM:SS 両対応・plusMinutes の24時間折り返しを照合(parse の戻り型は design-sync #7)。 |
| 23::quality_review | 23 | TimeOfDay | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。マジックナンバーは定数化(MINUTES_PER_HOUR等)。負の剰余も正規化。 |
| 24::implement | 24 | CourtId | 実装 | ✅ done | micro-impl-agent代行(implement) | court-id.ts: parse/of/all/upTo/isWithin/compareTo/letter/index。インスタンスは6個を共有。 |
| 24::write_test | 24 | CourtId | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | A〜F・正規化(a/ｂ/Ｃ/空白)・不正6種・all(防御コピー)・upTo(1/3/6と範囲外5種)・isWithin・compareTo。 |
| 24::run_test | 24 | CourtId | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/schedule/court-id.test.ts: 31件パス(unit全体 542件パス) |
| 24::spec_review | 24 | CourtId | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。A〜F・NFKC・大文字化・index(A=0)・upTo・isWithin を照合。 |
| 24::quality_review | 24 | CourtId | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。static 配列は readonly・all() は複製を返す。 |
| 25::implement | 25 | EventSettings | 実装 | ✅ done | micro-impl-agent代行(implement) | event-settings.ts: DEFAULT(19:25・8分・6コート)・parse(欄ごと全指摘)・of・courtIds。 |
| 25::write_test | 25 | EventSettings | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | DEFAULT・文字列/数値入力・全角数字・試合の長さ1/60境界・コート数1/6境界・全欄不正・全欄空・非整数。 |
| 25::run_test | 25 | EventSettings | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/schedule/event-settings.test.ts: 22件パス(unit全体 542件パス) |
| 25::spec_review | 25 | EventSettings | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。DEFAULT値・parseが欄ごとの問題を全て返す・1〜60/1〜6の制約を照合(of/RawEventSettings は design-sync #8)。 |
| 25::quality_review | 25 | EventSettings | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。整数欄の検証を parseIntegerField に集約。定数化済み。 |
| 26::implement | 26 | RoundNumber | 実装 | ✅ done | micro-impl-agent代行(implement) | round-number.ts: of/parse/value/equals/compareTo。1〜30。静的定数 MAX=30 を追加(design-sync #4)。 |
| 26::write_test | 26 | RoundNumber | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 1/30境界・0/31/-1/1.5/NaN/Infinity・equals・compareTo・MAX。 |
| 26::run_test | 26 | RoundNumber | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/schedule/round-number.test.ts: 16件パス(unit全体 542件パス) |
| 26::spec_review | 26 | RoundNumber | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。1〜30の整数制約・parse/of・equals/compareTo を照合。 |
| 26::quality_review | 26 | RoundNumber | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。境界値(1・30・0・31)を網羅。 |
| 27::implement | 27 | CurrentRound | 実装 | ✅ done | micro-impl-agent代行(implement) | current-round.ts: NOT_STARTED・of(n,roundCount)・isNotStarted・roundNumber・toInt・next・previous・canGoNext・canGoPrevious。 |
| 27::write_test | 27 | CurrentRound | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | of(0/1/7/14/超過/試合表空/負・小数)・next(未開始→1/最終で例外/試合表空)・previous(1→未開始/未開始で例外)・canGo*。 |
| 27::run_test | 27 | CurrentRound | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/schedule/current-round.test.ts: 21件パス(unit全体 542件パス) |
| 27::spec_review | 27 | CurrentRound | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。0=未開始〜roundCount・next/previous の端での RoundOutOfRangeError を照合(of の例外種別は design-sync #6)。 |
| 27::quality_review | 27 | CurrentRound | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。端のロジックは canGoNext/canGoPrevious に集約して二重定義しない。 |
| 28::implement | 28 | RoundSchedule | 実装 | ✅ done | micro-impl-agent代行(implement) | round-schedule.ts: of/startTimeOf/timesFor。開始時刻+(n-1)×試合の長さ。 |
| 28::write_test | 28 | RoundSchedule | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 設計例(19:25/19:33/19:41)・14ラウンド目21:09・別設定・0時折り返し・timesFor(0/3/30/範囲外4種)。 |
| 28::run_test | 28 | RoundSchedule | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/schedule/round-schedule.test.ts: 13件パス(unit全体 542件パス) |
| 28::spec_review | 28 | RoundSchedule | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の計算式と例(19:25・8分)と一致。 |
| 28::quality_review | 28 | RoundSchedule | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。純粋計算・不正入力は DomainValidationError。 |
| 29::implement | 29 | Slot | 実装 | ✅ done | micro-impl-agent代行(implement) | slot.ts: Slot.named/open/isOpen/name/equals(Named・Open の2種)。 |
| 29::write_test | 29 | Slot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | named・open・equals(同名/別名/OPEN同士/名前付きとOPEN双方向)。 |
| 29::run_test | 29 | Slot | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/slot.test.ts: 6件パス(unit全体 542件パス) |
| 29::spec_review | 29 | Slot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。Named/Openの2種・不変・equals を照合。 |
| 29::quality_review | 29 | Slot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。null と PlayerName の2状態をコンストラクタ1つで表現(クラス階層なし=設計どおり)。 |
| 30::implement | 30 | SlotPosition | 実装 | ✅ done | micro-impl-agent代行(implement) | slot-position.ts: of(0〜3)・定数4種・pairIndex・partner・index。 |
| 30::write_test | 30 | SlotPosition | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | of(4正常・範囲外4)・pairIndex・partner(往復)。 |
| 30::run_test | 30 | SlotPosition | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/slot-position.test.ts: 11件パス(unit全体 542件パス) |
| 30::spec_review | 30 | SlotPosition | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。0〜3・PAIR1_FIRST等の定数・pairIndex・partner を照合(index 追加は design-sync #5)。 |
| 30::quality_review | 30 | SlotPosition | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。XORによる相方位置はコメント無しでも of(n)+定数表で意図が明確。 |
| 31::implement | 31 | SlotRef | 実装 | ✅ done | micro-impl-agent代行(implement) | slot-ref.ts: SlotRef.of・round/court/position・equals。 |
| 31::write_test | 31 | SlotRef | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 保持・equals(全一致/ラウンド・コート・位置の相違)。 |
| 31::run_test | 31 | SlotRef | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/slot-ref.test.ts: 5件パス(unit全体 542件パス) |
| 31::spec_review | 31 | SlotRef | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。3要素必須・equals と一致。 |
| 31::quality_review | 31 | SlotRef | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変・TSDoc有。 |
| 32::implement | 32 | Pair | 実装 | ✅ done | micro-impl-agent代行(implement) | pair.ts: of/slots/names/isFullyOpen/withSlot。片方OPENを許容。 |
| 32::write_test | 32 | Pair | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | slots順序・names(OPEN除外/両OPEN)・isFullyOpen3通り・withSlot(0/1/元を変更しない)。 |
| 32::run_test | 32 | Pair | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/pair.test.ts: 10件パス(unit全体 542件パス) |
| 32::spec_review | 32 | Pair | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。常に2枠・片方OPEN許容・withSlot(0／1) を照合。 |
| 32::quality_review | 32 | Pair | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変・flatMapで簡潔に実装。 |
| 33.1::implement | 33.1 | Match.of | 実装 | ✅ done | micro-impl-agent代行(implement) | match.ts Match.of(round,court,pair1,pair2)。 |
| 33.1::write_test | 33.1 | Match.of | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | of が各プロパティを保持。 |
| 33.1::run_test | 33.1 | Match.of | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match.test.ts: 13件パス(unit全体 542件パス) |
| 33.1::spec_review | 33.1 | Match.of | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。識別(round,court)・読み取り専用プロパティと一致。 |
| 33.1::quality_review | 33.1 | Match.of | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変。 |
| 33.2::implement | 33.2 | Match.slotAt | 実装 | ✅ done | micro-impl-agent代行(implement) | slotAt(position): 位置0〜3の枠を返す。 |
| 33.2::write_test | 33.2 | Match.slotAt | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 4位置すべての枠。 |
| 33.2::run_test | 33.2 | Match.slotAt | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match.test.ts: 13件パス(unit全体 542件パス) |
| 33.2::spec_review | 33.2 | Match.slotAt | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。位置→ペア→枠の対応が設計どおり。 |
| 33.2::quality_review | 33.2 | Match.slotAt | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。剰余で位置を決めるが SlotPosition.pairIndex と整合。 |
| 33.3::implement | 33.3 | Match.withSlot | 実装 | ✅ done | micro-impl-agent代行(implement) | withSlot(position, slot): 差し替えた新しいMatch。 |
| 33.3::write_test | 33.3 | Match.withSlot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 4位置の差し替え・元を変更しない・round/court保持。 |
| 33.3::run_test | 33.3 | Match.withSlot | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match.test.ts: 13件パス(unit全体 542件パス) |
| 33.3::spec_review | 33.3 | Match.withSlot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。新しいインスタンスを返す不変更新と一致。 |
| 33.3::quality_review | 33.3 | Match.withSlot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。Pair.withSlot に委譲。 |
| 33.4::implement | 33.4 | Match.participants | 実装 | ✅ done | micro-impl-agent代行(implement) | participants(): 名前あり枠の名前を重複除去して返す。 |
| 33.4::write_test | 33.4 | Match.participants | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 4名・OPEN除外・同名重複。 |
| 33.4::run_test | 33.4 | Match.participants | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match.test.ts: 13件パス(unit全体 542件パス) |
| 33.4::spec_review | 33.4 | Match.participants | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。重複除去・OPEN除外と一致。 |
| 33.4::quality_review | 33.4 | Match.participants | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。Map で重複除去(出現順保持)。 |
| 33.5::implement | 33.5 | Match.includes | 実装 | ✅ done | micro-impl-agent代行(implement) | includes(name): 名前あり枠に名前があるか。 |
| 33.5::write_test | 33.5 | Match.includes | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 参加者・非参加者・元OPENへ割当済みの名前。 |
| 33.5::run_test | 33.5 | Match.includes | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match.test.ts: 13件パス(unit全体 542件パス) |
| 33.5::spec_review | 33.5 | Match.includes | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。名前あり枠のみ判定(OPENは対象外)と一致。 |
| 33.5::quality_review | 33.5 | Match.includes | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。participants に委譲。 |
| 34::implement | 34 | Roster | 実装 | ✅ done | micro-impl-agent代行(implement) | roster.ts: parse(Result・全指摘)/of/EMPTY/team1/team2/allNames/contains/teamOf/isEmpty/size。重複(チーム跨ぎ含む)と50名上限。 |
| 34::write_test | 34 | Roster | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | parse(正常・空行無視・正規化・空・重複同一/チーム跨ぎ/正規化後・不正名・長い名・50/51名・複合指摘)・of・各アクセサ。 |
| 34::run_test | 34 | Roster | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/roster.test.ts: 20件パス(unit全体 542件パス) |
| 34::spec_review | 34 | Roster | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。空行無視・重複不可(チーム跨ぎ)・1チーム50名・allNames順・teamOf を照合。 |
| 34::quality_review | 34 | Roster | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。指摘は欄(team1/team2)と行番号(params.line)で返す。ログ・例外握りつぶし無し。 |
| 35.1::implement | 35.1 | MatchTable.create | 実装 | ✅ done | micro-impl-agent代行(implement) | create: 不変条件(0件/ラウンド連続/コート重複)を検証し、ラウンド・コート順に整列して生成。 |
| 35.1::write_test | 35.1 | MatchTable.create | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | create(整列・0件・欠番・1始まりでない・コート重複・別ラウンド同コート・30ラウンド)。 |
| 35.1::run_test | 35.1 | MatchTable.create | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.1::spec_review | 35.1 | MatchTable.create | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。create の例外条件(0件/連続でない/コート重複)と一致(指摘コードは design-sync #11)。 |
| 35.1::quality_review | 35.1 | MatchTable.create | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.2::implement | 35.2 | MatchTable.roundCount | 実装 | ✅ done | micro-impl-agent代行(implement) | roundCount: 最大ラウンド番号。 |
| 35.2::write_test | 35.2 | MatchTable.roundCount | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | sample 3ラウンド。 |
| 35.2::run_test | 35.2 | MatchTable.roundCount | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.2::spec_review | 35.2 | MatchTable.roundCount | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。最大ラウンド番号と一致。 |
| 35.2::quality_review | 35.2 | MatchTable.roundCount | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.3::implement | 35.3 | MatchTable.matchesOf | 実装 | ✅ done | micro-impl-agent代行(implement) | matchesOf(round): そのラウンドの試合(コート順)。 |
| 35.3::write_test | 35.3 | MatchTable.matchesOf | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | R2のA/B順・存在しないラウンドは空。 |
| 35.3::run_test | 35.3 | MatchTable.matchesOf | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.3::spec_review | 35.3 | MatchTable.matchesOf | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。コート順・空配列と一致。 |
| 35.3::quality_review | 35.3 | MatchTable.matchesOf | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.4::implement | 35.4 | MatchTable.highestUsedCourt | 実装 | ✅ done | micro-impl-agent代行(implement) | highestUsedCourt: 使用中の最大コート。 |
| 35.4::write_test | 35.4 | MatchTable.highestUsedCourt | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | A・B使用時B、Cのみ使用時C。 |
| 35.4::run_test | 35.4 | MatchTable.highestUsedCourt | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.4::spec_review | 35.4 | MatchTable.highestUsedCourt | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。Event.changeSettings へ渡す値として妥当。 |
| 35.4::quality_review | 35.4 | MatchTable.highestUsedCourt | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.5::implement | 35.5 | MatchTable.participantsOf | 実装 | ✅ done | micro-impl-agent代行(implement) | participantsOf(round): 出場者(OPEN割当を含む・重複除去)。 |
| 35.5::write_test | 35.5 | MatchTable.participantsOf | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | R1の8名・R2のOPEN除外。 |
| 35.5::run_test | 35.5 | MatchTable.participantsOf | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.5::spec_review | 35.5 | MatchTable.participantsOf | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。出場者の定義と一致。 |
| 35.5::quality_review | 35.5 | MatchTable.participantsOf | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.6::implement | 35.6 | MatchTable.restPlayersOf | 実装 | ✅ done | micro-impl-agent代行(implement) | restPlayersOf(round, roster): 名簿順の休憩者(保存しない算出値)。 |
| 35.6::write_test | 35.6 | MatchTable.restPlayersOf | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | R1/R2・空名簿・OPEN割当後・休憩者。 |
| 35.6::run_test | 35.6 | MatchTable.restPlayersOf | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.6::spec_review | 35.6 | MatchTable.restPlayersOf | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。休憩者=名簿−出場者(名簿順)と一致。 |
| 35.6::quality_review | 35.6 | MatchTable.restPlayersOf | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.7::implement | 35.7 | MatchTable.appears | 実装 | ✅ done | micro-impl-agent代行(implement) | appears(name): いずれかの枠に名前があるか。 |
| 35.7::write_test | 35.7 | MatchTable.appears | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 登場者・名簿のみの人・OPEN割当後。 |
| 35.7::run_test | 35.7 | MatchTable.appears | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.7::spec_review | 35.7 | MatchTable.appears | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。「試合表のどこかに名前がある」と一致。 |
| 35.7::quality_review | 35.7 | MatchTable.appears | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.8::implement | 35.8 | MatchTable.slotAt | 実装 | ✅ done | micro-impl-agent代行(implement) | slotAt(ref): 枠を返す。 |
| 35.8::write_test | 35.8 | MatchTable.slotAt | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 名前あり・OPEN・存在しないラウンド/コートで SlotNotFoundError(ref保持)。 |
| 35.8::run_test | 35.8 | MatchTable.slotAt | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.8::spec_review | 35.8 | MatchTable.slotAt | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。SlotNotFoundError 条件と一致。 |
| 35.8::quality_review | 35.8 | MatchTable.slotAt | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.9::implement | 35.9 | MatchTable.renameSlot | 実装 | ✅ done | micro-impl-agent代行(implement) | renameSlot(ref, name): 名前変更(名前あり・OPEN可)。 |
| 35.9::write_test | 35.9 | MatchTable.renameSlot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 他の枠を変更しない・OPEN枠・名簿外名/同名重複も拒否しない・元を変更しない・存在しない枠。 |
| 35.9::run_test | 35.9 | MatchTable.renameSlot | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.9::spec_review | 35.9 | MatchTable.renameSlot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。名簿外は拒否しない(警告は呼び出し側)・SlotNotFoundError と一致。 |
| 35.9::quality_review | 35.9 | MatchTable.renameSlot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.10::implement | 35.10 | MatchTable.openSlot | 実装 | ✅ done | micro-impl-agent代行(implement) | openSlot(ref): OPEN化(冪等)。 |
| 35.10::write_test | 35.10 | MatchTable.openSlot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 名前→OPEN・既OPENの冪等・存在しない枠・OPEN化後の休憩者。 |
| 35.10::run_test | 35.10 | MatchTable.openSlot | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.10::spec_review | 35.10 | MatchTable.openSlot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。UC-020・冪等・SlotNotFoundError と一致。 |
| 35.10::quality_review | 35.10 | MatchTable.openSlot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.11::implement | 35.11 | MatchTable.assignRestPlayer | 実装 | ✅ done | micro-impl-agent代行(implement) | assignRestPlayer(ref, name, roster): OPEN枠へ休憩者を割当。 |
| 35.11::write_test | 35.11 | MatchTable.assignRestPlayer | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 正常・SlotNotOpen・NotRestPlayer(出場者/名簿外/名簿空/他ラウンドのみ休憩)・SlotNotFound優先。 |
| 35.11::run_test | 35.11 | MatchTable.assignRestPlayer | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.11::spec_review | 35.11 | MatchTable.assignRestPlayer | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。例外3種とその判定順(存在→OPEN→休憩者)と一致。 |
| 35.11::quality_review | 35.11 | MatchTable.assignRestPlayer | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 35.12::implement | 35.12 | MatchTable.namesNotIn | 実装 | ✅ done | micro-impl-agent代行(implement) | namesNotIn(roster): 試合表にあって名簿に無い名前(登場順・重複除去)。 |
| 35.12::write_test | 35.12 | MatchTable.namesNotIn | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 全員在籍で空・2名不在・名簿空で空配列。 |
| 35.12::run_test | 35.12 | MatchTable.namesNotIn | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table/match-table.test.ts: 44件パス(unit全体 542件パス) |
| 35.12::spec_review | 35.12 | MatchTable.namesNotIn | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。名簿が空なら空配列と一致。 |
| 35.12::quality_review | 35.12 | MatchTable.namesNotIn | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新・例外は設計の Raises と一致・TSDoc有。 |
| 36.1::implement | 36.1 | Event.restore | 実装 | ✅ done | micro-impl-agent代行(implement) | restore(props): 版数・日時を検証して再構成。 |
| 36.1::write_test | 36.1 | Event.restore | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | restore(全プロパティ・null・版数不正3種・0・日時不正)。 |
| 36.1::run_test | 36.1 | Event.restore | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.1::spec_review | 36.1 | Event.restore | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。DomainValidationError(不整合データ)の具体は design-sync #10。 |
| 36.1::quality_review | 36.1 | Event.restore | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 36.2::implement | 36.2 | Event.rename | 実装 | ✅ done | micro-impl-agent代行(implement) | rename(name)。 |
| 36.2::write_test | 36.2 | Event.rename | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 名前のみ変更・revision/updatedAt不変。 |
| 36.2::run_test | 36.2 | Event.rename | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.2::spec_review | 36.2 | Event.rename | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。revision・updatedAt はサーバー採番で不変と一致。 |
| 36.2::quality_review | 36.2 | Event.rename | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 36.3::implement | 36.3 | Event.changeTeamNames | 実装 | ✅ done | micro-impl-agent代行(implement) | changeTeamNames(teamNames)。 |
| 36.3::write_test | 36.3 | Event.changeTeamNames | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | チーム名のみ変更。 |
| 36.3::run_test | 36.3 | Event.changeTeamNames | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.3::spec_review | 36.3 | Event.changeTeamNames | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 36.3::quality_review | 36.3 | Event.changeTeamNames | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 36.4::implement | 36.4 | Event.changeSettings | 実装 | ✅ done | micro-impl-agent代行(implement) | changeSettings(settings, highestUsedCourt): 使用中コートが収まらないと CourtInUseError。 |
| 36.4::write_test | 36.4 | Event.changeSettings | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | null・等しい・上回る・下回る(CourtInUseError)・他設定の変更。 |
| 36.4::run_test | 36.4 | Event.changeSettings | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.4::spec_review | 36.4 | Event.changeSettings | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。UC-023 AF-1 の拒否条件と一致。 |
| 36.4::quality_review | 36.4 | Event.changeSettings | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 36.5::implement | 36.5 | Event.replaceRoster | 実装 | ✅ done | micro-impl-agent代行(implement) | replaceRoster(roster)。 |
| 36.5::write_test | 36.5 | Event.replaceRoster | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 置換・空名簿許可・元を変更しない。 |
| 36.5::run_test | 36.5 | Event.replaceRoster | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.5::spec_review | 36.5 | Event.replaceRoster | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 36.5::quality_review | 36.5 | Event.replaceRoster | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 36.6::implement | 36.6 | Event.switchRound | 実装 | ✅ done | micro-impl-agent代行(implement) | switchRound(target, roundCount): 範囲は未開始〜roundCount。 |
| 36.6::write_test | 36.6 | Event.switchRound | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 0/1/14・上限超過で RoundOutOfRangeError・空試合表で未開始。 |
| 36.6::run_test | 36.6 | Event.switchRound | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.6::spec_review | 36.6 | Event.switchRound | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。範囲検証と一致。 |
| 36.6::quality_review | 36.6 | Event.switchRound | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 36.7::implement | 36.7 | Event.nextRound | 実装 | ✅ done | micro-impl-agent代行(implement) | nextRound(roundCount)。 |
| 36.7::write_test | 36.7 | Event.nextRound | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 未開始→1・最終ラウンドで例外・revision不変。 |
| 36.7::run_test | 36.7 | Event.nextRound | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.7::spec_review | 36.7 | Event.nextRound | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。端で RoundOutOfRangeError と一致。 |
| 36.7::quality_review | 36.7 | Event.nextRound | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 36.8::implement | 36.8 | Event.previousRound | 実装 | ✅ done | micro-impl-agent代行(implement) | previousRound()。 |
| 36.8::write_test | 36.8 | Event.previousRound | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 2→1・未開始で例外。 |
| 36.8::run_test | 36.8 | Event.previousRound | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.8::spec_review | 36.8 | Event.previousRound | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。端で RoundOutOfRangeError と一致。 |
| 36.8::quality_review | 36.8 | Event.previousRound | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 36.9::implement | 36.9 | Event.isRosterMember | 実装 | ✅ done | micro-impl-agent代行(implement) | isRosterMember(name)。 |
| 36.9::write_test | 36.9 | Event.isRosterMember | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 置換前後で名簿所属が反映される。 |
| 36.9::run_test | 36.9 | Event.isRosterMember | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event.test.ts: 26件パス(unit全体 542件パス) |
| 36.9::spec_review | 36.9 | Event.isRosterMember | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。警告判定用の名簿所属判定と一致。 |
| 36.9::quality_review | 36.9 | Event.isRosterMember | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変更新(新しい Event を返す)・例外は設計どおり・TSDoc有。 |
| 37.1::implement | 37.1 | EventSnapshot.roundCount | 実装 | ✅ done | micro-impl-agent代行(implement) | EventSnapshot.roundCount(): 試合表なしは0。 |
| 37.1::write_test | 37.1 | EventSnapshot.roundCount | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 試合表あり3・なし0。 |
| 37.1::run_test | 37.1 | EventSnapshot.roundCount | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event-snapshot.test.ts: 8件パス(unit全体 542件パス) |
| 37.1::spec_review | 37.1 | EventSnapshot.roundCount | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。試合表なしは0と一致。 |
| 37.1::quality_review | 37.1 | EventSnapshot.roundCount | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。委譲のみ。 |
| 37.2::implement | 37.2 | EventSnapshot.schedule | 実装 | ✅ done | micro-impl-agent代行(implement) | schedule(): イベント設定からの RoundSchedule。 |
| 37.2::write_test | 37.2 | EventSnapshot.schedule | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 19:25・19:33。 |
| 37.2::run_test | 37.2 | EventSnapshot.schedule | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event-snapshot.test.ts: 8件パス(unit全体 542件パス) |
| 37.2::spec_review | 37.2 | EventSnapshot.schedule | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 37.2::quality_review | 37.2 | EventSnapshot.schedule | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。委譲のみ。 |
| 37.3::implement | 37.3 | EventSnapshot.restPlayersOf | 実装 | ✅ done | micro-impl-agent代行(implement) | restPlayersOf(round): 試合表なしは名簿全員。 |
| 37.3::write_test | 37.3 | EventSnapshot.restPlayersOf | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 試合表あり・なし・空名簿。 |
| 37.3::run_test | 37.3 | EventSnapshot.restPlayersOf | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/event/event-snapshot.test.ts: 8件パス(unit全体 542件パス) |
| 37.3::spec_review | 37.3 | EventSnapshot.restPlayersOf | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。「matchTable が無ければ roster 全員」と一致。 |
| 37.3::quality_review | 37.3 | EventSnapshot.restPlayersOf | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。分岐は2通りを網羅。 |
| 43.1::implement | 43.1 | NextMatchFinder.find | 実装 | ✅ done | micro-impl-agent代行(implement) | find(snapshot, name): gui-design 2.2 の判定表(NotInTable/Waiting/Playing/Resting/Finished)。 |
| 43.1::write_test | 43.1 | NextMatchFinder.find | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 5状態×未開始/途中/最終・OPEN割当後の出場扱い・OPENパートナー・OPEN相手・OPEN化後の休憩。 |
| 43.1::run_test | 43.1 | NextMatchFinder.find | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/query/next-match-finder.test.ts: 15件パス(unit全体 542件パス) |
| 43.1::spec_review | 43.1 | NextMatchFinder.find | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。判定表の5状態・current/next/upcoming・名簿のみの人は NotInTable を照合。 |
| 43.1::quality_review | 43.1 | NextMatchFinder.find | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。分岐は status 判定の網羅(最後は else でなく全条件を明示)。状態を持たない。 |
| 44.1::implement | 44.1 | RoundOverviewBuilder.build | 実装 | ✅ done | micro-impl-agent代行(implement) | build(snapshot): 全ラウンドの RoundOverview。試合表なしは空。 |
| 44.1::write_test | 44.1 | RoundOverviewBuilder.build | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 3ラウンド・現在ラウンド印・未開始・試合表なし・コート順・休憩者・OPEN枠。 |
| 44.1::run_test | 44.1 | RoundOverviewBuilder.build | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/query/round-overview-builder.test.ts: 11件パス(unit全体 542件パス) |
| 44.1::spec_review | 44.1 | RoundOverviewBuilder.build | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。startTimeOf・matchesOf・restPlayersOf の合成・isCurrent と一致。 |
| 44.1::quality_review | 44.1 | RoundOverviewBuilder.build | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。buildRound に委譲して重複なし。 |
| 44.2::implement | 44.2 | RoundOverviewBuilder.buildRound | 実装 | ✅ done | micro-impl-agent代行(implement) | buildRound(snapshot, round): 1ラウンド分。範囲外は RoundOutOfRangeError。 |
| 44.2::write_test | 44.2 | RoundOverviewBuilder.buildRound | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 最終ラウンド・範囲外・試合表なし。 |
| 44.2::run_test | 44.2 | RoundOverviewBuilder.buildRound | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/query/round-overview-builder.test.ts: 11件パス(unit全体 542件パス) |
| 44.2::spec_review | 44.2 | RoundOverviewBuilder.buildRound | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。RoundOutOfRangeError(範囲外ラウンド)と一致。 |
| 44.2::quality_review | 44.2 | RoundOverviewBuilder.buildRound | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。試合表なしも範囲外として扱う。 |
| 47::implement | 47 | MatchTableImportReport | 実装 | ✅ done | micro-impl-agent代行(implement) | match-table-import-report.ts: MatchTableImportReport.of(props)・errors/warnings/summary/matchTable・canImport()。エラーがあるのに試合表がある場合は DomainValidationError(design-sync #9)。 |
| 47::write_test | 47 | MatchTableImportReport | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | of(表あり/エラーのみ/不変条件違反)・canImport(4通り)。 |
| 47::run_test | 47 | MatchTableImportReport | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table-import/match-table-import-report.test.ts: 7件パス(unit全体 542件パス) |
| 47::spec_review | 47 | MatchTableImportReport | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。errors・warnings・summary・matchTable(エラー0件のときのみ)・canImport と一致。 |
| 47::quality_review | 47 | MatchTableImportReport | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。不変条件をコンストラクタ相当の of で保護。 |
| 48.1::implement | 48.1 | MatchTableImportValidator.validate | 実装 | ✅ done | micro-impl-agent代行(implement) | validate(eventId, rows, settings, roster): 検証手順1〜7(EMPTY_FILE・ラウンド/コート・ペアセル・重複/欠番・名簿警告・同名重複警告・MatchTable生成)。 |
| 48.1::write_test | 48.1 | MatchTableImportValidator.validate | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 正常4・ファイル全体5・ラウンド/コート欄(不正6・31/巨大・不正コート行3・設定超過・境界)・ペアセル(区切り7・OPEN4+片側+両OPEN・不正5・長さ・禁止文字・空要素)・警告8・複数指摘同時5。 |
| 48.1::run_test | 48.1 | MatchTableImportValidator.validate | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run tests/domain/match-table-import/match-table-import-validator.test.ts: 56件パス(unit全体 542件パス) |
| 48.1::spec_review | 48.1 | MatchTableImportValidator.validate | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。検証手順1〜7・全指摘を1回で返す・例外でなくレポートで返す・gui-design 例「3行目: コート番号が不正」・区切り5種・OPEN表記揺れ・名簿未登録時の挙動を照合(usedCourtCount定義は design-sync #14)。 |
| 48.1::quality_review | 48.1 | MatchTableImportValidator.validate | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。関数分割で責務を分離。ファイル約250行は列ごとの検証が同一パターンで並ぶため例外として許容(design-sync #15)。握りつぶし無し。 |
| 54::implement | 54 | マイグレーション2 rls_and_grants ＋ 01_rls_and_grants.test.sql | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の 20261201100100_rls_and_grants.sql を infra 2.4 と全項目照合して採用(RLS5表・SELECTポリシー4・書込ポリシー無・revoke all→grant select・既定権限(public表/シーケンス/関数・全関数のPUBLIC execute)・privateスキーマ剥奪)。試験用DBへ適用済み(migration list 一致)。補助: scripts/run-db-tests.mjs・lib/tap-parser.mjs・lib/redact-connection.mjs を採用。 |
| 54::write_test | 54 | マイグレーション2 rls_and_grants ＋ 01_rls_and_grants.test.sql | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 01_rls_and_grants.test.sql を完成(110件: 構造38・既定権限10・anon/authenticatedのSELECT許可と書込4種×4表の拒否・private拒否・RLS単独防御16)。tests/scripts/tap-parser.test.ts(12件)・redact-connection.test.ts(5件)を新規。モック・スキップ無し。 |
| 54::run_test | 54 | マイグレーション2 rls_and_grants ＋ 01_rls_and_grants.test.sql | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db -- 01: 1ファイル110件全PASS(実DB)。変異確認: anonにINSERT/UPDATE付与・matchesにUPDATEポリシー追加で4件がnot okになることを確認(テストが実際に検出する)。unit tests/scripts 17件PASS・typecheck/lint 終了コード0。 |
| 54::spec_review | 54 | マイグレーション2 rls_and_grants ＋ 01_rls_and_grants.test.sql | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。infra 2.4 の検証項目(anonのINSERT/UPDATE/DELETE拒否・privateに到達不能・SELECT許可)を実DBで検証。AI判断(軽微): 既定権限をシーケンス・関数にも拡張(設計は表のみ明記。関数のPUBLIC execute剥奪は2.4に記載済み)。design-syncで追記。 |
| 54::quality_review | 54 | マイグレーション2 rls_and_grants ＋ 01_rls_and_grants.test.sql | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。SQLはコメントで目的明記、テストはトランザクション内で完結(rollback)、固定UUIDは試験用のみ、ダミー無し、tap-parserは純粋関数でTS側に型(.d.mts)あり、接続文字列は環境変数のみで伏字処理あり。 |
| 55.1::implement | 55.1 | private.check_pin | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100200_private_pin_functions.sql に private.check_pin を実装（FOR UPDATE直列化・LOCKED/PIN_INVALID/PIN_NOT_SET・5回/60秒・NULL/空文字は失敗扱い・例外を使わない）。試験用DBへ db push 済み。 |
| 55.1::write_test | 55.1 | private.check_pin | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 02_pin_and_lock.test.sql に check_pin の実DB試験を作成: 正PIN・誤PIN(残り4→1)・4回失敗後の正PIN・5回目でロック・ロック中の正PIN拒否(30.5秒→31秒)・ロック中の試行が回数/期限を変えない・解除後の復帰・NULL/空文字・PIN_NOT_SET・FOR UPDATE。加えて2接続の同時実行確認 scripts/verify-db-concurrency.mjs。 |
| 55.1::run_test | 55.1 | private.check_pin | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 02 全105件PASS(実DB)。変異確認(失敗上限5→6・FOR UPDATE除去・NFKC除去)で該当11件がnot ok。同時実行: npm run verify:db-concurrency が成功(後の接続はPIN行ロックで待たされ、2回の同時失敗が取りこぼしなく加算=残り3回)。 |
| 55.1::spec_review | 55.1 | private.check_pin | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0)。function-spec 1の処理(1)〜(4)・戻り値・副作用・例外なしを照合。private関数は anon/authenticated から実行不可(権限+42501)を実DBで確認。軽微(AI判断): 成功時の更新に updated_at も更新。 |
| 55.1::quality_review | 55.1 | private.check_pin | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化(5回/60秒)・コメントで意図記載・エラーメッセージにPIN無し・テストは実DBでモック無し・テスト独立(rollback)。 |
| 55.2::implement | 55.2 | private.set_admin_pin | 実装 | ✅ done | micro-impl-agent代行(implement) | private.set_admin_pin を実装（8〜64文字・制御文字拒否・bcryptコスト10・upsert・再設定で失敗回数/ロック解除・メッセージにPINを含めない・実行権限はpostgresのみ）。 |
| 55.2::write_test | 55.2 | private.set_admin_pin | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 02 試験: 7文字/NULL/65文字/制御文字の拒否(22023・メッセージ固定)、8文字・64文字の受理、bcrypt($2?$10$)・平文非保存・行は常に1つ・再設定で失敗回数0/ロック解除。 |
| 55.2::run_test | 55.2 | private.set_admin_pin | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: 02 全105件PASS(実DB)に含まれる。 |
| 55.2::spec_review | 55.2 | private.set_admin_pin | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0)。function-spec 2を全項目照合。補足(AI判断): 制御文字の拒否を追加(設計は形式違反の拒否としか書かず、infra 1.4に「制御文字なし」と明記)。 |
| 55.2::quality_review | 55.2 | private.set_admin_pin | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。PIN・SQLをリポジトリに含めない方針に適合(試験用の仮PINのみ)。 |
| 55.3::implement | 55.3 | private.touch_event | 実装 | ✅ done | micro-impl-agent代行(implement) | private.touch_event を実装（revision+1・updated_at更新・p_matches_changed真でmatches_updated_at更新）。 |
| 55.3::write_test | 55.3 | private.touch_event | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 02 試験: revision+1(2回)・updated_at更新・変更なしならmatches_updated_at不変・変更ありで更新・他イベント不変・存在しないIDは何もしない。 |
| 55.3::run_test | 55.3 | private.touch_event | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: 02 全105件PASS(実DB)に含まれる。 |
| 55.3::spec_review | 55.3 | private.touch_event | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0)。function-spec 3を照合。 |
| 55.3::quality_review | 55.3 | private.touch_event | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 55.4::implement | 55.4 | private.name_issue | 実装 | ✅ done | micro-impl-agent代行(implement) | private.name_issue を実装（REQUIRED→TOO_LONG→INVALID_CHAR→RESERVED_WORDの順・IMMUTABLE・player のみ区切り文字と予約語OPEN(NFKC+大文字化)）。禁止文字は PostgreSQL 正規表現が Unicode カテゴリ非対応のため Cc/Cf/Zl/Zp の範囲を列挙。 |
| 55.4::write_test | 55.4 | private.name_issue | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 02 試験: 空/NULL/空白・上下限(20/21・40/41)・絵文字のコードポイント数・長さ超過が禁止文字より先・< > ・制御/書式/行段落区切り/タグ文字・区切り4種(player のみ)・OPEN表記揺れ(大小/前後空白/全角)・OPENS・IMMUTABLE。計44件。 |
| 55.4::run_test | 55.4 | private.name_issue | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: 02 全105件PASS(実DB)に含まれる。NFKC除去の変異で「全角ＯＰＥＮ」がnot okになることを確認。 |
| 55.4::spec_review | 55.4 | private.name_issue | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0)。function-spec 4を照合。AI判断(軽微・design-sync対象): 書式文字(Cf)は主要範囲の列挙で、Unicode全Cfとは完全一致しない(DBは二重防御の第2線。第1線のクライアントは\p{Cf}で全件)。 |
| 55.4::quality_review | 55.4 | private.name_issue | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 55::parent_check | 55 | マイグレーション3 private_pin_functions ＋ 02_pin_and_lock.test.sql | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 1〜4（check_pin・set_admin_pin・touch_event・name_issue）の全項目を 20261201100200_private_pin_functions.sql と 02_pin_and_lock.test.sql で照合。テスト観点（正誤PIN・4回後の正PIN・5回ロック・ロック中拒否・60秒後復帰・NULL・空文字・行なし・形式違反・解除・境界）はすべて実DBで検証済み。 |
| 56.1::implement | 56.1 | public.get_snapshot | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100300_rpc_read.sql に public.get_snapshot を実装（SECURITY INVOKER・STABLE・search_path空・単一CTE文・契約2.5どおりのJSON・名簿は position 順、試合は round→court 順・OPEN は null・実行権限は anon/authenticated のみ）。db push で試験用DBに適用。 |
| 56.1::write_test | 56.1 | public.get_snapshot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 03_rpc_read.test.sql(27件): 定義(言語/STABLE/INVOKER/権限/PUBLIC無し)・現在イベント未選択・存在しないID・契約JSON全文一致(整列/OPEN/型)・引数なし/null/ID指定の同値・名簿試合なしイベント・anon/authenticatedで読める・権限を広げない(matches読取権限を外すと読めない)・RLSを迂回しない(ポリシーを外すと試合が見えない)・最大規模(180試合・名簿100名)。 |
| 56.1::run_test | 56.1 | public.get_snapshot | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 03 全27件PASS(実DB)。変異確認(INVOKER→DEFINER・整列逆順・api_version変更)で14件がnot ok。 |
| 56.1::spec_review | 56.1 | public.get_snapshot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0)。function-spec 5・infra 2.5 の戻り値契約・権限(INVOKER)・単一文・テスト観点(未選択/試合表なし/名簿なし/整列順/公開キーで呼べる)を全項目照合。 |
| 56.1::quality_review | 56.1 | public.get_snapshot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。SQLのコメントで契約と方針を明記、テストは実DBでモック無し・rollbackで独立。 |
| 56::parent_check | 56 | マイグレーション4 rpc_read ＋ 03_rpc_read.test.sql | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 5 と infra 2.5 の全項目を照合。実行権限の付与もマイグレーション内で完結。 |
| 57.1::implement | 57.1 | admin_verify_pin | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_verify_pin を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。PIN検証のみ。成功 {ok:true}。誤PIN・ロック・PIN未設定をエンベロープで返す。 試験用DBへ db push 済み。 |
| 57.1::write_test | 57.1 | admin_verify_pin | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。04: 正PIN成功・誤PIN(残り4)・5回でロック・ロック中は正PINも拒否・PIN未設定・NULL/空文字・anonで呼べる |
| 57.1::run_test | 57.1 | admin_verify_pin | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.1::spec_review | 57.1 | admin_verify_pin | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_verify_pin の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.1::quality_review | 57.1 | admin_verify_pin | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.2::implement | 57.2 | admin_create_event | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_create_event を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。イベント作成。名前検証(1〜40)・同一IDの再送は何もせず成功・既定値(チームA/B・19:25・8分・6面・ラウンド0・revision=1)・現在イベント不変・IDがNULLは例外22004。 試験用DBへ db push 済み。 |
| 57.2::write_test | 57.2 | admin_create_event | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。04: 作成と既定値・現在イベント不変・再送で名前不変・重複しない・空/41文字/<の検証・40文字成功・ID NULL・失敗で作成されない |
| 57.2::run_test | 57.2 | admin_create_event | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.2::spec_review | 57.2 | admin_create_event | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_create_event の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.2::quality_review | 57.2 | admin_create_event | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.3::implement | 57.3 | admin_set_current_event | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_set_current_event を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。現在イベント選択。存在しないIDは NOT_FOUND。app_state.revision+1・updated_at更新（events.revision は不変）。 試験用DBへ db push 済み。 |
| 57.3::write_test | 57.3 | admin_set_current_event | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。04: 選択・revision+1・updated_at・events不変・再選択の冪等・NOT_FOUND・NULL |
| 57.3::run_test | 57.3 | admin_set_current_event | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.3::spec_review | 57.3 | admin_set_current_event | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_set_current_event の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.3::quality_review | 57.3 | admin_set_current_event | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.4::implement | 57.4 | admin_update_event_settings | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_update_event_settings を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。設定保存。全欄の問題を issues に列挙（eventName→team1Name→team2Name→startTime→matchMinutes→courtCount）・COURT_IN_USE(highest_used_court)・NOT_FOUND・touch_event(false)。 試験用DBへ db push 済み。 |
| 57.4::write_test | 57.4 | admin_update_event_settings | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。04: 保存・revision+1・updated_at・再送冪等・上下限・全欄エラーの列挙・全欄NULL・開始時刻の形式8種・範囲外・COURT_IN_USE・ちょうど収まる・NOT_FOUND・失敗で不変 |
| 57.4::run_test | 57.4 | admin_update_event_settings | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.4::spec_review | 57.4 | admin_update_event_settings | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_update_event_settings の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.4::quality_review | 57.4 | admin_update_event_settings | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.5::implement | 57.5 | admin_replace_roster | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_replace_roster を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。名簿置換（登録順保持・空配列/NULL可）。各チーム50名・名前player規則・名簿全体で重複なし・touch_event(false)。 試験用DBへ db push 済み。 |
| 57.5::write_test | 57.5 | admin_replace_roster | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。04: 置換と順序・revision+1・再送冪等・重複(同チーム/跨ぎ)・区切り文字・OPEN・21文字・NULL要素・51名・50名・空名簿・NOT_FOUND・失敗で不変 |
| 57.5::run_test | 57.5 | admin_replace_roster | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.5::spec_review | 57.5 | admin_replace_roster | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_replace_roster の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.5::quality_review | 57.5 | admin_replace_roster | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.6::implement | 57.6 | admin_set_current_round | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_set_current_round を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。現在ラウンド設定（0〜round_count）。範囲外は ROUND_OUT_OF_RANGE(round_count)・touch_event(false)。 試験用DBへ db push 済み。 |
| 57.6::write_test | 57.6 | admin_set_current_round | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。04: 設定・revision+1・再送冪等・0・上限超過・負・NULL・NOT_FOUND・失敗で不変・試合表なしで1は範囲外 |
| 57.6::run_test | 57.6 | admin_set_current_round | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.6::spec_review | 57.6 | admin_set_current_round | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_set_current_round の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.6::quality_review | 57.6 | admin_set_current_round | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.7::implement | 57.7 | admin_replace_match_table | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_replace_match_table を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。試合表置換（削除と挿入を1トランザクション）。1〜180件・round 1〜30・court A〜Fかつコート数以内・重複なし・欠番なし・slots長4・player規則。round_count更新・current_round超過時0へ・touch_event(true)。issuesは最大50件。 試験用DBへ db push 済み。 |
| 57.7::write_test | 57.7 | admin_replace_match_table | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。05: 成功/保存内容/round_count/revision/matches_updated_at・他イベント不変・再送冪等・current_round_reset・180件・0件/NULL/配列でない/181件・round範囲/型・court不正/コート数超過・重複・欠番・slots長・予約語・21文字・区切り文字・数値・空文字・要素型・issues上限50・NOT_FOUND・失敗で不変。06: 途中失敗の原子性 |
| 57.7::run_test | 57.7 | admin_replace_match_table | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.7::spec_review | 57.7 | admin_replace_match_table | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_replace_match_table の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.7::quality_review | 57.7 | admin_replace_match_table | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.8::implement | 57.8 | admin_rename_slot | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_rename_slot を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。枠の名前変更（位置0〜3）。位置不正は VALIDATION(position)・名前player規則・枠なしは NOT_FOUND・touch_event(true)。 試験用DBへ db push 済み。 |
| 57.8::write_test | 57.8 | admin_rename_slot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。05: 位置0〜3の列対応・revision+10→14・matches_updated_at・再送冪等・名簿外の名前・位置4/-1/NULL・名前空/NULL/OPEN/21文字/区切り・NOT_FOUND(ラウンド/コート/イベント/他イベント)・失敗で不変 |
| 57.8::run_test | 57.8 | admin_rename_slot | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.8::spec_review | 57.8 | admin_rename_slot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_rename_slot の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.8::quality_review | 57.8 | admin_rename_slot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.9::implement | 57.9 | admin_open_slot | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_open_slot を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。枠をOPENに（すでにOPENでも成功）。位置不正は VALIDATION・枠なしは NOT_FOUND・touch_event(true)。 試験用DBへ db push 済み。 |
| 57.9::write_test | 57.9 | admin_open_slot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。05: OPEN化・他位置不変・再送冪等・4位置すべて・位置4・NOT_FOUND・失敗で不変 |
| 57.9::run_test | 57.9 | admin_open_slot | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.9::spec_review | 57.9 | admin_open_slot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_open_slot の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.9::quality_review | 57.9 | admin_open_slot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57.10::implement | 57.10 | admin_assign_rest_player | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100400_rpc_admin.sql に public.admin_assign_rest_player を実装（SECURITY DEFINER・search_path空・先頭で check_pin・イベント行 FOR UPDATE（verify/create除く）・エンベロープ戻り・実行権限は anon/authenticated のみ）。OPEN枠への休憩者割当。同名なら成功(冪等・revision不変)・OPENでなければ SLOT_NOT_OPEN・名簿外/同ラウンドの他枠にいれば NOT_REST_PLAYER・名前/位置の検証・NOT_FOUND。 試験用DBへ db push 済み。 |
| 57.10::write_test | 57.10 | admin_assign_rest_player | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | pgTAP を作成。05: 割当・位置・revision+1・matches_updated_at・再送で成功かつrevision不変・SLOT_NOT_OPEN(別人/元から埋まり)・名簿外・同ラウンド重複・別ラウンドは可・名前検証・位置・NOT_FOUND・失敗で不変。06: 再送冪等。verify-db-concurrency: 同じ枠への同時割当8回とも片方のみ成功 |
| 57.10::run_test | 57.10 | admin_assign_rest_player | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 過去記録（今回は再現未確認）: npm run test:db: 04(135件)・05(101件)・06(58件)が実DBで全PASS。変異確認(PIN検証の削除・SLOT_NOT_OPEN判定削除・コート数/COURT_IN_USE/重複判定削除・名簿position改変・touch_event削除)で04〜06が失敗することを確認。 |
| 57.10::spec_review | 57.10 | admin_assign_rest_player | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS(差分0・テスト未カバー0)。function-spec 6〜15 の admin_assign_rest_player の検証・書き込み・戻り・エラーコード・冪等性・直列化を全項目照合。実装で確定した補足事項は function-spec「実装で確定した事項」に追記(design-sync)。 |
| 57.10::quality_review | 57.10 | admin_assign_rest_player | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。定数化・コメントで意図を記載・例外は想定外のみ・SQL注入なし(動的SQLなし)・search_path空で名前を明示・PINをログ/戻り値に含めない・テストは実DBでモック無し。 |
| 57::parent_check | 57 | マイグレーション5 rpc_admin ＋ 04/05/06 pgTAP | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 6〜15 の10関数と共通規約（SECURITY DEFINER・search_path空・先頭check_pin・エンベロープ・原子性・直列化・冪等・入力検証二重防御）、テスト観点(a)〜(f)を 20261201100400_rpc_admin.sql と 04〜06 で照合。(a)anon書込拒否=01・04、(b)PIN誤りで不変=04、(c)revision+1=04・05、(d)原子性/冪等=06、(e)競合=05・verify-db-concurrency、(f)privateに到達不能=01・02＋実HTTP(PGRST106)。 |
| 59.1::implement | 59.1 | SupabaseErrorTranslator.translate | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/supabase/supabase-error-translator.ts に SupabaseErrorTranslator.translate を実装。Timeout（AbortError/TimeoutError・`AbortError:`始まりのメッセージ・中断ヒント）→ServiceUnavailable（502/503/504・PGRST000/001/002）→Communication（status 0・Failed to fetch/Load failed/NetworkError/fetch failed）→Unexpected の順で分類。メッセージは日本語の汎用文言のみ。詳細は createLogger でログ（コード・ステータスのみ、PGRST202は「RPC未適用の可能性」）。 |
| 59.1::write_test | 59.1 | SupabaseErrorTranslator.translate | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/supabase/supabase-error-translator.test.ts を作成（33件）。実物の DOMException/TypeError と postgrest の失敗値で、全分類・優先順位・cause保持・汎用文言（内部コード不含）・非Error値を検証。モック・スタブ無し。 |
| 59.1::run_test | 59.1 | SupabaseErrorTranslator.translate | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/infrastructure: translator 33件パス。観点（設計1.3の分類表）を網羅。 |
| 59.1::spec_review | 59.1 | SupabaseErrorTranslator.translate | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0・テスト未カバー0）。object-design-shared-logic-infrastructure.md SupabaseErrorTranslator と infra-interface-design.md 1.3 の分類表を照合。Timeout優先の順序は設計（AbortError/TimeoutError→Timeout）と矛盾しない。import規則（@/domain・@/shared のみ）遵守。 |
| 59.1::quality_review | 59.1 | SupabaseErrorTranslator.translate | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。定数・関数分割（readFacts/classify等）で関数を小さく分割、TSDocあり、cause保持、ログに値・キーを含めない。テストは独立・境界（502/503/504と400/401/403/404/500）・異常系を含む。 |
| 59::parent_check | 59 | SupabaseErrorTranslator | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。設計の公開メソッド translate（唯一）、分類4種、メッセージ方針、ログ方針を実装ファイルと照合。 |
| 60.1::implement | 60.1 | SupabaseClientFactory.create | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/supabase/supabase-client-factory.ts に SupabaseClientFactory.create を実装。https:// 検証、sb_publishable_ 検証、sb_secret_／service_role の JWT を拒否、anon の JWT は警告ログのうえ許可、auth の3項目をfalse。メッセージに値を含めない。AI判断: 設計の「リトライはインフラ層でしない」を守るため、supabase-js 既定の自動リトライを `db.retry:false` で無効化（設計同期に記録）。 |
| 60.1::write_test | 60.1 | SupabaseClientFactory.create | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/supabase/supabase-client-factory.test.ts（15件）と ...factory.integration.test.ts（3件）を作成。実際の createClient で生成（通信なし）し、秘密キー・service_role・http・不正形式の拒否と値の不含を検証。統合試験は新方式キーで get_snapshot・app_state 読み取りが動くこと、テーブル直接書き込みが拒否されることを確認する内容。 |
| 60.1::run_test | 60.1 | SupabaseClientFactory.create | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 実施分: 単体15件パス。保留分: 統合試験3件（supabase-client-factory.integration.test.ts）。 |
| 60.1::spec_review | 60.1 | SupabaseClientFactory.create | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0（1件は設計同期済みの軽微な追加））。検証順序・例外・auth無効化を設計と照合。AI判断（軽微）: `db.retry:false`の追加。旧形式anonの警告ログ出力そのものはモック禁止方針のため単体では検証せず、許可（クライアントが作れる）のみ検証。 |
| 60.1::quality_review | 60.1 | SupabaseClientFactory.create | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。定数化・関数分割・TSDoc・メッセージに値を含めない。JWT解析の失敗は null 化して「不正形式」として拒否（もみ消しではなく拒否扱い）。 |
| 60::parent_check | 60 | SupabaseClientFactory | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。設計の公開メソッド create（唯一）、検証3種、auth設定、例外を照合。 |
| 62.1::implement | 62.1 | SnapshotMapper.toSnapshot | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/supabase/snapshot-mapper.ts に toSnapshot を実装（json-reader.ts の検証関数を使用）。api_version 不一致・形式不正・ドメイン不整合は cause 付き DataAccessError(Unexpected)。event null→null、matches 空→matchTable null。 |
| 62.1::write_test | 62.1 | SnapshotMapper.toSnapshot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/supabase/snapshot-mapper.test.ts に toSnapshot の試験を作成。fixture（実ファイル）から全項目・名簿順・OPEN枠・空試合表・current_round 境界（0/最終/超過）・不正27種を検証。 |
| 62.1::run_test | 62.1 | SnapshotMapper.toSnapshot | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | snapshot-mapper.test.ts 全69件パス（toSnapshot分を含む）。 |
| 62.1::spec_review | 62.1 | SnapshotMapper.toSnapshot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。infra 2.5 契約・4.2 マッピング表（start_time→TimeOfDay.parse、updated_at→Date、slots→Slot/Pair/Match、current_round→CurrentRound.of）を照合。 |
| 62.1::quality_review | 62.1 | SnapshotMapper.toSnapshot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。関数分割・TSDoc・メッセージに値を含めない・例外の cause 保持。AI判断: 検証用の小関数群を json-reader.ts に分離（snapshot-mapper.ts を200行以内に保つため。設計同期に記録）。 |
| 62.2::implement | 62.2 | SnapshotMapper.toMatchTable | 実装 | ✅ done | micro-impl-agent代行(implement) | toMatchTable を実装。api_version 検証後、event null→null、event.id と matches から MatchTable を生成（空配列→null）。 |
| 62.2::write_test | 62.2 | SnapshotMapper.toMatchTable | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | snapshot-mapper.test.ts に toMatchTable の試験（正常・event null・空・api_version・slots長・非オブジェクト・event.id不正）を作成。 |
| 62.2::run_test | 62.2 | SnapshotMapper.toMatchTable | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | snapshot-mapper.test.ts 全69件パス（toMatchTable分を含む）。 |
| 62.2::spec_review | 62.2 | SnapshotMapper.toMatchTable | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。「上記の試合表部分のみ」の仕様と照合。 |
| 62.2::quality_review | 62.2 | SnapshotMapper.toMatchTable | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。toSnapshot と試合表生成関数（toMatchTableOf）を共用し重複なし。 |
| 62.3::implement | 62.3 | SnapshotMapper.toSummaries | 実装 | ✅ done | micro-impl-agent代行(implement) | toSummaries を実装。行の順序を保ち、current_event_id と一致する行に isCurrent=true。 |
| 62.3::write_test | 62.3 | SnapshotMapper.toSummaries | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | snapshot-mapper.test.ts に toSummaries の試験（現在イベントあり・null・一覧外・フィールド・空配列・非配列・不正行5種）を作成。 |
| 62.3::run_test | 62.3 | SnapshotMapper.toSummaries | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | snapshot-mapper.test.ts 全69件パス（toSummaries分を含む）。 |
| 62.3::spec_review | 62.3 | SnapshotMapper.toSummaries | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。infra 4.2 EventSummary の対応（id・name・updated_at・matches_updated_at・round_count・isCurrent）を照合。 |
| 62.3::quality_review | 62.3 | SnapshotMapper.toSummaries | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。 |
| 62::parent_check | 62 | SnapshotMapper | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。公開メソッド3つ、変換ルール表、例外（Unexpected化）を照合。json-reader.ts（補助）は json-reader.test.ts（43件）で全関数を検証。read-query.ts（補助）は read-query.test.ts（10件）で検証。 |
| 63.1::implement | 63.1 | SupabaseEventRepository.loadCurrent | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/supabase/supabase-event-repository.ts に loadCurrent を実装（get_snapshot を p_event_id=null で1回、mapper.toSnapshot）。タイムアウトは read-query.ts の executeReadQuery（AbortSignal.timeout＋abortSignal）で共通化。 |
| 63.1::write_test | 63.1 | SupabaseEventRepository.loadCurrent | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/supabase/supabase-event-repository.integration.test.ts に loadCurrent の統合試験を作成（整合した読み取り・OPEN枠・到達不能ホスト→Communication・1msタイムアウト→Timeout）。skip/only なし。 |
| 63.1::run_test | 63.1 | SupabaseEventRepository.loadCurrent | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 保留分: supabase-event-repository.integration.test.ts（9件）。 |
| 63.1::spec_review | 63.1 | SupabaseEventRepository.loadCurrent | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。object-design（loadCurrent）・infra 4.1 と照合。 |
| 63.1::quality_review | 63.1 | SupabaseEventRepository.loadCurrent | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。ダミー・モック無し。統合試験の準備は IntegrationSeeder（実RPC）で行い、環境未設定時は変数名付きで失敗（黙ってスキップしない）。 |
| 63.2::implement | 63.2 | SupabaseEventRepository.loadById | 実装 | ✅ done | micro-impl-agent代行(implement) | loadById を実装（p_event_id=id.value）。 |
| 63.2::write_test | 63.2 | SupabaseEventRepository.loadById | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合試験に loadById（既存・試合表なし・存在しないID→null）を作成。 |
| 63.2::run_test | 63.2 | SupabaseEventRepository.loadById | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 |
| 63.2::spec_review | 63.2 | SupabaseEventRepository.loadById | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。 |
| 63.2::quality_review | 63.2 | SupabaseEventRepository.loadById | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。 |
| 63.3::implement | 63.3 | SupabaseEventRepository.listSummaries | 実装 | ✅ done | micro-impl-agent代行(implement) | listSummaries を実装。events（id,name,updated_at,matches_updated_at,round_count。created_at 降順・上限100）と app_state（current_event_id）を Promise.all で並行取得し mapper.toSummaries で結合。AI判断: library の型上 single() には abortSignal が無いため abortSignal→single の順で呼ぶ。 |
| 63.3::write_test | 63.3 | SupabaseEventRepository.listSummaries | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合試験に listSummaries（新しい順・isCurrent 1件・roundCount・matchTableUpdatedAt・到達不能・タイムアウト）を作成。 |
| 63.3::run_test | 63.3 | SupabaseEventRepository.listSummaries | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 |
| 63.3::spec_review | 63.3 | SupabaseEventRepository.listSummaries | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。infra 4.1（R2＋R3並行・上限100・created_at降順）と照合。 |
| 63.3::quality_review | 63.3 | SupabaseEventRepository.listSummaries | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。app_state の形式不正は translator 経由で DataAccessError(Unexpected) に統一。 |
| 63::parent_check | 63 | SupabaseEventRepository | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。ポート EventRepository の全3メソッド、コンストラクタ依存4つ、エラー処理（タイムアウト・DataAccessError）を照合。 |
| 64.1::implement | 64.1 | SupabaseMatchTableRepository.findByEventId | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/supabase/supabase-match-table-repository.ts に findByEventId を実装（get_snapshot 共用、mapper.toMatchTable）。 |
| 64.1::write_test | 64.1 | SupabaseMatchTableRepository.findByEventId | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/supabase/supabase-match-table-repository.integration.test.ts（6件）を作成（全試合の順序・OPEN位置・試合表なし→null・存在しないID→null・到達不能・タイムアウト）。 |
| 64.1::run_test | 64.1 | SupabaseMatchTableRepository.findByEventId | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 保留分: supabase-match-table-repository.integration.test.ts（6件）。 |
| 64.1::spec_review | 64.1 | SupabaseMatchTableRepository.findByEventId | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。専用RPCを作らず get_snapshot を共用する設計判断と一致。 |
| 64.1::quality_review | 64.1 | SupabaseMatchTableRepository.findByEventId | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。 |
| 64::parent_check | 64 | SupabaseMatchTableRepository | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。ポート MatchTableRepository の全メソッド（findByEventId）を照合。 |
| 65.1::implement | 65.1 | SupabaseEventChangeNotifier.start | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/supabase/supabase-event-change-notifier.ts に start を実装。events の INSERT・UPDATE と app_state の UPDATE を1チャンネルで購読。id・revision・current_event_id だけを読んで ChangeSignal にし、SUBSCRIBED→Connected、CHANNEL_ERROR/TIMED_OUT/CLOSED→Disconnected、要求中→Connecting。リスナーの例外・読めない通知は捕捉してログ（購読を止めない）。解除は removeChannel（二重呼び出し無害）。AI判断: 購読は同時に1つ（再 start で前の購読を解除）。解除後の状態は Disconnected。 |
| 65.1::write_test | 65.1 | SupabaseEventChangeNotifier.start | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/supabase/supabase-event-change-notifier.integration.test.ts を作成（10件のうち start 系: Connecting→Connected、解除後に通知なし、解除二重呼び出し、再start、EventUpdated・新規イベント・CurrentEventChanged、試合表置換で通知が1件のみ、リスナー例外後も配信継続）。 |
| 65.1::run_test | 65.1 | SupabaseEventChangeNotifier.start | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 保留分: supabase-event-change-notifier.integration.test.ts（10件）。 |
| 65.1::spec_review | 65.1 | SupabaseEventChangeNotifier.start | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0（軽微な追加2件は設計同期済み））。購読対象・DELETE非購読・matches非購読・状態対応表・ペイロードは id/revision/current_event_id のみ、を照合。 |
| 65.1::quality_review | 65.1 | SupabaseEventChangeNotifier.start | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。例外のもみ消しではなくログ出力つきで捕捉（ポート仕様どおり）。 |
| 65.2::implement | 65.2 | SupabaseEventChangeNotifier.connectionState | 実装 | ✅ done | micro-impl-agent代行(implement) | connectionState を実装（直近の通知状態。初期値 Connecting）。 |
| 65.2::write_test | 65.2 | SupabaseEventChangeNotifier.connectionState | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合試験に connectionState（開始前・開始直後 Connecting、接続後 Connected、解除後 Disconnected）を作成。 |
| 65.2::run_test | 65.2 | SupabaseEventChangeNotifier.connectionState | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 試験用DBへのTLS接続が社内SSLプロキシ（証明書期限切れ）で不可のため、ユーザー判断で今回は実行しない（pending-issues.md PENDING-001）。 |
| 65.2::spec_review | 65.2 | SupabaseEventChangeNotifier.connectionState | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。 |
| 65.2::quality_review | 65.2 | SupabaseEventChangeNotifier.connectionState | コード品質レビュー | ✅ done | code-review-agent代行 | PASS（ERROR0/WARNING0）。 |
| 65::parent_check | 65 | SupabaseEventChangeNotifier | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。ポート EventChangeNotifier の全メソッド（start・connectionState）と設計の購読・再接続・ペイロード方針を照合。実機（iOS Safari・Android Chrome）での再接続確認は設計どおり実装WF後半の実機試験で行う。 |
| 68.1::implement | 68.1 | ViewerSyncService.start | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。状態遷移表のLoading起点・notifier/visibility購読・runIdによる古い結果の破棄・INFOログを設計と照合。 |
| 68.1::write_test | 68.1 | ViewerSyncService.start | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-sync-service.browser.test.ts（16件・実ブラウザ・実の通信失敗） の start 系5件（Failed遷移・ServiceSuspected3回目・ERROR1回後WARNING・再start・画面復帰）＋ tests/application/viewer/viewer-sync-service.integration.browser.test.ts（7件・作成/レビュー済み・実行保留） の start 系5件。 |
| 68.1::run_test | 68.1 | ViewerSyncService.start | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 成功系（Loading→Live、Realtime通知、Polling切替、Stale遷移）は試験用Supabaseが必要な統合試験でのみ検証できる（pending-issues.md PENDING-001）。失敗系はブラウザ試験で全件パス（16件）。 |
| 68.1::spec_review | 68.1 | ViewerSyncService.start | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。状態遷移表・状態保持・ログ文言と一致。想定外例外もERRORログのうえ失敗として扱う。 |
| 68.1::quality_review | 68.1 | ViewerSyncService.start | コード品質レビュー | ✅ done | code-review-agent代行 | 直列化・runId・タイマー管理は妥当。ファイル約250行（目安200行超）だが状態遷移を1クラスに集約する設計のため例外（設計の状態クラスは内部の分岐で実装）。モック・ダミー無し。 |
| 68.2::implement | 68.2 | ViewerSyncService.stop | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。タイマー・購読解除・runId更新を設計と照合。購読者へは通知しない。 |
| 68.2::write_test | 68.2 | ViewerSyncService.stop | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-sync-service.browser.test.ts（16件・実ブラウザ・実の通信失敗） の stop 系3件（停止後ポーリング停止・初回取得中の停止・停止後の画面復帰で再取得しない）＋ 統合1件。 |
| 68.2::run_test | 68.2 | ViewerSyncService.stop | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験16件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 68.2::spec_review | 68.2 | ViewerSyncService.stop | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。購読解除後の遅延結果は破棄。 |
| 68.2::quality_review | 68.2 | ViewerSyncService.stop | コード品質レビュー | ✅ done | code-review-agent代行 | 二重解除でも無害。PASS。 |
| 68.3::implement | 68.3 | ViewerSyncService.refresh | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。取得中は完了後に1回追加（refetchRequested）、取得は常に直列を設計と照合。 |
| 68.3::write_test | 68.3 | ViewerSyncService.refresh | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-sync-service.browser.test.ts（16件・実ブラウザ・実の通信失敗） の refresh 系2件（同時3回呼びで追加取得は1回・完了後は新規1回）。 |
| 68.3::run_test | 68.3 | ViewerSyncService.refresh | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験16件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 68.3::spec_review | 68.3 | ViewerSyncService.refresh | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 68.3::quality_review | 68.3 | ViewerSyncService.refresh | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 68.4::implement | 68.4 | ViewerSyncService.retry | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。Failed→Loading→取得、失敗回数の引き継ぎを設計と照合。 |
| 68.4::write_test | 68.4 | ViewerSyncService.retry | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-sync-service.browser.test.ts（16件・実ブラウザ・実の通信失敗） の retry 1件（Failed→Loading→Failed、連続失敗2→3でServiceSuspected）。 |
| 68.4::run_test | 68.4 | ViewerSyncService.retry | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験16件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 68.4::spec_review | 68.4 | ViewerSyncService.retry | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 68.4::quality_review | 68.4 | ViewerSyncService.retry | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 68.5::implement | 68.5 | ViewerSyncService.subscribe | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。登録時に現状を1回通知、解除関数、購読者の例外を捕捉してERRORログを設計と照合。 |
| 68.5::write_test | 68.5 | ViewerSyncService.subscribe | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-sync-service.browser.test.ts（16件・実ブラウザ・実の通信失敗） の subscribe 3件（登録時1回・解除後は通知なし・購読者例外でも他へ通知）。 |
| 68.5::run_test | 68.5 | ViewerSyncService.subscribe | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験16件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 68.5::spec_review | 68.5 | ViewerSyncService.subscribe | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 68.5::quality_review | 68.5 | ViewerSyncService.subscribe | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 68.6::implement | 68.6 | ViewerSyncService.model | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。現在の状態を返すだけ。初期状態（Loading・snapshot null）を設計と照合。 |
| 68.6::write_test | 68.6 | ViewerSyncService.model | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-sync-service.browser.test.ts（16件・実ブラウザ・実の通信失敗） の model 1件。 |
| 68.6::run_test | 68.6 | ViewerSyncService.model | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験16件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 68.6::spec_review | 68.6 | ViewerSyncService.model | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 68.6::quality_review | 68.6 | ViewerSyncService.model | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 68::parent_check | 68 | ViewerSyncService | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。設計の型(SyncStatus・FailureReason・SyncModel・SyncConfig)・6メソッド・状態遷移表・再取得の4契機・バックオフ・ログ文言・エラー処理を照合。 |
| 69.1::implement | 69.1 | ViewerHomeQuery.buildHome | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。NoSelection／Selected(finder.find)・ヘッダー情報・試合表なしを設計と照合。 |
| 69.1::write_test | 69.1 | ViewerHomeQuery.buildHome | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-home-query.test.ts（17件） の buildHome 系。 |
| 69.1::run_test | 69.1 | ViewerHomeQuery.buildHome | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 69.1::spec_review | 69.1 | ViewerHomeQuery.buildHome | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。表示文言の整形は行わない。 |
| 69.1::quality_review | 69.1 | ViewerHomeQuery.buildHome | コード品質レビュー | ✅ done | code-review-agent代行 | 純粋・状態なし。PASS。 |
| 69.2::implement | 69.2 | ViewerHomeQuery.buildAll | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。ヘッダー＋rounds(overviewBuilder.build)・試合表なしでrounds空を設計と照合。 |
| 69.2::write_test | 69.2 | ViewerHomeQuery.buildAll | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-home-query.test.ts（17件） の buildAll 系。 |
| 69.2::run_test | 69.2 | ViewerHomeQuery.buildAll | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 69.2::spec_review | 69.2 | ViewerHomeQuery.buildAll | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 69.2::quality_review | 69.2 | ViewerHomeQuery.buildAll | コード品質レビュー | ✅ done | code-review-agent代行 | 純粋。PASS。 |
| 69.3::implement | 69.3 | ViewerHomeQuery.buildPicker | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。チーム別名前・isSelected・rosterEmptyを設計と照合。 |
| 69.3::write_test | 69.3 | ViewerHomeQuery.buildPicker | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/viewer-home-query.test.ts（17件） の buildPicker 系。 |
| 69.3::run_test | 69.3 | ViewerHomeQuery.buildPicker | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 69.3::spec_review | 69.3 | ViewerHomeQuery.buildPicker | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 69.3::quality_review | 69.3 | ViewerHomeQuery.buildPicker | コード品質レビュー | ✅ done | code-review-agent代行 | 純粋。PASS。 |
| 69::parent_check | 69 | ViewerHomeQuery | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。型(HomeView・AllView・PickerView等)と3メソッドを照合。 |
| 70.1::implement | 70.1 | LocalStorageNameStore.load | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。storage null→null、getItem例外→null＋WARNING、PlayerName.parseで不正値→nullを設計と照合。 |
| 70.1::write_test | 70.1 | LocalStorageNameStore.load | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/viewer/local-storage-name-store.browser.test.ts（14件・実localStorage） の load 系。 |
| 70.1::run_test | 70.1 | LocalStorageNameStore.load | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験14件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 70.1::spec_review | 70.1 | LocalStorageNameStore.load | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。ログに名前を出さない。 |
| 70.1::quality_review | 70.1 | LocalStorageNameStore.load | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 70.2::implement | 70.2 | LocalStorageNameStore.save | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。setItem成功true、null storage・容量超過(QuotaExceededError)でfalse＋WARNINGを設計と照合。 |
| 70.2::write_test | 70.2 | LocalStorageNameStore.save | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/viewer/local-storage-name-store.browser.test.ts（14件・実localStorage） の save 系（実ブラウザで容量を満杯にして容量超過も再現）。 |
| 70.2::run_test | 70.2 | LocalStorageNameStore.save | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験14件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 70.2::spec_review | 70.2 | LocalStorageNameStore.save | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 70.2::quality_review | 70.2 | LocalStorageNameStore.save | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 70::parent_check | 70 | LocalStorageNameStore | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。キー名 pickle.viewer.selectedName.v1・load・save・ログに名前を出さない方針を照合。 |
| 71.1::implement | 71.1 | BrowserVisibilityNotifier.start | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。visibilitychangeでvisibleのときだけ呼ぶ・コールバック例外のERRORログ・二重解除無害を設計と照合。 |
| 71.1::write_test | 71.1 | BrowserVisibilityNotifier.start | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/viewer/browser-visibility-notifier.browser.test.ts（6件）。 |
| 71.1::run_test | 71.1 | BrowserVisibilityNotifier.start | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験6件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 71.1::spec_review | 71.1 | BrowserVisibilityNotifier.start | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 71.1::quality_review | 71.1 | BrowserVisibilityNotifier.start | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 71::parent_check | 71 | BrowserVisibilityNotifier | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。start（1メソッド）と解除・例外捕捉を照合。 |
| 72::implement | 72 | h（安全な要素生成） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。function-spec 8と照合。textContent・class・attrs・on(addEventListener)。on*属性とjavascript:のhref(空白・改行混入含む)を拒否。 |
| 72::write_test | 72 | h（安全な要素生成） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/dom.browser.test.ts（23件・実ブラウザ。script/imgを含む文字列がテキストになること・拒否ケース）。 |
| 72::run_test | 72 | h（安全な要素生成） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験23件全件パス。 |
| 72::spec_review | 72 | h（安全な要素生成） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。迂回(空白・改行)も拒否する点は設計の補強。 |
| 72::quality_review | 72 | h（安全な要素生成） | コード品質レビュー | ✅ done | code-review-agent代行 | innerHTML不使用。PASS。 |
| 73::implement | 73 | parseHash | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。function-spec 2と照合。#/allのみall、それ以外はhome。 |
| 73::write_test | 73 | parseHash | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/routing.test.ts（空・#/・#/all・#/all/・#/x を網羅。it.each）。 |
| 73::run_test | 73 | parseHash | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。 |
| 73::spec_review | 73 | parseHash | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 73::quality_review | 73 | parseHash | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 74.1::implement | 74.1 | describeFailure | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。gui-design.md 2.5と照合。ServiceSuspected の文言が「サービスが一時停止している可能性があります。運営にお知らせください」と一致するよう、見出しに句点を補った（実装修正。見出し＋説明の連結が設計文言と完全一致）。 |
| 74.1::write_test | 74.1 | describeFailure | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/view-text.test.ts の describeFailure 3種（文言完全一致・showReload true）。ServiceSuspected の期待値も修正。 |
| 74.1::run_test | 74.1 | describeFailure | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 74.1::spec_review | 74.1 | describeFailure | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。指摘（ServiceSuspected の句点欠落）を修正のうえ再確認。文言は設計と完全一致。 |
| 74.1::quality_review | 74.1 | describeFailure | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。メッセージは VIEWER_MESSAGES に集約。 |
| 74.2::implement | 74.2 | footerTexts | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。「試合表更新 HH:MM」「確認 HH:MM:SS」「自動更新(30秒)」を設計と照合。 |
| 74.2::write_test | 74.2 | footerTexts | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | view-text.test.ts の footerTexts 系（両時刻・--:--プレースホルダー・Polling併記・他状態は併記なし・0時台のゼロ埋め）。 |
| 74.2::run_test | 74.2 | footerTexts | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 74.2::spec_review | 74.2 | footerTexts | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 74.2::quality_review | 74.2 | footerTexts | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 74.3::implement | 74.3 | slotText | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。名前、OPEN枠はOPENを設計と照合。 |
| 74.3::write_test | 74.3 | slotText | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | view-text.test.ts の slotText 2件。 |
| 74.3::run_test | 74.3 | slotText | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 74.3::spec_review | 74.3 | slotText | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 74.3::quality_review | 74.3 | slotText | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 74.4::implement | 74.4 | describeNextMatch | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。Waiting/Playing/Resting/Finished/NotInTableのカード種別・文言・この後の予定・OPEN表示を設計(gui-design.md 2.2判定表)と照合。 |
| 74.4::write_test | 74.4 | describeNextMatch | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | view-text.test.ts の describeNextMatch 系8件（5状態・OPENパートナー/相手・文言差替）。 |
| 74.4::run_test | 74.4 | describeNextMatch | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 74.4::spec_review | 74.4 | describeNextMatch | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 74.4::quality_review | 74.4 | describeNextMatch | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 74.5::implement | 74.5 | decideAutoScroll | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。初回は常にtrue、手動スクロール後はfalse、ラウンド変更時のみtrueを設計と照合。 |
| 74.5::write_test | 74.5 | decideAutoScroll | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | view-text.test.ts の decideAutoScroll（8通りの組み合わせ）。 |
| 74.5::run_test | 74.5 | decideAutoScroll | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | unit全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 74.5::spec_review | 74.5 | decideAutoScroll | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 74.5::quality_review | 74.5 | decideAutoScroll | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 74::parent_check | 74 | 表示文字列・表示判断の純粋関数 | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。function-spec 3〜7（describeFailure・footerTexts・slotText・describeNextMatch・decideAutoScroll）と型・メッセージ集約を照合。 |
| 77::implement | 77 | renderHome（V-HOME） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。gui-design.md 2.2と照合。未選択の入口・選択名・次の試合/今の試合/休憩カード・この後の予定・警告(保存不可・試合表なし)・全コートへのリンク。 |
| 77::write_test | 77 | renderHome（V-HOME） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/render-home.browser.test.ts（22件。360px/320pxで横スクロールなし・ボタン高さ48px以上・試合時刻24px以上太字・コントラスト）。マークアップ文字を含む名前の描画は、名称型が<>を禁止するためHTMLエンティティ文字列で検証するよう修正。 |
| 77::run_test | 77 | renderHome（V-HOME） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験22件全件パス。 |
| 77::spec_review | 77 | renderHome（V-HOME） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。gui-design 2.2のUI要素と1対1で一致。 |
| 77::quality_review | 77 | renderHome（V-HOME） | コード品質レビュー | ✅ done | code-review-agent代行 | 操作は data-action のみ。PASS。 |
| 78::implement | 78 | renderAll（V-ALL） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。gui-design.md 2.3と照合。ラウンドカード・コート行・OPEN枠・休憩者・今ここ(data-current)・自分の名前のハイライト・今ここへ移動ボタン。 |
| 78::write_test | 78 | renderAll（V-ALL） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/render-all.browser.test.ts（20件）。マークアップ文字の検証をHTMLエンティティ文字列に修正。 |
| 78::run_test | 78 | renderAll（V-ALL） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験20件全件パス。 |
| 78::spec_review | 78 | renderAll（V-ALL） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 78::quality_review | 78 | renderAll（V-ALL） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 79::implement | 79 | renderPickerSheet（V-PICK） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。gui-design.md 2.4と照合。dialog・aria-labelledby・チーム別見出し・2列の名前ボタン(48px以上)・選択中のチェック+aria-pressed・名簿が空のメッセージ。 |
| 79::write_test | 79 | renderPickerSheet（V-PICK） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/render-picker.browser.test.ts（12件）。閉じたダイアログは高さ0のため、閉じるボタン高さの検証を開いた状態に修正。マークアップ文字の検証もエンティティ文字列に修正。 |
| 79::run_test | 79 | renderPickerSheet（V-PICK） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験12件全件パス。 |
| 79::spec_review | 79 | renderPickerSheet（V-PICK） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 79::quality_review | 79 | renderPickerSheet（V-PICK） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 80::implement | 80 | renderStateScreen（V-STATE） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。gui-design.md 2.5と照合。3原因の見出し・説明・再読み込みボタン。内部エラーコードは表示しない。 |
| 80::write_test | 80 | renderStateScreen（V-STATE） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/render-state.browser.test.ts（11件）。ServiceSuspected の期待値を設計文言に合わせて修正。 |
| 80::run_test | 80 | renderStateScreen（V-STATE） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験11件全件パス。 |
| 80::spec_review | 80 | renderStateScreen（V-STATE） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり（文言は設計と完全一致）。 |
| 80::quality_review | 80 | renderStateScreen（V-STATE） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 81.1::implement | 81.1 | renderApp | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。状態ごとの画面（Loading/Failed/Live/Polling/Stale）・ヘッダー・タブ(role=tablist)・フッター・フォーカスとスクロール維持・描画例外時のV-STATE代替を設計(function-spec 9)と照合。deps に saveFailed・loadingSlow を追加（設計同期で追記）。 |
| 81.1::write_test | 81.1 | renderApp | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/render-app.browser.test.ts（28件・実ブラウザ）。今回新規作成。 |
| 81.1::run_test | 81.1 | renderApp | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | render-app 28件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 81.1::spec_review | 81.1 | renderApp | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。deps追加は設計同期で追記済み。 |
| 81.1::quality_review | 81.1 | renderApp | コード品質レビュー | ✅ done | code-review-agent代行 | 描画例外を捕捉してログ・代替表示。PASS。 |
| 81.2::implement | 81.2 | renderStaleBanner | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。文言「最新の情報を取得できていません（最終取得 HH:MM:SS）。自動で再試行しています」・role=statusを設計と照合。 |
| 81.2::write_test | 81.2 | renderStaleBanner | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | render-app.browser.test.ts の renderStaleBanner 2件＋Stale画面の1件。 |
| 81.2::run_test | 81.2 | renderStaleBanner | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | render-app 28件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 81.2::spec_review | 81.2 | renderStaleBanner | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 81.2::quality_review | 81.2 | renderStaleBanner | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 81.3::implement | 81.3 | renderConfigError | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。config/unexpectedの全画面メッセージ・role=alert・接続情報を表示しないことを設計と照合。 |
| 81.3::write_test | 81.3 | renderConfigError | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | render-app.browser.test.ts の renderConfigError 2件。 |
| 81.3::run_test | 81.3 | renderConfigError | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | render-app 28件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 81.3::spec_review | 81.3 | renderConfigError | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 81.3::quality_review | 81.3 | renderConfigError | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 81::parent_check | 81 | 画面全体・警告バナー・設定エラー | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。function-spec 9・14・15（renderApp・renderStaleBanner・renderConfigError）を照合。 |
| 83.1::implement | 83.1 | ParticipantSelection.current | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。生成時に store.load() で初期化・不正値/保存不可は nullを設計と照合。 |
| 83.1::write_test | 83.1 | ParticipantSelection.current | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/participant-selection.browser.test.ts（8件・実localStorage） の current 系4件。 |
| 83.1::run_test | 83.1 | ParticipantSelection.current | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験8件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 83.1::spec_review | 83.1 | ParticipantSelection.current | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 83.1::quality_review | 83.1 | ParticipantSelection.current | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 83.2::implement | 83.2 | ParticipantSelection.select | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。メモリ更新＋store.save、保存失敗でもメモリは有効(persisted=false)を設計と照合。 |
| 83.2::write_test | 83.2 | ParticipantSelection.select | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/viewer/participant-selection.browser.test.ts（8件・実localStorage） の select 系4件（保存・再読込・上書き・保存不可・容量超過）。 |
| 83.2::run_test | 83.2 | ParticipantSelection.select | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験8件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 83.2::spec_review | 83.2 | ParticipantSelection.select | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 83.2::quality_review | 83.2 | ParticipantSelection.select | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 83::parent_check | 83 | ParticipantSelection | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。current・selectと、保存不可時の動作(UC-002 AF-2)を照合。 |
| 84.1::implement | 84.1 | bindHandlers | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。クリック委譲(data-action)・名簿外の名前を拒否・シート開閉・Escape・手動スクロール検知・タブ切替(hashchange)・読み込み2秒表示・例外の捕捉を設計(function-spec 16)と照合。ctx に ui(ViewerUiState) を追加（設計同期で追記）。 |
| 84.1::write_test | 84.1 | bindHandlers | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/viewer/handlers.browser.test.ts（24件）＋ tests/presentation/viewer/handlers.integration.browser.test.ts（9件・作成/レビュー済み・実行保留）。 |
| 84.1::run_test | 84.1 | bindHandlers | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 保留: 名前選択(2タップ・保存・取消・名簿外拒否)と自動スクロール・Realtime追従は取得済みデータが必要な統合試験(handlers.integration.browser.test.ts)でのみ検証できる（PENDING-001）。それ以外はブラウザ試験24件全件パス。 |
| 84.1::spec_review | 84.1 | bindHandlers | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。名簿外の名前の拒否は設計の補強（XSS・改ざん対策）として維持。 |
| 84.1::quality_review | 84.1 | bindHandlers | コード品質レビュー | ✅ done | code-review-agent代行 | 約215行（目安200行超）。操作ごとに小関数へ分けてあり許容。ハンドラの例外は捕捉してERRORログ。PASS。 |
| 84.2::implement | 84.2 | scrollToCurrentRound | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。現在ラウンド(未開始は先頭)へスクロール・prefers-reduced-motionで即時を設計と照合。 |
| 84.2::write_test | 84.2 | scrollToCurrentRound | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | handlers.browser.test.ts の scrollToCurrentRound 3件＋「今ここへ移動」ボタン2件。 |
| 84.2::run_test | 84.2 | scrollToCurrentRound | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | ブラウザ試験24件全件パス。全件パス（npm run test:browser 184件・npm test 789件。skip/only/モックなし） |
| 84.2::spec_review | 84.2 | scrollToCurrentRound | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。 |
| 84.2::quality_review | 84.2 | scrollToCurrentRound | コード品質レビュー | ✅ done | code-review-agent代行 | PASS。 |
| 84::parent_check | 84 | 操作ハンドラ・自動スクロール | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件）。function-spec 16・17（bindHandlers・scrollToCurrentRound）の全操作を照合。 |
| 89::implement | 89 | AdminOperationError | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-operation-error.ts: AdminOperationError（kind 8種・issues/code/retryAfterSeconds/remainingAttempts/serviceSuspected・cause保持）。種別ごとの日本語固定メッセージで内部コード・PINを含めない。 |
| 89::write_test | 89 | AdminOperationError | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/admin-operation-error.test.ts 新規（6件）: 既定値・全詳細の保持・全8種別の日本語メッセージ・0値の保持・causeの文言を複写しない。 |
| 89::run_test | 89 | AdminOperationError | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/application/admin: admin-operation-error 6件パス。観点網羅OK。 |
| 89::spec_review | 89 | AdminOperationError | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 serviceSuspected既定false、Errorを継承しcause保持。 |
| 89::quality_review | 89 | AdminOperationError | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 テストは実インスタンス・独立・命名規則OK。 |
| 90.1::implement | 90.1 | AdminRpcPayloadSerializer.matches | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/admin-rpc-payload-serializer.ts matches: 試合表→[{round,court,slots[4]}]（OPENはnull。ラウンド・コート順）。 |
| 90.1::write_test | 90.1 | AdminRpcPayloadSerializer.matches | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/admin-rpc-payload-serializer.test.ts（10件）: 標準表の完全一致・並び替え・全OPEN・ラウンド30/コートF境界・SnapshotMapperとの往復で同じ試合表。 |
| 90.1::run_test | 90.1 | AdminRpcPayloadSerializer.matches | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/infrastructure/admin: serializer 10件パス。 |
| 90.1::spec_review | 90.1 | AdminRpcPayloadSerializer.matches | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 Undo復元が依存する往復（SnapshotMapper）をテストで確認。 |
| 90.1::quality_review | 90.1 | AdminRpcPayloadSerializer.matches | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 90.2::implement | 90.2 | AdminRpcPayloadSerializer.roster | 実装 | ✅ done | micro-impl-agent代行(implement) | AdminRpcPayloadSerializer.roster: {team1,team2}の名前配列（名簿順）。 |
| 90.2::write_test | 90.2 | AdminRpcPayloadSerializer.roster | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/admin-rpc-payload-serializer.test.ts（10件）: 2チーム・空名簿。 |
| 90.2::run_test | 90.2 | AdminRpcPayloadSerializer.roster | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | serializer 10件パス（同一ラン）。 |
| 90.2::spec_review | 90.2 | AdminRpcPayloadSerializer.roster | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 90.2::quality_review | 90.2 | AdminRpcPayloadSerializer.roster | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 90.3::implement | 90.3 | AdminRpcPayloadSerializer.event | 実装 | ✅ done | micro-impl-agent代行(implement) | AdminRpcPayloadSerializer.event: 設定保存RPC用のフラット引数（p_event_id・p_name・p_team1_name・p_team2_name・p_start_time=HH:MM・p_match_minutes・p_court_count。PINを含めない）。 |
| 90.3::write_test | 90.3 | AdminRpcPayloadSerializer.event | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/admin-rpc-payload-serializer.test.ts（10件）: 既定値・変更後（09:05・60分・1面）・p_pinが無いこと。 |
| 90.3::run_test | 90.3 | AdminRpcPayloadSerializer.event | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | serializer 10件パス（同一ラン）。 |
| 90.3::spec_review | 90.3 | AdminRpcPayloadSerializer.event | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 90.3::quality_review | 90.3 | AdminRpcPayloadSerializer.event | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 90::parent_check | 90 | AdminRpcPayloadSerializer | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。object-design-admin-page-infrastructure.md の AdminRpcPayloadSerializer 節（matches・roster・event の3メソッド、OPEN枠=null、ラウンド・コート順、startTime=HH:MM、SnapshotMapperとの往復）を実装・試験（unit 10件）と照合。RPC引数名は rpc_admin.sql のシグネチャと一致。 |
| 91.1::implement | 91.1 | AdminRpcResultMapper.toResult | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/admin-rpc-result-mapper.ts toResult: ok:true→pickで値（pick例外はUNEXPECTED）、ok:false→既知コードのみ採用（Record網羅で型検査）、issues/params/整数のみ採用、想定外の形はすべてUNEXPECTED。 |
| 91.1::write_test | 91.1 | AdminRpcResultMapper.toResult | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/admin-rpc-result-mapper.test.ts（34件）: 13コード全部・remaining_attempts=0・retry_after_seconds・issuesの選別・params選別・未知コード・prototype名（toString/__proto__）・null/配列/文字列などの想定外・未知フィールド（PIN・SQL）を複写しない。 |
| 91.1::run_test | 91.1 | AdminRpcResultMapper.toResult | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/infrastructure/admin: mapper 34件パス。 |
| 91.1::spec_review | 91.1 | AdminRpcResultMapper.toResult | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計同期: pickの引数型RpcEnvelopeを公開、issues/paramsの選別規則を追記。 |
| 91.1::quality_review | 91.1 | AdminRpcResultMapper.toResult | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 catchの握りつぶしは設計（想定外はUNEXPECTED）に明記・コメントで根拠を記載。 |
| 91::parent_check | 91 | AdminRpcResultMapper | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。toResult（唯一の公開メソッド）、ok:true→pick・pick例外→UNEXPECTED、ok:false→コード13種（未知はUNEXPECTED）・remaining_attempts/retry_after_seconds/issues の変換、形不正→UNEXPECTED、PIN非含有を照合（unit 34件）。設計同期#3と一致。 |
| 92.1::implement | 92.1 | SessionStorageAdminPinStore.load | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/session-storage-admin-pin-store.ts load: storage null/未保存/空文字/読み取り失敗→null（WARNING・理由の種別のみ）。キー pickle.admin.pin.v1。 |
| 92.1::write_test | 92.1 | SessionStorageAdminPinStore.load | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/session-storage-admin-pin-store.browser.test.ts（14件・実ブラウザ）: 保存→読み出し・未保存・null storage・空文字。 |
| 92.1::run_test | 92.1 | SessionStorageAdminPinStore.load | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/infrastructure/admin: pin-store 14件パス（実Chrome）。 |
| 92.1::spec_review | 92.1 | SessionStorageAdminPinStore.load | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 空文字をnull扱いにする点は設計同期済み。 |
| 92.1::quality_review | 92.1 | SessionStorageAdminPinStore.load | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 ログにPINを出さない（テストで確認）。try範囲は getItem のみ。 |
| 92.2::implement | 92.2 | SessionStorageAdminPinStore.save | 実装 | ✅ done | micro-impl-agent代行(implement) | SessionStorageAdminPinStore.save: sessionStorageへ書き込み、成功true／null storage・容量超過false（例外を出さない・WARNING）。localStorageは使わない。 |
| 92.2::write_test | 92.2 | SessionStorageAdminPinStore.save | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/session-storage-admin-pin-store.browser.test.ts（14件・実ブラウザ）: 版数付きキー・localStorageに書かない・上書き・null storage・実QuotaExceededError（sessionStorageを容量いっぱいまで詰めて再現）でfalseとWARNING・PIN非出力。 |
| 92.2::run_test | 92.2 | SessionStorageAdminPinStore.save | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | pin-store 14件パス（同一ラン）。 |
| 92.2::spec_review | 92.2 | SessionStorageAdminPinStore.save | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 92.2::quality_review | 92.2 | SessionStorageAdminPinStore.save | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 92.3::implement | 92.3 | SessionStorageAdminPinStore.clear | 実装 | ✅ done | micro-impl-agent代行(implement) | SessionStorageAdminPinStore.clear: removeItem（失敗しても例外を出さない）。 |
| 92.3::write_test | 92.3 | SessionStorageAdminPinStore.clear | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/session-storage-admin-pin-store.browser.test.ts（14件・実ブラウザ）: 保存後の削除・未保存・null storage・他のキーを消さない。 |
| 92.3::run_test | 92.3 | SessionStorageAdminPinStore.clear | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | pin-store 14件パス（同一ラン）。 |
| 92.3::spec_review | 92.3 | SessionStorageAdminPinStore.clear | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 92.3::quality_review | 92.3 | SessionStorageAdminPinStore.clear | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 92::parent_check | 92 | SessionStorageAdminPinStore | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。キー pickle.admin.pin.v1、load/save/clear、sessionStorage のみ（localStorage 不使用を grep で確認）、例外を出さない、ログは理由の種別のみでPINを出さない、空文字=null（設計同期#4）を照合（browser 14件）。 |
| 93.1::implement | 93.1 | SupabaseAdminCommandGateway.verifyPin | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts verifyPin: client.rpc('admin_verify_pin') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.1::write_test | 93.1 | SupabaseAdminCommandGateway.verifyPin | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: 正PINでok・誤PINでPIN_INVALID＋remainingAttempts（直後に正PINで失敗回数を戻す）。ブラウザ: verifyPin の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.1::run_test | 93.1 | SupabaseAdminCommandGateway.verifyPin | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.1::spec_review | 93.1 | SupabaseAdminCommandGateway.verifyPin | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_verify_pin。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.1::quality_review | 93.1 | SupabaseAdminCommandGateway.verifyPin | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.2::implement | 93.2 | SupabaseAdminCommandGateway.createEvent | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts createEvent: client.rpc('admin_create_event') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.2::write_test | 93.2 | SupabaseAdminCommandGateway.createEvent | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: 新規作成の既定値・同一IDの再送が冪等（一覧に1件）・誤PINで何も作られない。ブラウザ: createEvent の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.2::run_test | 93.2 | SupabaseAdminCommandGateway.createEvent | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.2::spec_review | 93.2 | SupabaseAdminCommandGateway.createEvent | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_create_event。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.2::quality_review | 93.2 | SupabaseAdminCommandGateway.createEvent | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.3::implement | 93.3 | SupabaseAdminCommandGateway.setCurrentEvent | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts setCurrentEvent: client.rpc('admin_set_current_event') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.3::write_test | 93.3 | SupabaseAdminCommandGateway.setCurrentEvent | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: 現在イベントになる・不明IDでNOT_FOUND。ブラウザ: setCurrentEvent の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.3::run_test | 93.3 | SupabaseAdminCommandGateway.setCurrentEvent | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.3::spec_review | 93.3 | SupabaseAdminCommandGateway.setCurrentEvent | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_set_current_event。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.3::quality_review | 93.3 | SupabaseAdminCommandGateway.setCurrentEvent | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.4::implement | 93.4 | SupabaseAdminCommandGateway.updateEventSettings | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts updateEventSettings: client.rpc('admin_update_event_settings') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.4::write_test | 93.4 | SupabaseAdminCommandGateway.updateEventSettings | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: 名前・設定の保存とrevision増加・使用中コート未満でCOURT_IN_USE・不明IDでNOT_FOUND。ブラウザ: updateEventSettings の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.4::run_test | 93.4 | SupabaseAdminCommandGateway.updateEventSettings | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.4::spec_review | 93.4 | SupabaseAdminCommandGateway.updateEventSettings | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_update_event_settings。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.4::quality_review | 93.4 | SupabaseAdminCommandGateway.updateEventSettings | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.5::implement | 93.5 | SupabaseAdminCommandGateway.replaceRoster | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts replaceRoster: client.rpc('admin_replace_roster') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.5::write_test | 93.5 | SupabaseAdminCommandGateway.replaceRoster | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: 名簿順の置換・空名簿・同内容の再送が冪等。ブラウザ: replaceRoster の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.5::run_test | 93.5 | SupabaseAdminCommandGateway.replaceRoster | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.5::spec_review | 93.5 | SupabaseAdminCommandGateway.replaceRoster | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_replace_roster。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.5::quality_review | 93.5 | SupabaseAdminCommandGateway.replaceRoster | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.6::implement | 93.6 | SupabaseAdminCommandGateway.setCurrentRound | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts setCurrentRound: client.rpc('admin_set_current_round') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.6::write_test | 93.6 | SupabaseAdminCommandGateway.setCurrentRound | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: 範囲内・0（未開始）・範囲外でROUND_OUT_OF_RANGE。ブラウザ: setCurrentRound の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.6::run_test | 93.6 | SupabaseAdminCommandGateway.setCurrentRound | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.6::spec_review | 93.6 | SupabaseAdminCommandGateway.setCurrentRound | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_set_current_round。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.6::quality_review | 93.6 | SupabaseAdminCommandGateway.setCurrentRound | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.7::implement | 93.7 | SupabaseAdminCommandGateway.replaceMatchTable | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts replaceMatchTable: client.rpc('admin_replace_match_table') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.7::write_test | 93.7 | SupabaseAdminCommandGateway.replaceMatchTable | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: roundCount・OPEN枠保持・現在ラウンドのリセット・シリアライズ往復で同一・コート数超過でVALIDATION。ブラウザ: replaceMatchTable の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.7::run_test | 93.7 | SupabaseAdminCommandGateway.replaceMatchTable | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.7::spec_review | 93.7 | SupabaseAdminCommandGateway.replaceMatchTable | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_replace_match_table。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.7::quality_review | 93.7 | SupabaseAdminCommandGateway.replaceMatchTable | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.8::implement | 93.8 | SupabaseAdminCommandGateway.renameSlot | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts renameSlot: client.rpc('admin_rename_slot') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.8::write_test | 93.8 | SupabaseAdminCommandGateway.renameSlot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: 名前変更・存在しない枠でNOT_FOUND。ブラウザ: renameSlot の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.8::run_test | 93.8 | SupabaseAdminCommandGateway.renameSlot | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.8::spec_review | 93.8 | SupabaseAdminCommandGateway.renameSlot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_rename_slot。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.8::quality_review | 93.8 | SupabaseAdminCommandGateway.renameSlot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.9::implement | 93.9 | SupabaseAdminCommandGateway.openSlot | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts openSlot: client.rpc('admin_open_slot') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.9::write_test | 93.9 | SupabaseAdminCommandGateway.openSlot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: OPEN化・二重実行が冪等。ブラウザ: openSlot の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.9::run_test | 93.9 | SupabaseAdminCommandGateway.openSlot | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.9::spec_review | 93.9 | SupabaseAdminCommandGateway.openSlot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_open_slot。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.9::quality_review | 93.9 | SupabaseAdminCommandGateway.openSlot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93.10::implement | 93.10 | SupabaseAdminCommandGateway.assignRestPlayer | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/supabase-admin-command-gateway.ts assignRestPlayer: client.rpc('admin_assign_rest_player') を1回（abortSignalタイムアウト15秒・リトライなし）。通信失敗・想定外はGatewayResultの失敗で返し例外を出さない。 |
| 93.10::write_test | 93.10 | SupabaseAdminCommandGateway.assignRestPlayer | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 統合: 休憩者の割当・埋まった枠でSLOT_NOT_OPEN・出場中の名前でNOT_REST_PLAYER・1msタイムアウトでTIMEOUT/COMMUNICATION。ブラウザ: assignRestPlayer の通信失敗（COMMUNICATION）・PIN非漏洩。 |
| 93.10::run_test | 93.10 | SupabaseAdminCommandGateway.assignRestPlayer | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（28件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: 同 *.browser.test.ts 13件（実Chrome・接続を受け付けないホスト）で10メソッドとも COMMUNICATION を例外なしで返し、PIN・ログ非漏洩を確認。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 93.10::spec_review | 93.10 | SupabaseAdminCommandGateway.assignRestPlayer | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 対応RPC=admin_assign_rest_player。引数・結果変換・失敗分類がobject-design-admin-page-infrastructure.mdの表と一致。ログは翻訳器とDEBUGのみ（二重計上なし。設計同期済み）。 |
| 93.10::quality_review | 93.10 | SupabaseAdminCommandGateway.assignRestPlayer | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try範囲はrpc実行のみ。PINをログ・結果に出さない。 |
| 93::parent_check | 93 | SupabaseAdminCommandGateway | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。ポート10メソッドとRPC対応表・引数名（rpc_admin.sql の10関数のシグネチャと一致）、AbortSignal.timeout(requestTimeoutMs)、try は rpc 実行のみ、error→translator→COMMUNICATION/TIMEOUT/SERVICE_UNAVAILABLE/UNEXPECTED、リトライなし、PINは引数のみを照合。通信失敗は browser 13件で確認、成功・拒否は統合28件（実行保留）。 |
| 94.1::implement | 94.1 | AdminSession.restore | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts restore: 保存済みPINがあればLoggedIn（メモリにも保持）、なければLoggedOut。 |
| 94.1::write_test | 94.1 | AdminSession.restore | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: 未保存・保存済みからの復元・requirePin。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.1::run_test | 94.1 | AdminSession.restore | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.1::spec_review | 94.1 | AdminSession.restore | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.1::quality_review | 94.1 | AdminSession.restore | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.2::implement | 94.2 | AdminSession.login | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts login: 形式検証（8〜64文字・制御文字なし）→Verifying→verifyPin。成功でLoggedIn＋保存、PIN_INVALIDでRejected（残り回数）、LOCKEDでLocked（now+秒）、その他はCommunicationError。ロック中・確認中の二重呼び出しはRPCを出さない。 |
| 94.2::write_test | 94.2 | AdminSession.login | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: 形式不正3種・境界8/64文字・通信失敗・二重login共有・ロック中/解除後・notice解除・ログ非漏洩。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.2::run_test | 94.2 | AdminSession.login | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.2::spec_review | 94.2 | AdminSession.login | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.2::quality_review | 94.2 | AdminSession.login | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.3::implement | 94.3 | AdminSession.logout | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts logout: PINをメモリ・ストアから破棄してLoggedOut（notice・ロックもクリア）。 |
| 94.3::write_test | 94.3 | AdminSession.logout | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: ログアウトでの破棄・notice解除・ロック後の再restore。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.3::run_test | 94.3 | AdminSession.logout | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.3::spec_review | 94.3 | AdminSession.logout | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.3::quality_review | 94.3 | AdminSession.logout | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.4::implement | 94.4 | AdminSession.requirePin | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts requirePin: LoggedInのときだけメモリ上のPINを返す。それ以外はAdminOperationError(NotLoggedIn)。 |
| 94.4::write_test | 94.4 | AdminSession.requirePin | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: LoggedOut・restore前・ログアウト後のNotLoggedIn・復元PINの取得。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.4::run_test | 94.4 | AdminSession.requirePin | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.4::spec_review | 94.4 | AdminSession.requirePin | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.4::quality_review | 94.4 | AdminSession.requirePin | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.5::implement | 94.5 | AdminSession.onPinRejected | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts onPinRejected: PINを破棄しLoggedOut＋notice=PinRejected（UC-031）。 |
| 94.5::write_test | 94.5 | AdminSession.onPinRejected | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: PIN破棄・notice・requirePinが失敗。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.5::run_test | 94.5 | AdminSession.onPinRejected | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.5::spec_review | 94.5 | AdminSession.onPinRejected | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.5::quality_review | 94.5 | AdminSession.onPinRejected | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.6::implement | 94.6 | AdminSession.onLocked | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts onLocked: PINを破棄しLocked（lockedUntil）へ。 |
| 94.6::write_test | 94.6 | AdminSession.onLocked | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: ロック状態・PIN破棄・requirePinが失敗。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.6::run_test | 94.6 | AdminSession.onLocked | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.6::spec_review | 94.6 | AdminSession.onLocked | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.6::quality_review | 94.6 | AdminSession.onLocked | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.7::implement | 94.7 | AdminSession.tick | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts tick: Lockedで解除時刻以降ならLoggedOutへ。 |
| 94.7::write_test | 94.7 | AdminSession.tick | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: 解除直前（59,999ms）・ちょうど解除時刻・ロック外では不変。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.7::run_test | 94.7 | AdminSession.tick | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.7::spec_review | 94.7 | AdminSession.tick | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.7::quality_review | 94.7 | AdminSession.tick | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.8::implement | 94.8 | AdminSession.remainingLockSeconds | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts remainingLockSeconds: ロック残り秒（切り上げ）。ロックでなければ0。 |
| 94.8::write_test | 94.8 | AdminSession.remainingLockSeconds | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: 0/1/59,000/59,001/59,999/60,000/120,000ms・未ロック。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.8::run_test | 94.8 | AdminSession.remainingLockSeconds | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.8::spec_review | 94.8 | AdminSession.remainingLockSeconds | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.8::quality_review | 94.8 | AdminSession.remainingLockSeconds | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.9::implement | 94.9 | AdminSession.subscribe | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts subscribe: 登録時に現在値を1回通知。解除関数を返す。購読者の例外は捕捉してERRORログ。 |
| 94.9::write_test | 94.9 | AdminSession.subscribe | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: 登録時通知・解除後は通知なし・購読者の例外で他へ影響しない。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.9::run_test | 94.9 | AdminSession.subscribe | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.9::spec_review | 94.9 | AdminSession.subscribe | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.9::quality_review | 94.9 | AdminSession.subscribe | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94.10::implement | 94.10 | AdminSession.model | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-session.ts model: 現在の認証状態を返す（遷移のたび新しいオブジェクト）。 |
| 94.10::write_test | 94.10 | AdminSession.model | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-session.browser.test.ts（36件）: 遷移後に別オブジェクト・過去の値を変更しない。統合（admin-session.integration.test.ts 6件）: 実RPCでの遷移。 |
| 94.10::run_test | 94.10 | AdminSession.model | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-session.integration.test.ts（6件）は試験用Supabaseの実RPC（正PIN・誤PIN・5回連続失敗のロックと60秒後の復帰）が必要で、社内プロキシのため実行見送り。実行できた範囲: admin-session.browser.test.ts 36件＋pin-format.test.ts 16件（実Chrome・実sessionStorage・実の通信失敗）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 94.10::spec_review | 94.10 | AdminSession.model | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 設計との差分（ロック中のRPC省略・二重login共有・例外時の復帰・PIN_NOT_SETの扱い）は設計同期済み。 |
| 94.10::quality_review | 94.10 | AdminSession.model | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 PINはログ・例外に出さない（テストで確認）。verifyのtry範囲はゲートウェイ呼び出しのみ。 |
| 94::parent_check | 94 | AdminSession | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。restore・login・logout・requirePin・onPinRejected・onLocked・tick・remainingLockSeconds・subscribe・model の10メソッド、AdminSessionModel の4項目、LoginOutcome 5種、状態遷移表、PIN形式（8〜64文字・制御文字なし）、メモリ上のPIN保持、PIN非ログを照合（browser 36件・統合6件は保留）。設計同期#1〜#3と一致。 |
| 95.1::implement | 95.1 | AuthorizedCommandExecutor.run | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/authorized-command-executor.ts run: requirePinでPINを渡しoperationを実行。ok→値、ok:false→13コードをAdminOperationErrorへ分類（PIN_INVALID→onPinRejected、LOCKED→onLocked(now+秒)）。通信系の連続3回でserviceSuspected、サーバー応答で連続数リセット。operationの例外はUnexpected（cause保持）、AdminOperationErrorは素通し。 |
| 95.1::write_test | 95.1 | AuthorizedCommandExecutor.run | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | authorized-command-executor.browser.test.ts（34件・実AdminSession・実sessionStorage）: 成功・未ログイン・13コードの分類・issues/残回数の伝達・セッション反映・連続失敗の数え方5種・例外の包み・PIN非漏洩。統合: 実RPC（authorized-command-executor.integration.test.ts 6件、integration.browser.test.ts 2件）。 |
| 95.1::run_test | 95.1 | AuthorizedCommandExecutor.run | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 統合試験（Node 6件・ブラウザ 2件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: browser 34件パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 95.1::spec_review | 95.1 | AuthorizedCommandExecutor.run | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 コンストラクタの時計引数・連続失敗の数え方は設計同期済み。 |
| 95.1::quality_review | 95.1 | AuthorizedCommandExecutor.run | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 中間層のERRORログ＋throwは設計書（副作用: ERRORログ（コードのみ））に明記のため受容。ログにPINなし（テストで確認）。 |
| 95::parent_check | 95 | AuthorizedCommandExecutor | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。run（唯一の公開メソッド）、分類表13コード、PinRejected→onPinRejected・Locked→onLocked（解除時刻=now+retryAfterSeconds、既定60秒）、通信系の連続失敗3回以上で serviceSuspected、operation の例外→Unexpected、ERRORログはコードのみを照合（browser 34件・統合8件は保留）。設計同期#4と一致。 |
| 96.1::implement | 96.1 | AdminWorkspace.start | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-workspace.ts start: 変更通知の購読を始め現在イベントを初回取得。開始済みなら止めてやり直す。接続前・切断の間はポーリング。 |
| 96.1::write_test | 96.1 | AdminWorkspace.start | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-workspace.browser.test.ts（17件）: 初回失敗でLoading→Error(Communication)・ログ1回・2回開始・ポーリング継続。統合: 実取得・実Realtime（9件）。 |
| 96.1::run_test | 96.1 | AdminWorkspace.start | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-workspace.integration.test.ts（9件）は試験用Supabaseの実取得・実Realtimeが必要で、社内プロキシのため実行見送り。実行できた範囲: admin-workspace.browser.test.ts 17件＋admin-workspace-fetch.test.ts 5件＋admin-workspace-model.test.ts 5件はパス（実Chrome・実の通信失敗）。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 96.1::spec_review | 96.1 | AdminWorkspace.start | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 ポーリングを「Connectedでない間」とした点・時計引数・ファイル分割（model/fetch）は設計同期済み。 |
| 96.1::quality_review | 96.1 | AdminWorkspace.start | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 約200行以内（型・取得変換を分離）。取得失敗はERRORログ1回＋Error状態（二重計上なし）。 |
| 96.2::implement | 96.2 | AdminWorkspace.stop | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-workspace.ts stop: タイマーと購読を解除し、停止後に戻る取得結果を捨てる。 |
| 96.2::write_test | 96.2 | AdminWorkspace.stop | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-workspace.browser.test.ts（17件）: 停止後の通知・ログが増えない・取得中に停止した結果を捨てる・開始前のstop。統合: 実取得・実Realtime（9件）。 |
| 96.2::run_test | 96.2 | AdminWorkspace.stop | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-workspace.integration.test.ts（9件）は試験用Supabaseの実取得・実Realtimeが必要で、社内プロキシのため実行見送り。実行できた範囲: admin-workspace.browser.test.ts 17件＋admin-workspace-fetch.test.ts 5件＋admin-workspace-model.test.ts 5件はパス（実Chrome・実の通信失敗）。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 96.2::spec_review | 96.2 | AdminWorkspace.stop | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 ポーリングを「Connectedでない間」とした点・時計引数・ファイル分割（model/fetch）は設計同期済み。 |
| 96.2::quality_review | 96.2 | AdminWorkspace.stop | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 約200行以内（型・取得変換を分離）。取得失敗はERRORログ1回＋Error状態（二重計上なし）。 |
| 96.3::implement | 96.3 | AdminWorkspace.openEvent | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-workspace.ts openEvent: 編集対象を切り替え（世代を進めて古い結果を捨てる）、Loading→取得。失敗しても例外を送出せずerrorで表す。 |
| 96.3::write_test | 96.3 | AdminWorkspace.openEvent | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-workspace.browser.test.ts（17件）: 切替直後のLoading・targetEventId・null=現在イベント・例外を出さない。統合: 実取得・実Realtime（9件）。 |
| 96.3::run_test | 96.3 | AdminWorkspace.openEvent | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-workspace.integration.test.ts（9件）は試験用Supabaseの実取得・実Realtimeが必要で、社内プロキシのため実行見送り。実行できた範囲: admin-workspace.browser.test.ts 17件＋admin-workspace-fetch.test.ts 5件＋admin-workspace-model.test.ts 5件はパス（実Chrome・実の通信失敗）。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 96.3::spec_review | 96.3 | AdminWorkspace.openEvent | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 ポーリングを「Connectedでない間」とした点・時計引数・ファイル分割（model/fetch）は設計同期済み。 |
| 96.3::quality_review | 96.3 | AdminWorkspace.openEvent | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 約200行以内（型・取得変換を分離）。取得失敗はERRORログ1回＋Error状態（二重計上なし）。 |
| 96.4::implement | 96.4 | AdminWorkspace.reload | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-workspace.ts reload: 直列に再取得。取得中の要求は完了後の1回に畳む。 |
| 96.4::write_test | 96.4 | AdminWorkspace.reload | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-workspace.browser.test.ts（17件）: 6並行でも最大2回の取得・失敗後の再呼び出し。統合: 実取得・実Realtime（9件）。 |
| 96.4::run_test | 96.4 | AdminWorkspace.reload | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-workspace.integration.test.ts（9件）は試験用Supabaseの実取得・実Realtimeが必要で、社内プロキシのため実行見送り。実行できた範囲: admin-workspace.browser.test.ts 17件＋admin-workspace-fetch.test.ts 5件＋admin-workspace-model.test.ts 5件はパス（実Chrome・実の通信失敗）。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 96.4::spec_review | 96.4 | AdminWorkspace.reload | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 ポーリングを「Connectedでない間」とした点・時計引数・ファイル分割（model/fetch）は設計同期済み。 |
| 96.4::quality_review | 96.4 | AdminWorkspace.reload | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 約200行以内（型・取得変換を分離）。取得失敗はERRORログ1回＋Error状態（二重計上なし）。 |
| 96.5::implement | 96.5 | AdminWorkspace.subscribe | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-workspace.ts subscribe: 登録時に現在値を1回通知。解除関数を返す。購読者の例外は捕捉してERRORログ。 |
| 96.5::write_test | 96.5 | AdminWorkspace.subscribe | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-workspace.browser.test.ts（17件）: 登録時通知・解除後は通知なし・購読者の例外で他へ影響しない。統合: 実取得・実Realtime（9件）。 |
| 96.5::run_test | 96.5 | AdminWorkspace.subscribe | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-workspace.integration.test.ts（9件）は試験用Supabaseの実取得・実Realtimeが必要で、社内プロキシのため実行見送り。実行できた範囲: admin-workspace.browser.test.ts 17件＋admin-workspace-fetch.test.ts 5件＋admin-workspace-model.test.ts 5件はパス（実Chrome・実の通信失敗）。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 96.5::spec_review | 96.5 | AdminWorkspace.subscribe | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 ポーリングを「Connectedでない間」とした点・時計引数・ファイル分割（model/fetch）は設計同期済み。 |
| 96.5::quality_review | 96.5 | AdminWorkspace.subscribe | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 約200行以内（型・取得変換を分離）。取得失敗はERRORログ1回＋Error状態（二重計上なし）。 |
| 96.6::implement | 96.6 | AdminWorkspace.model | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/admin-workspace.ts model: 現在の状態を返す（初期はIdle）。 |
| 96.6::write_test | 96.6 | AdminWorkspace.model | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | admin-workspace.browser.test.ts（17件）: 開始前のIdle・更新ごとの新オブジェクト。統合: 実取得・実Realtime（9件）。 |
| 96.6::run_test | 96.6 | AdminWorkspace.model | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/admin-workspace.integration.test.ts（9件）は試験用Supabaseの実取得・実Realtimeが必要で、社内プロキシのため実行見送り。実行できた範囲: admin-workspace.browser.test.ts 17件＋admin-workspace-fetch.test.ts 5件＋admin-workspace-model.test.ts 5件はパス（実Chrome・実の通信失敗）。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 96.6::spec_review | 96.6 | AdminWorkspace.model | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 ポーリングを「Connectedでない間」とした点・時計引数・ファイル分割（model/fetch）は設計同期済み。 |
| 96.6::quality_review | 96.6 | AdminWorkspace.model | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 約200行以内（型・取得変換を分離）。取得失敗はERRORログ1回＋Error状態（二重計上なし）。 |
| 96::parent_check | 96 | AdminWorkspace | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。start・stop・openEvent・reload・subscribe・model、WorkspaceModel の8項目、再取得の契機（ChangeSignal・Connected でない間のポーリング30秒・reload）、直列取得と要求の畳み込み、世代による古い結果の破棄、例外を出さず error で表すことを照合（unit 10件・browser 17件・統合9件は保留）。「自分の操作の直後の reload」はフェーズ6の各サービスが呼ぶ（本クラスは reload を提供）。 |
| 98.1::implement | 98.1 | UndoRegistry.register | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/undo/undo-registry.ts register: 操作と期限（now+ttlMs）を保持。既存は置換。 |
| 98.1::write_test | 98.1 | UndoRegistry.register | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/undo/undo-registry.test.ts（16件）: 期限の保持・置換・ttl0。 |
| 98.1::run_test | 98.1 | UndoRegistry.register | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/application/admin: undo-registry 16件パス。 |
| 98.1::spec_review | 98.1 | UndoRegistry.register | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 1件のみ保持・置換を確認。 |
| 98.1::quality_review | 98.1 | UndoRegistry.register | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 テスト用のCountingOperationはUndoableOperationの実装（回数を数える値としてのCommand）。外部サービスの代用品ではなく、実RPCを使う取り消しは restore-operations.browser／各integrationで試験。 |
| 98.2::implement | 98.2 | UndoRegistry.pending | 実装 | ✅ done | micro-impl-agent代行(implement) | UndoRegistry.pending: 期限内ならラベルと残りミリ秒、期限切れは破棄してnull。 |
| 98.2::write_test | 98.2 | UndoRegistry.pending | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/undo/undo-registry.test.ts（16件）: 登録直後・途中・期限1ms前・ちょうど期限（境界）・未登録。 |
| 98.2::run_test | 98.2 | UndoRegistry.pending | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | undo-registry 16件パス（同一ラン）。 |
| 98.2::spec_review | 98.2 | UndoRegistry.pending | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 98.2::quality_review | 98.2 | UndoRegistry.pending | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 98.3::implement | 98.3 | UndoRegistry.undoLast | 実装 | ✅ done | micro-impl-agent代行(implement) | UndoRegistry.undoLast: 未登録=Nothing、期限切れ=Expired（破棄）、期限内はundo()実行後に破棄=Undone。undo失敗は例外を伝え操作を保持（期限内なら再試行可）。取り消し中の二重呼び出しはNothing、取り消し中に登録された新操作は保持。 |
| 98.3::write_test | 98.3 | UndoRegistry.undoLast | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/undo/undo-registry.test.ts（16件）: 期限内・期限切れ・失敗後の再試行・失敗後の期限切れ・二重呼び出し・取り消し中の新規登録。 |
| 98.3::run_test | 98.3 | UndoRegistry.undoLast | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | undo-registry 16件パス（同一ラン）。 |
| 98.3::spec_review | 98.3 | UndoRegistry.undoLast | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 二重呼び出し・新規登録の保持は設計同期済み。 |
| 98.3::quality_review | 98.3 | UndoRegistry.undoLast | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 try/finallyでundoingを必ず戻す。 |
| 98.4::implement | 98.4 | UndoRegistry.clear | 実装 | ✅ done | micro-impl-agent代行(implement) | UndoRegistry.clear: 保持している操作を破棄。 |
| 98.4::write_test | 98.4 | UndoRegistry.clear | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/undo/undo-registry.test.ts（16件）: 破棄後はpending null・undoLast Nothing・未登録でも無害。 |
| 98.4::run_test | 98.4 | UndoRegistry.clear | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | undo-registry 16件パス（同一ラン）。 |
| 98.4::spec_review | 98.4 | UndoRegistry.clear | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 98.4::quality_review | 98.4 | UndoRegistry.clear | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 98::parent_check | 98 | UndoRegistry | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。register・pending・undoLast・clear、1件のみ保持・置換、期限（now+ttlMs、ちょうど期限で失効）、undo失敗時は保持して例外を伝える、二重呼び出しは Nothing（設計同期#7）を照合（unit 16件）。 |
| 99.1::implement | 99.1 | RestoreRoundOperation.undo | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/undo/restore-round-operation.ts undo: executor.run→gateway.setCurrentRound(切替前ラウンド)。label=ラウンド切替・ttl=5000ms。 |
| 99.1::write_test | 99.1 | RestoreRoundOperation.undo | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | restore-operations.browser.test.ts（9件）: 仕様値・未ログイン→NotLoggedIn・通信失敗→Communication（ログイン維持・PIN非漏洩）・レジストリ組み合わせ（失敗後も期限内は再試行）。統合: restore-round-operation.integration.test.ts（5件）。 |
| 99.1::run_test | 99.1 | RestoreRoundOperation.undo | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/undo/restore-round-operation.integration.test.ts（5件）は試験用Supabaseの実RPC（取り消しの復元）が必要で、社内プロキシのため実行見送り。実行できた範囲: restore-operations.browser.test.ts 9件（実AdminSession・実の通信失敗・UndoRegistryとの組み合わせ）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 99.1::spec_review | 99.1 | RestoreRoundOperation.undo | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 99.1::quality_review | 99.1 | RestoreRoundOperation.undo | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 99::parent_check | 99 | RestoreRoundOperation | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。保持情報（eventId・切替前の CurrentRound）、label=ラウンド切替・ttl 5000ms、undo=executor.run(gateway.setCurrentRound) を照合（browser 9件（3操作共通の restore-operations.browser.test.ts）・統合5件は保留）。 |
| 100.1::implement | 100.1 | RestoreSlotNameOperation.undo | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/undo/restore-slot-name-operation.ts undo: executor.run→gateway.renameSlot(元の名前)（後勝ち）。label=枠のOPEN化・ttl=5000ms。 |
| 100.1::write_test | 100.1 | RestoreSlotNameOperation.undo | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | restore-operations.browser.test.ts（9件）: 仕様値・未ログイン・通信失敗。統合: restore-slot-name-operation.integration.test.ts（4件・後勝ち・NOT_FOUND→Conflict・5秒で期限切れ）。 |
| 100.1::run_test | 100.1 | RestoreSlotNameOperation.undo | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/undo/restore-slot-name-operation.integration.test.ts（4件）は試験用Supabaseの実RPC（取り消しの復元）が必要で、社内プロキシのため実行見送り。実行できた範囲: restore-operations.browser.test.ts 9件（実AdminSession・実の通信失敗・UndoRegistryとの組み合わせ）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 100.1::spec_review | 100.1 | RestoreSlotNameOperation.undo | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 100.1::quality_review | 100.1 | RestoreSlotNameOperation.undo | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 100::parent_check | 100 | RestoreSlotNameOperation | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。保持情報（eventId・SlotRef・元の PlayerName）、label=枠のOPEN化・ttl 5000ms、undo=executor.run(gateway.renameSlot) を照合（browser 9件（3操作共通の restore-operations.browser.test.ts）・統合4件は保留）。 |
| 101.1::implement | 101.1 | RestoreMatchTableOperation.undo | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/undo/restore-match-table-operation.ts undo: executor.run→gateway.replaceMatchTable(上書き前の試合表)（冪等）。label=試合表の取込・ttl=10000ms。 |
| 101.1::write_test | 101.1 | RestoreMatchTableOperation.undo | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | restore-operations.browser.test.ts（9件）: 仕様値・未ログイン・通信失敗・ログアウト後のundo失敗とclear。統合: restore-match-table-operation.integration.test.ts（4件・完全復元・現在ラウンドのリセット後・冪等・10秒で期限切れ）。 |
| 101.1::run_test | 101.1 | RestoreMatchTableOperation.undo | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/undo/restore-match-table-operation.integration.test.ts（4件）は試験用Supabaseの実RPC（取り消しの復元）が必要で、社内プロキシのため実行見送り。実行できた範囲: restore-operations.browser.test.ts 9件（実AdminSession・実の通信失敗・UndoRegistryとの組み合わせ）はパス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-013）。 |
| 101.1::spec_review | 101.1 | RestoreMatchTableOperation.undo | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。 |
| 101.1::quality_review | 101.1 | RestoreMatchTableOperation.undo | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。 |
| 101::parent_check | 101 | RestoreMatchTableOperation | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし（0件。2026-12-02）。保持情報（eventId・上書き前の MatchTable）、label=試合表の取込・ttl 10000ms、undo=executor.run(gateway.replaceMatchTable) を照合（browser 9件（3操作共通の restore-operations.browser.test.ts）・統合4件は保留）。 |
| 106.1::implement | 106.1 | ImportTextDecoder.decode | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/import-text-decoder.ts decode: UTF-8（fatal・BOM除去）→不正ならShift_JIS（TextDecoder shift_jis）。U+FFFDを含めばnull。例外は捕捉してnull。型 DecodedText/TextEncodingName を追加（設計同期済み）。 |
| 106.1::write_test | 106.1 | ImportTextDecoder.decode | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/import-text-decoder.test.ts（9件・Node）: 実ファイル（UTF-8 BOM付き・Shift_JIS）・BOMなし・ASCII・空・両方不正・Shift_JIS先頭バイトで切れた入力・U+FFFD入りUTF-8・Shift_JIS/UTF-8の同一内容。 |
| 106.1::run_test | 106.1 | ImportTextDecoder.decode | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit（decoder 9件＋resolver 10件）全パス。 |
| 106.1::spec_review | 106.1 | ImportTextDecoder.decode | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。decodeの手順・戻り値・例外なしを設計と照合。 |
| 106.1::quality_review | 106.1 | ImportTextDecoder.decode | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchは TextDecoder 生成・復号のみで、想定内の失敗理由をコメントで明記（握りつぶしではなく次の文字コードへ）。 |
| 107.1::implement | 107.1 | ImportHeaderResolver.resolve | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/import-header-resolver.ts resolve: NFKC・全空白・BOM除去で照合し4列の位置を返す。重複は最初の列、順序不問、欠落は欠けた見出し（ラウンド・コート・ペア1・ペア2の順）。型 ColumnIndex/HeaderResolution（設計同期済み）。 |
| 107.1::write_test | 107.1 | ImportHeaderResolver.resolve | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/import-header-resolver.test.ts（10件・Node）: 標準・順序違い・全角/空白・BOM・余分な列・重複・1列欠落・複数欠落・空・似た名前の非一致。 |
| 107.1::run_test | 107.1 | ImportHeaderResolver.resolve | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit（decoder 9件＋resolver 10件）全パス。 |
| 107.1::spec_review | 107.1 | ImportHeaderResolver.resolve | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。照合規則（NFKC・空白除去・重複は最初・順序不問）を設計と照合。 |
| 107.1::quality_review | 107.1 | ImportHeaderResolver.resolve | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。純粋関数・状態なし。 |
| 108.1::implement | 108.1 | SheetJsMatchTableFileParser.parse | 実装 | ✅ done | micro-impl-agent代行(implement) | src/infrastructure/admin/sheetjs-match-table-file-parser.ts parse: サイズ→形式（拡張子・zip署名）→CSVはdecoder→SheetJS read→先頭シート→行配列→ヘッダー解決→RawMatchRow（行番号=実際の行）。全セル空行は読み飛ばし。例外なし。loadSheetJsModule（UMD対応の読込。名前空間→default→globalThis.XLSX）と SheetJsModule 型を追加。SheetJS読込方式の決定: mini UMD維持（設計同期#1）。202行（コメント含む。既存admin-session.ts 212行と同程度）。 |
| 108.1::write_test | 108.1 | SheetJsMatchTableFileParser.parse | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/infrastructure/admin/sheetjs-match-table-file-parser.browser.test.ts（29件・実Chrome・実SheetJS）: 実ファイル3形式が同一行・大文字拡張子・内容不正CSV・Excel数値セル・空行/行番号・順序違い・引用符・先頭ゼロ・ヘッダーのみ/空・列欠落・サイズ境界・拡張子不正・偽xlsx・壊れたzip（ファイル名をログに出さない）・両方不正の文字コード・読込失敗・loadSheetJsModule 5件。Node補助 tests/support/load-sheetjs-for-node.test.ts（4件）。 |
| 108.1::run_test | 108.1 | SheetJsMatchTableFileParser.parse | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/infrastructure/admin/sheetjs-match-table-file-parser.browser.test.ts: 29件全パス。vite dev相当（Vitestブラウザ）でUTF-8/Shift_JIS CSV・xlsxを実際に解析。本番ビルド（vite build＋preview・実Chrome）でも globalThis.XLSX から取得でき、遅延チャンク257,155バイトを確認（設計同期#1）。 |
| 108.1::spec_review | 108.1 | SheetJsMatchTableFileParser.parse | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（blankrows:true・range:0・raw:true・空ファイルはok:true rows:[]・MISSING_COLUMNの形・loadSheetJsModule・SheetJsModule型）は実装側が正しいFAIL_DESIGNとして設計同期済み（infrastructure設計 フェーズ6 #1〜#8）。 |
| 108.1::quality_review | 108.1 | SheetJsMatchTableFileParser.parse | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchは SheetJS 呼び出しのみ（結果の変換は外）。ERRORログ1回・ファイル名なし。1ファイル202行（コメント込み・既存と同程度）のため分割せず。 |
| 109.1::implement | 109.1 | MatchTableImportService.analyze | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/match-table-import-service.ts analyze: parser.parse→validator.validate。解析失敗は errors のみのプレビュー（canCommit=false）。mode/existing は snapshot.matchTable から決定。 |
| 109.1::write_test | 109.1 | MatchTableImportService.analyze | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/match-table-import-service.browser.test.ts（17件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ match-table-import-service.integration.test.ts（9件: 実パーサー・実ファイルで保存・上書き・Undo復元・競合・未ログイン・名簿外警告）。 |
| 109.1::run_test | 109.1 | MatchTableImportService.analyze | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/match-table-import-service.integration.test.ts（9件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: match-table-import-service.browser.test.ts 17件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 109.1::spec_review | 109.1 | MatchTableImportService.analyze | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 109.1::quality_review | 109.1 | MatchTableImportService.analyze | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 109.2::implement | 109.2 | MatchTableImportService.commit | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/match-table-import-service.ts commit: canCommit・上書き確認の強制（Error）。上書き前の試合表を最新で取得（失敗は保存せず AdminOperationError）。初回取込でも他者が先に取込済み＆確認なしなら Conflict。成功後 RestoreMatchTableOperation（10秒）を登録。時計 now 引数を追加（設計同期）。 |
| 109.2::write_test | 109.2 | MatchTableImportService.commit | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/match-table-import-service.browser.test.ts（17件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ match-table-import-service.integration.test.ts（9件: 実パーサー・実ファイルで保存・上書き・Undo復元・競合・未ログイン・名簿外警告）。 |
| 109.2::run_test | 109.2 | MatchTableImportService.commit | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/match-table-import-service.integration.test.ts（9件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: match-table-import-service.browser.test.ts 17件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 109.2::spec_review | 109.2 | MatchTableImportService.commit | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 109.2::quality_review | 109.2 | MatchTableImportService.commit | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 110.1::implement | 110.1 | MatchTableEditService.renameSlot | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/match-table-edit-service.ts renameSlot: PlayerName.parse（Validation）→table.renameSlot で検証→gateway.renameSlot。警告は純粋関数 findRenameWarnings（NOT_IN_ROSTER・DUPLICATE_IN_ROUND）。 |
| 110.1::write_test | 110.1 | MatchTableEditService.renameSlot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/match-table-edit-service.browser.test.ts（23件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ match-table-edit-service.integration.test.ts（14件: 保存・警告・OPEN化とUndo・休憩者割当と競合）。 |
| 110.1::run_test | 110.1 | MatchTableEditService.renameSlot | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/match-table-edit-service.integration.test.ts（14件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: match-table-edit-service.browser.test.ts 23件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 110.1::spec_review | 110.1 | MatchTableEditService.renameSlot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 110.1::quality_review | 110.1 | MatchTableEditService.renameSlot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 110.2::implement | 110.2 | MatchTableEditService.openSlot | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/match-table-edit-service.ts openSlot: 名前あり枠のみ gateway.openSlot＋RestoreSlotNameOperation(5秒)。すでにOPENならRPC・Undoなし（冪等）。 |
| 110.2::write_test | 110.2 | MatchTableEditService.openSlot | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/match-table-edit-service.browser.test.ts（23件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ match-table-edit-service.integration.test.ts（14件: 保存・警告・OPEN化とUndo・休憩者割当と競合）。 |
| 110.2::run_test | 110.2 | MatchTableEditService.openSlot | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/match-table-edit-service.integration.test.ts（14件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: match-table-edit-service.browser.test.ts 23件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 110.2::spec_review | 110.2 | MatchTableEditService.openSlot | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 110.2::quality_review | 110.2 | MatchTableEditService.openSlot | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 110.3::implement | 110.3 | MatchTableEditService.assignRestPlayer | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/match-table-edit-service.ts assignRestPlayer: table.assignRestPlayer でOPEN・休憩者を事前検証（ドメイン例外→Conflict）→gateway.assignRestPlayer。 |
| 110.3::write_test | 110.3 | MatchTableEditService.assignRestPlayer | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/match-table-edit-service.browser.test.ts（23件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ match-table-edit-service.integration.test.ts（14件: 保存・警告・OPEN化とUndo・休憩者割当と競合）。 |
| 110.3::run_test | 110.3 | MatchTableEditService.assignRestPlayer | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/match-table-edit-service.integration.test.ts（14件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: match-table-edit-service.browser.test.ts 23件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 110.3::spec_review | 110.3 | MatchTableEditService.assignRestPlayer | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 110.3::quality_review | 110.3 | MatchTableEditService.assignRestPlayer | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 110.4::implement | 110.4 | MatchTableEditService.restPlayersOf | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/match-table-edit-service.ts restPlayersOf: snapshot.restPlayersOf（試合表なしは名簿全員。0名は空配列）。 |
| 110.4::write_test | 110.4 | MatchTableEditService.restPlayersOf | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/match-table-edit-service.browser.test.ts（23件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ match-table-edit-service.integration.test.ts（14件: 保存・警告・OPEN化とUndo・休憩者割当と競合）。 |
| 110.4::run_test | 110.4 | MatchTableEditService.restPlayersOf | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/match-table-edit-service.integration.test.ts（14件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: match-table-edit-service.browser.test.ts 23件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 110.4::spec_review | 110.4 | MatchTableEditService.restPlayersOf | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 110.4::quality_review | 110.4 | MatchTableEditService.restPlayersOf | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 111.1::implement | 111.1 | RoundSwitchService.next | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/round-switch-service.ts next: currentRound.next(roundCount)（端はConflict）→switchTo。現在と同じならRPC・Undoなし。成功後 RestoreRoundOperation(5秒)。 |
| 111.1::write_test | 111.1 | RoundSwitchService.next | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/round-switch-service.browser.test.ts（13件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ round-switch-service.integration.test.ts（10件: 前後・直接切替・Undo・サーバー側の範囲外拒否）。 |
| 111.1::run_test | 111.1 | RoundSwitchService.next | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/round-switch-service.integration.test.ts（10件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: round-switch-service.browser.test.ts 13件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 111.1::spec_review | 111.1 | RoundSwitchService.next | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 111.1::quality_review | 111.1 | RoundSwitchService.next | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 111.2::implement | 111.2 | RoundSwitchService.previous | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/round-switch-service.ts previous: currentRound.previous()（未開始はConflict）→switchTo。 |
| 111.2::write_test | 111.2 | RoundSwitchService.previous | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/round-switch-service.browser.test.ts（13件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ round-switch-service.integration.test.ts（10件: 前後・直接切替・Undo・サーバー側の範囲外拒否）。 |
| 111.2::run_test | 111.2 | RoundSwitchService.previous | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/round-switch-service.integration.test.ts（10件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: round-switch-service.browser.test.ts 13件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 111.2::spec_review | 111.2 | RoundSwitchService.previous | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 111.2::quality_review | 111.2 | RoundSwitchService.previous | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 111.3::implement | 111.3 | RoundSwitchService.jumpTo | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/round-switch-service.ts jumpTo: CurrentRound.of(target, roundCount)（不正値はValidation、範囲外はConflict）→switchTo。 |
| 111.3::write_test | 111.3 | RoundSwitchService.jumpTo | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/round-switch-service.browser.test.ts（13件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ round-switch-service.integration.test.ts（10件: 前後・直接切替・Undo・サーバー側の範囲外拒否）。 |
| 111.3::run_test | 111.3 | RoundSwitchService.jumpTo | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/round-switch-service.integration.test.ts（10件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: round-switch-service.browser.test.ts 13件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 111.3::spec_review | 111.3 | RoundSwitchService.jumpTo | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 111.3::quality_review | 111.3 | RoundSwitchService.jumpTo | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 112.1::implement | 112.1 | EventAdminService.createEvent | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/event-admin-service.ts createEvent: EventName.parse（Validation）→gateway.createEvent（eventIdはDLG-7が採番・冪等）。 |
| 112.1::write_test | 112.1 | EventAdminService.createEvent | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/event-admin-service.browser.test.ts（29件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ event-admin-service.integration.test.ts（15件: 作成（冪等）・現在イベント・設定・名簿・一覧・過去イベント閲覧）。 |
| 112.1::run_test | 112.1 | EventAdminService.createEvent | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/event-admin-service.integration.test.ts（15件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: event-admin-service.browser.test.ts 29件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 112.1::spec_review | 112.1 | EventAdminService.createEvent | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 112.1::quality_review | 112.1 | EventAdminService.createEvent | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 112.2::implement | 112.2 | EventAdminService.setCurrentEvent | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/event-admin-service.ts setCurrentEvent: gateway.setCurrentEvent。 |
| 112.2::write_test | 112.2 | EventAdminService.setCurrentEvent | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/event-admin-service.browser.test.ts（29件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ event-admin-service.integration.test.ts（15件: 作成（冪等）・現在イベント・設定・名簿・一覧・過去イベント閲覧）。 |
| 112.2::run_test | 112.2 | EventAdminService.setCurrentEvent | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/event-admin-service.integration.test.ts（15件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: event-admin-service.browser.test.ts 29件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 112.2::spec_review | 112.2 | EventAdminService.setCurrentEvent | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 112.2::quality_review | 112.2 | EventAdminService.setCurrentEvent | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 112.3::implement | 112.3 | EventAdminService.saveSettings | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/event-admin-service.ts saveSettings: 全欄の問題を issues にまとめて Validation。使用中コート超過は courtCount 欄の指摘（code COURT_IN_USE）。通過後 gateway.updateEventSettings。 |
| 112.3::write_test | 112.3 | EventAdminService.saveSettings | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/event-admin-service.browser.test.ts（29件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ event-admin-service.integration.test.ts（15件: 作成（冪等）・現在イベント・設定・名簿・一覧・過去イベント閲覧）。 |
| 112.3::run_test | 112.3 | EventAdminService.saveSettings | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/event-admin-service.integration.test.ts（15件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: event-admin-service.browser.test.ts 29件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 112.3::spec_review | 112.3 | EventAdminService.saveSettings | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 112.3::quality_review | 112.3 | EventAdminService.saveSettings | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 112.4::implement | 112.4 | EventAdminService.saveRoster | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/event-admin-service.ts saveRoster: Roster.parse（行番号付きissues）→gateway.replaceRoster。保存後に table.namesNotIn で名簿にない試合表の名前を返す。 |
| 112.4::write_test | 112.4 | EventAdminService.saveRoster | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/event-admin-service.browser.test.ts（29件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ event-admin-service.integration.test.ts（15件: 作成（冪等）・現在イベント・設定・名簿・一覧・過去イベント閲覧）。 |
| 112.4::run_test | 112.4 | EventAdminService.saveRoster | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/event-admin-service.integration.test.ts（15件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: event-admin-service.browser.test.ts 29件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 112.4::spec_review | 112.4 | EventAdminService.saveRoster | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 112.4::quality_review | 112.4 | EventAdminService.saveRoster | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 112.5::implement | 112.5 | EventAdminService.previewSchedule | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/event-admin-service.ts previewSchedule: 時刻・長さのみ検証（純粋）。最低3・最大30ラウンドの HH:MM を返す。 |
| 112.5::write_test | 112.5 | EventAdminService.previewSchedule | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/event-admin-service.browser.test.ts（29件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ event-admin-service.integration.test.ts（15件: 作成（冪等）・現在イベント・設定・名簿・一覧・過去イベント閲覧）。 |
| 112.5::run_test | 112.5 | EventAdminService.previewSchedule | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/event-admin-service.integration.test.ts（15件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: event-admin-service.browser.test.ts 29件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 112.5::spec_review | 112.5 | EventAdminService.previewSchedule | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 112.5::quality_review | 112.5 | EventAdminService.previewSchedule | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 112.6::implement | 112.6 | EventAdminService.listEvents | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/event-admin-service.ts listEvents: eventRepository.listSummaries。DataAccessError→AdminOperationError。 |
| 112.6::write_test | 112.6 | EventAdminService.listEvents | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/event-admin-service.browser.test.ts（29件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ event-admin-service.integration.test.ts（15件: 作成（冪等）・現在イベント・設定・名簿・一覧・過去イベント閲覧）。 |
| 112.6::run_test | 112.6 | EventAdminService.listEvents | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/event-admin-service.integration.test.ts（15件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: event-admin-service.browser.test.ts 29件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 112.6::spec_review | 112.6 | EventAdminService.listEvents | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 112.6::quality_review | 112.6 | EventAdminService.listEvents | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 112.7::implement | 112.7 | EventAdminService.loadForReview | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/event-admin-service.ts loadForReview: eventRepository.loadById。DataAccessError→AdminOperationError。見つからなければ null。 |
| 112.7::write_test | 112.7 | EventAdminService.loadForReview | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/application/admin/event-admin-service.browser.test.ts（29件・実Chrome。接続できないホストを向いた実のゲートウェイ／リポジトリ・実パーサー・実検証）＋ event-admin-service.integration.test.ts（15件: 作成（冪等）・現在イベント・設定・名簿・一覧・過去イベント閲覧）。 |
| 112.7::run_test | 112.7 | EventAdminService.loadForReview | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | tests/application/admin/event-admin-service.integration.test.ts（15件）は試験用Supabaseの実RPCが必要で、社内プロキシのため実行見送り。実行できた範囲: event-admin-service.browser.test.ts 29件（サーバー応答を要しない検証・変換・冪等・通信失敗の分類）は全パス。 再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-016）。 |
| 112.7::spec_review | 112.7 | EventAdminService.loadForReview | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(object-design-admin-page-*.md)と全項目照合、importルールPASS。設計との差分（時計の注入・Conflict化・型名・エラー変換関数・欄の識別子）は実装側が正しいFAIL_DESIGNとして設計同期済み（application設計 フェーズ6 #1〜#9）。 |
| 112.7::quality_review | 112.7 | EventAdminService.loadForReview | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。型・TSDoc・命名・import方向（ESLint許可リスト）OK、ダミー実装なし、定数化済み、デッドコードなし。try/catchはドメイン検証・読み取りのみで cause を保持（fromDomainError/fromDataAccessError）。PIN・内部コードは例外・ログに出さない。 |
| 114::implement | 114 | h（安全な要素生成・運営側） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/dom.ts: viewer/dom.ts と同一仕様の h（textContent と許可属性のみ。on* 属性と javascript: の href を拒否）。ページ間でコードを共有しない設計（program-structure.md）のため意図的に複製し、冒頭コメントで明記。 |
| 114::write_test | 114 | h（安全な要素生成・運営側） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/dom.browser.test.ts（23件・実ブラウザ）: script・img onerror の文字列が実行されない、要素組み立て、on* 属性（大小文字・one-off）と javascript: href（空白・改行・タブによる迂回）の拒否、安全な href の許可。 |
| 114::run_test | 114 | h（安全な要素生成・運営側） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/dom.browser.test.ts: 23件パス。 |
| 114::spec_review | 114 | h（安全な要素生成・運営側） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec-admin-page.md 11（viewer と同一仕様）と全項目一致。import は不要（DOM のみ）。XSS 試験を網羅。 |
| 114::quality_review | 114 | h（安全な要素生成・運営側） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。TSDoc・命名・定数化OK。不正属性は例外で開発時に気付ける設計。モック無し。 |
| 115::implement | 115 | parseAdminHash | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/routing.ts: AdminRoute 型・ADMIN_TAB_ROUTES・parseAdminHash。未認証は常に login、認証済みで不明・空・#/login は progress。Object.hasOwn で #/constructor 等の継承キーを弾く。 |
| 115::write_test | 115 | parseAdminHash | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/routing.test.ts（25件・Node）: 6ルート×認証済み、不明ハッシュ9種（#/login・大文字・#/constructor・#/__proto__ 含む）、未認証9種、タブ順。 |
| 115::run_test | 115 | parseAdminHash | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/routing.test.ts: 25件パス。 |
| 115::spec_review | 115 | parseAdminHash | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 2（7ルート×認証有無・F7・F17）と一致。副作用・依存なし。 |
| 115::quality_review | 115 | parseAdminHash | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。純粋関数。継承プロパティ名での誤判定を防いでいる。 |
| 116.1::implement | 116.1 | messageOfOperationError | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/messages.ts messageOfOperationError: 8種別すべてを日本語メッセージと action（relogin/retry/reload/none）にする。Locked は retryAfterSeconds（なければ60）、Communication は serviceSuspected で一時停止の可能性を併記、ServiceUnavailable は PIN_NOT_SET で文言切替。内部コード・原因は文言に含めない。 |
| 116.1::write_test | 116.1 | messageOfOperationError | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/messages.test.ts（49件のうち本メソッド分）: 全8種別の文言と action の完全一致、秒数、serviceSuspected、PIN_NOT_SET、cause・コードが漏れないこと。 |
| 116.1::run_test | 116.1 | messageOfOperationError | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/messages.test.ts: 49件パス。 |
| 116.1::spec_review | 116.1 | messageOfOperationError | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 4 の全種別・文言と一致（NotLoggedIn の文言は仕様に無いため「ログインしていません。PINを入力してください」とした。AI判断）。 |
| 116.1::quality_review | 116.1 | messageOfOperationError | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。switch が網羅的（型で漏れを検出）。system-requirements.md 6.4（内部コード非表示）を試験で担保。 |
| 116.2::implement | 116.2 | messageOfIssue | 実装 | ✅ done | micro-impl-agent代行(implement) | messages.ts messageOfIssue: OUT_OF_RANGE（範囲・単位「分」・使用中コート）・TOO_LONG・REQUIRED・INVALID_CHAR・RESERVED_WORD・DUPLICATE・INVALID_FORMAT を欄ごとの文言にする。params.line があれば「N行目: 」を付ける。 |
| 116.2::write_test | 116.2 | messageOfIssue | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 同上（messages.test.ts）: 全 code、設計例「1〜60分で入力してください」、courtCount 下限2以上の使用中コート文言、行番号、パラメーター無しの範囲。 |
| 116.2::run_test | 116.2 | messageOfIssue | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/messages.test.ts: 49件パス。 |
| 116.2::spec_review | 116.2 | messageOfIssue | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 5 と一致。COURT_IN_USE は ValidationIssueCode に無いため、設計同期（フェーズ6 #7）の params.min を使う形に具体化し function-spec に追記。 |
| 116.2::quality_review | 116.2 | messageOfIssue | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。fieldLabel は INVALID_FORMAT の文言で使用。未使用引数なし。 |
| 116.3::implement | 116.3 | messageOfImportIssue | 実装 | ✅ done | micro-impl-agent代行(implement) | messages.ts messageOfImportIssue: ImportIssueCode 16種すべてを文言にし、rowNumber があれば「N行目: 」を付ける。params（column・round・courtCount・name）を埋め込む。 |
| 116.3::write_test | 116.3 | messageOfImportIssue | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 同上（messages.test.ts）: 設計例（3行目: コート番号が不正です 等）、全16 code が空でなくコード名を含まないこと、行番号の有無、名前重複。 |
| 116.3::run_test | 116.3 | messageOfImportIssue | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/messages.test.ts: 49件パス。 |
| 116.3::spec_review | 116.3 | messageOfImportIssue | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 6 の全 code・文言と一致。仕様に無い code（FILE_TOO_LARGE 等）も利用者向けの文言を用意。 |
| 116.3::quality_review | 116.3 | messageOfImportIssue | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。switch が網羅的。 |
| 117::implement | 117 | describeLogin | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/login-state.ts describeLogin: Locked（残り秒・切り上げ）・PinRejected 通知・通信エラー・残り回数の文言と canSubmit（Verifying/Locked でなく isValidPinFormat）を決める。ロック秒は AdminSession.remainingLockSeconds と同じ切り上げ計算。 |
| 117::write_test | 117 | describeLogin | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/login-state.test.ts（12件・Node）: 初期・8文字境界・検証中・残り回数・通知・通信エラー・通知優先・ロック（60秒・端数切り上げ・期限超過・期限なし）。 |
| 117::run_test | 117 | describeLogin | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/login-state.test.ts: 12件パス。 |
| 117::spec_review | 117 | describeLogin | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 3・gui-design.md 2.7 の全文言一致。pin-format（isValidPinFormat）を共有（設計同期#3）。 |
| 117::quality_review | 117 | describeLogin | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。純粋関数。文言は設計の完全一致で試験。 |
| 118.1::implement | 118.1 | isSettingsDirty | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/settings-form.ts isSettingsDirty（＋型 SettingsFormValues・settingsValuesOf）: 6欄を normalizeText（前後空白・NFKC）で、名簿を空行除去・正規化した行で保存済みと比較。 |
| 118.1::write_test | 118.1 | isSettingsDirty | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/settings-form.test.ts（18件のうち本メソッド分）: 同値・各欄変更・空白のみ・全角数字・名簿追加・空行・順序変更。 |
| 118.1::run_test | 118.1 | isSettingsDirty | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/settings-form.test.ts: 18件パス。 |
| 118.1::spec_review | 118.1 | isSettingsDirty | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 7（空白だけの違いは dirty にしない）と一致。 |
| 118.1::quality_review | 118.1 | isSettingsDirty | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 118.2::implement | 118.2 | splitRosterText | 実装 | ✅ done | micro-impl-agent代行(implement) | settings-form.ts splitRosterText: LF・CRLF・CR で分割し、空白だけの行を除く（検証・正規化は Roster.parse）。 |
| 118.2::write_test | 118.2 | splitRosterText | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 同上（settings-form.test.ts）: LF・CRLF・CR・空行・空文字・行内空白の保持。 |
| 118.2::run_test | 118.2 | splitRosterText | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/settings-form.test.ts: 18件パス。 |
| 118.2::spec_review | 118.2 | splitRosterText | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 8 と一致（空行は除く）。注: 空行を除くため Roster の「N行目」は空行を除いた番号になる（設計どおり。function-spec に明記）。 |
| 118.2::quality_review | 118.2 | splitRosterText | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 119::implement | 119 | buildTemplateCsv | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/template-csv.ts buildTemplateCsv: BOM付きUTF-8・CRLF・ヘッダー（ラウンド,コート,ペア1,ペア2）と記入例2行（2行目の相手は OPEN）。 |
| 119::write_test | 119 | buildTemplateCsv | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/template-csv.test.ts（5件・Node）: BOM・行構成・CRLF・冪等、実の SheetJsMatchTableFileParser と MatchTableImportValidator に通して解析でき（2行・UTF-8）エラー0・取込可能・サマリ（2行・1ラウンド・2面）になること。 |
| 119::run_test | 119 | buildTemplateCsv | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/template-csv.test.ts: 5件パス。 |
| 119::spec_review | 119 | buildTemplateCsv | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 9（UTF-8 BOM・CRLF・雛形が取込仕様と一致する）と一致。実パーサー・実検証で確認。 |
| 119::quality_review | 119 | buildTemplateCsv | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。モック無し（実SheetJS）。 |
| 120::implement | 120 | buildPublicViewerUrl | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/share-url.ts buildPublicViewerUrl: URL の admin/・admin/index.html・admin（末尾）とクエリ・ハッシュを除いたルートを末尾 / で返す。不正URLは TypeError。 |
| 120::write_test | 120 | buildPublicViewerUrl | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/share-url.test.ts（10件・Node）: 本番(GitHub Pages)・開発(localhost)・index.html・末尾スラッシュなし・superadmin 等の部分一致を誤判定しない・不正URL。 |
| 120::run_test | 120 | buildPublicViewerUrl | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project unit tests/presentation/admin/share-url.test.ts: 10件パス。 |
| 120::spec_review | 120 | buildPublicViewerUrl | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 10（本番・開発・末尾スラッシュなし）と一致。 |
| 120::quality_review | 120 | buildPublicViewerUrl | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 121::implement | 121 | renderQrCode（qrcode 動的import） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-qr-code.ts renderQrCode: await import(qrcode) の動的 import で toCanvas（誤り訂正M・余白4・幅280・黒/白）。失敗は例外のまま呼び出し側へ。qrcode はこの1ファイルだけが参照。 |
| 121::write_test | 121 | renderQrCode（qrcode 動的import） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-qr-code.browser.test.ts（8件・実ブラウザ）: 黒モジュール＋白地のみ（中間色なし）、幅280以上、四辺の余白に黒なし、URL違いで画像が変わる、同一URLで同一画像、同一canvasへ再描画、空URL・長すぎる文字列は失敗。 |
| 121::run_test | 121 | renderQrCode（qrcode 動的import） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-qr-code.browser.test.ts: 8件（実Chrome）パス。 |
| 121::spec_review | 121 | renderQrCode（qrcode 動的import） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 22・gui-design.md A-SHARE（白地・黒・余白）と一致。import ルール: qrcode は動的 import のみ（render-qr-code.ts 限定）。ビルドでも別チャンク（browser-*.js 23KB）になり閲覧ページに含まれないことを確認。 |
| 121::quality_review | 121 | renderQrCode（qrcode 動的import） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 122.1::implement | 122.1 | renderAdminApp | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-admin-app.ts renderAdminApp(root, ctx): ヘッダー（イベント名▼・ログアウト）・ステータス行・本文（7画面）・取得状態（読込中・通信失敗・イベントなし・更新失敗バナー）・通知・トースト・下部タブバー・ダイアログ（showModal）・QR描画（失敗時は案内表示）。描画例外は捕捉してERRORログ＋全画面エラー。再描画でフォーカス（focus-memory.ts）とスクロールを維持。ui-state.ts・focus-memory.ts を分離。 |
| 122.1::write_test | 122.1 | renderAdminApp | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-admin-app.browser.test.ts（80件）・focus-memory.browser.test.ts（17件）・ui-state.test.ts（2件）: 認証別の表示、タブ選択、全ルートの振り分け、取得状態、通知・トースト・ダイアログ、QR描画と失敗、フォーカス・選択範囲・スクロール維持、描画失敗の代替表示、360/320px。 |
| 122.1::run_test | 122.1 | renderAdminApp | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-admin-app.browser.test.ts・focus-memory.browser.test.ts: 97件（実Chrome）パス。 |
| 122.1::spec_review | 122.1 | renderAdminApp | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 12 と一致（引数は (root, ctx) に具体化し設計同期に追記）。レビュー指摘1件→修正: focusKeyOf が CSS.escape で先頭数字を \32 に変え属性値が不一致になる不具合を、引用符内エスケープに修正し試験追加。 |
| 122.1::quality_review | 122.1 | renderAdminApp | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。レビュー指摘: 200行超（347行）→ ui-state.ts・focus-memory.ts に分離して244行へ。try/catch は描画呼び出しのみでログ出力あり。 |
| 122.2::implement | 122.2 | renderUndoToast | 実装 | ✅ done | micro-impl-agent代行(implement) | render-admin-app.ts renderUndoToast: 取り消し可能な操作のラベルと残り秒（切り上げ）・「元に戻す」ボタン（data-action=undo）の role=status トースト。なければ null。 |
| 122.2::write_test | 122.2 | renderUndoToast | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 同上（render-admin-app.browser.test.ts）: null、残り1ms→あと1秒、10秒、タブバーの上に出る位置、role=status。 |
| 122.2::run_test | 122.2 | renderUndoToast | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-admin-app.browser.test.ts: 80件（実Chrome）パス。 |
| 122.2::spec_review | 122.2 | renderUndoToast | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 21 と一致（ラベルは文字、5秒/10秒は UndoRegistry の期限）。 |
| 122.2::quality_review | 122.2 | renderUndoToast | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 123::implement | 123 | renderLogin（A-LOGIN） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-login.ts renderLogin(props): 見出し・PIN入力（password・autocomplete=off・表示切替）・ログインボタン（確認中…）・メッセージ（error=alert／info=status）・閲覧ページへのリンク。PIN は value のみで属性・文字列に出さない。 |
| 123::write_test | 123 | renderLogin（A-LOGIN） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-login.browser.test.ts（18件）: 構成要素・ラベル・表示切替・PINが innerHTML に出ない・送信ボタンの状態・各メッセージ・HTML 非解釈・360/320px・タップ48px/入力56px。 |
| 123::run_test | 123 | renderLogin（A-LOGIN） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-login.browser.test.ts: 18件（実Chrome）パス。 |
| 123::spec_review | 123 | renderLogin（A-LOGIN） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 13・gui-design.md 2.7 の全UI要素・状態（初期・検証中・失敗・ロック・通信エラー）と一致。ハンドラ引数は data-form/data-action 委譲に具体化（設計同期#1）。 |
| 123::quality_review | 123 | renderLogin（A-LOGIN） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。UR-022（PINを表示・埋め込まない）を試験で担保。 |
| 124::implement | 124 | renderProgress（A-PROGRESS） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-progress.ts renderProgress(props): 現在ラウンド（72px）・開始時刻・前へ/次へ（端で無効・保存中は全無効＋「保存中…」）・ラウンドチップ（未開始＋各ラウンド・現在は●）・現在ラウンドの組み合わせ。試合表なしは取込へ案内。renderOverviewBody/pairElement を A-EVENTS と共有。 |
| 124::write_test | 124 | renderProgress（A-PROGRESS） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-progress.browser.test.ts（18件）: 表示・各ボタンの有効/無効・チップ・タップ48px・72px高・組み合わせ・OPEN・名前の文字列扱い・試合表なし・360/320px。 |
| 124::run_test | 124 | renderProgress（A-PROGRESS） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-progress.browser.test.ts: 18件（実Chrome）パス。 |
| 124::spec_review | 124 | renderProgress（A-PROGRESS） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 14・gui-design.md 2.8 の UI要素1〜5（トーストは renderAdminApp 側）と一致。 |
| 124::quality_review | 124 | renderProgress（A-PROGRESS） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 125::implement | 125 | renderEdit（A-EDIT） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-edit.ts renderEdit(props): ラウンドチップ（横スクロール・現在は●）・コートカード（4枠のボタン。OPEN枠は警告色「OPEN ＋割当」）・休憩者行・保存状態（role=status）。保存中の枠は半透明＋aria-busy、保存中は全枠無効。試合表なしは取込へ案内。 |
| 125::write_test | 125 | renderEdit（A-EDIT） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-edit.browser.test.ts（14件）: チップ・コートカード・枠の位置属性・OPEN枠・アクセシブル名・休憩者行・保存中・保存状態・試合表なし・360/320px。 |
| 125::run_test | 125 | renderEdit（A-EDIT） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-edit.browser.test.ts: 14件（実Chrome）パス。 |
| 125::spec_review | 125 | renderEdit（A-EDIT） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 15・gui-design.md 2.9 の UI要素1〜6と一致。 |
| 125::quality_review | 125 | renderEdit（A-EDIT） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 126::implement | 126 | renderImport（A-IMPORT） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-import.ts renderImport(props): 取込先・ファイル選択（.csv,.xlsx）・雛形ボタン・状態表示（解析中/保存中/完了＋進行へ/元に戻した）・上書き事前注意バナー（既存更新時刻つき）・サマリ・エラー/警告（行番号つき）・プレビュー表（横スクロール）・確定ボタン（既存あり=「上書きして取り込む」危険色。無効時は理由の補助文）。 |
| 126::write_test | 126 | renderImport（A-IMPORT） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-import.browser.test.ts（21件）: 初期・OKプレビュー・上書き（バナー・ラベル・危険色）・エラー・警告・名簿未登録案内・進行状態・HTML非解釈・360/320px・56px。 |
| 126::run_test | 126 | renderImport（A-IMPORT） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-import.browser.test.ts: 21件（実Chrome）パス。 |
| 126::spec_review | 126 | renderImport（A-IMPORT） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 16・gui-design.md 2.10 の UI要素1〜10（取込Undoトーストは renderAdminApp 側）と一致。 |
| 126::quality_review | 126 | renderImport（A-IMPORT） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 127::implement | 127 | renderSettings（A-SETTINGS） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-settings.ts renderSettings(props): 6欄（イベント名・チーム名×2・開始時刻 time・長さ number 1〜60・コート数 number 1〜6）・時刻プレビュー・名簿×2（注記つき）・欄ごとのエラー（aria-invalid・alert）・他の運営者の変更バナー・名簿警告・保存ボタン（エラー中/保存中は無効）。欄に maxlength を付けない（ドメインの文言に到達できるように）。 |
| 127::write_test | 127 | renderSettings（A-SETTINGS） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-settings.browser.test.ts（22件）: 初期値・型と範囲・ラベル・名簿・プレビュー・欄エラー・名簿エラー行番号・保存ボタンの状態・バナー・HTML非解釈・360/320px・48px。 |
| 127::run_test | 127 | renderSettings（A-SETTINGS） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-settings.browser.test.ts: 22件（実Chrome）パス。 |
| 127::spec_review | 127 | renderSettings（A-SETTINGS） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 17・gui-design.md 2.11 の UI要素1〜8と一致（1ラウンドの試合数の欄は無い=UR-020）。 |
| 127::quality_review | 127 | renderSettings（A-SETTINGS） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 128::implement | 128 | renderShare（A-SHARE） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-share.ts renderShare(props): QR canvas（280×280・白枠・aria-label）・URL（readonly）＋コピー・QR画像保存・前日確認ガイド・QR失敗時の案内（初期は非表示）。QR描画自体は renderAdminApp が renderQrCode を呼ぶ。 |
| 128::write_test | 128 | renderShare（A-SHARE） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-share.browser.test.ts（9件）: 構成・canvas の寸法と白枠・失敗案内の初期非表示と文言・ガイド・status・URLのマークアップ非解釈・48px・360/320px。 |
| 128::run_test | 128 | renderShare（A-SHARE） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-share.browser.test.ts: 9件（実Chrome）パス。 |
| 128::spec_review | 128 | renderShare（A-SHARE） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 18・gui-design.md 2.12 の UI要素1〜4と一致。 |
| 128::quality_review | 128 | renderShare（A-SHARE） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 129::implement | 129 | renderEvents（A-EVENTS） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-events.ts renderEvents(props): 戻る・新規作成・イベント一覧（表示中/編集中バッジ・最終更新・ラウンド数・「現在イベントにする」「閲覧」）・0件案内・過去イベントの読み取り専用表示（RoundOverviewBuilder・A-PROGRESS と同じ組み合わせ表示）。 |
| 129::write_test | 129 | renderEvents（A-EVENTS） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-events.browser.test.ts（15件）: 一覧・バッジ・無効化・属性・0件・閲覧表示（編集ボタンなし）・試合表なし・保存中・マークアップ非解釈・48px・360/320px。 |
| 129::run_test | 129 | renderEvents（A-EVENTS） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-events.browser.test.ts: 15件（実Chrome）パス。 |
| 129::spec_review | 129 | renderEvents（A-EVENTS） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 19・gui-design.md 2.13 の UI要素1〜5と一致。「編集中」バッジは設計同期で追記。 |
| 129::quality_review | 129 | renderEvents（A-EVENTS） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 130::implement | 130 | renderDialog（DLG-1〜DLG-8） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/render-dialog.ts renderDialog(props): DLG-1〜DLG-8 を種別ごとの <dialog> で描く。危険操作（DLG-1・DLG-8）はキャンセル側が既定フォーカス。DLG-5/7 は入力欄＋エラー欄・警告欄を常設（再描画せず文言差し替え）。DLG-5 は名簿候補ボタン、DLG-6 は休憩者の選択（0名は案内）。 |
| 130::write_test | 130 | renderDialog（DLG-1〜DLG-8） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/render-dialog.browser.test.ts（28件）: 全8種別の文言・ボタン・既定フォーカス・危険色・無効状態・入力欄ラベル・候補・警告/エラー欄・HTML非解釈・360px。 |
| 130::run_test | 130 | renderDialog（DLG-1〜DLG-8） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npx vitest run --project browser tests/presentation/admin/render-dialog.browser.test.ts: 28件（実Chrome）パス。 |
| 130::spec_review | 130 | renderDialog（DLG-1〜DLG-8） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 20・gui-design.md 2.14 の DLG-1〜8 の内容・ボタン・既定フォーカスと一致。 |
| 130::quality_review | 130 | renderDialog（DLG-1〜DLG-8） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。 |
| 131::implement | 131 | bindAdminHandlers | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/handlers.ts bindAdminHandlers（登録・1秒タイマー・ハッシュ移動の未保存確認・通知）と、handler-support.ts（attempt・withBusy 等）・handler-actions.ts・handler-forms.ts・handler-dispatch.ts に分割して、イベント制御表3.3の全操作を実装。失敗は messageOfOperationError で表示し action（relogin/reload/retry）に従う。 |
| 131::write_test | 131 | bindAdminHandlers | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | tests/presentation/admin/handlers.browser.test.ts（22件）・handler-support（40）・handler-actions（81）・handler-forms（53）・handler-dispatch（20）の各 .browser.test.ts＝計216件（接続できないホスト向けの実サービス）。実Supabase の統合試験 handlers.integration.browser.test.ts（16件）を作成。 |
| 131::run_test | 131 | bindAdminHandlers | テスト実行 | ⏸ 保留 | micro-impl-agent代行(run_test) | 実行できた範囲: 上記216件（実Chrome）全パス。tests/presentation/admin/handlers.integration.browser.test.ts（16件）は試験用Supabaseが必要で、社内プロキシのため実行見送り。再開条件: 社内プロキシを通らない環境で試験用PINを登録し `npm run test:integration` を実行して全件パスを確認する（pending-issues.md PENDING-001・MT-018）。 |
| 131::spec_review | 131 | bindAdminHandlers | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 23 とイベント制御表3.3の全操作・エラー処理（relogin/reload/retry）と照合。レビュー指摘3件→修正: (1) slotRefOf/askJumpRound が Number("")=0 で空属性を有効値にする→wholeNumberOf で拒否、(2) 画面と食い違う枠の指定で SlotNotFoundError が捕捉されない→Conflict の通知、(3) 未保存確認が初回の遷移で効かない可能性→ui.settings の有無で判定。 |
| 131::quality_review | 131 | bindAdminHandlers | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。レビュー指摘: 1ファイル416行→5ファイルに分割（各 ≤400行。handler-actions.ts は約350行のため警告として記録）。try/catch は run()・attempt() に集約しログあり。例外は外へ出さない。 |
| 9::parent_check | 9 | formatLogLine / redactSecrets | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec の formatLogLine・redactSecrets 全項目を log-format.ts と照合。 |
| 15::parent_check | 15 | normalizeText / countCodePoints / hasForbiddenChar | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。object-design「共通の制約値」(正規化・コードポイント・禁止文字)の3関数をすべて実装・試験済み。 |
| 33::parent_check | 33 | Match（エンティティ） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。object-design の Match 節(プロパティ4・メソッド5・不変条件)をすべて実装・試験済み。 |
| 35::parent_check | 35 | MatchTable（集約ルート） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。object-design の MatchTable 節(プロパティ2・メソッド12・不変条件)をすべて実装・試験済み。 |
| 36::parent_check | 36 | Event（集約ルート） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。object-design の Event 節(プロパティ9・メソッド9・不変条件)をすべて実装・試験済み。 |
| 37::parent_check | 37 | EventSnapshot | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。結果の値オブジェクト EventSnapshot の定義項目(event・matchTable・roundCount・schedule・restPlayersOf)を実装・試験済み。生成口 of は design-sync #9。 |
| 43::parent_check | 43 | NextMatchFinder | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。NextMatchFinder節(find)の判定規則5行を実装・試験済み。 |
| 44::parent_check | 44 | RoundOverviewBuilder | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。RoundOverviewBuilder節(build・buildRound)を実装・試験済み。 |
| 48::parent_check | 48 | MatchTableImportValidator | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。MatchTableImportValidator節(validate・検証手順7項目)を実装・試験済み。 |

## 非プログラム成果物タスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| 1::implement | 1 | tsconfig.json | 実装 | ✅ done | micro-impl-agent代行 | tsconfig.json 作成。strict・paths(@/*,@vendor/*)・include(src,tests)。AI判断の追加: noUnusedLocals/Parameters・noImplicitOverride・verbatimModuleSyntax・target ES2022(Error cause用)。typecheck 終了コード0 |
| 1::write_test | 1 | tsconfig.json | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 1::run_test | 1 | tsconfig.json | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 1::spec_review | 1 | tsconfig.json | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。program-structure.md 7.1(tsconfig行)を照合: strict✓ paths✓ include=src,tests✓ mockups/vendor非含有✓。厳格化オプションは strict の意図内で乖離なし |
| 1::quality_review | 1 | tsconfig.json | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 2::implement | 2 | vite.config.ts | 実装 | ✅ done | micro-impl-agent代行 | vite.config.ts 作成。base=/pickle_league_manager/・2エントリ(main,admin)・別名@,@vendor・build.manifest=true。typecheck対象外のため型検査は実行時に確認(Vite8のrollupOptionsは警告のみで動作。phase2検証済み) |
| 2::write_test | 2 | vite.config.ts | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 2::run_test | 2 | vite.config.ts | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 2::spec_review | 2 | vite.config.ts | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。7.1(vite.config.ts行)・vite-multi-page-structure.md を照合: base✓ 複数エントリ✓ 別名✓ manifest✓。エントリ指定は rollupOptions.input(導入Vite版で動作確認済み) |
| 2::quality_review | 2 | vite.config.ts | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 3::implement | 3 | vitest.config.ts | 実装 | ✅ done | micro-impl-agent代行 | vitest.config.ts 作成。projects: unit/integration/browser(playwright channel:chrome, headless)。別名共有。passWithNoTests は root 直下にのみ指定可能(projects内は型エラー)と判明し root に配置 |
| 3::write_test | 3 | vitest.config.ts | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 3::run_test | 3 | vitest.config.ts | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 3::spec_review | 3 | vitest.config.ts | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。6章・7.1照合: unit=*.test.tsからintegration/browserを除外✓ integration✓ browser✓ 別名共有✓。npm test(unit)が0件で終了コード0を実測 |
| 3::quality_review | 3 | vitest.config.ts | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 4::implement | 4 | eslint.config.js | 実装 | ✅ done | micro-impl-agent代行 | eslint.config.js 作成。許可リスト方式の no-restricted-imports を12ブロック(層・ページ別・main.ts・render-qr-code.ts)で定義。ドメイン層は no-restricted-globals/properties/syntax を追加。ignores: mockups,vendor,dist,node_modules,coverage,supabase |
| 4::write_test | 4 | eslint.config.js | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 4::run_test | 4 | eslint.config.js | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 4::spec_review | 4 | eslint.config.js | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。5.2/5.3/5.5を照合。仮ファイルで実測: domain→shared/@supabase/../、Date.now/new Date()/fetch、application→infrastructure/admin、viewer→qrcode、admin main の SheetJS 静的importを検出。許可import(domain→domain, ./)は無違反。仮ファイルは削除済み |
| 4::quality_review | 4 | eslint.config.js | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 5::implement | 5 | .env.example | 実装 | ✅ done | micro-impl-agent代行 | .env.example 作成。VITE_SUPABASE_URL/PUBLISHABLE_KEY/LOG_LEVEL と SUPABASE_TEST_*(3変数)。値は全て空 |
| 5::write_test | 5 | .env.example | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 5::run_test | 5 | .env.example | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 5::spec_review | 5 | .env.example | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。7.2の6変数を過不足なく記載・値なし・secret/service_roleは記載なし。.gitignore の !.env.example により追跡対象 |
| 5::quality_review | 5 | .env.example | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 6::implement | 6 | src/vite-env.d.ts | 実装 | ✅ done | micro-impl-agent代行 | src/vite-env.d.ts 作成。vite/client 参照と ImportMetaEnv(VITE_SUPABASE_URL/PUBLISHABLE_KEY/LOG_LEVEL を optional string) |
| 6::write_test | 6 | src/vite-env.d.ts | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 6::run_test | 6 | src/vite-env.d.ts | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 6::spec_review | 6 | src/vite-env.d.ts | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。7.2の VITE_* 3変数と一致。未設定を許すため optional とし、readConnectionConfig が undefined を扱える(function-spec 引数型と整合) |
| 6::quality_review | 6 | src/vite-env.d.ts | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 7::implement | 7 | src/types/vendor-sheetjs.d.ts | 実装 | ✅ done | micro-impl-agent代行 | src/types/vendor-sheetjs.d.ts 作成。read と utils.sheet_to_json のみ最小宣言(ReadOptions/WorkSheet/WorkBook/SheetToJsonOptions) |
| 7::write_test | 7 | src/types/vendor-sheetjs.d.ts | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 7::run_test | 7 | src/types/vendor-sheetjs.d.ts | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 7::spec_review | 7 | src/types/vendor-sheetjs.d.ts | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。object-design-admin-page-infrastructure.md の使用API(read・utils.sheet_to_json、type string/array、header:1 等)と一致。UMD実体の動的import可否は SheetJsMatchTableFileParser タスク(フェーズ6)で確定(運用ルール#9) |
| 7::quality_review | 7 | src/types/vendor-sheetjs.d.ts | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 13::implement | 13 | ValidationIssue | 実装 | ✅ done | micro-impl-agent代行(implement) | src/domain/common/validation-issue.ts: ValidationIssue(field/code/params?)・ValidationIssueCode(7種)・ValidationIssueParams を型として実装。 |
| 13::write_test | 13 | ValidationIssue | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 13::run_test | 13 | ValidationIssue | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 13::spec_review | 13 | ValidationIssue | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(ValidationIssue: field・code 7種・params)と完全一致。表示文言を持たない。ドメイン外import無し。 |
| 13::quality_review | 13 | ValidationIssue | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 14::implement | 14 | Result<T,E> | 実装 | ✅ done | micro-impl-agent代行(implement) | src/domain/common/result.ts: Result<T,E> を判別共用体(ok:true/false)で実装。 |
| 14::write_test | 14 | Result<T,E> | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 14::run_test | 14 | Result<T,E> | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 14::spec_review | 14 | Result<T,E> | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計 `{ok:true;value}／{ok:false;error}` と一致。 |
| 14::quality_review | 14 | Result<T,E> | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 38::implement | 38 | EventSummary | 実装 | ✅ done | micro-impl-agent代行(implement) | event-summary.ts: EventSummary(id/name/updatedAt/matchTableUpdatedAt/roundCount/isCurrent)を型として実装。 |
| 38::write_test | 38 | EventSummary | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 38::run_test | 38 | EventSummary | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 38::spec_review | 38 | EventSummary | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の構成6項目と一致。 |
| 38::quality_review | 38 | EventSummary | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 39::implement | 39 | ParticipantRound | 実装 | ✅ done | micro-impl-agent代行(implement) | participant-round.ts: ParticipantRound を Match/Rest の判別共用体で実装。 |
| 39::write_test | 39 | ParticipantRound | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 39::run_test | 39 | ParticipantRound | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 39::spec_review | 39 | ParticipantRound | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(round・startTime・kind・court・partner・opponents[2])と一致。 |
| 39::quality_review | 39 | ParticipantRound | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 40::implement | 40 | NextMatchResult | 実装 | ✅ done | micro-impl-agent代行(implement) | next-match-result.ts: NextMatchResult(status 5種・current・next・upcoming)・NextMatchStatus。 |
| 40::write_test | 40 | NextMatchResult | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 40::run_test | 40 | NextMatchResult | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 40::spec_review | 40 | NextMatchResult | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の判定表の戻り値構成と一致。 |
| 40::quality_review | 40 | NextMatchResult | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 41::implement | 41 | RoundOverview / MatchOverview | 実装 | ✅ done | micro-impl-agent代行(implement) | round-overview.ts: RoundOverview・MatchOverview。 |
| 41::write_test | 41 | RoundOverview / MatchOverview | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 41::run_test | 41 | RoundOverview / MatchOverview | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 41::spec_review | 41 | RoundOverview / MatchOverview | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(round・startTime・isCurrent・matches・restPlayers)と一致。 |
| 41::quality_review | 41 | RoundOverview / MatchOverview | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 42::implement | 42 | テスト補助ビルダー（実クラスで試合表・イベントを組み立てる） | 実装 | ✅ done | micro-impl-agent代行(implement) | tests/support/domain-builders.ts: 実クラスで試合表・イベント・スナップショットを組み立てるビルダー(buildMatchTable/buildEvent/buildSnapshot/buildRoster 等)。モック・ダミー無し。 |
| 42::write_test | 42 | テスト補助ビルダー（実クラスで試合表・イベントを組み立てる） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: テスト補助コード（モック・ダミー実装は置かない）。各テストでの使用で検証される |
| 42::run_test | 42 | テスト補助ビルダー（実クラスで試合表・イベントを組み立てる） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: テスト補助コード（モック・ダミー実装は置かない）。各テストでの使用で検証される |
| 42::spec_review | 42 | テスト補助ビルダー（実クラスで試合表・イベントを組み立てる） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。実クラスのみを使用し、program-structure.md 6章(tests/support にモック・ダミーを置かない)と一致。全ドメインテストで使用され検証済み。 |
| 42::quality_review | 42 | テスト補助ビルダー（実クラスで試合表・イベントを組み立てる） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: テスト補助コード（モック・ダミー実装は置かない）。各テストでの使用で検証される |
| 45::implement | 45 | RawMatchRow | 実装 | ✅ done | micro-impl-agent代行(implement) | raw-match-row.ts: RawMatchRow(rowNumber/round/court/pair1/pair2 すべて文字列)を型として実装。 |
| 45::write_test | 45 | RawMatchRow | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 45::run_test | 45 | RawMatchRow | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 45::spec_review | 45 | RawMatchRow | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計(未検証の文字列のみ・ヘッダー行=1の行番号)と一致。 |
| 45::quality_review | 45 | RawMatchRow | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 46::implement | 46 | ImportIssue / ImportIssueCode | 実装 | ✅ done | micro-impl-agent代行(implement) | import-issue.ts: ImportIssue(rowNumber／null/column／null/code/params?)・ImportIssueCode(エラー13+警告3=16種)・ImportColumn。 |
| 46::write_test | 46 | ImportIssue / ImportIssueCode | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 46::run_test | 46 | ImportIssue / ImportIssueCode | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 46::spec_review | 46 | ImportIssue / ImportIssueCode | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の ImportIssue.code 一覧16種・列名4種と完全一致。 |
| 46::quality_review | 46 | ImportIssue / ImportIssueCode | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 49::implement | 49 | EventRepository（ポート） | 実装 | ✅ done | micro-impl-agent代行(implement) | ports/event-repository.ts: EventRepository(loadCurrent/loadById/listSummaries)をインターフェースとして実装。 |
| 49::write_test | 49 | EventRepository（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 49::run_test | 49 | EventRepository（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 49::spec_review | 49 | EventRepository（ポート） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計のメソッド3つ・戻り値(EventSnapshot／null・EventSummary[])・DataAccessError での reject の契約と一致。 |
| 49::quality_review | 49 | EventRepository（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 50::implement | 50 | MatchTableRepository（ポート） | 実装 | ✅ done | micro-impl-agent代行(implement) | ports/match-table-repository.ts: MatchTableRepository.findByEventId。 |
| 50::write_test | 50 | MatchTableRepository（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 50::run_test | 50 | MatchTableRepository（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 50::spec_review | 50 | MatchTableRepository（ポート） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の戻り値(MatchTable／null)・契約と一致。 |
| 50::quality_review | 50 | MatchTableRepository（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 51::implement | 51 | EventChangeNotifier ほか（ポート） | 実装 | ✅ done | micro-impl-agent代行(implement) | ports/event-change-notifier.ts: EventChangeNotifier・EventChangeListener・ChangeSignal(2種)・ConnectionState(3種)・Unsubscribe。 |
| 51::write_test | 51 | EventChangeNotifier ほか（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 51::run_test | 51 | EventChangeNotifier ほか（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 51::spec_review | 51 | EventChangeNotifier ほか（ポート） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の start/connectionState・ChangeSignal 2種・接続状態3種・リスナー契約と一致。 |
| 51::quality_review | 51 | EventChangeNotifier ほか（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 52::implement | 52 | supabase/config.toml | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase init 生成の config.toml を設計に合わせ修正: api.schemas を ["public"] のみ（private非公開。graphql_public 除去）、db.seed.enabled=false（seed.sql を作らない）。major_version=17 は試験用DB(PostgreSQL 17.12)と一致。 |
| 52::write_test | 52 | supabase/config.toml | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 52::run_test | 52 | supabase/config.toml | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 52::spec_review | 52 | supabase/config.toml | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。program-structure.md 7.1/10章・infra-interface-design.md 2.4/5.4#1 の「公開スキーマは public のみ」「seed.sql なし」に一致。補足(AI判断): リモートの公開スキーマはダッシュボード設定であり、config.toml は supabase config push / ローカル用。試験用DBは既定で private を公開していないことを 01 テストで実DB検証する。 |
| 52::quality_review | 52 | supabase/config.toml | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 設定・宣言・補助ファイル（実行ロジックなし） |
| 53::implement | 53 | マイグレーション1 create_tables | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100000_create_tables.sql を作成。pgcrypto(extensions)・private スキーマ・events/roster_members/matches/app_state/private.admin_pin・CHECK・外部キー・app_state初期1行。db push --db-url で試験用DBに適用成功(schema_migrationsに記録)。 |
| 53::write_test | 53 | マイグレーション1 create_tables | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: DDLのみ（実行ロジックなし。pgTAPテストは rls_and_grants タスクで検証） |
| 53::run_test | 53 | マイグレーション1 create_tables | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: DDLのみ（実行ロジックなし。pgTAPテストは rls_and_grants タスクで検証） |
| 53::spec_review | 53 | マイグレーション1 create_tables | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（infra 2.1の全列・型・既定値・CHECK・主キー・一意制約・FK(CASCADE/SET NULL)・current_round<=round_count を1項目ずつ照合）。AI判断(軽微な設計整理): private.admin_pin を 2.3表では migration3・program-structure 10章でも migration3 記載だが、同書「5テーブル」と migration2(RLS/権限剥奪)の検証対象にするため migration1 に配置（design-syncで追記）。実環境確認: pgcrypto は extensions スキーマ、新規テーブルは anon/authenticated に全権限が既定付与される(=02で剥奪が必須)。 |
| 53::quality_review | 53 | マイグレーション1 create_tables | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: DDLのみ（実行ロジックなし。pgTAPテストは rls_and_grants タスクで検証） |
| 58::implement | 58 | マイグレーション6 realtime_publication | 実装 | ✅ done | micro-impl-agent代行(implement) | supabase/migrations/20261201100500_realtime_publication.sql: supabase_realtime に events・app_state のみ追加（既に含まれていれば追加しない=再実行可。publication が無ければ作成）。試験用DBへ db push 済み。 |
| 58::write_test | 58 | マイグレーション6 realtime_publication | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: publication設定のみ（実機での購読確認は共通インフラのNotifier統合試験で行う） |
| 58::run_test | 58 | マイグレーション6 realtime_publication | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: publication設定のみ（実機での購読確認は共通インフラのNotifier統合試験で行う） |
| 58::spec_review | 58 | マイグレーション6 realtime_publication | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。infra 2.6（購読対象は events と app_state のみ・matches/roster_members は購読しない）を照合。実DBで pg_publication_tables が app_state・events の2件のみであることを確認。実機での購読確認は共通インフラ(フェーズ3)のNotifier統合試験で行う。 |
| 58::quality_review | 58 | マイグレーション6 realtime_publication | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: publication設定のみ（実機での購読確認は共通インフラのNotifier統合試験で行う） |
| 61::implement | 61 | tests/fixtures/get-snapshot.json（get_snapshot の実JSON） | 実装 | ✅ done | micro-impl-agent代行(implement) | tests/fixtures/get-snapshot.json を作成（契約 infra-interface-design.md 2.5 の全項目。OPEN枠のnull・3ラウンド×2コート・名簿9名）。AI判断: 試験用DBに接続できないため「実DBの出力」ではなく契約と get_snapshot の SQL（20261201100300_rpc_read.sql）の出力形式から作成。統合試験での実出力確認は PENDING-001 に記録。 |
| 61::write_test | 61 | tests/fixtures/get-snapshot.json（get_snapshot の実JSON） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（試験用Supabaseの実RPC出力から採取） |
| 61::run_test | 61 | tests/fixtures/get-snapshot.json（get_snapshot の実JSON） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（試験用Supabaseの実RPC出力から採取） |
| 61::spec_review | 61 | tests/fixtures/get-snapshot.json（get_snapshot の実JSON） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（差分0）。キー・型・並び順（round→court、roster登録順）・時刻形式（HH:MM:SS・ISO8601+00:00）を契約および get_snapshot SQL と照合。実DB出力との一致確認は保留（PENDING-001）。 |
| 61::quality_review | 61 | tests/fixtures/get-snapshot.json（get_snapshot の実JSON） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（試験用Supabaseの実RPC出力から採取） |
| 66::implement | 66 | VisibilityNotifier（ポート） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。object-design-viewer-page-application.md ポート表と照合。start(onVisible): Unsubscribe のみ。例外を送出しない契約をTSDocに記載。 |
| 66::write_test | 66 | VisibilityNotifier（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 66::run_test | 66 | VisibilityNotifier（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 66::spec_review | 66 | VisibilityNotifier（ポート） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり（契約・シグネチャ一致）。 |
| 66::quality_review | 66 | VisibilityNotifier（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 67::implement | 67 | ParticipantNameStore（ポート） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。ポート表と照合。load(): PlayerName|null、save(name): boolean。例外を送出しない契約をTSDocに記載。 |
| 67::write_test | 67 | ParticipantNameStore（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 67::run_test | 67 | ParticipantNameStore（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 67::spec_review | 67 | ParticipantNameStore（ポート） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり（契約・シグネチャ一致）。 |
| 67::quality_review | 67 | ParticipantNameStore（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 75::implement | 75 | src/presentation/styles/base.css | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。gui-design.md 4章・mockups/style.css と照合。ダークテーマ固定・色変数・フォント・ボタン56px/48px・フォーカス表示・prefers-reduced-motionでアニメ無効・14px以上の文字。 |
| 75::write_test | 75 | src/presentation/styles/base.css | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし。表示確認は画面描画タスクとモック確認で行う） |
| 75::run_test | 75 | src/presentation/styles/base.css | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし。表示確認は画面描画タスクとモック確認で行う） |
| 75::spec_review | 75 | src/presentation/styles/base.css | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。色・フォント・タップ領域・フォーカス・モーション設定が設計4章と一致。実測は render-*.browser.test.ts のコントラスト・高さ検証で確認。 |
| 75::quality_review | 75 | src/presentation/styles/base.css | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし。表示確認は画面描画タスクとモック確認で行う） |
| 76::implement | 76 | src/presentation/styles/viewer.css | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。gui-design.md 2.1〜2.5・mockups/viewer-*.html と照合。ヘッダー固定・タブ48px・カード・今ここバッジ・OPEN枠・自分の名前ハイライト・ボトムシート(最大80vh)・フッター固定・480px以上でペア横並び。 |
| 76::write_test | 76 | src/presentation/styles/viewer.css | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし） |
| 76::run_test | 76 | src/presentation/styles/viewer.css | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし） |
| 76::spec_review | 76 | src/presentation/styles/viewer.css | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計の配置・配色・レスポンシブ規則と一致。360px/320pxで横スクロールなしを render-*.browser.test.ts で実測。 |
| 76::quality_review | 76 | src/presentation/styles/viewer.css | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし） |
| 82::implement | 82 | index.html（閲覧エントリ） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。program-structure.md 1章・vite-multi-page-structure.md と照合。#app と main.ts の読込のみ。admin・SheetJS・qrcodeを含まない。viewport・color-scheme設定。 |
| 82::write_test | 82 | index.html（閲覧エントリ） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: エントリHTML（実行ロジックなし） |
| 82::run_test | 82 | index.html（閲覧エントリ） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: エントリHTML（実行ロジックなし） |
| 82::spec_review | 82 | index.html（閲覧エントリ） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり（エントリは #app＋main.ts）。npm run build（tsc＋vite build）成功。配信物の検査（admin側コード・SheetJS等が閲覧ページに含まれないこと）はフェーズ8の check:dist で行う。 |
| 82::quality_review | 82 | index.html（閲覧エントリ） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: エントリHTML（実行ロジックなし） |
| 85::implement | 85 | main（閲覧ページ コンポジションルート） | 実装 | ✅ done | micro-impl-agent代行(implement) | 既存の先行作成分を設計と全行照合して採用。function-spec 1と照合。readConnectionConfig→SupabaseClientFactory→リポジトリ・通知・可視性・名前保存を組み立て、ViewerSyncService・ViewerHomeQuery・ParticipantSelection に注入。ConfigurationErrorは renderConfigError(config)、想定外は unexpected。INFOログ「閲覧ページを起動」。 |
| 85::write_test | 85 | main（閲覧ページ コンポジションルート） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 組み立てのみ（program-structure.md 6章: main.ts はテストを置かない。ビルドと実機確認で検証） |
| 85::run_test | 85 | main（閲覧ページ コンポジションルート） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 組み立てのみ（program-structure.md 6章: main.ts はテストを置かない。ビルドと実機確認で検証） |
| 85::spec_review | 85 | main（閲覧ページ コンポジションルート） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。設計どおり。具象の組み立ては main のみ。npm run build（tsc＋vite build）成功。実機確認はユーザー確認待ち（MT-006〜012）。 |
| 85::quality_review | 85 | main（閲覧ページ コンポジションルート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 組み立てのみ（program-structure.md 6章: main.ts はテストを置かない。ビルドと実機確認で検証） |
| 86::implement | 86 | AdminCommandGateway（ポート）ほか | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/ports/admin-command-gateway.ts: AdminCommandGateway（10メソッド）・GatewayResult・GatewayFailure・GatewayErrorCode（13種）・ReplaceMatchTableOutcome。例外を送出しない契約をTSDocに明記。型検査・lint OK。 |
| 86::write_test | 86 | AdminCommandGateway（ポート）ほか | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 86::run_test | 86 | AdminCommandGateway（ポート）ほか | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 86::spec_review | 86 | AdminCommandGateway（ポート）ほか | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。ポート表10メソッドの引数・戻り値、GatewayResult/GatewayErrorCodeを設計と照合。GatewayFailure・ReplaceMatchTableOutcomeは型の名付けのみ（GatewayResultの定義は不変）→設計同期済み。importルールOK。 |
| 86::quality_review | 86 | AdminCommandGateway（ポート）ほか | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 87::implement | 87 | AdminPinStore（ポート） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/ports/admin-pin-store.ts: AdminPinStore（load/save/clear。例外を送出しない契約）。型検査・lint OK。 |
| 87::write_test | 87 | AdminPinStore（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 87::run_test | 87 | AdminPinStore（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 87::spec_review | 87 | AdminPinStore（ポート） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。load(): string／null / save(pin): boolean / clear(): void が設計のポート表と一致。importなし。 |
| 87::quality_review | 87 | AdminPinStore（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 88::implement | 88 | MatchTableFileParser（ポート）ほか | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/ports/match-table-file-parser.ts: MatchTableFileParser・ImportFileInput・ParseOutcome・DetectedEncoding。型検査・lint OK。 |
| 88::write_test | 88 | MatchTableFileParser（ポート）ほか | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 88::run_test | 88 | MatchTableFileParser（ポート）ほか | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 88::spec_review | 88 | MatchTableFileParser（ポート）ほか | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。ParseOutcome（ok:true=rows+detectedEncoding／ok:false=issues）・parse(input)が設計と一致。DetectedEncodingは型の名付けのみ→設計同期済み。ドメイン型（RawMatchRow・ImportIssue）のみimport。 |
| 88::quality_review | 88 | MatchTableFileParser（ポート）ほか | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 97::implement | 97 | UndoableOperation（インターフェース） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/application/admin/undo/undoable-operation.ts: UndoableOperation（label・ttlMs・undo()）。undo失敗時は例外で通知しレジストリが保持する契約をTSDocに明記。型検査・lint OK。 |
| 97::write_test | 97 | UndoableOperation（インターフェース） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 97::run_test | 97 | UndoableOperation（インターフェース） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 97::spec_review | 97 | UndoableOperation（インターフェース） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。label/ttlMs/undo()が設計と一致。importなし。 |
| 97::quality_review | 97 | UndoableOperation（インターフェース） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 型・ポート定義のみ（program-structure.md 6章: テストを置かないファイル。実行ロジックなし） |
| 102::implement | 102 | tests/fixtures/match-table-utf8.csv | 実装 | ✅ done | micro-impl-agent代行(implement) | tests/fixtures/match-table-utf8.csv を生成。tests/fixtures/generate-match-table-fixtures.mjs で生成。「CSV UTF-8」相当（BOM付き・CRLF）。3ラウンド×2コート・6行・区切り「・」と「/」混在・OPEN1か所。decoder単体・parser実ブラウザ・取込サービスの試験で実使用。 |
| 102::write_test | 102 | tests/fixtures/match-table-utf8.csv | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（Excel保存のUTF-8 CSV。実Excelで保存したものを優先） |
| 102::run_test | 102 | tests/fixtures/match-table-utf8.csv | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（Excel保存のUTF-8 CSV。実Excelで保存したものを優先） |
| 102::spec_review | 102 | tests/fixtures/match-table-utf8.csv | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。csv-column-format.md の列構成（ラウンド・コート・ペア1・ペア2）・実Excel保存相当の形式と一致。実際のExcel保存ファイルでの確認はユーザー確認項目 MT-015 に追加。 |
| 102::quality_review | 102 | tests/fixtures/match-table-utf8.csv | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（Excel保存のUTF-8 CSV。実Excelで保存したものを優先） |
| 103::implement | 103 | tests/fixtures/match-table-sjis.csv | 実装 | ✅ done | micro-impl-agent代行(implement) | tests/fixtures/match-table-sjis.csv を生成。tests/fixtures/generate-match-table-fixtures.mjs で生成。「CSV（コンマ区切り）」相当（Windows-31J・BOMなし・CRLF。先頭バイト 83 89 83 45=「ラウンド」を確認）。utf8と同内容。 |
| 103::write_test | 103 | tests/fixtures/match-table-sjis.csv | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（Excel保存のShift_JIS CSV。実Excelで保存したものを優先） |
| 103::run_test | 103 | tests/fixtures/match-table-sjis.csv | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（Excel保存のShift_JIS CSV。実Excelで保存したものを優先） |
| 103::spec_review | 103 | tests/fixtures/match-table-sjis.csv | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。csv-column-format.md の列構成（ラウンド・コート・ペア1・ペア2）・実Excel保存相当の形式と一致。実際のExcel保存ファイルでの確認はユーザー確認項目 MT-015 に追加。 |
| 103::quality_review | 103 | tests/fixtures/match-table-sjis.csv | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（Excel保存のShift_JIS CSV。実Excelで保存したものを優先） |
| 104::implement | 104 | tests/fixtures/match-table.xlsx | 実装 | ✅ done | micro-impl-agent代行(implement) | tests/fixtures/match-table.xlsx を生成。tests/fixtures/generate-match-table-fixtures.mjs で生成。vendorのSheetJSで書き出した1シートのブック（先頭バイト PK 03 04）。utf8と同内容。 |
| 104::write_test | 104 | tests/fixtures/match-table.xlsx | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（実Excelで保存したxlsx） |
| 104::run_test | 104 | tests/fixtures/match-table.xlsx | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（実Excelで保存したxlsx） |
| 104::spec_review | 104 | tests/fixtures/match-table.xlsx | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。csv-column-format.md の列構成（ラウンド・コート・ペア1・ペア2）・実Excel保存相当の形式と一致。実際のExcel保存ファイルでの確認はユーザー確認項目 MT-015 に追加。 |
| 104::quality_review | 104 | tests/fixtures/match-table.xlsx | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（実Excelで保存したxlsx） |
| 105::implement | 105 | tests/fixtures/match-table-invalid.csv | 実装 | ✅ done | micro-impl-agent代行(implement) | tests/fixtures/match-table-invalid.csv を生成。tests/fixtures/generate-match-table-fixtures.mjs で生成。列は揃い内容が不正な5行（ラウンド「x」・コート「Z」・3名ペア・同一コート重複・欠番ラウンド）。解析は成功し検証でエラー（ROUND_INVALID・COURT_INVALID・PAIR_NOT_TWO_NAMES・COURT_DUPLICATE・ROUND_MISSING）。列欠落・文字化け疑い・空ファイルはバイト列を試験内で作って検証。 |
| 105::write_test | 105 | tests/fixtures/match-table-invalid.csv | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（列欠け・コート超過・名簿外・文字化けの各異常ケース） |
| 105::run_test | 105 | tests/fixtures/match-table-invalid.csv | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（列欠け・コート超過・名簿外・文字化けの各異常ケース） |
| 105::spec_review | 105 | tests/fixtures/match-table-invalid.csv | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。csv-column-format.md の列構成（ラウンド・コート・ペア1・ペア2）・実Excel保存相当の形式と一致。実際のExcel保存ファイルでの確認はユーザー確認項目 MT-015 に追加。 |
| 105::quality_review | 105 | tests/fixtures/match-table-invalid.csv | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 試験データ（列欠け・コート超過・名簿外・文字化けの各異常ケース） |
| 113::implement | 113 | src/presentation/styles/admin.css | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/styles/admin.css を新規作成。mockups/admin.css をもとに、ヘッダー・下部タブバー・取り消しトースト・チップ・コートカード・フォーム・取込プレビュー表・QR枠・ダイアログ（ボトムシート）を定義。閲覧ページと同じ部品（カード・コート行・バッジ）はページ間でCSSを共有しない方針のため再定義。色は base.css の変数のみ。 |
| 113::write_test | 113 | src/presentation/styles/admin.css | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし） |
| 113::run_test | 113 | src/presentation/styles/admin.css | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし） |
| 113::spec_review | 113 | src/presentation/styles/admin.css | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。gui-design.md 4章（72px/24pxの文字、色変数、タップ領域48px以上、次へ/前へ72px、タブ56px、セーフエリア）と mockups に一致。各描画の実ブラウザ試験で、72px表示・OPEN枠の警告色・危険ボタン #FF4D4D・タブ56px・トースト位置・QR白枠・360/320pxの無はみ出しを確認。 |
| 113::quality_review | 113 | src/presentation/styles/admin.css | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: スタイル定義（実行ロジックなし） |
| 132::implement | 132 | admin/index.html（運営エントリ） | 実装 | ✅ done | micro-impl-agent代行(implement) | admin/index.html: ルートの index.html と同じ構成（lang=ja・viewport-fit=cover・color-scheme=dark・noscript）に robots noindex を追加し、src/presentation/admin/main.ts を module スクリプトで読む。 |
| 132::write_test | 132 | admin/index.html（運営エントリ） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: エントリHTML（実行ロジックなし） |
| 132::run_test | 132 | admin/index.html（運営エントリ） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: エントリHTML（実行ロジックなし） |
| 132::spec_review | 132 | admin/index.html（運営エントリ） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。program-structure.md 1章（admin/ にはHTMLだけ。コードは src/presentation/admin/）と一致。npm run build で dist/admin/index.html が出力されることを確認。 |
| 132::quality_review | 132 | admin/index.html（運営エントリ） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: エントリHTML（実行ロジックなし） |
| 133::implement | 133 | main（運営ページ コンポジションルート） | 実装 | ✅ done | micro-impl-agent代行(implement) | src/presentation/admin/main.ts: readConnectionConfig→SupabaseClientFactory→リポジトリ・通知・SupabaseAdminCommandGateway（書き込み15秒）・SessionStorageAdminPinStore・SheetJsMatchTableFileParser（loadSheetJs = () => loadSheetJsModule(() => import("@vendor/sheetjs/xlsx.mini.min.js"))）→AdminSession・実行器・ワークスペース・各サービス→bindAdminHandlers。設定不備は renderAdminConfigError。 |
| 133::write_test | 133 | main（運営ページ コンポジションルート） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 組み立てのみ（program-structure.md 6章: main.ts はテストを置かない。ビルドと実機確認で検証） |
| 133::run_test | 133 | main（運営ページ コンポジションルート） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 組み立てのみ（program-structure.md 6章: main.ts はテストを置かない。ビルドと実機確認で検証） |
| 133::spec_review | 133 | main（運営ページ コンポジションルート） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。function-spec 1 と一致（1秒tickは handlers.ts へ移した=設計同期#4）。importルール: main.ts だけが infrastructure/supabase・infrastructure/admin と @vendor を使い、SheetJS は動的 import のみ。ビルドの確認: 閲覧ページの静的チャンク（main 23KB・共通244KB）に運営コード・SheetJS・qrcode が無く、運営は admin-*.js 85KB＋SheetJS(257KB)・qrcode(23KB)が別チャンク。 |
| 133::quality_review | 133 | main（運営ページ コンポジションルート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 組み立てのみ（program-structure.md 6章: main.ts はテストを置かない。ビルドと実機確認で検証） |
| 134::implement | 134 | scripts/check-dist.mjs（配信物検査） | 実装 | ✅ done | micro-impl-agent代行(implement) | scripts/check-dist.mjs（CLI。dist 走査・終了コード 0成功/1検出/2実行エラー）と scripts/lib/dist-check.mjs・dist-check.d.mts（検出ロジック）を新規作成。検査: (1) 禁止パターン（sb_secret_ キー値・service_role ロール定義・JWT・PEM・pin_hash・set_admin_pin・admin_pin・パスワード付き接続文字列）、(2) manifest の index.html からの静的 import 閉包に SheetJS・qrcode・運営コードの元ファイル／運営RPC名・SheetJS の本文が無いこと。検出値は出力しない。実 dist で語の `sb_secret_`・`service_role`・JWT 正規表現リテラルが公開キー検証コード（SupabaseClientFactory）と伏字処理に正当に存在することを確認し、語ではなく値の形で検出する設計同期を実施（program-structure.md 9章・infra-interface-design.md 2.7）。pin_hash・set_admin_pin・admin_pin は実 dist に出ず誤検知なし。 |
| 134::write_test | 134 | scripts/check-dist.mjs（配信物検査） | テスト実装 | ✅ done | micro-impl-agent代行(write_test) | 設計では対象外だったが、前回の懸念（誤検知）を確認するため作成。tests/scripts/dist-check.test.ts（検出する例8・誤検知しない例3＝実 dist の正当なコード・バンドル分離6）と tests/scripts/check-dist.test.ts（一時フォルダの疑似 dist に対し実際に node を実行して終了コード0/1/2・値を出力しないことを確認 4件）。skip/only/モック不使用。秘密に見える値は連結で作り、秘密情報スキャンに誤検知されない。 |
| 134::run_test | 134 | scripts/check-dist.mjs（配信物検査） | テスト実行 | ✅ done | micro-impl-agent代行(run_test) | npm test: 63ファイル1068件パス（追加21件）。実 dist に対し npm run check:dist 成功（11ファイル検査）。実 dist の複製に secret キー風の値と運営RPC名を混入すると exit 1・2件検出（陽性）。 |
| 134::spec_review | 134 | scripts/check-dist.mjs（配信物検査） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（設計乖離1件は設計同期で解消）。program-structure.md 9章の検査(1)(2)・build.manifest 利用・値の非表示・npm スクリプト check:dist（7.1）と一致。乖離: 設計は sb_secret_/service_role を語で禁止していたが、実 dist の正当コードで常に失敗するため値の形で検出へ変更（AI判断。安全側＝実際の秘密値形式は引き続き検出。設計書2か所に同期記録）。 |
| 134::quality_review | 134 | scripts/check-dist.mjs（配信物検査） | コード品質レビュー | ✅ done | code-review-agent代行 | PASS(ERROR0/WARNING0)。検出ロジックは純粋関数＋CLI の分離、型宣言(.d.mts)・JSDoc 有、規則は定数表、検出値を結果に含めない、終了コードを区別。テストは実値で独立・モック無し。 |
| 135::implement | 135 | .github/workflows/deploy.yml | 実装 | ✅ done | micro-impl-agent代行(implement) | .github/workflows/deploy.yml を新規作成。ジョブ: verify（gitleaks→npm ci→lint→typecheck→test→build[VITE_* は Secrets]→check:dist→Pages 成果物アップロード[main push のみ]）、browser-test（ubuntu-24.04 の Chrome で npm run test:browser）、deploy（needs verify・browser-test、main push のみ、actions/deploy-pages）。権限: 既定 contents: read、verify は +pull-requests: read（gitleaks）、deploy だけ pages: write・id-token: write。アクションは全て SHA 固定（checkout v7.0.1・setup-node v7.2.0・gitleaks-action v3.0.0・upload-pages-artifact v5.0.0・deploy-pages v5.0.1）。DB資格情報・統合試験・DB試験・マイグレーションは含めない。YAML は PyYAML で構文確認（actionlint は未導入のため未実施）。 |
| 135::write_test | 135 | .github/workflows/deploy.yml | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: CI定義（YAML。実行ロジックなし。構文・手順順序・最小権限をレビューで確認） |
| 135::run_test | 135 | .github/workflows/deploy.yml | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: CI定義（YAML。実行ロジックなし。構文・手順順序・最小権限をレビューで確認） |
| 135::spec_review | 135 | .github/workflows/deploy.yml | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS（拡張1件は設計同期）。program-structure.md 9章: 順序（秘密スキャン→ci→lint→typecheck→test→build→check:dist→アップロード）・トリガー（PR は検査のみ、main push で公開）・最小権限・Secrets 利用・DB資格情報なしと一致。拡張: 実ブラウザ試験ジョブを追加（設計は実装WFで判断としていた）→設計同期。 |
| 135::quality_review | 135 | .github/workflows/deploy.yml | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: CI定義（YAML。実行ロジックなし。構文・手順順序・最小権限をレビューで確認） |
| 136::implement | 136 | docs/operations-checklist.md（前日確認・停止対策の運用手順） | 実装 | ✅ done | micro-impl-agent代行(implement) | docs/operations-checklist.md を新規作成（8章）。初回セットアップ（本番Supabase・マイグレーション手動適用・PINをSQL Editorで登録・GitHub Secrets・Pages Source）、開催前日の確認（停止回避・Restore）と変更凍結、当日運用、DB→フロントの適用順序・バックアップ・前進修正、配信物検査、トラブル対応表、使用後のトークン削除、設定チェック表。PIN・キー・接続文字列の実値は含めない。doc-index.md に登録。 |
| 136::write_test | 136 | docs/operations-checklist.md（前日確認・停止対策の運用手順） | テスト実装 | ➖ skip | — | 非プログラム成果物のため対象外: 運用手順書（文書） |
| 136::run_test | 136 | docs/operations-checklist.md（前日確認・停止対策の運用手順） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外: 運用手順書（文書） |
| 136::spec_review | 136 | docs/operations-checklist.md（前日確認・停止対策の運用手順） | 設計準拠レビュー | ✅ done | design-review-agent代行 | PASS。UR-028（前日確認）・system-requirements.md 5.2・UC-029/036/037・infra-interface-design.md 2.3（手動 db push・DB先→フロント・開催前日〜当日の凍結・前進修正・db dump）・dev-environment.md（--db-url・環境変数・Secrets は VITE_* のみ）を照合し反映。保存先は task list の docs/ を採用。 |
| 136::quality_review | 136 | docs/operations-checklist.md（前日確認・停止対策の運用手順） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外: 運用手順書（文書） |
| 113::parent_check | 113 | src/presentation/styles/admin.css | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 4章・2.6〜2.14 で使うクラス（ヘッダー・タブ・チップ・コート行・バッジ・トースト・シート・フォーム・表・QR）を各描画関数と照合し、すべて定義済み。 |
| 114::parent_check | 114 | h（安全な要素生成・運営側） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 11 の全項目。 |
| 115::parent_check | 115 | parseAdminHash | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 2 の全項目。 |
| 116::parent_check | 116 | 利用者向けメッセージ変換 | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 4〜6 の3関数（116.1〜116.3）。全 kind/code を試験。 |
| 117::parent_check | 117 | describeLogin | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 3 の全項目。 |
| 118::parent_check | 118 | 設定フォームの入力判定 | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 7・8 の2関数（118.1・118.2）。 |
| 119::parent_check | 119 | buildTemplateCsv | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 9 の全項目。 |
| 120::parent_check | 120 | buildPublicViewerUrl | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 10 の全項目。 |
| 121::parent_check | 121 | renderQrCode（qrcode 動的import） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 22 の全項目。 |
| 122::parent_check | 122 | ヘッダー・タブ・本文・トースト | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 12・21（122.1・122.2）。設計の7画面・取得状態・通知・ダイアログ・QRを全件接続。 |
| 123::parent_check | 123 | renderLogin（A-LOGIN） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 2.7 の UI要素1〜6・状態5種。 |
| 124::parent_check | 124 | renderProgress（A-PROGRESS） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 2.8 の UI要素1・2・4・5（3はトースト）。 |
| 125::parent_check | 125 | renderEdit（A-EDIT） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 2.9 の UI要素1〜6・状態。 |
| 126::parent_check | 126 | renderImport（A-IMPORT） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 2.10 の UI要素1〜9・状態（10はトースト）。 |
| 127::parent_check | 127 | renderSettings（A-SETTINGS） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 2.11 の UI要素1〜8・状態。 |
| 128::parent_check | 128 | renderShare（A-SHARE） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 2.12 の UI要素1〜4・状態。 |
| 129::parent_check | 129 | renderEvents（A-EVENTS） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 2.13 の UI要素1〜5・状態。 |
| 130::parent_check | 130 | renderDialog（DLG-1〜DLG-8） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。gui-design.md 2.14 の8種別。 |
| 131::parent_check | 131 | bindAdminHandlers | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。イベント制御表3.3の運営の全行（ログイン・次へ/前へ・元に戻す・名前変更・OPEN・割当・ファイル選択・取込確定・取込Undo・設定入力/保存・QR保存・新規作成・現在イベント・閲覧）と未保存確認（DLG-8）・雛形・URLコピーを実装。保存成功・取り消し復元・他端末反映は統合試験（保留）。 |
| 132::parent_check | 132 | admin/index.html（運営エントリ） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。program-structure.md 1章。 |
| 133::parent_check | 133 | main（運営ページ コンポジションルート） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。function-spec 1 の全項目（1秒tick以外）。 |
| 134::parent_check | 134 | scripts/check-dist.mjs（配信物検査） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。program-structure.md 9章の検査2種・終了コード・値の非表示・単体試験を照合。 |
| 135::parent_check | 135 | .github/workflows/deploy.yml | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。9章のジョブ順序・トリガー・最小権限・含めないものを照合。 |
| 136::parent_check | 136 | docs/operations-checklist.md（前日確認・停止対策の運用手順） | 親タスク完了チェック | ✅ done | design-review-agent代行(holistic) | 漏れなし(0件)。依頼の必須項目（初回セットアップ・前日確認・当日・適用順序・トラブル・トークン削除）をすべて章として含む。 |


## フェーズ0完了メモ
- 2026-11-30 15:13 フェーズ0（基盤設定・タスク1〜7）完了。全7タスクの implement／spec_review が ✅ done、write_test／run_test／quality_review は非プログラム成果物のため ➖ skip。npm run typecheck／lint／test の終了コードはすべて0（unit 12件パス）。**次はフェーズ1（shared・ドメイン）から再開**（フェーズ4=実装実行は未完了）。
- 注: フェーズ1のタスク8〜11（src/shared/*.ts・tests/shared/log-level.test.ts）の成果物ファイルは前回中断分として先行して存在するが、工程行は ⬜ todo のまま（レビュー未実施）。フェーズ1で検証・レビューして工程行を更新する。


## フェーズ1完了メモ
- 2026-11-30 15:50 フェーズ1（shared・ドメイン層・テスト補助。タスク8〜51）完了。全工程行が ✅ done（非プログラム成果物は実装・設計準拠レビューのみ、他は ➖ skip）。親タスク完了チェック行（9・15・33・35・36・37・43・44・48）を追加して済。typecheck／lint／test（unit 32ファイル542件）はすべて終了コード0。**次はフェーズ2（Supabase DB。タスク52〜）から再開**（フェーズ4=実装実行は未完了）。

## フェーズ2保留メモ
- 2026-12-01 20:50 フェーズ2のDB試験（run_test 行: 54・55.1〜55.4・56.1・57.1〜57.10）を `⏸ 保留` に変更した。理由: 社内SSLプロキシ（証明書期限切れ）で試験用DBへのTLS接続が不可。ユーザー判断で今回は実行しない。解消は pending-issues.md PENDING-001。以前記録された「実DBで全PASS」は今回再現確認できていないため、過去記録として出力欄に残した。
## フェーズ3完了メモ
- 2026-12-01 20:50 フェーズ3（共通インフラ。タスク59〜65）の実装・単体試験・レビューまで完了。単体試験（SupabaseErrorTranslator・SupabaseClientFactory・SnapshotMapper・json-reader・read-query）170件パス。統合試験（*.integration.test.ts 28件）は作成・レビュー済みだが、実行は保留（run_test 行は `⏸ 保留`。PENDING-001）。`npm run typecheck`・`npm run lint`・`npm test` はすべて終了コード0。**次はフェーズ4（閲覧ページ）から再開**（フェーズ4=実装実行は未完了）。

## フェーズ4完了メモ（閲覧ページ UC-001〜009。タスク66〜85）
- 2026-12-02 フェーズ4の実装・単体試験・ブラウザ試験・レビューまで完了。run_test を `⏸ 保留` にしたもの: 68.1（ViewerSyncService.start の成功系）と 84.1（bindHandlers の名前選択・自動スクロール）。理由: 取得済みデータが必要で、試験用Supabaseへ接続する統合試験（*.integration.browser.test.ts）でのみ検証できる。保留の解消は pending-issues.md PENDING-001。
- 統合試験（作成・レビュー済み・実行保留）: viewer-sync-service.integration.browser.test.ts 7件、handlers.integration.browser.test.ts 9件。
- ユーザー確認待ち: 閲覧ページの実機確認（testing/manual-test-plan.md の MT-005〜MT-012。タスクリストのマイルストーン M2a）。AIは実施していない。
- 次はフェーズ5（運営基盤）から再開。

## フェーズ5完了メモ（運営基盤: 認証・PIN付き実行・Undo・運営インフラ。タスク86〜101）
- 2026-12-02 フェーズ5の実装・単体試験・ブラウザ試験・レビュー・設計同期まで完了。非プログラム成果物（86・87・88・97）は実装・設計準拠レビューのみ（他は ➖ skip）。
- run_test を `⏸ 保留` にしたもの: 93.1〜93.10（SupabaseAdminCommandGateway）・94.1〜94.10（AdminSession）・95.1（AuthorizedCommandExecutor）・96.1〜96.6（AdminWorkspace）・99.1・100.1・101.1（Undo操作）。理由: 実RPC・実Realtimeを使う統合試験（*.integration.test.ts・*.integration.browser.test.ts）でしか検証できない部分があり、社内プロキシのため試験用Supabaseへ接続できない。解消は pending-issues.md PENDING-001。保留の各行には、実行できた範囲（実ブラウザ・実の通信失敗）の合格件数を記録した。
- 統合試験（作成・レビュー済み・実行保留）: gateway 28件・session 6件・executor 6件＋integration.browser 2件・workspace 9件・restore-round 5件・restore-slot-name 4件・restore-match-table 4件＝計64件。
- 実行した試験: unit 92件（管理系7ファイル）・browser 123件（管理系6ファイル）がすべてパス。全体は unit 881件（50ファイル）・browser 307件（17ファイル）。
- 親タスク完了チェック（セクション全体と実装の照合）: 89〜101の各親タスクで、設計の全publicメソッド・定数・型・不変条件を実装と1項目ずつ照合し、漏れなし（追加サブタスクなし）。
- 2026-12-02 再開時の照合: 前回の中断で、上記の親タスク完了チェックの記録行（`{親}::parent_check`）が工程チェック表に無かった。再開後に設計（object-design-admin-page-application.md・object-design-admin-page-infrastructure.md の各節全体と設計同期の節）と実装ファイルを改めて照合し、90・91・92・93・94・95・96・98・99・100・101 の11行を追加した（いずれも漏れなし）。あわせて、工程行の記録（ファイルの存在・試験件数 unit 92件／browser 123件／統合64件・skip/only/モック不使用）が実物と一致することを確認した。
- 設計同期（design-sync）: object-design-admin-page-application.md（7件）・object-design-admin-page-infrastructure.md（5件）に追記、program-structure.md に新規ファイル（admin-session-model.ts・pin-format.ts・admin-workspace-model.ts・admin-workspace-fetch.ts）と型名・試験の種別を反映。すべて軽微（1クラス以内）で、ユーザー事前承認指示に基づきAIが安全側で判断。
- 次はフェーズ6（運営ユースケースサービス）から再開。
## フェーズ7完了メモ（運営ページ プレゼンテーション。タスク113〜133）
- 2026-12-05 フェーズ7の実装・単体試験・実ブラウザ試験・レビュー・設計同期まで完了。非プログラム成果物（113・132・133）は実装・設計準拠レビューのみ（他は ➖ skip）。
- run_test を `⏸ 保留` にしたもの: 131.1（bindAdminHandlers）。理由: 保存の成功・取り消しの復元・他端末変更の反映・取込上書き・未保存確認の実動作は、試験用Supabaseに接続する統合試験（handlers.integration.browser.test.ts 16件）でしか検証できず、社内プロキシのため接続できない。解消は pending-issues.md PENDING-001。
- 実行した試験: 運営ページ unit 121件（7ファイル）・browser 489件（17ファイル）がすべてパス。全体は unit 1047件（61ファイル）・browser 907件（39ファイル）。typecheck・lint・build も終了コード0。
- ユーザー確認待ち: 運営ページの動作確認（testing/manual-test-plan.md の MT-017〜MT-019・MT-014・MT-015。タスクリストのマイルストーン M2b/M3/M4）。AIは実施していない。
- 親タスク完了チェック: 113〜133の各親タスクで設計（function-spec-admin-page.md・gui-design.md 2.6〜2.14・3.3）の全項目を実装と照合し、漏れなし。
- 設計同期（design-sync）: function-spec-admin-page.md に12件、program-structure.md に新規6ファイルを追記（すべて軽微。ユーザー事前承認指示によりAIが安全側で判断）。
- 次はフェーズ8（公開・検査・運用）から再開。

## フェーズ8完了メモ（公開・検査・運用。タスク134〜136）
- 2026-12-05 フェーズ8の実装・単体試験・レビュー・設計同期まで完了。タスクリストの全フェーズ（0〜8）が完了。**DB／統合試験の run_test 行は ⏸ 保留のまま（PENDING-001）。ユーザー確認待ち。**
- 実行した検証: npm run typecheck・lint・build・check:dist は終了コード0。unit 63ファイル1068件・browser 39ファイル907件パス。check:dist は実 dist で成功、混入を入れた複製で失敗（陽性）を確認。
- 設計同期: program-structure.md 9章・scripts 構成、infra-interface-design.md 2.7（禁止パターンを値の形で検出／実ブラウザ試験ジョブ追加）。すべて軽微、ユーザー事前承認指示によりAIが安全側で判断。
- 次は fs-impl-phase4 の後処理と fs-impl-phase5-final-check。Actions の実行確認はユーザーの push 後。
