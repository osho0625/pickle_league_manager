import { describe, expect, it } from 'vitest';
import { TeamDisplayNameError } from '@/domain/team/team-errors';
import { TeamDisplayName } from '@/domain/team/team-display-name';

function reasonOf(raw: string): string | null {
  try {
    TeamDisplayName.create(raw);
    return null;
  } catch (error) {
    return error instanceof TeamDisplayNameError ? error.reason : 'OTHER';
  }
}

describe('TeamDisplayName', () => {
  it('create_withOneChar_succeeds', () => {
    expect(TeamDisplayName.create('あ').value).toBe('あ');
  });

  it('create_withTwentyChars_succeeds', () => {
    expect(TeamDisplayName.create('あ'.repeat(20)).value).toHaveLength(20);
  });

  it('create_withTwentyOneChars_throwsTooLong', () => {
    expect(reasonOf('あ'.repeat(21))).toBe('TOO_LONG');
  });

  it('create_withEmpty_throwsEmpty', () => {
    expect(reasonOf('')).toBe('EMPTY');
  });

  it('create_withOnlySpaces_throwsEmpty', () => {
    expect(reasonOf(' \u3000 ')).toBe('EMPTY');
  });

  it('create_trimsSurroundingSpaces', () => {
    expect(TeamDisplayName.create('  横浜クラブ \u3000').value).toBe('横浜クラブ');
  });

  it('create_countsTwentyCharsAfterTrim', () => {
    expect(TeamDisplayName.create(` ${'a'.repeat(20)} `).value).toHaveLength(20);
  });

  it('create_countsSurrogatePairAsOneChar', () => {
    expect(TeamDisplayName.create('😀'.repeat(20)).value).toBe('😀'.repeat(20));
    expect(reasonOf('😀'.repeat(21))).toBe('TOO_LONG');
  });

  it('equals_comparesValue', () => {
    expect(TeamDisplayName.create('a').equals(TeamDisplayName.create(' a '))).toBe(true);
    expect(TeamDisplayName.create('a').equals(TeamDisplayName.create('b'))).toBe(false);
  });
});