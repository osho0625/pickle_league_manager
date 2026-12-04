# 差分設計: 現在ラウンド画面・ラウンド切替部品・自分の試合の描画（プレゼンテーション層）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割。対象: `routing.ts`・`view-text.ts`・`render-app.ts`・`render-home.ts`・`render-round.ts`（新規）・`render-round-nav.ts`（新規）・`render-all.ts`／`render-all-table.ts`（削除）。画面の見た目は delta-gui-design.md、データの形は delta-design-navigation-logic.md を参照。操作（ハンドラ・状態）は delta-design-handlers.md。
> 共通の方針（既存どおり）: 動的な文字列は `h()`（`textContent`）で作り `innerHTML` を使わない。「今ここ」の文字・属性を使わない。色は CSS の変数だけ（直書きしない。delta-design-styles-mockups.md）。

## 変更対象1: `routing.ts`

### before
```ts
export type ViewerRoute = 'home' | 'all';
const ALL_ROUTE_HASH = '#/all';
export function parseHash(hash: string): ViewerRoute { return hash === ALL_ROUTE_HASH ? 'all' : 'home'; }
```
### after
```ts
export type ViewerRoute = 'home' | 'round';
const ROUND_ROUTE_HASHES: readonly string[] = ['#/round', '#/all'];   // #/all は従来の保存済みリンクを壊さないための別名
export function parseHash(hash: string): ViewerRoute { return ROUND_ROUTE_HASHES.includes(hash) ? 'round' : 'home'; }
```
### 変更理由
画面IDを現在ラウンド画面に合わせる（approach.md）。`#/all` を残すのは、QRや案内に載せた旧リンクを開いたときに「自分の試合」へ落ちて混乱しないため。その他の文字列（`#/ALL`・`#/all/`・`#all` 等）は従来どおり home。後方互換: `parseHash` の戻り値の `'all'` は `'round'` に変わる（呼び出し元は `render-app.ts`（型）・`handlers.ts`・`main.ts`・`routing.test.ts`・`render-app.browser.test.ts`・`handlers.*.test.ts`・`all-screens-theme.browser.test.ts`。Grep で確認。いずれも本変更で直す）。

## 変更対象2: `view-text.ts`

### before
- `VIEWER_MESSAGES` に `tabAll: '全コート'`・`viewAll: '全コートを見る →'`・`moveToCurrent: '現在ラウンドへ移動 ↑'`・`colRound: 'ラウンド'`・`colRest: '休憩'`・`allRegionLabel: '全コート一覧'`。型 `AutoScrollState`、関数 `decideAutoScroll`。`toLines`（非公開）。
### after
| キー（VIEWER_MESSAGES） | 変更 | 値 |
|---|---|---|
| `tabAll` → `tabRound` | 改名・値変更 | `'現在ラウンド'`（AC-001） |
| `viewAll` → `viewRound` | 改名・値変更 | `'現在ラウンドを見る →'`（AC-004） |
| `moveToCurrent`・`colRound`・`allRegionLabel` | 削除 | 行列表・領域スクロール専用 |
| `colRest` → `restPlayersLabel` | 改名 | `'休憩'`（値は同じ。休憩者行の見出し） |
| `restNone`・`vsText`・`court`・`open`・`restBadge`・`absentBadge`・`nowLabel` ほか | 変更なし | — |
| `roundNavLabel`（追加） | 追加 | `'ラウンドの切り替え'` |
| `previousRound`・`nextRound`（追加） | 追加 | `'前のラウンド'`・`'次のラウンド'`（`aria-label`。AC-011） |
| `previousRoundButton`・`nextRoundButton`（追加） | 追加 | `'← 前'`・`'次 →'`（見える文字） |
| `roundPositionLabel`（追加） | 追加 | `'ラウンド '`（隠し文字。末尾に空白1つ） |
| `backToCurrentRound`・`backToNextMatch`（追加） | 追加 | `'現在ラウンドに戻る'`・`'次の試合に戻る'`（AC-013・024） |
| `roundPlanTitle`（追加） | 追加 | `'ラウンドの予定'`（別のラウンドを見ているときのカードの題） |
| `notStartedNextRound`（追加） | 追加 | `'未開始（次のラウンド）'`（AC-012） |
| `courtUnused`（追加） | 追加 | `'—'`（試合の無いコート） |
- 関数: `decideAutoScroll`・`AutoScrollState` を削除。追加:
  - `describeRoundEntry(entry: ParticipantRound, messages = VIEWER_MESSAGES): { lines: MatchLines; badgeText: string | null }`（純粋）。`lines` は既存の `toLines`（ラウンド `R{n}`・開始時刻・試合ならコート・パートナー・相手）を使う（`toLines` は公開せず、この関数だけが外へ出す）。`badgeText` は `Rest` → `messages.restBadge`、`Absent` → `messages.absentBadge`、`Match` → null。
  - `formatRoundPosition(round: number, roundCount: number): string`（純粋）。`"{round} / {roundCount}"`。
