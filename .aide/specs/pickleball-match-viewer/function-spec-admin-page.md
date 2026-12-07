# 関数仕様書: admin-page

> 本書は設計WFフェーズ8の関数部分の内側処理（object-designer-prompt.md, mode: phase8_function_spec, 対象成果物: admin-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。

## 概要

- 対象プログラム成果物: admin-page（program-artifact-list.md #2）
- 設計モデル: 関数部分（layered-architecture.md 確定判定: 混合構成の関数部分＝プレゼンテーション層。クラス化部分は object-design-admin-page-application.md / object-design-admin-page-infrastructure.md）
- 上流成果物（設計入力）: gui-design.md（A-LOGIN〜A-EVENTS・A-DLG・イベント制御表3.3・共通UIルール4章）、usecases（UC-011〜039）
- 採用プラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。エントリは `admin/index.html`。ハッシュルーティング。qrcode は運営ページのみ（QR描画関数が動的importで読み込む）。配置先（確定はphase10）: `src/presentation/admin/`。
- 設計時の考慮事項（仕様拡張の可能性）: 画面（タブ）の追加はルート定義＋描画関数の追加。文言は `messages` に集約。Undo対象が増えてもトースト表示関数は `UndoRegistry.pending` の結果を描くだけで変更不要。
- 方針（viewer-pageと共通）: (1)判断・変換（純粋関数）と描画・ハンドラ（DOM）を分ける。(2)動的文字列は `textContent`/`createElement` 経由のみで、`innerHTML` を使わない（`h` 関数。viewer-page の `h` と同じ仕様を admin 側に持つ。ページ間でコードを共有しない＝相互依存の禁止のため。重複は小さく許容する。AI判断）。(3)アクセシビリティ・UI規則は gui-design.md 4章（`<dialog>`・フォーカストラップ・Escape・`role="status"`/`"alert"`・タップ領域48px以上）。(4)保存系ボタンは処理中は無効化し二重送信を防ぐ。(5)通信系エラー後は必ず `AdminWorkspace.reload()` を実行してから再操作させる。

## 関数一覧

| # | 関数名 | 区分 | 役割（1文） |
|---|---|---|---|
| 1 | `main` | 起動 | コンポジションルート。具象クラスを組み立て、セッションを復元し、画面を描画する |
| 2 | `parseAdminHash` | 純粋 | ハッシュと認証状態から表示画面を決める（未認証は常にA-LOGIN） |
| 3 | `describeLogin` | 純粋 | A-LOGINの状態（エラー文言・残り回数・ロック秒・ボタン有効）を決める |
| 4 | `messageOfOperationError` | 純粋 | `AdminOperationError` を利用者向けの日本語メッセージにする |
| 5 | `messageOfIssue` | 純粋 | `ValidationIssue` を欄ごとのエラー文言にする（UC-033） |
| 6 | `messageOfImportIssue` | 純粋 | `ImportIssue` を「N行目: 〜」形式の文言にする（UC-015） |
| 7 | `isSettingsDirty` | 純粋 | A-SETTINGSの入力が保存済みの値から変わっているかを判定する（DLG-8） |
| 8 | `splitRosterText` | （削除） | 変更WF 202612021415 で削除（運営の名簿入力の廃止。名簿は取込で自動作成される） |
| 9 | `buildTemplateCsv` | 純粋 | 取込専用CSVの雛形（ヘッダー行つき）を生成する（UR-008） |
| 10 | `buildPublicViewerUrl` | 純粋 | 閲覧ページの固定URLを現在のURLから組み立てる（UR-025） |
| 11 | `h` | DOM補助 | 要素を `textContent`・属性で安全に作る（`innerHTML` を使わない） |
| 12 | `renderAdminApp` | 描画 | ヘッダー・ステータス行・タブバー・本文・トーストを描き直す |
| 13 | `renderLogin` | 描画 | A-LOGIN（PIN入力・表示切替・エラー・ロックのカウントダウン） |
| 14 | `renderProgress` | 描画 | A-PROGRESS（現在ラウンド・前へ/次へ・ラウンドチップ・組み合わせ） |
| 15 | `renderEdit` | 描画 | A-EDIT（ラウンドチップ・コートカード・名前枠・OPEN枠・休憩者行） |
| 16 | `renderImport` | 描画 | A-IMPORT（ファイル選択・雛形・サマリ・出場者数・注記・エラー/警告（名簿に無い名前の警告は廃止）・プレビュー・確定ボタン・上書きバナー） |
| 17 | `renderSettings` | 描画 | A-SETTINGS（設定入力・時刻プレビュー・保存。名簿入力は変更WF 202612021415 で廃止） |
| 18 | `renderShare` | 描画 | A-SHARE（QR・URL・コピー・PNG保存・前日確認ガイド） |
| 19 | `renderEvents` | 描画 | A-EVENTS（イベント一覧・現在イベント・新規作成・閲覧） |
| 20 | `renderDialog` | 描画 | DLG-1〜DLG-9（確認・入力・範囲選択ダイアログ）を種別で描く（DLG-9 は変更WF 202612042124 で追加） |
| 21 | `renderUndoToast` | 描画 | 「元に戻す」トースト（5秒/10秒）を描く |
| 22 | `renderQrCode` | 描画 | 閲覧ページURLのQRを `<canvas>` に描く（qrcodeを動的import） |
| 23 | `bindAdminHandlers` | イベント | 各操作のハンドラを登録する（サービスの呼び出しと結果表示） |

## 各関数の仕様

型の前提: `AdminSessionModel`・`AdminOperationError`・`WorkspaceModel`・`ImportPreview` は object-design-admin-page-application.md、`ValidationIssue`・`ImportIssue`・`RoundOverview` 等は object-design-shared-logic-domain.md。

### 1. `main`
- **役割**: 起動処理（コンポジションルート）。
- **引数**: なし。**戻り値**: `void`。
- **副作用**: `readConnectionConfig`→`SupabaseClientFactory.create`。`SupabaseEventRepository`・`SupabaseMatchTableRepository`・`SupabaseEventChangeNotifier`・`SupabaseAdminCommandGateway`・`SessionStorageAdminPinStore`・`SheetJsMatchTableFileParser`（`loadSheetJs` に動的importを渡す）を生成し、`AdminSession`・`AuthorizedCommandExecutor`・`AdminWorkspace`・`MatchTableImportService`・`MatchTableEditService`・`RoundSwitchService`・`EventAdminService`・`UndoRegistry` に注入。`session.restore()`、`workspace.start()`、各 `subscribe` から `renderAdminApp`、`hashchange` 購読、1秒ごとの `session.tick`（ロック表示用。ロック中のみ動作）。ログアウト時に `undo.clear()`。QR描画関数 `renderQrCode` はここから注入する（ポートは設けない。YAGNI）。
- **例外**: `ConfigurationError`・想定外例外は全画面の設定エラー表示（キー・URLの値は出さない）。
- **依存**: 上記クラス群。**テスト観点**: 実ブラウザで起動、環境変数欠落時の設定エラー表示、`vendor` のSheetJSが運営ページのみに含まれること（バンドル解析）。

### 2. `parseAdminHash`
- **引数**: `hash: string`、`isLoggedIn: boolean`。**戻り値**: `'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events'`。未認証なら常に `login`。認証済みで不明・空は `progress`。ログイン画面（認証済みで `#/login`）は `progress`。
- **副作用/例外/依存**: なし。**テスト観点**: 7ルート×認証有無（gui-design.md F7・F17）。

### 3. `describeLogin`
- **引数**: `model: AdminSessionModel`、`now: Date`、`pinInput: string`、`communicationError: boolean`。**戻り値**: `{ message: string \| null; severity: 'error' \| 'info' \| null; lockSeconds: number; canSubmit: boolean }`。
  - `Locked`: 「PINの入力に複数回失敗したため、{N}秒後に再試行してください」・`canSubmit=false`。
  - `LoggedOut` かつ `remainingAttempts` あり: 「PINが正しくありません（あと{N}回で60秒間ロックされます）」。
  - `notice==='PinRejected'`: 「PINが確認できませんでした。再度入力してください」（UC-031）。
  - `communicationError`: 「接続できませんでした。通信を確認して再試行してください」。
  - `canSubmit`: `Verifying`・`Locked` でなく、PINが8文字以上（`AdminSession` と同じ形式）のとき true。
- **副作用/例外**: なし。**依存**: `AdminSession.remainingLockSeconds` と同じ計算。**テスト観点**: gui-design.md 2.7・UC-012の全文言の完全一致、ロック中・残り回数。

### 4. `messageOfOperationError`
- **引数**: `error: AdminOperationError`。**戻り値**: `{ message: string; action: 'relogin' \| 'retry' \| 'reload' \| 'none' }`。
  - `PinRejected`→relogin（A-LOGINへ。UC-031）。`Locked`→relogin（秒数付き）。
  - `Validation`→欄ごとの文言は `messageOfIssue` が担当。全体メッセージは「入力内容を確認してください」。
  - `Conflict`→reload「他の運営者の変更により操作できませんでした。最新の内容を表示しています」。ただし名前変更の拒否は `error.code` で専用文言にする（変更WF 202612042124）: `NAME_ALREADY_IN_ROUND`→「R{先頭のラウンド} にはすでに{名前}さんがいます」（複数ラウンドは「（ほか{N−1}ラウンド）」を続ける）、`NAME_ABSENT_IN_ROUND`→「{名前}さんはR{先頭のラウンド}で欠席として記録されています」（同）、`ROSTER_FULL`→「名簿がいっぱい（100名）のため、新しい名前に変更できません。試合表・名簿は変わっていません」。`error.conflict` が無い（形不正）ときは汎用文言。
  - `Communication`→retry「保存できませんでした（通信エラー）。もう一度お試しください」。`serviceSuspected` が true のときは「サービスが一時停止している可能性があります」を併記（UC-032 AF-2）。
  - `ServiceUnavailable`→none（「サービスを利用できません。運営の管理者に連絡してください」。`PIN_NOT_SET` は「運営PINが設定されていません」）。`Unexpected`→retry「保存できませんでした。もう一度お試しください」。`NotLoggedIn`→relogin。
