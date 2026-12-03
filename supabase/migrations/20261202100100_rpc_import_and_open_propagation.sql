-- マイグレーション8: rpc_import_and_open_propagation
-- 設計: changes/202612021415-ui-roster-open-propagation/delta-design-db-schema-rpc.md 変更対象2・3、delta-infra-interface.md 2.1〜2.3
-- 内容: 補助関数2本（private）、新RPC3本（admin_import_match_table・admin_open_slot_from_round・admin_restore_open_slots）、
--       admin_assign_rest_player の再定義（欠席者の拒否）、実行権限。
-- 規約（既存の admin_* と同じ）: SECURITY DEFINER＋search_path=''、先頭で private.check_pin、PIN の次にイベント行を FOR UPDATE、
--       期待される失敗は例外でなく {"ok": false, "code": ...}、1 RPC = 1 トランザクション、書き込み後 touch_event(…, true)。
-- 注意: 既存マイグレーションは編集しない。旧RPC（admin_replace_roster・admin_replace_match_table・admin_open_slot）は残す（旧フロント互換）。
-- 注意: ダウンマイグレーションは作らない（新しい列・関数を残して使わないことがロールバック）。

-- ---------------------------------------------------------------------
-- 2-0a. private.match_table_issues: p_matches を admin_replace_match_table と同じ規則で検証し、指摘（最大50件）を返す。0件は空配列。
--   規則: 配列・1〜180件・各要素はオブジェクト・round 1〜30 の整数・court A〜F かつ p_court_count 以内・
--         同一ラウンドで court 重複なし・ラウンドは1から欠番なし・slots は長さ4で各要素は null または player 規則を満たす文字列。
-- ---------------------------------------------------------------------
create function private.match_table_issues(p_matches jsonb, p_court_count int)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_max_matches constant int := 180;
  c_max_round constant int := 30;
  c_max_issues constant int := 50;
  c_slot_count constant int := 4;
  v_issues jsonb := '[]'::jsonb;
  v_element jsonb;
  v_index int;
  v_round int;
  v_court text;
  v_slot jsonb;
  v_position int;
  v_issue text;
  v_seen text[] := array[]::text[];
  v_rounds int[] := array[]::int[];
  v_max_round int := 0;
  v_probe int;
begin
  if p_matches is null or jsonb_typeof(p_matches) <> 'array' or jsonb_array_length(p_matches) = 0 then
    return jsonb_build_array(jsonb_build_object('field', 'matches', 'code', 'REQUIRED'));
  end if;
  if jsonb_array_length(p_matches) > c_max_matches then
    return jsonb_build_array(jsonb_build_object('field', 'matches', 'code', 'TOO_LONG',
      'params', jsonb_build_object('max', c_max_matches)));
  end if;

  for v_element, v_index in
    select e.item, (e.pos - 1)::int from jsonb_array_elements(p_matches) with ordinality as e(item, pos)
  loop
    exit when jsonb_array_length(v_issues) >= c_max_issues;
    if jsonb_typeof(v_element) <> 'object' then
      v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'INVALID_FORMAT',
        'params', jsonb_build_object('index', v_index));
      continue;
    end if;

    -- round: 1〜30 の整数
    v_round := null;
    if jsonb_typeof(v_element -> 'round') = 'number' and (v_element ->> 'round') ~ '^[0-9]{1,4}$' then
      v_round := (v_element ->> 'round')::int;
      if v_round not between 1 and c_max_round then
        v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'OUT_OF_RANGE',
          'params', jsonb_build_object('index', v_index, 'column', 'round'));
        v_round := null;
      end if;
    else
      v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'INVALID_FORMAT',
        'params', jsonb_build_object('index', v_index, 'column', 'round'));
    end if;

    -- court: A〜F かつ イベントのコート数以内
    v_court := null;
    if jsonb_typeof(v_element -> 'court') = 'string' and (v_element ->> 'court') ~ '^[A-F]$' then
      v_court := v_element ->> 'court';
      if ascii(v_court) > 64 + p_court_count then
        v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'OUT_OF_RANGE',
          'params', jsonb_build_object('index', v_index, 'column', 'court', 'courtCount', p_court_count));
        v_court := null;
      end if;
    else
      v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'INVALID_FORMAT',
        'params', jsonb_build_object('index', v_index, 'column', 'court'));
    end if;

    -- 同一ラウンドでの court 重複
    if v_round is not null and v_court is not null then
      if (v_round || ':' || v_court) = any (v_seen) then
        v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'DUPLICATE',
          'params', jsonb_build_object('index', v_index, 'round', v_round, 'court', v_court));
      else
        v_seen := v_seen || (v_round || ':' || v_court);
      end if;
      v_rounds := v_rounds || v_round;
      v_max_round := greatest(v_max_round, v_round);
    end if;

    -- slots: 長さ 4。要素は null（OPEN）または player 規則を満たす文字列
    if jsonb_typeof(v_element -> 'slots') = 'array' and jsonb_array_length(v_element -> 'slots') = c_slot_count then
      for v_position in 0..c_slot_count - 1 loop
        v_slot := v_element -> 'slots' -> v_position;
        if jsonb_typeof(v_slot) = 'string' then
          v_issue := private.name_issue(v_slot #>> '{}', 20, 'player');
          if v_issue is not null then
            v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', v_issue,
              'params', jsonb_build_object('index', v_index, 'column', 'slots', 'position', v_position));
          end if;
        elsif jsonb_typeof(v_slot) <> 'null' then
          v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'INVALID_FORMAT',
            'params', jsonb_build_object('index', v_index, 'column', 'slots', 'position', v_position));
        end if;
      end loop;
    else
      v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'INVALID_FORMAT',
        'params', jsonb_build_object('index', v_index, 'column', 'slots'));
    end if;
  end loop;

  -- ラウンドは 1 から最大ラウンドまで欠番なし（最初の欠番だけ報告する）
  if jsonb_array_length(v_issues) = 0 then
    for v_probe in 1..v_max_round loop
      if not (v_probe = any (v_rounds)) then
        v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'OUT_OF_RANGE',
          'params', jsonb_build_object('missingRound', v_probe));
        exit;
      end if;
    end loop;
  end if;

  -- 要素の途中で上限を超えた分は切り捨てる（巨大な応答を作らせない）
  if jsonb_array_length(v_issues) > c_max_issues then
    return (select jsonb_agg(i.item order by i.pos)
              from jsonb_array_elements(v_issues) with ordinality as i(item, pos)
             where i.pos <= c_max_issues);
  end if;
  return v_issues;
