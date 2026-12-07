> 復元版（2026-12-06）: 原本は原因不明で消失（2026-12-06 16:35 頃以降。消失時 111,804 byte）。出所: 生成スクリプト gen.mjs・tasks-a/b/c.mjs（Step8 の生成物を再生成。Wave 構成表 W1〜W19 は既知の構成と一致を確認）に、Wave 1〜19 の記録更新スクリプトとその入力（book.ps1、pp_upd2.mjs＋pp_in_w6〜w10.json、drv11〜14.ps1・fix83.ps1・parent.ps1・pc14.ps1、upd2.mjs＋w15.json・w16.json、w17rec.ps1・w17rec2.ps1、w18-docs.mjs〔設計書・動作確認表を更新する部分を除く〕、d110_upd.ps1）を実行順に再適用した。.aide/tmp/fs-change-phase2-report.txt の Step10 の記録と照合済み。
> 推定を含む箇所: (1) 状態行の文面は更新スクリプトの再適用で、原本と同一とは限らない。原本には、ここにない個別の補足（実装メモなど。復元版は原本より約8KB小さい）があった可能性がある。(2) 「網羅性チェック結果」節の末尾の再照合は、復元時に実体と照合して作り直したもの（原本の結果ではない）。(3) タスクの定義（名前・種別・依存・Wave・試験観点）は、Step8 で使った定義ファイルからの再生成で、原本どおり。
# 差分タスクリスト
> 差分設計: [delta-design.md](./delta-design.md)（＋分割9件）。実装はこのリストの Wave 順（依存先が完了したタスクから、最大6タスク同時）。タスク ID は D-XXX。
> 1サブタスク＝1ファイル＝1 public メソッド（SQL は1関数）。既存ファイルの変更は1変更箇所＝1親タスク。同一ファイルを変更するタスクは1つの親タスクにまとめた（同一ファイルの競合なし。対象ファイルの重複を作成時に機械検査した）。
> 作成方法の注記: サブエージェントを起動できないため、実行者が change-task-planner-prompt.md と impl-task-planning の手順を代行した（違反として自己申告）。依存関係・Wave・網羅性・新規72ファイルと既存変更の全件照合は、生成スクリプトで機械的に検査した（循環なし・依存先の実在・対象ファイルの一意・照合漏れ0）。

## 依存関係グラフ
```mermaid
graph TD
  D001["D-001 マイグレーション10本目 practice_"]
  D002["D-002 pgTAP 09_rpc_practice_"]
  D003["D-003 pgTAP 01_rls_and_grant"]
  D004["D-004 pgTAP 04 の admin_* 件数と"]
  D005["D-005 formatLocalDate（現地の日付 "]
  D006["D-006 PracticeSessionId"]
  D007["D-007 PracticeSessionName"]
  D008["D-008 PracticeDate"]
  D009["D-009 PracticeMemberName"]
  D010["D-010 MemberId"]
  D011["D-011 Gender と性別表記の読み取り"]
  D012["D-012 PairKind とペア種類の判定"]
  D013["D-013 MatchupKind と対戦種類の判定"]
  D014["D-014 ScoreValue・MatchScore"]
  D015["D-015 PracticeError と fromIs"]
  D016["D-016 PracticeMember"]
  D017["D-017 PracticeRoster"]
  D018["D-018 RosterCsvParser"]
  D019["D-019 MatchupRules"]
  D020["D-020 MemberSettingsBook"]
  D021["D-021 PracticeMatch"]
  D022["D-022 PracticeRound"]
  D023["D-023 RoundPlan（型）"]
  D024["D-024 ScoredMatchRecord（型）"]
  D025["D-025 PracticeSessionSummary"]
  D026["D-026 PracticeStandings"]
  D027["D-027 PracticeSession（集約）"]
  D028["D-028 PracticeSessionJson"]
  D029["D-029 PracticeSessionReposit"]
  D030["D-030 ペア決めの定数（pairing-limits"]
  D031["D-031 PairingRandom（インターフェース"]
  D032["D-032 PairingCost"]
  D033["D-033 PairingContext・Pairing"]
  D034["D-034 PairingEvaluator"]
  D035["D-035 PairingSearch"]
  D036["D-036 PairingPlanner"]
  D037["D-037 SeededPairingRandom（試験"]
  D038["D-038 practice-builders（試験用の"]
  D039["D-039 閲覧バンドルの境界の試験"]
  D040["D-040 ペア決めの保証の試験（種を変えた多数回）"]
  D041["D-041 ペア決めの性能の試験"]
  D042["D-042 PracticeSessionStore（ポ"]
  D043["D-043 PracticeUploadGateway（"]
  D044["D-044 RosterCsvReader（ポート）"]
  D045["D-045 PracticeWorkspaceModel"]
  D046["D-046 InMemoryPracticeSessio"]
  D047["D-047 PracticeWorkspace"]
  D048["D-048 PracticeRoundService"]
  D049["D-049 PracticeRosterImportSe"]
  D050["D-050 RecordingPracticeUploa"]
  D051["D-051 InMemoryPracticeSessio"]
  D052["D-052 PracticeRemoteService"]
  D053["D-053 PracticeServices（型）"]
  D054["D-054 PracticeViewerModel（型）"]
  D055["D-055 PracticeViewerService"]
  D056["D-056 PracticeSessionMapper"]
  D057["D-057 SupabasePracticeSessio"]
  D058["D-058 LocalStoragePracticeSe"]
  D059["D-059 PracticeUploadResultMa"]
  D060["D-060 SupabasePracticeUpload"]
  D061["D-061 TextDecoderRosterCsvRe"]
  D062["D-062 MathPairingRandom"]
  D063["D-063 SupabasePracticeSessio"]
  D064["D-064 SupabasePracticeUpload"]
  D065["D-065 practice-ui-state（練習の画"]
  D066["D-066 practice-messages（文言）"]
  D067["D-067 renderScoreControl（点数の"]
  D068["D-068 renderRoundCard（ラウンドの表"]
  D069["D-069 renderPlay（試合の画面）"]
  D070["D-070 renderRoster（名簿の画面）"]
  D071["D-071 renderSettings（設定の画面）"]
  D072["D-072 renderStandings（運営の成績の"]
  D073["D-073 renderSessions（練習会の画面）"]
  D074["D-074 renderPracticeDialog（P"]
  D075["D-075 renderPractice（練習の画面の本"]
  D076["D-076 handler-practice-roste"]
  D077["D-077 handler-practice-play（"]
  D078["D-078 handler-practice-setti"]
  D079["D-079 handler-practice-remot"]
  D080["D-080 handler-practice（振り分け・"]
  D081["D-081 routing.ts（運営）に practi"]
  D082["D-082 ui-state.ts に practice"]
  D083["D-083 handler-support.ts の A"]
  D084["D-084 handler-dispatch.ts に "]
  D085["D-085 handler-actions.ts の l"]
  D086["D-086 handlers.ts に練習の入力・フォー"]
  D087["D-087 render-login.ts に練習の入口"]
  D088["D-088 render-admin-app.ts に練"]
  D089["D-089 admin.css に練習の部品を追加"]
  D091["D-091 運営ページ main.ts に練習の具象クラ"]
  D092["D-092 practice-view-text（閲覧の"]
  D093["D-093 renderStandingsTable（閲"]
  D094["D-094 renderPracticeList（練習日"]
  D095["D-095 renderPracticeDetail（日"]
  D096["D-096 renderPracticeScreen（練"]
  D097["D-097 handler-practice（閲覧の操作"]
  D098["D-098 round-navigation.ts に "]
  D099["D-099 routing.ts（閲覧）に practi"]
  D100["D-100 view-text.ts に tabPrac"]
  D101["D-101 viewer.css に練習の部品を追加"]
  D102["D-102 render-app.ts（閲覧）に練習タブ"]
  D103["D-103 handlers.ts（閲覧）に練習の振り分"]
  D104["D-104 閲覧ページ main.ts に練習の組み立て"]
  D105["D-105 運営の試験キットに practice を追加"]
  D106["D-106 handlers.integration.b"]
  D107["D-107 all-screens-theme.brow"]
  D108["D-108 handlers.integration.b"]
  D109["D-109 contrast.test の確認・更新"]
  D110["D-110 運営の通し試験（練習の流れ）"]
  D001 --> D002
  D001 --> D003
  D001 --> D004
  D011 --> D012
  D012 --> D013
  D009 --> D016
  D010 --> D016
  D011 --> D016
  D009 --> D017
  D010 --> D017
  D011 --> D017
  D015 --> D017
  D016 --> D017
  D011 --> D018
  D013 --> D019
  D010 --> D020
  D012 --> D020
  D015 --> D020
  D010 --> D021
  D014 --> D021
  D010 --> D022
  D021 --> D022
  D010 --> D023
  D006 --> D025
  D007 --> D025
  D008 --> D025
  D024 --> D026
  D006 --> D027
  D007 --> D027
  D008 --> D027
  D010 --> D027
  D011 --> D027
  D013 --> D027
  D014 --> D027
  D015 --> D027
  D017 --> D027
  D019 --> D027
  D020 --> D027
  D021 --> D027
  D022 --> D027
  D023 --> D027
  D024 --> D027
  D025 --> D027
  D027 --> D028
  D024 --> D029
  D025 --> D029
  D027 --> D029
  D012 --> D033
  D019 --> D033
  D023 --> D033
  D027 --> D033
  D032 --> D034
  D033 --> D034
  D030 --> D035
  D031 --> D035
  D032 --> D035
  D034 --> D035
  D037 --> D035
  D023 --> D036
  D030 --> D036
  D031 --> D036
  D033 --> D036
  D034 --> D036
  D035 --> D036
  D037 --> D036
  D038 --> D036
  D031 --> D037
  D027 --> D038
  D028 --> D038
  D026 --> D039
  D027 --> D039
  D028 --> D039
  D036 --> D039
  D036 --> D040
  D037 --> D040
  D038 --> D040
  D036 --> D041
  D037 --> D041
  D038 --> D041
  D006 --> D042
  D025 --> D042
  D027 --> D042
  D006 --> D043
  D027 --> D043
  D015 --> D045
  D025 --> D045
  D027 --> D045
  D042 --> D045
  D028 --> D046
  D042 --> D046
  D006 --> D047
  D007 --> D047
  D008 --> D047
  D015 --> D047
  D027 --> D047
  D042 --> D047
  D045 --> D047
  D046 --> D047
  D033 --> D048
  D036 --> D048
  D037 --> D048
  D038 --> D048
  D047 --> D048
  D018 --> D049
  D044 --> D049
  D047 --> D049
  D043 --> D050
  D029 --> D051
  D029 --> D052
  D043 --> D052
  D047 --> D052
  D050 --> D052
  D051 --> D052
  D047 --> D053
  D048 --> D053
  D049 --> D053
  D052 --> D053
  D025 --> D054
  D026 --> D054
  D027 --> D054
  D006 --> D055
  D026 --> D055
  D029 --> D055
  D051 --> D055
  D054 --> D055
  D024 --> D056
  D025 --> D056
  D028 --> D056
  D029 --> D057
  D056 --> D057
  D028 --> D058
  D042 --> D058
  D043 --> D059
  D028 --> D060
  D043 --> D060
  D059 --> D060
  D044 --> D061
  D031 --> D062
  D001 --> D063
  D057 --> D063
  D060 --> D063
  D001 --> D064
  D060 --> D064
  D011 --> D065
  D015 --> D065
  D025 --> D065
  D052 --> D065
  D015 --> D066
  D042 --> D066
  D045 --> D066
  D052 --> D066
  D022 --> D068
  D027 --> D068
  D065 --> D068
  D066 --> D068
  D067 --> D068
  D045 --> D069
  D065 --> D069
  D066 --> D069
  D068 --> D069
  D065 --> D070
  D066 --> D070
  D019 --> D071
  D065 --> D071
  D066 --> D071
  D026 --> D072
  D045 --> D073
  D052 --> D073
  D065 --> D073
  D066 --> D073
  D065 --> D074
  D066 --> D074
  D045 --> D075
  D065 --> D075
  D069 --> D075
  D070 --> D075
  D071 --> D075
  D072 --> D075
  D073 --> D075
  D049 --> D076
  D065 --> D076
  D066 --> D076
  D083 --> D076
  D048 --> D077
  D065 --> D077
  D066 --> D077
  D083 --> D077
  D065 --> D078
  D066 --> D078
  D083 --> D078
  D052 --> D079
  D065 --> D079
  D066 --> D079
  D083 --> D079
  D076 --> D080
  D077 --> D080
  D078 --> D080
  D079 --> D080
  D065 --> D082
  D053 --> D083
  D080 --> D084
  D083 --> D084
  D065 --> D085
  D082 --> D085
  D080 --> D086
  D082 --> D086
  D083 --> D086
  D045 --> D088
  D074 --> D088
  D075 --> D088
  D081 --> D088
  D082 --> D088
  D067 --> D089
  D068 --> D089
  D069 --> D089
  D070 --> D089
  D071 --> D089
  D072 --> D089
  D073 --> D089
  D074 --> D089
  D075 --> D089
  D005 --> D091
  D036 --> D091
  D047 --> D091
  D048 --> D091
  D049 --> D091
  D052 --> D091
  D053 --> D091
  D057 --> D091
  D058 --> D091
  D060 --> D091
  D061 --> D091
  D062 --> D091
  D086 --> D091
  D088 --> D091
  D008 --> D092
  D026 --> D093
  D025 --> D094
  D092 --> D094
  D054 --> D095
  D092 --> D095
  D093 --> D095
  D054 --> D096
  D093 --> D096
  D094 --> D096
  D095 --> D096
  D055 --> D097
  D098 --> D099
  D093 --> D101
  D094 --> D101
  D095 --> D101
  D096 --> D101
  D054 --> D102
  D096 --> D102
  D099 --> D102
  D100 --> D102
  D055 --> D103
  D097 --> D103
  D099 --> D103
  D055 --> D104
  D057 --> D104
  D102 --> D104
  D103 --> D104
  D037 --> D105
  D046 --> D105
  D048 --> D105
  D049 --> D105
  D050 --> D105
  D051 --> D105
  D052 --> D105
  D053 --> D105
  D083 --> D105
  D086 --> D106
  D105 --> D106
  D088 --> D107
  D102 --> D107
  D075 --> D107
  D096 --> D107
  D103 --> D108
  D104 --> D108
  D089 --> D109
  D101 --> D109
  D058 --> D110
  D075 --> D110
  D086 --> D110
  D088 --> D110
  D091 --> D110
```
実行リンク（左が完了したら右を開始）:
- D-001 → D-002
- D-001 → D-003
- D-001 → D-004
- D-011 → D-012
- D-012 → D-013
- D-009, D-010, D-011 → D-016
- D-009, D-010, D-011, D-015, D-016 → D-017
- D-011 → D-018
- D-013 → D-019
- D-010, D-012, D-015 → D-020
- D-010, D-014 → D-021
- D-010, D-021 → D-022
- D-010 → D-023
- D-006, D-007, D-008 → D-025
- D-024 → D-026
- D-006, D-007, D-008, D-010, D-011, D-013, D-014, D-015, D-017, D-019, D-020, D-021, D-022, D-023, D-024, D-025 → D-027
- D-027 → D-028
- D-024, D-025, D-027 → D-029
- D-012, D-019, D-023, D-027 → D-033
- D-032, D-033 → D-034
- D-030, D-031, D-032, D-034, D-037 → D-035
- D-023, D-030, D-031, D-033, D-034, D-035, D-037, D-038 → D-036
- D-031 → D-037
- D-027, D-028 → D-038
- D-026, D-027, D-028, D-036 → D-039
- D-036, D-037, D-038 → D-040
- D-036, D-037, D-038 → D-041
- D-006, D-025, D-027 → D-042
- D-006, D-027 → D-043
- D-015, D-025, D-027, D-042 → D-045
- D-028, D-042 → D-046
- D-006, D-007, D-008, D-015, D-027, D-042, D-045, D-046 → D-047
- D-033, D-036, D-037, D-038, D-047 → D-048
- D-018, D-044, D-047 → D-049
- D-043 → D-050
- D-029 → D-051
- D-029, D-043, D-047, D-050, D-051 → D-052
- D-047, D-048, D-049, D-052 → D-053
- D-025, D-026, D-027 → D-054
- D-006, D-026, D-029, D-051, D-054 → D-055
- D-024, D-025, D-028 → D-056
- D-029, D-056 → D-057
- D-028, D-042 → D-058
- D-043 → D-059
- D-028, D-043, D-059 → D-060
- D-044 → D-061
- D-031 → D-062
- D-001, D-057, D-060 → D-063
- D-001, D-060 → D-064
- D-011, D-015, D-025, D-052 → D-065
- D-015, D-042, D-045, D-052 → D-066
- D-022, D-027, D-065, D-066, D-067 → D-068
- D-045, D-065, D-066, D-068 → D-069
- D-065, D-066 → D-070
- D-019, D-065, D-066 → D-071
- D-026 → D-072
- D-045, D-052, D-065, D-066 → D-073
- D-065, D-066 → D-074
- D-045, D-065, D-069, D-070, D-071, D-072, D-073 → D-075
- D-049, D-065, D-066, D-083 → D-076
- D-048, D-065, D-066, D-083 → D-077
- D-065, D-066, D-083 → D-078
- D-052, D-065, D-066, D-083 → D-079
- D-076, D-077, D-078, D-079 → D-080
- D-065 → D-082
- D-053 → D-083
- D-080, D-083 → D-084
- D-065, D-082 → D-085
- D-080, D-082, D-083 → D-086
- D-045, D-074, D-075, D-081, D-082 → D-088
- D-067, D-068, D-069, D-070, D-071, D-072, D-073, D-074, D-075 → D-089
- D-005, D-036, D-047, D-048, D-049, D-052, D-053, D-057, D-058, D-060, D-061, D-062, D-086, D-088 → D-091
- D-008 → D-092
- D-026 → D-093
- D-025, D-092 → D-094
- D-054, D-092, D-093 → D-095
- D-054, D-093, D-094, D-095 → D-096
- D-055 → D-097
- D-098 → D-099
- D-093, D-094, D-095, D-096 → D-101
- D-054, D-096, D-099, D-100 → D-102
- D-055, D-097, D-099 → D-103
- D-055, D-057, D-102, D-103 → D-104
- D-037, D-046, D-048, D-049, D-050, D-051, D-052, D-053, D-083 → D-105
- D-086, D-105 → D-106
- D-088, D-102, D-075, D-096 → D-107
- D-103, D-104 → D-108
- D-089, D-101 → D-109
- D-058, D-075, D-086, D-088, D-091 → D-110
依存先のないタスク（並列スタート）: D-001, D-005, D-006, D-007, D-008, D-009, D-010, D-011, D-014, D-015, D-024, D-030, D-031, D-032, D-044, D-067, D-081, D-087, D-098, D-100

