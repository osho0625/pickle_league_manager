import { describe, expect, it } from 'vitest';
import { RosterCsvParser } from '@/domain/practice/roster-csv-parser';

const parser = new RosterCsvParser();

describe('RosterCsvParser.parse: 見出し', () => {
  it('parse_withAndWithoutHeader_givesSameEntries', () => {
    const withHeader = parser.parse('名前,性別\n山口,男\n田中,女');
    const without = parser.parse('山口,男\n田中,女');
    expect(withHeader).toEqual(without);
    expect(without.entries).toEqual([
      { name: '山口', gender: 'MALE' },
      { name: '田中', gender: 'FEMALE' },
    ]);
  });

  it('parse_withHeaderNameOnly_skipsHeader', () => {
    expect(parser.parse('名前\n山口').entries).toEqual([{ name: '山口', gender: 'UNSET' }]);
  });

  it('parse_withHeaderSpaces_skipsHeader', () => {
    expect(parser.parse(' 名前 ,性別\n山口').entries).toHaveLength(1);
  });

  it('parse_withOtherHeaderWord_readsItAsMember', () => {
    const result = parser.parse('氏名\n山口,男');
    expect(result.entries.map((e) => e.name)).toEqual(['氏名', '山口']);
    expect(result.skippedLines).toEqual([]);
    expect(parser.parse('氏名,性別').skippedLines).toEqual([{ lineNumber: 1, reason: 'INVALID_GENDER' }]);
  });

  it('parse_withNameWordOnlyOnLaterLine_doesNotSkip', () => {
    expect(parser.parse('山口\n名前').entries.map((e) => e.name)).toEqual(['山口', '名前']);
  });
});

describe('RosterCsvParser.parse: 列と性別', () => {
  it('parse_withOneColumn_setsUnset', () => {
    expect(parser.parse('山口\n田中').entries.map((e) => e.gender)).toEqual(['UNSET', 'UNSET']);
  });

  it('parse_withEmptyGenderCell_setsUnset', () => {
    expect(parser.parse('山口,').entries).toEqual([{ name: '山口', gender: 'UNSET' }]);
  });

  it('parse_withGenderNotations_readsThem', () => {
    const result = parser.parse('a,男性\nb,m\nc,F\nd,女性\ne,M\nf,f');
    expect(result.entries.map((e) => e.gender)).toEqual(['MALE', 'MALE', 'FEMALE', 'FEMALE', 'MALE', 'FEMALE']);
  });

  it('parse_withThirdColumn_ignoresIt', () => {
    expect(parser.parse('山口,男,備考').entries).toEqual([{ name: '山口', gender: 'MALE' }]);
  });

  it('parse_withInvalidGender_skipsWithLineNumber', () => {
    const result = parser.parse('山口,男\n田中,X\n鈴木,女');
    expect(result.entries.map((e) => e.name)).toEqual(['山口', '鈴木']);
    expect(result.skippedLines).toEqual([{ lineNumber: 2, reason: 'INVALID_GENDER' }]);
  });

  it('parse_withEmptyName_skipsWithLineNumber', () => {
    const result = parser.parse('山口\n,男\n  ,女');
    expect(result.entries).toHaveLength(1);
    expect(result.skippedLines).toEqual([
      { lineNumber: 2, reason: 'EMPTY_NAME' },
      { lineNumber: 3, reason: 'EMPTY_NAME' },
    ]);
  });

  it('parse_withEmptyNameAndInvalidGender_reportsEmptyName', () => {
    expect(parser.parse(',X').skippedLines).toEqual([{ lineNumber: 1, reason: 'EMPTY_NAME' }]);
  });
});

describe('RosterCsvParser.parse: 形式', () => {
  it('parse_withBom_removesIt', () => {
    expect(parser.parse('\uFEFF山口,男').entries).toEqual([{ name: '山口', gender: 'MALE' }]);
  });

  it('parse_withBomAndHeader_skipsHeader', () => {
    expect(parser.parse('\uFEFF名前,性別\n山口,男').entries).toHaveLength(1);
  });

  it('parse_withCrlfLfAndCr_splitsRecords', () => {
    expect(parser.parse('a,男\r\nb,女\nc,男\rd,女').entries.map((e) => e.name)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('parse_withEmptyLines_ignoresThemWithoutCounting', () => {
    const result = parser.parse('\n山口\n\n   \n,\n田中\n');
    expect(result.entries.map((e) => e.name)).toEqual(['山口', '田中']);
    expect(result.skippedLines).toEqual([]);
  });

  it('parse_withEmptyText_returnsNothing', () => {
    expect(parser.parse('')).toEqual({ entries: [], skippedLines: [] });
  });

  it('parse_withQuotedCommaAndEscapedQuote_keepsCellText', () => {
    const result = parser.parse('"山口, 太郎",男\n"田中""A""",女');
    expect(result.entries.map((e) => e.name)).toEqual(['山口, 太郎', '田中"A"']);
  });

  it('parse_withQuotedNewline_keepsOneRecordAndCountsPhysicalLines', () => {
    const result = parser.parse('"山口\n太郎",男\n田中,X');
    expect(result.entries).toEqual([{ name: '山口\n太郎', gender: 'MALE' }]);
    expect(result.skippedLines).toEqual([{ lineNumber: 3, reason: 'INVALID_GENDER' }]);
  });

  it('parse_withQuotedGenderCell_readsIt', () => {
    expect(parser.parse('山口,"女"').entries).toEqual([{ name: '山口', gender: 'FEMALE' }]);
  });

  it('parse_withUnclosedQuote_takesRestAsCell', () => {
    expect(parser.parse('"山口,男').entries).toEqual([{ name: '山口,男', gender: 'UNSET' }]);
  });

  it('parse_withoutTrailingNewline_readsLastRecord', () => {
    expect(parser.parse('山口,男').entries).toHaveLength(1);
  });

  it('parse_keepsFullWidthAndHalfWidthNamesDistinct', () => {
    expect(parser.parse('ＡＢ\nAB').entries.map((e) => e.name)).toEqual(['ＡＢ', 'AB']);
  });
});