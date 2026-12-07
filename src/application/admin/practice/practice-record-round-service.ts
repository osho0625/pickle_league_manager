import type { PracticeApplyResult } from '@/application/admin/practice/practice-record-workspace-model';
import type { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import { RecordPairingContextBuilder } from '@/domain/practice/pairing-context';
import type { PairingPlanner } from '@/domain/practice/pairing-planner';
import type { PracticeError, PracticeResult } from '@/domain/practice/practice-error';

/** 参加者が足りないときの失敗（人数を添える）。 */
function notEnough(participantCount: number): PracticeResult<never> {
  const error: PracticeError = { code: 'NOT_ENOUGH_PARTICIPANTS', params: { participantCount } };
  return { ok: false, error };
}

/**
 * ペア決め（ドメインサービス）と、記録の更新・送信キューをつなぐ。
 * 入力の組み立てと計算は `workspace.apply` の中で、更新直前の記録から行う。
 */
export class PracticeRecordRoundService {
  constructor(
    private readonly workspace: PracticeRecordWorkspace,
    private readonly planner: PairingPlanner,
  ) {}

  /**
   * 次のラウンドを作って保存する（AC-049・053・119）。参加者が4人未満なら `NOT_ENOUGH_PARTICIPANTS`。
   * @param courtCount コート数（1以上の整数）
   */
  createNextRound(courtCount: number): PracticeApplyResult {
    const today = this.workspace.today();
    return this.workspace.apply((record) => {
      const outcome = this.planner.plan(RecordPairingContextBuilder.forNextRound(record, today, courtCount));
      if (!outcome.ok) {
        return notEnough(outcome.failure.participantCount);
      }
      const ids = outcome.plan.matches.map(() => this.workspace.newId());
      const appended = record.appendRound(outcome.plan, today, courtCount, ids);
      if (!appended.ok) {
        return appended;
      }
      const round = appended.value.todayRound(today);
      return round === null ? { ok: false, error: { code: 'NO_ROUND' } } : { ok: true, value: { record: appended.value, operation: { kind: 'saveRound', round } } };
    });
  }

  /**
   * 最新のラウンドを作り直して保存する。そのラウンドの結果は未入力に戻る。ラウンドがなければ `NO_ROUND`。
   * @param courtCount コート数
   */
  redoLatest(courtCount: number): PracticeApplyResult {
    const today = this.workspace.today();
    return this.workspace.apply((record) => {
      const context = RecordPairingContextBuilder.forRedo(record, today, courtCount);
      if (context === null) {
        return { ok: false, error: { code: 'NO_ROUND' } };
      }
      const outcome = this.planner.redo(context);
      if (!outcome.ok) {
        return notEnough(outcome.failure.participantCount);
      }
      const ids = outcome.plan.matches.map(() => this.workspace.newId());
      const replaced = record.replaceLatestRound(outcome.plan, ids);
      if (!replaced.ok) {
        return replaced;
      }
      const round = replaced.value.rounds[replaced.value.rounds.length - 1];
      return round === undefined ? { ok: false, error: { code: 'NO_ROUND' } } : { ok: true, value: { record: replaced.value, operation: { kind: 'saveRound', round } } };
    });
  }
}
