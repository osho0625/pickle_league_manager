# ドキュメントインデックス: pickleball-match-viewer

## ドキュメント一覧

| ファイル名 | 用途 | 作成タイミング | ステータス |
|---|---|---|---|
| [session-notes.md](./session-notes.md) | ヒアリング・探索サイクルの構造化記録（確定事項・検討中・技術調査依頼・提案事項（AI代行判断 A1〜A16）・却下事項） | 企画フェーズ1・2 | ✅ 完了 |
| [planning-proposal.md](./planning-proposal.md) | 開発企画書（成功基準・技術的裏付け・難易度・運用コスト・リスクを追記した探索サイクル後の版）（変更WF 202612021415 で名簿・取込検証・全コート一覧・白テーマ・「今ここ」の文字の記述を改訂） | 企画フェーズ1・2 | ✅ 完了 |
| [user-profile.md](./user-profile.md) | ユーザープロファイル（ドメイン知識・プログラミング・システム/インフラの3軸評価） | 企画フェーズ1 | ✅ 完了 |
| [handover-notes.md](./handover-notes.md) | 設計ワークフローへの引き継ぎメモ（注意点・意思決定の経緯・妥協点・未解決の技術課題・ユーザー技術レベルの所感・代行判断A1〜A16の一覧）（企画時点の履歴。変更WF 202612021415 で、名簿の自動作成・OPEN の伝播などで現行仕様ではなくなった記述への履歴注記を追加） | 企画フェーズ3 | ✅ 完了 |
| [tech-investigation/supabase-free-tier-and-realtime.md](./tech-investigation/supabase-free-tier-and-realtime.md) | Supabase 無料枠の制限と「今ここ」同期方式（Realtime＋ポーリング併用）の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [tech-investigation/admin-pin-protection.md](./tech-investigation/admin-pin-protection.md) | 運営PIN保護の方式（RLS＋SECURITY DEFINER RPC＋ハッシュ化PIN）の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [tech-investigation/xlsx-import-library.md](./tech-investigation/xlsx-import-library.md) | xlsx/CSV 取込ライブラリ（SheetJS 等）のライセンス・サイズ・導入方法の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [tech-investigation/qrcode-library.md](./tech-investigation/qrcode-library.md) | QRコード生成ライブラリ（qrcode 等）の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [tech-investigation/github-pages-hosting.md](./tech-investigation/github-pages-hosting.md) | GitHub Pages での静的公開（ビルド・ベースパス・制限）の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [user-requirements.md](./user-requirements.md) | ユーザー要件定義書（MoSCoW分類・EARS構文。目的と手段の分離の判定根拠を含む）（変更WF 202612021415 で UR-033〜036 を追加し、UR-005・011・012・013・017・019・027 と用語定義〔名簿・欠席者〕を改訂）（変更WF 202612041255 で UR-001・002・005 を改訂、UR-034 を廃止〔Won't へ〕、UR-037・038〔ラウンドの前後切替・基準への戻り・追従〕と用語〔表示ラウンド・基準ラウンド・固定表示〕を追加）（変更WF 202612041629 で UR-001 を改訂〔コート一覧の表の形〕、UR-039〔アプリのアイコン〕・UR-040〔省略した名前の全文確認〕と用語〔マス・アプリのアイコン〕を追加）（変更WF 202612042124 で UR-017 を改訂、UR-035・036 に追記、UR-041〔名前の変更の範囲選択〕・UR-042〔拒否〕・UR-043〔取り消し〕と用語〔名簿・欠席者〕を改訂）（変更WF 202612051511 でUR-030 を練習だけ例外にし、UR-004・018・021・031 に注記、UR-044〜051 と用語7つ〔練習会・練習の名簿・練習のラウンド・ペア種類・対戦種類・固定ペア・アップロード〕・判定根拠を追加）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ1 | ✅ 完了 |
| [tech-references/user-hints.md](./tech-references/user-hints.md) | ユーザーヒント（一例として分離した技術候補: SheetJS・qrcode・Vite/GitHub Actions・bcrypt・Realtime+ポーリング・新方式公開キー） | 設計フェーズ1 | ✅ 完了 |
| [system-requirements.md](./system-requirements.md) | システム要件定義書（技術スタック・データ管理・セキュリティ・非機能要件・エラーハンドリング・ログ出力方針・制限事項・外部依存）（変更WF 202612021415 で名簿の項目〔`roster_members`・`absent_from_round`〕・取込検証〔名簿の上限100名〕・ログ例を改訂）（変更WF 202612041629 でアイコン画像の作成〔Playwright の用途〕・容量の上限・コミット方針を 2.2・5.1・8.1・9.1 に追記）（変更WF 202612042124 で 3.2〔名簿の更新方法〕・6.1〔名前変更の拒否〕・6.3〔競合に拒否3種〕・7.2 を改訂）（変更WF 202612051511 で練習の内容の端末保存・`practice_sessions`・練習会の上限・アップロード/削除のPIN・性能・CSV読み取りを追記）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ2 | ✅ 完了 |
| [dev-environment.md](./dev-environment.md) | 開発実行環境定義書（Node.js/npm環境、SheetJSのvendoring手順、環境変数・秘密情報管理、.gitignore方針、10章: ローカル Supabase〔Docker・`supabase start`〕によるDB試験・統合試験の手順。マイグレーションは10本〔変更WF 202612021415 で2本、変更WF 202612042124 で1本、変更WF 202612051511 で1本追加〕）（変更WF 202612041629 で `npm run make:icons`・Playwright の用途・check:dist のアイコン検査を追記）（変更WF 202612051511 でマイグレーション10本・pgTAP 9ファイル・練習の試験を追記） | 設計フェーズ2 | ✅ 完了 |
| [development-plan.md](./development-plan.md) | 開発計画書（要件整合性検証済み。プロジェクト概要・開発プロセス・最終成果物・技術スタックまとめ・リスクと対策・マイルストーン）（変更WF 202612021415 で 8章を追加）（変更WF 202612041255 で 9章を追加）（変更WF 202612051511 で10章を追記） | 設計フェーズ3 | ✅ 完了 |
| [system-architecture.md](./system-architecture.md) | システム構成設計書（アーキテクチャ図・アクティビティ図3点・ブロック図・設計判断記録・技術参考資料一覧）（変更WF 202612021415 で名簿の自動作成・OPEN の伝播・白テーマの設計判断を追加）（変更WF 202612041255 でラウンド切替の設計判断・表示UIのブロック説明を追加）（変更WF 202612051511 で練習機能の追記〔構成は不変〕） | 設計フェーズ4 | ✅ 完了 |
| [program-artifact-list.md](./program-artifact-list.md) | プログラム成果物リスト（viewer-page / admin-page / shared-logic / supabase-schema-and-rpc の4件。設計モデル方針は暫定、phase7で確定。後続フェーズの設計対象母集合） | 設計フェーズ4 | ✅ 完了 |
| [tech-references/vite-multi-page-structure.md](./tech-references/vite-multi-page-structure.md) | Viteマルチページ構成・プラットフォーム規定構成（ディレクトリ構成・base設定） | 設計フェーズ4 | ✅ 完了 |
| [tech-references/match-time-calculation.md](./tech-references/match-time-calculation.md) | 試合時刻・休憩者の計算ロジック（パラメータ・計算式） | 設計フェーズ4 | ✅ 完了 |
| [tech-references/csv-column-format.md](./tech-references/csv-column-format.md) | 取込専用CSVの列構成・区切り文字・OPEN表記 | 設計フェーズ4 | ✅ 完了 |
| [gui-design.md](./gui-design.md) | GUI設計書（画面一覧15件・画面構成・遷移図・遷移フロー・イベント制御表・状態遷移図・共通UIルール・Must要件対応表。スマホ最優先の高コントラスト設計。設計フェーズ6のUC分析で A-IMPORT・DLG-1 に上書き事前注意・Undoを追加反映）（変更WF 202612021415 で白テーマ〔4.2 配色・コントラスト〕・V-ALL の行列表・名簿の自動作成・OPEN の伝播・欠席者の表示・「今ここ」の文字の廃止を反映）（変更WF 202612041255 で V-ALL を V-ROUND〔現在ラウンド〕に置き換え、ラウンド切替部品〔2.3.1〕・ラウンドカード・F18〜F21・固定表示のイベント制御・端のボタンの無効状態〔aria-disabled〕を反映）（変更WF 202612041629 で V-ROUND のコート一覧を表〔1コート1行・6列・1マス1名前・vs〕に変更、列幅の配分・title の制約〔4.7〕・4.10 アプリのアイコンを新設、5章・6章に UR-039・040 を追記）（変更WF 202612042124 で A-EDIT の名前変更の流れ・拒否・取り消し、DLG-5 の警告文言の改訂、DLG-9〔範囲選択〕・F15b・イベント制御表の追加、UR-041〜043 の対応を反映）（変更WF 202612051511 でV-PRACTICE・A-PRACTICE・A-PDLG〔画面一覧15件〕・2.15・2.16・3.5・4.11・UR-044〜051 の対応を追加）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ5 | ✅ 完了 |

