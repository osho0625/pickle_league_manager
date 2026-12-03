# 差分設計: プログラム構成（program-structure.md）

> 作成: program-structure-design (aide-powers skill) の delta モード（Step1〜6）を、本エージェントが実行した（このスキルのdeltaモードはサブエージェントを起動しない手順）。既存の program-structure.md（0〜3章。1〜200行と199〜369行を読込）は変更していない。ユーザーへの合意確認は、オーケストレータの Step3 に委ねる。
> 方針（delta モードの規則）: 影響範囲外のファイル配置・import ルールは変更しない。新規ファイルは、既存の層・フォルダの規則（ケバブケース・1ファイル1クラス・200行以下・`@/` 別名・`../` 禁止）に従い、既存のフォルダに置く。新しいフォルダは作らない。
> 確認事項: object-design との整合は delta-object-design.md で確認した（新規クラス3つ＋新Undo操作1つ＋新規関数モジュール1つの配置漏れなし）。layered-architecture.md の依存ルールとの整合: 新規ドメインクラスは `domain/` に置き、他の層に依存しない。import ルール（許可・禁止パス）は変更しない。

## 1. フォルダ構成ツリー（1章）の差分

### 1.1 追加するファイル
| 配置 | ファイル | 内容 | 層 |
|---|---|---|---|
| `src/domain/event/` | `absent-entry.ts` | `AbsentEntry`（欠席者1人分の値オブジェクト） | domain |
| `src/domain/event/` | `roster-extractor.ts` | `RosterExtractor`（試合から出場者の名前の一覧を作るドメインサービス） | domain |
| `src/domain/match-table/` | `open-propagation-plan.ts` | `OpenPropagationPlan`（OPEN 伝播の計画の値オブジェクト） | domain |
| `src/application/admin/undo/` | `restore-open-slots-operation.ts` | `RestoreOpenSlotsOperation`（伝播した枠と欠席者の記録をまとめて戻す） | application |
| `src/presentation/viewer/` | `render-all-table.ts` | `renderAllTable`（V-ALL の行列表の描画。`render-all.ts` から呼ぶ） | presentation（関数群） |
| `supabase/migrations/` | `<timestamp>_roster_absent_column.sql` | 新しい列と `get_snapshot` の再定義（例: `20261203100000`。名前は仮） | — |
| `supabase/migrations/` | `<timestamp>_rpc_import_and_open_propagation.sql` | 新RPC3本、補助関数、`admin_assign_rest_player` の再定義（例: `20261203100100`。名前は仮） | — |
| `supabase/tests/database/` | `07_rpc_roster_import_and_open_propagation.test.sql` | 新RPC3本・`get_snapshot` の新旧フィールドの pgTAP | — |
| `scripts/` | `smoke-prod-rpc.mjs` | 本番の動作確認（試験用イベントで新RPCを1回ずつ実行して結果を表示。PIN・キーを出力に残さない） | — |
| `tests/` | `tests/domain/event/absent-entry.test.ts`・`roster-extractor.test.ts`、`tests/domain/match-table/open-propagation-plan.test.ts`、`tests/application/admin/undo/` の `RestoreOpenSlotsOperation` 試験（実ゲートウェイを使うものは `*.integration.test.ts`、DOM を使わないものは `*.test.ts`）、`tests/presentation/viewer/render-all-table.browser.test.ts`、色のコントラスト比の計算の試験、全画面の描画に「今ここ」が無いことの試験（`tests/presentation/` 配下の `*.browser.test.ts`） | 新規の試験（`src/` と同じ構造・拡張子で種類を分ける既存規則に従う） | — |
| `.aide/specs/pickleball-match-viewer/testing/` | `manual-test-plan.md`（既存）に MT-020 以降を追記 | 白テーマ・行列表・名簿自動作成・OPEN 伝播の実機確認項目 | — |

