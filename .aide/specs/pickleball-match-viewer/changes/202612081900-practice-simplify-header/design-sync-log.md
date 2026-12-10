# 設計同期ログ（practice-simplify-header）

| ID | 日付 | 区分 | 対象の設計書 | 内容 | 起点 |
|---|---|---|---|---|---|
| DS-001 | 2026-12-08 | 設計追記 | delta-design-tests.md T-2 | handlers.integration のイベント管理3試験を、削除でなく handler-actions の ActionContext 経由の直接呼び出しへ置き換える旨を追記 | D-025 レビュー M-1 |
| DS-002 | 2026-12-08 | 設計追記 | delta-design-practice-modal.md（onClick の背景判定）・delta-gui-design.md（閉じる操作・ハンドラ表） | 背景タップで閉じる条件に「押し始めも dialog 自身」を追記 | D-025 レビュー M-2 |
| DS-003 | 2026-12-08 | 設計追記 | delta-design-practice-modal.md（autofocus の記述） | ⚙は先頭のスイッチに autofocus を付ける旨を明記（本文がスクロール可能だと本文の div が初期フォーカスを受けるため） | D-028 初期フォーカスの懸念 |
