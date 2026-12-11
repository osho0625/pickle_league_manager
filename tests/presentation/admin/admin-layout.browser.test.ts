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
import { renderRoundCard } from '@/presentation/admin/render-practice-round';
import { renderParticipationToggle } from '@/presentation/admin/participation-toggle';
import { createPracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderPlay } from '@/presentation/admin/render-practice-play';
import { renderPracticeModal } from '@/presentation/admin/render-practice-modal';
import { renderRoster } from '@/presentation/admin/render-practice-roster';
import { renderSettings } from '@/presentation/admin/render-practice-settings';
import { renderStandings } from '@/presentation/admin/render-practice-standings';
import { h } from '@/presentation/admin/dom';
import { renderIconButton } from '@/presentation/admin/icon-button';
import { renderPaddleIcon } from '@/presentation/admin/paddle-icon';
import { renderLogin, type LoginProps } from '@/presentation/admin/render-login';
import { MATCH_TAB_ITEMS, PRACTICE_TAB_ITEMS, renderBottomTabBar, renderModeToggle } from '@/presentation/admin/render-tab-bars';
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
  it('bottomTabBar_practice320px_fourItemsDoNotWrapOrScrollHorizontally', () => {
    const bar = mountBottomBar(320, PRACTICE_TAB_ITEMS, 'settings');
    const tabs = [...bar.children] as HTMLElement[];
    expect(tabs).toHaveLength(4);
    for (const tab of tabs) {
      expect(sizeOf(tab).width).toBeCloseTo(320 / 4, 0);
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
  root.append(renderRoster({ roster: PracticeRoster.restore(members), ui: createPracticeUiState() }));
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

  it.each(['.practice-score-row', '.practice-member.editing', '.practice-member-item > .practice-member-setting'])('adminCss_removedPracticeSelector_%s_hasNoRule_D029', (fragment) => {
    expect(countRulesWithSelector(fragment)).toBe(0);
  });

  it.each(['.drum-roll', 'table.practice-standings', '.practice-score', '.practice-round-ops', '.practice-pairs'])('adminCss_keptSelector_%s_stillHasARule_D029', (fragment) => {
    expect(countRulesWithSelector(fragment)).toBeGreaterThan(0);
  });

  it.each(['.top-tab', '.event-button', '.header-button', '.status-row', '.admin-header .row'])('adminCss_removedHeaderSelector_%s_hasNoRule_D027', (fragment) => {
    expect(countRulesWithSelector(fragment)).toBe(0);
  });
});

const PAIR_IDS = [1, 2, 3, 4].map((n) => `${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`);
const REST_ID = '66666666-6666-4666-8666-666666666666';
/** 4人（名前は引数）の1コートと休み1人のラウンドカードを、幅 `width` の枠（`.practice` の中）に描く。`pickedIndex` の人を入れ替えの1人目として選択中にする。 */
function mountNameButtons(width: number, names: readonly [string, string, string, string], pickedIndex: number | null = null): HTMLElement {
  const root = mountAdminRoot(width);
  const members = PAIR_IDS.map((id, index) => PracticeMember.of(MemberId.of(id), PracticeMemberName.of(names[index] as string), 'MALE'));
  const resting = PracticeMember.of(MemberId.of(REST_ID), PracticeMemberName.of('おり'), 'FEMALE');
  const [a1, a2, b1, b2] = PAIR_IDS.map((id) => MemberId.of(id)) as [MemberId, MemberId, MemberId, MemberId];
  const match = PracticeMatch.of(1, [a1, a2], [b1, b2], undefined, '55555555-5555-4555-8555-555555555555');
  const round = PracticeRound.of(1, [a1, a2, b1, b2, MemberId.of(REST_ID)], [match], [MemberId.of(REST_ID)]);
  const wrapper = h('div', { class: 'practice' });
  wrapper.append(
    renderRoundCard({
      round,
      roster: PracticeRoster.restore([...members, resting]),
      isLatest: true,
      swapFirst: pickedIndex === null ? null : (PAIR_IDS[pickedIndex] as string),
    }),
  );
  root.append(wrapper);
  return root;
}
const SHORT_NAMES = ['あさひ', 'いずみ', 'うめ', 'えり'] as const;
const LONG_NAMES = ['あ'.repeat(20), 'い'.repeat(20), 'う'.repeat(20), 'え'.repeat(20)] as const;

describe('対戦表の名前ボタン（C-6・AC-033・041）', () => {
  it.each([360, 320])('nameButtons_width%ipx_allAreAtLeast48pxHighAndNoHorizontalScroll', async (width) => {
    await setViewport(width);
    const root = mountNameButtons(width, SHORT_NAMES);
    const buttons = [...root.querySelectorAll<HTMLElement>('.practice-pairs .name-button')];
    expect(buttons).toHaveLength(4);
    for (const button of buttons) {
      expect(sizeOf(button).height).toBeGreaterThanOrEqual(48);
      expect(sizeOf(button).width).toBeGreaterThanOrEqual(48);
    }
    const rest = pick(root, '.practice-resting .name-button');
    expect(sizeOf(rest).height).toBeGreaterThanOrEqual(48);
    expect(sizeOf(rest).width).toBeGreaterThanOrEqual(48);
    expect(noHorizontalOverflow(root)).toBe(true);
  });

  it.each([360, 320])('nameButtons_width%ipx_twentyCharacterNamesWrapToAtMostTwoLinesAndStayInsideTheCard', async (width) => {
    await setViewport(width);
    const root = mountNameButtons(width, LONG_NAMES);
    const card = pick(root, '.court-card').getBoundingClientRect();
    for (const button of root.querySelectorAll<HTMLElement>('.practice-pairs .name-button')) {
      const style = getComputedStyle(button);
      const lineHeight = Number.parseFloat(style.lineHeight);
      const vertical = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom) + Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth);
      expect(sizeOf(button).height).toBeLessThanOrEqual(lineHeight * 2 + vertical + 0.5);
      expect(sizeOf(button).height).toBeGreaterThan(lineHeight + vertical);
      expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
      expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(card.right + 0.5);
      expect(button.getBoundingClientRect().left).toBeGreaterThanOrEqual(card.left - 0.5);
    }
    expect(noHorizontalOverflow(root)).toBe(true);
  });

  it('nameButtons_selected_isShownByCheckMarkThickBorderAndAriaPressedOnlyOnThatButton', async () => {
    await setViewport(360);
    const root = mountNameButtons(360, SHORT_NAMES, 1);
    const buttons = [...root.querySelectorAll<HTMLElement>('.practice-pairs .name-button')];
    const selected = buttons.filter((button) => button.getAttribute('aria-pressed') === 'true');
    expect(selected).toHaveLength(1);
    const [picked] = selected as [HTMLElement];
    expect(picked.textContent).toBe('いずみ');
    expect(getComputedStyle(picked, '::before').content).toContain('✓');
    expect(getComputedStyle(picked).borderTopWidth).toBe('3px');
    for (const other of buttons.filter((button) => button !== picked)) {
      expect(getComputedStyle(other, '::before').content).not.toContain('✓');
      expect(getComputedStyle(other).borderTopWidth).toBe('2px');
      expect(getComputedStyle(other).backgroundColor).not.toBe(getComputedStyle(picked).backgroundColor);
    }
  });
});

