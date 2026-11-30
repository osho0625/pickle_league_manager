# QRコード生成のブラウザ内ライブラリ

## 調査概要
- 調査対象: ブラウザ内でQRコードを生成するライブラリ
- 調査日: 2026-11-30
- 調査の背景: 企画書 2.4（QRコードによる共有）。運営がコート脇に掲示・配布できるQR画像を表示・保存したい

## 調査結果

### 実現可能性: 可能（難易度: 低）

### 重要な設計上の利点
- 「現在のイベント」は Supabase 側で運営が切り替える（企画書 2.7）。QRコードに入れる URL は公開ページの固定URLだけでよい。したがって QR は一度作って印刷・掲示すれば、イベントが変わっても作り直す必要がない。

### 候補の比較（npm レジストリ実測）
| 候補 | ライセンス | 展開後サイズ | 備考 |
|---|---|---|---|
| qrcode 1.5.4 | MIT | 約135KB | ブラウザAPI: `toCanvas` / `toDataURL` / `toString`。誤り訂正レベル L/M/Q/H（既定M）。ブラウザ用ビルドあり |
| qrcode-generator 2.0.4 | MIT | 約556KB | 軽量・単機能 |
| qr-code-styling 1.9.2 | MIT | 約516KB | ロゴ付きなどの装飾向け。本件では不要 |

### 利用方法（qrcode）
- `import QRCode from 'qrcode'; QRCode.toDataURL(url)` で PNG の Data URI を得て `<img>` に表示し、右クリック/長押しで保存、または印刷する。Canvas に描く場合は `toCanvas`。
- 誤り訂正レベルは、画面表示なら L〜M、印刷物で汚れが想定されるなら Q〜H が目安（公式READMEの表）。
- URL は ASCII の短い文字列なので容量の問題は無い（バイトモードで数百文字以上入る）。

## 推奨事項
- qrcode（MIT）を採用し、運営ページ（または閲覧ページの共有ボタン）でQRを表示・保存できるようにする。誤り訂正は M を既定とし、印刷用に H を選べるようにするかは設計WFで決める（機能の本質ではない）。
- 代替: ライブラリを使わず、一度だけ外部のQR生成ツールで画像化して掲示する運用でも要件は満たせる。ただし企画書では運営がページ上で得られる形を採用した。

## 情報源
- https://github.com/soldair/node-qrcode （ブラウザAPI、誤り訂正レベル、容量表）
- https://registry.npmjs.org/qrcode/latest 、 https://registry.npmjs.org/qrcode-generator/latest 、 https://registry.npmjs.org/qr-code-styling/latest （ライセンス・サイズ）
