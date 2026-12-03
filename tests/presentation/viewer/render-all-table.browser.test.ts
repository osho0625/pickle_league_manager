import { afterEach, describe, expect, it } from 'vitest';
import { ViewerHomeQuery, type AllView } from '@/application/viewer/viewer-home-query';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { CurrentRound } from '@/domain/schedule/current-round';
import { EventSettings } from '@/domain/schedule/event-settings';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import { renderAllTable } from '@/presentation/viewer/render-all-table';
import { buildEvent, buildMatchTable, buildRoster, buildSnapshot, name, type MatchSpec } from '../../support/domain-builders';
import { cleanupDom, mountRoot, must } from '../../support/browser-dom';

afterEach(() => {
  cleanupDom();
});

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());
/** R1 に全員が出場する8名（休憩者なしの行を作るための名簿）。 */
const PLAYING_EIGHT = ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村'];
const NINE_WITH_KOBAYASHI = [...PLAYING_EIGHT, '小林'];

function viewOf(options: { currentRound?: number; courtCount?: number; roster?: readonly string[]; specs?: readonly MatchSpec[] } = {}): AllView {
  const table = options.specs === undefined ? undefined : buildMatchTable(options.specs);
  if (options.courtCount === undefined && table === undefined) {
    return query.buildAll(buildSnapshot({ currentRound: options.currentRound ?? 2, roster: buildRoster(options.roster ?? NINE_WITH_KOBAYASHI) }));
  }
  const matchTable = table ?? buildMatchTable();
  const event = buildEvent({
    roster: buildRoster(options.roster ?? NINE_WITH_KOBAYASHI),
    settings: EventSettings.of(TimeOfDay.of(19, 25), 8, options.courtCount ?? 6),
    currentRound: CurrentRound.of(options.currentRound ?? 2, matchTable.roundCount()),
  });
  return query.buildAll(EventSnapshot.of(event, matchTable));
}

function draw(view: AllView, selected: string | null = null): HTMLElement {
  const root = mountRoot();
  root.append(renderAllTable(view, selected === null ? null : name(selected)));
  return root;
}

const rows = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('tbody > tr')];
const cellsOf = (row: HTMLElement): HTMLElement[] => [...row.querySelectorAll<HTMLElement>('td')];

describe('renderAllTable: 領域と見出し行', () => {
  it('renderAllTable_returnsScrollRegionWithAccessibleAttributes', () => {
    const root = draw(viewOf());
    const region = must(root, '#all-region');
    expect(region.getAttribute('role')).toBe('region');
    expect(region.getAttribute('aria-label')).toBe('全コート一覧');
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(region.dataset['scrollRegion']).toBe('true');
    expect(region.querySelectorAll('table.all-table')).toHaveLength(1);
  });

  it.each([
    [2, ['A', 'B']],
    [6, ['A', 'B', 'C', 'D', 'E', 'F']],
  ])('renderAllTable_courtCount%d_headerHasCornerCourtColumnsAndRestColumn', (courtCount, letters) => {
    const root = draw(viewOf({ courtCount }));
    const headers = [...root.querySelectorAll<HTMLElement>('thead th')];
    expect(headers.map((th) => th.textContent)).toEqual(['ラウンド', ...letters, '休憩']);
    expect(headers.every((th) => th.getAttribute('scope') === 'col')).toBe(true);
    expect(must(root, 'thead th.corner').textContent).toBe('ラウンド');
    expect(root.querySelectorAll('thead th.court-col')).toHaveLength(courtCount);
  });
});

describe('renderAllTable: ラウンドの行とコートのマス', () => {
  it('renderAllTable_withSampleTable_showsOneRowPerRoundWithRoundNumberAndTime', () => {
    const root = draw(viewOf({ courtCount: 2 }));
    expect(rows(root).map((row) => row.dataset['round'])).toEqual(['1', '2', '3']);
    rows(root).forEach((row, index) => {
      const head = must(row, 'th.round-head');
      expect(head.getAttribute('scope')).toBe('row');
      expect(must(head, '.round-no').textContent).toBe(`R${index + 1}`);
      expect(must(head, '.round-time').textContent).toMatch(/^\d{2}:\d{2}$/);
    });
    expect(rows(root).map((row) => must(row, '.round-time').textContent)).toEqual(['19:25', '19:33', '19:41']);
  });

  it('renderAllTable_courtCell_showsPair1VersusPair2', () => {
    const root = draw(viewOf({ courtCount: 2 }));
    const first = cellsOf(rows(root)[0]!)[0]!;
    expect([...first.querySelectorAll('.pair')].map((pair) => pair.textContent)).toEqual(['山田・佐藤', '鈴木・高橋']);
    expect(must(first, '.vs').textContent).toBe('対');
    const second = cellsOf(rows(root)[0]!)[1]!;
    expect([...second.querySelectorAll('.pair')].map((pair) => pair.textContent)).toEqual(['田中・伊藤', '渡辺・中村']);
  });

  it('renderAllTable_openSlot_showsOpenTextInOpenElement', () => {
    const root = draw(viewOf({ courtCount: 2 }));
    const opens = root.querySelectorAll('.open');
    expect(opens).toHaveLength(1);
    expect(opens[0]!.textContent).toBe('OPEN');
    expect(cellsOf(rows(root)[1]!)[1]!.contains(opens[0]!)).toBe(true);
  });

  it('renderAllTable_courtsNotUsedInTable_showEmDashCells', () => {
    const root = draw(viewOf());
    const cells = cellsOf(rows(root)[0]!);
    expect(cells).toHaveLength(7);
    expect(cells.slice(2, 6).map((cell) => cell.textContent)).toEqual(['—', '—', '—', '—']);
    expect(cells[0]!.textContent).not.toBe('—');
  });

  it('renderAllTable_whenCourtAIsUnusedInARound_keepsColumnAlignmentWithDash', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'B', ['山田', '鈴木'], ['田中', '渡辺']],
    ];
    const root = draw(viewOf({ courtCount: 2, specs, currentRound: 1 }));
    const second = cellsOf(rows(root)[1]!);
    expect(second[0]!.textContent).toBe('—');
    expect(second[1]!.textContent).toContain('山田・鈴木');
  });
});

