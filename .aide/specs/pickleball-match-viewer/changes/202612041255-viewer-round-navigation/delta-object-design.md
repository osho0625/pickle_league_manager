## オブジェクト設計 差分

> 作成: `object-design (aide-powers skill)` の差分設計プロセス（mode: delta）に従い、object-designer-prompt.md の delta モードの手順をフェーズスキル実行者が代行した（サブエージェント起動不可）。入力: 既存の object-design-viewer-page-application.md（138行）・function-spec-viewer-page.md（129行）・object-design-shared-logic-domain.md（341行）・program-design-index.md（117行）を全行読了。既存設計書は変更しない（Step12 の doc-sync が反映する）。
> 表示側の関数（presentation 層）の before→after の詳細は delta-design-round-screen.md・delta-design-handlers.md にある。本書は、クラス・関数の「型・責務・公開メソッド・テスト観点」の一覧と、既存設計書のどの記述がどう変わるかをまとめる。

### 影響を受けるレイヤー
- ドメイン層（shared-logic）: `NextMatchFinder` に問い合わせ `scheduleOf` を追加（追加のみ。`find`・`NextMatchResult`・`ParticipantRound` は不変）
- アプリケーション層（viewer-page）: `ViewerHomeQuery` の変更（`buildAll`・`AllView` の廃止、`buildRound`・`settlePins` の追加、`buildHome` の拡張）。関数部分として `round-navigation.ts`（`resolveRoundNavigation`・`settlePinnedRound`）を追加
- プレゼンテーション層（viewer-page。関数仕様書）: 関数の追加・廃止・変更（下記）
- インフラ層（viewer・shared・admin）: 変更なし（ポート・実装とも不変）。admin-page 全体・`RoundOverview`・`RoundOverviewBuilder`・`EventSnapshot`・`ParticipantSelection`・`ViewerSyncService` も不変

### 差分一覧

#### ドメイン層（shared-logic。object-design-shared-logic-domain.md）
| 変更種別 | 対象 | before | after | 理由 |
|---|---|---|---|---|
| メソッド追加 | `NextMatchFinder.scheduleOf` | なし | `scheduleOf(snapshot: EventSnapshot, name: PlayerName): ParticipantRound[]` | 現在より前の自分のラウンドは `find` の戻り値（`upcoming` は現在ラウンド以降だけ）に含まれず、前のラウンドへ戻れない。既存の `find` を変えず、メソッドを追加して OCP を保つ |
| 設計メモ追記 | `NextMatchFinder` の記述 | `find` のみ | 「判定規則」の表の後ろに `scheduleOf` の規則を追記 | 同上 |

#### アプリケーション層（viewer-page。object-design-viewer-page-application.md）
| 変更種別 | 対象 | before | after | 理由 |
|---|---|---|---|---|
| 型の削除 | `AllView` | `interface AllView extends HeaderInfo { rounds: readonly RoundOverview[]; courtCount: number }` | 削除 | 全ラウンドを返す形は不要（UR-034 の廃止） |
| メソッドの削除 | `ViewerHomeQuery.buildAll` | `buildAll(snapshot): AllView` | 削除 | 同上。運営ページは `RoundOverviewBuilder.build` を直接使っており、`buildAll` を使わない（Grep で確認） |
| 型の追加 | `RoundView` | なし | `interface RoundView extends HeaderInfo { roundCount; courtCount; isNotStarted; overview: RoundOverview \| null; navigation: RoundNavigation \| null }` | 現在ラウンド画面の表示データ |
| メソッドの追加 | `ViewerHomeQuery.buildRound` | なし | `buildRound(snapshot: EventSnapshot, pinnedRound: number \| null = null): RoundView` | 表示ラウンド1つ分の表示データ。`RoundOverviewBuilder.buildRound` を呼ぶ（運営と共用。変えない） |
| メソッドの追加 | `ViewerHomeQuery.settlePins` | なし | `settlePins(snapshot: EventSnapshot, selected: PlayerName \| null, pinned: PinnedRounds): PinnedRounds` | 固定表示が基準と同じになったとき・範囲外になったときに解除する（追従に戻す） |
| シグネチャ拡張 | `ViewerHomeQuery.buildHome` | `buildHome(snapshot, selected): HomeView` | `buildHome(snapshot, selected, pinnedRound: number \| null = null): HomeView`（引数の追加。既定値で既存の呼び出しはそのまま動く） | 自分のラウンドの前後切替（AC-019） |
| 型の拡張（追加のみ） | `HomeSelection`（`Selected`） | `{ kind: 'Selected'; name; result: NextMatchResult }` | `{ kind: 'Selected'; name; result; roundCard: HomeRoundCard \| null }` | 既存のフィールドは変えない。`roundCard` は名前が試合表に無いとき null |
| 型の追加 | `HomeRoundCard`・`RoundBaseKind` | なし | `HomeRoundCard { baseKind: RoundBaseKind; entry: ParticipantRound; navigation: RoundNavigation }`、`RoundBaseKind = 'NextMatch' \| 'CurrentRound'` | 戻るボタンの名前（次の試合に戻る／現在ラウンドに戻る。AC-024）と、表示するラウンドの予定 |
| 関数の追加（新ファイル） | `resolveRoundNavigation`・`settlePinnedRound`・型 `RoundNavigation`・`RoundMove`・`PinnedRounds` | なし | `src/application/viewer/round-navigation.ts` | 現在ラウンド画面と自分の試合で同じ操作体系を1か所で保つ（D-N03） |
| クラス不変 | `ViewerSyncService`・`ParticipantSelection`・ポート | — | 変更なし | 取得・同期・選択名の保持は変えない |

