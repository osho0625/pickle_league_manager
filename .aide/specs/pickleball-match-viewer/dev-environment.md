# 開発実行環境: pickleball-match-viewer

## 1. 対象OS
- Windows（開発機）。ビルド・デプロイはGitHub Actions上のUbuntuランナーで行う。ブラウザはクロスプラットフォーム対応（スマホブラウザ、特にiOS Safari / Android Chromeでの動作を優先確認する。企画書の利用シーンに基づく）。

## 2. 言語・ランタイム

| 項目 | 内容 |
|---|---|
| 言語 | TypeScript |
| バージョン | 最新安定版（Viteテンプレート標準） |
| ランタイム | Node.js v22.13.0（ワークスペースで確認済み。`node -v`の実行結果） |
| パッケージマネージャCLI | npm 10.9.2（ワークスペースで確認済み。`npm -v`の実行結果） |

## 3. 仮想環境

本プロジェクトはNode.js/npmを使用し、Pythonのような仮想環境（venv等）は不要である。Node.jsのバージョン管理が必要になった場合はnvmの利用を推奨するが、現時点ではワークスペースにインストール済みのNode.js v22.13.0をそのまま使用する（AI判断。理由: 単一プロジェクト・単一開発者のため、バージョン管理ツール導入はYAGNI）。

### 環境構築手順
1. リポジトリをクローンする。
2. `npm create vite@latest . -- --template vanilla-ts`（または同等のTypeScriptテンプレート）でプロジェクト基盤を作成する（初回のみ。既存ファイルとの統合は実装WFで調整する）。
3. `npm install` で依存パッケージをインストールする。
4. SheetJS tarballを `vendor/sheetjs/` に配置する（手順は本書5章を参照）。
5. `.env.local` にSupabaseのURLと公開キー（`sb_publishable_...`）を設定する（詳細は本書7章）。
6. `npm run dev` で開発サーバーを起動する。

## 4. 依存パッケージ管理

| 項目 | 内容 |
|---|---|
| パッケージマネージャ | npm |
| ロックファイル | package-lock.json |
| インストールコマンド | `npm install` |

### 運用ルール
- パッケージ追加時は `package.json` と `package-lock.json` を両方更新しコミットする。
- バージョンは安定版を使用し、破壊的変更を伴うメジャーアップデートは計画的に行う。
- SheetJS（xlsx）はnpmレジストリからインストールしない。npm版(0.18.5)は公式が「古い・既知のバグあり」と明記しているため採用しない。

## 5. SheetJS（xlsx）のvendoring手順（重要・npm通常フローの例外）

1. 公式配布元 `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` からtarballを取得する。
2. `vendor/sheetjs/` ディレクトリに展開し、`xlsx.mini.min.js`（運営ページでのみ動的importする想定、約273KB）をリポジトリに含める。
3. LICENSEファイル（Apache-2.0）を同梱する（ライセンス条項で必須）。
4. 運営ページのコードから動的import（`import('@vendor/sheetjs/xlsx.mini.min.js')`。`@vendor` は `vendor/` を指す別名。program-structure.md 5章）で読み込み、閲覧ページのバンドルサイズに影響させない。
5. バージョン更新時は、同じ手順でtarballを取り直し、`vendor/sheetjs/VERSION`等のファイルで現在のバージョンを記録する。

## 6. 開発ツール

