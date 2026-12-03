# 影響範囲分析（更新版・Phase 2 Step6）

> 位置づけ: Phase 1 の軽量版を、QA APPROVED 済みの差分設計（delta-design.md＋分割8本＋delta-*.md 7本）に基づいて再精査した更新版。
> 作成: change-impact-reviewer-prompt.md を、サブエージェントを起動できないため本エージェントが手順どおり実行した（文言は改変していない）。
> 追跡方法: `src`・`tests`・`scripts`・`mockups`・`supabase`・`docs` の298ファイルをスクリプト（`C:\Users\00200406281\AppData\Local\Temp\sig-grep.ps1`）で44パターン検索し、結果ファイル（`sig-grep-summary.txt`・`sig-grep-detail.txt`・`sig-agg.txt`）を読んで記載した。
> 読み込んだ設計: delta-design.md・分割8本・delta-*.md（object-design・program-structure・infra-interface は見出しと本文の該当部分）・approach.md・change-requirements.md・Phase 1 版・user-requirements.md・system-requirements.md・dev-environment.md・doc-index.md。

## 変更種別
両方（追加と変更）。変更: 配色・文言・全コート一覧の表示形式・名簿の作り方（チーム別→1つの一覧）・OPEN化の挙動（1枠→以降のラウンドへ伝播）。追加: 欠席者の保持、名簿の自動作成と OPEN 伝播と復元の新RPC3本、新クラス（`AbsentEntry`・`RosterExtractor`・`OpenPropagationPlan`・`RestoreOpenSlotsOperation`）、`renderAllTable`、本番の動作確認スクリプト。

## Phase 1 からの変更点（要約）
| # | 区分 | 内容 |
|---|---|---|
| 1 | 確定 | DB変更は「必要」から具体設計に確定: マイグレーション2本（列 `roster_members.absent_from_round` と `get_snapshot` の再定義／新RPC3本・補助関数・`admin_assign_rest_player` の再定義）。名簿の上限100名は既存制約（`team in (1,2)`・`position 0〜49`）を変えず、先頭50名を `team=1`、51人目以降を `team=2` に保存する。既存6本は編集しない |
| 2 | 確定 | 取込の Undo は名簿・欠席者も復元する（未決(a)）。復元用の名簿は commit 直前に `EventRepository.loadById` で再取得した値（`MatchTableImportService` のコンストラクタが `matchTableRepository` → `eventRepository` に変わる） |
| 3 | 追加（Phase 1 に無い変更対象） | `ViewerUiState.allScroll`（必須項目の追加）、`AdminUiState.undoSkipped` と `importResultRounds` → `importResult`、`ButtonSpec.describedBy`、`AllView.courtCount`、`PickerView.teams` → `names`、`EditWarning` の `ABSENT_PLAYER`、`EditOutcome.openedSlotCount`、`MatchTableEditService.openSlot` の第3引数、`RestoreMatchTableOperation` のコンストラクタ引数、`messageOfIssue` の `field` 分岐、`root.dataset.view` |
| 4 | 方針の変更 | `RestoreSlotNameOperation` は「変更」ではなく**削除**し `RestoreOpenSlotsOperation` に置き換える（呼び出し元が1か所のみで、OPEN化が常に伝播になるため）。`ImportPreview.previousRoster` は設けない |
| 5 | 訂正（Phase 1 では変更対象としたが変更不要と判明） | `tests/support/integration-seed.ts`・`integration-seeder.ts`（旧RPC `admin_replace_roster`・`admin_replace_match_table` を直接呼ぶため、旧RPCが残る限り変更不要）、`scripts/verify-db-concurrency.mjs`（旧RPCだけを使う。変更不要）、`supabase-event-change-notifier.ts`（コメントのみ。変更不要） |
| 6 | 新規ファイル（Phase 1 は「追加」と記したのみ） | src: `absent-entry.ts`・`roster-extractor.ts`・`open-propagation-plan.ts`・`restore-open-slots-operation.ts`・`render-all-table.ts`。削除: `restore-slot-name-operation.ts`。DB: マイグレーション7・8、pgTAP 07。scripts: `smoke-prod-rpc.mjs`。tests: 各新規クラスの試験・`contrast.test.ts`・全画面の「今ここ」不在試験 |
| 7 | 運用上の前提の追加 | ユーザー判断で、ローカル Supabase の `test:db`・`test:integration` を通さずに本番へ適用する（PENDING-001 に後日実行を記録）。代替: 適用前の dump・適用直後の `smoke-prod-rpc.mjs`・旧フロントへ戻す手順。ゲートウェイを要する application 層の振る舞いは今回検証できない（リスク R10） |
| 8 | 呼び出し元の追加 | 下の「シグネチャ変更の追跡結果」の「Phase 1 未検出」列。主なもの: ゲートウェイを直接呼ぶ統合試験3ファイル、`ViewerUiState` のリテラル3か所、`MatchTableImportService` の呼び出し5か所（うち3か所は未検出）、`ui-state.test.ts` |

## アクター視点の影響

### 影響を受けるユースケース
- UC-005（全ラウンド・全コートの一覧）— REQ-C-003: 表示形式が行列表になる。内容（組み合わせ・時刻・休憩者）は変えない（AC-007）
- UC-006（現在ラウンドの把握）— REQ-C-002: 「今ここ」の文字を消す。色・太い枠・「▶」・`aria-current` と自動スクロールは残す
- UC-018（現在ラウンドの直接切替）— DLG-2 の文言「今ここを…に切り替えます」を置き換える
- UC-001・UC-002・UC-004（名前選択・欠席または未登録の表示）— 名簿が試合表由来になる。V-PICK がチーム見出しなしの1つの一覧（欠席者も含む）になる。UR-003 の判定（試合表に名前が無ければ「欠席または未登録」）は変わらない
- UC-014・UC-016（取込・上書き取込）— 取込のたびに名簿を自動作成する。上書き取込の Undo は名簿・欠席者も戻す
- UC-015（取込前の問題検出）— 名簿照合の警告（`NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED`）を廃止。名簿100名超過のエラー `ROSTER_TOO_LARGE` を追加
- UC-020（欠席者の名前を消してOPEN）— 操作ラウンド以降の同名枠を自動でOPENにし、欠席者として記録する。Undo は伝播分をまとめて戻す。一部が戻せないときは1件の通知
- UC-021（OPEN枠への休憩者割当）— 休憩者の算出と割当候補から欠席者を除く（クライアントとDBの二重防御）
- UC-022（名前の変更）— 1枠のみ（伝播しない。AC-008）。警告に「欠席として記録されています」（`ABSENT_PLAYER`）が加わる
- UC-023・UC-024（設定変更・名簿の登録）— A-SETTINGS の名簿欄を廃止。UC-024 は廃止または大幅改訂。表示名の注記（UR-027）は A-IMPORT へ移す
- UC-010・UC-028（QR）— 白背景でQRが読めることの実機確認（AC-007。MT-026）
- UC-033（不正入力の拒否）— 名簿入力の検証が消えるため記述を見直す
- 全画面（V-HOME・V-ALL・V-PICK・V-STATE・A-LOGIN・A-PROGRESS・A-EDIT・A-IMPORT・A-SETTINGS・A-SHARE・A-EVENTS・DLG・トースト）— 白テーマ化（REQ-C-001）
- 関連する要件: UR-005・UR-011・UR-012・UR-013・UR-016・UR-017・UR-019・UR-027（記述を更新。delta-user-requirements.md）

### 影響を受けるアクター
- 参加者（閲覧）— 白背景、全コート一覧が行列表、V-PICK がチーム別でなくなる、「今ここ」文字が消える。操作手順は変えない
- 運営者 — 名簿を別入力しなくなる、OPEN化が以降のラウンドへ波及する、取込画面に出場者数と注記、進行画面の文言変更、白背景の画面
- 開発者（運用・UC-037）— マイグレーション7・8を DB先→フロントの順で適用、本番の動作確認スクリプトの実行と試験用イベントの削除、問題時に旧フロントへ戻す手順、PENDING-001 の後日実行
- 欠席者として扱われる人 — 休憩者の一覧にも割当候補にも出ない（U-3）。V-PICK には出る

## プログラム構成視点の影響

