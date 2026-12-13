# 差分タスクリスト

> 変更WF 202612111000-login-dropdown-qr-tab のフェーズ2 Step8。実行者が change-task-planner-prompt.md と impl-task-planning のルールに従って作成した（サブエージェントなし。.aide/tmp/p2b-gen-tasks.mjs で生成。依存・競合・ウェーブの検証つき）。入力: delta-design.md と分割7本・impact-analysis.md（更新版）・approach.md・program-structure.md の見出し。実装コードは含まない。

## 運用ルール（実装ループ coding-test-2review への申し送り）

1. **ウェーブ**: 下の表のウェーブ番号の順に実行する。同じウェーブのタスクは、同じ実装ファイル・同じ試験ファイル・同じ CSS を触らない（スクリプトで検証済み）。ウェーブ内は並列で起動してよい。依存先がすべて完了したタスクは、次のウェーブを待たず起動してよい。
2. **1つのファイルを触るタスクは1つだけ**。複数の機能が触る hot なファイル（render-admin-app.ts・handlers.ts・admin.css・handlers.browser.test.ts ほか）は、1つの親タスクに全部の変更をまとめてある（D-020・D-025・D-026）。他のタスクはそのファイルを編集しない。
3. **チェック表・タスクリストの書き込み衝突の回避**（前の変更WFのレビューの指摘）: impl-process-checklist.md の更新は「1工程=1行」。各担当は、更新の前にファイルを読み直し、**自分の行だけを str_replace で最小編集**する（ファイル全体を読み書きしない）。タスクリストの状態行も同様（全体の書き戻しをしない）。ウェーブの開始前に、チェック表とタスクリストの控えを `.aide/tmp/` へ複製する（Node で複製。git は使わない）。
4. **ウェーブ途中の全体の型検査・結線の試験**: 呼び出し側が後のウェーブで更新されるため、ウェーブ2〜4 の途中は、全体の `npm run typecheck`・`lint`・結線の試験が一時的に通らない（例: D-011→D-012・D-015、D-016→D-017、D-018→D-025・D-026、D-019→D-026、D-021→D-025・D-027）。各タスクは**自分の試験**を通し、全体の確認はウェーブ5の完了後と Step11 工程①で行う。解消するタスクは各タスクの「備考」に書いた。
5. **CI のフォント差**: ピクセル幅の試験は、重なり・はみ出し・最小サイズ・横スクロールなしという幾何的な不変条件と、余裕のある下限で検査する（絶対幅の厳密な比較をしない）。メディアクエリは viewport 基準のため、幅 360px 以下の検査は setViewport で viewport も合わせる。
6. **禁止事項**: git の操作をしない／運営PIN・開発者PINの値をコード・試験・記録に書かない（試験は試験用の仮の値だけ。新しい試験は PIN を使わない）／本番のDBへ接続しない（D-006 は書くだけで実行しない）／公開ページ（presentation/viewer・application/viewer）を変更しない。
7. **事前承認**: ユーザーは質問25で「確認を挟まず本番公開まで」を選択した（本タスクリストの承認は Step9 で事前承認として記録する）。

## ウェーブ表

| ウェーブ | タスク（同時に実行できる） |
|---|---|
| 1 | D-001 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP ／ D-002 ポート TeamChoiceReader ／ D-005 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加 ／ D-011 練習の下部画面に share を追加（PRACTICE_VIEWS） ／ D-014 共有画面の本文を renderShareSections に切り出す ／ D-016 コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除） |
| 2 | D-003 SupabaseTeamChoiceReader と toTeamChoices ／ D-004 TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装 ／ D-006 本番の動作確認スクリプトに手順11（チーム一覧）を追加 ／ D-008 運営側 PaddleTapCounter（公開側の複製） ／ D-012 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加 ／ D-015 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加） |
| 3 | D-007 運用手順書: ログインの手順・12本目・公開の順序 ／ D-009 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験 ／ D-013 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験） ／ D-017 コート数の既定値の扱い（courtCountOf）と試験の期待値の更新 ／ D-018 login-state: 送信可否を「選んだチームが一覧にある」に ／ D-021 AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す |
| 4 | D-010 運営側 paddle-icon（renderPaddleIcon・bindPaddle） ／ D-019 render-login: チームのドロップダウン（4つの状態） ／ D-022 handler-login: 選択・再読み込み・送信ボタンの更新 ／ D-024 handler-actions: ログインの前に選んだチームが一覧にあることを確認 ／ D-028 ui-state: teamIdInput のコメント更新 |
| 5 | D-020 admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄 ／ D-023 handler-dispatch: team-choices-reload の操作 ／ D-025 handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新 ／ D-026 render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR ／ D-027 main.ts: 一覧サービスの組み立て・パドルの登録 |

ウェーブ数: 5。親タスク: 28件。

## 依存関係グラフ

