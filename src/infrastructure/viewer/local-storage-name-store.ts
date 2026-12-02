import type { ParticipantNameStore } from '@/application/viewer/ports/participant-name-store';
import { PlayerName } from '@/domain/names/player-name';
import type { Logger } from '@/shared/logger';

/** localStorage のキー。版数付きにして、形式を変えるときに旧値を無視できるようにする。 */
export const SELECTED_NAME_STORAGE_KEY = 'pickle.viewer.selectedName.v1';

/** 例外から、個人名を含まない理由の種別（`QuotaExceededError` など）を取り出す。 */
function describeReason(cause: unknown): string {
  return cause instanceof Error ? cause.name : 'Unknown';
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
   * @returns 未保存・保存領域なし・読み取り失敗・保存値が名前として不正（空・長すぎ・禁止文字）のとき null
   */
  load(): PlayerName | null {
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
    const parsed = PlayerName.parse(stored);
    if (!parsed.ok) {
      this.logger.warning('保存されていた選択名が不正なため、未選択として扱います');
      return null;
    }
    return parsed.value;
  }

  /**
   * 選択名を保存する。
   * @param name 保存する名前
   * @returns 保存できたら true。保存領域なし・容量超過・保存無効のとき false
   */
  save(name: PlayerName): boolean {
    if (this.storage === null) {
      return false;
    }
    try {
      this.storage.setItem(SELECTED_NAME_STORAGE_KEY, name.value);
      return true;
    } catch (cause) {
      this.logger.warning(`選択名の保存に失敗しました（${describeReason(cause)}）`);
      return false;
    }
  }
}
