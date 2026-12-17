# 差分: オブジェクト設計（object-design-viewer-page-application.md ほか）

> 設計系共通スキル `object-design (mode: delta)` の出力。`delta_inputs`: change-requirements.md・impact-analysis.md・approach.md・delta-gui-design.md。既存の object-design-viewer-page-application.md（`ViewerHomeQuery`）、function-spec-viewer-page.md（`renderHome`・`describeNextMatch`・`describeRoundEntry`・`renderApp`・`bindHandlers`）を確認した。
> GUI への変更要求: なし（delta-gui-design.md のとおりでクラス・関数を設計できる）。
> 影響レイヤー: application（`ViewerHomeQuery`）・presentation（描画関数・文言）。domain・infrastructure は変更なし。正式設計書への反映は実装後に doc-sync が行う。
> 各項目の詳細（before→after・変更理由）は delta-design-home-query.md・delta-design-home-screen.md・delta-design-view-switch.md・delta-design-practice-viewer.md に分割して記述している。ここは設計書（オブジェクト設計書・関数仕様書）へ反映するときの要約である。

## 1. アプリケーション層: `ViewerHomeQuery`（`src/application/viewer/viewer-home-query.ts`）

| 項目 | before | after |
|---|---|---|
| 型 `RoundBaseKind` | `'NextMatch' \| 'CurrentRound'`（export） | 廃止 |
| 型 `HomeRoundCard` | `{ baseKind: RoundBaseKind; entry: ParticipantRound; navigation: RoundNavigation }` | `{ entry: ParticipantRound }`（基準ラウンド 1 件の予定だけ） |
| `buildHome` | `(snapshot, selected, pinnedRound: number \| null = null): HomeView` | `(snapshot, selected): HomeView`（固定表示を受け取らない） |
| 基準ラウンド `baseOfHome` | 次の試合があればそのラウンド（`NextMatch`）、無ければ現在ラウンド（`CurrentRound`） | 未開始（Waiting）は最初に出場するラウンド（無ければラウンド 1）、開始後は現在ラウンド。名前が試合表に無ければ null。戻り値は `number \| null` |
| `settlePins` | home の固定も基準に照らして整理 | home は常に null（使わない）。round の整理は変更なし。戻り値の型 `PinnedRounds` は変更なし |
| `PinnedRounds`（`round-navigation.ts`） | `{ home, round }` | **変更しない**（home は使わなくなるが型は残す。最小変更） |
| `buildRound` / `resolveRoundNavigation` / `settlePinnedRound` | — | 変更なし |

- 不変条件: 同じ入力には同じ出力（状態を持たない）。ドメイン層（`NextMatchFinder`・`ParticipantRound`）は変更しない（`find` の `status` と `next`、`scheduleOf` を使う）。

## 2. プレゼンテーション層

| 関数・モジュール | before | after |
|---|---|---|
| `renderHome`（`render-home.ts`） | 選択名の見出し＋「名前を変更」、判定結果のカード、題つきラウンドカード（切替部品・戻る内蔵）、この後の予定、「現在ラウンドを見る →」 | 選択名の 1 ボタン、（終了のときだけ）終了の知らせ、題なし 1 枚のラウンドカード（縦 3 行）、この後の予定。切替部品・戻る・現在ラウンドを見るリンクを使わない（`renderRoundNav` の呼び出しをやめる）。シグネチャ `(view: HomeView, options: HomeRenderOptions): HTMLElement` は変更なし |
| `describeNextMatch` / `describeRoundEntry` / `toLines` / `MatchLines`（`view-text.ts`） | — | 変更なし（`describeNextMatch` は終了・名前なしの判定と「この後の予定」の組み立てに引き続き使う。`lines`・`next` は描画では使わない） |
| 新規 `renderViewSwitch`（`render-view-switch.ts`） | なし | `(items: readonly ViewSwitchItem[], current: ViewerRoute): HTMLElement`。「自分の試合」「ドロー表」の切替 `<nav>` を作る。定数 `MATCH_VIEW_ITEMS` を併せて export |
| `renderApp` 内 `contentScreen`・`bodyOf`（`render-app.ts`） | 本文の上に切替なし。`buildHome(snapshot, selected, deps.pinned.home)` | ヘッダー・バナーの下、本文（`<main>`）の上に `renderViewSwitch(MATCH_VIEW_ITEMS, deps.route)` を差し込む。`buildHome(snapshot, selected)` |
| `bindHandlers`（`handlers.ts`）・`parseHash`/`isRoundScreen`（`routing.ts`）・`renderRound`・`renderRoundNav` | — | **変更なし**（home の固定表示は設定されず、`settlePins` が常に null にそろえる） |
| `VIEWER_MESSAGES`（`view-text.ts`） | `changeName`・`nameSuffix`・`viewRound`・`nextMatch`・`nowMatch`・`restNow`・`absentNow`・`nowLabel`・`roundPlanTitle`・`backToNextMatch`・`partner`・`opponents` を持つ | 上記を削除し、`viewHome`・`viewDraw`・`viewSwitchLabel`・`viewingSuffix`・`pairLabel`・`opponentsLabel` を追加（`court`・`restBadge`・`absentBadge`・`finished`・`backToCurrentRound` ほかは残す） |
| `renderPracticeToday` の `selfCard`（`render-practice-today.ts`）・`selectButton`（`render-practice.ts`）・`PRACTICE_VIEWER_MESSAGES`・`formatCourtLabel`（`practice-view-text.ts`） | 「コート{n}　パートナー: …」「相手: …」の 2 行、「{名前}さん　名前を変更」 | 縦 3 行（`formatSelfCourtLabel(n)`＝「{n}コート」、「ペア：」、「相手：」）、「{名前} さんの試合を表示中」。`formatCourtLabel` と練習の表は変更なし |

