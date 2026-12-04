# 差分設計（プログラム構成）: アイコン画像・作成スクリプト・表形式の試験

> program-structure-design (aide-powers skill) の delta モード（既存 program-structure.md を読み、変更要求と影響分析から影響範囲を特定し、before→after で記述。影響範囲外のファイル配置・import ルールは変えない）を実行者が代行した。既存 program-structure.md は変更しない（Step12 で反映）。ユーザー合意はユーザー委任によりAIが承認として記録する（R-2。自己申告）。
> 読んだ既存設計書（program-structure.md・695行）: 0章・1章（ツリー）のうち 1〜60行・110〜260行、2章、3.5（370〜405行）、4章・5章（400〜500行）、6章・7章・8章・9章（500〜595行）、10章・11章・12章・13章と設計同期（594〜695行）。60〜110行（ツリーの domain・infrastructure の中）と 3.1〜3.4（260〜370行）は、変更が無い層のため読んでいない。

## 影響範囲の特定
| 区分 | 内容 |
|---|---|
| 新規ファイル | `public/icons/`（PNG 6枚）、`scripts/make-icons.mjs`、`scripts/lib/icon-design.mjs`・`icon-design.d.mts`、`tests/scripts/icon-design.test.ts`・`make-icons.test.ts`・`icon-assets.test.ts`、`tests/support/png-decoder.ts`・`png-decoder.test.ts` |
| 変更ファイル | `index.html`・`admin/index.html`（`<head>` の `<link>`）、`package.json`（`scripts.make:icons`）、`scripts/check-dist.mjs`・`scripts/lib/dist-check.mjs`・`dist-check.d.mts`、`src/presentation/viewer/render-round.ts`・`view-text.ts`、`src/presentation/styles/viewer.css`、`mockups/viewer-round.html`・`style.css`、`tests/scripts/check-dist.test.ts`・`dist-check.test.ts`、`tests/presentation/viewer/render-round.browser.test.ts`・`view-text.test.ts` |
| 変更なし | `vite.config.ts`（`public/` は Vite が `dist/` の直下へ写す。HTML の `/icons/...` に `base` が付く）、`.github/workflows/deploy.yml`、`eslint.config.js`、import ルール（5章） |

## 変更1: 1章 フォルダ構成ツリー
### before（該当部分）
```
├── index.html                         閲覧ページのエントリ（main.ts を読み込む）
├── admin/
│   └── index.html                     運営ページのエントリ（HTMLのみ。コードは置かない）
...
├── scripts/
│   ├── check-dist.mjs                 配信物の検査（禁止パターン検索・閲覧ページのバンドル分離）
│   ├── smoke-prod-rpc.mjs             ...
│   ├── run-db-tests.mjs               ...
│   ├── verify-db-concurrency.mjs      ...
│   └── lib/                           上記の共通部品（tap-parser・redact-connection・tls-option・dist-check〔+ `.d.mts` 型宣言〕。...）
```
### after
```
├── index.html                         閲覧ページのエントリ（main.ts を読み込む。<head> にアイコンの <link>。変更WF 202612041629）
├── admin/
│   └── index.html                     運営ページのエントリ（HTMLのみ。<head> にアイコンの <link>）
├── public/                            Vite が dist/ の直下へそのまま写す静的ファイル（変更WF 202612041629 で新設）
│   └── icons/                         アプリのアイコン（PNG のみ。make:icons で作ってコミットする）
│       ├── viewer-32.png  viewer-180.png  viewer-192.png     閲覧用（ピックルボールの絵・青の地）
│       └── admin-32.png   admin-180.png   admin-192.png      運営用（「運」の字・濃い紺の地）
...
├── scripts/
│   ├── check-dist.mjs                 配信物の検査（禁止パターン検索・閲覧ページのバンドル分離・アイコンの参照先と容量）
│   ├── make-icons.mjs                 アイコン画像（PNG）を作る（`npm run make:icons`。実ブラウザで描く。ビルド・CI では実行しない）
│   ├── smoke-prod-rpc.mjs / run-db-tests.mjs / verify-db-concurrency.mjs  （変更なし）
│   └── lib/                           共通部品（tap-parser・redact-connection・tls-option・dist-check〔+ `.d.mts`〕・icon-design〔+ `.d.mts`〕）
```
- `tests/` の追加（6章の構成に従う）: `tests/scripts/icon-design.test.ts`・`make-icons.test.ts`・`icon-assets.test.ts`、`tests/support/png-decoder.ts`（＋ `png-decoder.test.ts`。`load-sheetjs-for-node.test.ts` と同じ前例）。
### 変更理由
アイコンの置き場（`public/`）と作り方（`scripts/`）を、既存の構成の規則（静的ファイルは Vite の `public/`、スクリプトは `scripts/`、純粋な部品は `scripts/lib/`）に合わせるため。

## 変更2: 2章 各フォルダの役割
### before
`scripts/` の行: 「CIから呼ぶ検査スクリプトと、試験用DBの試験・確認スクリプト。…本番の動作確認スクリプト（`smoke-prod-rpc.mjs`…）を追加」。`public/` の行はなし。
### after
- `public/` の行を追加: 「Vite が `dist/` の直下へそのまま写す静的ファイル。現在は `icons/`（アプリのアイコン PNG 6枚）だけ。実行コードは置かない。ビルドの入力ではなく、マニフェストにも載らない（閲覧ページのチャンクは増えない）」。対応する設計書: gui-design.md 4.10。
- `scripts/` の行に追記: 「開発者が手元で実行するアイコンの作成スクリプト（`make-icons.mjs`。実ブラウザ〔Google Chrome〕と Windows のフォントを使う。CI では実行しない）を追加。変更WF 202612041629」。
### 変更理由
新しいフォルダと新しい種類のスクリプトを役割表に載せるため。

