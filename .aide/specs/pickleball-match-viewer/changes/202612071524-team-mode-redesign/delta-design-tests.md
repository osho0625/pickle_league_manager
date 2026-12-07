# 差分設計: 試験の方針と既存試験の更新一覧

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。対象: 全 AC の検証手段、REQ-C-017・018（回帰）。
> 方針: スタブ・ダミーの外部連携は作らない（既存方針）。外部連携の試験は試験環境の Supabase の実 RPC（pgTAP・統合試験）。試験は変更するコードと同じ段階（S1〜S9）で更新する（approach 11）。コマンド: `npm run typecheck`・`lint`・`test`（unit）・`test:browser`・`test:integration`・`test:db`・`check:dist`（package.json の実体）。

## 1. 試験の種別と検証する AC

| 種別 | プロジェクト／場所 | 主な対象 |
|---|---|---|
| pgTAP | `supabase/tests/database/*.test.sql`（`npm run test:db`） | チーム分離（AC-004・096）、トークン（AC-024・028・029・113・136）、PIN ロック（AC-112・115）、開発者 RPC（AC-084・086〜093）、移行後の `kpc-yokohama` の状態（AC-006〜010。前後の比較は移行リハーサル）、練習 v2（AC-036・120・122・128・129・135・138）、RLS（AC-097） |
| unit | `vitest --project unit` | ドメイン・アプリケーション・純粋ロジック（`TeamId`・`PlayDate`・`MatchResult`・`PracticeRecord`・`DrumRollModel`・`PaddleTapCounter`・`TeamResolver`・`PracticeSyncService`・`AdminSession`） |
| browser | `vitest --project browser` | 描画・操作（トグル・性別ボタン・ドラムロール・モード選択・パドル・チームエラー・未公開）、localStorage ストア |
| integration | `--project integration`・`integration-browser`（ローカル Supabase） | 2チームのエンドツーエンド（AC-004）、トークンの失効（AC-029）、練習の自動保存・再送（AC-036〜042）、モード切替の公開反映（AC-021・123・037） |
| CI の `db-test` ジョブ | `.github/workflows/deploy.yml`（6章） | 使い捨てのローカル Supabase（Docker）で、全マイグレーションの適用・pgTAP・統合試験・**移行リハーサル**を実行（C-1。PENDING-001 の解消）。deploy はこのジョブの成功を待つ |
| 移行リハーサル | `scripts/rehearse-migration.mjs`（`db-test` の最後） | AC-006〜010・008（旧スキーマ＋本番相当のシード → 新マイグレーション適用 → 前後の件数・PIN 照合・RPC の検証）、失敗時の原子性（C-2）、`set_dev_pin_hash` と `crypt` の互換（M-3） |
| 配信物検査 | `npm run check:dist`（CI） | AC-085・098・099（秘密・RPC 名・バンドル分離・ソースマップ） |
| リリース前のローカル検査 | `scripts/check-secret-leak.mjs`（CI 非対象） | AC-085・098（開発者PIN・運営PINの平文が `dist/`・リポジトリ・ログに無いこと） |
| 本番スモーク | `scripts/smoke-prod-rpc.mjs`（切替直後） | AC-007・008・100（移行前後の一致・同じ PIN でログイン） |
| 手動確認 | delta-design-release.md の確認項目 | AC-012・015・081〜083・091（実機の QR・パドル・実ブラウザ） |

## 2. 新規試験（段階別）

