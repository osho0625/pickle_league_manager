# 影響範囲分析（フェーズ2 Step6 で再精査した更新版）

> **更新版（フェーズ2 Step6）**: 前半（「変更種別」〜「完了条件の自己チェック」）はフェーズ1の軽量版をそのまま残し、設計内容（delta-design.md と分割7本・delta-*.md 7本）を踏まえた再精査の結果を、末尾の「## フェーズ2 Step6: 再精査の結果」にまとめた。Phase 1 からの変更点・追加の影響箇所・シグネチャ変更の全件追跡・矛盾確認・テスト対象機能・説明対象アクターはそこを読むこと。旧版の控え: `.aide/tmp/p2b-impact-phase1-backup.md`（git は使っていない）。
> 変更WF 202612111000-login-dropdown-qr-tab のフェーズ1 Step4（軽量版）。HEAD 027a438 のコードを、`src/`・`tests/`・`scripts/`・`supabase/`・`docs/`・`mockups/` の検索（語ごとの該当ファイル数）と、変更に関係するファイルの読み込みで調べた。対応方針・before→after の設計は含まない（差分設計の完了後に再精査する）。
> サブエージェントを起動できないため、実行者が change-impact-analyzer-prompt.md の手順（ステップ0〜6）を自分で実行した。git の操作は禁止されているため、git blame・git log・git show は実行していない（起因元はコミットではなく、変更WFの history.md と設計書の変更履歴の記載で特定した）。

## 変更種別
両方（追加＝チーム一覧の読み取り口・パドルの部品・練習の「QR」画面／変更＝ログイン画面・コート数の初期値・「共有」の表示名・ヘッダーと下部タブの項目）

## アクター視点の影響

### 影響を受けるユースケース
- UC-011（運営PINでログインして運営操作を有効にしたい）: ログイン画面のチームIDの入力欄が、チームのドロップダウンになる。一覧の読み込み中・失敗・0件の状態が増える（REQ-C-001）
- UC-012（PINを間違えたとき、残り回数とロック状況を知って再試行したい）: 選んだチームでの失敗の数え方・文言は変わらない。「チームIDまたはPINが正しくありません」の文言は、入力欄が無くなるため設計で見直す余地がある（AC-008）
- UC-031（PINが無効と判定されたとき、再ログインして作業を続けたい）: 再ログインの画面が同じログイン画面になる（動作は変わらない）
- UC-053（チームを作成・一覧・表示名変更・PIN再設定・削除・QR表示したい。開発者）: 作成・表示名変更・削除の結果が、運営のログイン画面の一覧に反映される（AC-012）。開発者ページ自体は変えない
- UC-028（参加者に閲覧ページのQRコードとURLを提示したい）: 「共有」が「QR」になる。現在のイベントがなくても出る。練習にも「QR」が増える（REQ-C-003・004）
- UC-029（交流戦の前日に、公開ページが動くことを確認したい）: 前日確認の案内は「QR」の画面にある。表示名だけが変わる
- UC-041（練習の組み合わせ）・UC-050（練習の名簿のトグルと「次の試合を組む」）: コート数の入力欄の初期値が3になる（REQ-C-002）。ペア決めの規則は変わらない
- UC-046（ログイン後に「練習」「交流戦」を選び、もう一方へ切り替えたい）: ヘッダーの部品が増える（パドル）。下部タブの項目が練習で4つになる
- UC-052（公開ページのパドルを10回タップして開発者ページに入る）: 運営ページのヘッダーからも同じ操作で入れる（REQ-C-005）
- UC-013（運営ログアウトして操作権限を手放したい）: ヘッダーの並びが変わる（ログアウトのアイコンの位置・動作は変わらない）
- UC-035（作業中にブラウザを閉じても保存済みの内容が失われない）: 下部画面の記憶に練習の「QR」が加わる（AC-030）
- UC-038（運営以外に、試合表・設定を書き換えられない状態を保ちたい）・UC-039（秘密情報が含まれないことを確認したい）: チームIDと表示名の一覧が誰でも取得できるようになるため、書き換えられない・秘密情報を含まないことの再確認が必要（AC-042・043）
- 影響なしの確認: UC-001〜UC-010・UC-014〜UC-027・UC-030・UC-032〜UC-034・UC-036・UC-037・UC-040・UC-042〜UC-045・UC-047〜UC-049・UC-051（公開ページの表示・交流戦の進行と編集・練習の名簿と記録・自動保存。コードの変更なし。画面の下部タブの項目数が変わるため、操作の説明文に「共有」と書いた箇所は表記の更新が必要）

