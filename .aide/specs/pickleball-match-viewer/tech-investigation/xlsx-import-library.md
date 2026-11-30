# xlsx / CSV 取込のブラウザ内ライブラリ

## 調査概要
- 調査対象: ブラウザ内で .xlsx と CSV を読み込むライブラリ（SheetJS 等）のライセンス・サイズ・利用方法
- 調査日: 2026-11-30
- 調査の背景: 企画書 2.6（CSV/xlsx取込）。静的サイトなのでサーバー変換は使えず、ブラウザ内で解析する

## 調査結果

### 実現可能性: 可能

### 候補の比較
| 候補 | ライセンス | サイズ | 備考 |
|---|---|---|---|
| SheetJS Community Edition 0.20.3 | Apache-2.0 | `xlsx.mini.min.js` 279,523 bytes（約273KB）/ `xlsx.full.min.js` 951,904 bytes（約930KB）（CDNで実測） | xlsx・xls・CSV を1つで読める。`read` と `utils.sheet_to_json` で行配列にできる |
| read-excel-file 9.3.20 | MIT | 展開後 約2.5MB（npm の unpackedSize） | xlsx特化。CSV別対応 |
| PapaParse 5.7.1 | MIT | 展開後 約274KB | CSV専用。xlsx不可 |
| ExcelJS | （今回未調査） | — | 調査したが比較表に入れる情報を確認できなかったため除外 |

### SheetJS の入手方法（重要）
- npm レジストリの `xlsx` は 0.18.5 で止まっており、公式は「レジストリは古い。既知のバグ」と記載している。正規の配布元は https://cdn.sheetjs.com/ 。
- 導入例: `npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`。公式は安定性のため tarball を `vendor/` に取り込む「vendoring」を強く推奨している。
- 古い 0.18.5 は Snyk 等がプロトタイプ汚染を報告している（0.19.3 で修正済み）。0.20.3 を使えば該当しない。
- 動的 import を使う場合は、使う機能だけを再エクスポートするラッパーを作る（公式推奨）。運営ページでだけ読み込めば、閲覧ページ（参加者のスマホ）のサイズに影響しない。
- ライセンス: Apache-2.0。「All rights not explicitly granted by the Apache 2.0 License are reserved by the Original Author」と記載がある。利用・再配布は可能で、LICENSE ファイルの同梱が必要。
- 文字コード: 古い形式の拡張エンコーディングには `cpexcel` の手動 import が必要と公式に記載がある。CSV の文字コードについては下記。

### 本件の取込フロー案
1. 運営ページで `<input type="file" accept=".csv,.xlsx">` からファイルを受け取る。
2. 動的 import で SheetJS ラッパーを読み込み、`read` → 先頭シートを `sheet_to_json({header:1})` で行配列に変換する。
3. 列「ラウンド・コート・ペア1・ペア2」を検証し、エラー行を画面に表示してから保存（RPC）する。
4. CSV の文字コード: 日本語 Windows の Excel が保存する CSV は Shift_JIS のことが多い。UTF-8 で読めない場合に再読込する処理が必要になる可能性がある（`TextDecoder('shift_jis')` 等）。この点は公式資料では確認できなかったため、実装WFで実ファイルを使って検証する項目とする。

## 推奨事項
- SheetJS Community Edition 0.20.3（mini ビルドが使えるか実装時に確認、不足なら full）を、CDN から取得した tarball を `vendor/` に置いて導入し、運営ページでのみ動的 import する。CSV も同じライブラリで読み、ライブラリは1つに絞る（YAGNI）。
- 難易度: 低〜中（列検証とエラー表示、文字コード対応が作業の中心）。

## 情報源
- https://docs.sheetjs.com/docs/getting-started/installation/frameworks （0.20.3、CDN入手、npm 0.18.5 は古い、vendoring、動的import、cpexcel）
- https://github.com/SheetJS/sheetjs （Apache-2.0）
- https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.mini.min.js / xlsx.full.min.js （サイズ実測）
- https://registry.npmjs.org/read-excel-file/latest 、 https://registry.npmjs.org/papaparse/latest （ライセンス・サイズ）
