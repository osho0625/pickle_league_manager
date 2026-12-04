# 影響範囲分析（更新版・フェーズ2 Step6）

> フェーズ1の軽量版を、差分設計（delta-design.md＋分割5本。QA APPROVED 済み。懸念 #8・#10 の修正反映後）に基づいて再精査した更新版。`change-impact-reviewer-prompt.md` の手順（ステップ0〜6）に従い、サブエージェントを起動できないためフェーズスキル実行者が文言を改変せず自分で実行した。
> 呼び出し元は PowerShell のスクリプト（`impact.ps1`・`g8.ps1`・`g9.ps1`・`g10.ps1`、結果は Temp に出力）で `src`・`tests`・`scripts`・`mockups`・`admin`・`docs`・`.github`・`supabase`・ルート直下のファイルを全件検索した。検索対象に `node_modules`・`dist`・`vendor`・`.vitest` は含めない。git は読み取り専用のみ。
> 全行読んだ入力（read_file で最終行まで）: delta-design.md、分割5本（navigation-logic・round-screen・handlers・styles-mockups・tests）、delta-object-design.md、delta-gui-design.md、delta-user-requirements.md、change-requirements.md、フェーズ1の本書、user-requirements.md（既存要件との矛盾確認）、system-requirements.md（非機能要件への影響確認）、delta-ddd-modeling.md、delta-program-structure.md、dev-environment.md、scripts/lib/dist-check.mjs（バンドル検査の規則）。eslint.config.js は import 規則の行（48〜122行）を検索で確認した（全行は読んでいない）。

## 変更種別
両方（追加＋変更＋削除）。追加＝ラウンドの前後切替・「戻る」・自分のラウンド一覧の問い合わせ・固定表示の整理。変更＝「全コート」画面の置き換え、「自分の試合」の次の試合の表示。削除＝全ラウンド×全コートの行列表と領域内スクロール・自動スクロール。

## フェーズ1からの変更点（要約）
| # | 内容 |
|---|---|
| 1 | 変更対象の確定: src 15 ファイル（新規3・削除2・変更10）、試験 新規3・削除2・書き換え9・変更なし多数、モック 5（追加1・削除1・更新3）。フェーズ1の「変更の可能性」は、`routing.ts` を変更・`next-match-finder.ts` を変更（`scheduleOf` 追加）・`next-match-result.ts` を変更なし、`render-all-table.ts` を削除と確定した |
| 2 | **Phase 1 で未検出だった呼び出し元**（下の「シグネチャ変更箇所」に明示）: ① `RenderDeps.pinned` の必須化で `handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts`（8箇所）の `renderApp` 呼び出しが型エラーになる（フェーズ1は `ViewerUiState` 側だけを見ており、`RenderDeps` 側の波及を見落としていた） ② `tests/support/browser-dom.ts`（`viewer.css` を読み込む全閲覧ブラウザ試験の共通補助）が CSS の削除・追加の影響を受ける ③ `src/domain/query/round-overview.ts:14` のコメントの「V-ALL」（コメントのみ） ④ `scripts/lib/dist-check.mjs` の禁止パターン（`admin_*` の文字列・運営用ソース名）と `eslint.config.js` の import 規則に、新規3ファイルが適合するかの確認（適合する。確認済み） |
| 3 | 「全ラウンド終了」の添え書きは見送り（D-N01）。フェーズ1の判断のとおり。要件への影響は無い |
| 4 | 設計段階で新たに分かった追加の波及: `VIEWER_MESSAGES` の削除キーは `render-app.ts`・`render-home.ts`・`render-all*.ts`・`view-text.test.ts` に限られ、`render-picker.ts`・`render-state.ts`（他のキーだけを使う）には影響しない。`.btn:disabled` を使わず `aria-disabled="true"`＋専用 CSS にしたため、`base.css` の `.btn:disabled` 規則は変えない |

## アクター視点の影響

### 影響を受けるユースケース
- UC-005: 全ラウンド・全コートの組み合わせと試合時刻を一覧で確認したい — **置き換え**。「現在ラウンド（1ラウンド分の全コート）を表示し、← → で前後に移る」に改訂（ユースケース名・トリガー・基本フロー・代替フロー）。
- UC-006: 現在進行中のラウンドを把握したい — **変更**。現在ラウンドの印の画面が行列表から現在ラウンド画面になる。別ラウンド閲覧中は追従しない代替フロー（固定表示）を追加。
- UC-001: 自分の名前を選んで次の試合・休憩を確認したい — **変更**。「次の試合」カードをラウンドカード（← → ・戻る）に置き換える。
- UC-004: 名前が試合表に無いとき欠席または未登録だと分かりたい — **軽微**。欠席のラウンドも移動先になる。「試合表に名前がありません」の表示は変えない（ラウンドカードを出さない）。
- UC-017・UC-018・UC-019（運営の現在ラウンド切替の反映）— **軽微**。閲覧側の反映先が、行列表の強調から、基準を見ている人だけの追従に変わる。運営の操作は変えない。
- UC-007・UC-008・UC-009・UC-010・UC-027（A-EVENTS の文言のみ）— 影響なし（回帰確認の対象）。

