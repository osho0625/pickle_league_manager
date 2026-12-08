# 差分タスクリスト

> 変更WF 202612081030-admin-tabs-practice-ui（フェーズ2 Step8）。入力: delta-design.md（索引）と分割5本・delta-*.md 5本・impact-analysis.md（更新版）・approach.md。impl-task-planning (aide-powers skill) のルール（親タスク＝1ファイル、新規のクラス・関数モジュールのサブタスク＝publicメソッド・関数1つ、網羅性チェック、依存先の明記）に従う。1タスクは1ファイル（と対応する試験1ファイル）に絞り、規模を小さく保つ。
> **実行の目安**: 「ウェーブ」は依存先がすべて完了した組。同じウェーブのタスクは並列に実行できる（coding-test-2review は1回に最大6タスク。7つ以上あるウェーブは6件ずつに分けて実行する）。全体の型検査・lint・既存試験の全実行は Step11 の工程①（リグレッション）で行う。途中のタスクの試験は、そのタスクの試験ファイルだけを実行する（旧仕様に依存する既存の試験は、対応するタスクで更新されるまで失敗してよい）。

## 依存関係グラフ

```mermaid
graph TD
  D001["D-001 試験用ダミー公開キーの差し替え（REQ-C-016）"]
  D002["D-002 BottomScreenMemory ポート（型定義）"]
  D003["D-003 練習の画面状態（PRACTICE_VIEWS・全消去項目"]
  D004["D-004 routing（parseAdminHash の新規則・"]
  D005["D-005 ModeService（状態・restore・reset"]
  D006["D-006 ModeService（select の先行切替・sel"]
  D007["D-007 session-lifecycle（mode.reset"]
  D008["D-008 icon-button（アイコンボタン）"]
  D009["D-009 render-practice-controls（ren"]
  D010["D-010 ui-state（modeSaving・modeErro"]
  D011["D-011 participation-toggle（トグルスイッチ"]
  D012["D-012 practice-messages（SAVE_TEXT "]
  D013["D-013 render-save-status（成功時は null"]
  D014["D-014 render-practice-member-setti"]
  D015["D-015 render-practice-settings（対戦設"]
  D016["D-016 render-practice-roster（行の構成・"]
  D017["D-017 render-practice-round（結果入力の1"]
  D018["D-018 render-tab-bars（上部タブ・下部タブバー）"]
  D019["D-019 render-practice（切替ボタン列・全消去ボタ"]
  D020["D-020 render-admin-app（上部タブ・A-MODE"]
  D021["D-021 廃止: render-mode-select.brows"]
  D022["D-022 廃止: render-mode-select.ts"]
  D023["D-023 廃止: render-practice-clear-co"]
  D024["D-024 handler-practice-roster（全員参加"]
  D025["D-025 handler-practice-play（結果を消すの"]
  D026["D-026 handler-practice（振り分けの整理・syn"]
  D027["D-027 LocalStorageBottomScreenMemo"]
  D028["D-028 screen-memory（記憶の橋渡し）"]
  D029["D-029 handler-support（AdminService"]
  D030["D-030 試験補助 admin-handler-kit（scree"]
  D031["D-031 handler-tabs（上部タブの操作）"]
  D032["D-032 handler-actions（login・logout"]
  D033["D-033 handler-dispatch（switch-tab・"]
  D034["D-034 handlers（refresh の復元・記憶・ハッシュ"]
  D035["D-035 handlers.integration 試験の更新"]
  D036["D-036 main（記憶の組み立て・onTeamLoggedIn・"]
  D037["D-037 admin.css ①（上部タブ・下部タブバーのボタン・"]
  D038["D-038 admin.css ②（トグルスイッチ・アイコンボタン・"]
  D039["D-039 admin.css ③（結果入力の1行グリッド）"]
  D040["D-040 contrast.test の更新（新しい部品のコントラ"]
  D041["D-041 all-screens-theme の更新（全画面の白テ"]
  D042["D-042 practice-screens 試験の更新"]
  D043["D-043 practice-flow 試験の更新（練習の一連の流れ"]
  D005 --> D006
  D005 --> D007
  D003 --> D010
  D012 --> D013
  D009 --> D014
  D009 --> D015
  D014 --> D015
  D003 --> D016
  D008 --> D016
  D011 --> D016
  D014 --> D016
  D003 --> D018
  D004 --> D018
  D013 --> D019
  D015 --> D019
  D016 --> D019
  D017 --> D019
  D004 --> D020
  D010 --> D020
  D018 --> D020
  D019 --> D020
  D020 --> D021
  D021 --> D022
  D020 --> D023
  D003 --> D024
  D003 --> D026
  D024 --> D026
  D025 --> D026
  D002 --> D027
  D002 --> D028
  D003 --> D028
  D004 --> D028
  D027 --> D028
  D002 --> D029
  D027 --> D030
  D029 --> D030
  D006 --> D031
  D010 --> D031
  D028 --> D031
  D029 --> D031
  D030 --> D031
  D004 --> D031
  D006 --> D032
  D010 --> D032
  D026 --> D032
  D031 --> D032
  D031 --> D033
  D032 --> D033
  D004 --> D034
  D026 --> D034
  D028 --> D034
  D031 --> D034
  D029 --> D034
  D030 --> D034
  D020 --> D034
  D034 --> D035
  D027 --> D036
  D006 --> D036
  D007 --> D036
  D034 --> D036
  D020 --> D036
  D029 --> D036
  D018 --> D037
  D020 --> D037
  D037 --> D038
  D008 --> D038
  D011 --> D038
  D016 --> D038
  D038 --> D039
  D017 --> D039
  D039 --> D040
  D039 --> D041
  D020 --> D041
  D019 --> D042
  D016 --> D042
  D015 --> D042
  D013 --> D042
  D017 --> D042
  D026 --> D042
  D034 --> D043
  D039 --> D043
  D042 --> D043
```

