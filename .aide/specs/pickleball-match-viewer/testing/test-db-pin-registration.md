# ローカル Supabase への試験用PIN登録手順（利用者作業）

> 対象: **ローカルの Supabase**（Docker 上で `supabase start` したもの）。試験用クラウドプロジェクト（Ref `omotrddiogwgnsbqgfxq`）は**一時停止中・使用しません**。**本番プロジェクト（Ref `veidurlusytdgczwrlyr`）では実行しないでください。**
> 目的: 運営向けの操作（ログイン・イベント作成・試合表の更新など）を、ローカルDBに対する統合試験（`npm run test:integration`）で確かめられるようにする。
> 方針: PIN の値と、PIN を設定する SQL は、リポジトリ・チャット・ログに残しません（UR-022）。
> 全体の手順と背景は dev-environment.md 10章を参照してください。

## 前提

- Docker Desktop（または互換ランタイム）が動く PC で行います。Docker Desktop は従業員250人以上の企業の業務利用で有料ライセンスが必要です。
- `npx supabase start` で起動済みで、`npx supabase db reset` でマイグレーション6本（テーブル・権限・PIN関数・読み取りRPC・運営RPC・Realtime）を適用済みであること。
- `db reset` を実行すると PIN は未登録に戻ります（運営RPCは `PIN_NOT_SET` を返します）。DBの試験（`npm run test:db`）は PIN が未登録でも登録済みでも動きます。

## 手順

1. 試験用の PIN を決めます。8〜64文字。制御文字は使えません。**本番で使う PIN とは別の値**にします（program-structure.md 7.2）。
2. `npx supabase status` で、Studio URL・API URL・公開キー（Publishable key）・DB URL を確認します。
3. Studio（ブラウザ）の **SQL Editor** を開き、次の SQL の `<試験用PIN>` だけを書き換えて実行します（引用符 `'` は残します）。`psql` を使ってもかまいません。

   ```sql
   select private.set_admin_pin('<試験用PIN>');
   ```

   - 成功すると 1 行（`set_admin_pin` が空）で返ります。
   - 「PIN の長さは 8〜64 文字にしてください」と出たら、長さを直して再実行します。
4. SQL Editor の履歴にこのクエリが残っていたら削除します（ローカルDBのため `supabase db reset` でも消えますが、PINを書いたSQLは残さない方針です）。
5. `.env.test.local`（Git の管理対象外）を、ローカルの値に差し替えます。
   - `SUPABASE_TEST_URL` = 手順2の API URL（例: `http://127.0.0.1:54321`）
   - `SUPABASE_TEST_PUBLISHABLE_KEY` = 手順2の公開キー
   - `SUPABASE_TEST_ADMIN_PIN` = 手順3で決めた PIN
   - このファイルはコミットされません。チャットや他のファイルに PIN を書かないでください。
6. 確認します（任意）。PowerShell で、PIN を含めずにログインを試します。`<URL>` と `<公開キー>` は `.env.test.local` の値です。

   ```powershell
   $pin = Read-Host 'PIN'
   $body = @{ p_pin = $pin } | ConvertTo-Json
   curl.exe -s -X POST "<URL>/rest/v1/rpc/admin_verify_pin" `
     -H "apikey: <公開キー>" -H "Authorization: Bearer <公開キー>" -H "Content-Type: application/json" `
     --data-binary $body
   ```

   - 正しい PIN なら `{"ok": true}`、誤りなら `{"ok": false, "code": "PIN_INVALID", "remaining_attempts": 4}` が返ります。
   - 5回続けて誤ると 60 秒ロックされます（`LOCKED`）。60 秒待てば解除されます。

## PIN を変更・解除したいとき

- 変更: 手順3の SQL を新しい PIN で再実行します。失敗回数とロックも同時に解除されます。
- ロックだけ解除: 60 秒待ちます。急ぐ場合は `select private.set_admin_pin('<現在のPIN>');` を再実行します。

## DB の試験を自分で実行するとき

- `npm run test:db`（`scripts/run-db-tests.mjs`）、またはローカルでは `npx supabase test db`。どちらも使えます。
- 環境変数 `SUPABASE_TEST_DB_URL` に、`supabase status` の DB URL を設定します（現在のシェルのみ。TLS は不要で、証明書の逃げ道 `SUPABASE_TEST_DB_TLS_NO_VERIFY` は使いません）。
- 2接続を使う同時実行の確認は `npm run verify:db-concurrency` です。PIN が未登録のときだけ仮の PIN と試験用イベントを作り、最後に削除します。登録済みのときは登録済みの行を変更せず、PIN 行のロック待ちだけを確認します。
