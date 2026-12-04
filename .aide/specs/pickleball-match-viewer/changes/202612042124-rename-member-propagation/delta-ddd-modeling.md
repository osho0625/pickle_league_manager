# 差分設計（ユビキタス言語・DDD・delta モード）

> 設計系共通スキル ddd-modeling（delta モード）の出力。ubiquitous-language.md（139行）は見出しと用語の検索行のみ読み（R-7: 範囲読み）。layered-architecture.md（291行）は読んでいない。影響判定: レイヤー構成・依存ルール・DDD採用判断の再判断は**不要**（追加は既存のレイヤー内: ドメインの値オブジェクト1つ、アプリケーションの Undo 操作1つ、プレゼンテーションの新規ダイアログ1つ）。ドメインモデルの品質チェック（変更対象のみ）: 貧血症なし（`RenamePlan` が規則を持つ）／集約の境界は不変（`RenamePlan` は `MatchTable`・`Roster`・`SlotRef` を読むだけで保持しない）／インフラ浸食なし。

## ユビキタス言語への追加・変更
| 用語（日本語） | 英語 | コード上の名前 | 種別 | 定義・備考 |
|---|---|---|---|---|
| 名前の変更の範囲 | Rename Scope | `RenameScope`（`'SLOT'`・`'FROM_ROUND'`・`'ALL'`） | 型（新規） | 「この枠だけ」「このラウンド以降」「すべてのラウンド」。名前を変更するとき、起点の枠と同じ旧名の、どの枠まで変えるか |
| 名前変更の計画 | Rename Plan | `RenamePlan` | VO（新規） | 範囲ごとに、変更される枠・名簿への追加と除外・欠席の記録・拒否の理由を求める保存前の計算結果（`OpenPropagationPlan` と同じ位置づけ） |
| 旧名・新しい名前 | Original / New Name | `originalName`・`newName` | （属性） | 変更前・変更後の名前。「元の人」は旧名の人 |
| 名前変更の拒否 | Rename Rejection | `RenameRejection` | 型（新規） | 新しい名前が対象のラウンドで別の枠にいる／欠席として記録されている／名簿が上限、のいずれか。何も保存しない |
| 名前の変更を取り消す | undo rename | `RestoreRenameOperation` | 振る舞い（新規） | 5秒。枠・名簿・欠席の記録を変更前に戻す（`UndoRegistry` は直前の1件のみ保持） |
| 欠席者（定義の拡張） | Absent Player | `AbsentEntry` | VO | 名前を消して OPEN にした人に加え、「このラウンド以降」の名前変更の旧名の人。名簿には残る |
| 名簿への追加・除外 | roster add / remove | RPC `admin_rename_member`（保存の正） | 振る舞い | 追加＝新しい名前が名簿に無ければ末尾へ（名簿が空なら追加しない）。除外＝「すべてのラウンド」の旧名（欠席の記録も消える） |

## 既存の用語の変更
| 用語 | before | after |
|---|---|---|
| 名前を変更する（rename slot） | `MatchTable.renameSlot`。UC-022。名簿に無い名前は警告のみ | `MatchTable.renameSlot`（枠の置換のドメイン操作は不変）／運営の操作は `MatchTableEditService.renameSlot`（範囲・名簿・欠席・取り消し付き）。名簿に無い名前は「名簿に加わる」旨の警告 |
| 元に戻す（undo） | ラウンド切替・OPEN化・取込上書き | 名前の変更を追加 |
| ゲートウェイの結果 | `ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome` | `RenameMemberOutcome`・`RestoreRenameOutcome` を追加 |
