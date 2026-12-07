# 差分設計: インフラ/インターフェース（delta-infra-interface.md）

> フェーズ2 Step1。`infra-interface-design`（mode: delta）の手順で作成した。入力: 既存 infra-interface-design.md（0〜5章と練習機能の追加の節）、change-requirements.md、impact-analysis.md、approach.md（D1〜D11・段階 S1〜S9）。既存の infra-interface-design.md は変更しない（反映は Step12）。
> ユーザーは全判断を委任済み。本書で決めた事項は「AI決定 I-n」として末尾に一覧する。**開発者PIN・運営PINの値は本書にもどのファイルにも書かない。**
> 既存の `object-design-*.md` との整合は delta-object-design.md で確認する。
> **Step5（QA 差し戻し）の読み替え**: 本書の「マイグレーション11〜17」「マイグレーション14」などの呼称は、**切替用の1ファイル `20261210100000_team_mode.sql` の節 A〜K**（旧11=節B・D、12=節C・E、13=節F、14=節G、15=節H、16=節I、17=節J。delta-design-db-migration.md 1章）を指す。ファイルは1本で、全体が1トランザクション（C-2）。RPC の引数名は禁止語を含めない規則（`p_pin`・`p_new_pin`・`p_token`。同1章）に従い、`dev_reset_team_pin` は **`dev_reset_operator_pin`**、`private.set_dev_pin(text)` は **`private.set_dev_pin_hash(text)`**（ハッシュだけを受ける。M-3）に改めた。

## 0. 設計対象の一覧（0章）の変更

| # | before | after |
|---|---|---|
| 1 | 運営用RPC 17種（`admin_*`。内訳: ログイン `admin_verify_pin` 1＋交流戦用14＋練習の `admin_upload_practice_session`・`admin_delete_practice_session` 2。マイグレーション実体で確認）と読み取りRPC `get_snapshot`（＋練習の読み取り3本 `list_practice_sessions`・`get_practice_session`・`get_practice_records`） | 運営用RPC（トークン認可。`admin_*` は交流戦用10＋`admin_set_mode` の**11本**）＋ログイン／ログアウトRPC（`team_login`・`team_logout`）＋チーム読み取りRPC（`get_team`）＋チーム管理RPC（開発者PIN。`dev_*` 6本）＋練習のRPC（`practice_*` 11本〔`practice_set_all_participation` を含む〕＋`practice_get_state`＋`get_practice_view`）（2〜4章）。**17→11 の差は: `admin_verify_pin`→`team_login` に置換、練習の2本を廃止、フロントから呼ばれない旧RPC 4本（`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`）を削除（I-2）、`admin_set_mode` を追加**（8章に照合表） |
| 3 | `events`・`roster_members`・`matches`・`app_state`・`practice_sessions`・`private.admin_pin` | ＋`teams`・`private.team_pin`・`private.dev_pin`・`private.admin_token`・練習の4テーブル。`private.admin_pin` と `practice_sessions` は廃止。`app_state` をチーム別に作り替え |
| 4 | localStorage（選択名・練習の内容）、sessionStorage（運営PIN） | localStorage（覚えているチームID・選択名・運営のトークンとチームID・練習の未送信キュー・練習のサーバー状態の写し）。sessionStorage は使わない（5章） |
| 10 | `SupabaseEventRepository` ほか4種＋練習の読み取り | ＋チーム別購読・チーム読み取り・開発者ゲートウェイ・トークンストア・未送信キュー（6章） |

## 1. 予約語の一覧（Q-34。AC-108）

チームIDの検査は、**形式の検査（3〜30文字・`[a-z0-9-]`・先頭末尾が英小文字か数字）と予約語の検査**の両方を、DB（`public.is_valid_team_id` 相当の関数と CHECK）とドメイン（`src/domain/team/` の値オブジェクト）で行う（二重防御）。一覧は**1か所**（`src/domain/team/reserved-team-ids.ts`）に置き、DB のマイグレーションには同じ一覧を持つ（試験で両者の一致を検証する。`tests/` に一致検証を置く）。

予約語（AI決定 I-1。いずれも URL・画面・公開物のパスと衝突しうる、または誤操作を招く語）:

`admin` `administrator` `dev` `developer` `api` `app` `www` `login` `logout` `signin` `signout` `team` `teams` `new` `index` `public` `private` `static` `assets` `null` `undefined` `test` `root` `system` `supabase` `practice` `match` `event` `events` `help` `status` `docs` `icons` `vendor`

- 一致は完全一致（`kpc-admin` は許可。`admin` だけが不可）。
- 将来の追加は、一覧の追加とマイグレーションの追加で行う（既存チームIDが予約語になる場合は衝突しないことを事前確認する。作成済みのチームの改名は行わない）。

## 2. API定義（RPC）

呼び出し形式・エンベロープ（`{"ok": true, ...}`／`{"ok": false, "code": ...}`）・冪等性・直列化・revision の共通規約は既存の 1.1 のとおり。下記の変更を加える。

### 2.1 認可の方式（1.4 の変更）

| 項目 | before | after |
|---|---|---|
| 運営の認可 | 第1引数 `p_pin` を毎回検証 | 第1引数 `p_token`（`text`）。サーバーは SHA-256 でハッシュ化して `private.admin_token` を引き、行があればそのチームを認可対象とする（なければ `TOKEN_INVALID`）。**以降の操作はそのチームの events・練習の記録だけに及ぶ** |
| 認可の共通関数 | `private.check_pin(p_pin)` | `private.check_token(p_token) returns text`（チームID。無効なら NULL）。`private.check_team_pin(p_team_id, p_pin)`（ログイン用。チームごとの失敗ロック）。`private.check_dev_pin(p_pin)`（開発者用） |
| チーム越えの検査 | なし | `event_id` を受けるRPCは、`events.team_id` がトークンのチームと一致することを検査する。不一致は `NOT_FOUND`（他チームの存在を示さない） |
| 直列化のロック順 | PIN行 → イベント行 | トークン行（読み取りのみ。ロックしない）→ イベント行 → `app_state` 行（`admin_*`）。**`dev_delete_team` は先頭でそのチームの `events` 行→`app_state` 行の順に明示ロックしてから削除する**（A7。cascade の暗黙のロック順を `admin_*` と揃える）。**`practice_*`・`admin_set_mode` は先頭でチームの `app_state` 行を `FOR UPDATE`**（m-4。同じチームの練習の書き込みを直列化。`events`→`app_state` の順を逆にしない）。ログインはチームPIN行を `FOR UPDATE`。開発者RPCは dev_pin 行を `FOR UPDATE` |

### 2.2 エンドポイント一覧（1.1 の置き換え）

読み取り（公開キー。認可なし）:

| # | 名称 | 概要 | 呼び出す側 |
|---|---|---|---|
| R1 | `get_snapshot(p_team_id text, p_event_id uuid default null)` | **旧 `get_snapshot(p_event_id)` を置き換える。** チームの現在のイベント（`p_event_id` 指定時はそのチームのイベント）・名簿・試合表を同一時点で返す。イベントがそのチームに属さなければ `event: null`。戻りの形は 2.5 のまま（`api_version` は 1 のまま。`team_id` を追加するだけで互換） | `SupabaseEventRepository`・`SupabaseMatchTableRepository` |
| R2 | `events` の SELECT（テーブル単位の grant。`team_id` は追加の grant なしで読める。`team_id` で絞る） | イベント一覧 | `listSummaries(teamId)` |
| R3 | `get_team(p_team_id text)` | **新規。** チームの存在確認と公開情報。戻り `{"ok": true, "team": null \| {"id": ..., "display_name": ..., "mode": "practice"\|"match"\|null, "current_event_id": uuid\|null, "revision": n, "practice_revision": n}}`。公開ページのチーム決定（AC-011〜AC-018・AC-126・AC-142）と表示モード（AC-123・AC-124）に使う。存在しないチームは `team: null`（エラーにしない）。**SECURITY DEFINER**（`teams` には anon の権限を付けない。M-4・m-3）。引数は形式検証済みの TeamId だけを渡す規則（M-8。delta-design-team-auth.md 4章） | `TeamReader` |
| R4 | `get_practice_view(p_team_id text)` | **新規。** 公開ページの練習の表示用。戻りは 2.5 | `PracticeViewReader` |
| R5 | `practice_get_state(p_token text)` | **新規。** 運営ページの練習の画面用（名簿・参加状態・人ごとの設定・対戦設定・今日の全ラウンド・成績）。トークン認可の読み取り（`SECURITY DEFINER`）。戻りは 2.5 | `PracticeStateReader`（運営） |

書き込み（運営。`p_token`）:

