# 差分設計: DB（マイグレーション9・新RPC2本・補助関数・pgTAP）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」「修正対象の差分設計」より分割
> 既存のマイグレーション8本・既存RPC・`get_snapshot` は編集しない。追加のみ（REQ-C-006・AC-024）。

## 1. 新規追加: マイグレーション9 `supabase/migrations/20261204220000_rpc_rename_member.sql`

### 1.1 内容（テーブル・列・制約・RLS・Realtime の変更なし）
| # | オブジェクト | 区分 | 役割 |
|---|---|---|---|
| 1 | `private.rewrite_roster(p_event_id uuid, p_members jsonb) returns void` | 補助（非公開） | 名簿の並び（`[{name, absent_from_round}]`）を受け取り、当該イベントの `roster_members` を全削除→並びどおりに再挿入する。`team = 1 + i/50`・`position = i%50`（i は0始まり）。呼び出し側が「一意・100名以内」を保証する |
| 2 | `public.admin_rename_member(p_pin text, p_event_id uuid, p_round int, p_court text, p_position int, p_name text, p_scope text) returns jsonb` | 運営RPC（W14） | 範囲指定の名前変更（枠・名簿・欠席の記録を1トランザクションで） |
| 3 | `public.admin_restore_rename_member(p_pin text, p_event_id uuid, p_old_name text, p_new_name text, p_slots jsonb, p_scope text, p_previous_absent_from_round int, p_roster_added boolean, p_roster_removed_index int) returns jsonb` | 運営RPC（W15） | 名前変更の取り消し（枠・名簿・欠席の記録を戻す） |

- 規約（既存の `admin_*` と同じ。20261201100400 の共通規約・20261202100100 の流儀に合わせる）: `security definer`・`set search_path = ''`、先頭で `private.check_pin`（NULL でなければそのまま返す）、**その次にイベント行を `perform 1 from public.events where id = p_event_id for update;`（1行・この書き方。pgTAP 04・06 が正規表現で検査するため）**、期待される失敗は例外でなく `{"ok": false, "code": ...}`（PIN 失敗の記録をロールバックで消さないため）、書き込みがある成功では最後に `private.touch_event(p_event_id, true)`、1 RPC = 1 トランザクション。
- **検証と書き込みの順序（重要）**: plpgsql は `return` で失敗を返しても、それまでの書き込みはコミットされる。このため**書き込みの前にすべての失敗判定（検証・重複・欠席・名簿上限）を終える**。書き込みを始めたら失敗を返さない。
- コメント中に `for update` の文字列を、`private.check_pin` の呼び出しより前に書かない（pgTAP 06 が `strpos` で順序を検査するため）。
- 実行権限: `revoke all on function … from public, anon, authenticated;` のあと、RPC2本のみ `grant execute … to anon, authenticated;`。補助関数 `private.rewrite_roster` には anon・authenticated・PUBLIC のいずれにも付けない。
- 既存の `admin_rename_slot`・`admin_open_slot_from_round`・`admin_restore_open_slots` は残す（変更しない）。新しいフロントは `admin_rename_slot` を呼ばなくなる（旧フロント互換のため DB に残置）。