end;
$$;

comment on function private.match_table_issues(jsonb, int) is
  'admin_replace_match_table と同じ規則で p_matches を検証し、指摘（最大50件）を返す。0件は空配列。';

-- ---------------------------------------------------------------------
-- 2-0b. private.roster_names_of_matches: 検証済みの p_matches から、ラウンド→コート→位置の順に名前を走査し、
--   NULL（OPEN）を除き、完全一致で既出の名前を除いて、初出の順に並べた配列を返す。
--   クライアントの RosterExtractor.extract と同じ規則。順序は配列の位置でなく round・court・位置の値で決める。
-- ---------------------------------------------------------------------
create function private.roster_names_of_matches(p_matches jsonb)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(f.name order by f.ord), array[]::text[])
    from (
      select o.name, min(o.ord) as ord
        from (
          select s.name,
                 row_number() over (order by s.round, s.court, s.pos) as ord
            from (
              select (e.item ->> 'round')::int as round,
                     e.item ->> 'court' as court,
                     sl.pos,
                     case jsonb_typeof(sl.val) when 'string' then sl.val #>> '{}' end as name
                from jsonb_array_elements(p_matches) as e(item)
               cross join lateral jsonb_array_elements(e.item -> 'slots') with ordinality as sl(val, pos)
            ) s
           where s.name is not null
        ) o
       group by o.name
    ) f;
$$;

comment on function private.roster_names_of_matches(jsonb) is
  '試合表（検証済みの p_matches）から出場者を初出の順に重複なく集める（OPEN を除く）。RosterExtractor.extract と同じ規則。';

