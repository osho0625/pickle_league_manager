# 差分: レイヤードアーキテクチャ・ユビキタス言語（layered-architecture.md・ubiquitous-language.md）

> 作成: `ddd-modeling (aide-powers skill)` のプロセスC（Delta プロセス）に従い、ddd-modeler-prompt.md（mode: delta）の手順をフェーズスキル実行者が代行した（サブエージェント起動不可）。入力: 既存 layered-architecture.md（289行）・ubiquitous-language.md（120行）・change-requirements.md。既存の設計書は変更しない（Step12 の doc-sync が反映する）。

## Step1 影響箇所の特定

| 観点 | 判定 | 内容 |
|---|---|---|
| 設計モデル確定判定（クラス構成／関数構成／混合構成）の再判定 | 構成の変更なし。viewer-page の関数部分に「アプリケーション層の関数」が加わる | 下記 変更1。viewer-page=混合・admin-page=混合・shared-logic=混合・supabase-schema-and-rpc=関数 は不変 |
| DDD採用判断・アーキテクチャパターン | 再判断は不要 | 変更なし。ルールの実体（次の試合の判定・ラウンド単位の表示データ）は shared-logic のドメイン層に置き、閲覧ページは結果を表示するだけ、という既存方針に沿う |
| レイヤー構成・依存ルール | 変更なし | 新しい依存は、プレゼンテーション層→アプリケーション層（許可済み）と、アプリケーション層→ドメイン層（許可済み）だけ。インフラ層・ポートの追加なし |
| ドメインモデルの変更 | あり（追加のみ） | `NextMatchFinder.scheduleOf` の追加（ドメインサービスのメソッド追加。`find`・`NextMatchResult` は不変） |
| ユビキタス言語 | あり（追加・修正） | 基準ラウンド・表示ラウンド・固定表示・ラウンドの移動先・自分の全ラウンドの予定。V-ALL → V-ROUND の読み替え |

## 変更1: layered-architecture.md「設計モデル確定判定」表 #1 viewer-page の内訳

### before（クラス化部分・関数部分の記述）
- クラス化部分: `ViewerHomeQuery（取得済みスナップショットと選択名からの次の試合・休憩・全体表示データの組み立て。取得は行わない純粋な問い合わせ）` ほか
- 関数部分: `プレゼンテーション層: 画面描画（V-HOME/V-ALL/V-PICK/V-STATE）、ハッシュルーティング、ボトムシート開閉・タブ切替のイベントハンドラ、起動処理（コンポジションルート main）`

### after
- クラス化部分: `ViewerHomeQuery（取得済みスナップショットと選択名から、自分の試合〔次の試合・休憩・自分のラウンドの予定〕・現在ラウンド画面〔ラウンド1つ分の全コート〕・名前選択の表示データを組み立てる。取得は行わない純粋な問い合わせ）` ほか（他のクラスは不変）
- 関数部分: `プレゼンテーション層: 画面描画（V-HOME/V-ROUND/V-PICK/V-STATE。ラウンド切替部品を含む）、ハッシュルーティング、ボトムシート開閉・タブ切替・ラウンド切替のイベントハンドラ、起動処理（コンポジションルート main）／アプリケーション層: ラウンド切替の判断（表示ラウンド・前後の移動先・基準への戻り・固定表示の整理。DOM・状態を持たない純粋関数 resolveRoundNavigation・settlePinnedRound。`src/application/viewer/round-navigation.ts`）`
- 判定理由の追記（2観点）: (1) 仕様拡張: 切替の規則（端・未開始・追従）は現在ラウンド画面と自分の試合の2か所で同じに保つ必要があり、将来の別の画面（例: 過去イベント閲覧）でも再利用し得る。1か所の関数に集めることで、画面ごとに規則がずれることを防ぐ。(2) GoF: 入力から出力を決める手続きで、状態も差し替える振る舞いも持たず、クラス化（State・Strategy など）の利点が無い。このためクラスにせず関数にする（「状態を持たない1関数の集まりは関数」という既存のプレゼンテーション層の方針と同じ）。
- 対応設計書の追記: 関数部分は function-spec-viewer-page.md（アプリケーション層の関数も同書に記載する。理由は D-N03）。

### 変更理由
アプリケーション層の関数部分を持つ成果物は、これまで layered-architecture.md に無かった。表の「確定構成」「クラス化部分／関数部分の切り分け」を事実に合わせる（混合構成は双方を記載するという既存ルールの適用。構成の種別〔混合〕は変えない）。