### 影響を受けるアクター
- 参加者 — 全ラウンドの一覧は見られなくなる。現在ラウンドの全コートと ← → での前後移動、自分の試合の前後移動・戻るが使える。
- 運営者 — 画面の操作は変わらない。参加者の見え方が変わるため、案内・動作確認試験の文言が変わる。

## プログラム構成視点の影響

### 変更対象ファイル（確定）
| ファイル | 変更種別 | 変更概要（差分設計の出所） |
|---|---|---|
| src/domain/query/next-match-finder.ts | 変更 | `scheduleOf` の追加（`find`・`participantRound` は不変）／delta-design-navigation-logic.md 変更対象1 |
| src/application/viewer/round-navigation.ts | **新規** | `resolveRoundNavigation`・`settlePinnedRound`・型 `RoundMove`・`RoundNavigation`・`PinnedRounds`・`NO_PINNED_ROUNDS`／同 新規追加1 |
| src/application/viewer/viewer-home-query.ts | 変更 | `AllView`・`buildAll` の削除、`RoundView`・`buildRound`・`settlePins`・`HomeRoundCard`・`RoundBaseKind`・非公開 `baseOfRound`/`baseOfHome` の追加、`buildHome` の第3引数と `roundCard`／同 変更対象2 |
| src/presentation/viewer/routing.ts | 変更 | `'all'`→`'round'`、`#/round` と `#/all`（別名）／delta-design-round-screen.md 変更対象1 |
| src/presentation/viewer/view-text.ts | 変更 | 文言キーの改名・削除・追加、`decideAutoScroll`・`AutoScrollState` の削除、`describeRoundEntry`・`formatRoundPosition` の追加／同 変更対象2 |
| src/presentation/viewer/render-app.ts | 変更 | タブ名、`RenderDeps.pinned`、画面の分岐（`buildRound`・`renderRound`）、`markScreenKind`・`data-view` の廃止／同 変更対象3 |
| src/presentation/viewer/render-home.ts | 変更 | 「次の試合」カードをラウンドカードへ置き換え、リンク文言・`href`、`card()` のオプション追加／同 変更対象4 |
| src/presentation/viewer/render-round.ts | **新規** | `renderRound`（名前・OPEN の表示部品を旧 `render-all-table.ts` から移す）／同 新規追加1 |
| src/presentation/viewer/render-round-nav.ts | **新規** | `renderRoundNav`（`aria-disabled`）／同 新規追加2 |
| src/presentation/viewer/render-all.ts・render-all-table.ts | **削除** | 行列表の描画（UR-034 の廃止） |
| src/presentation/viewer/handlers.ts | 変更 | `ViewerUiState` の形の変更、`show-round`・`settlePins`・固定の解除、スクロール系の削除、`scrollToCurrentRound` の削除／delta-design-handlers.md |
| src/presentation/viewer/main.ts | 変更 | `ui` の初期値、`rerender` が渡す `pinned`／同 変更対象3 |
| src/presentation/styles/viewer.css | 変更 | 行列表系の削除、ラウンド画面・切替部品・`[aria-disabled='true']` の追加／delta-design-styles-mockups.md |
| src/presentation/styles/base.css | 変更 | `.app[data-view='all']` の削除（`.btn:disabled` は不変） |
| src/domain/query/round-overview.ts | 変更（コメント1行・Phase 1 未検出） | 14行目のコメントの「V-ALL」を「現在ラウンド画面（V-ROUND）」に改める（コードは不変） |
| src/presentation/admin/render-events.ts | 変更（コメント1行） | 64行目の「全コート一覧と同形式」のコメントの文言（コードは不変） |
| mockups/viewer-all.html | 削除 | `viewer-round.html` に置き換え |
| mockups/viewer-round.html | **新規** | V-ROUND のモック |
| mockups/viewer-home.html・viewer-state.html・index.html・style.css | 変更 | 画面名・リンク・文言・CSS の更新 |
| tests（新規3） | 新規 | `tests/application/viewer/round-navigation.test.ts`・`tests/presentation/viewer/render-round.browser.test.ts`・`render-round-nav.browser.test.ts` |
| tests（削除2） | 削除 | `tests/presentation/viewer/render-all.browser.test.ts`・`render-all-table.browser.test.ts` |
| tests（書き換え9） | 変更 | `next-match-finder.test.ts`・`viewer-home-query.test.ts`・`view-text.test.ts`・`routing.test.ts`・`render-app.browser.test.ts`・`render-home.browser.test.ts`・`handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts` |

