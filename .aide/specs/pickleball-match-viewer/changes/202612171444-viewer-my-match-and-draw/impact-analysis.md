# 影響範囲分析（更新版。差分設計 QA APPROVED 後の再精査）

> Phase 1 版を、差分設計（delta-design.md と分割ファイル 6 件）の内容をもとに更新した。シグネチャ変更は検索（`Select-String`）で全呼び出し元を確認した。

## 変更種別
両方（追加: 2 画面の切替部品。変更: 自分の試合の画面構成・基準ラウンド・文言・縦並び表示・ラウンド切替部品の置き場所）

## アクター視点の影響

### 影響を受けるユースケース
- UC-001: 自分の名前を選んで、次の試合・休憩を確認したい — 基準ラウンド 1 枚のカード（縦 3 行）に変わる。前後ラウンドの切替（AF-5）は「ドロー表」側へ移る
- UC-002: 前回選んだ名前のまま開いて確認したい — 初期表示が基準ラウンド 1 枚のカードになる
- UC-003: 選んだ名前をやめて選び直したい — 選択名のボタン文言が「{名前} さんの試合を表示中」に変わる（動作は同じ）
- UC-004: 名前が試合表に無いとき欠席・未登録と分かりたい — 表示内容は不変
- UC-005: 現在ラウンドの組み合わせと試合時刻を確認し、前後のラウンドも見たい — 画面名が「ドロー表」になり、2 画面の切替から開く（内容は不変）
- UC-006: 現在進行中のラウンドを把握したい — ドロー表の現在ラウンドの印（不変）
- UC-017・UC-018: 運営の現在ラウンドの切替の参加者側の反映 — 自分の試合は常に追従する（固定表示が無くなる）。ドロー表は現行のまま
- 練習側（UC-050 ほか）: 選択名のボタン文言と自分のカードの縦並びだけ変わる

### 影響を受けるアクター
- 参加者（閲覧ページの利用者）— 2 画面の切替が加わり、自分の試合は 1 枚で分かる。ラウンドの前後切替はドロー表だけ。
- 運営者 — 影響なし（DB・運営ページは変更しない）。

## プログラム構成視点の影響

### 変更対象ファイル（差分設計で確定）
| ファイル | 変更種別 | 変更概要 | 差分設計 |
|---|---|---|---|
| src/presentation/viewer/render-view-switch.ts | 新規 | `renderViewSwitch`・`MATCH_VIEW_ITEMS`・`ViewSwitchItem` | delta-design-view-switch.md |
| src/presentation/viewer/render-app.ts | 変更（3 か所） | 切替の差し込み、`buildHome` の呼び出し | delta-design-view-switch.md |
| src/presentation/viewer/render-home.ts | 変更 | 1 枚のカード・縦並び・選択名の 1 ボタン・リンク廃止 | delta-design-home-screen.md |
| src/presentation/viewer/view-text.ts | 変更 | 文言の入れ替え | delta-design-home-screen.md |
| src/application/viewer/viewer-home-query.ts | 変更 | 基準ラウンド・`HomeRoundCard`・`buildHome`・`settlePins` | delta-design-home-query.md |
| src/presentation/viewer/render-practice.ts・render-practice-today.ts・practice-view-text.ts | 変更 | 選択名ボタンの文言・縦並び・`formatSelfCourtLabel` | delta-design-practice-viewer.md |
| src/presentation/styles/viewer.css | 変更（連続 3 か所＋削除 1） | 切替・選択名ボタン・縦並び | delta-design-styles-mockups.md |
| mockups/viewer-home.html・viewer-round.html・style.css | 変更 | 設計確認用モック | delta-design-styles-mockups.md |
| tests/（T1〜T8・T11〜T14 の更新、T4 の新規 `render-view-switch.browser.test.ts`） | 変更・追加 | 受入基準に対応する試験 | delta-design-tests.md |
| .aide/specs/pickleball-match-viewer/ の設計書 | 変更（doc-sync） | delta-design.md「更新が必要な設計資料」のとおり | delta-design.md |

**変更しない（確認済み）**: `handlers.ts`・`routing.ts`・`main.ts`・`round-navigation.ts`・`render-round.ts`・`render-round-nav.ts`・ドメイン層（`next-match-finder.ts` ほか）・運営ページ・DB・RPC。Phase 1 で「変更（軽微）」としていた `handlers.ts`・`routing.ts`・`round-navigation.ts`・`render-round.ts` は、差分設計の結果、変更不要（`settlePins` が home を常に解除するため）。

