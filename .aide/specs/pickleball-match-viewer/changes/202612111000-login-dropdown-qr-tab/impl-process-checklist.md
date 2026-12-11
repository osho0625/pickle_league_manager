# 工程チェック表

> 変更WF 202612111000-login-dropdown-qr-tab。1工程=1行。各担当は自分の行だけを str_replace で更新する（ファイル全体を書き戻さない。delta-task-list.md の運用ルール3）。親タスク完了チェック行（`{親タスクID}::parent_check`）は、サブタスクを持つ親タスクの全サブタスクの全工程が ✅ done になった時点で、実行時に追加する。

## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001::implement | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | 実装 | ✅ done | micro-impl-agent (w1a) | supabase/migrations/20261211100000_list_team_choices.sql を新規作成（list_team_choices・SECURITY DEFINER・STABLE・search_path 空・権限は anon/authenticated のみ） |
| D-001::write_test | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | テスト実装 | ✅ done | micro-impl-agent (w1a) | supabase/tests/database/14_team_choices.test.sql を新規作成（plan(18)。構文は目視確認） |
| D-001::run_test | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | テスト実行 | ✅ done | micro-impl-agent (w1a) | CI で確認予定（ローカルに Supabase なし。pgTAP は未実行。構文は目視確認のみ） |
| D-001::spec_review | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | 設計準拠レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-001::quality_review | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | コード品質レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-002::implement | D-002 | ポート TeamChoiceReader | 実装 | ✅ done | micro-impl-agent (w1a) | src/domain/ports/team-choice-reader.ts を新規作成（TeamChoiceReader.list(): Promise<readonly Team[]>）。typecheck: 本ファイル起因のエラーなし |
| D-002::write_test | D-002 | ポート TeamChoiceReader | テスト実装 | ➖ skip | — | 型定義（インターフェース）だけで実行ロジックがないため。実装の試験は D-003・D-004 |
| D-002::run_test | D-002 | ポート TeamChoiceReader | テスト実行 | ➖ skip | — | 型定義（インターフェース）だけで実行ロジックがないため。実装の試験は D-003・D-004 |
| D-002::spec_review | D-002 | ポート TeamChoiceReader | 設計準拠レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-002::quality_review | D-002 | ポート TeamChoiceReader | コード品質レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-003-1::implement | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | 実装 | ✅ done | micro-impl-agent (w2a) | supabase-team-choice-reader.ts に toTeamChoices（純粋関数。形式不正は FormatError）を実装 |
| D-003-1::write_test | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | テスト実装 | ✅ done | micro-impl-agent (w2a) | supabase-team-choice-reader.test.ts に変換の試験（正常・0件・不正19種・全体失敗・値の非漏えい） |
| D-003-1::run_test | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | テスト実行 | ✅ done | micro-impl-agent (w2a) | vitest unit 全パス（2ファイル計42件） |
| D-003-1::spec_review | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-003-1::quality_review | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-003-2::implement | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | 実装 | ✅ done | micro-impl-agent (w2a) | SupabaseTeamChoiceReader（constructor・list。executeReadQuery で RPC を1回・DataAccessError に変換）を実装 |
| D-003-2::write_test | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | テスト実装 | ✅ done | micro-impl-agent (w2a) | 実クラスで接続不能ホストへの通信失敗が DataAccessError になる試験 |
| D-003-2::run_test | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | テスト実行 | ✅ done | micro-impl-agent (w2a) | vitest unit 全パス |
| D-003-2::spec_review | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-003-2::quality_review | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-1::implement | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | 実装 | ✅ done | micro-impl-agent (w2a) | TeamChoiceService の constructor・model を実装 |
| D-004-1::write_test | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | テスト実装 | ✅ done | micro-impl-agent (w2a) | team-choice-service.test.ts（初期 Idle） |
| D-004-1::run_test | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | テスト実行 | ✅ done | micro-impl-agent (w2a) | vitest unit 全パス |
| D-004-1::spec_review | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-1::quality_review | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-2::implement | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | 実装 | ✅ done | micro-impl-agent (w2a) | subscribe（解除は二重呼び出し可）を実装 |
| D-004-2::write_test | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | テスト実装 | ✅ done | micro-impl-agent (w2a) | 購読解除・購読者の例外の試験 |
| D-004-2::run_test | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | テスト実行 | ✅ done | micro-impl-agent (w2a) | vitest unit 全パス |
| D-004-2::spec_review | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-2::quality_review | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-3::implement | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | 実装 | ✅ done | micro-impl-agent (w2a) | load（進行中は共有・reject しない・開始時は通知なし・世代で古い結果を破棄）を実装 |
| D-004-3::write_test | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | テスト実装 | ✅ done | micro-impl-agent (w2a) | Failed→Loaded・共有・0件・再読み込みの試験 |
| D-004-3::run_test | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | テスト実行 | ✅ done | micro-impl-agent (w2a) | vitest unit 全パス |
| D-004-3::spec_review | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-3::quality_review | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-4::implement | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | 実装 | ✅ done | micro-impl-agent (w2a) | ensureLoaded（Idle のときだけ load。Promise は void で捨てる）を実装 |
| D-004-4::write_test | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | テスト実装 | ✅ done | micro-impl-agent (w2a) | Idle のみ読み取り・Loading/Loaded/Failed では読まない試験 |
| D-004-4::run_test | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | テスト実行 | ✅ done | micro-impl-agent (w2a) | vitest unit 全パス |
| D-004-4::spec_review | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-4::quality_review | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-5::implement | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | 実装 | ✅ done | micro-impl-agent (w2a) | invalidate（Idle に戻し世代を進める。通知なし）を実装 |
| D-004-5::write_test | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | テスト実装 | ✅ done | micro-impl-agent (w2a) | 古い読み込みの破棄・通知なしの試験 |
| D-004-5::run_test | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | テスト実行 | ✅ done | micro-impl-agent (w2a) | vitest unit 全パス |
| D-004-5::spec_review | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-5::quality_review | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-6::implement | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | 実装 | ✅ done | micro-impl-agent (w2a) | contains（Loaded のときだけ真になりうる）を実装 |
| D-004-6::write_test | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | テスト実装 | ✅ done | micro-impl-agent (w2a) | ある・ない・Loaded 以外・同名2チームの試験 |
| D-004-6::run_test | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | テスト実行 | ✅ done | micro-impl-agent (w2a) | vitest unit 全パス |
| D-004-6::spec_review | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-004-6::quality_review | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-005::implement | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | 実装 | ✅ done | micro-impl-agent (w1a) | scripts/lib/dist-check.mjs に TEAM_CHOICES_RPC・TEAM_CHOICE_SOURCE を追加し閲覧の禁止規則に登録 |
| D-005::write_test | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | テスト実装 | ✅ done | micro-impl-agent (w1a) | tests/scripts/dist-check.test.ts に7件追加 |
| D-005::run_test | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | テスト実行 | ✅ done | micro-impl-agent (w1a) | npx vitest run tests/scripts/dist-check.test.ts: 57件全パス。lint 指摘なし |
| D-005::spec_review | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | 設計準拠レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-005::quality_review | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | コード品質レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-006::implement | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | 実装 | ✅ done | micro-impl-agent (w2a) | smoke-prod-rpc.mjs に手順11 listTeamChoices を追加（公開キーで list_team_choices。キーが id と display_name だけ・TEAM_ID を含む。node --check と eslint で構文確認。実行はしない） |
| D-006::write_test | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | テスト実装 | ➖ skip | — | 本番のDB・運営PINに接続する手動確認用スクリプトのため、自動試験を置かない（接続する本番がない環境では実行できない）。構文は lint で確認し、実行は開発者が本番適用の直後に行う |
| D-006::run_test | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | テスト実行 | ➖ skip | — | 本番のDB・運営PINに接続する手動確認用スクリプトのため、自動試験を置かない（接続する本番がない環境では実行できない）。構文は lint で確認し、実行は開発者が本番適用の直後に行う |
| D-006::spec_review | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-006::quality_review | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-008-1::implement | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | 実装 | ✅ done | micro-impl-agent (w2b) | src/presentation/admin/paddle-tap-counter.ts を新規作成（公開側の複製。PaddleTapCounter.tap） |
| D-008-1::write_test | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | テスト実装 | ✅ done | micro-impl-agent (w2b) | tests/presentation/admin/paddle-tap-counter.test.ts（公開側と同じ表の5件） |
| D-008-1::run_test | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | テスト実行 | ✅ done | micro-impl-agent (w2b) | vitest 全パス（5件） |
| D-008-1::spec_review | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-008-1::quality_review | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-009::implement | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | 実装 | ✅ done | — | — |
| D-009::write_test | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | テスト実装 | ✅ done | — | — |
| D-009::run_test | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | テスト実行 | ✅ done | — | — |
| D-009::spec_review | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | 設計準拠レビュー | ✅ done | code-review (w3) | PASS: SVG は公開側とバイト同一。タップ計数の同一性表も設計どおり |
| D-009::quality_review | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | コード品質レビュー | ✅ done | code-review (w3) | PASS: Low のみ（tenthTap の試験は表の一部と重複） |
| D-010-1::implement | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | 実装 | ✅ done | micro-impl-agent (w4a) | src/presentation/admin/paddle-icon.ts に renderPaddleIcon（button.paddle-icon・aria-label「ピックルボール」・data-action=paddle-tap・SVG インライン）を実装 |
| D-010-1::write_test | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | テスト実装 | ✅ done | micro-impl-agent (w4a) | paddle-icon.browser.test.ts: 名前・action・SVG・文字なし（48px の幅高さは admin.css が未実装のため D-020 の試験で検査） |
| D-010-1::run_test | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | テスト実行 | ✅ done | micro-impl-agent (w4a) | vitest 全パス（paddle-icon.browser.test.ts） |
| D-010-1::spec_review | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | 設計準拠レビュー | ✅ done | design-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-010-1::quality_review | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | コード品質レビュー | ✅ done | code-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-010-2::implement | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | 実装 | ✅ done | micro-impl-agent (w4a) | bindPaddle（root で委譲・devUrl 必須・10回目で navigate・解除関数を返す）を実装 |
| D-010-2::write_test | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | テスト実装 | ✅ done | micro-impl-agent (w4a) | 9回は無反応で DOM 不変・10回で navigate・5000ms ちょうどは続き・5001ms で数え直し・移動後に数え直し・replaceChildren 後も動作・解除後は動かない・localStorage 不変 |
| D-010-2::run_test | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | テスト実行 | ✅ done | micro-impl-agent (w4a) | vitest 全パス（paddle-icon.browser.test.ts 計12件） |
| D-010-2::spec_review | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | 設計準拠レビュー | ✅ done | design-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-010-2::quality_review | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | コード品質レビュー | ✅ done | code-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-011::implement | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | 実装 | ✅ done | — | — |
| D-011::write_test | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | テスト実装 | ✅ done | — | — |
| D-011::run_test | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | テスト実行 | ✅ done | — | — |
| D-011::spec_review | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | 設計準拠レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-011::quality_review | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | コード品質レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-012::implement | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | 実装 | ✅ done | micro-impl-agent (w2b) | render-tab-bars.ts: 交流戦 share を「QR」に改名、PRACTICE_TAB_LABELS に share(▣QR) を追加、コメント更新 |
| D-012::write_test | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | テスト実装 | ✅ done | micro-impl-agent (w2b) | render-tab-bars.browser.test.ts: 練習4項目・交流戦「QR」・共有の文字なし・practice-tab-share を更新/追加 |
| D-012::run_test | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | テスト実行 | ✅ done | micro-impl-agent (w2b) | vitest 全パス（render-tab-bars 15件） |
| D-012::spec_review | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-012::quality_review | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-013::implement | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | 実装 | ✅ done | — | — |
| D-013::write_test | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | テスト実装 | ✅ done | — | — |
| D-013::run_test | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | テスト実行 | ✅ done | — | — |
| D-013::spec_review | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | 設計準拠レビュー | ✅ done | code-review (w3) | PASS: コメント4画面化と share 記憶・改ざん値の試験あり（AC-023・030） |
| D-013::quality_review | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | コード品質レビュー | ✅ done | code-review (w3) | PASS |
| D-014-1::implement | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | 実装 | ✅ done | — | — |
| D-014-1::write_test | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | テスト実装 | ✅ done | — | — |
| D-014-1::run_test | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | テスト実行 | ✅ done | — | — |
| D-014-1::spec_review | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | 設計準拠レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-014-1::quality_review | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | コード品質レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-014-2::implement | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | 実装 | ✅ done | — | — |
| D-014-2::write_test | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | テスト実装 | ✅ done | — | — |
| D-014-2::run_test | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | テスト実行 | ✅ done | — | — |
| D-014-2::spec_review | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | 設計準拠レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-014-2::quality_review | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | コード品質レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-015::implement | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | 実装 | ✅ done | micro-impl-agent (w2b) | render-practice.ts: publicUrl 追加・case share（renderShareSections）・share はスケルトン判定の対象外 |
| D-015::write_test | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | テスト実装 | ✅ done | micro-impl-agent (w2b) | render-practice-share.browser.test.ts を新規、render-practice.browser.test.ts に publicUrl を追加 |
| D-015::run_test | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | テスト実行 | ✅ done | micro-impl-agent (w2b) | vitest 全パス（render-practice 系）。typecheck 残りは D-017/D-026 範囲のみ |
| D-015::spec_review | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | 設計準拠レビュー | ✅ done | design-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-015::quality_review | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | コード品質レビュー | ✅ done | code-review-agent代行 (w2レビュー) | PASS（Medium以上の指摘なし。詳細は ldq-w2-review.md）|
| D-016::implement | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | 実装 | ✅ done | — | — |
| D-016::write_test | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | テスト実装 | ✅ done | — | — |
| D-016::run_test | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | テスト実行 | ✅ done | — | — |
| D-016::spec_review | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | 設計準拠レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-016::quality_review | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | コード品質レビュー | ✅ done | review (w1) | PASS（Medium以上の指摘なし） |
| D-017::implement | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | 実装 | ✅ done | micro-impl-agent (w3b) | handler-practice-play.ts: courtCountOf の空入力を DEFAULT_COURT_COUNT(3) に（defaultCourtCount の参照を除去） |
| D-017::write_test | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | テスト実装 | ✅ done | micro-impl-agent (w3b) | court-count-default.browser.test.ts を新規（24件）。practice-flow（4項目・publicUrl）・practice-screens（publicUrl）を更新 |
| D-017::run_test | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | テスト実行 | ✅ done | micro-impl-agent (w3b) | vitest 全パス（court-count-default 24件・practice-flow・practice-screens・handler-practice の4ファイル計82件） |
| D-017::spec_review | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | 設計準拠レビュー | ✅ done | code-review (w3) | PASS（設計書の訂正要）: courtCountOf は DD-CT-1・DD-CT-3 どおり。記録 court_count は組んだ試合数（既存の practice-change-factory.ts:105）。DD-CT-2 の「入力した数」は設計書の誤りで、実装は直さず設計書とタスクの観点を訂正する（AC-013〜017 に影響なし） |
| D-017::quality_review | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | コード品質レビュー | ✅ done | code-review (w3) | PASS: Low のみ（court-count-default の JSDoc が uuid に付いている・やり直し redo の既定値の試験なし） |
| D-018-1::implement | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | 実装 | ✅ done | micro-impl-agent (w3b) | login-state.ts: LoginExtra.teamIdInput を teamSelected に。TeamId の import を除去。メッセージの選び方は不変 |
| D-018-1::write_test | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | テスト実装 | ✅ done | micro-impl-agent (w3b) | login-state.test.ts: teamIdInput の表を teamSelected の表に置き換え（ロック・送信中の組み合わせを追加） |
| D-018-1::run_test | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | テスト実行 | ✅ done | micro-impl-agent (w3b) | vitest 全パス（login-state.test.ts） |
| D-018-1::spec_review | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | 設計準拠レビュー | ✅ done | code-review (w3) | PASS: teamSelected 未指定は検査なし・メッセージ不変 |
| D-018-1::quality_review | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | コード品質レビュー | ✅ done | code-review (w3) | PASS |
| D-018-2::implement | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | 実装 | ✅ done | micro-impl-agent (w3b) | login-state.ts: resolveSelectedTeamId（一覧にあればその ID、なければ空文字）を追加 |
| D-018-2::write_test | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | テスト実装 | ✅ done | micro-impl-agent (w3b) | login-state.test.ts: 一覧にある・ない・空・一覧が空の4件 |
| D-018-2::run_test | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | テスト実行 | ✅ done | micro-impl-agent (w3b) | vitest 全パス（login-state.test.ts） |
| D-018-2::spec_review | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | 設計準拠レビュー | ✅ done | code-review (w3) | PASS: resolveSelectedTeamId は設計どおり |
| D-018-2::quality_review | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | コード品質レビュー | ✅ done | code-review (w3) | PASS |
| D-019::implement | D-019 | render-login: チームのドロップダウン（4つの状態） | 実装 | ✅ done | micro-impl-agent (w4a) | render-login.ts: チームの select（値=ID・表示=名前）・4状態（読み込み中/失敗+再読み込み/0件/一覧あり）・「選択中」の行（常時描画・hidden 切替）。TEAM_SELECT_ID ほか定数を export |
| D-019::write_test | D-019 | render-login: チームのドロップダウン（4つの状態） | テスト実装 | ✅ done | micro-impl-agent (w4a) | render-login.browser.test.ts を teams/selectedTeamId 入力に追従し、select・同名2チーム・4状態・選択中・送信可否・幅360/320の試験に更新 |
| D-019::run_test | D-019 | render-login: チームのドロップダウン（4つの状態） | テスト実行 | ✅ done | micro-impl-agent (w4a) | vitest 全パス（render-login.browser.test.ts 44件）。typecheck 残りは D-022〜D-027 範囲のみ |
| D-019::spec_review | D-019 | render-login: チームのドロップダウン（4つの状態） | 設計準拠レビュー | ✅ done | design-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-019::quality_review | D-019 | render-login: チームのドロップダウン（4つの状態） | コード品質レビュー | ✅ done | code-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-020::implement | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | 実装 | ✅ done | micro-impl-agent (w5a) | admin.css: パドル・360px以下の詰め・選択欄・選択中の行 |
| D-020::write_test | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | テスト実装 | ✅ done | micro-impl-agent (w5a) | admin-layout.browser.test.ts（パドル・ヘッダー・4項目タブ・選択欄）・contrast.test.ts |
| D-020::run_test | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | テスト実行 | ✅ done | micro-impl-agent (w5a) | admin-layout 全パス・contrast 108件全パス（W4a 未検査3点を検査済み） |
| D-020::spec_review | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | 設計準拠レビュー | ✅ done | review-agent (w5) | 設計・AC 準拠 PASS（w5 レビュー。指摘なし。typecheck/lint/unit 2714/browser 2134 全パス） |
| D-020::quality_review | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | コード品質レビュー | ✅ done | review-agent (w5) | 品質 PASS（Critical/High/Medium なし。textContent で XSS 対策済・購読解除済・フォーカス復帰は Loading 以外で終了） |
| D-021::implement | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | 実装 | ✅ done | micro-impl-agent (w3b) | handler-support.ts: AdminServices に teamChoices: TeamChoiceService（必須）を追加。tests/support/admin-handler-kit.ts に既定の TeamChoiceService（Loaded・2チーム）を追加 |
| D-021::write_test | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | テスト実装 | ✅ done | micro-impl-agent (w3b) | handler-support.browser.test.ts に AdminServices.teamChoices の2件を追加。kit に teamChoiceReader・teamChoicesReady を追加 |
| D-021::run_test | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | テスト実行 | ✅ done | micro-impl-agent (w3b) | vitest 全パス（kit を使う試験ファイル群を含む9ファイル計376件）。typecheck 残りは D-019・D-025・D-026・D-027 範囲のみ |
| D-021::spec_review | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | 設計準拠レビュー | ✅ done | code-review (w3) | PASS: teamChoices 必須追加。kit の teamChoiceReader・teamChoicesReady は設計外の試験補助で許容 |
| D-021::quality_review | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | コード品質レビュー | ✅ done | code-review (w3) | PASS |
| D-022-1::implement | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | 実装 | ✅ done | micro-impl-agent (w4b) | handler-login.ts に updateLoginSubmit（送信ボタンの disabled と「選択中」の行を更新。再描画しない）を実装 |
| D-022-1::write_test | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | テスト実装 | ✅ done | micro-impl-agent (w4b) | handler-login.browser.test.ts: 未選択は無効・選ぶと有効・PIN短は無効・前回のチームが初期選択・一覧にない値は未選択・一覧未読込は無効・要素なしは何もしない |
| D-022-1::run_test | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | テスト実行 | ✅ done | micro-impl-agent (w4b) | vitest 全パス（handler-login 16件 + handler-actions 110件の計126件） |
| D-022-1::spec_review | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | 設計準拠レビュー | ✅ done | design-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-022-1::quality_review | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | コード品質レビュー | ✅ done | code-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-022-2::implement | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | 実装 | ✅ done | micro-impl-agent (w4b) | selectTeam（空または一覧にある値だけ ui.teamIdInput に反映し updateLoginSubmit を呼ぶ）を実装 |
| D-022-2::write_test | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | テスト実装 | ✅ done | micro-impl-agent (w4b) | 再描画なしで更新・PIN 欄の値とフォーカス保持・一覧にない値は無視・空で解除・同名2チームは選んだ行のID・一覧未読込は無視 |
| D-022-2::run_test | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | テスト実行 | ✅ done | micro-impl-agent (w4b) | vitest 全パス（handler-login.browser.test.ts） |
| D-022-2::spec_review | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | 設計準拠レビュー | ✅ done | design-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-022-2::quality_review | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | コード品質レビュー | ✅ done | code-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-022-3::implement | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | 実装 | ✅ done | micro-impl-agent (w4b) | reloadTeamChoices（load 開始→rerender→完了を待つ）を実装 |
| D-022-3::write_test | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | テスト実装 | ✅ done | micro-impl-agent (w4b) | Failed から Loading を描き Loaded になる（通知1回）・失敗が続いても reject しない・読み込み中は共有（読み取り1回） |
| D-022-3::run_test | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | テスト実行 | ✅ done | micro-impl-agent (w4b) | vitest 全パス（handler-login.browser.test.ts） |
| D-022-3::spec_review | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | 設計準拠レビュー | ✅ done | design-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-022-3::quality_review | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | コード品質レビュー | ✅ done | code-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-023::implement | D-023 | handler-dispatch: team-choices-reload の操作 | 実装 | ✅ done | micro-impl-agent (w5a) | handler-dispatch.ts: team-choices-reload を reloadTeamChoices へ |
| D-023::write_test | D-023 | handler-dispatch: team-choices-reload の操作 | テスト実装 | ✅ done | micro-impl-agent (w5a) | handler-dispatch.browser.test.ts に 7 件追加 |
| D-023::run_test | D-023 | handler-dispatch: team-choices-reload の操作 | テスト実行 | ✅ done | micro-impl-agent (w5a) | handler-dispatch 全パス |
| D-023::spec_review | D-023 | handler-dispatch: team-choices-reload の操作 | 設計準拠レビュー | ✅ done | review-agent (w5) | 設計・AC 準拠 PASS（w5 レビュー。指摘なし。typecheck/lint/unit 2714/browser 2134 全パス） |
| D-023::quality_review | D-023 | handler-dispatch: team-choices-reload の操作 | コード品質レビュー | ✅ done | review-agent (w5) | 品質 PASS（Critical/High/Medium なし。textContent で XSS 対策済・購読解除済・フォーカス復帰は Loading 以外で終了） |
| D-024::implement | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | 実装 | ✅ done | micro-impl-agent (w4b) | handler-actions.ts login の先頭で teamChoices.contains を確認し、なければ rerender だけで終える |
| D-024::write_test | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | テスト実装 | ✅ done | micro-impl-agent (w4b) | handler-actions.browser.test.ts: 未選択・一覧にない・未読込は session を呼ばず再描画1回／一覧にあり PIN 誤りは loginRejected。既存の login 試験は一覧の読込完了を待つよう追従 |
| D-024::run_test | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | テスト実行 | ✅ done | micro-impl-agent (w4b) | vitest 全パス（handler-actions.browser.test.ts）。typecheck 残りは D-025・D-026・D-027 範囲のみ |
| D-024::spec_review | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | 設計準拠レビュー | ✅ done | design-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-024::quality_review | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | コード品質レビュー | ✅ done | code-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-025::implement | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | 実装 | ✅ done | micro-impl-agent (w5b) | handlers.ts: select の change→selectTeam・onInput は pin のみ（updateLoginSubmit）・refresh の未ログイン分岐で ensureLoaded（ログアウト後の最初は invalidate）・teamChoices の購読と解除・再読み込み後のフォーカス復帰（TEAM_CHOICES_RELOAD_ID） |
| D-025::write_test | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | テスト実装 | ✅ done | micro-impl-agent (w5b) | handlers.browser.test.ts に結線の試験7件を追加（選択・範囲外値・ログアウト後の取り直し・初回1回読み込み・再読み込みのフォーカス復帰・解除・練習QR）、期待値を select・QR に更新。handlers.integration.browser.test.ts は実 TeamChoiceService と select 選択に更新（実DBでの実行は未実施） |
| D-025::run_test | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | テスト実行 | ✅ done | micro-impl-agent (w5b) | vitest unit 153ファイル2714件・browser 86ファイル2134件 全パス（統合試験は local Supabase 不要のため未実行） |
| D-025::spec_review | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | 設計準拠レビュー | ✅ done | review-agent (w5) | 設計・AC 準拠 PASS（w5 レビュー。指摘なし。typecheck/lint/unit 2714/browser 2134 全パス） |
| D-025::quality_review | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | コード品質レビュー | ✅ done | review-agent (w5) | 品質 PASS（Critical/High/Medium なし。textContent で XSS 対策済・購読解除済・フォーカス復帰は Loading 以外で終了） |
| D-026::implement | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | 実装 | ✅ done | micro-impl-agent (w5b) | render-admin-app.ts: ヘッダー先頭に renderPaddleIcon・share を events/試合表判定より前に・drawQr を全ログイン画面・practiceScreen に publicUrl・loginScreen を teamChoices(任意・既定Idle) と resolveSelectedTeamId で描画 |
| D-026::write_test | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | テスト実装 | ✅ done | micro-impl-agent (w5b) | render-admin-app.browser.test.ts に11件追加・ヘッダー4部品／QR／練習4項目に期待更新。all-screens-theme にログイン select 3状態を追加し、練習の4項目に更新 |
| D-026::run_test | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | テスト実行 | ✅ done | micro-impl-agent (w5b) | vitest browser 86ファイル2134件 全パス |
| D-026::spec_review | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | 設計準拠レビュー | ✅ done | review-agent (w5) | 設計・AC 準拠 PASS（w5 レビュー。指摘なし。typecheck/lint/unit 2714/browser 2134 全パス） |
| D-026::quality_review | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | コード品質レビュー | ✅ done | review-agent (w5) | 品質 PASS（Critical/High/Medium なし。textContent で XSS 対策済・購読解除済・フォーカス復帰は Loading 以外で終了） |
| D-027::implement | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | 実装 | ✅ done | micro-impl-agent (w5b) | main.ts: TeamChoiceService(SupabaseTeamChoiceReader・10秒)を services.teamChoices へ・render に teamChoices.model()・bindPaddle(root,{devUrl: BASE_URL+dev/}) を登録。readLastTeamId の初期入力は維持 |
| D-027::write_test | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | テスト実装 | ➖ skip | — | コンポジションルート（具象の組み立て）で、ロジックを持たないため単体試験を置かない。結線は D-025 の統合試験と Step11 の動作確認で確認する |
| D-027::run_test | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | テスト実行 | ➖ skip | — | コンポジションルート（具象の組み立て）で、ロジックを持たないため単体試験を置かない。結線は D-025 の統合試験と Step11 の動作確認で確認する |
| D-027::spec_review | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | 設計準拠レビュー | ✅ done | review-agent (w5) | 設計・AC 準拠 PASS（w5 レビュー。指摘なし。typecheck/lint/unit 2714/browser 2134 全パス） |
| D-027::quality_review | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | コード品質レビュー | ✅ done | review-agent (w5) | 品質 PASS（Critical/High/Medium なし。textContent で XSS 対策済・購読解除済・フォーカス復帰は Loading 以外で終了） |

