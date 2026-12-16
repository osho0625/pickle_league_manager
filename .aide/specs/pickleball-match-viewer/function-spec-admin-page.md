# 関数仕様書: admin-page

> 本書は設計WFフェーズ8の関数部分の内側処理（object-designer-prompt.md, mode: phase8_function_spec, 対象成果物: admin-page）の手順をオーケストレータが代行して作成した。判断はAIが安全側で行い「AI判断」と明記する。

## 概要

- 対象プログラム成果物: admin-page（program-artifact-list.md #2）
- 設計モデル: 関数部分（layered-architecture.md 確定判定: 混合構成の関数部分＝プレゼンテーション層。クラス化部分は object-design-admin-page-application.md / object-design-admin-page-infrastructure.md）
- 変更WF 202612071524-team-mode-redesign（チーム対応と運営・公開ページの作り直し）の反映: 認可を PIN からトークンに置き換え、ログインをチームID＋運営PINにし、モード選択（A-MODE）を足し、練習の画面を「名簿・試合・対戦設定・成績」の4切替と保存状態バーに作り直した。**本書の 1〜23 の各仕様のうち、`main`・`parseAdminHash`・`describeLogin`・`messageOfOperationError`・`buildPublicViewerUrl`・`renderAdminApp`・`renderLogin`・`renderShare`・`bindAdminHandlers` は、各項の「変更WF 202612071524」の注記が正である。** 練習の画面と操作（旧「練習機能の追加（変更WF 202612051511）」の章）は廃止し、末尾の「チーム対応と練習の作り直し（変更WF 202612071524）」の章に置き換えた。
- 変更WF 202612081030-admin-tabs-practice-ui（運営ページの上部タブ化と練習の画面の整理）の反映: モード選択画面（A-MODE）を廃止して上部タブ「練習」「交流戦」に置き換え、`parseAdminHash` の引数・戻り値を変え、練習の画面内の切替ボタン列を下部タブバーへ、名簿の行をトグル＋名前＋3つのアイコンボタンへ、結果入力を5部品の1行へ、保存状態バーを成功時に何も出さない形に変えた。**下の「上部タブ化と練習の画面の整理（変更WF 202612081030）」の章が正で、本書の旧い記述のうち、`renderModeSelect`・A-MODE・`#/mode`・練習の切替ボタン列・全員参加/不参加・結果を消す・練習の記録の全消去の画面入口は廃止済みである**（各所に廃止と明記した）。
- 変更WF 202612081900-practice-simplify-header（練習画面の簡素化・名簿のモーダル化・ヘッダーの簡素化）の反映: ヘッダーを「チーム名・練習／交流戦の切替・ログアウトのアイコン」の3部品・1段にし（上部タブ `renderTopTabs` を `renderModeToggle` に置き換え、状態表示・イベント名ボタン・イベント管理の入口 `#/events` を廃止）、名簿の⚙・✐を行の展開から練習用モーダル（`<dialog>`。`render-practice-modal.ts`・`handler-practice-modal.ts`）に変え、練習の下部画面から成績を外し（`PRACTICE_VIEWS` は3値。`standings` は `SUSPENDED_PRACTICE_VIEWS` に残す）、試合の画面を組み合わせの表示だけにして（結果入力・「作り直し」「入れ替え」のボタンを廃止）名前のタップで選んで入れ替える形にし、公開ページの練習から結果と通算成績を外した。**末尾の「練習画面の簡素化・名簿のモーダル化・ヘッダーの簡素化（変更WF 202612081900）」の章が正で、本書の旧い記述のうち、`renderTopTabs`・`TOP_TAB_MODES`・イベント名ボタン・ヘッダーの状態表示（`headerStatusText`）・`#/events`・名簿の行内展開（`renderEditRow`・⚙のパネル展開）・成績の下部タブ・「作り直し」「入れ替え」ボタン・ドラムロールによる結果入力の画面入口は廃止（一時停止）済みである**（各所に廃止・一時停止と明記した。ドメイン・アプリケーション・インフラ・DB の変更はない。例外: D-032 で `practice-change-factory.ts` の `saveRound` を1件修正）。
- 変更WF 202612111000-login-dropdown-qr-tab（ログインのチーム選択・練習のコート数の初期値・QRタブ・運営ヘッダーのパドル）の反映: ログインの「チームID」入力欄をチームのドロップダウン（一覧は `TeamChoiceService`）に置き換え、画面名・タブ名「共有」を「QR」に改めて練習の下部タブにも「QR」（`PRACTICE_VIEWS` は4値）を足し、運営ヘッダーの先頭にパドル（10回タップで開発者ページ）を置き、練習のコート数の初期値を常に3（`DEFAULT_COURT_COUNT`）にした。**下の「ログインのチーム選択・QRタブ・運営ヘッダーのパドル（変更WF 202612111000）」の章が正**（各所に注記した）。
- バグ修正WF 202612161123-no-event-create-entry（イベントが無いチームの交流戦タブにイベント作成の入口）の反映: NoEvent の本文に「イベントを作る」ボタン（`messageScreen` の `'create-event'`）を足し、DLG-7 の確定を `EventAdminService.createAsCurrentEvent`（作成→現在化）の1回の呼び出しにした。**下の「NoEvent からのイベント作成（バグ修正WF 202612161123-no-event-create-entry）」の章が正**（各所に注記した）。
- 上流成果物（設計入力）: gui-design.md（A-LOGIN〜A-EVENTS・A-DLG・イベント制御表3.3・共通UIルール4章）、usecases（UC-011〜039）
- 採用プラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。エントリは `admin/index.html`。ハッシュルーティング。qrcode は運営ページのみ（QR描画関数が動的importで読み込む）。配置先（確定はphase10）: `src/presentation/admin/`。
- 設計時の考慮事項（仕様拡張の可能性）: 画面（タブ）の追加はルート定義＋描画関数の追加。文言は `messages` に集約。Undo対象が増えてもトースト表示関数は `UndoRegistry.pending` の結果を描くだけで変更不要。
- 方針（viewer-pageと共通）: (1)判断・変換（純粋関数）と描画・ハンドラ（DOM）を分ける。(2)動的文字列は `textContent`/`createElement` 経由のみで、`innerHTML` を使わない（`h` 関数。viewer-page の `h` と同じ仕様を admin 側に持つ。ページ間でコードを共有しない＝相互依存の禁止のため。重複は小さく許容する。AI判断）。(3)アクセシビリティ・UI規則は gui-design.md 4章（`<dialog>`・フォーカストラップ・Escape・`role="status"`/`"alert"`・タップ領域48px以上）。(4)保存系ボタンは処理中は無効化し二重送信を防ぐ。(5)通信系エラー後は必ず `AdminWorkspace.reload()` を実行してから再操作させる。

## 関数一覧

| # | 関数名 | 区分 | 役割（1文） |
|---|---|---|---|
| 1 | `main` | 起動 | コンポジションルート。旧キーを削除し、トークンを復元し、チームの範囲でワークスペース・練習の同期を組み立てて描画する（変更WF 202612071524） |
| 2 | `parseAdminHash` | 純粋 | ハッシュ・認証状態・モード・記憶した交流戦の下部画面から表示画面を決める（未認証は常にA-LOGIN。反対側のモードの画面を指すハッシュはモード側の画面に直す。変更WF 202612081030） |
| 3 | `describeLogin` | 純粋 | A-LOGINの状態（エラー文言・ロック秒・ボタン有効）を決める。選んだチームが一覧にあるかも送信可否に含める（変更WF 202612111000） |
| 4 | `messageOfOperationError` | 純粋 | `AdminOperationError` を利用者向けの日本語メッセージにする |
| 5 | `messageOfIssue` | 純粋 | `ValidationIssue` を欄ごとのエラー文言にする（UC-033） |
| 6 | `messageOfImportIssue` | 純粋 | `ImportIssue` を「N行目: 〜」形式の文言にする（UC-015） |
| 7 | `isSettingsDirty` | 純粋 | A-SETTINGSの入力が保存済みの値から変わっているかを判定する（DLG-8） |
| 8 | `splitRosterText` | （削除） | 変更WF 202612021415 で削除（運営の名簿入力の廃止。名簿は取込で自動作成される） |
| 9 | `buildTemplateCsv` | 純粋 | 取込専用CSVの雛形（ヘッダー行つき）を生成する（UR-008） |
| 10 | `buildPublicViewerUrl` | 純粋 | 公開ページのルートURLを現在のURLから組み立てる。チーム別の `?team=` は `ShareLinkBuilder` が付ける（UR-025・UR-066） |
| 11 | `h` | DOM補助 | 要素を `textContent`・属性で安全に作る（`innerHTML` を使わない） |
| 12 | `renderAdminApp` | 描画 | ヘッダー・ステータス行・タブバー・本文・トーストを描き直す |
| 13 | `renderLogin` | 描画 | A-LOGIN（チームの選択欄・運営PIN入力・表示切替・エラー・ロックのカウントダウン。変更WF 202612111000） |
| 14 | `renderProgress` | 描画 | A-PROGRESS（現在ラウンド・前へ/次へ・ラウンドチップ・組み合わせ） |
| 15 | `renderEdit` | 描画 | A-EDIT（ラウンドチップ・コートカード・名前枠・OPEN枠・休憩者行） |
| 16 | `renderImport` | 描画 | A-IMPORT（ファイル選択・雛形・サマリ・出場者数・注記・エラー/警告（名簿に無い名前の警告は廃止）・プレビュー・確定ボタン・上書きバナー） |
| 17 | `renderSettings` | 描画 | A-SETTINGS（設定入力・時刻プレビュー・保存。名簿入力は変更WF 202612021415 で廃止） |
| 18 | `renderShare` | 描画 | QR画面（A-SHARE。チーム別のQR・URL・コピー・PNG保存・前日確認ガイド。本文は `renderShareSections`。変更WF 202612111000） |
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
- **変更WF 202612071524（これが正）**: 起動順は固定（D-T06）。(1) `LegacyStorageCleaner.clean()`（旧キー `pickle.admin.pin.v1`〔sessionStorage〕・`pickle.practice.*` を削除。AC-134）→(2) `AdminSession(gateway, LocalStorageAdminTokenStore, logger)` と `session.restore()`（トークンの復元）→(3) 組み立て: `SupabaseAdminCommandGateway`・`AuthorizedCommandExecutor`（トークンを付けて実行）・`AdminWorkspace`（チームの範囲）・`ModeService`・`SupabaseTeamReader`・練習側（`PracticeRpcTransport`・`SupabasePracticeCommandGateway`・`PracticeSyncService`〔未送信キュー `LocalStoragePracticeQueueStore`・`BrowserConnectivityMonitor`〕・`PracticeRecordWorkspace`〔`LocalStoragePracticeStateCache`・`SupabasePracticeStateReader`〕・`PracticeRecordRoundService`〔`PairingPlanner(new MathPairingRandom())`〕・`PracticeRecordRosterImportService`〔`TextDecoderRosterCsvReader`・`RosterCsvParser`〕）。`createSessionLifecycle`（`session-lifecycle.ts`）が、ログイン成功・ログアウト・`TOKEN_INVALID`・別チームのログインのたびに、Undo の破棄（`UndoRegistry.clear()`）・`AdminWorkspace` と練習のワークスペース・同期の停止／開始を束ねる（AC-136）。ログイン成功の直後は、モード選択画面を経由せず、ログイン応答のモード（初回は `selectInitial` で選ぶ「練習」）のタブの、記憶した下部画面で開く。再読み込み・再起動のときも、サーバーのモード（`restoreFromServer`）のタブの、記憶した下部画面で開く（旧: ログイン直後は常にA-MODE。変更WF 202612081030）。`SessionStorageAdminPinStore` と、練習会の組み立て（`PracticeWorkspace`・`PracticeRemoteService`・`LocalStoragePracticeSessionStore` ほか）は廃止。PIN は保持しない。
- **変更WF 202612081030（これが正）**: 組み立てに `LocalStorageBottomScreenMemory(resolveLocalStorage(), logger)` を加え、`AdminServices.screenMemory` として渡す。`onTeamLoggedIn` は `mode.restoreFromServer(teamReader, team)` の結果（`RestoreResult`）が `'ConfirmedUnselected'` なら `mode.selectInitial()` を呼び（通知は出さない。保存失敗は `retryModeSync` が再試行する）、`'Unchanged'` 以外、または表示名が変わったとき `hashchange` を発火して描き直す（旧: 真偽値）。取得に失敗（`'Failed'`）したときは自動選択しない。`renderAdminApp` の `ctx` に `modeLoadFailed: mode.loadFailed()` を渡す。`createSessionLifecycle` の `mode` は `Pick<ModeService, 'reset'>`。

