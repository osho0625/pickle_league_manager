# 関数仕様書: supabase-schema-and-rpc

> 本書は設計WFフェーズ8の関数部分の内側処理（object-designer-prompt.md, mode: phase8_function_spec, 対象成果物: supabase-schema-and-rpc）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。
> 本成果物はSQL/PL/pgSQLの宣言的定義であり、クラス化部分はない（layered-architecture.md 確定判定: 関数構成）。テーブル・RLS・Realtime・マイグレーション方針の詳細は infra-interface-design.md（phase9）を正とし、本書はPostgreSQL関数（RPC・内部関数）の仕様を定める。両書の契約（引数・戻り値・エラーコード）は同一でなければならない。

## 概要

- 対象プログラム成果物: supabase-schema-and-rpc（program-artifact-list.md #4）
- 設計モデル: 関数部分（PL/pgSQL関数・SQL定義の集合）
- 上流成果物（設計入力）: system-architecture.md（Supabaseバックエンド定義）、system-requirements.md 3.2・4章、tech-investigation/admin-pin-protection.md、gui-design.md（申し送り1〜5）、usecases（UC-011・012・014〜026・031〜035・038）
- 採用プラットフォーム規定構成: Supabase CLI の規約ディレクトリ `supabase/migrations/`・`supabase/config.toml`・`supabase/tests/`（pgTAP）。配置の確定はphase10。
- 設計時の考慮事項（仕様拡張の可能性）: 拡張はマイグレーションの追加で行う（既存マイグレーションは編集しない）。互換方針（追加は互換、破壊的変更は新名のRPCを並置）は infra-interface-design.md 2.3。

## 共通規約（全RPC）

- 実行主体・権限: すべての運営用RPCは `SECURITY DEFINER`（作成者権限で実行しRLSを迂回して書き込む）、`set search_path = ''`（スキーマ名を明示して関数ハイジャックを防ぐ）。`revoke execute ... from public` のうえ、運営用RPCと読み取りRPC（`get_snapshot`）のみ `anon`・`authenticated` に `grant execute` する。`private` スキーマの関数・テーブルはAPIに公開しない（`private` を公開スキーマ設定に含めない）。
- 拡張関数の参照: `search_path` を空にするため、pgcrypto の `crypt`・`gen_salt` は `extensions.crypt`・`extensions.gen_salt` とスキーマ名つきで呼ぶ（Supabaseでは拡張を `extensions` スキーマに作成するのが既定。実装WFで実環境の配置を確認し、異なる場合はその名前に合わせる。未確認事項）。
- 戻り値（エンベロープ）: すべての運営用RPCは `jsonb` を返す。成功は `{"ok": true, ...}`、期待される失敗は `{"ok": false, "code": "...", ...}`。**例外（`raise`）は期待される失敗には使わない。** 理由: PL/pgSQLで例外を送出するとトランザクションがロールバックされ、PIN検証失敗時に記録した「失敗回数」も取り消されてしまい、総当たり対策が無効になるため（AI判断。重要）。想定外の異常のみ例外とする（クライアントは `UNEXPECTED`）。
- 失敗コード（`code`）: `PIN_INVALID`（`remaining_attempts: int`）、`LOCKED`（`retry_after_seconds: int`）、`PIN_NOT_SET`、`VALIDATION`（`issues: [{field, code, params?}]`。`code` は `REQUIRED`/`TOO_LONG`/`OUT_OF_RANGE`/`INVALID_CHAR`/`RESERVED_WORD`/`DUPLICATE`/`INVALID_FORMAT`。`field` はクライアントの欄名: `eventName`・`team1Name`・`team2Name`・`startTime`・`matchMinutes`・`courtCount`・`roster`・`matches`・`name`・`position`・`pin`）、`NOT_FOUND`（イベント・枠が無い）、`SLOT_NOT_OPEN`、`NOT_REST_PLAYER`、`COURT_IN_USE`（`highest_used_court: "A"〜"F"`）、`ROUND_OUT_OF_RANGE`（`round_count: int`）、`NAME_ALREADY_IN_ROUND`（`name`・`rounds: int[]`）、`NAME_ABSENT_IN_ROUND`（`name`・`rounds: int[]`）、`ROSTER_FULL`（`max: int`）（末尾の3つは変更WF 202612042124 で追加）。これらの付加情報は戻りの最上位のフィールド（infra-interface-design.md 1.2 と同一。実装WFで確定）。クライアントの `GatewayErrorCode`（object-design-admin-page-application.md）と1対1で対応する。
- 先頭手順: すべての運営用RPCは、最初に `private.check_pin(p_pin)` を呼び、nullでなければその値をそのまま返す（以降の処理を行わない）。
- 原子性: 1つのRPC呼び出し＝1トランザクション。途中で失敗すれば何も書き込まない（UC-032・035）。
- 直列化: `admin_verify_pin` と `admin_create_event` を除く運営RPCは、PIN検証の後に対象イベントの `events` 行を `FOR UPDATE` で取得し、同一イベントへの書き込みを直列化する（常に「PIN行→イベント行」の順でロックを取りデッドロックを避ける。検証の競合を防ぎ、revisionを単調増加にする）。
- 冪等性: 同じ引数での再送は結果が変わらない（通信断後の再送に備える。UC-032）。
- 入力検証（二重防御。UC-033）: 名称は object-design-shared-logic-domain.md「共通の制約値」と同じ規則（文字数は `char_length`、禁止文字は制御・書式・行/段落区切りと `<`・`>`、参加者名は区切り文字 `・/,、` と予約語 `OPEN`（`upper(normalize(trim(x), NFKC))` で比較）を禁止）。数値の範囲も同じ。正規化（NFKC・空白畳み込み）はクライアントが行い、サーバーは検証のみ行う。

## 関数一覧

