# 差分設計: チーム一覧の取得口（DB の関数・pgTAP・配信物検査・本番の動作確認）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。対応する要求: REQ-C-001（AC-006・007・008・011・012）・REQ-C-006（AC-042〜044・046）。
> 実行環境の制約により、DB（本番）への適用は実装担当ではなくユーザーが手元の PC で行う（`supabase db push --db-url`）。ここでは関数・試験・検査の設計だけを定める。PIN の値はどこにも書かない。

## 変更の種別
新規追加（マイグレーション1本・pgTAP 1本）＋既存変更（`scripts/lib/dist-check.mjs`・`tests/scripts/dist-check.test.ts`・`scripts/smoke-prod-rpc.mjs`）。既存の表・列・ポリシー・関数・マイグレーションは変更しない（追加のみ）。

## 1. 新規: マイグレーション `supabase/migrations/20261211100000_list_team_choices.sql`（12本目）

### 設計判断
- **DD-DB-1 関数名は `list_team_choices`**。`get_team`（1チームの公開情報）・`dev_list_teams`（開発者の一覧）と区別でき、`scripts/lib/dist-check.mjs` の禁止語（`admin_pin`・`dev_pin`・`team_pin`・`token_hash`・`private.check_` など）と、`team_login`・`team_logout`・`practice_*` の閲覧禁止規則のどれにも一致しない。「選択肢」を返すことを名前で示す（ユビキタス言語: 「チームの選択肢」）。
- **DD-DB-2 引数なし・読み取り専用**。`language sql`・`stable`・`security definer`・`set search_path = ''`。表を直接読めない（`teams` は RLS 有効・ポリシーなし・権限なし）ため、`get_team` と同じく SECURITY DEFINER で読む。引数がないので、入力の検証・注入の経路がない。
- **DD-DB-3 戻りは `get_team` と同じ形（`ok` ＋配列）**。列はチームIDと表示名だけ。作成日時は並べ替えにだけ使い、応答に含めない。運営PIN・ハッシュ・ログインの鍵・失敗回数・ロック・練習や交流戦のデータは含まない（AC-007）。
- **DD-DB-4 並びは `created_at` の昇順、同じなら `id` の昇順**（`dev_list_teams` と同じ。AC-011）。0件のときは空の配列（`null` にしない）。
- **DD-DB-5 実行権限**は PUBLIC から外し、`anon`・`authenticated` にだけ付与する（既存の関数と同じ規約。`01_rls_and_grants.test.sql` の規約）。
- **DD-DB-6 件数の上限は設けない**。チーム数は開発者だけが作る少数（現在は1チーム）で、行ごとの出力は2列のため。将来チーム数が数百になる場合は別の変更で扱う（pending-issues に記録しない。要件の範囲外）。
- **DD-DB-7 ダウンマイグレーションは作らない**（前進のみ。既存の規約）。旧版の画面はこの関数を使わないため、先に本番へ適用しても動き続ける（AC-044）。

### after（マイグレーションの内容。実装コードではなく仕様）
- 1ファイル・1トランザクション（`begin;`〜`commit;`）。先頭に目的・設計の参照・注意（既存マイグレーションは編集しない・PIN の値を書かない）をコメントで書く。
- 関数: `public.list_team_choices()` returns jsonb。戻り値の形:
  - 成功: `{"ok": true, "teams": [{"id": "<チームID>", "display_name": "<表示名>"}, …]}`（`teams` は上記の並び。チームがなければ `[]`）
  - 失敗の形は定義しない（読み取りだけで業務上の失敗がない。想定外の DB エラーは例外としてクライアントへ伝わり、インフラ層が `DataAccessError` に変換する）
- `comment on function public.list_team_choices() is '…'`（用途・返す列・SECURITY DEFINER の理由）。
- `revoke all on function public.list_team_choices() from public, anon, authenticated;` → `grant execute on function public.list_team_choices() to anon, authenticated;`

### before
（存在しない。チームを列挙できる手段は、開発者PINが必要な `dev_list_teams` だけだった。公開キーでは `get_team(チームID)` で既知のチームIDを1件ずつ確認できるだけで、一覧は取れなかった）

