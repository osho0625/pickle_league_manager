-- 09_rpc_practice_sessions.test.sql
-- 検証対象: マイグレーション10（practice_sessions）。テーブル public.practice_sessions・補助関数3本・読み取りRPC3本・
--   PIN付きRPC2本（admin_upload_practice_session・admin_delete_practice_session）。
--   設計: changes/202612051511-practice-pairing/delta-design-db-rpc.md 1〜7。
-- 観点: 構造／許可と拒否（PIN なし・誤PIN・PIN未設定は何も書かない）／アップロード（新規・上書き・不正入力・件数の上限）／
--       削除（冪等）／読み取り（並び・200件・0件）／PIN ロックの共有（AC-100）／PIN 検証が書き込み・ロックより先／補助関数。
-- 注意: 本ファイルは作成とレビューまで（実行は後日、ローカル Supabase で。PENDING-001）。
--   テスト数は各ブロックの「[+N]」の合計と plan を一致させてある（機械で突き合わせた）。
--   同じトランザクションでは now() が進まないため、updated_at・created_at は過去の値に書き換えてから上書きを確かめる。
begin;
select plan(136);
set local timezone = 'UTC';

-- ---------------------------------------------------------------- 準備（補助関数）
-- 練習会の表の指紋。「何も変わらない」の確認に使う
create function pg_temp.table_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (select s::text as t from public.practice_sessions s) x
$$;
-- ロック・失敗回数を初期状態に戻す
create function pg_temp.reset_pin() returns void language sql as $$
  update private.admin_pin set failed_count = 0, locked_until = null $$;
-- 妥当な本体（4人・うち1人は名簿から外れている。R1 は点数あり、R2 は点数が片方だけの試合と名前が引けない試合）
create function pg_temp.pl(p_id uuid, p_name text default '土曜練習', p_date text default '2026-12-05') returns jsonb language sql as $$
  select jsonb_build_object(
    'schemaVersion', 1, 'id', p_id::text, 'name', p_name, 'date', p_date, 'courtCount', 2,
    'members', jsonb_build_array(
      jsonb_build_object('id', 1, 'name', '山田', 'gender', 'M', 'active', true),
      jsonb_build_object('id', 2, 'name', '田中', 'gender', 'F', 'active', true),
      jsonb_build_object('id', 3, 'name', '佐藤', 'gender', 'M', 'active', true),
      jsonb_build_object('id', 4, 'name', '鈴木', 'gender', 'U', 'active', true),
      jsonb_build_object('id', 5, 'name', '高橋', 'gender', 'M', 'active', false)),
    'rounds', jsonb_build_array(
      jsonb_build_object('matches', jsonb_build_array(
        jsonb_build_object('a', jsonb_build_array(1, 2), 'b', jsonb_build_array(3, 4), 'scoreA', 11, 'scoreB', 7))),
      jsonb_build_object('matches', jsonb_build_array(
        jsonb_build_object('a', jsonb_build_array(1, 3), 'b', jsonb_build_array(2, 4), 'scoreA', 5, 'scoreB', null),
        jsonb_build_object('a', jsonb_build_array(1, 2), 'b', jsonb_build_array(3, 9), 'scoreA', 3, 'scoreB', 2))))
$$;
-- 正しいPINでアップロード・削除する
create function pg_temp.up(p_id uuid, p_payload jsonb) returns jsonb language sql as $$
  select public.admin_upload_practice_session('pgtap-Test-PIN-01', p_id, p_payload) $$;
create function pg_temp.del(p_id uuid) returns jsonb language sql as $$
  select public.admin_delete_practice_session('pgtap-Test-PIN-01', p_id) $$;
-- 検証失敗の戻り値（1件の問題）
create function pg_temp.vr(p_field text, p_code text) returns jsonb language sql as $$
  select jsonb_build_object('ok', false, 'code', 'VALIDATION',
           'issues', jsonb_build_array(jsonb_build_object('field', p_field, 'code', p_code))) $$;

do $$ begin perform private.set_admin_pin('pgtap-Test-PIN-01'); end $$;
delete from public.practice_sessions;

-- ---------------------------------------------------------------- A. 構造
select has_table('public', 'practice_sessions', 'テーブルが存在する');                                        -- [+1]
select columns_are('public', 'practice_sessions',
  array['id', 'name', 'session_date', 'payload', 'member_count', 'round_count', 'scored_match_count',
        'score_records', 'created_at', 'updated_at']::name[], '列は設計どおりの10列');                          -- [+1]
select col_type_is('public', 'practice_sessions', v.col, v.typ, '列の型: ' || v.col)
  from (values ('id', 'uuid'), ('name', 'text'), ('session_date', 'date'), ('payload', 'jsonb'),
               ('member_count', 'smallint'), ('round_count', 'smallint'), ('scored_match_count', 'integer'),
               ('score_records', 'jsonb'), ('created_at', 'timestamp with time zone'),
               ('updated_at', 'timestamp with time zone')) as v(col, typ);                                    -- [+10]
select col_not_null('public', 'practice_sessions', c, 'NOT NULL: ' || c)
  from unnest(array['id', 'name', 'session_date', 'payload', 'member_count', 'round_count', 'scored_match_count',
                    'score_records', 'created_at', 'updated_at']::name[]) as c;                               -- [+10]
select col_is_pk('public', 'practice_sessions', 'id', '主キーは id');                                        -- [+1]
select ok(exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'practice_sessions'
                    and indexname = 'practice_sessions_date_idx' and indexdef ilike '%(session_date DESC, updated_at DESC)%'),
          '一覧の並びの索引がある（session_date 降順・updated_at 降順）');                                          -- [+1]
