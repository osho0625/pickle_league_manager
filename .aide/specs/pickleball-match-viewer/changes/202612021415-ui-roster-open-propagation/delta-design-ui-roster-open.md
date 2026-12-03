# 差分設計: 運営画面・名前選択の変更（名簿の自動作成・OPEN の伝播。REQ-C-004・REQ-C-005）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割
> 対象（プレゼンテーション層。関数群）: 運営 `src/presentation/admin/` の `render-settings.ts`・`render-import.ts`・`render-dialog.ts`・`render-edit.ts`・`settings-form.ts`・`handler-forms.ts`・`handler-actions.ts`・`handlers.ts`・`ui-state.ts`・`messages.ts`、閲覧 `src/presentation/viewer/render-picker.ts`・`handlers.ts`（`isRosterName`）。画面の見た目・文言は delta-gui-design.md。「今ここ」の文言置換は delta-design-now-here-text.md、V-ALL は delta-design-all-court-table.md。実装コードは書かない。

## 変更対象1: A-SETTINGS（名簿入力欄の廃止。AC-005）
| ファイル | before | after |
|---|---|---|
| `settings-form.ts` | `SettingsFormValues` が `team1Roster`・`team2Roster`（テキストエリアの値）を持つ。`settingsValuesOf(event)` が `event.roster.team1/team2` を改行でつなぐ。`isSettingsDirty` が名簿の差も判定。`splitRosterText`・`normalizedRoster` | `team1Roster`・`team2Roster` を削除。`settingsValuesOf` は名簿を含まない。`isSettingsDirty` は名簿の比較を持たない（イベント名・チーム名・開始時刻・試合の長さ・コート数のみ）。`splitRosterText`・`normalizedRoster` を削除。`Roster.parse` を使わなくなる |
| `ui-state.ts` | `SettingsUiState.rosterWarning: string \| null` | 項目を削除 |
| `render-settings.ts` | 名簿欄（`rosterRow`・チーム別のテキストエリア2つ・注記 `ROSTER_NOTE`）、`rosterWarning` を表示する `banner` | 名簿欄・注記・`rosterWarning` の表示を削除。チーム名の入力欄・時刻プレビューは残す。表示用の `props` から `rosterWarning` も削除 |
| `handler-forms.ts` | 設定保存時に名簿が変わっていれば `saveRoster`（`splitRosterText`）を呼び、`missingFromRoster` から警告文を作って `newSettingsState` の `extras.rosterWarning` に入れる。`newSettingsState(snapshot, extras)` の `extras` は `rosterWarning`・`statusText`。以下も名簿欄に依存する: `ISSUE_KEYS`（22行）が `team1`・`team2` を含む／欄名→指摘キーの変換 `issueKeyOf`（110〜116行。`team1Roster`→`team1`、`team2Roster`→`team2` とそのコメント「名簿は `team1`・`team2`」）／`rosterChanged`（147〜150行。`splitRosterText` で名簿の差を判定）と関連コメント | 名簿の保存・警告の処理を削除し、`saveSettings` だけを呼ぶ。`extras` は `statusText` のみ。**削除**: `ISSUE_KEYS` の `team1`・`team2`（`new Set([...SETTING_FIELDS])` のみにする）、`issueKeyOf` の名簿欄の分岐（関数ごと不要になるなら削除。欄名がそのまま指摘キーになる）、`rosterChanged`、関連コメント、`splitRosterText` の import |
| `render-settings.ts` | 冒頭の JSDoc と `SettingsProps.issues` のコメント（10行: 「欄ごとの指摘（キーは欄の識別子。名簿は `team1`・`team2`）」）、名簿欄の描画 | 10行のコメントから「名簿は `team1`・`team2`」を削除し、冒頭の JSDoc から名簿欄・`rosterWarning` の記述を削除 |
| `messages.ts` | `messageOfIssue` のコメント（92行）「名簿のように行番号（`params.line`）があれば『N行目: 』を付ける」。`params.line` を読む処理（99〜100行）と、`DUPLICATE` の `case`（84行） | **実装WFで次を確認する**: `params.line`・`DUPLICATE`（名簿の重複の指摘）を他の画面（取込の指摘は `messageOfImportIssue` で別系統）で使っていなければ、`params.line` の処理と該当コメントを削除する。他で使っていれば、コメントの「名簿のように」だけを実情に合わせて修正する（新RPC の `field: roster` の指摘は変更対象2の `messageOfIssue` の規則〔A-7〕で表示するため、`DUPLICATE` の `case` を新RPC の表示に使う場合は残す）。確認結果は実装WFのレポートに記録する |
| `handlers.ts` | 入力欄 `team1Roster`・`team2Roster` のフィールド登録（40・41行付近） | 登録を削除 |
- 変更理由: AC-005（運営の試合設定画面に名簿の入力欄を設けない。チーム名の欄は残る）。名簿は取込で作られ、別の保存操作は無くなる。UR-027 の注記は A-IMPORT に移す（変更対象2）。
- 後方互換: UI の項目の削除のみ。保存した設定の内容（`saveSettings` の引数）は変わらない。

