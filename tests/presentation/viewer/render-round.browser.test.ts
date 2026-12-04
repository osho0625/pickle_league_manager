import { afterEach, describe, expect, it } from 'vitest';
import { ViewerHomeQuery, type RoundView } from '@/application/viewer/viewer-home-query';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { CurrentRound } from '@/domain/schedule/current-round';
import { EventSettings } from '@/domain/schedule/event-settings';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import { renderRound } from '@/presentation/viewer/render-round';
import { buildEvent, buildMatchTable, buildRoster, buildSnapshot, name, type MatchSpec } from '../../support/domain-builders';
import { cleanupDom, contrastRatio, hasNoHorizontalOverflow, heightOf, mountRoot, must } from '../../support/browser-dom';

afterEach(() => {
  cleanupDom();
});

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());
const PLAYING_EIGHT = ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村'];
const NINE_WITH_KOBAYASHI = [...PLAYING_EIGHT, '小林'];

interface ViewOptions {
  readonly currentRound?: number;
  readonly pinned?: number | null;
  readonly courtCount?: number;
  readonly roster?: readonly string[];
  readonly specs?: readonly MatchSpec[];
}

function viewOf(options: ViewOptions = {}): RoundView {
  const pinned = options.pinned ?? null;
  const roster = buildRoster(options.roster ?? NINE_WITH_KOBAYASHI);
  if (options.courtCount === undefined && options.specs === undefined) {
    return query.buildRound(buildSnapshot({ currentRound: options.currentRound ?? 2, roster }), pinned);
  }
  const matchTable = options.specs === undefined ? buildMatchTable() : buildMatchTable(options.specs);
  const event = buildEvent({
    roster,
    settings: EventSettings.of(TimeOfDay.of(19, 25), 8, options.courtCount ?? 6),
    currentRound: CurrentRound.of(options.currentRound ?? 2, matchTable.roundCount()),
  });
  return query.buildRound(EventSnapshot.of(event, matchTable), pinned);
}

function draw(view: RoundView, selected: string | null = null, width = 360): HTMLElement {
  const root = mountRoot(width);
  root.append(renderRound(view, selected === null ? null : name(selected)));
  return root;
}

/** 実際の画面と同じ構造（左右16pxの余白を持つ main.viewer-main の中）に描く。幅に関わる試験で使う。 */
function drawLikeApp(view: RoundView, selected: string | null, width: number): HTMLElement {
  const root = mountRoot(width);
  const main = document.createElement('main');
  main.className = 'viewer-main';
  main.append(renderRound(view, selected === null ? null : name(selected)));
  root.append(main);
  return root;
}

const courtRows = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('tr.round-court')];
const cellTexts = (row: HTMLElement): (string | null)[] => [...row.children].map((cell) => cell.textContent);
const nameCells = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('td.name-cell')];
const longName = (index: number): string => `${'あ'.repeat(18)}${String(index).padStart(2, '0')}`;

/** 長い名前（20文字）が4人×4コート並ぶ表示データ。 */
function longNamesView(): RoundView {
  const specs: readonly MatchSpec[] = [
    [1, 'A', [longName(1), longName(2)], [longName(3), longName(4)]],
    [1, 'B', [longName(5), longName(6)], [longName(7), longName(8)]],
    [1, 'C', [longName(9), longName(10)], [longName(11), longName(12)]],
    [1, 'D', [longName(13), longName(14)], [longName(15), longName(16)]],
  ];
  return viewOf({ courtCount: 4, specs, currentRound: 1, roster: [longName(1)] });
}

/** 祖先に、横にスクロールできる領域（overflow-x が auto・scroll）が無いこと。 */
function hasNoScrollableAncestor(element: HTMLElement, stopAt: HTMLElement): boolean {
  for (let node: HTMLElement | null = element; node !== null && node !== stopAt.parentElement; node = node.parentElement) {
    const overflowX = getComputedStyle(node).overflowX;
    if (overflowX === 'auto' || overflowX === 'scroll') return false;
  }
  return true;
}

