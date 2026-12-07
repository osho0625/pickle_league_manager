# 差分: プログラム構成（program-structure.md）

> `program-structure-design`（mode: delta）の代行出力（実行者が手順を代行。違反として自己申告）。既存の program-structure.md は変更しない（反映は Step12）。読んだ範囲: 見出し構成と、5.2〜5.5（import ルールの確認は eslint.config.js の実体で行った）・6章・10章の方針（impact-analysis.md の読み込みと eslint.config.js・既存のフォルダの実ファイル一覧〔`src` の全ファイルの行数一覧〕で確認）。1章のツリー全体・3章の各ファイルの役割の本文は範囲読み（追加のみの差分のため。自己申告）。
> 新しいプログラム成果物は作らない。追加ファイルは、既存の3成果物（shared-logic・viewer-page・admin-page）のどれかに属する（11.1 の1対1照合は変わらない）。

## 1. フォルダ構成ツリー（1章）への追加（before: 練習に関するファイルなし → after: 下記を追加）

### 1.1 shared-logic（`src/domain/`・`src/infrastructure/supabase/`・`src/shared/`）
```
src/shared/format-date.ts                          formatLocalDate（現地の日付を YYYY-MM-DD で返す）
src/domain/practice/                               練習のドメイン（30ファイル）
  practice-session-id.ts  practice-session-name.ts  practice-date.ts  practice-member-name.ts  member-id.ts
  gender.ts  pair-kind.ts  matchup-kind.ts  match-score.ts  practice-error.ts
  practice-member.ts  practice-roster.ts  roster-csv-parser.ts  matchup-rules.ts  member-settings.ts
  practice-match.ts  practice-round.ts  round-plan.ts  practice-session.ts  scored-match-record.ts
  practice-session-summary.ts  practice-standings.ts  practice-session-json.ts
  pairing-limits.ts  pairing-random.ts  pairing-context.ts  pairing-cost.ts  pairing-evaluator.ts  pairing-search.ts  pairing-planner.ts
src/domain/ports/practice-session-repository.ts    練習会の読み取りポート
src/infrastructure/supabase/supabase-practice-session-repository.ts   読み取りの実装（閲覧・運営の共通）
src/infrastructure/supabase/practice-session-mapper.ts                RPC の応答の変換（純粋）
```
### 1.2 viewer-page
```
src/application/viewer/practice/practice-viewer-model.ts  practice-viewer-service.ts
src/presentation/viewer/render-practice.ts  render-practice-list.ts  render-practice-detail.ts  render-practice-standings.ts  practice-view-text.ts  handler-practice.ts
```
### 1.3 admin-page
```
src/application/admin/ports/practice-session-store.ts  practice-upload-gateway.ts  roster-csv-reader.ts
src/application/admin/practice/practice-workspace-model.ts  practice-workspace.ts  practice-round-service.ts  practice-roster-import-service.ts  practice-remote-service.ts  practice-services.ts
src/infrastructure/admin/local-storage-practice-session-store.ts  supabase-practice-upload-gateway.ts  practice-upload-result-mapper.ts  text-decoder-roster-csv-reader.ts  math-pairing-random.ts
src/presentation/admin/practice-ui-state.ts  practice-messages.ts
  render-practice.ts  render-practice-play.ts  render-practice-round.ts  render-practice-score.ts  render-practice-roster.ts  render-practice-settings.ts  render-practice-standings.ts  render-practice-sessions.ts  render-practice-dialog.ts
  handler-practice.ts  handler-practice-roster.ts  handler-practice-play.ts  handler-practice-settings.ts  handler-practice-remote.ts
```
### 1.4 Supabase・試験・設定
```
supabase/migrations/20261205200000_practice_sessions.sql      10本目
supabase/tests/database/09_rpc_practice_sessions.test.sql     9本目の pgTAP
tests/…   src/ と1対1（delta-design-tests.md）。tests/support/ に seeded-pairing-random.ts  in-memory-practice-session-store.ts  recording-practice-upload-gateway.ts  in-memory-practice-session-repository.ts  practice-builders.ts
```
- 件数: 新規の `src` ファイルは 72（shared 1・domain 31〔`practice/` 30＋`ports/` 1〕・infrastructure 7・application 11・presentation 22）。既存の `src` ファイル 134 → 約 206。
- 既存ファイルの変更（追加のみ・型の拡張）は delta-design-existing-changes.md。**ファイル名の重複**: `render-practice.ts`・`render-practice-standings.ts`・`handler-practice.ts` は運営（`presentation/admin/`）と閲覧（`presentation/viewer/`）に同じ名前で置く。ページごとのフォルダで分かれており、ページ間の import は禁止されているため衝突しない（既存の `dom.ts`・`handlers.ts`・`routing.ts` も同じ流儀）。