describe('renderAllTable: 休憩のマス', () => {
  it('renderAllTable_restPlayers_areListedInRestColumnSeparatedByJapaneseComma', () => {
    const root = draw(viewOf({ courtCount: 2, roster: [...NINE_WITH_KOBAYASHI, '加藤'] }));
    expect(must(rows(root)[0]!, 'td.rest-cell').textContent).toBe('小林、加藤');
    expect(must(rows(root)[1]!, 'td.rest-cell').textContent).toBe('中村、小林、加藤');
  });

  it('renderAllTable_roundWithoutRestPlayers_showsNoRestText', () => {
    const root = draw(viewOf({ courtCount: 2, roster: PLAYING_EIGHT }));
    expect(must(rows(root)[0]!, 'td.rest-cell').textContent).toBe('休憩者なし');
    expect(must(rows(root)[0]!, 'td.rest-cell .sub').textContent).toBe('休憩者なし');
  });
});

describe('renderAllTable: 現在ラウンドと自分の名前', () => {
  it('renderAllTable_currentRound_marksOnlyThatRowWithAttributesAndTriangle', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    expect(rows(root).map((row) => row.dataset['current'])).toEqual(['false', 'true', 'false']);
    const current = must(root, 'tr[data-current="true"]');
    expect(current.getAttribute('aria-current')).toBe('true');
    expect(must(current, '.now-mark').textContent).toBe('▶');
    expect(must(current, '.now-mark').getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelectorAll('[aria-current]')).toHaveLength(1);
    expect(root.querySelectorAll('.now-mark')).toHaveLength(1);
    expect(root.textContent).not.toContain('今ここ');
  });

  it('renderAllTable_whenNotStarted_hasNoCurrentRowAndNoMark', () => {
    const root = draw(viewOf({ currentRound: 0, courtCount: 2 }));
    expect(root.querySelector('[data-current="true"]')).toBeNull();
    expect(root.querySelector('.now-mark')).toBeNull();
    expect(root.querySelector('[aria-current]')).toBeNull();
  });

  it('renderAllTable_withSelectedName_marksNameInCourtCellsAndRestCell', () => {
    const root = draw(viewOf({ courtCount: 2 }), '山田');
    const selves = [...root.querySelectorAll<HTMLElement>('[data-self="true"]')];
    expect(selves.map((element) => element.textContent)).toEqual(['山田', '山田', '山田']);
    expect(selves.every((element) => element.classList.contains('me') && element.closest('td.court-cell') !== null)).toBe(true);
    const restRoot = draw(viewOf({ courtCount: 2 }), '小林');
    expect([...restRoot.querySelectorAll('td.rest-cell [data-self="true"]')].map((element) => element.textContent)).toEqual(['小林', '小林', '小林']);
  });

  it('renderAllTable_withoutSelection_marksNothing', () => {
    expect(draw(viewOf({ courtCount: 2 })).querySelector('[data-self]')).toBeNull();
  });
});

describe('renderAllTable: 規模と安全性', () => {
  it('renderAllTable_thirtyRoundsAndSixCourts_rendersEveryCell', () => {
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const specs: MatchSpec[] = [];
    for (let round = 1; round <= 30; round += 1) {
      letters.forEach((court, index) => {
        const base = (round * 6 + index) * 4;
        specs.push([round, court, [`選手${base}`, `選手${base + 1}`], [`選手${base + 2}`, `選手${base + 3}`]]);
      });
    }
    const view = query.buildAll(buildSnapshot({ currentRound: 15, specs, roster: buildRoster(['山田']) }));
    const root = draw(view);
    expect(rows(root)).toHaveLength(30);
    expect(root.querySelectorAll('td.court-cell')).toHaveLength(180);
    expect(root.querySelectorAll('thead th')).toHaveLength(8);
    expect(root.querySelectorAll('tr[data-current="true"]')).toHaveLength(1);
  });

  it('renderAllTable_withMarkupInNames_rendersAsText', () => {
    const specs: readonly MatchSpec[] = [[1, 'A', ['&lt;svg onload=1&gt;', '佐藤'], ['&lt;img src=x&gt;', '高橋']]];
    const root = draw(viewOf({ courtCount: 1, specs, currentRound: 1 }));
    expect(root.querySelector('svg')).toBeNull();
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('&lt;svg onload=1&gt;・佐藤');
  });
});
