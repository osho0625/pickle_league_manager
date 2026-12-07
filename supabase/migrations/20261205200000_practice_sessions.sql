-- マイグレーション10: practice_sessions
-- 設計: changes/202612051511-practice-pairing/delta-design-db-rpc.md 1〜6
-- 内容: テーブル public.practice_sessions、RLS・権限、補助関数3本（private.practice_payload_issue・practice_member_name・practice_score_records）、
--       読み取りRPC3本、PIN付きRPC2本（admin_upload_practice_session・admin_delete_practice_session）、実行権限。
-- 規約（既存の admin_* と同じ）: SECURITY DEFINER＋search_path=''、先頭で private.check_pin、期待される失敗は例外でなく {"ok": false, "code": ...}、
--       1 RPC = 1 トランザクション。
-- 重要: plpgsql は失敗を return で返しても、それまでの書き込みはコミットされる。書き込みの前にすべての失敗判定を終える。
-- 注意: 既存マイグレーション・既存4テーブル・既存RPC・get_snapshot は編集しない（追加のみ）。Realtime の変更もない。
-- 注意: ダウンマイグレーションは作らない（新しいオブジェクトを残して使わないことがロールバック）。適用順序は DB を先、フロントを後。

-- ---------------------------------------------------------------------
-- 1. テーブル public.practice_sessions（練習会の本体と、一覧・通算成績の表示用の列）
--   score_records は通算成績の元データ（点数が両方入った試合）。成績の集計規則は SQL に置かない（TypeScript の PracticeStandings の1か所）。
-- ---------------------------------------------------------------------
create table public.practice_sessions (
  id                 uuid primary key,
  name               text not null
                       check (char_length(name) between 1 and 40),
  session_date       date not null,
  payload            jsonb not null
                       check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 262144),
  member_count       smallint not null
                       check (member_count between 0 and 300),
  round_count        smallint not null
                       check (round_count between 0 and 100),
  scored_match_count integer not null default 0
                       check (scored_match_count >= 0),
  score_records      jsonb not null default '[]'::jsonb
                       check (jsonb_typeof(score_records) = 'array'),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

comment on table public.practice_sessions is '練習会（運営の端末から運営PINでアップロードされたもの）。書き込みは SECURITY DEFINER の admin_*_practice_session のみ。';

create index practice_sessions_date_idx on public.practice_sessions (session_date desc, updated_at desc);

-- ---------------------------------------------------------------------
-- 2. RLS・権限（既存4テーブルと同じ二重防御）。INSERT/UPDATE/DELETE のポリシーは作らない。
-- ---------------------------------------------------------------------
alter table public.practice_sessions enable row level security;

create policy practice_sessions_select_all on public.practice_sessions
  for select to anon, authenticated using (true);

