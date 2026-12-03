# 差分設計: 本番適用の手順・動作確認・試験・運用文書・設計書の反映

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」「更新が必要な設計資料」より分割
> 対象: `scripts/smoke-prod-rpc.mjs`（新規）、`docs/operations-checklist.md`（変更）、試験（新規・更新）、`testing/manual-test-plan.md`（追記）、`pending-issues.md`（PENDING-001 への追記）、`mockups/`（再作成）、設計書38ファイルの設計同期の方針。実装コードは書かない。
> ユーザー判断（approach.md・影響分析の承認 Step5）: **今回に限り、ローカル Supabase の `npm run test:db`・`npm run test:integration` を通さずに、新しいマイグレーションを本番へ適用して公開する。** これは infra-interface-design.md 2.3（試験環境→本番）・dev-environment.md 10章からの逸脱であり、リスク（approach.md R1・R2）はユーザーが受容した。代替の安全策（i〜iv）で、検出できる範囲を補う。

## 変更対象1: 本番への適用の手順（approach.md「適用手順」を、運営者・開発者が実行できる形にしたもの）
| # | 手順 | 実行者 | 失敗したとき |
|---|---|---|---|
| 1 | 適用前の安全策: 本番DBの現状のデータを `supabase db dump --data-only` で保存する（保存先は非公開の場所。リポジトリに入れない。operations-checklist.md 4-2 の手順 2 と同じ） | 開発者 | 保存できなければ適用しない |
| 2 | **DB先**: 新規マイグレーション2本を `supabase db push --db-url` で本番へ適用する（operations-checklist.md 1-2 と同じ方法。接続文字列はその場の環境変数のみ）。`migration list` で8件すべてが適用済みを確認する | 開発者 | 途中で失敗したら、フロントを公開せず、原因を直す前進のマイグレーションを追加する（ダウンマイグレーションは作らない） |
| 3 | **適用直後の本番の動作確認**（変更対象2のスクリプトを1回実行）。問題があれば、フロントを公開しない | 開発者（PIN は運営者から口頭で受け取り、その場の環境変数にだけ与える） | 結果が期待と異なる RPC があれば公開を中止し、DB を前進で直す。旧フロントのままなら利用者に影響はない（旧RPC・`team1`/`team2` を残しているため） |
| 4 | 確認後、試験用イベントを削除する（変更対象2の「後片付け」）。削除前に `app_state.current_event_id` が試験用イベントでないことを確認する | 開発者（SQL Editor） | 削除できなければ、試験用イベントの名前（「【試験・削除可】」）で運営者が見分けられる。現在イベントにはしない |
| 5 | フロントを `main` へ `--no-ff` でマージして配信する（DB先→フロントの順を守る。operations-checklist.md 4章。変更凍結の前に行う） | 開発者 | Actions が失敗すれば公開されない（前の版が残る）。DB は新しい列・関数を残したままでも旧フロントは動く |
| 6 | 公開後、本番で manual-test-plan.md の新しい項目（MT-020 以降: 白テーマ・行列表・名簿の自動作成・OPEN 伝播）を確認する | ユーザー（運営者）＋開発者 | 問題があれば、変更対象3の戻す手順を実施する |
- 実装WFでの扱い: 手順1〜6のうち、2・3・4・5 は本番への操作であり、ユーザーの明示的な指示と確認のもとで行う（この変更ワークフローの完了処理の外。実装WFの動作確認Stepで案内する）。
- 注意: 試験用イベントの作成から削除までは、他の運営操作と同時に行わない。誤PINを使わない（PIN のロックを避けるため、確認は正しい PIN で1回ずつ実行する）。

