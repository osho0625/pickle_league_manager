# レイヤードアーキテクチャ設計: pickleball-match-viewer

> 本書は設計WFフェーズ7（fs-design-phase7-ddd）で、ddd-modeling (aide-powers skill) のプロセスA（architecture スコープ）と ddd-modeler-prompt.md（mode: create）の手順に従い作成した。サブエージェント起動不可の実行環境のため、オーケストレータが手順を代行した。ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、判断はAIが安全側（堅実・ルール準拠・YAGNI）で行い、「AI判断」として理由を明記する。

## 設計モデル確定判定
本表は program-artifact-list.md の全プログラム成果物について、
拡張性・再利用性〔(1)仕様拡張の可能性、(2)GoFデザインパターンの活用可能性〕を
考慮した設計判断としてクラス化可否を確定したものである。
網羅性ゲート（ゲート3/4）はこの確定判定を1対1照合の基準として使用する。

| # | プログラム成果物名 | 確定構成 | クラス化部分（責務/コンポーネント単位） | 関数部分（責務/コンポーネント単位） | 判定理由（2観点） | 対応設計書 |
|---|---|---|---|---|---|---|
| 1 | viewer-page | 混合構成 | アプリケーション層: ViewerSyncService（データ同期の状態機械 Loading/Live/Polling/Stale/Failed。購読・タイマー・再試行を保持し、現在イベントの取得も担う〔phase8で確定。下記「層内の詳細化の記録」参照〕）、ViewerHomeQuery（取得済みスナップショットと選択名から、自分の試合〔次の試合・休憩・自分のラウンドの予定〕・現在ラウンド画面〔ラウンド1つ分の全コート〕・名前選択の表示データを組み立てる。取得は行わない純粋な問い合わせ。変更WF 202612041255）、ParticipantSelection（選択名の保持〔メモリ＋端末内〕）。インフラ層: LocalStorageNameStore（選択名の端末内保持）、BrowserVisibilityNotifier（画面復帰通知） | プレゼンテーション層: 画面描画（V-HOME/V-ROUND/V-PICK/V-STATE。ラウンド切替部品を含む）、ハッシュルーティング、ボトムシート開閉・タブ切替・ラウンド切替のイベントハンドラ、起動処理（コンポジションルート main）／アプリケーション層: ラウンド切替の判断（表示ラウンド・前後の移動先・基準への戻り・固定表示の整理。DOM・状態を持たない純粋関数 `resolveRoundNavigation`・`settlePinnedRound`。`src/application/viewer/round-navigation.ts`。変更WF 202612041255） | (1) 仕様拡張: 同期方式（Realtime／ポーリング間隔／画面復帰）の追加・調整が起こり得て、状態ごとに振る舞いが異なる。ラウンド切替の規則（端・未開始・追従）は現在ラウンド画面と自分の試合の2か所で同じに保つ必要があり、将来の別の画面でも再利用し得るため、1か所の関数に集めて画面ごとに規則がずれることを防ぐ。(2) GoF: State パターン（同期状態）、Observer（変更通知）が自然に当てはまる。画面描画は入力から出力を決める手続きで、クラス化の利点が小さい。ラウンド切替の判断も、状態も差し替える振る舞いも持たない入力→出力の手続きで、クラス化（State・Strategy など）の利点が無いため関数にする | クラス化部分: object-design-viewer-page-application.md / object-design-viewer-page-infrastructure.md ／ 関数部分: function-spec-viewer-page.md（アプリケーション層の関数 `round-navigation.ts` も同書に記載する） |
| 2 | admin-page | 混合構成 | アプリケーション層: AdminSession（認証状態 LoggedOut/Verifying/LoggedIn/Locked とPIN形式検証）、MatchTableImportService（解析→検証→保存の取込手順。上書き前の試合表・名簿・欠席者の保持）、MatchTableEditService（枠の名前変更・OPEN化〔起点以降の同名の枠へ伝播〕・休憩者割当）、RoundSwitchService（現在ラウンド切替）、UndoRegistry（直前操作の取り消し。ラウンド切替・OPEN化〔伝播分をまとめて戻す〕・取込上書き〔名簿も戻す〕が対象）、EventAdminService（イベント作成・現在イベント選択・設定保存。名簿の保存は変更WF 202612021415 で廃止）。phase8で層内の詳細化として AuthorizedCommandExecutor（PIN付与とエラー分類）、AdminWorkspace（編集対象イベントの保持と他端末変更の反映 UC-034）、AdminOperationError（層内共通の例外）を追加。インフラ層: SupabaseAdminCommandGateway（PIN付きRPC）、SessionStorageAdminPinStore、SheetJsMatchTableFileParser | プレゼンテーション層: 運営画面の描画（A-LOGIN〜A-EVENTS、DLG群）、タブ切替・ダイアログ制御、QR描画の呼び出し、雛形CSV生成、起動処理（コンポジションルート main） | (1) 仕様拡張: Undo対象操作が増え得る（UC-016・019・020）、取込形式（CSV/xlsx）の追加・差し替えが起こり得る。(2) GoF: Command（Undo）、Strategy／Adapter（ファイル解析の差し替え）、State（認証状態）が当てはまる。画面は関数で十分 | クラス化部分: object-design-admin-page-application.md / object-design-admin-page-infrastructure.md ／ 関数部分: function-spec-admin-page.md |
| 3 | shared-logic | 混合構成（暫定方針の関数構成から変更） | ドメイン層: Event（集約ルート）、MatchTable（集約ルート）、Match、EventSettings・Roster・RoundSchedule・CurrentRound・Slot・Pair・PlayerName・CourtId・NextMatchResult・AbsentEntry（欠席者）・OpenPropagationPlan（OPEN の伝播の計画）等の値オブジェクト、NextMatchFinder・RoundOverviewBuilder・MatchTableImportValidator・RosterExtractor（出場者の一覧を作る。AbsentEntry・OpenPropagationPlan・RosterExtractor は変更WF 202612021415 で追加）（ドメインサービス）、EventSnapshot（値オブジェクト。EventRepository の戻り値）、EventRepository・MatchTableRepository・EventChangeNotifier（インターフェース）。インフラ層: SupabaseEventRepository、SupabaseMatchTableRepository、SupabaseEventChangeNotifier（Realtime購読）、SupabaseClientFactory | 共通の純粋関数: 時刻の書式化（HH:MM）、ログ書式の整形と出力（system-requirements.md 7章）、環境変数からの接続設定読み出し | (1) 仕様拡張: 休憩者・OPEN・次の試合などの振る舞いを、2つのSPAと将来の過去イベント閲覧で再利用する。ルールは企画者の判断で変更され得る。(2) GoF: ファクトリ（値オブジェクト生成）やイミュータブル更新が当てはまる程度で、パターン適用の余地は小さい。ただしDDD採用のため、振る舞いをデータ型と分離すると貧血モデルとなるので、ドメインの振る舞いはオブジェクト自身が持つ（クラス化）。暫定の関数構成から変更するが、純粋関数としてモックなしでテストできる性質は維持する | クラス化部分: object-design-shared-logic-domain.md / object-design-shared-logic-infrastructure.md ／ 関数部分: function-spec-shared-logic.md |
| 4 | supabase-schema-and-rpc | 関数構成 | なし（クラス化部分なし） | テーブル定義・RLSポリシー・SECURITY DEFINER RPC関数・PIN検証とロック・マイグレーションSQLの全体 | (1) 仕様拡張: SQL/PL/pgSQLの宣言的定義であり、拡張はマイグレーションの追加で行う。(2) GoF: オブジェクト指向の適用対象外で、パターン適用の余地はない | 関数部分: function-spec-supabase-schema-and-rpc.md |

