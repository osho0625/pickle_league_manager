import type { PlayerStanding } from '@/domain/practice/practice-standings';
import type { PracticeRecord } from '@/domain/practice/practice-record';

/** 画面に渡す読み取り専用モデル: 今日の記録と、サーバー集計の全期間の成績。 */
export interface PracticeProgress {
  readonly record: PracticeRecord;
  /** 全期間の成績（サーバー集計）。まだ取得できていなければ手元（今日）の集計。 */
  readonly standings: readonly PlayerStanding[];
  /** standings がサーバー集計か（false は手元の今日の分だけ）。 */
  readonly fromServer: boolean;
}

/**
 * 進捗を作る。
 * @param record 今日の記録
 * @param serverStandings サーバーの全期間の成績（未取得は null）
 */
export function buildProgress(record: PracticeRecord, serverStandings: readonly PlayerStanding[] | null): PracticeProgress {
  return serverStandings === null
    ? { record, standings: record.standings(), fromServer: false }
    : { record, standings: serverStandings, fromServer: true };
}
