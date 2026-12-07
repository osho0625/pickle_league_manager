import type { ParticipantSelection } from '@/application/viewer/participant-selection';
import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import type { PlayerName } from '@/domain/names/player-name';
import type { PracticeView } from '@/domain/ports/practice-view-reader';

/**
 * 練習モードの表示データを作る純粋な変換。取得・ポーリングは `ViewerSyncService` が行う。
 * 名前候補は名簿の全員（不参加の人も含む。AC-139）。
 */
export class PracticeViewerService {
  /**
   * 取得済みの `PracticeView` と選択名から表示データを作る。
   * @param view 練習の公開データ
   * @param selected 選択中の名前（未選択は null。名簿にいない名前は未選択として扱う）
   */
  build(view: PracticeView, selected: PlayerName | null): PracticeViewerModel {
    const found = selected === null ? undefined : view.members.find((member) => member.name === selected.value);
    const current = found === undefined ? null : selected;
    return {
      today: view.today,
      currentRound: view.currentRound,
      todayRounds: view.todayRounds,
      members: view.members.map((member) => ({ ...member, isSelected: current !== null && member.name === current.value })),
      standings: view.standings,
      selected: current,
      selectedStatus: found === undefined ? 'None' : found.participating ? 'Participating' : 'NotParticipating',
    };
  }

  /**
   * 交流戦から練習へ切り替えたとき、選んでいた名前が練習の名簿にいなければ選択を外す（保存済みの名前も消す）。
   * @returns 選択を外したら true
   */
  reconcileSelection(view: PracticeView, selection: ParticipantSelection): boolean {
    const selected = selection.current();
    if (selected === null || view.members.some((member) => member.name === selected.value)) {
      return false;
    }
    selection.clear();
    return true;
  }
}
