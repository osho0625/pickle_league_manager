# システム構成設計: pickleball-match-viewer

> 本書は development-plan.md までの成果物を入力として作成した。サブエージェント起動不可の実行環境のため、system-architecture-designer-prompt.md（phase4モード）の手順をオーケストレータが代行して実施した。ユーザーからの事前承認指示「確認は不要。最後まで回し切ること」に基づき、合意確認はAI判断で行った。追加のユーザー提供資料は確認できなかった（企画WF資料・技術調査で既に充足している）。

## 1. システム構成

### 1.1 アーキテクチャ図

```mermaid
graph TB
    subgraph "参加者の端末（スマホ）"
        VIEW[閲覧ページ<br/>SPA]
    end
    subgraph "運営の端末（スマホ/PC）"
        ADMIN[運営ページ<br/>SPA]
    end
    subgraph "GitHub Pages（静的ホスティング）"
        STATIC[ビルド済み静的アセット<br/>HTML/CSS/JS]
    end
    subgraph "GitHub Actions"
        CI[CI/CDパイプライン<br/>main --no-ff マージで起動]
    end
    subgraph "Supabase（Free プラン）"
        DB[(PostgreSQL<br/>RLS有効)]
        RPC[SECURITY DEFINER RPC<br/>運営操作専用]
        RT[Realtime<br/>Postgres Changes]
        PRIVATE[(非公開スキーマ<br/>PINハッシュ・失敗回数)]
    end

    VIEW -- 公開キーで接続 SELECTのみ --> DB
    VIEW -- Realtime購読 + 30秒ポーリング --> RT
    ADMIN -- 公開キーで接続 SELECTのみ --> DB
    ADMIN -- PIN付きRPC呼び出し --> RPC
    RPC -- PIN検証 --> PRIVATE
    RPC -- 書き込み --> DB
    RT -.->|変更通知| DB

    CI -- ビルド・デプロイ --> STATIC
    STATIC -- 配信 --> VIEW
    STATIC -- 配信 --> ADMIN
```

### 構成要素の説明

| 要素 | 説明 | 対応するシステム要件 |
|---|---|---|
| 閲覧ページ（SPA） | 参加者がQRコード経由でアクセスする、認証不要の閲覧専用ページ | system-requirements.md 1.1, 4.1 |
| 運営ページ（SPA） | 運営がPIN入力後に操作する管理ページ | system-requirements.md 4.1, 1.1 |
| GitHub Pages | ビルド済み静的アセットの配信先 | system-requirements.md 2.3（GitHub Pages） |
| GitHub Actions | mainブランチへの--no-ffマージをトリガーにビルド・デプロイを自動実行 | development-plan.md 2.2 |
| Supabase PostgreSQL（RLS有効） | イベント・名簿・試合・現在状態を保存。公開キーはSELECTのみ許可 | system-requirements.md 3.1 |
| SECURITY DEFINER RPC | 運営操作（取込・編集・設定変更・ラウンド切替）を担う書き込み専用関数群 | system-requirements.md 4.1（PIN保護方式） |
| Realtime（Postgres Changes） | 現在ラウンド等の変更を閲覧ページ・運営ページに即時通知 | system-requirements.md 5.1 |
| 非公開スキーマ（private） | PINのbcryptハッシュ・連続失敗回数・ロック解除時刻を保持。APIに公開しない | system-requirements.md 4.1〜4.2 |

### 1.2 アクティビティ図

#### フロー1: 運営による試合表の取込〜公開