### 1.2 `admin_rename_member` の仕様（W14）
- **引数**: `p_round`・`p_court`・`p_position`（0〜3）＝起点の枠。`p_name`＝新しい名前（player 規則）。`p_scope` ＝ `'SLOT'`（この枠だけ）／`'FROM_ROUND'`（起点のラウンド以降の旧名の枠）／`'ALL'`（すべてのラウンドの旧名の枠）。
- **判定順（先に出たものを返す）**: PIN → イベント不存在 `NOT_FOUND` → `p_scope` が3値以外 `VALIDATION`（`field: "scope"`, `INVALID_FORMAT`）→ 位置0〜3外 `VALIDATION`（`field: "position"`, `OUT_OF_RANGE`、既存と同じ）→ 名前 `VALIDATION`（`field: "name"`、`private.name_issue(p_name, 20, 'player')`）→ 試合が無ければ `NOT_FOUND` → 変更なし判定 → 範囲ごとの衝突判定 → 名簿の上限判定 → 書き込み。
- **旧名**: 起点の枠の現在の名前を `v_old` とする（クライアントの表示と食い違っていたら DB の現在値が正）。
- **変更なしの判定**: `v_old = p_name`（再送・他端末が先に同じ変更を済ませた）なら、何も書かず `{"ok": true, "name": null, "new_name": p_name, "scope": p_scope, "slots": [], "previous_absent_from_round": null, "roster_added": false, "roster_removed_index": null}`（revision も進めない。`admin_open_slot_from_round` の「すでに OPEN」と同じ扱い。**再送後の状態は冪等だが戻り値は初回と同じにならない**）。
- **有効な範囲**: `v_old` が NULL（起点が OPEN。他端末が先に OPEN にした競合）のときは、`p_scope` に関わらず `'SLOT'` として扱う（旧名が無いので伝播も名簿の除外もできない）。戻りの `name` は null・`slots` は起点の1枠。クライアントは取り消しを登録しない。**既知の制約（design-sync DS-6。実装W1で確認）**: この場合も、新しい名前が名簿に無ければ名簿へ追加される（`roster_added` が真。RenamePlan も同じ規則。pgTAP 08 の C16 は名簿にある名前で確認）。取り消しを登録しないため、この名簿への追加は5秒の取り消しでは戻せない（名簿の設定画面で直せる）。起点が OPEN になるのは他の端末との競合時だけの稀な場合のため、仕様としては変えない。
- **変更する枠（`slots`）**: `SLOT`＝起点の1枠。`FROM_ROUND`＝`round >= p_round` の全試合で名前が `v_old` の枠すべて。`ALL`＝全試合で名前が `v_old` の枠すべて。ラウンド・コート・位置の昇順で集め、**更新の前に**取得する（取り消しの元データ）。
- **衝突判定（`FROM_ROUND`・`ALL` のみ。`SLOT` は行わない＝従来どおり警告のみで保存）**: 「対象のラウンド」＝変更する枠のあるラウンドの集合。
  1. 新しい名前 `p_name` が、対象のラウンドのどれかで、**変更する枠以外**のいずれかの枠に入っている → `{"ok": false, "code": "NAME_ALREADY_IN_ROUND", "name": p_name, "rounds": [該当ラウンドの昇順]}`
  2. （1が無ければ）名簿に `p_name` があり `absent_from_round` が対象のラウンドのどれか以下 → `{"ok": false, "code": "NAME_ABSENT_IN_ROUND", "name": p_name, "rounds": [該当ラウンドの昇順]}`
  - 付加情報（`name`・`rounds`）は戻りの最上位に置く（`COURT_IN_USE` の `highest_used_court` と同じ流儀）。
- **名簿の計画**: 現在の名簿を `team` 昇順→`position` 昇順に並べ、0始まりの通し番号 `i` を持つ配列にする（人数 `v_count`）。
  - 追加するか: `v_count > 0` かつ `p_name` が名簿に無い → 末尾へ追加。**名簿が空（`v_count = 0`）のときは追加しない**（旧名簿＝「未登録」の扱いを壊さないため。空の名簿に1人だけ入ると、他の全員が「名簿にない名前」になり休憩者の算出が壊れる。AI判断。D-C02）。
  - 旧名の扱い: `FROM_ROUND` で旧名が名簿にあれば、その `absent_from_round = least(coalesce(更新前, p_round), p_round)`（既存の OPEN 伝播と同じ）。`ALL` で旧名が名簿にあれば、名簿から除外する（その人の欠席の記録も一緒に消える）。`SLOT` は旧名に触れない。
  - 除外後の人数 + 追加の人数 `> 100` → `{"ok": false, "code": "ROSTER_FULL", "max": 100}`（書き込み前。試合表も名簿も変えない。`ALL` で除外してから追加する場合は、除外後の人数で数える）。