### 実行リンク（矢印の左が完了したら右を開始）
- D-005 → D-006
- D-005 → D-007
- D-003 → D-010
- D-012 → D-013
- D-009 → D-014
- D-009, D-014 → D-015
- D-003, D-008, D-011, D-014 → D-016
- D-003, D-004 → D-018
- D-013, D-015, D-016, D-017 → D-019
- D-004, D-010, D-018, D-019 → D-020
- D-020 → D-021
- D-021 → D-022
- D-020 → D-023
- D-003 → D-024
- D-003, D-024, D-025 → D-026
- D-002 → D-027
- D-002, D-003, D-004, D-027 → D-028
- D-002 → D-029
- D-027, D-029 → D-030
- D-006, D-010, D-028, D-029, D-030, D-004 → D-031
- D-006, D-010, D-026, D-031 → D-032
- D-031, D-032 → D-033
- D-004, D-026, D-028, D-031, D-029, D-030, D-020 → D-034
- D-034 → D-035
- D-027, D-006, D-007, D-034, D-020, D-029 → D-036
- D-018, D-020 → D-037
- D-037, D-008, D-011, D-016 → D-038
- D-038, D-017 → D-039
- D-039 → D-040
- D-039, D-020 → D-041
- D-019, D-016, D-015, D-013, D-017, D-026 → D-042
- D-034, D-039, D-042 → D-043

## ウェーブ（並列実行できる組）

| ウェーブ | タスク | 件数 |
|---|---|---|
| W1 | D-001, D-002, D-003, D-004, D-005, D-008, D-009, D-011, D-012, D-017, D-025 | 11 |
| W2 | D-006, D-007, D-010, D-013, D-014, D-018, D-024, D-027, D-029 | 9 |
| W3 | D-015, D-016, D-026, D-028, D-030 | 5 |
| W4 | D-019, D-031 | 2 |
| W5 | D-020, D-032, D-042 | 3 |
| W6 | D-021, D-023, D-033, D-034, D-037 | 5 |
| W7 | D-022, D-035, D-036, D-038 | 4 |
| W8 | D-039 | 1 |
| W9 | D-040, D-041, D-043 | 3 |
| W10（Step11 差し戻し） | D-044, D-045, D-046 | 3 |

ウェーブ数: 9（Step11 差し戻しの W10 を除く）。最大の並列数: 11（6件ずつに分けて実行）。

## タスク一覧

### タスク D-001: 試験用ダミー公開キーの差し替え（REQ-C-016）
- 種別: 既存変更
- 対象ファイル: tests/infrastructure/supabase/supabase-client-factory.test.ts
- テストファイル: 同ファイル（定数の差し替えと AC-080 の試験1件）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-design-tests-key.md T-4
- テスト観点:
  - PUBLISHABLE_KEY が数字を含まない（AC-080）
  - 差し替え後も supabase-client-factory.test.ts が成功する（AC-081）
  - 差し替え前の値を文書・ログ・コミットに書かない

### タスク D-002: BottomScreenMemory ポート（型定義）
- 種別: 新規追加
- 対象ファイル: src/application/admin/ports/bottom-screen-memory.ts
- テストファイル: なし（型定義のみ）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-object-design.md O-1
- テスト観点:
  - MemoryTab・BottomScreenMemory の型（load・save）
  - 例外を送出しない契約の docコメント

### タスク D-003: 練習の画面状態（PRACTICE_VIEWS・全消去項目の削除）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/practice-ui-state.ts
- テストファイル: tests/presentation/admin/practice-ui-state.test.ts（新規）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-design-practice-ui.md 変更 8
- テスト観点:
  - PRACTICE_VIEWS が 試合・名簿・対戦設定・成績 の順（AC-020）
  - clearConfirmOpen・clearBusy・clearFailed が無い
  - 初期の view が play（AC-075）

