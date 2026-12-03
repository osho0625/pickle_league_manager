# 差分設計: インフラ/インターフェース設計（infra-interface-design.md）

> 作成: infra-interface-design (aide-powers skill) の delta モード（Step1〜4）を、サブエージェント infra-interface-designer を起動できないため本エージェントが実行した。既存の infra-interface-design.md（全行読込）は変更していない。object-design との整合は delta-object-design.md の3章と確認した。ユーザーへの合意確認は、オーケストレータの Step3 に委ねる。
> 方針（delta モードの規則）: 影響範囲のインターフェースだけを変更する。新しいインターフェースの追加は可。理想化・改善提案はしない。互換は infra-interface-design.md 2.3 の「追加のみ」に従う（新列は NULL 可、新RPC は新名で並置、`get_snapshot` はフィールド追加のみで `api_version` を上げない）。
> SQL の処理手順・検証順序・戻りの詳細は delta-design-db-schema-rpc.md に定義する。本書は契約（名前・引数・戻り・互換）と、設計書の差分を示す。

## 1. 設計対象の一覧（0章）の差分
| # | 対象 | before | after |
|---|---|---|---|
| 1 | Supabase の運営用RPC | `admin_*` 10種＋`get_snapshot` | `admin_*` 13種＋`get_snapshot`（新規3種: `admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`。再定義1種: `admin_assign_rest_player`。再定義: `get_snapshot`）。既存の `admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot` は残すが、新しいフロントは呼ばない（旧フロント互換のため） |
| 3 | データストア（RDB） | `roster_members`（team・position・name） | `roster_members` に NULL 可の列 `absent_from_round` を追加 |

## 2. API定義（1章）の差分

### 2.1 エンドポイント一覧（1.1）
| # | 名称 | 種別 | 認可 | before | after | 呼び出す側 |
|---|---|---|---|---|---|---|
| R1 | `get_snapshot(p_event_id uuid default null)` | 読み取り（SECURITY INVOKER） | 公開キー | `roster` = `{team1, team2}` | `roster` = `{team1, team2, members, absent}`（フィールド追加。`api_version` は 1 のまま） | 変更なし |
| W5 | `admin_replace_roster(p_pin, p_event_id, p_team1, p_team2)` | RPC | PIN | `SupabaseAdminCommandGateway.replaceRoster` が呼ぶ | **新しいフロントは呼ばない**（残置）。保存する場合は、先頭50名を team=1、残りを team=2 に入れる従来どおりの動作で、`absent_from_round` は消える（全削除→再挿入のため）。旧フロントは従来どおり使える | （なし） |
| W7 | `admin_replace_match_table(p_pin, p_event_id, p_matches)` | RPC | PIN | `replaceMatchTable`（取込・Undo 復元） | **新しいフロントは呼ばない**（残置）。名簿に触れない従来の動作 | （なし） |
| W9 | `admin_open_slot(...)` | RPC | PIN | `openSlot` | **新しいフロントは呼ばない**（残置）。1枠だけを OPEN にする従来の動作 | （なし） |
| W10 | `admin_assign_rest_player(...)` | RPC | PIN | 名簿に無い／同ラウンドの他の枠に居る → `NOT_REST_PLAYER` | 同じ名前・引数・戻りの形で再定義。欠席者（`absent_from_round` が割当ラウンド以下）も `NOT_REST_PLAYER` | `assignRestPlayer`（変更なし） |
| W11（新規） | `admin_import_match_table(p_pin, p_event_id, p_matches, p_roster default null)` | RPC（SECURITY DEFINER） | PIN | — | 試合表の検証・置換と、名簿の再作成を同一トランザクションで行う | `importMatchTable` |
| W12（新規） | `admin_open_slot_from_round(p_pin, p_event_id, p_round, p_court, p_position)` | 同上 | PIN | — | 起点の枠の名前を、そのラウンド以降の同名の枠すべてで OPEN にし、欠席者を記録する | `openSlotFromRound` |
| W13（新規） | `admin_restore_open_slots(p_pin, p_event_id, p_name, p_slots, p_previous_absent_from_round)` | 同上 | PIN | — | OPEN 伝播の取り消し（枠の名前と欠席者の記録を戻す） | `restoreOpenSlots` |
- 「書き込みは W1〜W10 のみ」の注記は「W1〜W13 のみ」に更新する。