describe('対戦表の組み合わせの並び（C-6・AC-023〜025）', () => {
  it('pairs_width360px_pairAThenVsThenPairBAreStackedWithoutOverlap', async () => {
    await setViewport(360);
    const root = mountNameButtons(360, SHORT_NAMES);
    const [sideA, vs, sideB] = [pick(root, ".practice-side[data-side='A']"), pick(root, '.practice-pairs .practice-vs'), pick(root, ".practice-side[data-side='B']")].map((part) =>
      part.getBoundingClientRect(),
    ) as [DOMRect, DOMRect, DOMRect];
    expect(sideA.bottom).toBeLessThanOrEqual(vs.top + 0.5);
    expect(vs.bottom).toBeLessThanOrEqual(sideB.top + 0.5);
    expect(getComputedStyle(pick(root, '.practice-pairs')).gridTemplateColumns.split(' ')).toHaveLength(1);
    for (const side of [pick(root, ".practice-side[data-side='A']"), pick(root, ".practice-side[data-side='B']")]) {
      const [upper, lower] = [...side.querySelectorAll<HTMLElement>('.name-button')].map((name) => name.getBoundingClientRect()) as [DOMRect, DOMRect];
      expect(upper.bottom).toBeLessThanOrEqual(lower.top + 0.5);
    }
  });

  it('pairs_width600px_pairAVsPairBAreOnOneRowInThreeColumns', async () => {
    await setViewport(600);
    const root = mountNameButtons(560, SHORT_NAMES);
    const [sideA, vs, sideB] = [pick(root, ".practice-side[data-side='A']"), pick(root, '.practice-pairs .practice-vs'), pick(root, ".practice-side[data-side='B']")].map((part) =>
      part.getBoundingClientRect(),
    ) as [DOMRect, DOMRect, DOMRect];
    expect(sideA.right).toBeLessThanOrEqual(vs.left + 0.5);
    expect(vs.right).toBeLessThanOrEqual(sideB.left + 0.5);
    const middles = [sideA, vs, sideB].map((rect) => rect.top + rect.height / 2);
    expect(Math.abs((middles[0] as number) - (middles[2] as number))).toBeLessThanOrEqual(1);
    expect(Math.abs((middles[1] as number) - (middles[0] as number))).toBeLessThanOrEqual(1);
    expect(noHorizontalOverflow(root)).toBe(true);
  });

  it('pairs_card_hasNoScoreInputParts', async () => {
    await setViewport(360);
    const root = mountNameButtons(360, SHORT_NAMES);
    expect(root.querySelector('.drum-roll')).toBeNull();
    expect(root.querySelector('.practice-score-row')).toBeNull();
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
  it.each([1024, 360, 320])('tabBar_viewport%ipx_practiceFourItemsLieInsideTheColumnInOrderAndAreTappable', async (viewportWidth) => {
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
    expect(tabs).toHaveLength(4);
    expect(tabs.map((tab) => tab.textContent)).toEqual(['▶試合', '☰名簿', '⇄対戦設定', '▣QR']);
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

const LONG_TEAM_NAME = 'とても長いチームの名前のためのテスト用文字列'.repeat(3);
/** 共通ヘッダー（パドル・チーム名・切替・ログアウト）を、幅 `width` の列の中に描く。描画の関数は render-admin-app.ts の header と同じ部品を使う。 */
function mountHeader(width: number, teamName: string, mode: 'practice' | 'match' | 'unselected'): HTMLElement {
  const root = mountAdminRoot(width);
  const logout = renderIconButton({ icon: 'logout', label: 'ログアウト', id: 'admin-logout', action: 'logout', data: {} });
  logout.classList.add('header-logout');
  const header = h('header', { class: 'admin-header' }, [
    renderPaddleIcon(),
    h('div', { class: 'team-name', text: teamName, attrs: { title: teamName, 'aria-label': teamName } }),
    renderModeToggle(mode),
    logout,
  ]);
  root.append(header);
  return header;
}

describe('ヘッダー（C-4・AC-044〜050）', () => {
  it.each([1024, 360, 320])('header_viewport%ipx_isOneRowAtMost64pxHighWithoutOverlapOrOverflow', async (viewportWidth) => {
    await setViewport(viewportWidth);
    const header = mountHeader(columnWidth(viewportWidth), LONG_TEAM_NAME, 'practice');
    const headerRect = header.getBoundingClientRect();
    expect(headerRect.height).toBeLessThanOrEqual(64);
    const parts = [pick(header, '.paddle-icon'), pick(header, '.team-name'), ...header.querySelectorAll<HTMLElement>('.mode-toggle-option'), pick(header, '.header-logout')];
    expect(parts).toHaveLength(5);
    const rects = parts.map((part) => part.getBoundingClientRect());
    for (const rect of rects) {
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.left).toBeGreaterThanOrEqual(headerRect.left - 0.5);
      expect(rect.right).toBeLessThanOrEqual(headerRect.right + 0.5);
      expect(rect.top).toBeGreaterThanOrEqual(headerRect.top - 0.5);
      expect(rect.bottom).toBeLessThanOrEqual(headerRect.bottom + 0.5);
    }
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        expect(overlaps(rects[i] as DOMRect, rects[j] as DOMRect)).toBe(false);
      }
    }
    expect(noHorizontalOverflow(header)).toBe(true);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
  });

  it.each([1024, 360, 320])('header_viewport%ipx_modeToggleOptionsAndLogoutAreAtLeast48pxAndLogoutIsAtTheRightEnd', async (viewportWidth) => {
    await setViewport(viewportWidth);
    const header = mountHeader(columnWidth(viewportWidth), 'あさひクラブ', 'match');
    const headerRect = header.getBoundingClientRect();
    const options = [...header.querySelectorAll<HTMLElement>('.mode-toggle-option')];
    expect(options.map((option) => option.textContent)).toEqual(['練習', '交流戦']);
    for (const option of options) {
      expect(sizeOf(option).height).toBeGreaterThanOrEqual(48);
      expect(sizeOf(option).width).toBeGreaterThanOrEqual(48);
    }
    const logout = pick(header, '.header-logout');
    expect(sizeOf(logout).width).toBeGreaterThanOrEqual(48);
    expect(sizeOf(logout).height).toBeGreaterThanOrEqual(48);
    expect(headerRect.right - logout.getBoundingClientRect().right).toBeLessThanOrEqual(12 + 0.5);
    for (const part of [...options, logout]) {
      const rect = part.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      expect(hit !== null && (hit === part || part.contains(hit))).toBe(true);
    }
  });

  it('header_selectedOption_isShownByCheckMarkAndFillColorAndOnlyOneIsSelected', () => {
    const header = mountHeader(360, 'あさひクラブ', 'practice');
    const [practice, match] = [...header.querySelectorAll<HTMLElement>('.mode-toggle-option')] as [HTMLElement, HTMLElement];
    expect(getComputedStyle(practice, '::before').content).toContain('✓');
    expect(getComputedStyle(match, '::before').content).not.toContain('✓');
    expect(getComputedStyle(practice).backgroundColor).not.toBe(getComputedStyle(match).backgroundColor);
    expect(getComputedStyle(practice).color).not.toBe(getComputedStyle(match).color);
  });

  it('header_unselectedMode_noOptionHasTheCheckMark', () => {
    const header = mountHeader(360, 'あさひクラブ', 'unselected');
    for (const option of header.querySelectorAll<HTMLElement>('.mode-toggle-option')) {
      expect(getComputedStyle(option, '::before').content).not.toContain('✓');
    }
  });

  it('header_longTeamName_isOneLineWithEllipsisAndKeepsFullTextInTitle', () => {
    const header = mountHeader(320, LONG_TEAM_NAME, 'practice');
    const name = pick(header, '.team-name');
    const style = getComputedStyle(name);
    expect(style.textOverflow).toBe('ellipsis');
    expect(style.whiteSpace).toBe('nowrap');
    expect(style.overflow).toBe('hidden');
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    expect(sizeOf(name).height).toBeLessThan(40);
    expect(name.getAttribute('title')).toBe(LONG_TEAM_NAME);
  });

  it('header_isStickyAtTheTopOfTheScreen', () => {
    expect(getComputedStyle(mountHeader(360, 'あさひクラブ', 'practice')).position).toBe('sticky');
  });

  it('header_matchModeAndPracticeMode_haveTheSameHeightAndLayout', () => {
    const practiceHeight = sizeOf(mountHeader(360, 'あさひクラブ', 'practice')).height;
    cleanupAdminDom();
    const matchHeader = mountHeader(360, 'あさひクラブ', 'match');
    expect(sizeOf(matchHeader).height).toBeCloseTo(practiceHeight, 0);
  });
});

describe('ヘッダーのパドル（C-4・DD-PD-7・AC-033・034・036。幅 1024・360・320px）', () => {
  /** 部品の幅・高さの下限は min-width / min-height で保証する（CI のフォントで文字幅が縮んでも崩れない）。 */
  it.each([1024, 360, 320])('headerPaddle_viewport%ipx_isFirstAtTheLeftEndAndLogoutIsLastAtTheRightEndAndAllPartsAreAtLeast48px', async (viewportWidth) => {
    await setViewport(viewportWidth);
    const header = mountHeader(columnWidth(viewportWidth), 'あさひクラブ', 'practice');
    const headerRect = header.getBoundingClientRect();
    const paddle = pick(header, '.paddle-icon');
    const logout = pick(header, '.header-logout');
    const options = [...header.querySelectorAll<HTMLElement>('.mode-toggle-option')];
    expect([...header.children][0]).toBe(paddle);
    const paddleRect = paddle.getBoundingClientRect();
    for (const part of [pick(header, '.team-name'), ...options, logout]) {
      expect(paddleRect.right).toBeLessThanOrEqual(part.getBoundingClientRect().left + 0.01);
    }
    expect(paddleRect.left - headerRect.left).toBeLessThanOrEqual(12 + 0.5);
    for (const part of [paddle, ...options, logout]) {
      expect(sizeOf(part).width).toBeGreaterThanOrEqual(48);
      expect(sizeOf(part).height).toBeGreaterThanOrEqual(48);
    }
    const logoutRect = logout.getBoundingClientRect();
    for (const part of [paddle, pick(header, '.team-name'), ...options]) {
      expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(logoutRect.left + 0.01);
    }
    expect(headerRect.right - logoutRect.right).toBeLessThanOrEqual(12 + 0.5);
    for (const part of [paddle, ...options, logout]) {
      const rect = part.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      expect(hit !== null && (hit === part || part.contains(hit))).toBe(true);
    }
  });

  it.each([1024, 360, 320])('headerPaddle_viewport%ipx_teamNameKeepsAtLeast40pxAndHeaderStaysAtMost64pxWithoutHorizontalScroll', async (viewportWidth) => {
    await setViewport(viewportWidth);
    for (const mode of ['practice', 'match', 'unselected'] as const) {
      const header = mountHeader(columnWidth(viewportWidth), 'あさひクラブ', mode);
      expect(sizeOf(pick(header, '.team-name')).width).toBeGreaterThanOrEqual(40);
      expect(sizeOf(header).height).toBeLessThanOrEqual(64);
      expect(noHorizontalOverflow(header)).toBe(true);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
      cleanupAdminDom();
    }
  });

  it.each([1024, 360, 320])('headerPaddle_viewport%ipx_longTeamNameIsEllipsizedWithFullTextInTitleAndAriaLabelAndKeepsAtLeast40px', async (viewportWidth) => {
    await setViewport(viewportWidth);
    const header = mountHeader(columnWidth(viewportWidth), LONG_TEAM_NAME, 'match');
    const name = pick(header, '.team-name');
    expect(sizeOf(name).width).toBeGreaterThanOrEqual(40);
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    expect(getComputedStyle(name).textOverflow).toBe('ellipsis');
    expect(name.getAttribute('title')).toBe(LONG_TEAM_NAME);
    expect(name.getAttribute('aria-label')).toBe(LONG_TEAM_NAME);
  });

  it('headerPaddle_at360pxOrLess_tightensMarginsAndGapsAndAt361pxKeepsTheNormalValues', async () => {
    await setViewport(360);
    const tight = mountHeader(360, 'あさひクラブ', 'practice');
    const tightStyle = getComputedStyle(tight);
    expect([tightStyle.paddingLeft, tightStyle.paddingRight, tightStyle.columnGap]).toEqual(['4px', '8px', '4px']);
    expect(getComputedStyle(pick(tight, '.mode-toggle-option')).paddingLeft).toBe('8px');
    cleanupAdminDom();
    await setViewport(361);
    const normal = mountHeader(361, 'あさひクラブ', 'practice');
    const normalStyle = getComputedStyle(normal);
    expect([normalStyle.paddingLeft, normalStyle.paddingRight, normalStyle.columnGap]).toEqual(['12px', '12px', '8px']);
    expect(getComputedStyle(pick(normal, '.mode-toggle-option')).paddingLeft).toBe('10px');
  });

  it('headerPaddle_tapArea_isGuaranteedByMinWidthAndMinHeightOf48px', () => {
    const paddle = pick(mountHeader(360, 'あさひクラブ', 'practice'), '.paddle-icon');
    const style = getComputedStyle(paddle);
    expect(style.minWidth).toBe('48px');
    expect(style.minHeight).toBe('48px');
    expect(sizeOf(pick(paddle, 'svg'))).toEqual({ width: 28, height: 28 });
  });

  it('headerPaddle_look_isTransparentWithoutBorderAndNoOutlineOnFocusOrActive', () => {
    const paddle = pick(mountHeader(360, 'あさひクラブ', 'practice'), '.paddle-icon');
    const style = getComputedStyle(paddle);
    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(style.borderTopWidth).toBe('0px');
    expect(style.cursor).toBe('default');
    const before = [style.backgroundColor, style.borderTopWidth, style.color];
    paddle.focus();
    expect(document.activeElement).toBe(paddle);
    expect(getComputedStyle(paddle).outlineStyle).toBe('none');
    expect([getComputedStyle(paddle).backgroundColor, getComputedStyle(paddle).borderTopWidth, getComputedStyle(paddle).color]).toEqual(before);
    const activeRules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule && rule.selectorText.includes('.paddle-icon:active'));
    expect(activeRules.length).toBeGreaterThan(0);
    for (const rule of activeRules) {
      expect(rule.style.outlineStyle).toBe('none');
    }
  });
});

describe('練習の下部タブ 4 項目（QR を追加。D-011・D-012・AC-025・029）', () => {
  it.each([1024, 360, 320])('practiceTabBar_viewport%ipx_fourItemsAreAboutAQuarterWideAndTextIsNotClippedAndNoHorizontalScrollAndAtLeast56pxHigh', async (viewportWidth) => {
    await setViewport(viewportWidth);
    const root = mountAdminRoot(columnWidth(viewportWidth));
    const bar = renderBottomTabBar(PRACTICE_TAB_ITEMS, 'share', '練習メニュー');
    root.append(bar);
    const barRect = bar.getBoundingClientRect();
    const tabs = [...bar.children] as HTMLElement[];
    expect(tabs).toHaveLength(4);
    for (const tab of tabs) {
      expect(Math.abs(sizeOf(tab).width - barRect.width / 4)).toBeLessThanOrEqual(1);
      expect(sizeOf(tab).height).toBeGreaterThanOrEqual(56);
      expect(tab.scrollWidth).toBeLessThanOrEqual(tab.clientWidth);
    }
    expect(noHorizontalOverflow(bar)).toBe(true);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    const share = pick(bar, '#practice-tab-share');
    expect(share.getAttribute('aria-selected')).toBe('true');
    expect(share.getAttribute('data-view')).toBe('share');
    expect(share.getAttribute('aria-controls')).toBe('practice-panel');
  });
});

/** ログイン画面（A-LOGIN）を幅 `width` の列に描く。チーム名の長さと一覧の状態を変えられる。 */
function mountLogin(width: number, state: Pick<LoginProps, 'teams' | 'selectedTeamId'>): HTMLElement {
  const root = mountAdminRoot(width);
  root.append(
    renderLogin({
      description: { message: null, severity: null, lockSeconds: 0, canSubmit: false },
      teams: state.teams,
      selectedTeamId: state.selectedTeamId,
      pinInput: '',
      showPin: false,
      verifying: false,
    }),
  );
  return root;
}
const LONG_CHOICE_NAME = 'ア'.repeat(20);
const LOGIN_STATES: readonly (readonly [string, Pick<LoginProps, 'teams' | 'selectedTeamId'>])[] = [
  ['loadedWithSelection', { teams: { status: 'Loaded', options: [{ id: 'long', name: LONG_CHOICE_NAME }, { id: 'kpc', name: 'KPC' }] }, selectedTeamId: 'long' }],
  ['loadedWithoutSelection', { teams: { status: 'Loaded', options: [{ id: 'kpc', name: 'KPC' }] }, selectedTeamId: '' }],
  ['loading', { teams: { status: 'Loading', options: [] }, selectedTeamId: '' }],
  ['failed', { teams: { status: 'Failed', options: [] }, selectedTeamId: '' }],
  ['empty', { teams: { status: 'Loaded', options: [] }, selectedTeamId: '' }],
];
/** 'rgb(r, g, b)' の相対輝度（WCAG 2.x）。 */
function luminanceOfRgb(color: string): number {
  const channels = (/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color) ?? []).slice(1, 4).map((part) => {
    const value = Number(part) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
/** 2色のコントラスト比。 */
function contrastOf(a: string, b: string): number {
  const [light, dark] = [luminanceOfRgb(a), luminanceOfRgb(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

describe('ログインのチーム選択欄（D-019・D-020・AC-010。幅 360・320px）', () => {
  it.each(LOGIN_STATES.flatMap(([name, state]) => [360, 320].map((width) => [name, width, state] as const)))(
    'loginSelect_%s_width%ipx_isAtLeast56pxHighFitsInsideTheColumnAndHasNoHorizontalScroll',
    async (_name, width, state) => {
      await setViewport(width);
      const root = mountLogin(width, state);
      const select = pick(root, 'select.team-select');
      expect(getComputedStyle(select).minHeight).toBe('56px');
      expect(sizeOf(select).height).toBeGreaterThanOrEqual(56);
      const rootRect = root.getBoundingClientRect();
      expect(select.getBoundingClientRect().left).toBeGreaterThanOrEqual(rootRect.left);
      expect(select.getBoundingClientRect().right).toBeLessThanOrEqual(rootRect.right + 0.5);
      expect(noHorizontalOverflow(root)).toBe(true);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    },
  );

  it.each(['loading', 'failed', 'empty'])('loginSelect_disabledWhen_%s_keepsFullOpacityAndTextColorAndMeetsContrast_iOS', (name) => {
    const state = (LOGIN_STATES.find(([key]) => key === name) as (typeof LOGIN_STATES)[number])[1];
    const select = pick<HTMLSelectElement>(mountLogin(360, state), 'select.team-select');
    expect(select.disabled).toBe(true);
    const style = getComputedStyle(select);
    const probe = document.createElement('div');
    probe.style.color = 'var(--text)';
    document.body.append(probe);
    const textColor = getComputedStyle(probe).color;
    probe.remove();
    expect(style.opacity).toBe('1');
    expect(style.color).toBe(textColor);
    expect(style.webkitTextFillColor).toBe(textColor);
    expect(contrastOf(style.webkitTextFillColor, style.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    expect(style.borderTopWidth).toBe('2px');
    expect(contrastOf(style.borderTopColor, 'rgb(255, 255, 255)')).toBeGreaterThanOrEqual(3);
    expect(contrastOf(style.borderTopColor, style.backgroundColor)).toBeGreaterThanOrEqual(3);
  });

  it('loginSelect_enabled_hasWhiteBackgroundTextColorAndControlBorder', () => {
    const state = (LOGIN_STATES[0] as (typeof LOGIN_STATES)[number])[1];
    const select = pick<HTMLSelectElement>(mountLogin(360, state), 'select.team-select');
    expect(select.disabled).toBe(false);
    const style = getComputedStyle(select);
    expect(style.backgroundColor).toBe('rgb(255, 255, 255)');
    expect(contrastOf(style.color, style.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    expect(contrastOf(style.borderTopColor, style.backgroundColor)).toBeGreaterThanOrEqual(3);
    expect(style.borderTopWidth).toBe('2px');
  });

  it.each([360, 320])('loginSelected_width%ipx_twentyCharacterNameIsShownInFullWithinTheColumnAndWraps', async (width) => {
    await setViewport(width);
    const state = (LOGIN_STATES[0] as (typeof LOGIN_STATES)[number])[1];
    const root = mountLogin(width, state);
    const row = pick(root, '#team-selected');
    expect(row.hidden).toBe(false);
    expect(row.textContent).toBe(`選択中: ${LONG_CHOICE_NAME}`);
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    const rect = row.getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(root.getBoundingClientRect().left);
    expect(rect.right).toBeLessThanOrEqual(root.getBoundingClientRect().right + 0.5);
    const lineHeight = Number.parseFloat(getComputedStyle(row).lineHeight);
    // 折り返し本数はフォント依存（CI の Linux は日本語フォントが無く幅が変わる）。折り返し許可（overflow-wrap）と枠内収容を検証する。
    expect(rect.height).toBeGreaterThanOrEqual(lineHeight);
    expect(getComputedStyle(row).overflowWrap).toBe('anywhere');
    expect(noHorizontalOverflow(root)).toBe(true);
  });

  it('loginSelected_withoutSelection_isHiddenAndTakesNoSpace', () => {
    const state = (LOGIN_STATES[1] as (typeof LOGIN_STATES)[number])[1];
    const row = pick(mountLogin(360, state), '#team-selected');
    expect(row.hidden).toBe(true);
    expect(getComputedStyle(row).display).toBe('none');
  });

  it.each([360, 320])('loginReloadButton_width%ipx_isAtLeast48pxHighAndInsideTheColumn', async (width) => {
    await setViewport(width);
    const state = (LOGIN_STATES.find(([key]) => key === 'failed') as (typeof LOGIN_STATES)[number])[1];
    const root = mountLogin(width, state);
    const button = pick(root, '#team-choices-reload');
    expect(sizeOf(button).height).toBeGreaterThanOrEqual(48);
    expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(root.getBoundingClientRect().right + 0.5);
    expect(noHorizontalOverflow(root)).toBe(true);
  });
});

/** 練習用モーダルを幅 `viewportWidth` の画面で開く。名簿は `count` 人（⚙では相手のボタンが人数分並び、本体が長くなる）。 */
async function openPracticeModal(viewportWidth: number, kind: 'settings' | 'edit', count: number): Promise<HTMLDialogElement> {
  await setViewport(viewportWidth);
  const root = mountAdminRoot(columnWidth(viewportWidth));
  const members = Array.from({ length: count }, (_unused, index) =>
    PracticeMember.of(MemberId.of(`${(index + 1).toString(16).padStart(8, '0')}-1111-4111-8111-111111111111`), PracticeMemberName.of('あ'.repeat(20)), 'MALE'),
  );
  const first = (members[0] as PracticeMember).id.value;
  const ui = createPracticeUiState();
  if (kind === 'settings') {
    ui.settingsMemberId = first;
  } else {
    ui.editingMemberId = first;
    ui.editNameInput = 'あ'.repeat(20);
  }
  const dialog = renderPracticeModal({ roster: PracticeRoster.restore(members), settings: MemberSettingsBook.empty(), ui });
  if (dialog === null) {
    throw new Error('モーダルを作れません');
  }
  root.append(dialog);
  dialog.showModal();
  return dialog;
}

describe('練習用モーダルの寸法（D-028・C-5・AC-013〜016）', () => {
  it.each([1024, 360, 320])('practiceModal_viewport%ipx_longSettingsFitsTheScreenAndOnlyTheBodyScrolls', async (viewportWidth) => {
    const dialog = await openPracticeModal(viewportWidth, 'settings', 30);
    const rect = dialog.getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.right).toBeLessThanOrEqual(window.innerWidth + 0.5);
    expect(rect.top).toBeGreaterThanOrEqual(0);
    expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight + 0.5);
    expect(rect.height).toBeLessThanOrEqual(window.innerHeight * 0.85 + 0.5);
    const body = pick(dialog, '.practice-modal-body');
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    expect(getComputedStyle(body).overflowY).toBe('auto');
    expect(dialog.scrollHeight).toBeLessThanOrEqual(dialog.clientHeight);
    expect(noHorizontalOverflow(body)).toBe(true);
    expect(noHorizontalOverflow(dialog)).toBe(true);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
  });

  it.each([1024, 360, 320])('practiceModal_viewport%ipx_closeButtonIsAtLeast48pxAndStaysVisibleAfterScrollingTheBodyToTheEnd', async (viewportWidth) => {
    const dialog = await openPracticeModal(viewportWidth, 'settings', 30);
    const body = pick(dialog, '.practice-modal-body');
    body.scrollTop = body.scrollHeight;
    const close = pick(dialog, '#practice-modal-close');
    const closeRect = close.getBoundingClientRect();
    const dialogRect = dialog.getBoundingClientRect();
    expect(closeRect.height).toBeGreaterThanOrEqual(48);
    expect(closeRect.top).toBeGreaterThanOrEqual(dialogRect.top);
    expect(closeRect.bottom).toBeLessThanOrEqual(dialogRect.bottom + 0.5);
    expect(closeRect.left).toBeGreaterThanOrEqual(dialogRect.left);
    expect(closeRect.right).toBeLessThanOrEqual(dialogRect.right + 0.5);
    const hit = document.elementFromPoint(closeRect.left + closeRect.width / 2, closeRect.top + closeRect.height / 2);
    expect(hit !== null && (hit === close || close.contains(hit))).toBe(true);
    expect(closeRect.top).toBeGreaterThanOrEqual(body.getBoundingClientRect().bottom - 0.5);
  });

  it.each([360, 320])('practiceModal_viewport%ipx_editWithTwentyCharacterNameHasNoHorizontalScroll', async (viewportWidth) => {
    const dialog = await openPracticeModal(viewportWidth, 'edit', 2);
    expect(noHorizontalOverflow(pick(dialog, '.practice-modal-body'))).toBe(true);
    expect(noHorizontalOverflow(dialog)).toBe(true);
    expect(pick(dialog, '#practice-edit-name').getBoundingClientRect().right).toBeLessThanOrEqual(dialog.getBoundingClientRect().right);
  });

  it('practiceModal_background_isTheWhiteBgColorAndFooterHasTopBorder', async () => {
    const dialog = await openPracticeModal(360, 'settings', 3);
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--bg)';
    document.body.append(probe);
    const bg = getComputedStyle(probe).backgroundColor;
    probe.remove();
    expect(getComputedStyle(dialog).backgroundColor).toBe(bg);
    expect(getComputedStyle(dialog).paddingTop).toBe('0px');
    expect(getComputedStyle(dialog).overflow).toBe('hidden');
    expect(getComputedStyle(pick(dialog, '.practice-modal-footer')).borderTopWidth).toBe('2px');
  });

  it('practiceModal_pressedOtherButton_showsCheckMark', async () => {
    const dialog = await openPracticeModal(360, 'settings', 3);
    const button = pick(dialog, '.name-button');
    button.setAttribute('aria-pressed', 'true');
    expect(getComputedStyle(button, '::before').content).toContain('✓');
    button.setAttribute('aria-pressed', 'false');
    expect(getComputedStyle(button, '::before').content).not.toContain('✓');
  });

  it('practiceModal_notOpened_isNotDisplayed', () => {
    const root = mountAdminRoot(360);
    const members = [PracticeMember.of(MemberId.of(SHORT_ID), PracticeMemberName.of('あさひ'), 'FEMALE')];
    const ui = createPracticeUiState();
    ui.settingsMemberId = SHORT_ID;
    const dialog = renderPracticeModal({ roster: PracticeRoster.restore(members), settings: MemberSettingsBook.empty(), ui });
    if (dialog === null) {
      throw new Error('モーダルを作れません');
    }
    root.append(dialog);
    expect(dialog.open).toBe(false);
    expect(getComputedStyle(dialog).display).toBe('none');
  });

  it('practiceModal_settingsOpened_initialFocusIsTheFirstControlNotTheCloseButton', async () => {
    const dialog = await openPracticeModal(360, 'settings', 3);
    const firstControl = pick(dialog, 'button, input, select, textarea, a[href]');
    expect(firstControl.id).not.toBe('practice-modal-close');
    expect(pick(dialog, '.practice-modal-body').contains(firstControl)).toBe(true);
    expect(document.activeElement).toBe(firstControl);
  });

  it('practiceModal_editOpened_initialFocusIsTheNameField', async () => {
    const dialog = await openPracticeModal(360, 'edit', 2);
    expect(document.activeElement).toBe(pick(dialog, '#practice-edit-name'));
  });
});
