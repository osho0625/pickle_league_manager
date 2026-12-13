# 差分設計: ログイン画面のチーム選択（A-LOGIN のドロップダウン）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対応する要求: REQ-C-001（AC-001〜AC-012）。一覧の取得は [delta-design-team-choice-layers.md](./delta-design-team-choice-layers.md)。ログイン後の動作（鍵の保存・直近のチームの記憶・練習／交流戦の復元・ヘッダーのチーム名）は変えない（AC-009）。

## 設計判断（質問25 の事前承認の範囲で、未確定の点を決めた。変更したくなったときの起点）

| ID | 決めた内容 | 理由・代わりの案 |
|---|---|---|
| DD-LG-1 | 入力欄 `#team-id-input` を `<select id="team-select" data-input="team-id" class="team-select">` に置き換える。値（`value`）はチームID、見える文字は表示名だけ。先頭の行は `value=""`・文字「チームを選んでください」 | AC-001・002。同じ表示名が複数あっても、選んだ行の ID でログインする（AC-003）。代わりの案: 表示名＋ID の併記（AC-002 の「ID を出さない」に反する） |
| DD-LG-2 | `ui.teamIdInput` の型・名前は維持する（選んだチームの ID。空は案内の行） | ログイン後の処理（`login`・直近の記憶・試験の多く）が変わらない。名前の変更は影響が大きく益がない |
| DD-LG-3 | 選択状態の決め方: `resolveSelectedTeamId(choiceIds, ui.teamIdInput)` ＝ 入力が一覧にあればその ID、なければ空。直近にログインしたチームが一覧にあれば初期選択、なければ案内の行（AC-005）。一覧にない値を `ui` に残してもよいが、画面とログイン可否は常にこの関数の結果で判断する | 一覧が変わった（削除された）チームでログインを試みさせない |
| DD-LG-4 | 一覧の状態ごとの画面（AC-006）。**読み込み中（Idle・Loading）**: `<select disabled aria-busy="true">`（先頭の行だけ「チームの一覧を読み込み中…」）＋ `<p role="status" id="team-choice-status">チームの一覧を読み込んでいます…</p>`。**失敗（Failed）**: `<select disabled>`（先頭の行だけ「チームを選べません」）＋ `<p class="err" role="alert" id="team-choice-status">チームの一覧を読み込めませんでした</p>` ＋ ボタン「再読み込み」（`data-action="team-choices-reload"`・`id="team-choices-reload"`）。**0件（Loaded で空）**: `<select disabled>`（先頭の行だけ「選べるチームがありません」）＋ `<p role="status" id="team-choice-status">選べるチームがありません</p>`（再読み込みのボタンは置かない）。**1件以上**: 先頭の案内の行＋全チーム | 失敗の文言は AC-006 の文言どおり。ラベル「チーム」は常に `select` に結ぶ（AC-001）。0件に再読み込みを置かないのは AC-006 の範囲を超えないため（ページの再読み込みで足りる） |
| DD-LG-5 | **長い表示名の補い**: `select` の下に `<p class="team-selected" id="team-selected" aria-live="polite">選択中: <全文></p>`（折り返す）を**常に描き**、チームが選ばれていないとき（案内の行・読み込み中・失敗・0件）は `hidden` にする。選択の変更では `updateLoginSubmit` が、この要素の文言と `hidden` を更新する（要素が描画時に無いと、再描画なしの選択で出せないため） | 閉じた `select` は、20文字（全角）の表示名が幅 320px で途中で切れる（欄の文字領域は約240px、全角20文字は 15px で約300px）。AC-010「表示名が欠けて読めなくならない」を、開いたときの一覧（端末の標準の選択画面は全文を折り返す）と、この「選択中」の行で満たす。**要確認事項として報告**（ネイティブの `select` の見え方は端末で差がある） |
| DD-LG-6 | ログインボタンが押せる条件: 送信中・ロック中でなく、PIN が形式（8〜64文字・制御文字なし）を満たし、かつ**選んだチームが一覧にある**（`teamSelected`） | AC-004。チームID の形式検査（`TeamId.tryCreate`）は不要になる（選択肢は一覧にあるものだけ） |
| DD-LG-7 | Enter キー（PIN 欄からの送信）でも、`login` ハンドラは「選んだチームが一覧にある」ことを確認してからセッションの `login` を呼ぶ。なければ何もしない（再描画だけ） | 送信ボタンが無効でもフォームの Enter で送れてしまう経路を塞ぐ |
| DD-LG-8 | 誤った PIN の文言は変えない（「チームIDまたはPINが正しくありません」。AC-008）。チームを選ぶ画面になっても、チームの有無・残り回数を推測させない同じ文言を維持する | 要件がそう定めている。改善案（「チームまたは PIN」）は要確認事項として報告し、今回は変えない |
| DD-LG-9 | 一覧の読み込みを始めるタイミング: `refresh()`（描き直し）が未ログインの画面を描く直前に `teamChoices.ensureLoaded()` を呼ぶ（`Idle` のときだけ読む）。ログイン中だった状態からログアウト・トークン無効で未ログインになった最初の `refresh()` では、先に `teamChoices.invalidate()` を呼び、次のログイン画面で必ず読み直す（AC-012） | ログイン画面が出る契機を1か所（`refresh`）で捉える。自動の再試行はしない（DD-TC-10） |
| DD-LG-10 | 選択の変更は `change` イベント（`select` の値の確定）で受ける。`ui.teamIdInput` を更新し、送信ボタンの有効・無効と「選択中」の行だけを更新する（全体の再描画をしない。PIN 欄の入力・フォーカスを保つため。現在の PIN 入力欄の `input` 処理と同じ方式） | 既存の `onInput` は `HTMLInputElement`・`HTMLTextAreaElement` だけを対象にするため、`select` は `onChange` に分岐を足す |

