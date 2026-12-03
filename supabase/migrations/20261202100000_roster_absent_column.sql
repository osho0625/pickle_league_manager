-- マイグレーション7: roster_absent_column
-- 設計: changes/202612021415-ui-roster-open-propagation/delta-design-db-schema-rpc.md 変更対象1・delta-infra-interface.md 3.1・3.4
-- 内容: roster_members に欠席の開始ラウンド（absent_from_round）を追加し、get_snapshot の roster に members・absent を追加する。
-- 互換: 追加のみ。既存行は NULL（欠席者なし）。team1・team2・api_version は変えない（旧フロントはそのまま動く）。
-- 注意: 既存マイグレーションは編集しない。データの変更・削除は行わない（列追加と関数の再定義のみ）。
-- 注意: RLS（roster_members_select_all）・表単位の SELECT 権限は新しい列にもそのまま及ぶため、ポリシー・権限の追加は不要。

-- ---------------------------------------------------------------------
-- 1-1. roster_members.absent_from_round（そのラウンド以降は欠席）
-- ---------------------------------------------------------------------
alter table public.roster_members
  add column absent_from_round smallint
    constraint roster_members_absent_from_round_range
    check (absent_from_round is null or absent_from_round between 1 and 30);

comment on column public.roster_members.absent_from_round is
  'そのラウンド以降は欠席（OPEN にした人）。NULL は欠席でない。';

-- ---------------------------------------------------------------------
-- 1-2. get_snapshot の再定義（roster に members・absent を追加）
--   members: 名簿全体の名前（team 昇順 → position 昇順）。absent: absent_from_round が NULL でない行を同じ順で {name, from_round} に。
--   単一の SQL 文（CTE）で読み、イベント・名簿・試合表を同一スナップショットで整合させる方式は変えない。
-- ---------------------------------------------------------------------
create or replace function public.get_snapshot(p_event_id uuid default null)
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
         where r.event_id in (select t.id from target t) and r.team = 2), '[]'::jsonb),
      'members', coalesce((
        select jsonb_agg(r.name order by r.team, r.position)
          from public.roster_members r
         where r.event_id in (select t.id from target t)), '[]'::jsonb),
      'absent', coalesce((
        select jsonb_agg(jsonb_build_object('name', r.name, 'from_round', r.absent_from_round) order by r.team, r.position)
          from public.roster_members r
         where r.event_id in (select t.id from target t) and r.absent_from_round is not null), '[]'::jsonb)),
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
  '閲覧・運営の整合した読み取り。p_event_id が null なら現在イベント。契約は infra-interface-design.md 2.5（roster は team1・team2・members・absent）。';

-- 実行権限: PUBLIC から外し、anon・authenticated にだけ付与する（読み取り専用。SECURITY INVOKER）。
revoke all on function public.get_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.get_snapshot(uuid) to anon, authenticated;
