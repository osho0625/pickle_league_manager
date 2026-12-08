-- 08_rpc_rename_member.test.sql
-- 検証対象: マイグレーション9（rpc_rename_member）。admin_rename_member（W14）・admin_restore_rename_member（W15）・
--   補助関数 private.rewrite_roster。設計: changes/202612042124-rename-member-propagation/delta-design-db-rpc.md 1〜3。
-- 観点: 許可と拒否（不正トークン・別チームのトークン・存在しないイベントは書かない）／検証失敗で何も変わらない／範囲（SLOT・FROM_ROUND・ALL）ごとの
--       枠・名簿・欠席の記録／拒否（重複・欠席・名簿が上限）／変更なし・冪等／OPEN 起点／名簿が空／取り消しの往復・部分・冪等／原子性。
-- 共通ケース表: 「C1〜C18」の番号と期待値は tests/domain/match-table/rename-plan.test.ts（TS の RenamePlan）と同じ。
--   RenamePlan（TS）と RPC（SQL）の規則の乖離を防ぐため、同じ入力・同じ期待値を両方で検証する。
--   共通の試合表（SAMPLE_SPECS）: R1A 山田,佐藤|鈴木,高橋  R1B 田中,伊藤|渡辺,中村  R2A 山田,鈴木|田中,渡辺
--     R2B 佐藤,高橋|伊藤,OPEN  R3A 山田,伊藤|佐藤,中村  R3B 鈴木,田中|高橋,渡辺。名簿は 山田,佐藤,鈴木,高橋,田中,伊藤,渡辺,中村,小林。
-- 変更WF 202612071524-team-mode-redesign（T-042）: p_pin → p_token、events に team_id、app_state は team_id 単位。PIN・ロックの検査は
--   02_pin_and_lock と 11_token_and_team_scope に移し、ここでは不正トークン・別チーム（NOT_FOUND）に置き換えた。
-- 注意: 本ファイルは作成とレビューまで（実行は後日、ローカル Supabase で。PENDING-001）。
begin;
select plan(105);
set local timezone = 'UTC';

-- ---------------------------------------------------------------- 準備（補助関数）
-- 状態の指紋（revision・更新時刻を含む）。「何も変わらない」の確認に使う
create function pg_temp.state_hash() returns text language sql as $$
  select md5(coalesce(string_agg(t, '|' order by t), '')) from (
    select e::text as t from public.events e
    union all select r::text from public.roster_members r
    union all select m::text from public.matches m
    union all select a::text from public.app_state a) x
$$;
-- 名前が入っている枠を「ラウンド コート 位置」の昇順で連結する（例: 1A0,2A0,3A0）。無ければ空文字
create function pg_temp.slots_of(p_name text) returns text language sql as $$
  select coalesce(string_agg(s.round || s.court || s.pos, ',' order by s.round, s.court, s.pos), '')
    from (select m.round, m.court, p.pos
            from public.matches m
           cross join lateral (values (0, m.slot_p1a), (1, m.slot_p1b), (2, m.slot_p2a), (3, m.slot_p2b)) as p(pos, nm)
           where m.event_id = '00000000-0000-4000-8000-0000000000e1' and p.nm = p_name) s
$$;
-- 名簿を team 昇順→position 昇順に連結する（欠席の開始ラウンドは 名前@ラウンド）
create function pg_temp.roster_text() returns text language sql as $$
  select coalesce(string_agg(r.name || coalesce('@' || r.absent_from_round, ''), ',' order by r.team, r.position), '')
    from public.roster_members r where r.event_id = '00000000-0000-4000-8000-0000000000e1'
$$;
-- 試合表と名簿の内容（revision は含まない）。取り消しの往復で元に戻ったかの確認に使う
create function pg_temp.content_text() returns text language sql as $$
  select pg_temp.roster_text() || '#' || coalesce((
    select string_agg(m.round || m.court || ':' || coalesce(m.slot_p1a, '-') || '.' || coalesce(m.slot_p1b, '-') || '.'
                      || coalesce(m.slot_p2a, '-') || '.' || coalesce(m.slot_p2b, '-'), ' ' order by m.round, m.court)
      from public.matches m where m.event_id = '00000000-0000-4000-8000-0000000000e1'), '')
$$;
-- 共通の初期状態（SAMPLE_SPECS の試合表と、9名＋補欠 p_filler 名の名簿。欠席者は任意）
create function pg_temp.fixture(p_filler int default 0, p_absent_name text default null, p_absent_round int default null,
                                p_empty boolean default false) returns void language plpgsql as $$
