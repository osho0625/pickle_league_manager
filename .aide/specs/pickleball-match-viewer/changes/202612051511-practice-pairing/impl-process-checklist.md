> 復元版（2026-12-06）: 原本は原因不明で消失（2026-12-06 16:35 頃以降。消失時 351,352 byte）。出所: 生成スクリプト gen.mjs・tasks-a/b/c.mjs（Step8 の生成物を再生成。Wave 構成表 W1〜W19 は既知の構成と一致を確認）に、Wave 1〜19 の記録更新スクリプトとその入力（book.ps1、pp_upd2.mjs＋pp_in_w6〜w10.json、drv11〜14.ps1・fix83.ps1・parent.ps1・pc14.ps1、upd2.mjs＋w15.json・w16.json、w17rec.ps1・w17rec2.ps1、w18-docs.mjs〔設計書・動作確認表を更新する部分を除く〕、d110_upd.ps1）を実行順に再適用した。.aide/tmp/fs-change-phase2-report.txt の Step10 の記録と照合済み。
> 推定を含む箇所: (1) 親タスク完了チェック行 44 件を末尾の節にまとめた（原本では一部がサブタスク行の直後・節の末尾など別の位置にあった可能性がある）。Wave 1〜5 の14件の文面は推定（行末に明記）。(2) 結果欄は更新スクリプトに入力した文面の再適用で、原本と同一とは限らない（個別に手で直した行があった場合は反映されていない）。(3) 原本にあった個別の補足（表の外の注記など）は復元できていない。
# 工程チェック表
## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）
- ⏸ 保留 : 実行を保留（PENDING-001 の対象の `run_test` に付ける場合。作成とレビューは行う。実行は後日、ローカル Supabase のある環境で）
> 行キーはサブタスク ID 単位（サブタスクのない親タスクは親タスク ID）。親タスク完了チェック（`{親タスクID}::parent_check`）は、全サブタスクの全工程が ✅ done になった時点で実行時に追加生成する。
> 生成: delta-task-list.md から機械的に生成した（工程チェック表の行の生成ルール: 1工程1行、プログラムコードは5工程、非プログラム成果物は実装と設計準拠レビューだけ実工程）。

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001-1::implement | D-001-1 | public.practice_sessions のテーブル・索引・RLS・SELECT ポリシー・権限 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | supabase/migrations/20261205200000_practice_sessions.sql: テーブル practice_sessions・索引・RLS・SELECT ポリシー・権限（delta-design-db-rpc.md 2・3章） |
| D-001-1::write_test | D-001-1 | public.practice_sessions のテーブル・索引・RLS・SELECT ポリシー・権限 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 構造の45件（列・型・NOT NULL・主キー・索引・CHECK 8件）と 01 の (6) 前半 |
| D-001-1::run_test | D-001-1 | public.practice_sessions のテーブル・索引・RLS・SELECT ポリシー・権限 | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-1::spec_review | D-001-1 | public.practice_sessions のテーブル・索引・RLS・SELECT ポリシー・権限 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 表・索引・RLS・SELECT ポリシー・権限は delta-design-db-rpc.md 2・3章と一致 差分0件。importルール違反なし（SQL） |
| D-001-1::quality_review | D-001-1 | public.practice_sessions のテーブル・索引・RLS・SELECT ポリシー・権限 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-2::implement | D-001-2 | private.practice_payload_issue | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: private.practice_payload_issue（検査7項目。最初の1件を返す。plpgsql immutable・search_path 空） |
| D-001-2::write_test | D-001-2 | private.practice_payload_issue | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 C の不正入力 19件＋I（payload_issue が NULL） |
| D-001-2::run_test | D-001-2 | private.practice_payload_issue | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-2::spec_review | D-001-2 | private.practice_payload_issue | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 検査7項目（本体・schemaVersion・id・name・date・courtCount・members・rounds/matches/scores）と最初の1件を返す仕様に一致 差分0件。importルール違反なし（SQL） |
| D-001-2::quality_review | D-001-2 | private.practice_payload_issue | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-3::implement | D-001-3 | private.practice_member_name | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: private.practice_member_name（language sql stable） |
| D-001-3::write_test | D-001-3 | private.practice_member_name | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 I（practice_member_name の一致・不一致） |
| D-001-3::run_test | D-001-3 | private.practice_member_name | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-3::spec_review | D-001-3 | private.practice_member_name | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: members から id が一致する人の名前を返す（無ければ NULL）。language sql stable 差分0件。importルール違反なし（SQL） |
| D-001-3::quality_review | D-001-3 | private.practice_member_name | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-4::implement | D-001-4 | private.practice_score_records | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: private.practice_score_records（点数が両方入った試合だけ・名前が引けない試合は除く・0件は []） |
| D-001-4::write_test | D-001-4 | private.practice_score_records | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 C（score_records の値・片方だけ・名前が引けない）と I |
| D-001-4::run_test | D-001-4 | private.practice_score_records | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-4::spec_review | D-001-4 | private.practice_score_records | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 点数が両方入った試合だけを [名前A1,A2,B1,B2,点数A,点数B] で集める。0件は [] 差分0件。importルール違反なし（SQL） |
| D-001-4::quality_review | D-001-4 | private.practice_score_records | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-5::implement | D-001-5 | public.list_practice_sessions | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: public.list_practice_sessions（先頭200件・日付の新しい順・security invoker） |
| D-001-5::write_test | D-001-5 | public.list_practice_sessions | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 F（日付順・同日は更新順・項目の形・201件で200件・0件） |
| D-001-5::run_test | D-001-5 | public.list_practice_sessions | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-5::spec_review | D-001-5 | public.list_practice_sessions | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: security invoker・language sql stable・先頭200件・api_version 1 差分0件。importルール違反なし（SQL） |
| D-001-5::quality_review | D-001-5 | public.list_practice_sessions | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-6::implement | D-001-6 | public.get_practice_session | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: public.get_practice_session（なければ session が null） |
| D-001-6::write_test | D-001-6 | public.get_practice_session | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 F（本体・date・存在しない練習会は session が null） |
| D-001-6::run_test | D-001-6 | public.get_practice_session | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-6::spec_review | D-001-6 | public.get_practice_session | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: security invoker・なければ session が null 差分0件。importルール違反なし（SQL） |
| D-001-6::quality_review | D-001-6 | public.get_practice_session | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-7::implement | D-001-7 | public.get_practice_records | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: public.get_practice_records（score_records を連結） |
| D-001-7::write_test | D-001-7 | public.get_practice_records | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 F（記録の連結・削除後に除かれる） |
| D-001-7::run_test | D-001-7 | public.get_practice_records | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-7::spec_review | D-001-7 | public.get_practice_records | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: score_records を連結（api_version 1） 差分0件。importルール違反なし（SQL） |
| D-001-7::quality_review | D-001-7 | public.get_practice_records | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-8::implement | D-001-8 | public.admin_upload_practice_session | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: public.admin_upload_practice_session（判定順 PIN→NULL→本体の検査→advisory lock→件数→書き込み。upsert・created は xmax=0） |
| D-001-8::write_test | D-001-8 | public.admin_upload_practice_session | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 B（誤PIN・NULL・PIN未設定）・C（新規・上書き・冪等・不正入力・件数）・D（500件）・G（ロック共有）・H（PIN検証が先） |
| D-001-8::run_test | D-001-8 | public.admin_upload_practice_session | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-8::spec_review | D-001-8 | public.admin_upload_practice_session | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 判定順 PIN→NULL→本体の検査→advisory lock→件数→upsert。created は xmax=0。LIMIT_EXCEEDED は max 500 差分0件。importルール違反なし（SQL） |
| D-001-8::quality_review | D-001-8 | public.admin_upload_practice_session | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-9::implement | D-001-9 | public.admin_delete_practice_session | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: public.admin_delete_practice_session（冪等・deleted を返す） |
| D-001-9::write_test | D-001-9 | public.admin_delete_practice_session | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 09 E（削除・冪等・NULL）と B |
| D-001-9::run_test | D-001-9 | public.admin_delete_practice_session | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-9::spec_review | D-001-9 | public.admin_delete_practice_session | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: PIN→NULL→delete。すでに無いときも ok（deleted=false） 差分0件。importルール違反なし（SQL） |
| D-001-9::quality_review | D-001-9 | public.admin_delete_practice_session | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-001-10::implement | D-001-10 | 実行権限（revoke・grant） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 同ファイル: 実行権限（private 3本は revoke のみ、public 5本は anon・authenticated に grant） |
| D-001-10::write_test | D-001-10 | 実行権限（revoke・grant） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験は D-002（supabase/tests/database/09_rpc_practice_sessions.test.sql・136件）と D-003・D-004 で作成: 01 の (6) 後半（5関数の実行権限・PUBLIC 非付与・private 3本の拒否）と 04（admin_* 17関数） |
| D-001-10::run_test | D-001-10 | 実行権限（revoke・grant） | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-001-10::spec_review | D-001-10 | 実行権限（revoke・grant） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: public 5本は anon・authenticated に付与、private 3本は revoke のみ 差分0件。importルール違反なし（SQL） |
| D-001-10::quality_review | D-001-10 | 実行権限（revoke・grant） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。plpgsql の検査はすべて書き込みの前。SQL の規約（SECURITY DEFINER・search_path 空・private は revoke のみ）に一致 |
| D-002::implement | D-002 | pgTAP 09_rpc_practice_sessions | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | supabase/tests/database/09_rpc_practice_sessions.test.sql を新規作成（136件。plan と「[+N]」の合計・文の数を機械で突き合わせ一致） |
| D-002::write_test | D-002 | pgTAP 09_rpc_practice_sessions | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-002::run_test | D-002 | pgTAP 09_rpc_practice_sessions | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 09`（SUPABASE_TEST_DB_URL が必要） |
| D-002::spec_review | D-002 | pgTAP 09_rpc_practice_sessions | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-db-rpc.md 7章の観点（構造・許可と拒否・アップロード〔新規・上書き・不正入力・500件〕・削除・読み取り・PINロック共有 AC-100・PIN検証が先）をすべて網羅 差分0件。importルール違反なし（SQL） |
| D-002::quality_review | D-002 | pgTAP 09_rpc_practice_sessions | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。begin…rollback で完結。pg_temp の補助関数で重複を排除。plan 136 は機械で一致を確認（括弧・$$ の対応も機械検査） |
| D-003::implement | D-003 | pgTAP 01_rls_and_grants の更新 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | supabase/tests/database/01_rls_and_grants.test.sql に (6) を追加（45件。plan 150→195。冒頭コメントに履歴） |
| D-003::write_test | D-003 | pgTAP 01_rls_and_grants の更新 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-003::run_test | D-003 | pgTAP 01_rls_and_grants の更新 | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 01`（SUPABASE_TEST_DB_URL が必要） |
| D-003::spec_review | D-003 | pgTAP 01_rls_and_grants の更新 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-db-rpc.md 7章「01 の更新」（存在・RLS・ポリシー SELECT のみ・権限 SELECT のみ・書き込みの 42501・5関数の実行権限と PUBLIC 非付与・private 3本の拒否）を網羅 差分0件。importルール違反なし（SQL） |
| D-003::quality_review | D-003 | pgTAP 01_rls_and_grants の更新 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。既存の (1)〜(5) と同じ書き方。plan の内訳 45 件を数え直して一致 |
| D-004::implement | D-004 | pgTAP 04 の admin_* 件数と権限の更新 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | supabase/tests/database/04_rpc_admin_event_and_settings.test.sql: 権限の列挙に2関数（×2ロール＝4件）を追加、admin_* の件数 15→17、plan 152→156、冒頭コメントに履歴 |
| D-004::write_test | D-004 | pgTAP 04 の admin_* 件数と権限の更新 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-004::run_test | D-004 | pgTAP 04 の admin_* 件数と権限の更新 | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | ローカル Supabase（Docker）が使えないため実行できない（PENDING-001 と同じ理由で保留）。作成とレビューは実施済み。実行手順: 試験用 DB に `supabase db push` のうえ `npm run test:db -- 04`（SUPABASE_TEST_DB_URL が必要） |
| D-004::spec_review | D-004 | pgTAP 04 の admin_* 件数と権限の更新 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-db-rpc.md 7章「04 の更新」と一致。02・03・05〜08 は pg_proc を数えるのは 04 だけ（Grep で確認）のため変更なし 差分0件。importルール違反なし（SQL） |
| D-004::quality_review | D-004 | pgTAP 04 の admin_* 件数と権限の更新 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-005::implement | D-005 | formatLocalDate（現地の日付 YYYY-MM-DD） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/shared/format-date.ts（formatLocalDate。無効な日時は RangeError） |
| D-005::write_test | D-005 | formatLocalDate（現地の日付 YYYY-MM-DD） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/shared/format-date.test.ts（8件） |
| D-005::run_test | D-005 | formatLocalDate（現地の日付 YYYY-MM-DD） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave12: 8件パス（unit） |
| D-005::spec_review | D-005 | formatLocalDate（現地の日付 YYYY-MM-DD） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（現地の日付・ゼロ埋め・月/年の境目・AC-106）。import なし |
| D-005::quality_review | D-005 | formatLocalDate（現地の日付 YYYY-MM-DD） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（formatClock の既存の形に合わせた。約15行） |
| D-006::implement | D-006 | PracticeSessionId | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session-id.ts。typecheck・lint 0件 |
| D-006::write_test | D-006 | PracticeSessionId | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session-id.test.ts（8件） |
| D-006::run_test | D-006 | PracticeSessionId | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/practice-session-id.test.ts 8件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-006::spec_review | D-006 | PracticeSessionId | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-006::quality_review | D-006 | PracticeSessionId | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-007::implement | D-007 | PracticeSessionName | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session-name.ts。typecheck・lint 0件 |
| D-007::write_test | D-007 | PracticeSessionName | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session-name.test.ts（13件） |
| D-007::run_test | D-007 | PracticeSessionName | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/practice-session-name.test.ts 13件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-007::spec_review | D-007 | PracticeSessionName | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-007::quality_review | D-007 | PracticeSessionName | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-008::implement | D-008 | PracticeDate | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-date.ts。typecheck・lint 0件 |
| D-008::write_test | D-008 | PracticeDate | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-date.test.ts（21件） |
| D-008::run_test | D-008 | PracticeDate | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-date.test.ts 21件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-008::spec_review | D-008 | PracticeDate | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-008::quality_review | D-008 | PracticeDate | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-009::implement | D-009 | PracticeMemberName | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-member-name.ts。typecheck・lint 0件 |
| D-009::write_test | D-009 | PracticeMemberName | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-member-name.test.ts（12件） |
| D-009::run_test | D-009 | PracticeMemberName | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/practice-member-name.test.ts 12件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-009::spec_review | D-009 | PracticeMemberName | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-009::quality_review | D-009 | PracticeMemberName | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-010::implement | D-010 | MemberId | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/member-id.ts。typecheck・lint 0件 |
| D-010::write_test | D-010 | MemberId | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/member-id.test.ts（12件） |
| D-010::run_test | D-010 | MemberId | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/member-id.test.ts 12件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-010::spec_review | D-010 | MemberId | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-010::quality_review | D-010 | MemberId | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-011-1::implement | D-011-1 | effectiveGender | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/gender.ts。typecheck・lint 0件 |
| D-011-1::write_test | D-011-1 | effectiveGender | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/gender.test.ts（20件） |
| D-011-1::run_test | D-011-1 | effectiveGender | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/gender.test.ts 20件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-011-1::spec_review | D-011-1 | effectiveGender | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-011-1::quality_review | D-011-1 | effectiveGender | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-011-2::implement | D-011-2 | parseGenderToken | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/gender.ts。typecheck・lint 0件 |
| D-011-2::write_test | D-011-2 | parseGenderToken | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/gender.test.ts（20件） |
| D-011-2::run_test | D-011-2 | parseGenderToken | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/gender.test.ts 20件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-011-2::spec_review | D-011-2 | parseGenderToken | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-011-2::quality_review | D-011-2 | parseGenderToken | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-012::implement | D-012 | PairKind とペア種類の判定 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pair-kind.ts。typecheck・lint 0件 |
| D-012::write_test | D-012 | PairKind とペア種類の判定 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pair-kind.test.ts（11件） |
| D-012::run_test | D-012 | PairKind とペア種類の判定 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/pair-kind.test.ts 11件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-012::spec_review | D-012 | PairKind とペア種類の判定 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-012::quality_review | D-012 | PairKind とペア種類の判定 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-013::implement | D-013 | MatchupKind と対戦種類の判定 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/matchup-kind.ts。typecheck・lint 0件 / run_test初回: tsc型エラー1件（テンプレート文字列がMatchupKindに絞られない）→ SAME_KINDの表に修正し再実行PASS |
| D-013::write_test | D-013 | MatchupKind と対戦種類の判定 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/matchup-kind.test.ts（11件） |
| D-013::run_test | D-013 | MatchupKind と対戦種類の判定 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/matchup-kind.test.ts 11件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-013::spec_review | D-013 | MatchupKind と対戦種類の判定 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / run_test初回: tsc型エラー1件（テンプレート文字列がMatchupKindに絞られない）→ SAME_KINDの表に修正し再実行PASS |
| D-013::quality_review | D-013 | MatchupKind と対戦種類の判定 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / run_test初回: tsc型エラー1件（テンプレート文字列がMatchupKindに絞られない）→ SAME_KINDの表に修正し再実行PASS |
| D-014-1::implement | D-014-1 | ScoreValue（of・clamp）と MatchScore の生成（empty・of） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/match-score.ts。typecheck・lint 0件 |
| D-014-1::write_test | D-014-1 | ScoreValue（of・clamp）と MatchScore の生成（empty・of） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/match-score.test.ts（23件） |
| D-014-1::run_test | D-014-1 | ScoreValue（of・clamp）と MatchScore の生成（empty・of） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/match-score.test.ts 23件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-014-1::spec_review | D-014-1 | ScoreValue（of・clamp）と MatchScore の生成（empty・of） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-014-1::quality_review | D-014-1 | ScoreValue（of・clamp）と MatchScore の生成（empty・of） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-014-2::implement | D-014-2 | MatchScore.step | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/match-score.ts。typecheck・lint 0件 |
| D-014-2::write_test | D-014-2 | MatchScore.step | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/match-score.test.ts（23件） |
| D-014-2::run_test | D-014-2 | MatchScore.step | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/match-score.test.ts 23件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-014-2::spec_review | D-014-2 | MatchScore.step | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-014-2::quality_review | D-014-2 | MatchScore.step | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-014-3::implement | D-014-3 | MatchScore.isRecorded と hasAny | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/match-score.ts。typecheck・lint 0件 |
| D-014-3::write_test | D-014-3 | MatchScore.isRecorded と hasAny | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/match-score.test.ts（23件） |
| D-014-3::run_test | D-014-3 | MatchScore.isRecorded と hasAny | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/match-score.test.ts 23件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-014-3::spec_review | D-014-3 | MatchScore.isRecorded と hasAny | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-014-3::quality_review | D-014-3 | MatchScore.isRecorded と hasAny | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-014-4::implement | D-014-4 | MatchScore.winner | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/match-score.ts。typecheck・lint 0件 |
| D-014-4::write_test | D-014-4 | MatchScore.winner | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/match-score.test.ts（23件） |
| D-014-4::run_test | D-014-4 | MatchScore.winner | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave1: tests/domain/practice/match-score.test.ts 23件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-014-4::spec_review | D-014-4 | MatchScore.winner | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-014-4::quality_review | D-014-4 | MatchScore.winner | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-015::implement | D-015 | PracticeError と fromIssue | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-error.ts。typecheck・lint 0件 |
| D-015::write_test | D-015 | PracticeError と fromIssue | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-error.test.ts（5件） |
| D-015::run_test | D-015 | PracticeError と fromIssue | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-error.test.ts 5件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-015::spec_review | D-015 | PracticeError と fromIssue | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-015::quality_review | D-015 | PracticeError と fromIssue | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-016-1::implement | D-016-1 | PracticeMember.of | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-member.ts。typecheck・lint 0件 |
| D-016-1::write_test | D-016-1 | PracticeMember.of | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-member.test.ts（5件） |
| D-016-1::run_test | D-016-1 | PracticeMember.of | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-member.test.ts 5件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-016-1::spec_review | D-016-1 | PracticeMember.of | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-016-1::quality_review | D-016-1 | PracticeMember.of | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-016-2::implement | D-016-2 | withName | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-member.ts。typecheck・lint 0件 |
| D-016-2::write_test | D-016-2 | withName | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-member.test.ts（5件） |
| D-016-2::run_test | D-016-2 | withName | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-member.test.ts 5件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-016-2::spec_review | D-016-2 | withName | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-016-2::quality_review | D-016-2 | withName | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-016-3::implement | D-016-3 | withGender | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-member.ts。typecheck・lint 0件 |
| D-016-3::write_test | D-016-3 | withGender | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-member.test.ts（5件） |
| D-016-3::run_test | D-016-3 | withGender | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-member.test.ts 5件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-016-3::spec_review | D-016-3 | withGender | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-016-3::quality_review | D-016-3 | withGender | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-016-4::implement | D-016-4 | withActive | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-member.ts。typecheck・lint 0件 |
| D-016-4::write_test | D-016-4 | withActive | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-member.test.ts（5件） |
| D-016-4::run_test | D-016-4 | withActive | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-member.test.ts 5件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-016-4::spec_review | D-016-4 | withActive | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-016-4::quality_review | D-016-4 | withActive | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-017-1::implement | D-017-1 | empty・restore と参照（members・active・find・nameOf・activeCount） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-roster.ts。typecheck・lint 0件 |
| D-017-1::write_test | D-017-1 | empty・restore と参照（members・active・find・nameOf・activeCount） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-roster.test.ts（28件） |
| D-017-1::run_test | D-017-1 | empty・restore と参照（members・active・find・nameOf・activeCount） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/practice-roster.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-017-1::spec_review | D-017-1 | empty・restore と参照（members・active・find・nameOf・activeCount） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-017-1::quality_review | D-017-1 | empty・restore と参照（members・active・find・nameOf・activeCount） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-017-2::implement | D-017-2 | add | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-roster.ts。typecheck・lint 0件 |
| D-017-2::write_test | D-017-2 | add | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-roster.test.ts（28件） |
| D-017-2::run_test | D-017-2 | add | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/practice-roster.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-017-2::spec_review | D-017-2 | add | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-017-2::quality_review | D-017-2 | add | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-017-3::implement | D-017-3 | rename | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-roster.ts。typecheck・lint 0件 |
| D-017-3::write_test | D-017-3 | rename | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-roster.test.ts（28件） |
| D-017-3::run_test | D-017-3 | rename | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/practice-roster.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-017-3::spec_review | D-017-3 | rename | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-017-3::quality_review | D-017-3 | rename | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-017-4::implement | D-017-4 | changeGender | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-roster.ts。typecheck・lint 0件 |
| D-017-4::write_test | D-017-4 | changeGender | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-roster.test.ts（28件） |
| D-017-4::run_test | D-017-4 | changeGender | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/practice-roster.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-017-4::spec_review | D-017-4 | changeGender | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-017-4::quality_review | D-017-4 | changeGender | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-017-5::implement | D-017-5 | remove | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-roster.ts。typecheck・lint 0件 |
| D-017-5::write_test | D-017-5 | remove | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-roster.test.ts（28件） |
| D-017-5::run_test | D-017-5 | remove | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/practice-roster.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-017-5::spec_review | D-017-5 | remove | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-017-5::quality_review | D-017-5 | remove | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-018-1::implement | D-018-1 | parse | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/roster-csv-parser.ts。typecheck・lint 0件 |
| D-018-1::write_test | D-018-1 | parse | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/roster-csv-parser.test.ts（23件） |
| D-018-1::run_test | D-018-1 | parse | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave4: tests/domain/practice/roster-csv-parser.test.ts 23件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-018-1::spec_review | D-018-1 | parse | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-018-1::quality_review | D-018-1 | parse | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-019-1::implement | D-019-1 | allAllowed と isAllowed | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/matchup-rules.ts。typecheck・lint 0件 |
| D-019-1::write_test | D-019-1 | allAllowed と isAllowed | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/matchup-rules.test.ts（7件） |
| D-019-1::run_test | D-019-1 | allAllowed と isAllowed | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave4: tests/domain/practice/matchup-rules.test.ts 7件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-019-1::spec_review | D-019-1 | allAllowed と isAllowed | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-019-1::quality_review | D-019-1 | allAllowed と isAllowed | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-019-2::implement | D-019-2 | with | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/matchup-rules.ts。typecheck・lint 0件 |
| D-019-2::write_test | D-019-2 | with | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/matchup-rules.test.ts（7件） |
| D-019-2::run_test | D-019-2 | with | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave4: tests/domain/practice/matchup-rules.test.ts 7件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-019-2::spec_review | D-019-2 | with | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-019-2::quality_review | D-019-2 | with | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-019-3::implement | D-019-3 | restore と toRecord | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/matchup-rules.ts。typecheck・lint 0件 |
| D-019-3::write_test | D-019-3 | restore と toRecord | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/matchup-rules.test.ts（7件） |
| D-019-3::run_test | D-019-3 | restore と toRecord | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave4: tests/domain/practice/matchup-rules.test.ts 7件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-019-3::spec_review | D-019-3 | restore と toRecord | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-019-3::quality_review | D-019-3 | restore と toRecord | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-020-1::implement | D-020-1 | empty・restore と get・entries | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/member-settings.ts。typecheck・lint 0件 |
| D-020-1::write_test | D-020-1 | empty・restore と get・entries | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/member-settings.test.ts（28件） |
| D-020-1::run_test | D-020-1 | empty・restore と get・entries | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/member-settings.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-020-1::spec_review | D-020-1 | empty・restore と get・entries | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-020-1::quality_review | D-020-1 | empty・restore と get・entries | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-020-2::implement | D-020-2 | withPairKindAllowed | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/member-settings.ts。typecheck・lint 0件 |
| D-020-2::write_test | D-020-2 | withPairKindAllowed | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/member-settings.test.ts（28件） |
| D-020-2::run_test | D-020-2 | withPairKindAllowed | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/member-settings.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-020-2::spec_review | D-020-2 | withPairKindAllowed | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-020-2::quality_review | D-020-2 | withPairKindAllowed | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-020-3::implement | D-020-3 | withAvoidPair | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/member-settings.ts。typecheck・lint 0件 |
| D-020-3::write_test | D-020-3 | withAvoidPair | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/member-settings.test.ts（28件） |
| D-020-3::run_test | D-020-3 | withAvoidPair | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/member-settings.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-020-3::spec_review | D-020-3 | withAvoidPair | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-020-3::quality_review | D-020-3 | withAvoidPair | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-020-4::implement | D-020-4 | withAvoidOpponent | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/member-settings.ts。typecheck・lint 0件 |
| D-020-4::write_test | D-020-4 | withAvoidOpponent | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/member-settings.test.ts（28件） |
| D-020-4::run_test | D-020-4 | withAvoidOpponent | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/member-settings.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-020-4::spec_review | D-020-4 | withAvoidOpponent | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-020-4::quality_review | D-020-4 | withAvoidOpponent | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-020-5::implement | D-020-5 | withFixedPartner | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/member-settings.ts。typecheck・lint 0件 |
| D-020-5::write_test | D-020-5 | withFixedPartner | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/member-settings.test.ts（28件） |
| D-020-5::run_test | D-020-5 | withFixedPartner | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/member-settings.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-020-5::spec_review | D-020-5 | withFixedPartner | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-020-5::quality_review | D-020-5 | withFixedPartner | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-020-6::implement | D-020-6 | dropMember | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/member-settings.ts。typecheck・lint 0件 |
| D-020-6::write_test | D-020-6 | dropMember | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/member-settings.test.ts（28件） |
| D-020-6::run_test | D-020-6 | dropMember | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/member-settings.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-020-6::spec_review | D-020-6 | dropMember | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-020-6::quality_review | D-020-6 | dropMember | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-021-1::implement | D-021-1 | PracticeMatch.of と members・has | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-match.ts。typecheck・lint 0件 / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-021-1::write_test | D-021-1 | PracticeMatch.of と members・has | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-match.test.ts（16件） |
| D-021-1::run_test | D-021-1 | PracticeMatch.of と members・has | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-match.test.ts 16件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-021-1::spec_review | D-021-1 | PracticeMatch.of と members・has | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-021-1::quality_review | D-021-1 | PracticeMatch.of と members・has | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-021-2::implement | D-021-2 | withScore | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-match.ts。typecheck・lint 0件 / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-021-2::write_test | D-021-2 | withScore | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-match.test.ts（16件） |
| D-021-2::run_test | D-021-2 | withScore | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-match.test.ts 16件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-021-2::spec_review | D-021-2 | withScore | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-021-2::quality_review | D-021-2 | withScore | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-021-3::implement | D-021-3 | sameLineupAs | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-match.ts。typecheck・lint 0件 / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-021-3::write_test | D-021-3 | sameLineupAs | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-match.test.ts（16件） |
| D-021-3::run_test | D-021-3 | sameLineupAs | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave2: tests/domain/practice/practice-match.test.ts 16件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-021-3::spec_review | D-021-3 | sameLineupAs | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-021-3::quality_review | D-021-3 | sameLineupAs | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質/設計レビュー指摘R1（A・Bペア入れ替えの顔ぶれ判定の試験不足）を試験追加で修正し再レビューPASS |
| D-022-1::implement | D-022-1 | PracticeRound.of と playing | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-round.ts。typecheck・lint 0件 |
| D-022-1::write_test | D-022-1 | PracticeRound.of と playing | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-round.test.ts（16件） |
| D-022-1::run_test | D-022-1 | PracticeRound.of と playing | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/practice-round.test.ts 16件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-022-1::spec_review | D-022-1 | PracticeRound.of と playing | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-022-1::quality_review | D-022-1 | PracticeRound.of と playing | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-022-2::implement | D-022-2 | withMatches | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-round.ts。typecheck・lint 0件 |
| D-022-2::write_test | D-022-2 | withMatches | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-round.test.ts（16件） |
| D-022-2::run_test | D-022-2 | withMatches | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/practice-round.test.ts 16件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-022-2::spec_review | D-022-2 | withMatches | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-022-2::quality_review | D-022-2 | withMatches | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-022-3::implement | D-022-3 | matchAt | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-round.ts。typecheck・lint 0件 |
| D-022-3::write_test | D-022-3 | matchAt | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-round.test.ts（16件） |
| D-022-3::run_test | D-022-3 | matchAt | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave3: tests/domain/practice/practice-round.test.ts 16件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-022-3::spec_review | D-022-3 | matchAt | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-022-3::quality_review | D-022-3 | matchAt | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-026-1::implement | D-026-1 | of | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-standings.ts。typecheck・lint 0件 |
| D-026-1::write_test | D-026-1 | of | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-standings.test.ts（11件） |
| D-026-1::run_test | D-026-1 | of | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-standings.test.ts 11件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-026-1::spec_review | D-026-1 | of | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-026-1::quality_review | D-026-1 | of | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-027-1::implement | D-027-1 | create | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-1::write_test | D-027-1 | create | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-1::run_test | D-027-1 | create | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-1::spec_review | D-027-1 | create | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-1::quality_review | D-027-1 | create | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-2::implement | D-027-2 | restore | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-2::write_test | D-027-2 | restore | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-2::run_test | D-027-2 | restore | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-2::spec_review | D-027-2 | restore | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-2::quality_review | D-027-2 | restore | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-3::implement | D-027-3 | carryRosterTo | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-3::write_test | D-027-3 | carryRosterTo | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-3::run_test | D-027-3 | carryRosterTo | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-3::spec_review | D-027-3 | carryRosterTo | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-3::quality_review | D-027-3 | carryRosterTo | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-4::implement | D-027-4 | withName | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-4::write_test | D-027-4 | withName | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-4::run_test | D-027-4 | withName | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-4::spec_review | D-027-4 | withName | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-4::quality_review | D-027-4 | withName | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-5::implement | D-027-5 | withDate | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-5::write_test | D-027-5 | withDate | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-5::run_test | D-027-5 | withDate | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-5::spec_review | D-027-5 | withDate | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-5::quality_review | D-027-5 | withDate | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-6::implement | D-027-6 | addMember | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-6::write_test | D-027-6 | addMember | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-6::run_test | D-027-6 | addMember | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-6::spec_review | D-027-6 | addMember | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-6::quality_review | D-027-6 | addMember | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-7::implement | D-027-7 | addMembers | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-7::write_test | D-027-7 | addMembers | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-7::run_test | D-027-7 | addMembers | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-7::spec_review | D-027-7 | addMembers | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-7::quality_review | D-027-7 | addMembers | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-8::implement | D-027-8 | renameMember | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-8::write_test | D-027-8 | renameMember | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-8::run_test | D-027-8 | renameMember | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-8::spec_review | D-027-8 | renameMember | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-8::quality_review | D-027-8 | renameMember | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-9::implement | D-027-9 | changeGender | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-9::write_test | D-027-9 | changeGender | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-9::run_test | D-027-9 | changeGender | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-9::spec_review | D-027-9 | changeGender | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-9::quality_review | D-027-9 | changeGender | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-10::implement | D-027-10 | removeMember | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-10::write_test | D-027-10 | removeMember | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-10::run_test | D-027-10 | removeMember | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-10::spec_review | D-027-10 | removeMember | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-10::quality_review | D-027-10 | removeMember | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-11::implement | D-027-11 | withParticipants | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-11::write_test | D-027-11 | withParticipants | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-11::run_test | D-027-11 | withParticipants | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-11::spec_review | D-027-11 | withParticipants | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-11::quality_review | D-027-11 | withParticipants | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-12::implement | D-027-12 | addParticipant | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-12::write_test | D-027-12 | addParticipant | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-12::run_test | D-027-12 | addParticipant | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-12::spec_review | D-027-12 | addParticipant | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-12::quality_review | D-027-12 | addParticipant | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-13::implement | D-027-13 | removeParticipant | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-13::write_test | D-027-13 | removeParticipant | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-13::run_test | D-027-13 | removeParticipant | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-13::spec_review | D-027-13 | removeParticipant | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-13::quality_review | D-027-13 | removeParticipant | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-14::implement | D-027-14 | withCourtCount | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-14::write_test | D-027-14 | withCourtCount | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-14::run_test | D-027-14 | withCourtCount | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-14::spec_review | D-027-14 | withCourtCount | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-14::quality_review | D-027-14 | withCourtCount | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-15::implement | D-027-15 | withMatchupAllowed | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-15::write_test | D-027-15 | withMatchupAllowed | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-15::run_test | D-027-15 | withMatchupAllowed | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-15::spec_review | D-027-15 | withMatchupAllowed | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-15::quality_review | D-027-15 | withMatchupAllowed | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-16::implement | D-027-16 | withPairKindAllowed | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-16::write_test | D-027-16 | withPairKindAllowed | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-16::run_test | D-027-16 | withPairKindAllowed | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-16::spec_review | D-027-16 | withPairKindAllowed | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-16::quality_review | D-027-16 | withPairKindAllowed | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-17::implement | D-027-17 | withAvoidPair | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-17::write_test | D-027-17 | withAvoidPair | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-17::run_test | D-027-17 | withAvoidPair | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-17::spec_review | D-027-17 | withAvoidPair | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-17::quality_review | D-027-17 | withAvoidPair | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-18::implement | D-027-18 | withAvoidOpponent | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-18::write_test | D-027-18 | withAvoidOpponent | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-18::run_test | D-027-18 | withAvoidOpponent | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-18::spec_review | D-027-18 | withAvoidOpponent | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-18::quality_review | D-027-18 | withAvoidOpponent | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-19::implement | D-027-19 | withFixedPartner | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-19::write_test | D-027-19 | withFixedPartner | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-19::run_test | D-027-19 | withFixedPartner | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-19::spec_review | D-027-19 | withFixedPartner | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-19::quality_review | D-027-19 | withFixedPartner | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-20::implement | D-027-20 | appendRound | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-20::write_test | D-027-20 | appendRound | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-20::run_test | D-027-20 | appendRound | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-20::spec_review | D-027-20 | appendRound | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-20::quality_review | D-027-20 | appendRound | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-21::implement | D-027-21 | replaceLatestRound | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-21::write_test | D-027-21 | replaceLatestRound | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-21::run_test | D-027-21 | replaceLatestRound | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-21::spec_review | D-027-21 | replaceLatestRound | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-21::quality_review | D-027-21 | replaceLatestRound | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-22::implement | D-027-22 | swapInLatestRound | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-22::write_test | D-027-22 | swapInLatestRound | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-22::run_test | D-027-22 | swapInLatestRound | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-22::spec_review | D-027-22 | swapInLatestRound | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-22::quality_review | D-027-22 | swapInLatestRound | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-23::implement | D-027-23 | recordScore | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-23::write_test | D-027-23 | recordScore | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-23::run_test | D-027-23 | recordScore | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-23::spec_review | D-027-23 | recordScore | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-23::quality_review | D-027-23 | recordScore | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-24::implement | D-027-24 | latestRound と isParticipant | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-24::write_test | D-027-24 | latestRound と isParticipant | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-24::run_test | D-027-24 | latestRound と isParticipant | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-24::spec_review | D-027-24 | latestRound と isParticipant | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-24::quality_review | D-027-24 | latestRound と isParticipant | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-25::implement | D-027-25 | scoredRecords | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-25::write_test | D-027-25 | scoredRecords | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-25::run_test | D-027-25 | scoredRecords | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-25::spec_review | D-027-25 | scoredRecords | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-25::quality_review | D-027-25 | scoredRecords | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-26::implement | D-027-26 | summarize | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session.ts。typecheck・lint 0件 / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-26::write_test | D-027-26 | summarize | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session.test.ts（68件） |
| D-027-26::run_test | D-027-26 | summarize | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/domain/practice/practice-session.test.ts 68件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-027-26::spec_review | D-027-26 | summarize | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-027-26::quality_review | D-027-26 | summarize | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q1（scoredRecordsの名前の空文字フォールバック）を修正し再レビューPASS |
| D-028-1::implement | D-028-1 | toJson | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session-json.ts・practice-session-json-reader.ts（DS-6）。typecheck・lint 0件 |
| D-028-1::write_test | D-028-1 | toJson | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session-json.test.ts（45件） |
| D-028-1::run_test | D-028-1 | toJson | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave6: practice-session-json.test.ts 45件パス（unit） |
| D-028-1::spec_review | D-028-1 | toJson | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（7章の形式・VERSION/FORMAT/REFERENCE/RANGE/DUPLICATE・値を含まないパス・上限定数）。import ルール違反0件 |
| D-028-1::quality_review | D-028-1 | toJson | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: 初回 WARNING 1件（272行）→ reader 分割で修正し再レビュー PASS。ERROR 0件 |
| D-028-2::implement | D-028-2 | toText | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session-json.ts・practice-session-json-reader.ts（DS-6）。typecheck・lint 0件 |
| D-028-2::write_test | D-028-2 | toText | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session-json.test.ts（45件） |
| D-028-2::run_test | D-028-2 | toText | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave6: practice-session-json.test.ts 45件パス（unit） |
| D-028-2::spec_review | D-028-2 | toText | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（7章の形式・VERSION/FORMAT/REFERENCE/RANGE/DUPLICATE・値を含まないパス・上限定数）。import ルール違反0件 |
| D-028-2::quality_review | D-028-2 | toText | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: 初回 WARNING 1件（272行）→ reader 分割で修正し再レビュー PASS。ERROR 0件 |
| D-028-3::implement | D-028-3 | fromJson | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session-json.ts・practice-session-json-reader.ts（DS-6）。typecheck・lint 0件 |
| D-028-3::write_test | D-028-3 | fromJson | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session-json.test.ts（45件） |
| D-028-3::run_test | D-028-3 | fromJson | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave6: practice-session-json.test.ts 45件パス（unit） |
| D-028-3::spec_review | D-028-3 | fromJson | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（7章の形式・VERSION/FORMAT/REFERENCE/RANGE/DUPLICATE・値を含まないパス・上限定数）。import ルール違反0件 |
| D-028-3::quality_review | D-028-3 | fromJson | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: 初回 WARNING 1件（272行）→ reader 分割で修正し再レビュー PASS。ERROR 0件 |
| D-028-4::implement | D-028-4 | parseText | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session-json.ts・practice-session-json-reader.ts（DS-6）。typecheck・lint 0件 |
| D-028-4::write_test | D-028-4 | parseText | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/practice-session-json.test.ts（45件） |
| D-028-4::run_test | D-028-4 | parseText | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave6: practice-session-json.test.ts 45件パス（unit） |
| D-028-4::spec_review | D-028-4 | parseText | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（7章の形式・VERSION/FORMAT/REFERENCE/RANGE/DUPLICATE・値を含まないパス・上限定数）。import ルール違反0件 |
| D-028-4::quality_review | D-028-4 | parseText | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: 初回 WARNING 1件（272行）→ reader 分割で修正し再レビュー PASS。ERROR 0件 |
| D-032-1::implement | D-032-1 | compare | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-cost.ts。typecheck・lint 0件 |
| D-032-1::write_test | D-032-1 | compare | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-cost.test.ts（12件） |
| D-032-1::run_test | D-032-1 | compare | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave4: tests/domain/practice/pairing-cost.test.ts 12件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-032-1::spec_review | D-032-1 | compare | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-032-1::quality_review | D-032-1 | compare | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-032-2::implement | D-032-2 | compareConditions | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-cost.ts。typecheck・lint 0件 |
| D-032-2::write_test | D-032-2 | compareConditions | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-cost.test.ts（12件） |
| D-032-2::run_test | D-032-2 | compareConditions | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave4: tests/domain/practice/pairing-cost.test.ts 12件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-032-2::spec_review | D-032-2 | compareConditions | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-032-2::quality_review | D-032-2 | compareConditions | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-032-3::implement | D-032-3 | isPerfect と ZERO | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-cost.ts。typecheck・lint 0件 |
| D-032-3::write_test | D-032-3 | isPerfect と ZERO | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-cost.test.ts（12件） |
| D-032-3::run_test | D-032-3 | isPerfect と ZERO | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave4: tests/domain/practice/pairing-cost.test.ts 12件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-032-3::spec_review | D-032-3 | isPerfect と ZERO | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-032-3::quality_review | D-032-3 | isPerfect と ZERO | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-033-1::implement | D-033-1 | forNextRound | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-context.ts（forNextRound・forRedo・pairKey）。DS-5 |
| D-033-1::write_test | D-033-1 | forNextRound | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-context.test.ts（13件） |
| D-033-1::run_test | D-033-1 | forNextRound | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave6: pairing-context.test.ts 13件パス（unit）。初回2件失敗（試験の期待値誤り1・窓の集計が参加者外を数える不具合1）を修正 |
| D-033-1::spec_review | D-033-1 | forNextRound | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（窓・newcomers・履歴・作り直しは設計3章どおり。PairingContextBuilder は const オブジェクト＝DS-5） |
| D-033-1::quality_review | D-033-1 | forNextRound | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（172行） |
| D-033-2::implement | D-033-2 | forRedo | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-context.ts（forNextRound・forRedo・pairKey）。DS-5 |
| D-033-2::write_test | D-033-2 | forRedo | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-context.test.ts（13件） |
| D-033-2::run_test | D-033-2 | forRedo | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave6: pairing-context.test.ts 13件パス（unit）。初回2件失敗（試験の期待値誤り1・窓の集計が参加者外を数える不具合1）を修正 |
| D-033-2::spec_review | D-033-2 | forRedo | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（窓・newcomers・履歴・作り直しは設計3章どおり。PairingContextBuilder は const オブジェクト＝DS-5） |
| D-033-2::quality_review | D-033-2 | forRedo | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（172行） |
| D-034-1::implement | D-034-1 | constructor と evaluate | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-evaluator.ts（evaluate・costOfPlan。型付き配列の表）。typecheck・lint 0件 |
| D-034-1::write_test | D-034-1 | constructor と evaluate | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-evaluator.test.ts（12件） |
| D-034-1::run_test | D-034-1 | constructor と evaluate | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: pairing-evaluator.test.ts 12件パス（unit）。初回1件失敗（試験の期待値の数え間違い2か所。実装は正）を修正 |
| D-034-1::spec_review | D-034-1 | constructor と evaluate | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-081・085・087・088・costOfPlan と evaluate の一致を試験で確認）。import ルール違反0件 |
| D-034-1::quality_review | D-034-1 | constructor と evaluate | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: WARNING 1件（ペア種類の番号の直値）→ KIND_INDEX 定数に置換し再レビュー PASS。ERROR 0件 |
| D-034-2::implement | D-034-2 | costOfPlan | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-evaluator.ts（evaluate・costOfPlan。型付き配列の表）。typecheck・lint 0件 |
| D-034-2::write_test | D-034-2 | costOfPlan | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-evaluator.test.ts（12件） |
| D-034-2::run_test | D-034-2 | costOfPlan | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: pairing-evaluator.test.ts 12件パス（unit）。初回1件失敗（試験の期待値の数え間違い2か所。実装は正）を修正 |
| D-034-2::spec_review | D-034-2 | costOfPlan | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-081・085・087・088・costOfPlan と evaluate の一致を試験で確認）。import ルール違反0件 |
| D-034-2::quality_review | D-034-2 | costOfPlan | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: WARNING 1件（ペア種類の番号の直値）→ KIND_INDEX 定数に置換し再レビュー PASS。ERROR 0件 |
| D-035-1::implement | D-035-1 | countArrangements | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-search.ts・pairing-combinations.ts（DS-9）。countArrangements・arrangementKey・searchExhaustive・searchHillClimb・evaluationCount（DS-8）。typecheck・lint 0件 |
| D-035-1::write_test | D-035-1 | countArrangements | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-search.test.ts（25件）・pairing-combinations.test.ts（6件） |
| D-035-1::run_test | D-035-1 | countArrangements | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: pairing-search 25件・pairing-combinations 6件パス（unit） |
| D-035-1::spec_review | D-035-1 | countArrangements | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（8人2コート=315・12人3コート=155,925・打ち切り・全探索の最小費用・同費用の乱数選択・forbiddenKey・山登りの早期終了と評価回数 ≤25,000）。import ルール違反0件 |
| D-035-1::quality_review | D-035-1 | countArrangements | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: WARNING 1件（214行）→ combinations を別ファイルへ分けて197行にし再レビュー PASS。評価回数の上限は試験で検証。ERROR 0件 |
| D-035-2::implement | D-035-2 | arrangementKey | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-search.ts・pairing-combinations.ts（DS-9）。countArrangements・arrangementKey・searchExhaustive・searchHillClimb・evaluationCount（DS-8）。typecheck・lint 0件 |
| D-035-2::write_test | D-035-2 | arrangementKey | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-search.test.ts（25件）・pairing-combinations.test.ts（6件） |
| D-035-2::run_test | D-035-2 | arrangementKey | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: pairing-search 25件・pairing-combinations 6件パス（unit） |
| D-035-2::spec_review | D-035-2 | arrangementKey | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（8人2コート=315・12人3コート=155,925・打ち切り・全探索の最小費用・同費用の乱数選択・forbiddenKey・山登りの早期終了と評価回数 ≤25,000）。import ルール違反0件 |
| D-035-2::quality_review | D-035-2 | arrangementKey | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: WARNING 1件（214行）→ combinations を別ファイルへ分けて197行にし再レビュー PASS。評価回数の上限は試験で検証。ERROR 0件 |
| D-035-3::implement | D-035-3 | searchExhaustive | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-search.ts・pairing-combinations.ts（DS-9）。countArrangements・arrangementKey・searchExhaustive・searchHillClimb・evaluationCount（DS-8）。typecheck・lint 0件 |
| D-035-3::write_test | D-035-3 | searchExhaustive | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-search.test.ts（25件）・pairing-combinations.test.ts（6件） |
| D-035-3::run_test | D-035-3 | searchExhaustive | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: pairing-search 25件・pairing-combinations 6件パス（unit） |
| D-035-3::spec_review | D-035-3 | searchExhaustive | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（8人2コート=315・12人3コート=155,925・打ち切り・全探索の最小費用・同費用の乱数選択・forbiddenKey・山登りの早期終了と評価回数 ≤25,000）。import ルール違反0件 |
| D-035-3::quality_review | D-035-3 | searchExhaustive | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: WARNING 1件（214行）→ combinations を別ファイルへ分けて197行にし再レビュー PASS。評価回数の上限は試験で検証。ERROR 0件 |
| D-035-4::implement | D-035-4 | searchHillClimb | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-search.ts・pairing-combinations.ts（DS-9）。countArrangements・arrangementKey・searchExhaustive・searchHillClimb・evaluationCount（DS-8）。typecheck・lint 0件 |
| D-035-4::write_test | D-035-4 | searchHillClimb | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-search.test.ts（25件）・pairing-combinations.test.ts（6件） |
| D-035-4::run_test | D-035-4 | searchHillClimb | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: pairing-search 25件・pairing-combinations 6件パス（unit） |
| D-035-4::spec_review | D-035-4 | searchHillClimb | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（8人2コート=315・12人3コート=155,925・打ち切り・全探索の最小費用・同費用の乱数選択・forbiddenKey・山登りの早期終了と評価回数 ≤25,000）。import ルール違反0件 |
| D-035-4::quality_review | D-035-4 | searchHillClimb | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: WARNING 1件（214行）→ combinations を別ファイルへ分けて197行にし再レビュー PASS。評価回数の上限は試験で検証。ERROR 0件 |
| D-036-1::implement | D-036-1 | plan | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-planner.ts（plan・redo・costOf。出場者の候補①→探索→RoundPlan）。typecheck・lint 0件 |
| D-036-1::write_test | D-036-1 | plan | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-planner.test.ts（30件。AC-019・022・026・033・036・077〜081・085・087・088・性能を含む） |
| D-036-1::run_test | D-036-1 | plan | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: pairing-planner.test.ts 30件パス（unit）。性能: 100名×25コート・100名×20コート（設定あり）とも plan が1秒未満 |
| D-036-1::spec_review | D-036-1 | plan | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（6章の手順どおり。窓・newcomers・L/H・全探索/山登りの切替・作り直しの条件比較）。import ルール違反0件 |
| D-036-1::quality_review | D-036-1 | plan | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約175行） |
| D-036-2::implement | D-036-2 | redo | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-planner.ts（plan・redo・costOf。出場者の候補①→探索→RoundPlan）。typecheck・lint 0件 |
| D-036-2::write_test | D-036-2 | redo | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-planner.test.ts（30件。AC-019・022・026・033・036・077〜081・085・087・088・性能を含む） |
| D-036-2::run_test | D-036-2 | redo | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: pairing-planner.test.ts 30件パス（unit）。性能: 100名×25コート・100名×20コート（設定あり）とも plan が1秒未満 |
| D-036-2::spec_review | D-036-2 | redo | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（6章の手順どおり。窓・newcomers・L/H・全探索/山登りの切替・作り直しの条件比較）。import ルール違反0件 |
| D-036-2::quality_review | D-036-2 | redo | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約175行） |
| D-036-3::implement | D-036-3 | costOf | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-planner.ts（plan・redo・costOf。出場者の候補①→探索→RoundPlan）。typecheck・lint 0件 |
| D-036-3::write_test | D-036-3 | costOf | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/domain/practice/pairing-planner.test.ts（30件。AC-019・022・026・033・036・077〜081・085・087・088・性能を含む） |
| D-036-3::run_test | D-036-3 | costOf | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: pairing-planner.test.ts 30件パス（unit）。性能: 100名×25コート・100名×20コート（設定あり）とも plan が1秒未満 |
| D-036-3::spec_review | D-036-3 | costOf | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（6章の手順どおり。窓・newcomers・L/H・全探索/山登りの切替・作り直しの条件比較）。import ルール違反0件 |
| D-036-3::quality_review | D-036-3 | costOf | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約175行） |
| D-037-1::implement | D-037-1 | nextInt | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/seeded-pairing-random.ts。typecheck・lint 0件 |
| D-037-1::write_test | D-037-1 | nextInt | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/seeded-pairing-random.test.ts（9件） |
| D-037-1::run_test | D-037-1 | nextInt | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/support/seeded-pairing-random.test.ts 9件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-037-1::spec_review | D-037-1 | nextInt | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-037-1::quality_review | D-037-1 | nextInt | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-038-1::implement | D-038-1 | buildSession | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/practice-builders.ts（buildSession・buildRound。ドメインの実クラスのみ） |
| D-038-1::write_test | D-038-1 | buildSession | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/practice-builders.test.ts（9件） |
| D-038-1::run_test | D-038-1 | buildSession | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: practice-builders.test.ts 9件パス（unit） |
| D-038-1::spec_review | D-038-1 | buildSession | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure 4章。JSON の往復で等価を確認） |
| D-038-1::quality_review | D-038-1 | buildSession | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（モック・ダミーなし） |
| D-038-2::implement | D-038-2 | buildRound | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/practice-builders.ts（buildSession・buildRound。ドメインの実クラスのみ） |
| D-038-2::write_test | D-038-2 | buildRound | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/practice-builders.test.ts（9件） |
| D-038-2::run_test | D-038-2 | buildRound | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: practice-builders.test.ts 9件パス（unit） |
| D-038-2::spec_review | D-038-2 | buildRound | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure 4章。JSON の往復で等価を確認） |
| D-038-2::quality_review | D-038-2 | buildRound | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（モック・ダミーなし） |
| D-039::implement | D-039 | 閲覧バンドルの境界の試験 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: tests/domain/practice/viewer-bundle-boundary.test.ts（閲覧の入口から静的な import をたどり、pairing-・運営専用・書き込み系に到達しないことを検査。7件） |
| D-039::write_test | D-039 | 閲覧バンドルの境界の試験 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-039::run_test | D-039 | 閲覧バンドルの境界の試験 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: viewer-bundle-boundary.test.ts 7件パス（unit 全体 2364 件パス） |
| D-039::spec_review | D-039 | 閲覧バンドルの境界の試験 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 設計準拠: delta-design-tests.md 1.1 の観点（pairing- を import しない・運営専用の import を含まない）を網羅。差分0件 |
| D-039::quality_review | D-039 | 閲覧バンドルの境界の試験 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 品質: ERROR 0件・WARNING 0件（約70行。正規表現で import を拾う方式の限界は関数コメントに記載） |
| D-040::implement | D-040 | ペア決めの保証の試験（種を変えた多数回） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: tests/domain/practice/pairing-planner.guarantees.test.ts（種を変えた保証の試験。16件。前の実行者が作成した分を確認し、12人の組だけ種20通り・制限60秒に修正＝DS-18） |
| D-040::write_test | D-040 | ペア決めの保証の試験（種を変えた多数回） | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-040::run_test | D-040 | ペア決めの保証の試験（種を変えた多数回） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: guarantees.test.ts 16件パス（12人の組を含め約11秒） |
| D-040::spec_review | D-040 | ペア決めの保証の試験（種を変えた多数回） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 設計準拠: AC-019・020・022・026・033・077〜081・085・087・088・036 の検証。12人の組の種の数が100でなく20（DS-18） |
| D-040::quality_review | D-040 | ペア決めの保証の試験（種を変えた多数回） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 品質: ERROR 0件・WARNING 0件。定数（HEAVY_SEED_COUNT・HEAVY_TIMEOUT_MS）に理由コメントあり |
| D-041::implement | D-041 | ペア決めの性能の試験 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: tests/domain/practice/pairing-planner.performance.test.ts（性能の試験。6件。前の実行者が作成した分を確認） |
| D-041::write_test | D-041 | ペア決めの性能の試験 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-041::run_test | D-041 | ペア決めの性能の試験 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: performance.test.ts 6件パス（300ms 以内・評価回数が上限以下） |
| D-041::spec_review | D-041 | ペア決めの性能の試験 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 設計準拠: 100名・25コート／20コート／設定あり10ラウンド後が300ms以内、評価回数の上限を検査。差分0件 |
| D-041::quality_review | D-041 | ペア決めの性能の試験 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 品質: ERROR 0件・WARNING 0件（3回測って最速で判定。CPU の揺れ対策をコメントに記載） |
| D-046-1::implement | D-046-1 | list と load | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/in-memory-practice-session-store.ts（保存形式の文字列で実際に保存・復元。failNext・setUnavailable・corrupt は試験用の追加＝DS-7） |
| D-046-1::write_test | D-046-1 | list と load | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/in-memory-practice-session-store.test.ts（10件） |
| D-046-1::run_test | D-046-1 | list と load | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: in-memory-practice-session-store.test.ts 10件パス（unit） |
| D-046-1::spec_review | D-046-1 | list と load | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（list・load・save・markOpened・lastOpenedId・failNext。save 失敗で内容不変を確認） |
| D-046-1::quality_review | D-046-1 | list と load | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-046-2::implement | D-046-2 | save | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/in-memory-practice-session-store.ts（保存形式の文字列で実際に保存・復元。failNext・setUnavailable・corrupt は試験用の追加＝DS-7） |
| D-046-2::write_test | D-046-2 | save | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/in-memory-practice-session-store.test.ts（10件） |
| D-046-2::run_test | D-046-2 | save | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: in-memory-practice-session-store.test.ts 10件パス（unit） |
| D-046-2::spec_review | D-046-2 | save | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（list・load・save・markOpened・lastOpenedId・failNext。save 失敗で内容不変を確認） |
| D-046-2::quality_review | D-046-2 | save | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-046-3::implement | D-046-3 | markOpened と lastOpenedId | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/in-memory-practice-session-store.ts（保存形式の文字列で実際に保存・復元。failNext・setUnavailable・corrupt は試験用の追加＝DS-7） |
| D-046-3::write_test | D-046-3 | markOpened と lastOpenedId | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/in-memory-practice-session-store.test.ts（10件） |
| D-046-3::run_test | D-046-3 | markOpened と lastOpenedId | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: in-memory-practice-session-store.test.ts 10件パス（unit） |
| D-046-3::spec_review | D-046-3 | markOpened と lastOpenedId | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（list・load・save・markOpened・lastOpenedId・failNext。save 失敗で内容不変を確認） |
| D-046-3::quality_review | D-046-3 | markOpened と lastOpenedId | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-046-4::implement | D-046-4 | failNext | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/in-memory-practice-session-store.ts（保存形式の文字列で実際に保存・復元。failNext・setUnavailable・corrupt は試験用の追加＝DS-7） |
| D-046-4::write_test | D-046-4 | failNext | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/in-memory-practice-session-store.test.ts（10件） |
| D-046-4::run_test | D-046-4 | failNext | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: in-memory-practice-session-store.test.ts 10件パス（unit） |
| D-046-4::spec_review | D-046-4 | failNext | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（list・load・save・markOpened・lastOpenedId・failNext。save 失敗で内容不変を確認） |
| D-046-4::quality_review | D-046-4 | failNext | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-047-1::implement | D-047-1 | constructor と model・subscribe | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-workspace.ts（start・startNew・open・importRemote・hasLocal・update・subscribe。PracticeWorkspaceDeps を追加＝DS-8） |
| D-047-1::write_test | D-047-1 | constructor と model・subscribe | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-workspace.test.ts（17件。実クラスの InMemoryPracticeSessionStore を使用） |
| D-047-1::run_test | D-047-1 | constructor と model・subscribe | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-workspace.test.ts 17件パス（unit） |
| D-047-1::spec_review | D-047-1 | constructor と model・subscribe | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-047・098・102・110・111。更新は update 経由で1操作1保存・失敗で変更なし・保存失敗でメモリ更新を保つ）。import ルール違反0件 |
| D-047-1::quality_review | D-047-1 | constructor と model・subscribe | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（164行）。ログに名前を出さないことを試験で確認 |
| D-047-2::implement | D-047-2 | start | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-workspace.ts（start・startNew・open・importRemote・hasLocal・update・subscribe。PracticeWorkspaceDeps を追加＝DS-8） |
| D-047-2::write_test | D-047-2 | start | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-workspace.test.ts（17件。実クラスの InMemoryPracticeSessionStore を使用） |
| D-047-2::run_test | D-047-2 | start | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-workspace.test.ts 17件パス（unit） |
| D-047-2::spec_review | D-047-2 | start | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-047・098・102・110・111。更新は update 経由で1操作1保存・失敗で変更なし・保存失敗でメモリ更新を保つ）。import ルール違反0件 |
| D-047-2::quality_review | D-047-2 | start | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（164行）。ログに名前を出さないことを試験で確認 |
| D-047-3::implement | D-047-3 | startNew | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-workspace.ts（start・startNew・open・importRemote・hasLocal・update・subscribe。PracticeWorkspaceDeps を追加＝DS-8） |
| D-047-3::write_test | D-047-3 | startNew | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-workspace.test.ts（17件。実クラスの InMemoryPracticeSessionStore を使用） |
| D-047-3::run_test | D-047-3 | startNew | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-workspace.test.ts 17件パス（unit） |
| D-047-3::spec_review | D-047-3 | startNew | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-047・098・102・110・111。更新は update 経由で1操作1保存・失敗で変更なし・保存失敗でメモリ更新を保つ）。import ルール違反0件 |
| D-047-3::quality_review | D-047-3 | startNew | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（164行）。ログに名前を出さないことを試験で確認 |
| D-047-4::implement | D-047-4 | open | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-workspace.ts（start・startNew・open・importRemote・hasLocal・update・subscribe。PracticeWorkspaceDeps を追加＝DS-8） |
| D-047-4::write_test | D-047-4 | open | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-workspace.test.ts（17件。実クラスの InMemoryPracticeSessionStore を使用） |
| D-047-4::run_test | D-047-4 | open | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-workspace.test.ts 17件パス（unit） |
| D-047-4::spec_review | D-047-4 | open | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-047・098・102・110・111。更新は update 経由で1操作1保存・失敗で変更なし・保存失敗でメモリ更新を保つ）。import ルール違反0件 |
| D-047-4::quality_review | D-047-4 | open | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（164行）。ログに名前を出さないことを試験で確認 |
| D-047-5::implement | D-047-5 | importRemote | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-workspace.ts（start・startNew・open・importRemote・hasLocal・update・subscribe。PracticeWorkspaceDeps を追加＝DS-8） |
| D-047-5::write_test | D-047-5 | importRemote | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-workspace.test.ts（17件。実クラスの InMemoryPracticeSessionStore を使用） |
| D-047-5::run_test | D-047-5 | importRemote | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-workspace.test.ts 17件パス（unit） |
| D-047-5::spec_review | D-047-5 | importRemote | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-047・098・102・110・111。更新は update 経由で1操作1保存・失敗で変更なし・保存失敗でメモリ更新を保つ）。import ルール違反0件 |
| D-047-5::quality_review | D-047-5 | importRemote | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（164行）。ログに名前を出さないことを試験で確認 |
| D-047-6::implement | D-047-6 | hasLocal | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-workspace.ts（start・startNew・open・importRemote・hasLocal・update・subscribe。PracticeWorkspaceDeps を追加＝DS-8） |
| D-047-6::write_test | D-047-6 | hasLocal | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-workspace.test.ts（17件。実クラスの InMemoryPracticeSessionStore を使用） |
| D-047-6::run_test | D-047-6 | hasLocal | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-workspace.test.ts 17件パス（unit） |
| D-047-6::spec_review | D-047-6 | hasLocal | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-047・098・102・110・111。更新は update 経由で1操作1保存・失敗で変更なし・保存失敗でメモリ更新を保つ）。import ルール違反0件 |
| D-047-6::quality_review | D-047-6 | hasLocal | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（164行）。ログに名前を出さないことを試験で確認 |
| D-047-7::implement | D-047-7 | update | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-workspace.ts（start・startNew・open・importRemote・hasLocal・update・subscribe。PracticeWorkspaceDeps を追加＝DS-8） |
| D-047-7::write_test | D-047-7 | update | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-workspace.test.ts（17件。実クラスの InMemoryPracticeSessionStore を使用） |
| D-047-7::run_test | D-047-7 | update | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-workspace.test.ts 17件パス（unit） |
| D-047-7::spec_review | D-047-7 | update | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-047・098・102・110・111。更新は update 経由で1操作1保存・失敗で変更なし・保存失敗でメモリ更新を保つ）。import ルール違反0件 |
| D-047-7::quality_review | D-047-7 | update | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（164行）。ログに名前を出さないことを試験で確認 |
| D-048-1::implement | D-048-1 | createNextRound | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-round-service.ts（createNextRound・redoLatest。計算は workspace.update の中で直前の練習会から行う） |
| D-048-1::write_test | D-048-1 | createNextRound | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-round-service.test.ts（12件） |
| D-048-1::run_test | D-048-1 | createNextRound | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-round-service.test.ts 12件パス（unit） |
| D-048-1::spec_review | D-048-1 | createNextRound | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-012・015・036・039・077・078・092。ROUND_LIMIT・NO_ROUND・SESSION_NOT_FOUND）。import ルール違反0件 |
| D-048-1::quality_review | D-048-1 | createNextRound | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約50行） |
| D-048-2::implement | D-048-2 | redoLatest | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-round-service.ts（createNextRound・redoLatest。計算は workspace.update の中で直前の練習会から行う） |
| D-048-2::write_test | D-048-2 | redoLatest | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-round-service.test.ts（12件） |
| D-048-2::run_test | D-048-2 | redoLatest | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-round-service.test.ts 12件パス（unit） |
| D-048-2::spec_review | D-048-2 | redoLatest | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-012・015・036・039・077・078・092。ROUND_LIMIT・NO_ROUND・SESSION_NOT_FOUND）。import ルール違反0件 |
| D-048-2::quality_review | D-048-2 | redoLatest | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約50行） |
| D-049-1::implement | D-049-1 | importCsv | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-roster-import-service.ts（importCsv。PracticeImportOutcome） |
| D-049-1::write_test | D-049-1 | importCsv | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-roster-import-service.test.ts（9件。実の ImportTextDecoder で UTF-8・Shift_JIS を読む） |
| D-049-1::run_test | D-049-1 | importCsv | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-roster-import-service.test.ts 9件パス（unit） |
| D-049-1::spec_review | D-049-1 | importCsv | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-070〜073。1回の update で保存・飛ばした件数＝読めない行＋追加されなかった行）。import ルール違反0件 |
| D-049-1::quality_review | D-049-1 | importCsv | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-050-1::implement | D-050-1 | upload | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/recording-practice-upload-gateway.ts（引数の記録・固定応答・failNext・respondWith） |
| D-050-1::write_test | D-050-1 | upload | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/recording-practice-upload-gateway.test.ts（6件） |
| D-050-1::run_test | D-050-1 | upload | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: recording-practice-upload-gateway.test.ts 6件パス（unit） |
| D-050-1::spec_review | D-050-1 | upload | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure 4章） |
| D-050-1::quality_review | D-050-1 | upload | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-050-2::implement | D-050-2 | remove | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/recording-practice-upload-gateway.ts（引数の記録・固定応答・failNext・respondWith） |
| D-050-2::write_test | D-050-2 | remove | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/recording-practice-upload-gateway.test.ts（6件） |
| D-050-2::run_test | D-050-2 | remove | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: recording-practice-upload-gateway.test.ts 6件パス（unit） |
| D-050-2::spec_review | D-050-2 | remove | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure 4章） |
| D-050-2::quality_review | D-050-2 | remove | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-051-1::implement | D-051-1 | listSessions | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/in-memory-practice-session-repository.ts（一覧・1件・記録・呼び出し回数・failNext・holdNext は試験用の追加＝DS-7） |
| D-051-1::write_test | D-051-1 | listSessions | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/in-memory-practice-session-repository.test.ts（9件） |
| D-051-1::run_test | D-051-1 | listSessions | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: in-memory-practice-session-repository.test.ts 9件パス（unit） |
| D-051-1::spec_review | D-051-1 | listSessions | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure 4章） |
| D-051-1::quality_review | D-051-1 | listSessions | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-051-2::implement | D-051-2 | loadSession | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/in-memory-practice-session-repository.ts（一覧・1件・記録・呼び出し回数・failNext・holdNext は試験用の追加＝DS-7） |
| D-051-2::write_test | D-051-2 | loadSession | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/in-memory-practice-session-repository.test.ts（9件） |
| D-051-2::run_test | D-051-2 | loadSession | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: in-memory-practice-session-repository.test.ts 9件パス（unit） |
| D-051-2::spec_review | D-051-2 | loadSession | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure 4章） |
| D-051-2::quality_review | D-051-2 | loadSession | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-051-3::implement | D-051-3 | loadScoredRecords | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: tests/support/in-memory-practice-session-repository.ts（一覧・1件・記録・呼び出し回数・failNext・holdNext は試験用の追加＝DS-7） |
| D-051-3::write_test | D-051-3 | loadScoredRecords | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/support/in-memory-practice-session-repository.test.ts（9件） |
| D-051-3::run_test | D-051-3 | loadScoredRecords | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave7: in-memory-practice-session-repository.test.ts 9件パス（unit） |
| D-051-3::spec_review | D-051-3 | loadScoredRecords | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure 4章） |
| D-051-3::quality_review | D-051-3 | loadScoredRecords | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-052-1::implement | D-052-1 | listRemote | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-remote-service.ts（listRemote・loadRemote・upload・remove。失敗コードの対応） |
| D-052-1::write_test | D-052-1 | listRemote | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-remote-service.test.ts（28件） |
| D-052-1::run_test | D-052-1 | listRemote | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-remote-service.test.ts 28件パス（unit）。初回1件失敗（PIN の保持検査が試験側の記録を数えていた。試験を修正） |
| D-052-1::spec_review | D-052-1 | listRemote | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-049〜055・100・102。PIN は引数だけ・ログとフィールドに残らない・失敗で端末の内容が不変）。import ルール違反0件 |
| D-052-1::quality_review | D-052-1 | listRemote | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約140行） |
| D-052-2::implement | D-052-2 | loadRemote | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-remote-service.ts（listRemote・loadRemote・upload・remove。失敗コードの対応） |
| D-052-2::write_test | D-052-2 | loadRemote | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-remote-service.test.ts（28件） |
| D-052-2::run_test | D-052-2 | loadRemote | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-remote-service.test.ts 28件パス（unit）。初回1件失敗（PIN の保持検査が試験側の記録を数えていた。試験を修正） |
| D-052-2::spec_review | D-052-2 | loadRemote | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-049〜055・100・102。PIN は引数だけ・ログとフィールドに残らない・失敗で端末の内容が不変）。import ルール違反0件 |
| D-052-2::quality_review | D-052-2 | loadRemote | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約140行） |
| D-052-3::implement | D-052-3 | upload | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-remote-service.ts（listRemote・loadRemote・upload・remove。失敗コードの対応） |
| D-052-3::write_test | D-052-3 | upload | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-remote-service.test.ts（28件） |
| D-052-3::run_test | D-052-3 | upload | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-remote-service.test.ts 28件パス（unit）。初回1件失敗（PIN の保持検査が試験側の記録を数えていた。試験を修正） |
| D-052-3::spec_review | D-052-3 | upload | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-049〜055・100・102。PIN は引数だけ・ログとフィールドに残らない・失敗で端末の内容が不変）。import ルール違反0件 |
| D-052-3::quality_review | D-052-3 | upload | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約140行） |
| D-052-4::implement | D-052-4 | remove | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-remote-service.ts（listRemote・loadRemote・upload・remove。失敗コードの対応） |
| D-052-4::write_test | D-052-4 | remove | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/admin/practice/practice-remote-service.test.ts（28件） |
| D-052-4::run_test | D-052-4 | remove | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-remote-service.test.ts 28件パス（unit）。初回1件失敗（PIN の保持検査が試験側の記録を数えていた。試験を修正） |
| D-052-4::spec_review | D-052-4 | remove | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-049〜055・100・102。PIN は引数だけ・ログとフィールドに残らない・失敗で端末の内容が不変）。import ルール違反0件 |
| D-052-4::quality_review | D-052-4 | remove | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約140行） |
| D-055-1::implement | D-055-1 | constructor と model・subscribe | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/viewer/practice/practice-viewer-service.ts（load・openSession・closeSession・subscribe。世代番号で古い応答を捨てる） |
| D-055-1::write_test | D-055-1 | constructor と model・subscribe | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/viewer/practice/practice-viewer-service.test.ts（15件） |
| D-055-1::run_test | D-055-1 | constructor と model・subscribe | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-viewer-service.test.ts 15件パス（unit）。初回2件失敗（試験の期待値の誤り。実装は正）を修正 |
| D-055-1::spec_review | D-055-1 | constructor と model・subscribe | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-059・061〜067・103・104。load を呼んだときだけ読む・不正IDは読まずに失敗・古い応答で上書きしない）。import ルール違反0件 |
| D-055-1::quality_review | D-055-1 | constructor と model・subscribe | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（124行） |
| D-055-2::implement | D-055-2 | load | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/viewer/practice/practice-viewer-service.ts（load・openSession・closeSession・subscribe。世代番号で古い応答を捨てる） |
| D-055-2::write_test | D-055-2 | load | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/viewer/practice/practice-viewer-service.test.ts（15件） |
| D-055-2::run_test | D-055-2 | load | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-viewer-service.test.ts 15件パス（unit）。初回2件失敗（試験の期待値の誤り。実装は正）を修正 |
| D-055-2::spec_review | D-055-2 | load | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-059・061〜067・103・104。load を呼んだときだけ読む・不正IDは読まずに失敗・古い応答で上書きしない）。import ルール違反0件 |
| D-055-2::quality_review | D-055-2 | load | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（124行） |
| D-055-3::implement | D-055-3 | openSession | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/viewer/practice/practice-viewer-service.ts（load・openSession・closeSession・subscribe。世代番号で古い応答を捨てる） |
| D-055-3::write_test | D-055-3 | openSession | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/viewer/practice/practice-viewer-service.test.ts（15件） |
| D-055-3::run_test | D-055-3 | openSession | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-viewer-service.test.ts 15件パス（unit）。初回2件失敗（試験の期待値の誤り。実装は正）を修正 |
| D-055-3::spec_review | D-055-3 | openSession | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-059・061〜067・103・104。load を呼んだときだけ読む・不正IDは読まずに失敗・古い応答で上書きしない）。import ルール違反0件 |
| D-055-3::quality_review | D-055-3 | openSession | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（124行） |
| D-055-4::implement | D-055-4 | closeSession | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/viewer/practice/practice-viewer-service.ts（load・openSession・closeSession・subscribe。世代番号で古い応答を捨てる） |
| D-055-4::write_test | D-055-4 | closeSession | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/viewer/practice/practice-viewer-service.test.ts（15件） |
| D-055-4::run_test | D-055-4 | closeSession | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: practice-viewer-service.test.ts 15件パス（unit）。初回2件失敗（試験の期待値の誤り。実装は正）を修正 |
| D-055-4::spec_review | D-055-4 | closeSession | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-059・061〜067・103・104。load を呼んだときだけ読む・不正IDは読まずに失敗・古い応答で上書きしない）。import ルール違反0件 |
| D-055-4::quality_review | D-055-4 | closeSession | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（124行） |
| D-056-1::implement | D-056-1 | toSummaries | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/supabase/practice-session-mapper.ts（toSummaries・toSession・toRecords。コンストラクタは Logger を受ける＝DS-10） |
| D-056-1::write_test | D-056-1 | toSummaries | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/supabase/practice-session-mapper.test.ts（26件） |
| D-056-1::run_test | D-056-1 | toSummaries | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-session-mapper.test.ts 26件パス（unit）。全体 lint で import の別名違反1件（同じフォルダは ./ で書く）を検出し修正 |
| D-056-1::spec_review | D-056-1 | toSummaries | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（api_version・形式不正は Unexpected・値を含まない・範囲外の行を捨てて件数をログ）。import ルール違反：初回1件（別名での同フォルダ import）→修正して0件 |
| D-056-1::quality_review | D-056-1 | toSummaries | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-056-2::implement | D-056-2 | toSession | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/supabase/practice-session-mapper.ts（toSummaries・toSession・toRecords。コンストラクタは Logger を受ける＝DS-10） |
| D-056-2::write_test | D-056-2 | toSession | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/supabase/practice-session-mapper.test.ts（26件） |
| D-056-2::run_test | D-056-2 | toSession | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-session-mapper.test.ts 26件パス（unit）。全体 lint で import の別名違反1件（同じフォルダは ./ で書く）を検出し修正 |
| D-056-2::spec_review | D-056-2 | toSession | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（api_version・形式不正は Unexpected・値を含まない・範囲外の行を捨てて件数をログ）。import ルール違反：初回1件（別名での同フォルダ import）→修正して0件 |
| D-056-2::quality_review | D-056-2 | toSession | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-056-3::implement | D-056-3 | toRecords | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/supabase/practice-session-mapper.ts（toSummaries・toSession・toRecords。コンストラクタは Logger を受ける＝DS-10） |
| D-056-3::write_test | D-056-3 | toRecords | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/supabase/practice-session-mapper.test.ts（26件） |
| D-056-3::run_test | D-056-3 | toRecords | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-session-mapper.test.ts 26件パス（unit）。全体 lint で import の別名違反1件（同じフォルダは ./ で書く）を検出し修正 |
| D-056-3::spec_review | D-056-3 | toRecords | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（api_version・形式不正は Unexpected・値を含まない・範囲外の行を捨てて件数をログ）。import ルール違反：初回1件（別名での同フォルダ import）→修正して0件 |
| D-056-3::quality_review | D-056-3 | toRecords | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-057-1::implement | D-057-1 | listSessions | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/supabase/supabase-practice-session-repository.ts（listSessions・loadSession・loadScoredRecords。executeReadQuery でタイムアウト付き） |
| D-057-1::write_test | D-057-1 | listSessions | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/supabase/supabase-practice-session-repository.test.ts（5件。接続できないホストへの実通信で Communication・RPC 名が admin_ で始まらない） |
| D-057-1::run_test | D-057-1 | listSessions | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 5件パス（unit）。成功系・サーバーの応答は統合試験（PENDING-001） |
| D-057-1::spec_review | D-057-1 | listSessions | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure.md 2章。RPC 名3本・mapper 委譲・DataAccessError）。import: infrastructure/supabase から domain と同じフォルダのみ |
| D-057-1::quality_review | D-057-1 | listSessions | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約45行） |
| D-057-2::implement | D-057-2 | loadSession | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/supabase/supabase-practice-session-repository.ts（listSessions・loadSession・loadScoredRecords。executeReadQuery でタイムアウト付き） |
| D-057-2::write_test | D-057-2 | loadSession | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/supabase/supabase-practice-session-repository.test.ts（5件。接続できないホストへの実通信で Communication・RPC 名が admin_ で始まらない） |
| D-057-2::run_test | D-057-2 | loadSession | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 5件パス（unit）。成功系・サーバーの応答は統合試験（PENDING-001） |
| D-057-2::spec_review | D-057-2 | loadSession | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure.md 2章。RPC 名3本・mapper 委譲・DataAccessError）。import: infrastructure/supabase から domain と同じフォルダのみ |
| D-057-2::quality_review | D-057-2 | loadSession | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約45行） |
| D-057-3::implement | D-057-3 | loadScoredRecords | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/supabase/supabase-practice-session-repository.ts（listSessions・loadSession・loadScoredRecords。executeReadQuery でタイムアウト付き） |
| D-057-3::write_test | D-057-3 | loadScoredRecords | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/supabase/supabase-practice-session-repository.test.ts（5件。接続できないホストへの実通信で Communication・RPC 名が admin_ で始まらない） |
| D-057-3::run_test | D-057-3 | loadScoredRecords | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 5件パス（unit）。成功系・サーバーの応答は統合試験（PENDING-001） |
| D-057-3::spec_review | D-057-3 | loadScoredRecords | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design-infrastructure.md 2章。RPC 名3本・mapper 委譲・DataAccessError）。import: infrastructure/supabase から domain と同じフォルダのみ |
| D-057-3::quality_review | D-057-3 | loadScoredRecords | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約45行） |
| D-058-1::implement | D-058-1 | constructor と list | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/local-storage-practice-session-store.ts（list・load・save・markOpened・lastOpenedId）と、一覧の保存形式を分けた src/infrastructure/admin/practice-store-index.ts（200行の目安のため分割＝DS-14） |
| D-058-1::write_test | D-058-1 | constructor と list | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/local-storage-practice-session-store.browser.test.ts（18件。実際の localStorage） |
| D-058-1::run_test | D-058-1 | constructor と list | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 18件パス（browser） |
| D-058-1::spec_review | D-058-1 | constructor と list | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（保存と復元・複数の練習会・容量超過で QUOTA・一覧の破損は空・本体の破損は CORRUPT・保存の時点の一覧を読み直す・キー接頭辞 pickle.practice.＝AC-047・098・099・110）。import ルール違反0件 |
| D-058-1::quality_review | D-058-1 | constructor と list | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（初回レビューで229行の WARNING 1件を検出 → 一覧の保存形式を別ファイルへ分割して修正。ログに名前・本文を出さない試験あり） |
| D-058-2::implement | D-058-2 | load | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/local-storage-practice-session-store.ts（list・load・save・markOpened・lastOpenedId）と、一覧の保存形式を分けた src/infrastructure/admin/practice-store-index.ts（200行の目安のため分割＝DS-14） |
| D-058-2::write_test | D-058-2 | load | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/local-storage-practice-session-store.browser.test.ts（18件。実際の localStorage） |
| D-058-2::run_test | D-058-2 | load | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 18件パス（browser） |
| D-058-2::spec_review | D-058-2 | load | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（保存と復元・複数の練習会・容量超過で QUOTA・一覧の破損は空・本体の破損は CORRUPT・保存の時点の一覧を読み直す・キー接頭辞 pickle.practice.＝AC-047・098・099・110）。import ルール違反0件 |
| D-058-2::quality_review | D-058-2 | load | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（初回レビューで229行の WARNING 1件を検出 → 一覧の保存形式を別ファイルへ分割して修正。ログに名前・本文を出さない試験あり） |
| D-058-3::implement | D-058-3 | save | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/local-storage-practice-session-store.ts（list・load・save・markOpened・lastOpenedId）と、一覧の保存形式を分けた src/infrastructure/admin/practice-store-index.ts（200行の目安のため分割＝DS-14） |
| D-058-3::write_test | D-058-3 | save | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/local-storage-practice-session-store.browser.test.ts（18件。実際の localStorage） |
| D-058-3::run_test | D-058-3 | save | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 18件パス（browser） |
| D-058-3::spec_review | D-058-3 | save | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（保存と復元・複数の練習会・容量超過で QUOTA・一覧の破損は空・本体の破損は CORRUPT・保存の時点の一覧を読み直す・キー接頭辞 pickle.practice.＝AC-047・098・099・110）。import ルール違反0件 |
| D-058-3::quality_review | D-058-3 | save | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（初回レビューで229行の WARNING 1件を検出 → 一覧の保存形式を別ファイルへ分割して修正。ログに名前・本文を出さない試験あり） |
| D-058-4::implement | D-058-4 | markOpened | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/local-storage-practice-session-store.ts（list・load・save・markOpened・lastOpenedId）と、一覧の保存形式を分けた src/infrastructure/admin/practice-store-index.ts（200行の目安のため分割＝DS-14） |
| D-058-4::write_test | D-058-4 | markOpened | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/local-storage-practice-session-store.browser.test.ts（18件。実際の localStorage） |
| D-058-4::run_test | D-058-4 | markOpened | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 18件パス（browser） |
| D-058-4::spec_review | D-058-4 | markOpened | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（保存と復元・複数の練習会・容量超過で QUOTA・一覧の破損は空・本体の破損は CORRUPT・保存の時点の一覧を読み直す・キー接頭辞 pickle.practice.＝AC-047・098・099・110）。import ルール違反0件 |
| D-058-4::quality_review | D-058-4 | markOpened | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（初回レビューで229行の WARNING 1件を検出 → 一覧の保存形式を別ファイルへ分割して修正。ログに名前・本文を出さない試験あり） |
| D-058-5::implement | D-058-5 | lastOpenedId | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/local-storage-practice-session-store.ts（list・load・save・markOpened・lastOpenedId）と、一覧の保存形式を分けた src/infrastructure/admin/practice-store-index.ts（200行の目安のため分割＝DS-14） |
| D-058-5::write_test | D-058-5 | lastOpenedId | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/local-storage-practice-session-store.browser.test.ts（18件。実際の localStorage） |
| D-058-5::run_test | D-058-5 | lastOpenedId | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 18件パス（browser） |
| D-058-5::spec_review | D-058-5 | lastOpenedId | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（保存と復元・複数の練習会・容量超過で QUOTA・一覧の破損は空・本体の破損は CORRUPT・保存の時点の一覧を読み直す・キー接頭辞 pickle.practice.＝AC-047・098・099・110）。import ルール違反0件 |
| D-058-5::quality_review | D-058-5 | lastOpenedId | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（初回レビューで229行の WARNING 1件を検出 → 一覧の保存形式を別ファイルへ分割して修正。ログに名前・本文を出さない試験あり） |
| D-059-1::implement | D-059-1 | toUploadResult | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/practice-upload-result-mapper.ts（toUploadResult・toRemoveResult） |
| D-059-1::write_test | D-059-1 | toUploadResult | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/practice-upload-result-mapper.test.ts（27件） |
| D-059-1::run_test | D-059-1 | toUploadResult | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-upload-result-mapper.test.ts 27件パス（unit） |
| D-059-1::spec_review | D-059-1 | toUploadResult | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（既知コード5種・形の不正は UNEXPECTED・数値は0以上の整数のみ）。import ルール違反0件 |
| D-059-1::quality_review | D-059-1 | toUploadResult | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-059-2::implement | D-059-2 | toRemoveResult | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/practice-upload-result-mapper.ts（toUploadResult・toRemoveResult） |
| D-059-2::write_test | D-059-2 | toRemoveResult | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/practice-upload-result-mapper.test.ts（27件） |
| D-059-2::run_test | D-059-2 | toRemoveResult | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: practice-upload-result-mapper.test.ts 27件パス（unit） |
| D-059-2::spec_review | D-059-2 | toRemoveResult | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（既知コード5種・形の不正は UNEXPECTED・数値は0以上の整数のみ）。import ルール違反0件 |
| D-059-2::quality_review | D-059-2 | toRemoveResult | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-060-1::implement | D-060-1 | upload | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/supabase-practice-upload-gateway.ts（upload・remove） |
| D-060-1::write_test | D-060-1 | upload | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/supabase-practice-upload-gateway.test.ts（6件。接続できないホストへの実通信） |
| D-060-1::run_test | D-060-1 | upload | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 6件パス（unit）。成功系・PIN 検証・ロックは統合試験（PENDING-001） |
| D-060-1::spec_review | D-060-1 | upload | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（COMMUNICATION・例外を送出しない・PIN と本文をログと結果に出さない・タイムアウトつき）。import ルール違反0件 |
| D-060-1::quality_review | D-060-1 | upload | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-060-2::implement | D-060-2 | remove | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/supabase-practice-upload-gateway.ts（upload・remove） |
| D-060-2::write_test | D-060-2 | remove | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/supabase-practice-upload-gateway.test.ts（6件。接続できないホストへの実通信） |
| D-060-2::run_test | D-060-2 | remove | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 6件パス（unit）。成功系・PIN 検証・ロックは統合試験（PENDING-001） |
| D-060-2::spec_review | D-060-2 | remove | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（COMMUNICATION・例外を送出しない・PIN と本文をログと結果に出さない・タイムアウトつき）。import ルール違反0件 |
| D-060-2::quality_review | D-060-2 | remove | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-061-1::implement | D-061-1 | read | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/text-decoder-roster-csv-reader.ts（read・TextDecoderRosterCsvReader） |
| D-061-1::write_test | D-061-1 | read | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/text-decoder-roster-csv-reader.browser.test.ts（9件。実際のバイト列） |
| D-061-1::run_test | D-061-1 | read | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 9件パス（browser）。初回に試験データの Shift_JIS のバイト列（「性別」）の誤りで2件失敗 → 試験データを修正 |
| D-061-1::spec_review | D-061-1 | read | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（UTF-8 BOM あり・なし・Shift_JIS が同じ文字列＝AC-071・1MB超は TOO_LARGE・バイナリは UNREADABLE）。import ルール違反0件 |
| D-061-1::quality_review | D-061-1 | read | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-062-1::implement | D-062-1 | nextInt | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/infrastructure/admin/math-pairing-random.ts（nextInt） |
| D-062-1::write_test | D-062-1 | nextInt | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/infrastructure/admin/math-pairing-random.test.ts（9件） |
| D-062-1::run_test | D-062-1 | nextInt | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 9件パス（unit） |
| D-062-1::spec_review | D-062-1 | nextInt | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（範囲・max が1以上の整数でなければ RangeError）。import ルール違反0件 |
| D-062-1::quality_review | D-062-1 | nextInt | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-063::implement | D-063 | SupabasePracticeSessionRepository の統合試験 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: tests/infrastructure/supabase/supabase-practice-session-repository.integration.test.ts（実RPC。5件。アップロードして読む往復・一覧の順・通算・削除後の除外） |
| D-063::write_test | D-063 | SupabasePracticeSessionRepository の統合試験 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-063::run_test | D-063 | SupabasePracticeSessionRepository の統合試験 | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | Wave17: ⏸ 保留（PENDING-001: 試験用Supabase の接続情報 SUPABASE_TEST_URL が未設定）。作成・型検査・lint は通過。実行すると設定不足で失敗することを確認 |
| D-063::spec_review | D-063 | SupabasePracticeSessionRepository の統合試験 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 設計準拠: delta-design-tests.md 1.3（AC-054・056・058・059・062）。差分0件 |
| D-063::quality_review | D-063 | SupabasePracticeSessionRepository の統合試験 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 品質: ERROR 0件・WARNING 0件（作った練習会は afterAll で削除） |
| D-064::implement | D-064 | SupabasePracticeUploadGateway の統合試験 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: tests/infrastructure/admin/supabase-practice-upload-gateway.integration.test.ts（実RPC。5件。作成→上書き・誤PIN・削除・ログに PIN と本文が出ない） |
| D-064::write_test | D-064 | SupabasePracticeUploadGateway の統合試験 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-064::run_test | D-064 | SupabasePracticeUploadGateway の統合試験 | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | Wave17: ⏸ 保留（PENDING-001: 同上）。作成・型検査・lint は通過 |
| D-064::spec_review | D-064 | SupabasePracticeUploadGateway の統合試験 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 設計準拠: delta-design-tests.md 1.3（AC-050〜056・100）。ロックは他の統合試験を巻き込むため pgTAP に任せる（DS-18） |
| D-064::quality_review | D-064 | SupabasePracticeUploadGateway の統合試験 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 品質: ERROR 0件・WARNING 0件（誤PINは1回だけ。作った練習会は afterAll で削除） |
| D-065::implement | D-065 | practice-ui-state（練習の画面の状態） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/practice-ui-state.ts（PracticeUiState・createPracticeUiState・resetOnSessionChange・ダイアログの型＝DS-11） |
| D-065::write_test | D-065 | practice-ui-state（練習の画面の状態） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/practice-ui-state.test.ts（5件） |
| D-065::run_test | D-065 | practice-ui-state（練習の画面の状態） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-ui-state.test.ts 5件パス（unit） |
| D-065::spec_review | D-065 | practice-ui-state（練習の画面の状態） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（1章の全フィールドと初期値・別の練習会の人のIDを持ち越さない初期化）。import ルール違反0件 |
| D-065::quality_review | D-065 | practice-ui-state（練習の画面の状態） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（約120行） |
| D-066-1::implement | D-066-1 | messageOfPracticeError | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/practice-messages.ts（messageOfPracticeError・messageOfRemoteFailure・messageOfSaveFailure・messageOfImportError・describePairKind・describeMatchup・describeGender。コードの表は Record で網羅） |
| D-066-1::write_test | D-066-1 | messageOfPracticeError | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/practice-messages.test.ts（44件） |
| D-066-1::run_test | D-066-1 | messageOfPracticeError | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-messages.test.ts 44件パス（unit） |
| D-066-1::spec_review | D-066-1 | messageOfPracticeError | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（全コードが日本語・内部コードなし・Locked/PinRejected に秒数・残り回数＝AC-100）。import ルール違反0件 |
| D-066-1::quality_review | D-066-1 | messageOfPracticeError | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-066-2::implement | D-066-2 | messageOfRemoteFailure | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/practice-messages.ts（messageOfPracticeError・messageOfRemoteFailure・messageOfSaveFailure・messageOfImportError・describePairKind・describeMatchup・describeGender。コードの表は Record で網羅） |
| D-066-2::write_test | D-066-2 | messageOfRemoteFailure | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/practice-messages.test.ts（44件） |
| D-066-2::run_test | D-066-2 | messageOfRemoteFailure | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-messages.test.ts 44件パス（unit） |
| D-066-2::spec_review | D-066-2 | messageOfRemoteFailure | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（全コードが日本語・内部コードなし・Locked/PinRejected に秒数・残り回数＝AC-100）。import ルール違反0件 |
| D-066-2::quality_review | D-066-2 | messageOfRemoteFailure | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-066-3::implement | D-066-3 | messageOfSaveFailure | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/practice-messages.ts（messageOfPracticeError・messageOfRemoteFailure・messageOfSaveFailure・messageOfImportError・describePairKind・describeMatchup・describeGender。コードの表は Record で網羅） |
| D-066-3::write_test | D-066-3 | messageOfSaveFailure | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/practice-messages.test.ts（44件） |
| D-066-3::run_test | D-066-3 | messageOfSaveFailure | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-messages.test.ts 44件パス（unit） |
| D-066-3::spec_review | D-066-3 | messageOfSaveFailure | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（全コードが日本語・内部コードなし・Locked/PinRejected に秒数・残り回数＝AC-100）。import ルール違反0件 |
| D-066-3::quality_review | D-066-3 | messageOfSaveFailure | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-066-4::implement | D-066-4 | messageOfImportError | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/practice-messages.ts（messageOfPracticeError・messageOfRemoteFailure・messageOfSaveFailure・messageOfImportError・describePairKind・describeMatchup・describeGender。コードの表は Record で網羅） |
| D-066-4::write_test | D-066-4 | messageOfImportError | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/practice-messages.test.ts（44件） |
| D-066-4::run_test | D-066-4 | messageOfImportError | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-messages.test.ts 44件パス（unit） |
| D-066-4::spec_review | D-066-4 | messageOfImportError | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（全コードが日本語・内部コードなし・Locked/PinRejected に秒数・残り回数＝AC-100）。import ルール違反0件 |
| D-066-4::quality_review | D-066-4 | messageOfImportError | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-066-5::implement | D-066-5 | describePairKind | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/practice-messages.ts（messageOfPracticeError・messageOfRemoteFailure・messageOfSaveFailure・messageOfImportError・describePairKind・describeMatchup・describeGender。コードの表は Record で網羅） |
| D-066-5::write_test | D-066-5 | describePairKind | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/practice-messages.test.ts（44件） |
| D-066-5::run_test | D-066-5 | describePairKind | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-messages.test.ts 44件パス（unit） |
| D-066-5::spec_review | D-066-5 | describePairKind | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（全コードが日本語・内部コードなし・Locked/PinRejected に秒数・残り回数＝AC-100）。import ルール違反0件 |
| D-066-5::quality_review | D-066-5 | describePairKind | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-066-6::implement | D-066-6 | describeMatchup | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/practice-messages.ts（messageOfPracticeError・messageOfRemoteFailure・messageOfSaveFailure・messageOfImportError・describePairKind・describeMatchup・describeGender。コードの表は Record で網羅） |
| D-066-6::write_test | D-066-6 | describeMatchup | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/practice-messages.test.ts（44件） |
| D-066-6::run_test | D-066-6 | describeMatchup | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-messages.test.ts 44件パス（unit） |
| D-066-6::spec_review | D-066-6 | describeMatchup | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（全コードが日本語・内部コードなし・Locked/PinRejected に秒数・残り回数＝AC-100）。import ルール違反0件 |
| D-066-6::quality_review | D-066-6 | describeMatchup | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-066-7::implement | D-066-7 | describeGender | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/practice-messages.ts（messageOfPracticeError・messageOfRemoteFailure・messageOfSaveFailure・messageOfImportError・describePairKind・describeMatchup・describeGender。コードの表は Record で網羅） |
| D-066-7::write_test | D-066-7 | describeGender | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/practice-messages.test.ts（44件） |
| D-066-7::run_test | D-066-7 | describeGender | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: practice-messages.test.ts 44件パス（unit） |
| D-066-7::spec_review | D-066-7 | describeGender | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（全コードが日本語・内部コードなし・Locked/PinRejected に秒数・残り回数＝AC-100）。import ルール違反0件 |
| D-066-7::quality_review | D-066-7 | describeGender | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-067::implement | D-067 | renderScoreControl（点数の部品） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice-score.ts。typecheck・lint 0件 / 品質レビュー指摘Q2（要素配列のundefined除外の不自然な処理）を修正し再レビューPASS |
| D-067::write_test | D-067 | renderScoreControl（点数の部品） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice-score.browser.test.ts（9件） |
| D-067::run_test | D-067 | renderScoreControl（点数の部品） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/presentation/admin/render-practice-score.browser.test.ts 9件パス（browser）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-067::spec_review | D-067 | renderScoreControl（点数の部品） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） / 品質レビュー指摘Q2（要素配列のundefined除外の不自然な処理）を修正し再レビューPASS |
| D-067::quality_review | D-067 | renderScoreControl（点数の部品） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） / 品質レビュー指摘Q2（要素配列のundefined除外の不自然な処理）を修正し再レビューPASS |
| D-068::implement | D-068 | renderRoundCard（ラウンドの表示） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice-round.ts（renderRoundCard・RoundCardInput） |
| D-068::write_test | D-068 | renderRoundCard（ラウンドの表示） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice-round.browser.test.ts（15件） |
| D-068::run_test | D-068 | renderRoundCard（ラウンドの表示） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave11: 15件パス（browser） |
| D-068::spec_review | D-068 | renderRoundCard（ラウンドの表示） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（最新だけ作り直し・入れ替え＝AC-089。過去は閉じた details で点数部品のみ＝gui-design 2.2。入れ替え中は名前がボタンで aria-pressed）。import ルール違反0件。補足: 要素属性は focus-memory と衝突しないよう data-round-number・data-match-court を使用 |
| D-068::quality_review | D-068 | renderRoundCard（ラウンドの表示） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（修正済み指摘1件: data-round・data-court が focus-memory.ts の探索と衝突するため別名にした） |
| D-069::implement | D-069 | renderPlay（試合の画面） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice-play.ts（renderPlay・PlayRenderInput） |
| D-069::write_test | D-069 | renderPlay（試合の画面） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice-play.browser.test.ts（17件） |
| D-069::run_test | D-069 | renderPlay（試合の画面） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave12: 17件パス（browser） |
| D-069::spec_review | D-069 | renderPlay（試合の画面） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（参加者の details・コート数・開始/次のラウンド・人数不足の理由＝AC-078・ラウンドは新しい順で最新だけ操作つき）。設計外の追加: 「全員を選ぶ」「選択を解除」（gui-design 2.2 にある。DS-12）。import ルール違反0件 |
| D-069::quality_review | D-069 | renderPlay（試合の画面） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-070::implement | D-070 | renderRoster（名簿の画面） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice-roster.ts（renderRoster・RosterRenderInput） |
| D-070::write_test | D-070 | renderRoster（名簿の画面） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice-roster.browser.test.ts（15件） |
| D-070::run_test | D-070 | renderRoster（名簿の画面） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave11: 15件パス（browser） |
| D-070::spec_review | D-070 | renderRoster（名簿の画面） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（追加フォーム・CSV 取込と結果・一覧・修正/削除・N/100名・失敗理由＝AC-072〜076）。import ルール違反0件 |
| D-070::quality_review | D-070 | renderRoster（名簿の画面） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（修正済み指摘1件: import の並び） |
| D-071::implement | D-071 | renderSettings（設定の画面） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice-settings.ts（renderSettings・SettingsRenderInput） |
| D-071::write_test | D-071 | renderSettings（設定の画面） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice-settings.browser.test.ts（14件） |
| D-071::run_test | D-071 | renderSettings（設定の画面） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave11: 14件パス（browser） |
| D-071::spec_review | D-071 | renderSettings（設定の画面） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（対戦種類6スイッチを許可/禁止の文字と記号で併記・人ごとの設定・固定ペア解除・拒否理由の alert＝AC-024・028〜032・086）。import ルール違反0件 |
| D-071::quality_review | D-071 | renderSettings（設定の画面） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-072::implement | D-072 | renderStandings（運営の成績の表） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice-standings.ts（renderStandings。入力は rows＝DS-8） |
| D-072::write_test | D-072 | renderStandings（運営の成績の表） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice-standings.browser.test.ts（5件） |
| D-072::run_test | D-072 | renderStandings（運営の成績の表） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: render-practice-standings.browser.test.ts 5件パス（browser） |
| D-072::spec_review | D-072 | renderStandings（運営の成績の表） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（列・並び・0件の文言・caption と th scope・textContent）。import ルール違反0件 |
| D-072::quality_review | D-072 | renderStandings（運営の成績の表） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。閲覧ページとの重複（formatDiff）はページ間 import 禁止のため意図的 |
| D-073::implement | D-073 | renderSessions（練習会の画面） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice-sessions.ts（renderSessions・SessionsRenderInput） |
| D-073::write_test | D-073 | renderSessions（練習会の画面） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice-sessions.browser.test.ts（15件） |
| D-073::run_test | D-073 | renderSessions（練習会の画面） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave11: 15件パス（browser） |
| D-073::spec_review | D-073 | renderSessions（練習会の画面） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（名前・日付の編集・新しい練習会・端末内一覧・アップロードの注記と一覧の各状態＝AC-049・053〜055・107・108・110・111）。import ルール違反0件 |
| D-073::quality_review | D-073 | renderSessions（練習会の画面） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-074::implement | D-074 | renderPracticeDialog（PIN・上書き確認） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice-dialog.ts（renderPracticeDialog・PracticeDialogInput） |
| D-074::write_test | D-074 | renderPracticeDialog（PIN・上書き確認） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice-dialog.browser.test.ts（11件） |
| D-074::run_test | D-074 | renderPracticeDialog（PIN・上書き確認） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave11: 11件パス（browser） |
| D-074::spec_review | D-074 | renderPracticeDialog（PIN・上書き確認） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（3種・PIN 欄は password と autocomplete=off・誤PIN等は role=alert でダイアログは閉じない・送信中の無効化）。import ルール違反0件 |
| D-074::quality_review | D-074 | renderPracticeDialog（PIN・上書き確認） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-075::implement | D-075 | renderPractice（練習の画面の本文） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-practice.ts（renderPractice・PracticeRenderInput。見出し・保存状態・tablist・本文・スケルトン） |
| D-075::write_test | D-075 | renderPractice（練習の画面の本文） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-practice.browser.test.ts（18件） |
| D-075::run_test | D-075 | renderPractice（練習の画面の本文） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 18件パス（browser） |
| D-075::spec_review | D-075 | renderPractice（練習の画面の本文） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（保存できなかったときの role=alert＝AC-098・5つの切り替え・未ログインでも描ける・session が null でスケルトン）。import ルール違反0件 |
| D-075::quality_review | D-075 | renderPractice（練習の画面の本文） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-076-1::implement | D-076-1 | addMember | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-roster.ts（addMember・importCsv・startEditMember・saveMember・removeMember） |
| D-076-1::write_test | D-076-1 | addMember | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-roster.browser.test.ts（19件。実の PracticeWorkspace・InMemoryPracticeSessionStore を使用） |
| D-076-1::run_test | D-076-1 | addMember | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 19件パス（browser） |
| D-076-1::spec_review | D-076-1 | addMember | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-072〜076・ログイン前でも動く＝AC-002）。名前と性別の保存は1回の update で行い片方だけ保存されない。import ルール違反0件 |
| D-076-1::quality_review | D-076-1 | addMember | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。未試験の経路: ファイルの読み取り自体の失敗（実ブラウザで再現できず、スタブを使わない方針のため。catch で UNREADABLE にする実装のみ） |
| D-076-2::implement | D-076-2 | importCsv | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-roster.ts（addMember・importCsv・startEditMember・saveMember・removeMember） |
| D-076-2::write_test | D-076-2 | importCsv | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-roster.browser.test.ts（19件。実の PracticeWorkspace・InMemoryPracticeSessionStore を使用） |
| D-076-2::run_test | D-076-2 | importCsv | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 19件パス（browser） |
| D-076-2::spec_review | D-076-2 | importCsv | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-072〜076・ログイン前でも動く＝AC-002）。名前と性別の保存は1回の update で行い片方だけ保存されない。import ルール違反0件 |
| D-076-2::quality_review | D-076-2 | importCsv | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。未試験の経路: ファイルの読み取り自体の失敗（実ブラウザで再現できず、スタブを使わない方針のため。catch で UNREADABLE にする実装のみ） |
| D-076-3::implement | D-076-3 | startEditMember | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-roster.ts（addMember・importCsv・startEditMember・saveMember・removeMember） |
| D-076-3::write_test | D-076-3 | startEditMember | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-roster.browser.test.ts（19件。実の PracticeWorkspace・InMemoryPracticeSessionStore を使用） |
| D-076-3::run_test | D-076-3 | startEditMember | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 19件パス（browser） |
| D-076-3::spec_review | D-076-3 | startEditMember | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-072〜076・ログイン前でも動く＝AC-002）。名前と性別の保存は1回の update で行い片方だけ保存されない。import ルール違反0件 |
| D-076-3::quality_review | D-076-3 | startEditMember | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。未試験の経路: ファイルの読み取り自体の失敗（実ブラウザで再現できず、スタブを使わない方針のため。catch で UNREADABLE にする実装のみ） |
| D-076-4::implement | D-076-4 | saveMember | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-roster.ts（addMember・importCsv・startEditMember・saveMember・removeMember） |
| D-076-4::write_test | D-076-4 | saveMember | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-roster.browser.test.ts（19件。実の PracticeWorkspace・InMemoryPracticeSessionStore を使用） |
| D-076-4::run_test | D-076-4 | saveMember | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 19件パス（browser） |
| D-076-4::spec_review | D-076-4 | saveMember | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-072〜076・ログイン前でも動く＝AC-002）。名前と性別の保存は1回の update で行い片方だけ保存されない。import ルール違反0件 |
| D-076-4::quality_review | D-076-4 | saveMember | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。未試験の経路: ファイルの読み取り自体の失敗（実ブラウザで再現できず、スタブを使わない方針のため。catch で UNREADABLE にする実装のみ） |
| D-076-5::implement | D-076-5 | removeMember | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-roster.ts（addMember・importCsv・startEditMember・saveMember・removeMember） |
| D-076-5::write_test | D-076-5 | removeMember | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-roster.browser.test.ts（19件。実の PracticeWorkspace・InMemoryPracticeSessionStore を使用） |
| D-076-5::run_test | D-076-5 | removeMember | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 19件パス（browser） |
| D-076-5::spec_review | D-076-5 | removeMember | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-072〜076・ログイン前でも動く＝AC-002）。名前と性別の保存は1回の update で行い片方だけ保存されない。import ルール違反0件 |
| D-076-5::quality_review | D-076-5 | removeMember | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。未試験の経路: ファイルの読み取り自体の失敗（実ブラウザで再現できず、スタブを使わない方針のため。catch で UNREADABLE にする実装のみ） |
| D-077-1::implement | D-077-1 | toggleParticipant | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-play.ts（toggleParticipant・setCourtCount・startRound・redoRound・startSwap・pickSwap・cancelSwap・recordScore ほか selectAllParticipants・clearParticipants＝DS-12） |
| D-077-1::write_test | D-077-1 | toggleParticipant | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-play.browser.test.ts（41件。点数の属性の改ざん10種を含む） |
| D-077-1::run_test | D-077-1 | toggleParticipant | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 41件パス（browser） |
| D-077-1::spec_review | D-077-1 | toggleParticipant | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-011・016〜018・037・038・078・092・094・095）。data-delta・data-side・data-round・data-court の改ざんを無視。import ルール違反0件 |
| D-077-1::quality_review | D-077-1 | toggleParticipant | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-077-2::implement | D-077-2 | setCourtCount | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-play.ts（toggleParticipant・setCourtCount・startRound・redoRound・startSwap・pickSwap・cancelSwap・recordScore ほか selectAllParticipants・clearParticipants＝DS-12） |
| D-077-2::write_test | D-077-2 | setCourtCount | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-play.browser.test.ts（41件。点数の属性の改ざん10種を含む） |
| D-077-2::run_test | D-077-2 | setCourtCount | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 41件パス（browser） |
| D-077-2::spec_review | D-077-2 | setCourtCount | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-011・016〜018・037・038・078・092・094・095）。data-delta・data-side・data-round・data-court の改ざんを無視。import ルール違反0件 |
| D-077-2::quality_review | D-077-2 | setCourtCount | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-077-3::implement | D-077-3 | startRound | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-play.ts（toggleParticipant・setCourtCount・startRound・redoRound・startSwap・pickSwap・cancelSwap・recordScore ほか selectAllParticipants・clearParticipants＝DS-12） |
| D-077-3::write_test | D-077-3 | startRound | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-play.browser.test.ts（41件。点数の属性の改ざん10種を含む） |
| D-077-3::run_test | D-077-3 | startRound | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 41件パス（browser） |
| D-077-3::spec_review | D-077-3 | startRound | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-011・016〜018・037・038・078・092・094・095）。data-delta・data-side・data-round・data-court の改ざんを無視。import ルール違反0件 |
| D-077-3::quality_review | D-077-3 | startRound | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-077-4::implement | D-077-4 | redoRound | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-play.ts（toggleParticipant・setCourtCount・startRound・redoRound・startSwap・pickSwap・cancelSwap・recordScore ほか selectAllParticipants・clearParticipants＝DS-12） |
| D-077-4::write_test | D-077-4 | redoRound | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-play.browser.test.ts（41件。点数の属性の改ざん10種を含む） |
| D-077-4::run_test | D-077-4 | redoRound | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 41件パス（browser） |
| D-077-4::spec_review | D-077-4 | redoRound | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-011・016〜018・037・038・078・092・094・095）。data-delta・data-side・data-round・data-court の改ざんを無視。import ルール違反0件 |
| D-077-4::quality_review | D-077-4 | redoRound | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-077-5::implement | D-077-5 | startSwap | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-play.ts（toggleParticipant・setCourtCount・startRound・redoRound・startSwap・pickSwap・cancelSwap・recordScore ほか selectAllParticipants・clearParticipants＝DS-12） |
| D-077-5::write_test | D-077-5 | startSwap | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-play.browser.test.ts（41件。点数の属性の改ざん10種を含む） |
| D-077-5::run_test | D-077-5 | startSwap | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 41件パス（browser） |
| D-077-5::spec_review | D-077-5 | startSwap | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-011・016〜018・037・038・078・092・094・095）。data-delta・data-side・data-round・data-court の改ざんを無視。import ルール違反0件 |
| D-077-5::quality_review | D-077-5 | startSwap | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-077-6::implement | D-077-6 | pickSwap | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-play.ts（toggleParticipant・setCourtCount・startRound・redoRound・startSwap・pickSwap・cancelSwap・recordScore ほか selectAllParticipants・clearParticipants＝DS-12） |
| D-077-6::write_test | D-077-6 | pickSwap | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-play.browser.test.ts（41件。点数の属性の改ざん10種を含む） |
| D-077-6::run_test | D-077-6 | pickSwap | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 41件パス（browser） |
| D-077-6::spec_review | D-077-6 | pickSwap | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-011・016〜018・037・038・078・092・094・095）。data-delta・data-side・data-round・data-court の改ざんを無視。import ルール違反0件 |
| D-077-6::quality_review | D-077-6 | pickSwap | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-077-7::implement | D-077-7 | cancelSwap | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-play.ts（toggleParticipant・setCourtCount・startRound・redoRound・startSwap・pickSwap・cancelSwap・recordScore ほか selectAllParticipants・clearParticipants＝DS-12） |
| D-077-7::write_test | D-077-7 | cancelSwap | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-play.browser.test.ts（41件。点数の属性の改ざん10種を含む） |
| D-077-7::run_test | D-077-7 | cancelSwap | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 41件パス（browser） |
| D-077-7::spec_review | D-077-7 | cancelSwap | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-011・016〜018・037・038・078・092・094・095）。data-delta・data-side・data-round・data-court の改ざんを無視。import ルール違反0件 |
| D-077-7::quality_review | D-077-7 | cancelSwap | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-077-8::implement | D-077-8 | recordScore | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-play.ts（toggleParticipant・setCourtCount・startRound・redoRound・startSwap・pickSwap・cancelSwap・recordScore ほか selectAllParticipants・clearParticipants＝DS-12） |
| D-077-8::write_test | D-077-8 | recordScore | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-play.browser.test.ts（41件。点数の属性の改ざん10種を含む） |
| D-077-8::run_test | D-077-8 | recordScore | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 41件パス（browser） |
| D-077-8::spec_review | D-077-8 | recordScore | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-011・016〜018・037・038・078・092・094・095）。data-delta・data-side・data-round・data-court の改ざんを無視。import ルール違反0件 |
| D-077-8::quality_review | D-077-8 | recordScore | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-078-1::implement | D-078-1 | toggleMatchup | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-settings.ts（toggleMatchup・openMemberSettings・togglePairKind・toggleAvoidPair・toggleAvoidOpponent・setFixedPartner） |
| D-078-1::write_test | D-078-1 | toggleMatchup | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-settings.browser.test.ts（29件） |
| D-078-1::run_test | D-078-1 | toggleMatchup | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 29件パス（browser） |
| D-078-1::spec_review | D-078-1 | toggleMatchup | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-024・028〜032・084・086。data-kind の改ざんを無視）。固定ペアは同じ相手をもう一度指定すると解除（DS-13）。import ルール違反0件 |
| D-078-1::quality_review | D-078-1 | toggleMatchup | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-078-2::implement | D-078-2 | openMemberSettings | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-settings.ts（toggleMatchup・openMemberSettings・togglePairKind・toggleAvoidPair・toggleAvoidOpponent・setFixedPartner） |
| D-078-2::write_test | D-078-2 | openMemberSettings | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-settings.browser.test.ts（29件） |
| D-078-2::run_test | D-078-2 | openMemberSettings | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 29件パス（browser） |
| D-078-2::spec_review | D-078-2 | openMemberSettings | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-024・028〜032・084・086。data-kind の改ざんを無視）。固定ペアは同じ相手をもう一度指定すると解除（DS-13）。import ルール違反0件 |
| D-078-2::quality_review | D-078-2 | openMemberSettings | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-078-3::implement | D-078-3 | togglePairKind | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-settings.ts（toggleMatchup・openMemberSettings・togglePairKind・toggleAvoidPair・toggleAvoidOpponent・setFixedPartner） |
| D-078-3::write_test | D-078-3 | togglePairKind | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-settings.browser.test.ts（29件） |
| D-078-3::run_test | D-078-3 | togglePairKind | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 29件パス（browser） |
| D-078-3::spec_review | D-078-3 | togglePairKind | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-024・028〜032・084・086。data-kind の改ざんを無視）。固定ペアは同じ相手をもう一度指定すると解除（DS-13）。import ルール違反0件 |
| D-078-3::quality_review | D-078-3 | togglePairKind | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-078-4::implement | D-078-4 | toggleAvoidPair | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-settings.ts（toggleMatchup・openMemberSettings・togglePairKind・toggleAvoidPair・toggleAvoidOpponent・setFixedPartner） |
| D-078-4::write_test | D-078-4 | toggleAvoidPair | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-settings.browser.test.ts（29件） |
| D-078-4::run_test | D-078-4 | toggleAvoidPair | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 29件パス（browser） |
| D-078-4::spec_review | D-078-4 | toggleAvoidPair | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-024・028〜032・084・086。data-kind の改ざんを無視）。固定ペアは同じ相手をもう一度指定すると解除（DS-13）。import ルール違反0件 |
| D-078-4::quality_review | D-078-4 | toggleAvoidPair | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-078-5::implement | D-078-5 | toggleAvoidOpponent | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-settings.ts（toggleMatchup・openMemberSettings・togglePairKind・toggleAvoidPair・toggleAvoidOpponent・setFixedPartner） |
| D-078-5::write_test | D-078-5 | toggleAvoidOpponent | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-settings.browser.test.ts（29件） |
| D-078-5::run_test | D-078-5 | toggleAvoidOpponent | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 29件パス（browser） |
| D-078-5::spec_review | D-078-5 | toggleAvoidOpponent | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-024・028〜032・084・086。data-kind の改ざんを無視）。固定ペアは同じ相手をもう一度指定すると解除（DS-13）。import ルール違反0件 |
| D-078-5::quality_review | D-078-5 | toggleAvoidOpponent | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-078-6::implement | D-078-6 | setFixedPartner | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-settings.ts（toggleMatchup・openMemberSettings・togglePairKind・toggleAvoidPair・toggleAvoidOpponent・setFixedPartner） |
| D-078-6::write_test | D-078-6 | setFixedPartner | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-settings.browser.test.ts（29件） |
| D-078-6::run_test | D-078-6 | setFixedPartner | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 29件パス（browser） |
| D-078-6::spec_review | D-078-6 | setFixedPartner | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-024・028〜032・084・086。data-kind の改ざんを無視）。固定ペアは同じ相手をもう一度指定すると解除（DS-13）。import ルール違反0件 |
| D-078-6::quality_review | D-078-6 | setFixedPartner | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-079-1::implement | D-079-1 | askUpload | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-remote.ts（askUpload・askDelete・refreshRemote・loadRemote・confirmDialog・cancelDialog） |
| D-079-1::write_test | D-079-1 | askUpload | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-remote.browser.test.ts（23件。実の PracticeRemoteService・RecordingPracticeUploadGateway・InMemoryPracticeSessionRepository を使用） |
| D-079-1::run_test | D-079-1 | askUpload | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 23件パス（browser） |
| D-079-1::spec_review | D-079-1 | askUpload | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（PIN 欄は確定の直前に取り出して空＝AC-050・誤PIN・ロック・通信失敗でダイアログは閉じない＝AC-052・100・上書き確認と取消＝AC-102・読み込み後に続きを記録＝AC-101）。PIN を ui・通知に残さない試験あり。import ルール違反0件 |
| D-079-1::quality_review | D-079-1 | askUpload | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-079-2::implement | D-079-2 | askDelete | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-remote.ts（askUpload・askDelete・refreshRemote・loadRemote・confirmDialog・cancelDialog） |
| D-079-2::write_test | D-079-2 | askDelete | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-remote.browser.test.ts（23件。実の PracticeRemoteService・RecordingPracticeUploadGateway・InMemoryPracticeSessionRepository を使用） |
| D-079-2::run_test | D-079-2 | askDelete | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 23件パス（browser） |
| D-079-2::spec_review | D-079-2 | askDelete | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（PIN 欄は確定の直前に取り出して空＝AC-050・誤PIN・ロック・通信失敗でダイアログは閉じない＝AC-052・100・上書き確認と取消＝AC-102・読み込み後に続きを記録＝AC-101）。PIN を ui・通知に残さない試験あり。import ルール違反0件 |
| D-079-2::quality_review | D-079-2 | askDelete | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-079-3::implement | D-079-3 | refreshRemote | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-remote.ts（askUpload・askDelete・refreshRemote・loadRemote・confirmDialog・cancelDialog） |
| D-079-3::write_test | D-079-3 | refreshRemote | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-remote.browser.test.ts（23件。実の PracticeRemoteService・RecordingPracticeUploadGateway・InMemoryPracticeSessionRepository を使用） |
| D-079-3::run_test | D-079-3 | refreshRemote | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 23件パス（browser） |
| D-079-3::spec_review | D-079-3 | refreshRemote | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（PIN 欄は確定の直前に取り出して空＝AC-050・誤PIN・ロック・通信失敗でダイアログは閉じない＝AC-052・100・上書き確認と取消＝AC-102・読み込み後に続きを記録＝AC-101）。PIN を ui・通知に残さない試験あり。import ルール違反0件 |
| D-079-3::quality_review | D-079-3 | refreshRemote | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-079-4::implement | D-079-4 | loadRemote | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-remote.ts（askUpload・askDelete・refreshRemote・loadRemote・confirmDialog・cancelDialog） |
| D-079-4::write_test | D-079-4 | loadRemote | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-remote.browser.test.ts（23件。実の PracticeRemoteService・RecordingPracticeUploadGateway・InMemoryPracticeSessionRepository を使用） |
| D-079-4::run_test | D-079-4 | loadRemote | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 23件パス（browser） |
| D-079-4::spec_review | D-079-4 | loadRemote | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（PIN 欄は確定の直前に取り出して空＝AC-050・誤PIN・ロック・通信失敗でダイアログは閉じない＝AC-052・100・上書き確認と取消＝AC-102・読み込み後に続きを記録＝AC-101）。PIN を ui・通知に残さない試験あり。import ルール違反0件 |
| D-079-4::quality_review | D-079-4 | loadRemote | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-079-5::implement | D-079-5 | confirmDialog | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-remote.ts（askUpload・askDelete・refreshRemote・loadRemote・confirmDialog・cancelDialog） |
| D-079-5::write_test | D-079-5 | confirmDialog | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-remote.browser.test.ts（23件。実の PracticeRemoteService・RecordingPracticeUploadGateway・InMemoryPracticeSessionRepository を使用） |
| D-079-5::run_test | D-079-5 | confirmDialog | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 23件パス（browser） |
| D-079-5::spec_review | D-079-5 | confirmDialog | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（PIN 欄は確定の直前に取り出して空＝AC-050・誤PIN・ロック・通信失敗でダイアログは閉じない＝AC-052・100・上書き確認と取消＝AC-102・読み込み後に続きを記録＝AC-101）。PIN を ui・通知に残さない試験あり。import ルール違反0件 |
| D-079-5::quality_review | D-079-5 | confirmDialog | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-079-6::implement | D-079-6 | cancelDialog | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice-remote.ts（askUpload・askDelete・refreshRemote・loadRemote・confirmDialog・cancelDialog） |
| D-079-6::write_test | D-079-6 | cancelDialog | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice-remote.browser.test.ts（23件。実の PracticeRemoteService・RecordingPracticeUploadGateway・InMemoryPracticeSessionRepository を使用） |
| D-079-6::run_test | D-079-6 | cancelDialog | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave13: 23件パス（browser） |
| D-079-6::spec_review | D-079-6 | cancelDialog | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（PIN 欄は確定の直前に取り出して空＝AC-050・誤PIN・ロック・通信失敗でダイアログは閉じない＝AC-052・100・上書き確認と取消＝AC-102・読み込み後に続きを記録＝AC-101）。PIN を ui・通知に残さない試験あり。import ルール違反0件 |
| D-079-6::quality_review | D-079-6 | cancelDialog | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-080-1::implement | D-080-1 | dispatchPracticeAction | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice.ts（dispatchPracticeAction・handlePracticeInput・submitPracticeForm）と handler-practice-roster.ts に cancelEditMember を追加（DS-14） |
| D-080-1::write_test | D-080-1 | dispatchPracticeAction | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice.browser.test.ts（58件）。handler-practice-roster.browser.test.ts に cancelEditMember の1件を追加（計20件） |
| D-080-1::run_test | D-080-1 | dispatchPracticeAction | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 58件パス（browser）。初回に属性 member=99999999999999999999（安全でない整数）を受け付けて再描画した → 安全な整数だけを受けるよう修正 |
| D-080-1::spec_review | D-080-1 | dispatchPracticeAction | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（practice- 以外は false・未知の practice-* は無視・入力欄は再描画しない・4つのフォームを振り分け・属性の改ざんを無視）。名前・日付を空にした入力を理由つきで拒否（DS-14）。import ルール違反0件 |
| D-080-1::quality_review | D-080-1 | dispatchPracticeAction | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（修正済み指摘: return 式のカンマ連結・擬似要素の生成をやめて読みやすく整理） |
| D-080-2::implement | D-080-2 | handlePracticeInput | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice.ts（dispatchPracticeAction・handlePracticeInput・submitPracticeForm）と handler-practice-roster.ts に cancelEditMember を追加（DS-14） |
| D-080-2::write_test | D-080-2 | handlePracticeInput | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice.browser.test.ts（58件）。handler-practice-roster.browser.test.ts に cancelEditMember の1件を追加（計20件） |
| D-080-2::run_test | D-080-2 | handlePracticeInput | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 58件パス（browser）。初回に属性 member=99999999999999999999（安全でない整数）を受け付けて再描画した → 安全な整数だけを受けるよう修正 |
| D-080-2::spec_review | D-080-2 | handlePracticeInput | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（practice- 以外は false・未知の practice-* は無視・入力欄は再描画しない・4つのフォームを振り分け・属性の改ざんを無視）。名前・日付を空にした入力を理由つきで拒否（DS-14）。import ルール違反0件 |
| D-080-2::quality_review | D-080-2 | handlePracticeInput | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（修正済み指摘: return 式のカンマ連結・擬似要素の生成をやめて読みやすく整理） |
| D-080-3::implement | D-080-3 | submitPracticeForm | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-practice.ts（dispatchPracticeAction・handlePracticeInput・submitPracticeForm）と handler-practice-roster.ts に cancelEditMember を追加（DS-14） |
| D-080-3::write_test | D-080-3 | submitPracticeForm | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/handler-practice.browser.test.ts（58件）。handler-practice-roster.browser.test.ts に cancelEditMember の1件を追加（計20件） |
| D-080-3::run_test | D-080-3 | submitPracticeForm | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 58件パス（browser）。初回に属性 member=99999999999999999999（安全でない整数）を受け付けて再描画した → 安全な整数だけを受けるよう修正 |
| D-080-3::spec_review | D-080-3 | submitPracticeForm | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（practice- 以外は false・未知の practice-* は無視・入力欄は再描画しない・4つのフォームを振り分け・属性の改ざんを無視）。名前・日付を空にした入力を理由つきで拒否（DS-14）。import ルール違反0件 |
| D-080-3::quality_review | D-080-3 | submitPracticeForm | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件（修正済み指摘: return 式のカンマ連結・擬似要素の生成をやめて読みやすく整理） |
| D-081::implement | D-081 | routing.ts（運営）に practice を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/routing.ts（AdminRoute・ADMIN_TAB_ROUTES・#/practice を認証によらず practice）。型検査のため render-admin-app.ts の TAB_LABELS に practice を先行追加（DS-11） |
| D-081::write_test | D-081 | routing.ts（運営）に practice を追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/routing.test.ts（更新） |
| D-081::run_test | D-081 | routing.ts（運営）に practice を追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: routing.test.ts 46件パス（unit）。render-admin-app.browser.test.ts の期待値（タブ6つ・href6つ）を更新して84件パス（browser） |
| D-081::spec_review | D-081 | routing.ts（運営）に practice を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（1.1。#/practice 以外の未認証はlogin・認証済みの空・不明は progress）。import ルール違反0件 |
| D-081::quality_review | D-081 | routing.ts（運営）に practice を追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-082::implement | D-082 | ui-state.ts に practice を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/ui-state.ts（AdminUiState.practice・createAdminUiState が createPracticeUiState を呼ぶ） |
| D-082::write_test | D-082 | ui-state.ts に practice を追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/ui-state.test.ts（更新: 初期値に practice を追加＋3件追加。計7件） |
| D-082::run_test | D-082 | ui-state.ts に practice を追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave12: 7件パス（unit） |
| D-082::spec_review | D-082 | ui-state.ts に practice を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（1.3。既存フィールドの初期値は不変）。import ルール違反0件 |
| D-082::quality_review | D-082 | ui-state.ts に practice を追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-083::implement | D-083 | handler-support.ts の AdminServices に practice を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/handler-support.ts（AdminServices に practice: PracticeServices を必須で追加。ActionContext は不変） |
| D-083::write_test | D-083 | handler-support.ts の AdminServices に practice を追加 | テスト実装 | ➖ skip | — | 型の追加のみ（実行ロジックなし）でタスクのテストファイルなし。検証は tsc と、後続の D-105（試験キット）・D-091（組み立て）で行う |
| D-083::run_test | D-083 | handler-support.ts の AdminServices に practice を追加 | テスト実行 | ➖ skip | — | 型の追加のみ（実行ロジックなし）でタスクのテストファイルなし。検証は tsc と、後続の D-105（試験キット）・D-091（組み立て）で行う |
| D-083::spec_review | D-083 | handler-support.ts の AdminServices に practice を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（1.4）。import: presentation→application（許可）。後続タスク由来の型エラー3件（main.ts＝D-091・admin-handler-kit.ts＝D-105・handlers.integration.browser.test.ts＝D-106）は必須フィールドの追加による想定内 |
| D-083::quality_review | D-083 | handler-support.ts の AdminServices に practice を追加 | コード品質レビュー | ➖ skip | — | 型の追加のみ（実行ロジックなし）でタスクのテストファイルなし。検証は tsc と、後続の D-105（試験キット）・D-091（組み立て）で行う |
| D-084::implement | D-084 | handler-dispatch.ts に practice の振り分けを追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: src/presentation/admin/handler-dispatch.ts: dispatchAction の先頭で dispatchPracticeAction を呼び、true なら終了（既存の振り分けは不変） |
| D-084::write_test | D-084 | handler-dispatch.ts に practice の振り分けを追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | tests/presentation/admin/handler-dispatch.browser.test.ts に7件を追加（practice-view の切り替え・ログイン前でも動く・未知の practice-* の無視・不正な view・改ざんした ID・既存の toggle-pin の不変） |
| D-084::run_test | D-084 | handler-dispatch.ts に practice の振り分けを追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: handler-dispatch.browser.test.ts 31件パス（追加7件。browser 全体 1619 件パス） |
| D-084::spec_review | D-084 | handler-dispatch.ts に practice の振り分けを追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 設計準拠: delta-design-existing-changes.md 1.5 を照合。差分0件 |
| D-084::quality_review | D-084 | handler-dispatch.ts に practice の振り分けを追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave17: 品質: ERROR 0件・WARNING 0件（既存の関数は不変。import は presentation 内） |
| D-085::implement | D-085 | handler-actions.ts の logout に練習のダイアログの片付けを追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: src/presentation/admin/handler-actions.ts: logout が練習のダイアログと PIN 欄を閉じる（handler-practice-remote.ts の closeDialog を export して再利用。dialogError・dialogBusy も初期化。DS-19）。PracticeWorkspace には触れない |
| D-085::write_test | D-085 | handler-actions.ts の logout に練習のダイアログの片付けを追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | tests/presentation/admin/handler-actions.browser.test.ts に2件を追加（ダイアログ・PIN・エラー・送信中が初期化され端末内の練習会は残る／練習のダイアログがなければ画面の切り替え状態は不変） |
| D-085::run_test | D-085 | handler-actions.ts の logout に練習のダイアログの片付けを追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: handler-actions.browser.test.ts 94件パス（追加2件） |
| D-085::spec_review | D-085 | handler-actions.ts の logout に練習のダイアログの片付けを追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 設計準拠: delta-design-existing-changes.md 1.7 を照合。差分0件（設計の3項目に加え、エラー・送信中の初期化を共通の closeDialog で行う。DS-19） |
| D-085::quality_review | D-085 | handler-actions.ts の logout に練習のダイアログの片付けを追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 品質: 指摘1件（ERROR）→ 修正 → 再レビュー PASS。指摘: logout に同じ初期化の関数を重複して書き、dialogError・dialogBusy が残る（デッドな重複）→ 既存の closeDialog を export して再利用。エラー処理: 例外を扱わない純粋な状態の初期化で、握りつぶしなし |
| D-086::implement | D-086 | handlers.ts に練習の入力・フォーム・キャンセル・購読を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/presentation/admin/handlers.ts: onSubmit（practice-* フォーム）・onInput・onChange（取込ファイル・コート数・日付）・onCancel（練習のダイアログ）・購読と解除を追加。既存の分岐は不変 |
| D-086::write_test | D-086 | handlers.ts に練習の入力・フォーム・キャンセル・購読を追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | tests/presentation/admin/handlers.browser.test.ts に 15 件を追加（ログイン前の #/practice・入力・Enter・性別・コート数・範囲外・CSV・引き継ぎ・日付・PIN の Enter・Escape・未知の入力・購読・解除・既存分岐の不変） |
| D-086::run_test | D-086 | handlers.ts に練習の入力・フォーム・キャンセル・購読を追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave15: handlers.browser.test.ts 全件パス（browser 全体 1611 件パス） |
| D-086::spec_review | D-086 | handlers.ts に練習の入力・フォーム・キャンセル・購読を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-existing-changes.md 1.6 の onSubmit・onInput・onChange・onCancel・購読を1項目ずつ照合。DS-14(c)・DS-15(a) の補足どおり。テスト観点（practice 分岐・購読と解除・既存分岐の不変）をすべて網羅。 差分0件。importルール違反0件 |
| D-086::quality_review | D-086 | handlers.ts に練習の入力・フォーム・キャンセル・購読を追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。handlers.ts は 290 行台（既存の長さ。追加は同一パターンの分岐）。try/catch の握りつぶしなし（run 経由） |
| D-087::implement | D-087 | render-login.ts に練習の入口のリンクを追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: src/presentation/admin/render-login.ts: フォームの下・参加者向けページのリンクの上に「練習（PINなしで使えます）」のリンク（href=#/practice）を追加。文言は PRACTICE_LINK_TEXT |
| D-087::write_test | D-087 | render-login.ts に練習の入口のリンクを追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | tests/presentation/admin/render-login.browser.test.ts に2件を追加（練習のリンクの文言・href・フォームの下・リンクが2つ／フォームと見出しが不変）。既存の1件は参加者向けリンクを href で選ぶよう更新 |
| D-087::run_test | D-087 | render-login.ts に練習の入口のリンクを追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: render-login.browser.test.ts 全件パス（追加2件） |
| D-087::spec_review | D-087 | render-login.ts に練習の入口のリンクを追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 設計準拠: delta-design-existing-changes.md 1.8 を照合。差分0件 |
| D-087::quality_review | D-087 | render-login.ts に練習の入口のリンクを追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 品質: ERROR 0件・WARNING 0件（文言を定数化・presentation 内の import のみ） |
| D-088::implement | D-088 | render-admin-app.ts に練習の画面・6つ目のタブ・ダイアログを追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/admin/render-admin-app.ts（AdminRenderContext.practice・practiceScreen・未ログインの簡素なヘッダー・練習のダイアログの描画・restoreFocus の判定） |
| D-088::write_test | D-088 | render-admin-app.ts に練習の画面・6つ目のタブ・ダイアログを追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/admin/render-admin-app.browser.test.ts（更新: contextOf に practice を追加＋練習の試験15件を追加。計101件） |
| D-088::run_test | D-088 | render-admin-app.ts に練習の画面・6つ目のタブ・ダイアログを追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave14: 101件パス（browser） |
| D-088::spec_review | D-088 | render-admin-app.ts に練習の画面・6つ目のタブ・ダイアログを追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（1.2。6タブ・未認証でも練習を描く＝AC-001・ログイン済みは既存のヘッダーとタブバー・練習のダイアログは showModal で開いている間フォーカスを戻さない・既存画面は不変）。import ルール違反0件 |
| D-088::quality_review | D-088 | render-admin-app.ts に練習の画面・6つ目のタブ・ダイアログを追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-091::implement | D-091 | 運営ページ main.ts に練習の具象クラスの組み立てを追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/presentation/admin/main.ts: LocalStoragePracticeSessionStore・PairingPlanner(MathPairingRandom)・PracticeWorkspace・PracticeRoundService・PracticeRosterImportService・PracticeRemoteService を組み立て、services.practice と描画入力の practice に渡す。practiceWorkspace.start() を bindAdminHandlers の前に呼ぶ。resolveLocalStorage・MAX_ROSTER_CSV_BYTES を追加 |
| D-091::write_test | D-091 | 運営ページ main.ts に練習の具象クラスの組み立てを追加 | テスト実装 | ➖ skip | — | コンポジションルートは専用の単体試験を持たない。通し試験（D-110）・型検査・lint・ビルドで検証 |
| D-091::run_test | D-091 | 運営ページ main.ts に練習の具象クラスの組み立てを追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/ の型検査0件・lint 0件（Wave16）。npm run build は tests/ の型エラー（D-106・D-107・D-108＝Wave18）が解消するまで通らないため、最終確認で実行する |
| D-091::spec_review | D-091 | 運営ページ main.ts に練習の具象クラスの組み立てを追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-existing-changes.md 1.9（組み立て・start の位置・渡す値・タイムアウト）を1項目ずつ照合 差分0件。importルール違反なし（SQL） |
| D-091::quality_review | D-091 | 運営ページ main.ts に練習の具象クラスの組み立てを追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。定数化（MAX_ROSTER_CSV_BYTES）・コンポジションルートに分岐なし |
| D-092-1::implement | D-092-1 | formatPracticeDate | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/viewer/practice-view-text.ts。typecheck・lint 0件 |
| D-092-1::write_test | D-092-1 | formatPracticeDate | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/viewer/practice-view-text.test.ts（13件） |
| D-092-1::run_test | D-092-1 | formatPracticeDate | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/presentation/viewer/practice-view-text.test.ts 13件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-092-1::spec_review | D-092-1 | formatPracticeDate | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-092-1::quality_review | D-092-1 | formatPracticeDate | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-093::implement | D-093 | renderStandingsTable（閲覧の成績の表） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/viewer/render-practice-standings.ts（renderStandingsTable）・practice-view-text.ts に STANDINGS_COLUMNS・formatPointDiff を追加（DS-8） |
| D-093::write_test | D-093 | renderStandingsTable（閲覧の成績の表） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/viewer/render-practice-standings.browser.test.ts（6件）・practice-view-text.test.ts に追記 |
| D-093::run_test | D-093 | renderStandingsTable（閲覧の成績の表） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: render-practice-standings 6件パス（browser）・practice-view-text 18件パス（unit） |
| D-093::spec_review | D-093 | renderStandingsTable（閲覧の成績の表） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（列・並び・0件・caption・th scope・連番の順位）。import ルール違反0件 |
| D-093::quality_review | D-093 | renderStandingsTable（閲覧の成績の表） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-094::implement | D-094 | renderPracticeList（練習日の一覧） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/viewer/render-practice-list.ts（renderPracticeList。DS-1 に合わせ now を受け取る＝DS-8）・formatSessionCounts |
| D-094::write_test | D-094 | renderPracticeList（練習日の一覧） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/viewer/render-practice-list.browser.test.ts（8件） |
| D-094::run_test | D-094 | renderPracticeList（練習日の一覧） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave8: render-practice-list.browser.test.ts 8件パス（browser）。項目の高さ48px以上は CSS（D-101）追加後に確認 |
| D-094::spec_review | D-094 | renderPracticeList（練習日の一覧） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-058・060・061。data-id・id・button）。import ルール違反0件 |
| D-094::quality_review | D-094 | renderPracticeList（練習日の一覧） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-095::implement | D-095 | renderPracticeDetail（日別の画面） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/viewer/render-practice-detail.ts（renderPracticeDetail。now を受け取る＝DS-10）・practice-view-text.ts に文言と formatRoundTitle・formatCourtLabel を追加 |
| D-095::write_test | D-095 | renderPracticeDetail（日別の画面） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/viewer/render-practice-detail.browser.test.ts（15件）・practice-view-text.test.ts に追記 |
| D-095::run_test | D-095 | renderPracticeDetail（日別の画面） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave9: render-practice-detail 15件パス（browser）・practice-view-text 20件パス（unit） |
| D-095::spec_review | D-095 | renderPracticeDetail（日別の画面） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（AC-059・060。コート・ペア・点数・休み・その日の成績・削除済みの人の名前・読み込み中/見つからない/失敗）。import ルール違反0件 |
| D-095::quality_review | D-095 | renderPracticeDetail（日別の画面） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-096::implement | D-096 | renderPracticeScreen（練習タブの全体） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/viewer/render-practice.ts（renderPracticeScreen・PracticeScreenInput・PracticeTabView） |
| D-096::write_test | D-096 | renderPracticeScreen（練習タブの全体） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/viewer/render-practice.browser.test.ts（19件） |
| D-096::run_test | D-096 | renderPracticeScreen（練習タブの全体） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: render-practice.browser.test.ts 19件パス（browser） |
| D-096::spec_review | D-096 | renderPracticeScreen（練習タブの全体） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（切り替え・更新ボタン・フッターの取得時刻・Loading・Failed・AC-060 の操作の網羅）。import ルール違反0件 |
| D-096::quality_review | D-096 | renderPracticeScreen（練習タブの全体） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-097-1::implement | D-097-1 | handlePracticeAction | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/viewer/handler-practice.ts（handlePracticeAction・PracticeHandlerContext） |
| D-097-1::write_test | D-097-1 | handlePracticeAction | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/viewer/handler-practice.browser.test.ts（29件） |
| D-097-1::run_test | D-097-1 | handlePracticeAction | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave10: handler-practice.browser.test.ts 29件パス（browser）。初回1件失敗（試験の大文字IDが数字だけで同じ値だった。試験データを修正） |
| D-097-1::spec_review | D-097-1 | handlePracticeAction | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（refresh・open・back・show・改ざん無視・load は更新のときだけ＝AC-103）。import ルール違反0件 |
| D-097-1::quality_review | D-097-1 | handlePracticeAction | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-098::implement | D-098 | round-navigation.ts に RoundScreen 型を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/viewer/round-navigation.ts。typecheck・lint 0件 |
| D-098::write_test | D-098 | round-navigation.ts に RoundScreen 型を追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/application/viewer/round-navigation.test.ts（28件） |
| D-098::run_test | D-098 | round-navigation.ts に RoundScreen 型を追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave5: tests/application/viewer/round-navigation.test.ts 28件パス（unit）。全体 typecheck 0・lint 0・unit 1928件・browser 1162件パス |
| D-098::spec_review | D-098 | round-navigation.ts に RoundScreen 型を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-098::quality_review | D-098 | round-navigation.ts に RoundScreen 型を追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件（実行者代行で独立性なし） |
| D-099::implement | D-099 | routing.ts（閲覧）に practice を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/viewer/routing.ts（ViewerRoute に practice・isRoundScreen・parseHash が #/practice を判定） |
| D-099::write_test | D-099 | routing.ts（閲覧）に practice を追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/viewer/routing.test.ts（更新: 練習・類似ハッシュ4件・isRoundScreen 2件を追加。計20件） |
| D-099::run_test | D-099 | routing.ts（閲覧）に practice を追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave12: 20件パス（unit） |
| D-099::spec_review | D-099 | routing.ts（閲覧）に practice を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（2.2。既存の #/round・#/all・空・不明の結果は不変）。import: presentation→application/viewer（許可） |
| D-099::quality_review | D-099 | routing.ts（閲覧）に practice を追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-100::implement | D-100 | view-text.ts に tabPractice を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/presentation/viewer/view-text.ts（VIEWER_MESSAGES.tabPractice = 練習） |
| D-100::write_test | D-100 | view-text.ts に tabPractice を追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 試験: tests/presentation/viewer/view-text.test.ts（更新: tabPractice の it.each 1件と3タブが別の文言である1件を追加） |
| D-100::run_test | D-100 | view-text.ts に tabPractice を追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave12: パス（unit） |
| D-100::spec_review | D-100 | view-text.ts に tabPractice を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（2.6。既存の文言は不変） |
| D-100::quality_review | D-100 | view-text.ts に tabPractice を追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-102::implement | D-102 | render-app.ts（閲覧）に練習タブを追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/presentation/viewer/render-app.ts: RenderDeps に practice・practiceView、3つ目のタブ、buildScreen の先頭で練習タブを同期状態によらず描く、練習タブでは名前選択シートを開かない |
| D-102::write_test | D-102 | render-app.ts（閲覧）に練習タブを追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | tests/presentation/viewer/render-app.browser.test.ts に 8 件を追加（タブ3つ・選択状態・失敗状態でも他画面は不変・モデルとビューの受け渡し・シートの抑止・320px・既存画面の不変） |
| D-102::run_test | D-102 | render-app.ts（閲覧）に練習タブを追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave15: render-app.browser.test.ts 全件パス |
| D-102::spec_review | D-102 | render-app.ts（閲覧）に練習タブを追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-existing-changes.md 2.3（RenderDeps・tabs・buildScreen・pickerOpen の条件）を照合。 差分0件。importルール違反0件 |
| D-102::quality_review | D-102 | render-app.ts（閲覧）に練習タブを追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-103::implement | D-103 | handlers.ts（閲覧）に練習の振り分け・読み込みを追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/presentation/viewer/handlers.ts: HandlerContext.practice・ViewerUiState.practiceView、showRound の isRoundScreen 判定、practice-* の振り分け、onHashChange・起動時の openPracticeTab、購読と解除 |
| D-103::write_test | D-103 | handlers.ts（閲覧）に練習の振り分け・読み込みを追加 | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | tests/presentation/viewer/handlers.browser.test.ts に 12 件を追加（開いたとき1回だけ読む・起動時・他画面では読まない・自動更新しない AC-103・更新・戻って再度読む・切り替え・改ざんID・固定表示を作らない・購読と解除） |
| D-103::run_test | D-103 | handlers.ts（閲覧）に練習の振り分け・読み込みを追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave15: handlers.browser.test.ts（閲覧）全件パス |
| D-103::spec_review | D-103 | handlers.ts（閲覧）に練習の振り分け・読み込みを追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-existing-changes.md 2.4 と presentation-viewer 2章（AC-103）を照合。DS-15(b) で補足。 差分0件。importルール違反0件 |
| D-103::quality_review | D-103 | handlers.ts（閲覧）に練習の振り分け・読み込みを追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-104::implement | D-104 | 閲覧ページ main.ts に練習の組み立てを追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/presentation/viewer/main.ts: PracticeViewerService（SupabasePracticeSessionRepository・PracticeSessionMapper・共有の SupabaseErrorTranslator）を組み立て、bindHandlers と RenderDeps（practice・practiceView）に渡す。ViewerUiState に practiceView: list |
| D-104::write_test | D-104 | 閲覧ページ main.ts に練習の組み立てを追加 | テスト実装 | ➖ skip | — | コンポジションルートは専用の単体試験を持たない。通し試験（D-110）・型検査・lint・ビルドで検証 |
| D-104::run_test | D-104 | 閲覧ページ main.ts に練習の組み立てを追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/ の型検査0件・lint 0件（Wave16）。build は D-091 と同じ理由で最終確認で実行する |
| D-104::spec_review | D-104 | 閲覧ページ main.ts に練習の組み立てを追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-existing-changes.md 2.5（組み立て・translator の共有・RenderDeps への追加）を照合。既存の同期（syncService.start）は不変 差分0件。importルール違反なし（SQL） |
| D-104::quality_review | D-104 | 閲覧ページ main.ts に練習の組み立てを追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件 |
| D-105::implement | D-105 | 運営の試験キットに practice を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | tests/support/admin-handler-kit.ts: HandlerKit に practiceKit、AdminServices に practice（実クラスの PracticeWorkspace ほか）を追加。組み立ては新設の tests/support/practice-services-kit.ts に一本化し、practice-handler-kit.ts はそれを使う薄い関数にした（DS-17） |
| D-105::write_test | D-105 | 運営の試験キットに practice を追加 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-105::run_test | D-105 | 運営の試験キットに practice を追加 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave16: unit 2335件・browser 1611件パス（既存の createHandlerKit・createPracticeHandlerKit を使う全試験が不変） |
| D-105::spec_review | D-105 | 運営の試験キットに practice を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-design-existing-changes.md 1.4 と delta-design-tests.md 2章（AdminServices に practice・既存の呼び出しが不変）を照合 差分0件。importルール違反なし（SQL） |
| D-105::quality_review | D-105 | 運営の試験キットに practice を追加 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 品質: ERROR 0件・WARNING 0件。重複していた組み立てを1か所に集約 |
| D-106::implement | D-106 | handlers.integration.browser.test（運営）の更新 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: tests/presentation/admin/handlers.integration.browser.test.ts: AdminServices に practice（createPracticeServicesKit の実クラス）、renderAdminApp の入力に practice を追加。既存の観点は不変 |
| D-106::write_test | D-106 | handlers.integration.browser.test（運営）の更新 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-106::run_test | D-106 | handlers.integration.browser.test（運営）の更新 | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | Wave18: ⏸ 保留（PENDING-001: 試験用 Supabase が未設定）。型検査・lint は通過 |
| D-106::spec_review | D-106 | handlers.integration.browser.test（運営）の更新 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 設計準拠: impact-analysis.md 追跡表を照合（practice を足してコンパイルが通る・既存の観点が不変）。差分0件 |
| D-106::quality_review | D-106 | handlers.integration.browser.test（運営）の更新 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 品質: ERROR 0件・WARNING 0件 |
| D-107::implement | D-107 | all-screens-theme.browser.test の更新 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: tests/presentation/all-screens-theme.browser.test.ts: viewerDeps・adminContext に practice を足し、ROUTES に practice を追加。練習の画面を走査に追加（閲覧: 一覧・通算・0件・読み込み中・失敗・日別・同期失敗でも開く／運営: 5つの切り替え×ログイン前後・0件・ダイアログ3種×ログイン前後・アップロード済み一覧の4状態・保存失敗） |
| D-107::write_test | D-107 | all-screens-theme.browser.test の更新 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-107::run_test | D-107 | all-screens-theme.browser.test の更新 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: all-screens-theme.browser.test.ts 91件パス（追加36件。白テーマ・「今ここ」なし） |
| D-107::spec_review | D-107 | all-screens-theme.browser.test の更新 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 設計準拠: delta-design-tests.md 2章を照合。差分0件 |
| D-107::quality_review | D-107 | all-screens-theme.browser.test の更新 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 品質: ERROR 0件・WARNING 0件（試験名は 対象_条件_期待結果。実クラスのみ使用。モックなし） |
| D-108::implement | D-108 | handlers.integration.browser.test（閲覧）の更新 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: tests/presentation/viewer/handlers.integration.browser.test.ts: ViewerUiState に practiceView、RenderDeps に practice・practiceView、bindHandlers に PracticeViewerService（実の SupabasePracticeSessionRepository）を追加。既存の観点は不変 |
| D-108::write_test | D-108 | handlers.integration.browser.test（閲覧）の更新 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-108::run_test | D-108 | handlers.integration.browser.test（閲覧）の更新 | テスト実行 | ⏸ 保留 | AI代行（単独実行者。サブエージェント未起動） | Wave18: ⏸ 保留（PENDING-001: 試験用 Supabase が未設定）。型検査・lint は通過 |
| D-108::spec_review | D-108 | handlers.integration.browser.test（閲覧）の更新 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 設計準拠: impact-analysis.md 追跡表を照合。差分0件 |
| D-108::quality_review | D-108 | handlers.integration.browser.test（閲覧）の更新 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 品質: ERROR 0件・WARNING 0件 |
| D-109::implement | D-109 | contrast.test の確認・更新 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: tests/presentation/styles/contrast.test.ts: 主色の面の白文字の一覧に練習の2部品（admin の .practice-tabs .chip[aria-selected]・viewer の .practice-toggles .btn.practice-toggle[aria-pressed]）を追加。そのほかの練習の色は既存の変数どうしで、配色表に載っている組み合わせ |
| D-109::write_test | D-109 | contrast.test の確認・更新 | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-109::run_test | D-109 | contrast.test の確認・更新 | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: contrast.test.ts 87件パス（追加2件） |
| D-109::spec_review | D-109 | contrast.test の確認・更新 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 設計準拠: delta-design-tests.md 2章を照合（新しい変数なし・既存の検査が不変）。差分0件 |
| D-109::quality_review | D-109 | contrast.test の確認・更新 | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave18: 品質: ERROR 0件・WARNING 0件 |
| D-110::implement | D-110 | 運営の通し試験（練習の流れ） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave19: tests/presentation/practice-flow.browser.test.ts（新規・約125行）。名簿（手動2名＋CSV 6名）→全員参加・コート2→試合を始める→点数（＋5・＋1のボタン）→次のラウンド→新しいインスタンス（実 LocalStoragePracticeSessionStore・実 localStorage）で復元→人ごとの成績（勝敗・得点・得失点差の合計と表示）。ログイン前（PIN なし・アップロード呼び出し0回）。AC-001・002・047 |
| D-110::write_test | D-110 | 運営の通し試験（練習の流れ） | テスト実装 | ➖ skip | — | 自身がテストファイル（実装工程で作成・更新する） |
| D-110::run_test | D-110 | 運営の通し試験（練習の流れ） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave19: practice-flow.browser.test.ts 2件パス。続けて typecheck・lint 0件、unit 122ファイル 2366件、browser 67ファイル 1661件、build、check:dist すべて成功 |
| D-110::spec_review | D-110 | 運営の通し試験（練習の流れ） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave19: 設計準拠: delta-design-tests.md 1.4 の通し試験の観点（名簿〔手動＋CSV〕→参加者・コート数→試合→点数→次のラウンド→新しいインスタンスで復元→人ごとの成績。InMemory ではなく実 LocalStorage）を照合。差分0件（補足は DS-22） |
| D-110::quality_review | D-110 | 運営の通し試験（練習の流れ） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave19: 品質: ERROR 0件・WARNING 0件。試験方針: 代替実装は使わず実クラス・実 localStorage・命名は メソッド_状況_期待。エラーハンドリング: 対象外（試験コード） |
| D-111::implement | D-111 | 描き直しの待機（SG-05 の修正） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave20: src/presentation/admin/handlers.ts。refresh() に、押している間（pointerdown/mousedown〜mouseup/pointercancel/click、上限1秒）の描き直し待機を追加（pressing・redrawAfterPress・endPress・onPressStart・onPressEnd・onClickCapture）。SG-05（コート数入力後の1回目のタップが消える）の修正。同型調査: change で更新して描き直す欄はコート数・練習会の日付の2つで、入口で止めるため両方に効く |
| D-111::write_test | D-111 | 描き直しの待機（SG-05 の修正） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave20: tests/presentation/admin/handlers.browser.test.ts に2件追加（コート数を入力→直接ボタンを押す1回目でラウンドが作られる〔修正前は rounds 0 で失敗を確認〕・押している間の描き直しでボタン要素が残り、離したあとに描き直される） |
| D-111::run_test | D-111 | 描き直しの待機（SG-05 の修正） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave20: handlers.browser.test.ts 42件パス（修正前は新規2件が失敗）。続けて typecheck・lint 0件、unit 122ファイル 2366件、browser 67ファイル 1663件、すべてパス（全並列実行で負荷による既存の不安定〔性能試験の壁時計・PIN 欄の userEvent・practice-flow の sessionStorage 共有〕が単発で出たが、再実行で全件パス）。evidence/game.mjs で SG-05a〜c 再実行 OK |
| D-111::spec_review | D-111 | 描き直しの待機（SG-05 の修正） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave20: 設計準拠: delta-design-presentation-admin.md の補足（押している間の描き直し待機。DS-24）と照合。click 自身の描き直しは待たせない・上限1秒・入力欄の既存の振る舞い（フォーカス復元）に変更なし。差分0件 |
| D-111::quality_review | D-111 | 描き直しの待機（SG-05 の修正） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave20: 品質: ERROR 0件・WARNING 0件。命名・日本語コメント（理由を記載）・定数化（PRESS_GUARD_MS）・解除時のタイマー破棄・リスナー対称解除を確認。試験方針: 代替実装なし・実ブラウザ・命名は メソッド_状況_期待 |