### 影響を受けるアクター
| アクター | 影響 | 説明の要否 |
|---|---|---|
| 運営者（交流戦） | ログインはチーム名を選ぶ形になる。「共有」タブが「QR」になり、イベントがなくてもQRが出る。ヘッダーの左端にパドルが増える | 要（見え方が変わる） |
| 運営者（練習） | ログインはチーム名を選ぶ形。下部タブに「QR」が増える（4つ）。コート数の初期値が常に3になる。ヘッダーの左端にパドルが増える | 要 |
| 開発者 | 運営ページのヘッダーのパドルからも開発者ページへ入れる。チームを作成・改名・削除した結果が、運営のログイン画面の一覧に出る | 要（反映のタイミングの説明） |
| 参加者（公開ページ） | 変化なし | 不要 |

## プログラム構成視点の影響

### 変更対象ファイル（`src/`・`supabase/`）
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| supabase/migrations/（12本目。ファイル名は設計で決める） | 追加 | チーム一覧（チームIDと表示名だけ）を返す読み取り専用の関数を1本追加する。表・列・ポリシー・既存関数は変更しない（追加のみ）。公開キー（anon・authenticated）に実行権限を付ける |
| supabase/tests/database/（新規1本。または 03・10 に追記） | 追加 | 新しい関数の試験（形・並び・権限・チーム外の情報を含まないこと）。`01_rls_and_grants.test.sql` は関数ごとの権限を数える（`plan(264)`）ため、一覧に足す場合は件数も更新する |
| src/domain/ports/（チーム一覧の読み取りの契約。新規） | 追加 | 既存の `TeamReader`（1チームを探す）は変えず、一覧用の新しいポートを足す（公開ページが使う `TeamReader` の実装・偽物を壊さないため）。戻りは既存の `Team`（チームID・表示名）を使える |
| src/infrastructure/supabase/（チーム一覧の読み取り実装。新規） | 追加 | `supabase-team-reader.ts` と同じ形（RPC を1回呼び、応答の形式を検査して `Team` に写す）の実装 |
| src/application/admin/（チーム一覧の読み込みサービス。新規） | 追加 | 読み込み状態（未読込・読込中・成功・失敗）と一覧を保持し、再読み込みできる |
| src/presentation/admin/render-login.ts | 変更 | チームID入力欄をドロップダウンに。案内の行・読み込み中・失敗と再読み込み・0件の表示 |
| src/presentation/admin/login-state.ts | 変更 | 送信可否の判定を「チームが選ばれている（一覧にある）」に。文言の見直し余地（「チームID」） |
| src/presentation/admin/ui-state.ts | 変更 | 一覧の読み込み状態の保持（`teamIdInput` は選んだチームのIDとして維持できる） |
| src/presentation/admin/handlers.ts | 変更 | ドロップダウンの変更イベントの受け方（現在は `data-input="team-id"` の入力イベント）・ログイン画面の表示時に一覧を読み込む |
| src/presentation/admin/handler-dispatch.ts・handler-actions.ts・handler-support.ts | 変更 | 一覧の再読み込みの操作。`AdminServices` に一覧サービスを足す（型の変更は、ハンドラ試験の部品 `tests/support/admin-handler-kit.ts` に波及する） |
| src/presentation/admin/main.ts | 変更 | 一覧の実装とサービスの組み立て。直近のチームの初期選択（`readLastTeamId`） |
| src/presentation/admin/render-admin-app.ts | 変更 | ログイン画面へ一覧の状態を渡す。ヘッダーにパドルを足す。交流戦の本文で「QR」を、現在のイベントがない・読み込み中・失敗のときも出す。練習の画面で「QR」の描画（QRコードを描く処理）を行う |
| src/presentation/admin/render-share.ts | 変更 | 練習の画面の中でも使える形にする（現在は `<main>` 全体を返すため、練習の本文の `<main>` の中に入れ子になる）。表示文言の見直し |
| src/presentation/admin/render-tab-bars.ts | 変更 | 交流戦の `share` の表示名を「QR」に。練習の項目に「QR」を足す（表示名の表は `Record<PracticeView, …>` で網羅が型で強制される） |
| src/presentation/admin/practice-ui-state.ts | 変更 | `PRACTICE_VIEWS` に「QR」の画面を足す（下部タブ・記憶の許可・切替操作の許可の唯一の定義） |
| src/presentation/admin/render-practice.ts | 変更 | 「QR」の画面の本文。読み込み中・失敗のときも出すため、スケルトン表示の条件より先に判定する |
| src/presentation/admin/render-practice-play.ts・handler-practice-play.ts | 変更 | `defaultCourtCount(参加者数)`（参加者4人に1コート）を、常に3に |
| src/presentation/admin/paddle-icon.ts・paddle-tap-counter.ts・paddle-icon.svg（新規） | 追加 | 公開ページのパドルの部品（`presentation/viewer/` 配下）は、運営ページから import できない（ESLint の禁止・`program-structure.md` 5.3）。開発者ページの `render-qr-code.ts` が公開側と同名の重複を持つ前例（`program-structure.md` 5.2）に倣い、運営ページ側に同じ部品を置く案が自然。共有の置き場（新しいフォルダ）を作る案もある（対応方針で決める） |
| src/presentation/styles/admin.css | 変更 | ヘッダーのパドル（48px・視覚的な反応なし）・ドロップダウン・練習の「QR」の画面の余白と、4項目のタブバーの幅 |
| scripts/lib/dist-check.mjs（任意） | 変更 | 新しい関数名を、公開ページのバンドルの禁止リストに足すか（公開ページが使わないことを検査で固定する。対応方針で決める） |
| scripts/smoke-prod-rpc.mjs（任意） | 変更 | 本番の動作確認に新しい関数の呼び出しを足すか |

