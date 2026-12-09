# 影響範囲分析（更新版・フェーズ2 Step6）

> フェーズ1の軽量版を、差分設計（delta-design.md と分割ファイル6件、delta-*.md 5件。QA APPROVED 済み）の内容で再精査した更新版。HEAD 9888905 のコードを `src/`・`tests/` 全件で検索して作成した。対応方針・before→after の設計は含まない。
> サブエージェントは起動できないため、実行者が change-impact-reviewer-prompt.md の処理手順（ステップ0〜6）を自分で実行した。

## フェーズ1からの変更点（要点）
- **追加した影響箇所**: (1) 新規 `handler-practice-modal.ts`（フェーズ1は `render-practice-modal.ts` のみを予定）。(2) `admin.css` の `.tabbar`（下部タブバーの幅を本文の列に揃える）。交流戦の下部タブバーにも及ぶ（720px を超える画面のみ見た目が変わる）。(3) `viewer/render-app.ts`（`renderPracticeMain` の呼び出し1行。フェーズ1は「確認」）。(4) `render-practice-roster.ts` の `RosterRenderInput.settings` の削除（呼び出し元は `render-practice.ts` と試験）。(5) `screen-memory.ts`（コメントのみ）。
- **設計で確定したこと**: `PracticeView` を「到達できる3画面＋一時停止の1画面（成績）」の和にしたため、成績の定期取得（`syncStandingsRefresh`）の試験は変更不要になった。モーダルの状態は新しいフィールドを足さず `settingsMemberId`・`editingMemberId` から導く（`PracticeUiState` のシグネチャ変更なし）。
- **Phase 1 の依存関係テーブルに無かった呼び出し元**: 本番コード（src）には無し。試験側で、フェーズ1に挙げていない `tests/presentation/admin/handler-practice.browser.test.ts`（`practice-settings-open` のトグル 5か所）・`practice-flow.browser.test.ts`（成績タブを押す）・`tests/presentation/viewer/handlers.integration.browser.test.ts`（`#/total`）を追加した。

## 変更種別
両方（既存の画面・操作の変更と廃止が中心。追加は「名前を2回タップして入れ替える」の見せ方、モーダル、ヘッダー内の切替・ログアウトアイコンの部品）

## アクター視点の影響

### 影響を受けるユースケース（フェーズ1から変更なし）
- UC-040（練習の名簿）: ⚙・✐がモーダル。追加フォームの余白（REQ-C-001・002）
- UC-041（練習の組み合わせと手直し）: 「作り直し」「入れ替え」のボタンが消え、名前のタップで入れ替え（REQ-C-005・006）。ペア決めの規則は変わらない
- UC-042（練習の点数の記録と成績）: 運営ページでの結果入力と成績の画面が画面から消える（REQ-C-003・004）。コードは残る
- UC-045（練習の組み合わせの結果と通算成績。参加者）: 練習の公開ページで結果と通算成績を隠す（AC-063）
- UC-046・UC-048（練習／交流戦の切替・公開ページの連動）: 上部タブがヘッダー内の切替になる。動作は変わらない
- UC-049（練習の自動保存）: 保存状態の表示は維持。入れ替えの保存は既存の `saveRound` の経路
- UC-011・UC-013・UC-031（ログイン・ログアウト）: ログアウトがアイコンになる。動作は変わらない
- UC-025・UC-026・UC-027（イベントの作成・選択・過去の閲覧）: 運営ページからの入口が消える。コードは残る（REQ-C-008）
- UC-035（ブラウザを閉じても失われない）: 下部画面の記憶が「成績」だった端末は「試合」で開く（AC-020）
- 影響なしの確認: UC-001〜UC-010・UC-014〜UC-024・UC-028〜UC-030・UC-032〜UC-034・UC-036〜UC-039・UC-047・UC-050〜UC-052