describe('renderRound: 構造', () => {
  it('renderRound_withCurrentRound_showsHeadingWithRoundNumberAndStartTime', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    const section = must(root, 'section.round-view');
    expect(section.dataset['round']).toBe('2');
    expect(must(section, 'h2.round-heading .round-no').textContent).toBe('R2');
    expect(must(section, 'h2.round-heading .round-time').textContent).toBe('19:33');
  });

  it('renderRound_courtRows_showPair1VersusPair2PerCourt', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2 }));
    const rows = courtRows(root);
    expect(rows.map((row) => row.dataset['court'])).toEqual(['A', 'B']);
    expect(cellTexts(rows[0]!)).toEqual(['コート A', '山田', '佐藤', 'vs', '鈴木', '高橋']);
    expect(cellTexts(rows[1]!)).toEqual(['コート B', '田中', '伊藤', 'vs', '渡辺', '中村']);
  });

  it('renderRound_courtBadge_hasCourtLetterWithHiddenCourtWord', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2 }));
    const badge = must(courtRows(root)[0]!, 'th .court-badge');
    expect(badge.textContent).toBe('コート A');
    expect(must(badge, '.visually-hidden').textContent).toBe('コート ');
  });

  it('renderRound_withDefaultCourtCount_showsUnusedCourtsWithDash', () => {
    const root = draw(viewOf({ currentRound: 1 }));
    const rows = courtRows(root);
    expect(rows).toHaveLength(6);
    expect(rows.slice(2).map((row) => must(row, 'td.unused-cell').textContent)).toEqual(['—', '—', '—', '—']);
    expect(rows.slice(2).map((row) => must(row, 'td.unused-cell').getAttribute('colspan'))).toEqual(['5', '5', '5', '5']);
    expect(rows[0]!.querySelector('td.name-cell')).not.toBeNull();
  });

  it('renderRound_whenFirstCourtIsUnusedInRound_keepsCourtOrderWithDash', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'B', ['山田', '鈴木'], ['田中', '渡辺']],
    ];
    const root = draw(viewOf({ courtCount: 2, specs, currentRound: 2 }));
    const rows = courtRows(root);
    expect(must(rows[0]!, 'td.unused-cell').textContent).toBe('—');
    expect(cellTexts(rows[1]!)).toEqual(['コート B', '山田', '鈴木', 'vs', '田中', '渡辺']);
  });

  it('renderRound_openSlot_showsOpenTextInOpenElement', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    const opens = root.querySelectorAll('.open');
    expect(opens).toHaveLength(1);
    expect(opens[0]!.textContent).toBe('OPEN');
    expect(opens[0]!.closest('td')).not.toBeNull();
    expect(courtRows(root)[1]!.contains(opens[0]!)).toBe(true);
  });

  it('renderRound_courtList_isOneTableWithCaptionAndColumnHeaders', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2 }));
    expect(root.querySelectorAll('table')).toHaveLength(1);
    const table = must(root, 'table.round-table');
    expect(must(table, 'caption').textContent).toBe('コートごとの組み合わせ');
    const headings = [...table.querySelectorAll('thead th[scope="col"]')].map((heading) => heading.textContent);
    expect(headings).toEqual(['コート', 'ペア1の1人目', 'ペア1の2人目', 'vs', 'ペア2の1人目', 'ペア2の2人目']);
    expect(table.querySelectorAll('tbody th[scope="row"]')).toHaveLength(2);
  });

  it('renderRound_courtRow_hasSixCellsWithOneNameEach', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    const rows = courtRows(root);
    expect(rows.map((row) => row.dataset['court'])).toEqual(['A', 'B']);
    for (const row of rows) {
      expect(row.children).toHaveLength(6);
      expect(row.querySelectorAll('td.name-cell')).toHaveLength(4);
      for (const cell of row.querySelectorAll('td.name-cell')) {
        expect(cell.textContent).not.toMatch(/[・、]/);
      }
    }
  });

  it('renderRound_vsCell_isVsAndNeverShowsTai', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2 }));
    expect([...root.querySelectorAll('td.vs-cell')].map((cell) => cell.textContent)).toEqual(['vs', 'vs']);
    expect(root.textContent).not.toContain('対');
  });

  it.each([360, 320])('renderRound_at%spx_unusedCourtRowHasSameHeightAsMatchRows', (width) => {
    const root = drawLikeApp(viewOf({ currentRound: 1 }), null, width);
    const heights = courtRows(root).map(heightOf);
    expect(heights).toHaveLength(6);
    for (const height of heights) {
      expect(Math.abs(height - heights[0]!)).toBeLessThanOrEqual(0.5);
    }
  });
});

