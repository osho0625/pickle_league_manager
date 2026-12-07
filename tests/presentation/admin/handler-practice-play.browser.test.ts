import { describe, expect, it } from 'vitest';
import type { MemberId } from '@/domain/practice/member-id';
import {
  cancelSwap,
  clearParticipants,
  pickSwap,
  recordScore,
  redoRound,
  selectAllParticipants,
  setCourtCount,
  startRound,
  startSwap,
  toggleParticipant,
} from '@/presentation/admin/handler-practice-play';
import { createPracticeHandlerKit, type PracticeHandlerKit } from '../../support/practice-handler-kit';
import { memberIdOf } from '../../support/member-ids';
const id = (n: number): MemberId => memberIdOf(n);
/** 名簿に n 人を足して、全員を参加者にした練習会を用意する。 */
function kitWithMembers(count: number, loggedIn = false): PracticeHandlerKit {
  const kit = createPracticeHandlerKit('practice-play', { loggedIn });
  const entries = Array.from({ length: count }, (_, i) => ({ name: `P${i + 1}`, gender: 'UNSET' as const }));
  kit.practice.workspace.update((session) => ({ ok: true, value: session.addMembers(entries).session }));
  selectAllParticipants(kit.practiceCtx);
  return kit;
}
const session = (kit: PracticeHandlerKit) => kit.practice.workspace.model().session!;
function scoreButton(round: number, court: number, side: string, delta: string): HTMLElement {
  const button = document.createElement('button');
  Object.assign(button.dataset, { round: String(round), court: String(court), side, delta });
  return button;
}
describe('handler-practice-play', () => {
  it('toggleParticipant_withParticipant_removesAndWithNonParticipant_adds_AC016_AC017', () => {
    const kit = kitWithMembers(5);
    toggleParticipant(kit.practiceCtx, id(2));
    expect(session(kit).isParticipant(id(2))).toBe(false);
    toggleParticipant(kit.practiceCtx, id(2));
    expect(session(kit).isParticipant(id(2))).toBe(true);
  });
  it('toggleParticipant_afterRoundCreated_keepsExistingRoundAndScores_AC018', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    recordScore(kit.practiceCtx, scoreButton(1, 1, 'A', '5'));
    const before = session(kit).rounds[0]!;
    toggleParticipant(kit.practiceCtx, id(1));
    expect(session(kit).rounds[0]).toBe(before);
    expect(session(kit).rounds[0]!.matches[0]!.score.a?.value).toBe(5);
  });
  it('toggleParticipant_withUnknownMember_setsErrorAndKeepsParticipants', () => {
    const kit = kitWithMembers(4);
    toggleParticipant(kit.practiceCtx, id(99));
    expect(kit.ui.practice.roundError?.code).toBe('MEMBER_NOT_FOUND');
    expect(session(kit).participants.length).toBe(4);
  });
  it('selectAllAndClearParticipants_changeSelectionOfWholeRoster', () => {
    const kit = kitWithMembers(6);
    clearParticipants(kit.practiceCtx);
    expect(session(kit).participants.length).toBe(0);
    selectAllParticipants(kit.practiceCtx);
    expect(session(kit).participants.length).toBe(6);
  });
  it('setCourtCount_withValidNumber_updatesSessionAndClearsInput_AC011', () => {
    const kit = kitWithMembers(8);
    kit.ui.practice.courtCountInput = '4';
    setCourtCount(kit.practiceCtx);
    expect(session(kit).courtCount).toBe(4);
    expect(kit.ui.practice.courtCountInput).toBe('');
    expect(kit.ui.practice.roundError).toBeNull();
  });
  it.each([['0'], ['26'], ['-1'], ['1.5'], ['abc'], ['']])('setCourtCount_withInvalidValue%s_setsErrorAndKeepsCourtCount_AC011', (raw) => {
    const kit = kitWithMembers(8);
    kit.ui.practice.courtCountInput = raw;
    setCourtCount(kit.practiceCtx);
    expect(kit.ui.practice.roundError?.code).toBe('COURT_COUNT_INVALID');
    expect(session(kit).courtCount).toBe(2);
    expect(kit.ui.practice.courtCountInput).toBe(raw);
  });
  it('setCourtCount_atBoundaries1And25_isAccepted', () => {
    const kit = kitWithMembers(8);
    for (const [raw, expected] of [['1', 1], ['25', 25]] as const) {
      kit.ui.practice.courtCountInput = raw;
      setCourtCount(kit.practiceCtx);
      expect(session(kit).courtCount).toBe(expected);
    }
  });
  it('startRound_withEnoughParticipants_createsRoundWithoutError_AC078', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    expect(session(kit).rounds.length).toBe(1);
    expect(kit.ui.practice.roundError).toBeNull();
    startRound(kit.practiceCtx);
    expect(session(kit).rounds.length).toBe(2);
  });
  it('startRound_withFewerThanFourParticipants_setsNotEnoughErrorAndCreatesNothing_AC078', () => {
    const kit = kitWithMembers(3);
    startRound(kit.practiceCtx);
    expect(kit.ui.practice.roundError?.code).toBe('NOT_ENOUGH_PARTICIPANTS');
    expect(session(kit).rounds.length).toBe(0);
  });
  it('startRound_afterFailure_successClearsError', () => {
    const kit = kitWithMembers(3);
    startRound(kit.practiceCtx);
    kit.practice.workspace.update((s) => s.addMember('P4', 'UNSET'));
    toggleParticipant(kit.practiceCtx, id(4));
    startRound(kit.practiceCtx);
    expect(kit.ui.practice.roundError).toBeNull();
    expect(session(kit).rounds.length).toBe(1);
  });
  it('redoRound_withRound_replacesLatestRoundAndClearsItsScores_AC092', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    recordScore(kit.practiceCtx, scoreButton(1, 1, 'A', '5'));
    redoRound(kit.practiceCtx);
    expect(session(kit).rounds.length).toBe(1);
    expect(session(kit).rounds[0]!.matches.every((m) => m.score.a === null && m.score.b === null)).toBe(true);
  });
  it('redoRound_withoutRound_setsNoRoundError', () => {
    const kit = kitWithMembers(8);
    redoRound(kit.practiceCtx);
    expect(kit.ui.practice.roundError?.code).toBe('NO_ROUND');
  });
  it('startSwap_setsSwapModeWithoutFirstAndCancelSwapResets_AC037', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    startSwap(kit.practiceCtx);
    expect([kit.ui.practice.swapMode, kit.ui.practice.swapFirst]).toEqual([true, null]);
    pickSwap(kit.practiceCtx, id(1));
    cancelSwap(kit.practiceCtx);
    expect([kit.ui.practice.swapMode, kit.ui.practice.swapFirst]).toEqual([false, null]);
  });
  it('pickSwap_twoTaps_swapsTwoPlayersAndEndsSwapMode_AC037_AC038', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    const match = session(kit).rounds[0]!.matches[0]!;
    const [a, b] = [match.pairA[0], match.pairB[0]];
    startSwap(kit.practiceCtx);
    pickSwap(kit.practiceCtx, a);
    expect(kit.ui.practice.swapFirst).toBe(a.value);
    pickSwap(kit.practiceCtx, b);
    const after = session(kit).rounds[0]!.matches[0]!;
    expect(after.pairA.some((m) => m.equals(b))).toBe(true);
    expect(after.pairB.some((m) => m.equals(a))).toBe(true);
    expect([kit.ui.practice.swapMode, kit.ui.practice.swapFirst, kit.ui.practice.roundError]).toEqual([false, null, null]);
  });
  it('pickSwap_sameMemberTwice_cancelsFirstPick', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    startSwap(kit.practiceCtx);
    pickSwap(kit.practiceCtx, id(1));
    pickSwap(kit.practiceCtx, id(1));
    expect([kit.ui.practice.swapMode, kit.ui.practice.swapFirst]).toEqual([true, null]);
  });
  it('pickSwap_twoRestingMembers_setsSwapInvalidAndStaysInSwapMode', () => {
    const kit = kitWithMembers(10);
    startRound(kit.practiceCtx);
    const [r1, r2] = session(kit).rounds[0]!.resting;
    startSwap(kit.practiceCtx);
    pickSwap(kit.practiceCtx, r1!);
    pickSwap(kit.practiceCtx, r2!);
    expect(kit.ui.practice.roundError?.code).toBe('SWAP_INVALID');
    expect([kit.ui.practice.swapMode, kit.ui.practice.swapFirst]).toEqual([true, null]);
  });
  it('pickSwap_withoutSwapMode_isIgnored', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    const renders = kit.renders.count;
    pickSwap(kit.practiceCtx, id(1));
    expect(kit.ui.practice.swapFirst).toBeNull();
    expect(kit.renders.count).toBe(renders);
  });
  it('recordScore_tapPlusOneAndPlusFive_changesValue_AC094', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    recordScore(kit.practiceCtx, scoreButton(1, 1, 'A', '1'));
    recordScore(kit.practiceCtx, scoreButton(1, 1, 'A', '5'));
    recordScore(kit.practiceCtx, scoreButton(1, 1, 'B', '-1'));
    const score = session(kit).rounds[0]!.matches[0]!.score;
    expect([score.a?.value, score.b?.value]).toEqual([6, 0]);
  });
  it('recordScore_pastEndsOfRange_isClampedByDomain_AC095', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    recordScore(kit.practiceCtx, scoreButton(1, 1, 'A', '-5'));
    expect(session(kit).rounds[0]!.matches[0]!.score.a?.value).toBe(0);
    for (let n = 0; n < 21; n += 1) {
      recordScore(kit.practiceCtx, scoreButton(1, 1, 'A', '5'));
    }
    expect(session(kit).rounds[0]!.matches[0]!.score.a?.value).toBe(99);
  });
  it.each([
    ['data-delta=100', 1, 1, 'A', '100'],
    ['data-delta=text', 1, 1, 'A', 'x'],
    ['data-delta=0', 1, 1, 'A', '0'],
    ['data-delta=1.5', 1, 1, 'A', '1.5'],
    ['data-side=C', 1, 1, 'C', '1'],
    ['data-side=lowercase', 1, 1, 'a', '1'],
    ['data-round=0', 0, 1, 'A', '1'],
    ['data-round=101', 101, 1, 'A', '1'],
    ['data-court=26', 1, 26, 'A', '1'],
    ['data-court=0', 1, 0, 'A', '1'],
  ])('recordScore_withTamperedAttribute%s_changesNothing', (_label, round, court, side, delta) => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    const before = session(kit);
    const renders = kit.renders.count;
    recordScore(kit.practiceCtx, scoreButton(round, court, side, delta));
    expect(session(kit)).toBe(before);
    expect(kit.renders.count).toBe(renders);
  });
  it('recordScore_withMissingAttributes_changesNothing', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    const before = session(kit);
    recordScore(kit.practiceCtx, document.createElement('button'));
    expect(session(kit)).toBe(before);
  });
  it('recordScore_forNonexistentMatch_setsMatchNotFoundError', () => {
    const kit = kitWithMembers(8);
    startRound(kit.practiceCtx);
    recordScore(kit.practiceCtx, scoreButton(2, 1, 'A', '1'));
    expect(kit.ui.practice.roundError?.code).toBe('MATCH_NOT_FOUND');
  });
  it('allOperations_workWithoutLogin_AC001', () => {
    const kit = kitWithMembers(8, false);
    startRound(kit.practiceCtx);
    expect(kit.services.session.model().state).toBe('LoggedOut');
    expect(session(kit).rounds.length).toBe(1);
  });
});