### 依存関係（変更対象を参照しているファイル）
| ファイル | 依存内容 | 影響の可能性 |
|---|---|---|
| src/presentation/viewer/render-app.ts | `renderHome`・`renderRound`・`ViewerHomeQuery.buildHome/buildRound`・`PinnedRounds` | 高（切替の差し込み位置。別 WF でも同じ場所に画面の切替を足す予定） |
| src/presentation/viewer/handlers.ts | `settlePins`（home を常に解除する結果を受け取る）・`parseHash`・`isRoundScreen`・`PinnedRounds` | 低（コードは変更しない。試験 T7 で確認） |
| src/presentation/viewer/main.ts | `NO_PINNED_ROUNDS`・`ViewerUiState` | 低（変更しない） |
| src/application/viewer/viewer-home-query.ts | `resolveRoundNavigation`・`settlePinnedRound`（round の側は引き続き使用）・`NextMatchFinder.find/scheduleOf` | 中（`HomeRoundCard` の形が変わり `render-home.ts` と試験に波及） |
| src/presentation/viewer/render-round.ts | `renderRoundNav`・`VIEWER_MESSAGES.backToCurrentRound` | 低（変更しない。`backToCurrentRound` は残す） |
| src/presentation/viewer/render-practice-standings.ts | `PRACTICE_VIEWER_MESSAGES.noScores` のみ使用 | 低（削除するキー `partner`・`opponents`・`changeName` を使わないことを確認） |
| src/presentation/admin/render-dialog.ts ほか運営側 | `さん` 等の文字列が検索に一致 | 無し（閲覧ページの `VIEWER_MESSAGES` を import しない） |
| tests/presentation/all-screens-theme.browser.test.ts | 閲覧ページ全画面の配色と幅 | 中（新しい要素を検査対象に含める。T13） |
| tests/presentation/styles/contrast.test.ts | 閲覧の配色の組 | 中（T14） |

### シグネチャ変更の追跡結果
| 変更 | 全呼び出し元（検索結果） | Phase 1 から追加された呼び出し元 |
|---|---|---|
| `ViewerHomeQuery.buildHome` の第 3 引数の削除 | src: `render-app.ts`（`bodyOf`）。tests: `viewer-home-query.test.ts`・`render-home.browser.test.ts` | なし（Phase 1 の想定どおり） |
| `HomeRoundCard`（`baseKind`・`navigation` の削除）・`RoundBaseKind` の削除 | src: `viewer-home-query.ts`・`render-home.ts`。tests: `viewer-home-query.test.ts`・`render-home.browser.test.ts`・`render-app.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts` | あり: `render-app.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts`（`roundCard` を参照。Phase 1 の試験一覧に無かった） |
| `settlePins`（シグネチャ不変・home の結果が常に null） | src: `handlers.ts`。tests: `viewer-home-query.test.ts` | なし |
| `VIEWER_MESSAGES` のキー削除（12 件） | src: `render-home.ts` のみ（`nowLabel` は `render-app.ts` の `nowBannerLabel` と別キー）。tests: `view-text.test.ts` | なし |
| `PRACTICE_VIEWER_MESSAGES` のキー削除（3 件）・`formatSelfCourtLabel` 追加 | src: `render-practice-today.ts`・`render-practice.ts`。tests: `practice-view-text.test.ts` | なし |
| `.selected-name`（クラス名）の廃止 | src: `render-home.ts`。tests: `handlers.integration.browser.test.ts`（4 箇所）。admin 側に同じクラス名の使用なし | あり: `handlers.integration.browser.test.ts` |
| `renderRoundNav` の呼び出し元 | `render-round.ts`（残る）。`render-home.ts` は削除。tests: `render-round-nav.browser.test.ts`・`handlers.browser.test.ts` | なし |

