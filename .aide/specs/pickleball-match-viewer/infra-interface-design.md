# インフラ/インターフェース設計: pickleball-match-viewer

> 本書は設計WFフェーズ9（fs-design-phase9-infra）で、infra-interface-design (aide-powers skill) の create モードと infra-interface-designer-prompt.md（mode: phase9）の手順をオーケストレータが代行して作成した（サブエージェント起動不可の実行環境のため）。ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、判断はAIが安全側（堅実・ルール準拠・YAGNI）で行い、「AI判断」として理由を明記する。
> 前提: DDD採用（layered-architecture.md）。本プロジェクトのオブジェクト設計書は成果物・層ごとに分かれているため、テンプレートが指す `object-design-domain.md`・`object-design-infrastructure.md` は、`object-design-shared-logic-domain.md`・`object-design-shared-logic-infrastructure.md`・`object-design-viewer-page-*.md`・`object-design-admin-page-*.md` と読み替えて整合を取った。
> 用語の補足（運営の権限設計の説明を平易にするため）: **RLS**（Row Level Security）= テーブルの行ごとに「誰が読める・書ける」をDB側で決める仕組み。**RPC** = ブラウザからDBの関数を直接呼ぶ仕組み（本件では書き込みはすべてこの関数経由）。**SECURITY DEFINER** = 関数を「呼んだ人」ではなく「関数を作った人」の権限で実行する指定（RLSを迂回して書き込めるため、関数の中でPINを必ず検証する）。**公開キー（`sb_publishable_...`）** = ブラウザに置くことが前提の接続用キー。誰でも取得できるため、RLSが許す範囲にしか届かない。

## 0. 設計対象の一覧

| # | 種別 | 対象 | 該当 | 設計箇所 |
|---|---|---|---|---|
| 1 | API（RPC） | Supabase の運営用RPC 15種（`admin_*`。変更WF 202612021415 で新規3種、変更WF 202612042124 で新規2種〔`admin_rename_member`・`admin_restore_rename_member`〕を追加。旧3種〔`admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot`〕は旧フロント互換のため残すが新しいフロントは呼ばない）と読み取りRPC `get_snapshot` | 該当 | 1章 |
| 2 | API（テーブル直接読み取り） | `events`・`app_state` のSELECT（一覧用）、公開キーはSELECTのみ | 該当 | 1.1・2.4 |
| 3 | データストア（RDB） | Supabase PostgreSQL（`events`・`roster_members`（列 `absent_from_round` を追加）・`matches`・`app_state`・`private.admin_pin`） | 該当 | 2章 |
| 4 | データストア（ブラウザ） | localStorage（参加者の選択名）、sessionStorage（運営PIN）。サーバーに送らない端末内のみ | 該当（小） | 2.8 |
| 5 | 外部サービス | Supabase（DB・RPC・Realtime）。GitHub Pages・GitHub Actions は配信・ビルドのみでインターフェース設計の対象外（開発計画・system-architecture.md 参照） | 該当 | 3章 |
| 6 | 外部ライブラリ | supabase-js・SheetJS・qrcode（ラッパーIF=ポートは object-design-*-infrastructure.md） | 該当 | 3.2 |
| 7 | GUI（イベントインターフェース） | UIイベントとアプリケーション層の呼び出し対応 | 該当 | 1.1（UIイベント対応表） |
| 8 | CLI | なし | 非該当 | — |
| 9 | 独自REST API | なし（BaaSのため独自サーバーを持たない） | 非該当 | — |
| 10 | リポジトリ具象実装 | `SupabaseEventRepository`・`SupabaseMatchTableRepository`・`SupabaseEventChangeNotifier`・`SupabaseAdminCommandGateway` | 該当 | 4章 |

確認事項（ユーザー合意として扱った判断）: 外部サービス連携は Supabase のみ／データストアはSupabase PostgreSQL＋ブラウザ保存領域／インターフェースはRPC（独自サーバーなし）＋GUI。system-requirements.md で決定済みの範囲から新しいデータストア・外部サービスは追加していない。

## 1. API定義（RPC）

### 1.1 エンドポイント一覧・共通規約・UIイベント対応表

#### エンドポイント一覧
呼び出し形式: `POST {SUPABASE_URL}/rest/v1/rpc/{関数名}`（JSON）を supabase-js の `client.rpc()` 経由で行う。ヘッダー `apikey` に公開キーを付与（supabase-js が付与）。テーブルの読み取りは `GET /rest/v1/{テーブル}`（`client.from().select()`）。

| # | 名称 | 種別 | 認可 | 概要 | 呼び出す側 |
|---|---|---|---|---|---|
| R1 | `get_snapshot(p_event_id uuid default null)` | RPC（読み取り・SECURITY INVOKER） | 公開キー（RLSのSELECT） | イベント・名簿・試合表を同一時点で整合して取得 | `SupabaseEventRepository`・`SupabaseMatchTableRepository` |
| R2 | `events` のSELECT（列限定） | テーブル読み取り | 公開キー（RLSのSELECT） | イベント一覧（A-EVENTS） | `SupabaseEventRepository.listSummaries` |
| R3 | `app_state` のSELECT | テーブル読み取り | 同上 | 現在イベントID | 同上 |
| W1 | `admin_verify_pin(p_pin)` | RPC（SECURITY DEFINER） | PIN | ログイン | `SupabaseAdminCommandGateway.verifyPin` |
| W2 | `admin_create_event(p_pin, p_event_id, p_name)` | 同上 | PIN | イベント作成 | `createEvent` |
| W3 | `admin_set_current_event(p_pin, p_event_id)` | 同上 | PIN | 現在イベント選択 | `setCurrentEvent` |
| W4 | `admin_update_event_settings(p_pin, p_event_id, p_name, p_team1_name, p_team2_name, p_start_time, p_match_minutes, p_court_count)` | 同上 | PIN | 設定保存 | `updateEventSettings` |
| W5 | `admin_replace_roster(p_pin, p_event_id, p_team1, p_team2)` | 同上 | PIN | 名簿置換（**新しいフロントは呼ばない**。旧フロント互換のため残置。保存すると `absent_from_round` は消える〔全削除→再挿入〕。変更WF 202612021415） | （なし） |
| W6 | `admin_set_current_round(p_pin, p_event_id, p_round)` | 同上 | PIN | 現在ラウンド設定 | `setCurrentRound` |
| W7 | `admin_replace_match_table(p_pin, p_event_id, p_matches)` | 同上 | PIN | 試合表置換（**新しいフロントは呼ばない**。旧フロント互換のため残置。名簿に触れない従来の動作。変更WF 202612021415） | （なし） |
| W8 | `admin_rename_slot(p_pin, p_event_id, p_round, p_court, p_position, p_name)` | 同上 | PIN | 枠の名前変更（**新しいフロントの通常の名前変更は W14 を呼ぶ**。旧フロント互換のため残置。ゲートウェイの `renameSlot` は残る。変更WF 202612042124） | `renameSlot` |
| W9 | `admin_open_slot(p_pin, p_event_id, p_round, p_court, p_position)` | 同上 | PIN | 枠をOPENに（**新しいフロントは呼ばない**。1枠だけを OPEN にする従来の動作を残置。変更WF 202612021415） | （なし） |
| W10 | `admin_assign_rest_player(p_pin, p_event_id, p_round, p_court, p_position, p_name)` | 同上 | PIN | OPEN枠へ休憩者割当（欠席者〔`absent_from_round` が割当ラウンド以下〕も `NOT_REST_PLAYER`。変更WF 202612021415 で再定義。引数・戻りは同じ） | `assignRestPlayer` |
| W11 | `admin_import_match_table(p_pin, p_event_id, p_matches, p_roster default null)` | 同上 | PIN | 試合表の検証・置換と、名簿の再作成を同一トランザクションで行う（変更WF 202612021415 で新規） | `importMatchTable` |
| W12 | `admin_open_slot_from_round(p_pin, p_event_id, p_round, p_court, p_position)` | 同上 | PIN | 起点の枠の名前を、そのラウンド以降の同名の枠すべてで OPEN にし、欠席者を記録する（新規） | `openSlotFromRound` |
| W13 | `admin_restore_open_slots(p_pin, p_event_id, p_name, p_slots, p_previous_absent_from_round)` | 同上 | PIN | OPEN 伝播の取り消し（枠の名前と欠席者の記録を戻す。新規） | `restoreOpenSlots` |
| W14 | `admin_rename_member(p_pin, p_event_id, p_round, p_court, p_position, p_name, p_scope)` | 同上 | PIN | 範囲を指定した名前の変更（枠・名簿・欠席の記録を1トランザクションで。変更WF 202612042124 で新規） | `renameMember` |
| W15 | `admin_restore_rename_member(p_pin, p_event_id, p_old_name, p_new_name, p_slots, p_scope, p_previous_absent_from_round, p_roster_added, p_roster_removed_index)` | 同上 | PIN | 名前変更の取り消し（枠・名簿・欠席の記録を戻す。新規） | `restoreRenameMember` |