begin
  delete from public.matches where event_id = '00000000-0000-4000-8000-0000000000e1';
  delete from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1';
  insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b) values
    ('00000000-0000-4000-8000-0000000000e1', 1, 'A', '山田', '佐藤', '鈴木', '高橋'),
    ('00000000-0000-4000-8000-0000000000e1', 1, 'B', '田中', '伊藤', '渡辺', '中村'),
    ('00000000-0000-4000-8000-0000000000e1', 2, 'A', '山田', '鈴木', '田中', '渡辺'),
    ('00000000-0000-4000-8000-0000000000e1', 2, 'B', '佐藤', '高橋', '伊藤', null),
    ('00000000-0000-4000-8000-0000000000e1', 3, 'A', '山田', '伊藤', '佐藤', '中村'),
    ('00000000-0000-4000-8000-0000000000e1', 3, 'B', '鈴木', '田中', '高橋', '渡辺');
  if not p_empty then
    insert into public.roster_members (event_id, team, position, name, absent_from_round)
      select '00000000-0000-4000-8000-0000000000e1', (1 + (t.o - 1) / 50)::smallint, ((t.o - 1) % 50)::smallint, t.n,
             case when t.n = p_absent_name then p_absent_round::smallint end
        from unnest(array['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林']::text[]
                    || array(select '補欠' || g from generate_series(1, p_filler) g order by g)) with ordinality as t(n, o);
  end if;
  update public.events set round_count = 3, current_round = 0 where id = '00000000-0000-4000-8000-0000000000e1';
end $$;
-- 直前の admin_rename_member の戻り値（取り消しの引数に使う）と、比較用の印
create temp table last_result (r jsonb);
create temp table hash_mark (h text);
create temp table rev_mark (r bigint);
create function pg_temp.mark() returns void language sql as $$
  delete from hash_mark; insert into hash_mark select pg_temp.state_hash();
  delete from rev_mark; insert into rev_mark select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1'
$$;
create function pg_temp.rev() returns bigint language sql as $$
  select revision from public.events where id = '00000000-0000-4000-8000-0000000000e1' $$;
create function pg_temp.rename(p_round int, p_court text, p_pos int, p_name text, p_scope text) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  v := public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', p_round, p_court, p_pos, p_name, p_scope);
  delete from last_result;
  insert into last_result values (v);
  return v;
end $$;
-- 直前の admin_rename_member の戻り値をそのまま渡して取り消す
create function pg_temp.undo() returns jsonb language plpgsql as $$
declare v jsonb := (select r from last_result);
begin
  return public.admin_restore_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1',
    v ->> 'name', v ->> 'new_name', v -> 'slots', v ->> 'scope', (v ->> 'previous_absent_from_round')::int,
    (v ->> 'roster_added')::boolean, (v ->> 'roster_removed_index')::int);
end $$;

-- チームと運営トークン（試験用PINはこの試験内だけの仮の値）。a: チーム q1（試験対象）、b: チーム q2（別チーム）
insert into public.teams (id, display_name) values ('pgtap-q1', '運営試験1'), ('pgtap-q2', '運営試験2');
insert into public.app_state (team_id) values ('pgtap-q1'), ('pgtap-q2');
select private.set_team_pin('pgtap-q1', 'pgtap-Test-PIN-01');
select private.set_team_pin('pgtap-q2', 'pgtap-Test-PIN-01');
create temp table tokens as
  select 'a'::text as k, (public.team_login('pgtap-q1', 'pgtap-Test-PIN-01') ->> 'token') as t
  union all select 'b', (public.team_login('pgtap-q2', 'pgtap-Test-PIN-01') ->> 'token');
grant select on tokens to public;
create function pg_temp.tok(p_key text) returns text language sql as $$ select t from tokens where k = p_key $$;
insert into public.events (id, name, court_count, team_id) values ('00000000-0000-4000-8000-0000000000e1', '改名A', 2, 'pgtap-q1');
-- e2: 他イベント（影響を受けないことの確認用）
insert into public.events (id, name, court_count, team_id) values ('00000000-0000-4000-8000-0000000000e2', '改名B', 2, 'pgtap-q1');
insert into public.roster_members (event_id, team, position, name) values ('00000000-0000-4000-8000-0000000000e2', 1, 0, '他の人');
insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b)
  values ('00000000-0000-4000-8000-0000000000e2', 1, 'A', '他の人', '他の人2', null, null);
create temp table e2_before as
select md5(coalesce(string_agg(t, '|' order by t), '')) as h from (
  select r::text as t from public.roster_members r where r.event_id = '00000000-0000-4000-8000-0000000000e2'
  union all select m::text from public.matches m where m.event_id = '00000000-0000-4000-8000-0000000000e2') x;
select pg_temp.fixture();