| [usecases/usecase-list.md](./usecases/usecase-list.md) | ユースケース一覧（利用者3種・UC53件・網羅性チェック。簡易モード）（変更WF 202612071524 で UC-046〜053 を追加し、UC-011〜013・028・031 ほかの対応を改訂）（変更WF 202612021415 で UC-024 を廃止し、UC-001・004・005・006・014・015・018・020〜022・033 と UR-033〜036 の対応を改訂）（変更WF 202612041255 で UC-005 を改題し、UR-034 の廃止・UR-037・038 の対応を反映）（変更WF 202612042124 で UR-041〜043 の対応〔UC-022〕を追加）（変更WF 202612051511 でUC-040〜045 と UR-044〜051 の対応を追加〔UC45件〕）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-001.md](./usecases/usecase-UC-001.md) | UC-001 実現プロセス＋ユーザビリティ評価: 自分の名前を選んで、次の試合（時刻・コート・パートナー・相手）と休憩を確認したい（変更WF 202612041255 で自分の前後のラウンドの切替〔AF-5〕を追加） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-002.md](./usecases/usecase-UC-002.md) | UC-002 実現プロセス＋ユーザビリティ評価: 前回選んだ名前のまま開いて、操作なしで次の試合を確認したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-003.md](./usecases/usecase-UC-003.md) | UC-003 実現プロセス＋ユーザビリティ評価: 選んだ名前をやめて、別の名前に選び直したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-004.md](./usecases/usecase-UC-004.md) | UC-004 実現プロセス＋ユーザビリティ評価: 自分の名前が試合表に無いとき、欠席または未登録だと分かりたい（変更WF 202612041255 で V-ALL の参照を V-ROUND に改訂） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-005.md](./usecases/usecase-UC-005.md) | UC-005 実現プロセス＋ユーザビリティ評価: 現在ラウンドの組み合わせと試合時刻を確認し、前後のラウンドも見たい（変更WF 202612041255 で「現在ラウンドの組み合わせと試合時刻を確認し、前後のラウンドも見たい」に全面改訂。行列表・自動スクロールを廃止）（変更WF 202612041629 でコート一覧の表形式化を追記） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-006.md](./usecases/usecase-UC-006.md) | UC-006 実現プロセス＋ユーザビリティ評価: 現在進行中のラウンド（今ここ）を把握したい（変更WF 202612041255 で現在ラウンドの印の画面を V-ROUND に改訂） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-007.md](./usecases/usecase-UC-007.md) | UC-007 実現プロセス＋ユーザビリティ評価: 表示している試合表の新しさ（最終更新時刻）を確認したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-008.md](./usecases/usecase-UC-008.md) | UC-008 実現プロセス＋ユーザビリティ評価: 通信が不安定でも、最新の状態に自動で追いつきたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-009.md](./usecases/usecase-UC-009.md) | UC-009 実現プロセス＋ユーザビリティ評価: 表示できないとき、原因と次にすることを知りたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-010.md](./usecases/usecase-UC-010.md) | UC-010 実現プロセス＋ユーザビリティ評価: QRコードを読み取って閲覧ページを開きたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-011.md](./usecases/usecase-UC-011.md) | UC-011 実現プロセス＋ユーザビリティ評価: 運営PINでログインして、運営操作を有効にしたい（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-012.md](./usecases/usecase-UC-012.md) | UC-012 実現プロセス＋ユーザビリティ評価: PINを間違えたとき、残り回数とロック状況を知って再試行したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-013.md](./usecases/usecase-UC-013.md) | UC-013 実現プロセス＋ユーザビリティ評価: 運営ログアウトして、操作権限を手放したい（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-014.md](./usecases/usecase-UC-014.md) | UC-014 実現プロセス＋ユーザビリティ評価: 試合表（CSVまたはxlsx）を取り込んで、全員に表示したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-015.md](./usecases/usecase-UC-015.md) | UC-015 実現プロセス＋ユーザビリティ評価: 取込前に、試合表の問題（列欠け・コート超過・名簿に無い名前・文字化け）を知りたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-016.md](./usecases/usecase-UC-016.md) | UC-016 実現プロセス＋ユーザビリティ評価: 同じイベントへ試合表を再アップロードし、画面上の修正を破棄して上書きしたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-017.md](./usecases/usecase-UC-017.md) | UC-017 実現プロセス＋ユーザビリティ評価: 現在ラウンドを前後に1つずつ切り替えて、全員の画面に反映したい（変更WF 202612041255 で参加者側の反映〔基準を見ている人だけ追従〕を追記） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-018.md](./usecases/usecase-UC-018.md) | UC-018 実現プロセス＋ユーザビリティ評価: 現在ラウンドを任意のラウンド（未開始を含む）へ直接切り替えたい（変更WF 202612041255 で参加者側の反映を追記） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-019.md](./usecases/usecase-UC-019.md) | UC-019 実現プロセス＋ユーザビリティ評価: 誤って切り替えた現在ラウンドを、すぐ元に戻したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-020.md](./usecases/usecase-UC-020.md) | UC-020 実現プロセス＋ユーザビリティ評価: 欠席者の名前を消して、その枠をOPENにしたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-021.md](./usecases/usecase-UC-021.md) | UC-021 実現プロセス＋ユーザビリティ評価: OPENの枠に、休憩者の中から1名を割り当てたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-022.md](./usecases/usecase-UC-022.md) | UC-022 実現プロセス＋ユーザビリティ評価: 試合表の名前を別の名前に変更したい（変更WF 202612042124 で範囲選択〔AF-4〕・拒否〔AF-5〕・取り消し〔AF-6〕を追加し、名簿に加わる旨の警告に改訂） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-023.md](./usecases/usecase-UC-023.md) | UC-023 実現プロセス＋ユーザビリティ評価: 試合の長さ・コート数・開始時刻・チーム名を変更したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-024.md](./usecases/usecase-UC-024.md) | UC-024 実現プロセス＋ユーザビリティ評価: チームの名簿を登録・変更したい（表示名の使用を促されたい） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-025.md](./usecases/usecase-UC-025.md) | UC-025 実現プロセス＋ユーザビリティ評価: 新しい交流戦（イベント）を作成したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-026.md](./usecases/usecase-UC-026.md) | UC-026 実現プロセス＋ユーザビリティ評価: 参加者に表示する現在のイベントを選びたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-027.md](./usecases/usecase-UC-027.md) | UC-027 実現プロセス＋ユーザビリティ評価: 過去のイベントの試合表を見返したい（変更WF 202612041255 で「全コート一覧と同形式」の参照を改訂） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-028.md](./usecases/usecase-UC-028.md) | UC-028 実現プロセス＋ユーザビリティ評価: 参加者に閲覧ページのQRコードとURLを提示したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-029.md](./usecases/usecase-UC-029.md) | UC-029 実現プロセス＋ユーザビリティ評価: 交流戦の前日に、公開ページが動くことを確認したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-030.md](./usecases/usecase-UC-030.md) | UC-030 実現プロセス＋ユーザビリティ評価: 確定前の取込・設定変更・イベント切替を、保存せずに中止したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-031.md](./usecases/usecase-UC-031.md) | UC-031 実現プロセス＋ユーザビリティ評価: PINが無効と判定されたとき、再ログインして作業を続けたい（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-032.md](./usecases/usecase-UC-032.md) | UC-032 実現プロセス＋ユーザビリティ評価: 保存に失敗したとき、原因を知って再試行したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-033.md](./usecases/usecase-UC-033.md) | UC-033 実現プロセス＋ユーザビリティ評価: 不正な入力（空・範囲外・形式違い）を、保存前に拒否されたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-034.md](./usecases/usecase-UC-034.md) | UC-034 実現プロセス＋ユーザビリティ評価: 他の運営者が行った変更を、自分の画面でも確認したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-035.md](./usecases/usecase-UC-035.md) | UC-035 実現プロセス＋ユーザビリティ評価: 作業中にブラウザを閉じたりリロードしても、保存済みの内容が失われないようにしたい（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-036.md](./usecases/usecase-UC-036.md) | UC-036 実現プロセス＋ユーザビリティ評価: 不具合が起きたとき、ログから状況を把握し、利用者から状況を聞き取りたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-037.md](./usecases/usecase-UC-037.md) | UC-037 実現プロセス＋ユーザビリティ評価: 修正版を、参加者・運営者へ容易に届けたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-038.md](./usecases/usecase-UC-038.md) | UC-038 実現プロセス＋ユーザビリティ評価: 運営以外の人に、試合表・設定を書き換えられない状態を保ちたい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-039.md](./usecases/usecase-UC-039.md) | UC-039 実現プロセス＋ユーザビリティ評価: 公開リポジトリ・公開ページに秘密情報が含まれていないことを確認したい | 設計フェーズ6 | ✅ 完了 |
| [usecases/usecase-UC-040.md](./usecases/usecase-UC-040.md) | UC-040 実現プロセス: 練習の名簿を作り、手直ししたい（変更WF 202612051511 で追加。UR-044）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 変更WF 202612051511 | ✅ 完了 |
| [usecases/usecase-UC-041.md](./usecases/usecase-UC-041.md) | UC-041 実現プロセス: 練習の組み合わせ（ペア）を自動で決め、手直ししたい（変更WF 202612051511 で追加。UR-045〜047）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 変更WF 202612051511 | ✅ 完了 |
| [usecases/usecase-UC-042.md](./usecases/usecase-UC-042.md) | UC-042 実現プロセス: 練習の点数を記録し、成績を見たい（変更WF 202612051511 で追加。UR-048）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 変更WF 202612051511 | ✅ 完了 |
| [usecases/usecase-UC-043.md](./usecases/usecase-UC-043.md) | UC-043 実現プロセス: 練習の内容を端末に保存し、続きから操作したい（変更WF 202612051511 で追加。UR-049） | 変更WF 202612051511 | ✅ 完了 |
| [usecases/usecase-UC-044.md](./usecases/usecase-UC-044.md) | UC-044 実現プロセス: 練習会をサーバーへアップロードし、読み込み・削除したい（変更WF 202612051511 で追加。UR-050） | 変更WF 202612051511 | ✅ 完了 |
| [usecases/usecase-UC-045.md](./usecases/usecase-UC-045.md) | UC-045 実現プロセス: 練習の組み合わせ・結果と通算成績を見たい（変更WF 202612051511 で追加。UR-051） | 変更WF 202612051511 | ✅ 完了 |
| [usecases/usecase-UC-046.md](./usecases/usecase-UC-046.md) | UC-046 実現プロセス: ログイン後に「練習」「交流戦」を選び、もう一方へ切り替えたい（選ぶと参加者の画面も切り替わる）（変更WF 202612071524 で追加）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 変更WF 202612071524 | ✅ 完了 |
| [usecases/usecase-UC-047.md](./usecases/usecase-UC-047.md) | UC-047 実現プロセス: チームのQR・URLで公開ページを開き、チームが決まらない・存在しない・削除済みのときに状況が分かりたい（変更WF 202612071524 で追加） | 変更WF 202612071524 | ✅ 完了 |
| [usecases/usecase-UC-048.md](./usecases/usecase-UC-048.md) | UC-048 実現プロセス: 運営が選んだ方（練習または交流戦）の内容だけを見たい。未選択のときは「まだ公開されていません」と分かりたい（変更WF 202612071524 で追加）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 変更WF 202612071524 | ✅ 完了 |
| [usecases/usecase-UC-049.md](./usecases/usecase-UC-049.md) | UC-049 実現プロセス: 練習の操作が自動で保存され、通信できなくても未送信として残り、回復後に送られてほしい（変更WF 202612071524 で追加）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 変更WF 202612071524 | ✅ 完了 |
| [usecases/usecase-UC-050.md](./usecases/usecase-UC-050.md) | UC-050 実現プロセス: 練習の名簿のトグルで参加者を入れ替え（途中参加・早退）、「次の試合を組む」で組み合わせを作りたい（変更WF 202612071524 で追加）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 変更WF 202612071524 | ✅ 完了 |
| [usecases/usecase-UC-051.md](./usecases/usecase-UC-051.md) | UC-051 実現プロセス: 練習の記録をすべて消したい（確認つき。1万試合を超えたら古い試合から消える）（変更WF 202612071524 で追加）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 変更WF 202612071524 | ✅ 完了 |
| [usecases/usecase-UC-052.md](./usecases/usecase-UC-052.md) | UC-052 実現プロセス: 公開ページのパドルを10回タップして開発者ページに入り、開発者PINでログインしたい（変更WF 202612071524 で追加） | 変更WF 202612071524 | ✅ 完了 |
| [usecases/usecase-UC-053.md](./usecases/usecase-UC-053.md) | UC-053 実現プロセス: チームを作成・一覧・表示名変更・運営PIN再設定・削除・QR表示したい（変更WF 202612071524 で追加） | 変更WF 202612071524 | ✅ 完了 |
| [usecases/usecase-analysis.md](./usecases/usecase-analysis.md) | ユースケース分析レポート（評価サマリー・改善提案・再評価・次フェーズへの申し送り）（変更WF 202612041255 で UC-005 の改題を反映）（変更WF 202612071524 で UC-046〜053 の評価を追記）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ6 | ✅ 完了 |

