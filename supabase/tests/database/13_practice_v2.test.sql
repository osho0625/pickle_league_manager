-- 13_practice_v2.test.sql
-- 検証対象: マイグレーション 20261210100000_team_mode.sql の節 I・J（練習 v2 のテーブルと RPC）。
--   practice_upsert_member / practice_import_members / practice_delete_member / practice_set_participation /
--   practice_set_all_participation / practice_set_matchups / practice_set_member_settings / practice_save_round /
--   practice_set_result / practice_clear_result / practice_clear_all / practice_get_state / get_practice_view
--   設計: changes/202612071524-team-mode-redesign/delta-design-db-migration.md 5・6章、delta-design-tests.md S6。
-- 観点: 権限／トークン認可／チーム分離／冪等と applied:false（キューの詰まりの防止）／practice_revision の増え方／
--       名前・配列長・round_no・play_date の範囲／改名の伝播と削除のスナップショット／保持（1万試合）／成績の集計／公開の形。
-- 注意: 本ファイルは作成まで（実行は CI の db-test。ローカルに Docker がない）。plan の数は「[+N]」の合計と機械で突き合わせた。
--   試験用PINは pgTAP 内だけの仮の値。begin ... rollback で何も残さない。
begin;
select plan(171);
-- ---------------------------------------------------------------- 準備
insert into public.teams (id, display_name) values ('pgtap-pa', 'チームA'), ('pgtap-pb', 'チームB'), ('pgtap-pc', 'チームC');
insert into public.app_state (team_id) values ('pgtap-pa'), ('pgtap-pb'), ('pgtap-pc');
select private.set_team_pin('pgtap-pa', 'pgtap-Test-PIN-01');
select private.set_team_pin('pgtap-pb', 'pgtap-Test-PIN-01');
select private.set_team_pin('pgtap-pc', 'pgtap-Test-PIN-01');
create temp table tokens as
  select 'a'::text as k, (public.team_login('pgtap-pa', 'pgtap-Test-PIN-01') ->> 'token') as t
  union all select 'b', (public.team_login('pgtap-pb', 'pgtap-Test-PIN-01') ->> 'token')
  union all select 'c', (public.team_login('pgtap-pc', 'pgtap-Test-PIN-01') ->> 'token');
create function pg_temp.tok(p_key text) returns text language sql as $$ select t from tokens where k = p_key $$;
create function pg_temp.u(p_n int) returns uuid language sql as $$ select ('00000000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Asia/Tokyo')::date $$;
create function pg_temp.rev(p_team text) returns bigint language sql as $$ select practice_revision from public.app_state where team_id = p_team $$;
create function pg_temp.mem(p_n int, p_name text, p_gender text default 'M') returns jsonb language sql as $$
  select jsonb_build_object('id', pg_temp.u(p_n)::text, 'name', p_name, 'gender', p_gender, 'position', least(p_n, 99)) $$;
-- 試合（id は 1000+n。s1・s2 が NULL なら結果なし）
create function pg_temp.mt(p_n int, p_court int, p_a text, p_b text, p_c text, p_d text, p_s1 int default null, p_s2 int default null)
returns jsonb language sql as $$
  select jsonb_build_object('id', pg_temp.u(1000 + p_n)::text, 'court', p_court,
    'p1a', p_a, 'p1b', p_b, 'p2a', p_c, 'p2b', p_d, 'score1', p_s1, 'score2', p_s2) $$;
create function pg_temp.rd(p_date date, p_no int, p_courts int, p_rest jsonb, p_matches jsonb) returns jsonb language sql as $$
  select jsonb_build_object('play_date', p_date::text, 'round_no', p_no, 'court_count', p_courts,
    'rest_names', p_rest, 'matches', p_matches) $$;