## Wave 構成（1ウェーブ最大6タスク。長い依存の連鎖の先頭を優先して詰めた）
| Wave | タスク |
|---|---|
| 1 | D-006, D-007, D-009, D-010, D-011, D-014 |
| 2 | D-008, D-012, D-015, D-016, D-021, D-023 |
| 3 | D-013, D-017, D-020, D-022, D-024, D-025 |
| 4 | D-018, D-019, D-030, D-031, D-032, D-044 |
| 5 | D-026, D-027, D-037, D-067, D-092, D-098 |
| 6 | D-028, D-029, D-033, D-042, D-043, D-054 |
| 7 | D-034, D-038, D-045, D-046, D-050, D-051 |
| 8 | D-035, D-047, D-055, D-072, D-093, D-094 |
| 9 | D-036, D-049, D-052, D-056, D-059, D-095 |
| 10 | D-048, D-065, D-066, D-081, D-096, D-097 |
| 11 | D-053, D-068, D-070, D-071, D-073, D-074 |
| 12 | D-005, D-069, D-082, D-083, D-099, D-100 |
| 13 | D-057, D-075, D-076, D-077, D-078, D-079 |
| 14 | D-058, D-060, D-061, D-062, D-080, D-088 |
| 15 | D-001, D-086, D-089, D-101, D-102, D-103 |
| 16 | D-002, D-003, D-004, D-091, D-104, D-105 |
| 17 | D-039, D-040, D-041, D-063, D-064, D-084 |
| 18 | D-085, D-087, D-106, D-107, D-108, D-109 |
| 19 | D-110 |

## タスク一覧

### タスク D-001: マイグレーション10本目 practice_sessions
- 種別: 新規追加
- 対象ファイル: supabase/migrations/20261205200000_practice_sessions.sql
- テストファイル: supabase/tests/database/09_rpc_practice_sessions.test.sql（D-002）
- 依存先: なし
- Wave: 15
- 状態: ✅ 完了（2026-12-06。Wave 16。実装・試験・設計準拠レビュー・コード品質レビュー PASS。試験の実行（pgTAP）はローカル Supabase が使えないため ⏸ 保留＝PENDING-001 と同じ理由）
- 設計参照: delta-design-db-rpc.md 1〜6章
- 注記: pgTAP・統合試験は PENDING-001 の対象。ローカル Supabase が使えない場合は、作成とレビューまで行い、`run_test` を ⏸ 保留とする
- テスト観点:
  - 既存9本を編集しない。テーブル・RLS・権限・補助関数3本・読み取りRPC3本・PIN付きRPC2本・実行権限を1ファイルに記述
  - 失敗判定をすべて書き込みの前に終える。PIN 検証が advisory lock より先
  - pgTAP 09（D-002）が期待どおり通ること（実行は PENDING-001）

#### サブタスク
- D-001-1: public.practice_sessions のテーブル・索引・RLS・SELECT ポリシー・権限（初回: コンストラクタ・生成と最初の public メソッド）
- D-001-2: private.practice_payload_issue
- D-001-3: private.practice_member_name
- D-001-4: private.practice_score_records
- D-001-5: public.list_practice_sessions
- D-001-6: public.get_practice_session
- D-001-7: public.get_practice_records
- D-001-8: public.admin_upload_practice_session
- D-001-9: public.admin_delete_practice_session
- D-001-10: 実行権限（revoke・grant）

### タスク D-002: pgTAP 09_rpc_practice_sessions
- 種別: 新規追加
- 対象ファイル: supabase/tests/database/09_rpc_practice_sessions.test.sql
- テストファイル: （自身がテストファイル）
- 依存先: D-001
- Wave: 16
- 状態: ✅ 完了（2026-12-06。Wave 16。実装・試験・設計準拠レビュー・コード品質レビュー PASS。試験の実行（pgTAP）はローカル Supabase が使えないため ⏸ 保留＝PENDING-001 と同じ理由）
- 設計参照: delta-design-db-rpc.md 7章
- 注記: pgTAP・統合試験は PENDING-001 の対象。ローカル Supabase が使えない場合は、作成とレビューまで行い、`run_test` を ⏸ 保留とする
- テスト観点:
  - 構造・許可と拒否・アップロード（新規・上書き・不正入力・500件）・削除・読み取り・PINロック共有（AC-100）
  - plan 数と実数の一致

### タスク D-003: pgTAP 01_rls_and_grants の更新
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/01_rls_and_grants.test.sql
- テストファイル: （自身がテストファイル）
- 依存先: D-001
- Wave: 16
- 状態: ✅ 完了（2026-12-06。Wave 16。実装・試験・設計準拠レビュー・コード品質レビュー PASS。試験の実行（pgTAP）はローカル Supabase が使えないため ⏸ 保留＝PENDING-001 と同じ理由）
- 設計参照: delta-design-db-rpc.md 7章
- 注記: pgTAP・統合試験は PENDING-001 の対象。ローカル Supabase が使えない場合は、作成とレビューまで行い、`run_test` を ⏸ 保留とする
- テスト観点:
  - (6) として practice_sessions の RLS・権限・関数の実行権限・private 補助関数の拒否を追加（約42件）
  - plan(150) を実数に更新

### タスク D-004: pgTAP 04 の admin_* 件数と権限の更新
- 種別: 既存変更
- 対象ファイル: supabase/tests/database/04_rpc_admin_event_and_settings.test.sql
- テストファイル: （自身がテストファイル）
- 依存先: D-001
- Wave: 16
- 状態: ✅ 完了（2026-12-06。Wave 16。実装・試験・設計準拠レビュー・コード品質レビュー PASS。試験の実行（pgTAP）はローカル Supabase が使えないため ⏸ 保留＝PENDING-001 と同じ理由）
- 設計参照: delta-design-db-rpc.md 7章
- 注記: pgTAP・統合試験は PENDING-001 の対象。ローカル Supabase が使えない場合は、作成とレビューまで行い、`run_test` を ⏸ 保留とする
- テスト観点:
  - 権限の列挙に2関数×2ロールを追加
  - admin_* の件数 15→17、plan 152→156、冒頭コメントに履歴

