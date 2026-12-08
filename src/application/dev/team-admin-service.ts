import { isValidPinFormat } from '@/application/admin/pin-format';
import { DevOperationError, type DevOperationErrorKind } from '@/application/dev/dev-operation-error';
import type { DevSession } from '@/application/dev/dev-session';
import type { DevErrorCode, DevGateway, DevResult, DevTeamEntry } from '@/application/dev/ports/dev-gateway';
import { ShareLinkBuilder } from '@/domain/team/share-link-builder';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamDisplayNameError, TeamIdError } from '@/domain/team/team-errors';
import { TeamId } from '@/domain/team/team-id';

/** サーバーの失敗コードから、画面が使う失敗の種別への対応。 */
const KIND_OF_CODE: Readonly<Record<DevErrorCode, DevOperationErrorKind>> = {
  DEV_PIN_INVALID: 'DevPinRejected',
  DEV_LOCKED: 'DevLocked',
  DEV_PIN_NOT_SET: 'DevPinRejected',
  TEAM_ID_TAKEN: 'TeamIdTaken',
  TEAM_ID_RESERVED: 'TeamIdReserved',
  TEAM_NOT_FOUND: 'TeamNotFound',
  CONFIRM_MISMATCH: 'ConfirmMismatch',
  VALIDATION: 'Validation',
  COMMUNICATION: 'Communication',
  TIMEOUT: 'Communication',
  SERVICE_UNAVAILABLE: 'ServiceUnavailable',
  UNEXPECTED: 'Unexpected',
};

/** 失敗の結果を例外にし、成功なら値を返す。 */
function unwrap<T>(result: DevResult<T>): T {
  if (result.ok) {
    return result.value;
  }
  throw new DevOperationError(KIND_OF_CODE[result.code], result.retryAfterSeconds);
}

/** チームIDを検証する。予約語は `TeamIdReserved`、それ以外の違反は `Validation`。 */
function parseTeamId(raw: string): TeamId {
  try {
    return TeamId.create(raw);
  } catch (error) {
    if (error instanceof TeamIdError) {
      throw new DevOperationError(error.reason === 'RESERVED' ? 'TeamIdReserved' : 'Validation');
    }
    throw error;
  }
}

/** 表示名を検証する。 */
function parseDisplayName(raw: string): TeamDisplayName {
  try {
    return TeamDisplayName.create(raw);
  } catch (error) {
    if (error instanceof TeamDisplayNameError) {
      throw new DevOperationError('Validation');
    }
    throw error;
  }
}

/** 運営PINの形式を検証する。 */
function requirePinFormat(pin: string): void {
  if (!isValidPinFormat(pin)) {
    throw new DevOperationError('Validation');
  }
}

/**
 * 開発者ページのチーム管理（一覧・作成・表示名変更・運営PIN再設定・削除）。
 * 送る前に形式を検査し、失敗は `DevOperationError` で送出する。PIN をログ・例外に含めない。
 */
export class TeamAdminService {
  /**
   * @param session 開発者セッション（開発者PINの保持）
   * @param gateway 開発者操作のゲートウェイ
   * @param publicBaseUrl 公開ページの絶対 URL（共有リンクの基準）
   */
  constructor(
    private readonly session: DevSession,
    private readonly gateway: DevGateway,
    private readonly publicBaseUrl: string,
  ) {}

  /** チームの一覧を取る。 */
  async list(): Promise<readonly DevTeamEntry[]> {
    return unwrap(await this.gateway.listTeams(this.session.pin()));
  }

  /**
   * チームを作る。
   * @param teamId 新しいチームID
   * @param displayName 表示名
   * @param newPin 運営PIN（8〜64文字）
   */
  async create(teamId: string, displayName: string, newPin: string): Promise<void> {
    const id = parseTeamId(teamId);
    const name = parseDisplayName(displayName);
    requirePinFormat(newPin);
    unwrap(await this.gateway.createTeam(this.session.pin(), id, name, newPin));
  }

  /**
   * 表示名を変える。
   * @param teamId 対象のチームID
   * @param displayName 新しい表示名
   */
  async rename(teamId: string, displayName: string): Promise<void> {
    const id = parseTeamId(teamId);
    const name = parseDisplayName(displayName);
    unwrap(await this.gateway.renameTeam(this.session.pin(), id, name));
  }

  /**
   * 運営PINを再設定する（そのチームの全ログインが失効する）。
   * @param teamId 対象のチームID
   * @param newPin 新しい運営PIN（8〜64文字）
   */
  async resetPin(teamId: string, newPin: string): Promise<void> {
    const id = parseTeamId(teamId);
    requirePinFormat(newPin);
    unwrap(await this.gateway.resetOperatorPin(this.session.pin(), id, newPin));
  }

  /**
   * チームを削除する。確認のチームIDが対象と一致しなければ、送信せず `ConfirmMismatch` にする。
   * @param teamId 対象のチームID
   * @param confirmTeamId 利用者が確認として入力したチームID
   */
  async remove(teamId: string, confirmTeamId: string): Promise<void> {
    const id = parseTeamId(teamId);
    if (confirmTeamId !== id.value) {
      throw new DevOperationError('ConfirmMismatch');
    }
    unwrap(await this.gateway.deleteTeam(this.session.pin(), id, confirmTeamId));
  }

  /**
   * チームの公開ページの URL（共有リンク・QR コード用）。
   * @param teamId チームID
   */
  publicUrl(teamId: string): string {
    return ShareLinkBuilder.publicUrl(parseTeamId(teamId), this.publicBaseUrl);
  }
}