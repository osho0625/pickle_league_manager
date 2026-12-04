# 影響範囲分析（更新版）

> 変更WF 202612041629-icons-round-table（アイコンの追加・現在ラウンド画面の表形式化）。フェーズ1の軽量版を、フェーズ2 Step6 で差分設計（QA APPROVED 済み）の内容を踏まえて再精査した更新版。`change-impact-reviewer-prompt.md` の手順（ステップ0〜6）を、サブエージェントを起動できないため実行者が代行した（R-3。自己申告）。フェーズ1版からの変更点は末尾「フェーズ1からの変更点」に列挙した。

## 変更種別
両方（追加: 2ページのアイコン〔favicon・ホーム画面用〕とその作成手順・配信物検査／変更: 現在ラウンド画面〔V-ROUND〕のコート一覧の描画と表示文言「対」→「vs」）

## アクター視点の影響

### 影響を受けるユースケース
- UC-005: 現在ラウンドの組み合わせと試合時刻を確認し、前後のラウンドも見たい — コート一覧が文章形式から表形式（1コート1行・6列・1マス1名前）に変わる。「対」が「vs」。省略された名前の全文確認手段（`title`・DOM の全文）が加わる（REQ-C-004・005）
- UC-006: 現在進行中のラウンドを把握したい — 現在ラウンドの印（▶・背景色・左の太い実線・`aria-current`）は変えない。表の中でも保たれる（AC-021）
- UC-004: 自分の名前が試合表に無いとき欠席または未登録だと分かりたい — V-ROUND の自分の名前の強調（`data-self`）を表のマスの中で維持する（AC-020）
- UC-010: QRコードを読み取って閲覧ページを開きたい — ホーム画面に追加したときのアイコンが付く（REQ-C-002。画面の操作は変わらない）
- UC-011: 運営PINでログインして運営操作を有効にしたい — 運営ページを開いたときのタブのアイコン・ホーム画面のアイコンが付く（REQ-C-001）
- UC-001: 自分の名前を選んで次の試合を確認したい — V-HOME は変えない（AC-029）。確認のみ（影響なし）

### 影響を受けるアクター
- 参加者 — 現在ラウンド画面で、名前を1マス1人の表から探せる。長い名前は最大2行で省略されうる（マウスなら吹き出しで全文。タッチ・キーボードでは出ない制約。AC-027）。閲覧ページをホーム画面に追加するとピックルボールの絵のアイコンが付く
- 運営者 — 運営ページのタブ・ホーム画面に「運」のアイコンが付き、閲覧用と見分けられる。運営画面の表示と操作はアイコン以外変わらない（AC-030）。アイコンを作り直す人（開発者）は `npm run make:icons` を Windows で実行する

### 関連する既存要件
- UR-001（表示ラウンド1つ分の全コート）・UR-005（現在ラウンドの印）・UR-033（白テーマ・コントラスト）・UR-024（静的公開）・UR-022（秘密情報を公開物に含めない）・UR-026（追加費用なし）。UR-001 は表の記述を足して改訂する。UR-039（アプリのアイコン）・UR-040（省略した名前の全文確認）を新規に追加する（delta-user-requirements.md）

## プログラム構成視点の影響