## 変更対象2: 本番の動作確認スクリプト `scripts/smoke-prod-rpc.mjs`（新規）
- 目的: 適用直後に、新RPC3本と再定義した `admin_assign_rest_player`・`get_snapshot` が本番で動くことを、**試験用の新しいイベント**だけを使って1回ずつ確かめる。実際のイベント・現在イベントには触れない。
- 入力（環境変数。値をファイル・出力・ログに出さない）: `SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`ADMIN_PIN`。足りなければ、値を表示せず、足りない変数名だけを示して終了する。公開キーが `sb_secret_`・`service_role` の形なら使わず終了する（既存の `SupabaseClientFactory` と同じ深層防御）。
- 実行環境: Node（`@supabase/supabase-js` で `client.rpc()` を呼ぶ。`persistSession` 等はfalse）。CI では実行しない。`dist/` に含まれない。ただし `npm run lint`（`eslint .`）の対象には含まれるため、実装WFで lint が通ることを確認する（delta-program-structure.md 4章）。環境変数の管理規則（本番向け・手元で実行時のみ・リポジトリや Secrets に置かない）は program-structure.md 7.2 に追記する。
- 処理（1回ずつ。失敗した時点で止め、以降は実行しない。各結果は「成功/失敗・戻りの `code`」だけを表示し、PIN・キー・名簿の名前などの値は表示しない）:
  1. `crypto.randomUUID()` で試験用イベント ID を作り、`admin_create_event`（名前: 「【試験・削除可】」を含む。`admin_set_current_event` は**呼ばない**）。
  2. `admin_import_match_table`（`p_roster` の引数を**省略**して呼ぶ。新しいフロントのゲートウェイと同じ呼び方）。試験用試合表は3ラウンド×2コートで、次の条件を満たす（手順3〜6の前提）: 起点にする人 X がラウンド2とラウンド3に登場する／ラウンド2に休憩者 Y（ラウンド2の試合に出ないが、ラウンド1かラウンド3には登場する＝名簿に入る人。X とは別人）が1人以上いる／ラウンド1にも休憩者がいる。→ `get_snapshot(p_event_id)` で、`roster.members` が期待どおり（登場順・重複なし・OPEN なし。休憩者 Y も、ほかのラウンドに登場するため含まれる）、`matches` の件数が試合表と同じ、`roster.team1`・`roster.team2` も従来の形で入っていることを確かめる。続けて、同じ内容を `p_roster: null`（JSON の null）を明示して再送し、同じ結果になること（`VALIDATION` にならない。JSON の null を「指定なし」として扱う分岐の確認。QA1回目 F-1）。
  3. `admin_open_slot_from_round`（ラウンド2の1人）→ ラウンド2・3の同名の枠だけが OPEN で、ラウンド1は変わらず、`roster.absent` に `{name, from_round: 2}` が入ること、戻りの `slots`・`previous_absent_from_round` が期待どおりであること。
  4. `admin_assign_rest_player`: 欠席者 X を、ラウンド2の OPEN 枠（手順3で OPEN になった枠）へ割り当てようとして `NOT_REST_PLAYER` になること（欠席者の拒否）。続けて、ラウンド2の休憩者 Y（欠席者でない。手順2で用意）を、同じラウンド2の OPEN 枠の1つへ割り当てて成功すること（既存の動作が保たれる）。
  5. `admin_restore_open_slots`（手順3の戻りの `name`・`slots`・`previous_absent_from_round` を使う）→ 期待値は次のとおり。`restored_count` は「手順3で OPEN になった枠の数 − 1」、`skipped_count` は 1（手順4で Y が入った枠は、他の操作で埋まっているため戻さない）。`get_snapshot` は、**手順4で Y を割り当てた1枠を除いて**手順2の直後の状態（欠席者なし＝`roster.absent` が空・ほかの枠が元の名前）と一致する。欠席の記録は、一部が戻せなくても `previous_absent_from_round`（ここでは NULL）に戻る。（旧記述の「手順2の直後の状態と一致」は、手順4の割当を含めると成り立たないため修正した。QA1回目 D-2）
  6. `admin_import_match_table` に `p_roster`（手順2の名簿と、欠席者1人）を指定して復元 → `get_snapshot` の `roster.members`・`roster.absent` が指定どおりであること。
  7. 名簿の上限の確認（任意・1回）: 101名になる試合表（試験用イベント上）で `admin_import_match_table` が `VALIDATION`（`TOO_LONG`）を返し、試合表・名簿が変わらないこと。
- 終了時の表示: 各手順の成功/失敗の一覧と、試験用イベント ID（削除のため）。終了コード: すべて成功なら 0、1つでも失敗なら 1。
- 削除（後片付け）: 削除用の RPC は無いため、運営者が Supabase ダッシュボードの SQL Editor で `delete from public.events where id = '<試験用のUUID>';` を実行する（`matches`・`roster_members` は外部キーの `on delete cascade` で一緒に消える）。削除前に `app_state.current_event_id` が試験用イベントでないことを確認する。実行後、SQL Editor の履歴から PIN を含む記録が無いか確認する（本スクリプトは PIN を SQL に入れないため通常は無い）。
- 限界（approach.md R2）: 1回ずつの実行であり、**原子性（途中失敗でも全体が戻る）・同時実行・権限の拒否系（PIN なし・誤 PIN・ロック）は確かめられない**。これらは pgTAP・統合試験で後日確認する（PENDING-001）。

## 変更対象3: 問題が起きたときに旧フロントへ戻す手順（approach.md「安全策 iv」）
| # | 手順 |
|---|---|
| 1 | 新フロントの `main` へのマージを取り消し（マージコミットの revert。コミットは git-commit-workflow 経由で行う）、直前の公開版を GitHub Pages に再配信する（`.github/workflows/deploy.yml`。DB は変更しない） |
| 2 | 旧フロントは、旧RPC（`admin_replace_match_table`・`admin_open_slot`・`admin_replace_roster`）と、`get_snapshot` の `roster.team1`・`roster.team2` だけを使うため、新しい列・新RPC が DB に残っていても動く |
| 3 | 新フロントで作られたデータ（名簿の先頭50名を team=1、残りを team=2 に保存した状態・欠席者の記録）は、旧フロントでも読める。旧フロントでは欠席者が休憩者の一覧に出る可能性があるが、表示だけの影響。名簿の分け方が気になる場合は、旧フロントの設定画面で名簿を保存し直す（`absent_from_round` は消える） |
| 4 | DB 側の新しい列・関数は、旧フロントへ戻しても削除しない（削除は、新フロントを再公開しないと決めたとき、次のリリースで別途行う。2段階の方針） |

## 変更対象4: 運用手順書 `docs/operations-checklist.md`（変更。AC なし。運用文書）
| 箇所 | before | after | 変更理由 |
|---|---|---|---|
| 冒頭の「現在の状態」（12行付近） | 「…マイグレーション6本は適用済み…」 | 「…マイグレーション8本のうち6本は適用済み（7・8本目は本変更で適用予定。適用後に更新）」。適用後に実施日を書き込む | 新規マイグレーション2本 |
| 1-2「マイグレーション（DB定義）を適用する」（24〜32行付近） | 「`supabase/migrations/` の6ファイルを…」「6件すべてが適用済み」 | 「8ファイル」「8件」。新規2本の説明を1行ずつ追記 | 件数の更新 |
| 3「当日の運用」の項目3（名前の変更・OPEN枠…） | 名前の変更・OPEN枠・休憩者の割り当ては編集画面で行う | 追記: 「名前を消して OPEN にすると、その名前の以降のラウンドの枠も OPEN になります（欠席者として扱い、休憩者・割当候補に出ません）。名簿は試合表の取込時に自動で作られるため、設定画面での名簿の入力は不要です」 | 運営への案内 |
| 4-2「DBの変更を伴う場合」 | 手順3: ローカルで `test:db`・`test:integration` を通してから本番へ | 手順3 の後に注記を追加: 「本変更（名簿の自動作成・OPEN の伝播）に限り、ユーザー判断でローカル試験を通さずに適用した。その代わり、適用直後に `scripts/smoke-prod-rpc.mjs` で試験用イベントの動作確認を行い、後日ローカルで試験を実行する（PENDING-001）。通常の変更は従来どおり試験を通してから適用する」。手順4 の前に「本番の動作確認」の1行を追加（試験用イベントの削除手順を含む） | 逸脱の記録と、動作確認の手順 |
| 8「設定一覧」 | マイグレーション6件の適用 | 追加: 「[ ] マイグレーション7・8 を適用し、`smoke-prod-rpc.mjs` で動作確認して試験用イベントを削除した」「[ ] 後日、ローカル Supabase で `test:db`・`test:integration` を実行した（PENDING-001）」 | チェック表の更新 |
| 141行付近 | 「マイグレーション6件」を含む記述 | 8件へ更新（実装WFで該当行を確認） | 件数の更新 |

## 変更対象5: 試験
### 5-1. 既存の試験の更新（期待値を、名簿の型・文言・新RPC に合わせる。影響分析に記載の約43ファイル）
- ドメイン: `roster.test.ts`（チーム別の期待値を、1つの一覧・欠席者・`activeAt`・`fromStoredTeams` に）・`event.test.ts`・`event-snapshot.test.ts`・`match-table.test.ts`（`restPlayersOf`・`assignRestPlayer`・`namesNotIn` の削除）・`match-table-import-validator.test.ts`（49箇所。名簿引数・名簿照合の削除、`ROSTER_TOO_LARGE`）・`match-table-import-report.test.ts`・`next-match-finder.test.ts`・`tests/support/domain-builders.ts`（名簿の組み立てヘルパー）。
- アプリケーション・インフラ: `event-admin-service.*`（`saveRoster` の削除）・`match-table-edit-service.*`（OPEN 化の伝播・`ABSENT_PLAYER`）・`match-table-import-service.*`（コンストラクタの `eventRepository`・commit 直前の再取得・新ゲートウェイ）・`restore-operations.browser.test.ts`（`RestoreSlotNameOperation` の削除、`RestoreOpenSlotsOperation`・`RestoreMatchTableOperation` の更新）・`snapshot-mapper.test.ts`・`tests/fixtures/get-snapshot.json`（`members`・`absent` を追加し、旧形の読み取りも試験）・`admin-rpc-payload-serializer.test.ts`・`supabase-admin-command-gateway.*`・`viewer-home-query.test.ts`。`tests/support/integration-seed.ts`・`integration-seeder.ts` は旧RPC（`admin_replace_roster`・`admin_replace_match_table`）を直接呼んで試験データを投入しており、旧RPC が DB に残る限り変更不要（新RPC で作った名簿との関係を検証する試験には、新RPC を呼ぶ投入ヘルパーを追加する）。`integration-fixture.ts` は名簿の組み立てがあれば追従する。
- プレゼンテーション: `render-all.browser.test.ts`・`render-app.browser.test.ts`・`render-home.browser.test.ts`・`render-picker.browser.test.ts`・`handlers.browser.test.ts`・`handlers.integration.browser.test.ts`（閲覧）、`render-admin-app.*`・`render-dialog.*`・`render-settings.*`・`render-import.*`・`settings-form.test.ts`・`handler-forms.*`・`handler-actions.*`・`handler-support.*`・`messages.test.ts`・`template-csv.test.ts`（運営）。
### 5-2. 新規の試験（delta-program-structure.md 1.1 のとおり）
`absent-entry.test.ts`・`roster-extractor.test.ts`・`open-propagation-plan.test.ts`・`RestoreOpenSlotsOperation` の試験・`render-all-table.browser.test.ts`・コントラスト比の計算の試験（`contrast.test.ts`）・全画面の描画に「今ここ」が無いことの試験・新ゲートウェイ操作の統合試験・pgTAP の 07。
### 5-3. 実行する試験・実行しない試験（今回の判断）
| 種別 | 実装WFでの扱い |
|---|---|
| 型検査（`npm run typecheck`）・静的解析（`npm run lint`）・単体試験（`npm test`）・ビルド（`npm run build`）・配信物検査（`npm run check:dist`） | **実行する**（全部通すこと） |
| 実ブラウザ試験（`npm run test:browser`）のうち DB 接続を要さないもの | **実行する** |
| 統合試験（`*.integration.test.ts`・`*.integration.browser.test.ts`。ローカル Supabase 必須） | **作成とレビューまで**。実行しない（PENDING-001） |
| pgTAP（`npm run test:db`）・DB の同時実行確認（`npm run verify:db-concurrency`） | **作成とレビューまで**。実行しない（PENDING-001） |
| 手動試験（manual-test-plan.md MT-020 以降） | 公開後に実機で確認（変更対象1の手順6） |
| ゲートウェイを要する application 層の振る舞い（`RestoreOpenSlotsOperation` の skipped 経路・`MatchTableImportService.commit` の再取得・`MatchTableEditService.openSlot` の NO_CHANGE） | 統合試験として**作成とレビューまで**（ダミー・スタブは作らない）。今回の実行では**検証されない**。補う手段は、本番の動作確認スクリプト（RPC 側）と、公開後の手動試験 MT-024・MT-025。リスクとして「リスクの扱い」R10 に記載（QA1回目 D-4） |
- 理由: ユーザー判断（本番へ適用してよいというリスク受容）。実行しない試験は、後日 Docker が使える PC のローカル Supabase で実行する。

## 変更対象6: manual-test-plan.md への追記（MT-020 以降。実装WFで追記）
| ID（仮） | 内容 | 要件 |
|---|---|---|
| MT-020 | 白テーマ: iOS Safari・Android Chrome の幅360pxで、閲覧・運営の全画面が白背景で、文字・ボタン・状態表示が読める。OS のダークモード設定でも白のまま | REQ-C-001 |
| MT-021 | 「今ここ」の文字が、閲覧・運営の全画面・ダイアログ・トーストに無い。現在ラウンドの行が色・太い枠・「▶」で分かる | REQ-C-002 |
| MT-022 | 全コート一覧の行列表: 行=ラウンド・列=コート・右端=休憩者。ラウンド列・見出し行が固定され、領域内で縦横にスクロールでき、ページ全体が横にずれない。現在ラウンドの行へ自動で移動し、手動スクロール中は動かない | REQ-C-003 |
| MT-023 | 名簿の自動作成: 試合表を取り込むと、名簿を入力しなくても、閲覧ページの名前選択に全員が出る（チーム見出しなし）。取込画面に出場者の人数と注記が出る。名簿が101名以上の試合表は取り込めない | REQ-C-004 |
| MT-024 | OPEN の伝播: ラウンド n で名前を消して OPEN にすると、n 以降の同名の枠が OPEN になり、n より前は変わらない。欠席者は休憩者・割当候補に出ない。「元に戻す」で伝播した枠が戻る。名前の変更・休憩者の割当は1枠だけ。**一部が戻せない場合の確認**: OPEN 化の直後（5秒以内）に、別の端末で、OPEN になった枠の1つへ休憩者を割り当ててから「元に戻す」を押すと、通知欄に1件「元に戻しました。一部の枠は他の操作で変わっていたため戻しませんでした」が出て（「元に戻しました」だけで上書きされない）、割り当てた枠はそのまま、ほかの枠は元の名前に戻る | REQ-C-005 |
| MT-025 | 取込の Undo: 上書き取込の直後に「元に戻す」で、試合表と名簿（欠席者の記録を含む）が取込前に戻る | 未決事項(a) |
| MT-026 | QR コード: 白背景の運営ページのQRを、別のスマホのカメラで読み取れる | AC-007（REQ-C-001） |
- 運営は1台で操作する運用とし、取込・OPEN 化の直後に画面で結果を確認する（R2）。

## 変更対象7: `pending-issues.md` の PENDING-001 への追記（実装WFで行う）
approach.md「PENDING-001 への追記方針」のとおり。実装WFで新しいマイグレーションを作成した時点で、PENDING-001 の既存の「対象1〜3」の項目に追記する（既存エントリの他の内容は変えない。pending-issues-management の「既存エントリは変更しない」規則との関係は、フェーズ4の違反履歴 #5 と同じ扱いで、実装WFのレポートにユーザー指示による追記であることを記録する）。
| 項目 | 追記内容 |
|---|---|
| 対象1（pgTAP） | 新規 `07_rpc_roster_import_and_open_propagation.test.sql`、更新した 01・03・04・05・06 |
| 対象3（統合試験） | 新RPC（`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`）に対応する、ゲートウェイ・取込・編集・Undo の統合試験 |
| 追加の確認 | 本番で実行した動作確認（`scripts/smoke-prod-rpc.mjs`）は代替であり、PENDING-001 の解消条件（ローカル Supabase での成功）を満たさない。実行して失敗した場合は、本番のデータ・RPC を直す修正を新しい変更ワークフローで行う |

## 変更対象8: `mockups/`（実装WFのモック確認で再作成）
`admin-edit`・`admin-import`・`admin-progress`・`admin-settings`・`admin-share`・`viewer-all`・`viewer-home`・`viewer-name-picker` と `style.css`・`admin.css`。白テーマ・行列表（`viewer-all`）・文言（「今ここ」13箇所）・名簿欄の廃止（`admin-settings`）・取込画面の注記（`admin-import`）を反映する。モックは使い捨て（program-structure.md 第8章）で、実コードと分離されている。

## 変更対象9: 設計書の反映方針（設計同期）
本フェーズでは既存の設計書を変更しない。実装WFの設計同期（フェーズ7相当）で、`delta-design.md` の「更新が必要な設計資料」に従い、影響分析の38ファイル（gui-design.md・user-requirements.md・usecases 15ファイル・object-design-*.md・function-spec-*.md・infra-interface-design.md・ubiquitous-language.md・layered-architecture.md・program-structure.md・program-design-index.md・system-requirements.md・system-architecture.md・development-plan.md・planning-proposal.md・tech-references 2ファイル・doc-index.md・testing/manual-test-plan.md）を更新する。ルート直下の `object-design-shared-logic-domain.md` は対象外（`.aide/specs/` 配下の同名ファイルだけを更新する）。

## リスクの扱い（approach.md「リスク」R1〜R9 の設計上の対処。R10 は本差分設計で追加）
| # | リスク | この差分設計での対処 |
|---|---|---|
| R1 | DBテストを通さず本番へ適用（設計方針からの逸脱） | 変更対象1・2（適用前の dump・適用直後の動作確認・公開は確認後）と変更対象3（旧フロントへ戻す）。pgTAP・統合試験は作成・レビューまで行い、PENDING-001 に後日の実行を記録 |
| R2 | 代替の確認は1回ずつで、原子性・同時実行・権限の拒否系を確かめられない | pgTAP・統合試験の後日実行（PENDING-001）。それまで、取込・OPEN 化は運営が1台で操作する運用とし、操作の直後に画面で確認する（manual-test-plan.md） |
| R3 | `admin_assign_rest_player` の再定義 | 変更は欠席者の判定1か所。既存 pgTAP 05 の期待値を変えない。動作確認で割当の成功・拒否を確認（変更対象2の手順4） |
| R4 | 名簿の抽出が DB とクライアントの2か所 | クライアントは件数表示と事前検証のみ。保存の正は DB。同じ規則（並び・完全一致）を `RosterExtractor` と `private.roster_names_of_matches` に定め、統合試験で結果の一致を確認（後日） |
| R5 | 白背景は暗い体育館でまぶしい | コントラスト比を計算値で確保（本文 17.74:1）。実機で確認（MT-020） |
| R6 | 領域内スクロール＋sticky の iOS 差異 | 実機確認（MT-022）。問題があれば見出し行の固定をやめる案をユーザーへ相談 |
| R7 | 欠席者を rename で別の枠へ入れると食い違う | DLG-5 に警告（`ABSENT_TEXT`）。専用の欠席取消は設けない（U-3）。OPEN 化の Undo か取込のやり直しで解消 |
| R8 | 名簿が100名を超える試合表は取り込めない | 取込前に `ROSTER_TOO_LARGE` で拒否（分かりやすい文言）。上限の引き上げは次のマイグレーションで追加できる |
| R9 | 旧フロントのタブが残ると旧RPCで取込・名簿保存が行われ、欠席者が休憩者に出る | 旧RPC は残す。配信後は再読み込みを案内する（operations-checklist.md 3章） |
| R10（本差分設計で追加） | ゲートウェイを要する application 層の振る舞い（OPEN 化の Undo の skipped 通知・取込の commit 直前の再取得・OPEN 化の NO_CHANGE）は、ダミー禁止の方針と統合試験の後日実行により、今回は実行して検証できない | 統合試験は作成・レビューまで行い、PENDING-001 に追記して後日実行する。それまで、RPC 側は本番の動作確認スクリプト、画面側は公開後の手動試験 MT-024（一部が戻せない場合の通知を含む）・MT-025 で確認する |

## 設計同期の記録（実装WF Step10・W3 で追記）
- `tests/support/domain-builders.ts`（D-009、変更対象5-1）: 名簿の組み立てヘルパーは次の形にした。`buildRoster(members: readonly string[], absent: readonly AbsentSpec[] = [])`（`AbsentSpec = readonly [name: string, fromRound: number]`。`Roster.of` に委譲）。標準の名簿の定数は、チーム別の `SAMPLE_ROSTER_LINES`（2つの配列）を、保存順の1つの配列 `SAMPLE_ROSTER_NAMES`（山田・佐藤・鈴木・高橋・田中・伊藤・渡辺・中村・小林）に置き換えた（旧形は残さない）。`sampleRoster()` は `buildRoster(SAMPLE_ROSTER_NAMES)`。利用側の旧形の呼び出し（`buildRoster(team1, team2)`・`SAMPLE_ROSTER_LINES[0]`）は、各担当タスクの試験の更新時に直す（型検査で検出される）。

### 設計同期の記録（実装WF Step10・W7/W8 で追記）
- `scripts/smoke-prod-rpc.mjs`（D-058、変更対象2）: 作成のみ・未実行。設計どおり3つの環境変数（`SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`ADMIN_PIN`）だけを受け取り、足りない変数名・理由だけを表示して終了コード1で終わる。`https://` で始まらない URL・`sb_secret_`・`service_role` の JWT も実行前に拒否する。試験データは10人（3ラウンド×2コート。ラウンド2の休憩者 Y は 試験09 で、ラウンド3に登場する）。
  - 手順5の期待値は設計（QA1回目 D-2 の修正）どおり: `restored_count` ＝ OPEN にした枠の数 − 1、`skipped_count` ＝ 1。jsonb はキーの並びが異なるため、比較はキーの並びを無視する。
  - 手順7（任意）も既定で実行する（13ラウンド×2コートで101名。`TOO_LONG`）。
  - 検証の範囲: 環境変数の検証（不足・秘密キー・JWT の `service_role`・http）は、接続せずに実行して確認した。DB を要する手順2〜7 は、本番での初回実行（リリース作業 RL-3）まで検証されない。
