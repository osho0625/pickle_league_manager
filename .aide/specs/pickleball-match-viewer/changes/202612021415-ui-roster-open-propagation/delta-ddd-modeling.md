# 差分設計: ユビキタス言語・レイヤードアーキテクチャ（ubiquitous-language.md・layered-architecture.md）

> 作成: ddd-modeling (aide-powers skill) の Delta プロセス（プロセスC。Step1〜4）を、サブエージェントを起動できないため本エージェントが実行した。既存の ubiquitous-language.md・layered-architecture.md（該当箇所を検索して読込）は変更していない。ユーザーへの合意確認は、オーケストレータの Step3 に委ねる。

## 1. 影響箇所の特定（Step1）
| 観点 | 判定 | 根拠 |
|---|---|---|
| 既存のレイヤー構成・依存ルールへの影響 | なし | 新クラス（`AbsentEntry`・`RosterExtractor`・`OpenPropagationPlan`）はドメイン層、`RestoreOpenSlotsOperation` はアプリケーション層、新RPC はインフラ層（SQL）。依存方向は変わらない |
| DDD 採用可否・アーキテクチャパターンの再判断 | 不要 | 休憩者の算出・欠席者・OPEN 伝播の計画というドメインルールが増える方向であり、採用理由（ルールの存在・自チームでの変更・再利用）は強まる。設計モデル確定判定（クラス構成／関数構成／混合構成）の再判定も不要（新規の成果物は増えない） |
| ユビキタス言語への新規用語の追加 | 必要 | 「欠席者」「OPEN の伝播」「出場者の一覧（名簿の元）」が新しい概念になる。「名簿」の定義が変わる |
| ドメインモデルの変更 | 必要 | `Roster` の型（チーム別 → 1つの一覧＋欠席者）、新値オブジェクト `AbsentEntry`、新ドメインサービス `RosterExtractor`、新値オブジェクト `OpenPropagationPlan`（詳細は delta-object-design.md 1章） |

## 2. ubiquitous-language.md の差分（Step2）

### 2.1 用語対応表（初期版の「エンティティ・値オブジェクト（名詞）」）
| 用語 | before | after |
|---|---|---|
| 名簿 | `Roster`｜VO｜チームごとの名前の一覧 | `Roster`｜VO｜取り込んだ試合表に登場する名前の一覧（チームを分けない）と、欠席者の記録。上限100名 |
| チーム | `Roster内のチーム区分`｜VO｜チーム名は2つ（「チーム名 VS チーム名」） | `TeamNames`（2つのチーム名の組）｜VO｜画面のイベント名の表示にだけ使う。名簿の区分としては使わない（Roster の区分は削除） |
| 今ここ（現在ラウンド） | `CurrentRound`｜VO｜未開始または1〜Nのラウンド | 同左。備考: 設計上の用語として残す。**画面の文字には「現在ラウンド」を使う**（「今ここ」は表示しない） |
| 休憩者 | `MatchTable.restPlayersOf` の戻り値｜（算出値）｜名簿−そのラウンドの出場者 | 同左。名簿のうち、そのラウンドの出場者と、そのラウンド以降は欠席の人（欠席者）を除いた人。保存しない |
| 欠席者（新規） | — | `AbsentEntry`（名前と開始ラウンド）｜VO｜運営が名前を消して OPEN にした人。OPEN にしたラウンド以降は休憩者にも OPEN 枠への割当候補にも出ない。名簿には残る（V-PICK で選べて、UR-003 の「欠席または未登録」の判定が働く） |
| 出場者の一覧（新規） | — | `RosterExtractor.extract` の戻り値｜（算出値）｜試合表に登場する名前を、ラウンド・コート・位置の順の初出順に、重複なし・OPEN なしで並べたもの。取込時に名簿になる |
| OPEN の伝播（新規） | — | `OpenPropagationPlan`｜VO｜ラウンド n で名前を消して OPEN にしたとき、n 以降の同名の枠も OPEN になる、その対象の一覧（保存の前の計算結果） |
| 取込検証結果（エラー・警告） | エラーは取込不可、警告（名簿に無い名前）は継続可 | エラーは取込不可（名簿の上限100名の超過を含む）、警告（同一ラウンドの同名重複）は継続可。「名簿に無い名前」の警告は無い |

### 2.2 用語対応表（初期版の「振る舞い（動詞）」）
| 用語 | before | after |
|---|---|---|
| 名前を消してOPENにする | `MatchTable.openSlot`｜UC-020 | 運営の操作としては `MatchTableEditService.openSlot`（伝播の計画 `OpenPropagationPlan.of` ＋ ゲートウェイ `openSlotFromRound`）。`MatchTable.openSlot(ref)`（1枠）は枠単位のドメイン操作として残る |
| 取込検証する | `validate`｜列欠け・コート超過・名簿に無い名前 | `validate`｜列欠け・コート超過・名簿の上限超過 |
| 名簿を置き換える | `Event.replaceRoster`｜（運営操作の名簿保存と対応） | `Event.replaceRoster`｜ドメイン操作として残る。運営の「名簿を保存する」操作は廃止（名簿は取込で作られる） |
| 名簿を作る（新規） | — | 運営の操作ではなく、取込の副作用。`RosterExtractor.extract`（クライアントの件数表示・上限検証）と、DB の `admin_import_match_table`（保存の正） |
| 名前を元に戻す（OPEN化の取り消し） | `UndoRegistry.undoLast`｜RestoreSlotNameOperation | `UndoRegistry.undoLast`｜`RestoreOpenSlotsOperation`（伝播した枠と欠席者の記録をまとめて戻す） |
| 取込を元に戻す | `RestoreMatchTableOperation`｜試合表を戻す | `RestoreMatchTableOperation`｜試合表と、上書き前の名簿・欠席者の記録を戻す |