- 既存の `describeNextMatch`・`describeFailure`・`footerTexts`・`slotText` は変更しない（`describeNextMatch` の戻りの `next`・カード `'next'` は、V-HOME の描画で使わなくなるが、判定の表現として残す。YAGNI で戻り値の形を変えない）。
### 変更理由
画面名の変更（AC-001・004）と、行列表専用の文言・自動スクロール判定の廃止。追加の文言はすべて新しい操作（前後・戻る）と空状態の表示用で、「今ここ」を含まない（試験 `values_always_neverContainImaKoko` が全値を走査する）。

## 変更対象3: `render-app.ts`

### before
- `tabs`: `tab('all', M.tabAll, '#/all')`。`contentScreen`: `isHome ? buildHome : buildAll`、`'selection' in view ? renderHome : renderAll`。`markScreenKind`（`root.dataset.view` に画面IDを記録・ローディング/失敗で削除。V-ALL の高さ指定用）。`RenderDeps` は `query・selection・route・pickerOpen・saveFailed・loadingSlow`。
### after
- `RenderDeps` に `readonly pinned: PinnedRounds` を追加（必須。型は `round-navigation.ts`）。
- `tabs`: `tab('round', M.tabRound, '#/round')`（`aria-selected` は `route === 'round'`）。
- `contentScreen`: 画面の種類で分岐する。
  - `route === 'home'`: `view = query.buildHome(snapshot, selected, deps.pinned.home)`、本文 `renderHome(view, { saveFailed })`。
  - `route === 'round'`: `view = query.buildRound(snapshot, deps.pinned.round)`、本文 `renderRound(view, selected)`。
  - ヘッダー・バナー・タブ・フッターは従来どおり（`view` は `HeaderInfo` として使う）。
- `markScreenKind` と、`catch` 内の `delete root.dataset['view']` を削除（`root.dataset.view` を使う画面が無くなる）。
- 他（`captureFocus`・`restoreFocus`・Stale バナー・設定エラー・ピッカー）は変更しない。
### 変更理由
タブ名・画面の分岐の変更。`data-view` は V-ALL の高さ指定のためだけに存在した（Grep で、CSS の `.app[data-view='all']`・`render-app.ts`・`render-app.browser.test.ts`・管理ページに使用が無いことを確認）ため、他に使う画面が無ければ廃止する方針（approach.md）に従い削除する。
### フォーカスの扱い
`restoreFocus` は `id` で復元する。ラウンド切替部品のボタンは固定の `id`（`round-nav-prev`・`round-nav-next`・`round-nav-back`）を持つので、ボタンを押した後の再描画で、押したボタンへフォーカスが戻る。端のボタンは `disabled` 属性を使わず `aria-disabled="true"` で無効を示す（D-N11）ため、端に着いたボタンでもフォーカスは外れない。

## 変更対象4: `render-home.ts`

### before（要点）
`resultCards` が、判定結果のカード（`next`＝`nextCard(lines)`、`now`、`rest`、`absent`、`finished`、`notInTable`）と、`next !== null` のときの `nextCard(next)` を返す。`viewAllLink` は `href="#/all"`・`M.viewAll`。
### after
- `resultCards` から、`kind === 'next'` の `nextCard` と、`next !== null` の `nextCard` を除く（「次の試合」の表示はラウンドカードに置き換わる）。`now`・`rest`・`absent`・`finished`・`notInTable` のカードは変更しない（AC-022）。
- 新設 `roundCardElement(card: HomeRoundCard): HTMLElement`:
  1. `{ lines, badgeText } = describeRoundEntry(card.entry)`。
  2. 題: `card.navigation.isBase` なら（`card.baseKind === 'NextMatch'` → `M.nextMatch`、`'CurrentRound'` → `M.nowLabel`）、そうでなければ `M.roundPlanTitle`。
  3. 戻るボタンの名前: `baseKind === 'NextMatch'` → `M.backToNextMatch`、`'CurrentRound'` → `M.backToCurrentRound`。
  4. `card(題, [...matchBody(lines), renderRoundNav(card.navigation, 戻るの名前)], { badge: badgeText があれば badge('rest', badgeText), className: 'round-card', data-round })`。`matchBody` は既存（休憩・欠席は `court === null` で先頭の1行だけ）。`badge('rest', …)` は休憩・欠席で共通の既存部品（D-080）。