- 書き込みは W1〜W15 のみ（変更WF 202612021415 で W11〜W13、変更WF 202612042124 で W14・W15 を追加）。公開キーでのテーブルへの INSERT/UPDATE/DELETE は拒否される（2.4）。仕様の詳細（検証・戻り）は function-spec-supabase-schema-and-rpc.md と本章1.2で同一に定義している。
- バージョニング方針（AI判断）: URLにバージョンを持たない（独自APIではなくRPC関数名）。互換は 2.3 の方針（追加は互換、破壊的変更は新名のRPCを並置）で保つ。`get_snapshot` の戻りには `api_version`（整数、現在1）を含める。

#### 共通規約（全W系RPC）
| 規約 | 内容 |
|---|---|
| エンベロープ | 戻りは常に `jsonb`。成功 `{"ok": true, ...}`、期待される失敗 `{"ok": false, "code": "...", ...}`。期待される失敗に例外を使わない（失敗回数のロールバック防止。function-spec 共通規約） |
| 先頭手順 | 第1引数 `p_pin` を最初に検証。失敗なら以降を実行しない |
| 原子性 | 1RPC=1トランザクション。失敗時は何も書き込まない（PIN失敗の記録を除く） |
| 冪等性（通信断後の再送に備える。UC-032） | W2: 同じ `p_event_id` は作成済みとして成功。W3・W6: 設定値の指定（同じ値の再送は同じ結果）。W4・W5・W7・W11: 置換（同じ内容の再送は同じ結果）。W8・W9: 状態の指定。W10: 枠が既に同じ名前なら成功。W12: 起点が既に OPEN なら変更なしで成功（再送後の**状態**は冪等〔欠席者の開始ラウンドは `least` で小さい方を保つ〕だが**戻り値**は初回と同じにならない〔`name: null` 等〕。結果不明のときは再送せず再読み込みで確認する）。W13: 枠が既に元の名前なら復元済みとして成功。W14: 起点がすでに新しい名前（または旧名＝新しい名前）なら変更なしで成功（再送後の**状態**は冪等だが**戻り値**は初回と同じにならない〔`name: null`・`slots: []`〕。結果不明のときは再送せず再読み込みで確認する）。W15: 枠がすでに旧名なら復元済みとして成功し、名簿の戻しも再送で変わらない。いずれも再送で二重の効果を生まない |
| 直列化（排他制御） | W2を除くW系RPC（W11〜W15を含む）は、対象イベントの `events` 行を `FOR UPDATE` で取得して同一イベントへの書き込みを直列化する（コート数検証と試合表置換の競合などを防ぐ。revisionが単調増加になる）。W1はPIN行のロックのみ（常に「PIN行→イベント行」の順） |
| revision | 成功したW2（作成直後は初期値1）・W4〜W13 で `events.revision` を+1し `updated_at` を更新（Realtimeの通知源）。W3 は `app_state.revision` を+1。試合表を変えるW7〜W15 は `matches_updated_at` も更新（W11〜W15 は `touch_event(p_event_id, true)`）。変更なしで成功する W12（起点が OPEN）・W14（新しい名前が旧名と同じ）は revision を進めない |
| 同時編集 | 後勝ち（確定事項）。W10 だけは先に埋められた枠への割当を `SLOT_NOT_OPEN` で拒否する（二重割当の防止）。W13 は「まだ OPEN の枠だけ戻す」（他の操作で埋まった枠は上書きしない） |
| PINの扱い | `p_pin` は通信上は平文（HTTPS）。サーバーはログ・戻り値・エラーメッセージに含めない。ブラウザ側も `redactSecrets` を通す |

#### UIイベント対応表（GUI。gui-design.md 3.3 イベント制御表との対応）
| 画面・UIイベント | アプリケーション層の呼び出し | RPC/読み取り |
|---|---|---|
| V-HOME/V-ROUND（旧 V-ALL。変更WF 202612041255）表示・Realtime通知・30秒・画面復帰 | `ViewerSyncService`（`refresh`/`retry`）→ `EventRepository.loadCurrent` | R1（`p_event_id=null`） |
| V-PICK 名前タップ | `ParticipantSelection.select` | なし（localStorageのみ） |
| A-LOGIN ログイン | `AdminSession.login` | W1 |
| A-PROGRESS 次へ/前へ/ラウンドチップ/元に戻す | `RoundSwitchService.next/previous/jumpTo`、`UndoRegistry.undoLast` | W6 |
| A-EDIT 名前変更/OPEN化/休憩者割当/Undo | `MatchTableEditService.renameSlot/planRename/openSlot/assignRestPlayer` | **W14**（名前変更。W8 は呼ばない）/**W12**/W10。OPEN 化の Undo → W13。名前変更の Undo（`RestoreRenameOperation`）→ **W15** |
| A-IMPORT ファイル選択 | `MatchTableImportService.analyze` | なし（ブラウザ内解析）。上書き判定用に既存を R1 で取得済み |
| A-IMPORT 取込確定/取込Undo | `MatchTableImportService.commit`、`RestoreMatchTableOperation` | R1（commit 直前に上書き前の試合表と名簿・欠席者を取得）→ **W11**（Undo は `p_roster` を指定） |
| A-SETTINGS 保存（設定） | `EventAdminService.saveSettings` | W4（名簿の保存は廃止。`saveRoster` の W5 呼び出しは削除） |
| A-EVENTS 一覧/新規作成/現在イベント/閲覧 | `listEvents`/`createEvent`/`setCurrentEvent`/`loadForReview` | R2＋R3 / W2 / W3 / R1（`p_event_id`指定） |
| A-SHARE QR | `renderQrCode`（ブラウザ内） | なし |
| 運営の他端末変更の反映 | `AdminWorkspace`（`EventChangeNotifier`＋再取得） | Realtime＋R1 |

### 1.2 リクエスト/レスポンス定義

JSON Schema形式（要点）。`uuid` は小文字ハイフン付き36文字。`name` 系は正規化済み（NFKC・空白畳み込み。クライアント責務）の文字列で、制約は object-design-shared-logic-domain.md「共通の制約値」と同一。

#### R1 `get_snapshot`
- リクエスト: `{ "p_event_id": uuid | null }`（nullは現在イベント）
- レスポンス: 2.5 の「get_snapshot JSON契約」参照。

#### W1 `admin_verify_pin`
- リクエスト: `{ "p_pin": string }`（8〜64文字）
- レスポンス: 成功 `{"ok": true}`。失敗 `{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 0〜4}` / `{"ok": false, "code": "LOCKED", "retry_after_seconds": 1〜60}` / `{"ok": false, "code": "PIN_NOT_SET"}`

#### W2 `admin_create_event`
- リクエスト: `{ "p_pin", "p_event_id": uuid, "p_name": string(1〜40) }`
- レスポンス: `{"ok": true, "event_id": uuid}`。失敗: `VALIDATION`（`issues: [{field: "eventName", code: ...}]`）
- 作成されるイベントの初期値: チーム名「チームA」「チームB」、開始時刻19:25、1試合8分、コート数6、現在ラウンド0（未開始）、`round_count`=0、`revision`=1。現在イベントは変更しない（UC-025）。

#### W3 `admin_set_current_event`
- リクエスト: `{ "p_pin", "p_event_id": uuid }`／レスポンス: `{"ok": true}`。失敗: `NOT_FOUND`

#### W4 `admin_update_event_settings`
- リクエスト: `{ "p_pin", "p_event_id", "p_name": string(1〜40), "p_team1_name": string(1〜20), "p_team2_name": string(1〜20), "p_start_time": "HH:MM", "p_match_minutes": int(1〜60), "p_court_count": int(1〜6) }`
- レスポンス: `{"ok": true}`。失敗: `VALIDATION`（全欄の問題を `issues` に列挙。`field` は `eventName`/`team1Name`/`team2Name`/`startTime`/`matchMinutes`/`courtCount`）、`COURT_IN_USE`（`highest_used_court: "A"〜"F"`）、`NOT_FOUND`

#### W5 `admin_replace_roster`
- リクエスト: `{ "p_pin", "p_event_id", "p_team1": string[](0〜50), "p_team2": string[](0〜50) }`
- レスポンス: `{"ok": true}`。失敗: `VALIDATION`（`field: "roster"`、`DUPLICATE`・`TOO_LONG` 等）、`NOT_FOUND`

#### W6 `admin_set_current_round`
- リクエスト: `{ "p_pin", "p_event_id", "p_round": int(0〜round_count。0=未開始) }`／レスポンス: `{"ok": true}`。失敗: `ROUND_OUT_OF_RANGE`（`round_count`）、`NOT_FOUND`