- 混合構成は「クラス化部分あり かつ 関数部分あり」で双方の内訳を記載した。
- 成果物 #4 はクラス化部分がないため、後続の成果物別セクションは設けない。
- shared-logic の構成変更（暫定: 関数構成 → 確定: 混合構成）は本フェーズの確定判定で行った。program-artifact-list.md の「設計モデル方針（暫定）」は暫定値であり、確定値は本表を正とする（program-artifact-list.md は変更しない）。
## 全成果物共通の設計
### DDD採用可否の判断（プロジェクト全体）
#### 分析観点
| # | 観点 | 分析結果 |
|---|---|---|
| 1 | ドメインルール・振る舞いの有無 | あり。(a) 休憩者＝名簿−そのラウンドの出場者−そのラウンド以降は欠席の人（欠席者）、OPENに割り当てた名前は出場者扱い（match-time-calculation.md）。(b) 試合時刻＝開始時刻＋(n−1)×1試合の長さ。(c) 次の試合・休憩・今日は終了・欠席の判定（gui-design.md 2.2の判定表）。(d) 取込検証（列欠け・コート超過・名簿の上限超過）。(e) 枠の状態遷移（Named⇄Open。OPEN化は起点以降の同名の枠へ伝播）と、ラウンド・コートの整合（ラウンド番号が1から連続、同一ラウンドでコートが重複しない）。(f) 現在ラウンド（未開始と1〜N）。 |
| 2 | ルール変更の主体 | 自チーム（企画者・運営者本人）が判断して変更できる。ルールの源は外部ライブラリではない。SheetJS・qrcode・Supabaseは手段であり、ルールそのものではない。PIN検証・ロック・RLSはサーバー側（supabase-schema-and-rpc）の責務であり、フロントのドメインには含めない。 |
| 3 | 変更の可能性 | 低〜中。確定事項（1ラウンド=1試合固定、コートA〜F）が多く、変更は限定的。ただし当日の組み換え仕様（OPEN・割当・Undo）や過去イベント閲覧（Could）は拡張され得る。 |
#### 結論
DDD採用（軽量な戦術パターンのみ。ドメイン層に限定）
#### 理由
- DDD採用の条件（複数に該当）のうち、(i) ドメイン固有のルールが明確、(ii) ルール変更が自チームの判断で発生しうる、(iii) 閲覧ページと運営ページの2つのSPAで同じドメインオブジェクトを再利用する価値がある、の3つに該当する。(iv) ドメインの複雑さは中程度（枠編集の不変条件・休憩者再計算・Undo）で、構造化の利点がある。
- DDD不採用の条件（ルールなし／変更が外部依存／ロジックが外部ライブラリそのもの）にはいずれも該当しない。
- 過剰にしないための抑制（AI判断。ユーザー特性: プログラミング軸3・小規模・YAGNI）: 集約は Event と MatchTable の2つに限定する。ドメインイベント、Specification、汎用Factory、DIコンテナ、CQRSの完全分離は導入しない。依存性逆転はポートが必要な箇所（Supabase・ブラウザ保存領域・ファイル解析・変更通知）に限定する。
### アーキテクチャパターン
**レイヤードアーキテクチャ（4層: プレゼンテーション／アプリケーション／ドメイン／インフラ）** を選択する。
| 判断観点 | レイヤード | ヘキサゴナル | オニオン | クリーン | 本件の状況 |
|---|---|---|---|---|---|
| 外部I/Oの多様性 | 低〜中 | 高 | 中 | 高 | Supabase・localStorage・sessionStorage・SheetJS・Realtimeの5種。差し替え予定はない |
| DIPの徹底度 | 中 | 高 | 最高 | 最高 | ポートが必要な箇所のみで十分 |
| テスト独立性 | 中 | 高 | 高 | 最高 | ドメインは純粋ロジックでモック不要。外部連携は実サービス試験が第一（試験方針参照） |
| 学習コスト | 低 | 中 | 中 | 高 | ユーザーのプログラミング軸は3。低コストを優先 |
| プロジェクト規模 | 小〜中 | 中〜大 | 中〜大 | 大 | 小規模な静的SPA |
選択理由: 規模・学習コスト・外部I/Oの差し替え予定がないことから、レイヤードが最も妥当である。ただし共通設計原則（ドメイン層は他に依存しない／インフラはドメイン・アプリケーションが定義したインターフェースを実装する）は守る。
### 共通設計原則
- ドメイン層は他のどの層にも依存しない。DOM・supabase-js・ブラウザ保存領域・ライブラリ（SheetJS・qrcode）に触れない。
- インフラ層は、ドメイン層・アプリケーション層が定義したインターフェース（ポート）を実装する（依存性逆転）。
- 層をまたぐ依存はインターフェース経由とし、具体クラスの組み立て（コンポジションルート）は各SPAの起動処理（main）のみで行う。
- ドメインオブジェクトは不変（更新操作は新しいインスタンスを返す）。これにより、Undo（切替・OPEN化・取込上書き）を「直前のインスタンスの保持」で実現できる。サーバーに履歴は持たない（UR-032と整合）。
- 新しいユースケース（例: 過去イベント閲覧 UC-027）を追加する場合、既存のドメインオブジェクトを再利用できる（表示用の組み立てをアプリケーション層に追加するのみ）。
### 変更容易性の確保方針
| 変更の想定 | 吸収する場所 | 方針 |
|---|---|---|
| 休憩者・OPEN・次の試合などのルール変更 | ドメイン層（Event／MatchTable／NextMatchFinder） | ルールを1か所に集約し、両SPAが同じ実装を使う |
| 同期方式の調整（ポーリング間隔・Realtime・画面復帰） | アプリケーション層 ViewerSyncService | 状態ごとの振る舞いを状態機械として分離し、通知源はポート経由 |
| 取込形式の追加（例: 別形式のファイル） | インフラ層 MatchTableFileParser 実装の追加 | 解析結果は共通の「行配列」型に正規化し、検証はドメインサービスで共通化 |
| Supabaseから別バックエンドへの移行 | インフラ層 | リポジトリ・ゲートウェイを差し替えるだけで済む |
| 画面の変更 | プレゼンテーション層 | ドメイン・アプリケーションに影響しない |
## プログラム成果物: shared-logic
（確定構成: 混合構成。ドメイン層の全体とインフラ層のうち2つのSPAで共通する部分を担う）
### 準拠するプラットフォーム規定構成（REQ-C-006）
- 採用プラットフォーム: Vite（TypeScript, vanilla-ts）。viewer-page・admin-page の両方から import される共有モジュール。
- 規定プロジェクト構成・構造制約: Viteはフロントエンド専用のビルドツールで、サーバー/クライアント分離規約を持たない。`index.html`（閲覧）と `admin/index.html`（運営）の2エントリで、ソースは `src/` 配下に置く（tech-references/vite-multi-page-structure.md、参照: https://vite.dev/guide/build.html ）。
- DDDレイヤ→プラットフォーム規定構成のマッピング（配置先の候補。確定はphase10）: ドメイン層→`src/domain/`、インフラ層（共通）→`src/infrastructure/`、共通の純粋関数→`src/shared/`。Viteは `src/` 内のフォルダ構成に制約を課さないため、層の依存方向は静的検査（import制限のlint等。phase10で手段を確定）で守る。viewerのバンドルにSheetJS・qrcodeが混入しないよう、これらに依存するコードは shared-logic に置かない。
### DDD採用可否の判断
| # | 観点 | 分析結果 |
|---|---|---|
| 1 | ドメインルール・振る舞いの有無 | あり（全体の判断と同じ。ルールの実体はこの成果物に集約する） |
| 2 | ルール変更の主体 | 自チーム |
| 3 | 変更の可能性 | 低〜中 |
結論: DDD採用。理由: 2つのSPAが同じルールを再利用する。ルールを持たないSPA側にはドメイン層を置かない。
### レイヤー構成図
```
 viewer-page / admin-page（アプリケーション層・プレゼンテーション層・各SPA固有のインフラ層）
        │ 依存（許可）
        ▼
 ┌──────────────────────────────────────────────┐
 │ ドメイン層 src/domain/（他に依存しない）          │
 │  Event / MatchTable（集約）、値オブジェクト、     │
 │  NextMatchFinder / MatchTableImportValidator、   │
 │  EventRepository / MatchTableRepository /        │
 │  EventChangeNotifier（IF）                       │
 └──────────────────────────────────────────────┘
        ▲ 実装（依存性逆転）
 ┌──────────────────────────────────────────────┐
 │ インフラ層（共通）src/infrastructure/           │
 │  SupabaseEventRepository /                      │
 │  SupabaseMatchTableRepository /                 │
 │  SupabaseEventChangeNotifier /                  │
 │  SupabaseClientFactory                          │
 └──────────────────────────────────────────────┘
 共通の純粋関数 src/shared/（時刻書式化・ログ・接続設定）…どの層からも利用可。ドメイン層は利用しない（ログを出さない）。
```
### 各レイヤーの責務定義
#### ドメイン層
- 責務: 試合表・イベント・名簿に関するルールと不変条件を持ち、状態変更の操作（枠のOPEN化・名前変更・休憩者割当・ラウンド切替・設定変更）と問い合わせ（休憩者・ラウンドの時刻・次の試合の判定）を提供する。OPEN 化は、そのラウンド以降の同名の枠へ伝播する計画（`OpenPropagationPlan`）を計算する。名前変更は、範囲（この枠だけ／このラウンド以降／すべてのラウンド）に応じた枠・名簿・欠席の記録・拒否の計画（`RenamePlan`。変更WF 202612042124）を計算する。名簿は出場者の一覧と欠席者の記録を持つ（変更WF 202612021415）。
- 配置するコンポーネント:
  - 集約ルート: `Event`（イベントの識別・設定・名簿・現在ラウンド・チーム名）、`MatchTable`（イベントIDで参照する試合表。Matchの集合）
  - エンティティ: `Match`（ラウンド・コート・2組のペアを持つ。MatchTableの内部）
  - 値オブジェクト: `EventId`、`TimeOfDay`、`EventSettings`、`Roster`、`AbsentEntry`、`OpenPropagationPlan`、`RoundSchedule`、`CurrentRound`、`Slot`（名前あり/OPEN）、`Pair`、`PlayerName`、`CourtId`、`NextMatchResult`、`MatchTableImportReport`（検証結果）
  - ドメインサービス: `NextMatchFinder`、`MatchTableImportValidator`、`RosterExtractor`
  - ポート（インターフェース）: `EventRepository`、`MatchTableRepository`、`EventChangeNotifier`（イベントの変更＝revision変化と接続状態の通知。閲覧・運営の両SPAで共有するためドメイン層に定義する）