### タスク D-004: routing（parseAdminHash の新規則・MatchScreenRoute・hashOfRoute・isKnownAdminHash）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/routing.ts
- テストファイル: tests/presentation/admin/routing.test.ts（更新）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-object-design.md O-4-7／delta-design-tabs-routing.md 変更 1
- テスト観点:
  - 4規則×ハッシュ×モードの表
  - 未認証は login
  - 旧 #/mode は不明として扱う
  - hashOfRoute・isKnownAdminHash

### タスク D-005: ModeService（状態・restore・reset・loadFailed・restoreFromServer の RestoreResult）
- 種別: 既存変更
- 対象ファイル: src/application/admin/mode-service.ts
- テストファイル: tests/application/admin/mode-service.browser.test.ts（更新）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-object-design.md O-3
- テスト観点:
  - restoreFromServer の4結果（Restored・ConfirmedUnselected・Unchanged・Failed）
  - reset で保存待ち・失敗の印が消え世代が進む
  - 取得失敗で loadFailed が true・モードは unselected のまま

### タスク D-006: ModeService（select の先行切替・selectInitial・flush・hasUnsynced）
- 種別: 既存変更
- 対象ファイル: src/application/admin/mode-service.ts
- テストファイル: tests/application/admin/mode-service.browser.test.ts（更新）
- 依存先: D-005
- ウェーブ: W2
- 設計参照: delta-object-design.md O-3
- テスト観点:
  - select は保存を待たず current() が変わる
  - 保存失敗でも current() は戻らず hasUnsynced が true
  - flush で再保存
  - 保存中に別タブを選ぶと最後の選択だけ保存
  - restore・reset 後に古い保存が結果を反映しない
  - selectInitial は未選択のときだけ

### タスク D-007: session-lifecycle（mode.reset への置き換え）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/session-lifecycle.ts
- テストファイル: tests/presentation/admin/session-lifecycle.test.ts（更新）
- 依存先: D-005
- ウェーブ: W2
- 設計参照: delta-design-tabs-routing.md 変更 6
- テスト観点:
  - ログアウト・トークン無効で mode.reset が呼ばれる
  - Pick<ModeService,"reset"> で足りる
  - 下部画面の記憶は消さない

### タスク D-008: icon-button（アイコンボタン）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/icon-button.ts
- テストファイル: tests/presentation/admin/icon-button.browser.test.ts（新規）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-object-design.md O-4-3
- テスト観点:
  - 3種の aria-label・見える文字なし・aria-hidden の svg
  - data-* の伝達・expanded
  - innerHTML を使わない

#### サブタスク
- D-008-1: renderIconButton（初回: モジュールの先頭〜最初の公開関数）

### タスク D-009: render-practice-controls（renderSwitch・renderMemberButtons の移動）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/render-practice-controls.ts
- テストファイル: tests/presentation/admin/render-practice-controls.browser.test.ts（新規）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-object-design.md O-4-4
- テスト観点:
  - 現行のシグネチャ・DOM・属性を変えずに移す
  - aria-pressed・許可/禁止の文字と記号

#### サブタスク
- D-009-1: renderSwitch（初回: モジュールの先頭〜最初の公開関数）
- D-009-2: renderMemberButtons

### タスク D-010: ui-state（modeSaving・modeError の削除・DialogContext の mode）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/ui-state.ts
- テストファイル: tests/presentation/admin/ui-state.test.ts（更新）
- 依存先: D-003
- ウェーブ: W2
- 設計参照: delta-design-tabs-routing.md 変更 5
- テスト観点:
  - modeSaving・modeError が無い
  - unsaved の dialogContext に mode が持てる
  - 練習の初期状態が新仕様

### タスク D-011: participation-toggle（トグルスイッチ化）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/participation-toggle.ts
- テストファイル: tests/presentation/admin/participation-toggle.browser.test.ts（新規）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-design-practice-ui.md 変更 4
- テスト観点:
  - role=switch・aria-checked・aria-label（名前を含む）
  - 「参加」「不参加」の文字が無い
  - track・thumb 構造・参加のときだけ ✓
  - data-action・data-member・id の維持

### タスク D-012: practice-messages（SAVE_TEXT の縮小）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/practice-messages.ts
- テストファイル: tests/presentation/admin/practice-messages.test.ts（新規）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-design-practice-ui.md 変更 7
- テスト観点:
  - SAVE_TEXT が loadFailed・awaitingLogin だけ
  - messageOfPending・messageOfRejected が従来どおり

### タスク D-013: render-save-status（成功時は null）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-save-status.ts
- テストファイル: tests/presentation/admin/render-save-status.browser.test.ts（新規）
- 依存先: D-012
- ウェーブ: W2
- 設計参照: delta-design-practice-ui.md 変更 7
- テスト観点:
  - Saved・Sending・Loading・Idle で null（AC-060・064）
  - Pending の文言と再送ボタン（AC-061）
  - Rejected の文言・破棄・読み込み直し（AC-062）
  - AwaitingLogin（AC-063）・読み込み失敗