| # | 名称 | 概要・before→after |
|---|---|---|
| W1 | `team_login(p_team_id text, p_pin text)` | **`admin_verify_pin` を置き換える。** 成功 `{"ok": true, "token": "…", "team_id": "…", "display_name": "…", "mode": …}`（トークンの平文はこの応答だけに現れる。DB にはハッシュだけ）。失敗 `{"ok": false, "code": "PIN_INVALID"\|"LOCKED", ...}`（`PIN_NOT_SET` は返さない）。**チームが存在しないときも、`team_pin` の行がないとき（空の DB の `kpc-yokohama` など）も、存在するチームの PIN 誤りも、同じ形の `PIN_INVALID` で返し、`remaining_attempts` を含めない**（S-1。**チームIDは秘密ではない**〔公開ページの URL・QR に載る〕。目的は PIN の総当たり耐性と、一覧 RPC・`teams` の直接読み取りを作らないこと。ID を指定した存在確認は `get_team` の仕様。M-4・A3）。形式不正は `VALIDATION`。失敗ロックは `private.team_pin` の行ごと（5回で60秒）。存在しないチームへの失敗は全体カウンタには数えない（チームの行がないため。総当たりの抑止は、bcrypt の計算（約0.1秒）を常に1回行って応答時間を一定にすることで行う） |
| W1b | `team_logout(p_token text)` | **新規。** そのトークンの行を削除する。すでに無ければ成功（冪等） |
| W2〜W4 | `admin_create_event(p_token, p_event_id, p_name)`・`admin_set_current_event(p_token, p_event_id)`・`admin_update_event_settings(p_token, p_event_id, …)` | 第1引数を `p_pin`→`p_token`。W2 は作成するイベントに `team_id` を入れる。W3 はそのチームの `app_state` を更新する（`mode` は変えない） |
| W6・W10〜W15 | `admin_set_current_round`・`admin_assign_rest_player`・`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`・`admin_rename_member`・`admin_restore_rename_member`（7本） | 第1引数を `p_pin`→`p_token`。他の引数・戻り・失敗コードは**変更なし**。すべて `event_id` のチーム検査を先頭で行う |
| W5・W7・W8・W9 | `admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot` | **削除**（オーケストレータ決定。フロントから呼ばれない旧RPCで、攻撃面を減らす。I-2）。マイグレーション14で旧署名を drop するだけで、新署名は作らない。番号 W5・W7・W8・W9 は欠番 |
| W16・W17 | `admin_upload_practice_session`・`admin_delete_practice_session` | **廃止**（練習会の廃止。AC-043） |
| W18 | `admin_set_mode(p_token text, p_mode text)` | **新規。** `p_mode` は `'practice'`／`'match'`。そのチームの `app_state.mode` を更新し、`app_state.revision` を +1（公開ページの表示が切り替わる。AC-123）。同じ値の再送は成功（冪等） |
| W19〜W29 | 練習のRPC（3章。W29 は全員の参加状態のバッチ） | **新規** |

開発者（第1引数 `p_pin`。引数名の規則は delta-design-db-migration.md 1章）:

| # | 名称 | 概要 |
|---|---|---|
| D1 | `dev_login(p_pin text)` | **新規。** 開発者PINの検証（ログインの成否確認用。状態は持たない）。成功 `{"ok": true}`。失敗 `DEV_PIN_INVALID`（残り回数は返さない）・`DEV_LOCKED`（`retry_after_seconds` 1〜600）・`DEV_PIN_NOT_SET` |
| D2 | `dev_list_teams(p_pin text)` | チームの一覧（ID・表示名・作成日時）。件数は上限なし（YAGNI） |
| D3 | `dev_create_team(p_pin, p_team_id, p_display_name, p_new_pin)` | チームを作成する。検査: チームID（形式・予約語・重複）、表示名 1〜20（`private.name_issue` の `team` 相当〔REQUIRED・TOO_LONG・INVALID_CHAR のみ〕。m-6・A4）、運営PIN 8〜64文字・制御文字なし。作成時に `teams`・`app_state`（mode は NULL）・`private.team_pin` の行を作る（1トランザクション）。失敗 `VALIDATION`（`field`）・`TEAM_ID_TAKEN`・`TEAM_ID_RESERVED` |
| D4 | `dev_rename_team(p_pin, p_team_id, p_display_name)` | 表示名のみ変更（`private.name_issue` の `team` 相当で検査。m-6・A4）。`teams` を更新し、そのチームの `app_state.revision` を +1（公開ページが表示名の変更を取得する）。チームIDの変更の操作は存在しない（AC-109）。不存在 `TEAM_NOT_FOUND` |
| D5 | `dev_reset_operator_pin(p_pin, p_team_id, p_new_pin)` | 運営PINを再設定し、失敗回数・ロックをリセットし、**そのチームの全トークンを削除**する（AC-029）。不存在 `TEAM_NOT_FOUND` |
| D6 | `dev_delete_team(p_pin, p_team_id, p_confirm_team_id text)` | `p_confirm_team_id` が `p_team_id` と一致しなければ `CONFIRM_MISMATCH`（何も削除しない。AC-133 はクライアントでも検査する二重防御）。一致すれば、**先頭でそのチームの `events` 行→`app_state` 行の順に明示ロック**（A7）してから `teams` を削除（cascade: events→matches・roster_members、app_state、練習の4テーブル、team_pin、admin_token） |
| D7 | `private.set_dev_pin_hash(p_hash text)` | **API 非公開**。開発者が SQL Editor で実行して初期値を設定する（4.3 の手順）。**平文の PIN を受け取らない**: 手元の `scripts/print-set-dev-pin-sql.mjs` が bcrypt（`$2a$`・cost 10）のハッシュを作り、SQL にはハッシュだけを渡す（M-3）。ハッシュの形式（`$2a$`・`$2y$` のみ。`$2b$` は pgcrypto の対応が未確認のため不可）を検査して保存し、失敗回数・ロックをリセットする |

開発者RPCの共通: 第1引数 `p_pin`（開発者PIN）は**毎回**検証する（トークンを発行しない。D4）。応答・エラー・サーバーログに入力値を含めない（AC-092）。失敗ロック（5回で10分）は `private.dev_pin` の1行で数える。**匿名による失敗ロックの誘発は仕様として受容する**（I-16）。**存在しないチームへの `team_login` の bcrypt ダミー計算による CPU 消費も受容リスク**（I-16）。

### 2.3 失敗コード（1.3 の追記）

| サーバーの `code` | クライアントの扱い（`GatewayErrorCode` → `AdminOperationError.kind`） | 画面での扱い |
|---|---|---|
| `TOKEN_INVALID` | `TOKEN_INVALID` → `TokenRejected`（`PinRejected` を置き換える） | 端末のトークンを破棄してログイン画面へ。「ログインの有効期限が切れたか、運営PINが再設定されました。もう一度ログインしてください」 |
| `PIN_INVALID`（ログイン） | `PIN_INVALID` → `PinRejected`（ログイン画面に留まる。**残り回数は表示しない**。サーバーが返さない。M-4） | 「チームIDまたはPINが正しくありません」 |
| `LOCKED` | 同左 → `Locked` | 「PINの入力に複数回失敗したため、N秒後に再試行してください」（チームごと） |
| `TEAM_NOT_FOUND` | 開発者RPC・`practice_*` 以外では `NOT_FOUND`（`Conflict`）。開発者ページでは `TeamNotFound` | 開発者ページ: 「そのチームは存在しません」 |
| `TEAM_ID_TAKEN`・`TEAM_ID_RESERVED` | `TeamIdTaken`・`TeamIdReserved`（`Validation` の仲間） | 作成フォームの「チームID」欄の直下に表示 |
| `DEV_PIN_INVALID`・`DEV_LOCKED`・`DEV_PIN_NOT_SET` | `DevPinRejected`・`DevLocked`・`ServiceUnavailable` | 開発者ログイン: 「開発者PINが正しくありません」（残り回数は出さない）「N分後に再試行してください」 |
| `CONFIRM_MISMATCH` | `Validation` | 「入力したチームIDが一致しません。削除していません」 |
| `RESULT_OUT_OF_RANGE` | `Validation` | 結果の範囲外（0〜30）。クライアント検証をすり抜けた場合の二重防御 |

## 3. 練習のRPC（トークン認可・チーム別・行単位。D5・D6）

**キューの詰まりの防止（M-6。DB 側の仕様）**: 未送信キューの再送が、対象が消えたことによる `NOT_FOUND` で失敗し続けると後続が送れなくなる。そのため W21・W22・W25・W26・W28 は、対象が無いときに `{"ok": true, "applied": false}` を返し、`practice_revision` を増やさない。**全 `practice_*` は先頭でチームの `app_state` 行を `FOR UPDATE`**（m-4）。名前・配列の入力検証: 人名・休みの人の名前は `private.name_issue` の `team` 相当（A4）、`p_members` ≤ 100 件、`round_no` 1〜200、`matches` ≤ `court_count` ≤ 25、`rest_names` ≤ 100 件（m-6）。クライアント側のキューの扱いは delta-design-practice-v2.md（担当2）。

練習の書き込みは**操作ごとの小さなRPC**に分ける。すべて `p_token` を第1引数に取り、トークンのチームの練習の記録だけを操作する。成功時は `app_state.practice_revision` を +1 し（公開ページへの通知源。`app_state` は Realtime の購読対象）、`{"ok": true, ...}` を返す。**冪等**（同じ引数の再送は同じ結果）。同じ試合・同じ人への保存は後から保存した内容が残る（行単位の上書き。AC-128）。未送信キューの再送を可能にするため、**主キーは端末が採番した uuid**（`member_id`・`match_id`）を使う。

