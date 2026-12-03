# 差分設計: DB（列・`get_snapshot`・新RPC3本・`admin_assign_rest_player`）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割
> 対象: `supabase/migrations/` に新規2本（既存6本は編集しない）、`supabase/tests/database/`（新規1本＋既存5本の更新）。契約（名前・引数・戻り）は delta-infra-interface.md。本書は、SQL の処理手順・検証順序・排他・エラー・テスト観点を定める。SQL そのものは書かない（実装WFで書く）。
> 規約（既存と同じ）: 全 `admin_*` は `SECURITY DEFINER`＋`set search_path = ''`、先頭で `private.check_pin(p_pin)`（NULL でなければそのまま返す）、PIN の次に対象イベント行を `FOR UPDATE`（`NOT_FOUND`）、期待される失敗は例外でなく `{"ok": false, "code": ...}`、1 RPC = 1 トランザクション、書き込み後 `private.touch_event(p_event_id, true)`。実行権限は PUBLIC から外し anon・authenticated にだけ付与する。
> ユーザー判断の記録: 今回に限り、これらのマイグレーションを、ローカル Supabase の `npm run test:db`・`npm run test:integration` を通さずに本番へ適用する（approach.md）。試験（pgTAP・統合試験）は作成とレビューまで行い、実行は後日（PENDING-001）。適用手順と代替の安全策は delta-design-rollout-tests.md。

## 変更対象1: マイグレーション7 `<timestamp>_roster_absent_column.sql`

### 1-1. 列の追加
- before: `public.roster_members(event_id, team, position, name)`。主キー `(event_id, team, position)`、一意 `(event_id, name)`、CHECK: `team in (1,2)`・`position between 0 and 49`・`char_length(name) between 1 and 20`。
- after: 列 `absent_from_round smallint` を追加する。NULL 可・既定 NULL・CHECK `absent_from_round is null or absent_from_round between 1 and 30`。既存の制約・主キー・一意制約は変えない。コメントに「そのラウンド以降は欠席（OPEN にした人）。NULL は欠席でない」を残す。
- 変更理由: 欠席者の保持（approach.md 未決事項(c) 案A）。追加のみ互換（既存行は NULL。既存RPC・旧フロントに影響しない）。RLS（`roster_members_select_all`）・表単位の SELECT 権限・Realtime の購読対象外という設定は、新しい列にもそのまま及ぶためポリシー・権限の追加は不要。
- 既存データ: データ移行なし（既存イベントの `absent_from_round` はすべて NULL＝欠席者なし）。

### 1-2. `get_snapshot(p_event_id uuid default null)` の再定義（`create or replace function`）
- before: `roster` は `{ team1: [名前…（team=1, position 昇順）], team2: [名前…（team=2, position 昇順）] }`。
- after: `roster` に2フィールドを追加する。
  - `members`: 名簿全体の名前の配列（`team` 昇順→`position` 昇順＝先頭50名→51人目以降。名簿が無ければ `[]`）。
  - `absent`: `absent_from_round` が NULL でない行を、同じ順で `{ "name": …, "from_round": … }` にした配列（無ければ `[]`）。
  - `team1`・`team2`・`event`・`matches`・`current_event_id`・`api_version`（1 のまま）は変更しない。
- 属性: `language sql`・`stable`・`security invoker`・`set search_path = ''`（変更なし）。単一の SQL 文（CTE）で読み、同一スナップショットで整合させる方式も維持する。関数のシグネチャと戻り型が同じため `create or replace` で置き換え、実行権限（PUBLIC から外し anon・authenticated に grant）を、ファイル末尾で改めて明示する。
- 変更理由: 新しい名簿の形（1つの一覧＋欠席者）を閲覧・運営の両方へ渡す（delta-infra-interface.md 3.4）。フィールドの追加のみで、旧フロントは無視して動く（infra-interface-design.md 2.3）。
- テスト観点: 旧フィールドが従来どおり／`members` が team→position 順／`absent` の内容と順／名簿が空・イベントが無い（`event` が null）ときの `[]`／anon で呼べる。

## 変更対象2: マイグレーション8 `<timestamp>_rpc_import_and_open_propagation.sql`

