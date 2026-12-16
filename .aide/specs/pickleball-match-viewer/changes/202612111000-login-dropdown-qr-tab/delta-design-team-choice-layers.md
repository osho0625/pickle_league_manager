# 差分設計: チーム一覧の取得（ポート・読み取り実装・サービス・結線）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。対応する要求: REQ-C-001（AC-006・007・009・012）・REQ-C-006（AC-042）。DB の関数は [delta-design-db-team-choices.md](./delta-design-db-team-choices.md)。
> 層: ドメインのポート → インフラ（Supabase 実装）→ アプリケーション（運営のサービス）→ プレゼンテーション（結線）。依存は上位から下位へだけ。既存の `TeamReader`（公開ページが使う1チームの検索）は変更しない。

## 1. 新規: ポート `src/domain/ports/team-choice-reader.ts`

### 設計判断
- **DD-TC-1 既存の `TeamReader` に足さず、新しいポート `TeamChoiceReader` を作る**。`TeamReader` を使う公開ページ・運営ページの実装と試験の偽物（`TeamReader` の語を含むファイルは19、src 7・tests 12）を壊さない（OCP）。公開ページは新しいポートを import しない。
- **DD-TC-2 戻りは既存のドメイン型 `Team`（チームID `TeamId`・表示名 `TeamDisplayName`）の配列**。新しい型を作らない。表示名の規則（前後の空白除去・1〜20文字）をドメイン側で再検査し、サーバーの応答が規則に反していれば形式不正として扱う（後述の実装）。
- **DD-TC-3 ポートの名前は `TeamChoiceReader`、メソッドは `list()`**（ユビキタス言語「チームの選択肢」。`find`（1件を探す）と区別）。

### after（契約）
- `interface TeamChoiceReader { list(): Promise<readonly Team[]> }`
  - 事前条件: なし。事後条件: 作成日時の古い順（同じなら ID の昇順）の並びを保つ。0件は空の配列。
  - エラー: 通信・タイムアウト・形式不正は `DataAccessError` で reject する（`TeamReader.find` と同じ）。

### before
なし（新規）。

## 2. 新規: 実装 `src/infrastructure/supabase/supabase-team-choice-reader.ts`

### 設計判断
- **DD-TC-4 `SupabaseTeamReader` と同じ作り**: 純粋な変換関数 `toTeamChoices(data: unknown): readonly Team[]` を export し、クラス `SupabaseTeamChoiceReader` が `executeReadQuery`（`read-query.ts` の共通部品。タイムアウト・中断・エラー分類）で `rpc('list_team_choices')` を1回呼んで変換する。置き場所は `infrastructure/supabase/`（読み取りの共通部品が使えるのはこのフォルダだけ。運営用インフラが import できる共通インフラは `supabase-error-translator.ts` と `practice-row-mapper.ts` だけ）。
- **DD-TC-5 変換の厳密さ**: 応答が `ok: true` でない・`teams` が配列でない・要素が `id`（文字列。`TeamId.tryCreate` が null でない）と `display_name`（文字列。`TeamDisplayName.create` が通る）を持たない場合は `FormatError` → `DataAccessError('Unexpected', …)`。一部の要素だけが不正なときも**全体を失敗として扱う**（部分的な一覧を出すと、チームが見えないまま誤った選択になりうるため）。
- 想定外の形でも例外のメッセージに応答の中身（チームID・表示名）を入れない（`FormatError` の既存規約: 項目名だけ）。
- 引数 `options: { requestTimeoutMs }`（運営の読み取りと同じ 10 秒。`main.ts` が渡す）。

### after（公開インターフェース）
- `export function toTeamChoices(data: unknown): readonly Team[]` — 純粋関数。副作用なし。例外: `FormatError`。
- `class SupabaseTeamChoiceReader implements TeamChoiceReader { constructor(client: SupabaseClient, translator: SupabaseErrorTranslator, options: { readonly requestTimeoutMs: number }); list(): Promise<readonly Team[]> }`

### 試験（`tests/infrastructure/supabase/supabase-team-choice-reader.test.ts`。`supabase-team-reader.test.ts` が雛形）
- `toTeamChoices`: 正常（2件・順序保持）／0件／`ok` が false・`teams` 欠落・要素が配列でない・`id` が不正な形式（大文字・予約語の形式でなくてもパターン外）・`display_name` が空・21文字・非文字列 → `FormatError`。1件でも不正なら全体が失敗。
- `list`: 実DB（ローカル Supabase）に対する統合試験は、運営ページの統合試験（`handlers.integration.browser.test.ts`。ログイン画面で一覧が出る）で確認する。本ファイルは変換の単体試験と、`executeReadQuery` の失敗分類（通信失敗 → `DataAccessError`）の試験にとどめる。スタブ・ダミーは使わない。

## 3. 新規: サービス `src/application/admin/team-choice-service.ts`

### 設計判断
- **DD-TC-6 責務**: ログイン画面が選ぶチームの一覧と読み込み状態（`Idle`・`Loading`・`Loaded`・`Failed`）を保持し、再読み込みできる。画面（`presentation`）は状態だけを見て描く。ログイン後の処理・PIN・トークンには関与しない。
- **DD-TC-7 通知は「完了したとき」だけ**。`ensureLoaded`・`load` は開始時に購読者へ通知しない（開始時は呼び出し側が描き直す）。`handlers.ts` の `refresh()` の中から `ensureLoaded` を呼んでも、再入（`refresh` の中でさらに `refresh`）が起きないようにするため。完了（`Loaded`・`Failed`）では必ず通知する。
- **DD-TC-8 世代番号で古い結果を捨てる**。`invalidate()` または新しい `load()` のあとに、古い読み込みが終わっても状態を上書きしない（ログアウトのあとに前の一覧が出ない）。
- **DD-TC-9 失敗は例外にせず `Failed` で表す**。原因はログ（`logger.warning`。応答の中身は入れない）。一覧が空のときの `Loaded`（0件）と `Failed` は区別する（AC-006: 文言と操作が異なる）。
- **DD-TC-10 自動の再試行はしない**。失敗したら再読み込みの操作を待つ（運営が気づいて押す。ログイン画面で裏の再試行を繰り返さない）。

