# 差分設計: 試験（新規の試験と、既存の試験の更新）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。方針は approach.md 13と dev-environment.md・layered-architecture.md「外部連携の試験方針」（ダミーを使わず、実ブラウザ・実サービスで確かめる）に従う。試験は `src/` と1対1の位置に置く（`tests/domain/practice/` など。program-structure.md 6章）。単体は Node（`*.test.ts`）、実ブラウザは `*.browser.test.ts`（Chrome）、統合は `*.integration.test.ts`（試験用 Supabase。手元のみ）。命名は `メソッド_状況_期待` 形式（既存に合わせる）。

## 1. 新規の試験（ファイル → 主な観点）

### 1.1 ドメイン（単体。`tests/domain/practice/`）
| 試験ファイル | 観点（AC） |
|---|---|
| `practice-session-id.test.ts`・`practice-session-name.test.ts`・`practice-date.test.ts`・`practice-member-name.test.ts`・`member-id.test.ts` | 形式・境界値（名前の1・20/40文字・21/41文字、制御文字・`<`・`>`、前後の空白、**正規化しない**〔全角と半角が別。AC-063〕、日付の実在・うるう年・形式、ID の範囲） |
| `gender.test.ts`・`pair-kind.test.ts`・`matchup-kind.test.ts` | `parseGenderToken`（男・男性・M・m・女・女性・F・f・空・空白のみ・不正。AC-008・070）、未設定は男（AC-009・027）、ペア種類3×性別の全組み合わせ、対戦種類6通りと順序によらない判定 |
| `match-score.test.ts` | 未入力の `step`（0を基準）、0・99の端（AC-095）、`isRecorded`・`hasAny`・`winner`（勝ち・負け・同点〔AC-096〕・未記録） |
| `practice-roster.test.ts` | 追加・同名拒否（AC-072）・100名と101人目（AC-074）・300件の上限・修正（AC-075）・削除して名簿と参加者の選択肢から外れる（AC-076）・削除済みの名前は同名判定に含まない・ID の連番 |
| `roster-csv-parser.test.ts` | AC-005〜008・070・073（見出しの有無で同じ名簿、1列・2列、クォート・改行・BOM・CRLF・空行、不正な性別・空の名前の行、「氏名」は見出しにならない） |
| `matchup-rules.test.ts`・`member-settings.test.ts` | 初期値すべて許可（AC-082・083）、相互性（AC-084）、矛盾の拒否（AC-086）、固定ペアの1人1人まで・付け替えの拒否、`dropMember`、自分自身の指定の拒否 |
| `practice-match.test.ts`・`practice-round.test.ts` | 4人の重複の拒否、休みの整合、`sameLineupAs` |
| `practice-session.test.ts` | 参加者・コート数（AC-010・011）、参加者の追加・抜けでラウンド・点数が不変（AC-016〜018）、`appendRound`・`replaceLatestRound`（点数が全消去。AC-092）・`swapInLatestRound`（試合中どうし・休みと試合中・点数が変わる試合だけ消える・同じペア内の入れ替えは消えない・休みどうしの拒否。AC-037〜038・090・091）・`recordScore`（過去のラウンドも修正。AC-040）・`scoredRecords`・`carryRosterTo`・`restore` |
| `practice-standings.test.ts` | AC-042〜045・064・096・097・104（山口・田中・佐藤・鈴木の並びの検証例）、引き分け、複数練習会の合算、未入力の除外 |
| `practice-session-json.test.ts` | `toJson`→`fromJson` の往復で等価（全フィールド）、`VERSION`・`FORMAT`・`REFERENCE`・`RANGE`・`DUPLICATE`、未知のキーを無視、前方互換、サイズの上限、**DB の検査関数（`private.practice_payload_issue`）と同じ上限定数**（試験で定数を突き合わせる） |
| `pairing-context.test.ts`・`pairing-cost.test.ts`・`pairing-evaluator.test.ts`・`pairing-search.test.ts`・`pairing-planner.test.ts` | delta-design-pairing-planner.md の各章の観点。固定乱数（`SeededPairingRandom`）で決定的に検査 |
| `pairing-planner.guarantees.test.ts` | 乱数の種を100通り変えて、保証（AC-019・020・022・026・033・079〜081・087・088）が崩れないこと。8〜12人の複数ラウンドを作り、窓の試合数の差が常に1以下 |
| `pairing-planner.performance.test.ts` | 100名・25コート（全員出場）、100名・20コート（休みあり）、設定あり・履歴10ラウンドで `plan` が **2000ms 以内**（壁時計は桁違いの劣化を見る粗い安全網。実測は PC で最大 133ms 程度。並列実行・CI の負荷で 800ms 超になった実績があり、300ms は不安定だったため DS-23 で見直した。性能の主な保証は時間に依存しない評価回数の検査）。試験のテストタイムアウトは 60秒に延ばし（既定の 5000ms は全体の並列実行・CI で測定回数ぶんの合計が超えたため。DS-26）、測定は上限内に収まった時点でやめる。評価回数が上限（25,000回＋全探索の上限）を超えない（評価回数の記録つきの実クラスで検査） |
| `viewer-bundle-boundary.test.ts`（`tests/domain/practice/`。ファイルを読む単体試験） | 閲覧ページが import するモジュール（`practice-session*.ts`・`practice-standings.ts`・値オブジェクト）が `pairing-` を import していない。運営専用の import（`@/application/admin/`・`@/infrastructure/admin/`）を含まない（approach.md 12。ビルド後の `check:dist` の前段の検査） |

