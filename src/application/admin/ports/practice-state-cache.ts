/**
 * 練習の状態（practice_get_state の戻り）の、端末内の直近の写し。通信できないまま開き直したときの土台にする（AC-040）。
 * 全メソッドは例外を送出しない。
 */
export interface PracticeStateCache {
  /** 保存済みの写しを読む。未保存・壊れた内容は null。 */
  load(teamId: string): Readonly<Record<string, unknown>> | null;
  /** 写しを保存する。保存できなくても何もしない。 */
  save(teamId: string, envelope: Readonly<Record<string, unknown>>): void;
  /** 写しを消す（ログアウト時。共有端末に名簿の名前・成績を残さない）。消せなくても何もしない。 */
  clear(teamId: string): void;
}

/** 読み取り口が写しを使うための結び付き。`teamId` はログイン中のチーム（未ログインは null）。 */
export interface PracticeStateCacheBinding {
  readonly store: PracticeStateCache;
  readonly teamId: () => string | null;
}
