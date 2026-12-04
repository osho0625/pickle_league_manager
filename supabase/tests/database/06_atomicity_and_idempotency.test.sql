-- 06_atomicity_and_idempotency.test.sql
-- 検証対象: 運営 RPC の原子性（途中で失敗したら何も書き込まない）と冪等性（再送で結果が変わらない）、
--   revision の単調増加、イベント行ロックによる直列化の仕組み。
--   function-spec-supabase-schema-and-rpc.md 共通規約・テスト観点(d)。UC-032・UC-035。
-- 原子性の再現方法: 書き込みの途中で必ず失敗する BEFORE トリガーを作り、RPC が例外で終わったときに
--   それまでの書き込み（削除・挿入）がすべて取り消されることを確かめる（トリガーはこのトランザクション内のみ）。
-- 変更WF ui-roster-open-propagation（D-057）: 旧RPC・admin_assign_rest_player の原子性・冪等性の期待値は変えていない。
--   共通の試験改善として、イベント行ロックと PIN 検証の順序の確認（末尾の2検査）を、マイグレーション8の新RPC3本にも広げた
--   （新RPC自体の原子性・冪等性は 07 で検証する）。
-- 変更WF 202612042124-rename-member-propagation（D-020）: 同じ2検査をマイグレーション9の新RPC2本（admin_rename_member・
--   admin_restore_rename_member）にも広げた（2検査×2関数＝+4、plan 64→68）。新RPC自体の動作は 08 で検証する。
begin;
select plan(68);
set local timezone = 'UTC';

-- 内容の指紋（revision・更新時刻は除く）。冪等性（再送で結果が変わらない）の確認に使う
create function pg_temp.content_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select (e.id, e.name, e.team1_name, e.team2_name, e.start_time, e.match_minutes, e.court_count,
            e.current_round, e.round_count)::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a.current_event_id::text from public.app_state a) x
$$;
create function pg_temp.full_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select e::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a::text from public.app_state a) x
$$;

do $$ begin perform private.set_admin_pin('pgtap-Test-PIN-01'); end $$;
update public.app_state set current_event_id = null;
insert into public.events (id, name) values ('00000000-0000-4000-8000-0000000000e1', '試験A'),
                                           ('00000000-0000-4000-8000-0000000000e2', '試験B');
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            array['山田', '田中', '中村'], array['佐藤', '鈴木', '高橋'])->>'ok', 'true', '準備: 名簿');
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
            '[{"round": 1, "court": "A", "slots": ["山田", "田中", "佐藤", "鈴木"]},
              {"round": 1, "court": "B", "slots": ["中村", null, "高橋", null]},
              {"round": 2, "court": "A", "slots": ["山田", "中村", "佐藤", "高橋"]}]')->>'ok', 'true', '準備: 試合表');

-- ---------------------------------------------------------------- 原子性
create function public._pgtap_fail_marker() returns trigger language plpgsql as $$
begin
  raise exception 'forced failure for atomicity test' using errcode = 'P0001';
end $$;
create trigger pgtap_matches_fail before insert or update on public.matches
  for each row when (new.slot_p1a = 'FAIL') execute function public._pgtap_fail_marker();
create trigger pgtap_roster_fail before insert on public.roster_members
  for each row when (new.name = 'FAIL') execute function public._pgtap_fail_marker();
-- イベント行の更新（revision の+1）が必ず失敗する状態を作る: name='TRIGGER_FAIL' のイベントは revision を進められない
create trigger pgtap_events_fail before update on public.events
  for each row when (new.name = 'TRIGGER_FAIL' and new.revision > old.revision) execute function public._pgtap_fail_marker();

create temp table h_before as select pg_temp.full_hash() as h;
select throws_ok($$select public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
                     '[{"round": 1, "court": "A", "slots": ["新1", "新2", "新3", "新4"]},
                       {"round": 1, "court": "B", "slots": ["FAIL", null, null, null]}]')$$,
                 'P0001', 'forced failure for atomicity test', '試合表の置換が途中で失敗した');
select is(pg_temp.full_hash(), (select h from h_before), '試合表の置換が途中で失敗しても、削除も挿入も取り消され旧データが残る（revision も不変）');
select throws_ok($$select public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1',
                     array['新A', 'FAIL'], array['新B'])$$,
                 'P0001', 'forced failure for atomicity test', '名簿の置換が途中で失敗した');
select is(pg_temp.full_hash(), (select h from h_before), '名簿の置換が途中で失敗しても、旧名簿が残る');
select throws_ok($$select public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, 'FAIL')$$,
                 'P0001', 'forced failure for atomicity test', '枠の名前変更が失敗した');
select is(pg_temp.full_hash(), (select h from h_before), '枠の名前変更が失敗しても何も変わらない');
-- 最後の手順（revision+1）で失敗した場合、先に行った設定の更新も取り消される
select throws_ok($$select public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000e2',
                     'TRIGGER_FAIL', 'a', 'b', '10:00', 9, 5)$$,
                 'P0001', 'forced failure for atomicity test', '設定保存の最後の手順（revision+1）が失敗した');
select is(pg_temp.full_hash(), (select h from h_before), '最後の手順が失敗すると、先の設定の更新も取り消される');
drop trigger pgtap_matches_fail on public.matches;
drop trigger pgtap_roster_fail on public.roster_members;
drop trigger pgtap_events_fail on public.events;
-- 期待される失敗（PIN不一致）は例外にしないので、失敗回数の記録は残る
create temp table failed_before as select failed_count from private.admin_pin;
select is(public.admin_set_current_round('wrong-pin-0001', '00000000-0000-4000-8000-0000000000e1', 1)->>'code', 'PIN_INVALID', 'PIN 不一致は例外ではなく戻り値で返る');
select is((select failed_count from private.admin_pin), (select (failed_count + 1)::smallint from failed_before), 'PIN 不一致の失敗回数は呼び出しをまたいで残る（総当たり対策が有効）');
update private.admin_pin set failed_count = 0;