### 変更対象ファイル（src）
差分設計（delta-design*.md・delta-program-structure.md）に基づく。Phase 1 版からの差分を「Phase 1 比」に示す。
| ファイル | 変更種別 | 変更概要 | Phase 1 比 |
|---|---|---|---|
| src/domain/event/roster.ts | 変更 | `members`・`absent`、`of(members, absent?)`、`fromStoredTeams`、`activeAt`・`isAbsentAt`・`absentFromRoundOf`。`parse`・`teamOf`・`team1`・`team2` 削除。上限100名 | 同じ |
| src/domain/event/absent-entry.ts・roster-extractor.ts | 新規 | `AbsentEntry`・`RosterExtractor` | 新規が確定 |
| src/domain/event/event.ts | 変更（型追従のみ） | `replaceRoster`・`isRosterMember` | 同じ |
| src/domain/event/event-snapshot.ts | 変更 | 試合表が無いときは `roster.activeAt(round)`（欠席者を除く） | 同じ |
| src/domain/match-table/match-table.ts | 変更 | `restPlayersOf` が `activeAt` から算出。`namesNotIn` 削除 | 同じ |
| src/domain/match-table/open-propagation-plan.ts | 新規 | `OpenPropagationPlan` | 新規が確定 |
| src/domain/match-table-import/match-table-import-validator.ts | 変更 | `validate(eventId, rows, settings)`、`RosterExtractor` を既定値付きで受け取る、`ROSTER_TOO_LARGE`、`ImportSummary.rosterCount` | 同じ |
| src/domain/match-table-import/import-issue.ts | 変更 | `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` 削除、`ROSTER_TOO_LARGE` 追加 | 同じ |
| src/domain/match-table-import/match-table-import-report.ts | 変更 | `ImportSummary` に `rosterCount` | 「可能性」→確定 |
| src/domain/query/round-overview-builder.ts | 変更なし | `snapshot.restPlayersOf` 経由で欠席者が除かれる | 「軽微」→変更不要 |
| src/application/admin/ports/admin-command-gateway.ts | 変更 | 旧3メソッド→ `importMatchTable`・`openSlotFromRound`・`restoreOpenSlots`。結果型3つ | 同じ |
| src/application/admin/event-admin-service.ts | 変更 | `saveRoster`・`RosterDraft`・`SaveRosterOutcome` 削除 | 同じ |
| src/application/admin/match-table-import-service.ts | 変更 | コンストラクタ `matchTableRepository` → `eventRepository`、commit 直前に再取得、`ImportCommitResult.rosterCount` | 追加（ctor の変更） |
| src/application/admin/match-table-edit-service.ts | 変更 | `openSlot(snapshot, ref, onUndoSkipped?)`、`EditOutcome.openedSlotCount`、`EditWarning` に `ABSENT_PLAYER` | 同じ（第3引数が追加） |
| src/application/admin/undo/restore-open-slots-operation.ts | 新規 | `RestoreOpenSlotsOperation`（`onSkipped?`） | 新規が確定 |
| src/application/admin/undo/restore-slot-name-operation.ts | 削除 | `RestoreOpenSlotsOperation` に置き換え | 「変更」→削除 |
| src/application/admin/undo/restore-match-table-operation.ts | 変更 | コンストラクタに `previousRoster`、`undo` が `importMatchTable` を呼ぶ | 同じ |
| src/application/admin/undo/undoable-operation.ts | 変更（コメントのみ） | 実装クラス一覧のコメント（3行目）に `RestoreSlotNameOperation` | **新規に検出** |
| src/application/viewer/viewer-home-query.ts | 変更 | `PickerView.names`・`PickerName`（`PickerTeam` 削除）、`AllView.courtCount` | 同じ |
| src/infrastructure/supabase/snapshot-mapper.ts | 変更 | `toRoster`: `members`・`absent`（新形）／`team1`・`team2`（旧形）の両方を読む | 同じ |
| src/infrastructure/admin/admin-rpc-payload-serializer.ts | 変更 | `roster()` の戻り `{members, absent}` | 同じ |
| src/infrastructure/admin/supabase-admin-command-gateway.ts | 変更 | 新RPC3本の呼び出し、`slotRefPayload`、`p_roster` は null のときキーを送らない | 同じ |
| src/infrastructure/supabase/supabase-event-change-notifier.ts | 変更なし | コメントのみ（`roster_members` を購読しない旨は不変） | 「確認」→変更不要 |
| src/presentation/viewer/render-all.ts・render-all-table.ts | 変更・新規 | `renderAll` は入口だけ（シグネチャ不変）。表は `renderAllTable`（新規） | 同じ |
| src/presentation/viewer/handlers.ts | 変更 | `ViewerUiState.allScroll`、`scroll` は領域のキャプチャで受ける、`scrollToCurrentRound`・`updateMoveButton`、`isRosterName`、`SCROLL_KEYS` に左右キー | 同じ |
| src/presentation/viewer/main.ts | 変更 | 50行の `ViewerUiState` 初期化に `allScroll` | **新規に検出** |
| src/presentation/viewer/render-app.ts | 変更 | バナー `nowText` を子要素で組み立て、`root.dataset.view` の設定・解除 | 同じ |
| src/presentation/viewer/view-text.ts・render-home.ts・render-picker.ts | 変更 | 文言、バッジ、チーム見出し廃止 | 同じ |
| src/presentation/admin/render-admin-app.ts・render-progress.ts・render-dialog.ts | 変更 | 「今ここ」の置換、`importResult` の受け渡し、`ButtonSpec.describedBy`・DLG-4 の説明文 | 同じ |
| src/presentation/admin/render-settings.ts・settings-form.ts・handler-forms.ts・handlers.ts・ui-state.ts | 変更 | 名簿欄・`splitRosterText`・`rosterWarning` 等の削除。`importResult` 一本化、`undoSkipped` 追加 | 同じ |
| src/presentation/admin/render-import.ts・messages.ts | 変更 | 出場者数・注記・`ROSTER_TOO_LARGE`・`messageOfIssue` の `field` 分岐 | 同じ |
| src/presentation/admin/handler-actions.ts | 変更 | DLG-5 の候補・警告、OPEN化の通知、`undoLast` の通知1件化、`EditWarning` の対応づけ（163行） | 同じ |
| src/presentation/admin/main.ts | 変更 | `MatchTableImportService` に `eventRepository` を渡す。86行以外で使わない `matchTableRepository`（64行）と `SupabaseMatchTableRepository` の import（28行）を削除 | **新規に検出** |
| src/presentation/admin/handler-dispatch.ts | 変更なし | `openSlot`・`assignRestPlayer` は処理関数の名前の参照だけ（シグネチャ不変） | 確認のみ |
| src/presentation/styles/base.css・viewer.css・admin.css・index.html・admin/index.html | 変更 | 白テーマ、行列表、`.visually-hidden`、`color-scheme: light` | 同じ |
| src/presentation/admin/render-qr-code.ts | 確認のみ | QR色（黒地に白）は白背景で適合。実機確認 MT-026 | 同じ |

### 変更対象ファイル（DB・スクリプト・運用）
| ファイル | 変更種別 | 変更概要 | Phase 1 比 |
|---|---|---|---|
| supabase/migrations/<timestamp>_roster_absent_column.sql | 新規（7本目） | 列 `absent_from_round`、`get_snapshot` の再定義（`members`・`absent` 追加） | 確定 |
| supabase/migrations/<timestamp>_rpc_import_and_open_propagation.sql | 新規（8本目） | `admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`・補助関数2・`admin_assign_rest_player` の再定義 | 確定 |
| supabase/tests/database/07_rpc_roster_import_and_open_propagation.test.sql | 新規 | 新RPC・補助関数の許可/拒否・原子性・冪等性・往復 | 確定 |
| supabase/tests/database/01・03・04・05・06（5本） | 変更 | 権限、`get_snapshot` の新旧フィールド、旧RPC互換、`admin_assign_rest_player` の欠席者拒否 | 同じ（02 は変更なし） |
| scripts/smoke-prod-rpc.mjs | 新規 | 本番の動作確認（試験用イベントだけを使う）。`npm run lint` の対象 | 新規が確定 |
| scripts/verify-db-concurrency.mjs | 変更なし | 旧RPC（`admin_replace_roster`・`admin_replace_match_table`・`admin_assign_rest_player`）だけを使う。旧RPCが残るため無影響 | 「可能性」→変更不要 |
| docs/operations-checklist.md | 変更 | 12・24・32・141行の「6本/6件」→8、4-2 の逸脱の注記、3章の運営への案内、8章のチェック表 | 同じ |
| mockups/（admin-edit・admin-import・admin-progress・admin-settings・admin-share・viewer-all・viewer-home・viewer-name-picker・style.css・admin.css） | 変更（再作成） | 「今ここ」13箇所（8ファイル）、白テーマ、行列表、名簿欄廃止。`mockups/style.css` 12行の `.teams` は閲覧ヘッダーのモック用クラスで `PickerView.teams` とは無関係 | 同じ |