### after（公開インターフェース）
- 型: `TeamChoiceStatus = 'Idle' | 'Loading' | 'Loaded' | 'Failed'`、`TeamChoiceModel { readonly status: TeamChoiceStatus; readonly choices: readonly Team[] }`、`TeamChoiceListener = () => void`
- `class TeamChoiceService { constructor(reader: TeamChoiceReader, logger: Logger) }`
  - `model(): TeamChoiceModel` — 現在の状態（`Idle`・`Loading`・`Failed` のとき `choices` は空）
  - `subscribe(listener): Unsubscribe` — 完了時の通知を受ける（`Unsubscribe` は `@/domain/ports/event-change-notifier` の型）
  - `ensureLoaded(): void` — `Idle` のときだけ `load()` を開始する（それ以外は何もしない）。戻りの Promise は待たず `void` で捨てる（`load` は reject しないため。lint の `no-floating-promises` を満たす書き方）。通知なし
  - `load(): Promise<void>` — 再読み込み。`Loading` 中は進行中の読み込みを共有（二重の取得をしない）。開始時に `Loading` にする（通知なし）。完了で `Loaded`／`Failed` にして通知。reject しない
  - `invalidate(): void` — `Idle` に戻し一覧を捨てる。進行中の読み込みの結果は捨てる（世代を進める）。通知なし
  - `contains(teamId: string): boolean` — `Loaded` で、その ID のチームが一覧にあるか（ログインの可否の判定に使う）
- 並び・重複: 一覧はサーバーの並びのまま保持する。同じ表示名のチームがあっても、ID が違えば別の行として保持する（AC-003・C-2）。

### before
なし（新規）。

### 試験（`tests/application/admin/team-choice-service.test.ts`）
`TeamChoiceReader` を満たす**インメモリの実クラス**（成功・失敗を切り替えられる。スタブではなくポートの実装。`tests/support/` に置く）で、次を検証する: 初期は `Idle`・`ensureLoaded` で `Loading` → 完了で `Loaded`（通知1回）／失敗で `Failed`（通知1回・`choices` 空）／`Failed` からの `load` で `Loaded`／`Loading` 中の `load` が読み取りを1回しか呼ばない／`invalidate` 後に古い読み込みが終わっても `Idle` のまま／`contains`（ある・ない・`Loaded` 以外は false）／`Idle` 以外で `ensureLoaded` が読み取りを呼ばない／同じ表示名の2チームを両方保持。

## 4. 既存変更: `src/presentation/admin/handler-support.ts`（`AdminServices`）

### before
`AdminServices` は `mode`・`session`・`workspace`・`undo`・`importService`・`editService`・`roundSwitch`・`eventAdmin`・`practice`・`screenMemory` の10項目。

### after
`readonly teamChoices: TeamChoiceService` を足す（必須の項目）。

### 変更理由
ハンドラが一覧の読み込み・再読み込み・ログイン可否の判定に使うため。**必須にする理由**: 任意（`?`）にすると、ログイン画面の分岐ごとに「あるとき・ないとき」を書くことになり、試験の組み立て（`tests/support/admin-handler-kit.ts`）に1か所だけ既定を足せば済むのに、本体に不要な分岐が増えるため。

### インターフェース影響（Step6 で全呼び出し元を再精査）
`AdminServices` を組み立てる箇所: `main.ts`（本体）、`tests/support/admin-handler-kit.ts`（`createHandlerKit`）、`handlers.browser.test.ts` などで直接組み立てている試験。**変更**: kit が既定の `TeamChoiceService`（インメモリの読み取りで `Loaded`・1〜2チーム）を持つようにして、`createHandlerKit` を使う試験は変更不要にする。

## 5. 既存変更: `src/presentation/admin/main.ts`（コンポジションルート）

### before
`SupabaseTeamReader` だけを作る（`mode.restoreFromServer` 用）。`ui.teamIdInput = readLastTeamId(...)`。パドルなし。

### after
- `const teamChoices = new TeamChoiceService(new SupabaseTeamChoiceReader(client, translator, { requestTimeoutMs: READ_TIMEOUT_MS }), logger)` を作り、`services.teamChoices` に入れる。`render` の部品（`renderAdminApp` の入力）に `teamChoices: teamChoices.model()` を足す。
- `ui.teamIdInput = readLastTeamId(...)` は維持する（意味は「直近にログインしたチームのID。一覧にあるときだけ選択状態にする」。値の検証は画面側。AC-005）。
- パドル: [delta-design-header-paddle.md](./delta-design-header-paddle.md) の `bindPaddle(root, { devUrl })` を登録する。`devUrl` は `${import.meta.env.BASE_URL}dev/`（`main.ts` だけが環境変数を読む規則）。

### 変更理由
具象（Supabase 実装）の組み立ては `main.ts` だけの責務（既存の規約）。直近のチームの記憶は、端末の保存領域に依存するため、ここで読む。

## 6. 既存変更: `src/presentation/admin/ui-state.ts`（コメントのみ）

`teamIdInput` の説明を「入力中のチームID（ログイン画面）」から「ログイン画面で選んでいるチームのID（空は案内の行）。直近にログインしたチームのIDを初期値にし、一覧にあるときだけ選択状態として使う」に改める。型・初期値は変えない。