### 2. `parseAdminHash`
- **引数**: `hash: string`、`isLoggedIn: boolean`。**戻り値**: `'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events'`。未認証なら常に `login`。認証済みで不明・空は `progress`。ログイン画面（認証済みで `#/login`）は `progress`。
- **副作用/例外/依存**: なし。**テスト観点**: 7ルート×認証有無（gui-design.md F7・F17）。
- **変更WF 202612081030（これが正。変更WF 202612071524 の `entry`・`'mode'` を廃止）**: `parseAdminHash(hash: string, isLoggedIn: boolean, mode: DisplayMode, matchScreen: MatchScreenRoute = 'progress'): AdminRoute`（`src/presentation/admin/routing.ts`）。`AdminRoute = 'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice'`（**`'mode'`・`RouteEntry`（`'FreshLogin' | 'Restored'`）・`#/mode` を削除**）。`ADMIN_TAB_ROUTES = ['progress', 'edit', 'import', 'settings', 'share']`・`MatchScreenRoute = (typeof ADMIN_TAB_ROUTES)[number]`。規則（上から順に最初に合うもの）: ①未認証 → `login`（`#/practice` も同じ。AC-035）②モードが未確定（`unselected`）→ ハッシュが既知ならその画面、なければ `progress`（本文はモードが決まるまで読み込み中を出すので、この値は描画にも記憶の保存にも使われない）③モードが練習 → 常に `practice`（`#/practice` 以外のハッシュは反対側として `practice` に直す。`#/events` も含む）④モードが交流戦 → ハッシュが5タブならその画面、`#/practice`・空・不明（旧 `#/mode`・`#/login`・`#/events` を含む）は `matchScreen`（記憶した交流戦の下部画面）（**変更WF 202612081900: 旧「5タブまたは `#/events` ならその画面」から `#/events` を外した**。`ROUTE_OF_HASH` から `'#/events'` を削除。`AdminRoute` の `'events'`・`hashOfRoute` は残す〔画面コードを残す方針〕が、ハッシュからは到達しない。`isKnownAdminHash('#/events')` は false で、`#/events` を直接開いても書き換えず `matchScreen` の画面を出す）。新規の純粋関数: `hashOfRoute(route: AdminRoute): string`（`login` は `#/login`、他は `#/<route>`）・`isKnownAdminHash(hash: string): boolean`（既知の画面を指すか。`Object.hasOwn` で判定。反対側の画面を指すハッシュの書き換え判定に使う。空・不明なハッシュは書き換えない）。旧ブックマーク `#/mode`・`#/practice`・`#/events` は壊れずモード側の画面を開く。テスト観点（`routing.test.ts`）: 4規則×ハッシュ（5タブ・events〔練習・交流戦・未確定のいずれでもイベント管理を返さない。AC-053〕・practice・空・不明・旧 mode）×モード（practice・match・unselected）の表、未認証、`hashOfRoute`・`isKnownAdminHash`。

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
| `renderAdminApp` | `root`、`ctx: {session: AdminSessionModel; workspace: WorkspaceModel; route; pending: {label; remainingMs} \| null; uiState}` | `void` | `root` を置き換える（フォーカス・スクロール位置を保持）。未認証はA-LOGINのみ。認証済みはヘッダー（チーム名・練習／交流戦の切替・ログアウトのアイコンに先頭のパドルを加えた4部品・1段〔変更WF 202612111000〕。**旧: イベント名▼・ステータス行〔「現在ラウンド: R3 19:41 ・ 試合表更新 HH:MM」〕は廃止。変更WF 202612081900**）・本文・下部タブバー（`role="tablist"`）・トースト。練習の画面ではさらに、開いている練習用モーダルを `<dialog>` で描いて `showModal()` する | 描画例外は捕捉してERRORログ、エラー表示で代替 | 各描画関数、`formatClock`、`TimeOfDay.format` |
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
- **変更WF 202612081900**: ヘッダーのイベント名ボタン・NoEvent のリンク・`#/events` を廃止したため、上の処理のうち「イベント名タップ」「新規イベント作成（DLG-7）」「現在イベントにする（DLG-3）」「過去イベント閲覧」は運営の画面から到達できない（A-EVENTS・`renderEvents`・関連ハンドラのコードは残す）。**バグ修正WF 202612161123-no-event-create-entry: 「新規イベント作成（DLG-7）」だけは、現在のイベントが無いとき（NoEvent）の本文の「イベントを作る」ボタンから到達できる（章末）。A-EVENTS 画面から作る経路は到達しないまま。**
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
| 5 | ダイアログ（`renderDialog`） | `<dialog>` を返し、呼び出し側（`renderAdminApp`）が `showModal()` する。DLG-5・DLG-7 は入力のたびに作り直さず、エラー欄（`#dialog-error`）・名簿外の警告欄（`#dialog-warning`）の文言だけを差し替える。DLG-5 の名簿外の警告は入力中に判定する（空の名簿は照合しない）。DLG-7 の `eventId` はダイアログを開いたとき1回だけ採番し、再試行でも同じ値を使う（キャンセルして開き直すと新しい値）。DLG-7 の確定は `EventAdminService.createAsCurrentEvent` を1回呼び、処理中はダイアログの `busy` で「作成」を無効にする（バグ修正WF 202612161123-no-event-create-entry） | 入力欄のフォーカス・文字入力を壊さない。冪等な再送 |
| 6 | 未保存の確認（DLG-8） | 設定タブに未保存の入力があるまま別画面へのハッシュ移動が起きたら、ハッシュを `#/settings` へ戻してから DLG-8 を出す。「破棄して移動」で入力を捨てて元の移動先へ進み、「とどまる」で入力を保つ。入力状態は設定タブを開いている間だけ保持し、離れると破棄する | 戻るボタン・タブ・イベント名リンクのどれで移動しても同じ確認にする |
| 7 | 設定の保存 | 変更があった側だけ保存する（欄＝`saveSettings`、名簿＝`saveRoster`）。検証エラーは欄の直下に出し、1つでも指摘がある間と保存中は保存ボタンを無効にする。入力で該当欄の指摘を消す。欄の識別子は `eventName`・`team1Name`・`team2Name`・`startTime`・`matchMinutes`・`courtCount`、名簿は `team1`・`team2`（設計同期（フェーズ6）#7 と一致）。設定欄の保存が失敗したら名簿は保存しない。他の運営者が設定を変更していたとき（`revision` が入力開始時と異なる）は警告バナーを出し、入力は保つ。保存後は保存済みの値から入力状態を作り直し、「保存しました」を出す | UC-024・033、後勝ち |
| 8 | `messageOfIssue` | `courtCount` の `OUT_OF_RANGE` で下限が2以上のときは、使用中コートの指摘（「試合表で使用中のコートがあるため、N面未満にはできません」）とする（`ValidationIssueCode` に新しい種別を足さないため。設計同期（フェーズ6）#7 の `params.min` を使う）。名簿の指摘は `params.line` で「N行目: 」を付ける。`splitRosterText` が空行を除くため、この行番号は空行を除いた行の番号になる | 設計どおり（空行除去）。行番号の意味を明記 |
| 9 | A-EVENTS | 一覧の各カードに、現在イベント（「表示中」）に加えて編集対象（「編集中」）のバッジを出す。「現在イベントにする」は、確定後に編集対象も同じイベントにする。新規作成後は編集対象を新しいイベントにして設定タブへ進む（A-EVENTS 画面からは到達しない。NoEvent の本文からの作成では、作成したイベントが現在のイベントにもなる。バグ修正WF 202612161123-no-event-create-entry） | 運営者が今どのイベントを編集しているか分かるようにする |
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
| `routing.ts` | `parseAdminHash`・`hashOfRoute`・`isKnownAdminHash` | 変更 | 上記 2. のとおり（変更WF 202612081030）。`'mode'` ルートと `RouteEntry` を削除、`'practice'` はモードに従属 |
| `login-state.ts` | `describeLogin` | 変更 | 上記 3. のとおり（チームID・同形の失敗文言） |
| `messages.ts` | `messageOfOperationError` | 変更 | `TokenRejected` を `relogin` にする |
| `render-login.ts` | `renderLogin(props: LoginProps)` | 変更 | 「チームID」「運営PIN」の2欄。「練習（PINなしで使えます）」リンクを削除 |
| `render-mode-select.ts` | `renderModeSelect(props: ModeSelectProps)` | **廃止**（変更WF 202612081030） | A-MODE（練習・交流戦の大きなボタン2つ）。練習／交流戦の切替（`renderModeToggle`。変更WF 202612081030 では上部タブ `renderTopTabs`、変更WF 202612081900 で置き換え）に置き換え。ファイル・`SELECTED_BADGE_TEXT`・`SAVING_TEXT`・`MODE_NOTE_TEXT` を削除 |
| `render-admin-app.ts` | `renderAdminApp(root, ctx)` | 変更 | ヘッダーはチーム表示名・練習／交流戦の切替（`renderModeToggle`）・ログアウトのアイコンの3部品・1段（変更WF 202612081900。旧: 上部タブ・イベント名ボタン・状態表示）。練習用モーダルを `showModal()` で描く。下部タブバーは交流戦5項目・練習3項目（`renderBottomTabBar`。旧: 練習4項目） |
| `render-share.ts`・`share-url.ts` | `renderShare`・`buildPublicViewerUrl` | 変更 | チーム別 URL（`?team=`）の QR・URL・コピー |
| `session-lifecycle.ts` | `createSessionLifecycle(deps)` | 新規 | ログイン・ログアウト・トークン無効・別チームのログイン時の後始末の束ね |
| `render-practice.ts` | `renderPractice(input)` | 変更 | 練習の本文全体（本文＋保存状態バー。切替ボタン列は廃止し、下部タブバーは `renderAdminApp` が出す。変更WF 202612081030） |
| `render-save-status.ts` | `renderSaveStatus(input): HTMLElement \| null` | 変更 | 保存状態バー。成功時（保存済み・送信中・読み込み中）は何も出さない（変更WF 202612081030） |
| `render-practice-roster.ts`・`handler-practice-roster.ts` | `renderRoster`・名簿の操作 | 変更 | 性別3ボタン・名簿の行（トグルスイッチ＋名前＋⚙✐ゴミ箱のアイコンボタン。⚙・✐は練習用モーダルを開く。行の展開・`renderEditRow` は廃止。変更WF 202612081900）。「全員を参加/不参加」は廃止（変更WF 202612081030） |
| `gender-buttons.ts`・`participation-toggle.ts` | `renderGenderButtons`・`renderParticipationToggle` | 新規 | 性別3ボタン・参加トグル（トグルスイッチ。つまみの位置と ✓ で状態を示す） |
| `icon-button.ts` | `renderIconButton(options)`・`IconKind` | 新規（変更WF 202612081030）・変更（変更WF 202612081900） | 見える文字を持たないアイコンボタン（歯車・鉛筆・ゴミ箱・ログアウト。インライン SVG）。`haspopup?: 'dialog'` を追加 |
| `render-practice-controls.ts` | `renderSwitch`・`renderMemberButtons`・`ALLOWED_TEXT`・`FORBIDDEN_TEXT` | 新規（変更WF 202612081030） | 対戦設定のスイッチ・名簿の⚙パネルの人を選ぶボタン列。`render-practice-settings.ts` から移した共通部品 |
| `render-practice-member-setting.ts` | `renderMemberSetting(options)` | 新規（変更WF 202612081030）・変更（変更WF 202612081900） | 名簿の行の⚙で開く個人設定（`render-practice-settings.ts` から移動）。モーダルの本文に置くため先頭の見出し `h3` を出さない |
| `render-tab-bars.ts` | `renderModeToggle`・`renderBottomTabBar`・`MATCH_TAB_ITEMS`・`PRACTICE_TAB_ITEMS`・`BottomTabItem` | 新規（変更WF 202612081030）・変更（変更WF 202612081900。`renderTopTabs`・`TOP_TAB_MODES` を `renderModeToggle` に置き換え） | 練習／交流戦の切替・下部タブバー |
| `screen-memory.ts` | `rememberedMatchScreen`・`rememberedPracticeView`・`rememberScreens` | 新規（変更WF 202612081030） | 下部画面の記憶の橋渡し |
| `handler-tabs.ts` | `switchTab`・`entryHash`・`retryModeSync`・`reportModeOutcome` | 新規（変更WF 202612081030） | 上部タブの操作とモードの保存の再試行 |
| `render-practice-play.ts`・`render-practice-round.ts`・`handler-practice-play.ts` | `renderPlay`・`renderRoundCard`・試合の操作 | 変更 | 「次の試合を組む」・コート数入力・組み合わせの表示と名前のタップによる入れ替え（変更WF 202612081900。ドラムロールの結果入力・「作り直し」「入れ替え」ボタンは一時停止〔`renderDrum`・`renderOperations` を `export` で残す〕。変更WF 202612081030 の「結果を消す」・結果のバッジの廃止は維持） |
| `drum-roll-model.ts`・`drum-roll.ts` | `DrumRollModel`・`createDrumRoll` | 新規 | 数字のドラムロール（0〜30。変更なし） |
| `render-practice-settings.ts`・`handler-practice-settings.ts` | `renderSettings`・設定の操作 | 変更 | 「対戦設定」。試合全体の対戦種類だけ（`renderSettings({ rules })`）。人ごとの設定は名簿の行の⚙へ移動（変更WF 202612081030） |
| `render-practice-standings.ts` | `renderStandings` | 変更 | サーバー集計の全期間の成績（全消去ボタンは廃止。変更WF 202612081030）。変更WF 202612081900 で画面から到達できなくなった（一時停止。コードは残す） |
| `render-practice-clear-confirm.ts` | `renderPracticeClearConfirm(input)` | **廃止**（変更WF 202612081030） | 練習の記録の全消去の確認ダイアログ。入口ごと削除 |
| `handler-practice.ts` | `dispatchPracticeAction`・`handlePracticeInput`・`submitPracticeForm`・`stopStandingsRefresh`・`syncStandingsRefresh`・`STANDINGS_REFRESH_MS` | 変更 | 練習の操作の振り分け。`closeClearConfirm`・`confirmClear`・`switchView` を削除、`syncStandingsRefresh` を追加（変更WF 202612081030） |
| `practice-messages.ts`・`practice-ui-state.ts` | 文言・画面状態 | 変更 | 練習会・アップロードの文言と状態を削除、同期状態の文言を追加 |
| `render-practice-score.ts`・`render-practice-sessions.ts`・`render-practice-dialog.ts`・`handler-practice-remote.ts` | — | **廃止** | 点数ボタン・練習会の一覧と切替・PIN ダイアログ（アップロード・削除・上書き）・アップロード/読み込み/削除 |

### 2. ログインとモード選択

#### 2.1 `renderLogin(props: LoginProps): HTMLElement`
- 変更WF 202612071524: **変更WF 202612111000: 「チームID」入力欄をチームのドロップダウンに置き換えた（旧 `TEAM_ID_INPUT_ID`＝`team-id-input` は削除。下記末尾の節）。** 要素の ID は `TEAM_SELECT_ID`（`team-select`）・`PIN_INPUT_ID`（`pin-input`）・`LOGIN_SUBMIT_ID`（`login-submit`）。選択の初期値は、直近にログインしたチームID（localStorage `pickle.admin.lastTeamId.v1`。PIN は復元しない）。失敗は `role="alert"`「チームIDまたはPINが正しくありません」（残り回数・チームの有無は出さない）。ロック中は秒数のカウントダウンだけ。PIN の「表示」「隠す」と「参加者向けページへ戻る」は維持。「練習（PINなしで使えます）」リンクは削除（AC-023・035）。
- テスト観点: 失敗文言・ロック文言の完全一致、選んだチームが一覧にないとき送信不可（変更WF 202612111000。旧: チームIDの形式不正）、PIN の値が DOM の属性・文字列に残らない。

