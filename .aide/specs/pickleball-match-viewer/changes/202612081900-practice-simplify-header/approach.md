# 対応方針書

> 入力: change-requirements.md（REQ-C-001〜009、AC-001〜064）、impact-analysis.md、実装コードの現状（HEAD 9888905 の src/presentation/admin・src/presentation/viewer）、直前の変更WF（202612081030）の approach.md。before→after のコード設計は差分設計（フェーズ2）で行う。

## 方針概要
- **対応方針**: 両方（既存を変更する部分が中心。追加するのは、ヘッダー内の切替・ログアウトアイコン・練習用モーダルの3つの小さな部品）
- **OCP検討結果**: 既存変更が必要。画面の見せ方と操作の入口の整理が中心で、新しい種類の振る舞いを足す変更ではない。次の2点は既存コードを変えずに足す。(1) ログアウトのアイコンは `icon-button.ts` の種類を1つ足す（絵の一覧に追加するだけで、描画の関数は変えない）。(2) 練習用モーダルは新しい部品（新規ファイル）として作り、既存の確認・入力ダイアログ（DLG-1〜DLG-10）の分岐は増やさない。ペア決め・保存・同期・サーバー（ドメイン・アプリケーション・インフラ・DB）は変更しない。

## 関連箇所
### 変更対象
| ファイル | クラス/メソッド | 変更内容 |
|---|---|---|
| src/presentation/admin/render-admin-app.ts | `header`・`headerStatusText`・`showEventEntry`・`messageScreen`・`practiceScreen`・`AdminRenderContext` | ヘッダーを「チーム名・練習／交流戦の切替・ログアウトアイコン」の3部品にする。イベント名ボタン・状態表示・イベント管理への導線（NoEvent 画面の「イベント管理へ」）を外す。練習の画面に練習用モーダルを描く。結果入力の引数（`onScore`・`reducedMotion`）の受け渡しを外す |
| src/presentation/admin/render-tab-bars.ts | `renderTopTabs`・`PRACTICE_TAB_ITEMS`・`PRACTICE_TAB_LABELS` | 上部タブの作りを、ヘッダー内の2つ並びの切替に置き換える（押下は既存の `data-action="switch-tab"`・`data-mode` のまま）。下部タブの練習用項目から「成績」を外し3項目にする |
| src/presentation/admin/practice-ui-state.ts | `PRACTICE_VIEWS`・`PracticeView`・`PracticeUiState`・`createPracticeUiState` | 下部タブ・記憶の許可リスト（`PRACTICE_VIEWS`）を「試合・名簿・対戦設定」の3つにする。成績の画面のコードは残し、画面から到達できない扱いにする（型の分け方は差分設計で決める）。モーダルの状態（種類・対象の人）を足す。入れ替えは「選択中の名前」だけを持つ形に整理する（`swapMode` を不要にする） |
| src/presentation/admin/screen-memory.ts | `rememberedPracticeView` | コードの変更は見込まない。許可リストにない値（記憶が「成績」）が既定の「試合」になる現在の動作を、試験で確かめる（AC-020・U-11） |
| src/presentation/admin/render-practice.ts | `renderBody`・`renderStandingsPanel`・`PracticeRenderInput` | 成績の画面を呼ばない（関数は残す）。結果入力の引数を外す |
| src/presentation/admin/render-practice-play.ts | `renderPlay`・`PlayRenderInput` | 結果入力の引数と、作り直し・入れ替えの入力（`swapMode`）を外し、選択中の名前だけを渡す |
| src/presentation/admin/render-practice-round.ts | `renderRoundCard`・`renderMatch`・`renderDrum`・`renderName`・`renderOperations` | ドラムロールと点数の行を外し、左ペア vs 右ペアと休みの人だけを出す。最新のラウンドの名前を常にボタン（選択中は太い枠＋記号＋`aria-pressed`、高さ 48px 以上）にする。「作り直し」「入れ替え」「取消」の操作列を外す。過去のラウンドは名前をボタンにしない |
| src/presentation/admin/handler-practice-play.ts | `pickSwap`・`startSwap`・`cancelSwap`・`redoRound`・`startRound`・`commitScore` | `pickSwap` を「1回目＝選択、同じ名前＝解除、別の名前＝入れ替え」に整理（入れ替えの保存と失敗の理由の表示は既存のまま）。ラウンドの作成・画面の移動・再読み込みで選択を解除する。`startSwap`・`cancelSwap`・`redoRound`・`commitScore` は画面の入口だけを外し、関数は残す |
| src/presentation/admin/handler-practice.ts | `dispatchPlay`・`dispatchRoster`・`dispatchSettings`・`dispatchPracticeAction`・`syncStandingsRefresh` | 作り直し・入れ替え開始・取消の振り分けを外す。モーダルを開く・閉じる（閉じるボタン・外側タップ）の振り分けを足す。成績の定期取得は、成績が到達不能になるため動かなくなる（コードは残す） |
| src/presentation/admin/render-practice-roster.ts | `renderRoster`・`renderMemberRow`・`renderEditRow`・`renderAddForm`・`renderRowButtons` | ⚙・✐の行内の展開（設定パネル・修正行）を外し、押すとモーダルが開く形にする。追加フォームの見出し・入力欄・性別ボタン・追加ボタンの間を 8px 以上空ける（AC-001・002） |
| src/presentation/admin/render-practice-member-setting.ts | `renderMemberSetting` | ⚙のモーダルの中身として使う（項目・保存の仕方は変えない）。見出しに名前を含め、`aria-labelledby` で結ぶ |
| src/presentation/admin/handler-practice-settings.ts | `openMemberSettings` | 「開いている人をもう一度押すと閉じる」をやめ、モーダルを開く操作にする。閉じる操作を足す |
| src/presentation/admin/handler-practice-roster.ts | `startEditMember`・`saveMember`・`cancelEditMember`・`removeMember` | ✐のモーダルに合わせる（保存で閉じる、閉じる・Esc・外側タップで入力を破棄）。削除したときに開いているモーダルを閉じる |
| src/presentation/admin/handlers.ts | `onCancel`・`onClick` | Esc で練習用モーダルを閉じる（現在の `onCancel` は `ui.dialog` だけを閉じる）。外側タップ（バックドロップのクリック）で閉じる。その他は変更なし |
| src/presentation/admin/icon-button.ts | `IconKind`・`SHAPES` | ログアウトの絵を1つ足す |
| src/presentation/admin/routing.ts | `ROUTE_OF_HASH`・`parseAdminHash`・`isKnownAdminHash` | `#/events` をハッシュの直接指定でも開かないようにする（AC-053）。`AdminRoute` の `events` とイベント管理のコードは残す |
| src/presentation/admin/handler-tabs.ts | `EVENTS_HASH`・`switchTab` | イベント管理の画面から戻る分岐を外す。切替の動作・保存・DLG-8 は変えない |
| src/presentation/admin/main.ts | `practiceActions`・`onScore` | 結果入力の注入を外す（`commitScore` は残す） |
| src/presentation/styles/admin.css | `.admin-header`・`.event-button`・`.status-row`・`.top-tabs`・`.top-tab`・`.practice-add-form`・`.practice-score-row`・`.name-button` ほか | ヘッダーを 64px 以下の1段にする。切替・アイコン・モーダル・追加フォームの余白・名前ボタンの選択表示を整える。使われなくなった規則（イベント名ボタン・状態表示・点数の行）の整理。白背景・コントラスト基準（UR-033）を保つ |
| src/presentation/viewer/render-practice-today.ts | `matchRow`・`roundTable`・`selfCard` | 結果の列と、自分のカードの「結果」の行を外す（AC-063） |
| src/presentation/viewer/render-practice.ts | `viewToggle`・`renderTotal`・`renderPracticeMain` | 「今日の試合／通算成績」の切替と通算成績の描画を呼ばない（関数は残す） |
| src/presentation/viewer/routing.ts | `parseHash` | 練習の公開ページで `#/total` を開いても今日の試合を出す |
| tests/ 配下（影響分析の「影響を受ける試験」） | 運営・公開ページの試験 | 画面の構成が変わる箇所を、新しい受入基準（AC-001〜064）に合わせて更新する。成績・結果入力・ドラムロール・イベント管理の部品そのものの試験は残す |

