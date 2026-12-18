# プログラム設計書一覧: pickleball-match-viewer

> 本書は設計WFフェーズ8の summary（object-designer-prompt.md, mode: phase8_summary）の手順をオーケストレータが代行して作成した。入力: 本フェーズで作成した object-design-*.md 6本と function-spec-*.md 4本（確定判定は layered-architecture.md、対象成果物は program-artifact-list.md の4件）。

## 設計方針サマリ

| 項目 | 内容 |
|---|---|
| DDD採用/不採用 | 採用（軽量。戦術パターンはエンティティ・値オブジェクト・集約・ドメインサービス・リポジトリIFのみ）。集約は `Event` と `MatchTable` の2つ。ドメイン層は shared-logic にのみ置き、viewer-page・admin-page は利用する側 |
| 設計モデルの確定（変更なし） | viewer-page=混合、admin-page=混合、shared-logic=混合、supabase-schema-and-rpc=関数。phase8 では変更していない（確定判定表と本書の関連設計書を1対1で照合済み） |
| SOLID原則の適用方針 | S: 責務ごとにクラスを分離（同期状態／表示データ組み立て／選択名保持、認証／実行／編集／取込／切替／イベント管理／Undo）。O: Undo対象・取込形式・同期状態はクラス追加で拡張。L: ポート契約（例外を出さず結果で返す）を全実装が順守。I: ポートは利用単位で最小。D: ポートは上位層（ドメイン・アプリケーション）に定義し、具象は各SPAの `main`（コンポジションルート）でコンストラクタ注入 |
| テスタビリティ確保の方針 | ドメイン層は外部依存のない純粋ロジック（モック・ダミー不要）。アプリケーション層は判断・状態遷移を外部アクセスから分離し、時刻・タイマー間隔を引数／設定値で渡す。外部連携（Supabase・SheetJS・ブラウザ保存領域）は試験用Supabase環境・実ライブラリ・実ブラウザで実サービス試験する（スタブ・ダミー実装は設計に含めない。ユーザー承認によるダミー許可の事実は無い） |
| 依存性逆転の適用範囲 | ドメイン層のポート3種（`EventRepository`・`MatchTableRepository`・`EventChangeNotifier`）、viewerのポート2種（`VisibilityNotifier`・`ParticipantNameStore`）、adminのポート3種（`AdminCommandGateway`・`AdminPinStore`・`MatchTableFileParser`）。QR描画はUI専用のためポートを設けない（YAGNI） |
| フェーズ8で決定した主な事項（phase7申し送り） | 名前・チーム名・イベント名の最大文字数と許可文字（ドメイン設計書「共通の制約値」）／現在ラウンドの未開始（`CurrentRound`＝0）／編集は枠単位（`SlotRef`）、ペアセル `OPEN` は2枠OPEN／localStorage不可時はそのタブ内のみ選択保持／A-EDIT編集中の他端末変更はダイアログを保持し競合はエラーコードで検知（`AdminWorkspace`）／過去イベント閲覧は運営ページ内（A-EVENTS）の読み取り専用表示／取込上書きUndoは上書き前の試合表を保持して同じ置換RPCで復元 |
| 変更WF 202612041255 の反映 | 閲覧ページのラウンド切替: `NextMatchFinder.scheduleOf` の追加（ドメインサービスのメソッド追加のみ）／`ViewerHomeQuery` の `buildAll`・`AllView` を `buildRound`・`RoundView`・`settlePins`・`HomeRoundCard` に置き換え（`buildHome` は引数の追加）／アプリケーション層の関数 `round-navigation.ts`（`resolveRoundNavigation`・`settlePinnedRound`。クラスにしない）／プレゼンテーション層の関数は廃止4（`decideAutoScroll`・`renderAll`・`renderAllTable`・`scrollToCurrentRound`）・追加4（`describeRoundEntry`・`formatRoundPosition`・`renderRound`・`renderRoundNav`）。function-spec-viewer-page.md の関数一覧は18件から20件。クラス数の増減なし。設計モデルの確定（混合・混合・混合・関数）・DDD採用・依存方向は変更なし |
| 変更WF 202612042124 の反映 | 名前の変更の範囲選択と名簿・欠席の伝播: ドメインに値オブジェクト `RenamePlan`（`RenameScope`・`RenameRejection` を含む）と `MatchTable.slotRefsOf` を追加／アプリケーション層に `RestoreRenameOperation`（Undo 実装は4つ）・`MatchTableEditService.planRename`・`renameSlot` の範囲引数・`EditOutcome` の4項目・ゲートウェイの2操作（`renameMember`・`restoreRenameMember`。12操作）・失敗コード3種（`NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND`・`ROSTER_FULL`）を追加／新RPC2本（`admin_rename_member`・`admin_restore_rename_member`）と補助関数 `private.rewrite_roster`（SQL 関数 21〜23）／プレゼンテーションに DLG-9 と `handler-rename.ts`（関数仕様書の関数件数 22 は不変。補助関数）。設計モデルの確定（混合・混合・混合・関数）・DDD採用・依存方向は変更なし |
| 変更WF 202612021415 の反映 | 名簿の自動作成（`RosterExtractor`・`Roster` を1つの一覧＋欠席者へ・`AbsentEntry`）／OPEN の伝播（`OpenPropagationPlan`・`MatchTableEditService.openSlot`・`RestoreOpenSlotsOperation`）／ゲートウェイ3操作の入れ替え（`importMatchTable`・`openSlotFromRound`・`restoreOpenSlots`）／新RPC3本（`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`）と `get_snapshot` の `roster.members`・`roster.absent`／V-ALL の行列表（`renderAllTable`）／欠席者の本人画面表示（`ParticipantRound.Absent`）。クラス数は、ドメインに値オブジェクト `AbsentEntry`・`OpenPropagationPlan` とサービス `RosterExtractor` を追加し、`RestoreSlotNameOperation` を `RestoreOpenSlotsOperation` に置換した（Undo 実装は3つのまま）。設計モデルの確定（混合・混合・混合・関数）・DDD採用・依存方向は変更なし |
| 変更WF 202612051511 の反映 | 練習用のペア決め（運営ページ）と閲覧ページの「練習」タブ: **追加が中心**。ドメインに `src/domain/practice/`（集約 `PracticeSession`、値オブジェクト・名簿・設定・ラウンド、ドメインサービス `PairingPlanner`・`PracticeStandings`・`RosterCsvParser`、変換 `PracticeSessionJson`）とポート `PracticeSessionRepository`・`PairingRandom`、インフラ（共通）に `SupabasePracticeSessionRepository`・`PracticeSessionMapper`、運営のアプリケーション層に `PracticeWorkspace`・`PracticeRoundService`・`PracticeRosterImportService`・`PracticeRemoteService` とポート3（`PracticeSessionStore`・`PracticeUploadGateway`・`RosterCsvReader`）、閲覧のアプリケーション層に `PracticeViewerService`、運営のインフラに `LocalStoragePracticeSessionStore`・`SupabasePracticeUploadGateway`・`PracticeUploadResultMapper`・`TextDecoderRosterCsvReader`・`MathPairingRandom`、DB に `practice_sessions`・RPC5本（読み取り3・PIN付き2）。既存は型の和集合・定数・フィールドの追加と振り分けの分岐の追加のみ（公開メソッドの引数・戻り値の変更なし）。UR-030 は練習だけを例外にした。設計モデルの確定（混合・混合・混合・関数）・DDD採用・依存方向は変更なし。実装時の補足は末尾の「実装時の設計補足一覧」（DS-1〜DS-27） |
| 変更WF 202612111000 の反映 | ログインのチーム選択（ドロップダウン）: **追加が中心**。ドメインにポート `TeamChoiceReader`、インフラ（共通）に `SupabaseTeamChoiceReader`（運営ページだけが使う）、admin-page のアプリケーション層に `TeamChoiceService` を追加。既存のポート・`get_team`・公開（閲覧）ページは変更なし。DB は追加のみ（`list_team_choices`）。プレゼンテーション層の関数の追加・変更は function-spec-admin-page.md の同名の章。関連設計書の表のリンクは変更なし |
| 変更WF 202612171444 の反映 | 閲覧ページの「自分の試合」「ドロー表」の2画面: アプリケーション層は `ViewerHomeQuery` の基準ラウンドの変更（`RoundBaseKind` 廃止・`HomeRoundCard` を予定1件に縮小・`buildHome` の固定表示の引数を削除・`settlePins` の home は常に null）のみで、クラス数の増減なし。プレゼンテーション層の関数は追加1（`renderViewSwitch`。`render-view-switch.ts`）で、function-spec-viewer-page.md の関数一覧は21件。設計モデルの確定（混合・混合・混合・関数）・DDD採用・依存方向は変更なし |
| 変更WF 202612181031 の反映 | 自分の試合の前後切替の復活と「この後の予定」の範囲: ドメイン層は `NextMatchResult` に基準ラウンド `base` を追加し `upcoming` を基準より後にした（`NextMatchFinder.find`）。アプリケーション層は `ViewerHomeQuery` の `RoundBaseKind` 再追加・`HomeRoundCard { baseKind, entry, navigation }`・`buildHome` の第3引数（固定表示。省略可）の復活・`settlePins` の home の整理・`baseOfHome` の廃止。プレゼンテーション層は `renderHome` が `renderRoundNav` を呼ぶ。クラス・関数の増減なし（関数一覧は21件のまま）。設計モデルの確定・DDD採用・依存方向は変更なし |