#### 2.2 `renderModeSelect`（**廃止**。変更WF 202612081030）
- A-MODE（「練習」「交流戦」の大きなボタン2つ・選択中バッジ・保存中表示）は廃止した。`render-mode-select.ts`・`renderModeSelect`・`SELECTED_BADGE_TEXT`・`SAVING_TEXT`・`MODE_NOTE_TEXT`・`AdminUiState.modeSaving`・`modeError`・`data-action="select-mode"`・ハンドラ `selectMode` を削除した。モードの選択は練習／交流戦の切替（下記 `renderModeToggle`・`switchTab`。変更WF 202612081030 では上部タブ `renderTopTabs`）に置き換えた（AC-001〜019）。
- 再読み込み時のモードの復元は `ModeService.restoreFromServer(teamReader, teamId)` が `get_team` の `mode` で行う（取得中に運営が自分でモードを選んだ場合・ログアウトした場合は上書きしない。AC-125）。結果は `RestoreResult`（`object-design-admin-page-application.md`）。

#### 2.3 `renderAdminApp(root, ctx)` の変更
- ヘッダー（変更WF 202612081900 が正。**変更WF 202612111000 で先頭にパドル `renderPaddleIcon()` を加えた4部品になった**。下記末尾の節）: `header(ctx)` は（パドルを除く）3部品を1段に並べる: チーム表示名（`div.team-name`。`ModeService.teamName()` が空でないときだけ。`title`・`aria-label` に全文）・**練習／交流戦の切替**（`renderModeToggle(ctx.mode ?? 'unselected')`。旧: 上部タブ `renderTopTabs`、さらにその前は「モード切替」リンク）・ログアウトのアイコンボタン（`renderIconButton({ icon: 'logout', label: 'ログアウト', id: 'admin-logout', action: 'logout', data: {} })` に `header-logout` を足す）。**イベント名ボタン（A-EVENTS への入口。旧 `showEventEntry`）・ステータス行（旧 `headerStatusText`）は廃止**（`formatClock` の import も削除）。下部タブバーは交流戦が5項目（進行・編集・取込・設定・共有）、練習が3項目（試合・名簿・対戦設定。変更WF 202612081900。旧: 成績を含む4項目）で、同じ `renderBottomTabBar` が項目の一覧だけを変えて作る（AC-021）。
- モードが未確定（`ctx.mode` が `undefined` または `'unselected'`）の間は、下部タブバーを出さず本文は読み込み中（`ctx.modeLoadFailed === true` のときは「現在の表示を確認できませんでした。上のタブから「練習」か「交流戦」を選んでください」）。モードが決まる前に練習の画面を描かない（`isModeUnresolved`）。
- ルート `practice` は `renderPractice`、他は従来の交流戦の画面（変更なし。AC-100・102）。再描画でフォーカス・入力欄の選択範囲・スクロール位置を維持する点は従来どおり。ダイアログは `ctx.ui.dialog !== null && (!isPractice || ctx.ui.dialog.kind === 'DLG-10')` のときだけ出す（練習の全消去の確認の分岐は廃止）。
- **練習用モーダルの描画（変更WF 202612081900）**: 練習の画面（`isPractice`）では、本文を描いたあと `showPracticeModal(root, ctx, scrollTop)`（非公開）が `renderPracticeModal({ roster: record.roster, settings: record.settings, ui: ctx.ui.practice })` を呼び、`dialog` が返れば `root.append(dialog)`・`dialog.showModal()`・`.practice-modal-body` の `scrollTop` を戻す。描き直す前に `practiceModalScrollTop(root)`（`.practice-modal-body` の `scrollTop`。なければ 0）で位置を覚える（再描画で先頭に戻さない。AC-014）。`restoreFocus` の第4引数（オーバーレイが開いているか）は `ctx.ui.dialog !== null || モーダルを描いたか`。`restoreFocus` のあと、練習の画面（`isPracticeScreen(ctx)`）で確認ダイアログもモーダルも開いていなければ `ctx.ui.returnFocusKey = null`（フォーカス復帰は1回で使い切る。残すと、あとの描き直しで⚙・✐へフォーカスが勝手に戻る）。DLG-10 とモーダルは同時に開かない。
- **`practiceScreen(ctx)`（変更）**: `renderPractice({ model: ctx.practice, ui: ctx.ui.practice, today })` を呼ぶ（旧: `onScore`・`reducedMotion: window.matchMedia(…).matches` も渡していた。`window.matchMedia` は呼ばない）。
- **`messageScreen(text, action)`（変更）**: `type MessageAction = 'reload' | 'none'`（旧 `'events'` を削除）。「現在のイベントがありません」は `'none'` で出し、「イベント管理へ」のリンクは出さない（AC-053）。`body()` の `ctx.route === 'events'` の分岐（イベント管理の描画コード）は残すが到達しない。**バグ修正WF 202612161123-no-event-create-entry: `type MessageAction = 'reload' | 'create-event' | 'none'`。「現在のイベントがありません」は `'create-event'` で出し、メッセージの下に `<button type="button" class="btn" data-action="new-event">イベントを作る</button>` を付ける（「イベント管理へ」のリンクは出さないまま。AC-053 は「リンクは無い・ボタンが1つある」に変更）。**
- `AdminRenderContext`: `mode?: DisplayMode`（練習／交流戦の切替の選択。省略時は未確定）、`modeLoadFailed?: boolean`（任意）を追加。**`practiceActions?: { readonly today: string }`（変更WF 202612081900。旧: `{ today, onScore }`。`ScoreCommit` の import を削除。`main.ts` は `practiceActions: { today: practiceWorkspace.today().value }` を渡し、`commitScore` を import しない）**。

#### 2.4 `createSessionLifecycle(deps: SessionLifecycleDeps): AdminSessionListener`（新規）
- **役割**: `AdminSession` の状態変化（ログイン成功・ログアウト・トークン無効・別チームのログイン）を購読し、後始末を1か所に束ねる（D-T06・AC-136）。
- **処理**: ログイン成功 → `AdminWorkspace.start(teamId)`・練習のワークスペース `start()`・`PracticeSyncService.restore(teamId)`・`ModeService.restoreFromServer`。ログアウト／トークン無効／別チームへの切替 → `UndoRegistry.clear()`・`ModeService.reset()`（変更WF 202612081030。旧: `restore('unselected')`。`deps.mode` は `Pick<ModeService, 'reset'>`）・`AdminWorkspace.stop()`・練習のワークスペースの停止・成績の定期更新の停止・画面状態（取込・設定入力・ダイアログ・練習の入力）の初期化。**練習の未送信キューも、下部画面の記憶も消さない**（トークン無効のとき。AC-013・041）。別チームの旧トークンは破棄する。
- 副作用: 上記の開始・停止。例外: 外へ送出しない（ERRORログ）。テスト観点: ログアウトと再ログインで前のチームの Undo・ワークスペースが残らない。

### 3. QR（A-SHARE。旧「共有」。変更WF 202612111000）
- 画面名・タブ名は「QR」（画面ID `A-SHARE`・`#/share`・`renderShare`・内部名 `share` は維持）。本文は `renderShareSections(props: ShareProps): HTMLElement[]`（`renderShare` はこれを包む）で、練習の「QR」タブからも使う。イベントの有無・試合表や練習の記録の読み込み状態に関係なく出す。
- `renderShare(props: ShareProps)`: `publicUrl` はログイン中のチームの `ShareLinkBuilder.publicUrl(teamId, buildPublicViewerUrl(location.href))`（`?team=<チームID>` つき）。QR（`QR_CANVAS_ID`）・URL のテキスト・コピー・「QR画像を保存（PNG）」・前日確認ガイドは従来どおり。QR の生成失敗は `QR_ERROR_MESSAGE` を出して URL 表示を継続（従来どおり）。AC-094・095。

### 4. 練習の画面（`render-practice.ts` ほか）

#### 4.1 画面の状態 `practice-ui-state.ts`
- **変更WF 202612081900（これが正）**: `export const PRACTICE_VIEWS = ['play', 'roster', 'settings'] as const`（練習の下部タブバーの並び（左から 試合・名簿・対戦設定）・記憶の許可リスト・`practice-view` 操作の許可リスト・項目の一覧の唯一の定義。**旧: 4値（末尾に `'standings'`）**）、`export const SUSPENDED_PRACTICE_VIEWS = ['standings'] as const`（**追加**。一時停止中の画面。画面から到達しないがコードを残すための定義）、`export type PracticeView = (typeof PRACTICE_VIEWS)[number] | (typeof SUSPENDED_PRACTICE_VIEWS)[number]`（4値の和。値の範囲は変わらず、`renderBody` の `switch (ui.view)`・`syncStandingsRefresh`・`PRACTICE_TAB_LABELS` が網羅のまま型検査を通る）。成績を再表示するときは `PRACTICE_VIEWS` に `'standings'` を足す1行で戻せる。`export type PracticeModal = { readonly kind: 'settings' | 'edit'; readonly memberId: string }`・`export function activePracticeModal(ui: Pick<PracticeUiState, 'settingsMemberId' | 'editingMemberId'>): PracticeModal | null`（**追加。純粋関数**。開いているモーダルを既存の状態から導く: `settingsMemberId` があれば `{kind:'settings'}`、なければ `editingMemberId` があれば `{kind:'edit'}`、どちらもなければ null。両方あるときは⚙が優先。新しいフィールドは足さず、同時に開くのは1つだけという規則はハンドラが保つ）。
- （旧・変更WF 202612081030）`PRACTICE_VIEWS = ['play', 'roster', 'settings', 'standings']`・`type PracticeView = (typeof PRACTICE_VIEWS)[number]` の4値（練習の下部タブバーの並び 試合・名簿・対戦設定・成績）。上の変更WF 202612081900 で3値＋一時停止の1値に置き換えた。
- `interface PracticeUiState`（再描画しても入力が消えないよう保持。**フィールドは変更WF 202612081900 でも変えない**）: `view`（初期値 `'play'`）、名簿の追加フォーム（名前・性別・エラー）、修正中の人（`editingMemberId`・名前・性別・エラー。**✐のモーダルが開いている人**）、CSV 取込の結果（`PracticeImportSummary`）、コート数の入力、入れ替え（`swapMode`〔一時停止中の方式の状態として型に残すが、画面は読まない〕・`swapFirst`〔**名前のタップで選んだ1人目**。同時に1つだけ〕）、`roundError`、設定（`settingsMemberId`＝**名簿の⚙で個人設定のモーダルを開いている人**〔なければ null〕・`settingsError`）。`createPracticeUiState()` が初期値を返し、`AdminUiState.practice` に持つ。練習会の名前・日付・端末内一覧・アップロード済み一覧・PIN 欄・`carryRoster` は廃止。**`clearConfirmOpen`・`clearBusy`・`clearFailed`（全消去の確認ダイアログの状態）は廃止**（変更WF 202612081030）。

#### 4.2 `renderPractice(input: PracticeRenderInput): HTMLElement`
- `PracticeRenderInput = { model: PracticeRecordWorkspaceModel（同期状態 `syncState`・読み込み状態 `loadStatus` を含む）; ui: PracticeUiState; today: string（今日。日本時間の YYYY-MM-DD） }`（**変更WF 202612081900: 旧 `onScore: ScoreCommit; reducedMotion: boolean` を削除**。`renderBody` は `renderRoster({ roster, ui })`〔`settings` を渡さない〕・`renderPlay({ record, today, ui })`・`renderSettings({ rules })`・`case 'standings'` は `renderStandingsPanel`〔到達しないが残す〕）。本文 `div.practice-panel#practice-panel`（`role="tabpanel"`・`aria-labelledby="practice-tab-{view}"`）と、その下の保存状態バー（`renderSaveStatus`。`null` のときは出さない）。**画面内の切替ボタン列（`.practice-tabs`・`renderTabs`・`VIEWS`）は廃止**し、下部タブバー（`renderBottomTabBar(PRACTICE_TAB_ITEMS, ui.practice.view, '練習メニュー')`。各項目が `id="practice-tab-{view}"`・`aria-controls="practice-panel"`・`data-action="practice-view"`・`data-view` を持つ）は `renderAdminApp` が画面下部に出す（変更WF 202612081030）。読み込み中はスケルトン。読み込みに失敗したら `role="alert"` と「サーバーの状態を読み込み直す」。成績の本文（`renderStandingsPanel`）は表＋注記だけ（全消去ボタンは廃止）。フォーカスを受ける要素には、内容から決まる一意の `id`（例 `practice-participant-<id>`）を付ける（`focus-memory.ts` が `id` で復元するため。旧章と同じ規則）。

#### 4.3 `renderSaveStatus(input: SaveStatusInput): HTMLElement | null`（変更WF 202612081030 で戻り値を `null` 可に変更）
- `SaveStatusInput = { syncState: SyncState; loadStatus: PracticeLoadStatus }`（`clearFailed` は廃止）。`id="practice-save-status"`。**うまくいっているときは何も出さない**（要素を作らず `null`。AC-060〜064。設計判断 D-S1）。判定の順:
  1. 読み込み失敗（`loadStatus === 'Failed'`）: `role="alert"`＋「サーバーの状態を読み込み直す」。
  2. `Rejected`: `role="alert"`「保存できなかった変更が N 件あります: 〈理由〉」＋「破棄」（`practice-discard-rejected` → `PracticeSyncService.discardRejected()`）と「サーバーの状態を読み込み直す」（`practice-reload` → `PracticeRecordWorkspace.reload()`）。サーバーが恒久的に拒否した変更はキューの先頭から外れ、後続の送信は続く。
  3. `Pending`: `role="status"`「未送信 N 件（通信できていません）」＋「再送する」（`practice-sync-retry`）。
  4. `AwaitingLogin`: `role="status"`「ログインが必要です」。
  5. `Sending`・`Saved`（読み込み中を含む）: `null`（旧: 「送信しています…」「保存しました」「読み込み中…」を出していた。再送の途中でバーが消え、失敗すれば未送信に戻って再表示される）。
- 文言は `practice-messages.ts`（`SAVE_TEXT = { loadFailed, awaitingLogin }`。`saved`・`sending`・`loading`・`clearFailed` は削除。`messageOfPending(count)`・`messageOfRejected(rejected)` は変更なし）。呼び出し側（`renderPractice`）は `null` のとき子に加えない。AC-038〜041・060〜064。