describe('renderRound: 休憩者', () => {
  it('renderRound_restPlayers_areListedSeparatedByJapaneseComma', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2, roster: [...NINE_WITH_KOBAYASHI, '加藤'] }));
    expect(must(root, 'p.round-rest').textContent).toBe('休憩: 小林、加藤');
  });

  it('renderRound_withoutRestPlayers_showsNoRestText', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2, roster: PLAYING_EIGHT }));
    expect(must(root, 'p.round-rest').textContent).toBe('休憩者なし');
  });
});

describe('renderRound: 現在ラウンドの印と未開始', () => {
  it('renderRound_displayingCurrentRound_marksSectionWithAttributesAndTriangle', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    const section = must(root, 'section.round-view');
    expect(section.dataset['current']).toBe('true');
    expect(section.getAttribute('aria-current')).toBe('true');
    expect(must(section, '.now-mark').textContent).toBe('▶');
    expect(must(section, '.now-mark').getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelectorAll('[aria-current]')).toHaveLength(1);
    expect(root.textContent).not.toContain('今ここ');
  });

  it('renderRound_displayingPinnedOtherRound_hasNoCurrentMark', () => {
    const root = draw(viewOf({ currentRound: 2, pinned: 1, courtCount: 2 }));
    const section = must(root, 'section.round-view');
    expect(section.dataset['round']).toBe('1');
    expect(section.dataset['current']).toBe('false');
    expect(section.hasAttribute('aria-current')).toBe(false);
    expect(root.querySelector('.now-mark')).toBeNull();
  });

  it('renderRound_whenNotStarted_showsRound1WithNotStartedBadgeAndNoCurrentMark', () => {
    const root = draw(viewOf({ currentRound: 0, courtCount: 2 }));
    expect(must(root, 'section.round-view').dataset['round']).toBe('1');
    expect(must(root, 'h2 .badge').textContent).toBe('未開始（次のラウンド）');
    expect(root.querySelector('.now-mark')).toBeNull();
    expect(root.querySelector('[aria-current]')).toBeNull();
    expect(must(root, 'section.round-view').dataset['current']).toBe('false');
  });

  it('renderRound_whenNotStartedAndRound2IsPinned_hasNoNotStartedBadge', () => {
    const root = draw(viewOf({ currentRound: 0, pinned: 2, courtCount: 2 }));
    expect(must(root, 'section.round-view').dataset['round']).toBe('2');
    expect(root.querySelector('h2 .badge')).toBeNull();
  });

  it('renderRound_whenStarted_hasNoNotStartedBadge', () => {
    expect(draw(viewOf({ currentRound: 1, courtCount: 2 })).querySelector('h2 .badge')).toBeNull();
  });
});

describe('renderRound: 自分の名前の強調', () => {
  it('renderRound_withSelectedName_marksNameInCourtRows', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2 }), '山田');
    const selves = [...root.querySelectorAll<HTMLElement>('[data-self="true"]')];
    expect(selves.map((element) => element.textContent)).toEqual(['山田']);
    expect(selves[0]!.classList.contains('me')).toBe(true);
    expect(selves[0]!.closest('tr.round-court')).not.toBeNull();
    expect(selves[0]!.closest('td.name-cell')).not.toBeNull();
  });

  it('renderRound_withSelectedRestPlayer_marksNameInRestRow', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2 }), '小林');
    expect([...root.querySelectorAll('p.round-rest [data-self="true"]')].map((element) => element.textContent)).toEqual(['小林']);
  });

  it('renderRound_selectedName_isBoldUnderlinedAndHighContrast', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2 }), '山田');
    const me = must(root, '[data-self="true"]');
    const style = getComputedStyle(me);
    expect(Number(style.fontWeight)).toBeGreaterThanOrEqual(700);
    expect(style.textDecorationLine).toContain('underline');
    expect(contrastRatio(style.color, style.backgroundColor)).toBeGreaterThanOrEqual(7);
  });

  it('renderRound_withoutSelection_marksNothing', () => {
    expect(draw(viewOf({ currentRound: 1, courtCount: 2 })).querySelector('[data-self]')).toBeNull();
  });
});

