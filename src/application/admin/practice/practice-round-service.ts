import type { PracticeOpResult } from '@/application/admin/practice/practice-workspace-model';
import type { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import { PairingContextBuilder } from '@/domain/practice/pairing-context';
import type { PairingPlanner } from '@/domain/practice/pairing-planner';
import type { PracticeError, PracticeResult } from '@/domain/practice/practice-error';
import type { PracticeSession } from '@/domain/practice/practice-session';

/** 参加者が足りないときの失敗（人数を添える）。 */
function notEnough(participantCount: number): PracticeResult<never> {
  const error: PracticeError = { code: 'NOT_ENOUGH_PARTICIPANTS', params: { participantCount } };
  return { ok: false, error };
}

/**
 * ペア決め（ドメインサービス）と、練習会の更新・保存をつなぐ。
 * `PracticeSession` が `PairingPlanner` を import しない構成を保つため、組み合わせの計算はここで呼ぶ。
 * 入力の組み立てと計算は `workspace.update` の中で行い、更新の直前の練習会から作る（古い練習会で計算しない）。
 */
export class PracticeRoundService {
  constructor(
    private readonly workspace: PracticeWorkspace,
    private readonly planner: PairingPlanner,
  ) {}

  /**
   * 次のラウンド（最初なら「試合を始める」）を作って保存する（AC-012・015）。
   * 参加者が4人未満なら、ラウンドを作らず `NOT_ENOUGH_PARTICIPANTS` を返す（AC-078）。
   */
  createNextRound(): PracticeOpResult {
    return this.workspace.update((session: PracticeSession) => {
      const outcome = this.planner.plan(PairingContextBuilder.forNextRound(session));
      return outcome.ok ? session.appendRound(outcome.plan) : notEnough(outcome.failure.participantCount);
    });
  }

  /**
   * 最新のラウンドを作り直して保存する（AC-036・092）。そのラウンドの点数は未入力に戻る。ラウンドがなければ `NO_ROUND`。
   */
  redoLatest(): PracticeOpResult {
    return this.workspace.update((session: PracticeSession) => {
      const context = PairingContextBuilder.forRedo(session);
      if (context === null) {
        return { ok: false, error: { code: 'NO_ROUND' } };
      }
      const outcome = this.planner.redo(context);
      return outcome.ok ? session.replaceLatestRound(outcome.plan) : notEnough(outcome.failure.participantCount);
    });
  }
}