### タスク D-005: formatLocalDate（現地の日付 YYYY-MM-DD）
- 種別: 新規追加
- 対象ファイル: src/shared/format-date.ts
- テストファイル: tests/shared/format-date.test.ts
- 依存先: なし
- Wave: 12
- 状態: ✅ 完了（2026-12-05。Wave 12。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.9
- テスト観点:
  - ゼロ埋め・月の境目・年の境目（現地の日付。AC-106）

### タスク D-006: PracticeSessionId
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-session-id.ts
- テストファイル: tests/domain/practice/practice-session-id.test.ts
- 依存先: なし
- Wave: 1
- 状態: ✅ 完了（2026-12-05。Wave 1。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - 小文字36文字の UUID を受け付け、大文字・短い・不正文字は拒否
  - equals

### タスク D-007: PracticeSessionName
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-session-name.ts
- テストファイル: tests/domain/practice/practice-session-name.test.ts
- 依存先: なし
- Wave: 1
- 状態: ✅ 完了（2026-12-05。Wave 1。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - 1・40文字は可、0・41文字は拒否（REQUIRED・TOO_LONG）
  - 前後の空白の除去・制御文字・<>（INVALID_CHAR）・DEFAULT「練習」

### タスク D-008: PracticeDate
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-date.ts
- テストファイル: tests/domain/practice/practice-date.test.ts
- 依存先: なし
- Wave: 2
- 状態: ✅ 完了（2026-12-05。Wave 2。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - YYYY-MM-DD の形・実在する暦（うるう年・2月30日の拒否）
  - compareDesc の並び（AC-058）

### タスク D-009: PracticeMemberName
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-member-name.ts
- テストファイル: tests/domain/practice/practice-member-name.test.ts
- 依存先: なし
- Wave: 1
- 状態: ✅ 完了（2026-12-05。Wave 1。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - 1・20文字は可、21文字は拒否。前後の空白のみ除去
  - 全角と半角・空白の有無を別の名前として保持（正規化しない。AC-063）
  - 区切り文字・OPEN は許す。制御文字・<> は拒否

### タスク D-010: MemberId
- 種別: 新規追加
- 対象ファイル: src/domain/practice/member-id.ts
- テストファイル: tests/domain/practice/member-id.test.ts
- 依存先: なし
- Wave: 1
- 状態: ✅ 完了（2026-12-05。Wave 1。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - 1以上の整数のみ（0・負・小数・NaN を拒否）
  - equals・compare

### タスク D-011: Gender と性別表記の読み取り
- 種別: 新規追加
- 対象ファイル: src/domain/practice/gender.ts
- テストファイル: tests/domain/practice/gender.test.ts
- 依存先: なし
- Wave: 1
- 状態: ✅ 完了（2026-12-05。Wave 1。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - 男・男性・M・m・女・女性・F・f・空・空白のみ・不正（AC-008・070）
  - 未設定は男として扱う（AC-009・027）

#### サブタスク
- D-011-1: effectiveGender（初回: コンストラクタ・生成と最初の public メソッド）
- D-011-2: parseGenderToken

### タスク D-012: PairKind とペア種類の判定
- 種別: 新規追加
- 対象ファイル: src/domain/practice/pair-kind.ts
- テストファイル: tests/domain/practice/pair-kind.test.ts
- 依存先: D-011
- Wave: 2
- 状態: ✅ 完了（2026-12-05。Wave 2。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - 性別3×3の全組み合わせ（未設定は男）

### タスク D-013: MatchupKind と対戦種類の判定
- 種別: 新規追加
- 対象ファイル: src/domain/practice/matchup-kind.ts
- テストファイル: tests/domain/practice/matchup-kind.test.ts
- 依存先: D-012
- Wave: 3
- 状態: ✅ 完了（2026-12-05。Wave 3。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - 6通りの判定と順序によらないこと（FF,MM → MM_FF）。定数の順序

### タスク D-014: ScoreValue・MatchScore
- 種別: 新規追加
- 対象ファイル: src/domain/practice/match-score.ts
- テストファイル: tests/domain/practice/match-score.test.ts
- 依存先: なし
- Wave: 1
- 状態: ✅ 完了（2026-12-05。Wave 1。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - 0・99 の端と範囲外（AC-095）。未入力から step は0を基準（AC-093）
  - isRecorded・hasAny・winner（勝ち・負け・同点・未記録。AC-042・096）

#### サブタスク
- D-014-1: ScoreValue（of・clamp）と MatchScore の生成（empty・of）（初回: コンストラクタ・生成と最初の public メソッド）
- D-014-2: MatchScore.step
- D-014-3: MatchScore.isRecorded と hasAny
- D-014-4: MatchScore.winner

### タスク D-015: PracticeError と fromIssue
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-error.ts
- テストファイル: tests/domain/practice/practice-error.test.ts
- 依存先: なし
- Wave: 2
- 状態: ✅ 完了（2026-12-05。Wave 2。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 1章
- テスト観点:
  - ValidationIssue から NAME_* への対応（REQUIRED・TOO_LONG・INVALID_CHAR）

### タスク D-016: PracticeMember
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-member.ts
- テストファイル: tests/domain/practice/practice-member.test.ts
- 依存先: D-009, D-010, D-011
- Wave: 2
- 状態: ✅ 完了（2026-12-05。Wave 2。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 2章
- テスト観点:
  - of は active=true。withName・withGender・withActive は新しいインスタンス（不変）

#### サブタスク
- D-016-1: PracticeMember.of（初回: コンストラクタ・生成と最初の public メソッド）
- D-016-2: withName
- D-016-3: withGender
- D-016-4: withActive

### タスク D-017: PracticeRoster
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-roster.ts
- テストファイル: tests/domain/practice/practice-roster.test.ts
- 依存先: D-009, D-010, D-011, D-015, D-016
- Wave: 3
- 状態: ✅ 完了（2026-12-05。Wave 3。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 2章
- テスト観点:
  - 同名の拒否（AC-072）・100名と101人目（AC-074）・300件の上限
  - 名前・性別の修正（AC-075）・削除して active から外れる（AC-076）・削除済みの名前は同名判定に含まない
  - ID の連番・nameOf は削除済みも返す

#### サブタスク
- D-017-1: empty・restore と参照（members・active・find・nameOf・activeCount）（初回: コンストラクタ・生成と最初の public メソッド）
- D-017-2: add
- D-017-3: rename
- D-017-4: changeGender
- D-017-5: remove

### タスク D-018: RosterCsvParser
- 種別: 新規追加
- 対象ファイル: src/domain/practice/roster-csv-parser.ts
- テストファイル: tests/domain/practice/roster-csv-parser.test.ts
- 依存先: D-011
- Wave: 4
- 状態: ✅ 完了（2026-12-05。Wave 4。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 2章
- テスト観点:
  - 見出しの有無で同じ結果（AC-007）・1列と2列（AC-005・006・008）・性別の表記（AC-070）
  - クォート・改行を含むセル・BOM・CRLF・空行・不正な性別と空の名前（AC-073）・「氏名」は見出しにならない

#### サブタスク
- D-018-1: parse

### タスク D-019: MatchupRules
- 種別: 新規追加
- 対象ファイル: src/domain/practice/matchup-rules.ts
- テストファイル: tests/domain/practice/matchup-rules.test.ts
- 依存先: D-013
- Wave: 4
- 状態: ✅ 完了（2026-12-05。Wave 4。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 3章
- テスト観点:
  - 初期値はすべて許可（AC-082）・with は新しいインスタンス・restore の往復

#### サブタスク
- D-019-1: allAllowed と isAllowed（初回: コンストラクタ・生成と最初の public メソッド）
- D-019-2: with
- D-019-3: restore と toRecord

### タスク D-020: MemberSettingsBook
- 種別: 新規追加
- 対象ファイル: src/domain/practice/member-settings.ts
- テストファイル: tests/domain/practice/member-settings.test.ts
- 依存先: D-010, D-012, D-015
- Wave: 3
- 状態: ✅ 完了（2026-12-05。Wave 3。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 3章
- テスト観点:
  - 初期値（3種類すべて許可。AC-083）・相互性（AC-084）・固定ペアと「ペアにしない」の矛盾の拒否（AC-086）
  - 固定ペアは1人1人まで・付け替えの拒否・自分自身の拒否・dropMember で参照が消える

#### サブタスク
- D-020-1: empty・restore と get・entries（初回: コンストラクタ・生成と最初の public メソッド）
- D-020-2: withPairKindAllowed
- D-020-3: withAvoidPair
- D-020-4: withAvoidOpponent
- D-020-5: withFixedPartner
- D-020-6: dropMember

### タスク D-021: PracticeMatch
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-match.ts
- テストファイル: tests/domain/practice/practice-match.test.ts
- 依存先: D-010, D-014
- Wave: 2
- 状態: ✅ 完了（2026-12-05。Wave 2。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 4章
- テスト観点:
  - 4人の重複・コート番号の範囲の拒否
  - sameLineupAs（ペア内の順を問わない）・withScore は新しいインスタンス

#### サブタスク
- D-021-1: PracticeMatch.of と members・has（初回: コンストラクタ・生成と最初の public メソッド）
- D-021-2: withScore
- D-021-3: sameLineupAs

### タスク D-022: PracticeRound
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-round.ts
- テストファイル: tests/domain/practice/practice-round.test.ts
- 依存先: D-010, D-021
- Wave: 3
- 状態: ✅ 完了（2026-12-05。Wave 3。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 4章
- テスト観点:
  - 休みの整合（参加者のうち試合に出ない人）・試合の人が参加者に含まれること・番号の範囲

#### サブタスク
- D-022-1: PracticeRound.of と playing（初回: コンストラクタ・生成と最初の public メソッド）
- D-022-2: withMatches
- D-022-3: matchAt

### タスク D-023: RoundPlan（型）
- 種別: 新規追加
- 対象ファイル: src/domain/practice/round-plan.ts
- テストファイル: なし（型のみ。使用側の試験で検証）
- 依存先: D-010
- Wave: 2
- 状態: ✅ 完了（2026-12-05。Wave 2。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 4章
- テスト観点:
  - 型のみ。`tsc` で検証

### タスク D-024: ScoredMatchRecord（型）
- 種別: 新規追加
- 対象ファイル: src/domain/practice/scored-match-record.ts
- テストファイル: なし（型のみ。使用側の試験で検証）
- 依存先: なし
- Wave: 3
- 状態: ✅ 完了（2026-12-05。Wave 3。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 5章
- テスト観点:
  - 型のみ。`tsc` で検証

### タスク D-025: PracticeSessionSummary（型）
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-session-summary.ts
- テストファイル: なし（型のみ。使用側の試験で検証）
- 依存先: D-006, D-007, D-008
- Wave: 3
- 状態: ✅ 完了（2026-12-05。Wave 3。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 5章
- テスト観点:
  - 型のみ。`tsc` で検証

### タスク D-026: PracticeStandings
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-standings.ts
- テストファイル: tests/domain/practice/practice-standings.test.ts
- 依存先: D-024
- Wave: 5
- 状態: ✅ 完了（2026-12-05。Wave 5。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 6章
- テスト観点:
  - AC-064（3勝2敗・得点48・失点42・差＋6）・AC-097（山口・田中・佐藤・鈴木の並び。コードポイント順）・AC-104
  - 同点は引き分け（勝敗に数えず得点・失点に含む。AC-096）・複数練習会の合算・名前の完全一致（AC-063）・0件

#### サブタスク
- D-026-1: of

### タスク D-027: PracticeSession（集約）
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-session.ts
- テストファイル: tests/domain/practice/practice-session.test.ts
- 依存先: D-006, D-007, D-008, D-010, D-011, D-013, D-014, D-015, D-017, D-019, D-020, D-021, D-022, D-023, D-024, D-025
- Wave: 5
- 状態: ✅ 完了（2026-12-05。Wave 5。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 5章
- テスト観点:
  - AC-016〜018（参加者の追加・抜けでラウンド・点数が不変）、AC-036〜039・089〜092（作り直し・入れ替え・点数の消去）、AC-040〜045（点数）
  - AC-072〜076（名簿）・AC-084〜086（設定）・AC-106〜111（日付・名前・ID・引き継ぎ）
  - 不変（更新で元のインスタンスが変わらない）

#### サブタスク
- D-027-1: create（初回: コンストラクタ・生成と最初の public メソッド）
- D-027-2: restore
- D-027-3: carryRosterTo
- D-027-4: withName
- D-027-5: withDate
- D-027-6: addMember
- D-027-7: addMembers
- D-027-8: renameMember
- D-027-9: changeGender
- D-027-10: removeMember
- D-027-11: withParticipants
- D-027-12: addParticipant
- D-027-13: removeParticipant
- D-027-14: withCourtCount
- D-027-15: withMatchupAllowed
- D-027-16: withPairKindAllowed
- D-027-17: withAvoidPair
- D-027-18: withAvoidOpponent
- D-027-19: withFixedPartner
- D-027-20: appendRound
- D-027-21: replaceLatestRound
- D-027-22: swapInLatestRound
- D-027-23: recordScore
- D-027-24: latestRound と isParticipant
- D-027-25: scoredRecords
- D-027-26: summarize