| D-112::implement | D-112 | 保存失敗の警告の文言（LC-08） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave21: src/presentation/admin/practice-messages.ts。SAVE_FAILURE_MESSAGES.QUOTA を GUI 設計の文言「端末に保存できませんでした。ブラウザの保存領域の容量を確認してください。入力は画面上では続けられますが、閉じると失われます」に変更（UNAVAILABLE・FAILED は変更なし）。delta-design-presentation-admin.md の文言も同じにした（DS-25） |
| D-112::write_test | D-112 | 保存失敗の警告の文言（LC-08） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave21: tests/presentation/admin/practice-messages.test.ts と render-practice.browser.test.ts の期待文言を更新（文言を検査していた既存の2件） |
| D-112::run_test | D-112 | 保存失敗の警告の文言（LC-08） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave21: practice-messages.test.ts 44件・render-practice.browser.test.ts 18件パス。evidence/local.mjs で LC-08 再実行 OK（文言一致）。typecheck・lint・unit の全体実行結果は第3回a の最後に記録（レポート参照） |
| D-112::spec_review | D-112 | 保存失敗の警告の文言（LC-08） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave21: 設計準拠: delta-gui-design.md の保存状態の文言と実装・delta-design-presentation-admin.md が一致。差分0件（DS-25） |
| D-112::quality_review | D-112 | 保存失敗の警告の文言（LC-08） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave21: 品質: ERROR 0件・WARNING 0件。文言の定義は1箇所（SAVE_FAILURE_MESSAGES）のまま。長文のため行を折り返した |
| D-113::implement | D-113 | 性能試験の安定化（EX-05） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave22: tests/domain/practice/pairing-planner.performance.test.ts: describe に { timeout: TEST_TIMEOUT_MS（60,000ms）} を設定。fastestMs を、上限（PLAN_BUDGET_MS）内に収まった回があれば測りをやめる形に変更（最大 MEASURE_COUNT=5 回）。壁時計の上限 2000ms と評価回数の上限の検査は変更なし。src は変更なし（DS-26） |
| D-113::write_test | D-113 | 性能試験の安定化（EX-05） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave22: 対象が試験ファイル自身のため、実装と同じ変更。新たな試験の追加はなし（試験の設定の変更） |
| D-113::run_test | D-113 | 性能試験の安定化（EX-05） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave22: 単独実行 6件パス（1.1秒）。`npm test` を3回連続で実行して 122ファイル 2366件が毎回パス。typecheck 0件・lint 0件 |
| D-113::spec_review | D-113 | 性能試験の安定化（EX-05） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave22: 設計準拠: delta-design-tests.md 1.1 の「壁時計は粗い安全網・性能の保証は評価回数の検査」に沿う。差分0件（DS-26） |
| D-113::quality_review | D-113 | 性能試験の安定化（EX-05） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave22: 品質: ERROR 0件・WARNING 0件。定数にコメントで理由を記載（DS-26 参照）。マジックナンバーなし（60_000 は TEST_TIMEOUT_MS） |
| D-114::implement | D-114 | 練習の文言・表示（UP-03・04・06・11、VW-11） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave23: practice-messages.ts（誤PIN「60秒間ロック」・ロック中「（ロック中は正しいPINでも受け付けません）」・通信失敗「接続できませんでした。端末の内容は変わっていません。もう一度お試しください」）、削除ダイアログの props に sessionDate を追加（practice-ui-state.ts・handler-practice-remote.ts・render-practice-dialog.ts。「「名前」（日付）を削除します。」）、閲覧ページの通算成績の表の下に注記（practice-view-text.ts の totalNote・render-practice.ts の renderTotal）。交流戦側の文言は変更なし（DS-27） |
| D-114::write_test | D-114 | 練習の文言・表示（UP-03・04・06・11、VW-11） | テスト実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave23: 文言を検査していた既存の試験を更新（practice-messages.test.ts・handler-practice-remote.browser.test.ts・render-practice-dialog.browser.test.ts・render-practice-sessions.browser.test.ts・render-admin-app.browser.test.ts・handler-practice.browser.test.ts・all-screens-theme.browser.test.ts）。追加: 通信失敗の文言（practice-messages.test.ts）、削除ダイアログの日付（render-practice-dialog・handler-practice-remote）、通算成績の注記が通算のときだけ出ること（viewer/render-practice.browser.test.ts） |
| D-114::run_test | D-114 | 練習の文言・表示（UP-03・04・06・11、VW-11） | テスト実行 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave23: typecheck・lint・unit・browser・build・check:dist の結果はレポート「リグレッションテスト実行サブエージェントの出力(Step11-①)（再実行）」に記録。evidence/remote.mjs で UP-03・04・06・11・VW-11 を再実行して OK |
| D-114::spec_review | D-114 | 練習の文言・表示（UP-03・04・06・11、VW-11） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave23: 設計準拠: delta-gui-design.md の PIN入力（アップロード・削除）・通算成績の文言と一致。delta-design-presentation-admin.md・-viewer.md に補足（DS-27）。差分0件 |
| D-114::quality_review | D-114 | 練習の文言・表示（UP-03・04・06・11、VW-11） | コード品質レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | Wave23: 品質: ERROR 0件・WARNING 0件。文言の定義は practice-messages.ts・practice-view-text.ts の1箇所のまま。交流戦側の login-state.ts・messages.ts は無変更（共通の文言を練習用に流用していない） |
## 非プログラム成果物タスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-023::implement | D-023 | RoundPlan（型） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/round-plan.ts。typecheck・lint 0件 |
| D-023::write_test | D-023 | RoundPlan（型） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-023::run_test | D-023 | RoundPlan（型） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-023::spec_review | D-023 | RoundPlan（型） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-023::quality_review | D-023 | RoundPlan（型） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-024::implement | D-024 | ScoredMatchRecord（型） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/scored-match-record.ts。typecheck・lint 0件 |
| D-024::write_test | D-024 | ScoredMatchRecord（型） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-024::run_test | D-024 | ScoredMatchRecord（型） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-024::spec_review | D-024 | ScoredMatchRecord（型） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-024::quality_review | D-024 | ScoredMatchRecord（型） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-025::implement | D-025 | PracticeSessionSummary（型） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/practice-session-summary.ts。typecheck・lint 0件 |
| D-025::write_test | D-025 | PracticeSessionSummary（型） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-025::run_test | D-025 | PracticeSessionSummary（型） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-025::spec_review | D-025 | PracticeSessionSummary（型） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-025::quality_review | D-025 | PracticeSessionSummary（型） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-029::implement | D-029 | PracticeSessionRepository（ポート） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/ports/practice-session-repository.ts（3メソッド・JSDoc）。typecheck 0件 |
| D-029::write_test | D-029 | PracticeSessionRepository（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-029::run_test | D-029 | PracticeSessionRepository（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-029::spec_review | D-029 | PracticeSessionRepository（ポート） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（infrastructure 1章と一致）。import ルール違反0件 |
| D-029::quality_review | D-029 | PracticeSessionRepository（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-030::implement | D-030 | ペア決めの定数（pairing-limits） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-limits.ts。typecheck・lint 0件 |
| D-030::write_test | D-030 | ペア決めの定数（pairing-limits） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-030::run_test | D-030 | ペア決めの定数（pairing-limits） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-030::spec_review | D-030 | ペア決めの定数（pairing-limits） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-030::quality_review | D-030 | ペア決めの定数（pairing-limits） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-031::implement | D-031 | PairingRandom（インターフェース） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/domain/practice/pairing-random.ts。typecheck・lint 0件 |
| D-031::write_test | D-031 | PairingRandom（インターフェース） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-031::run_test | D-031 | PairingRandom（インターフェース） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-031::spec_review | D-031 | PairingRandom（インターフェース） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-031::quality_review | D-031 | PairingRandom（インターフェース） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-042::implement | D-042 | PracticeSessionStore（ポート） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/ports/practice-session-store.ts（型のみ）。typecheck 0件 |
| D-042::write_test | D-042 | PracticeSessionStore（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-042::run_test | D-042 | PracticeSessionStore（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-042::spec_review | D-042 | PracticeSessionStore（ポート） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（application 1章と一致）。import ルール違反0件 |
| D-042::quality_review | D-042 | PracticeSessionStore（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-043::implement | D-043 | PracticeUploadGateway（ポート） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/ports/practice-upload-gateway.ts（型のみ）。typecheck 0件 |
| D-043::write_test | D-043 | PracticeUploadGateway（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-043::run_test | D-043 | PracticeUploadGateway（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-043::spec_review | D-043 | PracticeUploadGateway（ポート） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（application 1章と一致）。import ルール違反0件 |
| D-043::quality_review | D-043 | PracticeUploadGateway（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-044::implement | D-044 | RosterCsvReader（ポート） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/ports/roster-csv-reader.ts。typecheck・lint 0件 |
| D-044::write_test | D-044 | RosterCsvReader（ポート） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-044::run_test | D-044 | RosterCsvReader（ポート） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-044::spec_review | D-044 | RosterCsvReader（ポート） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（delta-design 該当章と照合。実行者代行で独立性なし） |
| D-044::quality_review | D-044 | RosterCsvReader（ポート） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-045::implement | D-045 | PracticeWorkspaceModel（型） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-workspace-model.ts（型のみ）。typecheck 0件 |
| D-045::write_test | D-045 | PracticeWorkspaceModel（型） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-045::run_test | D-045 | PracticeWorkspaceModel（型） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-045::spec_review | D-045 | PracticeWorkspaceModel（型） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（application 2章の共通の型と一致）。import ルール違反0件 |
| D-045::quality_review | D-045 | PracticeWorkspaceModel（型） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-053::implement | D-053 | PracticeServices（型） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/admin/practice/practice-services.ts（PracticeServices。workspace・rounds・rosterImport・remote） |
| D-053::write_test | D-053 | PracticeServices（型） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-053::run_test | D-053 | PracticeServices（型） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-053::spec_review | D-053 | PracticeServices（型） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（1.4 の4メンバー。型のみ・import は application 内だけ） |
| D-053::quality_review | D-053 | PracticeServices（型） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-054::implement | D-054 | PracticeViewerModel（型） | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 実装: src/application/viewer/practice/practice-viewer-model.ts（型のみ）。typecheck 0件 |
| D-054::write_test | D-054 | PracticeViewerModel（型） | テスト実装 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-054::run_test | D-054 | PracticeViewerModel（型） | テスト実行 | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-054::spec_review | D-054 | PracticeViewerModel（型） | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: 差分0件（application 3章と一致）。import ルール違反0件 |
| D-054::quality_review | D-054 | PracticeViewerModel（型） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（型・定数・インターフェースのみで実行ロジックなし）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-089::implement | D-089 | admin.css に練習の部品を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/presentation/styles/admin.css に .practice-* の部品を追加（約330行。新しい色の変数なし） |
| D-089::write_test | D-089 | admin.css に練習の部品を追加 | テスト実装 | ➖ skip | — | 非プログラム成果物（CSS）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-089::run_test | D-089 | admin.css に練習の部品を追加 | テスト実行 | ➖ skip | — | 非プログラム成果物（CSS）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-089::spec_review | D-089 | admin.css に練習の部品を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-gui-design.md 4章（色の変数を足さない・タップ48px以上・320pxで横ずれなし・6タブが収まる）を実ブラウザの試験 practice-layout.browser.test.ts（運営・11件）で確認。DS-16 で補足。 差分0件。importルール違反0件 |
| D-089::quality_review | D-089 | admin.css に練習の部品を追加 | コード品質レビュー | ➖ skip | — | 非プログラム成果物（CSS）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-101::implement | D-101 | viewer.css に練習の部品を追加 | 実装 | ✅ done | AI代行（単独実行者。サブエージェント未起動） | src/presentation/styles/viewer.css に .practice-* の部品を追加（約190行。新しい色の変数なし） |
| D-101::write_test | D-101 | viewer.css に練習の部品を追加 | テスト実装 | ➖ skip | — | 非プログラム成果物（CSS）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-101::run_test | D-101 | viewer.css に練習の部品を追加 | テスト実行 | ➖ skip | — | 非プログラム成果物（CSS）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |
| D-101::spec_review | D-101 | viewer.css に練習の部品を追加 | 設計準拠レビュー | ✅ done | AI代行（単独実行者。サブエージェント未起動） | 設計準拠: delta-gui-design.md 4章を実ブラウザの試験 practice-layout.browser.test.ts（閲覧・6件）で確認（項目の高さ48px以上・320pxで横ずれなし・タブ3つ）。MT-035 の保留項目を解消。 差分0件。importルール違反0件 |
| D-101::quality_review | D-101 | viewer.css に練習の部品を追加 | コード品質レビュー | ➖ skip | — | 非プログラム成果物（CSS）のため対象外。検証は tsc・lint・使用側の試験・D-109 で行う |

