# 差分タスクリスト
## 対策種別
根本対策（fix-plan.md より引き継ぎ）
## 依存関係グラフ
```mermaid
graph TD
  B-001[B-001 EventAdminService.createAsCurrentEvent]
  B-002[B-002 render-admin-app NoEvent ボタン]
  B-003[B-003 handler-actions createEvent]
  B-004[B-004 結線の通し試験 handlers.browser.test]
  B-005[B-005 実Supabase通し試験の更新]
  B-006[B-006 サービスの実Supabase試験]
  B-001 --> B-003
  B-001 --> B-006
  B-002 --> B-004
  B-003 --> B-004
  B-003 --> B-005
```
実行リンク: 依存先が無い B-001・B-002 を同時に起動できる。B-001 完了で B-003・B-006、B-002 と B-003 の完了で B-004、B-003 完了で B-005。同一ファイルを変更するタスク同士は無い（B-002 と B-004 は別のテストファイル）。循環依存なし。

## タスク進捗
| タスクID | 状態 |
|---|---|
| B-001 | ✅ done |
| B-002 | ✅ done |
| B-003 | ✅ done |
| B-004 | ✅ done |
| B-005 | ✅ done |
| B-006 | ✅ done |

## タスク一覧
### タスク B-001: EventAdminService.createAsCurrentEvent の追加
- 種別: 既存変更
- 対象ファイル: src/application/admin/event-admin-service.ts
- テストファイル: tests/application/admin/event-admin-service.browser.test.ts
- 依存先: なし
- 設計参照: fix-design.md の「変更対象2」
- テスト観点:
  - createAsCurrentEvent が createEvent の後に setCurrentEvent を呼ぶ（呼び出し順）
  - createEvent が失敗（名前不正の Validation・通信失敗）したとき setCurrentEvent を呼ばない
  - setCurrentEvent だけ失敗したとき、そのエラーを送出し、同じ eventId で再度呼ぶと現在化まで成功する（作成は冪等）
  - 成功時に eventId を返す
  - 既存の createEvent は現在化しない（UC-025）ことが変わらない

### タスク B-002: NoEvent 本文に「イベントを作る」ボタンを追加（messageScreen・body）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-admin-app.ts
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts
- 依存先: なし
- 設計参照: fix-design.md の「変更対象1」
- テスト観点:
  - 進行・編集・取込・設定の各ルートで、NoEvent のとき data-action="new-event" の「イベントを作る」ボタンが1つ出て、リンク（a）は出ない（既存 AC-053 の NoEvent 試験を更新）
  - イベントがあるとき、共有（QR）タブ、練習モード、モード未選択、ヘッダーには出ない
  - 取得失敗（Communication）の画面は従来どおり「再読み込み」ボタンで、新ボタンは出ない
  - all-screens-theme の NoEvent ケース（tests/presentation/all-screens-theme.browser.test.ts）が変わらず通ることを確認する

### タスク B-003: createEvent ハンドラを作成→現在化に変更（busy・失敗時・処理中キャンセルの判定）
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-actions.ts
- テストファイル: tests/presentation/admin/handler-actions.browser.test.ts
- 依存先: B-001
- 設計参照: fix-design.md の「変更対象3」
- テスト観点:
  - 成功時: createAsCurrentEvent が呼ばれ、ダイアログを閉じ、設定タブへ移り、現在のイベントが新イベントになる
  - 名前が不正（空・41文字）のときダイアログが開いたまま、現在化は呼ばれない（既存試験が通る）
  - 作成後の現在化だけ失敗したとき、ダイアログが開いたまま・エラー表示・dialog.busy が false に戻り、同じ eventId で再度確定すると現在化が成功する
  - 処理中は確定ボタンが無効（dialog.busy が true）で、確定を重ねても作成・現在化が1回ずつしか呼ばれない（二重送信）
  - 処理中にキャンセルされたとき、成功しても設定タブへ移らず、ダイアログ状態に触れない
  - 競合・再ログインのときダイアログが閉じる

### タスク B-004: 画面から作成までの通し（結線）試験の追加
- 種別: 既存テスト変更
- 対象ファイル: tests/presentation/admin/handlers.browser.test.ts
- テストファイル: tests/presentation/admin/handlers.browser.test.ts
- 依存先: B-002, B-003
- 設計参照: fix-design.md の「既存テストへの影響」と fix-plan.md の追加テスト方針
- テスト観点:
  - イベントが無い状態で、NoEvent のボタンを押す → ダイアログに名前を入力 → 作成 → 現在化 → 設定タブへ移る（修正前に失敗し、修正後に成功する再現試験を兼ねる）
  - #/events の直接指定は従来どおり events 画面を開かない（AC-053 の既存試験が通る）

### タスク B-005: 実 Supabase の通し試験の期待値更新（作成後に現在のイベントが新イベント）
- 種別: 既存テスト変更
- 対象ファイル: tests/presentation/admin/handlers.integration.browser.test.ts
- テストファイル: tests/presentation/admin/handlers.integration.browser.test.ts
- 依存先: B-003
- 設計参照: fix-design.md の「既存テストへの影響」
- テスト観点:
  - createEvent_withName_movesToSettingsAndLoadsTheNewEvent に、作成後に現在のイベントが新イベントになることの確認を追加する（後始末の seeder.setCurrentEvent は既にある）
  - ローカルに Docker が無く実行できない。CI の統合試験で確認する前提で、型検査と lint を通す

### タスク B-006: サービスの実 Supabase 試験の追加（作成→現在化）
- 種別: 既存テスト変更
- 対象ファイル: tests/application/admin/event-admin-service.integration.test.ts
- テストファイル: tests/application/admin/event-admin-service.integration.test.ts
- 依存先: B-001
- 設計参照: fix-design.md の「変更対象2」と fix-plan.md の追加テスト方針（CI の db-test と統合試験）
- テスト観点:
  - createAsCurrentEvent のあと、現在のイベントが新イベントになる
  - 同じ eventId で再度呼んでも成功し、イベントが二重に作られない
  - ローカルに Docker が無く実行できない。CI の統合試験で確認する前提で、型検査と lint を通す

## 網羅性チェック結果
- チェック回数: 2回（1回目で、fix-design.md の欄①の変更項目と、既存テストへの影響の更新対象に対する漏れを検出し B-006 を追加。2回目で漏れなし）
- 設計書の総変更項目数: 6件（変更対象1〜3の実装3件、既存テストの変更・追加3件〔handlers.browser・handlers.integration・サービスの実 Supabase 試験。all-screens-theme は影響なしで確認のみ〕）
- タスクリストの総タスク数: 6件
- 最終結果: 漏れなし

## タスクサマリー
- 既存変更タスク: 3件
- 新規追加タスク: 0件
- 既存テスト変更タスク: 3件
- 合計: 6件

備考: リグレッションテスト（既存テスト全実行）は動作確認Stepで1回行うため、タスクに含めない。fix-design.md の「更新が必要な設計資料」（欄②）は doc-sync の入力で、タスクにしない。

