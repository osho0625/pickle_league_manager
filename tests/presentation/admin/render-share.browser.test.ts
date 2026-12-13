import { afterEach, describe, expect, it } from 'vitest';
import { QR_CANVAS_ID, QR_ERROR_MESSAGE, renderShare, renderShareSections } from '@/presentation/admin/render-share';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const URL_TEXT = 'https://example.github.io/pickle_league_manager/';

function draw(width?: number): HTMLElement {
  const root = mountAdminRoot(width);
  root.append(renderShare({ publicUrl: URL_TEXT }));
  return root;
}

describe('renderShare: 構成要素', () => {
  it('renderShare_showsCanvasUrlInputCopyAndSaveButtons', () => {
    const root = draw();
    expect(pick<HTMLCanvasElement>(root, `#${QR_CANVAS_ID}`).tagName).toBe('CANVAS');
    const url = pick<HTMLInputElement>(root, '#public-url');
    expect(url.value).toBe(URL_TEXT);
    expect(url.readOnly).toBe(true);
    expect(pick(root, '[data-action="copy-url"]').textContent).toBe('コピー');
    expect(pick(root, '[data-action="save-qr"]').textContent).toBe('QR画像を保存（PNG）');
  });

  it('renderShare_canvas_is280pxWithWhiteFrameAndAccessibleLabel', () => {
    const canvas = pick<HTMLCanvasElement>(draw(), `#${QR_CANVAS_ID}`);
    expect([canvas.width, canvas.height]).toEqual([280, 280]);
    expect(getComputedStyle(canvas).borderTopColor).toBe('rgb(255, 255, 255)');
    expect(getComputedStyle(canvas).backgroundColor).toBe('rgb(255, 255, 255)');
    expect(canvas.getAttribute('aria-label')).toBe('閲覧ページのQRコード');
  });

  it('renderShare_qrErrorMessage_isHiddenUntilFailureAndHasDocumentedText', () => {
    const message = pick(draw(), '[data-qr-error]');
    expect(message.hidden).toBe(true);
    expect(message.textContent).toBe(QR_ERROR_MESSAGE);
    expect(QR_ERROR_MESSAGE).toBe('QRコードを作成できませんでした。URLをコピーして共有してください');
  });

  it('renderShare_dayBeforeGuide_isShown', () => {
    const root = draw();
    expect(root.textContent).toContain('交流戦の前日に、閲覧ページを開いて試合表が表示されることを確認してください');
    expect(root.textContent).toContain('1週間アクセスがないとサービスが一時停止する場合があります');
    expect(getComputedStyle(pick(root, '.note')).borderTopColor).toBe('rgb(3, 105, 161)');
  });

  it('renderShare_copyStatus_isAStatusRegion', () => {
    expect(pick(draw(), '#copy-status').getAttribute('role')).toBe('status');
  });

  it('renderShare_urlWithQuoteAndTags_staysInsideTheInputValue', () => {
    const root = mountAdminRoot();
    root.append(renderShare({ publicUrl: 'https://e.example/"><img src=x onerror=alert(1)>' }));
    expect(root.querySelector('img')).toBeNull();
  });
});

describe('renderShare: DOM構造', () => {
  it('renderShare_structure_isMainWithCardAndNoteSections', () => {
    const main = draw().firstElementChild as HTMLElement;
    expect(main.tagName).toBe('MAIN');
    expect(main.classList.contains('admin-main')).toBe(true);
    expect([...main.children].map((c) => `${c.tagName}.${c.className}`)).toEqual(['SECTION.card', 'SECTION.note']);
    expect(pick(main, '.card h2').textContent).toBe('参加者へ案内する');
    expect(main.querySelectorAll('#qr-canvas, #public-url, #copy-status, [data-qr-error]')).toHaveLength(4);
    expect([...main.querySelectorAll('[data-action]')].map((e) => e.getAttribute('data-action'))).toEqual(['copy-url', 'save-qr']);
  });
});

describe('renderShareSections', () => {
  it('renderShareSections_returnsCardAndNote_andNoMain', () => {
    const sections = renderShareSections({ publicUrl: URL_TEXT });
    expect(sections.map((s) => `${s.tagName}.${s.className}`)).toEqual(['SECTION.card', 'SECTION.note']);
    expect(sections.some((s) => s.querySelector('main') !== null)).toBe(false);
  });

  it('renderShareSections_insideOtherParent_keepsIdsActionsAndTexts', () => {
    const root = mountAdminRoot();
    const parent = document.createElement('div');
    parent.className = 'practice-share';
    parent.append(...renderShareSections({ publicUrl: URL_TEXT }));
    root.append(parent);
    expect(pick<HTMLCanvasElement>(root, `#${QR_CANVAS_ID}`).tagName).toBe('CANVAS');
    expect(pick<HTMLInputElement>(root, '#public-url').value).toBe(URL_TEXT);
    expect(pick(root, '#copy-status').getAttribute('role')).toBe('status');
    expect(pick(root, '[data-qr-error]').hidden).toBe(true);
    expect(pick(root, '[data-action="copy-url"]').textContent).toBe('コピー');
    expect(pick(root, '[data-action="save-qr"]').textContent).toBe('QR画像を保存（PNG）');
    expect(root.textContent).toContain('参加者へ案内する');
    expect(root.textContent).toContain('前日確認');
    expect(root.querySelector('main')).toBeNull();
  });
});

describe('renderShare: 操作性・レイアウト', () => {
  it('renderShare_buttons_haveAtLeast48pxHeight', () => {
    const root = draw();
    for (const selector of ['[data-action="copy-url"]', '[data-action="save-qr"]', '#public-url']) {
      expect(sizeOf(pick(root, selector)).height).toBeGreaterThanOrEqual(48);
    }
  });

  it('renderShare_at360px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw())).toBe(true);
  });

  it('renderShare_at320px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw(320))).toBe(true);
  });
});
