# 差分タスクリスト

> 変更WF 202612181031-viewer-my-match-nav のフェーズ2 Step8。実行者が change-task-planner-prompt.md と impl-task-planning の規則に従って作成した（名前付きエージェントを起動できない環境のため、テンプレートの手順を代行。fs-change-phase2-report.txt に記録）。
> 設計参照: delta-design.md（単一ファイル）と delta-user-requirements.md・delta-gui-design.md・delta-object-design.md・delta-ddd-modeling.md。タスク＝実装ファイル 1 つとそのテストファイルの組（impl-task-planning の既定）。実装変更が無く試験だけを更新するタスク（D-008・D-009）は、試験ファイルをそのタスクの成果物とする。

## 運用ルール（実装ループ coding-test-2review への申し送り）

1. **ウェーブ**: 依存先がすべて完了したタスクを、最大 6 タスクずつ同時に起動する。同じファイル（実装・試験とも）を触るタスクは無い（下の網羅性チェックで確認）。
2. **ウェーブ途中の全体型検査・全体試験は失敗しうる**: D-001（`NextMatchResult` に `base` が増える）の完了から、D-002（`find` が `base` を返す）までは、全体の型検査が通らない。ウェーブの途中は、当該タスクのファイルと依存先だけを検査し、全体の型検査・lint・単体・ブラウザ試験は全タスク完了後（動作確認 Step で 1 回）に実行する。
3. **競合しやすいファイルの扱い**: `render-app.ts`（D-006。1 行）・`viewer.css`（D-007。3 行）は、delta-design.md に定めた最小の差分に限る。定めた箇所以外の整形・リファクタリングをしない。`handlers.ts`・`round-navigation.ts`・`render-round-nav.ts`・`render-round.ts`・`routing.ts`・`main.ts` は変更しない。
4. **禁止事項**: git の操作（commit・push 等）をしない。運営 PIN・開発者 PIN・鍵の値をコード・試験・記録に書かない。本番への書き込みをしない。
5. **既存の試験の更新**: 旧仕様を前提にした期待値（自分の試合に切替部品が無い・`pinned.home` が常に null・「この後の予定」に基準ラウンドを含む）は、受入基準（change-requirements.md）に合わせて更新する。受入基準に無い期待値は変えない。
6. D-009（`handlers.integration.browser.test.ts`）は試験用 Supabase を要する統合試験。実行できない環境では、型検査・lint までを確認し、実行の保留を記録する。

## 依存関係グラフ

```mermaid
graph TD
  D001[D-001 next-match-result.ts]
  D002[D-002 next-match-finder.ts + 試験]
  D003[D-003 viewer-home-query.ts + 試験]
  D004[D-004 view-text.ts + 試験]
  D005[D-005 render-home.ts + 試験]
  D006[D-006 render-app.ts + 試験]
  D007[D-007 viewer.css + all-screens-theme 試験]
  D008[D-008 handlers.browser.test.ts 試験のみ]
  D009[D-009 handlers.integration.browser.test.ts 試験のみ]
  D010[D-010 mockups/viewer-home.html]
  D001 --> D002
  D001 --> D004
  D002 --> D003
  D003 --> D005
  D004 --> D005
  D003 --> D006
  D005 --> D006
  D006 --> D007
  D003 --> D008
  D006 --> D009
  D007 --> D009
```

実行リンク: D-001 → D-002 → D-003 → D-005 → D-006 → D-007 → D-009 ／ D-001 → D-004 → D-005 ／ D-003 → D-008 ／ D-010（依存なし。D-001 と並列スタート）

## タスク進捗

| タスクID | 状態 |
|---|---|
| D-001 | ✅ done |
| D-002 | ✅ done |
| D-003 | ✅ done |
| D-004 | ✅ done |
| D-005 | ✅ done |
| D-006 | ✅ done |
| D-007 | ✅ done |
| D-008 | ✅ done |
| D-009 | ✅ done |
| D-010 | ✅ done |

## タスク一覧

### タスク D-001: NextMatchResult に基準ラウンドを追加する
- 種別: 既存変更
- 対象ファイル: src/domain/query/next-match-result.ts
- テストファイル: なし（型定義のみで実行ロジックが無い。D-002 の試験が `base` の値を検証し、型検査で整合を確認する）
- 依存先: なし
- 設計参照: delta-design.md の D1、delta-object-design.md の 1
- テスト観点:
  - `base: ParticipantRound | null` が追加され、`upcoming` の説明が「基準ラウンドより後」に更新されている
  - 型検査（当該ファイル）が通る