### 変更対象ファイル
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| src/presentation/viewer/render-round.ts | 変更 | `<ul>/<li>` → `<table>`。`pairNode`・`NAME_SEPARATOR` を廃止し、`entryOf`・`nameCell`・`vsCell`・`courtHead`・`courtTable` を新設、`courtRow` を `<tr>` に。`renderRound` の公開シグネチャ・休憩者行・見出し・切替部品・空状態は不変 |
| src/presentation/viewer/view-text.ts | 変更 | `vsText` を「vs」に。表の題・列見出しの文言6キーを追加 |
| src/presentation/styles/viewer.css | 変更 | `.round-courts`・`.round-court`・`.round-pairs`・`.pair`・`.vs` を削除し、`.round-table` 系を追加。色の直書きを足さない（contrast.test.ts の制約） |
| index.html・admin/index.html | 変更 | `<head>` にアイコンの `<link>` 3本（Vite が base を付ける。最小プロジェクトで実測確認済み） |
| package.json | 変更 | `scripts.make:icons` を追加（依存は増やさない） |
| scripts/lib/dist-check.mjs・dist-check.d.mts | 変更 | `checkIconLinks`・`DIST_BASE`・`ICON_MAX_BYTES`・`ICON_TOTAL_MAX_BYTES` の追加 |
| scripts/check-dist.mjs | 変更 | `checkIconLinks` の呼び出しと成功時の文言 |
| tests/presentation/viewer/render-round.browser.test.ts | 変更 | 表の構造・文言・属性・幅・OPEN・省略・コントラストの試験へ更新（`drawLikeApp` を追加） |
| tests/presentation/viewer/**render-app.browser.test.ts** | 変更（★フェーズ1で未検出） | 行89 `expect(root.querySelector('table')).toBeNull()` が表形式化で失敗する。`table.round-table` が1つ・`table.all-table` が無い、に更新。`renderApp` 経由の行の高さの試験を1件追加 |
| tests/presentation/viewer/view-text.test.ts | 変更 | `vsText` の期待値を `'vs'` に。新キーの試験を追加 |
| tests/scripts/dist-check.test.ts・check-dist.test.ts | 変更 | `checkIconLinks` の単体試験。疑似 dist にアイコンの参照とファイルを持たせ、異常系5件を追加 |
| mockups/viewer-round.html・mockups/style.css | 変更（確定） | 表形式を反映（使用箇所を確認。フェーズ1では「可能性」） |
| 設計書 | 変更（Step12 で反映） | user-requirements.md・system-requirements.md・dev-environment.md・gui-design.md・function-spec-viewer-page.md・program-structure.md・ubiquitous-language.md・doc-index.md・usecases（UC-005 ほか）。変更先の一覧は delta-design.md「更新が必要な設計資料」 |

### 新規追加（確定）
| ファイル | 追加概要 |
|---|---|
| scripts/lib/icon-design.mjs・icon-design.d.mts | 色・図形・フォントの定義と `iconFileName`・`contrastRatio`・`buildIconHtml` |
| scripts/make-icons.mjs | 実ブラウザでアイコンを描いて PNG にする（`--out`・`--preview`・`--dry-run`）。Playwright は動的 import |
| public/icons/{viewer,admin}-{32,180,192}.png | アイコン画像6枚（1枚50KB以下・合計200KB以下） |
| tests/scripts/icon-design.test.ts・make-icons.test.ts・icon-assets.test.ts | アイコンの定義・スクリプト・生成物の試験 |
| tests/support/png-decoder.ts・png-decoder.test.ts | 生成物の画素を Node で検査するための PNG の読み取り |
| testing/baseline-manifest.json・testing/build-check-evidence.md・testing/evidence/ | AC-012 のビルド比較と目視確認のエビデンス（変更WFの testing/ 配下） |

### 依存関係（変更対象を参照しているファイル）
| ファイル | 依存内容 | 影響の可能性 |
|---|---|---|
| src/presentation/viewer/render-app.ts | `renderRound` を import（行10）して `bodyOf`（行97）で使う。シグネチャ不変 | 低（変更不要） |
| src/presentation/viewer/render-home.ts | `.court-badge`（行44）を使う。viewer.css の `.court-badge` は変えない（表の中だけ上書き） | 低（V-HOME は不変。AC-029） |
| src/presentation/viewer/render-round-nav.ts | 変更しない | 低 |
| src/presentation/styles/admin.css | `.pair`・`.vs`・`.court-badge` を自前で持つ。`viewer.css` を読み込まない | 低 |
| tests/presentation/styles/contrast.test.ts | ★`viewer.css` の色の直書きが `rgb(17 24 39 / 55%)` の1つだけであることを検査（コメント内の16進も数える）。`declarationsOf` は `.now-banner` 等の規則を行頭のセレクタで探す | 中（追加する規則・コメントに色の直書きを書かない。削除する規則に該当セレクタは無い） |
| tests/presentation/all-screens-theme.browser.test.ts | `index.html`・`admin/index.html` を `?raw` で読み `color-scheme` の meta だけ検査。V-ROUND の全要素の属性・文字に「今ここ」が無いこと、旧ダーク色の残りが無いことを走査 | 低（表でも通る見込み。実装タスクで実行） |
| tests/presentation/viewer/render-home.browser.test.ts | `.court-badge` を検査（V-HOME） | 低 |
| .github/workflows/deploy.yml | `npm run check:dist`（行66）・`npm run test:browser`（行94）・`lint`・`typecheck`・`test`・`build` を実行。`make:icons` は実行しない | 中（check:dist が公開前にアイコンの参照・実在を必須にする。PNG のコミットが先に必要。ubuntu の Chrome で幅の試験が落ちる可能性：懸念事項 #1） |
| vite.config.ts | `base`・`input`。`public/` は既定。変更不要（実測で base 付与・複写を確認） | 低 |
| eslint.config.js・tsconfig.json | `scripts/**`・`tests/**` が `npm run lint`・`tsc` の対象（`include: src・tests`）。新しい `.mjs` を import する試験には `.d.mts` が必要 | 中（実装タスクで lint・typecheck を通す） |
| .gitignore | PNG・`public/` は無視されない（確認済み）。`.aide/tmp/` は無視される | 低 |
| docs/operations-checklist.md・README.md | 画面文言（全コート・現在ラウンド・V-ROUND）・アイコン・`public/` への言及なし（検索で確認） | 低 |
| vitest.config.ts | `tests/**/*.test.ts` が unit、`*.browser.test.ts` が browser に入る。変更不要 | 低 |

## シグネチャ変更追跡結果（Iron Law。スコープ内外を問わず全呼び出し元）

delta-design.md（メイン＋分割3本）と設計系共通スキルの差分を走査し、公開の形・CSS クラス・HTML・スクリプトの動作が変わるものを `src`・`tests`・`scripts`・`mockups`・`.github`・`docs`・設計書で Grep した（結果は testing/evidence/grep2.txt・grep4.txt ほか。「grep」の実行記録は本ファイルとレポートに要点を記載）。★はフェーズ1の依存関係テーブルに無かったもの。

| # | 変更されたシグネチャ・形 | 全呼び出し元・使用箇所 |
|---|---|---|
| 1 | `renderRound(view, selected): HTMLElement`（**不変**） | `render-app.ts:10,97`、`render-round.browser.test.ts:9,46` |
| 2 | `render-round.ts` の非公開 `pairNode`・`NAME_SEPARATOR` の削除、`courtRow` の戻り `<li>`→`<tr>`、新規の非公開5関数 | `render-round.ts` の中のみ（`restRow` は `nameList`・`nameNode` を使い続ける） |
| 3 | CSS クラス `.round-courts`・`.round-court`（li）・`.round-pairs`・`.pair`・`.vs` の廃止 | `viewer.css:113-140,246-255`、`render-round.ts:55-56,107`、`render-round.browser.test.ts:50,51,67,82,83,93,165,252`、★`mockups/style.css:30,54-59`、★`mockups/viewer-round.html`（4か所×約3行）。`admin.css:258,261,285,288`・`render-progress.browser.test.ts:143` は別ファイルの自前の規則で影響なし |
| 4 | `VIEWER_MESSAGES.vsText` の値 `'対'`→`'vs'`、キー6つの追加（`roundTableCaption`・`colCourt`・`colPair1First`・`colPair1Second`・`colPair2First`・`colPair2Second`） | `render-round.ts:55`、`view-text.test.ts:69`。V-HOME・運営は使わない（「対」の検索で確認）。`ViewerMessages` 型は導出のため、文言を差し替える試験（`describeNextMatch` ほか）に影響なし |
| 5 | V-ROUND の DOM に `<table>` が現れる（旧: 行列表の廃止後は無し） | ★`render-app.browser.test.ts:89`（`expect(root.querySelector('table')).toBeNull()`。**既存の試験が失敗する**）。ほかに `'table'` を要素として検査する試験は無い（運営の取込の試験は無関係） |
| 6 | `.court-badge`（V-HOME と共有）は**変更しない**。表の中だけ `.round-table .court-badge` | `render-home.ts:44`、`render-home.browser.test.ts:75,304,316`、admin の `render-progress.ts:36`・`render-edit.ts:53`（admin.css の別規則） |
| 7 | ★`viewer.css` の色の直書きの制約 | `contrast.test.ts` の `literalColors_viewer_onlyAllowedOnesRemain`（`rgb(17 24 39 / 55%)` の1つだけ） |
| 8 | `dist-check.mjs` の公開追加（`checkIconLinks`・`DIST_BASE`・`ICON_MAX_BYTES`・`ICON_TOTAL_MAX_BYTES`）。既存の公開は不変 | `check-dist.mjs`、`dist-check.test.ts`、`check-dist.test.ts`（スクリプトを実行） |
| 9 | `check-dist.mjs` の動作変更（アイコンの検査の追加。アイコンを持たない dist は失敗する） | `deploy.yml:66`、`check-dist.test.ts`（疑似 dist の HTML は `<html></html>`。フェーズ1の懸念(3)。成功の試験が失敗するため疑似 dist の既定を更新）、`program-structure.md` 9章 |
| 10 | `index.html`・`admin/index.html` の `<head>` | `all-screens-theme.browser.test.ts`（`?raw`）、`vite.config.ts`（`input`）、★`icon-assets.test.ts`（新規）、`check-dist.mjs`（ビルド後の HTML） |
| 11 | `package.json` の `scripts.make:icons`（追加のみ） | `deploy.yml` は使わない。`dev-environment.md` 9章・`program-structure.md` 7.1 に記載 |
| 12 | ★`npm test`（CI の `verify`）の単体試験の増加 | `icon-design.test.ts`・`make-icons.test.ts`（`--dry-run` のみ）・`icon-assets.test.ts`・`png-decoder.test.ts`。Chrome・Windows のフォントに依存しない |
| 13 | ★`mockups/` の表形式化 | `mockups/index.html`（リンク）、`program-structure.md` 8章 |

- フェーズ1で未検出だったもの（明示）: ①`render-app.browser.test.ts:89`（既存の試験の失敗）、②`contrast.test.ts` の色の直書きの検査、③`mockups/` の使用箇所の確定、④CI の `verify` に新しい単体試験が入ること・`lint`・`typecheck` の対象が増えること、⑤`.d.mts` が必要なこと、⑥`browser-test` ジョブ（ubuntu）でフォント幅により OPEN の収まりの試験が落ちる可能性、⑦`main.viewer-main` の余白を再現しない描画先では幅の試験が実画面と合わないこと（`drawLikeApp` で対応）。
- 運営ページ・DB・RPC・application 層・domain 層・`RoundView`・環境変数は変更なし（検索で確認）。

## 既存要件・システム要件との矛盾確認
- user-requirements.md（134行・全行読んだ）: UR-001 は表の記述を足すだけで矛盾なし。UR-005（「今ここ」不使用）・UR-011・036（休憩者・欠席）・UR-033（コントラスト）・UR-034（廃止）・UR-037・038は維持。**矛盾なし**。
- system-requirements.md（182行・全行読んだ）: アイコン画像の容量・作り方・Playwright の用途を 2.2・5.1・8.1・9.1 に追記する（delta-system-requirements.md）。UR-022・UR-026・UR-024 とも矛盾しない。**矛盾なし**。ユーザーに確認を要する矛盾は検出されなかった。

## テスト対象機能

| 区分 | 機能 | 内容 |
|---|---|---|
| 新規テスト | 現在ラウンドのコート一覧の表（REQ-C-004） | 構造・6マス・vs・試合なしの行・OPEN の収まり・320/360px・行の高さ・コントラスト・16px・アクセシビリティ（AC-014〜023） |
| 新規テスト | 省略した名前の全文確認（REQ-C-005） | 20文字×4の行・DOM の全文・`title`（AC-024〜026）。吹き出しの表示は手動 |
| 新規テスト | アプリのアイコン（REQ-C-001・002） | 画像の寸法・色・絵の大きさ・容量・コントラスト・2つの地色の違い・HTML の `<link>`（AC-001〜003・005〜008・013）。実機のホーム画面は手動（ユーザー実施。AC-004・009） |
| 新規テスト | アイコンの作成と配信検査（REQ-C-003） | `icon-design`・`make-icons --dry-run`・`checkIconLinks`・`check-dist` の疑似 dist（AC-010〜013）。実ビルドで dist の参照・実在・manifest（D-017） |
| リグレッション | V-ROUND の既存機能 | 見出し・現在ラウンドの印・未開始・切替・戻る・休憩者・空状態・自分の名前の強調（AC-017・020・021・031。`render-round`・`render-round-nav`・`render-app`・`handlers` の試験） |
| リグレッション | V-HOME・V-PICK・V-STATE・フッター・ヘッダー | `render-home`・`render-picker`・`render-state`・`render-app`（AC-029） |
| リグレッション | 運営ページの全画面 | `all-screens-theme`・admin の描画試験（AC-030）。`<head>` 以外は不変 |
| リグレッション | 色・白テーマ | `contrast.test.ts`・`all-screens-theme.browser.test.ts` |
| リグレッション | 配信物の検査 | 既存の禁止パターン・バンドル分離の試験（`dist-check.test.ts`・`check-dist.test.ts`） |
| リグレッション（対象外） | DB・RPC・統合試験・pgTAP | 変更なし（PENDING-001 のローカル Supabase 待ちの試験は、本変更で再実施しない） |

## 説明対象アクター
- 参加者: 現在ラウンドの表の見方（1コート1行・名前が長いと省略される・マウスで全文）、ホーム画面に追加したときのアイコン。操作フローは変わらない。
- 運営者: 運営ページのアイコン（「運」）。運営の画面の操作は変わらない。
- 開発者: アイコンの作り直し（`npm run make:icons`。Windows と Chrome が必要）と、`check:dist` が参照・実在・容量を検査すること。

## フェーズ1からの変更点
- 依存関係テーブルに ★ 7項目を追加（`render-app.browser.test.ts:89`・`contrast.test.ts` の色の検査・`mockups` の確定・CI の unit/lint/typecheck の増加・`.d.mts`・ubuntu のフォント幅・`viewer-main` の余白）。
- 変更対象ファイルを確定（`render-app.browser.test.ts`・`mockups`）、新規ファイルを確定（SVG なし・PNG 6枚・`png-decoder`・`make-icons.test.ts`・`icon-assets.test.ts`）。
- アイコンの作り方を確定（PNG のみ・Playwright・Windows のフォントの「運」。approach.md に注記）。
- 影響が「要確認」だったもの（`vite.config.ts` の `base` 付与・`package.json`・`render-app/home/handlers` の試験）を確認した（base 付与は最小プロジェクトで実測。handlers・render-home は `.court-badge` 以外に表の構造を検査していない）。
- 影響範囲の拡大・縮小: 縮小なし。拡大は上の ★（いずれも試験・モック・CI。画面の挙動の影響は増えない）。

## 分析時点の注意事項
- 読んだ範囲（最終行まで全行）: render-round.ts（110）・view-text.ts（231）・viewer.css（373）・base.css（210）・dom.ts（64）・index.html（14）・admin/index.html（15）・dist-check.mjs（114）・dist-check.d.mts（38）・check-dist.mjs（58）・vite.config.ts（25）・package.json（40）・eslint.config.js・vitest.config.ts・tsconfig.json・render-round.browser.test.ts（267）・view-text.test.ts（294）・check-dist.test.ts（72）・dist-check.test.ts（123）・render-app.browser.test.ts（312）・all-screens-theme.browser.test.ts・contrast.test.ts（285）・browser-dom.ts・user-requirements.md（134）・system-requirements.md（182）・function-spec-viewer-page.md（158）・doc-index.md・mockups/viewer-round.html。
- 行範囲で読んだ（全行ではない）: gui-design.md（777行のうち 1〜226・618〜777。2.4〜2.14・3章の227〜617行は運営画面・遷移で本変更に触れないため未読）、program-structure.md（695行のうち 1〜60・110〜260・370〜695。60〜110 の domain・infrastructure のツリーと 260〜370 の 3.1〜3.4 は変更のない層のため未読）、dev-environment.md（148行のうち 1〜102。10章は未読）、ubiquitous-language.md（131行のうち 1〜72）、mockups/style.css（Grep の行のみ）。layered-architecture.md・object-design-*.md・infra-interface-design.md は、application・domain・DB に変更がないため読んでいない。tests/presentation/viewer の render-home・render-round-nav・handlers の試験は、`table`・`.court-badge`・`round-court`・`対`・`querySelector` の検索で確認し、全文は読んでいない。
- 実測: Chrome（Windows）での列幅・OPEN の幅（testing/evidence/measure-open*.json）、Vite の base 付与（testing/evidence/vite-icon-check-result.txt）。

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612041255-viewer-round-navigation
- コミットハッシュ: 4c9682f8f9d9088dcb335ee3313c36033acc1591
- コミットメッセージ1行目: feat: 閲覧ページに現在ラウンド画面とラウンド前後切替を追加
- 検証結果: 関連あり（フェーズ1の記載のとおり。`render-round.ts` 全110行が `4c9682f` の追加で、viewer.css の `.round-court` 系の規則も同コミットの追加。Docs: フッターあり）。アイコン（REQ-C-001〜003）は `index.html`・`admin/index.html` の変更で、Docs: フッターなし。変更なし（フェーズ1から変更しない）
