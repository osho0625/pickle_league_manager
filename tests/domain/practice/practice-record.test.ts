import { describe, expect, it } from 'vitest';
import { MatchupRules } from '@/domain/practice/matchup-rules';
import { RecordPairingContextBuilder } from '@/domain/practice/pairing-context';
import { PlayDate } from '@/domain/practice/play-date';
import { PracticeRecord } from '@/domain/practice/practice-record';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { memberIdOf } from '../../support/member-ids';

const TODAY = PlayDate.of('2026-12-07');
const TOMORROW = PlayDate.of('2026-12-08');
const id = (n: number) => memberIdOf(n);
const matchId = (n: number) => `10000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

function okOf<T>(r: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!r.ok) {
    throw new Error(`unexpected failure: ${JSON.stringify(r.error)}`);
  }
  return r.value;
}

function recordWith(count: number, participating = true): PracticeRecord {
  let record = PracticeRecord.empty();
  for (let n = 1; n <= count; n += 1) {
    record = okOf(record.addMember(`P${n}`, 'MALE', id(n)));
  }
  return participating ? record.setAllParticipation(true) : record;
}

const PLAN: RoundPlan = { matches: [{ pairA: [id(1), id(2)], pairB: [id(3), id(4)] }], resting: [] };

describe('PracticeRecord members', () => {
  it('addMember_startsNotParticipating', () => {
    const record = recordWith(2, false);
    expect(record.roster.participants()).toHaveLength(0);
    expect(record.roster.count()).toBe(2);
  });

  it('addMember_withDuplicateName_fails', () => {
    expect(recordWith(1).addMember('P1', 'FEMALE', id(9))).toEqual({ ok: false, error: { code: 'NAME_DUPLICATE' } });
  });

  it('addMember_beyond100_failsRosterFull', () => {
    const full = recordWith(100);
    expect(full.addMember('extra', 'MALE', id(101))).toEqual({ ok: false, error: { code: 'ROSTER_FULL' } });
  });

  it('removeMember_removesRowAndSettingReferences', () => {
    let record = recordWith(3);
    record = okOf(record.setMemberSetting(id(1), { allowedPairKinds: ['MM', 'MX', 'FF'], avoidPair: [id(2)], avoidOpponent: [], fixedPartner: null }));
    record = okOf(record.removeMember(id(2)));
    expect(record.roster.find(id(2))).toBeUndefined();
    expect(record.settings.get(id(1)).avoidPair).toEqual([]);
    expect(record.removeMember(id(2))).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });

  it('modifyMember_changesNameAndGenderKeepsId', () => {
    const record = okOf(recordWith(1).modifyMember(id(1), '新名', 'FEMALE'));
    expect(record.roster.find(id(1))?.name.value).toBe('新名');
    expect(record.roster.find(id(1))?.gender).toBe('FEMALE');
  });

  it('importMembers_addsNewAsNotParticipatingAndSkipsExistingAndOverflow', () => {
    const base = recordWith(99, false);
    const imported = base.importMembers([
      { id: id(200), name: 'P1', gender: 'MALE' },
      { id: id(201), name: 'N1', gender: 'MALE' },
      { id: id(202), name: 'N2', gender: 'MALE' },
    ]);
    expect(imported.added).toBe(1);
    expect(imported.skipped).toBe(2);
    expect(imported.record.roster.find(id(201))?.isParticipating()).toBe(false);
    expect(imported.record.roster.count()).toBe(100);
  });
});

describe('PracticeRecord participation', () => {
  it('setParticipation_isIdempotentAndKeepsRoundsAndSettings', () => {
    let record = recordWith(4);
    record = okOf(record.appendRound(PLAN, TODAY, 1, [matchId(1)]));
    const once = okOf(record.setParticipation(id(1), false));
    const twice = okOf(once.setParticipation(id(1), false));
    expect(twice.roster.find(id(1))?.isParticipating()).toBe(false);
    expect(twice.rounds).toBe(record.rounds);
  });

  it('setAllParticipation_changesOnlyMembersWhoDiffer', () => {
    const record = okOf(recordWith(3, false).setParticipation(id(2), true));
    const all = record.setAllParticipation(true);
    expect(all.roster.participants()).toHaveLength(3);
    expect(all.setAllParticipation(false).roster.participants()).toHaveLength(0);
  });

  it('setMemberSetting_forNotParticipatingMember_isAccepted', () => {
    const record = okOf(recordWith(2, false).setMemberSetting(id(1), { allowedPairKinds: ['MM', 'MX', 'FF'], avoidPair: [], avoidOpponent: [], fixedPartner: id(2) }));
    expect(record.settings.get(id(2)).fixedPartner?.equals(id(1))).toBe(true);
  });

  it('setMemberSetting_withUnknownMember_fails', () => {
    expect(recordWith(1).setMemberSetting(id(5), recordWith(1).settings.get(id(1)))).toEqual({ ok: false, error: { code: 'MEMBER_NOT_FOUND' } });
  });
});

describe('PracticeRecord rounds and results', () => {
  it('appendRound_withUnderFourParticipants_failsNotEnoughParticipants', () => {
    expect(recordWith(3).appendRound(PLAN, TODAY, 1, [matchId(1)])).toEqual({ ok: false, error: { code: 'NOT_ENOUGH_PARTICIPANTS' } });
  });

  it('appendRound_numbersFromOnePerDayAndKeepsMatchIds', () => {
    let record = recordWith(4);
    record = okOf(record.appendRound(PLAN, TODAY, 1, [matchId(1)]));
    record = okOf(record.appendRound(PLAN, TODAY, 1, [matchId(2)]));
    expect(record.rounds.map((r) => r.number)).toEqual([1, 2]);
    expect(record.rounds[1]?.matches[0]?.id).toBe(matchId(2));
    expect(record.rounds[1]?.playDate?.equals(TODAY)).toBe(true);
  });

  it('appendRound_withInvalidCourtCount_fails', () => {
    expect(recordWith(4).appendRound(PLAN, TODAY, 0, [matchId(1)])).toEqual({ ok: false, error: { code: 'COURT_COUNT_INVALID' } });
  });

  it('recordResult_thenClear_changesOnlyThatMatch', () => {
    let record = okOf(recordWith(4).appendRound(PLAN, TODAY, 1, [matchId(1)]));
    record = okOf(record.recordResult(matchId(1), 11, 9));
    expect(record.rounds[0]?.matches[0]?.result.winner()).toBe('A');
    expect(record.standings().find((s) => s.name === 'P1')?.wins).toBe(1);
    record = okOf(record.clearResult(matchId(1)));
    expect(record.rounds[0]?.matches[0]?.result.isScored()).toBe(false);
    expect(record.standings()).toEqual([]);
  });

  it('recordResult_withDrawAndBounds', () => {
    const base = okOf(recordWith(4).appendRound(PLAN, TODAY, 1, [matchId(1)]));
    expect(okOf(base.recordResult(matchId(1), 0, 0)).standings()[0]?.draws).toBe(1);
    expect(base.recordResult(matchId(1), 31, 0)).toMatchObject({ ok: false, error: { code: 'RESULT_OUT_OF_RANGE' } });
    expect(base.recordResult('missing', 1, 0)).toEqual({ ok: false, error: { code: 'MATCH_NOT_FOUND' } });
  });

  it('swapInLatestRound_clearsChangedLineupOnly', () => {
    let record = okOf(recordWith(5).appendRound({ matches: PLAN.matches, resting: [id(5)] }, TODAY, 1, [matchId(1)]));
    record = okOf(record.recordResult(matchId(1), 5, 3));
    const sameLineup = okOf(record.swapInLatestRound(id(1), id(2)));
    expect(sameLineup.rounds[0]?.matches[0]?.result.isScored()).toBe(true);
    const changed = okOf(record.swapInLatestRound(id(1), id(5)));
    expect(changed.rounds[0]?.matches[0]?.result.isScored()).toBe(false);
    expect(record.swapInLatestRound(id(1), id(1))).toEqual({ ok: false, error: { code: 'SWAP_INVALID' } });
  });

  it('replaceLatestRound_clearsResultsAndWithoutRoundFails', () => {
    expect(recordWith(4).replaceLatestRound(PLAN, [matchId(1)])).toEqual({ ok: false, error: { code: 'NO_ROUND' } });
    let record = okOf(recordWith(4).appendRound(PLAN, TODAY, 1, [matchId(1)]));
    record = okOf(record.recordResult(matchId(1), 5, 3));
    record = okOf(record.replaceLatestRound(PLAN, [matchId(2)]));
    expect(record.rounds[0]?.matches[0]?.id).toBe(matchId(2));
    expect(record.rounds[0]?.matches[0]?.result.isScored()).toBe(false);
  });

  it('clearAllMatches_keepsRosterAndSettings', () => {
    const record = okOf(recordWith(4).appendRound(PLAN, TODAY, 1, [matchId(1)])).clearAllMatches();
    expect(record.rounds).toEqual([]);
    expect(record.roster.count()).toBe(4);
  });

  it('todayRound_returnsLatestOfTodayOnly', () => {
    const record = okOf(recordWith(4).appendRound(PLAN, TODAY, 1, [matchId(1)]));
    expect(record.todayRound(TODAY)?.number).toBe(1);
    expect(record.todayRound(TOMORROW)).toBeNull();
  });

  it('setMatchups_replacesRules', () => {
    const rules = MatchupRules.allAllowed().with('MM_MM', false);
    expect(recordWith(1).setMatchups(rules).matchups.isAllowed('MM_MM')).toBe(false);
  });
});

describe('RecordPairingContextBuilder', () => {
  it('forNextRound_usesParticipantsAtThatTimeAndTodayHistory_newcomerIsDetected', () => {
    let record = recordWith(6);
    record = okOf(record.setParticipation(id(6), false));
    record = okOf(record.appendRound({ matches: PLAN.matches, resting: [id(5)] }, TODAY, 2, [matchId(1)]));
    record = okOf(record.setParticipation(id(6), true));
    const ctx = RecordPairingContextBuilder.forNextRound(record, TODAY, 2);
    expect(ctx.participants.map((p) => p.id.value)).toEqual([1, 2, 3, 4, 5, 6].map((n) => id(n).value));
    expect(ctx.totalGames.get(id(1).value)).toBe(1);
    expect(ctx.newcomers.map((m) => m.value)).toEqual([id(6).value]);
    const nextDay = RecordPairingContextBuilder.forNextRound(record, TOMORROW, 2);
    expect(nextDay.totalGames.get(id(1).value)).toBe(0);
    expect(nextDay.newcomers).toEqual([]);
  });

  it('forNextRound_withNotParticipatingFixedPartner_dropsPartnerButKeepsSetting', () => {
    let record = recordWith(5);
    record = okOf(record.setMemberSetting(id(1), { allowedPairKinds: ['MM', 'MX', 'FF'], avoidPair: [], avoidOpponent: [], fixedPartner: id(2) }));
    record = okOf(record.setParticipation(id(2), false));
    const ctx = RecordPairingContextBuilder.forNextRound(record, TODAY, 1);
    expect(ctx.participants.find((p) => p.id.equals(id(1)))?.fixedPartner).toBeNull();
    expect(record.settings.get(id(1)).fixedPartner?.equals(id(2))).toBe(true);
  });

  it('forRedo_withoutTodayRound_returnsNullAndExcludesLatestFromHistory', () => {
    expect(RecordPairingContextBuilder.forRedo(recordWith(4), TODAY, 1)).toBeNull();
    const record = okOf(recordWith(4).appendRound(PLAN, TODAY, 1, [matchId(1)]));
    const ctx = RecordPairingContextBuilder.forRedo(record, TODAY, 1);
    expect(ctx?.totalGames.get(id(1).value)).toBe(0);
    expect(ctx?.previous?.matches).toHaveLength(1);
  });
});

describe('名簿から削除した人がラウンドにいるとき（D-045）', () => {
  const REMOVED_TEXT = '（削除した人）';
  function withRoundThenRemove(removed: number): PracticeRecord {
    const plan: RoundPlan = { matches: [{ pairA: [id(1), id(2)], pairB: [id(3), id(4)] }], resting: [id(5), id(6)] };
    const record = okOf(okOf(recordWith(6).appendRound(plan, TODAY, 1, [matchId(1)])).recordResult(matchId(1), 11, 7));
    return okOf(record.removeMember(id(removed)));
  }

  it('removeMember_whenInRound_keepsTheNameAsFormerName', () => {
    const record = withRoundThenRemove(1);
    expect(record.roster.find(id(1))).toBeUndefined();
    expect(record.displayNameOf(id(1))).toBe('P1');
    expect(record.displayNameOf(id(2))).toBe('P2');
  });

  it('displayNameOf_withUnknownId_returnsPlaceholderWithoutThrowing', () => {
    expect(recordWith(2).displayNameOf(id(9))).toBe(REMOVED_TEXT);
  });

  it('scoredRecords_whenPlayerRemoved_usesFormerNameNotId', () => {
    const [scored] = withRoundThenRemove(1).scoredRecords();
    expect(scored?.names).toEqual(['P1', 'P2', 'P3', 'P4']);
  });

  it('standings_whenPlayerRemoved_listsFormerName', () => {
    expect(withRoundThenRemove(1).standings().map((row) => row.name)).toContain('P1');
  });

  it('replaceLatestRound_whenParticipantRemoved_dropsThemFromRound', () => {
    const record = withRoundThenRemove(1);
    const plan: RoundPlan = { matches: [{ pairA: [id(2), id(3)], pairB: [id(4), id(5)] }], resting: [id(6)] };
    const replaced = okOf(record.replaceLatestRound(plan, [matchId(2)]));
    const round = replaced.rounds[0];
    expect(round?.participants.map((p) => p.value)).toEqual([2, 3, 4, 5, 6].map((n) => id(n).value));
    expect(round?.matches[0]?.id).toBe(matchId(2));
  });

  it('forRedo_whenParticipantRemoved_excludesThemWithoutThrowing', () => {
    const record = withRoundThenRemove(1);
    const ctx = RecordPairingContextBuilder.forRedo(record, TODAY, 1);
    expect(ctx?.participants.map((p) => p.id.value)).toEqual([2, 3, 4, 5, 6].map((n) => id(n).value));
  });

  it('swapInLatestRound_removedPlayerWithRestingPlayer_swapsAndKeepsFormerName', () => {
    const record = withRoundThenRemove(1);
    const swapped = okOf(record.swapInLatestRound(id(1), id(5)));
    const round = swapped.rounds[0];
    expect(round?.matches[0]?.pairA[0].equals(id(5))).toBe(true);
    expect(round?.resting.some((rest) => rest.equals(id(1)))).toBe(true);
    expect(swapped.displayNameOf(id(1))).toBe('P1');
  });
});