#### インフラ層（共通）
- 責務: ドメイン層が定義したリポジトリIFを、Supabaseの公開キー（SELECTのみ）で実装する。DB行とドメインオブジェクトの変換はここで行う（ORM型・DB列名をドメインに持ち込まない）。
- 配置するコンポーネント: `SupabaseEventRepository`、`SupabaseMatchTableRepository`、`SupabaseEventChangeNotifier`（Realtime購読）、`SupabaseClientFactory`（公開URL・公開キーのみで生成）
### コンポーネントの分類基準
| 質問 | Yes → 配置先 |
|---|---|
| DOM・ブラウザAPI・supabase-js・SheetJS・qrcodeを使うか | インフラ層 or プレゼンテーション層（ドメインに置かない） |
| 試合表・イベントのルールか、不変条件か | ドメイン層 |
| 状態を持たない整形・書式化（ルールを含まない）か | 共通の純粋関数 |
### レイヤー間の依存ルール
| 依存元 | 依存先 | 許可/禁止 | 備考 |
|---|---|---|---|
| ドメイン層 | 他のどの層・外部ライブラリ・DOM | 禁止 | 標準のTypeScript/JavaScriptのみ |
| ドメイン層 | 共通の純粋関数 | 禁止 | ログ出力をドメインに持ち込まない |
| インフラ層（共通） | ドメイン層 | 許可 | IFの実装・DB行→ドメイン変換 |
| インフラ層（共通） | 共通の純粋関数 | 許可 | ログ・接続設定 |
| viewer-page／admin-page | ドメイン層・共通インフラ | 許可 | 具体クラスの組み立ては各SPAのmainのみ |
| 共通の純粋関数 | ドメイン層・インフラ層 | 禁止 | 依存の循環を防ぐ |
### 依存性逆転の適用箇所
| インターフェース | 定義場所（層） | 実装場所（層） | 用途 |
|---|---|---|---|
| EventRepository | ドメイン層 | インフラ層（SupabaseEventRepository） | イベント・設定・名簿・現在ラウンド・現在イベントの取得 |
| MatchTableRepository | ドメイン層 | インフラ層（SupabaseMatchTableRepository） | 試合表の取得 |
| EventChangeNotifier | ドメイン層 | インフラ層（SupabaseEventChangeNotifier） | イベントの変更（revision）・接続状態の通知（閲覧・運営で共通） |
### テスト用ダミー実装の設計方針
- ドメイン層は純粋ロジックのため、モック・ダミーなしで単体テストできる。実データ（実際のCSV行から作った試合表）を使う。
- Supabase連携（リポジトリ）は、本番とは別の試験用Supabase環境（無料枠の別プロジェクト、またはSupabase CLIのローカル環境）で実サービスを呼び出して試験する。ダミー実装は作らない。
- 実サービス試験が不可能な場合に限り、理由・影響・代替案をユーザーに説明し、承認の事実を記録したうえで、試験用途に限定してダミーを許可する（外部連携の試験方針に従う）。
## プログラム成果物: viewer-page
（確定構成: 混合構成。参加者向け閲覧ページ。ドメイン層は shared-logic を利用し、自前では持たない）
### 準拠するプラットフォーム規定構成（REQ-C-006）
- 採用プラットフォーム: Vite（TypeScript, vanilla-ts）、@supabase/supabase-js。
- 規定プロジェクト構成・構造制約: ルート `index.html` をエントリとするマルチページ構成の1ページ。ハッシュルーティング（`#/...`）、`base=/pickle_league_manager/`（tech-references/vite-multi-page-structure.md）。閲覧ページのバンドルに運営用ライブラリ（SheetJS・qrcode）を含めない（system-architecture.md 設計判断）。
- DDDレイヤ→プラットフォーム規定構成のマッピング（候補。確定はphase10）: プレゼンテーション層→`src/presentation/viewer/`（エントリ `index.html` が `main.ts` を読み込む）、アプリケーション層→`src/application/viewer/`、インフラ層（閲覧固有）→`src/infrastructure/viewer/`。
### DDD採用可否の判断
| # | 観点 | 分析結果 |
|---|---|---|
| 1 | ドメインルール・振る舞いの有無 | 閲覧ページ自身はルールを持たない（休憩者・次の試合などは shared-logic のドメイン層を利用） |
| 2 | ルール変更の主体 | 自チーム。ただしルールの実体は shared-logic |
| 3 | 変更の可能性 | 同期方式・表示は変わり得るが、ルールは変わらない |
結論: プロジェクト全体はDDD採用。本成果物は自前のドメイン層を持たず、shared-logic のドメイン層を利用するアプリケーション層とプレゼンテーション層から成る。
### レイヤー構成図
```
 [プレゼンテーション層]  画面描画・ルーティング・イベントハンドラ（関数）／ main（コンポジションルート）
        │ 呼び出し
        ▼
 [アプリケーション層]    ViewerSyncService / ViewerHomeQuery / ラウンド切替の関数（round-navigation.ts） ／ ポート: VisibilityNotifier, ParticipantNameStore（EventChangeNotifierはドメイン層のポートを利用）
        │ 利用                                   ▲ 実装（依存性逆転）
        ▼                                        │
 [ドメイン層 shared-logic]  Event / MatchTable / NextMatchFinder …   [インフラ層] BrowserVisibilityNotifier, LocalStorageNameStore
```
### 各レイヤーの責務定義
#### プレゼンテーション層
- 責務: 画面（V-HOME・V-ROUND・V-PICK・V-STATE）の描画、タブ・ボトムシート・ラウンド切替ボタンなどのイベント処理、ハッシュルーティング、`main` での具象クラスの組み立て。ルールの判断は行わず、アプリケーション層の結果を表示する。ラウンド切替の「どのラウンドを表示するか」「前後の移動先」の判断は、アプリケーション層の結果（`RoundNavigation`）をそのまま表示し、描画側で再計算しない。表示文字列は表示用に整形するが、ドメイン判断は持たない。
- 配置するコンポーネント: 画面描画関数群（ラウンド切替部品 `renderRoundNav` を含む）、ルーティング関数、イベントハンドラ、`main`
#### アプリケーション層
- 責務: 画面が必要とするデータの取得・同期（状態: Loading/Live/Polling/Stale/Failed）と、選択名に基づく表示データの組み立て（現在ラウンドの休憩・次の試合・欠席・自分の全ラウンドの予定）と、現在ラウンド画面の表示データの組み立て（ラウンド1つ分の全コート）。ラウンド切替の判断（表示ラウンド・移動先・基準への戻り・固定表示の整理）は純粋関数 `resolveRoundNavigation`・`settlePinnedRound`（クラスにしない）が担う（変更WF 202612041255）。ユースケース UC-001〜009 を実現する手順を持つ。
- 配置するコンポーネント: `ViewerSyncService`（状態機械。再取得の契機: revision変化・30秒・画面復帰・失敗時の間隔延長）、`ViewerHomeQuery`（取得済みの `EventSnapshot` と選択名から、NextMatchFinder・RoundOverviewBuilder で表示用データを組み立てる純粋な問い合わせ。取得は `ViewerSyncService` が EventRepository 経由で行う〔phase8確定〕）、`ParticipantSelection`（選択名の保持）、ポート `VisibilityNotifier`・`ParticipantNameStore`（変更通知はドメイン層の `EventChangeNotifier` を利用）。変更WF 202612041255 で、関数 `resolveRoundNavigation`・`settlePinnedRound`（`round-navigation.ts`）を加え、`ViewerHomeQuery` は `buildRound`（新設。旧 `buildAll` の置き換え）・`settlePins`（新設）を持つ
#### インフラ層（閲覧固有）
- 責務: ポートの実装（画面復帰通知、localStorage保存）。localStorageが使えない場合は「名前未選択」として動作する。
- 配置するコンポーネント: `BrowserVisibilityNotifier`、`LocalStorageNameStore`
### コンポーネントの分類基準
| 質問 | Yes → 配置先 |
|---|---|
| DOMを直接操作するか | プレゼンテーション層 |
| 取得・同期の手順や状態を持つか | アプリケーション層 |
| ブラウザ保存領域・supabase-js・ブラウザイベントに直接触れるか | インフラ層 |
### レイヤー間の依存ルール
| 依存元 | 依存先 | 許可/禁止 | 備考 |
|---|---|---|---|
| プレゼンテーション層 | アプリケーション層 | 許可 | 結果を表示 |
| プレゼンテーション層 | ドメイン層 | 許可（値オブジェクトの参照のみ） | 表示のため。状態変更はしない |
| プレゼンテーション層 | インフラ層 | 禁止（mainを除く） | mainでのみ具象クラスを組み立てる |
| アプリケーション層 | ドメイン層・ポート | 許可 | |
| アプリケーション層 | インフラ層・プレゼンテーション層 | 禁止 | ポート経由 |
| インフラ層 | アプリケーション層のポート・ドメインのIF | 許可 | 実装する側 |
| viewer-page | admin-page・SheetJS・qrcode | 禁止 | バンドル分離 |
### 依存性逆転の適用箇所
| インターフェース | 定義場所（層） | 実装場所（層） | 用途 |
|---|---|---|---|
| VisibilityNotifier | アプリケーション層 | インフラ層（BrowserVisibilityNotifier） | 画面復帰（visibilitychange）の通知 |
| ParticipantNameStore | アプリケーション層 | インフラ層（LocalStorageNameStore） | 参加者の選択名を端末内のみに保持（UR-004） |
| EventRepository／MatchTableRepository／EventChangeNotifier | ドメイン層（shared-logic） | インフラ層（shared-logic） | データ取得・変更通知 |
### テスト用ダミー実装の設計方針
- ダミー実装は作らない。ViewerSyncService の状態遷移は、試験用Supabase環境の実Realtime・実ポーリング（短い間隔を設定値で指定）で試験する。
- localStorage・visibilitychange は実ブラウザ（ヘッドレスのブラウザ）で試験する。実サービス試験が不可能な場合のみ、ユーザー承認と記録のうえで試験用途に限定して許可する。
## プログラム成果物: admin-page
（確定構成: 混合構成。運営ページ。ドメイン層は shared-logic を利用し、自前では持たない）
### 準拠するプラットフォーム規定構成（REQ-C-006）
- 採用プラットフォーム: Vite（TypeScript, vanilla-ts）、@supabase/supabase-js、SheetJS CE（動的import）、qrcode。
- 規定プロジェクト構成・構造制約: `admin/index.html` をマルチページの第2エントリとする（tech-references/vite-multi-page-structure.md）。ハッシュルーティング。SheetJSは運営ページでのみ動的読込する（system-requirements.md 2.2）。
- DDDレイヤ→プラットフォーム規定構成のマッピング（候補。確定はphase10）: プレゼンテーション層→`src/presentation/admin/`（エントリ `admin/index.html` が `main.ts` を読み込む）、アプリケーション層→`src/application/admin/`、インフラ層（運営固有）→`src/infrastructure/admin/`。SheetJS・qrcode に依存するコードは `src/infrastructure/admin/` および admin のプレゼンテーション層に限定する。
### DDD採用可否の判断
| # | 観点 | 分析結果 |
|---|---|---|
| 1 | ドメインルール・振る舞いの有無 | 運営操作の手順（取込・編集・切替・Undo・認証状態）はあるが、試合表・イベントのルールは shared-logic のドメイン層にある |
| 2 | ルール変更の主体 | 自チーム。PINの検証・ロックはサーバー側（外部=Supabase側SQL）で、クライアントは形式検証と状態表示のみ |
| 3 | 変更の可能性 | 操作手順（Undo対象・取込形式）は拡張され得る |
結論: プロジェクト全体はDDD採用。本成果物は自前のドメイン層を持たず、shared-logic のドメイン層を利用するアプリケーション層とプレゼンテーション層から成る。
### レイヤー構成図
```
 [プレゼンテーション層]  運営画面描画・タブ/ダイアログ・QR描画呼び出し（関数）／ main（コンポジションルート）
        │ 呼び出し
        ▼
 [アプリケーション層]    AdminSession / MatchTableImportService / MatchTableEditService / RoundSwitchService
                         / EventAdminService / UndoRegistry
                         ポート: AdminCommandGateway, AdminPinStore, MatchTableFileParser（EventChangeNotifierはドメイン層のポートを利用）
        │ 利用                                           ▲ 実装（依存性逆転）
        ▼                                                │
 [ドメイン層 shared-logic]  Event / MatchTable / MatchTableImportValidator …
                                  [インフラ層] SupabaseAdminCommandGateway, SessionStorageAdminPinStore,
                                              SheetJsMatchTableFileParser
```
### 各レイヤーの責務定義
#### プレゼンテーション層
- 責務: 運営画面（A-LOGIN〜A-EVENTS・DLG群）の描画、入力の受付、タブ・ダイアログの制御、QRコード描画関数の呼び出し（`main` から関数として注入。ポートは設けない: UI専用で差し替え予定がないためYAGNI）、雛形CSVの生成、`main` での具象クラスの組み立て。
- 配置するコンポーネント: 画面描画関数群、タブ・ダイアログ制御、QR描画関数、`main`
#### アプリケーション層
- 責務: 運営ユースケース UC-011〜039 のうち運営操作の手順を実現する。
  - `AdminSession`: 認証状態（LoggedOut/Verifying/LoggedIn/Locked）、PINの形式検証（8文字以上）、保持PINの破棄（ログアウト・PIN無効時 UC-031）
  - `MatchTableImportService`: ファイル解析→ドメインでの検証→保存（上書き時は上書き前の試合表を保持し、Undoで復元 UC-016）
  - `MatchTableEditService`: 枠の名前変更・OPEN化・休憩者割当（UC-020〜022）。ドメインの `MatchTable` の操作結果を保存する
  - `RoundSwitchService`: 現在ラウンドの前後切替・直接切替（UC-017・018）
  - `EventAdminService`: イベント作成・現在イベント選択・設定の保存（UC-023・025・026。UC-024 の名簿保存は変更WF 202612021415 で廃止）
  - `UndoRegistry`: 直前の取り消し可能な操作（ラウンド切替5秒・OPEN化5秒・取込上書き10秒）の保持と実行。サーバーに履歴は持たない
