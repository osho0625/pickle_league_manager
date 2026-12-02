-- マイグレーション2: rls_and_grants
-- 設計: infra-interface-design.md 2.4（RLS・権限定義。R1対策。最重要）
-- 方針: 公開キー（anon）・認証済み（authenticated）は 4テーブルの SELECT のみ。
--       書き込みは SECURITY DEFINER の運営RPC（admin_*）経由のみ。private スキーマには到達させない。
-- 二重防御: RLS（INSERT/UPDATE/DELETE ポリシーを作らない）＋ GRANT（書き込み権限を剥奪）。

-- ---------------------------------------------------------------------
-- RLS 有効化（ポリシーのないテーブルは全拒否）
-- ---------------------------------------------------------------------
alter table public.events         enable row level security;
alter table public.roster_members enable row level security;
alter table public.matches        enable row level security;
alter table public.app_state      enable row level security;
alter table private.admin_pin     enable row level security;

-- ---------------------------------------------------------------------
-- SELECT ポリシー（閲覧は認証で絞らない確定事項）。INSERT/UPDATE/DELETE のポリシーは作らない。
-- ---------------------------------------------------------------------
create policy events_select_all on public.events
  for select to anon, authenticated using (true);
create policy roster_members_select_all on public.roster_members
  for select to anon, authenticated using (true);
create policy matches_select_all on public.matches
  for select to anon, authenticated using (true);
create policy app_state_select_all on public.app_state
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------
-- GRANT: いったん全権限を剥奪し、4テーブルに SELECT のみ付与する
-- （「ポリシーを足しても権限は消えない」ため、権限の面でも書き込みを塞ぐ）
-- ---------------------------------------------------------------------
revoke all on table public.events         from anon, authenticated;
revoke all on table public.roster_members from anon, authenticated;
revoke all on table public.matches        from anon, authenticated;
revoke all on table public.app_state      from anon, authenticated;

grant select on table public.events         to anon, authenticated;
grant select on table public.roster_members to anon, authenticated;
grant select on table public.matches        to anon, authenticated;
grant select on table public.app_state      to anon, authenticated;

-- ---------------------------------------------------------------------
-- 既定権限: 今後 public に作られるテーブル・シーケンス・関数が自動で公開されないようにする
-- （新規オブジェクトの権限付与忘れによる公開を防ぐ）
-- ---------------------------------------------------------------------
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;
-- 関数の実行権限は PUBLIC にも既定で付くため、postgres が今後作る関数から PUBLIC の実行権限を外す。
alter default privileges for role postgres
  revoke execute on functions from public;

-- ---------------------------------------------------------------------
-- private スキーマ: API 非公開。anon・authenticated から usage と全権限を剥奪
-- ---------------------------------------------------------------------
revoke all on schema private from public, anon, authenticated;
revoke all on all tables    in schema private from public, anon, authenticated;
revoke all on all sequences in schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

alter default privileges for role postgres in schema private
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema private
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema private
  revoke all on functions from public, anon, authenticated;