describe('renderRound: 空状態と切替部品', () => {
  it('renderRound_withoutMatchTable_showsOnlyEmptyMessage', () => {
    const view = query.buildRound(buildSnapshot({ specs: null }));
    const root = draw(view);
    expect(root.textContent).toBe('試合表はまだ登録されていません');
    expect(must(root, 'p').getAttribute('role')).toBe('status');
    expect(root.querySelector('button')).toBeNull();
    expect(root.querySelector('.round-nav')).toBeNull();
  });

  it('renderRound_atBaseRound_hasRoundNavWithoutBackButton', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    expect(root.querySelectorAll('.round-nav')).toHaveLength(1);
    expect(root.querySelector('#round-nav-back')).toBeNull();
    expect(must(root, 'output.round-nav-position').textContent).toBe('ラウンド 2 / 3');
  });

  it('renderRound_atOtherRound_hasBackToCurrentRoundButton', () => {
    const root = draw(viewOf({ currentRound: 2, pinned: 3, courtCount: 2 }));
    const back = must(root, '#round-nav-back');
    expect(back.textContent).toBe('現在ラウンドに戻る');
    expect(back.dataset['round']).toBe('2');
    expect(back.dataset['pin']).toBe('');
    expect(must(root, 'output.round-nav-position').textContent).toBe('ラウンド 3 / 3');
  });

  it('renderRound_followsNavigationValuesWithoutRecalculating', () => {
    const view = viewOf({ currentRound: 2, courtCount: 2 });
    const root = draw(view);
    expect(must(root, '#round-nav-prev').dataset['round']).toBe(String(view.navigation?.previous?.round));
    expect(must(root, '#round-nav-next').dataset['round']).toBe(String(view.navigation?.next?.round));
  });
});

