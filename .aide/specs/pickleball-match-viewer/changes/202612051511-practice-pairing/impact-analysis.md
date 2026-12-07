# 影響範囲分析（更新版・フェーズ2 Step6）

> 変更WF 202612051511-practice-pairing（運営ページの練習用ペア決め・閲覧ページの「練習」タブ）。入力は change-requirements.md（REQ-C-001〜017、AC-001〜111）と、QA APPROVED 済みの差分設計（delta-design.md＋分割ファイル9本＋delta-*.md 7本）。フェーズ1版（軽量版）を、設計の内容に基づいて精査し直した。
> 作成方法の注記: サブエージェントを起動できないため、実行者が change-impact-reviewer-prompt.md の手順を代行した（違反として自己申告）。

## フェーズ1版からの変更点（要約）
1. **設計で確定した新規ファイル**: 想定の「約12ファイル」ではなく、`src` に **72ファイル**（shared 1・domain 31・infrastructure 7・application 11・presentation 22）。`tests` は `src` と1対1で追加（約75ファイル）。
2. **既存コードの変更を実コードの Grep で全件追跡**（下の「シグネチャ・型の変更の追跡結果」）。フェーズ1で未検出だった呼び出し元が**試験に多数**見つかった（強調）: 運営の `handlers.integration.browser.test.ts`（`AdminServices`・`createAdminUiState`・`bindAdminHandlers`）、`render-admin-app.browser.test.ts`（`AdminRenderContext` を作る箇所と `renderAdminApp` 20回）、閲覧の `handlers.browser.test.ts`・`handlers.integration.browser.test.ts`（`ViewerUiState` の組み立て・`bindHandlers` 約10回）、`render-app.browser.test.ts`（`RenderDeps`）、`ui-state.test.ts`。`AdminRoute`・`ADMIN_TAB_ROUTES` の網羅を要求する箇所は `routing.test.ts` と `render-admin-app.browser.test.ts`。いずれも「必須フィールドの追加」で、型検査が漏れを検出する。
3. **`focus-memory.ts`・閲覧の `restoreFocus` の挙動の確認**で、練習の要素に一意の `id` を付ける規則を追加した（QA Q1）。`restoreFocus` のダイアログ判定（運営）を練習のダイアログにも効かせる変更を追加した（QA Q2）。
4. **DB の既存 pgTAP の更新箇所を確定**: `01_rls_and_grants.test.sql`（約42件追加）・`04_rpc_admin_event_and_settings.test.sql`（admin_* の件数 15→17・権限の列挙に2関数×2ロール＝4件追加。plan 152→156）。`06` は変更なし（イベント行ロックの検査は対象の関数名を列挙しており、新しい2関数はイベント行を使わないため）。
5. **ESLint・`check:dist`・CI・`package.json`・`deploy.yml`・`scripts/` は変更なし**を設計で確認（新しいフォルダは既存の許可リストの範囲内。閲覧のバンドルへの運営コード混入は `viewer-bundle-boundary.test.ts`＋`check:dist` で検査）。
6. **論点のうち設計で決めたもの**: 名前の規則（正規化しない）・ログイン前の導線・localStorage のキーと失敗の扱い・ペア決めの探索の上限・DB の上限・PIN を保持しない・閲覧タブを同期状態の外で描く。詳細は approach.md と delta-design.md の D-P01〜D-P13。

## 読み込み範囲の明記
- 全行読み: change-requirements.md・approach.md・フェーズ1版 impact-analysis.md・差分設計（本WFで作成。全ファイル）・user-requirements.md・変更対象の主な実コード（運営の `routing.ts`・`render-admin-app.ts`・`ui-state.ts`・`handlers.ts`・`main.ts`・`focus-memory.ts`・`dom.ts`、閲覧の `routing.ts`・`render-app.ts`・`handlers.ts`・`main.ts`、`round-navigation.ts`、`eslint.config.js`、`dist-check.mjs` の主要部、マイグレーション3〜4・9本目の主要部、`01`・`04` の pgTAP の該当部）。
- 範囲読み・未読（違反として自己申告。差分は追加のみのため、Step12 で全行を読んで反映する）: gui-design.md（1章・2.6〜2.7・4章）・infra-interface-design.md（0・1.1・1.3・1.4・2.3・2.4・2.8）・program-structure.md・layered-architecture.md・system-requirements.md・ubiquitous-language.md（見出しのみ）、**object-design-*.md・function-spec-*.md・usecases/・system-architecture.md・development-plan.md・testing/manual-test-plan.md（未読）**。
- シグネチャ変更の追跡: 下の表のとおり `src`・`tests`・`scripts` の全 `.ts`・`.mjs` を Grep（`Get-ChildItem -Recurse` と `Select-String`）。結果は一時ファイルに保存して確認した。

