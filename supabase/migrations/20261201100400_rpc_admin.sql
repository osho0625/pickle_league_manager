-- マイグレーション5: rpc_admin
-- 設計: function-spec-supabase-schema-and-rpc.md 6〜15・共通規約、infra-interface-design.md 1.1〜1.4
-- 共通規約（全 admin_* 関数）:
--   - SECURITY DEFINER（RLS を迂回して書き込む）＋ search_path=''（参照は public. / private. / extensions. を明示）。
--   - 先頭で private.check_pin(p_pin) を呼び、NULL でなければその値をそのまま返す（以降を実行しない）。
--   - 戻りは jsonb のエンベロープ。成功 {"ok": true, ...}、期待される失敗 {"ok": false, "code": ...}。
--     期待される失敗では例外を使わない（例外だと PIN 失敗回数の記録が巻き戻り、総当たり対策が無効になるため）。
--   - verify_pin と create_event 以外は、PIN 検証の後に対象イベント行を FOR UPDATE で取得して直列化する
--     （常に「PIN行 → イベント行」の順でロックしデッドロックを避ける）。
--   - 1 RPC = 1 トランザクション。途中で失敗すれば何も書き込まない。再送しても結果が変わらない（冪等）。
-- 実行権限: PUBLIC から外し、anon・authenticated にだけ付与する（末尾）。

-- ---------------------------------------------------------------------
-- 6. admin_verify_pin: PIN を検証する（ログイン）
-- ---------------------------------------------------------------------
create function public.admin_verify_pin(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 7. admin_create_event: イベントを作成する（同じ event_id の再送は何もせず成功）
--    現在イベントは変更しない。既定値はテーブル定義（チーム名・19:25・8分・6面・ラウンド0・revision=1）。
-- ---------------------------------------------------------------------
create function public.admin_create_event(p_pin text, p_event_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
  v_issue text;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  if p_event_id is null then
    raise exception 'p_event_id は必須です' using errcode = '22004';
  end if;
  v_issue := private.name_issue(p_name, 40, 'event');
  if v_issue is not null then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'eventName', 'code', v_issue)));
  end if;

  insert into public.events (id, name) values (p_event_id, p_name)
  on conflict (id) do nothing;
  return jsonb_build_object('ok', true, 'event_id', p_event_id);
end;
$$;

-- ---------------------------------------------------------------------
-- 8. admin_set_current_event: 参加者向けの現在イベントを選択する
--    通知源は app_state.revision（events.revision は変えない）。
-- ---------------------------------------------------------------------
create function public.admin_set_current_event(p_pin text, p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  update public.app_state
     set current_event_id = p_event_id,
         revision = revision + 1,
         updated_at = now()
   where id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 9. admin_update_event_settings: イベント名・チーム名・試合設定を保存する
--    全欄の問題を issues にまとめて返す。使用中のコートがコート数を超えるなら COURT_IN_USE。
-- ---------------------------------------------------------------------
create function public.admin_update_event_settings(
  p_pin text, p_event_id uuid, p_name text, p_team1_name text, p_team2_name text,
  p_start_time text, p_match_minutes int, p_court_count int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_start_time_pattern constant text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
  v_pin jsonb;
  v_issues jsonb := '[]'::jsonb;
  v_issue text;
  v_highest_court text;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_issue := private.name_issue(p_name, 40, 'event');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'eventName', 'code', v_issue);
  end if;
  v_issue := private.name_issue(p_team1_name, 20, 'team');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'team1Name', 'code', v_issue);
  end if;
  v_issue := private.name_issue(p_team2_name, 20, 'team');
  if v_issue is not null then
    v_issues := v_issues || jsonb_build_object('field', 'team2Name', 'code', v_issue);
  end if;

  if p_start_time is null or btrim(p_start_time) = '' then
    v_issues := v_issues || jsonb_build_object('field', 'startTime', 'code', 'REQUIRED');
  elsif p_start_time !~ c_start_time_pattern then
    v_issues := v_issues || jsonb_build_object('field', 'startTime', 'code', 'INVALID_FORMAT');
  end if;

  if p_match_minutes is null then
    v_issues := v_issues || jsonb_build_object('field', 'matchMinutes', 'code', 'REQUIRED');
  elsif p_match_minutes not between 1 and 60 then
    v_issues := v_issues || jsonb_build_object('field', 'matchMinutes', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 1, 'max', 60));
  end if;

  if p_court_count is null then
    v_issues := v_issues || jsonb_build_object('field', 'courtCount', 'code', 'REQUIRED');
  elsif p_court_count not between 1 and 6 then
    v_issues := v_issues || jsonb_build_object('field', 'courtCount', 'code', 'OUT_OF_RANGE',
      'params', jsonb_build_object('min', 1, 'max', 6));
  end if;

  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  -- 試合表で使用中のコートが、新しいコート数に収まらない場合は拒否する
  select max(m.court) into v_highest_court from public.matches m where m.event_id = p_event_id;
  if v_highest_court is not null and ascii(v_highest_court) > 64 + p_court_count then
    return jsonb_build_object('ok', false, 'code', 'COURT_IN_USE', 'highest_used_court', v_highest_court);
  end if;

  update public.events
     set name = p_name,
         team1_name = p_team1_name,
         team2_name = p_team2_name,
         start_time = p_start_time::time,
         match_minutes = p_match_minutes,
         court_count = p_court_count
   where id = p_event_id;
  perform private.touch_event(p_event_id, false);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 10. admin_replace_roster: 名簿を置き換える（登録順を保持。空配列は許可）
