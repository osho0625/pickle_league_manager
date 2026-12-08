-- 05_rpc_admin_match_table.test.sql
-- 検証対象: マイグレーション 20261210100000_team_mode.sql の節 G のうち admin_assign_rest_player（トークン認可・チーム分離）。
--   function-spec-supabase-schema-and-rpc.md 15。
-- 変更WF 202612071524-team-mode-redesign（T-041）: p_pin → p_token。admin_replace_match_table・admin_rename_slot・admin_open_slot は
--   削除済み（マイグレーション節 G）のため、その検査は除去した。試合表の検証・置き換えは admin_import_match_table（07 の試験と
--   verify-db-concurrency）が担当する。割当試験用の試合は表へ直接投入して準備する（試験は postgres で実行）。
--   欠席者の割当拒否（D-056）は従来どおり検証する。トークン不正・別チームのイベントの検査を追加した。
--   （delta-task-list の T-041 は 05_rpc_admin_roster と記載しているが、実在のファイル名は 05_rpc_admin_match_table。実在側に合わせた。DS候補）
--   試合表の置き換えの異常系（旧 admin_replace_match_table の約40ケース: 範囲・重複・欠番・予約語など）は、admin_import_match_table の
--   検査（private.match_table_issues）が担う。同じ関数を使うため、残件として pending に記録する（記録ファイル参照）。
-- plan の数は Temp の機械カウンタ（複数行を出す検査の直前の「-- [+N]」の規約）で突き合わせた。
begin;
select plan(36);
set local timezone = 'UTC';

create function pg_temp.state_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select e::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a::text from public.app_state a) x
$$;
create function pg_temp.match_hash(p_event uuid) returns text language sql as $$
  select md5(coalesce(string_agg(m::text, '|' order by m.round, m.court), '')) from public.matches m where m.event_id = p_event $$;

insert into public.teams (id, display_name) values ('pgtap-q5', '試合表試験1'), ('pgtap-q6', '試合表試験2');
insert into public.app_state (team_id) values ('pgtap-q5'), ('pgtap-q6');
select private.set_team_pin('pgtap-q5', 'pgtap-Test-PIN-01');
select private.set_team_pin('pgtap-q6', 'pgtap-Test-PIN-01');
create temp table tokens as
  select 'a'::text as k, (public.team_login('pgtap-q5', 'pgtap-Test-PIN-01') ->> 'token') as t
  union all select 'b', (public.team_login('pgtap-q6', 'pgtap-Test-PIN-01') ->> 'token');
grant select on tokens to public;
create function pg_temp.tok(p_key text) returns text language sql as $$ select t from tokens where k = p_key $$;

-- e2: 別チーム q6 のイベント（q5 の操作で影響を受けないことの確認用）
insert into public.events (id, name, team_id) values ('00000000-0000-4000-8000-0000000000e2', '試験B', 'pgtap-q6');
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b)
  values ('00000000-0000-4000-8000-0000000000e2', 1, 'A', '山田', '田中', '佐藤', '鈴木');
create temp table e2_before as select pg_temp.match_hash('00000000-0000-4000-8000-0000000000e2') as h;

-- ---------------------------------------------------------------- トークン・チーム分離
-- ---------------------------------------------------------------- admin_assign_rest_player
-- e4: 名簿8名（小林・渡辺はラウンド1の休憩者）
insert into public.events (id, name, court_count, team_id) values ('00000000-0000-4000-8000-0000000000e4', '割当試験', 2, 'pgtap-q5');
insert into public.roster_members (event_id, team, position, name) values
  ('00000000-0000-4000-8000-0000000000e4', 1, 0, '山田'), ('00000000-0000-4000-8000-0000000000e4', 1, 1, '田中'),
  ('00000000-0000-4000-8000-0000000000e4', 1, 2, '中村'), ('00000000-0000-4000-8000-0000000000e4', 1, 3, '小林'),
  ('00000000-0000-4000-8000-0000000000e4', 2, 0, '佐藤'), ('00000000-0000-4000-8000-0000000000e4', 2, 1, '鈴木'),
  ('00000000-0000-4000-8000-0000000000e4', 2, 2, '高橋'), ('00000000-0000-4000-8000-0000000000e4', 2, 3, '渡辺');
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
  ('00000000-0000-4000-8000-0000000000e4', 1, 'A', '山田', '田中', '佐藤', '鈴木'),
  ('00000000-0000-4000-8000-0000000000e4', 1, 'B', '中村', null, '高橋', null),
  ('00000000-0000-4000-8000-0000000000e4', 2, 'A', '山田', null, '佐藤', '高橋');
