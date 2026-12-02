import { describe, expect, it } from 'vitest';
import { parseHash } from '@/presentation/viewer/routing';

describe('parseHash', () => {
  it('parseHash_withAllHash_returnsAll', () => {
    expect(parseHash('#/all')).toBe('all');
  });

  it.each([
    ['空文字', ''],
    ['ルート', '#/'],
    ['#のみ', '#'],
    ['末尾スラッシュ付き', '#/all/'],
    ['大文字', '#/ALL'],
    ['前に文字がある', 'x#/all'],
    ['クエリ付き', '#/all?x=1'],
    ['未知の画面', '#/x'],
    ['以前の形式（スラッシュなし）', '#all'],
  ])('parseHash_with%s_returnsHome', (_label, hash) => {
    expect(parseHash(hash)).toBe('home');
  });
});
