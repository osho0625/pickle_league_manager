export type IconKind = 'admin' | 'viewer';
export type IconSize = 32 | 180 | 192;

export interface AdminIconColors {
  readonly ground: string;
  readonly glyph: string;
}

export interface ViewerIconColors {
  readonly ground: string;
  readonly ball: string;
}

export interface IconColors {
  readonly admin: AdminIconColors;
  readonly viewer: ViewerIconColors;
}

export interface HoleLayout {
  /** 中心の穴の半径（一辺に対する比）。 */
  readonly holeRadius: number;
  /** ボールの半径（一辺に対する比）。 */
  readonly ballRadius: number;
  /** 周囲の穴の中心までの距離（一辺に対する比）。 */
  readonly ringDistance: number;
  /** 周囲の穴の数。 */
  readonly ringCount: number;
}

export const ICON_KINDS: readonly IconKind[];
export const ICON_SIZES: readonly IconSize[];
export const ICON_COLORS: IconColors;
export const GLYPH_TEXT: string;
export const GLYPH_FONT_FAMILIES: readonly string[];
export const ALLOWED_GLYPH_FONTS: readonly string[];
export const GLYPH_SCALE: number;
export const GLYPH_WEIGHT: number;
export const BALL_DIAMETER_RATIO: number;
export const HOLE_LAYOUT: HoleLayout;

export function iconFileName(kind: IconKind, size: IconSize): string;
export function contrastRatio(foregroundHex: string, backgroundHex: string): number;
export function buildIconHtml(kind: IconKind, size: IconSize): string;