-- ---------------------------------------------------------------- 権限
-- [+26]
select ok(has_function_privilege(r, f, 'EXECUTE'), r || ' は ' || f || ' を実行できる')
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array['public.practice_upsert_member(text, jsonb)', 'public.practice_import_members(text, jsonb)',
                    'public.practice_delete_member(text, uuid)', 'public.practice_set_participation(text, uuid, boolean)',
                    'public.practice_set_all_participation(text, boolean)', 'public.practice_set_matchups(text, jsonb)',
                    'public.practice_set_member_settings(text, uuid, jsonb)', 'public.practice_save_round(text, jsonb)',
                    'public.practice_set_result(text, uuid, smallint, smallint)', 'public.practice_clear_result(text, uuid)',
                    'public.practice_clear_all(text)', 'public.practice_get_state(text)', 'public.get_practice_view(text)']) as f;
-- [+14]
select ok(not has_function_privilege(r, f, 'EXECUTE'), r || ' は ' || f || ' を実行できない')
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array['private.practice_lock(text)', 'private.practice_bump(text)', 'private.practice_int(jsonb)',
                    'private.practice_standings(text)', 'private.practice_day_rounds(text, date, boolean)',
                    'private.practice_matchups(text)', 'private.practice_settings_issue(jsonb, uuid, jsonb)']) as f;
-- [+8]
select ok(not has_table_privilege(r, t, 'SELECT, INSERT, UPDATE, DELETE'), r || ' は ' || t || ' に権限がない')
  from unnest(array['anon', 'authenticated']) as r,
       unnest(array['public.practice_members', 'public.practice_settings', 'public.practice_rounds', 'public.practice_matches']) as t;
select is(to_regclass('public.practice_sessions'), null, '旧テーブル practice_sessions は削除済み');
-- ---------------------------------------------------------------- 認可（トークン）
select is(public.practice_upsert_member('bad-token', pg_temp.mem(1, '山田')) ->> 'code', 'TOKEN_INVALID', '不正トークン: upsert');
select is(public.practice_set_all_participation('bad-token', true) ->> 'code', 'TOKEN_INVALID', '不正トークン: set_all');
select is(public.practice_save_round('bad-token', pg_temp.rd(pg_temp.today(), 1, 1, '[]', '[]')) ->> 'code', 'TOKEN_INVALID', '不正トークン: save_round');
select is(public.practice_clear_all('bad-token') ->> 'code', 'TOKEN_INVALID', '不正トークン: clear_all');
select is(public.practice_get_state('bad-token') ->> 'code', 'TOKEN_INVALID', '不正トークン: practice_get_state');
select is(public.get_practice_view('no-such-team') ->> 'code', 'NOT_FOUND', '存在しないチーム: get_practice_view は NOT_FOUND');
-- ---------------------------------------------------------------- practice_upsert_member
select is(pg_temp.rev('pgtap-pa'), 1::bigint, '初期の practice_revision は 1');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(1, '山田')) ->> 'ok', 'true', '新規の人を追加できる');
select is(pg_temp.rev('pgtap-pa'), 2::bigint, '追加で practice_revision が +1');
select is((select participating from public.practice_members where team_id = 'pgtap-pa' and id = pg_temp.u(1)), false, '新規の人は participating=false');
select is((select settings -> 'allowed_pair_kinds' from public.practice_members where team_id = 'pgtap-pa' and id = pg_temp.u(1)),
          '["MM", "FF", "MX"]'::jsonb, '新規の人の settings は初期値');
select public.practice_set_participation(pg_temp.tok('a'), pg_temp.u(1), true);
select is(public.practice_upsert_member(pg_temp.tok('a'),
            pg_temp.mem(1, '山田', 'F') || jsonb_build_object('settings',
              '{"allowed_pair_kinds": ["MM"], "avoid_partners": [], "avoid_opponents": [], "fixed_partner": null}'::jsonb)) ->> 'ok',
          'true', '既存の人の修正（性別と settings つき）');
select is((select gender || participating::text from public.practice_members where team_id = 'pgtap-pa' and id = pg_temp.u(1)),
          'Ftrue', '既存の人: 性別は更新・参加状態は維持');
