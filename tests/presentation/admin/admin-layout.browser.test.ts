import { afterEach, describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { PracticeRound } from '@/domain/practice/practice-round';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { createDrumRoll } from '@/presentation/admin/drum-roll';
import { renderRoundCard } from '@/presentation/admin/render-practice-round';
import { renderParticipationToggle } from '@/presentation/admin/participation-toggle';
import { createPracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderRoster } from '@/presentation/admin/render-practice-roster';
import { MATCH_TAB_ITEMS, PRACTICE_TAB_ITEMS, renderBottomTabBar, renderTopTabs } from '@/presentation/admin/render-tab-bars';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

/** 読み込み済みの全スタイルシートから、セレクターに `fragment` を含む規則の数を数える。 */
function countRulesWithSelector(fragment: string): number {
  let count = 0;
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSStyleRule && rule.selectorText.includes(fragment)) {
        count += 1;
      }
    }
  }
  return count;
}

/** 固定表示の下部タブバーを、幅 `width` の枠の中で測れるよう、その枠に収めて描く。 */
function mountBottomBar(width: number, items: typeof MATCH_TAB_ITEMS, currentId: string): HTMLElement {
  const root = mountAdminRoot(width);
  root.style.position = 'relative';
  root.style.height = '120px';
  const bar = renderBottomTabBar(items, currentId, 'x');
  bar.style.position = 'absolute';
  root.append(bar);
  return bar;
}

describe('上部タブ（S-1・AC-002）', () => {
  it.each([360, 320])('topTabs_width%ipx_eachTabAtLeast48pxHighAndSplitEvenlyWithoutOverflow', (width) => {
    const root = mountAdminRoot(width);
    root.append(renderTopTabs('practice'));
    const nav = pick(root, 'nav.top-tabs');
    const tabs = [...nav.querySelectorAll<HTMLElement>('.top-tab')];
    expect(tabs).toHaveLength(2);
    for (const tab of tabs) {
      expect(sizeOf(tab).height).toBeGreaterThanOrEqual(48);
    }
    const [first, second] = tabs.map((tab) => sizeOf(tab).width);
    expect(Math.abs((first ?? 0) - (second ?? 1))).toBeLessThanOrEqual(1);
    expect(noHorizontalOverflow(nav)).toBe(true);
    expect(noHorizontalOverflow(root)).toBe(true);
  });

  it('topTabs_320px_selectedTabWithCheckMarkFitsInsideItsBox', () => {
    const root = mountAdminRoot(320);
    root.append(renderTopTabs('match'));
    const tabs = [...root.querySelectorAll<HTMLElement>('.top-tab')];
    for (const tab of tabs) {
      expect(tab.scrollWidth).toBeLessThanOrEqual(tab.clientWidth);
    }
  });

  it('topTabs_selected_hasCheckMarkAndReversedSurfaceOnlyOnSelected', () => {
    const root = mountAdminRoot();
    root.append(renderTopTabs('practice'));
    const [practice, match] = [...root.querySelectorAll<HTMLElement>('.top-tab')];
    expect(getComputedStyle(practice as HTMLElement, '::before').content).toContain('✓');
    expect(getComputedStyle(match as HTMLElement, '::before').content).not.toContain('✓');
    expect(getComputedStyle(practice as HTMLElement).backgroundColor).not.toBe(getComputedStyle(match as HTMLElement).backgroundColor);
  });
});

