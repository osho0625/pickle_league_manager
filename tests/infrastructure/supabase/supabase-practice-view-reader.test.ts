import { describe, expect, it } from 'vitest';
import { toPracticeView } from '@/infrastructure/supabase/supabase-practice-view-reader';

const MATCH = { court: 1, p1a: '太郎', p1b: '次郎', p2a: '三郎', p2b: '四郎', score1: 11, score2: 9 };
const ROUND = { round_no: 2, court_count: 2, rest_names: ['一郎'], matches: [MATCH, { ...MATCH, court: 2, score1: null, score2: null }] };
const RESPONSE = {
  ok: true,
  api_version: 1,
  today: '2026-12-07',
  members: [
    { name: '太郎', gender: 'M', participating: true },
    { name: '花子', gender: 'F', participating: false },
    { name: '星', gender: 'U', participating: true },
  ],
  current_round: ROUND,
  today_rounds: [ROUND],
  standings: [{ name: '太郎', wins: 2, losses: 1, draws: 1, points_for: 40, points_against: 35 }],
};

describe('toPracticeView', () => {
  it('toPracticeView_withResponse_mapsMembersAndGender', () => {
    const view = toPracticeView(RESPONSE);
    expect(view.today.value).toBe('2026-12-07');
    expect(view.members.map((m) => [m.name, m.gender, m.participating])).toEqual([
      ['太郎', 'MALE', true],
      ['花子', 'FEMALE', false],
      ['星', 'UNSET', true],
    ]);
  });

  it('toPracticeView_withRound_mapsMatchNamesAndResults', () => {
    const round = toPracticeView(RESPONSE).currentRound;
    expect(round?.roundNumber).toBe(2);
    expect(round?.restNames).toEqual(['一郎']);
    expect(round?.matches[0]?.names).toEqual(['太郎', '次郎', '三郎', '四郎']);
    expect(round?.matches[0]?.result.a).toBe(11);
    expect(round?.matches[0]?.result.b).toBe(9);
    expect(round?.matches[1]?.result.isScored()).toBe(false);
  });

  it('toPracticeView_withStandings_includesDrawsAndPointDiff', () => {
    expect(toPracticeView(RESPONSE).standings[0]).toEqual({
      name: '太郎', wins: 2, losses: 1, draws: 1, pointsFor: 40, pointsAgainst: 35, pointDiff: 5,
    });
  });

  it('toPracticeView_withNullCurrentRound_returnsNullRound', () => {
    expect(toPracticeView({ ...RESPONSE, current_round: null, today_rounds: [] }).currentRound).toBeNull();
  });

  it('toPracticeView_withZeroZeroResult_keepsScoredResult', () => {
    const view = toPracticeView({ ...RESPONSE, current_round: { ...ROUND, matches: [{ ...MATCH, score1: 0, score2: 0 }] } });
    expect(view.currentRound?.matches[0]?.result.winner()).toBe('DRAW');
  });

  it.each([
    ['ok が真でない', { ...RESPONSE, ok: false }],
    ['today が不正', { ...RESPONSE, today: '2026-13-40' }],
    ['点数が範囲外', { ...RESPONSE, current_round: { ...ROUND, matches: [{ ...MATCH, score1: 31 }] } }],
    ['members が配列でない', { ...RESPONSE, members: 'x' }],
  ])('toPracticeView_with%s_throws', (_label, data) => {
    expect(() => toPracticeView(data)).toThrow();
  });
});