# 差分タスクリスト

> 作成: change-task-planner-prompt.md（impl-task-planning 共通スキル準拠）の手順を、サブエージェントを起動できないため本エージェントが実行した。
> 入力: delta-design.md（索引）＋分割8本（white-theme・now-here-text・all-court-table・roster-domain・db-schema-rpc・application-infra・ui-roster-open・rollout-tests）、impact-analysis.md（更新版。シグネチャ追跡 S1〜S36、Phase 1 未検出14か所）、delta-object-design.md・delta-program-structure.md（全行読了）。delta-gui-design.md・delta-infra-interface.md・delta-ddd-modeling.md・delta-user-requirements.md・delta-system-requirements.md の5本は全行を読んでいない（末尾の「懸念事項」を参照）。
> feature_name: pickleball-match-viewer ／ changes_dir: `.aide/specs/pickleball-match-viewer/changes/202612021415-ui-roster-open-propagation`
> パスは、特記がなければプロジェクトルート（`pickle_league_manager/`）からの相対パス。
> 工程チェック表（impl-process-checklist.md）は、次の作業（Step8 後半）で本リストから作る。本ファイルでは作らない。

## 前提・運用ルール

### タスク構造
- 親タスク ＝ 1ファイル（実装ファイルと、その試験ファイルのペア）。同じファイルを変更するタスクは1つにまとめた。
- サブタスク ＝ publicメソッド（関数）単位。**新規クラス・新規ファイルにだけ**付ける。既存ファイルの変更は、サブタスクなし（変更箇所単位の親タスク）。
- 1サブタスクで変更するファイルは1つだけ。複数ファイルにまたがるタスクは作っていない。
- 試験だけを変えるファイル（`tests/support/`・横断試験など）は、試験ファイルを対象ファイルとする親タスクにした。
- 親タスクごとの `種別` は、新規追加／既存変更／GUI実装（`src/presentation/` と `mockups/` の画面・文言・スタイル）。

### テスト方針（ユーザー判断。delta-design-rollout-tests.md 変更対象5-3）
- **実行して合格させる**: 型検査（`npm run typecheck`）・静的解析（`npm run lint`）・単体試験（`npm test`）・実ブラウザ試験のうち DB 接続を要さないもの（`npm run test:browser`）・ビルド（`npm run build`）・配信物検査（`npm run check:dist`）。
- **作成・レビューまで。run_test は ⏸ 保留（PENDING-001 の対象に追加）**: pgTAP（`supabase/tests/database/` の 07 の新規と 01・03・04・05・06 の更新）、統合試験（`*.integration.test.ts`・`*.integration.browser.test.ts`。ローカル Supabase 必須）。ダミー・スタブは作らない（layered-architecture.md の試験方針）。
- 各タスクの「試験の扱い」に、実行する試験と保留する試験を分けて書いた。保留の試験だけを持つタスクの run_test 工程は ⏸ 保留とする（次の作業の工程チェック表で表現する）。
- 非プログラム成果物（CSS・HTML・文書・モック）は、実装と設計準拠レビューだけを行い、専用の試験は作らない（CSS の値は `contrast.test.ts`（D-065）と全画面試験（D-066）が検査する）。
- リグレッションテスト（既存の試験の全実行）は実装タスクとして計画しない（動作確認 Step で1回実施する設計に統一）。

### 本番適用は実装タスクではない
DB dump・`supabase db push`・`scripts/smoke-prod-rpc.mjs` の実行・試験用イベントの削除・フロント公開は、本リストの末尾「リリース作業（オーケストレータが実施）」に分けた。実装タスクは D-058（スクリプトの作成）までで、実行はしない。

### Wave とフェーズ
- **Wave**: 依存先がすべて完了したタスクを、1 Wave あたり最大6タスクで並列に実行する（coding-test-2review の1 Wave 上限）。同じ Wave のタスクは互いに依存せず、同一ファイル・同一試験ファイルを変更しない。Wave は下の「Wave 構成」の表のとおり（W1〜W14）。
- **フェーズ**（論理的なまとまり。ユーザー試験のマイルストーンは変更WFでは設けない）:
  - フェーズA ドメイン層: D-001〜D-011
  - フェーズB アプリケーション層・インフラ層と周辺の試験: D-012〜D-028
  - フェーズC 閲覧ページ: D-029〜D-036
  - フェーズD 運営ページ: D-037〜D-051
  - フェーズE DB・スクリプト: D-052〜D-059
  - フェーズF スタイル・HTML・画面横断の試験: D-060〜D-066
  - フェーズG 運用文書・手動試験計画・モック: D-067〜D-079

## 依存関係グラフ

循環依存なし（トポロジカルソートで確認。Wave の割り当てが完了した）。同一ファイル・同一試験ファイルの競合は、下の「同一ファイル競合チェック」で確認した。ノードは親タスク。

```mermaid
graph TD
  D001["D-001 AbsentEntry"]
  D002["D-002 Roster"]
  D003["D-003 RosterExtractor"]
  D004["D-004 ImportIssue"]
  D005["D-005 ImportReport"]
  D006["D-006 EventSnapshot"]
  D007["D-007 MatchTable"]
  D008["D-008 Event"]
  D009["D-009 domain-builders"]
  D010["D-010 OpenPropagationPlan"]
  D011["D-011 ImportValidator"]
  D012["D-012 AdminCommandGateway"]
  D013["D-013 RestoreOpenSlotsOp"]
  D014["D-014 RestoreMatchTableOp"]
  D015["D-015 MatchTableEditService"]
  D016["D-016 RestoreSlotNameOp削除"]
  D017["D-017 undoable-operation"]
  D018["D-018 MatchTableImportService"]
  D019["D-019 EventAdminService"]
  D020["D-020 ViewerHomeQuery"]
  D021["D-021 SnapshotMapper"]
  D022["D-022 RpcPayloadSerializer"]
  D023["D-023 SupabaseAdminGateway"]
  D024["D-024 event-repository統合試験"]
  D025["D-025 executor統合試験"]
  D026["D-026 restore-operations試験"]
  D027["D-027 next-match-finder試験"]
  D028["D-028 template-csv試験"]
  D029["D-029 view-text"]
  D030["D-030 render-all-table"]
  D031["D-031 render-all"]
  D032["D-032 render-app"]
  D033["D-033 render-home"]
  D034["D-034 render-picker"]
  D035["D-035 viewer handlers"]
  D036["D-036 viewer main"]
  D037["D-037 ui-state"]
  D038["D-038 settings-form"]
  D039["D-039 messages"]
  D040["D-040 render-dialog"]
  D041["D-041 render-settings"]
  D042["D-042 render-import"]
  D043["D-043 render-progress"]
  D044["D-044 render-admin-app"]
  D045["D-045 admin-handler-kit"]
  D046["D-046 admin-service-kit"]
  D047["D-047 handler-forms"]
  D048["D-048 handler-actions"]
  D049["D-049 admin handlers"]
  D050["D-050 admin main"]
  D051["D-051 handler-support試験"]
  D052["D-052 migration7"]
  D053["D-053 migration8+pgTAP07"]
  D054["D-054 pgTAP01"]
  D055["D-055 pgTAP04"]
  D056["D-056 pgTAP05"]
  D057["D-057 pgTAP06"]
  D058["D-058 smoke-prod-rpc"]
  D059["D-059 integration-seeder"]
  D060["D-060 base.css"]
  D061["D-061 viewer.css"]
  D062["D-062 admin.css"]
  D063["D-063 index.html"]
  D064["D-064 admin/index.html"]
  D065["D-065 contrast試験"]
  D066["D-066 全画面試験"]
  D067["D-067 operations-checklist"]
  D068["D-068 manual-test-plan"]
  D069["D-069 pending-issues"]
  D070["D-070 mock style.css"]
  D071["D-071 mock admin.css"]
  D072["D-072 mock admin-edit"]
  D073["D-073 mock admin-import"]
  D074["D-074 mock admin-progress"]
  D075["D-075 mock admin-settings"]
  D076["D-076 mock admin-share"]
  D077["D-077 mock viewer-all"]
  D078["D-078 mock viewer-home"]
  D079["D-079 mock viewer-name-picker"]
  D001 --> D002
  D004 --> D005
  D002 --> D006
  D009 --> D006
  D002 --> D007
  D009 --> D007
  D002 --> D008
  D009 --> D008
  D001 --> D009
  D002 --> D009
  D009 --> D010
  D003 --> D011
  D004 --> D011
  D005 --> D011
  D009 --> D011
  D002 --> D012
  D012 --> D013
  D012 --> D014
  D009 --> D014
  D010 --> D015
  D007 --> D015
  D006 --> D015
  D012 --> D015
  D013 --> D015
  D009 --> D015
  D015 --> D016
  D016 --> D017
  D011 --> D018
  D012 --> D018
  D014 --> D018
  D009 --> D018
  D005 --> D018
  D012 --> D019
  D009 --> D019
  D002 --> D019
  D002 --> D020
  D009 --> D020
  D001 --> D021
  D002 --> D021
  D002 --> D022
  D009 --> D022
  D012 --> D023
  D022 --> D023
  D009 --> D023
  D002 --> D023
  D021 --> D024
  D009 --> D024
  D023 --> D025
  D013 --> D026
  D014 --> D026
  D016 --> D026
  D009 --> D027
  D011 --> D028
  D020 --> D030
  D029 --> D030
  D029 --> D031
  D030 --> D031
  D029 --> D032
  D009 --> D032
  D029 --> D033
  D020 --> D034
  D020 --> D035
  D030 --> D035
  D031 --> D035
  D035 --> D036
  D002 --> D038
  D009 --> D038
  D004 --> D039
  D037 --> D041
  D038 --> D041
  D037 --> D042
  D005 --> D042
  D018 --> D042
  D039 --> D042
  D037 --> D044
  D041 --> D044
  D042 --> D044
  D018 --> D045
  D018 --> D046
  D018 --> D047
  D019 --> D047
  D037 --> D047
  D038 --> D047
  D039 --> D047
  D045 --> D047
  D046 --> D047
  D015 --> D048
  D002 --> D048
  D037 --> D048
  D039 --> D048
  D040 --> D048
  D045 --> D048
  D046 --> D048
  D037 --> D049
  D038 --> D049
  D018 --> D049
  D045 --> D049
  D046 --> D049
  D018 --> D050
  D037 --> D051
  D045 --> D051
  D052 --> D053
  D052 --> D054
  D053 --> D054
  D053 --> D055
  D053 --> D056
  D053 --> D057
  D053 --> D058
  D053 --> D059
  D060 --> D061
  D060 --> D062
  D060 --> D065
  D061 --> D065
  D062 --> D065
  D031 --> D066
  D032 --> D066
  D033 --> D066
  D040 --> D066
  D043 --> D066
  D044 --> D066
  D060 --> D066
  D061 --> D066
  D062 --> D066
  D063 --> D066
  D064 --> D066
  D053 --> D067
  D058 --> D067
  D053 --> D069
  D060 --> D070
  D062 --> D071
  D070 --> D072
  D071 --> D072
  D070 --> D073
  D071 --> D073
  D070 --> D074
  D071 --> D074
  D070 --> D075
  D071 --> D075
  D070 --> D076
  D071 --> D076
  D070 --> D077
  D071 --> D077
  D070 --> D078
  D071 --> D078
  D070 --> D079
  D071 --> D079
```

### 実行リンク（矢印の左が完了したら右を開始）

- D-001 → D-002, D-009, D-021
- D-002 → D-006, D-007, D-008, D-009, D-012, D-019, D-020, D-021, D-022, D-023, D-038, D-048
- D-003 → D-011
- D-004 → D-005, D-011, D-039
- D-005 → D-011, D-018, D-042
- D-006 → D-015
- D-007 → D-015
- D-009 → D-006, D-007, D-008, D-010, D-011, D-014, D-015, D-018, D-019, D-020, D-022, D-023, D-024, D-027, D-032, D-038
- D-010 → D-015
- D-011 → D-018, D-028
- D-012 → D-013, D-014, D-015, D-018, D-019, D-023
- D-013 → D-015, D-026
- D-014 → D-018, D-026
- D-015 → D-016, D-048
- D-016 → D-017, D-026
- D-018 → D-042, D-045, D-046, D-047, D-049, D-050
- D-019 → D-047
- D-020 → D-030, D-034, D-035
- D-021 → D-024
- D-022 → D-023
- D-023 → D-025
- D-029 → D-030, D-031, D-032, D-033
- D-030 → D-031, D-035
- D-031 → D-035, D-066
- D-032 → D-066
- D-033 → D-066
- D-035 → D-036
- D-037 → D-041, D-042, D-044, D-047, D-048, D-049, D-051
- D-038 → D-041, D-047, D-049
- D-039 → D-042, D-047, D-048
- D-040 → D-048, D-066
- D-041 → D-044
- D-042 → D-044
- D-043 → D-066
- D-044 → D-066
- D-045 → D-047, D-048, D-049, D-051
- D-046 → D-047, D-048, D-049
- D-052 → D-053, D-054
- D-053 → D-054, D-055, D-056, D-057, D-058, D-059, D-067, D-069
- D-058 → D-067
- D-060 → D-061, D-062, D-065, D-066, D-070
- D-061 → D-065, D-066
- D-062 → D-065, D-066, D-071
- D-063 → D-066
- D-064 → D-066
- D-070 → D-072, D-073, D-074, D-075, D-076, D-077, D-078, D-079
- D-071 → D-072, D-073, D-074, D-075, D-076, D-077, D-078, D-079
- D-009, D-029, D-033 → D-080（Step11 OP-04 で追加。D-080 の中は D-080-1 → D-080-2・D-080-3 → D-080-4・D-080-5）

### 並列スタート可能（依存先なし）

- D-001, D-003, D-004, D-029, D-037, D-040, D-043, D-052, D-060, D-063, D-064, D-068

### Wave 構成（1 Wave 最大6タスク。同じ Wave は並列に起動できる）

| Wave | タスク（親タスク） | 備考 |
|---|---|---|
| W1 | D-001, D-003, D-004, D-029, D-037, D-052 | 依存先なしの起点（新規クラス・型・文言・状態型・マイグレーション7） |
| W2 | D-002, D-005, D-033, D-039, D-053, D-060 | `Roster` が確定する（以降のドメイン・試験の前提） |
| W3 | D-009, D-012, D-021, D-040, D-043, D-062 | 試験の組み立てヘルパーとゲートウェイのポートが確定する |
| W4 | D-006, D-007, D-010, D-011, D-014, D-020 | |
| W5 | D-013, D-018, D-019, D-022, D-030, D-038 | |
| W6 | D-015, D-023, D-031, D-032, D-041, D-042 | |
| W7 | D-016, D-035, D-044, D-045, D-046, D-058 | `RestoreSlotNameOperation` の削除は編集サービスの更新後 |
| W8 | D-008, D-061, D-063, D-064, D-070, D-071 | |
| W9 | D-017, D-024, D-025, D-026, D-027, D-028 | |
| W10 | D-034, D-036, D-047, D-048, D-049, D-050 | 運営の入力処理・閲覧の画面ハンドラ |
| W11 | D-051, D-054, D-055, D-056, D-057, D-059 | pgTAP の更新（作成・レビューのみ） |
| W12 | D-065, D-066, D-067, D-068, D-069, D-072 | 横断の試験（コントラスト比・全画面）と文書 |
| W13 | D-073, D-074, D-075, D-076, D-077, D-078 | モックの再作成 |
| W14 | D-079 | モックの再作成（最後の1件） |
| W15 | D-080 | Step11 OP-04 で発見した設計漏れの修正（Step10 への差し戻しで追加）。サブタスク D-080-1〜D-080-5 は逐次。依存先 D-009・D-029・D-033 は完了済み |

- 依存先が全て完了したタスクは即座に起動できる。実装フェーズは、上の表の Wave 順を目安に、依存先が完了済みのタスクを最大6件まで同時に起動する（表より早く起動できるタスクがあれば、前倒ししてよい。ただし1 Wave 6件の上限は守る）。
- 同一親タスク内のサブタスクは、上から順に逐次実行する（並列不可）。

