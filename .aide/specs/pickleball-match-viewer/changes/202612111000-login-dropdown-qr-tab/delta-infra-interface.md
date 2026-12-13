# 差分: インフラ／インターフェース設計（infra-interface-design.md）

> 設計系共通スキル `infra-interface-design (mode: delta)` の出力。入力: 既存の infra-interface-design.md（節番号を確認: 1.1 エンドポイント一覧・1.2 リクエスト/レスポンス・1.4 認証・認可・2.3 マイグレーション・2.4 RLS・権限・2.7 公開キーの扱い・4.1 リポジトリの実装方針）、`20261210100000_team_mode.sql` の `get_team`・`dev_list_teams`・権限の節（読んだ）。個別の合意取得は質問25の事前承認で省略（violation-history に自己申告）。object-design との整合は delta-object-design.md で確認済み。

## 1. 1.1 エンドポイント一覧（RPC）— 追加
- **before**: 公開の読み取り RPC は `get_snapshot(p_team_id, p_event_id)`・`get_team(p_team_id)`・`get_practice_view(p_team_id)` ほか。チームを列挙する RPC は `dev_list_teams(p_pin)`（開発者PIN必須）だけ。
- **after（追加）**: `list_team_choices()` — 引数なし・認可なし（公開キーで誰でも実行可）・読み取り専用・SECURITY DEFINER。呼び出し元: 運営ページのログイン画面（`SupabaseTeamChoiceReader`）。UI イベント対応: A-LOGIN の表示・「再読み込み」。

## 2. 1.2 リクエスト／レスポンス定義 — 追加
- **リクエスト**: なし（引数なし）。
- **レスポンス（成功）**: `{ "ok": true, "teams": [ { "id": string, "display_name": string } ] }`。`teams` は作成日時の昇順（同じなら `id` の昇順）。0件は `[]`。応答に含めない: 作成日時・運営PIN・PINのハッシュ・ログインの鍵・失敗回数・ロックの状態・モード・イベント・練習のデータ。
- **レスポンス（失敗）**: 業務上の失敗コードはない。想定外の DB エラー・通信の失敗は、クライアントのエラーとして伝わり、インフラ層が `DataAccessError`（通信・タイムアウト・停止・形式不正）に分類する。

## 3. 1.3 エラーハンドリング — 追加
`list_team_choices` の失敗は、運営のログイン画面で「チームの一覧を読み込めませんでした」＋再読み込みの操作になる（自動の再試行はしない）。PIN・ロックには影響しない。

## 4. 1.4 認証・認可 — 追加
`list_team_choices` は認可なし（公開キー）。**一覧が見えても、運営ログイン（`team_login`）は運営PINを要する**。失敗ロック（連続5回で60秒）は `team_login` が従来どおりチームごとに数える。他のチームの PIN・ハッシュ・トークンは一覧から読めない。

## 5. 2.3 マイグレーション方針 — 追加
- 12本目: `20261211100000_list_team_choices.sql`。追加のみ・前進のみ（ダウンなし）・1ファイル1トランザクション。既存の表・列・ポリシー・関数・マイグレーションを変更しない。
- 適用順序: **本番のデータベースへ先に適用し（手元の PC から `supabase db push --db-url`）、そのあとに画面を公開する**（AC-046）。CI の `db-test` は `supabase db reset` で12本を空のDBへ適用して pgTAP を実行するため、新しい関数もそこで検証される。
- 旧版の画面はこの関数を使わないため、DB を先に適用しても旧画面は動き続ける（AC-044）。

## 6. 2.4 RLS・権限 — 追加
- `teams`: RLS 有効・ポリシーなし・権限なし（変更なし）。`list_team_choices` は SECURITY DEFINER で読むため、公開キーに表の権限を与えない（`get_team` と同じ）。
- `list_team_choices()`: `revoke all … from public, anon, authenticated;` → `grant execute … to anon, authenticated;`。pgTAP `14_team_choices.test.sql` で、実行権限・PUBLIC に付かないこと・`teams` の直接 SELECT の拒否・列が `id`・`display_name` の2つだけであることを検証する。

## 7. 2.7 公開キーの扱い・秘密情報の混入防止 — 追加
- 閲覧ページの配信物の禁止規則に、関数名 `list_team_choices`（`team_choices_rpc`）と、読み取り実装・サービスの元ファイル名（`supabase-team-choice-reader`・`team-choice-service`。`team_choice_source`）を足す。運営ページは使ってよい。
- 禁止語（`admin_pin`・`dev_pin`・`team_pin`・`token_hash`・`private.check_` など）を関数名・引数名に含まない。引数なしのため引数名はない。

## 8. 4.1 リポジトリ（ポート）の具象実装方針 — 追加
- `TeamChoiceReader`（ドメインのポート）→ `SupabaseTeamChoiceReader`（`infrastructure/supabase/`）。`list_team_choices` を1回呼び、`toTeamChoices` で `Team`（`TeamId`・`TeamDisplayName`）に写す。タイムアウトは運営の読み取りと同じ 10 秒。形式不正は `DataAccessError('Unexpected')`。部分的に不正な一覧は全体を失敗にする。
- データマッピング: `id` → `TeamId.tryCreate`（形式を満たさなければ形式不正）、`display_name` → `TeamDisplayName.create`（前後の空白を除いて1〜20文字）。

## 9. ブラウザ保存領域（2.8）
変更なし。直近にログインしたチームのID（`pickle.admin.lastTeamId.v1`）は従来どおり。一覧は端末に保存しない（毎回サーバーから取得）。

## 10. 本番切替・手順書（docs/）
`docs/operations-checklist.md` の「マイグレーション適用順序」に12本目を足し、公開の順序（DB 先行→画面公開→動作確認）と、ログインの手順（「チームIDを入力」→「チームを選ぶ」）を改める。`docs/release-team-cutover.md`（前回の本番切替の手順）は変更しない。PIN の値は書かない。