### 変更対象ファイル（試験。語の該当件数は検索結果）
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| tests/presentation/admin/render-login.browser.test.ts（チームID入力欄の試験が約9か所）・login-state.test.ts（`teamIdInput` が6か所）・handlers.browser.test.ts・handler-actions.browser.test.ts・handlers.integration.browser.test.ts（`#team-id-input` を入力） | 変更 | 入力欄の試験をドロップダウンの試験に置き換える。一覧の状態（読み込み中・失敗・0件）の試験を足す |
| tests/presentation/admin/render-admin-app.browser.test.ts（`renderAdminApp` が120か所・ヘッダー18か所・共有9か所）・admin-layout.browser.test.ts（ヘッダー10か所・下部タブ14か所）・all-screens-theme.browser.test.ts・styles/contrast.test.ts | 変更 | ヘッダーの部品が3つから4つ、下部タブの項目数（練習が3から4）、イベントがなくても「QR」が出る振る舞いに合わせる |
| tests/presentation/admin/render-tab-bars.browser.test.ts（31か所）・practice-ui-state.test.ts（12か所）・screen-memory.browser.test.ts（34か所）・handler-tabs.browser.test.ts | 変更 | 練習の項目4つ・「QR」の許可・「共有」の表示名の期待値 |
| tests/presentation/admin/render-share.browser.test.ts（16か所）・handlers.browser.test.ts（共有9か所） | 変更 | 練習の中での表示・イベントなしでの表示・表示名 |
| tests/presentation/admin/render-practice-play.browser.test.ts（`courtCountInput` 4か所）・handlers.browser.test.ts・practice-screens.browser.test.ts・practice-flow.browser.test.ts・（`defaultCourtCount` を直接見る試験があれば） | 変更 | コート数の初期値3の期待値 |
| tests/application/admin/（チーム一覧サービスの試験）・tests/infrastructure/supabase/（実装の試験。`supabase-team-reader.test.ts` が雛形）・tests/presentation/admin/paddle-*.test.ts（`tests/presentation/viewer/paddle-*.test.ts` が雛形）・tests/integration/（一覧と権限）・tests/support/admin-handler-kit.ts | 追加・変更 | 新しい振る舞いの試験と試験用の部品 |
| tests/scripts/dist-check.test.ts（`team_` で始まる関数の網羅検査）・scripts の検査 | 確認（必要なら変更） | 新しい関数名が閲覧の禁止の規則と矛盾しないか |
| supabase/tests/database/ | 追加（上記） | 権限・形・並び |

### 依存関係（変更対象を参照しているファイル）
| ファイル | 依存内容 | 影響の可能性 |
|---|---|---|
| render-admin-app.ts | `renderLogin`・`describeLogin`・`renderShare`・`QR_CANVAS_ID`・`QR_ERROR_SELECTOR`・`MATCH_TAB_ITEMS`・`PRACTICE_TAB_ITEMS`・`renderBottomTabBar`・`renderPractice` を import（本体の変更） | 高 |
| handlers.ts | `PRACTICE_VIEWS` から導く `ui.practice.view`・`rememberedPracticeView`・`rememberScreens`・`describeLogin`・`LOGIN_SUBMIT_ID`・`data-input="team-id"` の入力イベント | 高 |
| handler-practice.ts | `PRACTICE_VIEWS`（`practice-view` の許可リスト。「QR」は自動で含まれる）・`ui.practice.view === 'standings'`（成績の定期取得） | 中（項目が増えるだけ。変更不要の見込み） |
| screen-memory.ts | `PRACTICE_VIEWS`・`PracticeView`（記憶の許可リスト。「QR」は自動で含まれる） | 中（変更不要の見込み。コメントの「3画面」は更新） |
| render-tab-bars.ts の `PRACTICE_TAB_LABELS: Record<PracticeView, …>` | 網羅が型で強制されるため、「QR」を足さないと型検査が落ちる | 高（コンパイルで検出される） |
| render-practice.ts の `renderBody`（`switch (ui.view)`） | `PracticeView` の網羅（足さないと型検査が落ちる） | 高（コンパイルで検出される） |
| handler-actions.ts の `copyUrl`・`saveQrImage` | `#public-url`・`#copy-status`・`canvas.qr-canvas` を文書全体から探す（練習の「QR」の画面でも同じ要素なら動く） | 低（そのまま使える見込み） |
| ui-state.ts の `teamIdInput` | handler-actions.ts の `login`・handlers.ts・main.ts の `readLastTeamId`・render-admin-app.ts・render-login.ts | 中 |
| AdminServices（handler-support.ts） | main.ts と、全ハンドラ試験が使う `tests/support/admin-handler-kit.ts`。サービスを必須の項目として足すと全試験の組み立てに波及する | 高（足し方で影響が変わる。設計で決める） |
| 公開ページの `render-header.ts`・`paddle-icon.ts`・`paddle-tap-counter.ts` | 運営ページから import できない（禁止）。変更しない前提 | 低（複製の案なら公開側は無変更） |
| application/dev・presentation/dev | チーム管理の一覧（`dev_list_teams`）は別の関数で別ページ。変更しない | 低 |