### タスク D-014: render-practice-member-setting（名簿の⚙のパネル）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/render-practice-member-setting.ts
- テストファイル: tests/presentation/admin/render-practice-member-setting.browser.test.ts（新規）
- 依存先: D-009
- ウェーブ: W2
- 設計参照: delta-object-design.md O-4-5／delta-design-practice-ui.md N-3
- テスト観点:
  - ペア種類・ペアにしない・対戦させない・固定ペア・解除（AC-038）
  - others に渡された全員が相手の候補（AC-078）
  - PARTNER_ABSENT_NOTE が無い（AC-045）
  - error が role=alert（AC-040）

#### サブタスク
- D-014-1: renderMemberSetting（初回: モジュールの先頭〜最初の公開関数）

### タスク D-015: render-practice-settings（対戦設定は全体のみ）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice-settings.ts
- テストファイル: tests/presentation/admin/render-practice-settings.browser.test.ts（新規）
- 依存先: D-009, D-014
- ウェーブ: W3
- 設計参照: delta-design-practice-ui.md 変更 5
- テスト観点:
  - 対戦種類6つ・初期は許可（AC-043）
  - 人を選ぶ列・個人設定・注記が無い（AC-042・044・045）
  - input が { rules } だけ

### タスク D-016: render-practice-roster（行の構成・⚙パネル・一括ボタンの削除）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice-roster.ts
- テストファイル: tests/presentation/admin/render-practice-roster.browser.test.ts（新規）
- 依存先: D-003, D-008, D-011, D-014
- ウェーブ: W3
- 設計参照: delta-design-practice-ui.md 変更 3
- テスト観点:
  - 行: トグル・名前・⚙・✐・ゴミ箱の順（AC-030）
  - 各 aria-label に名前・見える文字なし（AC-031・035）
  - 「全員を〜」が無い（AC-047）
  - ⚙で行の下にパネル・候補は名簿の全員（AC-037・078）
  - id（修正・削除）の維持

### タスク D-017: render-practice-round（結果入力の1行・結果表示の削除）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice-round.ts
- テストファイル: tests/presentation/admin/render-practice-round.browser.test.ts（新規）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-design-practice-ui.md 変更 6
- テスト観点:
  - 5部品の並び（名前A・ドラム・vs・ドラム・名前B。AC-049）
  - 「結果あり」「結果なし」「結果を消す」「（点数）」が無い（AC-053・055・056）
  - aria-label「ペアAの得点」（AC-053）
  - 入れ替え中は名前がボタン
  - ドラムロールの確定が onScore に渡る

### タスク D-018: render-tab-bars（上部タブ・下部タブバー）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/render-tab-bars.ts
- テストファイル: tests/presentation/admin/render-tab-bars.browser.test.ts（新規）
- 依存先: D-003, D-004
- ウェーブ: W2
- 設計参照: delta-object-design.md O-4-2
- テスト観点:
  - 上部タブの role・aria-selected・✓・未確定は両方未選択（AC-001・002）
  - 練習4項目の並び・id・aria-controls（AC-020）
  - 交流戦5項目の不変（AC-025）
  - 同じ .tabbar（AC-021）
  - PRACTICE_TAB_ITEMS と PRACTICE_VIEWS の一致

#### サブタスク
- D-018-1: renderTopTabs（初回: モジュールの先頭〜最初の公開関数）
- D-018-2: renderBottomTabBar（MATCH_TAB_ITEMS・PRACTICE_TAB_ITEMS を含む）

### タスク D-019: render-practice（切替ボタン列・全消去ボタンの廃止・保存状態の任意化）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice.ts
- テストファイル: tests/presentation/admin/render-practice.browser.test.ts（新規）
- 依存先: D-013, D-015, D-016, D-017
- ウェーブ: W4
- 設計参照: delta-design-practice-ui.md 変更 1
- テスト観点:
  - 切替ボタン列が無い（AC-023）
  - 成績に全消去ボタンが無い（AC-066）
  - 保存状態が null のとき要素が無い（AC-064）
  - パネルの id・aria-labelledby

### タスク D-020: render-admin-app（上部タブ・A-MODE 廃止・練習の下部タブバー）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-admin-app.ts
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts（更新）
- 依存先: D-004, D-010, D-018, D-019
- ウェーブ: W5
- 設計参照: delta-design-tabs-routing.md 変更 2
- テスト観点:
  - 全画面に上部タブ（AC-001）
  - 「モード切替」・A-MODE が無い（AC-004）
  - モード未確定は読み込み中・取得失敗はメッセージ
  - イベント入口は交流戦のときだけ（AC-006）
  - 練習に下部タブバー・全消去ダイアログが無い

### タスク D-021: 廃止: render-mode-select.browser.test.ts
- 種別: 既存変更
- 対象ファイル: tests/presentation/admin/render-mode-select.browser.test.ts
- テストファイル: 削除（試験ファイルの廃止）
- 依存先: D-020
- ウェーブ: W6
- 設計参照: delta-design.md I-10
- テスト観点:
  - A-MODE の描画試験ファイルを削除する