select throws_ok(v.sql, '23514', null, 'CHECK 制約: ' || v.label)
  from (values
    ('名前が空', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), '', '2026-12-05', '{}'::jsonb, 0, 0)$q$),
    ('名前が41文字', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), repeat('あ', 41), '2026-12-05', '{}'::jsonb, 0, 0)$q$),
    ('本体が配列', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), 'x', '2026-12-05', '[]'::jsonb, 0, 0)$q$),
    ('本体が256KiB超', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), 'x', '2026-12-05', jsonb_build_object('pad', repeat('x', 262144)), 0, 0)$q$),
    ('member_count が301', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), 'x', '2026-12-05', '{}'::jsonb, 301, 0)$q$),
    ('round_count が101', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), 'x', '2026-12-05', '{}'::jsonb, 0, 101)$q$),
    ('scored_match_count が負', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count, scored_match_count) values (gen_random_uuid(), 'x', '2026-12-05', '{}'::jsonb, 0, 0, -1)$q$),
    ('score_records がオブジェクト', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count, score_records) values (gen_random_uuid(), 'x', '2026-12-05', '{}'::jsonb, 0, 0, '{}'::jsonb)$q$)
  ) as v(label, sql);                                                                                         -- [+8]
select is((select prosecdef from pg_proc where oid = v.fn::regprocedure), v.expect, v.fn || ': SECURITY DEFINER は ' || v.expect)
  from (values
    ('public.admin_upload_practice_session(text, uuid, jsonb)', true),
    ('public.admin_delete_practice_session(text, uuid)', true),
    ('public.list_practice_sessions()', false),
    ('public.get_practice_session(uuid)', false),
    ('public.get_practice_records()', false)) as v(fn, expect);                                               -- [+5]
select ok((select p.proconfig = array['search_path=""'] from pg_proc p where p.oid = v.fn::regprocedure), v.fn || ': search_path が空')
  from (values
    ('public.admin_upload_practice_session(text, uuid, jsonb)'), ('public.admin_delete_practice_session(text, uuid)'),
    ('public.list_practice_sessions()'), ('public.get_practice_session(uuid)'), ('public.get_practice_records()'),
    ('private.practice_payload_issue(uuid, jsonb)'), ('private.practice_member_name(jsonb, integer)'),
    ('private.practice_score_records(jsonb)')) as v(fn);                                                      -- [+8]