## 変更3: 3.5 presentation の表（render-round.ts の行）
### before
`viewer/render-round.ts` の役割: 「V-ROUND（ラウンド1つ分の全コート・休憩者・現在ラウンドの印・未開始の表示）。…名前・OPEN の表示部品をここへ移した」
### after
役割の文末に「コート一覧は表（`<table>`。1コート1行・6列・1マス1名前。変更WF 202612041629）」を追記。関数名・件数（`renderRound`）は変わらない。
### 変更理由
表形式化を役割欄に反映するため。関数の件数は 18/20 のまま。

## 変更4: 4章 ファイル命名規則（1行追加）
### after
| 対象 | 規則 | 例 |
|---|---|---|
| アプリのアイコン画像 | `public/icons/` に、小文字の `{用途}-{一辺のピクセル}.png`（用途は `viewer`・`admin`） | `viewer-180.png`・`admin-32.png` |
### 変更理由
HTML・検査・試験が同じ名前の規則（`iconFileName`）から名前を作れるようにするため。

## 変更5: 6章 テストコードのディレクトリ構成
### before
`tests/` の構成と、対応・例外・種別の規則。例外は contrast.test.ts と「今ここ」の走査試験の2つ。
### after
- `tests/scripts/` に `icon-design.test.ts`（`scripts/lib/icon-design.mjs` に1対1）・`make-icons.test.ts`（`scripts/make-icons.mjs` に1対1。`--dry-run` で計画だけを確かめる。実ブラウザでの生成は実行タスクで確認）を追加。単体（`*.test.ts`・Node）。
- 「例外」の行に追加: `tests/scripts/icon-assets.test.ts`（対応する `src/`・`scripts/` のファイルは無い。コミット済みの `public/icons/*.png` の寸法・色・容量・絵の大きさと、`index.html`・`admin/index.html` のアイコンの `<link>` を検査する、生成物の検査。単体〔Node〕）。
- `tests/support/png-decoder.ts`（実クラス・実関数。PNG を画素に読む。ダミーではない）と `png-decoder.test.ts`。
- `tests/presentation/viewer/render-round.browser.test.ts`・`view-text.test.ts`・`tests/scripts/check-dist.test.ts`・`dist-check.test.ts` は既存のファイルを書き換える（新しいファイルは増えない）。
### 変更理由
新しいスクリプトと生成物に試験を付けるため。生成物（PNG）の試験は、対応するソースファイルが無いため例外として明記する。

## 変更6: 7.1 設定ファイル
### before
`package.json`: 「スクリプト（`dev`・`build`＝`tsc && vite build`・`preview`・`typecheck`・`lint`・`test`・`test:browser`・`test:integration`・`test:db`・`check:dist`）」。`vite.config.ts` の行。
### after
- `package.json` のスクリプトに `make:icons`（`node scripts/make-icons.mjs`）を追加。`build` には含めない。依存パッケージは増やさない（Playwright は既存の devDependency）。
- `vite.config.ts`: 変更なし。`public/` の既定の扱い（`dist/` の直下へ写す。HTML 内の `/icons/...` に `base` を付ける）を使う。
### 変更理由
アイコンを作り直す手順をコマンド1つにするため。ビルド・CI に作成を含めない（フォント・Chrome への依存を公開手順に持ち込まない）。

## 変更7: 8章 モック専用フォルダ配置規約・9章 ビルド・公開
### 8章
- before: 閲覧4画面のモックは `viewer-home`・`viewer-round`・`viewer-name-picker`・`viewer-state`（14ファイル）。
- after: 同じ。`viewer-round.html`・`style.css` の内容を表形式に更新する（ファイル数は14のまま。規約・場所・命名は変更なし）。
### 9章（`scripts/check-dist.mjs` の行）
- before: 「(1) `dist/` に禁止パターン…があれば失敗。(2) `build.manifest` を読み、`index.html` からの静的 import の閉包に SheetJS・qrcode のチャンクがあれば失敗」。
- after: 「(3) `dist/index.html`・`dist/admin/index.html` の `<link rel="icon">`・`<link rel="apple-touch-icon">` について、参照先の URL が `base`（`/pickle_league_manager/`）で始まり、`dist/` にそのファイルがあり、1枚50KB以下・合計200KB以下であることを確かめる（タブ用・ホーム画面用が各ページに1つ以上あることも）。違反があれば失敗」。ジョブ `verify` の手順（7）の説明は変えない。
### 変更理由
参照先なしで公開する事故（404）を公開前に止めるため（AC-011）。

## 変更なし（確認）
- 5章 import ルール: 新しい `src/` のファイルは無い。`scripts/` は `src/` から参照されない（5.3 の「すべての `src/**` は `scripts/**` を import しない」を維持）。テストが `scripts/lib/*.mjs` を import するのは、既存の `tests/scripts/dist-check.test.ts` と同じ（`tests/**` は対象を import してよい）。
- 10章（supabase）・11章（網羅確認）: 11.1 の viewer-page の関数部分は 18関数・10ファイルのまま（`render-round.ts` の中の変更）。クラス・関数の配置漏れはない（新しい src の関数は無い。scripts の関数は関数仕様書の対象外。check-dist と同じ扱い）。
- eslint.config.js: `scripts/*.mjs` は `eslint .` の対象（既存。`smoke-prod-rpc.mjs` と同じ）。新しい `make-icons.mjs`・`icon-design.mjs` も `npm run lint` を通す。`public/` は PNG だけで対象外。

## 整合性確認
- object-design との整合: 新しいクラスは無い。関数部分（`renderRound`）は delta-object-design.md のとおり。
- layered-architecture.md の依存ルールとの整合: 層・依存方向は変わらない（delta-ddd-modeling.md）。
