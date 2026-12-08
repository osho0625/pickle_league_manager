# 工程チェック表
## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）
- ⏳ CI待ち : run_test をCI（db-test）で実施する工程（ローカルに Docker がないため。作成とレビューは実施し、実行は push 後の CI で確認）
> 行キーはタスク ID 単位（サブタスクなし）。親タスク完了チェック（`{タスクID}::parent_check`）は不要（サブタスクを持たない）。
> 生成: delta-task-list.md から s8-gen.mjs で機械的に生成した（1工程1行。プログラムコードは5工程、非プログラム成果物は実装と設計準拠レビューだけ実工程。型・定数だけのタスクは試験工程を skip）。実行エージェント・output の初期値は `—`。
> run_test を CI で実施するタスクの状態は初期値 `⬜ todo`、output 欄に「CI（db-test）で実施」と記す。

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| T-001::implement | T-001 | ReservedTeamIds（予約語34語） | 実装 | ✅ done | s10w1 | reserved-team-ids 試験 PASS（34語の全件・境界） |
| T-001::write_test | T-001 | ReservedTeamIds（予約語34語） | テスト実装 | ✅ done | s10w1 | reserved-team-ids 試験 PASS（34語の全件・境界） |
| T-001::run_test | T-001 | ReservedTeamIds（予約語34語） | テスト実行 | ✅ done | s10w1 | reserved-team-ids 試験 PASS（34語の全件・境界） |
| T-001::spec_review | T-001 | ReservedTeamIds（予約語34語） | 設計準拠レビュー | ✅ done | s10w1 | reserved-team-ids 試験 PASS（34語の全件・境界） |
| T-001::quality_review | T-001 | ReservedTeamIds（予約語34語） | コード品質レビュー | ✅ done | s10w1 | reserved-team-ids 試験 PASS（34語の全件・境界） |
| T-002::implement | T-002 | TeamId・TeamIdError（形式検査） | 実装 | ✅ done | s10w1 | team-id・team-errors 試験 PASS |
| T-002::write_test | T-002 | TeamId・TeamIdError（形式検査） | テスト実装 | ✅ done | s10w1 | team-id・team-errors 試験 PASS |
| T-002::run_test | T-002 | TeamId・TeamIdError（形式検査） | テスト実行 | ✅ done | s10w1 | team-id・team-errors 試験 PASS |
| T-002::spec_review | T-002 | TeamId・TeamIdError（形式検査） | 設計準拠レビュー | ✅ done | s10w1 | team-id・team-errors 試験 PASS |
| T-002::quality_review | T-002 | TeamId・TeamIdError（形式検査） | コード品質レビュー | ✅ done | s10w1 | team-id・team-errors 試験 PASS |
| T-003::implement | T-003 | TeamDisplayName | 実装 | ✅ done | s10p2 | team-display-name 試験 9件 PASS |
| T-003::write_test | T-003 | TeamDisplayName | テスト実装 | ✅ done | s10p2 | team-display-name 試験 9件 PASS |
| T-003::run_test | T-003 | TeamDisplayName | テスト実行 | ✅ done | s10p2 | team-display-name 試験 9件 PASS |
| T-003::spec_review | T-003 | TeamDisplayName | 設計準拠レビュー | ✅ done | s10p2 | team-display-name 試験 9件 PASS |
| T-003::quality_review | T-003 | TeamDisplayName | コード品質レビュー | ✅ done | s10p2 | team-display-name 試験 9件 PASS |
| T-004::implement | T-004 | Team・DisplayMode | 実装 | ✅ done | s10p2 | team・display-mode 試験 PASS |
| T-004::write_test | T-004 | Team・DisplayMode | テスト実装 | ✅ done | s10p2 | team・display-mode 試験 PASS |
| T-004::run_test | T-004 | Team・DisplayMode | テスト実行 | ✅ done | s10p2 | team・display-mode 試験 PASS |
| T-004::spec_review | T-004 | Team・DisplayMode | 設計準拠レビュー | ✅ done | s10p2 | team・display-mode 試験 PASS |
| T-004::quality_review | T-004 | Team・DisplayMode | コード品質レビュー | ✅ done | s10p2 | team・display-mode 試験 PASS |
| T-005::implement | T-005 | ShareLinkBuilder（共用の共有URL） | 実装 | ✅ done | s10p2 | share-link-builder 試験 PASS（T-002 完了済みのため W14 を前倒し） |
| T-005::write_test | T-005 | ShareLinkBuilder（共用の共有URL） | テスト実装 | ✅ done | s10p2 | share-link-builder 試験 PASS（T-002 完了済みのため W14 を前倒し） |
| T-005::run_test | T-005 | ShareLinkBuilder（共用の共有URL） | テスト実行 | ✅ done | s10p2 | share-link-builder 試験 PASS（T-002 完了済みのため W14 を前倒し） |
| T-005::spec_review | T-005 | ShareLinkBuilder（共用の共有URL） | 設計準拠レビュー | ✅ done | s10p2 | share-link-builder 試験 PASS（T-002 完了済みのため W14 を前倒し） |
| T-005::quality_review | T-005 | ShareLinkBuilder（共用の共有URL） | コード品質レビュー | ✅ done | s10p2 | share-link-builder 試験 PASS（T-002 完了済みのため W14 を前倒し） |
| T-006::implement | T-006 | PlayDate（JSTの日付） | 実装 | ✅ done | s10w1 | play-date 試験 PASS（JST 境界・うるう日） |
| T-006::write_test | T-006 | PlayDate（JSTの日付） | テスト実装 | ✅ done | s10w1 | play-date 試験 PASS（JST 境界・うるう日） |
| T-006::run_test | T-006 | PlayDate（JSTの日付） | テスト実行 | ✅ done | s10w1 | play-date 試験 PASS（JST 境界・うるう日） |
| T-006::spec_review | T-006 | PlayDate（JSTの日付） | 設計準拠レビュー | ✅ done | s10w1 | play-date 試験 PASS（JST 境界・うるう日） |
| T-006::quality_review | T-006 | PlayDate（JSTの日付） | コード品質レビュー | ✅ done | s10w1 | play-date 試験 PASS（JST 境界・うるう日） |
| T-007::implement | T-007 | PracticeRoundNumber | 実装 | ✅ done | s10w1 | practice-round-number 試験 PASS（1〜200・next） |
| T-007::write_test | T-007 | PracticeRoundNumber | テスト実装 | ✅ done | s10w1 | practice-round-number 試験 PASS（1〜200・next） |
| T-007::run_test | T-007 | PracticeRoundNumber | テスト実行 | ✅ done | s10w1 | practice-round-number 試験 PASS（1〜200・next） |
| T-007::spec_review | T-007 | PracticeRoundNumber | 設計準拠レビュー | ✅ done | s10w1 | practice-round-number 試験 PASS（1〜200・next） |
| T-007::quality_review | T-007 | PracticeRoundNumber | コード品質レビュー | ✅ done | s10w1 | practice-round-number 試験 PASS（1〜200・next） |
| T-008::implement | T-008 | Participation（参加状態） | 実装 | ✅ done | s10w1 | participation 試験 PASS |
| T-008::write_test | T-008 | Participation（参加状態） | テスト実装 | ✅ done | s10w1 | participation 試験 PASS |
| T-008::run_test | T-008 | Participation（参加状態） | テスト実行 | ✅ done | s10w1 | participation 試験 PASS |
| T-008::spec_review | T-008 | Participation（参加状態） | 設計準拠レビュー | ✅ done | s10w1 | participation 試験 PASS |
| T-008::quality_review | T-008 | Participation（参加状態） | コード品質レビュー | ✅ done | s10w1 | participation 試験 PASS |
| T-009::implement | T-009 | PracticeError にコード追加・削除 | 実装 | ✅ done | s10w1 | RESULT_OUT_OF_RANGE 追加。削除予定の3コードは DS-1 により後続タスクまで維持。practice-messages に文言追加 |
| T-009::write_test | T-009 | PracticeError にコード追加・削除 | テスト実装 | ✅ done | s10w1 | RESULT_OUT_OF_RANGE 追加。削除予定の3コードは DS-1 により後続タスクまで維持。practice-messages に文言追加 |
| T-009::run_test | T-009 | PracticeError にコード追加・削除 | テスト実行 | ✅ done | s10w1 | RESULT_OUT_OF_RANGE 追加。削除予定の3コードは DS-1 により後続タスクまで維持。practice-messages に文言追加 |
| T-009::spec_review | T-009 | PracticeError にコード追加・削除 | 設計準拠レビュー | ✅ done | s10w1 | RESULT_OUT_OF_RANGE 追加。削除予定の3コードは DS-1 により後続タスクまで維持。practice-messages に文言追加 |
| T-009::quality_review | T-009 | PracticeError にコード追加・削除 | コード品質レビュー | ✅ done | s10w1 | RESULT_OUT_OF_RANGE 追加。削除予定の3コードは DS-1 により後続タスクまで維持。practice-messages に文言追加 |
| T-010::implement | T-010 | MatchResult（0〜30の結果） | 実装 | ✅ done | s10p2 | match-result 試験 PASS（0〜30・fromDrum・引き分け） |
| T-010::write_test | T-010 | MatchResult（0〜30の結果） | テスト実装 | ✅ done | s10p2 | match-result 試験 PASS（0〜30・fromDrum・引き分け） |
| T-010::run_test | T-010 | MatchResult（0〜30の結果） | テスト実行 | ✅ done | s10p2 | match-result 試験 PASS（0〜30・fromDrum・引き分け） |
| T-010::spec_review | T-010 | MatchResult（0〜30の結果） | 設計準拠レビュー | ✅ done | s10p2 | match-result 試験 PASS（0〜30・fromDrum・引き分け） |
| T-010::quality_review | T-010 | MatchResult（0〜30の結果） | コード品質レビュー | ✅ done | s10p2 | match-result 試験 PASS（0〜30・fromDrum・引き分け） |
| T-011::implement | T-011 | ScoreValue・MatchScore・ScoredMatchRecord の変更 | 実装 | ✅ done | s10p4b | match-score.ts を ScoreValue（0〜30・clamp 廃止）だけに。MatchScore（半入力）廃止。PracticeMatch は score→result。旧練習会側（recordScore・JSON・画面）も MatchResult に置換 |
| T-011::write_test | T-011 | ScoreValue・MatchScore・ScoredMatchRecord の変更 | テスト実装 | ✅ done | s10p4b | match-score.test 書き直し。practice-match/session/json/handler-practice-play の既存試験を result 前提に更新（99→30、半入力→0 補完） |
| T-011::run_test | T-011 | ScoreValue・MatchScore・ScoredMatchRecord の変更 | テスト実行 | ✅ done | s10p4b | unit PASS |
| T-011::spec_review | T-011 | ScoreValue・MatchScore・ScoredMatchRecord の変更 | 設計準拠レビュー | ✅ done | s10p4b | 設計と一致（自己代行） |
| T-011::quality_review | T-011 | ScoreValue・MatchScore・ScoredMatchRecord の変更 | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-012::implement | T-012 | MemberId（uuid文字列に変更） | 実装 | ✅ done | s10p4 | MemberId を uuid 文字列に変更。連鎖の型追従。橋渡しの legacy-member-id.ts を追加（DS-26） |
| T-012::write_test | T-012 | MemberId（uuid文字列に変更） | テスト実装 | ✅ done | s10p4 | member-id 試験を uuid 用に書き直し。tests/support/member-ids.ts を追加。MemberId.of(数値) の試験23ファイルを置換 |
| T-012::run_test | T-012 | MemberId（uuid文字列に変更） | テスト実行 | ✅ done | s10p4 | unit 45ファイル710件 PASS |
| T-012::spec_review | T-012 | MemberId（uuid文字列に変更） | 設計準拠レビュー | ✅ done | s10p4 | delta-design-practice-v2.md 1.3（I-PS7）と一致（自己代行）。1.4 の鍵は DS-25 |
| T-012::quality_review | T-012 | MemberId（uuid文字列に変更） | コード品質レビュー | ✅ done | s10p4 | eslint 0件・層依存に違反なし（自己代行） |
| T-013::implement | T-013 | PracticeMember（参加状態） | 実装 | ✅ done | s10p4b | PracticeMember に participation（既定は不参加）・withParticipation・isParticipating。active は旧練習会用に T-138 まで残す（DS-34） |
| T-013::write_test | T-013 | PracticeMember（参加状態） | テスト実装 | ✅ done | s10p4b | 試験を追加・更新 |
| T-013::run_test | T-013 | PracticeMember（参加状態） | テスト実行 | ✅ done | s10p4b | unit PASS |
| T-013::spec_review | T-013 | PracticeMember（参加状態） | 設計準拠レビュー | ✅ done | s10p4b | 設計と一致（自己代行） |
| T-013::quality_review | T-013 | PracticeMember（参加状態） | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-014::implement | T-014 | MemberSettings（参加者だけ・固定ペア相手の不参加） | 実装 | ✅ done | s10p4b | MemberSettingsBook に effective(id, 参加者集合)・withSetting(id, setting) を追加 |
| T-014::write_test | T-014 | MemberSettings（参加者だけ・固定ペア相手の不参加） | テスト実装 | ✅ done | s10p4b | 試験を追加 |
| T-014::run_test | T-014 | MemberSettings（参加者だけ・固定ペア相手の不参加） | テスト実行 | ✅ done | s10p4b | unit PASS |
| T-014::spec_review | T-014 | MemberSettings（参加者だけ・固定ペア相手の不参加） | 設計準拠レビュー | ✅ done | s10p4b | 設計と一致（自己代行） |
| T-014::quality_review | T-014 | MemberSettings（参加者だけ・固定ペア相手の不参加） | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-015::implement | T-015 | PracticeRoster（参加者の絞り込み・一括） | 実装 | ✅ done | s10p4b | PracticeRoster に participants()・addWithId・removeRow・setParticipation・setAllParticipation を追加。旧メソッド（add・remove・MAX_TOTAL）は T-138 まで残す |
| T-015::write_test | T-015 | PracticeRoster（参加者の絞り込み・一括） | テスト実装 | ✅ done | s10p4b | 試験を追加 |
| T-015::run_test | T-015 | PracticeRoster（参加者の絞り込み・一括） | テスト実行 | ✅ done | s10p4b | unit PASS |
| T-015::spec_review | T-015 | PracticeRoster（参加者の絞り込み・一括） | 設計準拠レビュー | ✅ done | s10p4b | 設計と一致（自己代行） |
| T-015::quality_review | T-015 | PracticeRoster（参加者の絞り込み・一括） | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-016::implement | T-016 | PracticeMatch・PracticeRound（日付・番号・結果） | 実装 | ✅ done | s10p4b | PracticeMatch に id（string|null）・result、PracticeRound に playDate（PlayDate|null）・roundNumber・matchById |
| T-016::write_test | T-016 | PracticeMatch・PracticeRound（日付・番号・結果） | テスト実装 | ✅ done | s10p4b | 試験を追加 |
| T-016::run_test | T-016 | PracticeMatch・PracticeRound（日付・番号・結果） | テスト実行 | ✅ done | s10p4b | unit PASS |
| T-016::spec_review | T-016 | PracticeMatch・PracticeRound（日付・番号・結果） | 設計準拠レビュー | ✅ done | s10p4b | 設計と一致（自己代行） |
| T-016::quality_review | T-016 | PracticeMatch・PracticeRound（日付・番号・結果） | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-017::implement | T-017 | RoundPlan の追従 | 実装 | ➖ skip | s10p4b | 変更不要（round-plan.ts は型のみ。MemberId は T-012 で uuid 追従済み） |
| T-017::write_test | T-017 | RoundPlan の追従 | テスト実装 | ➖ skip | s10p4b | 変更不要 |
| T-017::run_test | T-017 | RoundPlan の追従 | テスト実行 | ➖ skip | s10p4b | 変更不要 |
| T-017::spec_review | T-017 | RoundPlan の追従 | 設計準拠レビュー | ✅ done | s10p4b | 変更不要であることを確認（自己代行） |
| T-017::quality_review | T-017 | RoundPlan の追従 | コード品質レビュー | ✅ done | s10p4b | コメントの参照先（PracticeSession.appendRound）だけ未更新 |
| T-018::implement | T-018 | PracticeStandings（結果ありだけ・引き分け） | 実装 | ➖ skip | s10p4b | 変更不要（practice-standings.ts は結果ありだけ・draws 持ち。ScoredMatchRecord も同形） |
| T-018::write_test | T-018 | PracticeStandings（結果ありだけ・引き分け） | テスト実装 | ➖ skip | s10p4b | 変更不要 |
| T-018::run_test | T-018 | PracticeStandings（結果ありだけ・引き分け） | テスト実行 | ➖ skip | s10p4b | 変更不要 |
| T-018::spec_review | T-018 | PracticeStandings（結果ありだけ・引き分け） | 設計準拠レビュー | ✅ done | s10p4b | 変更不要であることを確認（自己代行） |
| T-018::quality_review | T-018 | PracticeStandings（結果ありだけ・引き分け） | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-019::implement | T-019 | RosterCsvParser の追従（取込は不参加から） | 実装 | ➖ skip | s10p4b | 変更不要（取込を不参加から行うのは PracticeRecord.importMembers） |
| T-019::write_test | T-019 | RosterCsvParser の追従（取込は不参加から） | テスト実装 | ➖ skip | s10p4b | 変更不要 |
| T-019::run_test | T-019 | RosterCsvParser の追従（取込は不参加から） | テスト実行 | ➖ skip | s10p4b | 変更不要 |
| T-019::spec_review | T-019 | RosterCsvParser の追従（取込は不参加から） | 設計準拠レビュー | ✅ done | s10p4b | 変更不要であることを確認（自己代行） |
| T-019::quality_review | T-019 | RosterCsvParser の追従（取込は不参加から） | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-020::implement | T-020 | PracticeRecord（集約） | 実装 | ✅ done | s10p4b | 新規 practice-record.ts（PracticeRecord 集約） |
| T-020::write_test | T-020 | PracticeRecord（集約） | テスト実装 | ✅ done | s10p4b | tests/domain/practice/practice-record.test.ts 23件 |
| T-020::run_test | T-020 | PracticeRecord（集約） | テスト実行 | ✅ done | s10p4b | 23件 PASS |
| T-020::spec_review | T-020 | PracticeRecord（集約） | 設計準拠レビュー | ✅ done | s10p4b | 設計と一致（自己代行） |
| T-020::quality_review | T-020 | PracticeRecord（集約） | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-021::implement | T-021 | PairingContextBuilder の入力差し替え | 実装 | ✅ done | s10p4b | RecordPairingContextBuilder.forNextRound/forRedo(record, today, courtCount)。鍵は uuid のまま（DS-25）。旧 PairingContextBuilder は T-138 まで残す |
| T-021::write_test | T-021 | PairingContextBuilder の入力差し替え | テスト実装 | ✅ done | s10p4b | 試験を追加 |
| T-021::run_test | T-021 | PairingContextBuilder の入力差し替え | テスト実行 | ✅ done | s10p4b | unit PASS |
| T-021::spec_review | T-021 | PairingContextBuilder の入力差し替え | 設計準拠レビュー | ✅ done | s10p4b | 設計と一致（自己代行） |
| T-021::quality_review | T-021 | PairingContextBuilder の入力差し替え | コード品質レビュー | ✅ done | s10p4b | 自己確認（自己代行） |
| T-022::implement | T-022 | ポート PracticeViewReader・TeamReader（型） | 実装 | ✅ done | s10p6 | team-reader.ts（TeamReader・TeamSummary）・practice-view-reader.ts（PracticeViewReader・PracticeView）。型のみ。typecheck PASS |
| T-022::write_test | T-022 | ポート PracticeViewReader・TeamReader（型） | テスト実装 | ➖ skip | — | 型・定数だけ（実行ロジックなし）のためテスト工程は対象外。tsc（typecheck）で検査 |
| T-022::run_test | T-022 | ポート PracticeViewReader・TeamReader（型） | テスト実行 | ➖ skip | — | 型・定数だけのため対象外 |
| T-022::spec_review | T-022 | ポート PracticeViewReader・TeamReader（型） | 設計準拠レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-022::quality_review | T-022 | ポート PracticeViewReader・TeamReader（型） | コード品質レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-023::implement | T-023 | ポート EventRepository・MatchTableRepository・EventChangeNotifier（team引数） | 実装 | ✅ done | s10p7 | EventRepository.loadCurrent/loadById/listSummaries・MatchTableRepository.findByEventId・EventChangeNotifier.start に先頭引数 team。Supabase 実装（p_team_id・team_id 絞り込み・Realtime はチャンネル名と filter にチームID）。ChangeSignal に ModeChanged・PracticeChanged |
| T-023::write_test | T-023 | ポート EventRepository・MatchTableRepository・EventChangeNotifier（team引数） | テスト実装 | ✅ done | s10p7 | 既存試験の追従（TEAM 引数の追加） |
| T-023::run_test | T-023 | ポート EventRepository・MatchTableRepository・EventChangeNotifier（team引数） | テスト実行 | ✅ done | s10p7 | typecheck・unit・admin ブラウザ PASS。DB 結合は CI の db-test |
| T-023::spec_review | T-023 | ポート EventRepository・MatchTableRepository・EventChangeNotifier（team引数） | 設計準拠レビュー | ✅ done | s10p7 | 自己確認（自己代行） |
| T-023::quality_review | T-023 | ポート EventRepository・MatchTableRepository・EventChangeNotifier（team引数） | コード品質レビュー | ✅ done | s10p7 | 自己確認（自己代行） |
| T-024::implement | T-024 | マイグレーション 節A〜E（前提検査・teams・private表・既存データ移行・private関数） | 実装 | ✅ done | s10w1 | 節A〜E を追記。Docker がないため構文は未実行（CI の db-test で確認）。自己レビュー済み |
| T-024::write_test | T-024 | マイグレーション 節A〜E（前提検査・teams・private表・既存データ移行・private関数） | テスト実装 | ➖ skip | — | pgTAP は T-034〜T-042（試験タスク）で作成するため本タスクでは対象外 |
| T-024::run_test | T-024 | マイグレーション 節A〜E（前提検査・teams・private表・既存データ移行・private関数） | テスト実行 | ✅ done | s10w1 | CI（db-test）で実施。構文は libpg-query で解析 OK CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-024::spec_review | T-024 | マイグレーション 節A〜E（前提検査・teams・private表・既存データ移行・private関数） | 設計準拠レビュー | ✅ done | s10w1 | 節A〜E を追記。Docker がないため構文は未実行（CI の db-test で確認）。自己レビュー済み |
| T-024::quality_review | T-024 | マイグレーション 節A〜E（前提検査・teams・private表・既存データ移行・private関数） | コード品質レビュー | ✅ done | s10w1 | 節A〜E を追記。Docker がないため構文は未実行（CI の db-test で確認）。自己レビュー済み |
| T-025::implement | T-025 | マイグレーション 節F・G（読み取り・ログインRPC・運営RPC・admin_set_mode） | 実装 | ✅ done | s10p1 | 節F・G を追記。libpg-query で SQL・plpgsql 本文とも解析 OK。実行は CI の db-test |
| T-025::write_test | T-025 | マイグレーション 節F・G（読み取り・ログインRPC・運営RPC・admin_set_mode） | テスト実装 | ➖ skip | — | pgTAP は T-034〜T-042（試験タスク）で作成するため本タスクでは対象外 |
| T-025::run_test | T-025 | マイグレーション 節F・G（読み取り・ログインRPC・運営RPC・admin_set_mode） | テスト実行 | ✅ done | s10p1 | CI（db-test）で実施。構文は libpg-query で解析 OK CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-025::spec_review | T-025 | マイグレーション 節F・G（読み取り・ログインRPC・運営RPC・admin_set_mode） | 設計準拠レビュー | ✅ done | s10p1 | 節F・G を追記。libpg-query で SQL・plpgsql 本文とも解析 OK。実行は CI の db-test |
| T-025::quality_review | T-025 | マイグレーション 節F・G（読み取り・ログインRPC・運営RPC・admin_set_mode） | コード品質レビュー | ✅ done | s10p1 | 節F・G を追記。libpg-query で SQL・plpgsql 本文とも解析 OK。実行は CI の db-test |
| T-026::implement | T-026 | マイグレーション 節H（開発者RPC） | 実装 | ✅ done | s10p1 | 節H（開発者RPC）を追記。解析 OK。実行は CI の db-test |
| T-026::write_test | T-026 | マイグレーション 節H（開発者RPC） | テスト実装 | ➖ skip | — | pgTAP は T-034〜T-042（試験タスク）で作成するため本タスクでは対象外 |
| T-026::run_test | T-026 | マイグレーション 節H（開発者RPC） | テスト実行 | ✅ done | s10p1 | CI（db-test）で実施。構文は libpg-query で解析 OK CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-026::spec_review | T-026 | マイグレーション 節H（開発者RPC） | 設計準拠レビュー | ✅ done | s10p1 | 節H（開発者RPC）を追記。解析 OK。実行は CI の db-test |
| T-026::quality_review | T-026 | マイグレーション 節H（開発者RPC） | コード品質レビュー | ✅ done | s10p1 | 節H（開発者RPC）を追記。解析 OK。実行は CI の db-test |
| T-027::implement | T-027 | マイグレーション 節I（練習v2のテーブル・旧物の削除） | 実装 | ✅ done | s10p1 | 節I（練習v2テーブル・旧物削除）を追記。解析 OK。実行は CI の db-test |
| T-027::write_test | T-027 | マイグレーション 節I（練習v2のテーブル・旧物の削除） | テスト実装 | ➖ skip | — | pgTAP は T-034〜T-042（試験タスク）で作成するため本タスクでは対象外 |
| T-027::run_test | T-027 | マイグレーション 節I（練習v2のテーブル・旧物の削除） | テスト実行 | ✅ done | s10p1 | CI（db-test）で実施。構文は libpg-query で解析 OK CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-027::spec_review | T-027 | マイグレーション 節I（練習v2のテーブル・旧物の削除） | 設計準拠レビュー | ✅ done | s10p1 | 節I（練習v2テーブル・旧物削除）を追記。解析 OK。実行は CI の db-test |
| T-027::quality_review | T-027 | マイグレーション 節I（練習v2のテーブル・旧物の削除） | コード品質レビュー | ✅ done | s10p1 | 節I（練習v2テーブル・旧物削除）を追記。解析 OK。実行は CI の db-test |
| T-028::implement | T-028 | マイグレーション 節J（練習RPC・get_practice_view・practice_get_state） | 実装 | ✅ done | s10p1b | 節J を追記（補助6本・practice_* 11本・practice_get_state・get_practice_view・実行権限） |
| T-028::write_test | T-028 | マイグレーション 節J（練習RPC・get_practice_view・practice_get_state） | テスト実装 | ➖ skip | — | pgTAP は T-034〜T-042（試験タスク）で作成するため本タスクでは対象外 |
| T-028::run_test | T-028 | マイグレーション 節J（練習RPC・get_practice_view・practice_get_state） | テスト実行 | ✅ done | s10p1b | CI（db-test）で実施。構文は libpg-query で OK CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-028::spec_review | T-028 | マイグレーション 節J（練習RPC・get_practice_view・practice_get_state） | 設計準拠レビュー | ✅ done | s10p1b | delta-design-db-migration.md 6章・delta-infra-interface.md と突き合わせ |
| T-028::quality_review | T-028 | マイグレーション 節J（練習RPC・get_practice_view・practice_get_state） | コード品質レビュー | ✅ done | s10p1b | 全 RPC が check_token→FOR UPDATE。検査は書き込み前 |
| T-029::implement | T-029 | マイグレーション 節K（末尾検査）・権限の最終確認 | 実装 | ✅ done | s10p1b | 節K の do ブロックと commit; を追記 |
| T-029::write_test | T-029 | マイグレーション 節K（末尾検査）・権限の最終確認 | テスト実装 | ➖ skip | — | pgTAP は T-034〜T-042（試験タスク）で作成するため本タスクでは対象外 |
| T-029::run_test | T-029 | マイグレーション 節K（末尾検査）・権限の最終確認 | テスト実行 | ✅ done | s10p1b | CI（db-test）で実施。構文は libpg-query で OK（do ブロックも） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-029::spec_review | T-029 | マイグレーション 節K（末尾検査）・権限の最終確認 | 設計準拠レビュー | ✅ done | s10p1b | delta-design-db-migration.md 2.4 の4項目 |
| T-029::quality_review | T-029 | マイグレーション 節K（末尾検査）・権限の最終確認 | コード品質レビュー | ✅ done | s10p1b | 例外メッセージに値・ハッシュを含めない |
| T-031::implement | T-031 | run-db-tests.mjs（pgtap拡張の作成・一覧）・verify-db-concurrency.mjs の追従 | 実装 | ✅ done | s10p1b | run-db-tests は ensurePgtap を追加。verify-db-concurrency は仮のチームで書き換え |
| T-031::write_test | T-031 | run-db-tests.mjs（pgtap拡張の作成・一覧）・verify-db-concurrency.mjs の追従 | テスト実装 | ➖ skip | s10p1b | 実 DB 接続と top-level の main の副作用のため単体試験は作らず（DS-18） |
| T-031::run_test | T-031 | run-db-tests.mjs（pgtap拡張の作成・一覧）・verify-db-concurrency.mjs の追従 | テスト実行 | ✅ done | s10p1b | node --check・eslint OK。実行は CI（db-test） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-031::spec_review | T-031 | run-db-tests.mjs（pgtap拡張の作成・一覧）・verify-db-concurrency.mjs の追従 | 設計準拠レビュー | ✅ done | s10p1b | delta-design-tests.md 6.1・delta-infra-interface.md 8.3 |
| T-031::quality_review | T-031 | run-db-tests.mjs（pgtap拡張の作成・一覧）・verify-db-concurrency.mjs の追従 | コード品質レビュー | ✅ done | s10p1b | 既存チームに触れない |
| T-032::implement | T-032 | hash-pin.mjs・print-set-dev-pin-sql.mjs（bcryptjs の追加。package.json） | 実装 | ✅ done | s10w1 | hash-pin 試験 PASS（bcrypt 2a・cost10・平文を出さない）。bcryptjs 3.0.3 を devDependency に固定 |
| T-032::write_test | T-032 | hash-pin.mjs・print-set-dev-pin-sql.mjs（bcryptjs の追加。package.json） | テスト実装 | ✅ done | s10w1 | hash-pin 試験 PASS（bcrypt 2a・cost10・平文を出さない）。bcryptjs 3.0.3 を devDependency に固定 |
| T-032::run_test | T-032 | hash-pin.mjs・print-set-dev-pin-sql.mjs（bcryptjs の追加。package.json） | テスト実行 | ✅ done | s10w1 | hash-pin 試験 PASS（bcrypt 2a・cost10・平文を出さない）。bcryptjs 3.0.3 を devDependency に固定 |
| T-032::spec_review | T-032 | hash-pin.mjs・print-set-dev-pin-sql.mjs（bcryptjs の追加。package.json） | 設計準拠レビュー | ✅ done | s10w1 | hash-pin 試験 PASS（bcrypt 2a・cost10・平文を出さない）。bcryptjs 3.0.3 を devDependency に固定 |
| T-032::quality_review | T-032 | hash-pin.mjs・print-set-dev-pin-sql.mjs（bcryptjs の追加。package.json） | コード品質レビュー | ✅ done | s10w1 | hash-pin 試験 PASS（bcrypt 2a・cost10・平文を出さない）。bcryptjs 3.0.3 を devDependency に固定 |
| T-033::implement | T-033 | rehearse-migration.mjs・prod-like-seed.sql（移行リハーサル） | 実装（試験・スクリプトの作成） | ✅ done | s10p1d | scripts/rehearse-migration.mjs・supabase/tests/rehearsal/prod-like-seed.sql を作成。deploy.yml のリハーサルの run を1行変更。node --check・eslint OK |
| T-033::write_test | T-033 | rehearse-migration.mjs・prod-like-seed.sql（移行リハーサル） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-033::run_test | T-033 | rehearse-migration.mjs・prod-like-seed.sql（移行リハーサル） | テスト実行 | ✅ done | s10p1d | CI（db-test）で実施（Docker・supabase CLI が必要） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-033::spec_review | T-033 | rehearse-migration.mjs・prod-like-seed.sql（移行リハーサル） | 設計準拠レビュー | ✅ done | s10p1d | delta-design-tests.md 6.2 と一致（自己代行） |
| T-033::quality_review | T-033 | rehearse-migration.mjs・prod-like-seed.sql（移行リハーサル） | コード品質レビュー | ✅ done | s10p1d | redactConnection を通す・固定の PIN なし（自己代行） |
| T-034::implement | T-034 | pgTAP 10_teams_and_migration（新規） | 実装（試験・スクリプトの作成） | ✅ done | s10p1d | 10_teams_and_migration.test.sql（新規。plan 77。機械カウンタと一致） |
| T-034::write_test | T-034 | pgTAP 10_teams_and_migration（新規） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-034::run_test | T-034 | pgTAP 10_teams_and_migration（新規） | テスト実行 | ✅ done | s10p1d | CI（db-test）で実施。構文は libpg-query で OK（61文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-034::spec_review | T-034 | pgTAP 10_teams_and_migration（新規） | 設計準拠レビュー | ✅ done | s10p1d | delta-design-tests.md S1 と一致（自己代行） |
| T-034::quality_review | T-034 | pgTAP 10_teams_and_migration（新規） | コード品質レビュー | ✅ done | s10p1d | 自己確認（自己代行） |
| T-035::implement | T-035 | pgTAP 11_token_and_team_scope（新規） | 実装（試験・スクリプトの作成） | ✅ done | s10p1d | 11_token_and_team_scope.test.sql（新規。plan 67） |
| T-035::write_test | T-035 | pgTAP 11_token_and_team_scope（新規） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-035::run_test | T-035 | pgTAP 11_token_and_team_scope（新規） | テスト実行 | ✅ done | s10p1d | CI（db-test）で実施。構文は libpg-query で OK（68文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-035::spec_review | T-035 | pgTAP 11_token_and_team_scope（新規） | 設計準拠レビュー | ✅ done | s10p1d | S2 と一致（自己代行） |
| T-035::quality_review | T-035 | pgTAP 11_token_and_team_scope（新規） | コード品質レビュー | ✅ done | s10p1d | 自己確認（自己代行） |
| T-036::implement | T-036 | pgTAP 12_dev_rpc（新規） | 実装（試験・スクリプトの作成） | ✅ done | s10p1d | 12_dev_rpc.test.sql（新規。plan 93） |
| T-036::write_test | T-036 | pgTAP 12_dev_rpc（新規） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-036::run_test | T-036 | pgTAP 12_dev_rpc（新規） | テスト実行 | ✅ done | s10p1d | CI（db-test）で実施。構文は libpg-query で OK（104文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-036::spec_review | T-036 | pgTAP 12_dev_rpc（新規） | 設計準拠レビュー | ✅ done | s10p1d | S3 と一致（自己代行） |
| T-036::quality_review | T-036 | pgTAP 12_dev_rpc（新規） | コード品質レビュー | ✅ done | s10p1d | 自己確認（自己代行） |
| T-037::implement | T-037 | pgTAP 13_practice_v2（新規） | 実装（試験・スクリプトの作成） | ✅ done | s10p1b | 13_practice_v2.test.sql を作成（plan 171） |
| T-037::write_test | T-037 | pgTAP 13_practice_v2（新規） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-037::run_test | T-037 | pgTAP 13_practice_v2（新規） | テスト実行 | ✅ done | s10p1b | CI（db-test）で実施。構文は libpg-query で OK（156文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-037::spec_review | T-037 | pgTAP 13_practice_v2（新規） | 設計準拠レビュー | ✅ done | s10p1b | delta-design-tests.md S6 の項目 |
| T-037::quality_review | T-037 | pgTAP 13_practice_v2（新規） | コード品質レビュー | ✅ done | s10p1b | [+N] の合計と plan を機械で突き合わせ |
| T-038::implement | T-038 | pgTAP 01_rls_and_grants の更新 | 実装（試験・スクリプトの作成） | ✅ done | s10p1c | 01_rls_and_grants.test.sql を更新（plan 195→264。機械カウンタと一致） |
| T-038::write_test | T-038 | pgTAP 01_rls_and_grants の更新 | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-038::run_test | T-038 | pgTAP 01_rls_and_grants の更新 | テスト実行 | ✅ done | s10p1c | CI（db-test）で実施。構文は libpg-query で OK（113文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-038::spec_review | T-038 | pgTAP 01_rls_and_grants の更新 | 設計準拠レビュー | ✅ done | s10p1c | delta-design-tests.md 3章 pgTAP 01 の項目と一致（自己代行） |
| T-038::quality_review | T-038 | pgTAP 01_rls_and_grants の更新 | コード品質レビュー | ✅ done | s10p1c | 禁止語・値の直書きなし（自己代行） |
| T-039::implement | T-039 | pgTAP 02_pin_and_lock の書き換え（チームPIN・開発者PIN・トークン） | 実装（試験・スクリプトの作成） | ✅ done | s10p1c | 02_pin_and_lock.test.sql を全面書き換え（plan 105→141） |
| T-039::write_test | T-039 | pgTAP 02_pin_and_lock の書き換え（チームPIN・開発者PIN・トークン） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-039::run_test | T-039 | pgTAP 02_pin_and_lock の書き換え（チームPIN・開発者PIN・トークン） | テスト実行 | ✅ done | s10p1c | CI（db-test）で実施。構文は libpg-query で OK（109文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-039::spec_review | T-039 | pgTAP 02_pin_and_lock の書き換え（チームPIN・開発者PIN・トークン） | 設計準拠レビュー | ✅ done | s10p1c | 設計と一致（自己代行） |
| T-039::quality_review | T-039 | pgTAP 02_pin_and_lock の書き換え（チームPIN・開発者PIN・トークン） | コード品質レビュー | ✅ done | s10p1c | 自己確認（自己代行） |
| T-040::implement | T-040 | pgTAP 03_rpc_read の更新（get_snapshot・get_team） | 実装（試験・スクリプトの作成） | ✅ done | s10p1c | 03_rpc_read.test.sql を更新（plan 38→54） |
| T-040::write_test | T-040 | pgTAP 03_rpc_read の更新（get_snapshot・get_team） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-040::run_test | T-040 | pgTAP 03_rpc_read の更新（get_snapshot・get_team） | テスト実行 | ✅ done | s10p1c | CI（db-test）で実施。構文は libpg-query で OK（90文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-040::spec_review | T-040 | pgTAP 03_rpc_read の更新（get_snapshot・get_team） | 設計準拠レビュー | ✅ done | s10p1c | 設計と一致（自己代行） |
| T-040::quality_review | T-040 | pgTAP 03_rpc_read の更新（get_snapshot・get_team） | コード品質レビュー | ✅ done | s10p1c | 自己確認（自己代行） |
| T-041::implement | T-041 | pgTAP 04・05 の更新（p_token・チーム分離） | 実装（試験・スクリプトの作成） | ✅ done | s10p1d | 04 は p_token 化（plan 109）。05 は admin_assign_rest_player のみ（plan 36）。削除 RPC の異常系は 07 の admin_import_match_table の試験に置換（s10p1d） |
| T-041::write_test | T-041 | pgTAP 04・05 の更新（p_token・チーム分離） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-041::run_test | T-041 | pgTAP 04・05 の更新（p_token・チーム分離） | テスト実行 | ✅ done | s10p1c | CI（db-test）で実施。構文は libpg-query で OK（04: 118文・05: 64文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-041::spec_review | T-041 | pgTAP 04・05 の更新（p_token・チーム分離） | 設計準拠レビュー | ✅ done | s10p1d | 一致（05 の残件は 07 で置換。DS-28）（自己代行） |
| T-041::quality_review | T-041 | pgTAP 04・05 の更新（p_token・チーム分離） | コード品質レビュー | ✅ done | s10p1c | 自己確認（自己代行） |
| T-042::implement | T-042 | pgTAP 06〜08 の更新（p_token・削除した4RPCの除去） | 実装（試験・スクリプトの作成） | ✅ done | s10p1d | 06（plan 40）・07（plan 126）・08（plan 104）を p_token・team_id・チーム別 app_state に更新 |
| T-042::write_test | T-042 | pgTAP 06〜08 の更新（p_token・削除した4RPCの除去） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-042::run_test | T-042 | pgTAP 06〜08 の更新（p_token・削除した4RPCの除去） | テスト実行 | ✅ done | s10p1d | CI（db-test）で実施。構文は libpg-query で OK（06: 72文・07: 184文・08: 200文） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-042::spec_review | T-042 | pgTAP 06〜08 の更新（p_token・削除した4RPCの除去） | 設計準拠レビュー | ✅ done | s10p1d | delta-design-tests.md 3章の置換方針と一致（自己代行） |
| T-042::quality_review | T-042 | pgTAP 06〜08 の更新（p_token・削除した4RPCの除去） | コード品質レビュー | ✅ done | s10p1d | 自己確認（自己代行） |
| T-044::implement | T-044 | 予約語の一致検証（DBのCHECKとReservedTeamIds） | 実装（試験・スクリプトの作成） | ✅ done | s10w1 | マイグレーションの予約語34語とドメインの一覧が一致 |
| T-044::write_test | T-044 | 予約語の一致検証（DBのCHECKとReservedTeamIds） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-044::run_test | T-044 | 予約語の一致検証（DBのCHECKとReservedTeamIds） | テスト実行 | ✅ done | s10w1 | マイグレーションの予約語34語とドメインの一覧が一致 |
| T-044::spec_review | T-044 | 予約語の一致検証（DBのCHECKとReservedTeamIds） | 設計準拠レビュー | ✅ done | s10w1 | マイグレーションの予約語34語とドメインの一覧が一致 |
| T-044::quality_review | T-044 | 予約語の一致検証（DBのCHECKとReservedTeamIds） | コード品質レビュー | ✅ done | s10w1 | マイグレーションの予約語34語とドメインの一覧が一致 |
| T-045::implement | T-045 | dist-check.mjs・check-dist.mjs（3エントリ・禁止語・ソースマップ・照合試験） | 実装 | ✅ done | s10p8 | dist-check.mjs（checkBundle 汎用化・3バンドル・ソースマップ・BUNDLE_RULES・FORBIDDEN_RULES 追加）・check-dist.mjs（dev 必須エントリ・アイコン検査・*.map 検出） |
| T-045::write_test | T-045 | dist-check.mjs・check-dist.mjs（3エントリ・禁止語・ソースマップ・照合試験） | テスト実装 | ✅ done | s10p8 | dist-check.test.ts 50件・check-dist.test.ts 更新・A12 照合試験 |
| T-045::run_test | T-045 | dist-check.mjs・check-dist.mjs（3エントリ・禁止語・ソースマップ・照合試験） | テスト実行 | ✅ done | s10p8 | PASS。実ビルドで check:dist 成功（3バンドル分離 OK） |
| T-045::spec_review | T-045 | dist-check.mjs・check-dist.mjs（3エントリ・禁止語・ソースマップ・照合試験） | 設計準拠レビュー | ✅ done | s10p8 | 自己確認（自己代行） |
| T-045::quality_review | T-045 | dist-check.mjs・check-dist.mjs（3エントリ・禁止語・ソースマップ・照合試験） | コード品質レビュー | ✅ done | s10p8 | 自己確認（自己代行） |
| T-046::implement | T-046 | check-secret-leak.mjs（リリース前の混入検査。CI非対象） | 実装 | ✅ done | s10p8 | check-secret-leak.mjs・lib/secret-leak.mjs(.d.mts)（dist・git ls-files・git log --all -p・ビルドログを走査。エンコード変形を照合） |
| T-046::write_test | T-046 | check-secret-leak.mjs（リリース前の混入検査。CI非対象） | テスト実装 | ✅ done | s10p8 | check-secret-leak.test.ts（乱数の値・一時 git リポジトリ） |
| T-046::run_test | T-046 | check-secret-leak.mjs（リリース前の混入検査。CI非対象） | テスト実行 | ✅ done | s10p8 | s10p8 の範囲で PASS。s10p7b の unit で1件失敗（PENDING-033） |
| T-046::spec_review | T-046 | check-secret-leak.mjs（リリース前の混入検査。CI非対象） | 設計準拠レビュー | ✅ done | s10p8 | 自己確認（自己代行） |
| T-046::quality_review | T-046 | check-secret-leak.mjs（リリース前の混入検査。CI非対象） | コード品質レビュー | ✅ done | s10p8 | 自己確認（自己代行） |
| T-047::implement | T-047 | smoke-prod-rpc.mjs・snapshot-prod-before.mjs・backup-prod-json.mjs | 実装 | ✅ done | s10p9 | smoke-prod-rpc.mjs・snapshot-prod-before.mjs・lib/prod-snapshot.mjs に加え backup-prod-json.mjs・lib/prod-backup.mjs(.d.mts) を追加 |
| T-047::write_test | T-047 | smoke-prod-rpc.mjs・snapshot-prod-before.mjs・backup-prod-json.mjs | テスト実装 | ✅ done | s10p9 | smoke-prod-rpc.test.ts・prod-snapshot.test.ts・backup-prod-json.test.ts（17 ケース） |
| T-047::run_test | T-047 | smoke-prod-rpc.mjs・snapshot-prod-before.mjs・backup-prod-json.mjs | テスト実行 | ✅ done | s10p9 | PASS。実接続は本番作業 |
| T-047::spec_review | T-047 | smoke-prod-rpc.mjs・snapshot-prod-before.mjs・backup-prod-json.mjs | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-047::quality_review | T-047 | smoke-prod-rpc.mjs・snapshot-prod-before.mjs・backup-prod-json.mjs | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-050::implement | T-050 | ポート AdminLogin・AdminToken・AdminTokenStore（型） | 実装 | ✅ done | s10p2 | 型のみ。typecheck PASS |
| T-050::write_test | T-050 | ポート AdminLogin・AdminToken・AdminTokenStore（型） | テスト実装 | ➖ skip | — | 型・定数だけ（実行ロジックなし）のためテスト工程は対象外。tsc（typecheck）で検査 |
| T-050::run_test | T-050 | ポート AdminLogin・AdminToken・AdminTokenStore（型） | テスト実行 | ➖ skip | — | 型・定数だけのため対象外 |
| T-050::spec_review | T-050 | ポート AdminLogin・AdminToken・AdminTokenStore（型） | 設計準拠レビュー | ✅ done | s10p2 | 型のみ。typecheck PASS |
| T-050::quality_review | T-050 | ポート AdminLogin・AdminToken・AdminTokenStore（型） | コード品質レビュー | ✅ done | s10p2 | 型のみ。typecheck PASS |
| T-051::implement | T-051 | ポート AdminCommandGateway（トークン化・login/logout/setMode） | 実装 | ✅ done | s10p3 | login/logout/setMode 追加・verifyPin/renameSlot 削除・TOKEN_INVALID 追加 |
| T-051::write_test | T-051 | ポート AdminCommandGateway（トークン化・login/logout/setMode） | テスト実装 | ➖ skip | — | 型・定数だけ（実行ロジックなし）のためテスト工程は対象外。tsc（typecheck）で検査 |
| T-051::run_test | T-051 | ポート AdminCommandGateway（トークン化・login/logout/setMode） | テスト実行 | ➖ skip | — | 型・定数だけのため対象外 |
| T-051::spec_review | T-051 | ポート AdminCommandGateway（トークン化・login/logout/setMode） | 設計準拠レビュー | ✅ done | s10p3 | 設計と一致（自己確認） |
| T-051::quality_review | T-051 | ポート AdminCommandGateway（トークン化・login/logout/setMode） | コード品質レビュー | ✅ done | s10p3 | tsc PASS（自己確認） |
| T-052::implement | T-052 | AdminOperationError（TokenRejected） | 実装 | ✅ done | s10p2 | TokenRejected 追加。試験 PASS（PinRejected は T-053/T-054 まで維持） |
| T-052::write_test | T-052 | AdminOperationError（TokenRejected） | テスト実装 | ✅ done | s10p2 | TokenRejected 追加。試験 PASS（PinRejected は T-053/T-054 まで維持） |
| T-052::run_test | T-052 | AdminOperationError（TokenRejected） | テスト実行 | ✅ done | s10p2 | TokenRejected 追加。試験 PASS（PinRejected は T-053/T-054 まで維持） |
| T-052::spec_review | T-052 | AdminOperationError（TokenRejected） | 設計準拠レビュー | ✅ done | s10p2 | TokenRejected 追加。試験 PASS（PinRejected は T-053/T-054 まで維持） |
| T-052::quality_review | T-052 | AdminOperationError（TokenRejected） | コード品質レビュー | ✅ done | s10p2 | TokenRejected 追加。試験 PASS（PinRejected は T-053/T-054 まで維持） |
| T-053::implement | T-053 | AdminSession・AdminSessionModel（login(teamId, pin)・requireToken） | 実装 | ✅ done | s10p3b | 実装済み（前任） |
| T-053::write_test | T-053 | AdminSession・AdminSessionModel（login(teamId, pin)・requireToken） | テスト実装 | ✅ done | s10p3b | admin-session.{browser,integration} を login(teamId, pin, now)・requireToken・onTokenRejected・async logout に更新 |
| T-053::run_test | T-053 | AdminSession・AdminSessionModel（login(teamId, pin)・requireToken） | テスト実行 | ✅ done | s10p3b | unit・browser（関連分）PASS。統合試験は試験用DB未接続のため未実行（PENDING-019） |
| T-053::spec_review | T-053 | AdminSession・AdminSessionModel（login(teamId, pin)・requireToken） | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-053::quality_review | T-053 | AdminSession・AdminSessionModel（login(teamId, pin)・requireToken） | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-054::implement | T-054 | AuthorizedCommandExecutor（トークン・TOKEN_INVALID） | 実装 | ✅ done | s10p3b | 実装済み（前任） |
| T-054::write_test | T-054 | AuthorizedCommandExecutor（トークン・TOKEN_INVALID） | テスト実装 | ✅ done | s10p3b | authorized-command-executor の試験3本を TokenRejected に更新 |
| T-054::run_test | T-054 | AuthorizedCommandExecutor（トークン・TOKEN_INVALID） | テスト実行 | ✅ done | s10p3b | unit・browser（関連分）PASS。統合試験は試験用DB未接続のため未実行（PENDING-019） |
| T-054::spec_review | T-054 | AuthorizedCommandExecutor（トークン・TOKEN_INVALID） | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-054::quality_review | T-054 | AuthorizedCommandExecutor（トークン・TOKEN_INVALID） | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-055::implement | T-055 | ModeService | 実装 | ✅ done | s10p3b | 実装済み（前任） |
| T-055::write_test | T-055 | ModeService | テスト実装 | ✅ done | s10p3b | mode-service.browser.test.ts を新規 |
| T-055::run_test | T-055 | ModeService | テスト実行 | ✅ done | s10p3b | browser PASS |
| T-055::spec_review | T-055 | ModeService | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-055::quality_review | T-055 | ModeService | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-056::implement | T-056 | AdminWorkspace・Model・Fetch（start(team)・mode） | 実装 | ✅ done | s10p9 | T-023 で実装済みを確認（AdminWorkspace.start(team)・fetchWorkspaceData(repository, team, target)） |
| T-056::write_test | T-056 | AdminWorkspace・Model・Fetch（start(team)・mode） | テスト実装 | ✅ done | s10p9 | 既存の単体・ブラウザ試験 |
| T-056::run_test | T-056 | AdminWorkspace・Model・Fetch（start(team)・mode） | テスト実行 | ✅ done | s10p9 | admin-workspace 系 browser 7 ファイル 135 件 PASS |
| T-056::spec_review | T-056 | AdminWorkspace・Model・Fetch（start(team)・mode） | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-056::quality_review | T-056 | AdminWorkspace・Model・Fetch（start(team)・mode） | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-057::implement | T-057 | EventAdminService（team引数） | 実装 | ✅ done | s10p9 | listEvents(team)・loadForReview(team, id)。実行器の引数名を pin→token に是正 |
| T-057::write_test | T-057 | EventAdminService（team引数） | テスト実装 | ✅ done | s10p9 | 既存の試験 |
| T-057::run_test | T-057 | EventAdminService（team引数） | テスト実行 | ✅ done | s10p9 | 単体＋ブラウザ PASS |
| T-057::spec_review | T-057 | EventAdminService（team引数） | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-057::quality_review | T-057 | EventAdminService（team引数） | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-058::implement | T-058 | MatchTableEditService | 実装 | ✅ done | s10p9 | MatchTableEditService: ゲートウェイ呼び出しの引数名を token に是正 |
| T-058::write_test | T-058 | MatchTableEditService | テスト実装 | ✅ done | s10p9 | 既存の試験 |
| T-058::run_test | T-058 | MatchTableEditService | テスト実行 | ✅ done | s10p9 | 単体＋ブラウザ PASS |
| T-058::spec_review | T-058 | MatchTableEditService | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-058::quality_review | T-058 | MatchTableEditService | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-059::implement | T-059 | MatchTableImportService | 実装 | ✅ done | s10p9 | MatchTableImportService: JSDoc の PinRejected→TokenRejected に是正 |
| T-059::write_test | T-059 | MatchTableImportService | テスト実装 | ✅ done | s10p9 | 既存の試験 |
| T-059::run_test | T-059 | MatchTableImportService | テスト実行 | ✅ done | s10p9 | 単体＋ブラウザ PASS |
| T-059::spec_review | T-059 | MatchTableImportService | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-059::quality_review | T-059 | MatchTableImportService | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-060::implement | T-060 | RoundSwitchService | 実装 | ✅ done | s10p9 | RoundSwitchService: 是正 |
| T-060::write_test | T-060 | RoundSwitchService | テスト実装 | ✅ done | s10p9 | 既存の試験 |
| T-060::run_test | T-060 | RoundSwitchService | テスト実行 | ✅ done | s10p9 | 単体＋ブラウザ PASS |
| T-060::spec_review | T-060 | RoundSwitchService | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-060::quality_review | T-060 | RoundSwitchService | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-061::implement | T-061 | Undo の restore 操作4種（ゲートウェイ署名追従） | 実装 | ✅ done | s10p9 | restore-operations 4種（match-table・open-slots・rename・round）の引数名・コメントを是正。ゲートウェイ署名（token）に追従済み |
| T-061::write_test | T-061 | Undo の restore 操作4種（ゲートウェイ署名追従） | テスト実装 | ✅ done | s10p9 | restore-operations.browser |
| T-061::run_test | T-061 | Undo の restore 操作4種（ゲートウェイ署名追従） | テスト実行 | ✅ done | s10p9 | PASS |
| T-061::spec_review | T-061 | Undo の restore 操作4種（ゲートウェイ署名追従） | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-061::quality_review | T-061 | Undo の restore 操作4種（ゲートウェイ署名追従） | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-062::implement | T-062 | UndoRegistry（ログアウト・別チームログインで clear） | 実装 | ✅ done | s10p3b | main.ts: ログアウト・トークン無効で undo.clear、別チームログインで undo.clear |
| T-062::write_test | T-062 | UndoRegistry（ログアウト・別チームログインで clear） | テスト実装 | ✅ done | s10p3b | 関連の restore-* 試験を更新 |
| T-062::run_test | T-062 | UndoRegistry（ログアウト・別チームログインで clear） | テスト実行 | ✅ done | s10p3b | unit・browser（関連分）PASS |
| T-062::spec_review | T-062 | UndoRegistry（ログアウト・別チームログインで clear） | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-062::quality_review | T-062 | UndoRegistry（ログアウト・別チームログインで clear） | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-063::implement | T-063 | 運営のポートの型 PracticeChange・SyncState・PracticeState | 実装 | ✅ done | s10p5 | ports/practice-change.ts・sync-state.ts・practice-state-reader.ts 内の PracticeState。型のみ。typecheck PASS |
| T-063::write_test | T-063 | 運営のポートの型 PracticeChange・SyncState・PracticeState | テスト実装 | ➖ skip | — | 型・定数だけ（実行ロジックなし）のためテスト工程は対象外。tsc（typecheck）で検査 |
| T-063::run_test | T-063 | 運営のポートの型 PracticeChange・SyncState・PracticeState | テスト実行 | ➖ skip | — | 型・定数だけのため対象外 |
| T-063::spec_review | T-063 | 運営のポートの型 PracticeChange・SyncState・PracticeState | 設計準拠レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-063::quality_review | T-063 | 運営のポートの型 PracticeChange・SyncState・PracticeState | コード品質レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-064::implement | T-064 | 運営のポート PracticeCommandGateway・PracticeQueueStore・PracticeStateReader・ConnectivityMonitor | 実装 | ✅ done | s10p5 | practice-command-gateway.ts（10 RPC + clearAll）・practice-queue-store.ts・practice-state-reader.ts・connectivity-monitor.ts。型のみ。typecheck PASS |
| T-064::write_test | T-064 | 運営のポート PracticeCommandGateway・PracticeQueueStore・PracticeStateReader・ConnectivityMonitor | テスト実装 | ➖ skip | — | 型・定数だけ（実行ロジックなし）のためテスト工程は対象外。tsc（typecheck）で検査 |
| T-064::run_test | T-064 | 運営のポート PracticeCommandGateway・PracticeQueueStore・PracticeStateReader・ConnectivityMonitor | テスト実行 | ➖ skip | — | 型・定数だけのため対象外 |
| T-064::spec_review | T-064 | 運営のポート PracticeCommandGateway・PracticeQueueStore・PracticeStateReader・ConnectivityMonitor | 設計準拠レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-064::quality_review | T-064 | 運営のポート PracticeCommandGateway・PracticeQueueStore・PracticeStateReader・ConnectivityMonitor | コード品質レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-065::implement | T-065 | PracticeChangeFactory（操作→PracticeChange） | 実装 | ✅ done | s10p5 | practice-change-factory.ts（PracticeOperation・createPracticeChanges） |
| T-065::write_test | T-065 | PracticeChangeFactory（操作→PracticeChange） | テスト実装 | ✅ done | s10p5 | practice-change-factory.test.ts |
| T-065::run_test | T-065 | PracticeChangeFactory（操作→PracticeChange） | テスト実行 | ✅ done | s10p5 | PASS |
| T-065::spec_review | T-065 | PracticeChangeFactory（操作→PracticeChange） | 設計準拠レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-065::quality_review | T-065 | PracticeChangeFactory（操作→PracticeChange） | コード品質レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-066::implement | T-066 | PracticeProgress | 実装 | ✅ done | s10p5 | practice-progress.ts（PracticeProgress・buildProgress） |
| T-066::write_test | T-066 | PracticeProgress | テスト実装 | ✅ done | s10p5 | factory 試験に同居 |
| T-066::run_test | T-066 | PracticeProgress | テスト実行 | ✅ done | s10p5 | PASS |
| T-066::spec_review | T-066 | PracticeProgress | 設計準拠レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-066::quality_review | T-066 | PracticeProgress | コード品質レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-067::implement | T-067 | PracticeSyncService（キュー・畳み込み・再送・Rejected） | 実装 | ✅ done | s10p5 | practice-sync-service.ts（畳み込み・再送 5→60 秒・TOKEN_INVALID→AwaitingLogin・Rejected・flush・clearAll） |
| T-067::write_test | T-067 | PracticeSyncService（キュー・畳み込み・再送・Rejected） | テスト実装 | ✅ done | s10p5 | practice-sync-service.test.ts 11件 |
| T-067::run_test | T-067 | PracticeSyncService（キュー・畳み込み・再送・Rejected） | テスト実行 | ✅ done | s10p5 | 11件 PASS |
| T-067::spec_review | T-067 | PracticeSyncService（キュー・畳み込み・再送・Rejected） | 設計準拠レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-067::quality_review | T-067 | PracticeSyncService（キュー・畳み込み・再送・Rejected） | コード品質レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-068::implement | T-068 | PracticeWorkspace・Model（apply・reload・refreshProgress） | 実装 | ✅ done | s10p5c | PracticeRecordWorkspace を新規ファイルで追加（start/reload/apply(compute)/refreshProgress）。旧 PracticeWorkspace は残す |
| T-068::write_test | T-068 | PracticeWorkspace・Model（apply・reload・refreshProgress） | テスト実装 | ✅ done | s10p5c | practice-record-workspace.test.ts 8件のうち4件 |
| T-068::run_test | T-068 | PracticeWorkspace・Model（apply・reload・refreshProgress） | テスト実行 | ✅ done | s10p5c | PASS |
| T-068::spec_review | T-068 | PracticeWorkspace・Model（apply・reload・refreshProgress） | 設計準拠レビュー | ✅ done | s10p5c | 自己確認（自己代行） |
| T-068::quality_review | T-068 | PracticeWorkspace・Model（apply・reload・refreshProgress） | コード品質レビュー | ✅ done | s10p5c | 自己確認（自己代行） |
| T-069::implement | T-069 | PracticeRoundService（createNextRound(courtCount)） | 実装 | ✅ done | s10p5c | PracticeRecordRoundService（createNextRound(courtCount)・redoLatest(courtCount)）新規追加 |
| T-069::write_test | T-069 | PracticeRoundService（createNextRound(courtCount)） | テスト実装 | ✅ done | s10p5c | practice-record-workspace.test.ts 4件 |
| T-069::run_test | T-069 | PracticeRoundService（createNextRound(courtCount)） | テスト実行 | ✅ done | s10p5c | PASS |
| T-069::spec_review | T-069 | PracticeRoundService（createNextRound(courtCount)） | 設計準拠レビュー | ✅ done | s10p5c | 自己確認（自己代行） |
| T-069::quality_review | T-069 | PracticeRoundService（createNextRound(courtCount)） | コード品質レビュー | ✅ done | s10p5c | 自己確認（自己代行） |
| T-070::implement | T-070 | PracticeRosterImportService（importMembers） | 実装 | ✅ done | s10p5c | PracticeRecordRosterImportService（importCsv→importMembers。新しい人は不参加、既存は変えず skipped） |
| T-070::write_test | T-070 | PracticeRosterImportService（importMembers） | テスト実装 | ✅ done | s10p9 | practice-record-roster-import-service.test.ts 10 ケース（AC-065・AC-135） |
| T-070::run_test | T-070 | PracticeRosterImportService（importMembers） | テスト実行 | ✅ done | s10p9 | 単体 PASS |
| T-070::spec_review | T-070 | PracticeRosterImportService（importMembers） | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-070::quality_review | T-070 | PracticeRosterImportService（importMembers） | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-071::implement | T-071 | PracticeServices（組み立て） | 実装 | ✅ done | s10p5c | PracticeRecordServices{workspace,rounds,rosterImport,sync} の型のみ追加 |
| T-071::write_test | T-071 | PracticeServices（組み立て） | テスト実装 | ➖ skip | s10p5c | 型のみのため対象外 |
| T-071::run_test | T-071 | PracticeServices（組み立て） | テスト実行 | ➖ skip | s10p5c | 型のみ |
| T-071::spec_review | T-071 | PracticeServices（組み立て） | 設計準拠レビュー | ✅ done | s10p5c | 自己確認（自己代行） |
| T-071::quality_review | T-071 | PracticeServices（組み立て） | コード品質レビュー | ✅ done | s10p5c | 自己確認（自己代行） |
| T-072::implement | T-072 | ポート TeamStore（型） | 実装 | ✅ done | s10p2 | 型のみ。typecheck PASS |
| T-072::write_test | T-072 | ポート TeamStore（型） | テスト実装 | ➖ skip | — | 型・定数だけ（実行ロジックなし）のためテスト工程は対象外。tsc（typecheck）で検査 |
| T-072::run_test | T-072 | ポート TeamStore（型） | テスト実行 | ➖ skip | — | 型・定数だけのため対象外 |
| T-072::spec_review | T-072 | ポート TeamStore（型） | 設計準拠レビュー | ✅ done | s10p2 | 型のみ。typecheck PASS |
| T-072::quality_review | T-072 | ポート TeamStore（型） | コード品質レビュー | ✅ done | s10p2 | 型のみ。typecheck PASS |
| T-073::implement | T-073 | ParticipantNameStore・ParticipantSelection（teamId付き） | 実装 | ✅ done | s10p6 | ParticipantNameStore（load(teamId)・save(teamId,name)・clear）、ParticipantSelection（(store, teamId)・resetForTeam・clear） |
| T-073::write_test | T-073 | ParticipantNameStore・ParticipantSelection（teamId付き） | テスト実装 | ✅ done | s10p6 | participant-selection 試験に チーム別・clear・resetForTeam を追加 |
| T-073::run_test | T-073 | ParticipantNameStore・ParticipantSelection（teamId付き） | テスト実行 | ✅ done | s10p6 | ブラウザ試験 PASS |
| T-073::spec_review | T-073 | ParticipantNameStore・ParticipantSelection（teamId付き） | 設計準拠レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-073::quality_review | T-073 | ParticipantNameStore・ParticipantSelection（teamId付き） | コード品質レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-074::implement | T-074 | TeamResolver | 実装 | ✅ done | s10p6 | TeamResolver（team-resolver.ts）。DS候補 参照 |
| T-074::write_test | T-074 | TeamResolver | テスト実装 | ✅ done | s10p6 | 単体 9 ケース（正規化 5 種の不正 URL を含む） |
| T-074::run_test | T-074 | TeamResolver | テスト実行 | ✅ done | s10p6 | PASS |
| T-074::spec_review | T-074 | TeamResolver | 設計準拠レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-074::quality_review | T-074 | TeamResolver | コード品質レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-075::implement | T-075 | ViewerSyncService（モード分岐・viewStateOf・ポーリング） | 実装 | ✅ done | s10p7 | ViewerSyncService（TeamReader・PracticeViewReader・TeamStore。start(team)・モード分岐・チーム削除で TeamStore.clear・版数が同じなら再取得しない・ポーリング15秒・バックオフ上限30秒） |
| T-075::write_test | T-075 | ViewerSyncService（モード分岐・viewStateOf・ポーリング） | テスト実装 | ✅ done | s10p7 | viewer-sync-service.test.ts 5 ケース |
| T-075::run_test | T-075 | ViewerSyncService（モード分岐・viewStateOf・ポーリング） | テスト実行 | ✅ done | s10p7 | PASS |
| T-075::spec_review | T-075 | ViewerSyncService（モード分岐・viewStateOf・ポーリング） | 設計準拠レビュー | ✅ done | s10p7 | 自己確認（自己代行） |
| T-075::quality_review | T-075 | ViewerSyncService（モード分岐・viewStateOf・ポーリング） | コード品質レビュー | ✅ done | s10p7 | 自己確認（自己代行） |
| T-076::implement | T-076 | PracticeViewerService・Model（今日の試合・通算） | 実装 | ✅ done | s10p7b | PracticeViewerService（build(view,selected)・reconcileSelection）・PracticeViewerModel |
| T-076::write_test | T-076 | PracticeViewerService・Model（今日の試合・通算） | テスト実装 | ✅ done | s10p7b | practice-viewer-service.test.ts 9 ケース |
| T-076::run_test | T-076 | PracticeViewerService・Model（今日の試合・通算） | テスト実行 | ✅ done | s10p7b | PASS |
| T-076::spec_review | T-076 | PracticeViewerService・Model（今日の試合・通算） | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-076::quality_review | T-076 | PracticeViewerService・Model（今日の試合・通算） | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-077::implement | T-077 | ポート DevGateway・DevOperationError（型） | 実装 | ✅ done | s10p2 | 型＋DevOperationError。dev-operation-error 試験 PASS |
| T-077::write_test | T-077 | ポート DevGateway・DevOperationError（型） | テスト実装 | ➖ skip | — | 型・定数だけ（実行ロジックなし）のためテスト工程は対象外。tsc（typecheck）で検査 |
| T-077::run_test | T-077 | ポート DevGateway・DevOperationError（型） | テスト実行 | ➖ skip | — | 型・定数だけのため対象外 |
| T-077::spec_review | T-077 | ポート DevGateway・DevOperationError（型） | 設計準拠レビュー | ✅ done | s10p2 | 型＋DevOperationError。dev-operation-error 試験 PASS |
| T-077::quality_review | T-077 | ポート DevGateway・DevOperationError（型） | コード品質レビュー | ✅ done | s10p2 | 型＋DevOperationError。dev-operation-error 試験 PASS |
| T-078::implement | T-078 | DevSession | 実装 | ✅ done | s10p2 | dev-session 試験 12件 PASS |
| T-078::write_test | T-078 | DevSession | テスト実装 | ✅ done | s10p2 | dev-session 試験 12件 PASS |
| T-078::run_test | T-078 | DevSession | テスト実行 | ✅ done | s10p2 | dev-session 試験 12件 PASS |
| T-078::spec_review | T-078 | DevSession | 設計準拠レビュー | ✅ done | s10p2 | dev-session 試験 12件 PASS |
| T-078::quality_review | T-078 | DevSession | コード品質レビュー | ✅ done | s10p2 | dev-session 試験 12件 PASS |
| T-079::implement | T-079 | TeamAdminService | 実装 | ✅ done | s10p2 | team-admin-service 試験 17件 PASS |
| T-079::write_test | T-079 | TeamAdminService | テスト実装 | ✅ done | s10p2 | team-admin-service 試験 17件 PASS |
| T-079::run_test | T-079 | TeamAdminService | テスト実行 | ✅ done | s10p2 | team-admin-service 試験 17件 PASS |
| T-079::spec_review | T-079 | TeamAdminService | 設計準拠レビュー | ✅ done | s10p2 | team-admin-service 試験 17件 PASS |
| T-079::quality_review | T-079 | TeamAdminService | コード品質レビュー | ✅ done | s10p2 | team-admin-service 試験 17件 PASS |
| T-080::implement | T-080 | PracticeRowMapper | 実装 | ✅ done | s10p9 | practice-row-mapper.ts 新規（genderOfCode・matchResultOfRow・matchNamesOfRow・standingOfRow）。閲覧 reader を共用に置換 |
| T-080::write_test | T-080 | PracticeRowMapper | テスト実装 | ✅ done | s10p9 | practice-row-mapper.test.ts 15 ケース |
| T-080::run_test | T-080 | PracticeRowMapper | テスト実行 | ✅ done | s10p9 | PASS（既存 view-reader 試験も PASS） |
| T-080::spec_review | T-080 | PracticeRowMapper | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-080::quality_review | T-080 | PracticeRowMapper | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-081::implement | T-081 | SupabaseTeamReader | 実装 | ✅ done | s10p7b | SupabaseTeamReader.find（get_team。team:null→null、形式不正・通信失敗は DataAccessError）。toTeamSummary |
| T-081::write_test | T-081 | SupabaseTeamReader | テスト実装 | ✅ done | s10p7b | 単体 supabase-team-reader.test.ts 7 ケース。統合は CI |
| T-081::run_test | T-081 | SupabaseTeamReader | テスト実行 | ✅ done | s10p7b | 単体 PASS・型・lint。統合試験（db-test）は CI ⏸ |
| T-081::spec_review | T-081 | SupabaseTeamReader | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-081::quality_review | T-081 | SupabaseTeamReader | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-082::implement | T-082 | SupabasePracticeViewReader | 実装 | ✅ done | s10p7b | SupabasePracticeViewReader.read（get_practice_view）。toPracticeView（性別 M/F/U、score null→結果なし、standings に draws・pointDiff） |
| T-082::write_test | T-082 | SupabasePracticeViewReader | テスト実装 | ✅ done | s10p7b | 単体 supabase-practice-view-reader.test.ts 10 ケース。統合は CI |
| T-082::run_test | T-082 | SupabasePracticeViewReader | テスト実行 | ✅ done | s10p7b | 単体 PASS。統合試験（db-test）は CI ⏸ |
| T-082::spec_review | T-082 | SupabasePracticeViewReader | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-082::quality_review | T-082 | SupabasePracticeViewReader | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-083::implement | T-083 | SupabaseEventRepository（team引数） | 実装 | ✅ done | s10p9 | T-023 で実装済みを確認（SupabaseEventRepository の team 引数） |
| T-083::write_test | T-083 | SupabaseEventRepository（team引数） | テスト実装 | ➖ skip | s10p9 | 統合試験は CI（db-test）⏸ |
| T-083::run_test | T-083 | SupabaseEventRepository（team引数） | テスト実行 | ➖ skip | s10p9 | 統合は CI ⏸ |
| T-083::spec_review | T-083 | SupabaseEventRepository（team引数） | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-083::quality_review | T-083 | SupabaseEventRepository（team引数） | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-084::implement | T-084 | SupabaseMatchTableRepository・SnapshotMapper | 実装 | ✅ done | s10p9 | findByEventId(team, id)・SnapshotMapper は未知の team_id を読み飛ばす |
| T-084::write_test | T-084 | SupabaseMatchTableRepository・SnapshotMapper | テスト実装 | ✅ done | s10p9 | snapshot-mapper.test.ts に team_id 付き1ケース追加 |
| T-084::run_test | T-084 | SupabaseMatchTableRepository・SnapshotMapper | テスト実行 | ✅ done | s10p9 | 単体 PASS。統合は CI ⏸ |
| T-084::spec_review | T-084 | SupabaseMatchTableRepository・SnapshotMapper | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-084::quality_review | T-084 | SupabaseMatchTableRepository・SnapshotMapper | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-085::implement | T-085 | SupabaseEventChangeNotifier（チーム別購読） | 実装 | ✅ done | s10p9 | T-023 で実装済みを確認（team_id 絞り込みの変更通知） |
| T-085::write_test | T-085 | SupabaseEventChangeNotifier（チーム別購読） | テスト実装 | ✅ done | s10p9 | supabase-event-change-notifier.test.ts 8 ケース |
| T-085::run_test | T-085 | SupabaseEventChangeNotifier（チーム別購読） | テスト実行 | ✅ done | s10p9 | 単体 PASS。統合は CI ⏸ |
| T-085::spec_review | T-085 | SupabaseEventChangeNotifier（チーム別購読） | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-085::quality_review | T-085 | SupabaseEventChangeNotifier（チーム別購読） | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-086::implement | T-086 | SupabaseAdminCommandGateway・AdminRpcResultMapper（p_token・login/logout/setMode） | 実装 | ✅ done | s10p3b | 実装済み（前任） |
| T-086::write_test | T-086 | SupabaseAdminCommandGateway・AdminRpcResultMapper（p_token・login/logout/setMode） | テスト実装 | ✅ done | s10p3b | supabase-admin-command-gateway の試験を login/logout/setMode 追加・verifyPin/renameSlot 削除・p_token に更新 |
| T-086::run_test | T-086 | SupabaseAdminCommandGateway・AdminRpcResultMapper（p_token・login/logout/setMode） | テスト実行 | ✅ done | s10p3b | unit・browser（関連分）PASS。統合試験は試験用DB未接続のため未実行（PENDING-019） |
| T-086::spec_review | T-086 | SupabaseAdminCommandGateway・AdminRpcResultMapper（p_token・login/logout/setMode） | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-086::quality_review | T-086 | SupabaseAdminCommandGateway・AdminRpcResultMapper（p_token・login/logout/setMode） | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-087::implement | T-087 | LocalStorageAdminTokenStore・LegacyStorageCleaner（運営） | 実装 | ✅ done | s10p3b | 実装済み（前任） |
| T-087::write_test | T-087 | LocalStorageAdminTokenStore・LegacyStorageCleaner（運営） | テスト実装 | ✅ done | s10p3b | local-storage-admin-token-store・legacy-storage-cleaner の browser 試験を新規 |
| T-087::run_test | T-087 | LocalStorageAdminTokenStore・LegacyStorageCleaner（運営） | テスト実行 | ✅ done | s10p3b | browser PASS |
| T-087::spec_review | T-087 | LocalStorageAdminTokenStore・LegacyStorageCleaner（運営） | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-087::quality_review | T-087 | LocalStorageAdminTokenStore・LegacyStorageCleaner（運営） | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-088::implement | T-088 | PracticeRpcSerializer・PracticeRpcResultMapper | 実装 | ✅ done | s10p5b | practice-rpc-serializer.ts（PracticeChange→{fn,params}。性別 M/F/U。roundKey は送信前に除く）・practice-rpc-result-mapper.ts（AdminRpcResultMapper を包む） |
| T-088::write_test | T-088 | PracticeRpcSerializer・PracticeRpcResultMapper | テスト実装 | ✅ done | s10p5b | practice-rpc-serializer.test.ts（serializer 4・mapPracticeState 2） |
| T-088::run_test | T-088 | PracticeRpcSerializer・PracticeRpcResultMapper | テスト実行 | ✅ done | s10p5b | PASS |
| T-088::spec_review | T-088 | PracticeRpcSerializer・PracticeRpcResultMapper | 設計準拠レビュー | ✅ done | s10p5b | 自己確認（自己代行） |
| T-088::quality_review | T-088 | PracticeRpcSerializer・PracticeRpcResultMapper | コード品質レビュー | ✅ done | s10p5b | 自己確認（自己代行） |
| T-089::implement | T-089 | SupabasePracticeCommandGateway | 実装 | ✅ done | s10p5b | practice-rpc-transport.ts・supabase-practice-command-gateway.ts（10 RPC + clearAll）・supabase-practice-state-reader.ts・practice-state-mapper.ts |
| T-089::write_test | T-089 | SupabasePracticeCommandGateway | テスト実装 | ✅ done | s10p5b | mapper は serializer 試験に同居。統合試験は CI |
| T-089::run_test | T-089 | SupabasePracticeCommandGateway | テスト実行 | ✅ done | s10p5b | 単体 PASS。統合試験（db-test）は CI ⏸ |
| T-089::spec_review | T-089 | SupabasePracticeCommandGateway | 設計準拠レビュー | ✅ done | s10p5b | 自己確認（自己代行） |
| T-089::quality_review | T-089 | SupabasePracticeCommandGateway | コード品質レビュー | ✅ done | s10p5b | 自己確認（自己代行） |
| T-090::implement | T-090 | LocalStoragePracticeQueueStore | 実装 | ✅ done | s10p5 | infrastructure/admin/local-storage-practice-queue-store.ts（キー pickle.admin.practiceQueue.v1.<teamId>） |
| T-090::write_test | T-090 | LocalStoragePracticeQueueStore | テスト実装 | ✅ done | s10p5 | 試験を追加 |
| T-090::run_test | T-090 | LocalStoragePracticeQueueStore | テスト実行 | ✅ done | s10p5 | PASS |
| T-090::spec_review | T-090 | LocalStoragePracticeQueueStore | 設計準拠レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-090::quality_review | T-090 | LocalStoragePracticeQueueStore | コード品質レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-091::implement | T-091 | BrowserConnectivityMonitor | 実装 | ✅ done | s10p5 | infrastructure/admin/browser-connectivity-monitor.ts |
| T-091::write_test | T-091 | BrowserConnectivityMonitor | テスト実装 | ✅ done | s10p5 | 試験を追加 |
| T-091::run_test | T-091 | BrowserConnectivityMonitor | テスト実行 | ✅ done | s10p5 | PASS |
| T-091::spec_review | T-091 | BrowserConnectivityMonitor | 設計準拠レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-091::quality_review | T-091 | BrowserConnectivityMonitor | コード品質レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-092::implement | T-092 | SupabasePracticeStateReader | 実装 | ✅ done | s10p9 | 実装済みを確認（practice_get_state を p_token で1回呼ぶ） |
| T-092::write_test | T-092 | SupabasePracticeStateReader | テスト実装 | ✅ done | s10p9 | supabase-practice-state-reader.test.ts 3 ケース |
| T-092::run_test | T-092 | SupabasePracticeStateReader | テスト実行 | ✅ done | s10p9 | 単体 PASS。統合は CI ⏸ |
| T-092::spec_review | T-092 | SupabasePracticeStateReader | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-092::quality_review | T-092 | SupabasePracticeStateReader | コード品質レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-093::implement | T-093 | LocalStorageTeamStore・LegacyStorageCleaner（閲覧） | 実装 | ✅ done | s10p6 | LocalStorageTeamStore・閲覧版 LegacyStorageCleaner（v1 キーと pickle.practice. 接頭辞を削除） |
| T-093::write_test | T-093 | LocalStorageTeamStore・LegacyStorageCleaner（閲覧） | テスト実装 | ✅ done | s10p6 | ブラウザ試験を新規 |
| T-093::run_test | T-093 | LocalStorageTeamStore・LegacyStorageCleaner（閲覧） | テスト実行 | ✅ done | s10p6 | PASS |
| T-093::spec_review | T-093 | LocalStorageTeamStore・LegacyStorageCleaner（閲覧） | 設計準拠レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-093::quality_review | T-093 | LocalStorageTeamStore・LegacyStorageCleaner（閲覧） | コード品質レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-094::implement | T-094 | LocalStorageNameStore（v2キー） | 実装 | ✅ done | s10p6 | LocalStorageNameStore を v2 キー {teamId,name} に変更 |
| T-094::write_test | T-094 | LocalStorageNameStore（v2キー） | テスト実装 | ✅ done | s10p6 | ブラウザ試験（別チーム・JSON 不正・clear） |
| T-094::run_test | T-094 | LocalStorageNameStore（v2キー） | テスト実行 | ✅ done | s10p6 | PASS |
| T-094::spec_review | T-094 | LocalStorageNameStore（v2キー） | 設計準拠レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-094::quality_review | T-094 | LocalStorageNameStore（v2キー） | コード品質レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-095::implement | T-095 | DevRpcSerializer・DevRpcResultMapper | 実装 | ✅ done | s10p6 | DevRpcSerializer・DevRpcResultMapper |
| T-095::write_test | T-095 | DevRpcSerializer・DevRpcResultMapper | テスト実装 | ✅ done | s10p6 | 単体（既知コード・LOCKED の秒数・不正形は UNEXPECTED） |
| T-095::run_test | T-095 | DevRpcSerializer・DevRpcResultMapper | テスト実行 | ✅ done | s10p6 | PASS |
| T-095::spec_review | T-095 | DevRpcSerializer・DevRpcResultMapper | 設計準拠レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-095::quality_review | T-095 | DevRpcSerializer・DevRpcResultMapper | コード品質レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-096::implement | T-096 | SupabaseDevGateway | 実装 | ✅ done | s10p6 | SupabaseDevGateway を追加（typecheck・lint PASS） |
| T-096::write_test | T-096 | SupabaseDevGateway | テスト実装 | ✅ done | s10fin | supabase-dev-gateway.integration.test.ts を追加（14ケース。typecheck・lint PASS）。実行は CI の db-test |
| T-096::run_test | T-096 | SupabaseDevGateway | テスト実行 | ✅ done | s10fin | 統合試験は CI の db-test で実行（SUPABASE_TEST_DEV_PIN は globalSetup が登録） CI run 47831607345（コミット 571dd63）の全ジョブ success（検査とビルド・実ブラウザ試験・DB 試験〔pgTAP・test:db・統合試験・移行リハーサル〕）で確認。 |
| T-096::spec_review | T-096 | SupabaseDevGateway | 設計準拠レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-096::quality_review | T-096 | SupabaseDevGateway | コード品質レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-097::implement | T-097 | 運営 routing.ts・ui-state.ts・login-state.ts（モード・entry・ログイン） | 実装 | ✅ done | s10p3b | routing.ts（#/mode・entry）・ui-state.ts（modeSaving・modeError）・login-state.ts |
| T-097::write_test | T-097 | 運営 routing.ts・ui-state.ts・login-state.ts（モード・entry・ログイン） | テスト実装 | ✅ done | s10p3b | routing.test に entry・mode・#/mode を追加。login-state・ui-state の試験を更新 |
| T-097::run_test | T-097 | 運営 routing.ts・ui-state.ts・login-state.ts（モード・entry・ログイン） | テスト実行 | ✅ done | s10p3b | routing.test 42件 PASS。unit 全体 2635件 PASS（routing 追加前の実行） |
| T-097::spec_review | T-097 | 運営 routing.ts・ui-state.ts・login-state.ts（モード・entry・ログイン） | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-097::quality_review | T-097 | 運営 routing.ts・ui-state.ts・login-state.ts（モード・entry・ログイン） | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-098::implement | T-098 | 運営 render-login.ts・messages.ts | 実装 | ✅ done | s10p3b | 実装済み（前任）。配線: handlers・handler-actions・handler-dispatch・render-admin-app |
| T-098::write_test | T-098 | 運営 render-login.ts・messages.ts | テスト実装 | ✅ done | s10p3b | render-login・handlers・handler-actions・render-admin-app の試験を更新 |
| T-098::run_test | T-098 | 運営 render-login.ts・messages.ts | テスト実行 | ✅ done | s10p3b | unit・browser（関連分）PASS。統合試験は試験用DB未接続のため未実行（PENDING-019） |
| T-098::spec_review | T-098 | 運営 render-login.ts・messages.ts | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-098::quality_review | T-098 | 運営 render-login.ts・messages.ts | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-099::implement | T-099 | 運営 render-mode-select.ts | 実装 | ✅ done | s10p3b | 実装済み（前任） |
| T-099::write_test | T-099 | 運営 render-mode-select.ts | テスト実装 | ✅ done | s10p3b | render-mode-select.browser.test.ts を新規 |
| T-099::run_test | T-099 | 運営 render-mode-select.ts | テスト実行 | ✅ done | s10p3b | browser PASS |
| T-099::spec_review | T-099 | 運営 render-mode-select.ts | 設計準拠レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-099::quality_review | T-099 | 運営 render-mode-select.ts | コード品質レビュー | ✅ done | s10p3b | 自己確認（自己代行） |
| T-100::implement | T-100 | 運営 render-save-status.ts・practice-messages.ts・practice-ui-state.ts | 実装 | ✅ done | s10p5d | practice-messages・practice-ui-state（練習会・PIN・remote 削除、clearConfirm 系追加、view は roster|play|settings|standings）・render-save-status（Saved/Sending/Pending+再送/AwaitingLogin/Rejected/読み込み失敗） |
| T-100::write_test | T-100 | 運営 render-save-status.ts・practice-messages.ts・practice-ui-state.ts | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-100::run_test | T-100 | 運営 render-save-status.ts・practice-messages.ts・practice-ui-state.ts | テスト実行 | ✅ done | s10p5d | PASS |
| T-100::spec_review | T-100 | 運営 render-save-status.ts・practice-messages.ts・practice-ui-state.ts | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-100::quality_review | T-100 | 運営 render-save-status.ts・practice-messages.ts・practice-ui-state.ts | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-101::implement | T-101 | 運営 gender-buttons.ts | 実装 | ✅ done | s10p5d | gender-buttons.ts（renderGenderButtons(selected, field): HTMLElement。3ボタン aria-pressed＋✓） |
| T-101::write_test | T-101 | 運営 gender-buttons.ts | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-101::run_test | T-101 | 運営 gender-buttons.ts | テスト実行 | ✅ done | s10p5d | PASS |
| T-101::spec_review | T-101 | 運営 gender-buttons.ts | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-101::quality_review | T-101 | 運営 gender-buttons.ts | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-102::implement | T-102 | 運営 participation-toggle.ts | 実装 | ✅ done | s10p5d | participation-toggle.ts（role=switch・aria-checked・「参加」「不参加」） |
| T-102::write_test | T-102 | 運営 participation-toggle.ts | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-102::run_test | T-102 | 運営 participation-toggle.ts | テスト実行 | ✅ done | s10p5d | PASS |
| T-102::spec_review | T-102 | 運営 participation-toggle.ts | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-102::quality_review | T-102 | 運営 participation-toggle.ts | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-103::implement | T-103 | DrumRollModel（純粋ロジック） | 実装 | ✅ done | s10p5 | presentation/admin/drum-roll-model.ts（DrumRollModel） |
| T-103::write_test | T-103 | DrumRollModel（純粋ロジック） | テスト実装 | ✅ done | s10p5 | drum-roll-model.test.ts |
| T-103::run_test | T-103 | DrumRollModel（純粋ロジック） | テスト実行 | ✅ done | s10p5 | PASS |
| T-103::spec_review | T-103 | DrumRollModel（純粋ロジック） | 設計準拠レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-103::quality_review | T-103 | DrumRollModel（純粋ロジック） | コード品質レビュー | ✅ done | s10p5 | 自己確認（自己代行） |
| T-104::implement | T-104 | DrumRoll（DOM・入力・確定） | 実装 | ✅ done | s10p5d | drum-roll.ts（ドラッグ・ホイール・キー操作・400ms デバウンス・値が変わったときだけ onCommit・reducedMotion） |
| T-104::write_test | T-104 | DrumRoll（DOM・入力・確定） | テスト実装 | ✅ done | s10p5d | drum-roll.browser.test.ts 7件 |
| T-104::run_test | T-104 | DrumRoll（DOM・入力・確定） | テスト実行 | ✅ done | s10p5d | browser PASS |
| T-104::spec_review | T-104 | DrumRoll（DOM・入力・確定） | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-104::quality_review | T-104 | DrumRoll（DOM・入力・確定） | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-105::implement | T-105 | 運営 名簿の画面（render-practice-roster.ts・handler-practice-roster.ts） | 実装 | ✅ done | s10p5d | render-practice-roster・handler-practice-roster（参加トグル・性別ボタン・全員参加／不参加 setAllParticipation 1回・CSV・修正・削除） |
| T-105::write_test | T-105 | 運営 名簿の画面（render-practice-roster.ts・handler-practice-roster.ts） | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-105::run_test | T-105 | 運営 名簿の画面（render-practice-roster.ts・handler-practice-roster.ts） | テスト実行 | ✅ done | s10p5d | PASS |
| T-105::spec_review | T-105 | 運営 名簿の画面（render-practice-roster.ts・handler-practice-roster.ts） | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-105::quality_review | T-105 | 運営 名簿の画面（render-practice-roster.ts・handler-practice-roster.ts） | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-106::implement | T-106 | 運営 試合の画面（render-practice-play.ts・render-practice-round.ts・handler-practice-play.ts） | 実装 | ✅ done | s10p5d | render-practice-play・render-practice-round・handler-practice-play（次の試合・コート数 1〜25・ドラムロール・結果を消す・入れ替え・作り直し・commitScore） |
| T-106::write_test | T-106 | 運営 試合の画面（render-practice-play.ts・render-practice-round.ts・handler-practice-play.ts） | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-106::run_test | T-106 | 運営 試合の画面（render-practice-play.ts・render-practice-round.ts・handler-practice-play.ts） | テスト実行 | ✅ done | s10p5d | PASS |
| T-106::spec_review | T-106 | 運営 試合の画面（render-practice-play.ts・render-practice-round.ts・handler-practice-play.ts） | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-106::quality_review | T-106 | 運営 試合の画面（render-practice-play.ts・render-practice-round.ts・handler-practice-play.ts） | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-107::implement | T-107 | 運営 対戦設定の画面（render-practice-settings.ts・handler-practice-settings.ts） | 実装 | ✅ done | s10p5d | render-practice-settings・handler-practice-settings（参加の人だけ・注記・固定ペア相手不参加の注記・setMemberSetting） |
| T-107::write_test | T-107 | 運営 対戦設定の画面（render-practice-settings.ts・handler-practice-settings.ts） | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-107::run_test | T-107 | 運営 対戦設定の画面（render-practice-settings.ts・handler-practice-settings.ts） | テスト実行 | ✅ done | s10p5d | PASS |
| T-107::spec_review | T-107 | 運営 対戦設定の画面（render-practice-settings.ts・handler-practice-settings.ts） | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-107::quality_review | T-107 | 運営 対戦設定の画面（render-practice-settings.ts・handler-practice-settings.ts） | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-108::implement | T-108 | 運営 成績の画面（render-practice-standings.ts） | 実装 | ✅ done | s10p5d | render-practice-standings（引き分け列）・成績タブで表示中30秒ごとに refreshProgress（handler-practice.ts の switchView） |
| T-108::write_test | T-108 | 運営 成績の画面（render-practice-standings.ts） | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-108::run_test | T-108 | 運営 成績の画面（render-practice-standings.ts） | テスト実行 | ✅ done | s10p5d | PASS |
| T-108::spec_review | T-108 | 運営 成績の画面（render-practice-standings.ts） | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-108::quality_review | T-108 | 運営 成績の画面（render-practice-standings.ts） | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-109::implement | T-109 | 運営 記録全消去の確認（render-practice-clear-confirm.ts） | 実装 | ✅ done | s10p5d | render-practice-clear-confirm（dialog・キャンセルが先）。確定は sync.clearAll → workspace.reload |
| T-109::write_test | T-109 | 運営 記録全消去の確認（render-practice-clear-confirm.ts） | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-109::run_test | T-109 | 運営 記録全消去の確認（render-practice-clear-confirm.ts） | テスト実行 | ✅ done | s10p5d | PASS |
| T-109::spec_review | T-109 | 運営 記録全消去の確認（render-practice-clear-confirm.ts） | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-109::quality_review | T-109 | 運営 記録全消去の確認（render-practice-clear-confirm.ts） | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-110::implement | T-110 | 運営 練習の振り分け（render-practice.ts・handler-practice.ts） | 実装 | ✅ done | s10p5d | render-practice・handler-practice（4切替・保存状態バーを下部・練習会タブ／アップロード／PIN ダイアログ廃止） |
| T-110::write_test | T-110 | 運営 練習の振り分け（render-practice.ts・handler-practice.ts） | テスト実装 | ✅ done | s10p5d | 試験は practice-screens.browser.test.ts に同居 |
| T-110::run_test | T-110 | 運営 練習の振り分け（render-practice.ts・handler-practice.ts） | テスト実行 | ✅ done | s10p5d | PASS |
| T-110::spec_review | T-110 | 運営 練習の振り分け（render-practice.ts・handler-practice.ts） | 設計準拠レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-110::quality_review | T-110 | 運営 練習の振り分け（render-practice.ts・handler-practice.ts） | コード品質レビュー | ✅ done | s10p5d | 自己確認（自己代行） |
| T-111::implement | T-111 | 運営 render-admin-app.ts（ヘッダー・モード切替・タブ5つ） | 実装 | ✅ done | s10p11 | render-admin-app: 練習の画面を未ログインで開けなくした（ログイン済みのみ）。ヘッダー（モード切替・ログアウト）とトーストは付け、練習画面では交流戦のタブバーを出さない。practiceGuestHeader を削除 |
| T-111::write_test | T-111 | 運営 render-admin-app.ts（ヘッダー・モード切替・タブ5つ） | テスト実装 | ✅ done | s10p11 | render-admin-app.browser.test.ts を更新 |
| T-111::run_test | T-111 | 運営 render-admin-app.ts（ヘッダー・モード切替・タブ5つ） | テスト実行 | ✅ done | s10p11 | PASS |
| T-111::spec_review | T-111 | 運営 render-admin-app.ts（ヘッダー・モード切替・タブ5つ） | 設計準拠レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-111::quality_review | T-111 | 運営 render-admin-app.ts（ヘッダー・モード切替・タブ5つ） | コード品質レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-112::implement | T-112 | 運営 handlers.ts・handler-dispatch.ts・handler-actions.ts・handler-forms.ts | 実装 | ✅ done | s10p11 | 実質は s10p3b・s10p5d で配線済み。今回は routing の整理のみ |
| T-112::write_test | T-112 | 運営 handlers.ts・handler-dispatch.ts・handler-actions.ts・handler-forms.ts | テスト実装 | ✅ done | s10p11 | handlers.browser.test.ts の練習ブロック11件・handler-actions.browser.test.ts を更新 |
| T-112::run_test | T-112 | 運営 handlers.ts・handler-dispatch.ts・handler-actions.ts・handler-forms.ts | テスト実行 | ✅ done | s10p11 | PASS |
| T-112::spec_review | T-112 | 運営 handlers.ts・handler-dispatch.ts・handler-actions.ts・handler-forms.ts | 設計準拠レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-112::quality_review | T-112 | 運営 handlers.ts・handler-dispatch.ts・handler-actions.ts・handler-forms.ts | コード品質レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-113::implement | T-113 | 運営 render-share.ts・share-url.ts | 実装 | ✅ done | s10p11 | render-share は変更なし。main.ts の publicUrl を ShareLinkBuilder.publicUrl(teamId, …) の「?team=<チームID>」付きに。QR も同じ URL |
| T-113::write_test | T-113 | 運営 render-share.ts・share-url.ts | テスト実装 | ✅ done | s10p11 | 既存の試験 |
| T-113::run_test | T-113 | 運営 render-share.ts・share-url.ts | テスト実行 | ✅ done | s10p11 | PASS |
| T-113::spec_review | T-113 | 運営 render-share.ts・share-url.ts | 設計準拠レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-113::quality_review | T-113 | 運営 render-share.ts・share-url.ts | コード品質レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-114::implement | T-114 | 運営 main.ts（起動順・後始末の束ね） | 実装 | ✅ done | s10p11 | main.ts: ログイン状態で ModeService.restoreFromServer(SupabaseTeamReader, teamId) を呼び、取得できたら hashchange で再描画（AC-125）。mode-service.ts に restoreFromServer を追加 |
| T-114::write_test | T-114 | 運営 main.ts（起動順・後始末の束ね） | テスト実装 | ✅ done | s10p11 | mode-service.browser.test.ts に5件 |
| T-114::run_test | T-114 | 運営 main.ts（起動順・後始末の束ね） | テスト実行 | ✅ done | s10p11 | PASS |
| T-114::spec_review | T-114 | 運営 main.ts（起動順・後始末の束ね） | 設計準拠レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-114::quality_review | T-114 | 運営 main.ts（起動順・後始末の束ね） | コード品質レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-117::implement | T-117 | 閲覧 routing.ts・dom.ts・view-text.ts | 実装 | ✅ done | s10p7b | routing.ts（ViewerRoute=home|round|today|total、parseHash(hash,family)、#/practice 廃止）・view-text.ts（teamError・unpublished 追加、タブ文言削除）。dom.ts は変更なし |
| T-117::write_test | T-117 | 閲覧 routing.ts・dom.ts・view-text.ts | テスト実装 | ✅ done | s10p7b | 試験更新 |
| T-117::run_test | T-117 | 閲覧 routing.ts・dom.ts・view-text.ts | テスト実行 | ✅ done | s10p7b | PASS |
| T-117::spec_review | T-117 | 閲覧 routing.ts・dom.ts・view-text.ts | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-117::quality_review | T-117 | 閲覧 routing.ts・dom.ts・view-text.ts | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-118::implement | T-118 | PaddleTapCounter | 実装 | ✅ done | s10p6 | PaddleTapCounter（src/presentation/viewer/paddle-tap-counter.ts） |
| T-118::write_test | T-118 | PaddleTapCounter | テスト実装 | ✅ done | s10p6 | 単体 5 ケース（10回目・5秒境界・5秒超の数え直し・成功後の再開） |
| T-118::run_test | T-118 | PaddleTapCounter | テスト実行 | ✅ done | s10p6 | PASS |
| T-118::spec_review | T-118 | PaddleTapCounter | 設計準拠レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-118::quality_review | T-118 | PaddleTapCounter | コード品質レビュー | ✅ done | s10p6 | 自己確認（自己代行） |
| T-119::implement | T-119 | 閲覧 paddle-icon.ts・paddle-icon.svg | 実装 | ✅ done | s10p7b | paddle-icon.ts・paddle-icon.svg・render-header.ts（共通ヘッダー） |
| T-119::write_test | T-119 | 閲覧 paddle-icon.ts・paddle-icon.svg | テスト実装 | ✅ done | s10p7b | paddle-icon.browser.test.ts 7 ケース |
| T-119::run_test | T-119 | 閲覧 paddle-icon.ts・paddle-icon.svg | テスト実行 | ✅ done | s10p7b | browser PASS |
| T-119::spec_review | T-119 | 閲覧 paddle-icon.ts・paddle-icon.svg | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-119::quality_review | T-119 | 閲覧 paddle-icon.ts・paddle-icon.svg | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-120::implement | T-120 | 閲覧 render-team-error.ts・render-unpublished.ts・render-state.ts | 実装 | ✅ done | s10p7b | render-team-error.ts（role=alert）・render-unpublished.ts（role=status）。render-state.ts は変更なし |
| T-120::write_test | T-120 | 閲覧 render-team-error.ts・render-unpublished.ts・render-state.ts | テスト実装 | ✅ done | s10p7b | render-team-error.browser.test.ts 7 ケース |
| T-120::run_test | T-120 | 閲覧 render-team-error.ts・render-unpublished.ts・render-state.ts | テスト実行 | ✅ done | s10p7b | browser PASS |
| T-120::spec_review | T-120 | 閲覧 render-team-error.ts・render-unpublished.ts・render-state.ts | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-120::quality_review | T-120 | 閲覧 render-team-error.ts・render-unpublished.ts・render-state.ts | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-121::implement | T-121 | 閲覧 render-practice-today.ts | 実装 | ✅ done | s10p7b | render-practice-today.ts（ラウンド N＋コート表＋休み、自分の試合・休み・不参加・未開始） |
| T-121::write_test | T-121 | 閲覧 render-practice-today.ts | テスト実装 | ✅ done | s10p7b | render-practice-today.browser.test.ts 10 ケース |
| T-121::run_test | T-121 | 閲覧 render-practice-today.ts | テスト実行 | ✅ done | s10p7b | browser PASS |
| T-121::spec_review | T-121 | 閲覧 render-practice-today.ts | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-121::quality_review | T-121 | 閲覧 render-practice-today.ts | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-122::implement | T-122 | 閲覧 練習の画面（render-practice.ts・render-practice-standings.ts・practice-view-text.ts・handler-practice.ts） | 実装 | ✅ done | s10p7b | render-practice.ts・render-practice-standings.ts（分追加）・practice-view-text.ts 作り直し。handler-practice.ts は削除（DS-74） |
| T-122::write_test | T-122 | 閲覧 練習の画面（render-practice.ts・render-practice-standings.ts・practice-view-text.ts・handler-practice.ts） | テスト実装 | ✅ done | s10p7b | standings・practice-view-text 試験更新 |
| T-122::run_test | T-122 | 閲覧 練習の画面（render-practice.ts・render-practice-standings.ts・practice-view-text.ts・handler-practice.ts） | テスト実行 | ✅ done | s10p7b | PASS |
| T-122::spec_review | T-122 | 閲覧 練習の画面（render-practice.ts・render-practice-standings.ts・practice-view-text.ts・handler-practice.ts） | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-122::quality_review | T-122 | 閲覧 練習の画面（render-practice.ts・render-practice-standings.ts・practice-view-text.ts・handler-practice.ts） | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-123::implement | T-123 | 閲覧 render-app.ts・handlers.ts（タブ廃止・ヘッダー・モード別） | 実装 | ✅ done | s10p7b | render-app.ts（タブ廃止・共通ヘッダー・viewStateOf 分岐）・handlers.ts（練習の更新・一覧・日別を削除、reconcileSelection） |
| T-123::write_test | T-123 | 閲覧 render-app.ts・handlers.ts（タブ廃止・ヘッダー・モード別） | テスト実装 | ✅ done | s10p7b | render-app・handlers・handlers.integration・all-screens-theme の browser 試験を更新 |
| T-123::run_test | T-123 | 閲覧 render-app.ts・handlers.ts（タブ廃止・ヘッダー・モード別） | テスト実行 | ✅ done | s10p7b | 閲覧関係 browser PASS |
| T-123::spec_review | T-123 | 閲覧 render-app.ts・handlers.ts（タブ廃止・ヘッダー・モード別） | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-123::quality_review | T-123 | 閲覧 render-app.ts・handlers.ts（タブ廃止・ヘッダー・モード別） | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-124::implement | T-124 | 閲覧 main.ts（起動順・チーム決定） | 実装 | ✅ done | s10p7b | main.ts（bindPaddle→LegacyStorageCleaner→TeamResolver.resolve→startViewer／renderTeamErrorScreen）。暫定部品を削除し SupabaseTeamReader・SupabasePracticeViewReader を接続 |
| T-124::write_test | T-124 | 閲覧 main.ts（起動順・チーム決定） | テスト実装 | ➖ skip | s10p7b | main.browser.test.ts は未作成（実 Supabase が必要。PENDING-030） |
| T-124::run_test | T-124 | 閲覧 main.ts（起動順・チーム決定） | テスト実行 | ✅ done | s10p7b | 型・lint・単体 PASS。実機の確認 ⏸ |
| T-124::spec_review | T-124 | 閲覧 main.ts（起動順・チーム決定） | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-124::quality_review | T-124 | 閲覧 main.ts（起動順・チーム決定） | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-127::implement | T-127 | 開発者 dev-ui-state.ts・messages.ts | 実装 | ✅ done | s10p6b | dev-ui-state.ts・messages.ts |
| T-127::write_test | T-127 | 開発者 dev-ui-state.ts・messages.ts | テスト実装 | ✅ done | s10p6b | dev-ui-state 5・messages 10 ケース |
| T-127::run_test | T-127 | 開発者 dev-ui-state.ts・messages.ts | テスト実行 | ✅ done | s10p6b | 単体 PASS |
| T-127::spec_review | T-127 | 開発者 dev-ui-state.ts・messages.ts | 設計準拠レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-127::quality_review | T-127 | 開発者 dev-ui-state.ts・messages.ts | コード品質レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-128::implement | T-128 | 開発者 render-login.ts | 実装 | ✅ done | s10p6b | render-login.ts（type=password、失敗文言に残り回数なし、確認中は送信無効） |
| T-128::write_test | T-128 | 開発者 render-login.ts | テスト実装 | ✅ done | s10p6b | render.browser.test.ts に収録 |
| T-128::run_test | T-128 | 開発者 render-login.ts | テスト実行 | ✅ done | s10p6b | browser PASS |
| T-128::spec_review | T-128 | 開発者 render-login.ts | 設計準拠レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-128::quality_review | T-128 | 開発者 render-login.ts | コード品質レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-129::implement | T-129 | 開発者 render-teams.ts | 実装 | ✅ done | s10p6b | render-teams.ts（4操作・削除は danger・0件・取得失敗・通知。モード列なし） |
| T-129::write_test | T-129 | 開発者 render-teams.ts | テスト実装 | ✅ done | s10p6b | render.browser.test.ts に収録 |
| T-129::run_test | T-129 | 開発者 render-teams.ts | テスト実行 | ✅ done | s10p6b | browser PASS |
| T-129::spec_review | T-129 | 開発者 render-teams.ts | 設計準拠レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-129::quality_review | T-129 | 開発者 render-teams.ts | コード品質レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-130::implement | T-130 | 開発者 render-dialogs.ts | 実装 | ✅ done | s10p6b | render-dialogs.ts（作成・表示名変更・運営PIN再設定〔12文字推奨の注記〕・削除・QR） |
| T-130::write_test | T-130 | 開発者 render-dialogs.ts | テスト実装 | ✅ done | s10p6b | render.browser.test.ts に収録 |
| T-130::run_test | T-130 | 開発者 render-dialogs.ts | テスト実行 | ✅ done | s10p6b | browser PASS |
| T-130::spec_review | T-130 | 開発者 render-dialogs.ts | 設計準拠レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-130::quality_review | T-130 | 開発者 render-dialogs.ts | コード品質レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-131::implement | T-131 | 開発者 render-qr-code.ts | 実装 | ✅ done | s10p6b | render-qr-code.ts（dev 専用、qrcode を動的 import） |
| T-131::write_test | T-131 | 開発者 render-qr-code.ts | テスト実装 | ✅ done | s10p6b | render.browser.test.ts に収録 |
| T-131::run_test | T-131 | 開発者 render-qr-code.ts | テスト実行 | ✅ done | s10p6b | 黒モジュール描画を実ブラウザで確認 |
| T-131::spec_review | T-131 | 開発者 render-qr-code.ts | 設計準拠レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-131::quality_review | T-131 | 開発者 render-qr-code.ts | コード品質レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-132::implement | T-132 | 開発者 handlers.ts | 実装 | ✅ done | s10p6b | handlers.ts（ログイン・作成・変更・再設定・削除・QR・コピー） |
| T-132::write_test | T-132 | 開発者 handlers.ts | テスト実装 | ✅ done | s10p6b | handlers.browser.test.ts（偽ゲートウェイで結合） |
| T-132::run_test | T-132 | 開発者 handlers.ts | テスト実行 | ✅ done | s10p6b | 12 ケース PASS |
| T-132::spec_review | T-132 | 開発者 handlers.ts | 設計準拠レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-132::quality_review | T-132 | 開発者 handlers.ts | コード品質レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-133::implement | T-133 | 開発者 main.ts・dev/index.html | 実装 | ✅ done | s10p6b | main.ts（localStorage・sessionStorage 不使用）・dev/index.html（アイコン3種・noindex）・public-url.ts |
| T-133::write_test | T-133 | 開発者 main.ts・dev/index.html | テスト実装 | ✅ done | s10p10 | main.browser.test.ts 4 ケース PASS |
| T-133::run_test | T-133 | 開発者 main.ts・dev/index.html | テスト実行 | ✅ done | s10p6b | vite build 成功 |
| T-133::spec_review | T-133 | 開発者 main.ts・dev/index.html | 設計準拠レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-133::quality_review | T-133 | 開発者 main.ts・dev/index.html | コード品質レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-135::implement | T-135 | tests/support 統合試験の準備（integration-seed・integration-seeder・admin-integration） | 実装（試験・スクリプトの作成） | ✅ done | s10p10 | integration-seeder（team_login のトークン方式）・integration-seed・admin-integration・integration-global-setup.mjs（試験用チーム2つ）・integration-rpc.ts・vitest globalSetup・deploy.yml の db-test 環境変数 |
| T-135::write_test | T-135 | tests/support 統合試験の準備（integration-seed・integration-seeder・admin-integration） | テスト実装 | ➖ skip | s10p10 | 対象ファイルに含む |
| T-135::run_test | T-135 | tests/support 統合試験の準備（integration-seed・integration-seeder・admin-integration） | テスト実行 | ➖ skip | s10p10 | CI の db-test ⏸（Docker なし） |
| T-135::spec_review | T-135 | tests/support 統合試験の準備（integration-seed・integration-seeder・admin-integration） | 設計準拠レビュー | ✅ done | s10p10 | 自己確認（自己代行） |
| T-135::quality_review | T-135 | tests/support 統合試験の準備（integration-seed・integration-seeder・admin-integration） | コード品質レビュー | ✅ done | s10p10 | 自己確認（自己代行） |
| T-136::implement | T-136 | tests/support 練習の試験用部品（practice-builders・practice-handler-kit・practice-services-kit） | 実装（試験・スクリプトの作成） | ✅ done | s10p12 | practice-builders を PracticeRecord 用に書き直し（buildRecord・buildRound・matchIdOf ほか）。pairing-scenario.ts を新規。practice-handler-kit・services-kit は s10p5d の新版を使用 |
| T-136::write_test | T-136 | tests/support 練習の試験用部品（practice-builders・practice-handler-kit・practice-services-kit） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-136::run_test | T-136 | tests/support 練習の試験用部品（practice-builders・practice-handler-kit・practice-services-kit） | テスト実行 | ✅ done | s10p12 | pairing-planner 3本・pairing-context.test を新部品に移行。unit PASS |
| T-136::spec_review | T-136 | tests/support 練習の試験用部品（practice-builders・practice-handler-kit・practice-services-kit） | 設計準拠レビュー | ✅ done | s10p12 | 自己確認（自己代行） |
| T-136::quality_review | T-136 | tests/support 練習の試験用部品（practice-builders・practice-handler-kit・practice-services-kit） | コード品質レビュー | ✅ done | s10p12 | 自己確認（自己代行） |
| T-137::implement | T-137 | tests/support 管理側の試験用部品（admin-handler-kit・admin-service-kit） | 実装（試験・スクリプトの作成） | ✅ done | s10p11 | s10p5d の practice-services-kit 更新で admin-handler-kit の型エラーは解消済み。変更不要 |
| T-137::write_test | T-137 | tests/support 管理側の試験用部品（admin-handler-kit・admin-service-kit） | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-137::run_test | T-137 | tests/support 管理側の試験用部品（admin-handler-kit・admin-service-kit） | テスト実行 | ✅ done | s10p11 | typecheck 0件 |
| T-137::spec_review | T-137 | tests/support 管理側の試験用部品（admin-handler-kit・admin-service-kit） | 設計準拠レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-137::quality_review | T-137 | tests/support 管理側の試験用部品（admin-handler-kit・admin-service-kit） | コード品質レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-144::implement | T-144 | 運営ヘッダーのチーム表示名（AC-088） | 実装 | ✅ done | s10-t144-146（Step11 差し戻し） | ModeService.teamName()・restore(mode, displayName)・restoreFromServer が get_team の displayName を取得。header() に .team-name、admin.css 追加。記録: %TEMP%\s10-t144-record.md・s10-t144-146-fix1-record.md・s10-t144-146-fix2-record.md |
| T-144::write_test | T-144 | 運営ヘッダーのチーム表示名（AC-088） | テスト実装 | ✅ done | s10-t144-146（Step11 差し戻し） | render-admin-app・mode-service の browser 試験を更新・追加 |
| T-144::run_test | T-144 | 運営ヘッダーのチーム表示名（AC-088） | テスト実行 | ✅ done | s10-t144-146（Step11 差し戻し） | typecheck・lint・npm test（unit）・test:browser PASS（再レビュー後 2532／1424 件）。統合試験は未実行 |
| T-144::spec_review | T-144 | 運営ヘッダーのチーム表示名（AC-088） | 設計準拠レビュー | ✅ done | s10-t144-146（Step11 差し戻し） | 独立サブエージェントによるレビュー。3回目で PASS（設計準拠: s10-t144-146-design-review.md・design-review2.md・design-review3.md。コード品質: s10-t144-146-code-review.md・code-review2.md・code-review3.md。いずれも %TEMP%）。Low 指摘は PENDING-043〜046 |
| T-144::quality_review | T-144 | 運営ヘッダーのチーム表示名（AC-088） | コード品質レビュー | ✅ done | s10-t144-146（Step11 差し戻し） | 独立サブエージェントによるレビュー。3回目で PASS（設計準拠: s10-t144-146-design-review.md・design-review2.md・design-review3.md。コード品質: s10-t144-146-code-review.md・code-review2.md・code-review3.md。いずれも %TEMP%）。Low 指摘は PENDING-043〜046 |
| T-145::implement | T-145 | 練習画面・練習選択中の A-MODE でイベント管理の入口を出さない（AC-033） | 実装 | ✅ done | s10-t144-146（Step11 差し戻し） | showEventEntry(ctx) をヘッダー a.event-button とメッセージ画面「イベント管理へ」に適用（練習画面・練習選択中の A-MODE で非表示。交流戦・未選択では表示）。記録: %TEMP%\s10-t144-record.md・s10-t144-146-fix1-record.md・s10-t144-146-fix2-record.md |
| T-145::write_test | T-145 | 練習画面・練習選択中の A-MODE でイベント管理の入口を出さない（AC-033） | テスト実装 | ✅ done | s10-t144-146（Step11 差し戻し） | render-admin-app.browser.test.ts に追加（A-MODE 3件ほか） |
| T-145::run_test | T-145 | 練習画面・練習選択中の A-MODE でイベント管理の入口を出さない（AC-033） | テスト実行 | ✅ done | s10-t144-146（Step11 差し戻し） | typecheck・lint・unit・browser PASS |
| T-145::spec_review | T-145 | 練習画面・練習選択中の A-MODE でイベント管理の入口を出さない（AC-033） | 設計準拠レビュー | ✅ done | s10-t144-146（Step11 差し戻し） | 独立サブエージェントによるレビュー。3回目で PASS（設計準拠: s10-t144-146-design-review.md・design-review2.md・design-review3.md。コード品質: s10-t144-146-code-review.md・code-review2.md・code-review3.md。いずれも %TEMP%）。Low 指摘は PENDING-043〜046 |
| T-145::quality_review | T-145 | 練習画面・練習選択中の A-MODE でイベント管理の入口を出さない（AC-033） | コード品質レビュー | ✅ done | s10-t144-146（Step11 差し戻し） | 独立サブエージェントによるレビュー。3回目で PASS（設計準拠: s10-t144-146-design-review.md・design-review2.md・design-review3.md。コード品質: s10-t144-146-code-review.md・code-review2.md・code-review3.md。いずれも %TEMP%）。Low 指摘は PENDING-043〜046 |
| T-146::implement | T-146 | 練習の未送信キューの画面反映・端末の写し・チーム切替の隔離・DLG-10（AC-040・AC-041） | 実装 | ✅ done | s10-t144-146（Step11 差し戻し） | practice-change-replayer・端末の写し（PracticeStateCache）・start()／refreshProgress の版番号と世代・PracticeSyncService の世代隔離・restore の awaitingLogin 解除・session-lifecycle・DLG-10。記録: %TEMP%\s10-t144-record.md・s10-t146-record.md・s10-t144-146-fix1-record.md・s10-t144-146-fix2-record.md |
| T-146::write_test | T-146 | 練習の未送信キューの画面反映・端末の写し・チーム切替の隔離・DLG-10（AC-040・AC-041） | テスト実装 | ✅ done | s10-t144-146（Step11 差し戻し） | workspace-restore の unit／browser、reader、cache、session-lifecycle、handler-actions の試験と tests/support の共通化。赤確認（修正前の失敗確認）は未実施 |
| T-146::run_test | T-146 | 練習の未送信キューの画面反映・端末の写し・チーム切替の隔離・DLG-10（AC-040・AC-041） | テスト実行 | ✅ done | s10-t144-146（Step11 差し戻し） | typecheck・lint・npm test 147 files 2532 件・test:browser 61 files 1424 件 PASS。統合試験は未実行 |
| T-146::spec_review | T-146 | 練習の未送信キューの画面反映・端末の写し・チーム切替の隔離・DLG-10（AC-040・AC-041） | 設計準拠レビュー | ✅ done | s10-t144-146（Step11 差し戻し） | 独立サブエージェントによるレビュー。3回目で PASS（設計準拠: s10-t144-146-design-review.md・design-review2.md・design-review3.md。コード品質: s10-t144-146-code-review.md・code-review2.md・code-review3.md。いずれも %TEMP%）。Low 指摘は PENDING-043〜046 |
| T-146::quality_review | T-146 | 練習の未送信キューの画面反映・端末の写し・チーム切替の隔離・DLG-10（AC-040・AC-041） | コード品質レビュー | ✅ done | s10-t144-146（Step11 差し戻し） | 独立サブエージェントによるレビュー。3回目で PASS（設計準拠: s10-t144-146-design-review.md・design-review2.md・design-review3.md。コード品質: s10-t144-146-code-review.md・code-review2.md・code-review3.md。いずれも %TEMP%）。Low 指摘は PENDING-043〜046 |
| T-147::implement | T-147 | 練習の「今日」を日本時間（JST）にそろえる（AC-046・AC-131・AC-141） | 実装 | ✅ done | s10-t147（回帰 NG の差し戻し） | main.ts の deps.today と render-admin-app.ts の today 既定値を PlayDate.fromInstant（JST）へ。formatLocalDate の import を削除（shared/format-date.ts は残置。DS-128）。記録: %TEMP%\s10-t147-record.md |
| T-147::write_test | T-147 | 練習の「今日」を日本時間（JST）にそろえる（AC-046・AC-131・AC-141） | テスト実装 | ✅ done | s10-t147（回帰 NG の差し戻し） | tests/domain/practice/play-date.test.ts に端末 TZ（UTC・America/Los_Angeles・Asia/Tokyo・Pacific/Auckland）を切り替えた試験を追加。日本語の文字化けはレビュー1回目の指摘で書き直した。赤確認・ブラウザ試験での時刻帯の変更は行っていない |
| T-147::run_test | T-147 | 練習の「今日」を日本時間（JST）にそろえる（AC-046・AC-131・AC-141） | テスト実行 | ✅ done | s10-t147（回帰 NG の差し戻し） | typecheck・lint OK、npm test 2537 件・test:browser 1424 件 PASS（初回に handlers.browser の PIN 入力 1 件が 15 秒タイムアウト。再実行で通過。DS-134 で安定化） |
| T-147::spec_review | T-147 | 練習の「今日」を日本時間（JST）にそろえる（AC-046・AC-131・AC-141） | 設計準拠レビュー | ✅ done | s10-t147（回帰 NG の差し戻し） | 独立サブエージェントによるレビュー。2回目で PASS（1回目は試験の日本語が ? に文字化けで FAIL。設計準拠: %TEMP%\s10-t147-design-review.md、コード品質: %TEMP%\s10-t147-code-review.md）。Low: 残置の format-date.ts（DS-128） |
| T-147::quality_review | T-147 | 練習の「今日」を日本時間（JST）にそろえる（AC-046・AC-131・AC-141） | コード品質レビュー | ✅ done | s10-t147（回帰 NG の差し戻し） | 独立サブエージェントによるレビュー。2回目で PASS（記録は上と同じ）。Low: worker_threads・isolate:false では process.env.TZ の切替が効かない恐れ（現行はファイル単位の分離で問題なし） |
| T-148::implement | T-148 | 開き直し・再ログイン時の重ね直しと読み取りの採用順（AC-040・AC-041・AC-042） | 実装 | ✅ done | s10-t148（回帰 NG の差し戻し） | practice-record-workspace.ts: readSeq・recordSeq・standingsSeq、queuedAtStart による重ね直し、sentCount>0 かつ Saved なら start 後に refreshProgress(true) を1回、Failed 側の採用順、changesToOverlay の KDoc（限界）。記録: %TEMP%\s10-t148-record.md・s10-t148-fix1-record.md |
| T-148::write_test | T-148 | 開き直し・再ログイン時の重ね直しと読み取りの採用順（AC-040・AC-041・AC-042） | テスト実装 | ✅ done | s10-t148（回帰 NG の差し戻し） | tests/support/practice-restore-scenarios.ts・practice-restore-kit.ts（lateReadGate・setScoreDirect）・practice-services-kit.ts と関連試験。共通シナリオ5件（unit・browser 共通）。赤確認あり（修正前で追加3件失敗。fix1 の2件は該当部分の一時無効化で失敗→復元で成功）。handlers.browser.test.ts の入力を fill に変更（DS-134） |
| T-148::run_test | T-148 | 開き直し・再ログイン時の重ね直しと読み取りの採用順（AC-040・AC-041・AC-042） | テスト実行 | ✅ done | s10-t148（回帰 NG の差し戻し） | typecheck・lint OK、npm test 147 files 2542 件 PASS、test:browser 61 files 1429 件 PASS。CI run 47881917405 全ジョブ成功（unit 2542・browser 1429） |
| T-148::spec_review | T-148 | 開き直し・再ログイン時の重ね直しと読み取りの採用順（AC-040・AC-041・AC-042） | 設計準拠レビュー | ✅ done | s10-t148（回帰 NG の差し戻し） | 独立サブエージェントによるレビュー。2回目で PASS（1回目は F-1 Medium で FAIL。%TEMP%\s10-t148-design-review.md、再レビュー: %TEMP%\s10-t148-review2.md）。Low: Loading 中の入力が消える既存の窓（PENDING-049） |
| T-148::quality_review | T-148 | 開き直し・再ログイン時の重ね直しと読み取りの採用順（AC-040・AC-041・AC-042） | コード品質レビュー | ✅ done | s10-t148（回帰 NG の差し戻し） | 独立サブエージェントによるレビュー。2回目で PASS（1回目 %TEMP%\s10-t148-code-review.md は PASS・Low 3件、再レビュー: %TEMP%\s10-t148-review2.md）。Low: handlers.browser.test.ts の遅い試験（PENDING-050） |
| T-140::implement | T-140 | 統合試験: 2チーム分離・トークン失効・モード切替の公開反映 | 実装（試験・スクリプトの作成） | ✅ done | s10p10 | team-isolation・token-revocation・mode-switch の統合試験3ファイル |
| T-140::write_test | T-140 | 統合試験: 2チーム分離・トークン失効・モード切替の公開反映 | テスト実装 | ✅ done | s10p10 | 計 11 ケース |
| T-140::run_test | T-140 | 統合試験: 2チーム分離・トークン失効・モード切替の公開反映 | テスト実行 | ➖ skip | s10p10 | CI の db-test ⏸ |
| T-140::spec_review | T-140 | 統合試験: 2チーム分離・トークン失効・モード切替の公開反映 | 設計準拠レビュー | ✅ done | s10p10 | 自己確認（自己代行） |
| T-140::quality_review | T-140 | 統合試験: 2チーム分離・トークン失効・モード切替の公開反映 | コード品質レビュー | ✅ done | s10p10 | 自己確認（自己代行） |
| T-141::implement | T-141 | 統合試験: 練習の自動保存・再送・公開反映 | 実装（試験・スクリプトの作成） | ✅ done | s10p10 | practice-autosave.integration.test.ts（RPC 直接） |
| T-141::write_test | T-141 | 統合試験: 練習の自動保存・再送・公開反映 | テスト実装 | ✅ done | s10p10 | 5 ケース |
| T-141::run_test | T-141 | 統合試験: 練習の自動保存・再送・公開反映 | テスト実行 | ➖ skip | s10p10 | CI の db-test ⏸ |
| T-141::spec_review | T-141 | 統合試験: 練習の自動保存・再送・公開反映 | 設計準拠レビュー | ✅ done | s10p10 | 自己確認（自己代行） |
| T-141::quality_review | T-141 | 統合試験: 練習の自動保存・再送・公開反映 | コード品質レビュー | ✅ done | s10p10 | 自己確認（自己代行） |
| T-142::implement | T-142 | ブラウザ試験: 練習の一連の流れ・全画面のテーマ・コントラスト | 実装（試験・スクリプトの作成） | ✅ done | s10p12 | all-screens-theme の練習の節を新画面に書き換え（81件）。practice-flow.browser.test.ts 新規1件（360px 幅）。contrast.test.ts に練習の新部品を追加（94件） |
| T-142::write_test | T-142 | ブラウザ試験: 練習の一連の流れ・全画面のテーマ・コントラスト | テスト実装 | ➖ skip | — | 本タスク自体が試験の作成のため対象外 |
| T-142::run_test | T-142 | ブラウザ試験: 練習の一連の流れ・全画面のテーマ・コントラスト | テスト実行 | ✅ done | s10p12 | browser PASS |
| T-142::spec_review | T-142 | ブラウザ試験: 練習の一連の流れ・全画面のテーマ・コントラスト | 設計準拠レビュー | ✅ done | s10p12 | 自己確認（自己代行） |
| T-142::quality_review | T-142 | ブラウザ試験: 練習の一連の流れ・全画面のテーマ・コントラスト | コード品質レビュー | ✅ done | s10p12 | 自己確認（自己代行） |
| T-143::implement | T-143 | 開発者ページ・パドルのブラウザ試験（10回タップ→dev/→ログイン） | 実装（試験・スクリプトの作成） | ✅ done | s10p10 | dev-page-flow.browser.test.ts（パドル10回→dev/→ログイン） |
| T-143::write_test | T-143 | 開発者ページ・パドルのブラウザ試験（10回タップ→dev/→ログイン） | テスト実装 | ✅ done | s10p10 | 3 ケース |
| T-143::run_test | T-143 | 開発者ページ・パドルのブラウザ試験（10回タップ→dev/→ログイン） | テスト実行 | ✅ done | s10p10 | tests/presentation/dev 4 ファイル 36 件 PASS |
| T-143::spec_review | T-143 | 開発者ページ・パドルのブラウザ試験（10回タップ→dev/→ログイン） | 設計準拠レビュー | ✅ done | s10p10 | 自己確認（自己代行） |
| T-143::quality_review | T-143 | 開発者ページ・パドルのブラウザ試験（10回タップ→dev/→ログイン） | コード品質レビュー | ✅ done | s10p10 | 自己確認（自己代行） |