| 段階 | 追加する試験 |
|---|---|
| S1 | pgTAP 新規 `10_teams_and_migration`（`plan` の数は CI の `db-test` で確定する。`teams` に anon の直接 SELECT が付かないこと〔検証は「anon が `teams` を直接読めない」まで。チームIDは公開情報で、`app_state`・`events` から匿名で列挙できる。列挙の抑止そのものは試験しない。A3〕・`get_team` の SECURITY DEFINER・存在しないチームと PIN 誤りの `team_login` の応答が同形であること〔M-4〕、`teams` の CHECK〔長さ・文字・ハイフン端・予約語34語〕・ID 変更の拒否・表示名の範囲・**空の DB で `kpc-yokohama` が存在し `app_state.mode = 'match'`**（`events`・`team_pin` の移送の検査は空の DB では行えないため、移行リハーサル 6.2 が担当する）、**練習の4テーブル（`practice_members`・`practice_settings`・`practice_rounds`・`practice_matches`）の `team_id` が `teams(id)` を `on delete cascade` で参照すること（`pg_constraint` で `confdeltype = 'c'` を検査）と、チーム削除で4テーブルの行も消えること**〔A14〕。AC-001・106〜110・006〜010）。`tests/domain/team/reserved-team-ids.test.ts`（`20261210100000_team_mode.sql` の節 B の予約語一覧と `ReservedTeamIds.LIST` の集合一致。D-T02） |
| S2 | pgTAP 新規 `11_token_and_team_scope`（`team_login` の成否・応答の形・ロック〔チーム別〕・`team_logout` の冪等・再設定で全失効。**チーム越えの拒否は、`pg_proc` から列挙した全 `admin_*`（11本）を、2チームのシードでループして検証する**〔関数ごとの呼び出し SQL の表を試験内に持ち、表の関数名の集合が `pg_proc` の `admin_*` の集合と一致することも検証する。新しい `admin_*` を足して試験を忘れると失敗する。m-8〕）。**拡張関数が修飾されていること**（`pg_proc.prosrc` に修飾なしの `digest(`・`crypt(`・`gen_salt(`・`gen_random_bytes(` がない。M-5）。`tests/infrastructure/admin/local-storage-admin-token-store.browser.test.ts`・`legacy-storage-cleaner.browser.test.ts`・`tests/application/admin/admin-session.test.ts`（別チームのログイン時の旧トークン破棄）・`mode-service.test.ts` |
| S3 | pgTAP 新規 `12_dev_rpc`（運営トークンでの `dev_*` 拒否・ロック10分・削除の cascade・`CONFIRM_MISMATCH`・`set_dev_pin_hash` の形式検査と anon の実行拒否・`dev_login` が `crypt` 互換のハッシュで成功すること・引数名に禁止語がないこと〔`pg_proc` の引数名の検査。担当1 M-1〕）。`tests/application/dev/`・`tests/infrastructure/dev/`・`tests/presentation/dev/`（PIN 非表示・削除の確認入力）。`tests/scripts/dist-check.test.ts` の3エントリ分離 |
| S4 | `tests/application/viewer/team-resolver.test.ts`（URL→記憶→エラーの全分岐・AC-126 と AC-142 の違い）・`viewer-sync-service.test.ts`（モード切替・`Unpublished`）・`participant-selection.test.ts`（チーム変更で名前消去）。`tests/presentation/viewer/paddle-tap-counter.test.ts`（9回・10回・5秒超）・パドルの全画面表示（`render-app`・エラー・未公開・名前選択） |
| S5 | 運営のログイン・モード選択・ログアウトの browser 試験、交流戦の既存手順の統合試験（AC-100・101） |
| S6 | pgTAP 新規 `13_practice_v2`（`practice_set_all_participation` が `practice_revision` を1だけ増やす・結果系・参加・設定の `applied: false`〔M-6〕・改名が試合・休みの名前へ伝播し削除ではスナップショットが残る・`practice_upsert_member` が既存の `settings` を上書きしない・名前・配列長・`round_no` の上限〔m-6〕・`play_date` の範囲〔今日から7日前まで・未来は1日まで。I-21〕・全 `practice_*` の**書き込み関数**（W19〜W29）が `app_state` を `FOR UPDATE` する〔m-4。`prosrc` の検査。読み取りの `practice_get_state` は対象外で、ロックを取らないこと自体を確認する〕、行単位の後勝ち・結果の範囲 0〜30・両方 NULL か両方値の CHECK・1万試合超の古い順削除・全消去・不参加の初期値・CSV 取込の既存不変・standings の集計〔同点・0対0・結果なし除外〕）。`tests/domain/practice/practice-record.test.ts`・`play-date.test.ts`（JST 境界 23:59/00:00）・`match-result.test.ts`・`practice-round-number.test.ts` |
| S7 | `tests/application/admin/practice/practice-sync-service.test.ts`（畳み込み・順序・再送間隔・`TOKEN_INVALID` 保持・`online`・リロード後の再開）・`tests/presentation/admin/drum-roll-model.test.ts`・`drum-roll.browser.test.ts`・`participation-toggle.browser.test.ts`・`gender-buttons.browser.test.ts`・`render-save-status.browser.test.ts` |
| S8 | `tests/presentation/viewer/render-practice-today.browser.test.ts`（結果なし「—」・不参加・今日未開始） |
| S9 | `tests/scripts/check-secret-leak.test.ts`（値は試験内で乱数生成。固定値を置かない。エンコード変形〔JSON・SQL の `''`・URL・Base64〕・`git ls-files -co --exclude-standard`・`git log --all` の検出を、一時リポジトリで検証）・`tests/scripts/hash-pin.test.ts`（`$2a$`・cost 10・形式）・`scripts/rehearse-migration.mjs`・`supabase/tests/rehearsal/prod-like-seed.sql`・`deploy.yml` の `db-test`（6章）・`scripts/snapshot-prod-before.mjs`・本番スモークの更新 |