```mermaid
graph TD
  D001["D-001"]
  D002["D-002"]
  D002 --> D003
  D002 --> D004
  D005["D-005"]
  D001 --> D006
  D001 --> D007
  D008["D-008"]
  D008 --> D009
  D008 --> D010
  D009 --> D010
  D011["D-011"]
  D011 --> D012
  D011 --> D013
  D014["D-014"]
  D011 --> D015
  D014 --> D015
  D016["D-016"]
  D016 --> D017
  D015 --> D017
  D018["D-018"]
  D004 --> D019
  D018 --> D019
  D010 --> D020
  D012 --> D020
  D019 --> D020
  D004 --> D021
  D004 --> D022
  D018 --> D022
  D021 --> D022
  D022 --> D023
  D021 --> D024
  D001 --> D025
  D018 --> D025
  D019 --> D025
  D021 --> D025
  D022 --> D025
  D024 --> D025
  D004 --> D026
  D010 --> D026
  D015 --> D026
  D018 --> D026
  D019 --> D026
  D003 --> D027
  D004 --> D027
  D010 --> D027
  D021 --> D027
  D028["D-028"]
```

### 実行リンク（矢印の左が完了したら右を開始。依存先のないタスクは並列スタート）

- 並列スタート: D-001、D-002、D-005、D-008、D-011、D-014、D-016、D-018、D-028
- D-002 → D-003
- D-002 → D-004
- D-001 → D-006
- D-001 → D-007
- D-008 → D-009
- D-008、D-009 → D-010
- D-011 → D-012
- D-011 → D-013
- D-011、D-014 → D-015
- D-016、D-015 → D-017
- D-004、D-018 → D-019
- D-010、D-012、D-019 → D-020
- D-004 → D-021
- D-004、D-018、D-021 → D-022
- D-022 → D-023
- D-021 → D-024
- D-001、D-018、D-019、D-021、D-022、D-024 → D-025
- D-004、D-010、D-015、D-018、D-019 → D-026
- D-003、D-004、D-010、D-021 → D-027

循環依存: なし（スクリプトでトポロジカルな順序＝ウェーブの昇順を検証済み）。同一ファイル・同一試験ファイルの競合: なし（スクリプトで全ファイルを検証済み）。

## タスク一覧

### タスク D-001: 本番・ローカルDBのチーム一覧関数 list_team_choices と pgTAP
- ウェーブ: 1
- 種別: 新規追加
- 対象ファイル: `supabase/migrations/20261211100000_list_team_choices.sql`
- テストファイル: `supabase/tests/database/14_team_choices.test.sql`
- 依存先: なし
- 設計参照: delta-design-db-team-choices.md §1・§2（DD-DB-1〜9）
- テスト観点:
  - 関数が引数なし・SECURITY DEFINER・STABLE・search_path 空で、anon・authenticated だけが実行でき PUBLIC には付かない
  - teams の直接 SELECT は anon・authenticated とも 42501 のまま
  - 戻りは ok:true と teams 配列。各要素のキーは id と display_name の2つだけ。並びは作成日時の昇順→ID の昇順（同じ作成日時の行を含む）
  - 既存の kpc-yokohama（KPC）が含まれる／秘密情報の語を含まない／改名と削除が次の呼び出しに反映／全削除で []
  - plan(18)
- 備考: 本番へ適用しない（適用は開発者が手元の PC で行う）。PIN の値を書かない。既存の 01〜13 の試験・マイグレーションは変更しない。

### タスク D-002: ポート TeamChoiceReader
- ウェーブ: 1
- 種別: 新規追加
- 対象ファイル: `src/domain/ports/team-choice-reader.ts`
- テストファイル: なし（型定義（インターフェース）だけで実行ロジックがないため。実装の試験は D-003・D-004）
- 依存先: なし
- 設計参照: delta-design-team-choice-layers.md §1（DD-TC-1〜3）
- テスト観点:
  - list(): Promise<readonly Team[]>。Team は既存のドメイン型。TeamReader を変更しない
- 備考: domain 層。他の層を import しない。

### タスク D-003: SupabaseTeamChoiceReader と toTeamChoices
- ウェーブ: 2
- 種別: 新規追加
- 対象ファイル: `src/infrastructure/supabase/supabase-team-choice-reader.ts`
- テストファイル: `tests/infrastructure/supabase/supabase-team-choice-reader.test.ts`
- 依存先: D-002
- 設計参照: delta-design-team-choice-layers.md §2（DD-TC-4・5）
- テスト観点:
  - 正常（2件・順序保持）／0件
  - ok が false・teams 欠落・要素が配列でない・id が形式外・display_name が空や21文字や非文字列は FormatError。1件でも不正なら全体が失敗
  - 通信失敗が DataAccessError になる（実クラスで確認。スタブ・ダミーを使わない）
  - supabase-team-reader.test.ts を雛形にする
- 備考: infra 層。import できるのは domain・shared と同フォルダの共通部品だけ（eslint.config.js）。

