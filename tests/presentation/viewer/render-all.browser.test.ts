import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { renderAll } from '@/presentation/viewer/render-all';
import { buildRoster, buildSnapshot, name, SAMPLE_ROSTER_LINES, type MatchSpec } from '../../support/domain-builders';
import { cleanupDom, contrastRatio, hasNoHorizontalOverflow, mountRoot, must } from '../../support/browser-dom';

afterEach(async () => {
  cleanupDom();
  await page.viewport(414, 896);
});

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());

function draw(options: { selected?: string | null; currentRound?: number; specs?: readonly MatchSpec[] | null; width?: number; extraResting?: boolean }): HTMLElement {
  const roster = options.extraResting === true ? buildRoster(SAMPLE_ROSTER_LINES[0], [...SAMPLE_ROSTER_LINES[1], '加藤']) : undefined;
  const snapshot = buildSnapshot({
    currentRound: options.specs === null ? 0 : (options.currentRound ?? 2),
    ...(options.specs === undefined ? {} : { specs: options.specs }),
    ...(roster === undefined ? {} : { roster }),
  });
  const selected = options.selected === undefined || options.selected === null ? null : name(options.selected);
  const root = mountRoot(options.width);
  root.append(renderAll(query.buildAll(snapshot), selected));
  return root;
}

const cards = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('section.card[data-round]')];

describe('renderAll: ラウンドカード', () => {
  it('renderAll_withMatchTable_showsOneCardPerRoundInOrderWithTime', () => {
    const root = draw({});
    expect(cards(root).map((card) => card.dataset['round'])).toEqual(['1', '2', '3']);
    cards(root).forEach((card, index) => {
      expect(must(card, '.card-title span').textContent).toMatch(new RegExp(`^R${index + 1}　\\d{2}:\\d{2}$`));
    });
  });

  it('renderAll_marksOnlyCurrentRoundWithAttributeAccentAndBadge', () => {
    const root = draw({ currentRound: 2 });
    expect(cards(root).map((card) => card.dataset['current'])).toEqual(['false', 'true', 'false']);
    const current = must(root, '[data-current="true"]');
    expect(current.classList.contains('accent')).toBe(true);
    expect(must(current, '.badge.now').textContent).toBe('今ここ');
    expect(root.querySelectorAll('.badge.now')).toHaveLength(1);
  });

  it('renderAll_whenNotStarted_marksNoCardAndShowsNoMoveButton', () => {
    const root = draw({ currentRound: 0 });
    expect(root.querySelector('[data-current="true"]')).toBeNull();
    expect(root.querySelector('[data-action="scroll-current"]')).toBeNull();
  });

  it('renderAll_currentRoundCard_hasThickerAccentBorder', () => {
    const root = draw({ currentRound: 2 });
    expect(getComputedStyle(must(root, '[data-current="true"]')).borderTopWidth).toBe('3px');
    expect(getComputedStyle(cards(root)[0] as HTMLElement).borderTopWidth).toBe('2px');
  });
});

describe('renderAll: コート行', () => {
  it('renderAll_courtRows_showCourtBadgeAndBothPairs', () => {
    const root = draw({});
    const rows = cards(root)[0]!.querySelectorAll('.court-row');
    expect([...rows].map((row) => must(row as HTMLElement, '.court-badge').textContent)).toEqual(['A', 'B']);
    const first = rows[0] as HTMLElement;
    expect([...first.querySelectorAll('.pair')].map((pair) => pair.textContent)).toEqual(['山田・佐藤', '鈴木・高橋']);
    expect(must(first, '.vs').textContent).toBe('VS');
  });

  it('renderAll_openSlot_showsOPENWithWarningFrame', () => {
    const root = draw({});
    const open = must(cards(root)[1]!, '.open');
    expect(open.textContent).toBe('OPEN');
    expect(getComputedStyle(open).borderTopWidth).toBe('2px');
    expect(cards(root)[1]!.querySelectorAll('.open')).toHaveLength(1);
  });

  it('renderAll_restPlayers_areListedWithRestBadge', () => {
    const root = draw({});
    const line = must(cards(root)[0]!, '.rest-line');
    expect(must(line, '.badge.rest').textContent).toBe('休憩');
    expect(line.textContent).toContain('小林');
  });

  it('renderAll_withSeveralRestPlayers_separatesNamesWithJapaneseComma', () => {
    const root = draw({ extraResting: true });
    expect(must(cards(root)[0]!, '.rest-line').textContent).toContain('小林、加藤');
  });
});

