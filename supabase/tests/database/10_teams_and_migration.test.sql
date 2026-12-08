-- 10_teams_and_migration.test.sql
-- 検証対象: マイグレーション 20261210100000_team_mode.sql の節 B（teams）・節 D（既存データの帰属）・節 I（練習v2の4表の team_id）。
--   AC-001・AC-003・AC-006・AC-106〜110。設計: delta-design-tests.md 2章 S1、delta-design-db-migration.md。
-- 観点: (a) teams は RLS 有効で anon が直接読めない（チームIDの列挙の抑止は試験しない。A3）
--       (b) get_team は SECURITY DEFINER で anon が実行できる
--       (c) 存在しないチームと PIN 誤りの team_login の応答が同形（M-4）
--       (d) teams の CHECK（長さ・文字・ハイフン端・予約語34語）・ID の変更の拒否・表示名の範囲
--       (e) 空の DB で kpc-yokohama と app_state.mode = 'match' が存在する
--           （events・team_pin の移送の検査は空の DB では行えないため、移行リハーサル scripts/rehearse-migration.mjs が担当する）
--       (f) 練習の4表の team_id が teams(id) を on delete cascade で参照し、チーム削除で4表の行も消える（A14）。
-- 変更WF 202612071524-team-mode-redesign（T-034）。試験用PINはこの試験内だけの仮の値。トランザクション内で作り、最後に rollback する。
-- plan の数は Temp の機械カウンタ（複数行を出す検査の直前の「-- [+N]」の規約）で突き合わせた。
begin;
select plan(77);
set local timezone = 'UTC';

insert into public.teams (id, display_name) values ('pgtap-t1', '試験チーム1');
insert into public.app_state (team_id) values ('pgtap-t1');
select private.set_team_pin('pgtap-t1', 'pgtap-Test-PIN-01');

-- ---------------------------------------------------------------- (a) teams は直接読めない
select has_table('public', 'teams', 'teams がある');
select is((select relrowsecurity from pg_class where oid = 'public.teams'::regclass), true, 'teams は RLS が有効');
select is((select count(*) from pg_policies where schemaname = 'public' and tablename = 'teams'), 0::bigint, 'teams にポリシーはない');
set local role anon;
select throws_ok($$select * from public.teams$$, '42501', null, 'anon は teams を直接読めない');
select throws_ok($$insert into public.teams (id, display_name) values ('pgtap-anon', 'x')$$, '42501', null, 'anon は teams に書けない');
reset role;
set local role authenticated;
select throws_ok($$select * from public.teams$$, '42501', null, 'authenticated も teams を直接読めない');
reset role;

-- ---------------------------------------------------------------- (b) get_team
select is((select prosecdef from pg_proc where oid = 'public.get_team(text)'::regprocedure), true, 'get_team は SECURITY DEFINER');
select ok(has_function_privilege('anon', 'public.get_team(text)', 'EXECUTE'), 'anon は get_team を実行できる');
set local role anon;
select is(public.get_team('pgtap-t1')->'team'->>'display_name', '試験チーム1', 'anon: get_team でチームの公開情報を読める');
reset role;
select is(public.get_team('pgtap-nothing')->'team', 'null'::jsonb, '存在しないチームは team: null');

-- ---------------------------------------------------------------- (c) 存在しないチームと PIN 誤りは同形（M-4）
select is(public.team_login('pgtap-nothing', 'pgtap-wrong-PIN-99'), public.team_login('pgtap-t1', 'pgtap-wrong-PIN-99'),
          'team_login: 存在しないチームと PIN 誤りの応答が同じ形');
select is(public.team_login('pgtap-t1', 'pgtap-wrong-PIN-99')->>'code', 'PIN_INVALID', 'team_login: PIN 誤りは PIN_INVALID');
select is(public.team_login('pgtap-t1', 'pgtap-wrong-PIN-99') ? 'remaining_attempts', false, 'team_login: PIN_INVALID は残り回数を含まない');

