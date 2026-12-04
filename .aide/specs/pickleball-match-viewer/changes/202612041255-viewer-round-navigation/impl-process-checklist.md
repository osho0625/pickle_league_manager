# 工程チェック表

> impl-task-planning (aide-powers skill)「工程チェック表の生成（必須）」に従い、1工程=1行で生成した（変更WF 202612041255 フェーズ2 Step8 後半）。行キーはサブタスクID単位（サブタスクがない親タスクは親タスクID）。担当本人が自分の行のみを更新する。
> 入力は delta-task-list.md（親タスク26件・実装単位27件・W1〜W7）。
> ⏸ 保留 は run_test のみ（1件: D-019::run_test。pending-issues.md PENDING-001 の対象）。
> ➖ skip の write_test・run_test・quality_review は、非プログラム成果物・削除・コメントのみ・試験ファイル自体・組み立てのみ のタスクで、理由を output に記載した。
> 親タスク完了チェック行（`{親タスクID}::parent_check`）は、サブタスクを持つ親タスク（D-002・D-006・D-007）にだけ生成した。

## 状態凡例
- ⬜ todo : 未着手（初期状態）
- 🔄 in-progress : 実行中（担当本人が作業開始直後に設定）
- ✅ done : 完了（PASS。担当本人が output に結果サマリを記入）
- ❌ failed : 失敗（FAIL。担当本人が output にエラー／指摘を記入）
- ➖ skip : 対象外（生成時に確定。output に判定理由）
- ⏸ 保留 : 実行不能・実行見送りで未完了（理由と再開条件を output に記入。完了扱い（✅ done）にしない。pending-issues.md に解消項目を登録する。全工程 ✅ done／➖ skip の条件を満たさないため、解消するまで最終チェックに進めない）

## プログラムコードタスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-001::implement | D-001 | NextMatchFinder / scheduleOf | 実装 | ✅ done | 自己実行 | scheduleOf を追加（find・participantRound は不変）。 |
| D-001::write_test | D-001 | NextMatchFinder / scheduleOf | テスト実装 | ✅ done | 自己実行 | scheduleOf の試験8件を追加（標準表・休憩・欠席・OPEN割当・空・find との整合の不変条件）。 |
| D-001::run_test | D-001 | NextMatchFinder / scheduleOf | テスト実行 | ✅ done | 自己実行 | unit next-match-finder.test.ts 32件パス。構成: 設計観点を全て網羅。 |
| D-001::spec_review | D-001 | NextMatchFinder / scheduleOf | 設計準拠レビュー | ✅ done | 自己実行 | 設計（処理1〜3・事後条件・find 不変）と照合し差分0件。 |
| D-001::quality_review | D-001 | NextMatchFinder / scheduleOf | コード品質レビュー | ✅ done | 自己実行 | 命名・型・docstring・ダミー無し・eslint 0件。ERROR/WARNING 0。 |
| D-002-1::implement | D-002-1 | round-navigation / resolveRoundNavigation | 実装 | ✅ done | 自己実行 | 型3つ・NO_PINNED_ROUNDS・resolveRoundNavigation を実装。 |
| D-002-1::write_test | D-002-1 | round-navigation / resolveRoundNavigation | テスト実装 | ✅ done | 自己実行 | resolveRoundNavigation の試験（固定なし/あり/＝基準/範囲外/端/1ラウンド/RangeError/不変条件総当たり）。 |
| D-002-1::run_test | D-002-1 | round-navigation / resolveRoundNavigation | テスト実行 | ✅ done | 自己実行 | unit round-navigation.test.ts 28件パス。 |
| D-002-1::spec_review | D-002-1 | round-navigation / resolveRoundNavigation | 設計準拠レビュー | ✅ done | 自己実行 | 疑似手順1〜5・不変条件と照合し差分0件。 |
| D-002-1::quality_review | D-002-1 | round-navigation / resolveRoundNavigation | コード品質レビュー | ✅ done | 自己実行 | RangeError 以外の握りつぶし無し・eslint 0件。 |
| D-002-2::implement | D-002-2 | round-navigation / settlePinnedRound | 実装 | ✅ done | 自己実行 | settlePinnedRound を実装。 |
| D-002-2::write_test | D-002-2 | round-navigation / settlePinnedRound | テスト実装 | ✅ done | 自己実行 | settlePinnedRound の試験10件＋resolveRoundNavigation との整合。 |
| D-002-2::run_test | D-002-2 | round-navigation / settlePinnedRound | テスト実行 | ✅ done | 自己実行 | D-002-1 と同じ実行（28件パス）。 |
| D-002-2::spec_review | D-002-2 | round-navigation / settlePinnedRound | 設計準拠レビュー | ✅ done | 自己実行 | 処理1〜2と照合し差分0件（baseRound の小数は設計どおり未検査）。 |
| D-002-2::quality_review | D-002-2 | round-navigation / settlePinnedRound | コード品質レビュー | ✅ done | 自己実行 | ERROR/WARNING 0。 |
| D-003::implement | D-003 | ViewerHomeQuery（buildRound・settlePins・buildHome） | 実装 | ✅ done | 自己実行 | buildAll・AllView を削除。RoundView・HomeRoundCard・RoundBaseKind・buildRound・settlePins・buildHome 第3引数と roundCard を追加。基準は baseOfRound・baseOfHome の1か所。 |
| D-003::write_test | D-003 | ViewerHomeQuery（buildRound・settlePins・buildHome） | テスト実装 | ✅ done | 自己実行 | buildAll 7件を buildRound 12件に置換、roundCard 11件・settlePins 13件を追加（描画と整理の基準一致の総当たり含む）。 |
| D-003::run_test | D-003 | ViewerHomeQuery（buildRound・settlePins・buildHome） | テスト実行 | ✅ done | 自己実行 | unit viewer-home-query.test.ts 53件パス。既存 buildHome・buildPicker・欠席者の試験は変更なしで通過。 |
| D-003::spec_review | D-003 | ViewerHomeQuery（buildRound・settlePins・buildHome） | 設計準拠レビュー | ✅ done | 自己実行 | 処理の詳細・基準の決め方・インターフェース影響と照合し差分0件。依存方向（application→domain）違反なし。 |
| D-003::quality_review | D-003 | ViewerHomeQuery（buildRound・settlePins・buildHome） | コード品質レビュー | ✅ done | 自己実行 | eslint 0件・ダミー無し・if/else網羅OK。ERROR/WARNING 0（196行）。 |
| D-004::implement | D-004 | routing（parseHash） | 実装 | ✅ done | 自己実行 | ViewerRoute を home|round に。#/round と #/all を round に。 |
| D-004::write_test | D-004 | routing（parseHash） | テスト実装 | ✅ done | 自己実行 | #/round・#/all の期待と home 側の境界ケースを更新。 |
| D-004::run_test | D-004 | routing（parseHash） | テスト実行 | ✅ done | 自己実行 | unit routing.test.ts 13件パス（view-text と合わせ75件）。 |
| D-004::spec_review | D-004 | routing（parseHash） | 設計準拠レビュー | ✅ done | 自己実行 | 設計 after と一致。差分0件。 |
| D-004::quality_review | D-004 | routing（parseHash） | コード品質レビュー | ✅ done | 自己実行 | ERROR/WARNING 0。 |
| D-005::implement | D-005 | view-text（文言・describeRoundEntry・formatRoundPosition） | 実装 | ✅ done | 自己実行 | キー改名・削除・追加、describeRoundEntry・formatRoundPosition 追加、decideAutoScroll・AutoScrollState 削除。 |
| D-005::write_test | D-005 | view-text（文言・describeRoundEntry・formatRoundPosition） | テスト実装 | ✅ done | 自己実行 | 新キー・削除キー・describeRoundEntry・formatRoundPosition の試験を追加、decideAutoScroll の試験を削除。 |
| D-005::run_test | D-005 | view-text（文言・describeRoundEntry・formatRoundPosition） | テスト実行 | ✅ done | 自己実行 | unit view-text.test.ts パス（routing と合わせ75件）。「今ここ」走査も新キー対象で通過。 |
| D-005::spec_review | D-005 | view-text（文言・describeRoundEntry・formatRoundPosition） | 設計準拠レビュー | ✅ done | 自己実行 | キー表と一致。describeRoundEntry の戻りを名前付き interface（RoundEntryDescription）にした点のみ設計と形式が異なる（意味は同じ。差分設計への記録対象 SYNC-1）。 |
| D-005::quality_review | D-005 | view-text（文言・describeRoundEntry・formatRoundPosition） | コード品質レビュー | ✅ done | 自己実行 | ERROR/WARNING 0。 |
| D-006-1::implement | D-006-1 | render-round-nav / renderRoundNav | 実装 | ✅ done | 自己実行 | renderRoundNav を実装。端は aria-disabled・data-action なし、戻るは back があるときだけ。 |
| D-006-1::write_test | D-006-1 | render-round-nav / renderRoundNav | テスト実装 | ✅ done | 自己実行 | 実ブラウザ試験27件を作成（先頭/途中/最後/1ラウンド・属性・無効操作でフォーカス維持・位置・戻る・48px・8px・360/320px・コントラスト）。 |
| D-006-1::run_test | D-006-1 | render-round-nav / renderRoundNav | テスト実行 | ✅ done | 自己実行 | browser render-round-nav.browser.test.ts 27件パス。 |
| D-006-1::spec_review | D-006-1 | render-round-nav / renderRoundNav | 設計準拠レビュー | ✅ done | 自己実行 | 構造・id・aria-label・data-* を設計と照合し差分0件。import は application 型と presentation のみ。 |
| D-006-1::quality_review | D-006-1 | render-round-nav / renderRoundNav | コード品質レビュー | ✅ done | 自己実行 | eslint 0件・innerHTML 不使用（h()）・ERROR/WARNING 0。 |
| D-007-1::implement | D-007-1 | render-round / renderRound | 実装 | ✅ done | 自己実行 | renderRound を新設。名前・OPEN の表示部品を render-all-table.ts から移設（元ファイルの削除は D-013）。未開始バッジは isNotStarted かつ表示ラウンド1のときだけ。 |
| D-007-1::write_test | D-007-1 | render-round / renderRound | テスト実装 | ✅ done | 自己実行 | 実ブラウザ試験27件を作成（構造・コート行・「—」・休憩者・現在ラウンドの印・未開始・OPEN・自分の名前・空状態・切替部品・360/320px・6コート30ラウンド・マークアップ文字列）。旧 render-all-table の観点を引き継ぎ。 |
| D-007-1::run_test | D-007-1 | render-round / renderRound | テスト実行 | ✅ done | 自己実行 | browser render-round.browser.test.ts 27件パス。 |
| D-007-1::spec_review | D-007-1 | render-round / renderRound | 設計準拠レビュー | ✅ done | 自己実行 | 構造・属性・条件（▶/aria-current/data-current・未開始バッジ）・空状態を設計と照合し差分0件。navigation の値をそのまま使い再計算なし。 |
| D-007-1::quality_review | D-007-1 | render-round / renderRound | コード品質レビュー | ✅ done | 自己実行 | eslint 0件・innerHTML 不使用・ダミー無し。ERROR/WARNING 0。 |
| D-008::implement | D-008 | render-home（ラウンドカード） | 実装 | ✅ done | 自己実行 | nextCard の2経路を削除し roundCardElement・roundCardTitle を追加。card() にオプション（className・round）。リンクを #/round・現在ラウンドを見る →。本文の並びは設計どおり。 |
| D-008::write_test | D-008 | render-home（ラウンドカード） | テスト実装 | ✅ done | 自己実行 | リンクの期待を更新、Finished の期待を更新、ラウンドカード試験を追加（題・戻る名前・休憩/欠席バッジ・先頭/最後の無効・無し3種・320/360px）。 |
| D-008::run_test | D-008 | render-home（ラウンドカード） | テスト実行 | ✅ done | 自己実行 | browser render-home.browser.test.ts 42件パス（既存カードの試験は変更なしで通過）。 |
| D-008::spec_review | D-008 | render-home（ラウンドカード） | 設計準拠レビュー | ✅ done | 自己実行 | 変更対象4の after と照合し差分0件。renderHome のシグネチャ不変。 |
| D-008::quality_review | D-008 | render-home（ラウンドカード） | コード品質レビュー | ✅ done | 自己実行 | eslint 0件・未使用の nextCard を削除（デッドコード無し）。ERROR/WARNING 0。 |
| D-009::implement | D-009 | render-app（タブ・pinned・画面の分岐） | 実装 | ✅ done | 自己実行 | RenderDeps.pinned（必須）追加、タブを #/round に、contentScreen の画面分岐（bodyOf）、markScreenKind と data-view を削除、render-all の import を削除。 |
| D-009::write_test | D-009 | render-app（タブ・pinned・画面の分岐） | テスト実装 | ✅ done | 自己実行 | depsOf に pinned を追加、タブ・round 画面の期待に更新、data-view の4件を削除、固定表示・フォーカス維持（有効/無効ボタン）・320/360px の試験を追加。 |
| D-009::run_test | D-009 | render-app（タブ・pinned・画面の分岐） | テスト実行 | ✅ done | 自己実行 | browser render-app.browser.test.ts 36件パス（既存の Stale・設定エラー・ピッカー・フッターの試験は変更なしで通過）。 |
| D-009::spec_review | D-009 | render-app（タブ・pinned・画面の分岐） | 設計準拠レビュー | ✅ done | 自己実行 | 変更対象3と照合し差分0件（bodyOf の切り出しのみ SYNC-2 に記録）。ヘッダー・バナー・フッター・フォーカス復元・scrollTo は不変。 |
| D-009::quality_review | D-009 | render-app（タブ・pinned・画面の分岐） | コード品質レビュー | ✅ done | 自己実行 | eslint 0件・未使用 import 無し（renderAll を削除）。ERROR/WARNING 0。 |
| D-010::implement | D-010 | viewer handlers（ViewerUiState・show-round） | 実装 | ✅ done | 自己実行 | ViewerUiState を pinned のみに変更。show-round（属性検査つき）・pick-name 成功で home の固定を解除・hashchange で両方解除・refresh で settlePins を追加。スクロール系のリスナー・関数・定数と scrollToCurrentRound を削除。bindHandlers のシグネチャは不変。main.ts の ui と rerender は D-011 で対応。 |
| D-010::write_test | D-010 | viewer handlers（ViewerUiState・show-round） | テスト実装 | ✅ done | 自己実行 | handlers.browser.test.ts を書き換え。スクロール系の試験と補助を削除し、show-round（home と round のキー・空の pin で解除・不正な属性9種は無視・aria-disabled の端ボタンは無視）、pick-name 失敗時に固定を保つ、hashchange で両方解除、unbind 後の無視を追加。 |
| D-010::run_test | D-010 | viewer handlers（ViewerUiState・show-round） | テスト実行 | ✅ done | 自己実行 | browser handlers.browser.test.ts 26件パス。構成: 設計の試験観点を網羅。settlePins を呼ぶ refresh の実際の解除は統合試験（D-019 保留）と settlePins の単体試験で補う。 |
| D-010::spec_review | D-010 | viewer handlers（ViewerUiState・show-round） | 設計準拠レビュー | ✅ done | 自己実行 | delta-design-handlers.md の変更対象1・2と照合し差分0件。import は application と presentation のみ。 |
| D-010::quality_review | D-010 | viewer handlers（ViewerUiState・show-round） | コード品質レビュー | ✅ done | 自己実行 | eslint 0件・デッドコード無し・例外は guard でログ。試験はモック・skip・only なし。ERROR/WARNING 0。 |
| D-011::implement | D-011 | viewer main（ui の初期値・rerender） | 実装 | ✅ done | 自己実行 | main.ts の ui を pinned: NO_PINNED_ROUNDS に、rerender が pinned: ui.pinned を渡すよう変更。具象クラスの組み立ては不変。npm run typecheck と npm run build が成功。 |
| D-011::write_test | D-011 | viewer main（ui の初期値・rerender） | テスト実装 | ➖ skip | — | 組み立てのみのファイルで、専用の試験を置かない（program-structure.md 6章「テストを置かないファイル」）。型の整合は Step11 工程①の npm run typecheck・npm run build で確認 |
| D-011::run_test | D-011 | viewer main（ui の初期値・rerender） | テスト実行 | ➖ skip | — | 組み立てのみのファイルで、専用の試験を置かない（program-structure.md 6章「テストを置かないファイル」）。型の整合は Step11 工程①の npm run typecheck・npm run build で確認 |
| D-011::spec_review | D-011 | viewer main（ui の初期値・rerender） | 設計準拠レビュー | ✅ done | 自己実行 | delta-design-handlers.md 変更対象3と照合し差分0件。 |
| D-011::quality_review | D-011 | viewer main（ui の初期値・rerender） | コード品質レビュー | ✅ done | 自己実行 | eslint 0件。ERROR/WARNING 0。 |
| D-012::implement | D-012 | render-all 削除 | 実装 | ✅ done | 自己実行 | render-all.ts と render-all.browser.test.ts を削除。削除前後の検索で render-all を参照するファイルが 0 件。 |
| D-012::write_test | D-012 | render-all 削除 | テスト実装 | ➖ skip | — | 削除タスク。対象の試験ファイル（render-all.browser.test.ts）も削除するため、実行する試験・コード品質の対象が残らない。import の残りが 0 件であることは設計準拠レビューで検索して確認 |
| D-012::run_test | D-012 | render-all 削除 | テスト実行 | ➖ skip | — | 削除タスク。対象の試験ファイル（render-all.browser.test.ts）も削除するため、実行する試験・コード品質の対象が残らない。import の残りが 0 件であることは設計準拠レビューで検索して確認 |
| D-012::spec_review | D-012 | render-all 削除 | 設計準拠レビュー | ✅ done | 自己実行 | src・tests・mockups・scripts を検索し renderAll・render-all の参照が残っていないことを確認。差分0件。 |
| D-012::quality_review | D-012 | render-all 削除 | コード品質レビュー | ➖ skip | — | 削除タスク。対象の試験ファイル（render-all.browser.test.ts）も削除するため、実行する試験・コード品質の対象が残らない。import の残りが 0 件であることは設計準拠レビューで検索して確認 |
| D-013::implement | D-013 | render-all-table 削除 | 実装 | ✅ done | 自己実行 | render-all-table.ts と render-all-table.browser.test.ts を削除。名前・OPEN の表示部品は render-round.ts へ移設済み（D-007）。 |
| D-013::write_test | D-013 | render-all-table 削除 | テスト実装 | ➖ skip | — | 削除タスク（D-012 と同じ理由）。名前・OPEN の表示部品の移設完了（D-007）と import の残り 0 件を設計準拠レビューで確認 |
| D-013::run_test | D-013 | render-all-table 削除 | テスト実行 | ➖ skip | — | 削除タスク（D-012 と同じ理由）。名前・OPEN の表示部品の移設完了（D-007）と import の残り 0 件を設計準拠レビューで確認 |
| D-013::spec_review | D-013 | render-all-table 削除 | 設計準拠レビュー | ✅ done | 自己実行 | AllView・buildAll・renderAllTable・scroll-current・data-scroll-region の参照が src・tests に 0 件であることを検索で確認。差分0件。 |
| D-013::quality_review | D-013 | render-all-table 削除 | コード品質レビュー | ➖ skip | — | 削除タスク（D-012 と同じ理由）。名前・OPEN の表示部品の移設完了（D-007）と import の残り 0 件を設計準拠レビューで確認 |
| D-016::implement | D-016 | round-overview（コメントのみ） | 実装 | ✅ done | 自己実行 | round-overview.ts 14行のコメントを V-ALL→現在ラウンド（V-ROUND）に変更。コード不変。 |
| D-016::write_test | D-016 | round-overview（コメントのみ） | テスト実装 | ➖ skip | — | コード・試験を変えないコメントの修正のため、テスト実装は不要。run_test は既存の round-overview-builder.test.ts の実行で回帰を確認 |
| D-016::run_test | D-016 | round-overview（コメントのみ） | テスト実行 | ✅ done | 自己実行 | unit round-overview-builder.test.ts 11件パス。 |
| D-016::spec_review | D-016 | round-overview（コメントのみ） | 設計準拠レビュー | ✅ done | 自己実行 | コメントのみの変更で差分0件。 |
| D-016::quality_review | D-016 | round-overview（コメントのみ） | コード品質レビュー | ✅ done | 自己実行 | コメントの内容を確認（変更経緯・言い訳を含まない）。ERROR/WARNING 0。 |
| D-017::implement | D-017 | render-events（コメントのみ） | 実装 | ✅ done | 自己実行 | render-events.ts 64行のコメントを「全ラウンドの組み合わせを運営ページ内に表示する」に変更。コード不変。 |
| D-017::write_test | D-017 | render-events（コメントのみ） | テスト実装 | ➖ skip | — | コード・試験を変えないコメントの修正のため、テスト実装は不要。run_test は既存の運営ページ試験の実行で回帰を確認 |
| D-017::run_test | D-017 | render-events（コメントのみ） | テスト実行 | ✅ done | 自己実行 | browser render-events・render-edit・render-progress 48件パス。 |
| D-017::spec_review | D-017 | render-events（コメントのみ） | 設計準拠レビュー | ✅ done | 自己実行 | コメントのみの変更で差分0件。 |
| D-017::quality_review | D-017 | render-events（コメントのみ） | コード品質レビュー | ✅ done | 自己実行 | コメントの内容を確認（変更経緯・言い訳を含まない）。ERROR/WARNING 0。 |
| D-018::implement | D-018 | all-screens-theme.browser.test.ts | 実装 | ✅ done | 自己実行 | all-screens-theme.browser.test.ts: viewerDeps に pinned を追加、viewerAll を viewerRound に、別ラウンド固定・最後のラウンド・ラウンドカード（基準・休憩・欠席）の走査7件を追加。 |
| D-018::write_test | D-018 | all-screens-theme.browser.test.ts | テスト実装 | ➖ skip | — | 対象ファイル自体が試験のため、別のテスト実装工程は無い（編集は実装工程で行う） |
| D-018::run_test | D-018 | all-screens-theme.browser.test.ts | テスト実行 | ✅ done | 自己実行 | browser all-screens-theme.browser.test.ts 54件パス（今ここ無し・白背景・旧ダーク色なしの走査に新しい画面・状態を含む）。 |
| D-018::spec_review | D-018 | all-screens-theme.browser.test.ts | 設計準拠レビュー | ✅ done | 自己実行 | delta-design-tests.md 3 の行と照合し差分0件。 |
| D-018::quality_review | D-018 | all-screens-theme.browser.test.ts | コード品質レビュー | ✅ done | 自己実行 | eslint 0件・モック無し・命名規則どおり。ERROR/WARNING 0。 |
| D-019::implement | D-019 | handlers.integration.browser.test.ts（統合試験） | 実装 | ✅ done | 自己実行 | handlers.integration.browser.test.ts: ui と rerender を新しい形に、allCourts 3件を削除し、現在ラウンド画面の追従と固定（4件）、ラウンドカードの追従と固定（3件）の統合試験を追加。typecheck と lint は成功。実行はしない。 |
| D-019::write_test | D-019 | handlers.integration.browser.test.ts（統合試験） | テスト実装 | ➖ skip | — | 対象ファイル自体が試験のため、別のテスト実装工程は無い（編集は実装工程で行う） |
| D-019::run_test | D-019 | handlers.integration.browser.test.ts（統合試験） | テスト実行 | ⏸ 保留 | — | 試験用（ローカル）Supabase が必要な統合試験のため実行しない。作成・レビューまで行う。再開条件: Docker が使える PC で npx supabase start・db reset の後に npm run test:integration を実行して全件成功させる（dev-environment.md 10章）。pending-issues.md の PENDING-001 の対象（D-026 で追記）。完了扱い（done）にしない |
| D-019::spec_review | D-019 | handlers.integration.browser.test.ts（統合試験） | 設計準拠レビュー | ✅ done | 自己実行 | delta-design-tests.md 3 とタスクの変更内容（AC-014・015・016・021・025・026）と照合し差分0件。 |
| D-019::quality_review | D-019 | handlers.integration.browser.test.ts（統合試験） | コード品質レビュー | ✅ done | 自己実行 | eslint 0件・スタブ無し（実 Supabase 前提）。ERROR/WARNING 0。 |
| D-002::parent_check | D-002 | round-navigation（全サブタスク） | 親タスク完了チェック | ✅ done | 自己実行 | delta-object-design.md の round-navigation.ts 全項目（型3・定数・関数2）が実装済み。漏れ0件。 |
| D-006::parent_check | D-006 | render-round-nav（全サブタスク） | 親タスク完了チェック | ✅ done | 自己実行 | render-round-nav.ts の設計項目（シグネチャ・構造・無効の扱い・戻る）は全て実装済み。漏れ0件。 |
| D-007::parent_check | D-007 | render-round（全サブタスク） | 親タスク完了チェック | ✅ done | 自己実行 | render-round.ts の設計項目（シグネチャ・空状態・構造・条件・移設した表示部品）は全て実装済み。漏れ0件。 |

