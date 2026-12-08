# 差分設計（補足）: 受入基準との対応・設計判断・未決・懸念事項

> メインファイル: [delta-design.md](./delta-design.md) の補足（索引の「新規追加の設計」から参照）。change-delta-designer-prompt.md の標準セクションに無い補足で、後続（QA・タスク計画・ユーザー報告）のためにまとめた。

## 受入基準（AC-001〜082）と設計箇所の対応表
| AC | 設計箇所 |
|---|---|
| AC-001〜006（上部タブ・モード選択の廃止・イベント入口） | delta-gui-design.md G-1・G-2／delta-design-tabs-routing.md「変更 2」（render-admin-app.ts）・「新規」（render-tab-bars.ts）／delta-design-styles.md S-1 |
| AC-007〜010・076（公開ページとの連動・通信不可でも切替） | delta-object-design.md O-3（ModeService）・O-4-6（handler-tabs.ts）／delta-gui-design.md G-3（F23'・イベント制御表） |
| AC-011〜015・075・077（下部画面の記憶・復元・既定・端末だけ） | delta-object-design.md O-1・O-2・O-4-1／delta-design-tabs-routing.md「変更 3」（handlers.ts の `refresh`）「流れの確認」 |
| AC-016〜019（最初に開くタブ・初回の自動選択） | delta-object-design.md O-3（`selectInitial`・`RestoreResult`）／delta-design-tabs-routing.md「変更 4」「変更 7」 |
| AC-020〜025（練習の下部タブバー） | delta-gui-design.md G-4／delta-design-practice-ui.md「変更 1」「変更 2」／delta-design-styles.md S-2 |
| AC-026〜029（参加トグル） | delta-gui-design.md G-5／delta-design-practice-ui.md「変更 4」／delta-design-styles.md S-3 |
| AC-030〜036（⚙✐ゴミ箱） | delta-gui-design.md G-5／delta-design-practice-ui.md N-1・「変更 3」／delta-design-styles.md S-4 |
| AC-037〜042・078（個人設定は名簿の⚙） | delta-design-practice-ui.md N-3・「変更 3」・「変更 10」（removeMember）／delta-object-design.md O-4-5 |
| AC-043〜046（対戦設定は全体のみ） | delta-gui-design.md G-6／delta-design-practice-ui.md「変更 5」 |
| AC-047・048（全員参加の削除） | delta-design-practice-ui.md「変更 3」「変更 9」「変更 10」 |
| AC-049〜054（結果入力の1行） | delta-gui-design.md G-7／delta-design-practice-ui.md「変更 6」／delta-design-styles.md S-5 |
| AC-055〜059（結果あり/なし・結果を消すの削除） | delta-design-practice-ui.md「変更 6」「変更 9」「変更 10」 |
| AC-060〜065（保存状態） | delta-gui-design.md G-8／delta-design-practice-ui.md「変更 7」 |
| AC-066〜069（全消去の削除） | delta-gui-design.md G-9／delta-design-practice-ui.md「変更 1」「変更 9」／delta-design-tabs-routing.md「変更 2」「変更 4」 |
| AC-070〜074（回帰なし） | delta-design-tests-key.md T-5・T-3（白テーマ・コントラスト） |
| AC-079〜082（試験用ダミーのキー） | delta-design-tests-key.md T-4 |

## 設計判断（AI判断。ユーザーの事前承認〔質問13 の選択1〕の範囲内で、堅実でルール準拠の側を選んだ）
| # | 判断 | 理由・代替案 |
|---|---|---|
| D-T1 | 上部タブの選択はモード（`ModeService.current()`）と同じ値だけから決める。タブ専用の状態は持たない | 二重に持つと食い違う（approach.md）。代替: タブの状態を別に持ちモードと同期する → 同期の漏れが不具合になるため不採用 |
| D-T2 | 初回の自動選択は、サーバーが「未選択」と確認できたときだけ（ログイン応答、または再読み込み時の取得が `ConfirmedUnselected`）。取得に失敗したときは自動選択せず、「上のタブから選んでください」を出す | 本番の `kpc-yokohama`（交流戦）を練習で上書きしない（approach.md） |
| D-T3 | 上部タブは `.admin-header`（固定表示）の最下段に置く。ヘッダーの高さが約48px増える | 1操作でどの画面からも切り替えられる（AC-003）。代替: ヘッダーの外（画面と一緒にスクロール）→ 切り替えるたびに一番上へ戻る必要があり不採用。短い画面での本文の領域が減る点は懸念（D-C3） |
| D-T4 | モードの保存に失敗しても画面のモードは戻さず、保存待ちとして `online`・15秒ごとに再試行する。通知は info 1回（「通信できないため、…通信が戻ってから反映されます」） | AC-076（通信できなくても切り替わる）。代替: 失敗したら元のタブへ戻す → AC-076 に反する |
| D-T5 | ハッシュが反対側の画面を指していたら、`history.replaceState` で書き換える（履歴を増やさない）。対象は既知のハッシュだけ（空・不明な値は書き換えない） | 戻るボタンで反対側の画面に戻っても、すぐモード側へ戻される状態を避ける。履歴を汚さない |
| D-T6 | 練習の下部画面は `ui.practice.view`（状態）で持ち、ハッシュに出さない。復元はログイン直後・再読み込み後に1回（`restoredFor` で判定） | approach.md「ハッシュを増やさず既存どおり状態で切り替える」 |
| D-T7 | 設定タブに未保存の変更があるとき、上部タブの切替は DLG-8 を出し、確認するまでモードも画面も変えない | 通常のタブ移動（F14）と同じ保護。切り替えたあとでキャンセルされるとモードが食い違うため、モードを変える前に確認する |
| D-S1 | 保存状態バーは「送信しています…」「読み込んでいます…」も出さない（要素を作らない） | 成功の途中の状態で、うまくいっているときは何も出さない（Q2・AC-064）。approach.md が差分設計で確認するとした事項への回答 |
| D-P1 | 名簿の⚙の個人設定は、行の直下に開く（1度に1人）。設定の値・保存・組み合わせへの反映は変更しない | 個人設定の置き場所だけを移す（AC-039）。代替: ダイアログ → 練習の `<dialog>` は全消去の確認だけだった。DLG の追加は影響が大きいため不採用 |
| D-P2 | ⚙の相手の候補は名簿の全員（不参加を含む）。「相手は不参加のため…」の注記は出さない | C-3・C-8（AC-078・045） |
| D-P3 | 結果入力のペア名は1人1行の縦並び（2人で2行）。ドラムロールの最小幅を 72px → 56px にして名前の列を確保する | approach.md の留意（ペア名の並べ方を差分設計で決める）への回答。360px で名前の列が約74px になる |
| D-P4 | 運営ページの「結果あり/なし」の表示は出さない。公開ページの「結果なし」の表示（UR-063）・成績に数える規則は変えない | C-4・AC-055・070 |
| D-P5 | 下部タブバーの練習の項目は、`<button role="tab">`（`data-action="practice-view"`）。交流戦は `<a href>`。見た目は CSS で同じにする | 練習はハッシュを増やさない（approach.md）。同じ描画関数＋項目の一覧の違いで作る |
| D-X1 | `PracticeSyncService.clearAll`・`PracticeRecord.setAllParticipation`・`clearResult`・RPC・DB は残す | 端末に残る旧種別の未送信の変更を再送するため、本番DBを変更しないため（approach.md「残すもの」） |

