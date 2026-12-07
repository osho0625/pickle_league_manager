import { describe, expect, it } from 'vitest';
import { isRoundScreen, parseHash } from '@/presentation/viewer/routing';

describe('parseHash', () => {
  it('parseHash_withRoundHash_returnsRound', () => {
    expect(parseHash('#/round')).toBe('round');
  });

  it('parseHash_withPracticeHash_returnsPractice', () => {
    expect(parseHash('#/practice')).toBe('practice');
  });
  it.each([
    ['末尾スラッシュ付き', '#/practice/'],
    ['大文字', '#/PRACTICE'],
    ['クエリ付き', '#/practice?x=1'],
    ['前に文字がある', 'x#/practice'],
  ])('parseHash_withPractice%s_returnsHome', (_label, hash) => {
    expect(parseHash(hash)).toBe('home');
  });
  it('parseHash_withOldAllHash_returnsRound', () => {
    expect(parseHash('#/all')).toBe('round');
  });

  it.each([
    ['空文字', ''],
    ['ルート', '#/'],
    ['#のみ', '#'],
    ['末尾スラッシュ付き', '#/round/'],
    ['大文字', '#/ROUND'],
    ['旧形式の末尾スラッシュ付き', '#/all/'],
    ['旧形式の大文字', '#/ALL'],
    ['前に文字がある', 'x#/round'],
    ['クエリ付き', '#/round?x=1'],
    ['未知の画面', '#/x'],
    ['以前の形式（スラッシュなし）', '#all'],
  ])('parseHash_with%s_returnsHome', (_label, hash) => {
    expect(parseHash(hash)).toBe('home');
  });
});
describe('isRoundScreen', () => {
  it('isRoundScreen_withHomeAndRound_returnsTrue', () => {
    expect(isRoundScreen('home')).toBe(true);
    expect(isRoundScreen('round')).toBe(true);
  });
  it('isRoundScreen_withPractice_returnsFalse', () => {
    expect(isRoundScreen('practice')).toBe(false);
  });
});
