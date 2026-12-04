# 対応方針書

## 方針概要

- **対応方針**: 両方（追加で対応する部分が中心。既存の名前変更の保存先と流れの切替が既存変更）
  - 追加: DBの新しい運営RPC（範囲を指定した名前変更・その取り消し）、ドメインの計画オブジェクト、取り消し操作、範囲選択のダイアログ（DLG-9）
  - 既存変更: `MatchTableEditService.renameSlot` と `handler-actions.ts` の `renameSlot`（保存の流れ）を、新しい範囲指定の流れに切り替える（「この枠だけ」・同名が他に無い場合もこの流れを通す。名簿への自動追加と取り消しを全パターンで揃えるため）
- **OCP検討結果**: 既存変更が必要（名前変更の保存先を新RPCへ切り替える）。ただし変更の大半は追加で実現し、既存のRPC・マイグレーション・`get_snapshot`・`OpenPropagationPlan`・`RestoreOpenSlotsOperation` は変更しない

## 関連箇所

### 変更対象
| ファイル | クラス/メソッド | 変更内容 |
|---|---|---|
| src/application/admin/match-table-edit-service.ts | `MatchTableEditService.renameSlot`・`EditOutcome`・`EditWarning` | 保存先を新しい範囲指定の処理に切り替える。範囲の選択に必要な「同名の他の枠の件数」を返す問い合わせを追加。結果に名簿への追加・欠席の記録・取り消しの有無を含める |
| src/application/admin/ports/admin-command-gateway.ts | `AdminCommandGateway`（インターフェース） | 範囲指定の名前変更と取り消しの2操作・結果型を追加（既存の `renameSlot` は残す） |
| src/infrastructure/admin/supabase-admin-command-gateway.ts | `SupabaseAdminCommandGateway` | 新RPC2本の呼び出しと戻りの変換を追加 |
| src/infrastructure/admin/admin-rpc-result-mapper.ts | `KNOWN_CODES` | 新しい失敗コード（重複・欠席・名簿が上限）を追加する場合に足す |
| src/application/admin/admin-operation-error.ts・authorized-command-executor.ts | 失敗コードの分類 | 新しい失敗コードの分類先（競合として扱う）を追加する場合に足す |
| src/presentation/admin/handler-actions.ts | `renameSlot`・`rosterWarningOf` | 保存で範囲選択が必要なら DLG-9 を開く／不要なら直接保存。保存後の通知・取り消しトースト。DLG-5 の名簿外の警告文言を「名簿に加わります」の趣旨に改める |
| src/presentation/admin/handler-dispatch.ts | `confirmDialog`・`dispatchSessionAndEditAction` | DLG-9 の確定と、範囲の選択（`data-action`）の振り分けを追加 |
| src/presentation/admin/render-dialog.ts | `DialogProps`・`renderDialog` | DLG-9 の種別と描画を追加 |
| src/presentation/admin/ui-state.ts | `DialogContext` | 範囲選択ダイアログ用の種別を追加 |
| src/presentation/admin/messages.ts | `messageOfOperationError` ほか | 新しい失敗の日本語メッセージ（「R5 にはすでに佐々木さんがいます」など）を追加 |
| supabase/tests/database/01_rls_and_grants.test.sql | 実行権限の検査 | 新RPCの権限の検査を追加する場合のみ（計画数の更新を伴う） |
| src/presentation/styles/admin.css | DLG-9 の見た目 | 既存の部品（`.btn`・`.two`・`.name-grid`）で足りない場合だけ最小限を追加する（足りれば変更しない） |
| src/presentation/admin/main.ts・render-admin-app.ts | 部品の組み立て・ダイアログの表示経路 | `MatchTableEditService` のコンストラクタ引数を増やさない方針のため、変更なしの見込み（差分設計で確認する） |

### 変更しないもの（影響分析の「条件付き」の扱い）
| ファイル | 扱い | 理由 |
|---|---|---|
| mockups/admin-edit.html | 更新しない | 使い捨ての設計確認用モック（program-structure.md 第8章）。画面仕様の正は gui-design.md（差分設計で DLG-9 を追記する） |
| scripts/smoke-prod-rpc.mjs・tests/scripts/smoke-prod-rpc.test.ts | 更新しない | PIN 付きの本番スモークは今回行わない（ユーザー決定）。運営操作の確認は公開後にユーザーがスマホで行う |
| src/infrastructure/admin/admin-rpc-payload-serializer.ts | 更新しない見込み | 新RPCの引数は数値・文字列のみで、整形用の関数は不要。取り消しの引数は枠の配列（既存の `slotRefPayload` 相当をゲートウェイ内で整形する） |
| src/infrastructure/supabase/snapshot-mapper.ts・viewer 側のファイル | 更新しない | `get_snapshot` の応答の形を変えない。表示の変化は名簿・欠席の結果として現れる |

