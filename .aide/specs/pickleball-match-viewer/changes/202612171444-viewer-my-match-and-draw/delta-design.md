# 差分設計書: 閲覧ページの「自分の試合」と「ドロー表」（変更WF 202612171444-viewer-my-match-and-draw）

> 構成: 索引（本ファイル）＋分割ファイル 6 件。設計系共通スキルの差分（delta-user-requirements.md・delta-gui-design.md・delta-object-design.md・delta-ddd-modeling.md・delta-program-structure.md）を取り込んでいる。プロダクト仕様書の差分（delta-deliverable-spec.md）は作らない（deliverable-specs が無い。PENDING-056 既知）。
> 対象はアプリのコード（`src/`・`tests/`・`mockups/`）。正式設計書（`.aide/` 配下）の更新内容は「更新が必要な設計資料」に記載し、反映は doc-sync が行う。

## 設計方針

1. **画面の状態は URL のハッシュだけにする**。2 画面の切替は `<a href="#/">`・`<a href="#/round">` のリンク。既存の `hashchange` 処理（ドロー表の固定表示の解除と再描画）をそのまま使い、ルーティング（`routing.ts`）・ハンドラ（`handlers.ts`）・状態管理（`main.ts`・`PinnedRounds`）は変更しない。
2. **自分の試合は基準ラウンド 1 枚のカード**。基準＝未開始なら最初に出場するラウンド、開始後は現在ラウンド（出場・休憩・欠席のいずれでも）。`ViewerHomeQuery.baseOfHome` の 1 か所で決める。ドメイン層（`NextMatchFinder` ほか）は変更しない。
3. **ラウンドの前後切替はドロー表だけ**。`renderRoundNav`・`resolveRoundNavigation` は変更せず、`render-home.ts` から呼ばなくなる。自分の試合は固定表示を持たない（`PinnedRounds.home` の型は残し、`settlePins` が常に null にそろえる）。
4. **競合しやすいファイルの編集を最小にする**（別 WF〔進行／QR タブ・PWA 案内・設計書の統合〕と同じ場所を触るため）。追加は新規ファイル `render-view-switch.ts` に寄せ、`render-app.ts` は 3 か所（import 1 行・戻り配列に 1 項目・`bodyOf` の 1 行とコメント）、`viewer.css` は連続した 3 か所、`handlers.ts`・`routing.ts`・`main.ts`・`round-navigation.ts` は変更しない。`gui-design.md` の反映は章を限定（2.1・2.2・2.3・2.3.1・2.16・3 章・4 章の該当箇所）する。
5. **縦並びの試合内容を交流戦と練習で同じ見た目の部品（`.match-line`）にする**。練習は文言（選択名ボタン）と縦並びだけを変え、画面構成・コート一覧・休み・不参加の表示は変えない。
6. **文言は `view-text.ts`・`practice-view-text.ts` に集約**し、画面から無くなる文言のキーは参照が無いことを検索で確認してから削除する。
7. プロダクトの運営ページ・DB・RPC・取得・端末内の選択名の保存は変更しない（AC-063）。

## 修正対象の差分設計

詳細は分割ファイルを参照:

- [delta-design-home-query.md](./delta-design-home-query.md) — `ViewerHomeQuery` の基準ラウンドを「未開始＝最初の出場、開始後＝現在ラウンド」に変え、`HomeRoundCard` を予定 1 件だけにし、`buildHome` から固定表示の引数を外し、`settlePins` の home を常に解除する
- [delta-design-home-screen.md](./delta-design-home-screen.md) — `renderHome` を題なし 1 枚のカード（縦 3 行）・選択名の 1 ボタンにし、`VIEWER_MESSAGES` の文言を入れ替える
- [delta-design-view-switch.md](./delta-design-view-switch.md)（修正部分）— `render-app.ts` に 2 画面の切替を差し込み、`buildHome` の呼び出しを改める
- [delta-design-practice-viewer.md](./delta-design-practice-viewer.md) — 練習の選択名ボタンの文言と自分のカードの縦並び
- [delta-design-styles-mockups.md](./delta-design-styles-mockups.md) — `viewer.css` の規則の入れ替え・追加と、設計確認用のモックの更新
- [delta-design-tests.md](./delta-design-tests.md) — 既存試験の更新（T1〜T3・T5〜T8・T11〜T14）

## 新規追加の設計

- [delta-design-view-switch.md](./delta-design-view-switch.md)（新規部分）— `render-view-switch.ts`（`renderViewSwitch`・`MATCH_VIEW_ITEMS`・`ViewSwitchItem`）
- [delta-design-tests.md](./delta-design-tests.md)（新規部分）— `render-view-switch.browser.test.ts`（T4）

## インターフェース影響サマリ

シグネチャ・型の変更と、全呼び出し元（検索で確認。変更要件のスコープ外のファイルを含む）:

