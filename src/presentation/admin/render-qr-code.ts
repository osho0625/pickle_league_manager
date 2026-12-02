/** QRコードの描画幅（px。gui-design.md A-SHARE: 280px以上）。 */
const QR_WIDTH = 280;
const QR_MARGIN = 4;

/**
 * 閲覧ページのURLのQRコードを `<canvas>` に描く（function-spec-admin-page.md 22）。
 * `qrcode` は運営ページのA-SHAREでだけ使うため、ここで動的 import する（閲覧ページのバンドルに含めない）。
 * 白地・黒モジュール・余白付き。誤り訂正レベルは M 固定。
 * @param canvas 描画先
 * @param url QRに埋め込むURL
 * @throws {Error} 生成に失敗したとき（呼び出し側が捕捉し、URL表示を続ける）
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
