# 差分設計書: アプリのアイコンの追加・現在ラウンドのコート一覧の表形式化

> 変更WF 202612041629-icons-round-table。対象: pickleball-match-viewer の閲覧ページ・運営ページの `<head>`、`public/icons/`、`scripts/`、`src/presentation/viewer/`（`render-round.ts`・`view-text.ts`）、`src/presentation/styles/viewer.css`、`mockups/`、`tests/`。
> 作成: `change-delta-designer-prompt.md`（mode: phase4）の手順を、サブエージェントを起動できないためフェーズスキル実行者が代行した（R-3。自己申告）。設計系共通スキル（user-requirements-definition・system-requirements-definition・gui-design・object-design・ddd-modeling・program-structure-design。いずれも mode: delta）の差分設計結果は `delta-user-requirements.md`・`delta-system-requirements.md`・`delta-gui-design.md`・`delta-object-design.md`・`delta-ddd-modeling.md`・`delta-program-structure.md` に作成済みで、本書の分割ファイルはそれと整合させた。
> 構成: **分割構成**（本書＝索引＋設計方針＋インターフェース影響サマリ＋更新が必要な設計資料、分割ファイル3本）。実装コードは書かない。既存設計書と `src/` は変更しない。
> オーケストレータの判断（ユーザー委任）: アイコンは PNG のみ。Playwright（既存 devDependency・`channel: 'chrome'`）で、HTML/CSS の図形と Windows のシステムフォント（Yu Gothic UI → Meiryo）を描いてスクリーンショットにする。「運」はフォントの文字として描く。ボールは円と穴の図形で描く。外部の素材・サービスは使わない。生成スクリプトは `scripts/`、PNG はコミット（ビルドでは作らない）。画像は 32px・180px・192px。

## 設計方針

### 目的と範囲
(1) 閲覧ページ・運営ページに、ブラウザのタブ用とスマホのホーム画面用のアイコンを設定する（REQ-C-001〜003）。(2) 現在ラウンド画面（V-ROUND）のコートごとの組み合わせを、1コート1行・6列・1マス1名前の表にする（REQ-C-004）。長い名前は最大2行で省略し、全文は DOM と `title` で確認できるようにする（REQ-C-005）。DB・RPC・application 層・domain 層・V-HOME・運営ページの画面（アイコンの `<link>` を除く）は変えない（REQ-C-006）。

### 設計判断（AI判断。ユーザーの委任指示「私の判断で最後まで進めてよい」により安全側で決めた）
| # | 判断 | 理由 |
|---|---|---|
| D-T1 | コート一覧は `<table>` にする。1コート＝1つの `<tr>`、列は 6（コート・名前・名前・vs・名前・名前）。コートは行見出し `<th scope="row">`、列見出しと題は視覚的に隠す | 表の意味を支援技術に伝える最も素直な方法（AC-023）。ARIA の属性を重ねるより保守しやすい |
| D-T2 | `table-layout: fixed`。コート列 30px・vs列 22px・名前の4列は残りを等分。表は左右に 6px ずつ広げる | 320px で名前の内側 54px（16px の文字3つ）、OPEN（枠込み 48〜53px）が収まるように、実測で決めた（delta-gui-design.md の列幅の配分） |
| D-T3 | 名前は 16px・最大2行・「…」。省略は CSS（`-webkit-line-clamp: 2`）。DOM のテキストは全文のまま | 行の高さをそろえる（AC-024）。全文が DOM に残るので画面読み上げ・コピーに使える（AC-025） |
| D-T4 | OPEN 以外の名前のマス `<td>` に `title`＝全文を付ける。OPEN には付けない | AC-026。OPEN は省略されない |
| D-T5 | タッチ・キーボードで `title` が出ない制約は設計書に記録し、別の手段は足さない。AC-026 の確認は、自動試験で属性の値を、動作確認試験書の手動項目で吹き出しの表示を確かめる | AC-027。Tab の停止位置が最大約24増える・誤操作が増えるため（YAGNI） |
| D-T6 | OPEN の枠は既存の `.open`（3px の破線・`--warn`・`--warn-surface`）をそのまま使い、表の中ではマスの左右の余白を0にして収める。マスは `overflow: hidden` | 色を足さず（UR-033）、枠が収まらない環境でもページが横にずれない（AC-018） |
| D-T7 | 「対」→「vs」は `VIEWER_MESSAGES.vsText` の値の変更だけ。表の題・列見出しの文言は同じ場所に集約 | 文言を一か所に集約する既存の方針 |
| D-T8 | `.court-badge` は V-HOME と共有のため変えず、表の中だけ `.round-table .court-badge` で 28px にする | V-HOME の見た目を変えない（AC-029） |
| D-I1〜D-I8 | アイコンの形式・作り方・配置・安全策 | [delta-design-icons.md](./delta-design-icons.md) の「設計判断」 |
| D-C1 | `check:dist` に、アイコンの `<link>` の base 付き参照・実在・容量の検査を足す。`dist-check.mjs` は `icon-design.mjs` に依存させない | 参照先なしの公開を機械で止める（AC-011・013） |
| D-C2 | `viewer.css` に色の直書きを足さない（コメントにも16進を書かない）。`rgb(17 24 39 / 55%)` 以外は `var(--…)` | `contrast.test.ts` が viewer.css の色の直書きを検査している（Phase 1 で未検出の依存） |
| D-N | 変えないもの: DB・マイグレーション・RPC・application 層・domain 層・`RoundView`・`render-app.ts`・`render-home.ts`・`render-round-nav.ts`・運営ページの描画コードと CSS | AC-028〜031 |

