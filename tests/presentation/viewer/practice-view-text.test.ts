import { describe, expect, it } from 'vitest';
import {
  formatCourtLabel,
  formatPointDiff,
  formatRoundTitle,
  formatScore,
  formatSelfCourtLabel,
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
  it('formatSelfCourtLabel_withNumber_returnsNumberThenCourt', () => {
    expect(formatSelfCourtLabel(3)).toBe('3コート');
    expect(formatSelfCourtLabel(1)).toBe('1コート');
  });
  it('messages_viewingSuffixAndLabels_matchSpec', () => {
    expect(PRACTICE_VIEWER_MESSAGES.viewingSuffix).toBe(' さんの試合を表示中');
    expect(PRACTICE_VIEWER_MESSAGES.pairLabel).toBe('ペア：');
    expect(PRACTICE_VIEWER_MESSAGES.opponentsLabel).toBe('相手：');
  });
  it.each(['partner', 'opponents', 'changeName'])('%s_always_isRemoved', (key) => {
    expect(Object.keys(PRACTICE_VIEWER_MESSAGES)).not.toContain(key);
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