### 影響を受けるアクター・説明が必要なアクター
| アクター | 操作フローの変化 | 説明の要否 |
|---|---|---|
| 運営者（練習） | 名簿の⚙・✐はモーダルで開く／対戦表の名前を2回タップして入れ替える（作り直し・入れ替えのボタンはない）／結果の入力と成績の画面はない／ヘッダーは「チーム名・練習／交流戦の切替・ログアウトのアイコン」だけ | 要（操作が変わる。ユーザーには Phase1 の質問で伝達済み。公開後の案内に含める） |
| 運営者（交流戦） | ヘッダーのイベント名ボタンと状態表示（現在ラウンド・試合表更新）がない。新しいイベントの作成・現在のイベントの選択・過去のイベントの閲覧ができない（現在のイベント「テスト」を使い続ける） | 要（機能が一時停止になる。Phase1 で伝達済み） |
| 参加者（練習の公開ページ） | 結果の列・自分のカードの「結果」行・「通算成績」への切替がなく、組み合わせと休みだけを見る | 要（見え方が変わる） |
| 参加者（交流戦の公開ページ） | 変化なし | 不要 |

## 組み合わせ（ペア決め）が結果に依存しているかの確認（フェーズ1から変更なし）
- 依存していない。`src/domain/practice/pairing-*.ts` と `round-plan.ts` に結果（`MatchResult`・点数）を参照する箇所はない。`PracticeRecord` の組み合わせ作成は名簿・参加状態・人ごとの設定・過去ラウンドの顔ぶれだけを使う。
- `swapInLatestRound`（practice-record.ts）が、顔ぶれが変わった試合の結果を `none()` に戻す動作は AC-042 と一致する。差分設計でも変更しない。

## 公開ページへの影響（フェーズ1から変更なし。差分設計で確定）
- 変更: `render-practice-today.ts`（結果の列・「結果」の行）、`render-practice.ts`（切替と通算成績を呼ばない。`renderPracticeMain` の `route` を外す）、`routing.ts`（`#/total` を `today` に）、`render-app.ts`（呼び出し1行）。データの取得経路（`supabase-practice-view-reader.ts`・`practice-viewer-service.ts`）・サーバー・RPC・DB は変更しない。

## プログラム構成視点の影響