### Phase 1 の懸念への対応
| 懸念 | 設計での扱い |
|---|---|
| (1) 幅320px で OPEN の太い破線の枠が列に収まるか | 列幅の配分を決めた（コート30・vs22・名前は等分。表を左右6px広げる。320px で名前の内側54px）。実測で OPEN の枠込みの幅は 48〜53px で収まる。マスの余白0・`overflow: hidden`・`white-space: nowrap`。実ブラウザ試験（320px・360px）の観点に入れた（delta-design-round-table.md 変更対象5）。ubuntu の CI で幅が足りない可能性は懸念事項 #1 |
| (2) title はキーボード・タッチでは出ない制約と AC-026 の確認方法 | D-T5・delta-gui-design.md 変更5（4.7）。自動試験は `title` の値・DOM の全文、吹き出しの表示は手動（デスクトップの Chrome）で確認 |
| (3) check-dist.test.ts の疑似 dist の更新 | delta-design-dist-check.md 変更4。`makeDist` の既定にアイコンの `<link>` とファイルを持たせ、異常系5件を追加 |

## 修正対象の差分設計

詳細は分割ファイルを参照:

- [delta-design-round-table.md](./delta-design-round-table.md) — `render-round.ts`（`<ul>/<li>` → `<table>`。`pairNode` の廃止と `entryOf`・`nameCell`・`vsCell`・`courtHead`・`courtTable` の新設）、`view-text.ts`（`vsText`＝vs・表の題と列見出し）、`viewer.css`（`.round-courts` 系の削除と `.round-table` 系の追加）、`mockups/`、表の実ブラウザ試験（実画面と同じ `main.viewer-main` の中で検査。`render-app.browser.test.ts` の期待の更新を含む）
- [delta-design-dist-check.md](./delta-design-dist-check.md) — `dist-check.mjs`・`.d.mts`（`checkIconLinks` の追加）、`check-dist.mjs`（呼び出し）、`check-dist.test.ts` の疑似 dist の更新と異常系、ビルド確認の手順

## 新規追加の設計

- [delta-design-icons.md](./delta-design-icons.md) — `scripts/lib/icon-design.mjs`・`make-icons.mjs`（実ブラウザで描く作成スクリプト）、`public/icons/`（PNG 6枚）、`index.html`・`admin/index.html` の `<link>`、`package.json` の `make:icons`、PNG の読み取り（`tests/support/png-decoder.ts`）と生成物の試験

## GUI差分

