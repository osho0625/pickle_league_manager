-- 04_rpc_admin_event_and_settings.test.sql
-- 検証対象: マイグレーション5（rpc_admin）のうち、PIN 認可とイベント・設定・名簿・ラウンド系の RPC。
--   admin_verify_pin / admin_create_event / admin_set_current_event / admin_update_event_settings /
--   admin_replace_roster / admin_set_current_round。function-spec-supabase-schema-and-rpc.md 6〜11。
-- 観点: (a) 公開キー相当(anon)で書き込めない・RPC は呼べる (b) PINなし・誤PINで何も書き込まない
--       (c) 正PINで成功し revision が+1 (e) 競合・検証失敗で何も変わらない。
-- 試験用PINは pgTAP 内だけの仮の値。トランザクション内で設定し、最後に rollback される。
-- 変更WF ui-roster-open-propagation（D-055）: マイグレーション8で admin_* が3本増えたため、権限・件数の確認を13関数に更新した。
--   旧RPC admin_replace_roster は旧フロント互換として残す。動作は変わらず、保存すると欠席者の記録（absent_from_round）は消える。
-- 変更WF 202612042124-rename-member-propagation（D-019）: マイグレーション9で admin_* が2本（admin_rename_member・
--   admin_restore_rename_member）増えたため、権限の確認を15関数×2ロールに、件数の期待値を15に更新した（plan 148→152）。
-- 変更WF 202612051511-practice-pairing（D-004）: マイグレーション10で admin_* が2本（admin_upload_practice_session・
--   admin_delete_practice_session）増えたため、権限の確認を17関数×2ロールに、件数の期待値を17に更新した（plan 152→156）。
--   2本の動作は 09 で検証する。
begin;
select plan(156);
set local timezone = 'UTC';

-- 画面と同じ「状態の指紋」: 公開テーブル全行のハッシュ。失敗した呼び出しで何も変わらないことの確認に使う。
create function pg_temp.state_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select e::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a::text from public.app_state a) x
$$;
-- ロック・失敗回数を初期状態に戻す（連続試験でロックされないため）
create function pg_temp.reset_pin() returns void language sql as $$
  update private.admin_pin set failed_count = 0, locked_until = null $$;

do $$ begin perform private.set_admin_pin('pgtap-Test-PIN-01'); end $$;
update public.app_state set current_event_id = null;
insert into public.events (id, name, round_count, current_round) values
  ('00000000-0000-4000-8000-0000000000e1', '試験A', 3, 2);
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
  ('00000000-0000-4000-8000-0000000000e1', 1, 'A', '山田', '田中', '佐藤', '鈴木'),
  ('00000000-0000-4000-8000-0000000000e1', 2, 'D', '山田', null, '佐藤', '鈴木'),
  ('00000000-0000-4000-8000-0000000000e1', 3, 'A', null, null, null, null);
insert into public.roster_members (event_id, team, position, name) values
  ('00000000-0000-4000-8000-0000000000e1', 1, 0, '山田'), ('00000000-0000-4000-8000-0000000000e1', 1, 1, '田中'),
  ('00000000-0000-4000-8000-0000000000e1', 2, 0, '佐藤'), ('00000000-0000-4000-8000-0000000000e1', 2, 1, '鈴木');

-- ---------------------------------------------------------------- 権限（RPC は公開キーで呼べる。表には書けない）
select ok(has_function_privilege(r, f, 'EXECUTE'), r || ' は ' || f || ' を実行できる')
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array['public.admin_verify_pin(text)', 'public.admin_create_event(text, uuid, text)',
                    'public.admin_set_current_event(text, uuid)',
                    'public.admin_update_event_settings(text, uuid, text, text, text, text, int, int)',
                    'public.admin_replace_roster(text, uuid, text[], text[])',
                    'public.admin_set_current_round(text, uuid, int)',
                    'public.admin_replace_match_table(text, uuid, jsonb)',
                    'public.admin_rename_slot(text, uuid, int, text, int, text)',
                    'public.admin_open_slot(text, uuid, int, text, int)',
                    'public.admin_assign_rest_player(text, uuid, int, text, int, text)',
                    'public.admin_import_match_table(text, uuid, jsonb, jsonb)',
                    'public.admin_open_slot_from_round(text, uuid, int, text, int)',
                    'public.admin_restore_open_slots(text, uuid, text, jsonb, int)',
                    'public.admin_rename_member(text, uuid, int, text, int, text, text)',
                    'public.admin_restore_rename_member(text, uuid, text, text, jsonb, text, int, boolean, int)',
                    'public.admin_upload_practice_session(text, uuid, jsonb)',
                    'public.admin_delete_practice_session(text, uuid)']) as f
 order by r, f;
select ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                       where p.pronamespace = 'public'::regnamespace and a.grantee = 0),
          'public スキーマの関数に PUBLIC（全員）への実行権限は付いていない');
select ok((select bool_and(prosecdef and proconfig = array['search_path=""'])
             from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin\_%'),
          'admin_* はすべて SECURITY DEFINER かつ search_path が空');
select is((select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin\_%'),
          17::bigint, 'admin_* は17関数（旧10本＋新7本）');

-- anon（公開キー）から RPC を呼ぶと、PIN が正しければ書き込める。表への直接の書き込みは拒否される
set local role anon;
select is(public.admin_verify_pin('pgtap-Test-PIN-01'), '{"ok": true}'::jsonb, 'anon: 正しいPINでログインできる');
select is(public.admin_verify_pin('wrong-pin-0001'), '{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 4}'::jsonb, 'anon: 誤PINは PIN_INVALID');
select throws_ok($$update public.events set name = 'hack'$$, '42501', null, 'anon: 表への直接の書き込みは拒否される');
reset role;
select pg_temp.reset_pin();

-- ---------------------------------------------------------------- (b) PINなし・誤PINで全RPCが何も書き込まない
create temp table before_state as select pg_temp.state_hash() as h;
grant select on before_state to public;
select is(public.admin_verify_pin('bad'), '{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 4}'::jsonb, '誤PIN: admin_verify_pin');
select pg_temp.reset_pin();
select is(public.admin_create_event('bad', gen_random_uuid(), '新規')->>'code', 'PIN_INVALID', '誤PIN: admin_create_event');
select pg_temp.reset_pin();
select is(public.admin_set_current_event('bad', '00000000-0000-4000-8000-0000000000e1')->>'code', 'PIN_INVALID', '誤PIN: admin_set_current_event');
select pg_temp.reset_pin();
select is(public.admin_update_event_settings('bad', '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '10:00', 8, 6)->>'code', 'PIN_INVALID', '誤PIN: admin_update_event_settings');
select pg_temp.reset_pin();
select is(public.admin_replace_roster('bad', '00000000-0000-4000-8000-0000000000e1', array['a'], array['b'])->>'code', 'PIN_INVALID', '誤PIN: admin_replace_roster');
select pg_temp.reset_pin();
select is(public.admin_set_current_round('bad', '00000000-0000-4000-8000-0000000000e1', 1)->>'code', 'PIN_INVALID', '誤PIN: admin_set_current_round');
select pg_temp.reset_pin();
select is(public.admin_replace_match_table('bad', '00000000-0000-4000-8000-0000000000e1', '[{"round":1,"court":"A","slots":["a","b","c","d"]}]')->>'code', 'PIN_INVALID', '誤PIN: admin_replace_match_table');
select pg_temp.reset_pin();
select is(public.admin_rename_slot('bad', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '新')->>'code', 'PIN_INVALID', '誤PIN: admin_rename_slot');
select pg_temp.reset_pin();
select is(public.admin_open_slot('bad', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0)->>'code', 'PIN_INVALID', '誤PIN: admin_open_slot');
select pg_temp.reset_pin();
select is(public.admin_assign_rest_player('bad', '00000000-0000-4000-8000-0000000000e1', 3, 'A', 0, '山田')->>'code', 'PIN_INVALID', '誤PIN: admin_assign_rest_player');
select pg_temp.reset_pin();
select is(public.admin_create_event(null, gen_random_uuid(), '新規')->>'code', 'PIN_INVALID', 'PIN が NULL: PIN_INVALID');
select pg_temp.reset_pin();
select is(public.admin_create_event('', gen_random_uuid(), '新規')->>'code', 'PIN_INVALID', 'PIN が空文字: PIN_INVALID');
select pg_temp.reset_pin();
select is(pg_temp.state_hash(), (select h from before_state), '誤PINの呼び出しでは公開テーブルが一切変わらない');

-- ---------------------------------------------------------------- ロック・PIN未設定
select is(public.admin_verify_pin('pgtap-Test-PIN-01'), '{"ok": true}'::jsonb, '正しいPIN: admin_verify_pin は ok');
select is(public.admin_verify_pin('x1')->>'code', 'PIN_INVALID', '誤り1');
select is(public.admin_verify_pin('x2')->>'code', 'PIN_INVALID', '誤り2');
select is(public.admin_verify_pin('x3')->>'code', 'PIN_INVALID', '誤り3');
select is(public.admin_verify_pin('x4')->>'code', 'PIN_INVALID', '誤り4');
select is(public.admin_verify_pin('x5'), '{"ok": false, "code": "LOCKED", "retry_after_seconds": 60}'::jsonb, '誤り5回目でロック');
select is(public.admin_verify_pin('pgtap-Test-PIN-01')->>'code', 'LOCKED', 'ロック中は正しいPINでも拒否（admin_verify_pin）');
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1)->>'code', 'LOCKED', 'ロック中は運営RPCも拒否');
select is(pg_temp.state_hash(), (select h from before_state), 'ロック中の呼び出しでも公開テーブルは変わらない');
select pg_temp.reset_pin();
select is((select failed_count from private.admin_pin), 0::smallint, '失敗回数を初期化');
create temp table pin_backup as select * from private.admin_pin;
delete from private.admin_pin;
select is(public.admin_verify_pin('pgtap-Test-PIN-01'), '{"ok": false, "code": "PIN_NOT_SET"}'::jsonb, 'PIN未設定: admin_verify_pin は PIN_NOT_SET');
select is(public.admin_create_event('pgtap-Test-PIN-01', gen_random_uuid(), '新規')->>'code', 'PIN_NOT_SET', 'PIN未設定: 運営RPCも PIN_NOT_SET');
select is(pg_temp.state_hash(), (select h from before_state), 'PIN未設定でも公開テーブルは変わらない');
insert into private.admin_pin select * from pin_backup;

-- ---------------------------------------------------------------- admin_create_event
select is(public.admin_create_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', '新しいイベント'),
          '{"ok": true, "event_id": "00000000-0000-4000-8000-0000000000c1"}'::jsonb, 'イベントを作成できる');
select results_eq($$select name, team1_name, team2_name, start_time::text, match_minutes::int, court_count::int,
                           current_round::int, round_count::int, revision from public.events
                     where id = '00000000-0000-4000-8000-0000000000c1'$$,
                  $$values ('新しいイベント', 'チームA', 'チームB', '19:25:00', 8, 6, 0, 0, 1::bigint)$$,
                  '作成直後の値は既定値（チームA/B・19:25・8分・6面・ラウンド0・revision=1）');
select is((select current_event_id from public.app_state), null, '作成しても現在イベントは変わらない');
select is(public.admin_create_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', '別の名前'),
          '{"ok": true, "event_id": "00000000-0000-4000-8000-0000000000c1"}'::jsonb, '同じIDの再送は成功（冕等）');
select is((select name from public.events where id = '00000000-0000-4000-8000-0000000000c1'), '新しいイベント', '再送で名前は上書きされない');
select is((select count(*) from public.events where id = '00000000-0000-4000-8000-0000000000c1'), 1::bigint, '再送でイベントは重複しない');
create temp table event_count_before as select count(*) as n from public.events;
select is(public.admin_create_event('pgtap-Test-PIN-01', gen_random_uuid(), ''),
          '{"ok": false, "code": "VALIDATION", "issues": [{"field": "eventName", "code": "REQUIRED"}]}'::jsonb, '名前が空: REQUIRED');
select is(public.admin_create_event('pgtap-Test-PIN-01', gen_random_uuid(), repeat('あ', 41))->'issues', '[{"field": "eventName", "code": "TOO_LONG"}]'::jsonb, '名前41文字: TOO_LONG');
select is(public.admin_create_event('pgtap-Test-PIN-01', gen_random_uuid(), 'a<b')->'issues', '[{"field": "eventName", "code": "INVALID_CHAR"}]'::jsonb, '名前に < : INVALID_CHAR');
select is(public.admin_create_event('pgtap-Test-PIN-01', gen_random_uuid(), repeat('あ', 40))->>'ok', 'true', '名前40文字（上限）は成功');
select throws_ok($$select public.admin_create_event('pgtap-Test-PIN-01', null, '名前')$$, '22004', null, 'イベントIDがNULLは想定外の異常（例外）');
select is((select count(*) from public.events), (select n + 1 from event_count_before), '検証失敗ではイベントが作られない（作られたのは名前40文字の1件だけ）');

-- ---------------------------------------------------------------- admin_set_current_event
select is(public.admin_set_current_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-00000000ffff'),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないイベント: NOT_FOUND');
select is((select current_event_id from public.app_state), null, 'NOT_FOUND では現在イベントは変わらない');
create temp table app_before as select revision, updated_at from public.app_state;
update public.app_state set updated_at = timestamptz '2000-01-01 00:00:00+00';
select is(public.admin_set_current_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1'), '{"ok": true}'::jsonb, '現在イベントを選べる');
select is((select current_event_id from public.app_state), '00000000-0000-4000-8000-0000000000e1'::uuid, '現在イベントが切り替わる');
select is((select revision from public.app_state), (select revision + 1 from app_before), 'app_state.revision が+1される');
select ok((select updated_at > timestamptz '2000-01-01 00:00:00+00' from public.app_state), 'app_state.updated_at が更新される');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 1::bigint, 'イベント自体の revision は変わらない');
select is(public.admin_set_current_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1'), '{"ok": true}'::jsonb, '同じイベントを再選択しても成功（冕等）');
select is((select current_event_id from public.app_state), '00000000-0000-4000-8000-0000000000e1'::uuid, '再選択後も同じイベント');
select is(public.admin_set_current_event('pgtap-Test-PIN-01', null)->>'code', 'NOT_FOUND', 'イベントIDがNULL: NOT_FOUND');

-- ---------------------------------------------------------------- admin_update_event_settings
-- e1 の試合表ではコート D が使われている
create temp table e1_before as select revision, updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e1';
update public.events set updated_at = timestamptz '2000-01-01 00:00:00+00' where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '2026秋 交流戦', 'BAY', 'KPC', '18:30', 10, 4), '{"ok": true}'::jsonb, '設定を保存できる（コート数 4 は使用中の D を含むので可）');
select results_eq($$select name, team1_name, team2_name, start_time::text, match_minutes::int, court_count::int from public.events
                     where id = '00000000-0000-4000-8000-0000000000e1'$$,
                  $$values ('2026秋 交流戦', 'BAY', 'KPC', '18:30:00', 10, 4)$$, '設定が保存される');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), (select revision + 1 from e1_before), '成功で revision が+1される');