-- ---------------------------------------------------------------- (d) teams の CHECK
select lives_ok($$insert into public.teams (id, display_name) values ('abc', 'x')$$, 'ID は3文字から使える');
select lives_ok($$insert into public.teams (id, display_name) values ('a-b-c', 'x')$$, 'ID の途中にハイフンは使える');
select lives_ok($$insert into public.teams (id, display_name) values (repeat('a', 30), 'x')$$, 'ID は30文字まで使える');
select throws_ok($$insert into public.teams (id, display_name) values ('ab', 'x')$$, '23514', null, 'ID が2文字は拒否');
select throws_ok($$insert into public.teams (id, display_name) values (repeat('a', 31), 'x')$$, '23514', null, 'ID が31文字は拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('Abc', 'x')$$, '23514', null, 'ID に大文字は拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('ab_c', 'x')$$, '23514', null, 'ID にアンダースコアは拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('-abc', 'x')$$, '23514', null, 'ID がハイフン始まりは拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('abc-', 'x')$$, '23514', null, 'ID がハイフン終わりは拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('チーム1', 'x')$$, '23514', null, 'ID に日本語は拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('pgtap-t1', 'x')$$, '23505', null, 'ID の重複は拒否');
-- 予約語34語
-- [+34]
select throws_ok(format($f$insert into public.teams (id, display_name) values (%L, 'x')$f$, w), '23514', null, '予約語は拒否: ' || w)
  from unnest(array['admin', 'administrator', 'dev', 'developer', 'api', 'app', 'www',
                    'login', 'logout', 'signin', 'signout', 'team', 'teams', 'new',
                    'index', 'public', 'private', 'static', 'assets', 'null', 'undefined',
                    'test', 'root', 'system', 'supabase', 'practice', 'match', 'event',
                    'events', 'help', 'status', 'docs', 'icons', 'vendor']) as w
 order by w;
-- 表示名の範囲
select lives_ok($$insert into public.teams (id, display_name) values ('pgtap-n1', 'a')$$, '表示名は1文字から使える');
select lives_ok($$insert into public.teams (id, display_name) values ('pgtap-n20', repeat('あ', 20))$$, '表示名は20文字まで使える');
select throws_ok($$insert into public.teams (id, display_name) values ('pgtap-n21', repeat('あ', 21))$$, '23514', null, '表示名が21文字は拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('pgtap-n0', '')$$, '23514', null, '表示名が空は拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('pgtap-nb', '   ')$$, '23514', null, '表示名が空白だけは拒否');
select throws_ok($$insert into public.teams (id, display_name) values ('pgtap-nn', null)$$, '23502', null, '表示名が NULL は拒否');
-- ID の変更の拒否（AC-109）。表示名の変更はできる
select throws_ok($$update public.teams set id = 'pgtap-t9' where id = 'pgtap-t1'$$, '55000', null, 'ID の変更は拒否');
select lives_ok($$update public.teams set display_name = '改名' where id = 'pgtap-t1'$$, '表示名の変更はできる');

-- ---------------------------------------------------------------- (e) 既存データの帰属先（空の DB でも作られる）
select is((select display_name from public.teams where id = 'kpc-yokohama'), 'KPC', '空の DB でも kpc-yokohama が存在する（AC-006）');
select is((select mode from public.app_state where team_id = 'kpc-yokohama'), 'match', 'kpc-yokohama の app_state.mode は match');
select is((select count(*) from private.team_pin where team_id = 'kpc-yokohama'), 0::bigint, '空の DB では kpc-yokohama の team_pin は0行（PIN は dev_reset_operator_pin で設定する）');

-- ---------------------------------------------------------------- (f) 練習v2の4表は teams を cascade で参照する（A14）
-- [+4]
select is((select count(*) from pg_constraint
            where contype = 'f' and confrelid = 'public.teams'::regclass and conrelid = ('public.' || t)::regclass and confdeltype = 'c'),
          1::bigint, t || ' の team_id は teams(id) を on delete cascade で参照する')
  from unnest(array['practice_members', 'practice_settings', 'practice_rounds', 'practice_matches']) as t
 order by t;
insert into public.teams (id, display_name) values ('pgtap-cas', 'cascade 試験');
insert into public.practice_members (team_id, id, name, gender, position)
  values ('pgtap-cas', '00000000-0000-4000-8000-000000000001', '甲', 'M', 0);
insert into public.practice_settings (team_id) values ('pgtap-cas');
insert into public.practice_rounds (team_id, play_date, round_no, court_count) values ('pgtap-cas', '2026-12-01', 1, 2);
insert into public.practice_matches (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b)
  values ('pgtap-cas', '00000000-0000-4000-8000-000000000002', '2026-12-01', 1, 1, '甲', '乙', '丙', '丁');
delete from public.teams where id = 'pgtap-cas';
select is((select count(*) from public.practice_members where team_id = 'pgtap-cas'), 0::bigint, 'チーム削除で practice_members の行も消える');
select is((select count(*) from public.practice_settings where team_id = 'pgtap-cas'), 0::bigint, 'チーム削除で practice_settings の行も消える');
select is((select count(*) from public.practice_rounds where team_id = 'pgtap-cas'), 0::bigint, 'チーム削除で practice_rounds の行も消える');
select is((select count(*) from public.practice_matches where team_id = 'pgtap-cas'), 0::bigint, 'チーム削除で practice_matches の行も消える');

select * from finish();
rollback;
