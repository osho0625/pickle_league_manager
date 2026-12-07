import { describe, expect, it } from 'vitest';
import { renderPracticeList } from '@/presentation/viewer/render-practice-list';
import { buildSession } from '../../support/practice-builders';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';
const NOW = new Date(2026, 11, 20, 12, 0, 0);

const summary = (id: string, date: string, name: string, updatedAt: Date | null = null, members = 8, rounds = 3) =>
  buildSession({ id, date, name, members, rounds }).summarize(updatedAt);

describe('renderPracticeList', () => {
  it('renderPracticeList_withSessions_listsNewestDateFirst_AC058', () => {
    const list = renderPracticeList([summary(ID_A, '2026-12-01', '火曜練習'), summary(ID_B, '2026-12-05', '土曜練習')], NOW);
    expect(list.tagName).toBe('UL');
    expect([...list.querySelectorAll('button')].map((b) => b.getAttribute('data-id'))).toEqual([ID_B, ID_A]);
  });

  it('renderPracticeList_withTwoSessionsOnSameDay_showsBothAsSeparateItemsNewestUpdateFirst_AC058', () => {
    const early = summary(ID_A, '2026-12-05', '午前', new Date('2026-12-05T01:00:00Z'));
    const late = summary(ID_B, '2026-12-05', '午後', new Date('2026-12-05T08:00:00Z'));
    const list = renderPracticeList([early, late], NOW);
    expect(list.querySelectorAll('li')).toHaveLength(2);
    expect([...list.querySelectorAll('.practice-open-name')].map((n) => n.textContent)).toEqual(['午後', '午前']);
  });

  it('renderPracticeList_item_showsDateNameAndCounts', () => {
    const list = renderPracticeList([summary(ID_A, '2026-12-05', '土曜練習', null, 12, 4)], NOW);
    expect(list.querySelector('.practice-open-date')?.textContent).toBe('12/5（土）');
    expect(list.querySelector('.practice-open-name')?.textContent).toBe('土曜練習');
    expect(list.querySelector('.practice-open-counts')?.textContent).toBe('12名・4ラウンド');
  });

  it('renderPracticeList_withDifferentYear_showsYearInDate', () => {
    const list = renderPracticeList([summary(ID_A, '2025-12-05', '去年')], NOW);
    expect(list.querySelector('.practice-open-date')?.textContent).toBe('2025/12/5（金）');
  });

  it('renderPracticeList_button_hasActionDataIdAndStableIdForFocusMemory', () => {
    const button = renderPracticeList([summary(ID_C, '2026-12-05', '練習')], NOW).querySelector('button');
    expect(button?.type).toBe('button');
    expect(button?.getAttribute('data-action')).toBe('practice-open');
    expect(button?.getAttribute('data-id')).toBe(ID_C);
    expect(button?.id).toBe(`practice-open-${ID_C}`);
    expect(button?.classList.contains('btn')).toBe(true);
  });

  it('renderPracticeList_withNoSessions_showsEmptyMessage_AC061', () => {
    const element = renderPracticeList([], NOW);
    expect(element.textContent).toBe('練習会はまだありません');
    expect(element.getAttribute('role')).toBe('status');
    expect(element.querySelector('button')).toBeNull();
  });

  it('renderPracticeList_always_hasNoCreateEditOrDeleteControls_AC060', () => {
    const list = renderPracticeList([summary(ID_A, '2026-12-05', '練習')], NOW);
    const actions = [...list.querySelectorAll('[data-action]')].map((el) => el.getAttribute('data-action'));
    expect(actions).toEqual(['practice-open']);
    expect(list.querySelector('input, textarea, select')).toBeNull();
  });

  it('renderPracticeList_withEntityLikeName_showsItAsTextWithoutDecodingIt', () => {
    const list = renderPracticeList([summary(ID_A, '2026-12-05', '練習&lt;b&gt;&amp;')], NOW);
    expect(list.querySelector('b')).toBeNull();
    expect(list.querySelector('.practice-open-name')?.textContent).toBe('練習&lt;b&gt;&amp;');
  });
});