- 配置するコンポーネント: 上記6クラスと、ポート `AdminCommandGateway`、`AdminPinStore`、`MatchTableFileParser`（他端末の変更通知はドメイン層の `EventChangeNotifier` を利用 UC-034）
#### インフラ層（運営固有）
- 責務: PIN付きRPCの呼び出し、sessionStorageでのPIN保持、SheetJSによるCSV/xlsx解析（Shift_JIS再読込を含む）。supabase-jsのエラーはユーザー向けの分類（PIN無効・ロック中・通信エラー）に変換してアプリケーション層へ返す（system-requirements.md 6.4）。
- 配置するコンポーネント: `SupabaseAdminCommandGateway`、`SessionStorageAdminPinStore`、`SheetJsMatchTableFileParser`
### コンポーネントの分類基準
| 質問 | Yes → 配置先 |
|---|---|
| DOMを直接操作するか | プレゼンテーション層 |
| 運営操作の手順・状態（認証・Undo）を持つか | アプリケーション層 |
| sessionStorage・supabase-js・SheetJSに直接触れるか | インフラ層 |
| 試合表・イベントのルールか | ドメイン層（shared-logic） |
### レイヤー間の依存ルール
| 依存元 | 依存先 | 許可/禁止 | 備考 |
|---|---|---|---|
| プレゼンテーション層 | アプリケーション層 | 許可 | |
| プレゼンテーション層 | インフラ層 | 禁止（mainを除く） | |
| アプリケーション層 | ドメイン層・ポート | 許可 | |
| アプリケーション層 | インフラ層・プレゼンテーション層 | 禁止 | ポート経由 |
| インフラ層 | ポート・ドメインIF | 許可 | |
| admin-page | viewer-page | 禁止 | 相互に独立 |
| ドメイン層・アプリケーション層 | SheetJS・qrcode | 禁止 | インフラ層のみ |
### 依存性逆転の適用箇所
| インターフェース | 定義場所（層） | 実装場所（層） | 用途 |
|---|---|---|---|
| AdminCommandGateway | アプリケーション層 | インフラ層（SupabaseAdminCommandGateway） | PIN付きRPC（ログイン検証・切替・保存・取込・イベント操作） |
| AdminPinStore | アプリケーション層 | インフラ層（SessionStorageAdminPinStore） | PINのタブ内保持（タブを閉じると破棄） |
| MatchTableFileParser | アプリケーション層 | インフラ層（SheetJsMatchTableFileParser） | CSV/xlsx→共通の行配列 |
| EventRepository／MatchTableRepository／EventChangeNotifier | ドメイン層（shared-logic） | インフラ層（shared-logic） | データ取得・他端末の変更通知（UC-034） |
### テスト用ダミー実装の設計方針
- ダミー実装は作らない。PIN検証・ロックを含むRPCは、試験用Supabase環境の実RPCを呼び出して試験する（許可・拒否の両方）。
- SheetJSは実ライブラリと実際のExcel保存CSV（Shift_JIS）・xlsxで試験する。sessionStorageは実ブラウザで試験する。
- 実サービス試験が不可能な場合のみ、理由・影響・代替案をユーザーに説明し、承認の事実を記録したうえで、試験用途に限定してダミーを許可する。

