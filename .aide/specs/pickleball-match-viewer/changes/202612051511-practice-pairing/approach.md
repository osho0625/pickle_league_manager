# 対応方針書

> 変更WF 202612051511-practice-pairing。入力は change-requirements.md（REQ-C-001〜017）と impact-analysis.md。
> 作成方法の注記: サブエージェントを起動できないため、実行者が change-approach-planner-prompt.md（mode: approach）の手順を代行した（違反として自己申告）。ユーザーの委任（「設計で決める点は私の判断で決めてよい」）に基づき、設計で決める事項のうち方針に関わるものは本書で AI が決定し、「AI決定」と記す。before→after のコード設計・実装コードには踏み込まない（差分設計で行う）。

## 方針概要
- **対応方針**: 両方（追加が中心。既存コードの変更は、画面の振り分け・タブ・起動処理の拡張に限る）
- **OCP検討結果**: 機能そのものは追加だけで対処できる（新しいドメイン・ポート・サービス・インフラ・画面・DB のオブジェクトを足し、既存の `AdminCommandGateway`・`EventRepository`・`ViewerSyncService`・`get_snapshot`・既存テーブルは変更しない）。既存変更が避けられない箇所は、画面を足すたびに型の和集合・定数配列・一覧表を書き換える構造になっている次の3か所だけである。(1) 運営ページの画面ID・タブ・画面の振り分け（`AdminRoute`・`ADMIN_TAB_ROUTES`・`TAB_LABELS`・`parseAdminHash`・`renderAdminApp`・`handlers.ts`）、(2) 閲覧ページの画面ID・タブ・本文の振り分け（`ViewerRoute`・`tabs()`・`bodyOf`・`PinnedRounds`）、(3) 各ページの起動処理（コンポジションルート）。

## 関連箇所

### 変更対象
| ファイル | クラス/メソッド | 変更内容 |
|---|---|---|
| `src/presentation/admin/routing.ts` | `AdminRoute`・`ADMIN_TAB_ROUTES`・`parseAdminHash` | 画面ID `practice` を追加。`practice` だけは未認証でも開く。タブ配列に `practice` を追加 |
| `src/presentation/admin/render-admin-app.ts` | `renderAdminApp`・`TAB_LABELS`・`header`・`tabBar`・`AdminRenderContext` | ログイン前の練習の画面を描く経路、6つ目のタブ、練習の画面用の描画入力の追加 |
| `src/presentation/admin/handlers.ts`・`handler-dispatch.ts`・`handler-support.ts` | `currentRoute`・`refresh`・`dispatchAction`・`AdminServices`・`ActionContext` | 練習の画面の振り分け、練習の操作の振り分け、練習のサービスの受け渡し |
| `src/presentation/admin/ui-state.ts` | `AdminUiState`・`createAdminUiState`・`DialogContext` | 練習の画面の状態（入力中・選択中・開いているダイアログ）の追加 |
| `src/presentation/admin/render-dialog.ts`・`messages.ts` | `renderDialog`・`messageOfOperationError` | 練習用のダイアログ（PIN入力・上書き確認・削除確認）と文言の追加（ダイアログの描画は新しいファイルに分け、`render-dialog.ts` は振り分けだけ追加） |
| `src/presentation/admin/render-login.ts` | `renderLogin` | 練習の画面への入口リンクの追加 |
| `src/presentation/admin/main.ts` | `main` | 練習用の具象クラスの組み立て（ローカル保存・アップロード・乱数・CSV 読み取り・読み取りリポジトリ） |
| `src/presentation/viewer/routing.ts` | `ViewerRoute`・`parseHash` | `practice` を追加（`#/practice`）。固定表示の対象画面は `home`・`round` に限る別の型に分ける |
| `src/application/viewer/round-navigation.ts` | `PinnedRounds` の説明コメント | 型は `home`・`round` のまま。`ViewerRoute` との対応を「ラウンドを持つ画面」の型に改める |
| `src/presentation/viewer/render-app.ts`・`handlers.ts`・`main.ts`・`view-text.ts` | `tabs`・`buildScreen`・`bodyOf`・`RenderDeps`・`showRound`・`ViewerUiState`・タブ文言 | 3つ目のタブ、練習タブを同期状態の分岐の外で描く経路、練習タブを開いたとき・手動更新のときの読み込み、練習用クラスの組み立て、文言 |
| `src/presentation/styles/admin.css`・`viewer.css`・`base.css` | 配色・部品 | 練習の画面の表・点数ボタン・タブの部品。白テーマとコントラストの既存規則に従う |
| `supabase/tests/database/01_rls_and_grants.test.sql` | pgTAP の網羅 | 新テーブル・新関数の権限と RLS の検査を追加（plan 数の更新） |
| `tests/presentation/admin/routing.test.ts`・`render-admin-app.browser.test.ts`・`handlers.browser.test.ts`・`tests/presentation/all-screens-theme.browser.test.ts`・`tests/presentation/viewer/routing.test.ts`・`render-app.browser.test.ts`・`handlers.browser.test.ts`・`view-text.test.ts`・`tests/application/viewer/round-navigation.test.ts` ほか | 期待値 | タブ数・画面ID・未認証時の振り分け・画面の走査対象の更新（変更が意図的な箇所に限る。AC-069） |
| ユーザー要件書ほか設計書一式（impact-analysis.md「設計書への影響」） | 各書 | 差分設計で、UR-030 の例外化と練習機能の要件・画面・RPC・構成を追記する |

