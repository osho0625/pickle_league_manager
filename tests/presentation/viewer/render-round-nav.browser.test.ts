import { afterEach, describe, expect, it } from 'vitest';
import { resolveRoundNavigation, type RoundNavigation } from '@/application/viewer/round-navigation';
import { renderRoundNav } from '@/presentation/viewer/render-round-nav';
import { cleanupDom, contrastRatio, hasNoHorizontalOverflow, heightOf, mountRoot, must } from '../../support/browser-dom';

afterEach(cleanupDom);

const BACK_LABEL = '現在ラウンドに戻る';

function navigationOf(baseRound: number, pinnedRound: number | null, roundCount: number): RoundNavigation {
  return resolveRoundNavigation({ baseRound, pinnedRound, roundCount });
}

function mountNav(navigation: RoundNavigation, width = 360): HTMLElement {
  const root = mountRoot(width);
  root.append(renderRoundNav(navigation, BACK_LABEL));
  return root;
}

const prevOf = (root: HTMLElement): HTMLButtonElement => must<HTMLButtonElement>(root, '#round-nav-prev');
const nextOf = (root: HTMLElement): HTMLButtonElement => must<HTMLButtonElement>(root, '#round-nav-next');

describe('renderRoundNav: 先頭・途中・最後・ラウンド数1', () => {
  it('renderRoundNav_atFirstRound_disablesPreviousOnly', () => {
    const root = mountNav(navigationOf(1, null, 14));
    expect(prevOf(root).getAttribute('aria-disabled')).toBe('true');
    expect(nextOf(root).hasAttribute('aria-disabled')).toBe(false);
  });

  it('renderRoundNav_atMiddleRound_enablesBothButtons', () => {
    const root = mountNav(navigationOf(5, null, 14));
    expect(prevOf(root).hasAttribute('aria-disabled')).toBe(false);
    expect(nextOf(root).hasAttribute('aria-disabled')).toBe(false);
  });

  it('renderRoundNav_atLastRound_disablesNextOnly', () => {
    const root = mountNav(navigationOf(14, null, 14));
    expect(nextOf(root).getAttribute('aria-disabled')).toBe('true');
    expect(prevOf(root).hasAttribute('aria-disabled')).toBe(false);
  });

  it('renderRoundNav_withSingleRound_disablesBothButtons', () => {
    const root = mountNav(navigationOf(1, null, 1));
    expect(prevOf(root).getAttribute('aria-disabled')).toBe('true');
    expect(nextOf(root).getAttribute('aria-disabled')).toBe('true');
  });
});

describe('renderRoundNav: ボタンの属性', () => {
  it('renderRoundNav_withEnabledButtons_setsShowRoundActionRoundAndPin', () => {
    const root = mountNav(navigationOf(5, 7, 14));
    expect(prevOf(root).dataset['action']).toBe('show-round');
    expect(prevOf(root).dataset['round']).toBe('6');
    expect(prevOf(root).dataset['pin']).toBe('6');
    expect(nextOf(root).dataset['action']).toBe('show-round');
    expect(nextOf(root).dataset['round']).toBe('8');
    expect(nextOf(root).dataset['pin']).toBe('8');
  });

  it('renderRoundNav_whenTargetIsBaseRound_hasEmptyPin', () => {
    const fromBelow = mountNav(navigationOf(5, 4, 14));
    expect(nextOf(fromBelow).dataset['round']).toBe('5');
    expect(nextOf(fromBelow).dataset['pin']).toBe('');
    cleanupDom();
    const fromAbove = mountNav(navigationOf(5, 6, 14));
    expect(prevOf(fromAbove).dataset['round']).toBe('5');
    expect(prevOf(fromAbove).dataset['pin']).toBe('');
  });

  it('renderRoundNav_withDisabledButton_usesAriaDisabledWithoutActionOrDisabledAttribute', () => {
    const root = mountNav(navigationOf(1, null, 14));
    const previous = prevOf(root);
    expect(previous.hasAttribute('disabled')).toBe(false);
    expect(previous.disabled).toBe(false);
    expect(previous.hasAttribute('data-action')).toBe(false);
    expect(previous.hasAttribute('data-round')).toBe(false);
    expect(previous.hasAttribute('data-pin')).toBe(false);
  });

  it('renderRoundNav_buttons_areTypeButtonWithAccessibleNames', () => {
    const root = mountNav(navigationOf(5, null, 14));
    expect(prevOf(root).tagName).toBe('BUTTON');
    expect(prevOf(root).type).toBe('button');
    expect(prevOf(root).getAttribute('aria-label')).toBe('前のラウンド');
    expect(prevOf(root).textContent).toBe('← 前');
    expect(nextOf(root).type).toBe('button');
    expect(nextOf(root).getAttribute('aria-label')).toBe('次のラウンド');
    expect(nextOf(root).textContent).toBe('次 →');
  });

  it('renderRoundNav_group_hasRoleGroupAndLabel', () => {
    const root = mountNav(navigationOf(5, null, 14));
    const group = must(root, '.round-nav');
    expect(group.getAttribute('role')).toBe('group');
    expect(group.getAttribute('aria-label')).toBe('ラウンドの切り替え');
  });
});

