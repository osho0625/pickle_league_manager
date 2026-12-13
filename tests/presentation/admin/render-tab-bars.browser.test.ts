import { describe, expect, it } from 'vitest';
import { PRACTICE_VIEWS } from '@/presentation/admin/practice-ui-state';
import { MATCH_TAB_ITEMS, PRACTICE_TAB_ITEMS, renderBottomTabBar, renderModeToggle } from '@/presentation/admin/render-tab-bars';
import { ADMIN_TAB_ROUTES } from '@/presentation/admin/routing';
describe('renderModeToggle', () => {
  it('renderModeToggle_match_hasGroupWithTwoPressedButtonsAndMatchPressed_AC045_AC046', () => {
    const group = renderModeToggle('match');
    expect(group.tagName).toBe('DIV');
    expect(group.className).toBe('mode-toggle');
    expect(group.getAttribute('role')).toBe('group');
    expect(group.getAttribute('aria-label')).toBe('表示の切替');
    const buttons = [...group.querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent)).toEqual(['練習', '交流戦']);
    expect(buttons.map((b) => b.className)).toEqual(['mode-toggle-option', 'mode-toggle-option']);
    expect(buttons.map((b) => b.getAttribute('data-action'))).toEqual(['switch-tab', 'switch-tab']);
    expect(buttons.map((b) => b.getAttribute('data-mode'))).toEqual(['practice', 'match']);
    expect(buttons.map((b) => b.getAttribute('type'))).toEqual(['button', 'button']);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(buttons.some((b) => b.hasAttribute('role') || b.hasAttribute('aria-selected'))).toBe(false);
  });

  it('renderModeToggle_practice_pressesPracticeOnly', () => {
    const buttons = [...renderModeToggle('practice').querySelectorAll('button')];
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  });

  it('renderModeToggle_unselected_pressesNeither_AC046', () => {
    const buttons = [...renderModeToggle('unselected').querySelectorAll('button')];
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
  });
});

describe('PRACTICE_TAB_ITEMS', () => {
  it('practiceTabItems_matchPracticeViewsOrder_AC020', () => {
    expect(PRACTICE_TAB_ITEMS.map((item) => item.id)).toEqual([...PRACTICE_VIEWS]);
    expect(PRACTICE_TAB_ITEMS.map((item) => item.id)).toEqual(['play', 'roster', 'settings', 'share']);
    expect(PRACTICE_TAB_ITEMS.map((item) => item.text)).toEqual(['試合', '名簿', '対戦設定', 'QR']);
    expect(PRACTICE_TAB_ITEMS.map((item) => item.icon)).toEqual(['▶', '☰', '⇄', '▣']);
    expect(PRACTICE_TAB_ITEMS.some((item) => item.text === '成績')).toBe(false);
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
    expect(MATCH_TAB_ITEMS.some((item) => item.text === '共有')).toBe(false);
    expect(MATCH_TAB_ITEMS.map((item) => `${item.icon}${item.text}`)).toEqual(['▶進行', '✎編集', '⇪取込', '⚙設定', '▣QR']);
    expect(MATCH_TAB_ITEMS.map((item) => (item.kind === 'link' ? item.href : null))).toEqual(['#/progress', '#/edit', '#/import', '#/settings', '#/share']);
  });
});
describe('renderBottomTabBar(練習のQR)', () => {
  it('renderBottomTabBar_practiceShare_isQrTabWithShareViewAndPanelControl', () => {
    const nav = renderBottomTabBar(PRACTICE_TAB_ITEMS, 'share', '練習メニュー');
    const tab = nav.querySelector('#practice-tab-share');
    expect(tab?.textContent).toBe('▣QR');
    expect(tab?.getAttribute('data-view')).toBe('share');
    expect(tab?.getAttribute('aria-controls')).toBe('practice-panel');
    expect(tab?.getAttribute('aria-selected')).toBe('true');
    expect(nav.getAttribute('role')).toBe('tablist');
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
    expect(tabs.map((t) => t.id)).toEqual(['practice-tab-play', 'practice-tab-roster', 'practice-tab-settings', 'practice-tab-share']);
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