#### 4.4 名簿 `renderRoster`・`gender-buttons.ts`・`participation-toggle.ts`
- `renderRoster(input: RosterRenderInput)`（変更WF 202612081030 で `settings` を追加し、**変更WF 202612081900 で再び外した**）: `RosterRenderInput = { roster, ui }`（`settings` は練習用モーダルが使う）。追加フォーム（余白は CSS で決め、DOM の順序〔見出し・入力欄・性別ボタン・追加ボタン・失敗理由〕は変えない。入力欄と性別ボタンの間・性別ボタンと追加ボタンの間は 8px 以上、性別ボタンは 48px 以上。AC-001・002）（名前＋性別3ボタン。既定は未設定。`<select>` は使わない）、CSV 取込（`<input type="file" accept=".csv,text/csv">`。取込した人は不参加から始まる。追加 N 件・飛ばした M 件）、「N / 100名（参加 M 名）」、名簿の一覧。**「全員を参加」「全員を不参加」は廃止**（`renderBulk`・`.practice-bulk` を削除。AC-047）。
  - 名簿の行（`renderMemberRow(member)`。**変更WF 202612081900: 引数は `member` だけ。常に通常の行**）: `li.practice-member-item` の中に `div.practice-member`（行）だけ。行は `[参加トグル, span.practice-member__text[span.practice-name, 性別バッジ], ⚙, ✐, ゴミ箱]`。⚙・✐・ゴミ箱は `renderIconButton`（`renderRowButtons(member)`）:

    | icon | id | action | data | label | haspopup |
    |---|---|---|---|---|---|
    | gear | `practice-member-gear-<id>` | `practice-settings-open` | `data-member` | `<名前>の対戦設定` | `'dialog'`（`aria-haspopup="dialog"`。`aria-expanded` は付けない） |
    | pencil | `practice-member-edit-<id>` | `practice-member-edit-start` | `data-member` | `<名前>を修正` | `'dialog'` |
    | trash | `practice-member-remove-<id>` | `practice-member-remove` | `data-member` | `<名前>を名簿から削除` | なし |

    **行の展開・置き換えは廃止**（旧: ⚙が開いている人の行の下に個人設定のパネル `renderMemberSetting` を展開し、修正中の行を `renderEditRow`〔入力欄・性別・保存・取消の修正行〕に置き換えていた。`renderEditRow` を削除し、中身は練習用モーダル〔下記「変更WF 202612081900」の章 2.〕へ移した）。⚙・✐を押しても行の並びと高さは変わらない（AC-007・008）。名前は省略せず全文を出す（幅 360px で約5文字を超えると複数行になる。AC-032 の「名前のところだけが最大2行」より名前を省略しないことを優先。DS-9。要件との差は pending-issues.md で管理）。AC-026〜041・048・061〜065・078・120・135。
- `renderGenderButtons(selected: Gender, field: 'add' | 'edit'): HTMLElement`: 男・女・未設定の3ボタン（`aria-pressed`。選択中は太枠＋チェック記号。48px以上）。`data-action="practice-gender"`・`data-field`。
- `renderParticipationToggle(member: PracticeMember): HTMLElement`（引数・戻り値の型は変更なし。出力の DOM だけ変更。変更WF 202612081030）: トグルスイッチ。`button.toggle`（参加のとき `toggle on`）に `type="button"`・`role="switch"`・`aria-checked`・`aria-label="<名前>の参加"`・`id="practice-participation-<id>"`・`data-action="practice-participation"`・`data-member` を持ち、**見える文字を持たない**（旧: 「✓ 参加」「不参加」の文字の入れ替え）。子は `span.toggle__track[aria-hidden="true"]` の中に `span.toggle__thumb`（参加のときだけ文字「✓」）で、つまみの位置と ✓ で状態を示す。1タップで切替（AC-026〜028）。
- 操作（`handler-practice-roster.ts`）: `addMember(ctx)`・`importCsv(ctx, file)`・`startEditMember`・`saveMember`・`cancelEditMember`・`removeMember`・`toggleParticipation(ctx, id)`・`pickGender(ctx, field, gender)`。**`setAllParticipation(ctx, participating)`（全員の参加/不参加の画面入口）は廃止**（ドメイン・同期・RPC は残る）。いずれも `PracticeRecordWorkspace.apply(...)` の結果が失敗なら `rosterError` に入れて再描画（AC-072・074）。人の ID は安全な整数だけ受け付ける。削除は確認なし（名簿から外すだけ。過去のラウンドの表示は残る）。`removeMember` は、削除した人の⚙のモーダルが開いていれば閉じる（`practice.settingsMemberId === id.value` なら null にし、`settingsError` も null。変更WF 202612081030）。`startEditMember`・`saveMember`・`cancelEditMember` の変更は章「変更WF 202612081900」の 2.3 を参照（✐はモーダルで開く）。

#### 4.5 試合 `renderPlay`・`renderRoundCard`・`handler-practice-play.ts`
- `renderPlay(input: PlayRenderInput)`（`PlayRenderInput = { record, today, ui }`。**変更WF 202612081900: 旧 `onScore`・`reducedMotion` を削除**。`renderRoundCard({ round, roster, formerNames, isLatest, swapFirst: ui.swapFirst })` を呼ぶ）: 「次の試合を組む」ボタン（最初の試合も同じ。AC-119）、その横のコート数入力（1〜`MAX_COURTS`=25。初期値は定数 `DEFAULT_COURT_COUNT`（3）。参加者の人数によらず常に3で、端末には保存しない。空欄は初期値として扱う。**旧: `defaultCourtCount(participantCount)` は削除。変更WF 202612111000**。運営が入れた値は画面の描き直しでは戻らない。**記録される `court_count` は組んだ試合数**〔`practice-change-factory.ts` の `op.round.matches.length`。入力した数は `PairingPlanner` が使うコート数の上限にだけ使い、記録には使わない〕）。参加者が `MIN_PARTICIPANTS`=4 人未満のときは理由「参加者が4人未満のため、ラウンドを作れません」。**参加者パネルは廃止**（参加者は名簿のトグルで決める）。今日（日本時間）のラウンドを新しい順に表示し、最新のラウンドは展開、過去は `<details>`（閉じた状態）。不参加の人は休みに出さない。
- `renderRoundCard(input: RoundCardInput)`（**変更WF 202612081900 が正**。`RoundCardInput = { round, roster, formerNames?, isLatest, swapFirst }`。**旧 `swapMode`・`onScore`・`reducedMotion` を削除**）: 最新のラウンドは `section.practice-round.latest`［`h3.card-title`「ラウンド N」, 各コートのカード, 休みの人］、過去のラウンドは閉じた `details.practice-round.past`（名前は文字のみ）。**各コートのカードは組み合わせだけ**: `div.card.practice-match.court-card[data-match-court]` の中に `div.practice-match-head`［`span.court-badge`］と `div.practice-pairs`［`div.practice-side[data-side="A"][aria-label=ペアの読み上げ名]` > `div.practice-pair`（各人を縦2行）, `p.practice-vs`「vs」, `div.practice-side[data-side="B"]`］を縦に並べる（旧・変更WF 202612081030: `div.practice-score-row` の1行に `[ペアA, ペアAのドラムロール, 「vs」, ペアBのドラムロール, ペアB]` を置いていた。結果に関する文字〔点数・勝敗・「結果あり」「結果なし」〕とドラムロールは出さない。AC-022〜025）。**`renderName(input, id)`**: `isLatest` なら常に `button.name-button[type=button][id=practice-swap-r<ラウンド番号>-m<id>][data-action=practice-swap-pick][data-member=<id>][aria-pressed=(swapFirst===id.value)]`、そうでなければ `span.practice-name`（AC-033・036）。休みの人（`renderResting`）の名前も `renderName` を使う。**ボタンの振り分けの廃止**: 最新ラウンドの「作り直し」「入れ替え」「取消」ボタンと、入れ替え中だけ名前をボタンにする方式を廃止した（AC-030・031）。**一時停止して `export` で残す関数**（呼び出し元が無くなり、非公開のままだと `noUnusedLocals` と lint が失敗するため。JSDoc に「一時停止中（画面から呼ばない）。再表示するときは `renderMatch`・`renderRoundCard` から呼ぶ」）: `export function renderDrum(input: DrumInput, match: PracticeMatch, side: 'A' | 'B'): HTMLElement | null`（`DrumInput = { onScore: ScoreCommit; reducedMotion: boolean }`。`match.id` が null なら null）・`export function renderOperations(input: OperationsInput): HTMLElement`（`OperationsInput = { swapMode: boolean; swapFirst: string | null }`。`swapMode` なら案内文＋「取消」、そうでなければ「作り直し」「入れ替え」）。`export type ScoreCommit` は残す（`commitScore`・`renderDrum` が使う）。名前の表示は **名簿 → `formerNames`（名前の控え）→「（削除した人）」** の順（`RoundCardInput` に任意の `formerNames` を足し、`render-practice-play.ts` が `record.formerNames` を渡す。`displayName(roster, id)`。ID〔UUID・合成 ID〕は画面に出さない。休みの人・名前ボタンも同じ関数。DS-1・DS-4）。補助関数 `present`（null 除去。非公開。DS-15）は `render-practice-play.ts` に残る。ドラムロール（`drum-roll.ts`）の内部・入力方式・確定・保存は変更しない（一時停止中。AC-054）。点数の確定は `ScoreCommit = (matchId, side, value) => void`（型は変更なし）。
- 操作: `startRound(ctx)`（`PracticeRecordRoundService.createNextRound(courtCount)`。失敗は `roundError`。AC-078）・`pickSwap(ctx, id)`（**変更WF 202612081900: 名前のタップで選んで入れ替える**。`swapMode` を見ない。`swapFirst === null` なら選ぶ〔`swapFirst = id.value`・`roundError = null`〕、同じ名前なら解除〔`swapFirst = null`〕、別の名前なら `workspace.apply` で `record.swapInLatestRound(first, id)` を `{ kind: 'saveRound', round: 最新のラウンド }` の保存の経路で適用し、`roundError` に失敗を入れる〔成功なら null〕、成否にかかわらず `swapFirst = null`、成功なら `resetSwap`。再描画する。最新でないラウンドの名前は画面がボタンにしないため `pickSwap` に最新判定は持たせない。AC-033〜037・039）・`commitScore(workspace, matchId, side, value)`。**一時停止（画面から呼ばない。関数は残す）**: `redoRound`（`redoLatest`）・`startSwap`・`cancelSwap`・`commitScore`（変更なし）。`dispatchPlay` は `practice-round-start` と `practice-swap-pick` だけを扱い、`practice-redo`・`practice-swap-start`・`practice-swap-cancel`（書き換えられた属性を含む）は何も変えずに無視する（AC-030・031）。**保存の経路（D-032。AC-042）**: `practice-change-factory.ts` の `saveRound` は、ドメインの各試合の結果をそのまま送る（結果なしは `score1`・`score2` とも null。人が変わった試合だけが `swapInLatestRound` で結果なしになる）。サーバーの `practice_save_round` はラウンド全体を置き換えるため、別端末が後から変えた結果は全体置換で送った側が後勝ちになる。保存状態の表示（拒否時の理由・破棄・読み込み直し）は変更しない。選択状態は `startRound` の成功・`practice-view`・`refresh()`（練習以外の画面、または下部画面が試合以外）で解除する（AC-040）。**`clearResult(ctx, matchId)`（結果を消す。画面入口）は廃止**（ドメインの `PracticeRecord.clearResult`・旧種別の未送信の再送は残る。AC-056。変更WF 202612081030）。ペア決めの入力（名簿の登録順の添字を数値キーにして従来のアルゴリズムへ渡す。履歴は今日のラウンドだけ）は application 層の `PairingContextBuilder` が行う（D-T09）。
- テスト観点: 参加者4人未満の理由、コート数の範囲、最新ラウンドだけ名前がボタン（`aria-pressed`・48px以上）、名前のタップの選択・解除・入れ替え（別コート・休み・同じペア）、保存の失敗で選択解除、人が変わらない試合の結果が残り、変わった試合だけ結果なしに戻る（`practice-change-factory` の `saveRound` の送信内容）、結果・ドラムロール・「作り直し」「入れ替え」ボタンが画面に無い。

#### 4.6 ドラムロール `DrumRollModel`・`createDrumRoll`（新規。試合結果の入力。AC-066〜073・103〜105）
- **一時停止中（変更WF 202612081900）**: 練習の試合の画面から結果入力（ドラムロール）の入口を外した（AC-022〜026）。`drum-roll.ts`・`drum-roll-model.ts`・`createDrumRoll`・`commitScore`・`renderDrum`（`export` で残す）のコードと、`PracticeRecord.recordResult`・`setResult` の同期・RPC は残る。以下の仕様は再表示するときのために残した内容で、現在は画面から呼ばない。
- `DrumRollModel`（純粋ロジック。DOM を知らない）: `MIN=0`・`MAX=30`・`STEP_LARGE=5`、`clamp(value)`（0〜30に丸める。NaN は 0）、`fromOffset(offsetPx, itemHeight)`、`snapOffset(value, itemHeight)`、`stepBy(value, steps)`、`settle(offsetPx, velocityPxPerMs, itemHeight)`（慣性の終点＝`fromOffset(offsetPx + velocity × 180ms)`）、`keyToValue(key, value)`（`ArrowUp/Down` ±1・`PageUp/Down` ±5・`Home` 0・`End` 30。**数字キーなどは `null`＝文字入力しない**）。
- `createDrumRoll(options: { label: string; value: number | null; onCommit(value: number): void; reducedMotion: boolean }): { element; setValue(value | null); destroy() }`: 幅56px以上・高さ144px（48px×3行）の窓。ポインタのドラッグ・マウスのホイール・キーボードで操作。**操作が止まってスナップが終わってから `DRUM_COMMIT_DELAY_MS`（400ms）後に `onCommit(value)` を1回だけ呼ぶ**（回している途中は呼ばない）。**値を実際に変えたときだけ呼ぶ**（触れただけ・元に戻しただけでは「結果あり」にならない。`value === null` は未操作で表示は0）。`role="spinbutton"`・`aria-valuemin/max/now`・`aria-label`（「ペアAの得点」「ペアBの得点」）。確定時のみ `aria-live="polite"`。`prefers-reduced-motion` では慣性を省く。縦スクロールとの競合を避けるため、窓の上だけ `touch-action: none`。
- 結果の確定: 左右いずれかの確定で、もう一方が未操作なら0として `MatchResult` を作り（`Scored(a, b)`。0対0は一度別の値で確定してから0に戻す操作で記録される。AC-069・071）、`PracticeRecordWorkspace.apply` → `PracticeSyncService.enqueue`（`targetKey = result:<matchId>` で畳み込み）。範囲外（30超・0未満）は選べず、サーバーの `RESULT_OUT_OF_RANGE` は二重防御。

