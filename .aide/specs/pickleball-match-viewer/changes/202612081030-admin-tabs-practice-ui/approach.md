# 対応方針書

> 入力: change-requirements.md（REQ-C-001〜016）、impact-analysis.md、実装コードの現状（src/presentation/admin・src/application/admin）。before→after のコード設計は差分設計（フェーズ2）で行う。

## 方針概要
- **対応方針**: 両方（追加で対応する部分と、既存を変更する部分がある）
- **OCP検討結果**: 既存変更が必要。ただし新しい種類の振る舞いを足す変更ではなく、画面の入口（モード選択→上部タブ）と見た目の置き換えが中心である。追加で足せる部分（下部画面の記憶）は新しい部品として追加し、既存の条件分岐は増やさない。

## 関連箇所
### 変更対象
| ファイル | クラス/メソッド | 変更内容 |
|---|---|---|
| src/presentation/admin/render-admin-app.ts | `header`・`appScreen`・`practiceScreen`・`renderAdminApp`・`showEventEntry`・`tabBar` | 「モード切替」リンクの削除、上部タブの描画、A-MODE 分岐の削除、練習画面への下部タブバーの追加、全消去ダイアログ呼び出しの削除。下部タブバーの描画は交流戦用と練習用で1つの関数にまとめ、項目の一覧だけを変える |
| src/presentation/admin/routing.ts | `AdminRoute`・`parseAdminHash` | ルート `mode` の廃止。空・不明なハッシュは、現在のタブ（モード）と記憶した下部画面から決める |
| src/presentation/admin/handlers.ts | `currentRoute`・`refresh`・`onHashChange`・`onCancel` | 上部タブの操作、下部画面の記憶の保存（描き直しのたびに現在の下部画面を記録）、全消去確認の分岐削除 |
| src/presentation/admin/handler-actions.ts | `login`・`selectMode`・`performLogout` | ログイン直後の遷移先をタブの画面へ。`selectMode` を上部タブの切替操作へ置き換え。`modeSaving`・`modeError` の扱いを見直す |
| src/presentation/admin/handler-dispatch.ts | `dispatchSessionAndEditAction` | `select-mode` を上部タブ用の `data-action` に置き換え |
| src/presentation/admin/handler-practice.ts | `VIEWS`・`switchView`・`dispatchRoster`・`dispatchSettings`・`dispatchStatus` | 下部タブバーの操作に接続、全員参加/不参加・全消去の振り分けと `confirmClear`・`closeClearConfirm` の削除、⚙の操作へ接続 |
| src/presentation/admin/handler-practice-roster.ts | `setAllParticipation` | 削除。`startEditMember`・`removeMember`・`toggleParticipation` は流用 |
| src/presentation/admin/handler-practice-settings.ts | `openMemberSettings`・各設定の切替 | 名簿の⚙から開く動作へ。相手の候補を名簿の全員（不参加を含む）にする |
| src/presentation/admin/handler-practice-play.ts | `clearResult` | 画面からの入口を削除（`commitScore` は不変） |
| src/presentation/admin/render-practice.ts | `VIEWS`・`renderTabs`・`renderStandingsPanel`・`renderPractice` | 画面内の切替ボタン列を廃止、並びを 試合→名簿→対戦設定→成績 に、成績画面の全消去ボタンを削除 |
| src/presentation/admin/render-practice-roster.ts | `renderBulk`・`renderMemberRow` | 一括ボタンの削除、行を「トグル・名前（・性別バッジ）・⚙・✐・ゴミ箱」にする。名簿の⚙の設定パネルを行の下に出す |
| src/presentation/admin/participation-toggle.ts | `renderParticipationToggle` | 文字ボタンからトグルスイッチ（つまみの位置で状態が分かる）へ。`role="switch"`・`aria-checked`・48px は維持 |
| src/presentation/admin/render-practice-settings.ts | `renderSettings`・`renderMembers`・`renderMemberSetting` | 対戦設定の画面は対戦種類6つだけにする。個人ごとの設定の描画部分は名簿の⚙のパネルで再利用する（置き場所の移動） |
| src/presentation/admin/render-practice-round.ts | `renderMatch`・`renderSide`・`matchStatusText` | 結果あり/なし表示と「結果を消す」の削除、結果入力を1行の横並び（左ペア名／ドラムロール／vs／ドラムロール／右ペア名）に再構成 |
| src/presentation/admin/render-save-status.ts・practice-messages.ts | `renderSaveStatus`・`SAVE_TEXT` | 成功時（保存済み・送信中・読み込み中）は何も出さず領域も残さない。未送信・拒否・読み込み失敗・ログインが必要の表示は不変。`clearFailed` の分岐と文言の削除 |
| src/presentation/admin/practice-ui-state.ts・ui-state.ts | `PracticeUiState`・`AdminUiState` | 全消去関連の3項目と、不要になったモード選択の状態の削除。タブと下部画面の記憶に必要な状態の追加 |
| src/application/admin/mode-service.ts | `ModeService`・`select`・`restoreFromServer` | 通信できなくても画面のタブは切り替わり、サーバー保存は通信回復後に反映される形にする（AC-076）。サーバーが「未選択」と確認できたときだけ初回の練習を自動選択できるようにする（読み取りに失敗したときは自動選択しない） |
| src/presentation/admin/main.ts | `main`・`onTeamLoggedIn` | 新設の記憶の部品の組み立て。ログイン直後・再読み込み後に、タブと下部画面を復元する |
| src/presentation/admin/session-lifecycle.ts | `createSessionLifecycle` | ログアウト・トークン無効時にモードを未選択へ戻す処理と、下部画面の記憶（端末に残す）の関係を確認し、必要なら調整（軽微） |
| src/presentation/admin/handler-forms.ts・handler-support.ts | `syncSettingsDraft` の `AdminRoute` 型・`AdminServices` の `ModeService` 型 | ルートの型（`mode` の廃止）と `ModeService` の公開メソッドの変更に追従する（型の追従のみ） |
| src/presentation/styles/admin.css | 上部タブ・下部タブバー・トグル・アイコンボタン・結果入力の1行・保存状態バー | 追加・変更。`.mode-select*`・`.practice-tabs`・`.practice-bulk` は削除 |
| tests/infrastructure/supabase/supabase-client-factory.test.ts | `PUBLISHABLE_KEY` | 数字の連番を含まない明らかなダミー値へ差し替え（値は書かない） |

