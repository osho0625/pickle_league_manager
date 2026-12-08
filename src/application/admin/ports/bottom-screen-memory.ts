/** 記憶の対象のタブ（`DisplayMode` の選べる値と同じ綴り）。 */
export type MemoryTab = 'practice' | 'match';

/** タブごとの下部画面の記憶（端末だけ。チームごと）。全メソッドは例外を送出しない。 */
export interface BottomScreenMemory {
  /** 記憶した画面名を返す。未保存・保存領域なし・壊れた内容は null。 */
  load(teamId: string, tab: MemoryTab): string | null;
  /** 画面名を保存する。保存できなくても何もしない（記憶なしとして動く）。 */
  save(teamId: string, tab: MemoryTab, screen: string): void;
}