### 新規追加
| ファイル（想定） | クラス/メソッド | 追加内容 |
|---|---|---|
| `src/domain/practice/practice-session-id.ts`・`practice-session-name.ts`・`practice-member-name.ts` | `PracticeSessionId`・`PracticeSessionName`・`PracticeMemberName` | 練習会ID（UUID の検証。生成は外）、練習会の名前（1〜40文字）、練習用の名前（正規化なし。1〜20文字） |
| `src/domain/practice/gender.ts`・`practice-roster.ts`・`roster-csv-parser.ts` | `Gender`・`PracticeRoster`・`PracticeMember`・`RosterCsvParser` | 性別（男・女・未設定。未設定は男として扱う）、名簿（同名・上限100名・名前変更・削除）、CSV 文字列の解析（見出し・クォート・性別の表記・読み取れない行の数え方） |
| `src/domain/practice/pair-kind.ts`・`matchup-rules.ts`・`member-settings.ts` | `PairKind`（3種）・`MatchupKind`（6種）・`MatchupRules`・`MemberSettings` | ペア種類と対戦種類の判定、対戦種類ごとの許可、人ごとの設定（ペア種類・ペアにしない・対戦させない・固定ペア。相互に効く正規化と矛盾の拒否） |
| `src/domain/practice/practice-round.ts`・`practice-match.ts`・`match-score.ts` | `PracticeRound`・`PracticeMatch`・`MatchScore` | ラウンド（試合・休み）、試合（ペア対ペア）、点数（0〜99・未入力） |
| `src/domain/practice/practice-session.ts` | `PracticeSession`（集約） | 日付・名前・名簿・参加者（参加・抜けの履歴）・コート数・設定・ラウンド・点数を持ち、ラウンド作成・作り直し・入れ替え・点数の記録を不変の更新で返す |
| `src/domain/practice/pairing-random.ts`・`pairing-planner.ts`・`pairing-cost.ts` | `PairingRandom`（乱数の入口）・`PairingPlanner`・`PairingCost` | 組み合わせの生成（出場者の選び方→ペア・コートへの割り付け）と費用の評価（辞書順） |
| `src/domain/practice/practice-standings.ts` | `PracticeStandings` | 人ごとの勝数・敗数・得点・失点・得失点差と並び順（練習会1件にも、複数件の合算にも使う） |
| `src/domain/practice/practice-session-json.ts` | `PracticeSessionJson` | 保存用 JSON との往復変換（ローカル保存・アップロード・DB 読み取りで共有。版数 `schemaVersion` つき） |
| `src/domain/ports/practice-session-repository.ts` | `PracticeSessionRepository` | 練習会の一覧・1件・通算の元データの読み取りの契約 |
| `src/application/admin/practice/practice-workspace.ts`（＋モデルの型ファイル） | `PracticeWorkspace` | 練習会の作業場（開く・新しく始める・名簿・参加者・次のラウンド・手直し・点数・設定の操作を、保存つきで行う。1操作ごとにローカル保存） |
| `src/application/admin/practice/practice-roster-import-service.ts` | `PracticeRosterImportService` | CSV の読み取りと名簿への追加（追加件数・飛ばした件数を返す） |
| `src/application/admin/practice/practice-upload-service.ts` | `PracticeUploadService` | PIN を受け取ってアップロード・削除し、失敗を画面向けに分類する（PIN は保持しない） |
| `src/application/admin/ports/practice-session-store.ts`・`practice-upload-gateway.ts`・`roster-csv-reader.ts` | `PracticeSessionStore`・`PracticeUploadGateway`・`RosterCsvReader` | 端末内の保存、PIN付きアップロード・削除、CSV のバイト列の読み取りの契約 |
| `src/application/viewer/practice/practice-viewer-service.ts`（＋モデルの型ファイル） | `PracticeViewerService` | 練習タブの表示データ（読み込み中・成功・失敗・0件。一覧・日別・通算）の取得と保持。タブを開いたときと手動更新のときだけ読む |
| `src/infrastructure/supabase/supabase-practice-session-repository.ts` | `SupabasePracticeSessionRepository` | 公開キーでの3つの読み取りと JSON の変換（既存の `executeReadQuery`・`SupabaseErrorTranslator` を再利用） |
| `src/infrastructure/admin/local-storage-practice-session-store.ts`・`supabase-practice-upload-gateway.ts`・`text-decoder-roster-csv-reader.ts`・`math-pairing-random.ts` | `LocalStoragePracticeSessionStore`・`SupabasePracticeUploadGateway`・`TextDecoderRosterCsvReader`・`MathPairingRandom` | 端末内保存（失敗を値で返す）、PIN付きRPC、既存 `ImportTextDecoder` を使った CSV の文字コード判定、乱数の実装 |
| `src/presentation/admin/render-practice*.ts`・`handler-practice*.ts` | 練習の画面の描画関数群・操作ハンドラ | 名簿・参加者とコート数・ラウンド表示と手直し・点数・人ごとの設定・端末内の練習会一覧・アップロード済みの一覧、PIN ダイアログ。1ファイル200行目安で分割 |
| `src/presentation/viewer/render-practice*.ts` | 練習タブの描画関数群 | 練習日の一覧・日別・通算成績・0件・読み込み失敗・手動更新ボタン |
| `supabase/migrations/<timestamp>_practice_sessions.sql` | テーブル `practice_sessions`・読み取りRPC3本・PIN付きRPC2本 | 追加のみ（10本目） |
| `supabase/tests/database/09_rpc_practice_sessions.test.sql` | pgTAP | 許可・拒否・ロック・冪等性・削除 |
| `tests/` の上記に対応する試験、`tests/support/` の固定乱数の実クラス | 試験 | 単体（ドメイン・CSV 解析・集計）、実ブラウザ（localStorage・Shift_JIS・タップ・タブ・描画）、統合（ローカル Supabase。作成のみで実行は PENDING-001） |

