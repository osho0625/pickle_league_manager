import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import * as play from '@/presentation/admin/handler-practice-play';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';

function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}

async function kitWithRound() {
  let record = PracticeRecord.empty();
  for (let i = 1; i <= 8; i += 1) {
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