- **副作用/例外/依存**: なし。内部コード・スタックを文言に含めない（system-requirements.md 6.4）。**テスト観点**: 全8種別。

### 5. `messageOfIssue`
- **引数**: `issue: ValidationIssue`、`fieldLabel: string`。**戻り値**: `string`。例: `OUT_OF_RANGE`（試合の長さ）→「1〜60分で入力してください」、`TOO_LONG`→「{上限}文字以内で入力してください」、`REQUIRED`→「入力してください」、`INVALID_CHAR`→「使用できない文字が含まれています」、`RESERVED_WORD`→「OPEN は名前に使えません」、`DUPLICATE`→「同じ名前が重複しています」、`COURT_IN_USE`（コート数）→「試合表で使用中のコートがあるため、{N}面未満にはできません」。範囲値は `params` から取る。
- **変更WF 202612021415（A-7・C-5）**: 新RPC（`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`）の VALIDATION の `field` を見る分岐を追加する。`roster`＋`TOO_LONG` → `ROSTER_TOO_LARGE` と同じ文言（`params.count` があれば「出場者 {count}名」）。`roster`＋`DUPLICATE`・`INVALID_FORMAT`、`slots`、`previousAbsentFromRound`、未知の `field` → 汎用文言「入力内容に誤りがあります（再読み込みしてやり直してください）」（内部の項目名・コードは画面に出さない）。`name` は既存の名前の文言。取込の保存失敗（`kind: 'Validation'`）は `issues` を `messageOfIssue` に通して表示する（`issues` が無ければ従来の汎用文言）。
- **副作用/例外/依存**: なし。**テスト観点**: 全 `code`、gui-design.md 2.11の例「1〜60分で入力してください」。

### 6. `messageOfImportIssue`
- **引数**: `issue: ImportIssue`。**戻り値**: `string`。`rowNumber` があれば「{N}行目: 」を先頭に付ける。例: `COURT_INVALID`→「3行目: コート番号が不正です」（gui-design.md 2.10の例）、`COURT_OVER_LIMIT`→「コート数（{N}面）を超えています」、`ROUND_MISSING`→「ラウンド{N}の試合がありません」、`MISSING_COLUMN`→「必須の列がありません: {列名}」、`ENCODING_SUSPECT`→「文字化けの疑いがあります。ファイルをUTF-8またはExcelのCSVで保存し直してください」、`ROSTER_TOO_LARGE`→「名簿の上限（100名）を超えています（出場者 {count}名）。試合表の名前を見直してください」。（`NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` は変更WF 202612021415 で削除）
- **副作用/例外/依存**: なし。**テスト観点**: 全 `code`、行番号の有無。

### 7. `isSettingsDirty`
- **引数**: `draft: SettingsDraftAndRoster`（欄の現在値）、`saved: Event`。**戻り値**: `boolean`。欄の文字列を正規化（前後空白・NFKC）して保存済みの値と比較。**副作用/例外/依存**: なし。**テスト観点**: 空白だけの違いはdirtyにしない。

### 8. `splitRosterText`（削除）
- 変更WF 202612021415 で削除した（運営の名簿入力の廃止。`settings-form.ts` の `SettingsFormValues` からも `team1Roster`・`team2Roster` を削除し、`isSettingsDirty` は名簿を比較しない）。

### 9. `buildTemplateCsv`
- **引数**: なし。**戻り値**: `string`。UTF-8（BOM付き。ExcelでそのままUTF-8として開けるように）。1行目 `ラウンド,コート,ペア1,ペア2`、続けて記入例2行（`1,A,選手A・選手B,選手C・選手D` と `1,B,選手E・選手F,OPEN`）。改行はCRLF。**副作用/例外/依存**: なし。
- **テスト観点**: 生成したCSVを `SheetJsMatchTableFileParser` に通すとヘッダーが認識されること（雛形が取込仕様と一致する）。

### 10. `buildPublicViewerUrl`
- **引数**: `locationHref: string`（運営ページの現在のURL）。**戻り値**: `string`。運営ページ `…/pickle_league_manager/admin/` の `admin/` 以降（クエリ・ハッシュ含む）を除いたルート（`…/pickle_league_manager/`）。末尾は `/`。**副作用/例外**: 不正なURLは `TypeError`。**依存**: `URL`。**テスト観点**: 本番（GitHub Pages）URL・開発（`localhost:5173/admin/`）・末尾スラッシュなし。

### 11. `h`
- viewer-page の `h` と同一仕様（`textContent` と許可属性のみ。`on*` 属性・`javascript:` の `href` を拒否）。**テスト観点**: 名前・チーム名に `<img src=x onerror=alert(1)>` を含むデータを描画しても実行されない。

### 12〜21. 描画関数

| 関数 | 引数 | 戻り値 | 副作用 | 例外 | 依存 |
|---|---|---|---|---|---|
| `renderAdminApp` | `root`、`ctx: {session: AdminSessionModel; workspace: WorkspaceModel; route; pending: {label; remainingMs} \| null; uiState}` | `void` | `root` を置き換える（フォーカス・スクロール位置を保持）。未認証はA-LOGINのみ。認証済みはヘッダー（イベント名▼・ログアウト）・ステータス行（「現在ラウンド: R3 19:41 ・ 試合表更新 HH:MM」（未開始は「現在ラウンド: --」））・本文・下部タブバー（`role="tablist"`）・トースト | 描画例外は捕捉してERRORログ、エラー表示で代替 | 各描画関数、`formatClock`、`TimeOfDay.format` |
| `renderLogin` | `desc: ReturnType<describeLogin>`、`handlers` | `HTMLElement` | なし | なし | `h` |
| `renderProgress` | `snapshot: EventSnapshot`、`overview: RoundOverview \| null`、`handlers`、`busy: boolean` | `HTMLElement` | なし。端のボタンは `disabled`。保存中はスピナーと無効化 | なし | `h` |
| `renderEdit` | `snapshot`、`selectedRound: number`、`handlers`、`busyRef: SlotRef \| null` | `HTMLElement` | なし | なし | `RoundOverviewBuilder` の結果を表示。試合表なしは「試合表がありません。取込タブから登録してください」 |
| `renderImport` | `preview: ImportPreview \| null`、`state: 'idle' \| 'analyzing' \| 'saving' \| 'done' \| 'undone'`、`snapshot`、`handlers` | `HTMLElement` | なし | なし | `messageOfImportIssue`。既存試合表ありのときは上書き事前注意バナーと確定ボタン文言「上書きして取り込む」。エラーまたは未選択の間は確定ボタン `disabled` と理由の補助文 |
| `renderSettings` | `snapshot`、`draft`、`issues: Record<string, ValidationIssue[]>`、`remoteChanged: boolean`、`handlers` | `HTMLElement` | なし | なし | `messageOfIssue`、`EventAdminService.previewSchedule` の結果（時刻プレビュー）。`remoteChanged` なら「他の運営者が設定を変更しました。保存すると上書きされます」 |
| `renderShare` | `publicUrl: string`、`handlers` | `HTMLElement` | なし（QR描画は `renderQrCode`） | なし | `h` |
| `renderEvents` | `summaries: EventSummary[]`、`reviewing: EventSnapshot \| null`、`handlers` | `HTMLElement` | なし。0件は「イベントがありません。新規作成してください」。過去イベント閲覧は読み取り専用（`RoundOverviewBuilder` の結果を運営ページ内の読み取り専用の表示（全ラウンドの組み合わせ）で表示。閲覧ページの V-ALL は変更WF 202612041255 で廃止されたため「V-ALL と同形式」の参照を改めた。表示は変えない。UC-027） | なし | `h` |
| `renderDialog` | `kind: 'DLG-1'〜'DLG-8'`、`props`、`handlers` | `HTMLDialogElement` | なし。表示時にフォーカスをダイアログ内に閉じ込め、Escapeで閉じ（キャンセル扱い）、閉じたら呼び出し元へフォーカスを戻す。危険操作（DLG-1）はキャンセルが既定フォーカス | なし | `h`。DLG-1は現在の試合表（ラウンド数・最終更新時刻）と新しい試合表（ラウンド数）を併記。DLG-5は名簿候補ボタンと名簿外警告。DLG-6は休憩者0名で「割り当て可能な休憩者がいません」 |
| `renderUndoToast` | `pending: {label; remainingMs} \| null`、`onUndo` | `HTMLElement \| null` | なし。`role="status"`・「元に戻す」ボタン（ラベルは文字） | なし | `h` |

- **テスト観点（共通）**: gui-design.md 2.6〜2.14のUI要素表と1対1に要素が存在すること、360px幅で横スクロールがないこと（プレビュー表を除く）、状態表示（初期・保存中・完了・エラー）。

### 22. `renderQrCode`
- **引数**: `canvas: HTMLCanvasElement`、`url: string`。**戻り値**: `Promise<void>`。`await import('qrcode')` を初回のみ行い、`QRCode.toCanvas(canvas, url, {errorCorrectionLevel: 'M', margin: 4, width: 280, color: {dark: '#000000', light: '#FFFFFF'}})`。白地・黒モジュール・余白付き（gui-design.md A-SHARE・UC-028）。誤り訂正はM固定（印刷用の選択肢はYAGNIとして設けない。AI判断）。
- **副作用**: canvas描画。**例外**: 生成失敗は `Error` を送出（呼び出し側が捕捉し「QRコードを作成できませんでした。URLをコピーして共有してください」を表示してURL表示を継続）。**依存**: `qrcode` 1.5.4系（動的import）。
- **テスト観点**: 実ブラウザで描画し、別のQR読取手段（実機カメラ）で読み取れること（実装WFの実機確認）。