### 同一ファイル競合チェック（確認済み）
- 同じ実装ファイルを変更する親タスクは無い（1ファイル＝1親タスク）。
- 同じ試験ファイルに書き込む親タスクは無い。試験を共有しそうな組を次のように分けた: `tests/support/domain-builders.ts`＝D-009 だけ（利用側はすべて D-009 に依存）／`tests/support/admin-handler-kit.ts`＝D-045・`admin-service-kit.ts`＝D-046（利用側 D-047・D-048・D-049・D-051 が依存）／`tests/presentation/viewer/handlers.*.test.ts`＝D-035 と `tests/presentation/admin/handlers.*.test.ts`＝D-049（ディレクトリが別）／`restore-operations.browser.test.ts`＝D-026 だけ（D-013・D-014・D-016 に依存）／pgTAP 01＝D-054、03＝D-052、04＝D-055、05＝D-056、06＝D-057、07＝D-053。
- 同じ Wave の中で、ファイル・試験ファイルを共有するタスクは無い。

## タスク一覧

### フェーズA ドメイン層

### タスク D-001: AbsentEntry（欠席者。名前＋開始ラウンドの値）
- 種別: 新規追加
- 対象ファイル: src/domain/event/absent-entry.ts
- テストファイル: tests/domain/event/absent-entry.test.ts
- 依存先: なし
- Wave: W1
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象2: 2-1. AbsentEntry」
- テスト観点:
  - `of(name, fromRound)` で生成でき、不変。`isAbsentAt(round)` は開始ラウンドの前で偽・開始ラウンドと後で真（境界）
  - `equals` は名前と開始ラウンドの両方が等しいときだけ真
- 試験の扱い: 実行（単体）

#### サブタスク
- D-001-1: `AbsentEntry.of`（コンストラクタ込み）
- D-001-2: `isAbsentAt`
- D-001-3: `equals`

### タスク D-002: Roster（1つの一覧＋欠席者）
- 種別: 既存変更
- 対象ファイル: src/domain/event/roster.ts
- テストファイル: tests/domain/event/roster.test.ts（`buildRoster` を使わず `Roster.of` を直接使って書く。D-009 が D-002 に依存するため）
- 依存先: D-001
- Wave: W2
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象1: Roster」（1-1 生成・1-2 問い合わせの before→after）。影響分析 S1〜S5
- テスト観点:
  - 空・1名・100名ちょうど・101名（`TOO_LONG`）／重複（`DUPLICATE`）／欠席者が members に無い（`INVALID_FORMAT`）
  - `activeAt`・`isAbsentAt` の開始ラウンドの前後の境界／`fromStoredTeams`（team1 の後ろに team2・チームを問わない一意性）
  - 削除: `parse`・`teamOf`・`team1`・`team2`（試験の `teamOf`・`parse` を削除。roster.test.ts:111–113 ほか）
- 試験の扱い: 実行（単体）
- 備考: 定数 `Roster.MAX_MEMBERS = 100`（公開。`Roster.EMPTY` は残し `members=[]`・`absent=[]`）。新規メソッド `of(members, absent?)`・`fromStoredTeams`・`activeAt`・`isAbsentAt`・`absentFromRoundOf` と、`allNames`・`contains`・`size`・`isEmpty` の意味変更を1つの変更箇所として扱う（既存ファイルのためサブタスクなし）

### タスク D-003: RosterExtractor（試合表から出場者の一覧を作るドメインサービス）
- 種別: 新規追加
- 対象ファイル: src/domain/event/roster-extractor.ts
- テストファイル: tests/domain/event/roster-extractor.test.ts
- 依存先: なし
- Wave: W1
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象2: 2-2. RosterExtractor.extract」
- テスト観点:
  - ラウンド・コート・位置の初出順（入力が順不同でも同じ）／OPEN の除外／完全一致（正規化後の値）での重複排除／空配列
  - 人数の上限は検証しない（呼び出し側が比べる）
- 試験の扱い: 実行（単体）

#### サブタスク
- D-003-1: `extract`

### タスク D-004: ImportIssue（取込の指摘コード。型の定義）
- 種別: 既存変更
- 対象ファイル: src/domain/match-table-import/import-issue.ts
- テストファイル: なし（型定義のみ。専用の試験ファイルは無く、D-011 の検証試験・D-039 の文言試験が使用側で担保する。型検査で網羅を確認）
- 依存先: なし
- Wave: W1
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象5: 取込検証」の after（`ImportIssueCode`）。影響分析 S11
- テスト観点:
  - `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` が型から消え、`ROSTER_TOO_LARGE` がエラーに加わる（`npm run typecheck` で使用側の取りこぼしを検出）
- 試験の扱い: 型検査で確認（専用の試験なし）

### タスク D-005: MatchTableImportReport（`ImportSummary.rosterCount`）
- 種別: 既存変更
- 対象ファイル: src/domain/match-table-import/match-table-import-report.ts
- テストファイル: tests/domain/match-table-import/match-table-import-report.test.ts（7行の `SUMMARY` 定数に `rosterCount` を追加）
- 依存先: D-004
- Wave: W2
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象5」after（`ImportSummary` に `rosterCount`）。影響分析 S11
- テスト観点:
  - `ImportSummary` が `rosterCount` を持ち、`canImport()` が `ROSTER_TOO_LARGE` のエラーで偽になる
- 試験の扱い: 実行（単体）

### タスク D-006: EventSnapshot（休憩者の算出が欠席者を除く）
- 種別: 既存変更
- 対象ファイル: src/domain/event/event-snapshot.ts
- テストファイル: tests/domain/event/event-snapshot.test.ts
- 依存先: D-002, D-009
- Wave: W4
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象3-1: EventSnapshot.restPlayersOf」。影響分析 S4・S7
- テスト観点:
  - 試合表が無いとき `roster.activeAt(round)`（欠席者を除く）／試合表があるときは `matchTable.restPlayersOf` の結果（欠席者が除かれる）
  - 欠席者のいない名簿では従来と同じ結果（後方互換）
- 試験の扱い: 実行（単体）

### タスク D-007: MatchTable（`restPlayersOf`・`assignRestPlayer`・`namesNotIn` の削除）
- 種別: 既存変更
- 対象ファイル: src/domain/match-table/match-table.ts
- テストファイル: tests/domain/match-table/match-table.test.ts（`namesNotIn` の試験 250〜263行を削除）
- 依存先: D-002, D-009
- Wave: W4
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象3-2: MatchTable」。影響分析 S7・S8・S9
- テスト観点:
  - `restPlayersOf` が `activeAt` から算出し、欠席者を除く（開始ラウンドより前のラウンドでは休憩者に含まれる）
  - `assignRestPlayer` が欠席者に対して `NotRestPlayerError`。`namesNotIn` が削除されている
- 試験の扱い: 実行（単体）

### タスク D-008: Event（`replaceRoster`・`isRosterMember` の型追従）
- 種別: 既存変更
- 対象ファイル: src/domain/event/event.ts
- テストファイル: tests/domain/event/event.test.ts（`buildRoster` の組み立てと `Roster` の API 変更への追従）
- 依存先: D-002, D-009
- Wave: W8
- 状態: ✅ 完了
- 実装メモ: 単体 66ファイル 1176件合格。event.ts は JSDoc の補足のみ（振る舞い不変）
- 設計参照: delta-design-roster-domain.md の「変更対象3-3: Event」。影響分析 S5
- テスト観点:
  - `replaceRoster`・`isRosterMember` が新しい `Roster` で動く（型の追従のみ。振る舞いは変えない）
- 試験の扱い: 実行（単体）

### タスク D-009: domain-builders（試験の組み立てヘルパー `buildRoster`）
- 種別: 既存変更
- 対象ファイル: tests/support/domain-builders.ts（試験支援のコード。本体コードではない）
- テストファイル: なし（利用側 12ファイル・32箇所の試験が、この変更で組み立てられることを確認する）
- 依存先: D-001, D-002
- Wave: W3
- 状態: ✅ 完了
- 設計参照: delta-design-rollout-tests.md の「変更対象5-1」、impact-analysis.md の S6（`buildRoster(team1, team2)` 54行・`Roster.EMPTY` 85行）
- テスト観点:
  - `buildRoster` が1つの一覧＋欠席者（省略可）を受け取り `Roster.of(members, absent?)` で組み立てる。旧形（team1・team2）の呼び出しが残らない（型検査で確認）
- 試験の扱い: 型検査で確認。利用側の単体試験で実行

### タスク D-010: OpenPropagationPlan（OPEN 伝播の計画）
- 種別: 新規追加
- 対象ファイル: src/domain/match-table/open-propagation-plan.ts
- テストファイル: tests/domain/match-table/open-propagation-plan.test.ts
- 依存先: D-009
- Wave: W4
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象4: OpenPropagationPlan」
- テスト観点:
  - 起点のラウンド以降の同名の枠だけを集める（起点より前は含まない）。別の名前に置き換え済みの枠・すでに OPEN の枠は含めない
  - 起点が OPEN なら「変更なし」。同じラウンドの同名重複はすべて含める。休憩のラウンドはスキップ。最終ラウンドの起点。存在しない起点で `SlotNotFoundError`
  - `absentFromRound` は表示用の目安（起点のラウンド）
- 試験の扱い: 実行（単体）

#### サブタスク
- D-010-1: `OpenPropagationPlan.of`（静的生成。コンストラクタ込み）
- D-010-2: `isNoChange`
- D-010-3: `slotCount`
- D-010-4: `roundsAffected`

### タスク D-011: MatchTableImportValidator（名簿照合の廃止・`ROSTER_TOO_LARGE`・`rosterCount`）
- 種別: 既存変更
- 対象ファイル: src/domain/match-table-import/match-table-import-validator.ts
- テストファイル: tests/domain/match-table-import/match-table-import-validator.test.ts（49箇所の名簿引数を削除。38・74・280行の `summary` の `toEqual` に `rosterCount` を追加）
- 依存先: D-003, D-004, D-005, D-009
- Wave: W4
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象5: 取込検証」。影響分析 S10・S11（validator.ts:234 の `ImportSummary` のリテラルに `rosterCount` を足す）
- テスト観点:
  - `validate(eventId, rows, settings)`（名簿の引数なし）。名簿照合の警告が出ない。同一ラウンドの同名重複の警告 `NAME_DUPLICATE_IN_ROUND` は維持
  - 100名ちょうど OK・101名で `ROSTER_TOO_LARGE`。他のエラーがあっても上限判定が働く。`rosterCount`。コンストラクタは `RosterExtractor`（既定値あり）
- 試験の扱い: 実行（単体）

### フェーズB アプリケーション層・インフラ層と周辺の試験

### タスク D-012: AdminCommandGateway（ポート。3操作の入れ替え）
- 種別: 既存変更
- 対象ファイル: src/application/admin/ports/admin-command-gateway.ts
- テストファイル: なし（ポートは型のみ。実装 D-023 の試験で担保する）
- 依存先: D-002
- Wave: W3
- 状態: ✅ 完了
- 設計参照: delta-design-application-infra.md の「変更対象1: AdminCommandGateway」。影響分析 S12〜S15
- テスト観点:
  - `replaceRoster`・`replaceMatchTable`・`openSlot` が消え、`importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` と結果型3つ（`ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`）が定義される。操作数は10のまま
- 試験の扱い: 型検査で確認（呼び出し元は D-014・D-015・D-018・D-019・D-023 が更新）

### タスク D-013: RestoreOpenSlotsOperation（OPEN 伝播の取り消し）
- 種別: 新規追加
- 対象ファイル: src/application/admin/undo/restore-open-slots-operation.ts
- テストファイル: tests/application/admin/undo/restore-open-slots-operation.integration.test.ts（新規。D-016 で削除する `restore-slot-name-operation.integration.test.ts` の置き換え）
- 依存先: D-012
- Wave: W5
- 状態: ⏸ 保留（run_test の統合試験のみ。実装・試験作成・レビューは完了。PENDING-001）
- 実装メモ: 件数のINFOログは RestoreOpenSlotsOperation にロガーが無いため MatchTableEditService.openSlot の onSkipped 包みで出す（設計同期に記録）。型検査は D-023 の完了により通る
- 設計参照: delta-design-application-infra.md の「変更対象7: Undo 操作」（`RestoreOpenSlotsOperation` の行）、delta-object-design.md 2.5
- テスト観点:
  - RPC 成功で `skippedCount > 0` でも例外にせず `onSkipped` を1回呼ぶ。RPC 失敗（PIN・通信）は例外で操作を保持
  - `label = '枠のOPEN化'`・`ttlMs = 5000`
- 試験の扱い: 統合試験は作成・レビューまで（⏸ run_test 保留。PENDING-001 に追加）。skipped 経路は本番の動作確認と手動 MT-024 で補う（リスク R10）

#### サブタスク
- D-013-1: `undo`（コンストラクタ込み）

### タスク D-014: RestoreMatchTableOperation（取込の Undo が名簿・欠席者も戻す）
- 種別: 既存変更
- 対象ファイル: src/application/admin/undo/restore-match-table-operation.ts
- テストファイル: tests/application/admin/undo/restore-match-table-operation.integration.test.ts（`replaceMatchTable` 3回〔32・44・67行〕→ `importMatchTable`、コンストラクタ 5回〔34・47・57・70・73行〕に `previousRoster`）
- 依存先: D-009, D-012
- Wave: W4
- 状態: ⏸ 保留（run_test の統合試験のみ。実装・試験作成・レビューは完了。PENDING-001）
- 設計参照: delta-design-application-infra.md の「変更対象7」（`RestoreMatchTableOperation` の行）。影響分析 S13・S21（Phase 1 未検出の2号）
- テスト観点:
  - コンストラクタに `previousRoster: Roster` を追加。`undo()` が `gateway.importMatchTable(pin, eventId, previous, previousRoster)` を呼ぶ（上書き前の試合表と名簿・欠席者を同時に戻す）。期限10秒は不変
- 試験の扱い: 統合試験のみ。作成・レビューまで（⏸ run_test 保留。PENDING-001 に追加）

### タスク D-015: MatchTableEditService（OPEN 化の伝播・`ABSENT_PLAYER`）
- 種別: 既存変更
- 対象ファイル: src/application/admin/match-table-edit-service.ts
- テストファイル: tests/application/admin/match-table-edit-service.test.ts、tests/application/admin/match-table-edit-service.browser.test.ts、tests/application/admin/match-table-edit-service.integration.test.ts
- 依存先: D-006, D-007, D-009, D-010, D-012, D-013
- Wave: W6
- 状態: ⏸ 保留（run_test の統合試験のみ。実装・試験作成・レビューは完了。PENDING-001）
- 実装メモ: onUndoSkipped の件数のINFOログをこのサービスの包み関数で出す。試験の buildRoster の呼び出しを新APIへ修正
- 設計参照: delta-design-application-infra.md の「変更対象5」。影響分析 S14・S19・S20
- テスト観点:
  - `openSlot(snapshot, ref, onUndoSkipped?)`: 起点が OPEN なら呼び出しなしで `NO_CHANGE`／`outcome.name` が null なら `NO_CHANGE`／変更ありで `RestoreOpenSlotsOperation` を登録（5秒）。`EditOutcome.openedSlotCount`
  - `findRenameWarnings`: `ABSENT_PLAYER` の追加と警告の順序（`NOT_IN_ROSTER`・`ABSENT_PLAYER`・`DUPLICATE_IN_ROUND`）。`renameSlot`・`assignRestPlayer` は1枠のまま（伝播しない）
- 試験の扱い: `.test.ts`・`.browser.test.ts` は実行。`.integration.test.ts`（`openSlot` の NO_CHANGE・Undo 登録など、ゲートウェイを要する振る舞い）は作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-016: RestoreSlotNameOperation の削除
- 種別: 既存変更（削除）
- 対象ファイル: src/application/admin/undo/restore-slot-name-operation.ts（ファイルごと削除）
- テストファイル: tests/application/admin/undo/restore-slot-name-operation.integration.test.ts（ファイルごと削除。置き換えは D-013 の統合試験）
- 依存先: D-015
- Wave: W7
- 状態: ✅ 完了
- 実装メモ: 両ファイルを削除。残参照は undoable-operation.ts のコメント（D-017・W9）と restore-operations.browser.test.ts（D-026・W9）だけ。後者は削除により読み込みに失敗する（D-026 が直す）
- 設計参照: delta-design.md の「設計上の判断」#1。影響分析 S14・S20（Phase 1 未検出の1号）
- テスト観点:
  - 削除後、`RestoreSlotNameOperation` への参照が `src/`・`tests/` に残らない（Grep と `npm run typecheck` で確認）
- 試験の扱い: 型検査・Grep で確認（削除する試験ファイルは実行しない）

