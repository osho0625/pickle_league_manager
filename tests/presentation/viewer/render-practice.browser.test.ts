import { describe, expect, it } from 'vitest';
import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import { renderPracticeScreen } from '@/presentation/viewer/render-practice';
import type { PracticeTabView } from '@/presentation/viewer/render-practice';
import { buildSession } from '../../support/practice-builders';

const NOW = new Date(2026, 11, 20, 12, 0, 0);
const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ALLOWED_ACTIONS = ['practice-refresh', 'practice-show', 'practice-open', 'practice-back'];

const base: PracticeViewerModel = { status: 'Loaded', sessions: [], standings: [], loadedAt: null, failure: null, detail: { kind: 'None' } };
const tabs = (): HTMLElement => {
  const nav = document.createElement('nav');
  nav.className = 'tabs';
  return nav;
};

function render(model: Partial<PracticeViewerModel> = {}, view: PracticeTabView = 'list'): HTMLElement {
  const container = document.createElement('div');
  container.append(...renderPracticeScreen({ model: { ...base, ...model }, view, now: NOW }, tabs()));
  return container;
}

const scored = buildSession({ id: ID_A, members: 8, rounds: 2, scored: true });
const loadedModel: Partial<PracticeViewerModel> = {
  sessions: [scored.summarize(new Date('2026-12-05T10:00:00Z')), buildSession({ id: ID_B, date: '2026-12-01' }).summarize(null)],
  standings: PracticeStandings.of(scored.scoredRecords()).rows,
  loadedAt: new Date(2026, 11, 20, 9, 5, 7),
};

describe('renderPracticeScreen: 構成', () => {
  it('renderPracticeScreen_returnsHeaderTabsMainFooterInOrder_AndPassesGivenTabsThrough', () => {
    const given = tabs();
    const parts = renderPracticeScreen({ model: base, view: 'list', now: NOW }, given);
    expect(parts.map((p) => p.tagName)).toEqual(['HEADER', 'NAV', 'MAIN', 'FOOTER']);
    expect(parts[1]).toBe(given);
    expect(parts[2]?.getAttribute('role')).toBe('tabpanel');
  });

  it('renderPracticeScreen_header_hasTitleAndRefreshButton_AC103', () => {
    const header = render(loadedModel).querySelector('header');
    expect(header?.querySelector('h1')?.textContent).toBe('練習');
    const refresh = header?.querySelector('button');
    expect(refresh?.textContent).toBe('更新');
    expect(refresh?.getAttribute('data-action')).toBe('practice-refresh');
    expect(refresh?.id).toBe('practice-refresh');
  });

  it('renderPracticeScreen_doesNotShowCurrentRoundBannerOrTeamNames', () => {
    const element = render(loadedModel);
    expect(element.querySelector('.now-banner, .viewer-teams, .team1, .team2')).toBeNull();
  });
});