### 変更対象ファイル（tests）
呼び出し元の検索（下の追跡結果）で確認したファイル。★は Phase 1 の表に無かったもの。
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| tests/support/domain-builders.ts | 変更 | `buildRoster(team1, team2)`（54行で `Roster.of`）・`Roster.EMPTY`（85行）。ヘルパーを1つの一覧＋欠席者の組み立てに変えれば、利用側12ファイル32箇所の多くは吸収できる |
| tests/domain/event/roster.test.ts・event.test.ts・event-snapshot.test.ts | 変更 | 名簿の型、`activeAt`・`isAbsentAt`・`fromStoredTeams`、`teamOf`・`parse` の削除 |
| tests/domain/match-table/match-table.test.ts | 変更 | `restPlayersOf`・`assignRestPlayer`、`namesNotIn`（250〜263行）の削除 |
| tests/domain/match-table-import/match-table-import-validator.test.ts（49箇所）・match-table-import-report.test.ts | 変更 | 名簿引数・名簿照合の削除、`ROSTER_TOO_LARGE`・`rosterCount` |
| tests/domain/query/next-match-finder.test.ts・tests/application/viewer/viewer-home-query.test.ts | 変更 | `Roster` の組み立て、`PickerView`（96〜124行）・`AllView.courtCount` |
| tests/application/admin/event-admin-service.browser.test.ts・.integration.test.ts | 変更 | `saveRoster` の試験を削除 |
| tests/application/admin/match-table-edit-service.test.ts・.browser.test.ts・.integration.test.ts | 変更・追加 | OPEN伝播、`ABSENT_PLAYER`、`openedSlotCount` |
| tests/application/admin/match-table-import-service.browser.test.ts・.integration.test.ts | 変更 | コンストラクタ（`eventRepository`）、commit 直前の再取得、名簿照合の警告の削除 |
| tests/application/admin/undo/restore-operations.browser.test.ts | 変更 | `RestoreSlotNameOperation` の削除、`RestoreOpenSlotsOperation`・`RestoreMatchTableOperation` |
| ★tests/application/admin/undo/restore-slot-name-operation.integration.test.ts | 削除（`RestoreOpenSlotsOperation` の統合試験へ置換） | `gateway.openSlot` 2回・`RestoreSlotNameOperation` 6回 |
| ★tests/application/admin/undo/restore-match-table-operation.integration.test.ts | 変更 | `gateway.replaceMatchTable` 3回（32・44・67行）、`RestoreMatchTableOperation` のコンストラクタ5回（34・47・57・70・73行） |
| ★tests/application/admin/authorized-command-executor.integration.test.ts | 変更 | 41行 `gateway.replaceMatchTable` → `importMatchTable` |
| tests/infrastructure/supabase/snapshot-mapper.test.ts・supabase-event-repository.integration.test.ts・supabase-event-change-notifier.integration.test.ts・tests/fixtures/get-snapshot.json | 変更 | `roster` の新旧の形。notifier の試験は seeder（旧RPC）経由のため変更不要の見込み |
| tests/infrastructure/admin/admin-rpc-payload-serializer.test.ts・supabase-admin-command-gateway.browser.test.ts・.integration.test.ts | 変更・追加 | 新RPCの引数・戻り、旧3メソッドの削除 |
| tests/presentation/viewer/render-all.browser.test.ts・render-app.browser.test.ts・render-home.browser.test.ts・render-picker.browser.test.ts・handlers.browser.test.ts・handlers.integration.browser.test.ts | 変更・追加 | 行列表、「今ここ」不在、`PickerView.names`（render-picker 119行のリテラル）、`ViewerUiState` のリテラル（★handlers.browser 53行・★handlers.integration 49行に `allScroll`） |
| tests/presentation/admin/render-admin-app.*・render-dialog.*・render-settings.*・render-import.*・settings-form.test.ts・handler-forms.*・handler-actions.*・handler-support.*・messages.test.ts・template-csv.test.ts | 変更 | 文言、名簿欄の削除、`importResult`、`ROSTER_TOO_LARGE` |
| ★tests/presentation/admin/ui-state.test.ts | 変更 | 15〜17行の初期状態の期待値（`importResultRounds: null` → `importResult: null`、`undoSkipped: false` の追加） |
| tests/presentation/admin/handlers.integration.browser.test.ts | 変更 | 66行 `MatchTableImportService` のコンストラクタ、14・52行の未使用になる `matchTableRepository`、162行の文言 |
| ★tests/support/admin-handler-kit.ts・admin-service-kit.ts | 変更 | 51行 `new MatchTableImportService(…, kit.matchTableRepository, …)` を `kit.repository`（EventRepository）に |
| tests/support/integration-seed.ts・integration-seeder.ts・integration-fixture.ts | 変更不要（確認） | 旧RPC `admin_replace_roster`・`admin_replace_match_table` を直接呼ぶ。旧RPCが残る限り無影響。新RPCで作った名簿を検証する試験には新RPCを呼ぶ投入ヘルパーを追加 |
| tests/presentation/admin/handler-dispatch.browser.test.ts | 変更不要（確認） | `newSettingsState(buildSnapshot())`（1引数。`extras` は省略可のまま） |
| tests/scripts/ | 変更なし（確認） | 配信物検査は配色に依存しない |
| 新規 | 追加 | `absent-entry.test.ts`・`roster-extractor.test.ts`・`open-propagation-plan.test.ts`・`RestoreOpenSlotsOperation` の試験・`render-all-table.browser.test.ts`・`contrast.test.ts`・全画面の「今ここ」不在試験・新ゲートウェイ操作の統合試験・pgTAP 07 |

### 設計書（.aide/specs/pickleball-match-viewer/）
Phase 1 の38ファイルの内訳は変わらない（delta-design.md「更新が必要な設計資料」と同じ）。追加の確認: `object-design-*.md` は設計時に全行読み、delta-object-design.md に反映済み。ルート直下の `object-design-shared-logic-domain.md` は対象外。`doc-index.md` は後処理で更新。

### 依存関係（変更対象を参照しているファイル。Phase 1 版を実検索で更新）
| ファイル | 依存内容 | 影響の可能性 |
|---|---|---|
| src/presentation/admin/main.ts（62〜86行） | `MatchTableImportService`・`EventAdminService` の組み立て | 高（コンストラクタの変更。★未使用になる `matchTableRepository` の削除が要る） |
| src/presentation/admin/handler-support.ts | `MatchTableImportService`・`UndoRegistry`・`AdminUiState` を型として参照（6・8・17・25・34・143行） | 低（型のみ。シグネチャ不変） |
| src/application/admin/admin-workspace*.ts・viewer-sync-service.ts | `EventSnapshot`（名簿を含む）の保持 | 低（名簿の型変更に追従するが、これらは `Roster` のメソッドを直接呼ばない） |
| src/infrastructure/supabase/supabase-event-repository.ts・supabase-match-table-repository.ts・read-query.ts | `get_snapshot` の呼び出し・`SnapshotMapper` | 中（戻りのフィールド追加。マッパーが新旧の両方を読む） |
| src/domain/query/next-match-finder.ts・participant-round.ts | `EventSnapshot` の休憩者の算出 | **中（Step11 OP-04 で発見した設計漏れにより訂正）**: 当初は「`participant-round.ts` は名簿を直接参照しない。`restPlayersOf` 経由で低」としたが誤り。本人向けの予定は `restPlayersOf` を通らず、欠席者の欠席開始以降が「休憩」と表示された（U-3・UR-003 に反する）。`ParticipantRound` に `Absent` を追加し、`NextMatchFinder` が `roster.isAbsentAt` を直接参照する（D-080。delta-design-roster-domain.md 変更対象6）。波及先: `view-text.ts`（`toLines`・`toUpcoming`・`describeNextMatch`）・`render-home.ts`。`ViewerHomeQuery`・`NextMatchResult` はコード変更なし |
| src/domain/query/round-overview-builder.ts（35行）→ render-edit.ts・render-events.ts・render-progress.ts・render-all.ts | `snapshot.restPlayersOf(round)` の結果 | 低（引数・戻りの型は不変。結果から欠席者が除かれる） |
| scripts/lib/dist-check.mjs・check-dist.mjs | 配信物の検査 | 低（新規ファイルも検査対象に含まれることを確認） |
| .github/workflows/deploy.yml | 変更対象外。DBマイグレーションはCIで適用しない | 低 |