## 外部連携の試験方針
- スタブ・ダミー実装は原則禁止とする。外部ライブラリ・外部 API 関連は、試験環境の実サービスを呼び出して試験することを第一とする。
- 実サービス試験がどうしても不可能な場合だけ、理由・影響・代替案をユーザーに説明し、明示的承認を得た事実と理由を記録したうえで、試験用途に限定してスタブ・ダミー実装を許可する。
- ユーザー承認のないスタブ・ダミー実装、本番コードへの配置、DI切り替えを設計に含めてはならない。

## 申し送り（後続フェーズ）
| # | 事項 | 送り先 |
|---|---|---|
| 1 | 成果物ごとの設計書名は、確定判定表の「対応設計書」に従う（object-design-{program}-{layer}.md、function-spec-{program}.md）。viewer-page・admin-pageのプレゼンテーション層は関数部分（function-spec-*.md）として扱い、object-design は作成しない | phase8 |
| 2 | 名前・チーム名・イベント名の最大文字数と許可文字、未開始の表現（CurrentRound）、枠単位の編集、ペアセルのOPEN（2枠）、localStorage利用不可時の動作、A-EDIT編集中の他端末変更の扱い、過去イベント閲覧の表示場所 | phase8（usecase-analysis.md 申し送り） |
| 3 | 取込上書きのUndoは、クライアントが上書き前の試合表を保持し同じ取込RPCで復元する。取込RPCは置換（冪等）であること | phase9 |
| 4 | RPCは1操作ごとに原子的、PIN検証・ロック・RLSはSQL側、フロントとDBマイグレーションの適用順序と互換、公開物への秘密情報混入検査（CIのシークレットスキャン等） | phase9・phase10・実装WF |
| 5 | フォルダ構成（src/domain 等）と層の依存方向を守る静的検査の手段（import制限のlint等） | phase10 |
| 6 | ubiquitous-language.md の詳細化（クラス名・メソッド名との突き合わせ） | phase8 |
## 層内の詳細化の記録（phase8確定分。phase10 ゲート4 の fix で追記）
> 経緯: phase8（オブジェクト設計）で、確定判定の構成・ポート・依存方向を変えずに層内の詳細化を行った。本書の確定判定表・層別セクションの文言は phase7 時点のままだったため、phase10 ゲート4 の整合確認で差異を検出し、phase7 の fix（ddd-modeler-prompt.md mode: fix 相当。オーケストレータが代行）として本節と上記の文言を訂正した。確定構成（4成果物とも変更なし）・クラス化部分/関数部分の切り分け・ポート・依存ルールは不変である。