## 未決事項
なし（C-1〜C-8 はユーザーの承認で確定済み）。

## 懸念事項（DONE_WITH_CONCERNS の根拠。ユーザー事前承認により報告のみで続行）
| # | 懸念 | 影響・対応 |
|---|---|---|
| D-C1 | **結果入力のペア名の「最大2行」**: 1人の名前が約4〜5文字（360px。320pxは約3文字）を超えると、その人の行が折り返して2行を超える。名前20文字は4〜5行になりうる | AC-052（「最大2行まで折り返し、省略しない」）は、通常の名前（約5文字まで）で満たす。長い名前では省略せず全文を出す（折り返す行数が増える）。実機（360px）で長い名前の見え方を確認するユーザー実施の試験項目を manual-test-plan に入れる（Step12） |
| D-C2 | **モード取得失敗時の画面**: 再読み込み時の `get_team` の失敗で「タブで選んでください」を出す新しい状態が増える | 自動選択しない（D-T2）ための設計。AC に直接の規定がなく、手動試験で確認する |
| D-C3 | **上部タブでヘッダーが約48px高くなる**: 練習のドラムロール（高さ144px）と合わせて、縦が短い端末で本文の領域が狭くなる | ヘッダーの固定表示を保つ判断（D-T3）。実機で確認し、問題があれば後続の変更で調整する |
| D-C4 | `handlers.ts` が約370行になる見込み（200行の目安を超える。設計 E-5 で容認済みの範囲） | 記憶・タブの処理は新規ファイルへ分けて増加を抑えた（delta-program-structure.md P-2） |
| D-C5 | 保存待ちのモードを永続的に再試行する（`Validation` などの恒久的な失敗でも15秒ごと） | `admin_set_mode` は検証失敗にならない設計で、通信失敗以外は想定しにくい。負荷は15秒に1回 |
| D-C6 | AC-079（混入検査の「リポジトリのファイル」が OK）の確認には、本番の運営PINの値が要る | 値を持つ人が実行する（delta-design-tests-key.md T-4）。AI は値を扱わない |
| D-C7 | approach.md（Phase 1）の「`.practice-participants`」等の古い規則の整理は対象外 | 触れない（YAGNI） |

## 完了条件の自己チェック（change-delta-designer-prompt.md）
- ファイル存在: delta-design.md（索引）・delta-design-tabs-routing.md・delta-design-practice-ui.md・delta-design-styles.md・delta-design-tests-key.md・delta-design-ac-decisions.md を作成済み。メインの「修正対象の差分設計」「新規追加の設計」は索引（リンク＋一行サマリ）。
- セクション網羅: 設計方針・新規追加・既存変更・GUI差分（delta-gui-design.md）・インターフェース影響サマリ・更新が必要な設計資料。
- 品質: 既存変更の各項目に before / after / 変更理由。シグネチャ変更（I-1〜I-12）は Grep で全呼び出し元を検索しサマリに記載（スコープ外のファイルを含む）。既存設計書は変更していない。before→after 形式を維持。

## 追補: 設計同期 （設計同期。Step11 動作確認 NG の差し戻し D-044〜D-046 と、ウェーブ実装中の設計との差。詳細は design-sync-log.md の DS 番号）
- D-C1（AC-052 の「最大2行」）: 実装は名前を省略しないことを優先し、行数で打ち切らない。長い名前は3行以上になる。Step11 の PPL-04 は行数で合否を判定せず観察にとどめた。要件と実装の差は pending-issues.md で管理する（DS-9）。
- 削除した人の名前（AC-076 に関連: 作成済みのラウンドの表示に名前が残る）: サーバーの名前スナップショットをクライアントの formerNames に持つ（DS-1〜DS-4）。
