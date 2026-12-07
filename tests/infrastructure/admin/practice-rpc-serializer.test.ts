import { describe, expect, it } from 'vitest';
import { PracticeRpcSerializer } from '@/infrastructure/admin/practice-rpc-serializer';
import { mapPracticeState } from '@/infrastructure/admin/practice-state-mapper';

const ID1 = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';
const serializer = new PracticeRpcSerializer();

describe('PracticeRpcSerializer', () => {
  it('upsertMember は性別を M/F/U にし position を含める', () => {
    const call = serializer.serialize('upsertMember', 'tok', { memberId: ID1, name: '太郎', gender: 'FEMALE', participating: true, position: 3 });
    expect(call.fn).toBe('practice_upsert_member');
    expect(call.params).toEqual({ p_token: 'tok', p_member: { id: ID1, name: '太郎', gender: 'F', position: 3 } });
  });

  it('saveRound は roundKey を送らず、試合を名前で送る', () => {
    const call = serializer.serialize('saveRound', 'tok', {
      playDate: '2026-12-07',
      roundNo: 2,
      courtCount: 2,
      restNames: ['休'],
      matches: [{ id: ID1, court: 1, p1a: 'a', p1b: 'b', p2a: 'c', p2b: 'd', score1: null, score2: null }],
    });
    const round = call.params['p_round'] as Record<string, unknown>;
    expect(round).toMatchObject({ play_date: '2026-12-07', round_no: 2, court_count: 2, rest_names: ['休'] });
    expect(JSON.stringify(call.params)).not.toContain('roundKey');
  });

  it('setResult・clearResult・setMemberSettings・setMatchups の引数名', () => {
    expect(serializer.serialize('setResult', 't', { matchId: ID1, score1: 11, score2: 5 }).params).toEqual({ p_token: 't', p_match_id: ID1, p_score1: 11, p_score2: 5 });
    expect(serializer.serialize('clearResult', 't', { matchId: ID1 }).params).toEqual({ p_token: 't', p_match_id: ID1 });
    const settings = serializer.serialize('setMemberSettings', 't', { memberId: ID1, allowedPairKinds: ['MM'], avoidPair: [ID2], avoidOpponent: [], fixedPartner: null });
    expect(settings.params['p_settings']).toEqual({ allowed_pair_kinds: ['MM'], avoid_partners: [ID2], avoid_opponents: [], fixed_partner: null });
    expect(serializer.serialize('setAllParticipation', 't', { participating: true }).params).toEqual({ p_token: 't', p_participating: true });
  });

  it('引数名に禁止語を含めない', () => {
    const call = serializer.serialize('deleteMember', 't', { memberId: ID1 });
    expect(Object.keys(call.params).join(',')).not.toMatch(/admin_pin|dev_pin/);
  });
});

describe('mapPracticeState', () => {
  it('名簿・設定・今日のラウンド・成績を PracticeRecord にする', () => {
    const state = mapPracticeState({
      ok: true,
      today: '2026-12-07',
      members: [
        { id: ID1, name: 'あ', gender: 'M', participating: true, settings: { allowed_pair_kinds: ['MM'], avoid_partners: [], avoid_opponents: [], fixed_partner: null } },
        { id: ID2, name: 'い', gender: 'U', participating: false, settings: { allowed_pair_kinds: ['MM', 'FF', 'MX'], avoid_partners: [], avoid_opponents: [], fixed_partner: null } },
      ],
      matchups: { MM_MM: true, FF_FF: false, MX_MX: true, MM_FF: true, MM_MX: true, FF_MX: true },
      today_rounds: [],
      standings: [{ name: 'あ', wins: 1, losses: 0, draws: 0, points_for: 11, points_against: 5 }],
    });
    expect(state.record.roster.members).toHaveLength(2);
    expect(state.record.roster.find(state.record.roster.members[0]!.id)?.isParticipating()).toBe(true);
    expect(state.record.matchups.isAllowed('FF_FF')).toBe(false);
    expect(state.standings[0]).toMatchObject({ name: 'あ', pointDiff: 6 });
  });

  it('形が違えば例外', () => {
    expect(() => mapPracticeState({ ok: true })).toThrow();
  });
});
