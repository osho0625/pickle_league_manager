import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { MemberId } from '@/domain/practice/member-id';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import { MemberSettingsBook } from '@/domain/practice/member-settings';
import { PracticeMatch } from '@/domain/practice/practice-match';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { PracticeRound } from '@/domain/practice/practice-round';
import { PracticeRoster } from '@/domain/practice/practice-roster';
import { createDrumRoll } from '@/presentation/admin/drum-roll';
import { renderRoundCard } from '@/presentation/admin/render-practice-round';
import { renderParticipationToggle } from '@/presentation/admin/participation-toggle';
import { createPracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderPlay } from '@/presentation/admin/render-practice-play';
import { renderRoster } from '@/presentation/admin/render-practice-roster';
import { renderSettings } from '@/presentation/admin/render-practice-settings';
import { renderStandings } from '@/presentation/admin/render-practice-standings';
import { MATCH_TAB_ITEMS, PRACTICE_TAB_ITEMS, renderBottomTabBar } from '@/presentation/admin/render-tab-bars';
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
  it('bottomTabBar_practice320px_threeItemsDoNotWrapOrScrollHorizontally', () => {
    const bar = mountBottomBar(320, PRACTICE_TAB_ITEMS, 'settings');
    const tabs = [...bar.children] as HTMLElement[];
    expect(tabs).toHaveLength(3);
    for (const tab of tabs) {
      expect(sizeOf(tab).width).toBeCloseTo(320 / 3, 0);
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

/** 画面（ビューポート）の幅を `width` にする。固定配置・最大幅の測定に使う。 */
async function setViewport(width: number): Promise<void> {
  await page.viewport(width, 800);
}
afterEach(async () => {
  await page.viewport(414, 896);
});
/** 2つの矩形が重なっているか（接しているだけは重なりでない）。 */
function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right - 0.01 && b.left < a.right - 0.01 && a.top < b.bottom - 0.01 && b.top < a.bottom - 0.01;
}
/** 列の幅（`.app` の最大 720px と画面の幅の小さい方）。 */
function columnWidth(viewportWidth: number): number {
  return Math.min(viewportWidth, 720);
}
/** 2つの矩形の境界の間（縦か横のどちらかで離れている距離。重なっていれば負）。 */
function gapBetween(a: DOMRect, b: DOMRect): number {
  const vertical = Math.max(a.top - b.bottom, b.top - a.bottom);
  const horizontal = Math.max(a.left - b.right, b.left - a.right);
  return Math.max(vertical, horizontal);
}

describe('追加フォームの部品の間隔（C-1・AC-001・002）', () => {
  it.each([1024, 360, 320])('addForm_viewport%ipx_partsDoNotOverlapAndGapsAreAtLeast8pxAndSizesAtLeast48px', async (viewportWidth) => {
    await setViewport(viewportWidth);
    const root = mountAdminRoot(columnWidth(viewportWidth));
    root.append(renderRoster({ roster: PracticeRoster.restore([]), ui: createPracticeUiState() }));
    const form = pick(root, 'form.practice-add-form');
    const chips = [...form.querySelectorAll<HTMLElement>('.gender-buttons .chip')];
    expect(chips).toHaveLength(3);
    const parts = [pick(form, 'input#practice-member-name'), ...chips, pick(form, '#practice-member-add')];
    const rects = parts.map((part) => part.getBoundingClientRect());
    for (const rect of rects) {
      expect(rect.height).toBeGreaterThanOrEqual(48);
      expect(rect.width).toBeGreaterThan(0);
    }
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        expect(overlaps(rects[i] as DOMRect, rects[j] as DOMRect)).toBe(false);
        expect(gapBetween(rects[i] as DOMRect, rects[j] as DOMRect)).toBeGreaterThanOrEqual(8 - 0.01);
      }
    }
    expect(noHorizontalOverflow(form)).toBe(true);
  });

  it('addForm_withErrorMessage_errorIsAtLeast8pxBelowTheAddButton', () => {
    const root = mountAdminRoot(360);
    const ui = createPracticeUiState();
    ui.rosterError = { kind: 'NameEmpty' } as unknown as typeof ui.rosterError;
    root.append(renderRoster({ roster: PracticeRoster.restore([]), ui }));
    const submit = pick(root, '#practice-member-add').getBoundingClientRect();
    const error = pick(root, 'form.practice-add-form p.err').getBoundingClientRect();
    expect(error.top - submit.bottom).toBeGreaterThanOrEqual(8 - 0.01);
  });

  it('adminCss_genderChip_isAtLeast48pxHigh', () => {
    const root = mountAdminRoot(360);
    root.append(renderRoster({ roster: PracticeRoster.restore([]), ui: createPracticeUiState() }));
    expect(getComputedStyle(pick(root, '.gender-buttons .chip')).minHeight).toBe('48px');
  });
});