### タスク D-017: undoable-operation（コメントのみ）
- 種別: 既存変更
- 対象ファイル: src/application/admin/undo/undoable-operation.ts
- テストファイル: なし（コメントだけの変更。型・振る舞いは不変）
- 依存先: D-016
- Wave: W9
- 状態: ✅ 完了
- 実装メモ: コメント1か所のみ。
- 設計参照: 影響分析 S20（Phase 1 未検出の9号。3行目のコメントに削除対象のクラス名）
- テスト観点:
  - 実装クラス一覧のコメントが `RestoreSlotNameOperation` → `RestoreOpenSlotsOperation` に直る。型・振る舞いは不変
- 試験の扱い: `npm run typecheck`・`npm run lint`

### タスク D-018: MatchTableImportService（commit 直前の再取得・新ゲートウェイ）
- 種別: 既存変更
- 対象ファイル: src/application/admin/match-table-import-service.ts
- テストファイル: tests/application/admin/match-table-import-service.browser.test.ts、tests/application/admin/match-table-import-service.integration.test.ts
- 依存先: D-005, D-009, D-011, D-012, D-014
- Wave: W5
- 状態: ⏸ 保留（run_test の統合試験のみ。実装・試験作成・レビューは完了。PENDING-001）
- 実装メモ: browser 試験は UnreachableKit の既存の repository（実の SupabaseEventRepository）で組み立てる。統合試験に『OPEN化後の上書き→Undoで欠席記録が戻る』『プレビュー後に欠席記録が変わっても最新が戻る』を追加（実行は保留）
- 設計参照: delta-design-application-infra.md の「変更対象4」。影響分析 S10・S11・S17・S18（`EMPTY_SUMMARY` は 39 行・118 行で使用。Phase 1 未検出の14号）
- テスト観点:
  - コンストラクタ `matchTableRepository` → `eventRepository`（呼び出し元の試験: browser:40・integration:54〜60）。`analyze` は `validate(event.id, rows, settings)`。`ImportCommitResult.rosterCount`
  - `commit`: 直前に `eventRepository.loadById` で再取得（null なら `Conflict`・NOT_FOUND）→ `importMatchTable(pin, eventId, table, null)` → 上書きなら `RestoreMatchTableOperation(…, previous, previousRoster)` を登録（10秒）
  - `EMPTY_SUMMARY` に `rosterCount: 0`。`summary` の期待値（browser:77・147）を更新。`commit` のログから「名簿外の名前の件数」（名簿照合の廃止に伴う）を削除（delta-object-design.md 2.7）
- 試験の扱い: `.browser.test.ts` は実行。`.integration.test.ts`（commit 直前の再取得・Undo に渡る名簿）は作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-019: EventAdminService（`saveRoster` の削除）
- 種別: 既存変更
- 対象ファイル: src/application/admin/event-admin-service.ts
- テストファイル: tests/application/admin/event-admin-service.browser.test.ts、tests/application/admin/event-admin-service.integration.test.ts（121行の `.team1` を含む）
- 依存先: D-002, D-009, D-012
- Wave: W5
- 状態: ⏸ 保留（run_test の統合試験のみ。実装・試験作成・レビューは完了。PENDING-001）
- 実装メモ: saveRoster の試験（browser 4件・integration 4件）を削除
- 設計参照: delta-design-application-infra.md の「変更対象6」。影響分析 S1・S9・S12・S16
- テスト観点:
  - `saveRoster`・`RosterDraft`・`SaveRosterOutcome` と、不要になった `Roster`・`PlayerName` の import を削除。`saveRoster` の試験（browser 5件・integration 8件）を削除
  - `createEvent`・`setCurrentEvent`・`saveSettings`・`previewSchedule`・`listEvents`・`loadForReview` は不変
- 試験の扱い: `.browser.test.ts` は実行。`.integration.test.ts` は作成・レビューまで（⏸ 保留）

### タスク D-020: ViewerHomeQuery（`PickerView.names`・`AllView.courtCount`）
- 種別: 既存変更
- 対象ファイル: src/application/viewer/viewer-home-query.ts
- テストファイル: tests/application/viewer/viewer-home-query.test.ts（`PickerView` の期待 96〜124行、`buildAll` の `courtCount` 69〜90行）
- 依存先: D-002, D-009
- Wave: W4
- 状態: ✅ 完了
- 設計参照: delta-design-application-infra.md の「変更対象8」、delta-design-all-court-table.md の「変更対象1」。影響分析 S2・S26・S27
- テスト観点:
  - `buildPicker` が名簿を保存順の1つの一覧（`names`。欠席者を含む）にする。`PickerTeam` が無い。`rosterEmpty`
  - `buildAll` が `courtCount`（設定のコート数）を返す（試合表が未登録でも設定の値）
- 試験の扱い: 実行（単体）

### タスク D-021: SnapshotMapper（`roster` の新旧の形を読む）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/supabase/snapshot-mapper.ts
- テストファイル: tests/infrastructure/supabase/snapshot-mapper.test.ts、tests/fixtures/get-snapshot.json（`members`・`absent` を追加。旧形の試験は JSON を変異させて作る）
- 依存先: D-001, D-002
- Wave: W3
- 状態: ✅ 完了
- 設計参照: delta-design-application-infra.md の「変更対象3」。影響分析 S2・S30
- テスト観点:
  - `members` があれば `Roster.of(members, absent)`。無ければ `Roster.fromStoredTeams(team1, team2)`（欠席者なし）
  - `absent` の名前が `members` に無い・`from_round` が1〜30の整数でない → `DataAccessError(Unexpected)`
- 試験の扱い: 実行（単体）

### タスク D-022: AdminRpcPayloadSerializer（`roster()` の戻り `{members, absent}`）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/admin/admin-rpc-payload-serializer.ts
- テストファイル: tests/infrastructure/admin/admin-rpc-payload-serializer.test.ts
- 依存先: D-002, D-009
- Wave: W5
- 状態: ✅ 完了
- 実装メモ: AbsentPayload を公開した（RosterPayload.absent の要素型）
- 設計参照: delta-design-application-infra.md の「変更対象2」の表（`AdminRpcPayloadSerializer.roster`）。影響分析 S2・S30
- テスト観点:
  - `members` は `roster.members` の値、`absent` は名前と `from_round`。空の名簿・欠席者なしの形
- 試験の扱い: 実行（単体）

### タスク D-023: SupabaseAdminCommandGateway（新RPC3本の呼び出し）
- 種別: 既存変更
- 対象ファイル: src/infrastructure/admin/supabase-admin-command-gateway.ts
- テストファイル: tests/infrastructure/admin/supabase-admin-command-gateway.browser.test.ts、tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts（`.team1`・`.team2` の132・133行、旧3メソッドの試験の削除、新3操作の統合試験を追加）
- 依存先: D-002, D-009, D-012, D-022
- Wave: W6
- 状態: ⏸ 保留（run_test の統合試験のみ。実装・試験作成・レビューは完了。PENDING-001）
- 実装メモ: 送信引数の形（p_roster の省略など）は実 fetch を包んで本文を控える実ブラウザ試験で確認。成功の戻りの読み取りは統合試験でだけ確認できる
- 設計参照: delta-design-application-infra.md の「変更対象2」、delta-infra-interface.md の2.3。影響分析 S12〜S15・S33
- テスト観点:
  - `importMatchTable`: `roster === null` のとき `p_roster` のキーを送らない。戻り `round_count`・`current_round_reset`・`roster_count`。形式が想定と異なれば `UNEXPECTED`
  - `openSlotFromRound`・`restoreOpenSlots` の引数（`slotRefPayload`）と戻りの変換。旧3メソッド（`replaceRoster`・`replaceMatchTable`・`openSlot`）の削除
- 試験の扱い: `.browser.test.ts` は実行。`.integration.test.ts` は作成・レビューまで（⏸ 保留。PENDING-001）。名簿の自動作成が `RosterExtractor` と一致することの確認（R4）も統合試験に含める

### タスク D-024: supabase-event-repository 統合試験（`Roster` の API 変更への追従）
- 種別: 既存変更
- 対象ファイル: tests/infrastructure/supabase/supabase-event-repository.integration.test.ts
- テストファイル: （同ファイル）
- 依存先: D-009, D-021
- Wave: W9
- 状態: ⏸ 保留（run_test の統合試験。PENDING-001）
- 実装メモ: roster の期待を members・absent に変更。作成・レビューまで。
- 設計参照: 影響分析 S2（52・53行の `.team1`・`.team2`）・S30
- テスト観点:
  - `get_snapshot` の `roster.members`・`absent` を読めること。旧フィールドの期待値を新しい形へ
- 試験の扱い: 統合試験。作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-025: authorized-command-executor 統合試験（ゲートウェイの呼び出しの追従）
- 種別: 既存変更
- 対象ファイル: tests/application/admin/authorized-command-executor.integration.test.ts
- テストファイル: （同ファイル）
- 依存先: D-023
- Wave: W9
- 状態: ⏸ 保留（run_test の統合試験。PENDING-001）
- 実装メモ: importMatchTable に追従。rosterCount の期待を追加。作成・レビューまで。
- 設計参照: 影響分析 S13（41行の `gateway.replaceMatchTable` → `importMatchTable`。Phase 1 未検出の3号）
- テスト観点:
  - `importMatchTable(pin, eventId, table, null)` で認可の実行器の試験が従来と同じ結果になる
- 試験の扱い: 統合試験。作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-026: restore-operations（Undo 操作の実ブラウザ試験）
- 種別: 既存変更
- 対象ファイル: tests/application/admin/undo/restore-operations.browser.test.ts
- テストファイル: （同ファイル）
- 依存先: D-013, D-014, D-016
- Wave: W9
- 状態: ✅ 完了
- 実装メモ: RestoreOpenSlotsOperation・previousRoster に追従。onSkipped の不呼び出しの試験を追加（呼び出される経路は D-013 の統合試験）。
- 設計参照: delta-design-rollout-tests.md の「変更対象5-1」。影響分析 S20・S21（7・66・67行）
- テスト観点:
  - `RestoreSlotNameOperation` の試験を削除。`RestoreOpenSlotsOperation` の `label`・`ttlMs`・`onSkipped` の呼び出し。`RestoreMatchTableOperation` のコンストラクタ（`previousRoster`）
  - ゲートウェイを差し替える偽物は作らない（実ゲートウェイを要する経路は D-013・D-014 の統合試験）
- 試験の扱い: 実行（実ブラウザ）

### タスク D-027: next-match-finder 試験（`Roster` の組み立てへの追従）
- 種別: 既存変更
- 対象ファイル: tests/domain/query/next-match-finder.test.ts
- テストファイル: （同ファイル）
- 依存先: D-009
- Wave: W9
- 状態: ✅ 完了
- 実装メモ: 変更不要を確認（sampleRoster 経由で追従済み）。
- 設計参照: 影響分析 S6・S8（`buildRoster`・`assignRestPlayer` の利用）
- テスト観点:
  - 新しい `buildRoster` で組み立てても、次の試合・休憩の判定の期待値が変わらない（`NextMatchFinder` の本体は変更なし）
- 試験の扱い: 実行（単体）

### タスク D-028: template-csv 試験（`validate` の呼び出しの追従）
- 種別: 既存変更
- 対象ファイル: tests/presentation/admin/template-csv.test.ts
- テストファイル: （同ファイル）
- 依存先: D-011
- Wave: W9
- 状態: ✅ 完了
- 実装メモ: Roster.EMPTY の引数を削除。rosterCount: 6 の期待を追加。
- 設計参照: 影響分析 S1・S10（53行の `validate(…, Roster.EMPTY)`。Phase 1 未検出の11号）
- テスト観点:
  - `validate(eventId, rows, settings)`（名簿の引数なし）で、テンプレート CSV が検証に通る。`new MatchTableImportValidator()` は引数なしのまま
- 試験の扱い: 実行（単体）

### フェーズC 閲覧ページ

### タスク D-029: view-text（閲覧の文言。「今ここ」の置換と V-ALL の新文言）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/view-text.ts
- テストファイル: tests/presentation/viewer/view-text.test.ts
- 依存先: なし
- Wave: W1
- 状態: ✅ 完了
- 実装メモ: 試験が buildSnapshot（tests/support/domain-builders.ts の buildRoster＝D-009・W3）を使うため、D-009 の完了まで既存の describeNextMatch の8件は標準状態で失敗する。計画の依存先に D-009 が無かった（Wave は変えない。D-009 完了後に再実行して確認する）
- 設計参照: delta-design-now-here-text.md の「変更対象1: 閲覧ページの文言」。影響分析 S34・S35
- テスト観点:
  - `nowLabel`＝「現在ラウンド」、`moveToCurrent`＝「現在ラウンドへ移動 ↑」。新規 `nowBannerLabel`（末尾に空白1つ）・`restNone`・`colRound`・`colRest`・`vsText`・`allRegionLabel`
  - `VIEWER_MESSAGES` のどの値にも「今ここ」を含まない
- 試験の扱い: 実行（単体）

### タスク D-030: renderAllTable（全コート一覧の行列表。新規）
- 種別: 新規追加
- 対象ファイル: src/presentation/viewer/render-all-table.ts
- テストファイル: tests/presentation/viewer/render-all-table.browser.test.ts
- 依存先: D-020, D-029
- Wave: W5
- 状態: ✅ 完了
- 実装メモ: CSS に依存する観点（sticky・360px で横ずれなし・領域の padding-bottom・.app[data-view=all] の高さ）は viewer.css の更新（D-061・W8）の後に D-066・D-035 の試験で確認する。W6 時点の viewer.css は旧構造のまま
- 設計参照: delta-design-all-court-table.md の「変更対象3: render-all-table.ts」。影響分析 S27・S28
- テスト観点:
  - 見出し行がコート数分の列＋休憩列、ラウンド数分の行。各マスが「ペア1 対 ペア2」。OPEN が文字と破線の枠。使っていないコートのマスが「—」。休憩者がいない行が「休憩者なし」
  - 現在ラウンドの行に `data-current`・`aria-current`・「▶」があり、文字「今ここ」が無い。自分の名前が `data-self` と強調（マスと休憩列の両方）
  - 領域が `role="region"`・`aria-label="全コート一覧"`・`tabindex="0"`・`id="all-region"`・`data-scroll-region`。30ラウンド×6コートを描画できる（AC-007）
- 試験の扱い: 実行（実ブラウザ）

#### サブタスク
- D-030-1: `renderAllTable`（領域・表・見出し行・ラウンド行・コートのマス・休憩のマスを組み立てる）

### タスク D-031: render-all（V-ALL の入口。`renderAllTable` を呼ぶ）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-all.ts
- テストファイル: tests/presentation/viewer/render-all.browser.test.ts（46行の「今ここ」バッジ→行の `data-current`・`aria-current`・「▶」、123行の移動ボタンの文言）
- 依存先: D-029, D-030
- Wave: W6
- 状態: ✅ 完了
- 実装メモ: 表の描画は render-all-table.ts（D-030）。移動ボタンは .all-view の中
- 設計参照: delta-design-all-court-table.md の「変更対象2: render-all.ts」、delta-design-now-here-text.md の変更対象2（#3・#4）。影響分析 S28・S34
- テスト観点:
  - 試合表なし・ラウンド0件は従来どおり「試合表はまだ登録されていません」。あれば `<div class="all-view">` に領域と移動ボタン（`data-action="scroll-current"`・初期 `hidden`）を入れる
  - `roundCard`・`courtRow`・`restLine` が廃止され、ファイルが200行以下
- 試験の扱い: 実行（実ブラウザ）

### タスク D-032: render-app（バナーの子要素化・`root.dataset.view`）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-app.ts
- テストファイル: tests/presentation/viewer/render-app.browser.test.ts（バナーの期待 93・100行）
- 依存先: D-009, D-029
- Wave: W6
- 状態: ✅ 完了
- 実装メモ: render-app.browser.test.ts の失敗2件（名前選択シートを開く試験）は renderPickerSheet が旧 PickerView.teams を読むため。D-034（W10）が直す
- 設計参照: delta-design-now-here-text.md の変更対象2（#1）、delta-design-all-court-table.md の「変更対象6」。影響分析 S34
- テスト観点:
  - バナーが隠した `<span class="visually-hidden">現在ラウンド </span>`＋本文（「R3　19:41」／「未開始」）。`textContent` が「現在ラウンド 」で始まり、見える部分が「R3　19:41」。`aria-label`・`title` なし。`nowText` の JSDoc 更新
  - V-ALL で `root.dataset.view === 'all'`、ローディング・失敗画面で解除される