-- ---------------------------------------------------------------- 1. 定義
select has_function('public', 'admin_rename_member', array['text', 'uuid', 'integer', 'text', 'integer', 'text', 'text'], 'admin_rename_member がある');
select has_function('public', 'admin_restore_rename_member',
                    array['text', 'uuid', 'text', 'text', 'jsonb', 'text', 'integer', 'boolean', 'integer'], 'admin_restore_rename_member がある');
select has_function('private', 'rewrite_roster', array['uuid', 'jsonb'], 'private.rewrite_roster がある');

-- ---------------------------------------------------------------- 2. 認可: 不正トークン・別チーム・存在しないイベントでは何も書かない
select pg_temp.mark();
select is(public.admin_rename_member('bad-token', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '新人', 'SLOT')->>'code',
          'TOKEN_INVALID', '不正トークン: admin_rename_member は TOKEN_INVALID');
select is(public.admin_restore_rename_member('bad-token', '00000000-0000-4000-8000-0000000000e1', '山田', '新人',
            '[{"round": 1, "court": "A", "position": 0}]', 'SLOT', null, false, null)->>'code',
          'TOKEN_INVALID', '不正トークン: admin_restore_rename_member は TOKEN_INVALID');
select is(public.admin_rename_member(null, '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '新人', 'SLOT')->>'code',
          'TOKEN_INVALID', 'トークンが NULL: admin_rename_member は TOKEN_INVALID');
select is(pg_temp.state_hash(), (select h from hash_mark), '不正トークン: 試合表も名簿も revision も変わらない');
-- 別チーム（q2）のトークンでは q1 のイベントを操作できない（存在しないのと同じ NOT_FOUND）
select is(public.admin_rename_member(pg_temp.tok('b'), '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '新人', 'SLOT'),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '別チーム: admin_rename_member は NOT_FOUND');
select is(public.admin_restore_rename_member(pg_temp.tok('b'), '00000000-0000-4000-8000-0000000000e1', '山田', '新人',
            '[{"round": 1, "court": "A", "position": 0}]', 'SLOT', null, false, null),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '別チーム: admin_restore_rename_member は NOT_FOUND');
select is(pg_temp.state_hash(), (select h from hash_mark), '別チーム: 試合表も名簿も revision も変わらない');
select is(public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff', 1, 'A', 0, '新人', 'SLOT'),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないイベント: admin_rename_member は NOT_FOUND');
select is(public.admin_restore_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-00000000ffff', '山田', '新人',
            '[]', 'SLOT', null, false, null),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '存在しないイベント: admin_restore_rename_member は NOT_FOUND');
set local role anon;
select is(public.admin_rename_member('bad-token', '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '新人', 'SLOT')->>'code',
          'TOKEN_INVALID', 'anon: RPC は呼べる（トークンが正しくなければ拒否される）');
select throws_ok($$select private.rewrite_roster('00000000-0000-4000-8000-0000000000e1', '[]'::jsonb)$$, '42501', null,
                 'anon: private.rewrite_roster は呼べない');
reset role;

-- ---------------------------------------------------------------- 3. 検証失敗は何も変えない
select pg_temp.mark();
select is(public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '新人', 'BAD')->'issues'->0->>'field',
          'scope', '検証: p_scope が3値以外は VALIDATION（scope）');
select is(public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 1, 'A', 4, '新人', 'SLOT')->'issues'->0->>'field',
          'position', '検証: 位置が範囲外は VALIDATION（position）');
select is(public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '', 'SLOT')->'issues'->0->>'field',
          'name', '検証: 名前が空は VALIDATION（name）');
select is(public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, 'OPEN', 'SLOT')->'issues'->0->>'field',
          'name', '検証: 名前が OPEN は VALIDATION（name）');
select is(public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, repeat('あ', 21), 'SLOT')->'issues'->0->>'field',
          'name', '検証: 名前が21文字は VALIDATION（name）');
select is(public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 1, 'A', 0, '山田・太郎', 'SLOT')->>'code',
          'VALIDATION', '検証: 区切り文字を含む名前は VALIDATION');
select is(public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 9, 'A', 0, '新人', 'SLOT'),
          '{"ok": false, "code": "NOT_FOUND"}'::jsonb, '検証: 試合（枠）が無ければ NOT_FOUND');
select is(pg_temp.state_hash(), (select h from hash_mark), '検証失敗・NOT_FOUND では試合表・名簿・revision が変わらない');