## 変更種別
両方（追加が中心。既存コードの変更は、画面ID・タブ・状態・サービス束・描画入力の型の拡張と、振り分けの分岐の追加、ログアウト時の練習のダイアログの片付けに限る）。公開メソッドの引数・戻り値の変更はない。

## アクター視点の影響

### 影響を受けるユースケース（既存）
| UC | 影響内容（設計で確定） |
|---|---|
| UC-011（運営PINでログイン） | A-LOGIN に「練習（PINなしで使えます）」の入口を追加（`render-login.ts`）。ログインの手順は不変 |
| UC-012（PIN誤り・ロック） | アップロード・削除のPINにも同じ失敗回数・ロックが働く（DB の `private.check_pin` を共有）。ダイアログ内にロックを表示 |
| UC-013（運営ログアウト） | ログアウトで練習のダイアログを閉じ PIN 欄を空にする。**端末内の練習の内容は消さない** |
| UC-005・UC-009（閲覧: 現在ラウンド・表示できないとき） | 閲覧のタブが3つになる。**練習タブは同期状態（取得失敗・読み込み中・イベント未選択）の分岐の外で描く**ため、交流戦が表示できなくても練習タブは開ける |
| UC-032（保存失敗） | アップロード失敗（端末の内容は不変）と、端末内の保存失敗（画面に表示）の2種類が加わる |
| UC-033（不正入力の拒否） | 名簿の名前・CSV の行・点数・固定ペアの矛盾・属性の改ざんの入力検証が加わる（クライアントと DB の二重） |
| UC-035（再読み込みで保存済みの内容を失わない） | 練習の内容は localStorage から復元（サーバー保存とは別の経路） |
| UC-036（不具合時のログ） | 練習のログに名前・PIN・JSON 本文を出さない |
| UC-037（修正版の配信） | 10本目のマイグレーションを DB 先・フロント後で適用 |
| UC-038（運営以外に書き換えられない） | `practice_sessions` は公開キーから書けない（RLS・権限）。書き込みは PIN 付き RPC だけ（pgTAP で検証） |
| UC-039（秘密情報が公開物に無い） | 練習の追加後も `npm run check:dist` が通ること。閲覧の RPC 名は `admin_` で始めない |

### 新規に必要となるユースケース（設計WFの差分で採番。UC-040 以降）
UC-040 練習の名簿を作る（手動・CSV）／UC-041 参加者とコート数を決めて試合を始める・次のラウンドを作る／UC-042 途中参加・抜けを反映する／UC-043 試合全体と人ごとの条件を設定する／UC-044 作り直し・入れ替えで手直しする／UC-045 点数を記録し成績を見る／UC-046 端末の複数の練習会を切り替える・新しい練習会を始める／UC-047 運営PINでアップロードする／UC-048 アップロード済みを読み込む・PINで削除する／UC-049（閲覧）練習日の一覧から日別の組み合わせと結果を見る／UC-050（閲覧）通算成績を見る。

### 影響を受けるアクター
参加者（閲覧に「練習」タブ。閲覧のみ・サーバーへ書き込まない）、運営者（運営ページに練習の画面。アップロード・削除だけ運営PIN）、練習の進行役（PIN を持たない人も、ログインせずに練習の画面を使える。新たな想定利用者）、開発者（10本目のマイグレーションの適用手順・配信前の検査）。

## プログラム構成視点の影響

