import { describe, expect, it } from 'vitest';
import { combinations } from '@/domain/practice/pairing-combinations';

describe('combinations', () => {
  it('combinations_withFourChooseTwo_returnsSixInLexicographicOrder', () => {
    expect([...combinations([1, 2, 3, 4], 2)]).toEqual([[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]]);
  });

  it('combinations_withKEqualToLength_returnsTheWholeListOnce', () => {
    expect([...combinations([5, 6, 7], 3)]).toEqual([[5, 6, 7]]);
  });

  it('combinations_withKZero_returnsOneEmptyCombination', () => {
    expect([...combinations([1, 2], 0)]).toEqual([[]]);
    expect([...combinations([], 0)]).toEqual([[]]);
  });

  it('combinations_withKLargerThanLength_returnsNothing', () => {
    expect([...combinations([1, 2], 3)]).toEqual([]);
    expect([...combinations([], 1)]).toEqual([]);
  });

  it('combinations_keepsGivenValueOrderAsTheBasis', () => {
    expect([...combinations([9, 3, 5], 2)]).toEqual([[9, 3], [9, 5], [3, 5]]);
  });

  it('combinations_withTwelveChooseFour_returns495', () => {
    expect([...combinations(Array.from({ length: 12 }, (_, i) => i), 4)]).toHaveLength(495);
  });
});
