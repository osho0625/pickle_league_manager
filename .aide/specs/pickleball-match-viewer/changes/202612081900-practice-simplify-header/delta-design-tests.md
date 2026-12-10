# 差分設計: 試験の更新・追加（受入基準との対応）

> メインファイル: [delta-design.md](./delta-design.md) より分割。試験は実ブラウザ（`vitest --project browser`）と単体（`--project unit`）。スタブ・ダミーは使わず、`renderAdminApp`・`createServiceKit` の実物を使う既存の流儀に従う。更新は「画面の構成が変わる箇所」だけ。成績・結果入力・ドラムロール・イベント管理の部品そのものの試験は削除しない（AC-019・026・056）。

## T-1: 受入基準と試験の対応

| 受入基準 | 検証する試験（ファイル: 内容） | 新規／更新 |
|---|---|---|
| AC-001・002 | admin-layout.browser.test.ts: 追加フォームを幅 1024px・360px・320px で描き、入力欄・性別ボタン3つ・追加ボタンの矩形が互いに交わらず、隣り合う部品の境界の間が 8px 以上、入力欄・性別ボタン・追加ボタンが 48px 以上 | 新規（`describe('追加フォーム')`）。ビューポートは `page.viewport` で設定 |
| AC-003・005 | admin-layout.browser.test.ts: 練習の下部タブバー3項目が列（最大 720px）の中に左から順に並び、`elementFromPoint` で各項目の中心が自分自身（前面）になる。内容の末尾が下部タブバーの上端より上までスクロールできる | 更新（既存の「4項目」を3項目へ）＋新規 |
| AC-004 | admin-layout.browser.test.ts: 試合・名簿・対戦設定の各画面で、見出し（`h3`・ラベル）の下端が直下の要素の上端以下。成績の表は `caption` の高さが 0 でないこと（C-3） | 新規 |
| AC-006 | render-practice-roster.browser.test.ts・handler-practice-roster.browser.test.ts: 追加・CSV 取込・入力規則は変わらない | 既存を維持（⚙・✐の行の展開の試験だけを更新） |
| AC-007〜010 | render-practice-roster.browser.test.ts（行の下に展開がない・行の高さが変わらない）、render-practice-modal.browser.test.ts（⚙・✐の中身の項目）、handler-practice-roster.browser.test.ts・handler-practice-settings.browser 相当（`handler-practice.browser.test.ts`）の規則 | 更新＋新規 |
| AC-011〜013 | render-practice-modal.browser.test.ts（`role`・`aria-modal`・`aria-labelledby`・見出しに名前・閉じるボタン 48px）、handler-practice-modal.browser.test.ts（開いたとき最初の部品へフォーカス・背景が操作不能・閉じたとき⚙／✐へフォーカス・Esc・外側タップ・同時に1つ） | 新規 |
| AC-014・016 | render-practice-modal.browser.test.ts: 幅 320px で画面内に収まり、長い中身で中だけスクロールし横スクロールが出ない。白背景。contrast.test.ts にモーダルの文字・操作部品の組み合わせを追加 | 新規＋更新 |
| AC-015 | handler-practice-roster.browser.test.ts・handler-practice-modal.browser.test.ts: ✐の入力途中で閉じる3経路とも名前・性別が変わらない。⚙は閉じても設定が残り、矛盾する指定は理由が出る | 更新＋新規 |
| AC-017・018・020・021 | render-tab-bars.browser.test.ts（3項目・並び・`role`・`aria-selected`・高さ）、screen-memory.browser.test.ts（記憶が `standings` のとき `play`）、routing.test.ts（`#/events` を含む未知のハッシュ）、admin-layout.browser.test.ts（320px で3項目が欠けない） | 更新 |
| AC-019 | tests/ 全体: 成績・結果入力・ドラムロール・イベント管理の試験が残り成功する（削除しない）。成績画面を開く操作が前提の試験だけを更新する（practice-screens.browser.test.ts の成績の節は `renderStandings` を直接描く形にする） | 更新 |
| AC-022〜025・027・028 | render-practice-round.browser.test.ts（組み合わせだけ・ドラムロール・結果の文字がない）、practice-flow.browser.test.ts（組み合わせが作られ、結果を入力する手段がない）、handler-practice-play.browser.test.ts（`commitScore` は関数として残り動く）、tests/domain/practice/*（変更なし。組み合わせが結果に依存しない回帰） | 更新 |
| AC-026 | `commitScore`・`createDrumRoll`・`renderStandings` の既存試験が成功し続ける | 維持 |
| AC-029 | handler-practice-play.browser.test.ts・render-practice.browser.test.ts: 「次の試合を組む」・コート数・ラウンド番号・ラウンド表示は変わらない | 維持 |
| AC-030〜032 | render-practice-round.browser.test.ts・handler-practice.browser.test.ts: 「作り直し」「入れ替え」「取消」のボタンがない。`practice-redo`・`practice-swap-start`・`practice-swap-cancel` を送っても状態が変わらない | 更新 |
| AC-033〜037・039・040・042・064 | render-practice-round.browser.test.ts（最新のラウンドだけ名前がボタン・`aria-pressed`・記号）、handler-practice-play.browser.test.ts（1回目で選択・同じ名前で解除・別の名前で入れ替え・別コート・休みの人・同じペアの相手・最新でないラウンドは選べない・保存失敗で解除・結果が「結果なし」に戻る・取り消しの操作がない）、handlers.browser.test.ts（画面移動・再読み込み相当・新ラウンドで解除） | 更新＋新規 |
| AC-038 | handler-practice-play.browser.test.ts: 禁止設定・固定ペアに反する入れ替えも警告なしで受け付ける | 新規（既存の規則の確認） |
| AC-041 | admin-layout.browser.test.ts: 幅 320px・名前 20文字で、名前ボタンの高さ 48px 以上・折り返し2行まで・横スクロールなし | 新規（旧「結果入力の1行」の試験を置き換え） |
| AC-043〜050 | render-admin-app.browser.test.ts（ヘッダーが3部品だけ・順序・文言・切替の `aria-pressed`・ログアウトの `aria-label`・イベント名ボタンと状態表示がない）、admin-layout.browser.test.ts（高さ 64px 以下を 1024px・360px・320px で・1行・重ならない・チーム名の省略と `title`・各 48px 以上）、render-tab-bars.browser.test.ts（`renderModeToggle`）、handler-tabs.browser.test.ts（切替の動作・DLG-8・通信失敗でも切替・ログアウトの DLG-10）、handlers.integration.browser.test.ts（`.top-tab` → `.mode-toggle-option`） | 更新 |
| AC-051〜057 | render-admin-app.browser.test.ts（イベント名ボタン・状態表示・「イベント管理へ」がない）、routing.test.ts（`#/events` を開かない）、render-events.browser.test.ts（残す）、交流戦の下部タブの試験（変更なし）、公開ページの試験（変更なし） | 更新＋維持 |
| AC-058〜062 | 既存の試験（保存状態の表示・ログイン・ログアウト・交流戦の各画面）が成功し続ける。all-screens-theme.browser.test.ts（白背景・コントラスト。`.top-tab` → `.mode-toggle-option`、モーダルを追加） | 更新 |
| AC-063 | render-practice-no-result.browser.test.ts（新規。結果の列・「結果」の行・切替・通算成績がない）、render-practice-today.browser.test.ts・render-app.browser.test.ts・routing.test.ts（viewer）・handlers.browser.test.ts（viewer）の更新。render-practice-standings.browser.test.ts・practice-view-text.test.ts は維持 | 新規＋更新 |

## T-2: 更新が必要な既存試験の一覧（シグネチャ・構造の変更に伴うもの）

| 試験ファイル | 更新内容 |
|---|---|
| tests/presentation/admin/admin-layout.browser.test.ts | 上部タブの節をヘッダーの節に置き換え。下部タブ4項目→3項目。結果入力の1行の節（`mountScoreRow`）を名前ボタンの節に置き換え。名簿の行の節は維持。削除したスタイルの節（`.header-button` の存在確認）を更新 |
| tests/presentation/admin/render-admin-app.browser.test.ts | ヘッダー・ステータス行・イベント名ボタン・NoEvent のリンク・上部タブの試験を更新（101 か所中の該当部分） |
| tests/presentation/admin/render-tab-bars.browser.test.ts | `renderTopTabs` → `renderModeToggle`、`PRACTICE_TAB_ITEMS` 3項目 |
| tests/presentation/admin/render-practice-round.browser.test.ts | `RoundCardInput` の型（`swapMode`・`onScore`・`reducedMotion` を外す）。ドラム・結果・作り直し・入れ替えの試験を、組み合わせだけ・名前のタップの試験に置き換え（`renderDrum`・`renderOperations` を直接呼ぶ短い試験は残す） |
| tests/presentation/admin/render-practice.browser.test.ts・practice-screens.browser.test.ts・practice-flow.browser.test.ts | `onScore`・`reducedMotion`・`settings` の入力の削除。成績の画面は、下部タブ（`#practice-tab-standings`）を押す代わりに `ui.practice.view = 'standings'` を直接設定して描く（`PracticeView` は `standings` を含むため型検査を通る。practice-flow の `press(… '#practice-tab-standings')` は削除）。結果入力（`commitScore` の直接呼び出し）は関数の試験として残す |
| tests/presentation/admin/handler-practice.browser.test.ts | `syncStandingsRefresh`（D-026）の試験は `kit.ui.practice.view = 'standings'` を直接設定しているため変更不要（コードを残す方針の確認になる）。`practice-view` で `standings` を指定しても無視されることを1件追加。`practice-settings-open` のトグルの試験（5か所）をモーダルを開く試験に更新 |
| tests/presentation/admin/render-practice-roster.browser.test.ts・render-practice-member-setting.browser.test.ts | 行の展開・修正行の試験をモーダルへ。`renderMemberSetting` の見出しなし |
| tests/presentation/admin/handler-practice*.browser.test.ts | `pickSwap`（`swapMode` なし）、`practice-*` の振り分け、`openMemberSettings` のトグル廃止、`closePracticeModal` |
| tests/presentation/admin/handlers.browser.test.ts・handlers.integration.browser.test.ts・handler-tabs.browser.test.ts・handler-dispatch.browser.test.ts | `.event-button`・`.top-tab`・`#/events` の分岐、Esc・外側タップ。handlers.integration のイベント管理の3試験（新規作成・現在イベントの切替・過去イベントの閲覧）は、入口の画面が無くなるため、削除せず handler-actions の関数（`openCreateEventDialog`→`createEvent`、`askMakeCurrent`→`makeCurrent`、`reviewEvent`→`close-review`）を ActionContext 経由で直接呼ぶ形へ置き換える（ハッシュ移動・DOM クリックは使わない。試験後に現在イベントを元へ戻す。AC-019・056） |
| tests/presentation/admin/practice-ui-state.test.ts・screen-memory.browser.test.ts・routing.test.ts・icon-button.browser.test.ts | `PRACTICE_VIEWS` 3値・`activePracticeModal`、記憶が `standings`、`#/events`、`logout` アイコン |
| tests/presentation/styles/contrast.test.ts・all-screens-theme.browser.test.ts | `top-tab` → `mode-toggle-option`、モーダルの組み合わせを追加 |
| tests/presentation/viewer/render-practice-today.browser.test.ts・render-app.browser.test.ts・routing.test.ts・handlers.browser.test.ts・handlers.integration.browser.test.ts | 結果列・「結果」の行・切替・`#/total` の期待を新しい仕様へ |
| tests/support/practice-view-fixture.ts・admin-handler-kit.ts・practice-services-kit.ts | 結果入力・成績画面を前提にした部分があれば確認（なければ変更なし） |

## T-3: 変更不要の試験（回帰に使う）
tests/domain/practice/*・tests/application/admin/practice/*・tests/infrastructure/*・`drum-roll-model.test.ts`・`drum-roll.browser.test.ts`・`render-practice-standings.browser.test.ts`（運営・公開とも）・`render-events.browser.test.ts`・`handler-actions.browser.test.ts`（イベント管理の操作）・`practice-view-text.test.ts`。リグレッションテスト（Step11）で全実行する。