### 新規追加
| ファイル | クラス/メソッド | 追加内容 |
|---|---|---|
| src/application/admin/ports/（新規1ファイル） | 下部画面の記憶のポート | 練習・交流戦それぞれの最後に開いた下部画面を保存・読み出す窓口（チームごと、端末だけ） |
| src/infrastructure/admin/（新規1ファイル） | 上記ポートの localStorage 実装 | 既存の `local-storage-*.ts` と同じ作法（保存領域が使えないときは記憶なしとして動く） |
| 新規試験 | 記憶の保存部品・タブ切替・ルーティング・名簿の行・結果入力の1行・保存状態バー | 各要求の受入基準に対応する試験 |

削除するファイル: src/presentation/admin/render-mode-select.ts、src/presentation/admin/render-practice-clear-confirm.ts、およびそれぞれの試験。

## 変更方針の詳細
### 上部タブとモード選択の廃止（REQ-C-001〜004）
- **方針**: 上部タブの選択は、いまのモード（サーバーに保存され公開ページの表示を決める値）と同じものとして扱い、新しい状態は増やさない。ログイン後の全画面（練習・交流戦・イベント管理）にタブを出す。タブの切替は1操作で、押した側の「記憶した下部画面」へ移る。
- **理由**: 公開ページとの連動（REQ-C-002）は既存の `admin_set_mode` で足りる。モードを二重に持つと食い違うため、1つの値に統一する。
- **初回ログイン**: サーバーのモードが「未選択」と確認できたときだけ、練習を選んでサーバーへ保存する。読み取りに失敗したときに自動選択すると、本番の `kpc-yokohama`（交流戦）を上書きするおそれがあるため、自動選択は行わない。
- **通信できないとき**: タブは画面側を先に切り替え、サーバー保存は通信回復後に反映する。公開ページ側の反映が遅れる以外は影響なし。
- **モードが未確定の間**: ログイン直後・再読み込み直後でサーバーのモードをまだ取得できていない間は、いまの A-MODE の代わりに、読み込み中の表示（既存のスケルトン）を出し、タブの選択表示は出さない。モードが確定したら、そのタブの記憶した下部画面を開く。
- **ハッシュとモードの食い違い**: タブの選択の正はモードとする。ハッシュが反対側の画面を指していたら、ハッシュをモード側の画面へ直す（例: モードが練習なのに `#/edit`）。その逆（タブ操作）は、モードの保存とハッシュの移動を同時に行う。
- **理由（追記）**: モード未確定の間に A-MODE を残すと廃止の要件（AC-004）に反する。食い違いの規則を決めないと、再読み込み後に最後のタブと画面が復元されない（AC-012）。

### 下部画面の記憶（REQ-C-003）
- **方針**: 新しい保存部品（ポート＋localStorage 実装）を追加する。練習は画面内の状態（`ui.practice.view`）、交流戦は現在のルート（5タブのどれか）を、切替のたびに保存し、タブ切替・再読み込み・再ログインで復元する。最後に使ったタブはサーバーのモードで復元する。記憶がなければ練習は「試合」、交流戦は「進行」。
- **理由**: 記憶は端末だけ（C-7）の要件で、サーバーのテーブル・RPC・公開ページに手を入れずに済む。既存の端末内保存と同じ作法に揃えて拡張する。

### 練習の下部タブバー（REQ-C-005）
- **方針**: 既存の交流戦用タブバーの描画関数を、項目の一覧を受け取る形にまとめ、練習用の4項目（試合・名簿・対戦設定・成績）を渡す。見た目（高さ・アイコン併記・選択表示・固定表示）は同じスタイルを共有する。練習の項目はハッシュを増やさず、既存どおり状態で切り替える。
- **理由**: 同じ見た目を2つ作ると食い違うため共有する。

