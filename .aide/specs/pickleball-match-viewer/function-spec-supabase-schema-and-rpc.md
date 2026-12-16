# 関数仕様書: supabase-schema-and-rpc

> 本書は設計WFフェーズ8の関数部分の内側処理（object-designer-prompt.md, mode: phase8_function_spec, 対象成果物: supabase-schema-and-rpc）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 本成果物はSQL/PL/pgSQLの宣言的定義であり、クラス化部分はない（layered-architecture.md 確定判定: 関数構成）。テーブル・RLS・Realtime・マイグレーション方針の詳細は infra-interface-design.md（phase9）を正とし、本書はPostgreSQL関数（RPC・内部関数）の仕様を定める。両書の契約（引数・戻り値・エラーコード）は同一でなければならない。
> **変更WF 202612071524-team-mode-redesign（チーム制・トークン認可・開発者PIN・練習 v2）で全面的に更新した。** 実装の正は `supabase/migrations/20261210100000_team_mode.sql`（1ファイル・1トランザクション。節 A〜K）。旧版の記述（`private.check_pin`・`private.set_admin_pin`・`private.admin_pin`・`admin_verify_pin`・`p_pin` 引数の `admin_*`・`admin_replace_roster` ほか4本・練習会 `practice_sessions` と関連 RPC）は**廃止**した（廃止の一覧は「廃止した関数・テーブル」章）。0〜5章相当の本文に旧版の記述は残していない。
> 開発者PIN・運営PINの値は本書にもどのファイルにも書かない。

## 概要

- 対象プログラム成果物: supabase-schema-and-rpc（program-artifact-list.md #4）
- 設計モデル: 関数部分（PL/pgSQL関数・SQL定義の集合）
- 上流成果物（設計入力）: system-architecture.md（Supabaseバックエンド定義）、system-requirements.md 3.2・4章、tech-investigation/admin-pin-protection.md、gui-design.md（申し送り1〜5）、usecases（UC-011・012・014〜026・031〜035・038）。変更WF 202612071524 の差分設計（changes/202612071524-team-mode-redesign/ の delta-infra-interface.md・delta-design-db-migration.md・delta-design-team-auth.md・delta-design-practice-v2.md・delta-design-dev-page.md）
- 採用プラットフォーム規定構成: Supabase CLI の規約ディレクトリ `supabase/migrations/`・`supabase/config.toml`・`supabase/tests/`（pgTAP）。
- 設計時の考慮事項（仕様拡張の可能性）: 拡張はマイグレーションの追加で行う（既存マイグレーションは編集しない。前進のみでダウンマイグレーションは作らない）。互換方針: 変更WF 202612071524 は署名が変わるため**後方互換はない**（DB 適用から配信完了まで旧フロントは動かない。infra-interface-design.md 2.3・6章）。変更WF 202612111000 の `list_team_choices`（12本目）は追加のみの互換変更（DB 先行→画面公開）。

## 共通規約（全RPC）

- 実行主体・権限: すべての `public` の RPC は、運営用・ログイン・開発者用・練習の書き込み・`get_team`・`list_team_choices`・`get_practice_view`・`practice_get_state` が `SECURITY DEFINER`、`get_snapshot` のみ `SECURITY INVOKER`。いずれも `set search_path = ''`（スキーマ名を明示して関数ハイジャックを防ぐ）。`revoke all ... from public, anon, authenticated` のうえ、対象の RPC だけ `anon`・`authenticated` に `grant execute` する（`get_snapshot`・`get_team`・`list_team_choices`・`team_login`・`team_logout`・`admin_*` 11本・`dev_*` 6本・`practice_*` 12本・`get_practice_view`）。`private` スキーマの関数・テーブルは API に公開しない（`private` を公開スキーマ設定に含めない。`private` の関数には `anon`・`authenticated`・PUBLIC に実行権限を付けない）。**`teams`・練習の4テーブル・`private.team_pin`・`private.dev_pin`・`private.admin_token` は RLS 有効・ポリシーなし・anon／authenticated に権限なし**（直接の SELECT/INSERT/UPDATE/DELETE は不可。読み取りは `get_team`・`get_practice_view`・`practice_get_state` の SECURITY DEFINER 経由だけ）。
- 拡張関数の参照: `search_path` を空にするため、pgcrypto の `crypt`・`gen_salt`・`digest`・`gen_random_bytes` は `extensions.crypt` のように**スキーマ名つきで呼ぶ**（実装で確認済み。CI の `db-test`〔使い捨てのローカル Supabase〕で動作を検証）。
- 戻り値（エンベロープ）: すべての書き込み RPC・ログイン・開発者 RPC・`get_team`・`list_team_choices`・`get_practice_view`・`practice_get_state` は `jsonb` を返す。成功は `{"ok": true, ...}`、期待される失敗は `{"ok": false, "code": "...", ...}`。**例外（`raise`）は期待される失敗には使わない。** 理由: PL/pgSQLで例外を送出するとトランザクションがロールバックされ、PIN検証失敗時に記録した「失敗回数」も取り消されてしまい、総当たり対策が無効になるため（AI判断。重要）。想定外の異常のみ例外とする（クライアントは `UNEXPECTED`）。
- 失敗コード（`code`）:
  - 認可（運営）: `TOKEN_INVALID`（トークンが無い・不正・失効。**運営の書き込み RPC・`practice_get_state` すべて**）。ログイン `team_login` の失敗は `PIN_INVALID`（**`remaining_attempts` を含めない**。チームの不在・`private.team_pin` の行なし・PIN 誤りは同じ形）・`LOCKED`（`retry_after_seconds: int`。1〜60）・`VALIDATION`（`field: "teamId"`／`"pin"`、`INVALID_FORMAT`）。旧 `PIN_NOT_SET` は運営側では返さない（廃止）。
  - 認可（開発者）: `DEV_PIN_INVALID`（残り回数は返さない）・`DEV_LOCKED`（`retry_after_seconds: int`。1〜600）・`DEV_PIN_NOT_SET`。
  - `VALIDATION`（`issues: [{field, code, params?}]`。`code` は `REQUIRED`/`TOO_LONG`/`OUT_OF_RANGE`/`INVALID_CHAR`/`RESERVED_WORD`/`DUPLICATE`/`INVALID_FORMAT`。練習の人ごとの設定の検査だけ `UNKNOWN_MEMBER`/`SELF_REFERENCE`/`FIXED_PARTNER_CONFLICT` も使う。`field` はクライアントの欄名: 交流戦 `eventName`・`team1Name`・`team2Name`・`startTime`・`matchMinutes`・`courtCount`・`roster`・`matches`・`name`・`position`・`slots`・`scope`・`oldName`・`newName`・`previousAbsentFromRound`・`rosterAdded`・`rosterRemovedIndex`・`mode`・`teamId`・`pin`、開発者 `displayName`・`newPin`、練習 `member`・`id`・`gender`・`settings`・`matchups`・`round`・`playDate`・`roundNo`・`restNames`・`matches[i]`・`matches[i].court`・`matches[i].score`・`result`・`memberId`・`participation`・`participating`・`members[i]`）。
  - `NOT_FOUND`（イベント・枠・チームの `app_state` 行が無い。**他チームのイベントを指定した場合も `NOT_FOUND`**＝他チームの存在を示さない）、`SLOT_NOT_OPEN`、`NOT_REST_PLAYER`、`COURT_IN_USE`（`highest_used_court: "A"〜"F"`）、`ROUND_OUT_OF_RANGE`（`round_count: int`）、`NAME_ALREADY_IN_ROUND`（`name`・`rounds: int[]`）、`NAME_ABSENT_IN_ROUND`（`name`・`rounds: int[]`）、`ROSTER_FULL`（交流戦の `admin_rename_member` は `max: int`。練習の `practice_upsert_member` は付加情報なし）。
  - 開発者 RPC: `TEAM_NOT_FOUND`・`TEAM_ID_TAKEN`・`TEAM_ID_RESERVED`・`CONFIRM_MISMATCH`。練習: `DUPLICATE`（`practice_upsert_member` の同名。トップレベルの `code`）・`RESULT_OUT_OF_RANGE`（`practice_set_result`）。
  - 廃止: `PIN_NOT_SET`（運営）・`LIMIT_EXCEEDED`（練習会の件数上限）。
  - これらの付加情報は戻りの最上位のフィールド（infra-interface-design.md 1.2 と同一）。クライアントの `GatewayErrorCode`（object-design-admin-page-application.md）と1対1で対応する。
- 先頭手順:
  - **運営の書き込み RPC・`practice_get_state`**: 最初に `private.check_token(p_token)` を呼ぶ。`NULL` なら `{"ok": false, "code": "TOKEN_INVALID"}` を返し、以降の処理を行わない。戻り値のチームID（以降 `v_team`）を、**以降のすべての読み書きの範囲**にする。`event_id` を受ける RPC は `events.team_id = v_team` を検査し（`private.event_of_team` または `where id = … and team_id = v_team`）、不一致は `NOT_FOUND`。
  - **`team_login`**: 形式検査（`teamId`・`pin`）のあと `private.check_team_pin(p_team_id, p_pin)` を呼び、nullでなければその値をそのまま返す。
  - **`dev_*`**: 最初に `private.check_dev_pin(p_pin)`。nullでなければその値をそのまま返す。
  - `get_snapshot`・`get_team`・`list_team_choices`・`get_practice_view`: 認可なし（公開キー）。