-- ---------------------------------------------------------------------
-- 2-1. admin_import_match_table: 試合表の検証・置換と、名簿の再作成を同一トランザクションで行う
--   p_roster が「指定なし」（引数の省略・SQL の NULL・JSON の null）: 試合表の全枠から名簿を作る。
--   p_roster を指定（取込の Undo。JSON の null 以外）: {members: [名前…], absent: [{name, from_round}…]} をそのまま名簿にする。
--   名簿は全体100名まで。先頭50名を team=1、51人目以降を team=2 に保存する（position は 0〜49）。
-- ---------------------------------------------------------------------
create function public.admin_import_match_table(
  p_pin text, p_event_id uuid, p_matches jsonb, p_roster jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_members constant int := 100;
  c_team_capacity constant int := 50;
  c_max_issues constant int := 50;
  v_pin jsonb;
  v_event public.events%rowtype;
  v_issues jsonb;
  v_members text[];
  v_absent jsonb := '[]'::jsonb;
  v_member jsonb;
  v_absent_item jsonb;
  v_index int;
  v_issue text;
  v_names text[] := array[]::text[];
  v_absent_names text[] := array[]::text[];
  v_name text;
  v_valid boolean;
  v_max_round int;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- 試合表の検証（失敗しても何も書かない）
  v_issues := private.match_table_issues(p_matches, v_event.court_count);
  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  v_issues := '[]'::jsonb;
  if p_roster is null or jsonb_typeof(p_roster) = 'null' then
    -- 指定なし: 試合表から名簿を作る
    v_members := private.roster_names_of_matches(p_matches);
    if coalesce(array_length(v_members, 1), 0) > c_max_members then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
        jsonb_build_object('field', 'roster', 'code', 'TOO_LONG',
          'params', jsonb_build_object('max', c_max_members, 'count', array_length(v_members, 1)))));
    end if;
  else
    -- 指定あり: 形式を検証する（空の members も指定扱い）
    if jsonb_typeof(p_roster) <> 'object'
       or coalesce(jsonb_typeof(p_roster -> 'members'), '') <> 'array'
       or coalesce(jsonb_typeof(p_roster -> 'absent'), 'null') not in ('array', 'null') then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
        jsonb_build_object('field', 'roster', 'code', 'INVALID_FORMAT')));
    end if;
    -- 人数超過は名前を1件ずつ検証しない（巨大な入力で処理を重くさせない）
    if jsonb_array_length(p_roster -> 'members') > c_max_members then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
        jsonb_build_object('field', 'roster', 'code', 'TOO_LONG',
          'params', jsonb_build_object('max', c_max_members, 'count', jsonb_array_length(p_roster -> 'members')))));
    end if;
    -- plpgsql の IF は最初の THEN で式を終えるため、CASE 式は括弧で囲む
    if (case when jsonb_typeof(p_roster -> 'absent') = 'array'
             then jsonb_array_length(p_roster -> 'absent') > c_max_members else false end) then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
        jsonb_build_object('field', 'roster', 'code', 'INVALID_FORMAT')));
    end if;

    for v_member, v_index in
      select m.item, (m.pos - 1)::int from jsonb_array_elements(p_roster -> 'members') with ordinality as m(item, pos)
    loop
      if jsonb_typeof(v_member) <> 'string' then
        v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'INVALID_FORMAT',
          'params', jsonb_build_object('index', v_index));
        continue;
      end if;
      v_name := v_member #>> '{}';
      v_issue := private.name_issue(v_name, 20, 'player');
      if v_issue is not null then
        v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', v_issue,
          'params', jsonb_build_object('index', v_index));
      elsif v_name = any (v_names) then
        v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'DUPLICATE',
          'params', jsonb_build_object('name', v_name));
      else
        v_names := v_names || v_name;
      end if;
      exit when jsonb_array_length(v_issues) >= c_max_issues;
    end loop;

    if jsonb_typeof(p_roster -> 'absent') = 'array' then
      for v_absent_item in select a.item from jsonb_array_elements(p_roster -> 'absent') as a(item) loop
        exit when jsonb_array_length(v_issues) >= c_max_issues;
        -- CASE は上から順に評価するため、数値への変換は形式の確認の後にだけ行われる
        v_valid := case
          when jsonb_typeof(v_absent_item) is distinct from 'object' then false
          when jsonb_typeof(v_absent_item -> 'name') is distinct from 'string' then false
          when jsonb_typeof(v_absent_item -> 'from_round') is distinct from 'number' then false
          when (v_absent_item ->> 'from_round') !~ '^[0-9]{1,4}$' then false
          when (v_absent_item ->> 'from_round')::int not between 1 and 30 then false
          when not ((v_absent_item ->> 'name') = any (v_names)) then false
          else true
        end;
        if not v_valid then
          v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'INVALID_FORMAT');
        elsif (v_absent_item ->> 'name') = any (v_absent_names) then
          v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'DUPLICATE',
            'params', jsonb_build_object('name', v_absent_item ->> 'name'));
        else
          v_absent_names := v_absent_names || (v_absent_item ->> 'name');
          v_absent := v_absent || jsonb_build_object('name', v_absent_item ->> 'name',
                                                     'from_round', (v_absent_item ->> 'from_round')::int);
        end if;
      end loop;
    end if;

    if jsonb_array_length(v_issues) > 0 then
      return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
    end if;
    v_members := v_names;
  end if;

  -- 書き込み（同一トランザクション）: 試合表 → イベントの集計 → 名簿
  delete from public.matches where event_id = p_event_id;
  insert into public.matches (event_id, round, court, slot_p1a, slot_p1b, slot_p2a, slot_p2b)
    select p_event_id,
           (e ->> 'round')::smallint,
           e ->> 'court',
           case jsonb_typeof(e -> 'slots' -> 0) when 'string' then e -> 'slots' ->> 0 end,
           case jsonb_typeof(e -> 'slots' -> 1) when 'string' then e -> 'slots' ->> 1 end,
           case jsonb_typeof(e -> 'slots' -> 2) when 'string' then e -> 'slots' ->> 2 end,
           case jsonb_typeof(e -> 'slots' -> 3) when 'string' then e -> 'slots' ->> 3 end
      from jsonb_array_elements(p_matches) as e;

  select max((e ->> 'round')::int) into v_max_round from jsonb_array_elements(p_matches) as e;
  -- 現在ラウンドが新しい最大ラウンドを超える場合は「未開始（0）」に戻す
  update public.events
     set round_count = v_max_round,
         current_round = case when current_round > v_max_round then 0 else current_round end
   where id = p_event_id;

  delete from public.roster_members where event_id = p_event_id;
  insert into public.roster_members (event_id, team, position, name, absent_from_round)
    select p_event_id,
           (1 + (t.o - 1) / c_team_capacity)::smallint,
           ((t.o - 1) % c_team_capacity)::smallint,
           t.n,
           (select (a.item ->> 'from_round')::smallint
              from jsonb_array_elements(v_absent) as a(item)
             where a.item ->> 'name' = t.n)
      from unnest(coalesce(v_members, array[]::text[])) with ordinality as t(n, o);

  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'round_count', v_max_round,
    'current_round_reset', v_event.current_round > v_max_round,
    'roster_count', coalesce(array_length(v_members, 1), 0));