## 変更2: layered-architecture.md「プログラム成果物: viewer-page」の各レイヤーの責務定義

### before（プレゼンテーション層）
- 責務: 画面（V-HOME・V-ALL・V-PICK・V-STATE）の描画、タブ・ボトムシートなどのイベント処理、ハッシュルーティング、`main` での具象クラスの組み立て。ルールの判断は行わず、アプリケーション層の結果を表示する。…
- 配置するコンポーネント: 画面描画関数群、ルーティング関数、イベントハンドラ、`main`

### after（プレゼンテーション層）
- 責務: 画面（V-HOME・V-ROUND・V-PICK・V-STATE）の描画、タブ・ボトムシート・ラウンド切替ボタンなどのイベント処理、ハッシュルーティング、`main` での具象クラスの組み立て。ラウンド切替の「どのラウンドを表示するか」「前後の移動先」の判断は、アプリケーション層の結果（`RoundNavigation`）をそのまま表示し、描画側で再計算しない。…
- 配置するコンポーネント: 画面描画関数群（ラウンド切替部品 `renderRoundNav` を含む）、ルーティング関数、イベントハンドラ、`main`

### before（アプリケーション層）
- 責務: …選択名に基づく表示データの組み立て（現在ラウンドの休憩・次の試合・欠席）。
- 配置するコンポーネント: `ViewerSyncService`、`ViewerHomeQuery`（…）、`ParticipantSelection`、ポート `VisibilityNotifier`・`ParticipantNameStore`

### after（アプリケーション層）
- 責務: …選択名に基づく表示データの組み立て（現在ラウンドの休憩・次の試合・欠席・自分の全ラウンドの予定）と、現在ラウンド画面の表示データの組み立て（ラウンド1つ分の全コート）。ラウンド切替の判断（表示ラウンド・移動先・基準への戻り・固定表示の整理）は純粋関数 `resolveRoundNavigation`・`settlePinnedRound`（クラスにしない）が担う。
- 配置するコンポーネント: 上記に加えて、関数 `resolveRoundNavigation`・`settlePinnedRound`（`round-navigation.ts`）。`ViewerHomeQuery` は `buildRound`（新設。旧 `buildAll` の置き換え）・`settlePins`（新設）を持つ。

### 変更理由
責務の文言を実装と一致させる（V-ALL の廃止、アプリケーション層の関数の追加）。依存ルール表・依存性逆転表・ダミー方針は変更しない。

## 変更3: layered-architecture.md「プログラム成果物: shared-logic」ドメイン層のコンポーネント

### before
- ドメインサービス: `NextMatchFinder`、`MatchTableImportValidator`、`RosterExtractor`

### after
- ドメインサービス: 同じ3つ（`NextMatchFinder` に問い合わせ `scheduleOf` を追加するだけで、クラスの追加はない）

### 変更理由
`scheduleOf`（選んだ名前の全ラウンド分の予定）は「次の試合・休憩・欠席を判定する」という `NextMatchFinder` の責務の延長で、`participantRound`（欠席・休憩・試合の判定）を再利用する。別のクラスに分けると同じ判定が二重になる。

## 変更4: ubiquitous-language.md の用語（追加・修正）

### 追加（「エンティティ・値オブジェクト（名詞）」の表の末尾、および phase8 の追加用語の表）
| ビジネス用語（日本語） | 英語名 | 設計上の型名 | 分類 | 備考 |
|---|---|---|---|---|
| 表示ラウンド | Displayed Round | `RoundNavigation.displayRound` | （算出値） | 閲覧ページが今表示している1つのラウンド（1〜ラウンド数）。保存しない |
| 基準ラウンド | Base Round | `RoundNavigation.baseRound` | （算出値） | 参加者が操作しないときに表示するラウンド。現在ラウンドの画面は現在ラウンド（未開始ならラウンド1）、自分の試合は次の試合（無ければ現在ラウンド）。運営が現在ラウンドを進めると変わる |
| 固定表示 | Pinned Round | `PinnedRounds`（画面ごとの `number \| null`）・`ViewerUiState.pinned` | 画面の状態 | 参加者が前後ボタンで基準以外のラウンドへ移ったときに覚えておく表示ラウンド。null は固定なし（基準へ追従）。端末の画面内だけの状態で、サーバー・端末内保存（localStorage）には書かない |
| ラウンドの移動先 | Round Move | `RoundMove`（`round`・`pin`） | VO | 前後ボタン・戻るボタン1つの動作。押したあとに表示するラウンドと、固定表示として覚える値（移動先が基準なら null） |
| ラウンド切替の判断結果 | Round Navigation | `RoundNavigation` | VO | 表示ラウンド・前後の移動先・基準かどうか・基準への戻り先の組 |
| 自分の全ラウンドの予定 | Participant Schedule | `NextMatchFinder.scheduleOf` の戻り値（`ParticipantRound[]`） | （算出値） | 選んだ名前の、ラウンド1〜最終ラウンドの予定（試合・休憩・欠席）をラウンド順に並べたもの。名前が試合表に無いときは空 |

