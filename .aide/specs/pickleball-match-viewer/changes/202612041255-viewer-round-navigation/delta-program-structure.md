# 差分: プログラム構成（program-structure.md）

> 作成: `program-structure-design (aide-powers skill)` の delta モードに従い、program-structure-designer-prompt.md（delta モード）の手順をフェーズスキル実行者が代行した（サブエージェント起動不可）。入力: 既存 program-structure.md（682行）を最終行まで読了・layered-architecture.md・delta-object-design.md。影響範囲外のファイル配置・import ルールは変更しない。既存 program-structure.md は変更しない（Step12 の doc-sync が反映する）。
> 変更の範囲は閲覧ページ（`src/presentation/viewer/`・`src/application/viewer/`・`src/domain/query/`）と、試験・モックの配置だけ。import ルール（5章）・命名規則（4章）・CI（9章）・supabase（10章）は変更しない。

## 1. 第1章 フォルダ構成ツリー

### before（該当部分）
```
│   ├── application/
│   │   ├── viewer/
│   │   │   ├── viewer-sync-service.ts           ViewerSyncService / SyncStatus / SyncModel / SyncConfig / FailureReason
│   │   │   ├── viewer-home-query.ts             ViewerHomeQuery / HomeView / AllView / PickerView
│   │   │   ├── participant-selection.ts         ParticipantSelection
│   │   │   └── ports/
...
│       ├── viewer/
│       │   ├── main.ts                          fn main（コンポジションルート）
│       │   ├── routing.ts                       fn parseHash
│       │   ├── view-text.ts                     fn describeFailure / footerTexts / slotText / describeNextMatch / decideAutoScroll
│       │   ├── dom.ts                           fn h
│       │   ├── render-app.ts                    fn renderApp / renderStaleBanner / renderConfigError
│       │   ├── render-home.ts                   fn renderHome（V-HOME）
│       │   ├── render-all.ts                    fn renderAll（V-ALL）
│       │   ├── render-all-table.ts              fn renderAllTable（V-ALL の行列表。変更WF 202612021415）
│       │   ├── render-picker.ts                 fn renderPickerSheet（V-PICK）
│       │   ├── render-state.ts                  fn renderStateScreen（V-STATE）
│       │   └── handlers.ts                      fn bindHandlers / scrollToCurrentRound
```