### 名簿の行・トグル・⚙（REQ-C-006〜008・010）
- **方針**: トグルは見た目をスイッチに変え、`role="switch"` の属性は維持する。各行の末尾に ⚙・✐・ゴミ箱の3つのアイコンボタンを並べる（見える文字なし、`aria-label` に名前を含む）。⚙ は行の下に個人ごとの設定パネルを開き、既存の設定部品（固定ペア・ペアにしない・ペア種類・対戦させない相手）を再利用する。相手の候補は名簿の全員にする。「全員を参加/不参加」は画面とハンドラを削除する。
- **理由**: 個人ごとの設定の値・保存・組み合わせへの反映は変えず、置き場所だけを移す。設定の既存データが消えない。

### 対戦設定の画面（REQ-C-009）
- **方針**: 対戦種類6つのスイッチだけにし、個人ごとの設定の部品・注記（不参加の設定が残る旨・固定ペアの相手が不参加の旨）は出さない。
- **理由**: 個人ごとの設定の置き場所は名簿の⚙に移るため（REQ-C-008）。画面に残すと同じ設定が2か所に出て食い違う。対戦種類の保存・反映は変えない（AC-046）。

### 結果入力の1行並び（REQ-C-011）
- **方針**: 1試合の中を、左ペア名／ドラムロール／vs／ドラムロール／右ペア名の1行のレイアウトにする。ドラムロールと vs は中央に固定し、ペア名は折り返して全文を見せる（省略記号は使わない）。画面に出す文字は「vs」とペア名だけにする。ドラムロールの内部（入力方式・確定・保存）は変えない。360px 以上で1行を保つ。
- **理由**: スマホ幅で名前が長いときも、点数の操作位置を動かさず、結果を1行で見て入力できるようにするため（ユーザー回答 Q6）。ドラムロールの内部は変えず、配置だけを変えるので、入力・保存の振る舞いに影響しない。
- **留意**: 名前は最大20文字×2人で、狭い幅では折り返しが2行に収まらない可能性がある。差分設計でペア名の並べ方（2人を縦に並べるか）を決め、幅360pxの画面で確かめる。

### 結果の表示・全消去・保存状態（REQ-C-012〜014）
- **方針**: 結果あり/なしの表示、「結果を消す」、「練習の記録をすべて消す」と確認ダイアログは、画面とハンドラ・画面状態から削除する。保存状態バーは成功時に何も出さない。
- **理由**: 画面からの入口をなくすだけで、記録の計算（一度でも動かせば結果あり、0対0に戻しても引き分け。AC-057・058）は変わらない。保存状態バーは、うまくいっているときに情報を出さず、問題があるときだけ出すためである（Q2）。
- **残すもの**: ドメイン・未送信キュー・RPC・DB の `clearResult`・`setAllParticipation`・`clearAll` は削除しない。端末に残る未送信の旧種別の変更を再送できるようにするためと、本番DBを変更しないためである。画面から呼ばなくなるだけで、1万試合超の自動削除も残る。
- **留意**: 保存状態バーの「送信しています…」「読み込んでいます…」を成功時と同じく出さない扱いにする想定だが、要件に明記がないため、差分設計で確認する。

### 試験用ダミーの公開キー（REQ-C-016）
- **方針**: 試験コードの定数を、数字の連番を含まないダミーと分かる値に差し替える。その試験を実行して成功すること、混入検査のリポジトリのファイルの項目が OK になることを確認する。過去の履歴は書き換えない。
- **理由**: 本番の運営PINと試験用ダミーの末尾の数字が偶然一致して混入検査で検出されたため。ダミーを実在しにくい値にすれば、履歴を書き換えずに現在のファイルだけで解消できる（AC-082）。

### 変更しない部分の確認（REQ-C-015）
- **方針**: 公開ページ（src/presentation/viewer・src/application/viewer）、練習のペア決め・成績の計算（src/domain/practice）、交流戦の各画面（進行・編集・取込・設定・共有・イベント管理）、「次の試合を組む」・コート数・名簿の追加・CSV 取込・ログイン／ログアウトの動作には手を入れない。変更の過程で触れる共通部分（タブバー関数・ヘッダー・CSS）の回帰は、既存の試験と新規試験で確認する。交流戦の保存完了の表示（「保存しました」）は残す（AC-065）。
- **理由**: 変更範囲を画面層に閉じ、回帰のリスクを抑えるため。

### 注記の記載
対応方針で示す変更箇所は、１次検討結果である。その後の影響範囲調査等により、その範囲が変更することは当然許容される。

## リファクタリング検討結果
- **検討結果**: 不要
- **理由**: 変更は運営ページの画面層に集中し、既存の分岐（route が practice か否か）を、タブ基準の判定と共通のタブバー関数に整理する範囲で足りる。今後同様の変更が見込まれる構造上の問題（種別ごとの条件分岐が膨らむなど）は、今回の変更で新たには生じない。リファクタリング依頼書は作成しない。
