-- マイグレーション: list_team_choices（運営ページのログイン画面が選ぶ「チームの選択肢」の一覧を返す RPC。1ファイル・1トランザクション）
-- 設計: .aide/specs/pickleball-match-viewer/changes/202612111000-login-dropdown-qr-tab/delta-design-db-team-choices.md 1章（DD-DB-1〜7）
-- 目的: チームIDを手で入力する代わりに、今あるチームの表示名から選べるようにする（REQ-C-001）。
--       teams は RLS 有効・ポリシーなし・権限なしのため、出す列を固定できる SECURITY DEFINER の関数で読む（get_team と同じ作り）。
-- 追加のみ: 既存の表・列・ポリシー・関数・マイグレーションは変更しない。前進のみ（ダウンマイグレーションは作らない）。
-- 注意: 既存マイグレーションは編集しない。運営PIN・開発者PINの値はここにもリポジトリのどこにも書かない。
-- 注意: 旧版の画面はこの関数を呼ばないため、先に本番へ適用しても動作は変わらない（AC-044）。

begin;

-- list_team_choices: チームIDと表示名の一覧（作成日時の昇順。同じなら ID の昇順）。引数なし・読み取り専用。
--   戻り値: {"ok": true, "teams": [{"id": "...", "display_name": "..."}, ...]}（チームがなければ teams は []。null にしない）。
--   作成日時は並べ替えにだけ使い、応答に含めない。PIN・ハッシュ・ログインの鍵・失敗回数・ロック・練習や交流戦のデータは含めない。
create function public.list_team_choices()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ok', true,
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'display_name', t.display_name)
                       order by t.created_at, t.id)
        from public.teams t), '[]'::jsonb));
$$;

comment on function public.list_team_choices() is
  '運営ページのログイン画面が選ぶチームの一覧（id・display_name の2列だけ。作成日時の昇順→id の昇順）。teams を直接読めないため SECURITY DEFINER。';

-- 実行権限: PUBLIC から外し、anon・authenticated にだけ付与する（既存の関数と同じ規約）。
revoke all on function public.list_team_choices() from public, anon, authenticated;
grant execute on function public.list_team_choices() to anon, authenticated;

commit;