### タスク D-028: PracticeSessionJson
- 種別: 新規追加
- 対象ファイル: src/domain/practice/practice-session-json.ts
- テストファイル: tests/domain/practice/practice-session-json.test.ts
- 依存先: D-027
- Wave: 6
- 状態: ✅ 完了（2026-12-05。Wave 6。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-practice-domain.md 7章
- テスト観点:
  - toJson→fromJson の往復で等価（全フィールド）・未知のキーの無視
  - VERSION・FORMAT・REFERENCE・RANGE・DUPLICATE（値を含まない）・上限定数が DB 検査と一致

#### サブタスク
- D-028-1: toJson（初回: コンストラクタ・生成と最初の public メソッド）
- D-028-2: toText
- D-028-3: fromJson
- D-028-4: parseText

### タスク D-029: PracticeSessionRepository（ポート）
- 種別: 新規追加
- 対象ファイル: src/domain/ports/practice-session-repository.ts
- テストファイル: なし（インターフェースのみ。実装側の試験で検証）
- 依存先: D-024, D-025, D-027
- Wave: 6
- 状態: ✅ 完了（2026-12-05。Wave 6。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 1章
- テスト観点:
  - インターフェースのみ。`tsc` で検証

### タスク D-030: ペア決めの定数（pairing-limits）
- 種別: 新規追加
- 対象ファイル: src/domain/practice/pairing-limits.ts
- テストファイル: なし（定数のみ。使用側の試験で検証）
- 依存先: なし
- Wave: 4
- 状態: ✅ 完了（2026-12-05。Wave 4。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-pairing-planner.md 2章
- テスト観点:
  - 定数のみ。値は設計書と一致（200,000・10・2,500・8・1・25）

### タスク D-031: PairingRandom（インターフェース）
- 種別: 新規追加
- 対象ファイル: src/domain/practice/pairing-random.ts
- テストファイル: なし（インターフェースのみ。実装側の試験で検証）
- 依存先: なし
- Wave: 4
- 状態: ✅ 完了（2026-12-05。Wave 4。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-pairing-planner.md 1章
- テスト観点:
  - インターフェースのみ

### タスク D-032: PairingCost
- 種別: 新規追加
- 対象ファイル: src/domain/practice/pairing-cost.ts
- テストファイル: tests/domain/practice/pairing-cost.test.ts
- 依存先: なし
- Wave: 4
- 状態: ✅ 完了（2026-12-05。Wave 4。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-pairing-planner.md 4章
- テスト観点:
  - 辞書順の比較（左ほど強い）・同値・compareConditions は先頭3つだけ・isPerfect（先頭4つが0）

#### サブタスク
- D-032-1: compare（初回: コンストラクタ・生成と最初の public メソッド）
- D-032-2: compareConditions
- D-032-3: isPerfect と ZERO

### タスク D-033: PairingContext・PairingContextBuilder
- 種別: 新規追加
- 対象ファイル: src/domain/practice/pairing-context.ts
- テストファイル: tests/domain/practice/pairing-context.test.ts
- 依存先: D-012, D-019, D-023, D-027
- Wave: 6
- 状態: ✅ 完了（2026-12-05。Wave 6。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-pairing-planner.md 3章
- テスト観点:
  - 窓の開始（追加なし・追加あり・追加後の外れ・外れて戻る）・最初のラウンドの newcomers が空（AC-012）
  - 履歴の数え方（ペア・敵側・全試合数）・作り直しの履歴から最新を除く・participants は最新ラウンドの参加者（AC-036）

#### サブタスク
- D-033-1: forNextRound（初回: コンストラクタ・生成と最初の public メソッド）
- D-033-2: forRedo

### タスク D-034: PairingEvaluator
- 種別: 新規追加
- 対象ファイル: src/domain/practice/pairing-evaluator.ts
- テストファイル: tests/domain/practice/pairing-evaluator.test.ts
- 依存先: D-032, D-033
- Wave: 7
- 状態: ✅ 完了（2026-12-05。Wave 7。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-pairing-planner.md 4章
- テスト観点:
  - AC-087（固定ペアが対戦させない指定より強い）・AC-088（人ごとの設定が対戦種類より強い）・AC-081（ペア繰り返し1回減＋対戦繰り返し1回増が良い）
  - 固定ペアの片方が休みなら違反に数えない（AC-085）・costOfPlan と evaluate の一致

#### サブタスク
- D-034-1: constructor と evaluate（初回: コンストラクタ・生成と最初の public メソッド）
- D-034-2: costOfPlan

### タスク D-035: PairingSearch
- 種別: 新規追加
- 対象ファイル: src/domain/practice/pairing-search.ts
- テストファイル: tests/domain/practice/pairing-search.test.ts
- 依存先: D-030, D-031, D-032, D-034, D-037
- Wave: 8
- 状態: ✅ 完了（2026-12-05。Wave 8。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-pairing-planner.md 5章
- テスト観点:
  - countArrangements（8人・2コート=315、12人・3コート=155,925、打ち切り）・arrangementKey が並びによらず同じ
  - 全探索が最小費用を返す・同費用から乱数で選ぶ・forbiddenKey を避ける
  - 山登りが早期終了し、評価回数が上限（25,000）を超えない（評価回数の記録）

#### サブタスク
- D-035-1: countArrangements（初回: コンストラクタ・生成と最初の public メソッド）
- D-035-2: arrangementKey
- D-035-3: searchExhaustive
- D-035-4: searchHillClimb

### タスク D-036: PairingPlanner
- 種別: 新規追加
- 対象ファイル: src/domain/practice/pairing-planner.ts
- テストファイル: tests/domain/practice/pairing-planner.test.ts
- 依存先: D-023, D-030, D-031, D-033, D-034, D-035, D-037, D-038
- Wave: 9
- 状態: ✅ 完了（2026-12-05。Wave 9。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-pairing-planner.md 6章
- テスト観点:
  - AC-019・022・026・033・077・078・079・080・085・087・088・036 の検証例を固定乱数で検査
  - 4人未満は NOT_ENOUGH_PARTICIPANTS・作り直しは別の配置（候補が1つなら同じ）

#### サブタスク
- D-036-1: plan（初回: コンストラクタ・生成と最初の public メソッド）
- D-036-2: redo
- D-036-3: costOf

### タスク D-037: SeededPairingRandom（試験用の実クラス）
- 種別: 新規追加
- 対象ファイル: tests/support/seeded-pairing-random.ts
- テストファイル: tests/support/seeded-pairing-random.test.ts
- 依存先: D-031
- Wave: 5
- 状態: ✅ 完了（2026-12-05。Wave 5。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 4章
- テスト観点:
  - 同じ種で同じ列・種が違えば違う列・nextInt の範囲（0以上 max 未満）・max が不正なら RangeError

#### サブタスク
- D-037-1: nextInt

### タスク D-038: practice-builders（試験用の組み立て補助）
- 種別: 新規追加
- 対象ファイル: tests/support/practice-builders.ts
- テストファイル: tests/support/practice-builders.test.ts
- 依存先: D-027, D-028
- Wave: 7
- 状態: ✅ 完了（2026-12-05。Wave 7。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 4章
- テスト観点:
  - 人数・ラウンド数を指定して PracticeSession を組み立てられる（ドメインの実クラスを使う）
  - 組み立てた練習会が JSON の往復で等価

#### サブタスク
- D-038-1: buildSession（初回: コンストラクタ・生成と最初の public メソッド）
- D-038-2: buildRound

### タスク D-039: 閲覧バンドルの境界の試験
- 種別: 新規追加
- 対象ファイル: tests/domain/practice/viewer-bundle-boundary.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-026, D-027, D-028, D-036
- Wave: 17
- 状態: ✅ 完了（2026-12-06。Wave 17。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-tests.md 1.1
- テスト観点:
  - practice-session*.ts・practice-standings.ts・値オブジェクトが pairing- を import していない
  - 運営専用の import（@/application/admin/・@/infrastructure/admin/）を含まない

### タスク D-040: ペア決めの保証の試験（種を変えた多数回）
- 種別: 新規追加
- 対象ファイル: tests/domain/practice/pairing-planner.guarantees.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-036, D-037, D-038
- Wave: 17
- 状態: ✅ 完了（2026-12-06。Wave 17。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS。12人の組だけ種20通り＝DS-18）
- 設計参照: delta-design-pairing-planner.md 6章
- テスト観点:
  - 種を100通り変えても AC-019・020・022・026・033・079〜081・087・088 が崩れない
  - 8〜12人の複数ラウンドで窓の試合数の差が常に1以下

### タスク D-041: ペア決めの性能の試験
- 種別: 新規追加
- 対象ファイル: tests/domain/practice/pairing-planner.performance.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-036, D-037, D-038
- Wave: 17
- 状態: ✅ 完了（2026-12-06。Wave 17。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-pairing-planner.md 6章
- テスト観点:
  - 100名・25コート、100名・20コート（休みあり）、設定あり・履歴10ラウンドで plan が300ms以内
  - 評価回数が上限を超えない

### タスク D-042: PracticeSessionStore（ポート）
- 種別: 新規追加
- 対象ファイル: src/application/admin/ports/practice-session-store.ts
- テストファイル: なし（型のみ。実装側の試験で検証）
- 依存先: D-006, D-025, D-027
- Wave: 6
- 状態: ✅ 完了（2026-12-05。Wave 6。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 1章
- テスト観点:
  - 型のみ

### タスク D-043: PracticeUploadGateway（ポート）
- 種別: 新規追加
- 対象ファイル: src/application/admin/ports/practice-upload-gateway.ts
- テストファイル: なし（型のみ。実装側の試験で検証）
- 依存先: D-006, D-027
- Wave: 6
- 状態: ✅ 完了（2026-12-05。Wave 6。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 1章
- テスト観点:
  - 型のみ

### タスク D-044: RosterCsvReader（ポート）
- 種別: 新規追加
- 対象ファイル: src/application/admin/ports/roster-csv-reader.ts
- テストファイル: なし（型のみ。実装側の試験で検証）
- 依存先: なし
- Wave: 4
- 状態: ✅ 完了（2026-12-05。Wave 4。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 1章
- テスト観点:
  - 型のみ

### タスク D-045: PracticeWorkspaceModel（型）
- 種別: 新規追加
- 対象ファイル: src/application/admin/practice/practice-workspace-model.ts
- テストファイル: なし（型のみ。使用側の試験で検証）
- 依存先: D-015, D-025, D-027, D-042
- Wave: 7
- 状態: ✅ 完了（2026-12-05。Wave 7。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 2章
- テスト観点:
  - 型のみ

### タスク D-046: InMemoryPracticeSessionStore（試験用の実クラス）
- 種別: 新規追加
- 対象ファイル: tests/support/in-memory-practice-session-store.ts
- テストファイル: tests/support/in-memory-practice-session-store.test.ts
- 依存先: D-028, D-042
- Wave: 7
- 状態: ✅ 完了（2026-12-05。Wave 7。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 4章
- テスト観点:
  - 保存して復元できる・一覧の並び・markOpened・lastOpenedId・failNext で失敗を注入（QUOTA・UNAVAILABLE）
  - save が失敗したとき内容を変えない

#### サブタスク
- D-046-1: list と load（初回: コンストラクタ・生成と最初の public メソッド）
- D-046-2: save
- D-046-3: markOpened と lastOpenedId
- D-046-4: failNext

### タスク D-047: PracticeWorkspace
- 種別: 新規追加
- 対象ファイル: src/application/admin/practice/practice-workspace.ts
- テストファイル: tests/application/admin/practice/practice-workspace.test.ts
- 依存先: D-006, D-007, D-008, D-015, D-027, D-042, D-045, D-046
- Wave: 8
- 状態: ✅ 完了（2026-12-05。Wave 8。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 2章
- テスト観点:
  - start（最後に開いた練習会の復元・なければ新規・壊れていれば restoreIssue。AC-047）
  - startNew（現在の練習会が残る・名簿の引き継ぎ。AC-110・111）・open・importRemote・hasLocal
  - update（1操作1保存・失敗で変更なし・保存失敗で Failed を保ちメモリは更新。AC-098）