- 試験の扱い: 実行（実ブラウザ）

### タスク D-033: render-home（V-HOME の「今の試合」バッジ）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-home.ts
- テストファイル: tests/presentation/viewer/render-home.browser.test.ts（59行のバッジ）
- 依存先: D-029
- Wave: W2
- 状態: ✅ 完了
- 実装メモ: D-029 と同じ。render-home.browser.test.ts は buildSnapshot を使うため、D-009（W3）の完了まで標準状態では失敗する。一時的に buildRoster を新APIへ差し替えて 22/22 合格を確認した（差し替えは元に戻した）
- 設計参照: delta-design-now-here-text.md の変更対象2（#2）。影響分析 S34
- テスト観点:
  - バッジの文字が「現在ラウンド」（`M.nowLabel`）。他の表示（次の試合・休憩・欠席または未登録）は変わらない
- 試験の扱い: 実行（実ブラウザ）

### タスク D-034: render-picker（V-PICK を1つの一覧に）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-picker.ts
- テストファイル: tests/presentation/viewer/render-picker.browser.test.ts（19・118・119行の `PickerView` のリテラル）
- 依存先: D-020
- Wave: W10
- 状態: ✅ 完了
- 実装メモ: チーム見出しなしの1つの一覧。欠席者も一覧に出る試験を追加。
- 設計参照: delta-design-ui-roster-open.md の「変更対象4: V-PICK」。影響分析 S26
- テスト観点:
  - チーム見出し（`h3.team-heading`）が無い。`view.names` の全員（欠席者を含む）が `ul.name-grid` の1つ。選択中は「✓」と `aria-pressed`。名簿が空は従来の案内
  - `TEAM_CLASSES`・`teamSection` が削除されている
- 試験の扱い: 実行（実ブラウザ）

### タスク D-035: viewer handlers（領域内スクロール・`allScroll`・`isRosterName`）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/handlers.ts
- テストファイル: tests/presentation/viewer/handlers.browser.test.ts（`newUi` の53行に `allScroll`・316行の `describe` 名）、tests/presentation/viewer/handlers.integration.browser.test.ts（49行のリテラルに `allScroll`・160行のバナーの判定）
- 依存先: D-020, D-030, D-031
- Wave: W7
- 状態: ⏸ 保留（run_test の統合ブラウザ試験のみ。実装・試験作成・レビューは完了。PENDING-001）
- 実装メモ: handlers.browser.test.ts 35/35 合格。ViewerUiState に allScroll を足したため main.ts（D-036・W10）が typecheck エラーになる（計画どおり）。D-061 を先に実施した（前倒し）
- 設計参照: delta-design-all-court-table.md の「変更対象5: handlers.ts」、delta-design-ui-roster-open.md の変更対象4。影響分析 S23・S26・S35（Phase 1 未検出の5号）
- テスト観点:
  - `scrollToCurrentRound` が領域の `scrollTo`（`top` は見出し行の高さを引く、`left` は現在の `scrollLeft` を保つ）。`updateMoveButton` は現在ラウンドの行が領域の外のときだけ表示
  - `scroll` で `userScrolled` を立てない（手動判定は `wheel`・`touchmove`・`keydown`。`SCROLL_KEYS` に左右キー）。領域の `scroll` はキャプチャで受け、`event.target` が `[data-scroll-region]` のときだけ `ui.allScroll` を更新
  - 再描画後も縦横の位置が保たれる（`refresh()`）。`isRosterName` が `buildPicker(...).names`。`ViewerUiState.allScroll`
- 試験の扱い: `handlers.browser.test.ts` は実行。`handlers.integration.browser.test.ts` は作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-036: viewer main（`ViewerUiState` の初期化）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/main.ts
- テストファイル: なし（起動コード。型検査・ビルドで担保する）
- 依存先: D-035
- Wave: W10
- 状態: ✅ 完了
- 実装メモ: allScroll の初期化を追加。
- 設計参照: delta-design-all-court-table.md の「変更対象6」（`main.ts` 50行）。影響分析 S23（Phase 1 未検出の5号）
- テスト観点:
  - 初期化のリテラルが `allScroll: { top: 0, left: 0 }` を持ち、`npm run typecheck`・`npm run build` が通る
- 試験の扱い: `npm run typecheck`・`npm run build`

### フェーズD 運営ページ

### タスク D-037: ui-state（`importResult`・`undoSkipped`・`rosterWarning` の削除）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/ui-state.ts
- テストファイル: tests/presentation/admin/ui-state.test.ts（15〜17行の初期状態の期待値: `importResultRounds: null` → `importResult: null`、`undoSkipped: false` を追加）
- 依存先: なし
- Wave: W1
- 状態: ✅ 完了
- 設計参照: delta-design-ui-roster-open.md の「変更対象1」・「変更対象2」（取込完了後の表示）・「変更対象3」（Undo）。影響分析 S24（Phase 1 未検出の4号）
- テスト観点:
  - `importResultRounds: number | null` → `importResult: { rounds, rosterCount } | null`。`undoSkipped: boolean`（初期値 false）。`SettingsUiState.rosterWarning` を削除
  - `createAdminUiState` が新しい形を返す
- 試験の扱い: 実行（単体）

### タスク D-038: settings-form（名簿欄の廃止）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/settings-form.ts
- テストファイル: tests/presentation/admin/settings-form.test.ts
- 依存先: D-002, D-009
- Wave: W5
- 状態: ✅ 完了
- 実装メモ: splitRosterText の削除により、これを import する handler-forms.ts（D-047）を読み込む実ブラウザ試験4ファイル（handler-dispatch・handler-forms・handlers・render-admin-app の各 browser 試験）が D-047 の完了まで読み込みに失敗する（計画どおり）
- 設計参照: delta-design-ui-roster-open.md の「変更対象1: A-SETTINGS」。影響分析 S2・S29
- テスト観点:
  - `SettingsFormValues` から `team1Roster`・`team2Roster` を削除。`settingsValuesOf` が名簿を含まない。`isSettingsDirty` が名簿に依存しない。`splitRosterText`・`normalizedRoster` が削除されている
- 試験の扱い: 実行（単体）

### タスク D-039: messages（`ROSTER_TOO_LARGE`・`messageOfIssue` の `field` 分岐）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/messages.ts
- テストファイル: tests/presentation/admin/messages.test.ts
- 依存先: D-004
- Wave: W2
- 状態: ✅ 完了
- 実装メモ: params.line の処理を削除し、DUPLICATE の case は ValidationIssueCode の網羅のために残した。取込の保存失敗の issues 表示は handler-forms.ts（D-047）で行う。確認結果は delta-design-ui-roster-open.md の末尾に記録
- 設計参照: delta-design-ui-roster-open.md の「変更対象2」（`messageOfImportIssue`・`messageOfIssue`）、「変更対象1」の `messages.ts` の行。影響分析 S11
- テスト観点:
  - `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` の `case` を削除。`ROSTER_TOO_LARGE` の文言（「名簿の上限（100名）を超えています（出場者 {count}名）…」）
  - `messageOfIssue`: `roster`＋`TOO_LONG` → `ROSTER_TOO_LARGE` と同じ文言／`roster` の `DUPLICATE`・`INVALID_FORMAT`・`slots`・`previousAbsentFromRound` → 「入力内容に誤りがあります（再読み込みしてやり直してください）」／`name` は既存の名前の文言／未知の `field` は汎用文言。内部の項目名を画面に出さない
  - `params.line`・`DUPLICATE` の他画面での使用を確認し、使っていなければ削除（確認結果は実装のレポートに記録）
- 試験の扱い: 実行（単体）

### タスク D-040: render-dialog（DLG-1・2・4 の文言と `ButtonSpec.describedBy`）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-dialog.ts
- テストファイル: tests/presentation/admin/render-dialog.browser.test.ts（81・87行の DLG-2 の期待）
- 依存先: なし
- Wave: W3
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の変更対象3（#9）、delta-design-ui-roster-open.md の変更対象2（DLG-1）・変更対象3（DLG-4）。影響分析 S25・S34
- テスト観点:
  - DLG-2「現在ラウンドをR7に切り替えます…」。DLG-1 の「（名前変更・OPEN・休憩者割当・欠席者の記録）」
  - DLG-4: `<p class="sub small" id="dlg4-open-note">` を `body` に置き、「消してOPENにする」ボタンが `aria-describedby="dlg4-open-note"` を持つ。`ButtonSpec` に `describedBy?` を追加（他のボタンは不変）
- 試験の扱い: 実行（実ブラウザ）

### タスク D-041: render-settings（名簿欄の削除）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-settings.ts
- テストファイル: tests/presentation/admin/render-settings.browser.test.ts
- 依存先: D-037, D-038
- Wave: W6
- 状態: ✅ 完了
- 実装メモ: 名簿欄・rosterWarning を削除
- 設計参照: delta-design-ui-roster-open.md の「変更対象1: A-SETTINGS」。影響分析 S29
- テスト観点:
  - 名簿欄・注記（`ROSTER_NOTE`）・`rosterWarning` の `banner` が描画されない。チーム名の入力欄・時刻プレビューは残る。冒頭の JSDoc・`SettingsProps.issues` のコメント（10行）を更新
- 試験の扱い: 実行（実ブラウザ）

### タスク D-042: render-import（出場者・注記・`importResult`・上書き注意）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-import.ts
- テストファイル: tests/presentation/admin/render-import.browser.test.ts（38・40・173行の `importResultRounds`）
- 依存先: D-005, D-018, D-037, D-039
- Wave: W6
- 状態: ✅ 完了
- 実装メモ: props を resultRoundCount から result{rounds,rosterCount} に変更。render-admin-app.ts（D-044・W7）が渡す
- 設計参照: delta-design-ui-roster-open.md の「変更対象2: A-IMPORT」。影響分析 S11・S18・S24
- テスト観点:
  - 解析サマリに「出場者 N名」（`rosterCount` が0のときは出さない）。取込画面上部に注記「名簿は取り込んだ試合表の名前から自動で作ります…」。警告は `NAME_DUPLICATE_IN_ROUND` のみ
  - `ROSTER_TOO_LARGE` で確定ボタンが無効。取込完了「取り込みました（Nラウンド・出場者 M名）」（props `resultRoundCount` → `result`）。`OVERWRITE_NOTICE` を DLG-1 と同じ「（名前変更・OPEN・休憩者割当・欠席者の記録）」に
- 試験の扱い: 実行（実ブラウザ）

### タスク D-043: render-progress（見出し「現在ラウンド」）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-progress.ts
- テストファイル: tests/presentation/admin/render-progress.browser.test.ts
- 依存先: なし
- Wave: W3
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の変更対象3（#8）。影響分析 S34
- テスト観点:
  - 進行画面の見出しが「現在ラウンド」で、R番号と開始時刻の大表示は変わらない。「今ここ」を含まない
- 試験の扱い: 実行（実ブラウザ）

### タスク D-044: render-admin-app（ステータス行の文言と `importResult` の受け渡し）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-admin-app.ts
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts（101・107・112・118行のステータス行）
- 依存先: D-037, D-041, D-042
- Wave: W7
- 状態: ✅ 完了
- 実装メモ: render-admin-app.browser 83/83 合格。試験の settingsUi() を handler-forms に依存しない形にした（D-047 の完了を待たずに実行できる）
- 設計参照: delta-design-now-here-text.md の変更対象3（#6・#7）、delta-design-ui-roster-open.md の変更対象2。影響分析 S24・S29・S34
- テスト観点:
  - ステータス行「現在ラウンド: --」「現在ラウンド: R…」。props の `importResult`（139行）を下位の `render-import` へ渡す。`rosterWarning` の受け渡し（151行）を削除
- 試験の扱い: 実行（実ブラウザ）

### タスク D-045: admin-handler-kit（試験の組み立てキット）
- 種別: 既存変更
- 対象ファイル: tests/support/admin-handler-kit.ts（試験支援のコード）
- テストファイル: なし（利用側 D-047・D-048・D-049・D-051 の試験で担保する）
- 依存先: D-018
- Wave: W7
- 状態: ✅ 完了
- 実装メモ: kit.repository（EventRepository）へ変更。型検査・利用側の試験（読み込めるもの）で確認
- 設計参照: 影響分析 S17（51行の `new MatchTableImportService(…, kit.matchTableRepository, …)` を `kit.repository`（EventRepository）へ。Phase 1 未検出の7号）
- テスト観点:
  - `MatchTableImportService` の新しいコンストラクタで組み立てられる。`createAdminUiState` 経由の `AdminUiState` は変更不要
- 試験の扱い: 型検査で確認。利用側の試験で実行

### タスク D-046: admin-service-kit（試験の組み立てキット）
- 種別: 既存変更
- 対象ファイル: tests/support/admin-service-kit.ts（試験支援のコード）
- テストファイル: なし（利用側の試験で担保する）
- 依存先: D-018
- Wave: W7
- 状態: ✅ 完了
- 実装メモ: matchTableRepository を削除（利用側は D-045 の1か所だけだった）。利用側6ファイル203件合格
- 設計参照: 影響分析 S17（21・41・49行の `matchTableRepository`。Phase 1 未検出の13号）
- テスト観点:
  - `MatchTableImportService` の組み立てに使う範囲を `EventRepository` に見直す。使わなくなった `matchTableRepository` を持つかは利用側（`MatchTableEditService` 等）を Grep して決める（未使用になれば lint エラー）
- 試験の扱い: 型検査・`npm run lint` で確認。利用側の試験で実行

### タスク D-047: handler-forms（名簿保存の削除・取込完了の表示）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/handler-forms.ts
- テストファイル: tests/presentation/admin/handler-forms.browser.test.ts（54・55・109・113・173行。`summary`・`importResultRounds` の期待値）
- 依存先: D-018, D-019, D-037, D-038, D-039, D-045, D-046
- Wave: W10
- 状態: ✅ 完了
- 実装メモ: 取込の保存失敗の通知を notifyImportValidation として export（設計同期に記録）。従来は Validation の失敗が画面に何も出なかった。
- 設計参照: delta-design-ui-roster-open.md の変更対象1（`handler-forms.ts` の行）・変更対象2（取込完了後の表示）。影響分析 S16・S24・S29
- テスト観点:
  - 設定保存が `saveSettings` だけを呼ぶ（`saveRoster`・`missingFromRoster`・`rosterChanged`・`issueKeyOf` の名簿欄分岐・`ISSUE_KEYS` の `team1`・`team2` を削除）。`newSettingsState` の `extras` は `statusText` のみ
  - 取込確定後 `ui.importResult = { rounds, rosterCount }`（34行で `null` にリセット）。取込の保存失敗（`Validation`）は `issues` を `messageOfIssue` に通す
- 試験の扱い: 実行（実ブラウザ）

### タスク D-048: handler-actions（OPEN 化の通知・DLG-5 の候補と警告・Undo の通知1件化）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/handler-actions.ts
- テストファイル: tests/presentation/admin/handler-actions.browser.test.ts（114行の取込結果の期待、`openSlot` 5件、警告の文言）
- 依存先: D-002, D-015, D-037, D-039, D-040, D-045, D-046
- Wave: W10
- 状態: ✅ 完了
- 実装メモ: handler-actions.ts は386行（変更前357行）。成功側の通知は統合試験・MT-024（R10）。要判断: ファイルサイズ WARNING。
- 設計参照: delta-design-ui-roster-open.md の「変更対象3: A-EDIT」。影響分析 S4・S19（163行の警告の三項式。Phase 1 未検出の10号）
- テスト観点:
  - `openSlot` 成功で `openedSlotCount > 0` のとき通知「R{n}以降の{名前}の枠を{N}件OPENにしました」（0件なら通知なし）。`onUndoSkipped` はフラグ `undoSkipped` を立てるだけ
  - `undoLast`: 呼び出し前にフラグを false。`undoSkipped` が真なら「元に戻しました。一部の枠は…」（`info`、1件）、偽なら従来。通知後にフラグを戻す
  - DLG-5 の候補が `roster.activeAt(ref.round)`、警告に `ABSENT_TEXT`（`rosterWarningOf` と `renameSlot` の通知。1件目の警告の分岐は `ABSENT_PLAYER` を重複の文言と誤表示しない）。DLG-6 の候補が欠席者を含まない
- 試験の扱い: 実行（実ブラウザ）