#### W7 `admin_replace_match_table`
- リクエスト: `{ "p_pin", "p_event_id", "p_matches": [ { "round": int(1〜30), "court": "A"〜"F", "slots": [string|null, string|null, string|null, string|null] } ] }`（`slots` は [ペア1の1人目, ペア1の2人目, ペア2の1人目, ペア2の2人目]。`null`=OPEN。1〜180件）
- レスポンス: `{"ok": true, "round_count": int, "current_round_reset": boolean}`。失敗: `VALIDATION`（`field: "matches"`。コート数超過・ラウンド欠番・同一ラウンドのコート重複・名前不正・0件）、`NOT_FOUND`
- 補足: 置換は旧データの削除と新データの挿入を1トランザクションで行う（取込確定の途中で切断されても「完了」か「未実行」のどちらか。UC-035）。`current_round` が新しい `round_count` を超える場合は0（未開始）に戻し `current_round_reset=true`。検証失敗の `issues` は最大50件で打ち切り、各要素に `params`（`index`・`column`・`position`・`missingRound`・`courtCount` 等）を付ける。位置（`p_position`）が0〜3の範囲外のときは W8〜W10 とも `VALIDATION`（`field: "position"`、`code: OUT_OF_RANGE`）を返す（実装WFで確定）。

#### W8 / W9 / W10（枠の操作）
- リクエスト共通: `{ "p_pin", "p_event_id", "p_round": int, "p_court": "A"〜"F", "p_position": 0〜3 }`。W8・W10 は加えて `"p_name": string`。
- レスポンス: `{"ok": true}`。失敗: `NOT_FOUND`（枠なし）、`VALIDATION`（名前不正。`field: "name"`）。W10 のみ `SLOT_NOT_OPEN`（枠がOPENでない）、`NOT_REST_PLAYER`（名簿に無い、または同ラウンドの別の枠に既に居る）。
- 位置 `p_position`: 0=ペア1の1人目、1=ペア1の2人目、2=ペア2の1人目、3=ペア2の2人目（ドメインの `SlotPosition`）。
#### W11 `admin_import_match_table`（変更WF 202612021415 で新規）
- リクエスト: `{ "p_pin", "p_event_id": uuid, "p_matches": [ { "round", "court", "slots": [string|null ×4] } ]（W7 と同じ。1〜180件）, "p_roster": null | { "members": string[](0〜100), "absent": [ { "name": string, "from_round": int(1〜30) } ] } }`
  - `p_roster` が指定なし（省略・SQL の NULL・JSON の null のいずれも同じ扱い。新しいフロントのゲートウェイは省略する）: 名簿は、`p_matches` の全枠から、ラウンド・コート・位置の順に、OPEN を除いて重複なしで抽出して作る。
  - `p_roster` を指定（取込の Undo 用）: その `members` と `absent` をそのまま名簿にする。`members` が空配列でも指定扱い（空の名簿を復元する）。
- レスポンス: 成功 `{"ok": true, "round_count": int, "current_round_reset": boolean, "roster_count": int}`。失敗: W7 と同じ検証の失敗（`VALIDATION`、`field: "matches"`）、名簿の失敗 `VALIDATION`（`field: "roster"`。`TOO_LONG`〔`params: {max: 100, count}`〕・`DUPLICATE`・名前の不正・`INVALID_FORMAT`〔欠席者が members に無い・開始ラウンドが範囲外・形式不正〕）、`NOT_FOUND`。**失敗時は試合表も名簿も変更しない**。
- 名簿の保存規則: `members` の i 番目（0始まり）を、i < 50 なら `team=1`・`position=i`、それ以上なら `team=2`・`position=i-50` に保存する（既存の CHECK・主キー・一意制約を変えない）。`absent` の各名前の行に `absent_from_round` を設定する。

#### W12 `admin_open_slot_from_round`（新規）
- リクエスト: `{ "p_pin", "p_event_id", "p_round": int, "p_court": "A"〜"F", "p_position": 0〜3 }`（W9 と同じ形）
- レスポンス: 成功 `{"ok": true, "name": string|null, "slots": [ { "round": int, "court": string, "position": int } ], "previous_absent_from_round": int|null}`。起点がすでに OPEN のときは `name: null`・`slots: []`・`previous_absent_from_round: null`（変更なし。revision も進めない）。失敗: `NOT_FOUND`（起点の枠なし）、`VALIDATION`（`field: "position"`、W9 と同じ）。
- 起点のラウンド以降で、起点と同じ名前が入っている枠をすべて NULL（OPEN）にする。別の名前に置き換え済みの枠・すでに OPEN の枠・起点より前のラウンドは変えない。欠席者として `roster_members.absent_from_round = least(coalesce(previous, p_round), p_round)` を記録する。`slots` は変更した枠（起点を含む）をラウンド・コート・位置の昇順で返し、`previous_absent_from_round` は更新前の記録（無ければ null）。

#### W13 `admin_restore_open_slots`（新規）
- リクエスト: `{ "p_pin", "p_event_id", "p_name": string(player 規則), "p_slots": [ { "round", "court", "position" } ]（0〜720件）, "p_previous_absent_from_round": int(1〜30)|null }`
- レスポンス: 成功 `{"ok": true, "restored_count": int, "skipped_count": int}`。枠が OPEN → `p_name` に戻す（restored）。すでに `p_name` → 復元済みとして restored に数える（冪等）。別の名前が入っている・枠が無い → 変更せず skipped に数える。名簿の `absent_from_round` を `p_previous_absent_from_round` に戻す（null なら記録を消す。名簿に名前が無ければ何もしない）。失敗: `NOT_FOUND`・`VALIDATION`（`field: "name"`・`"slots"`・`"previousAbsentFromRound"`）。

#### W14 `admin_rename_member`（変更WF 202612042124 で新規）
- リクエスト: `{ "p_pin", "p_event_id": uuid, "p_round": int, "p_court": "A"〜"F", "p_position": 0〜3, "p_name": string(player 規則), "p_scope": "SLOT" | "FROM_ROUND" | "ALL" }`（起点の枠と新しい名前と範囲。`SLOT`＝この枠だけ／`FROM_ROUND`＝起点のラウンド以降の旧名の枠／`ALL`＝すべてのラウンドの旧名の枠）
- 判定順: PIN → イベント不存在 `NOT_FOUND` → 範囲が3値以外 `VALIDATION`（`field: "scope"`）→ 位置が範囲外 `VALIDATION`（`field: "position"`）→ 名前 `VALIDATION`（`field: "name"`）→ 試合なし `NOT_FOUND` → 変更なし → 衝突判定（`FROM_ROUND`・`ALL` のみ）→ 名簿の上限 → 書き込み。**書き込みの前にすべての失敗判定を終える**（失敗は何も書かない）。
- 旧名: 起点の枠の現在の名前（DB の現在値が正）。起点が OPEN（他端末が先に OPEN にした競合）なら範囲に関わらず `SLOT` として扱う。
- レスポンス: 成功 `{"ok": true, "name": string|null（旧名。変更なしは null）, "new_name": string, "scope": 有効な範囲, "slots": [ { "round", "court", "position" } ]（変更した枠。起点を含む。昇順。変更なしは空）, "previous_absent_from_round": int|null（旧名の更新前の欠席の開始ラウンド）, "roster_added": boolean, "roster_removed_index": int|null（旧名を名簿から外したときの除外前の通し番号）, "absent_recorded": boolean}`。失敗: `NOT_FOUND`・`VALIDATION`・`NAME_ALREADY_IN_ROUND`（`name`・`rounds`〔昇順〕。新しい名前が対象のラウンドの変更する枠以外にいる）・`NAME_ABSENT_IN_ROUND`（`name`・`rounds`。新しい名前が対象のラウンドで欠席）・`ROSTER_FULL`（`max: 100`。除外後の人数＋追加が100を超える。`SLOT` でも判定）。**失敗時は試合表も名簿も変更しない。**
- 名簿の扱い: 新しい名前が名簿に無ければ末尾に追加（名簿が空のときは追加しない。D-C02）。`FROM_ROUND` は旧名の `absent_from_round = least(coalesce(更新前, p_round), p_round)`。`ALL` は旧名を名簿から外す（欠席の記録も消える。残りは詰めて `team = 1 + i/50`・`position = i%50` で再配置）。`SLOT` は旧名に触れない。
- 補助: `private.rewrite_roster(p_event_id, p_members jsonb)`（API非公開）が名簿を全削除→並びどおりに再挿入する。

#### W15 `admin_restore_rename_member`（変更WF 202612042124 で新規）
- リクエスト: `{ "p_pin", "p_event_id", "p_old_name": string, "p_new_name": string, "p_slots": [ { "round", "court", "position" } ]（0〜720件）, "p_scope": "SLOT"|"FROM_ROUND"|"ALL", "p_previous_absent_from_round": int(1〜30)|null, "p_roster_added": boolean, "p_roster_removed_index": int(0〜99)|null }`（W14 の戻り値をそのまま渡す）
- レスポンス: 成功 `{"ok": true, "restored_count": int, "skipped_count": int, "roster_restored": boolean}`。枠が新しい名前 → 旧名へ戻す（restored）、すでに旧名 → restored（冪等）、それ以外（別の名前・OPEN・試合なし）は変更せず skipped。名簿: 追加した新しい名前を（全試合のどの枠にも残っていなければ）外す／除外した旧名を `min(p_roster_removed_index, 現在の人数)` の位置へ戻す（欠席の記録は `p_previous_absent_from_round`。人数が100のときは戻さず `roster_restored = false`）／`FROM_ROUND` の欠席の記録を戻す。失敗: `NOT_FOUND`・`VALIDATION`（`field`: `oldName`・`newName`・`slots`・`scope`・`previousAbsentFromRound`・`rosterAdded`・`rosterRemovedIndex`）。