- 原子性: 1つのRPC呼び出し＝1トランザクション。途中で失敗すれば何も書き込まない（UC-032・035）。**検査は書き込みの前にすべて終える**（`return` で返しても、先に書いた内容はコミットされるため）。
- 直列化（ロック順序。デッドロックを避けるため固定）: トークン検証は読み取りのみでロックしない。交流戦の運営 RPC（`admin_create_event`・`admin_set_mode`・`team_login`・`dev_*` を除く）は「トークン検証→対象イベントの `events` 行を `FOR UPDATE`→（`admin_set_current_event` のみ）`app_state` 行を更新」の順。**`practice_*`（`practice_get_state` を除く）と `admin_set_mode` は先頭でチームの `app_state` 行を `FOR UPDATE`**（`private.practice_lock`。`events`→`app_state` の順を逆にしない）。`team_login` はチームの `private.team_pin` 行、`dev_*` は `private.dev_pin` 行を `FOR UPDATE`（並列の総当たりで失敗回数を数え損なわない）。`dev_delete_team` は dev_pin 行→そのチームの `events` 行（`id` 昇順）→`app_state` 行の順に明示ロックしてから `teams` を削除する（cascade の暗黙ロックが運営 RPC の順序と逆にならないように）。`practice_get_state`・`get_practice_view` はロックを取らない。
- 冪等性: 同じ引数での再送は結果が変わらない（通信断後の再送に備える。UC-032）。`practice_*` は対象が無いとき `{"ok": true, "applied": false}`（`practice_revision` を増やさない）を返し、未送信キューを詰まらせない。
- 入力検証（二重防御。UC-033）: 名称は object-design-shared-logic-domain.md「共通の制約値」と同じ規則（文字数は `char_length`、禁止文字は制御・書式・行/段落区切りと `<`・`>`、参加者名は区切り文字 `・/,、` と予約語 `OPEN`（`upper(normalize(trim(x), NFKC))` で比較）を禁止）。数値の範囲も同じ。正規化（NFKC・空白畳み込み）はクライアントが行い、サーバーは検証のみ行う。練習の名前・チーム表示名は `private.name_issue(…, 20, 'team')` 相当（`REQUIRED`・`TOO_LONG`・`INVALID_CHAR`）で検査する。
- 版数（Realtime の通知源）: 交流戦のイベント変更は `events.revision`（`private.touch_event`）、現在イベント選択・モード変更・チーム表示名変更は `app_state.revision`、練習の書き込みは `app_state.practice_revision`。PIN・トークンを戻り値・エラー・ログに含めない（トークンの平文は `team_login` の成功応答に1回だけ現れる）。
- 命名規則（`check:dist` の禁止語との衝突回避）: PIN の引数は `p_pin`、新しい運営PINは `p_new_pin`、トークンは `p_token`。RPC 名・引数名・応答の項目名に `admin_pin`・`dev_pin`・`team_pin` などを含めない（`private.*` は対象外。`dev_reset_team_pin` は `dev_reset_operator_pin`）。

## 関数一覧

### private スキーマ（API 非公開）

| # | 関数名 | 区分 | 役割（1文） |
|---|---|---|---|
| 1 | `private.check_token` | 内部（新規） | 運営トークンを検証し、チームIDを返す（無効なら NULL） |
| 2 | `private.check_team_pin` | 内部（新規。旧 `check_pin` を置換） | チームの運営PINを検証し、失敗回数・ロックを更新する |
| 3 | `private.check_dev_pin` | 内部（新規） | 開発者PINを検証し、失敗回数・ロックを更新する |
| 4 | `private.set_team_pin` | 内部（新規） | チームの運営PINを平文から bcrypt 化して設定する（`dev_create_team`・`dev_reset_operator_pin` が呼ぶ） |
| 5 | `private.set_team_pin_hash` | 内部（新規。手動実行） | 運営PINのハッシュを直接設定する（SQL Editor。平文を受け取らない） |
| 6 | `private.set_dev_pin_hash` | 内部（新規。手動実行） | 開発者PINのハッシュを設定する（SQL Editor。平文を受け取らない） |
| 7 | `private.operator_pin_issue` | 内部（新規） | 運営PINの形式検査（8〜64文字・制御文字なし） |
| 8 | `private.event_of_team` | 内部（新規） | イベントが指定チームに属するか |
| 9 | `private.touch_event` | 内部（変更なし） | イベントの版数（revision）と更新日時を進める |
| 10 | `private.name_issue` | 内部（変更なし） | 名称の検証結果（問題コード）を返す |
| 11 | `private.match_table_issues` | 内部（変更なし） | `p_matches` を検証し、指摘の配列（上限50件）を返す |
| 12 | `private.roster_names_of_matches` | 内部（変更なし） | 検証済みの `p_matches` から名簿の名前を抽出する |
| 13 | `private.rewrite_roster` | 内部（変更なし） | 名簿の並びを受け取り、全削除→再挿入する（`team = 1 + i/50`・`position = i%50`） |
| 14 | `private.teams_id_immutable` | トリガー関数（新規） | `teams.id` の更新を拒否する（AC-109） |
| 15 | `private.app_state_event_same_team` | トリガー関数（新規） | `app_state.current_event_id` が同じチームのイベントであることを保証する |
| 16 | `private.practice_settings_issue` | 内部（新規） | 人ごとの練習設定の検査 |
| 17 | `private.practice_lock`・`practice_bump`・`practice_int` | 内部（新規） | 練習の直列化（`app_state` 行ロック）・版数 +1・JSON 整数の取り出し |
| 18 | `private.practice_standings`・`practice_day_rounds`・`practice_matchups` | 内部（新規） | 全期間の成績・ある日のラウンド一覧・対戦種類の許可/禁止の読み取り |

### public スキーマ

| # | 関数名 | 区分 | 認可 | 役割（1文） |
|---|---|---|---|---|
| 19 | `public.get_snapshot` | 読み取りRPC（署名変更） | 公開キー | チームのイベント・名簿・試合表を同一時点で整合して返す |
| 20 | `public.get_team` | 読み取りRPC（新規） | 公開キー | チームの存在確認と公開情報（表示名・モード・現在イベント・版数）を返す |
| 21 | `public.get_practice_view` | 読み取りRPC（新規） | 公開キー | 公開ページの練習の表示（名簿・今日の試合・全期間の成績）を返す |
| 22 | `public.practice_get_state` | 読み取りRPC（新規） | トークン | 運営の練習画面用の状態を返す |
| 23 | `public.team_login` | ログインRPC（新規。旧 `admin_verify_pin` を置換） | チームID＋運営PIN | PINを検証し、運営トークンを発行する |
| 24 | `public.team_logout` | ログインRPC（新規） | トークン | トークンを失効させる |
| 25 | `public.admin_create_event` | 運営RPC（署名変更） | トークン | イベントを作成する |
| 26 | `public.admin_set_current_event` | 運営RPC（署名変更） | トークン | 参加者向けの現在イベントを選択する |
| 27 | `public.admin_set_mode` | 運営RPC（新規） | トークン | 表示モード（練習／交流戦）を設定する |
| 28 | `public.admin_update_event_settings` | 運営RPC（署名変更） | トークン | イベント名・チーム名・試合設定を保存する |
| 29 | `public.admin_set_current_round` | 運営RPC（署名変更） | トークン | 現在ラウンドを設定する |
| 30 | `public.admin_assign_rest_player` | 運営RPC（署名変更） | トークン | OPEN枠に休憩者を割り当てる |
| 31 | `public.admin_import_match_table` | 運営RPC（署名変更） | トークン | 試合表の置換と名簿（欠席者を含む）の再作成を同一トランザクションで行う |
| 32 | `public.admin_open_slot_from_round` | 運営RPC（署名変更） | トークン | 起点の枠の名前を、そのラウンド以降の同名の枠すべてで OPEN にし、欠席者を記録する |
| 33 | `public.admin_restore_open_slots` | 運営RPC（署名変更） | トークン | OPEN 伝播の取り消し |
| 34 | `public.admin_rename_member` | 運営RPC（署名変更） | トークン | 範囲を指定して名前を変更し、名簿・欠席の記録も更新する |
| 35 | `public.admin_restore_rename_member` | 運営RPC（署名変更） | トークン | 名前変更の取り消し |
| 36 | `public.practice_upsert_member` ほか `practice_*` 書き込み11本 | 練習RPC（新規） | トークン | 練習の名簿・参加状態・対戦設定・ラウンド・結果を行単位で書く（一覧は「練習 v2」章） |
| 37 | `public.dev_login`・`dev_list_teams`・`dev_create_team`・`dev_rename_team`・`dev_reset_operator_pin`・`dev_delete_team` | 開発者RPC（新規） | 開発者PIN | チームの作成・表示名変更・運営PIN再設定・削除 |
| 38 | `public.list_team_choices` | 読み取りRPC（新規。変更WF 202612111000） | 公開キー | 運営ページのログイン画面の選択肢（チームIDと表示名だけ）を作成日時→ID の順で返す |

## 各関数の仕様