## クラス一覧

| クラス名 | 所属成果物・レイヤー | 役割（1行） | 主な依存先 |
|---|---|---|---|
| `Event` | shared-logic / ドメイン（集約ルート） | イベントの識別・設定・名簿（欠席者の記録を含む）・現在ラウンドと変更ルール | 値オブジェクト群 |
| `MatchTable` | shared-logic / ドメイン（集約ルート） | 試合の集合。枠編集・休憩者算出 | `Match`・`Roster` |
| `Match` | shared-logic / ドメイン（エンティティ） | 1ラウンド・1コートの試合 | `Pair`・`Slot` |
| 値オブジェクト群（`EventId`・`PlayerName`・`TeamName(s)`・`EventName`・`TimeOfDay`・`EventSettings`・`RoundNumber`・`CurrentRound`・`CourtId`・`RoundSchedule`・`Slot`・`SlotPosition`・`SlotRef`・`Pair`・`Roster`・`AbsentEntry`・`OpenPropagationPlan`・`RenamePlan`・`RawMatchRow` 等） | shared-logic / ドメイン | 入力の検証と値の意味を持つ不変オブジェクト | なし |
| `NextMatchFinder` | shared-logic / ドメイン（サービス） | 次の試合・休憩の判定と、自分の全ラウンドの予定（`scheduleOf`。変更WF 202612041255） | `EventSnapshot` |
| `RoundOverviewBuilder` | shared-logic / ドメイン（サービス） | 全コート表示用データの組み立て | `EventSnapshot` |
| `MatchTableImportValidator` | shared-logic / ドメイン（サービス） | 取込行の検証とMatchTable生成 | `MatchTable`・`Roster` |
| `RosterExtractor` | shared-logic / ドメイン（サービス） | 試合から出場者の名前の一覧（名簿の元）を作る（変更WF 202612021415 で新規） | `Match` |
| `EventRepository`・`MatchTableRepository`・`EventChangeNotifier` | shared-logic / ドメイン（ポート） | 整合した読み取り・変更通知の契約 | ドメイン型のみ |
| `SupabaseEventRepository`・`SupabaseMatchTableRepository` | shared-logic / インフラ（共通） | ポートのSupabase実装（`get_snapshot` RPC） | `SnapshotMapper`・`SupabaseErrorTranslator` |
| `SupabaseEventChangeNotifier` | shared-logic / インフラ（共通） | Realtime購読をChangeSignalへ変換 | supabase-js |
| `SupabaseClientFactory`・`SnapshotMapper`・`SupabaseErrorTranslator` | shared-logic / インフラ（共通） | クライアント生成（秘密キー拒否）・変換・エラー分類 | supabase-js・ドメイン |
| `ViewerSyncService` | viewer-page / アプリケーション | 取得・購読・同期状態（Loading/Live/Polling/Stale/Failed） | `EventRepository`・`EventChangeNotifier`・`VisibilityNotifier` |
| `ViewerHomeQuery` | viewer-page / アプリケーション | 自分の試合（表示ラウンド1枚と前後・戻るの動作）・ドロー表（ラウンド1つ分）の表示用データの組み立てと、ドロー表・自分の試合の固定表示の整理（純粋。旧: 全コート表示用データ。変更WF 202612041255・202612171444・202612181031） | `NextMatchFinder`・`RoundOverviewBuilder`・`round-navigation.ts` の関数 |
| `ParticipantSelection` | viewer-page / アプリケーション | 選択名の保持（メモリ＋端末内） | `ParticipantNameStore` |
| `LocalStorageNameStore`・`BrowserVisibilityNotifier` | viewer-page / インフラ（閲覧固有） | ポートのブラウザ実装 | Web Storage・Page Visibility |
| `AdminSession` | admin-page / アプリケーション | 認証状態とPIN保持 | `AdminCommandGateway`・`AdminPinStore` |
| `AuthorizedCommandExecutor` | admin-page / アプリケーション | PIN付与とエラー分類 | `AdminSession` |
| `AdminWorkspace` | admin-page / アプリケーション | 編集対象イベントの保持と他端末変更の反映 | `EventRepository`・`EventChangeNotifier` |
| `MatchTableImportService`・`MatchTableEditService`・`RoundSwitchService`・`EventAdminService` | admin-page / アプリケーション | 取込・枠編集・ラウンド切替・イベント管理 | ゲートウェイ・実行器・ドメイン |
| `UndoRegistry`・`UndoableOperation`（4実装。変更WF 202612042124 で `RestoreRenameOperation` を追加） | admin-page / アプリケーション | 直前1操作の取り消し | `AuthorizedCommandExecutor` |
| `SupabaseAdminCommandGateway`・`AdminRpcPayloadSerializer`・`AdminRpcResultMapper` | admin-page / インフラ（運営固有） | PIN付きRPCの呼び出しと変換 | supabase-js・ドメイン |
| `SessionStorageAdminPinStore`・`SheetJsMatchTableFileParser`・`ImportTextDecoder`・`ImportHeaderResolver` | admin-page / インフラ（運営固有） | PIN保持・CSV/xlsx解析 | Web Storage・SheetJS |
| `PracticeSession`（集約）・`PracticeRoster`・`MemberSettingsBook`・`MatchupRules`・`PracticeRound`・`PracticeMatch`・`MatchScore` ほか値オブジェクト（変更WF 202612051511） | shared-logic / ドメイン | 練習会の状態遷移と不変条件（名簿・設定・ラウンド・点数の消去規則） | 値オブジェクト群 |
| `PairingPlanner`・`PairingEvaluator`・`PairingSearch`・`PairingCost`・`PairingContextBuilder` | shared-logic / ドメイン（サービス） | 自動ペア決め（出場者の候補→辞書順の費用→全探索／山登り）。乱数は `PairingRandom` を注入 | `PracticeSession`・`PairingRandom` |
| `PracticeStandings`・`RosterCsvParser`・`PracticeSessionJson` | shared-logic / ドメイン（サービス・変換） | 成績の集計（1件・通算）／名簿 CSV の解析／練習会と JSON の相互変換 | 値オブジェクト群 |
| `PracticeSessionRepository`・`PairingRandom` | shared-logic / ドメイン（ポート） | 練習会の読み取りの契約／乱数の入口 | ドメイン型のみ |
| `SupabasePracticeSessionRepository`・`PracticeSessionMapper` | shared-logic / インフラ（共通） | 読み取りRPC3本の呼び出しと DB 行→ドメインの変換 | supabase-js・ドメイン |
| `PracticeWorkspace`・`PracticeRoundService`・`PracticeRosterImportService`・`PracticeRemoteService` | admin-page / アプリケーション | 練習会の保持・1操作1保存／ペア決めの呼び出し／名簿CSVの取込／アップロード・読み込み・削除（PINを保持しない） | `PracticeSessionStore`・`PracticeUploadGateway`・`RosterCsvReader`・ドメイン |
| `PracticeViewerService` | viewer-page / アプリケーション | 練習タブの表示データ（一覧・日別・通算）の取得と保持 | `PracticeSessionRepository`・`PracticeStandings` |
| `LocalStoragePracticeSessionStore`・`SupabasePracticeUploadGateway`・`PracticeUploadResultMapper`・`TextDecoderRosterCsvReader`・`MathPairingRandom` | admin-page / インフラ（運営固有） | 端末内保存／PIN付きRPC／CSVの読み取り／乱数 | localStorage・supabase-js・TextDecoder |
| `TeamChoiceReader` | shared-logic / ドメイン（ポート。変更WF 202612111000 で新規） | ログイン画面に出すチームの一覧（全件）の読み取りの契約（`TeamReader` とは別） | ドメイン型のみ |
| `SupabaseTeamChoiceReader` | shared-logic / インフラ（共通。運営ページだけが使う。変更WF 202612111000 で新規） | `TeamChoiceReader` のSupabase実装（`list_team_choices` RPC。形式不正は全体を失敗にする） | `SupabaseErrorTranslator`・supabase-js・ドメイン |
| `TeamChoiceService` | admin-page / アプリケーション（変更WF 202612111000 で新規） | ログイン画面が選ぶチームの一覧と読み込み状態（Idle／Loading／Loaded／Failed）の保持 | `TeamChoiceReader`・`Logger` |
| （関数群）画面描画・ハンドラ・`main` | viewer-page・admin-page / プレゼンテーション | 画面表示とイベント処理（関数仕様書） | アプリケーション層 |
| （SQL関数）`admin_*`・`get_snapshot`・`private.*` | supabase-schema-and-rpc | PIN検証・書き込み・整合読み取り | PostgreSQL・pgcrypto |

