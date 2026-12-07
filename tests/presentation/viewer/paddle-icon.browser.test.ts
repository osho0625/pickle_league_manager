import { afterEach, describe, expect, it } from 'vitest';
import { bindPaddle, renderPaddleIcon } from '@/presentation/viewer/paddle-icon';
import { cleanupDom, mountRoot, must } from '../../support/browser-dom';

afterEach(cleanupDom);

describe('renderPaddleIcon', () => {
  it('renderPaddleIcon_always_hasAccessibleNameAndSvg', () => {
    const root = mountRoot();
    root.append(renderPaddleIcon());
    const button = must<HTMLButtonElement>(root, 'button');
    expect(button.getAttribute('aria-label')).toBe('ピックルボール');
    expect(button.type).toBe('button');
    expect(button.querySelector('svg')).not.toBeNull();
  });
  it('renderPaddleIcon_always_hasTapAreaOf48pxOrMore', () => {
    const root = mountRoot();
    const header = document.createElement('header');
    header.className = 'common-header';
    header.append(renderPaddleIcon());
    root.append(header);
    const rect = must(root, 'button').getBoundingClientRect();
    expect(rect.width).toBeGreaterThanOrEqual(48);
    expect(rect.height).toBeGreaterThanOrEqual(48);
  });
});

describe('bindPaddle', () => {
  function setup(): { root: HTMLElement; urls: string[]; clock: { now: number }; tap: () => void } {
    const root = mountRoot();
    root.append(renderPaddleIcon());
    const urls: string[] = [];
    const clock = { now: 1_000 };
    bindPaddle(root, { navigate: (url) => urls.push(url), nowMs: () => clock.now, devUrl: '/dev/' });
    return { root, urls, clock, tap: () => must<HTMLButtonElement>(root, 'button').click() };
  }
  it('bindPaddle_tenTapsWithin5Seconds_navigatesToDevOnce', () => {
    const { urls, clock, tap } = setup();
    for (let i = 0; i < 10; i += 1) {
      clock.now += 400;
      tap();
    }
    expect(urls).toEqual(['/dev/']);
  });
  it('bindPaddle_nineTaps_doesNotNavigate', () => {
    const { urls, tap } = setup();
    for (let i = 0; i < 9; i += 1) {
      tap();
    }
    expect(urls).toEqual([]);
  });
  it('bindPaddle_tenthTapAfter5Seconds_doesNotNavigate', () => {
    const { urls, clock, tap } = setup();
    for (let i = 0; i < 9; i += 1) {
      tap();
    }
    clock.now += 5_001;
    tap();
    expect(urls).toEqual([]);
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
    expect(urls).toEqual(['/dev/']);
  });
  it('bindPaddle_clickOnOtherElement_isNotCounted', () => {
    const { root, urls } = setup();
    const other = document.createElement('button');
    other.dataset['action'] = 'open-picker';
    root.append(other);
    for (let i = 0; i < 10; i += 1) {
      other.click();
    }
    expect(urls).toEqual([]);
  });
});