#### W10 `admin_assign_rest_player`（再定義）
- リクエスト・戻りは変更なし。失敗コード `NOT_REST_PLAYER` の条件に「`roster_members.absent_from_round` が `p_round` 以下」を追加（欠席者は休憩者でない）。

### 1.3 エラーハンドリング

#### RPCの失敗コードとクライアントの扱い
| サーバーの `code` | クライアントの `GatewayErrorCode` → `AdminOperationError.kind` | 画面での扱い（function-spec-admin-page.md `messageOfOperationError`） |
|---|---|---|
| `PIN_INVALID` | `PIN_INVALID` → `PinRejected` | 保持PINを破棄しA-LOGINへ（ログイン時は残り回数を表示） |
| `LOCKED` | `LOCKED` → `Locked` | 「PINの入力に複数回失敗したため、N秒後に再試行してください」。A-LOGINのカウントダウン |
| `PIN_NOT_SET` | `PIN_NOT_SET` → `ServiceUnavailable` | 「運営PINが設定されていません」（開発者の初期設定漏れ） |
| `VALIDATION` | `VALIDATION` → `Validation` | `issues` を欄の直下へ表示（クライアント検証をすり抜けた場合の二重防御） |
| `NOT_FOUND` | `NOT_FOUND` → `Conflict` | 「最新の内容を表示しています」（他端末の変更・イベント切替の可能性） |
| `SLOT_NOT_OPEN`・`NOT_REST_PLAYER` | 同名 → `Conflict` | 「他の運営者の変更により操作できませんでした。最新の内容を表示しています」。ダイアログを閉じて再取得 |
| `COURT_IN_USE` | `COURT_IN_USE` → `Conflict` → 設定画面の `courtCount` 欄のエラーへ変換 | 「試合表で使用中のコートがあるため、N面未満にはできません」 |
| `ROUND_OUT_OF_RANGE` | 同名 → `Conflict` | 最新を表示（他端末が試合表を差し替えた可能性） |
| `NAME_ALREADY_IN_ROUND`（`name`・`rounds`） | 同名 → `Conflict`（`conflict` を付ける） | 「R{n} にはすでに{名前}さんがいます（ほかNラウンド）」。何も保存されない（変更WF 202612042124） |
| `NAME_ABSENT_IN_ROUND`（`name`・`rounds`） | 同名 → `Conflict`（同上） | 「{名前}さんはR{n}で欠席として記録されています（ほかNラウンド）」 |
| `ROSTER_FULL`（`max`） | 同名 → `Conflict` | 「名簿がいっぱい（100名）のため、新しい名前に変更できません。試合表・名簿は変わっていません」 |

#### HTTP・通信レベルの失敗（`SupabaseErrorTranslator`・ゲートウェイが分類）
| 事象 | `GatewayErrorCode` | 備考 |
|---|---|---|
| ネットワーク失敗（`Failed to fetch`・ステータス0）、プロジェクト停止中の接続失敗 | `COMMUNICATION` | 結果不明。再取得してから再操作させる |
| タイムアウト（読み取り10秒・書き込み15秒） | `TIMEOUT` | 同上。書き込みが実行済みの可能性があるため冪等な再送が前提 |
| HTTP 502・503・504、スキーマキャッシュ未準備 | `SERVICE_UNAVAILABLE` | 連続すると「サービスが一時停止している可能性」を併記（3回以上） |
| HTTP 400（型変換エラー等）、404の `PGRST202`（関数が見つからない＝DB側のマイグレーション未適用の疑い）、401/403（キー不正） | `UNEXPECTED` | ERRORログ（コードのみ）。`PGRST202` はログに「RPC未適用の可能性」と記録 |
- 内部コード・スタックトレース・SQLエラー文はユーザーに見せない（system-requirements.md 6.4）。サーバーも失敗エンベロープにSQLエラー文を含めない。

### 1.4 認証・認可

| 項目 | 内容 |
|---|---|
| 参加者 | 認証なし。公開キー（`anon` ロール）でSELECTのみ（確定事項。UR-004） |
| 運営 | PIN（合言葉）をRPCの第1引数で検証する（Supabase Authは採用しない。system-requirements.md 4.1） |
| PINの形式 | 8〜64文字（制御文字なし）。推奨は英数字8文字以上（system-requirements.md 4.1）。設定は開発者がSQL Editorで `private.set_admin_pin('…')` を実行（PIN自体・実行SQLをリポジトリに入れない） |
| ハッシュ | pgcryptoのbcrypt（`crypt(pin, gen_salt('bf', 10))`）。`private.admin_pin` にのみ保存し、APIに公開しない |
| 失敗ロック | 連続5回失敗で60秒ロック（全体共通。匿名のため個人を識別できない）。ロック中は正しいPINでも拒否。成功で失敗回数をリセット。ロック解除は時間経過のみ。攻撃者による運営のロックアウト（最大60秒の待ち）は許容する（tech-investigation/admin-pin-protection.md の採用判断を踏襲） |
| 並列総当たり対策 | PIN行を `FOR UPDATE` で直列化して失敗回数を正しく数える。1回の検証にbcrypt（約0.1秒）がかかるため、1秒あたりの試行数も制限される |
| 通信路 | HTTPS（Supabaseは常にHTTPS）。PINは通信上は平文のためHTTPS前提 |
| PINの変更・失効 | 開発者が `private.set_admin_pin` を再実行（失敗回数・ロックもリセット）。変更後の旧PINは次のRPCで `PIN_INVALID`→各運営端末がA-LOGINへ（UC-031） |
| 運営の複数人共有 | 1つのPINを運営者全員で共有する（確定事項）。個人の識別・操作ログは持たない（UR-032） |

## 2. データストアスキーマ定義

### 2.1 テーブル定義（Supabase PostgreSQL）

スキーマ `public`（API公開）と `private`（API非公開）。全テーブルでRLSを有効化する（2.4）。