-- ---------------------------------------------------------------- 冪等性（同じ引数の再送で内容が変わらない）
create temp table idem as select 0 as step, ''::text as h where false;
select is(public.admin_create_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', '冪等イベント')->>'ok', 'true', '冪等: 作成（1回目）');
insert into idem select 1, pg_temp.content_hash();
select is(public.admin_create_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', '冪等イベント')->>'ok', 'true', '冪等: 作成（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 1), '作成の再送で内容は変わらない');

select is(public.admin_set_current_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1')->>'ok', 'true', '冪等: 現在イベント（1回目）');
insert into idem select 2, pg_temp.content_hash();
select is(public.admin_set_current_event('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1')->>'ok', 'true', '冪等: 現在イベント（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 2), '現在イベント選択の再送で内容は変わらない');

select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', '冪等', 'X', 'Y', '20:00', 9, 5)->>'ok', 'true', '冪等: 設定（1回目）');
insert into idem select 3, pg_temp.content_hash();
select is(public.admin_update_event_settings('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', '冪等', 'X', 'Y', '20:00', 9, 5)->>'ok', 'true', '冪等: 設定（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 3), '設定保存の再送で内容は変わらない');

select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', array['a', 'b'], array['c'])->>'ok', 'true', '冪等: 名簿（1回目）');
insert into idem select 4, pg_temp.content_hash();
select is(public.admin_replace_roster('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', array['a', 'b'], array['c'])->>'ok', 'true', '冪等: 名簿（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 4), '名簿置換の再送で内容は変わらない');

select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1',
            '[{"round": 1, "court": "A", "slots": ["a", "b", "c", null]}]')->>'ok', 'true', '冪等: 試合表（1回目）');
insert into idem select 5, pg_temp.content_hash();
select is(public.admin_replace_match_table('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1',
            '[{"round": 1, "court": "A", "slots": ["a", "b", "c", null]}]')->>'ok', 'true', '冪等: 試合表（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 5), '試合表置換の再送で内容は変わらない');

select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1)->>'ok', 'true', '冪等: ラウンド（1回目）');
insert into idem select 6, pg_temp.content_hash();
select is(public.admin_set_current_round('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1)->>'ok', 'true', '冪等: ラウンド（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 6), 'ラウンド設定の再送で内容は変わらない');

select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1, 'A', 0, 'z')->>'ok', 'true', '冪等: 名前変更（1回目）');
insert into idem select 7, pg_temp.content_hash();
select is(public.admin_rename_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1, 'A', 0, 'z')->>'ok', 'true', '冪等: 名前変更（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 7), '名前変更の再送で内容は変わらない');

select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1, 'A', 1)->>'ok', 'true', '冪等: OPEN化（1回目）');
insert into idem select 8, pg_temp.content_hash();
select is(public.admin_open_slot('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1, 'A', 1)->>'ok', 'true', '冪等: OPEN化（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 8), 'OPEN化の再送で内容は変わらない');

select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1, 'A', 1, 'b')->>'ok', 'true', '冪等: 休憩者割当（1回目）');
insert into idem select 9, pg_temp.content_hash();
select is(public.admin_assign_rest_player('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000c1', 1, 'A', 1, 'b')->>'ok', 'true', '冪等: 休憩者割当（再送）');
select is(pg_temp.content_hash(), (select h from idem where step = 9), '休憩者割当の再送で内容は変わらない');

-- ---------------------------------------------------------------- revision の単調増加とイベント間の独立
-- イベント c1 は作成直後の revision=1 から、成功した書き込み1回ごとに+1される
-- （設定1・名簿1・試合表1・ラウンド1・名前変更1・OPEN化1・割大1 = 7 回。再送は各マイナスのとおり進むので合計を確認）
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000c1'), 14::bigint,
          'revision は成功した書き込みの回数だけ進む（再送の冒等な割当を除く成功13回）');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e2'), 1::bigint, '他のイベント e2 の revision は進まない（イベント間で独立）');
select ok((select updated_at >= created_at from public.events where id = '00000000-0000-4000-8000-0000000000c1'), 'updated_at は巨も戻らない');

-- ---------------------------------------------------------------- 直列化の仕組み（実際の並列実行は scripts/verify-db-concurrency.mjs）
select matches(pg_get_functiondef(p.oid), 'where (e\.)?id = p_event_id for update',
               p.proname || ' はイベント行を FOR UPDATE でロックする')
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('admin_set_current_event', 'admin_update_event_settings', 'admin_replace_roster', 'admin_set_current_round',
                     'admin_replace_match_table', 'admin_rename_slot', 'admin_open_slot', 'admin_assign_rest_player',
                     'admin_import_match_table', 'admin_open_slot_from_round', 'admin_restore_open_slots',
                     'admin_rename_member', 'admin_restore_rename_member')
 order by p.proname;
select cmp_ok(strpos(pg_get_functiondef(p.oid), 'private.check_pin'), '<', strpos(pg_get_functiondef(p.oid), 'for update'),
              p.proname || ' は PIN 検証をイベント行ロックより先に行う（ロック順: PIN行→イベント行）')
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('admin_set_current_event', 'admin_update_event_settings', 'admin_replace_roster', 'admin_set_current_round',
                     'admin_replace_match_table', 'admin_rename_slot', 'admin_open_slot', 'admin_assign_rest_player',
                     'admin_import_match_table', 'admin_open_slot_from_round', 'admin_restore_open_slots',
                     'admin_rename_member', 'admin_restore_rename_member')
 order by p.proname;

select * from finish();
rollback;
