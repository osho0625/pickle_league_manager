# 関数仕様書: admin-page

> 本書は設計WFフェーズ8の関数部分の内側処理（object-designer-prompt.md, mode: phase8_function_spec, 対象成果物: admin-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。

## 概要

- 対象プログラム成果物: admin-page（program-artifact-list.md #2）
- 設計モデル: 関数部分（layered-architecture.md 確定判定: 混合構成の関数部分＝プレゼンテーション層。クラス化部分は object-design-admin-page-application.md / object-design-admin-page-infrastructure.md）
- 変更WF 202612071524-team-mode-redesign（チーム対応と運営・公開ページの作り直し）の反映: 認可を PIN からトークンに置き換え、ログインをチームID＋運営PINにし、モード選択（A-MODE）を足し、練習の画面を「名簿・試合・対戦設定・成績」の4切替と保存状態バーに作り直した。**本書の 1〜23 の各仕様のうち、`main`・`parseAdminHash`・`describeLogin`・`messageOfOperationError`・`buildPublicViewerUrl`・`renderAdminApp`・`renderLogin`・`renderShare`・`bindAdminHandlers` は、各項の「変更WF 202612071524」の注記が正である。** 練習の画面と操作（旧「練習機能の追加（変更WF 202612051511）」の章）は廃止し、末尾の「チーム対応と練習の作り直し（変更WF 202612071524）」の章に置き換えた。
- 上流成果物（設計入力）: gui-design.md（A-LOGIN〜A-EVENTS・A-DLG・イベント制御表3.3・共通UIルール4章）、usecases（UC-011〜039）
- 採用プラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。エントリは `admin/index.html`。ハッシュルーティング。qrcode は運営ページのみ（QR描画関数が動的importで読み込む）。配置先（確定はphase10）: `src/presentation/admin/`。
- 設計時の考慮事項（仕様拡張の可能性）: 画面（タブ）の追加はルート定義＋描画関数の追加。文言は `messages` に集約。Undo対象が増えてもトースト表示関数は `UndoRegistry.pending` の結果を描くだけで変更不要。
- 方針（viewer-pageと共通）: (1)判断・変換（純粋関数）と描画・ハンドラ（DOM）を分ける。(2)動的文字列は `textContent`/`createElement` 経由のみで、`innerHTML` を使わない（`h` 関数。viewer-page の `h` と同じ仕様を admin 側に持つ。ページ間でコードを共有しない＝相互依存の禁止のため。重複は小さく許容する。AI判断）。(3)アクセシビリティ・UI規則は gui-design.md 4章（`<dialog>`・フォーカストラップ・Escape・`role="status"`/`"alert"`・タップ領域48px以上）。(4)保存系ボタンは処理中は無効化し二重送信を防ぐ。(5)通信系エラー後は必ず `AdminWorkspace.reload()` を実行してから再操作させる。

## 関数一覧