#### プレゼンテーション層（viewer-page。function-spec-viewer-page.md）
関数一覧は 18件 → 20件（廃止4・追加6。presentation は 18件のまま〔廃止4・追加4〕で、アプリケーション層の関数が2件増える）。詳細は delta-design-round-screen.md・delta-design-handlers.md。
| 変更種別 | 対象 | before | after | 理由 |
|---|---|---|---|---|
| 廃止 | `decideAutoScroll`（#7） | V-ALL の自動スクロールの要否を決める純粋関数 | 削除（`AutoScrollState` も削除） | 自動スクロールの廃止 |
| 廃止 | `renderAll`（#11）・`renderAllTable`（#18） | 行列表の描画 | 削除（`render-all.ts`・`render-all-table.ts` を削除） | UR-034 の廃止 |
| 廃止 | `scrollToCurrentRound`（#17） | 領域を現在ラウンドの行までスクロール | 削除 | 領域内スクロールの廃止 |
| 追加 | `renderRound` | なし | V-ROUND（現在ラウンド画面）を描く | UR-001・037 |
| 追加 | `renderRoundNav` | なし | ← →・現在位置・戻るボタンの部品。V-ROUND と V-HOME で共用 | 同じ操作体系（確認結果4） |
| 追加 | `describeRoundEntry` | なし | `ParticipantRound` を表示用文字列（`MatchLines`＋バッジ種別）にする純粋関数 | 前後のラウンド（休憩・欠席を含む）の表示（AC-019） |
| 追加 | `formatRoundPosition` | なし | 現在位置の文字列（`3 / 14`）を作る純粋関数 | 同上 |
| 変更 | `parseHash`（#2） | `'home' \| 'all'`。`#/all` のみ all | `'home' \| 'round'`。`#/round` と `#/all` を round | 画面IDの改名と、従来リンクの別名維持 |
| 変更 | `renderApp`（#9）・`renderHome`（#10）・`bindHandlers`（#16）・`main`（#1） | 行列表・自動スクロール前提 | ラウンド切替前提（`RenderDeps`・`ViewerUiState` の形も変わる） | delta-design-handlers.md |
| 文言 | `VIEWER_MESSAGES` | `tabAll`・`viewAll`・`moveToCurrent`・`colRound`・`colRest`・`allRegionLabel` ほか | 削除・改名・追加（delta-design-round-screen.md 変更対象4） | 画面名の変更ほか |

## 追加・変更するクラス・関数の定義

### `NextMatchFinder.scheduleOf`（ドメイン層。追加）