#### サブタスク
- D-003-1: toTeamChoices（純粋関数。形式不正は FormatError）
- D-003-2: SupabaseTeamChoiceReader.list（コンストラクタ＋ list。executeReadQuery で RPC を1回呼び DataAccessError に変換）

### タスク D-004: TeamChoiceService（ログイン画面のチーム一覧の状態）と試験用のインメモリのポート実装
- ウェーブ: 2
- 種別: 新規追加
- 対象ファイル: `src/application/admin/team-choice-service.ts`
- テストファイル: `tests/application/admin/team-choice-service.test.ts`、`tests/support/in-memory-team-choice-reader.ts`（試験用。ポートを満たす実クラス。成功・失敗を切り替えられる）
- 依存先: D-002
- 設計参照: delta-design-team-choice-layers.md §3（DD-TC-6〜10）
- テスト観点:
  - 初期 Idle／ensureLoaded で Loading→完了で Loaded（通知1回）／失敗で Failed（通知1回・choices 空）
  - Failed からの load で Loaded／Loading 中の load が読み取りを1回しか呼ばない
  - invalidate のあとに古い読み込みが終わっても Idle のまま
  - contains（ある・ない・Loaded 以外は偽）／同じ表示名の2チームを両方保持
- 備考: application 層。import は domain・shared・同フォルダだけ。

#### サブタスク
- D-004-1: model（コンストラクタ＋ model）
- D-004-2: subscribe
- D-004-3: load（再読み込み。進行中は共有・reject しない・開始時は通知しない）
- D-004-4: ensureLoaded（Idle のときだけ load を開始。Promise は void で捨てる）
- D-004-5: invalidate（Idle に戻し世代を進める。通知なし）
- D-004-6: contains（Loaded のときだけ真になりうる）

### タスク D-005: 配信物の検査: 閲覧ページの禁止規則に list_team_choices と実装ファイルを追加
- ウェーブ: 1
- 種別: 既存変更
- 対象ファイル: `scripts/lib/dist-check.mjs`
- テストファイル: `tests/scripts/dist-check.test.ts`
- 依存先: なし
- 設計参照: delta-design-db-team-choices.md §3
- テスト観点:
  - 閲覧のチャンクの本文に list_team_choices を含むと team_choices_rpc で検出／含まなければ検出されない
  - 閲覧のチャンクの元ファイル名に supabase-team-choice-reader・team-choice-service を含むと team_choice_source で検出
  - 運営ページのチャンクが list_team_choices を含んでも検出されない
  - 既存の A12（閲覧の禁止正規表現の網羅）が変わらず成功
- 備考: ADMIN_FORBIDDEN_*・DEV_FORBIDDEN_* は変更しない。

### タスク D-006: 本番の動作確認スクリプトに手順11（チーム一覧）を追加
- ウェーブ: 2
- 種別: 既存変更
- 対象ファイル: `scripts/smoke-prod-rpc.mjs`
- テストファイル: なし（本番のDB・運営PINに接続する手動確認用スクリプトのため、自動試験を置かない（接続する本番がない環境では実行できない）。構文は lint で確認し、実行は開発者が本番適用の直後に行う）
- 依存先: D-001
- 設計参照: delta-design-db-team-choices.md §4
- テスト観点:
  - 公開キーだけで list_team_choices を1回呼び、ok・teams 配列・各要素のキーが id と display_name だけ・TEAM_ID のチームを含む、を確かめる
  - 失敗の説明にチームID・表示名・応答の本文・PIN・キーを出さない
  - 既存の手順0〜10 の順序・内容を変えない
- 備考: 本タスクでは実行しない（本番に接続しない）。PIN の値を書かない。

### タスク D-007: 運用手順書: ログインの手順・12本目・公開の順序
- ウェーブ: 3
- 種別: 既存変更
- 対象ファイル: `docs/operations-checklist.md`
- テストファイル: なし（手順書（文書）で実行ロジックがないため）
- 依存先: D-001
- 設計参照: delta-design-tests-rollout.md §4・delta-infra-interface.md §10
- テスト観点:
  - ログインの手順を「チームIDを入力」から「チームを選ぶ」に（チームID が出てくる7か所・共有が出てくる2か所・パドルの1か所を確認）
  - マイグレーションの適用順序に12本目 20261211100000_list_team_choices を追記
  - 公開の順序: PR の全検査 → 本番DBへ先に適用（手元PC・PIN は関与しない）→ スモーク手順11 → main へマージして画面を公開 → 確認。先に画面を公開するとログインできなくなる旨
  - PIN の値を書かない
- 備考: docs/release-team-cutover.md は変更しない（前回の切替の履歴）。

### タスク D-008: 運営側 PaddleTapCounter（公開側の複製）
- ウェーブ: 2
- 種別: 新規追加
- 対象ファイル: `src/presentation/admin/paddle-tap-counter.ts`
- テストファイル: `tests/presentation/admin/paddle-tap-counter.test.ts`
- 依存先: なし
- 設計参照: delta-design-header-paddle.md §1（DD-PD-1）
- テスト観点:
  - 1〜9回目は false・10回目で true
  - 5秒ちょうどは続き・5秒を超えたらそのタップを最初として数え直す
  - 成功後の次のタップは1回目
  - 公開側 tests/presentation/viewer/paddle-tap-counter.test.ts と同じ表を使う