### 23. `bindAdminHandlers`
- **引数**: `ctx: { services: {...}; session; workspace; undo; rerender; showDialog }`。**戻り値**: `Unbind`。
- **処理（イベント制御表3.3に1対1）**: ログイン（`session.login`。成功でA-PROGRESSへ、失敗は `describeLogin` で表示）、ログアウト、「次へ/前へ」（`RoundSwitchService.next/previous`→成功で `undo` のトースト）、ラウンドチップ（DLG-2→`jumpTo`）、名前枠タップ（DLG-4）→「名前を変更」（DLG-5→保存で `saveRename`〔`editService.planRename` で判定: 同じ名前＝閉じるだけ／旧名の枠が1つ＝`SLOT` で保存／2つ以上＝DLG-9 へ〕→DLG-9 の選択（`rename-scope`）で `chooseRenameScope`→`editService.renameSlot(snapshot, ref, 名前, scope, onUndoSkipped)`。成功時は `renameNoticeOf` の通知と取り消しトースト〔`名前の変更`・5秒〕。拒否は通知欄に専用文言を出してダイアログを閉じ、通信の失敗は DLG-9 を開いたまま再試行できる。DLG-9 の「キャンセル」「Esc」は何も保存しない。`handler-rename.ts`）／「消してOPENにする」（`openSlot`。確認なし・Undoトースト。起点以降の同名の枠へ伝播し、通知欄に「R{n}以降の{名前}の枠を{N}件OPENにしました」を出す。Undo で一部が戻せなかったときは「元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした」の1件の通知）、OPEN枠（DLG-6→`assignRestPlayer`）、ファイル選択（`MatchTableImportService.analyze`）、取込確定（既存ありならDLG-1→`commit(preview, true)`）、取込Undo、設定入力（`previewSchedule`・検証）、設定保存（`saveSettings`。名簿保存は変更WF 202612021415 で廃止）、未保存でタブ移動/イベント名タップ（DLG-8）、QR画像保存（canvas→PNG）、URLコピー（`navigator.clipboard`。失敗時は選択状態にして手動コピーを促す）、新規イベント作成（DLG-7。`crypto.randomUUID()` で作成操作ごとに1回採番して再試行でも同じ値を渡す）、現在イベントにする（DLG-3→`setCurrentEvent`）、過去イベント閲覧（`loadForReview`）、雛形ダウンロード（`buildTemplateCsv`→`Blob`）。
- **エラー処理**: すべてのサービス呼び出しを `try/catch`。`AdminOperationError` は `messageOfOperationError` で表示し、`action` に従う（`relogin`→A-LOGIN、`reload`/通信系→`workspace.reload()`、`retry`→入力を保持したまま再操作可）。ダイアログ内で `Conflict` が起きたらダイアログを閉じて最新を表示する。想定外の例外はERRORログ。
- **副作用**: 上記サービス経由のRPC・ファイル保存（Blob）・クリップボード。**例外**: 外へ送出しない。**依存**: アプリケーション層の全サービス。
- **テスト観点**: UC-011〜039の基本フローを、実ブラウザ＋試験用Supabaseで通しで確認（正常・PIN無効・ロック・通信断・競合）。時刻（Undo期限）の判定は `now` を渡してアプリケーション層で試験済みのため、ここでは表示のみ確認。

## 外部連携の技術的実装情報

| カテゴリ | 内容 |
|---|---|
| 外部ライブラリ | qrcode 1.5.4系（MIT。`toCanvas`。誤り訂正レベルM。動的import）。公式READMEの表では、画面表示ならL〜M、印刷物で汚れが想定されるならQ〜Hが目安（tech-investigation/qrcode-library.md） |
| 参考ドキュメント（URL） | https://github.com/soldair/node-qrcode 、 https://docs.sheetjs.com/docs/getting-started/installation/frameworks （企画WF tech-investigation で参照済み） |
| 未確認事項 | `navigator.clipboard` のiOS Safariでの権限挙動は実装WFで確認する |

## 実装WFでの設計同期（フェーズ7: 運営ページ プレゼンテーション。2026-12-05）

実装・レビューで判明した、設計との差分を実装側に合わせて追記した（いずれも軽微。ユーザー事前承認指示「確認は不要。最後まで回し切ること」に基づきAIが安全側で判断）。関数の役割・一覧（23関数）は不変。

| # | 対象 | 設計への追記内容 | 理由 |
|---|---|---|---|
| 1 | 描画関数（12〜20）の引数 | 描画関数は `handlers` 引数を取らず、操作を `data-action`（クリック）・`data-form`（送信）・`data-input`（入力）の属性で表す。`bindAdminHandlers` が `#app` で委譲して受ける。`renderLogin(props)` などは設計の引数から `handlers` を除き、`LoginProps` 等の値の入れ物を1つ受ける | 閲覧ページ（`bindHandlers`）と同じ方式に揃える。再描画でリスナーを付け直さずに済み、テストで描画とハンドラを分けられる |
| 2 | `renderAdminApp` | 引数を `(root, ctx)` とする。`ctx` は `session`・`workspace`・`route`・`now`・`pending`・`ui`（画面状態 `AdminUiState`）・`publicUrl`・`previewSchedule`・`drawQr`。`drawQr`（`renderQrCode`）は `main` から注入する。QR描画の失敗は画面内で捕捉し、canvasを隠して案内文を出す。再描画しても、フォーカス・入力欄の選択範囲・スクロール位置を維持し、ダイアログを閉じたあとは開いた要素へフォーカスを戻す。本文の取得状態: スナップショットなし＋読込中＝スケルトン、通信失敗＝「再読み込み」、現在イベントなし＝イベント管理への案内、取得済みで更新失敗＝警告バナー | 設計の「描き直す」の具体化 |
| 3 | 画面状態 `AdminUiState` | PIN入力・表示切替・編集ラウンド・保存中・通知・取込プレビュー・設定の入力・閲覧中イベント・ダイアログと確定対象・フォーカス戻り先をまとめた可変の入れ物を `ui-state.ts`（`createAdminUiState`）に置く。PINは入力中の値を保持するだけで、保存せず、DOM の属性・文字列にも出さない | 閲覧ページの `ViewerUiState` と同じ位置づけ |
| 4 | 1秒ごとの更新 | PINロックのカウントダウン（`session.tick`）と取り消しトーストの残り秒は、`main` ではなく `bindAdminHandlers` の1秒タイマーが進める。取り消しトーストの残りがなくなる回の再描画も行う | 描画とタイマーを1か所に置く。`main` は組み立てだけにする |
| 5 | ダイアログ（`renderDialog`） | `<dialog>` を返し、呼び出し側（`renderAdminApp`）が `showModal()` する。DLG-5・DLG-7 は入力のたびに作り直さず、エラー欄（`#dialog-error`）・名簿外の警告欄（`#dialog-warning`）の文言だけを差し替える。DLG-5 の名簿外の警告は入力中に判定する（空の名簿は照合しない）。DLG-7 の `eventId` はダイアログを開いたとき1回だけ採番し、再試行でも同じ値を使う（キャンセルして開き直すと新しい値） | 入力欄のフォーカス・文字入力を壊さない。冪等な再送 |
| 6 | 未保存の確認（DLG-8） | 設定タブに未保存の入力があるまま別画面へのハッシュ移動が起きたら、ハッシュを `#/settings` へ戻してから DLG-8 を出す。「破棄して移動」で入力を捨てて元の移動先へ進み、「とどまる」で入力を保つ。入力状態は設定タブを開いている間だけ保持し、離れると破棄する | 戻るボタン・タブ・イベント名リンクのどれで移動しても同じ確認にする |
| 7 | 設定の保存 | 変更があった側だけ保存する（欄＝`saveSettings`、名簿＝`saveRoster`）。検証エラーは欄の直下に出し、1つでも指摘がある間と保存中は保存ボタンを無効にする。入力で該当欄の指摘を消す。欄の識別子は `eventName`・`team1Name`・`team2Name`・`startTime`・`matchMinutes`・`courtCount`、名簿は `team1`・`team2`（設計同期（フェーズ6）#7 と一致）。設定欄の保存が失敗したら名簿は保存しない。他の運営者が設定を変更していたとき（`revision` が入力開始時と異なる）は警告バナーを出し、入力は保つ。保存後は保存済みの値から入力状態を作り直し、「保存しました」を出す | UC-024・033、後勝ち |
| 8 | `messageOfIssue` | `courtCount` の `OUT_OF_RANGE` で下限が2以上のときは、使用中コートの指摘（「試合表で使用中のコートがあるため、N面未満にはできません」）とする（`ValidationIssueCode` に新しい種別を足さないため。設計同期（フェーズ6）#7 の `params.min` を使う）。名簿の指摘は `params.line` で「N行目: 」を付ける。`splitRosterText` が空行を除くため、この行番号は空行を除いた行の番号になる | 設計どおり（空行除去）。行番号の意味を明記 |
| 9 | A-EVENTS | 一覧の各カードに、現在イベント（「表示中」）に加えて編集対象（「編集中」）のバッジを出す。「現在イベントにする」は、確定後に編集対象も同じイベントにする。新規作成後は編集対象を新しいイベントにして設定タブへ進む | 運営者が今どのイベントを編集しているか分かるようにする |
| 10 | 保存状態の表示 | A-EDIT の「保存しました HH:MM」は2秒後に消す（gui-design.md 2.9）。通知（`AdminNotice`）は6秒（エラーは10秒）で消す | 設計の表示時間 |
| 11 | ファイル分割 | `handlers.ts` を、保存系の共通処理 `handler-support.ts`・操作 `handler-actions.ts`（認証・ラウンド・編集・イベント・取り消し・共有）・`handler-forms.ts`（取込・設定）・`handler-dispatch.ts`（`data-action` の振り分け・ダイアログ確定）に分け、画面状態 `ui-state.ts`・フォーカス維持 `focus-memory.ts` を追加した。`render-progress.ts` の `pairElement`・`renderOverviewBody` は A-EVENTS の閲覧表示と共有する。関数の追加はなく、`program-structure.md` の `presentation/admin/` は18ファイルから24ファイルになる | 1ファイル200行以下の目安（program-structure.md 第3章）。責務ごとの分離 |
| 12 | 試験 | DBに接続しない範囲（画面表示・入力検証・ダイアログ・エラー表示・QR描画・通信失敗時の挙動）は実ブラウザ試験（接続できないホストを向いた実のサービス一式。`tests/support/admin-handler-kit.ts`）で確かめる。保存の成功・取り消し・他端末の反映・取込の上書き・未保存確認の実動作は `handlers.integration.browser.test.ts`（試験用Supabase。実行は PENDING-001 で保留） | モック禁止（layered-architecture.md） |
| 13 | 変更WF 202612021415（名簿の自動作成・OPEN の伝播・白テーマ・「今ここ」の文字の削除） | ①A-SETTINGS: 名簿欄・注記・`rosterWarning`・`splitRosterText`・`normalizedRoster`・`rosterChanged` を削除（関数件数は admin 23→22）。②A-IMPORT: 解析サマリに出場者（`report.summary.rosterCount`）、取込画面の注記（`.notice.info`）、`ROSTER_TOO_LARGE`、警告は `NAME_DUPLICATE_IN_ROUND` のみ、取込完了表示は `importResult: {rounds, rosterCount}`（`importResultRounds` を置換）、DLG-1・`OVERWRITE_NOTICE` に「欠席者の記録」。③A-EDIT: DLG-4 に説明文「以降のラウンドの同じ名前も OPEN になります」（`ButtonSpec.describedBy` で `aria-describedby`）、OPEN 化後の通知（件数）、`ABSENT_TEXT`（「この人は欠席として記録されています」）、DLG-5 の候補は `roster.activeAt(ref.round)`、`AdminUiState.undoSkipped`（Undo で一部が戻せなかったとき `undoLast` が1件にまとめて通知）。④ステータス行・進行画面の見出し・DLG-2 の文言を「現在ラウンド」に置換。`handler-actions.ts` は変更前から200行を超えており（357行→約385行）、設計が操作をまとめているため分割は本変更の範囲外（要判断）。⑤`messages.ts`: `params.line` の処理を削除、`DUPLICATE` の `case` は網羅のために残した。 | 設計: changes/202612021415-ui-roster-open-propagation/delta-design-ui-roster-open.md・delta-design-now-here-text.md |
| 14 | 変更WF 202612042124（名前の変更の範囲選択と名簿・欠席の伝播） | ①`renderDialog` に DLG-9（どこまで変更しますか。選択肢3つ＝`data-action="rename-scope"`・`data-scope="SLOT\|FROM_ROUND\|ALL"`、キャンセルが既定フォーカス。名前は `textContent`）を追加（関数件数は不変）。②`messageOfOperationError` の `Conflict` を、名前変更の拒否3コードで専用文言に出し分け（上の #4）。③`bindAdminHandlers` の名前変更の流れを `handler-rename.ts`（新規。`saveRename`・`chooseRenameScope`・`renameNoticeOf`）に置く（`handler-actions.ts` は `renameSlot` として再エクスポートし、`handler-dispatch.ts`・既存試験の import を変えない）。`renameNoticeOf(target: {scope, originalName, newName, originRound}, outcome: EditOutcome): AdminNotice \| null`（変えた枠が0件なら通知しない。範囲の文があれば `ok`、この枠だけは `info`。DS-9）。`ABSENT_TEXT` も `handler-rename.ts` へ移し、`handler-actions.ts` の `rosterWarningOf` が import する（循環 import を避ける）。DLG-5 の名簿外警告の文言は「名簿にない名前です。保存すると名簿に加わります」。④DLG-9 の保存失敗（通信の失敗）は DLG-9 を開いたまま再試行できる（DS-10）。⑤`render-dialog.ts` は約260行（200行超。設計 E-5 で認識済み。分割は本変更の範囲外）。`program-structure.md` の `presentation/admin/` は24ファイルから25ファイルになる | 設計: changes/202612042124-rename-member-propagation/delta-design-presentation.md |

