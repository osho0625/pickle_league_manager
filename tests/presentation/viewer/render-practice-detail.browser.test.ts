import { describe, expect, it } from 'vitest';
import type { PracticeDetailModel } from '@/application/viewer/practice/practice-viewer-model';
import { MemberId } from '@/domain/practice/member-id';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import { renderPracticeDetail } from '@/presentation/viewer/render-practice-detail';
import { buildSession } from '../../support/practice-builders';

const NOW = new Date(2026, 11, 20, 12, 0, 0);
const ID = '11111111-1111-4111-8111-111111111111';

function unwrap<T>(result: PracticeResult<T>): T {
  if (!result.ok) {
    throw new Error(result.error.code);
  }
  return result.value;
}

function loaded(session = buildSession({ id: ID, name: '土曜練習', members: 9, rounds: 2, courtCount: 2 })): PracticeDetailModel {
  return { kind: 'Loaded', session, standings: PracticeStandings.of(session.scoredRecords()).rows };
}

describe('renderPracticeDetail: Loaded', () => {
  it('renderPracticeDetail_withSession_showsTitleWithDateAndName', () => {
    const element = renderPracticeDetail(loaded(), NOW);
    expect(element.querySelector('h2')?.textContent).toBe('12/5（土） 土曜練習');
  });

  it('renderPracticeDetail_withSession_showsOneCardPerRoundWithCourtRowsAndRest', () => {
    const rounds = [...renderPracticeDetail(loaded(), NOW).querySelectorAll('section.practice-round')];
    expect(rounds.map((r) => r.querySelector('h3')?.textContent)).toEqual(['ラウンド 1', 'ラウンド 2']);
    const first = rounds[0] as HTMLElement;
    expect([...first.querySelectorAll('tbody th')].map((th) => th.textContent)).toEqual(['コート1', 'コート2']);
    expect(first.querySelector('.practice-rest')?.textContent).toBe('休み: P9');
    expect(first.querySelector('caption')?.textContent).toBe('ラウンド 1');
  });

  it('renderPracticeDetail_row_showsPairsScoresAndVersus', () => {
    let session = buildSession({ id: ID, members: 8, rounds: 1 });
    session = unwrap(session.recordScore(1, 1, 'A', 11));
    session = unwrap(session.recordScore(1, 1, 'B', 7));
    const row = renderPracticeDetail(loaded(session), NOW).querySelector('tbody tr') as HTMLElement;
    expect([...row.children].map((cell) => cell.textContent)).toEqual(['コート1', 'P1・P2', '11', 'vs', 'P3・P4', '7']);
  });

  it('renderPracticeDetail_withUnrecordedScores_showsDash', () => {
    const rows = [...renderPracticeDetail(loaded(buildSession({ id: ID, members: 8, rounds: 1 })), NOW).querySelectorAll('tbody tr')];
    expect(rows[0]?.children[2]?.textContent).toBe('—');
    expect(rows[0]?.children[5]?.textContent).toBe('—');
  });

  it('renderPracticeDetail_withRemovedMember_stillShowsTheirName', () => {
    const session = unwrap(buildSession({ id: ID, members: 8, rounds: 1 }).removeMember(MemberId.of(1)));
    const text = renderPracticeDetail(loaded(session), NOW).textContent ?? '';
    expect(text).toContain('P1・P2');
  });

  it('renderPracticeDetail_withScoredMatches_showsDayStandingsTable_AC059', () => {
    const session = buildSession({ id: ID, members: 8, rounds: 1, scored: true });
    const table = renderPracticeDetail(loaded(session), NOW).querySelector('table.practice-standings');
    expect(table?.querySelector('caption')?.textContent).toBe('この日の成績');
    expect(table?.querySelectorAll('tbody tr')).toHaveLength(8);
  });

  it('renderPracticeDetail_withNoScores_showsNoScoresMessageInsteadOfStandings', () => {
    const element = renderPracticeDetail(loaded(buildSession({ id: ID, members: 8, rounds: 1 })), NOW);
    expect(element.querySelector('table.practice-standings')).toBeNull();
    expect(element.textContent).toContain('まだ点数が入っていません');
  });

  it('renderPracticeDetail_withNoRounds_showsNoRoundsMessage', () => {
    const element = renderPracticeDetail(loaded(buildSession({ id: ID, members: 8 })), NOW);
    expect(element.textContent).toContain('まだラウンドがありません');
    expect(element.querySelector('section.practice-round')).toBeNull();
  });

  it('renderPracticeDetail_always_hasBackButtonAndNoEditingControls_AC060', () => {
    const element = renderPracticeDetail(loaded(), NOW);
    const back = element.querySelector('#practice-back');
    expect(back?.getAttribute('data-action')).toBe('practice-back');
    expect(back?.textContent).toBe('← 一覧へ');
    expect([...element.querySelectorAll('[data-action]')].map((e) => e.getAttribute('data-action'))).toEqual(['practice-back']);
    expect(element.querySelector('input, textarea, select')).toBeNull();
  });

  it('renderPracticeDetail_nameWithEntityText_isShownAsTextNotDecoded', () => {
    let session = buildSession({ id: ID, members: 4 });
    session = unwrap(session.renameMember(MemberId.of(1), '&lt;b&gt;'));
    session = unwrap(session.appendRound({ matches: [{ pairA: [MemberId.of(1), MemberId.of(2)], pairB: [MemberId.of(3), MemberId.of(4)] }], resting: [] }));
    const element = renderPracticeDetail(loaded(session), NOW);
    expect(element.querySelector('b')).toBeNull();
    expect(element.textContent).toContain('&lt;b&gt;・P2');
  });
});

describe('renderPracticeDetail: other states', () => {
  it('renderPracticeDetail_withNone_returnsEmptyElement', () => {
    expect(renderPracticeDetail({ kind: 'None' }, NOW).children).toHaveLength(0);
  });

  it('renderPracticeDetail_withLoading_showsLoadingStatusAndBackButton', () => {
    const element = renderPracticeDetail({ kind: 'Loading', id: ID }, NOW);
    expect(element.querySelector('[role="status"]')?.textContent).toBe('読み込み中…');
    expect(element.querySelector('#practice-back')).not.toBeNull();
  });

  it('renderPracticeDetail_withNotFound_showsMessageWithoutReloadButton', () => {
    const element = renderPracticeDetail({ kind: 'Failed', id: ID, reason: 'NotFound' }, NOW);
    expect(element.querySelector('[role="alert"]')?.textContent).toBe('この練習会は見つかりませんでした');
    expect(element.querySelector('[data-action="practice-open"]')).toBeNull();
    expect(element.querySelector('#practice-back')).not.toBeNull();
  });

  it.each(['Communication', 'Unexpected'] as const)('renderPracticeDetail_with%sFailure_showsMessageAndReloadButtonForSameId', (reason) => {
    const element = renderPracticeDetail({ kind: 'Failed', id: ID, reason }, NOW);
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('読み込めませんでした');
    const reload = element.querySelector('[data-action="practice-open"]');
    expect(reload?.getAttribute('data-id')).toBe(ID);
    expect(reload?.id).toBe(`practice-open-${ID}`);
    expect(reload?.textContent).toBe('もう一度読み込む');
  });
});