### 変更対象ファイル（更新版）
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| src/presentation/admin/render-admin-app.ts | 変更 | ヘッダーを3部品に（`header`）。`headerStatusText`・`showEventEntry` 削除。NoEvent の文言とリンク。`practiceActions`・`practiceScreen` から結果入力の引数を外す。モーダルの描画・`showModal`・スクロールとフォーカスの引き継ぎ |
| src/presentation/admin/render-tab-bars.ts | 変更 | `renderTopTabs`→`renderModeToggle`。`PRACTICE_TAB_ITEMS` が3項目 |
| src/presentation/admin/practice-ui-state.ts | 変更 | `PRACTICE_VIEWS` 3値・`SUSPENDED_PRACTICE_VIEWS`・`PracticeView` の和・`PracticeModal`・`activePracticeModal` |
| src/presentation/admin/screen-memory.ts | 変更（コメントのみ） | 許可リスト3画面。コードは不変（記憶が成績→既定の試合） |
| src/presentation/admin/render-practice.ts | 変更 | 入力の型から `onScore`・`reducedMotion` を外す。`renderRoster` に `settings` を渡さない。`renderStandingsPanel` は残す |
| src/presentation/admin/render-practice-play.ts | 変更 | 入力の型・`renderRoundCard` への引数 |
| src/presentation/admin/render-practice-round.ts | 変更 | ドラム・点数・操作列を呼ばない（`renderDrum`・`renderOperations` は `export` で残す）。名前を常にボタンに。縦並びの `practice-pairs` |
| src/presentation/admin/handler-practice-play.ts | 変更 | `pickSwap` の仕様変更。他は関数のまま残す |
| src/presentation/admin/handler-practice.ts | 変更 | `practice-redo`・`practice-swap-start`・`practice-swap-cancel`・`practice-member-edit-cancel` の振り分けを外す。`practice-modal-close`。`practice-view` で選択を解除 |
| src/presentation/admin/render-practice-roster.ts | 変更 | 行の展開と `renderEditRow` を廃止。⚙・✐に `aria-haspopup`。`settings` の入力を外す |
| src/presentation/admin/render-practice-member-setting.ts | 変更 | 先頭の見出しを出さない（モーダルが見出しを持つ） |
| src/presentation/admin/render-practice-modal.ts | **新規** | 練習用モーダルの `<dialog>` |
| src/presentation/admin/handler-practice-modal.ts | **新規**（フェーズ1に無し） | `closePracticeModal` |
| src/presentation/admin/handler-practice-settings.ts | 変更 | `openMemberSettings` のトグル廃止・`closeMemberSettings` 追加 |
| src/presentation/admin/handler-practice-roster.ts | 変更 | `startEditMember` がもう一方の状態を捨てフォーカス復帰先を記録 |
| src/presentation/admin/handlers.ts | 変更 | Esc・外側タップ・`refresh()` での選択解除 |
| src/presentation/admin/icon-button.ts | 変更 | `'logout'` の絵・`haspopup?` |
| src/presentation/admin/handler-tabs.ts | 変更 | `EVENTS_HASH` の分岐削除 |
| src/presentation/admin/routing.ts | 変更 | `#/events` を既知から外す |
| src/presentation/admin/main.ts | 変更（軽微） | `practiceActions` から `onScore`、`commitScore` の import 削除 |
| src/presentation/styles/admin.css | 変更 | ヘッダー・モーダル・追加フォームの余白・性別ボタン 48px・**`.tabbar` の幅（交流戦の下部タブにも及ぶ）**・成績の `caption`・名前ボタン・不要規則の削除 |
| src/presentation/viewer/render-practice-today.ts | 変更 | 結果の列・「結果」の行 |
| src/presentation/viewer/render-practice.ts | 変更 | `renderPracticeMain(model)`・`viewToggle`・`renderTotal` を `export` で残す |
| src/presentation/viewer/routing.ts | 変更 | 練習の `#/total` を `today` に |
| src/presentation/viewer/render-app.ts | 変更（軽微） | `renderPracticeMain(practice)` |
| 変更しない（確認済み） | — | `render-dialog.ts`・`handler-support.ts`（`openDialog`/`closeDialog`）・`handler-actions.ts`（`logout`・イベント管理の操作）・`focus-memory.ts`・`ui-state.ts`・`render-events.ts`・`viewer/practice-view-text.ts`・`viewer/render-practice-standings.ts`・ドメイン・アプリケーション・インフラ・supabase |

### 依存関係（変更対象を参照しているファイル。フェーズ1の表に差分設計の結果を加えた）
| ファイル | 依存内容 | 影響の可能性 |
|---|---|---|
| render-admin-app.ts | `renderModeToggle`・`renderBottomTabBar`・`PRACTICE_TAB_ITEMS`・`renderPractice`・`renderPracticeModal`・`renderIconButton` を import | 高（本体の変更） |
| render-practice.ts → render-practice-play.ts → render-practice-round.ts | 入力の型（`PracticeRenderInput`→`PlayRenderInput`→`RoundCardInput`）が連鎖 | 高（型を外すとコンパイルで検出） |
| practice-ui-state.ts の import 元 | handler-practice.ts・render-tab-bars.ts・screen-memory.ts・handlers.ts・各 render-practice-*.ts・ui-state.ts・render-practice-modal.ts（新規） | 高→低（`PracticeUiState` のフィールドは不変。`PRACTICE_VIEWS` の利用者だけ3値になる） |
| handlers.ts | `PRACTICE_MODAL_ID`・`closePracticeModal` を import（新規） | 中 |
| handler-tabs.ts | `switchTab`（`data-action="switch-tab"`・`data-mode` に依存）。新しい切替も同じ属性 | 低（`EVENTS_HASH` の分岐削除のみ） |
| viewer/render-app.ts | `renderPracticeMain` | 低（呼び出し1行） |
| viewer/handlers.ts・main.ts | `parseHash`（呼び出しは同じ。戻り値の範囲が変わる） | 低 |
| render-events.ts・handler-actions.ts（イベント管理の操作） | `#/events` からのみ到達 → 到達不能（コードは残る） | 低（変更しない） |