### 変更しないことを確認したファイル（影響なし）
- 運営ページ全体（`src/presentation/admin/`・`src/application/admin/`・`src/infrastructure/admin/`）と、その試験・`admin.css`。`RoundOverviewBuilder.build`・`RoundOverviewBuilder.buildRound`・`RoundOverview`・`ParticipantRound`・`NextMatchResult`・`EventSnapshot`・`ParticipantSelection`・`ViewerSyncService`・インフラ層・`supabase/`（マイグレーション・RPC・pgTAP）・`.github/workflows/deploy.yml`・`docs/`・`scripts/`（`check-dist.mjs`・`lib/dist-check.mjs` は検査の対象を変えない）。
- `src/presentation/viewer/render-picker.ts`・`render-state.ts`（`VIEWER_MESSAGES` の削除・改名しないキーだけを使う）、`dom.ts`。
- `tests/presentation/viewer/render-picker.browser.test.ts`・`render-state.browser.test.ts`・`dom.browser.test.ts`（`'#/all'`・`'全コート'` は属性値のサンプル文字列としてだけ使う）・`tests/presentation/styles/contrast.test.ts`・`tests/domain/query/round-overview-builder.test.ts`・`tests/support/domain-builders.ts`。

## 依存関係（変更対象を参照しているファイル。Grep の結果）
| ファイル | 依存内容 | 影響の可能性 | Phase 1 |
|---|---|---|---|
| src/presentation/viewer/render-app.ts | `renderAll`・`buildAll`・`ViewerRoute`・`RenderDeps`・`tabAll`・`data-view` | 高（変更対象） | 検出済み |
| src/presentation/viewer/main.ts | `ViewerUiState`・`parseHash`・`renderApp` の `deps` | 高（変更対象） | 検出済み |
| src/presentation/viewer/handlers.ts | `parseHash`・`decideAutoScroll`・`ViewerUiState`・`scrollToCurrentRound` | 高（変更対象） | 検出済み |
| tests/presentation/viewer/handlers.browser.test.ts | `ViewerUiState`（`newUi`）・旧4フィールド（28）・`scrollToCurrentRound`（14）・`scroll-current`・`renderApp` 呼び出し（1）・`route:` | 高 | 検出済み（`renderApp` の `deps` 側の波及は **未検出**） |
| tests/presentation/viewer/handlers.integration.browser.test.ts | `ViewerUiState`・旧4フィールド（8）・`#/all`（2）・`parseHash`（2）・`renderApp` 呼び出し（1） | 高 | 検出済み（`RenderDeps` 側は **未検出**） |
| tests/presentation/all-screens-theme.browser.test.ts | `RenderDeps`（`viewerDeps`）・`renderApp` 呼び出し（8）・`route: 'all'`（3）・`viewerAll_*`。`viewer.css`・`admin.css` を同じ文書に読み込む | 高（`pinned` を必須にするため型エラー。変更必須） | 「変更の可能性」止まり。**確定**に更新 |
| tests/presentation/viewer/view-text.test.ts | `VIEWER_MESSAGES` のキー・`decideAutoScroll`（4）・`moveToCurrent`・`colRound`・`colRest`・`allRegionLabel`・`describeNextMatch`（27。不変） | 高 | 検出済み |
| tests/presentation/viewer/render-app.browser.test.ts | タブ名・`#/all`・`route:`（9）・`data-view`（7）・`renderApp` 呼び出し（8）・`depsOf` | 高 | 検出済み |
| tests/presentation/viewer/render-home.browser.test.ts | `href="#/all"`・「全コートを見る →」・`buildHome`（1）・次の試合カード | 高 | 検出済み |
| tests/presentation/viewer/routing.test.ts | `parseHash`（6）・`#/all`（5） | 高 | 検出済み |
| tests/application/viewer/viewer-home-query.test.ts | `buildAll`（15）・`buildHome`（24）・`NextMatchFinder`（4） | 高 | 検出済み |
| tests/domain/query/next-match-finder.test.ts | `NextMatchFinder`（7。`scheduleOf` の試験を追記） | 中 | 検出済み |
| tests/presentation/viewer/render-all.browser.test.ts・render-all-table.browser.test.ts | `renderAll`・`renderAllTable`・`AllView`・`buildAll`・CSS クラス | 削除 | 検出済み |
| **tests/support/browser-dom.ts** | `viewer.css` を読み込む（閲覧の実ブラウザ試験すべての共通補助）。CSS の規則の削除・追加の影響を受ける。コード自体は変更なし | 低（確認のみ） | **未検出** |
| src/presentation/styles/viewer.css・base.css | 行列表系の削除、`.app[data-view='all']` の削除、新しい規則の追加 | 高（変更対象） | 検出済み |
| mockups/index.html・viewer-home.html（`viewer-all.html` へのリンク 3箇所）・viewer-state.html・style.css | リンク・文言・CSS | 中（変更対象） | 検出済み |
| src/domain/query/round-overview.ts | 14行目のコメントの「V-ALL」（コードは不変） | 低（コメントのみ） | **未検出** |
| src/presentation/admin/render-events.ts | 64行目のコメントの「全コート一覧と同形式」（コードは不変） | 低（コメントのみ） | 検出済み |
| src/presentation/admin/render-admin-app.ts・render-edit.ts・render-progress.ts | `RoundOverviewBuilder`・`RoundOverview`（閲覧ページの `AllView`・`buildAll` は使わない） | 低（変更なし） | 検出済み |
| scripts/lib/dist-check.mjs・scripts/check-dist.mjs | 閲覧ページの静的チャンクに運営用コード・`admin_*` の文字列・SheetJS・qrcode が入らないこと | 低（新規3ファイルの内容・import 先が禁止パターンに当たらないことを実装時に `npm run check:dist` で確認） | 検出済み（確認対象として） |
| eslint.config.js（import 規則 48〜122行） | `application/viewer/**` は `domain/`・`shared/`・`application/viewer/` のみ。`presentation/viewer/**` は `application/viewer/`・`domain/`・`shared/`・`presentation/viewer/`・`presentation/styles/` のみ | 低（新規3ファイルの import は規則内。`npm run lint` で確認） | **未検出** |
| supabase/（マイグレーション・RPC・pgTAP）・docs/・.github/ | 該当なし | なし | 検出済み |