## 非プログラム成果物タスク

| 行キー | タスクID | タスク | 工程 | 状態 | 実行エージェント | output |
|--------|---------|--------|------|------|----------------|--------|
| D-014::implement | D-014 | viewer.css | 実装 | ✅ done | 自己実行 | 不要規則を削除し .round-* 規則を追加。色は変数のみ。contrast.test.ts 85件パス。 |
| D-014::write_test | D-014 | viewer.css | テスト実装 | ➖ skip | — | 非プログラム成果物（CSS）。専用の試験は無い。値は contrast.test.ts（変更なし）と D-018 が検査する。実装工程の output に contrast.test.ts の実行結果を記入 |
| D-014::run_test | D-014 | viewer.css | テスト実行 | ➖ skip | — | 非プログラム成果物（CSS）。専用の試験は無い。値は contrast.test.ts（変更なし）と D-018 が検査する。実装工程の output に contrast.test.ts の実行結果を記入 |
| D-014::spec_review | D-014 | viewer.css | 設計準拠レビュー | ✅ done | 自己実行 | 削除・変更・追加の表と照合し差分0件。.rest-names > span は維持。 |
| D-014::quality_review | D-014 | viewer.css | コード品質レビュー | ➖ skip | — | 非プログラム成果物（CSS）。専用の試験は無い。値は contrast.test.ts（変更なし）と D-018 が検査する。実装工程の output に contrast.test.ts の実行結果を記入 |
| D-015::implement | D-015 | base.css | 実装 | ✅ done | 自己実行 | .app[data-view='all'] を削除。contrast.test.ts 85件パス。 |
| D-015::write_test | D-015 | base.css | テスト実装 | ➖ skip | — | 非プログラム成果物（CSS）。同上 |
| D-015::run_test | D-015 | base.css | テスト実行 | ➖ skip | — | 非プログラム成果物（CSS）。同上 |
| D-015::spec_review | D-015 | base.css | 設計準拠レビュー | ✅ done | 自己実行 | 差分0件。 |
| D-015::quality_review | D-015 | base.css | コード品質レビュー | ➖ skip | — | 非プログラム成果物（CSS）。同上 |
| D-020::implement | D-020 | mockups/style.css | 実装 | ✅ done | 自己実行 | mockups/style.css から V-ALL 規則を削除し、viewer.css と同じ .round-* 規則を追加（変数のみ）。 |
| D-020::write_test | D-020 | mockups/style.css | テスト実装 | ➖ skip | — | 非プログラム成果物（使い捨てのモック）。実装の対象外 |
| D-020::run_test | D-020 | mockups/style.css | テスト実行 | ➖ skip | — | 非プログラム成果物（使い捨てのモック）。実装の対象外 |
| D-020::spec_review | D-020 | mockups/style.css | 設計準拠レビュー | ✅ done | 自己実行 | 設計表と照合し差分0件。src を参照していない。 |
| D-020::quality_review | D-020 | mockups/style.css | コード品質レビュー | ➖ skip | — | 非プログラム成果物（使い捨てのモック）。実装の対象外 |
| D-021::implement | D-021 | mockups/viewer-round.html（新規） | 実装 | ✅ done | 自己実行 | mockups/viewer-round.html を新規作成（5状態。無効は aria-disabled。実名・実キー無し）。 |
| D-021::write_test | D-021 | mockups/viewer-round.html（新規） | テスト実装 | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-021::run_test | D-021 | mockups/viewer-round.html（新規） | テスト実行 | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-021::spec_review | D-021 | mockups/viewer-round.html（新規） | 設計準拠レビュー | ✅ done | 自己実行 | 設計の5状態と照合し差分0件。src を参照していない。 |
| D-021::quality_review | D-021 | mockups/viewer-round.html（新規） | コード品質レビュー | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-022::implement | D-022 | mockups/viewer-home.html | 実装 | ✅ done | 自己実行 | viewer-home.html: タブ・リンクを現在ラウンドへ、次の試合カードをラウンドカード（← 位置 →）に置換、参考状態（別ラウンド休憩・欠席・現在ラウンドが基準）を追加。 |
| D-022::write_test | D-022 | mockups/viewer-home.html | テスト実装 | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-022::run_test | D-022 | mockups/viewer-home.html | テスト実行 | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-022::spec_review | D-022 | mockups/viewer-home.html | 設計準拠レビュー | ✅ done | 自己実行 | 設計表と照合し差分0件。mockups の html に viewer-all への参照は残っていない（検索で確認。D-025 の削除前に再確認する）。 |
| D-022::quality_review | D-022 | mockups/viewer-home.html | コード品質レビュー | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-023::implement | D-023 | mockups/viewer-state.html | 実装 | ✅ done | 自己実行 | viewer-state.html の補足を「現在ラウンド画面の空状態」に変更。 |
| D-023::write_test | D-023 | mockups/viewer-state.html | テスト実装 | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-023::run_test | D-023 | mockups/viewer-state.html | テスト実行 | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-023::spec_review | D-023 | mockups/viewer-state.html | 設計準拠レビュー | ✅ done | 自己実行 | 差分0件。 |
| D-023::quality_review | D-023 | mockups/viewer-state.html | コード品質レビュー | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-024::implement | D-024 | mockups/index.html | 実装 | ✅ done | 自己実行 | index.html の一覧を V-ROUND 現在ラウンド（viewer-round.html）に変更。 |
| D-024::write_test | D-024 | mockups/index.html | テスト実装 | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-024::run_test | D-024 | mockups/index.html | テスト実行 | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-024::spec_review | D-024 | mockups/index.html | 設計準拠レビュー | ✅ done | 自己実行 | 差分0件。 |
| D-024::quality_review | D-024 | mockups/index.html | コード品質レビュー | ➖ skip | — | 非プログラム成果物（使い捨てのモック） |
| D-025::implement | D-025 | mockups/viewer-all.html 削除 | 実装 | ✅ done | 自己実行 | mockups/viewer-all.html を削除。削除前に mockups の viewer-all 参照が 0 件であることを検索で確認。 |
| D-025::write_test | D-025 | mockups/viewer-all.html 削除 | テスト実装 | ➖ skip | — | 非プログラム成果物（使い捨てのモック）の削除 |
| D-025::run_test | D-025 | mockups/viewer-all.html 削除 | テスト実行 | ➖ skip | — | 非プログラム成果物（使い捨てのモック）の削除 |
| D-025::spec_review | D-025 | mockups/viewer-all.html 削除 | 設計準拠レビュー | ✅ done | 自己実行 | リンク切れなし。index.html・viewer-home.html・viewer-round.html・viewer-state.html を幅360pxのヘッドレス Chrome で開き、コンソールエラー無し・今ここ無し・白背景を確認。 |
| D-025::quality_review | D-025 | mockups/viewer-all.html 削除 | コード品質レビュー | ➖ skip | — | 非プログラム成果物（使い捨てのモック）の削除 |
| D-026::implement | D-026 | pending-issues.md への追記 | 実装 | ✅ done | 自己実行 | pending-issues.md の PENDING-001 に追記（既存の記述は不変・対応状況は未対応のまま）。最終更新の行を更新。 |
| D-026::write_test | D-026 | pending-issues.md への追記 | テスト実装 | ➖ skip | — | 非プログラム成果物（文書） |
| D-026::run_test | D-026 | pending-issues.md への追記 | テスト実行 | ➖ skip | — | 非プログラム成果物（文書） |
| D-026::spec_review | D-026 | pending-issues.md への追記 | 設計準拠レビュー | ✅ done | 自己実行 | タスクの変更内容と照合し差分0件。 |
| D-026::quality_review | D-026 | pending-issues.md への追記 | コード品質レビュー | ➖ skip | — | 非プログラム成果物（文書） |