select ok((select updated_at > timestamptz '2000-01-01 00:00:00+00' from public.events where id = '00000000-0000-4000-8000-0000000000e1'), '成功で updated_at が更新される');
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '2026秋 交流戦', 'BAY', 'KPC', '18:30', 10, 4), '{"ok": true}'::jsonb, '同じ内容の再送も成功（冕等）');
select results_eq($$select name, team1_name, team2_name, start_time::text, match_minutes::int, court_count::int from public.events
                     where id = '00000000-0000-4000-8000-0000000000e1'$$,
                  $$values ('2026秋 交流戦', 'BAY', 'KPC', '18:30:00', 10, 4)$$, '再送で設定は変わらない');
create temp table e1_settings_ok as select pg_temp.state_hash() as h;
-- 境界値（上下限は成功）
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            repeat('あ', 40), repeat('b', 20), repeat('c', 20), '00:00', 1, 4)->>'ok', 'true', '下限・上限（名前40・チーム名20・00:00・1分）');
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            'x', 'a', 'b', '23:59', 60, 6)->>'ok', 'true', '上限（23:59・60分・6面）');
-- 検証エラー（全欄の問題をまとめて返す）
create temp table e1_settings_bounds as select pg_temp.state_hash() as h;
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '', 'a<b', repeat('x', 21), '9:30', 0, 7),
          '{"ok": false, "code": "VALIDATION", "issues": [
             {"field": "eventName", "code": "REQUIRED"},
             {"field": "team1Name", "code": "INVALID_CHAR"},
             {"field": "team2Name", "code": "TOO_LONG"},
             {"field": "startTime", "code": "INVALID_FORMAT"},
             {"field": "matchMinutes", "code": "OUT_OF_RANGE", "params": {"min": 1, "max": 60}},
             {"field": "courtCount", "code": "OUT_OF_RANGE", "params": {"min": 1, "max": 6}}]}'::jsonb,
          '複数欄の問題をすべて issues に列挙する');
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            null, null, null, null, null, null)->'issues',
          '[{"field": "eventName", "code": "REQUIRED"}, {"field": "team1Name", "code": "REQUIRED"},
            {"field": "team2Name", "code": "REQUIRED"}, {"field": "startTime", "code": "REQUIRED"},
            {"field": "matchMinutes", "code": "REQUIRED"}, {"field": "courtCount", "code": "REQUIRED"}]'::jsonb,
          '全欄が NULL: すべて REQUIRED');
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', v.t, 8, 6)->'issues',
          '[{"field": "startTime", "code": "INVALID_FORMAT"}]'::jsonb, '開始時刻の形式違反: ' || v.t)
  from (values ('24:00'), ('9:30'), ('19:5'), ('19:25:00'), ('19-25'), ('1925'), ('aa:bb'), (' 19:25')) as v(t);
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '19:25', v.m, 6)->'issues'->0->>'field',
          'matchMinutes', '試合の長さの範囲外: ' || v.m)
  from (values (0), (61), (-5)) as v(m);
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '19:25', 8, v.c)->'issues'->0->>'field',
          'courtCount', 'コート数の範囲外: ' || v.c)
  from (values (0), (7), (-1)) as v(c);
