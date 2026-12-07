import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { PlayerStanding } from '@/domain/practice/practice-standings';
import type { PracticeRecord } from '@/domain/practice/practice-record';

/** サーバーの練習の状態（名簿・設定・今日のラウンド）と全期間の成績。 */
export interface PracticeState {
  readonly record: PracticeRecord;
  readonly standings: readonly PlayerStanding[];
  /** true のとき、サーバーではなく端末に残した直近の写し（通信できなかった）。初回表示の土台にだけ使い、更新には採用しない。 */
  readonly fromCache?: true;
}

/** 運営の練習の状態の読み取り（R5 practice_get_state）。失敗は GatewayResult の失敗で返す（AuthorizedCommandExecutor.run が AdminOperationError にする）。 */
export interface PracticeStateReader {
  read(token: AdminToken): Promise<GatewayResult<PracticeState>>;
}
