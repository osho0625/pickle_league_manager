import { describe, expect, it } from 'vitest';
import { isRoundScreen, parseHash } from '@/presentation/viewer/routing';

describe('parseHash（交流戦）', () => {
  it('parseHash_withRoundHash_returnsRound', () => {
    expect(parseHash('#/round')).toBe('round');
  });
  it('parseHash_withOldAllHash_returnsRound', () => {
    expect(parseHash('#/all')).toBe('round');
  });
  it.each([
    ['空文字', ''],
    ['ルート', '#/'],
    ['末尾スラッシュ付き', '#/round/'],
    ['大文字', '#/ROUND'],
    ['クエリ付き', '#/round?x=1'],
    ['未知の画面', '#/x'],
    ['練習のハッシュ（モードに合わない）', '#/total'],
    ['廃止した練習のハッシュ', '#/practice'],
  ])('parseHash_with%s_returnsHome', (_label, hash) => {
    expect(parseHash(hash)).toBe('home');
  });
});

describe('parseHash（練習）', () => {
  it('parseHash_withTotalHash_returnsTotal', () => {
    expect(parseHash('#/total', 'practice')).toBe('total');
  });
  it.each([
    ['空文字', ''],
    ['今日', '#/today'],
    ['交流戦のハッシュ（モードに合わない）', '#/round'],
    ['未知', '#/x'],
    ['末尾スラッシュ付き', '#/total/'],
  ])('parseHash_with%s_returnsToday', (_label, hash) => {
    expect(parseHash(hash, 'practice')).toBe('today');
  });
});

describe('isRoundScreen', () => {
  it('isRoundScreen_withHomeAndRound_returnsTrue', () => {
    expect(isRoundScreen('home')).toBe(true);
    expect(isRoundScreen('round')).toBe(true);
  });
  it('isRoundScreen_withPracticeViews_returnsFalse', () => {
    expect(isRoundScreen('today')).toBe(false);
    expect(isRoundScreen('total')).toBe(false);
  });
});