### 新規追加
| ファイル | クラス/メソッド | 追加内容 |
|---|---|---|
| supabase/migrations/<新しい日時>_rpc_rename_member.sql | `public.admin_rename_member`（範囲指定の名前変更）・`public.admin_restore_rename_member`（取り消し）と補助関数 | 新RPC。PIN検査・イベント行のロック・1トランザクション・書き込み後の `touch_event`。名簿への追加・除外・欠席の記録・重複と欠席の拒否・名簿100名の検査を同じトランザクションで行う。テーブル・列の変更なし |
| supabase/tests/database/08_rpc_rename_member.test.sql | pgTAP | 新RPCの試験（実行は PENDING-001 で保留） |
| src/domain/match-table/rename-plan.ts | `RenamePlan`（値オブジェクト） | 起点の枠・新しい名前・範囲（この枠だけ／このラウンド以降／すべて）から、変更される枠・名簿への追加・除外・欠席の記録・拒否の理由（重複・欠席のラウンド）を求める。`OpenPropagationPlan` と同じ形（画面の確認・件数・試験の期待値に使い、保存と結果の正は DB の RPC の戻り値） |
| src/application/admin/undo/restore-rename-operation.ts | `RestoreRenameOperation` | 名前変更の取り消し（`UndoableOperation`。5秒）。枠・名簿・欠席の記録を RPC の戻り値から戻す |
| src/presentation/admin/handler-rename.ts | 範囲選択ダイアログの確定・通知（関数） | `handler-actions.ts`（既に386行）をこれ以上大きくしないため、名前変更の範囲選択に関する操作を新しいファイルに置く。ファイルの追加のみで既存を大きく書き換えない |
| tests/domain/match-table/rename-plan.test.ts ほか | 試験 | 計画・取り消し操作・サービス・ダイアログ・ハンドラ・ゲートウェイの試験（既存の試験は「この枠だけ」の従来動作を維持して残す） |

## 変更方針の詳細

### 範囲選択の判断を、ドメインの計画オブジェクトに集める
- **方針**: `RenamePlan.of(table, roster, origin, newName, scope)` が、変更される枠（範囲ごと）、同名の他の枠の件数（N: 起点のラウンド以降〔起点を含む〕、M: すべて〔起点を含む〕）、新しい名前が名簿に加わるか、旧名が名簿から外れるか・欠席になるか、拒否の理由（新しい名前が対象ラウンドで別の枠に入っている／欠席として記録されている。ラウンドの一覧つき）を返す。画面は N・M の件数で確認ダイアログを出し分け、サービスは拒否を RPC を出す前に検出する。DB の RPC も同じ規則で再検査する（二重防御。他の端末が先に変更した場合は DB の判定が正）
- **理由**: `OpenPropagationPlan` の前例に合わせ、規則を1か所にまとめて単体試験できるようにするため。新しい範囲が増えたとき（例: 特定のコートだけ）は計画の追加で対応でき、画面の条件分岐を増やさない（OCP）

### DBは新しいRPC2本で原子的に行い、旧RPCは残す
- **方針**: `admin_rename_member(p_pin, p_event_id, p_round, p_court, p_position, p_name, p_scope)` を追加する。p_scope は `SLOT`・`FROM_ROUND`・`ALL`。戻り値に、変更した枠（ラウンド・コート・位置）、旧名、旧名の変更前の欠席記録、新しい名前を名簿へ加えたか、旧名を名簿から外した場合の元の位置を含め、取り消しの元データにする。`admin_restore_rename_member` は、枠の名前を戻す（「他の操作で別の名前に変わった枠は戻さず件数に数える」＝既存の `admin_restore_open_slots` と同じ規則）、新しい名前を（加えたときだけ）名簿から外す、旧名を名簿の元の位置へ戻す、欠席の記録を戻す。既存の `admin_rename_slot` は残す（旧版の画面との互換）
- **理由**: 要求（REQ-C-006）。枠・名簿・欠席の変更を1回で行わないと、途中で失敗したときに「名簿だけ変わった」状態になる。名簿の位置（先頭50名を team 1、以降を team 2。position 0〜49）の扱いは、既存の取込と同じ規則をSQL内に閉じ込める。「新しい名前の名簿への追加」は末尾への追加とし、旧名の除外後は番号の隙間を詰めて（取り消し時に元の位置へ入れ直して）一意制約（event_id・team・position）を壊さない。詳細は差分設計で確定する