### 1.2 アプリケーション層（単体）
| 試験ファイル | 観点 |
|---|---|
| `tests/application/admin/practice/practice-workspace.test.ts` | `start`（最後に開いた練習会の復元・なければ新規・壊れていれば `restoreIssue`。AC-047）、`startNew`（現在の練習会が変わらず残る。名簿の引き継ぎ。AC-110・111）、`open`・`importRemote`・`hasLocal`、`update`（1操作1保存・失敗で変更なし・保存失敗で `saveStatus='Failed'` を保ちメモリは更新。AC-098）。ストアは `InMemoryPracticeSessionStore`（失敗を注入） |
| `practice-round-service.test.ts` | 「試合を始める」「次のラウンド」（AC-012・015）、4人未満の拒否（AC-078）、人数不足でコート減（AC-077）、作り直し（AC-036）、保存される（AC-039） |
| `practice-roster-import-service.test.ts` | 追加件数と飛ばした件数（読み取れない行＋同名・上限。AC-073）、`TOO_LARGE`・`UNREADABLE`、取込でエラーにならない |
| `practice-remote-service.test.ts` | 失敗コードの対応、**PIN が引数以外に残らない**（ロガーの記録・オブジェクトのフィールドに PIN の文字列がない）、失敗時に端末の内容が不変（AC-052）、上書き確認（AC-102）、削除後も端末の写しが残る。ゲートウェイは `RecordingPracticeUploadGateway`、リポジトリは `InMemoryPracticeSessionRepository` |
| `tests/application/viewer/practice/practice-viewer-service.test.ts` | 一覧・通算の取得、0件（AC-061）、失敗と回復、`openSession`（無い・失敗・不正ID）、**`load` を呼んだときだけ読む**（リポジトリの呼び出し回数。AC-103）、古い応答で上書きしない（連続呼び出し） |