## シグネチャ変更箇所（波及追跡。全件。スコープ内外を問わず Grep で全呼び出し元を検索）
検索対象: `src`・`tests`・`scripts`・`mockups`・`admin`・`docs`・`.github`・`supabase`・ルート直下の `*.html`・`*.ts`・`*.js`・`*.mjs`・`*.json`・`*.md`。件数は「ファイル数／出現数」（定義ファイル自身を含む）。
| # | 変更（before→after） | 全呼び出し元・使用箇所（ファイル：出現数） | 件数 | Phase 1 で未検出だったもの |
|---|---|---|---|---|
| 1 | `ViewerUiState`: `userScrolled`・`firstRender`・`lastCurrentRound`・`allScroll` を削除、`pinned` を追加 | 型名: `handlers.ts`・`main.ts`・`handlers.browser.test.ts`（4）・`handlers.integration.browser.test.ts`（3）。旧フィールド名: `handlers.ts`（17）・`main.ts`（4）・`view-text.ts`（4。`AutoScrollState` の項目）・`handlers.browser.test.ts`（28）・`handlers.integration.browser.test.ts`（8）・`view-text.test.ts`（2） | 型名 4／11、旧フィールド 6／63 | なし（`view-text.ts`・`view-text.test.ts` は `AutoScrollState`・`decideAutoScroll` の削除で同時に直る） |
| 2 | `RenderDeps`: `pinned` を追加（必須） | 型: `render-app.ts`（4）・`all-screens-theme.browser.test.ts`（2）・`render-app.browser.test.ts`（3）。`renderApp(...)` の呼び出し（`deps` を渡す箇所）: `main.ts`（1）・`handlers.browser.test.ts`（1）・`handlers.integration.browser.test.ts`（1）・`all-screens-theme.browser.test.ts`（8）・`render-app.browser.test.ts`（8） | 型 3／9、呼び出し 5／19 | **`handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`all-screens-theme.browser.test.ts` の `renderApp` の `deps`（`pinned` を渡さないと型エラー）** |
| 3 | `ViewerRoute` の `'all'` → `'round'`、`parseHash('#/all')` の戻り | `ViewerRoute`: `render-app.ts`（5）・`routing.ts`（2）。`parseHash`: `handlers.ts`（2）・`main.ts`（2）・`routing.ts`（1）・`handlers.integration.browser.test.ts`（2）・`routing.test.ts`（6）。`'#/all'`: `render-app.ts`（1）・`render-home.ts`（1）・`routing.ts`（3）・`dom.browser.test.ts`（3。サンプル文字列）・`handlers.browser.test.ts`（1）・`handlers.integration.browser.test.ts`（2）・`render-app.browser.test.ts`（1）・`render-home.browser.test.ts`（1）・`routing.test.ts`（5）。`route: 'home'/'all'` のリテラル: `all-screens-theme.browser.test.ts`（3）・`handlers.browser.test.ts`（1）・`render-app.browser.test.ts`（9） | 12ファイル（src 5・tests 7。`dom.browser.test.ts` は変更不要） | なし |
| 4 | `ViewerHomeQuery.buildAll`・`AllView` の削除 | `buildAll`: `viewer-home-query.ts`（1）・`render-app.ts`（1）・`viewer-home-query.test.ts`（15）・`render-all.browser.test.ts`（1）・`render-all-table.browser.test.ts`（3）。`AllView`: `viewer-home-query.ts`（2）・`render-all.ts`（2）・`render-all-table.ts`（2）・`render-all.browser.test.ts`（1）・`render-all-table.browser.test.ts`（3）。運営ページ・`scripts`・`mockups`・`docs`: なし | 7ファイル（buildAll 21／AllView 10） | なし |
| 5 | `ViewerHomeQuery.buildHome` の第3引数（既定値あり）、`HomeSelection.Selected.roundCard` の追加 | `buildHome`: `viewer-home-query.ts`（1）・`render-app.ts`（1）・`viewer-home-query.test.ts`（24）・`render-home.browser.test.ts`（1）。`HomeSelection`: `viewer-home-query.ts` のみ（2）。`HomeView` を型で使う `render-home.ts`。`handlers.ts` は `buildPicker` だけ | 5ファイル | なし（既定値・追加フィールドのため既存の呼び出しは変更不要） |
| 6 | `NextMatchFinder.scheduleOf` の追加（`find`・`participantRound` は不変） | 既存の呼び出し元なし（`scheduleOf` の既存出現 0）。`NextMatchFinder` の構築・使用は14ファイル（`viewer-home-query.ts`・`next-match-finder.ts`・`main.ts` と試験11本）だが、コンストラクタ・`find` は不変なので変更不要 | 呼び出し元 0（新規の呼び出しは `ViewerHomeQuery`〔`buildHome`・`settlePins`〕のみ） | なし |
| 7 | `render-all.ts`・`render-all-table.ts` の削除（`renderAll`・`renderAllTable`） | `render-all` の import: `render-all.ts`（1）・`render-app.ts`（1）・試験2本（各1）。`renderAll`: 5ファイル（49）。`renderAllTable`: 3ファイル（26）。`nameNode`・`nameList`・`pairNode` の使用は `render-all-table.ts` の内部のみ（`render-home.ts` は独自の `nameNodes` を持ち別物。検索で確認） | 4ファイル（import 元）。使用箇所は src 3・tests 2 | なし |
| 8 | `decideAutoScroll`・`AutoScrollState`・`scrollToCurrentRound`・`data-action="scroll-current"` の削除 | `decideAutoScroll`: `handlers.ts`（2）・`view-text.ts`（1）・`view-text.test.ts`（4）。`AutoScrollState`: `view-text.ts`（2）。`scrollToCurrentRound`: `handlers.ts`（3）・`handlers.browser.test.ts`（14）。`scroll-current`: `handlers.ts`（2）・`render-all.ts`（1）・`handlers.browser.test.ts`（3）・`render-all.browser.test.ts`（3）・`mockups/viewer-all.html`（1） | 6ファイル | なし |
| 9 | `VIEWER_MESSAGES` のキー: `tabAll`→`tabRound`、`viewAll`→`viewRound`、`colRest`→`restPlayersLabel`、`moveToCurrent`・`colRound`・`allRegionLabel` を削除、新キーの追加 | `tabAll`: `render-app.ts`・`view-text.ts`。`viewAll`: `render-home.ts`・`view-text.ts`。`moveToCurrent`: `render-all.ts`・`view-text.ts`・`view-text.test.ts`（2）。`colRound`・`colRest`・`allRegionLabel`: 各 `render-all-table.ts`・`view-text.ts`・`view-text.test.ts`。`VIEWER_MESSAGES` の import 元は8ファイル（`render-picker.ts`・`render-state.ts` は変更しないキーだけを使う）。キーの値を直接検査する試験: `render-app.browser.test.ts`（「全コート」2）・`render-home.browser.test.ts`（1）・`handlers.integration.browser.test.ts`（1）・`view-text.test.ts`（1） | 変更対象ファイル 6／試験の文字列依存 4 | なし |
| 10 | `root.dataset.view`・`.app[data-view='all']`・`markScreenKind` の廃止 | `base.css`（1）・`viewer.css`（4）・`render-app.ts`（6）・`render-app.browser.test.ts`（7）・`mockups/style.css`（3）・`mockups/viewer-all.html`（1）。運営ページ・他の試験: なし | 6ファイル | なし |
| 11 | CSS クラス `.all-view`・`.all-region`・`.all-table`・`.court-cell`・`.rest-cell`・`.court-col`・`.rest-col`・`.floating-button`・`.round-head`・`.corner` の削除、`.now-mark`・`.pair`・`.round-no`・`.round-time` の変更・再定義 | 削除対象: `viewer.css`（17）・`mockups/style.css`（13）・`mockups/viewer-all.html`（8）・`render-all.ts`（3）・`render-all-table.ts`（9）・`render-all.browser.test.ts`（8）・`render-all-table.browser.test.ts`（13）。`.now-mark`: 6ファイル。`.pair`: `viewer.css` の1箇所（`admin.css` の `.pair`・`.pairs` は別規則で、運営ページは `viewer.css` を読み込まない。`all-screens-theme.browser.test.ts` だけが両方を同じ文書に読み込む） | 7ファイル | **`tests/support/browser-dom.ts`（`viewer.css` を読み込む全閲覧ブラウザ試験の共通補助）。`all-screens-theme.browser.test.ts` が `viewer.css`＋`admin.css` を同じ文書に読み込む点** |
| 12 | `mockups/viewer-all.html` の削除・`viewer-round.html` の追加 | `mockups/index.html`（1）・`mockups/viewer-home.html`（2）。`docs`・`scripts`・`.github`・`src`・`tests`: なし。設計書: `testing/manual-test-plan.md`（MT-001・003）・`program-structure.md` 8章（`.aide` 配下。Step12 で更新） | 2ファイル＋設計書2 | なし |
| 13 | 変更しない型・関数（不変の確認）: `RoundOverviewBuilder.build`・`buildRound`・`RoundOverview`・`ParticipantRound`・`NextMatchResult`・`ViewerSyncService`・`ParticipantSelection`・`describeNextMatch` | `RoundOverviewBuilder`: 18ファイル（37出現。運営ページ4・閲覧側の組み立て・試験）。`describeNextMatch`: `render-home.ts`（2）・`view-text.ts`（1）・`view-text.test.ts`（27）。いずれもシグネチャを変えないので変更不要 | — | なし |
| 14 | 新規ファイルの import 先の適合: `round-navigation.ts`（import なし）・`render-round.ts`・`render-round-nav.ts`（`application/viewer/`・`domain/`・`presentation/viewer/dom`・`view-text` のみ） | `eslint.config.js` 69〜97行の規則に適合。`scripts/lib/dist-check.mjs` の禁止パターン（`admin_*`・SheetJS・`admin/` を含むソース名）に当たらない（新規ファイル名・内容に `admin` を含めない） | — | **（確認項目。Phase 1 には無かった）** |

### Phase 1 で未検出だった呼び出し元（まとめ）
1. `tests/presentation/viewer/handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`tests/presentation/all-screens-theme.browser.test.ts` の `renderApp(...)` の `deps`（`RenderDeps.pinned` の必須化。型エラーになる）。
2. `tests/support/browser-dom.ts`（`viewer.css` の読み込み。CSS の削除・追加の影響を受けるが、コードの変更は不要）と、`all-screens-theme.browser.test.ts` が `viewer.css`・`admin.css` を同時に読み込む点。
3. `src/domain/query/round-overview.ts` 14行目のコメント「V-ALL」（コメントのみ。実装タスクで直す）。
4. `eslint.config.js`・`scripts/lib/dist-check.mjs` に対する新規ファイルの適合（確認項目）。
- 「変更の可能性」だった項目の確定: `routing.ts`＝変更、`next-match-finder.ts`＝変更、`next-match-result.ts`＝変更なし、`render-all-table.ts`＝削除、`all-screens-theme.browser.test.ts`＝変更必須。