| [layered-architecture.md](./layered-architecture.md) | レイヤードアーキテクチャ設計書（設計モデル確定判定表・DDD採用判断・4層構成・成果物別セクション・依存ルール・依存性逆転・試験方針・申し送り）（変更WF 202612021415 で `AbsentEntry`・`OpenPropagationPlan`・`RosterExtractor` の追加を反映）（変更WF 202612041255 で viewer-page の関数部分にアプリケーション層の関数〔round-navigation.ts〕を追加）（変更WF 202612042124 でドメインの責務に `RenamePlan` を追記）（変更WF 202612051511 で`domain/practice/`・ポート・練習のアプリケーション層の追加を反映。確定構成・依存ルールは不変） | 設計フェーズ7 | ✅ 完了 |
| [ubiquitous-language.md](./ubiquitous-language.md) | ユビキタス言語辞書（初期版＋phase8で詳細化: クラス名・メソッド名との突き合わせ、追加用語、変更点）（変更WF 202612021415 で欠席者・出場者の一覧・OPEN の伝播・名簿の再定義・「現在ラウンド」の表示統一を反映）（変更WF 202612041255 で表示ラウンド・基準ラウンド・固定表示・ラウンドの移動先・自分の全ラウンドの予定と動詞4件を追加。V-ALL を V-ROUND に読み替え）（変更WF 202612041629 で用語「マス」「アプリのアイコン」を追加）（変更WF 202612042124 で名前の変更の範囲・名前変更の計画・名前変更の拒否・取り消し〔`RestoreRenameOperation`〕を追加し、欠席者・名簿の定義を拡張）（変更WF 202612051511 で練習の用語（約27語）を追加）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ7・8 | ✅ 完了 |
| [object-design-shared-logic-domain.md](./object-design-shared-logic-domain.md) | ドメイン層オブジェクト設計（shared-logic）: 共通の制約値（名前の長さ・禁止文字）、例外、値オブジェクト、Event・MatchTable集約、ドメインサービス3種、ポート3種（変更WF 202612021415 で `Roster`〔1つの一覧＋欠席者〕・`AbsentEntry`・`RosterExtractor`・`OpenPropagationPlan`・取込検証〔名簿照合の廃止・上限100名〕・`ParticipantRound.Absent` を反映）（変更WF 202612041255 で `NextMatchFinder.scheduleOf` を追加）（変更WF 202612042124 で `RenamePlan`〔`RenameScope`・`RenameRejection`〕と `MatchTable.slotRefsOf` を追加）（変更WF 202612051511 で練習のドメイン・ペア決め・ポートの設計、実装時の補足 DS を追記）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ8 | ✅ 完了 |
| [object-design-shared-logic-infrastructure.md](./object-design-shared-logic-infrastructure.md) | インフラ層（共通）オブジェクト設計: Supabase実装のリポジトリ・Realtime通知・クライアント生成（秘密キー拒否）・変換・エラー分類（変更WF 202612021415 で `SnapshotMapper.toRoster` の新旧の形の読み取りを反映）（変更WF 202612051511 で`SupabasePracticeSessionRepository`・`PracticeSessionMapper` を追記） | 設計フェーズ8 | ✅ 完了 |
| [object-design-viewer-page-application.md](./object-design-viewer-page-application.md) | 閲覧ページ アプリケーション層設計: ViewerSyncService（同期状態遷移表）・ViewerHomeQuery・ParticipantSelection・ポート（変更WF 202612021415 で `PickerView`〔1つの一覧〕・`AllView.courtCount` を反映）（変更WF 202612041255 で `buildAll`・`AllView` を廃止し、`buildRound`・`settlePins`・`RoundView`・`HomeRoundCard`・`buildHome` の拡張を反映）（変更WF 202612051511 で`PracticeViewerService` を追記） | 設計フェーズ8 | ✅ 完了 |
| [object-design-viewer-page-infrastructure.md](./object-design-viewer-page-infrastructure.md) | 閲覧ページ インフラ層設計: LocalStorageNameStore・BrowserVisibilityNotifier | 設計フェーズ8 | ✅ 完了 |
| [object-design-admin-page-application.md](./object-design-admin-page-application.md) | 運営ページ アプリケーション層設計: AdminSession・実行器・AdminWorkspace・取込/編集/切替/イベント管理サービス・UndoRegistry・ポート（変更WF 202612021415 で `AdminCommandGateway` の3操作の入れ替え・取込と OPEN 伝播・`RestoreOpenSlotsOperation` を反映）（変更WF 202612041255 で「V-ALL と同形式」の参照を改訂〔表示は変更なし〕）（変更WF 202612042124 で `renameSlot` の範囲・`planRename`・`EditOutcome` の4項目・`RestoreRenameOperation`・ゲートウェイ2操作・失敗コード3種を反映）（変更WF 202612051511 で練習のポート3・作業場・各サービスの設計を追記）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ8 | ✅ 完了 |
| [object-design-admin-page-infrastructure.md](./object-design-admin-page-infrastructure.md) | 運営ページ インフラ層設計: PIN付きRPCゲートウェイ・PIN保持・SheetJS解析・文字コード判定（変更WF 202612021415 で `importMatchTable`・`openSlotFromRound`・`restoreOpenSlots` の RPC 対応を反映）（変更WF 202612042124 で `renameMember`・`restoreRenameMember` の RPC 対応と `AdminRpcResultMapper` の16コードを反映）（変更WF 202612051511 で端末内保存・アップロード・CSV読み取り・乱数の設計を追記）（変更WF 202612071524 でトークン方式のゲートウェイ・練習の同期〔未送信キュー〕を反映）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ8 | ✅ 完了 |
| [object-design-dev-page.md](./object-design-dev-page.md) | 開発者ページ（dev-page）のオブジェクト設計: アプリケーション層・インフラ層・プレゼンテーション層（チーム管理・開発者PINログイン）（変更WF 202612071524 で新設） | 変更WF 202612071524 | ✅ 完了 |
| [function-spec-shared-logic.md](./function-spec-shared-logic.md) | 関数仕様書（shared-logic）: 時刻書式化・ログ・接続設定（変更WF 202612051511 で`formatLocalDate` を追記）（変更WF 202612071524 でチーム・練習の日付（JST）関連を反映）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ8 | ✅ 完了 |
| [function-spec-viewer-page.md](./function-spec-viewer-page.md) | 関数仕様書（閲覧ページ プレゼンテーション層）: 画面描画・ルーティング・ハンドラ・main（変更WF 202612021415 で `renderAllTable`〔行列表〕・「現在ラウンド」の文言・欠席者の表示を反映）（変更WF 202612041255 で関数一覧を18件から20件に改訂。`renderRound`・`renderRoundNav`・`describeRoundEntry`・`formatRoundPosition`・`resolveRoundNavigation`・`settlePinnedRound` を追加し、`decideAutoScroll`・`renderAll`・`renderAllTable`・`scrollToCurrentRound` を廃止）（変更WF 202612041629 で `renderRound` の表形式化・`vsText` の変更を反映。関数一覧は20件のまま）（変更WF 202612051511 で練習タブの描画・操作・既存コードの変更を追記） | 設計フェーズ8 | ✅ 完了 |
| [function-spec-admin-page.md](./function-spec-admin-page.md) | 関数仕様書（運営ページ プレゼンテーション層）: 画面描画・メッセージ変換・QR描画・ハンドラ・main（変更WF 202612021415 で名簿欄の廃止・出場者表示・OPEN 伝播の通知・「現在ラウンド」の文言を反映）（変更WF 202612041255 で「V-ALL と同形式」の参照を改訂〔表示は変更なし〕）（変更WF 202612042124 で DLG-9・`handler-rename.ts`・名前変更の拒否の文言を反映。関数一覧の件数は不変）（変更WF 202612051511 で練習の画面〔状態・描画・操作〕・既存コードの変更を追記）（変更WF 202612071524 でログイン・モード選択・練習4切替・ドラムロール等を反映）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ8 | ✅ 完了 |
| [function-spec-dev-page.md](./function-spec-dev-page.md) | 関数仕様書（開発者ページ プレゼンテーション層）: 画面描画・ハンドラ・main（変更WF 202612071524 で新設） | 変更WF 202612071524 | ✅ 完了 |
| [function-spec-supabase-schema-and-rpc.md](./function-spec-supabase-schema-and-rpc.md) | 関数仕様書（Supabase SQL関数）: PIN検証・失敗ロック・整合読み取り・運営RPC15種・共通規約（変更WF 202612021415 で新RPC3本・補助関数2本・`get_snapshot` の `roster.members`・`roster.absent` を反映）（変更WF 202612042124 で新RPC2本〔`admin_rename_member`・`admin_restore_rename_member`〕・補助関数 `private.rewrite_roster`・失敗コード3種・マイグレーション9を反映）（変更WF 202612051511 でマイグレーション10本目・テーブル `practice_sessions`・RPC5本・pgTAP を追記）（変更WF 202612071524 でチーム対応の1本のマイグレーション `20261210100000_team_mode.sql`・トークン認可・開発者RPC・練習RPCを反映） | 設計フェーズ8 | ✅ 完了 |
| [program-design-index.md](./program-design-index.md) | プログラム設計書一覧（設計方針サマリ・クラス一覧・レイヤー間関連図・関連設計書リンク）（変更WF 202612021415 でクラス一覧・設計方針サマリを更新）（変更WF 202612041255 で ViewerHomeQuery・NextMatchFinder の役割と変更の反映を追記）（変更WF 202612042124 で `RenamePlan`・`RestoreRenameOperation`・ゲートウェイ2操作・新RPCの反映を追記）（変更WF 202612051511 で練習機能のクラスと実装時の設計補足一覧〔DS-1〜27〕を追記） | 設計フェーズ8 | ✅ 完了 |