## 1. 既存変更: `src/presentation/admin/login-state.ts`

### before
- `LoginExtra { teamIdInput?: string; rejected?: boolean }`。`describeLogin` は `extra.teamIdInput` が指定されたとき `TeamId.tryCreate` で形式を検査し、`canSubmit` に含める。
- `TeamId` を import している。

### after
- `LoginExtra { teamSelected?: boolean; rejected?: boolean }`。`describeLogin` は `extra.teamSelected` が **指定されたとき**だけ `canSubmit` に含める（`false` なら押せない）。指定がなければ検査しない（従来の「欄がなければ検査しない」と同じ性質）。`TeamId` の import をなくす。メッセージの選び方（ロック・期限切れ・通信エラー・拒否）は変えない。
- 新規の関数 `resolveSelectedTeamId(choiceIds: readonly string[], input: string): string` — 純粋関数。`input` が `choiceIds` に含まれればそれ、なければ空文字。

### 変更理由
送信可否の判定を「チームIDの形式」から「選んだチームが一覧にある」へ（DD-LG-6）。選択状態の決め方を1か所にまとめ、描画と判定で食い違わないようにする（DD-LG-3）。

### 後方互換性
`teamIdInput` の削除は互換性を壊す（呼び出し元: `render-admin-app.ts` の `loginScreen`、`handlers.ts` の `onInput`、`tests/presentation/admin/login-state.test.ts`・`handlers.browser.test.ts`・`render-login.browser.test.ts`。Step6 で全件確認）。

## 2. 既存変更: `src/presentation/admin/render-login.ts`

### before
`LoginProps { description; teamIdInput?; pinInput; showPin; verifying }`。`TEAM_ID_INPUT_ID = 'team-id-input'`。ラベル「チームID」＋テキスト入力。

### after
- `LoginProps` から `teamIdInput` をなくし、`teams: { readonly status: TeamChoiceStatus; readonly options: readonly { readonly id: string; readonly name: string }[] }` と `selectedTeamId: string`（`resolveSelectedTeamId` の結果）を足す。`TeamChoiceStatus` は `@/application/admin/team-choice-service` の型を import する。
- 定数 `TEAM_SELECT_ID = 'team-select'`（`TEAM_ID_INPUT_ID` の置き換え）、`TEAM_CHOICE_STATUS_ID = 'team-choice-status'`、`TEAM_CHOICES_RELOAD_ID = 'team-choices-reload'`、`TEAM_SELECTED_ID = 'team-selected'` を export する（フォーカスの復元・試験の識別に使う）。
- 画面の構成（上から）: 見出し「運営ログイン」→ ラベル「チーム」→ `select`（DD-LG-1・DD-LG-4）→ 状態の文言（`#team-choice-status`。読み込み中・失敗・0件のときだけ）／再読み込みのボタン（失敗のときだけ）／「選択中」の行（常に描く。選択がなければ `hidden`。DD-LG-5）→ ラベル「運営PIN（8文字以上）」→ PIN 入力＋表示切替 → ログインボタン → ログインのメッセージ → 参加者向けページへ戻るリンク。
- 名前・表示名は `textContent`（`h` の `text`）で入れる（HTML として解釈させない）。
- `select.value` は、要素を作ったあと `selectedTeamId` を代入して反映する（`option` の `selected` 属性ではなく、現在の `PIN` 入力欄の `value` 設定と同じ方式）。

### 変更理由
AC-001〜006。入力欄を選択式にして、チームIDを手で打つ経路をなくす（I-4）。

## 3. 新規: `src/presentation/admin/handler-login.ts`（ログイン画面のハンドラ群）

### 設計判断
- **DD-LG-11 新しいファイルに分ける**。`handlers.ts` は約400行・`handler-actions.ts` も大きいため、ログイン画面の操作（選択・再読み込み・送信ボタンの更新）は1ファイルにまとめる（SRP。1ファイル200行以下の目安）。