#### サブタスク
- D-047-1: constructor と model・subscribe（初回: コンストラクタ・生成と最初の public メソッド）
- D-047-2: start
- D-047-3: startNew
- D-047-4: open
- D-047-5: importRemote
- D-047-6: hasLocal
- D-047-7: update

### タスク D-048: PracticeRoundService
- 種別: 新規追加
- 対象ファイル: src/application/admin/practice/practice-round-service.ts
- テストファイル: tests/application/admin/practice/practice-round-service.test.ts
- 依存先: D-033, D-036, D-037, D-038, D-047
- Wave: 10
- 状態: ✅ 完了（2026-12-05。Wave 10。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 2章
- テスト観点:
  - 「試合を始める」「次のラウンド」（AC-012・015）・4人未満の拒否（AC-078）・コート減（AC-077）
  - 作り直し（AC-036・092）・保存される（AC-039）

#### サブタスク
- D-048-1: createNextRound（初回: コンストラクタ・生成と最初の public メソッド）
- D-048-2: redoLatest

### タスク D-049: PracticeRosterImportService
- 種別: 新規追加
- 対象ファイル: src/application/admin/practice/practice-roster-import-service.ts
- テストファイル: tests/application/admin/practice/practice-roster-import-service.test.ts
- 依存先: D-018, D-044, D-047
- Wave: 9
- 状態: ✅ 完了（2026-12-05。Wave 9。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 2章
- テスト観点:
  - 追加件数と飛ばした件数（読み取れない行＋同名・長さ・上限。AC-073）・TOO_LARGE・UNREADABLE
  - 取込でエラーにならない・1回の update で保存

#### サブタスク
- D-049-1: importCsv

### タスク D-050: RecordingPracticeUploadGateway（試験用の実クラス）
- 種別: 新規追加
- 対象ファイル: tests/support/recording-practice-upload-gateway.ts
- テストファイル: tests/support/recording-practice-upload-gateway.test.ts
- 依存先: D-043
- Wave: 7
- 状態: ✅ 完了（2026-12-05。Wave 7。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 4章
- テスト観点:
  - 呼ばれた引数の記録・固定の応答・失敗応答の注入

#### サブタスク
- D-050-1: upload（初回: コンストラクタ・生成と最初の public メソッド）
- D-050-2: remove

### タスク D-051: InMemoryPracticeSessionRepository（試験用の実クラス）
- 種別: 新規追加
- 対象ファイル: tests/support/in-memory-practice-session-repository.ts
- テストファイル: tests/support/in-memory-practice-session-repository.test.ts
- 依存先: D-029
- Wave: 7
- 状態: ✅ 完了（2026-12-05。Wave 7。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 4章
- テスト観点:
  - 一覧・1件・記録の返却・呼び出し回数の記録・失敗の注入（DataAccessError）

#### サブタスク
- D-051-1: listSessions（初回: コンストラクタ・生成と最初の public メソッド）
- D-051-2: loadSession
- D-051-3: loadScoredRecords

### タスク D-052: PracticeRemoteService
- 種別: 新規追加
- 対象ファイル: src/application/admin/practice/practice-remote-service.ts
- テストファイル: tests/application/admin/practice/practice-remote-service.test.ts
- 依存先: D-029, D-043, D-047, D-050, D-051
- Wave: 9
- 状態: ✅ 完了（2026-12-05。Wave 9。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 2章
- テスト観点:
  - 失敗コードの対応・PIN が引数以外に残らない（ロガーの記録・フィールドに PIN の文字列がない。AC-050）
  - 失敗時に端末の内容が不変（AC-052）・上書き確認（AC-102）・削除後も端末の写しが残る

#### サブタスク
- D-052-1: listRemote（初回: コンストラクタ・生成と最初の public メソッド）
- D-052-2: loadRemote
- D-052-3: upload
- D-052-4: remove

### タスク D-053: PracticeServices（型）
- 種別: 新規追加
- 対象ファイル: src/application/admin/practice/practice-services.ts
- テストファイル: なし（型のみ。使用側の試験で検証）
- 依存先: D-047, D-048, D-049, D-052
- Wave: 11
- 状態: ✅ 完了（2026-12-05。Wave 11。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.4
- テスト観点:
  - 型のみ

### タスク D-054: PracticeViewerModel（型）
- 種別: 新規追加
- 対象ファイル: src/application/viewer/practice/practice-viewer-model.ts
- テストファイル: なし（型のみ。使用側の試験で検証）
- 依存先: D-025, D-026, D-027
- Wave: 6
- 状態: ✅ 完了（2026-12-05。Wave 6。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 3章
- テスト観点:
  - 型のみ

### タスク D-055: PracticeViewerService
- 種別: 新規追加
- 対象ファイル: src/application/viewer/practice/practice-viewer-service.ts
- テストファイル: tests/application/viewer/practice/practice-viewer-service.test.ts
- 依存先: D-006, D-026, D-029, D-051, D-054
- Wave: 8
- 状態: ✅ 完了（2026-12-05。Wave 8。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-application.md 3章
- テスト観点:
  - 一覧と通算の取得・0件（AC-061）・失敗と回復・load を呼んだときだけ読む（呼び出し回数。AC-103）
  - openSession（無い・失敗・不正ID）・古い応答で上書きしない（連続呼び出し）

#### サブタスク
- D-055-1: constructor と model・subscribe（初回: コンストラクタ・生成と最初の public メソッド）
- D-055-2: load
- D-055-3: openSession
- D-055-4: closeSession

### タスク D-056: PracticeSessionMapper
- 種別: 新規追加
- 対象ファイル: src/infrastructure/supabase/practice-session-mapper.ts
- テストファイル: tests/infrastructure/supabase/practice-session-mapper.test.ts
- 依存先: D-024, D-025, D-028
- Wave: 9
- 状態: ✅ 完了（2026-12-05。Wave 9。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 2章
- テスト観点:
  - 正常・api_version 不一致・形式不正（DataAccessError(Unexpected)。値を含まない）
  - 範囲外の記録行を捨てる（件数をログ）

#### サブタスク
- D-056-1: toSummaries（初回: コンストラクタ・生成と最初の public メソッド）
- D-056-2: toSession
- D-056-3: toRecords

### タスク D-057: SupabasePracticeSessionRepository
- 種別: 新規追加
- 対象ファイル: src/infrastructure/supabase/supabase-practice-session-repository.ts
- テストファイル: tests/infrastructure/supabase/supabase-practice-session-repository.test.ts
- 依存先: D-029, D-056
- Wave: 13
- 状態: ✅ 完了（2026-12-05。Wave 13。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 2章
- テスト観点:
  - 接続できないホストで通信失敗が DataAccessError(Communication) になる
  - RPC 名が admin_ で始まらない

#### サブタスク
- D-057-1: listSessions（初回: コンストラクタ・生成と最初の public メソッド）
- D-057-2: loadSession
- D-057-3: loadScoredRecords

### タスク D-058: LocalStoragePracticeSessionStore
- 種別: 新規追加
- 対象ファイル: src/infrastructure/admin/local-storage-practice-session-store.ts
- テストファイル: tests/infrastructure/admin/local-storage-practice-session-store.browser.test.ts
- 依存先: D-028, D-042
- Wave: 14
- 状態: ✅ 完了（2026-12-05。Wave 14。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 3章
- テスト観点:
  - 実際の localStorage で保存と復元（新しいインスタンスで読む。AC-047）・複数の練習会（AC-110）
  - 容量超過で QUOTA（tests/support/storage-quota.ts。AC-098）・一覧の破損は空・本体の破損は CORRUPT
  - 保存の時点の一覧を読み直す（他タブの項目を消さない）・キーが既存と衝突しない・最後に保存した内容が残る（AC-099）

#### サブタスク
- D-058-1: constructor と list（初回: コンストラクタ・生成と最初の public メソッド）
- D-058-2: load
- D-058-3: save
- D-058-4: markOpened
- D-058-5: lastOpenedId

### タスク D-059: PracticeUploadResultMapper
- 種別: 新規追加
- 対象ファイル: src/infrastructure/admin/practice-upload-result-mapper.ts
- テストファイル: tests/infrastructure/admin/practice-upload-result-mapper.test.ts
- 依存先: D-043
- Wave: 9
- 状態: ✅ 完了（2026-12-05。Wave 9。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 3章
- テスト観点:
  - 既知のコード（PIN_INVALID・LOCKED・PIN_NOT_SET・VALIDATION・LIMIT_EXCEEDED）と残り回数・秒数の受け渡し
  - 形の不正・未知のコードは UNEXPECTED

#### サブタスク
- D-059-1: toUploadResult（初回: コンストラクタ・生成と最初の public メソッド）
- D-059-2: toRemoveResult

### タスク D-060: SupabasePracticeUploadGateway
- 種別: 新規追加
- 対象ファイル: src/infrastructure/admin/supabase-practice-upload-gateway.ts
- テストファイル: tests/infrastructure/admin/supabase-practice-upload-gateway.test.ts
- 依存先: D-028, D-043, D-059
- Wave: 14
- 状態: ✅ 完了（2026-12-05。Wave 14。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 3章
- テスト観点:
  - 接続できないホストで COMMUNICATION になる・例外を送出しない
  - PIN・本文をログに出さない（記録の検査）

#### サブタスク
- D-060-1: upload（初回: コンストラクタ・生成と最初の public メソッド）
- D-060-2: remove

### タスク D-061: TextDecoderRosterCsvReader
- 種別: 新規追加
- 対象ファイル: src/infrastructure/admin/text-decoder-roster-csv-reader.ts
- テストファイル: tests/infrastructure/admin/text-decoder-roster-csv-reader.browser.test.ts
- 依存先: D-044
- Wave: 14
- 状態: ✅ 完了（2026-12-05。Wave 14。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 3章
- テスト観点:
  - 同じ内容を UTF-8（BOMあり・なし）と Shift_JIS で保存したバイト列が同じ文字列（AC-071）
  - 1MB超は TOO_LARGE・バイナリは UNREADABLE

#### サブタスク
- D-061-1: read

### タスク D-062: MathPairingRandom
- 種別: 新規追加
- 対象ファイル: src/infrastructure/admin/math-pairing-random.ts
- テストファイル: tests/infrastructure/admin/math-pairing-random.test.ts
- 依存先: D-031
- Wave: 14
- 状態: ✅ 完了（2026-12-05。Wave 14。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-infrastructure.md 3章
- テスト観点:
  - 範囲（0以上 max 未満）・max が1以上の整数でなければ RangeError

#### サブタスク
- D-062-1: nextInt

### タスク D-063: SupabasePracticeSessionRepository の統合試験
- 種別: 新規追加
- 対象ファイル: tests/infrastructure/supabase/supabase-practice-session-repository.integration.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-001, D-057, D-060
- Wave: 17
- 状態: ✅ 完了（2026-12-06。Wave 17。実装・設計準拠レビュー・コード品質レビュー PASS。試験の実行（統合）は試験用Supabaseの接続情報がないため ⏸ 保留＝PENDING-001）
- 設計参照: delta-design-tests.md 1.3
- 注記: pgTAP・統合試験は PENDING-001 の対象。ローカル Supabase が使えない場合は、作成とレビューまで行い、`run_test` を ⏸ 保留とする
- テスト観点:
  - アップロードした練習会を読む往復（AC-054・059・062）。作成まで。実行は PENDING-001

### タスク D-064: SupabasePracticeUploadGateway の統合試験
- 種別: 新規追加
- 対象ファイル: tests/infrastructure/admin/supabase-practice-upload-gateway.integration.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-001, D-060
- Wave: 17
- 状態: ✅ 完了（2026-12-06。Wave 17。実装・設計準拠レビュー・コード品質レビュー PASS。試験の実行（統合）は試験用Supabaseの接続情報がないため ⏸ 保留＝PENDING-001。ロックは pgTAP＝DS-18）
- 設計参照: delta-design-tests.md 1.3
- 注記: pgTAP・統合試験は PENDING-001 の対象。ローカル Supabase が使えない場合は、作成とレビューまで行い、`run_test` を ⏸ 保留とする
- テスト観点:
  - 誤PIN・ロック・上書き・削除（AC-050〜056・100）。作成まで。実行は PENDING-001

### タスク D-065: practice-ui-state（練習の画面の状態）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/practice-ui-state.ts
- テストファイル: tests/presentation/admin/practice-ui-state.test.ts
- 依存先: D-011, D-015, D-025, D-052
- Wave: 10
- 状態: ✅ 完了（2026-12-05。Wave 10。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 1章
- テスト観点:
  - 初期値（view=play・入力は空・ダイアログなし・dialogPin 空）
  - createPracticeUiState が毎回新しいオブジェクトを返す

