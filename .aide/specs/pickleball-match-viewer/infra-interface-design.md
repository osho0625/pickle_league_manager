# インフラ/インターフェース設計: pickleball-match-viewer

> 本書は設計WFフェーズ9（fs-design-phase9-infra）で、infra-interface-design (aide-powers skill) の create モードと infra-interface-designer-prompt.md（mode: phase9）の手順をオーケストレータが代行して作成した（サブエージェント起動不可の実行環境のため）。ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、判断はAIが安全側（堅実・ルール準拠・YAGNI）で行い、「AI判断」として理由を明記する。
> 前提: DDD採用（layered-architecture.md）。本プロジェクトのオブジェクト設計書は成果物・層ごとに分かれているため、テンプレートが指す `object-design-domain.md`・`object-design-infrastructure.md` は、`object-design-shared-logic-domain.md`・`object-design-shared-logic-infrastructure.md`・`object-design-viewer-page-*.md`・`object-design-admin-page-*.md` と読み替えて整合を取った。
> 用語の補足（運営の権限設計の説明を平易にするため）: **RLS**（Row Level Security）= テーブルの行ごとに「誰が読める・書ける」をDB側で決める仕組み。**RPC** = ブラウザからDBの関数を直接呼ぶ仕組み（本件では書き込みはすべてこの関数経由）。**SECURITY DEFINER** = 関数を「呼んだ人」ではなく「関数を作った人」の権限で実行する指定（RLSを迂回して書き込めるため、関数の中でPINを必ず検証する）。**公開キー（`sb_publishable_...`）** = ブラウザに置くことが前提の接続用キー。誰でも取得できるため、RLSが許す範囲にしか届かない。
> **変更WF 202612071524-team-mode-redesign（チーム対応と運営・公開ページの作り直し）を反映済み**（Step12）。PIN 認可はチーム別のトークン認可に、練習会は行単位の練習 v2 に置き換わった。本文は反映後の最終形のみを書き、旧版の記述は残していない（旧版は履歴 `changes/` と git に残る）。新しい RPC・テーブルの詳細は末尾の章「チーム制・練習 v2 の反映」。開発者PIN・運営PINの値はどこにも書かない。

## 0. 設計対象の一覧

| # | 種別 | 対象 | 該当 | 設計箇所 |
|---|---|---|---|---|
| 1 | API（RPC） | Supabase の RPC。**運営用**: ログイン・ログアウト `team_login`・`team_logout`、`admin_*` 11本（交流戦10＋`admin_set_mode`。トークン認可）、練習の書き込み `practice_*` 11本（W19〜W29）。**開発者用**: `dev_*` 6本（開発者PIN）。**読み取り**: `get_snapshot(p_team_id, p_event_id)`・`get_team`・`list_team_choices`（運営ページのログイン画面の選択肢。引数なし）・`get_practice_view`・`practice_get_state`（トークン認可）。旧 `admin_verify_pin`・`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`・`admin_upload_practice_session`・`admin_delete_practice_session`・`list_practice_sessions`・`get_practice_session`・`get_practice_records` は**削除済み**（変更WF 202612071524。経緯は 1.1・8章の旧記録） | 該当 | 1章・末尾「チーム制・練習 v2 の反映」 |
| 2 | API（テーブル直接読み取り） | `events`・`app_state` の SELECT（一覧用。`team_id` で絞る）、公開キーは SELECT のみ。**`teams` と練習の4テーブルは直接読ませない**（SECURITY DEFINER の RPC 経由） | 該当 | 1.1・2.4 |
| 3 | データストア（RDB） | Supabase PostgreSQL（`teams`・`events`（列 `team_id` を追加）・`roster_members`（列 `absent_from_round`）・`matches`・`app_state`（チームごとに1行へ作り替え）・練習の4テーブル〔`practice_members`・`practice_settings`・`practice_rounds`・`practice_matches`〕・`private.team_pin`・`private.dev_pin`・`private.admin_token`）。`private.admin_pin`・`practice_sessions` は廃止 | 該当 | 2章 |
| 4 | データストア（ブラウザ） | localStorage（覚えているチームID・参加者の選択名・運営のトークンとチームID・練習の未送信キュー・練習のサーバー状態の写し・直近のログインのチームID・運営の下部画面の記憶）。sessionStorage は使わない（旧 PIN の保存は廃止）。サーバーへ送らない端末内のみ | 該当（小） | 2.8 |
| 5 | 外部サービス | Supabase（DB・RPC・Realtime）。GitHub Pages・GitHub Actions は配信・ビルド・DB 試験（CI の `db-test`）のみでインターフェース設計の対象外（開発計画・system-architecture.md 参照） | 該当 | 3章 |
| 6 | 外部ライブラリ | supabase-js・SheetJS・qrcode（ラッパーIF=ポートは object-design-*-infrastructure.md）。開発者PINのハッシュ生成に手元の `bcryptjs`（devDependency。配信物には入らない） | 該当 | 3.2 |
| 7 | GUI（イベントインターフェース） | UIイベントとアプリケーション層の呼び出し対応 | 該当 | 1.1（UIイベント対応表） |
| 8 | CLI | なし | 非該当 | — |
| 9 | 独自REST API | なし（BaaSのため独自サーバーを持たない） | 非該当 | — |
| 10 | リポジトリ具象実装 | `SupabaseEventRepository`・`SupabaseMatchTableRepository`（チーム引数）・`SupabaseEventChangeNotifier`（チームでフィルタ）・`SupabaseAdminCommandGateway`（トークン）・`SupabaseTeamReader`・`SupabaseTeamChoiceReader`（運営のログイン画面の選択肢）・`SupabasePracticeViewReader`・`SupabasePracticeStateReader`・`SupabasePracticeCommandGateway`・`SupabaseDevGateway`・`LocalStorage*`（トークン・チーム・未送信キュー・状態の写し） | 該当 | 4章 |

確認事項（ユーザー合意として扱った判断）: 外部サービス連携は Supabase のみ／データストアはSupabase PostgreSQL＋ブラウザ保存領域／インターフェースはRPC（独自サーバーなし）＋GUI。system-requirements.md で決定済みの範囲から新しいデータストア・外部サービスは追加していない。

## 1. API定義（RPC）

### 1.1 エンドポイント一覧・共通規約・UIイベント対応表

#### エンドポイント一覧
呼び出し形式: `POST {SUPABASE_URL}/rest/v1/rpc/{関数名}`（JSON）を supabase-js の `client.rpc()` 経由で行う。ヘッダー `apikey` に公開キーを付与（supabase-js が付与）。テーブルの読み取りは `GET /rest/v1/{テーブル}`（`client.from().select()`）。

**番号について**: W5・W7・W8・W9（旧 `admin_replace_roster` ほか）は変更WF 202612071524 で削除したため欠番。W16・W17（旧練習会）も廃止で欠番。旧 R4〜R6（練習会の読み取り）は廃止し、R4・R5 は新しい練習の読み取りに付け替えた。

読み取り（公開キー。認可なし。R5 のみトークン）:

| # | 名称 | 種別 | 認可 | 概要 | 呼び出す側 |
|---|---|---|---|---|---|
| R1 | `get_snapshot(p_team_id text, p_event_id uuid default null)` | RPC（読み取り・SECURITY INVOKER） | 公開キー（RLSのSELECT） | チームの現在のイベント（`p_event_id` 指定時はそのチームのイベント）・名簿・試合表を同一時点で整合して取得。イベントがそのチームに属さなければ `event: null` | `SupabaseEventRepository`・`SupabaseMatchTableRepository` |
| R2 | `events` のSELECT（列限定） | テーブル読み取り | 公開キー（RLSのSELECT） | イベント一覧（A-EVENTS）。`team_id` で絞る | `SupabaseEventRepository.listSummaries(team)` |
| R3 | `app_state` のSELECT | テーブル読み取り | 同上 | 現在イベントID（`team_id` で絞る） | 同上 |
| R3b | `get_team(p_team_id text)` | RPC（SECURITY DEFINER） | 公開キー | チームの存在確認と公開情報。戻り `{"ok": true, "team": null \| {"id", "display_name", "mode": "practice"\|"match"\|null, "current_event_id", "revision", "practice_revision"}}`。存在しないチームは `team: null`（エラーにしない）。`teams` には anon の権限を付けない。引数は形式検証済みの TeamId だけを渡す | `SupabaseTeamReader` |
| R3c | `list_team_choices()` | RPC（SECURITY DEFINER・STABLE） | 公開キー | 運営ページのログイン画面の選択肢となるチームの一覧（チームIDと表示名だけ）。引数なし・読み取り専用。呼び出し元は運営ページのログイン画面（A-LOGIN の表示と「再読み込み」）だけで、閲覧ページと開発者ページは呼ばない | `SupabaseTeamChoiceReader` |
| R4 | `get_practice_view(p_team_id text)` | RPC（SECURITY DEFINER） | 公開キー | 公開ページの練習の表示（名簿・今日の試合・全期間の通算成績）。契約は末尾の4章 | `SupabasePracticeViewReader` |
| R5 | `practice_get_state(p_token text)` | RPC（SECURITY DEFINER） | トークン | 運営の練習画面用の状態（名簿・設定・今日のラウンド・成績） | `SupabasePracticeStateReader`（運営） |

書き込み（運営。`p_token`＝ログインでサーバーが発行したトークン）:

| # | 名称 | 概要 | 呼び出す側 |
|---|---|---|---|
| W1 | `team_login(p_team_id, p_pin)` | **`admin_verify_pin` を置き換え**。成功 `{"ok": true, "token", "team_id", "display_name", "mode"}`（トークンの平文はこの応答だけ） | `SupabaseAdminCommandGateway.login` |
| W1b | `team_logout(p_token)` | そのトークンの行を削除（すでに無ければ成功。冪等） | `logout` |
| W2 | `admin_create_event(p_token, p_event_id, p_name)` | イベント作成（`team_id` はトークンのチーム。別チームの既存 ID なら `NOT_FOUND`） | `createEvent` |
| W3 | `admin_set_current_event(p_token, p_event_id)` | そのチームの現在イベント選択（イベントがそのチームのものか検査） | `setCurrentEvent` |
| W4 | `admin_update_event_settings(p_token, p_event_id, p_name, p_team1_name, p_team2_name, p_start_time, p_match_minutes, p_court_count)` | 設定保存 | `updateEventSettings` |
| W6 | `admin_set_current_round(p_token, p_event_id, p_round)` | 現在ラウンド設定 | `setCurrentRound` |
| W10 | `admin_assign_rest_player(p_token, p_event_id, p_round, p_court, p_position, p_name)` | OPEN枠へ休憩者割当（欠席者〔`absent_from_round` が割当ラウンド以下〕も `NOT_REST_PLAYER`）。同じ人の再送は成功（冪等）、別人は `SLOT_NOT_OPEN` | `assignRestPlayer` |
| W11 | `admin_import_match_table(p_token, p_event_id, p_matches, p_roster default null)` | 試合表の検証・置換と、名簿の再作成を同一トランザクションで行う（`events` の UPDATE は1回だけ） | `importMatchTable` |
| W12 | `admin_open_slot_from_round(p_token, p_event_id, p_round, p_court, p_position)` | 起点の枠の名前を、そのラウンド以降の同名の枠すべてで OPEN にし、欠席者を記録する | `openSlotFromRound` |
| W13 | `admin_restore_open_slots(p_token, p_event_id, p_name, p_slots, p_previous_absent_from_round)` | OPEN 伝播の取り消し | `restoreOpenSlots` |
| W14 | `admin_rename_member(p_token, p_event_id, p_round, p_court, p_position, p_name, p_scope)` | 範囲を指定した名前の変更（枠・名簿・欠席の記録を1トランザクションで） | `renameMember` |
| W15 | `admin_restore_rename_member(p_token, p_event_id, p_old_name, p_new_name, p_slots, p_scope, p_previous_absent_from_round, p_roster_added, p_roster_removed_index)` | 名前変更の取り消し | `restoreRenameMember` |
| W18 | `admin_set_mode(p_token, p_mode)` | **新規**。`p_mode` は `'practice'`／`'match'`。そのチームの `app_state.mode` を更新し `app_state.revision` を +1（公開ページの表示が切り替わる）。同じ値の再送は成功（冪等） | `setMode` |
| W19〜W29 | `practice_*`（11本） | 練習の書き込み（行単位・冪等・後勝ち）。一覧と契約は末尾の1章 | `SupabasePracticeCommandGateway` |

開発者（第1引数 `p_pin`＝開発者PIN。毎回検証。トークンなし）:

| # | 名称 | 概要 |
|---|---|---|
| D1〜D6 | `dev_login`・`dev_list_teams`・`dev_create_team`・`dev_rename_team`・`dev_reset_operator_pin`・`dev_delete_team` | チームの作成・表示名変更・運営PIN再設定・削除。一覧と契約は末尾の3章。呼び出す側は `SupabaseDevGateway` |

- 書き込みは W1〜W4・W6・W10〜W15・W18〜W29 と D1〜D6。公開キーでのテーブルへの INSERT/UPDATE/DELETE は拒否される（2.4）。仕様の詳細（検証・戻り）は function-spec-supabase-schema-and-rpc.md と本章1.2で同一に定義している。
- **削除した RPC**: `admin_verify_pin`（→`team_login`）、`admin_replace_roster`（W5）・`admin_replace_match_table`（W7）・`admin_rename_slot`（W8）・`admin_open_slot`（W9。いずれもフロントから呼ばれず、攻撃面を減らすため。ゲートウェイの `renameSlot` も削除）、`admin_upload_practice_session`・`admin_delete_practice_session`・`list_practice_sessions`・`get_practice_session`・`get_practice_records`（練習会の廃止）。旧署名はマイグレーション `20261210100000_team_mode.sql` で `drop function` 済み（署名が変わると `create or replace` が別関数を作り旧関数が公開のまま残るため）。補助関数 `private.rewrite_roster`・`touch_event`・`name_issue`・`match_table_issues`・`roster_names_of_matches` は変更なし。
- **後方互換はない**。署名が変わるため、DB 適用から配信完了まで旧フロントは動かない（2.3）。旧 QR（`?team=` なし）はチームの記憶のない端末でエラーになる。
- バージョニング方針（AI判断）: URLにバージョンを持たない（独自APIではなくRPC関数名）。`get_snapshot` の戻りには `api_version`（整数、現在1）を含める（`team_id` の追加は互換）。

#### 共通規約（全W系RPC）
| 規約 | 内容 |
|---|---|
| エンベロープ | 戻りは常に `jsonb`。成功 `{"ok": true, ...}`、期待される失敗 `{"ok": false, "code": "...", ...}`。期待される失敗に例外を使わない（失敗回数のロールバック防止。function-spec 共通規約） |
| 先頭手順 | 運営RPCは第1引数 `p_token` を最初に検証（`private.check_token(p_token)` がチームIDを返す。NULL なら `TOKEN_INVALID`）。失敗なら以降を実行しない。`event_id` を受けるRPCは `events.team_id` がトークンのチームと一致することを検査し、不一致は `NOT_FOUND`（他チームの存在を示さない）。開発者RPCは第1引数 `p_pin` を毎回検証（`private.check_dev_pin`）。ログインは `private.check_team_pin(チームID, PIN)` |
| 原子性 | 1RPC=1トランザクション。失敗時は何も書き込まない（PIN失敗の記録を除く） |
| 冪等性（通信断後の再送に備える。UC-032） | W2: 同じ `p_event_id` は作成済みとして成功。W3・W6・W18: 設定値の指定（同じ値の再送は同じ結果）。W4・W11: 置換（同じ内容の再送は同じ結果）。W10: 枠が既に同じ名前なら成功。W12: 起点が既に OPEN なら変更なしで成功（再送後の**状態**は冪等〔欠席者の開始ラウンドは `least` で小さい方を保つ〕だが**戻り値**は初回と同じにならない〔`name: null` 等〕。結果不明のときは再送せず再読み込みで確認する）。W13: 枠が既に元の名前なら復元済みとして成功。W14: 起点がすでに新しい名前（または旧名＝新しい名前）なら変更なしで成功（**戻り値**は初回と同じにならない〔`name: null`・`slots: []`〕）。W15: 枠がすでに旧名なら復元済みとして成功し、名簿の戻しも再送で変わらない。W19〜W29: 同じ引数の再送は同じ結果（対象が消えていれば `applied: false`）。いずれも再送で二重の効果を生まない |
| 直列化（排他制御） | W2・W18 を除く交流戦のW系RPC（W11〜W15を含む）は、トークン検証（読み取りのみ・ロックしない）→対象イベントの `events` 行を `FOR UPDATE`→`app_state` 行の順で取得して同一イベントへの書き込みを直列化する。**`practice_*`・`admin_set_mode` は先頭でチームの `app_state` 行を `FOR UPDATE`**（`events`→`app_state` の順を逆にしない）。ログインはチームPIN行を `FOR UPDATE`。開発者RPCは `dev_pin` 行を `FOR UPDATE`。`dev_delete_team` は先頭でそのチームの `events` 行→`app_state` 行の順に明示ロックしてから削除する |
| revision | 成功したW2（作成直後は初期値1）・W4〜W6・W10〜W15 で `events.revision` を+1し `updated_at` を更新（Realtimeの通知源）。W3・W18 と `dev_rename_team` は `app_state.revision` を+1。W19〜W29 は `app_state.practice_revision` を+1（`applied: false` は増やさない。W29 は全員分で1だけ）。試合表を変えるW11〜W15 は `matches_updated_at` も更新（`touch_event(p_event_id, true)`）。変更なしで成功する W12・W14 は revision を進めない |
| 同時編集 | 後勝ち（確定事項）。W10 だけは別人の割当を `SLOT_NOT_OPEN` で拒否する（二重割当の防止）。W13 は「まだ OPEN の枠だけ戻す」（他の操作で埋まった枠は上書きしない）。練習の行単位の保存は、後から保存した内容が残る |
| PIN・トークンの扱い | `p_pin`・`p_token` は通信上は平文（HTTPS）。サーバーはログ・戻り値・エラーメッセージに含めない。ブラウザ側も `redactSecrets` を通す。トークンは DB に SHA-256 のハッシュだけを保存する |

