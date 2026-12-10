# オブジェクト設計の差分（object-design・mode: delta）

> 入力: 既存の関数仕様書 **function-spec-admin-page.md**（運営ページのプレゼンテーション層。§2.3 `renderAdminApp`、§4.1〜4.9 練習の画面、§5.1〜5.5 上部タブ・アイコン・記憶・タブ操作）と **function-spec-viewer-page.md**（閲覧ページ。§2 `parseHash`、§3 練習の表示）、program-structure.md の該当節、impact-analysis.md の影響範囲。運営ページ・閲覧ページのプレゼンテーション層は関数構成のため、既存の設計書は object-design-*.md ではなく function-spec-*.md である（シンボルを検索して確認した。object-design-admin-page-application.md・object-design-viewer-page-application.md には対象シンボルがない）。既存設計書は変更しない。影響を受けるレイヤーは **プレゼンテーション層（src/presentation/admin・src/presentation/viewer）だけ**。ドメイン層・アプリケーション層・インフラ層は変更しない（impact-analysis.md の「ドメイン層…シグネチャ変更なし」を維持）。
> プレゼンテーション層は関数部品（`render*`・`handle*`）が中心で、クラスを持たない。SOLID の観点は「単一責任（描画と操作の分離）」「依存の向き（presentation/admin → application/admin・domain のみ。eslint の import 規則どおり）」「テスト可能性（スタブなし。実ブラウザで描画し実物の DOM を検査）」で確認した。

## 1. 変更・追加するシンボルの一覧

