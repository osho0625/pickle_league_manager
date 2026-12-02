-- マイグレーション4: rpc_read
-- 設計: function-spec-supabase-schema-and-rpc.md 5（public.get_snapshot）・infra-interface-design.md 2.5（JSON契約）
-- 方針: SECURITY INVOKER（呼び出し元＝公開キーの権限で動く。RLS の SELECT ポリシーが適用され、書き込み権限は持たない）。
--       単一の SQL 文（CTE）で読み、イベント・名簿・試合表を同一スナップショットで整合させる。
-- 互換: 戻りフィールドの追加は api_version を上げない。構造変更が必要なときは新名の関数を並置する（infra 2.3）。

create function public.get_snapshot(p_event_id uuid default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with current_state as (
    select a.current_event_id
      from public.app_state a
     where a.id
  ),
  target as (
    -- p_event_id が指定されればそのイベント、なければ現在イベント。該当なしは 0 行。
    select e.*
      from public.events e
     where e.id = coalesce(p_event_id, (select cs.current_event_id from current_state cs))
  )
  select jsonb_build_object(
    'api_version', 1,
    'current_event_id', (select cs.current_event_id from current_state cs),
    'event', (
      select jsonb_build_object(
        'id', t.id,
        'name', t.name,
        'team1_name', t.team1_name,
        'team2_name', t.team2_name,
        'start_time', t.start_time,
        'match_minutes', t.match_minutes,
        'court_count', t.court_count,
        'current_round', t.current_round,
        'round_count', t.round_count,
        'revision', t.revision,
        'updated_at', t.updated_at,
        'matches_updated_at', t.matches_updated_at)
        from target t),
    'roster', jsonb_build_object(
      'team1', coalesce((
        select jsonb_agg(r.name order by r.position)
          from public.roster_members r
         where r.event_id in (select t.id from target t) and r.team = 1), '[]'::jsonb),
      'team2', coalesce((
        select jsonb_agg(r.name order by r.position)
          from public.roster_members r
         where r.event_id in (select t.id from target t) and r.team = 2), '[]'::jsonb)),
    'matches', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'round', m.round,
                 'court', m.court,
                 'slots', jsonb_build_array(m.slot_p1a, m.slot_p1b, m.slot_p2a, m.slot_p2b))
               order by m.round, m.court)
        from public.matches m
       where m.event_id in (select t.id from target t)), '[]'::jsonb));
$$;

comment on function public.get_snapshot(uuid) is
  '閲覧・運営の整合した読み取り。p_event_id が null なら現在イベント。契約は infra-interface-design.md 2.5。';

-- 実行権限: PUBLIC から外し、anon・authenticated にだけ付与する（読み取り専用。SECURITY INVOKER）。
revoke all on function public.get_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.get_snapshot(uuid) to anon, authenticated;