revoke all on table public.practice_sessions from anon, authenticated;
grant select on table public.practice_sessions to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. private.practice_payload_issue: アップロードされた本体の検査。問題がなければ NULL、あれば {"field", "code"}（最初の1件）。
--   クライアントの検証をすり抜けた不正・過大なデータを保存しない二重防御。完全な整合（ラウンドの ID が名簿にあるか等）は
--   読み込み側の PracticeSessionJson.fromJson が検証する。
-- ---------------------------------------------------------------------
create function private.practice_payload_issue(p_session_id uuid, p_payload jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_max_bytes constant int := 262144;
  c_max_members constant int := 300;
  c_max_active constant int := 100;
  c_max_rounds constant int := 100;
  c_max_matches constant int := 25;
  -- 9桁までの整数（int の範囲に収まり、後続の ::int・::numeric が失敗しない）
  c_integer constant text := '^-?[0-9]{1,9}$';
  v_issue text;
  v_active int := 0;
  v_member jsonb;
  v_round jsonb;
  v_match jsonb;
  v_pair jsonb;
  v_score jsonb;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    return jsonb_build_object('field', 'payload', 'code', 'INVALID_FORMAT');
  end if;
  if octet_length(p_payload::text) > c_max_bytes then
    return jsonb_build_object('field', 'payload', 'code', 'TOO_LONG');
  end if;
  if jsonb_typeof(p_payload -> 'schemaVersion') is distinct from 'number' or (p_payload ->> 'schemaVersion') <> '1' then
    return jsonb_build_object('field', 'schemaVersion', 'code', 'INVALID_FORMAT');
  end if;
  if jsonb_typeof(p_payload -> 'id') is distinct from 'string' or (p_payload ->> 'id') <> p_session_id::text then
    return jsonb_build_object('field', 'id', 'code', 'INVALID_FORMAT');
  end if;
  if jsonb_typeof(p_payload -> 'name') is distinct from 'string' then
    return jsonb_build_object('field', 'name', 'code', 'INVALID_FORMAT');
  end if;
  v_issue := private.name_issue(p_payload ->> 'name', 40, 'event');
  if v_issue is not null then
    return jsonb_build_object('field', 'name', 'code', v_issue);
  end if;
  if jsonb_typeof(p_payload -> 'date') is distinct from 'string' or (p_payload ->> 'date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return jsonb_build_object('field', 'date', 'code', 'INVALID_FORMAT');
  end if;
  begin
    perform (p_payload ->> 'date')::date;
  exception when others then
    return jsonb_build_object('field', 'date', 'code', 'INVALID_FORMAT');
  end;
  if jsonb_typeof(p_payload -> 'courtCount') is distinct from 'number' or (p_payload ->> 'courtCount') !~ c_integer then
    return jsonb_build_object('field', 'courtCount', 'code', 'OUT_OF_RANGE');
  end if;
  if (p_payload ->> 'courtCount')::int not between 1 and 25 then
    return jsonb_build_object('field', 'courtCount', 'code', 'OUT_OF_RANGE');
  end if;

  -- 名簿
  if jsonb_typeof(p_payload -> 'members') is distinct from 'array' then
    return jsonb_build_object('field', 'members', 'code', 'INVALID_FORMAT');
  end if;
  if jsonb_array_length(p_payload -> 'members') > c_max_members then
    return jsonb_build_object('field', 'members', 'code', 'TOO_LONG');
  end if;
  for v_member in select e.item from jsonb_array_elements(p_payload -> 'members') as e(item) loop
    if jsonb_typeof(v_member) <> 'object'
       or jsonb_typeof(v_member -> 'id') is distinct from 'number' or (v_member ->> 'id') !~ c_integer
       or jsonb_typeof(v_member -> 'name') is distinct from 'string'
       or jsonb_typeof(v_member -> 'active') is distinct from 'boolean'
       or (v_member ->> 'gender') is null or (v_member ->> 'gender') not in ('M', 'F', 'U') then
      return jsonb_build_object('field', 'members', 'code', 'INVALID_FORMAT');
    end if;
    if (v_member ->> 'id')::numeric < 1 then
      return jsonb_build_object('field', 'members', 'code', 'OUT_OF_RANGE');
    end if;
    if private.name_issue(v_member ->> 'name', 20, 'event') is not null then
      return jsonb_build_object('field', 'members', 'code', 'INVALID_FORMAT');
    end if;
    if (v_member ->> 'active')::boolean then
      v_active := v_active + 1;
    end if;
  end loop;
  if v_active > c_max_active then
    return jsonb_build_object('field', 'members', 'code', 'OUT_OF_RANGE');
  end if;

  -- ラウンドと試合
  if jsonb_typeof(p_payload -> 'rounds') is distinct from 'array' then
    return jsonb_build_object('field', 'rounds', 'code', 'INVALID_FORMAT');
  end if;
  if jsonb_array_length(p_payload -> 'rounds') > c_max_rounds then
    return jsonb_build_object('field', 'rounds', 'code', 'TOO_LONG');
  end if;
  for v_round in select e.item from jsonb_array_elements(p_payload -> 'rounds') as e(item) loop
    if jsonb_typeof(v_round) <> 'object' or jsonb_typeof(v_round -> 'matches') is distinct from 'array' then
      return jsonb_build_object('field', 'rounds', 'code', 'INVALID_FORMAT');
    end if;
    if jsonb_array_length(v_round -> 'matches') > c_max_matches then
      return jsonb_build_object('field', 'rounds', 'code', 'TOO_LONG');
    end if;
    for v_match in select e.item from jsonb_array_elements(v_round -> 'matches') as e(item) loop
      if jsonb_typeof(v_match) <> 'object' then
        return jsonb_build_object('field', 'rounds', 'code', 'INVALID_FORMAT');
      end if;
      foreach v_pair in array array[v_match -> 'a', v_match -> 'b'] loop
        if jsonb_typeof(v_pair) is distinct from 'array' or jsonb_array_length(v_pair) <> 2
           or jsonb_typeof(v_pair -> 0) is distinct from 'number' or (v_pair ->> 0) !~ c_integer
           or jsonb_typeof(v_pair -> 1) is distinct from 'number' or (v_pair ->> 1) !~ c_integer then
          return jsonb_build_object('field', 'rounds', 'code', 'INVALID_FORMAT');
        end if;
      end loop;
      foreach v_score in array array[v_match -> 'scoreA', v_match -> 'scoreB'] loop
        if v_score is not null and jsonb_typeof(v_score) <> 'null' then
          if jsonb_typeof(v_score) <> 'number' or (v_score #>> '{}') !~ c_integer then
            return jsonb_build_object('field', 'rounds', 'code', 'INVALID_FORMAT');
          end if;
          if (v_score #>> '{}')::numeric not between 0 and 99 then
            return jsonb_build_object('field', 'rounds', 'code', 'OUT_OF_RANGE');
          end if;
        end if;
      end loop;
    end loop;
  end loop;
  return null;
end;
$$;

comment on function private.practice_payload_issue(uuid, jsonb) is
  'アップロードされた練習会の本体を検査する。問題なしは NULL、あれば最初の1件 {"field", "code"}。';

-- ---------------------------------------------------------------------
-- 3'. private.practice_member_name: 本体の members から、id が一致する人の名前を返す（なければ NULL）。
-- ---------------------------------------------------------------------
create function private.practice_member_name(p_payload jsonb, p_id int)
returns text
language sql
stable
set search_path = ''
as $$
  select m.item ->> 'name'
    from jsonb_array_elements(p_payload -> 'members') as m(item)
   where (m.item ->> 'id')::int = p_id
   limit 1;
$$;

comment on function private.practice_member_name(jsonb, int) is
  '練習会の本体の members から、id が一致する人の名前を返す。なければ NULL。';

-- ---------------------------------------------------------------------
-- 3''. private.practice_score_records: 点数が両方入った試合を [名前A1, 名前A2, 名前B1, 名前B2, 点数A, 点数B] の配列にして集める。
--   名前が引けない試合は除く。0件なら []。成績の集計規則はここに置かない（TypeScript の PracticeStandings の1か所）。
-- ---------------------------------------------------------------------
create function private.practice_score_records(p_payload jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(
           jsonb_agg(
             jsonb_build_array(n.a1, n.a2, n.b1, n.b2, m.item -> 'scoreA', m.item -> 'scoreB')
             order by r.o, m.o),
           '[]'::jsonb)
    from jsonb_array_elements(p_payload -> 'rounds') with ordinality as r(item, o)
   cross join lateral jsonb_array_elements(r.item -> 'matches') with ordinality as m(item, o)
   cross join lateral (
     select private.practice_member_name(p_payload, (m.item -> 'a' ->> 0)::int) as a1,
            private.practice_member_name(p_payload, (m.item -> 'a' ->> 1)::int) as a2,
            private.practice_member_name(p_payload, (m.item -> 'b' ->> 0)::int) as b1,
            private.practice_member_name(p_payload, (m.item -> 'b' ->> 1)::int) as b2
   ) as n
   where jsonb_typeof(m.item -> 'scoreA') = 'number'
     and jsonb_typeof(m.item -> 'scoreB') = 'number'
     and n.a1 is not null and n.a2 is not null and n.b1 is not null and n.b2 is not null;
$$;

comment on function private.practice_score_records(jsonb) is
  '点数が両方入った試合を [名前A1, 名前A2, 名前B1, 名前B2, 点数A, 点数B] の配列にして集める。';

-- ---------------------------------------------------------------------
-- 4. 読み取りRPC3本（SECURITY INVOKER・公開キーの権限。RLS の SELECT が適用される。get_snapshot と同じ形）
--   名前は admin_ で始めない（閲覧ページのバンドルの検査に掛からない）。戻りフィールドの追加は api_version を上げない。
-- ---------------------------------------------------------------------
create function public.list_practice_sessions()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'api_version', 1,
    'sessions', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'id', s.id,
                 'name', s.name,
                 'date', to_char(s.session_date, 'YYYY-MM-DD'),
                 'member_count', s.member_count,
                 'round_count', s.round_count,
                 'scored_match_count', s.scored_match_count,
                 'updated_at', s.updated_at)
               order by s.session_date desc, s.updated_at desc)
        from (
          select p.*
            from public.practice_sessions p
           order by p.session_date desc, p.updated_at desc
           limit 200
        ) s), '[]'::jsonb));