| ファイル | シンボル | 種別 | before → after（要約） |
|---|---|---|---|
| render-admin-app.ts | `header(ctx)` | 変更 | 4段 → 3部品（チーム名・`renderModeToggle`・ログアウトアイコン） |
| render-admin-app.ts | `headerStatusText`・`showEventEntry` | 削除 | 状態表示・イベント名ボタンの判定を廃止 |
| render-admin-app.ts | `messageScreen(text, action)` | 変更 | `MessageAction` から `'events'` を外す（`'reload' \| 'none'`）。NoEvent は `'none'` |
| render-admin-app.ts | `AdminRenderContext.practiceActions` | 変更 | `{ today, onScore }` → `{ today }` |
| render-admin-app.ts | `practiceScreen(ctx)` | 変更 | `renderPractice` に `onScore`・`reducedMotion` を渡さない |
| render-admin-app.ts | `renderAdminApp(root, ctx)` | 変更 | 練習のモーダルを描いて `showModal()`。モーダルのスクロール位置を保つ。フォーカス復帰の後始末（練習でダイアログもモーダルも無いとき `returnFocusKey` を空にする） |
| render-tab-bars.ts | `renderTopTabs(mode)` | 置換 | → `renderModeToggle(mode)`（`div.mode-toggle`・`aria-pressed`） |
| render-tab-bars.ts | `PRACTICE_TAB_ITEMS` | 変更 | 4項目 → 3項目（`PRACTICE_VIEWS` の変更で自動） |
| icon-button.ts | `IconKind` | 変更 | `'gear' \| 'pencil' \| 'trash'` に `'logout'` を追加。`SHAPES` に絵を追加。`renderIconButton` に `haspopup?: 'dialog'` を追加 |
| practice-ui-state.ts | `PRACTICE_VIEWS` | 変更 | `['play','roster','settings','standings']` → `['play','roster','settings']` |
| practice-ui-state.ts | `SUSPENDED_PRACTICE_VIEWS` | 追加 | `['standings']`（一時停止中の画面。コードを残すための定義） |
| practice-ui-state.ts | `PracticeView` | 変更 | `(typeof PRACTICE_VIEWS)[number]` → `PRACTICE_VIEWS` と `SUSPENDED_PRACTICE_VIEWS` の和（`renderBody` の switch が網羅のまま） |
| practice-ui-state.ts | `PracticeModal`・`activePracticeModal(ui)` | 追加 | 開いているモーダル（種類と人）を、既存の `settingsMemberId`・`editingMemberId` から導く |
| practice-ui-state.ts | `PracticeUiState` | 変更なし | フィールドは変えない（`swapMode` は一時停止中の方式の状態として残す） |
| render-practice-modal.ts（新規） | `PRACTICE_MODAL_ID`・`renderPracticeModal(input)` | 追加 | `<dialog>` の枠と、⚙・✐の中身を作る |
| render-practice-roster.ts | `renderRoster`・`RosterRenderInput` | 変更 | `settings` を入力から外す。行の展開（`renderEditRow`・設定パネル）を廃止。追加フォームを縦並びにする |
| render-practice-roster.ts | `renderRowButtons` | 変更 | ⚙の `expanded` をやめ `haspopup: 'dialog'` を付ける。✐にも付ける |
| render-practice-roster.ts | `renderEditRow` | 削除 | モーダルの✐の中身（`render-practice-modal.ts`）へ移す |
| render-practice-member-setting.ts | `renderMemberSetting` | 変更 | 見出し `h3`（「〇〇さんの設定」）を出さない（モーダルの `h2` が見出し）。他は同じ |
| render-practice.ts | `PracticeRenderInput` | 変更 | `onScore`・`reducedMotion` を外す |
| render-practice.ts | `renderPractice`・`renderBody` | 変更 | `renderRoster` に `settings` を渡さない。`renderPlay` に `onScore`・`reducedMotion` を渡さない |
| render-practice-play.ts | `PlayRenderInput` | 変更 | `onScore`・`reducedMotion` を外す |
| render-practice-play.ts | `renderPlay` | 変更 | `renderRoundCard` に `swapMode`・`onScore`・`reducedMotion` を渡さない |
| render-practice-round.ts | `RoundCardInput` | 変更 | `swapMode`・`onScore`・`reducedMotion` を外す。`swapFirst` は残す |
| render-practice-round.ts | `renderName` | 変更 | 最新のラウンドなら常にボタン（`aria-pressed`）。それ以外は文字 |
| render-practice-round.ts | `renderMatch` | 変更 | ドラムなし。`div.practice-pairs`（ペアA・vs・ペアB）を縦並び |
| render-practice-round.ts | `renderDrum`・`renderOperations` | 変更（呼ばない） | `export` を付けて残す（未使用エラー回避）。引数は専用の型（`DrumInput`・`OperationsInput`）に切り出す |
| render-practice-round.ts | `ScoreCommit` | 変更なし | 型を残す（`commitScore` と `renderDrum` が使う） |
| handler-practice-play.ts | `pickSwap(ctx, id)` | 変更 | `swapMode` の前提をやめる（1回目＝選択、同じ名前＝解除、別の名前＝入れ替え） |
| handler-practice-play.ts | `startSwap`・`cancelSwap`・`redoRound`・`commitScore` | 変更なし | 画面の入口を外し、関数は残す |
| handler-practice-settings.ts | `openMemberSettings` | 変更 | トグルをやめ、開く。もう一方のモーダルの状態を捨て、フォーカス復帰先を記録。`closeMemberSettings(ctx)` を追加 |
| handler-practice-roster.ts | `startEditMember` | 変更 | もう一方のモーダルの状態を捨て、フォーカス復帰先を記録 |
| handler-practice-roster.ts | `saveMember` | 変更なし | 成功で閉じる（`clearEditing`）。失敗は入力欄の下に出し開いたまま |
| handler-practice-roster.ts | `cancelEditMember` | 変更なし | 閉じる操作から呼ぶ（入力を破棄） |
| handler-practice-modal.ts（新規） | `closePracticeModal(ctx)` | 追加 | 開いているモーダルを閉じる（✐は破棄、⚙は設定が残る） |
| handler-practice.ts | `dispatchRoster`・`dispatchPlay`・`dispatchPracticeAction` | 変更 | `practice-redo`・`practice-swap-start`・`practice-swap-cancel`・`practice-member-edit-cancel` の振り分けを外す。`practice-modal-close` を追加。`practice-view` で選択状態を解除 |
| handlers.ts | `onCancel`・`onClick`・`refresh` | 変更 | Esc と外側タップで練習用モーダルを閉じる。練習以外の画面・試合以外の下部画面では `swapFirst` を解除 |
| handler-tabs.ts | `EVENTS_HASH` と `switchTab` の分岐 | 削除 | イベント管理から戻る分岐を外す |
| routing.ts | `ROUTE_OF_HASH`・`parseAdminHash`・`isKnownAdminHash` | 変更 | `#/events` を既知のハッシュから外す。`AdminRoute` の `'events'` は残す |
| main.ts | `practiceActions`・`commitScore` の import | 変更 | `onScore` の注入と `commitScore` の import を外す |
| screen-memory.ts | `rememberedPracticeView` | 変更なし（コメントのみ） | 「許可リスト（3画面）」に更新 |
| viewer/render-practice-today.ts | `matchRow`・`roundTable`・`selfCard` | 変更 | 結果の列・「結果」の行を外す |
| viewer/render-practice.ts | `renderPracticeMain(model, route)` | 変更 | → `renderPracticeMain(model)`（`route` を外す）。`viewToggle`・`renderTotal` に `export` を付けて残す |
| viewer/routing.ts | `parseHash` | 変更 | 練習は常に `today` |