describe('下部タブバー（S-2・AC-021・022）', () => {
  it.each([
    ['match', MATCH_TAB_ITEMS, 'progress'],
    ['practice', PRACTICE_TAB_ITEMS, 'play'],
  ] as const)('bottomTabBar_%s_eachItemAtLeast56pxHigh', (_name, items, current) => {
    const bar = mountBottomBar(360, items, current);
    const tabs = [...bar.children] as HTMLElement[];
    expect(tabs.length).toBeGreaterThan(0);
    for (const tab of tabs) {
      expect(sizeOf(tab).height).toBeGreaterThanOrEqual(56);
    }
  });

  it('bottomTabBar_practiceAndMatch_sameLookForItemAndSelectedItem', () => {
    const match = mountBottomBar(360, MATCH_TAB_ITEMS, 'progress');
    const matchOn = getComputedStyle(pick(match, '.on'));
    const matchOff = getComputedStyle(pick(match, ':not(.on)'));
    const matchFont = [matchOff.fontSize, matchOff.fontWeight, matchOff.textAlign];
    const matchOnPaint = [matchOn.backgroundColor, matchOn.color];
    const matchMinHeight = matchOff.minHeight;
    cleanupAdminDom();
    const practice = mountBottomBar(360, PRACTICE_TAB_ITEMS, 'play');
    const practiceOn = getComputedStyle(pick(practice, '.on'));
    const practiceOff = getComputedStyle(pick(practice, ':not(.on)'));
    expect([practiceOff.fontSize, practiceOff.fontWeight, practiceOff.textAlign]).toEqual(matchFont);
    expect([practiceOn.backgroundColor, practiceOn.color]).toEqual(matchOnPaint);
    expect(practiceOff.minHeight).toBe(matchMinHeight);
    expect(practiceOff.borderTopWidth).toBe('0px');
  });

  it('bottomTabBar_practiceAndMatch_itemHeightsAreTheSameWithin1px_D046', () => {
    const matchHeight = sizeOf(pick(mountBottomBar(360, MATCH_TAB_ITEMS, 'progress'), ':not(.on)')).height;
    cleanupAdminDom();
    const practiceBar = mountBottomBar(360, PRACTICE_TAB_ITEMS, 'play');
    const practiceHeight = sizeOf(pick(practiceBar, ':not(.on)')).height;
    expect(Math.abs(matchHeight - practiceHeight)).toBeLessThanOrEqual(1);
  });
  it('bottomTabBar_practice320px_fourItemsDoNotWrapOrScrollHorizontally', () => {
    const bar = mountBottomBar(320, PRACTICE_TAB_ITEMS, 'settings');
    const tabs = [...bar.children] as HTMLElement[];
    expect(tabs).toHaveLength(4);
    for (const tab of tabs) {
      expect(sizeOf(tab).width).toBeCloseTo(80, 0);
      expect(tab.scrollWidth).toBeLessThanOrEqual(tab.clientWidth);
    }
    const label = pick(bar, '#practice-tab-settings');
    expect(sizeOf(label).height).toBeLessThanOrEqual(80);
    expect(noHorizontalOverflow(bar)).toBe(true);
  });
});