## 3. 既存試験の更新・削除

| 扱い | 対象（現行の実体） |
|---|---|
| **削除**（廃止対象） | `tests/domain/practice/`: `practice-date`・`practice-session-id`・`practice-session-json`・`practice-session-name`・`practice-session` の各 `.test.ts`。`tests/application/admin/practice/practice-remote-service.test.ts`。`tests/infrastructure/admin/`: `local-storage-practice-session-store.browser`・`practice-upload-result-mapper`・`session-storage-admin-pin-store.browser`・`supabase-practice-upload-gateway(.integration)`。`tests/infrastructure/supabase/`: `practice-session-mapper`・`supabase-practice-session-repository(.integration)`。`tests/presentation/admin/`: `handler-practice-remote.browser`・`render-practice-sessions.browser`・`render-practice-score.browser`。`tests/presentation/viewer/`: `render-practice-detail.browser`・`render-practice-list.browser`。`tests/support/`: `in-memory-practice-session-repository(.test)`・`in-memory-practice-session-store(.test)`・`recording-practice-upload-gateway(.test)`。pgTAP `09_rpc_practice_sessions.test.sql` |
| **更新**（署名・画面の追従） | `tests/application/admin/`: `admin-session.browser`・`admin-session.integration`・`authorized-command-executor(.browser/.integration/.integration.browser)`（PIN→トークン、`PinRejected`→`TokenRejected`）、`admin-workspace*`・`event-admin-service`・`match-table-*-service`・`round-switch-service`（チーム引数）、`undo/*`（ゲートウェイ署名）。`tests/application/admin/practice/`: `practice-workspace`・`practice-round-service`・`practice-roster-import-service`。`tests/application/viewer/`: `viewer-sync-service`・`participant-selection`・`practice/practice-viewer-service`。`tests/domain/practice/`: `practice-match`・`practice-member`・`practice-roster`・`practice-round`・`practice-standings`・`practice-error`・`member-settings`・`pairing-context` 系・`roster-csv-parser`（`MemberId` が uuid・結果・参加状態）。`tests/infrastructure/admin/supabase-admin-command-gateway*`・`admin-rpc-result-mapper`、`tests/infrastructure/supabase/`: `supabase-event-repository*`・`supabase-match-table-repository*`・`supabase-event-change-notifier*`・`snapshot-mapper`、`tests/infrastructure/viewer/local-storage-name-store`。`tests/presentation/admin/`・`viewer/` の練習以外と練習の `.browser.test.ts`（描画の変更に追従）、`tests/presentation/practice-flow.browser.test.ts`。`tests/scripts/`: `check-dist`・`dist-check`。`tests/support/`: `integration-seed`・`integration-seeder`・`admin-integration`・`practice-builders(.test)`・`practice-handler-kit`・`practice-services-kit`・`admin-handler-kit`・`admin-service-kit`（チーム・トークン・参加状態に対応。統合のシードは先に `teams` 行を作る） |
| **維持** | ペア決め（`pairing-*`・`seeded-pairing-random`・`pairing-test-context`）の試験（AC-118）、交流戦のドメイン試験（`domain/event`・`match-table*`・`names`・`schedule`・`query`） |
| pgTAP | `01_rls_and_grants`（新テーブル・anon の拒否・`private` の3表・旧関数の消滅）、`02_pin_and_lock`（運営PIN→チームPIN・開発者PIN・トークンの試験に**書き換え**）、`03_rpc_read`（`get_snapshot(p_team_id, …)`・`get_team`）、`04`〜`08`（`p_token`・チーム分離・削除した4 RPC の該当ケースの除去、またはその目的を `admin_import_match_table` ほかで置換）。試験用 PIN は試験内のトランザクションで設定してロールバック（`seed.sql` は作らない）。`scripts/run-db-tests.mjs` はディレクトリの `*.test.sql` を読むため、一覧の更新は不要（新規ファイルを置くだけ）。 |

