# 差分: プログラム構成（program-structure.md）

> 設計系共通スキル `program-structure-design (mode: delta)` の出力。入力: 既存の program-structure.md（見出し一覧を確認: 1章フォルダ構成・3.1〜3.5 ファイルの役割・5.1〜5.5 import ルール〔5.2 許可・5.3 禁止〕・6章 テスト配置・10章 supabase/）・impact-analysis.md。影響範囲外のファイル配置・import ルールは変更しない。個別の合意取得は質問25の事前承認で省略（violation-history に自己申告）。

## 1. 追加するファイル（ツリーへの追記）

| パス | 種別 | 役割 |
|---|---|---|
| `src/domain/ports/team-choice-reader.ts` | 新規 | `TeamChoiceReader`（ログイン画面のチーム一覧を読むポート） |
| `src/infrastructure/supabase/supabase-team-choice-reader.ts` | 新規 | `SupabaseTeamChoiceReader`・`toTeamChoices` |
| `src/application/admin/team-choice-service.ts` | 新規 | `TeamChoiceService`・`TeamChoiceStatus`・`TeamChoiceModel` |
| `src/presentation/admin/handler-login.ts` | 新規 | ログイン画面の操作（選択・再読み込み・送信ボタンの更新） |
| `src/presentation/admin/paddle-icon.ts` | 新規（複製） | パドルのアイコンとタップの受け付け（公開側と同じ振る舞い） |
| `src/presentation/admin/paddle-tap-counter.ts` | 新規（複製） | 10回／5秒の数え方 |
| `src/presentation/admin/paddle-icon.svg` | 新規（複製） | パドルの絵（公開側と同一内容） |
| `supabase/migrations/20261211100000_list_team_choices.sql` | 新規（12本目） | `list_team_choices()` |
| `supabase/tests/database/14_team_choices.test.sql` | 新規 | 上の関数の pgTAP（18 tests） |
| `tests/…`（各ファイルの試験） | 新規 | `tests/infrastructure/supabase/supabase-team-choice-reader.test.ts`・`tests/application/admin/team-choice-service.test.ts`・`tests/presentation/admin/paddle-tap-counter.test.ts`・`paddle-icon.browser.test.ts`・`paddle-parity.test.ts`・`handler-login.browser.test.ts`・`render-practice-share.browser.test.ts`・`tests/support/`（インメモリの `TeamChoiceReader`） |

変更するファイル（役割の記述の更新）: `render-login.ts`・`login-state.ts`・`render-share.ts`・`render-tab-bars.ts`・`render-practice.ts`・`render-practice-play.ts`・`handler-practice-play.ts`・`practice-ui-state.ts`・`screen-memory.ts`（コメント）・`render-admin-app.ts`・`handlers.ts`・`handler-dispatch.ts`・`handler-actions.ts`・`handler-support.ts`・`ui-state.ts`（コメント）・`main.ts`・`styles/admin.css`・`scripts/lib/dist-check.mjs`・`scripts/smoke-prod-rpc.mjs`・`docs/operations-checklist.md`。

## 2. 件数の更新（既存の記載との差）
- マイグレーション: 11本 → 12本。pgTAP: 12ファイル（01〜08・10〜13）→ 13ファイル。運営ページの presentation の関数部分: ファイルが3つ増える（`handler-login.ts`・`paddle-icon.ts`・`paddle-tap-counter.ts`）。関数の件数は Step12 で `function-spec-admin-page.md` と突き合わせて確定する。

## 3. import ルール（5.2 許可・5.3 禁止）への影響
- **許可（追記）**: `presentation/admin/*` → `application/admin/team-choice-service`（型・サービス。既存の「presentation → application」の範囲内）。`presentation/admin/main.ts` → `infrastructure/supabase/supabase-team-choice-reader`（コンポジションルートは具象を組み立てる既存の規則）。`application/admin/team-choice-service` → `domain/ports/team-choice-reader`・`domain/team/team`。`infrastructure/supabase/supabase-team-choice-reader` → `domain/ports/team-choice-reader`・`domain/team/*`・`domain/errors/data-access-error`・同フォルダの `read-query`・`json-reader`・`supabase-error-translator`。
- **禁止（変更なし・確認）**: 公開ページ（`presentation/viewer`・`application/viewer`）は新しいファイルを import しない。運営ページから公開ページの部品を import しない（5.3。パドルは複製）。`eslint.config.js` の規則に変更は不要の見込み（既存の許可の範囲）。実装時に `npm run lint` で確認する。
- **5.2 の例外の記載（複製）**: 「3ページは互いに import しないため、小さな重複を許容する」の例に、`presentation/admin/paddle-*`（公開側の複製。公開側との同一性は `tests/presentation/admin/paddle-parity.test.ts` が固定する）を追記する。既存の例: 開発者ページの `render-qr-code.ts`。
- **既存の記載漏れの補正（任意。設計書反映のときに直す候補）**: `application/dev` が `application/admin/pin-format` を import する例外（ESLint は許可済み）が 5.3 に書かれていない。本変更の範囲外だが、Step12 のとき同じ章を直すため併せて直す。

## 4. 10章 supabase/ の構成
`migrations/` に12本目、`tests/database/` に `14_team_choices.test.sql` を追記。SQL 関数の配置表に `list_team_choices`（公開の読み取り・SECURITY DEFINER）を追加。

## 5. 6章 テスト配置
新しい試験は、対応する src と同じ構造（`tests/infrastructure/supabase/`・`tests/application/admin/`・`tests/presentation/admin/`・`tests/scripts/`・`supabase/tests/database/`）に置く。試験用のインメモリのポート実装は `tests/support/`。

## 6. 設計同期の節
Step12 で、「ログインのチーム選択・QRタブ・運営ヘッダーのパドル（変更WF 202612111000）」の節を、既存の「実装WFでの設計同期」の節と同じ形式（追加・変更の一覧・import ルールの確認・件数）で末尾に追記する。
