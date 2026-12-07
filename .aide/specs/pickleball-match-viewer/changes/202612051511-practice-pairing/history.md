# 変更・不具合対応履歴

## 初回変更
- 日付: 2026-12-07（変更WF 202612051511-practice-pairing の設計書反映〔Step12〕。変更の開始は 2026-12-05）
- 依頼内容: 運営ページに「練習用のペア決め」機能を追加し、閲覧ページに「練習」タブを追加する（change-requirements.md の REQ-C-001〜017・AC-001〜111）。
  - 名簿は手動入力または CSV の一括取込。名簿から参加者を選び、コート数を入れて「試合を始める」で自動でペアを決める。
  - 条件: 試合数をそろえる → 固定ペア・人ごとの設定・対戦種類（男子ダブルスvs女子ダブルスの禁止など6通り）→ 同じペア・同じ相手の繰り返しを減らす。
  - 最新ラウンドの「作り直し」と「入れ替え」、点数のボタン入力、人ごとの成績、端末の localStorage への保存、運営PIN付きの Supabase へのアップロード・読み込み・削除、閲覧ページの練習日一覧・通算成績。
  - 練習の画面は運営PINなしで使える（アップロードと削除だけPIN）。
- 変更概要:
  - **追加が中心**。交流戦の既存クラス・RPC・テーブル・マイグレーションは変更しない。既存コードは、型の和集合（画面ID）・定数配列（タブ）・フィールド（状態・サービス束・描画入力）の拡張と画面の振り分けの分岐の追加だけ（公開メソッドの引数・戻り値の変更なし）。
  - ドメイン: `src/domain/practice/`（集約 `PracticeSession`、名簿・設定・ラウンド・点数の値オブジェクト、`PairingPlanner`〔全探索20万通りまで・山登り評価25,000回まで〕、`PracticeStandings`、`RosterCsvParser`、`PracticeSessionJson`）。ポート `PracticeSessionRepository`・`PairingRandom`。
  - アプリケーション層: 運営は `PracticeWorkspace`・`PracticeRoundService`・`PracticeRosterImportService`・`PracticeRemoteService`、閲覧は `PracticeViewerService`。PIN は保持せず、専用の `PracticeUploadGateway` を使う。
  - インフラ: `LocalStoragePracticeSessionStore`・`SupabasePracticeUploadGateway`・`SupabasePracticeSessionRepository`・`TextDecoderRosterCsvReader`・`MathPairingRandom` ほか。
  - DB: 10本目のマイグレーション `20261205200000_practice_sessions.sql`（テーブル `practice_sessions`・RLS・読み取りRPC3本・PIN付きRPC2本）。pgTAP は `09_rpc_practice_sessions.test.sql` を追加し、`01`・`04` を更新。
  - 要件: UR-030 を練習だけ例外にし、UR-004・018・021・031 に注記、UR-044〜051 を追加。用語7つを追加。
- 関連ドキュメント: change-requirements.md, delta-design.md（索引）, delta-design-*.md（分割8本）, delta-*.md（設計系共通スキルの差分7本）, impact-analysis.md, approach.md, design-sync-log.md, delta-task-list.md, impl-process-checklist.md, testing/（試験書8本・test-function-list.md・evidence/）

### 設計判断（主なもの。詳細は delta-design.md「設計で決めた事項」D-P01〜D-P13）
- 名前は正規化せず完全一致。名簿の人はメンバーIDで参照し、名前の修正でラウンド・設定が壊れない（D-P05）。
- PIN はアップロード・削除のたびに入力させ、保持しない。既存の `AdminCommandGateway`・`AuthorizedCommandExecutor` は使わない。失敗ロックは `private.admin_pin` を共有（連続5回・60秒）。
- 通算成績の集計規則は TypeScript の `PracticeStandings` の1か所に置く。DB は元データ（`score_records`）を持つだけ。
- 日別の本体の読み込みは、練習日を選んだとき（利用者の操作）に1件だけ読む。一覧にはラウンドの内容を含めない（D-P13）。
- 上限: 本体256KiB・名簿100名・ラウンド100・1ラウンド25試合・練習会500件・一覧200件・CSV 1MB・コート数25（D-P10）。