### 変更理由
運営ページのログイン画面で、チームIDを手で入力する代わりに、今あるチームの表示名から選べるようにするため（REQ-C-001）。表の権限を緩めず、出す列を関数が固定できる SECURITY DEFINER の関数にする。

### 後方互換性
追加のみ。既存の関数・表・権限・RLS・トークン・PIN は変わらない。旧版の画面（公開済みの現行版）はこの関数を呼ばないため、DB だけ先に適用しても動作は変わらない。

### セキュリティ上の確認（C-1）
- 一覧で分かる情報は、チームIDと表示名だけ。これまでは、チームIDを推測するか、配布した QR から知る必要があった。ユーザーは質問20で了承済み。
- PIN の総当たりは、チームごとの失敗ロック（連続5回で60秒）で抑える。ロックの仕組み（`private.check_pin` 系）は変えない。
- `teams` への直接の SELECT は拒否のまま（RLS・権限なし）。`list_team_choices` を通じても、他の列（`created_at` を含む）は読めない。

## 2. 新規: pgTAP `supabase/tests/database/14_team_choices.test.sql`

### 設計判断
- **DD-DB-8 既存の `01_rls_and_grants.test.sql` は変更しない**（`plan(264)` の数・関数一覧を動かさず、既存試験への影響をなくす）。新しい関数の権限・形・並びの試験は、新しいファイル `14_team_choices.test.sql` にまとめる。`scripts/run-db-tests.mjs` は `*.test.sql` を名前順に1ファイルずつ実行するため、ファイルを足すだけで動く。
- **DD-DB-9 本番の既存データ（`kpc-yokohama`）に依存しない書き方**にする。`supabase db reset` 後の空のDBには `kpc-yokohama`（表示名 `KPC`）が作られている。件数を比べる検査は「`pgtap-` で始まる ID だけを取り出して比べる」形にし、既存の1行があっても成り立つ。0件の検査だけは、同じトランザクション内で `delete from public.teams;`（cascade）して行い、最後に rollback する。
- 試験は begin ... rollback で完結し、試験用 PIN を使わない（PIN の登録は不要）。

### 検査項目（plan(18)。実装時に複数行を出す検査の「-- [+N]」規約で数え直す）
1. `has_function('public', 'list_team_choices', array[]::name[])`（引数なし）[1]
2. `prosecdef = true`（SECURITY DEFINER）[1]
3. `provolatile = 's'`（STABLE。読み取り専用）[1]
4. `proconfig` に `search_path` が空で設定されている [1]
5. `anon`・`authenticated` が実行できる（`function_privs_are` × 2）、PUBLIC（全員）に実行権限が付いていない [3]
6. `anon`・`authenticated` は `public.teams` を直接 SELECT できない（`42501`）。`get_team`・`list_team_choices` を通さない読み取りは拒否のまま [2]
7. `anon` として呼ぶと、`ok` が true・`teams` が配列・各要素のキーがちょうど `id` と `display_name` の2つ（`jsonb_object_keys`）[3]
8. 並び: 作成日時を明示した3行（`pgtap-c1`〜`pgtap-c3`。うち2行は同じ作成日時）を入れ、`pgtap-` で始まる ID の並びが「作成日時の昇順、同じなら ID の昇順」になる [1]
9. 空のDBの既存行 `kpc-yokohama`（表示名 `KPC`）が一覧に含まれる [1]
10. 応答の文字列に `pin`・`hash`・`token`・`failed`・`locked`・`created_at` の語を含まない [1]
11. 表示名を変えると次の呼び出しに反映され、チームを削除すると一覧から消える（AC-012）[2]
12. 全チームを削除すると `teams` は空の配列（`null` でない）[1]

### 変更理由
権限・形・並び・秘密情報を含まないこと・反映の振る舞いを、実DBで固定する（スタブ・ダミーなし）。

## 3. 既存変更: `scripts/lib/dist-check.mjs`（閲覧ページの禁止規則）

