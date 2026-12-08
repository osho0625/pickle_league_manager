# 本番切替の手順書: チーム対応（PR で全検査 → バックアップ → マイグレーション → 開発者PIN の投入 → main へマージ → 確認）

交流戦アプリを「チーム対応版」へ切り替える手順です。設計は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/delta-design-release.md` にあります。

- 対象: 開発者（作業者）。運営者には周知だけを依頼します。
- **開発者PIN・運営PINの値は、この手順書にもリポジトリにも書きません。** 値は自分の端末の環境変数（`read-host -AsSecureString` などで入力）にだけ置き、作業後に消します。ファイル・チャット・コミット・シェルの履歴に残しません。
- 使う環境変数: `DEV_PIN_VALUE`（開発者PIN）、`ADMIN_PIN_VALUE`（現在の運営PIN。切替後も `kpc-yokohama` に引き継がれる）、`PROD_DB_URL`（本番DBの接続文字列）、`SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`（公開キーのみ）、`TEAM_ID`。`OPERATOR_PIN_VALUE`・`ADMIN_PIN` は使いません。

## 1. 前提と方針

- 署名の変わる RPC を置き換えるため、**DB の適用から GitHub Pages の配信完了まで、旧フロントは動きません**。イベント（大会・練習）のない日に、手順3〜5を連続して行います。
- **停止時間の見積もり**: 手順3（DB 適用）の完了から、手順5（`main` へのマージ）で起動する deploy の完了までが「旧フロントが動かない時間」です。deploy は `verify`・`browser-test`・`db-test` を再実行するため数分〜十数分、さらに配信完了後も最大約10分は古いページが返りえます。**配信完了＋最大約10分**を見込みます。短縮のため、検査は手順0の PR で済ませます。
- **ロールバック**: 切替用マイグレーションは1ファイル・1トランザクション（`20261210100000_team_mode.sql`。先頭 `begin;`・末尾 `commit;`）です。
  1. 適用の途中で失敗したら、何も変わりません（旧スキーマのまま。旧フロントは動き続ける）。原因を直して再実行します。
  2. 適用後の問題は**前進の修正**で直します（ダウンマイグレーションは作りません）。
  3. バックアップは、REST（公開キー）で読める表の JSON と、DB 接続（`PROD_DB_URL`）で読む全テーブルの全行の JSON の2種です（この環境は Docker がなく `supabase db dump` は使えません）。JSON からの戻しは、データの復元が本当に必要なときだけの**手作業**です（旧スキーマを前提に、行を `insert` し直す。自動化しません）。
- `main` への push が配信のトリガです（`deploy.yml`）。CI には本番の DB 資格情報も開発者PINも渡しません。

## 2. 手順

### 手順0: 事前確認（切替の前日まで。PR で実施）

1. 切替用の変更をブランチに push して PR を作り、Actions の `verify`・`browser-test`・`db-test`（pgTAP・統合試験・移行リハーサルを含む）・`check:dist` がすべて緑になることを確認します。**緑になるまで `main` へマージしません。**
2. 運営へ周知します: 切替の日時、旧 QR が使えなくなること、ログインがチームID＋PIN になること、**切替後は端末の画面を更新（再読み込み）すること**。
3. 本番の SQL Editor で次を確認します。満たさないときは中断して判断します（マイグレーションの節 A も同じ条件で止まります）。
   ```sql
   select count(*) from public.practice_sessions;  -- 0 であること
   select count(*) from private.admin_pin;         -- 1 であること
   ```
4. 環境変数 `DEV_PIN_VALUE`・`ADMIN_PIN_VALUE` を**自分の端末にだけ**設定します。

### 手順1: 切替前の記録（旧スキーマ向け・読み取り専用）

```powershell
node scripts/snapshot-prod-before.mjs   # 環境変数 SUPABASE_URL・SUPABASE_PUBLISHABLE_KEY
```

旧スキーマの `get_snapshot(p_event_id)` と REST の SELECT だけを使い、大会「テスト」の移行前の値（ラウンド数・コート数・名簿の人数・現在ラウンド・全試合の4名前）を `Temp` の JSON（既定 `snapshot-prod-before.json`）に保存します。切替後のスモーク（手順6）の比較元です。

### 手順2: バックアップ（秘密ファイル）

```powershell
node scripts/backup-prod-json.mjs   # 環境変数 PROD_DB_URL・SUPABASE_URL・SUPABASE_PUBLISHABLE_KEY
```

- `PROD_DB_URL` も端末の環境変数にだけ置きます（`read-host -AsSecureString` などで入力）。
- 出力先は `$env:TEMP\pp-prod-backup-<時刻>\`（リポジトリ外。Temp の配下でなければスクリプトが拒否します）。`rest.json`（`events`・`roster_members`・`matches`・`app_state`・`practice_sessions`）と `db.json`（`public` の全テーブルの全行と、`private.admin_pin` のハッシュ行）が作られます。読み取り専用のトランザクションで SELECT だけを行います。
- **これらは秘密ファイルです**（ハッシュを含む）。コミット・共有・チャットへの貼り付けをしません。標準出力には表ごとの件数だけが出ます。**手順6の確認が終わったら削除します。**

### 手順2a: 本番ビルドと秘密の混入検査（マイグレーション適用の前・ローカル）

```powershell
npm run build *>&1 | Tee-Object -FilePath $env:TEMP\build-log.txt   # 本番の VITE_* を設定して実行
node scripts/check-secret-leak.mjs                                   # DEV_PIN_VALUE・ADMIN_PIN_VALUE を読む
```

`dist/`・追跡ファイルと未追跡ファイル・`git log --all -p` の全履歴・ビルドログに、PIN の値とそのエンコード変形（JSON・SQL・URL・Base64）が含まれないことを確認します。値は表示せず、パス・行番号・コミットの短縮ハッシュだけが出ます。**見つかったら、DB を適用する前にここで止めます**（適用後に検出しても DB は戻せません）。ビルドログが無いと「未検査」と表示されるため、上の保存先（`$env:TEMP\build-log.txt`）を守ります。

### 手順3: マイグレーション適用

```powershell
npx supabase db push --db-url $env:PROD_DB_URL   # 20261210100000_team_mode.sql の1本
npx supabase migration list --db-url $env:PROD_DB_URL
```

1トランザクションなので、失敗時は何も適用されません。成功を `migration list` で確認します。

### 手順4: 開発者PINの投入

```powershell
node scripts/print-set-dev-pin-sql.mjs   # 環境変数 DEV_PIN_VALUE を読み、select private.set_dev_pin_hash('<ハッシュ>'); を標準出力にだけ表示
```

表示された1行を Supabase の SQL Editor に貼って実行します。**平文の PIN は DB にも SQL Editor の履歴にも出ません**（bcrypt のハッシュだけ）。実行後に履歴・保存済みクエリから削除し、`Remove-Item Env:DEV_PIN_VALUE` で環境変数を消します。PIN は 8〜64文字・制御文字なしです。投入前はチームを作れません（`DEV_PIN_NOT_SET`）。

### 手順5: フロント公開（`main` へマージ）

1. 手順0で緑になった PR を `main` へマージします（git 操作は git-commit-workflow 経由）。`deploy.yml` の `verify`・`browser-test`・`db-test`・`deploy` が走ります。
2. 配信完了を Actions の完了で確認し、**さらに最大約10分**（Pages のキャッシュ）待ちます。
3. `db-test` などが不安定（Docker イメージの取得失敗・タイムアウトなど）で `deploy` が止まったとき: DB はすでに新スキーマで旧フロントが動かないため、急ぎます。コードの不具合でないことをログで確認し、(i) Actions 画面の「Re-run failed jobs」、(ii) それでも通らなければ `deploy.yml` の `workflow_dispatch`（Actions 画面の「Run workflow」。ブランチは `main`）で手動実行します。**`db-test` は迂回しません**（`deploy` は `db-test` の成功を待ちます）。環境の障害で続けて落ちるときは CI の復旧を待ち、その間は停止が続くことを関係者に周知します。再実行の前後で DB には手を加えません。コードの不具合のときは前進の修正を `main` に push します（旧スキーマには戻しません）。

### 手順6: 確認（スモーク）

1. `TEAM_ID=kpc-yokohama` と `ADMIN_PIN_VALUE` を設定し、`node scripts/smoke-prod-rpc.mjs` を実行します。`team_login` → トークンで試験用イベントを作成 → 削除 SQL が表示されるので SQL Editor で手動実行（`admin_*` に削除 RPC はありません）→ `team_logout` → **移行前後の一致**（手順1の JSON と比較）→ 旧トークンの書き込みが `TOKEN_INVALID` になることを確認します。**開発者PINはスモークに渡しません。**
2. 実機: `kpc-yokohama` の運営ページに、移行前と同じ運営PINでログインできます。公開ページに交流戦が表示されます（移行で `mode = 'match'` に設定済み）。
3. `?team=kpc-yokohama` の URL と QR を実機で読めます。`?team=` なしで記憶のない端末（シークレットウィンドウ）はエラーになります。パドルを10回タップすると `dev/` が開き、開発者PINでログインできます。
4. 開発者ページで試験用チームを作成 → 運営ログイン → チームの削除（ID 入力で確認）。**作成した試験用チームは必ず削除して終えます。**
5. **すべて通ったら、手順2のバックアップ（Temp の秘密ファイル）と手順1の JSON を削除します。**

### 手順7: QR の再配布

開発者ページで `kpc-yokohama` の QR を表示し、運営（KPC）へ配布します。旧 QR（`?team=` なし）は、記憶のない端末ではエラーになるため、旧 QR の回収・差し替えを周知します。**周知文: 「切替後は端末の画面を更新してください」**。

### 手順8: 後片付け

環境変数（`DEV_PIN_VALUE`・`ADMIN_PIN_VALUE`・`PROD_DB_URL`）と一時ファイル（`snapshot-prod-before.json`・`build-log.txt`・バックアップ）を削除します。`docs/operations-checklist.md` のチーム別 URL・ログイン手順に更新が必要なら反映します。

## 3. 切替当日のチェックリスト

- [ ] PR で `verify`・`browser-test`・`db-test`・`check:dist` がすべて緑（手順0）
- [ ] `practice_sessions` が0件、`private.admin_pin` が1行（手順0）
- [ ] 切替前の記録を取り、バックアップ（秘密ファイル）を Temp に保存した（手順1・2）
- [ ] 秘密の混入検査が通った（手順2a。DB 適用の前）
- [ ] マイグレーション1本が成功した（手順3）
- [ ] 開発者PINのハッシュを投入した（手順4）
- [ ] `main` へマージし、配信完了＋最大約10分を待った（手順5）
- [ ] スモーク・実機確認が通り、試験用チームを削除した（手順6）
- [ ] バックアップを削除した（手順6-5）
- [ ] QR を再配布し、「端末を更新」を周知した（手順7）

## 4. 開発者PIN・運営PINのロックと再設定（値を含まない）

### 開発者PINのロックの復旧

開発者PINの失敗が続くと `DEV_LOCKED`（10分）になります。基本は10分待ちます。急ぐとき、または誰かに誘発され続けるときは、SQL Editor で次を実行します。

```sql
update private.dev_pin set failed_count = 0, locked_until = null;
```

PINを忘れた・変更したいときは、手順4（`print-set-dev-pin-sql.mjs` → `private.set_dev_pin_hash`）をやり直します（失敗回数・ロックも同時にリセットされます）。運営PINのロック（チームごとの60秒）は待てば解除されます。運営PINの再設定は、開発者ページの「運営PINを再設定」を使います。

### 運営PINを SQL だけで再設定し、トークンを全削除する手順

開発者ページに入れない（開発者PINも失った・ロック中）ときのための手順です。**PIN の値は SQL にもチャットにも書きません。ハッシュは手元で作ります。**

1. 新しい運営PINを環境変数 `ADMIN_PIN_VALUE`（`read-host -AsSecureString` などで設定）に入れ、次を実行します。`select private.set_team_pin_hash('<チームID>', '<ハッシュ>');` の1行だけが標準出力に出ます（平文は出ません。`DEV_PIN_VALUE` は読みません）。
   ```powershell
   node scripts/print-set-dev-pin-sql.mjs --operator <チームID>
   ```
2. SQL Editor に貼って実行します（`private.set_team_pin_hash` は anon・authenticated に実行権限を付けていません。形式検査と失敗回数・ロックのリセットを行います）。
3. そのチームの全トークンを削除します。
   ```sql
   delete from private.admin_token where team_id = '<チームID>';
   ```
4. 全チームのトークンを失効させるときは `delete from private.admin_token;` です。運営の端末は次の RPC で `TOKEN_INVALID` を受け、ログイン画面へ戻ります。
5. 実行後に履歴・保存済みクエリを削除し、環境変数を消します（`Remove-Item Env:ADMIN_PIN_VALUE`）。
