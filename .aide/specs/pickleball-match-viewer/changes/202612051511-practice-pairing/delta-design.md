# 差分設計書: 練習用のペア決め（運営ページ）と閲覧ページの「練習」タブ

> 変更WF 202612051511-practice-pairing。入力: change-requirements.md（REQ-C-001〜017・AC-001〜111）・impact-analysis.md・approach.md。
> **構成**: 規模が大きいため、本ファイルは**索引**（設計方針・索引・インターフェース影響サマリ・更新が必要な設計資料）で、本文は分割ファイル `delta-design-{name}.md` にある。設計系共通スキルの差分は `delta-{領域名}.md`（7本）。
> 作成方法の注記: サブエージェント・共通スキルを起動（activate）できないため、実行者（AI）が change-delta-designer-prompt.md（mode: phase4）と設計系共通スキル（delta モード）の手順を代行した（違反として自己申告。QA も作成者が代行するため、独立性がない点は懸念事項に記載）。

## 設計方針
1. **追加が中心。既存コードは最小の追記だけ**（approach.md の方針概要）。交流戦の既存クラス・RPC・テーブル・マイグレーションは変更しない。既存の変更は、型の和集合（画面ID）・定数配列（タブ）・フィールド（状態・サービス束・描画入力）の拡張と、画面の振り分けの分岐の追加に限る（公開メソッドの引数・戻り値の変更なし）。
2. **練習のドメインは `src/domain/practice/` に新設**（閲覧・運営の両方が使うため shared-logic のドメイン層。新しい成果物は作らない）。集約 `PracticeSession` は不変で、状態遷移・点数の消去規則を持つ。組み合わせの生成（`PairingPlanner`）は別のドメインサービスにし、集約は `RoundPlan` を受け取るだけにする（閲覧のバンドルにペア決めを入れない）。
3. **ペア決めは乱数を注入できるドメインサービス**。優先順位は要件どおり ①試合数をそろえる（出場者の候補を、窓の試合数で機械的に絞る）→ ②条件（辞書順の費用: 固定ペア→人ごとの設定→対戦種類）→ ③重複（ペア8・対戦1の重み）。小さな入力は全探索（20万通りまで）、大きな入力は山登り（評価25,000回まで）。100名・25コートで1秒以内。
4. **名前は正規化せず完全一致**（AC-063）。名簿の人はメンバーIDで参照し、名前の修正でラウンド・設定が壊れない。
5. **保存は1つの JSON 形式（版数つき）に統一**（ローカル保存・アップロード・DB・読み取り）。端末内は `pickle.practice.*` キー。1操作1保存・本体全体を書く（最後に保存した内容が残る）。保存失敗は値で返し画面に出す。
6. **PIN はアップロード・削除のたびに入力させ、保持しない**。専用のポート `PracticeUploadGateway` を別に定義し、既存の `AdminCommandGateway`・`AuthorizedCommandExecutor` を使わない（PIN 拒否でログイン画面へ戻る既存の動作を避ける）。失敗ロックは DB で共有（`private.check_pin`）。
7. **運営ページ**: `#/practice` は未認証でも開く。ログイン画面に入口を置く。ログイン後は6つ目のタブ。練習の画面の中の切り替えはハッシュを増やさず状態で行う。
8. **閲覧ページ**: `#/practice` を3つ目のタブにし、同期状態の分岐の外で描く（イベント未選択・取得失敗でも開ける）。読み込みはタブを開いたときと手動の更新のときだけ。
9. **DB は追加のみ**（10本目のマイグレーション）。テーブル `practice_sessions`（RLS・公開キーは SELECT のみ）、読み取りRPC3本（`admin_` で始めない）、PIN付きRPC2本（冪等・入力検証・件数と大きさの上限）。通算成績の元データを列に持ち、**集計の規則は TypeScript の `PracticeStandings` の1か所**に置く。