select is((select settings -> 'allowed_pair_kinds' from public.practice_members where team_id = 'pgtap-pa' and id = pg_temp.u(1)),
          '["MM", "FF", "MX"]'::jsonb, '既存の人の settings は upsert で上書きされない');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(2, '田中')) ->> 'ok', 'true', '2人目を追加');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(3, '田中')) ->> 'code', 'DUPLICATE', '同名は DUPLICATE');
select is((select count(*)::int from public.practice_members where team_id = 'pgtap-pa'), 2, 'DUPLICATE のとき何も追加されない');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(3, '山田 ')) ->> 'code', 'DUPLICATE', '前後の空白を除いた同名も DUPLICATE');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(3, 'A・B')) ->> 'ok', 'true', '区切り文字を含む名前を許可（A4）');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(4, repeat('あ', 21))) #>> '{issues,0,code}', 'TOO_LONG', '21文字は TOO_LONG');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(4, '<b>')) #>> '{issues,0,code}', 'INVALID_CHAR', '<> は INVALID_CHAR');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(4, '佐藤', 'X')) #>> '{issues,0,field}', 'gender', '性別が M/F/U 以外は VALIDATION');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(4, '佐藤') || '{"settings": {"allowed_pair_kinds": ["MM"], "avoid_partners": ["00000000-0000-4000-8000-000000009999"], "avoid_opponents": [], "fixed_partner": null}}'::jsonb) #>> '{issues,0,code}',
          'UNKNOWN_MEMBER', '新規の人の settings が名簿にいない相手を指すと VALIDATION');
-- 改名の伝播と DUPLICATE の事前検査（A5）
select public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 1, 1, '["山田"]',
  jsonb_build_array(pg_temp.mt(1, 1, '田中', 'A・B', 'x1', 'x2'))));
select public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 2, 1, '["田中"]',
  jsonb_build_array(pg_temp.mt(2, 1, '山田', 'x1', 'x2', 'x3'))));
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(2, '山田')) ->> 'code', 'DUPLICATE', '改名先が既存の名前なら DUPLICATE');
select is((select p1a from public.practice_matches where team_id = 'pgtap-pa' and id = pg_temp.u(1001)), '田中', 'DUPLICATE のとき試合の名前は変わらない');
select is((select rest_names from public.practice_rounds where team_id = 'pgtap-pa' and round_no = 1 and play_date = pg_temp.today()), array['山田'], 'DUPLICATE のとき休みの名前は変わらない');
select is(public.practice_upsert_member(pg_temp.tok('a'), pg_temp.mem(2, '田村')) ->> 'ok', 'true', '改名できる');
select is((select p1a from public.practice_matches where team_id = 'pgtap-pa' and id = pg_temp.u(1001)), '田村', '改名が試合の名前へ伝播する');
select is((select rest_names from public.practice_rounds where team_id = 'pgtap-pa' and round_no = 2 and play_date = pg_temp.today()), array['田村'], '改名が休みの名前へ伝播する');
-- 名簿の上限（100名）
insert into public.practice_members (team_id, id, name, gender, position)
  select 'pgtap-pb', pg_temp.u(5000 + g), 'member' || g, 'U', least(g, 99) from generate_series(1, 100) as g;