| # | 関数名（スキーマ） | 区分 | 公開 | 役割（1文） |
|---|---|---|---|---|
| 1 | `private.check_pin` | 内部 | 非公開 | PINを検証し、失敗回数・ロックを更新する |
| 2 | `private.set_admin_pin` | 内部（手動実行） | 非公開 | 運営PINのハッシュを設定・変更する（SQL Editorで開発者が実行） |
| 3 | `private.touch_event` | 内部 | 非公開 | イベントの版数（revision）と更新日時を進める |
| 4 | `private.name_issue` | 内部 | 非公開 | 名称の検証結果（問題コード）を返す |
| 5 | `public.get_snapshot` | 読み取りRPC | anon可 | イベント・名簿・試合表を同一時点で整合して返す |
| 6 | `public.admin_verify_pin` | 運営RPC | anon可 | PINを検証する（ログイン） |
| 7 | `public.admin_create_event` | 運営RPC | anon可 | イベントを作成する |
| 8 | `public.admin_set_current_event` | 運営RPC | anon可 | 参加者向けの現在イベントを選択する |
| 9 | `public.admin_update_event_settings` | 運営RPC | anon可 | イベント名・チーム名・試合設定を保存する |
| 10 | `public.admin_replace_roster` | 運営RPC | anon可 | 名簿を置き換える |
| 11 | `public.admin_set_current_round` | 運営RPC | anon可 | 現在ラウンドを設定する |
| 12 | `public.admin_replace_match_table` | 運営RPC | anon可 | 試合表を置き換える（取込・Undo復元） |
| 13 | `public.admin_rename_slot` | 運営RPC | anon可 | 枠の名前を変更する |
| 14 | `public.admin_open_slot` | 運営RPC | anon可 | 枠をOPENにする |
| 15 | `public.admin_assign_rest_player` | 運営RPC | anon可 | OPEN枠に休憩者を割り当てる |
| 16 | `private.match_table_issues` | 内部（変更WF 202612021415 で新規） | 非公開 | `p_matches`（試合表のJSON）を `admin_replace_match_table` と同じ規則で検証し、指摘の配列（上限50件）を返す |
| 17 | `private.roster_names_of_matches` | 内部（新規） | 非公開 | 検証済みの `p_matches` から、ラウンド→コート→位置の順に OPEN を除いて重複なしで名前を抽出する（名簿の自動作成） |
| 18 | `public.admin_import_match_table` | 運営RPC（新規） | anon可 | 試合表の置換と名簿（欠席者を含む）の再作成を同一トランザクションで行う |
| 19 | `public.admin_open_slot_from_round` | 運営RPC（新規） | anon可 | 起点の枠の名前を、そのラウンド以降の同名の枠すべてで OPEN にし、欠席者を記録する |
| 20 | `public.admin_restore_open_slots` | 運営RPC（新規） | anon可 | OPEN 伝播の取り消し（枠の名前と欠席者の記録を戻す） |
| 21 | `private.rewrite_roster` | 内部（変更WF 202612042124 で新規） | 非公開 | 名簿の並び（`[{name, absent_from_round}]`）を受け取り、名簿を全削除→並びどおりに再挿入する（`team = 1 + i/50`・`position = i%50`） |
| 22 | `public.admin_rename_member` | 運営RPC（新規） | anon可 | 範囲（この枠だけ／このラウンド以降／すべてのラウンド）を指定して名前を変更し、名簿への追加・除外と欠席の記録を1トランザクションで行う |
| 23 | `public.admin_restore_rename_member` | 運営RPC（新規） | anon可 | 名前変更の取り消し（枠・名簿・欠席の記録を戻す） |

## 各関数の仕様

### 1. `private.check_pin(p_pin text) returns jsonb`
- **役割**: PIN検証と総当たり対策（UR-021・UR-023・UC-012・UC-038）。
- **引数**: `p_pin`（`NULL` や空文字は検証失敗として扱う。`NULL` で結果が `NULL` になる関数の性質を悪用させない）。
- **戻り値**: 成功なら `NULL`。失敗なら失敗コードのエンベロープ（`LOCKED`・`PIN_INVALID`・`PIN_NOT_SET`）。
- **処理**: (1)`private.admin_pin` の唯一の行を `FOR UPDATE` で取得（同時実行を直列化し、並列リクエストで失敗回数のカウントを回避されないようにする）。行が無ければ `PIN_NOT_SET`。(2)`locked_until > now()` なら `LOCKED`（`retry_after_seconds` は残り秒の切り上げ。ロック中は正しいPINでも拒否）。(3)`pin_hash = crypt(coalesce(p_pin,''), pin_hash)` なら `failed_count = 0` に更新して `NULL`。(4)不一致なら `failed_count + 1`。5以上になれば `locked_until = now() + interval '60 seconds'`・`failed_count = 0` に更新して `LOCKED`、未満なら `PIN_INVALID`（`remaining_attempts = 5 − failed_count`）。
- **副作用**: `private.admin_pin` の更新（失敗回数・ロック時刻）。呼び出し元トランザクションがコミットされることで永続化されるため、失敗時も呼び出し元は例外を投げずに戻り値で返す。
- **例外**: なし（想定外のみ）。
- **依存**: `pgcrypto`（`crypt`）、`private.admin_pin`。
- **テスト観点（pgTAP・実DB）**: 正PIN・誤PIN・4回失敗後の正PIN（カウントリセット）・5回失敗でロック・ロック中の正PIN拒否・60秒経過後の復帰・`NULL`・空文字・行なし。**ロック設定値は 5回／60秒（system-requirements.md 4.1）**。

### 2. `private.set_admin_pin(p_pin text) returns void`
- **役割**: 運営PINの初期設定・変更。**SQL Editorで開発者が手動実行する**（PINもこの関数を呼ぶSQLもリポジトリに入れない。UR-022）。
- **引数**: `p_pin`（8〜64文字、制御文字なし。違反は `raise exception`＝手動実行のため例外でよい）。
- **処理**: `pin_hash = crypt(p_pin, gen_salt('bf', 10))`（bcrypt。コスト10は検証1回あたり約0.1秒でブルートフォースを遅くしつつ運営操作の遅延を許容範囲に保つ値。AI判断）で唯一の行を `INSERT ... ON CONFLICT DO UPDATE`。`failed_count = 0`、`locked_until = NULL`。
- **副作用**: `private.admin_pin` の更新。**例外**: 形式違反。**依存**: `pgcrypto`。
- **権限**: 実行権限は `postgres` ロールのみ（`anon`・`authenticated` に付与しない）。**テスト観点**: 形式違反の拒否、再設定でロック解除。