## 変更対象2: A-IMPORT（出場者の件数・注記・警告の廃止）
| 項目 | before | after |
|---|---|---|
| 解析サマリ（`render-import.ts`） | 行数・ラウンド数・使用コート数 | 追加: 出場者（`report.summary.rosterCount`。表示例「出場者 38名」）。試合表が解析できない（`rosterCount` が0）ときは出さない |
| 注記（新規） | （注記は A-SETTINGS の名簿欄にあった） | 取込画面の上部（ファイル選択の下）に1行: 「名簿は取り込んだ試合表の名前から自動で作ります。表示名（ニックネーム可）で入力してください」。情報色（`--info`）。UR-027 |
| 警告一覧（名簿が未登録のときの案内を含む） | `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED`・`NAME_DUPLICATE_IN_ROUND`。`ROSTER_EMPTY_SKIPPED` の文言は「名簿が未登録のため、名前の照合は行いません。設定タブで名簿を登録できます」（これが「名簿が未登録のときの案内」と同じもの） | `NAME_DUPLICATE_IN_ROUND` のみ。警告が無ければ警告欄を出さない。**「名簿が未登録のときの案内」は独立した行・表示としては存在しない**（`ROSTER_EMPTY_SKIPPED` の警告に統合されていた表示であり、`ROSTER_EMPTY_SKIPPED` の削除とともに**廃止**する） |
| エラー一覧 | 列欠け・コート超過など | 追加: `ROSTER_TOO_LARGE`（「名簿の上限（100名）を超えています（出場者 {count}名）。試合表の名前を見直してください」）。1件でもあれば確定ボタンは無効（既存の動作）。**サーバーが `VALIDATION`（`field: roster`・`code: TOO_LONG`）で拒否したとき（取込の保存時の二重防御。C-5）も、取込前の画面エラーと同じ文言**（`ROSTER_TOO_LARGE` の文言。`{count}` はサーバーの `params.count`、無ければ「100名を超えています」の形）で表示する |
| 取込確定後の表示（`render-import.ts` 18・71行、`handler-forms.ts` 72行、`ui-state.ts`） | 「取り込みました（Nラウンド）。」＋「進行へ」リンク。`AdminUiState.importResultRounds: number \| null`（`ui-state.ts` 48行・初期値73行、`render-admin-app.ts` 139行の props 渡し、`render-import.ts` 18行の `resultRoundCount`・71行の表示、`handler-forms.ts` 34行のリセットと72行の代入） | 「取り込みました（Nラウンド・出場者 M名）。」。**`importResultRounds` を `importResult: { rounds: number; rosterCount: number } \| null` に一本化する**（`ui-state.ts` 48・73行、`render-admin-app.ts` 139行、`render-import.ts` 18行の props `resultRoundCount` → `result`・71行、`handler-forms.ts` 34行〔`null` へのリセット〕・72行〔`ui.importResult = { rounds: result.value.roundCount, rosterCount: result.value.rosterCount }`〕を変更）。M は `ImportCommitResult.rosterCount` |
| 上書き確認（DLG-1）の文言と `render-import.ts` 24行の `OVERWRITE_NOTICE`（取込画面の上書き注意の常時表示） | DLG-1: 「…画面上の修正（名前変更・OPEN・休憩者割当）は破棄されて上書きされます」。`OVERWRITE_NOTICE`（`render-import.ts` 24行）: 「このイベントには試合表があります。取り込むと画面上の修正（名前変更・OPEN・休憩者割当）は破棄されます」 | DLG-1: 「…画面上の修正（名前変更・OPEN・休憩者割当・欠席者の記録）は破棄されて上書きされます」。**`OVERWRITE_NOTICE` も DLG-1 と同じ「（名前変更・OPEN・休憩者割当・欠席者の記録）」に変える**（2か所の文言を食い違わせない。`render-dialog.ts` の DLG-1 の文言と同じ定数を共有するかは実装WFで判断してよい） |
| `messages.ts`（`messageOfImportIssue`） | `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` の文言 | 2つの `case` を削除。`ROSTER_TOO_LARGE` を追加（上のエラー文言）。`NAME_DUPLICATE_IN_ROUND` は変更なし |
| `messages.ts`（`messageOfIssue(issue, fieldLabel)`。サーバーの VALIDATION の表示。A-7） | `issue.code`（`OUT_OF_RANGE`・`TOO_LONG`・`REQUIRED`・`INVALID_CHAR`・`RESERVED_WORD`・`DUPLICATE`・`INVALID_FORMAT`）だけで文言を選ぶ（`baseIssueMessage`）。`field` は範囲の単位（`matchMinutes`）・コート数の専用文言（`courtCount`）にだけ使う。呼び出し元は、設定保存の欄（`render-settings.ts`）・名前の入力（`handler-actions.ts` 178行）・ダイアログの入力（`handler-support.ts` 178行）。取込の保存失敗（`kind: 'Validation'`）は `messageOfOperationError` の汎用「入力内容を確認してください」 | 新RPC（`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`）が返す VALIDATION の `field`（`roster`・`slots`・`previousAbsentFromRound`・`name`）も、利用者向けの文言で表示できるようにする。**`field` を見る分岐を `messageOfIssue` に追加する**: ①`roster`＋`TOO_LONG` → 上の `ROSTER_TOO_LARGE` と同じ文言（C-5。`params.count` があれば「出場者 {count}名」を含める）、②`roster`＋`DUPLICATE`・`INVALID_FORMAT`、`slots`、`previousAbsentFromRound` → 「入力内容に誤りがあります（再読み込みしてやり直してください）」（専用文言。名簿・枠の内部形式はクライアントが組み立てた値であり、運営の入力ミスではないため）、③`name` → 既存の名前の指摘の文言（`code` による既存の分岐）、④**未知の `field`**（上のどれでもなく、既存の呼び出し元の欄でもないもの）は汎用文言「入力内容に誤りがあります（再読み込みしてやり直してください）」。内部の項目名・コードは画面に出さない。取込の保存失敗（`Validation`）の表示は、`issues` を `messageOfIssue` に通す（`issues` が無い場合は従来の汎用文言）ように変える |
- 変更理由: AC-001（名簿の自動作成）・AC-006（名簿照合の警告を外す）・U-4（注記を取込画面へ）・approach.md 未決事項(b)（100名超過のエラー）。