### after
```
│   ├── application/
│   │   ├── viewer/
│   │   │   ├── viewer-sync-service.ts           ViewerSyncService / SyncStatus / SyncModel / SyncConfig / FailureReason
│   │   │   ├── viewer-home-query.ts             ViewerHomeQuery / HomeView / HomeRoundCard / RoundView / PickerView
│   │   │   ├── round-navigation.ts              fn resolveRoundNavigation / settlePinnedRound / RoundNavigation / RoundMove / PinnedRounds / NO_PINNED_ROUNDS（関数部分。変更WF 202612041255）
│   │   │   ├── participant-selection.ts         ParticipantSelection
│   │   │   └── ports/
...
│       ├── viewer/
│       │   ├── main.ts                          fn main（コンポジションルート）
│       │   ├── routing.ts                       fn parseHash（`#/round`・旧 `#/all` を round に）
│       │   ├── view-text.ts                     fn describeFailure / footerTexts / slotText / describeNextMatch / describeRoundEntry / formatRoundPosition
│       │   ├── dom.ts                           fn h
│       │   ├── render-app.ts                    fn renderApp / renderStaleBanner / renderConfigError
│       │   ├── render-home.ts                   fn renderHome（V-HOME。ラウンドカードを含む）
│       │   ├── render-round.ts                  fn renderRound（V-ROUND。旧 render-all.ts・render-all-table.ts の置き換え。名前・OPEN の表示部品を移して使う）
│       │   ├── render-round-nav.ts              fn renderRoundNav（ラウンド切替部品。V-ROUND と V-HOME で共用）
│       │   ├── render-picker.ts                 fn renderPickerSheet（V-PICK）
│       │   ├── render-state.ts                  fn renderStateScreen（V-STATE）
│       │   └── handlers.ts                      fn bindHandlers
```
（`src/domain/query/next-match-finder.ts` はファイルの追加なし。コメント欄は `NextMatchFinder`〔`find`・`scheduleOf`〕。tests/ は第6章のとおり。）

### 変更理由
- `render-all.ts`・`render-all-table.ts`: UR-034 の廃止（行列表の削除）。呼び出し元は `render-app.ts` だけ（Grep で確認）。
- `render-round.ts`・`render-round-nav.ts`: 新画面の描画と、2画面で共用する部品。1ファイル200行以下の目安（`render-round.ts` は約110行、`render-round-nav.ts` は約60行の見込み）。
- `round-navigation.ts`: アプリケーション層の関数部分（delta-ddd-modeling.md 変更1）。
- `scrollToCurrentRound`・`decideAutoScroll`: 自動スクロールの廃止。

## 2. 第2章 各フォルダの役割

### before
| `src/application/viewer/` | 閲覧ページのアプリケーション層（同期状態機械・表示データの組み立て・選択名の保持）とポート | object-design-viewer-page-application.md |
| `src/presentation/viewer/` | 閲覧ページのプレゼンテーション層（関数群）。画面の描画・ハッシュルーティング・イベント処理・`main` | function-spec-viewer-page.md |

### after
| `src/application/viewer/` | 閲覧ページのアプリケーション層（同期状態機械・表示データの組み立て・選択名の保持）とポート。ラウンド切替の判断の純粋関数（`round-navigation.ts`）を含む | object-design-viewer-page-application.md（クラス）／function-spec-viewer-page.md（`round-navigation.ts` の関数） |
| `src/presentation/viewer/` | （変更なし） | function-spec-viewer-page.md |

## 3. 第3章 各ファイルの役割

### 3.2 domain（before → after）
| ファイル | before | after |
|---|---|---|
| `query/next-match-finder.ts` | `NextMatchFinder`｜次の試合・休憩・終了・未登録の判定サービス | `NextMatchFinder`｜次の試合・休憩・終了・未登録の判定サービス。選んだ名前の全ラウンド分の予定を返す問い合わせ `scheduleOf` を持つ（変更WF 202612041255） |

### 3.4 application（before → after）
| ファイル | before | after |
|---|---|---|
| `viewer/viewer-home-query.ts` | `ViewerHomeQuery`・`HomeView`・`AllView`・`PickerView`・`PickerName`｜スナップショットと選択名から表示用データを組み立てる（純粋。取得は行わない）。`PickerView` は1つの一覧、`AllView` は `courtCount` を持つ | `ViewerHomeQuery`・`HomeView`・`HomeRoundCard`・`RoundBaseKind`・`RoundView`・`PickerView`・`PickerName`｜同上。`RoundView`（現在ラウンド画面のラウンド1つ分）・`HomeRoundCard`（自分の試合のラウンドカード）を組み立て、`settlePins` で固定表示を整理する。`AllView` は廃止 |
| `viewer/round-navigation.ts`（新規） | — | `resolveRoundNavigation`・`settlePinnedRound`・`RoundNavigation`・`RoundMove`・`PinnedRounds`・`NO_PINNED_ROUNDS`｜表示ラウンド・前後の移動先・基準への戻り・固定表示の整理を決める純粋関数と型（DOM・状態なし） |

### 3.5 presentation（before → after）
関数件数は viewer 18件のまま（廃止4・追加4）。ソースでの数え直し（変更後）: `main`（export なし）を含めて 18件、export 関数は 17件（`parseHash`・`describeFailure`・`footerTexts`・`slotText`・`describeNextMatch`・`describeRoundEntry`・`formatRoundPosition`・`h`・`renderApp`・`renderStaleBanner`・`renderConfigError`・`renderHome`・`renderRound`・`renderRoundNav`・`renderPickerSheet`・`renderStateScreen`・`bindHandlers`）。
| ファイル | before | after |
|---|---|---|
| `viewer/routing.ts` | `parseHash`｜ハッシュから画面IDを決める | 同じ。画面IDは `home`・`round`（`#/all` は `round` の別名） |
| `viewer/view-text.ts` | `describeFailure`・`footerTexts`・`slotText`・`describeNextMatch`・`decideAutoScroll`｜表示文字列・表示判断の純粋関数 | `decideAutoScroll` を `describeRoundEntry`・`formatRoundPosition` に入れ替え |
| `viewer/render-all.ts`（削除） | `renderAll`｜V-ALL（行列表を `renderAllTable` で描画し、移動ボタンを付ける。ラッパー `.all-view`） | 削除 |
| `viewer/render-all-table.ts`（削除） | `renderAllTable`｜V-ALL の行列表の描画 | 削除（名前・OPEN の表示部品は `render-round.ts` へ移す） |
| `viewer/render-round.ts`（新規） | — | `renderRound`｜V-ROUND（ラウンド1つ分の全コート・休憩者・現在ラウンドの印・未開始の表示） |
| `viewer/render-round-nav.ts`（新規） | — | `renderRoundNav`｜ラウンド切替部品（← 位置 →・戻るボタン） |
| `viewer/handlers.ts` | `bindHandlers`・`scrollToCurrentRound`｜操作ハンドラ登録と自動スクロール | `bindHandlers`｜操作ハンドラ登録（名前選択・再読み込み・ラウンド切替・タブ切替・Escape）。`scrollToCurrentRound` は廃止 |

## 4. 第5章 importルール