select is(public.practice_upsert_member(pg_temp.tok('b'), pg_temp.mem(1, '新人')) ->> 'code', 'ROSTER_FULL', '100名のとき新規は ROSTER_FULL');
select is((select count(*)::int from public.practice_members where team_id = 'pgtap-pb'), 100, 'ROSTER_FULL のとき追加されない');
select is(public.practice_upsert_member(pg_temp.tok('b'), pg_temp.mem(5001, 'renamed1')) ->> 'ok', 'true', '100名でも既存の人の修正はできる');
-- ---------------------------------------------------------------- practice_import_members
select is(public.practice_import_members(pg_temp.tok('c'), jsonb_build_array(pg_temp.mem(1, '甲'), pg_temp.mem(2, '乙'), pg_temp.mem(3, '丙'))) #>> '{added}', '3', '取込: 3人追加');
select is((select count(*)::int from public.practice_members where team_id = 'pgtap-pc' and not participating), 3, '取込した人は participating=false');
select is(public.practice_import_members(pg_temp.tok('c'), jsonb_build_array(pg_temp.mem(4, '甲'), pg_temp.mem(5, '丁'))) #>> '{unchanged}', '1', '取込: 既存の名前は変更しない（unchanged）');
select is((select name from public.practice_members where team_id = 'pgtap-pc' and id = pg_temp.u(4)), null, '取込: 既存の名前の別 id は追加されない');
select is(public.practice_import_members(pg_temp.tok('b'), jsonb_build_array(pg_temp.mem(1, '新人1'), pg_temp.mem(2, '新人2'))) #>> '{skipped}', '2', '取込: 100名を超える分は skipped');
select is((select count(*)::int from public.practice_members where team_id = 'pgtap-pb'), 100, '取込: 100名を超えて追加しない');
select is(public.practice_import_members(pg_temp.tok('c'), (select jsonb_agg(pg_temp.mem(g, 'bulk' || g)) from generate_series(1, 101) as g)) ->> 'code', 'VALIDATION', '取込: 101件は VALIDATION');
select is(public.practice_import_members(pg_temp.tok('c'), jsonb_build_array(pg_temp.mem(90, 'ok1'), jsonb_build_object('id', 'x'))) ->> 'code', 'VALIDATION', '取込: 1件でも不正なら VALIDATION');
select is((select count(*)::int from public.practice_members where team_id = 'pgtap-pc'), 4, '取込: VALIDATION のとき何も書かない');
-- ---------------------------------------------------------------- 参加状態・全員・applied:false
select is(public.practice_set_participation(pg_temp.tok('a'), pg_temp.u(2), true) ->> 'applied', 'true', '参加にできる');
select is(public.practice_set_participation(pg_temp.tok('a'), pg_temp.u(404), true) ->> 'applied', 'false', '存在しない人は applied:false');
select is(public.practice_set_participation(pg_temp.tok('a'), pg_temp.u(404), true) ->> 'ok', 'true', '存在しない人でも ok:true（キューを詰まらせない）');
create temp table rv as select pg_temp.rev('pgtap-pa') as before_rev;
select public.practice_set_participation(pg_temp.tok('a'), pg_temp.u(404), false);
select is(pg_temp.rev('pgtap-pa'), (select before_rev from rv), 'applied:false では practice_revision を増やさない');
update rv set before_rev = pg_temp.rev('pgtap-pa');
select is(public.practice_set_all_participation(pg_temp.tok('a'), false) ->> 'changed', '2', '全員を不参加: 変わった人数 2（山田・田村）');
select is(pg_temp.rev('pgtap-pa'), (select before_rev + 1 from rv), '全員の操作で practice_revision は1だけ増える（AC-144）');
select is((select count(*)::int from public.practice_members where team_id = 'pgtap-pa' and participating), 0, '全員が不参加になった');
select is(public.practice_set_all_participation(pg_temp.tok('a'), true) ->> 'changed', '3', '全員を参加: 3人');
select is((select count(*)::int from public.practice_members where team_id = 'pgtap-pb' and participating), 0, '他チームの参加状態は変わらない');
-- ---------------------------------------------------------------- practice_set_matchups
select is(public.practice_set_matchups(pg_temp.tok('a'), '{"MM_MM": true}'::jsonb) ->> 'code', 'VALIDATION', '対戦設定: キーが欠けると VALIDATION');
select is(public.practice_set_matchups(pg_temp.tok('a'), '{"MM_MM": true, "FF_FF": true, "MX_MX": true, "MM_FF": true, "MM_MX": true, "FF_MX": "no"}'::jsonb) ->> 'code', 'VALIDATION', '対戦設定: 真偽値以外は VALIDATION');
select is(public.practice_set_matchups(pg_temp.tok('a'), '{"MM_MM": false, "FF_FF": true, "MX_MX": true, "MM_FF": true, "MM_MX": true, "FF_MX": true}'::jsonb) ->> 'ok', 'true', '対戦設定を保存できる');
select is(public.practice_get_state(pg_temp.tok('a')) #>> '{matchups,MM_MM}', 'false', 'practice_get_state が対戦設定を返す');
select is(public.practice_get_state(pg_temp.tok('b')) #>> '{matchups,MM_MM}', 'true', '設定がないチームは全て許可');
-- ---------------------------------------------------------------- practice_set_member_settings
select is(public.practice_set_member_settings(pg_temp.tok('a'), pg_temp.u(1),
            jsonb_build_object('allowed_pair_kinds', jsonb_build_array('MX'), 'avoid_partners', jsonb_build_array(pg_temp.u(2)::text),
                               'avoid_opponents', '[]'::jsonb, 'fixed_partner', null)) ->> 'applied', 'true', '人ごとの設定を保存できる');
select is((select settings -> 'avoid_partners' ->> 0 from public.practice_members where team_id = 'pgtap-pa' and id = pg_temp.u(1)), pg_temp.u(2)::text, '設定が保存されている');
select is(public.practice_set_member_settings(pg_temp.tok('a'), pg_temp.u(1),
            jsonb_build_object('allowed_pair_kinds', jsonb_build_array('MM'), 'avoid_partners', '[]'::jsonb,
                               'avoid_opponents', '[]'::jsonb, 'fixed_partner', pg_temp.u(1)::text)) #>> '{issues,0,code}', 'SELF_REFERENCE', '自己指定は VALIDATION');
select is(public.practice_set_member_settings(pg_temp.tok('a'), pg_temp.u(1),
            jsonb_build_object('allowed_pair_kinds', jsonb_build_array('MM'), 'avoid_partners', jsonb_build_array(pg_temp.u(2)::text),
                               'avoid_opponents', '[]'::jsonb, 'fixed_partner', pg_temp.u(2)::text)) #>> '{issues,0,code}', 'FIXED_PARTNER_CONFLICT', '固定ペアと「ペアにしない」の矛盾は VALIDATION');
select is(public.practice_set_member_settings(pg_temp.tok('a'), pg_temp.u(1),
            jsonb_build_object('allowed_pair_kinds', jsonb_build_array('MM'), 'avoid_partners', jsonb_build_array(pg_temp.u(404)::text),
                               'avoid_opponents', '[]'::jsonb, 'fixed_partner', null)) #>> '{issues,0,code}', 'UNKNOWN_MEMBER', '名簿にいない相手は VALIDATION');
select is(public.practice_set_member_settings(pg_temp.tok('a'), pg_temp.u(404), '{}'::jsonb) ->> 'applied', 'false', '存在しない人は applied:false');
select public.practice_set_participation(pg_temp.tok('a'), pg_temp.u(1), false);
select is((select settings -> 'allowed_pair_kinds' ->> 0 from public.practice_members where team_id = 'pgtap-pa' and id = pg_temp.u(1)), 'MX', '不参加にしても設定は保持される（AC-122）');
-- ---------------------------------------------------------------- practice_save_round
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 3, 2, '[]',
            jsonb_build_array(pg_temp.mt(31, 1, '山田', '田村', 'A・B', 'x1'), pg_temp.mt(32, 2, 'x2', 'x3', 'x4', 'x5')))) ->> 'ok', 'true', 'ラウンドを保存できる');
select is((select count(*)::int from public.practice_matches where team_id = 'pgtap-pa' and play_date = pg_temp.today() and round_no = 3), 2, '2試合が保存されている');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 3, 2, '[]',
            jsonb_build_array(pg_temp.mt(33, 1, '山田', '田村', 'A・B', 'x1')))) ->> 'ok', 'true', '同じラウンドを置き換えて保存できる（後勝ち。AC-128）');
select is((select count(*)::int from public.practice_matches where team_id = 'pgtap-pa' and play_date = pg_temp.today() and round_no = 3), 1, '置き換えで古い試合が消える');
select is((select count(*)::int from public.practice_matches where team_id = 'pgtap-pa' and id = pg_temp.u(1031)), 0, '置き換えで消えた試合の id は残らない');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 201, 2, '[]', '[]')) ->> 'code', 'VALIDATION', 'round_no 201 は VALIDATION');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 0, 2, '[]', '[]')) ->> 'code', 'VALIDATION', 'round_no 0 は VALIDATION');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 200, 26, '[]', '[]')) ->> 'code', 'VALIDATION', 'court_count 26 は VALIDATION');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 200, 1, '[]',
            jsonb_build_array(pg_temp.mt(41, 1, 'a', 'b', 'c', 'd'), pg_temp.mt(42, 2, 'a', 'b', 'c', 'd')))) ->> 'code', 'VALIDATION', '試合数が court_count を超えると VALIDATION');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 200, 1,
            (select jsonb_agg('r' || g) from generate_series(1, 101) as g), '[]')) ->> 'code', 'VALIDATION', 'rest_names 101件は VALIDATION');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today() + 2, 200, 1, '[]', '[]')) #>> '{issues,0,code}', 'OUT_OF_RANGE', 'play_date が今日+2日は範囲外');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today() - 8, 200, 1, '[]', '[]')) #>> '{issues,0,code}', 'OUT_OF_RANGE', 'play_date が今日-8日は範囲外');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today() - 7, 200, 1, '[]', '[]')) ->> 'ok', 'true', 'play_date が今日-7日は保存できる（I-21）');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today() + 1, 199, 1, '[]', '[]')) ->> 'ok', 'true', 'play_date が今日+1日は保存できる');