---

## 練習機能の追加（変更WF 202612051511-practice-pairing。Step12 で差分設計から反映）

> 本章は変更WF 202612051511-practice-pairing の差分設計（delta-design-presentation-admin.md・delta-design-existing-changes.md 1章）を、実装の最終形（design-sync-log.md の DS-1〜DS-27 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/` に履歴として残す。

### A. 練習の画面（新規ファイル）

#### 1. 画面の状態 `practice-ui-state.ts`
- `type PracticeView = 'play' | 'roster' | 'settings' | 'standings' | 'sessions'`（練習の画面の中の切り替え。ハッシュは増やさず状態で持つ。approach.md 7）。
- `interface PracticeUiState`（再描画しても入力が消えないように保持する）:
  - `view: PracticeView`（初期 `play`）。
  - 名簿: `memberNameInput: string`・`memberGenderInput: Gender`（追加フォーム）、`rosterError: PracticeError \| null`（追加の失敗理由。AC-072・074）、`editingMemberId: number \| null`・`editNameInput`・`editGenderInput`・`editError`（修正中の人）、`importSummary: { added: number; skipped: number } \| { error: 'TOO_LARGE' \| 'UNREADABLE' } \| null`（取込の結果。AC-073）。
  - 試合: `courtCountInput: string`、`swapMode: boolean`・`swapFirst: number \| null`（入れ替えの1人目。AC-037・038）、`roundError: PracticeError \| null`（人数不足など。AC-078）。
  - 設定: `settingsMemberId: number \| null`（人ごとの設定を開いている人）、`settingsError: PracticeError \| null`（矛盾する設定の拒否。AC-086）。
  - 練習会: `sessionNameInput: string`・`sessionDateInput: string`（練習会の名前・日付の入力。AC-107・108）、`sessionInfoError: ValidationIssue \| null`、`carryRoster: boolean`（新しい練習会で名簿を引き継ぐか）、`remote: { status: 'Idle' \| 'Loading' \| 'Loaded' \| 'Failed'; sessions: readonly PracticeSessionSummary[]; failure: PracticeRemoteFailure \| null }`（アップロード済みの一覧）。
  - ダイアログ: `dialog: PracticeDialogProps \| null`・`dialogContext: PracticeDialogContext \| null`・`dialogPin: string`（PIN 入力の欄の値。**確定の直前に取り出して空にする。保持しない**）・`dialogError: string \| null`・`dialogBusy: boolean`。
- `createPracticeUiState(): PracticeUiState`（初期値）。`AdminUiState`（`ui-state.ts`）に `practice: PracticeUiState` を足す（既存の変更。`createAdminUiState` が `createPracticeUiState()` を呼ぶ）。
- 変更理由: 既存の `AdminUiState` に練習の入力を直接混ぜると、`ui-state.ts` の肥大とテストの複雑化を招く。練習の状態を1つの型にまとめる。

#### 2. 描画（`render-practice*.ts`。いずれも新規。`HTMLElement` を返す純粋な描画関数）

| ファイル | 関数 | 内容 |
|---|---|---|
| `render-practice.ts` | `renderPractice(input: PracticeRenderInput): HTMLElement` | 練習の画面の本文全体。`PracticeRenderInput = { model: PracticeWorkspaceModel; ui: PracticeUiState; loggedIn: boolean }`。練習会の名前・日付・保存状態の行（`role="status"`。保存できなかったときは `role="alert"` で「端末に保存できませんでした。ブラウザの保存領域の容量を確認してください。入力は画面上では続けられますが、閉じると失われます」（容量不足の場合。GUI 設計に合わせた。DS-25）。AC-098）と、5つの切り替えボタン（試合・名簿・設定・成績・練習会。`role="tablist"`）、本文（各画面の描画関数）。練習会が未準備（`model.session === null`）ならスケルトン |
| `render-practice-play.ts` | `renderPlay(input): HTMLElement` | 参加者（名簿の `active` の人をボタンで選ぶ。選ぶと追加、外すと抜け。ラウンドがあるときは、操作で `addParticipant`／`removeParticipant`。AC-010・016・017）、コート数の入力（数値。AC-011）、「試合を始める」（ラウンドがないとき）／「次のラウンド」（あるとき）のボタン、人数が足りないときの理由、ラウンドの表示 |
| `render-practice-round.ts` | `renderRoundCard(input): HTMLElement` | 1ラウンド分: 見出し「ラウンド N」、各コートの試合（コート記号・ペアA・点数・「vs」・ペアB・点数）、休みの人。最新のラウンドには「作り直し」「入れ替え」を出し、過去のラウンドは `<details>`（閉じた状態）に入れて操作を出さない（AC-089）。入れ替えの途中は、名前を `data-action="practice-swap-pick"` のボタンにする（1人目に選んだ人は `aria-pressed="true"`） |
| `render-practice-score.ts` | `renderScoreControl(input: { round: number; court: number; side: 'A' \| 'B'; label: string; value: number \| null }): HTMLElement` | 点数の部品（`role="group"`、`aria-label="{label}の点数"`）。ボタン「−5」「−1」［値］「＋1」「＋5」。値は `<output>`（未入力は「—」。AC-093）。ボタンは `data-action="practice-score"`＋`data-round`・`data-court`・`data-side`・`data-delta`（`-5`・`-1`・`1`・`5`）。値が0のとき「−」、99のとき「＋」を押しても範囲外にならない（ドメインが丸める。ボタンは無効にしない＝点数の入力の途中で迷わせない。AC-095）。文字入力欄は使わない |
| `render-practice-roster.ts` | `renderRoster(input): HTMLElement` | 追加フォーム（名前＋性別〔男・女・未設定〕の選択＋「追加」）、CSV の取込（`<input type="file" accept=".csv,text/csv">`＋説明）、取込結果「追加 N 件・飛ばした M 件」（AC-073）、名簿の一覧（名前・性別・「修正」「削除」）。修正中の行は入力欄と「保存」「取消」。削除は確認なし（名簿から外すだけ。ラウンドの表示は残る。AC-076） |
| `render-practice-settings.ts` | `renderSettings(input): HTMLElement` | 試合全体の対戦種類6つのON/OFF（スイッチ。`aria-pressed`。AC-024）と、人ごとの設定（名簿の人の一覧から1人を選んで開く）。開いた人: ペア種類3つのON/OFF（AC-028）、「ペアにしない」「対戦させない」の相手の選択（他の人のボタン列。複数。AC-030・031）、固定ペアの選択（1人まで・解除ボタン。AC-032）。矛盾の拒否の理由を表示（AC-086） |
| `render-practice-standings.ts` | `renderStandings(input): HTMLElement` | 人ごとの成績の表（順位・名前・勝・敗・得点・失点・得失点差）。`PracticeStandings.of(session.scoredRecords())` の結果。点数入りの試合がなければ「まだ点数が入っていません」（AC-043〜045・097） |
| `render-practice-sessions.ts` | `renderSessions(input): HTMLElement` | 練習会の名前・日付の編集（AC-107・108）、「新しい練習会を始める」（名簿を引き継ぐか空で始めるかの選択。AC-111）、端末内の練習会の一覧（名前・日付・「開く」。AC-110）、アップロード（「アップロード」ボタン→PIN ダイアログ。AC-049）、アップロード済みの一覧（読み込み〔PINなし〕・削除〔PIN〕。更新ボタン。AC-053〜055）。読み込み中・取得失敗の表示 |
| `render-practice-dialog.ts` | `renderPracticeDialog(props: PracticeDialogProps): HTMLDialogElement` | ダイアログ3種: `PRACTICE-PIN-UPLOAD`（運営PINの入力→アップロード）、`PRACTICE-PIN-DELETE`（削除する練習会の名前を示し、運営PINの入力）、`PRACTICE-OVERWRITE`（端末の同じ練習会を上書きして読み込む確認。AC-102）。PIN 欄は `type="password" autocomplete="off"`。確定は `<form data-form="practice-dialog">`（Enter でも確定）。誤PIN・ロック・通信失敗はダイアログ内に `role="alert"` で出す（ダイアログは閉じない）。ダイアログ内ではキャンセルを既定のフォーカスにしない（PIN 欄が先）。 |
| `practice-messages.ts` | `messageOfPracticeError(error: PracticeError): string`、`messageOfRemoteFailure(failure: PracticeRemoteFailure): string`、`messageOfSaveFailure(reason: StoreFailureReason \| null): string`、`messageOfImportError(reason): string`、`describePairKind(kind)`・`describeMatchup(kind)`・`describeGender(g)` | 日本語の文言（内部コード・スタックを出さない。system-requirements.md 6.4）。例: `NAME_DUPLICATE`「同じ名前の人がすでにいます」、`ROSTER_FULL`「名簿がいっぱい（100名）です」、`NOT_ENOUGH_PARTICIPANTS`「参加者が4人未満のため、ラウンドを作れません」、`FIXED_AND_AVOID_PAIR`「この2人には『必ずペア』と『ペアにしない』を同時に設定できません」、`PinRejected`「PINが正しくありません（あと N 回で60秒ロックされます）」、`Locked`「PINの入力に複数回失敗したため、N秒後に再試行してください」。ロック中を「正しいPINでも受け付けません」と示す（AC-100） |

- **フォーカスの維持（再描画で入力・押したボタンのフォーカスを失わないため）**: 既存の `focus-memory.ts`（変更しない）は、要素の `id`、なければ `data-action` と `data-round`・`data-court`・`data-position`・`data-event-id`・`data-name` で要素を探す。練習の画面は `data-member`・`data-kind`・`data-side`・`data-delta`・`data-id` を使うため、そのままでは別の要素にフォーカスが移る。**フォーカスを受ける練習の要素（ボタン・入力欄・選択欄）には、内容から決まる一意の `id`（例 `practice-score-r2-c1-A-p1`・`practice-member-name`・`practice-participant-12`・`practice-switch-MM_FF`）を付ける**。`id` は描画関数の引数（ラウンド・コート・メンバーID・種類）から作る。\n- **画面の切り替えで残る入力の初期化**: 開いている練習会が変わるとき（`startNew`・`open`・`importRemote`）は、`swapMode`・`swapFirst`・`editingMemberId`・`settingsMemberId`・各エラー・`importSummary`・ダイアログを初期化する（別の練習会の人の ID を持ち越さない）。\n- **参加者の一覧**: ラウンドがないときは展開した `<details>`、あるときは閉じた `<details>`（見出しに「参加者 N名を選択中」）にして、100名でも縦に長くなりすぎないようにする。\n- 色・部品: 既存の CSS 変数と `.btn`・`.chip`・`.card`・`.badge`・`.court-badge`・`.notice`・`.name-button`・`.choice-list` を再利用する。新しい色の変数は足さない（コントラストは既存の組み合わせ。delta-gui-design.md 4章）。新しい部品（点数の部品・成績の表・設定のスイッチ・人の選択ボタン列・ラウンドカード）のクラスは `admin.css` に追加する（`practice-` 接頭辞）。
- アクセシビリティ: すべてのボタンは文字ラベル付き・タップ領域48×48px以上。点数の値は `<output>`（変化を支援技術に伝える）。切り替えは `role="tablist"`・`aria-selected`。名前・メッセージは `textContent`。

#### 3. 操作（`handler-practice*.ts`。いずれも新規）

| ファイル | 関数 | 内容 |
|---|---|---|
| `handler-practice.ts` | `dispatchPracticeAction(ctx: ActionContext, element: HTMLElement): boolean` | `data-action` が `practice-` で始まるものを振り分け、処理したら true（既存の `dispatchAction` から呼ぶ。非同期の操作は内部で `void` として開始する）。`practice-view`（`data-view` が5つのどれか以外は無視）・`practice-score`・`practice-swap-*`・名簿・設定・練習会・リモートの各操作を下のハンドラへ |
| `handler-practice.ts` | `handlePracticeInput(ctx, field: string, value: string): boolean` | `data-input` が `practice-` で始まる入力欄の値を `ui.practice` に反映する（再描画しない。入力中のフォーカスを保つ）。`practice-member-name`・`practice-member-gender`・`practice-edit-name`・`practice-court-count`（`change` で確定）・`practice-session-name`・`practice-session-date`・`practice-dialog-pin` |
| `handler-practice.ts` | `submitPracticeForm(ctx, form: string): void` | `data-form` が `practice-member-add`（名簿への追加）・`practice-member-edit`（名前・性別の修正）・`practice-session-info`（名前・日付の確定）・`practice-dialog`（ダイアログの確定）のもの。`ActionContext` に `ui.practice` と `services.practice` がある前提 |
| `handler-practice-roster.ts` | `addMember(ctx)`・`importCsv(ctx, file: File)`・`startEditMember(ctx, id)`・`saveMember(ctx)`・`removeMember(ctx, id)` | 名簿の操作。`workspace.update(s => s.addMember(…))`（失敗は `rosterError` に入れて再描画。AC-072・074）。CSV は `file.arrayBuffer()` → `rosterImport.importCsv`（結果を `importSummary` に。AC-073） |
| `handler-practice-play.ts` | `toggleParticipant(ctx, id)`・`setCourtCount(ctx)`・`startRound(ctx)`・`redoRound(ctx)`・`startSwap(ctx)`・`pickSwap(ctx, id)`・`cancelSwap(ctx)`・`recordScore(ctx, element)` | 試合の操作。`startRound` は `rounds.createNextRound()`（失敗は `roundError`。AC-078）。`pickSwap` は1人目を覚え、2人目で `workspace.update(s => s.swapInLatestRound(a, b))`（AC-037・038）。`recordScore` は `data-round`・`data-court`・`data-side`（`A`/`B`）・`data-delta`（`-5`/`-1`/`1`/`5`）を検査し（画面の属性が書き換えられても状態を壊さない）、`workspace.update(s => s.recordScore(…))`（AC-040・093〜095） |
| `handler-practice-settings.ts` | `toggleMatchup(ctx, kind)`・`openMemberSettings(ctx, id)`・`togglePairKind(ctx, id, kind)`・`toggleAvoidPair(ctx, id, other)`・`toggleAvoidOpponent(ctx, id, other)`・`setFixedPartner(ctx, id, other \| null)` | 設定の操作。`data-kind` は定数の一覧に含まれるものだけ受け付ける。失敗（矛盾）は `settingsError`（AC-086） |
| `handler-practice-remote.ts` | `askUpload(ctx)`・`askDelete(ctx, id)`・`refreshRemote(ctx)`・`loadRemote(ctx, id)`・`confirmDialog(ctx)`・`cancelDialog(ctx)` | アップロード・削除・読み込み。`askUpload`/`askDelete` は PIN ダイアログを開く。`confirmDialog` は PIN 入力欄の値を**取り出して即座に欄を空にし**、`remote.upload(pin)`／`remove(pin, id)` を呼ぶ（ログイン済みでも毎回入力。PIN を `ui` に残さない。AC-050）。成功ならダイアログを閉じて通知、失敗ならダイアログ内にエラー（`PinRejected`・`Locked`・`Communication` など。AC-052・100）。`loadRemote` は同じ ID が端末にあれば上書き確認ダイアログを開き（AC-102）、確認後に `loadRemote(id, true)`、取り消しは何も変えない |

- 失敗の処理: アプリケーション層の失敗は値（`PracticeOpResult`・`PracticeRemoteFailure`）で受け、文言に変換して通知（`ctx.notify`）またはその欄に表示する。想定外の例外はログ（種別だけ）に残し、通知「操作できませんでした。もう一度お試しください」を出す。画面の再描画で入力が消えない（`ui.practice` が値を持つ）。
- PIN: `dialogPin` は確定の直前に読み取って空にする。`PracticeRemoteService.upload(pin)` の引数にだけ渡す。ログ・`AdminSession`・sessionStorage に出さない。ログアウトしても端末内の練習は消えない（`PracticeWorkspace` は `AdminSession` と独立）。
- テスト観点: 属性の改ざん（`data-delta="100"`・`data-kind="XX"`）で状態が壊れない、PIN 欄が確定後に空、誤PIN・ロックでダイアログが閉じない、同じ ID の上書き確認と取り消し、入れ替えの2タップ、ログイン前（`loggedIn=false`）でも名簿・試合・点数が動く（AC-001・002）。

- 押している間の描き直し待機（DS-24。D-111）: `bindAdminHandlers` の `refresh()` は、ボタン等を押している間（`pointerdown`/`mousedown` から `mouseup`/`pointercancel`/`click` まで。離したことを検知できないときのため上限1秒）は描き直さず、離した直後（click の処理のあと）に1回だけ描き直す。欄に入力したまま直接ボタンを押すと、押した瞬間に欄の `change`（コート数・練習会の日付）で状態が更新され描き直しが走り、押されたボタンが作り直されて click が起きない不具合（SG-05）を防ぐ。click の操作自身の描き直しは待たせない（click の前に待機を終える）。試験: handlers.browser.test.ts の SG05 2件。
- 文言の補正（DS-27。D-114）: `practice-messages.ts` の `PinRejected`「PINが正しくありません（あと N 回で60秒間ロックされます）」、`Locked`「PINの入力に複数回失敗したため、N秒後に再試行してください（ロック中は正しいPINでも受け付けません）」、`Communication`「接続できませんでした。端末の内容は変わっていません。もう一度お試しください」（GUI 設計に合わせた。上の表の例の「60秒ロック」は誤り）。削除ダイアログの props は `{ kind: 'PRACTICE-PIN-DELETE'; sessionName: string; sessionDate: string }`（日付は一覧の練習会の YYYY-MM-DD）で、本文は「「名前」（日付）を削除します。削除すると閲覧ページの一覧・通算成績からも消えます。端末内の写しは残ります。」。交流戦の PIN の文言（login-state.ts・messages.ts）は変えない。


### B. 既存コードの変更（運営ページ。before→after）

#### 1. 運営ページ

##### 1.1 `src/presentation/admin/routing.ts`
- before:
  ```
  export type AdminRoute = 'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events';
  export const ADMIN_TAB_ROUTES = ['progress', 'edit', 'import', 'settings', 'share'] as const;
  ROUTE_OF_HASH = { '#/progress', '#/edit', '#/import', '#/settings', '#/share', '#/events' }
  parseAdminHash(hash, isLoggedIn): 未認証は常に 'login'。認証済みで空・不明は 'progress'
  ```
- after:
  ```
  export type AdminRoute = 'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice';
  export const ADMIN_TAB_ROUTES = ['progress', 'edit', 'import', 'settings', 'share', 'practice'] as const;
  ROUTE_OF_HASH に '#/practice': 'practice' を追加
  parseAdminHash(hash, isLoggedIn): hash が '#/practice' のときは認証状態によらず 'practice'（先頭で判定）。それ以外は従来どおり
  ```
- 変更理由: 練習の画面はログイン前から開ける（AC-001・002。approach.md 7）。
- 後方互換: 既存の画面IDとハッシュの対応は不変。未認証で `#/practice` 以外を開くと従来どおりログイン画面。
- 影響する呼び出し元: `handlers.ts:56`（`currentRoute`）・`handlers.ts:61`（タブか判定）・`render-admin-app.ts`・`handler-forms.ts:113`（`route === 'settings'` の比較だけ。影響なし）・試験（`routing.test.ts`・`render-admin-app.browser.test.ts`・`handlers.browser.test.ts`・`all-screens-theme.browser.test.ts`）。