### 1. `private.check_token(p_token text) returns text`
- **役割**: 運営トークンの検証（AC-023〜030・AC-113）。`language sql`・`stable`。
- **処理**: `private.admin_token` を `token_hash = encode(extensions.digest(coalesce(p_token,''), 'sha256'), 'hex')` で主キー検索し、`team_id` を返す。無ければ `NULL`。**トークンの更新・延長はしない（有効期限なし）。**
- **副作用**: なし。**例外**: なし。**依存**: `pgcrypto`（`digest`）、`private.admin_token`。
- **テスト観点（pgTAP 11）**: 正トークン・別チームのトークン・NULL・空文字・ログアウト後・PIN 再設定後・チーム削除後。

### 2. `private.check_team_pin(p_team_id text, p_pin text) returns jsonb`
- **役割**: チームの運営PIN検証と総当たり対策（UR-021・UR-023・UC-012・UC-038）。旧 `private.check_pin` を置換。
- **引数**: `p_team_id`・`p_pin`（`NULL` や空文字は検証失敗として扱う。`NULL` で結果が `NULL` になる関数の性質を悪用させない）。
- **戻り値**: 成功なら `NULL`。失敗なら `{"ok": false, "code": "PIN_INVALID"}` または `{"ok": false, "code": "LOCKED", "retry_after_seconds": n}`（**`remaining_attempts` を含めない**。存在するチームと存在しないチームで応答の形を同じにするため）。
- **処理**: (1)`private.team_pin` の当該チームの行を `FOR UPDATE` で取得（同時実行を直列化し、並列リクエストで失敗回数のカウントを回避されないようにする）。**行が無い（チームが無い・PIN未設定）ときも bcrypt の計算を1回行って**から `PIN_INVALID` を返す（応答時間を揃え、チームの存在を時間差で知らせない。I-9）。(2)`locked_until > now()` なら `LOCKED`（`retry_after_seconds` は残り秒の切り上げ。ロック中は正しいPINでも拒否）。(3)`pin_hash = extensions.crypt(coalesce(p_pin,''), pin_hash)` なら `failed_count = 0` に更新して `NULL`。(4)不一致なら `failed_count + 1`。**5以上なら `locked_until = now() + 60秒`・`failed_count = 0` に更新して `LOCKED`（`retry_after_seconds = 60`）**、未満なら `PIN_INVALID`。
- **副作用**: `private.team_pin` の更新（失敗回数・ロック時刻・`updated_at`）。呼び出し元トランザクションがコミットされることで永続化されるため、失敗時も呼び出し元は例外を投げずに戻り値で返す。
- **例外**: なし（想定外のみ）。**依存**: `pgcrypto`（`crypt`・`gen_salt`）、`private.team_pin`。
- **テスト観点（pgTAP 02・11・実DB）**: 正PIN・誤PIN・4回失敗後の正PIN（カウントリセット）・5回失敗でロック・ロック中の正PIN拒否・60秒経過後の復帰・`NULL`・空文字・行なし・存在しないチーム（応答が誤PINと同形）・**ロックはチームごと**（別チームへ影響しない）。**ロック設定値は 5回／60秒（system-requirements.md 4.1）**。

### 3. `private.check_dev_pin(p_pin text) returns jsonb`
- **役割**: 開発者PINの検証。`check_team_pin` と同形。
- **戻り値**: 成功は `NULL`。失敗は `DEV_PIN_NOT_SET`（`private.dev_pin` に行が無い）・`DEV_LOCKED`（`retry_after_seconds`）・`DEV_PIN_INVALID`（残り回数は返さない）。
- **処理**: `private.dev_pin` の唯一の行（`id = true`）を `FOR UPDATE`。ロック中は拒否。ハッシュ一致で `failed_count = 0`。不一致で `+1`、**5回で `locked_until = now() + 600秒`（10分）・`failed_count = 0`** に更新して `DEV_LOCKED`。
- **副作用**: `private.dev_pin` の更新。**例外**: なし。**依存**: `pgcrypto`、`private.dev_pin`。
- **テスト観点（pgTAP 12）**: 行なし・誤PIN・5回でロック・ロック中の正PIN拒否・復帰・NULL・空文字。**匿名による失敗ロックの誘発（DoS）は仕様として受容する**（infra-interface-design.md 3章）。

### 4. `private.set_team_pin(p_team_id text, p_pin text) returns void`
- **役割**: チームの運営PINの設定・変更。`dev_create_team`・`dev_reset_operator_pin` から呼ぶ（平文を受けて bcrypt 化）。
- **引数**: `p_pin`（8〜64文字、制御文字なし。違反は `raise exception`〔errcode `22023`。メッセージに PIN を含めない〕。呼び出し元は事前に `operator_pin_issue` で `VALIDATION` を返すため通常は到達しない）。
- **処理**: `pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 10))`（bcrypt。コスト10は検証1回あたり約0.1秒でブルートフォースを遅くしつつ運営操作の遅延を許容範囲に保つ値。AI判断）で `private.team_pin` に `INSERT ... ON CONFLICT (team_id) DO UPDATE`。`failed_count = 0`・`locked_until = NULL`。
- **副作用**: `private.team_pin` の更新。**依存**: `pgcrypto`。**権限**: `anon`・`authenticated`・PUBLIC に付与しない。
- **テスト観点**: 7文字・65文字・制御文字の拒否、再設定でロック解除。

### 5. `private.set_team_pin_hash(p_team_id text, p_hash text) returns void`
- **役割**: 運営PINのハッシュを直接設定する（SQL だけの再設定用。**SQL Editor で開発者が手動実行**。PINもハッシュ入りのSQLもリポジトリに入れない。UR-022）。トークンの削除は呼び出し側が行う。
- **処理**: `p_hash` が bcrypt の形式（`^\$2[ay]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$`）でなければ値を含めずに `raise exception`（`22023`）。`private.team_pin` に upsert し、失敗回数・ロックをリセットする。
- **権限**: API に付与しない。**テスト観点**: 形式違反の拒否。

### 6. `private.set_dev_pin_hash(p_hash text) returns void`
- **役割**: 開発者PINのハッシュを設定する（**平文を受け取らない**。ロックの復旧にも使える）。投入は手元で `scripts/print-set-dev-pin-sql.mjs`（環境変数 `DEV_PIN_VALUE`）が `select private.set_dev_pin_hash('<ハッシュ>');` だけを標準出力へ出し、SQL Editor に貼って実行する（infra-interface-design.md 6章）。
- **処理**: 形式（`$2a$`・`$2y$`。`$2b$` は pgcrypto の `crypt` との互換が未確認のため受け付けない）を検査し、`private.dev_pin`（`id = true`）に upsert して失敗回数・ロックをリセット。
- **権限**: API に付与しない。**テスト観点**: 形式違反の拒否、再設定でロック解除。

### 7. `private.operator_pin_issue(p_pin text) returns text`
- **役割**: 運営PINの形式検査（`set_team_pin` と同じ条件。`VALIDATION` で返すために事前に使う）。`language sql`・`immutable`。
- **戻り値**: 問題なし→`NULL`、あり→`REQUIRED`（NULL・空）／`OUT_OF_RANGE`（8〜64文字外）／`INVALID_CHAR`（制御文字 U+0001〜001F・007F〜009F）。

### 8. `private.event_of_team(p_event_id uuid, p_team_id text) returns boolean`
- **役割**: イベントが指定チームに属するか（チーム越えの検査の共通化）。`language sql`・`stable`。

### 9. `private.touch_event(p_event_id uuid, p_matches_changed boolean) returns void`（変更なし）
- **役割**: Realtimeの通知源（revision方式）。`events.revision = revision + 1`、`updated_at = now()`、`p_matches_changed` が真なら `matches_updated_at = now()`。
- **副作用**: `events` の更新1行（Realtimeに1メッセージ）。**例外**: なし。**テスト観点**: 各運営RPCの成功時に revision が+1されること（失敗時は増えないこと）。

### 10. `private.name_issue(p_text text, p_max int, p_kind text) returns text`（変更なし）
- **役割**: 名称検証。`p_kind` は `'player'`・`'team'`・`'event'`。**戻り値**: 問題なし→`NULL`、あり→`REQUIRED`（空）/`TOO_LONG`/`INVALID_CHAR`/`RESERVED_WORD`（playerで `OPEN`）。`player` のみ区切り文字（`・`・`/`・`,`・`、`）を `INVALID_CHAR` とする。
- **処理**: `p_text IS NULL` または前後空白除去後が空なら `REQUIRED`、`char_length(p_text) > p_max` なら `TOO_LONG`、禁止文字（制御文字・書式文字・行/段落区切り・`<`・`>`）を含めば `INVALID_CHAR`。
- **副作用/例外**: なし（`IMMUTABLE`）。**テスト観点**: 境界（20/21文字）・絵文字（コードポイント数）・`＜`（全角）・`OPEN`の表記揺れ。
- **用途の追加**: チーム表示名（20文字・`'team'`）・練習の人の名前（20文字・`'team'`。同名判定は別に NFKC＋前後空白除去の完全一致）に使う。

### 11〜13. `private.match_table_issues`・`private.roster_names_of_matches`・`private.rewrite_roster`（変更なし）
- 仕様は「運営RPC」表の `admin_import_match_table`・`admin_rename_member` の項を参照（検証規則・名簿の並び規則は従来のまま）。