- **書き込み（衝突・上限の判定を通ったときだけ。1トランザクション）**: (a) `matches` の該当の枠を `p_name` に更新（`SLOT` は起点の1枠。それ以外は対象の行の `v_old` と等しい枠。別の名前の枠・OPEN の枠は変えない） → (b) 名簿に変更があるとき（追加・除外・欠席の記録のいずれか）、計画した並びを `private.rewrite_roster` で再配置 → (c) `private.touch_event(p_event_id, true)`。
- **戻り（成功）**: `{"ok": true, "name": v_old, "new_name": p_name, "scope": 有効な範囲, "slots": [{"round", "court", "position"}…（昇順。起点を含む）], "previous_absent_from_round": 旧名の更新前の欠席の開始ラウンド（名簿に無い・欠席でなければ null）, "roster_added": 名簿に追加したか, "roster_removed_index": 旧名を除外したときの通し番号 i（除外しなければ null）, "absent_recorded": 旧名の欠席の記録を書いたか（`FROM_ROUND` で旧名が名簿にあるとき真）}`。変更なしの戻りでは `absent_recorded` も false。

### 1.3 `admin_restore_rename_member` の仕様（W15）
- **引数**: `p_old_name`・`p_new_name`（player 規則。同じ値は `VALIDATION`）、`p_slots`（`[{round, court, position}]`・0〜720件。`admin_restore_open_slots` と同じ形式検査）、`p_scope`（3値）、`p_previous_absent_from_round`（NULL または 1〜30）、`p_roster_added`（NULL 不可）、`p_roster_removed_index`（NULL または 0〜99）。形式違反は `VALIDATION`（`field`: `oldName`・`newName`・`slots`・`scope`・`previousAbsentFromRound`・`rosterAdded`・`rosterRemovedIndex`。名前の指摘コードは `name_issue`、それ以外は `INVALID_FORMAT`/`OUT_OF_RANGE`）。判定順は PIN → イベント不存在 → 検証 → 書き込み（検証は書き込みの前に終える）。
- **枠の戻し**: `p_slots` の各枠を（ロックして）調べ、現在の名前が `p_new_name` なら `p_old_name` へ戻して restored、すでに `p_old_name` なら restored（冪等）、それ以外（別の名前・OPEN・試合なし）は変更せず skipped。「他の操作で別の名前に変わった枠は戻さず件数に数える」（`admin_restore_open_slots` と同じ規則）。
- **名簿の戻し（枠の戻しの後。1つの並びを作って最後に1回だけ再配置）**:
  1. `p_roster_added` が真で、`p_new_name` が名簿にあり、**全試合のどの枠にも `p_new_name` が残っていない**なら、名簿から外す（別の操作で `p_new_name` を使い始めていたら外さない）。
  2. `p_roster_removed_index` が NULL でなく、`p_old_name` が名簿に無いなら、`min(p_roster_removed_index, その時点の人数)` の位置へ挿入する（欠席の記録は `p_previous_absent_from_round`）。その時点の人数が100なら挿入せず `roster_restored = false`（取り消しは失敗にしない。5秒以内に他の操作で名簿が埋まった稀な場合）。すでに名簿にあれば何もしない（冪等・他の操作を尊重）。
  3. `p_scope = 'FROM_ROUND'` で `p_roster_removed_index` が NULL かつ `p_old_name` が名簿にあれば、`absent_from_round = p_previous_absent_from_round` に戻す（NULL なら記録を消す）。`SLOT` と `ALL` は欠席の記録を触らない（`ALL` は再挿入のときに `p_previous_absent_from_round` で復元済み）。
  4. 並びに変更があったときだけ `private.rewrite_roster` で再配置する。
- **戻り**: 成功 `{"ok": true, "restored_count": int, "skipped_count": int, "roster_restored": boolean}`。`roster_restored` は名簿を計画どおり戻せたか（戻す必要がなければ真）。成功では `touch_event(p_event_id, true)`。
- **冪等性**: 再送しても、枠は「すでに旧名」で restored に数え、名簿は「新しい名前は既に外れている／旧名は既にある」で変化しない。

## 2. 名簿の詰め方と元の位置への戻し方（フェーズ1の懸念1の確定）

