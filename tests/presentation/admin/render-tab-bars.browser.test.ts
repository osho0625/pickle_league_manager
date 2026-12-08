import { describe, expect, it } from 'vitest';
import { PRACTICE_VIEWS } from '@/presentation/admin/practice-ui-state';
import { MATCH_TAB_ITEMS, PRACTICE_TAB_ITEMS, renderBottomTabBar, renderTopTabs } from '@/presentation/admin/render-tab-bars';
import { ADMIN_TAB_ROUTES } from '@/presentation/admin/routing';
describe('renderTopTabs', () => {
  it('renderTopTabs_match_hasTablistWithTwoTabsAndMatchSelected_AC001_AC002', () => {
    const nav = renderTopTabs('match');
    expect(nav.tagName).toBe('NAV');
    expect(nav.className).toBe('top-tabs');
    expect(nav.getAttribute('role')).toBe('tablist');
    expect(nav.getAttribute('aria-label')).toBe('表示の切替');
    const tabs = [...nav.querySelectorAll('button')];
    expect(tabs.map((t) => t.textContent)).toEqual(['練習', '交流戦']);
    expect(tabs.map((t) => t.getAttribute('role'))).toEqual(['tab', 'tab']);
    expect(tabs.map((t) => t.getAttribute('data-action'))).toEqual(['switch-tab', 'switch-tab']);
    expect(tabs.map((t) => t.getAttribute('data-mode'))).toEqual(['practice', 'match']);
    expect(tabs.map((t) => t.getAttribute('type'))).toEqual(['button', 'button']);
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    expect(tabs.map((t) => t.classList.contains('on'))).toEqual([false, true]);
  });
  it('renderTopTabs_practice_selectsPracticeOnly', () => {
    const tabs = [...renderTopTabs('practice').querySelectorAll('button')];
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false']);
  });
  it('renderTopTabs_unselected_selectsNeither_AC002', () => {
    const tabs = [...renderTopTabs('unselected').querySelectorAll('button')];
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'false']);
    expect(tabs.some((t) => t.classList.contains('on'))).toBe(false);
  });
});
describe('PRACTICE_TAB_ITEMS', () => {
  it('practiceTabItems_matchPracticeViewsOrder_AC020', () => {
    expect(PRACTICE_TAB_ITEMS.map((item) => item.id)).toEqual([...PRACTICE_VIEWS]);
    expect(PRACTICE_TAB_ITEMS.map((item) => item.text)).toEqual(['試合', '名簿', '対戦設定', '成績']);
    expect(PRACTICE_TAB_ITEMS.map((item) => item.icon)).toEqual(['▶', '☰', '⇄', '★']);
  });
  it('practiceTabItems_areActionItemsWithDomIdAndControls_AC020', () => {
    for (const item of PRACTICE_TAB_ITEMS) {
      expect(item.kind).toBe('action');
      if (item.kind === 'action') {
        expect(item.action).toBe('practice-view');
        expect(item.data).toEqual({ 'data-view': item.id });
        expect(item.domId).toBe(`practice-tab-${item.id}`);
        expect(item.controls).toBe('practice-panel');
      }
    }
  });
});
describe('MATCH_TAB_ITEMS', () => {
  it('matchTabItems_areFiveLinksInOriginalOrderAndLabels_AC025', () => {
    expect(MATCH_TAB_ITEMS.map((item) => item.id)).toEqual([...ADMIN_TAB_ROUTES]);
    expect(MATCH_TAB_ITEMS.map((item) => `${item.icon}${item.text}`)).toEqual(['▶進行', '✎編集', '⇪取込', '⚙設定', '▣共有']);
    expect(MATCH_TAB_ITEMS.map((item) => (item.kind === 'link' ? item.href : null))).toEqual(['#/progress', '#/edit', '#/import', '#/settings', '#/share']);
  });
});
describe('renderBottomTabBar', () => {
  it('renderBottomTabBar_match_rendersLinksWithSelectedState_AC025', () => {
    const nav = renderBottomTabBar(MATCH_TAB_ITEMS, 'edit', '運営メニュー');
    expect(nav.tagName).toBe('NAV');
    expect(nav.className).toBe('tabbar');
    expect(nav.getAttribute('role')).toBe('tablist');
    expect(nav.getAttribute('aria-label')).toBe('運営メニュー');
    const tabs = [...nav.children] as HTMLElement[];
    expect(tabs.map((t) => t.tagName)).toEqual(['A', 'A', 'A', 'A', 'A']);
    expect(tabs.map((t) => t.getAttribute('href'))).toEqual(['#/progress', '#/edit', '#/import', '#/settings', '#/share']);
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false', 'false']);
    expect(tabs.map((t) => t.className)).toEqual(['', 'on', '', '', '']);
    expect(tabs.every((t) => t.getAttribute('role') === 'tab')).toBe(true);
  });
  it('renderBottomTabBar_practice_rendersButtonsWithIdAndControls_AC020', () => {
    const nav = renderBottomTabBar(PRACTICE_TAB_ITEMS, 'roster', '練習メニュー');
    expect(nav.getAttribute('aria-label')).toBe('練習メニュー');
    const tabs = [...nav.children] as HTMLElement[];
    expect(tabs.map((t) => t.tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON', 'BUTTON']);
    expect(tabs.map((t) => t.id)).toEqual(['practice-tab-play', 'practice-tab-roster', 'practice-tab-settings', 'practice-tab-standings']);
    expect(tabs.map((t) => t.getAttribute('aria-controls'))).toEqual(Array(4).fill('practice-panel'));
    expect(tabs.map((t) => t.getAttribute('data-action'))).toEqual(Array(4).fill('practice-view'));
    expect(tabs.map((t) => t.getAttribute('data-view'))).toEqual([...PRACTICE_VIEWS]);
    expect(tabs.map((t) => t.getAttribute('type'))).toEqual(Array(4).fill('button'));
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false']);
    expect(tabs.map((t) => t.className)).toEqual(['', 'on', '', '']);
  });
  it('renderBottomTabBar_eachTab_hasHiddenIconAndText', () => {
    for (const items of [MATCH_TAB_ITEMS, PRACTICE_TAB_ITEMS]) {
      const tabs = [...renderBottomTabBar(items, items[0]?.id ?? '', 'x').children];
      tabs.forEach((tab, index) => {
        const icon = tab.querySelector('b');
        expect(icon?.getAttribute('aria-hidden')).toBe('true');
        expect(icon?.textContent).toBe(items[index]?.icon);
        expect(tab.textContent).toBe(`${items[index]?.icon}${items[index]?.text}`);
      });
    }
  });
  it('renderBottomTabBar_matchAndPractice_shareSameStructureAndClass_AC021', () => {
    const match = renderBottomTabBar(MATCH_TAB_ITEMS, 'progress', 'a');
    const practice = renderBottomTabBar(PRACTICE_TAB_ITEMS, 'play', 'b');
    expect(match.className).toBe(practice.className);
    expect(match.getAttribute('role')).toBe(practice.getAttribute('role'));
    expect(match.firstElementChild?.className).toBe(practice.firstElementChild?.className);
    expect([...match.firstElementChild?.children ?? []].map((c) => c.tagName)).toEqual([...practice.firstElementChild?.children ?? []].map((c) => c.tagName));
  });
  it('renderBottomTabBar_unknownCurrentId_selectsNone', () => {
    const tabs = [...renderBottomTabBar(PRACTICE_TAB_ITEMS, 'nope', 'x').children];
    expect(tabs.some((t) => t.getAttribute('aria-selected') === 'true')).toBe(false);
  });
  it('renderBottomTabBar_actionItemWithoutDomIdAndControls_omitsIdAndAriaControls', () => {
    const nav = renderBottomTabBar([{ id: 'x', icon: '●', text: 'テスト', kind: 'action', action: 'a', data: { 'data-k': 'v' } }], 'x', 'l');
    const tab = nav.firstElementChild;
    expect(tab?.hasAttribute('id')).toBe(false);
    expect(tab?.hasAttribute('aria-controls')).toBe(false);
    expect(tab?.getAttribute('data-k')).toBe('v');
  });
});
