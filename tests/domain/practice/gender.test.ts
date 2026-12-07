import { describe, expect, it } from 'vitest';
import { effectiveGender, parseGenderToken } from '@/domain/practice/gender';

describe('effectiveGender', () => {
  it('effectiveGender_withMale_returnsMale', () => {
    expect(effectiveGender('MALE')).toBe('MALE');
  });

  it('effectiveGender_withFemale_returnsFemale', () => {
    expect(effectiveGender('FEMALE')).toBe('FEMALE');
  });

  it('effectiveGender_withUnset_returnsMale', () => {
    expect(effectiveGender('UNSET')).toBe('MALE');
  });
});

describe('parseGenderToken', () => {
  it.each(['男', '男性', 'M', 'm'])('parseGenderToken_with%s_returnsMale', (raw) => {
    expect(parseGenderToken(raw)).toBe('MALE');
  });

  it.each(['女', '女性', 'F', 'f'])('parseGenderToken_with%s_returnsFemale', (raw) => {
    expect(parseGenderToken(raw)).toBe('FEMALE');
  });

  it.each(['', '   ', '\u3000'])('parseGenderToken_withBlank_returnsUnset', (raw) => {
    expect(parseGenderToken(raw)).toBe('UNSET');
  });

  it('parseGenderToken_withSurroundingSpaces_trims', () => {
    expect(parseGenderToken(' 女 ')).toBe('FEMALE');
    expect(parseGenderToken('\tm\n')).toBe('MALE');
  });

  it.each(['X', '男女', 'male', 'ＭＭ', '1'])('parseGenderToken_with%s_returnsInvalid', (raw) => {
    expect(parseGenderToken(raw)).toBe('INVALID');
  });
});