### タスク D-022: 廃止: render-mode-select.ts
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-mode-select.ts
- テストファイル: 削除（上のタスクで試験を削除済み）
- 依存先: D-021
- ウェーブ: W7
- 設計参照: delta-design.md I-10
- テスト観点:
  - ファイルを削除し、参照が無いことを型検査・lint で確認する

### タスク D-023: 廃止: render-practice-clear-confirm.ts
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-practice-clear-confirm.ts
- テストファイル: 削除（専用の試験なし）
- 依存先: D-020
- ウェーブ: W6
- 設計参照: delta-design.md I-10
- テスト観点:
  - ファイルを削除し、参照が無いことを型検査・lint で確認する

### タスク D-024: handler-practice-roster（全員参加の削除・削除時のパネルを閉じる）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-practice-roster.ts
- テストファイル: tests/presentation/admin/handler-practice-roster.browser.test.ts（新規）
- 依存先: D-003
- ウェーブ: W2
- 設計参照: delta-design-practice-ui.md 変更 10
- テスト観点:
  - setAllParticipation が無い
  - removeMember で開いている⚙のパネルが閉じる
  - toggleParticipation・startEditMember は従来どおり（AC-029・033）

### タスク D-025: handler-practice-play（結果を消すの削除）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-practice-play.ts
- テストファイル: tests/presentation/admin/handler-practice-play.browser.test.ts（新規）
- 依存先: なし
- ウェーブ: W1
- 設計参照: delta-design-practice-ui.md 変更 10
- テスト観点:
  - clearResult が無い
  - commitScore が従来どおり結果を保存する（AC-054・057・058）
  - 次の試合を組む・作り直し・入れ替えは従来どおり

### タスク D-026: handler-practice（振り分けの整理・syncStandingsRefresh・data-member）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-practice.ts
- テストファイル: tests/presentation/admin/handler-practice.browser.test.ts（新規）
- 依存先: D-003, D-024, D-025
- ウェーブ: W3
- 設計参照: delta-design-practice-ui.md 変更 9
- テスト観点:
  - practice-view で view を更新して再描画（AC-024）
  - practice-participation-all/none・practice-clear-* が無視される（AC-047・066）
  - practice-settings-open が data-member（AC-037）
  - syncStandingsRefresh: 成績を表示している間だけ取得・それ以外は停止

### タスク D-027: LocalStorageBottomScreenMemory（端末の記憶）
- 種別: 新規追加
- 対象ファイル: src/infrastructure/admin/local-storage-bottom-screen-memory.ts
- テストファイル: tests/infrastructure/admin/local-storage-bottom-screen-memory.browser.test.ts（新規）
- 依存先: D-002
- ウェーブ: W2
- 設計参照: delta-object-design.md O-2
- テスト観点:
  - 保存→読み出し・チーム別・タブ別の独立（AC-014）
  - 未保存は null（AC-075）
  - 壊れた JSON・型違い・長すぎる値は null
  - storage が null・書き込み失敗で例外なし
  - 別の端末の値は見ない（AC-077）

#### サブタスク
- D-027-1: load（コンストラクタを含む）（初回: モジュールの先頭〜最初の公開関数）
- D-027-2: save

### タスク D-028: screen-memory（記憶の橋渡し）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/screen-memory.ts
- テストファイル: tests/presentation/admin/screen-memory.browser.test.ts（新規）
- 依存先: D-002, D-003, D-004, D-027
- ウェーブ: W3
- 設計参照: delta-object-design.md O-4-1
- テスト観点:
  - 許可外の値は既定（progress・play。AC-075）
  - 保存は変わったときだけ
  - モード未確定・events・login では書かない
  - チームごと・状態を持たない

#### サブタスク
- D-028-1: rememberedMatchScreen（初回: モジュールの先頭〜最初の公開関数）
- D-028-2: rememberedPracticeView
- D-028-3: rememberScreens

### タスク D-029: handler-support（AdminServices に screenMemory を追加）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-support.ts
- テストファイル: なし（型の追加のみ。tests/support/admin-handler-kit.ts と handlers の試験で確認）
- 依存先: D-002
- ウェーブ: W2
- 設計参照: delta-design-tabs-routing.md 変更 5
- テスト観点:
  - AdminServices に readonly screenMemory: BottomScreenMemory を追加

### タスク D-030: 試験補助 admin-handler-kit（screenMemory の組み立て）
- 種別: 既存変更
- 対象ファイル: tests/support/admin-handler-kit.ts
- テストファイル: なし（試験補助。使う試験で確認）
- 依存先: D-027, D-029
- ウェーブ: W3
- 設計参照: delta-design-tests-key.md T-3
- テスト観点:
  - AdminServices に LocalStorageBottomScreenMemory（実 localStorage）を渡す
  - 各試験の前後で記憶を消せる

