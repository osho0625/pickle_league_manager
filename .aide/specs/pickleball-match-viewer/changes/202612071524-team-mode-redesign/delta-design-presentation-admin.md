# 差分設計: 運営ページ（ログイン・モード選択・練習の名簿/試合/対戦設定・交流戦）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象 REQ: REQ-C-005・006・009〜012・016・018。段階 S5・S7。
> 画面の仕様の正は [delta-gui-design.md](./delta-gui-design.md) 2.5・2.6。本書は `src/presentation/admin/` のファイル単位の before→after。ドラムロール部品の詳細は [delta-design-drum-roll.md](./delta-design-drum-roll.md)。

## 1. ログイン・モード・共通（S5）

| ファイル | before | after | AC |
|---|---|---|---|
| `main.ts`（コンポジションルート） | 運営 PIN を `SessionStorageAdminPinStore` で保持。未ログインでも `#/practice` は開く | 起動順: (1) `LegacyStorageCleaner.clean()` (2) `AdminSession(gateway, LocalStorageAdminTokenStore, logger).restore()` (3) ログイン済みなら（**再読み込み・再起動の restore のときだけ前回のモードで開く**。M-3）`AdminWorkspace.start(teamId)`・`PracticeWorkspace.start()`・`PracticeSyncService.restore(teamId)`・`ModeService` を組み立てる。ログアウト・`TOKEN_INVALID` 時は `UndoRegistry.clear()`・`AdminWorkspace.stop()`・同期の停止を束ねる。別チームのログインでも同様に作り直す（O-8） | AC-025・027・114・136 |
| `login-state.ts` | PIN 入力・表示/隠す・ロック表示の画面状態 | ＋チームID入力欄の状態。初期値は直近にログインしたチームID（localStorage `pickle.admin.lastTeamId.v1`。PIN は復元しない。G-4）。ログイン成功後に PIN を空にする | AC-023 |
| `render-login.ts` | PIN 欄と「ログイン」、「練習（PINなしで使えます）」リンク | 「チームID」「運営PIN」の2欄。失敗は `role="alert"`「チームIDまたはPINが正しくありません」（残り回数は出さない）。ロック中は秒数のカウントダウンだけ表示。「練習（PINなしで〜）」リンクを削除 | AC-023・035 |
| `routing.ts` | ハッシュ `#/progress`・`#/edit`・`#/import`・`#/settings`・`#/share`・`#/practice`。未ログインでも `#/practice` を許可 | ログイン前はログイン画面のみ。**ログイン成功の直後は常に `#/mode`（モード選択。現在のモードに「選択中」を表示。AC-031）**。`AdminSession` が `LoggedIn` で**再読み込み・再起動（`restore()` 由来）のときだけ**、前回のモードの画面（`practice` のとき練習の画面、`match` のとき上記5ルート）を開く。未選択のときも `#/mode`。ルート決定の入力に「ログイン直後か restore か」を表す `entry: 'FreshLogin' | 'Restored'` を加える（純粋関数のまま）。`#/practice` は廃止（モードで決まる）。ルート判定は純粋関数のまま | AC-031〜035・125 |
| `render-mode-select.ts`（新規） | — | 「練習」「交流戦」の大きなボタン2つ（縦並び・48px以上）、選択中は記号つきバッジ、注記「選ぶと参加者の画面も切り替わります」。押下で `ModeService.select(mode)`（選んだモードの画面へ移る）。現在のモードのボタンに「選択中」バッジ（記号つき）を付ける。保存中はボタン無効「切り替えています…」。失敗は `role="alert"` | AC-031・123 |
| `render-admin-app.ts` | 下部タブ6つ（進行・編集・取込・設定・共有・練習） | ヘッダーにチーム表示名・**モード切替ボタン**（常時）・ログアウト。下部タブは交流戦モードのときだけ5つ（練習タブ廃止）。練習モードは画面内の4切替（名簿・試合・対戦設定・成績） | AC-032〜034 |
| `render-share.ts`・`share-url.ts` | 公開ページの URL（チームなし）と QR | `ShareLinkBuilder.publicUrl(teamId, baseUrl)`（`?team=<ID>` つき）の URL・QR・コピー。URL のテキスト表示 | AC-094・095 |
| `messages.ts`・`ui-state.ts` | `PinRejected`・PIN 無効の文言 | `TokenRejected`「ログインの有効期限が切れたか、無効になりました。再度ログインしてください」（delta-gui-design.md G-10 と同一）。ログアウトボタンの確認は不要。`ui-state` に `mode`・保存状態の表示用フィールド | AC-029 |
| `handlers.ts`・`handler-dispatch.ts`・`handler-actions.ts`・`handler-forms.ts` | `executor.run((pin) => …)` 経由で PIN を付与 | 署名追従のみ（`token`）。`practice-*` の操作の振り分けから練習会関連（`practice-remote`）を除去。モード選択・ログアウトの操作を追加 | AC-026・101 |
| 交流戦の画面（`render-progress.ts`・`render-edit.ts`・`render-import.ts`・`render-settings.ts`・`render-events.ts`・`handler-rename.ts` ほか） | — | **変更なし**（手順・結果を変えない。AC-100・102）。ただしワークスペースがチームの範囲で動く | AC-032・100 |