### 2.3 phase8 での詳細化に追記する項目
| 項目 | 内容 |
|---|---|
| 「初期版からの変更点」の表 | 休憩者の戻り値 `MatchTable.restPlayersOf`（引数に名簿を追加）は変更なし。「欠席者は名簿の `activeAt` で除かれる」点を備考に追記 |
| 「追加した用語（ドメイン層）」の表 | `AbsentEntry`（欠席者）・`RosterExtractor`（出場者の一覧を作るドメインサービス）・`OpenPropagationPlan`（OPEN の伝播の計画）を追加。型名の備考に、`Roster` が `team1`・`team2` を持たなくなった旨 |
| 「追加した用語（アプリケーション層・インフラ層）」の表 | `RestoreOpenSlotsOperation`（アプリケーション層。OPEN 伝播の取り消し）、`ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`（ゲートウェイの結果型）を追加。「取り消し可能な操作」の行から `RestoreSlotNameOperation` を外し、`RestoreOpenSlotsOperation` に置き換える。期限（切替5秒・OPEN化5秒・取込上書き10秒）は変えない |
| 「用語の整合チェック結果」 | 同義語の揺れの行を更新: 「今ここ」→正式名称は「現在ラウンド」（**画面の文言も「現在ラウンド」に統一。「今ここ」を表示しない**）。「名簿」と「メンバー表」→正式名称は「名簿」。「欠席者」と「欠席」→「欠席者」（人）と「欠席」（状態）を区別して使う |
| 「未対応の用語」の表 | 変更なし。追加: 「出場者の一覧」は `RosterExtractor` の戻り値という算出値（保存の正は DB の名簿） |

## 3. layered-architecture.md の差分（軽微。Step2）
| 箇所 | before | after |
|---|---|---|
| 成果物別の表（行1: viewer-page）のアプリケーション層の `ViewerHomeQuery` | （名前選択の「チームごと」の説明なし） | 変更なし |
| 成果物別の表（行2: admin-page）の `EventAdminService` | イベント作成・現在イベント選択・設定/名簿保存 | イベント作成・現在イベント選択・設定保存（名簿の保存は廃止） |
| 成果物別の表（行2）の `UndoRegistry` | 直前操作の取り消し。ラウンド切替・OPEN化・取込上書きが対象 | 変更なし（OPEN化は伝播分をまとめて戻す、取込上書きは名簿も戻す） |
| 成果物別の表（行3: shared-logic）のドメイン層の列挙 | `Event`・`MatchTable`・`Match`・`EventSettings`・`Roster`・…・`MatchTableImportValidator`（ドメインサービス） | 追加: 値オブジェクト `AbsentEntry`・`OpenPropagationPlan`、ドメインサービス `RosterExtractor` |
| DDD採用可否の分析 観点1(a) | 休憩者＝名簿−そのラウンドの出場者 | 休憩者＝名簿−そのラウンドの出場者−そのラウンド以降は欠席の人 |
| 同 (d) | 取込検証（列欠け・コート超過・名簿に無い名前＝警告のみ） | 取込検証（列欠け・コート超過・名簿の上限超過） |
| ドメイン層の責務定義 | 「…状態変更の操作（枠のOPEN化・名前変更・休憩者割当・ラウンド切替・設定変更）…」 | 追加: 「OPEN 化は、そのラウンド以降の同名の枠へ伝播する計画（`OpenPropagationPlan`）を計算する。名簿は出場者の一覧と欠席者の記録を持つ」 |
| アプリケーション層の `EventAdminService` の説明（225・226行付近） | 設定と名簿の保存（UC-023〜026） | 設定の保存（UC-023・025・026。UC-024 は廃止または改訂） |
| 依存ルール・DDD採用可否・アーキテクチャパターン・テスト用ダミー方針 | — | **変更なし**。依存方向を守る静的検査（import 制限）の対象も変わらない |

## 4. 品質チェック（Step3。変更対象のみ）
| チェック | 結果 |
|---|---|
| ドメインモデル貧血症 | 問題なし。`Roster` は `activeAt`・`isAbsentAt` を、`AbsentEntry` は `isAbsentAt` を、`OpenPropagationPlan` は伝播の規則を、自身で持つ。Getter のみのクラスは追加しない |
| 集約境界 | 問題なし。欠席者の記録は `Event` の集約内の `Roster` に属する（イベントごとの名簿）。`MatchTable` は別集約のままで、`restPlayersOf(round, roster)` が名簿を引数に受け取る（ID 参照でなく値の受け渡し。既存方針） |
| インフラ浸食 | 問題なし。新クラスはドメイン層で外部依存なし。SQL・RPC の名前・JSON の形はインフラ層（SnapshotMapper・serializer・gateway）に閉じる |
| ユビキタス言語の統一 | 問題なし。新クラス名に ~Manager・~Data・~Info・~Helper を含まない。「欠席者」「名簿」「現在ラウンド」で統一する。DB の列名 `absent_from_round` はインフラ層の用語で、ドメインでは `AbsentEntry.fromRound` と対応させる |
| 外部連携の試験方針 | 変更なし（スタブ・ダミー禁止。新RPC は試験用 Supabase の実サービスで試験する。ただし今回に限り、本番適用前の実行をしない判断が approach.md に記録されている） |