| # | 名称 | 引数 | 概要 |
|---|---|---|---|
| W19 | `practice_upsert_member` | `p_token`, `p_member jsonb`（`id`・`name` 1〜20・`gender` `M`/`F`/`U`・`settings`・`position`） | 名簿に1人を追加・修正する。**新規の人は `participating = false` で作る**（AC-120）。既存の人の `participating` は変えない。**既存の人の `settings` も上書きしない**（設定の更新は W28 だけ）。**`ROSTER_FULL`・`DUPLICATE` の検査は、改名の伝播など最初の書き込みより前に行う**（A5。失敗を `return` で返しても先の書き込みはコミットされるため）。**名前が変わったとき（改名）は、同じトランザクションで、そのチームの `practice_matches` の4名と `practice_rounds.rest_names` の旧名を新名に更新する**（削除のときだけ名前のスナップショットを残す。担当1 M-4）。名前は `private.name_issue` の **`team` 相当**（REQUIRED・TOO_LONG・INVALID_CHAR のみ。区切り文字と OPEN は許可。A4）で検査（m-6）。名簿は100名まで（超過は `ROSTER_FULL`）。同名（正規化後の完全一致）は `DUPLICATE`。`settings` は人ごとの設定（4種。jsonb。3.1）。固定ペアの矛盾（自己指定・ペアにしない相手との重複）は `VALIDATION` |
| W20 | `practice_import_members` | `p_token`, `p_members jsonb`（最大100件） | CSV 取込。名簿に無い人だけを `participating = false` で追加し、すでにいる人（完全一致）は変更しない（AC-135）。100名を超える分は追加せず、戻りに `skipped` の件数を返す |
| W21 | `practice_delete_member` | `p_token`, `p_member_id uuid` | 名簿から外す。作成済みの試合の4名の名前は残る（スナップショット）。すでに無ければ成功（`applied: false`） |
| W22 | `practice_set_participation` | `p_token`, `p_member_id uuid`, `p_participating boolean` | 参加/不参加のトグル（AC-048）。サーバーに保存され、日が変わっても戻らない（AC-121）。人が存在しなければ成功（`applied: false`。下記の「キューの詰まりの防止」） |
| W23 | `practice_set_matchups` | `p_token`, `p_matchups jsonb`（6通りの許可/禁止） | 試合全体の対戦種類設定。キーは固定の6つで、欠けているキーは `VALIDATION` |
| W24 | `practice_save_round` | `p_token`, `p_round jsonb`（`play_date` `YYYY-MM-DD`（JST）、`round_no`、`court_count`、`rest_names` 配列、`matches` 配列〔`id`・`court`・`p1a`・`p1b`・`p2a`・`p2b`・`score1`・`score2`〕） | 1ラウンドを保存する（組んだとき・作り直し・2人の入れ替えのとき）。同じ `(play_date, round_no)` があれば**そのラウンドの試合を置き換える**（作り直した試合は結果なしに戻る: クライアントが `score*` を null で送る）。保存後、**チームの総試合数が1万を超えたら、古い試合（`play_date` 昇順→`round_no` 昇順）から削除する**（AC-138。削除と挿入は同じトランザクション）。ラウンド番号は端末が日ごとに 1 から採番して送り、サーバーは `round_no` が 1〜200 であることと、`play_date` が「今日（JST）から7日前まで、未来は1日まで」であることを検査する（未送信キューの再送が日付をまたぐ場合でもラウンドを失わないための許容。I-21） |
| W25 | `practice_set_result` | `p_token`, `p_match_id uuid`, `p_score1 smallint`, `p_score2 smallint` | 試合の結果を保存する（結果あり）。0〜30 の整数。範囲外は `RESULT_OUT_OF_RANGE`。**試合が無ければ成功（`applied: false`。`NOT_FOUND` を返さない。M-6）** |
| W26 | `practice_clear_result` | `p_token`, `p_match_id uuid` | 結果を消す（結果なしに戻す。AC-105）。すでに結果なしなら成功。試合が無ければ成功（`applied: false`） |
| W27 | `practice_clear_all` | `p_token` | そのチームの練習の試合・ラウンドをすべて消す（AC-130）。名簿・対戦設定は消さない（「練習の記録」＝試合の記録。名簿は消さない旨を画面の確認文に書く）。確認は画面の責務 |
| W28 | `practice_set_member_settings` | `p_token`, `p_member_id uuid`, `p_settings jsonb` | 人ごとの設定（入ってよいペア種類・ペアにしない相手・対戦させない相手・固定ペア）のみを更新する。不参加の人の設定も保持される（AC-122）。相手は `member_id` の配列で表す（相手が名簿にいなければ `VALIDATION`）。W19 に設定を含めると名簿の編集と同時更新で競合するため分ける（I-3） |
| W29 | `practice_set_all_participation` | `p_token`, `p_participating boolean` | **新規（m-1）。** チームの全員の参加状態を1回の操作で設定し、`practice_revision` を **1だけ** 増やす。戻りに `changed`（変わった人数）。AC-144 の「全員を参加／不参加」が使う（I-15 を置き換え） |

### 3.1 人ごとの設定の保存形（`practice_members.settings` jsonb）

```json
{
  "allowed_pair_kinds": ["MM", "FF", "MX"],
  "avoid_partners": ["<member_id>"],
  "avoid_opponents": ["<member_id>"],
  "fixed_partner": null
}
```
- `allowed_pair_kinds` の初期値は3種すべて（AC-056 の許可が初期値）。`fixed_partner` は `member_id` または null（1人につき1人。お互いに効く）。
- 検証は DB 側（関数 `private.practice_settings_issue`）とクライアントのドメイン（`MemberSettings`）の二重。
- 相手指定は `member_id` で持つため、改名しても効き続ける。人が削除されたら、その `member_id` は読み取り時に無視する（掃除は次の `practice_set_member_settings` で行う）。

### 3.2 日付・ラウンド番号（AC-131・AC-140・AC-141）

- 日付は **JST の `date`** で保存する。`play_date` はクライアントが `Asia/Tokyo` で決めて送る（端末の時計に依存するため、サーバーは今日から7日前まで・未来は1日までを検査する。W24・I-21）。
- 「今日」はサーバー側で `(now() at time zone 'Asia/Tokyo')::date` として決める（`get_practice_view`・`practice_get_state`）。「今のラウンド」は今日の最大の `round_no`（AC-140）。今日に1つも無ければ未開始。
- ラウンド番号は日ごとに1から。サーバーは `unique (team_id, play_date, round_no, court_no)` で二重採番を防ぐ。2端末が同時に「次の試合を組む」を押して同じ `round_no` を送った場合、**後から保存した内容がそのラウンドを置き換える**（後勝ち。AC-128）。

## 4. データストアスキーマ定義（2章の変更）

### 4.1 テーブル定義

#### `public.teams`（新規）
| カラム | 型 | NULL | 制約・備考 |
|---|---|---|---|
| `id` | text | NOT NULL | 主キー。CHECK: `^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$`（3〜30文字・先頭末尾は英小文字か数字）かつ予約語（1章）でない。作成後は変更しない（更新RPCが存在しない。UPDATE のトリガーで `id` の変更を拒否する） |
| `display_name` | text | NOT NULL | CHECK: 前後空白除去後 1〜20文字 |
| `created_at` | timestamptz | NOT NULL | 既定 `now()` |

#### `public.events`（変更）
- ＋`team_id text not null references public.teams(id) on delete cascade`。インデックス `events_team_id_idx(team_id, created_at)`（チームごとの一覧）。`roster_members`・`matches` は変更なし（events 経由で帰属）。

#### `public.app_state`（作り替え）
| カラム | 型 | NULL | 既定値 | 備考 |
|---|---|---|---|---|
| `team_id` | text | NOT NULL | — | **主キー**。外部キー `teams(id)` on delete cascade |
| `current_event_id` | uuid | NULL | NULL | 外部キー `events(id)` on delete set null。**そのイベントの `team_id` が一致すること**（トリガーで検査） |
| `mode` | text | NULL | NULL | CHECK: `mode in ('practice','match')`。NULL は未選択（「まだ公開されていません」。AC-124） |
| `revision` | bigint | NOT NULL | `1` | 現在イベント・モード・チーム表示名の変更の通知源 |
| `practice_revision` | bigint | NOT NULL | `1` | 練習の記録の変更の通知源（W19〜W29 が +1）。公開ページの練習の再取得の契機 |
| `updated_at` | timestamptz | NOT NULL | `now()` | |
- 旧 `id boolean` 列と「1行しか持てない」CHECK は廃止する。Realtime の購読対象は変わらない（`events`・`app_state`）。

#### `private.team_pin`（新規。旧 `private.admin_pin` の置き換え）
| カラム | 型 | 備考 |
|---|---|---|
| `team_id` | text | 主キー。外部キー `teams(id)` on delete cascade |
| `pin_hash` | text | NOT NULL。bcrypt |
| `failed_count`・`locked_until`・`updated_at` | smallint・timestamptz・timestamptz | 旧 `admin_pin` と同じ意味（チームごと） |

#### `private.dev_pin`（新規）
| カラム | 型 | 備考 |
|---|---|---|
| `id` | boolean | 主キー。CHECK: `id`（1行のみ） |
| `pin_hash` | text | NOT NULL。bcrypt。**行は `private.set_dev_pin_hash` が作る（マイグレーションでは作らない）** |
| `failed_count`・`locked_until`・`updated_at` | | 5回失敗で `locked_until = now() + 10分` |

#### `private.admin_token`（新規）
| カラム | 型 | 備考 |
|---|---|---|
| `token_hash` | text | 主キー。SHA-256（`encode(digest(token,'sha256'),'hex')`）。平文のトークンは保存しない |
| `team_id` | text | NOT NULL。外部キー `teams(id)` on delete cascade（チーム削除で全失効） |
| `created_at` | timestamptz | 既定 `now()` |
- インデックス `admin_token_team_id_idx(team_id)`（PIN再設定での全削除）。トークンは 32 バイトの乱数（`gen_random_bytes(32)` を16進化）。有効期限の列は持たない（AC-113）。
- `check_token` は主キーの等値検索のみ（タイミング攻撃は、ハッシュ値の比較であり平文の比較ではないため実害が小さい。I-4）。