| [infra-interface-design.md](./infra-interface-design.md) | インフラ/インターフェース設計書（RPC契約・テーブル・RLS・Realtime・マイグレーション方針・公開キーの扱い・リポジトリ具象実装方針・データマッピング）（変更WF 202612021415 で RPC W11〜W13・列 `absent_from_round`・マイグレーション7・8・`get_snapshot` の契約を反映）（変更WF 202612041255 で閲覧ページの画面名 V-ALL を V-ROUND に読み替え〔契約の変更なし〕）（変更WF 202612042124 で RPC W14・W15・失敗コード3種・マイグレーション9・名簿の再配置を反映。`get_snapshot` の契約は不変）（変更WF 202612051511 でRPC5本・テーブル・RLS・ブラウザ保存領域・リポジトリを追記）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ9 | ✅ 完了 |

| [program-structure.md](./program-structure.md) | プログラム構成書（フォルダ構成ツリー・各ファイルの役割・命名規則・importルール〔許可/禁止〕・テスト配置・設定/環境変数・モック配置規約・GitHub Actions・supabase/構成・全クラス/関数の配置照合・実装WFへの申し送り）（変更WF 202612021415 で追加・削除ファイル・件数〔関数 viewer 18・admin 22、migrations 8、pgTAP 7〕・環境変数を反映）（変更WF 202612041255 で render-all*.ts の削除・render-round*.ts・round-navigation.ts の追加、件数、設計同期の節を反映）（変更WF 202612041629 で `public/icons/`・`scripts/make-icons.mjs`・`icon-design.mjs`・試験の追加、`check-dist` のアイコン検査、設計同期の節を反映）（変更WF 202612042124 で `rename-plan.ts`・`restore-rename-operation.ts`・`handler-rename.ts`・マイグレーション9・pgTAP 08 の追加と件数、設計同期の節を反映）（変更WF 202612051511 で練習のファイル〔約72件〕・役割・import ルールの確認・supabase/ の構成を追記）（変更WF 202612081030 で運営ページの上部タブ・練習の下部タブ化・名簿／試合画面の作り直しに伴う記述を反映） | 設計フェーズ10 | ✅ 完了 |