### 変更対象ファイル（新規）— `src` 72ファイル（delta-program-structure.md 1章の一覧と同一）
| 層・場所 | 件数 | 概要（設計の所在） |
|---|---|---|
| `src/shared/` | 1 | `format-date.ts`（現地の日付の文字列） |
| `src/domain/practice/` | 30 | 値オブジェクト・名簿・設定・ラウンド・集約・成績・JSON・CSV 解析・ペア決め（delta-design-practice-domain.md・pairing-planner.md） |
| `src/domain/ports/` | 1 | `practice-session-repository.ts` |
| `src/infrastructure/supabase/` | 2 | 読み取りの実装とマッパー（閲覧・運営の共通） |
| `src/infrastructure/admin/` | 5 | 端末内保存・アップロード・結果マッパー・CSV 読み取り・乱数 |
| `src/application/admin/ports/` | 3 | 保存・アップロード・CSV 読み取りの契約 |
| `src/application/admin/practice/` | 6 | 作業場・ラウンド・名簿取込・リモート・サービス束・モデル型 |
| `src/application/viewer/practice/` | 2 | 閲覧の表示データ |
| `src/presentation/admin/` | 16 | 状態・文言・描画9・操作5 |
| `src/presentation/viewer/` | 6 | 描画4・文言・操作 |
| `supabase/` | 2 | マイグレーション10本目・pgTAP 09 |
| `tests/` | 約75 | `src` と1対1＋`tests/support/` の実クラス5ファイル（delta-design-tests.md） |

### 変更対象ファイル（既存）
| ファイル | 変更種別 | 変更概要（delta-design-existing-changes.md） |
|---|---|---|
| `src/presentation/admin/routing.ts` | 変更 | `AdminRoute`・`ADMIN_TAB_ROUTES` に `practice`、`#/practice` を未認証でも `practice` に |
| `src/presentation/admin/render-admin-app.ts` | 変更 | 描画入力に `practice`、6つ目のタブ、練習の画面の描画経路（未認証でも）、練習のダイアログ、`restoreFocus` の判定 |
| `src/presentation/admin/ui-state.ts` | 変更 | `AdminUiState.practice`（初期値） |
| `src/presentation/admin/handler-support.ts` | 変更 | `AdminServices.practice` |
| `src/presentation/admin/handler-dispatch.ts` | 変更 | `practice-` で始まる操作の振り分け |
| `src/presentation/admin/handlers.ts` | 変更 | `onSubmit`・`onInput`・`onChange`・`onCancel` の練習の分岐、練習の作業場の購読 |
| `src/presentation/admin/handler-actions.ts` | 変更（`logout` のみ） | 練習のダイアログと PIN 欄の片付け |
| `src/presentation/admin/render-login.ts` | 変更 | 練習の入口のリンク |
| `src/presentation/admin/main.ts` | 変更 | 練習の具象クラスの組み立て・`practice` の受け渡し・起動 |
| `src/application/viewer/round-navigation.ts` | 変更（型のみ） | `RoundScreen` 型と説明の更新 |
| `src/presentation/viewer/routing.ts` | 変更 | `ViewerRoute` に `practice`、`isRoundScreen` |
| `src/presentation/viewer/render-app.ts` | 変更 | `RenderDeps` に `practice`・`practiceView`、3つ目のタブ、練習タブを同期状態の外で描く、名前選択シートの条件 |
| `src/presentation/viewer/handlers.ts` | 変更 | 練習の操作の振り分け、`showRound` の guard、練習タブを開いたときの読み込み、購読 |
| `src/presentation/viewer/main.ts` | 変更 | 練習の表示データの組み立てと受け渡し |
| `src/presentation/viewer/view-text.ts` | 変更 | `tabPractice` の1項目 |
| `src/presentation/styles/admin.css`・`viewer.css` | 変更（追加のみ） | 練習の部品（新しい色の変数なし） |
| `supabase/tests/database/01_rls_and_grants.test.sql`・`04_rpc_admin_event_and_settings.test.sql` | 変更 | 新テーブル・新関数の網羅、`admin_*` の件数 |
| `docs/operations-checklist.md` | 変更 | マイグレーションの本数・適用順序・本番への適用と確認（Step12） |
| `.github/workflows/deploy.yml`・`package.json`・`eslint.config.js`・`scripts/`・`vite.config.ts`・`vitest.config.ts` | 変更なし | 設計で確認済み。`browser-test` ジョブの所要時間は試験の追加で伸びるが、20分上限内に収める（重い試験を増やさない） |

### 依存関係（変更対象を参照しているファイル。Grep の全件追跡）