| 項目 | before | after（決定） | 理由 |
|---|---|---|---|
| 名簿の追加 | 名前変更では名簿に触れない（`admin_rename_slot`） | 末尾へ追加（通し番号 = 人数）。人数が100なら `ROSTER_FULL` | REQ-C-001・AC-003 |
| 名簿の除外（`ALL`） | 名簿から外す操作が無い | 除外した名前の**通し番号 i**（team 昇順→position 昇順の0始まりの順位）を `roster_removed_index` で返す。残りは並びを保ったまま詰め、`team = 1 + i/50`・`position = i%50` で全行を再配置する | 取込（`admin_import_match_table`）と同じ保存方式を保つ。position の隙間を残さない |
| 再配置の方法 | — | `UPDATE` で1つずつずらさず、**全削除→並びどおりに再挿入**（`private.rewrite_roster`） | 主キー `(event_id, team, position)` は遅延できず、1文の `UPDATE` で行の処理順によって一時的な重複で失敗しうるため。既存の `admin_import_match_table` と同じ方法 |
| 取り消しで元の位置へ戻す | — | `admin_restore_rename_member` が `min(roster_removed_index, 現在の人数)` の位置へ挿入し、同じ方法で再配置。欠席の記録も `p_previous_absent_from_round` で戻す | RPC の戻り値に元の位置を含める方式（決定）。クライアントは戻り値をそのまま取り消しの引数に渡す |
| 旧形式（team1 が50名未満で team2 が始まる）の名簿 | 並びは team→position の順位で定義される | 通し番号は順位で数える。再配置すると `i < 50` が team 1、それ以上が team 2 に正規化される | `get_snapshot` の `members` は team→position の順で返るため、見かけの並びは変わらない |
| 名簿が空 | 照合しない（未登録扱い） | 追加しない・除外しない・欠席の記録もしない（枠の変更のみ）。結果の `roster_added` は偽 | D-C02。クライアントは警告も出さない（`findRenameWarnings` の既存規則と一致） |

## 3. pgTAP の更新と新規（フェーズ1の懸念4の確定）

既存の関数件数・計画数に影響する箇所を全件追跡した結果（Phase 1 は 01 のみ想定。**04・06 が追加で影響**）:

| ファイル | before | after | 内容 |
|---|---|---|---|
| `01_rls_and_grants.test.sql` | `plan(140)`。(5)に新RPC3本の権限・PUBLIC・private補助2本の検査 | `plan(150)` | 新RPC2本×(anon, authenticated)の `function_privs_are` で +4、PUBLIC 非付与の `ok` で +2、`private.rewrite_roster` の `function_privs_are`（anon, authenticated）で +2、anon・authenticated から呼ぶと 42501 の `throws_ok` で +2。計 +10。(5)の見出しコメントに「変更WF 202612042124 のマイグレーション9」を追記 |
| `04_rpc_admin_event_and_settings.test.sql` | `plan(148)`。実行権限の検査は13関数×2ロール。`admin_*` の件数 `13::bigint`（「旧10本＋新3本」） | `plan(152)`。15関数×2ロール（+4）。件数 `15::bigint`（「旧10本＋新5本」） | 新RPC2本が `admin_*` として DB に増えるため。件数の期待値の更新を忘れると既存の試験が失敗する |
| `06_atomicity_and_idempotency.test.sql` | `plan(64)`。ロック順の検査（`matches`・`cmp_ok`）が11関数を列挙 | `plan(68)`。列挙に `admin_rename_member`・`admin_restore_rename_member` を追加（2検査×2関数 = +4） | 新RPCがイベント行ロックと PIN 検証の順序の規約に従うことを機械的に確認する。**新RPCは `for update` を `check_pin` の後に1か所目として書く** |
| `02`・`03`・`05`・`07` | — | 変更なし | 02 は `private.check_pin` 等の権限のみ、03 は `get_snapshot`、05・07 は旧RPC・新RPC3本の動作で、今回の追加の影響を受けない |
| `08_rpc_rename_member.test.sql`（新規） | — | `plan(103)`（作成時に libpg-query で構文解析して assertion を数えた確定値。目安80〜100を3件超えたのは、共通ケース表 C1〜C18 と取り消しの検証を分けて書いたため。design-sync DS-5） | 下の観点 |

実行は PENDING-001（ローカル Supabase が無い）のため作成とレビューまで。`scripts/run-db-tests.mjs` は `*.test.sql` を名前順に自動で拾うため、スクリプトの変更は不要。