画面・UI要素・列幅・色・アクセシビリティ・アイコンの規則の before→after は、設計系共通スキルの出力 [delta-gui-design.md](./delta-gui-design.md) に記載した。要旨: V-ROUND のコート一覧を表に置き換え（UI要素 #5・#6・#7 の更新、5a〜5c の追加）、4.1・4.2・4.5・4.6・4.7 の追記、4.10（アプリのアイコン）の新設、5章・6章の追記。画面の追加・削除・遷移の変更はない。

## 削除する機能・ファイル
- CSS: `.round-courts`・`.round-court`（`<li>` 用）・`.round-court:first-child`・`.round-pairs`・`.round-pairs .pair`・`.pair`・`.vs`（`viewer.css`・`mockups/style.css`）。関数: `pairNode`・定数 `NAME_SEPARATOR`（`render-round.ts`）。文言: 画面の「対」。
- 削除するファイルはない。

## 設計系共通スキルの差分設計結果（広範囲変更）

| 領域 | 出力ファイル | 要旨 |
|---|---|---|
| ユーザー要件 | [delta-user-requirements.md](./delta-user-requirements.md) | UR-001 の改訂、UR-039（アプリのアイコン）・UR-040（省略した名前の全文確認）の追加、用語（マス・アプリのアイコン）、判定根拠 |
| システム要件 | [delta-system-requirements.md](./delta-system-requirements.md) | 2.2・9.1 に Playwright の用途（アイコン作成）、5.1 に容量の上限、8.1 に作り方・コミット方針 |
| GUI設計 | [delta-gui-design.md](./delta-gui-design.md) | V-ROUND の表・列幅の配分・4.1・4.2・4.5〜4.7・4.10・5・6章 |
| オブジェクト設計 | [delta-object-design.md](./delta-object-design.md) | `renderRound` の表・非公開関数の差分・文言。関数件数は20のまま |
| ユビキタス言語 | [delta-ddd-modeling.md](./delta-ddd-modeling.md) | 用語2件（マス・アプリのアイコン）。レイヤーは変更なし |
| プログラム構成 | [delta-program-structure.md](./delta-program-structure.md) | `public/icons/`・scripts・tests の追加、2・3.5・4・6・7.1・8・9章。import ルールは変更なし |

## インターフェース影響サマリ

シグネチャ・公開の形・CSS のクラス・HTML・スクリプトの動作が変わるものを、`src`・`tests`・`scripts`・`mockups`・`.github`・設計書で検索し（スクリプト検索の結果を `grep2.txt` に保存。レポートに要点を記載）、スコープ内外を問わず全呼び出し元・使用箇所を挙げた。**★は Phase 1（impact-analysis.md）で未検出または「要確認」だったもの。**