### 14〜15. トリガー関数
- `private.teams_id_immutable()`: `teams` の `before update` で `new.id <> old.id` なら `raise exception`（errcode `55000`）。チームIDは作成後に変更できない（AC-109）。
- `private.app_state_event_same_team()`: `app_state` の `before insert or update of current_event_id, team_id` で、`current_event_id` が同じ `team_id` の `events` に無ければ `raise exception`（errcode `23514`）。チーム越えの現在イベント選択を拒否する。

### 16〜18. 練習の補助関数（`private`）
- `practice_settings_issue(p_members jsonb, p_member_id uuid, p_settings jsonb) returns text`: 人ごとの設定の検査（`language plpgsql`・`stable`）。問題なし→NULL、あり→`INVALID_FORMAT`（形が不正・ペア種類が `MM`/`FF`/`MX` 以外・相手が uuid でない）／`UNKNOWN_MEMBER`（相手が名簿にいない）／`SELF_REFERENCE`（自分自身を指定）／`FIXED_PARTNER_CONFLICT`（固定ペアの相手を「ペアにしない」にも入れている）。`p_members` は名簿の人の id（uuid 文字列）の jsonb 配列。
- `practice_lock(p_team_id text) returns boolean`: チームの `app_state` 行を `FOR UPDATE`。行が無ければ false（呼び出し元は `NOT_FOUND`）。`practice_bump(p_team_id text) returns bigint`: `practice_revision + 1`・`updated_at = now()` して新しい値を返す。`practice_int(p_value jsonb) returns int`: JSON の整数（小数点・指数なし。9桁まで）を int にする。整数でなければ NULL（`immutable`）。
- `practice_standings(p_team_id text) returns jsonb`: 全期間の成績。**結果あり＝`score1 is not null` の試合だけ**を数える。同点（0対0 を含む）は引き分け（勝敗に数えず、得点・失点には含める）。要素は `{name, wins, losses, draws, points_for, points_against}`。並びは勝数↓→得失点差↓→名前。名前の集計は完全一致。`practice_day_rounds(p_team_id text, p_date date, p_with_ids boolean) returns jsonb`: ある日のラウンド一覧（`round_no` 昇順。要素は `{round_no, court_count, rest_names, matches[{(id,) court, p1a, p1b, p2a, p2b, score1, score2}]}`。試合は `court_no` 昇順。`p_with_ids` が真なら試合に `id` を含める＝運営用）。`practice_matchups(p_team_id text) returns jsonb`: 対戦種類の許可/禁止（6キー。行が無ければ全て true）。

### 19. `public.get_snapshot(p_team_id text, p_event_id uuid default null) returns jsonb`（署名変更。旧 `get_snapshot(uuid)` は `drop function` 済み）
- **役割**: 閲覧・運営の整合した読み取り（`EventRepository.loadCurrent(team)/loadById(team, id)`・`MatchTableRepository.findByEventId(team, id)` が使用）。
- **権限**: `SECURITY INVOKER`（呼び出し元の権限＝公開キーでRLSのSELECTポリシーが適用される。書き込み権限を持たない）、`STABLE`、`set search_path = ''`。
- **戻り値**: `{ "api_version": 1, "team_id": text, "current_event_id": uuid|null, "event": {...}|null, "roster": {"team1": [...], "team2": [...], "members": [...], "absent": [{"name": ..., "from_round": ...}]}, "matches": [...] }`。契約の詳細は infra-interface-design.md 2.5。`team_id` は本変更で追加（`api_version` は 1 のまま。追加は互換）。`members` は名簿全体の保存順（team 昇順→position 昇順）、`absent` は `absent_from_round` が NULL でない行。`p_event_id` が null ならそのチームの現在イベント（`app_state.current_event_id` を `team_id = p_team_id` で引く）。**指定されたイベントがそのチームに属さない場合・該当なしは `event: null`**（`roster`・`matches` も空）。`current_event_id` はそのチームの `app_state` の値。
- **処理**: 単一のSQL文（CTE）で `events`（`team_id = p_team_id`）・`roster_members`・`matches` を読む（同一スナップショットで整合）。
- **副作用**: なし。**例外**: なし。**テスト観点（pgTAP 03・11）**: 現在イベント未選択、試合表なし、名簿なし、整列順（名簿は登録順、試合はラウンド・コート順）、公開キーで呼べること、**別チームのイベントIDを指定すると `event: null`**、チームごとに現在イベントが別。

### 20. `public.get_team(p_team_id text) returns jsonb`（新規）
- **役割**: チームの存在確認と公開情報（`SupabaseTeamReader.find`）。`teams` には anon の権限を付けないため `SECURITY DEFINER`・`STABLE`（`language sql`）。
- **戻り値**: `{"ok": true, "team": null | {"id", "display_name", "mode": "practice"|"match"|null, "current_event_id": uuid|null, "revision": n, "practice_revision": n}}`。存在しないチームは `team: null`（エラーにしない）。`revision`・`practice_revision` は `app_state` の値（行が無ければ 1）。**引数の形式検査は行わない**（不正な形式は存在しない扱いで `team: null`。呼び出し側は形式検証済みの `TeamId` だけを渡す）。チーム一覧を返す RPC は作らない（D-T14）。
- **テスト観点（pgTAP 10）**: 存在・不存在・不正な形式・`mode` が NULL・anon から `teams` を直接 SELECT できない。

### 21〜22. `public.get_practice_view(p_team_id text)`・`public.practice_get_state(p_token text)`（新規）
- 仕様は「練習 v2」章を参照。

### 23. `public.team_login(p_team_id text, p_pin text) returns jsonb`（新規。旧 `admin_verify_pin` を置換）
- **役割**: チームの運営ログイン。成功でトークンを発行する。`SECURITY DEFINER`。
- **検査の順**: (1)`p_team_id` が NULL または `^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$` に合わない → `VALIDATION`（`field: "teamId"`・`INVALID_FORMAT`）。(2)`p_pin` が NULL または 1〜64文字外 → `VALIDATION`（`field: "pin"`・`INVALID_FORMAT`。長すぎる入力で bcrypt を重くさせない。短い誤PINは (3) で `PIN_INVALID`）。(3)`private.check_team_pin` が非 NULL ならそれを返す（`PIN_INVALID`・`LOCKED`）。
- **成功時**: `extensions.gen_random_bytes(32)` を16進にしたトークンを作り、**SHA-256 のハッシュだけ**を `private.admin_token (token_hash, team_id)` に挿入する。戻り値は `{"ok": true, "token": <平文>, "team_id", "display_name", "mode"}`（平文のトークンはこの応答だけ）。
- **副作用**: `private.team_pin` の更新（失敗回数）、`private.admin_token` の挿入。トークンは**有効期限なし**。ログアウト・運営PIN再設定・チーム削除で消える。
- **テスト観点（pgTAP 11）**: 正PIN・誤PIN・不存在チーム（誤PINと同形）・形式違反・5回でロック・別チームのトークンで別チームの操作ができない。

### 24. `public.team_logout(p_token text) returns jsonb`（新規）
- **処理**: SHA-256 のハッシュが一致する `private.admin_token` の行を削除する。無くても `{"ok": true}`（冪等）。**副作用**: `admin_token` の削除。

### 25〜35. 運営RPC（交流戦。共通: `SECURITY DEFINER`・先頭で `check_token`・戻りはエンベロープ・**第1引数は `p_token text`**）