-- ---------------------------------------------------------------- 4. SLOT（共通ケース C1・C2・C11）
-- C2: 起点の1枠だけ変わる。新しい名前（名簿に無い）が名簿の末尾に入る。旧名の他の枠・欠席の記録は変わらない
select pg_temp.fixture();
select pg_temp.mark();
select is(pg_temp.rename(1, 'A', 0, '新人', 'SLOT'),
          '{"ok": true, "name": "山田", "new_name": "新人", "scope": "SLOT",
            "slots": [{"round": 1, "court": "A", "position": 0}],
            "previous_absent_from_round": null, "roster_added": true, "roster_removed_index": null, "absent_recorded": false}'::jsonb,
          'C2: SLOT・新しい名前が名簿に無い → 起点の1枠だけ変わり、名簿の末尾に加わる（戻り値）');
select is(pg_temp.slots_of('山田'), '2A0,3A0', 'C2: 旧名のほかの枠は変わらない');
select is(pg_temp.slots_of('新人'), '1A0', 'C2: 新しい名前は起点の枠にだけ入る');
select is(pg_temp.roster_text(), '山田,佐藤,鈴木,高橋,田中,伊藤,渡辺,中村,小林,新人', 'C2: 名簿の末尾に新しい名前が入り、旧名は名簿に残る');
select is(pg_temp.rev(), (select r + 1 from rev_mark), 'C2: 成功で revision が+1される');
-- C1: 新しい名前がすでに名簿にあれば、名簿は変わらない
select pg_temp.fixture();
select is(pg_temp.rename(2, 'A', 0, '小林', 'SLOT')->>'roster_added', 'false', 'C1: SLOT・新しい名前が名簿にある → 名簿に追加しない（戻り値）');
select is(pg_temp.roster_text(), '山田,佐藤,鈴木,高橋,田中,伊藤,渡辺,中村,小林', 'C1: 名簿の人数・順序が変わらない');
select is(pg_temp.slots_of('小林'), '2A0', 'C1: 起点の枠に入る');
-- C11: SLOT は同じラウンドの同名でも保存できる（警告はクライアント）
select pg_temp.fixture();
select is(pg_temp.rename(1, 'A', 0, '田中', 'SLOT')->>'ok', 'true', 'C11: SLOT・同じラウンドに同名がいても保存できる');
select is(pg_temp.slots_of('田中'), '1A0,1B0,2A2,3B1', 'C11: 田中の枠が増える（拒否しない）');
-- SLOT・新しい名前が対象のラウンドで欠席でも保存できる
select pg_temp.fixture(0, '小林', 2);
select is(pg_temp.rename(2, 'A', 0, '小林', 'SLOT')->>'ok', 'true', 'SLOT: 新しい名前が対象のラウンドで欠席でも保存できる（警告はクライアント）');

-- ---------------------------------------------------------------- 5. FROM_ROUND（共通ケース C3・C5・C6・C8〜C10・C18）
-- C3: 起点のラウンド以降だけ変わる。旧名は R2 から欠席になり、新しい名前が名簿の末尾に入る
select pg_temp.fixture();
select is(pg_temp.rename(2, 'A', 0, '新人', 'FROM_ROUND'),
          '{"ok": true, "name": "山田", "new_name": "新人", "scope": "FROM_ROUND",
            "slots": [{"round": 2, "court": "A", "position": 0}, {"round": 3, "court": "A", "position": 0}],
            "previous_absent_from_round": null, "roster_added": true, "roster_removed_index": null, "absent_recorded": true}'::jsonb,
          'C3: FROM_ROUND → 起点以降の旧名の枠が変わり、欠席の記録を書き、名簿に加わる（戻り値）');
select is(pg_temp.slots_of('山田'), '1A0', 'C3: 前のラウンドの旧名は変わらない');
select is(pg_temp.slots_of('新人'), '2A0,3A0', 'C3: 起点のラウンド以降だけ新しい名前になる');
select is(pg_temp.roster_text(), '山田@2,佐藤,鈴木,高橋,田中,伊藤,渡辺,中村,小林,新人', 'C3: 旧名は R2 から欠席・新しい名前は名簿の末尾');
-- 欠席の開始ラウンドは least(既存, 起点)（既存の OPEN 伝播と同じ）
select pg_temp.fixture(0, '山田', 3);
select is(pg_temp.rename(2, 'A', 0, '新人', 'FROM_ROUND')->>'previous_absent_from_round', '3', 'C3b: 既存の欠席の開始ラウンドを戻り値で返す');
select alike(pg_temp.roster_text(), '山田@2,%', 'C3b: 欠席が起点より後なら起点のラウンドへ早まる');
select pg_temp.fixture(0, '山田', 1);
select is(pg_temp.rename(2, 'A', 0, '新人', 'FROM_ROUND')->>'absent_recorded', 'true', 'C3c: 欠席の記録を書いたことを戻り値で返す');
select is(pg_temp.roster_text(), '山田@1,佐藤,鈴木,高橋,田中,伊藤,渡辺,中村,小林,新人', 'C3c: 欠席が起点より前なら早い方を保つ');
-- 拒否: 新しい名前が対象のラウンドの別の枠にいる（何も変わらない）
select pg_temp.fixture();
select pg_temp.mark();
select is(pg_temp.rename(1, 'A', 0, '田中', 'FROM_ROUND'),
          '{"ok": false, "code": "NAME_ALREADY_IN_ROUND", "name": "田中", "rounds": [1, 2, 3]}'::jsonb,
          'C5: FROM_ROUND・新しい名前が対象のラウンドの別の枠にいる → NAME_ALREADY_IN_ROUND（rounds 昇順）');