| # | 変更 | 全使用箇所 | 後方互換 | 対応 |
|---|---|---|---|---|
| 1 | `renderRound(view, selected): HTMLElement`（**シグネチャ不変**。内部の構造だけ変更） | `src/presentation/viewer/render-app.ts`（行10 import・行97 `bodyOf`）、`tests/presentation/viewer/render-round.browser.test.ts` | あり | 呼び出し元は変更不要 |
| 2 | `render-round.ts` の非公開 `pairNode`・`NAME_SEPARATOR` の削除、`courtRow` の戻りが `<li>`→`<tr>` | `render-round.ts` 内のみ（`restRow` は `nameList`・`nameNode` を使うが変更しない） | — | 同ファイルで直す |
| 3 | CSS クラス `.round-courts`・`.round-court`（li）・`.round-pairs`・`.pair`・`.vs` の削除 | `viewer.css`（行113〜140・246〜255）、`render-round.ts`、`tests/.../render-round.browser.test.ts`（行50・51・67・82・83・93・165・252）、★`mockups/style.css`（行54〜59・30）・`mockups/viewer-round.html`（4か所）。`admin.css`（行258・261・285・288）は別ファイルで自前の規則を持ち、`viewer.css` を読まないため影響なし。`tests/presentation/admin/render-progress.browser.test.ts` の `.pair`（行143）は運営の描画で影響なし | なし（削除） | 同時に直す。★mockups は Phase 1 で「可能性」だったものが、使用を確認した |
| 4 | `VIEWER_MESSAGES.vsText` の値 `'対'`→`'vs'`、キー6つの追加 | `render-round.ts`（行55）、`view-text.test.ts`（行69）。V-HOME は使わない（検索で確認） | 値は変更・キーは追加のみ | 試験を更新 |
| 5 | `.court-badge`（共有）は**変更しない**。表の中だけ `.round-table .court-badge` | `render-home.ts`（行44）、`render-progress.ts`・`render-edit.ts`（admin。admin.css の別規則）、`render-home.browser.test.ts`（行75・304・316） | あり | 影響なし |
| 6 | ★`viewer.css` の色の直書き | `tests/presentation/styles/contrast.test.ts`（`literalColors_viewer_onlyAllowedOnesRemain` が `rgb(17 24 39 / 55%)` の1つだけを許す。コメント内の16進も数える。`declarationsOf` は `.now-banner` 等の規則を行頭のセレクタで探す） | — | 追加の規則・コメントに色の直書きを書かない（D-C2）。削除する規則に、この試験が探すセレクタは含まれない（確認済み） |
| 7 | `dist-check.mjs` の公開追加（`checkIconLinks`・`DIST_BASE`・`ICON_MAX_BYTES`・`ICON_TOTAL_MAX_BYTES`）、`.d.mts` | `scripts/check-dist.mjs`、`tests/scripts/dist-check.test.ts`、`tests/scripts/check-dist.test.ts`（スクリプトを実行） | あり（追加のみ） | 同時に直す |
| 8 | ★`check-dist.mjs` の動作（アイコンの検査の追加） | `.github/workflows/deploy.yml`（行66 `npm run check:dist`。ビルド後に実行）、`tests/scripts/check-dist.test.ts`（疑似 dist の HTML が `<html></html>` のため、アイコンの検査で「終了コード0」の試験が失敗する。Phase 1 の懸念(3)） | なし（アイコンを持たない dist は失敗する） | 疑似 dist の既定を更新（delta-design-dist-check.md 変更4）。公開前に `public/icons/` の6枚と HTML の `<link>` が必要（D-014 → D-017 の順） |
| 9 | `index.html`・`admin/index.html` の `<head>` への `<link>` 追加 | `vite.config.ts`（`input`。変更不要）、`tests/presentation/all-screens-theme.browser.test.ts`（`?raw` で読み、`color-scheme` の meta だけ検査。影響なし）、★`tests/scripts/icon-assets.test.ts`（新規）、`check-dist.mjs`（ビルド後の HTML） | あり | `<link>` は Vite がビルドで base を付ける（D-017 で `dist/` を確認。付かない場合の代替は懸念事項 #6） |
| 10 | `package.json` の `scripts.make:icons` の追加 | CI（`deploy.yml`）は `build`・`lint`・`typecheck`・`test`・`check:dist`・`test:browser` のみ実行し、`make:icons` は実行しない | あり | 影響なし |
| 11 | ★`npm test`（CI の `verify` ジョブ）に新しい単体試験が加わる | `icon-design.test.ts`・`make-icons.test.ts`（`--dry-run` のみ）・`icon-assets.test.ts`（コミット済み PNG を Node で読む）・`png-decoder.test.ts`・`dist-check.test.ts`・`check-dist.test.ts`。いずれも Chrome・Windows のフォントに依存しない（ubuntu の CI で通る） | — | 設計で確認（実行は実装タスク） |
| 12 | ★`npm run lint`（`eslint .`）に新しい `scripts/*.mjs`・`scripts/lib/icon-design.mjs`・テストが加わる | `eslint.config.js`（`scripts/**` は対象。`mockups/`・`vendor/`・`dist/` だけ除外）。`public/` は PNG のみ | — | 実装タスクで `npm run lint` を通す |
| 13 | ★`npm run typecheck`/`build`（`tsc`）に新しい `tests/support/png-decoder.ts`・`tests/scripts/*.test.ts` が加わる | `tsconfig.json`（`include: src・tests`）。`.mjs` を import する試験は `.d.mts` の宣言が必要（`icon-design.d.mts`・`dist-check.d.mts`） | — | 型宣言を同じタスクで書く |
| 14 | `mockups/viewer-round.html`・`style.css` の更新 | `mockups/index.html`（リンク）、`viewer-home.html`、program-structure.md 8章 | — | モックを更新 |
| 15 | DB・RPC・マイグレーション・application・domain・運営ページの描画・`deploy.yml`・`vite.config.ts`・`eslint.config.js`・環境変数 | 変更なし（検索で確認） | あり | — |
| 16 | ★V-ROUND に `<table>` が現れる（旧: 行列表の廃止後は無かった） | `tests/presentation/viewer/render-app.browser.test.ts` 行89 `expect(root.querySelector('table')).toBeNull()`（**既存の試験が失敗する**）。他の試験に V-ROUND の表の有無を検査するものは無い（`'table'` の検索結果は、運営の取込の試験〔無関係〕とこの1か所だけ） | なし（期待が変わる） | 試験を更新（delta-design-round-table.md 変更対象6）。Phase 1 の影響分析では「`render-round.browser.test.ts` のみがクラスを参照」としていたが、要素の種類（`table`）を見ていた試験が `render-app.browser.test.ts` にあった |

