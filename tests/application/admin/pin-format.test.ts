import { describe, expect, it } from 'vitest';
import { isValidPinFormat, PIN_MAX_LENGTH, PIN_MIN_LENGTH } from '@/application/admin/pin-format';

describe('isValidPinFormat', () => {
  it('constants_matchServerRange', () => {
    expect([PIN_MIN_LENGTH, PIN_MAX_LENGTH]).toEqual([8, 64]);
  });

  it.each([
    ['7文字', 'a'.repeat(7), false],
    ['8文字（下限）', 'a'.repeat(8), true],
    ['64文字（上限）', 'a'.repeat(64), true],
    ['65文字', 'a'.repeat(65), false],
    ['空文字', '', false],
    ['制御文字（タブ）を含む', 'abcd\tefgh', false],
    ['制御文字（NUL）を含む', 'abcdefg\u0000h', false],
    ['制御文字（DEL）を含む', 'abcdefg\u007fh', false],
    ['制御文字（C1）を含む', 'abcdefg\u0085h', false],
    ['制御文字（改行）を含む', 'abcdefg\nh', false],
    ['半角スペースを含む（制御文字ではない）', 'abcd efgh', true],
    ['全角文字8文字', 'あいうえおかきく', true],
    ['サロゲートペア8文字（コードポイントで数える）', '😀'.repeat(8), true],
    ['サロゲートペア4文字（8コードユニットでも不足）', '😀'.repeat(4), false],
    ['サロゲートペア65文字（上限超過）', '😀'.repeat(65), false],
  ])('isValidPinFormat_%s_returns%s', (_label, pin, expected) => {
    expect(isValidPinFormat(pin)).toBe(expected);
  });
});