describe('下部タブバーの幅と位置（C-2・AC-003・005）', () => {
  it.each([1024, 360, 320])('tabBar_viewport%ipx_practiceThreeItemsLieInsideTheColumnInOrderAndAreTappable', async (viewportWidth) => {
    await setViewport(viewportWidth);
    const root = mountAdminRoot(columnWidth(viewportWidth));
    const bar = renderBottomTabBar(PRACTICE_TAB_ITEMS, 'play', '練習メニュー');
    root.append(bar);
    const column = root.getBoundingClientRect();
    const barRect = bar.getBoundingClientRect();
    expect(barRect.left).toBeGreaterThanOrEqual(column.left - 0.5);
    expect(barRect.right).toBeLessThanOrEqual(column.right + 0.5);
    expect(barRect.width).toBeLessThanOrEqual(720 + 0.5);
    const tabs = [...bar.children] as HTMLElement[];
    expect(tabs).toHaveLength(3);
    let previousRight = barRect.left - 0.5;
    for (const tab of tabs) {
      const rect = tab.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual(previousRight);
      previousRight = rect.right - 0.5;
      expect(rect.left).toBeGreaterThanOrEqual(column.left - 0.5);
      expect(rect.right).toBeLessThanOrEqual(column.right + 0.5);
      expect(tab.scrollWidth).toBeLessThanOrEqual(tab.clientWidth);
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      expect(hit !== null && (hit === tab || tab.contains(hit))).toBe(true);
    }
  });

  it('tabBar_viewport1024px_isCenteredLikeTheColumnAt720px', async () => {
    await setViewport(1024);
    const root = mountAdminRoot(720);
    const bar = renderBottomTabBar(MATCH_TAB_ITEMS, 'progress', '運営メニュー');
    root.append(bar);
    const barRect = bar.getBoundingClientRect();
    const column = root.getBoundingClientRect();
    expect(barRect.width).toBeCloseTo(720, 0);
    expect(barRect.left).toBeCloseTo(column.left, 0);
  });

  it('tabBar_endOfContent_canBeScrolledAboveTheBar_AC005', async () => {
    await setViewport(360);
    const root = mountAdminRoot(360);
    const filler = document.createElement('div');
    filler.style.height = '2000px';
    const last = document.createElement('p');
    last.textContent = '末尾';
    root.append(filler, last, renderBottomTabBar(PRACTICE_TAB_ITEMS, 'play', '練習メニュー'));
    window.scrollTo(0, document.documentElement.scrollHeight);
    const barTop = pick(root, 'nav.tabbar').getBoundingClientRect().top;
    expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(barTop);
  });
});

describe('見出しの重なり（C-3・AC-004）', () => {
  const RECORD_ID = '33333333-3333-4333-8333-333333333333';
  function recordWithOneMember(): PracticeRecord {
    const added = PracticeRecord.empty().addMember('あさひ', 'FEMALE', MemberId.of(RECORD_ID));
    if (!added.ok) {
      throw new Error('setup');
    }
    return added.value.setAllParticipation(true);
  }
  /** 見出し（h2・h3・`.card-title`・`.field-label`）の下端が、直下の兄弟要素の上端以下であること。 */
  function expectHeadingsDoNotOverlapNext(root: HTMLElement): void {
    const headings = [...root.querySelectorAll<HTMLElement>('h2, h3, .card-title, .field-label')];
    expect(headings.length).toBeGreaterThan(0);
    for (const heading of headings) {
      const next = heading.nextElementSibling;
      if (next !== null) {
        expect(heading.getBoundingClientRect().bottom).toBeLessThanOrEqual(next.getBoundingClientRect().top + 0.5);
      }
    }
  }
  it.each([360, 320])('headings_width%ipx_playScreen_doNotOverlapTheNextPart', (width) => {
    const root = mountAdminRoot(width);
    root.append(renderPlay({ record: recordWithOneMember(), today: '2026-12-08', ui: createPracticeUiState() }));
    expectHeadingsDoNotOverlapNext(root);
  });
  it.each([360, 320])('headings_width%ipx_rosterScreen_doNotOverlapTheNextPart', (width) => {
    const root = mountAdminRoot(width);
    root.append(renderRoster({ roster: recordWithOneMember().roster, ui: createPracticeUiState() }));
    expectHeadingsDoNotOverlapNext(root);
  });
  it.each([360, 320])('headings_width%ipx_settingsScreen_doNotOverlapTheNextPart', (width) => {
    const root = mountAdminRoot(width);
    root.append(renderSettings({ rules: MatchupRules.allAllowed() }));
    expectHeadingsDoNotOverlapNext(root);
  });
  it.each([360, 320])('standingsCaption_width%ipx_hasHeightAndDoesNotOverlapTheFirstRow', (width) => {
    const root = mountAdminRoot(width);
    root.append(renderStandings({ rows: [{ name: 'あさひ', wins: 1, losses: 0, draws: 0, pointsFor: 11, pointsAgainst: 5, pointDiff: 6 }] }));
    const caption = pick(root, 'table.practice-standings caption').getBoundingClientRect();
    const firstRow = pick(root, 'table.practice-standings thead tr').getBoundingClientRect();
    expect(caption.height).toBeGreaterThan(0);
    expect(caption.bottom).toBeLessThanOrEqual(firstRow.top + 0.5);
    expect(getComputedStyle(pick(root, 'table.practice-standings caption')).lineHeight).not.toBe('0px');
  });
});