### 2.2 共通規約（1.1）の差分
| 規約 | before | after |
|---|---|---|
| 冪等性 | W4・W5・W7: 置換。W8・W9: 状態の指定。W10: 既に同じ名前なら成功 | 追加: W11: 置換（同じ内容の再送は同じ結果）。W12: 起点が既に OPEN なら変更なしで成功（再送で欠席者の開始ラウンドは小さい方を保つ `least`）。W13: 枠が既に元の名前なら復元済みとして成功 |
| 直列化 | W2 を除く W系は `events` 行を `FOR UPDATE` | W11〜W13 も同じ（PIN 行→イベント行の順） |
| revision・`matches_updated_at` | 試合表を変える W7〜W10 が `matches_updated_at` を更新 | W11〜W13 は試合表と名簿を変えるため、`touch_event(p_event_id, true)`（`revision` を+1し、`updated_at` と `matches_updated_at` を更新） |
| 同時編集 | 後勝ち。W10 だけ先に埋められた枠への割当を `SLOT_NOT_OPEN` で拒否 | 同左。W13 は「まだ OPEN の枠だけ戻す」（他の操作で埋まった枠は上書きしない） |

### 2.3 リクエスト/レスポンス（1.2）の差分

#### W11 `admin_import_match_table`（新規）
- リクエスト: `{ "p_pin", "p_event_id": uuid, "p_matches": [ { "round", "court", "slots": [string|null ×4] } ]（W7 と同じ。1〜180件）, "p_roster": null | { "members": string[](0〜100), "absent": [ { "name": string, "from_round": int(1〜30) } ] } }`
  - `p_roster` が指定なし（省略・SQL の NULL・JSON の null のいずれも同じ扱い。新しいフロントのゲートウェイは省略する。PostgREST が JSON の null を jsonb の null として渡しても、`jsonb_typeof = 'null'` を「指定なし」とみなして失敗させない）: 名簿は、`p_matches` の全枠から、ラウンド・コート・位置の順に、OPEN を除いて重複なしで抽出して作る。
  - `p_roster` を指定（取込の Undo 用）: その `members` と `absent` をそのまま名簿にする。`members` が空配列でも指定扱い（空の名簿を復元する）。
- レスポンス: 成功 `{"ok": true, "round_count": int, "current_round_reset": boolean, "roster_count": int}`。失敗: W7 と同じ検証の失敗（`VALIDATION`、`field: "matches"`）、名簿の失敗 `VALIDATION`（`field: "roster"`。`code`: `TOO_LONG`〔`params: {max: 100, count}`〕・`DUPLICATE`・名前の不正・`INVALID_FORMAT`〔欠席者が members に無い・開始ラウンドが範囲外・形式不正〕）、`NOT_FOUND`。**失敗時は試合表も名簿も変更しない**。
- 名簿の保存の規則: `members` の i 番目（0始まり）を、i < 50 なら `team=1`・`position=i`、それ以上なら `team=2`・`position=i-50` に保存する（既存の CHECK・主キー・一意制約を変えない）。`absent` の各名前の行に `absent_from_round` を設定する。

#### W12 `admin_open_slot_from_round`（新規）
- リクエスト: `{ "p_pin", "p_event_id", "p_round": int, "p_court": "A"〜"F", "p_position": 0〜3 }`（W9 と同じ形）
- レスポンス: 成功 `{"ok": true, "name": string|null, "slots": [ { "round": int, "court": string, "position": int } ], "previous_absent_from_round": int|null}`。起点がすでに OPEN のときは `name: null`・`slots: []`・`previous_absent_from_round: null`（変更なし。revision も進めない）。失敗: `NOT_FOUND`（起点の枠なし）、`VALIDATION`（`field: "position"`、W9 と同じ）。
- `slots` は変更した枠（起点を含む）をラウンド・コート・位置の昇順で返す。`previous_absent_from_round` は、更新前の `roster_members.absent_from_round`（名簿に無い名前、または記録が無ければ null）。

#### W13 `admin_restore_open_slots`（新規）
- リクエスト: `{ "p_pin", "p_event_id", "p_name": string(player 規則), "p_slots": [ { "round", "court", "position" } ]（0〜720件）, "p_previous_absent_from_round": int(1〜30)|null }`
- レスポンス: 成功 `{"ok": true, "restored_count": int, "skipped_count": int}`。枠が OPEN → `p_name` に戻す（restored）。すでに `p_name` → 復元済みとして restored に数える（冪等）。別の名前が入っている → 変更せず skipped に数える。名簿の `absent_from_round` を `p_previous_absent_from_round` に戻す（null なら記録を消す。名簿に名前が無ければ何もしない）。失敗: `NOT_FOUND`・`VALIDATION`（`field: "name"`・`"slots"`・`"previousAbsentFromRound"`）。

#### W10 `admin_assign_rest_player`（再定義）
- リクエスト・戻りは変更なし。失敗コード `NOT_REST_PLAYER` の条件に「`roster_members.absent_from_round` が `p_round` 以下」を追加（欠席者は休憩者でない）。