- 役割（具体）: 入力 = `EventSnapshot`・`PlayerName`。出力 = その名前の、ラウンド1〜最終ラウンドの予定を、ラウンド順に並べた `ParticipantRound[]`。責務外 = 現在ラウンドに基づく判定（`find`）・基準ラウンドの決定（`ViewerHomeQuery`）・表示文字列（presentation）。
- 規則: 試合表が無い、または名前がどの枠にも無い（`!table.appears(name)`）→ 空配列。それ以外は、ラウンド1〜`roundCount` について、そのラウンドの出場者に名前があれば `Match`（コート・パートナー・相手。OPEN に割り当てられた名前も出場者）、無くて `roster.isAbsentAt(name, round)` が真なら `Absent`、それ以外は `Rest`。1ラウンド分の組み立ては既存の private メソッド `participantRound` を使う（`find` と同じ判定。`find` のコードは変えない）。
- 事後条件: 戻り値の長さは `roundCount`（空配列のときは 0）。i 番目の要素の `round.value` は i+1。**`find` との整合の不変条件**: `find(...).status !== 'NotInTable'` のとき、現在ラウンド n（1以上）では `find(...).upcoming` は `scheduleOf(...).slice(n - 1)` と等しく、未開始（n=0）では全体と等しい。この不変条件を試験で確かめる。
- 計算量: ラウンド数（最大30）×その日のコート数（最大6）。毎回の描画（同期ごと）で呼んでも問題ない大きさ。
- テスト観点: 標準の試合表（3ラウンド×2コート・OPEN あり）の全員、休憩のラウンド（Rest）、欠席開始以降（Absent。開始より前の休憩は Rest のまま）、OPEN に割り当てられた休憩者（Match）、試合表のどこにも名前が無い人（空）、試合表なし（空）、`find` との整合の不変条件（現在ラウンド 0〜最終の各値で）、`find` の既存の試験が変わらず通ること。

### `round-navigation.ts`（アプリケーション層の関数部分。新規ファイル `src/application/viewer/round-navigation.ts`）

型:
```ts
/** 前後ボタン・戻るボタン1つの動作。 */
export interface RoundMove {
  /** 押したあとに表示するラウンド（1〜ラウンド数）。 */
  readonly round: number;
  /** 押したあとに固定表示として覚える値。移動先が基準ラウンドのときは null（固定を解除して追従に戻す）。 */
  readonly pin: number | null;
}
/** 表示ラウンドと、操作の移動先。 */
export interface RoundNavigation {
  readonly displayRound: number;
  readonly baseRound: number;
  readonly roundCount: number;
  /** 表示ラウンドが基準ラウンドか。 */
  readonly isBase: boolean;
  /** ← の移動先。表示ラウンドが先頭（ラウンド1）なら null。 */
  readonly previous: RoundMove | null;
  /** → の移動先。表示ラウンドが最後なら null。 */
  readonly next: RoundMove | null;
  /** 基準へ戻る操作。基準を表示しているときは null。 */
  readonly back: RoundMove | null;
}
/** 画面ごとの固定表示（null は固定なし）。キーは画面ID（`ViewerRoute`）と同じ。 */
export interface PinnedRounds {
  readonly home: number | null;
  readonly round: number | null;
}
export const NO_PINNED_ROUNDS: PinnedRounds; // { home: null, round: null }
```

| 関数 | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `resolveRoundNavigation` | `(input: { baseRound: number; pinnedRound: number \| null; roundCount: number })` | `RoundNavigation` | ①`base`＝`baseRound` を 1〜`roundCount` に丸める。②`pinned`＝`pinnedRound` を同じ範囲に丸める（null はそのまま）。③`displayRound`＝`pinned ?? base`、`isBase`＝`displayRound === base`。④`moveTo(r)`＝`{ round: r, pin: r === base ? null : r }`。⑤`previous`＝`displayRound > 1` なら `moveTo(displayRound-1)`、`next`＝`displayRound < roundCount` なら `moveTo(displayRound+1)`、`back`＝`isBase` なら null、そうでなければ `{ round: base, pin: null }` | なし（純粋） | `RangeError`（`roundCount` が1以上の整数でない、`baseRound`・`pinnedRound` が整数でない）。試合表なし（`roundCount=0`）は呼び出し側で除く |
| `settlePinnedRound` | `(input: { baseRound: number \| null; pinnedRound: number \| null; roundCount: number })` | `number \| null` | 固定表示を「持ち越してよい値」にする。`pinnedRound` が null・整数でない、`baseRound` が null（表示できる基準が無い）、`roundCount < 1` のときは null。そうでなければ `pinnedRound` を 1〜`roundCount` に丸め、基準（同じく丸めた値）と同じなら null、違えば丸めた値 | なし（純粋） | なし（不正な入力は null で返す。画面の状態は壊れてよい入力を受けるため） |