##### 1.2 `src/presentation/admin/render-admin-app.ts`
- before: `AdminRenderContext` は `session`・`workspace`・`route`・`now`・`pending`・`ui`・`publicUrl`・`previewSchedule`・`drawQr`。`TAB_LABELS` は5タブ。`renderAdminApp` は `loggedIn`（`LoggedIn` かつ `route !== 'login'`）のときだけ `appScreen`（ヘッダー・通知・本文・トースト・タブバー）を描き、そうでなければ `loginScreen`。ダイアログは `loggedIn && ui.dialog !== null` のときだけ描く。
- after:
  - `AdminRenderContext` に `readonly practice: PracticeWorkspaceModel`（練習会の作業場の現在値）を追加。
  - `TAB_LABELS` に `practice: { icon: '◎', text: '練習' }` を追加（6つ目のタブ）。
  - 新しい関数 `practiceScreen(ctx, loggedIn): HTMLElement[]`: ログイン済みなら既存の `header(ctx)`、未ログインなら練習用の簡素なヘッダー（「← ログイン画面へ」〔`#/login`〕と「練習（運営PINなしで使えます）」）、通知、`renderPractice({ model: ctx.practice, ui: ctx.ui.practice, loggedIn })`、トースト（ログイン済みのみ）、タブバー（ログイン済みのみ）。
  - `renderAdminApp`: `ctx.route === 'practice'` のときは認証状態によらず `practiceScreen` を描く。ダイアログは、`route === 'practice'` のとき `ctx.ui.practice.dialog !== null` なら `renderPracticeDialog` を描いて `showModal`（認証状態によらない）。それ以外は従来どおり。`drawQrIfShown` は従来どおり（練習の画面にはキャンバスがない）。`restoreFocus` の第4引数（ダイアログが開いているか）は `ctx.ui.dialog !== null || ctx.ui.practice.dialog !== null` にする（練習のダイアログが開いている間に、フォーカスを呼び出し元へ戻さない）。
