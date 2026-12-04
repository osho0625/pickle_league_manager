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
| `ViewerHomeQuery` | viewer-page / アプリケーション | ラウンド1つ分の表示用データの組み立てと固定表示の整理（純粋。旧: 全コート表示用データ。変更WF 202612041255） | `NextMatchFinder`・`RoundOverviewBuilder`・`round-navigation.ts` の関数 |
| `ParticipantSelection` | viewer-page / アプリケーション | 選択名の保持（メモリ＋端末内） | `ParticipantNameStore` |
| `LocalStorageNameStore`・`BrowserVisibilityNotifier` | viewer-page / インフラ（閲覧固有） | ポートのブラウザ実装 | Web Storage・Page Visibility |
| `AdminSession` | admin-page / アプリケーション | 認証状態とPIN保持 | `AdminCommandGateway`・`AdminPinStore` |
| `AuthorizedCommandExecutor` | admin-page / アプリケーション | PIN付与とエラー分類 | `AdminSession` |
| `AdminWorkspace` | admin-page / アプリケーション | 編集対象イベントの保持と他端末変更の反映 | `EventRepository`・`EventChangeNotifier` |
| `MatchTableImportService`・`MatchTableEditService`・`RoundSwitchService`・`EventAdminService` | admin-page / アプリケーション | 取込・枠編集・ラウンド切替・イベント管理 | ゲートウェイ・実行器・ドメイン |
| `UndoRegistry`・`UndoableOperation`（4実装。変更WF 202612042124 で `RestoreRenameOperation` を追加） | admin-page / アプリケーション | 直前1操作の取り消し | `AuthorizedCommandExecutor` |
| `SupabaseAdminCommandGateway`・`AdminRpcPayloadSerializer`・`AdminRpcResultMapper` | admin-page / インフラ（運営固有） | PIN付きRPCの呼び出しと変換 | supabase-js・ドメイン |
| `SessionStorageAdminPinStore`・`SheetJsMatchTableFileParser`・`ImportTextDecoder`・`ImportHeaderResolver` | admin-page / インフラ（運営固有） | PIN保持・CSV/xlsx解析 | Web Storage・SheetJS |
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