### シグネチャ・型の変更の追跡結果（Step6。`src/` と `tests/` を全件検索。変更要件のスコープ外も含む）

| 変更 | 呼び出し元・参照元（src） | 呼び出し元・参照元（tests。件数） | Phase 1 の表にあったか |
|---|---|---|---|
| `renderTopTabs` → `renderModeToggle` | render-admin-app.ts（2） | admin-layout（4）・render-tab-bars（8） | あり |
| `PRACTICE_VIEWS` 3値化・`PracticeView` の和 | handler-practice.ts（2）・practice-ui-state.ts（2）・render-tab-bars.ts（3）・screen-memory.ts（2） | handler-practice（2）・practice-ui-state（7）・render-practice（3）・render-tab-bars（3）・all-screens-theme（4） | あり |
| `PRACTICE_TAB_ITEMS` 3項目 | render-admin-app.ts（2）・render-tab-bars.ts（1） | admin-layout（5）・render-tab-bars（10）・practice-flow（2） | あり |
| `RoundCardInput`（`swapMode`・`onScore`・`reducedMotion` を外す） | render-practice-play.ts（`renderRoundCard` の唯一の呼び出し元）・render-practice-round.ts（12） | admin-layout（`renderRoundCard` 2・`swapMode` 1・`onScore` 1）・render-practice-round（`renderRoundCard` 16・`swapMode` 8・`onScore` 10・`reducedMotion` 5）・practice-screens（`onScore` 1・`swapMode` 2） | あり |
| `PlayRenderInput`・`PracticeRenderInput`（`onScore`・`reducedMotion`） | render-practice-play.ts（2）・render-practice.ts（3）・render-admin-app.ts（`onScore` 2・`reducedMotion` 1） | render-practice（`onScore` 1・`reducedMotion` 1）・practice-screens・practice-flow（各 1〜3） | あり |
| `AdminRenderContext.practiceActions` | render-admin-app.ts（2）・main.ts（1） | なし | あり |
| `RosterRenderInput.settings` を外す | render-practice.ts（36行）・render-practice-roster.ts（定義） | render-practice-roster.browser.test.ts（23行）・admin-layout.browser.test.ts（139行 `mountRoster`）。`renderRoster` の直接の呼び出しはこの2試験だけ（ほかは `renderPractice` 経由） | **なし（追加）** |
| `renderMemberSetting` の見出しを出さない | render-practice-roster.ts → render-practice-modal.ts | render-practice-member-setting（13） | あり |
| `openMemberSettings`（トグル廃止）・`startEditMember`・`pickSwap`（`swapMode` 前提の廃止） | handler-practice.ts（各2） | handler-practice（`practice-settings-open` 5）・handler-practice-roster（`startEditMember` 5・`settingsMemberId` 6）・handler-practice-play（`pickSwap` 1・`swapMode` 2）・practice-screens | あり（`handler-practice.browser.test.ts` の5か所は **追加**） |
| `parseAdminHash`・`isKnownAdminHash`（`#/events`） | handlers.ts（各2）・routing.ts | routing.test（36）・handlers.browser.test（`#/events` 4・`parseAdminHash` 3）・handlers.integration（3）・render-admin-app（6）・handler-tabs（1）・dom（1） | あり |
| `renderPracticeMain(model, route)` | viewer/render-app.ts（唯一の呼び出し元） | 直接の呼び出しなし（`renderApp` 経由。render-app.browser.test.ts・handlers.browser.test.ts） | あり |
| `parseHash(…,'practice')` の `#/total` | viewer/handlers.ts・main.ts（呼び出しは同じ） | viewer/routing.test（`#/total` 3）・all-screens-theme（1）・handlers.integration（2） | あり（`handlers.integration` は **追加**） |
| `IconKind` に `'logout'`・`haspopup?` | render-admin-app.ts・render-practice-roster.ts | icon-button.browser.test（13。加算のみ）。`tests/scripts/icon-*.test.ts` の `IconKind` は別の型（影響なし） | あり |
| 見た目のセレクタ（`.top-tab`・`.event-button`・`.status-row`・`.header-button`・`data-action="logout"` の文字） | render-admin-app.ts・render-tab-bars.ts | render-admin-app（`.event-button` 6・`.status-row` 5・`.top-tab` 6・logout 2）・admin-layout（`.top-tab` 4・`.header-button` 1）・handlers.browser（`.event-button` 1・logout 1）・handlers.integration（`.top-tab` 4・logout 1）・contrast.test（`top-tab` 3）・all-screens-theme（`top-tab` 4） | あり（contrast.test・all-screens-theme は **追加**） |
| 変更なしで残るもの（呼び出し元だけが減る） | `startSwap`・`cancelSwap`・`redoRound`・`commitScore`・`renderStandings`・`syncStandingsRefresh`・`createDrumRoll`・`renderEvents` | handler-practice-play（`commitScore` 8・`startSwap` 2・`cancelSwap` 2・`redoRound` 2）・handler-practice（`syncStandingsRefresh` 14。`view = 'standings'` を直接設定しており変更不要）・practice-screens・practice-flow・drum-roll 系・render-events 系 | あり |