-- ---------------------------------------------------------------- B. 許可と拒否
-- 公開キー（anon）で読み取りRPCは呼べる。表への直接の書き込みは拒否される
set local role anon;
select is(public.list_practice_sessions() ->> 'api_version', '1', 'anon: list_practice_sessions を呼べる');          -- [+1]
select is(public.get_practice_session('00000000-0000-4000-8000-0000000000a1') ->> 'api_version', '1', 'anon: get_practice_session を呼べる'); -- [+1]
select is(public.get_practice_records() ->> 'api_version', '1', 'anon: get_practice_records を呼べる');             -- [+1]
select throws_ok(v.sql, '42501', null, 'anon: 拒否 ' || v.label)
  from (values
    ('INSERT', $q$insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count) values (gen_random_uuid(), 'x', '2026-12-05', '{}'::jsonb, 0, 0)$q$),
    ('UPDATE', $q$update public.practice_sessions set name = 'x'$q$),
    ('DELETE', $q$delete from public.practice_sessions$q$),
    ('TRUNCATE', $q$truncate public.practice_sessions$q$)) as v(label, sql);                                      -- [+4]
reset role;

-- 誤PIN・NULL のPINでは、アップロードも削除も何も書かない
create temp table before_hash as select pg_temp.table_hash() as h;
select is(public.admin_upload_practice_session('bad-pin-0001', '00000000-0000-4000-8000-0000000000a1',
            pg_temp.pl('00000000-0000-4000-8000-0000000000a1'))->>'code', 'PIN_INVALID', '誤PIN: admin_upload_practice_session');   -- [+1]
select pg_temp.reset_pin();
select is(public.admin_delete_practice_session('bad-pin-0001', '00000000-0000-4000-8000-0000000000a1')->>'code', 'PIN_INVALID', '誤PIN: admin_delete_practice_session'); -- [+1]
select pg_temp.reset_pin();
select is(public.admin_upload_practice_session(null, '00000000-0000-4000-8000-0000000000a1',
            pg_temp.pl('00000000-0000-4000-8000-0000000000a1'))->>'code', 'PIN_INVALID', 'PIN が NULL: PIN_INVALID');             -- [+1]
select pg_temp.reset_pin();
select is(pg_temp.table_hash(), (select h from before_hash), '誤PIN・NULL のPINでは練習会の表が変わらない');                              -- [+1]

-- PIN 未設定
create temp table pin_backup as select * from private.admin_pin;
delete from private.admin_pin;
select is(public.admin_upload_practice_session('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000a1',
            pg_temp.pl('00000000-0000-4000-8000-0000000000a1'))->>'code', 'PIN_NOT_SET', 'PIN未設定: アップロードは PIN_NOT_SET');   -- [+1]
select is(public.admin_delete_practice_session('pgtap-Test-PIN-01', '00000000-0000-4000-8000-0000000000a1')->>'code', 'PIN_NOT_SET', 'PIN未設定: 削除は PIN_NOT_SET'); -- [+1]
select is(pg_temp.table_hash(), (select h from before_hash), 'PIN未設定でも練習会の表が変わらない');                                        -- [+1]
insert into private.admin_pin select * from pin_backup;

-- ---------------------------------------------------------------- C. アップロード
-- 新規: created・件数・列の値
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a1', pg_temp.pl('00000000-0000-4000-8000-0000000000a1')),
          '{"ok": true, "created": true, "scored_match_count": 1}'::jsonb, '新規アップロード: created=true・点数ありの試合は1件');   -- [+1]