#### UIイベント対応表（GUI。gui-design.md 3.3 イベント制御表との対応）
| 画面・UIイベント | アプリケーション層の呼び出し | RPC/読み取り |
|---|---|---|
| チーム決定（URL の `?team=`→記憶→エラー画面） | `TeamResolver`（`TeamReader`・`TeamStore`） | R3b |
| V-HOME/V-ROUND 表示・Realtime通知・15秒ポーリング・画面復帰（交流戦モード） | `ViewerSyncService`（`refresh`/`retry`）→ `EventRepository.loadCurrent(team)` | R1（`p_team_id`・`p_event_id=null`） |
| 練習モードの表示（今日の試合・通算成績） | `ViewerSyncService`→`PracticeViewReader` | R4 |
| V-PICK 名前タップ | `ParticipantSelection.select` | なし（localStorageのみ） |
| 開発者ページへの入口（パドルのアイコンを5秒以内に10回タップ） | `PaddleTapCounter`→`dev/` へ遷移 | なし |
| A-LOGIN の表示・「再読み込み」（チームの選択肢の取得） | `TeamChoiceService.ensureLoaded`・`load` | R3c |
| A-LOGIN ログイン（選んだチーム＋PIN） | `AdminSession.login` | W1 |
| A-LOGOUT ログアウト | `AdminSession.logout` | W1b |
| 上部タブ（交流戦／練習）の切替（旧 A-MODE モード選択画面は廃止。変更WF 202612081030） | `ModeService.select`（画面を先に切り替え、保存は並行）・`flush`（`online`・15秒ごとの再試行）・`restoreFromServer`・`selectInitial`。下部画面の記憶は `BottomScreenMemory`（端末のみ。サーバーへ送らない） | W18／R3b（復元）。RPC の追加・変更なし |
| A-PROGRESS 次へ/前へ/ラウンドチップ/元に戻す | `RoundSwitchService.next/previous/jumpTo`、`UndoRegistry.undoLast` | W6 |
| A-EDIT 名前変更/OPEN化/休憩者割当/Undo | `MatchTableEditService.planRename/openSlot/assignRestPlayer` | W14（名前変更）/W12/W10。OPEN 化の Undo → W13。名前変更の Undo → W15 |
| A-IMPORT ファイル選択 | `MatchTableImportService.analyze` | なし（ブラウザ内解析）。上書き判定用に既存を R1 で取得済み |
| A-IMPORT 取込確定/取込Undo | `MatchTableImportService.commit`、`RestoreMatchTableOperation` | R1 → **W11**（Undo は `p_roster` を指定） |
| A-SETTINGS 保存（設定） | `EventAdminService.saveSettings` | W4 |
| A-EVENTS 一覧/新規作成/現在イベント/閲覧 | `listEvents`/`createEvent`/`setCurrentEvent`/`loadForReview` | R2＋R3 / W2 / W3 / R1（`p_event_id`指定） |
| A-SHARE QR（チーム別 URL `?team=`） | `renderQrCode`（ブラウザ内）・`ShareLinkBuilder` | なし |
| A-PRACTICE 名簿（行のトグル・⚙個人設定・✐名前変更・ゴミ箱）・対戦設定・「次の試合を組む」・結果入力（ドラムロール） | `PracticeWorkspace`・`PracticeSyncService`（端末の未送信キューに積み、冪等な RPC を順に再送） | W19〜W29。起動・再取得は R5 |
| （画面の入口を廃止。変更WF 202612081030）「全員を参加／不参加」「結果を消す」「練習の記録をすべて消す」 | UI・ハンドラは削除。ドメイン（`setAllParticipation`・`clearResult`）・未送信キュー・旧種別の変更の再送・`PracticeSyncService.clearAll`・RPC・DB は残す | W26（`practice_clear_result`）ほかの RPC は変更なし。端末に残る旧種別の未送信の変更は従来どおり再送される |
| 運営の他端末変更の反映 | `AdminWorkspace`（`EventChangeNotifier`＋再取得）・`PracticeWorkspace`（`practice_revision` の通知で R5 を再取得） | Realtime＋R1／R5 |
| 開発者ページ（ログイン・チーム一覧・作成・改名・運営PIN再設定・削除・QR） | `DevSession`・`TeamAdminService` | D1〜D6 |

### 1.2 リクエスト/レスポンス定義

JSON Schema形式（要点）。`uuid` は小文字ハイフン付き36文字。`name` 系は正規化済み（NFKC・空白畳み込み。クライアント責務）の文字列で、制約は object-design-shared-logic-domain.md「共通の制約値」と同一。

#### R1 `get_snapshot`
- リクエスト: `{ "p_team_id": string, "p_event_id": uuid | null }`（`p_event_id` が null は、そのチームの現在イベント）
- レスポンス: 2.5 の「get_snapshot JSON契約」参照。イベントがそのチームに属さなければ `event: null`。

#### R3b `get_team`
- リクエスト: `{ "p_team_id": string }`／レスポンス: `{"ok": true, "team": null | {"id", "display_name", "mode": "practice"|"match"|null, "current_event_id": uuid|null, "revision": n, "practice_revision": n}}`。存在しないチームは `team: null`。

#### R3c `list_team_choices`
- リクエスト: 引数なし。
- レスポンス: 成功 `{"ok": true, "teams": [ {"id": string, "display_name": string} ]}`。並びは作成日時の昇順、同じなら `id` の昇順。チームがなければ `teams` は `[]`（null にしない）。作成日時は並べ替えにだけ使い、応答に含めない。PIN・ハッシュ・ログインの鍵・失敗回数・ロック・モード・イベント・練習のデータは含めない。
- 失敗: 業務上の失敗コードはない。通信・サーバーの失敗はクライアントが `DataAccessError` に分類する（1.3）。

#### W1 `team_login`（旧 `admin_verify_pin` を置き換え）
- リクエスト: `{ "p_team_id": string(3〜30。形式は 2.1 の `teams.id`), "p_pin": string(1〜64) }`
- レスポンス: 成功 `{"ok": true, "token": string, "team_id": string, "display_name": string, "mode": "practice"|"match"|null}`（トークンの平文はこの応答だけ。DB には SHA-256 のハッシュだけ）。失敗 `{"ok": false, "code": "PIN_INVALID"}`（**`remaining_attempts` を含めない**。チームの不在・`team_pin` の行なし・PIN 誤りは同形）／`{"ok": false, "code": "LOCKED", "retry_after_seconds": 1〜60}`／`{"ok": false, "code": "VALIDATION", "issues": [{field: "teamId"|"pin", code: "INVALID_FORMAT"}]}`（チームIDが形式外、PIN が NULL・空・64文字超。短い誤 PIN は `PIN_INVALID`）。

#### W1b `team_logout`
- リクエスト: `{ "p_token": string }`／レスポンス: `{"ok": true}`（すでに無くても成功）。

#### W18 `admin_set_mode`
- リクエスト: `{ "p_token", "p_mode": "practice"|"match" }`／レスポンス: `{"ok": true}`。失敗: `TOKEN_INVALID`・`VALIDATION`。

#### W2 `admin_create_event`
- リクエスト: `{ "p_token", "p_event_id": uuid, "p_name": string(1〜40) }`
- レスポンス: `{"ok": true, "event_id": uuid}`。失敗: `VALIDATION`（`issues: [{field: "eventName", code: ...}]`）
- 作成されるイベントの初期値: チーム名「チームA」「チームB」、開始時刻19:25、1試合8分、コート数6、現在ラウンド0（未開始）、`round_count`=0、`revision`=1。現在イベントは変更しない（UC-025）。

#### W3 `admin_set_current_event`
- リクエスト: `{ "p_token", "p_event_id": uuid }`／レスポンス: `{"ok": true}`。失敗: `NOT_FOUND`

#### W4 `admin_update_event_settings`
- リクエスト: `{ "p_token", "p_event_id", "p_name": string(1〜40), "p_team1_name": string(1〜20), "p_team2_name": string(1〜20), "p_start_time": "HH:MM", "p_match_minutes": int(1〜60), "p_court_count": int(1〜6) }`
- レスポンス: `{"ok": true}`。失敗: `VALIDATION`（全欄の問題を `issues` に列挙。`field` は `eventName`/`team1Name`/`team2Name`/`startTime`/`matchMinutes`/`courtCount`）、`COURT_IN_USE`（`highest_used_court: "A"〜"F"`）、`NOT_FOUND`

#### W6 `admin_set_current_round`
- リクエスト: `{ "p_token", "p_event_id", "p_round": int(0〜round_count。0=未開始) }`／レスポンス: `{"ok": true}`。失敗: `ROUND_OUT_OF_RANGE`（`round_count`）、`NOT_FOUND`

#### W10（枠の操作。`admin_assign_rest_player` ほか枠を指定する RPC の共通の引数）
- リクエスト共通: `{ "p_token", "p_event_id", "p_round": int, "p_court": "A"〜"F", "p_position": 0〜3 }`。W10 は加えて `"p_name": string`。
- 位置 `p_position`: 0=ペア1の1人目、1=ペア1の2人目、2=ペア2の1人目、3=ペア2の2人目（ドメインの `SlotPosition`）。範囲外は `VALIDATION`（`field: "position"`、`code: OUT_OF_RANGE`）。
- 旧 W5・W7・W8・W9（`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`）は削除した（1.1）。

#### W11 `admin_import_match_table`（変更WF 202612021415 で新規）
- リクエスト: `{ "p_token", "p_event_id": uuid, "p_matches": [ { "round", "court", "slots": [string|null ×4] } ]（W7 と同じ。1〜180件）, "p_roster": null | { "members": string[](0〜100), "absent": [ { "name": string, "from_round": int(1〜30) } ] } }`
  - `p_roster` が指定なし（省略・SQL の NULL・JSON の null のいずれも同じ扱い。新しいフロントのゲートウェイは省略する）: 名簿は、`p_matches` の全枠から、ラウンド・コート・位置の順に、OPEN を除いて重複なしで抽出して作る。
  - `p_roster` を指定（取込の Undo 用）: その `members` と `absent` をそのまま名簿にする。`members` が空配列でも指定扱い（空の名簿を復元する）。
- レスポンス: 成功 `{"ok": true, "round_count": int, "current_round_reset": boolean, "roster_count": int}`。失敗: W7 と同じ検証の失敗（`VALIDATION`、`field: "matches"`）、名簿の失敗 `VALIDATION`（`field: "roster"`。`TOO_LONG`〔`params: {max: 100, count}`〕・`DUPLICATE`・名前の不正・`INVALID_FORMAT`〔欠席者が members に無い・開始ラウンドが範囲外・形式不正〕）、`NOT_FOUND`。**失敗時は試合表も名簿も変更しない**。
- 名簿の保存規則: `members` の i 番目（0始まり）を、i < 50 なら `team=1`・`position=i`、それ以上なら `team=2`・`position=i-50` に保存する（既存の CHECK・主キー・一意制約を変えない）。`absent` の各名前の行に `absent_from_round` を設定する。

#### W12 `admin_open_slot_from_round`（新規）
- リクエスト: `{ "p_token", "p_event_id", "p_round": int, "p_court": "A"〜"F", "p_position": 0〜3 }`（W9 と同じ形）
- レスポンス: 成功 `{"ok": true, "name": string|null, "slots": [ { "round": int, "court": string, "position": int } ], "previous_absent_from_round": int|null}`。起点がすでに OPEN のときは `name: null`・`slots: []`・`previous_absent_from_round: null`（変更なし。revision も進めない）。失敗: `NOT_FOUND`（起点の枠なし）、`VALIDATION`（`field: "position"`、W9 と同じ）。
- 起点のラウンド以降で、起点と同じ名前が入っている枠をすべて NULL（OPEN）にする。別の名前に置き換え済みの枠・すでに OPEN の枠・起点より前のラウンドは変えない。欠席者として `roster_members.absent_from_round = least(coalesce(previous, p_round), p_round)` を記録する。`slots` は変更した枠（起点を含む）をラウンド・コート・位置の昇順で返し、`previous_absent_from_round` は更新前の記録（無ければ null）。

#### W13 `admin_restore_open_slots`（新規）
- リクエスト: `{ "p_token", "p_event_id", "p_name": string(player 規則), "p_slots": [ { "round", "court", "position" } ]（0〜720件）, "p_previous_absent_from_round": int(1〜30)|null }`
- レスポンス: 成功 `{"ok": true, "restored_count": int, "skipped_count": int}`。枠が OPEN → `p_name` に戻す（restored）。すでに `p_name` → 復元済みとして restored に数える（冪等）。別の名前が入っている・枠が無い → 変更せず skipped に数える。名簿の `absent_from_round` を `p_previous_absent_from_round` に戻す（null なら記録を消す。名簿に名前が無ければ何もしない）。失敗: `NOT_FOUND`・`VALIDATION`（`field: "name"`・`"slots"`・`"previousAbsentFromRound"`）。

#### W14 `admin_rename_member`（変更WF 202612042124 で新規）
- リクエスト: `{ "p_token", "p_event_id": uuid, "p_round": int, "p_court": "A"〜"F", "p_position": 0〜3, "p_name": string(player 規則), "p_scope": "SLOT" | "FROM_ROUND" | "ALL" }`（起点の枠と新しい名前と範囲。`SLOT`＝この枠だけ／`FROM_ROUND`＝起点のラウンド以降の旧名の枠／`ALL`＝すべてのラウンドの旧名の枠）
- 判定順: トークン → イベント不存在 `NOT_FOUND` → 範囲が3値以外 `VALIDATION`（`field: "scope"`）→ 位置が範囲外 `VALIDATION`（`field: "position"`）→ 名前 `VALIDATION`（`field: "name"`）→ 試合なし `NOT_FOUND` → 変更なし → 衝突判定（`FROM_ROUND`・`ALL` のみ）→ 名簿の上限 → 書き込み。**書き込みの前にすべての失敗判定を終える**（失敗は何も書かない）。
- 旧名: 起点の枠の現在の名前（DB の現在値が正）。起点が OPEN（他端末が先に OPEN にした競合）なら範囲に関わらず `SLOT` として扱う。
- レスポンス: 成功 `{"ok": true, "name": string|null（旧名。変更なしは null）, "new_name": string, "scope": 有効な範囲, "slots": [ { "round", "court", "position" } ]（変更した枠。起点を含む。昇順。変更なしは空）, "previous_absent_from_round": int|null（旧名の更新前の欠席の開始ラウンド）, "roster_added": boolean, "roster_removed_index": int|null（旧名を名簿から外したときの除外前の通し番号）, "absent_recorded": boolean}`。失敗: `NOT_FOUND`・`VALIDATION`・`NAME_ALREADY_IN_ROUND`（`name`・`rounds`〔昇順〕。新しい名前が対象のラウンドの変更する枠以外にいる）・`NAME_ABSENT_IN_ROUND`（`name`・`rounds`。新しい名前が対象のラウンドで欠席）・`ROSTER_FULL`（`max: 100`。除外後の人数＋追加が100を超える。`SLOT` でも判定）。**失敗時は試合表も名簿も変更しない。**
- 名簿の扱い: 新しい名前が名簿に無ければ末尾に追加（名簿が空のときは追加しない。D-C02）。`FROM_ROUND` は旧名の `absent_from_round = least(coalesce(更新前, p_round), p_round)`。`ALL` は旧名を名簿から外す（欠席の記録も消える。残りは詰めて `team = 1 + i/50`・`position = i%50` で再配置）。`SLOT` は旧名に触れない。
- 補助: `private.rewrite_roster(p_event_id, p_members jsonb)`（API非公開）が名簿を全削除→並びどおりに再挿入する。