### タスク D-066: practice-messages（文言）
- 種別: 新規追加
- 対象ファイル: src/presentation/admin/practice-messages.ts
- テストファイル: tests/presentation/admin/practice-messages.test.ts
- 依存先: D-015, D-042, D-045, D-052
- Wave: 10
- 状態: ✅ 完了（2026-12-05。Wave 10。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 全 PracticeErrorCode・PracticeRemoteFailure・StoreFailureReason の文言が日本語で内部コードを含まない
  - Locked・PinRejected に秒数・残り回数が入る（AC-100）

#### サブタスク
- D-066-1: messageOfPracticeError（初回: コンストラクタ・生成と最初の public メソッド）
- D-066-2: messageOfRemoteFailure
- D-066-3: messageOfSaveFailure
- D-066-4: messageOfImportError
- D-066-5: describePairKind
- D-066-6: describeMatchup
- D-066-7: describeGender

### タスク D-067: renderScoreControl（点数の部品）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice-score.ts
- テストファイル: tests/presentation/admin/render-practice-score.browser.test.ts
- 依存先: なし
- Wave: 5
- 状態: ✅ 完了（2026-12-05。Wave 5。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 4つのボタン（−5・−1・＋1・＋5）と output。未入力は「—」。文字入力欄がない（AC-093）
  - data-* の属性・id（フォーカス維持）・role=group・aria-label

### タスク D-068: renderRoundCard（ラウンドの表示）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice-round.ts
- テストファイル: tests/presentation/admin/render-practice-round.browser.test.ts
- 依存先: D-022, D-027, D-065, D-066, D-067
- Wave: 11
- 状態: ✅ 完了（2026-12-05。Wave 11。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 最新のラウンドだけに作り直し・入れ替えがあり、過去のラウンドは details で操作がない（AC-089）
  - 入れ替え中は名前がボタンで1人目が aria-pressed。名前は textContent（<script> が実行されない）

### タスク D-069: renderPlay（試合の画面）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice-play.ts
- テストファイル: tests/presentation/admin/render-practice-play.browser.test.ts
- 依存先: D-045, D-065, D-066, D-068
- Wave: 12
- 状態: ✅ 完了（2026-12-05。Wave 12。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 参加者の選択・コート数・開始/次のラウンドのボタン・人数不足の表示（AC-078）
  - ラウンドがあるとき参加者の一覧が閉じた details。名簿が空の案内

### タスク D-070: renderRoster（名簿の画面）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice-roster.ts
- テストファイル: tests/presentation/admin/render-practice-roster.browser.test.ts
- 依存先: D-065, D-066
- Wave: 11
- 状態: ✅ 完了（2026-12-05。Wave 11。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 追加フォーム・CSV 入力・取込結果（追加N・飛ばしM。AC-073）・一覧の修正/削除・人数 N/100
  - 追加の失敗理由の表示（AC-072・074）

### タスク D-071: renderSettings（設定の画面）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice-settings.ts
- テストファイル: tests/presentation/admin/render-practice-settings.browser.test.ts
- 依存先: D-019, D-065, D-066
- Wave: 11
- 状態: ✅ 完了（2026-12-05。Wave 11。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 対戦種類6つのスイッチ（許可/禁止を文字で併記。AC-024）・人ごとの設定（ペア種類・相手の複数選択・固定ペアの解除）
  - 矛盾の拒否理由の表示（AC-086）

### タスク D-072: renderStandings（運営の成績の表）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice-standings.ts
- テストファイル: tests/presentation/admin/render-practice-standings.browser.test.ts
- 依存先: D-026
- Wave: 8
- 状態: ✅ 完了（2026-12-05。Wave 8。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 表の列と並び（AC-097）・点数がないときの文言・table の caption と th scope

### タスク D-073: renderSessions（練習会の画面）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice-sessions.ts
- テストファイル: tests/presentation/admin/render-practice-sessions.browser.test.ts
- 依存先: D-045, D-052, D-065, D-066
- Wave: 11
- 状態: ✅ 完了（2026-12-05。Wave 11。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 名前・日付の編集（AC-107・108）・新しい練習会（名簿の引き継ぎの選択）・端末内の一覧（AC-110）
  - アップロードの注記（ニックネーム）・アップロード済みの一覧（読み込み中・失敗・0件）・読み込み/削除ボタン

### タスク D-074: renderPracticeDialog（PIN・上書き確認）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice-dialog.ts
- テストファイル: tests/presentation/admin/render-practice-dialog.browser.test.ts
- 依存先: D-065, D-066
- Wave: 11
- 状態: ✅ 完了（2026-12-05。Wave 11。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 3種（アップロード・削除・上書き確認）・PIN 欄は password・autocomplete=off
  - 誤PIN・ロック・通信失敗の表示（role=alert。ダイアログは閉じない）・送信中の無効化

### タスク D-075: renderPractice（練習の画面の本文）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/render-practice.ts
- テストファイル: tests/presentation/admin/render-practice.browser.test.ts
- 依存先: D-045, D-065, D-069, D-070, D-071, D-072, D-073
- Wave: 13
- 状態: ✅ 完了（2026-12-05。Wave 13。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 2章
- テスト観点:
  - 練習会の見出しと保存状態（保存できなかったときの role=alert。AC-098）・5つの切り替え
  - 未ログインでも描ける（loggedIn=false）・session が null のときのスケルトン

### タスク D-076: handler-practice-roster（名簿の操作）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/handler-practice-roster.ts
- テストファイル: tests/presentation/admin/handler-practice-roster.browser.test.ts
- 依存先: D-049, D-065, D-066, D-083
- Wave: 13
- 状態: ✅ 完了（2026-12-05。Wave 13。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 3章
- テスト観点:
  - 追加の成功・失敗（同名・文字数・100名。AC-072・074）・CSV 取込の結果表示（AC-073）・修正（AC-075）・削除（AC-076）
  - ログイン前（PIN なし）でも動く（AC-002）

#### サブタスク
- D-076-1: addMember（初回: コンストラクタ・生成と最初の public メソッド）
- D-076-2: importCsv
- D-076-3: startEditMember
- D-076-4: saveMember
- D-076-5: removeMember

### タスク D-077: handler-practice-play（試合の操作）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/handler-practice-play.ts
- テストファイル: tests/presentation/admin/handler-practice-play.browser.test.ts
- 依存先: D-048, D-065, D-066, D-083
- Wave: 13
- 状態: ✅ 完了（2026-12-05。Wave 13。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 3章
- テスト観点:
  - 参加者の追加・外す（AC-016・017）・コート数・開始/次のラウンド・人数不足（AC-078）・作り直し
  - 入れ替えの2タップ・取消・点数ボタンのタップで値が変わる（AC-094）・data-delta の改ざん（100・文字）を無視

#### サブタスク
- D-077-1: toggleParticipant（初回: コンストラクタ・生成と最初の public メソッド）
- D-077-2: setCourtCount
- D-077-3: startRound
- D-077-4: redoRound
- D-077-5: startSwap
- D-077-6: pickSwap
- D-077-7: cancelSwap
- D-077-8: recordScore

### タスク D-078: handler-practice-settings（設定の操作）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/handler-practice-settings.ts
- テストファイル: tests/presentation/admin/handler-practice-settings.browser.test.ts
- 依存先: D-065, D-066, D-083
- Wave: 13
- 状態: ✅ 完了（2026-12-05。Wave 13。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 3章
- テスト観点:
  - 対戦種類・ペア種類のトグル・相互の指定・固定ペアの設定と解除
  - 矛盾の拒否理由（AC-086）・data-kind の改ざんを無視

#### サブタスク
- D-078-1: toggleMatchup（初回: コンストラクタ・生成と最初の public メソッド）
- D-078-2: openMemberSettings
- D-078-3: togglePairKind
- D-078-4: toggleAvoidPair
- D-078-5: toggleAvoidOpponent
- D-078-6: setFixedPartner

### タスク D-079: handler-practice-remote（アップロード・読み込み・削除の操作）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/handler-practice-remote.ts
- テストファイル: tests/presentation/admin/handler-practice-remote.browser.test.ts
- 依存先: D-052, D-065, D-066, D-083
- Wave: 13
- 状態: ✅ 完了（2026-12-05。Wave 13。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 3章
- テスト観点:
  - PIN ダイアログの確定で PIN 欄が空になる・誤PIN・ロック・通信失敗でダイアログが閉じない（AC-050・100）
  - 同じ ID の上書き確認と取り消し（AC-102）・読み込み後の続きの記録（AC-101）・失敗でも端末の内容が不変（AC-052）

#### サブタスク
- D-079-1: askUpload（初回: コンストラクタ・生成と最初の public メソッド）
- D-079-2: askDelete
- D-079-3: refreshRemote
- D-079-4: loadRemote
- D-079-5: confirmDialog
- D-079-6: cancelDialog

### タスク D-080: handler-practice（振り分け・入力・フォーム）
- 種別: GUI実装
- 対象ファイル: src/presentation/admin/handler-practice.ts
- テストファイル: tests/presentation/admin/handler-practice.browser.test.ts
- 依存先: D-076, D-077, D-078, D-079
- Wave: 14
- 状態: ✅ 完了（2026-12-05。Wave 14。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-admin.md 3章
- テスト観点:
  - practice- 以外の data-action を処理しない（false）・未知の practice-* は無視
  - 入力欄の値が ui に入り再描画しない・フォームの振り分け（member-add・member-edit・session-info・dialog）

#### サブタスク
- D-080-1: dispatchPracticeAction（初回: コンストラクタ・生成と最初の public メソッド）
- D-080-2: handlePracticeInput
- D-080-3: submitPracticeForm

### タスク D-081: routing.ts（運営）に practice を追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/routing.ts
- テストファイル: tests/presentation/admin/routing.test.ts（更新）
- 依存先: なし
- Wave: 10
- 状態: ✅ 完了（2026-12-05。Wave 10。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.1
- テスト観点:
  - ADMIN_TAB_ROUTES が6つ（末尾に practice）・#/practice は未認証でも practice（AC-001）
  - 未認証の他のハッシュは従来どおり login・認証済みの空・不明は progress

### タスク D-082: ui-state.ts に practice を追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/ui-state.ts
- テストファイル: tests/presentation/admin/ui-state.test.ts（更新）
- 依存先: D-065
- Wave: 12
- 状態: ✅ 完了（2026-12-05。Wave 12。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.3
- テスト観点:
  - createAdminUiState が practice の初期値を持つ・既存フィールドの初期値は不変

### タスク D-083: handler-support.ts の AdminServices に practice を追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-support.ts
- テストファイル: （型の追加のみ。tsc と D-100 のキットで検証）
- 依存先: D-053
- Wave: 12
- 状態: ✅ 完了（2026-12-05。Wave 12。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.4
- テスト観点:
  - AdminServices.practice が必須。既存のフィールド・ActionContext は不変

### タスク D-084: handler-dispatch.ts に practice の振り分けを追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-dispatch.ts
- テストファイル: tests/presentation/admin/handler-dispatch.browser.test.ts（更新）
- 依存先: D-080, D-083
- Wave: 17
- 状態: ✅ 完了（2026-12-06。Wave 17。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.5
- テスト観点:
  - practice- で始まる操作が dispatchPracticeAction へ渡る・既存の data-action の結果は不変

### タスク D-085: handler-actions.ts の logout に練習のダイアログの片付けを追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handler-actions.ts
- テストファイル: tests/presentation/admin/handler-actions.browser.test.ts（更新）
- 依存先: D-065, D-082
- Wave: 18
- 状態: ✅ 完了（2026-12-06。Wave 18。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS。品質レビューの指摘1件を修正）
- 設計参照: delta-design-existing-changes.md 1.7
- テスト観点:
  - ログアウトで練習のダイアログが閉じ PIN 欄が空になる・端末内の練習の内容（PracticeWorkspace）は残る

### タスク D-086: handlers.ts に練習の入力・フォーム・キャンセル・購読を追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/handlers.ts
- テストファイル: tests/presentation/admin/handlers.browser.test.ts（更新）
- 依存先: D-080, D-082, D-083
- Wave: 15
- 状態: ✅ 完了（2026-12-06。Wave 15。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.6
- テスト観点:
  - onSubmit・onInput・onChange・onCancel の practice 分岐・購読と解除
  - 既存の分岐（login・settings・dialog-input・取込ファイル）が不変

### タスク D-087: render-login.ts に練習の入口のリンクを追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-login.ts
- テストファイル: tests/presentation/admin/render-login.browser.test.ts（更新）
- 依存先: なし
- Wave: 18
- 状態: ✅ 完了（2026-12-06。Wave 18。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.8
- テスト観点:
  - 「練習（PINなしで使えます）」のリンク（href=#/practice）・ログインのフォーム・文言が不変