| # | 差異 | 詳細化の内容 | 詳細の出所 |
|---|---|---|---|
| 1 | 取得責務の移動 | 現在イベントの取得は `ViewerSyncService`（EventRepository 経由）が担う。`ViewerHomeQuery` は取得済みスナップショットから表示用データを組み立てる純粋な問い合わせに限定する（取得の成否が同期状態と不可分なため） | object-design-viewer-page-application.md 冒頭 |
| 2 | admin アプリケーション層のクラス追加 | `AuthorizedCommandExecutor`・`AdminWorkspace`・`AdminOperationError` | object-design-admin-page-application.md |
| 3 | ドメイン層の型の追加 | `EventSnapshot`（EventRepository の戻り値）、`EventSummary`、`RoundOverviewBuilder`（ドメインサービス）、`RoundOverview`／`MatchOverview`、`ParticipantRound`、`RawMatchRow`／`ImportIssue`、`SlotPosition`／`SlotRef`／`RoundNumber`／`TeamName(s)`／`EventName` 等の値オブジェクト | object-design-shared-logic-domain.md |
| 4 | 共通インフラ層の補助クラス | `SnapshotMapper`（DB→ドメイン変換）、`SupabaseErrorTranslator`（通信エラー分類）。運営固有インフラ層は `SupabaseErrorTranslator` を共通インフラ層から利用する（依存先はインフラ層内の純粋クラスで、層の依存方向は不変） | object-design-shared-logic-infrastructure.md、object-design-admin-page-infrastructure.md |
| 5 | admin インフラ層の補助クラス | `AdminRpcPayloadSerializer`・`AdminRpcResultMapper`・`ImportTextDecoder`・`ImportHeaderResolver` | object-design-admin-page-infrastructure.md |
| 6 | viewer アプリケーション層のクラス | `ParticipantSelection`（選択名の保持。ポート `ParticipantNameStore` を利用） | object-design-viewer-page-application.md |

