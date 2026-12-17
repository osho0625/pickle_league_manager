# 対応方針書

## 方針概要

- **対応方針**: 両方（追加で対応する部分: 2 画面の切替部品、縦並びの試合内容の部品。既存変更で対応する部分: 自分の試合の画面構成と基準ラウンド、選択名ボタンの文言、練習の自分のカード）
- **OCP検討結果**: 既存変更が必要（ただし小さい）

## OCP検討

1. **追加だけで対処できるか**: 画面の切替は、ハッシュルーティング（`#/` と `#/round`）と画面ごとの本文の描画関数（`renderHome`・`renderRound`）がすでに分かれているため、切替部品を 1 つ追加して `render-app.ts` から呼べば足りる（追加で対応）。自分の試合の基準ラウンドと 1 枚のカード化は、既存の `buildHome`・`renderHome` の振る舞い自体を変える（既存変更）。
2. **リファクタリングの検討**: 画面の種類が今後増えても、`ViewerRoute` と本文の選択（`bodyOf`）に 1 行足せば済む構造であり、今回の変更を追加で吸収できる。今回の変更のために先に整理する必要はない。
3. **対応方針の決定**: 追加（切替部品）と最小限の既存変更の組み合わせで対応する。

## 関連箇所

関連箇所に示すファイル・クラス/メソッドは対象候補であり、対象の確定は後続の設計フェーズ（差分設計）で詰める。

### 変更対象
| ファイル | クラス/メソッド | 変更内容 |
|---|---|---|
| src/presentation/viewer/render-home.ts | `renderHome`・`roundCardElement`・`resultCards`・`matchBody` ほか | 基準ラウンド 1 枚のカード、縦並び、選択名ボタンの文言、切替部品と「現在ラウンドを見る」リンクの廃止 |
| src/presentation/viewer/render-app.ts | `contentScreen`・`bodyOf` | 試合表ありの交流戦で本文の上に 2 画面の切替を差し込む |
| src/presentation/viewer/view-text.ts | `VIEWER_MESSAGES`・`describeNextMatch`・`describeRoundEntry` | 文言の追加・整理、基準ラウンド 1 枚用の組み立て |
| src/application/viewer/viewer-home-query.ts | `buildHome`・`baseOfHome`・`buildRoundCard`・`settlePins`・`HomeRoundCard` | 基準ラウンドの定義（現在ラウンド優先）。切替部品の移動先を持たない形へ |
| src/application/viewer/round-navigation.ts | `PinnedRounds` | `home` の固定表示の扱い（最小変更は型を残して使わない） |
| src/presentation/viewer/handlers.ts | `showRound`・`onClick`（`pick-name`） | `show-round` は `round` 画面のみ対象 |
| src/presentation/viewer/routing.ts | `parseHash`・`isRoundScreen` | 原則そのまま。型の整理が必要な場合のみ |
| src/presentation/viewer/render-practice.ts | `selectButton` | 文言 |
| src/presentation/viewer/render-practice-today.ts | `selfCard` | 縦並び 3 行 |
| src/presentation/viewer/practice-view-text.ts | `PRACTICE_VIEWER_MESSAGES` | 文言 |
| src/presentation/styles/viewer.css | 切替・縦並び・選択名ボタンの規則 | 追加・不要規則の整理 |
| 設計書・モック・試験 | gui-design.md ほか（影響範囲分析に記載） | 変更後の設計への反映・更新 |

### 新規追加
| ファイル | クラス/メソッド | 追加内容 |
|---|---|---|
| src/presentation/viewer/render-view-switch.ts（候補名） | `renderViewSwitch`（関数） | 「自分の試合」「ドロー表」の切替（`#/`・`#/round` のリンク。`aria-current`）。項目を配列で受け取る形にし、別 WF のタブ追加を取り込みやすくする |
| tests/presentation/viewer/render-view-switch.browser.test.ts | — | 切替部品の試験 |

## 変更方針の詳細

### 2 画面の切替
- **方針**: ハッシュ（`#/`・`#/round`）を画面の唯一の状態とし、切替部品は同じ `<a href>` のリンクで実装する。`hashchange` の既存処理（固定表示の解除と再描画）をそのまま使う。表示は既存の `.tabs`/`.tab` の見た目を再利用するか、同等の規則を追加する。選択状態は `aria-current="page"`。
- **理由**: URL・戻る・再読み込みが自然に整合し、新しい状態を増やさない。ルーティング・ハンドラ・状態管理を変えずに済む（最小変更）。