select is((select count(*) from public.practice_sessions), 1::bigint, '新規アップロードで1行になる');                                     -- [+1]
select is((select name from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), '土曜練習', '列 name');        -- [+1]
select is((select session_date from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), '2026-12-05'::date, '列 session_date'); -- [+1]
select is((select member_count from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), 4::smallint, '列 member_count は名簿に残っている人（active）の数'); -- [+1]
select is((select round_count from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), 2::smallint, '列 round_count');     -- [+1]
select is((select scored_match_count from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), 1, '列 scored_match_count');    -- [+1]
select is((select score_records from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'),
          '[["山田", "田中", "佐藤", "鈴木", 11, 7]]'::jsonb, '列 score_records: 点数が片方だけの試合・名前が引けない試合は入らない');                  -- [+1]
select is((select payload from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'),
          pg_temp.pl('00000000-0000-4000-8000-0000000000a1'), '列 payload は送った本体のまま');                                         -- [+1]

-- 上書き: 同じ ID の再送で行は増えず、内容が置き換わる。created_at は変わらず updated_at は進む
update public.practice_sessions set created_at = '2000-01-01 00:00:00+00', updated_at = '2000-01-02 00:00:00+00'
 where id = '00000000-0000-4000-8000-0000000000a1';
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a1', pg_temp.pl('00000000-0000-4000-8000-0000000000a1', '日曜練習', '2026-12-06')),
          '{"ok": true, "created": false, "scored_match_count": 1}'::jsonb, '上書き: created=false');                                    -- [+1]
select is((select count(*) from public.practice_sessions), 1::bigint, '上書きで行は増えない');                                           -- [+1]
select is((select name from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), '日曜練習', '上書きで name が置き換わる'); -- [+1]
select is((select session_date from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), '2026-12-06'::date, '上書きで session_date が置き換わる'); -- [+1]
select is((select created_at from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), '2000-01-01 00:00:00+00'::timestamptz, '上書きで created_at は変わらない'); -- [+1]
select ok((select updated_at > '2000-01-02 00:00:00+00'::timestamptz from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), '上書きで updated_at が進む'); -- [+1]
-- 冪等: 同じ内容の再送で結果が変わらない（created は false のまま）
create temp table idem_hash as select pg_temp.table_hash() as h;
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a1', pg_temp.pl('00000000-0000-4000-8000-0000000000a1', '日曜練習', '2026-12-06')) ->> 'created', 'false', '同じ内容の再送: created=false'); -- [+1]
select is(pg_temp.table_hash(), (select h from idem_hash), '同じ内容の再送で表の内容は変わらない');                                         -- [+1]
-- 点数を直した再送で score_records・scored_match_count が置き換わる（二重加算されない）
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a1',
            jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a1', '日曜練習', '2026-12-06'), '{rounds,1,matches,0,scoreB}', '6'::jsonb)),
          '{"ok": true, "created": false, "scored_match_count": 2}'::jsonb, '点数を足した再送: 点数ありの試合が2件になる');                          -- [+1]
select is((select jsonb_array_length(score_records) from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), 2, '再送で score_records は置き換わる（重複して増えない）'); -- [+1]

-- 不正な入力は VALIDATION で、何も書かれない
create temp table before_invalid as select pg_temp.table_hash() as h;
select is(pg_temp.up(null, pg_temp.pl('00000000-0000-4000-8000-0000000000a9')), pg_temp.vr('payload', 'REQUIRED'), '練習会IDが NULL');                 -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', null), pg_temp.vr('payload', 'REQUIRED'), '本体が NULL');                                   -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', '[]'::jsonb), pg_temp.vr('payload', 'INVALID_FORMAT'), '本体がオブジェクトでない');         -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{pad}', to_jsonb(repeat('x', 262144)))),
          pg_temp.vr('payload', 'TOO_LONG'), '本体が256KiB超');                                                                                   -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{schemaVersion}', '2'::jsonb)),
          pg_temp.vr('schemaVersion', 'INVALID_FORMAT'), 'schemaVersion が2');                                                                    -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', pg_temp.pl('00000000-0000-4000-8000-0000000000a8')),
          pg_temp.vr('id', 'INVALID_FORMAT'), '本体の id が練習会IDと一致しない');                                                                  -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', pg_temp.pl('00000000-0000-4000-8000-0000000000a9', '')),
          pg_temp.vr('name', 'REQUIRED'), '名前が空');                                                                                              -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', pg_temp.pl('00000000-0000-4000-8000-0000000000a9', repeat('あ', 41))),
          pg_temp.vr('name', 'TOO_LONG'), '名前が41文字');                                                                                          -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', pg_temp.pl('00000000-0000-4000-8000-0000000000a9', '練習<script>')),
          pg_temp.vr('name', 'INVALID_CHAR'), '名前に < を含む');                                                                                    -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', pg_temp.pl('00000000-0000-4000-8000-0000000000a9', '練習', '2026-13-40')),
          pg_temp.vr('date', 'INVALID_FORMAT'), '日付が実在しない（2026-13-40）');                                                                    -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{courtCount}', '26'::jsonb)),
          pg_temp.vr('courtCount', 'OUT_OF_RANGE'), 'コート数が26');                                                                                  -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{members}',
            (select jsonb_agg(jsonb_build_object('id', g, 'name', 'n' || g, 'gender', 'M', 'active', false)) from generate_series(1, 301) g))),
          pg_temp.vr('members', 'TOO_LONG'), '名簿が301件');                                                                                         -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{members}',
            (select jsonb_agg(jsonb_build_object('id', g, 'name', 'n' || g, 'gender', 'M', 'active', true)) from generate_series(1, 101) g))),
          pg_temp.vr('members', 'OUT_OF_RANGE'), '名簿に残っている人が101人');                                                                          -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{members,0,name}', to_jsonb(repeat('あ', 21)))),
          pg_temp.vr('members', 'INVALID_FORMAT'), '名簿の人の名前が21文字');                                                                          -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{members,0,gender}', '"X"'::jsonb)),
          pg_temp.vr('members', 'INVALID_FORMAT'), '名簿の人の性別が M・F・U 以外');                                                                    -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{rounds}',
            (select jsonb_agg(jsonb_build_object('matches', '[]'::jsonb)) from generate_series(1, 101) g))),
          pg_temp.vr('rounds', 'TOO_LONG'), 'ラウンドが101件');                                                                                       -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{rounds}',
            jsonb_build_array(jsonb_build_object('matches',
              (select jsonb_agg(jsonb_build_object('a', '[1,2]'::jsonb, 'b', '[3,4]'::jsonb)) from generate_series(1, 26) g))))),
          pg_temp.vr('rounds', 'TOO_LONG'), '1ラウンドの試合が26件');                                                                                   -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{rounds,0,matches,0,scoreA}', '100'::jsonb)),
          pg_temp.vr('rounds', 'OUT_OF_RANGE'), '点数が100');                                                                                        -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a9', jsonb_set(pg_temp.pl('00000000-0000-4000-8000-0000000000a9'), '{rounds,0,matches,0,scoreA}', '"11"'::jsonb)),
          pg_temp.vr('rounds', 'INVALID_FORMAT'), '点数が文字列');                                                                                    -- [+1]