- 変更理由: 練習の画面を認証前から描く経路と、6つ目のタブが必要（approach.md 7）。
- 後方互換: `practice` は必須フィールドの追加。呼び出し元（`main.ts` と `all-screens-theme.browser.test.ts` の `adminContext`）で渡す（デフォルト値を許さない＝渡し忘れを型で検出する）。

##### 1.3 `src/presentation/admin/ui-state.ts`
- before: `AdminUiState` は交流戦の画面の入力・状態（`pinInput`・`editRound`・`settings`・`dialog` ほか）。`createAdminUiState` が初期値を返す。
- after: `AdminUiState` に `practice: PracticeUiState`（delta-design-presentation-admin.md 1章）を追加。`createAdminUiState` が `practice: createPracticeUiState()` を返す。`DialogContext`・`DialogProps` は変更しない（練習のダイアログは `ui.practice.dialog` で別に持つ）。
- 後方互換: 既存フィールドは不変。`createAdminUiState()` を呼ぶ既存の試験は、追加フィールドを無視して動く（`ui-state.test.ts` の初期値の検査は更新が必要）。

##### 1.4 `src/presentation/admin/handler-support.ts`
- before: `AdminServices` は `session`・`workspace`・`undo`・`importService`・`editService`・`roundSwitch`・`eventAdmin`。
- after: `AdminServices` に `readonly practice: PracticeServices` を追加。`PracticeServices = { workspace: PracticeWorkspace; rounds: PracticeRoundService; rosterImport: PracticeRosterImportService; remote: PracticeRemoteService }`（型は `application/admin/practice/` から import。`practice-services.ts` に定義）。`ActionContext` は変更しない（`services` 経由で使う）。
- 影響する呼び出し元: `main.ts`（組み立て）、`tests/support/admin-handler-kit.ts`（`AdminServices` のオブジェクトを作る箇所。実クラスの `PracticeWorkspace`＋`InMemoryPracticeSessionStore` を足す）。

##### 1.5 `src/presentation/admin/handler-dispatch.ts`
- before: `dispatchAction(ctx, element, goBack)` は `dispatchSessionAndEditAction` が false のとき `dispatchPageAction` へ。
- after: `action` が `practice-` で始まるときは `dispatchPracticeAction(ctx, element)`（`handler-practice.ts`）を呼んで終了する（先頭で判定。未知の `practice-*` は無視）。それ以外は従来どおり。
- 後方互換: 既存の `data-action` は `practice-` で始まらないため影響しない。

