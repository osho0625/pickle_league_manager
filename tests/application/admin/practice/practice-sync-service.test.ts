import { describe, expect, it } from 'vitest';
import { AdminOperationError, type AdminOperationErrorKind } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { GatewayErrorCode, GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { PracticeChange } from '@/application/admin/ports/practice-change';
import type { PracticeCommandGateway } from '@/application/admin/ports/practice-command-gateway';
import { PracticeSyncService, RETRY_DELAYS_MS } from '@/application/admin/practice/practice-sync-service';
import type { Logger } from '@/shared/logger';

const logger: Logger = { debug: () => undefined, info: () => undefined, warning: () => undefined, error: () => undefined };
const KIND: Partial<Record<GatewayErrorCode, AdminOperationErrorKind>> = {
  TOKEN_INVALID: 'TokenRejected',
  VALIDATION: 'Validation',
  NOT_FOUND: 'Conflict',
  COMMUNICATION: 'Communication',
};

function change(rpc: PracticeChange['rpc'], targetKey: string, args: Record<string, unknown> = {}, id = `${rpc}-${targetKey}-${String(Math.random())}`): PracticeChange {
  return { id, rpc, args, targetKey, queuedAt: '2026-12-07T00:00:00Z' };
}

/** 呼び出しを記録し、rpc ごとに失敗コードを差し込めるゲートウェイ。 */
function makeKit(failWith: () => GatewayErrorCode | null = () => null) {
  const calls: { rpc: string; args: unknown }[] = [];
  const handler = (rpc: string) => (_token: AdminToken, args: unknown): Promise<GatewayResult<void>> => {
    calls.push({ rpc, args });
    const code = failWith();
    return Promise.resolve(code === null ? { ok: true, value: undefined } : { ok: false, code });
  };
  const names = ['upsertMember', 'importMembers', 'deleteMember', 'setParticipation', 'setMatchups', 'setMemberSettings', 'setAllParticipation', 'saveRound', 'setResult', 'clearResult'];
  const gateway = Object.fromEntries(names.map((n) => [n, handler(n)])) as unknown as PracticeCommandGateway;
  const executor = {
    run: async <T>(op: (token: AdminToken) => Promise<GatewayResult<T>>): Promise<T> => {
      const result = await op('tok' as AdminToken);
      if (result.ok) {
        return result.value;
      }
      throw new AdminOperationError(KIND[result.code] ?? 'Unexpected', { code: result.code });
    },
  } as unknown as AuthorizedCommandExecutor;
  const timers: { fn: () => void; delay: number; cancelled: boolean }[] = [];
  const saved: PracticeChange[][] = [];
  const store = {
    load: (): readonly PracticeChange[] => [],
    save: (_t: string, queue: readonly PracticeChange[]): boolean => {
      saved.push([...queue]);
      return true;
    },
    clear: () => undefined,
  };
  const connectivity = { start: () => undefined, stop: () => undefined };
  const schedule = (fn: () => void, delay: number): (() => void) => {
    const timer = { fn, delay, cancelled: false };
    timers.push(timer);
    return () => {
      timer.cancelled = true;
    };
  };
  const sync = new PracticeSyncService(gateway, store, executor, connectivity, schedule, logger);
  return { sync, calls, timers, saved };
}

/** 送信を始めさせないため、先に送信中の項目を作る（ゲートウェイを保留にする）。 */
function makeHeldKit() {
  const kit = makeKit();
  let release: (() => void) | null = null;
  const original = (kit.sync as unknown as { gateway: Record<string, unknown> }).gateway;
  const normal = original['upsertMember'] as () => Promise<GatewayResult<void>>;
  let held = false;
  original['upsertMember'] = (): Promise<GatewayResult<void>> => {
    if (held) {
      return normal();
    }
    held = true;
    return new Promise((resolve) => {
      release = () => {
        resolve({ ok: true, value: undefined });
      };
    });
  };
  return { ...kit, release: () => release?.() };
}

describe('PracticeSyncService 畳み込み', () => {
  it('送信中でなければ、同じ targetKey の古い変更を除いて末尾に積む', async () => {
    const { sync, calls } = makeKit(() => 'COMMUNICATION');
    sync.enqueue([change('setParticipation', 'participation:1', { v: 1 })]);
    await sync.idle();
    sync.enqueue([change('setMatchups', 'matchups', { v: 2 }), change('setParticipation', 'participation:1', { v: 3 })]);
    await sync.idle();
    expect(calls.length).toBeGreaterThan(0);
    expect(sync.syncState()).toEqual({ kind: 'Pending', count: 2 });
  });

  it('upsertMember は元の位置のまま引数だけ置き換わる（追加→参加→改名）', async () => {
    const { sync, timers } = makeKit(() => 'COMMUNICATION');
    sync.enqueue([change('setMatchups', 'matchups', {}, 'head')]);
    await sync.idle();
    sync.enqueue([change('upsertMember', 'member:a', { name: '旧' }, 'u1'), change('setParticipation', 'participation:a', {}, 'p1')]);
    await sync.idle();
    sync.enqueue([change('upsertMember', 'member:a', { name: '新' }, 'u2')]);
    const queue = (sync as unknown as { queue: PracticeChange[] }).queue;
    expect(queue.map((c) => c.id)).toEqual(['head', 'u2', 'p1']);
    expect(queue[1]?.args).toEqual({ name: '新' });
    expect(timers.length).toBeGreaterThan(0);
  });

  it('participation:all は先の participation:<id> を除く', async () => {
    const { sync } = makeKit(() => 'COMMUNICATION');
    sync.enqueue([change('setMatchups', 'matchups', {}, 'head')]);
    await sync.idle();
    sync.enqueue([change('setParticipation', 'participation:a', {}, 'p1'), change('setParticipation', 'participation:b', {}, 'p2')]);
    sync.enqueue([change('setAllParticipation', 'participation:all', {}, 'all')]);
    const queue = (sync as unknown as { queue: PracticeChange[] }).queue;
    expect(queue.map((c) => c.id)).toEqual(['head', 'all']);
  });

  it('saveRound は同じラウンドの未送信の結果系を除く', async () => {
    const { sync } = makeKit(() => 'COMMUNICATION');
    sync.enqueue([change('setMatchups', 'matchups', {}, 'head')]);
    await sync.idle();
    sync.enqueue([
      change('setResult', 'result:m1', { roundKey: 'd:1' }, 'r1'),
      change('clearResult', 'result:m2', { roundKey: 'd:2' }, 'r2'),
    ]);
    sync.enqueue([change('saveRound', 'round:d:1', { roundKey: 'd:1' }, 'save')]);
    const queue = (sync as unknown as { queue: PracticeChange[] }).queue;
    expect(queue.map((c) => c.id)).toEqual(['head', 'r2', 'save']);
  });

  it('送信中の項目は置き換えも除去もされず、新しい項目が末尾に付く', async () => {
    const { sync, release } = makeHeldKit();
    sync.enqueue([change('upsertMember', 'member:a', { name: '旧' }, 'u1')]);
    expect(sync.syncState()).toEqual({ kind: 'Sending' });
    sync.enqueue([change('upsertMember', 'member:a', { name: '新' }, 'u2')]);
    const queue = (sync as unknown as { queue: PracticeChange[] }).queue;
    expect(queue.map((c) => c.id)).toEqual(['u1', 'u2']);
    release();
    await sync.idle();
    expect(sync.syncState()).toEqual({ kind: 'Saved' });
  });
});

describe('PracticeSyncService 送信結果', () => {
  it('成功するとキューが空になり Saved', async () => {
    const { sync, calls, saved } = makeKit();
    sync.restore('team');
    sync.enqueue([change('setMatchups', 'matchups')]);
    await sync.idle();
    expect(calls).toHaveLength(1);
    expect(sync.syncState()).toEqual({ kind: 'Saved' });
    expect(saved.at(-1)).toEqual([]);
  });

  it('通信失敗は 5 秒後の再送を予約し Pending のまま', async () => {
    const { sync, timers } = makeKit(() => 'COMMUNICATION');
    sync.enqueue([change('setMatchups', 'matchups')]);
    await sync.idle();
    expect(timers[0]?.delay).toBe(RETRY_DELAYS_MS[0]);
    expect(sync.syncState()).toEqual({ kind: 'Pending', count: 1 });
  });

  it('TOKEN_INVALID はキューを保持して AwaitingLogin、resume で再送する', async () => {
    let code: GatewayErrorCode | null = 'TOKEN_INVALID';
    const { sync, calls } = makeKit(() => code);
    sync.enqueue([change('setMatchups', 'matchups')]);
    await sync.idle();
    expect(sync.syncState()).toEqual({ kind: 'AwaitingLogin', count: 1 });
    code = null;
    sync.resume();
    await sync.idle();
    expect(calls).toHaveLength(2);
    expect(sync.syncState()).toEqual({ kind: 'Saved' });
  });

  it('結果系の NOT_FOUND は成功扱いで捨て、キューが進む', async () => {
    const codes: (GatewayErrorCode | null)[] = ['NOT_FOUND', null];
    const { sync, calls } = makeKit(() => codes.shift() ?? null);
    sync.enqueue([change('setResult', 'result:m1'), change('setMatchups', 'matchups')]);
    await sync.idle();
    expect(calls.map((c) => c.rpc)).toEqual(['setResult', 'setMatchups']);
    expect(sync.syncState()).toEqual({ kind: 'Saved' });
  });

  it('VALIDATION は先頭から外れて Rejected、後続は進み、破棄で Saved に戻る', async () => {
    const codes: (GatewayErrorCode | null)[] = ['VALIDATION', null];
    const { sync, calls } = makeKit(() => codes.shift() ?? null);
    sync.enqueue([change('upsertMember', 'member:a'), change('setMatchups', 'matchups')]);
    await sync.idle();
    expect(calls).toHaveLength(2);
    expect(sync.syncState().kind).toBe('Rejected');
    sync.discardRejected();
    expect(sync.syncState()).toEqual({ kind: 'Saved' });
  });

  it('flush は未送信を送り切る', async () => {
    const { sync } = makeKit();
    sync.enqueue([change('setMatchups', 'matchups')]);
    await sync.flush();
    expect(sync.syncState()).toEqual({ kind: 'Saved' });
  });
});