const SHORT_ID = '11111111-1111-4111-8111-111111111111';
const LONG_ID = '22222222-2222-4222-8222-222222222222';
/** 名簿の一覧（名前の長さを変えた2人）を、幅 `width` の枠に描く。 */
function mountRoster(width: number, participating: boolean, longName = 'あ'.repeat(20)): HTMLElement {
  const root = mountAdminRoot(width);
  const shortMember = PracticeMember.of(MemberId.of(SHORT_ID), PracticeMemberName.of('あさひ'), 'FEMALE');
  const longMember = PracticeMember.of(MemberId.of(LONG_ID), PracticeMemberName.of(longName), 'MALE');
  const members = participating ? [shortMember.withParticipation('Participating'), longMember.withParticipation('Participating')] : [shortMember, longMember];
  root.append(renderRoster({ roster: PracticeRoster.restore(members), settings: MemberSettingsBook.empty(), ui: createPracticeUiState() }));
  return root;
}
describe('参加トグル（S-3・AC-027）', () => {
  const member = PracticeMember.of(MemberId.of(SHORT_ID), PracticeMemberName.of('あさひ'), 'FEMALE');
  function mountToggle(on: boolean): HTMLElement {
    const root = mountAdminRoot();
    root.append(renderParticipationToggle(on ? member.withParticipation('Participating') : member));
    return root;
  }
  it('toggle_tapArea_atLeast64by48px', () => {
    const toggle = pick(mountToggle(false), 'button.toggle');
    expect(sizeOf(toggle).width).toBeGreaterThanOrEqual(64);
    expect(sizeOf(toggle).height).toBeGreaterThanOrEqual(48);
  });
  it('toggle_trackIs52by30px_andThumbIs22px', () => {
    const root = mountToggle(false);
    expect(sizeOf(pick(root, '.toggle__track'))).toEqual({ width: 52, height: 30 });
    expect(sizeOf(pick(root, '.toggle__thumb'))).toEqual({ width: 22, height: 22 });
  });
  it('toggle_on_thumbMovesRightByTrackTravelAndThumbStaysInsideTrack', () => {
    const offRoot = mountToggle(false);
    const offThumb = pick(offRoot, '.toggle__thumb').getBoundingClientRect();
    const offTrack = pick(offRoot, '.toggle__track').getBoundingClientRect();
    cleanupAdminDom();
    const onRoot = mountToggle(true);
    const onThumb = pick(onRoot, '.toggle__thumb').getBoundingClientRect();
    const onTrack = pick(onRoot, '.toggle__track').getBoundingClientRect();
    expect(offThumb.left - offTrack.left).toBeLessThan(onThumb.left - onTrack.left);
    expect(onThumb.left - offThumb.left - (onTrack.left - offTrack.left)).toBeCloseTo(22, 0);
    expect(onThumb.right).toBeLessThanOrEqual(onTrack.right);
  });
  it('toggle_onAndOff_differInTrackAndThumbColorAndOnlyOnHasCheckMark', () => {
    const off = mountToggle(false);
    const offTrack = getComputedStyle(pick(off, '.toggle__track')).backgroundColor;
    const offThumb = getComputedStyle(pick(off, '.toggle__thumb')).backgroundColor;
    expect(pick(off, '.toggle__thumb').textContent).toBe('');
    cleanupAdminDom();
    const on = mountToggle(true);
    expect(getComputedStyle(pick(on, '.toggle__track')).backgroundColor).not.toBe(offTrack);
    expect(getComputedStyle(pick(on, '.toggle__thumb')).backgroundColor).not.toBe(offThumb);
    expect(pick(on, '.toggle__thumb').textContent).toBe('✓');
  });
  it('toggle_button_hasNoVisibleBorderOrBackground', () => {
    const style = getComputedStyle(pick(mountToggle(false), 'button.toggle'));
    expect(style.borderTopWidth).toBe('0px');
    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  });
  it('adminCss_reducedMotion_disablesThumbTransition', () => {
    const found = [...document.styleSheets].some((sheet) =>
      [...sheet.cssRules].some(
        (rule) =>
          rule instanceof CSSMediaRule &&
          rule.conditionText.includes('prefers-reduced-motion') &&
          [...rule.cssRules].some((inner) => inner instanceof CSSStyleRule && inner.selectorText === '.toggle__thumb'),
      ),
    );
    expect(found).toBe(true);
  });
});
describe('アイコンボタンと名簿の行（S-4・AC-032）', () => {
  it.each([360, 320])('rosterRow_width%ipx_iconsAtLeast48pxAndDoNotOverlapNeighbors', (width) => {
    const root = mountRoster(width, true);
    for (const row of root.querySelectorAll<HTMLElement>('.practice-member')) {
      const icons = [...row.querySelectorAll<HTMLElement>('.icon-btn')];
      expect(icons).toHaveLength(3);
      for (const icon of icons) {
        expect(sizeOf(icon).width).toBeGreaterThanOrEqual(48);
        expect(sizeOf(icon).height).toBeGreaterThanOrEqual(48);
      }
      const rects = icons.map((icon) => icon.getBoundingClientRect());
      for (let i = 1; i < rects.length; i += 1) {
        expect((rects[i] as DOMRect).left).toBeGreaterThanOrEqual((rects[i - 1] as DOMRect).right);
      }
    }
  });
  it('iconButton_svg_is24px', () => {
    const svg = pick(mountRoster(360, false), '.icon-btn svg');
    expect(sizeOf(svg)).toEqual({ width: 24, height: 24 });
  });
  it.each([360, 320])('rosterRow_width%ipx_toggleNameAndThreeIconsStayOnOneLineWithoutHorizontalScroll', (width) => {
    const root = mountRoster(width, true);
    for (const row of root.querySelectorAll<HTMLElement>('.practice-member')) {
      const toggle = pick(row, '.toggle').getBoundingClientRect();
      const icons = [...row.querySelectorAll<HTMLElement>('.icon-btn')].map((icon) => icon.getBoundingClientRect());
      for (const icon of icons) {
        expect(icon.top).toBeLessThan(toggle.bottom);
        expect(icon.bottom).toBeGreaterThan(toggle.top);
        expect(icon.left).toBeGreaterThanOrEqual(toggle.right);
      }
      expect(noHorizontalOverflow(row)).toBe(true);
    }
    expect(noHorizontalOverflow(root)).toBe(true);
  });
  it('rosterRow_320pxWithTwentyCharacterName_nameWrapsInsideItsColumnAndRowStaysInsideTheCard', () => {
    const root = mountRoster(320, true);
    const rows = [...root.querySelectorAll<HTMLElement>('.practice-member')];
    const longRow = rows[1] as HTMLElement;
    const text = pick(longRow, '.practice-member__text');
    const rowRect = longRow.getBoundingClientRect();
    expect(sizeOf(text).width).toBeGreaterThan(0);
    expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
    expect(sizeOf(longRow).height).toBeGreaterThan(sizeOf(rows[0] as HTMLElement).height);
    for (const child of longRow.children) {
      expect(child.getBoundingClientRect().right).toBeLessThanOrEqual(rowRect.right + 0.5);
    }
  });
  it('rosterRow_isMinimum56pxHighAndItemHasTopBorder', () => {
    const root = mountRoster(360, false, 'ひろし');
    const row = pick(root, '.practice-member');
    expect(sizeOf(row).height).toBeGreaterThanOrEqual(56);
    expect(getComputedStyle(pick(root, 'li.practice-member-item')).borderTopWidth).toBe('1px');
    expect(getComputedStyle(row).flexWrap).toBe('nowrap');
  });
  it('iconButton_expanded_hasAccentBorderAndSurface', () => {
    const root = mountAdminRoot();
    const normal = pick(mountRoster(360, false, 'ひろし'), '.icon-btn');
    const normalStyle = getComputedStyle(normal);
    const border = normalStyle.borderTopColor;
    const background = normalStyle.backgroundColor;
    const expanded = normal.cloneNode(true) as HTMLElement;
    expanded.setAttribute('aria-expanded', 'true');
    root.append(expanded);
    expect(getComputedStyle(expanded).borderTopColor).not.toBe(border);
    expect(getComputedStyle(expanded).backgroundColor).not.toBe(background);
  });
});
describe('削除したスタイル（S-6）', () => {
  it.each(['.practice-tabs', '.practice-bulk', '.mode-select'])('adminCss_removedSelector_%s_hasNoRule', (fragment) => {
    expect(countRulesWithSelector(fragment)).toBe(0);
  });

  it('adminCss_headerButton_stillExistsForLogoutButton', () => {
    expect(countRulesWithSelector('.header-button')).toBeGreaterThan(0);
  });
});

