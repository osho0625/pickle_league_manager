# 差分設計書: 自分の試合の前後切替の復活と「この後の予定」の範囲（変更WF 202612181031-viewer-my-match-nav）

> 構成: 単一ファイル。設計系共通スキルの差分（delta-user-requirements.md・delta-gui-design.md・delta-object-design.md・delta-ddd-modeling.md）を取り込んでいる。プロダクト仕様書の差分（delta-deliverable-spec.md）は作らない（deliverable-specs が無い。PENDING-056 既知）。プログラム構成の差分（delta-program-structure.md）は作らない（ファイルの追加・削除・移動が無い）。
> 対象はアプリのコード（`src/`・`tests/`・`mockups/`）。正式設計書（`.aide/` 配下）の更新内容は「更新が必要な設計資料」に記載し、反映は doc-sync が行う。

## 設計方針

1. **既存部品を再利用する**。自分の試合の前後切替は、ドロー表と同じ `renderRoundNav`（`render-round-nav.ts`）・`resolveRoundNavigation`・`settlePinnedRound`（`round-navigation.ts`）・`PinnedRounds.home`・クリックの委譲（`handlers.ts` の `show-round`）で作る。新しいファイル・型・イベントは作らない。
2. **基準ラウンドを 1 か所に定義する**。基準＝未開始は最初に出場するラウンド（出場が無ければラウンド 1）、開始後は現在ラウンド。定義は判定の結果（`NextMatchResult.base`）に置き、`ViewerHomeQuery` はそれを使う。「この後の予定」（`upcoming`）も同じ場所で基準より後に絞る（画面側で絞り直さない）。
3. **描画側で再計算しない**。表示ラウンド・前後・戻るの移動先は `HomeRoundCard.navigation` の値をそのまま `renderRoundNav` に渡す（ドロー表の `renderRound` と同じ作り）。
4. **固定表示は画面ごとに独立して持つ**。`PinnedRounds.home` と `PinnedRounds.round` は互いに影響しない。解除は、名前の変更（`pick-name`。既存の処理）・画面の切替（`hashchange`。既存の処理）・基準との一致／範囲外（`settlePins`）。ページの再読み込みは状態が初期化されるため解除になる。
5. **競合しやすいファイルの編集を最小にする**。`render-app.ts` は 1 行、`viewer.css` は 3 行、`handlers.ts`・`routing.ts`・`main.ts`・`round-navigation.ts`・`render-round-nav.ts`・`render-round.ts` は変更しない。`gui-design.md` の反映は delta-gui-design.md の章（2.2・2.3・2.3.1・3.2・3.3・5 章）に限る。
6. 運営ページ・DB・RPC・取得・端末内の選択名の保存・練習・ドロー表は変更しない（AC-030）。

## 修正対象の差分設計

### D1. `NextMatchResult`（`src/domain/query/next-match-result.ts`）
- **before**: 項目 `status`・`current`・`next`・`upcoming`。`upcoming` は「この後の予定。現在ラウンド以降を時刻順（未開始は全ラウンド）」。
- **after**: 項目に `base: ParticipantRound | null`（基準ラウンドの予定。NotInTable は null）を追加。`upcoming` は「基準ラウンドより後のラウンドを時刻順（基準を含めない）」。
- **変更理由**: 基準の二重定義を避け、予定の範囲を 1 か所で決める（delta-object-design.md 1）。
- **後方互換性**: 型に項目が増える（読み取り側は影響なし）。`upcoming` の意味が変わる（呼び出し元は D2・D5 に対応）。

### D2. `NextMatchFinder.find`（`src/domain/query/next-match-finder.ts`）
- **before**: NotInTable は `{status:'NotInTable', current:null, next:null, upcoming:[]}`。未開始は `{status:'Waiting', current:null, next:firstPlayAfter(0), upcoming:rangeFrom(1)}`。開始後は `upcoming = rangeFrom(現在ラウンド)`。
- **after**: NotInTable に `base:null` を加える。未開始は `next = firstPlayAfter(0)`、`base = next ?? roundOf(1)`、`upcoming = rangeFrom(base.round.value + 1)`。開始後は `current = roundOf(n)`、`base = current`、`upcoming = rangeFrom(n + 1)`。`status` の決め方は不変。
- **変更理由**: 要望「この後の予定には現在のラウンドは入れない」（AC-020〜AC-022）。`scheduleOf` との整合の不変条件を `find(...).upcoming == scheduleOf(...).slice(base.round.value)` に改める。
- **後方互換性**: `find` の戻り値の `upcoming` の中身が変わる。呼び出し元は D5（`view-text.ts` 経由の描画）・`ViewerHomeQuery` だけ（検索で確認済み）。