| # | 関数名 | 区分 | 役割（1文） |
|---|---|---|---|
| 1 | `main` | 起動 | コンポジションルート。旧キーを削除し、トークンを復元し、チームの範囲でワークスペース・練習の同期を組み立てて描画する（変更WF 202612071524） |
| 2 | `parseAdminHash` | 純粋 | ハッシュ・認証状態・入口（ログイン直後／復元）・モードから表示画面を決める（未認証は常にA-LOGIN。ログイン直後は常にA-MODE） |
| 3 | `describeLogin` | 純粋 | A-LOGINの状態（エラー文言・ロック秒・ボタン有効）を決める。チームIDの形式も検査する |
| 4 | `messageOfOperationError` | 純粋 | `AdminOperationError` を利用者向けの日本語メッセージにする |
| 5 | `messageOfIssue` | 純粋 | `ValidationIssue` を欄ごとのエラー文言にする（UC-033） |
| 6 | `messageOfImportIssue` | 純粋 | `ImportIssue` を「N行目: 〜」形式の文言にする（UC-015） |
| 7 | `isSettingsDirty` | 純粋 | A-SETTINGSの入力が保存済みの値から変わっているかを判定する（DLG-8） |
| 8 | `splitRosterText` | （削除） | 変更WF 202612021415 で削除（運営の名簿入力の廃止。名簿は取込で自動作成される） |
| 9 | `buildTemplateCsv` | 純粋 | 取込専用CSVの雛形（ヘッダー行つき）を生成する（UR-008） |
| 10 | `buildPublicViewerUrl` | 純粋 | 公開ページのルートURLを現在のURLから組み立てる。チーム別の `?team=` は `ShareLinkBuilder` が付ける（UR-025・UR-066） |
| 11 | `h` | DOM補助 | 要素を `textContent`・属性で安全に作る（`innerHTML` を使わない） |
| 12 | `renderAdminApp` | 描画 | ヘッダー・ステータス行・タブバー・本文・トーストを描き直す |
| 13 | `renderLogin` | 描画 | A-LOGIN（チームID・運営PIN入力・表示切替・エラー・ロックのカウントダウン） |
| 14 | `renderProgress` | 描画 | A-PROGRESS（現在ラウンド・前へ/次へ・ラウンドチップ・組み合わせ） |
| 15 | `renderEdit` | 描画 | A-EDIT（ラウンドチップ・コートカード・名前枠・OPEN枠・休憩者行） |
| 16 | `renderImport` | 描画 | A-IMPORT（ファイル選択・雛形・サマリ・出場者数・注記・エラー/警告（名簿に無い名前の警告は廃止）・プレビュー・確定ボタン・上書きバナー） |
| 17 | `renderSettings` | 描画 | A-SETTINGS（設定入力・時刻プレビュー・保存。名簿入力は変更WF 202612021415 で廃止） |
| 18 | `renderShare` | 描画 | A-SHARE（チーム別のQR・URL・コピー・PNG保存・前日確認ガイド） |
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
- **変更WF 202612071524（これが正）**: 起動順は固定（D-T06）。(1) `LegacyStorageCleaner.clean()`（旧キー `pickle.admin.pin.v1`〔sessionStorage〕・`pickle.practice.*` を削除。AC-134）→(2) `AdminSession(gateway, LocalStorageAdminTokenStore, logger)` と `session.restore()`（トークンの復元）→(3) 組み立て: `SupabaseAdminCommandGateway`・`AuthorizedCommandExecutor`（トークンを付けて実行）・`AdminWorkspace`（チームの範囲）・`ModeService`・`SupabaseTeamReader`・練習側（`PracticeRpcTransport`・`SupabasePracticeCommandGateway`・`PracticeSyncService`〔未送信キュー `LocalStoragePracticeQueueStore`・`BrowserConnectivityMonitor`〕・`PracticeRecordWorkspace`〔`LocalStoragePracticeStateCache`・`SupabasePracticeStateReader`〕・`PracticeRecordRoundService`〔`PairingPlanner(new MathPairingRandom())`〕・`PracticeRecordRosterImportService`〔`TextDecoderRosterCsvReader`・`RosterCsvParser`〕）。`createSessionLifecycle`（`session-lifecycle.ts`）が、ログイン成功・ログアウト・`TOKEN_INVALID`・別チームのログインのたびに、Undo の破棄（`UndoRegistry.clear()`）・`AdminWorkspace` と練習のワークスペース・同期の停止／開始を束ねる（AC-136）。ログイン成功の直後は常にA-MODE、再読み込み・再起動のときだけ前回のモードで開く（AC-031・125）。`SessionStorageAdminPinStore` と、練習会の組み立て（`PracticeWorkspace`・`PracticeRemoteService`・`LocalStoragePracticeSessionStore` ほか）は廃止。PIN は保持しない。

### 2. `parseAdminHash`
- **引数**: `hash: string`、`isLoggedIn: boolean`。**戻り値**: `'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events'`。未認証なら常に `login`。認証済みで不明・空は `progress`。ログイン画面（認証済みで `#/login`）は `progress`。
- **副作用/例外/依存**: なし。**テスト観点**: 7ルート×認証有無（gui-design.md F7・F17）。
- **変更WF 202612071524（これが正）**: 引数 `(hash: string, isLoggedIn: boolean, entry: RouteEntry = 'Restored', mode: DisplayMode = 'match')`、戻り値 `AdminRoute = 'login' | 'mode' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice'`。未認証は常に `login`（`#/practice` も同じ。PIN なしの練習画面は廃止。AC-035）。認証済みでハッシュが既知のルート（`#/mode`・`#/progress`・`#/edit`・`#/import`・`#/settings`・`#/share`・`#/events`・`#/practice`）ならそのルート。それ以外（空・不明・`#/login`）は、`entry === 'FreshLogin'` または `mode === 'unselected'` なら `mode`、そうでなければ `mode === 'practice'` で `practice`、交流戦は `progress`。`ADMIN_TAB_ROUTES` は交流戦モードの5タブ（`progress`・`edit`・`import`・`settings`・`share`。練習タブは廃止）。`RouteEntry = 'FreshLogin' | 'Restored'`。テスト観点: 認証有無×入口×モード（AC-031〜035・125）。