select is(pg_temp.table_hash(), (select h from before_invalid), '不正な入力では練習会の表が一切変わらない');                                          -- [+1]

-- ---------------------------------------------------------------- D. 件数の上限（練習会は500件まで。既存の練習会の上書きは数えない）
delete from public.practice_sessions;
insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count)
  values ('00000000-0000-4000-8000-0000000000a1', '既存', '2026-12-05', '{}'::jsonb, 0, 0);
insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count)
  select gen_random_uuid(), 'n' || g, '2026-01-01', '{}'::jsonb, 0, 0 from generate_series(1, 499) g;
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a2', pg_temp.pl('00000000-0000-4000-8000-0000000000a2')),
          '{"ok": false, "code": "LIMIT_EXCEEDED", "max": 500}'::jsonb, '500件のとき、新しい練習会は LIMIT_EXCEEDED');                    -- [+1]
select is((select count(*) from public.practice_sessions), 500::bigint, '拒否されても件数は500のまま');                                       -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a1', pg_temp.pl('00000000-0000-4000-8000-0000000000a1')),
          '{"ok": true, "created": false, "scored_match_count": 1}'::jsonb, '500件でも既存の練習会の上書きは成功する');                     -- [+1]
select is((select count(*) from public.practice_sessions), 500::bigint, '上書きで件数は増えない');                                           -- [+1]

-- ---------------------------------------------------------------- E. 削除（冪等）
select is(pg_temp.del('00000000-0000-4000-8000-0000000000a1'), '{"ok": true, "deleted": true}'::jsonb, '正しいPINで削除できる');            -- [+1]
select is((select count(*) from public.practice_sessions where id = '00000000-0000-4000-8000-0000000000a1'), 0::bigint, '削除した行は無い'); -- [+1]
select is(pg_temp.del('00000000-0000-4000-8000-0000000000a1'), '{"ok": true, "deleted": false}'::jsonb, 'すでに無いときも成功（deleted=false）'); -- [+1]
select is(pg_temp.del(null), pg_temp.vr('sessionId', 'REQUIRED'), '練習会IDが NULL なら VALIDATION');                                          -- [+1]