select is(pg_temp.state_hash(), (select h from hash_mark), 'C5: 拒否では試合表・名簿・欠席・revision が変わらない');
select is(pg_temp.rename(2, 'A', 0, '田中', 'FROM_ROUND')->'rounds', '[2, 3]'::jsonb, 'C6: 起点が R2 なら R2 と R3 だけが対象のラウンド');
select is(pg_temp.rename(2, 'A', 0, '鈴木', 'FROM_ROUND')->'rounds', '[2, 3]'::jsonb, 'C18: 同じ試合内の別の枠にいても拒否する（R2 の 鈴木）');
-- 拒否: 新しい名前が対象のラウンドで欠席
select pg_temp.fixture(0, '小林', 3);
select is(pg_temp.rename(2, 'A', 0, '小林', 'FROM_ROUND'),
          '{"ok": false, "code": "NAME_ABSENT_IN_ROUND", "name": "小林", "rounds": [3]}'::jsonb,
          'C8: 欠席の開始が R3 → 対象のラウンド R2・R3 のうち R3 が欠席 → NAME_ABSENT_IN_ROUND');
select pg_temp.fixture(0, '小林', 2);
select pg_temp.mark();
select is(pg_temp.rename(2, 'A', 0, '小林', 'FROM_ROUND')->'rounds', '[2, 3]'::jsonb, 'C9: 欠席の開始がちょうど起点のラウンド → R2・R3');
select is(pg_temp.state_hash(), (select h from hash_mark), 'C9: 欠席による拒否でも何も変わらない');
select pg_temp.fixture(0, '小林', 4);
select is(pg_temp.rename(2, 'A', 0, '小林', 'FROM_ROUND')->>'ok', 'true', 'C10: 欠席の開始が対象のラウンドより後（R4）なら成功');

-- ---------------------------------------------------------------- 6. ALL（共通ケース C4・C7・C12〜C14）
-- C4: すべてのラウンドが変わる。旧名が名簿から外れて詰まり、新しい名前が末尾に入る
select pg_temp.fixture();
select is(pg_temp.rename(1, 'A', 0, '新人', 'ALL'),
          '{"ok": true, "name": "山田", "new_name": "新人", "scope": "ALL",
            "slots": [{"round": 1, "court": "A", "position": 0}, {"round": 2, "court": "A", "position": 0}, {"round": 3, "court": "A", "position": 0}],
            "previous_absent_from_round": null, "roster_added": true, "roster_removed_index": 0, "absent_recorded": false}'::jsonb,
          'C4: ALL → すべてのラウンドの旧名の枠が変わり、旧名は名簿から外れ、新しい名前が加わる（戻り値。除外前の通し番号 0）');
select is(pg_temp.slots_of('山田'), '', 'C4: 旧名の枠は残らない');
select is(pg_temp.slots_of('新人'), '1A0,2A0,3A0', 'C4: 新しい名前がすべての枠に入る');
select is(pg_temp.roster_text(), '佐藤,鈴木,高橋,田中,伊藤,渡辺,中村,小林,新人', 'C4: 旧名が名簿から外れ、残りが詰まり、新しい名前が末尾に入る');
select is((select string_agg(team || ':' || position, ',' order by team, position) from public.roster_members
            where event_id = '00000000-0000-4000-8000-0000000000e1'),
          '1:0,1:1,1:2,1:3,1:4,1:5,1:6,1:7,1:8', 'C4: team・position は連続し一意（隙間を残さない）');
select is(public.get_snapshot('pgtap-q1', '00000000-0000-4000-8000-0000000000e1')->'roster'->'members',
          '["佐藤", "鈴木", "高橋", "田中", "伊藤", "渡辺", "中村", "小林", "新人"]'::jsonb, 'C4: get_snapshot の members が名簿と一致する');