### 2.4 エラーハンドリング（1.3）の差分
| サーバーの `code` | before | after |
|---|---|---|
| `VALIDATION`（`field: "roster"`、`code: TOO_LONG`・`params.max=100`） | W5 の「各チーム50名」 | W11 の「名簿全体100名」。クライアントは取込前に `RosterExtractor` で検証するため、通常は到達しない（二重防御）。到達したときは `issues` を取込エラーとして表示する |
| `NOT_FOUND`・`NOT_REST_PLAYER`・`SLOT_NOT_OPEN` | （既存） | 変更なし（W13 の一部復元は `skipped_count > 0` として成功で返す。クライアントは**例外にせず**成功として扱い、「一部の枠は他の操作で変わっていたため戻しませんでした」と通知する〔判断済み C-2。delta-object-design.md 2.5〕）。W12 は再送時、状態は冪等だが戻り値は初回と異なる（`name: null` 等）。通信結果が不明なときは再送せず再読み込みで確認する（C-4。delta-design-db-schema-rpc.md 2-2） |
- `GatewayErrorCode` の種類は変更しない。

### 2.5 UIイベント対応表（1.1）の差分
| 画面・UIイベント | before | after |
|---|---|---|
| A-EDIT 名前変更/OPEN化/休憩者割当/Undo | `MatchTableEditService.renameSlot/openSlot/assignRestPlayer` → W8/W9/W10 | `renameSlot/openSlot/assignRestPlayer` → W8/**W12**/W10。OPEN 化の Undo → W13 |
| A-IMPORT 取込確定/取込Undo | `commit`・`RestoreMatchTableOperation` → R1（上書き前の取得）→ W7 | `commit`・`RestoreMatchTableOperation` → R1（上書き前の取得）→ **W11**（Undo は `p_roster` を指定） |
| A-SETTINGS 保存（設定/名簿） | `saveSettings/saveRoster` → W4 / W5 | `saveSettings` → W4（名簿の保存は廃止） |

## 3. データストアスキーマ（2章）の差分

### 3.1 テーブル定義（2.1）`public.roster_members`
| カラム | before | after |
|---|---|---|
| `event_id`・`team`・`position`・`name` | （既存。team は 1 か 2、position は 0〜49） | 変更なし。意味づけの追記: `team` は「保存上の区画」（先頭50名=1、51人目以降=2）で、画面・判定ではチームとして扱わない。名簿全体の上限は100名 |
| `absent_from_round`（新規） | — | `smallint`・NULL 可・既定 NULL・CHECK `absent_from_round between 1 and 30`。意味: そのラウンド以降は欠席（OPEN にした人）。NULL は欠席でない |
- 主キー `(event_id, team, position)`・一意制約 `(event_id, name)` は変更なし。RLS（`roster_members_select_all`）と表単位の SELECT 権限は、新しい列にもそのまま及ぶ（ポリシー・権限の追加は不要）。Realtime の購読対象外のまま（変更は `touch_event` の revision で通知する）。
- ER 図: `roster_members` に `smallint absent_from_round` を追加する。

### 3.2 マイグレーション方針（2.3）の差分
| 順 | ファイル（名前部分） | before | after |
|---|---|---|---|
| 7（新規） | `roster_absent_column` | — | `roster_members.absent_from_round` の追加と、`get_snapshot` の再定義（`roster.members`・`roster.absent` の追加） |
| 8（新規） | `rpc_import_and_open_propagation` | — | 新RPC3本（W11〜W13）と補助の関数、`admin_assign_rest_player` の再定義、実行権限（revoke → anon・authenticated に grant） |
- 既存の6本は編集しない。ファイル名のタイムスタンプは既存の最後（`20261201100500`）より後。ダウンマイグレーションは作らない（破壊的変更を含まないため、使わないことがロールバックになる）。
- **適用順序**: DB（マイグレーション7→8）を先に適用し、フロントを後から配信する（2.3 の既存方針）。互換: 新フロントが呼ぶ新RPC・新列が先に存在する。旧フロントのタブが残っても、`get_snapshot` の `team1`・`team2` と旧RPC が残るため動き続ける。
- **例外（ユーザー判断）**: 今回に限り、ローカル Supabase での `npm run test:db`・`npm run test:integration` を実行せずに本番へ適用する（approach.md「適用手順」）。代替の安全策（本番データの dump・試験用イベントでの動作確認 `scripts/smoke-prod-rpc.mjs`・旧フロントへ戻す手順）は delta-design-rollout-tests.md に定義する。2.3 の既存方針（試験環境→本番）からの逸脱であり、PENDING-001 に後日の実行を記録する。