#### 4.7 対戦設定 `renderSettings`・`handler-practice-settings.ts`
- 変更WF 202612081030: タブ名「対戦設定」（AC-055。旧「設定」）。**画面の本文は試合全体の対戦種類のON/OFFだけ**: `renderSettings(input: SettingsRenderInput)`、`SettingsRenderInput = { rules: MatchupRules }`（旧: `{ rules, roster, settings, ui }`）。`<section class="practice-settings">` の中に `renderMatchups(rules)` だけを置く（`PRIORITY_NOTE` は残す。`renderSwitch` は `render-practice-controls.ts` から import）。**人ごとの設定（ペア種類・「ペアにしない」「対戦させない」の相手・固定ペア）は、名簿の行の⚙で開く個人設定のパネルへ移動**（`render-practice-member-setting.ts` の `renderMemberSetting({ member, setting, others, error })`。見出しは出さない〔変更WF 202612081900: 旧 `<h3 class="card-title">〈名前〉さんの設定</h3>` を廃止。練習用モーダルの `h2#practice-modal-title`「〇〇さんの設定」が見出し。パネルは行の下に展開せず、モーダルの本文に置く〕・対称性の注記・「ペアの種類」3スイッチ・各ボタン列・「固定ペアを解除」は従来と同じ。**変更点: ①`others` は名簿の全員から本人を除いたもの〔AC-078。旧: 参加の人だけ〕②「相手は不参加のため、この条件は今は使われません」の注記（`PARTNER_ABSENT_NOTE`）を出さない〔AC-045〕③`error` があれば見出しの直後に `<p class="err small" id="practice-settings-error" role="alert">`〔矛盾の理由。AC-040〕**）。個人設定の中のボタンの id（`practice-pairkind-…`・`practice-avoid-pair-…`・`practice-avoid-opponent-…`・`practice-fixed-…`・`practice-fixed-clear-…`）・`practice-settings-error` は維持する。人を選ぶボタン列（`practice-settings-member-<id>`・`data-other`）・`renderMembers`・`KEPT_NOTE`・`ERROR_ID` は廃止（設定の値・保存・組み合わせへの反映は変えない。AC-039）。設定の置き場所の旧記述: 「人ごとの設定の一覧と相手の選択肢は参加している人だけ」「注記: 不参加の人の設定は残っています…」は廃止した。固定ペアの相手が不参加のときペア決めの入力で条件を適用しない規則（AC-057・122・137）はドメイン側で変更なし。
- 操作: `toggleMatchup(ctx, kind)`・`openMemberSettings(ctx, id)`（`data-action="practice-settings-open"` の対象は行の⚙の `data-member`。旧: 人を選ぶボタン列の `data-other`。**変更WF 202612081900: トグルをやめ、常に開く**。モーダルの状態の規則は章「変更WF 202612081900」の 2.3）・`closeMemberSettings(ctx)`（追加）・`togglePairKind`・`toggleAvoidPair`・`toggleAvoidOpponent`・`setFixedPartner(ctx, id, other | null)`（同じ相手の再指定と `null` は解除）。`kind` は定数の一覧に含まれるものだけ受け付ける。矛盾する設定は `settingsError` に理由を出して拒否（AC-086）。`openMemberSettings` は ID だけを受け取り、名簿の全員の ID を受け付ける（変更WF 202612081900 でトグルをやめ、`closeMemberSettings` を追加。章「変更WF 202612081900」の 2.3）。

#### 4.8 成績 `renderStandings`・全消去
- **一時停止中（変更WF 202612081900）**: 練習の下部タブから「成績」を外し（`PRACTICE_VIEWS` は3値。AC-017〜019）、成績の画面に到達できない。`renderStandings`・`renderStandingsPanel`・`syncStandingsRefresh`・`startStandingsRefresh`・`stopStandingsRefresh`・`STANDINGS_REFRESH_MS` のコードは残り、`PRACTICE_VIEWS` に `'standings'` を足すだけで戻せる。記憶が「成績」だった端末は、許可リスト（3画面）外の値として既定の「試合」で開く（AC-020）。成績の表の見出し（`caption`）は、画面を再表示したとき表の最初の行に重ならないよう CSS で高さを持たせる（C-3。原因: `line-height: 0` で箱の高さが 0px）。以下の仕様は再表示するときのために残した内容。
- `renderStandings(input: StandingsRenderInput)`: 順位・名前・勝・敗・分・得点・失点・得失点差（サーバー集計の全期間）。注記「結果が入っている試合だけを数えています」。**「練習の記録をすべて消す」ボタンと確認ダイアログ（`renderPracticeClearConfirm`）は廃止**（変更WF 202612081030。AC-066。`PracticeSyncService.clearAll` とRPCは残る）。
- **成績画面を表示している間だけ `STANDINGS_REFRESH_MS`（30秒）ごと、およびキューが空になったときに `PracticeRecordWorkspace.refreshProgress()`（`practice_get_state`）で再取得する**（M-6。AC-070・077・130）。開始・停止は、描き直しのたびに `syncStandingsRefresh(ctx, route)`（`handler-practice.ts`。`route === 'practice'` かつ `ui.practice.view === 'standings'` のとき、タイマーが動いていなければ `startStandingsRefresh(ctx)`〔開いたとき1回取得＋30秒ごと〕。それ以外は `stopStandingsRefresh()`）が1か所で判定する（下部画面の切替・上部タブの切替・ログアウトのどれでも止まる。旧: `switchView` が開始・停止）。`handlers.ts` の `unbind` も `stopStandingsRefresh()` を呼ぶ（DS-16）。

#### 4.9 操作の振り分け（`handler-practice.ts`）
- `dispatchPracticeAction(ctx, element): boolean`（`data-action` が `practice-` で始まるものを処理して true。未知の `practice-*` も扱ったとして true）、`handlePracticeInput(ctx, field, value): boolean`（`data-input` が `practice-` で始まる入力欄の値を `ui.practice` に反映。再描画しない）、`submitPracticeForm(ctx, form)`（`data-form`: `practice-member-add`・`practice-member-edit`）、`stopStandingsRefresh()`、`syncStandingsRefresh(ctx, route)`。`handler-dispatch.ts` は `practice-` で始まる操作を先頭で `dispatchPracticeAction` に渡す。`practice-view`（下部タブバーの項目）は3値の `PRACTICE_VIEWS` で `view` を検証して `ui.practice.view` を更新し、**`ui.practice.swapFirst = null`（選択状態の解除。変更WF 202612081900）**にして再描画する（`standings` を指す `data-view` は許可リスト外として無視。成績の取得の開始・停止は `syncStandingsRefresh` が行う）。**`practice-modal-close`（変更WF 202612081900）**は `closePracticeModal(ctx)` を呼ぶ。`dispatchPlay` は `practice-round-start`・`practice-swap-pick` だけ（import は `pickSwap, startRound`）、`dispatchRoster` から `practice-member-edit-cancel` の case を削除した（`cancelEditMember` は `handler-practice-modal.ts` 側から呼ぶ）。**廃止した `data-action`（変更WF 202612081900）**: `practice-redo`・`practice-swap-start`・`practice-swap-cancel`・`practice-member-edit-cancel`（未知の `practice-*` は何も変えずに無視する）。**廃止した `data-action`**: `practice-participation-all`・`practice-participation-none`・`practice-clear-result`・`practice-clear-open`・`practice-clear-cancel`・`practice-clear-confirm`・`select-mode`（`closeClearConfirm`・`confirmClear`・`switchView` も削除。変更WF 202612081030）。
- `handlers.ts`: `PracticeRecordWorkspace.subscribe` と `PracticeSyncService.subscribe` の通知で再描画する。ボタンを押している間（`pointerdown`〜`click`。上限1秒）は描き直しを待たせる仕組み（`PRESS_GUARD_MS`。入力欄の `change` による描き直しでボタンが作り直されて `click` が起きない不具合を防ぐ）は維持する。
- `handlers.ts` の練習用モーダルの閉じる操作（変更WF 202612081900）: `onCancel`（Esc）は `event.target` が `id === PRACTICE_MODAL_ID` の `HTMLDialogElement` なら `closePracticeModal(actionContext)`、それ以外の `HTMLDialogElement` は従来の `closeDialog`。どちらも `event.preventDefault()`。`onClick` は、`event.target` が練習用モーダルの `dialog` 自身（余白 0 の dialog のため暗い背景のクリック）で、かつ押し始め（`pointerdown`・`mousedown` の capture リスナーで記録）も dialog 自身だったときだけ `closePracticeModal` を呼ぶ（入力欄で文字を選ぼうと押し始めて背景で離したときは閉じない。判定のあと記録を戻す。DS-002）。`refresh()` は `route !== 'practice'` または `ui.practice.view !== 'play'` のとき `ui.practice.swapFirst = null`。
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
| モード選択画面（A-MODE。`renderModeSelect`・`#/mode`・`selectMode`・`select-mode`）（変更WF 202612081030） | AC-004・005 | 練習／交流戦の切替（`renderModeToggle`〔旧 `renderTopTabs`。変更WF 202612081900〕・`switchTab`・`switch-tab`） |
| 練習の画面内の切替ボタン列（`.practice-tabs`・`renderTabs`）（同） | AC-020・023 | 練習の下部タブバー（`renderBottomTabBar(PRACTICE_TAB_ITEMS, …)`） |
| 「全員を参加」「全員を不参加」・「結果を消す」・「練習の記録をすべて消す」と確認ダイアログ（`renderPracticeClearConfirm`）（同） | AC-047・056・066 | なし（画面からの入口だけ削除。ドメイン・同期・RPC・未送信の旧種別の再送は残す） |
| 結果の「結果あり」「結果なし」バッジ・保存状態バーの「保存しました」「送信しています…」「読み込み中…」（同） | AC-053・060〜064 | なし（成功時は何も出さない。失敗・未送信・ログインが必要のときだけ表示） |

### 上部タブ化と練習の画面の整理（変更WF 202612081030-admin-tabs-practice-ui）

> 差分設計（delta-design.md・delta-design-tabs-routing.md・delta-design-practice-ui.md・delta-object-design.md O-4）と実装（`src/presentation/admin/`）に合わせて反映した。上の各項で既に直した記述の補足と、新規関数の仕様をまとめる。受入基準の対応は gui-design.md（G-1〜G-12）と change-requirements.md（AC-001〜082）。

#### 5.1 上部タブと下部タブバー（`render-tab-bars.ts`）
- **`renderModeToggle(mode: DisplayMode): HTMLElement`（変更WF 202612081900。旧 `renderTopTabs(mode)` と `TOP_TAB_MODES` を置き換え。DOM と属性が変わる）**: `<div class="mode-toggle" role="group" aria-label="表示の切替">` に `<button type="button" class="mode-toggle-option" aria-pressed data-action="switch-tab" data-mode="practice|match">`×2（文字は「練習」「交流戦」。2つのボタンは非公開の定数 `MODE_TOGGLE_OPTIONS`〔`{ mode: 'practice', text: '練習' }`・`{ mode: 'match', text: '交流戦' }`〕から `map` で作る。DS-007）。選択中は `.on`・`aria-pressed="true"`、もう一方は `aria-pressed="false"`。`mode` が `unselected` のときはどちらも `aria-pressed="false"`。`role="tab"` を使わないのは、切替の本文がヘッダーの外にあり tabpanel と対にならないため。`data-action="switch-tab"`・`data-mode` は旧と同じなので `handler-dispatch.ts`・`switchTab` は変更不要（各ボタン 48px 以上。AC-045・046）。
- （旧・変更WF 202612081030）`renderTopTabs(mode)`: `<nav class="top-tabs" role="tablist">` に `button.top-tab[role=tab][aria-selected]`×2。上の `renderModeToggle` に置き換えた。
- `BottomTabItem`（判別共用体）: `{ id; icon; text; kind: 'link'; href }`（交流戦。ハッシュ移動）または `{ id; icon; text; kind: 'action'; action; data: Record<string,string>; domId?; controls? }`（練習。`data-action` で状態を切り替える）。
- `renderBottomTabBar(items: readonly BottomTabItem[], currentId: string, ariaLabel: string): HTMLElement`: `<nav class="tabbar" role="tablist" aria-label>`。`link` は `<a role="tab" href aria-selected>`、`action` は `<button type="button" role="tab" aria-selected data-action data-* [id=domId] [aria-controls=controls]>`。各項目は `<b aria-hidden="true">`（アイコン）＋文字。選択中は `.on`。`currentId` が一覧にない（例: 交流戦のイベント管理 `events`）ときはどの項目も `.on` にしない。交流戦と練習で同じ関数・同じ見た目（項目の一覧と `ariaLabel` だけが違う。交流戦 `'運営メニュー'`・練習 `'練習メニュー'`。AC-021）。`.tabbar button { line-height: inherit; }`（練習の button と交流戦の a で高さを揃える。DS-5）。
- `MATCH_TAB_ITEMS`: `ADMIN_TAB_ROUTES` を `map` し、アイコンと文字は `Record<MatchScreenRoute, …>`（`progress` ▶進行・`edit` ✎編集・`import` ⇪取込・`settings` ⚙設定・`share` ▣共有）から引く。`href: '#/<id>'`。`PRACTICE_TAB_ITEMS`: `PRACTICE_VIEWS`（3値。変更WF 202612081900。旧4値）を `map` し、`Record<PracticeView, …>`（`play` ▶試合・`roster` ☰名簿・`settings` ⇄対戦設定・`standings` ★成績。`standings` の文言は一時停止中の画面の再表示に備えて残す）から引く。結果は3項目。`action: 'practice-view'`・`data: { 'data-view': id }`・`domId: 'practice-tab-<id>'`・`controls: 'practice-panel'`。並び・要素は型で網羅を保証する。
- テスト観点: 役割・属性・並び・選択表示（AC-001〜003・020〜023）、練習の項目の並びが `PRACTICE_VIEWS` と一致、高さの差が1px以内（`admin-layout.browser.test.ts`）。

