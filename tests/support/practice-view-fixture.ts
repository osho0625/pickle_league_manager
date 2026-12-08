import type { PracticeView } from '@/domain/ports/practice-view-reader';
import { MatchResult } from '@/domain/practice/match-result';
import { PlayDate } from '@/domain/practice/play-date';

function scored(a: number, b: number): MatchResult {
  const result = MatchResult.scored(a, b);
  if (!result.ok) {
    throw new Error('試験データの点数が範囲外です');
  }
  return result.value;
}

/** 試験用の練習の公開データ。名簿は5名（「花子」は今日不参加）。コート1は結果あり、コート2は結果なし。休みは「一郎」。 */
export function samplePracticeView(overrides: Partial<PracticeView> = {}): PracticeView {
  const round = {
    roundNumber: 2,
    courtCount: 2,
    restNames: ['一郎'],
    matches: [
      { court: 1, names: ['太郎', '次郎', '三郎', '四郎'] as const, result: scored(11, 9) },
      { court: 2, names: ['五郎', '六郎', '七郎', '八郎'] as const, result: MatchResult.none() },
    ],
  };
  return {
    today: PlayDate.of('2026-12-07'),
    members: [
      { name: '太郎', gender: 'MALE', participating: true },
      { name: '次郎', gender: 'MALE', participating: true },
      { name: '三郎', gender: 'MALE', participating: true },
      { name: '一郎', gender: 'MALE', participating: true },
      { name: '花子', gender: 'FEMALE', participating: false },
    ],
    currentRound: round,
    todayRounds: [round],
    standings: [
      { name: '太郎', wins: 2, losses: 1, draws: 1, pointsFor: 40, pointsAgainst: 35, pointDiff: 5 },
      { name: '次郎', wins: 1, losses: 2, draws: 0, pointsFor: 30, pointsAgainst: 36, pointDiff: -6 },
    ],
    ...overrides,
  };
}