describe('renderAll: 自分の名前の強調', () => {
  it('renderAll_withSelectedName_highlightsOnlyThatNameInEveryRoundItPlays', () => {
    const root = draw({ selected: '山田' });
    const selves = [...root.querySelectorAll('[data-self="true"]')];
    expect(selves.map((element) => element.textContent)).toEqual(['山田', '山田', '山田']);
    expect(selves.every((element) => element.classList.contains('me'))).toBe(true);
    expect(getComputedStyle(selves[0]!).textDecorationLine).toBe('underline');
  });

  it('renderAll_withSelectedNameWhoRests_highlightsNameInRestLine', () => {
    const root = draw({ selected: '小林' });
    expect(must(root, '.rest-line [data-self="true"]').textContent).toBe('小林');
  });

  it('renderAll_withoutSelection_highlightsNothing', () => {
    expect(draw({ selected: null }).querySelector('[data-self]')).toBeNull();
  });
});

describe('renderAll: 空状態・移動ボタン', () => {
  it('renderAll_withoutMatchTable_showsNoMatchTableMessage', () => {
    const root = draw({ specs: null });
    expect(must(root, '[role="status"]').textContent).toBe('試合表はまだ登録されていません');
    expect(cards(root)).toHaveLength(0);
  });

  it('renderAll_withCurrentRound_hasHiddenMoveButtonWithAction', () => {
    const root = draw({ currentRound: 2 });
    const button = must<HTMLButtonElement>(root, '[data-action="scroll-current"]');
    expect(button.textContent).toBe('今ここへ移動 ↑');
    expect(button.hidden).toBe(true);
    expect(getComputedStyle(button).display).toBe('none');
  });

  it('renderAll_moveButton_whenShown_isFixedAndAtLeast48pxTall', () => {
    const root = draw({ currentRound: 2 });
    const button = must<HTMLButtonElement>(root, '[data-action="scroll-current"]');
    button.hidden = false;
    expect(getComputedStyle(button).position).toBe('fixed');
    expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
  });
});

describe('renderAll: レイアウトと安全性', () => {
  it.each([320, 360])('renderAll_at%dpx_hasNoHorizontalScroll', (width) => {
    expect(hasNoHorizontalOverflow(draw({ width }))).toBe(true);
  });

  it('renderAll_belowBreakpoint_stacksPairsVertically', () => {
    const root = draw({});
    const [first, second] = [...cards(root)[0]!.querySelectorAll('.court-row')[0]!.querySelectorAll('.pair')] as HTMLElement[];
    expect(second!.getBoundingClientRect().top).toBeGreaterThan(first!.getBoundingClientRect().top + 10);
  });

  it('renderAll_atWideViewport_putsPairsSideBySide', async () => {
    await page.viewport(600, 800);
    const root = draw({ width: 600 });
    const [first, second] = [...cards(root)[0]!.querySelectorAll('.court-row')[0]!.querySelectorAll('.pair')] as HTMLElement[];
    expect(Math.abs(second!.getBoundingClientRect().top - first!.getBoundingClientRect().top)).toBeLessThan(10);
  });

  it('renderAll_withMarkupInNames_rendersAsText', () => {
    // 名称型は < > を禁止するため、HTMLエンティティ文字列（innerHTMLなら別の文字に化ける値）で textContent 描画を確認する
    const specs: readonly MatchSpec[] = [[1, 'A', ['&lt;svg onload=1&gt;', '佐藤'], ['&lt;img src=x&gt;', '高橋']]];
    const root = draw({ specs, currentRound: 1 });
    expect(root.querySelector('svg')).toBeNull();
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('&lt;svg onload=1&gt;・佐藤');
  });

  it('renderAll_highlightedName_keepsHighContrast', () => {
    const root = draw({ selected: '山田' });
    const self = getComputedStyle(must(root, '[data-self="true"]'));
    expect(contrastRatio(self.color, self.backgroundColor)).toBeGreaterThanOrEqual(7);
  });
});
