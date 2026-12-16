import { afterEach, describe, expect, it } from 'vitest';
import { PADDLE_ACTION, bindPaddle, renderPaddleIcon } from '@/presentation/admin/paddle-icon';
import { cleanupAdminDom, mountAdminRoot, pick } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
  window.localStorage.clear();
});

const DEV_URL = '/dev/';

describe('renderPaddleIcon', () => {
  it('renderPaddleIcon_always_hasAccessibleNameActionAndInlineSvg', () => {
    const root = mountAdminRoot();
    root.append(renderPaddleIcon());
    const button = pick<HTMLButtonElement>(root, 'button');
    expect(button.getAttribute('aria-label')).toBe('ピックルボール');
    expect(button.type).toBe('button');
    expect(button.className).toBe('paddle-icon');
    expect(button.dataset['action']).toBe(PADDLE_ACTION);
    expect(button.querySelector('svg')).not.toBeNull();
  });

  it('renderPaddleIcon_always_hasNoVisibleText', () => {
    const root = mountAdminRoot();
    root.append(renderPaddleIcon());
    expect(pick(root, 'button').textContent).toBe('');
  });
});

describe('bindPaddle', () => {
  function setup(): { root: HTMLElement; urls: string[]; clock: { now: number }; tap: () => void; unbind: () => void } {
    const root = mountAdminRoot();
    root.append(renderPaddleIcon());
    const urls: string[] = [];
    const clock = { now: 1_000 };
    const unbind = bindPaddle(root, { devUrl: DEV_URL, navigate: (url) => urls.push(url), nowMs: () => clock.now });
    return { root, urls, clock, unbind, tap: () => pick<HTMLButtonElement>(root, 'button.paddle-icon').click() };
  }

  it('bindPaddle_nineTaps_doesNotNavigateAndKeepsDomUnchanged', () => {
    const { root, urls, tap } = setup();
    const before = root.innerHTML;
    for (let i = 0; i < 9; i += 1) {
      tap();
    }
    expect(urls).toEqual([]);
    expect(root.innerHTML).toBe(before);
  });

  it('bindPaddle_tenTapsWithin5Seconds_navigatesToDevUrlOnce', () => {
    const { urls, clock, tap } = setup();
    for (let i = 0; i < 10; i += 1) {
      clock.now += 400;
      tap();
    }
    expect(urls).toEqual([DEV_URL]);
  });

  it('bindPaddle_tenthTapAt5000msBoundary_stillNavigates', () => {
    const { urls, clock, tap } = setup();
    tap();
    clock.now += 5_000;
    for (let i = 0; i < 9; i += 1) {
      tap();
    }
    expect(urls).toEqual([DEV_URL]);
  });

  it('bindPaddle_tenthTapAfter5Seconds_doesNotNavigateAndRestartsCount', () => {
    const { urls, clock, tap } = setup();
    for (let i = 0; i < 9; i += 1) {
      tap();
    }
    clock.now += 5_001;
    tap();
    expect(urls).toEqual([]);
    for (let i = 0; i < 9; i += 1) {
      tap();
    }
    expect(urls).toEqual([DEV_URL]);
  });

  it('bindPaddle_afterNavigation_countsFromOneAgain', () => {
    const { urls, tap } = setup();
    for (let i = 0; i < 10; i += 1) {
      tap();
    }
    for (let i = 0; i < 9; i += 1) {
      tap();
    }
    expect(urls).toEqual([DEV_URL]);
    tap();
    expect(urls).toEqual([DEV_URL, DEV_URL]);
  });

  it('bindPaddle_afterRerender_stillCountsBecauseClicksAreDelegated', () => {
    const { root, urls, tap } = setup();
    for (let i = 0; i < 5; i += 1) {
      tap();
    }
    root.replaceChildren(renderPaddleIcon());
    for (let i = 0; i < 5; i += 1) {
      tap();
    }
    expect(urls).toEqual([DEV_URL]);
  });

  it('bindPaddle_clickOnSvgInsideButton_isCounted', () => {
    const { root, urls } = setup();
    const svg = pick<SVGElement>(root, 'button.paddle-icon svg');
    for (let i = 0; i < 10; i += 1) {
      svg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    expect(urls).toEqual([DEV_URL]);
  });

  it('bindPaddle_clickOnOtherElement_isNotCounted', () => {
    const { root, urls } = setup();
    const other = document.createElement('button');
    other.dataset['action'] = 'logout';
    root.append(other);
    for (let i = 0; i < 10; i += 1) {
      other.click();
    }
    expect(urls).toEqual([]);
  });

  it('bindPaddle_afterUnbind_doesNotNavigate', () => {
    const { urls, tap, unbind } = setup();
    unbind();
    for (let i = 0; i < 10; i += 1) {
      tap();
    }
    expect(urls).toEqual([]);
  });

  it('bindPaddle_tenTaps_doesNotTouchLocalStorage', () => {
    window.localStorage.setItem('login-state-probe', 'keep');
    const { tap } = setup();
    const before = JSON.stringify(Object.entries(window.localStorage).sort());
    for (let i = 0; i < 10; i += 1) {
      tap();
    }
    expect(JSON.stringify(Object.entries(window.localStorage).sort())).toBe(before);
  });
});