### 2-0. 補助関数（`private` スキーマ。anon・authenticated に権限を付与しない）
| 関数 | 役割 | 設計判断 |
|---|---|---|
| `private.match_table_issues(p_matches jsonb, p_court_count int) returns jsonb` | `admin_replace_match_table` と同じ規則で `p_matches` を検証し、指摘（`issues` 配列。上限50件）を返す。0件なら空配列。規則: 配列・1〜180件・各要素はオブジェクト・`round` 1〜30 の整数・`court` A〜F かつ `p_court_count` 以内・同一ラウンドでコート重複なし・ラウンドは1から欠番なし・`slots` は長さ4で各要素は null または `private.name_issue(…, 20, 'player')` に合格 | 既存の `admin_replace_match_table` は編集しない（既存6本は不変）ため、検証ロジックを新しい関数に写す。同じ規則を2か所に持つ重複は、既存RPCを将来の修正マイグレーションでこの補助関数の利用に切り替えて解消できる（本変更では行わない）。pgTAP で `admin_replace_match_table` と同じ入力に同じ指摘が出ることを確認する |
| `private.roster_names_of_matches(p_matches jsonb) returns text[]` | 検証済みの `p_matches` から、ラウンド→コート→位置（0〜3）の順に全枠を走査し、NULL を除いて、名前（完全一致）が既出のものを除き、初出の順に並べた配列を返す | クライアントの `RosterExtractor.extract` と同じ規則（delta-design-roster-domain.md）。順序づけは配列の位置でなく `round`・`court`・位置の値で行う（入力が順不同でも同じ結果） |

### 2-1. `admin_import_match_table(p_pin text, p_event_id uuid, p_matches jsonb, p_roster jsonb default null) returns jsonb`
処理手順:
1. PIN 検証（失敗ならそのまま返す）。イベント行を `FOR UPDATE`（無ければ `NOT_FOUND`）。
2. `private.match_table_issues(p_matches, イベントの court_count)` が1件以上なら `{"ok": false, "code": "VALIDATION", "issues": [...]}` を返して終わる（何も書かない）。
3. 名簿を決める。
   - `p_roster` が「指定なし」: SQL の NULL（引数を省略した場合）**または JSON の null**（`jsonb_typeof(p_roster) = 'null'`。PostgREST 経由で `"p_roster": null` と送られた場合に jsonb の null として届く可能性があるため、両方を同じ扱いにする。QA1回目 F-1）。このとき `private.roster_names_of_matches(p_matches)` を `members`、`absent` は空とする。`members` が 100 を超えるなら `VALIDATION`（`issues: [{"field": "roster", "code": "TOO_LONG", "params": {"max": 100, "count": n}}]`）で終わる。
   - `p_roster` が指定（取込の Undo の復元。JSON の null 以外）: オブジェクトで `members`（文字列配列・0〜100件・**件数が100を超えるときは名前を1件ずつ検証せず `TOO_LONG` だけを返す**〔既存の `admin_replace_roster` と同じ防御。巨大な入力で処理を重くさせない。QA1回目 F-2〕・各要素 `name_issue(…, 20, 'player')` に合格・重複なし）と `absent`（`{name, from_round}` の配列。`name` は `members` に含まれ重複しない・`from_round` は 1〜30 の整数）を検証する。違反は `VALIDATION`（`field: "roster"`。`TOO_LONG`〔100超〕・`DUPLICATE`〔`params.name`〕・`INVALID_FORMAT`〔形式・範囲・`absent` の名前が `members` に無い〕・名前の指摘コード）。`members` が空配列でも「指定あり」として扱う（空の名簿を復元できる）。