describe('renderPracticeScreen: 状態', () => {
  it.each(['Idle', 'Loading'] as const)('renderPracticeScreen_with%s_showsSkeletonAndLoadingText', (status) => {
    const element = render({ status });
    expect(element.querySelector('.skeleton')).not.toBeNull();
    expect(element.querySelector('[role="status"]')?.textContent).toBe('読み込み中…');
    expect(element.querySelector('.practice-toggles')).toBeNull();
  });

  it('renderPracticeScreen_withFailed_showsMessageAndReloadButtonThatRefreshes', () => {
    const element = render({ status: 'Failed', failure: 'Communication' });
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('読み込めませんでした');
    const reload = element.querySelector('main button');
    expect(reload?.textContent).toBe('もう一度読み込む');
    expect(reload?.getAttribute('data-action')).toBe('practice-refresh');
  });

  it('renderPracticeScreen_withLoadedAndListView_showsToggleWithListPressedAndSessionList', () => {
    const element = render(loadedModel, 'list');
    expect([...element.querySelectorAll('.practice-toggle')].map((b) => [b.textContent, b.getAttribute('aria-pressed'), b.getAttribute('data-view')])).toEqual([
      ['練習日', 'true', 'list'],
      ['通算成績', 'false', 'total'],
    ]);
    expect(element.querySelectorAll('ul.practice-list li')).toHaveLength(2);
    expect(element.querySelector('table')).toBeNull();
  });

  it('renderPracticeScreen_withTotalView_showsStandingsTableAndTotalPressed', () => {
    const element = render(loadedModel, 'total');
    expect(element.querySelector('#practice-show-total')?.getAttribute('aria-pressed')).toBe('true');
    expect(element.querySelector('table.practice-standings caption')?.textContent).toBe('通算成績');
    expect(element.querySelector('ul.practice-list')).toBeNull();
  });

  it('renderPracticeScreen_withTotalView_showsExactMatchNoteOnlyThere_AC063', () => {
    const note = '名前は完全一致で合算します（全角と半角・空白の違う名前は、別の人として数えます）';
    expect(render(loadedModel, 'total').querySelector('.practice-total-note')?.textContent).toBe(note);
    expect(render(loadedModel, 'list').textContent).not.toContain('完全一致');
  });

  it('renderPracticeScreen_withLoadedButEmpty_showsEmptyMessagesForBothViews_AC061', () => {
    expect(render({}, 'list').textContent).toContain('練習会はまだありません');
    expect(render({}, 'total').textContent).toContain('まだ点数が入っていません');
  });

  it('renderPracticeScreen_withDetailLoaded_showsDetailInsteadOfListAndToggle', () => {
    const detail = { kind: 'Loaded', session: scored, standings: PracticeStandings.of(scored.scoredRecords()).rows } as const;
    const element = render({ ...loadedModel, detail });
    expect(element.querySelector('.practice-detail-title')).not.toBeNull();
    expect(element.querySelector('#practice-back')).not.toBeNull();
    expect(element.querySelector('.practice-toggles')).toBeNull();
    expect(element.querySelector('ul.practice-list')).toBeNull();
  });

  it('renderPracticeScreen_withTotalView_showsExactMatchNoteOnlyThere_AC063', () => {
    const note = '名前は完全一致で合算します（全角と半角・空白の違う名前は、別の人として数えます）';
    expect(render(loadedModel, 'total').querySelector('.practice-total-note')?.textContent).toBe(note);
    expect(render(loadedModel, 'list').textContent).not.toContain('完全一致');
  });

  it('renderPracticeScreen_withDetailLoading_showsDetailLoading', () => {
    expect(render({ ...loadedModel, detail: { kind: 'Loading', id: ID_A } }).querySelector('.practice-loading')).not.toBeNull();
  });
});

describe('renderPracticeScreen: フッター・操作の網羅', () => {
  it('renderPracticeScreen_footer_showsLoadedAtWithSeconds', () => {
    expect(render(loadedModel).querySelector('footer')?.textContent).toBe('最終取得 09:05:07');
  });

  it('renderPracticeScreen_footerWithoutLoadedAt_isEmpty', () => {
    expect(render({ loadedAt: null }).querySelector('footer')?.textContent).toBe('');
  });

  it.each([
    ['Idle', {}],
    ['Failed', { status: 'Failed' as const, failure: 'Unexpected' as const }],
    ['LoadedList', loadedModel],
    ['LoadedWithDetail', { ...loadedModel, detail: { kind: 'Loaded' as const, session: scored, standings: [] } }],
    ['DetailFailed', { ...loadedModel, detail: { kind: 'Failed' as const, id: ID_A, reason: 'Communication' as const } }],
  ])('renderPracticeScreen_%s_hasOnlyViewingActionsAndNoInputs_AC060', (_label, model) => {
    const element = render(model, 'list');
    const actions = [...element.querySelectorAll('[data-action]')].map((e) => e.getAttribute('data-action') ?? '');
    expect(actions.every((a) => ALLOWED_ACTIONS.includes(a))).toBe(true);
    expect(element.querySelector('input, textarea, select, form, [contenteditable]')).toBeNull();
  });

  it('renderPracticeScreen_interactiveElements_haveUniqueIdsForFocusMemory', () => {
    const element = render(loadedModel);
    const ids = [...element.querySelectorAll('button')].map((b) => b.id);
    expect(ids.every((id) => id !== '')).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