## 変更方針の詳細

### 1. 練習機能のドメインを `src/domain/practice/` に置く（新しいプログラム成果物は作らない）
- **方針**: 閲覧ページ（読み取り・表示・集計）と運営ページ（作成・編集）の両方が使うため、shared-logic のドメイン層に新しいフォルダを足す。ドメイン層の既存規則（他層・DOM・ライブラリ・現在時刻・乱数に依存しない）を守る。
- **理由**: 既存の `Event`・`MatchTable` と同じく両ページで再利用する知識であり、層と依存の規則を新設せずに済む。新しい成果物（5つ目）を作ると設計書の構成表・確定判定表の改訂が増えるが、利点がない（YAGNI）。

### 2. ペア決めは「乱数を注入できるドメインサービス」にする（決定的に試験できる）
- **方針（AI決定）**: `PairingPlanner` は乱数の入口 `PairingRandom` を引数で受け取る。実装（`Math.random` を使う）はインフラ層に置き、`main` で組み立てる。試験では、同じ種から同じ列を返す実クラスを `tests/support/` に置く（ダミーでなく実装を持つクラス）。「今日の日付」「練習会ID の UUID」もドメインの外で作って渡す。
- 組み合わせの決め方（要件の優先順位 ①試合数 → ②条件 → ③重複）:
  1. **出場者の選び方（①）**: 直近の参加者追加以降のラウンドだけを数えた試合数が少ない人を優先して出場させる（全員が最初から参加なら、全ラウンドを数える。AC-019）。途中で参加した人は、参加後の最初のラウンドで必ず出場させる（AC-079）。同順位の中からの選び方は、②③の評価に含めて決める（①を保てる組み合わせの中に②を満たすものがあれば選ぶ。AC-020）。出場枠を超える人数が一度に参加したときは、累計の試合数が少ない人、次に乱数の順で出場枠に収める（要件が設計に委ねた点。AI決定）。
  2. **条件の評価（②）**: 費用は辞書順の組（固定ペアの違反数、人ごとの設定の違反数、試合全体の対戦種類の違反数、重複の費用）で比べる。左ほど強い（AC-034・AC-087・AC-088）。固定ペアの片方が休み・抜けのときは、残った人の固定ペアの条件を無効として評価する（AC-085）。
  3. **重複の費用（③）**: 同じペアの繰り返し1回の重みを、同じ相手との対戦の繰り返し1回の重みより大きくする（AC-081。具体の重みは差分設計で決める）。
  4. **探索**: 候補の数が少ないとき（小さな人数）は全探索、多いときは乱数による複数回の初期化と入れ替えによる改善を、回数の上限つきで行う（時間をドメインで読めないため、回数で区切る）。条件をすべて満たせる解が存在するなら見つける（AC-020・AC-026・AC-087・AC-088 の検証例は全探索の範囲に入る）。存在しないときは費用が最小の解を返し、エラーにしない（AC-033）。
  4a. **コート数と人数**: 使うコート数は「指定のコート数」と「参加者数÷4の切り捨て」の小さい方にする（AC-077）。参加者が4人未満のときはラウンドを作らず、人数が足りない理由を返す（AC-078。「試合を始める」「次のラウンド」とも）。
  5. **作り直し**: 直前の組み合わせと同じになったときは別の乱数で再探索し、①②を満たす別の候補があるなら別の候補を返す（AC-036。候補が1つしか無いときは同じものを返してよい）。
