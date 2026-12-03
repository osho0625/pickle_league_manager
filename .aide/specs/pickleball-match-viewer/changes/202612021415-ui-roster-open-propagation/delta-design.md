# 差分設計書: 白テーマ・「今ここ」の文字の削除・全コート一覧の行列表示・名簿の自動作成・OPEN の伝播

> 構成: **索引＋分割ファイル**（メイン＝本ファイル。分割本文は `delta-design-*.md` の8ファイル）。規模が大きい（src 45ファイル・DB マイグレーション2本・新RPC3本・設計書38ファイル・試験約43ファイル超）ため、change-delta-designer-prompt.md の分割判断（300〜500行超・複数の論理的なテーマ・判断に迷ったら分割側）に従った。
> 作成: change-delta-designer-prompt.md（mode: phase4）の手順を、サブエージェントを起動できないため本エージェントが実行した（プロンプトの文言は改変していない）。
> 入力: [change-requirements.md](./change-requirements.md)・[impact-analysis.md](./impact-analysis.md)・[approach.md](./approach.md)、既存設計書（doc-index.md の必須ドキュメント。gui-design.md・infra-interface-design.md・program-structure.md・ubiquitous-language.md・user-requirements.md・layered-architecture.md・system-requirements.md・dev-environment.md は全行、object-design-*.md は該当クラスをコードで確認）、既存コード（変更対象と同じ層。命名・エラー処理・コメントの書き方を確認）。
> 設計系共通スキル（mode: delta）の差分設計結果（広範囲変更のため転記）: [delta-user-requirements.md](./delta-user-requirements.md)・[delta-system-requirements.md](./delta-system-requirements.md)・[delta-gui-design.md](./delta-gui-design.md)・[delta-object-design.md](./delta-object-design.md)・[delta-ddd-modeling.md](./delta-ddd-modeling.md)・[delta-infra-interface.md](./delta-infra-interface.md)・[delta-program-structure.md](./delta-program-structure.md)。
> 修正（fix モード。change-delta-designer-prompt.md の mode: fix）: 既存設計書・実装コードの全行読み直しで見つかった漏れ・矛盾（A: 設計書側の漏れ、B: before の不一致、C: after の矛盾、D: program-structure 4章以降、E: 画面・CSS）を、分割ファイルと delta-*.md に反映した。判断は下の「設計上の判断」#2・#6・#9〜#13。詳細は `.aide/tmp/fs-change-phase2-report.txt` の Step 2「全行読み直しと補完」。
> 既存設計書（`.aide/specs/pickleball-match-viewer/` 配下）・実装コードは変更していない。ルート直下の `object-design-shared-logic-domain.md` は対象外。

## 設計方針

1. **approach.md の決定を、そのまま従う**: 名簿は1つの一覧（上限100名。保存は既存の列のまま、先頭50名を `team=1`・51人目以降を `team=2`）、欠席者は `roster_members.absent_from_round`（NULL 可）、OPEN の伝播と名簿の自動作成は新RPC3本（`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`）で原子的に行う、`admin_assign_rest_player` は同名で再定義、`get_snapshot` は `roster.members`・`roster.absent` を追加（`api_version` は 1）。白テーマは approach.md の配色表とコントラスト比を採用。「今ここ」の置換は approach.md の置換表のとおり。V-ALL は行=ラウンド・列=コートの表（領域内スクロール）。
2. **追加で対応できる部分は追加（OCP）**: 新しい振る舞い（名簿の抽出・OPEN 伝播の計画・伝播の取り消し・行列表の描画）は新規クラス・新規モジュール・新RPC。既存を変えるのは、名簿の定義そのものが変わる部分（`Roster` の型とそれに追従する全層）、「今ここ」の文言、配色。
3. **DB は追加のみ互換**: 既存6本のマイグレーションは編集しない。旧RPC（`admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot`）と `get_snapshot` の `team1`・`team2` は残し、旧フロントのタブが残っても動く。適用は **DB先→フロント**。
4. **ユーザー判断による逸脱を設計に残す**: 今回に限り、ローカル Supabase での `test:db`・`test:integration` を通さずに本番へ適用する。pgTAP・統合試験は作成とレビューまで行い、実行は後日（PENDING-001）。代替の安全策（本番データの dump・試験用イベントでの動作確認スクリプト・旧フロントへ戻す手順）は [delta-design-rollout-tests.md](./delta-design-rollout-tests.md)。
5. **実装コードは書かない**: シグネチャ・処理概要・事前/事後条件・エラー・before→after のみ。SQL も手順の記述にとどめる。

