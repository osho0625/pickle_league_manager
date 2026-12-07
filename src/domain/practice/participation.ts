/** 練習の参加状態。既定は不参加。 */
export type Participation = 'Participating' | 'NotParticipating';

/** 参加状態の値と変換。 */
export const Participation = {
  /** 既定の参加状態（不参加）。 */
  default(): Participation {
    return 'NotParticipating';
  },

  /**
   * 真偽値から参加状態を作る。
   * @param participating 参加するなら true
   */
  fromBoolean(participating: boolean): Participation {
    return participating ? 'Participating' : 'NotParticipating';
  },

  /**
   * 参加しているか。
   * @param value 参加状態
   */
  isParticipating(value: Participation): boolean {
    return value === 'Participating';
  },

  /**
   * 参加状態を反転する。
   * @param value 参加状態
   */
  toggle(value: Participation): Participation {
    return value === 'Participating' ? 'NotParticipating' : 'Participating';
  },
} as const;