| [impl-task-list.md](./impl-task-list.md) | 実装タスクリスト（依存グラフ・実行リンク・並列実行予測・タスク詳細・網羅性チェック結果。9フェーズ・親タスク136件・実装単位244件。ユーザー試験マイルストーン付き） | 実装フェーズ2 | ✅ 完了 |
| [impl-process-checklist.md](./impl-process-checklist.md) | 工程チェック表（1工程=1行。実装・テスト実装・テスト実行・設計準拠レビュー・コード品質レビューの状態管理） | 実装フェーズ2 | ✅ 完了 |
| [testing/manual-test-plan.md](./testing/manual-test-plan.md) | 動作確認試験書（MT-001〜019。本番環境での実機確認 MT-005〜012・014・015・017・019 は合格〔ユーザー確認 2026-12-02〕。統合試験の実行 MT-004・013・016・018 は PENDING-001 でローカル Supabase 待ち。以降は実装中にマイクロ実装エージェントが試験項目を逐次追記する）。試験用PINの登録手順は testing/test-db-pin-registration.md（ローカル Supabase 向け）（変更WF 202612021415 で MT-020〜026〔白テーマ・「今ここ」の文字の削除・行列表・名簿の自動作成・OPEN の伝播・取込の Undo・QR〕を追加）（変更WF 202612041255 で MT-001・003・009 を改訂、MT-022 を廃止、MT-027〜029〔ラウンド切替の実機確認。ユーザー実施。PENDING-004〕を追加。手順書 procedures/MT-017.md の画面名を更新）（変更WF 202612042124 で MT-030〜032〔範囲を選んだ名前の変更・拒否の知らせ・名前変更の取り消し。公開後に実機で確認〕と手順書 procedures/MT-030.md を追加）（変更WF 202612051511 でMT-033〜056 を追記〔実装中に追記済み〕） | 実装フェーズ2・3 | ✅ 完了 |