### 自分の試合の基準ラウンドと 1 枚のカード
- **方針**: `baseOfHome` を「未開始なら最初の出場ラウンド、開始後は現在ラウンド（出場・休憩・欠席いずれも）」に変える。カードは基準ラウンドの `ParticipantRound` 1 件を描き、題・「今の試合」等のバッジを出さない。「今日の試合は終了しました」・名前なし・試合表なしの文言は現行のまま。「この後の予定」は現行のまま。
- **理由**: 要望「自分の次の試合（休憩なら休憩）」を 1 枚で示す。`NextMatchFinder` は変えず、既存の `scheduleOf` と現在ラウンドで組めるためドメインへ波及しない。
- **解釈の記録**: 自分が現在ラウンドで出場中のとき、「次の試合」を現在ラウンドの試合とする（運営が現在ラウンドを進めた時点で次へ移る。システムは各ラウンドの試合終了を知らない）。要望文の「次の試合」をその次の出場ラウンドと読む場合は、基準を「現在ラウンドの次の出場」に差し替えられる（`baseOfHome` の 1 か所）。

### ラウンド切替部品の置き場所
- **方針**: 切替部品（`renderRoundNav`）はドロー表（`render-round.ts`）にだけ残し、自分の試合からは呼ばない。`renderRoundNav` 自体・`resolveRoundNavigation` は変更しない。固定表示（`PinnedRounds.home`）は使わなくなるが型は残す（最小変更）。
- **理由**: 要望「試合の組み合わせの中に ← 前 と 次 →」を満たし、既存部品とその試験を再利用する。

### 縦並びの試合内容と選択名ボタンの文言
- **方針**: 試合内容を 1 行 1 項目のブロックで描く（交流戦は `matchBody` の置き換え、練習は `selfCard` の置き換え）。選択名は「{名前} さんの試合を表示中」の 1 ボタンにし、`data-action="open-picker"`・`id="open-picker"` を維持する（フォーカス復帰の既存処理が働く）。
- **理由**: PENDING-058 の要望どおり。既存のイベント委譲・フォーカス復帰を変えない。

### 練習モード
- **方針**: ボタンの文言と自分のカードの縦並びだけを変え、画面構成・切替は追加しない（要望の範囲外）。

## リスクと注意

- 「自分の試合」画面からラウンドの前後切替が無くなる（自分の前後のラウンドを見る手段は、ドロー表でコート表を見る形に変わる）。利用者から前後確認の要望があれば、ドロー表で自分の名前の強調を使うか、自分の試合に戻す変更を別途検討する。
- 選択名のボタン文言から「変更」の語が消える。押せることが伝わりにくい恐れがあるため、ボタンの見た目（枠・高さ 48px 以上）は既存の `btn secondary` を維持する。
- 「現在ラウンド優先」により、現在ラウンドが自分の出場中のとき、その次の試合は画面に出ない（「この後の予定」には出る）。
- 別 WF との競合: 着手前に origin/main を取り込む。競合しやすい `render-app.ts`・`handlers.ts`・`viewer.css`・`gui-design.md` は、追加を新規ファイル（切替部品）に寄せ、既存ファイルの編集行数を最小にする（影響範囲分析の「別WFとの競合リスク」参照）。
- 設計書と実装の既存の食い違い（gui-design.md 2.1 の切替ボタン）は、今回の差分設計で設計書を実装後の姿にそろえる。

## 検証の方針
- 受入基準（change-requirements.md の AC）ごとに、純粋関数の試験（基準ラウンド）・ブラウザ試験（画面・切替・縦並び・文言・コントラスト）・幅 360px/320px の確認を対応づける。実機（iOS Safari・Android Chrome）の確認はユーザー実施とする。

## リファクタリング検討結果
- **検討結果**: 不要
- **理由**: 切替部品の追加と既存関数の最小の変更で要望を満たせ、同種の変更（画面の追加）も `ViewerRoute`・`bodyOf` への追記で吸収できる。変更前の整理は必要ない。