select is(pg_temp.state_hash(), (select h from e1_settings_bounds), '検証失敗では何も書き込まれない');
-- コート使用中・存在しないイベント
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '19:25', 8, 3),
          '{"ok": false, "code": "COURT_IN_USE", "highest_used_court": "D"}'::jsonb, '使用中のコート D が入らないコート数 3: COURT_IN_USE');
select is(pg_temp.state_hash(), (select h from e1_settings_bounds), 'COURT_IN_USE では何も書き込まれない');
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 'x', 'a', 'b', '19:25', 8, 4)->>'ok', 'true', '使用中の最大コートちょうどのコート数 4 は成功');
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-00000000ffff', 'x', 'a', 'b', '19:25', 8, 4),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないイベント: NOT_FOUND');
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 'x', 'a', 'b', '19:25', 8, 1)->>'ok', 'true', '試合表が無いイベントはコート数1も可');

-- ---------------------------------------------------------------- admin_replace_roster
create temp table roster_before as select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            array['中村', '山田', '鈴木'], array['佐藤', '高橋']), '{"ok": true}'::jsonb, '名簿を置き換えられる');
select results_eq($$select team::int, position::int, name from public.roster_members
                     where event_id = '00000000-0000-4000-8000-0000000000e1' order by team, position$$,
                  $$values (1, 0, '中村'), (1, 1, '山田'), (1, 2, '鈴木'), (2, 0, '佐藤'), (2, 1, '高橋')$$,
                  '名簿が登録順で保存され、古い名簿は消える');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), (select revision + 1 from roster_before), '成功で revision が+1される');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            array['中村', '山田', '鈴木'], array['佐藤', '高橋']), '{"ok": true}'::jsonb, '同じ内容の再送も成功（冕等）');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 5::bigint, '再送で名簿が重複しない');
