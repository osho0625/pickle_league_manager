import type { DisplayMode } from '@/domain/team/display-mode';
import type { TeamDisplayName } from '@/domain/team/team-display-name';
import type { TeamId } from '@/domain/team/team-id';

/** 開発者操作の失敗コード（サーバーの戻りコードと、通信失敗の分類）。 */
export type DevErrorCode =
  | 'DEV_PIN_INVALID'
  | 'DEV_LOCKED'
  | 'DEV_PIN_NOT_SET'
  | 'TEAM_ID_TAKEN'
  | 'TEAM_ID_RESERVED'
  | 'TEAM_NOT_FOUND'
  | 'CONFIRM_MISMATCH'
  | 'VALIDATION'
  | 'COMMUNICATION'
  | 'TIMEOUT'
  | 'SERVICE_UNAVAILABLE'
  | 'UNEXPECTED';

/** 開発者操作の失敗。PIN と、PIN の残り回数は持たない。 */
export interface DevFailure {
  readonly ok: false;
  readonly code: DevErrorCode;
  /** `DEV_LOCKED` のとき、解除までの秒数。 */
  readonly retryAfterSeconds?: number;
}

/** 開発者操作の戻り値。例外を送出せず、成功も失敗もこの型で返す。 */
export type DevResult<T> = { readonly ok: true; readonly value: T } | DevFailure;

/** 開発者ページの一覧に出すチーム。 */
export interface DevTeamEntry {
  readonly id: TeamId;
  readonly displayName: TeamDisplayName;
  readonly mode: DisplayMode;
}

/**
 * 開発者の操作の契約（開発者 RPC の6種）。実装はインフラ層が持つ。
 * 各操作は開発者PINを受け取る。PIN をログ・例外メッセージに含めない。
 */
export interface DevGateway {
  /** 開発者PINを確認する。 */
  login(pin: string): Promise<DevResult<void>>;
  /** チームの一覧を取る。 */
  listTeams(pin: string): Promise<DevResult<readonly DevTeamEntry[]>>;
  /** チームを作る（運営PINを同時に設定する）。 */
  createTeam(pin: string, teamId: TeamId, displayName: TeamDisplayName, newPin: string): Promise<DevResult<void>>;
  /** チームの表示名を変える。 */
  renameTeam(pin: string, teamId: TeamId, displayName: TeamDisplayName): Promise<DevResult<void>>;
  /** チームの運営PINを再設定する（そのチームの全ログインが失効する）。 */
  resetOperatorPin(pin: string, teamId: TeamId, newPin: string): Promise<DevResult<void>>;
  /** チームを削除する。`confirmTeamId` は対象と同じIDでなければサーバーが拒否する。 */
  deleteTeam(pin: string, teamId: TeamId, confirmTeamId: string): Promise<DevResult<void>>;
}