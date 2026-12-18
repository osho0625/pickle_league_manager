# 影響範囲分析（更新版。差分設計 QA APPROVED 後の再精査）

> Phase 1 版を、差分設計（delta-design.md と設計系の差分 4 件）の内容をもとに更新した。シグネチャ・型の変更は検索（`grep`）で全呼び出し元を確認した。

## 変更種別
両方（追加: 自分の試合のカードへの前後切替〔既存部品の再利用〕・基準ラウンドの項目。変更: 「この後の予定」の範囲・固定表示の整理・戻るボタンの文言）

## アクター視点の影響

### 影響を受けるユースケース
- UC-001: 自分の名前を選んで、次の試合・休憩を確認したい — 自分の試合のカードに前後切替が加わり、「この後の予定」は基準ラウンドより後だけになる
- UC-002: 前回選んだ名前のまま開いて確認したい — 初期表示（基準ラウンド）は同じ。前後切替が加わる
- UC-003: 選んだ名前をやめて選び直したい — 名前を変えると自分の試合の固定表示が解除される（既存の処理）
- UC-004: 名前が試合表に無いとき欠席・未登録と分かりたい — 不変（前後切替・カードは出ない）
- UC-017・UC-018: 運営の現在ラウンドの切替の参加者側の反映 — 自分の試合は、基準を見ている間は追従し、別のラウンドを見ている間は動かない
- UC-005（ドロー表）・練習側（UC-050 ほか）: 影響なし

### 影響を受けるアクター
- 参加者（閲覧ページの利用者）— 自分の前後のラウンドを順に確認できる。「この後の予定」に現在のラウンドが重複しない。
- 運営者 — 影響なし（DB・運営ページは変更しない）。

## プログラム構成視点の影響

### 変更対象ファイル（差分設計で確定）
| ファイル | 変更種別 | 変更概要 | 差分設計 |
|---|---|---|---|
| src/domain/query/next-match-result.ts | 変更 | `base` の追加・`upcoming` の意味の変更 | D1 |
| src/domain/query/next-match-finder.ts | 変更 | `find` が `base` を返し、`upcoming` を基準より後に絞る | D2 |
| src/application/viewer/viewer-home-query.ts | 変更 | `RoundBaseKind`・`HomeRoundCard`（`baseKind`・`navigation`）・`buildHome` の第 3 引数・`buildRoundCard`・`settlePins`（home の整理）・`baseOfHome` の廃止 | D3 |
| src/presentation/viewer/render-home.ts | 変更 | カード末尾に `renderRoundNav`、戻るボタンの文言の出し分け | D4 |
| src/presentation/viewer/view-text.ts | 変更 | 戻るボタンの文言 2 件の追加、`upcoming` の型コメント | D5 |
| src/presentation/viewer/render-app.ts | 変更（1 行） | `bodyOf` が `deps.pinned.home` を渡す | D6 |
| src/presentation/styles/viewer.css | 変更（3 行） | `.round-card .round-nav-block` の上余白 | D7 |
| mockups/viewer-home.html | 変更 | 設計確認用モック | D8 |
| tests/domain/query/next-match-finder.test.ts | 変更 | `base`・`upcoming` の期待値 | T1 |
| tests/application/viewer/viewer-home-query.test.ts | 変更 | `roundCard`・固定表示・`settlePins` | T2 |
| tests/presentation/viewer/view-text.test.ts | 変更 | 文言・`upcoming` | T3 |
| tests/presentation/viewer/render-home.browser.test.ts | 変更 | 切替部品・予定の範囲 | T4 |
| tests/presentation/viewer/render-app.browser.test.ts | 変更 | 固定表示を渡した描画 | T5 |
| tests/presentation/viewer/handlers.browser.test.ts | 変更 | `home` 固定の更新・独立・解除 | T6 |
| tests/presentation/viewer/handlers.integration.browser.test.ts | 変更 | 追従・固定の保持（統合） | T7 |
| tests/presentation/all-screens-theme.browser.test.ts | 変更 | 切替部品を含む画面の幅・配色 | T8 |
| .aide/specs/pickleball-match-viewer/ の設計書 | 変更（doc-sync） | delta-design.md「更新が必要な設計資料」のとおり | — |

**変更しない（確認済み）**: `handlers.ts`（`showRound` は現在の画面の固定へ書く汎用の処理、`pick-name` は home の固定を解除、`hashchange` は両方を解除、`refresh` は `settlePins` を呼ぶ）、`routing.ts`、`main.ts`、`round-navigation.ts`、`render-round-nav.ts`、`render-round.ts`、`render-view-switch.ts`、練習系ファイル、運営ページ・DB・RPC・`mockups/style.css`（`.round-card .round-nav-block` を既に持つ）、`tests/presentation/styles/contrast.test.ts`（新しい配色の組が無い）。Phase 1 で「変更する」としていた `viewer.css` は 3 行に確定。

### 依存関係（変更対象を参照しているファイル）
| ファイル | 依存内容 | 影響の可能性 |
|---|---|---|
| src/application/viewer/viewer-home-query.ts | `NextMatchFinder.find`（`base`・`upcoming`）・`resolveRoundNavigation`・`settlePinnedRound` | 高（`base` を使い基準を求める） |
| src/presentation/viewer/view-text.ts | `NextMatchResult.upcoming`（`describeNextMatch`） | 中（コードは変更しない。意味が変わるため試験で確認） |
| src/presentation/viewer/render-home.ts | `HomeRoundCard`・`describeNextMatch`・`renderRoundNav` | 高 |
| src/presentation/viewer/render-app.ts | `ViewerHomeQuery.buildHome`・`PinnedRounds` | 中（引数 1 つ） |
| src/presentation/viewer/handlers.ts | `settlePins` の戻り値（`home` が null 以外になりうる）・`PinnedRounds` | 低（コードは変更しない。T6 で確認） |
| src/presentation/viewer/main.ts | `NextMatchFinder`・`ViewerHomeQuery` の生成・`NO_PINNED_ROUNDS` | 低（変更しない） |
| src/presentation/viewer/render-round.ts | `renderRoundNav`・`backToCurrentRound` | 低（変更しない） |
| tests/presentation/viewer/render-picker.browser.test.ts・render-round.browser.test.ts | `ViewerHomeQuery` を生成して使う（`buildPicker`・`buildRound`） | 低（変更なし） |