## 4. 配信物検査（`check:dist`）の差分

| 項目 | before → after |
|---|---|
| エントリ | `index.html`・`admin/index.html` → ＋`dev/index.html`（必須） |
| `checkViewerBundle`（現行。閲覧のみ） | `checkBundle(manifest, readChunk, entryKey, rules)` に一般化。閲覧用の既定値つきの呼び出し `checkViewerBundle` は残す（現行試験を壊さない） |
| 閲覧の禁止の内容 | `/\badmin_[a-z_]+/`・`sheetjs` → 列挙形 `/\b(admin_[a-z_]+\|dev_(login\|list_teams\|create_team\|rename_team\|reset_operator_pin\|delete_team)\|team_login\|team_logout\|practice_(upsert_member\|import_members\|delete_member\|set_participation\|set_all_participation\|set_matchups\|save_round\|set_result\|clear_result\|clear_all\|set_member_settings\|get_state))\b/`。広い語（`\bpractice_`・`\bset_`）は使わない（`practice_revision` の誤検出を避ける） |
| 運営の禁止 | なし → 開発者のソース・`dev_*` の RPC 名 |
| 開発者の禁止 | なし → `admin_*`・`practice_*`（書き込み）・`team_login` ほか運営の RPC 名、運営・閲覧のソース、SheetJS |
| 全ファイル走査の禁止語（`FORBIDDEN_RULES`） | 既存（`sb_secret_`・`service_role`・JWT・PEM・`pin_hash`・`set_admin_pin`・`admin_pin`・接続文字列）＋`admin_token`・`dev_pin`・`team_pin`・`token_hash`・`/private\.(admin_token\|team_pin\|dev_pin\|check_\|set_)/` |
| ソースマップ（m-2） | なし → `dist/` に `*.map` が1件もないこと、`sourceMappingURL` コメントが JS・CSS にないこと、`vite.config.ts` の `build.sourcemap` が無効（`false` または未設定）であること（設定ファイルを読んで検査）を追加。ソースマップから運営・開発者のコードや RPC 名が復元されるのを防ぐ |
| 禁止語に対する RPC の引数名の規則 | なし → 運営・開発者・閲覧の RPC 引数名・関数名が禁止語（`admin_pin`・`dev_pin`・`team_pin`）を含まない。`dev_reset_team_pin` は `dev_reset_operator_pin` に改名済み。引数は `p_pin`・`p_new_pin`・`p_token`（delta-design-db-migration.md 1章） |
| 閲覧の禁止正規表現の網羅（A12） | なし → **照合試験**: `supabase/migrations/20261210100000_team_mode.sql` から `create function` と `create or replace function` の両方を受ける正規表現（`/create\s+(or\s+replace\s+)?function\s+public\.((practice_|dev_|admin_|team_)\w+)/gi`）で `public.(practice_|dev_|admin_|team_)…` の関数名を全件抽出し（`team_login`・`team_logout` を含む）、閲覧が許可する名前（許可リスト: `get_team`・`get_practice_view`・`get_snapshot`。`public.` のその他の読み取り関数があればここに加える）**以外のすべて**が、閲覧の禁止正規表現に一致することを検査する（`tests/scripts/dist-check.test.ts`）。新しい書き込み RPC を足して正規表現の更新を忘れると失敗する。`practice_get_state`（運営専用）も禁止側に含まれること |
| アイコン検査 | 2ページ → 3ページ（`dev/index.html` は運営と同じ PNG を参照）。パドルの SVG は HTML の `<link>` ではないため対象外（5KB 以下を目標） |