### 設計で決めた事項（AI決定。change-requirements.md「設計工程で決める事項」と approach.md への対応）
| # | 事項 | 決定 | 反映先 |
|---|---|---|---|
| D-P01 | 練習会の名前 | 必須・1〜40文字・制御文字と `<`・`>` 禁止・初期値「練習」 | practice-domain 1章 |
| D-P02 | 練習会ID・当日の日付 | ID は `crypto.randomUUID()`、日付は端末の現地の当日。どちらもドメインの外（`main.ts`）で作り `PracticeWorkspace` に注入 | application 2章・existing-changes 1.9 |
| D-P03 | 「新しい練習会を始める」の名簿 | 引き継ぐか空で始めるかを選ぶ。引き継ぐのは `active` の人の名前・性別だけ（ID は1から振り直し。参加者・設定・ラウンドは空） | practice-domain 5章 |
| D-P04 | 同じラウンドに出場枠を超えて参加した人 | これまでの全試合数が少ない順（同数は乱数）に枠まで出場。残りは休みで、次のラウンドで優先される | pairing-planner 6章 |
| D-P05 | 名簿の名前の修正 | メンバーID参照のため、過去のラウンド・設定の対応は崩れず、画面と通算には新しい名前が出る。削除は「名簿から外す」印で、過去のラウンドには残る | practice-domain 2・5章 |
| D-P06 | 固定ペア | 1人につき1人まで・お互いに効く。付け替えは先に解除。「ペアにしない」との矛盾は拒否 | practice-domain 3章 |
| D-P07 | 名前に使えない文字 | 制御文字・書式文字・行/段落区切り・`<`・`>`。区切り文字（`・`・`/`・`,`・`、`）と OPEN は許す | practice-domain 1章 |
| D-P08 | 点数入力ボタン | 「−5」「−1」「＋1」「＋5」。両ペア別々に入力し、両方が入ると「記録済み」 | practice-domain 1章・presentation-admin 2章 |
| D-P09 | 探索の方法・上限・重み | 全探索 ≤200,000 配置／山登り 10×2,500 手／ペア繰り返し8・対戦繰り返し1 | pairing-planner 2章 |
| D-P10 | 上限（DB・入力） | 本体256KiB・名簿100名（記録300人）・ラウンド100・1ラウンド25試合・練習会500件・一覧200件・CSV 1MB・コート数25 | db-rpc 2・4・6章・infrastructure 3章 |
| D-P11 | 作り直しの扱い | 直前と同じ配置を除いて探索し、条件（固定→人→対戦種類）が悪化しないときだけ別の配置にする。別の候補がないとき・悪化するときは同じ | pairing-planner 6章 |
| D-P13 | 日別の本体の読み込み | 練習日を選んだとき（利用者の操作）に1件だけ読む。AC-103 の「自動の定期更新では読まない」に反しない（一覧と通算は、開いたときと手動の更新だけ）。一覧にはラウンドの内容を含めない（転送量を抑える） | application 3章 |\n| D-P12 | 一部の例外 | `PracticeSession` はペア決めを import しない。`ViewerRoute` を `RoundScreen`＋`practice` に分ける | existing-changes 2.1・2.2 |

## 修正対象の差分設計

詳細は分割ファイルを参照:

- [delta-design-existing-changes.md](./delta-design-existing-changes.md) — 既存コードの before→after: 運営ページの画面ID・タブ・描画入力・状態・サービス束・振り分け・ログアウト・ログイン画面・起動処理、閲覧ページの画面ID・タブ・描画・ハンドラ・起動処理・固定表示の型、CSS（追加のみ）

## 新規追加の設計

