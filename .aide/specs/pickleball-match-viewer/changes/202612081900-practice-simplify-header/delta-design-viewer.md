# 差分設計: 公開ページの練習（結果と通算成績を出さない）（AC-063）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象: `src/presentation/viewer/render-practice-today.ts`・`render-practice.ts`・`routing.ts`・`render-app.ts`（呼び出しの1行）。交流戦の公開ページ・取得するデータ（`practice-viewer-service.ts`・`practice-viewer-model.ts`・`supabase-practice-view-reader.ts`）・サーバーは変更しない。

## V-1: render-practice-today.ts

### before
- `matchRow`: `tr` に `th.practice-court`・`td`（ペアA）・`td.practice-number.practice-score`（`formatScore(result.a, result.b)`）・`td`（ペアB）の4列。
- `roundTable`: 見出し行は「コート」「ペア1」「結果」「ペア2」。
- `selfCard`: 試合に出ている人には「コートN　パートナー: 〜」「相手: 〜」「結果: 〜」の3行。
- import に `formatScore`。

### after
- `matchRow`: 3列（`th.practice-court`・`td`（ペアA）・`td`（ペアB））。`score` の計算と結果の `td` を削除。
- `roundTable`: 見出し行は「コート」「ペア1」「ペア2」。
- `selfCard`: 「コートN　パートナー: 〜」「相手: 〜」の2行（「結果」の行を出さない）。`own`・`other` の計算を削除。休み・不参加・出ていないときの表示は変えない。
- import から `formatScore` を外す（`practice-view-text.ts` の `formatScore`・`MESSAGES.result`・`MESSAGES.unrecorded` は export／定義のまま残す。コードを残す方針。U-3）。

### 変更理由
AC-063（結果の列・「結果」の行を出さず、組み合わせと休みだけを出す）。

## V-2: render-practice.ts

### before
- `renderPracticeMain(model, route)`: `viewToggle(…)`・`selectButton(model)`・`total ? renderTotal(model) : renderPracticeToday(model)`。
- 非公開関数 `viewToggle(route)`（「今日の試合」「通算成績」のリンク）と `renderTotal(model)`（`renderStandingsTable`＋注記）。

### after
- `renderPracticeMain(model)`: `selectButton(model)`・`renderPracticeToday(model)` だけ（`route` を外す）。`main.viewer-main.practice-main` の構造は同じ。
- `viewToggle`・`renderTotal`: `export` を付けて残す（型検査・lint の未使用エラーを避ける）。JSDoc に「一時停止中（画面から呼ばない）。再表示するときは `renderPracticeMain` から呼ぶ」と書く。`PRACTICE_HASHES`・`ViewerRoute` の import は `viewToggle` が使うため残す。
- `renderPracticePicker` は変更なし。

### 変更理由
AC-063（切替と通算成績を描かない）。`route` を残すと使われない引数になるため外し、呼び出し元 `render-app.ts` を `renderPracticeMain(practice)` に直す。

## V-3: routing.ts（viewer）・render-app.ts

### before
- `parseHash(hash, 'practice')`: `#/total` なら `'total'`、それ以外は `'today'`。`render-app.ts`: `renderPracticeMain(practice, deps.route)`。

### after
- `parseHash(hash, 'practice')`: 常に `'today'`（`#/total` を開いても今日の試合）。交流戦（`'match'`）の分岐は変えない。`ViewerRoute` の `'total'`・`PRACTICE_HASHES`・`TOTAL_HASH` は残す。
- `render-app.ts`: `renderPracticeMain(practice)`。`deps.route` は交流戦の `deps.route === 'round'` の判定にだけ使う（変更なし）。

### 変更理由
AC-063・AC-058（公開ページの表示は結果と通算成績を除き変わらない）。`#/total` の直接指定でも通算成績を出さない。

## V-4: 影響を受けない／残すもの
- `render-practice-standings.ts`（`renderStandingsTable`）・`practice-view-text.ts` の通算成績の文言・viewer.css の `.practice-toggles`・`.practice-score`・`.practice-total*` の規則: 変更しない（呼ばれなくなるだけ）。
- 公開ページの練習の「名前を選ぶ」ボタン・名前選択のシート・休み・不参加・「今日の試合はまだ始まっていません」: 変更しない。
- 自動更新（取得の間隔）・ヘッダー・フッター: 変更しない。