## 修正対象の差分設計

詳細は分割ファイルを参照:

- [delta-design-white-theme.md](./delta-design-white-theme.md) — 配色変数 `:root` の白背景向けの再定義（`--bg #FFFFFF` ほか。新変数 `--accent-surface`・`--err-surface`・`--ok-surface`・`--info-surface`・`--skeleton`）、固定色の変数化、`color-scheme: light`・`<meta name="color-scheme">` の変更、部品ごとの色の使い方（主色の面の白文字6部品の統一・`.notice` の背景・記号「✕」「✓」「▲」の規則化・追加のコントラスト比。REQ-C-001）
- [delta-design-now-here-text.md](./delta-design-now-here-text.md) — 画面の「今ここ」の文字を「現在ラウンド」等へ置換（バナー・バッジ・移動ボタン・運営のステータス行・進行画面の見出し・DLG-2）。視覚的に隠した文字による読み上げ対応（REQ-C-002）
- [delta-design-all-court-table.md](./delta-design-all-court-table.md) — V-ALL をラウンド行×コート列の表へ。`AllView.courtCount` の追加、`render-all.ts` の入口化、領域内スクロール・固定列・固定見出し、自動スクロール判定の対象変更とスクロール位置の保持（`ViewerUiState.allScroll`・`root.dataset.view`・高さの規則。REQ-C-003）
- [delta-design-roster-domain.md](./delta-design-roster-domain.md) — `Roster`（1つの一覧＋欠席者）、`EventSnapshot`・`MatchTable` の休憩者算出、取込検証（名簿照合の廃止・上限100名）のドメイン差分（REQ-C-004・REQ-C-005）。**変更対象6（追加）: 欠席者の「自分の予定」を「欠席」と表示する `ParticipantRound`・`NextMatchFinder`・`view-text.ts`・`render-home.ts`（Step11 OP-04 で発見した設計漏れ。D-080）**
- [delta-design-application-infra.md](./delta-design-application-infra.md) — `AdminCommandGateway` の3操作の入れ替え、`SupabaseAdminCommandGateway`・serializer・`SnapshotMapper`、取込・編集・イベント管理サービス、Undo 操作、`ViewerHomeQuery`
- [delta-design-ui-roster-open.md](./delta-design-ui-roster-open.md) — A-SETTINGS の名簿欄廃止、A-IMPORT の出場者・注記・警告廃止、A-EDIT の OPEN 伝播の案内・欠席者の除外・Undo 一部失敗の通知、V-PICK の1つの一覧、`messageOfIssue` の新RPC対応、取込完了表示（`importResult`）

## 新規追加の設計

- [delta-design-roster-domain.md](./delta-design-roster-domain.md) — 新規: `AbsentEntry`（欠席者）・`RosterExtractor`（出場者の一覧を作るドメインサービス）・`OpenPropagationPlan`（OPEN 伝播の計画）
- [delta-design-db-schema-rpc.md](./delta-design-db-schema-rpc.md) — 新規マイグレーション2本（列 `absent_from_round`・`get_snapshot` の再定義／新RPC3本・補助関数・`admin_assign_rest_player` の再定義）と pgTAP（07 の新規と既存5本の更新）
- [delta-design-all-court-table.md](./delta-design-all-court-table.md) — 新規: `renderAllTable`（`render-all-table.ts`）
- [delta-design-application-infra.md](./delta-design-application-infra.md) — 新規: `RestoreOpenSlotsOperation`、ゲートウェイの `importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` と結果型
- [delta-design-rollout-tests.md](./delta-design-rollout-tests.md) — 新規: 本番の動作確認スクリプト `scripts/smoke-prod-rpc.mjs`、本番適用の手順、旧フロントへ戻す手順、運用手順書・試験・manual-test-plan・PENDING-001・mockups・設計書反映の方針、リスクの対処

## GUI差分
画面レイアウト・UI要素・操作フロー・状態表示の before→after は [delta-gui-design.md](./delta-gui-design.md)（V-HOME・V-ALL・V-PICK・A-PROGRESS・A-EDIT・A-IMPORT・A-SETTINGS・DLG・共通UIルール 4.1〜4.7・要件対応表）。実装の差分は上記の分割ファイル（white-theme・now-here-text・all-court-table・ui-roster-open）。画面遷移図・画面遷移フロー F1〜F17・認証状態・同期状態は変更しない。

## インターフェース影響サマリ