### 3. `describeLogin`
- **引数**: `model: AdminSessionModel`、`now: Date`、`pinInput: string`、`communicationError: boolean`。**戻り値**: `{ message: string \| null; severity: 'error' \| 'info' \| null; lockSeconds: number; canSubmit: boolean }`。
  - `Locked`: 「PINの入力に複数回失敗したため、{N}秒後に再試行してください」・`canSubmit=false`。
  - `LoggedOut` かつ `remainingAttempts` あり: 「PINが正しくありません（あと{N}回で60秒間ロックされます）」。
  - `notice==='PinRejected'`: 「PINが確認できませんでした。再度入力してください」（UC-031）。
  - `communicationError`: 「接続できませんでした。通信を確認して再試行してください」。
  - `canSubmit`: `Verifying`・`Locked` でなく、PINが8文字以上（`AdminSession` と同じ形式）のとき true。
- **副作用/例外**: なし。**依存**: `AdminSession.remainingLockSeconds` と同じ計算。**テスト観点**: gui-design.md 2.7・UC-012の全文言の完全一致、ロック中・残り回数。
- **変更WF 202612071524（これが正）**: 引数は `(model, now, pinInput, communicationError, extra: { teamIdInput?: string; rejected?: boolean })`。文言: `Locked` →「PINの入力に複数回失敗したため、{N}秒後に再試行してください」（チームごとのロック。AC-112）、`rejected`（チームID・PINの不一致）→「チームIDまたはPINが正しくありません」（チームの有無・残り回数を推測させない同形の文言。AC-114。「あと{N}回」は出さない）、`notice==='TokenRejected'`（トークン無効）→「ログインの有効期限が切れました。もう一度ログインしてください」、通信エラーは従来どおり。`canSubmit`: `Verifying`・`Locked` でなく、PINが形式を満たし（`isValidPinFormat`）、チームIDの入力欄があるときは `TeamId.tryCreate` が成功するとき true。
ejected\（チームID・PINの不一致）→「チームIDまたはPINが正しくありません」（チームの有無・残り回数を推測させない同形の文言。AC-114。「あと{N}回」は出さない）、\
otice==='TokenRejected'\（トークン無効）→「ログインの有効期限が切れました。もう一度ログインしてください」、通信エラーは従来どおり。\canSubmit\: \Verifying\・\Locked\ でなく、PINが形式を満たし（\isValidPinFormat\）、チームIDの入力欄があるとき \TeamId.tryCreate\ が成功するとき true。

### 4. `messageOfOperationError`
- **引数**: `error: AdminOperationError`。**戻り値**: `{ message: string; action: 'relogin' \| 'retry' \| 'reload' \| 'none' }`。
  - `PinRejected`→relogin（A-LOGINへ。UC-031）。`Locked`→relogin（秒数付き）。
  - `Validation`→欄ごとの文言は `messageOfIssue` が担当。全体メッセージは「入力内容を確認してください」。
  - `Conflict`→reload「他の運営者の変更により操作できませんでした。最新の内容を表示しています」。ただし名前変更の拒否は `error.code` で専用文言にする（変更WF 202612042124）: `NAME_ALREADY_IN_ROUND`→「R{先頭のラウンド} にはすでに{名前}さんがいます」（複数ラウンドは「（ほか{N−1}ラウンド）」を続ける）、`NAME_ABSENT_IN_ROUND`→「{名前}さんはR{先頭のラウンド}で欠席として記録されています」（同）、`ROSTER_FULL`→「名簿がいっぱい（100名）のため、新しい名前に変更できません。試合表・名簿は変わっていません」。`error.conflict` が無い（形不正）ときは汎用文言。
  - `Communication`→retry「保存できませんでした（通信エラー）。もう一度お試しください」。`serviceSuspected` が true のときは「サービスが一時停止している可能性があります」を併記（UC-032 AF-2）。
  - `ServiceUnavailable`→none（「サービスを利用できません。運営の管理者に連絡してください」。`PIN_NOT_SET` は「運営PINが設定されていません」）。`Unexpected`→retry「保存できませんでした。もう一度お試しください」。`NotLoggedIn`→relogin。
- **副作用/例外/依存**: なし。内部コード・スタックを文言に含めない（system-requirements.md 6.4）。**テスト観点**: 全8種別。
- **変更WF 202612071524（これが正）**: `error.kind` に `TokenRejected` を追加し、`relogin` とする（`TOKEN_INVALID`。端末のトークンを破棄してA-LOGINへ戻す。練習の未送信キューは消さない。AC-041）。文言は「ログインの有効期限が切れたか、無効になりました。再度ログインしてください」。`PinRejected` は交流戦の旧経路の名残として型に残るが、認可はトークンのため通常は発生しない。他の種別・文言は不変。
elogin\ とする（\TOKEN_INVALID\。端末のトークンを破棄してA-LOGINへ戻すが、練習の未送信キューは消さない。AC-041）。文言は「ログインの有効期限が切れたか、無効になりました。再度ログインしてください」。他の種別・文言は不変。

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
- **変更WF 202612071524**: 本関数は、公開ページのルート（チームなし）を返す役割のまま。A-SHARE と開発者ページの QR の URL は、`ShareLinkBuilder.publicUrl(teamId, baseUrl)`（`src/domain/team/share-link-builder.ts`。`<ルート>?team=<チームID>`）に本関数の結果を `baseUrl` として渡して作る（AC-094・095。UR-066）。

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