### 3. `private.touch_event(p_event_id uuid, p_matches_changed boolean) returns void`
- **役割**: Realtimeの通知源（revision方式）。`events.revision = revision + 1`、`updated_at = now()`、`p_matches_changed` が真なら `matches_updated_at = now()`。
- **副作用**: `events` の更新1行（Realtimeに1メッセージ）。**例外**: なし。**テスト観点**: 各運営RPCの成功時に revision が+1されること（失敗時は増えないこと）。

### 4. `private.name_issue(p_text text, p_max int, p_kind text) returns text`
- **役割**: 名称検証。`p_kind` は `'player'`・`'team'`・`'event'`。**戻り値**: 問題なし→`NULL`、あり→`REQUIRED`（空）/`TOO_LONG`/`INVALID_CHAR`/`RESERVED_WORD`（playerで `OPEN`）。`player` のみ区切り文字（`・`・`/`・`,`・`、`）を `INVALID_CHAR` とする。
- **処理**: `p_text IS NULL` または前後空白除去後が空なら `REQUIRED`、`char_length(p_text) > p_max` なら `TOO_LONG`、禁止文字（制御文字・書式文字・行/段落区切り・`<`・`>`）を含めば `INVALID_CHAR`。
- **副作用/例外**: なし（`IMMUTABLE`）。**テスト観点**: 境界（20/21文字）・絵文字（コードポイント数）・`＜`（全角）・`OPEN`の表記揺れ。

### 5. `public.get_snapshot(p_event_id uuid default null) returns jsonb`
- **役割**: 閲覧・運営の整合した読み取り（`EventRepository.loadCurrent/loadById`・`MatchTableRepository.findByEventId` が使用）。
- **権限**: `SECURITY INVOKER`（呼び出し元の権限＝公開キーでRLSのSELECTポリシーが適用される。書き込み権限を持たない）、`STABLE`、`set search_path = ''`。
- **戻り値**: `{ "api_version": 1, "current_event_id": uuid|null, "event": {...}|null, "roster": {"team1": [...], "team2": [...], "members": [...], "absent": [{"name": ..., "from_round": ...}]}, "matches": [...] }`。契約の詳細は infra-interface-design.md 2.5。`members` は名簿全体の保存順（team 昇順→position 昇順）、`absent` は `absent_from_round` が NULL でない行（変更WF 202612021415 で追加。`api_version` は 1 のまま）。`p_event_id` がnullなら現在イベント（`app_state.current_event_id`）。該当なしは `event: null`。
- **処理**: 単一のSQL文（CTE）で `events`・`roster_members`・`matches` を読む（同一スナップショットで整合）。
- **副作用**: なし。**例外**: なし。**テスト観点**: 現在イベント未選択、試合表なし、名簿なし、整列順（名簿は登録順、試合はラウンド・コート順）、公開キーで呼べること。

### 6〜15. 運営RPC（共通: `SECURITY DEFINER`・先頭で `check_pin`・戻りはエンベロープ）