### 追加（「振る舞い（動詞）」の表）
| ビジネス用語（日本語） | 英語名 | 設計上のメソッド名 | 所属 | 備考 |
|---|---|---|---|---|
| 表示するラウンドを決める | resolve round navigation | `resolveRoundNavigation` | `round-navigation.ts`（関数） | 基準・固定表示・ラウンド数から、表示ラウンドと前後の移動先を決める（端では移動先なし。UC-006・UC-001） |
| 固定表示を整理する | settle pinned round | `settlePinnedRound`（画面ごとの整理は `ViewerHomeQuery.settlePins`） | 同上／`ViewerHomeQuery` | 固定表示が基準と同じになった・範囲外になったとき、固定を解除する（追従に戻す） |
| 自分のラウンドの予定を並べる | list my rounds | `NextMatchFinder.scheduleOf` | `NextMatchFinder` | UC-001 |
| 現在ラウンド画面の表示データを作る | build round view | `ViewerHomeQuery.buildRound` | `ViewerHomeQuery` | UC-005（旧 `buildAll` の置き換え） |

### 修正（既存の行の読み替え）
| 既存の行 | before | after | 理由 |
|---|---|---|---|
| 「全コート表示用の1ラウンド」 | `V-ALL・過去イベント閲覧・運営の表示で共通` | `V-ROUND（現在ラウンド）・過去イベント閲覧・運営の表示で共通` | 画面名の変更 |
| 「今ここ（現在ラウンド）」 | 設計上の用語として残す | 変更なし | 方針（画面の文字には「現在ラウンド」）を維持 |
| 同義語の揺れ（用語の整合チェック） | 「現在のラウンド」「今ここ」→正式名称は「現在ラウンド」 | 追記: 「表示しているラウンド」→「表示ラウンド」、「前のラウンド・次のラウンド」は操作名（ボタンの文言）で、用語としては「表示ラウンド」を前後に移す | 揺れの防止 |
| 画面名 | V-ALL（全コート一覧） | V-ROUND（現在ラウンド）。タブ名は「現在ラウンド」。旧 V-ALL のリンク `#/all` は別名として残す | UR-034 の廃止 |

## Step3 品質チェック（ddd-modeling の delta モード: 変更対象のみ）
| 観点 | 結果 |
|---|---|
| ドメインモデル貧血症 | `scheduleOf` は `NextMatchFinder`（ルールを持つドメインサービス）のメソッド。データだけのクラスは追加していない（`RoundMove`・`RoundNavigation` は判断の結果を運ぶ値で、判断自体は関数が持つ。`ParticipantRound`・`NextMatchResult` と同じ位置づけ） |
| 集約の境界 | 変更なし。`scheduleOf` は読み取り専用で `EventSnapshot` だけを受け取る |
| インフラ浸食 | なし。ドメイン層は DOM・時刻・乱数に触れない（`scheduleOf` は引数のスナップショットだけを使う） |
| ユビキタス言語の統一 | 技術的命名（~Manager・~Data・~Info・~Helper）なし。「基準ラウンド」「固定表示」「表示ラウンド」を ubiquitous-language.md に登録（本書 変更4） |

## 差分設計結果の要約（delta-design.md への統合用）
- layered-architecture.md: viewer-page の関数部分にアプリケーション層の関数（`round-navigation.ts`）を追加、責務文言の更新（V-ALL → V-ROUND）、`ViewerHomeQuery` の責務の更新。構成種別・DDD採用・依存ルール・ポートは不変。
- ubiquitous-language.md: 用語6件・動詞4件の追加、V-ALL → V-ROUND の読み替え。
