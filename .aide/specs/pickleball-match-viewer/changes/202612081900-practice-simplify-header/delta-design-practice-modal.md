# 差分設計: 名簿の⚙・✐のモーダル化と練習の下部画面の整理（REQ-C-002・003）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」と「新規追加の設計」より分割。対象: `practice-ui-state.ts`・`render-practice-roster.ts`・`render-practice-member-setting.ts`・`render-practice-modal.ts`（新規）・`handler-practice-settings.ts`・`handler-practice-roster.ts`・`handler-practice-modal.ts`（新規）・`handler-practice.ts`（モーダル・成績の入口）・`handlers.ts`・`render-practice.ts`（roster への入力）。型・関数の規則は delta-object-design.md 2〜4章。

## M-1: practice-ui-state.ts

### before
```
PRACTICE_VIEWS = ['play','roster','settings','standings'] as const
type PracticeView = (typeof PRACTICE_VIEWS)[number]
PracticeUiState { view, … editingMemberId, … swapMode, swapFirst, … settingsMemberId, settingsError }
```
### after
```
PRACTICE_VIEWS = ['play','roster','settings'] as const              // 下部タブ・記憶の許可リスト・practice-view 操作の許可リスト
SUSPENDED_PRACTICE_VIEWS = ['standings'] as const                    // 一時停止中の画面（画面から到達しない。コードは残す）
type PracticeView = (typeof PRACTICE_VIEWS)[number] | (typeof SUSPENDED_PRACTICE_VIEWS)[number]
type PracticeModal = { readonly kind: 'settings' | 'edit'; readonly memberId: string }
activePracticeModal(ui: Pick<PracticeUiState,'settingsMemberId'|'editingMemberId'>): PracticeModal | null
  // settingsMemberId があれば {kind:'settings'}、なければ editingMemberId があれば {kind:'edit'}、どちらもなければ null
PracticeUiState: フィールドは変更なし
```
### 変更理由
- 成績の画面のコードを残しつつ入口だけを外す（approach.md）。`PracticeView` を和にすると、`render-practice.ts` の `switch (ui.view)`・`handler-practice.ts` の `syncStandingsRefresh`・`render-tab-bars.ts` の `PRACTICE_TAB_LABELS` が網羅のまま型検査を通る。下部タブの項目・記憶の許可リスト・`practice-view` の許可リストは `PRACTICE_VIEWS` だけから導くため、再表示するときは `PRACTICE_VIEWS` に `'standings'` を足す1行で戻せる。
- モーダルの状態は新しいフィールドを足さず、既存の `settingsMemberId`（⚙）と `editingMemberId`（✐）から導く。状態の二重管理（新フィールドと既存フィールドの食い違い）を避け、`PracticeUiState` のシグネチャ変更を波及させない。「同時に開くのは1つだけ」はハンドラが保つ（M-4）。
- 後方互換: `PracticeView` の値の範囲は広がらない（変わらず4値）。`PRACTICE_VIEWS` を使う側（`handler-practice.ts`・`render-tab-bars.ts`・`screen-memory.ts`）は3値になる。

## M-2: render-practice-roster.ts・render-practice-member-setting.ts・render-practice.ts

### before
- `RosterRenderInput { roster, settings, ui }`。`renderMemberRow` は⚙が開いている人の行の下に `renderMemberSetting` のパネルを足す。`ui.editingMemberId` の人は `renderEditRow`（入力欄・性別・保存・取消の修正行）に置き換わる。⚙のボタンは `expanded: ui.settingsMemberId === id`。
- `renderMemberSetting` は先頭に `h3「〇〇さんの設定」`。
- `render-practice.ts` は `renderRoster({ roster, settings, ui })`。