## シグネチャ変更の追跡結果（Iron Law。スコープ内外を問わず src・tests・scripts・mockups を全件検索）
検索: `src`・`tests`・`scripts`・`mockups`・`supabase`・`docs` の298ファイル・44パターン。「件数」は定義を除く呼び出し・参照行。★ は Phase 1 の「シグネチャ変更の波及追跡」・「依存関係」の表に無かった呼び出し元（未検出）。

| # | 変更するシグネチャ（before → after） | 呼び出し元 src（ファイル:行） | 呼び出し元 tests・scripts・mockups | 未検出（★）と対応 |
|---|---|---|---|---|
| S1 | `Roster.parse(team1Lines, team2Lines)` 削除、`Roster.of(team1, team2)` → `of(members, absent?)`、`Roster.fromStoredTeams` 追加 | `parse`: event-admin-service.ts:140（1件）。`of`: snapshot-mapper.ts:88（1件）。settings-form.ts:57 はコメントのみ | tests 57行/12ファイル（roster.test 18、validator.test 26、match-table.test 3、domain-builders 2、他 event.test・match-table-edit-service.test・import-service.browser・viewer-home-query.test・serializer.test・gateway.integration・template-csv.test・render-picker.browser 各 1） | ★ template-csv.test.ts:53（`Roster.EMPTY` を validate に渡す）。いずれも本変更で書き換え |
| S2 | `Roster.team1`・`team2` 削除（→ `members`・`absent`）。`TeamNames.team1/team2` と `.team1/.team2` CSS クラスは別物で変更なし | viewer-home-query.ts:108・109、admin-rpc-payload-serializer.ts:68、settings-form.ts:35・36（計5行/3ファイル） | roster.test 5行（17・18・28・84・85）、event-admin-service.integration:121、gateway.integration:132・133、snapshot-mapper.test:83・84（と 47〜49 の JSON 変異）、supabase-event-repository.integration:52・53（計14行/6ファイル）。integration-seed.ts:50 は `SEEDED_ROSTER.team1`（定数）で影響なし | 未検出なし（supabase-event-repository.integration.test.ts は Phase 1 記載済み）。TeamNames 系（team-names.ts:17、viewer-home-query:121・122、serializer:79・80、settings-form:30・31、render-app.browser:89・90）は対象外と確認 |
| S3 | `Roster.teamOf(name)` 削除（`contains` で代替） | roster.ts 内部のみ（外部の呼び出し 0件） | roster.test.ts:111–113（3件） | なし |
| S4 | `Roster.allNames()`（意味は「members 全員」。欠席者を含む）。休憩者・候補の用途は `activeAt(round)` へ | event-snapshot.ts:33、match-table.ts:103（`namesNotIn` 内）、handler-actions.ts:127（DLG-5 候補 → `activeAt`） | event-snapshot.test:47、roster.test:102 | なし |
| S5 | `Roster.contains/isEmpty/size`（シグネチャ不変。`size` は members 件数） | match-table-edit-service.ts:43、viewer-home-query.ts:111、event.ts:159、match-table.ts:153・157、validator.ts:170・176（名簿照合とともに削除）、handler-actions.ts:110・113 | event-admin-service.integration 3、event.test 3、roster.test 4、gateway.integration 2 | なし（挿入した `ABSENT_PLAYER` の判定は `isAbsentAt` を新設） |
| S6 | tests ヘルパー `buildRoster(team1, team2)`（tests 内部。型の取り扱いが変わる） | — | 32行/12ファイル（domain-builders.ts:53・58、roster.test 4、validator.test 4、event.test 4、gateway.integration 4、match-table-edit-service.browser 2・.test 2、import-service.browser 2、match-table.test 2、serializer.test 2、handler-forms.browser 2、render-all.browser 2） | このヘルパーを組み直せば大部分を吸収できる |
| S7 | `MatchTable.restPlayersOf(round, roster)`・`EventSnapshot.restPlayersOf(round)`（引数・戻り不変。欠席者を除く） | match-table-edit-service.ts:132・133、event-snapshot.ts:31・33、match-table.ts:101・145、round-overview-builder.ts:35、handler-actions.ts:99（計9行/5ファイル） | 17行/4ファイル（match-table-edit-service.browser 6・.integration 1、event-snapshot.test 4、match-table.test 6） | なし。結果が変わるため期待値を確認。`RoundOverview` 経由の表示（render-edit・render-progress・render-events・render-all）は型不変 |
| S8 | `MatchTable.assignRestPlayer(ref, name, roster)`（シグネチャ不変。欠席者を `NotRestPlayerError`）、ゲートウェイ `assignRestPlayer`（不変） | match-table-edit-service.ts:117、120、122、match-table.ts:141、port:83、gateway.ts:122、handler-actions.ts:168・181、handler-dispatch.ts:4・50（名前の参照のみ） | 35行/8ファイル（match-table.test 12、edit-service.browser 6・.integration 6、gateway.integration 4・.browser 2、handler-actions.browser 4、next-match-finder.test 1）。scripts/verify-db-concurrency.mjs:106（SQL 名のみ） | なし |
| S9 | `MatchTable.namesNotIn(roster)` 削除 | event-admin-service.ts:147（1件。`saveRoster` 内）、定義 match-table.ts:152 | match-table.test.ts:250・254・259・263（4件） | なし |
| S10 | `MatchTableImportValidator.validate(eventId, rows, settings, roster)` → `validate(eventId, rows, settings)`、コンストラクタに `RosterExtractor`（既定値付き） | match-table-import-service.ts:77（1件）。`new MatchTableImportValidator()`（引数なし）は main.ts:86 で変更不要 | validator.test.ts:29（ラッパー経由で約40箇所の呼び出し、49行に名簿）、template-csv.test.ts:53。`new MatchTableImportValidator()` は import-service.browser:42・.integration:59、handlers.integration.browser:66、admin-handler-kit:51、template-csv:53 で変更不要 | ★ template-csv.test.ts:53。validator.test.ts:38・74・280 の `summary` の `toEqual({rowCount, roundCount, usedCourtCount})` は `rosterCount` 追加で失敗する（期待値の更新が必要。下の S11） |
| S11 | `ImportIssueCode` から `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` 削除、`ROSTER_TOO_LARGE` 追加、`ImportSummary.rosterCount` 追加 | import-issue.ts:18・20、validator.ts:171・178、messages.ts:137・141（計6件/3ファイル）。`ImportSummary`: report.ts:6・17・27、validator.ts:5・213。**★ `ImportSummary` を直接組み立てるリテラル2か所: validator.ts:234（空の結果）、match-table-import-service.ts:39 `EMPTY_SUMMARY`（118行で使用）。`rosterCount` を足さないと型エラー** | 17件/7ファイル（validator.test 5、messages.test 4、render-import.browser 3、import-service.browser 2・.integration 1、report.test 1、handler-forms.browser 1）。`summary` の期待値・入力リテラル: validator.test:38・74・280、import-service.browser:77・147、handler-forms.browser:54、report.test:7（`SUMMARY` 定数。型エラー） | ★ src リテラル2か所（validator.ts:234、match-table-import-service.ts:39）、tests の `summary` リテラル・期待値7か所（`toEqual` は `rosterCount` 追加で失敗、report.test の定数は型エラー） |
| S12 | `AdminCommandGateway.replaceRoster`（削除） | event-admin-service.ts:146（1件）、定義 port:68・gateway.ts:92 | gateway.browser:34・44、gateway.integration 6件。seeder メソッド `replaceRoster`（notifier.integration:93、integration-seed:50、seeder:56）は旧RPCを直接呼ぶ別物で変更不要 | なし |
| S13 | `AdminCommandGateway.replaceMatchTable` / `ReplaceMatchTableOutcome` → `importMatchTable(pin, eventId, table, roster\|null)` / `ImportMatchTableOutcome` | match-table-import-service.ts:108、restore-match-table-operation.ts:33（計2件）、定義 port:43・74、gateway.ts:6・46・103 | gateway.browser:36・44、gateway.integration 7件、★restore-match-table-operation.integration:32・44・67、★authorized-command-executor.integration:41。seeder 経由（round-switch-service.integration:104、notifier.integration:147、integration-seed:52）は旧RPCで変更不要 | ★ 既存ゲートウェイを直接呼ぶ統合試験2ファイル（上記）。書き換えを delta-task-list に入れる |
| S14 | `AdminCommandGateway.openSlot` 削除 → `openSlotFromRound(pin, eventId, ref)` / `OpenFromRoundOutcome` | match-table-edit-service.ts:104（1件）、定義 port:80・gateway.ts:117 | gateway.browser:38・44、gateway.integration:199・210・211・228、★restore-slot-name-operation.integration:29・45。`MatchTable.openSlot`（ドメイン・不変）は match-table.ts:131、match-table.test 6、next-match-finder.test:146 | ★ restore-slot-name-operation.integration.test.ts |
| S15 | `AdminCommandGateway` を実装・利用する型（メソッド名の入れ替え。メソッド数は10のまま） | 実装は `SupabaseAdminCommandGateway` の1クラスのみ。型参照: admin-session.ts:3・28、event-admin-service.ts:3・67、match-table-edit-service.ts:3・61、match-table-import-service.ts:3・60、round-switch-service.ts:3・25、restore-match-table-operation.ts:2・23、restore-round-operation.ts:2・23、restore-slot-name-operation.ts:2・25 | テスト側の偽物（fake）実装は0件（tests では gateway.browser.test.ts:2・27 だけ。ダミー禁止方針と一致） | なし（round-switch・admin-session は変更不要） |
| S16 | `EventAdminService.saveRoster`・`RosterDraft`・`SaveRosterOutcome` 削除 | handler-forms.ts:184・189（`saveRoster` 呼び出し・`missingFromRoster`）、定義 event-admin-service.ts 8行 | event-admin-service.browser 5件、.integration 8件 | なし |
| S17 | `MatchTableImportService` のコンストラクタ: `matchTableRepository` → `eventRepository`。`ImportCommitResult.rosterCount` 追加 | src 1件: presentation/admin/main.ts:86。★main.ts:64 の `matchTableRepository` と 28 行の import が未使用になる | import-service.browser:40（`kit.matchTableRepository`）、.integration:57（54・60 行に `SupabaseMatchTableRepository`）、handlers.integration.browser:66（14・52 行に未使用化）、admin-handler-kit.ts:51（`kit.repository` を使えばよい）。計4件 | ★ main.ts の未使用 const・import、admin-handler-kit.ts:51、handlers.integration.browser:14・52。ctor の渡し場所 5つは delta-design.md に記載済みだが Phase 1 に無かった |
| S18 | `MatchTableImportService.analyze/commit` の中身（シグネチャ不変）、`ImportCommitResult`・`ImportPreview` を参照する側 | handler-forms.ts:33・38・44・59・71・78、handler-actions.ts:51・307、render-import.ts:1・14・38・44・103、render-admin-app.ts:139、ui-state.ts:1・29・46・71（`rosterCount` 追加のみ。`ImportPreview` は不変） | handler-forms.browser 17、render-import.browser 7、handler-actions.browser:114、ui-state.test:15、import-service.browser:174 | ★ ui-state.test.ts（下の S22） |
| S19 | `MatchTableEditService.openSlot(snapshot, ref)` → `openSlot(snapshot, ref, onUndoSkipped?)`、`EditOutcome.openedSlotCount` 追加（必須）、`EditWarning` に `'ABSENT_PLAYER'` | handler-actions.ts:136・144（`openSlot` を呼ぶ唯一の経路）、handler-actions.ts:163（`warning === 'NOT_IN_ROSTER' ? … : DUPLICATE_TEXT` の三項式。新しい警告を重複の文言と誤表示する）、`NO_CHANGE`（edit-service.ts:25）、handler-dispatch.ts:12・101（名前の参照のみ） | edit-service.browser 5件・.integration 5件・handler-actions.browser 5件（`openSlot`）、edit-service.test:22・40・.integration:59（`findRenameWarnings`） | ★ handler-actions.ts:163 の三項式（警告の種類が増えると分岐が足りない） |
| S20 | `RestoreSlotNameOperation` 削除 → `RestoreOpenSlotsOperation`（新規。`(executor, gateway, eventId, name, slots, previousAbsentFromRound, onSkipped?)`） | match-table-edit-service.ts:4・105（1件）、undoable-operation.ts:3（コメント） | restore-operations.browser:7・66、restore-slot-name-operation.integration 全体（6件） | ★ undoable-operation.ts:3 のコメント、restore-slot-name-operation.integration.test.ts |
| S21 | `RestoreMatchTableOperation` のコンストラクタに `previousRoster: Roster` を追加 | match-table-import-service.ts:110（1件） | restore-operations.browser:67、★restore-match-table-operation.integration:34・47・57・70・73（5件） | ★ restore-match-table-operation.integration.test.ts |
| S22 | `UndoRegistry`・`UndoableOperation`（型・メソッドは変更なし。挙動: OPEN化の Undo は RPC 成功なら一部が戻せなくても成功扱い） | 22件/10ファイル（undo-registry.ts、edit/import/round-switch サービス、handler-support.ts:8・24、main.ts:10・78 ほか） | 48件/10ファイル（undo-registry.test 23 ほか）。型不変のため変更不要 | なし（確認のみ） |
| S23 | `ViewerUiState` に `allScroll: { top, left }` を追加（必須項目） | `ViewerUiState` のリテラル: viewer/main.ts:50（1件）。定義 handlers.ts:10、型参照 handlers.ts:30、main.ts:15 | リテラル: handlers.browser.test.ts:53（`newUi`）、handlers.integration.browser.test.ts:49。型参照: handlers.browser:15・52・59・64、handlers.integration.browser:13・39（`lastCurrentRound` を読む行 169–182 は影響なし） | ★ リテラル3か所すべて（Phase 1 に記載なし）。型エラーで検出される |
| S24 | `AdminUiState.importResultRounds: number\|null` → `importResult: { rounds, rosterCount }\|null`、`undoSkipped: boolean` 追加、`SettingsUiState.rosterWarning` 削除 | ui-state.ts:48・73（初期値）、render-admin-app.ts:139、render-import.ts:18・71（`resultRoundCount`）、handler-forms.ts:34・72。`AdminUiState` のリテラルは ui-state.ts:61 `createAdminUiState` の1か所のみ（他は型参照: handlers.ts:10・16、handler-support.ts:17・34・143、render-admin-app.ts:22・31） | handler-forms.browser:55・109・113・173、render-import.browser:38・40・173、★ui-state.test.ts:15–17。型参照: handlers.browser:5・26、handlers.integration.browser:19・45、admin-handler-kit:12・19（`createAdminUiState` 経由で変更不要） | ★ ui-state.test.ts |
| S25 | `ButtonSpec`（render-dialog.ts の内部型）に `describedBy?` 追加 | render-dialog.ts:39・48（非 export・`button()` のみ） | render-dialog.browser（DLG-4 の試験を追加） | なし |
| S26 | `PickerView { teams: PickerTeam[] }` → `{ names: PickerName[] }`、`PickerTeam` 削除、`buildPicker` の戻り | viewer-home-query.ts:50・56・58・102、render-picker.ts:1・9・26・42・54、viewer/handlers.ts:70（`isRosterName`）、render-app.ts:126（戻りを渡すだけで変更不要） | viewer-home-query.test:96–124（13件）、render-picker.browser:19・118・119（119行は `{...view, teams:[...]}` のリテラル）。`mockups/style.css:12` の `.teams` は無関係 | なし |
| S27 | `AllView` に `courtCount` を追加 | 生成 viewer-home-query.ts:39・92、消費 render-all.ts:1・83（→ render-all-table.ts）、render-app.ts:81（渡すだけ） | viewer-home-query.test:69–90（5件・`buildAll`）、render-all.browser:26。`AllView` のリテラルは 0件 | なし |
| S28 | `renderAll(view, selected)`（シグネチャ不変・中身を `renderAllTable` へ）、`roundCard`・`courtRow`・`restLine` 削除 | render-app.ts:82（1件）、render-all.ts:65・83・91 | render-all.browser 7件（構造の期待値を書き換え） | なし |
| S29 | `SettingsFormValues.team1Roster/team2Roster`、`splitRosterText`、`SettingsUiState.rosterWarning`、`newSettingsState` の `extras.rosterWarning` 削除 | handler-forms.ts 16件、settings-form.ts 10件、render-settings.ts 6件、ui-state.ts 5件、handlers.ts 5件（9・33・40・41・163）、render-admin-app.ts:151（計43件/6ファイル） | handler-forms.browser 11、settings-form.test 13、render-settings.browser 6、render-admin-app.browser 2、handler-dispatch.browser 2（`newSettingsState(buildSnapshot())` の1引数で変更不要）（計34件/5ファイル） | なし（確認のみ） |
| S30 | `SnapshotMapper.toRoster`（非公開）、`AdminRpcPayloadSerializer.roster()` の戻り `RosterPayload`（`{team1,team2}` → `{members, absent}`） | snapshot-mapper.ts:84・88（`toRoster`）、serializer.ts:16・49・52・67、gateway.ts:19・64・92・93（`replaceRoster` で削除）。`SnapshotMapper` の生成側（supabase-event-repository.ts:7・19、supabase-match-table-repository.ts:6・18、admin/main.ts:12・23・62・66、viewer/main.ts:8・43）は変更不要 | snapshot-mapper.test 5、serializer.test 7、tests/fixtures/get-snapshot.json:18、supabase-event-repository.integration 4、gateway.integration 3。`SnapshotMapper` を生成する試験・キット 19ファイルは変更不要 | なし |
| S31 | SQL `get_snapshot`（`roster.members`・`absent` を追加。`create or replace`） | snapshot-mapper.ts:32・141・146・147・165・166、read-query.ts:15、supabase-event-repository.ts:12・25・34・52、supabase-match-table-repository.ts:9・12、supabase-error-translator.ts:101（文言のみ） | read-query.test 6、supabase-error-translator.test 14、snapshot-mapper.test:13、supabase-client-factory.integration:14、pgTAP 03（30件）、既存マイグレーション 20261201100300（編集しない） | なし（フィールド追加のみ。旧フロントは無視して動く） |
| S32 | SQL `admin_assign_rest_player`（引数・戻り不変。欠席者を `NOT_REST_PLAYER`。`create or replace`） | gateway.ts:121・124（1件）、scripts/verify-db-concurrency.mjs:106 | pgTAP 04（2件）・05（16件）・06（4件）、既存マイグレーション 20261201100400:548・552・631・642 | なし（影響は欠席者という新しい状態に限る） |
| S33 | 旧RPC `admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot`（DB に残す。フロントは呼ばなくなる） | gateway.ts:50・91・94・102、105・116、118（削除）、serializer.ts:7・15（コメント） | scripts/verify-db-concurrency.mjs:101・103（旧RPCを使う。変更不要）、tests/support/integration-seeder.ts:57・65、pgTAP 04・05・06（81件） | ★ scripts・tests/support の利用は変更不要と確認（旧RPCを残すことが前提） |
| S34 | 画面文言 `VIEWER_MESSAGES.nowLabel`・`moveToCurrent`、バナー・運営ステータス行・見出し・DLG-2（「今ここ」→「現在ラウンド」） | 画面に出る: view-text.ts:16・34、render-app.ts:35・38、render-home.ts:67、render-all.ts:68・89、render-admin-app.ts:53・58、render-progress.ts:60、render-dialog.ts:93。コメントのみ（変更しない）: viewer-home-query.ts:10、current-round.ts:6、viewer/handlers.ts:56・84、render-all.ts:64・78 | tests 14行/8ファイル（運営7・閲覧7）、mockups 13箇所/8ファイル | なし（delta-design-now-here-text.md の試験一覧と一致） |
| S35 | スクロール系: `scrollToCurrentRound`（export・内部変更）、`updateMoveButton`、`decideAutoScroll`（不変）、`isRosterName` | handlers.ts 10件（6・47・57・68・76・122・124・135…）、render-all.ts:65・83・91、render-app.ts:6・82、view-text.ts:190 | handlers.browser 6、render-all.browser 7、view-text.test 3 | なし |
| S36 | 新規シンボル（`RosterExtractor`・`AbsentEntry`・`OpenPropagationPlan`・`RestoreOpenSlotsOperation`・`renderAllTable`、RPC `admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`、`importMatchTable` 等） | 既存の参照 0件（名前の衝突なし） | 0件 | なし |

