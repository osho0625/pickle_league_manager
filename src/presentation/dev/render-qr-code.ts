/** QRコードの描画幅（px）。 */
const QR_WIDTH = 280;
const QR_MARGIN = 4;

/**
 * チームの公開ページの URL の QR コードを `<canvas>` に描く。
 * `qrcode` は開発者ページの QR ダイアログでだけ使うため、動的 import する。
 * 運営ページの同名ファイルと同じ方式（ページ間の相互 import を禁止するため重複を許容）。
 * @param canvas 描画先
 * @param url QR に埋め込む URL
 * @throws {Error} 生成に失敗したとき（呼び出し側が捕捉し、URL 表示を続ける）
 */
export async function renderQrCode(canvas: HTMLCanvasElement, url: string): Promise<void> {
  const qrcode = await import('qrcode');
  await qrcode.toCanvas(canvas, url, {
    errorCorrectionLevel: 'M',
    margin: QR_MARGIN,
    width: QR_WIDTH,
    color: { dark: '#000000', light: '#FFFFFF' },
  });
}