## 削除する機能（ユーザー要望に基づく）
- 全ラウンド×全コートの行列表（`renderAllTable`、領域内の縦横スクロール、ラウンド列と見出し行の固定、休憩列）。
- 現在ラウンドの行への自動スクロール、手動スクロールの検知、領域のスクロール位置の記録と復元、「現在ラウンドへ移動 ↑」ボタン（`scroll-current`）、`root.dataset.view`。
- 全ラウンドを一度に見る手段（UR-034・UC-005 の旧内容）。
- 残すもの: 運営ページの表示・操作、`RoundOverviewBuilder.build`（全ラウンド。運営ページが使う）、`window.scrollTo(0, scrollY)` によるページ本体のスクロール位置の保持（`render-app.ts` 147行。ページ本体が通常に縦スクロールするようになるため、むしろ重要になる）。

## 既存要件・システム要件との矛盾確認

### ユーザー要件（user-requirements.md。全行を読んで照合）
| 既存要件 | 結果 |
|---|---|
| UR-001・002・005 | 矛盾を生む記述あり。**delta-user-requirements.md で改訂済み**（UR-001 の「全ラウンド一覧」→「表示ラウンド1つ分」、UR-002 に前後切替、UR-005 に印の対象の補足）。改訂後は矛盾なし |
| UR-034（行列表） | 本変更で廃止する対象そのもの。**delta-user-requirements.md で Won't へ移動済み**（ID を残す。UC-005・usecase-list.md・gui-design.md 5章の参照を壊さない）。改訂後は UR-001 と矛盾しない |
| UR-037・038（新規） | UR-004（参加者は閲覧のみ・選択名は端末内のみ）・UR-006（最新へ追いつく）と整合。固定表示は端末の画面内の状態で、サーバー・localStorage に書かない |
| UR-003・004・006・007・011・033・036 | 矛盾なし。名前が試合表に無いときはラウンドカードを出さない（UR-003 の表示は不変）。休憩・欠席のラウンドも移動先（UR-011・036 の表示は D-080 のバッジ（文字「休憩」「欠席」）のまま維持）。色の変数を足さない（UR-033。`aria-disabled` の薄い見た目は WCAG の無効部品の例外として、AC-029 の注記に明記） |
| UR-013・014・029（過去イベントの見返し・切替） | 矛盾なし。運営ページの全ラウンド表示を変えない（`RoundOverviewBuilder.build` を残す） |
| UR-008〜010・012・015〜028・030〜032・035 | 対象外（取込・編集・設定・保護・公開・コスト・名簿）。変更なし。UR-010（試合時刻の自動計算）は V-ROUND の開始時刻で引き続き使う |
| 1.4 成功基準 | 「自分の名前を選んで3タップ以内」「切替の反映は最大 30 秒」は初期表示・基準への追従で維持。ラウンドの前後切替は追加の操作で、基準を変えない |