### タスク D-031: handler-tabs（上部タブの操作）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/handler-tabs.ts
- テストファイル: tests/presentation/admin/handler-tabs.browser.test.ts（新規）
- 依存先: D-006, D-010, D-028, D-029, D-030, D-004
- ウェーブ: W4
- 設計参照: delta-object-design.md O-4-6
- テスト観点:
  - AC-003・006・007（保存の呼び出しが1回）・009・011・014
  - AC-016〜019（初回の自動選択・kpc-yokohama）
  - AC-076（保存失敗でもタブは切り替わり通知が出る。通知が hashchange で消えない）
  - 設定タブ未保存での確認（モードも画面も変わらない／破棄で切り替わる）
  - 同じタブの再押しは保存しない・不正な data-mode は無視

#### サブタスク
- D-031-1: switchTab（初回: モジュールの先頭〜最初の公開関数）
- D-031-2: entryHash
- D-031-3: retryModeSync
- D-031-4: reportModeOutcome

### タスク D-032: handler-actions（login・logout の変更・selectMode の削除）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-actions.ts
- テストファイル: tests/presentation/admin/handler-actions.browser.test.ts（更新）
- 依存先: D-006, D-010, D-026, D-031
- ウェーブ: W5
- 設計参照: delta-design-tabs-routing.md 変更 4
- テスト観点:
  - login 成功で restore→selectInitial→entryHash へ移動（AC-005）
  - selectMode が無い
  - performLogout が mode.reset・clearConfirmOpen の代入なし
  - ログアウト確認（DLG-10）は従来どおり

### タスク D-033: handler-dispatch（switch-tab・DLG-8 の mode）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-dispatch.ts
- テストファイル: tests/presentation/admin/handler-dispatch.browser.test.ts（更新）
- 依存先: D-031, D-032
- ウェーブ: W6
- 設計参照: delta-design-tabs-routing.md 変更 5
- テスト観点:
  - data-action=switch-tab が switchTab に渡る
  - select-mode が無視される
  - DLG-8 の確定で mode があれば switchTab が呼ばれる
  - 従来の振り分けは不変

### タスク D-034: handlers（refresh の復元・記憶・ハッシュ書き換え・online・tick）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handlers.ts
- テストファイル: tests/presentation/admin/handlers.browser.test.ts（更新）
- 依存先: D-004, D-026, D-028, D-031, D-029, D-030, D-020
- ウェーブ: W6
- 設計参照: delta-design-tabs-routing.md 変更 3／delta-object-design.md O-4-8
- テスト観点:
  - ハッシュが反対側のとき書き換える（履歴を増やさない。AC-012）
  - 再読み込み・再ログインで記憶した下部画面を復元（AC-012・013）
  - 下部画面の切替でモードを保存しない（AC-009）
  - online・15秒で保存待ちを再試行（AC-076）
  - 成績画面を離れる・タブ切替・ログアウトで取得が止まる
  - onCancel が closeDialog だけ

### タスク D-035: handlers.integration 試験の更新
- 種別: 既存変更
- 対象ファイル: tests/presentation/admin/handlers.integration.browser.test.ts
- テストファイル: 同ファイル（更新）
- 依存先: D-034
- ウェーブ: W7
- 設計参照: delta-design-tests-key.md T-3
- テスト観点:
  - AdminServices に screenMemory
  - ログイン直後がモード選択でなくタブの画面（AC-005）
  - 再読み込み相当の復元（AC-012）

### タスク D-036: main（記憶の組み立て・onTeamLoggedIn・modeLoadFailed）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/main.ts
- テストファイル: なし（コンポジションルート。handlers.integration と Step11 の動作確認で確認）
- 依存先: D-027, D-006, D-007, D-034, D-020, D-029
- ウェーブ: W7
- 設計参照: delta-design-tabs-routing.md 変更 7
- テスト観点:
  - LocalStorageBottomScreenMemory を services.screenMemory に渡す
  - restoreFromServer の結果が ConfirmedUnselected なら selectInitial
  - render に modeLoadFailed を渡す
  - 取得失敗でも自動選択しない

### タスク D-037: admin.css ①（上部タブ・下部タブバーのボタン・A-MODE／切替ボタン列／一括ボタンの削除）
- 種別: GUI実装
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: tests/presentation/admin/admin-layout.browser.test.ts（新規）
- 依存先: D-018, D-020
- ウェーブ: W6
- 設計参照: delta-design-styles.md S-1・S-2・S-6
- テスト観点:
  - 上部タブの高さ 48px 以上・2等分・320px で欠けない（AC-002）
  - 練習・交流戦の下部タブバーの項目の高さ 56px 以上・同じ見た目（AC-021・022）
  - 320px で横スクロールなし
  - .practice-tabs・.practice-bulk・.mode-select* が無い

