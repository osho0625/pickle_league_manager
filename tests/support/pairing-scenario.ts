import type { MatchupKind } from '@/domain/practice/matchup-kind';
import type { MemberId } from '@/domain/practice/member-id';
import type { PairingContext } from '@/domain/practice/pairing-context';
import { RecordPairingContextBuilder } from '@/domain/practice/pairing-context';
import type { PracticeResult } from '@/domain/practice/practice-error';
import type { PracticeRecord } from '@/domain/practice/practice-record';
import type { PracticeRound } from '@/domain/practice/practice-round';
import type { RoundPlan } from '@/domain/practice/round-plan';
import { BUILDER_COURT_COUNT, BUILDER_TODAY, buildRecord, matchIdOf } from './practice-builders';
import type { BuildRecordOptions } from './practice-builders';
/**
 * 試験用: ペア決めの試験で使う「練習の記録＋今日＋コート数」の組。更新は新しいインスタンスを返す。
 * ペア決めの入力は `RecordPairingContextBuilder` で作る（実クラスのみ）。
 */
export class PairingScenario {
  private constructor(
    readonly record: PracticeRecord,
    readonly courtCount: number,
    private readonly nextMatchNumber: number,
  ) {}
  /** 人数などを指定して作る（`buildRecord` と同じ指定）。 */
  static of(options: BuildRecordOptions = {}): PairingScenario {
    const record = buildRecord(options);
    return new PairingScenario(record, options.courtCount ?? BUILDER_COURT_COUNT, 1000);
  }
  get roster(): PracticeRecord['roster'] {
    return this.record.roster;
  }
  get rounds(): readonly PracticeRound[] {
    return this.record.rounds;
  }
  /** 次のラウンドのペア決めの入力。 */
  nextContext(): PairingContext {
    return RecordPairingContextBuilder.forNextRound(this.record, BUILDER_TODAY, this.courtCount);
  }
  /** 最新ラウンドの作り直しの入力。ラウンドがなければ null。 */
  redoContext(): PairingContext | null {
    return RecordPairingContextBuilder.forRedo(this.record, BUILDER_TODAY, this.courtCount);
  }
  /** 計画をラウンドとして追加する。 */
  appendRound(plan: RoundPlan): PracticeResult<PairingScenario> {
    const ids = plan.matches.map((_, i) => matchIdOf(this.nextMatchNumber + i));
    const result = this.record.appendRound(plan, BUILDER_TODAY, this.courtCount, ids);
    return result.ok ? { ok: true, value: new PairingScenario(result.value, this.courtCount, this.nextMatchNumber + ids.length) } : result;
  }
  /** 参加をやめる。 */
  removeParticipant(id: MemberId): PracticeResult<PairingScenario> {
    return this.mapRecord(this.record.setParticipation(id, false));
  }
  /** 参加に戻す。 */
  addParticipant(id: MemberId): PracticeResult<PairingScenario> {
    return this.mapRecord(this.record.setParticipation(id, true));
  }
  withMatchupAllowed(kind: MatchupKind, allowed: boolean): PairingScenario {
    return new PairingScenario(this.record.setMatchup(kind, allowed), this.courtCount, this.nextMatchNumber);
  }
  /** 2人を固定ペアにする（設定は相互に反映される）。 */
  withFixedPartner(a: MemberId, b: MemberId): PracticeResult<PairingScenario> {
    return this.mapRecord(this.record.setMemberSetting(a, { ...this.record.settings.get(a), fixedPartner: b }));
  }
  private mapRecord(result: PracticeResult<PracticeRecord>): PracticeResult<PairingScenario> {
    return result.ok ? { ok: true, value: new PairingScenario(result.value, this.courtCount, this.nextMatchNumber) } : result;
  }
}