-- C4b: 名簿の途中の名前を外すと、通し番号は除外前の順位になる
select pg_temp.fixture();
select is(pg_temp.rename(1, 'B', 1, '新人', 'ALL')->>'roster_removed_index', '5', 'C4b: 伊藤（除外前の順位 5）の通し番号を返す');
select is(pg_temp.roster_text(), '山田,佐藤,鈴木,高橋,田中,渡辺,中村,小林,新人', 'C4b: 途中の名前が外れて詰まる');
-- C7: 拒否（ALL では全ラウンドが対象）
select pg_temp.fixture();
select is(pg_temp.rename(1, 'A', 0, '中村', 'ALL'),
          '{"ok": false, "code": "NAME_ALREADY_IN_ROUND", "name": "中村", "rounds": [1, 3]}'::jsonb,
          'C7: ALL・新しい名前が R1・R3 の別の枠にいる → NAME_ALREADY_IN_ROUND（R2 には中村がいない）');
-- C12: 名簿100名で新しい名前が名簿に無い → ROSTER_FULL（SLOT でも）
select pg_temp.fixture(91);
select pg_temp.mark();
select is(pg_temp.rename(1, 'A', 0, '新人', 'SLOT'), '{"ok": false, "code": "ROSTER_FULL", "max": 100}'::jsonb,
          'C12: 名簿100名・新しい名前が名簿に無い → SLOT でも ROSTER_FULL');
select is(pg_temp.state_hash(), (select h from hash_mark), 'C12: ROSTER_FULL では試合表も名簿も変わらない');
select is(pg_temp.rename(1, 'A', 0, '小林', 'SLOT')->>'ok', 'true', 'C12b: 名簿100名でも新しい名前が名簿にあれば成功');
-- C13: ALL で旧名を外して100名に収まる場合は成功
select pg_temp.fixture(91);
select is(pg_temp.rename(1, 'A', 0, '新人', 'ALL')->>'ok', 'true', 'C13: 名簿100名・ALL で旧名を外して新しい名前を加える → 成功');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 100::bigint, 'C13: 名簿は100名のまま');
-- C14: 名簿99名なら追加できて100名になる（100人目は team 2 の position 49）
select pg_temp.fixture(90);
select is(pg_temp.rename(1, 'A', 0, '新人', 'SLOT')->>'roster_added', 'true', 'C14: 名簿99名 → 追加できる');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 100::bigint, 'C14: 名簿が100名になる');
select is((select name from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and team = 2 and position = 49),
          '新人', 'C14: 100人目は team 2・position 49');

-- ---------------------------------------------------------------- 7. 変更なし・冪等・OPEN 起点・名簿が空（共通ケース C15〜C17）
-- C17: 新しい名前が旧名と同じ → 何も書かず revision も進めない
select pg_temp.fixture();
select pg_temp.mark();
select is(pg_temp.rename(1, 'A', 0, '山田', 'FROM_ROUND'),
          '{"ok": true, "name": null, "new_name": "山田", "scope": "FROM_ROUND", "slots": [],
            "previous_absent_from_round": null, "roster_added": false, "roster_removed_index": null, "absent_recorded": false}'::jsonb,
          'C17: 新しい名前＝旧名 → ok・name null・slots 空');
select is(pg_temp.state_hash(), (select h from hash_mark), 'C17: 変更なしでは revision も進まない');
-- 再送: 初回と同じ引数でもう一度呼ぶと「変更なし」になる（状態は冪等だが戻り値は初回と同じにならない）
select pg_temp.fixture();
select is(pg_temp.rename(1, 'A', 0, '新人', 'SLOT')->>'name', '山田', '再送: 初回は旧名を返す');
select pg_temp.mark();
select is(pg_temp.rename(1, 'A', 0, '新人', 'SLOT')->'slots', '[]'::jsonb, '再送: 2回目は変更なし（slots 空）');
select is(pg_temp.state_hash(), (select h from hash_mark), '再送: 2回目で状態も revision も変わらない');
-- C16: 起点が OPEN → 範囲に関わらず SLOT として扱い、name は null
select pg_temp.fixture();
select is(pg_temp.rename(2, 'B', 3, '小林', 'ALL'),
          '{"ok": true, "name": null, "new_name": "小林", "scope": "SLOT",
            "slots": [{"round": 2, "court": "B", "position": 3}],
            "previous_absent_from_round": null, "roster_added": false, "roster_removed_index": null, "absent_recorded": false}'::jsonb,
          'C16: 起点が OPEN → 有効な範囲は SLOT・name は null・slots は起点の1枠');