##### 1.6 `src/presentation/admin/handlers.ts`
- before: `onSubmit` は `login`・`settings`・`dialog-input` の3つ。`onInput` は `pin`・`dialog-text`・設定欄だけを扱う（`HTMLInputElement`・`HTMLTextAreaElement`）。`onChange` は取込ファイルだけ。`onCancel` は `HTMLDialogElement` を閉じて `closeDialog`。購読は `session`・`workspace`。
- after:
  - `onSubmit`: `data-form` が `practice-` で始まるものは `submitPracticeForm(actionContext, form)` を呼ぶ（`default` の分岐）。
  - `onInput`: 既存の分岐の最後に `handlePracticeInput(actionContext, field, value)`（`data-input` が `practice-` で始まる入力欄）。
  - `onChange`: 対象が `HTMLInputElement`・`HTMLSelectElement` で `data-input` が `practice-` で始まるときは `handlePracticeInput` を呼び、`practice-court-count`・`practice-session-date` は確定の操作へ、`practice-roster-file`（ファイル）は `importCsv` へ。
  - `onCancel`: `ui.practice.dialog !== null` なら `cancelDialog`（練習のダイアログを閉じる）。それ以外は従来どおり。
  - 購読: `services.practice.workspace.subscribe(() => refresh())` を追加し、解除関数の中で解除する。
  - `onHashChange`: 変更なし。
- 変更理由: 練習の画面の入力・操作・ダイアログを既存の委譲の仕組みに載せる。
- 後方互換: 既存の分岐の順序・条件は不変。

##### 1.7 `src/presentation/admin/handler-actions.ts`（`logout` のみ）
- before: `logout` は PIN・取込・設定・ダイアログなどの状態を消す。
- after: 練習のダイアログと PIN 欄も閉じて空にする（`ui.practice.dialog = null; ui.practice.dialogContext = null; ui.practice.dialogPin = ''`）。**端末内の練習の内容（`PracticeWorkspace`）は消さない**（ログアウトしても練習は消えない。UC-013 の確認事項）。
- 変更理由: ダイアログが残ったままログイン画面へ戻るのを防ぐ。
- 実装時の補足（DS-19）: 初期化は `handler-practice-remote.ts` の `closeDialog`（ダイアログ・コンテキスト・PIN・エラー・送信中の5項目）を使う。

##### 1.8 `src/presentation/admin/render-login.ts`
- before: ログイン画面の最後に「参加者向けページへ戻る」のリンク。
- after: その上（フォームの下）に「練習（PINなしで使えます）」のリンク `<a href="#/practice">` を追加する（練習の画面への入口。ログイン前の導線）。
- 後方互換: ログインのフォーム・文言は不変。
- 実装時の補足（DS-19）: 練習のリンクは独立の段落（`p.sub.small`）で、参加者向けリンクの段落の上に置く。文言は定数 `PRACTICE_LINK_TEXT`。

##### 1.9 `src/presentation/admin/main.ts`（コンポジションルート）
- before: Supabase クライアント・リポジトリ・通知・ゲートウェイ・パーサー・セッション・各サービスを組み立て、`bindAdminHandlers`・`renderAdminApp`・`session.restore()`・`workspace.start()`。
- after: 練習用の具象クラスを組み立てる: `LocalStoragePracticeSessionStore(resolveLocalStorage(), logger)`、`PairingPlanner(new MathPairingRandom())`、`PracticeWorkspace(store, { newSessionId: () => crypto.randomUUID(), today: () => formatLocalDate(new Date()), now: () => new Date() }, logger)`、`PracticeRoundService`、`PracticeRosterImportService(workspace, new TextDecoderRosterCsvReader(new ImportTextDecoder(), { maxBytes: 1_048_576 }), new RosterCsvParser())`、`PracticeRemoteService(new SupabasePracticeSessionRepository(client, new PracticeSessionMapper(), translator, { requestTimeoutMs: READ_TIMEOUT_MS }), new SupabasePracticeUploadGateway(client, new PracticeUploadResultMapper(), translator, logger, { requestTimeoutMs: WRITE_TIMEOUT_MS }), workspace, logger)`。`services.practice` に渡し、`renderAdminApp` の入力に `practice: practiceWorkspace.model()` を足す。`practiceWorkspace.start()` は `bindAdminHandlers` の前に呼ぶ（最初の描画で練習会が復元済みになる）。`resolveLocalStorage()` は閲覧ページの `resolveStorage` と同じ形（取得時に例外が出る環境で null）。
- 新規の小さな共有部品: `src/shared/format-date.ts` の `formatLocalDate(date: Date): string`（端末の現地の日付を `YYYY-MM-DD` で返す。年月日はゼロ埋め）。
- 後方互換: 既存の組み立ては不変。練習の組み立てが失敗しても（例: 保存領域なし）交流戦の機能は動く（`LocalStoragePracticeSessionStore` は例外を出さない）。

### 実装時の補足（変更WF 202612051511 の design-sync-log.md より。実装の最終形）

> 差分設計の記述と実装の最終形が異なる箇所は、本表の「対応（実装）」が正である。全件は program-design-index.md の「実装時の設計補足一覧」と changes/202612051511-practice-pairing/design-sync-log.md にある。（DS-12 の原本は消失しており、復元版の推定を含む。PENDING-009）