## チーム対応と練習の作り直し（変更WF 202612071524-team-mode-redesign。Step12 で差分設計から反映）

> 本章は変更WF 202612071524-team-mode-redesign の差分設計（delta-design-presentation-admin.md・delta-design-drum-roll.md・delta-design-team-auth.md・delta-design-practice-v2.md・delta-gui-design.md 2.5・2.6）を、実装（`src/presentation/admin/`。画面側の最終形）に合わせて反映したものである。**旧「練習機能の追加（変更WF 202612051511-practice-pairing）」の章（練習会・端末の localStorage 保存・PIN 付きアップロード・点数ボタン・`PracticeWorkspace` 系）は、練習会の廃止（UR-049〜051。AC-043〜047）に伴い本章に置き換えた。** 旧章の原本は `changes/202612051511-practice-pairing/` に履歴として残る。
> 画面の仕様の正は gui-design.md（A-LOGIN・A-MODE・A-PRACTICE）。練習のドメイン（`PracticeRecord`・`PairingPlanner` ほか）・同期（`PracticeSyncService`）の仕様は object-design-admin-page-application.md・object-design-shared-logic-domain.md。

### 1. 関数一覧（追加・変更・廃止）

| ファイル | 関数・部品 | 区分 | 役割 |
|---|---|---|---|
| `routing.ts` | `parseAdminHash` | 変更 | 上記 2. のとおり。`'mode'` ルートを追加、`'practice'` はモードに従属 |
| `login-state.ts` | `describeLogin` | 変更 | 上記 3. のとおり（チームID・同形の失敗文言） |
| `messages.ts` | `messageOfOperationError` | 変更 | `TokenRejected` を `relogin` にする |
| `render-login.ts` | `renderLogin(props: LoginProps)` | 変更 | 「チームID」「運営PIN」の2欄。「練習（PINなしで使えます）」リンクを削除 |
| `render-mode-select.ts` | `renderModeSelect(props: ModeSelectProps)` | 新規 | A-MODE（練習・交流戦の大きなボタン2つ） |
| `render-admin-app.ts` | `renderAdminApp(root, ctx)` | 変更 | ヘッダーにチーム表示名・モード切替・ログアウト。下部タブは交流戦モードのときだけ5つ |
| `render-share.ts`・`share-url.ts` | `renderShare`・`buildPublicViewerUrl` | 変更 | チーム別 URL（`?team=`）の QR・URL・コピー |
| `session-lifecycle.ts` | `createSessionLifecycle(deps)` | 新規 | ログイン・ログアウト・トークン無効・別チームのログイン時の後始末の束ね |
| `render-practice.ts` | `renderPractice(input)` | 変更 | 練習の本文全体（4切替＋保存状態バー） |
| `render-save-status.ts` | `renderSaveStatus(input)` | 新規 | 保存状態バー |
| `render-practice-roster.ts`・`handler-practice-roster.ts` | `renderRoster`・名簿の操作 | 変更 | 性別3ボタン・参加/不参加トグル・「全員を参加/不参加」 |
| `gender-buttons.ts`・`participation-toggle.ts` | `renderGenderButtons`・`renderParticipationToggle` | 新規 | 性別3ボタン・参加トグル |
| `render-practice-play.ts`・`render-practice-round.ts`・`handler-practice-play.ts` | `renderPlay`・`renderRoundCard`・試合の操作 | 変更 | 「次の試合を組む」・コート数入力・ドラムロールの結果入力 |
| `drum-roll-model.ts`・`drum-roll.ts` | `DrumRollModel`・`createDrumRoll` | 新規 | 数字のドラムロール（0〜30） |
| `render-practice-settings.ts`・`handler-practice-settings.ts` | `renderSettings`・設定の操作 | 変更 | 「対戦設定」。参加者だけが対象 |
| `render-practice-standings.ts` | `renderStandings` | 変更 | サーバー集計の全期間の成績・全消去 |
| `render-practice-clear-confirm.ts` | `renderPracticeClearConfirm(input)` | 新規 | 練習の記録の全消去の確認ダイアログ |
| `handler-practice.ts` | `dispatchPracticeAction`・`handlePracticeInput`・`submitPracticeForm`・`stopStandingsRefresh`・`closeClearConfirm` | 変更 | 練習の操作の振り分け |
| `practice-messages.ts`・`practice-ui-state.ts` | 文言・画面状態 | 変更 | 練習会・アップロードの文言と状態を削除、同期状態の文言を追加 |
| `render-practice-score.ts`・`render-practice-sessions.ts`・`render-practice-dialog.ts`・`handler-practice-remote.ts` | — | **廃止** | 点数ボタン・練習会の一覧と切替・PIN ダイアログ（アップロード・削除・上書き）・アップロード/読み込み/削除 |