### after
- `RosterRenderInput { roster, ui }`（`settings` を外す。モーダルが使う）。`renderMemberRow` は常に `li.practice-member-item > div.practice-member`（トグル・名前・⚙・✐・ゴミ箱）だけ。`ui.editingMemberId` による置き換えはしない。`renderEditRow` を削除する。
- `renderRowButtons`: ⚙・✐は `haspopup: 'dialog'`（`aria-haspopup="dialog"`）を付け、`expanded` は付けない。id・`data-action`・`aria-label` は変えない（⚙: `practice-member-gear-<id>`／`practice-settings-open`／「〇〇の対戦設定」、✐: `practice-member-edit-<id>`／`practice-member-edit-start`／「〇〇を修正」）。
- `renderAddForm`: 構造は変えない。余白は CSS（delta-design-css-layout.md C-1）で決める。DOM の順序は「label・input・性別ボタン・追加ボタン・失敗理由」のまま。
- `renderMemberSetting`: 先頭の `h3` を出さない（モーダルの `h2#practice-modal-title` が見出しを持つ）。他の項目・`id`・`data-*` は変えない。
- `render-practice.ts`: `renderRoster({ roster: record.roster, ui })`。

### 変更理由
AC-007・008（行の下に展開する表示を持たず、開閉で行の並びと高さが変わらない）。AC-009（⚙の項目は同じ）。AC-011（見出しはモーダルの `aria-labelledby`）。

## M-3: render-practice-modal.ts（新規）

- 公開: `PRACTICE_MODAL_ID = 'practice-modal'`、`PracticeModalInput { roster, settings, ui }`、`renderPracticeModal(input): HTMLDialogElement | null`（delta-object-design.md 2章）。
- 構造（⚙）:
  ```
  dialog#practice-modal.sheet.practice-modal[role=dialog][aria-modal=true][aria-labelledby=practice-modal-title][data-modal-kind=settings]
    div.practice-modal-body
      h2#practice-modal-title「〇〇さんの設定」
      renderMemberSetting({ member, setting: settings.get(member.id), others: 名簿の全員−本人, error: ui.settingsError })
    div.practice-modal-footer
      button#practice-modal-close.btn.secondary[type=button][data-action=practice-modal-close]「閉じる」
  ```
- 構造（✐）:
  ```
  dialog#practice-modal … [data-modal-kind=edit]
    div.practice-modal-body
      h2#practice-modal-title「〇〇を修正」
      form[data-form=practice-member-edit][novalidate]
        input#practice-edit-name[type=text][maxlength=20][autofocus][data-input=practice-edit-name][aria-label=「〇〇の新しい名前」][value=ui.editNameInput]（失敗時は aria-describedby=practice-edit-error）
        renderGenderButtons(ui.editGenderInput, 'edit')
        button#practice-edit-save.btn[type=submit]「保存」
        p#practice-edit-error.err.small[role=alert]（ui.editError があるときだけ）
    div.practice-modal-footer（同上の閉じるボタン）
  ```
- `autofocus` は、`showModal()` がフォーカスを移す先を入力欄にするために付ける（AC-012。⚙は先頭のスイッチ（最初のペアの種類）に `autofocus` を付ける。本文 `.practice-modal-body` はスクロールできるため、何も指定しないと Chrome が本文の div に初期フォーカスを置く）。
- 名前は `textContent`／`value` で入れる（HTML 文字列を使わない）。
- 開くのは `renderAdminApp` が `showModal()` を呼んだとき。閉じ方は M-5（Esc・外側タップ）と `practice-modal-close`。

## M-4: handler-practice-settings.ts・handler-practice-roster.ts・handler-practice-modal.ts（新規）

### before
- `openMemberSettings(ctx, id)`: 同じ人をもう一度選ぶと閉じる（`settingsMemberId` のトグル）。
- `startEditMember(ctx, id)`: 名簿の人の名前・性別を入力欄に入れて `editingMemberId` を立てる。
- `cancelEditMember(ctx)`: `clearEditing` して再描画。