### 追跡の集計
- シグネチャ・型の変更項目: 36（S1〜S36）。delta-design.md の「インターフェース影響サマリ」の行（21行）をすべて包含し、`EventAdminService`・`AdminUiState`・`SnapshotMapper`等の分割を細かく追った。
- Phase 1 の「シグネチャ変更の波及追跡」9組はすべて再確認し、行番号を現在のコードに合わせた。
- **Phase 1 で未検出だった呼び出し元（14か所）**:
  1. `tests/application/admin/undo/restore-slot-name-operation.integration.test.ts`（ゲートウェイ `openSlot` 2回、`RestoreSlotNameOperation` 6回。ファイルごと置換）
  2. `tests/application/admin/undo/restore-match-table-operation.integration.test.ts`（`replaceMatchTable` 3回、`RestoreMatchTableOperation` コンストラクタ5回）
  3. `tests/application/admin/authorized-command-executor.integration.test.ts:41`（`gateway.replaceMatchTable`）
  4. `tests/presentation/admin/ui-state.test.ts:15–17`（初期状態のリテラル。`importResultRounds`・`undoSkipped`）
  5. `ViewerUiState` のリテラル3か所: `src/presentation/viewer/main.ts:50`、`tests/presentation/viewer/handlers.browser.test.ts:53`、`handlers.integration.browser.test.ts:49`
  6. `src/presentation/admin/main.ts:28・64` と `tests/presentation/admin/handlers.integration.browser.test.ts:14・52`（コンストラクタ変更後に未使用になる `matchTableRepository` と import。lint エラーになる）
  7. `tests/support/admin-handler-kit.ts:51`（`MatchTableImportService` のコンストラクタ）
  8. `tests/application/admin/match-table-import-service.integration.test.ts:54–60`（コンストラクタに EventRepository を追加で生成する）
  9. `src/application/admin/undo/undoable-operation.ts:3`（コメントに削除対象のクラス名）
  10. `src/presentation/admin/handler-actions.ts:163`（`EditWarning` を `NOT_IN_ROSTER` かどうかだけで分岐する三項式）
  11. `tests/presentation/admin/template-csv.test.ts:53`（`validate(…, Roster.EMPTY)`。Phase 1 はファイル名のみ記載で引数変更の波及とは結びついていなかった）
  12. `ImportSummary` の `summary` の期待値・リテラル（`rosterCount` 追加で失敗または型エラー）: `tests/domain/match-table-import/match-table-import-validator.test.ts:38・74・280`、`tests/application/admin/match-table-import-service.browser.test.ts:77・147`、`tests/presentation/admin/handler-forms.browser.test.ts:54`、`tests/domain/match-table-import/match-table-import-report.test.ts:7`
  13. `tests/support/admin-service-kit.ts:21・41・49`（`matchTableRepository` を試験キットに持つ。`MatchTableImportService` の組み立てに使う範囲を見直す）
  14. `src/domain/match-table-import/match-table-import-validator.ts:234`・`src/application/admin/match-table-import-service.ts:39`（`ImportSummary` を直接組み立てるリテラル。`rosterCount` の追加が要る）