## レイヤー間のクラス関連図

```mermaid
graph TB
    subgraph PRES["プレゼンテーション層（関数。viewer/admin別）"]
        VMAIN["main（組み立て）"]
        VRENDER["描画・ハンドラ関数"]
    end
    subgraph APP["アプリケーション層"]
        VSYNC["ViewerSyncService"]
        VQUERY["ViewerHomeQuery"]
        VSEL["ParticipantSelection"]
        ASESS["AdminSession"]
        AEXEC["AuthorizedCommandExecutor"]
        AWS["AdminWorkspace"]
        ASVC["Import/Edit/RoundSwitch/EventAdmin Service"]
        AUNDO["UndoRegistry"]
        PORTS_APP["ポート: VisibilityNotifier / ParticipantNameStore / AdminCommandGateway / AdminPinStore / MatchTableFileParser"]
    end
    subgraph DOM["ドメイン層（shared-logic）"]
        AGG["Event / MatchTable（集約）"]
        DSVC["NextMatchFinder / RoundOverviewBuilder / MatchTableImportValidator"]
        PORTS_DOM["ポート: EventRepository / MatchTableRepository / EventChangeNotifier"]
    end
    subgraph INFRA["インフラ層"]
        ISHARED["Supabase{Event,MatchTable}Repository / SupabaseEventChangeNotifier / SnapshotMapper"]
        IVIEW["LocalStorageNameStore / BrowserVisibilityNotifier"]
        IADMIN["SupabaseAdminCommandGateway / SessionStorageAdminPinStore / SheetJsMatchTableFileParser"]
    end
    subgraph DB["Supabase（supabase-schema-and-rpc）"]
        SQL["get_snapshot / admin_* RPC / RLS / private.admin_pin"]
    end
    VMAIN --> VSYNC
    VRENDER --> VQUERY
    VRENDER --> ASVC
    VSYNC --> PORTS_DOM
    VQUERY --> DSVC
    ASVC --> AEXEC --> ASESS
    ASVC --> AGG
    AWS --> PORTS_DOM
    DSVC --> AGG
    ASESS --> PORTS_APP
    ISHARED -. 実装 .-> PORTS_DOM
    IVIEW -. 実装 .-> PORTS_APP
    IADMIN -. 実装 .-> PORTS_APP
    ISHARED --> SQL
    IADMIN --> SQL
```

- 依存方向は常に上位（プレゼンテーション→アプリケーション→ドメイン）。インフラは上位層のポートを実装する（依存性逆転。点線）。ドメイン層は他のどの層にも依存しない。
- 集約境界: `Event`（設定・名簿〔欠席者の記録を含む〕・現在ラウンド）と `MatchTable`（試合の集合）。集約間は `EventId` で参照する。