- 備考: 公開側のコードを写す。公開側のファイルは変更しない。

#### サブタスク
- D-008-1: tap（最初のタップから5秒以内の10回目で true。5秒を過ぎたら数え直し。成功後は数え直し）

### タスク D-009: 運営側パドルの絵（paddle-icon.svg）と公開側との同一性の試験
- ウェーブ: 3
- 種別: 新規追加
- 対象ファイル: `src/presentation/admin/paddle-icon.svg`
- テストファイル: `tests/presentation/admin/paddle-parity.test.ts`
- 依存先: D-008
- 設計参照: delta-design-header-paddle.md §2・DD-PD-2
- テスト観点:
  - 公開側 src/presentation/viewer/paddle-icon.svg と内容がバイト単位で一致
  - 運営側と公開側の PaddleTapCounter に同じ入力の表を与えて同じ結果（試験は src の import 規則の対象外。確認済み）
- 備考: 公開側の SVG は変更しない。

### タスク D-010: 運営側 paddle-icon（renderPaddleIcon・bindPaddle）
- ウェーブ: 4
- 種別: 新規追加
- 対象ファイル: `src/presentation/admin/paddle-icon.ts`
- テストファイル: `tests/presentation/admin/paddle-icon.browser.test.ts`
- 依存先: D-008, D-009
- 設計参照: delta-design-header-paddle.md §3（DD-PD-3〜5）
- テスト観点:
  - ボタンが48px以上で名前「ピックルボール」を持つ（幅・高さは min-width/min-height の指定を確認）
  - 1〜9回目のタップでは navigate が呼ばれず、表示も変わらない
  - 5秒以内の10回目で devUrl へ navigate／5秒を超えたら数え直し／移動後に数え直し
  - 画面の作り直し（replaceChildren）のあとも root の委譲で動く／解除すると動かない
  - 運営のログイン状態（localStorage の鍵）に触れない
- 備考: 環境変数は読まない（devUrl を引数で受ける）。公開側のファイルを import しない。

#### サブタスク
- D-010-1: renderPaddleIcon（button.paddle-icon・aria-label「ピックルボール」・data-action=paddle-tap・SVG をインライン）
- D-010-2: bindPaddle（root でクリックを委譲。devUrl は引数で必須。10回目で navigate。解除関数を返す）

### タスク D-011: 練習の下部画面に share を追加（PRACTICE_VIEWS）
- ウェーブ: 1
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/practice-ui-state.ts`
- テストファイル: `tests/presentation/admin/practice-ui-state.test.ts`、`tests/presentation/admin/handler-practice.browser.test.ts`（PRACTICE_VIEWS を使う期待があるときだけ）
- 依存先: なし
- 設計参照: delta-design-qr-tabs.md §1（DD-QR-2）
- テスト観点:
  - PRACTICE_VIEWS が play・roster・settings・share の4つ（この順）
  - PracticeView が share を受け付ける／standings は一時停止のまま PRACTICE_VIEWS に含まれない
  - handler-practice の practice-view が share を受け付け、許可外の値は無視される
- 備考: 型の連鎖: render-tab-bars.ts（D-012）・render-practice.ts（D-015）が網羅の型エラーになる。それぞれのタスクで解消する。

### タスク D-012: 下部タブの表示名: 交流戦の「共有」→「QR」、練習に「QR」を追加
- ウェーブ: 2
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/render-tab-bars.ts`
- テストファイル: `tests/presentation/admin/render-tab-bars.browser.test.ts`
- 依存先: D-011
- 設計参照: delta-design-qr-tabs.md §2（DD-QR-1・2）
- テスト観点:
  - 交流戦の5項目の5番目の表示名が「QR」（項目数・並び・記号・href=#/share は不変）で、運営ページのタブに「共有」の文字がない
  - 練習の項目が試合・名簿・対戦設定・QR の4つで、QR は data-view=share・id=practice-tab-share・aria-controls=practice-panel
  - role=tablist・aria-selected・選択表示は従来どおり
- 備考: コメントの項目数（5項目・3項目）も更新する。