## 変更対象3: A-EDIT（OPEN の伝播の案内・欠席者の除外）
| 項目 | before | after |
|---|---|---|
| DLG-4（名前操作メニュー。`render-dialog.ts`） | 「名前を変更」「消してOPENにする」の2択。`ButtonSpec`（39行）は `text`・`action`・`variant`・`autofocus`・`disabled`・`type` を持ち、`button(spec)`（48行）は `aria-describedby` を付けられない。`frame(title, body, actions)` は見出し→`body`→`actions`（`div.two.dialog-actions`）の順に並べる | 同左。説明文は **`body`（`actions` の前）に `<p class="sub small" id="dlg4-open-note">以降のラウンドの同じ名前も OPEN になります</p>` として置く**（`--sub` 色。ボタン群の外に置くので、2択のボタンの並び〔`two`〕を崩さない）。**`ButtonSpec` に `describedBy?: string` を追加**し、`button(spec)` が `describedBy` があれば `aria-describedby` 属性（値は説明文の id）を付ける。「消してOPENにする」のボタンに `describedBy: 'dlg4-open-note'` を指定する（他のボタンの動作・既存の `aria-describedby`〔入力欄の `DIALOG_ERROR_ID`〕は変更なし）。説明文の id はダイアログ内で一意（`DIALOG_ERROR_ID` などと重ならない名前） |
| OPEN 化の実行（`handler-actions.ts` の `openSlot`） | `withBusy(ctx, ref, () => editService.openSlot(snapshot, ref))`。成功後は Undo トースト（5秒）が出る | 実行は同じ。成功し `outcome.openedSlotCount > 0` のとき、`ctx.notify` で「R{n}以降の{名前}の枠を{N}件OPENにしました」（`kind: 'ok'`。{n} は起点のラウンド、{名前} は OPEN にする前の名前。Undo トーストは従来どおり出る）。`openedSlotCount` が0（すでに OPEN）のときは通知しない |
| DLG-5（名前変更）の候補（`openRenameDialog`） | `rosterNames: snapshot.event.roster.allNames()` | `rosterNames: snapshot.event.roster.activeAt(ref.round)`（そのラウンドで欠席でない人。`ref` は `dialogContext`（`kind: 'slot'`）の枠） |
| DLG-5 の警告（`rosterWarningOf`・`changeDialogText`・`renameSlot` の通知） | `NOT_IN_ROSTER_TEXT`（「名簿にない名前です」）のみ。名簿が空なら照合しない。通知は `NOT_IN_ROSTER` か `DUPLICATE_IN_ROUND` の最初の1件 | 追加: `ABSENT_TEXT`（「この人は欠席として記録されています」）。`rosterWarningOf(ctx, draft)` は、名簿が空でなく名簿に無ければ `NOT_IN_ROSTER_TEXT`、名簿にあり `isAbsentAt(name, ref.round)` なら `ABSENT_TEXT`、どちらでもなければ空。`renameSlot` の保存後の通知も `EditWarning` の `ABSENT_PLAYER` を `ABSENT_TEXT` に対応づける。警告があっても保存はできる（R7。専用の欠席取消の操作は設けない） |
| DLG-6（休憩者割当）の候補（`openSlotDialog`） | `editService.restPlayersOf(snapshot, ref.round)` | 同じ呼び出し。結果が欠席者を除いたものになる（`EventSnapshot` の変更の結果）。0名のときの文言は変更なし |
| 休憩者の行（`render-edit.ts`・V-ALL の休憩） | `snapshot.restPlayersOf(round)` | 同じ呼び出し。欠席者は含まれない |
| Undo（`undoLast`）・OPEN 化の実行（`openSlot`） | `UNDO_LABEL_IMPORT = '試合表の取込'` で取込の Undo を判定。OPEN 化の Undo は「元に戻しました」 | `undoLast` の取り消しの呼び出し・ラベルによる取込の判定は変更なし（OPEN 化のラベルは `RestoreOpenSlotsOperation.label = '枠のOPEN化'`）。通知の組み立てだけを変える。**一部の枠が戻せなかったとき（RPC は成功し `skippedCount > 0`）は例外にならず**（判断済み C-2）、通知は**1件にまとめる**（QA1回目 D-1: 通知欄 `ui.notice` は1件だけを持ち、`ctx.notify` は上書きするため、`undo()` の中で別に通知すると、直後の「元に戻しました」で消える）。方式: ①`AdminUiState` に `undoSkipped: boolean`（初期値 false。`ui-state.ts` 48行付近・初期値73行付近）を追加する。②`handler-actions.ts` の `openSlot` は `editService.openSlot(snapshot, ref, onUndoSkipped)` に、`onUndoSkipped = (): void => { ctx.ui.undoSkipped = true; }`（通知は出さず、フラグを立てるだけ）を渡す。③`undoLast` は、`undo.undoLast` を呼ぶ前に `ctx.ui.undoSkipped = false` にし、`'Undone'` で `reload` したあとの通知を次のとおりにする: `ctx.ui.undoSkipped` が真なら `{ text: '元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした', kind: 'info' }`、偽なら従来どおり（取込なら「元の試合表に戻しました」、それ以外は「元に戻しました」。`kind: 'ok'`）。通知のあとフラグを false に戻す。`UndoRegistry` は成功として操作を破棄する（再試行させない）。RPC 自体の失敗（通信・PIN）は既存の `messageOfOperationError` のまま（操作を保持し、期限内なら再試行できる） |
- 変更理由: AC-001〜008（OPEN 化の伝播・Undo・欠席者の除外・名前変更と割当は1枠のみ）。名前の変更・休憩者の割当に伝播の説明は出さない（AC-005・008）。