select is(pg_temp.slots_of('小林'), '2B3', 'C16: OPEN の枠に名前が入る');
-- C15: 名簿が空 → 追加・除外・欠席の記録をせず枠だけ変わる
select pg_temp.fixture(0, null, null, true);
select is(pg_temp.rename(2, 'A', 0, '新人', 'FROM_ROUND'),
          '{"ok": true, "name": "山田", "new_name": "新人", "scope": "FROM_ROUND",
            "slots": [{"round": 2, "court": "A", "position": 0}, {"round": 3, "court": "A", "position": 0}],
            "previous_absent_from_round": null, "roster_added": false, "roster_removed_index": null, "absent_recorded": false}'::jsonb,
          'C15: 名簿が空 → 枠だけ変わり、名簿に追加しない・欠席の記録もしない');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1'), 0::bigint, 'C15: 名簿は空のまま');

-- ---------------------------------------------------------------- 8. 他イベント・直列化
select is((select md5(coalesce(string_agg(t, '|' order by t), '')) from (
             select r::text as t from public.roster_members r where r.event_id = '00000000-0000-4000-8000-0000000000e2'
             union all select m::text from public.matches m where m.event_id = '00000000-0000-4000-8000-0000000000e2') x),
          (select h from e2_before), '他イベントの名簿・試合表は変わらない（指紋）');

-- ---------------------------------------------------------------- 9. 取り消し（admin_restore_rename_member）
-- 往復: 戻り値をそのまま渡すと、枠・名簿・欠席の記録が変更前と同一になる（SLOT・FROM_ROUND・ALL の各範囲）
select pg_temp.fixture();
create temp table content_before (t text);
delete from content_before; insert into content_before select pg_temp.content_text();
select pg_temp.rename(1, 'A', 0, '新人', 'SLOT');
select is(pg_temp.undo(), '{"ok": true, "restored_count": 1, "skipped_count": 0, "roster_restored": true}'::jsonb,
          '取り消し(SLOT): 枠を戻し、追加した名前を名簿から外す（戻り値）');
select is(pg_temp.content_text(), (select t from content_before), '取り消し(SLOT): 試合表・名簿が変更前と同一になる');
select is(pg_temp.undo()->>'restored_count', '1', '取り消し(SLOT)・再送: 枠はすでに旧名で restored に数える（冪等）');
select is(pg_temp.content_text(), (select t from content_before), '取り消し(SLOT)・再送: 内容は変わらない');

select pg_temp.fixture(0, '山田', 3);
delete from content_before; insert into content_before select pg_temp.content_text();
select pg_temp.rename(2, 'A', 0, '新人', 'FROM_ROUND');
select is(pg_temp.undo()->>'restored_count', '2', '取り消し(FROM_ROUND): 変更した2枠を戻す');
select is(pg_temp.content_text(), (select t from content_before), '取り消し(FROM_ROUND): 欠席の記録（山田@3）も含めて変更前と同一になる');

select pg_temp.fixture(0, '伊藤', 2);
delete from content_before; insert into content_before select pg_temp.content_text();
select pg_temp.rename(1, 'B', 1, '新人', 'ALL');
select is(pg_temp.undo(), '{"ok": true, "restored_count": 3, "skipped_count": 0, "roster_restored": true}'::jsonb,
          '取り消し(ALL): 3枠を戻し、旧名を元の位置へ戻す（戻り値）');
select is(pg_temp.content_text(), (select t from content_before), '取り消し(ALL): 旧名は元の位置・欠席の記録（伊藤@2）も含めて変更前と同一になる');

-- 部分: 他の操作で別の名前に変わった枠は戻さず skipped に数える。新しい名前が使われなくなれば名簿から外す
select pg_temp.fixture();
delete from content_before; insert into content_before select pg_temp.content_text();
select pg_temp.rename(1, 'A', 0, '新人', 'ALL');
update public.matches set slot_p1a = '別人' where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 2 and court = 'A';
select is(pg_temp.undo(), '{"ok": true, "restored_count": 2, "skipped_count": 1, "roster_restored": true}'::jsonb,
          '取り消し(部分): 別の名前に変わった枠は戻さず skipped_count に数える');
select is(pg_temp.slots_of('別人'), '2A0', '取り消し(部分): 別の名前に変わった枠は上書きしない');
select is(pg_temp.roster_text(), '山田,佐藤,鈴木,高橋,田中,伊藤,渡辺,中村,小林', '取り消し(部分): 新しい名前は名簿から外れ、旧名は元の位置に戻る');

-- 新しい名前が別の枠で使われているときは名簿から外さない
select pg_temp.fixture();
select pg_temp.rename(1, 'A', 0, '新人', 'SLOT');
update public.matches set slot_p1a = '新人' where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 3 and court = 'B';
select is(pg_temp.undo()->>'roster_restored', 'true', '取り消し(使用中): 新しい名前が別の枠で使われていても取り消しは成功する');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and name = '新人'), 1::bigint,
          '取り消し(使用中): 新しい名前が別の枠で使われていれば名簿から外さない');