## 2. 各フォルダの役割（2章）への追記
- `src/domain/practice/`: 練習会の集約・値オブジェクト・ペア決め・成績・保存形式（純粋。時刻・乱数・DOM・通信を読まない）。閲覧・運営の両方が使う。**閲覧ページが import してよいのは `pairing-*.ts` 以外**（`practice-session*.ts`・`practice-standings.ts`・値オブジェクト）。運営だけが `pairing-*.ts` を import する（`application/admin/practice/` から）。
- `src/application/admin/practice/`: 練習会の作業場・ラウンド・名簿の取込・アップロード/読み込み/削除。`src/application/viewer/practice/`: 閲覧の「練習」タブの表示データ。
- 他の追加は既存のフォルダの役割（ポート・Supabase 実装・端末内保存・画面）の範囲内。

## 3. 各ファイルの役割（3章）への追記
3.1 shared: `format-date.ts`。3.2 domain: `practice/` の30ファイル（delta-design-practice-domain.md・delta-design-pairing-planner.md）・`ports/practice-session-repository.ts`。3.3 infrastructure: Supabase 実装・運営のインフラの7ファイル（delta-design-infrastructure.md）。3.4 application: 運営6＋ポート3、閲覧2（delta-design-application.md）。3.5 presentation: 運営の練習の画面（描画9・操作5・状態・文言）、閲覧の練習タブ（6）（delta-design-presentation-*.md）。各ファイルは1ファイル200行を目安にする。

## 4. 命名規則（4章）: 変更なし
- ファイルは kebab-case、クラスは PascalCase。練習のドメインは `practice-` 接頭辞とペア決めの `pairing-` 接頭辞で、交流戦のドメインと見分ける。試験は `tests/` に `src/` と同じ構造で置き、実ブラウザは `*.browser.test.ts`、統合は `*.integration.test.ts`。