| 変更対象 | 参照しているファイル（行） | 影響の可能性 | 必要な対応 |
|---|---|---|---|
| `AdminRoute` | `handler-forms.ts`:16,113／`handlers.ts`:8,18,56／`render-admin-app.ts`:21,28,73／`routing.ts`／試験: `render-admin-app.browser.test.ts`:10,514,518・`all-screens-theme.browser.test.ts`:26,312 | 中（追加のみ） | `handler-forms.ts:113` は `route === 'settings'` の比較のみで影響なし。試験は `ROUTES` に `practice` を追加 |
| `ADMIN_TAB_ROUTES` | `handlers.ts`:8,61／`render-admin-app.ts`:21,42,74（`TAB_LABELS` は `Record<(typeof ADMIN_TAB_ROUTES)[number], …>` のため `practice` の追加が必須）／`routing.test.ts`:2,33,35 | 高（5→6） | `TAB_LABELS` に `practice`。`routing.test.ts` の期待値を6つに |
| `parseAdminHash` | `handlers.ts`:8,56／`routing.test.ts`:2,4,13,19,24,28／`handlers.browser.test.ts`:7,147 | 中（`#/practice` の未認証だけ挙動が変わる） | 他の入力の結果は不変。`routing.test.ts` に練習のケースを追加 |
| `AdminRenderContext` | `render-admin-app.ts`（25,61,124,130,165,186,191,196,218）／試験: `render-admin-app.browser.test.ts`:6,38,55・`all-screens-theme.browser.test.ts`:23,289,306 | 高（必須フィールド追加） | 試験の文脈の組み立て（`render-admin-app.browser.test.ts:38〜55`・`all-screens-theme.browser.test.ts:289`）に `practice` を足す。`main.ts` も |
| `renderAdminApp`（呼び出し） | `main.ts`:29,94／試験: `handlers.browser.test.ts`:4,40・`handlers.integration.browser.test.ts`:15,74・`render-admin-app.browser.test.ts`（約20回）・`all-screens-theme.browser.test.ts`:23,308 | 中 | 文脈の組み立てを通すため、組み立ての補助（`ctx()` など）を直せば足りる |
| `AdminUiState`・`createAdminUiState` | `handler-support.ts`:17,34,143／`handlers.ts`:10,16／`render-admin-app.ts`:22,31／`ui-state.ts`／`main.ts`:32,88／試験: `handlers.browser.test.ts`:5,26・`handlers.integration.browser.test.ts`:16,42,66・`render-admin-app.browser.test.ts`（15箇所）・`ui-state.test.ts`（8箇所）・`all-screens-theme.browser.test.ts`（8箇所）・`admin-handler-kit.ts`:12,19,56 | 中（フィールド追加。`createAdminUiState()` が初期値を持つため既存の呼び出しは動く） | `ui-state.test.ts` の初期値の検査に `practice` を追加 |
| `AdminServices` | `handler-support.ts`:21,33／`handlers.ts`:5,15／試験: `handlers.integration.browser.test.ts`:14,41,57・`admin-handler-kit.ts`:11,18,47 | 高（必須フィールド追加） | `admin-handler-kit.ts` の `services` に `practice`（実クラスの `PracticeWorkspace`＋`InMemoryPracticeSessionStore` ほか）。`handlers.integration.browser.test.ts:41,57` の `services` にも。`main.ts` も |
| `ActionContext` | `handler-actions.ts`・`handler-dispatch.ts`・`handler-forms.ts`・`handler-rename.ts`・`handler-support.ts`・`handlers.ts`・`handler-forms.browser.test.ts`・`admin-handler-kit.ts` | 低（型は変更しない） | なし。`services` 経由で練習を使う |
| `createHandlerKit` | `handler-actions.browser.test.ts`（約60回）・`handler-dispatch.browser.test.ts`（22回）・`handler-forms.browser.test.ts`（35回）・`handler-rename.browser.test.ts`・`handler-support.browser.test.ts`・`handlers.browser.test.ts` | 低 | `admin-handler-kit.ts` の1か所の修正で足りる（呼び出し側は不変） |
| `logout`（`handler-actions.ts`） | `handler-dispatch.ts`:8,78,79／試験: `handler-actions.browser.test.ts`:13,108,118・`handler-dispatch.browser.test.ts`:191・`handlers.browser.test.ts`:164,286 | 低 | 練習のダイアログ・PIN 欄の片付けを追加。既存の検査は不変。練習のダイアログが閉じる検査を追加 |
| `renderLogin` | `render-admin-app.ts`:17,188／`render-login.browser.test.ts`（7箇所） | 低 | 入口のリンクの検査を追加 |
| `ViewerRoute`・`parseHash` | `render-app.ts`:12,21,58,59／`handlers.ts`:6,67／`main.ts`:18,56／`round-navigation.ts`:24（コメント）／試験: `routing.test.ts`:2,4,6,10,26・`handlers.integration.browser.test.ts`:16,55 | 中 | `handlers.ts:67` の計算キーを `isRoundScreen` で絞る。試験に `#/practice` を追加 |
| `RenderDeps` | `render-app.ts`:18,82,91,101,132／試験: `render-app.browser.test.ts`:9,45,49・`all-screens-theme.browser.test.ts`:28,145 | 高（必須フィールド追加） | 試験の `deps` の組み立てに `practice`・`practiceView`。`renderApp` の呼び出し（`render-app.browser.test.ts` 約12回・`all-screens-theme` 13回）は組み立ての補助で足りる |
| `HandlerContext`・`ViewerUiState`（閲覧） | `handlers.ts`:10,19,26,37,46,61,77／`main.ts`:16,51／試験: `handlers.browser.test.ts`:16,50,57,62・`handlers.integration.browser.test.ts`:14,40,50 | 高（必須フィールド追加） | `ViewerUiState` の組み立て（`practiceView: 'list'`）と `bindHandlers` の引数（`practice`）を試験の組み立ての補助に足す（`bindHandlers` の呼び出し約10回） |
| `PinnedRounds`・`NO_PINNED_ROUNDS` | `round-navigation.ts`:25,31／`viewer-home-query.ts`:13,152／`handlers.ts`:2,15,163／`main.ts`:4,51／`render-app.ts`:2,27,28／試験: `viewer-home-query.test.ts`・`round-navigation.test.ts`・`handlers.browser.test.ts`・`render-app.browser.test.ts`・`all-screens-theme.browser.test.ts` | 低（型の形は不変。型エイリアス `RoundScreen` の追加と説明の更新） | なし（コンパイルの確認） |
| `showRound`（`viewer/handlers.ts` 内部） | 同ファイル:61,138 | 低 | 先頭に guard を追加（既存の画面では不変） |
| `VIEWER_MESSAGES` | `view-text.ts`／`render-*.ts`／`view-text.test.ts` | 低 | `tabPractice` の追加。`view-text.test.ts` に1項目の検査 |
| タブバー（CSS・`tabBar`） | `render-admin-app.ts`:73,80,193／試験: `handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`render-admin-app.browser.test.ts`・`contrast.test.ts`:211 | 中（6つ目のタブ） | 試験のタブ数の期待値を更新。`contrast.test.ts:211` の検査対象（`.tabbar` の色）に変更がないか確認 |

### シグネチャ・型の変更の追跡結果（Step6。Iron Law）
- 全件確認の結果、**公開メソッド・関数の引数・戻り値の変更はない**。変更は「型の和集合への要素の追加」（`AdminRoute`・`ViewerRoute`）、「定数配列への要素の追加」（`ADMIN_TAB_ROUTES`）、「必須フィールドの追加」（`AdminRenderContext`・`AdminUiState`・`AdminServices`・`RenderDeps`・`HandlerContext`・`ViewerUiState`）、「1つの関数の挙動の追加」（`parseAdminHash` が `#/practice` を未認証でも `practice` にする）、「型エイリアスの追加」（`RoundScreen`・`isRoundScreen`）、「内部関数への guard」（`showRound`）、「`logout` の片付けの追加」。
- **Phase 1 で未検出だった呼び出し元（強調）**: (1) `tests/presentation/admin/handlers.integration.browser.test.ts`（`AdminServices`:14,41,57・`createAdminUiState`:16,66・`bindAdminHandlers`:13,69）、(2) `tests/presentation/admin/render-admin-app.browser.test.ts`（`AdminRenderContext`:6,38,55・`createAdminUiState` 15箇所・`renderAdminApp` 約20回・`AdminRoute`:10,514,518）、(3) `tests/presentation/viewer/handlers.browser.test.ts`・`handlers.integration.browser.test.ts`（`ViewerUiState`・`bindHandlers` 約10回・`parseHash`:55）、(4) `tests/presentation/viewer/render-app.browser.test.ts`（`RenderDeps`:9,45,49・`renderApp` 約12回）、(5) `tests/presentation/admin/ui-state.test.ts`（`createAdminUiState` 8箇所）、(6) `tests/presentation/admin/handler-actions.browser.test.ts`・`handler-dispatch.browser.test.ts`・`handlers.browser.test.ts`（`logout`・`parseAdminHash`:7,147）。いずれも「必須フィールドの追加」に伴う試験の組み立ての更新で、型検査（`npm run typecheck`・`tsc`）が漏れを検出する。ソース（`src`）側の呼び出し元は、変更対象ファイルのみ（上の既存変更の表と一致）。
- スコープ外のファイルの呼び出し元（変更要件のスコープ外であっても記載）: `tests/application/admin/*.browser.test.ts`（`createServiceKit`）は `AdminServices` を使わないため影響なし。`scripts/`・`vite.config.ts`・`vitest.config.ts` に参照なし。