シグネチャ・型の変更について、`src/` と `tests/` を Grep で検索して、全呼び出し元（変更要件のスコープ外を含む）を確認した（検索語: `restPlayersOf`・`assignRestPlayer`・`namesNotIn`・`allNames(`・`teamOf(`・`Roster.parse/of/EMPTY`・`.team1`・`.team2`・`replaceRoster`・`replaceMatchTable`・`.openSlot(`・`RestoreSlotNameOperation`・`saveRoster`・`RosterDraft`・`SaveRosterOutcome`・`PickerTeam`・`PickerView`・`.teams`・`rosterWarning`・`missingFromRoster`・`NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED`・`splitRosterText`・`team1Roster`・`team2Roster`）。`team1`・`team2` は `TeamNames`（チーム名）にも同名のプロパティがあり、こちらは変更しない（Grep の結果から区別した）。

| 変更するシグネチャ・型 | 変更内容 | 呼び出し元（src。Grep 結果） | tests の影響 | 後方互換 |
|---|---|---|---|---|
| `Roster`（`team1`・`team2`・`teamOf`・`parse`・`of(team1, team2)`） | チーム別 → `members`・`absent`。`parse`・`teamOf`・`team1`・`team2` 削除。`of(members, absent?)`・`fromStoredTeams`・`activeAt`・`isAbsentAt`・`absentFromRoundOf` 追加 | `snapshot-mapper.ts`（`Roster.of`）、`viewer-home-query.ts`（`.team1`・`.team2`）、`admin-rpc-payload-serializer.ts`（`.team1`・`.team2`）、`settings-form.ts`（`.team1`・`.team2`）、`event-admin-service.ts`（`Roster.parse`）、`match-table.ts`（`allNames`・`contains`）、`event-snapshot.ts`（`allNames`）、`handler-actions.ts` 127行（`allNames`） | `tests/support/domain-builders.ts`（`buildRoster(team1, team2)` の組み立て）、`roster.test.ts`・`match-table.test.ts`・`viewer-home-query.test.ts` ほか多数 | なし（内部 API の変更。呼び出し元はすべて本変更で書き換える） |
| `MatchTable.restPlayersOf(round, roster)`・`assignRestPlayer(ref, name, roster)` | シグネチャ不変。欠席者を除く | `event-snapshot.ts`・`match-table-edit-service.ts`・`handler-actions.ts`（`restPlayersOf` の戻りを候補にする）・`round-overview-builder.ts`（`snapshot.restPlayersOf`） | `match-table.test.ts` 等の期待値 | 互換（欠席者がいない名簿では結果が同じ） |
| `MatchTable.namesNotIn(roster)` | 削除 | `event-admin-service.ts`（`saveRoster` 内のみ） | `match-table.test.ts` の該当試験を削除 | 削除（呼び出し元も削除） |
| `MatchTableImportValidator.validate(eventId, rows, settings, roster)` | 名簿引数を削除 → `validate(eventId, rows, settings)` | `match-table-import-service.ts` | `match-table-import-validator.test.ts`（49箇所）ほか | 破壊的（呼び出し元は1か所） |
| `ImportIssueCode`・`ImportSummary` | `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` 削除、`ROSTER_TOO_LARGE`・`rosterCount` 追加 | `messages.ts`（`messageOfImportIssue`）、`render-import.ts`、`match-table-import-report.ts` | validator・report・`messages.test.ts` | 破壊的（呼び出し元は本変更で更新） |
| `AdminCommandGateway`（`replaceRoster`・`replaceMatchTable`・`openSlot` → `importMatchTable`・`openSlotFromRound`・`restoreOpenSlots`） | 3操作の入れ替え。`ReplaceMatchTableOutcome` → `ImportMatchTableOutcome` | `event-admin-service.ts`（`replaceRoster`）、`match-table-import-service.ts`・`restore-match-table-operation.ts`（`replaceMatchTable`）、`match-table-edit-service.ts`（`openSlot`）、実装 `supabase-admin-command-gateway.ts` | `supabase-admin-command-gateway.integration.test.ts`・`.browser.test.ts`、`match-table-edit-service.*`・`match-table-import-service.*`・`event-admin-service.*`・`restore-operations.browser.test.ts`。`tests/support/integration-seeder.ts`・`integration-seed.ts` は旧RPC（`admin_replace_roster`・`admin_replace_match_table`）を直接呼ぶため、旧RPC が残る限り変更不要 | 破壊的（ポート。呼び出し元は本変更で更新） |
| `EventAdminService.saveRoster`・`RosterDraft`・`SaveRosterOutcome` | 削除 | `handler-forms.ts`（設定保存時の呼び出し） | `event-admin-service.*` の該当試験を削除 | 削除 |
| `MatchTableImportService`（`ImportCommitResult.rosterCount` 追加。`ImportPreview` は変更しない） | 項目の追加 | `render-import.ts`・`handler-forms.ts`（取込の呼び出し）・試験 | `match-table-import-service.*` | 互換（項目の追加） |
| `MatchTableImportService` のコンストラクタ | `matchTableRepository: MatchTableRepository` → `eventRepository: EventRepository`（commit 直前に snapshot を再取得して、上書き前の試合表と名簿・欠席者を同じ時点の値として保持するため。C-1） | `src/presentation/admin/main.ts:86`、`tests/application/admin/match-table-import-service.browser.test.ts:40`・`.integration.test.ts:57`、`tests/presentation/admin/handlers.integration.browser.test.ts:66`、`tests/support/admin-handler-kit.ts:51` | 同左（呼び出し元の試験） | 破壊的（呼び出し元は5か所。本変更で更新） |
| `MatchTableEditService.openSlot(snapshot, ref)` → `openSlot(snapshot, ref, onUndoSkipped?)` の動作・`EditOutcome.openedSlotCount`・`EditWarning` に `'ABSENT_PLAYER'` | 追加（第3引数は省略可） | `handler-actions.ts`（`openSlot`・`renameSlot`）、`render-dialog.ts` | `match-table-edit-service.*` | 互換（追加。`openSlot` の副作用は伝播に変わる） |
| `RestoreSlotNameOperation` | 削除 → `RestoreOpenSlotsOperation`（新規。`onSkipped?` を持つ。RPC 成功なら一部が戻せなくても例外にしない。C-2） | `match-table-edit-service.ts`（唯一の呼び出し元） | `restore-operations.browser.test.ts` | 削除 |
| `RestoreMatchTableOperation` のコンストラクタ | `previousRoster: Roster` を追加（値は commit 直前に再取得した名簿・欠席者） | `match-table-import-service.ts`（唯一の呼び出し元） | `restore-operations.browser.test.ts` | 破壊的（呼び出し元は1か所） |
| `ViewerUiState`（型。閲覧の `handlers.ts` が公開） | 項目 `allScroll: { top, left }` の追加（必須項目） | `src/presentation/viewer/main.ts:50`（初期化）、`handlers.ts`、`ViewerUiState` のリテラルを作る試験・キット（実装WFで Grep して全件） | 同左 | 破壊的（型に必須項目を追加。リテラルを作る箇所は本変更で更新） |
| `AdminUiState.importResultRounds`（運営の `ui-state.ts` 48行・初期値73行） | `importResult: { rounds, rosterCount } \| null` に一本化。**あわせて `undoSkipped: boolean`（初期値 false）を追加**（OPEN 化の Undo で戻せなかった枠があったことを、`undoLast` の通知へ伝えるフラグ。QA1回目 D-1。`handler-actions.ts` の `openSlot`・`undoLast` が使う。`AdminUiState` のリテラルを作る試験・キットも更新） | `render-import.ts`（props `resultRoundCount` 18行・表示71行）、`render-admin-app.ts`（139行）、`handler-forms.ts`（34行のリセット・72行の代入）、`ui-state.ts`（48・73行） | `render-import.*`・`handler-forms.*` | 破壊的（呼び出し元は本変更で更新） |
| `ButtonSpec`（`render-dialog.ts` の内部型） | `describedBy?: string` を追加（DLG-4 の説明文の関連づけ） | `render-dialog.ts` の `button()` のみ | `render-dialog.*` | 互換（省略可の項目の追加） |
| `PickerView`・`PickerTeam`・`ViewerHomeQuery.buildPicker` | `teams` → `names`。`PickerTeam` 削除 | `render-picker.ts`・`handlers.ts`（`isRosterName`） | `viewer-home-query.test.ts`・`render-picker.browser.test.ts` | 破壊的（呼び出し元は本変更で更新） |
| `AllView.courtCount` | 項目の追加 | `render-all.ts`→`render-all-table.ts` | `viewer-home-query.test.ts`・`render-all.browser.test.ts` | 互換（追加） |
| `SettingsFormValues`（`team1Roster`・`team2Roster`）・`splitRosterText`・`SettingsUiState.rosterWarning`・`newSettingsState` の `extras` | 削除 | `settings-form.ts`・`handler-forms.ts`・`handlers.ts`・`render-settings.ts`・`render-admin-app.ts`・`ui-state.ts` | `settings-form.test.ts`・`handler-forms.*`・`render-settings.*`・`render-admin-app.*` | 削除 |
| `SnapshotMapper.toRoster`（非公開）・`AdminRpcPayloadSerializer.roster` の戻り `RosterPayload` | 新形・旧形の読み取り／`{members, absent}` へ | `snapshot-mapper.ts`・`supabase-admin-command-gateway.ts` | `snapshot-mapper.test.ts`・`admin-rpc-payload-serializer.test.ts`・`tests/fixtures/get-snapshot.json` | 互換（旧形も読める） |
| `get_snapshot`（SQL）・`admin_assign_rest_player`（SQL） | 再定義（フィールドの追加／欠席者の拒否） | 全閲覧・運営の読み取り（`SupabaseEventRepository`・`SupabaseMatchTableRepository`）、`assignRestPlayer` | pgTAP 03・05 | 互換（追加のみ。旧フロントは無視して動く） |
| `ParticipantRound`（`participant-round.ts`）・`UpcomingLine.kind`・`NextMatchCardKind`・`VIEWER_MESSAGES`（`absentNow`・`absentBadge` を追加） | `Absent` の追加（`Match`・`Rest` の2種→3種）、`'absent'` カードと「欠席」バッジの追加（Step11 OP-04 で発見した設計漏れ。D-080） | `next-match-finder.ts`（`participantRound`）、`view-text.ts`（`toLines`・`toUpcoming`・`describeNextMatch`）、`render-home.ts`（カード・この後の予定の行）。`NextMatchResult`・`ViewerHomeQuery` はコード変更なし | `next-match-finder.test.ts`・`viewer-home-query.test.ts`・`view-text.test.ts`・`render-home.browser.test.ts` | 互換（型の追加。欠席の記録が無い人の結果は従来と同じ） |
| 文言（`VIEWER_MESSAGES.nowLabel`・`moveToCurrent`・バナー・運営のステータス行・見出し・DLG-2） | 「今ここ」→「現在ラウンド」等 | `render-app.ts`・`render-home.ts`・`render-all.ts`・`handlers.ts`・`render-admin-app.ts`・`render-progress.ts`・`render-dialog.ts` | 各描画の browser 試験の期待文字列 | 破壊的（文言。画面の文字） |

