# 差分: オブジェクト設計（object-design-*.md・function-spec-*.md）

> 設計系共通スキル `object-design (mode: delta)` の出力。入力: impact-analysis.md のプログラム構成視点・差分設計・既存の `team-reader.ts`・`supabase-team-reader.ts`・`mode-service.ts`・`admin-session.ts`（読んだ）。層の判定は layered-architecture.md の確定判定（運営ページ＝混合構成: クラス＝application/infrastructure、関数＝presentation）に従う。個別の合意取得は質問25の事前承認で省略（violation-history に自己申告）。

## 新規のクラス・関数

### 1. ドメイン（`object-design-shared-logic-domain.md` へ反映）
- `TeamChoiceReader`（ポート）: `list(): Promise<readonly Team[]>`。役割: ログイン画面に出すチームの一覧を読む（公開ページの `TeamReader` とは別。1件を探すのではなく全件）。入力: なし。出力: `Team`（チームID・表示名）の配列（作成日時の昇順）。責務外: PIN・トークン・モード・イベントの取得。エラー: `DataAccessError`。
- SOLID: I（`TeamReader` に足さず別のインターフェース）・D（アプリケーション層がポートに依存し、実装は DI）・O（既存ポートを変えずに拡張）。

### 2. インフラ（`object-design-shared-logic-infrastructure.md` へ反映。運営ページだけが使う）
- `SupabaseTeamChoiceReader implements TeamChoiceReader`（コンストラクタ: `SupabaseClient`・`SupabaseErrorTranslator`・`{ requestTimeoutMs }`）、純粋関数 `toTeamChoices(data: unknown): readonly Team[]`。役割: `list_team_choices` を1回呼び、応答を `Team` に変換する。形式不正は `DataAccessError('Unexpected')`（`FormatError` を原因に持つ）。1件でも不正なら全体を失敗にする。テスタビリティ: 変換は純粋関数で単体試験、接続は `executeReadQuery`（既存の共通部品）に閉じる。

### 3. アプリケーション（`object-design-admin-page-application.md` へ反映）
- `TeamChoiceService`（コンストラクタ: `TeamChoiceReader`・`Logger`）。公開メソッド: `model()`・`subscribe(listener)`・`ensureLoaded()`・`load()`・`invalidate()`・`contains(teamId)`。状態: `Idle`／`Loading`／`Loaded`／`Failed`。役割: ログイン画面が選ぶ一覧と読み込み状態を保持し、再読み込みできる。不変条件: `Loaded` 以外では `choices` は空／完了のときだけ通知／古い世代の結果は捨てる。責務外: ログイン・PIN・直近のチームの記憶（`main.ts` の既存処理）。
- SOLID: S（一覧の状態だけ。`AdminSession` に一覧を持たせない）・D（`TeamChoiceReader` のポートに依存）。時刻・乱数に依存しない。

### 4. プレゼンテーション（関数仕様 `function-spec-admin-page.md` へ反映）
関数の一覧（件数は Step6 で確定。既存の関数部分の件数に加える）:
- `login-state.ts`: `describeLogin`（変更: `extra.teamSelected`）、`resolveSelectedTeamId(choiceIds, input)`（新規・純粋）
- `render-login.ts`: `renderLogin`（変更: `teams`・`selectedTeamId`）、定数 `TEAM_SELECT_ID` ほか
- `handler-login.ts`（新規）: `updateLoginSubmit(ctx)`・`selectTeam(ctx, value)`・`reloadTeamChoices(ctx)`（副作用: DOM の更新・サービス呼び出し）
- `render-share.ts`: `renderShareSections(props)`（新規・DOM を返す）、`renderShare`（変更: 内部の切り出し）
- `render-practice.ts`: `renderPractice`（変更: `publicUrl`・QR の優先判定）
- `render-practice-play.ts`: `DEFAULT_COURT_COUNT`（新規の定数）、`defaultCourtCount`（削除）
- `paddle-icon.ts`（新規）: `renderPaddleIcon()`・`bindPaddle(root, options)`、`paddle-tap-counter.ts`（新規）: `PaddleTapCounter.tap(nowMs)`

## 変更するクラス・型
- `AdminServices`（`handler-support.ts`）: `teamChoices: TeamChoiceService` を追加。
- `AdminRenderContext`（`render-admin-app.ts`）: 任意の `teamChoices?: TeamChoiceModel` を追加。
- `PracticeRenderInput`（`render-practice.ts`）: `publicUrl: string` を追加。
- `PracticeView`（`practice-ui-state.ts`）: `'share'` を追加（`PRACTICE_VIEWS` に足す）。
- `LoginProps`・`LoginExtra`: 上記のとおり。

## 品質チェック（SOLID・テスタビリティ・依存方向）
- 依存方向: presentation/admin → application/admin（`TeamChoiceService` の型）・domain/ports は、既存の許可（`program-structure.md` 5.2）の範囲。application/admin → domain/ports のみ。infrastructure/supabase → domain。**公開ページ（viewer）は新しいクラス・関数を一切 import しない**（dist-check で検査）。
- スタブ・ダミー: 使わない。サービスの試験はポートを満たすインメモリの実クラス（成功・失敗を切り替えられる）で行う（既存の `tests/support/` の流儀）。実DBの確認は pgTAP と運営ページの統合試験。
- 貧血症・集約: 新しいドメインのエンティティ・値オブジェクトはない（既存の `Team`・`TeamId`・`TeamDisplayName` を使う）。
