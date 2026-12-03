import { describe, expect, it } from 'vitest';
import { RosterExtractor } from '@/domain/event/roster-extractor';
import { type MatchSpec, buildMatch, SAMPLE_SPECS } from '../../support/domain-builders';

const extractor = new RosterExtractor();

function namesOf(specs: readonly MatchSpec[]): string[] {
  return extractor.extract(specs.map((spec) => buildMatch(spec))).map((name) => name.value);
}

describe('RosterExtractor.extract', () => {
  it('extract_withEmptyMatches_returnsEmptyArray', () => {
    expect(extractor.extract([])).toEqual([]);
  });

  it('extract_withSingleMatch_returnsPair1FirstSecondThenPair2FirstSecond', () => {
    expect(namesOf([[1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']]])).toEqual(['山田', '佐藤', '鈴木', '高橋']);
  });

  it('extract_withSampleSpecs_returnsFirstAppearanceOrderWithoutDuplicates', () => {
    expect(namesOf(SAMPLE_SPECS)).toEqual(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村']);
  });

  it('extract_withShuffledMatches_returnsSameOrderAsSortedInput', () => {
    const shuffled = [SAMPLE_SPECS[5], SAMPLE_SPECS[2], SAMPLE_SPECS[0], SAMPLE_SPECS[4], SAMPLE_SPECS[1], SAMPLE_SPECS[3]];
    expect(namesOf(shuffled)).toEqual(namesOf(SAMPLE_SPECS));
  });

  it('extract_withCourtsOutOfOrderInSameRound_ordersByCourtAscending', () => {
    const specs: MatchSpec[] = [
      [1, 'B', ['田中', '伊藤'], ['渡辺', '中村']],
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
    ];
    expect(namesOf(specs)).toEqual(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村']);
  });

  it('extract_withOpenSlots_excludesOpenAndKeepsNamedPlayers', () => {
    const specs: MatchSpec[] = [[1, 'A', ['山田', 'OPEN'], ['OPEN', '高橋']]];
    expect(namesOf(specs)).toEqual(['山田', '高橋']);
  });

  it('extract_withAllSlotsOpen_returnsEmptyArray', () => {
    expect(namesOf([[1, 'A', ['OPEN', 'OPEN'], ['OPEN', 'OPEN']]])).toEqual([]);
  });

  it('extract_withSameNameInDifferentRounds_countsOnce', () => {
    const specs: MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
    ];
    expect(namesOf(specs)).toEqual(['山田', '佐藤', '鈴木', '高橋']);
  });

  it('extract_withNamesDifferingOnlyByCase_treatsAsDifferentPlayers', () => {
    const specs: MatchSpec[] = [[1, 'A', ['Sato', 'sato'], ['鈴木', '高橋']]];
    expect(namesOf(specs)).toEqual(['Sato', 'sato', '鈴木', '高橋']);
  });

  it('extract_withFullWidthAndHalfWidthNames_dedupesAfterNormalization', () => {
    const specs: MatchSpec[] = [[1, 'A', ['ＡＢＣ', 'ABC'], ['鈴木', '高橋']]];
    expect(namesOf(specs)).toEqual(['ABC', '鈴木', '高橋']);
  });

  it('extract_withMoreThanOneHundredPlayers_returnsAllWithoutValidatingLimit', () => {
    const specs: MatchSpec[] = [];
    for (let round = 1; round <= 26; round += 1) {
      const base = (round - 1) * 4;
      specs.push([round, 'A', [`選手${base + 1}`, `選手${base + 2}`], [`選手${base + 3}`, `選手${base + 4}`]]);
    }
    expect(namesOf(specs)).toHaveLength(104);
  });
});