### タスク D-013: 下部画面の記憶: 練習の許可に share を含める（コメント更新と試験）
- ウェーブ: 3
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/screen-memory.ts`
- テストファイル: `tests/presentation/admin/screen-memory.browser.test.ts`
- 依存先: D-011
- 設計参照: delta-design-qr-tabs.md §3（AC-023・030）
- テスト観点:
  - 練習で share を開いていた端末は、再読み込み・再ログインのあとも share で開く
  - 成績（standings）・書き換えられた値は「試合」で開く
  - 交流戦で share を記憶していた端末は share で開く（AC-023）
- 備考: コードは変えない見込み（PRACTICE_VIEWS から導く）。コメントの「3画面」だけ更新する。

### タスク D-014: 共有画面の本文を renderShareSections に切り出す
- ウェーブ: 1
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/render-share.ts`
- テストファイル: `tests/presentation/admin/render-share.browser.test.ts`
- 依存先: なし
- 設計参照: delta-design-qr-tabs.md §4（DD-QR-5）
- テスト観点:
  - renderShare の DOM（main > section.card / section.note・#qr-canvas・#public-url・#copy-status・data-action の copy-url と save-qr・[data-qr-error]）が従来と同じ
  - renderShareSections の2要素を別の親に入れても同じ操作・同じ ID になる
  - 表示文言（見出し「参加者へ案内する」・案内文・ボタン）が変わらない
- 備考: QR_CANVAS_ID・QR_ERROR_SELECTOR・QR_ERROR_MESSAGE の export を維持する。

#### サブタスク
- D-014-1: renderShareSections（新規。.card と .note の2つの section を返す。内容は従来と同じ）
- D-014-2: renderShare（変更。main.admin-main に renderShareSections を入れる。戻りの DOM は従来と同じ）

### タスク D-015: 練習の本文: share 画面を読み込み状態に関係なく出す（publicUrl の追加）
- ウェーブ: 2
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/render-practice.ts`
- テストファイル: `tests/presentation/admin/render-practice-share.browser.test.ts`（新規）、`tests/presentation/admin/render-practice.browser.test.ts`（publicUrl の追加）
- 依存先: D-011, D-014
- 設計参照: delta-design-qr-tabs.md §5（DD-QR-4）
- テスト観点:
  - view=share のとき、loadStatus が Idle・Loading・失敗でも QR・URL・コピー・PNG保存・前日確認が出る（スケルトンにならない）
  - 保存状態バーは share でも従来どおり出る（未送信・読み込み失敗を隠さない）
  - view=share の panel が role=tabpanel・aria-labelledby=practice-tab-share
  - share 以外の view は従来どおり（Idle・Loading ではスケルトン）
  - 練習の記録・名簿に何も書かない（描画だけ）
- 備考: PracticeRenderInput に publicUrl: string（必須）を追加。呼び出し元の render-admin-app.ts は D-026 で更新。

### タスク D-016: コート数の初期値: DEFAULT_COURT_COUNT=3（defaultCourtCount の削除）
- ウェーブ: 1
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/render-practice-play.ts`
- テストファイル: `tests/presentation/admin/render-practice-play.browser.test.ts`
- 依存先: なし
- 設計参照: delta-design-court-default.md §1（DD-CT-1・3）
- テスト観点:
  - 参加者0・1・4・8・12・30人のいずれでも、入力欄の初期値が 3
  - 入力欄が空に戻ったときも 3 を表示
  - 運営が変えた値（ui.courtCountInput）は描き直しで 3 に戻らない
  - MIN_PARTICIPANTS・MAX_COURTS・人数不足の案内は変わらない
- 備考: defaultCourtCount を削除するため、handler-practice-play.ts（D-017）が型エラーになる。D-017 で解消する。

### タスク D-017: コート数の既定値の扱い（courtCountOf）と試験の期待値の更新
- ウェーブ: 3
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/handler-practice-play.ts`
- テストファイル: `tests/presentation/admin/court-count-default.browser.test.ts`（新規）、`tests/presentation/practice-flow.browser.test.ts`（コート数・4項目・publicUrl）、`tests/presentation/admin/practice-screens.browser.test.ts`（publicUrl）
- 依存先: D-016, D-015
- 設計参照: delta-design-court-default.md §2・§3（DD-CT-1〜3）
- テスト観点:
  - 入力が空のとき DEFAULT_COURT_COUNT(3)。範囲検査（1〜25・整数）は変えない
  - 初期値のまま 12人→3コート・8人→2コート・5人→1コート・3人→組まず「人数が足りない」
  - 入力欄を 5 にして20人→5コート／8人で 5 → 2コート／範囲外は従来どおり理由を示す
  - 記録される court_count は入力値で、試合数より大きくても表示・DB の検査に影響しない
  - practice-flow の下部タブ項目の期待（4項目）と renderPractice への publicUrl の追加
- 備考: handlers.browser.test.ts の courtCountInput の期待は D-025 が更新する（同じ試験ファイルを1つのタスクだけが書くため）。

### タスク D-018: login-state: 送信可否を「選んだチームが一覧にある」に
- ウェーブ: 3
- 種別: 既存変更＋新規追加
- 対象ファイル: `src/presentation/admin/login-state.ts`
- テストファイル: `tests/presentation/admin/login-state.test.ts`
- 依存先: なし
- 設計参照: delta-design-login-screen.md §1（DD-LG-3・6）
- テスト観点:
  - teamSelected=false なら PIN が正しくても canSubmit=false／true で PIN 形式が正しければ true／未指定なら検査しない
  - ロック・期限切れ・通信エラー・拒否のメッセージが従来と同じ（「チームIDまたはPINが正しくありません」を含む）
  - resolveSelectedTeamId: 一覧にある／ない／空／一覧が空
  - 試験のうち teamIdInput を使う34件を teamSelected の表に置き換える
- 備考: teamIdInput の削除は破壊的。呼び出し側は render-admin-app.ts（D-026）・handlers.ts（D-025）で更新する。

#### サブタスク
- D-018-1: describeLogin（変更。LoginExtra.teamIdInput を teamSelected に。TeamId の import を除く。メッセージの選び方は不変）
- D-018-2: resolveSelectedTeamId（新規の純粋関数。入力が一覧にあればそれ、なければ空文字）

### タスク D-019: render-login: チームのドロップダウン（4つの状態）
- ウェーブ: 4
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/render-login.ts`
- テストファイル: `tests/presentation/admin/render-login.browser.test.ts`
- 依存先: D-004, D-018
- 設計参照: delta-design-login-screen.md §2（DD-LG-1・4・5）
- テスト観点:
  - ラベル「チーム」が select に結ばれ、チームIDの入力欄がない
  - 選択肢は先頭の案内の行＋全チームの表示名（textContent）。選択肢の文字に ID を出さない（value に ID）。同じ表示名の2チームは別の行で、選んだ行の ID が value
  - selectedTeamId の行が選ばれた状態で開く／なければ案内の行
  - 読み込み中（Idle・Loading）: select 無効・aria-busy・状態の文言／失敗: 文言「チームの一覧を読み込めませんでした」＋再読み込みのボタン（高さ48px以上）／0件: 「選べるチームがありません」・再読み込みなし
  - 「選択中」の行（#team-selected）は常に描かれ、選択がなければ hidden、あれば全文
  - ログインボタンは description.canSubmit に従う
  - 幅 360・320px で横スクロールなし（幾何的な検査。文字幅の絶対値に頼らない）