| RPC | 引数（`p_token` は先頭） | 検証（失敗は `VALIDATION`/他コード） | 書き込み | 成功時の戻り（`ok:true` に追加） |
|---|---|---|---|---|
| `admin_create_event` | `p_event_id uuid`、`p_name text` | イベント名（1〜40）。`p_event_id` が NULL は `raise exception`（`22004`＝想定外）。**同じ `p_event_id` が既存で、トークンのチームのイベントなら何もせず成功（冪等。名前は上書きしない）。別チームの既存IDなら `NOT_FOUND`** | `events` に1行（`team_id` はトークンのチーム。名前・既定設定: 19:25・8分・6面・チーム名「チームA」「チームB」・現在ラウンド0・revision=1）。現在イベントは変えない | `event_id` |
| `admin_set_current_event` | `p_event_id uuid` | イベントがトークンのチームに存在（`NOT_FOUND`。NULL も `NOT_FOUND`） | `app_state.current_event_id`（チームの行）・**`app_state.revision` +1**・`updated_at`。`events.revision` は変えない | なし |
| `admin_set_mode`（新規） | `p_mode text`（`'practice'`／`'match'`） | `p_mode` が NULL または2値以外 → `VALIDATION`（`field: "mode"`・`INVALID_FORMAT`）。チームの `app_state` 行が無ければ `NOT_FOUND` | 先頭で `app_state` 行を `FOR UPDATE`。**同値の再送は何も書かず成功**（冪等。revision も進めない）。異なれば `app_state.mode`・`revision` +1・`updated_at`（公開ページの表示が切り替わる。AC-123） | `mode` |
| `admin_update_event_settings` | `p_event_id uuid`、`p_name text`、`p_team1_name text`、`p_team2_name text`、`p_start_time text`（`HH:MM`）、`p_match_minutes int`、`p_court_count int` | 判定順: トークン→イベントがチームに属さない `NOT_FOUND`→名前（1〜40）、チーム名（各1〜20）、開始時刻（NULL/空は `REQUIRED`、`^([01][0-9]\|2[0-3]):[0-5][0-9]$` 以外は `INVALID_FORMAT`）、試合の長さ（1〜60）、コート数（1〜6。範囲外は `OUT_OF_RANGE`・`params {min,max}`）。**全欄の問題を `issues` にまとめて返す**（並びは `eventName`→`team1Name`→`team2Name`→`startTime`→`matchMinutes`→`courtCount`）。使用中コートがコート数を超えるなら `COURT_IN_USE` | `events` の該当列。`touch_event(false)` | なし |
| `admin_set_current_round` | `p_event_id uuid`、`p_round int` | イベントがチームに属する（`NOT_FOUND`）。`0 ≤ p_round ≤ events.round_count`（`ROUND_OUT_OF_RANGE`＋`round_count`） | `events.current_round`。`touch_event(false)` | なし |
| `admin_assign_rest_player` | `p_event_id uuid`、`p_round`、`p_court`、`p_position`、`p_name text` | イベントがチームに属する・枠が無ければ `NOT_FOUND`。位置0〜3外は `VALIDATION`（`field: "position"`）。**枠が既に `p_name` なら成功（冪等。revision を進めない）**。枠がOPENでなければ `SLOT_NOT_OPEN`。`p_name` が名簿に無い、そのラウンドの他の枠に既にある、または**欠席者（`roster_members.absent_from_round` が `p_round` 以下）**なら `NOT_REST_PLAYER` | 該当列に `p_name`。`touch_event(true)` | なし |
| `admin_import_match_table` | `p_event_id uuid`、`p_matches jsonb`（`[{round, court, slots:[s1,s2,s3,s4]}]`、各 `s` は文字列またはnull=OPEN）、`p_roster jsonb default null`（`{members: text[], absent: [{name, from_round}]}`。指定なし＝SQL の NULL・JSON の null・省略は同じ扱い） | イベントがチームに属する（`NOT_FOUND`）。`private.match_table_issues`（配列は1〜180件。`round` は1〜30の整数、`court` は `A`〜`F` かつイベントのコート数以内、同一ラウンドで `court` 重複なし、ラウンドは1から欠番なし、`slots` は長さ4・名前は player 規則。違反は `VALIDATION`・`field: "matches"`・指摘は最大50件）。名簿: 指定なしなら `private.roster_names_of_matches` で抽出し100名超は `VALIDATION`（`field: "roster"`・`TOO_LONG`・`params: {max: 100, count}`）。指定ありなら `members`（0〜100件。100超は名前を1件ずつ検証せず `TOO_LONG`・各名前 player 規則・重複なし）と `absent`（`name` は members に含まれ重複なし・`from_round` は 1〜30 の整数。違反は `DUPLICATE`・`INVALID_FORMAT`・名前の指摘コード）を検証（オブジェクトでない・`members` が配列でないは `INVALID_FORMAT`）。失敗時は何も書かない | `matches` を全削除→挿入、`events.round_count`・`current_round`（超過なら0）を更新、`roster_members` を全削除→ `members` の i 番目を `team = 1 + i/50`・`position = i%50` で挿入し `absent` の名前の行に `absent_from_round` を設定、**`events` の UPDATE は1回だけ**（通知が2回出ない）、`touch_event(true)` | `round_count`、`current_round_reset: boolean`、`roster_count: int` |
| `admin_open_slot_from_round` | `p_event_id uuid`、`p_round`、`p_court`、`p_position` | イベントがチームに属する（`NOT_FOUND`）、位置0〜3（`VALIDATION`・`field: "position"`）、試合が無ければ `NOT_FOUND`。起点の枠が既に OPEN なら何も書かず `{"ok": true, "name": null, "slots": [], "previous_absent_from_round": null}`（revision も進めない） | 起点の名前 N の `absent_from_round`（`previous`）を取り、`round >= p_round` の全試合の全枠のうち名前が N の枠を NULL に（別の人に置き換え済みの枠・OPEN の枠・起点より前は対象外）、N の名簿行の `absent_from_round = least(coalesce(previous, p_round), p_round)`、`touch_event(true)`。1トランザクション | `name`、`slots`（`[{round, court, position}]`。起点を含む。ラウンド・コート・位置の昇順）、`previous_absent_from_round`。**再送後の状態は冪等だが戻り値は初回と同じにならない**（結果不明のときは再送せず再読み込み） |
| `admin_restore_open_slots` | `p_event_id uuid`、`p_name text`、`p_slots jsonb`（`[{round, court, position}]`・0〜720件）、`p_previous_absent_from_round int`（NULL または 1〜30） | `p_name` は player 規則（`VALIDATION`・`field: "name"`）、`p_slots`（配列でない・NULL は `INVALID_FORMAT`、721件以上は `TOO_LONG`〔`params.max = 720`〕、要素の不正は `INVALID_FORMAT`〔`params.index`〕。`field: "slots"`）、`p_previous_absent_from_round`（`field: "previousAbsentFromRound"`） | 各枠: OPEN なら `p_name` に戻して restored、すでに `p_name` なら restored（冪等）、別の名前が入っている・枠が無いなら変更せず skipped。名簿の `p_name` の行の `absent_from_round` を `p_previous_absent_from_round` に戻す（NULL なら記録を消す。行が無ければ何もしない）。`touch_event(true)`。1トランザクション | `restored_count`、`skipped_count` |
| `admin_rename_member` | `p_event_id uuid`、`p_round int`、`p_court text`、`p_position int`（0〜3。起点の枠）、`p_name text`（新しい名前）、`p_scope text`（`SLOT`・`FROM_ROUND`・`ALL`） | 判定順: トークン→イベントがチームに属さない `NOT_FOUND`→範囲が3値以外 `VALIDATION`（`field: "scope"`・`INVALID_FORMAT`）→位置0〜3→名前（player 規則・`field: "name"`）→試合なし `NOT_FOUND`→変更なし（`v_old = p_name`）→衝突（`FROM_ROUND`・`ALL` のみ。新しい名前が対象のラウンドの変更する枠以外にいる＝`NAME_ALREADY_IN_ROUND`、名簿で対象のラウンドに欠席＝`NAME_ABSENT_IN_ROUND`。`rounds` は昇順）→名簿上限（名簿が空でなく、除外後の人数＋追加が100超＝`ROSTER_FULL`〔`max: 100`〕。`SLOT` でも判定）。**書き込みの前にすべての判定を終える**。旧名は起点の枠の現在の名前（起点が OPEN なら範囲に関わらず `SLOT`）。変更なしは何も書かず `name: null`・`slots: []`（revision も進めない） | 該当の枠を `p_name` に更新（`SLOT`＝起点1枠／`FROM_ROUND`＝`round >= p_round` の旧名の枠すべて／`ALL`＝旧名の枠すべて）。名簿（空でないとき）: 新しい名前が無ければ末尾へ追加／`FROM_ROUND` は旧名の `absent_from_round = least(coalesce(更新前, p_round), p_round)`／`ALL` は旧名を外して詰める。並びに変更があれば `private.rewrite_roster` で全削除→再挿入。`touch_event(true)`。1トランザクション | `name`（旧名）、`new_name`、`scope`（有効な範囲）、`slots`（`[{round, court, position}]`。昇順。起点を含む）、`previous_absent_from_round`、`roster_added`、`roster_removed_index`（旧名を外した通し番号）、`absent_recorded` |
| `admin_restore_rename_member` | `p_event_id uuid`、`p_old_name text`、`p_new_name text`、`p_slots jsonb`（0〜720件）、`p_scope text`、`p_previous_absent_from_round int`（NULL または 1〜30）、`p_roster_added boolean`、`p_roster_removed_index int`（NULL または 0〜99） | 名前2つは player 規則かつ同じ値は `DUPLICATE`（`field: "oldName"`・`"newName"`）、`p_slots` の件数・形式（`field: "slots"`）、範囲・真偽値・範囲外の数（`field: "scope"`・`"rosterAdded"`・`"previousAbsentFromRound"`・`"rosterRemovedIndex"`）。検証は書き込みの前に終える | 各枠: 現在が `p_new_name` なら `p_old_name` へ戻して restored、すでに `p_old_name` なら restored（冪等）、それ以外は変更せず skipped。名簿（並びを1つ作って最後に1回だけ再配置）: ①`p_roster_added` が真で `p_new_name` が名簿にあり全試合のどの枠にも残っていなければ外す ②`p_roster_removed_index` があり `p_old_name` が名簿に無ければ `min(指定位置, 現在の人数)` へ挿入（欠席の記録は `p_previous_absent_from_round`。人数が100なら挿入せず `roster_restored = false`）③`FROM_ROUND` で除外が無く旧名が名簿にあれば欠席の記録を戻す。`touch_event(true)`。1トランザクション | `restored_count`、`skipped_count`、`roster_restored` |

