import type { ScoredMatchRecord } from '@/domain/practice/scored-match-record';

/** 1人分の成績。 */
export interface PlayerStanding {
  readonly name: string;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
  readonly pointDiff: number;
}

/** 集計の途中の値。 */
interface Tally {
  wins: number;
  losses: number;
  draws: number;
  pointsFor: number;
  pointsAgainst: number;
}

/** コードポイントの順で名前を比べる（日本語の読み順ではない。AC-097）。 */
function compareByCodePoint(a: string, b: string): number {
  const left = Array.from(a);
  const right = Array.from(b);
  const length = Math.min(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i]?.codePointAt(0) ?? 0) - (right[i]?.codePointAt(0) ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return left.length - right.length;
}

/** 練習会の人ごとの成績（純粋な集計）。運営の1件分と閲覧の通算（複数件の合算）が同じ実装を使う。 */
export class PracticeStandings {
  private constructor(readonly rows: readonly PlayerStanding[]) {}

  /**
   * 点数入りの試合の記録から人ごとの成績を作る。
   * ペアAの2人は得点＝`scoreA`・失点＝`scoreB`、ペアBの2人は逆。同点は2人とも引き分けに数え、得点・失点は加える（AC-096）。
   * 名前は完全一致で合算する（AC-063）。並びは勝数の多い順 → 得失点差の大きい順 → 名前のコードポイント順。
   * @param records 点数が両方入った試合の記録（複数の練習会を合わせてよい）
   * @returns 成績
   */
  static of(records: readonly ScoredMatchRecord[]): PracticeStandings {
    const tallies = new Map<string, Tally>();
    for (const record of records) {
      const [a1, a2, b1, b2] = record.names;
      PracticeStandings.add(tallies, [a1, a2], record.scoreA, record.scoreB);
      PracticeStandings.add(tallies, [b1, b2], record.scoreB, record.scoreA);
    }
    const rows = [...tallies.entries()].map(
      ([name, tally]): PlayerStanding => ({ name, ...tally, pointDiff: tally.pointsFor - tally.pointsAgainst }),
    );
    rows.sort((x, y) => y.wins - x.wins || y.pointDiff - x.pointDiff || compareByCodePoint(x.name, y.name));
    return new PracticeStandings(rows);
  }

  /** 1ペアの2人に、得点・失点と勝敗を加える。 */
  private static add(tallies: Map<string, Tally>, pair: readonly [string, string], scored: number, conceded: number): void {
    for (const name of pair) {
      const tally = tallies.get(name) ?? { wins: 0, losses: 0, draws: 0, pointsFor: 0, pointsAgainst: 0 };
      tally.pointsFor += scored;
      tally.pointsAgainst += conceded;
      if (scored > conceded) {
        tally.wins += 1;
      } else if (scored < conceded) {
        tally.losses += 1;
      } else {
        tally.draws += 1;
      }
      tallies.set(name, tally);
    }
  }
}