#### 練習のテーブル（新規。`public` スキーマ。RLS 有効・**anon・authenticated に SELECT を付与しない**。読み取りは R4・R5 の RPC のみ。D6）
`public.practice_members`

| カラム | 型 | 制約・備考 |
|---|---|---|
| `team_id` | text | NOT NULL。**`references public.teams(id) on delete cascade`**（A14） |
| `id` | uuid | 端末採番。主キー `(team_id, id)` |
| `name` | text | CHECK: 1〜20文字。一意制約 `(team_id, name)` |
| `gender` | char(1) | CHECK: `M`・`F`・`U`（`U` 未設定。判定では男として扱う: ドメイン） |
| `participating` | boolean | NOT NULL 既定 `false`（AC-120） |
| `settings` | jsonb | NOT NULL 既定は 3.1 の初期値 |
| `position` | integer | 並び順（登録順）。CHECK: 0〜99 |
- 名簿の上限100名は、W19・W20 の中で `count(*)` で検査する。

`public.practice_settings`: `team_id`（主キー。**`references public.teams(id) on delete cascade`**。A14）・`matchups jsonb`（6キー。初期値は全て true）・`updated_at`。

`public.practice_rounds`: `team_id`（**`references public.teams(id) on delete cascade`**。A14）・`play_date date`・`round_no smallint`（CHECK 1〜200）・`court_count smallint`（1〜25）・`rest_names text[]`（CHECK `cardinality <= 100`）・`created_at`。主キー `(team_id, play_date, round_no)`。

`public.practice_matches`

| カラム | 型 | 制約・備考 |
|---|---|---|
| `team_id` | text | **`references public.teams(id) on delete cascade`**（A14）。`practice_matches` はこの外部キーと、下の `practice_rounds` への外部キーの両方を持つ |
| `play_date`・`round_no` | | `(team_id, play_date, round_no)` で外部キー `practice_rounds`（on delete cascade） |
| `id` | uuid | 端末採番。主キー `(team_id, id)` |
| `court_no` | smallint | CHECK 1〜25。一意制約 `(team_id, play_date, round_no, court_no)` |
| `p1a`・`p1b`・`p2a`・`p2b` | text | 4人の名前（スナップショット。名簿から外れても残る） |
| `score1`・`score2` | smallint | NULL 可。CHECK: 両方 NULL か、両方 0〜30（**結果あり＝両方が入っている**。一方だけは不可。動かさなかった側は 0 としてクライアントが送る。AC-069） |
- 結果あり／なしは `score1 is not null`（列を増やさない。I-5）。
- インデックス `practice_matches_order_idx(team_id, play_date, round_no)`（1万件の古い順削除と今日の抽出）。

### 4.2 ER図（追記）

```mermaid
erDiagram
    teams ||--o{ events : "チームの交流戦 (CASCADE)"
    teams ||--|| app_state : "現在のイベント・モード"
    teams ||--o{ practice_members : "名簿 (CASCADE)"
    teams ||--o| practice_settings : "対戦種類"
    teams ||--o{ practice_rounds : "ラウンド (CASCADE)"
    practice_rounds ||--o{ practice_matches : "試合 (CASCADE)"
    teams ||--|| team_pin : "運営PIN (private)"
    teams ||--o{ admin_token : "ログイン (private)"
```
（`dev_pin` は teams と関係を持たない独立の1行。）

### 4.3 マイグレーション方針（2.3 の変更）

既存の 10 本は編集しない。**新規は1ファイル `20261210100000_team_mode.sql` だけ**（C-2）。**ファイルの先頭に `begin;`、末尾に `commit;` を明記する**（A15。節 A の temp table は `on commit drop`）。全体が1トランザクションで適用され、失敗時は何も適用されない。ファイル内の節 A〜K の構成・内容は delta-design-db-migration.md 1章が正（旧区分 11〜17 は節として残す）。本番への適用は、**全段階（S1〜S9）の完了後に1回**、PR で全検査が緑になってから DB を適用し、すぐ `main` へマージして配信する（D2・M-7。途中の段階を単独で本番に適用しない）。

| 節 | 内容（段階） |
|---|---|
| A | 前提検査（`practice_sessions` が空・`private.admin_pin` が1行）と移行前の件数・ハッシュの保存（temp table）。**破壊的処理の前に `raise exception`**（M-2） |
| B | `teams` 作成（RLS 有効・anon の権限なし）、`kpc-yokohama`（表示名「KPC」）の作成（S1） |
| C | `private.team_pin`・`dev_pin`・`admin_token` の作成と RLS（**`team_pin` の作成・列・RLS はここだけ**。M-1） |
| D | `events.team_id` の追加と全 events の `kpc-yokohama` への更新、`app_state` の作り替え（**`mode = 'match'`**。m-6）、`admin_pin` のハッシュ行の `team_pin` への移送、旧 `admin_pin`・`check_pin`・`set_admin_pin`・`admin_verify_pin` の削除（S1） |
| E | `private.check_token`・`check_team_pin`・`check_dev_pin`・`set_team_pin`・`set_dev_pin_hash`（S1。拡張関数は `extensions.` で修飾。M-5）。**`private.touch_event(p_event_id uuid, p_matches_changed boolean)` は署名・本体とも変更しない** |
| F | `get_team`（SECURITY DEFINER）・`team_login`・`team_logout`・`get_snapshot(p_team_id, p_event_id)`（旧署名を drop して作り直し）と実行権限（S2） |
| G | `admin_*` の10本を `p_token` 署名で作り直す（旧署名を drop）。旧4本は drop だけ。`admin_set_mode`。実行権限（S2） |
| H | 開発者RPC D1〜D6 と実行権限（S3） |
| I | 練習の4テーブル、RLS、`private.practice_settings_issue`。`practice_sessions` と旧RPC を削除（S6） |
| J | W19〜W29・`get_practice_view`・`practice_get_state` と実行権限（S6） |
| K | 末尾検査（`_mig_before` との比較。m-7） |

- 「DB が先、フロントが後」の原則は維持するが、**今回は署名の変わるRPCを置き換える**ため、DB 適用から配信完了まで旧フロントは動かない（D2）。停止の見積もりは「配信完了＋最大約10分（Pages のキャッシュ）」。手順書（delta-design-release.md）に「切替前に `scripts/backup-prod-json.mjs` で REST の JSON と `private.admin_pin` のハッシュ行・全テーブルの行の JSON を Temp に保存（秘密ファイル。切替確認後に削除）」を書く。**ロールバック（A9）**: 適用の途中で失敗したら何も変わらない（1トランザクション）。適用後の問題は前進の修正（ダウンマイグレーションは作らない）。バックアップは REST の JSON と、DB 接続での全テーブル行の JSON（この環境は Docker がなく `supabase db dump` は手元で使えない）。JSON からの戻しは、本当に必要なときだけの手作業の手順（delta-design-release.md）。

- 移行の前後一致の検証（AC-007）: **CI の `db-test` の移行リハーサル**（`scripts/rehearse-migration.mjs`。旧10本適用後に本番相当のシード〔大会「テスト」一式と旧運営PINのハッシュ〕を投入し、新マイグレーションを適用して、前後の件数・PIN 照合・RPC を検証。delta-design-tests.md 6章）と、本番スモーク（`scripts/snapshot-prod-before.mjs` の記録と `scripts/smoke-prod-rpc.mjs` の比較）。PENDING-001 はこの `db-test` で解消する（C-1）。
- 本番への**開発者PINの投入**は、マイグレーションに含めない。手順（値をどのファイルにも書かない。M-3）: (1) ローカルで環境変数 `DEV_PIN_VALUE` に値を設定する。(2) `node scripts/print-set-dev-pin-sql.mjs` が、手元で bcrypt（`$2a$`・cost 10）のハッシュを作り、`select private.set_dev_pin_hash('<ハッシュ>');` だけを標準出力に出す（平文は DB・ログ・標準出力に出ない）。(3) 出力を Supabase の SQL Editor に貼って実行し、念のため履歴・保存済みクエリから削除する。(4) 値は手順書・チャット・コミットに残さない。(5) 投入前はチームを作れない（`DEV_PIN_NOT_SET`）旨を運営の準備手順に書く。運営PINの `kpc-yokohama` への引き継ぎはハッシュの移送だけで、再設定の操作は要らない。ロックの復旧手順（値を含まない SQL）は delta-design-release.md 7章。
- テスト: pgTAP は既存9ファイル（01〜09。実体は `01_rls_and_grants`・`02_pin_and_lock`・`03_rpc_read`・`04_rpc_admin_event_and_settings`・`05_rpc_admin_match_table`・`06_atomicity_and_idempotency`・`07_rpc_roster_import_and_open_propagation`・`08_rpc_rename_member`・`09_rpc_practice_sessions`）のうち、01・03〜08 を新署名・チーム分離に更新し、**02 は運営PIN（`check_pin`）の試験から、チームPIN・開発者PIN・トークン（`check_team_pin`・`check_dev_pin`・`check_token`）の試験に書き換え、09 は廃止して練習v2の試験に置換する**（練習会の廃止）。新規に「チーム分離（2チーム）」「トークンの発行・失効・チーム越え拒否」「開発者RPC（運営トークンでの拒否）」「移行の前後一致」「練習のRPC（行単位上書き・1万試合の古い順削除・結果の範囲・冪等）」を追加する（既存の `seed.sql` を作らない方針は維持。試験用の PIN は試験内のトランザクションで設定してロールバック）。

### 4.4 RLS・権限（2.4 の変更）