### システム要件（system-requirements.md。全行を読んで照合）
| 観点 | 結果 |
|---|---|
| 1.1・2.・3.（構成・技術スタック・データ管理） | 影響なし。DB・RPC・スキーマ・パッケージを変えない。新しいブラウザ API も使わない（`<output>` と `aria-*` のみ） |
| 4.（セキュリティ） | 影響なし。新しい入力・書き込み経路は無い。表示の文字列は `textContent` で組み立て（`innerHTML` 不使用。既存方針）、`data-round`・`data-pin` はハンドラで検査して不正値を無視する（delta-design-handlers.md） |
| 5.1 パフォーマンス | 維持。`scheduleOf`（最大30ラウンド×6コート）を同期ごとの再描画で呼んでも軽い。追加の読み取りは無い（AC-027）。「切替の反映 30 秒以内」は基準を見ている人で維持 |
| 5.4・6.・7.（保守性・エラー・ログ） | 影響なし。`resolveRoundNavigation` は不正入力で `RangeError`、`settlePinnedRound` は null を返す（ログ対象の新しいエラー種は無い） |
| 8.1 ハッシュルーティング | 影響なし（`#/round` を追加、`#/all` を別名で維持） |
| 9.（外部依存） | 影響なし（パッケージの追加なし） |
- 結論: 既存要件との矛盾は残っていない（矛盾する記述は delta-user-requirements.md で改訂して解消済み）。システム要件への影響はなし。ユーザーへの対処方針の確認は不要。

