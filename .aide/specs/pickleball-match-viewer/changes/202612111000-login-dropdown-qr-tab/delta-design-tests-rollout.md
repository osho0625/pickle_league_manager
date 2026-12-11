# 差分設計: 試験・公開の順序・並列作業の注意

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対応する要求: REQ-C-006（AC-040〜047）。画面・DB の個別の設計は他の分割ファイル。ここでは、(1)試験の方針と所有者（どの親タスクがどの試験ファイルを触るか）、(2)公開の順序、(3)前の変更WFのレビューで出た注意点への対応を定める。

## 1. 試験の方針
- 既存の試験は、**文言・項目数・ヘッダーの部品数・コート数の初期値・ログイン画面の部品の期待値を更新する**（値の更新であり、試験の観点は変えない。AC-045）。新しい振る舞いには試験を足す。スタブ・ダミーは使わない（ポートの実装はインメモリの実クラス）。
- 試験の名前は既存の規約（`対象_条件_期待`）に従う。DB の試験は pgTAP（実DB）、ブラウザの試験は Vitest の実ブラウザ、統合試験はローカル Supabase。
- **試験ファイルの所有者を1タスクにする**（同じ試験ファイルを複数の親タスクが書かない。同じウェーブでも別のウェーブでも）。所有者は delta-task-list.md の「テストファイル」に書く。主な所有者:

| 試験ファイル | 所有する親タスク |
|---|---|
| `supabase/tests/database/14_team_choices.test.sql` | D-001 |
| `tests/scripts/dist-check.test.ts` | D-005 |
| `tests/presentation/admin/practice-ui-state.test.ts`・`tests/presentation/admin/handler-practice.browser.test.ts`（`PRACTICE_VIEWS` を使う期待。必要なときだけ） | D-011 |
| `tests/presentation/admin/render-share.browser.test.ts` | D-014 |
| `tests/presentation/admin/render-practice-play.browser.test.ts` | D-016 |
| `tests/presentation/practice-flow.browser.test.ts`・`tests/presentation/admin/practice-screens.browser.test.ts`（コート数の期待値と、`renderPractice` へ渡す `publicUrl` の追加） | D-017 |
| `tests/presentation/admin/render-tab-bars.browser.test.ts` | D-012 |
| `tests/presentation/admin/screen-memory.browser.test.ts` | D-013 |
| `tests/presentation/admin/render-practice-share.browser.test.ts`（新規）・`tests/presentation/admin/render-practice.browser.test.ts`（`publicUrl` の追加） | D-015 |
| `tests/presentation/admin/login-state.test.ts` | D-018 |
| `tests/presentation/admin/render-login.browser.test.ts` | D-019 |
| `tests/presentation/admin/admin-layout.browser.test.ts`・`tests/presentation/styles/contrast.test.ts`（ヘッダーの寸法・4項目のタブ・選択欄のコントラスト） | D-020 |
| `tests/presentation/admin/handler-login.browser.test.ts`（新規）・`tests/support/admin-handler-kit.ts`（既定の `TeamChoiceService`） | D-022（kit は D-021） |
| `tests/presentation/admin/handler-actions.browser.test.ts` | D-024 |
| `tests/presentation/admin/handler-support.browser.test.ts`（`AdminServices` の試験。必要なときだけ） | D-021 |
| `tests/presentation/admin/handler-dispatch.browser.test.ts`（既存。再読み込みの操作を追加） | D-023 |
| `tests/presentation/admin/handlers.browser.test.ts`・`handlers.integration.browser.test.ts` | D-025 |
| `tests/presentation/admin/render-admin-app.browser.test.ts`・`tests/presentation/all-screens-theme.browser.test.ts` | D-026 |