4. 書き込み（同一トランザクション）: `matches` を全削除→挿入（`admin_replace_match_table` と同じ）→ `events.round_count`・`current_round`（新しい最大ラウンドを超えたら0）を更新 → `roster_members` を全削除→ `members` の i 番目（0始まり）を `team = 1 + i / 50`（整数除算）・`position = i % 50` で挿入し、`absent` の名前の行に `absent_from_round` を設定 → `private.touch_event(p_event_id, true)`。
5. 戻り: `{"ok": true, "round_count": n, "current_round_reset": bool, "roster_count": m}`。
性質:
- 原子性: 手順4のどこで失敗しても、`matches`・`roster_members`・`events` のいずれも変わらない（1トランザクション）。手順2・3 の検証失敗では何も書かない。
- 冪等性: 同じ `p_matches`（と同じ `p_roster`）の再送は同じ結果（全置換）。
- 名簿の再作成により、再取込のたびに欠席者の記録は消える（`p_roster` を指定しない場合）。取込の Undo は `p_roster` で上書き前の名簿・欠席者を戻す（approach.md 未決事項(a)）。
- 既存の旧RPC（`admin_replace_match_table`・`admin_replace_roster`）は残る（旧フロント互換）。

### 2-2. `admin_open_slot_from_round(p_pin text, p_event_id uuid, p_round int, p_court text, p_position int) returns jsonb`
処理手順:
1. PIN 検証・イベント行 `FOR UPDATE`（`NOT_FOUND`）。`p_position` が 0〜3 でなければ `VALIDATION`（`field: "position"`・`OUT_OF_RANGE`。`admin_open_slot` と同じ）。
2. 起点の試合（`event_id`・`round = p_round`・`court = p_court`）の `p_position` の枠の名前を N とする。試合が無ければ `NOT_FOUND`。N が NULL（すでに OPEN）なら、`{"ok": true, "name": null, "slots": [], "previous_absent_from_round": null}` を返して終わる（何も書かない。`revision` も進めない。冪等）。
3. `roster_members` から N の `absent_from_round` を取り（行が無ければ NULL）、`previous` とする。
4. `matches` のうち `round >= p_round` の全行を、ラウンド・コート順に走査し、4つの枠のうち名前が N と等しい枠を NULL にする（同じ行の複数の枠も、別の人に置き換え済みの枠・すでに OPEN の枠は対象外）。変更した枠を `{round, court, position}` の配列に集める。
5. `roster_members` の N の行があれば `absent_from_round = least(coalesce(previous, p_round), p_round)` にする（N が名簿に無い旧名簿の場合は更新対象なし。この場合 `previous` は NULL のまま）。
6. `private.touch_event(p_event_id, true)`。戻り: `{"ok": true, "name": N, "slots": [...], "previous_absent_from_round": previous}`。
性質:
- 原子性: 手順4〜6 は1トランザクション。どこかで失敗すれば何も変わらない（AC-003）。
- 範囲: 起点のラウンド以降のみ（AC-002）。N が休憩で出ていないラウンドは何も起きない（AC-004）。別の人に割り当て済みの枠は変えない（U-7）。
- 戻りの `slots` は起点を含む（手順4で必ず変更される）。Undo の元データ。
- **冪等性の限界（再送時の戻り値）**（判断済み C-4）: 再送後の**状態**は冪等（同じ入力で2回目以降は状態が変わらない）。ただし**戻り値は初回と同じにならない**。同じ呼び出しを再送すると、起点はすでに OPEN のため `{"ok": true, "name": null, "slots": [], "previous_absent_from_round": null}`（変更なし）が返り、初回の `name`・`slots`・`previous_absent_from_round` は失われる。したがって、通信結果が不明な場合（タイムアウト・通信断）は、**再送して Undo 用の情報を得ようとしない**。クライアントは Undo を登録せず（初回の戻り値が無いため復元元が無い）、`AdminWorkspace.reload()` で再読み込みして画面で結果（OPEN になった枠・欠席者）を確認する。取り消したい場合は、その名前を各枠へ手動で戻す（名前変更・休憩者割当）。この扱いは `MatchTableEditService.openSlot` の通信失敗時の挙動（Undo を登録しない。既存の「通信系エラーのあと必ず再取得」の方針）と一致する。