### タスク D-002: find が base を返し upcoming を基準より後に絞る
- 種別: 既存変更
- 対象ファイル: src/domain/query/next-match-finder.ts
- テストファイル: tests/domain/query/next-match-finder.test.ts
- 依存先: D-001
- 設計参照: delta-design.md の D2、delta-object-design.md の 2
- テスト観点:
  - 開始後の出場・休憩・欠席・終了で `base` が現在ラウンド、`upcoming` が現在ラウンドより後だけ（AC-020・AC-021・AC-027）
  - 未開始で、最初の出場が R1、手前に休憩がある（R2 以降）場合に `base` が最初の出場、`upcoming` が基準より後（AC-022）
  - 基準が最終ラウンドのとき `upcoming` が空（AC-024）
  - NotInTable は `base: null`・`upcoming: []`（既存の期待値 2 か所に `base: null` を追加）
  - `find(...).upcoming` が `scheduleOf(...).slice(base.round.value)` と等しい（不変条件）

### タスク D-003: ViewerHomeQuery が前後切替の動作と固定表示の整理を持つ
- 種別: 既存変更
- 対象ファイル: src/application/viewer/viewer-home-query.ts
- テストファイル: tests/application/viewer/viewer-home-query.test.ts
- 依存先: D-002
- 設計参照: delta-design.md の D3、delta-object-design.md の 3（3.1〜3.6）
- テスト観点:
  - `roundCard.baseKind`（未開始＝FirstMatch・開始後＝CurrentRound）と `navigation`（固定なし／固定あり／基準と同じ固定／範囲外）と `entry`（固定のラウンドの予定）（AC-002〜AC-009）
  - 固定表示があっても `selection.result.upcoming` が変わらない（AC-025）
  - NoSelection・NotInTable・試合表なしで `roundCard` が null（AC-012）
  - `settlePins` の `home`: 基準と同じで解除・範囲外で端に丸める・選択名なしで null・`round` の整理は不変・変化が無いと同じ参照（AC-010・AC-011）
  - 基準ラウンドの定義が `NextMatchResult.base` の 1 か所であること（描画の基準と整理の基準が一致）

### タスク D-004: 戻るボタンの文言 2 件を追加する
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/view-text.ts
- テストファイル: tests/presentation/viewer/view-text.test.ts
- 依存先: D-001
- 設計参照: delta-design.md の D5
- テスト観点:
  - `homeBackToCurrent`＝「現在のラウンドに戻る」、`homeBackToFirst`＝「最初の試合に戻る」。`backToCurrentRound`（「現在ラウンドに戻る」）は変わらない（AC-006・AC-030）
  - `describeNextMatch` の `upcoming` が、基準より後だけの入力から行（ラベル・休憩／欠席の種別）を作る（AC-023）
  - 既存の `NextMatchResult` を組み立てる試験の入力に `base` を加える

### タスク D-005: 自分の試合のカードの末尾に切替部品を置く
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-home.ts
- テストファイル: tests/presentation/viewer/render-home.browser.test.ts
- 依存先: D-003, D-004
- 設計参照: delta-design.md の D4、delta-gui-design.md の 2.2・2.3.1
- テスト観点:
  - カード（`section.round-card`）の末尾に `#round-nav-prev`・`#round-nav-next`・位置「n / N」（隠し文字「ラウンド 」）が出る。題なし・カード 1 枚（AC-001・AC-005）
  - R1 で「← 前」、最終ラウンドで「次 →」が `aria-disabled="true"`（`disabled` 属性なし）（AC-004）
  - 基準以外を表示中だけ戻るボタンが出る。文言は開始後「現在のラウンドに戻る」・未開始「最初の試合に戻る」。基準表示中は出ない（AC-006）
  - 休憩・欠席のカードにも切替部品が出る。名前未選択・名前が表に無い・試合表なしでは切替部品・カードが出ない（AC-012）
  - 「この後の予定」に基準ラウンドが無い。0 件でカードが出ない。休憩・欠席バッジ・形式は現行どおり（AC-020〜AC-024）
  - 既存の「切替部品を持たない」試験を反転。縦 3 行・OPEN・安全性（textContent）・コントラストの既存試験は維持（AC-030〜AC-032）

