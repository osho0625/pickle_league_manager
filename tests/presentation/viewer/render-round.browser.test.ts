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
import { cleanupDom, contrastRatio, hasNoHorizontalOverflow, mountRoot, must } from '../../support/browser-dom';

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

const courtRows = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('li.round-court')];
const pairsOf = (row: HTMLElement): (string | null)[] => [...row.querySelectorAll('.pair')].map((pair) => pair.textContent);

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
    expect(pairsOf(rows[0]!)).toEqual(['山田・佐藤', '鈴木・高橋']);
    expect(must(rows[0]!, '.vs').textContent).toBe('対');
    expect(pairsOf(rows[1]!)).toEqual(['田中・伊藤', '渡辺・中村']);
  });

  it('renderRound_courtBadge_hasCourtLetterWithHiddenCourtWord', () => {
    const root = draw(viewOf({ currentRound: 1, courtCount: 2 }));
    const badge = must(courtRows(root)[0]!, '.court-badge');
    expect(badge.textContent).toBe('コート A');
    expect(must(badge, '.visually-hidden').textContent).toBe('コート ');
  });

  it('renderRound_withDefaultCourtCount_showsUnusedCourtsWithDash', () => {
    const root = draw(viewOf({ currentRound: 1 }));
    const rows = courtRows(root);
    expect(rows).toHaveLength(6);
    expect(rows.slice(2).map((row) => must(row, '.round-pairs').textContent)).toEqual(['—', '—', '—', '—']);
    expect(rows[0]!.querySelector('.pair')).not.toBeNull();
  });

  it('renderRound_whenFirstCourtIsUnusedInRound_keepsCourtOrderWithDash', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'B', ['山田', '鈴木'], ['田中', '渡辺']],
    ];
    const root = draw(viewOf({ courtCount: 2, specs, currentRound: 2 }));
    const rows = courtRows(root);
    expect(must(rows[0]!, '.round-pairs').textContent).toBe('—');
    expect(pairsOf(rows[1]!)).toEqual(['山田・鈴木', '田中・渡辺']);
  });

  it('renderRound_openSlot_showsOpenTextInOpenElement', () => {
    const root = draw(viewOf({ currentRound: 2, courtCount: 2 }));
    const opens = root.querySelectorAll('.open');
    expect(opens).toHaveLength(1);
    expect(opens[0]!.textContent).toBe('OPEN');
    expect(courtRows(root)[1]!.contains(opens[0]!)).toBe(true);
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
    expect(selves[0]!.closest('li.round-court')).not.toBeNull();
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
  it.each([360, 320])('renderRound_at%spx_withLongNames_hasNoHorizontalScroll', (width) => {
    const long = (index: number): string => `${'あ'.repeat(18)}${String(index).padStart(2, '0')}`;
    const specs: readonly MatchSpec[] = [
      [1, 'A', [long(1), long(2)], [long(3), long(4)]],
      [1, 'B', [long(5), long(6)], [long(7), long(8)]],
      [1, 'C', [long(9), long(10)], [long(11), long(12)]],
      [1, 'D', [long(13), long(14)], [long(15), long(16)]],
    ];
    const root = draw(viewOf({ courtCount: 4, specs, currentRound: 1, roster: [long(1)] }), long(1), width);
    expect(courtRows(root)).toHaveLength(4);
    expect(hasNoHorizontalOverflow(root)).toBe(true);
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
    expect(root.querySelectorAll('.pair')).toHaveLength(12);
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
    expect(root.textContent).toContain(`${svgName}・佐藤`);
  });
});
