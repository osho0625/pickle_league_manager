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