- 役割（具体）: 入力 = 基準ラウンド・固定表示・ラウンド数。出力 = 表示ラウンドと各ボタンの動作。責務外 = 基準ラウンドの決め方（画面ごとに異なる。`ViewerHomeQuery`）・DOM・ボタンの文言（presentation）・状態の保持（`ViewerUiState`）。
- 不変条件: `isBase` ⇔ `back === null`。`previous?.round === displayRound - 1`、`next?.round === displayRound + 1`。`displayRound` が 1 のとき `previous === null`、`roundCount` のとき `next === null`。`pin` は null か基準以外のラウンド（`pin === round`）。
- 設計時の考慮事項: (1) 仕様拡張: 別の画面（過去イベント閲覧など）にも同じ操作体系を足すときは、基準ラウンドを渡して呼ぶだけでよい。(2) GoF: 判断が1つの純粋関数で、クラス階層の利点が無いためクラスにしない（delta-ddd-modeling.md 変更1）。
- テスト観点（DOM なし）: 固定なし（基準を表示）／固定あり（基準以外）／固定＝基準（基準扱い）／範囲外の固定・基準（端に丸める）／ラウンド1・最終ラウンド（端の移動先が null）／ラウンド数1（前後とも null）／`pin` の値（移動先が基準なら null、そうでなければその値）／`roundCount` 0 などの不正入力の `RangeError`／`settlePinnedRound` の各ケース。

### `ViewerHomeQuery`（アプリケーション層。変更）

- 役割（具体・追記）: 入力 = `EventSnapshot`・選択名・固定表示。出力 = 画面ごとの表示用データ（`HomeView`〔自分の試合。前後切替のカードを含む〕・`RoundView`〔現在ラウンド画面〕・`PickerView`）と、整理した固定表示（`settlePins`）。責務外（不変）= 取得・同期・保存・日本語の整形。
- コンストラクタ引数は不変（`finder: NextMatchFinder`、`overviewBuilder: RoundOverviewBuilder`）。
- 基準ラウンドの決め方（画面ごと）:
  - 現在ラウンド画面: `roundCount >= 1` のとき `max(現在ラウンド, 1)`（未開始＝ラウンド1。最終ラウンドが現在ラウンドなら最終ラウンド＝AC-017）。`roundCount = 0`（試合表なし）は基準なし。
  - 自分の試合: `find(...)` が `NotInTable` なら基準なし（`roundCard` は null）。それ以外は、`result.next` があればそのラウンド（`baseKind: 'NextMatch'`）、無ければ `max(現在ラウンド, 1)`（`baseKind: 'CurrentRound'`。AC-021）。

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `buildHome`（変更） | `(snapshot, selected: PlayerName \| null, pinnedRound: number \| null = null)` | `HomeView` | 従来の `NoSelection`／`Selected`（`result`）に加え、`Selected` で `NotInTable` でなければ、`finder.scheduleOf` の結果から表示ラウンドの予定を選び、`roundCard`（`baseKind`・`entry`・`navigation`）を返す。`NotInTable`（試合表なしを含む）は `roundCard: null` | なし | なし |
| `buildRound`（新設） | `(snapshot, pinnedRound: number \| null = null)` | `RoundView` | ヘッダー情報＋`roundCount`・`courtCount`（イベント設定のコート数）・`isNotStarted`。試合表があれば `navigation`（基準＝上記）と、表示ラウンドの `overview`（`overviewBuilder.buildRound`）。試合表が無ければ `overview`・`navigation` は null | なし | なし |
| `settlePins`（新設） | `(snapshot, selected, pinned: PinnedRounds)` | `PinnedRounds` | `round` は現在ラウンド画面の基準、`home` は自分の試合の基準で `settlePinnedRound` を適用する。変化が無ければ入力と同じオブジェクトを返す（参照が同じなら再描画の判定に使える） | なし | なし |
| `baseOfRound`・`baseOfHome`（新設・非公開） | `(snapshot)`／`(snapshot, result)` | `number \| null`／`{ round; kind } \| null` | 基準のラウンドの決め方を1か所ずつ持つ。`buildHome`・`buildRound`・`settlePins` が共用する（描画と固定表示の整理で基準がずれない） | なし | なし |
| `buildAll`・`AllView`（削除） | — | — | — | — | — |
| `buildPicker`（不変） | — | — | — | — | — |