## 親タスク完了チェック

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001::parent_check | D-001 | マイグレーション10本目 practice_sessions | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-06 照合: 設計 delta-design-db-rpc.md 1〜6章（テーブル・RLS・補助関数3本・読み取りRPC3本・PIN付きRPC2本・実行権限）をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-011::parent_check | D-011 | Gender と性別表記の読み取り | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-014::parent_check | D-014 | ScoreValue・MatchScore | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-016::parent_check | D-016 | PracticeMember | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-017::parent_check | D-017 | PracticeRoster | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-018::parent_check | D-018 | RosterCsvParser | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-019::parent_check | D-019 | MatchupRules | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-020::parent_check | D-020 | MemberSettingsBook | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-021::parent_check | D-021 | PracticeMatch | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-022::parent_check | D-022 | PracticeRound | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-026::parent_check | D-026 | PracticeStandings | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-027::parent_check | D-027 | PracticeSession（集約） | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-028::parent_check | D-028 | PracticeSessionJson | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-032::parent_check | D-032 | PairingCost | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-033::parent_check | D-033 | PairingContext・PairingContextBuilder | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-034::parent_check | D-034 | PairingEvaluator | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-035::parent_check | D-035 | PairingSearch | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-036::parent_check | D-036 | PairingPlanner | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-037::parent_check | D-037 | SeededPairingRandom（試験用の実クラス） | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-038::parent_check | D-038 | practice-builders | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-046::parent_check | D-046 | InMemoryPracticeSessionStore | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-047::parent_check | D-047 | PracticeWorkspace | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-048::parent_check | D-048 | PracticeRoundService | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-049::parent_check | D-049 | PracticeRosterImportService | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-050::parent_check | D-050 | RecordingPracticeUploadGateway | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-051::parent_check | D-051 | InMemoryPracticeSessionRepository | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-052::parent_check | D-052 | PracticeRemoteService | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-055::parent_check | D-055 | PracticeViewerService | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-056::parent_check | D-056 | PracticeSessionMapper | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-057::parent_check | D-057 | SupabasePracticeSessionRepository | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-058::parent_check | D-058 | LocalStoragePracticeSessionStore | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-059::parent_check | D-059 | PracticeUploadResultMapper | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-060::parent_check | D-060 | SupabasePracticeUploadGateway | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-061::parent_check | D-061 | TextDecoderRosterCsvReader | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-062::parent_check | D-062 | MathPairingRandom | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-066::parent_check | D-066 | practice-messages | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-076::parent_check | D-076 | handler-practice-roster（名簿の操作） | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-077::parent_check | D-077 | handler-practice-play（試合の操作） | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）。設計外に selectAllParticipants・clearParticipants を追加（画面設計 2.2 の「全員を選ぶ」「選択を解除」。DS-12） |
| D-078::parent_check | D-078 | handler-practice-settings（設定の操作） | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-079::parent_check | D-079 | handler-practice-remote（アップロード・読み込み・削除の操作） | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-080::parent_check | D-080 | handler-practice（振り分け・入力・フォーム） | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）。設計外に補足の関数は追加していない（cancelEditMember は handler-practice-roster の補足＝DS-14） |
| D-092::parent_check | D-092 | practice-view-text（閲覧の練習の文言・日付の形式） | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし）（復元・推定: 原本の文面は消失。Wave 6〜10 の同種の行の文面に合わせて作成。照合結果は完了の記録どおり）|
| D-095::parent_check | D-095 | renderPracticeDetail | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
| D-097::parent_check | D-097 | handler-practice | 親タスク完了チェック | ✅ done | AI代行（単独実行者） | 2026-12-05 照合: 設計の public メソッド・定数・不変条件をすべて実装済み。漏れ 0 件（新規サブタスク追加なし） |