- [delta-design-practice-domain.md](./delta-design-practice-domain.md) — 練習のドメイン（値オブジェクト・名簿・CSV 解析・設定・ラウンド・集約 `PracticeSession`・成績・JSON）
- [delta-design-pairing-planner.md](./delta-design-pairing-planner.md) — 自動ペア決め（入力・費用・評価・探索・組み立て・作り直し・定数）
- [delta-design-application.md](./delta-design-application.md) — アプリケーション層（運営のポート3・作業場・ラウンド・名簿取込・アップロード/読み込み/削除、閲覧の表示データ）
- [delta-design-infrastructure.md](./delta-design-infrastructure.md) — インフラ層とポート（読み取りリポジトリ・マッパー・端末内保存・アップロード・CSV 読み取り・乱数・試験用の実クラス）
- [delta-design-db-rpc.md](./delta-design-db-rpc.md) — DB（10本目のマイグレーション・テーブル・RLS・補助関数・RPC5本・pgTAP）
- [delta-design-presentation-admin.md](./delta-design-presentation-admin.md) — 運営ページの練習の画面（状態・描画・操作）
- [delta-design-presentation-viewer.md](./delta-design-presentation-viewer.md) — 閲覧ページの練習タブ（描画・操作）
- [delta-design-tests.md](./delta-design-tests.md) — 新規の試験・既存の試験の更新・手動確認

設計系共通スキルの差分（各領域の before→after）: [delta-user-requirements.md](./delta-user-requirements.md)・[delta-system-requirements.md](./delta-system-requirements.md)・[delta-gui-design.md](./delta-gui-design.md)・[delta-ddd-modeling.md](./delta-ddd-modeling.md)・[delta-object-design.md](./delta-object-design.md)・[delta-infra-interface.md](./delta-infra-interface.md)・[delta-program-structure.md](./delta-program-structure.md)

## 受入基準と設計の対応（網羅確認）
| REQ（AC） | 設計の所在 |
|---|---|
| REQ-C-001（AC-001〜003） | existing-changes 1.1・1.2・1.8（未認証でも開く・入口）、presentation-admin（PIN なしの操作）、application 2章（`PracticeRemoteService` だけが PIN を受ける） |
| REQ-C-002（AC-004〜009・070〜076） | practice-domain 1・2章（`parseGenderToken`・`PracticeRoster`・`RosterCsvParser`）、application 2章（取込）、infrastructure 3章（`TextDecoderRosterCsvReader`）、presentation-admin（名簿の画面） |
| REQ-C-003（AC-010〜014・077・078） | practice-domain 5章（参加者・コート数）、pairing-planner 6章（コート数の減少・人数不足）、application 2章（`createNextRound`） |
| REQ-C-004（AC-015〜018） | practice-domain 5章（`addParticipant`・`removeParticipant` はラウンド・点数を変えない）、application 2章 |
| REQ-C-005（AC-019〜023・079〜081） | pairing-planner 3〜6章（窓・出場者の候補・費用の辞書順・重み） |
| REQ-C-006（AC-024〜027・082） | practice-domain 3章（`MatchupRules`）、pairing-planner 4章（`matchupKind` の費用） |
| REQ-C-007（AC-028〜032・083〜086） | practice-domain 3章（`MemberSettingsBook`）、pairing-planner 4章（費用） |
| REQ-C-008（AC-033〜035・087・088） | pairing-planner 2・4・6章（辞書順・全探索・エラーにしない） |
| REQ-C-009（AC-036〜039・089〜092） | practice-domain 5章（`replaceLatestRound`・`swapInLatestRound`）、pairing-planner 6章（`redo`）、application 2章 |
| REQ-C-010（AC-040〜045・093〜097） | practice-domain 1・5・6章（`MatchScore`・`recordScore`・`PracticeStandings`）、presentation-admin 2章（点数の部品） |
| REQ-C-011（AC-046〜048・098・099） | infrastructure 3章（`LocalStoragePracticeSessionStore`）、application 2章（1操作1保存・保存状態）、practice-domain 7章（JSON） |
| REQ-C-012（AC-049〜052・100） | application 2章（`upload`）、infrastructure 3章（ゲートウェイ）、db-rpc 6章（`admin_upload_practice_session`・ロック共有） |
| REQ-C-013（AC-053〜056・101・102） | application 2章（`listRemote`・`loadRemote`・`remove`）、db-rpc 5・6章、presentation-admin 3章（上書き確認） |
| REQ-C-014（AC-057〜061・103） | existing-changes 2.2〜2.5、presentation-viewer、application 3章（`PracticeViewerService`） |
| REQ-C-015（AC-062〜067・104） | application 3章、practice-domain 6章（`PracticeStandings`）、db-rpc 2・6章（`score_records`・上書き・削除） |
| REQ-C-016（AC-068・069・105） | existing-changes 4章（変更しないもの）、delta-user-requirements.md（UR-030）、delta-design-tests.md 2章（既存試験は意図的な箇所だけ更新） |
| REQ-C-017（AC-106〜111） | practice-domain 1・5章（`PracticeDate`・`withName`・`withDate`）、application 2章（`startNew`・`open`）、presentation-admin（練習会の画面） |