### 2. ログインとモード選択

#### 2.1 `renderLogin(props: LoginProps): HTMLElement`
- 変更WF 202612071524: 要素の ID は `TEAM_ID_INPUT_ID`（`team-id-input`）・`PIN_INPUT_ID`（`pin-input`）・`LOGIN_SUBMIT_ID`（`login-submit`）。「チームID」欄の初期値は、直近にログインしたチームID（localStorage `pickle.admin.lastTeamId.v1`。PIN は復元しない）。失敗は `role="alert"`「チームIDまたはPINが正しくありません」（残り回数・チームの有無は出さない）。ロック中は秒数のカウントダウンだけ。PIN の「表示」「隠す」と「参加者向けページへ戻る」は維持。「練習（PINなしで使えます）」リンクは削除（AC-023・035）。
- テスト観点: 失敗文言・ロック文言の完全一致、チームIDの形式不正で送信不可、PIN の値が DOM の属性・文字列に残らない。

#### 2.2 `renderModeSelect(props: ModeSelectProps): HTMLElement`（新規）
- 「練習」「交流戦」の大きなボタン2つ（縦並び・48px以上）。現在のモードのボタンに `SELECTED_BADGE_TEXT`（「✓ 選択中」。色だけに頼らない）。注記 `MODE_NOTE_TEXT`「選ぶと参加者の画面も切り替わります」。保存中は `SAVING_TEXT`「切り替えています…」でボタンを無効にする。失敗は `role="alert"`（AC-031〜034・123）。
- 押下: `ModeService.select(mode)`（`application/admin/mode-service.ts`。`executor.run(token => gateway.setMode(token, mode))`。成功で現在のモードを更新し、選んだモードの画面へ移る。失敗は `AdminOperationError`）。再読み込み時は `ModeService.restoreFromServer(teamReader, teamId)` が `get_team` の `mode` で復元する（取得中に運営が自分でモードを選んだ場合・ログアウトした場合は上書きしない。AC-125）。
- 副作用: RPC `admin_set_mode`（トークン付き）。テスト観点: 選択中バッジ、保存中の無効化、失敗表示、未選択のときの表示。

#### 2.3 `renderAdminApp(root, ctx)` の変更
- ヘッダー: チーム表示名（`ModeService.teamName()`）・モード切替ボタン（常時。押すと `#/mode`）・ログアウト。交流戦モードのときだけ、イベント名タップ（A-EVENTS）と下部タブバー5つ（進行・編集・取込・設定・共有）を出す。練習モードは下部タブを出さず、画面内の4切替（名簿・試合・対戦設定・成績）と保存状態バーを出す。練習ではイベント管理を隠す。
- ルート `mode` は `renderModeSelect`、`practice` は `renderPractice`、他は従来の交流戦の画面（変更なし。AC-100・102）。再描画でフォーカス・入力欄の選択範囲・スクロール位置を維持する点は従来どおり。練習の確認ダイアログ（全消去）が開いている間は呼び出し元へフォーカスを戻さない。

#### 2.4 `createSessionLifecycle(deps: SessionLifecycleDeps): AdminSessionListener`（新規）
- **役割**: `AdminSession` の状態変化（ログイン成功・ログアウト・トークン無効・別チームのログイン）を購読し、後始末を1か所に束ねる（D-T06・AC-136）。
- **処理**: ログイン成功 → `AdminWorkspace.start(teamId)`・練習のワークスペース `start()`・`PracticeSyncService.restore(teamId)`・`ModeService.restoreFromServer`。ログアウト／トークン無効／別チームへの切替 → `UndoRegistry.clear()`・`AdminWorkspace.stop()`・練習のワークスペースの停止・成績の定期更新の停止・画面状態（取込・設定入力・ダイアログ・練習の入力）の初期化。**練習の未送信キューは消さない**（トークン無効のとき。AC-041）。別チームの旧トークンは破棄する。
- 副作用: 上記の開始・停止。例外: 外へ送出しない（ERRORログ）。テスト観点: ログアウトと再ログインで前のチームの Undo・ワークスペースが残らない。

