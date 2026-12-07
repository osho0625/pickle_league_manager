import { describe, expect, it } from 'vitest';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { RpcEnvelope } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabasePracticeStateReader } from '@/infrastructure/admin/supabase-practice-state-reader';
import type { PracticeRpcTransport } from '@/infrastructure/admin/practice-rpc-transport';
import type { Logger } from '@/shared/logger';

const logger: Logger = { debug: () => undefined, info: () => undefined, warning: () => undefined, error: () => undefined };
const TOKEN = 'test-token' as AdminToken;
const ENVELOPE = {
  ok: true,
  today: '2026-12-07',
  members: [
    { id: '00000000-0000-4000-8000-000000000001', name: '太郎', gender: 'M', participating: true, settings: { allowed_pair_kinds: [], avoid_partners: [], avoid_opponents: [], fixed_partner: null } },
  ],
  matchups: {},
  today_rounds: [],
  standings: [{ name: '太郎', wins: 1, losses: 0, draws: 2, points_for: 30, points_against: 20 }],
} as unknown as RpcEnvelope;

function readerWith(result: unknown) {
  const calls: { fn: string; params: Record<string, unknown> }[] = [];
  const transport = {
    invoke: (fn: string, params: Record<string, unknown>) => {
      calls.push({ fn, params });
      return Promise.resolve(result);
    },
  } as unknown as PracticeRpcTransport;
  return { calls, reader: new SupabasePracticeStateReader(transport, logger) };
}

describe('SupabasePracticeStateReader.read', () => {
  it('read_withSuccessEnvelope_callsGetStateWithTokenAndMapsState', async () => {
    const { reader, calls } = readerWith({ ok: true, value: ENVELOPE });
    const result = await reader.read(TOKEN);
    expect(calls).toEqual([{ fn: 'practice_get_state', params: { p_token: TOKEN } }]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.record.roster.members.map((m) => [m.name.value, m.gender])).toEqual([['太郎', 'MALE']]);
      expect(result.value.standings[0]).toMatchObject({ draws: 2, pointDiff: 10 });
    }
  });

  it('read_whenTransportFails_returnsTheFailureAsIs', async () => {
    const { reader } = readerWith({ ok: false, code: 'TOKEN_INVALID' });
    expect(await reader.read(TOKEN)).toEqual({ ok: false, code: 'TOKEN_INVALID' });
  });

  it('read_withMalformedEnvelope_returnsUnexpectedWithoutThrowing', async () => {
    const { reader } = readerWith({ ok: true, value: { ok: true, members: 'x' } });
    expect(await reader.read(TOKEN)).toEqual({ ok: false, code: 'UNEXPECTED' });
  });
});