### 3.3 RLS・権限（2.4）の差分
| 対象 | before | after |
|---|---|---|
| 関数の実行権限 | `get_snapshot` と `admin_*` の11関数のみ anon・authenticated に grant | `get_snapshot` と `admin_*` の14関数（既存11＋新3）。新RPC は `revoke all ... from public, anon, authenticated` のうえ、`grant execute ... to anon, authenticated` |
| `admin_*` の共通規約 | SECURITY DEFINER＋`set search_path = ''`＋先頭で PIN 検証 | 変更なし（新RPC も同じ） |
| 補助関数 | — | 検証の共通処理を `private` スキーマの関数にまとめる場合（delta-design-db-schema-rpc.md）、`private` の関数は anon・authenticated に権限を付与しない |
| 検証（pgTAP） | anon の書き込み拒否、PIN なし/誤PIN の RPC が書き込まない | 追加: 新RPC3本でも同じ検証（先頭で PIN 検証、anon による `roster_members.absent_from_round` の直接 UPDATE の拒否）。実行は後日（PENDING-001） |

### 3.4 `get_snapshot` JSON契約（2.5）の差分
```json
"roster": {
  "team1": ["山田","田中"],
  "team2": ["佐藤","鈴木"],
  "members": ["山田","田中","佐藤","鈴木"],
  "absent": [ { "name": "田中", "from_round": 3 } ]
}
```
| 項目 | before | after |
|---|---|---|
| `roster` | `{ team1, team2 }` | `{ team1, team2, members, absent }`。`team1`・`team2` は従来どおり（`position` 昇順）で、旧フロントのために残す。`members` は名簿全体の保存順（team 昇順→position 昇順＝先頭50名→51人目以降）。`absent` は欠席者（`absent_from_round` が NULL でない行）を同じ順で `{name, from_round}` に並べたもの |
| `event` が null のとき | `roster` は `{"team1":[],"team2":[]}` | `{"team1":[],"team2":[],"members":[],"absent":[]}` |
| 互換 | フィールドの追加は `api_version` を上げない | 同左。新クライアントは `members` が無い旧形も読める（`Roster.fromStoredTeams`）。旧クライアントは `members`・`absent` を無視して動く |
| 容量の目安 | 名簿100名で約15KB以内 | 変更なし（名簿の名前は `team1`・`team2`・`members` の3か所に出るため、名簿100名で最大約2KB増える。全体の目安 15KB 以内に収まる） |

## 4. リポジトリ具象実装方針（4章）の差分
| ポート・メソッド | 実装クラス | before | after |
|---|---|---|---|
| `AdminCommandGateway`（10メソッド） | `SupabaseAdminCommandGateway` | W1〜W10 を1対1 | 10メソッドのまま（`replaceRoster`・`replaceMatchTable`・`openSlot` の3つを削除し、`importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` の3つを追加）。W1〜W4・W6・W8・W10 は従来どおり1対1、W11〜W13 を新メソッドと1対1 |
| `EventRepository.loadCurrent`・`loadById` | `SupabaseEventRepository` | R1 → `SnapshotMapper.toSnapshot` | 変更なし（マッパーの `toRoster` が新形・旧形を読む） |
| データマッピング（Event ↔ `roster_members`） | `SnapshotMapper`・`AdminRpcPayloadSerializer` | `team=1`→`team1`、`team=2`→`team2` | 読み取り: `roster.members`（なければ team1＋team2）と `roster.absent` → `Roster.of(members, absent)`。書き込み: `Roster` → `p_roster = { members, absent }`（W11 の復元用。通常の取込は `p_roster` を送らない） |

## 5. 整合性確認・申し送り（5章）の差分
| 確認項目 | 結果 |
|---|---|
| object-design との整合 | delta-object-design.md 2.1 の `AdminCommandGateway`（10メソッド）と W1〜W4・W6・W8・W10〜W13 の引数・戻りが一致する（`ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`） |
| 他のインターフェースとの整合 | 変更しない既存RPC（W1〜W4・W6・W8）・`events`・`app_state` の SELECT は影響を受けない |
| 影響範囲外の変更 | なし（`events`・`matches`・`app_state` のテーブル定義は変更しない） |
| 実装WFで検証する事項（5.3 に追加。後日に回すものを含む） | (9) 新RPC3本の許可・拒否・原子性・冪等性（pgTAP 07 と更新した 01・03・04・05・06。後日、ローカル Supabase で実行＝PENDING-001）、(10) 名簿100名・欠席者を含む `get_snapshot` の応答サイズ、(11) 本番の動作確認（試験用イベントで W11〜W13・W10 を1回ずつ）。本番適用時に実施 |