### タスク D-038: admin.css ②（トグルスイッチ・アイコンボタン・名簿の行）
- 種別: GUI実装
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: tests/presentation/admin/admin-layout.browser.test.ts（更新）
- 依存先: D-037, D-008, D-011, D-016
- ウェーブ: W7
- 設計参照: delta-design-styles.md S-3・S-4
- テスト観点:
  - トグルのタップ領域 64×48px 以上・つまみが左右に動く（AC-027）
  - アイコン 48×48px 以上・隣と重ならない（AC-032）
  - 320px で行が1行に収まり横スクロールなし（AC-032）

### タスク D-039: admin.css ③（結果入力の1行グリッド）
- 種別: GUI実装
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: tests/presentation/admin/admin-layout.browser.test.ts（更新）
- 依存先: D-038, D-017
- ウェーブ: W8
- 設計参照: delta-design-styles.md S-5
- テスト観点:
  - 360px で5部品が同じ行（AC-051）
  - ドラムロールと vs が名前の長さによらず中央（AC-050）
  - 名前が省略されず全文（AC-052）
  - 320px で横スクロールなし
  - ドラムロールの高さが変わらない

### タスク D-040: contrast.test の更新（新しい部品のコントラスト）
- 種別: 既存変更
- 対象ファイル: tests/presentation/styles/contrast.test.ts
- テストファイル: 同ファイル（更新）
- 依存先: D-039
- ウェーブ: W9
- 設計参照: delta-design-tests-key.md T-3
- テスト観点:
  - .practice-tabs の参照を .top-tab・.icon-btn・.toggle__track／thumb・.tabbar button に差し替え
  - 文字 4.5:1 以上・操作部品の境界と状態記号 3:1 以上（UR-033。AC-036・074）
  - 補足（タスク記述の補足であり設計変更ではない）: contrast.test.ts の ['admin', '.tabbar a.on'] は、admin.css が .tabbar a.on, .tabbar button.on の複合セレクターになったため、複合セレクターを探す形に更新する（design-sync 候補）

### タスク D-041: all-screens-theme の更新（全画面の白テーマ）
- 種別: 既存変更
- 対象ファイル: tests/presentation/all-screens-theme.browser.test.ts
- テストファイル: 同ファイル（更新）
- 依存先: D-039, D-020
- ウェーブ: W9
- 設計参照: delta-design-tests-key.md T-3
- テスト観点:
  - 全画面（練習4画面・交流戦・イベント管理）の白背景・コントラスト（AC-074）
  - clearConfirm の記述を削除
  - 上部タブ・下部タブバーを含める

### タスク D-042: practice-screens 試験の更新
- 種別: 既存変更
- 対象ファイル: tests/presentation/admin/practice-screens.browser.test.ts
- テストファイル: 同ファイル（更新）
- 依存先: D-019, D-016, D-015, D-013, D-017, D-026
- ウェーブ: W5
- 設計参照: delta-design-tests-key.md T-3
- テスト観点:
  - 全員参加・文字ボタン・結果あり/なし・結果を消す・全消去・保存しました・画面内の切替の記述を新仕様の最小の確認に直す
  - 詳細な観点は新規の試験（T-2）に移っている

### タスク D-043: practice-flow 試験の更新（練習の一連の流れ）
- 種別: 既存変更
- 対象ファイル: tests/presentation/practice-flow.browser.test.ts
- テストファイル: 同ファイル（更新）
- 依存先: D-034, D-039, D-042
- ウェーブ: W9
- 設計参照: delta-design-tests-key.md T-3
- テスト観点:
  - 名簿→トグル→⚙→次の試合を組む→ドラムロールの流れを下部タブバー・アイコンで通す
  - 全員参加・全消去の操作を除く

### タスク D-044: 名簿から削除した人の表示を例外にしない（Step11 動作確認 NG からの差し戻し）
- 種別: 既存変更（差し戻し）
- 起因: Step11 動作確認 PRR-11（名簿から削除した人がラウンドにいると「試合」が「画面を表示できませんでした」になる）。変更前（main）からある不具合で、回帰ではない
- AC: 前回 WF の AC-076（作成済みのラウンドの表示に名前が残る）に対応。本 WF の AC に追加はない
- 対象ファイル: src/presentation/admin/render-practice-round.ts
- テストファイル: tests/presentation/admin/render-practice-round.browser.test.ts（2件追加）
- 依存先: D-017
- 設計参照: design-sync-log.md DS-4
- テスト観点:
  - 試合の出場者を名簿から削除しても描画でき、「（削除した人）」が出る（aria-label にも。UUID は出ない。入れ替えモードでも名前ボタンが出る）
  - 休みの人を削除しても休み欄に「（削除した人）」が出る