### タスク D-006: 自分の試合へ固定表示を渡す
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/render-app.ts
- テストファイル: tests/presentation/viewer/render-app.browser.test.ts
- 依存先: D-003, D-005
- 設計参照: delta-design.md の D6
- テスト観点:
  - `pinned.home` を渡すと、別のラウンドのカードを表示し戻るボタンが出る（AC-008）
  - `pinned.home` が null のとき基準のラウンドを表示する
  - 2 画面の切替・ドロー表の描画・`pinned.round` の扱いは不変（AC-030）

### タスク D-007: カード内の切替部品の上余白を足す
- 種別: GUI実装
- 対象ファイル: src/presentation/styles/viewer.css
- テストファイル: tests/presentation/all-screens-theme.browser.test.ts
- 依存先: D-006
- 設計参照: delta-design.md の D7、delta-gui-design.md の 2.2（UI要素 3b）
- テスト観点:
  - `.round-card .round-nav-block { margin-top: 8px; }` が追加され、ほかの規則は変わらない
  - 自分の試合の画面に切替部品を含めた状態で、幅 360px・320px で横スクロールが無い・切替部品が 1 行に収まる・ボタンの高さが 48px 以上（AC-015・AC-033）
  - コントラストの検査が通る（新しい配色の組は無い。AC-032）

### タスク D-008: handlers の試験を固定表示の復活に合わせる（試験のみ）
- 種別: 試験のみ（実装変更なし）
- 対象ファイル: tests/presentation/viewer/handlers.browser.test.ts
- テストファイル: （同ファイルがタスクの成果物）
- 依存先: D-003
- 設計参照: delta-design.md の T6
- テスト観点:
  - `#/`（自分の試合）で `show-round` を押すと `pinned.home` だけが更新され `pinned.round` は変わらない。`#/round` では逆（AC-011）
  - `pick-name` 成功で `home` が解除される。`hashchange` で両方解除される（AC-010）
  - `refresh` が `settlePins` を呼び、基準と同じ `home` の固定が解除される
  - 既存の「home は更新されない」前提の期待値を更新（受入基準に合うもの）。不正な属性は無視される試験は維持

### タスク D-009: handlers の統合試験を追従・固定の保持に合わせる（試験のみ）
- 種別: 試験のみ（実装変更なし）
- 対象ファイル: tests/presentation/viewer/handlers.integration.browser.test.ts
- テストファイル: （同ファイルがタスクの成果物）
- 依存先: D-006, D-007
- 設計参照: delta-design.md の T7
- テスト観点:
  - 基準を表示中は運営の切替に追従し、別のラウンドを固定している間は動かない（AC-008・AC-009）
  - 名前選択のあと自分の試合が固定表示を持たない前提の検査を、名前の変更で解除される検査に改める（AC-010）
  - 試験用 Supabase を要する。実行できない環境では型検査・lint までを確認する

### タスク D-010: 設計確認用モックを実装後の姿にそろえる
- 種別: GUI実装（非プログラム成果物）
- 対象ファイル: mockups/viewer-home.html
- テストファイル: なし（実行ロジックの無い静的なモック）
- 依存先: なし
- 設計参照: delta-design.md の D8、delta-gui-design.md の「設計確認用モック」
- テスト観点:
  - ラウンドカードの末尾に切替部品と戻るボタン（開始後・未開始・端の無効）の例がある
  - 「この後の予定」の例から基準ラウンドが除かれている
  - `mockups/style.css` は変更しない（`.round-card .round-nav-block` を既に持つ）

## 網羅性チェック結果
- チェック回数: 2回（1 回目: D-007〜D-009 の試験の対応づけが不足 → 追加。2 回目: 漏れなし）
- 設計書の総変更項目数: 16件（D1〜D8 の 8 項目と、試験 T1〜T8 の 8 項目）
- タスクリストの総タスク数: 10件（D1→D-001、D2→D-002、D3→D-003、D5→D-004、D4→D-005、D6→D-006、D7→D-007、D8→D-010。T1→D-002、T2→D-003、T3→D-004、T4→D-005、T5→D-006、T6→D-008、T7→D-009、T8→D-007）
- 最終結果: 漏れなし（同一ファイルを変更するタスクの重複なし。同一試験ファイルに書き込むタスクの重複なし）

## タスクサマリー
- 新規追加タスク: 0件
- 既存変更タスク: 5件（D-001・D-002・D-003・D-004・D-006）
- GUI実装タスク: 3件（D-005・D-007・D-010）
- 試験のみタスク: 2件（D-008・D-009）
- 合計: 10件