## 変更対象4: V-PICK（閲覧ページの名前選択。AC-002）
| ファイル | before | after |
|---|---|---|
| `render-picker.ts` | `teamSection` がチームごとに見出し（`h3.team-heading`）と名前の一覧（`ul.name-grid`）を作る。名前が1人もいないチームは出さない | 見出しを出さず、`view.names`（`PickerView` の1つの一覧）を `ul.name-grid`（2列）の1つに並べる。名簿が空（`rosterEmpty`）のときは従来の案内「名簿が登録されていません。運営にお問い合わせください」。`nameButton`（選択中は「✓」と `aria-pressed`）は変更なし。ボタンの `id` は `name-{連番}`（従来どおり）。`TEAM_CLASSES`・`teamSection` を削除 |
| `viewer.css` | **左線は `.team-heading` のみ**（284〜287行: `padding-left: 8px; border-left: 6px solid currentcolor`）。`.team1`・`.team2`（23〜29行）は**文字色だけ**（`color: var(--team1)`・`var(--team2)`）で、左線ではない。`.team1`・`.team2` はヘッダーのチーム名（`.viewer-teams`）でも使われる | `.team-heading` のルール（284〜287行）を削除する。`.team1`・`.team2`（文字色）は**ヘッダーで使うので残す**（値は `--team1`・`--team2` の白テーマ値になる）。V-PICK 側は `render-picker.ts` の `TEAM_CLASSES`（6行）と、見出し要素のクラス `team-heading ${TEAM_CLASSES[...]}`（30行）を削除する（`teamSection` ごと廃止） |
| `handlers.ts`（`isRosterName`） | `buildPicker(...).teams.some((team) => team.names.some(...))` | `buildPicker(...).names.some((entry) => entry.name.equals(name))`（delta-design-all-court-table.md の `handlers.ts` の項と同じ変更） |
- 変更理由: チームの区別を持たない名簿（AC-002）。欠席者も一覧に出る（UR-003 の判定を働かせるため）。