### タスク D-049: admin handlers（名簿欄のフィールド登録の削除・取込サービスの組み立て）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/handlers.ts
- テストファイル: tests/presentation/admin/handlers.browser.test.ts、tests/presentation/admin/handlers.integration.browser.test.ts（66行の `MatchTableImportService` のコンストラクタ、14・52行の未使用になる `matchTableRepository`、162行の「今ここ」→「現在ラウンド: …」）
- 依存先: D-018, D-037, D-038, D-045, D-046
- Wave: W10
- 状態: ⏸ 保留（run_test の統合試験のみ。PENDING-001）
- 実装メモ: handlers.browser.test.ts は25件合格。統合試験は作成・レビューまで。
- 設計参照: delta-design-ui-roster-open.md の変更対象1（`handlers.ts` の行）40・41行付近）。影響分析 S17・S29・S34（Phase 1 未検出の6号）
- テスト観点:
  - `team1Roster`・`team2Roster` の入力欄登録を削除。取込・設定・状態のハンドラが従来どおり登録される
- 試験の扱い: `handlers.browser.test.ts` は実行。`handlers.integration.browser.test.ts` は作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-050: admin main（`MatchTableImportService` に `eventRepository` を渡す）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/main.ts
- テストファイル: なし（起動コード。型検査・ビルド・lint で担保する）
- 依存先: D-018
- Wave: W10
- 状態: ✅ 完了
- 実装メモ: eventRepository を渡す。
- 設計参照: delta-design-application-infra.md の変更対象4（コンストラクタ）。影響分析 S17（86行。Phase 1 未検出の6号）
- テスト観点:
  - 86行の組み立てを `eventRepository` に。使わなくなる `matchTableRepository`（64行）と `SupabaseMatchTableRepository` の import（28行）を削除（残すと lint エラー）
- 試験の扱い: `npm run typecheck`・`npm run lint`・`npm run build`

### タスク D-051: handler-support 試験（`AdminUiState` の期待値の追従）
- 種別: 既存変更
- 対象ファイル: tests/presentation/admin/handler-support.browser.test.ts
- テストファイル: （同ファイル）
- 依存先: D-037, D-045
- Wave: W11
- 状態: ✅ 完了
- 設計参照: 影響分析「変更対象ファイル（tests）」の `handler-support.*`（`src/presentation/admin/handler-support.ts` は型参照のみで変更不要）
- テスト観点:
  - `AdminUiState`（`importResult`・`undoSkipped`）を使う箇所が型・期待値ともに整合する。変更不要なら、確認結果をレポートに記録する
- 試験の扱い: 実行（実ブラウザ）

### フェーズE DB・スクリプト

### タスク D-052: マイグレーション7（列 `absent_from_round`・`get_snapshot` の再定義）
- 種別: 新規追加
- 対象ファイル: supabase/migrations/<timestamp>_roster_absent_column.sql（既存の6本は編集しない。timestamp は `20261201100500` より後で、8本目より前にする）
- テストファイル: supabase/tests/database/03_rpc_read.test.sql（`get_snapshot` の新旧フィールドの期待値を追加・更新）
- 依存先: なし
- Wave: W1
- 状態: ⏸ 保留（run_test の pgTAP。実装・試験作成・レビューは完了。PENDING-001）
- 設計参照: delta-design-db-schema-rpc.md の「変更対象1」（1-1 列の追加、1-2 `get_snapshot`）、delta-infra-interface.md の3.4。影響分析 S31
- テスト観点:
  - 列 `absent_from_round smallint`（NULL 可・既定 NULL・CHECK 1〜30）。既存の制約・主キー・一意制約は不変
  - `get_snapshot`: 旧フィールド（`team1`・`team2`）が従来どおり／`members` が team→position 順／`absent` の内容と順／名簿が空・イベント無しの `[]`／`api_version` は1／anon で呼べる
- 試験の扱い: pgTAP（`03_rpc_read.test.sql`）は作成・レビューまで（⏸ run_test 保留。PENDING-001 の対象1に追記）。SQL の構文・型・内容のレビューを行う

#### サブタスク
- D-052-1: 列 `roster_members.absent_from_round` の追加（CHECK・コメント）
- D-052-2: `get_snapshot(p_event_id)` の再定義（`roster.members`・`roster.absent` を追加。実行権限を末尾で明示）

### タスク D-053: マイグレーション8（新RPC3本・補助関数・`admin_assign_rest_player` の再定義）と pgTAP 07
- 種別: 新規追加
- 対象ファイル: supabase/migrations/<timestamp>_rpc_import_and_open_propagation.sql
- テストファイル: supabase/tests/database/07_rpc_roster_import_and_open_propagation.test.sql（新規）
- 依存先: D-052
- Wave: W2
- 状態: ⏸ 保留（run_test の pgTAP。実装・試験作成・レビューは完了。PENDING-001）
- 設計参照: delta-design-db-schema-rpc.md の「変更対象2」（2-0〜2-5）・「変更対象3」（排他・ロールバック）・「変更対象4」（07）、delta-infra-interface.md の2.1〜2.3。影響分析 S32・S33
- テスト観点:
  - `admin_import_match_table`: PIN なし・誤PIN・ロック中は書かない／`NOT_FOUND`／検証失敗で何も変わらない／100名 OK・101名 `TOO_LONG`／登場順・重複なし／51人目以降が `team=2`／`p_roster` を省略・SQL NULL・JSON null のどれでも「指定なし」／指定で復元／100名超の `p_roster` は一件ずつ検証せず `TOO_LONG`／原子性・冪等性
  - `admin_open_slot_from_round`: 起点以降の同名の枠だけ OPEN／別の人・すでに OPEN の枠は不変／起点が OPEN なら変更なし・revision 不変／`absent_from_round` は `least` で小さい方を保つ／原子性・冪等性
  - `admin_restore_open_slots`: OPEN の枠だけ戻す／別の名前が入った枠は skipped／欠席者の記録が `previous` に戻る／往復（OPEN 化→復元で `get_snapshot` が元と同じ）
  - 補助関数 `private.match_table_issues` が `admin_replace_match_table` と同じ入力で同じ指摘／`private.roster_names_of_matches` の順序と重複除去
- 試験の扱い: pgTAP 07 は作成・レビューまで（⏸ run_test 保留。PENDING-001 の対象1に追記）。本番への適用と動作確認は末尾「リリース作業」で実施

#### サブタスク
- D-053-1: `private.match_table_issues(p_matches, p_court_count)`
- D-053-2: `private.roster_names_of_matches(p_matches)`
- D-053-3: `admin_import_match_table`
- D-053-4: `admin_open_slot_from_round`
- D-053-5: `admin_restore_open_slots`
- D-053-6: `admin_assign_rest_player` の再定義（欠席者の拒否・変更は欠席者の判定1か所に限る）
- D-053-7: 実行権限（新RPC3本を PUBLIC から外し anon・authenticated に付与。`get_snapshot`・`admin_assign_rest_player` も再宣言。`private` には付与しない）

### タスク D-054: pgTAP 01（権限・列の直接更新拒否）
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/01_rls_and_grants.test.sql
- テストファイル: （同ファイル）
- 依存先: D-052, D-053
- Wave: W11
- 状態: ⏸ 保留（run_test の pgTAP。実装・試験作成・レビューは完了。PENDING-001）
- 設計参照: delta-design-db-schema-rpc.md の「変更対象4」（01 の行）
- テスト観点:
  - 新しい列 `absent_from_round` への anon の直接 UPDATE 拒否。新RPC3本の実行権限（anon・authenticated を許可、PUBLIC を拒否）。`private` の補助関数に anon が到達できない
- 試験の扱い: pgTAP。作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-055: pgTAP 04（旧RPC `admin_replace_roster` の互換）
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/04_rpc_admin_event_and_settings.test.sql
- テストファイル: （同ファイル）
- 依存先: D-053
- Wave: W11
- 状態: ⏸ 保留（run_test の pgTAP。実装・試験作成・レビューは完了。PENDING-001）
- 設計参照: delta-design-db-schema-rpc.md の「変更対象4」（04 の行）。影響分析 S33
- テスト観点:
  - 旧フロント互換として残す `admin_replace_roster` の動作が変わらない（保存後は `absent_from_round` が消える）
- 試験の扱い: pgTAP。作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-056: pgTAP 05（`admin_assign_rest_player` の欠席者拒否）
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/05_rpc_admin_match_table.test.sql
- テストファイル: （同ファイル）
- 依存先: D-053
- Wave: W11
- 状態: ⏸ 保留（run_test の pgTAP。実装・試験作成・レビューは完了。PENDING-001）
- 設計参照: delta-design-db-schema-rpc.md の「変更対象2-4」・「変更対象4」（05 の行）。影響分析 S32
- テスト観点:
  - ラウンド n 以降の欠席者は `NOT_REST_PLAYER`、n より前は割当可。既存の期待値は変えない
- 試験の扱い: pgTAP。作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-057: pgTAP 06（原子性・冪等性）
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/06_atomicity_and_idempotency.test.sql
- テストファイル: （同ファイル）
- 依存先: D-053
- Wave: W11
- 状態: ⏸ 保留（run_test の pgTAP。実装・試験作成・レビューは完了。PENDING-001）
- 設計参照: delta-design-db-schema-rpc.md の「変更対象4」（06 の行）。影響分析 S32・S33
- テスト観点:
  - 旧RPC・`admin_assign_rest_player` の原子性・冪等性が変わらない。新RPCと重複しない範囲で、共通の試験改善があれば追記
- 試験の扱い: pgTAP。作成・レビューまで（⏸ 保留。PENDING-001）

