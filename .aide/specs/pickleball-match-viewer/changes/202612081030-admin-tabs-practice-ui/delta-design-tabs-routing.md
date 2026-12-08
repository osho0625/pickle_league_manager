# 差分設計: 上部タブ・ルーティング・モード・下部画面の記憶

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割。対応要求: REQ-C-001〜004（AC-001〜019・AC-075〜077）。型・シグネチャの詳細は delta-object-design.md（O-1〜O-4）、画面の仕様は delta-gui-design.md（G-1〜G-3）。

## 新規

| ファイル | 内容 | 設計の参照先 |
|---|---|---|
| `src/application/admin/ports/bottom-screen-memory.ts` | ポート `BottomScreenMemory`・`MemoryTab` | delta-object-design.md O-1 |
| `src/infrastructure/admin/local-storage-bottom-screen-memory.ts` | `LocalStorageBottomScreenMemory` | O-2 |
| `src/presentation/admin/screen-memory.ts` | `rememberedMatchScreen`・`rememberedPracticeView`・`rememberScreens` | O-4-1 |
| `src/presentation/admin/render-tab-bars.ts` | `renderTopTabs`・`renderBottomTabBar`・`MATCH_TAB_ITEMS`・`PRACTICE_TAB_ITEMS` | O-4-2 |
| `src/presentation/admin/handler-tabs.ts` | `switchTab`・`entryHash`・`retryModeSync`・`reportModeOutcome` | O-4-6 |

### 新規の補足（実装者が迷う点）
- `MATCH_TAB_ITEMS`: `ADMIN_TAB_ROUTES` を `map` し、各画面の `{ icon, text }` は `Record<MatchScreenRoute, …>` から引く。値は `progress`（▶・進行）・`edit`（✎・編集）・`import`（⇪・取込）・`settings`（⚙・設定）・`share`（▣・共有）で、現在の `render-admin-app.ts` の `TAB_LABELS` の値をそのまま移す（見た目・並びは不変。AC-025）。各要素は `{ id, icon, text, kind: 'link', href: '#/<id>' }`。
- `PRACTICE_TAB_ITEMS`: `PRACTICE_VIEWS`（practice-ui-state.ts。並びの唯一の定義）を `map` し、各画面の `{ icon, text }` は `Record<PracticeView, …>` から引く。値は `play`（▶・試合）・`roster`（☰・名簿）・`settings`（⇄・対戦設定）・`standings`（★・成績）。各要素は `{ id, icon, text, kind: 'action', action: 'practice-view', data: { 'data-view': id }, domId: 'practice-tab-<id>', controls: 'practice-panel' }`。並びが `PRACTICE_VIEWS` と一致することを試験で確認する。
- `renderBottomTabBar(items, currentId, ariaLabel)`: 交流戦は `ariaLabel='運営メニュー'`、練習は `'練習メニュー'`。`currentId` が一覧にない（例: 交流戦のイベント管理 `events`）ときは、どの項目も `.on` にしない（現在の `tabBar` と同じ）。

## 変更 1: `src/presentation/admin/routing.ts`

### before
`AdminRoute` に `'mode'`。`RouteEntry`。`parseAdminHash(hash, isLoggedIn, entry, mode)`（FreshLogin または未選択の空・不明ハッシュは `'mode'`）。`ROUTE_OF_HASH` に `'#/mode'`。

### after
delta-object-design.md O-4-7 のとおり（`'mode'`・`RouteEntry`・`#/mode` を削除、`parseAdminHash(hash, isLoggedIn, mode, matchScreen='progress')`、`MatchScreenRoute`・`hashOfRoute`・`isKnownAdminHash` を追加）。`hashOfRoute(route)`: `login` は `'#/login'`、それ以外は `#/${route}`。`isKnownAdminHash(hash)`: `ROUTE_OF_HASH` に含まれるか（`Object.hasOwn`）。

### 変更理由
モードを上部タブと同じ1つの値にし、ハッシュとモードの食い違いをモード側へ寄せる。`FreshLogin` の区別は、ログイン直後に移動先を明示する（`entryHash`）ため不要になる。

## 変更 2: `src/presentation/admin/render-admin-app.ts`

### before
`AdminRenderContext.mode?`（A-MODE の「選択中」表示用）。`header` に「モード切替」リンク。`showEventEntry(ctx)` は route/mode の組の否定。`appScreen` は route が `mode` なら A-MODE。`practiceScreen` は交流戦のタブバーなし。`tabBar(route)`・`TAB_LABELS`（ファイル内）。`renderAdminApp` は練習の全消去ダイアログを `clearConfirmOpen` で出し、`restoreFocus` の最後の引数に `clearConfirmOpen` を含める。