const SCORE_IDS = [1, 2, 3, 4].map((n) => `${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`);
/** 4人（名前は引数）の1コートのラウンドカードを、幅 `width` の枠に描き、結果入力の1行を返す。 */
function mountScoreRow(width: number, names: readonly [string, string, string, string]): HTMLElement {
  const root = mountAdminRoot(width);
  const members = SCORE_IDS.map((id, index) => PracticeMember.of(MemberId.of(id), PracticeMemberName.of(names[index] as string), 'MALE'));
  const [a1, a2, b1, b2] = SCORE_IDS.map((id) => MemberId.of(id)) as [MemberId, MemberId, MemberId, MemberId];
  const match = PracticeMatch.of(1, [a1, a2], [b1, b2], undefined, '55555555-5555-4555-8555-555555555555');
  const round = PracticeRound.of(1, [a1, a2, b1, b2], [match], []);
  root.append(
    renderRoundCard({ round, roster: PracticeRoster.restore(members), isLatest: true, swapMode: false, swapFirst: null, onScore: () => undefined, reducedMotion: true }),
  );
  return pick(root, '.practice-score-row');
}
const SHORT_NAMES = ['あさひ', 'いずみ', 'うめ', 'えり'] as const;
const LONG_NAMES = ['あ'.repeat(12), 'い'.repeat(12), 'う'.repeat(12), 'え'.repeat(12)] as const;

