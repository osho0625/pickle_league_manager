import { describe, expect, it } from 'vitest';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { PracticeChange } from '@/application/admin/ports/practice-change';
import type { PracticeState, PracticeStateReader } from '@/application/admin/ports/practice-state-reader';
import { PracticeRecordRoundService } from '@/application/admin/practice/practice-record-round-service';
import { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import type { PracticeSyncService } from '@/application/admin/practice/practice-sync-service';
import { MemberId } from '@/domain/practice/member-id';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { PlayDate } from '@/domain/practice/play-date';
import { PracticeRecord } from '@/domain/practice/practice-record';
import type { Logger } from '@/shared/logger';
import { SeededPairingRandom } from '../../../support/seeded-pairing-random';

const logger: Logger = { debug: () => undefined, info: () => undefined, warning: () => undefined, error: () => undefined };
const TODAY = PlayDate.of('2026-12-07');

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

function recordWith(participants: number): PracticeRecord {
  let record = PracticeRecord.empty();
  for (let i = 1; i <= participants; i += 1) {
    const added = record.addMember(`選手${String(i)}`, i % 2 === 0 ? 'FEMALE' : 'MALE', MemberId.of(uuid(i)));
    if (!added.ok) {
      throw new Error('setup');
    }
    const joined = added.value.setParticipation(MemberId.of(uuid(i)), true);
    if (!joined.ok) {
      throw new Error('setup');
    }
    record = joined.value;
  }
  return record;
}

function makeKit(initial: PracticeRecord, readFails = false, fromCache = false) {
  const enqueued: PracticeChange[] = [];
  const control = { readFails };
  let counter = 100;
  const sync = {
    syncState: () => ({ kind: 'Saved' }) as const,
    subscribe: () => () => undefined,
    enqueue: (changes: readonly PracticeChange[]) => {
      enqueued.push(...changes);
    },
    flush: () => Promise.resolve(),
    pendingChanges: () => [],
    rejected: () => [],
  } as unknown as PracticeSyncService;
  const reader: PracticeStateReader = {
    read: (): Promise<GatewayResult<PracticeState>> => Promise.resolve({ ok: true, value: { record: initial, standings: [], ...(fromCache ? { fromCache: true as const } : {}) } }),
  };
  const executor = {
    run: async <T>(op: (token: AdminToken) => Promise<GatewayResult<T>>): Promise<T> => {
      if (control.readFails) {
        throw new Error('fail');
      }
      const result = await op('tok' as AdminToken);
      if (!result.ok) {
        throw new Error('fail');
      }
      return result.value;
    },
  } as unknown as AuthorizedCommandExecutor;
  const workspace = new PracticeRecordWorkspace(
    reader,
    executor,
    sync,
    {
      today: () => TODAY,
      now: () => new Date('2026-12-07T01:00:00Z'),
      newId: () => {
        counter += 1;
        return uuid(counter);
      },
    },
    logger,
  );
  return { workspace, enqueued, control, service: new PracticeRecordRoundService(workspace, new PairingPlanner(new SeededPairingRandom(4))) };
}

describe('PracticeRecordWorkspace', () => {
  it('start_withServerState_restoresRecordAndBecomesReady_AC042', async () => {
    const { workspace } = makeKit(recordWith(5));
    await workspace.start();
    expect(workspace.model().loadStatus).toBe('Ready');
    expect(workspace.model().record.roster.members).toHaveLength(5);
  });

  it('start_whenReadFails_marksFailedAndKeepsRecord', async () => {
    const { workspace } = makeKit(recordWith(5), true);
    await workspace.start();
    expect(workspace.model().loadStatus).toBe('Failed');
    expect(workspace.model().record.roster.members).toHaveLength(0);
  });

  it('start_whenReadFailsAfterAnotherTeamsRecord_resetsRecordBeforeLoading', async () => {
    const { workspace, control } = makeKit(recordWith(5));
    await workspace.start();
    expect(workspace.model().record.roster.members).toHaveLength(5);
    // チーム切替・再ログインで読み取りが失敗しても、前のチームの名簿は残らない
    control.readFails = true;
    await workspace.start();
    expect(workspace.model().loadStatus).toBe('Failed');
    expect(workspace.model().record.roster.members).toHaveLength(0);
  });

  it('refreshProgress_whenStateIsFromDeviceCopy_keepsRecordAndProgress', async () => {
    const { workspace } = makeKit(recordWith(5), false, true);
    await workspace.start();
    expect(workspace.model().record.roster.members).toHaveLength(5);
    const before = workspace.model();
    await workspace.refreshProgress(true);
    expect(workspace.model()).toBe(before);
  });

  it('apply_withOperation_updatesRecordAndEnqueuesChange', async () => {
    const { workspace, enqueued } = makeKit(recordWith(2));
    await workspace.start();
    const id = MemberId.of(uuid(1));
    const result = workspace.apply((record) => {
      const next = record.setParticipation(id, false);
      return next.ok ? { ok: true, value: { record: next.value, operation: { kind: 'setParticipation', id } } } : next;
    });
    expect(result).toEqual({ ok: true });
    expect(workspace.model().record.roster.find(id)?.isParticipating()).toBe(false);
    expect(enqueued.map((c) => c.rpc)).toEqual(['setParticipation']);
  });

  it('apply_whenComputeFails_changesNothing', async () => {
    const { workspace, enqueued } = makeKit(recordWith(2));
    await workspace.start();
    const result = workspace.apply(() => ({ ok: false, error: { code: 'NO_ROUND' } }));
    expect(result.ok).toBe(false);
    expect(enqueued).toEqual([]);
  });
});

describe('PracticeRecordRoundService', () => {
  it('createNextRound_withEightParticipants_enqueuesSaveRoundWithTwoMatches_AC119', async () => {
    const { workspace, service, enqueued } = makeKit(recordWith(8));
    await workspace.start();
    expect(service.createNextRound(2)).toEqual({ ok: true });
    const rounds = workspace.model().record.rounds;
    expect(rounds).toHaveLength(1);
    expect(rounds[0]?.matches).toHaveLength(2);
    expect(enqueued.map((c) => c.rpc)).toEqual(['saveRound']);
  });

  it('createNextRound_withThreeParticipants_failsWithoutEnqueue_AC078', async () => {
    const { workspace, service, enqueued } = makeKit(recordWith(3));
    await workspace.start();
    expect(service.createNextRound(1)).toEqual({ ok: false, error: { code: 'NOT_ENOUGH_PARTICIPANTS', params: { participantCount: 3 } } });
    expect(enqueued).toEqual([]);
  });

  it('redoLatest_withoutRound_failsWithNoRound', async () => {
    const { workspace, service } = makeKit(recordWith(8));
    await workspace.start();
    expect(service.redoLatest(2)).toEqual({ ok: false, error: { code: 'NO_ROUND' } });
  });

  it('redoLatest_afterCreate_replacesLatestRoundAndEnqueuesSaveRound', async () => {
    const { workspace, service, enqueued } = makeKit(recordWith(8));
    await workspace.start();
    service.createNextRound(2);
    expect(service.redoLatest(2)).toEqual({ ok: true });
    expect(workspace.model().record.rounds).toHaveLength(1);
    expect(enqueued.map((c) => c.rpc)).toEqual(['saveRound', 'saveRound']);
  });

  it('redoLatest_whenParticipantWasDeletedFromRoster_succeedsWithoutThemAndKeepsOthers_D045', async () => {
    const { workspace, service, enqueued } = makeKit(recordWith(9));
    await workspace.start();
    service.createNextRound(2);
    const target = workspace.model().record.rounds[0]?.matches[0]?.pairA[0];
    expect(target).toBeDefined();
    const removed = workspace.apply((record) => {
      const result = record.removeMember(target as MemberId);
      return result.ok ? { ok: true, value: { record: result.value, operation: { kind: 'deleteMember', id: target as MemberId } } } : result;
    });
    expect(removed).toEqual({ ok: true });
    expect(service.redoLatest(2)).toEqual({ ok: true });
    const round = workspace.model().record.rounds[0];
    expect(round?.participants.some((p) => p.equals(target as MemberId))).toBe(false);
    expect(round?.participants).toHaveLength(8);
    expect(enqueued.map((c) => c.rpc)).toEqual(['saveRound', 'deleteMember', 'saveRound']);
  });

  it('createNextRound_afterParticipantDeleted_succeeds_D045', async () => {
    const { workspace, service } = makeKit(recordWith(9));
    await workspace.start();
    service.createNextRound(2);
    const target = workspace.model().record.rounds[0]?.resting[0] ?? workspace.model().record.rounds[0]?.matches[0]?.pairA[0];
    workspace.apply((record) => {
      const result = record.removeMember(target as MemberId);
      return result.ok ? { ok: true, value: { record: result.value, operation: { kind: 'deleteMember', id: target as MemberId } } } : result;
    });
    expect(service.createNextRound(2)).toEqual({ ok: true });
    expect(workspace.model().record.rounds).toHaveLength(2);
  });
});