#### 5.2 アイコンボタン（`icon-button.ts`）
- `renderIconButton(options: { icon: IconKind; label: string; id: string; action: string; data: Readonly<Record<string, string>>; expanded?: boolean; haspopup?: 'dialog' }): HTMLElement`（変更WF 202612081900: `haspopup` を追加。指定したときだけ `aria-haspopup="dialog"` を付ける。⚙・✐が使う）。`IconKind = 'gear' | 'pencil' | 'trash' | 'logout'`（`logout` を追加。扉と矢印の線画。ヘッダーのログアウトが使う。AC-047）。`<button type="button" class="icon-btn" id aria-label=label data-action data-*>` の中に、`aria-hidden="true" focusable="false"` の `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`（`path`・`circle`・`line` だけの線画）。SVG は `document.createElementNS('http://www.w3.org/2000/svg', …)` で作り、**`innerHTML` を使わない**（`dom.ts` の `h` は変更しない）。`expanded` が指定されたときだけ `aria-expanded` を付ける。見える文字を持たない。テスト観点: 3種の `aria-label`・`aria-hidden` の svg・`data-*` の伝達・`expanded`（AC-030・031・033・034）。

#### 5.3 下部画面の記憶の橋渡し（`screen-memory.ts`。関数だけ・状態を持たない）
- `rememberedMatchScreen(memory: BottomScreenMemory, teamId: string | null): MatchScreenRoute`: `memory.load(teamId, 'match')` を `ADMIN_TAB_ROUTES`（許可リスト）で検査し、なければ・許可外・`teamId === null` なら `'progress'`（AC-075）。
- `rememberedPracticeView(memory, teamId): PracticeView`: 同様に `PRACTICE_VIEWS` で検査し、既定は `'play'`。
- `rememberScreens(memory: BottomScreenMemory, teamId: string | null, mode: DisplayMode, route: AdminRoute, practiceView: PracticeView): void`: モードが練習で `route === 'practice'` なら `practiceView` を、モードが交流戦で `route` が5タブのどれかならその `route` を保存する。**`memory.load` した値と同じなら書かない**（描き直しのたびに書き込まない）。モードが未確定・`route` が `events`・`login`・`teamId === null` のときは何もしない。許可リスト外の値（localStorage が書き換えられた場合）は記憶なしとして既定に戻す（入力検証）。テスト観点: 許可外は既定／既定は progress・play／保存は変わったときだけ（`setItem` の呼び出し回数を数える本物の `Storage` 互換オブジェクト）／モード未確定・events では書かない。

#### 5.4 練習／交流戦の切替の操作（`handler-tabs.ts`。変更WF 202612081900 で「上部タブ」から名称変更。関数は同じ）
- `switchTab(ctx: ActionContext, rawMode: string | undefined): void`（`data-action="switch-tab"`）: ①`rawMode` が `practice`・`match` 以外なら何もしない ②移動先ハッシュ＝練習は `#/practice`、交流戦は記憶した下部画面（なければ `#/progress`）③現在と同じモードなら何もしない（保存も画面の移動もしない。変更WF 202612081900: 旧「交流戦で `location.hash === '#/events'` のときだけ記憶した画面へ移る」の分岐〔`EVENTS_HASH`〕を削除。イベント管理への入口が無くなったため）④現在が交流戦で設定タブに未保存の変更がある（`ctx.snapshot()` と `isSettingsDirty`）ときは、モードも画面も変えずに DLG-8（`dialogContext = { kind: 'unsaved', destination, mode: rawMode }`）を開いて終わる（確認で破棄したときだけ `confirmDialog` が `switchTab` を呼び直す）⑤それ以外は `services.mode.select(rawMode)`（画面のモードはここで切り替わる）→ `ctx.navigate(destination)` → 戻り値の Promise の結果を `reportModeOutcome` へ渡す。
- `entryHash(ctx): string`: ログイン直後・初回の自動選択のあとの移動先。モードが練習なら `#/practice`、それ以外は交流戦の記憶した下部画面（なければ `#/progress`）。
- `retryModeSync(ctx): void`: `services.mode.hasUnsynced()` のときだけ `services.mode.flush()` を呼ぶ（`online` の通知・15秒ごと）。結果は通知しない（`switchTab` の失敗通知が済んでいるため）。
- `reportModeOutcome(ctx, outcome: ModeOutcome): void`: 成功は何も出さない。`relogin` の失敗（トークン無効・未ログイン）も出さない（ログイン画面へ戻る）。失敗は通知欄へ: `Communication` は info「通信できないため、参加者の画面への切り替えは通信が戻ってから反映されます」、それ以外は error（`messageOfOperationError` の文言）。**通知は `setTimeout(0)` で次のタスクへ遅らせて出す**（`hashchange`〔`ui.notice = null`〕より後に出すため。待つ間にログアウトしていたら出さない。DS-6）。
- テスト観点: AC-003・006・007（保存の呼び出しが1回）・009（下部画面の切替ではモードを保存しない）・011・014・076（保存に失敗してもタブは切り替わり通知が出る）、未保存の設定での確認、同じタブの再押しは保存しない、不正な `data-mode` は無視、保存失敗の通知が `hashchange` で消されない。

#### 5.5 `handlers.ts`・`handler-actions.ts`・`handler-dispatch.ts`・`ui-state.ts`・`handler-support.ts` の変更
- `handlers.ts`: `currentRoute()` は `parseAdminHash(location.hash, loggedIn, services.mode.current(), rememberedMatchScreen(services.screenMemory, teamId))`。`refresh()` は（押下中の待機の判定の後、この順）: ①未ログインなら記憶の復元済みの印と `ui.practice.view = 'play'` を戻す ②ログイン中で復元済みのチームでなければ、`ui.practice.view = rememberedPracticeView(...)` を1回だけ復元 ③`route` を決め、モードが確定していて `isKnownAdminHash(location.hash)` かつ `location.hash !== hashOfRoute(route)` なら `history.replaceState(null, '', hashOfRoute(route))`（履歴を増やさない。空・不明なハッシュは書き換えない。DS-8）④`rememberScreens(...)` ⑤`syncStandingsRefresh(ctx, route)` ⑥従来の `lastTabHash`・`syncSettingsDraft`・`render`。`onCancel` は全消去の確認の分岐を削除し `closeDialog` のみ（変更WF 202612081030）。変更WF 202612081900 で、練習用モーダルは `closePracticeModal` に振り分ける（4.9 の「`handlers.ts` の練習用モーダルの閉じる操作」）。`onTick` は定数 `MODE_RETRY_TICKS = 15` 回に1回 `retryModeSync`、`window` の `online` でも `retryModeSync`（解除関数で `removeEventListener`）。`unbind` は `stopStandingsRefresh()` も呼ぶ。
- `handler-actions.ts`: `login` 成功時は `services.mode.restore(outcome.mode, outcome.displayName)` の後、`services.mode.selectInitial()`（未選択のときだけ練習を選ぶ。結果は `reportModeOutcome`）→ `ctx.navigate(entryHash(ctx))`（旧: `#/mode` へ移動）。`selectMode` を削除（`switchTab` に置き換え）。`performLogout` は `services.mode.reset()`（`ui.modeSaving`・`ui.modeError`・`ui.practice.clearConfirmOpen` の代入を削除。`stopStandingsRefresh()` は残す）。
- `handler-dispatch.ts`: `case 'select-mode'` を `case 'switch-tab': switchTab(ctx, element.dataset['mode'])` に置き換え。`confirmDialog` の `DLG-8` は、`dialogContext.mode` があれば `ui.settings = null; closeDialog(ctx); switchTab(ctx, dialogContext.mode)`、なければ従来どおり `navigate`。
- `ui-state.ts`: `modeSaving`・`modeError` を削除（通知は `ui.notice` に統一）。`DialogContext` の `unsaved` に `mode?: SelectableMode` を追加（任意）。`handler-support.ts`: `AdminServices` に `screenMemory: BottomScreenMemory` を追加（必須。`main.ts` が組み立てる）。

#### 5.6 インターフェース影響（呼び出し元は Grep 済み。詳細は delta-design.md「インターフェース影響サマリ」I-1〜I-13）
- `parseAdminHash` の引数が変わった（呼び出し元: `handlers.ts`・`routing.test.ts`・`handlers.browser.test.ts`）。`renderSaveStatus` は `HTMLElement | null`（呼び出し元: `render-practice.ts`・`practice-screens.browser.test.ts`）。`renderSettings`（練習。`render-practice-settings.ts`）の入力は `{ rules }`、`renderRoster` の入力に `settings` を追加（呼び出し元: `render-practice.ts`。交流戦の同名の `renderSettings`〔`render-settings.ts`〕は別関数で変更なし）。`data-action="practice-settings-open"` の対象は `data-member`、個人設定を開くボタンの id は `practice-member-gear-<id>`。`data-action="practice-view"`・`data-view`・`id="practice-tab-<view>"` は維持。変更なし（確認済み）: `drum-roll.ts`（`createDrumRoll`）・`ScoreCommit`・`commitScore`・`renderParticipationToggle(member)` のシグネチャ・`AdminCommandGateway.setMode`・公開ページ・DB・RPC。
- 削除する CSS クラス: `.practice-tabs`・`.practice-bulk`・`.mode-select*`。追加: `.top-tabs`・`.top-tab`・`.icon-btn`・`.practice-member-item`・`.practice-score-row` ほか（詳細は gui-design.md・delta-design-styles.md）。

---

## 練習画面の簡素化・名簿のモーダル化・ヘッダーの簡素化（変更WF 202612081900-practice-simplify-header）

> 差分設計（changes/202612081900-practice-simplify-header/ の delta-design.md と分割ファイル delta-design-header-routing.md・delta-design-practice-modal.md・delta-design-practice-play.md・delta-design-viewer.md・delta-object-design.md・delta-ddd-modeling.md）と実装（`src/presentation/admin/`・`src/presentation/viewer/`）に合わせて反映した。設計同期は design-sync-log.md の DS-001〜DS-008。受入基準は change-requirements.md（AC-001〜064）。**影響は運営ページ・閲覧ページのプレゼンテーション層だけ**で、ドメイン・インフラ・DB・RPC は変更しない（例外: D-032 でアプリケーション層の `practice-change-factory.ts` を1ファイル修正。DS-004）。上の各項の注記と本章が食い違うときは、本章が正。

### 1. 変更・追加・削除するシンボル（before → after）

| ファイル | シンボル | 区分 | before → after |
|---|---|---|---|
| `render-admin-app.ts` | `header(ctx)` | 変更 | 4段（チーム名・ログアウト／イベント名の行・状態表示・上部タブ）→ 3部品（チーム名・`renderModeToggle`・ログアウトのアイコン）の1段 |
| `render-admin-app.ts` | `headerStatusText`・`showEventEntry` | 削除 | 状態表示・イベント名ボタンの判定を廃止（`formatClock` の import も削除） |
| `render-admin-app.ts` | `MessageAction`・`messageScreen` | 変更 | `'events' \| 'reload' \| 'none'` → `'reload' \| 'none'`。NoEvent は「現在のイベントがありません」を `'none'`（リンクなし） |
| `render-admin-app.ts` | `MessageAction`・`messageScreen`・`body` | 変更（バグ修正WF 202612161123-no-event-create-entry） | `'reload' \| 'none'` → `'reload' \| 'create-event' \| 'none'`。NoEvent の `body` は `messageScreen('現在のイベントがありません', 'create-event')`（本文に「イベントを作る」ボタン） |
| `render-admin-app.ts` | `AdminRenderContext.practiceActions` | 変更 | `{ today, onScore }` → `{ readonly today: string }` |
| `render-admin-app.ts` | `practiceScreen(ctx)` | 変更 | `renderPractice` に `onScore`・`reducedMotion` を渡さない |
| `render-admin-app.ts` | `renderAdminApp(root, ctx)` | 変更 | 練習のモーダルを `showModal()`。モーダルのスクロール位置を保つ。フォーカス復帰を1回で使い切る（上の 2.3） |
| `render-tab-bars.ts` | `renderTopTabs(mode)`・`TOP_TAB_MODES` | 置換 | → `renderModeToggle(mode: DisplayMode): HTMLElement`（`div.mode-toggle`・`aria-pressed`。非公開の `MODE_TOGGLE_OPTIONS` から作る） |
| `render-tab-bars.ts` | `PRACTICE_TAB_ITEMS` | 変更 | 4項目 → 3項目（`PRACTICE_VIEWS` の変更で自動） |
| `icon-button.ts` | `IconKind`・`renderIconButton` | 変更 | `'gear' \| 'pencil' \| 'trash'` → `'logout'` を追加。options に `haspopup?: 'dialog'` を追加（追加のみ。後方互換あり） |
| `practice-ui-state.ts` | `PRACTICE_VIEWS`・`SUSPENDED_PRACTICE_VIEWS`・`PracticeView` | 変更・追加 | 4値 → 3値。`SUSPENDED_PRACTICE_VIEWS = ['standings']` を追加。`PracticeView` は両者の和（値の範囲は4値のまま） |
| `practice-ui-state.ts` | `PracticeModal`・`activePracticeModal(ui)` | 追加 | 開いているモーダル（種類と人）を `settingsMemberId`・`editingMemberId` から導く純粋関数 |
| `practice-ui-state.ts` | `PracticeUiState` | 変更なし | フィールドは変えない（`swapMode` は一時停止中の方式の状態として残し、画面は読まない） |
| `render-practice-modal.ts`（新規） | `PRACTICE_MODAL_ID`・`PracticeModalInput`・`renderPracticeModal(input)` | 追加 | 練習用モーダルの `<dialog>`（2.1） |
| `handler-practice-modal.ts`（新規） | `closePracticeModal(ctx)` | 追加 | 開いているモーダルを閉じる（2.2） |
| `render-practice-roster.ts` | `RosterRenderInput`・`renderRoster` | 変更 | `{ roster, settings, ui }` → `{ roster, ui }`。行の展開（`renderEditRow`・⚙のパネル）を廃止。追加フォームの余白は CSS |
| `render-practice-roster.ts` | `renderRowButtons(member)`・`renderMemberRow(member)` | 変更 | ⚙の `expanded` をやめ、⚙・✐に `haspopup: 'dialog'`。`renderMemberRow` は常に通常の行（引数は `member` だけ） |
| `render-practice-roster.ts` | `renderEditRow` | 削除 | ✐の中身はモーダル（`render-practice-modal.ts`）へ移す |
| `render-practice-member-setting.ts` | `renderMemberSetting` | 変更 | 先頭の見出し `h3`（「〇〇さんの設定」）を出さない（モーダルの `h2` が見出し）。他は同じ |
| `render-practice.ts` | `PracticeRenderInput`・`renderPractice`・`renderBody` | 変更 | `onScore`・`reducedMotion` を外す。`renderRoster` に `settings` を渡さない |
| `render-practice-play.ts` | `PlayRenderInput`・`renderPlay` | 変更 | `onScore`・`reducedMotion` を外す。`renderRoundCard` に `swapMode`・`onScore`・`reducedMotion` を渡さない |
| `render-practice-round.ts` | `RoundCardInput` | 変更 | `swapMode`・`onScore`・`reducedMotion` を外す。`swapFirst` は残す |
| `render-practice-round.ts` | `renderName`（非公開） | 変更 | 最新のラウンドなら常にボタン（`aria-pressed`）、それ以外は文字 |
| `render-practice-round.ts` | `renderMatch`（非公開） | 変更 | ドラムなし。`div.practice-pairs`（ペアA・vs・ペアB）の縦並び |
| `render-practice-round.ts` | `renderDrum`・`renderOperations`・`DrumInput`・`OperationsInput` | 変更（呼ばない） | 非公開 → `export`（一時停止中。引数の型を専用の型に切り出す）。`ScoreCommit` は変更なし |
| `handler-practice-play.ts` | `pickSwap(ctx, id)` | 変更 | `swapMode` が false なら何もしない → `swapMode` を見ない（1回目＝選択、同じ名前＝解除、別の名前＝入れ替え） |
| `handler-practice-play.ts` | `startSwap`・`cancelSwap`・`redoRound`・`commitScore` | 変更なし | 画面の入口を外し、`export` のまま残す |
| `handler-practice-settings.ts` | `openMemberSettings(ctx, id)` | 変更 | トグル（同じ人でもう一度で閉じる）→ 常に開く。✐の状態を捨て、`returnFocusKey` を記録 |
| `handler-practice-settings.ts` | `closeMemberSettings(ctx)` | 追加 | ⚙のモーダルを閉じる |
| `handler-practice-roster.ts` | `startEditMember`・`saveMember`・`cancelEditMember` | 変更・変更なし | `startEditMember` は⚙の状態を捨て `returnFocusKey` を記録。`saveMember`（成功で閉じる・失敗は開いたまま）・`cancelEditMember` は変更なし |
| `handler-practice.ts` | `dispatchRoster`・`dispatchPlay`・`dispatchPracticeAction` | 変更 | `practice-redo`・`practice-swap-start`・`practice-swap-cancel`・`practice-member-edit-cancel` の振り分けを外す。`practice-modal-close` を追加。`practice-view` で選択状態を解除 |
| `handlers.ts` | `onCancel`・`onClick`・`refresh` | 変更 | Esc・外側タップで練習用モーダルを閉じる。練習以外の画面・試合以外の下部画面で `swapFirst` を解除（4.9） |
| `handler-tabs.ts` | `EVENTS_HASH`・`switchTab` の `#/events` 分岐 | 削除 | イベント管理から戻る分岐を外す |
| `routing.ts` | `ROUTE_OF_HASH`・`parseAdminHash`・`isKnownAdminHash` | 変更 | `#/events` を既知のハッシュから外す。`AdminRoute` の `'events'`・`hashOfRoute` は残す |
| `main.ts` | `practiceActions`・`commitScore` の import | 変更 | `onScore` の注入と `commitScore` の import を外す |
| `screen-memory.ts` | `rememberedPracticeView` | 変更なし（コメントのみ） | 許可リストを「3画面」に更新（許可外の「成績」は既定の「試合」） |

