import { describe, expect, it } from 'vitest';
import { RoundOutOfRangeError } from '@/domain/errors/domain-errors';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { RoundNumber } from '@/domain/schedule/round-number';
import { buildSnapshot } from '../../support/domain-builders';

const builder = new RoundOverviewBuilder();
const round = (n: number): RoundNumber => RoundNumber.of(n);

describe('RoundOverviewBuilder.build', () => {
  it('build_withThreeRounds_returnsOverviewPerRoundInOrder', () => {
    const overviews = builder.build(buildSnapshot());
    expect(overviews.map((o) => o.round.value)).toEqual([1, 2, 3]);
    expect(overviews.map((o) => o.startTime.format())).toEqual(['19:25', '19:33', '19:41']);
  });

  it('build_withCurrentRoundTwo_marksOnlyRoundTwoAsCurrent', () => {
    const overviews = builder.build(buildSnapshot({ currentRound: 2 }));
    expect(overviews.map((o) => o.isCurrent)).toEqual([false, true, false]);
  });

  it('build_withNotStarted_marksNoRoundAsCurrent', () => {
    expect(builder.build(buildSnapshot({ currentRound: 0 })).some((o) => o.isCurrent)).toBe(false);
  });

  it('build_withoutMatchTable_returnsEmpty', () => {
    expect(builder.build(buildSnapshot({ specs: null }))).toEqual([]);
  });

  it('build_always_includesMatchesInCourtOrderWithSlots', () => {
    const [first] = builder.build(buildSnapshot());
    expect(first?.matches.map((m) => m.court.letter)).toEqual(['A', 'B']);
    expect(first?.matches[0]?.pair1.map((slot) => slot.name()?.value)).toEqual(['山田', '佐藤']);
    expect(first?.matches[1]?.pair2.map((slot) => slot.name()?.value)).toEqual(['渡辺', '中村']);
  });

  it('build_always_includesRestPlayersPerRound', () => {
    const overviews = builder.build(buildSnapshot());
    expect(overviews.map((o) => o.restPlayers.map((n) => n.value))).toEqual([['小林'], ['中村', '小林'], ['小林']]);
  });

  it('build_withOpenSlot_exposesOpenSlot', () => {
    const second = builder.build(buildSnapshot())[1];
    expect(second?.matches[1]?.pair2[1].isOpen()).toBe(true);
  });
});

describe('RoundOverviewBuilder.buildRound', () => {
  it('buildRound_withRoundThree_returnsThatRoundOnly', () => {
    const overview = builder.buildRound(buildSnapshot({ currentRound: 3 }), round(3));
    expect(overview.round.value).toBe(3);
    expect(overview.startTime.format()).toBe('19:41');
    expect(overview.isCurrent).toBe(true);
    expect(overview.matches).toHaveLength(2);
  });

  it('buildRound_withRoundBeyondTable_throwsRoundOutOfRange', () => {
    expect(() => builder.buildRound(buildSnapshot(), round(4))).toThrow(RoundOutOfRangeError);
    expect(() => builder.buildRound(buildSnapshot(), round(4))).toThrow(expect.objectContaining({ target: 4, roundCount: 3 }));
  });

  it('buildRound_withoutMatchTable_throwsRoundOutOfRange', () => {
    expect(() => builder.buildRound(buildSnapshot({ specs: null }), round(1))).toThrow(RoundOutOfRangeError);
  });

  it('buildRound_withLastRound_isAccepted', () => {
    expect(builder.buildRound(buildSnapshot(), round(3)).round.value).toBe(3);
  });
});