#### `public.events`（イベント）
| カラム | 型 | NULL | 既定値 | 制約・備考 |
|---|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` | 主キー。W2ではクライアント採番値を使う |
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
- テーブルCHECK: `current_round <= round_count`。インデックス: 主キーのみ（イベントは年に数件のため追加しない。YAGNI）。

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

#### `public.app_state`（アプリ全体の状態。1行のみ）
| カラム | 型 | NULL | 既定値 | 制約・備考 |
|---|---|---|---|---|
| `id` | boolean | NOT NULL | `true` | 主キー。CHECK: `id`（常にtrue＝1行しか持てない） |
| `current_event_id` | uuid | NULL | NULL | 参加者に表示する現在イベント。外部キー `events(id)` ON DELETE SET NULL |
| `revision` | bigint | NOT NULL | `1` | 現在イベント変更の通知源 |
| `updated_at` | timestamptz | NOT NULL | `now()` | |
- マイグレーションで1行を挿入する（`insert ... values (true)`）。

#### `private.admin_pin`（運営PIN。API非公開）
| カラム | 型 | NULL | 既定値 | 制約・備考 |
|---|---|---|---|---|
| `id` | boolean | NOT NULL | `true` | 主キー。CHECK: `id`（1行のみ） |
| `pin_hash` | text | NOT NULL | — | bcryptハッシュ |
| `failed_count` | smallint | NOT NULL | `0` | 連続失敗回数（ロック時・成功時に0へ） |
| `locked_until` | timestamptz | NULL | NULL | ロック解除時刻 |
| `updated_at` | timestamptz | NOT NULL | `now()` | |
- 行は `private.set_admin_pin` が作成する（マイグレーションでは作らない＝PINハッシュをリポジトリに含めない）。

### 2.2 ER図

```mermaid
erDiagram
    events ||--o{ roster_members : "名簿 (CASCADE)"
    events ||--o{ matches : "試合 (CASCADE)"
    events ||--o| app_state : "現在イベント (SET NULL)"
    events {
        uuid id PK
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
        boolean id PK
        uuid current_event_id FK
        bigint revision
    }
```
`private.admin_pin`（単独1行）は他のテーブルと関連しないため図から省く。

### 2.3 マイグレーション方針・排他制御

#### SQLの構成（Supabase CLI。配置の確定はphase10）
`supabase/migrations/` に、タイムスタンプ付きのファイルを次の順で作成する。1ファイル=1つの目的。既存ファイルは編集せず、変更は新しいファイルの追加で行う。

| 順 | ファイル（名前部分） | 内容 |
|---|---|---|
| 1 | `create_tables` | `pgcrypto` 拡張、`private` スキーマ、テーブル（2.1。`private.admin_pin` を含む5つ。RLS・権限剥奪（マイグレーション2）の検証対象にするため、ここで作る）、制約、`app_state` の初期1行 |
| 2 | `rls_and_grants` | RLS有効化、SELECTポリシー、権限の付与・剥奪（2.4） |
| 3 | `private_pin_functions` | `private.check_pin`・`set_admin_pin`・`touch_event`・`name_issue`（`private.admin_pin` はマイグレーション1）（function-spec-supabase-schema-and-rpc.md 1〜4） |
| 4 | `rpc_read` | `get_snapshot`（同 5）と実行権限 |
| 5 | `rpc_admin` | `admin_*` の10関数（同 6〜15）と実行権限 |
| 6 | `realtime_publication` | `supabase_realtime` へ `events`・`app_state` を追加（2.6） |
| 7 | `roster_absent_column` | `roster_members.absent_from_round` の追加と、`get_snapshot` の再定義（`roster.members`・`roster.absent` の追加）。ファイル名 `20261202100000_roster_absent_column.sql`（変更WF 202612021415） |
| 8 | `rpc_import_and_open_propagation` | 新RPC3本（W11〜W13）と補助関数（`private.match_table_issues`・`private.roster_names_of_matches`）、`admin_assign_rest_player` の再定義、実行権限（revoke → anon・authenticated に grant）。ファイル名 `20261202100100_rpc_import_and_open_propagation.sql` |
| 9 | `rpc_rename_member` | 補助関数 `private.rewrite_roster`（名簿の全削除→並びどおりの再挿入。`team = 1 + i/50`・`position = i%50`）と新RPC2本（W14 `admin_rename_member`・W15 `admin_restore_rename_member`）、実行権限（revoke all → RPC2本のみ anon・authenticated に grant。`rewrite_roster` には付けない）。ファイル名 `20261204220000_rpc_rename_member.sql`（変更WF 202612042124。テーブル・列・制約・RLS・Realtime の変更なし。既存8本・既存RPC・`get_snapshot` は編集しない）。**適用順序は DB を先、フロントを後**（既存方針のとおり。旧フロントは旧RPC `admin_rename_slot` で動き続ける）。本番への適用はリリース作業（オーケストレータ）で、ローカル Supabase での pgTAP は PENDING-001 で保留 |
- 変更WF 202612021415 のマイグレーション7・8は、既存6本を編集せず追加した（追加のみ互換: 新列は NULL 可、新RPC は新名で並置、`get_snapshot` はフィールド追加のみで `api_version` は 1 のまま）。**適用順序は DB（7→8）を先に適用し、フロントを後から配信する**。旧フロントのタブが残っても、`get_snapshot` の `team1`・`team2` と旧RPC が残るため動き続ける。**例外（ユーザー判断）**: 今回に限り、ローカル Supabase での `npm run test:db`・`npm run test:integration` を実行せずに本番へ適用した（本節の既存方針〔試験環境→本番〕からの逸脱。代替の安全策として本番データの dump・試験用イベントでの動作確認 `scripts/smoke-prod-rpc.mjs`・旧フロントへ戻す手順を用い、後日の実行を PENDING-001 に記録した）。

- テスト: `supabase/tests/` にpgTAPのテストを置く（実行はローカル Supabase（`supabase start`）に対して、`supabase test db` または、1ファイルずつ `begin … rollback` で実行する `npm run test:db`（`scripts/run-db-tests.mjs`）。pgTAP 拡張はローカルDBにだけ有効化する（本番には入れない。マイグレーションに含めない）。dev-environment.md 10章）。許可と拒否の両方を検証する（RLS・RPC・PINロック・原子性・冪等性。function-spec-supabase-schema-and-rpc.md の各テスト観点）。テストデータはテスト内のトランザクションで作成し終了時にロールバックする。**`seed.sql` は作らない**（PIN・実データをリポジトリに含めないため。UC-039）。
- 試験環境: 本番とは別のSupabaseプロジェクト（無料枠のもう1つ）またはSupabase CLIのローカル環境に同じマイグレーションを適用して試験する（layered-architecture.md 試験方針）。

#### 適用手順と、フロントエンド・DBマイグレーションの適用順序（phase7申し送り・UC-037の決定。AI判断）
| 項目 | 方針 |
|---|---|
| 適用の実行者 | 開発者が手動で `supabase db push` を実行する。CI（GitHub Actions）には本番DBの資格情報を渡さない（秘密情報をリポジトリ・Actionsに置かない方針。UR-022） |
| 適用順序（追加のみの変更） | **DB（試験環境→本番）を先に適用し、その後にフロントエンドを `main` へマージして配信する**。新しいフロントが呼ぶ新RPC・新列が先に存在する状態にするため |
| 互換のルール | 変更は原則「追加のみ」: 新しい列はNULL可または既定値付き、新しい引数は既定値付き、新しい戻りフィールドの追加。旧フロントは追加を無視して動き続ける。`get_snapshot` の戻りフィールドの追加は `api_version` を上げない |
| 破壊的変更（引数の変更・削除・意味の変更・列削除） | 2段階で行う。(1)新名のRPC（例: `admin_set_current_round_v2`）または新列を追加し、旧のものを残す→DB適用→新フロントを配信。(2)次のリリースで旧RPC・旧列を削除。1段階の「同時に破壊」は行わない。`get_snapshot` の構造変更が必要なときは `api_version` を上げ、新旧を並置する |
| 旧フロントの残存 | 参加者のタブは開いたままの場合がある。再読込まで旧版が動くため、追加のみの互換が前提。クライアントは `api_version` が自分の想定と異なるとき（未知のメジャー版）は「ページを再読み込みしてください」を表示し、取得失敗として扱う（`SnapshotMapper`） |
| 開催直前の凍結 | 交流戦の前日（前日確認 UC-029 の実施後）から当日終了まで、本番DB・フロントの変更を行わない（運用ルール。運用手順書は実装WFで作成） |
| ロールバック | ダウンマイグレーションは作らない。問題があれば前進する修正マイグレーションを追加する。Supabase Free は自動バックアップが無い（tech-investigation/supabase-free-tier-and-realtime.md）ため、破壊的変更の前に開発者が `supabase db dump --data-only` でデータをローカルに保存する（保存先は非公開の場所。リポジトリに入れない） |
| PINの初期設定・変更 | マイグレーションに含めない。開発者がSQL Editorで `select private.set_admin_pin('…');` を実行する。PINを含むSQLは保存・共有せず、実行後にエディタの履歴から削除する（履歴の保存仕様はこの環境で未確認。実装WFで確認） |

#### 排他制御
- PIN検証: PIN行の `FOR UPDATE`（並列総当たり対策）。
- イベント書き込み: 1.1の「直列化」（`events` 行の `FOR UPDATE`）。ロックは各RPC内の短い間のみ保持し、デッドロックを避けるため常に「PIN行→イベント行」の順で取得する。
- 試合表置換: 削除と挿入を同一トランザクションで行い、途中の状態を他のトランザクションに見せない。読み取り（`get_snapshot`）は単一文でスナップショット整合。

### 2.4 RLS・権限定義（R1対策。最重要）

| 対象 | 設定 |
|---|---|
| RLS有効化 | `events`・`roster_members`・`matches`・`app_state` の全テーブルで有効（ポリシーのないテーブルは全拒否） |
| SELECTポリシー | 4テーブルとも `for select to anon, authenticated using (true)`（閲覧は認証で絞らない確定事項） |
| INSERT/UPDATE/DELETEポリシー | **作らない**（公開キーからの書き込みは全て拒否） |
| テーブルの権限（GRANT） | `anon`・`authenticated` から全権限を剥奪（`revoke all`）したうえで、4テーブルに `grant select` のみ付与。RLSに加えて権限の面でも書き込みを塞ぐ（二重防御。「ポリシーを足しても権限は消えない」というSupabase公式の注意に従う） |
| 既定権限 | `public` スキーマの今後作られるテーブルが自動で公開されないよう、`alter default privileges in schema public revoke all on tables from anon, authenticated` を設定（新規テーブルの権限付与忘れによる公開を防ぐ）。シーケンス・関数にも同じ設定を行い、`private` スキーマにも適用する（実装WFで確定。pgTAP が新規オブジェクトで実証） |
| 関数の実行権限 | 全関数で `revoke execute from public` のうえ、`get_snapshot` と `admin_*` の16関数（既存11＋新3〔変更WF 202612021415〕＋新2〔変更WF 202612042124。W14・W15〕）のみ `anon`・`authenticated` に `grant execute`。`private` の関数（補助関数 `match_table_issues`・`roster_names_of_matches`・`rewrite_roster` を含む）は付与しない |
| `private` スキーマ | API公開しない（Supabaseの公開スキーマ設定 `api.schemas` は `public` のみ。`config.toml` で明示）。`anon`・`authenticated` から `usage` と全権限を剥奪。試験用プロジェクトで、公開キーのHTTPで `Accept-Profile: private` が PGRST106（公開スキーマは `public`・`graphql_public`）になり到達不能であることを確認済み（`graphql_public` は Supabase の既定。`pg_graphql` 拡張は未導入のため実害なし。本番プロジェクト作成時もダッシュボードの Data API 設定で確認する） |
| `get_snapshot` | `SECURITY INVOKER`（公開キーの権限＝RLSのSELECTで動作）。`SECURITY DEFINER` にしない（読み取り用に権限を広げない） |
| `admin_*` | `SECURITY DEFINER`＋`set search_path = ''`（関数内の参照は `public.`・`private.`・`extensions.` を明示） |
| 検証 | pgTAPで、`anon` による4テーブルへのINSERT/UPDATE/DELETEが全て拒否されること、`private` のテーブル・関数に到達できないこと、PINなし・誤PINのRPCが書き込まないことを検証する（実装WFの必須項目。UC-038） |

### 2.5 `get_snapshot` JSON契約

`SnapshotMapper`（読み取り側）と `AdminRpcPayloadSerializer`（書き込み側の `matches`）が前提とする形式。両者を往復試験する。

```json
{
  "api_version": 1,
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
| 購読対象 | Postgres Changes: `events`（INSERT・UPDATE）、`app_state`（UPDATE）。DELETEは購読しない（RLSが適用されないため。公式の注意）。`matches`・`roster_members` は購読しない（試合表の一括置換で数百件の通知になるのを避ける。revision方式） |
| publication | `alter publication supabase_realtime add table public.events, public.app_state`。両テーブルにSELECTポリシーがあるため公開キーで受信できる |
| 通知源 | 運営RPCが `events.revision` を+1（`touch_event`）する更新1回＝通知1件。現在イベント変更は `app_state` の更新1件 |
| 通知の使い方 | 通知の内容は表示に使わず、「再取得の契機」としてのみ使う（`id`・`revision`・`current_event_id` だけを読む） |
| 閲覧側のフィルタ | `ViewerSyncService` は、`EventUpdated` の `eventId` が表示中のイベントと異なる場合（運営が次のイベントを準備中の更新）は再取得を省く。ただし表示中のイベントが未選択（null）のときは全ての通知で再取得する。`CurrentEventChanged` は常に再取得 |
| 併用する保険 | 30秒ポーリング（接続中も実施）＋画面復帰時の即時再取得＋失敗時の間隔延長（30→60→120秒）。反映遅延は最大30秒（成功基準S3） |
| 規模の試算 | 1回の操作で約50接続へ配信＝約50メッセージ。1イベントで300操作として約15,000メッセージ。Freeの200万/月の1%未満。同時接続は約50で上限200に対し余裕 |
| 未確認 | iOS Safari・Android Chromeのバックグラウンド復帰時の自動再接続は公式ページで確認できていない（ポーリング併用で緩和）。実装WFで実機確認する |

### 2.7 公開キー（`sb_publishable_...`）の扱い・秘密情報の混入防止

| 項目 | 方針 |
|---|---|
| ブラウザに置いてよい情報 | SupabaseのURLと公開キー（`sb_publishable_...`）のみ。`VITE_SUPABASE_URL`・`VITE_SUPABASE_PUBLISHABLE_KEY` としてビルド時に埋め込む（dev-environment.md 7章）。値は配信物に含まれる前提（機密ではない） |
| 置いてはいけない情報 | secretキー（`sb_secret_...`）、`service_role` キー、データベース接続文字列、運営PINの平文・ハッシュ、PIN設定SQL。リポジトリ・Actions Secrets・配信物のいずれにも置かない（UR-022） |
| 旧形式キーの扱い | 旧 `anon` キー（JWT）は使わず、新方式の `sb_publishable_` を最初から使う（R8対策。2027年初頭の旧キー非推奨化に備える）。`SupabaseClientFactory` が起動時に形式を検証し、秘密キー形式（`sb_secret_`・`service_role` のJWT）を拒否する（深層防御） |
| `.env` | `.env.local` 等は `.gitignore`。リポジトリには値を含まない `.env.example` のみ |
| 混入の自動検査（UC-039の決定。実施はphase10の構成設計・実装WF） | (1) CIで、リポジトリに対し秘密情報スキャン（gitleaks または Trivy の secret スキャナ）を実行。(2) ビルド後の `dist/` に対し、禁止パターン（`sb_secret_`・`service_role`・`-----BEGIN`・`pin_hash`・`set_admin_pin`・`admin_pin`・JWT形式 `eyJ...`）を検索して見つかればCI失敗とする。**（設計同期: 実装WFフェーズ8）`sb_secret_`・`service_role` は、公開キー検証コードと伏字処理が語として正当に持つため、語ではなく秘密の値の形（`sb_secret_` に続く英数字16文字以上、`"role":"service_role"` の定義）で検出する。詳細は program-structure.md 9章。**(3) 検査が通らない限りGitHub Pagesへ配信しない |
| 漏えい時の対応 | secretキーが混入したら直ちにダッシュボードで再発行し、履歴の除去を行う（UC-039 AF-1）。公開キーの再発行時は再ビルド・再配信 |
| 参考 | https://supabase.com/docs/guides/api/api-keys （公開キーとsecretキーの扱い。企画WFで参照済み。この環境での再確認は実施していない） |

### 2.8 ブラウザ保存領域（サーバーへ送らないデータ）

| 保存領域 | キー | 値 | 寿命 | 設計 |
|---|---|---|---|---|
| localStorage | `pickle.viewer.selectedName.v1` | 参加者が選んだ名前（文字列） | 端末に残る（利用者が消すまで） | `LocalStorageNameStore`（UR-004。サーバーへ書かない） |
| sessionStorage | `pickle.admin.pin.v1` | 運営PIN（平文） | タブを閉じるまで | `SessionStorageAdminPinStore`（UC-011・013） |
- 版数（`v1`）付きのキー名で、形式変更時に旧値を無視できる。排他制御は不要（1タブ内の単純な読み書き）。
## 3. 外部サービス連携定義

### 3.1 外部API仕様（Supabase）

| 項目 | 内容 |
|---|---|
| サービス | Supabase（Freeプラン）。システム要件で決定済みの唯一の外部サービス |
| エンドポイント | `{VITE_SUPABASE_URL}/rest/v1/rpc/{関数}`（RPC）、`/rest/v1/{テーブル}`（読み取り）、Realtime（WebSocket）。supabase-js が組み立てる |
| 認証方式 | 公開キー（`sb_publishable_...`）。`anon` ロールとして扱われ、権限はRLS・GRANTで決まる。運営の認可はPIN（1.4）。Supabase Authは使わない（`persistSession`・`autoRefreshToken`・`detectSessionInUrl` をfalse） |
| レート制限・無料枠 | API: 無制限（Free）。DB 500MB、Egress 5GB/月、Realtime同時接続200・メッセージ200万/月・100メッセージ/秒・ペイロード256KB。1週間低活動でプロジェクト停止（前日確認の運用で対応。UR-028）。自動バックアップなし（tech-investigation/supabase-free-tier-and-realtime.md） |
| 新方式キーとsupabase-js | `sb_publishable_` を受け付ける supabase-js のバージョンを `package.json` で固定する（必要な最小バージョンはこの環境で未確認。実装WFで公式の対応表を確認し、Realtime・RPCが新方式キーで動作することを試験環境で確認する） |
| 参考ドキュメント | https://supabase.com/docs/guides/api/api-keys 、 https://supabase.com/docs/guides/realtime/postgres-changes 、 https://supabase.com/docs/guides/realtime/limits 、 https://supabase.com/docs/guides/database/postgres/row-level-security 、 https://supabase.com/docs/guides/database/functions 、 https://www.postgresql.org/docs/current/pgcrypto.html 、 https://supabase.com/pricing |

### 3.2 ラッパーインターフェース（ライブラリの型をドメイン層へ漏らさない）

| 外部 | ラッパー（ポート）| 実装（インフラ層） | 漏洩させない型 |
|---|---|---|---|
| supabase-js（読み取り） | `EventRepository`・`MatchTableRepository`（ドメイン） | `SupabaseEventRepository`・`SupabaseMatchTableRepository` | `PostgrestError`・`SupabaseClient`・JSON行 |
| supabase-js（Realtime） | `EventChangeNotifier`（ドメイン） | `SupabaseEventChangeNotifier` | `RealtimeChannel`・ペイロード |
| supabase-js（書き込みRPC） | `AdminCommandGateway`（アプリ） | `SupabaseAdminCommandGateway` | 同上 |
| SheetJS | `MatchTableFileParser`（アプリ） | `SheetJsMatchTableFileParser` | ワークブック・シート型 |
| ブラウザ保存領域 | `ParticipantNameStore`・`AdminPinStore`（アプリ） | `LocalStorageNameStore`・`SessionStorageAdminPinStore` | `Storage` |
| qrcode | （ポートなし。UI専用のためプレゼンテーション層の関数 `renderQrCode`。YAGNI） | — | — |

### 3.3 リトライ・タイムアウト・サーキットブレーカー方針

| 項目 | 方針 |
|---|---|
| 読み取りのタイムアウト | 10秒（`requestTimeoutMs`）。タイムアウトは `DataAccessError(Timeout)` |
| 書き込み（RPC）のタイムアウト | 15秒（bcrypt検証を含むため読み取りより長い） |
| 読み取りのリトライ | インフラ層ではしない。閲覧側は `ViewerSyncService` が30秒ごとのポーリングと失敗時の間隔延長（30→60→120秒）で再試行する。運営側は `AdminWorkspace` がRealtime切断中30秒ごとにポーリングする |
| 書き込みのリトライ | 自動リトライは**しない**（二重実行の懸念を避ける。利用者の再操作＋冪等なRPC）。通信系エラーのあとは必ず最新を再取得してから再操作させる |
| リトライ対象のエラー種別 | 通信失敗・タイムアウト・502/503/504（読み取り）。PIN関連・検証エラー・競合はリトライ対象外 |
| サーキットブレーカー | 導入しない（YAGNI。連続失敗時は画面が「サービスが一時停止している可能性」を案内し、ポーリング間隔が120秒まで延びる） |
| Realtime | supabase-js の自動再接続に委ねる。切断中は閲覧側がポーリングへ切り替わる（`Polling`状態） |

## 4. リポジトリ具象実装方針

### 4.1 各リポジトリの実装方針（ドメインのポートの全メソッド）

| ポート・メソッド | 実装クラス | 実装方針 |
|---|---|---|
| `EventRepository.loadCurrent` | `SupabaseEventRepository` | R1（`p_event_id=null`）を1回呼び、`SnapshotMapper.toSnapshot`。現在イベント未選択はnull |
| `EventRepository.loadById` | 同上 | R1（`p_event_id=id`）。該当なしはnull |
| `EventRepository.listSummaries` | 同上 | R2（`events` から `id,name,updated_at,matches_updated_at,round_count` を `created_at` 降順、上限100件）とR3（`app_state.current_event_id`）を並行取得し `toSummaries` で結合 |
| `MatchTableRepository.findByEventId` | `SupabaseMatchTableRepository` | R1（`p_event_id=id`）の `matches` から `MatchTable` を生成（空ならnull） |
| `EventChangeNotifier.start / connectionState` | `SupabaseEventChangeNotifier` | 2.6の購読。`events` 変更→`EventUpdated`、`app_state` 変更→`CurrentEventChanged`。状態は `SUBSCRIBED`→`Connected` ほか |
| `AdminCommandGateway`（全12メソッド） | `SupabaseAdminCommandGateway` | 変更WF 202612042124 で `renameMember`（W14）・`restoreRenameMember`（W15）を追加して12メソッド（既存の `renameSlot`〔W8〕ほかは残す）。それ以前は10メソッドのまま（`replaceRoster`・`replaceMatchTable`・`openSlot` の3つを削除し、`importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` の3つを追加。変更WF 202612021415）。W1〜W4・W6・W8・W10 は従来どおり1対1、W11〜W13 を新メソッドと1対1で呼ぶ。引数はドメインオブジェクトから `AdminRpcPayloadSerializer` で変換。戻りは `AdminRpcResultMapper` で `GatewayResult` に変換 |

- AI判断: 試合表のみの読み取り（`findByEventId`）も専用RPCを作らず `get_snapshot` を共用する。理由: 取込上書き直前の1回限りの用途で、RPCを増やすと権限・RLS確認の対象が増える（YAGNI・安全側）。
- object-design-*.md との整合: object-design-shared-logic-domain.md のポート3種の全メソッド（`loadCurrent`・`loadById`・`listSummaries`・`findByEventId`・`start`・`connectionState`）と、object-design-admin-page-application.md の `AdminCommandGateway` 全メソッド（10）に対する実装方針を上表で定義した（漏れなし）。

### 4.2 データマッピングルール（ドメインオブジェクト ↔ 永続化形式）

DDD採用のため、ドメインオブジェクトと永続化スキーマ（DB行・JSON）は分離し、変換は `SnapshotMapper`（DB→ドメイン）と `AdminRpcPayloadSerializer`（ドメイン→RPC引数）が担う。

#### Event ↔ `events`・`roster_members`
| ドメイン | DB（列・JSONキー） | 型変換ルール |
|---|---|---|
| `Event.id: EventId` | `events.id` / `event.id` | uuid文字列 ↔ `EventId.of` |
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
`id`・`name`・`updated_at`・`matches_updated_at`・`round_count` と、`app_state.current_event_id` との一致で `isCurrent` を導出。

### 4.3 クエリ/フィルタリング方針
- 検索条件: なし（現在イベント／ID指定のみ）。一覧は `created_at` 降順・上限100件、ページネーションなし（イベント数は年に数件のため。YAGNI）。
- ソート: `roster_members` は `(team, position)`、`matches` は `(round, court)`（`get_snapshot` 内で整列）。
- 取得は常に「イベント単位の全件」（最大180試合・名簿100名）。差分取得・条件絞り込みは行わない（データが小さく、整合性を優先）。

## 5. 整合性確認・申し送り

### 5.1 整合性確認の結果
| 確認項目 | 結果 |
|---|---|
| object-design-*.md の全ポートに具象実装方針があるか | あり（4.1。ポート8種のうちインフラ実装はSupabase系4クラス＋ブラウザ保存領域2クラス＋パーサー。後者は各 object-design-*-infrastructure.md に記載） |
| object-design-admin-page-application.md の `AdminCommandGateway` 12メソッド（変更WF 202612042124 で10→12）とRPC引数の一致 | 一致（1.1の対応表と1.2。W14・W15 を追加。`createEvent` の `p_event_id`、`updateEventSettings` の7引数、`replaceMatchTable` の戻り `round_count`・`current_round_reset` を確認） |
| `GatewayErrorCode` とRPCの失敗コードの対応 | 一致（1.3） |
| `get_snapshot` のJSONと `SnapshotMapper` の入力、`AdminRpcPayloadSerializer.matches` の出力の形式 | 一致（2.5・4.2。`slots` の並びと null=OPEN が両方向で同じ） |
| 名称の制約値（20/20/40・50名・30ラウンド・コート1〜6・分1〜60）がドメインとSQLのCHECK・RPC検証で同一か | 同一（共通の制約値表と2.1のCHECK、function-spec共通規約） |
| system-requirements.md との整合 | データ管理（Supabase PostgreSQL・RLS・SECURITY DEFINER RPC・revision方式・bcrypt・5回/60秒ロック・公開キー）に一致。新たなデータストア・外部サービスの追加なし |
| テスト用ダミー実装の禁止 | 設計に含めていない。RLS・RPC・Realtimeは試験用Supabase環境の実サービス（pgTAP・実RPC）で試験する |
| gui-design.md の申し送り1〜5 | 1: 未開始=`current_round=0`（2.1）。2: 枠単位・ペアOPENは2枠NULL（4.2）。3: 取込は両ペアOPEN許容（W7は枠単位でNULL可）。4: 後勝ち（1.1）。5: PINはsessionStorage（2.8） |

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
| 1 | `supabase/migrations/`・`supabase/tests/`・`supabase/config.toml` の配置（2.3の6ファイルの命名）。`config.toml` で公開スキーマを `public` のみにする |
| 2 | 秘密情報スキャン・`dist/` 禁止パターン検索のCI構成（2.7）。DBマイグレーションはCIで自動適用しない（手動。2.3） |
| 3 | 層の依存方向を守る静的検査（import制限のlint等。layered-architecture.md 申し送り5） |

---

## 練習機能の追加（変更WF 202612051511-practice-pairing。Step12 で差分設計から反映）

> 本章は変更WF 202612051511-practice-pairing の差分設計（delta-infra-interface.md）を、実装の最終形（design-sync-log.md の DS-1〜DS-27 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/` に履歴として残す。

### 1. 設計対象の一覧（0章）の変更
| # | before | after |
|---|---|---|
| 1 | 運営用RPC 15種（`admin_*`）と読み取りRPC `get_snapshot` | **運営用RPC 17種**（＋`admin_upload_practice_session`・`admin_delete_practice_session`）と、読み取りRPC `get_snapshot`＋**`list_practice_sessions`・`get_practice_session`・`get_practice_records`**（公開キー・SECURITY INVOKER） |
| 3 | データストア（RDB）: 4テーブル＋`private.admin_pin` | ＋**`public.practice_sessions`**（練習会。RLS有効・公開キーは SELECT のみ） |
| 4 | データストア（ブラウザ）: localStorage（選択名）、sessionStorage（PIN） | ＋**localStorage（練習の内容）**: キー `pickle.practice.index.v1`・`pickle.practice.session.<練習会ID>.v1` |
| 10 | リポジトリ具象実装 4種 | ＋`SupabasePracticeSessionRepository`（読み取り）。運営側のインフラ: `LocalStoragePracticeSessionStore`・`SupabasePracticeUploadGateway`・`TextDecoderRosterCsvReader`・`MathPairingRandom` |

### 2. エンドポイント一覧（1.1）への追加
| # | 名称 | 種別 | 認可 | 概要 | 呼び出す側 |
|---|---|---|---|---|---|
| R4 | `list_practice_sessions()` | RPC（読み取り・SECURITY INVOKER） | 公開キー | アップロード済みの練習会の一覧（日付の新しい順・先頭200件） | `SupabasePracticeSessionRepository.listSessions` |
| R5 | `get_practice_session(p_session_id uuid)` | 同上 | 同上 | 練習会1件の本体（`payload`）。無ければ `session: null` | `loadSession` |
| R6 | `get_practice_records()` | 同上 | 同上 | 通算成績の元データ（点数が両方入った試合の4人の名前と2つの点数。全練習会分） | `loadScoredRecords` |
| W16 | `admin_upload_practice_session(p_pin, p_session_id, p_payload)` | RPC（SECURITY DEFINER） | PIN | 練習会1件をアップロード（同じIDは上書き） | `SupabasePracticeUploadGateway.upload` |
| W17 | `admin_delete_practice_session(p_pin, p_session_id)` | 同上 | PIN | 練習会の削除（すでに無くても成功） | `remove` |
- 書き込みは W1〜W17。W16・W17 は `AdminCommandGateway`（W1〜W15）とは別のポート `PracticeUploadGateway` から呼ぶ（既存のゲートウェイの失敗コード・マッパーを変えない）。
- 共通規約への追記: **冪等性** W16: 同じ練習会ID・同じ内容の再送は同じ結果（件数は増えず、`created` は2回目から false）。W17: すでに無ければ成功（`deleted: false`）。**直列化** W16・W17 はイベント行を使わない。W16 は PIN 検証のあと `pg_advisory_xact_lock` で件数の上限判定を直列化する（ロック順: PIN行→この鍵）。**revision**: 練習会は `events.revision`・Realtime を使わない（変更しない）。**PIN**: W16・W17 は失敗回数・ロックを交流戦と共有する（`private.check_pin`）。

#### レスポンス（1.2 への追加）
- R4: `{"api_version": 1, "sessions": [{"id": "<uuid>", "name": "練習", "date": "2026-12-05", "member_count": 12, "round_count": 6, "scored_match_count": 18, "updated_at": "<ISO>"}]}`。
- R5: `{"api_version": 1, "session": null | {"id", "name", "date", "updated_at", "payload": {…練習会の JSON（delta-design-practice-domain.md 7章）}}}`。
- R6: `{"api_version": 1, "records": [["山口", "田中", "佐藤", "鈴木", 11, 9], …]}`。
- W16 の引数 `p_payload`: 練習会の JSON（`schemaVersion: 1`）。成功 `{"ok": true, "created": true|false, "scored_match_count": n}`。失敗 `{"ok": false, "code": "PIN_INVALID"|"LOCKED"|"PIN_NOT_SET"|"VALIDATION"|"LIMIT_EXCEEDED", …}`（`VALIDATION` は `issues: [{field, code}]`、`LIMIT_EXCEEDED` は `max: 500`）。
- W17: 成功 `{"ok": true, "deleted": true|false}`。失敗 `PIN_INVALID`・`LOCKED`・`PIN_NOT_SET`・`VALIDATION`。
- 互換: 新しいRPC・テーブルの追加のみ。既存のRPC・`get_snapshot`・`api_version` は不変。旧フロントは練習機能を呼ばない。

#### UIイベント対応表（追記）
| 画面・UIイベント | アプリケーション層 | RPC/保存 |
|---|---|---|
| A-PRACTICE 起動・あらゆる操作 | `PracticeWorkspace.start`・`update` | localStorage（1操作1保存） |
| A-PRACTICE アップロード（PIN） | `PracticeRemoteService.upload` | W16 |
| A-PRACTICE 一覧の更新・読み込み | `listRemote`・`loadRemote` | R4・R5 |
| A-PRACTICE 削除（PIN） | `remove` | W17 |
| V-PRACTICE タブを開く・「更新」 | `PracticeViewerService.load` | R4＋R6（並行） |
| V-PRACTICE 練習日を選ぶ | `openSession` | R5 |

### 3. エラーハンドリング（1.3）への追記
| サーバーの `code` | クライアントの扱い（`PracticeUploadErrorCode` → `PracticeRemoteFailure`） | 画面での扱い |
|---|---|---|
| `PIN_INVALID` | → `PinRejected`（残り回数つき） | ダイアログ内に「PINが正しくありません（あとN回でロック）」。**セッションのPINを破棄してログイン画面へ戻す動作はしない**（練習はログインに依存しない） |
| `LOCKED` | → `Locked`（秒数） | 「N秒後に再試行してください」（ロック中は正しいPINでも受け付けない旨） |
| `PIN_NOT_SET` | → `PinNotSet` | 「運営PINが設定されていません」 |
| `VALIDATION` | → `Rejected` | 「この練習会はアップロードできません（内容が大きすぎるか、形式が正しくありません）」 |
| `LIMIT_EXCEEDED` | → `LimitExceeded` | 「アップロード済みの練習会が上限（500件）に達しています。古い練習会を削除してください」 |
| 通信・タイムアウト・停止・想定外 | `COMMUNICATION`・`TIMEOUT`・`SERVICE_UNAVAILABLE`・`UNEXPECTED` → `Communication`／`Unexpected` | 「接続できませんでした。端末の内容は変わっていません。もう一度お試しください」 |
- 読み取り（R4〜R6）の失敗は `DataAccessError`（既存の分類）。閲覧ページは「読み込めませんでした」を表示。

### 4. 認証・認可（1.4）への追記
- 運営PINの用途: 練習会のアップロードと削除（W16・W17）。**練習の画面そのもの（名簿・ペア決め・点数・端末への保存）はサーバーへ書き込まないため PIN を要さない**。W16・W17 は呼び出しのたびに PIN を引数で受け取り、クライアントは保持しない。失敗ロックは全体共通（連続5回で60秒）。

### 5. データストアスキーマ（2章）
- 2.1 テーブル定義に `practice_sessions` を追加（列・制約は delta-design-db-rpc.md 2章）。2.2 ER図: 既存の4テーブルと**関連を持たない独立のテーブル**（練習会はイベントに紐づかない）。
- 2.3 マイグレーション方針: 表に **10本目 `practice_sessions`**（ファイル名 `20261205200000_practice_sessions.sql`。テーブル・RLS・権限・補助関数3本・読み取りRPC3本・PIN付きRPC2本・実行権限。既存9本は編集しない）を追加。適用順序は DB を先、フロントを後。ロールバックは前進の修正マイグレーション。**練習会は件数500・1件256KiB までの上限を DB 側でも検査する**（無料枠の保護）。
- 2.4 RLS・権限: `practice_sessions` を RLS 有効・SELECT ポリシーのみ・`anon`/`authenticated` に SELECT のみ。関数の実行権限の記述を「`get_snapshot`・`list_practice_sessions`・`get_practice_session`・`get_practice_records` と `admin_*` の17関数だけ `anon`・`authenticated` に実行権限」に更新。`private` の補助関数（`practice_payload_issue`・`practice_member_name`・`practice_score_records`）は付与しない。
- 2.8 ブラウザ保存領域に追記:
  | 保存領域 | キー | 値 | 寿命 | 設計 |
  |---|---|---|---|---|
  | localStorage | `pickle.practice.index.v1` | 練習会の一覧と最後に開いた練習会（JSON） | 端末に残る | `LocalStoragePracticeSessionStore`（サーバーへ送らない。アップロードの操作をするまで） |
  | localStorage | `pickle.practice.session.<練習会ID>.v1` | 練習会1件の本体（JSON。アップロードと同じ形式） | 同上 | 同上。1操作1保存・本体全体を書く。容量超過は失敗として画面に知らせる（AC-098） |
  - 版数（`v1`）つき。形式を変えるときは旧値を読み替えるか無視する。排他制御はしない（最後に保存した内容が残る。AC-099）。
- 4章 リポジトリ具象実装: 4.1 に `SupabasePracticeSessionRepository`（`PracticeSessionRepository` の全メソッド）を追加。4.2 データマッピング: 練習会 ↔ JSON は `PracticeSessionJson`（ドメイン）が1か所で行い、インフラ層の `PracticeSessionMapper` は RPC の応答の形を読んで `PracticeSessionJson` に渡す。4.3 クエリ: 一覧は先頭200件のみ（ページネーションなし）。
- 5.3 実装WFで検証する事項に追加: 通算成績の転送量（全練習会の記録を毎回取得。想定は数千件・数百KB。増えたときは集計の SQL 化か期間の絞り込みを検討）、本番への10本目の適用と動作確認（運営の手動作業）、実機での Shift_JIS の CSV の取込。