### 公開ページ（閲覧ページ）への影響
- 変更しない。`src/presentation/viewer/**`・`src/application/viewer/**`・`TeamReader`・`get_team`・`get_snapshot`・`get_practice_view` は変えない。公開ページのバンドルに新しいコードは入らない（運営ページだけが使う）。
- 確認が必要な点: (1) `scripts/lib/dist-check.mjs` の閲覧の禁止リストに新しい関数名を足すかどうか。足さなくても検査は通るが、足すと「公開ページが運営用の取得口を使わない」ことが検査で固定される。(2) 公開ページが記憶するチーム・`?team=` の動作は、一覧とは無関係で変わらない（`TeamResolver`・`TeamStore`）。

### データベースの変更内容
- マイグレーションを1本追加する（12本目。追加のみ。前進のみで、ダウンマイグレーションは作らない）。内容は、チームIDと表示名だけを返す読み取り専用の関数1本。`teams` の直接の SELECT は拒否のまま（RLS・権限なし。`01_rls_and_grants.test.sql`・`10_teams_and_migration.test.sql` が検証済み）にし、`get_team`（1チームの公開情報）と同じく SECURITY DEFINER で読む形が自然。実行権限は PUBLIC から外し、anon・authenticated にだけ付与する（既存の関数と同じ規約）。
- 既存の表・列・ポリシー・関数・トークン・PIN は変更しない。旧版の画面はこの関数を使わないため、先にDBへ適用しても旧画面は動き続ける。
- 公開の順序: DBを先に適用し（手元のPCから `supabase db push --db-url …`。PIN は関与しない）、そのあとに main へ push して画面を公開する（`docs/release-team-cutover.md`・`docs/operations-checklist.md`）。CI の `db-test` は `supabase db reset` で全マイグレーションを空のDBへ適用するため、新しい関数もそこで検証される。`scripts/rehearse-migration.mjs` は11本目を旧10本の上に適用する試験で、12本目の追加の影響は受けない見込み。
- 命名の制約: `scripts/lib/dist-check.mjs` の禁止語（`admin_pin`・`dev_pin`・`team_pin`・`token_hash` など）を名前に含めない。`tests/scripts/dist-check.test.ts` は `team_` で始まる関数を網羅検査している（読むのは11本目だけ）。名前の付け方は設計で決める。

### 設計書への影響（差分設計と設計書反映の対象）
- user-requirements.md: UR-045（コート数の初期値）・UR-055（チームIDの入力→選択）・UR-056（ヘッダーの部品が4つ）・UR-066（「共有」→「QR」・イベントなしでも）・UR-067（公開キーで許す読み取りにチーム一覧を加える）・UR-025・UR-064・UR-054（練習の下部タブの項目）。新しい UR の追加が必要かは差分設計で決める
- system-requirements.md（セキュリティ記述。チーム一覧が誰でも取得できる点）・dev-environment.md（マイグレーション12本・試験の数）
- gui-design.md（A-LOGIN 2.7・A-SHARE 2.12・練習の下部タブ・共通ヘッダー・状態遷移）・usecases（UC-011・012・013・028・029・041・046・050・052・053 と usecase-list・usecase-analysis）
- function-spec-admin-page.md（ログイン・ヘッダー・タブ・共有・コート数）・function-spec-supabase-schema-and-rpc.md・infra-interface-design.md（RPC 契約・マイグレーション12・公開キーが許す読み取り）
- object-design-admin-page-application.md（一覧サービス）・object-design-admin-page-infrastructure.md または object-design-shared-logic-infrastructure.md（実装）・object-design-shared-logic-domain.md（ポート）・layered-architecture.md・program-design-index.md・program-structure.md（追加ファイル・5.2 の例外）・ubiquitous-language.md（「QR」「チームの選択」）
- docs/operations-checklist.md（ログインの手順の「チームIDを入力」・マイグレーションの本数）・docs/release-team-cutover.md・testing/manual-test-plan.md（動作確認の項目）・pending-issues.md・doc-index.md
- 軽微な既存の記載漏れ: `program-structure.md` 5.3 に、`application/dev` が `application/admin/pin-format` を import する例外（ESLint は許可済み）が書かれていない（設計書反映のときに直す候補）