### D3. `ViewerHomeQuery`（`src/application/viewer/viewer-home-query.ts`）
- **before**: `HomeRoundCard { entry }`。`buildHome(snapshot, selected)`。`buildRoundCard` が `baseOfHome` の番号で `schedule` から `entry` を取る。`settlePins` は `home` を常に null。`baseOfHome(snapshot, result)` が基準を決める。
- **after**: 型 `RoundBaseKind = 'FirstMatch' | 'CurrentRound'` を追加し、`HomeRoundCard { baseKind, entry, navigation }` にする。`buildHome(snapshot, selected, pinnedRound = null)`。`buildRoundCard` は `result.base` から `resolveRoundNavigation({baseRound, pinnedRound, roundCount: schedule.length})` を求め、`entry = schedule[displayRound - 1]`、`baseKind = status==='Waiting' ? 'FirstMatch' : 'CurrentRound'`。`schedule` が空・`base` が null なら null。`settlePins` は `home` を `settlePinnedRound`（基準＝`find(...).base`）で整理（選択名なしは null）。`baseOfHome` は廃止。
- **変更理由**: delta-object-design.md 3 のとおり。
- **後方互換性**: `buildHome` の第 3 引数は省略可（既存の呼び出しは動く）。`HomeRoundCard` の項目が増える（読み取り側は `render-home.ts` のみ）。`settlePins` の戻り値の `home` が null 以外になりうる。

### D4. `renderHome`（`src/presentation/viewer/render-home.ts`）
- **before**: `roundCardElement` が `section.card.accent.round-card` に「R{n}　{時刻}」と、縦 3 行またはバッジだけを入れる。切替部品は呼ばない。
- **after**: 同じ要素の末尾に `renderRoundNav(roundCard.navigation, backLabel)` を加える。`backLabel` は `roundCard.baseKind === 'FirstMatch' ? M.homeBackToFirst : M.homeBackToCurrent`。`data-round` は `navigation.displayRound`（表示ラウンド）。題・バッジの題は持たない。選択名ボタン・状態の知らせ・この後の予定のカードの構成と順序は不変。
- **変更理由**: AC-001・AC-006。描画側で移動先を再計算しない。
- **後方互換性**: 描画の内部変更。`renderHome` のシグネチャは不変。

### D5. `view-text.ts`（`src/presentation/viewer/view-text.ts`）
- **before**: `VIEWER_MESSAGES.backToCurrentRound`（「現在ラウンドに戻る」。ドロー表が使用）。`NextMatchDescription.upcoming` の説明は現在ラウンド以降。
- **after**: `VIEWER_MESSAGES` に `homeBackToCurrent: '現在のラウンドに戻る'`・`homeBackToFirst: '最初の試合に戻る'` を追加（`backToCurrentRound` は変えない）。`describeNextMatch` のコードは変えない（`result.upcoming` をそのまま行にする）。`upcoming` の型コメントを「基準ラウンドより後」に改める。
- **変更理由**: 戻るボタンの文言を基準の種類で出し分ける（AC-006）。ドロー表の文言は変えない（AC-030）。
- **後方互換性**: キーの追加のみ。

### D6. `bodyOf`（`src/presentation/viewer/render-app.ts`）
- **before**: `const view = deps.query.buildHome(snapshot, selected);`
- **after**: `const view = deps.query.buildHome(snapshot, selected, deps.pinned.home);`（コメントの「自分の試合は固定表示を持たない」を直す）。
- **変更理由**: 自分の試合に固定表示を渡す（AC-008・AC-009）。
- **後方互換性**: `renderApp` のシグネチャは不変。

### D7. `viewer.css`（`src/presentation/styles/viewer.css`）
- **before**: `.round-nav-back { margin-top: 0; }` の後に `.card` の規則が続き、カード内の切替部品の上余白の規則は無い。
- **after**: `.round-nav-back` の規則の直後に `.round-card .round-nav-block { margin-top: 8px; }` を加える。ほかは変更しない。
- **変更理由**: 縦 3 行（またはバッジ）と切替部品の間に 8px の余白を取る。
- **後方互換性**: 追加のみ（ドロー表の `.round-view` 内には `.round-card` が無く影響しない）。

### D8. 設計確認用モック（`mockups/viewer-home.html`）
- **before**: ラウンドカードに切替部品が無い。「この後の予定」に基準ラウンドが含まれる例がある。
- **after**: カードの末尾に切替部品と戻るボタン（開始後・未開始・端の無効）の例を入れ、予定から基準ラウンドを除く。`mockups/style.css` は既に `.round-card .round-nav-block` を持つため変更しない。
- **変更理由**: 設計確認用の見た目を実装後の姿にそろえる（実行時には使われない）。