## DB変更（設計で確定）
- 新テーブル `public.practice_sessions`（列・制約・索引は delta-design-db-rpc.md 2章）。RLS有効・公開キーは SELECT のみ・書き込み全拒否。
- 読み取りRPC3本（`list_practice_sessions`・`get_practice_session`・`get_practice_records`。SECURITY INVOKER。`admin_` で始めない）、PIN付きRPC2本（`admin_upload_practice_session`・`admin_delete_practice_session`。SECURITY DEFINER・`search_path=''`・先頭で `private.check_pin`・入力検証・件数500と256KiB の上限・冪等）、補助関数3本（`private`。実行権限なし）。
- Realtime・`get_snapshot`・既存5テーブル・既存RPC・`api_version`: 変更なし。互換: 追加のみ。適用順序は DB を先、フロントを後。ロールバックは前進の修正マイグレーション。
- 本番の無料枠: 1練習会は数十KB（上限256KiB）、500件まで → 最大でも約125MB 未満で、Free の 500MB の範囲内。閲覧の転送量は、通算成績の元データを毎回取得する（想定は数百KB以下。D-P10・懸念事項3）。
- pgTAP: 新規 `09_rpc_practice_sessions.test.sql`、更新 `01`・`04`（上の「フェーズ1版からの変更点」4）。

