import { describe, expect, it } from 'vitest';
import { createPracticeChanges } from '@/application/admin/practice/practice-change-factory';
import { buildProgress } from '@/application/admin/practice/practice-progress';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';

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

describe('buildProgress', () => {
  it('サーバー集計が無ければ手元の成績', () => {
    const progress = buildProgress(recordWithA(), null);
    expect(progress.fromServer).toBe(false);
    expect(progress.standings).toEqual(recordWithA().standings());
  });
});