| 対象 | before | after |
|---|---|---|
| SELECT ポリシー | `events`・`roster_members`・`matches`・`app_state` | **`teams` には付けない**（RLS 有効・ポリシーなし・anon の権限なし。M-4・m-3。公開側の読み取りは SECURITY DEFINER の `get_team` だけ） |
| 練習の4テーブル | — | RLS 有効・ポリシーなし・**権限なし**（anon・authenticated から全権限を剥奪）。読み取りは SECURITY DEFINER の R4・R5 だけ（チームの範囲で絞る） |
| 関数の実行権限 | `get_snapshot`・読み取り3本・`admin_*` 17関数 | `get_snapshot`・`get_team`・`get_practice_view`・`team_login`・`team_logout`・`admin_*`（10本＋`admin_set_mode`）・`practice_*`（W19〜W29 と `practice_get_state`）・`dev_*`（D1〜D6）を anon・authenticated に付与。`private` の関数・`set_dev_pin_hash`・`set_team_pin`・`set_team_pin_hash`（SQL だけの運営 PIN 再設定用。A8）は付与しない |
| `private` スキーマ | API 非公開 | 変更なし（`dev_pin`・`team_pin`・`admin_token` もここ） |
| `get_snapshot` | SECURITY INVOKER | 同じ。`events`・`roster_members`・`matches`・`app_state` の SELECT で動く（`teams` には anon の権限がないため参照しない） |
| `get_practice_view` | — | **SECURITY DEFINER**（練習のテーブルに anon の権限がないため）。`set search_path = ''`。戻りに含めるのは公開情報（名簿の名前・性別・参加/不参加・今日の試合・通算成績）だけで、人ごとの設定・`member_id`・トークンは含めない |
| 検証（pgTAP） | RLS の許可・拒否 | ＋anon が練習のテーブルを直接 SELECT・INSERT できない／`private` の3表に到達できない／運営トークンで `dev_*` が拒否される／チームAのトークンでチームBのイベント・練習が操作できない |

### 4.5 `get_snapshot`・`get_team`・練習の読み取りの JSON 契約（2.5 の追記）

- `get_snapshot(p_team_id, p_event_id)` の戻り: 既存の形（`api_version`: 1）に `team_id` を追加するだけ。`current_event_id` はそのチームの `app_state.current_event_id`。
- `get_team`: 2.2 R3 のとおり。
- `get_practice_view(p_team_id)`（`api_version`: 1）:

```json
{
  "api_version": 1,
  "today": "2026-12-08",
  "members": [ { "name": "山口", "gender": "M", "participating": true } ],
  "current_round": { "round_no": 3, "rest_names": ["…"],
    "matches": [ { "court": 1, "p1a": "…", "p1b": "…", "p2a": "…", "p2b": "…", "score1": 11, "score2": 9 } ] },
  "today_rounds": [ { "round_no": 1, "rest_names": [], "matches": [ … ] } ],
  "standings": [ { "name": "山口", "wins": 5, "losses": 2, "draws": 1, "points_for": 80, "points_against": 61 } ]
}
```
- `current_round` は今日（JST）の最大の `round_no`。今日に試合がなければ `null`（AC-140）。`today_rounds` は今日の全ラウンド（名前を選んだ人の試合の抽出はクライアント）。`score1`・`score2` が null は結果なし（AC-078）。
- `standings` は**サーバー側で全期間を集計**する（AC-132。結果ありの試合だけ。同点（0対0を含む）は引き分け（`draws`）として数え、勝敗には数えず得点・失点に含める。並び順は勝数降順→得失点差降順→名前）。**転送量**: 1チーム最大1万試合の生データを毎回運ばないため（旧設計の `get_practice_records` は全練習会の記録を毎回取得していた）、集計結果と今日の試合だけを返す。名前の集計は名前の完全一致（既存どおり）。
- `standings` の各行は `draws`（引き分け数）を持つ（オーケストレータ決定。通算・人ごとの成績に引き分けを含める）: `{ "name", "wins", "losses", "draws", "points_for", "points_against" }`。`practice_get_state` の `standings` も同じ形。
- `practice_get_state(p_token)`: 上記に加え、`members` に `id`・`settings` を含め、`matchups` と、日付をまたぐ「過去のラウンド」を返さない（運営の画面は今日のラウンドを編集対象とする。過去の日の編集は対象外。I-6）。

### 4.6 Realtime とポーリング（2.6 の変更）

| 項目 | before | after |
|---|---|---|
| 購読対象 | `events`（INSERT・UPDATE）、`app_state`（UPDATE） | 同じ。**チームでフィルタする**: `events` は `team_id=eq.<チームID>`、`app_state` は `team_id=eq.<チームID>`（postgres_changes の `filter`） |
| 通知源 | `events.revision`・`app_state.revision` | ＋`app_state.practice_revision`（練習の変更）。モードの変更・チーム表示名の変更は `app_state.revision` |
| 閲覧側の動作 | 通知を契機に `get_snapshot` を再取得 | 通知を契機に、表示中のモードに応じて再取得する: `get_team`（モード・表示名・revision）→ モードが `match` なら `get_snapshot`、`practice` なら `get_practice_view`。モードが変わったときは両方を取り直す |
| ポーリング | 30秒（失敗時 30→60→120秒） | **公開側の `get_team` は15秒ごと、失敗時のバックオフの上限は30秒**（15→30秒。m-5。Realtime の取りこぼしを最大約15秒で補い、AC-037 の「30秒以内」に余裕を持たせる）。`revision`・`practice_revision` が変わったときだけ詳細を再取得する（通信量を抑える）。試算: 約50接続で約3.3回/秒の軽い読み取り。運営ページの Realtime 失敗時の補完は従来どおり |
| 運営ページの購読 | イベントの変更（他端末の変更の反映） | ＋`practice_revision` の通知で `practice_get_state` を再取得（同じチームの別端末の練習操作を反映。AC-042）。**自端末の変更でも通知が来る**ため、版数が自分の最後の保存の戻り値と同じなら再取得を省く |
| 規模の試算 | 1イベント約15,000メッセージ | 練習は1操作で1通知。1回の練習で名簿の編集・トグル・結果の入力を合わせて数百操作・約50接続 → 約1万メッセージ。複数チームの同時利用でも Free の月200万メッセージの数%未満。**ドラムロールの操作**は「操作が止まって確定した時点」で1回だけ保存する（回している途中では送らない。GUI 設計）ため、通知が膨らまない |

- 判定の方法（I-14）: `app_state` の UPDATE の `old` には主キー（`team_id`）しか入らない。通知を受ける側は、直前に見た `revision`・`practice_revision` を保持し、新しい値と比べて増えていれば `get_team` を再取得する。Realtime とポーリングの併用で、通知の取りこぼしは15秒ごとのポーリングで補われる（失敗時のバックオフでも30秒以内）。

### 4.7 ブラウザ保存領域（2.8 の変更）

| 保存領域 | キー | 値 | 寿命 | 設計 |
|---|---|---|---|---|
| localStorage | `pickle.viewer.team.v1` | 覚えているチームID（文字列） | 利用者が消すまで／削除済みチームが見つかったとき消す | `LocalStorageTeamStore`（公開ページ。AC-016〜AC-018・AC-142） |
| localStorage | `pickle.viewer.selectedName.v2` | `{teamId, name}`（JSON） | 同上 | `LocalStorageNameStore`。**表示するチームが保存された `teamId` と異なるとき、名前を捨てる**（AC-127）。旧キー `pickle.viewer.selectedName.v1` は起動時に削除 |
| localStorage | `pickle.admin.session.v1` | `{token, teamId}`（JSON） | ログアウトまでまたは `TOKEN_INVALID` まで | `LocalStorageAdminTokenStore`（**PIN は保存しない**。AC-024）。別のチームへのログイン成功時は上書きし、先のトークンはサーバーでも失効を試みる（`team_logout`。失敗は無視してよい。端末からは確実に消える。AC-114・AC-136） |
| localStorage | `pickle.admin.practiceQueue.v1.<チームID>` | 未送信の練習の変更の配列（RPC 名＋引数＋採番済み uuid＋追加時刻） | 送信が完了するまで | `LocalStoragePracticeQueueStore`。先頭から順に再送し、成功した分を取り除く。`TOKEN_INVALID` のときは**消さずに保持**してログイン画面へ（再ログイン後に再送。AC-041）。ほかの拒否（`VALIDATION` 等）は、キューに残したまま画面に示す。**`{"ok": true, "applied": false}` は成功としてキューから取り除く**（I-19。クライアントの扱いは担当2の設計） |
| localStorage | `pickle.admin.practiceState.v1.<チームID>` | `practice_get_state` の戻り（名簿・試合・結果・成績。JSON）。成功のたびに上書き（T-146。DS-118） | 運営のログアウト・別チームのログインで前チーム分を消す。トークン無効・ロックでは残す（DS-124） | `LocalStoragePracticeStateCache`（ポート `PracticeStateCache`。`save`・`load`・`clear`）。`SupabasePracticeStateReader` が COMMUNICATION／TIMEOUT／SERVICE_UNAVAILABLE のときだけ `fromCache: true` で返す。`start()` の初回表示だけに使う（DS-121）。名簿の名前・成績が端末に残る |
| localStorage | `pickle.admin.lastTeamId.v1` | 直近にログインしたチームID（文字列。ログイン画面の初期入力用。PIN は保存しない。Step2 追加 D-T10） | 利用者が消すまで | 運営のログイン画面（`login-state.ts`）。トークンとは別に保持し、ログアウトしても残す |
| localStorage（削除対象） | `pickle.practice.index.v1`・`pickle.practice.session.<ID>.v1` | 旧版の練習会 | **起動時に削除**し、読み込まない（AC-134） |
| sessionStorage（削除対象） | `pickle.admin.pin.v1` | 運営PIN（平文） | 起動時に削除（PIN保持の廃止） |
- 開発者ページ: 開発者PINは**メモリ内のみ**（変数）。localStorage・sessionStorage に書かない（AC-116）。