describe('renderRound: 規模・レイアウト・安全性', () => {
  it.each([360, 320])('renderRound_at%spx_withLongNames_hasNoHorizontalScrollAndNoScrollableTable', (width) => {
    const root = drawLikeApp(longNamesView(), longName(1), width);
    expect(courtRows(root)).toHaveLength(4);
    expect(hasNoHorizontalOverflow(root)).toBe(true);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    const table = must(root, 'table.round-table');
    expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth);
    expect(hasNoScrollableAncestor(table, root)).toBe(true);
  });

  it.each([360, 320])('renderRound_at%spx_openCellKeepsOpenBoxInsideCellOnOneLine', (width) => {
    const root = drawLikeApp(viewOf({ currentRound: 2, courtCount: 2 }), null, width);
    const open = must(root, '.open');
    const cell = must(root, 'td.name-cell:has(.open)');
    const style = getComputedStyle(open);
    expect(open.textContent).toBe('OPEN');
    expect(style.borderTopStyle).toBe('dashed');
    expect(Number.parseFloat(style.borderTopWidth)).toBeGreaterThanOrEqual(3);
    expect(style.whiteSpace).toBe('nowrap');
    expect(open.scrollHeight).toBeLessThanOrEqual(open.clientHeight);
    const box = open.getBoundingClientRect();
    const cellBox = cell.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(cellBox.left - 0.5);
    expect(box.right).toBeLessThanOrEqual(cellBox.right + 0.5);
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });

  it.each([360, 320])('renderRound_at%spx_longNamesKeepColumnWidthsAndRowHeightsAndFullText', (width) => {
    const root = drawLikeApp(longNamesView(), null, width);
    const rows = courtRows(root);
    const heights = rows.map(heightOf);
    for (const height of heights) {
      expect(Math.abs(height - heights[0]!)).toBeLessThanOrEqual(0.5);
    }
    const columnsOf = (row: HTMLElement): number[][] =>
      [...row.children].map((cell) => [cell.getBoundingClientRect().left, cell.getBoundingClientRect().right]);
    const first = columnsOf(rows[0]!);
    for (const row of rows) {
      columnsOf(row).forEach(([left, right], index) => {
        expect(Math.abs(left! - first[index]![0]!)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(right! - first[index]![1]!)).toBeLessThanOrEqual(0.5);
      });
    }
    const texts = nameCells(root).map((cell) => cell.textContent);
    expect(texts).toEqual(Array.from({ length: 16 }, (_, index) => longName(index + 1)));
    for (const name of root.querySelectorAll<HTMLElement>('.name')) {
      const style = getComputedStyle(name);
      expect(style.getPropertyValue('-webkit-line-clamp')).toBe('2');
      expect(style.overflow).toBe('hidden');
      expect(name.getBoundingClientRect().height).toBeLessThanOrEqual(Number.parseFloat(style.lineHeight) * 2 + 1);
    }
  });

  it('renderRound_nameCells_haveFullNameAsTitleExceptOpen', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    const cells = nameCells(root);
    expect(cells).toHaveLength(8);
    for (const cell of cells) {
      if (cell.querySelector('.open') !== null) {
        expect(cell.hasAttribute('title')).toBe(false);
      } else {
        expect(cell.getAttribute('title')).toBe(cell.textContent);
      }
    }
    const long = nameCells(draw(longNamesView()));
    expect(long.map((cell) => cell.getAttribute('title'))).toEqual(long.map((cell) => cell.textContent));
  });

  it('renderRound_tableText_isAtLeast16pxAndHighContrast', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    const targets = [...root.querySelectorAll<HTMLElement>('td.name-cell .name, td.vs-cell, .open')];
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) {
      expect(Number.parseFloat(getComputedStyle(target).fontSize)).toBeGreaterThanOrEqual(16);
    }
    const surface = getComputedStyle(must(root, 'section.round-view')).backgroundColor;
    const name = getComputedStyle(must(root, 'td.name-cell .name'));
    expect(contrastRatio(name.color, surface)).toBeGreaterThanOrEqual(4.5);
    const vs = getComputedStyle(must(root, 'td.vs-cell'));
    expect(contrastRatio(vs.color, surface)).toBeGreaterThanOrEqual(4.5);
    const cell = getComputedStyle(must(root, 'td.name-cell'));
    expect(contrastRatio(cell.borderTopColor, surface)).toBeGreaterThanOrEqual(3);
  });

  it.each([360, 320])('renderRound_at%spx_withStandardData_hasNoHorizontalScroll', (width) => {
    const root = draw(viewOf({ currentRound: 2, pinned: 1 }), '山田', width);
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });

  it('renderRound_thirtyRoundsAndSixCourts_rendersDisplayedRoundWithEveryCourt', () => {
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const specs: MatchSpec[] = [];
    for (let round = 1; round <= 30; round += 1) {
      letters.forEach((court, index) => {
        const base = (round * 6 + index) * 4;
        specs.push([round, court, [`選手${base}`, `選手${base + 1}`], [`選手${base + 2}`, `選手${base + 3}`]]);
      });
    }
    const snapshot = buildSnapshot({ currentRound: 15, specs, roster: buildRoster(['山田']) });
    const root = draw(query.buildRound(snapshot, 30));
    expect(courtRows(root)).toHaveLength(6);
    expect(nameCells(root)).toHaveLength(24);
    expect(must(root, 'output.round-nav-position').textContent).toBe('ラウンド 30 / 30');
    expect(must(root, 'section.round-view').dataset['round']).toBe('30');
  });

  it('renderRound_withMarkupInNames_rendersAsText', () => {
    const amp = String.fromCharCode(38);
    const svgName = `${amp}lt;svg onload=1${amp}gt;`;
    const imgName = `${amp}lt;img src=x${amp}gt;`;
    const specs: readonly MatchSpec[] = [[1, 'A', [svgName, '佐藤'], [imgName, '高橋']]];
    const root = draw(viewOf({ courtCount: 1, specs, currentRound: 1 }));
    expect(root.querySelector('svg')).toBeNull();
    expect(root.querySelector('img')).toBeNull();
    expect(nameCells(root).map((cell) => cell.textContent)).toEqual([svgName, '佐藤', imgName, '高橋']);
  });
});