- **変更不要と確認した呼び出し元**: tests/support/integration-seed.ts・integration-seeder.ts（旧RPC）、round-switch-service.integration.test.ts:104・supabase-event-change-notifier.integration.test.ts:93・147（seeder 経由）、scripts/verify-db-concurrency.mjs（旧RPC）、src/presentation/admin/handler-dispatch.ts（関数名の参照）、`SnapshotMapper` を生成する側。

## DB変更の要否とマイグレーション方針（Phase 1 の候補を差分設計で確定）
- 判定: **必要**。新規マイグレーション2本（7・8本目）。既存6本（`20261201100000`〜`20261201100500`）は編集しない。
- Phase 1 の4候補の確定: ①名簿の自動作成＝`admin_import_match_table`（試合表の置換と名簿の再作成を1トランザクション。`p_roster` 省略・SQL NULL・JSON null はすべて「指定なし」）、②OPEN伝播＝`admin_open_slot_from_round`（起点以降の同名枠を原子的にOPEN化。起点がOPENなら変更なし）と `admin_restore_open_slots`（まだOPENの枠だけ戻す。他の操作で埋まった枠は skipped）、③欠席者＝`roster_members.absent_from_round smallint`（NULL 可、1〜30）、④上限10名→0名ではなく**100名**（先頭50名を `team=1`、51人目以降を `team=2`。既存の CHECK 制約は変更しない）。
- `get_snapshot` は `roster.members`・`roster.absent` を追加（`team1`・`team2`・`api_version=1` は維持）。`admin_assign_rest_player` は同名で再定義（欠席者を `NOT_REST_PLAYER`）。旧RPC3本と `team1`・`team2` は残す（旧フロント互換）。
- 適用順序と逸脱: DB先→フロント。ユーザー判断で、ローカル Supabase の `test:db`・`test:integration` を通さずに本番へ適用する（dev-environment.md 10章・infra-interface-design.md 2.3 からの逸脱。PENDING-001 に後日実行を記録）。代替: 適用前の `supabase db dump --data-only`、適用直後の `scripts/smoke-prod-rpc.mjs`（試験用イベントだけ）、旧フロントへ戻す手順。
- 「検証できない範囲」: 原子性（途中失敗で全体が戻る）・同時実行・権限の拒否系は本番の動作確認では確かめられない（リスク R2）。ゲートウェイを要する application 層の振る舞い（OPEN化の Undo の skipped 経路・取込の commit 直前の再取得・openSlot の NO_CHANGE）は統合試験の後日実行のため今回検証できない（R10。MT-024・MT-025 で補う）。
- 既存イベント（U-5）: 手入力で保存済みの名簿は、`fromStoredTeams`（team1 の後ろに team2）で、1つの一覧として再取込までそのまま使う。データ移行は不要。全ラウンド休憩の人（U-6）は再取込まで名簿に残る。

