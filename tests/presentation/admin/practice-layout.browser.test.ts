import { afterEach, describe, expect, it } from 'vitest';
import type { PracticeWorkspaceModel } from '@/application/admin/practice/practice-workspace-model';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { createPracticeUiState, type PracticeView } from '@/presentation/admin/practice-ui-state';
import { renderPractice } from '@/presentation/admin/render-practice';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow } from '../../support/admin-browser-dom';
import { buildSession } from '../../support/practice-builders';
const MIN_TAP_PX = 48;
const VIEWS: readonly PracticeView[] = ['play', 'roster', 'settings', 'standings', 'sessions'];
const session = (): PracticeSession => buildSession({ members: 12, rounds: 2, scored: true, name: '土曜の長い名前の練習会', date: '2026-12-05' });
function mountPractice(width: number, view: PracticeView, swapMode = false): HTMLElement {
  const target = session();
  const model: PracticeWorkspaceModel = {
    session: target,
    localSessions: [target.summarize(null)],
    saveStatus: 'Saved',
    saveFailure: null,
    storageAvailable: true,
    restoreIssue: null,
  };
  const root = mountAdminRoot(width);
  root.append(renderPractice({ model, ui: { ...createPracticeUiState(), view, swapMode }, loggedIn: true }));
  return root;
}
function tapTargets(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, summary, select, input:not([type="hidden"])')].filter((e) => e.getClientRects().length > 0);
}
afterEach(() => cleanupAdminDom());
describe('練習の画面のレイアウト（admin.css・D-089）', () => {
  it.each([320, 360])('practiceLayout_everyView_hasNoHorizontalOverflowAt%ipx', (width) => {
    for (const view of VIEWS) {
      const root = mountPractice(width, view);
      expect(noHorizontalOverflow(root), `${view} @${width}`).toBe(true);
      cleanupAdminDom();
    }
  });
  it.each(VIEWS)('practiceLayout_%sView_everyTapTargetIsAtLeast48pxHigh', (view) => {
    const root = mountPractice(360, view);
    const targets = tapTargets(root);
    expect(targets.length).toBeGreaterThan(0);
    for (const element of targets.filter((e) => e.getAttribute('type') !== 'checkbox')) {
      expect(element.getBoundingClientRect().height, `${view}: ${element.id || element.tagName}`).toBeGreaterThanOrEqual(MIN_TAP_PX);
    }
  });
  it('practiceLayout_scoreButtons_areAtLeast48pxWideAndFitInOneRowAt320px', () => {
    const root = mountPractice(320, 'play');
    const control = root.querySelector<HTMLElement>('.practice-score')!;
    const buttons = [...control.querySelectorAll<HTMLElement>('.practice-score-button')];
    expect(buttons).toHaveLength(4);
    for (const button of buttons) {
      expect(button.getBoundingClientRect().width).toBeGreaterThanOrEqual(MIN_TAP_PX);
    }
    const tops = new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(tops.size).toBe(1);
  });
  it('practiceLayout_swapMode_nameButtonsAreAtLeast48pxHighAndFitAt320px', () => {
    const root = mountPractice(320, 'play', true);
    const names = [...root.querySelectorAll<HTMLElement>('.practice-pair .name-button')];
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      expect(name.getBoundingClientRect().height).toBeGreaterThanOrEqual(MIN_TAP_PX);
    }
    expect(noHorizontalOverflow(root)).toBe(true);
  });
  it('practiceLayout_tabs_fiveTabsShareTheRowAt320px', () => {
    const root = mountPractice(320, 'play');
    const tabs = [...root.querySelectorAll<HTMLElement>('[role="tab"]')];
    expect(tabs).toHaveLength(5);
    expect(new Set(tabs.map((t) => Math.round(t.getBoundingClientRect().top))).size).toBe(1);
  });
  it('practiceLayout_sixTabbarTabs_fitInOneRowWithoutOverflowAt320px', () => {
    const root = mountAdminRoot(320);
    const bar = document.createElement('nav');
    bar.className = 'tabbar';
    for (const [icon, text] of [['▶', '進行'], ['✎', '編集'], ['⇪', '取込'], ['⚙', '設定'], ['⇱', '共有'], ['◎', '練習']] as const) {
      const link = document.createElement('a');
      const mark = document.createElement('b');
      mark.textContent = icon;
      link.append(mark, text);
      bar.append(link);
    }
    root.append(bar);
    const links = [...bar.querySelectorAll<HTMLElement>('a')];
    expect(links).toHaveLength(6);
    expect(new Set(links.map((l) => Math.round(l.getBoundingClientRect().top))).size).toBe(1);
    expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
    for (const link of links) {
      expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(MIN_TAP_PX);
    }
  });
});
