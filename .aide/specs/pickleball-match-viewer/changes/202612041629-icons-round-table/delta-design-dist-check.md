# 差分設計: 配信物検査（check:dist）へのアイコン参照の検査（REQ-C-003）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対象: `scripts/lib/dist-check.mjs`・`dist-check.d.mts`、`scripts/check-dist.mjs`、`tests/scripts/dist-check.test.ts`・`check-dist.test.ts`。
> 要件: AC-011（`dist/` の HTML が参照するアイコンの URL は base を含み、ファイルが `dist/` に存在。参照先が無いと `check:dist` が失敗）、AC-012（`build`・`check:dist` 成功。閲覧ページのチャンクは増えない）、AC-013（1枚50KB以下・合計200KB以下）。実装コードは書かない。

## 変更1: `scripts/lib/dist-check.mjs`（114行・全行読んだ）

### before
- 公開: `FORBIDDEN_RULES`・`VIEWER_FORBIDDEN_CONTENT`・`VIEWER_FORBIDDEN_SOURCES`（定数）、`scanForbiddenPatterns(files)`・`collectStaticClosure(manifest, entryKey)`・`checkViewerBundle(manifest, readChunk, entryKey?)`（関数）。
- 非公開: `lineOf(text, index)`。ファイルを読まない純粋関数だけ。検出した値そのものは結果に含めない。

### after
追加（既存の公開・非公開は変えない）:

| 名前 | 種類 | 内容 |
|---|---|---|
| `DIST_BASE` | 定数 | `'/pickle_league_manager/'`（`vite.config.ts` の `base` と同じ値。第3引数で上書き可） |
| `ICON_MAX_BYTES` | 定数 | `51200`（50KB。AC-013） |
| `ICON_TOTAL_MAX_BYTES` | 定数 | `204800`（200KB。AC-013） |
| `checkIconLinks(pages, fileInfo, base = DIST_BASE)` | 関数 | 下記 |

`checkIconLinks(pages: readonly { path: string; text: string }[], fileInfo: (distPath: string) => { exists: boolean; bytes: number }, base?: string): Finding[]`
1. 各ページ（`dist/index.html`・`dist/admin/index.html` の本文）から `<link ...>` タグを取り出し（大文字小文字を区別しない。属性の順・引用符 `"` `'` はどちらでもよい）、`rel` を空白で分けたとき `icon` を含むもの（`shortcut icon` も含む）をタブ用、`apple-touch-icon` を含むものをホーム画面用とする。`href` は未指定を空文字として扱う。
2. ページごとの指摘:
   | rule | 条件 | description |
   |---|---|---|
   | `icon_link_missing` | タブ用が1つも無い | タブ用アイコン（link rel=icon）の参照がありません |
   | `apple_touch_icon_missing` | ホーム画面用が1つも無い | ホーム画面用アイコン（link rel=apple-touch-icon）の参照がありません |
   | `icon_href_missing` | `href` が空 | アイコンの参照先（href）がありません |
   | `icon_href_without_base` | `href` が `base` で始まらない（外部 URL・base なしの `/icons/...` を含む） | アイコンの参照先が公開パス（base）で始まっていません |
   | `icon_file_missing` | `href` から `base` と `?`・`#` 以降を除いたパスが `fileInfo` で存在しない（`..` を含むパスは存在しない扱い） | アイコンのファイルが dist にありません |
   | `icon_too_large` | 存在し、`bytes > ICON_MAX_BYTES` | アイコン1枚の容量が上限（50KB）を超えています |
3. 全体の指摘: 重複を除いた存在するアイコンファイルの `bytes` の合計が `ICON_TOTAL_MAX_BYTES` を超えるとき `icons_total_too_large`（`file` は `'(アイコン全体)'`、`line` は0）。
4. 各指摘は `{ file: ページの path, rule, description, line: <linkタグの行。ページ単位は0> }`。`href` の値そのものは description に含めない（既存の「値を結果に含めない」方針に合わせる）。
5. 例外: `base` が空文字、`pages` が空のときは `RangeError`（検査の取りこぼしを防ぐ）。

### 変更理由
参照先なしで公開する事故（アイコンの 404）を、公開前に機械で止める（AC-011）。既存の検査（禁止パターン・バンドル分離）と同じ作り（純粋関数＋入出力のスクリプト）に合わせる。`dist-check.mjs` は `icon-design.mjs` を import しない（検査が作成スクリプトの定義に依存すると、定義の誤りが検査をすり抜けるため。上限値は両方が持つ値を試験で突き合わせる）。

## 変更2: `scripts/lib/dist-check.d.mts`（38行・全行読んだ）
### before
`RuleDefinition`・`Finding`・`ManifestChunk`・`Manifest` の型と、5つの公開の宣言（`FORBIDDEN_RULES`・`VIEWER_FORBIDDEN_CONTENT`・`VIEWER_FORBIDDEN_SOURCES`・`scanForbiddenPatterns`・`collectStaticClosure`・`checkViewerBundle`）。
### after
追加: `export const DIST_BASE: string;`・`export const ICON_MAX_BYTES: number;`・`export const ICON_TOTAL_MAX_BYTES: number;`、型 `IconFileInfo`（`{ readonly exists: boolean; readonly bytes: number }`）、`export function checkIconLinks(pages: readonly { path: string; text: string }[], fileInfo: (distPath: string) => IconFileInfo, base?: string): Finding[];`。`.mjs` の公開関数と1対1（program-structure.md 3章の規約）。
### 変更理由
試験（TypeScript）が型付きで import できるようにするため。