end;
$$;

-- ---------------------------------------------------------------------
-- 2-2. admin_open_slot_from_round: 起点の枠の名前を、そのラウンド以降の同名の枠すべてで OPEN にし、欠席者を記録する
--   起点がすでに OPEN なら何も書かず（revision も進めない）成功を返す。
--   戻り: {ok, name, slots:[{round, court, position}…（起点を含む。昇順）], previous_absent_from_round}。slots は Undo の元データ。
--   欠席の開始ラウンドは least(coalesce(更新前の値, p_round), p_round)（すでに欠席記録があれば小さい方を保つ）。
-- ---------------------------------------------------------------------
create function public.admin_open_slot_from_round(
  p_pin text, p_event_id uuid, p_round int, p_court text, p_position int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
  v_match public.matches%rowtype;
  v_name text;
  v_previous smallint;
  v_slots jsonb;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_position is null or p_position not between 0 and 3 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
      jsonb_build_object('field', 'position', 'code', 'OUT_OF_RANGE', 'params', jsonb_build_object('min', 0, 'max', 3))));
  end if;

  select * into v_match from public.matches
   where event_id = p_event_id and round = p_round and court = p_court;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_name := case p_position
    when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
    when 2 then v_match.slot_p2a else v_match.slot_p2b end;
  if v_name is null then
    return jsonb_build_object('ok', true, 'name', null, 'slots', '[]'::jsonb, 'previous_absent_from_round', null);
  end if;

  -- 名簿に無い名前（旧名簿）なら行が無く、v_previous は NULL のまま
  select r.absent_from_round into v_previous
    from public.roster_members r where r.event_id = p_event_id and r.name = v_name;

  -- 変更する枠（起点を含む。起点のラウンド以降で、名前が v_name と等しい枠だけ）を、更新の前に集める
  select coalesce(jsonb_agg(jsonb_build_object('round', c.round, 'court', c.court, 'position', c.pos)
                            order by c.round, c.court, c.pos), '[]'::jsonb)
    into v_slots
    from (
      select m.round, m.court, s.pos
        from public.matches m
       cross join lateral (values (0, m.slot_p1a), (1, m.slot_p1b), (2, m.slot_p2a), (3, m.slot_p2b)) as s(pos, slot_name)
       where m.event_id = p_event_id and m.round >= p_round and s.slot_name = v_name
    ) c;

  update public.matches m
     set slot_p1a = case when m.slot_p1a = v_name then null else m.slot_p1a end,
         slot_p1b = case when m.slot_p1b = v_name then null else m.slot_p1b end,
         slot_p2a = case when m.slot_p2a = v_name then null else m.slot_p2a end,
         slot_p2b = case when m.slot_p2b = v_name then null else m.slot_p2b end
   where m.event_id = p_event_id and m.round >= p_round
     and v_name in (m.slot_p1a, m.slot_p1b, m.slot_p2a, m.slot_p2b);

  update public.roster_members r
     set absent_from_round = least(coalesce(v_previous::int, p_round), p_round)::smallint
   where r.event_id = p_event_id and r.name = v_name;

  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'name', v_name, 'slots', v_slots, 'previous_absent_from_round', v_previous);