```mermaid
flowchart TD
    subgraph 運営
        A1[CSV/xlsxファイルを選択]
        A2[PIN入力]
        A3[ブラウザ内で解析・検証]
        A4{検証エラーあり?}
        A5[エラー内容を確認し修正]
        A6[取込を確定]
    end
    subgraph "運営ページ (SPA)"
        B1[SheetJSで行配列に変換]
        B2[列・コート数・名簿の上限（100名）を検証]
    end
    subgraph "Supabase (RPC)"
        C1[PIN検証]
        C2{PIN正しい?}
        C3[試合表を置換保存]
        C4[revision列を更新]
    end
    subgraph 参加者
        D1[画面が自動更新される]
    end

    A1 --> B1 --> B2 --> A4
    A4 -- はい --> A5 --> A1
    A4 -- いいえ --> A6
    A2 --> C1
    A6 --> C1
    C1 --> C2
    C2 -- いいえ --> A2
    C2 -- はい --> C3 --> C4
    C4 -. Realtime/ポーリング .-> D1
```

#### フロー2: 参加者による自分の次の試合確認

```mermaid
flowchart TD
    subgraph 参加者
        P1[QRコードを読み取る]
        P2[閲覧ページを開く]
        P3[自分の名前を選択]
        P4[次の試合・休憩を確認]
    end
    subgraph "閲覧ページ (SPA)"
        V1[現在のイベントの試合表・現在ラウンドを取得]
        V2[選択した名前が試合表にあるか判定]
        V3{名前が見つかる?}
        V4["欠席または未登録と表示"]
        V5[次の試合情報を抽出・表示]
    end

    P1 --> P2 --> V1
    P2 --> P3 --> V2 --> V3
    V3 -- いいえ --> V4
    V3 -- はい --> V5 --> P4
```

#### フロー3: 運営による欠席者のOPEN化・休憩者割当（異常系含む）

```mermaid
flowchart TD
    subgraph 運営
        E1[欠席者の名前を選択]
        E2[OPENに変更を確定]
        E3[休憩者をOPENへ割り当て]
    end
    subgraph "運営ページ (SPA)"
        F1[PIN付きRPCを呼び出す]
        F2{PIN検証・ロック中?}
        F3["ロック中メッセージを表示"]
    end
    subgraph "Supabase (RPC)"
        G1[名前をOPENへ更新]
        G2[休憩者一覧を再計算]
        G3[OPENへ休憩者名を保存]
    end

    E1 --> E2 --> F1
    F1 --> F2
    F2 -- ロック中 --> F3
    F2 -- 正常 --> G1 --> G2
    E3 --> F1
    G3 -.-> G1
    G2 --> E3 --> G3
```

## 2. ソフトウェア抽象構造（ブロック図）

```mermaid
graph TB
    subgraph "閲覧ページ（SPA）"
        V_UI[表示UI<br/>現在ラウンド・個人確認]
        V_DATA[データ取得・同期<br/>Realtime+ポーリング]
        V_LOCAL[端末内の選択状態保持<br/>localStorage]
    end
    subgraph "運営ページ（SPA）"
        A_UI[操作UI<br/>取込・編集・設定・切替]
        A_IMPORT[試合表取込・検証処理]
        A_AUTH[PIN入力・保持]
        A_DATA[データ取得・操作呼び出し]
    end
    subgraph "共有ロジック（両SPA間で共通化）"
        SHARED_CALC[試合時刻・休憩者の計算ロジック]
        SHARED_TYPE[データ型定義<br/>イベント・名簿・試合]
        SHARED_CLIENT[Supabase接続クライアント]
    end
    subgraph "Supabaseバックエンド定義（DBスキーマ・RPC）"
        SCHEMA[テーブル定義・RLSポリシー]
        RPCDEF[RPC関数定義<br/>PIN検証を含む]
    end

    V_UI --> V_DATA --> SHARED_CLIENT
    V_UI --> V_LOCAL
    V_UI --> SHARED_CALC
    A_UI --> A_IMPORT --> SHARED_TYPE
    A_UI --> A_AUTH
    A_UI --> A_DATA --> SHARED_CLIENT
    A_UI --> SHARED_CALC
    SHARED_CLIENT --> SCHEMA
    SHARED_CLIENT --> RPCDEF
```

### ブロックの説明

