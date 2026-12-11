# 差分設計: ヘッダー・上部タブの置き換え・イベント管理の入口の廃止（REQ-C-007・008）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象: `render-admin-app.ts`・`render-tab-bars.ts`・`icon-button.ts`・`routing.ts`・`handler-tabs.ts`・`main.ts`・`screen-memory.ts`（コメントのみ）。スタイルは [delta-design-css-layout.md](./delta-design-css-layout.md) の C-4。

## H-1: render-admin-app.ts の `header(ctx)`

### before
```
header(ctx): <header class="admin-header">
  [div.team-name（teamName があるとき）]
  div.row: [a.event-button（mode==='match' のとき。#/events）] button「ログアウト」(.btn.secondary.header-button, data-action="logout")
  div.status-row（role=status。「現在ラウンド: …・試合表更新 …」）
  renderTopTabs(mode)
```
補助: `headerStatusText(snapshot)`・`showEventEntry(ctx)`。

### after
```
header(ctx): <header class="admin-header">
  [div.team-name（teamName が空でないとき。text=teamName, title=teamName, aria-label=teamName）]
  renderModeToggle(ctx.mode ?? 'unselected')
  renderIconButton({ icon: 'logout', label: 'ログアウト', id: 'admin-logout', action: 'logout', data: {} })  → class に header-logout を足す
```
- `header-logout` の付け方: `renderIconButton` の戻りの要素に `classList.add('header-logout')`（`renderIconButton` のシグネチャは変えない。`haspopup` の追加は H-3）。
- `headerStatusText`・`showEventEntry` は削除する。`formatClock` の import も削除する。`EventSnapshot`・`RoundNumber` は他の関数が使うため import を残す。

### 変更理由
REQ-C-007（AC-043〜050）・REQ-C-008（AC-051・052）。3部品だけ・1段・64px 以下。

## H-2: render-admin-app.ts の `messageScreen`・NoEvent・`AdminRenderContext`

### before
- `type MessageAction = 'events' | 'reload' | 'none'`。NoEvent は「現在のイベントがありません。イベント管理から新規作成してください」＋リンク「イベント管理へ」（`showEventEntry` のとき）。
- `AdminRenderContext.practiceActions?: { today: string; onScore: ScoreCommit }`。

### after
- `type MessageAction = 'reload' | 'none'`。NoEvent は「現在のイベントがありません」を `'none'` で出す（リンクなし。AC-053）。
- `AdminRenderContext.practiceActions?: { readonly today: string }`。`ScoreCommit` の import を削除する。
- `body()` の `ctx.route === 'events'` の分岐は残す（イベント管理の描画コードを残す方針。到達しない）。

### 変更理由
AC-053（イベント管理への手段を設けない）。AC-026・056（コードは残す）。

## H-3: render-admin-app.ts の `practiceScreen`・`renderAdminApp`

### before
- `practiceScreen(ctx)`: `renderPractice({ model, ui, today, onScore, reducedMotion: window.matchMedia(...).matches })`。
- `renderAdminApp`: 練習では `ui.dialog.kind === 'DLG-10'` のときだけ確認ダイアログを描く。`restoreFocus(root, previous, ctx.ui.returnFocusKey, ctx.ui.dialog !== null)`。

### after
- `practiceScreen(ctx)`: `renderPractice({ model, ui, today })`（`window.matchMedia` を呼ばない）。
- `renderAdminApp`（練習の画面のときだけ追加する処理）:
  1. 描き直す前に、`.practice-modal-body` のスクロール位置（`scrollTop`）を覚える（なければ 0）。
  2. 本文を描いたあと、`renderPracticeModal({ roster, settings, ui })`（`ctx.practice.record` から）が dialog を返したら `root.append(dialog)`、`dialog.showModal()`、覚えたスクロール位置を戻す（`.practice-modal-body` の `scrollTop`）。
  3. `restoreFocus` の第4引数（ダイアログが開いているか）は `ctx.ui.dialog !== null || モーダルを描いたか`。
  4. `restoreFocus` のあと、練習の画面で、確認ダイアログもモーダルも開いていなければ `ctx.ui.returnFocusKey = null` にする（フォーカスの復帰を1回で使い切り、あとの描き直しで⚙・✐へ勝手に戻さない）。
- `DLG-10` の描画の条件は変えない。モーダルと DLG-10 は同時に開かない（モーダルの背景は操作できず、ログアウトのボタンも押せない）。