## テスト対象機能

### 新規テスト対象（直接変更する機能）
| # | 機能 | 対応する AC | 試験の種類 |
|---|---|---|---|
| N1 | 現在ラウンド画面（V-ROUND）の表示（タブ名・1ラウンド分の全コート・休憩者・開始時刻・現在ラウンドの印・未開始・空状態・名前の強調・OPEN） | AC-001、12、6、9、012、017 | 単体（`buildRound`）・実ブラウザ（`renderRound`）・動作確認 |
| N2 | ラウンド切替の判断（`resolveRoundNavigation`・`settlePinnedRound`） | AC-007、8、1·3・20、013、017、024 | 単体（Node。DOM なし） |
| N3 | ラウンド切替部品（`renderRoundNav`。← 位置 →・戻る・`aria-disabled`・フォーカス） | AC-008、011、013、020、024、029 | 実ブラウザ・動作確認 |
| N4 | 自分の試合：ラウンドカード（`NextMatchFinder.scheduleOf`・`buildHome` の `roundCard`・`renderHome` のカード・休憩・欠席のラウンド・戻るボタンの名前） | AC-018〜AC-024 | 単体・実ブラウザ・動作確認 |
| N5 | 固定表示と追従（`ViewerUiState.pinned`・`show-round`・`settlePins`・`hashchange` で解除・`pick-name` で解除） | AC-010、14〜16、21、23、25、26 | 単体（`settlePins`）・実ブラウザ（`show-round`）・統合（追従。試験用 Supabase が必要で**保留**。PENDING-001）・動作確認 |
| N6 | ルーティング（`#/round`・旧 `#/all` の別名）とタブ・リンク文言 | AC-001、004 | 単体・実ブラウザ |
| N7 | 白テーマ・「今ここ」不使用・コントラスト・タップ領域（新しい画面・状態を横断走査に追加）・320px/360px で横スクロールなし | AC-009、029 | 実ブラウザ（`all-screens-theme`・`contrast`。無効ボタンは例外）・動作確認 |
| N8 | 行列表・自動スクロールの削除（どの画面にも行列表が無い、`scroll-current` が無い） | AC-003 | 実ブラウザ（不在確認）・動作確認 |

