import { describe, expect, it } from 'vitest';
import {
  formatCourtLabel,
  formatPointDiff,
  formatRoundTitle,
  formatScore,
  PRACTICE_VIEWER_MESSAGES,
  STANDINGS_COLUMNS,
} from '@/presentation/viewer/practice-view-text';

describe('practice-view-text', () => {
  it('formatRoundTitle_withNumber_returnsTitle', () => {
    expect(formatRoundTitle(2)).toBe('ラウンド 2');
  });
  it('formatCourtLabel_withNumber_returnsLabel', () => {
    expect(formatCourtLabel(1)).toBe('コート1');
  });
  it.each([
    [0, '0'],
    [5, '+5'],
    [-3, '−3'],
  ])('formatPointDiff_with%i_returns%s', (diff, expected) => {
    expect(formatPointDiff(diff)).toBe(expected);
  });
  it('formatScore_withScores_returnsDashSeparated', () => {
    expect(formatScore(11, 9)).toBe('11 − 9');
    expect(formatScore(0, 0)).toBe('0 − 0');
  });
  it('formatScore_withNoResult_returnsEmDash', () => {
    expect(formatScore(null, null)).toBe('—');
  });
  it('STANDINGS_COLUMNS_includesDraws', () => {
    expect(STANDINGS_COLUMNS).toEqual(['順位', '名前', '勝', '敗', '分', '得点', '失点', '得失点差']);
  });
  it('messages_notStartedAndNotParticipating_matchSpec', () => {
    expect(PRACTICE_VIEWER_MESSAGES.notStarted).toBe('今日の試合はまだ始まっていません');
    expect(PRACTICE_VIEWER_MESSAGES.notParticipating).toBe('今日は不参加です');
  });
});