- 運営ページ・DB・RPC は使用がない。`docs/operations-checklist.md`・`README.md` は「対」「全コート」などの画面文言を引いていないことを検索した（調査したが該当は確認できなかった）。

## 更新が必要な設計資料

既存の設計書本体は本 Step では変更しない。Step12（設計書反映・doc-sync）で次の内容を反映する。

| 設計書 | 更新内容 | 差分の出所 |
|---|---|---|
| user-requirements.md | UR-001 の改訂、UR-039・UR-040 の追加（Must）、用語（マス・アプリのアイコン）、判定根拠の2行 | delta-user-requirements.md |
| system-requirements.md | 2.2・5.1・8.1・9.1 の追記 | delta-system-requirements.md |
| dev-environment.md | 9章「実行ルール」の表に `npm run make:icons`（Windows のフォントと Google Chrome が必要。作った PNG をコミット）の行、6章の Playwright の用途の追記 | delta-system-requirements.md・delta-design-icons.md |
| gui-design.md | 概要の設計判断3行、2.3（レイアウト・UI要素・列幅）、4.1・4.2・4.5・4.6・4.7、4.10（新設）、5章（UR-039・040 の行・UR-001 の行）、6章（#12・#13） | delta-gui-design.md |
| function-spec-viewer-page.md | 「10〜15. 描画関数」表の `renderRound` の行、設計同期の表に1行（本変更。関数件数は20のまま） | delta-object-design.md |
| program-structure.md | 1章ツリー・2章・3.5・4章・6章・7.1・8章・9章、設計同期の節 | delta-program-structure.md |
| ubiquitous-language.md | 用語2件と「未対応の用語」の1行 | delta-ddd-modeling.md |
| program-design-index.md | 変更なし（クラスの追加・変更がないため）。確認のみ | — |
| usecases/usecase-UC-005.md ほか | 「全コートの組み合わせを見る」画面の記述に表の見え方を追記（UC-005 の基本フロー・関連画面。UC-006 は不変）。UC-010・UC-011 の関連画面にアイコンを追記するか実装時に判断（Phase 1 の影響分析） | delta-user-requirements.md |
| testing/（本変更の動作確認試験書） | アイコン（実機のホーム画面）・表（360・320px）・title の吹き出し（デスクトップ）の手動項目、エビデンス | Step11 |
| doc-index.md | 後処理の doc-index-maintenance で説明文を更新 | — |
| infra-interface-design.md・system-architecture.md・layered-architecture.md・object-design-*.md | 変更なし（DB・層・クラスに影響しないため） | — |

## 受入基準（AC-001〜AC-031）と設計の対応

