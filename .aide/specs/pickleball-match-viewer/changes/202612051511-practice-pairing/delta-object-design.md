# 差分: オブジェクト設計（object-design-*.md・function-spec-*.md）

> `object-design`（mode: delta）の代行出力（実行者が手順を代行。違反として自己申告）。既存の object-design-*.md・function-spec-*.md は変更しない（反映は Step12）。**クラス・関数のシグネチャ・処理概要・テスト観点の本文は、分割された delta-design-*.md にある**（本書はレイヤーごとの一覧・依存・SOLID の確認と、既存設計書のどこへ反映するかの対応）。読んだ範囲: object-design-*.md・function-spec-*.md は**未読**（見出しも確認していない。違反として自己申告）。代わりに実コード（`src` の該当ファイル）と program-structure.md・layered-architecture.md の方針で既存の流儀を確認した。Step12（doc-sync）で既存の設計書を全行読んで反映する。

## 1. 影響を受けるレイヤーと反映先
| レイヤー | 追加するクラス・関数 | 反映先の既存設計書（Step12 で追記） |
|---|---|---|
| domain（共通） | 値オブジェクト・名簿・設定・ラウンド・集約・成績・JSON・CSV 解析・ペア決め（31ファイル） | object-design-shared-logic-domain.md（クラス設計）。ポート `PracticeSessionRepository` は同書のポート節 |
| infrastructure（共通） | `SupabasePracticeSessionRepository`・`PracticeSessionMapper` | object-design-shared-logic-infrastructure.md |
| application（運営） | ポート3・`PracticeWorkspace`・`PracticeRoundService`・`PracticeRosterImportService`・`PracticeRemoteService`・型 | object-design-admin-page-application.md |
| application（閲覧） | `PracticeViewerService`・型 | object-design-viewer-page-application.md |
| infrastructure（運営） | `LocalStoragePracticeSessionStore`・`SupabasePracticeUploadGateway`・`PracticeUploadResultMapper`・`TextDecoderRosterCsvReader`・`MathPairingRandom` | object-design-admin-page-infrastructure.md |
| infrastructure（閲覧） | 追加なし（既存の `LocalStorageNameStore` などは不変） | object-design-viewer-page-infrastructure.md は変更なし |
| presentation（運営・閲覧） | 描画関数・ハンドラ・状態・文言 | function-spec-admin-page.md・function-spec-viewer-page.md（関数仕様。クラスでなく関数・型の組み） |
| shared | `formatLocalDate` | function-spec-shared-logic.md |
| DB | テーブル・RPC・補助関数 | function-spec-supabase-schema-and-rpc.md |
| 既存の変更 | 画面ID・タブ・状態・サービス束・起動処理（フィールド追加と和集合の拡張） | 各書の該当クラス（`AdminUiState`・`AdminServices`・`AdminRenderContext`・`RenderDeps`・`ViewerUiState`・`HandlerContext`・`PinnedRounds` 周辺） |

## 2. クラス一覧（役割・依存・テスト容易性）
| クラス（種別） | 責務（1つ） | 主な依存 | テスト容易性 |
|---|---|---|---|
| `PracticeSession`（集約） | 練習会の状態遷移と不変条件（点数の消去規則を含む） | 値オブジェクト・`PracticeRoster`・`MemberSettingsBook`・`PracticeRound` | 純粋。実クラスのみで試験 |
| `PracticeRoster`・`MemberSettingsBook`・`MatchupRules`（値） | 名簿の規則／設定の相互性と矛盾拒否／対戦種類のON/OFF | `PracticeMember`・`MemberId` | 純粋 |
| `PairingPlanner`（ドメインサービス） | 出場者の候補を決め、探索して `RoundPlan` を返す | `PairingRandom`（注入）・`PairingSearch`・`PairingEvaluator` | 乱数を固定（`SeededPairingRandom`）して決定的 |
| `PairingEvaluator`・`PairingSearch`・`PairingCost` | 費用の評価／探索（全探索と山登り）／費用の比較 | `PairingContext`・`PairingRandom` | 純粋（乱数のみ注入） |
| `PairingContextBuilder` | `PracticeSession` から探索の入力を作る（窓・履歴・新参加者） | `PracticeSession` | 純粋 |
| `PracticeStandings`（ドメインサービス） | 成績の集計と並び（1件も複数件も） | `ScoredMatchRecord` | 純粋 |
| `RosterCsvParser`（ドメインサービス） | CSV 文字列の解析 | `Gender` | 純粋 |
| `PracticeSessionJson`（変換） | 練習会 ↔ JSON | 上記の値 | 純粋（往復） |
| `PracticeWorkspace` | 開いている練習会の保持・1操作1保存・複数管理 | `PracticeSessionStore`（ポート）・`Logger` | 実クラスの `InMemoryPracticeSessionStore` で試験 |
| `PracticeRoundService` | 入力の組み立て→ペア決め→追加／置換→保存 | `PracticeWorkspace`・`PairingPlanner` | 同上＋固定乱数 |
| `PracticeRosterImportService` | CSV の読み取り→名簿への追加 | `RosterCsvReader`（ポート）・`RosterCsvParser` | 実クラスの読み取り（文字列を返す実装）で試験 |
| `PracticeRemoteService` | アップロード・読み込み・削除（PINを保持しない） | `PracticeSessionRepository`・`PracticeUploadGateway`（ポート） | `RecordingPracticeUploadGateway`・`InMemoryPracticeSessionRepository` |
| `PracticeViewerService` | 練習タブの表示データの取得と保持 | `PracticeSessionRepository` | `InMemoryPracticeSessionRepository` |
| `LocalStoragePracticeSessionStore` ほかインフラ5クラス | ポートの実装 | `localStorage`・`supabase-js`・`TextDecoder` | 実ブラウザ・実サービス |

## 3. SOLID・テスタビリティの確認
- **単一責務**: 集約（状態遷移）・ペア決め（生成）・成績（集計）・JSON（変換）・CSV 解析を別のクラスに分けた。`PracticeWorkspace`（保持と保存）と `PracticeRoundService`（ペア決めの呼び出し）も分けた。
- **開放閉鎖**: 練習機能は既存クラスを変えずに追加で足した。既存の変更は、型の和集合・定数配列・フィールドの追加と分岐の追加に限る（画面登録の仕組みをリファクタリングしない判断は approach.md の「リファクタリング検討結果」）。
- **依存性逆転**: アプリケーション層は `PracticeSessionStore`・`PracticeUploadGateway`・`RosterCsvReader`（運営側のポート）と `PracticeSessionRepository`（ドメインのポート）に依存し、実装はインフラ層。乱数は `PairingRandom`。
- **インターフェース分離**: 運営の書き込み（`PracticeUploadGateway`）と読み取り（`PracticeSessionRepository`）を分けた。`AdminCommandGateway` に練習の操作を足さない。
- **テスタビリティ**: 時刻（`today`・`now`）・ID（`newSessionId`）・乱数（`PairingRandom`）はすべて注入。ダミーでなく振る舞いを持つ実クラス（in-memory・種つき乱数・記録つき）で試験できる。
- 外部連携部分（Supabase・localStorage・`TextDecoder`）の技術情報: 既存の調査（tech-investigation）と、既存クラス（`SupabaseEventRepository`・`LocalStorageNameStore`・`ImportTextDecoder`）の実コードの流儀に従った。新しい技術調査は不要（新しいライブラリなし）。