| ツール | 用途 | バージョン |
|---|---|---|
| Vite | 開発サーバー・ビルド | 最新安定版 |
| TypeScript コンパイラ（tsc） | 型チェック | Viteに同梱の設定を使用 |
| ESLint（採用確定。設計WFフェーズ10で変更） | 静的解析。層の依存方向（禁止import）の自動検査 | 追加プラグインなしの標準ルール中心（program-structure.md 5.5）。当初は「実装WFで導入判断」としたが、層の依存方向を自動検査する必要があるため採用を確定した（AI判断） |
| Vitest | テスト実行（単体・実ブラウザ・試験用Supabase） | program-structure.md 6章。実ブラウザ試験の手段は実装WFで確定 |
| Playwright（`playwright`。既存の devDependency）＋ Google Chrome | 実ブラウザ試験（Vitest の browser プロバイダ）に加え、アプリのアイコン画像（PNG）の作成（`npm run make:icons`。Windows のフォント Yu Gothic UI または Meiryo が要る）。ビルド・CI・公開物には含めない（変更WF 202612041629） | 新しいパッケージは増えない。Chrome が無い PC・Windows 以外の PC ではアイコンを作り直せない（コミット済みの PNG は誰でも使える） |
| Supabase CLI | 本番DBへのマイグレーション適用（手動。`supabase db push --db-url`）。試験用のローカルSupabaseの起動・初期化（`supabase start`・`supabase db reset`）。pgTAP は `supabase test db` または `npm run test:db`（10章） | 本番DBへの適用は開発者が手動で実行（CIに資格情報を渡さない） |
| Docker Desktop（または互換ランタイム） | ローカル Supabase（`supabase start`）の実行に必要。試験を実行する PC にのみ入れる | **Docker Desktop は従業員250人以上の企業の業務利用で有料ライセンスが必要。** 利用前に社内のライセンス状況を確認する（互換ランタイムを使う場合はその条件も確認する） |
| gitleaks または Trivy（secretスキャナ） | CIでの秘密情報スキャン | infra-interface-design.md 2.7 |
| GitHub Actions | CI/CDビルド・デプロイ | ワークフローYAMLで定義（`.github/workflows/deploy.yml`。実装WFで作成。program-structure.md 9章） |

## 7. 環境変数・秘密情報の管理

| 変数名 | 内容 | 管理方法 |
|---|---|---|
| `VITE_SUPABASE_URL` | SupabaseプロジェクトのURL | GitHub ActionsのRepository Secretsに設定し、ビルド時に埋め込む。値自体はブラウザに露出するため機密ではないが、環境ごとの切替のためSecrets管理する |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabaseの公開キー（`sb_publishable_...`） | 同上。ブラウザに露出する前提のキーのため、リポジトリに直接記載しても情報漏えいにはならないが、環境切替の便宜上Secrets管理する |
| `VITE_LOG_LEVEL` | ログレベル切替 | ローカル開発時は `.env.local`（gitignore対象）に設定。本番ビルドでは既定値`INFO`を使用 |
| `SUPABASE_TEST_DB_URL` | ローカルSupabaseのDB接続文字列（`supabase status` の DB URL。TLS不要） | 開発者の環境変数のみ。`npm run test:db`・`npm run verify:db-concurrency` が読む。**ローカルDBに対してのみ使う**（10章）。`SUPABASE_TEST_DB_TLS_NO_VERIFY` はローカル構成では使わない（TLS不要のため） |
| `SUPABASE_TEST_URL`・`SUPABASE_TEST_PUBLISHABLE_KEY`・`SUPABASE_TEST_ADMIN_PIN` | ローカルSupabaseに対する統合試験（`*.integration.test.ts`）の接続情報と試験用PIN。URL は `supabase status` の API URL、キーは同じく公開キー | 開発者の手元の `.env.test.local` のみ（gitignore対象）。CI・Actions Secretsには置かない。試験用PINは本番PINと別の値（program-structure.md 7.2）。**本番プロジェクトに向けて統合試験を実行しない** |

**絶対にリポジトリに含めてはならない情報**: Supabaseのsecret key / service_role key、運営PINの平文・ハッシュ値、PIN検証用のSQLスクリプト内のPIN値。これらはSupabaseダッシュボードのSQL Editorで直接操作し、リポジトリ・Actions Secretsのいずれにも保存しない（UR-022）。

## 8. .gitignore 方針

```
node_modules/
dist/
.env
.env.*
!.env.example
```