### 1.3 インフラ層
| 試験ファイル | 種別 | 観点 |
|---|---|---|
| `tests/infrastructure/supabase/practice-session-mapper.test.ts` | 単体 | 正常・`api_version` 不一致・形式不正（`DataAccessError('Unexpected')`。値を含まない）・範囲外の記録行を捨てる |
| `tests/infrastructure/supabase/supabase-practice-session-repository.test.ts` | 単体（接続できないホスト。既存の `admin-unreachable.ts` の方法） | 通信失敗が `DataAccessError('Communication')` になる |
| `…/supabase-practice-session-repository.integration.test.ts` | 統合（試験用 Supabase。手元のみ） | アップロードした練習会を読む往復（AC-054・059・062）。**作成のみで、実行は PENDING-001 と同じ制約で保留になりうる** |
| `tests/infrastructure/admin/practice-upload-result-mapper.test.ts` | 単体 | 既知のコード・形の不正の `UNEXPECTED` |
| `…/supabase-practice-upload-gateway.test.ts`・`….integration.test.ts` | 単体（接続できないホスト）／統合 | 通信失敗の分類。PIN・本文をログに出さない。統合: 誤PIN・ロック・上書き・削除（AC-050〜056・100） |
| `…/local-storage-practice-session-store.browser.test.ts` | 実ブラウザ（実際の `localStorage`） | 保存と復元（再読み込み相当で新しいインスタンスを作って読む。AC-047）、複数の練習会（AC-110）、容量超過（`tests/support/storage-quota.ts` の方法）で `QUOTA`（AC-098）、一覧の破損で空として扱う、本体の破損で `CORRUPT`、キーが既存の `pickle.viewer.*`・`pickle.admin.*` と衝突しない、最後に保存した内容が残る（AC-099） |
| `…/text-decoder-roster-csv-reader.browser.test.ts` | 実ブラウザ | 同じ内容を UTF-8（BOMあり・なし）と Shift_JIS で保存したバイト列が、同じ文字列になる（AC-071）、1MB超は `TOO_LARGE`、バイナリは `UNREADABLE` |
| `…/math-pairing-random.test.ts` | 単体 | 範囲（0以上 max 未満）、`max` が不正なら `RangeError` |
| `tests/shared/format-date.test.ts` | 単体 | ゼロ埋め・月の境目（現地の日付）。AC-106 |

### 1.4 プレゼンテーション（実ブラウザ）
| 試験ファイル | 観点 |
|---|---|
| `tests/presentation/admin/practice-ui-state.test.ts`・`practice-messages.test.ts` | 初期値、全 `PracticeErrorCode`・`PracticeRemoteFailure` の文言が日本語で内部コードを含まない |
| `render-practice*.browser.test.ts`（各描画ファイル） | 描画の構造（見出し・ボタン・`aria` 属性・`data-*`）、点数の部品（未入力「—」・4つのボタン・文字入力欄がない。AC-093）、最新だけに作り直し・入れ替えがあり過去のラウンドにはない（AC-089）、保存失敗の表示（AC-098）、名前が `textContent`（`<script>` を含む名前が実行されない）、320px・360pxで横にずれない |
| `handler-practice*.browser.test.ts` | ログイン前（`loggedIn=false`）でも名簿・試合・点数が動く（AC-001・002）、点数ボタンのタップで画面の値が変わる（AC-094）、入れ替えの2タップ、属性の改ざんで状態が壊れない、PIN ダイアログ（誤PIN・ロック・通信失敗でダイアログが閉じず、確定後に PIN 欄が空。AC-050・100）、同じ ID の上書き確認（AC-102）、`PracticeWorkspace` は `AdminSession` のログアウトで消えない |
| `tests/presentation/viewer/render-practice*.browser.test.ts`・`handler-practice.browser.test.ts`・`practice-view-text.test.ts` | 一覧（日付の新しい順・同日は別項目。AC-058）、日別（コート・休み・点数。AC-059）、通算（AC-062）、0件・失敗・読み込み中、**練習会を作成・変更・削除する操作が存在しない**（ボタン・`data-action` の網羅。AC-060）、`load` は開いたときと更新のときだけ（AC-103）、イベント未選択・同期失敗でも開ける |
| `tests/presentation/practice-flow.browser.test.ts`（実ブラウザの通し試験） | 名簿（手動＋CSV）→参加者・コート数→試合を始める→点数→次のラウンド→再読み込み（新しいインスタンスで復元）→人ごとの成績。`InMemoryPracticeSessionStore` ではなく実際の `LocalStoragePracticeSessionStore`（実 `localStorage`）で行う |