- `tests/support/admin-service-kit.ts`（D-046）: `matchTableRepository`（`SupabaseMatchTableRepository`）を削除した。利用側は `admin-handler-kit.ts` だけで、`MatchTableImportService` が `EventRepository` を受けるようになったため（影響分析 S17）。
- `tests/presentation/admin/render-admin-app.browser.test.ts`（D-044）: 設定画面の入力状態の組み立てを `handler-forms.ts` の `newSettingsState` に依存しない形にした（`handler-forms.ts` は D-047 まで読み込めないため）。D-047 の後も、この試験は `handler-forms` に依存しない。

## 設計同期の記録（実装WF Step10・W9/W10 で追記）
- `scripts/smoke-prod-rpc.mjs`（W7 の再点検での修正）: ①名簿101名の試合表の組み立てにあった数値 8・4 を定数 `PLAYERS_PER_ROUND`・`PLAYERS_PER_MATCH` にした。②通信の失敗の `SmokeError` に、元の例外を `cause` として持たせた（画面・出力には本文を出さない）。③想定外の例外を握りつぶさず、例外名だけを添えて表示する（`unexpectedMessage`。メッセージ本文は PIN・キーを含みうるため出さない）。④ファイルは約370行で、手順ごとの同じ形の関数が並ぶ。設計が単一のスクリプトとしているため分割しない。
- `tests/application/admin/undo/restore-operations.browser.test.ts`（D-026）: `RestoreOpenSlotsOperation` の `onSkipped` は、RPC が成功したときだけ呼ばれる。接続できないホストを向く試験では「失敗のとき呼ばれない」だけを確かめ、呼ばれる経路は `restore-open-slots-operation.integration.test.ts`（D-013）で確かめる。
- `tests/application/admin/authorized-command-executor.integration.test.ts`（D-025）: 戻り値の `rosterCount` は、試合表から `RosterExtractor` で数えた人数と比べる。
- `tests/presentation/admin/handlers.integration.browser.test.ts`（D-049）: `MatchTableImportService` に渡すリポジトリを、未使用になった `SupabaseMatchTableRepository` から、組み立て済みの `stack.repository`（`EventRepository`）に変えた。DLG-2 の文言の期待を「現在ラウンドをR3に切り替えます…」に変えた。