### 2-3. `admin_restore_open_slots(p_pin text, p_event_id uuid, p_name text, p_slots jsonb, p_previous_absent_from_round int) returns jsonb`
処理手順:
1. PIN 検証・イベント行 `FOR UPDATE`（`NOT_FOUND`）。
2. 引数の検証: `p_name` が `name_issue(…, 20, 'player')` に合格（不合格は `VALIDATION`・`field: "name"`）。`p_slots` は配列で 0〜720 件、各要素は `round`（1〜30）・`court`（A〜F）・`position`（0〜3）を持つ（違反は `VALIDATION`・`field: "slots"`）。`p_previous_absent_from_round` は NULL または 1〜30（違反は `VALIDATION`・`field: "previousAbsentFromRound"`）。
3. `p_slots` の各枠を処理する: 枠が NULL（OPEN）なら `p_name` に戻して restored に数える。すでに `p_name` なら restored に数える（冪等）。別の名前が入っているなら変更せず skipped に数える。枠（試合）が無ければ skipped に数える。
4. `roster_members` の `p_name` の行があれば `absent_from_round = p_previous_absent_from_round`（NULL なら記録を消す）にする（行が無ければ何もしない）。
5. `private.touch_event(p_event_id, true)`。戻り: `{"ok": true, "restored_count": r, "skipped_count": s}`。
性質: 原子性（1トランザクション）。冪等（再送しても同じ状態）。他の操作で埋まった枠は上書きしない（後勝ちの既存方針のうち、取り消しは「まだ OPEN の枠だけ」を戻す）。

### 2-4. `admin_assign_rest_player` の再定義（`create or replace function`。引数・戻りは同じ）
- before: OPEN 枠への割当は、枠が OPEN のとき、名簿に名前があり、かつ同じラウンドの他の枠に居ない場合のみ。そうでなければ `NOT_REST_PLAYER`。
- after: 加えて、`roster_members` の `p_name` の行が `absent_from_round is not null and absent_from_round <= p_round` の場合（欠席者）も `NOT_REST_PLAYER` を返す。他の分岐（`SLOT_NOT_OPEN`・冪等の「すでに同じ名前なら成功」・検証・`NOT_FOUND`）は変更しない。
- 変更理由: AC-007（欠席者を OPEN 枠へ戻せない）。サーバー側でも拒否する（クライアントの候補からの除外の二重防御）。互換: 新しい状態（欠席者）にだけ効く制限であり、欠席者という状態を作らない旧フロントの動作は変わらない。再定義の誤りで既存の割当が壊れる懸念は、変更を欠席者の判定1か所に限り、既存の pgTAP（05）の期待値を変えずに通る（後日実行）ことと、本番の動作確認で割当の成功・拒否を1回ずつ確認することで抑える（R3）。

### 2-5. 実行権限（ファイル末尾）
新RPC3本に `revoke all on function … from public, anon, authenticated` のうえ `grant execute on function … to anon, authenticated`。`admin_assign_rest_player`・`get_snapshot` も再宣言（`create or replace` は権限を保つが、明示して漏れを防ぐ）。`private` の補助関数には何も付与しない。

## 変更対象3: 排他・並行・ロールバック
| 項目 | 設計 |
|---|---|
| 排他 | 新RPC3本も「PIN行 → イベント行」の順でロックする。同一イベントへの書き込み（取込・OPEN 伝播・復元・既存の編集）は直列化される。`matches`・`roster_members` を複数行更新する手順でも、イベント行のロックで直列化されるため、行単位の追加ロックは不要 |
| revision・通知 | 成功した書き込みは `touch_event(p_event_id, true)` で `events.revision` を+1し、`updated_at`・`matches_updated_at` を更新する（Realtime の通知源。`roster_members` は購読対象外のまま）。変更なしで成功する `admin_open_slot_from_round`（起点が OPEN）は revision を進めない |
| ロールバック | ダウンマイグレーションは作らない。新しい列・関数を残して使わない（旧フロントへ戻すときも、新しい列・関数は残す）。`admin_assign_rest_player` を元の定義に戻す場合は、既存のマイグレーション（`20261201100400`）の定義を写した修正マイグレーションを前進で追加する（編集しない） |
| 適用前のバックアップ | 本番適用の前に `supabase db dump --data-only` でデータを保存する（delta-design-rollout-tests.md）。このマイグレーション自体はデータを変更・削除しない（列追加と関数の追加・再定義のみ） |