$$;

comment on function public.list_practice_sessions() is
  'アップロード済みの練習会の一覧（日付の新しい順。同日は更新の新しい順。先頭200件）。契約は delta-design-db-rpc.md 5。';

create function public.get_practice_session(p_session_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'api_version', 1,
    'session', (
      select jsonb_build_object(
               'id', s.id,
               'name', s.name,
               'date', to_char(s.session_date, 'YYYY-MM-DD'),
               'updated_at', s.updated_at,
               'payload', s.payload)
        from public.practice_sessions s
       where s.id = p_session_id));
$$;

comment on function public.get_practice_session(uuid) is
  '練習会1件の本体。なければ session が null。';

create function public.get_practice_records()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'api_version', 1,
    'records', coalesce((
      select jsonb_agg(r.rec order by s.session_date, s.updated_at, s.id, r.o)
        from public.practice_sessions s
       cross join lateral jsonb_array_elements(s.score_records) with ordinality as r(rec, o)), '[]'::jsonb));
$$;

comment on function public.get_practice_records() is
  '通算成績の元データ（全練習会の score_records を連結）。';

-- ---------------------------------------------------------------------
-- 5. admin_upload_practice_session: 練習会のアップロード（同じ練習会IDは上書き＝冪等）
--   判定順: PIN → 引数の NULL → 本体の検査 → 同時実行の直列化（PIN の次に advisory lock）→ 件数の上限（新規のみ）→ 書き込み。
--   PIN の失敗回数・ロックは交流戦の運営RPCと共通（private.check_pin）。
-- ---------------------------------------------------------------------
create function public.admin_upload_practice_session(p_pin text, p_session_id uuid, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_sessions constant int := 500;
  v_pin jsonb;
  v_issue jsonb;
  v_existed boolean;
  v_count int;
  v_records jsonb;
  v_scored int;
  v_members int;
  v_rounds int;
  v_created boolean;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  if p_session_id is null or p_payload is null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'payload', 'code', 'REQUIRED')));
  end if;
  v_issue := private.practice_payload_issue(p_session_id, p_payload);
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(v_issue));
  end if;

  -- 同時のアップロードで件数の上限を超えないよう直列化する（ロック順は「PIN行 → この鍵」）
  perform pg_advisory_xact_lock(hashtext('public.practice_sessions'));

  select exists (select 1 from public.practice_sessions where id = p_session_id) into v_existed;
  if not v_existed then
    select count(*) into v_count from public.practice_sessions;
    if v_count >= c_max_sessions then
      return jsonb_build_object('ok', false, 'code', 'LIMIT_EXCEEDED', 'max', c_max_sessions);
    end if;
  end if;

  v_records := private.practice_score_records(p_payload);
  v_scored := jsonb_array_length(v_records);
  select count(*) into v_members
    from jsonb_array_elements(p_payload -> 'members') as m(item)
   where (m.item ->> 'active')::boolean;
  v_rounds := jsonb_array_length(p_payload -> 'rounds');

  insert into public.practice_sessions
    (id, name, session_date, payload, member_count, round_count, scored_match_count, score_records)
  values
    (p_session_id, p_payload ->> 'name', (p_payload ->> 'date')::date, p_payload, v_members, v_rounds, v_scored, v_records)
  on conflict (id) do update
    set name = excluded.name,
        session_date = excluded.session_date,
        payload = excluded.payload,
        member_count = excluded.member_count,
        round_count = excluded.round_count,
        scored_match_count = excluded.scored_match_count,
        score_records = excluded.score_records,
        updated_at = now()
  returning (xmax = 0) into v_created;

  return jsonb_build_object('ok', true, 'created', v_created, 'scored_match_count', v_scored);