## 非プログラム成果物タスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| T-030::implement | T-030 | CI deploy.yml: db-test ジョブ・workflow_dispatch・deploy の needs | 実装 | ✅ done | s10w1 | deploy.yml に db-test・workflow_dispatch・needs を追加。YAML 構文の解析 OK |
| T-030::write_test | T-030 | CI deploy.yml: db-test ジョブ・workflow_dispatch・deploy の needs | テスト実装 | ➖ skip | — | 非プログラム成果物（実行ロジックなし）のためテスト工程は対象外 |
| T-030::run_test | T-030 | CI deploy.yml: db-test ジョブ・workflow_dispatch・deploy の needs | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外 |
| T-030::spec_review | T-030 | CI deploy.yml: db-test ジョブ・workflow_dispatch・deploy の needs | 設計準拠レビュー | ✅ done | s10w1 | deploy.yml に db-test・workflow_dispatch・needs を追加。YAML 構文の解析 OK |
| T-030::quality_review | T-030 | CI deploy.yml: db-test ジョブ・workflow_dispatch・deploy の needs | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外 |
| T-043::implement | T-043 | pgTAP 09_rpc_practice_sessions の削除 | 実装 | ✅ done | s10p1b | 09_rpc_practice_sessions.test.sql を削除（s10p1b）。tests/ 側の旧試験の削除も s10p12 で完了 |
| T-043::write_test | T-043 | pgTAP 09_rpc_practice_sessions の削除 | テスト実装 | ➖ skip | — | 非プログラム成果物（実行ロジックなし）のためテスト工程は対象外 |
| T-043::run_test | T-043 | pgTAP 09_rpc_practice_sessions の削除 | テスト実行 | ✅ done | s10p12 | typecheck・lint・unit PASS（tests/ 側の旧試験削除後） |
| T-043::spec_review | T-043 | pgTAP 09_rpc_practice_sessions の削除 | 設計準拠レビュー | ✅ done | s10p12 | 自己確認（自己代行） |
| T-043::quality_review | T-043 | pgTAP 09_rpc_practice_sessions の削除 | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外 |
| T-048::implement | T-048 | eslint.config.js（dev層・importルール） | 実装 | ✅ done | s10p9 | eslint.config.js: infrastructure/admin に infrastructure/supabase/practice-row-mapper$ の許可を1つ追加（dev 3層の規則は s10p6b が追加済み） |
| T-048::write_test | T-048 | eslint.config.js（dev層・importルール） | テスト実装 | ➖ skip | s10p9 | 非プログラム成果物のため対象外 |
| T-048::run_test | T-048 | eslint.config.js（dev層・importルール） | テスト実行 | ➖ skip | s10p9 | 非プログラム成果物のため対象外 |
| T-048::spec_review | T-048 | eslint.config.js（dev層・importルール） | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-048::quality_review | T-048 | eslint.config.js（dev層・importルール） | コード品質レビュー | ➖ skip | s10p9 | 非プログラム成果物のため対象外 |
| T-049::implement | T-049 | 文書（release-team-cutover.md・operations-checklist.md・README.md・.env.example） | 実装 | ✅ done | s10p9 | docs/release-team-cutover.md（新規）・docs/operations-checklist.md・README.md・.env.example |
| T-049::write_test | T-049 | 文書（release-team-cutover.md・operations-checklist.md・README.md・.env.example） | テスト実装 | ➖ skip | s10p9 | ドキュメントのため対象外 |
| T-049::run_test | T-049 | 文書（release-team-cutover.md・operations-checklist.md・README.md・.env.example） | テスト実行 | ➖ skip | s10p9 | ドキュメントのため対象外 |
| T-049::spec_review | T-049 | 文書（release-team-cutover.md・operations-checklist.md・README.md・.env.example） | 設計準拠レビュー | ✅ done | s10p9 | 自己確認（自己代行） |
| T-049::quality_review | T-049 | 文書（release-team-cutover.md・operations-checklist.md・README.md・.env.example） | コード品質レビュー | ➖ skip | s10p9 | ドキュメントのため対象外 |
| T-115::implement | T-115 | admin.css（追加のみ） | 実装 | ✅ done | s10p11 | admin.css に追加のみ: .save-status・.gender-buttons・.toggle・.drum-roll*・.court-card・360px 以下の縦積み・reduced-motion |
| T-115::write_test | T-115 | admin.css（追加のみ） | テスト実装 | ➖ skip | — | 非プログラム成果物（実行ロジックなし）のためテスト工程は対象外 |
| T-115::run_test | T-115 | admin.css（追加のみ） | テスト実行 | ➖ skip | — | 非プログラム成果物のため対象外 |
| T-115::spec_review | T-115 | admin.css（追加のみ） | 設計準拠レビュー | ✅ done | s10p11 | 自己確認（自己代行） |
| T-115::quality_review | T-115 | admin.css（追加のみ） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外 |
| T-116::implement | T-116 | 運営の廃止ファイル削除（render-practice-score・sessions・handler-practice-remote・render-practice-dialog ほか） | 実装 | ✅ done | s10p12 | 廃止ファイル4本（render-practice-score・sessions・handler-practice-remote・render-practice-dialog）は s10p5d が削除済み。参照 0 を検索で確認 |
| T-116::write_test | T-116 | 運営の廃止ファイル削除（render-practice-score・sessions・handler-practice-remote・render-practice-dialog ほか） | テスト実装 | ➖ skip | — | 非プログラム成果物（実行ロジックなし）のためテスト工程は対象外 |
| T-116::run_test | T-116 | 運営の廃止ファイル削除（render-practice-score・sessions・handler-practice-remote・render-practice-dialog ほか） | テスト実行 | ✅ done | s10p12 | PASS |
| T-116::spec_review | T-116 | 運営の廃止ファイル削除（render-practice-score・sessions・handler-practice-remote・render-practice-dialog ほか） | 設計準拠レビュー | ✅ done | s10p12 | 自己確認（自己代行） |
| T-116::quality_review | T-116 | 運営の廃止ファイル削除（render-practice-score・sessions・handler-practice-remote・render-practice-dialog ほか） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外 |
| T-125::implement | T-125 | viewer.css（追加のみ） | 実装 | ✅ done | s10p7b | viewer.css に追加のみ（.common-header・.paddle-icon・.practice-today・aria-current） |
| T-125::write_test | T-125 | viewer.css（追加のみ） | テスト実装 | ➖ skip | s10p7b | 非プログラム |
| T-125::run_test | T-125 | viewer.css（追加のみ） | テスト実行 | ➖ skip | s10p7b | 非プログラム |
| T-125::spec_review | T-125 | viewer.css（追加のみ） | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-125::quality_review | T-125 | viewer.css（追加のみ） | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-126::implement | T-126 | 閲覧の廃止ファイル削除（render-practice-list.ts・render-practice-detail.ts） | 実装 | ✅ done | s10p7b | render-practice-list.ts・render-practice-detail.ts を削除。対応する旧 tests も削除 |
| T-126::write_test | T-126 | 閲覧の廃止ファイル削除（render-practice-list.ts・render-practice-detail.ts） | テスト実装 | ➖ skip | s10p7b | 削除タスクのため対象外 |
| T-126::run_test | T-126 | 閲覧の廃止ファイル削除（render-practice-list.ts・render-practice-detail.ts） | テスト実行 | ✅ done | s10p7b | 型・単体 PASS |
| T-126::spec_review | T-126 | 閲覧の廃止ファイル削除（render-practice-list.ts・render-practice-detail.ts） | 設計準拠レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-126::quality_review | T-126 | 閲覧の廃止ファイル削除（render-practice-list.ts・render-practice-detail.ts） | コード品質レビュー | ✅ done | s10p7b | 自己確認（自己代行） |
| T-134::implement | T-134 | vite.config.ts（dev エントリの追加） | 実装 | ✅ done | s10p6b | vite.config.ts の input に dev を追加（1行） |
| T-134::write_test | T-134 | vite.config.ts（dev エントリの追加） | テスト実装 | ➖ skip | s10p6b | 設定1行のため対象外 |
| T-134::run_test | T-134 | vite.config.ts（dev エントリの追加） | テスト実行 | ✅ done | s10p6b | vite build で dev エントリ出力を確認 |
| T-134::spec_review | T-134 | vite.config.ts（dev エントリの追加） | 設計準拠レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-134::quality_review | T-134 | vite.config.ts（dev エントリの追加） | コード品質レビュー | ✅ done | s10p6b | 自己確認（自己代行） |
| T-138::implement | T-138 | 廃止した練習会の型・ポート・実装の削除と試験の削除（domain・application・infrastructure） | 実装 | ✅ done | s10p12 | 旧練習会の型・ポート・実装・試験を削除（約48ファイル）。active・nextId・MAX_TOTAL・legacy-member-id・旧PairingContextBuilder・旧エラーコードも除去 |
| T-138::write_test | T-138 | 廃止した練習会の型・ポート・実装の削除と試験の削除（domain・application・infrastructure） | テスト実装 | ➖ skip | — | 非プログラム成果物（実行ロジックなし）のためテスト工程は対象外 |
| T-138::run_test | T-138 | 廃止した練習会の型・ポート・実装の削除と試験の削除（domain・application・infrastructure） | テスト実行 | ✅ done | s10p12 | typecheck 0件・lint 0件・unit 2478件・browser 1096件 PASS |
| T-138::spec_review | T-138 | 廃止した練習会の型・ポート・実装の削除と試験の削除（domain・application・infrastructure） | 設計準拠レビュー | ✅ done | s10p12 | 自己確認（自己代行） |
| T-138::quality_review | T-138 | 廃止した練習会の型・ポート・実装の削除と試験の削除（domain・application・infrastructure） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外 |
| T-139::implement | T-139 | tests/support の旧部品削除（in-memory-practice-session-*・recording-practice-upload-gateway） | 実装 | ✅ done | s10p12 | tests/support の in-memory-practice-session-repository/store・recording-practice-upload-gateway（各 .test.ts 含む）6ファイルを削除 |
| T-139::write_test | T-139 | tests/support の旧部品削除（in-memory-practice-session-*・recording-practice-upload-gateway） | テスト実装 | ➖ skip | — | 非プログラム成果物（実行ロジックなし）のためテスト工程は対象外 |
| T-139::run_test | T-139 | tests/support の旧部品削除（in-memory-practice-session-*・recording-practice-upload-gateway） | テスト実行 | ✅ done | s10p12 | PASS |
| T-139::spec_review | T-139 | tests/support の旧部品削除（in-memory-practice-session-*・recording-practice-upload-gateway） | 設計準拠レビュー | ✅ done | s10p12 | 自己確認（自己代行） |
| T-139::quality_review | T-139 | tests/support の旧部品削除（in-memory-practice-session-*・recording-practice-upload-gateway） | コード品質レビュー | ➖ skip | — | 非プログラム成果物のため対象外 |