-- 旧RPCの互換: 保存すると欠席者の記録（absent_from_round）は消える。検証失敗では残る
update public.roster_members set absent_from_round = 2 where event_id = '00000000-0000-4000-8000-0000000000e1' and name = '山田';
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and absent_from_round is not null), 1::bigint,
          '旧RPC互換の前提: 欠席者が1名いる');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            array['中村', '山田', '鈴木'], array['佐藤', '高橋']), '{"ok": true}'::jsonb, '旧RPC互換: 欠席者がいる名簿でも同じ内容を保存できる');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and absent_from_round is not null), 0::bigint,
          '旧RPC互換: 保存後は欠席者の記録（absent_from_round）が消える');
update public.roster_members set absent_from_round = 2 where event_id = '00000000-0000-4000-8000-0000000000e1' and name = '山田';
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array['山田', '山田'], array[]::text[])->>'code', 'VALIDATION',
          '旧RPC互換: 検証に失敗する保存は VALIDATION');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and absent_from_round = 2 and name = '山田'), 1::bigint,
          '旧RPC互換: 検証失敗では欠席者の記録が残る（何も変わらない）');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            array['中村', '山田', '鈴木'], array['佐藤', '高橋'])->>'ok', 'true', '旧RPC互換: 後始末として同じ内容を保存する');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and absent_from_round is not null), 0::bigint,
          '旧RPC互換: 後始末の保存でも欠席者の記録は残らない');