### 「この枠だけ」・確認なしの変更も新しい流れを通す
- **方針**: 範囲に関わらず、名前の変更はすべて新RPCで保存する（SLOT 範囲では旧名の名簿・欠席は変えず、新しい名前の名簿への追加と枠の変更のみ）。取り消しも全範囲で登録する（5秒）。保存の前に、同名の枠が他にもある場合だけ DLG-9 を挟む（件数つきの3択）。同名が他に無い場合と、新しい名前が旧名と同じ場合（変更なし。RPCを出さない）は確認なし
- **理由**: ユーザー確認結果1（新しい名前は名簿へ自動で入る）を全パターンに適用し、名簿への追加を取り消せるようにするため（要件の D-C01）。SLOT の旧RPC `admin_rename_slot` を使い続けると、名簿へ追加できず取り消しもできない

### 拒否は「何も変えず、ラウンドを示す」
- **方針**: 範囲が FROM_ROUND・ALL のとき、新しい名前が対象ラウンドの別の枠に入っている、または対象ラウンドで欠席として記録されているなら、RPC は何も書かず失敗コード（重複・欠席。ラウンドの一覧つき）を返す。画面は「R5 にはすでに佐々木さんがいます」の形で、先頭のラウンドと件数が分かる文言を通知欄に出す。SLOT 範囲は従来どおり警告のみ（保存は成功）。名簿が100名で新しい名前を足せない場合も何も書かず、名簿が上限である旨を知らせる
- **理由**: REQ-C-004（部分的な変更をしない）。既存の `GatewayErrorCode` と `messageOfOperationError` の仕組みに乗せ、新しいエラー経路を作らない

### ダイアログは新しい種別 DLG-9 を追加し、既存のダイアログは動かさない
- **方針**: DLG-9「どこまで変更しますか」は、旧名・新しい名前・3つの選択肢（この枠だけ／このラウンド以降の{旧名}（N件）／すべてのラウンドの{旧名}（M件））・キャンセルを持つ。「このラウンド以降」「すべて」では、旧名が欠席になる／名簿から外れる旨を選択肢の下に1行で示す。DLG-5 は入力欄・名簿候補を維持し、保存で同名の他の枠があるときだけ DLG-9 へ進む。ハンドラとダイアログの `switch` は網羅のため型検査で漏れを検出できる
- **理由**: 選択のたびに操作を選ぶ要望（確認結果2）。取り消しの安全装置（元に戻す）を5秒間のトーストに揃える

### 取り消しは既存の UndoRegistry（1件保持）に載せる
- **方針**: `RestoreRenameOperation`（label「名前の変更」・5000ms）を `UndoableOperation` として追加する。取り消しの結果で戻せない枠があるときの通知は、既存の `undoSkipped` の仕組みを共有する
- **理由**: 既存の契約（`UndoableOperation`）を変えずに拡張できる（OCP）。UndoRegistry は1件のみ保持のため、名前変更の直後に別の取り消し可能な操作を行うと取り消せなくなる（既存の規則）

### 実装と試験・公開の方針
- 本番DBへの新マイグレーションの適用は、ユーザー承認済みの手順（`supabase db push` 相当。DB先→フロントの順）。本番の確認は PIN を使わない範囲（新RPCが PIN なしで拒否される・anon がテーブルを直接書けない・`get_snapshot` の互換）のみ。`smoke-prod-rpc.mjs` の PIN 付き確認は今回行わない
- ローカル Supabase での `test:db`・`test:integration` は今回も実行できない（PENDING-001）。新しい試験は書き、実行できなかった範囲を pending-issues.md に追記する

### 注記の記載

対応方針で示す変更箇所は、１次検討結果である。その後の影響範囲調査等により、
その範囲が変更することは当然許容される

## リファクタリング検討結果
- **検討結果**: 不要
- **理由**: 変更の大半が追加（新RPC・新しいドメインのクラス・新しい取り消し操作・新しいダイアログ・新しいハンドラのファイル）で、既存クラスの条件分岐を増やさない。`handler-actions.ts` は既に200行を超えているが、新しい処理は新しいファイル（`handler-rename.ts`）に置くため悪化させない。ダイアログの種別を `switch` で網羅する構造は、種別の追加で型検査が漏れを検出する設計であり、今回の追加にとって扱いやすい。ユーザーへの提案は不要と判断した（AI判断）