- 検索の結果、本変更で変えるシグネチャの呼び出し元は、上表のとおり（impact-analysis.md の「シグネチャ変更の波及追跡」の9組と一致し、`MatchTableEditService.openSlot` 系・Undo 系・ViewerHomeQuery 系の追加分を補った）。上表に無い呼び出し元は見つからなかった。
- **（Step11 OP-04 で発見した設計漏れ。D-080 で修正）`NextMatchFinder`・`participant-round.ts`・`view-text.ts`・`render-home.ts` は変更あり**。当初は「`NextMatchFinder` は `EventSnapshot` の休憩者の算出経由のため変更不要」としたが、本人向けの「自分の予定」の組み立ては休憩者の算出を通らず、欠席者の欠席開始以降が「休憩」と表示された（U-3・UR-003 に反する）。`ParticipantRound` に `Absent` を追加し、`NextMatchFinder` が名簿の欠席者の記録（`roster.isAbsentAt`）を直接参照する。`ViewerHomeQuery`・`NextMatchResult` はコード変更なし（型の要素が3種になるだけ）。詳細は [delta-design-roster-domain.md](./delta-design-roster-domain.md) 変更対象6。
- 変更なし（確認済み）: `RoundSwitchService`・`AdminWorkspace`・`AdminSession`・`ViewerSyncService`・`RoundOverviewBuilder`・`EventRepository`/`MatchTableRepository`/`EventChangeNotifier` のポート・`events`・`matches`・`app_state` のテーブル定義。

