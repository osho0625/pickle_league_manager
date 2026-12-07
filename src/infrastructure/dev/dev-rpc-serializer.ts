import type { TeamDisplayName } from '@/domain/team/team-display-name';
import type { TeamId } from '@/domain/team/team-id';
/**
 * 開発者RPCの引数を作る（純粋）。
 * 引数名は `p_pin`・`p_new_pin` など。配布物の検査（check:dist）の禁止語を含まない名前にする。
 */
export class DevRpcSerializer {
  /** `dev_login` の引数。 */
  login(pin: string): Record<string, unknown> {
    return { p_pin: pin };
  }
  /** `dev_list_teams` の引数。 */
  listTeams(pin: string): Record<string, unknown> {
    return { p_pin: pin };
  }
  /** `dev_create_team` の引数。`newPin` は新しいチームの運営PIN。 */
  createTeam(pin: string, teamId: TeamId, displayName: TeamDisplayName, newPin: string): Record<string, unknown> {
    return {
      p_pin: pin,
      p_team_id: teamId.value,
      p_display_name: displayName.value,
      p_new_pin: newPin,
    };
  }
  /** `dev_rename_team` の引数。 */
  renameTeam(pin: string, teamId: TeamId, displayName: TeamDisplayName): Record<string, unknown> {
    return {
      p_pin: pin,
      p_team_id: teamId.value,
      p_display_name: displayName.value,
    };
  }
  /** `dev_reset_operator_pin` の引数。 */
  resetOperatorPin(pin: string, teamId: TeamId, newPin: string): Record<string, unknown> {
    return { p_pin: pin, p_team_id: teamId.value, p_new_pin: newPin };
  }
  /** `dev_delete_team` の引数。確認のチームIDは入力されたままの文字列を送る（一致の判定はサーバー）。 */
  deleteTeam(pin: string, teamId: TeamId, confirmTeamId: string): Record<string, unknown> {
    return {
      p_pin: pin,
      p_team_id: teamId.value,
      p_confirm_team_id: confirmTeamId,
    };
  }
}
