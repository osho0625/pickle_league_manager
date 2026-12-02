import { afterEach, describe, expect, it } from 'vitest';
import type { FailureReason } from '@/application/viewer/viewer-sync-service';
import { renderStateScreen } from '@/presentation/viewer/render-state';
import { cleanupDom, contrastRatio, hasNoHorizontalOverflow, heightOf, mountRoot, must } from '../../support/browser-dom';

afterEach(cleanupDom);

const CASES: readonly (readonly [FailureReason, string, string])[] = [
  ['NoCurrentEvent', '現在表示できる交流戦がありません', '運営が交流戦を選択すると表示されます'],
  ['FetchFailed', '試合表を取得できませんでした', '電波の良い場所で再読み込みしてください'],
  ['ServiceSuspected', 'サービスが一時停止している可能性があります。', '運営にお知らせください'],
];

describe('renderStateScreen', () => {
  it.each(CASES)('renderStateScreen_with%s_showsTitleAndDetailExactly', (reason, title, detail) => {
    const root = mountRoot();
    root.append(renderStateScreen(reason));
    expect(must(root, 'h2').textContent).toBe(title);
    expect(must(root, 'p').textContent).toBe(detail);
  });

  it.each(CASES)('renderStateScreen_with%s_hasReloadButtonWithAction', (reason) => {
    const root = mountRoot();
    root.append(renderStateScreen(reason));
    const button = must<HTMLButtonElement>(root, 'button');
    expect(button.textContent).toBe('再読み込み');
    expect(button.dataset['action']).toBe('reload');
    expect(button.type).toBe('button');
  });

  it('renderStateScreen_reloadButton_isLargeEnoughToTap', () => {
    const root = mountRoot();
    root.append(renderStateScreen('FetchFailed'));
    const button = must(root, 'button');
    expect(heightOf(button)).toBeGreaterThanOrEqual(56);
    expect(button.getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
  });

  it('renderStateScreen_announcesAsStatusForScreenReaders', () => {
    const root = mountRoot();
    root.append(renderStateScreen('FetchFailed'));
    expect(must(root, 'section').getAttribute('role')).toBe('status');
  });

  it('renderStateScreen_at320pxWidth_hasNoHorizontalScroll', () => {
    const root = mountRoot(320);
    root.append(renderStateScreen('ServiceSuspected'));
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });

  it('renderStateScreen_doesNotShowInternalErrorCodes', () => {
    const root = mountRoot();
    root.append(renderStateScreen('ServiceSuspected'));
    expect(root.textContent).not.toMatch(/Error|Exception|PGRST|stack|undefined|null/i);
  });

  it('renderStateScreen_textAgainstBackground_hasHighContrast', () => {
    const root = mountRoot();
    root.append(renderStateScreen('FetchFailed'));
    const title = must(root, 'h2');
    const ratio = contrastRatio(getComputedStyle(title).color, getComputedStyle(document.body).backgroundColor);
    expect(ratio).toBeGreaterThanOrEqual(7);
  });
});
