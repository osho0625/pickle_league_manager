-- 14_team_choices.test.sql
-- 検証対象: マイグレーション 20261211100000_list_team_choices.sql（public.list_team_choices。ログイン画面のチームの選択肢）。
--   設計: changes/202612111000-login-dropdown-qr-tab/delta-design-db-team-choices.md 1・2章（DD-DB-1〜9）。AC-006・007・011・012。
-- 観点: 引数なし・SECURITY DEFINER・STABLE・search_path 空／anon・authenticated だけが実行でき PUBLIC には付かない／
--       teams の直接 SELECT は拒否のまま／応答の形（ok・teams 配列・要素のキーは id と display_name だけ）／
--       並び（作成日時の昇順→ID の昇順）／既存の kpc-yokohama を含む／秘密情報の語を含まない／改名・削除の反映／全削除で [] 。
-- 注意: 既存の kpc-yokohama（表示名 KPC）に依存しない書き方にする（試験用の行は pgtap- で始まる ID だけを取り出して比べる）。
--   0件の検査だけは、同じトランザクション内で teams を全削除（cascade）して行い、最後に rollback する。
--   本ファイルは作成まで（実行は CI の db-test。ローカルに Docker がない）。試験用PINは使わない（PIN の登録は不要）。
--   plan の数は「-- [+N]」の合計（1+1+1+1+3+2+3+1+1+1+2+1=18）と突き合わせた。
begin;
select plan(18);

-- ---------------------------------------------------------------- 準備（作成日時を明示した3行。c1・c2 は同じ作成日時）
insert into public.teams (id, display_name, created_at) values
  ('pgtap-c2', 'チームC2', timestamptz '2026-01-01 01:00:00+00'),
  ('pgtap-c3', 'チームC3', timestamptz '2026-01-01 00:00:00+00'),
  ('pgtap-c1', 'チームC1', timestamptz '2026-01-01 01:00:00+00');

-- ---------------------------------------------------------------- 関数の定義（DD-DB-2・5）
select has_function('public', 'list_team_choices', array[]::name[], 'list_team_choices() が引数なしで存在する');
select is((select prosecdef from pg_proc where oid = 'public.list_team_choices()'::regprocedure), true, 'list_team_choices は SECURITY DEFINER');
select is((select provolatile from pg_proc where oid = 'public.list_team_choices()'::regprocedure), 's', 'list_team_choices は STABLE（読み取り専用）');
select is((select proconfig from pg_proc where oid = 'public.list_team_choices()'::regprocedure), array['search_path=""'], 'list_team_choices の search_path は空');

-- [+2]
select function_privs_are('public', 'list_team_choices', array[]::name[], r, array['EXECUTE'], r || ' は list_team_choices を実行できる')
  from unnest(array['anon', 'authenticated']) as r order by r;
select ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                       where p.oid = 'public.list_team_choices()'::regprocedure and a.grantee = 0),
          'list_team_choices に PUBLIC（全員）への実行権限は付いていない');

-- ---------------------------------------------------------------- teams の直接 SELECT は拒否のまま（AC-007）
set local role anon;
select throws_ok('select * from public.teams', '42501', null, 'anon: teams を直接読めない（list_team_choices を通さない読み取りは拒否）');
reset role;
set local role authenticated;
select throws_ok('select * from public.teams', '42501', null, 'authenticated: teams を直接読めない');
reset role;

-- ---------------------------------------------------------------- 応答の形（anon として呼ぶ。DD-DB-3）
set local role anon;
select is(public.list_team_choices() ->> 'ok', 'true', 'anon: ok が true');
select is(jsonb_typeof(public.list_team_choices() -> 'teams'), 'array', 'anon: teams は配列');
select is((select array_agg(distinct k order by k)
             from jsonb_array_elements(public.list_team_choices() -> 'teams') as e, jsonb_object_keys(e) as k),
          array['display_name', 'id'],
          'anon: 各要素のキーは id と display_name の2つだけ');
reset role;

-- ---------------------------------------------------------------- 並び（DD-DB-4。AC-011）: 作成日時の昇順、同じなら ID の昇順
select is((select array_agg(x.e ->> 'id' order by x.ord)
             from jsonb_array_elements(public.list_team_choices() -> 'teams') with ordinality as x(e, ord)
            where x.e ->> 'id' like 'pgtap-%'),
          array['pgtap-c3', 'pgtap-c1', 'pgtap-c2'],
          '並びは作成日時の昇順、同じ作成日時なら ID の昇順');

-- ---------------------------------------------------------------- 既存の kpc-yokohama を含む（空のDBに作られている行）
select is(jsonb_path_exists(public.list_team_choices(), '$.teams[*] ? (@.id == "kpc-yokohama" && @.display_name == "KPC")'), true,
          '既存の kpc-yokohama（表示名 KPC）が一覧に含まれる');

-- ---------------------------------------------------------------- 秘密情報の語を含まない（AC-007）
select is(public.list_team_choices()::text ~* '(pin|hash|token|failed|locked|created_at)', false,
          '応答の文字列に pin・hash・token・failed・locked・created_at の語を含まない');

-- ---------------------------------------------------------------- 改名・削除が次の呼び出しに反映される（AC-012）
update public.teams set display_name = '改名後' where id = 'pgtap-c1';
select is((select e ->> 'display_name' from jsonb_array_elements(public.list_team_choices() -> 'teams') as e where e ->> 'id' = 'pgtap-c1'),
          '改名後', '表示名を変えると次の呼び出しに反映される');
delete from public.teams where id = 'pgtap-c2';
select is((select count(*) from jsonb_array_elements(public.list_team_choices() -> 'teams') as e where e ->> 'id' = 'pgtap-c2'),
          0::bigint, 'チームを削除すると一覧から消える');

-- ---------------------------------------------------------------- 全削除で空の配列（null でない。DD-DB-4）
delete from public.teams;
select is(public.list_team_choices() -> 'teams', '[]'::jsonb, '全チームを削除すると teams は空の配列');

select * from finish();
rollback;