### after（公開関数。それぞれ `ActionContext` を受ける）
- `updateLoginSubmit(ctx: ActionContext): void` — 送信ボタン（`#login-submit`）の `disabled` と「選択中」の行（`#team-selected` の文言・`hidden`。要素は常に描かれている）を、現在の状態（`ui.pinInput`・`ui.teamIdInput`・`services.teamChoices`・セッション）から更新する。再描画しない。`describeLogin(..., { teamSelected, rejected })` を使う。
- `selectTeam(ctx: ActionContext, value: string): void` — `value` が空または一覧にあるときだけ `ui.teamIdInput` に反映し、`updateLoginSubmit` を呼ぶ（一覧にない値は無視。画面の属性が書き換えられても送れないようにする）。
- `reloadTeamChoices(ctx: ActionContext): Promise<void>` — `teamChoices.load()` を開始し、`ctx.rerender()` で「読み込み中」を描き、完了を待つ（完了の通知で自動的に描き直される）。

## 4. 既存変更: `handlers.ts`・`handler-dispatch.ts`・`handler-actions.ts`

### `handlers.ts`
- **before**: `onInput` が `data-input="pin"` と `"team-id"` の両方を受け、`describeLogin` を直接呼ぶ。`refresh()` は未ログイン時に `restoredFor = null`・`ui.practice.view = 'play'` にするだけ。購読はセッション・ワークスペース・練習。
- **after**: `onInput` は `pin` だけを受け、送信ボタンの更新は `updateLoginSubmit` を呼ぶ。`onChange` に「`HTMLSelectElement` で `data-input="team-id"` なら `selectTeam`」の分岐を足す。`refresh()` の未ログイン分岐で、直前までログイン中（`restoredFor !== null`）なら `teamChoices.invalidate()`、そのあと `teamChoices.ensureLoaded()`（DD-LG-9）。購読に `services.teamChoices.subscribe(() => refresh())` を足し、解除関数（`Unbind`）で解除する。
- **理由**: DD-LG-9・10。

### `handler-dispatch.ts`
- **before**: `dispatchSessionAndEditAction` に `toggle-pin`・`logout`・`switch-tab` ほか。
- **after**: `case 'team-choices-reload': void reloadTeamChoices(ctx); return true;` を足す。
- **理由**: AC-006 の再読み込み。

### `handler-actions.ts`（`login`）
- **before**: `services.session.login(ui.teamIdInput, ui.pinInput, now)` を無条件に呼ぶ。
- **after**: 先頭で `if (!services.teamChoices.contains(ui.teamIdInput)) { ctx.rerender(); return; }`。以降は変えない。
- **理由**: DD-LG-7。

## 5. 既存変更: `render-admin-app.ts` の `loginScreen`
- **before**: `describeLogin(..., { teamIdInput: ctx.ui.teamIdInput, rejected })` と `renderLogin({ description, teamIdInput, pinInput, showPin, verifying })`。
- **after**: `AdminRenderContext` に任意の `teamChoices?: TeamChoiceModel`（既定は `{ status: 'Idle', choices: [] }`。試験の組み立てが120か所あるため任意にする）を足す。`loginScreen` は、一覧を `{ id, name }` に写し、`resolveSelectedTeamId` で選択を決め、`describeLogin(..., { teamSelected: selected !== '', rejected })` と `renderLogin({ description, teams, selectedTeamId, pinInput, showPin, verifying })` を使う。
- **理由**: DD-LG-3・6。

## 6. 既存変更: `src/presentation/styles/admin.css`（ログインの選択欄）
- **after**: `.team-select`（幅 100%・`min-height: 56px`・`padding: 8px 12px`・`border: 2px solid var(--ctl)`・`border-radius: 10px`・`background: var(--bg)`・`color: var(--text)`・`font: inherit`）、`.team-select:disabled`（`background: var(--surface)`・`color: var(--text)`・`opacity: 1`・`-webkit-text-fill-color: var(--text)`。**薄くしない**＝コントラスト基準 UR-033 を保つ。iOS Safari は無効の選択欄の文字を既定で薄い灰色にするため、`-webkit-text-fill-color` で打ち消す）、`.team-select:focus-visible`（3px の枠線）、`.team-selected`（折り返す・`overflow-wrap: anywhere`・`font-weight: 700`）、`#team-choices-reload` は既存の `.btn.secondary`（高さ 48px 以上）を使う。
- **理由**: AC-010（タップ領域 48px 以上・コントラスト・横スクロールなし）。同じファイルのヘッダー・パドルの変更は [delta-design-header-paddle.md](./delta-design-header-paddle.md)。同一ファイルの変更は1つの親タスク（D-020）にまとめる。

## 7. 受入基準との対応（この分割ファイルの範囲）
AC-001＝DD-LG-1／AC-002＝DD-LG-1・DD-TC-2／AC-003＝DD-LG-1・7／AC-004＝DD-LG-6／AC-005＝DD-LG-3／AC-006＝DD-LG-4・9／AC-007＝DD-DB-3／AC-008＝DD-LG-8／AC-009＝（変更しない）／AC-010＝DD-LG-4・5・CSS／AC-011＝DD-DB-4／AC-012＝DD-LG-9。