## 更新が必要な設計資料

既存設計書を直接変更していない。実装WFの設計同期で、次のとおり更新する（詳細な before→after は設計系共通スキルの差分ファイルと、各分割ファイル）。

| 設計資料（`.aide/specs/pickleball-match-viewer/` 配下） | 更新内容 | 差分の出典 |
|---|---|---|
| user-requirements.md | UR-033〜036 の追加、UR-005・011・012・013・017・019・027 の変更、用語定義（名簿・欠席者・今ここ） | delta-user-requirements.md |
| system-requirements.md | 3.1 の名簿の項目、6.1 の取込検証、7章のログ例 | delta-system-requirements.md |
| gui-design.md | 概要の設計判断、2.1〜2.4・2.6・2.8〜2.11・2.14、3.3・3.4、4.1・4.2・4.4・4.6・4.7、5章の対応表、6章の申し送り | delta-gui-design.md |
| object-design-shared-logic-domain.md・object-design-shared-logic-infrastructure.md・object-design-admin-page-application.md・object-design-admin-page-infrastructure.md・object-design-viewer-page-application.md | `Roster`・`AbsentEntry`・`RosterExtractor`・`OpenPropagationPlan`・`EventSnapshot`・`MatchTable`・取込検証・`AdminCommandGateway`・取込/編集/イベント管理サービス・Undo 操作・`ViewerHomeQuery`・`SnapshotMapper`・serializer・gateway 実装 | delta-object-design.md・delta-design-roster-domain.md・delta-design-application-infra.md |
| function-spec-admin-page.md・function-spec-viewer-page.md・function-spec-supabase-schema-and-rpc.md・function-spec-shared-logic.md（影響があれば） | 画面描画関数（`renderAllTable` の追加・`splitRosterText` の削除・文言）、SQL 関数（新RPC3本・`get_snapshot`・`admin_assign_rest_player`・補助関数） | delta-design-ui-roster-open.md・delta-design-all-court-table.md・delta-design-db-schema-rpc.md |
| infra-interface-design.md | RPC 一覧（W11〜W13）・`get_snapshot` の JSON 契約・`roster_members` の列・マイグレーション7・8・権限・ER図・ゲートウェイの実装方針・実装WFで検証する事項 | delta-infra-interface.md |
| ubiquitous-language.md・layered-architecture.md | 欠席者・出場者の一覧・OPEN の伝播・名簿の再定義・「現在ラウンド」の表示統一／責務定義・コンポーネント一覧・DDD 分析の記述 | delta-ddd-modeling.md |
| program-structure.md・program-design-index.md・program-artifact-list.md（影響があれば） | 追加・削除ファイル、migrations 8本・pgTAP 07、scripts、関数件数 | delta-program-structure.md |
| system-architecture.md・development-plan.md・planning-proposal.md・tech-references/csv-column-format.md・match-time-calculation.md | 名簿の説明（チーム別→1つの一覧）、ダークテーマ・「今ここ」の記述、取込検証の名簿照合（B2）の記述 | delta-design-roster-domain.md（名簿の定義）・delta-design-now-here-text.md |
| usecases 配下（UC-001・004・005・006・014・015・018・020・021・022・023・024・033・list・analysis） | UC-024（名簿の登録・変更）の廃止または改訂、UC-015 の名簿警告の削除、UC-020 の伝播・欠席者、UC-006 の文言、UC-014・016 の名簿自動作成と Undo | delta-design-ui-roster-open.md・delta-design-roster-domain.md |
| testing/manual-test-plan.md | MT-020〜026 の追加 | delta-design-rollout-tests.md |
| pending-issues.md | PENDING-001 の対象 1・3 へ追記 | delta-design-rollout-tests.md |
| doc-index.md | 新規・更新内容の反映（後処理の doc-index-maintenance） | 実装WFの設計書反映 |
| `docs/operations-checklist.md`（設計書ではなく運用文書。リポジトリ直下の `docs/`） | マイグレーション8本・適用順序と動作確認・当日運用の注記 | delta-design-rollout-tests.md |