## インターフェース影響サマリ
- **公開メソッド・関数の引数・戻り値の変更: なし**（全件確認。既存のクラス・関数のシグネチャは変えない）。以下は、型の拡張・フィールド追加・1つの関数の挙動の追加で、全呼び出し元を追跡する（Grep の全件追跡は Step6 の impact-analysis.md に詳細）。
| 変更 | 内容 | 呼び出し元・依存先（確認済みのもの） | 後方互換 |
|---|---|---|---|
| `AdminRoute`（型） | 要素 `practice` を追加 | `handlers.ts:18,56`・`render-admin-app.ts:28,73`・`handler-forms.ts:16,113`（比較のみ）・`routing.ts` | 追加のみ（既存の要素は不変） |
| `ADMIN_TAB_ROUTES`（定数） | 要素 `practice` を追加（6つ） | `handlers.ts:61`・`render-admin-app.ts:42,74`・`routing.test.ts` ほか | 配列の長さが5→6（試験の期待値を更新） |
| `parseAdminHash(hash, isLoggedIn)` | `#/practice` は未認証でも `practice` を返す（先頭で判定） | `handlers.ts:56`・`routing.test.ts` | 他の入力は従来どおり。`#/practice` 以外の未認証は `login` |
| `AdminRenderContext`（型） | 必須フィールド `practice` を追加 | `main.ts`・`all-screens-theme.browser.test.ts:289,306`・`render-admin-app.browser.test.ts` | 渡し忘れを型で検出 |
| `AdminUiState`・`createAdminUiState` | フィールド `practice` を追加 | `ui-state.test.ts`・`admin-handler-kit.ts:56`・`all-screens-theme.browser.test.ts:273` ほか・`main.ts` | 既存フィールドは不変 |
| `AdminServices`（型） | フィールド `practice` を追加 | `main.ts`・`tests/support/admin-handler-kit.ts:11,18,47` | 渡し忘れを型で検出 |
| `ViewerRoute`（型）・`parseHash` | `practice` を追加。`#/practice` で `practice` | `render-app.ts:12,21,58,59`・`handlers.ts:6,67`・`main.ts:18,56`・`routing.test.ts` | 既存の入力の結果は不変 |
| `RenderDeps`（型） | フィールド `practice`・`practiceView` を追加 | `main.ts`・`all-screens-theme.browser.test.ts:28,145`・`render-app.browser.test.ts` | 渡し忘れを型で検出 |
| `HandlerContext`・`ViewerUiState`（型） | フィールド `practice`／`practiceView` を追加 | `main.ts`・`handlers.browser.test.ts` | 同上 |
| `PinnedRounds`（型）・`RoundScreen`（新型） | 説明の更新と型エイリアスの追加（形は不変） | `viewer-home-query.ts:13,152`・`handlers.ts:2,15`・`render-app.ts:2,28` | 影響なし |
| `showRound`（`viewer/handlers.ts` の内部関数） | `practice` では固定表示を作らない | 同ファイルの `onClick` のみ | 既存の画面では不変 |
| `logout`（`handler-actions.ts`） | 練習のダイアログ・PIN 欄を閉じて空にする | `handler-dispatch.ts`・`handler-actions.browser.test.ts` | 端末内の練習の内容は不変 |
| 新規の公開関数・クラス | すべて追加（既存の呼び出し元なし） | 新規ファイルどうし | — |