### シグネチャ・型の変更の追跡結果（全件）
| 変更 | 全呼び出し元・参照元（検索結果） | Phase 1 から追加された呼び出し元 |
|---|---|---|
| `NextMatchResult.base`（追加）・`upcoming` の意味の変更 | src: `next-match-finder.ts`・`view-text.ts`・`viewer-home-query.ts`。tests: `next-match-finder.test.ts`（NotInTable の期待値 2 か所）・`view-text.test.ts`・`viewer-home-query.test.ts`・`render-home.browser.test.ts` | なし |
| `NextMatchFinder.find` の戻り値 | src: `viewer-home-query.ts`（`buildHome`・`settlePins`）のみ。tests: `next-match-finder.test.ts`・`viewer-home-query.test.ts` | なし |
| `HomeRoundCard`（`baseKind`・`navigation`）・`RoundBaseKind` | src: `viewer-home-query.ts`・`render-home.ts`。tests: `viewer-home-query.test.ts`・`render-home.browser.test.ts`・`render-app.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts` | あり: `render-app.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts`（`roundCard` を参照） |
| `ViewerHomeQuery.buildHome` の第 3 引数（省略可） | src: `render-app.ts`。tests: `viewer-home-query.test.ts`・`render-home.browser.test.ts`・`render-app.browser.test.ts`（`renderApp` 経由）・`all-screens-theme.browser.test.ts`（`renderApp` 経由） | なし（`render-picker.browser.test.ts`・`render-round.browser.test.ts` は `ViewerHomeQuery` を生成するだけで `buildHome` を直接呼ばず、変更不要） |
| `ViewerHomeQuery.settlePins`（シグネチャ不変・`home` の結果） | src: `handlers.ts`。tests: `viewer-home-query.test.ts`・`handlers.browser.test.ts` | なし |
| `ViewerHomeQuery.baseOfHome`（非公開）の廃止 | 外部参照なし | なし |
| `VIEWER_MESSAGES` のキー 2 件の追加 | src: `render-home.ts`。tests: `view-text.test.ts` | なし |

## テスト対象機能
| 区分 | 機能 | 確認すること（受入基準） |
|---|---|---|
| 変更対象 | 自分の試合のカードの前後切替（位置・範囲・端・位置表示・戻る・状態別） | AC-001〜AC-007・AC-012・AC-013・AC-015 |
| 変更対象 | 固定表示の保持・追従・解除・独立 | AC-008〜AC-011 |
| 変更対象 | 「この後の予定」の範囲（基準ラウンドより後・0 件・休憩／欠席行・固定表示中の不変） | AC-020〜AC-027 |
| 変更対象 | 基準ラウンドの判定（`NextMatchResult.base`） | AC-007・AC-020〜AC-022 |
| 影響を受ける | ドロー表の前後切替・戻る・固定表示（同じ部品を共用） | AC-030 |
| 影響を受ける | 名前選択シート・選択名ボタン（名前の変更で固定解除・フォーカスの戻り） | AC-010・AC-030 |
| 影響を受ける | 2 画面の切替・ハッシュ（`hashchange` で両方の固定を解除） | AC-010・AC-011 |
| 影響を受ける | 非機能（幅 360px・320px・コントラスト・タップ領域・textContent） | AC-014・AC-015・AC-031〜AC-033 |
| 影響を受ける | 運営ページ・DB・RPC・取得・端末内の選択名の保存・練習 | AC-030（既存試験が通ること） |

## 説明対象アクター
- 参加者: 操作が加わる（自分の試合のカードの ← 前／次 →、戻るボタン）。「この後の予定」から現在のラウンドが消える。変更完了の案内に記載する。
- 運営者: 説明不要（影響なし）。

## 既存要件・システム要件との矛盾確認
- **user-requirements.md**: UR-002・UR-037・UR-038 は本変更で改訂される（delta-user-requirements.md。ユーザー要望に基づく改訂で、未承認の矛盾ではない）。UR-001・UR-003・UR-004・UR-005・UR-040・UR-063 とは矛盾しない。
- **system-requirements.md**: 非機能（コントラスト・幅 360px/320px・タップ領域）は既存の部品をそのまま使い、緩和・変更はない。データ・取得・保存を変えないため、矛盾・影響なし。

## Phase 1 からの変更点
- 変更対象に `src/domain/query/next-match-result.ts` を追加確定（`base` の追加。基準の二重定義を避けるため）。
- `viewer.css` は 3 行に確定。`mockups/style.css`・`contrast.test.ts`・`handlers.ts`・`render-round-nav.ts` は変更不要と確定。
- 追加で参照が判明した試験: `render-app.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts`（`roundCard`）。`render-picker.browser.test.ts`・`render-round.browser.test.ts` は `ViewerHomeQuery` を生成するだけで変更不要。

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612171444-viewer-my-match-and-draw/
- コミットハッシュ: 3b6cdbe
- コミットメッセージ1行目: feat: 閲覧ページを「自分の試合」「ドロー表」の2画面に分け、自分の試合を1枚カードの縦並びにする
- 検証結果: 関連あり（Phase 1 のとおり）