### 新規追加
| ファイル | クラス/メソッド | 追加内容 |
|---|---|---|
| src/presentation/admin/render-practice-modal.ts（名前は差分設計で確定） | 練習用モーダルの描画 | `<dialog>`（`role="dialog"`・`aria-modal="true"`）の枠。見出し・閉じるボタン（48px 以上）・中身（⚙の設定または✐の修正）を受け取り、幅 320px でも収まり、中だけスクロールする。開いたら先頭の操作部品へフォーカスし、閉じたら開いた⚙／✐へ戻す |
| src/presentation/admin/render-tab-bars.ts 内の新関数（または新規ファイル） | ヘッダー内の切替の描画 | 「練習」「交流戦」の2つ並びの切替（選択中は記号でも区別、`aria-pressed` または `aria-selected`、各 48px 以上） |
| tests/ 配下の新規試験 | 練習用モーダル・名前のタップによる入れ替え・ヘッダー3部品・イベント管理の入口の不在・公開ページの結果非表示 | 受入基準に1対1で対応させる |

削除するファイル: なし（C・D・E・G のコードは削除せず残す。U-2・U-8）。

## 変更方針の詳細
### 練習の画面の重なり・見切れを直す（REQ-C-001・A）
- **方針**: 追加フォームを、見出し・入力欄・性別ボタン・追加ボタンが縦に並び、部品の間に 8px 以上の余白を持つ構造にする。下部タブの見切れ（1024px で「試合」が見えない）と、画面の見出しが表の上端に重なる件は、練習のすべての画面（試合・名簿・対戦設定）の見出し・本文の余白と下部タブバーの幅の配分を見直して直す。原因の特定は差分設計の最初の作業とし、1024px・360px・320px で実画面を確かめて決める。
- **理由**: 名簿の追加フォームの重なりは、中止したバグ修正WFの報告で現象のみ確認済みで、原因は未確定。要件は「練習のすべての画面」が対象のため、成績の画面だけでなく共通の余白・固定要素（ヘッダー・下部タブバー）まで含めて確認する。

