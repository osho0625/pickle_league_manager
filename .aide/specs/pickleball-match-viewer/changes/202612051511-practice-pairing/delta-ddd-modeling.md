# 差分: DDDモデリング・ユビキタス言語（layered-architecture.md・ubiquitous-language.md）

> `ddd-modeling`（mode: delta、プロセスC）の代行出力（実行者が手順を代行。違反として自己申告）。既存の layered-architecture.md（見出し構成と shared-logic・admin-page の節の方針を確認。範囲読み）・ubiquitous-language.md（見出し構成のみ。用語表の本文は未読。違反として自己申告。差分は「追加」に限るため、既存用語との衝突は grep で確認した）は変更しない。

## 1. 影響箇所の特定
| 観点 | 判定 | 内容 |
|---|---|---|
| レイヤー構成 | 変更なし | 既存の4層（domain / application / infrastructure / presentation）と、成果物3つ（shared-logic・viewer-page・admin-page）の構成のまま。新しい成果物は作らない（approach.md 1） |
| 依存ルール | 変更なし（確認のみ） | 新しいフォルダ（`domain/practice/`・`application/admin/practice/`・`application/viewer/practice/`）はすべて既存の許可リスト（eslint.config.js の `files` パターン）の範囲内。ドメイン層の禁止（`Math.random`・`Date.now`・引数なしの `new Date()`・DOM・通信）は練習のドメインにも効く |
| ドメインモデル | 追加 | 「練習会」の集約を新設（shared-logic のドメイン層。閲覧・運営の両方が使う） |
| ポート | 追加 | `domain/ports/practice-session-repository.ts`（読み取り）。運営側の `application/admin/ports/` に保存・アップロード・CSV読み取りの3つ |
| ユビキタス言語 | 追加 | 下の3章 |

## 2. 差分設計: ドメインモデル（`src/domain/practice/`）
before: ドメイン層は `event`・`match-table`・`match-table-import`・`names`・`schedule`・`query`・`errors`・`common`・`ports`（交流戦の知識）。
after: `practice/` を追加する。DDD の採否は既存の判断（shared-logic はDDD採用）に従い、次の分類にする。

| 種別 | 型 | 不変条件・責務 |
|---|---|---|
| 集約ルート | `PracticeSession` | 1つの練習会。名簿・参加者・コート数・試合全体の設定・人ごとの設定・ラウンド列を持つ。すべての更新は新しい `PracticeSession` を返す（不変）。ラウンド作成・作り直し・入れ替え・点数の記録で、点数の消去規則（AC-091・AC-092）を持つ。**組み合わせの生成そのものは持たない**（`PairingPlanner` が作った `RoundPlan` を受け取る。閲覧ページのバンドルにペア決めを入れないため） |
| エンティティ（集約内） | `PracticeMember` | 名簿の1人。練習会の中で一意なメンバーID・名前・性別・名簿に残っているか（削除済みの印）を持つ。ラウンド・設定は名前でなくメンバーIDで参照する（名前を直しても過去のラウンドが壊れない。approach.md 4） |
| エンティティ（集約内） | `PracticeRound`・`PracticeMatch` | ラウンド（番号・そのラウンド作成時の参加者・試合・休み）と試合（コート番号・ペアA・ペアB・点数） |
| 値オブジェクト | `PracticeSessionId`・`PracticeSessionName`・`PracticeDate`・`PracticeMemberName`・`MemberId`・`Gender`・`PairKind`・`MatchupKind`・`MatchScore`・`ScoreValue` | 形式・範囲の検証と値による比較。名前は正規化しない（完全一致。AC-063） |
| 値オブジェクト（集合） | `PracticeRoster`・`MatchupRules`・`MemberSettingsBook` | 名簿（同名・上限100・修正・削除）、6通りの対戦種類のON/OFF、人ごとの設定（相互に効く正規化と矛盾の拒否） |
| ドメインサービス | `PairingPlanner`（＋`PairingCost`・`PairingContext`） | 乱数（`PairingRandom`）を注入して、条件と履歴から `RoundPlan` を作る。純粋（時刻・乱数・通信を直接読まない） |
| ドメインサービス | `PracticeStandings` | 点数入りの試合の一覧（名前×4＋点数×2）から、人ごとの成績と並び順を作る。練習会1件にも、複数件の合算（通算）にも使う（規則を1か所に置く。UR-048・UR-051） |
| ドメインサービス | `RosterCsvParser` | CSV の文字列を、追加できる人・飛ばした行に分ける（純粋） |
| 変換 | `PracticeSessionJson` | 練習会と JSON の相互変換（`schemaVersion` 付き。ローカル保存・アップロード・DB 読み取りで共有） |
| ポート | `PracticeSessionRepository`、`PairingRandom` | 読み取りの契約（実装はインフラ層）、乱数の入口（実装は運営のインフラ層。試験では種つきの実クラス） |