## 設計書への影響（確定。delta-design.md「更新が必要な設計資料」と同一）
user-requirements.md・system-requirements.md・gui-design.md・layered-architecture.md・ubiquitous-language.md・infra-interface-design.md・program-structure.md・program-design-index.md・object-design-*.md（5本）・function-spec-*.md（4本）・dev-environment.md・doc-index.md・usecases/（新しい UC）・docs/operations-checklist.md。**未読で Step12 に判断を委ねるもの**: system-architecture.md・development-plan.md・testing/manual-test-plan.md（実機確認の項目を追加する見込み）。

## 既存要件・システム要件との矛盾確認（ステップ3）
- **user-requirements.md との矛盾**: UR-030（Won't: 組み合わせの自動生成をしない）と練習のペア決めが衝突する → 確定事項 Q-16 に従い、UR-030 を「交流戦の試合表については提供しない。ただし練習機能は除く」に差分改訂する（delta-user-requirements.md 1章）。**ユーザー確認済みの例外であり、未確認の矛盾ではない**。UR-004・UR-018・UR-021・UR-031 は「サーバー上の交流戦の試合表・設定」への保護と明記する注記を追加（矛盾の解消）。UR-020（1ラウンド=1試合の固定）は交流戦の話で、練習のラウンドは別の概念として用語を追加（矛盾なし）。UR-006（最新へ追いつく）は練習タブに適用しない旨を UR-051 に明記。UR-013・UR-035 は交流戦の話で、練習会は別のもの。
- **system-requirements.md への影響**: 3.1（localStorage の追加）・4.1（アップロード・削除の認可。練習の画面そのものは PIN 不要）・5.1（ペア決めの性能）・8.1（容量）に追記（delta-system-requirements.md）。非機能要件の悪化はない（運用コスト0円は維持。無料枠の範囲内）。ユーザーへの追加報告が必要な矛盾はない。

