# バグ修正差分設計
## 作成日
2026-12-16
## 対象バグ
運営ページでイベントを持たないチーム（例: みんピク）が交流戦タブを開くと、進行・編集・取込・設定が「現在のイベントがありません」だけになり、イベントを作る入口が無い。作成しても現在のイベントにならない（再読み込みで元に戻る）。
## 対策種別
根本対策（fix-plan.md より引き継ぎ）
## 設計方針
- 既存コードのルールを優先する（`handler-actions.ts` の `withBusy`・`settleInputDialog`・`closeDialog` の使い方、`handler-rename.ts` のダイアログ busy の扱い）。
- DB・RPC・ゲートウェイは変えない。「作成 → 現在化」という運営操作の手順は、層の分類基準（運営操作の手順を持つのはアプリケーション層）に従い、`EventAdminService` に新しい操作 `createAsCurrentEvent` を足して持たせる。ゲートウェイの各メソッドは1RPCのまま。`createAsCurrentEvent` は作成と現在化の2回のRPCを順に呼ぶため、1操作として原子的ではない（途中で失敗しても、同じ `eventId` で再度呼べば回復する）。既存の `createEvent`（作るだけ。UC-025）と `setCurrentEvent` は変えない。ハンドラは新しい操作を1回呼ぶだけにする。
- 現在化だけ失敗したときの再試行は、同じイベントIDで `createAsCurrentEvent` をもう一度呼ぶことで行う。`admin_create_event` は同じIDなら作成済みとして成功する（冪等。object-design-admin-page-application.md の `createEvent`・ゲートウェイの記述）ため、「作成済みか」の状態をハンドラに持たせない（`DialogContext` は変えない）。
- 再試行時の入力欄の扱い（決定）: 作成済みのイベントの名前は変わらない（冪等な作成は既存のイベントを上書きしない）。再試行の前に名前を直しても反映されない。名前は作成後に開く設定タブで変えられる。この食い違いは、現在化だけ失敗したごく稀な場合に限るため許容し、画面の表示は変えない。
- ダイアログをキャンセルして開き直すと新しいIDになり、先に作成済みだったイベントが1件残る（現在のイベントにはならない）。fix-plan.md の副作用リスク「現在のイベントが無いだけで、作成済みのイベントがあるチーム」と同じ扱いで許容する。
- 入口は NoEvent の本文にだけ置く。ヘッダー・ハッシュ・下部タブ・練習・未選択モード・イベントがあるチームは変えない。
- 層の依存方向は変えない（新しい import なし）。
- GUI の差分は `delta-gui-design.md`、要件の差分は `delta-user-requirements.md` に従う。

## 修正対象の差分設計

### 変更対象1: src/presentation/admin/render-admin-app.ts::messageScreen（と型 MessageAction）、body

#### before
- `type MessageAction = 'reload' | 'none'`。`messageScreen(text, action)` は `'reload'` のときだけ「再読み込み」ボタンを付ける。
- `body` の NoEvent 分岐（`status === 'Error' && error === 'NoEvent'`）は `messageScreen('現在のイベントがありません', 'none')` を返す（ボタンなし）。

#### after
- `type MessageAction = 'reload' | 'create-event' | 'none'`。
- `messageScreen` は `'create-event'` のとき、メッセージ段落の下に `<button type="button" class="btn" data-action="new-event">イベントを作る</button>` を付ける（`'reload'` のボタンと同じ作り方。`'reload'` と排他）。
- `body` の NoEvent 分岐は `messageScreen('現在のイベントがありません', 'create-event')` を返す。
- 他の `messageScreen` 呼び出し（取得失敗の `'reload'`、モード未確定の `'none'`）は変えない。`body` は共有・イベント管理・練習・未選択モードでは通らない（共有は先に分岐、練習は `practiceScreen`、未選択は `modeUnresolvedScreen`）ため、入口は進行・編集・取込・設定の NoEvent にだけ出る。

#### 変更理由
bug-analysis.md の原因1（NoEvent 画面から入口を外した）に対応する。

### 変更対象2: src/application/admin/event-admin-service.ts::EventAdminService（新しい操作の追加）

#### before
`createEvent(eventId, rawName): Promise<EventId>`（作るだけ。参加者の表示は変わらない）と `setCurrentEvent(id): Promise<void>` が別々にあり、続けて呼ぶ操作はない。

