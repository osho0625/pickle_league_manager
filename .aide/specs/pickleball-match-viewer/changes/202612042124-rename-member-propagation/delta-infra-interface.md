# 差分設計（インフラIF・delta モード）: infra-interface-design.md ・ function-spec-supabase-schema-and-rpc.md

> 設計系共通スキル infra-interface-design（delta モード）の出力。infra-interface-design.md（540行）は 1章（24〜178行）を全行読み、他の章は見出しのみ（R-7: 範囲読み）。function-spec-supabase-schema-and-rpc.md（128行）は全行読んだ。object-design-*.md との整合: delta-object-design.md と一致。影響範囲外のインターフェース（W1〜W13・R1〜R3）は変更しない。詳細: [delta-design-db-rpc.md](./delta-design-db-rpc.md)。

| 箇所 | before | after |
|---|---|---|
| 1.1 エンドポイント一覧 | W1〜W13 | W14 `admin_rename_member(p_pin, p_event_id, p_round, p_court, p_position, p_name, p_scope)`・W15 `admin_restore_rename_member(p_pin, p_event_id, p_old_name, p_new_name, p_slots, p_scope, p_previous_absent_from_round, p_roster_added, p_roster_removed_index)` を追加（呼び出す側: `renameMember`・`restoreRenameMember`）。W8（`admin_rename_slot`）の備考に「新しいフロントは呼ばない。旧フロント互換のため残置（変更WF 202612042124）」 |
| 1.1 書き込みの数 | 「書き込みは W1〜W13 のみ」 | 「W1〜W15 のみ」 |
| 1.1 共通規約（冪等性） | W12・W13 の記述まで | W14: 起点がすでに新しい名前（または旧名＝新しい名前）なら変更なしで成功（状態は冪等・戻り値は初回と同じにならない。結果不明のときは再送せず再読み込み）。W15: 枠がすでに旧名なら復元済みとして成功し、名簿の戻しも再送で変わらない |
| 1.1 共通規約（直列化・revision） | W2を除く…W11〜W13 | W11〜W15。W14・W15 は成功で `touch_event(true)`。変更なしの W14 は revision を進めない |
| 1.1 UIイベント対応表 | A-EDIT 名前変更/OPEN化/休憩者割当/Undo → W8/W12/W10・W13 | 名前変更 → **W14**（W8 は呼ばない）。名前変更の Undo → W15。`MatchTableEditService.renameSlot/planRename`、`RestoreRenameOperation` |
| 1.2 リクエスト/レスポンス | W11〜W13・W10再定義 | **W14**・**W15** の節を追加（delta-design-db-rpc.md 1.2・1.3 と同一内容。失敗: `VALIDATION`〔`scope`・`position`・`name` ほか〕・`NOT_FOUND`・`NAME_ALREADY_IN_ROUND`〔`name`・`rounds`〕・`NAME_ABSENT_IN_ROUND`〔同〕・`ROSTER_FULL`〔`max`〕） |
| 1.3 失敗コード表 | 8行（`PIN_INVALID`〜`ROUND_OUT_OF_RANGE`） | 3行追加: `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL` → `Conflict`（専用文言。最新を再取得） |
| 2.1 `roster_members` | 「…team…position…absent_from_round」 | 変更なし（列・制約なし）。注記: 名簿の再配置は全削除→再挿入 |
| 2.3 マイグレーション方針 | 8本（`20261202100100` まで） | 9本目 `20261204220000_rpc_rename_member.sql`。適用順序（DB先→フロント）は不変。既存8本は編集しない |
| 2.5 `get_snapshot` 契約 | roster: team1・team2・members・absent | **変更なし**（応答の形・`api_version` 不変） |
| 4.2 データマッピング（Event ↔ roster_members） | 取込で `members` の i 番目を `team=1+i/50`・`position=i%50` | 名前の変更でも同じ方式で再配置（`private.rewrite_roster`）。旧RPC `admin_replace_roster` の形（team別）は不変 |
| function-spec 関数一覧 | #1〜#20 | #21 `private.rewrite_roster`・#22 `public.admin_rename_member`・#23 `public.admin_restore_rename_member` を追加。運営RPCの表に2行 |
| function-spec 共通規約（失敗コード） | `PIN_INVALID`…`ROUND_OUT_OF_RANGE` | 3コード（付加情報 `name`・`rounds`・`max` は戻りの最上位）を追記 |
