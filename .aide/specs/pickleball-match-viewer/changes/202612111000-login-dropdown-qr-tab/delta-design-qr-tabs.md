# 差分設計: 「QR」タブ（交流戦の「共有」改名・イベントなしでも表示・練習への追加）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対応する要求: REQ-C-003（AC-018〜AC-024）・REQ-C-004（AC-025〜AC-031）。公開ページのURL・QR・コピー・PNG保存の操作は従来と同じ（UR-025・UR-066）。

## 設計判断

| ID | 決めた内容 | 理由・代わりの案 |
|---|---|---|
| DD-QR-1 | 交流戦の「共有」は**表示名だけ**を「QR」にする。画面のアドレス（`#/share`）・内部の画面ID（`share`）・記憶済みの下部画面の値（`share`）は変えない（I-6）。アイコン記号 `▣` も変えない | 内部名の変更は利用者に益がなく、記憶済みの端末の値が壊れる。代わりの案: 内部名も `qr` にする（却下） |
| DD-QR-2 | 練習の新しい画面の内部名も `share` にする（`PRACTICE_VIEWS = ['play','roster','settings','share']`）。表示は「QR」、`data-view="share"`、タブの `id="practice-tab-share"` | 交流戦と同じ名前で揃え、同じ部品・同じ語で読める。下部タブ・記憶の許可・画面切替の許可は `PRACTICE_VIEWS` が唯一の定義のため、足すだけで3か所に効く（AC-025・030） |
| DD-QR-3 | 交流戦の「QR」は、現在のイベントの有無・試合表の読み込みの状態に**関係なく**本文を出す。本文の出し分け（`render-admin-app.ts` の `body`）で、`route === 'share'` の判定を、`events`・試合表の取得状態（`snapshot`・`status`・`error`）の判定より**前**に置く | 今は「現在のイベントがありません」の案内が先に判定されるため、QR が出ない（ユーザー指摘の原因）。QR と URL はチームIDだけから作れ（`ShareLinkBuilder`）、試合表に依存しない（AC-020・021）。通信できないときの「最新の情報を取得できていません」の帯（`banner`）は QR には付けない（試合表の話題のため） |
| DD-QR-4 | 練習の「QR」も、練習の記録の読み込み状態（`Idle`・`Loading`・失敗）に関係なく本文を出す。`renderPractice` で、スケルトン（`aria-busy`）を出す判定より前に、`ui.view === 'share'` を判定する | AC-027。QR は端末内の計算だけ（URL＋QR の描画）で、サーバーの記録に触れない。保存状態バー（`renderSaveStatus`）は他の画面と同じく**そのまま出す**（未送信・読み込み失敗の通知を QR 画面で隠さないため） |
| DD-QR-5 | `renderShare` の本文を `renderShareSections(props): HTMLElement[]`（`.card` の節と `.note` の節）に切り出し、`renderShare` は `<main class="admin-main">` ＋ `renderShareSections` にする。練習の「QR」は `.practice-panel` の中に同じ節を入れる | 練習の本文は既に `<main class="admin-main">` の中にあり、`renderShare` をそのまま使うと `<main>` が入れ子になる（不正な文書構造）。交流戦の DOM は従来と同じ（試験の期待値を変えない） |
| DD-QR-6 | QRコードの描画（`drawQrIfShown`）は、画面がログイン中なら練習・交流戦を問わず、`#qr-canvas` があれば行う（今は `loggedIn && !isPractice` のときだけ） | 練習の「QR」でも描く。同時に2つの `#qr-canvas` は存在しない（画面は1つ） |
| DD-QR-7 | URL のコピー（`copy-url`）・QR 画像の保存（`save-qr`）は変更しない。要素を文書全体から探す既存の実装（`#public-url`・`#copy-status`・`canvas.qr-canvas`）のまま、練習でも動く | 既存の振る舞いの再利用。QR を作れなかった案内（`[data-qr-error]`）も同じ |
| DD-QR-8 | 練習の「QR」の表示・切替は、練習の記録・名簿・サーバーのデータ・公開ページの表示モードを変えない。`practice-view` の操作は `ui.practice.view` を書き換えて描き直すだけ（既存どおり。`swapFirst` の解除も既存どおり） | AC-028・031。名簿の入力途中・コート数の入力値は `ui.practice` に保持され、画面の切替で消えない |
| DD-QR-9 | ログイン直後でモードがまだ決まらない短い間と、モードを取得できなかった案内の画面には、下部タブがなく、QR も出ない（I-9・C-3） | 要望の範囲（イベントの有無）は満たす。例外は報告する |

## 1. 既存変更: `src/presentation/admin/practice-ui-state.ts`
- **before**: `PRACTICE_VIEWS = ['play', 'roster', 'settings'] as const`。`PracticeView` は `PRACTICE_VIEWS` の要素と `SUSPENDED_PRACTICE_VIEWS`（`standings`）の和。
- **after**: `PRACTICE_VIEWS = ['play', 'roster', 'settings', 'share'] as const`。コメントを「下部タブバーの並び（左から）。4項目」に更新。
- **理由**: DD-QR-2。**型の連鎖**: `Record<PracticeView, …>`（`render-tab-bars.ts` の `PRACTICE_TAB_LABELS`）と `renderBody` の `switch`（`render-practice.ts`）は網羅が型で強制されるため、足さないと型検査が落ちる（Step6 で確認）。