## 更新が必要な設計資料（Step12 の doc-sync で反映。本書は既存設計書を直接変更しない）
| 設計資料 | 更新内容 | 差分の所在 |
|---|---|---|
| user-requirements.md | UR-030 の例外化、UR-004・018・021・031 の注記、UR-044〜051 の追加、用語の追加、判定根拠の追加 | delta-user-requirements.md |
| system-requirements.md | 3.1・3.2・4.1・4.4・5.1・8.1 | delta-system-requirements.md |
| gui-design.md | 画面一覧・2.x（A-PRACTICE・V-PRACTICE・A-PDLG）・画面遷移・4章の追記 | delta-gui-design.md |
| layered-architecture.md | shared-logic の構成に `domain/practice/`・ポート、admin-page・viewer-page の application の追加、依存ルールの確認結果 | delta-ddd-modeling.md |
| ubiquitous-language.md | 練習の用語（約27語） | delta-ddd-modeling.md 3章 |
| infra-interface-design.md | RPC・テーブル・マイグレーション10本目・RLS・ブラウザ保存領域・リポジトリ | delta-infra-interface.md |
| program-structure.md | フォルダ・ファイル（72件）・役割・importルールの確認・試験・supabase/ | delta-program-structure.md |
| program-design-index.md・object-design-*.md（5本）・function-spec-*.md（4本） | クラス・関数の追加（レイヤー別） | delta-object-design.md 1章 |
| program-artifact-list.md | 変更なし（確認結果: 成果物は増えない） | — |
| dev-environment.md | マイグレーション本数（9→10）・pgTAP のファイル数（8→9）・試験の種類の件数 | delta-program-structure.md 8章 |
| doc-index.md・usecases/（usecase-list.md・usecase-analysis.md・新しい UC） | 新しい設計書の登録、UC の追加（練習の名簿・試合・結果・保存・アップロード・閲覧） | Step12 で判断（UC は新規に採番） |
| system-architecture.md・development-plan.md・testing/manual-test-plan.md・docs/operations-checklist.md | 構成図の注記・実機確認の項目・マイグレーション手順 | Step12 で全行を読んで判断（本書の作成時は未読） |

## 懸念事項・申し送り
1. **QA・承認の独立性がない**: サブエージェントを起動できないため、作成者（実行者）が QA・影響範囲再精査・タスク作成・承認を代行している（ユーザーの委任に基づく。違反として自己申告）。実装後の動作確認Stepでユーザーが成果物を確認する。
2. **ペア決めの品質**: 12人を超える入力は山登り（保証は「条件を満たす配置があれば必ず見つける」ではなく「評価25,000回の範囲の最良」）。要件の検証例（4〜8人）は全探索の範囲。実装後に、乱数を変えた多数の試行で条件違反の率を測り、必要なら評価回数・手の種類を調整する（delta-design-tests.md 1.1）。
3. **通算成績の転送量**: 全練習会の記録を毎回読む（想定は数百KB以下）。増えたら集計の SQL 化・期間の絞り込みを検討する（今回は YAGNI）。
4. **本番DBへの適用**: 10本目のマイグレーションの適用と pgTAP・統合試験の実行は、ローカル Supabase（Docker）が使えない場合 PENDING-001 と同じ理由で保留になりうる。その場合は運営（ユーザー）が本番適用前に dump・動作確認を行う手順を報告する。
5. **公開範囲**: アップロードした練習会の名前（参加者名）は、公開キーで誰でも読める（交流戦の名簿と同じ。閲覧は認証で絞らない確定事項。UR-027 の「表示名（ニックネーム可）を促す」は練習の名簿にも当てはまる）。アップロード前に運営が名簿の名前を確認する運用になる（画面に注記する。delta-gui-design.md の「練習会」）。\n6. **既存設計書の未読**: object-design-*.md・function-spec-*.md・usecases/・ubiquitous-language.md の本文は、差分設計の作成時に全行を読めていない（追加のみの差分のため、既存の記述との衝突の確認は Step12 で行う）。