- 備考: TEAM_ID_INPUT_ID を TEAM_SELECT_ID に置き換える。呼び出し元は render-admin-app.ts（D-026）。

### タスク D-020: admin.css: ヘッダーのパドル・幅360px以下の詰め・ログインの選択欄
- ウェーブ: 5
- 種別: 既存変更
- 対象ファイル: `src/presentation/styles/admin.css`
- テストファイル: `tests/presentation/admin/admin-layout.browser.test.ts`、`tests/presentation/styles/contrast.test.ts`（パスは実装時に検索。選択欄・パドルの配色の検査）
- 依存先: D-010, D-012, D-019
- 設計参照: delta-design-header-paddle.md §5（DD-PD-7）・delta-design-login-screen.md §6
- テスト観点:
  - ヘッダー（1024・360・320px。setViewport で viewport も合わせる）: 部品が重ならない・内側に収まる・高さ64px以下・横スクロールなし・パドルが先頭でログアウトが右端・パドル/切替/ログアウトが48px以上・チーム名の幅が40px以上・60文字の名前は末尾「…」・全文が title と aria-label
  - パドル: 透明・枠なし・タップしても見た目が変わらない（:focus・:active で outline なし）
  - 下部タブ（練習4項目・320px）: 各項目が幅/4に近く（±1px）文字が欠けない（scrollWidth<=clientWidth）・横スクロールなし・高さ56px以上
  - ログインの選択欄: 高さ56px・無効のとき文字色が通常のまま（opacity 1）でコントラスト4.5:1以上・枠3:1以上・幅320pxで横スクロールなし
  - 「選択中」の行が折り返して20文字の表示名の全文が見える
- 備考: 同じ CSS ファイルを1つのタスクに集約（ヘッダー・パドル・選択欄）。絶対ピクセル幅の厳密な比較をしない（CI のフォント差）。

