# 差分設計: 本番切替の手順（PR で全検査 → バックアップ → マイグレーション → 開発者PINの投入 → main へマージ → 確認）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。対象: REQ-C-002・014・017（運用面）、D2・D9。段階 S9。
> 成果物: `docs/release-team-cutover.md`（手順書。**開発者PIN・運営PINの値はどこにも書かない**）、`scripts/check-secret-leak.mjs`、`scripts/print-set-dev-pin-sql.mjs`、`scripts/backup-prod-json.mjs`、`scripts/snapshot-prod-before.mjs`、`scripts/smoke-prod-rpc.mjs` の更新。
> QA 差し戻し（Step5）での改訂: 切替用マイグレーションを1本に（C-2）、PR での全検査を先に行う順序（M-7）、バックアップの拡張（C-2）、開発者PINはハッシュだけを渡す（M-3）、秘密検査の拡張（m-1）、旧スキーマ向けスモークの分離（担当1 m-5）。

## 1. 前提と方針

- 署名の変わる RPC を置き換えるため、**DB 適用から GitHub Pages の配信完了まで、旧フロントは動かない**（D2）。S1〜S8 の全完了後に1回で切り替える。イベント（大会・練習）のない日に、連続して実行する。
- **停止時間の見積もり（M-7）**: 手順3（DB 適用）の完了から、手順5（`main` へのマージ）で起動する deploy の完了までが「旧フロントが動かない時間」。deploy は `verify`・`browser-test`・`db-test` の再実行を含むため数分〜十数分、さらに GitHub Pages の CDN キャッシュで **配信完了後も最大約10分**は旧ページが返りうる。見積もり: **配信完了＋最大約10分**。短縮のため、検査は手順0の PR で済ませ、`main` へのマージ後は同じ内容の再実行になる。
- **ロールバック（C-2・A9）**: 切替用マイグレーションは**1ファイル・1トランザクション**（先頭 `begin;`・末尾 `commit;`）。①**適用の途中で失敗したら何も変わらない**（旧スキーマのまま。旧フロントは動き続ける。原因を直して再実行）。②**適用後の問題は前進の修正**（ダウンマイグレーションは作らない。現行方針）。③バックアップは、REST（公開キー）で読める表の JSON と、**DB 接続（`PROD_DB_URL`）で読む全テーブルの全行の JSON** の2種（この環境は Docker がなく、`supabase db dump` は手元で使えない。したがって `db dump` には頼らない）。JSON からの戻しは、データの復元が本当に必要なときだけの**手作業の手順**（旧スキーマを前提に、行を `insert` し直す。自動化しない。手順は `docs/release-team-cutover.md` に書く）。
- `main` への push が配信のトリガ（既存の `deploy.yml`）。CI には本番の DB 資格情報も開発者PINも渡さない（D9）。

## 2. 手順