## 分析時点の注意事項
- この分析は軽量版の結果である
- 差分設計完了後に影響範囲を再精査する
- 検索は語の一致による。試験ファイルの該当件数は「語を含む行の数」で、変更の要否は差分設計とタスク計画で確定する
- 読んだ範囲（全行ではないものを含む）: 全行読んだ＝`render-admin-app.ts`・`render-tab-bars.ts`・`render-share.ts`・`render-login.ts`・`login-state.ts`・`ui-state.ts`・`practice-ui-state.ts`・`routing.ts`・`handler-tabs.ts`・`screen-memory.ts`・`handler-dispatch.ts`・`handler-actions.ts`・`main.ts`（運営）・`render-practice.ts`・`render-practice-play.ts`・`handler-practice-play.ts`・`team-reader.ts`・`supabase-team-reader.ts`・公開側の `paddle-icon.ts`・`paddle-tap-counter.ts`・`render-header.ts`・`doc-index.md`・`design-gate-check-history.md`・前の変更WFの `change-requirements.md`（先頭70行）・`impact-analysis.md`（先頭80行）・`change-progress.md`・`history.md`（2本の先頭）。一部だけ読んだ＝`team_mode.sql`（1〜135行・520〜630行・1645〜1845行）・`program-structure.md`（24〜84・535〜630行と見出し）・`user-requirements.md`（1〜46行と UR-025・029・045〜047・052〜056・060・064〜068 の行）・`system-requirements.md`・`dev-environment.md`（各先頭40行）・`practice-record.ts`（180〜250行）。検索だけ＝`handlers.ts`・`handler-support.ts`・`handler-practice.ts`・`eslint.config.js`・`scripts/lib/dist-check.mjs`・`admin.css`・tests 全般・`gui-design.md`・`function-spec-*.md`・`object-design-*.md`・`usecases/`。差分設計（フェーズ2）で全行を読み直す
- git の操作が禁止されているため、本番の `HEAD 027a438` の確認と、作業ツリーがクリーンかどうかは確認していない

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612081900-practice-simplify-header/（主）、.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/（副）
- コミットハッシュ: 特定できず（git blame・git log・git show は git 操作禁止のため未実行）
- コミットメッセージ1行目: 特定できず（同上）
- 検証結果: 関連あり（変更WFの記録による推定。git blame による検証は未実施）。202612081900 は共通ヘッダー（3部品）・練習の下部タブ3項目・成績の一時停止・下部画面の記憶を変更した（今回の REQ-C-004・005・003 の直接の前提）。202612071524 はチームIDと運営PINのログイン画面・公開ページのパドルと開発者ページ・共有画面のチーム別URLとQR・`get_team`・チームの公開キーでの読み取り規則を作った（REQ-C-001・005・003 の前提）。コート数の初期値（REQ-C-002）の元は 202612051511（練習のペア決め）と 202612071524（「次の試合を組む」）。

## 完了条件の自己チェック（completeness_check）
| チェック項目 | 結果 |
|---|---|
| アクター視点の影響 | ✅ 関連ユースケース（UC-011〜013・028・029・031・035・038・039・041・046・050・052・053）とアクター（運営者〔交流戦・練習〕・開発者・参加者）を記載 |
| プログラム構成視点の影響 | ✅ 変更対象ファイル（src・supabase・scripts・tests）・依存関係・シグネチャ変更の波及（`PracticeView` の網羅・`AdminServices`・`describeLogin`）を記載 |
| 起因元ドキュメントフォルダ | ✅ パス・検証結果を記載（コミットハッシュ・メッセージは git 操作禁止のため「特定できず」と理由つきで記載） |
completeness_check: PASS

---

## フェーズ2 Step6: 再精査の結果

> 実行者が change-impact-reviewer-prompt.md の手順（ステップ0〜6）を自分で実行した（サブエージェントなし）。入力: delta-design.md と分割7本・delta-*.md 7本（すべて読んだ。QA 2回目で APPROVED 済み）・Phase 1 版・change-requirements.md・user-requirements.md（改訂対象の行）・system-requirements.md（該当行）。呼び出し元・語の使用箇所は、`src/`・`tests/`・`scripts/`・`mockups/`・`supabase/tests/`・`docs/` の全ファイルをスクリプトで検索した（語ごとの該当ファイルと件数。`.aide/tmp/p2b-callers.mjs`・`p2b-text.mjs`）。