- 追跡結果の要約: 本番コード（src）側にフェーズ1の依存関係テーブルに無い呼び出し元はない。試験側の追加分は上表の「追加」のとおり（`handler-practice.browser.test.ts`・`handlers.integration.browser.test.ts`・`contrast.test.ts`・`all-screens-theme.browser.test.ts`・`RosterRenderInput.settings` の利用箇所）。
- ドメイン層・アプリケーション層・インフラ層・Supabase のシグネチャ変更はない。

## 影響を受ける試験（更新または確認が必要なもの）
delta-design-tests.md T-1・T-2 に、受入基準との対応と更新内容を示した。要点:
- 運営ページ: admin-layout・render-admin-app・render-tab-bars・render-practice・render-practice-round・render-practice-roster・render-practice-member-setting・handler-practice・handler-practice-play・handler-practice-roster・handler-tabs・handler-dispatch・handlers・handlers.integration・practice-screens・practice-ui-state・screen-memory・routing・icon-button・dom の各試験。
- 練習の通し・テーマ・コントラスト: practice-flow.browser.test.ts・all-screens-theme.browser.test.ts・styles/contrast.test.ts。
- 公開ページ: render-practice-today・render-practice-standings（維持）・render-app・routing・handlers・handlers.integration・practice-view-text（維持）。
- 新規: render-practice-modal.browser.test.ts・handler-practice-modal.browser.test.ts・render-practice-no-result.browser.test.ts。
- 変更不要（回帰に使う）: tests/domain/practice/*・tests/application/admin/practice/*・tests/infrastructure/*・drum-roll 系・render-events 系・handler-actions（イベント管理の操作）。

## テスト対象機能の特定

### 新規テスト対象（直接変更する機能）
| 機能 | 受入基準 |
|---|---|
| 追加フォームの余白・性別ボタン 48px | AC-001・002 |
| 下部タブバー（3項目・列に揃う・見切れない・末尾が隠れない） | AC-003・005・017・021 |
| 見出しと直下の部品が重ならない（試合・名簿・対戦設定。成績は caption） | AC-004 |
| ⚙・✐のモーダル（開く・中身・属性・フォーカス・閉じる3経路・同時に1つ・320px・白背景・破棄／自動保存） | AC-007〜016 |
| 記憶が成績の端末の復元・成績への入口がない | AC-018・020 |
| 試合の画面（組み合わせだけ・ボタンの廃止） | AC-022〜025・030〜032 |
| 名前のタップで入れ替え（選択・解除・入れ替え・範囲・保存・解除条件・タップ領域） | AC-033〜037・039〜042・064 |
| ヘッダー（3部品・1段・64px 以下・切替・アイコン・チーム名の省略） | AC-043〜050 |
| イベント管理の入口の廃止（ボタン・状態表示・`#/events`・NoEvent のリンク） | AC-051〜053 |
| 公開ページの練習（結果・通算成績を出さない・`#/total`） | AC-063 |

### リグレッションテスト対象（変更の影響を受ける可能性のある機能）
ペア決めの規則と結果に依存しないこと（AC-028・059）／名簿の追加・CSV・削除・参加トグル（AC-006・059）／「次の試合を組む」・コート数・ラウンド番号（AC-029）／保存状態の表示と同期（AC-060）／ログイン・ログアウト・DLG-10（AC-047・061）／切替の動作（公開ページとの連動・記憶・初回は練習・通信失敗でも切替。AC-046）／交流戦の5つの下部タブと各画面（AC-055・061）／公開ページの交流戦（AC-057・058）／成績・結果入力（`commitScore`）・ドラムロール・イベント管理の部品（コードを残すこと。AC-019・026・056）／すでに記録された結果が消えない（AC-027・054）。

## 既存要件・システム要件との矛盾確認
- **既存要件（user-requirements.md）との矛盾**: なし。UR-047 の「作り直し」を廃止することで前々 WF の「作り直し」の受入基準が無効になるが、置き換えとして delta-user-requirements.md に記録しユーザーが確定済み（U-13）。UR-048・062 の一時停止と UR-058（記録は1万試合まで）は両立する。UR-056 と UR-054 の連動は変えない。
- **システム要件（system-requirements.md）への影響**: なし。非機能の基準（コントラスト・タップ領域・保存・認可・性能）は変えず、新しい部品が満たすことを受入基準と試験で確認する。静的ホスティング・Supabase の構成・ビルドも変更しない。

## 影響を受ける設計書（後続の設計 WF・doc-sync で更新）
delta-design.md の「更新が必要な設計資料」のとおり（user-requirements.md・usecases・gui-design.md・function-spec-admin-page.md・function-spec-viewer-page.md・program-structure.md・ubiquitous-language.md・testing/manual-test-plan.md。object-design-*.md は更新しない）。

## 分析時点の注意事項
- Esc・外側タップ・フォーカスの戻り先（AC-012）は、`<dialog>`＋`showModal()` と `returnFocusKey`（`focus-memory.ts`）の仕組みを使い、差分設計で、モーダルの状態は `settingsMemberId`・`editingMemberId` から導くことにした。
- 原因調査（A）: 追加フォームの重なりと成績の見出しの重なりは実測で原因を確定。下部タブ「試合」の見切れは測定で再現せず、タブバーが本文の列より広いことを原因と推定した（確証なし。delta-design.md「原因調査（A）」）。
- 既知の別件（今回の対象外）: 運営ページで `root.addEventListener('click', onClick)` が2行並ぶ（同じ関数のためブラウザが重複を無視する。動作に影響なし）。

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612081030-admin-tabs-practice-ui/
- コミットハッシュ: e98a6dcac8adf1de6f6358a480cea8ef4c66e708（Docs: フッターのあるコミット。コードは先行の wip コミット 25463a0 で反映）
- コミットメッセージ1行目: feat: 設計書の反映と変更WFの記録（運営ページの上部タブ・練習の下部タブ化）の完了処理
- 検証結果: 関連あり。git blame（render-admin-app.ts・render-practice-round.ts・render-tab-bars.ts・handler-practice-play.ts）で、今回の変更対象の大半が wip コミット 25463a0（変更WF 202612081030 のウェーブ1〜4）に由来する。名簿・⚙・入れ替え・公開ページの練習の一部は、さらに古い変更WF 202612051511-practice-pairing（コミット d6918a4）にも由来する（補助的な起因元）。