### 個人設定（⚙）と名前の修正（✐）のモーダル化（REQ-C-002・B）
- **方針**: 行の下に開く表示をやめ、練習用モーダルの部品に中身（既存の設定部品・修正の入力）を載せる。モーダルの状態は練習の画面の状態（`PracticeUiState`）に持ち、同時に開くのは1つだけにする。⚙は今までどおり自動で保存し、✐は保存で閉じる。閉じる（閉じるボタン・Esc・外側タップ）と、✐の入力途中は破棄、⚙は設定が残る（U-5）。
- **理由**: 既存の確認・入力ダイアログ（DLG-n）は `ui.dialog` と確定・取消の仕組みに結び付いており、練習の画面では DLG-10 以外を出さない条件もある。混ぜると分岐が増えるため、別の部品にする。標準の `<dialog>` と `showModal()` を使えば、フォーカスの閉じ込めと背景の無効化は既存ダイアログと同じ作法で得られる。

### 成績のタブを外す（REQ-C-003・C）／結果入力をやめる（REQ-C-004・D）
- **方針**: 成績の画面へ行く入口（下部タブ・記憶の許可リスト）と、結果入力の部品の呼び出し（ドラムロール・点数の行）だけを外し、成績の計算・表示・ドラムロール・`commitScore`・保存のコードと試験は残す。記憶が「成績」の端末は、許可リストにない値として既定の「試合」で開く。結果の保存の経路（ドメイン・同期・サーバー）は変えない。
- **理由**: コードを残す方針（U-2）。入口だけを外せば、再び表示するときは一覧に項目を足すだけで戻せる。ペア決めは結果を参照しない（影響分析で確認済み）ため、組み合わせの作り方は変わらない（U-4）。
- **公開ページ**: 結果の列・「結果」の行・通算成績の切替を描かない。取得するデータ（サーバー・RPC）は変えない（描画だけを止める）。交流戦の公開ページは変えない（U-3）。