## 5. 変更理由

チームとトークンが全層に及ぶため、層ごとに試験を更新しないと署名変更の影響が見えなくなる（approach 11）。廃止対象の試験は削除し、新しい規則（上限・予約語・集計）は DB とクライアントで二重化されているため**一致検証**を持つ。

## 6. CI の `db-test` ジョブと移行リハーサル（C-1。PENDING-001 の解消）

GitHub Actions に `db-test` ジョブを追加する。本番の資格情報は渡さない（ローカルの使い捨て DB だけを使う。D9）。

### 6.1 `.github/workflows/deploy.yml` の変更（before → after）

| 項目 | before | after |
|---|---|---|
| ジョブ | `verify`・`browser-test`・`deploy` | ＋`db-test`（`runs-on: ubuntu-24.04`・`timeout-minutes: 25`・`permissions: contents: read`）。`push`（main）と `pull_request` の両方で実行 |
| `db-test` のステップ | — | ①チェックアウト（`persist-credentials: false`）②Node.js 22・`npm ci` ③`supabase/setup-cli`（**SHA で固定**・CLI のバージョンも固定）④`supabase start`（Docker。不要なサービス `studio`・`imgproxy`・`inbucket`・`edge-runtime`・`vector`・`logflare` は `-x` で除外し、Realtime・Auth・REST は残す）⑤`supabase db reset`（**全マイグレーション〔既存10本＋`20261210100000_team_mode.sql`〕を適用**。空の DB なので節 A は `team_pin` を作らずに通る。A1）⑤b **pgTAP 拡張の作成（A2）: `db reset` の後・pgTAP の前に、ローカルの DB へ `create extension if not exists pgtap with schema extensions;` を実行する**（`psql "$SUPABASE_TEST_DB_URL" -c "…"`。`run-db-tests.mjs` も各ファイルの実行前に同じ文を流してよい。冪等）⑥`npm run test:db`（pgTAP。`SUPABASE_TEST_DB_URL` はローカルの DB）⑦`npm run test:integration`（`supabase status -o env` から得たローカルの URL・公開キーを、既存の統合試験が読む環境変数名で渡す。実装時に `vitest.config.ts` の既存設定に合わせる）⑧**`node scripts/rehearse-migration.mjs`（移行リハーサル。最後に実行。DB を作り直すため）**ステップ⑥〜⑧の環境変数はローカルのデモ値だけ（本番の値を渡さない） |
| `deploy` の `needs` | `[verify, browser-test]` | `[verify, browser-test, db-test]`（**db-test の成功を待って公開**） |
| `on:` | `push`（main）・`pull_request` | ＋`workflow_dispatch`（手動再実行。切替後に `db-test` などが不安定で `deploy` が止まったときの手段。delta-design-release.md 手順5） |
| `deploy` ジョブの `if` | `github.event_name == 'push' && github.ref == 'refs/heads/main'` | `(github.event_name == 'push' && github.ref == 'refs/heads/main') \|\| (github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main')`。`workflow_dispatch` を `main` 以外の ref で実行しても公開されない |
| `verify` の成果物アップロード（Pages 用）の条件 | push（main）のとき | `deploy` と同じ条件（上記の式）。`workflow_dispatch`（main）でも成果物が作られ、`deploy` が受け取れる |
| ファイル先頭のコメント（方針） | 「統合試験・DB 試験・マイグレーション適用は含めない」 | 「ローカルの使い捨て DB での DB 試験・統合試験・移行リハーサルを `db-test` で行う。**本番の DB 資格情報・開発者PINは一切渡さない**」に書き換える |