## 設計同期の記録（実装WF Step10・W11・W12 で追記）
- `tests/support/integration-seeder.ts`（D-059、変更対象5-1）: 新RPC `admin_import_match_table` を呼ぶ投入ヘルパー `importMatchTable(eventId, matches, roster?)` を追加した（名簿を指定しなければ `p_roster` を送らない。戻りは DB が保存した名簿の人数 `roster_count`）。旧RPCを呼ぶ `replaceRoster`・`replaceMatchTable` は変更なし。`integration-seed.ts`・`integration-fixture.ts` は、旧RPCの入力形のまま使えるため変更不要を確認した。
- `tests/presentation/admin/handler-support.browser.test.ts`（D-051）: `AdminUiState` の新しい欄（`importResult`・`undoSkipped`）を参照する箇所が無いため変更不要を確認した（40件合格）。
- `docs/operations-checklist.md`（D-067、変更対象4）: 設計どおり更新した。例外として、8章の既存の完了済みの項目（「マイグレーション6件を `db push` で適用し…」）は、実績の履歴のため8件にせず「6件（1〜6本目）」と明記し、7・8本目の適用は別の未チェックの項目にした（8件適用済みと誤って読めないようにするため）。後日ローカルで試験を実行する項目も未チェックで追加した。
- `testing/manual-test-plan.md`（D-068、変更対象6）: MT-020〜MT-026 を追記した（総項目数 26、未実施 14）。操作が4ステップ以上の MT-023・MT-024 は `testing/procedures/MT-023.md`・`MT-024.md` に手順書を作った。MT-024 の備考に、成功応答を要する通知の代替であること（R10）を明記した。既存の MT 項目（MT-009 の「今ここ」の記述を含む）は変更していない。
- `pending-issues.md`（D-069、変更対象7）: ユーザー指示により、PENDING-001 に「追記 2026-12-03」の項目を末尾へ追記した。既存の記述・ヘッダーの最終更新は変えていない。対象1（pgTAP 07 の新規と 01・03・04・05・06 の更新）・対象3（統合試験10ファイルと `importMatchTable`）・今回検証されない振る舞い・追加の確認（本番の動作確認は代替）を書いた。
- `mockups/admin-edit.html`（D-072、変更対象8）: ステータス行の「今ここ」を「現在ラウンド」にし、DLG-4 のモックに「以降のラウンドの同じ名前も OPEN になります」を追加した。