## 変更対象4: pgTAP（`supabase/tests/database/`。作成とレビューまで行い、実行は後日）
新規 `07_rpc_roster_import_and_open_propagation.test.sql` と、既存の 01〜06 の更新。許可と拒否の両方を検証する（既存方針）。テストデータはテスト内のトランザクションで作り、終わりにロールバックする。`seed.sql` は作らない。
| ファイル | 追加・更新する検証 |
|---|---|
| `01_rls_and_grants.test.sql` | 新しい列 `absent_from_round` に対する anon の直接 UPDATE 拒否。新RPC3本の実行権限（anon・authenticated を許可、PUBLIC を拒否）。`private` の補助関数に anon が到達できない |
| `03_rpc_read.test.sql` | `get_snapshot` の新旧フィールド（`team1`・`team2` が従来どおり、`members`・`absent` の内容と順、名簿が空・イベント無しの `[]`、`api_version` が1） |
| `04_rpc_admin_event_and_settings.test.sql` | `admin_replace_roster`（旧フロント互換として残す）の動作が変わらないこと（保存後は `absent_from_round` が消える） |
| `05_rpc_admin_match_table.test.sql` | `admin_assign_rest_player` の欠席者拒否（ラウンド n 以降は `NOT_REST_PLAYER`、n より前は割当可）と、既存の期待値が変わらないこと |
| `06_atomicity_and_idempotency.test.sql` | 新RPCの原子性・冪等性（下記 07 と重複しない範囲で、共通の試験改善があれば追記） |
| `07_rpc_roster_import_and_open_propagation.test.sql`（新規） | **`admin_import_match_table`**: PIN なし・誤PIN・ロック中は書き込まない／存在しないイベント `NOT_FOUND`／`p_matches` の検証失敗で試合表・名簿が変わらない／名簿100名ちょうど OK・101名で `VALIDATION`（`TOO_LONG`）／名簿が登場順・重複なし・OPEN なし／51人目以降が `team=2`・先頭50名が `team=1`（position は 0〜49）／`p_roster` を省略・SQL の NULL・JSON の null（`'null'::jsonb`）のどれで呼んでも「指定なし」として試合表から名簿が作られる（JSON の null で VALIDATION にならない）／`p_roster` 指定で名簿・欠席者がそのまま復元／100名超の `p_roster` は名前を1件ずつ検証せず `TOO_LONG`／`p_roster` の不正（重複・100超・欠席者が members に無い・開始ラウンド範囲外）で何も変わらない／冪等性（同じ入力の再送）／現在ラウンドが新しいラウンド数を超えると未開始へ／`get_snapshot` との整合。**`admin_open_slot_from_round`**: 起点ラウンド n 以降の同名の枠だけ OPEN（n より前は変えない）／別の人に割り当て済みの枠とすでに OPEN の枠は変えない／同じラウンドの同名重複の枠も OPEN／休憩のラウンドはエラーにならない／起点が OPEN なら変更なし・revision 不変／`absent_from_round` の記録（`least` で小さい方を保つ）／名簿に無い名前でも結果を返す／戻りの `slots`・`previous_absent_from_round`／位置・ラウンド・コートの不正（`NOT_FOUND`・`VALIDATION`）／原子性（途中失敗で全体が戻る）／冪等性。**`admin_restore_open_slots`**: OPEN の枠だけ名前を戻す／すでに元の名前なら restored に数える／別の名前が入っている枠は変えず skipped／欠席者の記録が `previous` に戻る（NULL なら消える）／引数の不正で `VALIDATION`／冪等性／往復（OPEN 化→復元で `get_snapshot` が元と同じ）。**補助関数**: `private.match_table_issues` が `admin_replace_match_table` と同じ入力で同じ指摘を返す／`private.roster_names_of_matches` の順序と重複除去 |
- 実行: `npm run test:db`（`scripts/run-db-tests.mjs`）。今回は本番適用前に実行しない。後日、Docker が使える PC のローカル Supabase で実行する（PENDING-001 の対象へ追記）。実行して失敗した場合は、本番のデータ・RPC を直す修正を新しい変更ワークフローで行う。
- 実装WFでの作成範囲: 構文・型・内容のレビュー。DB 接続を要する試験の実行をしないことで残るリスク（R1・R2）は、delta-design-rollout-tests.md の代替の安全策で抑える。