- **副作用（共通）**: 上記の書き込み。成功時のみ版数（`events.revision` または `app_state.revision`）が進みRealtimeに1メッセージが流れる。失敗時（エンベロープで `ok:false`）は何も書き込まない。
- **例外（共通）**: 想定外の異常（型不一致で引数が受け取れない等。PostgRESTがHTTP 400を返す）のみ。クライアントは `UNEXPECTED` として扱う。
- **チーム越えの拒否**: すべての `event_id` を受ける RPC は、トークンのチームのイベントだけを操作する（他チームのイベントは `NOT_FOUND`）。`admin_*` が `team_id` を引数に取ることはない（トークンから決まる）。
- **依存**: `private.check_token`・`private.touch_event`・`private.name_issue`・`private.match_table_issues`・`private.roster_names_of_matches`・`private.rewrite_roster`・`private.event_of_team`、テーブル（`events`・`roster_members`・`matches`・`app_state`）。
- **既知の残件**: `admin_set_current_round` ほか一部の `admin_*` は `touch_event` の前後で `events` を2回 UPDATE する箇所が残る（PENDING-042。`admin_import_match_table` は1回）。
- **テスト観点（pgTAP・実DB。許可と拒否の両方）**: (a)公開キー相当のロール（`anon`）で全テーブルに INSERT/UPDATE/DELETE が拒否される（UC-038）。(b)トークンなし・不正トークン・**別チームのトークン**で全運営RPCが `TOKEN_INVALID` または `NOT_FOUND` を返し何も書き込まない。(c)正トークンで各RPCが成功し、revisionが+1される。(d)`admin_import_match_table` の途中失敗で旧データが残る（原子性）、同じ試合表を2回送って結果が同じ（冪等）。(e)競合: 先に割り当てた枠への割当が `SLOT_NOT_OPEN`。(f)`anon` が `private` スキーマの関数・テーブルに到達できない。(g)別チームのイベントIDでの操作が `NOT_FOUND`（チーム分離。pgTAP 11）。

### 36. 開発者RPC（`dev_*`。第1引数 `p_pin`＝開発者PIN。毎回検証。トークンなし。`SECURITY DEFINER`）

| RPC | 引数 | 検証・処理 | 成功時の戻り（`ok:true` に追加） |
|---|---|---|---|
| `dev_login` | `p_pin text` | `check_dev_pin` のみ（状態を持たない） | なし |
| `dev_list_teams` | `p_pin text` | チームの一覧（`created_at`・`id` の昇順。ページネーションなし。モードは含めない） | `teams: [{id, display_name, created_at}]` |
| `dev_create_team` | `p_pin text`、`p_team_id text`、`p_display_name text`、`p_new_pin text` | 検査の順: チームID（形式 `^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$` 不一致・NULL は `VALIDATION`〔`field: "teamId"`・`INVALID_FORMAT`〕→予約語34語は `TEAM_ID_RESERVED`→既存は `TEAM_ID_TAKEN`）→表示名（`name_issue(…, 20, 'team')`。`VALIDATION`・`field: "displayName"`）→運営PIN（`operator_pin_issue`。`VALIDATION`・`field: "newPin"`）。**`teams`・`app_state`（`mode` は NULL）・`private.team_pin` を1トランザクションで作る** | `team_id` |
| `dev_rename_team` | `p_pin text`、`p_team_id text`、`p_display_name text` | 不存在は `TEAM_NOT_FOUND`。表示名の検査（`field: "displayName"`）。**`app_state` 行を先に `FOR UPDATE`**（`admin_set_mode` と同じ順序）。`teams.display_name` を更新し **`app_state.revision` +1**（公開ページが取得し直す）。IDの変更操作は存在しない | なし |
| `dev_reset_operator_pin` | `p_pin text`、`p_team_id text`、`p_new_pin text` | 不存在は `TEAM_NOT_FOUND`。`operator_pin_issue`（`field: "newPin"`）。`set_team_pin`（失敗回数・ロックをリセット）し、**そのチームの全トークンを削除**（各運営端末は次の RPC で `TOKEN_INVALID`） | なし |
| `dev_delete_team` | `p_pin text`、`p_team_id text`、`p_confirm_team_id text` | `p_confirm_team_id` が `p_team_id` と一致しなければ `CONFIRM_MISMATCH`（何も削除しない）。不存在は `TEAM_NOT_FOUND`。**`events` 行（`id` 昇順）→`app_state` 行の順に明示ロック**してから `teams` を削除（cascade: `events`→`matches`・`roster_members`、`app_state`、練習の4テーブル、`private.team_pin`・`private.admin_token`） | なし |

- **共通**: 失敗は `check_dev_pin` の失敗コード（`DEV_PIN_INVALID`・`DEV_LOCKED`・`DEV_PIN_NOT_SET`）または上表。応答・例外に入力値（PIN・チームID以外のパラメータ）を含めない。**運営トークンでは `dev_*` を呼べない**（認可が別。トークンを渡す引数がない）。
- **テスト観点（pgTAP 12）**: 各 RPC の PIN 検証（誤・ロック・行なし）、作成の検査順、予約語34語、重複、削除の確認文字列の不一致、削除の cascade（他チームのデータが残る）、PIN 再設定でトークンが消える・ロックが解除される、権限（anon が実行可能・`private` は不可）。

### 37b. `public.list_team_choices() returns jsonb`（新規。変更WF 202612111000）
- **役割**: 運営ページのログイン画面の選択肢（チームIDと表示名の一覧。`SupabaseTeamChoiceReader.list`）。`teams` には anon の権限を付けないため `SECURITY DEFINER`（`get_team` と同じ作り）。
- **署名・属性**: 引数なし。`language sql`・`stable`・`security definer`・`set search_path = ''`。実行権限は `revoke all … from public, anon, authenticated` のうえ `grant execute … to anon, authenticated`。認可なし（公開キー）。
- **戻り値**: `{"ok": true, "teams": [ {"id": text, "display_name": text} ]}`。並びは `created_at` の昇順、同じなら `id` の昇順。チームが0件なら `teams` は `[]`（null にしない。`coalesce`）。`created_at` は並べ替えにだけ使い応答に含めない。PIN・ハッシュ・ログインの鍵・失敗回数・ロック・モード・イベント・練習のデータは含めない。失敗の業務コードはない。
- **副作用**: なし（読み取り専用）。**適用**: 12本目のマイグレーション `20261211100000_list_team_choices.sql`（追加のみ・1ファイル・1トランザクション）。公開の順序は DB 先行→画面公開（旧画面はこの関数を呼ばないので DB 先行でも動く）。
- **テスト観点（pgTAP 14）**: 上記 pgTAP 表の `14_team_choices.test.sql`（18 tests）。

## 練習 v2（チーム別・行単位。変更WF 202612071524）

> 旧「練習機能の追加（変更WF 202612051511-practice-pairing）」の章（`practice_sessions`・`private.practice_payload_issue`・`list_practice_sessions`・`get_practice_session`・`get_practice_records`・`admin_upload_practice_session`・`admin_delete_practice_session`・約70件の pgTAP `09_rpc_practice_sessions`）は**廃止**した。マイグレーション `20261210100000_team_mode.sql` の節 I で `drop function`・`drop table` 済み（A 節の前提検査で `practice_sessions` に行があれば移行を中断する）。契約は infra-interface-design.md「チーム制・練習 v2 の反映」1〜4章と同一。

### テーブル（`public`。RLS 有効・ポリシーなし・anon／authenticated に権限なし）
- `practice_members`: 主キー `(team_id, id)`・`id uuid`・`name`（1〜20）・`gender char(1)`（`M`/`F`/`U`）・`participating boolean`（既定 false）・`settings jsonb`（既定: 3種すべて許可・相手指定なし・`fixed_partner` null）・`position int`（0〜99）。一意 `(team_id, name)`。`team_id` は `teams(id)` へ `on delete cascade`。
- `practice_settings`: `team_id`（主キー）・`matchups jsonb`（6キー `MM_MM`・`FF_FF`・`MX_MX`・`MM_FF`・`MM_MX`・`FF_MX`。既定は全て true）・`updated_at`。
- `practice_rounds`: 主キー `(team_id, play_date, round_no)`・`round_no` 1〜200・`court_count` 1〜25・`rest_names text[]`（≤100）・`created_at`。
- `practice_matches`: 主キー `(team_id, id)`・`(team_id, play_date, round_no)` で `practice_rounds` に外部キー（cascade）・`court_no`（1〜25。一意 `(team_id, play_date, round_no, court_no)`）・`p1a`・`p1b`・`p2a`・`p2b`（名前のスナップショット）・`score1`・`score2 smallint`（CHECK: 両方 NULL か、両方 0〜30）。索引 `practice_matches_order_idx(team_id, play_date, round_no)`。
- 名簿の上限100名は RPC 内で検査する。**練習の名簿を直接読み書きする経路はない**（RPC 経由のみ）。

### 書き込みRPC（11本。`SECURITY DEFINER`・先頭で `check_token`・直後に `practice_lock`〔チームの `app_state` 行を `FOR UPDATE`。行が無ければ `NOT_FOUND`〕）
成功時は `practice_bump` で `practice_revision` を +1 し、戻りに `practice_revision`（更新後の版数）を含める（`applied: false` のときは含めない）。