| AC | 設計の箇所 |
|---|---|
| AC-001・005（アイコンの取得が失敗しない・参照先が dist にある） | delta-design-icons.md 変更1（`<link>`）・新規追加3、delta-design-dist-check.md 変更1・3 |
| AC-002（運営用: 「運」・一辺の55%以上・判読） | delta-design-icons.md（`GLYPH_SCALE`・`buildIconHtml`・目視）、delta-gui-design.md 4.10 |
| AC-003（運営用のコントラスト 4.5:1 以上） | delta-gui-design.md 4.10（約14:1）、`icon-design.test.ts` |
| AC-004・009（実機のホーム画面） | delta-gui-design.md 変更6（6章 #12）。ユーザー実施 |
| AC-006（閲覧用: 穴の開いたボール・直径60%以上） | delta-design-icons.md（`BALL_DIAMETER_RATIO`・`HOLE_LAYOUT`・`icon-assets.test.ts`） |
| AC-007（閲覧用のコントラスト 3:1 以上） | delta-gui-design.md 4.10（約4.4:1）、`icon-design.test.ts` |
| AC-008（地色が違う） | `ICON_COLORS`、`icon-design.test.ts`・`icon-assets.test.ts` |
| AC-010（作り方がリポジトリに残る・外部素材なし） | delta-design-icons.md（`icon-design.mjs`・`make-icons.mjs`・`buildIconHtml` の外部参照なしの試験） |
| AC-011（dist の HTML の参照が base 付きで実在・無いと check:dist 失敗） | delta-design-dist-check.md 変更1・3・4 |
| AC-012（build・check:dist 成功・チャンク不変） | delta-design-dist-check.md「ビルド確認」（D-020 と D-017） |
| AC-013（1枚50KB以下・合計200KB以下） | `ICON_MAX_BYTES`・`ICON_TOTAL_MAX_BYTES`、`checkIconLinks`、`icon-assets.test.ts` |
| AC-014（1コート1行・6マス・コートAから） | delta-gui-design.md 変更1 #5・5a、delta-design-round-table.md 変更対象2・5 |
| AC-015（vs・「対」なし） | `vsText`（delta-design-round-table.md 変更対象1）、試験 |
| AC-016（試合なしの行は「—」で同じ高さ） | delta-gui-design.md #5（`colspan` の `<td>`）・5b（行の高さ48px）、試験 |
| AC-017（休憩者の表示は不変） | `restRow`・`nameNode`・`nameList` を変更しない（delta-design-round-table.md 変更対象2） |
| AC-018（360・320px で横スクロールなし・表の中のスクロールなし） | delta-gui-design.md 変更1 5b・変更5 4.6、`viewer.css`（`overflow: hidden`・固定の列幅）、試験 |
| AC-019（OPEN は文字＋太い破線・マスに収まり折り返さない） | delta-gui-design.md #6・列幅の配分（実測）、`.round-table .open`、試験 |
| AC-020（自分の名前の強調） | `nameNode`（`data-self`・`.me`）を `nameCell` で再利用、試験 |
| AC-021（現在ラウンドの印・未開始・切替・戻る・試合表なし） | `renderRound` の見出し・`renderRoundNav`・空状態を変更しない |
| AC-022（コントラスト・16px 以上） | delta-gui-design.md 4.1・4.2（既存の変数だけ）、試験（`contrastRatio`・`fontSize`） |
| AC-023（支援技術に表として伝わる） | `<caption>`・`<th scope>`・`<td>`（delta-gui-design.md #5・4.7）、試験 |
| AC-024（20文字×4でも列幅・行の高さが保たれる） | `.round-table .name`（2行）・固定の列幅・行の高さ、試験 |
| AC-025（省略されても全文が支援技術に伝わる） | DOM のテキストは省略しない（D-T3）、試験 |
| AC-026（マウスで全文が出る） | `title`＝全文（D-T4）。自動試験は属性の値、吹き出しの表示は手動（D-T5） |
| AC-027（タッチで title が出ない制約を設計書に記録） | delta-gui-design.md 変更5（4.7 の追記）。gui-design.md に反映（Step12） |
| AC-028（DB変更なし・追加の取得なし） | D-N。`RoundView` を変えない |
| AC-029・030（V-HOME・運営ページの画面は変更なし） | D-N・D-T8（`.court-badge` を共有のまま） |
| AC-031（既存の機能は従来どおり） | D-N。既存の試験を全件実行（Step10・11 の回帰） |