- `.env.local`等の環境変数ファイルはコミットしない。
- `.env.example`（値を含まないテンプレート）のみコミットし、環境変数の一覧をチームで共有する。
- `vendor/sheetjs/` 配下のtarball展開ファイルはリポジトリに含める（CDN配布物のvendoring。ビルドに必須のため除外しない）。

## 9. 実行ルール

| 項目 | コマンド |
|---|---|
| 開発サーバー起動 | `npm run dev` |
| ビルド | `npm run build` |
| 型チェック | `npm run typecheck`（`npm run build` でも `tsc` が実行される） |
| 静的解析（import依存方向） | `npm run lint` |
| 単体テスト | `npm test`（実ブラウザ: `npm run test:browser`、ローカルSupabase: `npm run test:integration`、DB: `npm run test:db`） |
| 配信物の検査 | `npm run check:dist`（ビルド後。禁止パターン・閲覧ページのバンドル分離に加え、`dist/index.html`・`dist/admin/index.html` のアイコンの参照先・実在・容量を検査する） |
| アプリのアイコン画像の作成 | `npm run make:icons`（Windows のフォントと Google Chrome が必要。`public/icons/` の PNG 6枚を作り直す。作った PNG をコミットする。ビルド・CI では実行しない。`--preview <dir>`・`--out <dir>`・`--dry-run` あり。変更WF 202612041629） |
| DBの同時実行確認 | `npm run verify:db-concurrency`（ローカルDBのみ。10章） |
| マイグレーションの適用（ローカルDB） | `supabase db reset`（`supabase/migrations/` を全件適用してDBを作り直す。10章） |
| プレビュー（ビルド後の確認） | `npm run preview` |

（スクリプト名の定義は program-structure.md 7.1 を正とする）

## 10. ローカル Supabase による DB 試験・統合試験（2026-12 に方針変更。実行は PENDING-001）

DB試験（`npm run test:db`）と統合試験（`npm run test:integration`）は、**Docker が使える PC** で、ローカルの Supabase（`supabase start`）に対して実行する。以前の「試験用 Supabase プロジェクト（クラウド）に社内PCから接続する構成」は廃止した。

### 10.1 方針変更の背景
- 試験用プロジェクト（Ref `omotrddiogwgnsbqgfxq`）は **一時停止中・使用しない**。Free プランの2枠を、本番（Ref `veidurlusytdgczwrlyr`）と別組織のプロジェクトが使っており、復旧できない。
- 社内PCは社内SSLプロキシの証明書問題でクラウドの Supabase へ TLS 接続できない。ローカルDBなら TLS が不要で、この問題を避けられる。
- 本番は上記の `veidurlusytdgczwrlyr`（東京）。**本番プロジェクトでは統合試験・DB試験を実行しない**（試験データの追加・PINの変更が起きるため）。

### 10.2 前提

| 項目 | 内容 |
|---|---|
| 実行環境 | Docker Desktop または互換ランタイムが動く PC。**Docker Desktop は従業員250人以上の企業の業務利用で有料ライセンスが必要**（利用前にライセンス状況を確認する） |
| Supabase CLI | `npx supabase`（`package.json` の devDependencies には入っていない。`npx` が取得する。または別途インストールした `supabase`）。`supabase/config.toml` は `major_version = 17` |
| 他のプロジェクト | 本番・停止中の試験用プロジェクトを含め、クラウドの Supabase には接続しない |

### 10.3 手順（試験を実行する PC で）

1. `npx supabase start` でローカルの Supabase を起動する（初回はイメージの取得に時間がかかる）。
2. `npx supabase db reset` で `supabase/migrations/` の全件（10本。変更WF 202612021415 で `20261202100000`・`20261202100100` の2本、変更WF 202612042124 で `20261204220000` の1本、変更WF 202612051511 で `20261205200000_practice_sessions.sql` の1本を追加した）を適用してDBを作り直す。試験の前に毎回実行してよい（PIN も消える）。
3. `npx supabase status` を実行し、次を控える（ファイルやチャットに貼らない）。
   - DB URL（`postgresql://postgres:postgres@127.0.0.1:54322/postgres` の形。TLS 不要）
   - API URL（`http://127.0.0.1:54321` の形）と公開キー（`sb_publishable_...`。表示名は Publishable key）