## 新規追加の設計
なし（新しいファイル・関数・型・イベントを作らない）。`RoundBaseKind`（型）と `NextMatchResult.base`（項目）の追加は、上の D1・D3 に含む。

## GUI差分
delta-gui-design.md のとおり（2.2・2.3・2.3.1・3.2・3.3・5 章）。レイアウトの要点: ラウンドカード（1 枚・題なし）の内側の末尾に「← 前／n / N／次 →」と、基準以外のときだけ戻るボタン。「この後の予定」は基準ラウンドより後だけ。

## 試験の設計（受入基準との対応）

| ID | 試験ファイル | 内容（AC） |
|---|---|---|
| T1 | tests/domain/query/next-match-finder.test.ts | `find` の `base`（Waiting は最初の出場／出場の手前が休憩／NotInTable は null）・`upcoming` が基準より後（開始後の出場・休憩・欠席・終了・最終ラウンドで空）。`upcoming == scheduleOf.slice(base.round.value)`。既存の `upcoming` の期待値を更新（AC-020〜AC-024・AC-027） |
| T2 | tests/application/viewer/viewer-home-query.test.ts | `buildHome` の `roundCard`（`baseKind`・`navigation`・固定なし／あり／基準と同じ固定／範囲外・`entry`）、固定表示があっても `result.upcoming` が不変（AC-025）、`settlePins` の home（基準と同じで解除・範囲外で丸め・選択名なしで null・変化なしで同じ参照・round の整理は不変）（AC-002〜AC-010・AC-011） |
| T3 | tests/presentation/viewer/view-text.test.ts | 新しい文言 2 件の値、`describeNextMatch` の `upcoming` が基準より後の入力から行を作ること（AC-006・AC-023） |
| T4 | tests/presentation/viewer/render-home.browser.test.ts | カード末尾に切替部品（`#round-nav-prev`・`#round-nav-next`・位置「n / N」・隠し文字「ラウンド 」）、題なし・カード 1 枚、端の `aria-disabled`、戻るボタンの出方と文言（開始後／未開始）、名前未選択・名前なし・試合表なしで出ないこと、休憩・欠席のカードにも出ること、「この後の予定」に基準ラウンドが無いこと・0 件でカードなし・休憩／欠席バッジ（AC-001〜AC-007・AC-012・AC-020〜AC-024）。既存の「切替部品を持たない」試験を反転 |
| T5 | tests/presentation/viewer/render-app.browser.test.ts | `pinned.home` を渡すと別のラウンドを表示し戻るボタンが出ること、2 画面の切替・ドロー表の描画は不変（AC-008・AC-030） |
| T6 | tests/presentation/viewer/handlers.browser.test.ts | `#/` で `show-round` が `pinned.home` だけを更新し `round` は不変、`#/round` では逆（独立）、`pick-name` 成功で home 解除、`hashchange` で両方解除、`refresh` で基準と同じ home 固定を解除（AC-010・AC-011）。既存の「home は更新されない」前提の試験を更新 |
| T7 | tests/presentation/viewer/handlers.integration.browser.test.ts | 追従と固定の保持（AC-008・AC-009）。名前選択のあとの自分の試合が固定表示を持たない前提の検査を、固定表示を持つ前提（名前の変更で解除）に改める。試験用 Supabase を要する統合試験で、T6 の観点と同じ内容を実サービスで確かめる |
| T8 | tests/presentation/all-screens-theme.browser.test.ts | 自分の試合の画面に切替部品が含まれる状態で、360px・320px の横スクロールが無いこと、コントラスト・タップ領域（AC-015・AC-032・AC-033）。既存の配色の組は不変のため `contrast.test.ts` は変更しない |

## インターフェース影響サマリ

シグネチャ・型の変更と、全呼び出し元（検索で確認。変更要件のスコープ外のファイルを含む）:

| 変更 | 呼び出し元・参照元 | 対応 |
|---|---|---|
| `NextMatchResult` に `base` を追加、`upcoming` の意味の変更 | src: `next-match-finder.ts`（生成）、`view-text.ts`（`describeNextMatch` が `upcoming` を読む）、`viewer-home-query.ts`（`result` を読む）。tests: `next-match-finder.test.ts`（NotInTable の期待値 2 か所に `base: null` を追加）、`view-text.test.ts`・`viewer-home-query.test.ts`・`render-home.browser.test.ts` | D1・D2・D3・D5。試験は T1〜T4 |
| `NextMatchFinder.find` の戻り値（`upcoming`・`base`） | src: `viewer-home-query.ts`（`buildHome`・`settlePins`）のみ。ほかのモジュールは `find` を呼ばない | D3 |
| `HomeRoundCard`（`baseKind`・`navigation` を追加）・`RoundBaseKind` の追加 | src: `viewer-home-query.ts`・`render-home.ts`。tests: `viewer-home-query.test.ts`・`render-home.browser.test.ts`・`render-app.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts`（`roundCard` を参照） | D3・D4。試験は T2・T4・T5・T7・T8 |
| `ViewerHomeQuery.buildHome` の第 3 引数（省略可）の追加 | src: `render-app.ts`（`bodyOf`）のみ。tests: `viewer-home-query.test.ts`・`render-home.browser.test.ts` | D6。省略すると従来と同じ |
| `ViewerHomeQuery.settlePins` の `home` の結果（シグネチャ不変） | src: `handlers.ts`（`settlePins` を呼ぶ。変更なし）。tests: `viewer-home-query.test.ts`・`handlers.browser.test.ts` | T2・T6 |
| `ViewerHomeQuery.baseOfHome`（非公開）の廃止 | src・tests に外部参照なし（検索で確認） | D3 |
| `VIEWER_MESSAGES` にキー 2 件を追加 | src: `render-home.ts`。tests: `view-text.test.ts` | D5・T3 |
| `renderRoundNav` の呼び出し元が `render-home.ts` に増える（関数は不変） | src: `render-round.ts`（引き続き使用）。tests: `render-round-nav.browser.test.ts`・`render-round.browser.test.ts`（変更なし） | 関数は変更なし |
| 変更なし（影響の確認のみ） | `handlers.ts`（`showRound`・`pick-name`・`hashchange`・`refresh`）、`routing.ts`、`main.ts`、`round-navigation.ts`、`render-round-nav.ts`、`render-round.ts`、`render-view-switch.ts`、練習系ファイル、運営ページ・DB・RPC | 差分設計の対象外 |

後方互換性: 公開 API ではなく閲覧ページ内の型・関数の変更で、外部へ公開した契約は無い。URL（`#/`・`#/round`・`#/all`）は変えない。

## 更新が必要な設計資料

| 設計書 | 箇所 | 更新の目的 |
|---|---|---|
| `.aide/specs/pickleball-match-viewer/user-requirements.md` | UR-002・UR-037・UR-038 と、要望の背景の表の該当行 | delta-user-requirements.md のとおり（自分の試合に前後切替を戻す・予定は基準より後） |
| `.aide/specs/pickleball-match-viewer/usecases/usecase-UC-001.md`・`usecase-UC-005.md`・`usecase-list.md`（UC-001 の行） | UC-001 の代替フロー（前後切替）・UC-017/018 の追従の記述 | 自分の試合に前後切替があり、固定表示を持つ旨を反映 |
| `.aide/specs/pickleball-match-viewer/gui-design.md` | 2.2・2.3・2.3.1・3.2・3.3・5 章 | delta-gui-design.md のとおり |
| `.aide/specs/pickleball-match-viewer/object-design-shared-logic-domain.md` | `NextMatchResult`（項目 `base`・`upcoming`）・`NextMatchFinder.find` の判定表・`scheduleOf` との整合の不変条件 | delta-object-design.md の 1・2 |
| `.aide/specs/pickleball-match-viewer/object-design-viewer-page-application.md` | `ViewerHomeQuery`（役割・`buildHome`・`HomeRoundCard`・`RoundBaseKind`・`settlePins`・基準ラウンドの決め方・テスト観点） | delta-object-design.md の 3 |
| `.aide/specs/pickleball-match-viewer/function-spec-viewer-page.md` | `renderHome`・`describeNextMatch`・`renderApp`（`bodyOf`）・`renderRoundNav` の使用元・`bindHandlers`（固定表示の記述） | 関数の仕様を実装後の姿にそろえる |
| `.aide/specs/pickleball-match-viewer/ubiquitous-language.md` | 基準ラウンド・固定表示・次の試合・休憩（判定結果）、（追加）この後の予定・基準の種類 | delta-ddd-modeling.md のとおり |
| `.aide/specs/pickleball-match-viewer/program-structure.md` | `render-home.ts`・`render-round-nav.ts`・`viewer-home-query.ts`・`next-match-finder.ts` の責務の記述 | ファイル構成は変えず、責務の文言だけ更新 |

> 差分設計 QA 時点では、上記の正式設計書が本差分設計を未反映であることは問題としない（反映は実装後に doc-sync が行う）。