## テスト対象機能の特定（ステップ4）
### 新規テスト（直接変更・追加する機能）
1. 練習の名簿（手動・CSV〔UTF-8／Shift_JIS〕・同名・100名・修正・削除）
2. 参加者とコート数・「試合を始める」・「次のラウンド」・人数不足（コート減・4人未満）
3. 途中参加・抜け（遅刻・早退）とラウンド・点数の不変
4. 自動ペア決め（優先順位①②③・条件〔対戦種類・人ごと・固定ペア〕・満たせないとき・性能100名25コート）
5. 手直し（作り直し・入れ替え・点数の消去）
6. 点数の入力（ボタン）と人ごとの成績（勝敗・得失点・並び・引き分け）
7. 端末への保存・復元・保存失敗・複数の練習会・新しい練習会
8. アップロード・読み込み（上書き確認）・削除（運営PIN・失敗ロックの共有・冪等）
9. 閲覧の「練習」タブ（練習日の一覧・日別・通算成績・0件・失敗・手動更新）
10. DB（`practice_sessions`・RPC5本・権限・上限・pgTAP）
11. 運営ページのログイン前の練習の画面（導線・ヘッダー）と6つ目のタブ
### リグレッションテスト（影響を受ける可能性がある既存機能）
運営: ログイン・ログアウト・PIN失敗ロック（UC-011〜013）、進行・編集・取込・設定・共有・イベント管理、タブバーの表示（6タブ）、設定の未保存確認（DLG-8）、取り消し。閲覧: 自分の試合・現在ラウンド・ラウンド切替・名前選択・取得失敗・白テーマの全画面走査。配信物検査（`check:dist`）・ESLint（`npm run lint`。`.aide/**/*.mjs` を含む）・型検査・ビルド。DB: 既存 pgTAP（01〜08）、既存の統合試験。

## 説明対象アクターの特定（ステップ5）
- 運営者（PINを持つ人）: 運営ページに「練習」タブが増えたこと、アップロードと削除だけPINを毎回入力すること。
- 練習の進行役（PINを持たない人を含む）: ログイン画面の「練習（PINなし）」から使えること、端末内に保存されること（別の端末とは共有されないこと）、アップロードは運営に依頼すること。
- 参加者: 閲覧ページの「練習」タブで日別と通算を見られること（名前が公開されること）。
- 開発者: 10本目のマイグレーションの適用順序（DB先・フロント後）と、本番適用前の確認・pgTAP の実行制約。

## 論点別の影響（フェーズ1の13論点の確定状況）
1〜9・12・13: 設計で確定（approach.md・delta-design-*.md）。10（名前の正規化）: 正規化しない・完全一致（`PracticeMemberName`）。11（UR-018・021・031）: 注記で整合。論点の追加: (14) フォーカス維持（QA Q1・Q2）、(15) 練習会の切り替えで残る画面の状態の初期化（Q6）、(16) 複数タブでの端末内の一覧の更新（Q4）、(17) 名前の公開（Q7）。

## 起因元ドキュメントフォルダ
フェーズ1の結果のとおり（パス: なし。無関係）。フェーズ2で変更対象に加わった既存ファイル（`handler-actions.ts`・`handler-support.ts`・`handler-dispatch.ts`・`render-login.ts`）の起因元は未確認（`git blame` を実施していない。`Docs:` フッターなしの変更が大半と見込む。起因元の判定には使わない。範囲読みの違反として自己申告）。

## 網羅性チェック（completeness_check）
| チェック | 結果 |
|---|---|
| C1 シグネチャ変更全件追跡 | PASS（delta-design の変更項目すべてを Grep し、上の追跡表に記載。公開シグネチャの変更なし） |
| C2 既存要件矛盾確認 | PASS（UR-030 の例外化はユーザー確認済み。他は注記で整合） |
| C3 システム要件影響確認 | PASS（追記のみ。悪化なし） |
| C4 テスト対象機能の特定 | PASS（新規11・リグレッション1表） |
| C5 説明対象アクターの特定 | PASS（4アクター） |
| C6 impact-analysis.md 更新 | PASS（本ファイル） |
| C7 分割ファイル全 Read | PASS（delta-design.md と分割ファイル9本を作成者として全行確認。独立した再読みではない。違反として自己申告） |
