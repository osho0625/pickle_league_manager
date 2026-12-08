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

  it('read_whenRoundHasPeopleDeletedFromRoster_mapsThemWithTheServerNameSnapshot_D045', async () => {
    const withRound = {
      ...(ENVELOPE as unknown as Record<string, unknown>),
      today_rounds: [
        {
          round_no: 1,
          court_count: 1,
          rest_names: ['四郎'],
          matches: [{ id: '22222222-2222-4222-8222-000000000001', court: 1, p1a: '太郎', p1b: '花子', p2a: '次郎', p2b: '三郎', score1: 11, score2: 7 }],
        },
      ],
    } as unknown as RpcEnvelope;
    const { reader } = readerWith({ ok: true, value: withRound });
    const first = await reader.read(TOKEN);
    const second = await readerWith({ ok: true, value: withRound }).reader.read(TOKEN);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (first.ok && second.ok) {
      const record = first.value.record;
      const round = record.rounds[0];
      expect(round?.matches[0]?.members().map((m) => record.displayNameOf(m))).toEqual(['太郎', '花子', '次郎', '三郎']);
      expect(round?.resting.map((m) => record.displayNameOf(m))).toEqual(['四郎']);
      expect(record.scoredRecords()[0]?.names).toEqual(['太郎', '花子', '次郎', '三郎']);
      expect(round?.matches[0]?.pairA[1].value).toBe(second.value.record.rounds[0]?.matches[0]?.pairA[1].value);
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
  describe('端末の写し（AC-040）', () => {
    function cachedReader(result: unknown, initial: Record<string, unknown> | null) {
      const saved: Record<string, unknown>[] = [];
      const store = {
        load: () => initial,
        save: (_teamId: string, envelope: Record<string, unknown>) => {
          saved.push(envelope);
        },
        clear: () => undefined,
      };
      const transport = { invoke: () => Promise.resolve(result) } as unknown as PracticeRpcTransport;
      return { saved, reader: new SupabasePracticeStateReader(transport, logger, { store, teamId: () => 'team-1' }) };
    }
    it('read_onSuccess_savesEnvelopeToCache', async () => {
      const { reader, saved } = cachedReader({ ok: true, value: ENVELOPE }, null);
      await reader.read(TOKEN);
      expect(saved).toEqual([ENVELOPE]);
    });
    it('read_onCommunicationFailureWithCache_returnsCachedState', async () => {
      const { reader } = cachedReader({ ok: false, code: 'COMMUNICATION' }, ENVELOPE as unknown as Record<string, unknown>);
      const result = await reader.read(TOKEN);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.record.roster.members.map((m) => m.name.value)).toEqual(['太郎']);
        expect(result.value.fromCache).toBe(true);
      }
    });
    it('read_onSuccess_isNotMarkedFromCache', async () => {
      const { reader } = cachedReader({ ok: true, value: ENVELOPE }, null);
      const result = await reader.read(TOKEN);
      expect(result.ok && result.value.fromCache).toBeFalsy();
    });
    it('read_whenTeamChangesDuringRead_doesNotSaveToTheOtherTeam', async () => {
      const saves: string[] = [];
      const store = { load: () => null, save: (teamId: string) => void saves.push(teamId), clear: () => undefined };
      let team = 'team-A';
      const transport = {
        invoke: () => {
          team = 'team-B';
          return Promise.resolve({ ok: true, value: ENVELOPE });
        },
      } as unknown as PracticeRpcTransport;
      const result = await new SupabasePracticeStateReader(transport, logger, { store, teamId: () => team }).read(TOKEN);
      expect(saves).toEqual([]);
      expect(result).toEqual({ ok: false, code: 'UNEXPECTED' });
    });
    it('read_onCommunicationFailureAfterTeamChanged_returnsFailureWithoutAnyCopy', async () => {
      const loaded: string[] = [];
      const store = { load: (teamId: string) => (loaded.push(teamId), null), save: () => undefined, clear: () => undefined };
      let team = 'team-A';
      const transport = {
        invoke: () => {
          team = 'team-B';
          return Promise.resolve({ ok: false, code: 'COMMUNICATION' });
        },
      } as unknown as PracticeRpcTransport;
      const result = await new SupabasePracticeStateReader(transport, logger, { store, teamId: () => team }).read(TOKEN);
      expect(loaded).toEqual([]);
      expect(result).toEqual({ ok: false, code: 'UNEXPECTED' });
    });
    it('read_onCommunicationFailureWithoutCache_returnsFailure', async () => {
      const { reader } = cachedReader({ ok: false, code: 'COMMUNICATION' }, null);
      expect(await reader.read(TOKEN)).toEqual({ ok: false, code: 'COMMUNICATION' });
    });
    it('read_onTokenInvalidWithCache_doesNotUseCache', async () => {
      const { reader } = cachedReader({ ok: false, code: 'TOKEN_INVALID' }, ENVELOPE as unknown as Record<string, unknown>);
      expect(await reader.read(TOKEN)).toEqual({ ok: false, code: 'TOKEN_INVALID' });
    });
  });
});