### before / after
変更なし。新しいファイルの依存を既存規則に照らして確認した。
| 新規・変更ファイル | import する先 | 判定 |
|---|---|---|
| `application/viewer/round-navigation.ts` | なし（標準のみ） | 許可（`src/application/viewer/**` の規則） |
| `application/viewer/viewer-home-query.ts` | `domain/**`（既存）・`application/viewer/round-navigation.ts`（同じ層） | 許可 |
| `presentation/viewer/render-round.ts`・`render-round-nav.ts` | `application/viewer/viewer-home-query.ts`・`round-navigation.ts`（型）、`domain/names/player-name`・`domain/match-table/slot`・`domain/query/round-overview`（型）、`domain/schedule/court-id`（`CourtId.upTo`。値の参照のみ。旧 `render-all-table.ts` と同じ）、`presentation/viewer/dom.ts`・`view-text.ts` | 許可（`presentation/viewer/**`〔main 以外〕の規則。インフラ・admin への依存なし） |
| `presentation/viewer/render-app.ts`・`render-home.ts`・`handlers.ts`・`main.ts` | 上記に同じ（`PinnedRounds` を `application/viewer/round-navigation.ts` から型で受ける） | 許可 |
- 閲覧ページのバンドルへの運営用コードの混入は無い（`check-dist.mjs` の検査対象は変わらない）。ESLint の設定（`eslint.config.js`）は変更しない。

## 5. 第6章 テストコードのディレクトリ構成

### before（該当する試験ファイル）
- `tests/presentation/viewer/` に `render-all.browser.test.ts`・`render-all-table.browser.test.ts`（描画）。`tests/application/viewer/` に `viewer-home-query.test.ts`。

### after
- 削除: `tests/presentation/viewer/render-all.browser.test.ts`・`render-all-table.browser.test.ts`（対応する `src/` が無くなるため）。
- 新規（`src/` と1対1）: `tests/application/viewer/round-navigation.test.ts`（Node の単体）、`tests/presentation/viewer/render-round.browser.test.ts`、`tests/presentation/viewer/render-round-nav.browser.test.ts`（実ブラウザ）。
- 追記: `tests/domain/query/next-match-finder.test.ts`（`scheduleOf`）。変更: `tests/application/viewer/viewer-home-query.test.ts`・`tests/presentation/viewer/` の `render-app`・`render-home`・`handlers.browser`・`handlers.integration.browser`・`view-text`・`routing` の各試験、`tests/presentation/all-screens-theme.browser.test.ts`（詳細は delta-design-tests.md）。
- 「`tests/` と `src/` は1対1」の例外表は増やさない（新しい試験はすべて1対1）。

## 6. 第8章 モック専用フォルダ配置規約

### before
| 場所 | リポジトリルートの `mockups/`（既存の14ファイル：画面ごとのHTML 11枚（閲覧4・運営7）＋`index.html`（モック一覧）＋`style.css`・`admin.css`。…） |

### after
| 場所 | 同じ。ファイル数は14のまま。`viewer-all.html` を削除し、同じ命名規則（`viewer-` 始まり）で `viewer-round.html` を追加する（閲覧4画面は `viewer-home`・`viewer-round`・`viewer-name-picker`・`viewer-state`） |
- 規約の他の項目（分離・ライフサイクル）は変更しない。

## 7. 第11章 網羅確認

### 11.1 before → after
| # | プログラム成果物 | before（クラス化部分／関数部分） | after |
|---|---|---|---|
| 1 | viewer-page | `src/application/viewer/`（3クラス＋ポート2）、`src/infrastructure/viewer/`（2クラス）／`src/presentation/viewer/`（18関数・10ファイル。`main.ts` を除く）、`index.html` | `src/application/viewer/`（3クラス＋ポート2）、`src/infrastructure/viewer/`（2クラス）／`src/presentation/viewer/`（18関数・10ファイル。`main.ts` を除く）、`src/application/viewer/round-navigation.ts`（関数2）、`index.html` |
- 11.2 の「function-spec-viewer-page.md（17件）」の件数の記述は、function-spec-viewer-page.md の関数一覧が 18 → 20 になることに合わせて直す（doc-sync で同時に更新）。他の成果物の件数は変更しない。

## 8. 整合確認（delta モード Step5）
- object-design-viewer-page-application.md（クラス）との整合: 新規クラスは無い。`ViewerHomeQuery` は既存ファイルに残る。新規ファイル `round-navigation.ts` は関数で、function-spec-viewer-page.md に記載する（delta-object-design.md）。
- layered-architecture.md の依存ルールとの整合: 上記 4. のとおり許可の範囲内。
- 影響範囲外（admin・shared・supabase・scripts・CI）のファイル配置・import ルールは変更していない。
- モック専用フォルダ配置規約（8章）は維持（ファイル名の置き換えのみ）。

## 差分設計結果の要約（delta-design.md への統合用）
- 削除: `render-all.ts`・`render-all-table.ts`・試験2本。追加: `render-round.ts`・`render-round-nav.ts`・`round-navigation.ts`・試験3本。変更: view-text・handlers・render-app・render-home・main・routing・viewer-home-query・next-match-finder。件数: viewer の関数 18 → 18（presentation）、function-spec 全体 18 → 20。
