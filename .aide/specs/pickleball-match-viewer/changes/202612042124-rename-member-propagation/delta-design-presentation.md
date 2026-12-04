# 差分設計: プレゼンテーション（DLG-9・名前変更の流れ・通知・メッセージ）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」「修正対象の差分設計」「GUI差分」より分割
> `main.ts`・`render-admin-app.ts`・`handlers.ts`・`handler-support.ts`・`handler-forms.ts` は**変更しない**（確認済み: `MatchTableEditService` のコンストラクタ引数は増えず、ダイアログの描画・Escape・Enter・フォーカス復元は種別に依らない汎用処理）。

## E-1. 名前変更の流れ（before→after）

| 段階 | before | after |
|---|---|---|
| DLG-4「名前を変更」→ DLG-5 | 入力欄＋名簿候補。名簿に無い名前は警告「名簿にない名前です」 | 変更なし。警告の文言のみ「名簿にない名前です。保存すると名簿に加わります」（AC-004。名簿が空のときは従来どおり警告なし） |
| DLG-5「保存」 | `renameSlot` が1枠だけ保存し、警告を通知欄に出す | `saveRename`（`handler-rename.ts`）が `editService.planRename` で判定: ①`unchanged`→ダイアログを閉じるだけ（RPCも通知もなし。AC-010）②`direct`→従来どおり保存（範囲 `SLOT`。AC-009）③`choose`→DLG-9 へ進む（DLG-5 を置き換える。保存はまだしない。AC-005）。名前の不正は DLG-5 の入力欄の下に出す（従来どおり `settleInputDialog`） |
| DLG-9 の選択 | — | 3つの選択肢のいずれかで `chooseRenameScope` が `editService.renameSlot(snapshot, ref, 新しい名前, scope, onUndoSkipped)` を呼ぶ。「キャンセル」は何も保存せず閉じる（AC-005）。保存中は二重確定を無視（`ui.busy` と DLG-9 の `busy`） |
| 成功の通知 | 警告があれば先頭の1件を `info` で表示 | E-3 の文言。取り消しトースト「『名前の変更』を取り消せます（あと N秒）」＋「元に戻す」（`UndoRegistry` の既存表示。全範囲で出る。AC-020） |
| 失敗 | `Conflict` は汎用文言＋最新を再取得 | 拒否（重複・欠席・名簿が上限）は E-4 の専用文言（通知欄）。ダイアログは閉じる。何も保存されない（AC-015・016・003） |

## E-2. 新規: ダイアログ DLG-9「どこまで変更しますか」

- **型**: `DialogProps` に `{ kind: 'DLG-9'; slotLabel: string; originalName: string; newName: string; originRound: number; fromRoundCount: number; allCount: number; busy: boolean }` を追加。`DialogContext`（`ui-state.ts`）に `{ kind: 'rename-scope'; ref: SlotRef; newName: string }` を追加。`renderDialog` の `switch` と `confirmDialog` の `switch` に `'DLG-9'` を足す（網羅は型検査で漏れを検出する）。`confirmDialog` の `DLG-9` は何もしない（`DLG-4` と同じ。選択は `data-action`）。
- **画面（gui-design.md 2.14 に行を追加）**:
  - 見出し「どこまで変更しますか」。本文1行目（`p.selected-name`）「{旧名} → {新しい名前}」。2行目（`p.sub.small`）「{slotLabel}。同じ名前の枠がほかにもあります」。
  - 選択肢（本文内の `.choice-list`。各選択肢＝ボタン＋その下の補足1行〔`p.sub.small`。ボタンの `aria-describedby`〕）:
    1. 「この枠だけ」— 補足「ほかの{旧名}の枠・名簿・欠席の記録は変わりません」
    2. 「このラウンド以降の{旧名}（{N}件）」— 補足「{旧名}はR{n}から欠席になります」
    3. 「すべてのラウンドの{旧名}（{M}件）」— 補足「{旧名}は名簿から外れます」
  - ボタンの `data-action="rename-scope"`・`data-scope="SLOT|FROM_ROUND|ALL"`。取り消し側はキャンセル（`dialog-cancel`。既定フォーカス。誤って確定させないため DLG-1 と同じ）。
  - N・M は起点の枠を含む（REQ-C-002）。名前は `textContent` で入れる（`innerHTML` は使わない。既存の `h()` を使う）。