### タスク D-021: AdminServices に teamChoices を追加し、試験の土台（admin-handler-kit）に既定を足す
- ウェーブ: 3
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/handler-support.ts`
- テストファイル: `tests/support/admin-handler-kit.ts`（既定の TeamChoiceService。インメモリの読み取りで Loaded・2チーム）、`tests/presentation/admin/handler-support.browser.test.ts`（AdminServices に関する期待があるときだけ）
- 依存先: D-004
- 設計参照: delta-design-team-choice-layers.md §4
- テスト観点:
  - AdminServices が teamChoices: TeamChoiceService を持つ（必須）
  - createHandlerKit が既定の TeamChoiceService（Loaded・2チーム）を services に含み、createHandlerKit を使う9ファイルの試験が変更なしで動く
  - 既存の handler-support の試験が通る
- 備考: main.ts（D-027）・handlers.integration.browser.test.ts（D-025）・handlers.browser.test.ts（D-025）が型エラーになる。それぞれのタスクで解消する。

### タスク D-022: handler-login: 選択・再読み込み・送信ボタンの更新
- ウェーブ: 4
- 種別: 新規追加
- 対象ファイル: `src/presentation/admin/handler-login.ts`
- テストファイル: `tests/presentation/admin/handler-login.browser.test.ts`
- 依存先: D-004, D-018, D-021
- 設計参照: delta-design-login-screen.md §3（DD-LG-7・10・11）
- テスト観点:
  - PIN 形式が正しくても未選択なら送信ボタンが無効／選ぶと有効（PIN 欄の入力・フォーカスを保つ）
  - 一覧にない値は無視される（属性の書き換え）
  - 「選択中」の行が選択に追従（全文・hidden）
  - 再読み込み: Failed から Loading を描き、成功で Loaded になり選択できる
  - ロック中・送信中は選んでも有効にならない
- 備考: 実クラス（TeamChoiceService・インメモリのポート）で試験する。スタブ・ダミーは使わない。

#### サブタスク
- D-022-1: updateLoginSubmit（送信ボタンの disabled と「選択中」の行を更新。再描画しない）
- D-022-2: selectTeam（空または一覧にある値だけ ui.teamIdInput に反映し、updateLoginSubmit を呼ぶ）
- D-022-3: reloadTeamChoices（load を開始し rerender。完了の通知で描き直される）

### タスク D-023: handler-dispatch: team-choices-reload の操作
- ウェーブ: 5
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/handler-dispatch.ts`
- テストファイル: `tests/presentation/admin/handler-dispatch.browser.test.ts`
- 依存先: D-022
- 設計参照: delta-design-login-screen.md §4（handler-dispatch）
- テスト観点:
  - data-action=team-choices-reload で reloadTeamChoices が呼ばれ、他の操作に影響しない
  - 既存の data-action の振り分けが変わらない

### タスク D-024: handler-actions: ログインの前に選んだチームが一覧にあることを確認
- ウェーブ: 4
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/handler-actions.ts`
- テストファイル: `tests/presentation/admin/handler-actions.browser.test.ts`
- 依存先: D-021
- 設計参照: delta-design-login-screen.md §4（DD-LG-7）
- テスト観点:
  - 一覧にないチーム（未選択を含む）では session.login を呼ばず再描画だけ
  - 一覧にあるチームで PIN が誤りなら loginRejected が立つ（従来の動作）／通信エラーは loginCommunicationError
  - 成功時の動作（pinInput の消去・モード復元・ナビゲーション）は変わらない
- 備考: 試験のログイン系の組み立ては kit の既定（D-021）を使う。

### タスク D-025: handlers: 選択の変更・一覧の読み込みの契機・購読と、結線の試験の更新
- ウェーブ: 5
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/handlers.ts`
- テストファイル: `tests/presentation/admin/handlers.browser.test.ts`（ログイン・コート数・共有→QR・練習の QR の期待）、`tests/presentation/admin/handlers.integration.browser.test.ts`（ローカル Supabase。選んでログイン）
- 依存先: D-001, D-018, D-019, D-021, D-022, D-024
- 設計参照: delta-design-login-screen.md §4（DD-LG-9・10）・delta-design-court-default.md §3・delta-design-qr-tabs.md §6
- テスト観点:
  - select の change で ui.teamIdInput と送信ボタンが更新され PIN 欄の入力が消えない
  - onInput は pin だけ。refresh は未ログインで ensureLoaded を呼ぶ／ログイン中からログアウトした最初の refresh で invalidate して取り直す
  - 購読（teamChoices）の解除が Unbind で行われる
  - 統合: 実DB（12本目を適用したローカル Supabase）で一覧が出て、選んで運営PINでログインできる／誤った PIN は従来の文言で拒否
  - コート数の初期値 3・「共有」→「QR」・練習の QR タブの押下で記録を変えずに切り替わる（handlers.browser.test.ts の期待の更新）
- 備考: 同じ試験ファイル（handlers.browser.test.ts・handlers.integration.browser.test.ts）は本タスクだけが書く。AdminServices を直接組み立てている箇所に teamChoices を足す。

