import { describe, expect, it } from 'vitest';
import { DisplayMode } from '@/domain/team/display-mode';

describe('DisplayMode.fromServer', () => {
  it.each([
    ['practice', 'practice'],
    ['match', 'match'],
    ['unselected', 'unselected'],
  ] as const)('fromServer_with%s_returns%s', (raw, expected) => {
    expect(DisplayMode.fromServer(raw)).toBe(expected);
  });

  it('fromServer_withNull_returnsUnselected', () => {
    expect(DisplayMode.fromServer(null)).toBe('unselected');
  });

  it.each(['', 'Practice', 'other', ' match'])('fromServer_withUnknown(%j)_returnsUnselected', (raw) => {
    expect(DisplayMode.fromServer(raw)).toBe('unselected');
  });
});