- 責務・SOLID: S＝表示データの組み立て（取得・保存を持たない。不変）。O＝画面の追加を `build*` の追加で行う（既存の `buildHome` は引数の追加のみ）。D＝`NextMatchFinder`・`RoundOverviewBuilder` はコンストラクタで受け取る（不変）。I＝ポートの追加なし。テスタビリティ＝純粋（同じ入力に同じ出力）で、実データ（実クラスで組み立てた試合表）で試験できる。ダミー不要。
- テスト観点: `buildRound`（未開始＝ラウンド1・進行中・最終・固定なし／あり／基準と同じ固定・試合表なし・コート数＝設定値・`isCurrent` は現在ラウンドを表示しているときだけ true）、`buildHome` の `roundCard`（次の試合あり／なし〔Finished・最終ラウンドの Playing〕・休憩の移動先〔Rest〕・欠席の移動先〔Absent〕・NotInTable・試合表なし・名前未選択は `NoSelection`）、`settlePins`（固定＝基準で解除・範囲外で丸め・選択なしで home は null・変化なしで同じ参照）、`buildHome` の既存の試験が変わらず通ること（引数の追加は既定値）。

## 品質基準チェック（delta）
| 基準 | 結果 |
|---|---|
| S（単一責任） | `scheduleOf`＝自分の予定の列挙。`resolveRoundNavigation`＝表示ラウンドと移動先の判断。`ViewerHomeQuery`＝画面ごとの組み立て。いずれも既存クラスに別アクターの要求を足していない |
| O（開放閉鎖） | 追加は新メソッド・新関数・新ファイルで行い、`find`・`RoundOverviewBuilder`・`ViewerSyncService` は変えない。削除は `buildAll`・`AllView` のみ |
| L・I | 継承・ポートの変更なし |
| D | 新しい具象依存なし（ドメイン層の問い合わせ・既存サービスをコンストラクタで受ける形を維持） |
| テスタビリティ | `scheduleOf`・`resolveRoundNavigation`・`settlePinnedRound`・`ViewerHomeQuery` はすべて純粋で、DOM・時刻・乱数・通信に触れない。モック・ダミー不要 |
| ユビキタス言語 | delta-ddd-modeling.md 変更4の用語と一致 |
| 役割定義→publicメソッド導出 | 上記の役割（入力・出力）に対応する受信経路（引数）と生成経路（戻り値）がそろい、責務外の処理は含めていない（セルフチェック済み） |
| 外部連携 | なし（技術調査は不要） |

## 既存設計書の記述の読み替え（全文検索で照合した結果）

### object-design-viewer-page-application.md（138行）
| 箇所 | before | after |
|---|---|---|
| クラス一覧の `ViewerHomeQuery` の責務 | スナップショットと選択名から、自分の試合・全コート・名前選択の表示用データを組み立てる | スナップショットと選択名・固定表示から、自分の試合（ラウンドカードを含む）・現在ラウンド（1ラウンド分）・名前選択の表示用データを組み立て、固定表示を整理する |
| `ViewerHomeQuery` 「役割（具体）」の出力 | 画面ごとの表示用データ（下記3種） | 画面ごとの表示用データ（`HomeView`・`RoundView`・`PickerView` の3種）と、整理した固定表示 |
| メソッド表 `buildAll` の行 | `buildAll(snapshot): AllView`（ヘッダー情報＋`rounds`＋`courtCount`） | 削除。`buildRound`・`settlePins` の行を追加（delta-design-navigation-logic.md） |
| メソッド表 `buildHome` の行 | `(snapshot, selected)` | `(snapshot, selected, pinnedRound = null)`。選択済みの結果に `roundCard` を追加 |
| メソッド表の下の注記 | `HomeView`・`AllView`・`PickerView` は読み取り専用の値 | `HomeView`・`RoundView`・`PickerView` は読み取り専用の値。`round-navigation.ts`（関数。function-spec-viewer-page.md）を使う |
| 「品質基準チェック」O | 表示ビューの追加は `ViewerHomeQuery` のメソッド追加（既存メソッドは不変） | 同じ（`buildAll` の廃止は、画面の廃止による削除。`buildHome` は引数の追加のみ） |