## 未決・懸念事項
| # | 内容 | 扱い |
|---|---|---|
| 1 | OPEN の枠が収まるかは、実測が Windows の Chrome のため、GitHub Actions の ubuntu の Chrome（フォントが異なる）で実ブラウザ試験が落ちる可能性が残る。実測したフォールバックでも余裕は 0.8px | 設計: 左右の余白0・`overflow: hidden`・`white-space: nowrap`・収まらない場合の対処（`letter-spacing` を負に）。実装タスクでは手元で `npm run test:browser` を通す。CI の結果は公開後のユーザー確認（push はこの WF の外） |
| 2 | `title` はタッチ・キーボードで出ない。AC-026 の「キーボードを使う端末」の文は、マウス（ホバー）で確認できる範囲に整理した（吹き出しの表示は手動確認） | D-T5。ユーザーが「キーボードでも全文を出したい」場合は別の変更（Tab で止まれるマス等）を相談する |
| 3 | 32px で「運」が読めるかは、画像を作ってみないと分からない（フォントは Windows 依存） | 実行タスク D-014 で目視。読めなければ `GLYPH_SCALE`・太さを調整して作り直す（設計同期として記録） |
| 4 | 実機（iOS Safari・Android Chrome）のホーム画面への表示はユーザー実施（AC-004・009）。iOS は apple-touch-icon のキャッシュが強く、変更後の確認に時間がかかる場合がある | 動作確認試験書に手順を載せる |
| 5 | 閲覧用のボールの色（黄）・運営用の地色（濃い紺）は設計の初期値。実機で見て変えたくなったときは `ICON_COLORS` を変えて作り直せる（試験の基準 4.5:1・3:1 を満たす範囲） | 設計の初期値としてユーザーに提示済みの案（change-requirements.md 前提条件）に従った |
| 6 | HTML の `<link href="/icons/...">` に Vite が `base` を付ける前提（approach.md の見込み）。**実測で確認済み**: 同じ Vite 8.4.0 で、`base: '/pickle_league_manager/'`・`public/icons/a.png`・`index.html`と`admin/index.html` の絶対パス `/icons/a.png` の最小プロジェクトをビルドしたところ、両方の dist の HTML が `/pickle_league_manager/icons/a.png` になり、`dist/icons/a.png` が複写された（証跡: testing/evidence/vite-icon-check-result.txt）。付かなくなった場合の代替は `%BASE_URL%icons/...`（Vite が HTML で置換する） | D-017 で実際の `dist/index.html`・`dist/admin/index.html` を再確認する。`check:dist` の検査が失敗を止める |
| 7 | `title` を付けた `<td>` は、スクリーンリーダーによっては名前を二度読む（本文と説明）ことがある | 制約として受け入れる（AC-025 の全文確認と両立。別の手段は足さない） |
| 8 | UR-039・UR-040 は、change-requirements.md の REQ-C-001〜003・005 に対応する user-requirements.md の新しい要件 ID。ユーザーの確認は委任によりAIが承認として記録した | R-2 として自己申告。ユーザーが ID・文言を変えたい場合は doc-sync 前に指示を受ける |
| 9 | 設計書（gui-design.md 2.3 以外・2.4〜2.14・3章）・layered-architecture.md・object-design-*.md は全行を読んでいない（変更が触れない章・層のため）。読んだ範囲はレポートに記録した | R-7 の自己申告 |
| 10 | サブエージェントを起動できず、設計の作成・QA・レビューを同一の実行者が代行している（独立した検証ではない） | R-3 の自己申告。レポートの冒頭に記載 |

## 完了条件の自己チェック（DONE 報告前）

**ファイル存在チェック**
- [x] `delta-design.md`（本書）を作成した
- [x] 分割ファイル3本（round-table・dist-check・icons）を作成した
- [x] メインの「修正対象の差分設計」「新規追加の設計」は索引（リンクと一行サマリ）になっている

**セクション網羅性チェック**
- [x] 設計方針 / 新規追加 / 既存変更 / GUI差分（delta-gui-design.md）
- [x] 既存変更の各項目に before / after / 変更理由の3点セットがある（分割ファイル・delta-*.md）
- [x] インターフェース影響サマリ（全16項目）・更新が必要な設計資料