### 「作り直し」「入れ替え」のボタンを消し、名前のタップで入れ替える（REQ-C-005・006・E・F）
- **方針**: 既存の `swapInLatestRound`（同じラウンド内の別コート・休みの人・同じペアの相手との入れ替えを許し、顔ぶれが変わった試合の結果を「結果なし」に戻す）と、`pickSwap` の保存の経路をそのまま使う。最新のラウンドの名前を常にボタンにし、1回目のタップで選択、同じ名前で解除、別の名前で入れ替える。入れ替えのモード切替（開始・取消のボタン）は持たない。選択は、他の画面へ移る・再読み込み・新しいラウンドで解除する。取り消しは設けない（U-1）。名前のボタンは高さ 48px 以上にし、幅 320px では名前の折り返しを2行までにして横スクロールを出さない（AC-041。CSS の `.practice-score-row`・`.name-button` を、点数の列をなくした2列の並びに合わせて整える）。
- **理由**: ドメインの入れ替え規則は U-1 の確定内容と一致しており、変更不要。画面の入口だけを置き換える。条件に反する組み合わせも警告なしで受け付ける従来の規則を保つ。休みの人どうしの入れ替え（現状は `SWAP_INVALID` で理由を表示する）は、2人とも試合に出ない組で意味がないため、従来どおり理由を出す（要件で別の指定がないため従来の動作を維持）。

### ヘッダーの簡素化（REQ-C-007・G）
- **方針**: ヘッダーを「チーム名（1行・長いと「…」、全文は `aria-label` と `title`）・練習／交流戦の2つ並びの切替・ログアウトのアイコン（`aria-label="ログアウト"`）」の3部品だけにし、高さ 64px 以下の1段にする。切替は既存の `data-action="switch-tab"`・`data-mode` を使い、`switchTab`（保存・公開ページの連動・DLG-8・通信できないときの扱い）は変えない。ログアウトは既存の `logout`（未送信があるときだけ DLG-10）をそのまま呼ぶ。
- **理由**: 動作を変えず見た目と部品の置き場所だけを変える。既存の操作の属性を使えば、ハンドラ・試験の波及が最小になる。

### イベント名ボタン・状態表示・イベント管理の入口を消す（REQ-C-008・G）
- **方針**: ヘッダーのイベント名ボタンと状態表示、NoEvent 画面の「イベント管理へ」リンクを外し、`#/events` をルーティングで受け付けない（直接指定すると交流戦の記憶した画面へ寄る）。イベント管理の描画・ハンドラ・試験は残す。交流戦の下部タブ（進行・編集・取込・設定・共有）は変えない（U-7）。現在のイベント「テスト」を使い続ける。
- **理由**: コードを残す方針（U-8）。入口だけを断てば、AC-053 を満たしつつ、後で戻せる。

### 変更しない既存の動作の確認（REQ-C-009）
- **方針**: ペア決めの規則・名簿の追加／CSV 取込／削除／参加トグル・「次の試合を組む」とコート数・自動保存と保存状態の表示・ログイン／ログアウト・交流戦の各画面は変更しない。これらは既存の試験（変更しない領域の試験）を回帰の確認に使い、画面の構成が変わる試験だけを更新する。公開ページの `src/presentation/viewer/handlers.ts`・`render-app.ts`・`practice-view-text.ts`（文言は残す）は、練習の描画を止める以外に変更しないことを確認する。
- **理由**: 変更の範囲を画面の入口と見せ方に限り、ドメイン・アプリケーション・インフラ・サーバーを変えないため。
- **注記（例外・DS-004）**: 動作確認で見つかった既存の不具合の修正 D-032 により、アプリケーション層の `src/application/admin/practice/practice-change-factory.ts` の1ファイルだけを変更した（入れ替えの保存で、人が変わらない試合の結果を消さない。承認済み要件 AC-042・U-1 を満たすため）。ドメイン・インフラ・DB・サーバーの変更はない。上の「変更しない」は、このファイルを除いた範囲を指す。

### 注記
対応方針で示す変更箇所は、１次検討結果である。その後の影響範囲調査等により、その範囲が変更することは当然許容される。

## リファクタリング検討結果
- **検討結果**: 不要
- **理由**: 追加できる部分（アイコンの種類・新しい部品）は既存コードを変えずに足し、成績・結果入力・イベント管理は入口を外すだけでコードを残すため、既存の条件分岐は増えない。成績や結果入力を再び表示する可能性はあるが、そのときは項目の一覧に足すだけで戻せるため、先に構造を整理する必要はない。ユーザーの否定的意見はないが、リファクタリングの提案はせず、記録のみとする（ユーザーが質問19で、確認を挟まず進めることを選択済み）。
