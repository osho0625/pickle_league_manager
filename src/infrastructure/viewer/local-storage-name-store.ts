import type { ParticipantNameStore } from '@/application/viewer/ports/participant-name-store';
import { PlayerName } from '@/domain/names/player-name';
import type { TeamId } from '@/domain/team/team-id';
import type { Logger } from '@/shared/logger';
/** localStorage のキー。版数付きにして、形式を変えるときに旧値を無視できるようにする。値は `{teamId, name}` の JSON。 */
export const SELECTED_NAME_STORAGE_KEY = 'pickle.viewer.selectedName.v2';
/** 旧形式（名前だけ。チームの区別なし）のキー。起動時に `LegacyStorageCleaner` が削除する。 */
export const LEGACY_SELECTED_NAME_STORAGE_KEY = 'pickle.viewer.selectedName.v1';
/** 例外から、個人名を含まない理由の種別（`QuotaExceededError` など）を取り出す。 */
function describeReason(cause: unknown): string {
  return cause instanceof Error ? cause.name : 'Unknown';
}
/** 保存値を `{teamId, name}` として読む。形が違えば null。 */
function parseStored(stored: string): { teamId: string; name: string } | null {
  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  return typeof record['teamId'] === 'string' && typeof record['name'] === 'string'
    ? { teamId: record['teamId'], name: record['name'] }
    : null;
}
/**
 * `ParticipantNameStore` の localStorage 実装（UR-004: 選択名は端末内のみに保存し、サーバーへは書かない）。
 * 保存領域が使えない環境（プライベートモード・保存無効・容量超過）でも例外を出さず、未選択として振る舞う。
 */
export class LocalStorageNameStore implements ParticipantNameStore {
  /**
   * @param storage `window.localStorage`。取得時に例外が出る環境では呼び出し側が null を渡す
   * @param logger ロガー。ログには名前を出さず、理由の種別だけを出す
   */
  constructor(
    private readonly storage: Storage | null,
    private readonly logger: Logger,
  ) {}
  /**
   * 保存済みの選択名を読む。
   * @param teamId 現在のチーム
   * @returns 未保存・保存領域なし・読み取り失敗・保存値が不正（形・名前）・別チームの保存のとき null
   */
  load(teamId: TeamId): PlayerName | null {
    if (this.storage === null) {
      return null;
    }
    let stored: string | null;
    try {
      stored = this.storage.getItem(SELECTED_NAME_STORAGE_KEY);
    } catch (cause) {
      this.logger.warning(`選択名の読み取りに失敗しました（${describeReason(cause)}）`);
      return null;
    }
    if (stored === null) {
      return null;
    }
    const parsedStored = parseStored(stored);
    if (parsedStored === null) {
      this.logger.warning('保存されていた選択名が不正なため、未選択として扱います');
      return null;
    }
    if (parsedStored.teamId !== teamId.value) {
      return null;
    }
    const parsed = PlayerName.parse(parsedStored.name);
    if (!parsed.ok) {
      this.logger.warning('保存されていた選択名が不正なため、未選択として扱います');
      return null;
    }
    return parsed.value;
  }
  /**
   * 選択名を保存する。
   * @param teamId 現在のチーム
   * @param name 保存する名前
   * @returns 保存できたら true。保存領域なし・容量超過・保存無効のとき false
   */
  save(teamId: TeamId, name: PlayerName): boolean {
    if (this.storage === null) {
      return false;
    }
    try {
      this.storage.setItem(SELECTED_NAME_STORAGE_KEY, JSON.stringify({ teamId: teamId.value, name: name.value }));
      return true;
    } catch (cause) {
      this.logger.warning(`選択名の保存に失敗しました（${describeReason(cause)}）`);
      return false;
    }
  }
  /** 保存済みの選択名を削除する。失敗しても例外を出さない。 */
  clear(): void {
    if (this.storage === null) {
      return;
    }
    try {
      this.storage.removeItem(SELECTED_NAME_STORAGE_KEY);
    } catch (cause) {
      this.logger.warning(`選択名の削除に失敗しました（${describeReason(cause)}）`);
    }
  }
}
