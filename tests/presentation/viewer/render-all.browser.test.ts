import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { renderAll } from '@/presentation/viewer/render-all';
import { buildRoster, buildSnapshot, name, SAMPLE_ROSTER_NAMES, type MatchSpec } from '../../support/domain-builders';
import { cleanupDom, contrastRatio, mountRoot, must } from '../../support/browser-dom';

afterEach(async () => {
  cleanupDom();
  await page.viewport(414, 896);
});

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());

function draw(options: { selected?: string | null; currentRound?: number; specs?: readonly MatchSpec[] | null; width?: number; extraResting?: boolean }): HTMLElement {
  const roster = options.extraResting === true ? buildRoster([...SAMPLE_ROSTER_NAMES, '加藤']) : undefined;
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

const rows = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('tbody > tr[data-round]')];

describe('renderAll: 全コート一覧の表', () => {
  it('renderAll_withMatchTable_putsRegionAndTableInAllViewWrapper', () => {
    const root = draw({});
    const wrapper = must(root, 'div.all-view');
    expect(wrapper.querySelectorAll('#all-region[data-scroll-region="true"]')).toHaveLength(1);
    expect(must(wrapper, '#all-region table.all-table')).not.toBeNull();
    expect(rows(root).map((row) => row.dataset['round'])).toEqual(['1', '2', '3']);
    expect(rows(root).map((row) => must(row, '.round-no').textContent)).toEqual(['R1', 'R2', 'R3']);
  });

  it('renderAll_marksOnlyCurrentRoundRowWithAttributesAndTriangleWithoutNowHereText', () => {
    const root = draw({ currentRound: 2 });
    expect(rows(root).map((row) => row.dataset['current'])).toEqual(['false', 'true', 'false']);
    const current = must(root, 'tr[data-current="true"]');
    expect(current.getAttribute('aria-current')).toBe('true');
    expect(must(current, '.now-mark').textContent).toBe('▶');
    expect(root.textContent).not.toContain('今ここ');
    expect(root.querySelector('.badge.now')).toBeNull();
  });

  it('renderAll_whenNotStarted_marksNoRowAndShowsNoMoveButton', () => {
    const root = draw({ currentRound: 0 });
    expect(root.querySelector('[data-current="true"]')).toBeNull();
    expect(root.querySelector('[data-action="scroll-current"]')).toBeNull();
  });

  it('renderAll_openSlot_showsOPENInOpenElement', () => {
    const root = draw({});
    const opens = root.querySelectorAll('.open');
    expect(opens).toHaveLength(1);
    expect(opens[0]!.textContent).toBe('OPEN');
  });

  it('renderAll_restPlayers_areListedInRestColumnWithoutRestBadge', () => {
    const root = draw({});
    expect(must(rows(root)[0]!, 'td.rest-cell').textContent).toContain('小林');
    expect(root.querySelector('.badge.rest')).toBeNull();
  });

  it('renderAll_withSeveralRestPlayers_separatesNamesWithJapaneseComma', () => {
    const root = draw({ extraResting: true });
    expect(must(rows(root)[0]!, 'td.rest-cell').textContent).toContain('小林、加藤');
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

  it('renderAll_withSelectedNameWhoRests_highlightsNameInRestCell', () => {
    const root = draw({ selected: '小林' });
    expect(must(root, 'td.rest-cell [data-self="true"]').textContent).toBe('小林');
  });

  it('renderAll_withoutSelection_highlightsNothing', () => {
    expect(draw({ selected: null }).querySelector('[data-self]')).toBeNull();
  });

  it('renderAll_highlightedName_keepsHighContrast', () => {
    const root = draw({ selected: '山田' });
    const self = getComputedStyle(must(root, '[data-self="true"]'));
    expect(contrastRatio(self.color, self.backgroundColor)).toBeGreaterThanOrEqual(7);
  });
});

describe('renderAll: 空状態・移動ボタン', () => {
  it('renderAll_withoutMatchTable_showsNoMatchTableMessage', () => {
    const root = draw({ specs: null });
    expect(must(root, '[role="status"]').textContent).toBe('試合表はまだ登録されていません');
    expect(root.querySelector('table')).toBeNull();
    expect(root.querySelector('.all-view')).toBeNull();
  });

  it('renderAll_withCurrentRound_hasHiddenMoveButtonWithAction', () => {
    const root = draw({ currentRound: 2 });
    const button = must<HTMLButtonElement>(root, '[data-action="scroll-current"]');
    expect(button.textContent).toBe('現在ラウンドへ移動 ↑');
    expect(button.hidden).toBe(true);
    expect(getComputedStyle(button).display).toBe('none');
    expect(button.closest('.all-view')).not.toBeNull();
  });

  it('renderAll_moveButton_whenShown_isFixedAndAtLeast48pxTall', () => {
    const root = draw({ currentRound: 2 });
    const button = must<HTMLButtonElement>(root, '[data-action="scroll-current"]');
    button.hidden = false;
    expect(getComputedStyle(button).position).toBe('fixed');
    expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
  });
});

describe('renderAll: 安全性', () => {
  it('renderAll_withMarkupInNames_rendersAsText', () => {
    // 名称型は < > を禁止するため、HTMLエンティティ文字列（innerHTMLなら別の文字に化ける値）で textContent 描画を確認する
    const specs: readonly MatchSpec[] = [[1, 'A', ['&lt;svg onload=1&gt;', '佐藤'], ['&lt;img src=x&gt;', '高橋']]];
    const root = draw({ specs, currentRound: 1 });
    expect(root.querySelector('svg')).toBeNull();
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('&lt;svg onload=1&gt;・佐藤');
  });
});