- **CSS（`admin.css`。既存の `.btn`・`.sub`・`.small` を再利用し、足りない並びだけを追加）**: `.choice-list`（縦に並べる `display: grid; gap: 12px; margin: 0 0 16px`）と、その中のボタンを幅いっぱい・高さ56px以上にする1ルール。配色は既存の変数（白テーマ固定。`all-screens-theme` の網羅に DLG-9 を含める）。**実装で確定した補足（design-sync DS-4）**: ボタンの1ルールは `.choice-list .btn { width: 100%; min-height: 56px; margin: 0 0 4px; }`（`.btn` の既定の上下余白 8px を、補足1行を近づけるため下 4px に詰める）。新しい色・変数は足していない。
- **a11y**: `<dialog aria-labelledby>`（既存の `frame`）。ボタンは `aria-describedby` で補足に結びつく。タップ領域は48px以上。

## E-3. 通知（`handler-rename.ts` の `renameNoticeOf`。純粋な文言組み立て）

| 範囲 | 文言（`kind`） |
|---|---|
| `FROM_ROUND` | 「R{n}以降の{旧名}の枠を{件数}件、{新}に変更しました」＋（欠席を記録したとき）「。{旧名}はR{n}から欠席になりました」（`ok`） |
| `ALL` | 「すべてのラウンドの{旧名}の枠を{件数}件、{新}に変更しました」＋（名簿から外したとき）「。{旧名}を名簿から外しました」（`ok`） |
| 共通の追記 | 名簿へ追加したとき「。{新}を名簿に加えました」。`SLOT` では範囲の文は付けず、名簿へ追加したときは「{新}を名簿に加えました」（`info`）。警告 `ABSENT_PLAYER`・`DUPLICATE_IN_ROUND` があれば先頭の1件を「。」で続ける（`NOT_IN_ROSTER` は「名簿に加えました」で置き換えるため重複して出さない） |
| 何も言うことがない | `SLOT` で名簿追加・警告とも無し → 通知なし（従来どおり） |
| 取り消しの結果 | 既存の「元に戻しました」。一部の枠が戻せなかった・名簿を戻せなかったとき「元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした」（既存の `undoSkipped` を共有。`RestoreRenameOperation.onSkipped` が立てる） |

- **実装で確定した補足（design-sync DS-9。W6・D-013）**: `renameNoticeOf(target: RenameTarget, outcome: EditOutcome): AdminNotice | null`。`RenameTarget = { scope; originalName; newName; originRound }`（範囲は選んだ値）。`outcome.renamedSlotCount` が 0（他の端末が先に変更した）なら通知しない。警告の文言の表は `Record<EditWarning, string \| null>`（`NOT_IN_ROSTER` は null）として `handler-rename.ts` に置く。`ABSENT_TEXT`（「この人は欠席として記録されています」）も `handler-rename.ts` へ移し、`handler-actions.ts` の `rosterWarningOf` はそれを import する（`handler-rename.ts` が `handler-actions.ts` を import しないようにして循環を避ける）。

## E-4. メッセージ（`messages.ts` `messageOfOperationError` の `Conflict` 分岐）

| `error.code` | 文言（`action: 'reload'`） |
|---|---|
| `NAME_ALREADY_IN_ROUND` | 「R{先頭のラウンド} にはすでに{名前}さんがいます」。ラウンドが複数のときは「（ほか{件数−1}ラウンド）」を続ける（例:「R5 にはすでに佐々木さんがいます（ほか2ラウンド）」） |
| `NAME_ABSENT_IN_ROUND` | 「{名前}さんはR{先頭のラウンド}で欠席として記録されています」＋複数のとき「（ほか{件数−1}ラウンド）」。`NAME_ALREADY_IN_ROUND` と同じ組み立て |
| `ROSTER_FULL` | 「名簿がいっぱい（{Roster.MAX_MEMBERS}名）のため、新しい名前に変更できません。試合表・名簿は変わっていません」 |
| 上記以外の `Conflict` | 従来どおり（「他の運営者の変更により操作できませんでした。最新の内容を表示しています」） |

