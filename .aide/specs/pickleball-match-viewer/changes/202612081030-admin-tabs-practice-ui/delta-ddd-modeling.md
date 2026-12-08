# 差分設計（ユビキタス言語）: 運営ページの上部タブ化と練習の画面の整理

> 変更WF 202612081030-admin-tabs-practice-ui / ddd-modeling (aide-powers skill) の delta モード。ドメイン層（エンティティ・値オブジェクト・ドメインサービス・リポジトリ）の変更はない（`DisplayMode`・`PracticeRecord` ほか、src/domain/** は不変）。差分はユビキタス言語（ubiquitous-language.md）の用語だけ。既存 ubiquitous-language.md は変更しない（反映は Step12）。

## 追加する用語
| 用語 | 英語名 | コード上の名前 | 層 | 定義・注意 |
|---|---|---|---|---|
| 上部タブ | Top Tab | `renderTopTabs`・`data-action="switch-tab"` | プレゼンテーション（admin） | 運営ページ上部の「練習」「交流戦」。選んだものはサーバーに保存される「モード」（`DisplayMode`）と同じ値で、公開ページの表示も決める。画面の状態を別に持たない |
| 下部タブバー | Bottom Tab Bar | `renderBottomTabBar` | プレゼンテーション（admin） | 画面下部の切替。交流戦は進行・編集・取込・設定・共有（`#/…` のハッシュ）、練習は試合・名簿・対戦設定・成績（画面の状態。ハッシュなし） |
| 下部画面 | Bottom Screen | `MatchScreenRoute`・`PracticeView` | プレゼンテーション（admin） | 下部タブバーの1項目が表す画面。上部タブごとに1つが「開いている」状態になる |
| 下部画面の記憶 | Bottom Screen Memory | `BottomScreenMemory`・`LocalStorageBottomScreenMemory` | アプリケーション（ポート）／インフラ（admin） | タブごとに最後に開いていた下部画面の名前を、チームごと・端末ごとに覚える。保存先はその端末の localStorage（`pickle.admin.bottomScreen.v1`）だけ。入力途中の文字・スクロール位置は対象外。別の端末へは引き継がない |
| 初回の自動選択 | Initial Mode Selection | `ModeService.selectInitial` | アプリケーション（admin） | モードがサーバーで「未選択」と確認できたときだけ、運営の初回ログインで「練習」を選ぶこと。確認できなかったとき（取得の失敗）は行わない |
| 保存待ちのモード | Unsynced Mode | `ModeService.hasUnsynced` / `flush` | アプリケーション（admin） | 画面では切り替わっているが、通信できずサーバーへ保存できていないモード。通信が戻ると保存し直す |

## 廃止・改称する用語
| 用語 | 扱い |
|---|---|
| モード選択（A-MODE）・`renderModeSelect`・「モード切替」 | 廃止（上部タブに置き換え。ubiquitous-language.md の「運営の『練習』タブ・`#/practice`・PIN なしの練習画面」の廃止の行に並べて記載） |
| 練習の「切替ボタン列」（名簿・試合・対戦設定・成績） | 廃止（練習の下部タブバーに置き換え。並びは 試合・名簿・対戦設定・成績） |
| 「全員を参加」「全員を不参加」・「結果を消す」・「練習の記録をすべて消す」 | 運営ページの操作として廃止（`PracticeRecord` のドメインの操作〔`setAllParticipation`・`clearResult`〕と、未送信の旧データの再送は残す。UI から呼ばない） |
| 「結果あり」「結果なし」のバッジ（運営ページ） | 運営ページの表示として廃止（公開ページの表示と、成績に数える規則は変更なし） |

## 用語の衝突の確認
- 「タブ」: 公開ページから廃止済みのタブ（ubiquitous-language.md の廃止表）とは別。運営ページの「上部タブ」「下部タブバー」だけを指す。画面の用語の注記に、`PracticeView`（運営）と閲覧側の `PracticeView`（公開ページの練習の本文）は別の型である旨を追記する。
- 「モード」: `DisplayMode` のまま。上部タブは「モードを選ぶ操作の見た目」で、別の用語として「モード」と並べて定義する。

## ドメインの不変条件の確認
`PracticeRecord` の不変条件（名簿・参加・対戦設定・結果・引き分けの扱い・1万試合の自動削除）は変更しない（AC-057・058・068・069・071）。画面からの入口を外すだけである。