| RPC | 引数（`p_pin` は先頭） | 検証（失敗は `VALIDATION`/他コード） | 書き込み | 成功時の戻り（`ok:true` に追加） |
|---|---|---|---|---|
| `admin_verify_pin` | `p_pin text` | なし（`check_pin` のみ） | なし（失敗回数のみ更新） | なし |
| `admin_create_event` | `p_event_id uuid`、`p_name text` | イベント名（1〜40）。`p_event_id` が既存なら何もせず成功（冪等） | `events` に1行（名前・既定設定: 19:25・8分・6面・チーム名「チームA」「チームB」・現在ラウンド0・revision=1） | `event_id` |
| `admin_set_current_event` | `p_event_id uuid` | イベント存在（`NOT_FOUND`） | `app_state.current_event_id`・revision+1・updated_at | なし |
| `admin_update_event_settings` | `p_event_id uuid`、`p_name text`、`p_team1_name text`、`p_team2_name text`、`p_start_time text`（`HH:MM`）、`p_match_minutes int`、`p_court_count int` | 名前（1〜40）、チーム名（各1〜20）、開始時刻（`^([01][0-9]\|2[0-3]):[0-5][0-9]$`）、試合の長さ（1〜60）、コート数（1〜6）。**全欄の問題を `issues` にまとめて返す**。使用中コートがコート数を超えるなら `COURT_IN_USE` | `events` の該当列。`touch_event(false)` | なし |
| `admin_replace_roster` | `p_event_id uuid`、`p_team1 text[]`、`p_team2 text[]` | 各チーム50名以内、各名前（1〜20・player規則）、名簿全体で重複なし（`DUPLICATE`）。空配列は許可 | `roster_members` を当該イベント分削除→挿入（順序を保持）。`touch_event(false)`。**旧フロント互換のため残置（新しいフロントは呼ばない）。保存すると `absent_from_round` は消える** | なし |
| `admin_set_current_round` | `p_event_id uuid`、`p_round int` | `0 ≤ p_round ≤ events.round_count`（`ROUND_OUT_OF_RANGE`） | `events.current_round`。`touch_event(false)` | なし |
| `admin_replace_match_table` | `p_event_id uuid`、`p_matches jsonb`（`[{round, court, slots:[s1,s2,s3,s4]}]`、各 `s` は文字列またはnull=OPEN） | 配列は1〜180件（0件は拒否）。`round` は1〜30の整数、`court` は `A`〜`F` かつイベントのコート数以内、同一ラウンドで `court` 重複なし、ラウンドは1から欠番なし、`slots` は長さ4・名前はplayer規則 | `matches` を当該イベント分削除→挿入。`events.round_count` を最大ラウンドに更新。`current_round > round_count` なら `current_round = 0`。`touch_event(true)`。**旧フロント互換のため残置（新しいフロントは `admin_import_match_table` を呼ぶ）。名簿には触れない** | `round_count`、`current_round_reset: boolean` |
| `admin_rename_slot` | `p_event_id uuid`、`p_round int`、`p_court text`、`p_position int`（0〜3）、`p_name text` | 位置0〜3、名前（player規則）。枠が無ければ `NOT_FOUND` | 該当列（`slot_p1a`/`p1b`/`p2a`/`p2b`）。`touch_event(true)` | なし |
| `admin_open_slot` | `p_event_id uuid`、`p_round`、`p_court`、`p_position` | 同上（名前なし）。すでにOPENなら成功（冪等） | 該当列をNULLに。`touch_event(true)`。**旧フロント互換のため残置（新しいフロントは `admin_open_slot_from_round` を呼ぶ）** | なし |
| `admin_assign_rest_player` | `p_event_id uuid`、`p_round`、`p_court`、`p_position`、`p_name text` | 枠が無ければ `NOT_FOUND`。**枠が既に `p_name` なら成功（冪等）**。枠がOPENでなければ `SLOT_NOT_OPEN`。`p_name` が名簿に無い、そのラウンドの他の枠に既にある、または**欠席者（`roster_members.absent_from_round` が `p_round` 以下。変更WF 202612021415 で追加。`create or replace function` で再定義し、他の分岐は変えない）**なら `NOT_REST_PLAYER` | 該当列に `p_name`。`touch_event(true)` | なし |
| `admin_import_match_table`（新規） | `p_event_id uuid`、`p_matches jsonb`（`admin_replace_match_table` と同じ）、`p_roster jsonb default null`（`{members: text[], absent: [{name, from_round}]}`。指定なし＝SQL の NULL・JSON の null・省略は同じ扱い） | `private.match_table_issues`（試合表の検証。違反は `VALIDATION`・`field: "matches"`）。名簿: 指定なしなら `private.roster_names_of_matches` で抽出し100名超は `VALIDATION`（`field: "roster"`・`TOO_LONG`・`params: {max: 100, count}`）。指定ありなら `members`（0〜100件。100超は名前を1件ずつ検証せず `TOO_LONG`・各名前 player 規則・重複なし）と `absent`（`name` は members に含まれ重複なし・`from_round` は 1〜30 の整数。違反は `DUPLICATE`・`INVALID_FORMAT`・名前の指摘コード）を検証。失敗時は何も書かない | `matches` を全削除→挿入、`events.round_count`・`current_round`（超過なら0）を更新、`roster_members` を全削除→ `members` の i 番目を `team = 1 + i/50`・`position = i%50` で挿入し `absent` の名前の行に `absent_from_round` を設定、`touch_event(true)` | `round_count`、`current_round_reset: boolean`、`roster_count: int` |
| `admin_open_slot_from_round`（新規） | `p_event_id uuid`、`p_round`、`p_court`、`p_position` | 位置0〜3（`VALIDATION`・`field: "position"`）、試合が無ければ `NOT_FOUND`。起点の枠が既に OPEN なら何も書かず `{"ok": true, "name": null, "slots": [], "previous_absent_from_round": null}`（revision も進めない） | 起点の名前 N の `absent_from_round`（`previous`）を取り、`round >= p_round` の全試合の全枠のうち名前が N の枠を NULL に（別の人に置き換え済みの枠・OPEN の枠・起点より前は対象外）、N の名簿行の `absent_from_round = least(coalesce(previous, p_round), p_round)`、`touch_event(true)`。1トランザクション | `name`、`slots`（`[{round, court, position}]`。起点を含む。ラウンド・コート・位置の昇順）、`previous_absent_from_round`。**再送後の状態は冪等だが戻り値は初回と同じにならない**（結果不明のときは再送せず再読み込み） |
| `admin_restore_open_slots`（新規） | `p_event_id uuid`、`p_name text`、`p_slots jsonb`（`[{round, court, position}]`・0〜720件）、`p_previous_absent_from_round int`（NULL または 1〜30） | `p_name` は player 規則（`VALIDATION`・`field: "name"`）、`p_slots` の件数・各要素の形式と範囲（`field: "slots"`）、`p_previous_absent_from_round`（`field: "previousAbsentFromRound"`） | 各枠: OPEN なら `p_name` に戻して restored、すでに `p_name` なら restored（冪等）、別の名前が入っている・枠が無いなら変更せず skipped。名簿の `p_name` の行の `absent_from_round` を `p_previous_absent_from_round` に戻す（NULL なら記録を消す。行が無ければ何もしない）。`touch_event(true)`。1トランザクション | `restored_count`、`skipped_count` |
| `admin_rename_member`（変更WF 202612042124 で新規） | `p_event_id uuid`、`p_round int`、`p_court text`、`p_position int`（0〜3。起点の枠）、`p_name text`（新しい名前）、`p_scope text`（`SLOT`・`FROM_ROUND`・`ALL`） | 判定順: イベント不存在 `NOT_FOUND` → 範囲が3値以外 `VALIDATION`（`field: "scope"`・`INVALID_FORMAT`）→ 位置0〜3 → 名前（player 規則・`field: "name"`）→ 試合なし `NOT_FOUND` → 変更なし（`v_old = p_name`）→ 衝突（`FROM_ROUND`・`ALL` のみ。新しい名前が対象のラウンドの変更する枠以外にいる＝`NAME_ALREADY_IN_ROUND`、名簿で対象のラウンドに欠席＝`NAME_ABSENT_IN_ROUND`。`rounds` は昇順）→ 名簿上限（名簿が空でなく、除外後の人数＋追加が100超＝`ROSTER_FULL`。`SLOT` でも判定）。**書き込みの前にすべての判定を終える**。旧名は起点の枠の現在の名前（起点が OPEN なら範囲に関わらず `SLOT`）。変更なしは何も書かず `name: null`・`slots: []`（revision も進めない） | 該当の枠を `p_name` に更新（`SLOT`＝起点1枠／`FROM_ROUND`＝`round >= p_round` の旧名の枠すべて／`ALL`＝旧名の枠すべて）。名簿（空でないとき）: 新しい名前が無ければ末尾へ追加／`FROM_ROUND` は旧名の `absent_from_round = least(coalesce(更新前, p_round), p_round)`／`ALL` は旧名を外して詰める。並びに変更があれば `private.rewrite_roster` で全削除→再挿入。`touch_event(true)`。1トランザクション | `name`（旧名）、`new_name`、`scope`（有効な範囲）、`slots`（`[{round, court, position}]`。昇順。起点を含む）、`previous_absent_from_round`、`roster_added`、`roster_removed_index`（旧名を外した通し番号）、`absent_recorded` |
| `admin_restore_rename_member`（新規） | `p_event_id uuid`、`p_old_name text`、`p_new_name text`、`p_slots jsonb`（0〜720件）、`p_scope text`、`p_previous_absent_from_round int`（NULL または 1〜30）、`p_roster_added boolean`、`p_roster_removed_index int`（NULL または 0〜99） | 名前2つは player 規則かつ同じ値は `DUPLICATE`（`field: "oldName"`・`"newName"`）、`p_slots` の件数・形式（`field: "slots"`）、範囲・真偽値・範囲外の数（`field: "scope"`・`"rosterAdded"`・`"previousAbsentFromRound"`・`"rosterRemovedIndex"`）。検証は書き込みの前に終える | 各枠: 現在が `p_new_name` なら `p_old_name` へ戻して restored、すでに `p_old_name` なら restored（冪等）、それ以外は変更せず skipped。名簿（並びを1つ作って最後に1回だけ再配置）: ①`p_roster_added` が真で `p_new_name` が名簿にあり全試合のどの枠にも残っていなければ外す ②`p_roster_removed_index` があり `p_old_name` が名簿に無ければ `min(指定位置, 現在の人数)` へ挿入（欠席の記録は `p_previous_absent_from_round`。人数が100なら挿入せず `roster_restored = false`）③`FROM_ROUND` で除外が無く旧名が名簿にあれば欠席の記録を戻す。`touch_event(true)`。1トランザクション | `restored_count`、`skipped_count`、`roster_restored` |