| ブロック | 責務 | 対応する要件 |
|---|---|---|
| 表示UI（閲覧ページ） | 現在ラウンド（表示ラウンド1つ分の全コート。前後のラウンドへ切替できる）・個人の次の試合表示（自分の前後のラウンドへ切替できる）を担う。ラウンド切替の判断はアプリケーション層の純粋関数に集める（変更WF 202612041255） | UR-001〜004, 037〜038 |
| データ取得・同期（閲覧ページ） | Realtime購読・30秒ポーリング・画面復帰時再取得 | UR-005〜007 |
| 端末内の選択状態保持 | 参加者が選んだ名前をlocalStorageのみに保持 | UR-004 |
| 操作UI（運営ページ） | 取込・編集・設定変更・ラウンド切替の操作画面 | UR-008, UR-017, UR-019〜020 |
| 試合表取込・検証処理 | SheetJSでの解析、列・コート数・名簿の上限の検証（名簿は取込時に試合表から自動作成。変更WF 202612021415） | UR-008, UR-012 |
| PIN入力・保持 | PINの入力受付とメモリ/sessionStorageでの保持 | UR-021〜023 |
| 共有ロジック: 試合時刻・休憩者の計算 | 両SPAで同一の計算結果を保証するための共通ロジック | UR-010〜011 |
| 共有ロジック: データ型定義 | イベント・名簿・試合の型を一元管理し解析結果の整合性を保証 | system-requirements.md 5.4 |
| 共有ロジック: Supabase接続クライアント | 両SPA共通のSupabase JSクライアント初期化・RPC呼び出しラッパー | system-requirements.md 2.2 |
| Supabaseバックエンド定義: テーブル定義・RLS | データ構造とアクセス制御ルールの定義（マイグレーションSQL） | UR-021〜022 |
| Supabaseバックエンド定義: RPC関数定義 | PIN検証を含む書き込み専用関数群の定義 | UR-021, UR-023 |

## 3. 設計判断の記録

| 判断 | 根拠 | 対応する要件 | 代替案と不採用理由 |
|---|---|---|---|
| 閲覧ページと運営ページを別SPA（別HTMLエントリ）として分離 | 参加者用コードに運営用の取込・編集ロジック（SheetJS等）を含めないことで、閲覧ページのバンドルサイズを最小化し、スマホでの表示速度を優先する | UR-002, 5.1（パフォーマンス） | 単一SPAで画面切替のみ分ける案は、閲覧ページにSheetJSが混入しバンドルが肥大化するため不採用 |
| 共有ロジック（型定義・時刻計算・Supabaseクライアント）を独立したモジュールとして両SPAから参照 | 休憩者計算や試合時刻計算のロジックが閲覧・運営で異なると表示不整合が起きる。単一の実装を共有する | UR-010〜011, 5.4（保守性） | 各SPAで個別実装する案は、ロジックの二重保守・不整合リスクがあるため不採用 |
| Supabaseのテーブル定義・RPC・RLSポリシーを「プログラム成果物」としてマイグレーションSQLの形で管理する | RLS許可・拒否のテストやレビューの対象として明確に分離する必要があるため（R1対策） | UR-021〜022 | アプリコードにスキーマ定義を混在させる案は、権限レビューの見落としリスクが高いため不採用 |
| ハッシュルーティング（`#/...`）による画面内遷移 | GitHub Pagesはサーバー側のURL書き換え機能を持たないため（tech-investigation/github-pages-hosting.md） | 8.1（制限事項） | SPAフレームワークのルーターライブラリ導入は、バニラTypeScript構成の方針（YAGNI）に反するため不採用 |
| 名簿は取込時に DB が試合表から自動で作り（欠席者の記録を含む）、OPEN 化はそのラウンド以降の同名の枠へ新RPCで原子的に伝播させる（変更WF 202612021415） | 運営の名簿の二重入力と、試合表と名簿の食い違いをなくす。取込・OPEN 伝播は試合表と名簿をまたぐため、1回の RPC（1トランザクション）で行い、途中までの反映を見せない | UR-035, UR-036, 5.4（保守性） | クライアントで名簿を組み立てて別々に保存する案は、途中までの反映が見える・食い違うため不採用（クライアントの `RosterExtractor` は件数の事前検証と表示のみ） |
| 閲覧ページのラウンド切替（← →。変更WF 202612041255）は、端末の画面内だけの状態（基準ラウンドと固定表示）で行い、サーバー・DB・RPC・Realtime の構成は変えない。表示ラウンドと移動先の判断は、画面（presentation）ではなくアプリケーション層の純粋関数（`round-navigation.ts`）に集める | 追加の読み取り・書き込みを増やさず（UR-004・UR-006・UR-026 と整合）、現在ラウンド画面と自分の試合で同じ規則を1か所で保つ。取得済みのスナップショットだけを使う | UR-037, UR-038 | 固定表示を localStorage やサーバーに保存する案は、他の参加者・運営の現在ラウンドへ影響しない設計（AC-010・023）と、保存先を増やさない方針（YAGNI）に反するため不採用 |
| 画面は白テーマ固定（`color-scheme: light`）。現在ラウンドは文字ラベルでなく色・太い枠・「▶」・`aria-current` で示す（変更WF 202612021415） | ユーザー要望（白背景）。コントラスト比は計算値で確保（gui-design.md 4.2）。CSS のみで実現し、外部パッケージ・外部サービスは追加しない | UR-033 | ライト／ダークの切替機能はYAGNIのため設けない |

