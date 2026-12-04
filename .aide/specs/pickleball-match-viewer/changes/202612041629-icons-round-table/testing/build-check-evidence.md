# ビルド・配信物検査・manifest の確認（D-019。AC-011・012・013）

実行日: 2026-12-04（Step10）。ブランチ feature/impl-mvp。

## 実行結果
| 項目 | 結果 |
|---|---|
| `npm run build`（`tsc && vite build`） | 成功（✓ built in 526ms） |
| `npm run check:dist` | 成功: 禁止パターンなし・閲覧ページのバンドル分離OK・アイコンの参照OK（検査ファイル 11件） |
| `dist/index.html` の `<link>` | `/pickle_league_manager/icons/viewer-32.png`（rel=icon 32x32）・`viewer-192.png`（rel=icon 192x192）・`viewer-180.png`（apple-touch-icon） |
| `dist/admin/index.html` の `<link>` | `/pickle_league_manager/icons/admin-32.png`・`admin-192.png`・`admin-180.png`（同じ3種） |
| `dist/icons/` | 6枚: admin-32 803B・admin-180 3887B・admin-192 4221B・viewer-32 576B・viewer-180 3496B・viewer-192 4008B（合計 16,991B。1枚50KB以下・合計200KB以下） |

## manifest の比較（変更前 testing/baseline-manifest.json と変更後 dist/.vite/manifest.json）
| 項目 | 変更前 | 変更後 | 判定 |
|---|---|---|---|
| 閲覧ページの静的にたどるチャンク数 | 2（`index.html`・`_format-clock`） | 2 | 同じ |
| 元のファイル名の集合 | `_format-clock-….js`・`index.html` | 同じ | 同じ |
| `index.html` の imports（ハッシュを除く） | `_format-clock-….js` | 同じ | 同じ |
| 閲覧ページの JS（`main`） | 27.03 kB（gzip 9.71 kB） | 28.01 kB（gzip 10.01 kB） | 表形式化のコード分の増加（+約1 kB）。チャンクは増えていない |
| 閲覧ページの CSS（`main`） | 4.53 kB | 4.99 kB | 表のスタイル分 |
| `format-clock` の JS・CSS | 244.38 kB・2.26 kB | 同じ（ハッシュも同じ） | 変更なし |
| 運営ページ（`admin`）・`browser`・`xlsx` | 変更前と同じ（ハッシュも同じ） | 同じ | 変更なし |

アイコン（`public/`）はマニフェストに載らないため、閲覧ページのチャンクは増えていない（AC-012）。
Vite が HTML の `/icons/...` に base（`/pickle_league_manager/`）を付けることを、実際の `dist/` で確認した（delta-design.md 懸念事項 #6）。
`dist/` はコミットしない（`.gitignore` 対象）。