### タスク D-058: scripts/smoke-prod-rpc.mjs（本番の動作確認スクリプト。作成のみ・実行はしない）
- 種別: 新規追加
- 対象ファイル: scripts/smoke-prod-rpc.mjs
- テストファイル: なし（DB を要するスクリプト。`npm run lint`（`eslint .` の対象）と `node --check` で構文・規約を検査する。実行は末尾「リリース作業」）
- 依存先: D-053
- Wave: W7
- 状態: ✅ 完了（作成のみ。実行はリリース作業 RL）
- 実装メモ: scripts/smoke-prod-rpc.mjs（約360行）を作成。node --check・eslint 合格。実行前の検証（環境変数・秘密キーの拒否）は、tests/scripts/smoke-prod-rpc.test.ts（5件。実際にスクリプトを実行。通信の前に終了）で確認。本番へは未接続。DB を要する手順2〜7 は、本番での初回実行（RL-3）で初めて検証される
- 設計参照: delta-design-rollout-tests.md の「変更対象2: smoke-prod-rpc.mjs」
- テスト観点:
  - 環境変数 `SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`ADMIN_PIN` の不足は変数名だけを示して終了。公開キーが `sb_secret_`・`service_role` なら使わず終了。値（PIN・キー・名簿の名前）を出力しない
  - 試験用イベントだけを使い、`admin_set_current_event` を呼ばない。失敗した時点で止める。終了コードはすべて成功なら 0、1つでも失敗なら 1
  - `dist/` に含まれない。`npm run lint` が通る
- 試験の扱い: `npm run lint`・`node --check`（実行）。本番での実行はリリース作業

#### サブタスク
- D-058-1: 環境変数の検証とクライアント生成（値を出力しない）
- D-058-2: 手順1 試験用イベントの作成（`admin_create_event`。名前に「【試験・削除可】」）
- D-058-3: 手順2 取込と名簿の検証（`p_roster` 省略と JSON null の両方。`get_snapshot` の `members`・`matches`・`team1`・`team2`）
- D-058-4: 手順3 OPEN 伝播の検証（`admin_open_slot_from_round`）
- D-058-5: 手順4 欠席者の拒否と休憩者の割当（`admin_assign_rest_player`）
- D-058-6: 手順5 復元の検証（`admin_restore_open_slots`。`restored_count`・`skipped_count`と状態の一致）
- D-058-7: 手順6 名簿・欠席者を指定した取込の検証（`p_roster` 指定）
- D-058-8: 手順7 名簿101名の拒否の検証（任意・`TOO_LONG`）
- D-058-9: 結果の表示と終了コード（成功/失敗の一覧・試験用イベント ID）

### タスク D-059: integration-seeder（新RPCで名簿を作る投入ヘルパーの追加）
- 種別: 既存変更
- 対象ファイル: tests/support/integration-seeder.ts（試験支援のコード）
- テストファイル: なし（利用側の統合試験で担保する）
- 依存先: D-053
- Wave: W11
- 状態: ⏸ 保留（run_test の統合試験のみ。投入ヘルパーは追加済み。PENDING-001）
- 設計参照: delta-design-rollout-tests.md の「変更対象5-1」（`integration-seed.ts`・`integration-seeder.ts` の記述）。影響分析 S33
- テスト観点:
  - 既存の旧RPCを呼ぶ投入メソッド（`replaceRoster`・`replaceMatchTable`。旧RPCが残る間は変更不要）はそのまま残す。新RPC（`admin_import_match_table`）を呼ぶ投入メソッドを追加する
  - `integration-seed.ts`・`integration-fixture.ts` は変更不要を確認し、名簿の組み立てがあれば追従する（確認結果はレポートに記録）
- 試験の扱い: 型検査・lint で確認。利用側の統合試験は作成・レビューまで（⏸ 保留。PENDING-001）

### フェーズF スタイル・HTML・画面横断の試験

### タスク D-060: base.css（白テーマの配色変数・状態表示・`.visually-hidden`・`.app[data-view='all']`）
- 種別: GUI実装（非プログラム成果物）
- 対象ファイル: src/presentation/styles/base.css
- テストファイル: なし（値は D-065 の `contrast.test.ts` と D-066 の全画面試験が検査する）
- 依存先: なし
- Wave: W2
- 状態: ✅ 完了
- 実装メモ: 設計に無かった作業: 旧ダークテーマの色を期待していた既存の実ブラウザ試験4か所（render-dialog:64・render-edit:74・render-settings:100・render-share:47）の期待値を更新した（delta-design-white-theme.md の末尾に記録）。`.notice.*` の背景と記号は admin.css（D-062）、`.viewer-main`・`.all-view` の flex は viewer.css（D-061）で行う。`.ok::before`・`.warn::before` は base.css に置いた（空要素は記号を出さない）
- 設計参照: delta-design-white-theme.md の変更対象1・2・3・5、delta-design-now-here-text.md（`.visually-hidden`）、delta-design-all-court-table.md の変更対象4（`.app[data-view='all']` の高さ）
- テスト観点:
  - `:root` の変数が approach.md の配色表どおり。新変数 `--accent-surface`・`--err-surface`・`--ok-surface`・`--info-surface`・`--skeleton`。`color-scheme: light`。`.skeleton` の背景を変数化。冒頭コメントを「白テーマ固定」に
  - `.btn.secondary` は `background: var(--bg)`。`.banner::before`（▲）・`.err`/`.notice.error::before`（✕）・`.ok`/`.notice.ok::before`（✓）。`.notice.ok/.error/.info` の背景。`.visually-hidden`。`.app[data-view='all']` の高さ（`100vh` の次に `100dvh`）
- 試験の扱い: 専用の試験なし（D-065・D-066 で実行）。設計準拠レビューで確認

### タスク D-061: viewer.css（白テーマの部品と行列表のスタイル）
- 種別: GUI実装（非プログラム成果物）
- 対象ファイル: src/presentation/styles/viewer.css
- テストファイル: なし（D-065・D-066 が検査する）
- 依存先: D-060
- Wave: W8
- 状態: ✅ 完了
- 実装メモ: D-035 の試験が CSS を要するため W7 の D-035 より先に実施（前倒し）。.team-heading は削除済み（render-picker.ts が使うのは D-034 まで。W10 で直す）。.open を太い破線（3px）＋--warn-surface に変更したため、render-home.browser.test.ts の期待値（2px）を更新した
- 設計参照: delta-design-white-theme.md の変更対象2・3、delta-design-all-court-table.md の変更対象4、delta-design-ui-roster-open.md の変更対象4（`.team-heading` の削除。`.team1`・`.team2` は残す）
- テスト観点:
  - `.sheet::backdrop` を `rgb(17 24 39 / 55%)`。行列表（`.all-region`・`.all-table`・sticky 見出し・ラウンド列・現在ラウンドの行・`.me`・`.open`）のスタイル。V-ALL 専用スタイル（`.court-row`・`.pairs`・`.rest-line`・480px 以上の `@media`）だけを廃止。V-HOME が使うものは残す
  - 16進数の色・`rgb(` が変数定義と設計で許可した置換先以外に残らない（検索で確認）
- 試験の扱い: 専用の試験なし（D-065・D-066）。設計準拠レビューで確認

### タスク D-062: admin.css（白テーマの部品と情報枠の変数化）
- 種別: GUI実装（非プログラム成果物）
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: なし（D-065・D-066 が検査する）
- 依存先: D-060
- Wave: W3
- 状態: ✅ 完了
- 設計参照: delta-design-white-theme.md の変更対象2・3
- テスト観点:
  - 446行の情報枠の背景 `#0c2a3a` → `var(--info-surface)`、488行の `.sheet::backdrop`、`.notice.*` の背景。QR 周囲（428〜429行）の `#fff` は変更しない
  - 主色の面の部品（`.badge.now`・`.chip.on`・`.name-button[aria-pressed]`・`.tabbar a.on`）は変数の値の置換で成立する（規則の値は変えない）
- 試験の扱い: 専用の試験なし（D-065・D-066）。設計準拠レビューで確認

### タスク D-063: index.html（`<meta name="color-scheme">`）
- 種別: GUI実装（非プログラム成果物）
- 対象ファイル: index.html（プロジェクトルート直下。閲覧ページのエントリー）
- テストファイル: なし（D-066 の全画面試験で確認）
- 依存先: なし
- Wave: W8
- 状態: ✅ 完了
- 実装メモ: content=light に変更
- 設計参照: delta-design-white-theme.md の「変更対象4」（6行目。`content="dark"` → `"light"`）
- テスト観点:
  - `<meta name="color-scheme" content="light" />`（OS のダークモードでも白のまま）
- 試験の扱い: 専用の試験なし（設計準拠レビュー）

### タスク D-064: admin/index.html（`<meta name="color-scheme">`）
- 種別: GUI実装（非プログラム成果物）
- 対象ファイル: admin/index.html（プロジェクトルートの `admin/` 直下。運営ページのエントリー）
- テストファイル: なし（D-066 の全画面試験で確認）
- 依存先: なし
- Wave: W8
- 状態: ✅ 完了
- 実装メモ: content=light に変更
- 設計参照: delta-design-white-theme.md の「変更対象4」（6行目）
- テスト観点:
  - `<meta name="color-scheme" content="light" />`
- 試験の扱い: 専用の試験なし（設計準拠レビュー）
- 備考: パスは実装時に `Get-ChildItem` で確認する（エントリーの実際の場所を設計と照合）

### タスク D-065: contrast.test.ts（コントラスト比の計算試験。新規）
- 種別: 新規追加
- 対象ファイル: tests/presentation/styles/contrast.test.ts（試験ファイルそのもの）
- テストファイル: （同ファイル）
- 依存先: D-060, D-061, D-062
- Wave: W12
- 状態: ✅ 完了
- 設計参照: delta-design-white-theme.md の「追加するコントラスト比」・「テスト観点」
- テスト観点:
  - `base.css` の `:root` を読み込んで変数を取り出し、WCAG 2.x の相対輝度の式で配色表の全組み合わせを検査（通常文字 4.5・本文 7（目標）・部品 3）。実測値を記録
  - 追加の組み合わせ（`--info`/`--highlight` 4.77、`--info`/`--accent-surface` 4.81 ほか）、主色の面の白文字の6部品＋`.btn`（CSS の規則から部品ごとの背景・文字色の変数を取り出して検査）、`.notice.ok/.error/.info` の文字×背景
- 試験の扱い: 実行（単体）

### タスク D-066: 全画面の白テーマ・「今ここ」不在の実ブラウザ試験（新規）
- 種別: 新規追加
- 対象ファイル: tests/presentation/all-screens-theme.browser.test.ts（新規の試験ファイル。名前は実装時に既存の命名に合わせてよい）
- テストファイル: （同ファイル）
- 依存先: D-031, D-032, D-033, D-040, D-043, D-044, D-060, D-061, D-062, D-063, D-064
- Wave: W12
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「テスト観点」、delta-design-white-theme.md の「テスト観点」（実ブラウザ試験）
- テスト観点:
  - 閲覧（V-HOME・V-ALL・V-PICK・V-STATE）と運営（A-LOGIN〜A-EVENTS・ダイアログ DLG-1〜8・トースト）を実ブラウザで描画し、`document.body.innerText`（隠した文字を含む `textContent`）と全要素の `aria-label`・`title`・`alt` を走査して「今ここ」が無い
  - `getComputedStyle(document.body).backgroundColor` が `rgb(255, 255, 255)`、`color-scheme` が `light`。旧の暗い背景（`#0b0f14` 等）が残らない
- 試験の扱い: 実行（実ブラウザ・DB 接続なし）。CSS を試験で読み込む方法は既存の `tests/support/browser-dom.ts` と同様に実装時に確認する

### フェーズG 運用文書・手動試験計画・モック

### タスク D-067: docs/operations-checklist.md（運用手順書。マイグレーション8本・適用前後の手順）
- 種別: 既存変更（非プログラム成果物）
- 対象ファイル: docs/operations-checklist.md
- テストファイル: なし
- 依存先: D-053, D-058
- Wave: W12
- 状態: ✅ 完了
- 設計参照: delta-design-rollout-tests.md の「変更対象4: 運用手順書」
- テスト観点:
  - 「現在の状態」（12行付近）・1-2（24〜32行）・141行付近の「マイグレーション6本/6件」を 8 に更新。3章の項目3の追記、4-2 の逃脱の注記と本番の動作確認の1行、8章のチェック表の2項目を追加
- 試験の扱い: 専用の試験なし（設計準拠レビュー）

### タスク D-068: testing/manual-test-plan.md（MT-020〜MT-026 の追記）
- 種別: 既存変更（非プログラム成果物）
- 対象ファイル: .aide/specs/pickleball-match-viewer/testing/manual-test-plan.md
- テストファイル: なし
- 依存先: なし
- Wave: W12
- 状態: ✅ 完了
- 設計参照: delta-design-rollout-tests.md の「変更対象6: manual-test-plan.md への追記」
- テスト観点:
  - MT-020〜MT-026（白テーマ・「今ここ」の削除・行列表・名簿の自動作成・OPEN の伝播（一部が戻せない場合の確認を含む）・取込の Undo・QR コード）を、表の要件対応とも追記する。既存の MT 項目を変えない
- 試験の扱い: 専用の試験なし（設計準拠レビュー）。手動試験の実施は公開後（リリース作業）

### タスク D-069: pending-issues.md（PENDING-001 への追記）
- 種別: 既存変更（非プログラム成果物）
- 対象ファイル: .aide/specs/pickleball-match-viewer/pending-issues.md
- テストファイル: なし
- 依存先: D-053
- Wave: W12
- 状態: ✅ 完了
- 設計参照: delta-design-rollout-tests.md の「変更対象7: PENDING-001 への追記」
- テスト観点:
  - 対象1（pgTAP）に 07 の新規と 01・03・04・05・06 の更新、対象3（統合試験）に新RPC3本に対応する統合試験、「追加の確認」（本番の動作確認は代替であり解消条件を満たさない）を追記。他の内容は変えない
  - ユーザー指示による追記であることを実装のレポートに記録する（pending-issues-management の「既存エントリは変更しない」規則との関係）
- 試験の扱い: 専用の試験なし（設計準拠レビュー）

### タスク D-070: mockups/style.css（白テーマのモック。閲覧用スタイル）
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/style.css
- テストファイル: なし
- 依存先: D-060
- Wave: W8
- 状態: ✅ 完了
- 実装メモ: 白テーマ・行列表のモック用スタイル。配色は base.css と完全一致
- 設計参照: delta-design-rollout-tests.md の「変更対象8: mockups/」、delta-design-white-theme.md（配色表）、delta-design-all-court-table.md（行列表のスタイル）
- テスト観点:
  - 配色を白テーマ（`base.css` の変数と同じ値）にし、V-ALL の行列表・領域内スクロールのスタイルを反映する。`.teams`（12行。モック専用のグリッド表示）は `PickerView.teams` と無関係なので変更しない
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-071: mockups/admin.css（白テーマのモック。運営用スタイル）
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/admin.css
- テストファイル: なし
- 依存先: D-062
- Wave: W8
- 状態: ✅ 完了
- 実装メモ: .chip.open・.notice を白テーマに
- 設計参照: delta-design-rollout-tests.md の「変更対象8」、delta-design-white-theme.md
- テスト観点:
  - 運営画面の部品（`.notice`・情報枠・チップ・バッジ）を白テーマの値に揃える
- 試験の扱い: 専用の試験なし（設計準拠レビュー）

### タスク D-072: mockups/admin-edit.html
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/admin-edit.html
- テストファイル: なし
- 依存先: D-070, D-071
- Wave: W12
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「モック」（「今ここ」1箇所）、delta-design-ui-roster-open.md の変更対象3（DLG-4 の説明文）
- テスト観点:
  - 「今ここ」→「現在ラウンド」。名前操作メニューに「以降のラウンドの同じ名前も OPEN になります」を反映。`grep` で「今ここ」が残らない
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-073: mockups/admin-import.html
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/admin-import.html
- テストファイル: なし
- 依存先: D-070, D-071
- Wave: W13
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「モック」（1箇所）、delta-design-ui-roster-open.md の変更対象2（A-IMPORT）
- テスト観点:
  - 「今ここ」→「現在ラウンド」。出場者の人数・注記・名簿照合の警告の削除・「名簿の上限（100名）」のエラー例を反映
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-074: mockups/admin-progress.html
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/admin-progress.html
- テストファイル: なし
- 依存先: D-070, D-071
- Wave: W13
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「モック」（3箇所）
- テスト観点:
  - 「今ここ」3箇所を「現在ラウンド」に置換。`grep` で残らない
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-075: mockups/admin-settings.html
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/admin-settings.html
- テストファイル: なし
- 依存先: D-070, D-071
- Wave: W13
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「モック」（1箇所）、delta-design-ui-roster-open.md の変更対象1（A-SETTINGS）
- テスト観点:
  - 「今ここ」→「現在ラウンド」。名簿の入力欄・注記を削除（チーム名の欄は残す）
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-076: mockups/admin-share.html
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/admin-share.html
- テストファイル: なし
- 依存先: D-070, D-071
- Wave: W13
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「モック」（1箇所）、delta-design-white-theme.md（QR 周囲は白のまま）
- テスト観点:
  - 「今ここ」→「現在ラウンド」。QR の表示が白背景でも読める見た目になっている
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-077: mockups/viewer-all.html
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/viewer-all.html
- テストファイル: なし
- 依存先: D-070, D-071
- Wave: W13
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「モック」（3箇所）、delta-design-all-court-table.md
- テスト観点:
  - 「今ここ」3箇所を置換し、行＝ラウンド・列＝コート・右端＝休憩者の表（ラウンド列・見出し行の固定、現在ラウンドの行の「▶」と強調）に作り直す
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-078: mockups/viewer-home.html
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/viewer-home.html
- テストファイル: なし
- 依存先: D-070, D-071
- Wave: W13
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「モック」（2箇所）
- テスト観点:
  - 「今ここ」2箇所（バナー・「今の試合」バッジ）を「現在ラウンド」に置換
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-079: mockups/viewer-name-picker.html
- 種別: GUI実装（使い捨てのモック。非プログラム成果物）
- 対象ファイル: mockups/viewer-name-picker.html
- テストファイル: なし
- 依存先: D-070, D-071
- Wave: W14
- 状態: ✅ 完了
- 設計参照: delta-design-now-here-text.md の「モック」（1箇所）、delta-design-ui-roster-open.md の変更対象4（V-PICK）
- テスト観点:
  - 「今ここ」→「現在ラウンド」。チーム見出しの無い 1 つの名前一覧にする
- 試験の扱い: 専用の試験なし（設計準拠レビュー、モック確認）

### タスク D-080: 欠席者の「自分の予定」を「欠席」と表示する（Step11 OP-04 で発見した設計漏れの修正。Step10 への差し戻しで追加）
- 種別: 既存変更（ドメイン・プレゼンテーション）。追加日: 2026-12-02。起因: Step11 工程④の試験 OP-04（欠席にした人が閲覧ページで自分の名前を選ぶと「R3 休憩／R4 休憩」。U-3・UR-003 に反する）
- 対象ファイル: 親タスク。サブタスク D-080-1〜D-080-5 に分ける（1サブタスク＝1ファイル）
- 依存先: D-009, D-029, D-033（いずれも完了済み）
- Wave: W15（サブタスクは上から順に逐次実行）
- 状態: ✅ 完了
- 設計参照: delta-design-roster-domain.md の「変更対象6」（6-1〜6-6）、delta-object-design.md の 1.10、delta-gui-design.md の 2.2、delta-design.md のインターフェース影響サマリ（追加行）
- サブタスク:
  - **D-080-1** `src/domain/query/participant-round.ts`（`ParticipantRound` に `Absent` を追加）
    - テストファイル: なし（型定義だけで実行ロジックが無い。型の3種は D-080-2 の試験が検証する）
    - 依存先: なし
    - テスト観点: `kind: 'Absent'`（`round`・`startTime`）が型に加わる。`Match`・`Rest` は変わらない
  - **D-080-2** `src/domain/query/next-match-finder.ts`（`participantRound` が欠席を判定）
    - テストファイル: `tests/domain/query/next-match-finder.test.ts`
    - 依存先: D-080-1, D-009
    - テスト観点: 欠席開始 n の前（n-1）は `Match`/`Rest`／n と n+1 は `Absent`／全ラウンド欠席（試合表に名前なし）は `NotInTable`／欠席者でも出場しているラウンドは `Match`／現在ラウンドが欠席開始以降で後に出場なし→`Finished`・`upcoming` は `Absent` を含み `Rest` を含まない／未開始（`Waiting`）の `next` は欠席開始より前の出場／現在ラウンドが欠席で後に出場あり→`Resting`・`current.kind === 'Absent'`／欠席の記録が無い人は従来どおり `Rest`
  - **D-080-3** `src/presentation/viewer/view-text.ts`（`absentNow`・`absentBadge`、`toLines`・`toUpcoming`・`describeNextMatch`、`UpcomingLine.kind`・`NextMatchCardKind`）
    - テストファイル: `tests/presentation/viewer/view-text.test.ts`
    - 依存先: D-080-1, D-029
    - テスト観点: `Absent` の行が `kind: 'Absent'`（ラベルは `R3 19:41`）／`Resting`＋`current` が `Absent` のとき card `absent`（`lines` に現在ラウンド、`next` に次の試合）／文言 `absentNow`「今は欠席」・`absentBadge`「欠席」／欠席者の予定に「休憩」の行が無い／`Finished` のカードは従来どおり
  - **D-080-4** `src/presentation/viewer/render-home.ts`（`absent` カードと「この後の予定」の「欠席」バッジ）
    - テストファイル: `tests/presentation/viewer/render-home.browser.test.ts`
    - 依存先: D-080-3, D-033
    - テスト観点（実ブラウザ）: 欠席者の V-HOME に「欠席」バッジの行が並び「休憩」バッジが無い／「今日の試合は終了しました」が出る／欠席の記録が無い休憩者は従来どおり「休憩」／`absent` カード（「今は欠席」）／幅360px で横スクロールが出ない
  - **D-080-5** `tests/application/viewer/viewer-home-query.test.ts`（`ViewerHomeQuery.buildHome` が `Absent` を素通しすることの試験。src のコード変更なし）
    - テストファイル: 同ファイル自体（試験だけを変えるタスク。対象の `src/application/viewer/viewer-home-query.ts` はコード変更なし。実装工程で試験を追加し、write_test は ➖ skip。D-024 と同じ扱い）
    - 依存先: D-080-2, D-009
    - テスト観点: 欠席者を選ぶと `selection.result.upcoming` に `Absent` が入る／欠席の記録が無い人の結果は従来と同じ
- 試験の扱い: 実行（単体: `npm test`、実ブラウザ: `npm run test:browser`）。あわせて Step11 の工程②〜④（試験書 OP-04・OP-11 ほか）で本番確認
- 実装メモ: `view-text.ts` は既に200行超（203行。文言定数の列挙。既知の WARNING）。追加分で増えるが、設計に分割先が無く、前の Wave の判断を維持する

## 網羅性チェック結果
- チェック回数: 2回（1回目: 分割ファイル8本の変更項目94件をタスクと照合。試験の利用側（`tests/support/` のキット・横断試験・統合試験）が未割り当てだったため、D-009・D-024〜D-028・D-045・D-046・D-051・D-059・D-065・D-066 を追加。2回目: S1〜S36 と Phase 1 未検出14か所を照合 → 漏れゼロ）
- 設計書の総変更項目数: 94件（分割ファイル8本の変更対象の合算。内訳は下の「網羅性チェック（照合の詳細）」）
- タスクリストの総タスク数: 79件（親タスク）、サブタスク28件、実装単体（サブタスクのない親タスク＋サブタスク）は99件
- 最終結果: 漏れなし（別枠にした4項目を除く90項目がタスク化済み。別枠の4項目はリリース作業・テスト方針・設計同期として明記）

## タスクサマリー
- 新規追加タスク: 10件（D-001, D-003, D-010, D-013, D-030, D-052, D-053, D-058, D-065, D-066）
- 既存変更タスク: 35件（D-002, D-004〜D-009, D-011〜D-012, D-014〜D-028, D-045, D-046, D-051, D-054〜D-057, D-059, D-067〜D-069）
- GUI実装タスク: 34件（D-029, D-031〜D-044, D-047〜D-050, D-060〜D-064, D-070〜D-079）
- 合計: 79件（親タスク）
- サブタスク: 28件（D-001: 3、D-003: 1、D-010: 4、D-013: 1、D-030: 1、D-052: 2、D-053: 7、D-058: 9）
- 実装単体: 99件（サブタスクのない親タスク71件＋サブタスク28件）
- 本体コードを変えるタスク（src・supabase・scripts）と、試験だけを変えるタスク（D-009, D-024〜D-028, D-045, D-046, D-051, D-059, D-054〜D-057, D-065, D-066）、非プログラム成果物（CSS・HTML・文書・モック: D-060〜D-064, D-067〜D-079）がある
- 保留扱い（⏸ run_test。PENDING-001 の対象に追加）: 全面保留 11件（D-013、D-014、D-024、D-025、D-052、D-053、D-054〜D-057、D-059）、一部保留 6件（統合試験のみ保留、他の試験は実行: D-015、D-018、D-019、D-023、D-035、D-049）
- 工程チェック表での扱い（次の作業で反映）: 全面保留は `run_test` を ⏸ 保留、一部保留は `run_test` を実行する試験だけで判定（output に保留した統合試験を記載）、非プログラム成果物は「実装」「設計準拠レビュー」のみ実工程、他は `skip`

## リリース作業（オーケストレータが実施）

実装タスク（D-001〜D-079）ではない。本番への操作を含むため、ユーザーの明示の指示と確認のもとで、実装フェーズの動作確認 Step（変更ワークフローの完了処理の外）でオーケストレータが案内・実施する。詳細は delta-design-rollout-tests.md の変更対象1・2・3。コミット・push は事前に承認を得て、git-commit-workflow 経由で行う。

| # | 作業 | 実行者 | 前提タスク | 失敗したとき |
|---|---|---|---|---|
| RL-1 | 適用前の安全策: 本番 DB のデータを `supabase db dump --data-only` で保存（非公開の場所。リポジトリに入れない） | オーケストレータ（ユーザー確認） | D-052, D-053 の作成・レビュー完了 | 保存できなければ適用しない |
| RL-2 | **DB先**: 新規マイグレーション2本を `supabase db push --db-url`（接続文字列はその場の環境変数のみ）で適用し、`migration list` で8件が適用済みを確認 | オーケストレータ（ユーザー確認） | RL-1 | フロントを公開せず、前進のマイグレーションで直す（ダウンマイグレーションは作らない） |
| RL-3 | 適用直後の本番の動作確認: `scripts/smoke-prod-rpc.mjs` を1回実行（`SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`ADMIN_PIN` をその場の環境変数のみで与える。PIN は運営者から口頭で受け取る。誤PINを使わない） | オーケストレータ（ユーザー確認） | RL-2、D-058 | 期待と異なる RPC があれば公開を中止し、DB を前進で直す。旧フロントのままなら利用者に影響はない |
| RL-4 | 試験用イベントの削除（SQL Editor で `delete from public.events where id = '<試験用のUUID>';`。削除前に `app_state.current_event_id` が試験用イベントでないことを確認。SQL の履歴に PIN が無いことも確認） | オーケストレータ（ユーザー確認） | RL-3 | 削除できない場合、名前「【試験・削除可】」で見分け、現在イベントにはしない |
| RL-5 | フロントの公開: `main` へ `--no-ff` でマージして Actions で配信（DB先→フロントの順。変更凍結の前に行う。operations-checklist.md 4章） | オーケストレータ（ユーザー確認、コミット・push は事前承認） | RL-3・RL-4、全実装タスクと `npm run typecheck`・`lint`・`test`・`test:browser`・`build`・`check:dist` の合格 | Actions が失敗すれば公開されない（前の版が残る） |
| RL-6 | 公開後の手動試験 MT-020〜MT-026（実機、幅360px。D-068 の追記分） | ユーザー（運営者）＋開発者 | RL-5 | 問題があれば RL-7 |
| RL-7 | 問題が起きたときに旧フロントへ戻す手順（マージコミットの revert を git-commit-workflow 経由で行い、直前の公開版を再配信。DB は変更しない。新しい列・関数は残す） | オーケストレータ（ユーザー確認） | 問題発生時のみ | — |
| RL-8 | 後日: Docker が使える PC のローカル Supabase で `npm run test:db`・`npm run test:integration`・`npm run verify:db-concurrency` を実行し、PENDING-001 を解消する（本番の動作確認は代替であり解消条件を満たさない。失敗したら新しい変更ワークフローで直す） | ユーザー（後日） | D-013, D-014, D-015, D-018, D-019, D-023〜D-025, D-035, D-049, D-052〜D-057, D-059 の保留分 | — |

## 網羅性チェック（照合の詳細）

照合の対象: delta-design.md（索引）＋分割ファイル8本の全変更項目、impact-analysis.md のシグネチャ追跡 S1〜S36、Phase 1 で未検出だった14か所。タスクのファイルパスは、スクリプトで重複が無いこと（126ファイル・同一ファイルを扱う親タスク0件）、依存先と Wave がグラフと一致すること（79件すべて）を確認した。

### 1. 分割ファイル8本の変更項目→タスク（94件）

| 項目 | 内容 | タスク |
|---|---|---|
| W-1 | white-theme 変更対象1: `:root` の配色変数と新変数 | D-060 |
| W-2 | 変更対象2: 固定色の置換（`.skeleton`・`.sheet::backdrop`・情報枠） | D-060, D-061, D-062 |
| W-3 | 変更対象3: 部品ごとの色の使い方（`.btn.secondary`・`.banner`・`.notice`・主色の面の6部品・記号の規則化） | D-060, D-061, D-062 |
| W-4 | 変更対象4: `index.html`・`admin/index.html` の `color-scheme` | D-063, D-064 |
| W-5 | 変更対象5: `base.css` 冒頭コメント | D-060 |
| W-6 | 追加するコントラスト比＋テスト観点（`contrast.test.ts`） | D-065 |
| W-7 | テスト観点: 実ブラウザ試験（背景が白・暗い背景が残らない） | D-066 |
| N-1 | now-here-text 変更対象1: `VIEWER_MESSAGES` の文言と新規6キー | D-029 |
| N-2 | 変更対象2 #1: バナーの子要素化（`render-app.ts`） | D-032 |
| N-3 | 変更対象2 #2: V-HOME のバッジ（`render-home.ts`） | D-033 |
| N-4 | 変更対象2 #3・#4: V-ALL のバッジ廃止・移動ボタン（`render-all.ts`） | D-031 |
| N-5 | 変更対象3 #6・#7: 運営のステータス行（`render-admin-app.ts`） | D-044 |
| N-6 | 変更対象3 #8: 進行画面の見出し（`render-progress.ts`） | D-043 |
| N-7 | 変更対象3 #9: DLG-2（`render-dialog.ts`） | D-040 |
| N-8 | 変更対象4: `aria-label`・`title`・`alt` に「今ここ」を使わない（全画面走査） | D-066 |
| N-9 | モック13箇所（8ファイル）の置換＋モックの白テーマ・行列表 | D-070〜D-079 |
| N-10 | 期待値の更新: `tests/presentation/admin/handlers.integration.browser.test.ts:162` | D-049 |
| N-11 | 期待値の更新: `render-admin-app.browser.test.ts:101・107・112・118` | D-044 |
| N-12 | 期待値の更新: `render-dialog.browser.test.ts:81・87` | D-040 |
| N-13 | 期待値の更新: `tests/presentation/viewer/handlers.browser.test.ts:316` | D-035 |
| N-14 | 期待値の更新: `tests/presentation/viewer/handlers.integration.browser.test.ts:160` | D-035 |
| N-15 | 期待値の更新: `render-all.browser.test.ts:46・123` | D-031 |
| N-16 | 期待値の更新: `render-app.browser.test.ts:93・100` | D-032 |
| N-17 | 期待値の更新: `render-home.browser.test.ts:59` | D-033 |
| A-1 | all-court-table 変更対象1: `AllView.courtCount` | D-020 |
| A-2 | 変更対象2: `render-all.ts` を入口に | D-031 |
| A-3 | 変更対象3: `renderAllTable`（新規） | D-030 |
| A-4 | 変更対象4: 高さの規則 `.app[data-view='all']` | D-060 |
| A-5 | 変更対象4: 表・領域・固定見出し・現在ラウンドの行・廃止する V-ALL 専用スタイル | D-061 |
| A-6 | 変更対象5: `handlers.ts`（手動判定・`scrollToCurrentRound`・`updateMoveButton`・`ViewerUiState`・`refresh()`・`isRosterName`） | D-035 |
| A-7 | 変更対象6: `render-app.ts` の `root.dataset.view` | D-032 |
| A-8 | 変更対象6: `main.ts` 50行の初期化 | D-036 |
| R-1 | roster-domain 変更対象1-1: `Roster` の生成（`parse` 削除・`of`・`fromStoredTeams`） | D-002 |
| R-2 | 変更対象1-2: `Roster` の問い合わせ（`activeAt`・`isAbsentAt`・`absentFromRoundOf`・`teamOf` 削除・`team1`/`team2` 削除） | D-002 |
| R-3 | 変更対象2-1: `AbsentEntry`（新規） | D-001 |
| R-4 | 変更対象2-2: `RosterExtractor`（新規） | D-003 |
| R-5 | 変更対象3-1: `EventSnapshot.restPlayersOf` | D-006 |
| R-6 | 変更対象3-2: `MatchTable`（`restPlayersOf`・`assignRestPlayer`・`namesNotIn` 削除） | D-007 |
| R-7 | 変更対象3-3: `Event` の型追従 | D-008 |
| R-8 | 変更対象4: `OpenPropagationPlan`（新規） | D-010 |
| R-9 | 変更対象5: `MatchTableImportValidator` | D-011 |
| R-10 | 変更対象5: `ImportIssueCode` | D-004 |
| R-11 | 変更対象5: `ImportSummary.rosterCount`（`MatchTableImportReport`） | D-005 |
| B-1 | db-schema-rpc 変更対象1-1: 列 `absent_from_round` | D-052 |
| B-2 | 変更対象1-2: `get_snapshot` の再定義 | D-052 |
| B-3 | 変更対象2-0: 補助関数 `private.match_table_issues`・`private.roster_names_of_matches` | D-053 |
| B-4 | 変更対象2-1: `admin_import_match_table` | D-053 |
| B-5 | 変更対象2-2: `admin_open_slot_from_round` | D-053 |
| B-6 | 変更対象2-3: `admin_restore_open_slots` | D-053 |
| B-7 | 変更対象2-4: `admin_assign_rest_player` の再定義 | D-053 |
| B-8 | 変更対象2-5: 実行権限 | D-053 |
| B-9 | 変更対象3: 排他・revision・ロールバックの規約（SQL の作り方。ロールバック手順は RL-7） | D-053（RL-7） |
| B-10 | 変更対象4: pgTAP 01 | D-054 |
| B-11 | 変更対象4: pgTAP 03 | D-052 |
| B-12 | 変更対象4: pgTAP 04 | D-055 |
| B-13 | 変更対象4: pgTAP 05 | D-056 |
| B-14 | 変更対象4: pgTAP 06 | D-057 |
| B-15 | 変更対象4: pgTAP 07（新規） | D-053 |
| P-1 | application-infra 変更対象1: `AdminCommandGateway`（ポート・結果型3つ） | D-012 |
| P-2 | 変更対象2: `SupabaseAdminCommandGateway` | D-023 |
| P-3 | 変更対象2: `AdminRpcPayloadSerializer.roster` | D-022 |
| P-4 | 変更対象3: `SnapshotMapper.toRoster` | D-021 |
| P-5 | 変更対象4: `MatchTableImportService` | D-018 |
| P-6 | 変更対象5: `MatchTableEditService` | D-015 |
| P-7 | 変更対象6: `EventAdminService` | D-019 |
| P-8 | 変更対象7: `RestoreOpenSlotsOperation`（新規） | D-013 |
| P-9 | 変更対象7: `RestoreSlotNameOperation`（削除） | D-016 |
| P-10 | 変更対象7: `RestoreMatchTableOperation` | D-014 |
| P-11 | 変更対象8: `ViewerHomeQuery` | D-020 |
| U-1 | ui-roster-open 変更対象1: `settings-form.ts` | D-038 |
| U-2 | 変更対象1・2・3: `ui-state.ts`（`rosterWarning` 削除・`importResult`・`undoSkipped`） | D-037 |
| U-3 | 変更対象1: `render-settings.ts` | D-041 |
| U-4 | 変更対象1・2: `handler-forms.ts` | D-047 |
| U-5 | 変更対象1: `messages.ts` の `params.line`・`DUPLICATE` の確認とコメント | D-039 |
| U-6 | 変更対象1: `handlers.ts`（運営）の名簿欄登録 | D-049 |
| U-7 | 変更対象2: `render-import.ts`（出場者・注記・警告・エラー・取込完了・`OVERWRITE_NOTICE`） | D-042 |
| U-8 | 変更対象2: `messages.ts`（`messageOfImportIssue`・`messageOfIssue` の `field` 分岐） | D-039 |
| U-9 | 変更対象2・3: `render-dialog.ts`（DLG-1・DLG-4・`ButtonSpec.describedBy`） | D-040 |
| U-10 | 変更対象2: `render-admin-app.ts` の `importResult` の受け渡し | D-044 |
| U-11 | 変更対象3: `handler-actions.ts`（OPEN 化の通知・DLG-5/6・Undo の通知） | D-048 |
| U-12 | 変更対象4: `render-picker.ts` | D-034 |
| U-13 | 変更対象4: `viewer.css` の `.team-heading` 削除 | D-061 |
| U-14 | 変更対象4: `handlers.ts`（閲覧）の `isRosterName` | D-035 |
| L-1 | rollout-tests 変更対象1: 本番への適用の手順 | **別枠**（リリース作業 RL-1〜RL-6） |
| L-2 | 変更対象2: `scripts/smoke-prod-rpc.mjs`（作成） | D-058（実行は RL-3） |
| L-3 | 変更対象3: 旧フロントへ戻す手順 | **別枠**（RL-7） |
| L-4 | 変更対象4: `docs/operations-checklist.md` | D-067 |
| L-5 | 変更対象5-1: 既存試験の更新（約43ファイル） | D-002, D-005〜D-009, D-011, D-014〜D-015, D-018〜D-028, D-031〜D-035, D-037〜D-051（各タスクのテストファイル） |
| L-6 | 変更対象5-2: 新規試験 | D-001, D-003, D-010, D-013, D-030, D-053（pgTAP 07）, D-065, D-066 |
| L-7 | 変更対象5-3: 実行する試験・実行しない試験の方針 | **別枠**（「前提・テスト方針」と各タスクの「試験の扱い」） |
| L-8 | 変更対象6: `manual-test-plan.md` MT-020〜026 | D-068（実施は RL-6） |
| L-9 | 変更対象7: PENDING-001 への追記 | D-069 |
| L-10 | 変更対象8: `mockups/` の再作成 | D-070〜D-079 |
| L-11 | 変更対象9: 設計書の反映（設計同期。影響分析の38ファイル） | **別枠**（実装タスクではない。変更WFの設計同期 Step（doc-syncer）で実施。ルート直下の `object-design-shared-logic-domain.md` は対象外） |

- 内訳: 項目の合計 94件 ＝ W 7＋N 17＋A 8＋R 11＋B 15＋P 11＋U 14＋L 11。このうち L-1・L-3・L-7・L-11 の4件は別枠、残り90件はタスクに対応している。

### 2. シグネチャ追跡 S1〜S36（impact-analysis.md）→タスク

「呼び出し元 src」「呼び出し元 tests」の全件がどのタスクに入っているかを示す。「変更不要」と確認済みの場所は、該当タスクの「試験の扱い」で確認を求める。

| # | src の呼び出し元 | tests・scripts の呼び出し元 |
|---|---|---|
| S1 | `event-admin-service.ts:140` D-019、`snapshot-mapper.ts:88` D-021 | roster.test D-002、validator.test D-011、match-table.test D-007、domain-builders D-009、event.test D-008、edit-service.test D-015、import-service.browser D-018、viewer-home-query.test D-020、serializer.test D-022、gateway.integration D-023、template-csv.test D-028、render-picker.browser D-034 |
| S2 | `viewer-home-query.ts:108・109` D-020、`admin-rpc-payload-serializer.ts:68` D-022、`settings-form.ts:35・36` D-038 | roster.test D-002、event-admin-service.integration D-019、gateway.integration D-023、snapshot-mapper.test D-021、supabase-event-repository.integration D-024 |
| S3 | `roster.ts` 内部 D-002 | roster.test:111–113 D-002 |
| S4 | `event-snapshot.ts:33` D-006、`match-table.ts:103` D-007、`handler-actions.ts:127` D-048 | event-snapshot.test D-006、roster.test D-002 |
| S5 | `match-table-edit-service.ts:43` D-015、`viewer-home-query.ts:111` D-020、`event.ts:159` D-008、`match-table.ts:153・157` D-007、`validator.ts:170・176` D-011、`handler-actions.ts:110・113` D-048 | event-admin-service.integration D-019、event.test D-008、roster.test D-002、gateway.integration D-023 |
| S6 | （tests 内部のヘルパー） | domain-builders D-009（利用側 12ファイルは D-009 に依存するタスクに含める） |
| S7 | `match-table-edit-service.ts:132・133` D-015、`event-snapshot.ts:31・33` D-006、`match-table.ts:101・145` D-007、`round-overview-builder.ts:35` 変更不要（確認）、`handler-actions.ts:99` D-048 | edit-service.browser/.integration D-015、event-snapshot.test D-006、match-table.test D-007 |
| S8 | `match-table-edit-service.ts:117〜122` D-015、`match-table.ts:141` D-007、`supabase-admin-command-gateway.ts:122` D-023、`handler-actions.ts:168・181` D-048、`handler-dispatch.ts` 変更不要（確認） | match-table.test D-007、edit-service D-015、gateway D-023、handler-actions.browser D-048、next-match-finder.test D-027、`verify-db-concurrency.mjs:106` 変更不要（確認） |
| S9 | `event-admin-service.ts:147` D-019、`match-table.ts:152` D-007 | match-table.test:250〜263 D-007 |
| S10 | `match-table-import-service.ts:77` D-018 | validator.test D-011、template-csv.test:53 D-028。`new MatchTableImportValidator()` は変更不要（確認） |
| S11 | `import-issue.ts:18・20` D-004、`validator.ts:171・178・213・234` D-011、`messages.ts:137・141` D-039、`match-table-import-report.ts` D-005、`match-table-import-service.ts:39・118` D-018 | validator.test:38・74・280 D-011、messages.test D-039、render-import.browser D-042、import-service.browser:77・147 D-018、report.test:7 D-005、handler-forms.browser:54 D-047 |
| S12 | `event-admin-service.ts:146` D-019、`admin-command-gateway.ts:68`（定義）D-012、`supabase-admin-command-gateway.ts:92` D-023 | gateway.browser/.integration D-023。seeder の `replaceRoster` は旧RPCを呼ぶ別物で変更不要（D-059 で確認） |
| S13 | `match-table-import-service.ts:108` D-018、`restore-match-table-operation.ts:33` D-014、port D-012、gateway D-023 | gateway.browser/.integration D-023、restore-match-table-operation.integration D-014、authorized-command-executor.integration:41 D-025。seeder 経由は変更不要 |
| S14 | `match-table-edit-service.ts:104` D-015、port D-012、gateway:117 D-023 | gateway.browser/.integration D-023、restore-slot-name-operation.integration D-016（削除、置換は D-013）。`MatchTable.openSlot`（ドメイン）は不変 |
| S15 | 型参照（admin-session・round-switch-service など）変更不要（確認）、実装は D-023 | tests の fake 実装は0件（作らない） |
| S16 | `handler-forms.ts:184・189` D-047、`event-admin-service.ts` D-019 | event-admin-service.browser/.integration D-019 |
| S17 | `presentation/admin/main.ts:64・86` D-050、`match-table-import-service.ts` D-018 | import-service.browser:40・.integration:57 D-018、handlers.integration.browser:14・52・66 D-049、admin-handler-kit:51 D-045、admin-service-kit:21・41・49 D-046 |
| S18 | `handler-forms.ts` D-047、`handler-actions.ts:51・307` D-048、`render-import.ts` D-042、`render-admin-app.ts:139` D-044、`ui-state.ts` D-037 | handler-forms.browser D-047、render-import.browser D-042、handler-actions.browser D-048、ui-state.test D-037、import-service.browser D-018 |
| S19 | `handler-actions.ts:136・144・163` D-048、`match-table-edit-service.ts` D-015、`handler-dispatch.ts` 変更不要（確認） | edit-service.browser/.integration/.test D-015、handler-actions.browser D-048 |
| S20 | `match-table-edit-service.ts:4・105` D-015、`restore-slot-name-operation.ts` D-016、`undoable-operation.ts:3` D-017、新規 D-013 | restore-operations.browser D-026、restore-slot-name-operation.integration D-016（削除） |
| S21 | `match-table-import-service.ts:110` D-018、`restore-match-table-operation.ts` D-014 | restore-operations.browser:67 D-026、restore-match-table-operation.integration:34・47・57・70・73 D-014 |
| S22 | `UndoRegistry`・`UndoableOperation` 型・メソッド不変（確認のみ。コメントは D-017） | undo-registry.test 変更不要（確認） |
| S23 | `viewer/main.ts:50` D-036、`viewer/handlers.ts:10・30` D-035 | handlers.browser:53 D-035、handlers.integration.browser:49 D-035 |
| S24 | `ui-state.ts:48・73` D-037、`render-admin-app.ts:139` D-044、`render-import.ts:18・71` D-042、`handler-forms.ts:34・72` D-047 | handler-forms.browser:55・109・113・173 D-047、render-import.browser:38・40・173 D-042、ui-state.test:15–17 D-037 |
| S25 | `render-dialog.ts:39・48` D-040 | render-dialog.browser D-040 |
| S26 | `viewer-home-query.ts` D-020、`render-picker.ts` D-034、`viewer/handlers.ts:70` D-035 | viewer-home-query.test:96–124 D-020、render-picker.browser:19・118・119 D-034 |
| S27 | `viewer-home-query.ts:39・92` D-020、`render-all.ts` D-031、`render-all-table.ts` D-030 | viewer-home-query.test:69–90 D-020、render-all.browser:26 D-031 |
| S28 | `render-app.ts:82` D-032、`render-all.ts` D-031、`render-all-table.ts` D-030 | render-all.browser D-031、render-all-table.browser D-030 |
| S29 | `handler-forms.ts` D-047、`settings-form.ts` D-038、`render-settings.ts` D-041、`ui-state.ts` D-037、`handlers.ts` D-049、`render-admin-app.ts:151` D-044 | handler-forms.browser D-047、settings-form.test D-038、render-settings.browser D-041、render-admin-app.browser D-044、handler-dispatch.browser 変更不要（確認） |
| S30 | `snapshot-mapper.ts` D-021、`admin-rpc-payload-serializer.ts` D-022、`supabase-admin-command-gateway.ts` D-023 | snapshot-mapper.test・get-snapshot.json D-021、serializer.test D-022、supabase-event-repository.integration D-024、gateway.integration D-023 |
| S31 | SQL `get_snapshot` D-052（読む側の src は D-021） | pgTAP 03 D-052。read-query.test・その他は変更不要（確認） |
| S32 | SQL `admin_assign_rest_player` D-053、`verify-db-concurrency.mjs:106` 変更不要（確認） | pgTAP 05 D-056、pgTAP 06 D-057、pgTAP 04 D-055 |
| S33 | 旧RPC（残す。src の呼び出しは D-023 で削除） | integration-seeder・integration-seed は旧RPCを呼ぶため変更不要（D-059 で新RPC用の投入を追加・確認）、pgTAP 04・05・06 D-055〜D-057、`verify-db-concurrency.mjs` 変更不要（確認） |
| S34 | `view-text.ts` D-029、`render-app.ts` D-032、`render-home.ts` D-033、`render-all.ts` D-031、`render-admin-app.ts` D-044、`render-progress.ts` D-043、`render-dialog.ts` D-040 | テスト14行（N-10〜N-17）、mockups 13箇所 D-070〜D-079、全画面走査 D-066 |
| S35 | `viewer/handlers.ts` D-035、`render-all.ts` D-031、`render-app.ts` D-032、`view-text.ts` D-029 | handlers.browser D-035、render-all.browser D-031、view-text.test D-029 |
| S36 | 新規シンボル（`RosterExtractor` D-003、`AbsentEntry` D-001、`OpenPropagationPlan` D-010、`RestoreOpenSlotsOperation` D-013、`renderAllTable` D-030、新RPC3本 D-053、ゲートウェイの新メソッド D-012・D-023） | 既存の参照 0件（名前の衝突なし） |

### 3. Phase 1 で未検出だった14か所（impact-analysis.md「追跡の集計」）→タスク

| # | 未検出の呼び出し元 | タスク |
|---|---|---|
| 1 | `restore-slot-name-operation.integration.test.ts`（ファイルごと置換） | D-016（削除）＋D-013（置き換えの統合試験） |
| 2 | `restore-match-table-operation.integration.test.ts`（`replaceMatchTable` 3回・コンストラクタ5回） | D-014 |
| 3 | `authorized-command-executor.integration.test.ts:41` | D-025 |
| 4 | `ui-state.test.ts:15–17` | D-037 |
| 5 | `ViewerUiState` のリテラル3か所（`viewer/main.ts:50`、`handlers.browser.test.ts:53`、`handlers.integration.browser.test.ts:49`） | D-036、D-035 |
| 6 | `admin/main.ts:28・64` と `handlers.integration.browser.test.ts:14・52`（未使用になる `matchTableRepository` と import。lint エラー） | D-050、D-049 |
| 7 | `tests/support/admin-handler-kit.ts:51` | D-045 |
| 8 | `match-table-import-service.integration.test.ts:54–60`（`EventRepository` を追加で生成） | D-018 |
| 9 | `undoable-operation.ts:3`（コメントのクラス名） | D-017 |
| 10 | `handler-actions.ts:163`（警告の三項式。`ABSENT_PLAYER` を重複の文言と誤表示する） | D-048 |
| 11 | `template-csv.test.ts:53`（`validate(…, Roster.EMPTY)`） | D-028 |
| 12 | `summary` の期待値・リテラル（validator.test:38・74・280、import-service.browser:77・147、handler-forms.browser:54、report.test:7） | D-011、D-018、D-047、D-005 |
| 13 | `tests/support/admin-service-kit.ts:21・41・49` | D-046 |
| 14 | `ImportSummary` のリテラル（`match-table-import-validator.ts:234`、`match-table-import-service.ts:39`） | D-011、D-018 |

### 4. 変更不要と確認済みのファイル（タスクを作らない。実装時に `typecheck`・`lint`・該当試験で確認する）
- `tests/support/integration-seed.ts`・`integration-fixture.ts`（D-059 で確認記録）、`round-switch-service.integration.test.ts`・`supabase-event-change-notifier.integration.test.ts`（seeder 経由・旧RPC）、`scripts/verify-db-concurrency.mjs`（旧RPC `admin_replace_roster`・`admin_replace_match_table` と、欠席者の拒否だけを足す `admin_assign_rest_player` を使う。名簿は欠席者なし〔`absent_from_round` が NULL〕で作るため期待値が変わらない。全行確認済みで D-080 は作らない。詳細は末尾「懸念事項」）、`src/presentation/admin/handler-dispatch.ts`・`handler-dispatch.browser.test.ts`（関数名の参照・`newSettingsState` 1引数）、`src/presentation/admin/handler-support.ts`（型参照のみ。試験 D-051 で確認）、`src/infrastructure/supabase/supabase-event-change-notifier.ts`（コメントのみ）、`src/domain/query/round-overview-builder.ts`・`next-match-finder.ts`・`participant-round.ts`（`restPlayersOf` 経由で欠席者が除かれる）、`src/presentation/admin/render-qr-code.ts`（QR 色は白背景で適合。実機確認は MT-026）、`tests/scripts/`、`supabase/tests/database/02_pin_and_lock.test.sql`。

### 5. タスクにしない（別枠として扱う）もの
- 設計書の反映（設計同期）: 影響分析の38ファイル（`delta-design.md` の「更新が必要な設計資料」）。`program-structure.md` 7.2 への環境変数規則の追記を含む。`doc-index.md` の更新。
- 工程チェック表 `impl-process-checklist.md`: 次の作業でこのリストから作る。
- リリース作業 RL-1〜RL-8、リグレッション試験の全実行（動作確認 Step）。

### 6. 懸念事項（タスク分解の時点で確認できなかったこと）
- delta-gui-design.md・delta-infra-interface.md・delta-ddd-modeling.md・delta-user-requirements.md・delta-system-requirements.md は全行を読んでいない（タスク分解の根拠は delta-design.md と分割ファイル8本・delta-object-design.md・delta-program-structure.md の全行、impact-analysis.md）。これらにしか載っていない変更があれば、実装の設計同期またはユーザー確認でタスクを追加する。
- **`scripts/verify-db-concurrency.mjs` の扱い（解消済み。Step8 後半で確認）**: スクリプトを全行（162行）読み、変更不要と判断した（D-080 は作らない）。理由: (1) 名簿に触れる箇所（101行）は旧RPC `admin_replace_roster`、試合表（103行）は旧RPC `admin_replace_match_table` で、両方とも本変更で残す（D-055 の互換試験）。シグネチャ・戻り値は不変。(2) `admin_assign_rest_player`（106行）の再定義は「欠席者の拒否」の1か所だけを足す。スクリプトの名簿は `admin_replace_roster` で作るため `absent_from_round` は NULL（欠席者なし）で、小林・渡辺（休憩者）への同時割当の期待（`SLOT_NOT_OPEN,ok`）は変わらない。(3) 追加する列 `absent_from_round` は NULL 可・既定 NULL で、後始末の `delete from public.events`（151行）でも制約に当たらない。delta-program-structure.md の1.6の「見直す（変更の有無は実装WFで確認）」は、この確認の結果「変更なし」で確定した。
- **`ImportPreview` の項目追加の記述（解消済み。Step8 後半で修正）**: delta-design 系（QA で `previousRoster` を削除済み。`ImportPreview` は変更しない、`ImportCommitResult` に `rosterCount` だけを追加）を正とし、delta-program-structure.md の3.4の行（84行）を同じ内容に修正した。本リスト（D-018）は元から後者に従っている。
- **npm スクリプト名の照合（解消済み。Step8 後半で確認）**: `package.json` の scripts に、本リストが使う `build`・`typecheck`・`lint`・`test`・`test:browser`・`test:integration`・`test:db`・`verify:db-concurrency`・`check:dist` がすべて存在することを確認した。修正は不要。
- `approach.md`・`program-structure.md`・`dev-environment.md`・doc-index.md は本リスト作成では読んでいない（テストコマンド名は delta-design-rollout-tests.md と impact-analysis.md に記載の npm スクリプト名を使った）。実装時に `package.json` で確認する。
- 「全画面の白テーマ・「今ここ」不在」の実ブラウザ試験（D-066）で CSS を読み込めるかは既存の試験基盤を確認して決める。読み込めない場合は、色の検査を D-065 に寄せ、D-066 を「今ここ」不在の走査に限ってよい（この場合はユーザーに報告する）。
- `D-058`（smoke-prod-rpc.mjs）は単体試験を持たない。構文・規約の検査（lint）だけで、実行結果はリリース作業 RL-3 に依存する。