## テスト対象機能
| 区分 | 機能 | 確認すること（受入基準） |
|---|---|---|
| 変更対象 | 2 画面の切替（新規） | AC-001〜AC-006 |
| 変更対象 | 自分の試合の基準ラウンド・1 枚のカード・縦並び | AC-010〜AC-021・AC-030〜AC-034 |
| 変更対象 | 選択名のボタン（交流戦・練習） | AC-040〜AC-044 |
| 変更対象 | 練習の自分のカード（縦並び） | AC-033・AC-064 |
| 変更対象 | 非機能（幅 360px・320px・コントラスト・タップ領域・textContent） | AC-060〜AC-065 |
| 影響を受ける | ドロー表（現行の現在ラウンド画面。内容は不変、置き場所が変わる） | AC-050〜AC-056 |
| 影響を受ける | 名前選択シート（フォーカスの戻り先が新しいボタン） | AC-041 |
| 影響を受ける | ハッシュのルーティング・固定表示の解除（`handlers.ts`） | AC-003・AC-004 |
| 影響を受ける | 運営ページ・DB・RPC・取得・選択名の保存 | AC-063（既存試験が通ること） |

## 説明対象アクター
- 参加者: 操作が変わる（自分の試合に前後切替が無い・ドロー表で見る・選択名ボタンの文言）。変更完了の案内に操作の違いを記載する。
- 運営者: 説明不要（影響なし）。

## 既存要件・システム要件との矛盾確認
- **user-requirements.md**: UR-002・UR-037・UR-038（「自分の試合でも前後を切り替える」）と、UR-001 の画面名は本変更で改訂される（delta-user-requirements.md）。UR-003・UR-004・UR-005・UR-040・UR-063 とは矛盾しない（基準の決め方・表示内容の根拠に変更を加えない）。改訂は変更要求（ユーザー要望）に基づくもので、未承認の矛盾ではない。
- **system-requirements.md**: 非機能（5.2.1 コントラスト・幅 360/320px・タップ領域）は変更前と同じ基準を新しい要素に適用するだけで、緩和・変更はない。矛盾なし。

## 別WFとの競合リスク
基準は origin/main（c33d87c）。別セッションの未マージの変更と重なる可能性がある。

| 別WFの変更 | 重なりやすいファイル | リスク | 差分設計での対応 |
|---|---|---|---|
| 公開ページの「進行／QR」タブ追加・PWA 案内 | `render-app.ts`・`handlers.ts`・`routing.ts`・`viewer.css`・`view-text.ts` | 高 | 切替部品を新規ファイルに分離し、`render-app.ts` は 3 か所、`viewer.css` は連続 3 か所＋削除 1 に限定。`handlers.ts`・`routing.ts` は変更しない。項目の追加は `MATCH_VIEW_ITEMS` で取り込む |
| viewer-round-navigation の統合（設計書の統合） | `gui-design.md`（2.2・2.3・2.3.1）、`function-spec-viewer-page.md`、`user-requirements.md`（UR-002・037・038）、`object-design-viewer-page-application.md` | 高 | doc-sync の反映範囲を delta-design.md の「更新が必要な設計資料」の章・行に限定。マージ時に手作業の解消が必要になりうる（実装前に origin/main を取り込み、差を確認する） |
| （参考）changes/202612041255-viewer-round-navigation の記録ファイル | history.md ほか | 低 | 本 WF は新規フォルダで進め、触れない |

低リスクの重なり（`viewer.css` の末尾側・`mockups/`・`view-text.ts` のキー追加）も、着手前に origin/main を取り込んでから差を確認する。

## Phase 1 からの変更点
- 変更不要と確定: `handlers.ts`・`routing.ts`・`round-navigation.ts`・`render-round.ts`（Phase 1 では軽微な変更の可能性としていた）。
- 追加で影響が判明した試験: `render-app.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts`（`roundCard`・`.selected-name` の参照）、`render-practice-no-result.browser.test.ts`（練習の選択名ボタンの文言の追加検査）。`practice-flow.browser.test.ts`・`render-round-nav.browser.test.ts`・`render-round.browser.test.ts` は変更対象から外れた（旧文言・旧クラスの参照が無いことを検索で確認）。
- 新規文言のキーと削除するキーが確定（delta-design-home-screen.md・delta-design-practice-viewer.md）。

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612041255-viewer-round-navigation/
- コミットハッシュ: 4c9682f
- コミットメッセージ1行目: feat: 閲覧ページに現在ラウンド画面とラウンド前後切替を追加
- 検証結果: 関連あり（Phase 1 のとおり）