- **理由**: 要件の保証（「避けられる限り」「1回少ない候補は逆より選ばれる」）は、評価関数の順序と探索の網羅で決まる。乱数を入口の1か所に閉じ込めれば、ESLint の既存規則を変えずに、同じ種で同じ結果を試験できる。

### 3. 名前の規則は「正規化しない・完全一致」に決める（AC-063 を優先）
- **方針（AI決定）**: 練習用の名前（`PracticeMemberName`）は、前後の空白を除去し、1〜20文字（コードポイント）、制御文字・`<`・`>` を禁止する。NFKC 変換・空白の畳み込み・区切り文字（`・`・`/`・`,`・`、`）の拒否・予約語 `OPEN` の拒否は行わない。同名判定・通算の合算は完全一致で行う。AC-074 の「交流戦と同じ」は、長さの範囲と禁止文字（制御文字・`<`・`>`）を指すと解釈する。既存の `PlayerName` は変更せず、練習では使わない。
- **理由**: `PlayerName` の正規化は、全角と半角が異なる名前を別人として扱うという AC-063 と両立しない。練習の名前は CSV の取込セルの区切りや OPEN の表記とは無関係である。
- **記録**: ユーザー要件書の用語・受入基準の注記に、この解釈を差分設計で書き添える。

### 4. 名簿の人は内部の番号（メンバーID）で参照し、名前の修正は表示だけを変える
- **方針（AI決定）**: 名簿の1人ごとに、練習会の中で一意のメンバーIDを持たせる。ラウンド・人ごとの設定・参加の履歴は、名前でなくメンバーIDを参照する。名前を修正（AC-075）しても、作成済みのラウンドと設定の対応は崩れず、画面と通算には新しい名前が出る。名簿から削除した人は、次に作るラウンドから対象外になるが、作成済みのラウンドには残る（AC-076）ため、削除は「名簿からの除外」の印と過去の表示用の名前の保持で表す。
- **理由**: 要件が設計に委ねた「名簿の名前修正と既存ラウンドの関係」への決定。名前参照にすると、修正のたびに全ラウンドを書き換える必要が生じ、作成済みのラウンドを変えないという AC-018・AC-076 の精神に反する。

