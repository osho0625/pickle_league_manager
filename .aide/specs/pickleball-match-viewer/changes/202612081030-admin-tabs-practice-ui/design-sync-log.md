# 設計との差の記録（design-sync-log）
> 変更WF 202612081030-admin-tabs-practice-ui（fs-change-phase2-impl。Step11 後の設計同期）。
> 取り込み元: %TEMP%\tabs-d044-record.md・tabs-d045-record.md・tabs-d044-046-review.md（D-044〜D-046）、tabs-w1a〜w9-record.md・tabs-w*-review.md・tabs-w*-design-review.md（ウェーブ実装中の設計との差）、tabs-ci1-fix.md（統合試験の修正）、tabs-tri-a/b/c.md（動作確認 NG の切り分け）。
> 起因: Step11 動作確認で製品の不具合 PRR-11（名簿から削除した人がラウンドにいると「試合」が描画できない）と、下部タブの高さの差（PBN-05）が見つかり、ユーザー事前承認（質問13 選択1）のもと D-044〜D-046 として差し戻した。設計との差は差分設計書（delta-*.md）へ反映済み。既存設計書（main の設計）への反映は Step12（doc-sync）で行う。
> 反映先の見出し: delta-object-design.md O-10・O-4-6 の追補／delta-design-practice-ui.md「追補」／delta-gui-design.md G-12／delta-design-styles.md S-8／delta-design-tabs-routing.md「追補」／delta-design-ac-decisions.md「追補」／delta-design-tests-key.md「追補」。
## DS-1（D-045）名前の控え formerNames と displayNameOf
- 設計: 「名簿から削除した人は名前の控えを残す」（前回 WF の設計。前回 design-sync-log 154〜155 行で「PracticeRecord は持たない」とした差の延長）。クライアントの定義が無かった。
- 実装: `PracticeRecord.formerNames`（ID.value → 名前）と `displayNameOf(id)`（名簿 → 控え →「（削除した人）」。例外なし）、定数 `REMOVED_MEMBER_NAME` を追加。`removeMember` が控えに入れ、成績（scoredRecords）と saveRound の名前に使う。
- 分類: 中程度（domain・application・infrastructure・presentation の複数クラス）。設計漏れ（FAIL_DESIGN）。
- 対応: delta-object-design.md O-10-1、delta-design-practice-ui.md 追補を更新。
## DS-2（D-045）合成 ID
- 設計: サーバーの名前スナップショットは ID を持たず、クライアントでの対応が未定義。
- 実装: 名簿にいない名前に、名前から決まる uuid 形式の ID（先頭 `ffffffff`。FNV-1a 2 本）を割り当てる。同じ名前なら毎回同じ ID。名簿に同名の人がいれば名簿の ID が優先。サーバーには送らない。
- 分類: 軽微〜中程度（infrastructure 1 クラスと domain への ID 受け渡し）。設計漏れ。
- 対応: delta-object-design.md O-10-2。
## DS-3（D-045）作り直しで削除した人を外す
- 設計: 削除した人を含む最新ラウンドの「作り直し」の定めなし。
- 実装: `replaceLatestRound` は削除した人を参加者から外す（4 人未満は NOT_ENOUGH_PARTICIPANTS）。`forRedo` は名簿にいない人を外し、直前の配置に削除した人がいるときは previous=null。replayer は控えでも名前→ID を引く。
- 分類: 中程度。設計漏れ（最小の振る舞いを選んだ）。
- 対応: delta-object-design.md O-10-3。
## DS-4（D-044）「（削除した人）」の代替表示
- 設計: 「名簿にいない名前は ID なしで表示」（delta-design-practice-v2.md 34 行）。
- 実装: `displayName(roster, id)`。控えが無いときだけ「（削除した人）」。ID は出さない。D-045 の後は控え → 代替表示の順。
- 分類: 軽微（presentation 1 ファイル）。設計漏れ。
- 対応: delta-design-practice-ui.md 追補、delta-gui-design.md G-12。
## DS-5（D-046）.tabbar button の line-height
- 設計: 練習と交流戦の下部タブは同じ見た目（AC-021）。CSS は S-2。
- 実装: `.tabbar button { line-height: inherit; }` を追加。練習（button）と交流戦（a。本文の 1.5 を継承）の高さが 1〜2px（CI で 65px 前後）違っていた。
- 分類: 軽微。設計漏れ（CSS の継承の差）。
- 対応: delta-design-styles.md S-8、delta-gui-design.md G-12。試験: admin-layout.browser.test.ts（差 1px 以内）。
## DS-6（W4b。D-031/D-034）通知を setTimeout(0) で hashchange の後に出す
- 設計: 「順序の確認」（hashchange が ui.notice=null にするため通知がその後であること）。方式は未指定。
- 実装: `reportModeOutcome` が通知を `setTimeout(0)` で次のタスクへ遅らせる。待つ間にログアウトしていたら出さない。Communication は info、それ以外は error。
- 分類: 軽微（1 クラス内の方式）。設計漏れ。
- 対応: delta-object-design.md O-4-6 の追補（O-10）。
## DS-7（W2a。D-006）flush の未選択時の mode
- 設計: ok:true の mode の決め方を明記していない（SelectableMode が必要）。
- 実装: current が match 以外なら 'practice' を返す。保存待ちが無いので呼び出し元は使わない。レビューは妥当（Low: 値に意味が無いことをコメントに書くとよい）。
- 分類: 軽微。設計漏れ。
- 対応: delta-object-design.md O-10-4、delta-design-tabs-routing.md 変更 8。
## DS-8（CI 1。統合試験の修正）空ハッシュは書き換えない
- 設計: D-T5「空・不明な値は書き換えない」（routing.ts isKnownAdminHash）。
- 実装: 製品は設計どおり。統合試験 reload_restoresServerModeAndRememberedMatchScreen の最終行が `'#/share'` を期待していたのが誤りで、mountAdmin が起動時にハッシュを空にするため `''` に直した。handlers.browser.test.ts に空ハッシュ＋共有の記憶の試験を追加（AC-012）。
- 分類: 試験側の誤り（FAIL_IMPL 相当。設計は変更しない）。設計の明確化として注記。
- 対応: delta-design-tabs-routing.md 追補。
## DS-9（W8 ほか。AC-052）「2行まで」より名前を省略しないことを優先
- 設計: AC-052 は「名前のところだけが最大2行まで折り返し、省略されない」。delta-design-ac-decisions.md D-C1 が既知の懸念として「長い名前では省略せず全文を出す（行数が増える）」とした。
- 実装: 行数で打ち切らない。幅 360px で約5文字を超える名前は3行以上になる。試験は行数を見ない。PPL-04 も行数で合否を判定しない。
- 分類: 軽微（要件と実装の差。ユーザー判断が必要）。
- 対応: delta-design-ac-decisions.md・delta-design-styles.md S-8・delta-gui-design.md G-12 に明記。pending-issues.md で管理。
## DS-10（W2a。D-006）打ち切られた保存の結果
- 実装: AdminOperationError('Unexpected') の ok:false。inflight・desired に触れない。設計の「呼び出し元は使わない」に沿う。分類: 軽微。対応: delta-object-design.md O-10-4。
## DS-11（W2c。D-027）画面名の記憶の検証
- 設計: 画面名は上限（20 文字超は不正）だけを明記。他チーム・他タブの値は保つ。
- 実装: 空文字も不正（1〜20 文字）。save は他チームの壊れた部分を sanitize して形が正しい画面名だけ残す。壊れた JSON は load で警告ログ（種別のみ）、削除しない。分類: 軽微。対応: delta-object-design.md O-10-5。
## DS-12（W3b。D-030）clearBottomScreenMemory
- 実装: 試験補助 admin-handler-kit が `clearBottomScreenMemory()` を export し、createHandlerKit の開始時にも呼ぶ（試験間の持ち越し防止）。分類: 軽微。対応: delta-design-tests-key.md 追補、delta-object-design.md O-10-5。
## DS-13（W4b。D-031）handler-tabs の再押し・entryHash・未保存設定の判定
- 実装: 未保存設定の判定は `ctx.snapshot()`。同じタブの再押しは、交流戦で hash が #/events のときだけ記憶した画面へ移り、練習は何もしない。entryHash は練習なら #/practice、他は交流戦の記憶した画面（なければ #/progress）。AC-009 は switchTab を通らないことを試験。分類: 軽微。対応: delta-object-design.md O-10。
## DS-14（W5a。D-020）isPractice の判定
- 実装: 「route==='practice' かつ モード未確定なら appScreen」を `isModeUnresolved` で実装。練習の下部タブの高さ 56px の試験は D-039（CSS）の範囲として W5a では入れなかった。分類: 軽微。対応: delta-design-tabs-routing.md 追補。
## DS-15（W1c。D-017）render-practice-round の補助関数 present
- 実装: 設計に無い非公開関数 `present`（null 除去）を追加した。分類: 軽微。対応: delta-design-practice-ui.md 追補。
## DS-16（W5b・W6a・W6fix。D-032/D-033/D-034）handlers の再試行・unbind
- 実装: 15 秒の再試行は定数 MODE_RETRY_TICKS=15。unbind で stopStandingsRefresh を呼ぶ（W6fix で追加。試験 afterUnbind_standingsRefreshStops）。login は `void ...then(...)` を if 文で書いた（lint 回避）。分類: 軽微。対応: delta-design-tabs-routing.md 追補。
## DS-17（W1b・W2b）マークアップ名の試験を削除
- 実装: PracticeMemberName が `<` を拒否するため、名前のマークアップの試験は入力できず削除した（名前は textContent で入れる実装は変更なし）。分類: 軽微。対応: delta-design-tests-key.md 追補。
## DS-18（W7。D-036）統合試験の AC-012 の再現方法
- 実装: main.ts の onTeamLoggedIn を直接呼べないため、restoreFromServer と hashchange の送出で同じ流れを再現した。分類: 軽微。対応: delta-design-tests-key.md 追補。
## 設計との差なしと確認した項目
- W3a（D-015/D-016）、W4a（D-019）、W6b（D-021/D-023/D-037 の CSS。ただし contrast.test の複合セレクター更新は D-040 で実施）、W8（D-039）、W9（D-040/D-041/D-043。タスクの対象パスは tests/presentation/practice-flow.browser.test.ts）は設計どおり。
## 未同期として残すもの
- D-044/D-045 の独立レビューの Low（削除した人と同じ名前への改名で読み込みが失敗しうる／formerNames が消えない／3段フォールバックの二重実装）: pending-issues.md に登録（設計・コードの変更は行わない）。
- 既存設計書（main の設計）への反映: Step12（doc-sync）。
- 動作確認試験書（manual-test-plan 系）: Step11 で作成した testing/ の試験書が対象。D-044/D-045 の「削除した人」の動作確認は PRR-11 が対象で、最終 run で OK。