### タスク D-088: render-admin-app.ts に練習の画面・6つ目のタブ・ダイアログを追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/render-admin-app.ts
- テストファイル: tests/presentation/admin/render-admin-app.browser.test.ts（更新）
- 依存先: D-045, D-074, D-075, D-081, D-082
- Wave: 14
- 状態: ✅ 完了（2026-12-05。Wave 14。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.2
- テスト観点:
  - タブバーが6つ・練習は未認証でも描かれ簡素なヘッダーとログインへのリンク（AC-001）・ログイン済みは既存のヘッダーとタブバー
  - 練習のダイアログが showModal で描かれ、開いている間フォーカスが呼び出し元へ戻らない・既存画面が不変

### タスク D-089: admin.css に練習の部品を追加
- 種別: GUI実装
- 対象ファイル: src/presentation/styles/admin.css
- テストファイル: tests/presentation/styles/contrast.test.ts（確認。D-109）
- 依存先: D-067, D-068, D-069, D-070, D-071, D-072, D-073, D-074, D-075
- Wave: 15
- 状態: ✅ 完了（2026-12-06。Wave 15。実装・設計準拠レビュー PASS。非プログラム成果物（CSS）のため試験・品質レビューは対象外。実ブラウザのレイアウト試験で確認）
- 設計参照: delta-gui-design.md 4章
- テスト観点:
  - 新しい色の変数を足さない・タップ領域48px以上・幅320pxで横にずれない・タブバー6つが収まる

### タスク D-091: 運営ページ main.ts に練習の具象クラスの組み立てを追加
- 種別: 既存変更
- 対象ファイル: src/presentation/admin/main.ts
- テストファイル: なし（コンポジションルート。D-110 の通し試験・ビルド・型検査で検証）
- 依存先: D-005, D-036, D-047, D-048, D-049, D-052, D-053, D-057, D-058, D-060, D-061, D-062, D-086, D-088
- Wave: 16
- 状態: ✅ 完了（2026-12-06。Wave 16。実装・設計準拠レビュー・コード品質レビュー PASS。コンポジションルートは専用の試験なし＝型検査・lint で確認。ビルドは最終確認で実行）
- 設計参照: delta-design-existing-changes.md 1.9
- テスト観点:
  - practiceWorkspace.start() を bindAdminHandlers の前に呼ぶ・renderAdminApp に practice を渡す・既存の組み立てが不変

### タスク D-092: practice-view-text（閲覧の練習の文言・日付の形式）
- 種別: 新規追加
- 対象ファイル: src/presentation/viewer/practice-view-text.ts
- テストファイル: tests/presentation/viewer/practice-view-text.test.ts
- 依存先: D-008
- Wave: 5
- 状態: ✅ 完了（2026-12-05。Wave 5。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-viewer.md 1章
- テスト観点:
  - 「12/5（土）」の形・年が現在と異なるときは年を付ける・曜日の計算

#### サブタスク
- D-092-1: formatPracticeDate

### タスク D-093: renderStandingsTable（閲覧の成績の表）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-practice-standings.ts
- テストファイル: tests/presentation/viewer/render-practice-standings.browser.test.ts
- 依存先: D-026
- Wave: 8
- 状態: ✅ 完了（2026-12-05。Wave 8。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-viewer.md 1章
- テスト観点:
  - 表の列・並び・0件の文言・caption と th scope

### タスク D-094: renderPracticeList（練習日の一覧）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-practice-list.ts
- テストファイル: tests/presentation/viewer/render-practice-list.browser.test.ts
- 依存先: D-025, D-092
- Wave: 8
- 状態: ✅ 完了（2026-12-05。Wave 8。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-viewer.md 1章
- テスト観点:
  - 日付の新しい順・同じ日の複数の練習会は別項目（AC-058）・0件の文言（AC-061）
  - data-id・id（フォーカス維持）・ボタンの高さ48px以上

### タスク D-095: renderPracticeDetail（日別の画面）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-practice-detail.ts
- テストファイル: tests/presentation/viewer/render-practice-detail.browser.test.ts
- 依存先: D-054, D-092, D-093
- Wave: 9
- 状態: ✅ 完了（2026-12-05。Wave 9。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-viewer.md 1章
- テスト観点:
  - コート・ペア・点数（未入力は「—」）・休み・その日の成績（AC-059）・削除済みの人の名前も出る
  - 読み込み中・見つからない・失敗の表示

### タスク D-096: renderPracticeScreen（練習タブの全体）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/render-practice.ts
- テストファイル: tests/presentation/viewer/render-practice.browser.test.ts
- 依存先: D-054, D-093, D-094, D-095
- Wave: 10
- 状態: ✅ 完了（2026-12-05。Wave 10。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-viewer.md 1章
- テスト観点:
  - 練習日／通算成績の切り替え・更新ボタン・フッターの取得時刻・Loading・Failed（もう一度読み込む）
  - 練習会を作成・変更・削除する操作がない（AC-060。ボタン・data-action の網羅）

### タスク D-097: handler-practice（閲覧の操作）
- 種別: GUI実装
- 対象ファイル: src/presentation/viewer/handler-practice.ts
- テストファイル: tests/presentation/viewer/handler-practice.browser.test.ts
- 依存先: D-055
- Wave: 10
- 状態: ✅ 完了（2026-12-05。Wave 10。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-presentation-viewer.md 2章
- テスト観点:
  - practice-refresh・open・back・show の振り分け・data-id（UUID でない）と data-view の改ざんを無視
  - load は更新のときだけ呼ばれる（AC-103）

#### サブタスク
- D-097-1: handlePracticeAction

### タスク D-098: round-navigation.ts に RoundScreen 型を追加
- 種別: 既存変更
- 対象ファイル: src/application/viewer/round-navigation.ts
- テストファイル: tests/application/viewer/round-navigation.test.ts（確認）
- 依存先: なし
- Wave: 5
- 状態: ✅ 完了（2026-12-05。Wave 5。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 2.1
- テスト観点:
  - 型エイリアスと説明の更新のみ。既存の関数の結果が不変（コンパイルと既存の試験で確認）

### タスク D-099: routing.ts（閲覧）に practice を追加
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/routing.ts
- テストファイル: tests/presentation/viewer/routing.test.ts（更新）
- 依存先: D-098
- Wave: 12
- 状態: ✅ 完了（2026-12-05。Wave 12。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 2.2
- テスト観点:
  - #/practice が practice・既存の入力（#/round・#/all・空・不明）の結果が不変・isRoundScreen

### タスク D-100: view-text.ts に tabPractice を追加
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/view-text.ts
- テストファイル: tests/presentation/viewer/view-text.test.ts（更新）
- 依存先: なし
- Wave: 12
- 状態: ✅ 完了（2026-12-05。Wave 12。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 2.6
- テスト観点:
  - tabPractice の文言が「練習」・既存の文言が不変

### タスク D-101: viewer.css に練習の部品を追加
- 種別: GUI実装
- 対象ファイル: src/presentation/styles/viewer.css
- テストファイル: tests/presentation/styles/contrast.test.ts（更新・確認）
- 依存先: D-093, D-094, D-095, D-096
- Wave: 15
- 状態: ✅ 完了（2026-12-06。Wave 15。実装・設計準拠レビュー PASS。非プログラム成果物（CSS）のため試験・品質レビューは対象外。実ブラウザのレイアウト試験で確認）
- 設計参照: delta-gui-design.md 4章
- テスト観点:
  - 新しい色の変数を足さない・コントラストの試験に新しい組み合わせを足す場合は追加・タブが3つで収まる

### タスク D-102: render-app.ts（閲覧）に練習タブを追加
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/render-app.ts
- テストファイル: tests/presentation/viewer/render-app.browser.test.ts（更新）
- 依存先: D-054, D-096, D-099, D-100
- Wave: 15
- 状態: ✅ 完了（2026-12-06。Wave 15。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 2.3
- テスト観点:
  - 3つ目のタブ・練習タブが同期状態（Failed・Loading・イベント未選択）でも描かれる
  - 既存2タブの描画が不変・練習タブで名前選択シートが開かない

### タスク D-103: handlers.ts（閲覧）に練習の振り分け・読み込みを追加
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/handlers.ts
- テストファイル: tests/presentation/viewer/handlers.browser.test.ts（更新）
- 依存先: D-055, D-097, D-099
- Wave: 15
- 状態: ✅ 完了（2026-12-06。Wave 15。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 2.4
- テスト観点:
  - #/practice を開いたとき・更新ボタンだけで load が呼ばれる（記録つきの実クラスで回数を検査。AC-103）
  - showRound が練習で固定表示を作らない・既存の操作が不変・購読と解除

### タスク D-104: 閲覧ページ main.ts に練習の組み立てを追加
- 種別: 既存変更
- 対象ファイル: src/presentation/viewer/main.ts
- テストファイル: なし（コンポジションルート。D-110 の通し試験・ビルド・型検査で検証）
- 依存先: D-055, D-057, D-102, D-103
- Wave: 16
- 状態: ✅ 完了（2026-12-06。Wave 16。実装・設計準拠レビュー・コード品質レビュー PASS。コンポジションルートは専用の試験なし＝型検査・lint で確認。ビルドは最終確認で実行）
- 設計参照: delta-design-existing-changes.md 2.5
- テスト観点:
  - 練習の表示データを組み立てて渡す・SupabaseErrorTranslator の共有・既存の同期が不変

### タスク D-105: 運営の試験キットに practice を追加
- 種別: 既存変更
- 対象ファイル: tests/support/admin-handler-kit.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-037, D-046, D-048, D-049, D-050, D-051, D-052, D-053, D-083
- Wave: 16
- 状態: ✅ 完了（2026-12-06。Wave 16。実装・試験・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-existing-changes.md 1.4
- テスト観点:
  - AdminServices に実クラスの PracticeWorkspace ほかを渡す・既存の呼び出し（createHandlerKit）が不変

### タスク D-106: handlers.integration.browser.test（運営）の更新
- 種別: 既存変更
- 対象ファイル: tests/presentation/admin/handlers.integration.browser.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-086, D-105
- Wave: 18
- 状態: ✅ 完了（2026-12-06。Wave 18。実装・設計準拠レビュー・コード品質レビューを PASS。試験実行は ⏸ 保留〔PENDING-001〕。型検査・lint は通過）
- 設計参照: impact-analysis.md 追跡表
- 注記: pgTAP・統合試験は PENDING-001 の対象。ローカル Supabase が使えない場合は、作成とレビューまで行い、`run_test` を ⏸ 保留とする
- テスト観点:
  - AdminServices・createAdminUiState・bindAdminHandlers に practice を足してコンパイル・既存の観点が不変（実行は PENDING-001）

### タスク D-107: all-screens-theme.browser.test の更新
- 種別: 既存変更
- 対象ファイル: tests/presentation/all-screens-theme.browser.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-088, D-102, D-075, D-096
- Wave: 18
- 状態: ✅ 完了（2026-12-06。Wave 18。実装・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-tests.md 2章
- テスト観点:
  - adminContext・RenderDeps に practice を足し、ROUTES に practice を追加
  - 練習の画面（運営・閲覧。ログイン前後・ダイアログ・0件・結果あり）が白テーマで「今ここ」を含まない（UR-005・033）

### タスク D-108: handlers.integration.browser.test（閲覧）の更新
- 種別: 既存変更
- 対象ファイル: tests/presentation/viewer/handlers.integration.browser.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-103, D-104
- Wave: 18
- 状態: ✅ 完了（2026-12-06。Wave 18。実装・設計準拠レビュー・コード品質レビューを PASS。試験実行は ⏸ 保留〔PENDING-001〕。型検査・lint は通過）
- 設計参照: impact-analysis.md 追跡表
- 注記: pgTAP・統合試験は PENDING-001 の対象。ローカル Supabase が使えない場合は、作成とレビューまで行い、`run_test` を ⏸ 保留とする
- テスト観点:
  - ViewerUiState・bindHandlers に practice を足してコンパイル・既存の観点が不変（実行は PENDING-001）

### タスク D-109: contrast.test の確認・更新
- 種別: 既存変更
- 対象ファイル: tests/presentation/styles/contrast.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-089, D-101
- Wave: 18
- 状態: ✅ 完了（2026-12-06。Wave 18。実装・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）
- 設計参照: delta-design-tests.md 2章
- テスト観点:
  - 新しい色の組み合わせ（既存の変数どうし）を足す場合のみ一覧に追加・既存の検査が不変

