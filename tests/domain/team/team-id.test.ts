import { describe, expect, it } from 'vitest';
import { ReservedTeamIds } from '@/domain/team/reserved-team-ids';
import { TeamIdError } from '@/domain/team/team-errors';
import { TeamId } from '@/domain/team/team-id';

function reasonOf(raw: string): string | null {
  try {
    TeamId.create(raw);
    return null;
  } catch (error) {
    return error instanceof TeamIdError ? error.reason : 'UNEXPECTED';
  }
}

describe('TeamId.create', () => {
  it.each(['abc', 'a-c', 'kpc-yokohama', 'a'.repeat(30), '1a2', 'kpc-admin'])('create_withValid(%s)_returnsTeamId', (raw) => {
    expect(TeamId.create(raw).value).toBe(raw);
  });

  it('create_with2Chars_isTooShort', () => {
    expect(reasonOf('ab')).toBe('TOO_SHORT');
  });

  it('create_withEmpty_isTooShort', () => {
    expect(reasonOf('')).toBe('TOO_SHORT');
  });

  it('create_with31Chars_isTooLong', () => {
    expect(reasonOf('a'.repeat(31))).toBe('TOO_LONG');
  });

  it.each(['ABC', 'abC', 'ab_c', 'ab c', 'ab.c', '日本語チーム', 'ab/c', "ab'c"])('create_withInvalidChar(%s)_isInvalidCharacter', (raw) => {
    expect(reasonOf(raw)).toBe('INVALID_CHARACTER');
  });

  it.each(['-abc', 'abc-', '-abc-'])('create_withHyphenAtEdge(%s)_isHyphenAtEdge', (raw) => {
    expect(reasonOf(raw)).toBe('HYPHEN_AT_EDGE');
  });

  it.each([...ReservedTeamIds.LIST.filter((word) => word.length >= 3)])('create_withReservedWord(%s)_isReserved', (word) => {
    expect(reasonOf(word)).toBe('RESERVED');
  });

  it('create_with2CharsOverlappingReservedRule_prefersTooShortOverReserved', () => {
    // 検査順序の固定: 短さ → 長さ → 文字 → 端のハイフン → 予約語
    expect(reasonOf('A')).toBe('TOO_SHORT');
    expect(reasonOf('-' + 'a'.repeat(30))).toBe('TOO_LONG');
    expect(reasonOf('Admin')).toBe('INVALID_CHARACTER');
    expect(reasonOf('-admin')).toBe('HYPHEN_AT_EDGE');
  });

  it('create_withKpcAdmin_isNotReserved', () => {
    expect(TeamId.tryCreate('kpc-admin')).not.toBeNull();
  });
});

describe('TeamId.tryCreate', () => {
  it('tryCreate_withInvalid_returnsNullWithoutThrowing', () => {
    expect(TeamId.tryCreate('ab')).toBeNull();
    expect(TeamId.tryCreate('admin')).toBeNull();
    expect(TeamId.tryCreate('a,b=c')).toBeNull();
  });

  it('tryCreate_withValid_returnsTeamId', () => {
    expect(TeamId.tryCreate('kpc-yokohama')?.value).toBe('kpc-yokohama');
  });
});

describe('TeamId.equals', () => {
  it('equals_comparesByValue', () => {
    expect(TeamId.create('abc').equals(TeamId.create('abc'))).toBe(true);
    expect(TeamId.create('abc').equals(TeamId.create('abd'))).toBe(false);
  });
});