### 2. 練習用モーダル

#### 2.1 `render-practice-modal.ts`（新規。DOM 生成。副作用なし）
- 役割: 名簿の⚙（対戦設定）・✐（名前の修正）で開くモーダルの `<dialog>` を作る。責務外: `showModal()`（`renderAdminApp` が行う）・状態の更新（ハンドラ）・保存。
- `export const PRACTICE_MODAL_ID = 'practice-modal'`
- `export interface PracticeModalInput { readonly roster: PracticeRoster; readonly settings: MemberSettingsBook; readonly ui: PracticeUiState }`
- `export function renderPracticeModal(input: PracticeModalInput): HTMLDialogElement | null`: `activePracticeModal(ui)` が null、または対象の人が名簿にいないときは null（古い状態が残っても描かない）。返す要素は DOM に挿入しない。同じ入力から同じ構造を返す。例外は投げない。
- 構造（⚙）: `dialog#practice-modal.sheet.practice-modal[role=dialog][aria-modal=true][aria-labelledby=practice-modal-title][data-modal-kind=settings]` > `div.practice-modal-body`［`h2#practice-modal-title`「〇〇さんの設定」, `renderMemberSetting({ member, setting: settings.get(member.id), others: 名簿の全員−本人, error: ui.settingsError })`］＋ `div.practice-modal-footer`［`button#practice-modal-close.btn.secondary[type=button][data-action=practice-modal-close]`「閉じる」］。
- 構造（✐）: `data-modal-kind=edit`。`h2#practice-modal-title`「〇〇を修正」、`form[data-form=practice-member-edit][novalidate]`［`input#practice-edit-name[type=text][maxlength=20][autofocus][data-input=practice-edit-name][aria-label=「〇〇の新しい名前」][value=ui.editNameInput]`（失敗時は `aria-describedby=practice-edit-error`）, `renderGenderButtons(ui.editGenderInput, 'edit')`, `button#practice-edit-save.btn[type=submit]`「保存」, `p#practice-edit-error.err.small[role=alert]`（`ui.editError` があるときだけ）］、フッターは同じ閉じるボタン。
- `autofocus`: ✐は入力欄、⚙は先頭のスイッチ（最初のペアの種類）。本文 `.practice-modal-body` がスクロールできるため、指定しないと初期フォーカスが本文の div に置かれる（DS-003）。名前は `textContent`／`value` で入れる（HTML 文字列を使わない）。
- 依存: `h`・`renderMemberSetting`・`renderGenderButtons`・`messageOfPracticeError`・`activePracticeModal`。
- テスト観点（`render-practice-modal.browser.test.ts`）: ⚙・✐それぞれの構造・見出し・属性（AC-011）、閉じるボタンの寸法（AC-013）、幅 320px での収まりと本文だけのスクロール（AC-014）、白背景とコントラスト（AC-016）、名簿にいない人は null。

#### 2.2 `handler-practice-modal.ts`（新規。状態変更）
- `export function closePracticeModal(ctx: ActionContext): void`: `activePracticeModal(ctx.ui.practice)` が `edit` なら `cancelEditMember(ctx)`（入力を破棄して再描画。確認は出さない。AC-015）、`settings` なら `closeMemberSettings(ctx)`（設定は自動保存済みで残る）、null なら状態も再描画も変えない。`ui.returnFocusKey` は変更しない（開くときに記録した値のまま、閉じたあとの1回の描画でフォーカス復帰に使われる）。例外は投げない。依存: `activePracticeModal`・`cancelEditMember`・`closeMemberSettings`。
- 閉じる経路は3つ（閉じるボタン `practice-modal-close`・Esc の `cancel`・外側タップ）で、同じ関数に入る（AC-013）。テスト観点（`handler-practice-modal.browser.test.ts`）: 各経路で状態とフォーカスが同じ結果になる、✐は破棄・⚙は設定が残る、開いていなければ何もしない、再描画の回数。

#### 2.3 状態とハンドラの規則（before → after）
- **同時に開くのは1つだけ**: ハンドラが「片方を開くときはもう片方を捨てる」ことで保つ（AC-011）。
- `openMemberSettings(ctx, id)`: before＝同じ人を2回押すと閉じる（`settingsMemberId` のトグル）。after＝名簿にいない人は無視（従来どおり）。それ以外は `settingsMemberId = id.value`・`settingsError = null`、`editingMemberId = null`・`editNameInput = ''`・`editGenderInput = 'UNSET'`・`editError = null`（✐の状態を捨てる）、`ui.returnFocusKey = '#practice-member-gear-' + id.value`、再描画。トグルしない（開いている間は背景を操作できず、同じ⚙は押せない）。
- `closeMemberSettings(ctx)`（追加）: `settingsMemberId = null`・`settingsError = null`、再描画。
- `startEditMember(ctx, id)`: 従来の処理（名簿の人の名前・性別を入力欄に入れて `editingMemberId` を立てる）に加え、`settingsMemberId = null`・`settingsError = null`（⚙の状態を捨てる）と `ui.returnFocusKey = '#practice-member-edit-' + id.value`。
- `saveMember`: 変更なし。成功で `clearEditing`（＝モーダルが閉じる）、失敗は `editError` を入れてモーダルは開いたまま。`cancelEditMember`・`removeMember`: 変更なし。
- フォーカス: `showModal()` が `autofocus` の要素へ移す。閉じたあと、`renderAdminApp` が開いた⚙／✐へ戻し、`returnFocusKey` を空にする（2.3 の `renderAdminApp`）。Esc・外側タップの判定は 4.9 のとおり。

### 3. 試合の画面（組み合わせの表示と名前のタップ）
本文は 4.5（`renderPlay`・`renderRoundCard`・`pickSwap`）に反映した。要点: 結果・ドラムロール・「作り直し」「入れ替え」ボタンを出さない。最新のラウンドの名前だけがボタン（タップ領域 48px 以上。AC-041）。入れ替えは最新のラウンド内（別コート・休み・同じペアの相手とも可）。人が変わった試合に記録済みの結果があれば結果なしに戻し（`PracticeRecord.swapInLatestRound`。AC-042）、入れ替えの取り消しは設けない（AC-064）。`saveRound` はドメインの結果をそのまま送る（D-032。DS-004・DS-005。`practice-change-factory.ts`・`object-design-admin-page-application.md`）。

### 4. ヘッダーとルーティング
- ヘッダーは 2.3、`renderModeToggle`・`renderIconButton` は 5.1・5.2、`parseAdminHash`・`isKnownAdminHash` は 2.、`switchTab` は 5.4 に反映した。ログアウトはアイコンボタンのみ（AC-047）。チーム名は長いとき CSS で1行に省略し、全文を `title`・`aria-label` に持たせる（AC-044）。
- 成績・結果入力・イベント管理は「一時停止」: 画面から到達できないが、コード（`renderStandings`・`createDrumRoll`・`renderEvents` ほか）は残す。型検査（`noUnusedLocals`・`noUnusedParameters`）と lint を通すため、非公開だった関数（`renderDrum`・`renderOperations`・viewer の `viewToggle`・`renderTotal`）には `export` を付け、JSDoc に「一時停止中（画面から呼ばない）」と書く。既に `export` のもの（`startSwap`・`cancelSwap`・`redoRound`・`commitScore`・`ScoreCommit`・`renderStandings`・`createDrumRoll`・`renderEvents` ほか）は変更しない。使わなくなった引数・入力の項目（`onScore`・`reducedMotion`・`settings`・`route`）は外す。

### 5. 廃止したもの

| 廃止 | 理由 | 置き換え先 |
|---|---|---|
| 上部タブ `renderTopTabs`・`TOP_TAB_MODES`（`nav.top-tabs`・`role=tablist`） | AC-043〜046（ヘッダーを3部品・1段に） | `renderModeToggle`（`div.mode-toggle`・`aria-pressed`） |
| ヘッダーの状態表示（`headerStatusText`）・イベント名ボタン（`showEventEntry`）・NoEvent の「イベント管理へ」リンク・`#/events` の入口 | AC-051〜053 | なし（A-EVENTS 画面のコードは残るが到達しない） |
| 名簿の行内展開（`renderEditRow`・⚙のパネルの行下展開・`expanded`） | AC-007・008 | 練習用モーダル（`render-practice-modal.ts`） |
| 成績の下部タブ（`PRACTICE_VIEWS` の `'standings'`） | AC-017〜019 | `SUSPENDED_PRACTICE_VIEWS`（コードは残す） |
| 結果入力（ドラムロール・結果のバッジ）の画面入口 | AC-022〜026 | `renderDrum` を `export` で残す（一時停止） |
| 「作り直し」「入れ替え」「取消」ボタン（`practice-redo`・`practice-swap-start`・`practice-swap-cancel`） | AC-030・031 | 名前のタップで選んで入れ替える（`pickSwap`） |
| `practice-member-edit-cancel`（✐の行内の取消ボタン） | モーダルの閉じる操作に統合 | `practice-modal-close`（`closePracticeModal`） |

### 6. インターフェース影響サマリ
- 呼び出し元は `src/` と `tests/` を全件検索して確認した。変更はプレゼンテーション層の内部の関数・型だけ。公開 API・RPC・DB・ドメイン層・アプリケーション層（`practice-change-factory.ts` の1件を除く）は変更なし。
- 後方互換あり（追加のみ・省略可能な項目の削減）: `IconKind` の `'logout'`・`haspopup`、`AdminRenderContext.practiceActions` の削減、`startSwap` ほか残す関数。
- 呼び出し元を同時に更新した変更: `renderTopTabs` → `renderModeToggle`、`PRACTICE_VIEWS`（4→3値）・`PRACTICE_TAB_ITEMS`（4→3項目）、`RoundCardInput`・`PlayRenderInput`・`PracticeRenderInput`・`RosterRenderInput` の縮小、`renderMemberSetting` の見出し廃止（出力の DOM が変わる）、`parseAdminHash`・`isKnownAdminHash` の `#/events`、`openMemberSettings`・`startEditMember`・`pickSwap` の動作。
- 変更なしを明記: `ActionContext`・`AdminServices`・`dispatchAction`・`switchTab`・`handleAction` の公開シグネチャ、`AdminRoute` の `'events'`・`hashOfRoute`、`PracticeRecord`・`PracticeRound`・`PracticeMatch`・`PracticeRecordWorkspace` ほかドメイン・アプリケーション層の全シグネチャ。

### 7. 技術的実装情報（ブラウザ標準 API）
練習用モーダルは、既存の確認ダイアログ（`render-dialog.ts`・`renderAdminApp`）と同じ作法で `<dialog>` を作り `showModal()` で開く。`showModal()` は、ダイアログの外側を操作不能にし、`autofocus` を持つ要素（なければ最初のフォーカス可能な要素）へフォーカスを移し、Esc で `cancel` イベントを発生させる。暗い背景（`::backdrop`）へのクリックは dialog 要素自身を target とする `click` になる（dialog の余白を 0 にして内側のクリックと区別する）。再描画のたびに新しい `<dialog>` を作って `showModal()` する運用は確認ダイアログと同じ（スクロール位置とフォーカスだけを引き継ぐ）。DLG-n（`ui.dialog`・`render-dialog.ts`）の分岐は増やさず、別部品にした（OCP）。参考: https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog 、 https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal 、 https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/cancel_event 、 https://developer.mozilla.org/en-US/docs/Web/CSS/::backdrop

