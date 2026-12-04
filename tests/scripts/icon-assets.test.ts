import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_MAX_BYTES, ICON_TOTAL_MAX_BYTES } from '../../scripts/lib/dist-check.mjs';
import {
  BALL_DIAMETER_RATIO,
  ICON_COLORS,
  ICON_KINDS,
  ICON_SIZES,
  iconFileName,
  type IconKind,
  type IconSize,
} from '../../scripts/lib/icon-design.mjs';
import { decodePng, type DecodedPng } from '../support/png-decoder';

// コミット済みの public/icons/*.png（生成物）と、HTML のアイコンの参照を検査する。Chrome・フォントには依存しない。
const ROOT = resolve(import.meta.dirname, '..', '..');
const TOLERANCE = 3;
/** 地色との差（RGB の差の合計）がこの値を超える画素を「絵の画素」とみなす。 */
const ART_DIFFERENCE = 120;
const MIN_GLYPH_HEIGHT_RATIO = 0.55;
const MIN_BALL_WIDTH_RATIO = BALL_DIAMETER_RATIO - 0.12;

const ALL_ICONS = ICON_KINDS.flatMap((kind) => ICON_SIZES.map((size) => [kind, size] as const));

function iconPath(kind: IconKind, size: IconSize): string {
  return resolve(ROOT, 'public', 'icons', iconFileName(kind, size));
}

function rgbOf(hex: string): [number, number, number] {
  return [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as [number, number, number];
}

function pixelAt(png: DecodedPng, x: number, y: number): [number, number, number] {
  const offset = (y * png.width + x) * png.channels;
  return [png.data[offset] ?? 0, png.data[offset + 1] ?? 0, png.data[offset + 2] ?? 0];
}

function isNear(actual: readonly number[], expected: readonly number[], tolerance = TOLERANCE): boolean {
  return actual.every((value, index) => Math.abs(value - (expected[index] ?? 0)) <= tolerance);
}

function differenceFrom(pixel: readonly number[], color: readonly number[]): number {
  return pixel.reduce((sum, value, index) => sum + Math.abs(value - (color[index] ?? 0)), 0);
}

/** 地色と違う画素の外接の矩形。無ければ null。 */
function artBounds(png: DecodedPng, ground: readonly number[]): { width: number; height: number } | null {
  let [minX, minY, maxX, maxY] = [png.width, png.height, -1, -1];
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      if (differenceFrom(pixelAt(png, x, y), ground) > ART_DIFFERENCE) {
        [minX, minY, maxX, maxY] = [Math.min(minX, x), Math.min(minY, y), Math.max(maxX, x), Math.max(maxY, y)];
      }
    }
  }
  return maxX < 0 ? null : { width: maxX - minX + 1, height: maxY - minY + 1 };
}

function countNear(png: DecodedPng, color: readonly number[], tolerance: number): number {
  let count = 0;
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      if (isNear(pixelAt(png, x, y), color, tolerance)) count += 1;
    }
  }
  return count;
}

const decode = (kind: IconKind, size: IconSize): DecodedPng => decodePng(new Uint8Array(readFileSync(iconPath(kind, size))));

describe('public/icons の画像', () => {
  it.each(ALL_ICONS)('%s-%s_always_hasFileNameSizeAndGroundColor', (kind, size) => {
    const png = decode(kind, size);
    expect([png.width, png.height]).toEqual([size, size]);
    expect(isNear(pixelAt(png, 0, 0), rgbOf(ICON_COLORS[kind].ground))).toBe(true);
    expect(isNear(pixelAt(png, size - 1, size - 1), rgbOf(ICON_COLORS[kind].ground))).toBe(true);
  });

  it.each(ICON_SIZES)('admin-%s_always_hasGlyphAtLeast55PercentOfSideInWhite', (size) => {
    const png = decode('admin', size);
    const bounds = artBounds(png, rgbOf(ICON_COLORS.admin.ground));
    expect(bounds).not.toBeNull();
    expect(bounds!.height).toBeGreaterThanOrEqual(Math.floor(size * MIN_GLYPH_HEIGHT_RATIO));
    expect(bounds!.width).toBeLessThanOrEqual(size);
    expect(countNear(png, rgbOf(ICON_COLORS.admin.glyph), 12)).toBeGreaterThan(size);
  });

  it.each(ICON_SIZES)('viewer-%s_always_hasBallWideEnoughWithHoleAtCenter', (size) => {
    const png = decode('viewer', size);
    const bounds = artBounds(png, rgbOf(ICON_COLORS.viewer.ground));
    expect(bounds).not.toBeNull();
    expect(bounds!.width).toBeGreaterThanOrEqual(Math.floor(size * MIN_BALL_WIDTH_RATIO));
    expect(bounds!.height).toBeGreaterThanOrEqual(Math.floor(size * MIN_BALL_WIDTH_RATIO));
    const center = Math.floor(size / 2);
    expect(isNear(pixelAt(png, center, center), rgbOf(ICON_COLORS.viewer.ground), 12)).toBe(true);
    expect(countNear(png, rgbOf(ICON_COLORS.viewer.ball), 12)).toBeGreaterThan(size * 3);
  });

  it('grounds_always_differBetweenAdminAndViewer', () => {
    const admin = pixelAt(decode('admin', 180), 0, 0);
    const viewer = pixelAt(decode('viewer', 180), 0, 0);
    expect(differenceFrom(admin, viewer)).toBeGreaterThan(60);
  });

  it('files_always_areWithinSizeLimits', () => {
    const sizes = ALL_ICONS.map(([kind, size]) => statSync(iconPath(kind, size)).size);
    for (const bytes of sizes) expect(bytes).toBeLessThanOrEqual(ICON_MAX_BYTES);
    expect(sizes.reduce((sum, bytes) => sum + bytes, 0)).toBeLessThanOrEqual(ICON_TOTAL_MAX_BYTES);
  });
});

describe('HTML のアイコンの参照', () => {
  const pages: readonly (readonly [string, IconKind])[] = [
    ['index.html', 'viewer'],
    ['admin/index.html', 'admin'],
  ];

  it.each(pages)('%s_always_linksTabAndHomeScreenIcons', (file, kind) => {
    const html = readFileSync(resolve(ROOT, file), 'utf8');
    expect(html).toContain(`<link rel="icon" type="image/png" sizes="32x32" href="/icons/${kind}-32.png" />`);
    expect(html).toContain(`<link rel="icon" type="image/png" sizes="192x192" href="/icons/${kind}-192.png" />`);
    expect(html).toContain(`<link rel="apple-touch-icon" sizes="180x180" href="/icons/${kind}-180.png" />`);
  });

  it.each(pages)('%s_always_referencesOnlyExistingIconFiles', (file) => {
    const html = readFileSync(resolve(ROOT, file), 'utf8');
    const hrefs = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map((match) => match[1]!);
    expect(hrefs).toHaveLength(3);
    for (const href of hrefs) expect(statSync(resolve(ROOT, 'public', href.replace(/^\//, ''))).isFile()).toBe(true);
  });
});