#### W15 `admin_restore_rename_member`（変更WF 202612042124 で新規）
- リクエスト: `{ "p_token", "p_event_id", "p_old_name": string, "p_new_name": string, "p_slots": [ { "round", "court", "position" } ]（0〜720件）, "p_scope": "SLOT"|"FROM_ROUND"|"ALL", "p_previous_absent_from_round": int(1〜30)|null, "p_roster_added": boolean, "p_roster_removed_index": int(0〜99)|null }`（W14 の戻り値をそのまま渡す）
- レスポンス: 成功 `{"ok": true, "restored_count": int, "skipped_count": int, "roster_restored": boolean}`。枠が新しい名前 → 旧名へ戻す（restored）、すでに旧名 → restored（冪等）、それ以外（別の名前・OPEN・試合なし）は変更せず skipped。名簿: 追加した新しい名前を（全試合のどの枠にも残っていなければ）外す／除外した旧名を `min(p_roster_removed_index, 現在の人数)` の位置へ戻す（欠席の記録は `p_previous_absent_from_round`。人数が100のときは戻さず `roster_restored = false`）／`FROM_ROUND` の欠席の記録を戻す。失敗: `NOT_FOUND`・`VALIDATION`（`field`: `oldName`・`newName`・`slots`・`scope`・`previousAbsentFromRound`・`rosterAdded`・`rosterRemovedIndex`）。

#### W10 `admin_assign_rest_player`（再定義）
- リクエスト・戻りは変更なし。失敗コード `NOT_REST_PLAYER` の条件に「`roster_members.absent_from_round` が `p_round` 以下」を追加（欠席者は休憩者でない）。

### 1.3 エラーハンドリング

#### RPCの失敗コードとクライアントの扱い
| サーバーの `code` | クライアントの `GatewayErrorCode` → `AdminOperationError.kind` | 画面での扱い（function-spec-admin-page.md `messageOfOperationError`） |
|---|---|---|
| `TOKEN_INVALID` | `TOKEN_INVALID` → `TokenRejected`（旧 `PinRejected` を置き換え） | 端末のトークンを破棄してログイン画面へ。「ログインの有効期限が切れたか、運営PINが再設定されました。もう一度ログインしてください」。練習の未送信キューは**消さずに保持**し、再ログイン後に再送する |
| `PIN_INVALID`（ログイン） | `PIN_INVALID` → `PinRejected` | ログイン画面に留まる。**残り回数は表示しない**（サーバーが返さない）。「チームIDまたはPINが正しくありません」。チームの不在・`team_pin` の行なし・PIN 誤りは同じ形で返す |
| `LOCKED` | `LOCKED` → `Locked` | 「PINの入力に複数回失敗したため、N秒後に再試行してください」。A-LOGINのカウントダウン（チームごと） |
| `PIN_NOT_SET` | `PIN_NOT_SET` → `ServiceUnavailable` | 開発者の初期設定漏れ（運営ログインでは `PIN_INVALID` に寄せるため通常は出ない） |
| `VALIDATION` | `VALIDATION` → `Validation` | `issues` を欄の直下へ表示（クライアント検証をすり抜けた場合の二重防御）。ログインの形式不正（チームID・PIN）も `VALIDATION` |
| `NOT_FOUND` | `NOT_FOUND` → `Conflict` | 「最新の内容を表示しています」（他端末の変更・イベント切替の可能性。**他チームのイベントを指定した場合も `NOT_FOUND`**） |
| `SLOT_NOT_OPEN`・`NOT_REST_PLAYER` | 同名 → `Conflict` | 「他の運営者の変更により操作できませんでした。最新の内容を表示しています」。ダイアログを閉じて再取得 |
| `COURT_IN_USE` | `COURT_IN_USE` → `Conflict` → 設定画面の `courtCount` 欄のエラーへ変換 | 「試合表で使用中のコートがあるため、N面未満にはできません」 |
| `ROUND_OUT_OF_RANGE` | 同名 → `Conflict` | 最新を表示（他端末が試合表を差し替えた可能性） |
| `NAME_ALREADY_IN_ROUND`（`name`・`rounds`） | 同名 → `Conflict`（`conflict` を付ける） | 「R{n} にはすでに{名前}さんがいます（ほかNラウンド）」。何も保存されない |
| `NAME_ABSENT_IN_ROUND`（`name`・`rounds`） | 同名 → `Conflict`（同上） | 「{名前}さんはR{n}で欠席として記録されています（ほかNラウンド）」 |
| `ROSTER_FULL`（`max`） | 同名 → `Conflict` | 「名簿がいっぱい（100名）のため、新しい名前に変更できません。試合表・名簿は変わっていません」（練習の名簿も100名上限で同コード） |
| `DUPLICATE`（練習の名簿の同名） | `VALIDATION` に写す | 名簿の入力欄の直下に表示 |
| `RESULT_OUT_OF_RANGE` | `VALIDATION` に写す | 結果の範囲外（0〜30）。クライアント検証をすり抜けた場合の二重防御 |
| `TEAM_NOT_FOUND` | 開発者RPC以外では `NOT_FOUND`（`Conflict`）。開発者ページでは `TeamNotFound` | 開発者ページ: 「そのチームは存在しません」 |
| `TEAM_ID_TAKEN`・`TEAM_ID_RESERVED` | `TeamIdTaken`・`TeamIdReserved`（`Validation` の仲間） | 作成フォームの「チームID」欄の直下に表示 |
| `DEV_PIN_INVALID`・`DEV_LOCKED`・`DEV_PIN_NOT_SET` | `DevPinRejected`・`DevLocked`・`ServiceUnavailable` | 開発者ログイン: 「開発者PINが正しくありません」（残り回数は出さない）「N分後に再試行してください」。操作中に返った場合はセッションを破棄してログイン画面へ戻す |
| `CONFIRM_MISMATCH` | `Validation` | 「入力したチームIDが一致しません。削除していません」 |
- 練習の書き込み（W19〜W29）の拒否は、未送信キューの同期状態（Saved／Sending／Pending／Rejected／AwaitingLogin）で扱う。結果系（`practice_set_result` ほか）の `NOT_FOUND`・`applied: false` は成功扱い（キューから取り除く）。恒久的な拒否（`VALIDATION` 等）は先頭から外して後続を進め、画面に「破棄」「読み込み直す」を示す。`TOKEN_INVALID`・`LOCKED` はキューを保持してログイン画面へ。

#### HTTP・通信レベルの失敗（`SupabaseErrorTranslator`・ゲートウェイが分類）
| 事象 | `GatewayErrorCode` | 備考 |
|---|---|---|
| ネットワーク失敗（`Failed to fetch`・ステータス0）、プロジェクト停止中の接続失敗 | `COMMUNICATION` | 結果不明。再取得してから再操作させる（練習の書き込みは冪等のため自動再送） |
| タイムアウト（読み取り10秒・書き込み15秒） | `TIMEOUT` | 同上。書き込みが実行済みの可能性があるため冪等な再送が前提 |
| HTTP 502・503・504、スキーマキャッシュ未準備 | `SERVICE_UNAVAILABLE` | 連続すると「サービスが一時停止している可能性」を併記（3回以上） |
| HTTP 400（型変換エラー等）、404の `PGRST202`（関数が見つからない＝DB側のマイグレーション未適用の疑い）、401/403（キー不正） | `UNEXPECTED` | ERRORログ（コードのみ）。`PGRST202` はログに「RPC未適用の可能性」と記録 |
- チームの選択肢の取得（R3c）の失敗は、ログイン画面の「チームの一覧を読み込めませんでした」の表示と「再読み込み」で扱う。自動の再試行はしない。PIN の失敗回数・ロックには影響しない。
- 内部コード・スタックトレース・SQLエラー文はユーザーに見せない（system-requirements.md 6.4）。サーバーも失敗エンベロープにSQLエラー文を含めない。

### 1.4 認証・認可

| 項目 | 内容 |
|---|---|
| 参加者 | 認証なし。公開キー（`anon` ロール）でSELECTのみ（確定事項。UR-004）。チームは URL の `?team=<チームID>`（または端末の記憶）で決める。**チームIDは秘密ではない**（公開ページの URL・QR に載り、`app_state` と `events` から匿名で列挙できる）。列挙の抑止は目的としない。目的は PIN の総当たり耐性と、`teams` の直接読み取りを作らないこと。運営ページのログイン画面の選択肢には、チームIDと表示名だけを返す `list_team_choices`（R3c）を使う（変更WF 202612111000。チームIDを秘密情報として扱わない前提の追認。PIN・ハッシュ・ログインの鍵・失敗回数・ロック・モードなどは返さない）。ログインの失敗ロックは従来どおりチームごと |
| 運営 | 運営ページのログイン画面で選んだチーム（チームID）と運営PIN（合言葉）で `team_login` を呼び、サーバーが発行するトークンを以降の第1引数 `p_token` で検証する（Supabase Authは採用しない。system-requirements.md 4.1） |
| 運営PINの形式 | 8〜64文字（制御文字なし）。推奨は英数字8文字以上。設定は開発者が開発者ページから（`dev_create_team`・`dev_reset_operator_pin`）。PIN自体・実行SQLをリポジトリに入れない |
| トークン | 32バイトの乱数（`gen_random_bytes(32)` の16進）。DB には SHA-256 のハッシュだけを `private.admin_token` に保存し、平文は `team_login` の応答に1回だけ現れる。**有効期限なし**。ログアウト（`team_logout`）・運営PIN再設定（`dev_reset_operator_pin` がそのチームの全トークンを削除）・チーム削除（cascade）で失効する。別のチームへのログイン成功時、端末は先のトークンを破棄しサーバーでも失効を試みる（失敗は無視） |
| ハッシュ | pgcryptoのbcrypt（`crypt(pin, gen_salt('bf', 10))`）。`private.team_pin`（チームごと）・`private.dev_pin`（開発者。形式 `$2a$`・`$2y$`）にのみ保存し、APIに公開しない |
| 失敗ロック | 運営: チームごとに連続5回失敗で60秒ロック（`private.team_pin` の行ごと。存在しないチームへの失敗は数えず、bcrypt のダミー計算で応答時間を揃える）。開発者: 全体で連続5回失敗で10分ロック。ロック中は正しいPINでも拒否。成功で失敗回数をリセット。ロック解除は時間経過のみ（手動復旧手順は docs/release-team-cutover.md）。**匿名による失敗ロックの誘発（最大60秒／10分の待ち）と、ダミー計算による CPU 消費は仕様として受容する** |
| 並列総当たり対策 | PIN行を `FOR UPDATE` で直列化して失敗回数を正しく数える。1回の検証にbcrypt（約0.1秒）がかかるため、1秒あたりの試行数も制限される |
| チーム越えの拒否 | トークンのチームの `events`・練習の記録だけを操作できる。`event_id` を受ける RPC は `events.team_id` を検査し、不一致は `NOT_FOUND` |
| 開発者 | 開発者PINを RPC の第1引数 `p_pin` で毎回検証する（トークンを発行しない）。PIN は開発者ページのメモリ内のみに保持し、localStorage・sessionStorage に書かない。運営トークンでは `dev_*` を呼べない |
| 通信路 | HTTPS（Supabaseは常にHTTPS）。PIN・トークンは通信上は平文のためHTTPS前提 |
| PINの変更・失効 | 運営PIN: 開発者ページ（`dev_reset_operator_pin`）。失敗回数・ロックもリセットし、全トークンを失効させる。各運営端末は次のRPCで `TOKEN_INVALID`→ログイン画面へ（UC-031）。開発者PIN: SQL Editor で `private.set_dev_pin_hash`（6章の手順） |
| 運営の複数人共有 | 1つのチームの運営PINを運営者全員で共有する（確定事項）。個人の識別・操作ログは持たない（UR-032） |

## 2. データストアスキーマ定義

### 2.1 テーブル定義（Supabase PostgreSQL）

スキーマ `public`（API公開）と `private`（API非公開）。全テーブルでRLSを有効化する（2.4）。

