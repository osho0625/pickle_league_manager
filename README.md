# pickle_league_manager

ピックルボールのリーグ戦管理アプリ。チームごとに、交流戦の試合表の閲覧・運営と、練習の記録を扱います。

## ページとログイン

| ページ | URL | 使う人 | ログイン |
|---|---|---|---|
| 閲覧 | `/?team=<チームID>` | 参加者 | なし。チームの QR（開発者ページで表示）から開く。端末は一度開いたチームを記憶する |
| 運営 | `/admin/` | チームの運営者 | チームID＋運営PIN |
| 開発者 | `/dev/` | 開発者 | 開発者PIN。閲覧ページのパドルを10回タップしても開く。チームの作成・表示名の変更・運営PINの再設定・削除・QR の表示を行う |

- PIN の値は、リポジトリ・CI の Secrets・チャットのどこにも書きません。ブラウザに置いてよいのは Supabase の URL と公開キー（`sb_publishable_...`）だけです。
- `?team=` がなく、記憶もない端末の閲覧ページはエラーになります。

## 開発

```powershell
npm ci
npm run typecheck && npm run lint && npm test   # 単体試験
npm run test:browser                            # 実ブラウザ試験（Google Chrome が必要）
npm run build && npm run check:dist             # 配信物の検査（秘密情報の混入・3ページのバンドル分離）
```

- 環境変数のテンプレートは `.env.example` です（値は `.env.local` に書き、コミットしません）。
- DB 試験（`npm run test:db`）と統合試験（`npm run test:integration`）は、Docker が使える環境のローカル Supabase で行います。CI では `db-test` ジョブが実行します。

## 運用・切替

- 日々の運用・前日確認・トラブル対応: [docs/operations-checklist.md](docs/operations-checklist.md)
- チーム対応版への本番切替（バックアップ → マイグレーション → 開発者PINの投入 → 公開 → 確認）: [docs/release-team-cutover.md](docs/release-team-cutover.md)
- 保守スクリプト（`scripts/`）は、実行時だけ環境変数に値を設定して使います（`print-set-dev-pin-sql.mjs`・`backup-prod-json.mjs`・`check-secret-leak.mjs`・`smoke-prod-rpc.mjs`・`snapshot-prod-before.mjs`）。