4. 試験用PINをローカルDBに登録する（PIN の値は記録に残さない。手順の詳細は `testing/test-db-pin-registration.md`）。
   ```sql
   select private.set_admin_pin('<試験用PIN>');
   ```
   実行は Studio（`supabase status` の Studio URL）の SQL Editor、または `psql` で行う。
5. `.env.test.local`（gitignore対象）の `SUPABASE_TEST_URL` と `SUPABASE_TEST_PUBLISHABLE_KEY` を、手順3のローカルの値に差し替える。`SUPABASE_TEST_ADMIN_PIN` に手順4の PIN を記入する。
6. 環境変数 `SUPABASE_TEST_DB_URL` に手順3の DB URL を設定する（現在のシェルのみ）。
7. 試験を実行する。
   - `npm run test:db`（pgTAP。`scripts/run-db-tests.mjs`）。`npm run test:db -- 03` でファイル名に `03` を含むものだけ実行。
   - `npm run verify:db-concurrency`（2接続の同時実行の確認）。
   - `npm run test:integration`（統合試験。`--no-file-parallelism` で直列実行。誤PINのロック試験は60秒かかる）。
8. 終了したら `npx supabase stop`。環境変数 `SUPABASE_TEST_DB_URL` を消す。

### 10.4 補足

| 項目 | 内容 |
|---|---|
| pgTAP | ローカルでは `npx supabase test db` も使える（`supabase/tests/database/*.test.sql` を実行）。`scripts/run-db-tests.mjs` も引き続き使え、計画数との一致・連番・SKIP/TODO の禁止を検査し、各ファイルを `begin … rollback` で実行する。pgTAP 拡張は、`supabase test db` ではCLIが有効化する。`npm run test:db` を使う場合に拡張が無ければ、ローカルDBで `create extension if not exists pgtap with schema extensions;` を実行する。**本番には入れない。マイグレーションにも含めない** |
| 接続の安全 | `scripts/run-db-tests.mjs` の接続先は `SUPABASE_TEST_DB_URL` のみ。ホストが `127.0.0.1` / `localhost` のときは TLS を使わない（`scripts/lib/tls-option.mjs`）。`SUPABASE_TEST_DB_URL` を本番に向けない（運用ルール。接続先が本番かどうかをスクリプトで拒否する仕組みは無い） |
| 試験データ | 統合試験はローカルDBにイベントを追加する。`supabase db reset` で消える |
| 依存 | `pg`（devDependencies）。バージョンはピン留め（`package.json`）。`npm audit` の結果は impl-progress.md に記録 |
| 本番への適用 | 従来どおり手動（`supabase db push --db-url`。`docs/operations-checklist.md`）。本番のプーラーのホストは `aws-1-ap-northeast-1.pooler.supabase.com` |

## 変更WF 202612051511（練習機能）による追記
- マイグレーションは10本（10本目 `20261205200000_practice_sessions.sql`）。pgTAP は9ファイル（`09_rpc_practice_sessions.test.sql` を追加。`01`・`04` を更新）。`npm run test:db` の既定の対象は全9ファイル。
- 新しい外部パッケージ・環境変数・外部サービスの追加はない（CSV は標準の `TextDecoder`、乱数は `Math.random`、日付は標準の `Date`）。
- 試験の追加: `tests/domain/practice/`（単体）・`tests/application/`（練習のサービス）・`tests/infrastructure/`・`tests/presentation/{admin,viewer}/practice-*`（実ブラウザ）・統合試験（練習のアップロード・読み込み・削除）。ペア決めの性能の試験は壁時計の上限を粗い安全網（2000ms。試験の制限時間60秒）とし、評価回数の上限の試験で主に保証する（DS-23・DS-26）。