## ログインのチーム選択・QRタブ・運営ヘッダーのパドル（変更WF 202612111000-login-dropdown-qr-tab）
> 差分設計（changes/202612111000-login-dropdown-qr-tab/ の delta-design.md と分割ファイル delta-design-login-screen.md・delta-design-qr-tabs.md・delta-design-court-default.md・delta-design-header-paddle.md・delta-design-team-choice-layers.md）と実装（`src/presentation/admin/`）に合わせて反映した。上の各項の注記と本章が食い違うときは、本章が正。ドメイン・アプリケーション層の追加は `TeamChoiceReader`・`TeamChoiceService`（object-design-shared-logic-domain.md・object-design-admin-page-application.md）だけで、既存のポート・コマンドは変更しない。

### 1. 変更・追加・削除するシンボル（before → after）
| ファイル | シンボル | 区分 | before → after |
|---|---|---|---|
| `login-state.ts` | `resolveSelectedTeamId(choiceIds: readonly string[], input: string): string` | 追加 | 純粋。`input` が一覧にあればそれ、なければ空文字（案内の行）を返す |
| `login-state.ts` | `describeLogin`／`LoginExtra` | 変更 | `LoginExtra.teamIdInput?`（形式が不正なら送信不可）→ `teamSelected?: boolean`（選んだチームが一覧にないとき送信不可。省略時は true）。`TeamId` の import を削除 |
| `render-login.ts` | `renderLogin`／`LoginProps` | 変更 | `teamIdInput?` → `teams: { status: TeamChoiceStatus; options: readonly LoginTeamOption[] }`・`selectedTeamId: string`。チームIDのテキスト入力 → `select` と、読み込み中・失敗（`role="alert"`＋「再読み込み」）・0件の文言、「選択中: 表示名」の行 |
| `render-login.ts` | `TEAM_ID_INPUT_ID` | 削除 | `team-id-input` → `TEAM_SELECT_ID`（`team-select`）・`TEAM_CHOICE_STATUS_ID`・`TEAM_CHOICES_RELOAD_ID`・`TEAM_SELECTED_ID` |
| `render-login.ts` | `LoginTeamOption`（型） | 追加 | `{ id: string; name: string }`（値はチームID、見える文字は表示名だけ） |
| `handler-login.ts`（新規） | `updateLoginSubmit(ctx)` | 追加 | 送信ボタンの有効・無効と「選択中」の行を、再描画せずに更新する（PIN 欄の入力・フォーカスを保つ） |
| `handler-login.ts` | `selectTeam(ctx, value)` | 追加 | 空か一覧にある値だけを `ui.teamIdInput` に入れる（属性が書き換えられても送れない）。`updateLoginSubmit` を呼ぶ |
| `handler-login.ts` | `reloadTeamChoices(ctx): Promise<void>` | 追加 | `teamChoices.load()` を始め、読み込み中の画面を描いて完了を待つ（完了の通知で描き直される） |
| `handler-dispatch.ts` | `team-choices-reload` | 追加 | `dispatchSessionAndEditAction` に分岐を足し、`reloadTeamChoices` を呼ぶ |
| `handler-actions.ts` | `login` | 変更 | 選んだチームが一覧にない（未選択・未読込を含む）ときは送らず再描画する（Enter キーでの送信の経路を塞ぐ） |
| `handler-support.ts` | `AdminServices` | 変更 | `teamChoices: TeamChoiceService` を追加 |
| `handlers.ts` | `bindAdminHandlers` の内部（`onInput`・`onChange`・`refresh`・購読） | 変更 | `onInput` は `pin` のみ（`team-id` を削除）。`onChange` に `select[data-input="team-id"]` の分岐（`selectTeam`）。`refresh()` で未ログインなら `ensureLoaded()`、ログイン中から未ログインになった最初の描き直しで `invalidate()`。`teamChoices.subscribe(() => refresh())` で購読し、解除は終了処理に含める。再読み込みを押した後、失敗してボタンが戻ったらフォーカスを返す |
| `render-admin-app.ts` | `AdminRenderContext` | 変更 | `teamChoices?: TeamChoiceModel`（省略時は Idle）を追加 |
| `render-admin-app.ts` | `header(ctx)` | 変更 | 3部品（チーム名・`renderModeToggle`・ログアウト）→ 先頭に `renderPaddleIcon()` を加えた4部品の1段 |
| `render-admin-app.ts` | `body`・`loginScreen`・`practiceScreen`・`drawQrIfShown` | 変更 | `body`: `route === 'share'` を先頭で判定し、イベントの有無・試合表の読み込み状態に関係なく `renderShare` を出す。`loginScreen`: 一覧から選択肢と `selectedTeamId` を作り `renderLogin` に渡す。`practiceScreen`: `renderPractice` に `publicUrl` を渡す。`drawQrIfShown`: 練習でも QR を描く（練習を除外する条件を外す） |
| `render-share.ts` | `renderShareSections(props: ShareProps): HTMLElement[]` | 追加 | QR のカードと前日確認ガイド（2つの `section`）を返す。`renderShare` は `<main class="admin-main">` で包むだけ |
| `render-share.ts` | `renderShare` | 変更 | 本文を `renderShareSections` に切り出した（見た目・`data-action` は変更なし） |
| `render-practice.ts` | `renderPractice`／`PracticeRenderInput` | 変更 | `publicUrl: string` を追加。`view === 'share'` は `div.practice-share` に `renderShareSections` を出し、読み込み状態（Idle・Loading）のスケルトンの対象外にする（QR は端末内の計算だけで出せる） |
| `practice-ui-state.ts` | `PRACTICE_VIEWS` | 変更 | `['play','roster','settings']` → `['play','roster','settings','share']`（`SUSPENDED_PRACTICE_VIEWS` は変更なし） |
| `render-tab-bars.ts` | ラベル・項目 | 変更 | `share` のラベル「共有」→「QR」。練習の下部タブは3項目 → 4項目（試合・名簿・対戦設定・QR）。交流戦の5項目の最後も「QR」 |
| `render-practice-play.ts` | `DEFAULT_COURT_COUNT` | 追加 | 定数 3（`defaultCourtCount(participantCount)` を置き換え） |
| `render-practice-play.ts` | `defaultCourtCount` | 削除 | 参加者の人数から初期値を決める関数 → 廃止（初期値は人数によらず常に3） |
| `handler-practice-play.ts` | `courtCountOf` | 変更 | 空欄のときの値を `DEFAULT_COURT_COUNT` にする（旧: `defaultCourtCount(参加者数)`） |
| `paddle-icon.ts`（新規） | `renderPaddleIcon(): HTMLElement` | 追加 | `button.paddle-icon[data-action="paddle-tap"]`（`aria-label`＝「ピックルボール」・48px以上）に同梱の SVG を入れて返す。視覚的なフィードバックはない |
| `paddle-icon.ts` | `bindPaddle(root, options: PaddleOptions): () => void` | 追加 | `root` でクリックを委譲して受け、`PaddleTapCounter.tap` が true なら `options.devUrl` へ移動する（`navigate`・`nowMs` は差し替え口。既定は `location.assign`・`Date.now`）。登録を解除する関数を返す。運営のログイン状態には触れない |
| `paddle-icon.ts` | `PADDLE_ACTION`（定数） | 追加 | `'paddle-tap'` |
| `paddle-tap-counter.ts`（新規） | `PaddleTapCounter.tap(nowMs: number): boolean` | 追加 | 最初のタップから5秒以内の10回目で true（成功後は数え直す。5秒を超えたらそのタップを最初として数え直す）。公開ページの同名の部品と同じ振る舞い（ページ間で import しないための複製） |
| `main.ts` | 組み立て | 変更 | `TeamChoiceService`（`SupabaseTeamChoiceReader`・`logger`）を作って `AdminServices` と描画の入力に渡す。`bindPaddle` を `BASE_URL` 配下の `dev/` を開発者ページの URL として登録する（環境変数を読むのはこの `main.ts` だけ） |
| `screen-memory.ts`・`ui-state.ts` | コメント | 変更 | コメントのみ（`screen-memory.ts` は記憶に `share` を含む旨、`ui-state.ts` は `teamIdInput` が選んだチームIDを持つ旨） |

### 2. ログイン（A-LOGIN）の振る舞い
- 画面を開いたとき（未ログイン）に `ensureLoaded()` で一覧を読む。ログアウト・失効の後の最初の描き直しでは `invalidate()` して取り直す。チームIDの形式検査は画面に持たない。
- 選択肢は先頭に案内の行（値は空。文言は状態で変わる: 「チームの一覧を読み込み中…」「チームを選べません」「選べるチームがありません」「チームを選んでください」）を置き、`Loaded` で1件以上あるときだけチームが選べる。値はチームID、見える文字は表示名だけ（チームIDは画面に出さない）。表示名は `textContent` で入れる。
- 失敗時は「チームの一覧を読み込めませんでした」（`role="alert"`）と「再読み込み」ボタン。自動の再試行はしない。0件は「選べるチームがありません」。
- 送信できる条件: PIN の形式が正しい・選んだチームが一覧にある・`Verifying`／`Locked` でない。誤った PIN の文言・ロックは従来どおり。

### 3. 練習の「試合」のコート数
- 入力欄の初期値は常に `DEFAULT_COURT_COUNT`（3）。端末には保存しない。空欄は初期値として扱う。運営が変えた値は画面の描き直しでは戻らない。**記録される `court_count` は組んだ試合数**（`practice-change-factory.ts` の `op.round.matches.length`）で、入力した数は `PairingPlanner` が使うコート数の上限にだけ使う（差分設計 DD-CT-2 の「入力した数が記録される」は実装と異なるため採らない）。

### 4. インターフェース影響サマリ
- 呼び出し元を同時に更新した変更: `describeLogin` の `LoginExtra`、`renderLogin` の `LoginProps`、`AdminServices`（`teamChoices` の追加）、`AdminRenderContext`、`PracticeRenderInput`（`publicUrl`）、`PRACTICE_VIEWS`（3→4値）・練習の下部タブの項目。
- 削除: `TEAM_ID_INPUT_ID`・`defaultCourtCount`（`src/presentation/admin/` に参照が残っていないことを検索で確認）。
- 変更なし: ドメインの既存のポート、`AdminSession` と各コマンド、公開（閲覧）ページ。

## NoEvent からのイベント作成（バグ修正WF 202612161123-no-event-create-entry）
> 差分設計（bugfix/202612161123-no-event-create-entry/ の fix-design.md）と実装（`src/presentation/admin/`・`src/application/admin/`）に合わせて反映した。上の各項の注記と本章が食い違うときは、本章が正。DB・RPC・ゲートウェイは変えない。

- 症状: イベントを持たないチームが交流戦タブを開くと、進行・編集・取込・設定が「現在のイベントがありません」だけになり、作成の入口が無く、作っても現在のイベントにならなかった。
- 入口: NoEvent の本文（進行・編集・取込・設定）に「イベントを作る」ボタン（`data-action="new-event"`）を出す。既存の `openCreateEventDialog` が DLG-7 を開く（`handler-dispatch.ts` は変えない）。ヘッダー・下部タブ・QR・練習・モード未選択・イベントがあるチームには出ない。`#/events` は既知のハッシュに戻さない。
- `EventAdminService.createAsCurrentEvent(eventId, rawName): Promise<EventId>`（`event-admin-service.ts`。追加）: `createEvent(eventId, rawName)` を呼び、成功したら `setCurrentEvent(eventId)` を呼んで `eventId` を返す。作成の失敗（名前不正は Validation、保存失敗）では現在化を呼ばない。現在化の失敗（Conflict・保存失敗）もそのまま送出する。2回のRPCを順に呼ぶ非原子の操作だが、作成は同じIDなら作成済みとして成功する（冪等）ため、同じ `eventId` で再度呼べば現在化だけがやり直せる。
- `createEvent` ハンドラ（`handler-actions.ts`）: DLG-7 と `dialogContext`（`create-event`）を確かめ、ダイアログを `busy: true` にして（「作成」ボタン無効）、`withBusy` の中で `createAsCurrentEvent` を1回呼ぶ。処理の終了時、画面上のダイアログが「DLG-7 かつ `dialogContext` が `create-event` で `eventId` が処理開始時と同じ」であるときだけ、ダイアログと画面遷移に触る。当てはまらない（処理中にキャンセルされた・別のダイアログに替わった）ときは触らない。失敗では、当てはまるときに `busy: false` に戻して `settleInputDialog(ctx, error, 'イベント名')`（検証エラーは入力欄の下、通信などの失敗は開いたまま同じIDで再試行、競合・再ログインは閉じる）。成功では、当てはまるときに `closeDialog`・`ui.settings = null`・`workspace.openEvent(id)`・`navigate('#/settings')`。`withBusy` の成功時の `workspace.reload()` で現在のイベントが新イベントになる。`DialogContext` は変えない（作成済みの状態は持たない）。
- 二重送信: 処理中は「作成」が無効で、`confirmDialog` の `ui.busy` でも止まる。「キャンセル」は処理中も押せる。
- 許容した挙動: 現在化だけ失敗して再試行するとき、作成済みのイベントの名前は変わらない（名前を直しても反映されない。設定タブで変えられる）。現在化の失敗のあとにキャンセルすると、作成済みで現在でないイベントが1件残る。別の端末で先に現在のイベントが作られていても、古い画面から作ると現在のイベントを上書きする（発生は稀と見て許容）。
- 変更したシンボル: `render-admin-app.ts` の `MessageAction`・`messageScreen`・`body`、`event-admin-service.ts` の `EventAdminService`（`createAsCurrentEvent` 追加）、`handler-actions.ts` の `createEvent`。呼び出し元の既存シグネチャの変更はない。
- テスト観点: NoEvent の4画面にボタンがある／イベントあり・QR・練習・未選択では無い（AC-053 の更新）。`createAsCurrentEvent` の呼び出し順序と、作成失敗時に現在化を呼ばないこと。現在化の失敗後の再試行で同じIDを使うこと。処理中の連打で作成・現在化が1回ずつであること。処理中のキャンセルで設定タブへ移らないこと。画面から作成までの通し（`handlers.browser.test.ts`）。実Supabase での作成→現在化（CI の統合試験）。