### 1. Phase 1 からの変更点
| 区分 | Phase 1 | Step6（設計後） |
|---|---|---|
| 方針の確定 | `dist-check.mjs`・`smoke-prod-rpc.mjs` は「任意」 | **必須の変更**に確定（公開ページが運営用の取得口を使わないことの機械的な固定。本番の動作確認） |
| 新規ファイル | 7件の想定 | 7件（`team-choice-reader.ts`・`supabase-team-choice-reader.ts`・`team-choice-service.ts`・`handler-login.ts`・`paddle-icon.ts`・`paddle-tap-counter.ts`・`paddle-icon.svg`）＋ SQL 2本（マイグレーション・pgTAP 14）。関数名は `list_team_choices` に確定 |
| 影響箇所の追加（Phase 1 になかったもの） | — | 下の「2. 追加の影響箇所」のとおり |
| 影響の評価の見直し | 公開ページへの影響「確認が必要」 | **影響なし**（新しいファイルを import しない。dist-check で固定） |
| 共有のコンポーネント | `render-share.ts`: 練習の中で使える形に | `renderShareSections` を新設し、`renderShare` の戻りは変えない（DOM は従来と同じ） |

### 2. 追加の影響箇所（Phase 1 の表にないもの）
| ファイル | 影響 | 評価 |
|---|---|---|
| `src/presentation/admin/handler-login.ts`（新規） | ログイン画面の操作（選択・再読み込み・送信ボタンの更新） | 高（新規） |
| `src/presentation/admin/ui-state.ts` | コメントのみ更新（`teamIdInput` の意味） | 低 |
| `src/presentation/admin/screen-memory.ts` | コメントのみ更新（許可の数） | 低 |
| `scripts/lib/dist-check.mjs`・`tests/scripts/dist-check.test.ts` | 閲覧の禁止規則を2つ追加 | 中（必須） |
| `scripts/smoke-prod-rpc.mjs` | 手順11の追加 | 低（本番での手動確認） |
| `docs/operations-checklist.md` | ログイン手順・12本目・公開の順序（`チームID` が7行・`共有` が2行・`パドル` が1行） | 中 |
| `docs/release-team-cutover.md`（`チームID` 4行・`パドル` 1行・`共有` 1行） | **変更しない**（前回の本番切替の手順書。履歴） | — |
| `README.md`（`チームID` 2行・`パドル` 1行） | ログイン手順の記述があれば Step12 で追従（実装時に確認。タスクには含めない） | 低 |
| `mockups/admin-share.html` ほか（`共有` が6ファイル） | 使い捨てのモック（doc-index 対象外・ビルドに含まれない）。**変更しない** | — |
| `tests/presentation/all-screens-theme.browser.test.ts`（`tests/presentation/` 直下） | 全画面の配色の試験。ログイン画面・ヘッダー・練習の `share` 画面が対象に入る（`PRACTICE_VIEWS` を使う・`チームID` を使う・`AdminRenderContext` を使う） | 中 |
| `tests/presentation/practice-flow.browser.test.ts`（`tests/presentation/` 直下） | `PRACTICE_TAB_ITEMS` を使う・「3項目」の期待・`renderPractice` の呼び出し（`publicUrl` の追加） | 中 |
| `tests/presentation/admin/handler-practice.browser.test.ts`・`render-practice.browser.test.ts` | `PRACTICE_VIEWS` を使う期待 | 低〜中 |
| `tests/presentation/admin/handler-support.browser.test.ts`・`handler-dispatch.browser.test.ts` | `AdminServices`・新しい `data-action` | 低 |
| `tests/presentation/admin/dom.browser.test.ts`・`src/presentation/admin/dom.ts` ほか（`共有` を含む） | 語は「共有（シェア）」ではなく説明文の可能性。実装時に画面の文言か確認（画面の文言なら変更） | 低 |
| `tests/support/admin-handler-kit.ts`・`tests/support/practice-handler-kit.ts`・`practice-services-kit.ts`・`admin-service-kit.ts` | `createHandlerKit` を使う9ファイルの土台。既定の `TeamChoiceService` を kit に足す（`admin-handler-kit.ts` のみ変更） | 高（波及が大きい） |

### 3. シグネチャ変更の全件追跡（Iron Law）
delta-design.md「インターフェース影響サマリ」の再掲と、Step6 での再検索の結果。件数は「その語を含むファイル数（行数）」。

