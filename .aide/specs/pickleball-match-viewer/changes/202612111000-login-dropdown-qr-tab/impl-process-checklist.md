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
| D-001::implement | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | 実装 | ⬜ todo | — | — |
| D-001::write_test | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | テスト実装 | ⬜ todo | — | — |
| D-001::run_test | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | テスト実行 | ⬜ todo | — | — |
| D-001::spec_review | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | 設計準拠レビュー | ⬜ todo | — | — |
| D-001::quality_review | D-001 | 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP | コード品質レビュー | ⬜ todo | — | — |
| D-002::implement | D-002 | ポート TeamChoiceReader | 実装 | ⬜ todo | — | — |
| D-002::write_test | D-002 | ポート TeamChoiceReader | テスト実装 | ➖ skip | — | 型定義（インターフェース）だけで実行ロジックがないため。実装の試験は D-003・D-004 |
| D-002::run_test | D-002 | ポート TeamChoiceReader | テスト実行 | ➖ skip | — | 型定義（インターフェース）だけで実行ロジックがないため。実装の試験は D-003・D-004 |
| D-002::spec_review | D-002 | ポート TeamChoiceReader | 設計準拠レビュー | ⬜ todo | — | — |
| D-002::quality_review | D-002 | ポート TeamChoiceReader | コード品質レビュー | ⬜ todo | — | — |
| D-003-1::implement | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | 実装 | ⬜ todo | — | — |
| D-003-1::write_test | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | テスト実装 | ⬜ todo | — | — |
| D-003-1::run_test | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | テスト実行 | ⬜ todo | — | — |
| D-003-1::spec_review | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | 設計準拠レビュー | ⬜ todo | — | — |
| D-003-1::quality_review | D-003-1 | SupabaseTeamChoiceReader と toTeamChoices／toTeamChoices | コード品質レビュー | ⬜ todo | — | — |
| D-003-2::implement | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | 実装 | ⬜ todo | — | — |
| D-003-2::write_test | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | テスト実装 | ⬜ todo | — | — |
| D-003-2::run_test | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | テスト実行 | ⬜ todo | — | — |
| D-003-2::spec_review | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | 設計準拠レビュー | ⬜ todo | — | — |
| D-003-2::quality_review | D-003-2 | SupabaseTeamChoiceReader と toTeamChoices／SupabaseTeamChoiceReader.list | コード品質レビュー | ⬜ todo | — | — |
| D-004-1::implement | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | 実装 | ⬜ todo | — | — |
| D-004-1::write_test | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | テスト実装 | ⬜ todo | — | — |
| D-004-1::run_test | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | テスト実行 | ⬜ todo | — | — |
| D-004-1::spec_review | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | 設計準拠レビュー | ⬜ todo | — | — |
| D-004-1::quality_review | D-004-1 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／model | コード品質レビュー | ⬜ todo | — | — |
| D-004-2::implement | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | 実装 | ⬜ todo | — | — |
| D-004-2::write_test | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | テスト実装 | ⬜ todo | — | — |
| D-004-2::run_test | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | テスト実行 | ⬜ todo | — | — |
| D-004-2::spec_review | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | 設計準拠レビュー | ⬜ todo | — | — |
| D-004-2::quality_review | D-004-2 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／subscribe | コード品質レビュー | ⬜ todo | — | — |
| D-004-3::implement | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | 実装 | ⬜ todo | — | — |
| D-004-3::write_test | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | テスト実装 | ⬜ todo | — | — |
| D-004-3::run_test | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | テスト実行 | ⬜ todo | — | — |
| D-004-3::spec_review | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | 設計準拠レビュー | ⬜ todo | — | — |
| D-004-3::quality_review | D-004-3 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／load | コード品質レビュー | ⬜ todo | — | — |
| D-004-4::implement | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | 実装 | ⬜ todo | — | — |
| D-004-4::write_test | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | テスト実装 | ⬜ todo | — | — |
| D-004-4::run_test | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | テスト実行 | ⬜ todo | — | — |
| D-004-4::spec_review | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | 設計準拠レビュー | ⬜ todo | — | — |
| D-004-4::quality_review | D-004-4 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／ensureLoaded | コード品質レビュー | ⬜ todo | — | — |
| D-004-5::implement | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | 実装 | ⬜ todo | — | — |
| D-004-5::write_test | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | テスト実装 | ⬜ todo | — | — |
| D-004-5::run_test | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | テスト実行 | ⬜ todo | — | — |
| D-004-5::spec_review | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | 設計準拠レビュー | ⬜ todo | — | — |
| D-004-5::quality_review | D-004-5 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／invalidate | コード品質レビュー | ⬜ todo | — | — |
| D-004-6::implement | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | 実装 | ⬜ todo | — | — |
| D-004-6::write_test | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | テスト実装 | ⬜ todo | — | — |
| D-004-6::run_test | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | テスト実行 | ⬜ todo | — | — |
| D-004-6::spec_review | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | 設計準拠レビュー | ⬜ todo | — | — |
| D-004-6::quality_review | D-004-6 | TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装／contains | コード品質レビュー | ⬜ todo | — | — |
| D-005::implement | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | 実装 | ⬜ todo | — | — |
| D-005::write_test | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | テスト実装 | ⬜ todo | — | — |
| D-005::run_test | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | テスト実行 | ⬜ todo | — | — |
| D-005::spec_review | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | 設計準拠レビュー | ⬜ todo | — | — |
| D-005::quality_review | D-005 | 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 | コード品質レビュー | ⬜ todo | — | — |
| D-006::implement | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | 実装 | ⬜ todo | — | — |
| D-006::write_test | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | テスト実装 | ➖ skip | — | 本番のDB・運営PINに接続する手動確認用スクリプトのため、自動試験を置かない（接続する本番がない環境では実行できない）。構文は lint で確認し、実行は開発者が本番適用の直後に行う |
| D-006::run_test | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | テスト実行 | ➖ skip | — | 本番のDB・運営PINに接続する手動確認用スクリプトのため、自動試験を置かない（接続する本番がない環境では実行できない）。構文は lint で確認し、実行は開発者が本番適用の直後に行う |
| D-006::spec_review | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | 設計準拠レビュー | ⬜ todo | — | — |
| D-006::quality_review | D-006 | 本番の動作確認スクリプトに手順11（チーム一覧）を追加 | コード品質レビュー | ⬜ todo | — | — |
| D-008-1::implement | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | 実装 | ⬜ todo | — | — |
| D-008-1::write_test | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | テスト実装 | ⬜ todo | — | — |
| D-008-1::run_test | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | テスト実行 | ⬜ todo | — | — |
| D-008-1::spec_review | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | 設計準拠レビュー | ⬜ todo | — | — |
| D-008-1::quality_review | D-008-1 | 運営側 PaddleTapCounter（公開側の複製）／tap | コード品質レビュー | ⬜ todo | — | — |
| D-009::implement | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | 実装 | ⬜ todo | — | — |
| D-009::write_test | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | テスト実装 | ⬜ todo | — | — |
| D-009::run_test | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | テスト実行 | ⬜ todo | — | — |
| D-009::spec_review | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | 設計準拠レビュー | ⬜ todo | — | — |
| D-009::quality_review | D-009 | 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 | コード品質レビュー | ⬜ todo | — | — |
| D-010-1::implement | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | 実装 | ⬜ todo | — | — |
| D-010-1::write_test | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | テスト実装 | ⬜ todo | — | — |
| D-010-1::run_test | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | テスト実行 | ⬜ todo | — | — |
| D-010-1::spec_review | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | 設計準拠レビュー | ⬜ todo | — | — |
| D-010-1::quality_review | D-010-1 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／renderPaddleIcon | コード品質レビュー | ⬜ todo | — | — |
| D-010-2::implement | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | 実装 | ⬜ todo | — | — |
| D-010-2::write_test | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | テスト実装 | ⬜ todo | — | — |
| D-010-2::run_test | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | テスト実行 | ⬜ todo | — | — |
| D-010-2::spec_review | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | 設計準拠レビュー | ⬜ todo | — | — |
| D-010-2::quality_review | D-010-2 | 運営側 paddle-icon（renderPaddleIcon・bindPaddle）／bindPaddle | コード品質レビュー | ⬜ todo | — | — |
| D-011::implement | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | 実装 | ⬜ todo | — | — |
| D-011::write_test | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | テスト実装 | ⬜ todo | — | — |
| D-011::run_test | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | テスト実行 | ⬜ todo | — | — |
| D-011::spec_review | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | 設計準拠レビュー | ⬜ todo | — | — |
| D-011::quality_review | D-011 | 練習の下部画面に share を追加（PRACTICE_VIEWS） | コード品質レビュー | ⬜ todo | — | — |
| D-012::implement | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | 実装 | ⬜ todo | — | — |
| D-012::write_test | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | テスト実装 | ⬜ todo | — | — |
| D-012::run_test | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | テスト実行 | ⬜ todo | — | — |
| D-012::spec_review | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | 設計準拠レビュー | ⬜ todo | — | — |
| D-012::quality_review | D-012 | 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 | コード品質レビュー | ⬜ todo | — | — |
| D-013::implement | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | 実装 | ⬜ todo | — | — |
| D-013::write_test | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | テスト実装 | ⬜ todo | — | — |
| D-013::run_test | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | テスト実行 | ⬜ todo | — | — |
| D-013::spec_review | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | 設計準拠レビュー | ⬜ todo | — | — |
| D-013::quality_review | D-013 | 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） | コード品質レビュー | ⬜ todo | — | — |
| D-014-1::implement | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | 実装 | ⬜ todo | — | — |
| D-014-1::write_test | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | テスト実装 | ⬜ todo | — | — |
| D-014-1::run_test | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | テスト実行 | ⬜ todo | — | — |
| D-014-1::spec_review | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | 設計準拠レビュー | ⬜ todo | — | — |
| D-014-1::quality_review | D-014-1 | 共有画面の本文を renderShareSections に切り出す／renderShareSections | コード品質レビュー | ⬜ todo | — | — |
| D-014-2::implement | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | 実装 | ⬜ todo | — | — |
| D-014-2::write_test | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | テスト実装 | ⬜ todo | — | — |
| D-014-2::run_test | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | テスト実行 | ⬜ todo | — | — |
| D-014-2::spec_review | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | 設計準拠レビュー | ⬜ todo | — | — |
| D-014-2::quality_review | D-014-2 | 共有画面の本文を renderShareSections に切り出す／renderShare | コード品質レビュー | ⬜ todo | — | — |
| D-015::implement | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | 実装 | ⬜ todo | — | — |
| D-015::write_test | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | テスト実装 | ⬜ todo | — | — |
| D-015::run_test | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | テスト実行 | ⬜ todo | — | — |
| D-015::spec_review | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | 設計準拠レビュー | ⬜ todo | — | — |
| D-015::quality_review | D-015 | 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） | コード品質レビュー | ⬜ todo | — | — |
| D-016::implement | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | 実装 | ⬜ todo | — | — |
| D-016::write_test | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | テスト実装 | ⬜ todo | — | — |
| D-016::run_test | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | テスト実行 | ⬜ todo | — | — |
| D-016::spec_review | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | 設計準拠レビュー | ⬜ todo | — | — |
| D-016::quality_review | D-016 | コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） | コード品質レビュー | ⬜ todo | — | — |
| D-017::implement | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | 実装 | ⬜ todo | — | — |
| D-017::write_test | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | テスト実装 | ⬜ todo | — | — |
| D-017::run_test | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | テスト実行 | ⬜ todo | — | — |
| D-017::spec_review | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | 設計準拠レビュー | ⬜ todo | — | — |
| D-017::quality_review | D-017 | コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 | コード品質レビュー | ⬜ todo | — | — |
| D-018-1::implement | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | 実装 | ⬜ todo | — | — |
| D-018-1::write_test | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | テスト実装 | ⬜ todo | — | — |
| D-018-1::run_test | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | テスト実行 | ⬜ todo | — | — |
| D-018-1::spec_review | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | 設計準拠レビュー | ⬜ todo | — | — |
| D-018-1::quality_review | D-018-1 | login-state: 送信可否を「選んだチームが一覧にある」に／describeLogin | コード品質レビュー | ⬜ todo | — | — |
| D-018-2::implement | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | 実装 | ⬜ todo | — | — |
| D-018-2::write_test | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | テスト実装 | ⬜ todo | — | — |
| D-018-2::run_test | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | テスト実行 | ⬜ todo | — | — |
| D-018-2::spec_review | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | 設計準拠レビュー | ⬜ todo | — | — |
| D-018-2::quality_review | D-018-2 | login-state: 送信可否を「選んだチームが一覧にある」に／resolveSelectedTeamId | コード品質レビュー | ⬜ todo | — | — |
| D-019::implement | D-019 | render-login: チームのドロップダウン（4つの状態） | 実装 | ⬜ todo | — | — |
| D-019::write_test | D-019 | render-login: チームのドロップダウン（4つの状態） | テスト実装 | ⬜ todo | — | — |
| D-019::run_test | D-019 | render-login: チームのドロップダウン（4つの状態） | テスト実行 | ⬜ todo | — | — |
| D-019::spec_review | D-019 | render-login: チームのドロップダウン（4つの状態） | 設計準拠レビュー | ⬜ todo | — | — |
| D-019::quality_review | D-019 | render-login: チームのドロップダウン（4つの状態） | コード品質レビュー | ⬜ todo | — | — |
| D-020::implement | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | 実装 | ⬜ todo | — | — |
| D-020::write_test | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | テスト実装 | ⬜ todo | — | — |
| D-020::run_test | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | テスト実行 | ⬜ todo | — | — |
| D-020::spec_review | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | 設計準拠レビュー | ⬜ todo | — | — |
| D-020::quality_review | D-020 | admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 | コード品質レビュー | ⬜ todo | — | — |
| D-021::implement | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | 実装 | ⬜ todo | — | — |
| D-021::write_test | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | テスト実装 | ⬜ todo | — | — |
| D-021::run_test | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | テスト実行 | ⬜ todo | — | — |
| D-021::spec_review | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | 設計準拠レビュー | ⬜ todo | — | — |
| D-021::quality_review | D-021 | AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す | コード品質レビュー | ⬜ todo | — | — |
| D-022-1::implement | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | 実装 | ⬜ todo | — | — |
| D-022-1::write_test | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | テスト実装 | ⬜ todo | — | — |
| D-022-1::run_test | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | テスト実行 | ⬜ todo | — | — |
| D-022-1::spec_review | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | 設計準拠レビュー | ⬜ todo | — | — |
| D-022-1::quality_review | D-022-1 | handler-login: 選択・再読み込み・送信ボタンの更新／updateLoginSubmit | コード品質レビュー | ⬜ todo | — | — |
| D-022-2::implement | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | 実装 | ⬜ todo | — | — |
| D-022-2::write_test | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | テスト実装 | ⬜ todo | — | — |
| D-022-2::run_test | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | テスト実行 | ⬜ todo | — | — |
| D-022-2::spec_review | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | 設計準拠レビュー | ⬜ todo | — | — |
| D-022-2::quality_review | D-022-2 | handler-login: 選択・再読み込み・送信ボタンの更新／selectTeam | コード品質レビュー | ⬜ todo | — | — |
| D-022-3::implement | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | 実装 | ⬜ todo | — | — |
| D-022-3::write_test | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | テスト実装 | ⬜ todo | — | — |
| D-022-3::run_test | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | テスト実行 | ⬜ todo | — | — |
| D-022-3::spec_review | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | 設計準拠レビュー | ⬜ todo | — | — |
| D-022-3::quality_review | D-022-3 | handler-login: 選択・再読み込み・送信ボタンの更新／reloadTeamChoices | コード品質レビュー | ⬜ todo | — | — |
| D-023::implement | D-023 | handler-dispatch: team-choices-reload の操作 | 実装 | ⬜ todo | — | — |
| D-023::write_test | D-023 | handler-dispatch: team-choices-reload の操作 | テスト実装 | ⬜ todo | — | — |
| D-023::run_test | D-023 | handler-dispatch: team-choices-reload の操作 | テスト実行 | ⬜ todo | — | — |
| D-023::spec_review | D-023 | handler-dispatch: team-choices-reload の操作 | 設計準拠レビュー | ⬜ todo | — | — |
| D-023::quality_review | D-023 | handler-dispatch: team-choices-reload の操作 | コード品質レビュー | ⬜ todo | — | — |
| D-024::implement | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | 実装 | ⬜ todo | — | — |
| D-024::write_test | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | テスト実装 | ⬜ todo | — | — |
| D-024::run_test | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | テスト実行 | ⬜ todo | — | — |
| D-024::spec_review | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | 設計準拠レビュー | ⬜ todo | — | — |
| D-024::quality_review | D-024 | handler-actions: ログインの前に選んだチームが一覧にあることを確認 | コード品質レビュー | ⬜ todo | — | — |
| D-025::implement | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | 実装 | ⬜ todo | — | — |
| D-025::write_test | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | テスト実装 | ⬜ todo | — | — |
| D-025::run_test | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | テスト実行 | ⬜ todo | — | — |
| D-025::spec_review | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | 設計準拠レビュー | ⬜ todo | — | — |
| D-025::quality_review | D-025 | handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 | コード品質レビュー | ⬜ todo | — | — |
| D-026::implement | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | 実装 | ⬜ todo | — | — |
| D-026::write_test | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | テスト実装 | ⬜ todo | — | — |
| D-026::run_test | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | テスト実行 | ⬜ todo | — | — |
| D-026::spec_review | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | 設計準拠レビュー | ⬜ todo | — | — |
| D-026::quality_review | D-026 | render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR | コード品質レビュー | ⬜ todo | — | — |
| D-027::implement | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | 実装 | ⬜ todo | — | — |
| D-027::write_test | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | テスト実装 | ➖ skip | — | コンポジションルート（具象の組み立て）で、ロジックを持たないため単体試験を置かない。結線は D-025 の統合試験と Step11 の動作確認で確認する |
| D-027::run_test | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | テスト実行 | ➖ skip | — | コンポジションルート（具象の組み立て）で、ロジックを持たないため単体試験を置かない。結線は D-025 の統合試験と Step11 の動作確認で確認する |
| D-027::spec_review | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | 設計準拠レビュー | ⬜ todo | — | — |
| D-027::quality_review | D-027 | main.ts: 一覧サービスの組み立て・パドルの登録 | コード品質レビュー | ⬜ todo | — | — |

