# 変更・不具合対応履歴

## 初回変更
- 日付: 2026-12-04
- 依頼内容: 閲覧ページの「全コート」画面（全ラウンド×全コートの行列表）は全体が大きく、知りたい「今のラウンド（と前後のラウンド）の組み合わせ」を探しにくい。参加者の要望として、(1) 現在のラウンドの全コートの組み合わせを見られること、(2) 全ラウンドの一覧表は不要であること、(3) 現在ラウンドの画面でラウンドを ← → で行き来できること、(4) 自分の試合の画面でも次の試合・前の試合を出せること（REQ-C-001〜006。受入基準 AC-001〜030）。DB・運営ページは変えない。
- 変更概要: 「全コート」タブ（V-ALL。行列表・自動スクロール・「現在ラウンドへ移動 ↑」）を「現在ラウンド」タブ（V-ROUND。表示ラウンド1つ分の全コート）に置き換え、現在ラウンド画面と自分の試合のラウンドカードに ← → の前後切替・戻るボタンを追加した。基準ラウンド（現在ラウンド／次の試合）を見ている間は運営の現在ラウンドの切替に追従し、別のラウンドを見ている間（固定表示）は動かさない。切替は端末の画面内だけで行い、サーバー・localStorage には書かない。ユーザー要件は UR-001・002・005 を改訂、UR-034（行列表）を廃止（Won't へ）、UR-037・038 を追加した。ドメインに `NextMatchFinder.scheduleOf`、アプリケーション層に `round-navigation.ts`（`resolveRoundNavigation`・`settlePinnedRound`）、`ViewerHomeQuery.buildRound`・`settlePins`（旧 `buildAll`・`AllView` を廃止）、プレゼンテーション層に `renderRound`・`renderRoundNav` を追加し、`render-all.ts`・`render-all-table.ts`・自動スクロール・`ViewerUiState` の旧4フィールドを廃止した。「全ラウンド終了」の添え書きは、現在ラウンドの値に該当の状態が無く DB 変更なしの方針と両立しないため見送った。端のボタンは `disabled` ではなく `aria-disabled="true"` で無効を示す。
- 関連ドキュメント: change-requirements.md, delta-design.md（分割: delta-design-navigation-logic.md・delta-design-round-screen.md・delta-design-handlers.md・delta-design-styles-mockups.md・delta-design-tests.md）, impact-analysis.md, delta-user-requirements.md・delta-gui-design.md・delta-object-design.md・delta-ddd-modeling.md・delta-program-structure.md, design-sync-log.md, testing/（動作確認試験書）
