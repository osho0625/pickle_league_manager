import { describe, expect, it } from 'vitest';
import { Team } from '@/domain/team/team';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamId } from '@/domain/team/team-id';

describe('Team', () => {
  it('of_keepsIdAndDisplayName', () => {
    const team = Team.of(TeamId.create('team-a'), TeamDisplayName.create('Aチーム'));
    expect(team.id.value).toBe('team-a');
    expect(team.displayName.value).toBe('Aチーム');
  });

  it('withDisplayName_changesNameKeepsIdAndOriginal', () => {
    const original = Team.of(TeamId.create('team-a'), TeamDisplayName.create('Aチーム'));
    const renamed = original.withDisplayName(TeamDisplayName.create('新A'));
    expect(renamed.displayName.value).toBe('新A');
    expect(renamed.id.equals(original.id)).toBe(true);
    expect(original.displayName.value).toBe('Aチーム');
  });
});