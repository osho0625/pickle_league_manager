-- マイグレーション6: realtime_publication
-- 設計: infra-interface-design.md 2.6（Realtimeとポーリング）
-- 内容: Realtime の購読対象（Postgres Changes）に events・app_state だけを追加する。
--   - events（INSERT・UPDATE）: 運営RPCが revision を+1する更新1回 = 通知1件（revision 方式）。
--   - app_state（UPDATE）: 現在イベントの変更。
--   - matches・roster_members は購読しない（試合表の一括置換で数百件の通知になるのを避ける）。
--   両テーブルに SELECT ポリシーがあるため、公開キーで受信できる（RLS が適用される）。
-- 再実行しても失敗しないよう、すでに含まれているテーブルは追加しない。

do $$
declare
  v_table text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    -- ローカル環境などで publication が無い場合は作成する（Supabase のホスト環境には標準で存在する）。
    create publication supabase_realtime;
  end if;
  foreach v_table in array array['events', 'app_state'] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;