| # | 手順 | 内容・確認 |
|---|---|---|
| 0 | 事前確認（切替の前日まで。**PR で実施**） | (a) 切替用の変更を**ブランチに push し PR を作る**。Actions の `verify`・`browser-test`・`db-test`（pgTAP・統合試験・移行リハーサルを含む。delta-design-tests.md 6章）・`check:dist` がすべて緑になることを確認する（`main` へは**緑になるまでマージしない**）。(b) 運営へ周知（切替の日時・旧 QR が使えなくなること・ログイン方法がチームID＋PINになること・**切替後は端末の画面を更新（再読み込み）すること**）。(c) 本番で `select count(*) from public.practice_sessions;` が0、`select count(*) from private.admin_pin;` が**1**であることを SQL Editor で確認する（本番は `events` に行があるため、0でない・1でないときは中断して判断。マイグレーションの節 A も同じ条件で止まる。空の DB〔events なし〕では `admin_pin` が0行でも止まらない）。(d) 開発者PINの値を**環境変数 `DEV_PIN_VALUE`**、現在の運営PIN（移行後も引き継がれる `kpc-yokohama` の PIN。スモークと秘密の混入検査に使う）を**環境変数 `ADMIN_PIN_VALUE`** に、いずれも**自分の端末にだけ**設定する（`read-host -AsSecureString` 等で入れる。ファイル・チャット・コミットに書かない。`OPERATOR_PIN_VALUE`・`ADMIN_PIN` は使わない） |
| 1 | 切替前の記録（旧スキーマ向け。読み取り専用） | `node scripts/snapshot-prod-before.mjs`（環境変数 `SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`）。**旧スキーマの `get_snapshot(p_event_id)` と REST の SELECT だけを使い**、大会「テスト」の移行前の値（ラウンド数・コート数・名簿の人数・現在ラウンド・全試合の4名前）を `Temp` の JSON に保存する（AC-007 の比較元）。新スキーマには使えないため、切替後に使う `smoke-prod-rpc.mjs` とは別ファイルにする |
| 2 | バックアップ（秘密ファイル） | `node scripts/backup-prod-json.mjs`（環境変数 `PROD_DB_URL`。本番の DB 接続。**この値も端末の環境変数にだけ置く**）。出力先は `$env:TEMP\pp-prod-backup-<時刻>\`（リポジトリ外）。内容: ①REST（公開キー）で読める `events`・`roster_members`・`matches`・`app_state`・`practice_sessions` の JSON、②**DB 接続で `private.admin_pin` のハッシュ行**と、`public` の全テーブルの全行の JSON。ファイルは**秘密ファイル**として扱い（ハッシュを含む。コミット・共有・チャット貼り付けをしない。`.gitignore` の対象外パスなので、リポジトリ内に置かない）、**切替の確認（手順6）が終わったら削除する**。標準出力には件数だけを出す（値は出さない） |
| 2a-0 | 本番ビルド（秘密の混入検査の前。ローカル） | `npm run build`（**本番の `VITE_*` 環境変数を設定して**実行する。`dist/` を作り、ビルドログを `$env:TEMP\build-log.txt` に保存する。例: `npm run build *>&1 \| Tee-Object -FilePath $env:TEMP\build-log.txt`）。2a の走査対象（`dist/`・ビルドログ）をここで用意する |
| 2a | 秘密の混入検査（**マイグレーション適用の前**・ローカル） | `node scripts/check-secret-leak.mjs`（3章）。AC-085・098。見つかったら、DB を適用する前にここで止める（A9。適用後に検出しても DB は戻せないため） |
| 3 | マイグレーション適用 | `supabase db push`（`20261210100000_team_mode.sql` の**1本**を適用）。1トランザクションなので、失敗時は何も適用されず旧スキーマのまま（原因を調べて直す。旧フロントは動き続ける）。成功を `supabase migration list` で確認 |
| 4 | 開発者PINの投入 | `node scripts/print-set-dev-pin-sql.mjs` を実行する。環境変数 `DEV_PIN_VALUE` を読み、**手元で bcrypt（cost 10）のハッシュを作り**、`select private.set_dev_pin_hash('<ハッシュ>');` を**標準出力にだけ**表示する（ファイルに書かない）。表示を Supabase の SQL Editor に貼って実行する。**平文の PIN は DB にも SQL Editor の履歴にも出ない**（ハッシュだけ）。念のため実行後に履歴・保存済みクエリから削除する。スクリプトは値の検証（8〜64文字・制御文字なし）だけを行い、値を除いたエラーメッセージを出す。シェルの履歴に値が残らないよう、値は `read-host -AsSecureString` 等で環境変数に入れる。終了後は環境変数を消す（`Remove-Item Env:DEV_PIN_VALUE`） |
| 5 | フロント公開（`main` へマージ） | 手順0で緑になった PR を `main` へマージする（git 操作は git-commit-workflow 経由）。`deploy.yml` の `verify`・`browser-test`・`db-test`・`deploy` が走る。配信完了を Actions の完了で確認し、**さらに最大約10分（Pages のキャッシュ）**待つ。秘密の混入検査（手順 2a）は DB 適用の前に実施済み。**マージ後に `db-test` などが不安定（Docker イメージの取得失敗・タイムアウトなど）で `deploy` が止まったとき（A10）**: DB はすでに新スキーマで、旧フロントは動かない状態なので急ぐ。コードの不具合でないことを Actions のログで確認し、(i) 失敗したジョブを GitHub の Actions 画面で「Re-run failed jobs」（または Re-run all jobs）、(ii) それでも通らなければ `deploy.yml` の `workflow_dispatch`（Actions 画面の「Run workflow」。ブランチは `main`）で手動実行する（`on:` への `workflow_dispatch` 追加と、`deploy` ジョブ・`verify` の成果物アップロードの `if` を「push かつ main、または workflow_dispatch かつ main」にする変更は delta-design-tests.md 6.1。`main` 以外の ref では公開されない）。コードの不具合のときは前進の修正を `main` に push する（旧スキーマには戻さない）。**`workflow_dispatch` の手動実行でも `db-test` は必須のまま**（`deploy` は `db-test` の成功を待つ。安全のため迂回しない）。`db-test` が環境の障害（Docker イメージの取得失敗・Actions の障害など）で続けて落ちるときは、迂回せず CI の復旧（再実行・時間をおく）を優先し、その間は旧フロントが止まったままなので、利用者・関係者に停止が続くことを周知する。再実行の前後で DB には手を加えない |
| 6 | 確認（スモーク） | 6-1 `node scripts/smoke-prod-rpc.mjs`（環境変数 `TEAM_ID=kpc-yokohama`・`ADMIN_PIN_VALUE`）: `team_login`→トークンで試験用イベントを作成し、削除 SQL を表示して SQL Editor で手動実行する（`admin_*` に削除 RPC はない）→`team_logout`→**移行前後の一致**（手順1の JSON と比較。AC-007）→旧トークンで書き込みが `TOKEN_INVALID`（AC-028）→**開発者PINはスモークに渡さない**。6-2 実機: `kpc-yokohama` の運営ページに、移行前と同じ運営PINでログインできる（AC-008）→公開ページに**交流戦が表示されている**（移行で `mode = 'match'` に設定済み。m-6。AC-123）。6-3 `?team=kpc-yokohama` の URL と QR を実機で読む（AC-012）、`?team=` なしで記憶のない端末（シークレットウィンドウ）はエラー（AC-013・015）、パドル10回で `dev/` が開き開発者PINでログインできる（AC-082・084）。6-4 開発者ページで試験用チームを作成→運営ログイン→チームの削除（ID 入力確認）。作成した試験用チームは必ず削除して終える（AC-090）。6-5 **全て通ったら手順2のバックアップ（Temp の秘密ファイル）を削除する** |
| 7 | QR の再配布 | 開発者ページで `kpc-yokohama` の QR を表示し、運営（KPC）へ配布する。旧 QR（`?team=` なし）は、記憶のない端末ではエラーになる（AC-015）ため、旧 QR の回収・差し替えを周知する。**周知文: 「切替後は端末の画面を更新してください」** |
| 8 | 後片付け | 環境変数（`DEV_PIN_VALUE`・`PROD_DB_URL`）・一時ファイル（`snapshot-prod-before` の JSON）の削除。`docs/operations-checklist.md` のチーム別 URL・ログイン手順への更新を反映 |

## 3. 新規・更新スクリプトの設計

| スクリプト | 入力 | 出力・規則 |
|---|---|---|
| `scripts/print-set-dev-pin-sql.mjs` | 環境変数 `DEV_PIN_VALUE`（必須） | `scripts/lib/hash-pin.mjs`（`bcryptjs`。devDependency・バージョン固定・cost 10。**出力は必ず `$2a$`**。先頭が `$2b$` なら `$2a$` に置換）でハッシュを作り、標準出力に `select private.set_dev_pin_hash('<ハッシュ>');` を1行出す。**平文は DB・ログ・標準出力に出さない**。ファイル書き込み・ネットワーク通信をしない。値が未設定・形式不正のときは値を含まないメッセージで終了コード1。CI のワークフローから呼ばない。`hash-pin.mjs` は移行リハーサルも使う（`crypt` との互換の確認） |
| `scripts/print-set-dev-pin-sql.mjs --operator <チームID>` | 環境変数 `ADMIN_PIN_VALUE`（必須。開発者 PIN の `DEV_PIN_VALUE` は読まない） | `hash-pin.mjs` で運営 PIN のハッシュ（`$2a$`・cost 10）を作り、標準出力に `select private.set_team_pin_hash('<チームID>', '<ハッシュ>');` を1行出す。平文は出さず、ファイルへ書かない。値が未設定・形式不正のときは値を含まないメッセージで終了コード1。SQL Editor で手動実行する（7章） |
| `scripts/backup-prod-json.mjs`（新規） | 環境変数 `PROD_DB_URL`・`SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY` | 手順2のとおり。`pg`（既存 devDependency。`scripts/lib/redact-connection.mjs`・`tls-option.mjs` を再利用）で接続し、読み取りのみ。出力先が `Temp` 配下でなければ拒否。標準出力は件数のみ |
| `scripts/snapshot-prod-before.mjs`（新規。旧 `smoke-prod-rpc.mjs --snapshot-before` を分離） | `SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY` | **旧スキーマ専用**（切替前だけ使う）。読み取りのみ |
| `scripts/smoke-prod-rpc.mjs`（更新） | `SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`ADMIN_PIN_VALUE`・`TEAM_ID`（旧 `ADMIN_PIN` から `ADMIN_PIN_VALUE` へ改名） | `p_pin`→`team_login`＋`p_token`。移行前後の一致検査（`snapshot-prod-before` の出力と比較）。**開発者RPCは呼ばない**。新スキーマ専用 |
| `scripts/check-secret-leak.mjs`（拡張。m-1） | 環境変数 `DEV_PIN_VALUE`・`ADMIN_PIN_VALUE`（任意の1つ以上） | **走査対象**: `dist/`、`git ls-files -co --exclude-standard`（追跡ファイル＋未追跡で除外されていないファイル）、**`git log --all -p`**（全履歴・全ブランチの差分。Node が子プロセスの標準出力をストリームで受けて自前で照合する）、固定した出力先のビルドログ（`npm run build` の出力を `$env:TEMP\build-log.txt` に保存して走査。手順書で固定）。**照合する形**: 値そのもの＋エンコード変形（JSON の文字列エスケープ・SQL の `''` 二重化・URL エンコード・Base64。必要なら2重のもの）。**値は表示せず、見つかったファイルパスと行番号（`git log` ではコミットの短縮ハッシュ・ファイルパス・行番号）だけ**を報告。`git log --all -S<値>` は値を引数に載せるため使わず、`git log --all -p` の出力を自前で照合する（同じ範囲を値の露出なしで検査できる）。見つかれば終了コード1。値が短すぎる（8文字未満）なら誤検出防止のため拒否。**値をコマンドライン引数に載せない**（プロセス一覧に値が見えるため）。`git` へ渡すのは値を含まない引数だけにする |