## 2. 新しい振る舞いの試験（観点の要約）
- **DB**: delta-design-db-team-choices.md 2（18 tests）。
- **配信物の検査**: 閲覧のチャンクが `list_team_choices`・読み取り実装のファイル名を含むと検出される／運営は含んでよい（AC-042）。
- **読み取り・サービス**: delta-design-team-choice-layers.md の試験。
- **ログイン画面**: 4つの状態の画面（読み込み中・失敗・0件・選択可）／ラベルと `select` の結び付き／選択肢に ID の文字が出ない／同じ表示名の2チームの区別／選択 → 送信ボタンの有効化／案内の行のままでは押せない／直近のチームが一覧にあれば選択済み・なければ案内の行／再読み込みで取り直す／Enter でも未選択では送信しない／ログアウト後に一覧を取り直す（AC-001〜006・012）。実DBの統合試験（ローカル Supabase）で、実際に一覧が出て選んでログインできる（誤ったPINの拒否も）こと（AC-003・008）。
- **QR**: 現在のイベントなし・読み込み中・通信失敗で QR が出る／「QR」以外のタブは従来どおり／タブの表示名／練習の4項目・「QR」を押すと切り替わる・記録を変えない／読み込み中・失敗でも出る／記憶（練習・交流戦）／許可外は「試合」（AC-018〜031）。
- **ヘッダー**: delta-design-header-paddle.md の寸法の不変条件（幅 1024・360・320px）／パドルが先頭・48px・名前「ピックルボール」／1〜9回目は何も変わらず10回目で遷移（時刻を差し替えた数え直しを含む）／開発者ページへ移っても運営のログイン状態が残る／ログイン画面にはない／公開ページのパドルが変わらない（AC-032〜039）。
- **コート数**: delta-design-court-default.md 3（AC-013〜017）。

## 3. 前の変更WFのレビューで出た注意点への対応
- **並列作業でのチェック表の書き込み衝突**: (a) タスクリストを、**同じウェーブで同じファイル（実装・試験）を複数のタスクが触らない**ように分け、ウェーブを明記する（delta-task-list.md）。(b) `impl-process-checklist.md` は「1工程=1行」で、各担当は**自分の行だけ**を `str_replace` で更新し、ファイル全体を書き戻さない（更新の前にファイルを読み直す）。タスクリストの状態行・フェーズレポートの追記も、全体の書き戻しをせず、追記（`fs_append`）か該当行の `str_replace` にする。(c) 前の変更WFで、並行する実行者の書き込みで記録が失われた事例（violation-history #121）があるため、チェック表・タスクリストは各ウェーブの開始前に `.aide/tmp/` へ控えを作る（Node で複製。git は使わない）。
- **CI のフォントで幅が縮む**: 試験は、絶対のピクセル幅（文字の幅に依存する値）で厳密に比べない。幾何的な不変条件（重なり・はみ出し・最小サイズ・横スクロールなし）と、em 換算の余裕のある下限（チーム名 40px）で検査する。省略の検査には、どのフォントでもあふれる長さの名前（60文字）を使う。タブバーの4項目の等分は「各項目が `幅/4` に近い（±1px）」で検査し、文字が欠けないことは `scrollWidth <= clientWidth` で検査する。
- **同一ファイルの CSS**: `admin.css` の変更（ヘッダー・パドル・選択欄）は1つの親タスク（D-020）にまとめ、他のタスクは触らない。

## 4. 公開の順序（AC-046。手順書 `docs/operations-checklist.md` に書く）
1. プルリクエストで全検査（型・lint・単体・ブラウザ・`check:dist`・`db-test`〔`supabase db reset` で12本を空のDBへ適用し pgTAP・統合試験・移行リハーサル〕）が成功する。
2. **本番の DB へ12本目を適用する**（開発者が手元の PC から `supabase db push --db-url`。PIN は関与しない。CI に本番の資格情報は渡さない）。
3. `scripts/smoke-prod-rpc.mjs`（手順11）で本番の `list_team_choices` を確認する。
4. `main` へマージして画面を公開する（`deploy` は `main` への push のとき）。
5. 公開後、ログイン画面でチームが選べること・「QR」が出ること・パドルを確認する（実機の確認はユーザー実施）。
- **先に画面を公開すると**、画面が新しい関数を呼べず、チーム一覧を読み込めない（ログインできなくなる）。追加のみのため、DB 適用後に画面の公開が遅れても旧版は動く。
- **懸念（approach.md 引き継ぎ）**: 手順2は `PROD_DB_URL`（手元 PC の資格情報）が必要。公開まで進める担当が使えるかをフェーズ2の外で確認する（使えなければ手順2の直前で止まる）。

## 5. 変更しないもの
公開ページの表示・動作（`presentation/viewer`・`application/viewer`・`get_team`・`get_snapshot`・`get_practice_view`）、認証の中核（`AdminSession`・トークン・`team_login`・失敗ロック）、開発者ページ、練習のドメイン・ペア決めの規則・サーバーの練習の関数、成績の画面（一時停止のまま）、交流戦の進行・編集・取込・設定の画面。
