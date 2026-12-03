import { describe, expect, it } from 'vitest';
import { AbsentEntry } from '@/domain/event/absent-entry';
import { PlayerName } from '@/domain/names/player-name';
import { RoundNumber } from '@/domain/schedule/round-number';

const name = (text: string): PlayerName => PlayerName.of(text);
const round = (n: number): RoundNumber => RoundNumber.of(n);

describe('AbsentEntry.of', () => {
  it('of_withNameAndRound_keepsBothValues', () => {
    const entry = AbsentEntry.of(name('山田'), round(3));
    expect(entry.name.value).toBe('山田');
    expect(entry.fromRound.value).toBe(3);
  });

  it('of_withBoundaryRounds_acceptsFirstAndLast', () => {
    expect(AbsentEntry.of(name('山田'), round(1)).fromRound.value).toBe(1);
    expect(AbsentEntry.of(name('山田'), round(30)).fromRound.value).toBe(30);
  });
});

describe('AbsentEntry.isAbsentAt', () => {
  const entry = AbsentEntry.of(name('山田'), round(3));

  it('isAbsentAt_withRoundBeforeStart_returnsFalse', () => {
    expect(entry.isAbsentAt(round(2))).toBe(false);
    expect(entry.isAbsentAt(round(1))).toBe(false);
  });

  it('isAbsentAt_withStartRound_returnsTrue', () => {
    expect(entry.isAbsentAt(round(3))).toBe(true);
  });

  it('isAbsentAt_withRoundAfterStart_returnsTrue', () => {
    expect(entry.isAbsentAt(round(4))).toBe(true);
    expect(entry.isAbsentAt(round(30))).toBe(true);
  });

  it('isAbsentAt_withStartRoundOne_returnsTrueForEveryRound', () => {
    const fromFirst = AbsentEntry.of(name('山田'), round(1));
    expect(fromFirst.isAbsentAt(round(1))).toBe(true);
    expect(fromFirst.isAbsentAt(round(30))).toBe(true);
  });
});

describe('AbsentEntry.equals', () => {
  it('equals_withSameNameAndRound_returnsTrue', () => {
    expect(AbsentEntry.of(name('山田'), round(3)).equals(AbsentEntry.of(name('山田'), round(3)))).toBe(true);
  });

  it('equals_withDifferentRound_returnsFalse', () => {
    expect(AbsentEntry.of(name('山田'), round(3)).equals(AbsentEntry.of(name('山田'), round(4)))).toBe(false);
  });

  it('equals_withDifferentName_returnsFalse', () => {
    expect(AbsentEntry.of(name('山田'), round(3)).equals(AbsentEntry.of(name('佐藤'), round(3)))).toBe(false);
  });
});
