import { describe, expect, it } from 'vitest';
import type { PracticeChange } from '@/application/admin/ports/practice-change';
import { replayChanges } from '@/application/admin/practice/practice-change-replayer';
import { buildRecord } from '../../../support/practice-builders';
import { MemoryStorage } from '../../../support/practice-restore-kit';
import { defineRestoreScenarios } from '../../../support/practice-restore-scenarios';

defineRestoreScenarios('PracticeRecordWorkspace.start（未送信キューを画面へ重ねる）', () => new MemoryStorage());

describe('replayChanges', () => {
  it('対象がすでにない変更・記録が変わらない変更は飛ばし、件数に数える', () => {
    const base = buildRecord({ members: 8 });
    const change: PracticeChange = { id: 'a', rpc: 'setResult', args: { matchId: 'none', score1: 11, score2: 5, roundKey: '' }, targetKey: 'result:none', queuedAt: '' };
    const replayed = replayChanges(base, [change, { ...change, id: 'b', rpc: 'deleteMember', args: { memberId: 'not-a-uuid' } }]);
    expect(replayed.record.rounds).toEqual(base.rounds);
    expect(replayed.skipped).toBe(2);
  });
  it('名簿の変更（作成・参加・削除）を順に重ね、重ねられた変更は件数に数えない', () => {
    const id = '00000000-0000-4000-8000-0000000000aa';
    const upsert: PracticeChange = { id: 'u', rpc: 'upsertMember', args: { memberId: id, name: '新人', gender: 'FEMALE', participating: true, position: 0 }, targetKey: `member:${id}`, queuedAt: '' };
    const added = replayChanges(buildRecord({ members: 0 }), [upsert]);
    expect(added.skipped).toBe(0);
    expect(added.record.roster.members.map((m) => [m.name.value, m.isParticipating()])).toEqual([['新人', true]]);
    const removed = replayChanges(added.record, [{ id: 'd', rpc: 'deleteMember', args: { memberId: id }, targetKey: `memberDelete:${id}`, queuedAt: '' }]);
    expect(removed.record.roster.members).toHaveLength(0);
    expect(removed.skipped).toBe(0);
  });
});