select is(public.practice_save_round(pg_temp.tok('a'), jsonb_build_object('play_date', '2026-02-31', 'round_no', 1, 'court_count', 1, 'rest_names', '[]'::jsonb, 'matches', '[]'::jsonb)) #>> '{issues,0,code}', 'INVALID_FORMAT', '存在しない日付は INVALID_FORMAT');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 198, 1, '[]',
            jsonb_build_array(pg_temp.mt(51, 1, 'a', 'b', 'c', 'd', 31, 0)))) #>> '{issues,0,code}', 'OUT_OF_RANGE', '結果が31は VALIDATION');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 198, 1, '[]',
            jsonb_build_array(pg_temp.mt(51, 1, 'a', 'b', 'c', 'd', 5, null)))) #>> '{issues,0,code}', 'INVALID_FORMAT', '結果が片方だけは VALIDATION');
select is(public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today(), 198, 2, '[]',
            jsonb_build_array(pg_temp.mt(52, 1, 'a', 'b', 'c', 'd'), pg_temp.mt(53, 1, 'a', 'b', 'c', 'd')))) #>> '{issues,0,code}', 'DUPLICATE', 'コート番号の重複は VALIDATION');
select is((select count(*)::int from public.practice_rounds where team_id = 'pgtap-pa' and play_date = pg_temp.today() and round_no = 198), 0, 'VALIDATION のとき何も保存されない');
-- ---------------------------------------------------------------- practice_set_result / clear_result
select is(public.practice_set_result(pg_temp.tok('a'), pg_temp.u(1033), 11::smallint, 9::smallint) ->> 'applied', 'true', '結果を保存できる');
select is((select score1 * 100 + score2 from public.practice_matches where team_id = 'pgtap-pa' and id = pg_temp.u(1033)), 1109, '結果の値が保存されている');
select is(public.practice_set_result(pg_temp.tok('a'), pg_temp.u(1033), 31::smallint, 0::smallint) ->> 'code', 'RESULT_OUT_OF_RANGE', '31 は RESULT_OUT_OF_RANGE（AC-103）');
select is(public.practice_set_result(pg_temp.tok('a'), pg_temp.u(1033), -1::smallint, 0::smallint) ->> 'code', 'RESULT_OUT_OF_RANGE', '-1 は RESULT_OUT_OF_RANGE');
select is((select score1 from public.practice_matches where team_id = 'pgtap-pa' and id = pg_temp.u(1033)), 11::smallint, '範囲外のとき結果は変わらない');
select is(public.practice_set_result(pg_temp.tok('a'), pg_temp.u(1999), 1::smallint, 2::smallint) ->> 'applied', 'false', '存在しない試合は applied:false（NOT_FOUND ではない）');
select is(public.practice_set_result(pg_temp.tok('b'), pg_temp.u(1033), 0::smallint, 0::smallint) ->> 'applied', 'false', '別チームの試合は applied:false（チーム分離）');
select is((select score1 from public.practice_matches where team_id = 'pgtap-pa' and id = pg_temp.u(1033)), 11::smallint, '別チームのトークンでは結果が変わらない');
select is(public.practice_clear_result(pg_temp.tok('a'), pg_temp.u(1033)) ->> 'applied', 'true', '結果を消せる（AC-105）');
select is((select score1 is null and score2 is null from public.practice_matches where team_id = 'pgtap-pa' and id = pg_temp.u(1033)), true, '結果なしに戻る');
select is(public.practice_clear_result(pg_temp.tok('a'), pg_temp.u(1999)) ->> 'applied', 'false', '存在しない試合の結果消去は applied:false');
-- ---------------------------------------------------------------- 成績と公開の形
select public.practice_set_result(pg_temp.tok('a'), pg_temp.u(1033), 11::smallint, 9::smallint);
select public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today() - 1, 1, 1, '[]',
  jsonb_build_array(pg_temp.mt(61, 1, '山田', '田村', 'x1', 'x2', 5, 5))));