## 設計同期の記録（実装WF Step10・W1/W2 で追記）
- マイグレーションのファイル名（確定）: `supabase/migrations/20261202100000_roster_absent_column.sql`（7本目）・`20261202100100_rpc_import_and_open_propagation.sql`（8本目）。列の CHECK 制約名は `roster_members_absent_from_round_range`。
- `admin_import_match_table` の `p_roster` の検証の補足（実装）: ①`p_roster` がオブジェクトでない、または `members` が配列でない場合は `VALIDATION`（`field: roster`・`INVALID_FORMAT`）。②`absent` が無い・JSON の null は欠席者なしとして扱う（配列・null 以外は `INVALID_FORMAT`）。③`absent` が100件を超える場合は、1件ずつ検証せず `INVALID_FORMAT`。④欠席者の各要素は、オブジェクトで `name`（文字列。`members` に含まれる）・`from_round`（1〜30の整数）を持たなければ `INVALID_FORMAT`、同じ名前の重複は `DUPLICATE`（`params.name`）。⑤指摘は最大50件で打ち切る。
- `admin_restore_open_slots` の引数の検証の補足（実装）: `p_slots` が配列でない（NULL を含む）場合は `INVALID_FORMAT`、721件以上は `TOO_LONG`（`params.max = 720`）、要素の形式・範囲の不正は `INVALID_FORMAT`（`params.index`）。
- `private.match_table_issues` は `immutable`、`private.roster_names_of_matches` は `language sql`・`immutable`。両方とも `private` の関数で、anon・authenticated・PUBLIC に権限を付けない。
- 構文の確認（実装）: DB に接続せず、ローカルの PostgreSQL 構文解析（libpg-query）で2本のマイグレーションと pgTAP 03・07 を解析し、構文と plpgsql の本体が解析できることを確認した。pgTAP の plan の数は、構文解析で数えた assertion の数（07: 116・03: 38）と一致する。実行（意味・動作の確認）は後日（PENDING-001）。

### 設計同期の記録（実装WF Step10・W11 で追記）
- pgTAP の更新は作成・レビューまで（実行は後日。PENDING-001）。plan の数は次のとおり（`01`: 110→140、`04`: 135→148、`05`: 101→113、`06`: 58→64。`03`: 38・`07`: 116 は W1・W2 のまま）。構文は libpg-query で解析し、from 句つきの繰り返し検査は手計算で数えた。
- `01`（変更対象4の行を具体化）: ①`roster_members` の直接 UPDATE 拒否の一覧（anon・authenticated）と、RLS 単独の防御の UPDATE（0件）に `absent_from_round` を追加 ②新しい節 (5): 列の存在・型・NULL 可・既定なし、CHECK（0 と 31 は `23514`、1・30・NULL は可）、新RPC3本の anon・authenticated の実行権限と PUBLIC 不付与、`private` の補助関数2本の権限なし・呼び出し拒否（`42501`）。
- `04`（設計に明記が無かった更新を含む）: ①旧RPC `admin_replace_roster` の互換（欠席者がいても保存でき、保存後は `absent_from_round` が消える。検証失敗では残る）②マイグレーション8で `public.admin_*` が10本から13本になるため、実行権限の一覧に新RPC3本を加え、件数の検査を13に更新した。更新しないと、本番適用後に既存の検査が失敗する。
- `05`: 新しいイベント e5 で、欠席の開始ラウンドちょうど・より後は `NOT_REST_PLAYER`、より前は割当可、欠席でない人は従来どおり、再送は冪等、拒否では状態が変わらないことを検査する。既存の期待値（e4・e2）は変えていない。
- `06`: 旧RPC・`admin_assign_rest_player` の原子性・冪等性の期待値は変えず、イベント行ロック（`for update`）と PIN 検証の順序の確認（末尾の2検査）の対象に新RPC3本を追加した。新RPC自体の原子性・冪等性は `07` で検証する。