### タスク D-045: 名前の控えで削除した人の名前を表示する（Step11 動作確認 NG からの差し戻し）
- 種別: 既存変更（差し戻し）
- 起因: PRR-11 の切り分け。サーバーは削除した人の名前を試合・休みに持つが、クライアントが ID に引けず、読み込み・作り直し・成績・再送で例外になった
- AC: 前回 WF の AC-076。本 WF の AC に追加はない
- 対象ファイル: src/domain/practice/practice-record.ts・src/domain/practice/pairing-context.ts・src/application/admin/practice/practice-change-factory.ts・practice-change-replayer.ts・src/infrastructure/admin/practice-state-mapper.ts・src/presentation/admin/render-practice-round.ts・render-practice-play.ts（1つの不具合の修正のため例外的に複数ファイルを1タスクにまとめた）
- テストファイル: tests/domain/practice/practice-record.test.ts（7件）・tests/infrastructure/admin/supabase-practice-state-reader.test.ts（1件）・tests/application/admin/practice/practice-change-factory.test.ts（1件）・practice-record-workspace.test.ts（2件）・practice-record-workspace-restore.test.ts（1件）・tests/presentation/admin/render-practice-round.browser.test.ts（1件）
- 依存先: D-044
- 設計参照: design-sync-log.md DS-1〜DS-3
- テスト観点:
  - 名前の控え（formerNames）の保持、未知の ID は例外なし、成績に UUID が出ない
  - 名簿にいない名前を含む今日のラウンドを読める（合成 ID。同じ名前なら同じ ID）
  - 削除した人がいるラウンドの作り直し・次のラウンド・再送（replay）が例外にならない
### タスク D-046: 下部タブの高さをそろえる（Step11 動作確認 NG からの差し戻し）
- 種別: 既存変更（差し戻し）
- 起因: PBN-05（練習と交流戦の下部タブの高さが 1〜2px 違う。button は line-height が normal、a は本文の 1.5 を継承）
- AC: AC-021
- 対象ファイル: src/presentation/styles/admin.css（`.tabbar button` に `line-height: inherit`）
- テストファイル: tests/presentation/admin/admin-layout.browser.test.ts（1件追加。練習と交流戦の下部タブの高さの差が 1px 以内）
- 依存先: D-039
- 設計参照: design-sync-log.md DS-5
- テスト観点:
  - 練習と交流戦の下部タブの 1 項目の高さの差が 1px 以内
## タスクサマリー
- 新規追加タスク: 8件
- 既存変更タスク: 32件（Step11 差し戻しの D-044〜D-046 を除く）
- GUI実装タスク: 3件
- 合計: 43件（うち廃止のタスク 3件）。Step11 差し戻しで D-044〜D-046 の3件を追加し、実施済みは計46件
- ウェーブ数: 9（差し戻しの W10 を除く）

## 網羅性チェック結果
- チェック回数: 2回（1回目: delta-program-structure.md P-1 の追加・廃止・変更の src ファイル一覧（39件）をスクリプト `.aide/tmp/check-task-coverage.mjs` でタスクの対象ファイルと照合→漏れ0（変更なしと確定した7ファイルを除く）、2回目: delta-design.md のインターフェース影響サマリ I-1〜I-13、分割ファイルの「変更 N」「新規 N-」、delta-design-tests-key.md T-2・T-3・T-4、REQ-C-001〜016 を目視で照合→追加漏れなし）。
- 設計書の総変更項目数: 43件（新規 src 8＋変更 src のファイル 20＋mode-service 1（タスク2）＋admin.css 1（タスク3）＋廃止 src 2＋廃止試験 1＋試験の更新・試験補助 6＋試験用ダミーキー 1、をタスク単位（1ファイル＝1タスク、サブタスクは新規の公開関数単位）に分けた結果）
- タスクリストの総タスク数: 43件（サブタスクは新規モジュールの公開関数単位で 15件。D-008・D-009・D-014・D-018・D-027・D-028・D-031 の7モジュール＝icon-button・render-practice-controls・render-practice-member-setting・render-tab-bars・LocalStorageBottomScreenMemory・screen-memory・handler-tabs）
- 同一ファイル・同一試験ファイルの競合: なし（スクリプト `.aide/tmp/gen-task-list.mjs` が、同じファイルに書くタスク同士に依存の経路があることを検証。mode-service.ts（2件）・admin.css（3件）・mode-service 試験・admin-layout 試験は直列）
- 循環依存: なし（トポロジカルソートでウェーブを算出できた）
- 最終結果: 漏れなし

## 除外したもの（計画しないものと理由）
- リグレッションテスト（既存試験の全実行）、全体の型検査・lint・ビルド・check:dist: Step11 の工程①で 1 回実施する設計（impl-task-planning「リグレッションテストは実装タスクとして計画しない」）。
- tests/integration/**・tests/support/integration-seed.ts・practice-services-kit.ts（変更なしに確定。Step11 のリグレッションで成功を確認）。
- handler-practice-settings.ts・handler-forms.ts・drum-roll*.ts・ドメイン・RPC・DB（変更なし。型検査・既存試験で確認）。
- 本番の混入検査 `scripts/check-secret-leak.mjs`（本番の運営PINが必要なため、D-001 のタスクでは実行しない。Step11、または PIN を持つ人が実行）。