### 変更理由
AC-011〜013（モーダルの描画・フォーカス復帰）。描き直しのたびに `<dialog>` が作り直されるため、スクロール位置を引き継ぐ（AC-014 の「中だけスクロール」が描き直しで先頭に戻らないようにする）。フォーカスの1回復帰は、`returnFocusKey` が残り続けると、何もフォーカスされていない描き直しで⚙へフォーカスが移ってしまうため。

## H-4: render-tab-bars.ts

### before
- `TOP_TAB_MODES`、`renderTopTabs(mode)`: `nav.top-tabs[role=tablist]` の中に `button.top-tab[role=tab][aria-selected][data-action=switch-tab][data-mode]` を2つ。
- `PRACTICE_TAB_LABELS: Record<PracticeView, …>`（4項目）、`PRACTICE_TAB_ITEMS = PRACTICE_VIEWS.map(…)`（4項目）。

### after
- `renderModeToggle(mode: DisplayMode): HTMLElement`（2つのボタンは、非公開の定数 `MODE_TOGGLE_OPTIONS`〔`{ mode: 'practice', text: '練習' }`・`{ mode: 'match', text: '交流戦' }`〕から `map` で作る）: `div.mode-toggle[role=group][aria-label="表示の切替"]` の中に `button.mode-toggle-option[type=button][aria-pressed][data-action=switch-tab][data-mode]` を2つ（練習・交流戦）。`mode` が `unselected` のときはどちらも `aria-pressed="false"`。`renderTopTabs`・`TOP_TAB_MODES` は削除する。
- `PRACTICE_TAB_LABELS` は `Record<PracticeView, …>` のまま（`standings` の項目も残す。一時停止中の画面の再表示に備える）。`PRACTICE_TAB_ITEMS` は `PRACTICE_VIEWS`（3つ）から作るため3項目になる（コード変更なし。JSDoc の「4項目」を「3項目」に直す）。
- `MATCH_TAB_ITEMS`・`renderBottomTabBar` は変更なし。

### 変更理由
REQ-C-007（AC-045・050）・REQ-C-003（AC-017）。属性 `aria-pressed`: 「どちらか1つが押されている」状態を持つ2択のボタン群で、`role="tab"` は tabpanel との対を要求するが、切替の本文はヘッダーの外にあるため。`data-action="switch-tab"`・`data-mode` は変えないので `handler-dispatch.ts`・`handler-tabs.ts` の `switchTab` は変更不要（AC-046）。

## H-5: icon-button.ts

### before
- `IconKind = 'gear' | 'pencil' | 'trash'`。`renderIconButton(options)` の options: `icon, label, id, action, data, expanded?`。

### after
- `IconKind = 'gear' | 'pencil' | 'trash' | 'logout'`。`SHAPES.logout` = 扉（`path d="M9 4H5v16h4"`）と矢印（`path d="M16 8l4 4-4 4"`・`line x1=10 y1=12 x2=20 y2=12`）。24×24 の線の絵（既存と同じ描き方）。
- options に `haspopup?: 'dialog'` を追加し、指定時だけ `aria-haspopup="dialog"` を付ける。`expanded` は残す（互換）。

### 変更理由
AC-047（ログアウトはアイコンボタン）。AC-007・008（⚙・✐がモーダルを開くことを支援技術に伝える）。

## H-6: routing.ts・handler-tabs.ts・main.ts

### before
- `ROUTE_OF_HASH` に `'#/events': 'events'`。`parseAdminHash` は交流戦で `#/events` ならイベント管理の画面。`switchTab` は同じタブの再押しで、交流戦のとき `location.hash === '#/events'` なら記憶した画面へ戻る。
- `main.ts`: `practiceActions: { today, onScore }`、`commitScore` を import。

### after
- `ROUTE_OF_HASH` から `'#/events'` を外す。`AdminRoute` の `'events'`・`hashOfRoute` は残す。`parseAdminHash` の規則4は「5タブのどれかならその画面。それ以外（`#/practice`・空・不明・旧 `#/events` を含む）は `matchScreen`」。`isKnownAdminHash('#/events')` は false になる。
- `switchTab`: 同じタブの再押しは何もしない（`EVENTS_HASH`・戻りの分岐を削除）。
- `main.ts`: `practiceActions: { today: practiceWorkspace.today().value }`。`commitScore` の import を削除。
- `screen-memory.ts`: コードは変更しない。JSDoc の「許可リスト（4画面）」を「許可リスト（3画面）」に直す。

### 変更理由
AC-053（`#/events` の直接指定でも開かない）。AC-020（記憶が「成績」の端末は既定の「試合」。`rememberedPracticeView` は許可リスト外を既定にする既存の動作で満たす）。