## 2. 新規: render-practice-modal.ts

- 役割（具体）: 入力＝名簿・人ごとの設定の本・練習の画面の状態。出力＝開いているモーダルの `<dialog>`（開いていなければ null）。責務外＝`showModal()` の呼び出し（`renderAdminApp` が行う）・状態の更新（ハンドラが行う）・保存。
- `export const PRACTICE_MODAL_ID = 'practice-modal'`
- `export interface PracticeModalInput { readonly roster: PracticeRoster; readonly settings: MemberSettingsBook; readonly ui: PracticeUiState }`
- `export function renderPracticeModal(input: PracticeModalInput): HTMLDialogElement | null`
  - 事前条件: なし。`activePracticeModal(ui)` が null、または対象の人が名簿にいないときは null を返す（古い状態が残っても描かない）。
  - 処理: 見出し（`h2#practice-modal-title`）・中身（⚙は `renderMemberSetting`、✐は入力欄・性別ボタン・保存・失敗理由）・フッター（閉じる）を組む。`role="dialog"`・`aria-modal="true"`・`aria-labelledby`・`data-modal-kind` を付ける。名前は `textContent` で入れる。
  - 事後条件: 返す要素は DOM に挿入されていない。同じ入力から同じ構造を返す（副作用なし）。
  - ✐の中身: 入力欄 `id="practice-edit-name"`（`autofocus`）、`data-input="practice-edit-name"`、`maxlength=20`。性別は `renderGenderButtons(ui.editGenderInput, 'edit')`。失敗理由は `renderError`（`practice-edit-error`）。フォームは `data-form="practice-member-edit"`（Enter で保存）。
- テスト観点: ⚙・✐それぞれの構造・見出し・属性（AC-011）、閉じるボタンの寸法（AC-013）、幅 320px での収まりと中身だけのスクロール（AC-014）、白背景とコントラスト（AC-016）、名簿にいない人は null。

## 3. 新規: handler-practice-modal.ts

- `export function closePracticeModal(ctx: ActionContext): void`
  - 処理: ✐が開いていれば `cancelEditMember(ctx)`（入力を破棄して再描画）。⚙が開いていれば `closeMemberSettings(ctx)`。どちらも開いていなければ何もしない。
  - 事後条件: `ui.practice.settingsMemberId`・`editingMemberId` が null。`ui.returnFocusKey` は開いたときに記録した値のまま（再描画後に開いた⚙・✐へフォーカスが戻る。`renderAdminApp` が1回使って空にする）。
- テスト観点: 閉じる各経路（閉じるボタン・Esc・外側タップ）で状態とフォーカスが同じ結果になる（AC-012・013・015）。

## 4. 変更: 状態とハンドラの規則

- **モーダルの状態**: `activePracticeModal(ui)` は `settingsMemberId`（⚙）→`editingMemberId`（✐）の順に調べる。ハンドラが「片方を開くときはもう片方を捨てる」ことで、同時に1つだけを保つ（AC-011）。
- **`openMemberSettings(ctx, id)`**: before＝同じ人を2回押すと閉じる（トグル）。after＝常に開く。`editingMemberId`・編集入力・`editError` を捨て、`settingsError` を null、`ui.returnFocusKey = '#practice-member-gear-<id>'`。名簿にいない人は無視（今のまま）。
- **`startEditMember(ctx, id)`**: after＝`settingsMemberId`・`settingsError` を捨て、`ui.returnFocusKey = '#practice-member-edit-<id>'` を加える。
- **`pickSwap(ctx, id)`**: before＝`swapMode` が false なら何もしない。after＝`swapMode` を見ない。`swapFirst === null` なら選ぶ。同じなら解除。別なら `swapInLatestRound` を保存の経路（`saveRound`）で適用し、成否にかかわらず `swapFirst = null`。失敗は `roundError` に入れ、既存の表示に出す。
- **選択の解除**: `startRound` の成功（既存の `reflectRoundResult`）・`practice-view`・`refresh()`（route が練習以外、または下部画面が試合以外）。ページの再読み込みは状態そのものが消える。
- **既存の保存の経路は変えない**: `workspace.apply`・`PracticeRecord.swapInLatestRound`・`PracticeRecord.toMatches`（結果を `none()` に戻す規則）・`sync` は一切変えない（AC-039・042）。

