import { describe, expect, it } from 'vitest';
import { PracticeDate } from '@/domain/practice/practice-date';
import {
  PRACTICE_VIEWER_MESSAGES,
  STANDINGS_COLUMNS,
  formatPointDiff,
  formatCourtLabel,
  formatPracticeDate,
  formatRoundTitle,
  formatSessionCounts,
} from '@/presentation/viewer/practice-view-text';

const NOW = new Date(2026, 11, 20, 12, 0, 0);

describe('formatPracticeDate', () => {
  it('formatPracticeDate_inCurrentYear_returnsMonthDayWeekday', () => {
    expect(formatPracticeDate(PracticeDate.of('2026-12-05'), NOW)).toBe('12/5（土）');
  });

  it('formatPracticeDate_withDifferentYear_prependsYear', () => {
    expect(formatPracticeDate(PracticeDate.of('2025-12-05'), NOW)).toBe('2025/12/5（金）');
    expect(formatPracticeDate(PracticeDate.of('2027-01-01'), NOW)).toBe('2027/1/1（金）');
  });

  it('formatPracticeDate_doesNotZeroPad', () => {
    expect(formatPracticeDate(PracticeDate.of('2026-01-02'), NOW)).toBe('1/2（金）');
  });

  it.each([
    ['2026-12-06', '日'],
    ['2026-12-07', '月'],
    ['2026-12-08', '火'],
    ['2026-12-09', '水'],
    ['2026-12-10', '木'],
    ['2026-12-11', '金'],
    ['2026-12-12', '土'],
  ])('formatPracticeDate_for%s_hasWeekday%s', (raw, weekday) => {
    expect(formatPracticeDate(PracticeDate.of(raw), NOW)).toContain(`（${weekday}）`);
  });

  it('formatPracticeDate_withLeapDay_returnsFebruary29', () => {
    expect(formatPracticeDate(PracticeDate.of('2028-02-29'), new Date(2028, 0, 1))).toBe('2/29（火）');
  });

  it('formatPracticeDate_usesNowYearBoundaryInLocalTime', () => {
    expect(formatPracticeDate(PracticeDate.of('2026-12-31'), new Date(2026, 11, 31, 23, 59))).toBe('12/31（木）');
    expect(formatPracticeDate(PracticeDate.of('2026-12-31'), new Date(2027, 0, 1, 0, 1))).toBe('2026/12/31（木）');
  });
});

describe('PRACTICE_VIEWER_MESSAGES', () => {
  it('hasTheFixedTexts', () => {
    expect(PRACTICE_VIEWER_MESSAGES.noSessions).toBe('練習会はまだありません');
    expect(PRACTICE_VIEWER_MESSAGES.loadFailed).toBe('読み込めませんでした。通信を確認して、もう一度お試しください');
    expect(PRACTICE_VIEWER_MESSAGES.tabTotal).toBe('通算成績');
  });
});

describe('formatSessionCounts', () => {
  it('formatSessionCounts_withCounts_returnsMembersAndRounds', () => {
    expect(formatSessionCounts(8, 3)).toBe('8名・3ラウンド');
    expect(formatSessionCounts(0, 0)).toBe('0名・0ラウンド');
  });
});

describe('formatPointDiff', () => {
  it.each([
    [6, '+6'],
    [0, '0'],
    [-11, '−11'],
  ])('formatPointDiff_for%i_returns%s', (diff, expected) => {
    expect(formatPointDiff(diff)).toBe(expected);
  });
});

describe('STANDINGS_COLUMNS', () => {
  it('STANDINGS_COLUMNS_hasSevenLabelsInDisplayOrder', () => {
    expect(STANDINGS_COLUMNS).toEqual(['順位', '名前', '勝', '敗', '得点', '失点', '得失点差']);
  });
});

describe('formatRoundTitle / formatCourtLabel', () => {
  it('formatRoundTitle_withNumber_returnsRoundWithSpace', () => {
    expect(formatRoundTitle(2)).toBe('ラウンド 2');
  });

  it('formatCourtLabel_withNumber_returnsCourtWithoutSpace', () => {
    expect(formatCourtLabel(3)).toBe('コート3');
  });
});