| 変更 | 呼び出し元・参照元 | 対応 |
|---|---|---|
| `ViewerHomeQuery.buildHome(snapshot, selected, pinnedRound?)` → `(snapshot, selected)` | src: `render-app.ts`（`bodyOf`）のみ。tests: `viewer-home-query.test.ts`・`render-home.browser.test.ts` | `render-app.ts` は delta-design-view-switch.md で変更。試験は T1・T5 |
| `HomeRoundCard` を `{ entry }` に縮小（`baseKind`・`navigation` を削除）、`RoundBaseKind` を削除 | src: `viewer-home-query.ts`・`render-home.ts`。tests: `viewer-home-query.test.ts`・`render-home.browser.test.ts`・`render-app.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts` | `render-home.ts` は delta-design-home-screen.md。試験は T1・T5・T6・T8・T13 |
| `ViewerHomeQuery.settlePins` の home の扱い（シグネチャ不変） | src: `handlers.ts`（`settlePins` を呼ぶ。変更なし）。tests: `viewer-home-query.test.ts` | 試験は T1 |
| `VIEWER_MESSAGES` のキーの削除（`changeName`・`nameSuffix`・`viewRound`・`nextMatch`・`nowMatch`・`restNow`・`absentNow`・`nowLabel`・`roundPlanTitle`・`backToNextMatch`・`partner`・`opponents`）と追加 | src: 参照元は `render-home.ts` のみ（`backToCurrentRound` は `render-round.ts` が使うため残す）。tests: `view-text.test.ts`（旧キーの値を検査） | 試験は T2 |
| `PRACTICE_VIEWER_MESSAGES` のキーの削除（`partner`・`opponents`・`changeName`）と追加、`formatSelfCourtLabel` の追加 | src: `render-practice-today.ts`・`render-practice.ts`。`render-practice-standings.ts`（成績の表。削除するキーを使わない）。tests: `practice-view-text.test.ts` | 試験は T3 |
| `renderRoundNav` を `render-home.ts` から呼ばなくなる（関数は不変） | src: `render-round.ts`（引き続き使用）。tests: `render-round-nav.browser.test.ts`・`handlers.browser.test.ts` | 関数は変更なし。`handlers.browser.test.ts` は T7 |
| `.selected-name`（CSS・クラス名）を `.selected-name-button` に置き換え | src: `render-home.ts`（クラス名を出す）、`viewer.css`。tests: `handlers.integration.browser.test.ts`（`.selected-name` で取り出す）。admin 側の同名は無い（検索で確認） | 試験は T8 |
| `renderApp` の描画構造（本文の上に `<nav class="view-switch">`） | tests: `render-app.browser.test.ts`・`all-screens-theme.browser.test.ts`・`handlers.*.browser.test.ts` | 試験は T6〜T8・T13 |
| 変更なし（影響の確認のみ） | `handlers.ts`（`settlePins`・`show-round`・`hashchange`）、`routing.ts`、`main.ts`、`round-navigation.ts`、`render-round.ts`、`next-match-finder.ts`・`next-match-result.ts` | 差分設計の対象外 |

後方互換性: 公開 API ではなく閲覧ページ内の関数・型の変更で、外部へ公開した契約は無い。画面の URL（`#/`・`#/round`・`#/all`）は変えない。

## 更新が必要な設計資料

| 設計書 | 箇所 | 更新の目的 |
|---|---|---|
| `.aide/specs/pickleball-match-viewer/user-requirements.md` | UR-001・UR-002・UR-037・UR-038 と、要望の背景の表（「自分の試合の画面でも同じ操作で前後を出す」の行） | delta-user-requirements.md のとおり、前後切替をドロー表だけにし、自分の試合の基準を現在ラウンド優先にする |
| `.aide/specs/pickleball-match-viewer/usecases/usecase-UC-001.md`・`usecase-UC-005.md`・`usecase-list.md`（UC-001・UC-005 の行） | UC-001 の AF-5（前後切替）、UC-005 の画面名 | 自分の試合に前後切替が無いこと、画面名「ドロー表」と 2 画面の切替を反映する |
| `.aide/specs/pickleball-match-viewer/gui-design.md` | 2.1（切替ボタンの図と表）、2.2（V-HOME の目的・レイアウト・UI 要素・操作フロー・基準ラウンドの表・状態表示）、2.3（画面名・操作フロー）、2.3.1（共用の記述）、2.16（練習の選択名ボタンと自分のカード）、3.1〜3.4（V-HOME の前後切替・固定表示の削除）、4.2・4.4・4.6 | delta-gui-design.md のとおり |
| `.aide/specs/pickleball-match-viewer/function-spec-viewer-page.md` | `renderHome`・`describeNextMatch` の用途・`renderRoundNav` の使用元・`renderApp`・（新規）`renderViewSwitch` | 関数の仕様を実装後の姿にそろえる |
| `.aide/specs/pickleball-match-viewer/object-design-viewer-page-application.md` | `ViewerHomeQuery`（役割・パブリックメソッド `buildHome`・`HomeRoundCard`・基準ラウンド・`settlePins`） | delta-object-design.md の 1 のとおり |
| `.aide/specs/pickleball-match-viewer/ubiquitous-language.md` | 「ドロー表」の追加、「基準ラウンド」「自分の試合」「全コート表示用の1ラウンド（備考の画面名）」の改訂 | delta-ddd-modeling.md のとおり |
| `.aide/specs/pickleball-match-viewer/program-structure.md` | `viewer/` のファイル一覧（`render-view-switch.ts` の追加）、`render-home.ts`・`render-round-nav.ts`・`viewer-home-query.ts` の責務の記述、tests の対応 | delta-program-structure.md のとおり |
| `.aide/specs/pickleball-match-viewer/program-design-index.md` | 閲覧ページのプログラム成果物の関数数・ファイル数の記述 | `render-view-switch.ts` の追加を反映する |

> 差分設計 QA 時点では、上記の正式設計書が本差分設計を未反映であることは問題としない（反映は実装後に doc-sync が行う）。