## ドキュメント参照ガイド

- ヒアリングで確定した内容・未決事項を確認する → session-notes.md
- 企画の全体像（目的・機能・フロー）を確認する → planning-proposal.md
- ユーザーの技術レベルと説明粒度の方針を確認する → user-profile.md
- 設計WFで特に注意すること・ユーザーの意思決定の経緯・未解決の課題を確認する → handover-notes.md
- 技術的な裏付け（Supabase無料枠・PIN保護方式・xlsx取込・QR生成・GitHub Pages公開）を確認する → tech-investigation/ 配下の各ファイル
- ユーザー要件（MoSCoW分類・EARS構文）を確認する → user-requirements.md
- 一例として分離した技術候補（設計WF後続フェーズでの参考情報）を確認する → tech-references/user-hints.md
- 技術スタック・セキュリティ・非機能要件・ログ出力方針を確認する → system-requirements.md
- 開発環境の構築手順・SheetJSのvendoring手順・環境変数管理を確認する → dev-environment.md
- 開発計画・実装優先順位・リスク対策・マイルストーンを確認する → development-plan.md
- システム構成・ブロック図・設計判断を確認する → system-architecture.md
- 設計対象のプログラム成果物（母集合）と設計モデル方針・プラットフォーム規定構成を確認する → program-artifact-list.md
- Viteの構成・時刻計算ロジック・CSV列構成を確認する → tech-references/ 配下の各ファイル
- 画面構成・画面遷移・共通UIルール（配色・フォント・タップ領域）を確認する → gui-design.md
- 設計確認用GUIモック（使い捨て静的HTML）は mockups/index.html（doc-index対象外。実装WFのモック確認で再作成する）
- ユースケース一覧・各UCの実現プロセスとユーザビリティ評価・分析レポート・後続フェーズへの申し送りを確認する → usecases/ 配下（usecase-list.md → usecase-UC-xxx.md → usecase-analysis.md）
- （UC網羅性レビューの中間リスト usecases/review/ は作業中ドキュメントのため doc-index 対象外）
- レイヤー構成・DDD採用判断・設計モデル確定判定（クラス化／関数の別）・依存ルールを確認する → layered-architecture.md
- ビジネス用語と設計上の型名・メソッド名の対応を確認する → ubiquitous-language.md
- クラス設計（層ごと）・関数仕様・プログラム設計書の一覧と関連図を確認する → program-design-index.md（各 object-design-*.md／function-spec-*.md へのリンクあり）
- 名前の最大文字数・許可文字、他端末変更の扱いなど phase8 で決定した事項を確認する → object-design-shared-logic-domain.md（共通の制約値）／object-design-admin-page-application.md（AdminWorkspace）
- DBのテーブル・RLS・RPCの引数/戻り値・PINロック・Realtime・マイグレーション適用順序・公開キーの扱いを確認する → infra-interface-design.md
- フォルダ構成・ファイル配置（クラス/関数ごと）・命名規則・importの許可/禁止・テスト配置・CI（GitHub Actions）・supabase/ の構成・モック配置規約を確認する → program-structure.md
- 実装の順序・タスクの依存関係・並列実行の可否・ユーザー試験マイルストーンを確認する → impl-task-list.md
- 各タスクの工程（実装・テスト・レビュー）の進捗状態を確認する → impl-process-checklist.md
- 動作確認の試験項目と結果を確認する → testing/manual-test-plan.md
- 初回セットアップ（本番は実施済み。Ref・プーラーのホストを記載）・開催前日の確認・当日運用・マイグレーション適用順序・トラブル対応・使用後のトークン削除の運用手順を確認する → ../../../docs/operations-checklist.md（リポジトリ直下の docs/。運用手順書）
- 変更WF 202612021415（名簿の自動作成・OPEN の伝播・白テーマ・行列表・「今ここ」の文字の削除）の経緯・差分設計・試験書・エビデンスを確認する → changes/202612021415-ui-roster-open-propagation/（history.md が入口。作業中ドキュメントとして履歴に残し、doc-index の一覧には登録しない。設計書本体への反映は完了済み）
- 変更WF 202612041255（閲覧ページのラウンド切替。「全コート」を「現在ラウンド」に置き換え、現在ラウンド画面と自分の試合で ← → による前後切替・戻る・追従を追加）の経緯・差分設計・動作確認試験書・エビデンスを確認する → changes/202612041255-viewer-round-navigation/（history.md が入口。作業中ドキュメントとして履歴に残し、doc-index の一覧には登録しない。設計書本体への反映は完了済み。ユーザー実施の動作確認23項目は pending-issues.md PENDING-004）

