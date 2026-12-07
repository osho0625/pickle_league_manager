/** ドラムロールの純粋ロジック（DOM を知らない）。値は 0〜30 の整数。端を越えても回らない。 */
export class DrumRollModel {
  static readonly MIN = 0;
  static readonly MAX = 30;
  static readonly STEP_LARGE = 5;
  /** 1 行の高さ（px）。 */
  static readonly ITEM_HEIGHT = 48;
  /** 慣性の距離の近似に使う時間（ミリ秒）。 */
  private static readonly INERTIA_MS = 180;

  /** 0〜30 の整数に丸める。NaN は 0。 */
  static clamp(value: number): number {
    if (Number.isNaN(value)) {
      return DrumRollModel.MIN;
    }
    return Math.min(DrumRollModel.MAX, Math.max(DrumRollModel.MIN, Math.round(value)));
  }

  /** スクロール位置（px）に対応する値。 */
  static fromOffset(offsetPx: number, itemHeight: number): number {
    return DrumRollModel.clamp(offsetPx / itemHeight);
  }

  /** 値のスナップ位置（px）。 */
  static snapOffset(value: number, itemHeight: number): number {
    return DrumRollModel.clamp(value) * itemHeight;
  }

  /** 値を steps だけ動かす（範囲内に丸める）。 */
  static stepBy(value: number, steps: number): number {
    return DrumRollModel.clamp(value + steps);
  }

  /** 慣性の終点の値（速度 × 180ms の線形近似）。 */
  static settle(offsetPx: number, velocityPxPerMs: number, itemHeight: number): number {
    return DrumRollModel.fromOffset(offsetPx + velocityPxPerMs * DrumRollModel.INERTIA_MS, itemHeight);
  }

  /** キーに対応する新しい値。対応しないキー（数字キーを含む）は null。 */
  static keyToValue(key: string, value: number): number | null {
    switch (key) {
      case 'ArrowUp':
        return DrumRollModel.stepBy(value, 1);
      case 'ArrowDown':
        return DrumRollModel.stepBy(value, -1);
      case 'PageUp':
        return DrumRollModel.stepBy(value, DrumRollModel.STEP_LARGE);
      case 'PageDown':
        return DrumRollModel.stepBy(value, -DrumRollModel.STEP_LARGE);
      case 'Home':
        return DrumRollModel.MIN;
      case 'End':
        return DrumRollModel.MAX;
      default:
        return null;
    }
  }
}