## 4. チェックリスト（切替当日）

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

## 5. 文書の更新（同時）

`README.md`（チームURL・ログイン・開発者ページ）・`.env.example`（変数名 `DEV_PIN_VALUE`・`PROD_DB_URL` 等は**スクリプト実行時のみ**であり `.env` に入れない旨。値なし）・`docs/operations-checklist.md`（前日確認のチーム別 URL）・`docs/release-team-cutover.md`（本手順）。

## 6. 変更理由・後方互換

- 変更理由: 認可 RPC の署名変更と `app_state` の作り替えを伴うため、段階的な公開では旧フロントが動かない時間が生じる。PR で全検査（DB 試験・移行リハーサルを含む）を先に通し、DB 適用→マージを連続して切り替えることで、停止を「配信完了＋最大約10分」に限定する（D2・M-7）。
- 後方互換: なし。開発者PIN投入前はチームを作れない（`DEV_PIN_NOT_SET`）。運営PINの `kpc-yokohama` への引き継ぎはハッシュ移送のため、再設定の操作は要らない（AC-008）。

## 7. 開発者 PIN のロックの復旧（M-3。値を含まない SQL）

開発者 PIN の失敗が続いて `DEV_LOCKED`（10分）になったときは、10分待つのが基本。急ぐときや、誰かに誘発され続けるときは、Supabase の SQL Editor で次を実行する（**値は含まない**）。