#### after
`createAsCurrentEvent(eventId: EventId, rawName: string): Promise<EventId>` を追加する。
- 処理: `this.createEvent(eventId, rawName)` を呼び、成功したら `this.setCurrentEvent(eventId)` を呼び、`eventId` を返す。
- 事前条件: `eventId` は作成ダイアログを開いたとき採番したもの（再試行でも同じ値）。事後条件: 成功時は、そのチームの現在のイベントが `eventId` になっている。
- エラー: `createEvent` の失敗（名前不正は Validation、保存失敗）はそのまま送出し、`setCurrentEvent` は呼ばない。`setCurrentEvent` の失敗（Conflict・保存失敗）もそのまま送出する。呼び出し側は同じ `eventId` で再度呼べる（作成は冪等）。
- `createEvent`・`setCurrentEvent` の動作・シグネチャは変えない。ゲートウェイの各メソッドは1RPCのまま。この操作は2回のRPCを順に呼ぶ非原子の操作で、途中失敗は同じ `eventId` の再呼び出しで回復する（object-design-admin-page-application.md の「1操作=1RPC（原子的）」への例外として明記する）。

#### 変更理由
bug-analysis.md の原因3（作成が現在のイベントにしない）と fix-plan.md「押したときの動き」（作成 → 現在化の順をアプリケーションサービスで呼ぶ）に対応する。運営操作の手順をプレゼンテーション層に持たせない（layered-architecture.md の分類基準）。

### 変更対象3: src/presentation/admin/handler-actions.ts::createEvent

#### before
`withBusy` の中で `eventAdmin.createEvent(EventId.of(eventId), dialog.draft)` を呼ぶ。失敗なら `settleInputDialog`。成功なら `closeDialog`、`ui.settings = null`、`workspace.openEvent(新ID)`、`navigate('#/settings')`。現在のイベントは変わらない。ダイアログの `busy` は変えない（二重確定は `confirmDialog` の `ui.busy` で止まる）。

#### after
1. DLG-7 とコンテキストを確認する（従来どおり。違えば何もしない）。
2. ダイアログを処理中にする: `ui.dialog = { ...dialog, busy: true }`（確定ボタンが無効になる。`handler-rename.ts` の `chooseRenameScope` と同じ作り）。
3. `withBusy` の中で `eventAdmin.createAsCurrentEvent(EventId.of(eventId), dialog.draft)` を1回呼ぶ。
4. 処理中の「キャンセル」は無効にしない（DLG-7 のキャンセルは従来どおり押せる）。処理の終了時に、画面上のダイアログが「DLG-7 かつ `dialogContext` が `create-event` で `eventId` が処理開始時と同じ」であるかを確かめ、そうでなければ（処理中にキャンセルされた・別のダイアログに替わった）ダイアログ・画面遷移には触らない。失敗（4）と成功（5）で同じ判定を使う。`withBusy` が成功時に行う `workspace.reload()` と `reflectError` の通知は、ダイアログの有無に関係なく行われる。失敗のとき: 現在のダイアログが上の判定に当てはまる場合に限り、 `busy: false` に戻したうえで、従来どおり `settleInputDialog(ctx, error, 'イベント名')` を呼ぶ。検証エラーは入力欄の下、通信などの再試行できる失敗は開いたまま（同じIDで「作成」を押せば再試行）、競合・再ログインは閉じる。当てはまらない場合は何もしない。
5. 成功のとき: 上の判定に当てはまる場合は、従来どおり `closeDialog`、`ui.settings = null`、`workspace.openEvent(id)`、`navigate('#/settings')`。`withBusy` が成功時に `workspace.reload()` を行うため、その時点で現在のイベントが新イベントとして読み込まれる。当てはまらない場合（処理中にキャンセルされた）は設定タブへ移らず、画面は reload の結果（現在のイベントがある通常の画面）になる。
- `dialogContext` は変えない（`created` のような状態は持たない）。

#### 変更理由
fix-plan.md の「押したときの動き」「途中で失敗したとき」「二重送信」に対応する。

### 変更しない箇所（確認結果）
- `handler-dispatch.ts`: `new-event`（`openCreateEventDialog`）と DLG-7 の確定の受け口は既にあり、NoEvent のボタンの `data-action="new-event"` でそのまま動く。`confirmDialog` の `ui.busy` による二重確定の防止も流用する。
- `ui-state.ts`（`DialogContext`）: 変更しない。
- `routing.ts`・`handler-tabs.ts`: `#/events` は戻さない。
- ゲートウェイ・supabase 配下・`render-dialog.ts`（DLG-7 の「作成」は既に `disabled: props.busy`）: 変更なし。

## 新規追加の設計
`EventAdminService.createAsCurrentEvent`（変更対象2に記載）。新規クラスはなし。

