# 差分: DDD モデリング・ユビキタス言語（layered-architecture.md・ubiquitous-language.md）

> 設計系共通スキル `ddd-modeling (mode: delta)` の出力。入力: 既存の layered-architecture.md の依存ルール・ubiquitous-language.md の用語（「チーム」「チームID」「チーム表示名」「QRコード・URL」「共有リンク」「チーム確認・チーム決定」の行を確認）。個別の合意取得は質問25の事前承認で省略（violation-history に自己申告）。

## 影響箇所の判定
- **レイヤー構成・依存ルール**: 変更なし。新しいポート（ドメイン）・読み取り実装（インフラ）・サービス（アプリケーション）は、既存の方向（presentation → application → domain ← infrastructure）に従う。
- **ドメインモデル**: 変更なし（既存の `Team`・`TeamId`・`TeamDisplayName` を使う）。DDD 採用判断・設計モデルの確定判定（運営ページ＝混合構成）の再判断は不要。
- **ユビキタス言語**: 用語の追加・改訂が必要。

## ユビキタス言語の差分

### 追加
| 用語 | 型・名前 | 種別 | 定義 |
|---|---|---|---|
| チームの選択肢 | `TeamChoiceReader`・`TeamChoiceService`・`list_team_choices` | ポート／サービス／DB の関数 | 運営ページのログイン画面で、運営が選ぶチームの一覧。表示名とチームIDだけを持つ（公開ページの「チームを決める」操作とは別。公開ページには出さない）。運営PINがなければログインできない |
| チームの選択（ログイン） | `ui.teamIdInput`・`TEAM_SELECT_ID` | 画面の状態 | ログイン画面で今あるチームの表示名から選ぶこと。選ぶと、裏でそのチームのIDが使われる。チームIDを手で入力する操作は設けない |
| QR（タブ・画面） | `share`（内部名）・A-SHARE | 画面 | 公開ページのURLとQRを出す画面の表示名。旧「共有」。交流戦と練習の両方の下部タブにある |
| 隠しの入口（パドル） | `paddle-icon`・`PaddleTapCounter` | 部品 | パドルのアイコンを5秒以内に10回タップすると開発者ページが開く。公開ページと運営ページのヘッダーにある（運営ページ側は公開側の複製） |

### 改訂
| 用語 | before | after |
|---|---|---|
| QRコード・URL（共有の手段） | 「共有」画面（運営）で扱う | 「QR」画面（運営。交流戦・練習の両方）で扱う。イベントがなくても出る |
| 共有リンク（`ShareLinkBuilder`） | 運営と開発者ページで共用 | 変更なし（運営の「QR」画面・練習の「QR」でも使う） |

### 名前の衝突・揺れの確認
「共有」は、UI の表示名としては廃止（「QR」）。内部の名前（`share`・`#/share`・`renderShare`・`ShareProps`・A-SHARE）は変えない（I-6）。ドメインの語としての「共有リンク」（`ShareLinkBuilder`）は意味が「公開ページのURLを作る」であり、画面名と別の概念として残す。`~Manager`・`~Helper` などの技術的な命名は使わない（`TeamChoiceService`・`TeamChoiceReader` はユビキタス言語に基づく）。

## 品質チェック
- 貧血症: 新しいエンティティなし。`TeamChoiceService` はドメインのルールを持たず、一覧の読み込み状態という画面向けのアプリケーション状態だけを持つ（ドメインの責務を奪わない）。
- 集約の境界・インフラ浸食: 変更なし。ドメインの `TeamChoiceReader` は技術的な型（Supabase・HTTP）を含まない。