## 既存要件・システム要件との矛盾確認（ステップ0・3。user-requirements.md・system-requirements.md を全行読んで照合）
**結論: 未解決の矛盾はない。** 変更要求が意図的に既存の文言を改める箇所は下表のとおりで、すべて delta-user-requirements.md・delta-system-requirements.md で更新することが設計済み（Step3 承認・Step4 QA APPROVED）。ユーザーへの追加の対処方針の確認は不要。

| 既存要件 | 既存の記述 | 本変更との関係 | 判定 |
|---|---|---|---|
| UR-003 | 試合表のどこにも名前が見つからないとき「欠席または未登録」 | 名簿が試合表由来になっても、OPEN 化で試合表から消えた欠席者は同じ表示になる。V-PICK には欠席者も出す（判定を働かせるため） | 整合 |
| UR-005 | 「今ここ」を切り替えられる | 画面の文字を「現在ラウンド」に置換。用語としての「今ここ」は設計書に残す | 文言の更新のみ（要件の内容は不変） |
| UR-011 | 休憩者＝名簿の全メンバーから、そのラウンドの出場者を除いた人 | 欠席者（OPEN 化で記録）を除く | 意図的な改訂（変更要求 REQ-C-005 AC-007）。delta-user-requirements.md で更新 |
| UR-012 | 取込時に列の欠け・コート数の超過・名簿に無い名前を検出 | 名簿照合を廃止（名簿は試合表から作るため照合先が無い）。名簿100名超過をエラーに追加 | 意図的な改訂（REQ-C-004 AC-006）。system-requirements.md 6.1・7.2 も小さく更新 |
| UR-013 | 試合表・設定・名簿を保存 | 名簿は取込時に自動作成し、欠席者も保存する。保存すること自体は変わらない | 整合（記述を補足） |
| UR-016 | 再アップロードで画面上の修正を確認のうえ破棄して上書き | 破棄対象に欠席者の記録を加える（DLG-1 の文言）。上書き取込の Undo（10秒）は名簿も戻す | 整合（文言の追記） |
| UR-017 | 名前を消してOPENにする操作 | 以降のラウンドの同名枠も OPEN にする（拡張）。名前変更・休憩者割当は1枠のまま | 拡張。要件の記述を delta-user-requirements.md で更新 |
| UR-019 | チーム名とメンバー表を変更できる | メンバー表の入力を廃止（取込で自動作成）。チーム名・1試合の長さ・コート数・開始時刻は変更できるまま | 意図的な改訂（REQ-C-004 AC-005） |
| UR-027 | 表示名（ニックネーム可）の使用を促す | 注記の置き場所を A-SETTINGS の名簿欄から A-IMPORT へ移す | 整合（置き場所の変更） |
| UR-001・UR-002 | 全ラウンド・全コートの一覧、自分の次の試合 | 表示形式が行列表になるが、組み合わせ・時刻・休憩者の内容は不変（AC-007） | 整合 |
| UR-004・UR-018・UR-021〜UR-023 | 参加者は書き込まない・操作は PIN 保護・秘密を含めない | 新RPC3本も `private.check_pin` を先頭で呼ぶ。`smoke-prod-rpc.mjs` は PIN を環境変数のみで受け取り、リポジトリ・出力に残さない | 整合 |
| UR-006・UR-007 | 同期・最終更新時刻 | 新RPCも `touch_event(…, true)` で revision を進める。起点がすでにOPENのときは進めない（変更が無いため） | 整合 |
| UR-020・UR-024・UR-026 | 1ラウンド＝1試合、静的公開、費用ゼロ | 変更なし。新しい外部サービス・ライブラリを追加しない | 整合 |
| system-requirements 3.1・3.2 | 名簿＝イベントID・チーム・参加者名 | チームの区別を画面・判定で使わない。欠席開始ラウンドの列を追加（テーブルの続け方は追加のみ） | delta-system-requirements.md で更新 |
| system-requirements 4.4 | RLS の許可・拒否を検証するテスト（pgTAP）を計画し実施 | 新しい列・関数の pgTAP は作成するが、今回は適用前に実行しない（ユーザー判断による逸脱。PENDING-001） | 要件との矛盾ではない（実施時期の遅延。ユーザー受容済み。R1・R2） |
| system-requirements 4.1・4.2・5.1〜5.4・6.2〜6.4・8・9 | 認証・性能・可用性・エラー表示・制限・外部依存 | 変更なし（ラウンド表の表示は領域内スクロールで、従来の読み込み・同期を増やさない）。最大 30 ラウンド×6 コートを描画できることを試験する（AC-007） | 整合 |
| gui-design 4.6（縦スクロールのみ） | スクロールは縦のみ | 表領域の横スクロールを例外として追加（delta-gui-design.md） | 意図的な例外。設計済み |
| dev-environment.md 10章（DB試験はローカル Supabase、本番では試験を実行しない） | 本番に対して統合試験・DB試験を実行しない | `smoke-prod-rpc.mjs` は本番に対して実行するが、試験用イベント（新規 UUID・名前に「【試験・削除可】」）だけを使い、`admin_set_current_event` を呼ばない。「本番で統合試験・DB試験を実行しない」とは別の手段であり、ユーザーが順序の逸脱として受容済み（R1） | 要件との矛盾ではないが、運用ルールとの説明が要る。Step7 で明示する |

## テスト対象機能