## 変更対象5: 設計書に記載する画面仕様（関数仕様書 function-spec-admin-page.md・function-spec-viewer-page.md への反映内容）
| 関数 | 変更 |
|---|---|
| `renderSettings`・`isSettingsDirty`・`settingsValuesOf` | 名簿の項目を削除（変更対象1） |
| `splitRosterText` | 削除 |
| `renderImport`・`messageOfImportIssue` | 出場者・注記・`ROSTER_TOO_LARGE`・2つの警告の削除（変更対象2） |
| `renderDialog`（DLG-4・5・6） | 説明文・候補・警告（変更対象3） |
| `renderPickerSheet` | 1つの一覧（変更対象4） |
| `renderAllTable`（新規） | delta-design-all-court-table.md |
| 関数件数 | viewer 17→18件、admin 23→22件（delta-program-structure.md 3章の注記と同じ。設計同期で数え直す） |

## テスト観点（実装WFのテスト設計へ）
- A-SETTINGS: 名簿欄が描画されない／チーム名欄は残る／保存時に `saveSettings` だけが呼ばれる／`isSettingsDirty` が名簿に依存しない。
- A-IMPORT: 出場者の件数表示／注記の表示／名簿照合の警告が出ない／101名で `ROSTER_TOO_LARGE` が出て確定が無効／取込後の Undo（上書き前の試合表と名簿に戻る。実サービス経由の統合試験は後日）。
- A-EDIT: DLG-4 の説明文／OPEN 化後の通知（件数）／すでに OPEN の枠では通知なし／DLG-5 の候補と警告（欠席者・名簿外・重複）／DLG-6 の候補が欠席者を含まない／名前変更・割当が1枠だけを変える。
- 追加の観点（C-2・C-5・A-7・E-4）: OPEN 化の Undo で `skippedCount > 0` のとき、通知欄に1件の通知「元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした」（`info`）が出て、直後に別の通知で上書きされない・例外・競合メッセージにならない（`onUndoSkipped` はフラグ `undoSkipped` を立てるだけ。`skippedCount` が0なら従来の「元に戻しました」。次の Undo にフラグが残らない）／サーバーの `roster`＋`TOO_LONG` 拒否が `ROSTER_TOO_LARGE` と同じ文言になる／未知の `field` が汎用文言になる／取込完了表示の出場者数（`importResult`）／`OVERWRITE_NOTICE` と DLG-1 の文言が同じ項目名／DLG-4 の「消してOPENにする」ボタンの `aria-describedby` が説明文の id を指す。
- V-PICK: チーム見出しが無い／名簿の全員（欠席者を含む）が1つの一覧／選択中の「✓」。