end;
$$;

comment on function public.admin_upload_practice_session(text, uuid, jsonb) is
  '練習会のアップロード（PIN付き。同じ練習会IDは上書き。500件まで）。契約は delta-design-db-rpc.md 6。';

-- ---------------------------------------------------------------------
-- 6. admin_delete_practice_session: アップロード済みの練習会の削除（すでに無いときも成功＝冪等）
-- ---------------------------------------------------------------------
create function public.admin_delete_practice_session(p_pin text, p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
  v_deleted int;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  if p_session_id is null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'sessionId', 'code', 'REQUIRED')));
  end if;

  delete from public.practice_sessions where id = p_session_id;
  get diagnostics v_deleted = row_count;
  return jsonb_build_object('ok', true, 'deleted', v_deleted > 0);
end;
$$;

comment on function public.admin_delete_practice_session(text, uuid) is
  'アップロード済みの練習会の削除（PIN付き）。すでに無いときも成功（deleted=false）。';

-- ---------------------------------------------------------------------
-- 7. 実行権限: public の5関数は PUBLIC から外し anon・authenticated にだけ付与する。
--   private の3つの補助関数には anon・authenticated・PUBLIC のいずれにも付与しない（API非公開）。
-- ---------------------------------------------------------------------
revoke all on function private.practice_payload_issue(uuid, jsonb) from public, anon, authenticated;
revoke all on function private.practice_member_name(jsonb, int) from public, anon, authenticated;
revoke all on function private.practice_score_records(jsonb) from public, anon, authenticated;
revoke all on function public.list_practice_sessions() from public, anon, authenticated;
revoke all on function public.get_practice_session(uuid) from public, anon, authenticated;
revoke all on function public.get_practice_records() from public, anon, authenticated;
revoke all on function public.admin_upload_practice_session(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.admin_delete_practice_session(text, uuid) from public, anon, authenticated;
grant execute on function public.list_practice_sessions() to anon, authenticated;
grant execute on function public.get_practice_session(uuid) to anon, authenticated;
grant execute on function public.get_practice_records() to anon, authenticated;
grant execute on function public.admin_upload_practice_session(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_practice_session(text, uuid) to anon, authenticated;
