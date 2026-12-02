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
| Supabase CLI | マイグレーション適用（手動。`supabase db push --db-url`）。pgTAP は `supabase test db`（Docker 必須）の代わりに `npm run test:db`（10章） | 本番DBへの適用は開発者が手動で実行（CIに資格情報を渡さない） |
| gitleaks または Trivy（secretスキャナ） | CIでの秘密情報スキャン | infra-interface-design.md 2.7 |
| GitHub Actions | CI/CDビルド・デプロイ | ワークフローYAMLで定義（`.github/workflows/deploy.yml`。実装WFで作成。program-structure.md 9章） |

## 7. 環境変数・秘密情報の管理

| 変数名 | 内容 | 管理方法 |
|---|---|---|
| `VITE_SUPABASE_URL` | SupabaseプロジェクトのURL | GitHub ActionsのRepository Secretsに設定し、ビルド時に埋め込む。値自体はブラウザに露出するため機密ではないが、環境ごとの切替のためSecrets管理する |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabaseの公開キー（`sb_publishable_...`） | 同上。ブラウザに露出する前提のキーのため、リポジトリに直接記載しても情報漏えいにはならないが、環境切替の便宜上Secrets管理する |
| `VITE_LOG_LEVEL` | ログレベル切替 | ローカル開発時は `.env.local`（gitignore対象）に設定。本番ビルドでは既定値`INFO`を使用 |
| `SUPABASE_TEST_DB_URL`・`SUPABASE_TEST_DB_TLS_NO_VERIFY` | 試験用DBの接続文字列（セッションプーラー。パスワードを含む）と、社内プロキシ環境で証明書検証を外す指定（`1`） | 開発者の環境変数のみ（ファイル・リポジトリ・ログに保存しない）。`npm run test:db`・`npm run verify:db-concurrency` が読む。試験用DBに対してのみ使う（10章） |
| `SUPABASE_TEST_URL`・`SUPABASE_TEST_PUBLISHABLE_KEY`・`SUPABASE_TEST_ADMIN_PIN` | 試験用Supabaseに対する統合試験（`*.integration.test.ts`）の接続情報と試験用PIN | 開発者の手元の `.env.test.local` のみ（gitignore対象）。CI・Actions Secretsには置かない。試験用PINは本番PINと別の値（program-structure.md 7.2） |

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
| 単体テスト | `npm test`（実ブラウザ: `npm run test:browser`、試験用Supabase: `npm run test:integration`、DB: `npm run test:db`） |
| 配信物の検査 | `npm run check:dist`（ビルド後） |
| DBの同時実行確認 | `npm run verify:db-concurrency`（試験用DBのみ。10章） |
| マイグレーションの適用（試験用DB） | `supabase db push --db-url <接続文字列>`（10章。管理APIを使わない） |
| プレビュー（ビルド後の確認） | `npm run preview` |

（スクリプト名の定義は program-structure.md 7.1 を正とする）

## 10. 試験用 Supabase への接続と DB 試験（Docker を使わない構成。実装WFで確定）

社内PCは Docker が使えず、Supabase CLI の管理API（`api.supabase.com`）呼び出しは社内ネットワークの証明書失効確認で失敗する。そのため次の構成とする。

| 項目 | 内容 |
|---|---|
| 試験用プロジェクト | 本番とは別の Supabase プロジェクト（東京リージョン・PostgreSQL 17）。`supabase init` 済み（`supabase/config.toml` の `major_version = 17`）。**他のプロジェクトには接続しない** |
| 接続 | セッションプーラー（`postgresql://postgres.<Ref>:<URLエンコードしたパスワード>@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres`）。パスワードはユーザー環境変数 `SUPABASE_DB_PASSWORD` に保管し、接続文字列は実行時に組み立てて環境変数 `SUPABASE_TEST_DB_URL` に渡す（ファイル・リポジトリ・ログに保存しない。出力は伏字にする） |
| マイグレーション適用 | `supabase db push --db-url <接続文字列> --yes`、適用状況は `supabase migration list --db-url <接続文字列>`。`--db-url` を指定するコマンドだけを使う（管理APIを使わない） |
| 管理APIが必要なとき | `curl.exe --ssl-no-revoke`（失効確認を省く）。トークンは環境変数 `SUPABASE_ACCESS_TOKEN` から読み、表示しない |
| pgTAP | 試験用DBで拡張 `pgtap` を有効化済み（`create extension if not exists pgtap with schema extensions;`。**本番には入れない**。マイグレーションにも含めない） |
| DB試験の実行 | `npm run test:db`（`scripts/run-db-tests.mjs`）。`supabase/tests/database/*.test.sql` を1ファイルずつ実行し、TAP を判定する（計画数との一致・連番・SKIP/TODO の禁止。各ファイルは `begin … rollback`。途中で失敗しても `rollback` を必ず発行する）。`npm run test:db -- 03` でファイル名に `03` を含むものだけ実行 |
| 同時実行の確認 | `npm run verify:db-concurrency`（2接続。PIN が未登録なら乱数の仮PINと試験用イベントを作り、終了時に削除する。登録済みなら登録済みの行を変更しない） |
| 証明書 | 社内プロキシで TLS 証明書の検証に失敗する場合のみ `SUPABASE_TEST_DB_TLS_NO_VERIFY=1`（試験用DBに対してのみ）。本番DBへの接続には使わない |
| 依存 | `pg`（devDependencies）。バージョンはピン留め（`package.json`）。`npm audit` の結果は impl-progress.md に記録 |
| 試験用PIN | 利用者が SQL Editor で登録する（手順: `testing/test-db-pin-registration.md`）。pgTAP は試験内で仮のPINを設定し、`rollback` で元に戻す |
