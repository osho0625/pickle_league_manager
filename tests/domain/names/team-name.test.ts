import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { TeamName } from '@/domain/names/team-name';

describe('TeamName.parse', () => {
  it('parse_withPlainName_returnsValue', () => {
    const result = TeamName.parse('チームA');
    expect(result.ok && result.value.value).toBe('チームA');
  });

  it('parse_withFullWidthAndSpaces_normalizes', () => {
    const result = TeamName.parse('　ＴＥＡＭ　　１ ');
    expect(result.ok && result.value.value).toBe('TEAM 1');
  });

  it('parse_withEmpty_returnsRequired', () => {
    expect(TeamName.parse('  ')).toEqual({ ok: false, error: { field: 'teamName', code: 'REQUIRED' } });
  });

  it('parse_withTwentyCodePoints_succeeds', () => {
    expect(TeamName.parse('あ'.repeat(20)).ok).toBe(true);
  });

  it('parse_withTwentyOneCodePoints_returnsTooLong', () => {
    expect(TeamName.parse('あ'.repeat(21))).toEqual({
      ok: false,
      error: { field: 'teamName', code: 'TOO_LONG', params: { max: 20, actual: 21 } },
    });
  });

  it('parse_withAngleBracket_returnsInvalidChar', () => {
    expect(TeamName.parse('<b>赤</b>')).toEqual({ ok: false, error: { field: 'teamName', code: 'INVALID_CHAR' } });
  });

  it('parse_withSeparatorsAndOpen_succeeds', () => {
    expect(TeamName.parse('赤・白/青,黄').ok).toBe(true);
    expect(TeamName.parse('OPEN').ok).toBe(true);
  });
});

describe('TeamName.of', () => {
  it('of_withValidName_returnsTeamName', () => {
    expect(TeamName.of('赤チーム').value).toBe('赤チーム');
  });

  it('of_withInvalidName_throwsDomainValidationError', () => {
    expect(() => TeamName.of('')).toThrow(DomainValidationError);
    expect(() => TeamName.of('あ'.repeat(21))).toThrow(DomainValidationError);
  });
});