### 4.8 外部サービス連携・ラッパー（3章の変更）

- 認証方式は変わらない（公開キー＋RPC の引数でトークン／PIN）。Supabase Auth は使わない。
- ラッパー（ポート）の追加は delta-object-design.md。`supabase-js` の型をドメイン・アプリケーション層へ漏らさない方針は維持。
- タイムアウト・リトライ: 書き込み15秒・読み取り10秒を維持。**練習の書き込み（W19〜W29）は、通信失敗・タイムアウト・サービス停止のとき自動で再送する**（冪等のため安全。未送信キューが担う。再送間隔は 5→10→20→40→60秒の上限。通信回復の検知〔`online` イベント〕でも即時再送）。交流戦の運営RPC の既存の方針（結果不明のときは再取得してから再操作）は変えない。

## 5. リポジトリ具象実装方針（4章の変更）

| 対象 | before | after |
|---|---|---|
| `SupabaseEventRepository`・`SupabaseMatchTableRepository` | `get_snapshot(p_event_id)`・`events` の SELECT | **コンストラクタまたはメソッド引数でチームIDを受ける**（インターフェースのメソッドにチームIDを加える）。`get_snapshot(p_team_id, p_event_id)`・`events` を `team_id` で絞る |
| `SupabaseEventChangeNotifier` | `events`・`app_state` を購読 | チームでフィルタして購読（4.6）。`PracticeChanged` の通知を追加 |
| `SupabaseAdminCommandGateway` | 全コマンドが `p_pin` | 全コマンドが `p_token`。`login(teamId, pin)`・`logout(token)`・`setMode`・チーム検査の失敗（`NOT_FOUND`）。結果マッパーに `TOKEN_INVALID` を追加 |
| `SupabasePracticeSessionRepository`（読み取り） | 練習会の一覧・本体・記録 | **廃止し、`SupabasePracticeViewReader`（R4）と `SupabasePracticeStateReader`（R5）に置き換える** |
| `SupabasePracticeUploadGateway`・`LocalStoragePracticeSessionStore` | アップロード／端末の複数練習会 | **廃止**。`SupabasePracticeCommandGateway`（W19〜W29）と `LocalStoragePracticeQueueStore` に置き換える |
| `SessionStorageAdminPinStore` | PIN を sessionStorage に保持 | **廃止**。`LocalStorageAdminTokenStore`（4.7） |
| 新規: `SupabaseTeamReader`（R3）・`SupabaseDevGateway`（D1〜D6）・`LocalStorageTeamStore` | — | 公開ページのチーム決定・開発者ページ |
- データマッピング: 練習の行 ↔ ドメインの `PracticeRecord`（練習の記録の集約。delta-ddd-modeling.md）は、インフラの `PracticeRowMapper` が行う。JSON の `schemaVersion` は不要になる（行単位のため）。
- クエリ: **交流戦のイベント一覧 `listSummaries(team)` は現行どおり `created_at` 降順・上限100件**（チームで絞るだけ。現行 4.1 のとおり。旧「先頭200件」は廃止する練習会の一覧 R4 の上限だった）。`dev_list_teams` はページネーションなし（YAGNI）。練習の読み取りはサーバー集計のため件数の制限は不要（1万試合の集計は DB で行う）。

## 6. 公開時の注意と既存設計への影響の確認（5章の変更）

- `check:dist`: 閲覧バンドル・運営バンドル・開発者バンドルの3エントリで、RPC 名の禁止語を更新する（閲覧: 書き込み・認可系のRPC名と SheetJS・qrcode を含めない。**閲覧が使う読み取りRPC `get_team`・`get_practice_view`・`get_snapshot` と、その応答の項目名 `practice_revision` は許可**。運営: 開発者のコードと `dev_*` のRPC名を含めない）。**禁止語は現行 `VIEWER_FORBIDDEN_CONTENT`（`/\badmin_[a-z_]+/`）と同じ形で、RPC名を列挙した正規表現にする**（`\bpractice_` や `\bset_` のような広い語は、応答の項目名 `practice_revision`・ライブラリ内の語に誤検出するため使わない。例: `/\b(admin_[a-z_]+|dev_(login|list_teams|create_team|rename_team|reset_operator_pin|delete_team)|team_login|team_logout|practice_(upsert_member|import_members|delete_member|set_participation|set_all_participation|set_matchups|save_round|set_result|clear_result|clear_all|set_member_settings|get_state))\b/`）。全ファイルを走査する `FORBIDDEN_RULES` には `admin_token`・`dev_pin`・`team_pin`・`token_hash` を追加する。**`private.` の単純な語は、バンドルされたライブラリの文字列に現れうるため使わず、`/private\.(admin_token|team_pin|dev_pin|check_|set_)/` の形にする**（現行の `pin_hash`・`set_admin_pin`・`admin_pin` の3語はそのまま維持。`team_pin`・`dev_pin` の表にも `pin_hash` 列があるため既存規則でも検出される）。詳細は delta-program-structure.md。
- 既存の `get_practice_records`・`list_practice_sessions`・`get_practice_session`（旧R4〜R6）は廃止（マイグレーション16）。
- インフラ設計内の整合: delta-object-design.md の `AdminCommandGateway`（`p_token` 化）・新しいポートと、本書 2〜5 章のRPC・テーブルが対応する。
- 未確認事項（実装WFで検証）: (1) postgres_changes の `filter`（`team_id=eq.…`）が `app_state` の主キー付け替え後も動くこと。(2) `team_login` の応答時間が、チームの存在の有無で変わらないこと（bcrypt のダミー計算）。(3) 1万試合の `standings` 集計の応答時間（インデックスで足りる見込み）。(4) 本番の SQL Editor の履歴削除の操作手順。(5) `gen_random_bytes`・`digest` に使う `pgcrypto` が既存で有効なこと（マイグレーション1で有効化済み）。

## 7. AI決定の一覧