- **副作用（共通）**: 上記の書き込み。成功時のみ `events.revision` が進みRealtimeに1メッセージが流れる。失敗時（エンベロープで `ok:false`）は何も書き込まない（`PIN_INVALID`/`LOCKED` の場合は `private.admin_pin` のみ更新）。
- **例外（共通）**: 想定外の異常（型不一致で引数が受け取れない等。PostgRESTがHTTP 400を返す）のみ。クライアントは `UNEXPECTED` として扱う。
- **依存**: `private.check_pin`・`private.touch_event`・`private.name_issue`・`private.match_table_issues`・`private.roster_names_of_matches`、テーブル（`events`・`roster_members`・`matches`・`app_state`）。
- **テスト観点（pgTAP・実DB。許可と拒否の両方）**: (a)公開キー相当のロール（`anon`）で全テーブルに INSERT/UPDATE/DELETE が拒否される（UC-038）。(b)PINなし・誤PINで全運営RPCが `PIN_INVALID` を返し何も書き込まない。(c)正PINで各RPCが成功し、revisionが+1される。(d)`admin_replace_match_table` の途中失敗で旧データが残る（原子性）、同じ試合表を2回送って結果が同じ（冪等）。(e)競合: 先に割り当てた枠への割当が `SLOT_NOT_OPEN`。(f)`anon` が `private` スキーマの関数・テーブルに到達できない。

## 実装で確定した事項（実装WF フェーズ2。design-sync）

> 実装（`supabase/migrations/20261201100200_private_pin_functions.sql`〜`20261201100400_rpc_admin.sql`）と pgTAP（`supabase/tests/database/01〜06`）を実DBで検証した結果、設計に追記した事項。いずれも設計の方針を変えない軽微な補足（ユーザー事前承認指示によりAIが安全側で判断）。

