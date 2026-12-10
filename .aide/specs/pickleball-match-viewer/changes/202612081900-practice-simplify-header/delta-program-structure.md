# プログラム構成の差分（program-structure-design・mode: delta）

> 入力: 既存 program-structure.md（1 フォルダ構成・3 各ファイルの役割・5 importルール・6 テスト構成・11 網羅確認）、delta-object-design.md、impact-analysis.md。影響範囲外のファイル配置・importルールは変更しない。既存設計書は変更しない。

## 1. 新規ファイル（before なし → after）

| パス | 役割 | 層 | 備考 |
|---|---|---|---|
| src/presentation/admin/render-practice-modal.ts | 練習用モーダル（⚙・✐）の `<dialog>` を作る描画関数 | プレゼンテーション（運営ページ） | `render-dialog.ts`（DLG-n）とは別ファイル。1ファイル1責務・約 100 行 |
| src/presentation/admin/handler-practice-modal.ts | 開いている練習用モーダルを閉じる操作 `closePracticeModal` | プレゼンテーション（運営ページ） | `handler-practice-roster.ts`・`handler-practice-settings.ts` の関数を呼ぶ |
| tests/presentation/admin/render-practice-modal.browser.test.ts | モーダルの描画の実ブラウザ試験 | tests | 既存の `*.browser.test.ts` の規約 |
| tests/presentation/admin/handler-practice-modal.browser.test.ts | モーダルの開閉・Esc・外側タップ・フォーカスの試験 | tests | 同上 |
| tests/presentation/viewer/render-practice-no-result.browser.test.ts | 公開ページの練習が結果と通算成績を描かない試験（AC-063） | tests | 既存の viewer 試験と同じ規約 |

## 2. 既存ファイルの役割の変更（before → after）
- `render-tab-bars.ts`: 「下部タブバー＋上部タブ」→「下部タブバー＋ヘッダー内の切替（`renderModeToggle`）」。
- `render-practice-roster.ts`: 「名簿の一覧（行の展開を含む）」→「名簿の一覧（⚙・✐はモーダルを開くボタンのみ）」。
- `render-practice-member-setting.ts`: 「⚙パネルの中身」→「⚙モーダルの中身」。
- `render-practice-round.ts`: 「ラウンドの表示（結果入力・作り直し・入れ替えを含む）」→「ラウンドの表示（組み合わせと名前のタップによる選択）。`renderDrum`・`renderOperations` は残すが呼ばない」。
- `routing.ts`: 既知のハッシュから `#/events` を外す。
- ほか（`handler-*`・`practice-ui-state.ts`・`icon-button.ts`・`admin.css`・viewer の3ファイル）は delta-object-design.md 1章のとおり（配置の変更なし）。
- 削除するファイル: なし（C・D・E・G のコードは残す方針）。

## 3. importルールへの影響
- 新規2ファイルは `src/presentation/admin/` 配下で、許可パス（`application/admin/`・`domain/`・`shared/`・`presentation/admin/`・`presentation/styles/`）の範囲に収まる。禁止パス（`infrastructure/`・`presentation/viewer/`・`presentation/dev/`）を import しない。
- `render-practice-modal.ts` → `render-practice-member-setting.ts`・`gender-buttons.ts`・`practice-ui-state.ts`・`practice-messages.ts`・`dom.ts`（運営ページ内）。`handler-practice-modal.ts` → `handler-practice-roster.ts`・`handler-practice-settings.ts`・`handler-support.ts`・`practice-ui-state.ts`。循環参照はない（modal 系は roster・settings の下流）。
- 新規2ファイルを呼ぶ側の import の追加（すべて運営ページ内。許可パスの範囲）: `render-admin-app.ts` → `render-practice-modal.ts`（`renderPracticeModal`）。`handlers.ts` → `render-practice-modal.ts`（`PRACTICE_MODAL_ID`。Esc・外側タップでモーダルを見分けるため）と `handler-practice-modal.ts`（`closePracticeModal`）。`handler-practice.ts` → `handler-practice-modal.ts`（`practice-modal-close` の振り分け）。`handler-practice-roster.ts`・`handler-practice-settings.ts` は `handler-practice-modal.ts` を import しない（modal 系が下流のため。循環を避ける）。
- 削除する import（呼ばなくなるもの）: `handler-practice.ts` から `cancelSwap`・`redoRound`・`startSwap`・`cancelEditMember`（振り分けの case の削除に伴う）、`render-admin-app.ts` から `ScoreCommit`・`renderTopTabs`・`formatClock`、`main.ts` から `commitScore`、`render-practice-roster.ts` から `MemberSettingsBook`（`settings` の削除に伴う）。
- layered-architecture.md の依存ルールとの整合: プレゼンテーション層 → アプリケーション層／ドメイン層の向きは変わらない。eslint の `no-restricted-imports`（`eslint.config.js`）の変更は不要。

## 4. 網羅確認
- delta-object-design.md の新規シンボル（`renderPracticeModal`・`PRACTICE_MODAL_ID`・`closePracticeModal`）は上記2ファイルに配置済み。`PracticeModal`・`activePracticeModal`・`SUSPENDED_PRACTICE_VIEWS` は既存の `practice-ui-state.ts`、`renderModeToggle` は既存の `render-tab-bars.ts` に置く。