## 非プログラム成果物タスク（文書・コメントだけの変更）

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-007::implement | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | 実装 | ⬜ todo | — | — |
| D-007::write_test | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | テスト実装 | ➖ skip | — | 手順書（文書）で実行ロジックがないため |
| D-007::run_test | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | テスト実行 | ➖ skip | — | 手順書（文書）で実行ロジックがないため |
| D-007::spec_review | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | 設計準拠レビュー | ⬜ todo | — | — |
| D-007::quality_review | D-007 | 運用手順書: ログインの手順・12本目・公開の順序 | コード品質レビュー | ➖ skip | — | 文書・コメントだけの変更で実行ロジックがないため |
| D-028::implement | D-028 | ui-state: teamIdInput のコメント更新 | 実装 | ⬜ todo | — | — |
| D-028::write_test | D-028 | ui-state: teamIdInput のコメント更新 | テスト実装 | ➖ skip | — | コメントだけの変更で実行ロジックがないため |
| D-028::run_test | D-028 | ui-state: teamIdInput のコメント更新 | テスト実行 | ➖ skip | — | コメントだけの変更で実行ロジックがないため |
| D-028::spec_review | D-028 | ui-state: teamIdInput のコメント更新 | 設計準拠レビュー | ⬜ todo | — | — |
| D-028::quality_review | D-028 | ui-state: teamIdInput のコメント更新 | コード品質レビュー | ➖ skip | — | 文書・コメントだけの変更で実行ロジックがないため |