### 1.2 変更するファイル（役割の記述の変更のみ。配置は同じ）
| ファイル | before | after |
|---|---|---|
| `src/domain/event/roster.ts` | `Roster` 名簿（2チーム分） | `Roster` 名簿（1つの一覧と欠席者の記録） |
| `src/domain/match-table-import/match-table-import-validator.ts` | 取込行の検証と `MatchTable` 生成 | 取込行の検証と `MatchTable` 生成（名簿の上限超過の検出を含む。名簿照合はしない） |
| `src/domain/match-table-import/import-issue.ts` | 取込検証の指摘1件（program-structure.md 3.2 の役割欄。`ImportIssue`・`ImportIssueCode`。警告に名簿の2種を含む） | 取込検証の指摘1件（役割は同じ。種類のうち名簿の2種の警告を削除、`ROSTER_TOO_LARGE` を追加） |
| `src/application/admin/ports/admin-command-gateway.ts` | PIN 付き書き込み10操作の契約。成功値 `ReplaceMatchTableOutcome` | PIN 付き書き込み10操作の契約（操作数は変わらない。`replaceRoster`・`replaceMatchTable`・`openSlot` を `importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` に置き換え）。成功値 `ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome` |
| `src/application/admin/event-admin-service.ts` | イベント作成・現在イベント選択・設定/名簿保存・一覧・過去イベント表示 | イベント作成・現在イベント選択・設定保存・一覧・過去イベント表示（名簿保存を削除。`RosterDraft`・`SaveRosterOutcome` も削除） |
| `src/application/admin/match-table-edit-service.ts` | `MatchTableEditService`・`EditOutcome` | 同左（OPEN 化が伝播になる。`EditOutcome.openedSlotCount` を追加） |
| `src/application/viewer/viewer-home-query.ts` | `ViewerHomeQuery`・`HomeView`・`AllView`・`PickerView` | 同左（`PickerView` が1つの一覧になる。`PickerTeam` を削除） |
| `src/infrastructure/admin/supabase-admin-command-gateway.ts` | PIN 付き RPC 10種の呼び出し | PIN 付き RPC 10種の呼び出し（既存の7種＋新3種。旧RPC 3種〔名簿置換・試合表置換・1枠のOPEN化〕は呼ばない） |
| `src/presentation/styles/*.css` | 暗い配色 | 白テーマ（配色変数の再定義と固定色の変数化）。`base.css` は `color-scheme: light` を明示 |
| `index.html`・`admin/index.html` | `<meta name="color-scheme" content="dark">` | `content="light"` |
| `src/presentation/admin/settings-form.ts` | `isSettingsDirty`・`splitRosterText` | `isSettingsDirty`（名簿の比較を削除）。`splitRosterText` を削除 |

### 1.3 削除するファイル
| ファイル | 理由 |
|---|---|
| `src/application/admin/undo/restore-slot-name-operation.ts` | 呼び出し元（`MatchTableEditService.openSlot`）が `RestoreOpenSlotsOperation` に置き換わり、未使用になる（delta-object-design.md 2.5）。対応する試験（`tests/application/admin/undo/restore-operations.browser.test.ts` の該当部分）も更新する |
- ファイルの移動・リネームはない。

### 1.4 `supabase/migrations/` の記述（1章のツリー内の注記）の更新
| before | after |
|---|---|
| `※ 追加のみ。既存ファイルは編集しない。名前部分は下記6つを順に作成` ＋ 6ファイルの列挙 | `※ 追加のみ。既存ファイルは編集しない。名前部分は下記8つを順に作成` ＋ 6ファイルの列挙に、`<timestamp>_roster_absent_column.sql`（7番目）・`<timestamp>_rpc_import_and_open_propagation.sql`（8番目）を追加 |

### 1.5 `supabase/tests/database/` の記述の更新
| before | after |
|---|---|
| 01〜06 の6ファイル | 01〜06 に `07_rpc_roster_import_and_open_propagation.test.sql` を追加（01・03・04・05・06 も新しい列・関数に合わせて更新） |