--     各チーム50名以内・各名前 player 規則・名簿全体で重複なし。
-- ---------------------------------------------------------------------
create function public.admin_replace_roster(p_pin text, p_event_id uuid, p_team1 text[], p_team2 text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_members constant int := 50;
  v_pin jsonb;
  v_issues jsonb := '[]'::jsonb;
  v_team_members text[];
  v_team int;
  v_index int;
  v_issue text;
  v_duplicate text;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- 人数と名前の検証（人数超過のチームは名前を個別に検証しない：大きな入力で処理を重くさせない）
  for v_team in 1..2 loop
    v_team_members := coalesce(case v_team when 1 then p_team1 else p_team2 end, array[]::text[]);
    if coalesce(array_length(v_team_members, 1), 0) > c_max_members then
      v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'TOO_LONG',
        'params', jsonb_build_object('team', v_team, 'max', c_max_members));
      continue;
    end if;
    for v_index in 1..coalesce(array_length(v_team_members, 1), 0) loop
      v_issue := private.name_issue(v_team_members[v_index], 20, 'player');
      if v_issue is not null then
        v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', v_issue,
          'params', jsonb_build_object('team', v_team, 'index', v_index - 1));
      end if;
    end loop;
  end loop;

  -- 名簿全体（両チーム）での重複
  if jsonb_array_length(v_issues) = 0 then
    select n into v_duplicate
      from unnest(coalesce(p_team1, array[]::text[]) || coalesce(p_team2, array[]::text[])) as t(n)
     group by n
    having count(*) > 1
     order by n
     limit 1;
    if v_duplicate is not null then
      v_issues := v_issues || jsonb_build_object('field', 'roster', 'code', 'DUPLICATE',
        'params', jsonb_build_object('name', v_duplicate));
    end if;
  end if;

  if jsonb_array_length(v_issues) > 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', v_issues);
  end if;

  delete from public.roster_members where event_id = p_event_id;
  insert into public.roster_members (event_id, team, position, name)
    select p_event_id, 1, (t.o - 1)::smallint, t.n
      from unnest(coalesce(p_team1, array[]::text[])) with ordinality as t(n, o);
  insert into public.roster_members (event_id, team, position, name)
    select p_event_id, 2, (t.o - 1)::smallint, t.n
      from unnest(coalesce(p_team2, array[]::text[])) with ordinality as t(n, o);
  perform private.touch_event(p_event_id, false);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 11. admin_set_current_round: 現在ラウンドを設定する（0=未開始。試合表の最大ラウンド以下）
-- ---------------------------------------------------------------------
create function public.admin_set_current_round(p_pin text, p_event_id uuid, p_round int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
  v_round_count smallint;
begin
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  select e.round_count into v_round_count from public.events e where e.id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  if p_round is null or p_round < 0 or p_round > v_round_count then
    return jsonb_build_object('ok', false, 'code', 'ROUND_OUT_OF_RANGE', 'round_count', v_round_count);
  end if;

  update public.events set current_round = p_round where id = p_event_id;
  perform private.touch_event(p_event_id, false);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 12. admin_replace_match_table: 試合表を置き換える（取込・Undo 復元）
--     p_matches = [{round, court, slots:[s1,s2,s3,s4]}]。slots の要素は文字列または null（OPEN）。
--     1〜180件、round 1〜30、court A〜Fかつイベントのコート数以内、同一ラウンドで court 重複なし、
--     ラウンドは1から欠番なし、slots は長さ 4 で名前は player 規則。
--     削除と挿入を同一トランザクションで行う（途中で失敗しても旧データが残る）。
-- ---------------------------------------------------------------------
create function public.admin_replace_match_table(p_pin text, p_event_id uuid, p_matches jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_matches constant int := 180;
  c_max_round constant int := 30;
  c_max_issues constant int := 50;
  c_slot_count constant int := 4;
  v_pin jsonb;
  v_event public.events%rowtype;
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
  v_pin := private.check_pin(p_pin);
  if v_pin is not null then
    return v_pin;
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  if p_matches is null or jsonb_typeof(p_matches) <> 'array' or jsonb_array_length(p_matches) = 0 then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'matches', 'code', 'REQUIRED')));
  end if;
  if jsonb_array_length(p_matches) > c_max_matches then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION',
      'issues', jsonb_build_array(jsonb_build_object('field', 'matches', 'code', 'TOO_LONG',
        'params', jsonb_build_object('max', c_max_matches))));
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
      if ascii(v_court) > 64 + v_event.court_count then
        v_issues := v_issues || jsonb_build_object('field', 'matches', 'code', 'OUT_OF_RANGE',
          'params', jsonb_build_object('index', v_index, 'column', 'court', 'courtCount', v_event.court_count));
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

  if jsonb_array_length(v_issues) > 0 then
    -- 要素の途中で上限を超えた分は切り捨てる（巨大な応答を作らせない）
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'issues', (
      select jsonb_agg(i.item order by i.pos)
        from jsonb_array_elements(v_issues) with ordinality as i(item, pos)
       where i.pos <= c_max_issues));
  end if;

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

  -- 現在ラウンドが新しい最大ラウンドを超える場合は「未開始（0）」に戻す
  update public.events
     set round_count = v_max_round,
         current_round = case when current_round > v_max_round then 0 else current_round end
   where id = p_event_id;
  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true, 'round_count', v_max_round,
    'current_round_reset', v_event.current_round > v_max_round);