- 本文の並び: 選択名 → 保存失敗の通知 → 判定結果のカード → **ラウンドカード**（`roundCard !== null` のとき） → この後の予定 → 「現在ラウンドを見る →」。試合表が無い・名前が試合表に無いときは `roundCard` が null なので出さない（AC-018）。
- `viewAllLink`: `href="#/round"`・`M.viewRound`（AC-004）。
- `card()` ヘルパーは、追加のクラス名と属性（`data-round`）を受けられるよう、オプションを足す（戻り値の型・既存の呼び出しは変えない）。
### 変更理由
UR-002・UR-037（REQ-C-004）。既存カードを変えずに、「次の試合」だけを置き換える。後方互換: `renderHome(view, options)` のシグネチャは不変。

## 新規追加1: `render-round.ts`（`renderRound`）

- シグネチャ: `renderRound(view: RoundView, selected: PlayerName | null): HTMLElement`（本文の要素。DOMへは挿入しない）。
- `view.overview === null`（試合表なし）→ `<div><p class="sub" role="status">試合表はまだ登録されていません</p></div>`（AC-006。切替部品・戻るは出さない）。
- それ以外: `view.navigation`・`view.overview` が非 null。次の構造を返す。
  ```
  <section class="round-view" data-round="{n}" data-current="{overview.isCurrent}" [aria-current="true"]>
    <h2 class="round-heading">[<span class="now-mark" aria-hidden="true">▶</span>]<span class="round-no">R{n}</span><span class="round-time">{開始時刻}</span>[<span class="badge rest">未開始（次のラウンド）</span>]</h2>
    {renderRoundNav(navigation, M.backToCurrentRound)}
    <ul class="round-courts"> 設定のコート数（A〜）ぶんの <li class="round-court" data-court="A"> … </li> </ul>
    <p class="round-rest"><span class="sub">休憩:</span> 休憩者（読点区切り）／ <span class="sub">休憩者なし</span></p>
  </section>
  ```
  - `▶` と `aria-current` と `data-current="true"` は、`overview.isCurrent` のとき（表示ラウンドが現在ラウンドのとき）だけ付ける（AC-009）。別のラウンドでは付けない。
  - 「未開始（次のラウンド）」のバッジは、`view.isNotStarted && navigation.displayRound === 1` のときだけ（AC-012）。
  - 各 `li`: コート記号のバッジ（`<span class="court-badge"><span class="visually-hidden">コート </span>A</span>`）と、`<span class="round-pairs">`（ペア1・`vs`・ペア2）。そのコートの試合が無いとき（`overview.matches` に無い）は、ペアの代わりに `<span class="sub">—</span>`（`M.courtUnused`）。コートは `CourtId.upTo(view.courtCount)` の順。
  - 名前の表示部品 `nameNode`・`nameList`・`pairNode`（旧 `render-all-table.ts` のもの）を、このファイルへ移して使う。選択名は `data-self="true"`・`.me`、OPEN は `.open`、休憩者は読点区切りで `.rest-names`（選択名の強調あり）。内容は旧実装と同じ。
  - ペアの区切り・文字列整形は従来どおり（`slotText`）。
- 責務: 受け取った `RoundView` を表示するだけ。表示ラウンド・移動先の判断は `navigation` の値をそのまま使い、描画側で再計算しない。
- テスト観点（実ブラウザ）: 現在ラウンドの印の有無（現在／別／未開始）、コート数分の行と「—」、OPEN・自分の名前・休憩者の表示、切替部品と戻るの出し分け、空状態、360px・320px で横スクロールが出ないこと（名前が最長20文字のペアを含む）、「今ここ」を含まないこと、名前にマークアップ文字列を含んでも要素にならないこと。