## 設計上の判断（approach.md に明記が無く、本差分設計で決めた点）

| # | 判断 | 理由 | 確認が要る相手 |
|---|---|---|---|
| 1 | `RestoreSlotNameOperation` を**削除**し、`RestoreOpenSlotsOperation` に置き換える（approach.md は「変更」と記載） | 呼び出し元が `MatchTableEditService.openSlot` だけで、OPEN 化が常に伝播（件数1を含む）になるため、未使用になる。YAGNI | Step3（ユーザー承認）。問題があれば残して併存も可 |
| 2 | **（C-2 で改訂）** OPEN 伝播の取り消し（`restoreOpenSlots`）が成功し `skipped_count > 0` のときは**例外にしない**。`RestoreOpenSlotsOperation.undo()` は `Promise<void>` のまま、`onSkipped(skippedCount)` を呼ぶ。画面側は、`onSkipped` で `AdminUiState.undoSkipped` を立てるだけにし、`undoLast` が「元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした」（`kind: 'info'`）の**1件の通知**を出す（通知欄は1件だけで `ctx.notify` が上書きするため、`onSkipped` の中で別に通知すると直後の「元に戻しました」で消える。QA1回目 D-1）。`UndoRegistry` は成功扱いで操作を破棄する（再試行させない）。RPC 自体の失敗（通信・PIN）は既存どおり（操作を保持して例外） | 戻せた枠は戻っており、競合メッセージ＋再取得（旧案: `Conflict` を送出）では「取り消しに失敗した」と誤解させ、再試行でも結果が変わらない。通知先は `openSlot` の省略可の第3引数で渡す（`UndoableOperation`・`UndoRegistry` の型は変えない） | Step3 |
| 3 | `AllView` に `courtCount` を追加（見出し行の列数を「イベントのコート数分」にするため） | `RoundOverview.matches` はラウンドごとの使用コートのみで、列数がずれるため | — |
| 4 | V-ALL の領域のスクロール位置を `ViewerUiState.allScroll` で保持し、再描画後に復元する | 領域は再描画のたびに作り直され、位置が先頭に戻るため（現行のページスクロールは再描画で保たれる） | — |
| 5 | `private.match_table_issues` として、`admin_replace_match_table` の検証を新しい補助関数に写す（既存RPC は編集しない） | 既存6本は編集しない方針。重複は将来の修正マイグレーションで解消できる | — |
| 6 | **（C-1 で改訂）** 取込の Undo で戻す名簿・欠席者は、**commit 直前に `EventRepository.loadById` で再取得した snapshot** の値（試合表と同じ時点）にする。プレビュー（`ImportPreview`）には名簿を持たせない（表示先が無く、Undo にも使わないため。QA1回目 D-3）。「名簿を変える操作は取込以外に無い」という前提の文言は撤回する。`MatchTableImportService` のコンストラクタは `matchTableRepository` を `eventRepository` に置き換える | OPEN 化が欠席者の記録を変えるため、プレビュー後に名簿が変わりうる。既存ポート（`EventRepository.loadById`）だけで足り、`MatchTableRepository` の契約を広げない | Step3 |
| 7 | `MatchTableImportValidator` のコンストラクタに `RosterExtractor`（既定値あり）を受け取る | 既存の `new MatchTableImportValidator()` の呼び出しを変えずに済む | — |
| 8 | 新しい通知「R{n}以降の{名前}の枠を{N}件OPENにしました」を `ctx.notify` で出す | Undo トーストは従来どおり出る。件数を運営に見せるため | — |
| 9 | **（C-3）** `OpenPropagationPlan.absentFromRound` は「表示用の目安」とし、欠席の開始ラウンドの確定値は RPC の結果（`least(coalesce(previous, p_round), p_round)`）。画面は RPC 成功後の `get_snapshot` 再取得で更新する | すでに欠席記録がある人を後のラウンドで OPEN にしても、開始ラウンドは小さい方を保つ（DB の規則）。計画の値を画面状態に使うと食い違う | — |
| 10 | **（C-4）** `admin_open_slot_from_round` は、再送後の**状態**は冪等だが**戻り値**は初回と同じにならない（`name: null` 等）。通信結果が不明なときは再送せず Undo を登録せず、再読み込みして画面で確認する | 初回の戻り値（Undo の元データ）は再送では得られないため | — |
| 11 | **（C-5）** サーバーが `VALIDATION`（`field: roster`・`TOO_LONG`）で取込を拒否したときも、取込前の画面エラー（`ROSTER_TOO_LARGE`）と同じ文言を出す。`messageOfIssue` に `field` を見る分岐を足し、既知の `field`（`roster`・`slots`・`previousAbsentFromRound`・`name`）は専用文言、未知の `field` は汎用文言「入力内容に誤りがあります（再読み込みしてやり直してください）」（A-7） | 二重防御で到達したときに、利用者が同じ理由を同じ言葉で知るため。内部の項目名を画面に出さない | — |
| 12 | **（E-2）** 白テーマの配色: `.now-banner` など主色の面に白文字を載せる6部品（`.now-banner`・`.tab[aria-selected]`・`.badge.now`・`.chip.on`・`.name-button[aria-pressed]`・`.tabbar a.on`）を「`--accent` 地＋`--bg`（白）文字」（6.70:1）に統一し、コントラスト試験の対象にする。`.notice.ok/.error/.info` に `--ok-surface`・`--err-surface`・`--info-surface` の背景を付ける。記号「✕」「✓」「▲」は既存ルールではなく、この変更で CSS の `::before` として規則化する（文字列は変えない）。`.btn.secondary` の背景は `var(--bg)`。**`--info` が `--highlight`（自分の名前の背景）に載る組み合わせは node の相対輝度計算で 4.77:1（4.5:1 以上）のため色の調整は不要**（`--info`/`--accent-surface` 4.81:1 も合格） | 部品ごとに配色の方針が違うことと、使われない新変数を避ける。計算値で合否を確かめた | — |
| 13 | **（E-3）** V-ALL の高さは `renderApp` が付ける `root.dataset.view`（ローディング・失敗では解除）を目印に `.app[data-view='all']` に書く（`100vh` の次に `100dvh` を宣言）。移動ボタンは固定位置のままで、領域の `padding-bottom` で最終行との重なりを避ける（横スクロールバーとの重なりは許容）。手動スクロールの判定は `wheel`・`touchmove`・`keydown` のみで、`scroll` では `userScrolled` を立てない。`ViewerUiState` に `allScroll` を追加（`main.ts` 50行の初期化とリテラルを使う試験も更新） | 領域内スクロールでも、自動スクロール自体を手動と取り違えないため。型への必須項目の追加はリテラルの全箇所に及ぶため | — |