end;
$$;

-- ---------------------------------------------------------------------
-- 13. admin_rename_slot: 枝の名前を変更する
--     p_position: 0=ペア1の1人目、1=ペア1の2人目、2=ペア2の1人目、3=ペア2の2人目。枝が無ければ NOT_FOUND。
-- ---------------------------------------------------------------------
create function public.admin_rename_slot(
  p_pin text, p_event_id uuid, p_round int, p_court text, p_position int, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
  v_issue text;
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

  update public.matches
     set slot_p1a = case when p_position = 0 then p_name else slot_p1a end,
         slot_p1b = case when p_position = 1 then p_name else slot_p1b end,
         slot_p2a = case when p_position = 2 then p_name else slot_p2a end,
         slot_p2b = case when p_position = 3 then p_name else slot_p2b end
   where event_id = p_event_id and round = p_round and court = p_court;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 14. admin_open_slot: 枝を OPEN（NULL）にする（すでに OPEN でも成功）
-- ---------------------------------------------------------------------
create function public.admin_open_slot(
  p_pin text, p_event_id uuid, p_round int, p_court text, p_position int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin jsonb;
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

  update public.matches
     set slot_p1a = case when p_position = 0 then null else slot_p1a end,
         slot_p1b = case when p_position = 1 then null else slot_p1b end,
         slot_p2a = case when p_position = 2 then null else slot_p2a end,
         slot_p2b = case when p_position = 3 then null else slot_p2b end
   where event_id = p_event_id and round = p_round and court = p_court;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;
  perform private.touch_event(p_event_id, true);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 15. admin_assign_rest_player: OPEN 枝に休憩者を割り当てる
--     枝が既に p_name なら成功（再送の冪等性）。OPEN でなければ SLOT_NOT_OPEN。
--     p_name が名簿に無い、またはそのラウンドの他の枝に既にあれば NOT_REST_PLAYER。
-- ---------------------------------------------------------------------
create function public.admin_assign_rest_player(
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
-- 実行権限: PUBLIC から外し、anon・authenticated にだけ付与する（admin_* の10関数）。
-- ここでいう anon は公開キーですべての人が呼べることを意味するため、各関数の先頭での PIN 検証が唯一の防御となる。
-- ---------------------------------------------------------------------
revoke all on function public.admin_verify_pin(text) from public, anon, authenticated;
revoke all on function public.admin_create_event(text, uuid, text) from public, anon, authenticated;
revoke all on function public.admin_set_current_event(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_update_event_settings(text, uuid, text, text, text, text, int, int) from public, anon, authenticated;
revoke all on function public.admin_replace_roster(text, uuid, text[], text[]) from public, anon, authenticated;
revoke all on function public.admin_set_current_round(text, uuid, int) from public, anon, authenticated;
revoke all on function public.admin_replace_match_table(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.admin_rename_slot(text, uuid, int, text, int, text) from public, anon, authenticated;
revoke all on function public.admin_open_slot(text, uuid, int, text, int) from public, anon, authenticated;
revoke all on function public.admin_assign_rest_player(text, uuid, int, text, int, text) from public, anon, authenticated;

grant execute on function public.admin_verify_pin(text) to anon, authenticated;
grant execute on function public.admin_create_event(text, uuid, text) to anon, authenticated;
grant execute on function public.admin_set_current_event(text, uuid) to anon, authenticated;
grant execute on function public.admin_update_event_settings(text, uuid, text, text, text, text, int, int) to anon, authenticated;
grant execute on function public.admin_replace_roster(text, uuid, text[], text[]) to anon, authenticated;
grant execute on function public.admin_set_current_round(text, uuid, int) to anon, authenticated;
grant execute on function public.admin_replace_match_table(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.admin_rename_slot(text, uuid, int, text, int, text) to anon, authenticated;
grant execute on function public.admin_open_slot(text, uuid, int, text, int) to anon, authenticated;
grant execute on function public.admin_assign_rest_player(text, uuid, int, text, int, text) to anon, authenticated;