## 新規追加2: `render-round-nav.ts`（`renderRoundNav`）

- シグネチャ: `renderRoundNav(navigation: RoundNavigation, backLabel: string): HTMLElement`。V-ROUND と V-HOME のラウンドカードで共用する。
- 構造（delta-gui-design.md 2.3.1）:
  ```
  <div class="round-nav-block">
    <div class="round-nav" role="group" aria-label="ラウンドの切り替え">
      <button type="button" id="round-nav-prev" class="btn secondary round-nav-button" aria-label="前のラウンド" [aria-disabled="true" | data-action="show-round" data-round="{previous.round}" data-pin="{previous.pin ?? ''}"]>← 前</button>
      <output class="round-nav-position"><span class="visually-hidden">ラウンド </span>{formatRoundPosition(displayRound, roundCount)}</output>
      <button type="button" id="round-nav-next" class="btn secondary round-nav-button" aria-label="次のラウンド" […]>次 →</button>
    </div>
    [<button type="button" id="round-nav-back" class="btn secondary round-nav-back" data-action="show-round" data-round="{back.round}" data-pin="">{backLabel}</button>]   ← navigation.back があるときだけ
  </div>
  ```
  - `previous`／`next` が null のとき: `disabled` 属性は使わず `aria-disabled="true"` を付け、`data-action`・`data-round`・`data-pin` は付けない（クリックの委譲が `data-action` を持つ要素だけを扱うので、押下・Enter で何も起きない。フォーカスは受けられる）。見た目は CSS の `[aria-disabled='true']` で薄くする。
  - 「戻る」は `navigation.back !== null` のときだけ出す（AC-013・024）。
- 責務: 部品の組み立てだけ。移動先・無効の判断は `navigation` に従う。
- テスト観点: 先頭・途中・最後・ラウンド数1の有効／無効、`data-round`・`data-pin` の値（移動先が基準なら `data-pin` が空）、戻るの有無と名前、`aria-label`、ボタンの高さ48px以上と間隔8px以上、キーボードで押せる（`button`）こと、色が白テーマの基準を満たすこと。

## 削除: `render-all.ts`（`renderAll`）・`render-all-table.ts`（`renderAllTable`）

- before: V-ALL の行列表の描画（領域・見出し行・固定列・休憩列・現在ラウンドの行・「現在ラウンドへ移動 ↑」ボタン）。
- after: ファイルごと削除。呼び出し元は `render-app.ts` だけで、本変更で `renderRound` に置き換える。名前・OPEN の表示部品は `render-round.ts` へ移す。試験（`render-all.browser.test.ts`・`render-all-table.browser.test.ts`）も削除する。
- 変更理由: UR-034 の廃止（AC-003）。残すと使われないコードと試験が増える（YAGNI。ユーザー要望）。

## インターフェース影響サマリ（この分割の範囲）
| 変更 | 呼び出し元・使用箇所（Grep 結果） | 影響 |
|---|---|---|
| `ViewerRoute` の `'all'` → `'round'`、`parseHash('#/all')` の戻り | `render-app.ts`・`handlers.ts`・`main.ts`、試験6本 | 高（直す。delta-design-tests.md） |
| `RenderDeps.pinned`（追加・必須） | `main.ts`（`rerender`）、`render-app.browser.test.ts`（`depsOf`）、`all-screens-theme.browser.test.ts`（`viewerDeps`）、`handlers.browser.test.ts`（`drawTallAll`〔削除〕）、`handlers.integration.browser.test.ts`（`rerender`） | 高（型エラーになるため同時に直す） |
| `VIEWER_MESSAGES` のキー削除・改名 | `render-app.ts`（`tabAll`）・`render-home.ts`（`viewAll`）・`render-all*.ts`（削除）・`view-text.test.ts`・`handlers.ts` は不使用 | 高（直す） |
| `decideAutoScroll`・`AutoScrollState`・`scrollToCurrentRound` の削除 | `handlers.ts`・`view-text.test.ts`・`handlers.browser.test.ts` | 高（直す） |
| `renderAll`・`renderAllTable` の削除 | `render-app.ts`・試験2本（削除） | 高 |
| `renderHome` / `describeNextMatch` / `h` / `renderPickerSheet` / `renderStateScreen` | シグネチャ不変 | なし |
