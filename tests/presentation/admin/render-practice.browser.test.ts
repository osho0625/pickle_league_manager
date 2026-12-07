import { describe, expect, it } from 'vitest';
import type { PracticeWorkspaceModel } from '@/application/admin/practice/practice-workspace-model';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { createPracticeUiState, type PracticeUiState, type PracticeView } from '@/presentation/admin/practice-ui-state';
import { renderPractice } from '@/presentation/admin/render-practice';
import { buildSession } from '../../support/practice-builders';
function modelOf(session: PracticeSession | null, patch: Partial<PracticeWorkspaceModel> = {}): PracticeWorkspaceModel {
  return { session, localSessions: session === null ? [] : [session.summarize(null)], saveStatus: 'Saved', saveFailure: null, storageAvailable: true, restoreIssue: null, ...patch };
}
function render(session: PracticeSession | null, patch: Partial<PracticeUiState> = {}, model: Partial<PracticeWorkspaceModel> = {}, loggedIn = true): HTMLElement {
  return renderPractice({ model: modelOf(session, model), ui: { ...createPracticeUiState(), ...patch }, loggedIn });
}
const session = (): PracticeSession => buildSession({ members: 8, rounds: 1, scored: true, name: '土曜練習', date: '2026-12-05' });
describe('renderPractice', () => {
  it('renderPractice_heading_showsSessionNameAndDate', () => {
    expect(render(session()).querySelector('h2')?.textContent).toBe('土曜練習 2026-12-05');
  });
  it('renderPractice_saved_showsSavedStatus', () => {
    const status = render(session()).querySelector('#practice-save-status')!;
    expect(status.textContent).toBe('端末に保存しました');
    expect(status.getAttribute('role')).toBe('status');
  });
  it('renderPractice_unsaved_showsEmptyStatusWithoutAlert', () => {
    const element = render(session(), {}, { saveStatus: 'Unsaved' });
    expect(element.querySelector('#practice-save-status')?.textContent).toBe('');
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });
  it('renderPractice_saveFailedByQuota_showsAlertWithCapacityGuidance_AC098', () => {
    const status = render(session(), {}, { saveStatus: 'Failed', saveFailure: 'QUOTA' }).querySelector('#practice-save-status')!;
    expect(status.getAttribute('role')).toBe('alert');
    expect(status.textContent).toBe('端末に保存できませんでした。ブラウザの保存領域の容量を確認してください。入力は画面上では続けられますが、閉じると失われます');
  });
  it('renderPractice_saveFailedByOtherReasons_showsMatchingAlert', () => {
    expect(render(session(), {}, { saveStatus: 'Failed', saveFailure: 'FAILED' }).querySelector('[role="alert"]')?.textContent).toBe('端末に保存できませんでした。もう一度お試しください');
  });
  it('renderPractice_storageUnavailable_alwaysShowsWarning', () => {
    const element = render(session(), {}, { storageAvailable: false, saveStatus: 'Unsaved' });
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('端末に保存できません');
  });
  it('renderPractice_tablist_hasFiveTabsInOrderWithSelectedState', () => {
    const element = render(session(), { view: 'settings' });
    const list = element.querySelector('[role="tablist"]')!;
    const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    expect(tabs.map((t) => t.textContent)).toEqual(['試合', '名簿', '設定', '成績', '練習会']);
    expect(tabs.map((t) => t.dataset['view'])).toEqual(['play', 'roster', 'settings', 'standings', 'sessions']);
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false', 'false']);
    expect(tabs.every((t) => t.dataset['action'] === 'practice-view')).toBe(true);
  });
  it.each<[PracticeView, string]>([
    ['play', '.practice-play'],
    ['roster', '.practice-roster'],
    ['settings', '.practice-settings'],
    ['standings', '.practice-standings-panel'],
    ['sessions', '.practice-sessions'],
  ])('renderPractice_view%s_rendersMatchingBodyInTabpanel', (view, selector) => {
    const element = render(session(), { view });
    const panel = element.querySelector('[role="tabpanel"]')!;
    expect(panel.querySelector(selector)).not.toBeNull();
    expect(panel.getAttribute('aria-labelledby')).toBe(`practice-tab-${view}`);
    expect(element.querySelectorAll('[role="tabpanel"] > *').length).toBe(1);
  });
  it('renderPractice_standingsView_showsTableFromScoredRecordsAndNote', () => {
    const element = render(session(), { view: 'standings' });
    expect(element.querySelectorAll('table.practice-standings tbody tr').length).toBe(8);
    expect(element.textContent).toContain('点数が未入力の試合は含みません');
  });
  it('renderPractice_standingsViewWithoutScores_showsEmptyMessage', () => {
    const element = render(buildSession({ members: 8, rounds: 1 }), { view: 'standings' });
    expect(element.querySelector('.practice-empty')?.textContent).toBe('まだ点数が入っていません');
  });
  it('renderPractice_withoutSession_showsSkeletonAndNoTabs', () => {
    const element = render(null);
    expect(element.getAttribute('aria-busy')).toBe('true');
    expect(element.querySelector('.practice-skeleton')?.textContent).toBe('練習会を準備しています…');
    expect(element.querySelector('[role="tablist"]')).toBeNull();
  });
  it('renderPractice_loggedOut_stillRendersEverything_AC001', () => {
    const element = render(session(), { view: 'roster' }, {}, false);
    expect(element.dataset['loggedIn']).toBe('false');
    expect(element.querySelector('.practice-roster')).not.toBeNull();
    expect(element.querySelectorAll('[role="tab"]').length).toBe(5);
  });
  it('renderPractice_loggedIn_marksAttribute', () => {
    expect(render(session()).dataset['loggedIn']).toBe('true');
  });
  it('renderPractice_idsAreUniqueAcrossViews', () => {
    for (const view of ['play', 'roster', 'settings', 'standings', 'sessions'] as const) {
      const ids = [...render(session(), { view }).querySelectorAll('[id]')].map((n) => n.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