## 設計同期の記録（実装WF Step10・W1/W2 で追記）
- `messageOfIssue` の「既存の呼び出し元の欄」: 実装は `CODE_MESSAGE_FIELDS`（`eventName`・`teamName`・`team1Name`・`team2Name`・`playerName`・`name`・`startTime`・`matchMinutes`・`courtCount`・`currentRound`）に含まれる欄だけを `code` ベースの文言にし、`roster`（`TOO_LONG` 以外）・`slots`・`previousAbsentFromRound`・`matches`・`position`・未知の欄は汎用文言「入力内容に誤りがあります（再読み込みしてやり直してください）」にした。サーバーが返す既存の欄（`supabase/migrations/20261201100400_rpc_admin.sql` の `field`）は `eventName`・`team1Name`・`team2Name`・`startTime`・`matchMinutes`・`courtCount`・`roster`・`matches`・`position`・`name` で、`roster`・`matches`・`position` 以外はすべて `code` ベースの欄に含めた。
- `messages.ts` の `params.line`・`DUPLICATE` の確認結果（D-039）: `params.line` を付けていたのは `Roster.parse`（削除）だけだったため、`params.line` の処理とコメントを削除した。`DUPLICATE` の `case`（「同じ名前が重複しています」）は、`ValidationIssueCode` を網羅する `switch` の戻りの型のために残した（`code` ベースの欄では現在発生しない）。
- 取込の保存失敗（`kind: 'Validation'`）の表示で `issues` を `messageOfIssue` に通す変更は、`messages.ts` ではなく取込完了・失敗を扱う `handler-forms.ts`（D-047）で行う（`messageOfOperationError` の `Validation` の文言は変えない）。
- `ui-state.ts`: `importResult` の型は設計どおり `{ rounds: number; rosterCount: number } | null` をインラインで持つ（別名の型は作らない）。

### 設計同期の記録（実装WF Step10・W3/W4 で追記）
- 名簿の上限の定数（D-039 の `messages.ts`）: W2 では `ROSTER_LIMIT = 100` を presentation に重複して持っていたが、W3/W4 の確認で `Roster.MAX_MEMBERS` の参照に直した。根拠: program-structure.md 5章の import ルールは presentation から `src/domain/**` を「値オブジェクトの参照のみ」で許可しており、`Roster` は値オブジェクト（layered-architecture.md）で、読むのは公開定数だけ（メソッド呼び出しなし）。`eslint.config.js` の `presentation/admin` の許可リストにも `domain/` がある。`npm run lint`・`messages.test.ts`（61件）で確認した。
- DLG-4（D-040）: 説明文は `<p class="sub small" id="dlg4-open-note">` を `body` に置き、`ButtonSpec.describedBy` で「消してOPENにする」だけに `aria-describedby` を付けた。設計どおり（差分なし）。