- 内部コード・スタック・SQLエラー文を文言に含めない（system-requirements.md 6.4）。`error.conflict` が無い（形不正）ときは `Conflict` の汎用文言へ戻す。
- `reflectError`（既存）が `action: 'reload'` で最新を再取得する。`settleInputDialog`（DLG-5 の直接保存で `ROSTER_FULL` になった場合）は `Conflict` ＝ダイアログを閉じる（既存の動作）。

## E-5. ファイルの配置

| ファイル | 区分 | 内容 |
|---|---|---|
| `src/presentation/admin/handler-rename.ts`（新規） | 追加 | `saveRename(ctx)`（DLG-5 の保存）・`chooseRenameScope(ctx, element)`（`data-scope` を検証〔3値以外は無視〕して保存）・`renameNoticeOf(...)`。`handler-support.ts` の `withBusy`・`attempt`・`closeDialog`・`requireSnapshot` を使う。`handler-actions.ts` は既に386行で200行超のため、これ以上増やさない |
| `src/presentation/admin/handler-actions.ts` | 変更 | `renameSlot` を `handler-rename.ts` の `saveRename` への再エクスポート（`export { saveRename as renameSlot }`）に置換（`handler-dispatch.ts`・既存試験の import を変えない）。`EDIT_WARNING_TEXT`・`DUPLICATE_TEXT` を `handler-rename.ts` へ移す。`NOT_IN_ROSTER_TEXT` の文言を改める（`rosterWarningOf` が使うため残す）。行数は減る |
| `src/presentation/admin/handler-dispatch.ts` | 変更 | `confirmDialog` に `case 'DLG-9': return;`、`dispatchSessionAndEditAction` に `case 'rename-scope': void chooseRenameScope(ctx, element); return true;`。import に `chooseRenameScope` を追加 |
| `src/presentation/admin/render-dialog.ts` | 変更 | `DialogProps` に DLG-9、`renameScopeDialog`（新）と `switch` の分岐。既に215行で200行超（本変更で約260行）。ヘルパー（`frame`・`button`・`cancel`）を共有するため同じファイルに置く。分割は本変更の範囲外（要判断。pending-issues に記録しない: 既存の超過が悪化するだけで不具合ではない） |
| `src/presentation/admin/ui-state.ts` | 変更 | `DialogContext` に `rename-scope` |
| `src/presentation/admin/messages.ts` | 変更 | E-4 |
| `src/presentation/styles/admin.css` | 変更 | E-2 の CSS（2ルール） |
| `mockups/admin-edit.html` | 変更しない | 使い捨ての設計確認用（program-structure.md 第8章）。画面仕様の正は gui-design.md |

- **実装で確定した補足（design-sync DS-10。W6・D-013）**: DLG-9 の選択で保存に失敗したときの扱い。拒否（重複・欠席・名簿が上限）と競合・PIN 無効などは、通知欄に文言を出してダイアログを閉じる（E-1 のとおり）。通信の失敗（`messageOfOperationError` の `action` が `retry`）だけは、DLG-9 を開いたまま（`busy` を戻して）同じ選択肢で再試行できるようにする（DLG-5 の `settleInputDialog` が通信の失敗で開いたままにするのと同じ扱い）。

## E-6. 取り消しの結線（`handler-rename.ts`）
- `onUndoSkipped` は `ctx.ui.undoSkipped = true`（`openSlot` と同じ）。`undoLast`（既存）は `label === '試合表の取込'` だけを特別扱いするため**変更不要**。取り消し後の再取得（`workspace.reload()`）・「元に戻しました」の通知は既存どおり。