- 新規サービス `ModeService`（`src/application/admin/mode-service.ts`）: `select(mode): Promise<ModeOutcome>`（`executor.run(token => gateway.setMode(token, mode))`。成功で `AdminWorkspace` のモデルを更新）。再読み込み時は `get_team` の `mode` で復元（AC-125）。

## 2. 練習の画面（S7）

| ファイル | before | after | AC |
|---|---|---|---|
| `render-practice.ts` | 5切替（試合・名簿・設定・成績・練習会）。練習会の見出し・保存状態「端末に保存しました」 | 4切替「名簿」「試合」「対戦設定」「成績」（`role="tablist"`）。画面下部に `SaveStatusBar` | AC-044・055 |
| `render-save-status.ts`（新規） | — | `SyncState` を表示: 「保存しました」／「未送信 N 件（通信できていません）」＋「再送する」／`AwaitingLogin`「ログインが必要です」／`Rejected`: `role="alert"`「保存できなかった変更が N 件あります: 〈理由〉」＋操作ボタン**「破棄」**（`discardRejected()`）と**「サーバーの状態を読み込み直す」**（`PracticeWorkspace.reload()`）。サーバーが恒久的に拒否した変更はキューの先頭から外れ、後続の送信は続く（M-5） | AC-038〜041 |
| `render-practice-roster.ts`・`handler-practice-roster.ts` | 追加フォーム（性別 `<select>`）・名簿一覧（修正・削除）・CSV 取込 | 追加フォーム: 名前＋`GenderButtons`（男・女・未設定。既定は未設定）。一覧の各行に `ParticipationToggle`（`role="switch"`・`aria-checked`・「参加」「不参加」の文字併記・48px以上）、性別バッジ、修正（名前＋`GenderButtons`）、削除。上部に「全員を参加」「全員を不参加」（名簿0人のとき無効。押下は**1回の `setAllParticipation`**〔バッチ RPC 1回〕。m-1）と「N / 100名（参加 M 名）」。操作は `workspace.apply(PracticeOperation)` を直接呼ぶ（`PracticeChange` への変換は application 層の `practice-change-factory.ts` が行い、presentation は組み立てない） | AC-048・051・061〜065・120・135・144 |
| `gender-buttons.ts`（新規） | — | `renderGenderButtons(selected: Gender): string`・`bindGenderButtons(root, onChange)`。3ボタン `aria-pressed`、選択中は太枠＋チェック記号、`<select>` を使わない | AC-061〜063 |
| `participation-toggle.ts`（新規） | — | `renderParticipationToggle(member)`・`bind`。1回のタップで切替。ラベル「参加」「不参加」を常時表示（色だけに頼らない） | AC-048 |
| `render-practice-play.ts`・`render-practice-round.ts`・`handler-practice-play.ts` | 「試合を始める／次のラウンド」の1ボタン・参加者パネル（選択ボタン列・「全員を選ぶ」「選択を解除」）・各コートの点数ボタン | 「次の試合を組む」ボタン（試合の ID は `PracticeWorkspaceDeps.newId()` で採番）＋その横のコート数入力（1〜25。AC-119）。**参加者パネルを廃止**。今日のラウンドを新しい順に表示（最新は展開）。最新ラウンドに「作り直し」「入れ替え」。各コート: ペアA・`DrumRoll`・「vs」・`DrumRoll`・ペアB（360px 幅では縦積み。G-6）。結果なしバッジ・「結果を消す」ボタン。参加者が4人未満は「参加者が4人未満のため、ラウンドを作れません」。不参加の人は休みに出さない | AC-049・053・066〜069・105・119 |
| `render-practice-score.ts` | 点数ボタン（−5/−1/＋1/＋5）と `<output>` | **削除**（`drum-roll.ts`・`drum-roll-model.ts` に置換） | AC-066・073 |
| `render-practice-settings.ts`・`handler-practice-settings.ts` | タブ名「設定」。人ごとの設定は名簿の全員 | タブ名「対戦設定」。人ごとの設定の一覧・相手の選択肢は `Participating` の人だけ。注記「不参加の人の設定は残っています。参加にすると再び効きます」。固定ペアの相手が不参加の行に「相手は不参加のため、この条件は今は使われません」 | AC-055〜060・122・137 |
| `render-practice-standings.ts` | 通算（練習会内） | 表: 順位・名前・勝・敗・分・得点・失点・得失点差（サーバー集計の全期間）。**成績タブを開いたとき・キューが空になったとき・タブの表示中は30秒ごとに `PracticeWorkspace.refreshProgress()`（`practice_get_state`）で再取得して更新する**（M-6。タブを離れたら止める）。注記「結果が入っている試合だけを数えています」。ページ下部に「練習の記録をすべて消す」（赤）。押下で確認ダイアログ（`render-practice-clear-confirm.ts`）（キャンセルが先。「名簿と対戦設定は消えません」）→ `PracticeSyncService.clearAll()` | AC-070・077・130 |
| `render-practice-dialog.ts`（実体確認済み: `PracticeDialogProps.kind` は `PRACTICE-PIN-UPLOAD`・`PRACTICE-PIN-DELETE`・`PRACTICE-OVERWRITE` の3種だけで、運営PIN入力欄とアップロード・削除・上書きの文言のみを持つ。入れ替えは確認ダイアログではなく `swapMode` の画面内操作） | アップロード/削除のPIN入力・上書き確認 | **ファイルごと廃止**。呼び出し元の `render-admin-app.ts`（import と描画の分岐）と `practice-ui-state.ts` の `PracticeDialogProps` を削除。後継は新規 `render-practice-clear-confirm.ts`（全消去の確認。`<dialog>`・キャンセルが先・「名簿と対戦設定は消えません」）。入れ替えの画面内操作（`swapMode`）は維持 | AC-043・130 |
| `render-practice-sessions.ts`・`handler-practice-remote.ts` | 練習会の一覧・名前・新規・アップロード・読み込み・削除 | **削除** | AC-043・044 |
| `practice-messages.ts`・`practice-ui-state.ts` | 練習会・端末保存・アップロードの文言と状態 | 文言: 未送信・保存失敗・トークン無効・全消去・結果なし。状態: 練習会の選択を削除、`syncState` 表示・結果入力の確定待ちを追加 | AC-038〜041 |