- 変更WF 202612041629（アプリのアイコンの追加・現在ラウンドのコート一覧の表形式化）の経緯・差分設計・動作確認試験書・エビデンスを確認する → changes/202612041629-icons-round-table/（history.md が入口。作業中ドキュメントとして履歴に残し、doc-index の一覧には登録しない。設計書本体への反映は完了済み。ユーザー実施の動作確認6項目は pending-issues.md PENDING-006）
- 変更WF 202612042124（名前の変更の範囲選択と名簿・欠席の伝播。DLG-9・新RPC `admin_rename_member`・取り消し）の経緯・差分設計・動作確認試験書・エビデンスを確認する → changes/202612042124-rename-member-propagation/（history.md が入口。作業中ドキュメントとして履歴に残し、doc-index の一覧には登録しない。設計書本体への反映は完了済み。ユーザー実施の動作確認は pending-issues.md PENDING-008。ローカル Supabase での pgTAP・統合試験は PENDING-001）
- 変更WF 202612051511（練習用のペア決めと閲覧ページの「練習」タブ。UR-030 の練習の例外・UR-044〜051・10本目のマイグレーション）の経緯・差分設計・動作確認試験書・エビデンス・設計同期ログ（DS-1〜27）を確認する → changes/202612051511-practice-pairing/（history.md が入口。作業中ドキュメントとして履歴に残し、doc-index の一覧には登録しない。設計書本体への反映は完了済み。記録ファイル3本の消失と復元は pending-issues.md PENDING-009、ユーザー実施の動作確認は PENDING-010、DB 試験・統合試験の保留は PENDING-001）
- 開発者ページ（dev-page）の画面・クラス設計を確認する → object-design-dev-page.md（クラス設計）／function-spec-dev-page.md（関数仕様）
- チーム対応版への本番切替（PR で全検査 → バックアップ → マイグレーション → 開発者PIN の投入 → main へマージ → 確認）の手順を確認する → ../../../docs/release-team-cutover.md（リポジトリ直下の docs/。PIN の値は書かない）
- 変更WF 202612071524（チーム対応と運営・公開ページの作り直し。チーム・トークン認可・開発者ページ・練習の保存方式の置き換え・ドラムロール。UC-046〜053）の経緯・差分設計・動作確認試験書・エビデンス・設計同期ログを確認する → changes/202612071524-team-mode-redesign/（history.md が入口。作業中ドキュメントとして履歴に残し、doc-index の一覧には登録しない。設計書本体への反映は完了済み。試験書10本・試験機能リスト・証跡〔スクリーンショットと結果 JSON〕・seed メモは同フォルダの testing/ 配下〔test-function-list.md が入口〕。ユーザー実施の動作確認5件は pending-issues.md PENDING-047）
- 変更WF 202612081030（運営ページの上部タブ〔練習・交流戦〕の導入とモード選択画面の廃止、練習の下部タブバー〔試合・名簿・対戦設定・成績〕化、名簿・結果入力・保存状態バーの作り直し、試験用ダミーキー。REQ-C-001〜016・AC-001〜082）の経緯・差分設計・動作確認試験書・エビデンス・設計同期ログ（DS-1〜18）を確認する → changes/202612081030-admin-tabs-practice-ui/（history.md が入口。作業中ドキュメントとして履歴に残し、doc-index の一覧には登録しない。設計書本体への反映は完了済み。試験書5本・試験機能リスト・証跡〔スクリーンショットと結果 JSON〕は同フォルダの testing/ 配下〔test-function-list.md が入口〕。実機・本番での確認は pending-issues.md PENDING-051、AC-052 の要件と実装の差は PENDING-053）