## 関連設計書

| プログラム成果物 | 種別 | 関連設計書 | 確認対象 |
|---|---|---|---|
| shared-logic | クラス設計書（ドメイン層） | [object-design-shared-logic-domain.md](./object-design-shared-logic-domain.md) | 品質確認対象 |
| shared-logic | クラス設計書（インフラ層・共通） | [object-design-shared-logic-infrastructure.md](./object-design-shared-logic-infrastructure.md) | 品質確認対象 |
| shared-logic | 関数仕様書 | [function-spec-shared-logic.md](./function-spec-shared-logic.md) | 品質確認対象 |
| viewer-page | クラス設計書（アプリケーション層） | [object-design-viewer-page-application.md](./object-design-viewer-page-application.md) | 品質確認対象 |
| viewer-page | クラス設計書（インフラ層・閲覧固有） | [object-design-viewer-page-infrastructure.md](./object-design-viewer-page-infrastructure.md) | 品質確認対象 |
| viewer-page | 関数仕様書（プレゼンテーション層） | [function-spec-viewer-page.md](./function-spec-viewer-page.md) | 品質確認対象 |
| admin-page | クラス設計書（アプリケーション層） | [object-design-admin-page-application.md](./object-design-admin-page-application.md) | 品質確認対象 |
| admin-page | クラス設計書（インフラ層・運営固有） | [object-design-admin-page-infrastructure.md](./object-design-admin-page-infrastructure.md) | 品質確認対象 |
| admin-page | 関数仕様書（プレゼンテーション層） | [function-spec-admin-page.md](./function-spec-admin-page.md) | 品質確認対象 |
| supabase-schema-and-rpc | 関数仕様書（SQL関数） | [function-spec-supabase-schema-and-rpc.md](./function-spec-supabase-schema-and-rpc.md) | 品質確認対象 |
| 全成果物共通 | ユビキタス言語辞書 | [ubiquitous-language.md](./ubiquitous-language.md) | 用語整合の確認対象 |
| 全成果物共通 | 設計モデル確定判定・レイヤー定義（phase7） | [layered-architecture.md](./layered-architecture.md) | 照合基準（変更しない） |
| supabase-schema-and-rpc | インフラ/IF設計（phase9で作成） | infra-interface-design.md | phase9成果物（テーブル・RLS・RPC契約） |

> 注: ドメイン層・アプリケーション層が存在しない成果物（viewer-page・admin-pageのドメイン層、supabase-schema-and-rpc のクラス設計書）は作成していない（確定判定表の「対応設計書」と1対1で一致）。

### 実装時の設計補足一覧（変更WF 202612051511。design-sync-log.md の DS-1〜DS-27）

> 差分設計の記述と実装の最終形が異なる箇所は、本表の「対応（実装）」が正である。原本は changes/202612051511-practice-pairing/design-sync-log.md（DS-12 は原本が消失し、復元版の推定を含む。PENDING-009）。各設計書（object-design-*.md・function-spec-*.md）にも関係する行を再掲した。