### 5. 保存の形は1つの JSON（版数つき）に統一する
- **方針（AI決定）**: ローカルストレージ・アップロード・DB・読み取りは、同じ JSON 形式（`schemaVersion` を持つ）を使い、変換は `PracticeSessionJson` の1か所に置く。ローカルストレージのキーは `pickle.practice.index.v1`（練習会の一覧と並びの情報）と `pickle.practice.session.<練習会ID>.v1`（1件の本体）に分ける（既存の `pickle.viewer.*`・`pickle.admin.*` と衝突しない接頭辞）。保存はその練習会の本体全体を毎回書き換える（最後に保存した内容が残る。AC-099）。保存に失敗したときは失敗を値で返し、画面に表示する（AC-098。操作は画面上では続けられるが、保存されていないことを表示し続ける）。端末のローカルの写しは、サーバー上の練習会を削除しても残す。
- **理由**: 形式を1つにすると、アップロードして読み込み直したものが、ローカルのものと同じ操作で続きを編集できる（AC-101）。版数でマイグレーションの余地を残す。

### 6. DB は新テーブル1つ＋RPC 5本（追加のみ）
- **方針（AI決定）**: テーブル `practice_sessions`（練習会ID・日付・名前・本体 JSON・作成/更新時刻。公開キーは SELECT のみ。RLS 有効）を追加する。公開キーの読み取り RPC は、練習日の一覧（日付・名前・要約）、1件（本体）、通算の元データ（点数が入った試合の4人と点数だけを全練習会分）の3本で、`admin_` で始まらない名前にする。PIN付き RPC は、アップロード（同じ練習会IDは上書き＝冪等）と削除の2本で、`admin_` で始まる名前にし、既存と同じ規約（SECURITY DEFINER・`search_path=''`・先頭で PIN 検証・失敗は `{ok:false, code}` を返す・1RPC=1トランザクション）に従う。失敗回数とロックは既存の PIN の仕組みを共有する（AC-100）。本体 JSON の大きさと形の簡易検査をサーバー側にも置く（上限は差分設計で決める）。
- **理由**: 通算成績を SQL で再実装すると、集計の規則（引き分け・並び順）が TypeScript と2か所に分かれる。通算の元データだけを返してクライアントで `PracticeStandings` を使えば、規則は1か所になる。閲覧の読み取りを `admin_` と分けることで、既存の配信物検査（閲覧バンドルに `admin_*` を含めない）をそのまま使える。
- **互換**: 追加のみ。DB を先に適用し、フロントを後から配信する（既存の手順）。

### 7. 運営ページの画面振り分け: 練習の画面だけは未認証でも開く
- **方針（AI決定）**: `#/practice` を、認証状態によらず練習の画面に振り分ける（`parseAdminHash` の例外）。ログイン前の練習の画面には、ログイン画面へ戻るリンクを付け、下部タブバーは出さない。ログイン後は6つ目のタブ「練習」として並べる。A-LOGIN には「練習（PINなし）」への入口を足す。ログアウトしても端末内の練習は消えない（セッションのPINだけを破棄する）。練習の画面は、交流戦のイベントの取得状態（`NoEvent`・通信失敗）に左右されない。練習の画面の中の切り替え（名簿・試合・成績・設定・端末内の一覧・アップロード済みの一覧）は、ハッシュを増やさず画面の状態で行う。
- **理由**: 要件（AC-001・AC-002）は、PIN なしで開けて使えることを求める。既存のタブ構造を壊さない最小の変更である。