select public.practice_save_round(pg_temp.tok('a'), pg_temp.rd(pg_temp.today() - 1, 2, 1, '[]',
  jsonb_build_array(pg_temp.mt(62, 1, '山田', 'x1', 'x2', 'x3'))));
select ok((public.practice_get_state(pg_temp.tok('a')) #>> '{standings,0,name}') in ('山田', '田村'), '成績: 勝数の多い順（1勝1分の2人が先頭）');
select is((select e.x - 'name' from jsonb_array_elements(public.practice_get_state(pg_temp.tok('a')) -> 'standings') as e(x) where e.x ->> 'name' = '山田'),
          '{"wins": 1, "losses": 0, "draws": 1, "points_for": 16, "points_against": 14}'::jsonb, '成績: 昨日の分も含む全期間・同点は引き分け・結果なしの試合は数えない');
select is(public.practice_get_state(pg_temp.tok('a')) #>> '{standings,2,name}', 'x2', '成績: 勝数が同じなら得失点差の降順（引き分けだけの x2 が 1勝の後）');
select is((select count(*)::int from jsonb_array_elements(public.practice_get_state(pg_temp.tok('a')) -> 'standings') as e(x) where e.x ->> 'name' = 'x3'), 0, '成績: 結果のない試合の人は載らない');
select is(jsonb_array_length(public.practice_get_state(pg_temp.tok('a')) -> 'today_rounds'), 3, 'practice_get_state の today_rounds は今日のラウンドだけ（3,199 以外）');
select is(public.practice_get_state(pg_temp.tok('a')) #>> '{members,0,id}', pg_temp.u(1)::text, 'practice_get_state の名簿は id を含む');
select is(public.practice_get_state(pg_temp.tok('a')) #>> '{today_rounds,0,matches,0,id}' is not null, true, 'practice_get_state の試合は id を含む');
select is(public.get_practice_view('pgtap-pa') #>> '{current_round,round_no}', '3', '公開: current_round は今日の最大の round_no');
select is(public.get_practice_view('pgtap-pa') -> 'members' -> 0 ? 'id', false, '公開: 名簿に id を含まない');
select is(public.get_practice_view('pgtap-pa') -> 'members' -> 0 ? 'settings', false, '公開: 名簿に settings を含まない');
select is(public.get_practice_view('pgtap-pa') #>> '{today_rounds,0,matches,0}' like '%"id"%', false, '公開: 試合に id を含まない');
select ok((public.get_practice_view('pgtap-pa') #>> '{standings,0,name}') in ('山田', '田村'), '公開: standings はサーバー集計');
select is(public.get_practice_view('pgtap-pb') -> 'current_round', 'null'::jsonb, '公開: 今日に試合がなければ current_round は null（AC-140）');
select is(public.get_practice_view('pgtap-pb') ->> 'today', pg_temp.today()::text, '公開: today は JST の日付');
select is(jsonb_array_length(public.get_practice_view('pgtap-pb') -> 'members'), 100, '公開: 不参加の人も名簿に含む（AC-139）');
-- ---------------------------------------------------------------- 保持（1万試合）とラウンドの掃除
insert into public.practice_rounds (team_id, play_date, round_no, court_count)
  select 'pgtap-pc', pg_temp.today() - 6, 1, 25
  union all select 'pgtap-pc', pg_temp.today() - 5, r, 25 from generate_series(1, 200) as r
  union all select 'pgtap-pc', pg_temp.today() - 4, r, 25 from generate_series(1, 200) as r;
insert into public.practice_matches (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b)
  select 'pgtap-pc', gen_random_uuid(), pg_temp.today() - 6, 1, 1, 'a', 'b', 'c', 'd'
  union all select 'pgtap-pc', gen_random_uuid(), pg_temp.today() - 5, r, c, 'a', 'b', 'c', 'd' from generate_series(1, 200) as r, generate_series(1, 25) as c
  union all select 'pgtap-pc', gen_random_uuid(), pg_temp.today() - 4, r, c, 'a', 'b', 'c', 'd' from generate_series(1, 199) as r, generate_series(1, 25) as c
  union all select 'pgtap-pc', gen_random_uuid(), pg_temp.today() - 4, 200, c, 'a', 'b', 'c', 'd' from generate_series(1, 24) as c;
select is((select count(*)::int from public.practice_matches where team_id = 'pgtap-pc'), 10000, '（準備）試合がちょうど1万件');
select is(public.practice_save_round(pg_temp.tok('c'), pg_temp.rd(pg_temp.today(), 1, 1, '[]',
            jsonb_build_array(pg_temp.mt(71, 1, 'a', 'b', 'c', 'd')))) ->> 'ok', 'true', '1万件を超える保存ができる');
select is((select count(*)::int from public.practice_matches where team_id = 'pgtap-pc'), 10000, '総試合数が1万件に保たれる（AC-138）');
select is(exists (select 1 from public.practice_matches where team_id = 'pgtap-pc' and id = pg_temp.u(1071)), true, '保存した新しい試合は残る');
select is(exists (select 1 from public.practice_matches where team_id = 'pgtap-pc' and play_date = pg_temp.today() - 6), false, '最も古い試合から削除される');
select is(exists (select 1 from public.practice_rounds where team_id = 'pgtap-pc' and play_date = pg_temp.today() - 6), false, '試合が0件になったラウンドも削除される（A11）');
select is((select count(*)::int from public.practice_rounds where team_id = 'pgtap-pc'), 401, '他のラウンドは残る');
-- ---------------------------------------------------------------- 削除のスナップショット・clear_all
select is(public.practice_delete_member(pg_temp.tok('a'), pg_temp.u(1)) ->> 'applied', 'true', '名簿から外せる');
select is((select count(*)::int from public.practice_matches where team_id = 'pgtap-pa' and '山田' in (p1a, p1b, p2a, p2b)), 4, '削除しても試合の名前は残る（スナップショット）');
select is(public.practice_delete_member(pg_temp.tok('a'), pg_temp.u(1)) ->> 'applied', 'false', 'すでに無い人の削除は applied:false');
select is(public.practice_clear_all(pg_temp.tok('a')) ->> 'ok', 'true', '練習の記録を全消去できる（AC-130）');
select is((select count(*)::int from public.practice_matches where team_id = 'pgtap-pa') + (select count(*)::int from public.practice_rounds where team_id = 'pgtap-pa'), 0, '試合・ラウンドが全て消える');
select is((select count(*)::int from public.practice_members where team_id = 'pgtap-pa'), 2, '全消去しても名簿は残る');
select is((select count(*)::int from public.practice_settings where team_id = 'pgtap-pa'), 1, '全消去しても対戦設定は残る');
select is((select count(*)::int from public.practice_matches where team_id = 'pgtap-pc'), 10000, '全消去は他チームの記録に影響しない');
select * from finish();
rollback;