### 新規テスト対象（直接変更する機能）
| # | 機能 | 要件 | 主な実行する試験 | 実行しない試験（後日） |
|---|---|---|---|---|
| N1 | 白テーマ（配色・コントラスト比・`color-scheme`・状態表示の記号） | REQ-C-001 | `contrast.test.ts`（`base.css` の `:root` を読んで実測）、実ブラウザ試験（`body` の背景が白、旧の暗い色が残らない） | 手動 MT-020・MT-026（実機・公開後） |
| N2 | 「今ここ」の文字の削除（バナー・バッジ・移動ボタン・運営ステータス行・見出し・DLG-2） | REQ-C-002 | 全画面走査（`innerText`・`textContent`・`aria-label`・`title`・`alt`）、バナー構造、既存期待値の更新14箇所 | 手動 MT-021 |
| N3 | 全コート一覧の行列表（`renderAllTable`、`AllView.courtCount`、固定列・固定見出し・領域内スクロール、`allScroll`、`root.dataset.view`、手動スクロール判定、移動ボタン） | REQ-C-003 | `render-all-table.browser.test.ts`・`handlers.browser.test.ts`・`viewer-home-query.test.ts`・30ラウンド×6コートの描画 | 手動 MT-022（iOS Safari・Android Chrome、幅360px） |
| N4 | 名簿の自動作成（`Roster` 新形・`AbsentEntry`・`RosterExtractor`、取込検証の `ROSTER_TOO_LARGE`・`rosterCount`、`SnapshotMapper` の新旧の形、serializer、V-PICK＝1つの一覧、A-SETTINGS の名簿欄廃止、A-IMPORT の出場者数・注記・`messageOfIssue` の `field` 分岐、`importResult`） | REQ-C-004 | 単体試験・実ブラウザ試験（DB 接続なし）、型検査・lint・build・check:dist | 統合試験（`importMatchTable`）・pgTAP 07（名簿の順・100名・`p_roster` の形・原子性）、手動 MT-023 |
| N5 | OPENの伝播（`OpenPropagationPlan`、`EditOutcome.openedSlotCount`・`ABSENT_PLAYER`、DLG-4 の説明文と `aria-describedby`、通知「R{n}以降の…」、DLG-5 の候補と警告、DLG-6 の候補から欠席者を除く、`undoSkipped` と `undoLast` の通知1件化） | REQ-C-005 | 単体・実ブラウザ（`OpenPropagationPlan`・`findRenameWarnings`・handler-actions・render-dialog） | `openSlotFromRound`・`restoreOpenSlots` 統合試験（後日）、pgTAP 07、手動 MT-024 |
| N6 | 取込の Undo で名簿・欠席者も戻す（commit 直前の再取得、`RestoreMatchTableOperation` の `previousRoster`、`MatchTableImportService` のコンストラクタ） | 未決(a) | `RestoreMatchTableOperation` の実ブラウザ試験（ブラウザ試験で実行できる範囲） | 統合試験（再取得・名簿復元）、手動 MT-025 |
| N7 | DB: `absent_from_round` 列、`get_snapshot` の `members`・`absent`、`admin_assign_rest_player` の欠席者拒否、補助関数、2本のマイグレーション | REQ-C-004・005 | 「作成とレビュー」まで（SQL の構文・型・内容）。適用直後の `smoke-prod-rpc.mjs`（手動実行） | pgTAP 01・03〜07（後日、PENDING-001） |
| N8 | `smoke-prod-rpc.mjs`（新規スクリプト） | — | `npm run lint` で構文・規約を検査 | 本番での実行（ユーザーの指示と確認のもと。実装WFの完了処理の外） |

### リグレッションテスト対象（変更の影響を受ける可能性がある既存機能）
| # | 機能 | 影響の理由 | 主な既存試験 |
|---|---|---|---|
| R1 | V-HOME（名前選択・次の試合・休憩・「欠席または未登録」。UC-001〜004） | 名簿の型と休憩者の算出が変わる。`NextMatchFinder`・`participant-round` は `restPlayersOf` 経由 | `viewer-home-query.test`・`next-match-finder.test`・`render-home.browser`・`render-app.browser` |
| R2 | 現在ラウンドの切替・自動スクロール（UC-006・017〜019。`decideAutoScroll`） | スクロール先が領域に変わる。判定規則は不変 | `view-text.test`・`handlers.browser`・round-switch-service 系・restore-round-operation |
| R3 | 試合表の取込・検証・上書き（UC-014・015・016。列欠け・コート数超過・文字化け・同ラウンドの同名重複警告・上書き確認） | 検証・保存経路が新RPCに変わる。変えない検証（名前の形式・コート・ラウンドの欠番）が退行しないこと | `match-table-import-validator.test`・`match-table-import-service.*`・`template-csv.test`・`parser` 系 |
| R4 | 名前の変更・休憩者の割当（UC-021・022） | `restPlayersOf` と `assignRestPlayer` の結果が変わる。名前変更は1枠のまま | `match-table-edit-service.*`・`match-table.test`・handler-actions.browser |
| R5 | PIN ログイン・ロック・認可失効（UC-011〜013・031・038） | 新RPCが `check_pin` を呼ぶ。既存の PIN 処理は編集しない | pgTAP 02・`authorized-command-executor.*`・`admin-session` 系（後日実行分を含む） |
| R6 | 設定変更・イベント管理（UC-023・025〜027） | 設定フォームから名簿を削除。`saveSettings` の引数は不変 | `settings-form.test`・`handler-forms.*`・`render-settings.*`・`event-admin-service.*` |
| R7 | 同期・読み取り（UC-007〜009・034。Realtime・`get_snapshot`・revision） | `get_snapshot` の戻りにフィールド追加、新RPCの書き込みが revision を進める | `snapshot-mapper.test`・`read-query.test`・`viewer-sync-service.*`・pgTAP 03 |
| R8 | 旧RPC（`admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot`）と旧フロント互換 | DB に残す。互換の管理対象 | pgTAP 04・05・06、`tests/support/integration-seeder.ts` を使う統合試験、`verify-db-concurrency.mjs` |
| R9 | QR コードと共有（UC-010・028） | 白背景での QR の読み取り | 手動 MT-026、render-share 系 |
| R10 | 配信物・ビルド（UC-037・039。`check:dist`・公開ページに秘密なし） | 新規ファイルが検査対象に含まれること、`smoke-prod-rpc.mjs` が `dist/` に入らないこと | `tests/scripts/`・`npm run check:dist`・`npm run lint` |
| R11 | 最大規模の描画・パフォーマンス（30ラウンド×6コート×名前100名） | 表のセル数が増える（行列表）。`sticky` と固定見出しの再描画 | `render-all-table.browser.test.ts`（新規） |

## 説明対象アクター
| アクター | 説明が必要な変更（操作フローが変わる・新しい操作が追加される） |
|---|---|
| 運営者 | ①設定画面の名簿入力欄が無くなり、取込で名簿が自動作成される（取込画面に「出場者 N名」と注記。101名以上は取込不可）。②名前を消してOPENにすると以降のラウンドの同名枠もOPENになり、欠席者として休憩者・割当候補に出ない。「元に戻す」で伝播分がまとめて戻り、他の端末で変えた枠は戻らず「一部の枠は…」と通知される。③名前の変更・休憩者の割当は従来どおり1枠のみ。④上書き取込の Undo で名簿と欠席者も戻る。⑤進行画面の文言が「現在ラウンド」になる。⑥白背景の画面。⑦取込上書きの確認文言に「欠席者の記録」が加わる |
| 参加者 | ①白背景、OSのダークモードでも白。②全コート一覧が行＝ラウンド・列＝コートの表（領域内で縦横スクロール、ラウンド列と見出し行は固定）。③「今ここ」の文字が「現在ラウンド」になり、現在ラウンドは色・太い枠・「▶」で示す。④名前選択がチーム見出しなしの1つの一覧。⑤欠席者は休憩者の一覧に出ない |
| 開発者（運用） | ①マイグレーション7・8を DB先→フロントの順で適用。②適用前の dump、適用直後の `smoke-prod-rpc.mjs` 実行と試験用イベントの削除、問題時に旧フロントへ戻す手順。③PENDING-001 に後日実行を記録。④`docs/operations-checklist.md` の更新 |
| 欠席者として扱われる人 | 休憩者の一覧・割当候補に出ない。V-PICK には名前が残り、選んだときは UR-003 の「欠席または未登録」表示になる |

## 分析時点の注意事項
- この更新版は、QA APPROVED 済みの差分設計と、`src`・`tests`・`scripts`・`mockups` の実検索に基づく。Phase 1 版の「軽量版」の注記は解消した。
- Phase 1 で未検出だった呼び出し元は14か所。いずれも本変更のタスクリストに入れる（Step8）。特にゲートウェイを直接呼ぶ統合試験3ファイルと、`main.ts`・`handlers.integration.browser.test.ts` の未使用変数に注意。
- この調査で読み切れていない資料（正直な申告）: delta-gui-design.md・delta-object-design.md・delta-program-structure.md・delta-infra-interface.md・delta-ddd-modeling.md・delta-user-requirements.md・delta-system-requirements.md は全行を読んでおらず、見出しと本文の一部を確認した。シグネチャの根拠は、分割ファイル8本と delta-design.md（ともに全行読了）を正とした。これらにしか載っていないシグネチャ変更があれば、Step7 のユーザー確認で追加する。

## 起因元ドキュメントフォルダ
- パス: なし（Phase 1 で確定。git log の Docs: フッター0件、changes/ は本フォルダのみ）
- コミットハッシュ: なし
- コミットメッセージ: なし
- 検証結果: 統合対象の起因元フォルダは無い
