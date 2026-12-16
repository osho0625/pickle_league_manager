import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PaddleTapCounter as AdminPaddleTapCounter } from '@/presentation/admin/paddle-tap-counter';
import { PaddleTapCounter as ViewerPaddleTapCounter } from '@/presentation/viewer/paddle-tap-counter';

// 運営側のパドルは公開側の複製（ページ間で import しないため）。片方だけが変わることを、この試験で検出する。
// 試験は src の import 規則（ESLint の no-restricted-imports は src/** だけ）の対象外。

/** 運営側・公開側の SVG のパス。 */
const ADMIN_SVG = new URL('../../../src/presentation/admin/paddle-icon.svg', import.meta.url);
const VIEWER_SVG = new URL('../../../src/presentation/viewer/paddle-icon.svg', import.meta.url);

/** 同じ入力（タップ時刻の列）の表。期待値は両方の部品が返した結果を比べる。 */
const TAP_TABLES: readonly { readonly name: string; readonly times: readonly number[] }[] = [
  { name: 'nineTaps', times: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  { name: 'tenWithinWindow', times: [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900] },
  { name: 'tenthExactlyFiveSeconds', times: [0, 0, 0, 0, 0, 0, 0, 0, 0, 5000] },
  { name: 'tenthAfterFiveSeconds', times: [0, 0, 0, 0, 0, 0, 0, 0, 0, 5001, 5002, 5003, 5004, 5005, 5006, 5007, 5008, 5009, 5010] },
  { name: 'startsOverAfterSuccess', times: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 100, 101, 102, 103, 104, 105, 106, 107, 108, 200] },
  { name: 'twentyTapsInWindow', times: Array.from({ length: 20 }, (_, i) => i * 50) },
];

describe('運営側と公開側のパドルの同一性', () => {
  it('paddleIconSvg_adminAndViewer_areByteIdentical', () => {
    const admin = readFileSync(ADMIN_SVG);
    const viewer = readFileSync(VIEWER_SVG);
    expect(admin.length).toBeGreaterThan(0);
    expect(admin.equals(viewer)).toBe(true);
  });

  it.each(TAP_TABLES)('paddleTapCounter_$name_adminAndViewerReturnSameResults', ({ times }) => {
    const admin = new AdminPaddleTapCounter();
    const viewer = new ViewerPaddleTapCounter();
    const adminResults = times.map((t) => admin.tap(t));
    const viewerResults = times.map((t) => viewer.tap(t));
    expect(adminResults).toEqual(viewerResults);
  });

  it('paddleTapCounter_tenthTap_bothReturnTrueExactlyOnceInTenWithinWindow', () => {
    const admin = new AdminPaddleTapCounter();
    const viewer = new ViewerPaddleTapCounter();
    const times = TAP_TABLES[1]!.times;
    expect(times.filter((t) => admin.tap(t))).toHaveLength(1);
    expect(times.filter((t) => viewer.tap(t))).toHaveLength(1);
  });
});
