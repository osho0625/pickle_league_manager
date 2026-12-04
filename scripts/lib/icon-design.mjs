/**
 * アプリのアイコン（タブ用・ホーム画面用）の定義と純粋関数。ファイルを読まない。
 * 入出力（ブラウザでの描画・PNG の書き出し）は scripts/make-icons.mjs が担当する。
 * 設計: gui-design.md 4.10（変更WF 202612041629 の delta-design-icons.md）。
 */

/** アイコンの用途。運営ページ用と閲覧ページ用。 */
export const ICON_KINDS = ['admin', 'viewer'];

/** 作る画像の一辺（px）。32＝タブ用、180＝apple-touch-icon、192＝Android 向け。 */
export const ICON_SIZES = [32, 180, 192];

/** 画像の色（16進・大文字）。画面の色の変数ではなく、画像の色。 */
export const ICON_COLORS = {
  admin: { ground: '#0B2A5B', glyph: '#FFFFFF' },
  viewer: { ground: '#1D4ED8', ball: '#FACC15' },
};

/** 運営用の絵（フォントの文字として描く）。 */
export const GLYPH_TEXT = '運';

/** 運営用の文字を描くフォントの優先順（Windows のシステムフォント）。 */
export const GLYPH_FONT_FAMILIES = ['Yu Gothic UI', 'Meiryo'];

/** 実際に使われてよいフォント名。これ以外で描かれたら作成を中止する。 */
export const ALLOWED_GLYPH_FONTS = ['Yu Gothic UI', 'Yu Gothic', 'Meiryo', 'Meiryo UI'];

/** 運営用の文字の大きさ（フォントの大きさ＝一辺×この値）。 */
export const GLYPH_SCALE = 0.8;

/** 運営用の文字の太さ。 */
export const GLYPH_WEIGHT = 700;

/** 閲覧用のボールの直径（一辺に対する比）。 */
export const BALL_DIAMETER_RATIO = 0.72;

/** 閲覧用のボールと穴の配置（いずれも一辺に対する比）。穴は中心に1つ、周囲に ringCount 個。 */
export const HOLE_LAYOUT = {
  holeRadius: 0.05,
  ballRadius: 0.36,
  ringDistance: 0.17,
  ringCount: 6,
};

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

/**
 * 用途とサイズの組を検査する。
 * @param {string} kind
 * @param {number} size
 */
function assertIcon(kind, size) {
  if (!ICON_KINDS.includes(kind)) throw new RangeError(`アイコンの用途が不正です: ${String(kind)}`);
  if (!ICON_SIZES.includes(size)) throw new RangeError(`アイコンのサイズが不正です: ${String(size)}`);
}

/**
 * アイコンのファイル名。
 * @param {string} kind 用途（admin・viewer）
 * @param {number} size 一辺（32・180・192）
 * @returns {string} 例: viewer-180.png
 * @throws {RangeError} 用途・サイズが定義に無いとき
 */
export function iconFileName(kind, size) {
  assertIcon(kind, size);
  return `${kind}-${size}.png`;
}

/**
 * 16進の色を相対輝度（WCAG 2.x）にする。
 * @param {string} hex
 * @returns {number}
 */
function luminanceOf(hex) {
  if (!HEX_COLOR.test(hex)) throw new RangeError('色は #RRGGBB の形で指定してください');
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * 2色のコントラスト比（WCAG 2.x。1〜21）。引数の順に依らない。
 * @param {string} foregroundHex 色1（#RRGGBB）
 * @param {string} backgroundHex 色2（#RRGGBB）
 * @returns {number}
 * @throws {RangeError} 16進の色以外が渡されたとき
 */
export function contrastRatio(foregroundHex, backgroundHex) {
  const [light, dark] = [luminanceOf(foregroundHex), luminanceOf(backgroundHex)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * 円を1つ描く要素（中心 cx,cy・半径 r。単位は px）。
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {string} color
 * @returns {string}
 */
function circle(cx, cy, r, color) {
  const round = (value) => Math.round(value * 1000) / 1000;
  return `<div style="position:absolute;left:${round(cx - r)}px;top:${round(cy - r)}px;width:${round(2 * r)}px;height:${round(2 * r)}px;border-radius:50%;background:${color}"></div>`;
}

/**
 * 閲覧用の絵（地色の上にボールと穴）。
 * @param {number} size
 * @returns {string}
 */
function viewerBody(size) {
  const { ground, ball } = ICON_COLORS.viewer;
  const { holeRadius, ballRadius, ringDistance, ringCount } = HOLE_LAYOUT;
  const center = size / 2;
  const parts = [circle(center, center, ballRadius * size, ball), circle(center, center, holeRadius * size, ground)];
  for (let index = 0; index < ringCount; index += 1) {
    const angle = (2 * Math.PI * index) / ringCount;
    parts.push(
      circle(center + Math.cos(angle) * ringDistance * size, center + Math.sin(angle) * ringDistance * size, holeRadius * size, ground),
    );
  }
  return parts.join('');
}

/**
 * 運営用の絵（地色の中央に「運」の文字）。
 * @param {number} size
 * @returns {string}
 */
function adminBody(size) {
  const { glyph } = ICON_COLORS.admin;
  const families = GLYPH_FONT_FAMILIES.map((family) => `'${family}'`).join(',');
  return `<div id="glyph" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:${glyph};font-family:${families};font-weight:${GLYPH_WEIGHT};font-size:${size * GLYPH_SCALE}px;line-height:1">${GLYPH_TEXT}</div>`;
}

/**
 * そのサイズ・用途の画像を描く HTML 文書を作る。外部の URL・画像・Web フォントは含めない。
 * @param {string} kind 用途（admin・viewer）
 * @param {number} size 一辺（px）
 * @returns {string}
 * @throws {RangeError} 用途・サイズが定義に無いとき
 */
export function buildIconHtml(kind, size) {
  assertIcon(kind, size);
  const ground = ICON_COLORS[kind].ground;
  const body = kind === 'admin' ? adminBody(size) : viewerBody(size);
  return [
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>icon</title></head>',
    '<body style="margin:0;padding:0;overflow:hidden">',
    `<div id="icon" style="position:relative;width:${size}px;height:${size}px;overflow:hidden;background:${ground}">${body}</div>`,
    '</body></html>',
  ].join('');
}
