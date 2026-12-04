import { describe, expect, it } from 'vitest';
import { ICON_MAX_BYTES } from '../../scripts/lib/dist-check.mjs';
import {
  ALLOWED_GLYPH_FONTS,
  BALL_DIAMETER_RATIO,
  buildIconHtml,
  contrastRatio,
  GLYPH_FONT_FAMILIES,
  GLYPH_SCALE,
  GLYPH_TEXT,
  HOLE_LAYOUT,
  ICON_COLORS,
  ICON_KINDS,
  ICON_SIZES,
  iconFileName,
  type IconKind,
  type IconSize,
} from '../../scripts/lib/icon-design.mjs';

const ALL_ICONS: readonly (readonly [IconKind, IconSize])[] = ICON_KINDS.flatMap((kind) => ICON_SIZES.map((size) => [kind, size] as const));

describe('定義', () => {
  it('ICON_KINDS・ICON_SIZES_always_matchDesign', () => {
    expect([...ICON_KINDS]).toEqual(['admin', 'viewer']);
    expect([...ICON_SIZES]).toEqual([32, 180, 192]);
  });

  it('constants_always_haveDesignValues', () => {
    expect(GLYPH_TEXT).toBe('運');
    expect(GLYPH_SCALE).toBe(0.8);
    expect(BALL_DIAMETER_RATIO).toBe(0.72);
    expect(HOLE_LAYOUT).toEqual({ holeRadius: 0.05, ballRadius: 0.36, ringDistance: 0.17, ringCount: 6 });
    expect([...GLYPH_FONT_FAMILIES]).toEqual(['Yu Gothic UI', 'Meiryo']);
    for (const family of GLYPH_FONT_FAMILIES) expect(ALLOWED_GLYPH_FONTS).toContain(family);
  });

  it('ballDiameter_always_isTwiceBallRadius', () => {
    expect(BALL_DIAMETER_RATIO).toBeCloseTo(HOLE_LAYOUT.ballRadius * 2, 10);
  });

  it('ringHoles_always_stayInsideBall', () => {
    expect(HOLE_LAYOUT.ringDistance + HOLE_LAYOUT.holeRadius).toBeLessThan(HOLE_LAYOUT.ballRadius);
  });

  it('iconMaxBytes_always_isFiftyKilobytesAsInDistCheck', () => {
    expect(ICON_MAX_BYTES).toBe(50 * 1024);
  });
});

describe('iconFileName', () => {
  it.each(ALL_ICONS)('iconFileName_with%sAnd%s_returnsKindDashSizePng', (kind, size) => {
    expect(iconFileName(kind, size)).toBe(`${kind}-${size}.png`);
  });

  it('iconFileName_withUnknownKindOrSize_throwsRangeError', () => {
    expect(() => iconFileName('other' as IconKind, 32)).toThrow(RangeError);
    expect(() => iconFileName('admin', 64 as IconSize)).toThrow(RangeError);
    expect(() => iconFileName('admin', '32' as unknown as IconSize)).toThrow(RangeError);
  });
});

describe('contrastRatio', () => {
  it('contrastRatio_withBlackAndWhite_returns21', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('contrastRatio_withSameColor_returns1', () => {
    expect(contrastRatio('#1D4ED8', '#1D4ED8')).toBeCloseTo(1, 10);
  });

  it('contrastRatio_whenArgumentsSwapped_returnsSameValue', () => {
    expect(contrastRatio('#FACC15', '#1D4ED8')).toBe(contrastRatio('#1D4ED8', '#FACC15'));
  });

  it('contrastRatio_withLowercaseHex_isAccepted', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it.each(['red', '#FFF', '#GGGGGG', '', 'FFFFFF', '#FFFFFFF'])('contrastRatio_with%j_throwsRangeError', (bad) => {
    expect(() => contrastRatio(bad, '#000000')).toThrow(RangeError);
    expect(() => contrastRatio('#000000', bad)).toThrow(RangeError);
  });
});

describe('ICON_COLORS（AC-003・AC-007・AC-008）', () => {
  it('adminGlyphOnGround_always_hasContrastAtLeast4point5', () => {
    expect(contrastRatio(ICON_COLORS.admin.glyph, ICON_COLORS.admin.ground)).toBeGreaterThanOrEqual(4.5);
  });

  it('viewerBallOnGround_always_hasContrastAtLeast3', () => {
    expect(contrastRatio(ICON_COLORS.viewer.ball, ICON_COLORS.viewer.ground)).toBeGreaterThanOrEqual(3);
  });

  it('grounds_always_differBetweenAdminAndViewer', () => {
    expect(ICON_COLORS.admin.ground).not.toBe(ICON_COLORS.viewer.ground);
  });
});

describe('buildIconHtml', () => {
  it.each(ALL_ICONS)('buildIconHtml_with%sAnd%s_drawsSquareOfSizeWithGroundColor', (kind, size) => {
    const html = buildIconHtml(kind, size);
    expect(html).toContain(`width:${size}px;height:${size}px`);
    expect(html).toContain(`background:${ICON_COLORS[kind].ground}`);
  });

  it.each(ALL_ICONS)('buildIconHtml_with%sAnd%s_hasNoExternalReference', (kind, size) => {
    const html = buildIconHtml(kind, size);
    expect(html).not.toMatch(/https?:|<img|<link|@import|url\(|<script|@font-face|src=/i);
  });

  it.each(ICON_SIZES)('buildIconHtml_withAdmin%s_hasGlyphWithAllowedFontsAndScale', (size) => {
    const html = buildIconHtml('admin', size);
    expect(html).toContain('>運</div>');
    expect(html).toContain(`font-size:${size * GLYPH_SCALE}px`);
    expect(html).toContain(`color:${ICON_COLORS.admin.glyph}`);
    for (const family of GLYPH_FONT_FAMILIES) expect(html).toContain(`'${family}'`);
    expect(html).not.toContain(ICON_COLORS.viewer.ball);
  });

  it.each(ICON_SIZES)('buildIconHtml_withViewer%s_hasBallAndSevenHolesWithoutGlyph', (size) => {
    const html = buildIconHtml('viewer', size);
    expect(html).not.toContain(GLYPH_TEXT);
    expect(html.split(`background:${ICON_COLORS.viewer.ball}`)).toHaveLength(2);
    // 地色の円（穴）は、中心に1つ＋周囲に ringCount 個。外側の正方形の背景（地色）は円ではない。
    const holes = html.split('border-radius:50%;background:' + ICON_COLORS.viewer.ground).length - 1;
    expect(holes).toBe(1 + HOLE_LAYOUT.ringCount);
    const ballDiameter = HOLE_LAYOUT.ballRadius * 2 * size;
    expect(html).toContain(`width:${Math.round(ballDiameter * 1000) / 1000}px;height:${Math.round(ballDiameter * 1000) / 1000}px`);
  });

  it('buildIconHtml_withUnknownKindOrSize_throwsRangeError', () => {
    expect(() => buildIconHtml('other' as IconKind, 32)).toThrow(RangeError);
    expect(() => buildIconHtml('viewer', 16 as IconSize)).toThrow(RangeError);
  });
});