| ID | 日付 | 対象タスク | 種別 | 食い違いの内容 | 対応（実装） | 反映（設計書） |
|---|---|---|---|---|---|---|
| DS-1 | 2026-12-05 | D-092 | 設計の矛盾 | `formatPracticeDate(date: PracticeDate): string` は「年が現在と異なるとき年を付ける」とあるが、現在の年を知る引数がない（ドメイン・描画関数は時刻を読まない）。同じ章の `PracticeScreenInput` は `now: Date` を持つ | `formatPracticeDate(date: PracticeDate, now: Date): string` にした。曜日は日付だけから求め（`Date.UTC`）、年の比較だけ `now.getFullYear()`（端末の現地の年）を使う | delta-design-presentation-viewer.md 1章の表と本文を更新 |
| DS-2 | 2026-12-05 | D-027 | 設計の矛盾 | pairing-planner 2章は `MAX_COURT_COUNT`（25）を「`PracticeSession.withCourtCount` が使う」とするが、同 1章は「`PracticeSession`（集約）は `pairing-*` を import しない」。D-027 の依存先にも D-030（pairing-limits）がない | 集約の中に `PracticeSession.MAX_COURT_COUNT = 25`・`DEFAULT_COURT_COUNT = 2`・`MAX_ROUNDS = 100` を持たせ、pairing-limits は import しない。値のずれは試験（`maxCourtCount_equalsPairingLimit`）で検出する | delta-design-practice-domain.md に「8. 実装時の補足」を追加 |
| DS-3 | 2026-12-05 | D-016・D-017・D-021・D-027・D-014・D-011・D-032 | 設計の不足（補助型） | 設計に型名のない戻り値・入力がある | 次の補助型を追加した（公開の形は設計どおり）: `RosterAddition`（`PracticeRoster.add` の戻り値 `{roster, member}`）、`MemberPair`（`readonly [MemberId, MemberId]`）、`PracticeSessionInput`（`create`・`carryRosterTo` の入力）、`PracticeSessionParts`（`restore` の入力）、`BulkAddResult`（`addMembers` の戻り値）、`MatchWinner`、`GenderToken`、`MemberSettingEntry`。`PairingCost` は型（5つの数の組）と同名の定数オブジェクト（`compare`・`compareConditions`・`isPerfect`・`ZERO`）で実装した（設計の `PairingCost.compare(a, b)` の呼び方のため。クラスにしない） | delta-design-practice-domain.md「8. 実装時の補足」 |
| DS-4 | 2026-12-05 | D-015・D-018・D-022・D-027・D-011 ほか | 設計の曖昧さの解釈 | (a) `fromIssue` は REQUIRED・TOO_LONG・INVALID_CHAR しか決めていない。(b) `PracticeRound.of` の整合違反に使う `ValidationIssueCode` が未定。(c) `appendRound`・`replaceLatestRound` の「取りこぼし・重複」の失敗コードが未定。(d) `withPairKindAllowed` は `PracticeSession` を返す（結果型でない）が、名簿にいない人の扱いが未定。(e) CSV の `lineNumber` の数え方と「1行目」の定義が未定 | (a) それ以外のコードは `NAME_INVALID_CHAR` にする。(b) `{field:'round', code:'DUPLICATE'}`。(c) `MEMBER_NOT_FOUND`（設計の「参加者に含まれない」と同じコード）。(d) 名簿に残っていない人なら変更せず自分自身を返す。(e) `lineNumber` はレコードの開始位置の1始まりの物理行（クォート内の改行も数える）。見出しの判定は、空行を除いた最初のレコード | delta-design-practice-domain.md「8. 実装時の補足」 |
| DS-5 | 2026-12-05 | D-033 | 設計の表記（クラス→const） | 設計は `PairingContextBuilder` を「`static` メソッドを持つクラス」とするが、状態を持たない2関数で、既存の `PairingCost`（DS-3）と同じく型と同名の定数オブジェクトの方が一貫する。あわせて `pairKey(a, b)`（「小さいID-大きいID」）をエクスポートした（評価・探索が同じ鍵を使うため）。実装中に見つけた不具合: 試合数の窓の集計が、今は参加者でない人の出場も数えていた（`countGames` は集計対象を `ids` に限定するよう修正） | `PairingContextBuilder` を const オブジェクト（`forNextRound`・`forRedo`）、`pairKey` を関数として `pairing-context.ts` に実装 | delta-design-pairing-planner.md 3章の末尾に注記 |
| DS-6 | 2026-12-05 | D-028 | ファイル分割（200行目安） | `practice-session-json.ts` が272行になり、1ファイル200行以下の目安を超えた（コード品質レビューの指摘。同一パターンの繰り返しの例外に当たらない） | 読み取りの共通部品（`JsonFailure`・`bad`・`asObject`・`asList`・`asInt`・`unwrapName`・`guarded`・`memberRef`・`idList`）とラウンドの読み取り（`readRound`）を `src/domain/practice/practice-session-json-reader.ts`（109行）へ分けた。公開の形（`PracticeSessionJson`・`PracticeJsonIssue`・`PracticeSessionJsonValue`）は変わらない。同じフォルダ内の分割で依存方向に影響しない | delta-design-practice-domain.md「8. 実装時の補足」と delta-program-structure.md のファイル一覧に追記 |
| DS-7 | 2026-12-05 | D-046・D-051 | 設計の不足（試験用の実クラスの機能） | 設計は `InMemoryPracticeSessionStore` に `failNext`（QUOTA・UNAVAILABLE）を、`InMemoryPracticeSessionRepository` に「呼び出し回数の記録・失敗の注入」を決めているが、後続の試験（D-047 の「壊れていれば restoreIssue」、保存領域なし、D-055 の「古い応答で上書きしない」）に必要な操作が足りない | ストアに `setUnavailable(boolean)`・`corrupt(id)`、`failNext` の理由に `FAILED` を追加。リポジトリに `put`・`delete`・`failNext(method, error)`・`holdNext(method)`（応答を保留して順序を試験で決める）を追加。いずれも `tests/support/` 内の実クラスの機能で、本番コードに影響しない | delta-design-infrastructure.md 4章に追記（未反映の場合は Step12 で反映） |
| DS-8 | 2026-12-05 | D-035・D-047・D-072・D-093・D-094 | 設計の不足・矛盾（シグネチャ・補助型） | (a) `PairingSearch` の「評価回数の記録」の公開の形が未定。(b) `PracticeWorkspace` のコンストラクタの `deps` の型名が未定。(c) `renderPracticeList(sessions)` は日付の表示に現在時刻が必要（DS-1 で `formatPracticeDate` が `now` を受けるようになった）。(d) `renderStandings(input)` の `input` の形が未定。(e) 成績表の見出し・「8名・3ラウンド」・得失点差の符号付き表示の置き場所が未定 | (a) `PairingSearch.evaluationCount`（直前の探索で評価した配置の数を返す getter）を追加。(b) `PracticeWorkspaceDeps`（`newSessionId`・`today`・`now`）を `practice-workspace.ts` に定義。(c) `renderPracticeList(sessions, now)` にした。(d) `renderStandings(input: { rows: readonly PlayerStanding[] })`（呼び出し側が `PracticeStandings.of(session.scoredRecords()).rows` を渡す）。(e) `practice-view-text.ts` に `STANDINGS_COLUMNS`・`formatSessionCounts`・`formatPointDiff` を追加（運営ページはページ間 import 禁止のためファイル内に同じ見出しを持つ） | delta-design-pairing-planner.md 5章・delta-design-application.md 2章・delta-design-presentation-viewer.md 1章・delta-design-presentation-admin.md 2章に追記（Step12 で反映） |
| DS-9 | 2026-12-05 | D-035 | ファイル分割（200行目安） | `pairing-search.ts` が214行になり「1ファイル200行以下」の目安を超えた | 組み合わせの生成器 `combinations(values, k)` を `src/domain/practice/pairing-combinations.ts`（新規・27行・試験 `tests/domain/practice/pairing-combinations.test.ts`）へ分けた。同じフォルダ内の分割で依存方向に影響しない | delta-design-pairing-planner.md 1章のファイル一覧と delta-program-structure.md に追記（Step12 で反映） |
| DS-10 | 2026-12-05 | D-049・D-052・D-056・D-059・D-095 | 設計の不足・矛盾（シグネチャ・補助型） | (a) `PracticeSessionMapper` は「純粋」とされるが、「範囲外の記録行を捨てた件数をログに出す」ためロガーが要る。(b) `renderPracticeDetail(detail)` は日付の表示に現在時刻が要る（DS-1・DS-8 と同じ理由）。(c) `PracticeRemoteService` の戻り値の型名（設計は `LoadRemoteOutcome`・`UploadOutcome`・`RemoveOutcome` の名前だけ）と、`PracticeRosterImportService` の `PracticeImportOutcome` の形。(d) 日別の画面の文言・ラウンド見出し・コート表示の置き場所。(e) 同じフォルダ内の import は別名 `@/` ではなく `./` で書く（ESLint の規則。初回に違反を検出し修正） | (a) `new PracticeSessionMapper(logger)`。(b) `renderPracticeDetail(detail, now)`。(c) `ListRemoteOutcome`・`LoadRemoteOutcome`・`UploadOutcome`・`RemoveOutcome`（`needsConfirm`・`notFound`・`failure` を区別）、`PracticeImportOutcome`（`ok:true` で added/skipped、`ok:false` で TOO_LARGE/UNREADABLE/NO_SESSION）。(d) `practice-view-text.ts` に `loading`・`notFound`・`rest`・`noRounds`・`dayStandings`・`unrecorded`・`versus`、`formatRoundTitle`・`formatCourtLabel` を追加 | delta-design-application.md 2章・delta-design-infrastructure.md 2章・delta-design-presentation-viewer.md 1章に追記（Step12 で反映） |
| DS-11 | 2026-12-05 | D-065・D-081・D-096・D-097 | 設計の不足・タスク順序の影響 | (a) ダイアログの型（`PracticeDialogProps`・`PracticeDialogContext`）の置き場所が未定（ui-state で `dialog: PracticeDialogProps \| null` を使うが、定義は D-074 の描画関数側の予定）。(b) D-081（Wave 10）で `ADMIN_TAB_ROUTES` に `practice` を加えると、`render-admin-app.ts` の `TAB_LABELS`（`Record<(typeof ADMIN_TAB_ROUTES)[number], ...>`）で型エラーと、既存試験の「タブは5つ」の期待値の失敗が出る（D-088 が後の Wave 14 のため）。(c) `PracticeTabView`（`list`・`total`）の置き場所。(d) `renderPracticeScreen` を使うときのフッターの文言 | (a) 型を `practice-ui-state.ts` に定義した（D-074 はここから import する）。`resetOnSessionChange(state)` を追加（「開いている練習会が変わるときの初期化」の実体）。(b) 型検査を0件に保つため、`TAB_LABELS` に `practice: { icon: '◎', text: '練習' }` を先行して追加（D-088 の 1.2 の一部）し、`render-admin-app.browser.test.ts` の期待値（タブ・href をいずれも6つ）を更新した。練習の画面本体・ログイン前の描画は D-088 で行う（それまではタブを押しても従来の画面が出る）。(c) `render-practice.ts` に `PracticeTabView` を定義し、`handler-practice.ts` が import する。(d) 最終取得時刻は「最終取得 HH:MM:SS」（未取得は空） | delta-design-presentation-admin.md 1章・delta-design-presentation-viewer.md 1・2章・delta-design-existing-changes.md 1.2 に追記（Step12 で反映） |
| DS-12 | 2026-12-05 | D-069・D-077 | 設計の不足（操作の関数。※推定：原本の記述は消失したため、D-069・D-077 の記録（工程チェック表の設計準拠欄・親タスク完了チェックの注記）から復元） | 画面設計（gui-design 2.2）には試合の画面の参加者に「全員を選ぶ」「選択を解除」があるが、delta-design-presentation-admin.md の描画関数・操作関数の一覧には載っていない | `renderPlay`（D-069）に「全員を選ぶ」「選択を解除」のボタンを追加し、`handler-practice-play.ts`（D-077）に `selectAllParticipants`・`clearParticipants` を追加した（設計外の追加。画面設計どおり） | 差分設計への補足の有無は原本の記録が消失しており不明（推定：Step12 で反映） |
| DS-13 | 2026-12-05 | D-075・D-076・D-077・D-078・D-079 | 設計の不足（操作関数の引数・補助の挙動・試験の部品） | (a) 操作ハンドラの試験は、D-105（運営の試験キットへの practice の追加・Wave 16）より前に、実の練習サービスを載せた `ActionContext` を要する。(b) 操作関数の引数の型（`id`・`kind`）が未定。画面の属性の改ざんを無視する責務の置き場所が未定（D-078 の試験観点は `data-kind` の改ざん）。(c) 「同じ人をもう一度押す」ときの挙動が未定（設定を開く・固定ペア・入れ替えの1人目）。(d) PIN が空のまま確定したとき、送信前の扱いが未定。削除に成功したあとの一覧の扱いが未定。(e) 練習の画面の切り替えの要素 ID・ログイン状態の持ち方が未定 | (a) `tests/support/practice-handler-kit.ts`（`createPracticeHandlerKit`）を新設。`createHandlerKit` に実の `PracticeWorkspace`・`PracticeRoundService`・`PracticeRosterImportService`・`PracticeRemoteService` と、`InMemoryPracticeSessionStore`・`InMemoryPracticeSessionRepository`・`RecordingPracticeUploadGateway`・`SeededPairingRandom` を載せる。名簿の CSV の読み取りは D-061（Wave 14）が未実装のため、キット内に `ImportTextDecoder` を使う実装（UTF-8 → Shift_JIS・1MB 上限）を持つ。D-105 では `admin-handler-kit.ts` に practice を足し、このキットを共通の部品へ寄せる。(b) 人の ID は `MemberId`・`PracticeSessionId` で受け（文字列からの変換と不正値の無視は D-080 の振り分けが行う）、種類（`kind`）は文字列で受けて定数の一覧に含まれるものだけを処理する（含まれなければ何も変えず再描画もしない）。点数ボタンは設計どおり要素を受けて検査する。(c) `openMemberSettings` は選択中の人をもう一度選ぶと閉じる。`setFixedPartner` は現在の固定相手と同じ人を指定すると解除（`null` も解除）。`pickSwap` は1人目と同じ人をもう一度押すと1人目を取り消す。(d) PIN が空のアップロード・削除は送信せず「運営PINを入力してください」をダイアログ内に出す。削除に成功したらダイアログを閉じて一覧を読み直す。(e) 切り替えは `id="practice-tab-{view}"`・本文は `id="practice-panel"`（`role="tabpanel"`）。`renderPractice` は `data-logged-in` を持つ（表示の違いはヘッダー側）。名簿の取込欄の `data-input` は `practice-roster-file` | delta-design-presentation-admin.md 2・3章・delta-design-tests.md に追記（Step12 で反映） |
| DS-14 | 2026-12-05 | D-058・D-080・D-076 | 設計の不足・ファイル分割 | (a) `local-storage-practice-session-store.ts` が229行になり「1ファイル200行以下」の目安を超えた。(b) 描画（D-070）が出す `practice-member-edit-cancel`（修正の取消）の処理が D-076 の関数一覧にない。(c) `dispatchPracticeAction` の戻り値（未知の `practice-*` を true にするか）、チェック欄・ファイル欄の入力の値の渡し方、名前・日付の入力欄を空にして保存したときの扱いが未定。入力が空文字のままだと「まだ触っていない」と区別できず、「空にして保存」の拒否（AC-108）に届かない | (a) 一覧の保存形式（検査・直列化・要約との変換）を `src/infrastructure/admin/practice-store-index.ts`（新規・約110行・同じフォルダ内の分割で依存方向に影響しない）へ分けた。(b) `handler-practice-roster.ts` に `cancelEditMember(ctx)` を追加（D-076 の補足。試験1件を追加）。(c) `dispatchPracticeAction` は `practice-` で始まる操作を（未知のものも）扱ったとして true を返し、既存の振り分けへ進ませない。`practice-carry-roster` の値は `'true'`／`'false'`（D-086 が `String(checked)` を渡す）、`practice-roster-file`（ファイル欄）は D-086 が `importCsv(ctx, file)` へ渡す。名前・日付の入力欄が空になったときは空白1つを入れて「空にした」ことを表し、確定時に REQUIRED／INVALID_FORMAT で拒否する（空文字は「触っていない」＝今の値のまま）。人の ID の属性は安全な整数だけ受け付ける | delta-design-presentation-admin.md 3章・delta-program-structure.md に追記（Step12 で反映） |
| DS-15 | 2026-12-06 | D-086・D-103 | 設計の不足（操作の細部） | (a) 取込ファイル欄の確定後の扱いが未定（同じファイルを選び直しても `change` が出ない）。(b) 閲覧の練習タブを開き直したときの切り替え（練習日／通算成績）の扱いが未定（画面設計 5章は「一覧から始め直す」）。(c) 閲覧 `handlers.ts` の先頭の BOM が外れた（機能に影響なし） | (a) `practice-roster-file` の取込が終わったら欄の値を空にする。(b) `#/practice` を開くたびに `ui.practiceView = 'list'`・`closeSession()`・`load()` を行う（`openPracticeTab`。起動時にも呼ぶ）。(c) 保存時のエンコード差。そのまま | delta-design-existing-changes.md 1.6・2.4 に補足（Step12 で反映） |
| DS-16 | 2026-12-06 | D-089・D-101 | 設計の不足（CSS の部品名・試験） | (a) 設計は `.practice-*` の部品としか書いておらず、具体的な名前・構造がない。(b) 閲覧の CSS には `.notice` がなく、練習タブの読み込み失敗の表示（`notice error`）が装飾されない。(c) 運営の `select`（性別の選択）に既存のスタイルがない。(d) 高さ48px以上・320pxの横ずれなし・6タブの確認を実ブラウザで行う試験が delta-design-tests.md にない | (a) 描画関数が付けているクラスをすべて定義した（新しい色の変数は足さない）。(b) `viewer.css` に `.practice-main .notice`（練習タブの中だけ）を足した。(c) `.practice select` だけに適用（既存の画面に影響しない）。選択中の人の✓は `.practice .name-button[aria-pressed='true']::before`（練習の中だけ）。(d) `tests/presentation/admin/practice-layout.browser.test.ts`（11件）・`tests/presentation/viewer/practice-layout.browser.test.ts`（6件）を新設 | delta-gui-design.md 4章・delta-design-tests.md 1章に補足（Step12 で反映） |
| DS-17 | 2026-12-06 | D-105 | 設計の不足（試験用部品の置き場所） | D-105 は `admin-handler-kit.ts` に practice を足すとだけ決めている（DS-13 は「共通の部品へ寄せる」）。練習の組み立て（`PracticeWorkspace`・各サービス・試験用の実クラス・名簿の CSV の読み取り）を `admin-handler-kit.ts` に直書きすると、同じ組み立てが `practice-handler-kit.ts` と重複する | 組み立てを新設の `tests/support/practice-services-kit.ts`（`createPracticeServicesKit(logger)`）に一本化した。`createHandlerKit` はこれを `AdminServices.practice` に載せ、`HandlerKit.practiceKit` で保存先・読み取り先・アップロード先の実クラスを公開する。`practice-handler-kit.ts` の `createPracticeHandlerKit` はそれを返す薄い関数にした（`practiceCtx` は `ctx` と同じもの）。既存の試験の呼び出しは不変 | delta-design-tests.md 1.5 に追記（Step12 で反映） |
| DS-18 | 2026-12-06 | D-040・D-064 | 設計の不足（試験の規模・ロックの扱い） | (a) delta-design-tests.md 1.1 は「乱数の種を100通り変えて」とするが、全探索が大きい12人・3コートの組は1種あたり約0.5秒かかり、100通りでは約49秒（単体試験の既定の制限5秒を超える）。(b) 同 1.3 の統合試験は「誤PIN・ロック・上書き・削除」とするが、ロックを起こす試験は同じ試験用DBを使う他の統合試験（運営PINの連続失敗）を巻き込む | (a) 12人の組だけ種を20通り（約10秒）にし、制限時間を60秒にした（5〜10人の組は100通りのまま）。定数 `HEAVY_SEED_COUNT`・`HEAVY_TIMEOUT_MS` に理由を書いた。(b) 統合試験は誤PINを1回だけ使い、ロックの共有（AC-100）は pgTAP（delta-design-db-rpc.md 7章）で確かめる | delta-design-tests.md 1.1・1.3 に補足（Step12 で反映） |
| DS-19 | 2026-12-06 | D-085・D-087 | 設計の補足（共通部品の再利用・リンクの並び） | (a) 設計 1.7 は logout で練習のダイアログ・コンテキスト・PIN 欄の3つを初期化するとするが、ダイアログのエラー・送信中の状態（`dialogError`・`dialogBusy`）が残ると次に開いたとき古い表示になる。同じ初期化を行う `closeDialog` が handler-practice-remote.ts にある。(b) 設計 1.8 はログイン画面の「参加者向けページへ戻る」の「その上」に練習のリンクを置くとする。既存の試験が最初の `a` を参加者向けのリンクとして選んでいた | (a) `handler-practice-remote.ts` の `closeDialog` を export して logout から使う（5項目を初期化。重複する関数は書かない）。(b) 練習のリンクを独立の段落（`p.sub.small`）にして参加者向けリンクの上に置き、既存の試験は参加者向けリンクを `href="../"` で選ぶよう更新した | delta-design-existing-changes.md 1.7・1.8 に補足 |
| DS-20 | 2026-12-06 | D-107・D-109 | 設計の不足（試験の対象の具体） | (a) delta-design-tests.md 2章は「練習の画面（運営・閲覧。ログイン前・ログイン後・ダイアログ・0件・結果あり）を走査の対象に加える」とだけ書き、具体的な組み合わせがない。(b) contrast.test は「新しい色の組み合わせを足す場合のみ一覧に追加」とするが、CSS には主色の面に白文字を載せる練習の部品が2つ加わっている | (a) 閲覧 11状態＋日別の結果ありと同期失敗3種、運営は切り替え5つ×ログイン前後・0件・ダイアログ3種×ログイン前後・アップロード済み一覧4状態・保存失敗を走査する（計36件）。(b) 主色の面の白文字の一覧に2部品を追加した。ほかの色の組み合わせは既存の変数どうしで配色表の範囲内 | delta-design-tests.md 2章に補足（Step12 で反映） |
| DS-21 | 2026-12-06 | （性能測定） | 測定の記録（設計の変更なし） | ペア決め `PairingPlanner.plan` の1ラウンド分の所要時間を Node で測った（運営はスマホで使い、スマホは PC の約4倍遅いと仮定。PC で 250ms 超なら対処する基準）。12人3コート・16人4コート・20人5コート・40人10コート・100人25コートの、第1ラウンドと第8ラウンド（7ラウンド分の履歴）、設定あり（固定ペア・ペアにしない・対戦させない）・なしの20条件を各5回測り、さらに 8〜30人×コート2〜人数/4 と 60人15コート・100人20コートを含む328条件で最大値を探した（性別は3人に1人が男性） | 20条件の最大は 12人3コートの 59〜79ms（第1ラウンド）と 53〜98ms（第8ラウンド）、16〜100人は第8ラウンド設定ありの 100人25コートで 24〜52ms が最大（全探索が打ち切られて山登りになるため）。328条件の最大は 12人・16人・24人の3コートの第8ラウンドで 104〜133ms（全探索の評価が上限 20万通りに近い）。250ms を超える条件はなかったため、探索の上限・コードは変更しない。スマホ4倍なら最大でも約 0.5秒（1秒以内の目安内）。Wave 17 の「約0.5秒」は、ペア決めの保証の試験が1種ごとに複数回ペア決めと検査をし、ほかの試験と並列で走っていたための値と考えられる。測定の試験は一時的に作り、測定後に削除した | delta-design-pairing-planner.md の性能の項に追記（Step12 で反映） |
| DS-22 | 2026-12-06 | D-110 | 設計の補足（通し試験の範囲） | delta-design-tests.md 1.4 は通し試験の画面操作の範囲（描画関数・ハンドラのどこまで通すか）を決めていない。CSV の見出しは先頭セルが「名前」で始まるときだけ見出しになる（「氏名」は名前の行として読まれ、性別が読めず1件飛ばされる） | 操作ハンドラ（`addMember`・`importCsv`・`selectAllParticipants`・`setCourtCount`・`startRound`・`recordScore`）を実の `PracticeWorkspace`・`PracticeRoundService`・`PracticeRosterImportService`（`TextDecoderRosterCsvReader`）・実 `LocalStoragePracticeSessionStore`（実 `localStorage`）に載せて通し、最後に `renderStandings` で人ごとの成績の表示を確かめる。ページ全体の描画の振り分けは既存の `render-admin-app`・`handlers` の試験が担う。見出しは「名前,性別」で書いた | delta-design-tests.md 1.4 に補足（Step12 で反映） |
| DS-23 | 2026-12-07 | （Step11 工程①） | 試験の不安定（性能試験の壁時計の上限） | tests/domain/practice/pairing-planner.performance.test.ts の plan_with100PlayersAfterTenRoundsAndSettings_finishesWithin300ms が、全試験の並列実行時に「最速値 805ms < 300ms」で失敗した（単独・PC での実測は最大 133ms 程度。DS-21）。壁時計の 300ms は並列実行・CI の負荷に弱く、GitHub Actions の unit が落ちると公開が止まる | 時間の上限 PLAN_BUDGET_MS を 300ms → 2000ms、測定回数 MEASURE_COUNT を 3 → 5 に変更し、時間の検査は「桁違いに遅くなっていないか」だけを見る粗い安全網とした。性能の主な保証は、時間に依存しない評価回数の上限の試験（searchHillClimb_*・searchExhaustive_*。25,000回・全探索の上限）が担う。試験名の inishesWithin300ms は inishesWithinBudget に改めた（3件）。設計の基準（スマホで1秒以内）は変えない | delta-design-tests.md 1.1 に補足 |
| DS-24 | 2026-12-07 | D-111（Step11 工程④ SG-05 NG からの差し戻し） | 設計の不足（描き直しとボタン操作の関係） | 設計は「入力欄の change で状態を更新し、subscribe で画面全体を描き直す」とするが、欄に入力したまま直接ボタンを押すと、押した瞬間（mousedown 後のフォーカス移動）に欄の change が起き、描き直しでボタンが作り直されて離した要素が別物になり click が起きない（コート数の入力後の「試合を始める」が1回目に効かない。スマホ実機でも起きうる）。前回の試み（setCourtCount の描き直しだけ止める）は workspace.subscribe 経由の描き直しで効かなかった。同型の箇所の調査: change で状態を更新して描き直す欄は、コート数（setCourtCount）と練習会の日付（practice-session-info の保存）の2つ。名前・性別・編集中の欄・取込の選択・PINは ui の更新だけで描き直さない。人ごとの設定・対戦のON/OFF・点数・参加者は click（ボタン）で、change を伴わない | `handlers.ts` の `refresh()` に、ボタンを押している間（pointerdown/mousedown〜mouseup/click。上限 `PRESS_GUARD_MS`=1秒）は描き直しを待たせる仕組みを追加した。click の前に待機を終え（操作の描き直しは通常どおり）、待たせた描き直しは離した直後に1回行う。個々の欄でなく描き直しの入口で止めるので、同型の欄・将来の欄にも効く。コート数を input で反映する案は、フォーカス復元と入力途中の値の扱いが増えるため採らなかった | delta-design-presentation-admin.md に補足 |
| DS-25 | 2026-12-07 | D-112（Step11 工程④ LC-08 の注記からの差し戻し） | 設計書間の食い違い（保存失敗の警告の文言） | delta-gui-design.md は容量不足の警告を「端末に保存できませんでした。ブラウザの保存領域の容量を確認してください。入力は画面上では続けられますが、閉じると失われます」とし、delta-design-presentation-admin.md と実装は「端末に保存できませんでした。容量を確認してください」だった（AC-098 は両方満たす） | オーケストレータ判断で、利用者への説明として正しい GUI 設計の文言に合わせた。実装（practice-messages.ts の QUOTA）・試験2本・delta-design-presentation-admin.md を更新。UNAVAILABLE・FAILED は変更なし | delta-design-presentation-admin.md の render-practice.ts の項を修正済み |
| DS-26 | 2026-12-07 | D-113（Step11 工程④ EX-05 NG からの差し戻し） | 試験の不安定（性能試験のテストタイムアウト） | tests/domain/practice/pairing-planner.performance.test.ts の壁時計の試験が、`npm test`（全体・並列）で既定のテストタイムアウト 5000ms に当たって失敗した（2回とも再現。単独は1.3秒）。1試験内で `plan` を最大5回測るため、並列・CI（2コア程度）の負荷で合計が 5000ms を超える。DS-23 で緩めたのは壁時計の上限（2000ms）だけだった | describe に TEST_TIMEOUT_MS（60,000ms）を設定し、`fastestMs` は上限内に収まった回で測りをやめる形に変更した。壁時計の上限 2000ms・評価回数の上限の検査は変えない。性能の主な保証は評価回数の上限の試験が担う（DS-23 のとおり） | delta-design-tests.md 1.1 に補足 |
| DS-27 | 2026-12-07 | D-114（Step11 工程④ UP-03・UP-04・UP-06・UP-11・VW-11 の NG からの差し戻し） | 実装漏れ（練習の文言・表示が GUI 設計とずれていた） | delta-gui-design.md は、誤PIN「あとN回で60秒間ロックされます」・ロック中「…N秒後に再試行してください（ロック中は正しいPINでも受け付けません）」・通信失敗「接続できませんでした。端末の内容は変わっていません。もう一度お試しください」・削除ダイアログに名前と日付・通算成績に「名前は完全一致で合算する」旨の注記、と定めていたが、実装は「60秒ロック」・注記なし・別の通信失敗文言・日付なし・注記なしだった（挙動は期待どおり）。delta-design-presentation-admin.md の practice-messages の例も「60秒ロック」と書かれていて GUI 設計と食い違っていた | 実装を GUI 設計に合わせた（練習用の practice-messages.ts・render-practice-dialog.ts・閲覧の通算成績のみ。交流戦の login-state.ts・messages.ts・supabase-error-translator.ts は変更なし）。GUI 設計に通算成績の注記の正確な文言がなかったため、利用者に分かりやすい「名前は完全一致で合算します（全角と半角・空白の違う名前は、別の人として数えます）」を採った。削除ダイアログの日付は一覧と同じ YYYY-MM-DD の形。差分設計の例の文言を GUI 設計に合わせた | delta-design-presentation-admin.md・delta-design-presentation-viewer.md に補足 |