| RPC | 引数（`p_token` は先頭） | 検証・処理 | 成功時の戻り（`ok:true` に追加） |
|---|---|---|---|
| `practice_upsert_member` | `p_member jsonb`（`id` uuid・`name` 1〜20・`gender` `M`/`F`/`U`・`position` 0〜99・`settings` 任意） | 形式（`VALIDATION`。`member`・`id`・`name`・`gender`・`position`）→**同名（NFKC＋前後空白除去の完全一致）は `DUPLICATE`**→新規で100名なら `ROSTER_FULL`→新規で `settings` 指定ありなら `practice_settings_issue`（`field: "settings"`）。**書き込みの前に済ませる**。新規は `participating = false`・`settings` 既定。既存の人は `name`・`gender`・`position` だけ更新し、`participating`・`settings` は変えない。**改名のときは同じトランザクションで、そのチームの `practice_matches` の4名と `practice_rounds.rest_names` の旧名を新名へ更新** | `practice_revision` |
| `practice_import_members` | `p_members jsonb`（最大100件。要素は `{id, name, gender, position?}`） | 配列でない・100件超は `VALIDATION`（`field: "members"`・`OUT_OF_RANGE`）。**先にすべての要素を検査**（1件でも不正なら何も書かない。`members[i]`・`members[i].name`・`members[i].position`）。名簿に無い名前（または `id`）だけ `participating = false` で追加。すでにいる人（`id` または名前の完全一致）は変更せず `unchanged`。100名超は追加せず `skipped`（AC-135） | `practice_revision`、`added`、`skipped`、`unchanged` |
| `practice_delete_member` | `p_member_id uuid` | NULL は `VALIDATION`（`memberId`）。行ごと削除（**試合の4名の名前は残る＝スナップショット**）。無ければ `applied: false` | `applied`、（削除時）`practice_revision` |
| `practice_set_participation` | `p_member_id uuid`、`p_participating boolean` | NULL は `VALIDATION`（`participation`）。人が無ければ `applied: false` | `applied`、（更新時）`practice_revision` |
| `practice_set_all_participation` | `p_participating boolean` | NULL は `VALIDATION`（`participating`）。状態が変わる人だけ更新。`practice_revision` は **1だけ**増える（AC-144） | `changed`（参加状態が変わった人数）、`practice_revision` |
| `practice_set_matchups` | `p_matchups jsonb` | 6キーちょうど・各値が真偽値でなければ `VALIDATION`（`field: "matchups"`・`INVALID_FORMAT`）。`practice_settings` を upsert | `practice_revision` |
| `practice_set_member_settings` | `p_member_id uuid`、`p_settings jsonb` | NULL は `VALIDATION`（`memberId`）。人が無ければ `applied: false`。`practice_settings_issue`（`field: "settings"`）。不参加の人の設定も保持する（AC-122） | `applied`、（更新時）`practice_revision` |
| `practice_save_round` | `p_round jsonb`（snake_case: `play_date` `YYYY-MM-DD`・`round_no` 1〜200・`court_count` 1〜25・`rest_names`（≤100・各名前 `name_issue(…,20,'team')`）・`matches`〔`id` uuid・`court` 1〜`court_count`・`p1a`・`p1b`・`p2a`・`p2b`・`score1`・`score2`。件数 ≤ `court_count`。`id`・`court` の重複は `DUPLICATE`。点数は両方 null か両方 0〜30〕） | **`play_date` は今日（JST）の7日前〜翌日**（`(now() at time zone 'Asia/Tokyo')::date`。範囲外は `OUT_OF_RANGE`、形式・実在しない日付は `INVALID_FORMAT`。端末の時計のずれと未送信キューの再送を許容）。検査は全件を `issues` に集めて返す。**同じ `(play_date, round_no)` があればそのラウンドの試合を置き換える**（同じ `id` の試合が別ラウンドにあれば後勝ちで消す。作り直した試合は結果なしに戻る）。保存後、チームの総試合数が **10000を超えたら古い試合（`play_date`→`round_no`→`court_no` 昇順）から削除**し、試合が0件になったラウンド（保存したラウンドを除く）も同じトランザクションで削除する | `practice_revision` |
| `practice_set_result` | `p_match_id uuid`、`p_score1 smallint`、`p_score2 smallint` | いずれか NULL は `VALIDATION`（`result`・`REQUIRED`）。0〜30外は **`RESULT_OUT_OF_RANGE`**。試合が無ければ `applied: false`（`NOT_FOUND` は返さない） | `applied`、（更新時）`practice_revision` |
| `practice_clear_result` | `p_match_id uuid` | NULL は `VALIDATION`（`matchId`）。結果を NULL に戻す。試合が無ければ `applied: false`（結果なしの試合への再送は成功） | `applied`、（更新時）`practice_revision` |
| `practice_clear_all` | なし | そのチームの `practice_rounds` を全削除（試合は cascade）。**名簿・対戦設定・参加状態は残す**（AC-130） | `practice_revision` |

- 冪等性・後勝ち: 同じ引数の再送は同じ結果（対象が消えていれば `applied: false`）。同じ試合・同じ人への保存は、後から保存した内容が残る（行単位の上書き）。`applied: false` はクライアントのキューから取り除かれる（詰まり防止）。
- **名前の検査**: 名簿の名前・ラウンドの休み・試合の4名は `private.name_issue(…, 20, 'team')` 相当。

### 読み取りRPC（2本）
- `practice_get_state(p_token text)`（`SECURITY DEFINER`。**ロックを取らない**）: `{"ok": true, "api_version": 1, "today": "YYYY-MM-DD"（JST）, "practice_revision": n, "members": [{id, name, gender, participating, settings, position}]（`position`→名前順）, "matchups": {6キー}, "today_rounds": [{round_no, court_count, rest_names, matches[{id, court, p1a, p1b, p2a, p2b, score1, score2}]}], "standings": [{name, wins, losses, draws, points_for, points_against}]}`。日付をまたぐ過去のラウンドは返さない（運営の編集対象は今日だけ）。トークン不正は `TOKEN_INVALID`。
- `get_practice_view(p_team_id text)`（`SECURITY DEFINER`。公開キー）: `{"ok": true, "api_version": 1, "today", "members": [{name, gender, participating}]（**id・settings・トークンは含めない**）, "current_round": {round_no, court_count, rest_names, matches[{court, p1a, p1b, p2a, p2b, score1, score2}]}|null, "today_rounds": [...]（試合に id なし）, "standings": [...]}`。`current_round` は今日（JST）の**試合があるラウンドのうち最大の `round_no`**（無ければ null）。チームが無い・NULL は `{"ok": false, "code": "NOT_FOUND"}`。`standings` は**サーバーが全期間を集計**する（結果あり＝`score1 is not null` の試合だけ。同点は引き分け。1万試合の生データを毎回運ばない）。名前は `admin_` で始めない（閲覧バンドルの検査に掛からない）。
- 戻りフィールドの追加は `api_version` を上げない。

## 廃止した関数・テーブル（マイグレーション `20261210100000_team_mode.sql`）

| 区分 | 廃止したもの | 置換・理由 |
|---|---|---|
| RPC | `admin_verify_pin(text)` | `team_login(p_team_id, p_pin)`。署名が変わるため `create or replace` ではなく **`drop function`** して作り直す（旧署名が公開のまま残らないように） |
| RPC | `admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot` | 置換なし（旧フロント互換の残置だったが、新しいフロントは呼ばない。攻撃面を減らすため削除。後継は `admin_import_match_table`・`admin_open_slot_from_round`・`admin_rename_member`） |
| RPC | `admin_upload_practice_session`・`admin_delete_practice_session`・`list_practice_sessions`・`get_practice_session`・`get_practice_records` | 練習会の廃止（`practice_*` の行単位 RPC に置換） |
| RPC | 旧署名の `get_snapshot(uuid)` および `p_pin` を第1引数に取る `admin_create_event`・`admin_set_current_event`・`admin_update_event_settings`・`admin_set_current_round`・`admin_assign_rest_player`・`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`・`admin_rename_member`・`admin_restore_rename_member` | 同名で署名を `p_token`（第1引数）に変更。`get_snapshot` は先頭に `p_team_id` を追加 |
| private 関数 | `private.check_pin(text)`・`private.set_admin_pin(text)`・`private.practice_payload_issue`・`private.practice_member_name`・`private.practice_score_records` | `check_token`・`check_team_pin`・`set_team_pin`／`set_team_pin_hash`。練習会の補助関数は不要に |
| テーブル | `private.admin_pin`（ハッシュは `private.team_pin` の `kpc-yokohama` へ**ハッシュのまま**移送）・`public.practice_sessions` | `private.team_pin`／行単位の練習テーブル |
| テーブル（作り直し） | `public.app_state` | チームごとに1行（`team_id` 主キー・`mode`・`revision`・`practice_revision`）。公開の形（RLS＋SELECT ポリシー＋SELECT の grant）と Realtime publication は維持 |

## 実装で確定した事項（実装WF フェーズ2・変更WF 202612071524。design-sync）

> 旧版の確定事項のうち、廃止した関数・テーブルに関するもの（`private.check_pin`・`private.set_admin_pin`・`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`・練習会・旧マイグレーション構成）は削除した。引き続き有効なものと、本変更の確定事項を示す。