### 1.6 `scripts/` の記述の更新
| before | after |
|---|---|
| `check-dist.mjs`・`run-db-tests.mjs`・`verify-db-concurrency.mjs`・`lib/` | 追加: `smoke-prod-rpc.mjs`（本番の動作確認用。環境変数 `SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`ADMIN_PIN` を使い、PIN・キーをファイル・出力に残さない。CI では実行しない。配信物（`dist/`）には含まれない。**`eslint .` の対象（`scripts/` は ignores に無い）。実装WFで `npm run lint` が通ることを確認する**。環境変数の管理は 4章の表の「設定ファイル・環境変数（7章）」の行）。`verify-db-concurrency.mjs` は、名簿に触れる2接続の確認の箇所（2か所）を新しい名簿の保存方法に合わせて見直す（変更の有無は実装WFで確認） |

## 2. 各フォルダの役割（2章）の差分
| フォルダ | before | after |
|---|---|---|
| `src/domain/match-table/`・`event/` | 試合表集約（`Match`・`Pair`・`Slot` 等）とイベント集約（`Event`・`Roster` 等）、読み取り単位 `EventSnapshot` | 追加: 欠席者（`AbsentEntry`）、出場者の一覧を作るサービス（`RosterExtractor`）、OPEN 伝播の計画（`OpenPropagationPlan`） |
| `src/application/admin/undo/` | `UndoableOperation` とその3実装・`UndoRegistry`（Commandパターン） | `UndoableOperation` とその3実装（`RestoreRoundOperation`・`RestoreOpenSlotsOperation`・`RestoreMatchTableOperation`）・`UndoRegistry`（実装数は変わらず3つ） |
| `scripts/` | CIから呼ぶ検査スクリプトと、試験用DBの試験・確認スクリプト | 追加: 本番の動作確認スクリプト（運営者が手元で1回実行する） |
| `supabase/` | DBの定義（マイグレーションSQL）とpgTAPテスト | 変更なし（ファイルが増える） |

## 3. 各ファイルの役割（3章）の差分
| 節 | ファイル | before | after |
|---|---|---|---|
| 3.2 domain | `event/roster.ts` | `Roster`｜名簿（2チーム分） | `Roster`｜名簿（1つの一覧と欠席者の記録） |
| 3.2 domain | `event/absent-entry.ts`（新規） | — | `AbsentEntry`｜欠席者（名前と開始ラウンド） |
| 3.2 domain | `event/roster-extractor.ts`（新規） | — | `RosterExtractor`｜試合から出場者の名前の一覧（名簿の元）を作る |
| 3.2 domain | `match-table/open-propagation-plan.ts`（新規） | — | `OpenPropagationPlan`｜OPEN になる枠の計画 |
| 3.2 domain | `match-table-import/import-issue.ts` | `ImportIssue`・`ImportIssueCode`｜取込検証の指摘1件 | 同左（種類が変わる） |
| 3.3 infrastructure | `admin/supabase-admin-command-gateway.ts` | PIN付きRPC10種の呼び出しと結果変換 | PIN付きRPC10種（既存7種＋新3種）の呼び出しと結果変換 |
| 3.3 infrastructure | `supabase/snapshot-mapper.ts` | `get_snapshot` JSON→ドメイン変換・検証（純粋） | 同左（新旧の名簿の形を読む） |
| 3.4 application | `admin/undo/restore-slot-name-operation.ts` | `RestoreSlotNameOperation`｜OPEN化前の名前へ戻す | **削除**（下の行へ置換） |
| 3.4 application | `admin/undo/restore-open-slots-operation.ts`（新規） | — | `RestoreOpenSlotsOperation`｜OPEN 伝播の取り消し（枠と欠席者の記録を戻す） |
| 3.4 application | `admin/undo/restore-match-table-operation.ts` | `RestoreMatchTableOperation`｜上書き前の試合表へ戻す | 同左＋上書き前の名簿・欠席者の記録も戻す |
| 3.4 application | `admin/ports/admin-command-gateway.ts` | …`ReplaceMatchTableOutcome`｜PIN付き書き込み10操作の契約 | …`ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`｜PIN付き書き込み10操作の契約（3操作を入れ替え） |
| 3.4 application | `admin/event-admin-service.ts` | …｜イベント作成・現在イベント選択・設定/名簿保存・一覧・過去イベント表示 | …｜イベント作成・現在イベント選択・設定保存・一覧・過去イベント表示 |
| 3.5 presentation | `viewer/render-all-table.ts`（新規） | — | `renderAllTable`｜V-ALL の行列表（領域・見出し行・固定列・休憩列）の描画 |
| 3.4 application | `admin/match-table-import-service.ts` | `MatchTableImportService`・`ImportPreview`・`ImportCommitResult`｜解析→検証→保存と上書き前試合表の保持 | 同左＋**上書き前の名簿・欠席者の保持**（commit 直前に再取得して Undo に渡す）。`ImportPreview` は変更しない（QA1回目 D-3 で `previousRoster` を削除済み。名簿・欠席者は commit の局所変数）。`ImportCommitResult` に `rosterCount` だけを追加 |
| 3.4 application | `admin/match-table-edit-service.ts` | `MatchTableEditService`・`EditOutcome`｜枠の名前変更・OPEN化・休憩者割当 | 同左＋**OPEN化（以降のラウンドへ伝播）**。`EditOutcome` に `openedSlotCount` を追加 |
| 3.4 application | `viewer/viewer-home-query.ts` | `ViewerHomeQuery`・`HomeView`・`AllView`・`PickerView` | 同左＋`PickerName`（`PickerView` の要素）。`AllView` に `courtCount` を追加 |
| 3.5 presentation | `viewer/render-all.ts` | `renderAll`｜**V-ALL** | `renderAll`｜V-ALL（行列表を `renderAllTable` で描画し、移動ボタンを付ける。ラッパー `.all-view`）。役割欄の記述は同じ「V-ALL」のまま、描画の中身が変わる |
| 3.5 presentation | `viewer/view-text.ts` | `describeFailure`・`footerTexts`・`slotText`・`describeNextMatch`・`decideAutoScroll`｜**表示文字列・表示判断の純粋関数** | 同左（役割欄は同じ。表示文言の定数〔`VIEWER_MESSAGES`〕の値を「今ここ」→「現在ラウンド」に置換し、行列表の見出し・「休憩者なし」等を追加） |
| 3.5 presentation | `viewer/render-app.ts`・`viewer/main.ts` | `renderApp`ほか／`main` | 同左（`renderApp` が `root.dataset.view` を設定。`main.ts` の `ViewerUiState` の初期化に `allScroll` を追加） |
| 3.5 presentation | `admin/settings-form.ts` | `isSettingsDirty`・`splitRosterText`｜A-SETTINGSの入力判定・名簿の行分割 | `isSettingsDirty`（名簿の比較を削除）｜A-SETTINGSの入力判定。`splitRosterText` を削除 |
- 関数件一覧: viewer 17件 → 18件（`renderAllTable` を追加）。admin 23件 → 22件（`splitRosterText` を削除。他に増減なし）。件数は実装WFの設計同期で正確に数え直す。
- **件数の更新先**（program-structure.md の中で、件数・ファイル数を書いている箇所。設計同期で漏らさない）。実数は本差分から数えた:
  | 更新先 | before | after | 数え方 |
  |---|---|---|---|
  | 3.5 見出し直下（360行）「関数名・数は関数件一覧（viewer 17件・admin 23件）と一致する」 | viewer 17件・admin 23件 | **viewer 18件・admin 22件** | viewer＝`renderAllTable` を追加。admin＝`splitRosterText` を削除 |
  | 11.1 表 #1 viewer-page の関数部分（595行） | 17関数・9ファイル | **18関数・10ファイル** | `render-all-table.ts` を追加（`src/presentation/viewer/`） |
  | 11.1 表 #2 admin-page の関数部分（596行） | 23関数・18ファイル | **22関数・18ファイル**（ファイル数は不変） | 関数を削除するだけでファイルの増減なし。なお、設計同期の表（フェーズ7）が6ファイルを追加済みで、実際の `presentation/admin/` は24ファイルと数える記述がある。ここの「18ファイル」はその同期前の数え方で、本差分では増減しない（実装WFで実数に揃える） |
  | 11.1 表 #4 supabase-schema-and-rpc（598行） | migrations 6ファイル・`tests/database` 6ファイル | **migrations 8ファイル・`tests/database` 7ファイル** | 新規 migrations 2本・pgTAP `07_…` を追加 |
  | 11.2（604行）の関数件数 | viewer 17件・admin 23件 | viewer 18件・admin 22件 | 同上 |
  | 第1章ツリーの `migrations/`（184行）の注記 | 「下記6つを順に作成」 | 「下記8つを順に作成」 | 1.4 のとおり |

## 4. import ルール・命名規則・テスト構成・設定ファイル・モック規約（program-structure.md の4〜13章の差分）
章番号は現行の program-structure.md に合わせる（**4章＝ファイル命名規則、5章＝import ルール**、6章＝テストコードの構成、7章＝設定ファイル・環境変数、8章＝モック、9章＝ビルド・公開、10章＝supabase/、11章＝網羅確認、13章＝設計同期）。
| 項目 | 結論 |
|---|---|
| import ルール（許可・禁止パス）（**5章**） | **変更しない**。新規ファイルは既存の層の規則に従う（domain: 他層・DOM・ライブラリに依存しない／application: domain とポートのみ／presentation: application・domain／infrastructure: domain・application のポート）。`@/` 別名・`../` 禁止も同じ |
| ファイル命名規則（**4章**） | 変更しない（ケバブケース。SQL は `<timestamp>_名前.sql`、pgTAP は `NN_名前.test.sql`） |
| テストコードの構成（6章） | 構成は変えない（`tests/` は `src/` と同じ構造。拡張子で種類を分ける）。新規の試験ファイルは 1.1 のとおり。既存の約43ファイルは期待値を更新する（impact-analysis.md のとおり）。**「`tests/` は `src/` と1対1」（6章の表「対応」の行）の例外を追加する**（13章の書き方に合わせる）: ①`tests/presentation/styles/contrast.test.ts`（対応する `src/` のファイルは無い。`src/presentation/styles/*.css` の配色変数の値を読み、WCAG のコントラスト比を検査する。CSS は `src/` の `.ts` ではないため1対1にならない）、②「今ここ」の文字が全画面に無いことの試験（`tests/presentation/` 配下の `*.browser.test.ts`。複数の描画関数を横断して走査するため、特定の `src/` ファイルに1対1で対応しない）。いずれも種別は既存の拡張子の規則に従う（①は `*.test.ts`、②は `*.browser.test.ts`） |
| 設定ファイル・環境変数（7章。7.2 の表） | **7.2 に、`scripts/smoke-prod-rpc.mjs` 用の行を追加する**: `SUPABASE_URL`（本番のAPI URL）・`SUPABASE_PUBLISHABLE_KEY`（本番の公開キー）・`ADMIN_PIN`（本番の運営PIN）。管理場所＝「**本番向け。手元で実行するときだけ、その場の環境変数に与える。リポジトリ・Actions Secrets・ファイル（`.env*` を含む）には置かない**」。デフォルト値＝なし（足りなければ変数名だけを示して終了する）。名前は delta-design-rollout-tests.md 変更対象2の入力と一致させる。**7.2 の既存の記述「`SUPABASE_TEST_*` は本番・停止中の試験用クラウドプロジェクトを指定しない」は、統合試験の変数の規則として残す**（`smoke-prod-rpc.mjs` の変数とは別。統合試験の変数に本番を指定してはならない、という規則は変えない）。7.2 の「絶対にリポジトリ・Actions Secretsに置かないもの」の項に、`ADMIN_PIN`（本番PIN）は既に含まれる（運営PINは平文・ハッシュとも）。`VITE_*` の変更なし |
| リント（`npm run lint`＝`eslint .`。7.1 の `eslint.config.js`） | `scripts/smoke-prod-rpc.mjs` は `eslint.config.js` の `ignores`（`mockups/**`・`vendor/**`・`dist/**`・`node_modules/**`・`coverage/**`・`supabase/**`）に含まれないため、**lint の対象**。**実装WFで `npm run lint` が通ることを確認する**（`.mjs` のため `no-console` 等の規則に当たる場合は、既存の `scripts/*.mjs`〔`check-dist.mjs` など〕と同じ書き方に合わせる。ESLint の設定は変えない）。 |
| モック専用フォルダ（8章） | 規約は変更しない。`mockups/` の中身は、白テーマ・行列表・文言・名簿欄廃止に合わせて実装WFのモック確認で再作成する（使い捨て） |
| CI（9章） | 変更しない。`scripts/smoke-prod-rpc.mjs` は CI で実行しない。秘密情報スキャンは、新規ファイルにも適用される（スクリプトに PIN・キーの値を書かない） |
| 配信物の検査（`check-dist.mjs`） | 変更しない。新規 CSS・TS は既存のバンドルに含まれ、禁止パターン（秘密の値の形）に当たる文字列を含めない |

### 4.1 10章「supabase/ の構成とSQL関数の配置」の差分
10章の表（現行は順1〜6。関数番号は function-spec-supabase-schema-and-rpc.md の「関数一覧」の番号。現行の最後は `admin_assign_rest_player`＝15）に、次の2行を追加する。名称は delta-design-db-schema-rpc.md（変更対象1・2）と一致させる。
| 順 | マイグレーション（名前部分） | 内容（infra-interface-design.md 2.3） | 含むSQL関数 |
|---|---|---|---|
| 7（新規） | `roster_absent_column` | `roster_members.absent_from_round` 列の追加（NULL 可・CHECK 1〜30）と、`get_snapshot` の再定義（`roster.members`・`roster.absent` の追加） | `public.get_snapshot`（5。**再定義**。番号は変わらない） |
| 8（新規） | `rpc_import_and_open_propagation` | 補助関数（`private`）・新RPC3本・`admin_assign_rest_player` の再定義・実行権限 | `private.match_table_issues`（16）・`private.roster_names_of_matches`（17）・`public.admin_import_match_table`（18）・`public.admin_open_slot_from_round`（19）・`public.admin_restore_open_slots`（20）。`public.admin_assign_rest_player`（15）は**再定義**（番号は変わらない） |
- 10章の2つの注記（PIN 設定 SQL をリポジトリに含めない／適用順序は DB 先→フロント）は変更しない。適用順序には、今回に限る例外（ユーザー判断で本番へ先に適用し、動作確認を `scripts/smoke-prod-rpc.mjs` で行う）を delta-design-rollout-tests.md が定める。
- 関数一覧（function-spec-supabase-schema-and-rpc.md）の件数: 現行 15（番号 1〜15）→ 20（番号 16〜20 を追加）。第11.1表 #4 の「migrations 6ファイル・`tests/database` 6ファイル」は 8・7 に更新する（3章の「件数の更新先」の表）。
- 変更理由: 設計書の10章が、実装されるマイグレーション・関数と食い違わないようにするため。

## 5. 整合性確認（Step5）
| 確認項目 | 結果 |
|---|---|
| 新規クラスのファイル配置漏れ | なし（`AbsentEntry`・`RosterExtractor`・`OpenPropagationPlan`・`RestoreOpenSlotsOperation` と関数 `renderAllTable` を 1.1 に配置） |
| 削除するクラスの配置の除去 | `RestoreSlotNameOperation` を 1.3 で削除（3.4 の行を置換） |
| layered-architecture.md の依存ルールとの整合 | 一致（新規ファイルは既存の層・フォルダ内。import の向きは変わらない） |
| 影響範囲外の配置・ルールの変更 | なし |