- 本番へのマイグレーション適用は、引き続き CI から行わない（手順書の手動操作。delta-design-release.md）。
- 実行時間の見積もり: `supabase start` の初回のイメージ取得で数分、残りで数分（pgTAP と統合試験）。上限25分。

### 6.2 移行リハーサル `scripts/rehearse-migration.mjs`

| 項目 | 内容 |
|---|---|
| 目的 | 本番相当のデータに対する切替用マイグレーションの適用結果を、デプロイ前に毎回検証する（AC-006〜010・008・原子性・M-3 の互換） |
| 安全装置 | `SUPABASE_TEST_DB_URL` のホストが `127.0.0.1`／`localhost` でなければ**即終了**（本番に向けて実行できない）。値の表示は `redactConnection` を通す |
| 入力 | `supabase/tests/rehearsal/prod-like-seed.sql`（新規。`supabase/seed.sql` は作らない方針のため別ディレクトリ。**旧マイグレーション10本の適用後にだけ**流す）。内容: 大会「テスト」一式（名簿・試合表・現在ラウンド・休み・`app_state.current_event_id`）。旧運営 PIN は、スクリプトが乱数で作った試験用 PIN（固定値を置かない）を旧 `private.set_admin_pin` で登録して作る |
| 手順 | (1) `supabase db reset --version 20261205200000` で旧10本まで適用 (2) シードを投入し、**移行前の記録**（件数・`get_snapshot(null)` の JSON・全試合の4名前・`private.admin_pin.pin_hash`）を保存 (3) `supabase migration up`（本番の `supabase db push` と同じ経路）で新マイグレーションを適用 (4) 検証（下記）(5) **失敗の原子性**: もう一度 `db reset --version 20261205200000` → `practice_sessions` に1行 insert → `migration up` が**失敗する**ことを確認 → `teams` が存在せず `private.admin_pin` が残り、件数が変わっていないこと（部分適用がないこと。C-2・M-2）(6) 続けて、**`events` に行があり `private.admin_pin` が0行**の状態でも同様に失敗・無変化（節 A の検査。A1）(7) **空の DB（`events` が0行・`admin_pin` も0行）に `migration up` が成功**し、`kpc-yokohama` と `app_state` が作られ、`team_pin` は0行であること（CI の `db reset` と同じ条件。A1） |
| 検証（手順4） | ①`events`・`roster_members`・`matches` の件数が移行前と一致し、全 events が `kpc-yokohama`。②`team_login('kpc-yokohama', 試験用PIN)` が成功し、誤 PIN は `PIN_INVALID`（**ハッシュ移送で同じ PIN が通る**。AC-008）。③トークンで `admin_set_current_round` ほかの主要 RPC が成功し、`get_snapshot('kpc-yokohama')` が移行前の JSON と（`team_id` 項目を除き）一致。④`get_team('kpc-yokohama')` の `mode` が `match`（m-6）。⑤旧 RPC（`admin_verify_pin`・`p_pin` 署名の `admin_*`）が存在しない。⑥`scripts/lib/hash-pin.mjs` で試験用の乱数 PIN のハッシュを作り、`private.set_dev_pin_hash` で投入 → `dev_login` が成功し、別の PIN は `DEV_PIN_INVALID`（bcrypt の `$2a$` と `crypt` の互換。M-3）⑦anon が `teams`・`private` に到達できない ⑧**移行後の `events` の `team_id`・`app_state` の `mode`・`team_pin` へのハッシュ移送（`pin_hash` が移行前の `private.admin_pin.pin_hash` と同一）は、空の DB では検査できないため、ここ（リハーサル）が担当する（pgTAP S1 は担当しない）** |
| 出力 | 項目ごとの OK／NG のみ（値・ハッシュ・PIN は出さない）。NG があれば終了コード1（CI が失敗し、deploy に進まない） |

### 6.3 `check:dist`・`check-secret-leak` との役割分担

`db-test`＝DB と移行の正しさ。`check:dist`＝配信物の禁止語・バンドル分離・ソースマップ。`check-secret-leak`＝リリース前にローカルで行う実値の混入検査（CI に値を渡さないため CI では実行しない）。