### after
- `openMemberSettings(ctx, id)`: 名簿にいない人は無視（今のまま）。それ以外は `settingsMemberId = id.value`、`settingsError = null`、`editingMemberId = null`・`editNameInput = ''`・`editGenderInput = 'UNSET'`・`editError = null`（✐の状態を捨てる）、`ui.returnFocusKey = '#practice-member-gear-' + id.value`。再描画。トグルしない（開いている間は背景を操作できないため、同じ⚙は押せない）。
- `closeMemberSettings(ctx)`（追加）: `settingsMemberId = null`、`settingsError = null`。再描画。
- `startEditMember(ctx, id)`: 今の処理に加え、`settingsMemberId = null`・`settingsError = null`（⚙の状態を捨てる）と `ui.returnFocusKey = '#practice-member-edit-' + id.value`。
- `saveMember(ctx)`: 変更なし。成功なら `clearEditing`（＝モーダルが閉じる）。失敗なら `editError` を入れ、モーダルは開いたまま。
- `cancelEditMember(ctx)`: 変更なし（入力と失敗理由を捨てる）。
- `removeMember(ctx, id)`: 変更なし（開いているモーダルの人を消したときは状態を捨てる処理が既にある）。
- `closePracticeModal(ctx)`（`handler-practice-modal.ts`）: `activePracticeModal(ctx.ui.practice)` が `edit` なら `cancelEditMember(ctx)`、`settings` なら `closeMemberSettings(ctx)`、null なら何もしない。
- `ui.returnFocusKey` は閉じる操作では変更しない。開くときに入れた値が、閉じたあとの1回の描画でフォーカス復帰に使われる（delta-design-header-routing.md H-3）。

### 変更理由
AC-011（同時に1つ）・012（フォーカスの移動と復帰）・013（閉じる経路）・015（✐は破棄、⚙は自動保存で残る）。`closePracticeModal` を別ファイルにしたのは、roster と settings の2つのハンドラ群にまたがる操作を、どちらの責務にも寄せないため。

## M-5: handler-practice.ts・handlers.ts（モーダルの振り分けと閉じる操作）

### before
- `dispatchRoster`: `practice-member-edit-cancel` を `cancelEditMember` へ。`dispatchPlay`: `practice-redo`・`practice-swap-start`・`practice-swap-pick`・`practice-swap-cancel`。`practice-view`: 下部画面を切り替えて再描画。
- `handlers.ts` の `onCancel`: `event.target instanceof HTMLDialogElement` なら `closeDialog`（`ui.dialog` を閉じる）。`onClick`: `data-action` を持つ要素だけを扱う。

### after
- `dispatchRoster`: `practice-member-edit-cancel` の case を削除（`cancelEditMember` の import は `handler-practice-modal.ts` 側に移る）。`practice-modal-close` を扱うため、`dispatchPracticeAction` の先頭近くで `closePracticeModal(ctx)` を呼ぶ（扱ったら true）。
- `practice-view`: 切り替えに加えて `ctx.ui.practice.swapFirst = null`（AC-040）。許可リストは3値の `PRACTICE_VIEWS`（`standings` を指す `data-view` は無視される）。
- `handlers.ts` の `onCancel`: `event.target` が `id === PRACTICE_MODAL_ID` の `HTMLDialogElement` なら `closePracticeModal(actionContext)`、それ以外の `HTMLDialogElement` は今のとおり `closeDialog(actionContext)`。どちらも `event.preventDefault()`（ブラウザの既定の閉じ方を使わず、状態から描き直す）。
- `handlers.ts` の `onClick`: 先頭で、`event.target` が `id === PRACTICE_MODAL_ID` の `HTMLDialogElement` そのもの（＝暗い背景のクリック。モーダルの余白を 0 にしているため、中身のクリックは子要素が target になる）で、かつ押し始め（`pointerdown`・`mousedown` の capture リスナーで記録）も dialog 自身だったときだけ `closePracticeModal(actionContext)` を呼んで終わる（欄で文字を選ぼうと押し始めて背景で離すと click の target が共通の祖先の dialog になるため、入力を壊さないよう閉じない。判定のあと記録は false へ戻す）。
- `handlers.ts` の `refresh()`: `route !== 'practice'` または `ui.practice.view !== 'play'` のとき `ui.practice.swapFirst = null`（AC-040。切替・他画面への移動で解除）。

### 変更理由
AC-013（閉じるボタン・Esc・外側タップ）。`dialog` 要素への直接クリックだけを背景のクリックと見なす方法は、`<dialog>` の `::backdrop` のクリックが dialog 要素を target とする仕様を使う（余白のない dialog にすれば内側のクリックと混ざらない）。
