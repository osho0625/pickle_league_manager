import type { Match } from '@/domain/match-table/match';
import { SlotPosition } from '@/domain/match-table/slot-position';
import type { PlayerName } from '@/domain/names/player-name';

/** 走査する枠の位置の順（ペア1の1人目→2人目→ペア2の1人目→2人目）。 */
const POSITIONS: readonly SlotPosition[] = [
  SlotPosition.PAIR1_FIRST,
  SlotPosition.PAIR1_SECOND,
  SlotPosition.PAIR2_FIRST,
  SlotPosition.PAIR2_SECOND,
];

/** ラウンド昇順・コート昇順の比較。 */
function compareMatches(a: Match, b: Match): number {
  return a.round.compareTo(b.round) || a.court.compareTo(b.court);
}

/** 試合表から出場者の一覧（名簿の元）を作るドメインサービス。 */
export class RosterExtractor {
  /**
   * 試合から出場者を、ラウンド・コート・位置の初出の順に重複なく集める。
   * OPEN の枠は含めない。名前は正規化後の値の完全一致で重複を除く。人数の上限は検証しない。
   * @param matches 試合（順不同でよい）
   * @returns 出場者の名前（初出順）
   */
  extract(matches: readonly Match[]): PlayerName[] {
    const unique = new Map<string, PlayerName>();
    for (const match of [...matches].sort(compareMatches)) {
      for (const position of POSITIONS) {
        const name = match.slotAt(position).name();
        if (name !== null && !unique.has(name.key)) {
          unique.set(name.key, name);
        }
      }
    }
    return [...unique.values()];
  }
}