| 変更されたシグネチャ | 全呼び出し元（検索結果） | Phase 1 の表との差 |
|---|---|---|
| `describeLogin`（運営）の `LoginExtra.teamIdInput?` → `teamSelected?` | src: `render-admin-app.ts`（2）・`handlers.ts`（2）。tests: `login-state.test.ts`（34）・`render-login.browser.test.ts`（3）。（`presentation/dev/messages.ts`・`dev/handlers.ts`・`tests/presentation/dev/messages.test.ts` の `describeLogin` は開発者ページの別の関数で影響なし） | Phase 1 に `render-login.browser.test.ts`・`handlers.ts` はあったが、`login-state.test.ts` の件数（34）は新規の確認 |
| `renderLogin`/`LoginProps`（`teamIdInput` 削除・`teams`・`selectedTeamId` 追加）・`TEAM_ID_INPUT_ID` → `TEAM_SELECT_ID` | src: `render-admin-app.ts`（2）。tests: `render-login.browser.test.ts`（29・4）。入力欄のセレクタ `#team-id-input` を使う試験: `handlers.browser.test.ts`（2）・`handlers.integration.browser.test.ts`（4） | 同じ（`dev/render-login.ts` の `LoginProps` は別の型） |
| `defaultCourtCount` の削除・`DEFAULT_COURT_COUNT` | src: `handler-practice-play.ts`（2）・`render-practice-play.ts`（2）。tests: import している試験なし。入力欄の値を見る: `render-practice-play.browser.test.ts`（2）・`handlers.browser.test.ts`（`courtCountInput`・2）・`practice-ui-state.test.ts`（1）・`practice-screens.browser.test.ts`（1） | Phase 1 の表に `practice-ui-state.test.ts`・`practice-screens.browser.test.ts` の件数なし（追加） |
| 管理側の `PRACTICE_VIEWS`／`PracticeView` に `'share'` | src: `handler-practice.ts`（2）・`practice-ui-state.ts`（5）・`render-tab-bars.ts`（3）・`screen-memory.ts`（2）・`handlers.ts`（`PracticeView` 2）。tests: `practice-ui-state.test.ts`（14）・`render-tab-bars.browser.test.ts`（3）・`screen-memory.browser.test.ts`（10）・`handler-practice.browser.test.ts`（2）・`render-practice.browser.test.ts`（3）・`tests/presentation/all-screens-theme.browser.test.ts`（3・9）・`handlers.browser.test.ts`（2）。（公開ページの `PracticeView`〔`practice-view-reader.ts` ほか 約25ファイル〕は別の型で影響なし） | 追加: `handler-practice.browser.test.ts`・`render-practice.browser.test.ts`・`all-screens-theme.browser.test.ts` |
| `PRACTICE_TAB_ITEMS`（3→4項目）・`MATCH_TAB_LABELS.share` の表示名 | src: `render-admin-app.ts`（2）・`render-tab-bars.ts`（1）。tests: `render-tab-bars.browser.test.ts`（12・8）・`admin-layout.browser.test.ts`（7・6）・`tests/presentation/practice-flow.browser.test.ts`（2） | 追加: `practice-flow.browser.test.ts` |
| `PracticeRenderInput.publicUrl`（必須の追加）・`renderPractice` | src: `render-admin-app.ts`（4）。tests: `render-practice.browser.test.ts`（12）・`practice-screens.browser.test.ts`（5）・`practice-flow.browser.test.ts`（4）・`admin-layout.browser.test.ts`（3） | 追加（Phase 1 では `render-practice.ts` の変更のみ） |
| `AdminServices.teamChoices`（必須の追加） | src: `main.ts`・`handlers.ts`（2）・`handler-support.ts`（2）。tests: `tests/support/admin-handler-kit.ts`（3）・`handlers.integration.browser.test.ts`（3）。`createHandlerKit` を使う9ファイル（`handler-actions`〈69〉・`handler-dispatch`〈26〉・`handler-forms`〈35〉・`handler-rename`〈7〉・`handler-support`〈23〉・`handler-tabs`〈4〉の各試験・`practice-handler-kit.ts`・`practice-services-kit.ts`）は kit の既定で吸収 | 同じ |
| `AdminRenderContext.teamChoices?`（任意の追加）・`renderShareSections`（追加）・`VIEWER_FORBIDDEN_*`（追加） | 呼び出し元は変更不要（`renderAdminApp` 116〈`render-admin-app.browser.test.ts`〉ほか） | — |
| 変更なし: `TeamReader`・`get_team`・`renderShare` の戻り | `TeamReader` 16ファイル・`renderShare` 3ファイル | 影響なし |