### after
- `AdminRenderContext`: `mode?: DisplayMode`（上部タブの選択。省略時は未確定）、`modeLoadFailed?: boolean` を追加。
- `header(ctx)`: 「モード切替」リンクを削除。`.admin-header` の最後の子として `renderTopTabs(ctx.mode ?? 'unselected')` を追加。イベント名ボタンは `showEventEntry(ctx)` が真のときだけ。
- `showEventEntry(ctx)`: `return ctx.mode === 'match';`（コメントを「交流戦タブが選択中のときだけ（AC-006）」に更新）。
- `appScreen(ctx)`: `ctx.mode` が `undefined` または `'unselected'` のとき、`[header(ctx), noticeElement(ctx.ui.notice), modeUnresolvedScreen(ctx), …toast]`（下部タブバーなし）を返す。`modeUnresolvedScreen`: `ctx.modeLoadFailed === true` なら `messageScreen('現在の表示を確認できませんでした。上のタブから「練習」か「交流戦」を選んでください', 'none')`、そうでなければ `loadingScreen()`。それ以外は `[header, notice, body(ctx), toast, renderBottomTabBar(MATCH_TAB_ITEMS, ctx.route, '運営メニュー')]`（`route === 'mode'` の分岐を削除）。
- `practiceScreen(ctx)`: `[header(ctx), notice, main, toast, renderBottomTabBar(PRACTICE_TAB_ITEMS, ctx.ui.practice.view, '練習メニュー')]`。
- `renderAdminApp`: `isPractice` の判定は従来どおり（`ctx.route === 'practice'`）。ただし `isPractice` かつ `ctx.mode` が未確定のときは `appScreen`（読み込み中）を使う（モードが決まる前に練習の画面を出さない）。全消去ダイアログの分岐（`ctx.ui.practice.clearConfirmOpen`）を削除し、ダイアログは `ctx.ui.dialog !== null && (!isPractice || ctx.ui.dialog.kind === 'DLG-10')` の分岐だけにする。`restoreFocus(root, previous, ctx.ui.returnFocusKey, ctx.ui.dialog !== null)`。
- `tabBar`・`TAB_LABELS`・`ADMIN_TAB_ROUTES` の import（render-tab-bars.ts へ移す。`AdminRoute` の import は残す）・`renderModeSelect`・`renderPracticeClearConfirm` の import を削除。
- `messageScreen(...,'events')` の「イベント管理へ」は `showEventEntry(ctx)` が真のときだけ（従来どおりの呼び方。判定の中身だけが変わる）。

### 変更理由
REQ-C-001（AC-001・004・006）・REQ-C-005（AC-021）・REQ-C-014（AC-066）。モード未確定の間に A-MODE を残さない（AC-004）。モードが未確定のまま練習の画面を描くと、読み込み前の練習の画面が一瞬出るため分ける。

## 変更 3: `src/presentation/admin/handlers.ts`

### before
`currentRoute()` は `parseAdminHash(location.hash, loggedIn, 'Restored', services.mode.current())`。`refresh()` は押下中の待機・`lastTabHash` 更新・`syncSettingsDraft`・`render`。`onCancel` は全消去確認の分岐あり。登録は `hashchange`・`click`（2回登録）ほか。

### after
delta-object-design.md O-4-8 の handlers.ts のとおり。要点:
- `currentRoute()`: `parseAdminHash(location.hash, loggedIn, services.mode.current(), rememberedMatchScreen(services.screenMemory, teamIdOrNull))`。
- `refresh()`（押下中の待機の判定の後）: ①未ログインなら `restoredFor = null; ui.practice.view = 'play'` ②ログイン中で `restoredFor !== teamId` なら `ui.practice.view = rememberedPracticeView(...)`・`restoredFor = teamId` ③`route` を決めたあと、`services.mode.current() !== 'unselected'` かつ `isKnownAdminHash(location.hash)` かつ `location.hash !== hashOfRoute(route)` なら `history.replaceState(null, '', hashOfRoute(route))` ④`rememberScreens(services.screenMemory, teamIdOrNull, mode, route, ui.practice.view)` ⑤`syncStandingsRefresh(actionContext, route)` ⑥従来の `lastTabHash`（5タブのとき）・`syncSettingsDraft`・`render`。
- `onCancel`: `run(() => closeDialog(actionContext))` だけ（全消去の分岐と `closeClearConfirm` の import を削除）。
- `onTick`: tick を数え、15回に1回 `run(() => retryModeSync(actionContext))`。`window.addEventListener('online', onOnline)`（`onOnline = () => run(() => retryModeSync(actionContext))`）を追加し、解除関数で `removeEventListener`。
- 既存の `root.addEventListener('click', onClick)` の二重登録（同じ関数の重複登録は DOM が無視するため挙動に影響しない）は、本変更の対象外のため触れない。

