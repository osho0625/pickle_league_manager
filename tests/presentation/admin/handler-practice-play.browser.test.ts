import { describe, expect, it } from 'vitest';
import type { MatchupKind } from '@/domain/practice/matchup-kind';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import * as play from '@/presentation/admin/handler-practice-play';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';

function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}

/** 参加者 `count` 人で最初のラウンドを組んだ状態。`disabledKinds` は対戦の規則で許さない組み合わせ。 */
async function kitWithRound(count = 8, disabledKinds: readonly MatchupKind[] = []) {
  let record = PracticeRecord.empty();
  for (const kind of disabledKinds) {
    record = record.setMatchup(kind, false);
  }
  for (let i = 1; i <= count; i += 1) {
    const added = record.addMember(`選手${String(i)}`, i % 2 === 0 ? 'FEMALE' : 'MALE', MemberId.of(uuid(i)));
    if (!added.ok) {
      throw new Error('setup');
    }
    record = added.value;
  }
  const kit = createPracticeHandlerKit('test/handler-practice-play');
  kit.server.state = { record: record.setAllParticipation(true), standings: [] };
  await kit.practice.workspace.start();
  play.startRound(kit.practiceCtx);
  return kit;
}

function kitWithRound10() {
  return kitWithRound(10);
}

describe('handler-practice-play（D-025）', () => {
  it('module_doesNotExportClearResult_AC056', () => {
    expect('clearResult' in play).toBe(false);
    expect(Object.keys(play).sort()).toEqual(['cancelSwap', 'commitScore', 'pickSwap', 'redoRound', 'startRound', 'startSwap']);
  });

  it('commitScore_savesResultAsBefore_AC054_AC057', async () => {
    const kit = await kitWithRound();
    const id = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.id!;
    expect(play.commitScore(kit.practice.workspace, id, 'A', 11)).toEqual({ ok: true });
    let result = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.result;
    expect([result.a, result.b]).toEqual([11, 0]);
    expect(play.commitScore(kit.practice.workspace, id, 'B', 9)).toEqual({ ok: true });
    result = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.result;
    expect([result.a, result.b]).toEqual([11, 9]);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound', 'setResult', 'setResult']);
  });

  it('commitScore_unknownMatch_isRejected_AC058', async () => {
    const kit = await kitWithRound();
    expect(play.commitScore(kit.practice.workspace, 'no-such-match', 'A', 5)).toEqual({ ok: false, error: { code: 'MATCH_NOT_FOUND' } });
  });

  it('commitScore_outOfRange_isRejected_AC058', async () => {
    const kit = await kitWithRound();
    const id = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.id!;
    const result = play.commitScore(kit.practice.workspace, id, 'A', 31);
    expect(result.ok).toBe(false);
  });

  it('pickSwap_withoutSwapMode_firstTapSelectsSecondTapOnSameNameClears_AC033_AC035', async () => {
    const kit = await kitWithRound();
    expect(kit.ui.practice.swapMode).toBe(false);
    const first = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.pairA[0];
    play.pickSwap(kit.practiceCtx, first);
    expect(kit.ui.practice.swapFirst).toBe(first.value);
    play.pickSwap(kit.practiceCtx, first);
    expect(kit.ui.practice.swapFirst).toBeNull();
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound']);
  });

  it('pickSwap_secondDifferentName_swapsAcrossCourtsAndClearsSelection_AC034', async () => {
    const kit = await kitWithRound();
    const record = kit.practice.workspace.model().record;
    const m0 = record.rounds[0]!.matches[0]!;
    const m1 = record.rounds[0]!.matches[1]!;
    const a = m0.pairA[0];
    const b = m1.pairB[1];
    play.pickSwap(kit.practiceCtx, a);
    play.pickSwap(kit.practiceCtx, b);
    const after = kit.practice.workspace.model().record.rounds[0]!;
    expect(after.matches[0]!.pairA[0].equals(b)).toBe(true);
    expect(after.matches[1]!.pairB[1].equals(a)).toBe(true);
    expect(kit.ui.practice.swapFirst).toBeNull();
    expect(kit.ui.practice.roundError).toBeNull();
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound', 'saveRound']);
  });

  it('pickSwap_withSamePairPartner_swapsInsidePair_AC037', async () => {
    const kit = await kitWithRound();
    const m0 = kit.practice.workspace.model().record.rounds[0]!.matches[0]!;
    const [p, q] = m0.pairA;
    play.pickSwap(kit.practiceCtx, p);
    play.pickSwap(kit.practiceCtx, q);
    const after = kit.practice.workspace.model().record.rounds[0]!.matches[0]!;
    expect(after.pairA[0].equals(q)).toBe(true);
    expect(after.pairA[1].equals(p)).toBe(true);
    expect(kit.ui.practice.roundError).toBeNull();
  });

  it('pickSwap_courtPlayerWithResting_swapsAndResetsResultOfChangedMatchOnly_AC034_AC042', async () => {
    const kit = await kitWithRound10();
    const round = kit.practice.workspace.model().record.rounds[0]!;
    expect(round.resting).toHaveLength(2);
    const m0 = round.matches[0]!;
    const m1 = round.matches[1]!;
    expect(play.commitScore(kit.practice.workspace, m0.id!, 'A', 11).ok).toBe(true);
    expect(play.commitScore(kit.practice.workspace, m1.id!, 'A', 7).ok).toBe(true);
    const rester = round.resting[0]!;
    const player = m0.pairA[0];
    play.pickSwap(kit.practiceCtx, rester);
    play.pickSwap(kit.practiceCtx, player);
    const after = kit.practice.workspace.model().record.rounds[0]!;
    expect(after.matches[0]!.pairA[0].equals(rester)).toBe(true);
    expect(after.resting.some((id) => id.equals(player))).toBe(true);
    expect(after.matches[0]!.result.a).toBeNull();
    expect(after.matches[1]!.result.a).toBe(7);
    expect(kit.ui.practice.swapFirst).toBeNull();
  });

  it('pickSwap_twoRestingPlayers_showsReasonAndClearsSelection_AC034', async () => {
    const kit = await kitWithRound10();
    const [r1, r2] = kit.practice.workspace.model().record.rounds[0]!.resting;
    play.pickSwap(kit.practiceCtx, r1!);
    play.pickSwap(kit.practiceCtx, r2!);
    expect(kit.ui.practice.roundError).toEqual({ code: 'SWAP_INVALID' });
    expect(kit.ui.practice.swapFirst).toBeNull();
  });

  it('pickSwap_unknownMemberAsSecond_isRejectedWithReasonAndClearsSelection_AC039', async () => {
    const kit = await kitWithRound();
    const first = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.pairA[0];
    const before = kit.enqueued.length;
    play.pickSwap(kit.practiceCtx, first);
    play.pickSwap(kit.practiceCtx, MemberId.of(uuid(99)));
    expect(kit.ui.practice.roundError).toEqual({ code: 'SWAP_INVALID' });
    expect(kit.ui.practice.swapFirst).toBeNull();
    expect(kit.enqueued.length).toBe(before);
  });

  it('pickSwap_ignoresNameRestrictionsAndFixedPairs_AC038', async () => {
    const kit = await kitWithRound(8, ['MM_MM', 'FF_FF', 'MM_FF', 'MM_MX', 'FF_MX']);
    const round = kit.practice.workspace.model().record.rounds[0]!;
    const a = round.matches[0]!.pairA[0];
    const b = round.matches[1]!.pairA[0];
    play.pickSwap(kit.practiceCtx, a);
    play.pickSwap(kit.practiceCtx, b);
    const after = kit.practice.workspace.model().record.rounds[0]!.matches[0]!;
    expect(after.pairA[0].equals(b)).toBe(true);
    expect(kit.ui.practice.roundError).toBeNull();
  });

  it('startRound_afterSelecting_clearsSelection_AC040', async () => {
    const kit = await kitWithRound();
    const first = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.pairA[0];
    play.pickSwap(kit.practiceCtx, first);
    expect(kit.ui.practice.swapFirst).not.toBeNull();
    play.startRound(kit.practiceCtx);
    expect(kit.ui.practice.swapFirst).toBeNull();
  });

  it('startRedoSwap_workAsBefore', async () => {
    const kit = await kitWithRound();
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(1);
    play.redoRound(kit.practiceCtx);
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(1);
    play.startSwap(kit.practiceCtx);
    expect(kit.ui.practice.swapMode).toBe(true);
    play.cancelSwap(kit.practiceCtx);
    expect(kit.ui.practice.swapMode).toBe(false);
  });
});