## 既存テストへの影響
- tests/presentation/admin/render-admin-app.browser.test.ts の `renderAdminApp_noEvent_showsMessageWithoutEventManagementLink_AC053`: 現在は NoEvent 本文に `main button` が無いことを固定している。「リンク（`a`）は無い」「`[data-action="new-event"]` のボタン『イベントを作る』が1つある」に更新が必要（意図した変更）。
- tests/presentation/all-screens-theme.browser.test.ts（NoEvent の試験 `adminWorkspace_イベントなし_hasNoPhraseAndIsWhite`）: 文言「今ここ」の不在・白背景・旧ダーク色の不在だけを確認しており、ボタン数などの固定値は持たないため、影響なし（新ボタンは `.btn` で白背景と整合する）。
- tests/presentation/admin/handlers.integration.browser.test.ts の `createEvent_withName_movesToSettingsAndLoadsTheNewEvent`: 作成後に現在のイベントが新イベントになるため、期待に追加する。後始末の `seeder.setCurrentEvent` は既にある。ローカルでは Docker が無く実行できない（CI の統合試験で確認）。
- tests/presentation/admin/handler-actions.browser.test.ts の既存 DLG-7 の試験（開く・空の名前・長い名前・通信失敗で同じID・DLG-7 でないとき）: 期待値は変わらず影響なし（通信失敗では `dialogContext` は `{kind, eventId}` のまま）。成功・現在化の失敗・再試行・二重確定は追加のテスト（タスクのテスト観点）で扱う。
- tests/application/admin/event-admin-service.browser.test.ts: 既存の `createEvent`・`setCurrentEvent` の試験は影響なし。`createAsCurrentEvent` の試験を追加する。
- tests/presentation/admin/handlers.browser.test.ts の `#/events` 直接指定（AC-053）、routing の試験、focus-memory の試験: 影響なし。

## インターフェース影響サマリ
| ファイル | 呼び出し箇所 | 影響内容 | 後方互換性 |
|---|---|---|---|
| src/application/admin/event-admin-service.ts | `EventAdminService`（呼び出し元: handler-actions.ts の `createEvent` のみになる） | 公開メソッド `createAsCurrentEvent` を追加。既存メソッドは変更なし | あり（追加のみ） |
| src/presentation/admin/render-admin-app.ts | `MessageAction`・`messageScreen`（同ファイル内の3呼び出しのみ） | 値 `'create-event'` を追加 | あり |
| src/presentation/admin/handler-actions.ts | `createEvent`（呼び出し元: handler-dispatch.ts の DLG-7 確定、tests） | シグネチャ変更なし。動作が「作成のみ」から「作成→現在化」に変わる | あり（シグネチャ）。動作の変更は意図 |
- 既存シグネチャの変更はない（`git grep "createEvent" -- src` で、呼び出しは handler-actions.ts のみと確認）。

## 更新が必要な設計資料
- .aide/specs/pickleball-match-viewer/gui-design.md: delta-gui-design.md の変更1〜4に従い、次の箇所を直す。表の「廃止（変更WF 202612081900）」行（342行付近）、2.13 の「一時停止の内容」（529行付近）と部品表・操作フロー（540〜544行付近）、画面一覧の A-EVENTS の行（61行付近）、画面遷移フローの F13 と図の注記（766行付近）、イベント制御表の A-EVENTS 新規作成の行（878行付近）、状態遷移（DLG-7）、UR 対応表の UR-013・UR-014・UR-029 の行（1162〜1178行付近）。目的: NoEvent 本文からの作成の入口と、作成→現在化を反映する。
- .aide/specs/pickleball-match-viewer/user-requirements.md: UR-029 の本文と背景、UR-014 の備考、UR-021 の背景欄の注記を delta-user-requirements.md に従い直す。
- .aide/specs/pickleball-match-viewer/function-spec-admin-page.md: `messageScreen`・`MessageAction` の項（226行付近）と変更一覧表（364行付近）、「新規イベント作成（DLG-7）は到達できない」の記述（138行付近）、A-EVENTS の新規作成後の遷移の記述（165行付近）、DLG-7 の busy・再試行の記述（161行付近）、AC-053 の行（435行付近）を、NoEvent の入口と作成→現在化（`createAsCurrentEvent`）に合わせて直す。
- .aide/specs/pickleball-match-viewer/object-design-admin-page-application.md: 冒頭の「書き込みは1操作=1RPC（原子的）」の記述に `createAsCurrentEvent` の例外（2RPCを順に呼ぶ非原子の操作。同じIDの再呼び出しで回復）を明記し、`EventAdminService` の操作一覧（`createEvent` の行の付近）に `createAsCurrentEvent`（作成→現在化。冪等な作成の再試行で現在化だけをやり直せる）を追加する。
- .aide/specs/pickleball-match-viewer/usecases/usecase-UC-025.md と usecases/usecase-list.md: UC-025 の一時停止の注記・基本フロー（設定タブへ誘導）・事後条件・代替フロー、一覧の UC-025 の行と UR-013 の対応を、「イベントが無いチームでは NoEvent の本文から作成でき、作成後は現在のイベントになる」ことに合わせて直す。
- 変更WF 202612081900 の受入基準 AC-053 は、change フォルダの記録のため直さない。
- .aide/specs/pickleball-match-viewer/ubiquitous-language.md: 「現在イベントにする」（EventAdminService.setCurrentEvent）の行の近くに、「イベントを作って現在のイベントにする」（EventAdminService.createAsCurrentEvent）を加える。