## 4. 技術参考資料一覧

| ファイル | 概要 |
|---|---|
| [tech-references/vite-multi-page-structure.md](./tech-references/vite-multi-page-structure.md) | Viteのマルチページアプリ構成・プロジェクト標準ディレクトリ構成の調査結果（program-artifact-list.md の採用プラットフォーム規定構成の根拠） |
| [tech-references/match-time-calculation.md](./tech-references/match-time-calculation.md) | 試合時刻・休憩者の計算ロジック（パラメータ・計算式） |
| [tech-references/csv-column-format.md](./tech-references/csv-column-format.md) | 取込専用CSVの列構成・区切り文字・OPEN表記のデータ形式 |
| [tech-references/user-hints.md](./tech-references/user-hints.md) | （フェーズ1で作成済み）一例として分離した技術候補一覧 |

## 5. 変更WF 202612051511（練習用のペア決めと閲覧の練習タブ）による追記
- 構成図・ブロック図の構造は変えない。追加が中心で、新しい成果物・外部サービス・パッケージはない。shared-logic のドメイン層に `domain/practice/`（練習会の集約・ペア決め・成績・JSON）とポートを足し、運営ページのアプリケーション層・インフラ層に練習の作業場・端末内保存・アップロード用ゲートウェイを、閲覧ページのアプリケーション層に練習タブの表示データを足した。詳細は layered-architecture.md・program-structure.md を参照。
- データの流れ: 練習の内容は端末の localStorage（`pickle.practice.*`）に保存する。サーバーへ送るのは運営PIN付きのアップロードだけ（`admin_upload_practice_session`・`admin_delete_practice_session`）。閲覧ページは公開キーの読み取りRPC3本で一覧・日別・通算成績を読む（タブを開いたときと手動の更新のときだけ。Realtime・定期更新は使わない）。
- 設計判断: (1) PIN はアップロード・削除のたびに入力させ保持しない（既存の `AdminCommandGateway`・`AuthorizedCommandExecutor` を使わず、専用の `PracticeUploadGateway`）。(2) 失敗ロックは既存の `private.admin_pin` を共有する。(3) 通算成績の集計規則は TypeScript の `PracticeStandings` の1か所に置く（DB の列は元データだけ）。(4) DB は追加のみ（10本目のマイグレーション。既存のテーブル・RPC は変えない）。
