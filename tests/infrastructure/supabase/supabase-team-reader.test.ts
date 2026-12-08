import { describe, expect, it } from 'vitest';
import { toTeamSummary } from '@/infrastructure/supabase/supabase-team-reader';

const TEAM_ROW = {
  id: 'bay-team',
  display_name: 'BAYチーム',
  mode: 'practice',
  current_event_id: null,
  revision: 3,
  practice_revision: 7,
};

describe('toTeamSummary', () => {
  it('toTeamSummary_withTeam_mapsEveryField', () => {
    const team = toTeamSummary({ ok: true, team: TEAM_ROW });
    expect(team?.id.value).toBe('bay-team');
    expect(team?.displayName).toBe('BAYチーム');
    expect(team?.mode).toBe('practice');
    expect(team?.currentEventId).toBeNull();
    expect(team?.revision).toBe(3);
    expect(team?.practiceRevision).toBe(7);
  });

  it('toTeamSummary_withNullTeam_returnsNull', () => {
    expect(toTeamSummary({ ok: true, team: null })).toBeNull();
  });

  it('toTeamSummary_withUnknownOrNullMode_returnsUnselected', () => {
    expect(toTeamSummary({ ok: true, team: { ...TEAM_ROW, mode: null } })?.mode).toBe('unselected');
    expect(toTeamSummary({ ok: true, team: { ...TEAM_ROW, mode: 'x' } })?.mode).toBe('unselected');
  });

  it('toTeamSummary_withCurrentEvent_keepsEventId', () => {
    expect(toTeamSummary({ ok: true, team: { ...TEAM_ROW, mode: 'match', current_event_id: 'e-1' } })?.currentEventId).toBe('e-1');
  });

  it('toTeamSummary_withMalformedRevision_throws', () => {
    expect(() => toTeamSummary({ ok: true, team: { ...TEAM_ROW, revision: '3' } })).toThrow();
  });

  it('toTeamSummary_withInvalidTeamId_throws', () => {
    expect(() => toTeamSummary({ ok: true, team: { ...TEAM_ROW, id: 'A B' } })).toThrow();
  });

  it('toTeamSummary_withNonObject_throws', () => {
    expect(() => toTeamSummary(null)).toThrow();
  });
});