## 完了条件の自己チェック（DONE 報告前）

**ファイル存在チェック**
- [x] `{changes_dir}/delta-design.md`（本ファイル）が作成されている
- [x] 分割した場合、各分割ファイル `delta-design-white-theme.md`・`now-here-text.md`・`all-court-table.md`・`roster-domain.md`・`db-schema-rpc.md`・`application-infra.md`・`ui-roster-open.md`・`rollout-tests.md` が作成されている
- [x] メインファイルの「修正対象の差分設計」「新規追加の設計」が索引（リンク一覧）で、各分割ファイルへのリンクと一行サマリが記載されている

**セクション網羅性チェック**
- [x] 設計方針、新規追加、既存変更、GUI差分、インターフェース影響サマリ、更新が必要な設計資料が記載されている
- [x] 既存変更の各項目に before / after / 変更理由の3点セットが記載されている（分割ファイルの各変更対象）
- [x] インターフェース影響サマリが記載されている（変更なしの確認も明記）

**品質チェック**
- [x] before → after 形式を守っている
- [x] 各既存変更に変更理由を明記している
- [x] シグネチャ変更の呼び出し元を Grep で検索し、サマリに記載した（スコープ外のファイルを含む）
- [x] 既存設計書を直接変更していない（`.aide/specs/pickleball-match-viewer/` 配下の設計書・実装コードは無変更。作成・変更したのは `{changes_dir}` 配下のファイルのみ）

