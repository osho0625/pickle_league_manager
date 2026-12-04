-- マイグレーション9: rpc_rename_member
-- 設計: changes/202612042124-rename-member-propagation/delta-design-db-rpc.md 1〜2、delta-infra-interface.md
-- 内容: 補助関数1本（private.rewrite_roster）、新RPC2本（admin_rename_member・admin_restore_rename_member）、実行権限。
-- 規約（既存の admin_* と同じ）: SECURITY DEFINER＋search_path=''、先頭で private.check_pin、PIN の次にイベント行をロック、
--       期待される失敗は例外でなく {"ok": false, "code": ...}、1 RPC = 1 トランザクション、書き込み後 touch_event(…, true)。
-- 重要: plpgsql は失敗を return で返しても、それまでの書き込みはコミットされる。書き込みの前にすべての失敗判定を終える。
-- 注意: 既存マイグレーション・既存RPC（admin_rename_slot ほか）・get_snapshot は編集しない（旧フロント互換のため残す）。
-- 注意: ダウンマイグレーションは作らない（新しい関数を残して使わないことがロールバック）。

-- ---------------------------------------------------------------------
-- 1. private.rewrite_roster: 名簿の並び（[{name, absent_from_round}…]）を受け取り、名簿を全削除→並びどおりに再挿入する。
--   team = 1 + i/50・position = i%50（i は0始まり）。呼び出し側が「名前は一意・100名以内」を保証する。
--   UPDATE で1つずつずらさず再挿入するのは、主キー (event_id, team, position) が遅延できず、1文の UPDATE では
--   行の処理順によって一時的な重複で失敗しうるため（admin_import_match_table と同じ方法）。
-- ---------------------------------------------------------------------
create function private.rewrite_roster(p_event_id uuid, p_members jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  c_team_capacity constant int := 50;
begin
  delete from public.roster_members where event_id = p_event_id;
  insert into public.roster_members (event_id, team, position, name, absent_from_round)
    select p_event_id,
           (1 + (m.o - 1) / c_team_capacity)::smallint,
           ((m.o - 1) % c_team_capacity)::smallint,
           m.item ->> 'name',
           case jsonb_typeof(m.item -> 'absent_from_round')
             when 'number' then (m.item ->> 'absent_from_round')::smallint
           end
      from jsonb_array_elements(p_members) with ordinality as m(item, o);
end;
$$;

comment on function private.rewrite_roster(uuid, jsonb) is
  '名簿を全削除し、渡された並びどおりに再挿入する（team = 1 + i/50、position = i%50）。名前の一意・100名以内は呼び出し側が保証する。';

-- ---------------------------------------------------------------------
-- 2. admin_rename_member（W14）: 範囲指定の名前変更（枠・名簿・欠席の記録を1トランザクションで）
--   p_scope: 'SLOT'＝起点の1枠／'FROM_ROUND'＝起点のラウンド以降の旧名の枠／'ALL'＝すべてのラウンドの旧名の枠。
--   判定順: PIN → イベント不存在 → scope → 位置 → 名前 → 試合なし → 変更なし → 重複・欠席（FROM_ROUND・ALL のみ）→ 名簿の上限 → 書き込み。
--   旧名は起点の枠の現在の名前（DB の現在値が正）。起点が OPEN（他端末が先に OPEN にした競合）なら範囲に関わらず 'SLOT' として扱う。
--   名簿が空のときは追加・除外・欠席の記録をしない（空の名簿＝「未登録」の扱いを壊さないため）。
-- ---------------------------------------------------------------------
create function public.admin_rename_member(
  p_pin text, p_event_id uuid, p_round int, p_court text, p_position int, p_name text, p_scope text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_members constant int := 100;
  v_pin jsonb;
  v_issue text;
  v_match public.matches%rowtype;
  v_old text;
  v_scope text;
  v_slots jsonb;
  v_rounds int[];
  v_conflict_rounds jsonb;
  v_absent_from smallint;
  v_members jsonb;
  v_new_members jsonb;
  v_count int;
  v_old_index int;
  v_previous smallint;
  v_add boolean := false;
  v_remove boolean := false;
  v_record_absent boolean := false;
  v_item jsonb;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  if p_scope is null or p_scope not in ('SLOT', 'FROM_ROUND', 'ALL') then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', jsonb_build_array(
      jsonb_build_object('field', 'scope', 'code', 'INVALID_FORMAT')));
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
   where event_id = p_event_id and round = p_round and court = p_court;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_old := case p_position
    when 0 then v_match.slot_p1a when 1 then v_match.slot_p1b
    when 2 then v_match.slot_p2a else v_match.slot_p2b end;

  -- 変更なし（再送・他端末が先に同じ変更を済ませた）: 何も書かず revision も進めない
  if v_old = p_name then
    return jsonb_build_object('ok', true, 'name', null, 'new_name', p_name, 'scope', p_scope, 'slots', '[]'::jsonb,
      'previous_absent_from_round', null, 'roster_added', false, 'roster_removed_index', null, 'absent_recorded', false);
  end if;

  v_scope := case when v_old is null then 'SLOT' else p_scope end;

  -- 変更する枠（起点を含む。ラウンド・コート・位置の昇順）を、更新の前に集める（取り消しの元データ）
  select coalesce(jsonb_agg(jsonb_build_object('round', c.round, 'court', c.court, 'position', c.pos)
                            order by c.round, c.court, c.pos), '[]'::jsonb)
    into v_slots
    from (
      select m.round, m.court, s.pos
        from public.matches m
       cross join lateral (values (0, m.slot_p1a), (1, m.slot_p1b), (2, m.slot_p2a), (3, m.slot_p2b)) as s(pos, slot_name)
       where m.event_id = p_event_id
         and case v_scope
               when 'SLOT' then m.round = p_round and m.court = p_court and s.pos = p_position
               when 'FROM_ROUND' then m.round >= p_round and s.slot_name = v_old
               else s.slot_name = v_old
             end
    ) c;

  select coalesce(array_agg(distinct (e.item ->> 'round')::int order by (e.item ->> 'round')::int), array[]::int[])
    into v_rounds
    from jsonb_array_elements(v_slots) as e(item);

  -- 衝突判定（FROM_ROUND・ALL のみ。SLOT は従来どおり警告のみで保存する）。「対象のラウンド」＝変更する枠のあるラウンド
  if v_scope in ('FROM_ROUND', 'ALL') then
    -- 1. 新しい名前が、対象のラウンドの「変更する枠以外」にいる
    select coalesce(jsonb_agg(r.round order by r.round), '[]'::jsonb)
      into v_conflict_rounds
      from (
        select distinct m.round
          from public.matches m
         cross join lateral (values (0, m.slot_p1a), (1, m.slot_p1b), (2, m.slot_p2a), (3, m.slot_p2b)) as s(pos, slot_name)
         where m.event_id = p_event_id
           and m.round = any (v_rounds)
           and s.slot_name = p_name
           and not exists (
             select 1 from jsonb_array_elements(v_slots) as e(item)
              where (e.item ->> 'round')::int = m.round
                and e.item ->> 'court' = m.court
                and (e.item ->> 'position')::int = s.pos)
      ) r;
    if jsonb_array_length(v_conflict_rounds) > 0 then
      return jsonb_build_object('ok', false, 'code', 'NAME_ALREADY_IN_ROUND', 'name', p_name, 'rounds', v_conflict_rounds);
    end if;

    -- 2. 新しい名前が名簿にあり、対象のラウンドで欠席（absent_from_round が対象のラウンド以下）
    select r.absent_from_round into v_absent_from
      from public.roster_members r where r.event_id = p_event_id and r.name = p_name;
    if v_absent_from is not null then
      select coalesce(jsonb_agg(t.round order by t.round), '[]'::jsonb)
        into v_conflict_rounds
        from unnest(v_rounds) as t(round)
       where t.round >= v_absent_from;
      if jsonb_array_length(v_conflict_rounds) > 0 then
        return jsonb_build_object('ok', false, 'code', 'NAME_ABSENT_IN_ROUND', 'name', p_name, 'rounds', v_conflict_rounds);
      end if;
    end if;
  end if;

  -- 名簿の計画。現在の名簿を team 昇順→position 昇順に並べる（0始まりの通し番号 i）。空の名簿には何もしない
  select coalesce(jsonb_agg(jsonb_build_object('name', r.name, 'absent_from_round', r.absent_from_round)
                            order by r.team, r.position), '[]'::jsonb)
    into v_members
    from public.roster_members r where r.event_id = p_event_id;
  v_count := jsonb_array_length(v_members);

  if v_count > 0 then
    select (m.o - 1)::int, case jsonb_typeof(m.item -> 'absent_from_round')
                             when 'number' then (m.item ->> 'absent_from_round')::smallint end
      into v_old_index, v_previous
      from jsonb_array_elements(v_members) with ordinality as m(item, o)
     where v_old is not null and m.item ->> 'name' = v_old;

    v_add := not exists (select 1 from jsonb_array_elements(v_members) as m(item) where m.item ->> 'name' = p_name);
    v_remove := v_scope = 'ALL' and v_old_index is not null;
    v_record_absent := v_scope = 'FROM_ROUND' and v_old_index is not null;

    -- 除外後の人数 + 追加の人数 > 100（書き込み前。試合表も名簿も変えない）
    if v_count - (case when v_remove then 1 else 0 end) + (case when v_add then 1 else 0 end) > c_max_members then
      return jsonb_build_object('ok', false, 'code', 'ROSTER_FULL', 'max', c_max_members);
    end if;
  end if;

  -- 書き込み（ここから失敗を返さない）: (a) 試合表の該当の枠を更新
  for v_item in select e.item from jsonb_array_elements(v_slots) as e(item) loop
    update public.matches
       set slot_p1a = case when (v_item ->> 'position')::int = 0 then p_name else slot_p1a end,
           slot_p1b = case when (v_item ->> 'position')::int = 1 then p_name else slot_p1b end,
           slot_p2a = case when (v_item ->> 'position')::int = 2 then p_name else slot_p2a end,
           slot_p2b = case when (v_item ->> 'position')::int = 3 then p_name else slot_p2b end
     where event_id = p_event_id
       and round = (v_item ->> 'round')::int
       and court = v_item ->> 'court';
  end loop;

  -- (b) 名簿に変更があるとき（追加・除外・欠席の記録）、計画した並びで再配置する
  if v_add or v_remove or v_record_absent then
    select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'absent_from_round', x.absent) order by x.ord), '[]'::jsonb)
      into v_new_members
      from (
        select m.item ->> 'name' as name,
               case
                 when v_record_absent and m.item ->> 'name' = v_old
                   then least(coalesce(v_previous::int, p_round), p_round)
                 when jsonb_typeof(m.item -> 'absent_from_round') = 'number'
                   then (m.item ->> 'absent_from_round')::int
               end as absent,
               m.o as ord
          from jsonb_array_elements(v_members) with ordinality as m(item, o)
         where not (v_remove and m.item ->> 'name' = v_old)
        union all
        select p_name, null::int, (v_count + 1)::bigint
         where v_add
      ) x;
    perform private.rewrite_roster(p_event_id, v_new_members);
  end if;

  -- (c) 更新の通知
  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'name', v_old, 'new_name', p_name, 'scope', v_scope, 'slots', v_slots,
    'previous_absent_from_round', v_previous,
    'roster_added', v_add,
    'roster_removed_index', case when v_remove then v_old_index end,
    'absent_recorded', v_record_absent);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. admin_restore_rename_member（W15）: 名前変更の取り消し（枠・名簿・欠席の記録を戻す）