### before
`VIEWER_FORBIDDEN_CONTENT = [ADMIN_RPC, DEV_RPC, TEAM_AUTH_RPC, PRACTICE_WRITE_RPC, SHEETJS_CONTENT]`、`VIEWER_FORBIDDEN_SOURCES = [SHEETJS_SOURCE, QRCODE_SOURCE, ADMIN_SOURCE, DEV_SOURCE]`。新しい関数名・読み取り実装のファイル名は、どちらにも含まれない。

### after
- 新しい規則 `TEAM_CHOICES_RPC = { id: 'team_choices_rpc', description: 'チーム一覧の取得 RPC 名（list_team_choices。運営ページだけが使う）', pattern: /\blist_team_choices\b/ }` を `VIEWER_FORBIDDEN_CONTENT` に足す。
- 新しい規則 `TEAM_CHOICE_SOURCE = { id: 'team_choice_source', description: 'チーム一覧の読み取り実装（運営ページだけが使う）', pattern: /supabase-team-choice-reader|team-choice-service/i }` を `VIEWER_FORBIDDEN_SOURCES` に足す。
- 運営ページ（`ADMIN_FORBIDDEN_*`）・開発者ページ（`DEV_FORBIDDEN_*`）は変えない。運営ページは新しい関数名を含んでよい。開発者ページは使わないが、禁止の対象には足さない（要求の範囲外。YAGNI）。

### 変更理由
「公開ページが運営用の取得口を使わない」ことを、配信物の検査（`npm run check:dist`）で機械的に固定する（AC-042。approach.md 7）。名前のつけ方は `team_login`・`team_logout` の既存規則（閲覧禁止）と同じ考え方で、閲覧禁止の語を追加するだけで済む。

### 試験（`tests/scripts/dist-check.test.ts`）
- 閲覧のチャンクの本文に `list_team_choices` を含むと `team_choices_rpc` で検出される。含まなければ検出されない。
- 閲覧のチャンクの元ファイル名に `supabase-team-choice-reader`・`team-choice-service` を含むと `team_choice_source` で検出される。
- 運営ページのチャンクが `list_team_choices` を含んでも検出されない（運営は使ってよい）。
- 既存の「閲覧の禁止正規表現の網羅（A12）」は `20261210100000_team_mode.sql` の `public.(practice_|dev_|admin_|team_)` 関数だけを読むため、新しい関数（`list_team_choices` は接頭辞の対象外）の影響を受けない。変更しない。

## 4. 既存変更: `scripts/smoke-prod-rpc.mjs`（本番の動作確認）

### before
手順0〜10（ログイン〜移行前後の一致）。新しい関数の確認はない。

### after
手順11「チーム一覧（list_team_choices）」を末尾に足す。公開キーのクライアントだけで `rpc('list_team_choices')` を1回呼び、(a) `ok` が true、(b) `teams` が配列、(c) 各要素のキーが `id` と `display_name` だけ、(d) `TEAM_ID` で指定したチームが含まれる、を確かめる。失敗の説明にはチームIDの値・表示名・応答の本文を入れず、どの検査が不成立かだけを示す。PIN・トークン・キーは出力しない（既存の規約）。

### 変更理由
本番の DB に12本目を適用した直後（画面の公開前）に、関数が本番で動き、誰でも呼べ、2列だけを返すことを確認する（AC-046 の順序の「DB 適用 → 確認」の確認手順）。

### 限界
この確認は開発者が手元の PC で、環境変数（`SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`TEAM_ID`・`ADMIN_PIN_VALUE`）を設定して行う。既存の手順0〜10 が `ADMIN_PIN_VALUE`（運営 PIN）を要するため、手順11 だけを単独で実行する経路は設けない（YAGNI）。DB 適用に必要な `PROD_DB_URL` を実行担当が使えるかは、フェーズ2の外（本番公開の担当）で確認する。

## 5. 変更しないもの
`scripts/rehearse-migration.mjs`（旧10本の上に `team_mode` を `supabase migration up` で適用する試験。12本目は追加のみで、`migration up` が続けて適用しても期待の検査に影響しない。実装時に実行して確認する）、`scripts/check-dist.mjs`（規則は `lib/dist-check.mjs` に集約済み）、既存の pgTAP 01〜13。