### 設計同期の記録（実装WF Step10・W5/W6 で追記）
- A-IMPORT（変更対象2）: 取込画面の注記（`ROSTER_NOTE`）は、既存の `.notice.info`（`admin.css`。情報色の囲み）を使い、新しいスタイルは足さなかった（`<p class="notice info">`。ファイル選択欄の直後）。取込完了の表示用の props は `result: { rounds; rosterCount } | null`（`importResult` と同じ形。別名の型は作らない）。`OVERWRITE_NOTICE` は DLG-1 と同じ項目名に直した（定数は共有せず、2か所に同じ文言を置いた）。
- A-SETTINGS（変更対象1）: `settings-form.ts` の `SettingsFormValues` から名簿の2欄を削除し、`splitRosterText`・`normalizedRoster` を削除した。`handler-forms.ts`（D-047）・`handlers.ts`（D-049）の参照は後続のタスクが直す（W6 完了時点では型エラーが残る）。

## 設計同期の記録（実装WF Step10・W9/W10 で追記）
- `handler-forms.ts`: 取込の保存失敗（`Validation`）の通知を、関数 `notifyImportValidation(ctx, error)` に切り出して export した（設計の「issues を messageOfIssue に通す」を、サーバーを要さず試験するため）。`issues` の最初の1件を `messageOfIssue(issue, '試合表')` の文言にし、`issues` が無ければ `messageOfOperationError` の汎用文言（「入力内容を確認してください」）にする。従来は `attempt` が `Validation` を通知しないため、取込の保存失敗は何も表示されなかった。
- `handler-actions.ts`: ①`rosterWarningOf(ctx, draft)` のシグネチャは変えず、欠席の判定に使う枠は `ctx.ui.dialogContext`（`kind: 'slot'`）の `ref.round` から読む（スロットのコンテキストが無いときは欠席の警告を出さない）。②OPEN 化の通知の {名前} は、開いている DLG-4 の `currentName`（OPEN にする前の名前）を使う（`closeDialog` の前に読む）。③`renameSlot` の保存後の通知は、`EditWarning` から文言への対応表（`EDIT_WARNING_TEXT`。`Record<EditWarning, string>`）にし、警告の種類が増えたら型検査で漏れを検出できるようにした。④`undoLast` は、取り消しの前にフラグ `undoSkipped` を下ろし、`'Undone'` のとき真なら「元に戻しました。一部の枠は…」（`info`）、偽なら従来の文言を出し、通知のあとにフラグを下ろす。
- `render-picker.ts`: `PickerView.names` を1つの `ul.name-grid` にし、ボタンの `id` は `name-{連番}`。`viewer.css` の `.team-heading` は D-061 で削除済み。
- `handlers.ts`（運営）: 設定欄の登録（`SETTINGS_FIELDS`）から `team1Roster`・`team2Roster` を削除。入力イベントで名簿欄の名前が来ても無視される。
- 既存ファイルの大きさ: `handler-actions.ts` は変更前から200行を超えていた（357行）。本変更で約385行になった。設計が `handler-actions.ts` に操作をまとめているため、分割は本変更の範囲に含めない（code-quality-review 2 の WARNING。要判断）。
- 試験で確かめられない範囲: OPEN 化の通知（件数）・`undoSkipped` が立った取り消しの通知・`renameSlot` の `ABSENT_PLAYER` の通知は、ゲートウェイの成功の応答が要る。接続できないホストを向く実ブラウザ試験では、失敗側（通知が出ない・フラグが残らない）だけを確かめた。成功側は統合試験（D-013・D-015）と手動試験 MT-024 に委ねる（delta-design-rollout-tests.md のリスク R10）。