### 変更理由
REQ-C-001・003（AC-011〜014）。記憶の保存と復元・ハッシュの書き換え・成績の取得の開始/停止を、1か所（`refresh`）の描き直しに集める。

## 変更 4: `src/presentation/admin/handler-actions.ts`

### before
`login`: 成功時に `ui.modeError = null; services.mode.restore(...); ctx.navigate('#/mode')`。`selectMode`（モード選択のボタン）。`performLogout`: `services.mode.restore('unselected'); ui.modeSaving = false; ui.modeError = null; … ctx.ui.practice.clearConfirmOpen = false; stopStandingsRefresh();`。

### after
- `login`（成功時）: `services.mode.restore(outcome.mode, outcome.displayName); void services.mode.selectInitial().then((result) => result !== null && reportModeOutcome(ctx, result)); ctx.navigate(entryHash(ctx));`。`ui.modeError = null` を削除。`selectInitial` の同期部分で画面のモードが切り替わるため、`entryHash(ctx)` は練習の `#/practice` を返す（初回）。
- `selectMode` を削除（`handler-tabs.ts` の `switchTab` に置き換える）。`messageOfOperationError` の import は他の関数が使うため残す。
- `performLogout`: `services.mode.reset();`。`ui.modeSaving`・`ui.modeError`・`ctx.ui.practice.clearConfirmOpen` の代入を削除。`stopStandingsRefresh()` は残す。
- `import { stopStandingsRefresh } from handler-practice` は残す。

### 変更理由
REQ-C-001・004（AC-005・016〜019）。ログイン直後はモード選択を経由せずタブの画面を開き、初回だけ練習を自動選択する。

## 変更 5: `src/presentation/admin/handler-dispatch.ts`・`handler-support.ts`・`ui-state.ts`

### before
dispatch: `case 'select-mode': void selectMode(ctx, element.dataset['mode'])`。`confirmDialog` の `DLG-8`: `ctx.ui.settings = null; closeDialog(ctx); ctx.navigate(dialogContext.destination)`。support: `AdminServices`（mode・session・workspace・undo・practice・eventAdmin・importService・editService・roundSwitch）。ui-state: `modeSaving`・`modeError`、`DialogContext` の `unsaved` は `{ kind, destination }`。

### after
- dispatch: `case 'switch-tab': switchTab(ctx, element.dataset['mode']); return true;`。`DLG-8`: `if (dialogContext.mode !== undefined) { ctx.ui.settings = null; closeDialog(ctx); switchTab(ctx, dialogContext.mode); } else { 従来 }`。`selectMode` の import を `switchTab` に置き換える。
- support: `AdminServices` に `readonly screenMemory: BottomScreenMemory`。
- ui-state: `modeSaving`・`modeError`（型・初期値）を削除。`DialogContext` の `unsaved` に `readonly mode?: SelectableMode`（`SelectableMode` は `@/application/admin/mode-service` の型。presentation → application の型 import で許可される向き）。

### 変更理由
REQ-C-001（AC-003）・設定の未保存確認（F29）。

## 変更 6: `src/presentation/admin/session-lifecycle.ts`

### before
`mode: Pick<ModeService, 'restore'>`。ログアウト・トークン無効の分岐で `deps.mode.restore('unselected')`。

### after
`mode: Pick<ModeService, 'reset'>`・`deps.mode.reset()`。下部画面の記憶は消さない（端末に残す。AC-013）。

### 変更理由
`restore` は「サーバーが返したモード」を表す意味に限定し、ログアウト時の初期化は `reset` に分ける（O-3）。

## 変更 7: `src/presentation/admin/main.ts`

### before
`onTeamLoggedIn`: `mode.restoreFromServer(...).then((restored) => { if (restored || 表示名が変わった) hashchange })`。`render` に `mode`・`teamName` を渡す。