- 日付またぎ（m-8）: 日付が変わると運営画面は今日の分だけを表示する。前日のラウンド・結果は表示せず、修正もできない。深夜0時を越えるとペア決めの履歴は新しい日でリセットされる（delta-design-practice-v2.md 1.3）。
- 同じラウンドを2台が同時に保存したときは後勝ち（入力済みの結果も置き換わる）。画面には、もう一方の端末の保存で置き換わった場合に「別の端末の保存で内容が更新されました」を示す（次の読み込みで反映）。

## 3. スタイル

`src/presentation/styles/admin.css`: 追加クラス（`.mode-select`・`.save-status`・`.gender-buttons`・`.toggle`・`.drum-roll`・`.drum-roll__window`・`.court-card`）。白背景・コントラスト比 4.5:1 以上、選択状態は色＋記号（UR-033。AC-063・099）。`prefers-reduced-motion` で慣性アニメーションを無効化。

## 4. 変更理由・後方互換

- 変更理由: ログイン方式の変更（AC-023〜029）、練習の参加者決定のトグル化（AC-048）、結果入力のドラムロール化（AC-066）、練習会の廃止（AC-044）。交流戦の画面は変更を入口（ログイン・認可・共有）に限定して回帰を避ける。
- 後方互換: ルート `#/practice`・PIN なしの練習画面は廃止。ブックマークされた `#/practice` はモード選択（またはログイン）へ誘導する。
