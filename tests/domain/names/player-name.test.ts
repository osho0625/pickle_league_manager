import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PlayerName } from '@/domain/names/player-name';

function failureOf(raw: string): { field: string; code: string; params?: Readonly<Record<string, string | number>> } {
  const result = PlayerName.parse(raw);
  if (result.ok) {
    throw new Error(`成功してしまいました: ${raw}`);
  }
  return result.error;
}

describe('PlayerName.parse', () => {
  it('parse_withPlainName_returnsValue', () => {
    const result = PlayerName.parse('山田太郎');
    expect(result.ok && result.value.value).toBe('山田太郎');
  });

  it('parse_withFullWidthAlphanumericsAndSpaces_normalizes', () => {
    const result = PlayerName.parse('  Ｔａｒｏ　　Ｙａｍａｄａ ');
    expect(result.ok && result.value.value).toBe('Taro Yamada');
  });

  it('parse_withHalfWidthKatakana_normalizesToFullWidth', () => {
    const result = PlayerName.parse('ﾔﾏﾀﾞ');
    expect(result.ok && result.value.value).toBe('ヤマダ');
  });

  it('parse_withEmptyOrBlank_returnsRequired', () => {
    expect(failureOf('')).toEqual({ field: 'playerName', code: 'REQUIRED' });
    expect(failureOf(' \u3000 ')).toEqual({ field: 'playerName', code: 'REQUIRED' });
  });

  it('parse_withTwentyCodePoints_succeeds', () => {
    expect(PlayerName.parse('あ'.repeat(20)).ok).toBe(true);
  });

  it('parse_withTwentyOneCodePoints_returnsTooLong', () => {
    expect(failureOf('あ'.repeat(21))).toEqual({ field: 'playerName', code: 'TOO_LONG', params: { max: 20, actual: 21 } });
  });

  it('parse_withTwentyEmoji_countsByCodePointAndSucceeds', () => {
    expect(PlayerName.parse('😀'.repeat(20)).ok).toBe(true);
    expect(failureOf('😀'.repeat(21)).code).toBe('TOO_LONG');
  });

  it.each(['山田<太郎', '山田>太郎', '山田\u0000太郎', '山田\u200b太郎'])('parse_withForbiddenChar%j_returnsInvalidChar', (raw) => {
    expect(failureOf(raw).code).toBe('INVALID_CHAR');
  });

  it.each([
    ['中黒', '山田・佐藤'],
    ['スラッシュ', '山田/佐藤'],
    ['全角スラッシュ', '山田／佐藤'],
    ['カンマ', '山田,佐藤'],
    ['全角カンマ', '山田，佐藤'],
    ['読点', '山田、佐藤'],
    ['半角中黒', '山田･佐藤'],
  ])('parse_withSeparator%s_returnsInvalidChar', (_label, raw) => {
    expect(failureOf(raw)).toEqual({ field: 'playerName', code: 'INVALID_CHAR' });
  });

  it.each(['OPEN', 'open', 'Open', 'ＯＰＥＮ', 'ｏｐｅｎ', ' OPEN '])('parse_withReservedWord%j_returnsReservedWord', (raw) => {
    expect(failureOf(raw)).toEqual({ field: 'playerName', code: 'RESERVED_WORD' });
  });

  it('parse_withNameContainingOpenAsPart_succeeds', () => {
    expect(PlayerName.parse('Opens').ok).toBe(true);
    expect(PlayerName.parse('OPEN太郎').ok).toBe(true);
  });
});

describe('PlayerName.of', () => {
  it('of_withValidName_returnsPlayerName', () => {
    expect(PlayerName.of('山田').value).toBe('山田');
  });

  it('of_withInvalidName_throwsDomainValidationErrorWithIssue', () => {
    expect(() => PlayerName.of('')).toThrow(DomainValidationError);
    expect(() => PlayerName.of('山田・佐藤')).toThrow(
      expect.objectContaining({ issues: [{ field: 'playerName', code: 'INVALID_CHAR' }] }),
    );
  });
});

describe('PlayerName.isOpenToken', () => {
  it.each(['OPEN', 'open', 'ＯＰＥＮ', ' Open '])('isOpenToken_with%j_returnsTrue', (raw) => {
    expect(PlayerName.isOpenToken(raw)).toBe(true);
  });

  it.each(['', 'OPENS', 'オープン', '山田'])('isOpenToken_with%j_returnsFalse', (raw) => {
    expect(PlayerName.isOpenToken(raw)).toBe(false);
  });
});

describe('PlayerName.key / equals', () => {
  it('key_withNormalizedValue_equalsValue', () => {
    const name = PlayerName.of('ＡＢ　ｃ');
    expect(name.key).toBe('AB c');
    expect(name.key).toBe(name.value);
  });

  it('equals_withSameNormalizedValue_returnsTrue', () => {
    expect(PlayerName.of('ＡＢ').equals(PlayerName.of('AB'))).toBe(true);
  });

  it('equals_withDifferentValue_returnsFalse', () => {
    expect(PlayerName.of('山田').equals(PlayerName.of('佐藤'))).toBe(false);
  });
});