## 2. 既存変更: `src/presentation/admin/render-tab-bars.ts`
- **before**: `MATCH_TAB_LABELS.share = { icon: '▣', text: '共有' }`、`PRACTICE_TAB_LABELS` は `play`・`roster`・`settings`・`standings`。コメント「交流戦の5項目（進行・編集・取込・設定・共有）」「練習の3項目」。
- **after**: `MATCH_TAB_LABELS.share = { icon: '▣', text: 'QR' }`、`PRACTICE_TAB_LABELS.share = { icon: '▣', text: 'QR' }` を足す。コメントを「（進行・編集・取込・設定・QR）」「練習の4項目（試合・名簿・対戦設定・QR）」に。
- **理由**: DD-QR-1・2。タブバーの見た目・動作（高さ 56px 以上・アイコンと文字の併記・`role="tablist"`・`aria-selected`・画面下部への固定）は `renderBottomTabBar` の共通部品のため変わらない（AC-029）。幅 320px で4項目（各 80px）に収まるか（文字「対戦設定」が最長）は、CSS の試験（D-020）で幾何的に検査する。

## 3. 既存変更: `src/presentation/admin/screen-memory.ts`（コメントのみ）
- **before**: コメントに「許可リスト（3画面）」。
- **after**: 「許可リスト（4画面。`PRACTICE_VIEWS`）」に更新。コードは変えない（`PRACTICE_VIEWS.find` で自動的に `share` を含む）。許可外の値（成績・書き換えられた値）は従来どおり「試合」で開く（AC-030）。

## 4. 既存変更: `src/presentation/admin/render-share.ts`
- **before**: `renderShare(props: ShareProps): HTMLElement` が `<main class="admin-main">` の中に、`.card`（見出し「参加者へ案内する」・QR・URL・コピー・PNG保存）と `.note`（前日確認）を作る。
- **after**: 新規の公開関数 `renderShareSections(props: ShareProps): HTMLElement[]`（2つの `section` を返す。内容は従来と同じ）。`renderShare` は `h('main', { class: 'admin-main' }, renderShareSections(props))`。`QR_CANVAS_ID`・`QR_ERROR_SELECTOR`・`QR_ERROR_MESSAGE` は維持。表示文言（見出し・案内文・ボタン）は変えない。
- **理由**: DD-QR-5。

## 5. 既存変更: `src/presentation/admin/render-practice.ts`
- **before**: `PracticeRenderInput { model; ui; today }`。`renderPractice` は、`loadStatus` が `Idle`・`Loading` のとき（`ui.view` に関係なく）スケルトンを返し、それ以外は `renderBody` の結果を `.practice-panel`（`role="tabpanel"`・`aria-labelledby="practice-tab-<view>"`）に入れる。`renderBody` の `switch (ui.view)` は `roster`・`play`・`settings`・`standings`。
- **after**: `PracticeRenderInput` に `publicUrl: string` を足す。`renderBody` に `case 'share': return h('div', { class: 'practice-share' }, renderShareSections({ publicUrl }))`。`renderPractice` は、スケルトンの判定を `ui.view !== 'share' && (Idle または Loading)` に改める（QR は読み込み中でも出す）。保存状態バーの扱いは変えない。
- **理由**: DD-QR-4。呼び出し元は `render-admin-app.ts` の `practiceScreen` だけ（`publicUrl` は `AdminRenderContext.publicUrl`）。

## 6. 既存変更: `src/presentation/admin/render-admin-app.ts`（QR に関する部分）
- **before**: `body(ctx)` は `events` → 試合表の取得状態の順に判定し、`share` は `snapshotBody` の中。`drawQrIfShown` は `loggedIn && !isPractice` のとき。`practiceScreen` は `renderPractice({ model, ui, today })`。
- **after**: `body(ctx)` の先頭（`events` の判定の前）に `if (ctx.route === 'share') return renderShare({ publicUrl: ctx.publicUrl })`。`snapshotBody` の `share` の case は削除（到達しないため）。`drawQrIfShown` は `loggedIn` のとき。`practiceScreen` は `publicUrl: ctx.publicUrl` を渡す。
- **理由**: DD-QR-3・4・6。パドル・ログインの変更は同じファイルの別の部分（[delta-design-header-paddle.md](./delta-design-header-paddle.md)・[delta-design-login-screen.md](./delta-design-login-screen.md)）。**同一ファイルの変更は1つの親タスク（D-026）にまとめる**。

## 7. 変更しないもの
`handler-practice.ts`（`practice-view` の許可は `PRACTICE_VIEWS` から導く）・`handler-actions.ts` の `copyUrl`・`saveQrImage`・`share-url.ts`・`render-qr-code.ts`・`routing.ts`（`#/share`・`ADMIN_TAB_ROUTES`）・公開ページ。

## 8. 受入基準との対応
AC-018＝DD-QR-1・§2／AC-019＝DD-QR-7／AC-020・021＝DD-QR-3／AC-022＝（「QR」以外の本文の出し分けは変えない）／AC-023＝DD-QR-1（記憶の値は `share` のまま）／AC-024＝DD-QR-7／AC-025＝§1・2／AC-026＝DD-QR-4・5／AC-027＝DD-QR-4／AC-028・031＝DD-QR-8／AC-029＝§2／AC-030＝§3。