### 8. PIN は練習のアップロード・削除のたびに入力させ、保持しない
- **方針（AI決定）**: アップロード・削除の操作で PIN 入力のダイアログを開き、入力した PIN を `PracticeUploadService` が1回だけ使って捨てる（`AdminSession`・`AuthorizedCommandExecutor` は使わない）。ログイン済みでも毎回入力させる。誤り・ロック・通信失敗は、既存の失敗の分類（`GatewayFailure`）の考え方に合わせた画面向けの文言に変換する。既存の `AdminCommandGateway` は変更せず、練習用のポート `PracticeUploadGateway` を別に定義する。
- **理由**: 既存の `AuthorizedCommandExecutor` は PIN 拒否で保持中のPINを破棄してログイン画面へ戻すため、未ログインで使う練習とは前提が合わない。ポートを分ければ、既存のゲートウェイの12操作を変更しない（変更に対して閉じる）。

### 9. 閲覧ページの「練習」タブは、交流戦の同期と独立して描く
- **方針（AI決定）**: `ViewerRoute` に `practice` を足す。固定表示（`PinnedRounds`）の対象は `home`・`round` に限る別の型（ラウンドを持つ画面）にし、`handlers.ts` の固定表示の更新は練習では行わない。練習タブは、同期状態が Failed・Loading でも開ける（`renderApp` の同期状態の分岐の外で描く）。練習タブには専用の簡素なヘッダー（タイトル）と、タブバー、本文、最終取得時刻のフッターを出し、「現在ラウンド」のバナーは出さない。読み込みは、`#/practice` を開いたとき（ハッシュの変化）と手動の更新ボタンのときだけで、定期更新・Realtime・画面復帰の再取得の対象にしない（AC-103）。「通算成績」は練習タブの中の切り替え（一覧・通算）で見せる。
- **理由**: 練習日の記録は、交流戦のイベントの有無と関係がない。同期の分岐の内側に置くと、イベント未選択のとき練習タブが見られなくなる。

### 10. 点数入力・手直し・条件設定の画面の決定（要件が設計に委ねた事項）
- **方針（AI決定）**: 点数は、各ペアの点数の横に「−5」「−1」「＋1」「＋5」のボタンを置き、タップで増減する（キーボードは使わない。文字入力欄を持たない）。未入力は「—」と表示し、どれかのボタンをタップすると 0 を基準に増減した値になる（「−」で 0 を入力できる。0〜99 に丸める）。入れ替えは「入れ替え」を押し、1人目・2人目の順にタップして確定する（試合中どうし・休みの人と試合中の人のどちらも）。作り直し・入れ替えは最新のラウンドだけに表示し、条件に反する入れ替えも警告なしで受け付ける（AC-089・AC-090）。入れ替えで人が変わった試合の点数と、作り直したラウンドの全試合の点数は消し（未入力に戻す）、人が変わらなかった試合と過去のラウンドの点数は変えない（AC-091・AC-092。集約 `PracticeSession` の操作の規則として持つ）。人ごとの設定は、名簿の1人を開いて、ペア種類の3つのON/OFF、「ペアにしない」「対戦させない」の相手（複数）、固定ペア（1人まで。相互）を設定する。練習会の名前は必須（初期値は「練習」）、1〜40文字（制御文字・`<`・`>` 禁止）。「新しい練習会を始める」では、直前に開いていた練習会の名簿（名前と性別）を引き継ぐか、空で始めるかを選べる。練習会の日付は、作るときに端末の当日の日付を初期値として入れ、手で変更できる（AC-106・AC-107。当日の日付はドメインの外で作って渡す）。コート数は 1以上（名簿の上限100名に合わせた実質上限は 25）の整数。練習会IDは UUID（`crypto.randomUUID`）で、運営ページのインフラ層の外（`main`・ハンドラ）で生成してドメインに渡す。
- **理由**: 要件の測定基準（AC-093〜AC-095）を満たす最小の構成にとどめる。0 を入力する手段を残すため、「未入力」と「0」を区別する。名簿の引き継ぎは、毎回の名簿の再入力の手間を減らす最小の機能（1つの選択）に限る。

