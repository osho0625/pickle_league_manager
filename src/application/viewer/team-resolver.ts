import type { TeamStore } from '@/application/viewer/ports/team-store';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type { TeamReader, TeamSummary } from '@/domain/ports/team-reader';
import { TeamId } from '@/domain/team/team-id';
import type { Logger } from '@/shared/logger';
/** チームを決めた結果。 */
export type TeamResolution =
  | { readonly kind: 'Resolved'; readonly team: TeamSummary }
  /** URL にも記憶にもチームがない。 */
  | { readonly kind: 'NotSpecified' }
  /** 指定（URL）または記憶のチームが見つからない（形式が不正なものを含む）。 */
  | { readonly kind: 'NotFound'; readonly source: 'url' | 'memory' }
  | { readonly kind: 'CommunicationError' };
/**
 * 公開ページが開くチームを決める。順序: URL の `?team=` → 端末の記憶 → 指定なし。
 * `TeamId.tryCreate` を通った値だけを `TeamReader`・記憶・（呼び出し元の）Realtime・URL に渡す（未検証の文字列を連結しない）。
 */
export class TeamResolver {
  /**
   * @param reader チームの公開情報の読み取り
   * @param store チームの記憶
   * @param selection 参加者の選択名（チームが変わったら外す）
   * @param logger ロガー（チームIDは出さない）
   */
  constructor(
    private readonly reader: TeamReader,
    private readonly store: TeamStore,
    private readonly logger: Logger,
  ) {}
  /**
   * チームを決める。
   * @param urlTeam URL の `team` パラメーターの値（なければ null）
   */
  async resolve(urlTeam: string | null): Promise<TeamResolution> {
    if (urlTeam !== null && urlTeam !== '') {
      const id = TeamId.tryCreate(urlTeam);
      if (id === null) {
        return { kind: 'NotFound', source: 'url' };
      }
      return this.lookup(id, 'url');
    }
    const remembered = this.store.load();
    if (remembered === null) {
      return { kind: 'NotSpecified' };
    }
    return this.lookup(remembered, 'memory');
  }
  private async lookup(id: TeamId, source: 'url' | 'memory'): Promise<TeamResolution> {
    let team: TeamSummary | null;
    try {
      team = await this.reader.find(id);
    } catch (error) {
      if (error instanceof DataAccessError) {
        this.logger.warning(`チームの確認に失敗しました（${error.kind}）`);
        return { kind: 'CommunicationError' };
      }
      throw error;
    }
    if (team === null) {
      if (source === 'memory') {
        this.store.clear();
      }
      return { kind: 'NotFound', source };
    }
    this.store.save(team.id);
    return { kind: 'Resolved', team };
  }
}