-- 名簿が100名で旧名を戻せない稀な場合: 枠は戻り、roster_restored は false（取り消しは失敗にしない）
select pg_temp.fixture(91);
select pg_temp.rename(1, 'A', 0, '新人', 'ALL');
update public.matches set slot_p1a = '新人' where event_id = '00000000-0000-4000-8000-0000000000e1' and round = 3 and court = 'B';
select is(pg_temp.undo(), '{"ok": true, "restored_count": 3, "skipped_count": 0, "roster_restored": false}'::jsonb,
          '取り消し(名簿100名): 旧名を戻せないときは roster_restored が false（枠は戻る）');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and name = '山田'), 0::bigint,
          '取り消し(名簿100名): 名簿には旧名が入らない');
select is(pg_temp.slots_of('山田'), '1A0,2A0,3A0', '取り消し(名簿100名): 枠は旧名に戻る');

-- 取り消しの検証失敗は何も変えない
select pg_temp.fixture();
select pg_temp.mark();
select is(public.admin_restore_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '山田', '山田',
            '[]', 'SLOT', null, false, null)->'issues'->0->>'field', 'newName', '取り消しの検証: 旧名と新しい名前が同じ → VALIDATION（newName）');
select is(public.admin_restore_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '山田', '新人',
            '[]', 'BAD', null, false, null)->'issues'->0->>'field', 'scope', '取り消しの検証: scope が3値以外 → VALIDATION（scope）');
select is(public.admin_restore_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '山田', '新人',
            '{}', 'SLOT', null, false, null)->'issues'->0->>'field', 'slots', '取り消しの検証: slots が配列でない → VALIDATION（slots）');
select is(public.admin_restore_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '山田', '新人',
            '[]', 'SLOT', 31, false, null)->'issues'->0->>'field', 'previousAbsentFromRound', '取り消しの検証: 欠席の開始ラウンドが範囲外 → VALIDATION');
select is(public.admin_restore_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '山田', '新人',
            '[]', 'SLOT', null, false, 100)->'issues'->0->>'field', 'rosterRemovedIndex', '取り消しの検証: 通し番号が範囲外 → VALIDATION');
select is(public.admin_restore_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', '山田', '新人',
            '[]', 'SLOT', null, null, null)->'issues'->0->>'field', 'rosterAdded', '取り消しの検証: rosterAdded が NULL → VALIDATION');
select is(pg_temp.state_hash(), (select h from hash_mark), '取り消しの検証失敗では何も変わらない');

-- ---------------------------------------------------------------- 10. 補助関数 private.rewrite_roster
do $$ begin perform private.rewrite_roster('00000000-0000-4000-8000-0000000000e1',
  '[{"name": "甲", "absent_from_round": null}, {"name": "乙", "absent_from_round": 2}]'::jsonb); end $$;
select is(pg_temp.roster_text(), '甲,乙@2', 'rewrite_roster: 渡された並びどおりに再挿入し、欠席の開始ラウンドも保つ');
do $$ begin perform private.rewrite_roster('00000000-0000-4000-8000-0000000000e1',
  (select jsonb_agg(jsonb_build_object('name', 'm' || g) order by g) from generate_series(1, 51) as g)); end $$;
select is((select name from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and team = 2 and position = 0),
          'm51', 'rewrite_roster: 51人目は team 2・position 0');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e1' and team = 1), 50::bigint,
          'rewrite_roster: team 1 は50名');
select is((select count(*) from public.roster_members where event_id = '00000000-0000-4000-8000-0000000000e2'), 1::bigint,
          'rewrite_roster: 他イベントの名簿は変わらない');

-- ---------------------------------------------------------------- 11. 原子性（名簿の挿入が途中で失敗しても、枠の変更も名簿も取り消される）
select pg_temp.fixture();
create function public._pgtap_fail_marker08() returns trigger language plpgsql as $$
begin
  raise exception 'forced failure for atomicity test' using errcode = 'P0001';
end $$;
create trigger pgtap_roster_fail08 before insert on public.roster_members
  for each row when (new.name = 'FAIL') execute function public._pgtap_fail_marker08();
select pg_temp.mark();
select throws_ok($$select public.admin_rename_member(pg_temp.tok('a'), '00000000-0000-4000-8000-0000000000e1', 1, 'A', 1, 'FAIL', 'SLOT')$$,
                 'P0001', 'forced failure for atomicity test', '原子性: 名簿の再配置が途中で失敗した');
select is(pg_temp.state_hash(), (select h from hash_mark), '原子性: 枠の変更も名簿の変更も取り消され、revision も変わらない');
drop trigger pgtap_roster_fail08 on public.roster_members;
drop function public._pgtap_fail_marker08();

select * from finish();
rollback;