| # | 対象 | 確定内容 | 理由 |
|---|---|---|---|
| 1 | `COURT_IN_USE`・`ROUND_OUT_OF_RANGE` | 付加情報は戻りの最上位のフィールド（`highest_used_court`・`round_count`）。`params` には入れない | infra-interface-design.md 1.2 の契約と同一にするため。クライアントの `AdminRpcResultMapper` は最上位の `remaining_attempts`・`retry_after_seconds`・`issues` を読む設計と揃う |
| 2 | `private.check_pin` | 成功時・失敗時の更新で `updated_at` も更新する。関数は SECURITY INVOKER（呼ぶのは SECURITY DEFINER の `admin_*` と手動実行のみ）。`anon`・`authenticated`・PUBLIC に実行権限を付けない（`private` の4関数すべて） | 最小権限。pgTAP で `anon` から呼べない（42501）ことを検証 |
| 3 | `private.set_admin_pin` | 制御文字（U+0001〜001F・007F〜009F）を含む PIN は `22023` で拒否する。メッセージに PIN を含めない | infra-interface-design.md 1.4「制御文字なし」を実装 |
| 4 | `private.name_issue` | 禁止文字は PostgreSQL の正規表現が Unicode カテゴリ（`\p{Cf}` 等）を持たないため、制御(Cc)・行区切り(Zl)・段落区切り(Zp)・`<`・`>` に加え、書式文字(Cf)の主要な範囲（U+00AD・0600〜0605・061C・06DD・070F・08E2・180E・200B〜200F・202A〜202E・2060〜2064・2066〜206F・FEFF・FFF9〜FFFB・110BD・110CD・1D173〜1D17A・E0001・E0020〜E007F）を列挙する。Unicode のすべての Cf とは完全一致しない。第1線のクライアント（`\p{Cf}`）が全件を検査し、DB は二重防御の第2線 | 正規表現の制約。DB が受け入れる範囲はクライアントより広くなりうるが、DB が拒否するものはクライアントも拒否する（安全側） |
| 5 | `admin_set_current_event` | `app_state.revision` を+1する。`events.revision` は変えない（pgTAP で検証）。`p_event_id` が NULL なら `NOT_FOUND` | 設計どおり。NULL の扱いを明記 |
| 6 | `admin_create_event` | `p_event_id` が NULL のときは `raise exception`（SQLSTATE `22004`。想定外の異常）。既存IDの再送は名前を上書きしない | 設計の「想定外のみ例外」に沿う |
| 7 | `admin_update_event_settings` | `issues` の並びは `eventName`→`team1Name`→`team2Name`→`startTime`→`matchMinutes`→`courtCount`。開始時刻は NULL/空が `REQUIRED`、形式違反が `INVALID_FORMAT`。範囲外の `params` は `{min, max}`。イベント不存在の判定（`NOT_FOUND`）を検証より先に行う | 判定順の確定 |
| 8 | `admin_replace_roster` | 検証失敗の `issues` は `field: "roster"`。`params` は人数超過で `{team, max}`、名前の問題で `{team, index}`（0始まり）、重複で `{name}`。人数超過のチームは名前を個別に検証しない（大きな入力で処理を重くしない）。NULL 配列は空の名簿として扱う | クライアントがチーム・位置を特定できるようにする |
| 9 | `admin_replace_match_table` | 検証失敗の `issues` は最大50件で打ち切る。各要素に `params`（`index`・`column`〈`round`/`court`/`slots`〉・`position`・`round`・`court`・`courtCount`・`missingRound`）。ラウンド欠番は他の問題が無いときだけ検査し、最初の欠番だけ報告する。コートが `A`〜`F` 以外・小文字・型違いは `INVALID_FORMAT`、イベントのコート数超過は `OUT_OF_RANGE`。ラウンドが整数でない・文字列は `INVALID_FORMAT`、1〜30外は `OUT_OF_RANGE`。配列でない・0件は `REQUIRED`、181件以上は `TOO_LONG`（`params.max=180`） | 巨大な応答を作らせない・原因の位置をクライアントが示せる |
| 10 | `admin_rename_slot`・`admin_open_slot`・`admin_assign_rest_player` | 位置が0〜3外・NULL のときは `VALIDATION`（`field: "position"`、`OUT_OF_RANGE`）。判定順は PIN→イベント不存在→位置→名前→枠不存在。`admin_assign_rest_player` の冪等な再送（枠が既に同じ名前）は成功を返すが `revision` を進めない | 判定順の確定。再送でRealtime通知を増やさない |
| 11 | 実行権限・マイグレーション構成 | `private.admin_pin` テーブルはマイグレーション1（`create_tables`）で作る（RLS・権限剥奪の検証対象にするため。infra-interface-design.md 2.3 を更新）。`public` の既定権限はテーブルに加えシーケンス・関数にも適用（マイグレーション2） | 設計書内の記載ゆれの解消 |
| 12 | 試験の実行方法 | ローカル Supabase（`supabase start`）に対して `supabase test db`、または `npm run test:db`（`scripts/run-db-tests.mjs`。ローカルDBへ直接接続し、各ファイルを `begin … rollback` で実行して TAP を判定。計画数・連番・SKIP/TODO を検査）。2接続の確認は `npm run verify:db-concurrency` | Docker が使える PC で実行する（2026-12-02 のユーザー決定。実行は PENDING-001）。dev-environment.md 10章 |
| 13 | `get_snapshot` の `start_time`・時刻 | `start_time` は `HH:MM:SS`、`updated_at`・`matches_updated_at` は `YYYY-MM-DDTHH:MM:SS[.ffffff]+00:00`（セッションのタイムゾーンが UTC のとき。Supabase の既定）。pgTAP は `set local timezone = 'UTC'` で再現 | 契約2.5の例と一致することを検証 |
| 14 | 変更WF 202612021415 のマイグレーション7・8 | マイグレーション7 `20261202100000_roster_absent_column.sql`（列 `roster_members.absent_from_round smallint`〔NULL 可・CHECK 1〜30・制約名 `roster_members_absent_from_round_range`〕と `get_snapshot` の再定義）、マイグレーション8 `20261202100100_rpc_import_and_open_propagation.sql`（補助関数2本・新RPC3本〔`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`〕・`admin_assign_rest_player` の再定義・実行権限）。`private.match_table_issues` は `immutable`、`private.roster_names_of_matches` は `language sql`・`immutable`。新RPCの `p_roster` の検証の補足: オブジェクトでない・`members` が配列でない場合は `INVALID_FORMAT`、`absent` が無い・JSON の null は欠席者なし、`absent` が100件超は `INVALID_FORMAT`、指摘は最大50件で打ち切る。`admin_restore_open_slots` の `p_slots` が配列でない（NULL 含む）は `INVALID_FORMAT`、721件以上は `TOO_LONG`（`params.max = 720`）、要素の不正は `INVALID_FORMAT`（`params.index`） | 契約は infra-interface-design.md 1.2（W11〜W13）と同一。構文は libpg-query で解析済み。動作の確認（pgTAP 07 ほか）は後日（PENDING-001）。詳細: changes/202612021415-ui-roster-open-propagation/delta-design-db-schema-rpc.md |
| 15 | 変更WF 202612042124 のマイグレーション9 | `20261204220000_rpc_rename_member.sql`（補助関数 `private.rewrite_roster`・新RPC2本〔`admin_rename_member`・`admin_restore_rename_member`〕・実行権限〔RPC2本のみ anon・authenticated に付与。`rewrite_roster` には付けない〕）。既存8本・既存RPC・`get_snapshot` は編集しない。名簿が空のときは追加・除外・欠席の記録をしない（D-C02）。起点が OPEN（他端末の競合）でも新しい名前が名簿に無ければ名簿へ追加される（取り消しは登録されないため、この追加は取り消せない。design-sync DS-6）。pgTAP 08（plan 103）と更新した 01（plan 150）・04（plan 152。`admin_*` が15関数）・06（plan 68）は作成とレビューまで。実行は PENDING-001。構文は libpg-query で解析済み | 契約は infra-interface-design.md 1.2（W14・W15）と同一。詳細: changes/202612042124-rename-member-propagation/delta-design-db-rpc.md |

---

## 練習機能の追加（変更WF 202612051511-practice-pairing。Step12 で差分設計から反映）

