import { describe, expect, it } from 'vitest';
import { parseHash } from '@/presentation/viewer/routing';

describe('parseHash', () => {
  it('parseHash_withRoundHash_returnsRound', () => {
    expect(parseHash('#/round')).toBe('round');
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
