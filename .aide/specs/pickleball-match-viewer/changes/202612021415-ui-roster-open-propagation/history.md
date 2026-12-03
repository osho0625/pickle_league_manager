# 変更・不具合対応履歴

## 初回変更
- 日付: 2026-12-03
- 依頼内容: 画面全体を白背景の明るいテーマにする（REQ-C-001）／画面表示の「今ここ」の文字を無くす（REQ-C-002）／閲覧ページの全コート一覧を、行=ラウンド・列=コートの表形式にする（REQ-C-003）／名簿を運営の別入力でなく試合表の名前から自動で作る（REQ-C-004）／運営が試合表の編集で誰かを OPEN にしたとき、そのラウンド以降の同じ人の枠も自動で OPEN にする（REQ-C-005）。変更種別は複合（UI変更・仕様変更）。
- 変更概要: ①白テーマ: 配色変数を白背景向けに再定義（`--bg #FFFFFF` ほか。新変数 `--accent-surface`・`--err-surface`・`--ok-surface`・`--info-surface`・`--skeleton`）、固定色の変数化、`color-scheme: light`。②「今ここ」の文字を「現在ラウンド」等へ置換（バナーは視覚的に隠した文字で読み上げ対応。現在ラウンドは色・太い枠・「▶」・`aria-current` で示す）。③V-ALL を行列表（領域内スクロール・ラウンド列と見出し行の固定・休憩列）に変更（`renderAllTable`・`AllView.courtCount`・`ViewerUiState.allScroll`）。④名簿を1つの一覧＋欠席者の記録（`Roster`・`AbsentEntry`・`RosterExtractor`）へ変更し、運営の名簿入力欄を廃止、取込時に DB が試合表から自動作成（`admin_import_match_table`）。⑤OPEN の伝播（`OpenPropagationPlan`・`admin_open_slot_from_round`・`admin_restore_open_slots`・`RestoreOpenSlotsOperation`）。欠席者は休憩者・割当候補に出さず、本人の画面では欠席開始以降を「欠席」と表示する（動作確認で見つかった設計漏れの修正。D-080）。DB はマイグレーション2本（`roster_members.absent_from_round` 列と新RPC3本）を追加（追加のみ互換。今回に限りローカル Supabase の試験を通さず本番へ適用。PENDING-001）。
- 関連ドキュメント: change-requirements.md, delta-design.md（索引＋分割8本: delta-design-white-theme.md・delta-design-now-here-text.md・delta-design-all-court-table.md・delta-design-roster-domain.md・delta-design-db-schema-rpc.md・delta-design-application-infra.md・delta-design-ui-roster-open.md・delta-design-rollout-tests.md）, impact-analysis.md, approach.md, delta-user-requirements.md, delta-system-requirements.md, delta-gui-design.md, delta-object-design.md, delta-ddd-modeling.md, delta-infra-interface.md, delta-program-structure.md, delta-task-list.md, impl-process-checklist.md, testing/（試験書・エビデンス）

## 最終チェックでの修正（fs-change-phase3-final-check。2026-12-03）
- 既存設計書とフェーズ2 Step12 の反映内容を、差分設計（delta-design.md・分割8本・delta-*.md）と照合し、食い違いを差分設計を正として直した。
  - dev-environment.md 10.3: 「supabase/migrations/ の6本」を、全件（8本。7・8本目は 20261202100000・20261202100100）に直した。
  - handover-notes.md: 企画時点の引き継ぎメモであることを示す履歴注記を冒頭に追加（名簿は取込で自動作成・チーム別ではなく1つの一覧・名簿照合の警告を廃止・休憩者は名簿−出場者−欠席者・OPEN の伝播・白テーマ・「現在ラウンド」・全コートの行列表）。
  - object-design-admin-page-application.md: 実装WFの設計同期の記録（フェーズ5・6）に、RestoreSlotNameOperation・saveRoster・旧 openSlot の記述が履歴で現行仕様ではないことを示す注記を追加。renameSlot の警告に ABSENT_PLAYER（UC-022 AF-3）を追記。
  - program-structure.md 3.5: viewer 18件・admin 22件が main を含む関数仕様書の関数件数で、ソースの export 関数（viewer 17＋main、admin 75＋main）との関係を明記。
  - usecases: UC-001 に AF-4（欠席者を選んだとき。欠席開始以降は「欠席」と表示。UR-036・D-080）、UC-005 のデータ要件を行列表に、usecase-analysis.md の改善提案の引用に「欠席者の記録」追加の注記。
  - testing/manual-test-plan.md: MT-009 の期待結果に、変更WF以降の文言（「現在ラウンド」）の注記。
- pending-issues.md: PENDING-003（ユーザー実施の動作確認36項目。公開後に実施）を追加。PENDING-001・002 は内容変更なし。