**approach.md の反映の対応表**
| approach.md の項目 | 反映先 |
|---|---|
| 名簿100名上限・先頭50名 team=1・51人目以降 team=2 | delta-design-roster-domain.md 1-1・delta-design-db-schema-rpc.md 2-1 |
| `absent_from_round` 列 | delta-design-db-schema-rpc.md 1-1 |
| 新RPC3本・`admin_assign_rest_player` の再定義 | delta-design-db-schema-rpc.md 2-1〜2-4、delta-infra-interface.md 2.1〜2.3 |
| `get_snapshot` の `members`・`absent` 追加 | delta-design-db-schema-rpc.md 1-2、delta-infra-interface.md 3.4 |
| 白テーマの配色表・コントラスト比 | delta-design-white-theme.md、delta-gui-design.md 4.2 |
| 「今ここ」の置換文言（#1〜#10） | delta-design-now-here-text.md |
| V-ALL の行列表（構造・固定・スクロール・現在ラウンド・自分の名前・件数・未登録） | delta-design-all-court-table.md |
| OPEN 伝播の規則（起点・範囲・原子性・欠席者・Undo・ドメイン側・案内） | delta-design-roster-domain.md 4、delta-design-db-schema-rpc.md 2-2・2-3、delta-design-application-infra.md 5・7、delta-design-ui-roster-open.md 3 |
| 名簿の自動作成の規則（抽出・誰が作るか・名前の分け方・運営の画面編集との関係・取込時の効果・入力欄・取込検証・既存イベント・V-PICK） | delta-design-roster-domain.md 1・2・5、delta-design-db-schema-rpc.md 2-1、delta-design-ui-roster-open.md 1・2・4 |
| 取込の Undo は名簿・欠席者も復元（未決(a)） | delta-design-application-infra.md 4・7 |
| 本番適用手順・動作確認・旧フロントへ戻す手順 | delta-design-rollout-tests.md 変更対象1〜3 |
| リスク R1〜R9 | delta-design-rollout-tests.md「リスクの扱い」 |
| 試験（作成とレビューまで／実行する試験） | delta-design-db-schema-rpc.md 変更対象4、delta-design-rollout-tests.md 変更対象5 |
| PENDING-001 への追記方針 | delta-design-rollout-tests.md 変更対象7 |
| 設計書・運用文書・mockups・manual-test-plan | 上の「更新が必要な設計資料」、delta-design-rollout-tests.md 変更対象4・6・8・9 |
