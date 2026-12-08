import { describe, expect, it } from 'vitest';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamId } from '@/domain/team/team-id';
import { DevRpcSerializer } from '@/infrastructure/dev/dev-rpc-serializer';
const serializer = new DevRpcSerializer();
const team = TeamId.create('team-a');
const name = TeamDisplayName.create('Aチーム');
describe('DevRpcSerializer', () => {
  it('login_and_listTeams_sendPinOnly', () => {
    expect(serializer.login('p')).toEqual({ p_pin: 'p' });
    expect(serializer.listTeams('p')).toEqual({ p_pin: 'p' });
  });
  it('createTeam_usesSqlArgumentNames', () => {
    expect(serializer.createTeam('p', team, name, 'n')).toEqual({
      p_pin: 'p',
      p_team_id: 'team-a',
      p_display_name: 'Aチーム',
      p_new_pin: 'n',
    });
  });
  it('renameTeam_usesSqlArgumentNames', () => {
    expect(serializer.renameTeam('p', team, name)).toEqual({
      p_pin: 'p',
      p_team_id: 'team-a',
      p_display_name: 'Aチーム',
    });
  });
  it('resetOperatorPin_usesSqlArgumentNames', () => {
    expect(serializer.resetOperatorPin('p', team, 'n')).toEqual({
      p_pin: 'p',
      p_team_id: 'team-a',
      p_new_pin: 'n',
    });
  });
  it('deleteTeam_sendsConfirmAsTyped', () => {
    expect(serializer.deleteTeam('p', team, 'Team-A ')).toEqual({
      p_pin: 'p',
      p_team_id: 'team-a',
      p_confirm_team_id: 'Team-A ',
    });
  });
  it('allArgumentNames_avoidForbiddenWordsForDist', () => {
    const all = [
      serializer.createTeam('p', team, name, 'n'),
      serializer.resetOperatorPin('p', team, 'n'),
      serializer.deleteTeam('p', team, 'x'),
    ];
    for (const args of all) {
      for (const key of Object.keys(args)) {
        expect(key).not.toMatch(/admin_pin|dev_pin/);
      }
    }
  });
});