```sql
update private.dev_pin set failed_count = 0, locked_until = null;
```

PIN を忘れた・変更したいときは、手順4（`print-set-dev-pin-sql.mjs` → `private.set_dev_pin_hash`）をやり直す（失敗回数・ロックも同時にリセットされる）。運営PINのロック（チームごとの60秒）は待てば解除される。運営PINを再設定する必要が出た場合は、開発者ページの「運営PINを再設定」を使う。

### 運営 PIN を SQL だけで再設定し、トークンを全削除する手順（A8。値を含まない）

開発者ページに入れない（開発者 PIN も失った・ロック中）ときのために、SQL Editor だけで行う手順を置く。**PIN の値は SQL にもチャットにも書かない。ハッシュは手元で作る。**

1. 手元で `DEV_PIN_VALUE` と同様に、新しい運営 PIN を環境変数 `ADMIN_PIN_VALUE`（`read-host -AsSecureString` 等で設定）に入れ、`node scripts/print-set-dev-pin-sql.mjs --operator <チームID>` を実行する（実装時に、開発者 PIN 用と同じ `scripts/lib/hash-pin.mjs` を使い、`select private.set_team_pin_hash('<チームID>', '<ハッシュ>');` だけを標準出力へ出す形にする。平文は出さない）。
2. SQL Editor に貼って実行する（`private.set_team_pin_hash(p_team_id, p_hash)` は `set_dev_pin_hash` と同様、**anon・authenticated に実行権限を付けない**。形式検査と失敗回数・ロックのリセットを行う）。
3. 続けて、そのチームの全トークンを削除する（値を含まない）:

```sql
delete from private.admin_token where team_id = '<チームID>';
```

4. 全チームのトークンを失効させるときは `delete from private.admin_token;`。運営の端末は次の RPC で `TOKEN_INVALID` を受け、ログイン画面へ戻る。
5. 実行後に履歴・保存済みクエリを削除し、環境変数を消す（`Remove-Item Env:ADMIN_PIN_VALUE`）。