update public.events set round_count = 2 where id = '00000000-0000-4000-8000-0000000000e4';
update public.events set matches_updated_at = null, revision = 20 where id = '00000000-0000-4000-8000-0000000000e4';
create temp table e4_assign_ok_cross as select pg_temp.state_hash() as h;
select is(public.admin_assign_rest_player('bad-token', '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '渡辺')->>'code', 'TOKEN_INVALID', '不正トークン: TOKEN_INVALID');
select is(public.admin_assign_rest_player(pg_temp.tok('b'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '渡辺')->>'code', 'NOT_FOUND', '別チームのトークンでは q5 のイベントを操作できない: NOT_FOUND');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e2', 1, 'A', 0, '山田')->>'code', 'NOT_FOUND', '別チームのイベントは操作できない: NOT_FOUND');
select is(pg_temp.state_hash(), (select h from e4_assign_ok_cross), 'トークン不正・チーム越えでは何も変わらない');

select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 1, '小林'), '{"ok": true}'::jsonb, 'OPEN 枠に休憩者を割り当てられる');
select is((select slot_p1b from public.matches where event_id = '00000000-0000-4000-8000-0000000000e4' and round = 1 and court = 'B'), '小林', '指定した位置（1）に入る');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e4'), 21::bigint, '成功で revision が+1される');
select isnt((select matches_updated_at from public.events where id = '00000000-0000-4000-8000-0000000000e4'), null, '成功で matches_updated_at が更新される');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 1, '小林'), '{"ok": true}'::jsonb, '既に同じ名前の枠への再送は成功（冕等）');
select is((select revision from public.events where id = '00000000-0000-4000-8000-0000000000e4'), 21::bigint, '冗等な再送では revision を進めない');
create temp table e4_assign_ok as select pg_temp.state_hash() as h;
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 1, '渡辺'),
          '{"ok": false, "code": "SLOT_NOT_OPEN"}'::jsonb, '先に割り当てられた枠への別人の割当: SLOT_NOT_OPEN');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 0, '渡辺')->>'code', 'SLOT_NOT_OPEN', '元から埋まっている枠への割当: SLOT_NOT_OPEN');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, 'ゲスト'),
          '{"ok": false, "code": "NOT_REST_PLAYER"}'::jsonb, '名簿に無い名前: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '山田')->>'code', 'NOT_REST_PLAYER', '同じラウンドの他の枠にいる人（山田）: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '小林')->>'code', 'NOT_REST_PLAYER', '同じラウンドの別の枠に割り当て済みの人（小林）: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '')->'issues', '[{"field": "name", "code": "REQUIRED"}]'::jsonb, '名前が空: VALIDATION');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, 'OPEN')->'issues', '[{"field": "name", "code": "RESERVED_WORD"}]'::jsonb, '名前が OPEN: VALIDATION');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 4, '渡辺')->>'code', 'VALIDATION', '位置4: VALIDATION');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 9, 'A', 0, '渡辺')->>'code', 'NOT_FOUND', '存在しない枝: NOT_FOUND');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff', 1, 'B', 3, '渡辺')->>'code', 'NOT_FOUND', '存在しないイベント: NOT_FOUND');