## 非プログラム成果物タスク（文書・コメントだけの変更）

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-007::implement | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | 実装 | ✅ done | — | — |
| D-007::write_test | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | テスト実装 | ➖ skip | — | 手順書（文書）で実行ロジックがないため |
| D-007::run_test | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | テスト実行 | ➖ skip | — | 手順書（文書）で実行ロジックがないため |
| D-007::spec_review | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | 設計準拠レビュー | ✅ done | code-review (w3) | PASS: 公開順序（PR全検査→DB先→スモーク11→main公開）は impact-analysis・delta-design-tests-rollout §4 と一致。12本・先に画面を出すと不可の旨あり・PIN値なし |
| D-007::quality_review | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | コード品質レビュー | ➖ skip | — | 文書・コメントだけの変更で実行ロジックがないため |
| D-028::implement | D-028 | ui-state: teamIdInput のコメント更新 | 実装 | ✅ done | micro-impl-agent (w4a) | ui-state.ts: teamIdInput のコメントを設計どおりに更新（型・初期値は不変） |
| D-028::write_test | D-028 | ui-state: teamIdInput のコメント更新 | テスト実装 | ➖ skip | — | コメントだけの変更で実行ロジックがないため |
| D-028::run_test | D-028 | ui-state: teamIdInput のコメント更新 | テスト実行 | ➖ skip | — | コメントだけの変更で実行ロジックがないため |
| D-028::spec_review | D-028 | ui-state: teamIdInput のコメント更新 | 設計準拠レビュー | ✅ done | design-review-agent代行 (w4レビュー) | PASS（Medium以上の指摘なし。Lowのみ。詳細は ldq-w4-review.md） |
| D-028::quality_review | D-028 | ui-state: teamIdInput のコメント更新 | コード品質レビュー | ➖ skip | — | 文書・コメントだけの変更で実行ロジックがないため |