### 1.5 試験用の実クラス（`tests/support/`）
`SeededPairingRandom`・`InMemoryPracticeSessionStore`・`RecordingPracticeUploadGateway`・`InMemoryPracticeSessionRepository`（delta-design-infrastructure.md 4章）。ほかに、`practice-builders.ts`（`PracticeSession` を人数・ラウンド数を指定して組み立てる補助。ドメインの実クラスを使う）。

## 2. 既存の試験の更新（意図的な変更の箇所に限る。AC-068・069）
| 試験 | 更新内容 |
|---|---|
| `tests/presentation/admin/routing.test.ts` | `ADMIN_TAB_ROUTES` が6つ（末尾に `practice`）、`#/practice` は未認証でも `practice`、未認証の他のハッシュは従来どおり `login` |
| `tests/presentation/admin/render-admin-app.browser.test.ts` | タブバーが6つ、練習の画面は未認証でも描かれる（ヘッダーが簡素版）、練習のダイアログの描画。`AdminRenderContext` に `practice` を足す |
| `tests/presentation/admin/handlers.browser.test.ts`・`handler-dispatch.browser.test.ts` | `practice-` の振り分け、`onSubmit`・`onChange`・`onCancel` の練習の分岐、既存の分岐が不変 |
| `tests/presentation/admin/ui-state.test.ts`・`render-login.browser.test.ts` | `practice` の初期値、ログイン画面に練習の入口 |
| `tests/support/admin-handler-kit.ts` | `AdminServices` に `practice`（実クラスの `PracticeWorkspace`＋`InMemoryPracticeSessionStore` ほか）を足す |
| `tests/presentation/all-screens-theme.browser.test.ts` | `adminContext` に `practice` を足し、`ROUTES` に `practice` を加える。練習の画面（運営・閲覧。ログイン前・ログイン後・ダイアログ・0件・結果あり）を走査の対象に加える（白テーマ・「今ここ」が無いこと。UR-005・033） |
| `tests/presentation/viewer/routing.test.ts`・`render-app.browser.test.ts`・`handlers.browser.test.ts`・`view-text.test.ts` | `#/practice` の解決、3つ目のタブ、練習タブが同期状態の画面でも開く、`showRound` が練習で固定表示を作らない、`tabPractice` の文言 |
| `tests/application/viewer/round-navigation.test.ts` | `RoundScreen` 型の追加に伴うコンパイル確認（振る舞いは不変） |
| `tests/presentation/styles/contrast.test.ts` | 新しい色の組み合わせ（既存の変数どうし）を足す場合に、組み合わせの一覧へ追加 |
| `tests/scripts/check-dist.test.ts`・`dist-check.test.ts` | 変更しない（確認のみ）。ビルド後の `npm run check:dist` が通ることは最終確認で行う |
| `supabase/tests/database/01・04` | delta-design-db-rpc.md 7章 |
| 統合試験の補助（`tests/support/integration-*.ts`） | 練習会の後始末（作った練習会の削除）を足す必要が出たら追加（実装時に判断） |

## 3. 手動確認（動作確認Step・ユーザー実施の分担）
- 実機のスマホ（iOS Safari・Android Chrome）の幅360pxで、練習の画面（運営・閲覧）が読める・押せる・横にずれない。100名・25コートのペア決めの体感（1秒以内）。Excel で保存した Shift_JIS の CSV の取込。本番への DB 適用と、アップロード・読み込み・削除・閲覧タブの確認（本番データを汚さない試験用の練習会で行い、後で削除する）。ここは `testing/manual-test-plan.md` に項目として追加する（Step12 の doc-sync）。
