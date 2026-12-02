import { describe, expect, it } from 'vitest';
import { TeamName } from '@/domain/names/team-name';
import { TeamNames } from '@/domain/names/team-names';

describe('TeamNames', () => {
  it('of_withTwoTeams_keepsBoth', () => {
    const red = TeamName.of('赤');
    const white = TeamName.of('白');
    const names = TeamNames.of(red, white);
    expect(names.team1).toBe(red);
    expect(names.team2).toBe(white);
  });

  it('label_withTwoTeams_returnsNameVsName', () => {
    expect(TeamNames.of(TeamName.of('赤チーム'), TeamName.of('白チーム')).label()).toBe('赤チーム VS 白チーム');
  });

  it('label_withSameTeamName_isAllowed', () => {
    expect(TeamNames.of(TeamName.of('A'), TeamName.of('A')).label()).toBe('A VS A');
  });
});