select is(pg_temp.state_hash(), (select h from e4_assign_ok), '失敗した呼び出しでは何も変わらない（assign）');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 2, 'A', 1, '小林'), '{"ok": true}'::jsonb, '同じ名前でも別ラウンドの枠には割り当てられる');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e4', 1, 'B', 3, '渡辺'), '{"ok": true}'::jsonb, 'もう一人の休憩者（渡辺）を別の OPEN 枠に割り当てられる');
select results_eq($$select slot_p1a, slot_p1b, slot_p2a, slot_p2b from public.matches
                     where event_id = '00000000-0000-4000-8000-0000000000e4' and round = 1 and court = 'B'$$,
                  $$values ('中村', '小林', '高橋', '渡辺')$$, '割り当て後の枠の状態');
-- 欠席者の拒否（e5: 山田は R2 から・田中は R3 から・佐藤は R1 から欠席。中村は欠席でない）
insert into public.events (id, name, court_count, round_count, team_id) values ('00000000-0000-4000-8000-0000000000e5', '欠席試験', 2, 3, 'pgtap-q5');
insert into public.roster_members (event_id, team, position, name, absent_from_round) values
  ('00000000-0000-4000-8000-0000000000e5', 1, 0, '山田', 2), ('00000000-0000-4000-8000-0000000000e5', 1, 1, '田中', 3), ('00000000-0000-4000-8000-0000000000e5', 1, 2, '中村', null), ('00000000-0000-4000-8000-0000000000e5', 2, 0, '佐藤', 1);
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
  ('00000000-0000-4000-8000-0000000000e5', 1, 'A', null, null, null, null), ('00000000-0000-4000-8000-0000000000e5', 2, 'A', null, null, null, null), ('00000000-0000-4000-8000-0000000000e5', 3, 'A', null, null, null, null);
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 2, 'A', 0, '山田'),
          '{"ok": false, "code": "NOT_REST_PLAYER"}'::jsonb, '欠席の開始ラウンドちょうど（R2）の割当: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 3, 'A', 0, '山田')->>'code', 'NOT_REST_PLAYER', '欠席の開始ラウンドより後（R3）の割当: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 1, 'A', 0, '山田'), '{"ok": true}'::jsonb, '欠席の開始ラウンドより前（R1）の割当はできる');
select is((select slot_p1a from public.matches where event_id = '00000000-0000-4000-8000-0000000000e5' and round = 1 and court = 'A'), '山田', '開始ラウンドより前の割当は指定した位置に入る');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 2, 'A', 1, '田中'), '{"ok": true}'::jsonb, '別の欠席者（田中は R3 から）も開始ラウンドの前（R2）なら割当できる');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 3, 'A', 1, '田中')->>'code', 'NOT_REST_PLAYER', '田中の開始ラウンド（R3）の割当: NOT_REST_PLAYER');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 3, 'A', 2, '中村'), '{"ok": true}'::jsonb, '欠席でない人は従来どおり割当できる');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 1, 'A', 3, '佐藤')->>'code', 'NOT_REST_PLAYER', '開始ラウンドが R1 の欠席者は R1 から割当できない');
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 1, 'A', 0, '山田'), '{"ok": true}'::jsonb, '割当済みの欠席前の枠への再送は成功（冪等）');
create temp table e5_assign_ok as select pg_temp.state_hash() as h;
select is(public.admin_assign_rest_player(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e5', 3, 'A', 3, '山田')->>'code', 'NOT_REST_PLAYER', '欠席者の拒否（状態確認用の呼び出し）');
select is(pg_temp.state_hash(), (select h from e5_assign_ok), '欠席者の拒否では何も変わらない');
select is(pg_temp.match_hash('00000000-0000-4000-8000-0000000000e2'), (select h from e2_before), '他イベント e2 の試合表は最後まで変わらない');

select * from finish();
rollback;