> 本章は変更WF 202612051511-practice-pairing の差分設計（delta-design-db-rpc.md）を、実装の最終形（design-sync-log.md の DS-1〜DS-27 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/` に履歴として残す。

### 1. マイグレーション `supabase/migrations/20261205200000_practice_sessions.sql`（10本目）
- 内容（1ファイル=1つの目的。練習会の保存と読み書き）: ①テーブル `public.practice_sessions` ②RLS・権限 ③補助関数（`private.practice_payload_issue`・`private.practice_member_name`・`private.practice_score_records`） ④読み取りRPC3本 ⑤PIN付きRPC2本 ⑥実行権限。
- 注意: ダウンマイグレーションは作らない（新しいオブジェクトを残して使わないことがロールバック）。**適用順序は DB を先、フロントを後**（既存方針。旧フロントは練習機能を知らないだけで動き続ける）。本番への適用は運営（ユーザー）が `supabase db push` で行う手動作業で、ローカル Supabase での pgTAP は PENDING-001（Docker 不可）と同じ制約で保留になりうる。その場合の代替（本番データの dump・試験用データでの動作確認スクリプト・旧フロントへ戻す手順）を報告に書く（approach.md 13）。

### 2. テーブル `public.practice_sessions`
| 列 | 型 | 制約・意味 |
|---|---|---|
| `id` | `uuid` | 主キー。練習会ID（クライアントが採番）。同じ ID の再アップロードは上書き |
| `name` | `text not null` | `char_length(name) between 1 and 40` |
| `session_date` | `date not null` | 練習日 |
| `payload` | `jsonb not null` | 練習会の本体（`PracticeSessionJson` の形式。`jsonb_typeof = 'object'`、`octet_length(payload::text) <= 262144`） |
| `member_count` | `smallint not null` | 名簿に残っている人（`active`）の数（一覧の表示用。アップロード時に算出） |
| `round_count` | `smallint not null` | ラウンド数（同上） |
| `scored_match_count` | `integer not null default 0` | 点数が両方入った試合の数 |
| `score_records` | `jsonb not null default '[]'` | 点数が両方入った試合の一覧（通算成績の元データ）。`[[名前A1, 名前A2, 名前B1, 名前B2, 点数A, 点数B], …]`。アップロード時に `payload` から算出。`jsonb_typeof = 'array'` |
| `created_at`・`updated_at` | `timestamptz not null default now()` | 作成・更新時刻（上書きで `updated_at` を進める） |
- 索引: `practice_sessions_date_idx` on `(session_date desc, updated_at desc)`（一覧の並び）。
- 変更理由: 通算成績の元データを列に持つ（読み取りのたびに全練習会の JSON を展開しない）。SQL に成績の**集計規則は置かない**（勝敗・引き分け・並びは TypeScript の `PracticeStandings` の1か所。approach.md 6）。

### 3. RLS・権限（既存4テーブルと同じ二重防御）
- `alter table public.practice_sessions enable row level security;`
- `create policy practice_sessions_select_all on public.practice_sessions for select to anon, authenticated using (true);`（閲覧は認証で絞らない確定事項）。INSERT/UPDATE/DELETE のポリシーは**作らない**。
- `revoke all on table public.practice_sessions from anon, authenticated; grant select on table public.practice_sessions to anon, authenticated;`
- 変更理由・効果: 公開キーからの直接の書き込みは全拒否（AC-048・UC-038）。書き込みは SECURITY DEFINER の `admin_upload_practice_session`・`admin_delete_practice_session` だけ。

### 4. 補助関数（`private` スキーマ。`anon`・`authenticated`・`public` に実行権限を付けない）
- `private.practice_payload_issue(p_session_id uuid, p_payload jsonb) returns jsonb`（`language plpgsql immutable`、`set search_path = ''`）: 問題がなければ NULL、あれば `{"field": …, "code": …}`。**最初に見つかった1件**を返す。検査（クライアントの検証をすり抜けた不正・過大なデータを保存しない二重防御。完全な整合〔ラウンドの ID が名簿にあるか等〕は読み込み側の `PracticeSessionJson.fromJson` が検証する）:
  1. `payload` がオブジェクト（`payload`・`INVALID_FORMAT`）、`octet_length(p_payload::text) <= 262144`（`payload`・`TOO_LONG`）。
  2. `schemaVersion` が整数の1（`schemaVersion`・`INVALID_FORMAT`）、`id` が `p_session_id::text` と一致（`id`・`INVALID_FORMAT`）。
  3. `name` を `private.name_issue(name, 40, 'event')`（種別 `event`＝区切り文字・予約語の拒否なし。既存の関数を再利用。結果の `REQUIRED`／`TOO_LONG`／`INVALID_CHAR` をそのまま `code` に）で検査（field `name`）。
  4. `date` が `^\d{4}-\d{2}-\d{2}$` に一致し、`date` 型へ変換できる（field `date`・`INVALID_FORMAT`。変換の例外は捕まえて問題として返す）。
  5. `courtCount` が1〜25の整数（`courtCount`・`OUT_OF_RANGE`）。
  6. `members` が配列で300件以下。各人: `id` が1以上の整数、`name` を `name_issue(name, 20, 'event')`、`gender` が `M`・`F`・`U`、`active` が真偽値。`active` が真の人は100人以下（field `members`・`TOO_LONG`／`OUT_OF_RANGE`／`INVALID_FORMAT`）。
  7. `rounds` が配列で100件以下。各ラウンド: `matches` が配列で25件以下。各試合: `a`・`b` が整数2つの配列、`scoreA`・`scoreB` が null か0〜99の整数（field `rounds`）。
- `private.practice_member_name(p_payload jsonb, p_id int) returns text`（`language sql stable`、`search_path=''`）: `members` から `id` が一致する人の名前（なければ NULL）。
- `private.practice_score_records(p_payload jsonb) returns jsonb`（`language sql stable`）: `rounds`→`matches` を展開し、`scoreA`・`scoreB` がともに数値の試合だけを、`[名前A1, 名前A2, 名前B1, 名前B2, 点数A, 点数B]` の配列にして集める（名前が引けない試合は除く）。0件なら `[]`。

### 5. 読み取りRPC（公開キー。`SECURITY INVOKER`・`language sql stable`・`set search_path = ''`。RLS の SELECT が適用される。`get_snapshot` と同じ形）
| 関数 | 戻り（jsonb） | 内容 |
|---|---|---|
| `public.list_practice_sessions()` | `{"api_version": 1, "sessions": [{"id", "name", "date": "YYYY-MM-DD", "member_count", "round_count", "scored_match_count", "updated_at"}]}` | `session_date desc, updated_at desc` で**先頭200件**。0件のときは `[]`（AC-061） |
| `public.get_practice_session(p_session_id uuid)` | `{"api_version": 1, "session": null \| {"id", "name", "date", "updated_at", "payload"}}` | 1件の本体。なければ `session` が null |
| `public.get_practice_records()` | `{"api_version": 1, "records": [[…6要素…], …]}` | 全練習会の `score_records` を連結（件数の上限は練習会が全体で500件までであることと、1件の本体が256KiB以下であることによる。想定は数千件） |
- 名前は `admin_` で始めない（閲覧ページのバンドルの検査 `\badmin_[a-z_]+`・`admin_pin` に掛からない）。戻りフィールドの追加は `api_version` を上げない。

### 6. PIN付きRPC（`SECURITY DEFINER`・`set search_path = ''`）
#### `public.admin_upload_practice_session(p_pin text, p_session_id uuid, p_payload jsonb) returns jsonb`
- 判定順（書き込みの前にすべての失敗判定を終える）: ①`private.check_pin(p_pin)`（失敗なら `PIN_INVALID`／`LOCKED`／`PIN_NOT_SET` をそのまま返す。失敗回数・ロックは交流戦と共通。AC-100）→ ②`p_session_id`・`p_payload` が NULL なら `{"ok": false, "code": "VALIDATION", "issues": [{"field": "payload", "code": "REQUIRED"}]}` → ③`private.practice_payload_issue` が非 NULL なら `{"ok": false, "code": "VALIDATION", "issues": [その1件]}` → ④`pg_advisory_xact_lock(hashtext('public.practice_sessions'))`（同時のアップロードで件数の上限を超えないよう直列化。ロック順は「PIN行→この鍵」）→ ⑤同じ ID が無く、かつ件数が500以上なら `{"ok": false, "code": "LIMIT_EXCEEDED", "max": 500}`（既存の練習会の上書きは件数に数えない）→ ⑥`insert … on conflict (id) do update`（`name`・`session_date`・`payload`・`member_count`・`round_count`・`score_records`・`scored_match_count`・`updated_at = now()` を新しい内容に。`created_at` は変えない）→ ⑦`{"ok": true, "created": <新規なら true>, "scored_match_count": n}`。
- 冪等性: 同じ練習会ID・同じ内容の再送は同じ結果（`created` は2回目から false）。1RPC=1トランザクション。
- 変更理由: アップロードは PIN で保護し（UR-050）、同じ練習会の再送で件数が増えない・通算に二重加算されない（AC-051・065）。

#### `public.admin_delete_practice_session(p_pin text, p_session_id uuid) returns jsonb`
- ①`check_pin` → ②`p_session_id` が NULL なら `VALIDATION` → ③`delete from public.practice_sessions where id = p_session_id`、`get diagnostics` で件数 → ④`{"ok": true, "deleted": <1件消えたら true>}`。すでに無いときも成功（`deleted: false`。冪等。通信断後の再送で二重の効果を生まない）。AC-055・056・066。

#### 実行権限
- 5つの `public` 関数（読み取り3本・PIN付き2本）は `revoke all … from public, anon, authenticated` のうえ `grant execute … to anon, authenticated`。`private` の3つの補助関数は `revoke all … from public, anon, authenticated`（付与しない）。

### 7. pgTAP
#### 新規 `supabase/tests/database/09_rpc_practice_sessions.test.sql`（約70件。`begin … rollback`。試験用PINは試験内だけ）
- 構造: 列・制約（名前の長さ・`payload` の型とサイズ・`score_records` が配列）、5関数の存在と `SECURITY DEFINER`/`INVOKER`、`search_path` が空、`admin_*` の2関数だけが SECURITY DEFINER。
- 許可と拒否（実DBで）: `anon` で `list_practice_sessions`・`get_practice_session`・`get_practice_records` が呼べる。`anon` が表へ直接 INSERT/UPDATE/DELETE/TRUNCATE すると 42501。誤PIN・PIN未設定・ロック中のアップロード・削除は何も書かない（行数・内容が不変）。
- アップロード: 新規で `created: true`・列の値（`member_count`・`round_count`・`scored_match_count`・`score_records`）が期待どおり。同じ ID の再送で行数が増えず `created: false`・`updated_at` が進み `created_at` が不変・内容が置き換わる。点数が片方だけの試合・名前が引けない試合は `score_records` に入らない。不正な入力（`schemaVersion` 2・ID 不一致・名前41文字・名前に `<`・日付 `2026-13-40`・コート数26・members 301件・rounds 101件・点数100・256KiB超・オブジェクトでない）は `VALIDATION` で何も書かれない。500件で `LIMIT_EXCEEDED`、既存の練習会の上書きは500件でも成功。
- 削除: 誤PINで消えない、正PINで消える、再送で `deleted: false` の成功。
- 読み取り: 一覧が日付の新しい順（同日は更新の新しい順）、201件入れても200件、0件で空配列、`get_practice_session` が存在・不存在、`get_practice_records` が全練習会の記録を連結し削除後に除かれる（AC-056・066）。
- PINロックの共有（AC-100）: アップロードの誤PINを5回→ロック。正PINでもアップロード・削除が `LOCKED`・何も変わらない。既存の `admin_verify_pin` もロック中は拒否される（共有の確認）。ロック解除（`locked_until` を過去に）後は成功。
- PIN検証が `pg_advisory_xact_lock` より先（`pg_get_functiondef` の文字位置。既存06と同じ手法）。
#### 既存 pgTAP の更新（意図的な変更のみ）
- `01_rls_and_grants.test.sql`: (6) として、`practice_sessions` の存在・RLS 有効・ポリシーが SELECT のみ（`policies_are`・`policy_cmd_is`・`policy_roles_are`）・権限が SELECT のみ（`anon`・`authenticated`）・`anon`/`authenticated` の INSERT/UPDATE/DELETE/TRUNCATE が 42501・5関数の実行権限（`anon`・`authenticated`）と PUBLIC 非付与・`private` の3つの補助関数が実行不可かつ呼び出し拒否、を追加する（約42件。`plan(150)` を実数に更新する）。
- `04_rpc_admin_event_and_settings.test.sql`: `admin_*` の権限の列挙に2関数（`admin_upload_practice_session(text, uuid, jsonb)`・`admin_delete_practice_session(text, uuid)`）を足し（2×2ロール=4件増）、`admin_*` の関数の数の期待値を 15 → 17 に更新する（`plan(152)` → 156）。冒頭のコメントに変更WFの履歴を足す。
- `02`・`03`・`05`〜`08`: 変更しない（確認結果: 既存関数・既存テーブルを変えないため。実装時に実行して確認する）。
- 試験の実行: `npm run test:db`（`SUPABASE_TEST_DB_URL` の試験用DBに pgTAP が必要）。実行できない環境では「作成のみ・実行は PENDING-001 と同じ理由で保留」とし、dev-environment.md の本数（pgTAP のファイル数 8→9）を更新する。