| # | 決定 | 根拠 |
|---|---|---|
| I-1 | 予約語を34語に決める（1章） | Q-34（設計で決める）。URL・パス・画面語と衝突する語を安全側に含める |
| I-2 | **（オーケストレータ決定により改訂）** フロントから呼ばれない旧RPC W5・W7・W8・W9（`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`）は**削除する**（署名を作り直さない）。ゲートウェイの `renameSlot`（W8）も削除対象 | 呼ばれていない書き込みRPCを新しい認可方式で作り直すと、テストと攻撃面が増えるだけ。当初案（署名を変えて残す）は取り下げ |
| I-3 | 人ごとの設定の更新を専用RPC（W28）に分ける | 名簿の編集と同時操作で設定が巻き戻るのを防ぐ（行単位の後勝ち） |
| I-4 | トークンの検証は SHA-256 ハッシュの主キー検索（定数時間比較は行わない） | 平文でなくハッシュの照合であり、DB の読み取りだけではトークンを使えない（D3） |
| I-5 | 結果あり／なしは `score1 is not null` で表す（別列を持たない） | 列の不整合（結果ありなのに点数がない）を作れなくする |
| I-6 | 運営の練習画面の編集対象は「今日」のラウンドだけ。過去の日のラウンドの編集・表示は対象外 | 要件は「今日の試合」と通算成績。過去の日の編集の要件はない（YAGNI）。通算成績は全期間 |
| I-7 | 練習のテーブルは anon に SELECT を付与せず、読み取りを SECURITY DEFINER の RPC に限る | D6。チーム分離を RPC 内で担保し、公開キーでの全チーム読み取りを防ぐ |
| I-8 | 練習の書き込みは通信失敗時に自動再送（5→60秒の指数）し、`online` イベントでも即時再送 | AC-038〜AC-040。冪等な RPC のため安全 |
| I-9 | 存在しないチームへのログインは `PIN_INVALID`（区別しない）とし、bcrypt のダミー計算で応答時間を揃える | S-1。**チームIDは秘密ではない**。目的は PIN の総当たり耐性と、一覧 RPC・`teams` 直読を作らないこと（A3） |
| I-10 | `practice_clear_all` は試合・ラウンドだけを消し、名簿・対戦設定・参加状態は残す | 「練習の記録をすべて消す」（AC-130）は記録（試合）の全消去。名簿の削除まで含めると誤操作の被害が大きい（安全側）。確認文に「名簿は消えません」と明記する |
| I-11 | **オーケストレータ決定（委任）**: 名簿の人の ID（`member_id`）は端末が採番する uuid（文字列）で、サーバーの `practice_members.id` と一致させる。名簿から削除した人は**行ごと消す**（削除済み印は持たない）。過去の試合の4人の名前は、その時点の名前を `practice_matches` に残す（スナップショット）。delta-ddd-modeling.md の `MemberId`・`PracticeRoster` を本書に合わせた | サーバーの行 ID と一致させ、型の食い違い（数値 ↔ uuid）をなくす |
| I-12 | **オーケストレータ決定（委任）**: `get_practice_view`・`practice_get_state` の `standings` に `draws` を加える（通算・人ごとの成績に引き分けを含める） | 既存の `PlayerStanding` が `draws` を持つ。成績の項目を減らさない |
| I-13 | **オーケストレータ決定（委任）**: ペア決めの履歴の範囲は「今日（JST）のラウンド」。サーバーは今日の分だけをクライアントへ返す（`practice_get_state` の `today_rounds`。過去の日は返さない）。全期間は成績の集計だけ | 練習会の廃止で、履歴の単位が練習会1件から今日1日に変わる。実運用は1日1回の練習で挙動は実質同じ |
| I-14 | **オーケストレータ決定（委任）**: 公開ページへの反映は `app_state` の版数の Realtime 通知と15秒ポーリング（公開側 `get_team`。失敗時の上限30秒）の併用。Realtime の UPDATE の `old` には主キー（`team_id`）しか入らないため、種別の判定は、通知側が**直前に見た `revision`・`practice_revision` を保持して新しい値と比較**して行う（版数が増えていれば再取得の契機。`current_event_id`・`mode` の変化の判別は再取得した `get_team` の結果で行う）。通知を取りこぼしても15秒のポーリングが `get_team` の版数の比較で補う | `old` に主キーしかない制約のもとで、実機に依存しない判定にする |
| I-15 | **（Step5 で改訂）** 「全員を参加」「全員を不参加」（AC-144）は、バッチ RPC `practice_set_all_participation`（W29）で1回の操作・1回の `practice_revision` 増加にする（当初案の「人ごとに W22 を最大100件送る」は取り下げ） | 100件の送信は公開側の通知・再取得を100回起こし、途中の状態も見える。1回の RPC なら一貫した状態が1回で反映される（m-1） |
| I-16 | **匿名による失敗ロックの誘発は仕様として受容する**（m-3）。運営 `team_login`（チーム単位で60秒）・開発者 `dev_login`（10分）とも、誰でも失敗を重ねてロックを起こせる | 総当たりの抑止（5回で10分／60秒）を優先。影響は一時的なログイン不能に限られる。対策は強い PIN の運用（開発者ページで12文字以上を推奨表示）とロックの手動復旧手順（delta-design-release.md 7章） |
| I-16b | **存在しないチームへの `team_login` が、応答時間を揃えるために毎回 bcrypt（cost 10。約0.1秒）を1回計算することによる DB の CPU 消費は、受容リスクとする**（A6）。誰でも存在しないチームIDで連続して呼べるため、大量の呼び出しで DB の CPU を使わせうる。ログインの失敗ロックは行のあるチームにしか効かない。許容する理由: 想定規模（約50接続・数チーム）で影響が小さく、Supabase の接続・レート制限が外側にあり、ダミー計算を外すと存在の有無が応答時間で分かる（I-9）より、可用性への影響のほうが限定的。実運用で CPU 高負荷が出たら、Supabase の Rate Limit・ダミー計算の cost 引き下げを検討する | A6。I-16 と同じ考え方（匿名の誘発は仕様） |
| I-17 | RPC の引数名の規則: PIN は `p_pin`、新しい運営 PIN は `p_new_pin`、トークンは `p_token`。`check:dist` の禁止語（`admin_pin`・`dev_pin`・`team_pin` ほか）を関数名・引数名・応答の項目名に含めない。`dev_reset_team_pin`→`dev_reset_operator_pin` | 開発者バンドルが RPC 名・引数名を含むため、禁止語の検査と衝突する（担当1 M-1） |
| I-18 | 移行直後の `kpc-yokohama` の `mode` は `match`（交流戦） | 現行の公開ページは交流戦を表示している。`mode = NULL`（未選択）にすると切替の直後に「まだ公開されていません」になる（m-6） |
| I-19 | 対象が消えただけの失敗（結果・参加・設定・削除）は `{"ok": true, "applied": false}` の成功とし、`practice_revision` を増やさない | 未送信キューが `NOT_FOUND` で詰まるのを防ぐ（M-6）。クライアントは `applied: false` を拒否として扱わない |
| I-20 | DB 試験・統合試験・移行リハーサルを CI の `db-test`（ローカルの使い捨て Supabase）で行い、deploy はその成功を待つ。本番の資格情報は CI に渡さない | PENDING-001 の解消（C-1）。delta-design-tests.md 6章 |
| I-21 | **（Step5 4回目 MINOR 整理。オーケストレータ決定・委任）** `practice_save_round` の `play_date` の許容範囲を「今日（JST）から7日前まで、未来は1日まで」に広げる（当初は前後1日以内） | 未送信キューが日付をまたいで数日後に再送されても、圏外でラウンドを失わないため。未来側は端末の時計のずれの許容だけに絞る |

## 8. 現行の実体との照合と補正（フェーズ2 Step1 補正・担当C）

> 照合の入力: `supabase/migrations` 全10本（実体の関数・権限）、`src/infrastructure/**`・`src/application/admin/**` の呼び出し箇所、`scripts/`・`.github/workflows/deploy.yml`・`vite.config.ts`、既存 infra-interface-design.md（全630行）。