end;
$$;

-- ---------------------------------------------------------------------
-- 2-3. admin_restore_open_slots: OPEN 伝播の取り消し（枠の名前と欠席者の記録を戻す）
--   p_slots の各枠: OPEN なら p_name に戻す（restored）／すでに p_name なら restored に数える（冪等）／別の名前が入っている・
--   試合が無いなら変更せず skipped に数える。名簿の absent_from_round を p_previous_absent_from_round に戻す（NULL なら記録を消す）。
-- ---------------------------------------------------------------------
create function public.admin_restore_open_slots(
  p_pin text, p_event_id uuid, p_name text, p_slots jsonb, p_previous_absent_from_round int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_slots constant int := 720;
  c_max_issues constant int := 50;
  v_pin jsonb;
  v_issues jsonb := '[]'::jsonb;
  v_issue text;
  v_item jsonb;
  v_index int;
  v_valid boolean;
  v_round int;
  v_court text;
  v_position int;
  v_match public.matches%rowtype;
  v_current text;
  v_restored int := 0;
  v_skipped int := 0;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- 引数の検証
  v_issue := private.name_issue(p_name, 20, 'player');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'name', 'code', v_issue);
  end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' then
    v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'INVALID_FORMAT');
  elsif jsonb_array_length(p_slots) > c_max_slots then
    v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'TOO_LONG',
      'params', jsonb_build_object('max', c_max_slots));
  else
    for v_item, v_index in
      select s.item, (s.pos - 1)::int from jsonb_array_elements(p_slots) with ordinality as s(item, pos)
    loop
      exit when jsonb_array_length(v_issues) >= c_max_issues;
      -- CASE は上から順に評価するため、数値への変換は形式の確認の後にだけ行われる
      v_valid := case
        when jsonb_typeof(v_item) is distinct from 'object' then false
        when jsonb_typeof(v_item -> 'round') is distinct from 'number' then false
        when (v_item ->> 'round') !~ '^[0-9]{1,4}$' then false
        when (v_item ->> 'round')::int not between 1 and 30 then false
        when jsonb_typeof(v_item -> 'court') is distinct from 'string' then false
        when (v_item ->> 'court') !~ '^[A-F]$' then false
        when jsonb_typeof(v_item -> 'position') is distinct from 'number' then false
        when (v_item ->> 'position') !~ '^[0-3]$' then false
        else true
      end;
      if not v_valid then
        v_issues := v_issues || jsonb_build_object('field', 'slots', 'code', 'INVALID_FORMAT',
          'params', jsonb_build_object('index', v_index));
      end if;
    end loop;
  end if;
  if p_previous_absent_from_round is not null and p_previous_absent_from_round not between 1 and 30 then
    v_issues := v_issues || jsonb_build_object('field', 'previousAbsentFromRound', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 1, 'max', 30));
  end if;
  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  -- 枠ごとに戻す（OPEN の枠だけ。他の操作で埋まった枠は上書きしない）
  for v_item in select s.item from jsonb_array_elements(p_slots) as s(item) loop
    v_round := (v_item ->> 'round')::int;
    v_court := v_item ->> 'court';
    v_position := (v_item ->> 'position')::int;
    select * into v_match from public.matches
     where event_id = p_event_id and round = v_round and court = v_court for update;
    if not found then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_current := case v_position
      when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
      when 2 then v_match.slot_p2a else v_match.slot_p2b end;
    if v_current is null then
      update public.matches
         set slot_p1a = case when v_position = 0 then p_name else slot_p1a end,
             slot_p1b = case when v_position = 1 then p_name else slot_p1b end,
             slot_p2a = case when v_position = 2 then p_name else slot_p2a end,
             slot_p2b = case when v_position = 3 then p_name else slot_p2b end
       where event_id = p_event_id and round = v_round and court = v_court;
      v_restored := v_restored + 1;
    elsif v_current = p_name then
      v_restored := v_restored + 1;
    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  update public.roster_members
     set absent_from_round = p_previous_absent_from_round::smallint
   where event_id = p_event_id and name = p_name;

  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'restored_count', v_restored, 'skipped_count', v_skipped);
