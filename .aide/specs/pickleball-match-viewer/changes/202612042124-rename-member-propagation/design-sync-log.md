# 設計同期の記録（変更WF 202612042124-rename-member-propagation）

> design-sync（Phase 4: 設計書の更新）の方針どおり、**ワークフロー実装中は差分設計書（本フォルダの delta-design*.md）を修正し、既存設計書はフェーズ最後の設計書反映（Step12）で更新する**。
> 記録内容: 起因・分類・変更内容・影響タスク・ユーザー承認状況。

## 記録（Step10 W1〜W4）

| ID | 起因（工程・タスク） | 分類 | 内容 | 修正した差分設計 | 影響タスク | ユーザー承認 |
|---|---|---|---|---|---|---|
| DS-1 | W2・D-002（実装） | 軽微（1クラス内） | 変更なしの `RenamePlan`（`isNoChange()`）の `scope` は、有効な範囲でなく**渡された範囲**をそのまま持つ（RPC の変更なしの戻り値 `scope: p_scope` と同じ）。設計は未記載だった | delta-design-domain-application.md A「実装で確定した補足」 | D-002（済）・D-007（W5。利用側） | 委任（「AIの判断で最後まで進めてよい」）による記録上の承認。個別承認なし |
| DS-2 | W2・D-002（実装・試験） | 軽微 | 拒否のときの `rosterAdds` ほか名簿・欠席の項目は参考値。共通ケース表は、拒否のケースでは `slots` と `rejection` だけを突き合わせる。`isNoChange()` は `slots` が空で判定する | 同上 | D-002（済） | 同上 |
| DS-3 | W4・D-008（実装） | 軽微 | `AdminRpcResultMapper.toFailure` が `name`・`rounds` を読むのは `NAME_ALREADY_IN_ROUND`・`NAME_ABSENT_IN_ROUND` のときだけ（C-1 の「`NAME_*` のとき」と C-2 #1 の記述のずれを解消） | delta-design-domain-application.md C-2 #1 | D-008（済） | 同上 |
| DS-4 | W1・D-016（実装） | 軽微 | `.choice-list .btn` の1ルールの中身を確定（`width: 100%; min-height: 56px; margin: 0 0 4px`）。新しい色・変数なし | delta-design-presentation.md E-2 | D-016（済） | 同上 |
| DS-5 | W1・D-017（pgTAP 08 作成） | 軽微 | pgTAP 08 の `plan` は 103（設計の目安80〜100より3件多い。共通ケース表と取り消しの検証を分けたため） | delta-design-db-rpc.md 3 | D-017（済） | 同上 |
| DS-6 | W1・D-017（実装） | 軽微（既知の制約の明記） | 起点が OPEN の競合（範囲を `SLOT` に強制）でも、新しい名前が名簿に無ければ名簿へ追加される。クライアントは取り消しを登録しない（`name` が null のため）ので、この名簿への追加は取り消せない。仕様は変えない（稀な競合のみ。名簿は設定画面で直せる） | delta-design-db-rpc.md 1.2 | D-017（済）・D-007・D-013（W5・W6。取り消しを登録しない規則は設計どおり） | 同上 |
| DS-7 | Step0 の再読込（change-requirements.md と delta-user-requirements.md の突き合わせ） | 軽微（要件の記述の不足。実装・DB・RenamePlan は設計どおりで変更なし） | UR-042 は「このラウンド以降」「すべてのラウンド」の拒否3種を述べていたが、change-requirements.md AC-003 と差分設計（RPC・RenamePlan）は名簿が100名で新しい名前を足せない拒否を「この枠だけ」でも行う。要件の記述に「この枠だけ」の名簿上限の拒否を追記して一致させた | delta-user-requirements.md（UR-042） | なし（実装は D-002・D-017 で設計どおり済み） | 同上 |

## 記録（Step10 W5〜W7）

| ID | 起因（工程・タスク） | 分類 | 内容 | 修正した差分設計 | 影響タスク | ユーザー承認 |
|---|---|---|---|---|---|---|
| DS-8 | W5・D-007（実装） | 軽微（1クラス内・設計の1行の変更） | `planRename` は起点が OPEN のとき `unchanged` でなく `direct` を返す。`unchanged` だと DLG-5 を閉じて入力を黙って捨てるため（起点が OPEN になるのは他の端末の先行 OPEN 化の競合のみ。従来の `renameSlot` は OPEN の枠への名前の入力を保存していた）。保存時に範囲を `SLOT` にする扱いは RPC・`RenamePlan.of` と同じ | delta-design-domain-application.md C-3「実装で確定した補足」 | D-007（済）・D-013（済。direct の経路で保存） | 委任（「AIの判断で最後まで進めてよい」）による記録上の承認。個別承認なし |
| DS-9 | W6・D-013（実装） | 軽微（設計の未記載点の確定） | `renameNoticeOf` の引数を `RenameTarget`（範囲・旧名・新しい名前・起点のラウンド）と `EditOutcome` に確定。変えた枠が0件なら通知しない。警告の文言の表を `Record<EditWarning, string \| null>` にし、`ABSENT_TEXT` も `handler-rename.ts` へ移して `handler-actions.ts` が import する（循環 import を避ける） | delta-design-presentation.md E-3「実装で確定した補足」 | D-013・D-014（済） | 同上 |
| DS-10 | W6・D-013（実装） | 軽微（設計の未記載点の確定） | DLG-9 の保存が通信の失敗（`action: retry`）のときは、ダイアログを開いたまま再試行できるようにする。拒否・競合などは設計どおり閉じる | delta-design-presentation.md E-5「実装で確定した補足」 | D-013（済） | 同上 |

## 全行を読み直した結果（Step0 の再読込）による差分設計の修正

- 全行を読めたもの: UC-022（62行）・system-requirements.md（187行）。矛盾・不足は見つからなかった（system-requirements.md 6.4「内部コード・スタックを画面に出さない」・6.1 の名簿の扱いは、DLG-9・失敗メッセージの設計と整合）。UC-022 の「AF-1 警告『名簿にない名前です』」「Undoトーストなし」は設計どおり Step12 で書き換える対象（delta-design.md「更新が必要な設計資料」に記載済み）。
- 全行を読めなかったもの（本セッションの読込範囲の制約。最終報告に記載）: infra-interface-design.md・gui-design.md・function-spec-admin-page.md・object-design-admin-page-application.md・object-design-admin-page-infrastructure.md・ubiquitous-language.md・program-structure.md・object-design-shared-logic-domain.md（.aide/specs 配下）・layered-architecture.md。W1〜W4 の実装で参照した範囲（前セッションで範囲読み済みの箇所と、実コードとの突き合わせ）では矛盾は見つからなかった。W5 以降の着手前に、残りを全行読んで確認すること。

## 後続タスクへの申し送り

- `RenamePlan.of` の拒否は、クライアントの事前判定（補助）。DB の判定が正（RPC の戻り値の `NAME_*`・`ROSTER_FULL`）。W5 の D-007 は、事前拒否と RPC 拒否の両方を同じ `AdminOperationError('Conflict', { code, conflict })` で扱うこと（`conflict` の `rounds` は整数の配列）。
- `RestoreRenameOperation.onSkipped` は、`skippedCount > 0` または `rosterRestored === false` のとき `skippedCount`（0 もありうる）で1回呼ぶ。D-013（handler-rename.ts）は `ctx.ui.undoSkipped = true` を立てるだけでよく、件数は使わない。