### タスク D-110: 運営の通し試験（練習の流れ）
- 種別: 新規追加
- 対象ファイル: tests/presentation/practice-flow.browser.test.ts
- テストファイル: （自身がテストファイル）
- 依存先: D-058, D-075, D-086, D-088, D-091
- Wave: 19
- 設計参照: delta-design-tests.md 1.4
- テスト観点:
  - 名簿（手動＋CSV）→参加者・コート数→試合を始める→点数→次のラウンド→新しいインスタンスで復元→人ごとの成績
  - 実際の LocalStoragePracticeSessionStore（実 localStorage）を使う・ログイン前（PIN なし）で完走（AC-001・002・047）
- 状態: ✅ 完了（2026-12-06。Wave 19。実装・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS）

### タスク D-111: 描き直しの待機（欄に入力したまま直接ボタンを押すと最初のタップが消える不具合 SG-05 の修正）
- 種別: 既存変更（Step11 工程④の試験 SG-05 NG による Step10 への差し戻し）
- 対象ファイル: src/presentation/admin/handlers.ts
- テストファイル: tests/presentation/admin/handlers.browser.test.ts
- 依存先: D-081, D-077
- Wave: 20
- 設計参照: delta-design-presentation-admin.md（補足: 押している間の描き直し待機）
- 不具合: 練習画面で、コート数（既定と違う値）を入力したまま「試合を始める」を押すと、押した瞬間に欄の change → setCourtCount → workspace.subscribe → 画面全体の描き直しでボタンが作り直され、離したときの要素が別物になって click が起きない
- 方針: ボタンを押している間（pointerdown/mousedown から mouseup/click まで。上限1秒）は `refresh()` を待たせ、click の前に待機を終える。待たせた描き直しは click の操作の描き直し、または離した直後にまとめて1回行う。コート数・日付など change で状態を更新する欄すべてと、点数・参加者ボタンなど描き直しを伴う全ボタンに効く
- テスト観点:
  - 欄に入力 → 直接ボタンを押す（userEvent.fill → click）の1回目でラウンドが作られる（修正前に失敗）
  - 押している間に描き直しを起こしてもボタン要素が残り、離したあとに描き直される
- 状態: ✅ 完了（2026-12-07。Wave 20。実装・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS。DS-24）
### タスク D-112: 保存失敗（容量不足）の警告の文言を GUI 設計に合わせる（LC-08 で見つかった設計書間の食い違いの解消）
- 種別: 既存変更（Step11 工程④の試験 LC-08 の注記からの差し戻し）
- 対象ファイル: src/presentation/admin/practice-messages.ts
- テストファイル: tests/presentation/admin/practice-messages.test.ts, tests/presentation/admin/render-practice.browser.test.ts
- 依存先: D-081
- Wave: 21
- 設計参照: delta-gui-design.md（練習会の見出し・保存状態）、delta-design-presentation-admin.md（render-practice.ts）
- 不具合: 保存失敗（容量不足）の警告の文言が、GUI 設計（長文）と delta-design-presentation-admin.md・実装（短文「端末に保存できませんでした。容量を確認してください」）で食い違っていた
- 方針: 利用者への説明として正しい GUI 設計の文言「端末に保存できませんでした。ブラウザの保存領域の容量を確認してください。入力は画面上では続けられますが、閉じると失われます」に実装・試験・delta-design-presentation-admin.md を合わせる（QUOTA のみ。UNAVAILABLE・FAILED は原因が容量ではないため変更しない）
- テスト観点:
  - messageOfSaveFailure('QUOTA') が GUI 設計の文言を返す
  - 保存失敗時の描画（role=alert）が同じ文言になる
  - 実画面（LC-08）で文言が一致する
- 状態: ✅ 完了（2026-12-07。Wave 21。実装・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS。DS-25）

### タスク D-113: 性能試験の CI・全体並列実行での安定化（Step11 工程④ EX-05 NG からの差し戻し）
- 種別: 既存変更（試験の不安定の解消。プログラム本体は変えない）
- 対象ファイル: tests/domain/practice/pairing-planner.performance.test.ts
- テストファイル: tests/domain/practice/pairing-planner.performance.test.ts（自身）
- 依存先: D-111
- Wave: 22
- 設計参照: delta-design-tests.md 1.1（性能の試験。DS-23）
- 不具合: `npm test`（全体・並列）で 100名の `plan` を測る試験が、既定のテストタイムアウト 5000ms に当たって失敗する（全体実行2回とも再現。単独では6件・1.3秒）。GitHub Actions の unit（`npm test`）も同じ条件で、落ちると公開が止まる。DS-23 で壁時計の上限（2000ms）は緩めたが、1試験内で `plan` を最大5回測るため、負荷時は合計がテストタイムアウトを超える
- 方針: (1) このファイルの describe にテストタイムアウト 60秒を設定（TEST_TIMEOUT_MS）。(2) 測定は上限内に収まった時点でやめる（fastestMs。最大 MEASURE_COUNT=5 回は変えない）。性能の保証は評価回数の上限の試験（searchHillClimb_*・searchExhaustive_*）が担う（DS-23）ことを維持
- テスト観点:
  - `npm test` を3回連続で実行して全件パスする
  - 単独実行でも6件パスする
  - 評価回数の上限の検査と壁時計の上限（2000ms）は変えない
- 状態: ✅ 完了（2026-12-07。Wave 22。実装・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS。DS-26）

### タスク D-114: 練習の文言・表示を GUI 設計に合わせる（Step11 工程④ UP-03・UP-04・UP-06・UP-11・VW-11 の NG からの差し戻し）
- 種別: 既存変更（文言・表示の修正。挙動は変えない）
- 対象ファイル: src/presentation/admin/practice-messages.ts・practice-ui-state.ts・handler-practice-remote.ts・render-practice-dialog.ts、src/presentation/viewer/practice-view-text.ts・render-practice.ts
- テストファイル: tests/presentation/admin/practice-messages.test.ts・render-practice-dialog.browser.test.ts・handler-practice-remote.browser.test.ts・handler-practice.browser.test.ts・render-practice-sessions.browser.test.ts・render-admin-app.browser.test.ts・all-screens-theme.browser.test.ts、tests/presentation/viewer/render-practice.browser.test.ts
- 依存先: D-113
- Wave: 23
- 設計参照: delta-gui-design.md（PIN入力・削除・通算成績の文言）、AC-052・055・063・100
- 不具合: 挙動は期待どおりだが、文言・表示が GUI 設計とずれていた。UP-03 誤PINが「60秒ロック」（期待「60秒間ロック」）、UP-04 ロック中の文言に「（ロック中は正しいPINでも受け付けません）」がない、UP-06 通信失敗が「通信に失敗しました。通信を確認して、もう一度お試しください」（期待「接続できませんでした。端末の内容は変わっていません。もう一度お試しください」）、UP-11 削除のダイアログに日付がない、VW-11 通算成績に「名前は完全一致で合算する」旨の注記がない
- 方針: 練習用の文言だけを直す（交流戦側の login-state.ts・messages.ts・supabase-error-translator.ts は変えない。既存の交流戦の試験が変わらないことを確認）。削除ダイアログの props に sessionDate（一覧の練習会の日付 YYYY-MM-DD）を追加。通算成績の表の下に注記を追加（閲覧ページ。日付別・一覧には出さない）
- テスト観点:
  - 誤PIN・ロック・通信失敗の文言が GUI 設計と一致する
  - 削除ダイアログに名前と日付が出る（HTML は文字として表示）
  - 通算成績の表の下にだけ注記が出る
  - 交流戦の既存試験が変わらずパスする
- 状態: ✅ 完了（2026-12-07。Wave 23。実装・試験実行・設計準拠レビュー・コード品質レビューをすべて PASS。DS-27）
## 網羅性チェック結果
- チェック回数: 2回（1回目: delta-program-structure.md の新規72ファイルと delta-design-existing-changes.md の既存変更21件・DB 4件を一覧化し、タスクの対象ファイルと機械照合。2回目: 照合漏れ0を確認し、試験用の実クラス・既存試験の更新・通し試験・統合試験のタスクを追加して再照合）
- 設計書の総変更項目数: 93件（新規 src 72・既存変更の src とCSS 17・DB 4）。これに試験関連16件（試験用の実クラスと補助5・新規の試験のみのタスク6・既存試験の更新5）を加えて 109件のタスクにした
- タスクリストの総タスク数: 109件（サブタスク 170件。工程チェック表の行は 236 単位×5工程）
- 最終結果: 漏れなし（変更しない設計と確定したファイルはタスクにしない: `render-dialog.ts`・`messages.ts`・`AdminCommandGateway` ほか。existing-changes 4章）。リリース作業（本番 DB 適用）・Step12 の設計書反映・`check:dist` と回帰試験（Step11）は実装タスクではない
- 復元版での再照合（2026-12-06。タスクの対象ファイル・試験ファイルと実体〔src・tests・supabase〕の機械照合。cover.mjs）:
  - タスクの対象ファイル・試験ファイルのうち実体がないもの: 0件
  - 2026-12-05 15:30 以降に更新・作成された src/tests/supabase/mockups/admin/public 等のファイル: 194件
  - うちタスクの対象ファイル・試験ファイルのどちらにも当たらないもの: 9件
    - src/domain/practice/pairing-combinations.ts
    - src/domain/practice/practice-session-json-reader.ts
    - src/infrastructure/admin/practice-store-index.ts
    - tests/domain/practice/pairing-combinations.test.ts
    - tests/presentation/admin/practice-layout.browser.test.ts
    - tests/presentation/viewer/practice-layout.browser.test.ts
    - tests/support/pairing-test-context.ts
    - tests/support/practice-handler-kit.ts
    - tests/support/practice-services-kit.ts
  - 新規追加・GUI実装タスクのうち src 配下の対象: 74件（すべて実体あり: true）
  - src 配下の練習関連ファイル（名前で抽出）: 77件、タスクの対象でないもの: 5件
    - src/domain/event/roster-extractor.ts
    - src/domain/event/roster.ts
    - src/domain/practice/pairing-combinations.ts
    - src/domain/practice/practice-session-json-reader.ts
    - src/infrastructure/admin/practice-store-index.ts
  - 照合結果の読み方: 対象に当たらない9件は、実装中に分けた・追加したファイルで、design-sync-log.md に記録がある（`pairing-combinations.ts` と試験＝DS-9、`practice-session-json-reader.ts`＝DS-6、`practice-store-index.ts`＝DS-14、`practice-layout.browser.test.ts` 2本＝DS-16、`tests/support/` の試験用部品3本＝DS-13・DS-17 ほか）。`roster-extractor.ts`・`roster.ts` は既存の別機能で、名前が似ているだけ
  - 欠番: D-090（原本の設計から欠番。タスクは109件）

## タスクサマリー
- 新規追加タスク: 66件
- 既存変更タスク: 22件
- GUI実装タスク: 21件
- 合計: 109件（Wave 19）＋ D-111（Wave 20。Step11 工程④の SG-05 NG からの差し戻し。既存変更1件）

## 保留する工程（PENDING-001 と同じ制約）
ローカル Supabase（Docker）が使えない場合、次は**作成とレビューまで**行い、`run_test` は `⏸ 保留` とする: pgTAP（D-001 の適用確認・D-002〜D-004）、統合試験（`*.integration.test.ts`・`handlers.integration.browser.test.ts`。D-063・D-064・D-106・D-108）。単体・実ブラウザ試験は実行して合格させる。保留した範囲は pending-issues.md の PENDING-001 に追記する（Step12・後処理）。

## 変更しない確認（タスクにしないもの）
`AdminCommandGateway`・`AdminSession`・`AuthorizedCommandExecutor`・`AdminWorkspace`・`ViewerSyncService`・`SnapshotMapper`・`render-dialog.ts`・`messages.ts`・`focus-memory.ts`・`eslint.config.js`・`package.json`・`deploy.yml`・`scripts/`・既存9本のマイグレーション・`get_snapshot`。

## リリース作業（実装タスクではない。オーケストレータとユーザーが行う。別枠）
1. 本番 DB のバックアップ（dump）→ 2. `supabase db push`（新しい1本 `20261205200000` だけが適用される）→ 3. PIN を使わない範囲の確認（新しい書き込み RPC2本が PIN なしで拒否される・anon がテーブルを直接書けない・読み取り RPC3本が空の一覧を返す・`get_snapshot` の互換）→ 4. フロントの公開（DB 先 → フロントの順）→ 5. 運営操作（アップロード・読み込み・削除）と閲覧タブの実機確認は公開後にユーザーがスマホで行う（試験用の練習会を使い、確認後に削除する）。