| # | 対象 | 確定内容 | 理由 |
|---|---|---|---|
| 1 | `COURT_IN_USE`・`ROUND_OUT_OF_RANGE` | 付加情報は戻りの最上位のフィールド（`highest_used_court`・`round_count`）。`params` には入れない | infra-interface-design.md 1.2 の契約と同一にするため |
| 2 | `private` の関数 | `anon`・`authenticated`・PUBLIC に実行権限を付けない（`private` の全関数）。pgTAP で `anon` から呼べない（42501）ことを検証 | 最小権限 |
| 3 | `private.name_issue` | 禁止文字は PostgreSQL の正規表現が Unicode カテゴリ（`\p{Cf}` 等）を持たないため、制御(Cc)・行区切り(Zl)・段落区切り(Zp)・`<`・`>` に加え、書式文字(Cf)の主要な範囲（U+00AD・0600〜0605・061C・06DD・070F・08E2・180E・200B〜200F・202A〜202E・2060〜2064・2066〜206F・FEFF・FFF9〜FFFB・110BD・110CD・1D173〜1D17A・E0001・E0020〜E007F）を列挙する。Unicode のすべての Cf とは完全一致しない。第1線のクライアント（`\p{Cf}`）が全件を検査し、DB は二重防御の第2線 | 正規表現の制約。DB が受け入れる範囲はクライアントより広くなりうるが、DB が拒否するものはクライアントも拒否する（安全側） |
| 4 | `admin_set_current_event` | `app_state.revision` を+1する（チームの行）。`events.revision` は変えない。`p_event_id` が NULL・他チームのイベントなら `NOT_FOUND` | チーム越えの選択を拒否 |
| 5 | `admin_create_event` | `p_event_id` が NULL のときは `raise exception`（SQLSTATE `22004`。想定外の異常）。既存IDの再送は名前を上書きしない。別チームの既存IDは `NOT_FOUND` | 設計の「想定外のみ例外」に沿う |
| 6 | `admin_update_event_settings` | `issues` の並びは `eventName`→`team1Name`→`team2Name`→`startTime`→`matchMinutes`→`courtCount`。開始時刻は NULL/空が `REQUIRED`、形式違反が `INVALID_FORMAT`。範囲外の `params` は `{min, max}`。イベント不存在・他チームの判定（`NOT_FOUND`）を検証より先に行う | 判定順の確定 |
| 7 | `admin_assign_rest_player` | 位置が0〜3外・NULL のときは `VALIDATION`（`field: "position"`、`OUT_OF_RANGE`）。判定順はトークン→イベント不存在→位置→名前→枠不存在。冪等な再送（枠が既に同じ名前）は成功を返すが `revision` を進めない | 判定順の確定。再送でRealtime通知を増やさない |
| 8 | マイグレーション構成 | マイグレーションは**ここまでの10本＋本変更の1本（`20261210100000_team_mode.sql`。計11本目）**。1ファイル・1トランザクション（節 A 前提検査〜節 K 末尾検査）。**既存マイグレーションは編集しない**。移行前の件数・ハッシュを一時表 `_mig_before` に保存し、節 K で前後一致を検査する。`practice_sessions` に行があれば中断（人が判断する）。既存データは `events.team_id` を `kpc-yokohama` に付け、`app_state` はチームごとの1行（`mode = 'match'`＝公開ページが「未公開」にならない）に移行する | 部分適用の防止（D-T02）。AC-006〜010 |
| 9 | 予約語の一覧 | 34語を `teams.id` の CHECK と `dev_create_team` の定数配列の2か所に持ち、クライアントの `ReservedTeamIds.LIST` と**試験（`reserved-team-ids-migration.test.ts`）で一致を検証**する | 二重防御 |
| 10 | 試験の実行方法 | pgTAP を CI の `db-test` ジョブ（使い捨てのローカル Supabase）で実行し、`deploy` はその成功を待つ（PENDING-001 を解消）。移行リハーサル（`scripts/rehearse-migration.mjs`。旧10本適用後に本番相当のシードを投入して新マイグレーションを適用し、件数・PIN 照合・RPC を検証）・統合試験も同ジョブ。ローカルでは `npm run test:db`（`scripts/run-db-tests.mjs`）。dev-environment.md 10章 | 本番の資格情報・開発者PINは CI に渡さない |
| 11 | `get_snapshot` の `start_time`・時刻 | `start_time` は `HH:MM:SS`、`updated_at`・`matches_updated_at` は `YYYY-MM-DDTHH:MM:SS[.ffffff]+00:00`（セッションのタイムゾーンが UTC のとき。Supabase の既定）。pgTAP は `set local timezone = 'UTC'` で再現 | 契約2.5の例と一致することを検証 |
| 12 | 名簿・欠席者 | `roster_members.absent_from_round smallint`（NULL 可・CHECK 1〜30・制約名 `roster_members_absent_from_round_range`）は変更WF 202612021415 のマイグレーション7で追加済み。`private.match_table_issues` は `immutable`、`private.roster_names_of_matches` は `language sql`・`immutable`。`admin_import_match_table` の `p_roster` の検証の補足: `absent` が無い・JSON の null は欠席者なし、`absent` が100件超は `INVALID_FORMAT`、指摘は最大50件で打ち切る | 契約は infra-interface-design.md 1.2（W11〜W13）と同一 |
| 13 | `admin_rename_member`・`admin_restore_rename_member` | 名簿が空のときは追加・除外・欠席の記録をしない（D-C02）。起点が OPEN（他端末の競合）でも新しい名前が名簿に無ければ名簿へ追加される（取り消しは登録されないため、この追加は取り消せない。design-sync DS-6）。`private.rewrite_roster` は API 非公開 | 契約は infra-interface-design.md 1.2（W14・W15）と同一 |
| 14 | トークン | 平文は `team_login` の応答に1回だけ現れる。DB は SHA-256 のハッシュだけ（`private.admin_token`）。期限なし。失効はログアウト・`dev_reset_operator_pin`（そのチームの全トークン）・チーム削除（cascade） | AC-113 |
| 15 | 未確認（実機・本番で確認） | postgres_changes の `filter` が主キー付け替え後の `app_state` で動くこと、`team_login` の応答時間の一定性、1万試合の `standings` 集計時間、SQL Editor の履歴削除手順（infra-interface-design.md 7章） | 本番でのみ確認できる |

## pgTAP（`supabase/tests/database/`。変更WF 202612111000 後は13ファイル）

| ファイル | 内容 | plan |
|---|---|---|
| `01_rls_and_grants.test.sql` | 全テーブルの RLS・ポリシー・権限（`teams`・`private.*`・練習の4テーブルは anon／authenticated に権限なし。`app_state`・`events` 等の SELECT のみ）、公開関数の実行権限（`anon`・`authenticated` に付与する関数の一覧と、`private` が実行不可） | 264 |
| `02_pin_and_lock.test.sql` | `check_team_pin`・`check_dev_pin`・`check_token`・`set_team_pin`・`set_dev_pin_hash` の検証・5回ロック（運営60秒・開発者10分）・復帰・形式検査、`team_login`／`team_logout`、既存の `touch_event`・`name_issue`（変更なし） | 141 |
| `03_rpc_read.test.sql` | `get_snapshot`（チーム別・別チームのイベントは `event: null`）・`get_team` | 54 |
| `04_rpc_admin_event_and_settings.test.sql` | `admin_create_event`・`admin_set_current_event`・`admin_update_event_settings` ほか（トークン認可・チーム越えの `NOT_FOUND`） | 109 |
| `05_rpc_admin_match_table.test.sql` | `admin_assign_rest_player`（トークン認可・チーム分離・欠席者の割当拒否）。旧 `admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot` の試験は関数の削除に伴い除去し、試合表の検証は `admin_import_match_table` の検査（07）が担う | 36 |
| `06_atomicity_and_idempotency.test.sql` | 原子性・冪等性・revision の単調増加・トークン検証とイベント行ロックの順序 | 56 |
| `07_rpc_roster_import_and_open_propagation.test.sql` | `admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`・`admin_assign_rest_player` | 126 |
| `08_rpc_rename_member.test.sql` | `admin_rename_member`・`admin_restore_rename_member` | 105 |
| `10_teams_and_migration.test.sql` | `teams`（形式・予約語・ID不変）・移行後のデータ（`kpc-yokohama`・ハッシュ移送・`app_state`） | 77 |
| `11_token_and_team_scope.test.sql` | `team_login`・`team_logout`・トークンの有効性・チーム越えの拒否 | 67 |
| `12_dev_rpc.test.sql` | `dev_*` 6本 | 93 |
| `13_practice_v2.test.sql` | `practice_*` 12本・`get_practice_view`・保持（1万試合）・版数・チーム分離 | 171 |
| `14_team_choices.test.sql` | `list_team_choices`（変更WF 202612111000）: 引数なし・SECURITY DEFINER・STABLE・search_path 空、anon／authenticated だけ実行可（PUBLIC なし）、`teams` の直接 SELECT 拒否、戻りの形（`ok`・`teams` 配列・要素のキーは `id` と `display_name` だけ）、並び（作成日時→`id`）、`kpc-yokohama` を含む、秘密情報の語を含まない、改名・削除の反映、全削除で `[]` | 18 |

- 旧 `09_rpc_practice_sessions.test.sql`（練習会）は廃止（欠番）。試験は `begin … rollback` で実行し、試験用PINは試験内だけ（リポジトリに実PINを入れない）。