### 11. 名簿のCSV読み取りは、既存の文字コード判定を再利用して自前で解析する
- **方針（AI決定）**: バイト列→文字列は既存の `ImportTextDecoder`（UTF-8 を厳密に試し、だめなら Shift_JIS）を、新しいポート `RosterCsvReader` の実装から使う（プレゼンテーション層からはポート経由）。解析は `RosterCsvParser`（純粋）で、引用符・CRLF・見出し行（1行目が「名前」で始まる）を扱う。SheetJS は使わない。読み込むファイルの大きさは 1MB 以下に制限する（超えたら読み取れないことを表示）。
- **理由**: 名簿は2列の単純な形で、SheetJS を呼ぶと閲覧・運営のバンドル分離や読み込みの手順が複雑になるだけである。既存の判定は実ブラウザ・実ファイルで試験済み。

### 12. 配信物検査・CI・設定は変更しない（既存の規則が新機能にも効く）
- **方針**: `scripts/check-dist.mjs`・`scripts/lib/dist-check.mjs`・`deploy.yml`・`package.json`・`eslint.config.js` は変更しない。確認は、ビルド後に `npm run check:dist` が通ること（閲覧ページの静的チャンクに `admin_*` の RPC 名・運営コード・SheetJS・qrcode が無いこと）と、閲覧ページが import する練習のモジュールが、ペア決め（`PairingPlanner`）・アップロードを含まないことで行う。閲覧ページが使うドメインは、一覧・日別・通算の表示に必要な値と `PracticeStandings`、`PracticeSessionJson` に限る。そのため、`PracticeSession`（集約）は組み合わせの生成を自分で呼ばず、`PairingPlanner` が作った組み合わせを引数で受け取ってラウンドに加える形にし、集約・JSON 変換のファイルは `PairingPlanner` を import しない（組み合わせの生成を呼ぶのは運営側のアプリケーション層 `PracticeWorkspace`）。
- **理由**: 既存の規則が、新しい RPC 名・フォルダ名にもそのまま働く。規則を増やす必要が生じたときは、差分設計・実装で判断する。

### 13. 試験の方針
- ドメイン: 条件付きの保証（AC-019〜AC-036・AC-079〜AC-092 の検証例）を、固定乱数で全探索の範囲と、乱数を変えた複数回で確かめる。CSV 解析・成績の集計・JSON 往復は単体試験。
- 実ブラウザ: localStorage の保存・復元・失敗、Shift_JIS と UTF-8 の同一名簿、点数ボタン、ログイン前の練習の画面、閲覧タブの0件・失敗・手動更新。
- DB: pgTAP（許可と拒否）と統合試験は、ローカル Supabase（Docker）で行う前提で作成する。実行は PENDING-001 と同じ制約で、実行できない場合は、本番に適用する前の手順（既存の運用手順書に記載の本番データの dump と動作確認スクリプト）をユーザーに報告する。
- 既存の試験は、変更が意図的な箇所だけを更新し、それ以外は変えない（AC-068・AC-069）。
- **理由**: 要件の保証の多くが「避けられる限り」「必ず」という条件つきのため、乱数を固定した決定的な試験と、乱数を変えた複数回の試験の両方で確かめる必要がある。外部連携（localStorage・Shift_JIS・Supabase）はダミーを使わず、実ブラウザ・実サービスで確かめる既存方針（layered-architecture.md 外部連携の試験方針）に従う。

### 注記の記載
対応方針で示す変更箇所は、１次検討結果である。その後の影響範囲調査等により、
その範囲が変更することは当然許容される

## リファクタリング検討結果
- **検討結果**: 不要（委任に基づき、ユーザーへの提案は行わない）
- **理由**: 画面を足すたびに型の和集合・タブの配列・振り分けの分岐を書き換える構造（運営ページ・閲覧ページの画面ID）は、OCP の観点では「拡張に開いていない」。同様の画面追加は今後も起こり得るため、画面を登録表にして追加だけで済ませるリファクタリングは候補になる。ただし、変更箇所は各ページ数か所の定数・型・分岐の追記にとどまり、既存の振る舞いは変わらない。リファクタリングには既存の試験（画面ID・タブ・振り分けの期待値）の広い修正が伴い、今回の変更の工数を大きく増やす。ユーザーはこの変更の判断を AI に委任し、WF の完走を指示している。提案しても「実施しない」と判断される見込みのため、リファクタリングは提案せず、既存変更（最小の追記）で進める。後続の変更で画面追加が続く場合は、改めて検討する。