### 設計同期の記録（実装WF Step10・W13・W14 で追記）
- `mockups/`（D-073〜D-079、変更対象8）: 「今ここ」13箇所を「現在ラウンド」に置換し（grep で0件）、設計の各画面を反映した。
  - `admin-import.html`: 注記（ファイル選択の下。`.notice`）・「出場者 38名」・警告は重複のみ・名簿未登録の案内と照合の警告を削除・上限超過のエラー例（出場者 101名）・完了表示「14ラウンド・出場者 38名」・DLG-1 に「欠席者の記録」。
  - `admin-settings.html`: 名簿欄2つ・注記・名簿照合の警告を削除（チーム名の欄は残す）。
  - `admin-share.html`: QR の仮表示を、黒いモジュールのインライン SVG に変えた（白背景でも読める見た目の確認用。実機の読み取りは MT-021 の手動試験）。
  - `viewer-all.html`: 行=ラウンド・列=コート A〜F・右端=休憩の表（`style.css` の V-ALL 用スタイルは W8 で作成済みで、HTML 側だけを再作成した）。帯と移動ボタンの文言は本体と同じ。
  - `viewer-home.html`・`viewer-name-picker.html`: 帯を「現在ラウンド」（視覚的に隠した語）＋「R3　19:41」に。V-PICK はチーム見出しを廃止し 12名を1つの2列の一覧にした。
  - `viewer-home.html` の区切り線の色 `#3A4552`（旧ダークテーマの色）を `var(--line)` に直した。同じ指定が `admin-login.html` にもあるが、タスクの対象外のため PENDING-002 に記録した。
- 確認: ヘッドレス Chrome（Playwright・channel chrome）で mockups の全12ページを幅360px・OS のライト/ダーク両方で開き、コンソールのエラー・警告0件、「今ここ」0件（本文と `aria-label`・`title`・`alt`）、body の背景 rgb(255, 255, 255)・`color-scheme: light`、ページの横ずれなしを確認した。暗い背景は主色の面・危険ボタン・コート記号だけ。
