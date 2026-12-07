# 差分設計: 閲覧ページの「練習」タブ（`src/presentation/viewer/` の新規ファイル）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。ここは**新規ファイル**の設計。既存の閲覧ページのファイル（`routing.ts`・`render-app.ts`・`handlers.ts`・`main.ts`・`view-text.ts`・`round-navigation.ts`）の変更は [delta-design-existing-changes.md](./delta-design-existing-changes.md)。見た目・操作は [delta-gui-design.md](./delta-gui-design.md)。
> 規約: 既存の `presentation/viewer/` に従う（`h()`、`textContent`、`data-action` の委譲、`createLogger`）。ESLint: `presentation/viewer/**`（`main.ts` を除く）は `@/application/viewer/`・`@/domain/`・`@/shared/`・`@/presentation/viewer/`・`@/presentation/styles/` だけ import できる。**閲覧ページは練習会の作成・変更・削除の操作を持たない**（AC-060）。閲覧ページのバンドルに `PairingPlanner`・アップロード・運営コードを入れない（check:dist）。

## 1. 描画（新規ファイル。純粋な描画関数）

| ファイル | 関数 | 内容 |
|---|---|---|
| `render-practice.ts` | `renderPracticeScreen(input: PracticeScreenInput): HTMLElement[]` | 練習タブの画面全体（ヘッダー・タブ・本文・フッター）を返す。`PracticeScreenInput = { model: PracticeViewerModel; view: 'list' \| 'total'; now: Date }`。タブバーは `render-app.ts` の `tabs()` を呼び出し側で渡す（`renderPracticeScreen(input, tabsElement)`）。ヘッダーは「練習」の見出しと「更新」ボタン（`data-action="practice-refresh"`。AC-103）。「現在ラウンド」バナー・チーム名は出さない（交流戦の状態を使わない。approach.md 9） |
| `render-practice-list.ts` | `renderPracticeList(sessions: readonly PracticeSessionSummary[]): HTMLElement` | 練習日の一覧（日付の新しい順。同じ日の複数の練習会は別の項目。AC-058）。各項目は `<button data-action="practice-open" data-id="<練習会ID>">`（日付・練習会の名前・「N名・Rラウンド」）。0件は「練習会はまだありません」（AC-061） |
| `render-practice-detail.ts` | `renderPracticeDetail(detail: PracticeDetailModel): HTMLElement` | 日別の画面。「← 一覧へ」（`data-action="practice-back"`）、日付と名前、ラウンドごとのカード（見出し「ラウンド N」、コートの表〔コート・ペアA・点数・vs・ペアB・点数。未入力は「—」〕、休み）、その練習会の人ごとの成績。読み込み中・見つからない・失敗の表示（再読み込みの導線）。名前は削除済みの人も出す（名簿の記録から）。AC-059 |
| `render-practice-standings.ts` | `renderStandingsTable(rows: readonly PlayerStanding[], caption: string): HTMLElement` | 人ごとの成績の表（順位・名前・勝・敗・得点・失点・得失点差）。通算成績（AC-062）と日別の成績で共通。0件は「まだ点数が入っていません」。並びは `PracticeStandings` の順（AC-097・104）。同点で順位が同じとは扱わない（行の番号は単純な連番） |
| `practice-view-text.ts` | `PRACTICE_VIEWER_MESSAGES`・`formatPracticeDate(date: PracticeDate, now: Date): string`（DS-1: 年の比較に現在時刻を受け取る） | 文言（「練習」「更新」「練習日」「通算成績」「練習会はまだありません」「読み込めませんでした。通信を確認して、もう一度お試しください」など）。日付は「12/5（土）」の形（`Date.UTC` で曜日を求める。`now` の年と異なるときは「2025/12/5（金）」） |

- 状態表示: `Idle`（まだ読み込んでいない。通常は `load` 直後に `Loading`）・`Loading`（スケルトン。既存の `.skeleton`）・`Loaded`・`Failed`。`Failed` は取得済みの一覧を残さず「読み込めませんでした」と「もう一度読み込む」ボタン（`practice-refresh`）を出す。最終取得時刻（`loadedAt`）をフッターに出す（UR-007 に準ずる）。
- 色・部品: 既存の `viewer.css` の変数と `.card`・`.badge`・`.court-badge`・`.round-table`（名前のマスの表）・`.viewer-main`・`.btn` を再利用し、新しい色は足さない。新しい部品（練習日のボタン・成績の表）のクラスを `viewer.css` に追加する（`practice-` 接頭辞）。
- フォーカスの維持: 閲覧ページの `captureFocus`・`restoreFocus`（`render-app.ts`。変更しない）は要素の `id` だけで探すため、練習タブの操作要素（「更新」「← 一覧へ」「練習日／通算成績」の切り替え、練習日のボタン、「もう一度読み込む」）には内容から決まる一意の `id`（例 `practice-refresh`・`practice-back`・`practice-open-<練習会ID>`）を付ける。\n- アクセシビリティ: 一覧の項目は `<button>`（48px以上）。表は `<table>`＋`<caption>`・`<th scope="col">`。切り替え（練習日／通算成績）は `role="tablist"` ではなくボタンの `aria-pressed`（既存のタブ `role="tablist"` と入れ子にしない）。名前はすべて `textContent`。

## 2. 操作（`handlers.ts` の既存への追加。新規の振り分けは `handler-practice.ts`）
- 新規 `handler-practice.ts`: `handlePracticeAction(ctx: PracticeHandlerContext, element: HTMLElement): boolean`（処理したら true）。
  - `practice-refresh`（手動の更新。`practice.load()`。AC-103）、`practice-open`（`data-id` が UUID 形式でなければ無視してから `practice.openSession(id)`。画面の属性が書き換えられても状態を壊さない）、`practice-back`（`practice.closeSession()`）、`practice-show`（`data-view` が `list`・`total` のどちらか以外は無視。`ui.practiceView` を更新）。
- 練習タブを開いたとき（`#/practice` への移動、または最初から `#/practice` で開いたとき）に `practice.load()` を1回呼ぶ。他の画面へ移るときは何もしない（読み込みを続けない）。定期更新（30秒）・Realtime・画面復帰の再取得のどれの対象にも**しない**（`ViewerSyncService` を呼ばない。AC-103）。
- テスト観点: タブを開いたときと「更新」でだけ `load` が呼ばれる（記録つきの実クラスで回数を検査）、属性の改ざん、0件・失敗・読み込み中の表示、イベント未選択・取得失敗でも練習タブが開ける、同期状態（`Failed`・`Loading`）の画面になっても練習タブへ移れる。
﻿
## 6. 実装時の補足（DS-15）
- `#/practice` を開くたび（起動時を含む）に、切り替えを「練習日」へ戻し、日別を閉じて、一覧を読み直す（`openPracticeTab`）。
- 通算成績の注記（DS-27。D-114）: 通算成績の表（`renderStandingsTable`）の下に `<p class="practice-total-note">`「名前は完全一致で合算します（全角と半角・空白の違う名前は、別の人として数えます）」（`PRACTICE_VIEWER_MESSAGES.totalNote`）を出す。練習日の一覧・日別には出さない（AC-063）。