### function-spec-viewer-page.md（129行）
| 箇所 | before | after |
|---|---|---|
| 概要「採用プラットフォーム規定構成」 | ハッシュルーティング（`#/`・`#/all`） | ハッシュルーティング（`#/`・`#/round`。`#/all` は別名） |
| 概要「方針」の純粋関数の列挙 | `parseHash`・`describeFailure`・`footerTexts`・`slotText`・`decideAutoScroll` | `parseHash`・`describeFailure`・`footerTexts`・`slotText`・`describeRoundEntry`・`formatRoundPosition`（アプリケーション層の `resolveRoundNavigation`・`settlePinnedRound` も同じ純粋関数） |
| 関数一覧（18件） | #7 `decideAutoScroll`、#11 `renderAll`、#17 `scrollToCurrentRound`、#18 `renderAllTable` | 削除。追加: `renderRound`・`renderRoundNav`・`describeRoundEntry`・`formatRoundPosition`（プレゼンテーション層）、`resolveRoundNavigation`・`settlePinnedRound`（アプリケーション層。見出し「アプリケーション層の関数」を設けて分ける）。件数 18 → 20 |
| #2 `parseHash` | `'home' \| 'all'`。`#/all` のみ all | `'home' \| 'round'`。`#/round`・`#/all` を round |
| #9 `renderApp` | `deps: { query; selection; route: 'home'\|'all'; pickerOpen }` | `route: 'home'\|'round'`、`pinned` を追加。V-ALL で `root.dataset.view` を設定する記述（設計同期 #9 ③）を削除 |
| #10〜15 の表の `renderAll` の行 | `renderAllTable` を使う・移動ボタンを付ける | 削除（`renderRound` の仕様を新規の節として追加） |
| #16 `bindHandlers` | 名前を選ぶ・変更・再読み込み・タブ・スクロール・Escape、手動スクロール検知、領域のスクロール位置 | 名前を選ぶ・変更・再読み込み・ラウンド切替（`show-round`）・タブ切替（固定表示の解除）・Escape。スクロール系は削除 |
| 設計同期 #3 `ViewerUiState` | `pickerOpen`・`saveFailed`・`loadingSlow`・`userScrolled`・`firstRender`・`lastCurrentRound`（＋#9 で `allScroll`） | `pickerOpen`・`saveFailed`・`loadingSlow`・`pinned` |
| 設計同期 #9 ①〜④（行列表・`AllView.courtCount`・`allScroll`・`root.dataset.view`・`moveToCurrent` などの記述） | 現行の記述 | 「変更WF 202612041255 で廃止」の履歴注記を足す（経緯の表であるため、記述自体は消さずに注記で示す。doc-sync が判断） |
| 「外部連携の技術的実装情報」 | 変更なし | 変更なし |

### object-design-shared-logic-domain.md（341行）
| 箇所 | before | after |
|---|---|---|
| `NextMatchFinder` のメソッド表 | `find` のみ | `scheduleOf`（`(snapshot, name): ParticipantRound[]`。試合表なし・名前なしは空。ラウンド1〜最終の予定。`find` と同じ判定）を追加 |
| 「判定規則」の表の後 | （無し） | `scheduleOf` の規則と `find` との整合の不変条件を追記 |
| 「実装WFでの設計同期」の表 | #16 まで | #17 を追加（変更WF 202612041255：`scheduleOf` の追加） |

### program-design-index.md（117行）
| 箇所 | before | after |
|---|---|---|
| クラス一覧 `ViewerHomeQuery` の役割（1行） | 表示用データの組み立て（純粋） | 表示用データの組み立てと固定表示の整理（純粋） |
| `NextMatchFinder` の役割 | 次の試合・休憩の判定 | 次の試合・休憩の判定と、自分の全ラウンドの予定 |
| 「設計方針サマリ」の「変更WFの反映」行 | 202612021415 の反映 | 行を追加（変更WF 202612041255：ラウンド切替・`round-navigation.ts`・`scheduleOf`）。クラス数・設計モデルの確定は変更なし |