### 4. 既存要件・システム要件との矛盾確認
- **user-requirements.md**: UR-055・056・064・066・067・045（改訂）に対し、**既存要件との矛盾はない**。UR-053（公開ページはチームの一覧や選択操作を出さない）は公開ページの要件で、運営ページのログイン画面の一覧とは別（公開ページは変更しない）。UR-018・021・022・023（保護・秘密情報・PINのロック）は、一覧が秘密情報を含まず、ロックがチームごとのままで矛盾しない。UR-033（白テーマ・コントラスト）は、無効の選択欄・パドルの扱いを設計で定めた。**UR-067 の「公開キーで許す読み取り」の拡張は、要件の改訂そのもの**（懸念 C-1。ユーザーは質問20で了承済み）。矛盾ではなく、改訂として delta-user-requirements.md に記載した。
- **system-requirements.md**: セキュリティの節（公開キーの扱い）・`teams` の行は**改訂が必要**（delta-system-requirements.md）。技術スタック・ログ方針・非機能要件（性能・可用性・コスト）への影響なし（一覧は読み取り1回・2列・件数が少数。追加のコストなし）。
- ユーザーへの確認が必要な矛盾: なし（質問25の事前承認の範囲）。

### 5. テスト対象機能
**新規テスト対象（直接変更・追加する機能）**
1. チーム一覧の取得（DB の `list_team_choices`・読み取り実装・サービス）— AC-006・007・011・012・043
2. ログイン画面のチーム選択（4つの状態・選択・送信可否・直近のチームの初期選択・再読み込み・Enter の経路）— AC-001〜005・008・010
3. 交流戦の「QR」（改名・イベントなし／読み込み中／通信失敗でも表示）— AC-018〜024
4. 練習の「QR」（4項目のタブ・表示・記憶・記録不変）— AC-025〜031
5. 運営ヘッダーのパドル（4部品の寸法・10回／5秒・見た目の反応なし・ログイン画面にはない）— AC-032〜039
6. 練習のコート数の初期値（常に3・足りないときの縮小・入力の保持）— AC-013〜017
7. 配信物の検査（閲覧に新しい関数名・実装を含めない）— AC-042
8. 本番の動作確認（手順11）・公開の順序の手順書 — AC-046

**リグレッションテスト対象（影響を受けうる既存機能）**
- 公開ページの全機能（交流戦の表示・名前の選択・練習の「今日の試合」・パドルの動作・エラー・未公開）— AC-040
- 運営のログイン後の動作（鍵の保存・復元・ログアウト・無効なログインの再ログイン・失敗ロック・直近のチームの記憶・練習／交流戦の復元）— AC-009
- 交流戦の進行・編集・取込・設定、練習の試合・名簿・対戦設定、練習／交流戦の切替、未保存の確認、取り消し — AC-041
- 開発者ページ（チームの作成・改名・削除が運営のログイン画面の一覧に反映される。開発者ページ自体は変えない）— AC-012
- 下部タブバーの共通の見た目・下部画面の記憶（交流戦の5タブ・練習の許可外の値）— AC-023・030
- 配信物の検査・pgTAP 全13ファイル・単体・ブラウザ・統合の全試験 — AC-045

### 6. 説明対象アクター
| アクター | 変更の説明 | 要否 |
|---|---|---|
| 運営者（練習・交流戦） | ログインはチーム名を選ぶ形。「共有」が「QR」になり、イベントがなくても出る。練習にも「QR」が増える。ヘッダー左端に隠しのパドルが増える。コート数の初期値が常に3 | 要 |
| 開発者 | 運営ページのパドルからも開発者ページへ入れる。チームを作成・改名・削除した結果は、運営が次にログイン画面を開いたとき（再読み込みを含む）に一覧へ出る（自動では更新されない） | 要（反映のタイミング） |
| 参加者（公開ページ） | 変化なし | 不要 |

### 7. 起因元・波及の確認
起因元ドキュメントフォルダは Phase 1 のとおり（202612081900 が主・202612071524 が副。git blame は git 操作禁止のため未実施）。差分設計の項目はいずれも既存の機能の延長（追加・表示名・条件）で、共通の土台（認証の中核・ペア決め・公開ページ）への変更を含まない。

### 8. 完了条件の自己チェック（Step6）
| # | チェック項目 | 結果 |
|---|---|---|
| C1 | シグネチャ変更全件追跡完了 | ✅（上の表。差分設計の分割ファイル7本・メインを全て読み、変更シグネチャを全て Grep 相当の全ファイル検索で追跡） |
| C2 | 既存要件矛盾確認完了 | ✅（矛盾なし。UR-067 は改訂として記載） |
| C3 | システム要件影響確認完了 | ✅（セキュリティの節と `teams` の行は改訂。非機能への影響なし） |
| C4 | テスト対象機能が特定済み | ✅（新規8・リグレッション6） |
| C5 | 説明対象アクターが特定済み | ✅ |
| C6 | impact-analysis.md が更新済み | ✅（本節） |
| C7 | 分割ファイル全 Read 完了 | ✅（delta-design.md と分割7本を読んだ。Step2 で作成し、QA で読み直した） |