## 5. importルール（5章）: ルールは変更なし。新しいファイルへの適用の確認
| 場所 | 許可される import（eslint.config.js の許可リスト。変更なし） | 練習の新ファイルでの確認 |
|---|---|---|
| `src/domain/**` | `@/domain/` のみ | `practice/` は `@/domain/common`・`errors`・`ports` だけ。`Math.random`・`Date.now`・引数なしの `new Date()`・`window`・`localStorage`・`fetch` を使わない（乱数は `PairingRandom` を引数で受ける。日付・ID は外から受ける） |
| `src/application/admin/**` | `@/domain/`・`@/shared/`・`@/application/admin/` | `practice/` は `PairingPlanner` などのドメインと、`ports/` の契約だけを使う |
| `src/application/viewer/**` | `@/domain/`・`@/shared/`・`@/application/viewer/` | `PracticeSessionRepository`（ドメインのポート）だけを使う |
| `src/infrastructure/supabase/**` | `@/domain/`・`@/shared/`・`@supabase/supabase-js` | 練習の読み取りは `PracticeSessionRepository` を実装（運営の型を import しない） |
| `src/infrastructure/admin/**` | `@/domain/`・`@/shared/`・`@/application/admin/ports/`・`@/infrastructure/admin/`・`@/infrastructure/supabase/supabase-error-translator`・`@supabase/supabase-js` | `LocalStoragePracticeSessionStore` ほかは `application/admin/ports/` の契約を実装 |
| `src/presentation/admin/**`（`main.ts` を除く） | `@/application/admin/`・`@/domain/`・`@/shared/`・`@/presentation/admin/`・`@/presentation/styles/` | 練習の画面は `application/admin/practice/` と `domain/practice/` を使う。インフラ層を import しない |
| `src/presentation/viewer/**`（`main.ts` を除く） | `@/application/viewer/`・`@/domain/`・`@/shared/`・`@/presentation/viewer/`・`@/presentation/styles/` | 同上。`pairing-*.ts`・運営の型を import しない |
| `main.ts`（2つ） | 既存の許可リスト（`infrastructure/supabase/`・`infrastructure/admin/` または `viewer/`） | 練習の具象クラスの組み立てだけを追加 |
- **配信物の検査（5.5・9章）**: `check:dist` の閲覧ページの禁止（`admin_*` の RPC 名・SheetJS・qrcode・運営ページのコード〔`/admin/`・`presentation/admin`・`infrastructure/admin`・`application/admin`〕）は、練習の閲覧側にもそのまま効く。**確認方法**: (1) `viewer-bundle-boundary.test.ts`（ソースの import を検査する単体試験）、(2) ビルド後の `npm run check:dist`。閲覧の RPC 名は `list_practice_sessions`・`get_practice_session`・`get_practice_records`（`admin_` で始まらない）。

## 6. テストコードのディレクトリ構成（6章）への追記
`tests/domain/practice/`・`tests/application/admin/practice/`・`tests/application/viewer/practice/`・`tests/infrastructure/supabase/`（2ファイル追加）・`tests/infrastructure/admin/`（5〜7ファイル追加）・`tests/presentation/admin/`・`tests/presentation/viewer/`・`tests/shared/format-date.test.ts`・`tests/support/`（5ファイル追加）。実ブラウザ試験（`*.browser.test.ts`）は数が増える（`browser-test` ジョブは20分上限。重い試験を増やさず、描画の試験は小さく保つ）。

## 7. 設定ファイル・環境変数（7章）: 変更なし
`package.json`・`eslint.config.js`・`tsconfig`・`vite.config.ts`・`vitest.config.ts`・`deploy.yml` は変更しない（新しいパッケージなし。確認結果: ESLint の許可リストは新しいフォルダを既存の `files` パターンで含む）。環境変数の追加なし。

## 8. supabase/ の構成（10章）の更新
- `supabase/migrations/` の本数: 9本 → **10本**（`20261205200000_practice_sessions.sql` を追加）。`supabase/tests/database/` の pgTAP: 8ファイル → **9ファイル**（`09_rpc_practice_sessions.test.sql`）。`01`・`04` は更新（delta-design-db-rpc.md 7章）。dev-environment.md の記載（マイグレーション本数・pgTAP のファイル数）と `docs/operations-checklist.md`（マイグレーション8本の記載・適用順序・本番への適用と動作確認の項目）を更新する対象とする。

## 9. 網羅確認（11章）への追記
- 11.1 プログラム成果物と確定判定の照合: 変更なし（3成果物・確定判定「関数構成／クラス構成／混合構成」の内訳は変わらない。追加ファイルは shared-logic のクラス構成〔ドメイン・ポート・インフラ〕、viewer-page・admin-page のクラス構成〔アプリケーション〕と関数構成〔描画・ハンドラ〕に属する）。
- 11.2 クラス・関数の配置漏れ: 追加するクラス・関数のすべてが、上の1章のファイルに配置されている（delta-design-*.md の各クラス・関数と1対1。Step4 の QA と Step8 の網羅性チェックで照合する）。
