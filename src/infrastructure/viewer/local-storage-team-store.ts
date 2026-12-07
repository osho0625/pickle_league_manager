import type { TeamStore } from '@/application/viewer/ports/team-store';
import { TeamId } from '@/domain/team/team-id';
import type { Logger } from '@/shared/logger';
/** localStorage のキー。値は文字列のチームID。 */
export const TEAM_STORAGE_KEY = 'pickle.viewer.team.v1';
/** 例外から、理由の種別だけを取り出す。 */
function describeReason(cause: unknown): string {
  return cause instanceof Error ? cause.name : 'Unknown';
}
/** `TeamStore` の localStorage 実装。保存領域が使えなくても例外を出さない。 */
export class LocalStorageTeamStore implements TeamStore {
  /**
   * @param storage `window.localStorage`。取得時に例外が出る環境では呼び出し側が null を渡す
   * @param logger ロガー
   */
  constructor(
    private readonly storage: Storage | null,
    private readonly logger: Logger,
  ) {}
  /** 保存済みのチームIDを読む。未保存・保存領域なし・形式が不正なときは null（不正な値は削除する）。 */
  load(): TeamId | null {
    if (this.storage === null) {
      return null;
    }
    let stored: string | null;
    try {
      stored = this.storage.getItem(TEAM_STORAGE_KEY);
    } catch (cause) {
      this.logger.warning(`チームの記憶の読み取りに失敗しました（${describeReason(cause)}）`);
      return null;
    }
    if (stored === null) {
      return null;
    }
    const id = TeamId.tryCreate(stored);
    if (id === null) {
      this.clear();
    }
    return id;
  }
  /** チームIDを保存する。保存できたら true。 */
  save(id: TeamId): boolean {
    if (this.storage === null) {
      return false;
    }
    try {
      this.storage.setItem(TEAM_STORAGE_KEY, id.value);
      return true;
    } catch (cause) {
      this.logger.warning(`チームの記憶の保存に失敗しました（${describeReason(cause)}）`);
      return false;
    }
  }
  /** 保存済みのチームIDを削除する。 */
  clear(): void {
    if (this.storage === null) {
      return;
    }
    try {
      this.storage.removeItem(TEAM_STORAGE_KEY);
    } catch (cause) {
      this.logger.warning(`チームの記憶の削除に失敗しました（${describeReason(cause)}）`);
    }
  }
}
