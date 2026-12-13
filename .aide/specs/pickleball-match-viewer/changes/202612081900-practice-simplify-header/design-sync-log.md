# 設計同期ログ（practice-simplify-header）

| ID | 日付 | 区分 | 対象の設計書 | 内容 | 起点 |
|---|---|---|---|---|---|
| DS-001 | 2026-12-08 | 設計追記 | delta-design-tests.md T-2 | handlers.integration のイベント管理3試験を、削除でなく handler-actions の ActionContext 経由の直接呼び出しへ置き換える旨を追記 | D-025 レビュー M-1 |
| DS-002 | 2026-12-08 | 設計追記 | delta-design-practice-modal.md（onClick の背景判定）・delta-gui-design.md（閉じる操作・ハンドラ表） | 背景タップで閉じる条件に「押し始めも dialog 自身」を追記 | D-025 レビュー M-2 |
| DS-003 | 2026-12-08 | 設計追記 | delta-design-practice-modal.md（autofocus の記述） | ⚙は先頭のスイッチに autofocus を付ける旨を明記（本文がスクロール可能だと本文の div が初期フォーカスを受けるため） | D-028 初期フォーカスの懸念 |
| DS-004 | 2026-12-10 | 設計追記（例外） | approach.md（「ドメイン・アプリケーション・インフラ・DB は変更しない」）・test-admin-header-v2-test-plan.md HDR-A3 | D-032 によりアプリケーション層を1ファイル変更（src/application/admin/practice/practice-change-factory.ts。承認済み要件 AC-042・U-1 を満たすための既存不具合の修正。saveRound が全試合を結果なしで送っていたため、人が変わらない試合の結果までサーバー側で消えていた）。approach.md に注記、HDR-A3 の期待に例外を追記。ドメイン・インフラ・DB の変更はなし | 動作確認 HDR-A3 NG の切り分け |
| DS-005 | 2026-12-10 | 設計追記 | delta-design-practice-play.md（保存の経路） | `saveRound` はドメインの結果をそのまま送る（結果なしは null。人が変わった試合だけが結果なし）。サーバーはラウンド全体を置き換えるため、別端末が後から変えた結果は全体置換で送った側が後勝ちになる旨を追記 | D-032 の記録（simp-d032-record.md） |
| DS-006 | 2026-12-10 | 設計修正 | delta-design-css-layout.md C-4（`.mode-toggle-option`） | `min-width: 0` → `min-width: 48px`。CI の Chrome（日本語フォントなし）で文字幅が縮み「練習」ボタンが 42px になったため（admin.css 1行） | CI の admin-layout 試験の失敗（simp-ci1-fix.md） |
| DS-007 | 2026-12-10 | 設計追記 | delta-design-header-routing.md（`renderModeToggle`） | 2つのボタンは非公開の定数 `MODE_TOGGLE_OPTIONS`（練習・交流戦）から作る旨を追記（実装の構成を反映） | D-014 の実装（render-tab-bars.ts） |
| DS-008 | 2026-12-10 | 設計追記 | delta-design-css-layout.md C-6（`.practice-pairs .practice-pair`） | `font-weight: 700` を追記（実装にあり、設計に記載がなかった） | D-029 のレビュー（simp-w7-record.md） |
