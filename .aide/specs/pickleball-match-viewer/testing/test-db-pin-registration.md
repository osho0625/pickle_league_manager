# 試験用 Supabase への運営PIN登録手順（利用者作業）

> 対象: 試験用 Supabase プロジェクト（Ref `omotrddiogwgnsbqgfxq`）。**本番のプロジェクトでは実行しないでください。**
> 目的: 運営向けの操作（ログイン・イベント作成・試合表の更新など）を、実DBに対する統合試験（`npm run test:integration`）で確かめられるようにする。
> 方針: PIN の値と、PIN を設定する SQL は、リポジトリ・チャット・ログに残しません（UR-022）。

## 準備済みのこと（AIが実施済み）

- 試験用DBに、マイグレーション6本（テーブル・権限・PIN関数・読み取りRPC・運営RPC・Realtime）を適用済みです。
- 試験用DBで pgTAP 拡張を有効にしてあります（DBの試験 `npm run test:db` に必要。本番には入れません）。
- 現在、PIN は **未登録** です（運営RPCを呼ぶと `PIN_NOT_SET` が返ります）。DBの試験（`npm run test:db`）は PIN が未登録でも、登録済みでも動きます。

## 手順

1. 試験用の PIN を決めます。
   - 8〜64文字。制御文字（タブ・改行など）は使えません。英数字8文字以上を推奨します。
   - **本番で使う PIN とは別の値**にしてください（program-structure.md 7.2）。
2. Supabase ダッシュボードで試験用プロジェクトを開き、左メニューの **SQL Editor** を開きます。
3. 次の SQL を貼り付け、`<試験用PIN>` の部分だけを決めた PIN に書き換えて実行します（`Run`）。引用符 `'` は残します。

   ```sql
   select private.set_admin_pin('<試験用PIN>');
   ```

   - 成功すると結果は 1 行（`set_admin_pin` が空）で返ります。
   - 「PIN の長さは 8〜64 文字にしてください」と出たら、PIN の長さを直して再実行します。
4. 実行後、SQL Editor の履歴（左の **History** / 保存済みクエリ）から、このクエリを削除します。PIN は SQL 履歴にそのまま残るためです。
   - 履歴の保存仕様はこの環境で確認できていません。履歴に残っていなければ、この手順は不要です。
5. 手元の `.env.test.local`（Git の管理対象外）の `SUPABASE_TEST_ADMIN_PIN=` に、同じ PIN を記入して保存します。
   - このファイルはコミットされません。チャットや他のファイルに PIN を書かないでください。
6. 確認します（任意）。PowerShell で、次のように **PIN を含めずに** ログインを試します。`<URL>` と `<公開キー>` は `.env.test.local` の値です。

   ```powershell
   $pin = Read-Host 'PIN'   # 入力は画面に残さないため、貼り付けて Enter
   $body = @{ p_pin = $pin } | ConvertTo-Json
   curl.exe --ssl-no-revoke -s -X POST "<URL>/rest/v1/rpc/admin_verify_pin" `
     -H "apikey: <公開キー>" -H "Authorization: Bearer <公開キー>" -H "Content-Type: application/json" `
     --data-binary $body
   ```

   - 正しい PIN なら `{"ok": true}`、誤りなら `{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 4}` が返ります。
   - 5回続けて誤ると 60 秒ロックされます（`LOCKED`）。60 秒待てば解除されます。

## PIN を変更・解除したいとき

- 変更: 手順 3 の SQL を新しい PIN で再実行します。失敗回数とロックも同時に解除されます。
- ロックだけ解除: 60 秒待ちます（時間経過のみで解除）。急ぐ場合は SQL Editor で `select private.set_admin_pin('<現在のPIN>');` を再実行します。

## DB の試験を自分で実行するとき（任意）

- Docker が使えない PC のため、`supabase test db` ではなく `npm run test:db` を使います（実DBに接続して pgTAP を実行し、各ファイルを `begin … rollback` で完結させます）。
- 接続文字列は環境変数 `SUPABASE_TEST_DB_URL` に設定します（試験用プロジェクトの **Settings → Database → Connection string** のセッションプーラー。パスワードは URL エンコード）。値はファイルに保存しません。
- 社内ネットワークで証明書エラーが出る場合のみ、`SUPABASE_TEST_DB_TLS_NO_VERIFY=1` を併せて設定します（試験用DBに対してのみ。本番では使いません）。
- 2接続を使う同時実行の確認は `npm run verify:db-concurrency` です。PIN が未登録のときだけ仮の PIN と試験用イベントを作り、最後に削除します。登録済みのときは登録済みの行を変更せず、PIN 行のロック待ちだけを確認します。
