import { describe, expect, it } from 'vitest';
import { countCodePoints, hasForbiddenChar, normalizeText } from '@/domain/common/text-rules';

describe('normalizeText', () => {
  it('normalizeText_withFullWidthAlphanumerics_convertsToHalfWidth', () => {
    expect(normalizeText('ＡＢＣ１２３')).toBe('ABC123');
  });

  it('normalizeText_withHalfWidthKatakana_convertsToFullWidth', () => {
    expect(normalizeText('ﾔﾏﾀﾞ')).toBe('ヤマダ');
  });

  it('normalizeText_withSurroundingSpaces_trims', () => {
    expect(normalizeText('  田中  ')).toBe('田中');
    expect(normalizeText('\u3000田中\u3000')).toBe('田中');
  });

  it('normalizeText_withConsecutiveSpaces_collapsesToSingleHalfWidthSpace', () => {
    expect(normalizeText('田中   太郎')).toBe('田中 太郎');
    expect(normalizeText('田中\u3000\u3000太郎')).toBe('田中 太郎');
    expect(normalizeText('a \t\n b')).toBe('a b');
  });

  it('normalizeText_withEmptyOrBlank_returnsEmptyString', () => {
    expect(normalizeText('')).toBe('');
    expect(normalizeText(' \u3000 ')).toBe('');
  });

  it('normalizeText_withAlreadyNormalizedText_returnsSame', () => {
    expect(normalizeText('山田 太郎')).toBe('山田 太郎');
  });

  it('normalizeText_withFullWidthSeparators_convertsSlashAndComma', () => {
    expect(normalizeText('Ａ／Ｂ，Ｃ')).toBe('A/B,C');
  });
});

describe('countCodePoints', () => {
  it('countCodePoints_withAscii_returnsLength', () => {
    expect(countCodePoints('abc')).toBe(3);
  });

  it('countCodePoints_withJapanese_countsEachCharacter', () => {
    expect(countCodePoints('山田太郎')).toBe(4);
  });

  it('countCodePoints_withEmoji_countsSurrogatePairAsOne', () => {
    expect(countCodePoints('😀')).toBe(1);
    expect('😀'.length).toBe(2);
    expect(countCodePoints('a😀b')).toBe(3);
  });

  it('countCodePoints_withEmptyString_returnsZero', () => {
    expect(countCodePoints('')).toBe(0);
  });
});

describe('hasForbiddenChar', () => {
  it.each([
    ['制御文字(NUL)', 'a\u0000b'],
    ['制御文字(DEL)', 'a\u007fb'],
    ['書式文字(ゼロ幅スペース)', 'a\u200bb'],
    ['書式文字(RLO)', 'a\u202eb'],
    ['行区切り(U+2028)', 'a\u2028b'],
    ['段落区切り(U+2029)', 'a\u2029b'],
    ['小なり', 'a<b'],
    ['大なり', 'a>b'],
  ])('hasForbiddenChar_with%s_returnsTrue', (_label, text) => {
    expect(hasForbiddenChar(text)).toBe(true);
  });

  it.each(['山田 太郎', 'abc', '😀', '・', 'a-b_c', "O'Neil", ''])('hasForbiddenChar_withAllowed"%s"_returnsFalse', (text) => {
    expect(hasForbiddenChar(text)).toBe(false);
  });
});
