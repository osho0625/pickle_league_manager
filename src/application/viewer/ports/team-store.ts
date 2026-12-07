import type { TeamId } from '@/domain/team/team-id';

/**
 * 公開ページが最後に開いたチームの端末内保持の契約。実装はインフラ層が持つ。
 * 全メソッドは例外を送出しない。
 */
export interface TeamStore {
  /** 保存済みのチームIDを読む。未保存・保存領域なし・読み取り失敗・形式が不正なときは null。 */
  load(): TeamId | null;
  /** チームIDを保存する。保存できたら true、保存領域が使えないときは false。 */
  save(id: TeamId): boolean;
  /** 保存済みのチームIDを削除する。 */
  clear(): void;
}