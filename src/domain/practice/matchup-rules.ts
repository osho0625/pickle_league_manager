import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import type { MatchupKind } from '@/domain/practice/matchup-kind';

/** 対戦の種類ごとに許可するか（試合全体の設定）。更新は新しいインスタンスを返す。 */
export class MatchupRules {
  private constructor(private readonly allowed: Readonly<Record<MatchupKind, boolean>>) {}

  /** 6通りすべて許可した初期状態（AC-082）。 */
  static allAllowed(): MatchupRules {
    return new MatchupRules(MatchupRules.build(() => true));
  }

  /**
   * 保存された設定から復元する。
   * @param allowed 対戦の種類ごとの許可
   */
  static restore(allowed: Readonly<Record<MatchupKind, boolean>>): MatchupRules {
    return new MatchupRules(MatchupRules.build((kind) => allowed[kind]));
  }

  /** その対戦の種類が許可されているか。 */
  isAllowed(kind: MatchupKind): boolean {
    return this.allowed[kind];
  }

  /**
   * 1つの種類の許可を変えた新しい設定を返す（AC-024）。
   * @param kind 変える対戦の種類
   * @param allowed 許可するか
   */
  with(kind: MatchupKind, allowed: boolean): MatchupRules {
    return new MatchupRules(MatchupRules.build((k) => (k === kind ? allowed : this.allowed[k])));
  }

  /** 保存用に、種類ごとの許可の表を返す（コピー）。 */
  toRecord(): Readonly<Record<MatchupKind, boolean>> {
    return { ...this.allowed };
  }

  private static build(valueOf: (kind: MatchupKind) => boolean): Record<MatchupKind, boolean> {
    return Object.fromEntries(MATCHUP_KINDS.map((kind) => [kind, valueOf(kind)])) as Record<MatchupKind, boolean>;
  }
}