### タスク D-026: render-admin-app: ヘッダーの4部品・QR の出し分け・ログイン画面・練習の QR
- ウェーブ: 5
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/render-admin-app.ts`
- テストファイル: `tests/presentation/admin/render-admin-app.browser.test.ts`、`tests/presentation/all-screens-theme.browser.test.ts`
- 依存先: D-004, D-010, D-015, D-018, D-019
- 設計参照: delta-design-header-paddle.md §4・delta-design-qr-tabs.md §6・delta-design-login-screen.md §5
- テスト観点:
  - ヘッダーが パドル・チーム名（空なら作らない）・切替・ログアウトの順。パドルが先頭
  - route=share は現在のイベントなし・読み込み中・通信失敗のいずれでも QR・URL を出す。他のタブは従来どおり（「現在のイベントがありません」など）
  - QR の描画（drawQr）が練習の share でも行われる
  - practiceScreen が publicUrl を渡す
  - ログイン画面: AdminRenderContext.teamChoices を写して select・状態を描く。未指定は Idle 扱い
  - ログイン画面（ヘッダーなし）にパドルがない
  - 全画面の配色の試験（all-screens-theme）にログインの select・パドル・share が含まれ基準を満たす
- 備考: AdminRenderContext に任意の teamChoices? を追加（renderAdminApp の呼び出し116件は変更不要）。

### タスク D-027: main.ts: 一覧サービスの組み立て・パドルの登録
- ウェーブ: 5
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/main.ts`
- テストファイル: なし（コンポジションルート（具象の組み立て）で、ロジックを持たないため単体試験を置かない。結線は D-025 の統合試験と Step11 の動作確認で確認する）
- 依存先: D-003, D-004, D-010, D-021
- 設計参照: delta-design-team-choice-layers.md §5・delta-design-header-paddle.md（DD-PD-3）
- テスト観点:
  - TeamChoiceService（SupabaseTeamChoiceReader・タイムアウト10秒）を作り services.teamChoices に入れる／render の入力に teamChoices.model() を渡す
  - bindPaddle(root, { devUrl: BASE_URL + dev/ }) を登録（環境変数を読むのは main.ts だけ）
  - readLastTeamId の初期入力は維持
  - typecheck・lint が通る（ESLint の import 規則: main.ts は infrastructure/supabase を許可）

### タスク D-028: ui-state: teamIdInput のコメント更新
- ウェーブ: 4
- 種別: 既存変更
- 対象ファイル: `src/presentation/admin/ui-state.ts`
- テストファイル: なし（コメントだけの変更で実行ロジックがないため）
- 依存先: なし
- 設計参照: delta-design-team-choice-layers.md §6
- テスト観点:
  - teamIdInput の説明を「ログイン画面で選んでいるチームのID（空は案内の行）。直近にログインしたチームのIDを初期値にし、一覧にあるときだけ選択状態として使う」に更新。型・初期値は不変

## 網羅性チェック結果

- チェック回数: 2回（1回目で、設計項目 #33（main.ts のパドル登録）が D-027 に含まれていることと、#34 の試験の所有者を確認。2回目で漏れなし）
- 設計書の総変更項目数: 35件（下の対応表）
- タスクリストの総タスク数: 28件（サブタスク 18件）
- 最終結果: 漏れなし

| # | 設計の変更項目 | タスク | # | 設計の変更項目 | タスク |
|---|---|---|---|---|---|
| 1 | DBの関数 list_team_choices | D-001 | 2 | pgTAP 14（18 tests） | D-001 |
| 3 | dist-check の禁止規則 | D-005 | 4 | smoke 手順11 | D-006 |
| 5 | ポート TeamChoiceReader | D-002 | 6 | SupabaseTeamChoiceReader・toTeamChoices | D-003 |
| 7 | TeamChoiceService | D-004 | 8 | AdminServices.teamChoices | D-021 |
| 9 | kit の既定（試験の土台） | D-021 | 10 | main.ts の組み立て | D-027 |
| 11 | ui-state.ts のコメント | D-028 | 12 | login-state（teamSelected・resolveSelectedTeamId） | D-018 |
| 13 | render-login（select・4状態） | D-019 | 14 | handler-login（新規） | D-022 |
| 15 | handlers.ts（change・refresh・購読） | D-025 | 16 | handler-dispatch（reload） | D-023 |
| 17 | handler-actions（login の確認） | D-024 | 18 | render-admin-app の loginScreen | D-026 |
| 19 | admin.css（選択欄・ヘッダー・パドル） | D-020 | 20 | practice-ui-state（share） | D-011 |
| 21 | render-tab-bars（QR） | D-012 | 22 | screen-memory（コメント・記憶） | D-013 |
| 23 | render-share（renderShareSections） | D-014 | 24 | render-practice（share・publicUrl） | D-015 |
| 25 | render-admin-app の body・drawQr・practiceScreen | D-026 | 26 | DEFAULT_COURT_COUNT | D-016 |
| 27 | handler-practice-play（courtCountOf） | D-017 | 28 | PaddleTapCounter | D-008 |
| 29 | paddle-icon.svg・同一性の試験 | D-009 | 30 | paddle-icon（renderPaddleIcon・bindPaddle） | D-010 |
| 31 | ヘッダー4部品（render-admin-app の header） | D-026 | 32 | 運用手順書 | D-007 |
| 33 | main.ts の bindPaddle | D-027 | 34 | 既存の試験の期待値の更新（所有者は delta-design-tests-rollout.md の表） | D-011〜D-026 |
| 35 | 統合試験（実DBで選んでログイン） | D-025 |  |  |  |

## タスクサマリー
- 新規追加タスク: 8件（D-001・002・003・004・008・009・010・022）
- 既存変更タスク: 19件
- 既存変更＋新規追加（login-state）: 1件
- GUI 実装: render-login（D-019）・render-admin-app（D-026）・admin.css（D-020）・render-share（D-014）・render-practice（D-015）・render-tab-bars（D-012）に含む（GUI 実装として別に数えない）
- 合計: 28件（ウェーブ 5）