- 上記はいずれも「確定構成（混合構成／関数構成）」「ポートの定義場所と実装場所」「レイヤー間の依存ルール」を変更しない。
- ファイル配置は program-structure.md（phase10）で確定した。
> 変更WF 202612041255（閲覧ページのラウンド切替）: 確定構成の種別（混合構成）・DDD採用判断・ポート・依存ルールは変更しない。viewer-page の関数部分に「アプリケーション層の関数」（`round-navigation.ts`）が加わり、ドメイン層は `NextMatchFinder` に問い合わせ `scheduleOf` を追加した（クラスの追加なし。ドメインサービスの構成は同じ3つ）。`ViewerHomeQuery` の `buildAll` を `buildRound`・`settlePins` に置き換えた。新しい依存は、プレゼンテーション層→アプリケーション層（許可済み）とアプリケーション層→ドメイン層（許可済み）だけ。

> 変更WF 202612021415（名簿の自動作成・OPEN の伝播）: 上記の確定構成・依存ルール・ポートは変更しない。ドメイン層に値オブジェクト `AbsentEntry`・`OpenPropagationPlan`、ドメインサービス `RosterExtractor` を追加し、アプリケーション層（admin）に `RestoreOpenSlotsOperation` を追加した（`RestoreSlotNameOperation` は削除）。DDD採用判断・アーキテクチャパターン・テスト用ダミー方針は変更なし。