## 2a. `ViewerHomeQuery` の「役割（具体）」の before → after（object-design-viewer-page-application.md の同名セクション）

- **入力**
  - before: `EventSnapshot`、選択名（`PlayerName | null`）、固定表示（表示ラウンドを固定して見ているラウンド。null は固定なし）。
  - after: 同じ。ただし固定表示を入力に取るのは `buildRound` と `settlePins` だけ（`buildHome` は固定表示を取らない）。
- **出力**
  - before: 画面ごとの表示用データ（`HomeView`・`RoundView`・`PickerView`）と、整理した固定表示（`PinnedRounds`）。
  - after: 同じ。`HomeView` のラウンドカードは基準ラウンド 1 件の予定（`HomeRoundCard { entry }`）だけを持つ。整理した固定表示の `home` は常に null。
- **基準ラウンドの決め方（自分の試合）**
  - before: `NotInTable` なら基準なし。それ以外は `result.next` があればそのラウンド（`baseKind: 'NextMatch'`）、無ければ `max(現在ラウンド, 1)`（`'CurrentRound'`）。
  - after: `NotInTable` なら基準なし。`Waiting`（未開始）は最初に出場するラウンド（`result.next`。無ければ 1）。それ以外（`Playing`・`Resting`・`Finished`）は `max(現在ラウンド, 1)`。非公開メソッド `baseOfHome(snapshot, result): number | null` が唯一の定義（ドロー表側の `baseOfRound` は変更なし）。
- **責務外**: 変更なし（取得・同期、保存、判断ルールそのものはドメイン層）。表示ラウンドと前後の移動先の判断（`resolveRoundNavigation`・`settlePinnedRound`）は、`buildRound` と `settlePins` の round だけが使う。
- **パブリックメソッドの表（`buildHome`・`settlePins`）の「引数」「処理概要」**: 1 の表のとおり（`buildHome` は第 3 引数を持たない。`roundCard` は `finder.scheduleOf` の結果から `baseOfHome` のラウンドの予定 1 件を返す。`settlePins` は home を常に null にし、round を `settlePinnedRound` で整理する）。「対応する役割定義」は上記の入力・出力。
- **テスト観点**: delta-design-home-query.md の「テスト観点」のとおり。

## 2b. 関数仕様（function-spec-viewer-page.md への追加・変更の要約）

| 関数 | 引数 | 戻り値 | 副作用 | 例外 | 依存 | 役割（1 文） |
|---|---|---|---|---|---|---|
| `renderViewSwitch`（新規） | `items: readonly ViewSwitchItem[]`、`current: ViewerRoute` | `HTMLElement`（`<nav class="view-switch">`） | なし（要素生成のみ。DOMへは挿入しない。純粋） | なし | `h`・`VIEWER_MESSAGES`（`viewSwitchLabel`・`viewHome`・`viewDraw`）・型 `ViewerRoute` | 交流戦の 2 画面（自分の試合・ドロー表）の切替を、現在の画面に `aria-current="page"` を付けたリンクの並びとして作る |
| `renderHome`（変更） | `view: HomeView`、`options: HomeRenderOptions`（変更なし） | `HTMLElement`（変更なし） | なし | なし | `describeNextMatch`・`describeRoundEntry`・`h`（`renderRoundNav` への依存を削除） | 自分の試合を、選択名の 1 ボタンと基準ラウンド 1 枚のカード（縦 3 行）・この後の予定で描く |
| `renderApp`（変更） | `root`・`model`・`deps`（変更なし） | `void` | `root` の置き換え（変更なし） | 変更なし | `renderViewSwitch` を追加 | 交流戦の画面（`Match`）に 2 画面の切替を差し込む |
| `selfCard`（練習。非公開関数・変更） | `model`・`round` | `HTMLElement \| null`（変更なし） | なし | なし | `formatSelfCourtLabel`（新規）・`PRACTICE_VIEWER_MESSAGES` | 練習の自分のカードを縦 3 行（コート・ペア・相手）で描く |
| `formatSelfCourtLabel`（新規） | `courtNumber: number` | `string`（例: `3コート`） | なし（純粋） | なし | なし | 練習の自分のカードのコート行の文字列を作る |

- テスト観点: 上表の各関数について、delta-design-view-switch.md・delta-design-home-screen.md・delta-design-practice-viewer.md の「テスト観点」のとおり（入力→期待する DOM／文字列）。依存は注入せず、実 DOM（ブラウザ試験）と実データで確認する。

## 3. レイヤー依存

`render-view-switch.ts` は `@/presentation/viewer/dom`・`@/presentation/viewer/routing`（型 `ViewerRoute`）・`@/presentation/viewer/view-text` だけを import する。application・domain への新しい依存は無く、依存方向（presentation → application → domain）に違反しない。
