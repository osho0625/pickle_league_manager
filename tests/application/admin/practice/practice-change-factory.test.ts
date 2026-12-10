import { describe, expect, it } from 'vitest';
import { createPracticeChanges } from '@/application/admin/practice/practice-change-factory';
import { buildProgress } from '@/application/admin/practice/practice-progress';
import { MemberId } from '@/domain/practice/member-id';
import { PlayDate } from '@/domain/practice/play-date';
import { PracticeRecord } from '@/domain/practice/practice-record';
import type { PracticeRound } from '@/domain/practice/practice-round';
import type { RoundPlan } from '@/domain/practice/round-plan';

const A = '11111111-1111-4111-8111-111111111111';
const deps = { newId: (() => { let n = 0; return () => `c${String(++n)}`; })(), now: () => new Date('2026-12-07T00:00:00Z') };

function recordWithA(): PracticeRecord {
  const added = PracticeRecord.empty().addMember('山田', 'MALE', MemberId.of(A));
  if (!added.ok) {
    throw new Error('setup');
  }
  return added.value;
}

describe('createPracticeChanges', () => {
  it('upsertMember は member:<id> を鍵に、操作後の名簿の値を持つ', () => {
    const [change] = createPracticeChanges({ kind: 'upsertMember', id: MemberId.of(A) }, recordWithA(), deps);
    expect(change?.rpc).toBe('upsertMember');
    expect(change?.targetKey).toBe(`member:${A}`);
    expect(change?.args).toMatchObject({ name: '山田', gender: 'MALE', participating: false });
  });

  it('setAllParticipation は 1 件で participation:all', () => {
    const changes = createPracticeChanges({ kind: 'setAllParticipation', participating: true }, recordWithA(), deps);
    expect(changes.map((c) => c.targetKey)).toEqual(['participation:all']);
  });

  it('deleteMember は upsert と別の鍵（順序を保つため）', () => {
    const [change] = createPracticeChanges({ kind: 'deleteMember', id: MemberId.of(A) }, recordWithA(), deps);
    expect(change?.targetKey).toBe(`memberDelete:${A}`);
  });
});

describe('createPracticeChanges（名簿から削除した人がラウンドにいる。D-045）', () => {
  const ids = ['1', '2', '3', '4', '5'].map((n) => MemberId.of(`${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}`));
  function roundThenRemoveFirst(): { record: PracticeRecord; round: PracticeRound } {
    let record = PracticeRecord.empty();
    ids.forEach((id, index) => {
      const added = record.addMember(`選手${String(index + 1)}`, 'MALE', id);
      if (!added.ok) {
        throw new Error('setup');
      }
      record = added.value.setAllParticipation(true);
    });
    const plan = { matches: [{ pairA: [ids[0], ids[1]] as const, pairB: [ids[2], ids[3]] as const }], resting: [ids[4]] } as unknown as RoundPlan;
    const appended = record.appendRound(plan, PlayDate.of('2026-12-07'), 1, ['22222222-2222-4222-8222-000000000001']);
    if (!appended.ok) {
      throw new Error('setup');
    }
    const removed = appended.value.removeMember(ids[0] as MemberId);
    if (!removed.ok) {
      throw new Error('setup');
    }
    return { record: removed.value, round: appended.value.rounds[0] as PracticeRound };
  }
  it('saveRound は削除した人の名前の控えを送る（例外にしない）', () => {
    const { record, round } = roundThenRemoveFirst();
    const [change] = createPracticeChanges({ kind: 'saveRound', round }, record, deps);
    expect(change?.args['matches']).toMatchObject([{ p1a: '選手1', p1b: '選手2', p2a: '選手3', p2b: '選手4' }]);
    expect(change?.args['restNames']).toEqual(['選手5']);
  });
});
describe('createPracticeChanges（入れ替えの保存で結果を残す。AC-042・U-1・D-032）', () => {
  const ids = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => MemberId.of(`${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}`));
  const MATCH_IDS = ['22222222-2222-4222-8222-000000000001', '22222222-2222-4222-8222-000000000002'];
  function scoredRound(): PracticeRecord {
    let record = PracticeRecord.empty();
    ids.forEach((id, index) => {
      const added = record.addMember(`選手${String(index + 1)}`, 'MALE', id);
      if (!added.ok) {
        throw new Error('setup');
      }
      record = added.value.setAllParticipation(true);
    });
    const plan = {
      matches: [
        { pairA: [ids[0], ids[1]] as const, pairB: [ids[2], ids[3]] as const },
        { pairA: [ids[4], ids[5]] as const, pairB: [ids[6], ids[7]] as const },
      ],
      resting: [ids[8]],
    } as unknown as RoundPlan;
    const appended = record.appendRound(plan, PlayDate.of('2026-12-07'), 1, MATCH_IDS);
    if (!appended.ok) {
      throw new Error('setup');
    }
    const first = appended.value.recordResult(MATCH_IDS[0] as string, 11, 7);
    const second = first.ok ? first.value.recordResult(MATCH_IDS[1] as string, 9, 11) : first;
    if (!second.ok) {
      throw new Error('setup');
    }
    return second.value;
  }
  it('saveRound は、人が変わらない試合の点数をそのまま送り、人が変わった試合は null で送る', () => {
    const swapped = scoredRound().swapInLatestRound(ids[0] as MemberId, ids[8] as MemberId);
    if (!swapped.ok) {
      throw new Error('setup');
    }
    const round = swapped.value.rounds[0] as PracticeRound;
    const [change] = createPracticeChanges({ kind: 'saveRound', round }, swapped.value, deps);
    expect(change?.args['matches']).toMatchObject([
      { id: MATCH_IDS[0], score1: null, score2: null },
      { id: MATCH_IDS[1], score1: 9, score2: 11 },
    ]);
  });
  it('saveRound は、結果なしの試合を null で送る', () => {
    const record = scoredRound().clearResult(MATCH_IDS[0] as string);
    if (!record.ok) {
      throw new Error('setup');
    }
    const round = record.value.rounds[0] as PracticeRound;
    const [change] = createPracticeChanges({ kind: 'saveRound', round }, record.value, deps);
    expect(change?.args['matches']).toMatchObject([
      { id: MATCH_IDS[0], score1: null, score2: null },
      { id: MATCH_IDS[1], score1: 9, score2: 11 },
    ]);
  });
});
describe('buildProgress', () => {
  it('サーバー集計が無ければ手元の成績', () => {
    const progress = buildProgress(recordWithA(), null);
    expect(progress.fromServer).toBe(false);
    expect(progress.standings).toEqual(recordWithA().standings());
  });
});
