import { h } from '@/presentation/admin/dom';

/** A-SHARE の描画に必要な値。 */
export interface ShareProps {
  /** 閲覧ページの固定URL。 */
  readonly publicUrl: string;
}

/** QRコードを描く `<canvas>` の ID。 */
export const QR_CANVAS_ID = 'qr-canvas';
/** QRコードを作成できなかったときの案内の属性（初期は非表示）。 */
export const QR_ERROR_SELECTOR = '[data-qr-error]';
/** QRコードを作成できなかったときの文言。 */
export const QR_ERROR_MESSAGE = 'QRコードを作成できませんでした。URLをコピーして共有してください';

const GUIDE_TEXT =
  '交流戦の前日に、閲覧ページを開いて試合表が表示されることを確認してください。1週間アクセスがないとサービスが一時停止する場合があります';

/**
 * A-SHARE の本文（QR・URL・コピー・PNG保存の `.card` の節と、前日確認ガイドの `.note` の節）を描く。
 * `<main>` を含まないため、交流戦の `renderShare` と練習の「QR」画面のどちらの親にも入れられる。
 * QRの描画自体は呼び出し側（`renderAdminApp`）が `renderQrCode` で行う。失敗してもURL表示は続ける。
 * @param props 公開URL
 * @returns 2つの `section`（`.card`・`.note`）。操作は `data-action`（`copy-url`・`save-qr`）で受ける
 */
export function renderShareSections(props: ShareProps): HTMLElement[] {
  const canvas = h('canvas', { class: 'qr-canvas', attrs: { id: QR_CANVAS_ID, width: '280', height: '280', role: 'img', 'aria-label': '閲覧ページのQRコード' } });
  const qrError = h('p', { class: 'err', text: QR_ERROR_MESSAGE, attrs: { role: 'alert', 'data-qr-error': '' } });
  qrError.hidden = true;
  const urlInput = h('input', { attrs: { id: 'public-url', type: 'text', readonly: '', value: props.publicUrl, 'aria-label': '閲覧ページのURL' } }) as HTMLInputElement;
  return [
    h('section', { class: 'card' }, [
      h('h2', { text: '参加者へ案内する' }),
      h('div', { class: 'qr-frame' }, [canvas, qrError]),
      h('div', { class: 'url-row' }, [urlInput, h('button', { class: 'btn secondary copy-button', text: 'コピー', attrs: { type: 'button', 'data-action': 'copy-url' } })]),
      h('p', { class: 'sub small', text: '', attrs: { id: 'copy-status', role: 'status' } }),
      h('button', { class: 'btn secondary', text: 'QR画像を保存（PNG）', attrs: { type: 'button', 'data-action': 'save-qr' } }),
    ]),
    h('section', { class: 'note' }, [h('h3', { text: '前日確認' }), h('p', { text: GUIDE_TEXT })]),
  ];
}

/**
 * A-SHARE（QR・URL・コピー・PNG保存・前日確認ガイド）を描く（gui-design.md 2.12）。
 * @param props 公開URL
 * @returns 本文の要素（`<main class="admin-main">` の中に `renderShareSections` を入れたもの）
 */
export function renderShare(props: ShareProps): HTMLElement {
  return h('main', { class: 'admin-main' }, renderShareSections(props));
}