## 5. SOLID・テスタビリティの確認
- S: 描画（render-*）・状態（practice-ui-state）・操作（handler-*）の分離を保つ。モーダルは描画と操作を別ファイルにした。
- O: 新しい種類のモーダルは `renderPracticeModal` の分岐と `activePracticeModal` に足す。既存の DLG-1〜10（`render-dialog.ts`）の分岐は増やさない（approach.md の OCP 検討どおり）。
- D: ハンドラは `ActionContext` を受ける（具象の DOM に依存しない）。描画は DOM を作るだけ。
- テスタビリティ: スタブ・ダミーなし。実ブラウザ（vitest browser）で `renderAdminApp` を実物の CSS で描く試験と、`createServiceKit` の実部品の試験を使う（既存の流儀）。

## 6. 関数仕様（新規・変更の主要関数。関数名・引数・戻り値・副作用・例外・依存・テスト観点）

既存の function-spec-admin-page.md の書式（純粋／DOM生成／状態変更の区別）に合わせる。例外は、想定した失敗を値（`PracticeApplyResult` など）で返す既存の流儀に従い、DOM 関数と状態関数は例外を投げない（`MemberId.of` が `DomainValidationError` を投げる箇所は呼び出し側 `memberIdOf` が null にして無視する。変更なし）。