--   枠: p_slots の各枠が p_new_name なら p_old_name へ戻す（restored）／すでに p_old_name なら restored（冪等）／それ以外は変更せず skipped。
--   名簿（枠の戻しの後。並びを作って最後に1回だけ再配置）:
--     1. p_roster_added が真で、p_new_name が名簿にあり、全試合のどの枠にも p_new_name が残っていなければ、名簿から外す。
--     2. p_roster_removed_index が NULL でなく、p_old_name が名簿に無ければ、min(p_roster_removed_index, その時点の人数) の位置へ挿入する
--        （欠席の記録は p_previous_absent_from_round）。その時点で100名なら挿入せず roster_restored = false（取り消しは失敗にしない）。
--     3. p_scope = 'FROM_ROUND' で p_roster_removed_index が NULL かつ p_old_name が名簿にあれば、欠席の記録を p_previous_absent_from_round に戻す。
-- ---------------------------------------------------------------------
create function public.admin_restore_rename_member(
  p_pin text, p_event_id uuid, p_old_name text, p_new_name text, p_slots jsonb, p_scope text,
  p_previous_absent_from_round int, p_roster_added boolean, p_roster_removed_index int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_slots constant int := 720;
  c_max_issues constant int := 50;
  c_max_members constant int := 100;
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
  v_members jsonb;
  v_count int;
  v_at int;
  v_changed boolean := false;
  v_roster_restored boolean := true;
  v_old_in_roster boolean;
  v_old_absent smallint;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- 引数の検証（書き込みの前に終える）
  v_issue := private.name_issue(p_old_name, 20, 'player');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'oldName', 'code', v_issue);
  end if;
  v_issue := private.name_issue(p_new_name, 20, 'player');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'newName', 'code', v_issue);
  elsif p_old_name = p_new_name then
    v_issues := v_issues || jsonb_build_object('field', 'newName', 'code', 'DUPLICATE');
  end if;
  if p_scope is null or p_scope not in ('SLOT', 'FROM_ROUND', 'ALL') then
    v_issues := v_issues || jsonb_build_object('field', 'scope', 'code', 'INVALID_FORMAT');
  end if;
  if p_roster_added is null then
    v_issues := v_issues || jsonb_build_object('field', 'rosterAdded', 'code', 'INVALID_FORMAT');
  end if;
  if p_previous_absent_from_round is not null and p_previous_absent_from_round not between 1 and 30 then
    v_issues := v_issues || jsonb_build_object('field', 'previousAbsentFromRound', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 1, 'max', 30));
  end if;
  if p_roster_removed_index is not null and p_roster_removed_index not between 0 and c_max_members - 1 then
    v_issues := v_issues || jsonb_build_object('field', 'rosterRemovedIndex', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 0, 'max', c_max_members - 1));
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
  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  -- 枠の戻し（p_new_name の枠だけ。他の操作で別の名前に変わった枠は上書きしない）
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
    if v_current = p_new_name then
      update public.matches
         set slot_p1a = case when v_position = 0 then p_old_name else slot_p1a end,
             slot_p1b = case when v_position = 1 then p_old_name else slot_p1b end,
             slot_p2a = case when v_position = 2 then p_old_name else slot_p2a end,
             slot_p2b = case when v_position = 3 then p_old_name else slot_p2b end
       where event_id = p_event_id and round = v_round and court = v_court;
      v_restored := v_restored + 1;
    elsif v_current = p_old_name then
      v_restored := v_restored + 1;
    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  -- 名簿の戻し: 現在の名簿を team 昇順→position 昇順に並べ、1つの並びを作って最後に1回だけ再配置する
  select coalesce(jsonb_agg(jsonb_build_object('name', r.name, 'absent_from_round', r.absent_from_round)
                            order by r.team, r.position), '[]'::jsonb)
    into v_members
    from public.roster_members r where r.event_id = p_event_id;

  -- 1. 追加した新しい名前を名簿から外す（別の操作で使い始めていたら外さない）
  if p_roster_added
     and exists (select 1 from jsonb_array_elements(v_members) as m(item) where m.item ->> 'name' = p_new_name)
     and not exists (select 1 from public.matches mt
                      where mt.event_id = p_event_id
                        and p_new_name in (mt.slot_p1a, mt.slot_p1b, mt.slot_p2a, mt.slot_p2b)) then
    select coalesce(jsonb_agg(m.item order by m.o), '[]'::jsonb)
      into v_members
      from jsonb_array_elements(v_members) with ordinality as m(item, o)
     where m.item ->> 'name' <> p_new_name;
    v_changed := true;
  end if;

  v_old_in_roster := exists (select 1 from jsonb_array_elements(v_members) as m(item) where m.item ->> 'name' = p_old_name);

  -- 2. 除外していた旧名を元の位置へ戻す（すでに名簿にあれば何もしない）
  if p_roster_removed_index is not null and not v_old_in_roster then
    v_count := jsonb_array_length(v_members);
    if v_count >= c_max_members then
      v_roster_restored := false;
    else
      v_at := least(p_roster_removed_index, v_count);
      select coalesce(jsonb_agg(x.item order by x.ord), '[]'::jsonb)
        into v_members
        from (
          select m.item, m.o * 2 as ord from jsonb_array_elements(v_members) with ordinality as m(item, o)
          union all
          select jsonb_build_object('name', p_old_name, 'absent_from_round', p_previous_absent_from_round),
                 (v_at * 2 + 1)::bigint
        ) x;
      v_changed := true;
    end if;
  -- 3. FROM_ROUND の欠席の記録を戻す（NULL なら記録を消す）
  elsif p_scope = 'FROM_ROUND' and p_roster_removed_index is null and v_old_in_roster then
    select case jsonb_typeof(m.item -> 'absent_from_round')
             when 'number' then (m.item ->> 'absent_from_round')::smallint end
      into v_old_absent
      from jsonb_array_elements(v_members) as m(item) where m.item ->> 'name' = p_old_name;
    if v_old_absent is distinct from p_previous_absent_from_round::smallint then
      select coalesce(jsonb_agg(
               case when m.item ->> 'name' = p_old_name
                    then jsonb_build_object('name', p_old_name, 'absent_from_round', p_previous_absent_from_round)
                    else m.item end
               order by m.o), '[]'::jsonb)
        into v_members
        from jsonb_array_elements(v_members) with ordinality as m(item, o);
      v_changed := true;
    end if;
  end if;

  -- 4. 並びに変更があったときだけ再配置する
  if v_changed then
    perform private.rewrite_roster(p_event_id, v_members);
  end if;

  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'restored_count', v_restored, 'skipped_count', v_skipped,
    'roster_restored', v_roster_restored);
end;
$$;

-- ---------------------------------------------------------------------
-- 4. 実行権限: 新RPC2本は PUBLIC から外し anon・authenticated にだけ付与する。
--   private.rewrite_roster には anon・authenticated・PUBLIC のいずれにも付与しない（API非公開）。
-- ---------------------------------------------------------------------
revoke all on function private.rewrite_roster(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.admin_rename_member(text, uuid, int, text, int, text, text) from public, anon, authenticated;
revoke all on function public.admin_restore_rename_member(text, uuid, text, text, jsonb, text, int, boolean, int) from public, anon, authenticated;

grant execute on function public.admin_rename_member(text, uuid, int, text, int, text, text) to anon, authenticated;
grant execute on function public.admin_restore_rename_member(text, uuid, text, text, jsonb, text, int, boolean, int) to anon, authenticated;