### 3. 共有（A-SHARE）
- `renderShare(props: ShareProps)`: `publicUrl` はログイン中のチームの `ShareLinkBuilder.publicUrl(teamId, buildPublicViewerUrl(location.href))`（`?team=<チームID>` つき）。QR（`QR_CANVAS_ID`）・URL のテキスト・コピー・「QR画像を保存（PNG）」・前日確認ガイドは従来どおり。QR の生成失敗は `QR_ERROR_MESSAGE` を出して URL 表示を継続（従来どおり）。AC-094・095。

### 4. 練習の画面（`render-practice.ts` ほか）

#### 4.1 画面の状態 `practice-ui-state.ts`
- `type PracticeView = 'roster' | 'play' | 'settings' | 'standings'`（練習の画面内の切替。ハッシュは増やさない）。
- `interface PracticeUiState`（再描画しても入力が消えないよう保持）: `view`、名簿の追加フォーム（名前・性別・エラー）、修正中の人（`editingMemberId`・名前・性別・エラー）、CSV 取込の結果（`PracticeImportSummary`）、コート数の入力、入れ替え（`swapMode`・`swapFirst`）、`roundError`、設定（`settingsMemberId`・`settingsError`）、全消去の確認ダイアログの表示・失敗の状態。`createPracticeUiState()` が初期値を返し、`AdminUiState.practice` に持つ。練習会の名前・日付・端末内一覧・アップロード済み一覧・PIN 欄・`carryRoster` は廃止。

#### 4.2 `renderPractice(input: PracticeRenderInput): HTMLElement`
- `PracticeRenderInput = { model: PracticeRecordWorkspaceModel（同期状態 `syncState`・読み込み状態 `loadStatus` を含む）; ui: PracticeUiState; today: string（今日。日本時間の YYYY-MM-DD）; onScore: ScoreCommit; reducedMotion: boolean }`。4切替（名簿・試合・対戦設定・成績。`role="tablist"`・`id="practice-tab-{view}"`・本文 `id="practice-panel"` の `role="tabpanel"`）と、画面下部の保存状態バー（`renderSaveStatus`）。読み込み中はスケルトン。読み込みに失敗したら `role="alert"` と「サーバーの状態を読み込み直す」。フォーカスを受ける要素には、内容から決まる一意の `id`（例 `practice-participant-<id>`）を付ける（`focus-memory.ts` が `id` で復元するため。旧章と同じ規則）。

#### 4.3 `renderSaveStatus(input: SaveStatusInput): HTMLElement`（新規）
- `SaveStatusInput = { syncState: SyncState; loadStatus: PracticeLoadStatus; clearFailed?: boolean }`。`id="practice-save-status"`。
  - `Saved`: `role="status"`「保存しました」（読み込み中は「読み込み中…」）。
  - `Pending`: `role="status"`「未送信 N 件（通信できていません）」＋「再送する」（`practice-sync-retry`）。
  - `Sending`: 「送信しています…」。`AwaitingLogin`: 「ログインが必要です」。
  - `Rejected`: `role="alert"`「保存できなかった変更が N 件あります: 〈理由〉」＋「破棄」（`practice-discard-rejected` → `PracticeSyncService.discardRejected()`）と「サーバーの状態を読み込み直す」（`practice-reload` → `PracticeRecordWorkspace.reload()`）。サーバーが恒久的に拒否した変更はキューの先頭から外れ、後続の送信は続く。
  - 読み込み失敗: `role="alert"`＋「サーバーの状態を読み込み直す」。全消去に失敗: `role="alert"`（`SAVE_TEXT.clearFailed`）。
- 文言は `practice-messages.ts`（`SAVE_TEXT`・`messageOfPending(count)`・`messageOfRejected(rejected)`）。AC-038〜041。

#### 4.4 名簿 `renderRoster`・`gender-buttons.ts`・`participation-toggle.ts`
- `renderRoster(input: RosterRenderInput)`: 追加フォーム（名前＋性別3ボタン。既定は未設定。`<select>` は使わない）、CSV 取込（`<input type="file" accept=".csv,text/csv">`。取込した人は不参加から始まる。追加 N 件・飛ばした M 件）、上部に「全員を参加」「全員を不参加」（名簿0人のとき無効。**押下は1回の `setAllParticipation`**〔1リクエスト〕）と「N / 100名（参加 M 名）」、名簿の一覧（性別バッジ・参加トグル・修正・削除）。AC-048・061〜065・120・135・144。
- `renderGenderButtons(selected: Gender, field: 'add' | 'edit'): HTMLElement`: 男・女・未設定の3ボタン（`aria-pressed`。選択中は太枠＋チェック記号。48px以上）。`data-action="practice-gender"`・`data-field`。
- `renderParticipationToggle(member: PracticeMember): HTMLElement`: `role="switch"`・`aria-checked`・「参加」「不参加」の文字を常時表示（色だけに頼らない）。1タップで切替。
- 操作（`handler-practice-roster.ts`）: `addMember(ctx)`・`importCsv(ctx, file)`・`startEditMember`・`saveMember`・`cancelEditMember`・`removeMember`・`toggleParticipation(ctx, id)`・`setAllParticipation(ctx, participating)`・`pickGender(ctx, field, gender)`。いずれも `PracticeRecordWorkspace.apply(...)` の結果が失敗なら `rosterError` に入れて再描画（AC-072・074）。人の ID は安全な整数だけ受け付ける。削除は確認なし（名簿から外すだけ。過去のラウンドの表示は残る）。