### リグレッションテスト対象（変更の影響を受ける可能性がある機能）
| # | 機能 | 対応する AC | 確認方法 |
|---|---|---|---|
| R1 | `NextMatchFinder.find`（次の試合・休憩・終了・未登録の判定）と `scheduleOf` の整合 | AC-030 | `next-match-finder.test.ts` 全件（不変条件を追加） |
| R2 | 自分の試合の既存カード（今の試合・今は休憩・今は欠席・この後の予定・名前の変更・保存失敗・試合表に名前が無い表示） | AC-022、18、030 | `render-home.browser.test.ts` の既存ケース、`viewer-home-query.test.ts` の `buildHome` 既存ケース |
| R3 | 名前の選択・変更・名簿シート（V-PICK）、再読み込み、エラー画面（V-STATE）、読み込み中、Escape | AC-030 | `render-picker`・`render-state`・`handlers.browser` の既存ケース |
| R4 | 通信状況の表示・最終更新時刻・バナー・フッター・設定エラー | AC-030 | `render-app.browser.test.ts` の既存ケース、統合（保留） |
| R5 | 運営ページ（A-PROGRESS・A-EDIT・A-EVENTS。`RoundOverviewBuilder`） | AC-028 | `tests/presentation/admin/`・`tests/domain/query/round-overview-builder.test.ts` を変更せず全件実行 |
| R6 | 白テーマ・コントラストの既存走査 | AC-029 | `contrast.test.ts`（変更なしで通る）、`all-screens-theme.browser.test.ts` の既存走査 |
| R7 | 閉覧ページのバンドル分離・import の向き | AC-027、028 | `npm run build` → `npm run check:dist`、`npm run lint`、`npm run typecheck` |
| R8 | DB・RPC・マイグレーション | AC-027 | 変更なしを `git diff --stat`（読み取り）で確認。DB試験は不要 |

## 説明対象アクター
| アクター | 説明が必要な内容 |
|---|---|
| 参加者 | 「全コート」タブが「現在ラウンド」になり、全ラウンドの表は無くなる。← → で前後に移り、「現在ラウンドに戻る」「次の試合に戻る」で基準に戻る。別のラウンドを見ている間は運営が進めても動かない。端のラウンドでは矢印が薄くなる（押しても何も起きない）。 |
| 運営者 | 操作は変わらない。参加者に「基準を見ている人だけが自動で切り替わる」ことを案内する。運用手順書・動作確認試験（MT-001・003・009・022・MT-017 手順書の「閲覧ページ（全コート）」）の文言が変わる。 |

## 更新が必要な設計書（既存の設計書本体。Step12 の doc-sync の対象）
一覧は delta-design.md「更新が必要な設計資料」の表を正とする（フェーズ1版との差: `layered-architecture.md`・`ubiquitous-language.md`・`function-spec-viewer-page.md` を追加、`program-design-index.md` を追加）。`object-design-shared-logic-domain.md` は `.aide/specs` 配下の本物を対象とし、ルート直下の同名ファイルは触らない。

## 分析時点の注意事項
- この更新版は差分設計（QA APPROVED・オーケストレータ判断反映後）を入力とした。フェーズ1で「変更の可能性」だった項目は確定した。
- 変更量の中心は閲覧ページのプレゼンテーション層（`src/presentation/viewer/`）とその試験（`tests/presentation/viewer/` の9本前後）。DB・運営ページ・インフラ層は変更しない（AC-027・028）。
- 注意点: (1) `ViewerUiState`・`RenderDeps` の形を同時に変えるため、試験の `setup`・統合試験・`all-screens-theme` の `renderApp` 呼び出しを同時に直さないと型エラーになる（タスクリストで、同じファイルを書くタスクは依存関係で直列にする）。(2) `NextMatchFinder.find` と `scheduleOf` の整合は不変条件の試験で縛る。(3) `RoundOverview`・`RoundOverviewBuilder` は運営ページと共用のため形を変えない。(4) 追加する画面にも「今ここ」を使わない・白テーマ・コントラストの既存の横断試験（`all-screens-theme.browser.test.ts`）が適用される。
- 統合試験（AC-014・015・025・026 の追従）は試験用 Supabase が必要で、pending-issues.md PENDING-001 の対象。作成・レビューまでを行い、`run_test` は保留。同じ観点を `settlePins` の単体試験と MT-027 の実機確認で補う。
- 懸念: 最後の出場ラウンドを見ているとき「今の試合」カードとラウンドカードが同じラウンドを重ねて表示する点は、表示を許容し、実機確認で違和感があれば変更WFで対応する（delta-design.md 懸念事項 #10）。未開始時の戻るボタンの名前（#9）も同様。

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612021415-ui-roster-open-propagation/
- コミットハッシュ: 60f6af1e06e88c80bf6d0a12d6decc6bd06ca4ac
- コミットメッセージ: feat: 白テーマ・全コートの行列表・名簿の自動作成・OPENの伝播を実装
- 検証結果: 関連あり（フェーズ1で git blame により確認済み。本フェーズでは再検証しない）
  - 経緯: `render-all-table.ts` は全106行がこのコミット、`handlers.ts` の自動スクロール・領域スクロール関連（62行）と `viewer.css` の `.all-*` 系（123行）もこのコミットが由来。REQ-C-003（行列表・領域内スクロール・自動スクロール）が今回廃止する対象そのもの。
