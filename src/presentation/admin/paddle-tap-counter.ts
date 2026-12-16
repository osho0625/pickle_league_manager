/** 開発者ページへの隠しタップの回数。 */
const REQUIRED_TAPS = 10;
/** 最初のタップからこの時間（ミリ秒）以内に回数に達する必要がある。 */
const WINDOW_MS = 5000;
/**
 * パドルのアイコンのタップを数える純粋ロジック。最初のタップから5秒以内の10回目で true。
 * 5秒を超えたら、そのタップを最初として数え直す。成功後は数え直す。
 * 公開ページの `PaddleTapCounter` と同じ振る舞い（ページ間で import しないための複製）。
 */
export class PaddleTapCounter {
  private count = 0;
  private firstAt = 0;
  /**
   * タップを1回数える。
   * @param nowMs 現在時刻（ミリ秒）
   * @returns 10回目に達したら true
   */
  tap(nowMs: number): boolean {
    if (this.count === 0 || nowMs - this.firstAt > WINDOW_MS) {
      this.count = 0;
      this.firstAt = nowMs;
    }
    this.count += 1;
    if (this.count >= REQUIRED_TAPS) {
      this.count = 0;
      return true;
    }
    return false;
  }
}
