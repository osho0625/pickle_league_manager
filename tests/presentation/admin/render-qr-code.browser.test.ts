import { afterEach, describe, expect, it } from 'vitest';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { cleanupAdminDom } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const URL_TEXT = 'https://example.github.io/pickle_league_manager/';

function newCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  return canvas;
}

/** canvas の全ピクセルから、黒・白それぞれの数と、それ以外の色の数を数える。 */
function countPixels(canvas: HTMLCanvasElement): { black: number; white: number; other: number } {
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('2Dコンテキストを取得できません');
  }
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const counts = { black: 0, white: 0, other: 0 };
  for (let index = 0; index < data.length; index += 4) {
    const [r, g, b, a] = [data[index], data[index + 1], data[index + 2], data[index + 3]];
    if (a === 255 && r === 0 && g === 0 && b === 0) {
      counts.black += 1;
    } else if (a === 255 && r === 255 && g === 255 && b === 255) {
      counts.white += 1;
    } else {
      counts.other += 1;
    }
  }
  return counts;
}

describe('renderQrCode: 描画', () => {
  it('renderQrCode_url_drawsBlackModulesOnWhiteBackground', async () => {
    const canvas = newCanvas();
    await renderQrCode(canvas, URL_TEXT);
    const counts = countPixels(canvas);
    expect(counts.black).toBeGreaterThan(1000);
    expect(counts.white).toBeGreaterThan(counts.black);
    expect(counts.other).toBe(0);
  });

  it('renderQrCode_url_makesCanvas280pxWide', async () => {
    const canvas = newCanvas();
    await renderQrCode(canvas, URL_TEXT);
    expect(canvas.width).toBeGreaterThanOrEqual(280);
    expect(canvas.width).toBe(canvas.height);
  });

  it('renderQrCode_url_leavesQuietZoneMarginAroundModules', async () => {
    const canvas = newCanvas();
    await renderQrCode(canvas, URL_TEXT);
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    const margin = Math.floor(canvas.width / 20);
    for (const [x, y, w, h] of [
      [0, 0, canvas.width, margin],
      [0, canvas.height - margin, canvas.width, margin],
      [0, 0, margin, canvas.height],
      [canvas.width - margin, 0, margin, canvas.height],
    ] as const) {
      const { data } = context.getImageData(x, y, w, h);
      const hasDark = data.some((value, index) => index % 4 === 0 && value < 128);
      expect(hasDark).toBe(false);
    }
  });

  it('renderQrCode_differentUrls_drawDifferentImages', async () => {
    const first = newCanvas();
    const second = newCanvas();
    await renderQrCode(first, URL_TEXT);
    await renderQrCode(second, `${URL_TEXT}?v=2`);
    expect(first.toDataURL()).not.toBe(second.toDataURL());
  });

  it('renderQrCode_sameUrlTwice_isDeterministic', async () => {
    const first = newCanvas();
    const second = newCanvas();
    await renderQrCode(first, URL_TEXT);
    await renderQrCode(second, URL_TEXT);
    expect(first.toDataURL()).toBe(second.toDataURL());
  });

  it('renderQrCode_calledTwiceOnSameCanvas_redrawsWithoutError', async () => {
    const canvas = newCanvas();
    await renderQrCode(canvas, URL_TEXT);
    await expect(renderQrCode(canvas, URL_TEXT)).resolves.toBeUndefined();
  });
});

describe('renderQrCode: 失敗', () => {
  it('renderQrCode_emptyUrl_rejects', async () => {
    await expect(renderQrCode(newCanvas(), '')).rejects.toThrow();
  });

  it('renderQrCode_textTooLongForQr_rejects', async () => {
    await expect(renderQrCode(newCanvas(), 'a'.repeat(5000))).rejects.toThrow();
  });
});