#### 4.5 試合 `renderPlay`・`renderRoundCard`・`handler-practice-play.ts`
- `renderPlay(input: PlayRenderInput)`: 「次の試合を組む」ボタン（最初の試合も同じ。AC-119）、その横のコート数入力（1〜`MAX_COURTS`=25。既定値は `defaultCourtCount(participantCount)`）。参加者が `MIN_PARTICIPANTS`=4 人未満のときは理由「参加者が4人未満のため、ラウンドを作れません」。**参加者パネルは廃止**（参加者は名簿のトグルで決める）。今日（日本時間）のラウンドを新しい順に表示し、最新のラウンドは展開、過去は `<details>`（閉じた状態）。不参加の人は休みに出さない。
- `renderRoundCard(input: RoundCardInput)`: 見出し「ラウンド N」、各コートの試合（ペアA・ドラムロール・「vs」・ドラムロール・ペアB。360px 幅では縦積み）、結果なしバッジ、「結果を消す」ボタン、休みの人。最新ラウンドだけ「作り直し」「入れ替え」を出す。入れ替え中は名前を `practice-swap-pick` のボタンにする（1人目は `aria-pressed="true"`）。点数の確定は `ScoreCommit = (matchId, side, value) => void` で受ける。
- 操作: `startRound(ctx)`（`PracticeRecordRoundService.createNextRound(courtCount)`。失敗は `roundError`。AC-078）・`redoRound`（`redoLatest`）・`startSwap`・`pickSwap(ctx, id)`（1人目と同じ人をもう一度押すと取消）・`cancelSwap`・`commitScore(workspace, matchId, side, value)`・`clearResult(ctx, matchId)`（結果を消す。両ドラムロールを0表示・未操作に戻す。AC-105）。ペア決めの入力（名簿の登録順の添字を数値キーにして従来のアルゴリズムへ渡す。履歴は今日のラウンドだけ）は application 層の `PairingContextBuilder` が行う（D-T09）。
- テスト観点: 参加者4人未満の理由、コート数の範囲、最新ラウンドだけに作り直し・入れ替え、結果を消すと「結果なし」に戻る。

#### 4.6 ドラムロール `DrumRollModel`・`createDrumRoll`（新規。試合結果の入力。AC-066〜073・103〜105）
- `DrumRollModel`（純粋ロジック。DOM を知らない）: `MIN=0`・`MAX=30`・`STEP_LARGE=5`、`clamp(value)`（0〜30に丸める。NaN は 0）、`fromOffset(offsetPx, itemHeight)`、`snapOffset(value, itemHeight)`、`stepBy(value, steps)`、`settle(offsetPx, velocityPxPerMs, itemHeight)`（慣性の終点＝`fromOffset(offsetPx + velocity × 180ms)`）、`keyToValue(key, value)`（`ArrowUp/Down` ±1・`PageUp/Down` ±5・`Home` 0・`End` 30。**数字キーなどは `null`＝文字入力しない**）。
- `createDrumRoll(options: { label: string; value: number | null; onCommit(value: number): void; reducedMotion: boolean }): { element; setValue(value | null); destroy() }`: 幅56px以上・高さ144px（48px×3行）の窓。ポインタのドラッグ・マウスのホイール・キーボードで操作。**操作が止まってスナップが終わってから `DRUM_COMMIT_DELAY_MS`（400ms）後に `onCommit(value)` を1回だけ呼ぶ**（回している途中は呼ばない）。**値を実際に変えたときだけ呼ぶ**（触れただけ・元に戻しただけでは「結果あり」にならない。`value === null` は未操作で表示は0）。`role="spinbutton"`・`aria-valuemin/max/now`・`aria-label`（「ペアAの得点」「ペアBの得点」）。確定時のみ `aria-live="polite"`。`prefers-reduced-motion` では慣性を省く。縦スクロールとの競合を避けるため、窓の上だけ `touch-action: none`。
- 結果の確定: 左右いずれかの確定で、もう一方が未操作なら0として `MatchResult` を作り（`Scored(a, b)`。0対0は一度別の値で確定してから0に戻す操作で記録される。AC-069・071）、`PracticeRecordWorkspace.apply` → `PracticeSyncService.enqueue`（`targetKey = result:<matchId>` で畳み込み）。範囲外（30超・0未満）は選べず、サーバーの `RESULT_OUT_OF_RANGE` は二重防御。