-- ---------------------------------------------------------------- F. 読み取り
delete from public.practice_sessions;
insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count, scored_match_count, created_at, updated_at) values
  ('00000000-0000-4000-8000-0000000000b1', 'A', '2026-12-01', '{}'::jsonb, 8, 3, 5, '2026-12-01 10:00:00+00', '2026-12-01 10:00:00+00'),
  ('00000000-0000-4000-8000-0000000000b2', 'B', '2026-12-05', '{}'::jsonb, 8, 3, 5, '2026-12-05 10:00:00+00', '2026-12-05 10:00:00+00'),
  ('00000000-0000-4000-8000-0000000000b3', 'C', '2026-12-05', '{}'::jsonb, 8, 3, 5, '2026-12-05 12:00:00+00', '2026-12-05 12:00:00+00');
set local role anon;
select is((select jsonb_agg(s ->> 'id') from jsonb_array_elements(public.list_practice_sessions() -> 'sessions') as s),
          '["00000000-0000-4000-8000-0000000000b3", "00000000-0000-4000-8000-0000000000b2", "00000000-0000-4000-8000-0000000000b1"]'::jsonb,
          '一覧は日付の新しい順（同日は更新の新しい順）');                                                                                     -- [+1]
select is(public.list_practice_sessions() -> 'sessions' -> 0,
          jsonb_build_object('id', '00000000-0000-4000-8000-0000000000b3', 'name', 'C', 'date', '2026-12-05', 'member_count', 8,
                             'round_count', 3, 'scored_match_count', 5, 'updated_at', '2026-12-05 12:00:00+00'::timestamptz),
          '一覧の項目は id・name・date（YYYY-MM-DD）・member_count・round_count・scored_match_count・updated_at');                             -- [+1]
reset role;
delete from public.practice_sessions;
insert into public.practice_sessions (id, name, session_date, payload, member_count, round_count)
  select gen_random_uuid(), 'n' || g, '2026-01-01'::date + g, '{}'::jsonb, 0, 0 from generate_series(1, 201) g;
set local role anon;
select is(jsonb_array_length(public.list_practice_sessions() -> 'sessions'), 200, '201件あっても一覧は先頭200件');                            -- [+1]
reset role;
delete from public.practice_sessions;
set local role anon;
select is(public.list_practice_sessions() -> 'sessions', '[]'::jsonb, '0件のとき sessions は空配列（AC-061）');                               -- [+1]
reset role;

select is(pg_temp.up('00000000-0000-4000-8000-0000000000a1', pg_temp.pl('00000000-0000-4000-8000-0000000000a1'))->>'ok', 'true', '準備: 1件目をアップロード');                                          -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a2', pg_temp.pl('00000000-0000-4000-8000-0000000000a2', '日曜練習', '2026-12-06'))->>'ok', 'true', '準備: 2件目をアップロード');                                          -- [+1]
-- 本体の比較に pg_temp の関数を使うため、この3件は postgres のまま確認する（anon の読み取りは B と下の2件で確認済み）
select is(public.get_practice_session('00000000-0000-4000-8000-0000000000a1') -> 'session' -> 'payload',
          pg_temp.pl('00000000-0000-4000-8000-0000000000a1'), 'get_practice_session は本体を返す');                                           -- [+1]
select is(public.get_practice_session('00000000-0000-4000-8000-0000000000a1') -> 'session' ->> 'date', '2026-12-05', 'get_practice_session の date は YYYY-MM-DD'); -- [+1]
select is(jsonb_typeof(public.get_practice_session('00000000-0000-4000-8000-0000000000ff') -> 'session'), 'null', '無い練習会は session が null');  -- [+1]
select is(jsonb_array_length(public.get_practice_records() -> 'records'), 2, 'get_practice_records は全練習会の記録を連結する（1件ずつ×2）');       -- [+1]
select is(pg_temp.del('00000000-0000-4000-8000-0000000000a1') ->> 'deleted', 'true', '準備: 1件目を削除');                                          -- [+1]
set local role anon;
select is(jsonb_array_length(public.get_practice_records() -> 'records'), 1, '削除した練習会の記録は通算から除かれる（AC-056・066）');            -- [+1]
reset role;

-- ---------------------------------------------------------------- G. PIN ロックの共有（AC-100）
select pg_temp.reset_pin();
create temp table before_lock as select pg_temp.table_hash() as h;
select is(public.admin_upload_practice_session('bad-pin-000' || g, '00000000-0000-4000-8000-0000000000a1',
            pg_temp.pl('00000000-0000-4000-8000-0000000000a1')) ->> 'code', 'PIN_INVALID', 'アップロードの誤PIN ' || g || '回目')
  from generate_series(1, 4) as g order by g;                                                                                                  -- [+4]