#### `public.events`（イベント）
| カラム | 型 | NULL | 既定値 | 制約・備考 |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` | 主キー。W2ではクライアント採番値を使う |
| `team_id` | text | NOT NULL | — | **チーム帰属（変更WF 202612071524）**。外部キー `teams(id)` ON DELETE CASCADE。作成時にトークンのチームが入る。`roster_members`・`matches` は `events` 経由で帰属（チーム帰属は `events.team_id` の1か所） |
| `name` | text | NOT NULL | — | CHECK: 前後空白除去後 1〜40文字 |
| `team1_name` | text | NOT NULL | `'チームA'` | CHECK: 1〜20文字 |
| `team2_name` | text | NOT NULL | `'チームB'` | CHECK: 1〜20文字 |
| `start_time` | time(0) | NOT NULL | `'19:25'` | 開始時刻（日付・タイムゾーンなしの時刻） |
| `match_minutes` | smallint | NOT NULL | `8` | CHECK: 1〜60 |
| `court_count` | smallint | NOT NULL | `6` | CHECK: 1〜6 |
| `current_round` | smallint | NOT NULL | `0` | 0=未開始。CHECK: 0以上 |
| `round_count` | smallint | NOT NULL | `0` | 試合表の最大ラウンド（W7が更新する非正規化列）。CHECK: 0〜30 |
| `revision` | bigint | NOT NULL | `1` | 変更検知用の版数（Realtimeの通知源）。RPCのみが増やす |
| `created_at` | timestamptz | NOT NULL | `now()` | 一覧の並び順 |
| `updated_at` | timestamptz | NOT NULL | `now()` | イベントの最終更新 |
| `matches_updated_at` | timestamptz | NULL | NULL | 試合表の最終更新（UR-007「試合表更新」） |
- テーブルCHECK: `current_round <= round_count`。インデックス: 主キーと `events_team_id_idx(team_id, created_at)`（チームごとの一覧）。

#### `public.roster_members`（名簿）
| カラム | 型 | NULL | 制約・備考 |
|---|---|---|---|
| `event_id` | uuid | NOT NULL | 外部キー `events(id)` ON DELETE CASCADE |
| `team` | smallint | NOT NULL | CHECK: 1 または 2 |
| `position` | smallint | NOT NULL | チーム内の登録順（0始まり。CHECK: 0〜49） |
| `name` | text | NOT NULL | CHECK: 1〜20文字 |
- 主キー `(event_id, team, position)`、一意制約 `(event_id, name)`（名簿全体で名前は一意）。
- 変更WF 202612021415: `team` は「保存上の区画」（先頭50名=1、51人目以降=2）で、画面・判定ではチームとして扱わない。名簿全体の上限は100名。新しい列 `absent_from_round smallint`（NULL 可・既定 NULL・CHECK `absent_from_round is null or absent_from_round between 1 and 30`。意味: そのラウンド以降は欠席〔OPEN にした人〕。NULL は欠席でない）を追加した。主キー・一意制約・RLS・表単位の SELECT 権限・Realtime の購読対象外という設定は変わらない（新しい列にもそのまま及ぶ）。

#### `public.matches`（試合）
| カラム | 型 | NULL | 制約・備考 |
|---|---|---|---|
| `event_id` | uuid | NOT NULL | 外部キー `events(id)` ON DELETE CASCADE |
| `round` | smallint | NOT NULL | CHECK: 1〜30 |
| `court` | char(1) | NOT NULL | CHECK: `A`〜`F` |
| `slot_p1a`・`slot_p1b` | text | NULL | ペア1の1人目・2人目。NULL=OPEN。CHECK: NULLでなければ1〜20文字 |
| `slot_p2a`・`slot_p2b` | text | NULL | ペア2の1人目・2人目。同上 |
- 主キー `(event_id, round, court)`（1イベントの1ラウンド・1コートに1試合）。1行=ドメインの `Match`。

#### `public.teams`（チーム。変更WF 202612071524 で新規）
| カラム | 型 | NULL | 制約・備考 |
|---|---|---|---|
| `id` | text | NOT NULL | 主キー。CHECK: `^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$`（3〜30文字・先頭末尾は英小文字か数字）かつ予約語（34語）でない。**作成後は変更しない**（更新 RPC が存在しない。`private.teams_id_immutable` トリガーが UPDATE での `id` 変更を拒否） |
| `display_name` | text | NOT NULL | CHECK: 前後空白除去後 1〜20文字 |
| `created_at` | timestamptz | NOT NULL | 既定 `now()` |
- RLS 有効・ポリシーなし・anon／authenticated の権限なし（直接の SELECT 不可。読み取りは SECURITY DEFINER の `get_team` だけ）。
- 予約語（34語。完全一致のみ禁止。`kpc-admin` は許可）: `admin` `administrator` `dev` `developer` `api` `app` `www` `login` `logout` `signin` `signout` `team` `teams` `new` `index` `public` `private` `static` `assets` `null` `undefined` `test` `root` `system` `supabase` `practice` `match` `event` `events` `help` `status` `docs` `icons` `vendor`。一覧は DB の CHECK（`reserved-team-ids:begin/end` のマーカー間）・`dev_create_team` 内の定数・`src/domain/team/reserved-team-ids.ts` の3か所にあり、`tests/domain/team/reserved-team-ids-migration.test.ts` が一致を検証する。一覧を変えるときは3か所と新しいマイグレーションを直す（既存チームIDが予約語になる場合は事前確認）。
- 既存データの帰属先として、マイグレーションが `kpc-yokohama`（表示名「KPC」）を作る。

#### `public.app_state`（チームごとの状態。**チームごとに1行**へ作り替え）
| カラム | 型 | NULL | 既定値 | 制約・備考 |
|---|---|---|---|---|
| `team_id` | text | NOT NULL | — | **主キー**。外部キー `teams(id)` ON DELETE CASCADE |
| `current_event_id` | uuid | NULL | NULL | そのチームが参加者に表示する現在イベント。外部キー `events(id)` ON DELETE SET NULL。**そのイベントの `team_id` が一致すること**（`private.app_state_event_same_team` トリガーで検査） |
| `mode` | text | NULL | NULL | CHECK: `practice`／`match`。NULL は未選択（公開ページは「まだ公開されていません」） |
| `revision` | bigint | NOT NULL | `1` | 現在イベント・モード・チーム表示名の変更の通知源 |
| `practice_revision` | bigint | NOT NULL | `1` | 練習の記録の変更の通知源（W19〜W29 が +1）。公開ページの練習の再取得の契機 |
| `updated_at` | timestamptz | NOT NULL | `now()` | |
- 旧 `id boolean` 列と「1行しか持てない」CHECK は廃止。RLS 有効・`app_state_select_all`（`for select to anon, authenticated using (true)`）・`grant select`。テーブルを作り直すと Realtime の publication から外れるため、マイグレーションが `alter publication supabase_realtime add table public.app_state` を冪等に再実行する。
- 移行直後の `kpc-yokohama` の `mode` は `match`（交流戦。現行の公開ページが交流戦を表示しているため。NULL にすると切替直後に「まだ公開されていません」になる）。

#### `private.team_pin`（チームごとの運営PIN。API非公開。旧 `private.admin_pin` の置き換え）
| カラム | 型 | NULL | 既定値 | 制約・備考 |
|---|---|---|---|---|
| `team_id` | text | NOT NULL | — | 主キー。外部キー `teams(id)` ON DELETE CASCADE |
| `pin_hash` | text | NOT NULL | — | bcryptハッシュ |
| `failed_count` | smallint | NOT NULL | `0` | 連続失敗回数（ロック時・成功時に0へ） |
| `locked_until` | timestamptz | NULL | NULL | ロック解除時刻 |
| `updated_at` | timestamptz | NOT NULL | `now()` | |
- 行は `dev_create_team`・`private.set_team_pin`・`set_team_pin_hash`（SQL だけの運営PIN設定用。API には付与しない）が作る。移行では旧 `admin_pin` のハッシュを `kpc-yokohama` の行へ**ハッシュのまま**移送する（平文を経由しない。再設定は不要）。

#### `private.dev_pin`（開発者PIN。API非公開）
| カラム | 型 | NULL | 既定値 | 制約・備考 |
|---|---|---|---|---|
| `id` | boolean | NOT NULL | `true` | 主キー。CHECK: `id`（1行のみ） |
| `pin_hash` | text | NOT NULL | — | bcryptハッシュ |
| `failed_count`・`locked_until`・`updated_at` | | | | 5回失敗で `locked_until = now() + 10分` |
- **行は `private.set_dev_pin_hash` が作る**（マイグレーションでは作らない＝ハッシュもリポジトリに含めない）。

#### `private.admin_token`（運営トークン。API非公開）
| カラム | 型 | NULL | 制約・備考 |
|---|---|---|---|
| `token_hash` | text | NOT NULL | 主キー。SHA-256（`encode(extensions.digest(token,'sha256'),'hex')`）。平文のトークンは保存しない |
| `team_id` | text | NOT NULL | 外部キー `teams(id)` ON DELETE CASCADE（チーム削除で全失効） |
| `created_at` | timestamptz | NOT NULL | 既定 `now()` |
- インデックス `admin_token_team_id_idx(team_id)`（運営PIN再設定での全削除）。有効期限の列は持たない。`check_token` は主キーの等値検索のみ（ハッシュ値の比較であり、平文の比較ではないためタイミング攻撃の実害は小さい）。

#### 練習のテーブル（`practice_members`・`practice_settings`・`practice_rounds`・`practice_matches`）
列・制約・RLS は末尾「チーム制・練習 v2 の反映」の2章。旧 `public.practice_sessions` は廃止（移行の前提検査で行が空であることを確認してから削除）。

### 2.2 ER図

```mermaid
erDiagram
    teams ||--o{ events : "チームの交流戦 (CASCADE)"
    teams ||--|| app_state : "現在のイベント・モード・版数 (CASCADE)"
    teams ||--o{ practice_members : "名簿 (CASCADE)"
    teams ||--o| practice_settings : "対戦種類 (CASCADE)"
    teams ||--o{ practice_rounds : "ラウンド (CASCADE)"
    practice_rounds ||--o{ practice_matches : "試合 (CASCADE)"
    teams ||--|| team_pin : "運営PIN (private)"
    teams ||--o{ admin_token : "ログイン (private)"
    events ||--o{ roster_members : "名簿 (CASCADE)"
    events ||--o{ matches : "試合 (CASCADE)"
    events ||--o| app_state : "現在イベント (SET NULL)"
    teams {
        text id PK
        text display_name
        timestamptz created_at
    }
    events {
        uuid id PK
        text team_id FK
        text name
        text team1_name
        text team2_name
        time start_time
        smallint match_minutes
        smallint court_count
        smallint current_round
        smallint round_count
        bigint revision
        timestamptz updated_at
        timestamptz matches_updated_at
    }
    roster_members {
        uuid event_id PK
        smallint team PK
        smallint position PK
        text name
        smallint absent_from_round
    }
    matches {
        uuid event_id PK
        smallint round PK
        char court PK
        text slot_p1a
        text slot_p1b
        text slot_p2a
        text slot_p2b
    }
    app_state {
        text team_id PK
        uuid current_event_id FK
        text mode
        bigint revision
        bigint practice_revision
    }
```
`private.dev_pin`（単独1行）は他のテーブルと関連しないため図から省く。`roster_members.team`（1／2）は名簿の保存上の区画で、`teams` とは無関係。練習のテーブルの列は末尾の2章。

### 2.3 マイグレーション方針・排他制御

#### SQLの構成（Supabase CLI。配置の確定はphase10）
`supabase/migrations/` に、タイムスタンプ付きのファイルを次の順で作成する。1ファイル=1つの目的。既存ファイルは編集せず、変更は新しいファイルの追加で行う。

| 順 | ファイル（名前部分） | 内容 |
|---|---|---|
| 1 | `create_tables` | `pgcrypto` 拡張、`private` スキーマ、テーブル（2.1。当時は `private.admin_pin` を含む5つ）、制約、`app_state` の初期1行 |
| 2 | `rls_and_grants` | RLS有効化、SELECTポリシー、権限の付与・剥奪（2.4） |
| 3 | `private_pin_functions` | `private.check_pin`・`set_admin_pin`・`touch_event`・`name_issue`（function-spec-supabase-schema-and-rpc.md 1〜4）。`check_pin`・`set_admin_pin` は10で削除 |
| 4 | `rpc_read` | `get_snapshot`（同 5）と実行権限 |
| 5 | `rpc_admin` | `admin_*` の10関数（同 6〜15）と実行権限 |
| 6 | `realtime_publication` | `supabase_realtime` へ `events`・`app_state` を追加（2.6） |
| 7 | `roster_absent_column` | `roster_members.absent_from_round` の追加と、`get_snapshot` の再定義。`20261202100000_roster_absent_column.sql` |
| 8 | `rpc_import_and_open_propagation` | RPC3本（W11〜W13）と補助関数（`private.match_table_issues`・`roster_names_of_matches`）、`admin_assign_rest_player` の再定義。`20261202100100_…` |
| 9 | `rpc_rename_member` | 補助関数 `private.rewrite_roster` と RPC2本（W14・W15）。`20261204220000_rpc_rename_member.sql` |
| 10 | `practice_sessions` | 旧・練習会（`practice_sessions`・旧RPC）。`20261205200000_practice_sessions.sql`。**11 で削除済み** |
| 11 | `team_mode` | **`20261210100000_team_mode.sql`（変更WF 202612071524。チーム制・トークン認可・開発者PIN・練習 v2 への切替の1本）** |
| 12 | `list_team_choices` | **`20261211100000_list_team_choices.sql`（変更WF 202612111000。RPC `list_team_choices()` の追加のみ。前進のみ・1ファイル・1トランザクション〔`begin;`〜`commit;`〕。既存の表・列・ポリシー・関数は変更しない。実行権限は `revoke all … from public, anon, authenticated` のうえ `grant execute … to anon, authenticated`）** |

- **11本目 `20261210100000_team_mode.sql` は1ファイル・全体が1トランザクション**（先頭 `begin;`・末尾 `commit;`。途中で失敗しても部分適用が残らない）。節の構成:
  | 節 | 内容 |
  |---|---|
  | A | 前提検査（`practice_sessions` が空・`private.admin_pin` が0または1行。events があるときは admin_pin がちょうど1行）と、移行前の件数・ハッシュの保存（temp table `_mig_before`。`on commit drop`）。**破壊的処理の前に `raise exception`**（メッセージに行の内容を含めない） |
  | B | `teams` の作成（RLS 有効・anon の権限なし・id 不変トリガー）と `kpc-yokohama`（表示名「KPC」）の作成 |
  | C | `private.team_pin`・`dev_pin`・`admin_token` の作成と RLS（権限なし） |
  | D | `events.team_id` の追加と全 events の `kpc-yokohama` への更新（null 許容で追加→更新→not null・外部キー・索引）、`app_state` の作り替え（`mode = 'match'`・publication の再追加）、`admin_pin` のハッシュ行の `team_pin` への移送、旧 `admin_pin`・`check_pin`・`set_admin_pin`・`admin_verify_pin` の削除 |
  | E | `private.check_token`・`check_team_pin`・`check_dev_pin`・`set_team_pin`・`set_team_pin_hash`・`set_dev_pin_hash`・`event_of_team`（拡張関数は `extensions.` で修飾）。**`private.touch_event(p_event_id uuid, p_matches_changed boolean)` は署名・本体とも変更しない** |
  | F | `get_team`・`team_login`・`team_logout`・`get_snapshot(p_team_id, p_event_id)`（旧署名を drop して作り直し）と実行権限 |
  | G | `admin_*` の10本を `p_token` 署名で作り直す（旧署名14本を drop。削除する4本は drop のみ）。`admin_set_mode`。実行権限 |
  | H | 開発者 RPC D1〜D6（`dev_*`）と `private.operator_pin_issue`、実行権限 |
  | I | 練習の4テーブル・RLS・`private.practice_settings_issue`。`practice_sessions` と旧 RPC・補助関数3本の削除 |
  | J | W19〜W29・`practice_get_state`・`get_practice_view` と実行権限 |
  | K | 末尾検査（`_mig_before` との比較。件数・ハッシュの一致） |
- **適用順序は DB を先、フロントを後**（既存方針）だが、今回は署名の変わる RPC を置き換えるため、DB 適用から配信完了まで旧フロントは動かない。停止の見積もりは「配信完了＋最大約10分（Pages のキャッシュ）」。本番への適用は**全段階の完了後に1回**、PR で全検査（CI の `db-test` を含む）が緑になってからバックアップ→DB 適用→開発者PIN投入→`main` へマージ→スモークの順で行う（途中の段階を単独で本番に適用しない）。
- **12本目 `20261211100000_list_team_choices.sql` は追加のみの互換変更**（旧画面は `list_team_choices` を呼ばないため、先に本番へ適用しても動作は変わらない。公開の順序は DB 先行→画面公開。旧画面は新関数を使わないため DB 先行でも動く）。CI の `db-test` は12本を空DBへ適用して検証する。
- 変更WF 202612021415 のマイグレーション7・8は、既存6本を編集せず追加した（追加のみ互換）。変更WF 202612042124（9本目）・202612051511（10本目）も同様。**11本目だけは後方互換のない切替**（12本目は追加のみ。旧署名の RPC・`practice_sessions`・`private.admin_pin` を削除）。変更WF 202612021415 では例外として、ローカル Supabase での試験なしに本番へ適用したが、今回は CI の `db-test` で試験してから適用する（PENDING-001 の解消）。

- テスト: `supabase/tests/` にpgTAPのテストを置く（実行はローカル Supabase（`supabase start`）に対して、`supabase test db` または、1ファイルずつ `begin … rollback` で実行する `npm run test:db`（`scripts/run-db-tests.mjs`。ディレクトリの `*.test.sql` を読むため一覧の更新は不要）。pgTAP 拡張はローカルDBにだけ有効化する（本番には入れない）。dev-environment.md 10章）。許可と拒否の両方を検証する。テストデータはテスト内のトランザクションで作成し終了時にロールバックする。**`seed.sql` は作らない**（PIN・実データをリポジトリに含めないため。UC-039）。pgTAP の構成（変更WF 202612111000 で `14_team_choices.test.sql`〔18 tests〕を追加し、`supabase/tests/database/` は13ファイル。`list_team_choices` の存在・SECURITY DEFINER・STABLE・空の search_path・anon／authenticated の実行権限・PUBLIC に権限なし・`teams` の直接読み取りの拒否・戻りの形（`id`・`display_name` だけ、PIN 等の語を含まない）・並び〔作成日時→id〕・空配列を検証）: 01・03〜08 を新署名・チーム分離に更新、02 をチームPIN・開発者PIN・トークンの試験に書き換え、09（練習会）を廃止して練習 v2 の試験（`13_practice_v2` ほか）に置換、新規に「チーム分離（2チーム）」「トークンの発行・失効・チーム越え拒否」「開発者RPC（運営トークンでの拒否）」「移行の前後一致」「練習のRPC（行単位上書き・1万試合の古い順削除・結果の範囲・冪等）」。
- 試験環境: CI の `db-test` ジョブ（使い捨てのローカル Supabase）で pgTAP・統合試験・移行リハーサルを実行し、`deploy` はその成功を待つ。本番の資格情報は CI に渡さない。

#### 適用手順と、フロントエンド・DBマイグレーションの適用順序（phase7申し送り・UC-037の決定。AI判断）
| 項目 | 方針 |
|---|---|
| 適用の実行者 | 開発者が手動で `supabase db push`（または SQL Editor）を実行する。CI（GitHub Actions）には本番DBの資格情報・開発者PINを渡さない（秘密情報をリポジトリ・Actionsに置かない方針。UR-022） |
| 適用順序（追加のみの変更） | **DB（試験環境→本番）を先に適用し、その後にフロントエンドを `main` へマージして配信する**（12本目 `list_team_choices` も DB 先行→画面公開。画面が先に出ると選択肢を読み込めずログインできなくなるため、順序を守る）。ただし 11本目は署名変更のため、上記のとおり DB 適用〜配信完了を連続して行う |
| 互換のルール | 変更は原則「追加のみ」: 新しい列はNULL可または既定値付き、新しい引数は既定値付き、新しい戻りフィールドの追加。`get_snapshot` の戻りフィールドの追加は `api_version` を上げない。**11本目は例外（互換なし）** |
| 破壊的変更（引数の変更・削除・意味の変更・列削除） | 原則2段階（新名のRPCを追加→旧を削除）。11本目は、署名変更を伴う全面切替のため1段階で行った（旧フロントが動かない期間を手順書に明記して許容。ユーザー判断） |
| 旧フロントの残存 | 参加者のタブは開いたままの場合がある。再読込まで旧版が動く。11本目の適用後は旧版の RPC 呼び出しが失敗する。クライアントは `api_version` が自分の想定と異なるとき（未知のメジャー版）は「ページを再読み込みしてください」を表示し、取得失敗として扱う（`SnapshotMapper`） |
| 開催直前の凍結 | 交流戦の前日（前日確認 UC-029 の実施後）から当日終了まで、本番DB・フロントの変更を行わない（運用ルール） |
| ロールバック | ダウンマイグレーションは作らない。適用の途中で失敗したら何も変わらない（1トランザクション）。適用後の問題は前進の修正マイグレーションで直す。Supabase Free は自動バックアップが無いため、適用前に `scripts/backup-prod-json.mjs`（REST の JSON と DB 接続での全テーブル行の JSON。Docker がなく `supabase db dump` は手元で使えない）で保存する（秘密ファイル。Temp に置き、切替確認後に削除）。JSON からの戻しは本当に必要なときだけの手作業（`docs/release-team-cutover.md`） |
| PINの初期設定・変更 | マイグレーションに含めない。**開発者PIN**: `node scripts/print-set-dev-pin-sql.mjs`（環境変数 `DEV_PIN_VALUE`。手元で bcrypt のハッシュを作り、`select private.set_dev_pin_hash('<ハッシュ>');` だけを出力）→ SQL Editor で実行 → 履歴削除。**運営PIN**: 開発者ページ（`dev_create_team`・`dev_reset_operator_pin`）。SQL だけで行う場合は `--operator <チームID>` の出力（`private.set_team_pin_hash`）。PINを含むSQL・値は保存・共有しない |
| 移行の検証 | CI の `db-test` の移行リハーサル（`scripts/rehearse-migration.mjs`。旧10本適用後に本番相当のシード〔大会「テスト」一式と旧運営PINのハッシュ〕を投入し、新マイグレーションを適用して前後の件数・PIN 照合・RPC を検証）と、本番スモーク（`scripts/snapshot-prod-before.mjs` の記録を必須とし、`scripts/smoke-prod-rpc.mjs` で比較） |

#### 排他制御
- ログイン検証: チームPIN行の `FOR UPDATE`（並列総当たり対策）。開発者RPC: `dev_pin` 行の `FOR UPDATE`。
- 運営のイベント書き込み: 1.1の「直列化」。ロックは各RPC内の短い間のみ保持し、デッドロックを避けるため常に「トークン検証（読み取りのみ）→`events` 行→`app_state` 行」の順で取得する。練習の書き込み・`admin_set_mode` は先頭で `app_state` 行を取る。
- 試合表置換: 削除と挿入を同一トランザクションで行い、途中の状態を他のトランザクションに見せない。読み取り（`get_snapshot`）は単一文でスナップショット整合。

### 2.4 RLS・権限定義（R1対策。最重要）

| 対象 | 設定 |
|---|---|
| RLS有効化 | `teams`・`events`・`roster_members`・`matches`・`app_state`・練習の4テーブル・`private` の3表（`team_pin`・`dev_pin`・`admin_token`）の全テーブルで有効（ポリシーのないテーブルは全拒否） |
| SELECTポリシー | `events`・`roster_members`・`matches`・`app_state` は `for select to anon, authenticated using (true)`（閲覧は認証で絞らない確定事項）。**`teams` には付けない**（RLS 有効・ポリシーなし・anon の権限なし。公開側の読み取りは SECURITY DEFINER の `get_team` と `list_team_choices`〔チームIDと表示名の2列だけ〕。`teams` の直接読み取りは作らない） |
| 練習の4テーブル | RLS 有効・ポリシーなし・**anon・authenticated の権限なし**（全権限を剥奪）。読み取りは SECURITY DEFINER の `get_practice_view`（公開）・`practice_get_state`（トークン）だけ。チームの範囲で絞る |
| INSERT/UPDATE/DELETEポリシー | **作らない**（公開キーからの書き込みは全て拒否） |
| テーブルの権限（GRANT） | `anon`・`authenticated` から全権限を剥奪（`revoke all`）したうえで、`events`・`roster_members`・`matches`・`app_state` の4テーブルに `grant select` のみ付与。RLSに加えて権限の面でも書き込みを塞ぐ（二重防御） |
| 既定権限 | `public` スキーマの今後作られるテーブルが自動で公開されないよう、`alter default privileges in schema public revoke all on tables from anon, authenticated` を設定（新規テーブルの権限付与忘れによる公開を防ぐ）。シーケンス・関数にも同じ設定を行い、`private` スキーマにも適用する |
| 関数の実行権限 | 全関数で `revoke execute from public` のうえ、次の公開 RPC だけ `anon`・`authenticated` に `grant execute`: `get_snapshot`・`get_team`・`list_team_choices`・`get_practice_view`・`team_login`・`team_logout`・`admin_*` 11本（10本＋`admin_set_mode`）・`practice_*` 11本と `practice_get_state`・`dev_*` 6本。`private` の関数（`check_token`・`check_team_pin`・`check_dev_pin`・`set_team_pin`・`set_team_pin_hash`・`set_dev_pin_hash`・`operator_pin_issue`・`event_of_team`・`practice_*` の補助関数・`match_table_issues`・`roster_names_of_matches`・`rewrite_roster`・`touch_event`・`name_issue` ほか）は付与しない |
| `private` スキーマ | API公開しない（Supabaseの公開スキーマ設定 `api.schemas` は `public` のみ。`config.toml` で明示）。`anon`・`authenticated` から `usage` と全権限を剥奪。公開キーのHTTPで `Accept-Profile: private` が PGRST106 になり到達不能であることを確認済み |
| `get_snapshot` | `SECURITY INVOKER`（公開キーの権限＝RLSのSELECTで動作。`teams` には anon の権限がないため参照しない） |
| `get_team`・`list_team_choices`・`get_practice_view` | `SECURITY DEFINER`＋`set search_path = ''`（`list_team_choices` は `STABLE`・引数なし・`language sql`）。`list_team_choices` の戻りは `id`・`display_name` の2列だけ（作成日時は並べ替えにだけ使う）。`get_practice_view` の戻りに含めるのは公開情報（名簿の名前・性別・参加/不参加・今日の試合・通算成績）だけで、人ごとの設定・`member_id`・トークンは含めない |
| `admin_*`・`team_*`・`practice_*`・`dev_*` | `SECURITY DEFINER`＋`set search_path = ''`（関数内の参照は `public.`・`private.`・`extensions.` を明示） |
| 検証 | pgTAPで、`anon` による全テーブルへのINSERT/UPDATE/DELETE・練習のテーブルの SELECT が拒否されること、`private` のテーブル・関数に到達できないこと、トークンなし・誤PINのRPCが書き込まないこと、運営トークンで `dev_*` が拒否されること、チームAのトークンでチームBのイベント・練習が操作できないことを検証する（必須。UC-038） |

### 2.5 `get_snapshot` JSON契約

`SnapshotMapper`（読み取り側）と `AdminRpcPayloadSerializer`（書き込み側の `matches`）が前提とする形式。両者を往復試験する。呼び出しは `get_snapshot(p_team_id, p_event_id)`。`team_id` は変更WF 202612071524 で追加した項目（フィールドの追加のため `api_version` は 1 のまま）。`current_event_id` はそのチームの `app_state.current_event_id`。

```json
{
  "api_version": 1,
  "team_id": "kpc-yokohama",
  "current_event_id": "3f2b6f2e-0000-4000-8000-000000000001",
  "event": {
    "id": "3f2b6f2e-0000-4000-8000-000000000001",
    "name": "2026秋 交流戦",
    "team1_name": "BAY",
    "team2_name": "KPC",
    "start_time": "19:25:00",
    "match_minutes": 8,
    "court_count": 6,
    "current_round": 3,
    "round_count": 14,
    "revision": 27,
    "updated_at": "2026-11-30T10:41:08.123456+00:00",
    "matches_updated_at": "2026-11-30T10:12:00+00:00"
  },
  "roster": {
    "team1": ["山田","田中"],
    "team2": ["佐藤","鈴木"],
    "members": ["山田","田中","佐藤","鈴木"],
    "absent": [ { "name": "田中", "from_round": 3 } ]
  },
  "matches": [
    { "round": 1, "court": "A", "slots": ["山田","田中","佐藤",null] }
  ]
}
```
- `event` が null のとき（現在イベント未選択、または `p_event_id` が存在しない）: `roster` は `{"team1":[],"team2":[],"members":[],"absent":[]}`、`matches` は `[]`。
- 並び順: `roster` は登録順（`position` 昇順）、`matches` は `round` 昇順→`court` 昇順。
- `matches_updated_at` は試合表が未取込ならnull。`slots` の要素がnullならOPEN。`start_time` は `HH:MM:SS`。時刻は ISO 8601（タイムゾーン付き）。
- 互換: フィールドの追加は `api_version` を上げない（旧クライアントは未知フィールドを無視）。`api_version` が想定（1）と異なる場合、クライアントは取得失敗として扱う。
- 容量の目安: 最大180試合×約60バイト＋名簿100名で約15KB以内（変更WF 202612021415: 名簿の名前は `team1`・`team2`・`members` の3か所に出るため名簿100名で最大約2KB増えるが、15KB 以内に収まる）。取得頻度は参加者約40名×30秒に1回＋通知時で、Free枠（Egress 5GB/月）に十分収まる（試算）。
- 名簿の形（変更WF 202612021415）: `team1`・`team2` は従来どおり（`position` 昇順。旧フロントのために残す）。`members` は名簿全体の保存順（team 昇順→position 昇順＝先頭50名→51人目以降）、`absent` は欠席者（`absent_from_round` が NULL でない行）を同じ順で `{name, from_round}` に並べたもの。新クライアントは `members` が無い旧形も読める（`Roster.fromStoredTeams`）。フィールドの追加は `api_version` を上げない。

### 2.6 Realtimeとポーリング

| 項目 | 設計 |
|---|---|
| 購読対象 | Postgres Changes: `events`（INSERT・UPDATE）、`app_state`（UPDATE）。**チームでフィルタする**（postgres_changes の `filter`: `events` は `team_id=eq.<チームID>`、`app_state` は `team_id=eq.<チームID>`）。DELETEは購読しない（RLSが適用されないため）。`matches`・`roster_members`・`teams`・練習のテーブルは購読しない（試合表の一括置換で数百件の通知になるのを避ける。revision方式） |
| publication | `alter publication supabase_realtime add table public.events, public.app_state`。`app_state` は11本目のマイグレーションで作り直すため、publication への追加を冪等に再実行する。両テーブルにSELECTポリシーがあるため公開キーで受信できる |
| 通知源 | 運営RPCが `events.revision` を+1（`touch_event`）する更新1回＝通知1件。現在イベント・モード・チーム表示名の変更は `app_state.revision`、練習の変更は `app_state.practice_revision`。`admin_import_match_table` は `events` を1回だけ更新する（通知が2回出ない）。他の `admin_*` には `touch_event` の前後で2回更新する箇所が残る（PENDING-042） |
| 通知の使い方 | 通知の内容は表示に使わず、「再取得の契機」としてのみ使う。`app_state` の UPDATE の `old` には主キー（`team_id`）しか入らないため、通知を受ける側は**直前に見た `revision`・`practice_revision` を保持し、新しい値と比べて増えていれば**再取得する（`current_event_id`・`mode` の変化の判別は再取得した `get_team` の結果で行う）。`mode` が NULL への変更も `ModeChanged` として扱う。`practice_revision` の増加は `PracticeChanged`（初回は基準値を覚えるだけ。「変化なし」と「読み取り不能」を区別し、変化なしでは警告しない） |
| 閲覧側の動作 | 通知を契機に `get_team`（モード・表示名・版数）→モードが `match` なら `get_snapshot`、`practice` なら `get_practice_view` を再取得する。モードが変わったときは両方を取り直す。`ViewerSyncService` は、`EventUpdated` の `eventId` が表示中のイベントと異なる場合（運営が次のイベントを準備中の更新）は再取得を省く（表示中が未選択のときは全て再取得）。`CurrentEventChanged` は常に再取得 |
| 併用する保険 | **15秒ポーリング**（公開側 `get_team`。失敗時のバックオフは 15→30秒で上限30秒）＋画面復帰時の即時再取得。`revision`・`practice_revision` が変わったときだけ詳細を再取得する（通信量を抑える）。反映遅延は最大約15秒（失敗時でも30秒以内。AC-037）。試算: 約50接続で約3.3回/秒の軽い読み取り |
| 運営ページの購読 | 他端末の変更の反映。＋`practice_revision` の通知で `practice_get_state` を再取得（同じチームの別端末の練習操作を反映）。**自端末の保存でも通知が来る**ため、版数が自端末の最後の保存の戻り値と同じなら再取得を省く。Realtime 失敗時の補完は従来どおり30秒ポーリング |
| 規模の試算 | 交流戦: 1イベント約15,000メッセージ。練習: 1操作で1通知。1回の練習で名簿の編集・トグル・結果の入力を合わせて数百操作・約50接続 → 約1万メッセージ。複数チームの同時利用でも Free の月200万メッセージの数%未満。同時接続は約50で上限200に対し余裕。**ドラムロールの操作は「操作が止まって 400ms 後に確定した時点」で1回だけ保存する**（回している途中では送らない）ため通知が膨らまない |
| 未確認 | iOS Safari・Android Chromeのバックグラウンド復帰時の自動再接続は公式ページで確認できていない（ポーリング併用で緩和）。postgres_changes の `filter` が主キー付け替え後の `app_state` で動くことは実機で確認する |

### 2.7 公開キー（`sb_publishable_...`）の扱い・秘密情報の混入防止

| 項目 | 方針 |
|---|---|
| ブラウザに置いてよい情報 | SupabaseのURLと公開キー（`sb_publishable_...`）のみ。`VITE_SUPABASE_URL`・`VITE_SUPABASE_PUBLISHABLE_KEY` としてビルド時に埋め込む（dev-environment.md 7章）。値は配信物に含まれる前提（機密ではない） |
| 置いてはいけない情報 | secretキー（`sb_secret_...`）、`service_role` キー、データベース接続文字列、**開発者PIN・運営PINの平文とハッシュ**、運営トークンの値、PIN設定SQL（`set_dev_pin_hash` を含む）。リポジトリ・Actions Secrets・配信物のいずれにも置かない（UR-022）。開発者PINは環境変数 `DEV_PIN_VALUE` としてローカルだけで扱い、`.env.example` には変数名だけを書く |
| 旧形式キーの扱い | 旧 `anon` キー（JWT）は使わず、新方式の `sb_publishable_` を最初から使う（R8対策。2027年初頭の旧キー非推奨化に備える）。`SupabaseClientFactory` が起動時に形式を検証し、秘密キー形式（`sb_secret_`・`service_role` のJWT）を拒否する（深層防御） |
| `.env` | `.env.local` 等は `.gitignore`。リポジトリには値を含まない `.env.example` のみ |
| 混入の自動検査（UC-039の決定。実施はphase10の構成設計・実装WF） | (1) CIで、リポジトリに対し秘密情報スキャン（gitleaks または Trivy の secret スキャナ）を実行。(2) ビルド後の `dist/` に対し、禁止パターン（`sb_secret_`・`service_role`・`-----BEGIN`・`pin_hash`・`set_admin_pin`・`admin_pin`・`admin_token`・`dev_pin`・`team_pin`・`token_hash`・`/private\.(admin_token|team_pin|dev_pin|check_|set_)/`・JWT形式 `eyJ...`）を検索して見つかればCI失敗とする。**（設計同期: 実装WFフェーズ8）`sb_secret_`・`service_role` は、公開キー検証コードと伏字処理が語として正当に持つため、語ではなく秘密の値の形（`sb_secret_` に続く英数字16文字以上、`"role":"service_role"` の定義）で検出する。詳細は program-structure.md 9章。**(3) 閲覧・運営・開発者の3バンドルの分離検査（`check:dist`。閲覧に `admin_*`・`dev_*`・`team_login`・`team_logout`・`practice_*`〔書き込み系の RPC 名を列挙〕・SheetJS・qrcode を含めない。運営に `dev_*` と開発者のコードを含めない。**閲覧の禁止語・禁止元ファイルに、運営ページだけが使う `list_team_choices`〔`team_choices_rpc`〕と `supabase-team-choice-reader`・`team-choice-service`〔`team_choice_source`〕を追加した（変更WF 202612111000。`scripts/lib/dist-check.mjs`）。****閲覧が使う読み取り RPC の `get_team`・`get_practice_view`・`get_snapshot` と応答の項目名 `practice_revision` は許可**。広い語〔`practice_`・`set_`・単純な `private.`〕はライブラリの文字列や項目名を誤検出するため禁止語にしない）。(4) リリース前のローカル検査 `scripts/check-secret-leak.mjs`（環境変数の `DEV_PIN_VALUE`・`ADMIN_PIN_VALUE` の文字列が `dist/`・リポジトリ・ビルドログに含まれないことを確認。値は表示・保存しない。CI 非対象）。(5) 検査が通らない限りGitHub Pagesへ配信しない |
| 漏えい時の対応 | secretキーが混入したら直ちにダッシュボードで再発行し、履歴の除去を行う（UC-039 AF-1）。公開キーの再発行時は再ビルド・再配信 |
| 参考 | https://supabase.com/docs/guides/api/api-keys （公開キーとsecretキーの扱い。企画WFで参照済み。この環境での再確認は実施していない） |

### 2.8 ブラウザ保存領域（サーバーへ送らないデータ）

| 保存領域 | キー | 値 | 寿命 | 設計 |
|---|---|---|---|---|
| localStorage | `pickle.viewer.team.v1` | 覚えているチームID（文字列） | 利用者が消すまで／削除済みチームが見つかったとき消す | `LocalStorageTeamStore`（公開ページ。URL の `?team=` が優先。URL 指定のチームが無いときだけ記憶を使う） |
| localStorage | `pickle.viewer.selectedName.v2` | `{teamId, name}`（JSON） | 利用者が消すまで | `LocalStorageNameStore`（UR-004。サーバーへ書かない）。**表示するチームが保存された `teamId` と異なるとき、名前を捨てる**。旧キー `pickle.viewer.selectedName.v1` は起動時に削除 |
| localStorage | `pickle.admin.session.v1` | `{token, teamId}`（JSON） | ログアウトまたは `TOKEN_INVALID` まで | `LocalStorageAdminTokenStore`。**PIN は保存しない**。別のチームへのログイン成功時は上書きし、先のトークンはサーバーでも失効を試みる（`team_logout`。失敗は無視してよい。端末からは確実に消える） |
| localStorage | `pickle.admin.practiceQueue.v1.<チームID>` | 未送信の練習の変更の配列（RPC 名＋引数＋採番済み uuid＋追加時刻。`targetKey` で畳み込み） | 送信が完了するまで。**明示ログアウト後も端末に残す**（同じチームで再ログインすると送られる。未送信があるときはログアウト前に確認ダイアログを出す） | `LocalStoragePracticeQueueStore`。先頭から順に再送し、成功した分を取り除く。`TOKEN_INVALID` のときは**消さずに保持**してログイン画面へ。ほかの拒否（`VALIDATION` 等）はキューに残したまま画面に示す。**`{"ok": true, "applied": false}` は成功としてキューから取り除く**。未送信の `upsertMember` の引数に名簿の名前が含まれるため、名前が端末に残る |
| localStorage | `pickle.admin.practiceState.v1.<チームID>` | `practice_get_state` の戻り（名簿・試合・結果・成績。JSON）。成功のたびに上書き | 運営の明示ログアウト・別チームのログインで前チーム分を消す。トークン無効・ロック・同チーム再ログインでは残す | `LocalStoragePracticeStateCache`（ポート `PracticeStateCache`。`save`・`load`・`clear`）。`SupabasePracticeStateReader` が COMMUNICATION／TIMEOUT／SERVICE_UNAVAILABLE のときだけ `fromCache: true` で返す。`start()` の初回表示だけに使い、写し由来の結果は再取得の採用に使わない。名簿の名前・成績が端末に残る |
| localStorage | `pickle.admin.bottomScreen.v1` | `{ "<チームID>": { "practice"?: "<画面名>", "match"?: "<画面名>" } }`（JSON。チームごと・タブごとの下部画面名だけ。入力途中の文字・スクロール位置・PIN・トークンは保存しない） | 利用者が消すまで（ログアウトしても残す。画面名だけで秘密を含まない） | `LocalStorageBottomScreenMemory`（ポート `BottomScreenMemory`。`load`・`save`。描き直しのたびに現在の下部画面を渡し、変わったときだけ書く。ログイン後・再読み込み後の復元に使う。読んだ値は画面側の許可リストで検査し、許可されない値は「記憶なし」として既定に戻す。保存領域が使えないとき・書き込みに失敗したときは例外を出さず無視する。サーバー・RPC には送らない。変更WF 202612081030） |
| localStorage | `pickle.admin.lastTeamId.v1` | 直近にログインしたチームID（ログイン画面の初期入力用。PIN は保存しない） | 利用者が消すまで（ログアウトしても残す） | 運営のログイン画面（`login-state.ts`） |
| localStorage（削除対象） | `pickle.practice.index.v1`・`pickle.practice.session.<ID>.v1` | 旧版の練習会 | **起動時に削除**し、読み込まない（`pickle.practice.` の接頭辞のキーをすべて削除） | 運営の `LegacyStorageCleaner` |
| sessionStorage（削除対象） | `pickle.admin.pin.v1` | 運営PIN（平文） | 起動時に削除（PIN保持の廃止） | 運営の `LegacyStorageCleaner` |
- 旧 `pickle.viewer.selectedName.v1` の削除は閲覧版の `LegacyStorageCleaner`（`src/infrastructure/viewer/`。閲覧バンドルに運営のコードを入れないため別ファイル）が行う。起動順は 旧キー削除→トークンの復元→ワークスペース・同期の開始。
- 開発者ページ: 開発者PINは**メモリ内のみ**（変数）。localStorage・sessionStorage に書かない。
- 版数（`v1`・`v2`）付きのキー名で、形式変更時に旧値を無視できる。排他制御は不要（1タブ内の単純な読み書き。キューは1端末1タブを前提）。

## 3. 外部サービス連携定義

### 3.1 外部API仕様（Supabase）

| 項目 | 内容 |
|---|---|
| サービス | Supabase（Freeプラン）。システム要件で決定済みの唯一の外部サービス |
| エンドポイント | `{VITE_SUPABASE_URL}/rest/v1/rpc/{関数}`（RPC）、`/rest/v1/{テーブル}`（読み取り）、Realtime（WebSocket）。supabase-js が組み立てる |
| 認証方式 | 公開キー（`sb_publishable_...`）。`anon` ロールとして扱われ、権限はRLS・GRANTで決まる。運営の認可はチーム別のトークン（`team_login` が発行。1.4）、開発者は開発者PIN。Supabase Authは使わない（`persistSession`・`autoRefreshToken`・`detectSessionInUrl` をfalse）。`createClient` の URL は https か 127.0.0.1／localhost の http のみ許可（CI のローカル Supabase 用。`127.0.0.1.example.com`・`127.0.0.10` 等は拒否） |
| レート制限・無料枠 | API: 無制限（Free）。DB 500MB、Egress 5GB/月、Realtime同時接続200・メッセージ200万/月・100メッセージ/秒・ペイロード256KB。1週間低活動でプロジェクト停止（前日確認の運用で対応。UR-028）。自動バックアップなし（tech-investigation/supabase-free-tier-and-realtime.md） |
| 新方式キーとsupabase-js | `sb_publishable_` を受け付ける supabase-js のバージョンを `package.json` で固定する（必要な最小バージョンはこの環境で未確認。実装WFで公式の対応表を確認し、Realtime・RPCが新方式キーで動作することを試験環境で確認する） |
| 参考ドキュメント | https://supabase.com/docs/guides/api/api-keys 、 https://supabase.com/docs/guides/realtime/postgres-changes 、 https://supabase.com/docs/guides/realtime/limits 、 https://supabase.com/docs/guides/database/postgres/row-level-security 、 https://supabase.com/docs/guides/database/functions 、 https://www.postgresql.org/docs/current/pgcrypto.html 、 https://supabase.com/pricing |

### 3.2 ラッパーインターフェース（ライブラリの型をドメイン層へ漏らさない）

| 外部 | ラッパー（ポート）| 実装（インフラ層） | 漏洩させない型 |
|---|---|---|---|
| supabase-js（読み取り） | `EventRepository`・`MatchTableRepository`（ドメイン。メソッドの先頭に `TeamId`）・`TeamReader`・`PracticeViewReader`（ドメイン `src/domain/ports/`）・`TeamChoiceReader`（運営のログイン画面の選択肢。`src/domain/ports/team-choice-reader.ts`） | `SupabaseEventRepository`・`SupabaseMatchTableRepository`・`SupabaseTeamReader`・`SupabasePracticeViewReader`（`src/infrastructure/supabase/`。閲覧・運営の共用）・`SupabaseTeamChoiceReader`（運営だけが使う） | `PostgrestError`・`SupabaseClient`・JSON行 |
| supabase-js（運営の練習の読み取り） | `PracticeStateReader`（`src/application/admin/ports/`） | `SupabasePracticeStateReader`（`src/infrastructure/admin/`。トークンを送る運営専用） | 同上 |
| supabase-js（Realtime） | `EventChangeNotifier`（ドメイン。`start(team, listener)`） | `SupabaseEventChangeNotifier`（チームでフィルタ） | `RealtimeChannel`・ペイロード |
| supabase-js（書き込みRPC） | `AdminCommandGateway`（13操作・第1引数 `AdminToken`）・`PracticeCommandGateway`（アプリ。`src/application/admin/ports/`） | `SupabaseAdminCommandGateway`・`SupabasePracticeCommandGateway`（`src/infrastructure/admin/`。RPC 名を含む書き込み系は閲覧バンドルに入れない） | 同上 |
| supabase-js（開発者RPC） | `DevGateway`（`src/application/dev/ports/`） | `SupabaseDevGateway`（`src/infrastructure/dev/`） | 同上 |
| SheetJS | `MatchTableFileParser`（アプリ） | `SheetJsMatchTableFileParser` | ワークブック・シート型 |
| ブラウザ保存領域 | `ParticipantNameStore`（`teamId` 付き）・`AdminTokenStore`・`TeamStore`・`PracticeQueueStore`・`PracticeStateCache`・`BottomScreenMemory`・`ConnectivityMonitor`（アプリ） | `LocalStorageNameStore`・`LocalStorageAdminTokenStore`・`LocalStorageTeamStore`・`LocalStoragePracticeQueueStore`・`LocalStoragePracticeStateCache`・`LocalStorageBottomScreenMemory`・`BrowserConnectivityMonitor`（旧 `AdminPinStore`・`SessionStorageAdminPinStore` は廃止） | `Storage` |
| qrcode | （ポートなし。UI専用のためプレゼンテーション層の関数 `renderQrCode`。運営ページと開発者ページに専用の同名ファイルを置く。YAGNI） | — | — |

### 3.3 リトライ・タイムアウト・サーキットブレーカー方針

| 項目 | 方針 |
|---|---|
| 読み取りのタイムアウト | 10秒（`requestTimeoutMs`）。タイムアウトは `DataAccessError(Timeout)` |
| 書き込み（RPC）のタイムアウト | 15秒（bcrypt検証を含むため読み取りより長い） |
| 読み取りのリトライ | インフラ層ではしない。閲覧側は `ViewerSyncService` が**15秒ごとのポーリング**（公開側 `get_team`）と失敗時の間隔延長（15→30秒。上限30秒）で再試行する。運営側は `AdminWorkspace` がRealtime切断中30秒ごとにポーリングする |
| 書き込みのリトライ | **交流戦の運営RPC（`admin_*`）は自動リトライしない**（二重実行の懸念を避ける。利用者の再操作＋冪等なRPC）。通信系エラーのあとは必ず最新を再取得してから再操作させる。**練習の書き込み（W19〜W29）はこの方針の例外**: 冪等で、端末の未送信キューが通信失敗・タイムアウト・サービス停止のとき自動で再送する（間隔 5→10→20→40→60秒の上限。`online` イベントでも即時再送） |
| リトライ対象のエラー種別 | 通信失敗・タイムアウト・502/503/504（読み取り。練習の書き込みも）。PIN・トークン関連・検証エラー・競合はリトライ対象外 |
| サーキットブレーカー | 導入しない（YAGNI。連続失敗時は画面が「サービスが一時停止している可能性」を案内し、ポーリング間隔は上限まで延びる） |
| Realtime | supabase-js の自動再接続に委ねる。切断中は閲覧側がポーリングへ切り替わる（`Polling`状態） |

## 4. リポジトリ具象実装方針

### 4.1 各リポジトリの実装方針（ドメインのポートの全メソッド）

| ポート・メソッド | 実装クラス | 実装方針 |
|---|---|---|
| `EventRepository.loadCurrent(team)` | `SupabaseEventRepository` | R1（`p_team_id`・`p_event_id=null`）を1回呼び、`SnapshotMapper.toSnapshot`。現在イベント未選択はnull |
| `EventRepository.loadById(team, id)` | 同上 | R1（`p_team_id`・`p_event_id=id`）。該当なし（別チームのイベントを含む）はnull |
| `EventRepository.listSummaries(team)` | 同上 | R2（`events` を `team_id` で絞り、`id,name,updated_at,matches_updated_at,round_count` を `created_at` 降順、上限100件）とR3（そのチームの `app_state.current_event_id`）を並行取得し `toSummaries` で結合 |
| `MatchTableRepository.findByEventId(team, id)` | `SupabaseMatchTableRepository` | R1（`p_team_id`・`p_event_id=id`）の `matches` から `MatchTable` を生成（空ならnull） |
| `EventChangeNotifier.start(team, listener) / connectionState` | `SupabaseEventChangeNotifier` | 2.6の購読（チームでフィルタ）。`events` 変更→`EventUpdated`、`app_state` 変更→`CurrentEventChanged`・`ModeChanged`・`PracticeChanged`。状態は `SUBSCRIBED`→`Connected` ほか |
| `AdminCommandGateway`（全13メソッド・第1引数 `AdminToken`） | `SupabaseAdminCommandGateway` | `login`（W1）・`logout`（W1b）・`setMode`（W18）・`createEvent`（W2）・`setCurrentEvent`（W3）・`updateEventSettings`（W4）・`setCurrentRound`（W6）・`importMatchTable`（W11）・`openSlotFromRound`（W12）・`restoreOpenSlots`（W13）・`renameMember`（W14）・`restoreRenameMember`（W15）・`assignRestPlayer`（W10）を1対1で呼ぶ。**`renameSlot`・`replaceRoster`・`replaceMatchTable`・`openSlot` は削除した**（対応する RPC を削除）。引数はドメインオブジェクトから `AdminRpcPayloadSerializer` で変換。戻りは `AdminRpcResultMapper` で `GatewayResult` に変換 |
| `TeamReader.find(team)` | `SupabaseTeamReader` | R3b（`get_team`）。`team: null` は「存在しない」（エラーにしない） |
| `TeamChoiceReader.list()` | `SupabaseTeamChoiceReader` | R3c（`list_team_choices`）。`toTeamChoices` で `TeamId.tryCreate`・`TeamDisplayName.create` に写す。タイムアウト10秒。一部でも不正な要素があれば全体を失敗（`DataAccessError`）にする |
| `PracticeViewReader.load(team)` | `SupabasePracticeViewReader` | R4（`get_practice_view`）→ `PracticeView`（行変換は `practice-row-mapper.ts`。閲覧・運営の共用） |
| `PracticeStateReader.read(token)` | `SupabasePracticeStateReader`（運営） | R5（`practice_get_state`）。戻りは `GatewayResult<PracticeState>`（インフラ層はアプリ層のエラー型を import できないため）。通信系の失敗のときだけ端末の写し（`fromCache: true`）を返す |
| `PracticeCommandGateway`（W19〜W29） | `SupabasePracticeCommandGateway` | メソッドは `(token, args)` の共通形。RPC 引数名への変換は `PracticeRpcSerializer`、戻りは `PracticeRpcResultMapper`（`AdminRpcResultMapper` に委譲）。共通送信口 `PracticeRpcTransport`（RPC 1回呼び・タイムアウト・通信失敗の `GatewayResult` 化） |
| `DevGateway`（D1〜D6） | `SupabaseDevGateway` | `DevRpcSerializer`・`DevRpcResultMapper`。開発者PINは毎回引数で送り、保持しない |

- AI判断: 試合表のみの読み取り（`findByEventId`）も専用RPCを作らず `get_snapshot` を共用する。理由: 取込上書き直前の1回限りの用途で、RPCを増やすと権限・RLS確認の対象が増える（YAGNI・安全側）。
- object-design-*.md との整合: ドメインのポート（`EventRepository`・`MatchTableRepository`・`EventChangeNotifier`・`TeamReader`・`PracticeViewReader`）と、アプリケーション層のポート（`AdminCommandGateway` 13メソッド・`PracticeCommandGateway`・`PracticeStateReader`・`DevGateway` ほか）の全メソッドに対する実装方針を上表で定義した（漏れなし）。

### 4.2 データマッピングルール（ドメインオブジェクト ↔ 永続化形式）

DDD採用のため、ドメインオブジェクトと永続化スキーマ（DB行・JSON）は分離し、変換は `SnapshotMapper`（DB→ドメイン）と `AdminRpcPayloadSerializer`（ドメイン→RPC引数）が担う。

#### Event ↔ `events`・`roster_members`
| ドメイン | DB（列・JSONキー） | 型変換ルール |
|---|---|---|
| `Event.id: EventId` | `events.id` / `event.id` | uuid文字列 ↔ `EventId.of`。チーム帰属（`events.team_id`）はドメインの `Event` には持たず、リポジトリの `TeamId` 引数で絞る |
| `Event.name: EventName` | `events.name` | 文字列 ↔ `EventName.of`（不正値は `DataAccessError(Unexpected)`） |
| `Event.teamNames: TeamNames` | `team1_name`・`team2_name` | 2列 ↔ `TeamNames.of(TeamName, TeamName)` |
| `Event.settings.startTime: TimeOfDay` | `start_time`（time） | `"HH:MM:SS"` → `TimeOfDay.parse`。書き込みは `format()` の `"HH:MM"` |
| `Event.settings.matchMinutes` | `match_minutes` | smallint ↔ number |
| `Event.settings.courtCount` | `court_count` | smallint ↔ number |
| `Event.currentRound: CurrentRound` | `current_round`（0=未開始） | 0 ↔ `NOT_STARTED`、n ↔ `CurrentRound.of(n, round_count)` |
| `Event.roster: Roster` | `roster_members`（`team`・`position`・`name`・`absent_from_round`） | 名前の変更（W14・W15。変更WF 202612042124）でも名簿を同じ保存区画の規則（i 番目 → `team = 1 + i/50`・`position = i%50`）で全削除→再挿入して並べ直す（`private.rewrite_roster`）。読み取り: `roster.members`（なければ team1＋team2）と `roster.absent` → `Roster.of(members, absent)`。書き込み: `Roster` → `p_roster = { members, absent }`（W11 の復元用。通常の取込は `p_roster` を送らず DB が試合表から作る）。保存区画: `members` の先頭50名 → `team=1`、51人目以降 → `team=2`（`position` は 0〜49） |
| `Event.revision` | `events.revision` | bigint ↔ number（2^53以内。本件の更新回数では到達しない） |
| `Event.updatedAt` / `matchTableUpdatedAt` | `updated_at` / `matches_updated_at` | ISO 8601 ↔ `Date`。nullは `null` |
| `round_count`（DB列） | `events.round_count` | ドメインでは持たず、`MatchTable.roundCount()` と整合する非正規化列（W7が更新）。`EventSummary.roundCount` に使用 |

#### MatchTable ↔ `matches`
| ドメイン | DB | 型変換ルール |
|---|---|---|
| `MatchTable.eventId` | `matches.event_id` | uuid ↔ `EventId` |
| `Match.round: RoundNumber` | `matches.round` | smallint ↔ `RoundNumber.of` |
| `Match.court: CourtId` | `matches.court`（`char(1)`） | `'A'`〜`'F'` ↔ `CourtId`（`char(1)` の末尾空白は発生しない1文字） |
| `Match.pair1`（`Slot`×2） | `slot_p1a`・`slot_p1b` | 位置0・1 |
| `Match.pair2`（`Slot`×2） | `slot_p2a`・`slot_p2b` | 位置2・3 |
| `Slot.named(name)` / `Slot.open()` | 列の値 / NULL | 文字列 ↔ `Slot.named(PlayerName.of)`、NULL ↔ `Slot.open()` |
| RPC引数 `slots`（W7） | 配列長4 `[p1a,p1b,p2a,p2b]` | `AdminRpcPayloadSerializer.matches` が生成。DB→ドメイン（`get_snapshot` の `matches[].slots`）と同じ並び |
| `SlotPosition` | `p_position`（W8〜W10） | 0→`slot_p1a`、1→`slot_p1b`、2→`slot_p2a`、3→`slot_p2b` |
- ネスト構造のフラット化: 1つの `Match`（2ペア×2枠）を1行4列にフラット化する（別テーブル・JSON列にしない。理由: 枠単位の更新（W8〜W10）を1行・1列の更新で行え、RLS・制約・pgTAP検証が単純になる。AI判断）。

#### EventSummary ↔ `events`＋`app_state`
`id`・`name`・`updated_at`・`matches_updated_at`・`round_count` と、そのチームの `app_state.current_event_id` との一致で `isCurrent` を導出。

#### 練習の記録 ↔ `practice_*` の行
`PracticeRecord`（名簿・参加状態・ラウンド・試合・結果）と行の変換は、閲覧向けの名前だけの `PracticeView` と、運営向けの `PracticeRecord`＋名簿の突き合わせで形が違うため、行単位の関数（性別コード `M`/`F`/`U` ↔ `Gender`・点数・4名・順位）を `src/infrastructure/supabase/practice-row-mapper.ts`（RPC 名を含まない）に置き、運営側 `practice-state-mapper.ts` が共用する。名簿から外れた人の名前は ID を持たない（試合は4名の名前のスナップショットで保存し、`MemberId`＝uuid と名前の変換は mapper が行う）。JSON の `schemaVersion` は不要（行単位のため）。

### 4.3 クエリ/フィルタリング方針
- 検索条件: チームID（必須。`events.team_id`・`app_state.team_id` で絞る）。現在イベント／ID指定のみ。一覧は `created_at` 降順・上限100件、ページネーションなし（イベント数は年に数件のため。YAGNI）。`dev_list_teams` もページネーションなし。練習の読み取りは件数制限なし（1万試合の集計は DB で行い、集計結果と今日の試合だけを返す）。
- ソート: `roster_members` は `(team, position)`、`matches` は `(round, court)`（`get_snapshot` 内で整列）。
- 取得は常に「イベント単位の全件」（最大180試合・名簿100名）。差分取得・条件絞り込みは行わない（データが小さく、整合性を優先）。

## 5. 整合性確認・申し送り

### 5.1 整合性確認の結果
| 確認項目 | 結果 |
|---|---|
| object-design-*.md の全ポートに具象実装方針があるか | あり（4.1。ポート8種のうちインフラ実装はSupabase系4クラス＋ブラウザ保存領域2クラス＋パーサー。後者は各 object-design-*-infrastructure.md に記載） |
| object-design-admin-page-application.md の `AdminCommandGateway` 13メソッド（変更WF 202612071524 で 12→13。`login`・`logout`・`setMode` を追加、`verifyPin`・`renameSlot` を削除）とRPC引数の一致 | 一致（1.1の対応表と1.2。`createEvent` の `p_event_id`、`updateEventSettings` の7引数、`importMatchTable` の戻り `round_count`・`current_round_reset` を確認） |
| `GatewayErrorCode` とRPCの失敗コードの対応 | 一致（1.3） |
| `get_snapshot` のJSONと `SnapshotMapper` の入力、`AdminRpcPayloadSerializer.matches` の出力の形式 | 一致（2.5・4.2。`slots` の並びと null=OPEN が両方向で同じ） |
| 名称の制約値（20/20/40・50名・30ラウンド・コート1〜6・分1〜60）がドメインとSQLのCHECK・RPC検証で同一か | 同一（共通の制約値表と2.1のCHECK、function-spec共通規約） |
| system-requirements.md との整合 | データ管理（Supabase PostgreSQL・RLS・SECURITY DEFINER RPC・revision方式・bcrypt・5回/60秒ロック・公開キー）に一致。新たなデータストア・外部サービスの追加なし |
| テスト用ダミー実装の禁止 | 設計に含めていない。RLS・RPC・Realtimeは試験用Supabase環境の実サービス（pgTAP・実RPC）で試験する |
| gui-design.md の申し送り1〜5 | 1: 未開始=`current_round=0`（2.1）。2: 枠単位・ペアOPENは2枠NULL（4.2）。3: 取込は両ペアOPEN許容（W11は枠単位でNULL可）。4: 後勝ち（1.1）。5: 運営のログイン状態はトークンを localStorage に保存（PINは保存しない。2.8） |

### 5.2 phase7・phase8からの申し送りの対応
| 事項 | 対応 |
|---|---|
| 取込上書きのUndo（置換RPCは冪等） | W7は置換で冪等（1.1）。上書き前の試合表を同じW7で復元 |
| RPCは1操作ごとに原子的 | 1.1の共通規約 |
| PIN検証・ロック・RLSはSQL側 | 1.4・2.4 |
| フロントとDBマイグレーションの適用順序と互換 | 2.3（DB先→フロント、追加のみ互換、破壊的変更は2段階） |
| 公開物への秘密情報混入検査 | 2.7（CIの秘密情報スキャン＋`dist/` の禁止パターン検索） |
| 名前の最大文字数・許可文字 | 共通の制約値表（ドメイン設計書）と2.1・RPC検証で同一 |

### 5.3 実装WFで検証する事項（未確認事項）
1. RLS・GRANT・RPCの許可/拒否のpgTAPテスト（`anon` の書き込み拒否、PINなし/誤PIN、ロック、原子性、冪等性）。handover-notes.md D・A-1 R1/R2。
2. `pgcrypto` の関数が `extensions` スキーマにあること、`gen_salt('bf', 10)` の検証時間、`normalize(..., NFKC)` の利用可否（PostgreSQLのバージョン）。
3. 新方式の公開キー（`sb_publishable_`）で supabase-js の RPC・Realtime が動作する最小バージョン。
4. iOS Safari・Android ChromeでのRealtimeの再接続挙動（バックグラウンド復帰）。
5. SheetJS `xlsx.mini.min.js` でCSV・xlsxが読めること、`TextDecoder('shift_jis')` のブラウザ対応、実Excel保存CSV（Shift_JIS）での文字コード判定。
6. supabase-js の `abortSignal` によるタイムアウト指定方法。**（確認済み・実装WF）** クエリビルダーの `.abortSignal(AbortSignal.timeout(ms))` で指定でき、中断はエラー値（`message: "AbortError: ..."`・status 0）で返る（型定義と postgrest-js 2.119.2 のソースで確認。実サービスでの動作確認は統合試験で行う）。
7. SQL Editorの実行履歴にPINが残る場合の削除手順。
8. `get_snapshot` の応答時間・サイズ（最大規模のデータで）。
9. （変更WF 202612021415）新RPC3本の許可・拒否・原子性・冪等性（pgTAP 07 と更新した 01・03・04・05・06。後日、ローカル Supabase で実行＝PENDING-001）。10. 名簿100名・欠席者を含む `get_snapshot` の応答サイズ。11. 本番の動作確認（試験用イベントで W11〜W13・W10 を1回ずつ。本番適用時に実施）。12.（変更WF 202612042124）新RPC2本（W14・W15）の許可・拒否・原子性・冪等性（pgTAP 08 と更新した 01・04・06。後日、ローカル Supabase で実行＝PENDING-001）。本番適用後の確認は PIN を使わない範囲（新RPCが誤PINで `PIN_INVALID`・anon の直接書き込みが拒否・`get_snapshot` の応答の形が従来と同じ）で、運営操作の確認は公開後にユーザーがスマホで行う（PENDING-008）。

### 5.4 phase10（プログラム構成）への申し送り
| # | 事項 |
|---|---|
| 1 | `supabase/migrations/`・`supabase/tests/`・`supabase/config.toml` の配置（2.3の12ファイルの命名）。`config.toml` で公開スキーマを `public` のみにする |
| 2 | 秘密情報スキャン・`dist/` 禁止パターン検索のCI構成（2.7）。DBマイグレーションは**本番へはCIで自動適用しない**（手動。2.3）。CI の `db-test` ジョブ（使い捨てのローカル Supabase）で pgTAP・統合試験・移行リハーサルを実行し、`deploy` はその成功を待つ |
| 3 | 層の依存方向を守る静的検査（import制限のlint等。layered-architecture.md 申し送り5） |

---

## チーム制・練習 v2 の反映（変更WF 202612071524-team-mode-redesign。Step12 で差分設計から反映）

> 本章は変更WF 202612071524-team-mode-redesign の差分設計（delta-infra-interface.md・delta-design-db-migration.md）を、実装の最終形（マイグレーション `20261210100000_team_mode.sql`・design-sync-log.md の DS-1〜134）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/` に履歴として残す。0〜5章の本文は本変更を反映済み（旧版の記述は残していない）。
> **旧「練習機能の追加（変更WF 202612051511-practice-pairing）」の章は廃止した**（練習会・アップロード・`practice_sessions`・R4〜R6（旧）・W16・W17・`pickle.practice.*` はすべて削除。経緯は changes/202612051511-practice-pairing/ に残る）。
> 開発者PIN・運営PINの値は本書にもどのファイルにも書かない。

### 1. 練習の RPC（トークン認可・チーム別・行単位。W19〜W29・R4・R5）

練習の書き込みは**操作ごとの小さな RPC**。すべて第1引数 `p_token`（運営トークン）で、トークンのチームの練習の記録だけを操作する。先頭で `private.practice_lock(チーム)`（`app_state` 行を `FOR UPDATE`）を取り、同じチームの練習の書き込みを直列化する（`events`→`app_state` の順を逆にしない）。成功時は `app_state.practice_revision` を +1 し、応答に `practice_revision`（更新後の版数。`applied: false` のときは含めない）を入れる。**冪等**（同じ引数の再送は同じ結果）。同じ試合・同じ人への保存は、後から保存した内容が残る（行単位の上書き。後勝ち）。主キーは端末が採番する uuid（`member_id`・`match_id`）。

| # | 名称 | 引数 | 概要 |
|---|---|---|---|
| W19 | `practice_upsert_member` | `p_token`, `p_member jsonb`（`id`・`name` 1〜20・`gender` `M`/`F`/`U`・`settings`・`position` 0〜99） | 名簿に1人を追加・修正。新規の人は `participating = false`。既存の人の `participating`・`settings` は変えない（設定の更新は W28 だけ）。`ROSTER_FULL`（100名）・`DUPLICATE`（NFKC 正規化＋前後空白除去後の完全一致）の検査は最初の書き込みより前。**改名のときは同じトランザクションで、そのチームの `practice_matches` の4名と `practice_rounds.rest_names` の旧名を新名へ更新**する（削除のときだけ名前のスナップショットを残す）。名前は `private.name_issue` の `team` 相当（REQUIRED・TOO_LONG・INVALID_CHAR）。固定ペアの矛盾は `VALIDATION` |
| W20 | `practice_import_members` | `p_token`, `p_members jsonb`（最大100件。要素は W19 と同じ形） | CSV 取込。名簿に無い人だけを `participating = false` で追加し、すでにいる人（完全一致）は変更しない。戻りに `added`・`skipped`（100名超過で追加しなかった数）・`unchanged` |
| W21 | `practice_delete_member` | `p_token`, `p_member_id uuid` | 名簿から外す（行ごと削除。作成済みの試合の4名の名前は残る）。無ければ `applied: false` |
| W22 | `practice_set_participation` | `p_token`, `p_member_id uuid`, `p_participating boolean` | 参加/不参加のトグル。サーバーに保存され、日が変わっても戻らない。人が無ければ `applied: false` |
| W23 | `practice_set_matchups` | `p_token`, `p_matchups jsonb`（6通りの許可/禁止） | 試合全体の対戦種類設定。キーは固定の6つ。欠けていれば `VALIDATION` |
| W24 | `practice_save_round` | `p_token`, `p_round jsonb`（キーは snake_case: `play_date` `YYYY-MM-DD`（JST）・`round_no` 1〜200・`court_count` 1〜25・`rest_names`（≤100）・`matches`〔`id`・`court`・`p1a`・`p1b`・`p2a`・`p2b`・`score1`・`score2`。件数 ≤ court_count〕） | 1ラウンドを保存（組んだとき・作り直し・入れ替え）。同じ `(play_date, round_no)` があれば**そのラウンドの試合を置き換える**（作り直した試合は結果なしに戻る）。保存後、チームの総試合数が1万を超えたら古い試合（`play_date`→`round_no` 昇順）から削除（同一トランザクション）。`play_date` は「今日（JST）から7日前まで、未来は1日まで」（端末の時計のずれと、未送信キューの再送が日付をまたぐ場合の許容） |
| W25 | `practice_set_result` | `p_token`, `p_match_id uuid`, `p_score1 smallint`, `p_score2 smallint` | 結果を保存。0〜30 の整数。範囲外は `RESULT_OUT_OF_RANGE`。試合が無ければ `applied: false`（`NOT_FOUND` は返さない） |
| W26 | `practice_clear_result` | `p_token`, `p_match_id uuid` | 結果を消す（結果なしに戻す）。すでに結果なし・試合なしは成功（試合なしは `applied: false`） |
| W27 | `practice_clear_all` | `p_token` | そのチームの練習の試合・ラウンドをすべて消す。**名簿・対戦設定・参加状態は消さない**（確認文に明記） |
| W28 | `practice_set_member_settings` | `p_token`, `p_member_id uuid`, `p_settings jsonb` | 人ごとの設定（入ってよいペア種類・ペアにしない相手・対戦させない相手・固定ペア）だけを更新。相手は `member_id` の配列。名簿にいない相手は `VALIDATION`。不参加の人の設定も保持 |
| W29 | `practice_set_all_participation` | `p_token`, `p_participating boolean` | 全員の参加状態を1回の操作で設定し、`practice_revision` を **1だけ** 増やす。戻りに `changed` |
| R5 | `practice_get_state` | `p_token` | 運営の練習画面用（トークン認可の読み取り。SECURITY DEFINER）。名簿（`id`・`settings` を含む）・`matchups`・今日（JST）の全ラウンド（試合の `id` を含む）・通算成績・`practice_revision`・`today`・`api_version` |
| R4 | `get_practice_view` | `p_team_id text` | 公開ページの練習の表示用（SECURITY DEFINER。公開キー）。チームが無ければ `{"ok": false, "code": "NOT_FOUND"}`。応答は 4.5 |

- **キューの詰まりの防止**: 未送信キューの再送が、対象が消えたことによる失敗で止まらないよう、W21・W22・W25・W26・W28 は対象が無いとき `{"ok": true, "applied": false}`（`practice_revision` を増やさない）を返す。クライアントは `applied: false` を拒否として扱わず、キューから取り除く。
- 入力検証の失敗は `{"ok": false, "code": "VALIDATION", "issues": [{field, code}]}`。`field` は `playDate`・`roundNo`・`courtCount`・`restNames`・`matches[i].court` 等。`code` は `INVALID_FORMAT`・`OUT_OF_RANGE`・`DUPLICATE` と `name_issue` の各コード（結果の範囲外だけ W25 が `RESULT_OUT_OF_RANGE`）。
- 人ごとの設定（`practice_members.settings` jsonb）: `{"allowed_pair_kinds": ["MM","FF","MX"], "avoid_partners": ["<member_id>"], "avoid_opponents": ["<member_id>"], "fixed_partner": null}`。初期値は3種すべて許可。検証は DB（`private.practice_settings_issue(p_members, p_member_id, p_settings)`。コード `INVALID_FORMAT`・`UNKNOWN_MEMBER`・`SELF_REFERENCE`・`FIXED_PARTNER_CONFLICT`）とクライアントのドメイン（`MemberSettings`）の二重。人が削除されたら、その `member_id` は読み取り時に無視する。
- 日付: `play_date` は JST の `date`。「今日」はサーバー側で `(now() at time zone 'Asia/Tokyo')::date`。「今のラウンド」は今日の最大の `round_no`（今日に無ければ未開始）。クライアントも「今日」は日本時間で求める（`PlayDate.fromInstant`）。ラウンド番号は日ごとに 1 から。同時に同じ `round_no` を送った場合は後から保存した内容が置き換える。

### 2. 練習のテーブル（`public`。RLS 有効・ポリシーなし・anon／authenticated に権限なし。読み取りは R4・R5 の RPC だけ）

| テーブル | 主な列・制約 |
|---|---|
| `practice_members` | `team_id`（`references teams(id) on delete cascade`）・`id uuid`（主キー `(team_id, id)`）・`name`（1〜20。一意 `(team_id, name)`）・`gender char(1)`（`M`/`F`/`U`）・`participating boolean`（既定 false）・`settings jsonb`・`position int`（0〜99。登録順）。名簿の上限100名は RPC 内で検査 |
| `practice_settings` | `team_id`（主キー。外部キー cascade）・`matchups jsonb`（6キー。既定は全て true）・`updated_at` |
| `practice_rounds` | `team_id`（外部キー cascade）・`play_date date`・`round_no smallint`（1〜200）・`court_count smallint`（1〜25）・`rest_names text[]`（≤100）・`created_at`。主キー `(team_id, play_date, round_no)` |
| `practice_matches` | `team_id`（外部キー cascade）・`(team_id, play_date, round_no)` で `practice_rounds` に外部キー（cascade）・`id uuid`（主キー `(team_id, id)`）・`court_no`（1〜25。一意 `(team_id, play_date, round_no, court_no)`）・`p1a`・`p1b`・`p2a`・`p2b`（名前のスナップショット）・`score1`・`score2 smallint`（CHECK: 両方 NULL か、両方 0〜30。**結果あり＝`score1 is not null`**）。索引 `practice_matches_order_idx(team_id, play_date, round_no)` |

- 補助関数（`private`。実行権限なし）: `practice_settings_issue`・`practice_lock`・`practice_bump`（版数 +1）・`practice_int`・`practice_standings`（全期間の集計）・`practice_day_rounds`・`practice_matchups`・`operator_pin_issue`（運営PINの形式検査）。

### 3. 開発者の RPC（D1〜D6。第1引数 `p_pin`＝開発者PIN。毎回検証・トークンなし）

| # | 名称 | 引数 | 概要・失敗 |
|---|---|---|---|
| D1 | `dev_login` | `p_pin` | PIN の検証だけ（状態を持たない）。成功 `{"ok": true}`。失敗 `DEV_PIN_INVALID`（残り回数は返さない）・`DEV_LOCKED`（`retry_after_seconds` 1〜600）・`DEV_PIN_NOT_SET` |
| D2 | `dev_list_teams` | `p_pin` | チームの一覧（ID・表示名・作成日時。ページネーションなし）。モードは含めない |
| D3 | `dev_create_team` | `p_pin`, `p_team_id`, `p_display_name`, `p_new_pin` | `teams`・`app_state`（mode は NULL）・`private.team_pin` を1トランザクションで作る。検査: ID（形式・予約語・重複）、表示名 1〜20、運営PIN 8〜64・制御文字なし。失敗 `VALIDATION`（`field`）・`TEAM_ID_TAKEN`・`TEAM_ID_RESERVED` |
| D4 | `dev_rename_team` | `p_pin`, `p_team_id`, `p_display_name` | 表示名だけ変更し、`app_state.revision` を +1。IDの変更操作は存在しない。不存在 `TEAM_NOT_FOUND` |
| D5 | `dev_reset_operator_pin` | `p_pin`, `p_team_id`, `p_new_pin` | 運営PINを再設定し、失敗回数・ロックをリセットし、**そのチームの全トークンを削除**する |
| D6 | `dev_delete_team` | `p_pin`, `p_team_id`, `p_confirm_team_id` | `p_confirm_team_id` が一致しなければ `CONFIRM_MISMATCH`（何も削除しない）。一致すれば先頭で `events` 行→`app_state` 行の順に明示ロックしてから `teams` を削除（cascade: events→matches・roster_members、app_state、練習の4テーブル、team_pin、admin_token） |
| （非公開） | `private.set_dev_pin_hash(p_hash)` | ハッシュのみ | SQL Editor から実行する初期設定（4章末の手順）。形式 `$2a$`・`$2y$` を検査し、失敗回数・ロックをリセット。**平文を受け取らない**。API には付与しない |

- 開発者RPCの共通: 失敗ロック（5回で10分）は `private.dev_pin` の1行で数える。応答・エラー・サーバーログに入力値を含めない。**匿名による失敗ロックの誘発（DoS）は仕様として受容する**（対策は強い PIN〔12文字以上〕の推奨表示とロックの手動復旧手順〔docs/release-team-cutover.md〕）。存在しないチームへの `team_login` が毎回 bcrypt のダミー計算（約0.1秒）を1回行うことによる DB の CPU 消費も受容する（応答時間を一定にして、チームの存在を時間差で知らせないため）。実運用で高負荷が出たら Supabase のレート制限・ダミー計算の cost 引き下げを検討する。
- RPC の引数名の規則: PIN は `p_pin`、新しい運営PINは `p_new_pin`、トークンは `p_token`。`check:dist` の禁止語（`admin_pin`・`dev_pin`・`team_pin` ほか）を関数名・引数名・応答の項目名に含めない（`dev_reset_team_pin` は `dev_reset_operator_pin`）。

### 4. 公開ページ・運営ページの読み取りの JSON 契約（2.5 の補足）

`get_practice_view(p_team_id)`（成功時 `{"ok": true, "api_version": 1, ...}`）:

```json
{
  "ok": true, "api_version": 1, "today": "2026-12-08",
  "members": [ { "name": "山口", "gender": "M", "participating": true } ],
  "current_round": { "round_no": 3, "rest_names": ["…"],
    "matches": [ { "court": 1, "p1a": "…", "p1b": "…", "p2a": "…", "p2b": "…", "score1": 11, "score2": 9 } ] },
  "today_rounds": [ { "round_no": 1, "rest_names": [], "matches": [ … ] } ],
  "standings": [ { "name": "山口", "wins": 5, "losses": 2, "draws": 1, "points_for": 80, "points_against": 61 } ]
}
```
- `current_round` は今日（JST）の最大の `round_no`。今日に試合が無ければ `null`。`today_rounds` は今日の全ラウンド（名前を選んだ人の試合の抽出はクライアント）。`score1`・`score2` が null は結果なし。人ごとの設定・`member_id`・トークンは含めない。
- `standings` は**サーバー側で全期間を集計**（結果ありの試合だけ。同点〔0対0を含む〕は引き分けで、勝敗に数えず得点・失点には含める。並びは勝数降順→得失点差降順→名前）。1万試合の生データを毎回運ばない。名前の集計は完全一致。
- `practice_get_state(p_token)`: 上記に加え `members` に `id`・`settings`、`matchups`、試合の `id`、`practice_revision`。日付をまたぐ過去のラウンドは返さない（運営の画面の編集対象は今日だけ）。`standings` は同じ形。

### 5. Realtime・ポーリング・保存領域（2.6・2.8 の補足）

- Realtime の購読は `events`・`app_state` をチームでフィルタ（`team_id=eq.<チームID>`）。`app_state` の UPDATE の `old` には主キーしか入らないため、通知を受ける側が直前に見た `revision`・`practice_revision` を保持して比較する。`app_state.mode` が NULL への変更も `ModeChanged` として扱う。`practice_revision` の増加は `PracticeChanged`（初回は基準値を覚えるだけ。「変化なし」と「読み取り不能」は区別し、変化なしでは警告しない）。
- 運営ページは `practice_revision` の通知で `practice_get_state` を再取得する。自端末の保存でも通知が来るため、版数が自端末の最後の保存の戻り値と同じなら再取得を省く。ドラムロールは「操作が止まって 400ms 後に確定した時点」で1回だけ保存する。
- 練習の書き込み（W19〜W29）は、通信失敗・タイムアウト・サービス停止のとき端末の未送信キューが自動で再送する（冪等のため安全。間隔 5→10→20→40→60秒。`online` イベントでも即時再送）。交流戦の運営RPC（`admin_*`）は従来どおり自動リトライしない。
- 端末の保存キー一覧は 2.8。

### 6. 本番切替・開発者PINの投入（2.3 の補足）

1. 切替前: `scripts/snapshot-prod-before.mjs`（旧スキーマの件数・内容の記録）と `scripts/backup-prod-json.mjs`（REST の JSON と DB 接続での全テーブル行の JSON。秘密ファイルとして Temp に保存し、切替確認後に削除）。
2. DB 適用（`20261210100000_team_mode.sql`。1ファイル・1トランザクション。失敗時は何も適用されない）→ 開発者PINの投入 → `main` へマージしてフロント配信 → `scripts/smoke-prod-rpc.mjs`（`team_login` でトークンを取り `p_token` で呼ぶ。環境変数 `ADMIN_PIN_VALUE`・`TEAM_ID`。移行の前後一致を検査）。DB 適用から配信完了まで旧フロントは動かない（停止の見積もりは配信完了＋最大約10分）。変更WF 202612111000 の12本目の適用時は、スモークに「手順11 チーム一覧」（公開キーだけで `list_team_choices` を呼び、`teams` が配列・各要素のキーが `id` と `display_name` の2つだけ・`TEAM_ID` のチームを含む）を追加した。手順書は `docs/release-team-cutover.md`。
3. **開発者PINの投入**（値をどのファイルにも書かない）: 環境変数 `DEV_PIN_VALUE` を設定 → `node scripts/print-set-dev-pin-sql.mjs`（手元で bcrypt `$2a$`・cost 10 のハッシュを作り、`select private.set_dev_pin_hash('<ハッシュ>');` だけを標準出力へ。`--operator <チームID>` で `private.set_team_pin_hash` の SQL も出せる）→ SQL Editor に貼って実行 → 履歴・保存済みクエリから削除。投入前はチームを作れない（`DEV_PIN_NOT_SET`）。既存の運営PINは `kpc-yokohama` へハッシュのまま移送されるため再設定は不要。
4. ロールバック: 適用の途中で失敗したら何も変わらない。適用後の問題は前進の修正マイグレーションで直す（ダウンマイグレーションは作らない）。
5. 試験: DB 試験・統合試験・移行リハーサル（`scripts/rehearse-migration.mjs`。旧10本適用後に本番相当のシードを投入して新マイグレーションを適用し、前後の件数・PIN 照合・RPC を検証）は CI の `db-test` ジョブ（使い捨てのローカル Supabase）で実行し、`deploy` はその成功を待つ。本番の資格情報・開発者PINは CI に渡さない。PENDING-001 はこれで解消する。

### 7. 実装WFで確認した事項・未確認事項

- 確認済み: CI の `db-test` での pgTAP・統合試験・移行リハーサルの実行（`createClient` の URL は https か 127.0.0.1／localhost の http のみ許可）。統合試験は用途別の専用チームを globalSetup が作る。`admin_import_match_table` は `events` を1回だけ UPDATE する（通知が2回出ない）。
- 未確認（実機・本番で確認する）: postgres_changes の `filter` が主キー付け替え後の `app_state` で動くこと、`team_login` の応答時間の一定性、1万試合の `standings` 集計時間、SQL Editor の履歴削除手順。他の `admin_*`（`admin_set_current_round` ほか）は `touch_event` の前後で `events` を2回 UPDATE する箇所が残る（PENDING-042）。