### 設計同期（実装中の補足。design-sync-log.md）
DS-1〜DS-27 の27件。実装の最終形に合わせて既存設計書へ反映した（program-design-index.md「実装時の設計補足一覧」に全件、各設計書に関係する行を再掲）。
| 区分 | DS |
|---|---|
| シグネチャ・補助型の補足 | DS-1・3・4・8・10・11・13・14 |
| ファイル分割（200行目安） | DS-6（`practice-session-json-reader.ts`）・DS-9（`pairing-combinations.ts`）・DS-14（`practice-store-index.ts`） |
| 設計の矛盾・不足の解消 | DS-2・5・7・12・15・16・17・18・19・20・22 |
| 試験の不安定・測定の記録 | DS-21（性能測定。設計変更なし）・DS-23・DS-26（壁時計の上限を粗い安全網にした） |
| 動作確認からの差し戻し | DS-24（描き直しとボタン操作。`PRESS_GUARD_MS`=1秒）・DS-25（保存失敗の文言を GUI 設計に統一）・DS-27（誤PIN・ロック・通信失敗・削除ダイアログ・通算成績の注記を GUI 設計に合わせた） |

### 試験結果（Step11 時点。.aide/tmp/fs-change-phase2-report.txt のとおり）
- リグレッション: typecheck 0件・lint 0件・unit 122ファイル 2367件・browser 67ファイル 1665件・build・check:dist すべて成功。
- 動作確認: 試験書8本のうち AI 実施124件を実画面（Playwright。偽 Supabase を使う項目は evidence/remote.mjs の40件）とコマンドで実施。NG は差し戻し（DS-24〜27）で修正し、再実行で OK。
- ユーザー実施9件（UP-17・RS-08・RS-15・HS-21・HS-22・DB-06・LC-17・SG-13・VW-17）とリリース時の AI 実施4件（DB-01〜04）は PENDING-010 に登録（公開後に実施）。
- DB の pgTAP と統合試験（ローカル Supabase。Docker が必要）は実行できず保留（PENDING-001 に追記）。10本目の本番適用前に、運営が dump と動作確認を行う（docs/operations-checklist.md 1-2）。

### 記録ファイル3本の消失と復元（PENDING-009）
- 2026-12-06 16:35 頃以降に、delta-task-list.md・impl-process-checklist.md・design-sync-log.md が原因不明で消失した（changes_dir は git 未追跡）。2026-12-07 09:58 に、生成スクリプトと更新スクリプト（Temp の p2 フォルダ）・Kiro のエディタ履歴から復元した。
- 復元版は原本と同一ではない。delta-task-list.md は原本より約8KB小さい。親タスク完了チェック行は末尾の節にまとめ、Wave 1〜5 の14件の文面は推定。design-sync-log.md の DS-12 は原本の文面が残っておらず、D-069・D-077 の記録から推定した（DS-1〜11 は旧版のため、旧版の保存後に直した箇所があれば反映されていない）。
- 各ファイルの先頭に復元版であることを明記した。ソース・試験・差分設計には影響しない。

### 未解決（PENDING）
- PENDING-001: ローカル Supabase での DB 試験（pgTAP）・統合試験の実行（本変更の `09`・`01`・`04` と統合試験を追記済み）。
- PENDING-007: 全試験を一度に実行したときだけ起きる実ブラウザ試験の不安定（既存。本変更の負荷試験でも追記）。
- PENDING-009: 記録ファイル3本の消失と復元。
- PENDING-010: ユーザー実施の動作確認9件とリリース時 AI 実施4件（公開後）。

### 設計書への反映（Step12）
- 反映先: user-requirements.md・system-requirements.md・gui-design.md・layered-architecture.md・ubiquitous-language.md・infra-interface-design.md・program-structure.md・program-design-index.md・object-design-{shared-logic-domain, shared-logic-infrastructure, admin-page-application, admin-page-infrastructure, viewer-page-application}.md・function-spec-{admin-page, viewer-page, shared-logic, supabase-schema-and-rpc}.md・system-architecture.md・development-plan.md・dev-environment.md・usecases/（UC-040〜045 を新規採番。usecase-list.md を更新）・docs/operations-checklist.md。変更なし: program-artifact-list.md（成果物は増えない）・object-design-viewer-page-infrastructure.md（追加なし）。
- 反映の方法: ユーザー要件・システム要件・GUI設計・既存の索引表は該当箇所へ直接マージ。クラス・関数・DB・インフラ・プログラム構成・DDD・ユビキタス言語は、各設計書の末尾に「練習機能の追加」の章を設け、差分設計の本文を実装の最終形（DS 補足を含む）に合わせて追記した（既存の記述の書き換えを要する箇所は、既存記述に練習機能の追記を併記する形にとどめた）。