select is(public.admin_upload_practice_session('bad-pin-0005', '00000000-0000-4000-8000-0000000000a1',
            pg_temp.pl('00000000-0000-4000-8000-0000000000a1')),
          '{"ok": false, "code": "LOCKED", "retry_after_seconds": 60}'::jsonb, '誤PIN 5回目でロック（60秒）');                                   -- [+1]
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a1', pg_temp.pl('00000000-0000-4000-8000-0000000000a1')) ->> 'code', 'LOCKED', 'ロック中は正しいPINでもアップロードを拒否'); -- [+1]
select is(pg_temp.del('00000000-0000-4000-8000-0000000000a2') ->> 'code', 'LOCKED', 'ロック中は正しいPINでも削除を拒否');                       -- [+1]
select is(pg_temp.table_hash(), (select h from before_lock), 'ロック中は練習会の表が変わらない');                                                -- [+1]
select is(public.admin_verify_pin('pgtap-Test-PIN-01') ->> 'code', 'LOCKED', '交流戦の admin_verify_pin もロック中は拒否される（ロックの共有）'); -- [+1]
update private.admin_pin set locked_until = now() - interval '1 second', failed_count = 0;
select is(pg_temp.up('00000000-0000-4000-8000-0000000000a1', pg_temp.pl('00000000-0000-4000-8000-0000000000a1')) ->> 'ok', 'true', 'ロック解除後は成功する'); -- [+1]

-- ---------------------------------------------------------------- H. PIN 検証が書き込み・ロックより先
select cmp_ok(strpos(pg_get_functiondef('public.admin_upload_practice_session(text, uuid, jsonb)'::regprocedure), 'private.check_pin'), '<',
              strpos(pg_get_functiondef('public.admin_upload_practice_session(text, uuid, jsonb)'::regprocedure), 'pg_advisory_xact_lock'),
              'アップロードは PIN 検証を advisory lock より先に行う');                                                                         -- [+1]
select cmp_ok(strpos(pg_get_functiondef('public.admin_upload_practice_session(text, uuid, jsonb)'::regprocedure), 'private.check_pin'), '<',
              strpos(pg_get_functiondef('public.admin_upload_practice_session(text, uuid, jsonb)'::regprocedure), 'insert into public.practice_sessions'),
              'アップロードは PIN 検証を書き込みより先に行う');                                                                                 -- [+1]
select cmp_ok(strpos(pg_get_functiondef('public.admin_upload_practice_session(text, uuid, jsonb)'::regprocedure), 'private.practice_payload_issue'), '<',
              strpos(pg_get_functiondef('public.admin_upload_practice_session(text, uuid, jsonb)'::regprocedure), 'pg_advisory_xact_lock'),
              'アップロードは本体の検査を advisory lock より先に行う');                                                                          -- [+1]
select cmp_ok(strpos(pg_get_functiondef('public.admin_upload_practice_session(text, uuid, jsonb)'::regprocedure), 'private.practice_payload_issue'), '<',
              strpos(pg_get_functiondef('public.admin_upload_practice_session(text, uuid, jsonb)'::regprocedure), 'insert into public.practice_sessions'),
              'アップロードは失敗判定をすべて書き込みより先に終える');                                                                           -- [+1]

-- ---------------------------------------------------------------- I. 補助関数（private）を直接呼ぶ
select is(private.practice_payload_issue('00000000-0000-4000-8000-0000000000a1', pg_temp.pl('00000000-0000-4000-8000-0000000000a1')),
          null::jsonb, 'practice_payload_issue: 妥当な本体は NULL');                                                                           -- [+1]
select is(private.practice_member_name(pg_temp.pl('00000000-0000-4000-8000-0000000000a1'), 2), '田中', 'practice_member_name: id が一致する人の名前'); -- [+1]
select is(private.practice_member_name(pg_temp.pl('00000000-0000-4000-8000-0000000000a1'), 99), null::text, 'practice_member_name: 無い id は NULL'); -- [+1]
select is(private.practice_score_records('{"members": [], "rounds": []}'::jsonb), '[]'::jsonb, 'practice_score_records: 試合が無ければ空配列'); -- [+1]

select * from finish();
rollback;