- 集約境界: 練習会1件が1つの整合性の単位（保存・アップロード・読み込みの単位と一致）。練習会どうしは参照し合わない（通算は件ごとの結果を `PracticeStandings` で合算するだけ）。
- 品質チェック: (1) 貧血症の回避 — 点数の消去規則・名簿の規則・設定の相互性を、サービスでなく集約・値オブジェクトの内部に持つ。(2) インフラ浸食なし — JSON 変換は純粋関数で、`localStorage`・通信に触れない。(3) ユビキタス言語の統一 — 下の3章の語を、クラス名・メソッド名・画面の文言で一致させる。(4) 集約の肥大 — 組み合わせの生成・成績の集計は別のドメインサービスに出した。
- 依存の向き: `PracticeSession` は `PairingPlanner` を import しない。`PairingPlanner`・`PairingContext` が `PracticeSession` を読む（`pairing-context.ts` が `PracticeSession` から生成に必要な値を取り出す）。閲覧ページが import するのは `PracticeSession`・`PracticeSessionJson`・`PracticeStandings` と値オブジェクトだけにする（check:dist の運営コード混入検査と、バンドルの小ささのため）。

## 3. ユビキタス言語辞書への追加（ubiquitous-language.md「用語対応表」へ）
| 日本語（要件の語） | 英語（コード） | 種別 | 備考 |
|---|---|---|---|
| 練習会 | `PracticeSession` | 集約 | 日付・名前・練習会ID を持つ。交流戦の「イベント」（`Event`）とは別 |
| 練習会ID | `PracticeSessionId` | 値オブジェクト | UUID。日付・名前を変えても変わらない。同じ ID を再アップロードすると上書き |
| 練習会の名前 | `PracticeSessionName` | 値オブジェクト | 1〜40文字。初期値は「練習」 |
| 練習日（日付） | `PracticeDate` | 値オブジェクト | `YYYY-MM-DD`。端末の当日が初期値 |
| 練習の名簿 | `PracticeRoster` | 値オブジェクト | 交流戦の `Roster` とは別。最大100名 |
| 名簿の人 | `PracticeMember` | エンティティ | メンバーID・名前・性別・名簿に残っているか |
| メンバーID | `MemberId` | 値オブジェクト | 練習会の中の通し番号。名前の修正で変わらない |
| 練習用の名前 | `PracticeMemberName` | 値オブジェクト | 1〜20文字・制御文字と `<` `>` 禁止・正規化しない（`PlayerName` とは別） |
| 性別（男・女・未設定） | `Gender`（`MALE`・`FEMALE`・`UNSET`） | 値オブジェクト | 未設定は男として扱う（`effective()`） |
| ペア種類（男子ダブルス・女子ダブルス・ミックス） | `PairKind`（`MM`・`FF`・`MX`） | 値オブジェクト | |
| 対戦種類（6通り） | `MatchupKind` | 値オブジェクト | 例 `MM_FF` は「男子ダブルス対女子ダブルス」 |
| 対戦種類の許可 | `MatchupRules` | 値オブジェクト | 初期値はすべて許可 |
| 人ごとの設定 | `MemberSettingsBook`（1人分は `MemberSetting`） | 値オブジェクト | 入ってよいペア種類・ペアにしない相手・対戦させない相手・固定ペア |
| 固定ペア | `fixedPartner` | 属性 | お互いに効く。1人につき1人まで |
| 参加者（その日出る人） | `participants` | 属性 | 名簿の部分集合。追加（遅刻）・外す（早退） |
| ラウンド（練習） | `PracticeRound` | エンティティ | 交流戦の `RoundNumber`・ラウンドとは別の概念 |
| 試合（練習） | `PracticeMatch` | エンティティ | コート番号・ペアA・ペアB・点数 |
| 休み | `resting` | 属性 | そのラウンドで出ない参加者 |
| 点数 | `MatchScore`・`ScoreValue` | 値オブジェクト | 0〜99・未入力あり。両ペアが入ると「記録済み」 |
| 勝数・敗数・得点・失点・得失点差 | `PlayerStanding` | 値オブジェクト | 引き分けは勝敗に数えず、得点・失点には含める |
| 通算成績 | `PracticeStandings`（複数件の合算） | ドメインサービス | 名前の完全一致で合算 |
| 組み合わせ（ペア決め） | `PairingPlanner`・`RoundPlan` | ドメインサービス・値 | 乱数は `PairingRandom` から受け取る |
| 費用（条件違反の数） | `PairingCost` | 値 | 辞書順: 固定ペア→人ごとの設定→対戦種類→重複 |
| 作り直し | `redo` | 操作 | 最新のラウンドのみ |
| 入れ替え | `swap` | 操作 | 最新のラウンドのみ。条件に反しても警告しない |
| アップロード | `upload` | 操作 | 運営PIN必須。同じ練習会IDは上書き |

- 既存用語との衝突確認: 「ラウンド」「試合」「名簿」「ペア」は交流戦にもある。コード上は `practice` フォルダ・`Practice` 接頭辞で区別し、画面の文言は「練習」の画面の中に閉じるため、利用者の混乱は小さい（用語定義の「練習のラウンド」「練習の名簿」で明記。delta-user-requirements.md 3章）。
- 品質チェック結果: 技術用語（localStorage・JSON・RPC）がドメイン層の名前に混入していない（`PracticeSessionJson` は変換の入口で、ドメインの値を JSON に写すだけ。名前に「JSON」を含むが、保存形式の定義はドメイン知識でなく共有契約のため、`domain/practice/` に置く）。