## 変更3: `scripts/check-dist.mjs`（58行・全行読んだ）
### before
`run(distDir)` が、`dist/`・マニフェスト・2つのエントリ HTML の存在を確かめ、テキスト拡張子のファイルを読み、`scanForbiddenPatterns`＋`checkViewerBundle` の指摘を返す。成功時は「check:dist 成功: 禁止パターンなし・閲覧ページのバンドル分離OK（検査ファイル N件）」。
### after
- `import` に `checkIconLinks` を追加。`run` で、読み込み済みの `files` から `index.html`・`admin/index.html` の2つを取り出して `pages` にし、`fileInfo = (rel) => ...`（`join(distDir, rel)` が通常のファイルなら `{ exists: true, bytes: statSync(...).size }`、そうでなければ `{ exists: false, bytes: 0 }`。`..` を含むパスは存在しない扱い）を作り、`findings` に `checkIconLinks(pages, fileInfo)` の結果を足す。
- 成功時の文言に「・アイコンの参照OK」を追加（「check:dist」を含む。既存の試験が `out` に `check:dist` を含むことだけ確認している）。失敗時の出力形式（`NG {file}:{line} [{rule}] {description}`）・終了コード（0＝成功、1＝検出、2＝実行エラー）は変えない。
- `TEXT_EXTENSIONS` は変えない（PNG は対象外）。
### 変更理由
AC-011・013 を公開前（`npm run check:dist`、CI の `verify` ジョブ）に必ず検査するため。

## 変更4: 試験（Phase 1 の懸念(3)「check-dist.test.ts の疑似 dist の更新」への設計）

### `tests/scripts/check-dist.test.ts`（72行・全行読んだ）
- before: `makeDist` の既定の HTML は `<html></html>`（`index.html`・`admin/index.html`）で、アイコンの参照もファイルも無い。「問題のない配信物は終了コード0」は、この疑似 dist に対して成功を期待している。
- after: `makeDist` の既定を次のとおり更新する。①2つの HTML に、アイコンの3つの `<link>`（`/pickle_league_manager/icons/viewer-32.png` 等。base 付き）を持たせる（admin は `admin-*.png`）。②アイコンの6つのファイルを疑似 dist に書く（中身は小さな固定バイト列。PNG として正しい必要はない。サイズだけを見る）。`extra` は文字列に加えてバイト列（`Buffer`）も受ける。
- 追加する試験（`spawnSync` で実際に `scripts/check-dist.mjs` を実行）:
  | 試験 | 期待 |
  |---|---|
  | アイコンの参照先のファイルが無い | 終了コード1、出力に `icon_file_missing` |
  | `href` が base で始まらない（`/icons/...`） | 終了コード1、`icon_href_without_base` |
  | `rel="apple-touch-icon"` が無い | 終了コード1、`apple_touch_icon_missing` |
  | 1枚が50KB超（51201バイト） | 終了コード1、`icon_too_large` |
  | 1枚は50KB以下で合計が200KB超（6枚×40KB） | 終了コード1、`icons_total_too_large` |
  | 既存の4件（成功・秘密情報・バンドル混入・dist なし） | 結果は変わらない（既定の疑似 dist が正常になったため） |

### `tests/scripts/dist-check.test.ts`（123行・全行読んだ）
追加: `describe('checkIconLinks')`: 正常（3つの `<link>`・2ページ）で指摘なし、属性の順・引用符の違い、`rel="shortcut icon"`、`href` の `?v=1`・`#`、`href` なし、base なし・外部 URL、ファイルなし、`..` を含む参照、`icon_too_large`、重複したファイルを合計に二重に数えない、合計超過、`pages` が空・`base` が空で `RangeError`、検出結果に `href` の値が含まれない。既存の `scanForbiddenPatterns`・`collectStaticClosure`・`checkViewerBundle` の試験は変えない。

## ビルド確認（AC-012。実行タスク D-017 の手順）
1. 変更前（D-020）: 変更のない状態で `npm run build` を実行し、`dist/.vite/manifest.json` の `index.html` の `file`・`imports`・`css` と、閲覧ページが静的にたどるチャンクの一覧を `testing/baseline-manifest.json` に保存する。
2. 変更後（D-017）: `npm run build` → `npm run check:dist`（成功）→ `dist/index.html`・`dist/admin/index.html` の `<link>` が `/pickle_league_manager/icons/...` になっていること、`dist/icons/` に6枚あることを確かめ、manifest の同じ項目が、**ファイル名のハッシュを除いて**変更前と一致する（`index.html` の `imports` の集合・静的にたどるチャンクの数・元のファイル名の集合が同じ。QA 指摘 F-3: 表形式化で `render-round.ts`・`view-text.ts` の内容が変わるため、閲覧ページの JavaScript と CSS のハッシュは変わってよい。アイコン〔`public/`〕はマニフェストに載らないので、アイコンによってチャンクは増えない。AC-012 の「増えない」は数と構成のこと）ことを `testing/build-check-evidence.md` に残す。
3. 参考: ビルドには `VITE_SUPABASE_URL` などの環境変数は不要（実行時に読む）。必要なら実行時のエラーとして現れるだけで、`vite build` は成功する。