### 8.1 RPC の数と名前（17本）
| 種別 | 実体（マイグレーションで確認） | after |
|---|---|---|
| ログイン | `admin_verify_pin`（1本） | `team_login`・`team_logout`（新規2本）に置換 |
| 交流戦用（14本） | `admin_create_event`・`admin_set_current_event`・`admin_update_event_settings`・`admin_replace_roster`・`admin_set_current_round`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`・`admin_assign_rest_player`（再定義済み）・`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`・`admin_rename_member`・`admin_restore_rename_member` | **10本**を `p_token` 署名で作り直す（マイグレーション14）。`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot` の4本は**削除**（旧署名を drop するだけ。I-2） |
| 練習（2本） | `admin_upload_practice_session`・`admin_delete_practice_session` | 廃止 |
| 追加 | — | `admin_set_mode`（1本）。`admin_*` は合計11本（10＋1） |
- 公開読み取り: `get_snapshot(p_event_id uuid default null)`（SECURITY INVOKER・現行は `app_state where id` を参照）、`list_practice_sessions`・`get_practice_session`・`get_practice_records`（廃止）。
- **W5・W7・W8・W9 の実体**: `admin_replace_roster`（W5）・`admin_replace_match_table`（W7）・`admin_open_slot`（W9）は、`SupabaseAdminCommandGateway` に対応するメソッドがなく、`src/` から呼ばれない（pgTAP 04・05・06・07 だけが呼ぶ）。`admin_rename_slot`（W8）は `SupabaseAdminCommandGateway.renameSlot` が実装されているが、アプリケーション層から呼ぶ箇所はない（`MatchTableEditService.renameSlot` はドメインの `MatchTable.renameSlot` を使い、ゲートウェイの W14 を呼ぶ）。したがって W5・W7・W8・W9 は、旧フロントが消えた後はサーバー側にだけ残る未使用のRPCになる。**決定（オーケストレータ・委任）: 4本とも削除する**（I-2）。削除の影響: マイグレーション14で旧署名を drop するだけ（新署名は作らない）、`SupabaseAdminCommandGateway.renameSlot` と `AdminCommandGateway` の `renameSlot` の削除、pgTAP 04・05・06・07 の該当ケースの削除または他のRPC（`admin_import_match_table` ほか）を使う形への書き換え、`scripts/smoke-prod-rpc.mjs` が4本を呼んでいないことの確認（実装時に検索）。`private.rewrite_roster` ほかの補助関数は他のRPCが使うため残す。

### 8.2 番号の付け替え（before と after で同じ番号が別のRPCを指す）
| 番号 | before（現行） | after（本書） |
|---|---|---|
| R2 | `events` の SELECT | 同じ（`team_id` で絞る） |
| R3 | `app_state` の SELECT（`listSummaries` が現在イベントIDの取得に使用） | **`app_state` の SELECT は残る**（`team_id` で絞る）。本書の R3 は新規の `get_team`（別物） |
| R4〜R6 | `list_practice_sessions`・`get_practice_session`・`get_practice_records`（廃止） | R4=`get_practice_view`、R5=`practice_get_state`（新規） |
| W16・W17 | 練習会のアップロード・削除 | 廃止（欠番） |
| W18〜W29 | — | 新規 |

### 8.3 マイグレーションの追補（実体から判明した漏れ）
| 項目 | 追補 |
|---|---|
| Realtime（現行マイグレーション6） | publication は `events`・`app_state` のテーブル実体に付く。**`app_state` を作り替える（マイグレーション11）と publication から外れる**。作り直し後に `alter publication supabase_realtime add table public.app_state` を再実行する（冪等に書く。現行の `do $$ … pg_publication_tables …` の形を踏襲）。`teams` と練習の4テーブルは publication に入れない |
| 新しいテーブルの権限 | 現行マイグレーション2の `alter default privileges … revoke all` により、新しいテーブルは `anon`・`authenticated` に権限が付かない。**作り直した `app_state` には RLS 有効化・`for select to anon, authenticated using (true)` のポリシー・`grant select` を明示する**（現行の `app_state_select_all` と同じ形）。`teams` は RLS 有効化のみでポリシー・権限を付けない（Step5 M-4。読み取りは SECURITY DEFINER の `get_team`）。練習の4テーブルと `private` の3表（`team_pin`・`dev_pin`・`admin_token`）は RLS 有効化のみ（ポリシーなし・権限なし）。現行は `private.admin_pin` に `enable row level security` を付けているため、`private` の新しい表にも付ける |
| `get_snapshot` | 現行は `get_snapshot(p_event_id uuid default null)`。**`drop function public.get_snapshot(uuid)` してから** `get_snapshot(p_team_id text, p_event_id uuid default null)` を作る（引数が変わると `create or replace` が別の関数を作り、旧署名が残って権限が公開のままになるため）。同様に `admin_*` の現行14本すべて（削除する4本を含む）も、旧署名ごとに `drop function`（署名は現行の `revoke`・`grant` の行に列挙されたものと同じ）する。**`get_snapshot` 内の `app_state` の参照（現行は `where a.id`）はチーム指定に変える** |
| マイグレーション16で削除する関数 | 現行マイグレーション10が作った関数をすべて削除する: `public.list_practice_sessions()`・`public.get_practice_session(uuid)`・`public.get_practice_records()`・`public.admin_upload_practice_session(text, uuid, jsonb)`・`public.admin_delete_practice_session(text, uuid)`、補助 `private.practice_payload_issue(uuid, jsonb)`・`private.practice_member_name(jsonb, int)`・`private.practice_score_records(jsonb)`、テーブル `public.practice_sessions`（ポリシー `practice_sessions_select_all`・インデックス `practice_sessions_date_idx` を含む）。マイグレーション11〜14 で削除する旧関数: `public.admin_verify_pin(text)`・`private.check_pin(text)`・`private.set_admin_pin(text)`・`private.admin_pin`（表）。`private.name_issue`・`private.touch_event`・`private.match_table_issues`・`private.roster_names_of_matches`・`private.rewrite_roster` は変更しない |
| `admin_create_event` | 現行は `insert into public.events (id, name) values (p_event_id, p_name) on conflict (id) do nothing`。`team_id` 列を not null にするため、**`team_id` をトークンのチームで入れる**。`on conflict (id) do nothing` で別チームが同じ `p_event_id` を送ると何も起きず成功を返すため、**既存の行の `team_id` がトークンのチームと違うときは `NOT_FOUND` を返す**（他チームの存在を示さない） |
| `admin_set_current_event` | 現行は `update public.app_state … where id`。**`where team_id = <トークンのチーム>` に変え、対象のイベントがそのチームのものか（`events.team_id`）を先に検査する**（検査はイベント行の `FOR UPDATE` の直後。ロック順は不変） |
| `check_token` の形 | 現行の `check_pin` は成功時 NULL・失敗時にエンベロープ（jsonb）を返し、各 RPC は `v := check_pin(...); if v is not null then return v;` の形。`check_token` は text（チームID）を返すため、**各 RPC は `v_team := private.check_token(p_token); if v_team is null then return jsonb_build_object('ok', false, 'code', 'TOKEN_INVALID'); end if;` の形に書く**（形が変わる。pgTAP の期待値も同様） |
| 適用手順書 | **（A9）本番適用前のバックアップは `supabase db dump --data-only` ではなく、`scripts/backup-prod-json.mjs`（REST の JSON と DB 接続での全テーブル行の JSON）で取る**（Docker がないため `db dump` は手元で使えない）。**現行のロールバック方針「ダウンマイグレーションは作らない」を維持**するため、マイグレーション11（既存データの移行）の失敗は、1トランザクションで巻き戻る範囲に限る |

### 8.4 クライアント・設定・検査スクリプトの追補（delta に載っていなかった影響）
| 対象 | 現行の実体 | 影響 |
|---|---|---|
| `scripts/verify-db-concurrency.mjs`（162行） | `private.check_pin` の同時実行を検証し、PIN未登録なら `private.set_admin_pin` で仮のPINを登録して最後に削除する | `check_team_pin`・`team_pin` 表に書き換える（仮のチームを作り仮のPINを登録し、最後にチームごと削除）。開発者PINの同時実行（`check_dev_pin`）の検証を追加するかは Step8 で判断 |
| `scripts/smoke-prod-rpc.mjs`（371行） | 環境変数 `ADMIN_PIN` を使い、`admin_*` に `p_pin` を渡して試験用イベントを作る | `team_login` でトークンを取り、`p_token` で呼ぶ形に書き換える（新スキーマ専用）。**旧スキーマ向けの「切替前の記録」は `scripts/snapshot-prod-before.mjs` に分離**する。新規: `scripts/rehearse-migration.mjs`・`supabase/tests/rehearsal/prod-like-seed.sql`・`scripts/backup-prod-json.mjs`・`scripts/lib/hash-pin.mjs`（delta-design-release.md 3章・delta-design-tests.md 6章）。環境変数は、旧 `ADMIN_PIN` を **`ADMIN_PIN_VALUE` に改名**し（`check-secret-leak`・`print-set-dev-pin-sql.mjs --operator` と同じ名前。`OPERATOR_PIN_VALUE`・`ADMIN_PIN` は使わない）、加えて `TEAM_ID`（`kpc-yokohama`）を受ける。**開発者PINはスモークに渡さない**（チームの作成・削除は本番で行わない）。移行の前後一致の検査（AC-007）を追加 |
| `scripts/run-db-tests.mjs`（119行） | pgTAP を1ファイルずつ `begin … rollback` で実行 | ディレクトリの `*.test.sql` を読むため、**一覧の更新は不要**（09 は削除し、10〜13 を置くだけ）。`plan` の数は CI の `db-test` で確定する |
| `tests/support/` | `in-memory-practice-session-repository(.test).ts`・`in-memory-practice-session-store(.test).ts`・`recording-practice-upload-gateway(.test).ts`・`practice-handler-kit.ts`・`practice-services-kit.ts`・`integration-seed.ts`・`integration-seeder.ts`・`admin-integration.ts`・`practice-builders(.test).ts` ほか | 練習会系の in-memory 実装・記録用ゲートウェイは**削除**し、新しいポート（`PracticeViewReader`・`PracticeCommandGateway`・`PracticeQueueStore`・`AdminTokenStore`・`TeamStore`・`TeamReader`・`DevGateway`）の試験用実装に置換。統合試験のシードはチーム（`teams` 行）を先に作る |
| `.github/workflows/deploy.yml` | 秘密情報スキャン（gitleaks。全履歴をチェックアウト）→ lint → 型検査 → 単体 → ビルド → `check:dist` → 実ブラウザ試験の別ジョブ → Pages 配信 | **`db-test` ジョブを追加し、`deploy` の `needs` に加える**（delta-design-tests.md 6章。C-1）。既存のジョブの手順は変えない。本番の資格情報・開発者PINは渡さない（D9）。**gitleaks のスキャンは、開発者PIN・運営PINの値がリポジトリに入っていないことの一次防衛線として維持**する（試験用の値は `tests/` に入れるが、乱数で生成し固定値を置かない: 現行 `verify-db-concurrency.mjs` の仮PINの方式を踏襲） |
| `README.md`・`.env.example`・`docs/operations-checklist.md` | `docs/` には `operations-checklist.md` のみ（`release-team-cutover.md` は新規） | チーム別URL・ログイン方法・前日確認ガイドのチーム別URLを追記（値は書かない） |

### 8.5 ブラウザ保存領域の現行値の確認
現行のキーは実体と一致した: `pickle.viewer.selectedName.v1`（`LocalStorageNameStore`）、`pickle.admin.pin.v1`（sessionStorage。`SessionStorageAdminPinStore`）、`pickle.practice.index.v1`・`pickle.practice.session.<ID>.v1`（`LocalStoragePracticeSessionStore`）。起動時の旧キー削除（`LegacyStorageCleaner`）は、`pickle.practice.` の接頭辞で始まる localStorage のキーをすべて削除する実装にしてよい（新しいキーは `pickle.viewer.*`・`pickle.admin.*` で衝突しない）。現行 2.8 の「sessionStorage に運営PIN」は 4.7 のとおり廃止。

### 8.6 現行の書き込みリトライ方針との関係
現行 3.3 は「書き込みの自動リトライはしない」。**本書 4.8 の練習の書き込みの自動再送は、この方針の例外**（練習のRPCは冪等で、未送信キューを持つため）とし、交流戦の書き込み（`admin_*`）は現行のまま自動リトライしない。現行 3.3 の表に、練習の書き込みだけの例外行を Step12 で追記する。

### 8.7 読んだ範囲（Step1 補正時点）
- 既存 `infra-interface-design.md`: 1〜630行を全行読んだ。
- `supabase/migrations`: `20261201100000`（100行）・`100100`（69行）・`100500`（27行）は全行。`100200`（163行）は51行以降（`touch_event`・`set_admin_pin`・`check_pin` の本体と権限）、`100300`（68行）は全行。`100400`（642行）は冒頭15行・36〜100行（`admin_create_event`・`admin_set_current_event`）と、全関数の宣言・権限・`check_pin` 呼び出し箇所（検索）。`20261202100000`・`20261202100100`・`20261204220000` は関数の宣言・権限・`check_pin`・`app_state` の参照箇所（検索）。`20261205200000`（433行）は冒頭〜52行・232〜312行（表・権限・読み取りRPC）と宣言・権限（検索）。**これらの全行は読んでいない**。
- `src/infrastructure/**` の RPC 呼び出し箇所（検索）、`scripts/lib/dist-check.mjs`（205行）・`scripts/check-dist.mjs`（63行）・`vite.config.ts`（全行）、`scripts/smoke-prod-rpc.mjs`・`verify-db-concurrency.mjs`・`run-db-tests.mjs` は冒頭と PIN・RPC 参照箇所（検索）、`.github/workflows/deploy.yml` はステップ名と `run`（検索）。

## 補足（2026-12-07。DS-7）
- 3.1 の allowed_pair_kinds の値は ドメインの PairKind に合わせて 'MX'（旧表記 MIX は誤り）。DB の既定値と検査は MX。