### 08 の試験観点（実DB。許可と拒否の両方）
※ 観点4〜9・11 の入力と期待値は、`tests/domain/match-table/rename-plan.test.ts`（TS）と**同じケース番号・同じ期待値**の共通ケース表で検証する（`RenamePlan` と RPC の規則の乖離を防ぐ。domain-application.md A）。
1. 定義: `has_function`（`admin_rename_member`・`admin_restore_rename_member`）、`private.rewrite_roster` の存在。
2. 認可: 誤PIN・ロック中・PIN なしで書かない（状態の指紋が変わらない）。存在しないイベントは `NOT_FOUND`。`anon` から呼べる／`private.rewrite_roster` は呼べない。
3. 検証: `p_scope` が不正・位置が範囲外・名前が空/OPEN/長すぎる/区切り文字 → `VALIDATION`、何も変わらない。枠が無い → `NOT_FOUND`。
4. `SLOT`: 起点の1枠だけが変わる。ほかの旧名の枠・旧名の名簿・欠席の記録は変わらない。新しい名前が名簿の末尾に入る。すでに名簿にある名前なら名簿の人数・順序が変わらない。同じラウンドの同名・欠席の名前でも保存できる（警告はクライアント）。
5. `FROM_ROUND`: 起点のラウンド以降だけ変わる（前のラウンドは旧名のまま）。旧名の `absent_from_round = least(…)`（既存の欠席の記録があれば早い方を保つ）。新しい名前が名簿の末尾に入る。
6. `ALL`: すべてのラウンドが変わる。旧名が名簿から外れ、残りが詰まり、`team`・`position` が連続し一意。`roster_removed_index` が除外前の順位と一致。新しい名前が末尾に入る。`get_snapshot` の `members`・`absent` と一致。
7. 拒否: `FROM_ROUND`・`ALL` で新しい名前が対象のラウンドの別の枠にいる → `NAME_ALREADY_IN_ROUND`（`rounds` が昇順）。新しい名前が対象のラウンドで欠席 → `NAME_ABSENT_IN_ROUND`。名簿100名で新しい名前が名簿に無い → `ROSTER_FULL`（`SLOT` でも）。`ALL` で旧名を除外して100名に収まる場合は成功。いずれの拒否も試合表・名簿・欠席・revision が変わらない。
8. 変更なし・冪等: 新しい名前が旧名と同じ／同じ引数の再送 → `ok: true`・`name: null`・`slots: []`・revision 不変。
9. 名簿が空: 名簿に追加せず枠だけ変わる（`roster_added: false`）。
10. 取り消し（`admin_restore_rename_member`）: 戻り値をそのまま渡して往復（`SLOT`・`FROM_ROUND`・`ALL` の各範囲で、枠・名簿・欠席が変更前と同一）。`ALL` は旧名が元の位置へ戻る（`roster_removed_index`）。別の名前に変わった枠は戻さず `skipped_count`。取り消し前に新しい名前が別の枠で使われていれば名簿から外さない。名簿が100名で旧名を戻せないときは `roster_restored: false`（枠は戻る）。再送しても結果が変わらない。
11. 原子性: 名簿の挿入が途中で失敗（06 と同じ BEFORE トリガー方式で `name = 'FAIL'` を拒否）しても、枠の変更も名簿も取り消される。
12. 直列化: 06 の検査（ロック順）に追加。
13. 他イベントの名簿・試合表は変わらない（指紋）。`get_snapshot` の応答の形は変わらない。

## 4. 本番適用（リリース作業。タスクリストの末尾の別枠）
バックアップ → `supabase db push`（既存8本は適用済みのため新しい1本だけが適用される）→ PIN を使わない範囲の確認（新RPCが PIN なしで拒否される・anon がテーブルを直接書けない・`get_snapshot` の互換）→ フロントの公開（DB 先 → フロントの順。infra-interface-design.md 2.3）。**実装タスクではなく、オーケストレータが行う。** `scripts/smoke-prod-rpc.mjs`（PIN 付き）は今回実行しない（ユーザー決定）。