describe('結果入力の1行（S-5・AC-050〜052）', () => {
  it('scoreRow_360px_fivePartsAreOnTheSameLine', () => {
    const row = mountScoreRow(360, SHORT_NAMES);
    const parts = [...row.children] as HTMLElement[];
    expect(parts).toHaveLength(5);
    const middles = parts.map((part) => part.getBoundingClientRect()).map((rect) => rect.top + rect.height / 2);
    const rowRect = row.getBoundingClientRect();
    for (const middle of middles) {
      expect(Math.abs(middle - (rowRect.top + rowRect.height / 2))).toBeLessThanOrEqual(1);
    }
    const lefts = parts.map((part) => part.getBoundingClientRect().left);
    expect([...lefts].sort((x, y) => x - y)).toEqual(lefts);
  });

  it.each([360, 320])('scoreRow_width%ipx_drumRollsAndVsStayAtTheSamePositionWhateverTheNameLength', (width) => {
    const positionsOf = (names: readonly [string, string, string, string]) => {
      const row = mountScoreRow(width, names);
      const rowRect = row.getBoundingClientRect();
      const centers = [1, 2, 3].map((index) => {
        const rect = (row.children[index] as HTMLElement).getBoundingClientRect();
        return rect.left - rowRect.left;
      });
      cleanupAdminDom();
      return centers;
    };
    const shortPositions = positionsOf(SHORT_NAMES);
    const longPositions = positionsOf(LONG_NAMES);
    shortPositions.forEach((position, index) => {
      expect(longPositions[index]).toBeCloseTo(position, 0);
    });
  });

  it('scoreRow_drumRollsAndVs_areCenteredInTheRow', () => {
    const row = mountScoreRow(360, LONG_NAMES);
    const rowRect = row.getBoundingClientRect();
    const first = (row.children[1] as HTMLElement).getBoundingClientRect();
    const last = (row.children[3] as HTMLElement).getBoundingClientRect();
    expect(Math.abs((first.left + last.right) / 2 - (rowRect.left + rowRect.width / 2))).toBeLessThanOrEqual(1);
  });

  it.each([360, 320])('scoreRow_width%ipx_longNamesAreShownInFullWithoutEllipsisAndWithoutHorizontalScroll', (width) => {
    const row = mountScoreRow(width, LONG_NAMES);
    const names = [...row.querySelectorAll<HTMLElement>('.practice-name')];
    expect(names.map((name) => name.textContent)).toEqual([...LONG_NAMES.slice(0, 2), ...LONG_NAMES.slice(2)]);
    for (const name of names) {
      const style = getComputedStyle(name);
      expect(style.textOverflow).not.toBe('ellipsis');
      expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
      const side = name.closest('.practice-side') as HTMLElement;
      expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(side.getBoundingClientRect().right + 0.5);
      expect(name.getBoundingClientRect().left).toBeGreaterThanOrEqual(side.getBoundingClientRect().left - 0.5);
    }
    expect(noHorizontalOverflow(row)).toBe(true);
    expect(noHorizontalOverflow(row.closest('#app') as HTMLElement)).toBe(true);
  });

  it('scoreRow_pairNames_areStackedOnePerLineAndAlignedTowardsTheCenter', () => {
    const row = mountScoreRow(360, SHORT_NAMES);
    const [sideA, sideB] = [pick(row, ".practice-side[data-side='A']"), pick(row, ".practice-side[data-side='B']")];
    for (const side of [sideA, sideB]) {
      const [upper, lower] = [...side.querySelectorAll<HTMLElement>('.practice-name')].map((name) => name.getBoundingClientRect());
      expect((upper as DOMRect).bottom).toBeLessThanOrEqual((lower as DOMRect).top + 0.5);
    }
    const sideARight = sideA.getBoundingClientRect().right;
    const sideBLeft = sideB.getBoundingClientRect().left;
    for (const name of sideA.querySelectorAll<HTMLElement>('.practice-name')) {
      expect(Math.abs(name.getBoundingClientRect().right - sideARight)).toBeLessThanOrEqual(1);
    }
    for (const name of sideB.querySelectorAll<HTMLElement>('.practice-name')) {
      expect(Math.abs(name.getBoundingClientRect().left - sideBLeft)).toBeLessThanOrEqual(1);
    }
    expect(getComputedStyle(pick(sideA, '.practice-pair')).textAlign).toBe('right');
    expect(getComputedStyle(pick(sideB, '.practice-pair')).textAlign).toBe('left');
  });

  it('scoreRow_drumRoll_keepsItsHeightAndUses56pxMinimumWidth', () => {
    const row = mountScoreRow(360, SHORT_NAMES);
    const inRow = pick(row, '.drum-roll');
    const alone = mountAdminRoot();
    const standalone = createDrumRoll({ label: 'x', value: null, reducedMotion: true, onCommit: () => undefined });
    alone.append(standalone.element);
    expect(sizeOf(inRow).height).toBe(sizeOf(standalone.element).height);
    expect(getComputedStyle(inRow).minWidth).toBe('56px');
    expect(sizeOf(inRow).width).toBeGreaterThanOrEqual(56);
  });
});