### after
- `const screenMemory = new LocalStorageBottomScreenMemory(resolveLocalStorage(), logger)` を組み立て、`services` に `screenMemory` を加える。
- `onTeamLoggedIn`: `void mode.restoreFromServer(teamReader, team).then((result) => { if (session.current()?.teamId.value !== team.value) return; if (result === 'ConfirmedUnselected') { void mode.selectInitial(); } if (result !== 'Unchanged' || mode.teamName() !== nameBefore) { window.dispatchEvent(new HashChangeEvent('hashchange')); } })`。
- `render` に `modeLoadFailed: mode.loadFailed()` を渡す。

### 変更理由
REQ-C-003・004（AC-012・016・018）。再読み込みでサーバーのモードが確認できたとき、そのタブと記憶した下部画面で開く。取得に失敗したときは自動選択しない（本番の `kpc-yokohama` を守る）。

## 変更 8: `src/application/admin/mode-service.ts`
delta-object-design.md O-3 のとおり（`RestoreResult`・`reset`・`loadFailed`・`select` の意味変更・`selectInitial`・`flush`・`hasUnsynced`）。内部状態 `desired`・`inflight`・`failedToLoad` を追加。ファイルは約190行（200行以内の見込み）。

### 変更理由
REQ-C-001・002・004・AC-076（O-3 の変更理由）。

## 流れの確認（受入基準との照合）
| 場面 | 処理 | AC |
|---|---|---|
| 新しいチームの初回ログイン | `team_login` 応答のモードが未選択 → `restore('unselected', 表示名)` → `selectInitial()`（画面のモードを練習にし保存を並行）→ `entryHash` が `#/practice`（記憶なし→試合） | AC-005・016・017 |
| `kpc-yokohama` のログイン | 応答が交流戦 → `restore('match', …)` → `entryHash` が記憶した交流戦の画面（なければ `#/progress`）。保存は呼ばない | AC-018 |
| 再読み込み | トークン復元 → ログイン済み → モード未確定（`unselected`・`loadFailed=false`）で読み込み中を表示 → `onTeamLoggedIn` → `restoreFromServer` が `Restored` → hashchange → 記憶（`refresh` が復元）の下部画面で表示 | AC-012・015 |
| 再読み込み時にモード取得失敗 | `Failed` → 「上のタブから選んでください」。タブを押すと選択（自動選択しない） | AC-004 の補足 |
| 再ログイン | ログアウトで `reset`、記憶は端末に残る。ログイン応答のモード＋記憶で開く | AC-013 |
| 上部タブ「交流戦」→「練習」→「交流戦」 | 各タブの記憶した下部画面で開く。モードを2回保存 | AC-011 |
| 通信不可でタブを押す | 画面は切り替わり、通知（info）、保存待ちを `online`・15秒ごとに再試行 | AC-076 |
| 下部タブバーだけ押す | モードは保存しない（`switch-tab` ではなく `practice-view`／ハッシュ移動） | AC-009 |

## 追補: 設計同期 （設計同期。Step11 動作確認 NG の差し戻し D-044〜D-046 と、ウェーブ実装中の設計との差。詳細は design-sync-log.md の DS 番号）
- 変更 1（routing.ts。DS-8）: 空のハッシュ・不明なハッシュは書き換えない（D-T5。isKnownAdminHash）。mountAdmin は起動時に location.hash を空にするため、再読み込み相当では、記憶した画面（共有など）が開いてもハッシュは空のまま。統合試験 reload_restoresServerModeAndRememberedMatchScreen の期待値を '#/share' から '' に直した（試験の誤り。製品は設計どおり）。handlers.browser.test.ts に「空ハッシュ＋共有の記憶で共有の画面が開き、ハッシュは空のまま」の試験を追加した。
- 変更 2（render-admin-app.ts。DS-14）: isPractice は「route==='practice' かつ モード未確定なら appScreen」を isModeUnresolved で判定する。
- 変更 3（handlers.ts。DS-16）: 15 秒の再試行は定数 MODE_RETRY_TICKS=15（設計の「15回に1回」と同じ）。unbind で stopStandingsRefresh を呼ぶ（設計に無かったが、ウェーブ6の修正で追加。試験 afterUnbind_standingsRefreshStops）。login は `void ...then(...)` を if 文で書いた（lint 回避のみ）。
- 変更 8（mode-service.ts）: DS-7・DS-10（delta-object-design.md O-10-4）。
- handler-tabs の通知（setTimeout(0)）・再押し・entryHash: DS-6・DS-13（delta-object-design.md O-4-6 の追補）。