#### 4.7 対戦設定 `renderSettings`・`handler-practice-settings.ts`
- タブ名「対戦設定」（AC-055。旧「設定」）。試合全体の対戦種類のON/OFF、人ごとの設定（ペア種類・「ペアにしない」「対戦させない」の相手・固定ペア）。**人ごとの設定の一覧と相手の選択肢は、参加している人だけ**。注記「不参加の人の設定は残っています。参加にすると再び効きます」。固定ペアの相手が不参加の行に「相手は不参加のため、この条件は今は使われません」（AC-057・122・137）。
- 操作: `toggleMatchup(ctx, kind)`・`openMemberSettings(ctx, id)`（もう一度押すと閉じる）・`togglePairKind`・`toggleAvoidPair`・`toggleAvoidOpponent`・`setFixedPartner(ctx, id, other | null)`（同じ相手の再指定と `null` は解除）。`kind` は定数の一覧に含まれるものだけ受け付ける。矛盾する設定は `settingsError` に理由を出して拒否（AC-086）。

#### 4.8 成績 `renderStandings`・全消去
- `renderStandings(input: StandingsRenderInput)`: 順位・名前・勝・敗・分・得点・失点・得失点差（サーバー集計の全期間）。注記「結果が入っている試合だけを数えています」。ページ下部に「練習の記録をすべて消す」（赤）。押下で `renderPracticeClearConfirm(input)`（`<dialog>`・キャンセルが先・「名簿と対戦設定は消えません」）→ `PracticeSyncService.clearAll()`（キューを経由しない）。
- **成績タブを開いている間は `STANDINGS_REFRESH_MS`（30秒）ごと、およびキューが空になったときに `PracticeRecordWorkspace.refreshProgress()`（`practice_get_state`）で再取得する。タブを離れる・ログアウトで `stopStandingsRefresh()` が止める**（M-6）。AC-070・077・130。

#### 4.9 操作の振り分け（`handler-practice.ts`）
- `dispatchPracticeAction(ctx, element): boolean`（`data-action` が `practice-` で始まるものを処理して true。未知の `practice-*` も扱ったとして true）、`handlePracticeInput(ctx, field, value): boolean`（`data-input` が `practice-` で始まる入力欄の値を `ui.practice` に反映。再描画しない）、`submitPracticeForm(ctx, form)`（`data-form`: `practice-member-add`・`practice-member-edit`）、`stopStandingsRefresh()`、`closeClearConfirm(ctx)`。`handler-dispatch.ts` は `practice-` で始まる操作を先頭で `dispatchPracticeAction` に渡す。
- `handlers.ts`: `PracticeRecordWorkspace.subscribe` と `PracticeSyncService.subscribe` の通知で再描画する。ボタンを押している間（`pointerdown`〜`click`。上限1秒）は描き直しを待たせる仕組み（`PRESS_GUARD_MS`。入力欄の `change` による描き直しでボタンが作り直されて `click` が起きない不具合を防ぐ）は維持する。
- 日付またぎ: 日付が変わると運営画面は今日（日本時間）の分だけを表示する（前日のラウンド・結果は表示せず修正もできない）。同じラウンドを2台が同時に保存したときは後勝ち。

### 5. 廃止したもの（旧章の対応表）

| 廃止 | 理由 | 置き換え先 |
|---|---|---|
| 運営ルート `#/practice` の PIN なし表示・ログイン画面の練習リンク・練習用の簡素なヘッダー | 認可はログイン必須（AC-035） | `parseAdminHash` が未認証を常に `login` にする |
| 練習会（名前・日付・新規・端末内一覧・切替）・`PracticeWorkspace`・`LocalStoragePracticeSessionStore` | 練習会の廃止（AC-043〜047） | サーバーの行単位データ（`PracticeRecordWorkspace`）と今日（日本時間）のラウンド |
| アップロード・読み込み・削除と PIN ダイアログ3種・上書き確認 | アップロードは自動保存に置換 | 保存状態バーと全消去 |
| 点数ボタン（−5/−1/＋1/＋5）・文字入力 | AC-066・073 | ドラムロール |
| 参加者パネル（選択ボタン列）・「試合を始める／次のラウンド」 | AC-048・119 | 名簿の参加トグル・「次の試合を組む」 |
| 端末への保存の警告（容量不足） | 保存先がサーバーになった | 保存状態バー（未送信・保存できませんでした） |
| 性別 `<select>` | AC-061〜063 | 性別3ボタン |