| 関数 | 引数 | 戻り値 | 副作用 | 例外 | 依存 | テスト観点 |
|---|---|---|---|---|---|---|
| `renderModeToggle`（render-tab-bars.ts） | `mode: DisplayMode` | `HTMLElement`（`div.mode-toggle`） | なし（DOM を作るだけ。純粋に近い） | なし | `h`（dom.ts）・`DisplayMode` | 2つのボタン・文言・`aria-pressed`・`data-action`・`data-mode`・未確定でどちらも false・各48px以上（AC-045・046） |
| `activePracticeModal`（practice-ui-state.ts） | `ui: Pick<PracticeUiState, 'settingsMemberId' \| 'editingMemberId'>` | `PracticeModal \| null` | なし（純粋関数） | なし | `PracticeUiState` の型のみ | ⚙のみ・✐のみ・両方 null・両方あるとき⚙が優先（AC-011） |
| `renderPracticeModal`（render-practice-modal.ts） | `input: PracticeModalInput`（名簿・人ごとの設定の本・画面の状態） | `HTMLDialogElement \| null` | なし（DOM を作るだけ。挿入しない） | なし（名簿にいない人は null を返す） | `h`・`renderMemberSetting`・`renderGenderButtons`・`messageOfPracticeError`・`activePracticeModal` | 属性（`role`・`aria-modal`・`aria-labelledby`）・見出し・閉じるボタン・⚙／✐の中身・名簿にいない人は null（AC-007〜016） |
| `closePracticeModal`（handler-practice-modal.ts） | `ctx: ActionContext` | `void` | `ui.practice` の状態を更新して再描画する（`rerender`） | なし | `activePracticeModal`・`cancelEditMember`・`closeMemberSettings` | ✐を破棄／⚙の設定が残る／開いていなければ何もしない／再描画の回数（AC-013・015） |
| `closeMemberSettings`（handler-practice-settings.ts） | `ctx: ActionContext` | `void` | `settingsMemberId`・`settingsError` を null にして再描画 | なし | `ActionContext` | 閉じたあと状態が null、再描画が1回 |
| `openMemberSettings`（変更） | `ctx`・`id: MemberId` | `void` | `settingsMemberId` を設定・✐の状態を破棄・`returnFocusKey` を記録・再描画 | なし（名簿にいない人は無視） | `ActionContext`・`MemberId` | 開く（トグルしない）・✐を捨てる・復帰先の記録（AC-011・012） |
| `startEditMember`（変更） | `ctx`・`id: MemberId` | `void` | 名前・性別を入力欄の値に入れ、`editingMemberId` を設定・⚙の状態を破棄・`returnFocusKey` を記録・再描画 | なし（名簿にいない人は無視） | `ActionContext`・`MemberId` | 同上 |
| `pickSwap`（変更） | `ctx`・`id: MemberId` | `void` | `swapFirst`・`roundError` を更新。別の名前のときは `workspace.apply`（`swapInLatestRound`→`saveRound`）で保存して再描画 | なし（失敗は `roundError` に入れる。保存の拒否は既存の保存状態の表示） | `PracticeRecord.swapInLatestRound`・`PracticeRecordWorkspace.apply`・`MemberId.of` | 選択・解除・入れ替え・別コート・休み・同じペア・保存の失敗で解除・最新でないラウンドは対象外（AC-033〜037・039） |
| `renderName`（変更・render-practice-round.ts） | `input: RoundCardInput`・`id: MemberId` | `HTMLElement`（最新はボタン、それ以外は span） | なし | なし | `h`・`displayName` | 最新だけボタン・`aria-pressed`・id・`data-action`・名前は `textContent`（AC-033・036） |
| `renderAdminApp`（変更） | `root`・`ctx` | `void` | `root` を描き直す・練習のモーダルを `showModal()`・スクロール位置とフォーカスの復元・`returnFocusKey` を1回で空にする | 描画中の例外は握ってログに残し、全画面のエラー表示で代替（既存） | `renderPracticeModal`・`captureFocus`・`restoreFocus`・`renderDialog` | モーダルの描画と `showModal`・描き直しでスクロール位置が保たれる・フォーカスが開いた⚙／✐へ戻る・DLG-10 は変わらない（AC-012・014） |
| `parseAdminHash`（変更） | `hash`・`isLoggedIn`・`mode`・`matchScreen` | `AdminRoute` | なし（純粋関数） | なし | `ROUTE_OF_HASH`・`isKnownAdminHash` | `#/events` が練習・交流戦・未確定のいずれでもイベント管理を返さない（AC-053） |
| `parseHash`（viewer・変更） | `hash`・`family` | `ViewerRoute` | なし（純粋関数） | なし | なし | 練習で `#/total` も `today`（AC-063） |

純粋関数は `renderModeToggle` を除く `activePracticeModal`・`parseAdminHash`・`parseHash`。DOM を作る関数は実ブラウザで検査し、状態関数は `ActionContext` の実物（`admin-handler-kit.ts` の実サービス）で検査する。

## 7. 技術的実装情報（ブラウザ標準 API。外部サービスとの連携ではないが、実装の根拠として記載）

- 技術調査結果: 練習用モーダルは、既存の確認ダイアログ（`render-dialog.ts`・`renderAdminApp`）と同じ作法で、`<dialog>` 要素を作り `showModal()` で開く。`showModal()` は、ダイアログの外側を操作不能にし（背景の部品はフォーカスも受けない）、`autofocus` を持つ要素・なければ最初のフォーカス可能な要素にフォーカスを移し、Esc キーで `cancel` イベントを発生させる。暗い背景（`::backdrop`）へのクリックは、dialog 要素自身を target とする `click` になる（dialog の余白を 0 にすれば、内側のクリックと区別できる）。`<dialog>` は `role="dialog"` を暗黙に持ち、`aria-modal` は属性としても明示する（AC-011）。再描画のたびに新しい `<dialog>` を作って `showModal()` する運用は既存の確認ダイアログと同じ（開いている間に再描画しても、スクロール位置とフォーカスだけを引き継ぐ）。
- 参考ドキュメント:
  - https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog
  - https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal
  - https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/cancel_event
  - https://developer.mozilla.org/en-US/docs/Web/CSS/::backdrop
- 確認方法: 上記の挙動（フォーカスの閉じ込め・Esc の `cancel`・背景クリックの target）は、実ブラウザ（Chrome）の試験で確かめる（delta-design-tests.md T-1 の AC-011〜013）。