**品質チェック**
- [x] before → after 形式。各既存変更に変更理由あり
- [x] 変更されたシグネチャ・クラス・HTML・スクリプトは、検索で全使用箇所を挙げ、影響サマリに記載（スコープ外のファイルも含む）
- [x] 既存設計書・`src/` を直接変更していない

## 設計同期の記録（Step10 実装中。design-sync・変更WF 202612041629）

> 実装中に見つかった設計と実装の差を、差分設計側に記録した（既存設計書は変更しない。Step12 で反映）。ユーザー承認はオーケストレータの判断（ユーザー委任）として記録する。

| # | 分類 | 内容 | 起因 | 影響・対応 |
|---|---|---|---|---|
| S-1 | 軽微（設計の判断） | 幅の試験は、フォントの字幅に依存する px の閾値を使わず、構造的な条件で判定する。(a) 表・ページが横にはみ出さない（document・root・table の `scrollWidth <= clientWidth`、表の祖先に `overflow-x: auto/scroll` がない）、(b) 名前のマスの省略は CSS（`-webkit-line-clamp: 2`・`overflow: hidden`）が効いていることと、`.name` の高さが行の高さ（`line-height`）×2 以内であること、(c) OPEN の枠がマスの内側（`.open` の左右の端がマスの左右の端以内）で、1行（`scrollHeight <= clientHeight`・`white-space: nowrap`）・破線・3px 以上、(d) 全行の高さが等しく、各列の左右の位置が行ごとに同じ | オーケストレータの判断（ubuntu の CI でフォントが違っても落ちないため） | delta-design-round-table.md 変更対象5 の「320px で名前の内側 54px」「枠込み 48〜53px」は設計の根拠の実測値で、試験の合否条件にはしない。実装した試験はこの方針（render-round.browser.test.ts） |
| S-2 | 軽微（設計の誤り） | `mockups/style.css` の `.vs`（行30）は、運営のモック（`admin-edit.html`・`admin-progress.html`）も使うため**削除しない**。削除したのは `.round-courts`・`.round-court`・`.round-court:first-child`・`.round-pairs`・`.round-pairs .pair`・`.pair` の6つ。モックの表では、バッジは `.cb`（モックの既存クラス）を使い、`.round-table .cb` で 28px にした | 実装の確認（モックの使用箇所の検索） | delta-design.md 「削除する機能・ファイル」の CSS 記述を、本表のとおり読み替える。viewer.css の `.vs` は削除済み（閲覧ページでは render-round.ts だけが使っていた） |
| S-3 | 軽微（設計の追加） | `icon-design.mjs` に `GLYPH_WEIGHT = 700`（運営用の文字の太さ）を追加し、`icon-design.d.mts` の `HoleLayout` の項目名を `holeRadius`・`ballRadius`・`ringDistance`・`ringCount` にした（delta-design-icons.md の `HOLE_LAYOUT` の値と同じ） | 実装（設計に「太字」とだけ書かれ、調整手順が「太さを調整」だったため定数化） | 設計の値は変わらない。調整手順は `GLYPH_SCALE`・`GLYPH_WEIGHT` |
| S-4 | 軽微（設計の具体化） | `make-icons.mjs --preview` の 48px の画像は、32px の絵を倍率 1.5 で描いたもの（`ICON_SIZES` に 48 が無いため）。32px・180px は実画像と同じ | 実装 | 目視確認の補助。配信物ではない |
| S-5 | 軽微（設計の具体化） | `check-dist.mjs` のアイコンの検査の対象は、読み込み済みの `files` のうち `index.html`・`admin/index.html`。`checkIconLinks` は `<link>` の属性を `"` または `'` で囲んだ値だけ読む（Vite の出力は引用符付き） | 実装 | 引用符なしの属性は読まない（その場合は `icon_href_missing` 等で検出される側に倒れる） |
| S-6 | 確認（変更なし） | 変更前後の manifest の比較（AC-012）: 閲覧ページの静的チャンクは2つ（`index.html`・`_format-clock`）のまま。`index.html` の imports の集合も同じ。ハッシュは `main` の JS・CSS が変わった（表形式化のため。想定どおり） | D-019 | 証跡: testing/build-check-evidence.md |