---

## 練習機能の追加（変更WF 202612051511-practice-pairing。Step12 で差分設計から反映）

> 本章は変更WF 202612051511-practice-pairing の差分設計（delta-ddd-modeling.md 1・2章）を、実装の最終形（design-sync-log.md の DS-1〜DS-27 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/` に履歴として残す。

### 1. 影響箇所の特定
| 観点 | 判定 | 内容 |
|---|---|---|
| レイヤー構成 | 変更なし | 既存の4層（domain / application / infrastructure / presentation）と、成果物3つ（shared-logic・viewer-page・admin-page）の構成のまま。新しい成果物は作らない（approach.md 1） |
| 依存ルール | 変更なし（確認のみ） | 新しいフォルダ（`domain/practice/`・`application/admin/practice/`・`application/viewer/practice/`）はすべて既存の許可リスト（eslint.config.js の `files` パターン）の範囲内。ドメイン層の禁止（`Math.random`・`Date.now`・引数なしの `new Date()`・DOM・通信）は練習のドメインにも効く |
| ドメインモデル | 追加 | 「練習会」の集約を新設（shared-logic のドメイン層。閲覧・運営の両方が使う） |
| ポート | 追加 | `domain/ports/practice-session-repository.ts`（読み取り）。運営側の `application/admin/ports/` に保存・アップロード・CSV読み取りの3つ |
| ユビキタス言語 | 追加 | 下の3章 |

### 2. 差分設計: ドメインモデル（`src/domain/practice/`）
before: ドメイン層は `event`・`match-table`・`match-table-import`・`names`・`schedule`・`query`・`errors`・`common`・`ports`（交流戦の知識）。
after: `practice/` を追加する。DDD の採否は既存の判断（shared-logic はDDD採用）に従い、次の分類にする。

| 種別 | 型 | 不変条件・責務 |
|---|---|---|
| 集約ルート | `PracticeSession` | 1つの練習会。名簿・参加者・コート数・試合全体の設定・人ごとの設定・ラウンド列を持つ。すべての更新は新しい `PracticeSession` を返す（不変）。ラウンド作成・作り直し・入れ替え・点数の記録で、点数の消去規則（AC-091・AC-092）を持つ。**組み合わせの生成そのものは持たない**（`PairingPlanner` が作った `RoundPlan` を受け取る。閲覧ページのバンドルにペア決めを入れないため） |
| エンティティ（集約内） | `PracticeMember` | 名簿の1人。練習会の中で一意なメンバーID・名前・性別・名簿に残っているか（削除済みの印）を持つ。ラウンド・設定は名前でなくメンバーIDで参照する（名前を直しても過去のラウンドが壊れない。approach.md 4） |
| エンティティ（集約内） | `PracticeRound`・`PracticeMatch` | ラウンド（番号・そのラウンド作成時の参加者・試合・休み）と試合（コート番号・ペアA・ペアB・点数） |
| 値オブジェクト | `PracticeSessionId`・`PracticeSessionName`・`PracticeDate`・`PracticeMemberName`・`MemberId`・`Gender`・`PairKind`・`MatchupKind`・`MatchScore`・`ScoreValue` | 形式・範囲の検証と値による比較。名前は正規化しない（完全一致。AC-063） |
| 値オブジェクト（集合） | `PracticeRoster`・`MatchupRules`・`MemberSettingsBook` | 名簿（同名・上限100・修正・削除）、6通りの対戦種類のON/OFF、人ごとの設定（相互に効く正規化と矛盾の拒否） |
| ドメインサービス | `PairingPlanner`（＋`PairingCost`・`PairingContext`） | 乱数（`PairingRandom`）を注入して、条件と履歴から `RoundPlan` を作る。純粋（時刻・乱数・通信を直接読まない） |
| ドメインサービス | `PracticeStandings` | 点数入りの試合の一覧（名前×4＋点数×2）から、人ごとの成績と並び順を作る。練習会1件にも、複数件の合算（通算）にも使う（規則を1か所に置く。UR-048・UR-051） |
| ドメインサービス | `RosterCsvParser` | CSV の文字列を、追加できる人・飛ばした行に分ける（純粋） |
| 変換 | `PracticeSessionJson` | 練習会と JSON の相互変換（`schemaVersion` 付き。ローカル保存・アップロード・DB 読み取りで共有） |
| ポート | `PracticeSessionRepository`、`PairingRandom` | 読み取りの契約（実装はインフラ層）、乱数の入口（実装は運営のインフラ層。試験では種つきの実クラス） |

- 集約境界: 練習会1件が1つの整合性の単位（保存・アップロード・読み込みの単位と一致）。練習会どうしは参照し合わない（通算は件ごとの結果を `PracticeStandings` で合算するだけ）。
- 品質チェック: (1) 貧血症の回避 — 点数の消去規則・名簿の規則・設定の相互性を、サービスでなく集約・値オブジェクトの内部に持つ。(2) インフラ浸食なし — JSON 変換は純粋関数で、`localStorage`・通信に触れない。(3) ユビキタス言語の統一 — 下の3章の語を、クラス名・メソッド名・画面の文言で一致させる。(4) 集約の肥大 — 組み合わせの生成・成績の集計は別のドメインサービスに出した。
- 依存の向き: `PracticeSession` は `PairingPlanner` を import しない。`PairingPlanner`・`PairingContext` が `PracticeSession` を読む（`pairing-context.ts` が `PracticeSession` から生成に必要な値を取り出す）。閲覧ページが import するのは `PracticeSession`・`PracticeSessionJson`・`PracticeStandings` と値オブジェクトだけにする（check:dist の運営コード混入検査と、バンドルの小ささのため）。