| ID | 日付 | 対象タスク | 種別 | 食い違いの内容 | 対応（実装） | 反映（設計書） |
|---|---|---|---|---|---|---|
| DS-8 | 2026-12-05 | D-035・D-047・D-072・D-093・D-094 | 設計の不足・矛盾（シグネチャ・補助型） | (a) `PairingSearch` の「評価回数の記録」の公開の形が未定。(b) `PracticeWorkspace` のコンストラクタの `deps` の型名が未定。(c) `renderPracticeList(sessions)` は日付の表示に現在時刻が必要（DS-1 で `formatPracticeDate` が `now` を受けるようになった）。(d) `renderStandings(input)` の `input` の形が未定。(e) 成績表の見出し・「8名・3ラウンド」・得失点差の符号付き表示の置き場所が未定 | (a) `PairingSearch.evaluationCount`（直前の探索で評価した配置の数を返す getter）を追加。(b) `PracticeWorkspaceDeps`（`newSessionId`・`today`・`now`）を `practice-workspace.ts` に定義。(c) `renderPracticeList(sessions, now)` にした。(d) `renderStandings(input: { rows: readonly PlayerStanding[] })`（呼び出し側が `PracticeStandings.of(session.scoredRecords()).rows` を渡す）。(e) `practice-view-text.ts` に `STANDINGS_COLUMNS`・`formatSessionCounts`・`formatPointDiff` を追加（運営ページはページ間 import 禁止のためファイル内に同じ見出しを持つ） | delta-design-pairing-planner.md 5章・delta-design-application.md 2章・delta-design-presentation-viewer.md 1章・delta-design-presentation-admin.md 2章に追記（Step12 で反映） |
| DS-11 | 2026-12-05 | D-065・D-081・D-096・D-097 | 設計の不足・タスク順序の影響 | (a) ダイアログの型（`PracticeDialogProps`・`PracticeDialogContext`）の置き場所が未定（ui-state で `dialog: PracticeDialogProps \| null` を使うが、定義は D-074 の描画関数側の予定）。(b) D-081（Wave 10）で `ADMIN_TAB_ROUTES` に `practice` を加えると、`render-admin-app.ts` の `TAB_LABELS`（`Record<(typeof ADMIN_TAB_ROUTES)[number], ...>`）で型エラーと、既存試験の「タブは5つ」の期待値の失敗が出る（D-088 が後の Wave 14 のため）。(c) `PracticeTabView`（`list`・`total`）の置き場所。(d) `renderPracticeScreen` を使うときのフッターの文言 | (a) 型を `practice-ui-state.ts` に定義した（D-074 はここから import する）。`resetOnSessionChange(state)` を追加（「開いている練習会が変わるときの初期化」の実体）。(b) 型検査を0件に保つため、`TAB_LABELS` に `practice: { icon: '◎', text: '練習' }` を先行して追加（D-088 の 1.2 の一部）し、`render-admin-app.browser.test.ts` の期待値（タブ・href をいずれも6つ）を更新した。練習の画面本体・ログイン前の描画は D-088 で行う（それまではタブを押しても従来の画面が出る）。(c) `render-practice.ts` に `PracticeTabView` を定義し、`handler-practice.ts` が import する。(d) 最終取得時刻は「最終取得 HH:MM:SS」（未取得は空） | delta-design-presentation-admin.md 1章・delta-design-presentation-viewer.md 1・2章・delta-design-existing-changes.md 1.2 に追記（Step12 で反映） |
| DS-12 | 2026-12-05 | D-069・D-077 | 設計の不足（操作の関数。※推定：原本の記述は消失したため、D-069・D-077 の記録（工程チェック表の設計準拠欄・親タスク完了チェックの注記）から復元） | 画面設計（gui-design 2.2）には試合の画面の参加者に「全員を選ぶ」「選択を解除」があるが、delta-design-presentation-admin.md の描画関数・操作関数の一覧には載っていない | `renderPlay`（D-069）に「全員を選ぶ」「選択を解除」のボタンを追加し、`handler-practice-play.ts`（D-077）に `selectAllParticipants`・`clearParticipants` を追加した（設計外の追加。画面設計どおり） | 差分設計への補足の有無は原本の記録が消失しており不明（推定：Step12 で反映） |
| DS-13 | 2026-12-05 | D-075・D-076・D-077・D-078・D-079 | 設計の不足（操作関数の引数・補助の挙動・試験の部品） | (a) 操作ハンドラの試験は、D-105（運営の試験キットへの practice の追加・Wave 16）より前に、実の練習サービスを載せた `ActionContext` を要する。(b) 操作関数の引数の型（`id`・`kind`）が未定。画面の属性の改ざんを無視する責務の置き場所が未定（D-078 の試験観点は `data-kind` の改ざん）。(c) 「同じ人をもう一度押す」ときの挙動が未定（設定を開く・固定ペア・入れ替えの1人目）。(d) PIN が空のまま確定したとき、送信前の扱いが未定。削除に成功したあとの一覧の扱いが未定。(e) 練習の画面の切り替えの要素 ID・ログイン状態の持ち方が未定 | (a) `tests/support/practice-handler-kit.ts`（`createPracticeHandlerKit`）を新設。`createHandlerKit` に実の `PracticeWorkspace`・`PracticeRoundService`・`PracticeRosterImportService`・`PracticeRemoteService` と、`InMemoryPracticeSessionStore`・`InMemoryPracticeSessionRepository`・`RecordingPracticeUploadGateway`・`SeededPairingRandom` を載せる。名簿の CSV の読み取りは D-061（Wave 14）が未実装のため、キット内に `ImportTextDecoder` を使う実装（UTF-8 → Shift_JIS・1MB 上限）を持つ。D-105 では `admin-handler-kit.ts` に practice を足し、このキットを共通の部品へ寄せる。(b) 人の ID は `MemberId`・`PracticeSessionId` で受け（文字列からの変換と不正値の無視は D-080 の振り分けが行う）、種類（`kind`）は文字列で受けて定数の一覧に含まれるものだけを処理する（含まれなければ何も変えず再描画もしない）。点数ボタンは設計どおり要素を受けて検査する。(c) `openMemberSettings` は選択中の人をもう一度選ぶと閉じる。`setFixedPartner` は現在の固定相手と同じ人を指定すると解除（`null` も解除）。`pickSwap` は1人目と同じ人をもう一度押すと1人目を取り消す。(d) PIN が空のアップロード・削除は送信せず「運営PINを入力してください」をダイアログ内に出す。削除に成功したらダイアログを閉じて一覧を読み直す。(e) 切り替えは `id="practice-tab-{view}"`・本文は `id="practice-panel"`（`role="tabpanel"`）。`renderPractice` は `data-logged-in` を持つ（表示の違いはヘッダー側）。名簿の取込欄の `data-input` は `practice-roster-file` | delta-design-presentation-admin.md 2・3章・delta-design-tests.md に追記（Step12 で反映） |
| DS-14 | 2026-12-05 | D-058・D-080・D-076 | 設計の不足・ファイル分割 | (a) `local-storage-practice-session-store.ts` が229行になり「1ファイル200行以下」の目安を超えた。(b) 描画（D-070）が出す `practice-member-edit-cancel`（修正の取消）の処理が D-076 の関数一覧にない。(c) `dispatchPracticeAction` の戻り値（未知の `practice-*` を true にするか）、チェック欄・ファイル欄の入力の値の渡し方、名前・日付の入力欄を空にして保存したときの扱いが未定。入力が空文字のままだと「まだ触っていない」と区別できず、「空にして保存」の拒否（AC-108）に届かない | (a) 一覧の保存形式（検査・直列化・要約との変換）を `src/infrastructure/admin/practice-store-index.ts`（新規・約110行・同じフォルダ内の分割で依存方向に影響しない）へ分けた。(b) `handler-practice-roster.ts` に `cancelEditMember(ctx)` を追加（D-076 の補足。試験1件を追加）。(c) `dispatchPracticeAction` は `practice-` で始まる操作を（未知のものも）扱ったとして true を返し、既存の振り分けへ進ませない。`practice-carry-roster` の値は `'true'`／`'false'`（D-086 が `String(checked)` を渡す）、`practice-roster-file`（ファイル欄）は D-086 が `importCsv(ctx, file)` へ渡す。名前・日付の入力欄が空になったときは空白1つを入れて「空にした」ことを表し、確定時に REQUIRED／INVALID_FORMAT で拒否する（空文字は「触っていない」＝今の値のまま）。人の ID の属性は安全な整数だけ受け付ける | delta-design-presentation-admin.md 3章・delta-program-structure.md に追記（Step12 で反映） |
| DS-16 | 2026-12-06 | D-089・D-101 | 設計の不足（CSS の部品名・試験） | (a) 設計は `.practice-*` の部品としか書いておらず、具体的な名前・構造がない。(b) 閲覧の CSS には `.notice` がなく、練習タブの読み込み失敗の表示（`notice error`）が装飾されない。(c) 運営の `select`（性別の選択）に既存のスタイルがない。(d) 高さ48px以上・320pxの横ずれなし・6タブの確認を実ブラウザで行う試験が delta-design-tests.md にない | (a) 描画関数が付けているクラスをすべて定義した（新しい色の変数は足さない）。(b) `viewer.css` に `.practice-main .notice`（練習タブの中だけ）を足した。(c) `.practice select` だけに適用（既存の画面に影響しない）。選択中の人の✓は `.practice .name-button[aria-pressed='true']::before`（練習の中だけ）。(d) `tests/presentation/admin/practice-layout.browser.test.ts`（11件）・`tests/presentation/viewer/practice-layout.browser.test.ts`（6件）を新設 | delta-gui-design.md 4章・delta-design-tests.md 1章に補足（Step12 で反映） |
| DS-19 | 2026-12-06 | D-085・D-087 | 設計の補足（共通部品の再利用・リンクの並び） | (a) 設計 1.7 は logout で練習のダイアログ・コンテキスト・PIN 欄の3つを初期化するとするが、ダイアログのエラー・送信中の状態（`dialogError`・`dialogBusy`）が残ると次に開いたとき古い表示になる。同じ初期化を行う `closeDialog` が handler-practice-remote.ts にある。(b) 設計 1.8 はログイン画面の「参加者向けページへ戻る」の「その上」に練習のリンクを置くとする。既存の試験が最初の `a` を参加者向けのリンクとして選んでいた | (a) `handler-practice-remote.ts` の `closeDialog` を export して logout から使う（5項目を初期化。重複する関数は書かない）。(b) 練習のリンクを独立の段落（`p.sub.small`）にして参加者向けリンクの上に置き、既存の試験は参加者向けリンクを `href="../"` で選ぶよう更新した | delta-design-existing-changes.md 1.7・1.8 に補足 |
| DS-24 | 2026-12-07 | D-111（Step11 工程④ SG-05 NG からの差し戻し） | 設計の不足（描き直しとボタン操作の関係） | 設計は「入力欄の change で状態を更新し、subscribe で画面全体を描き直す」とするが、欄に入力したまま直接ボタンを押すと、押した瞬間（mousedown 後のフォーカス移動）に欄の change が起き、描き直しでボタンが作り直されて離した要素が別物になり click が起きない（コート数の入力後の「試合を始める」が1回目に効かない。スマホ実機でも起きうる）。前回の試み（setCourtCount の描き直しだけ止める）は workspace.subscribe 経由の描き直しで効かなかった。同型の箇所の調査: change で状態を更新して描き直す欄は、コート数（setCourtCount）と練習会の日付（practice-session-info の保存）の2つ。名前・性別・編集中の欄・取込の選択・PINは ui の更新だけで描き直さない。人ごとの設定・対戦のON/OFF・点数・参加者は click（ボタン）で、change を伴わない | `handlers.ts` の `refresh()` に、ボタンを押している間（pointerdown/mousedown〜mouseup/click。上限 `PRESS_GUARD_MS`=1秒）は描き直しを待たせる仕組みを追加した。click の前に待機を終え（操作の描き直しは通常どおり）、待たせた描き直しは離した直後に1回行う。個々の欄でなく描き直しの入口で止めるので、同型の欄・将来の欄にも効く。コート数を input で反映する案は、フォーカス復元と入力途中の値の扱いが増えるため採らなかった | delta-design-presentation-admin.md に補足 |
| DS-25 | 2026-12-07 | D-112（Step11 工程④ LC-08 の注記からの差し戻し） | 設計書間の食い違い（保存失敗の警告の文言） | delta-gui-design.md は容量不足の警告を「端末に保存できませんでした。ブラウザの保存領域の容量を確認してください。入力は画面上では続けられますが、閉じると失われます」とし、delta-design-presentation-admin.md と実装は「端末に保存できませんでした。容量を確認してください」だった（AC-098 は両方満たす） | オーケストレータ判断で、利用者への説明として正しい GUI 設計の文言に合わせた。実装（practice-messages.ts の QUOTA）・試験2本・delta-design-presentation-admin.md を更新。UNAVAILABLE・FAILED は変更なし | delta-design-presentation-admin.md の render-practice.ts の項を修正済み |
| DS-27 | 2026-12-07 | D-114（Step11 工程④ UP-03・UP-04・UP-06・UP-11・VW-11 の NG からの差し戻し） | 実装漏れ（練習の文言・表示が GUI 設計とずれていた） | delta-gui-design.md は、誤PIN「あとN回で60秒間ロックされます」・ロック中「…N秒後に再試行してください（ロック中は正しいPINでも受け付けません）」・通信失敗「接続できませんでした。端末の内容は変わっていません。もう一度お試しください」・削除ダイアログに名前と日付・通算成績に「名前は完全一致で合算する」旨の注記、と定めていたが、実装は「60秒ロック」・注記なし・別の通信失敗文言・日付なし・注記なしだった（挙動は期待どおり）。delta-design-presentation-admin.md の practice-messages の例も「60秒ロック」と書かれていて GUI 設計と食い違っていた | 実装を GUI 設計に合わせた（練習用の practice-messages.ts・render-practice-dialog.ts・閲覧の通算成績のみ。交流戦の login-state.ts・messages.ts・supabase-error-translator.ts は変更なし）。GUI 設計に通算成績の注記の正確な文言がなかったため、利用者に分かりやすい「名前は完全一致で合算します（全角と半角・空白の違う名前は、別の人として数えます）」を採った。削除ダイアログの日付は一覧と同じ YYYY-MM-DD の形。差分設計の例の文言を GUI 設計に合わせた | delta-design-presentation-admin.md・delta-design-presentation-viewer.md に補足 |