create temp table roster_ok as select pg_temp.state_hash() as h;
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array['山田', '山田'], array[]::text[])->'issues',
          '[{"field": "roster", "code": "DUPLICATE", "params": {"name": "山田"}}]'::jsonb, '同じチーム内の重複: DUPLICATE');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array['山田'], array['山田'])->'issues',
          '[{"field": "roster", "code": "DUPLICATE", "params": {"name": "山田"}}]'::jsonb, 'チームをまたいだ重複: DUPLICATE');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array['山田・太郎'], array[]::text[])->'issues',
          '[{"field": "roster", "code": "INVALID_CHAR", "params": {"team": 1, "index": 0}}]'::jsonb, '区切り文字を含む名前: INVALID_CHAR（チームと位置を返す）');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array['a'], array['OPEN'])->'issues',
          '[{"field": "roster", "code": "RESERVED_WORD", "params": {"team": 2, "index": 0}}]'::jsonb, '予約語 OPEN: RESERVED_WORD');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array[repeat('あ', 21)], array[]::text[])->'issues'->0->>'code', 'TOO_LONG', '名前21文字: TOO_LONG');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array['a', null], array[]::text[])->'issues',
          '[{"field": "roster", "code": "REQUIRED", "params": {"team": 1, "index": 1}}]'::jsonb, '名前が NULL: REQUIRED');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            (select array_agg('p' || g) from generate_series(1, 51) g), array[]::text[])->'issues',
          '[{"field": "roster", "code": "TOO_LONG", "params": {"team": 1, "max": 50}}]'::jsonb, '51名: TOO_LONG（50名以内）');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            (select array_agg('p' || g) from generate_series(1, 50) g), (select array_agg('q' || g) from generate_series(1, 50) g))->>'ok',
          'true', '各チーム50名（上限）は成功');
create temp table roster_full as select pg_temp.state_hash() as h;
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', null, null), '{"ok": true}'::jsonb, 'NULL 配列は空の名簿として扱う');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 0::bigint, '空の名簿にできる');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-00000000ffff', array['a'], array['b']),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないイベント: NOT_FOUND');
-- 失敗しても名簿が変わらないこと（直前の空の名簿を復元してから検証）
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array['山田', '田中'], array['佐藤'])->>'ok', 'true', '名簿を再設定');
create temp table roster_small as select pg_temp.state_hash() as h;
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', array['x', 'x'], array['佐藤'])->>'code', 'VALIDATION', '検証失敗（別ケース）');
select is(pg_temp.state_hash(), (select h from roster_small), '名簿の検証失敗では既存の名簿が残る（何も変わらない）');

-- ---------------------------------------------------------------- admin_set_current_round
create temp table round_before as select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1';
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 3), '{"ok": true}'::jsonb, '最大ラウンドを設定できる');
select is((select current_round from public.events where id = '00000000-0000-4000-8000-0000000000e1'), 3::smallint, '現在ラウンドが変わる');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'), (select revision + 1 from round_before), '成功で revision が+1される');
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 3), '{"ok": true}'::jsonb, '同じ値の再送も成功（冕等）');
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 0), '{"ok": true}'::jsonb, '0（未開始）を設定できる');
create temp table round_zero as select pg_temp.state_hash() as h;
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 4),
          '{"ok": false, "code": "ROUND_OUT_OF_RANGE", "round_count": 3}'::jsonb, '最大ラウンド超過: ROUND_OUT_OF_RANGE（round_count 付き）');
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', -1)->>'code', 'ROUND_OUT_OF_RANGE', '負のラウンド: ROUND_OUT_OF_RANGE');
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', null)->>'code', 'ROUND_OUT_OF_RANGE', 'NULL: ROUND_OUT_OF_RANGE');
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-00000000ffff', 1)->>'code', 'NOT_FOUND', '存在しないイベント: NOT_FOUND');
select is(pg_temp.state_hash(), (select h from round_zero), '失敗した呼び出しでは何も変わらない');
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1)->>'code', 'ROUND_OUT_OF_RANGE', '試合表が無いイベント（round_count=0）で 1 は範囲外');

-- イベント間の独立: e1 を操作しても他のイベントの revision は変わらない
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000c1'), 2::bigint, '他イベント c1 の revision は、c1 を操作した回数だけ（設定保存1回）進む');

select * from finish();
rollback;