end;
$$;

-- ---------------------------------------------------------------------
-- 2-4. admin_assign_rest_player の再定義（引数・戻りは同じ）
--   変更は欠席者の判定1か所のみ: roster_members の p_name の absent_from_round が p_round 以下（そのラウンドで欠席）なら NOT_REST_PLAYER。
--   その他（SLOT_NOT_OPEN・冪等の「すでに同じ名前なら成功」・検証・NOT_FOUND）は 20261201100400 の定義と同じ。
-- ---------------------------------------------------------------------
create or replace function public.admin_assign_rest_player(
  p_pin text, p_event_id uuid, p_round int, p_court text, p_position int, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
  v_issue text;
  v_match public.matches%rowtype;
  v_current text;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_position is null or p_position not between 0 and 3 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
      jsonb_build_object('field', 'position', 'code', 'OUT_OF_RANGE', 'params', jsonb_build_object('min', 0, 'max', 3))));
  end if;
  v_issue := private.name_issue(p_name, 20, 'player');
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'name', 'code', v_issue)));
  end if;

  select * into v_match from public.matches
   where event_id = p_event_id and round = p_round and court = p_court for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_current := case p_position
    when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
    when 2 then v_match.slot_p2a else v_match.slot_p2b end;
  if v_current = p_name then
    return jsonb_build_object('ok', true);
  end if;
  if v_current is not null then
    return jsonb_build_object('ok', false, 'code', 'SLOT_NOT_OPEN');
  end if;

  if not exists (select 1 from public.roster_members r where r.event_id = p_event_id and r.name = p_name)
     or exists (select 1 from public.roster_members r
                 where r.event_id = p_event_id and r.name = p_name
                   and r.absent_from_round is not null and r.absent_from_round <= p_round)
     or exists (select 1 from public.matches m
                 where m.event_id = p_event_id and m.round = p_round
                   and p_name in (m.slot_p1a, m.slot_p1b, m.slot_p2a, m.slot_p2b)) then
    return jsonb_build_object('ok', false, 'code', 'NOT_REST_PLAYER');
  end if;

  update public.matches
     set slot_p1a = case when p_position = 0 then p_name else slot_p1a end,
         slot_p1b = case when p_position = 1 then p_name else slot_p1b end,
         slot_p2a = case when p_position = 2 then p_name else slot_p2a end,
         slot_p2b = case when p_position = 3 then p_name else slot_p2b end
   where event_id = p_event_id and round = p_round and court = p_court;
  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 2-5. 実行権限: 新RPC3本は PUBLIC から外し anon・authenticated にだけ付与する。
--   admin_assign_rest_player・get_snapshot は create or replace で権限が保たれるが、漏れを防ぐため明示する。
--   private の補助関数には anon・authenticated・PUBLIC のいずれにも付与しない（API非公開）。
-- ---------------------------------------------------------------------
revoke all on function private.match_table_issues(jsonb, int) from public, anon, authenticated;
revoke all on function private.roster_names_of_matches(jsonb) from public, anon, authenticated;

revoke all on function public.admin_import_match_table(text, uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.admin_open_slot_from_round(text, uuid, int, text, int) from public, anon, authenticated;
revoke all on function public.admin_restore_open_slots(text, uuid, text, jsonb, int) from public, anon, authenticated;
revoke all on function public.admin_assign_rest_player(text, uuid, int, text, int, text) from public, anon, authenticated;
revoke all on function public.get_snapshot(uuid) from public, anon, authenticated;

grant execute on function public.admin_import_match_table(text, uuid, jsonb, jsonb) to anon, authenticated;
grant execute on function public.admin_open_slot_from_round(text, uuid, int, text, int) to anon, authenticated;
grant execute on function public.admin_restore_open_slots(text, uuid, text, jsonb, int) to anon, authenticated;
grant execute on function public.admin_assign_rest_player(text, uuid, int, text, int, text) to anon, authenticated;
grant execute on function public.get_snapshot(uuid) to anon, authenticated;
