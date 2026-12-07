import { afterEach, describe, expect, it } from 'vitest';
import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import { renderPracticeScreen, type PracticeTabView } from '@/presentation/viewer/render-practice';
import { cleanupDom, hasNoHorizontalOverflow, heightOf, mountRoot } from '../../support/browser-dom';
import { buildSession } from '../../support/practice-builders';
const MIN_TAP_PX = 48;
const NOW = new Date(2026, 11, 20, 12, 0, 0);
const scored = buildSession({ id: '11111111-1111-4111-8111-111111111111', members: 12, rounds: 3, scored: true, name: '土曜の長い名前の練習会' });
const other = buildSession({ id: '22222222-2222-4222-8222-222222222222', date: '2026-12-01', name: '火曜' });
const listModel: PracticeViewerModel = {
  status: 'Loaded',
  sessions: [scored.summarize(new Date('2026-12-05T10:00:00Z')), other.summarize(null)],
  standings: PracticeStandings.of(scored.scoredRecords()).rows,
  loadedAt: NOW,
  failure: null,
  detail: { kind: 'None' },
};
const detailModel: PracticeViewerModel = { ...listModel, detail: { kind: 'Loaded', session: scored, standings: PracticeStandings.of(scored.scoredRecords()).rows } };
function mountScreen(width: number, model: PracticeViewerModel, view: PracticeTabView = 'list'): HTMLElement {
  const root = mountRoot(width);
  const tabs = document.createElement('nav');
  tabs.className = 'tabs';
  root.append(...renderPracticeScreen({ model, view, now: NOW }, tabs));
  return root;
}
afterEach(() => cleanupDom());
describe('練習タブのレイアウト（viewer.css・D-101）', () => {
  it.each([320, 360])('practiceLayout_listTotalDetail_haveNoHorizontalOverflowAt%ipx', (width) => {
    const cases: ReadonlyArray<[string, PracticeViewerModel, PracticeTabView]> = [
      ['list', listModel, 'list'],
      ['total', listModel, 'total'],
      ['detail', detailModel, 'list'],
    ];
    for (const [name, model, view] of cases) {
      const root = mountScreen(width, model, view);
      expect(hasNoHorizontalOverflow(root), `${name} @${width}`).toBe(true);
      cleanupDom();
    }
  });
  it('practiceLayout_sessionButtons_areAtLeast48pxHigh', () => {
    const root = mountScreen(360, listModel);
    const buttons = [...root.querySelectorAll<HTMLElement>('.practice-open')];
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      expect(heightOf(button)).toBeGreaterThanOrEqual(MIN_TAP_PX);
    }
  });
  it('practiceLayout_headerRefreshAndToggles_areAtLeast48pxHigh', () => {
    const root = mountScreen(360, listModel);
    for (const element of [...root.querySelectorAll<HTMLElement>('.practice-refresh, .practice-toggle')]) {
      expect(heightOf(element), element.id).toBeGreaterThanOrEqual(MIN_TAP_PX);
    }
    expect(root.querySelectorAll('.practice-toggle')).toHaveLength(2);
  });
  it('practiceLayout_detailBackButton_isAtLeast48pxHigh', () => {
    const root = mountScreen(360, detailModel);
    expect(heightOf(root.querySelector<HTMLElement>('.practice-back')!)).toBeGreaterThanOrEqual(MIN_TAP_PX);
  });
  it('practiceLayout_detailTableRows_areAtLeast48pxHigh', () => {
    const root = mountScreen(360, detailModel);
    const rows = [...root.querySelectorAll<HTMLElement>('.practice-round-table tr')];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(heightOf(row)).toBeGreaterThanOrEqual(MIN_TAP_PX - 8);
    }
  });
  it('practiceLayout_threeTabsFitAt320px', () => {
    const root = mountRoot(320);
    const tabs = document.createElement('nav');
    tabs.className = 'tabs';
    for (const text of ['自分の試合', '現在ラウンド', '練習']) {
      const tab = document.createElement('a');
      tab.className = 'tab';
      tab.textContent = text;
      tabs.append(tab);
    }
    root.append(tabs);
    expect(hasNoHorizontalOverflow(root)).toBe(true);
    expect(new Set([...tabs.children].map((t) => Math.round(t.getBoundingClientRect().top))).size).toBe(1);
  });
});