describe('renderRoundNav: 無効のボタンの操作', () => {
  it('renderRoundNav_clickingDisabledButton_doesNothingAndKeepsFocus', () => {
    const root = mountNav(navigationOf(1, null, 14));
    let actionClicks = 0;
    root.addEventListener('click', (event) => {
      if ((event.target as HTMLElement).closest('[data-action]') !== null) {
        actionClicks += 1;
      }
    });
    const previous = prevOf(root);
    previous.focus();
    previous.click();
    expect(actionClicks).toBe(0);
    expect(document.activeElement).toBe(previous);
    expect(document.activeElement?.id).toBe('round-nav-prev');
  });

  it('renderRoundNav_disabledButton_canReceiveFocus', () => {
    const root = mountNav(navigationOf(14, null, 14));
    const next = nextOf(root);
    next.focus();
    expect(document.activeElement).toBe(next);
  });

  it('renderRoundNav_enabledButton_clickReachesActionDelegation', () => {
    const root = mountNav(navigationOf(5, null, 14));
    const actions: string[] = [];
    root.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (target !== null) {
        actions.push(`${target.dataset['action']}:${target.dataset['round']}`);
      }
    });
    nextOf(root).click();
    expect(actions).toEqual(['show-round:6']);
  });
});

describe('renderRoundNav: 位置の表示', () => {
  it('renderRoundNav_position_showsRoundOfCountWithHiddenLabel', () => {
    const root = mountNav(navigationOf(3, null, 14));
    const position = must(root, 'output.round-nav-position');
    expect(position.textContent).toBe('ラウンド 3 / 14');
    expect(must(position, '.visually-hidden').textContent).toBe('ラウンド ');
  });

  it('renderRoundNav_withPinnedRound_showsDisplayedRoundNotBase', () => {
    const root = mountNav(navigationOf(3, 9, 14));
    expect(must(root, 'output.round-nav-position').textContent).toBe('ラウンド 9 / 14');
  });
});

describe('renderRoundNav: 戻るボタン', () => {
  it('renderRoundNav_atBaseRound_hasNoBackButton', () => {
    const root = mountNav(navigationOf(3, null, 14));
    expect(root.querySelector('#round-nav-back')).toBeNull();
  });

  it('renderRoundNav_awayFromBase_hasBackButtonWithGivenNameAndAction', () => {
    const root = mountNav(navigationOf(3, 9, 14));
    const back = must<HTMLButtonElement>(root, '#round-nav-back');
    expect(back.textContent).toBe(BACK_LABEL);
    expect(back.type).toBe('button');
    expect(back.dataset['action']).toBe('show-round');
    expect(back.dataset['round']).toBe('3');
    expect(back.dataset['pin']).toBe('');
  });

  it('renderRoundNav_backButton_usesGivenLabel', () => {
    const root = mountRoot();
    root.append(renderRoundNav(navigationOf(3, 9, 14), '次の試合に戻る'));
    expect(must(root, '#round-nav-back').textContent).toBe('次の試合に戻る');
  });
});

describe('renderRoundNav: 大きさ・間隔・レイアウト', () => {
  it.each([360, 320])('renderRoundNav_at%spx_buttonsAreAtLeast48pxTall', (width) => {
    const root = mountNav(navigationOf(3, 9, 14), width);
    expect(heightOf(prevOf(root))).toBeGreaterThanOrEqual(48);
    expect(heightOf(nextOf(root))).toBeGreaterThanOrEqual(48);
    expect(heightOf(must(root, '#round-nav-back'))).toBeGreaterThanOrEqual(48);
  });

  it.each([360, 320])('renderRoundNav_at%spx_hasAtLeast8pxBetweenButtonsAndPosition', (width) => {
    const root = mountNav(navigationOf(3, null, 14), width);
    const previous = prevOf(root).getBoundingClientRect();
    const position = must(root, 'output.round-nav-position').getBoundingClientRect();
    const next = nextOf(root).getBoundingClientRect();
    expect(position.left - previous.right).toBeGreaterThanOrEqual(8);
    expect(next.left - position.right).toBeGreaterThanOrEqual(8);
  });

  it.each([360, 320])('renderRoundNav_at%spx_hasNoHorizontalScroll', (width) => {
    const root = mountNav(navigationOf(3, 9, 14), width);
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });

  it('renderRoundNav_buttonsAreAtLeast48pxWide', () => {
    const root = mountNav(navigationOf(3, null, 14), 320);
    expect(prevOf(root).getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
    expect(nextOf(root).getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
  });
});

describe('renderRoundNav: 文言と白テーマ', () => {
  it('renderRoundNav_text_neverContainsImaKoko', () => {
    const root = mountNav(navigationOf(3, 9, 14));
    expect(root.textContent).not.toContain('今ここ');
    expect(root.innerHTML).not.toContain('今ここ');
  });

  it('renderRoundNav_enabledButtons_haveAtLeast4_5ContrastAgainstWhiteBackground', () => {
    const root = mountNav(navigationOf(5, 6, 14));
    for (const button of [prevOf(root), nextOf(root), must(root, '#round-nav-back')]) {
      const style = getComputedStyle(button);
      expect(contrastRatio(style.color, style.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('renderRoundNav_disabledButton_looksDimmedByOpacity', () => {
    const root = mountNav(navigationOf(1, null, 14));
    expect(Number(getComputedStyle(prevOf(root)).opacity)).toBeLessThan(1);
    expect(Number(getComputedStyle(nextOf(root)).opacity)).toBe(1);
  });
});
