import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * 白テーマの配色（`base.css` の `:root`）と、部品ごとの文字色・背景色（CSS の規則）が、
 * WCAG 2.x のコントラスト比の基準を満たすことを、実際の CSS ファイルを読み込んで確かめる（D-065）。
 * CSS は Node の `readFileSync` で読む（実ブラウザは使わない）。値は CSS から取り出すため、
 * 配色を変えると、この試験の実測値も変わる。
 */

/** 通常文字の基準。 */
const TEXT_MIN = 4.5;
/** 本文の目標。 */
const BODY_TARGET = 7;
/** 部品の境界・状態を示す記号の基準。 */
const PART_MIN = 3;

type StyleName = 'base' | 'viewer' | 'admin';

/** 実際の CSS ファイルを読み込む。 */
function readStyle(name: StyleName): string {
  return readFileSync(new URL(`../../../src/presentation/styles/${name}.css`, import.meta.url), 'utf8');
}

/** `:root` の色の変数（`--名前` → `#rrggbb`）を取り出す。 */
function rootVariables(css: string): ReadonlyMap<string, string> {
  const block = /:root\s*\{([^}]*)\}/.exec(css)?.[1];
  if (block === undefined) {
    throw new Error(':root の規則が見つかりません');
  }
  const variables = new Map<string, string>();
  for (const match of block.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    variables.set(match[1] as string, (match[2] as string).toLowerCase());
  }
  return variables;
}

/** `#rrggbb` の相対輝度（WCAG 2.x）。 */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/** 2色のコントラスト比（1〜21）。 */
function ratioOf(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** 比を小数第2位に丸める（設計書の表と同じ桁）。 */
function rounded(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 規則（セレクタがその行の先頭にある `selector { … }`）の宣言を取り出す。無ければ試験を失敗させる。 */
function declarationsOf(css: string, selector: string): ReadonlyMap<string, string> {
  // 複合セレクター（`a, b`）は、CSS 側の改行・空白の違いを許して探す
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/,\s+/g, ',\\s+');
  const body = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  if (body === undefined) {
    throw new Error(`規則が見つかりません: ${selector}`);
  }
  const declarations = new Map<string, string>();
  for (const declaration of body.split(';')) {
    const separator = declaration.indexOf(':');
    if (separator > 0) {
      declarations.set(declaration.slice(0, separator).trim(), declaration.slice(separator + 1).trim());
    }
  }
  return declarations;
}

/** 宣言の値 `var(--名前)` を、`:root` の色に解決する。 */
function resolve(value: string | undefined, variables: ReadonlyMap<string, string>): string {
  const name = /^var\((--[\w-]+)\)$/.exec(value ?? '')?.[1];
  const color = name === undefined ? undefined : variables.get(name);
  if (color === undefined) {
    throw new Error(`変数に解決できません: ${value ?? '(なし)'}`);
  }
  return color;
}

const BASE = readStyle('base');
const VARIABLES = rootVariables(BASE);

/** 変数名から色を引く。無ければ試験を失敗させる。 */
function colorOf(name: string): string {
  const color = VARIABLES.get(name);
  if (color === undefined) {
    throw new Error(`変数がありません: ${name}`);
  }
  return color;
}

describe('配色変数（base.css の :root）', () => {
  it.each([
    ['--bg', '#ffffff'],
    ['--surface', '#f3f5f8'],
    ['--line', '#78828f'],
    ['--ctl', '#5f6b7a'],
    ['--text', '#111827'],
    ['--sub', '#4b5563'],
    ['--accent', '#1d4ed8'],
    ['--warn', '#8a4b00'],
    ['--err', '#b91c1c'],
    ['--ok', '#166534'],
    ['--info', '#0369a1'],
    ['--team1', '#0369a1'],
    ['--team2', '#7e22ce'],
    ['--danger', '#b91c1c'],
    ['--highlight', '#ffe680'],
    ['--warn-surface', '#fff1cc'],
    ['--accent-surface', '#dce8ff'],
    ['--err-surface', '#fde2e2'],
    ['--ok-surface', '#dcf5e3'],
    ['--info-surface', '#ddf1fb'],
    ['--skeleton', '#e5e9ef'],
  ])('rootVariables_%s_matchesDesignedWhiteThemeValue', (name, expected) => {
    expect(colorOf(name)).toBe(expected);
  });

  it('rootVariables_background_isWhiteAndColorSchemeIsLight', () => {
    expect(colorOf('--bg')).toBe('#ffffff');
    expect(/:root\s*\{[^}]*color-scheme:\s*light\s*;/.test(BASE)).toBe(true);
  });

  it('rootVariables_noLeftoverOfDarkThemeBackground', () => {
    const colors = [...VARIABLES.values()];
    for (const dark of ['#0b0f14', '#151b23', '#c6f432']) {
      expect(colors).not.toContain(dark);
    }
  });
});

/** 配色表（delta-gui-design.md 4.2）の組み合わせ: [説明, 文字または部品の変数, 背景の変数, 設計書の計算値, 基準]。 */
const PAIRS: readonly (readonly [string, string, string, number, number])[] = [
  ['本文 text/bg', '--text', '--bg', 17.74, BODY_TARGET],
  ['本文 text/surface', '--text', '--surface', 16.24, BODY_TARGET],
  ['補助文字 sub/bg', '--sub', '--bg', 7.56, TEXT_MIN],
  ['補助文字 sub/surface', '--sub', '--surface', 6.92, TEXT_MIN],
  ['accent/bg', '--accent', '--bg', 6.7, TEXT_MIN],
  ['accent/surface', '--accent', '--surface', 6.14, TEXT_MIN],
  ['主ボタンの白文字 bg/accent', '--bg', '--accent', 6.7, TEXT_MIN],
  ['現在ラウンド行 text/accent-surface', '--text', '--accent-surface', 14.39, TEXT_MIN],
  ['現在ラウンド行の枠 accent/accent-surface', '--accent', '--accent-surface', 5.43, PART_MIN],
  ['現在ラウンド行の枠 accent/bg', '--accent', '--bg', 6.7, PART_MIN],
  ['自分の名前 text/highlight', '--text', '--highlight', 14.26, TEXT_MIN],
  ['自分の名前 sub/highlight', '--sub', '--highlight', 6.08, TEXT_MIN],
  ['OPEN warn/warn-surface', '--warn', '--warn-surface', 6.06, TEXT_MIN],
  ['警告 warn/bg', '--warn', '--bg', 6.8, TEXT_MIN],
  ['警告 warn/surface', '--warn', '--surface', 6.23, TEXT_MIN],
  ['エラー err/bg', '--err', '--bg', 6.47, TEXT_MIN],
  ['エラー err/surface', '--err', '--surface', 5.92, TEXT_MIN],
  ['エラー err/err-surface', '--err', '--err-surface', 5.28, TEXT_MIN],
  ['破壊的ボタンの白文字 bg/danger', '--bg', '--danger', 6.47, TEXT_MIN],
  ['成功 ok/bg', '--ok', '--bg', 7.13, TEXT_MIN],
  ['成功 ok/surface', '--ok', '--surface', 6.53, TEXT_MIN],
  ['成功 ok/ok-surface', '--ok', '--ok-surface', 6.18, TEXT_MIN],
  ['情報 info/bg', '--info', '--bg', 5.93, TEXT_MIN],
  ['情報 info/surface', '--info', '--surface', 5.43, TEXT_MIN],
  ['情報 info/info-surface', '--info', '--info-surface', 5.1, TEXT_MIN],
  ['チーム1名 team1/bg', '--team1', '--bg', 5.93, TEXT_MIN],
  ['チーム2名 team2/bg', '--team2', '--bg', 6.98, TEXT_MIN],
  ['チーム2名 team2/surface', '--team2', '--surface', 6.39, TEXT_MIN],
  ['部品の枠 ctl/bg', '--ctl', '--bg', 5.43, PART_MIN],
  ['部品の枠 ctl/surface', '--ctl', '--surface', 4.97, PART_MIN],
  ['罫線・枠 line/bg', '--line', '--bg', 3.9, PART_MIN],
  ['罫線・枠 line/surface', '--line', '--surface', 3.57, PART_MIN],
  ['罫線 line/accent-surface', '--line', '--accent-surface', 3.16, PART_MIN],
  ['罫線 line/highlight', '--line', '--highlight', 3.13, PART_MIN],
  ['休憩者 info/highlight（自分の名前の上）', '--info', '--highlight', 4.77, TEXT_MIN],
  ['休憩者 info/accent-surface（現在ラウンドの行の上）', '--info', '--accent-surface', 4.81, TEXT_MIN],
  ['補助文字 sub/accent-surface', '--sub', '--accent-surface', 6.13, TEXT_MIN],
  ['警告 warn/highlight', '--warn', '--highlight', 5.47, TEXT_MIN],
  ['エラー err/highlight', '--err', '--highlight', 5.2, TEXT_MIN],
  ['成功 ok/highlight', '--ok', '--highlight', 5.73, TEXT_MIN],
];

describe('配色表の全組み合わせ（delta-gui-design.md 4.2 と delta-design-white-theme.md の追加分）', () => {
  it.each(PAIRS)('contrastRatio_%s_matchesDesignedValueAndMeetsThreshold', (_label, foreground, background, designed, minimum) => {
    const actual = ratioOf(colorOf(foreground), colorOf(background));
    expect(rounded(actual)).toBe(designed);
    expect(actual).toBeGreaterThanOrEqual(minimum);
  });

  it('contrastRatio_blackOnWhite_is21ForQrCode', () => {
    expect(rounded(ratioOf('#000000', '#ffffff'))).toBe(21);
  });

  it('contrastRatio_sameColor_is1', () => {
    expect(ratioOf('#1d4ed8', '#1d4ed8')).toBe(1);
  });

  it('contrastRatio_argumentOrder_doesNotMatter', () => {
    expect(ratioOf('#111827', '#ffffff')).toBe(ratioOf('#ffffff', '#111827'));
  });
});

/** 主色の面に白文字を載せる部品（規則のあるファイルとセレクタ）。 */
const ACCENT_PARTS: readonly (readonly [StyleName, string])[] = [
  ['base', '.btn'],
  ['viewer', '.now-banner'],
  ['viewer', ".tab[aria-selected='true']"],
  ['viewer', ".view-switch-item[aria-current='page']"],
  ['viewer', '.badge.now'],
  ['admin', '.badge.now'],
  ['admin', '.chip.on'],
  ['viewer', ".name-button[aria-pressed='true']"],
  ['admin', ".name-button[aria-pressed='true']"],
  ['admin', '.tabbar a.on, .tabbar button.on'],
  ['admin', ".mode-toggle-option[aria-pressed='true']"],
  ['viewer', ".practice-toggles .btn.practice-toggle[aria-pressed='true']"],
];

describe('主色の面の白文字（ヘッダーの切替・下部タブバーを含む部品＋.btn。CSS の規則から取り出して検査）', () => {
  it.each(ACCENT_PARTS)('contrastRatio_%s_%s_usesAccentBackgroundAndWhiteText', (style, selector) => {
    const declarations = declarationsOf(readStyle(style), selector);
    const background = resolve(declarations.get('background'), VARIABLES);
    const text = resolve(declarations.get('color'), VARIABLES);
    expect(declarations.get('background')).toBe('var(--accent)');
    expect(declarations.get('color')).toBe('var(--bg)');
    expect(rounded(ratioOf(text, background))).toBe(6.7);
    expect(ratioOf(text, background)).toBeGreaterThanOrEqual(TEXT_MIN);
  });

  it('contrastRatio_viewSwitchItemNotCurrent_usesTextOnBackgroundWithCtlBorder', () => {
    const item = declarationsOf(readStyle('viewer'), '.view-switch-item');
    const bar = declarationsOf(readStyle('viewer'), '.view-switch');
    expect(item.get('color')).toBe('var(--text)');
    expect(item.get('border')).toBe('2px solid var(--ctl)');
    expect(bar.get('background')).toBe('var(--bg)');
    expect(ratioOf(colorOf('--text'), colorOf('--bg'))).toBeGreaterThanOrEqual(TEXT_MIN);
    expect(ratioOf(colorOf('--ctl'), colorOf('--bg'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_viewSwitchItemCurrent_hasAccentBorderAndInnerBgFrame', () => {
    const current = declarationsOf(readStyle('viewer'), ".view-switch-item[aria-current='page']");
    expect(current.get('border-color')).toBe('var(--accent)');
    expect(current.get('box-shadow')).toBe('inset 0 0 0 3px var(--bg)');
  });

  it('contrastRatio_selectedNameButton_keepsButtonColorsFromBaseSecondary', () => {
    const declarations = declarationsOf(readStyle('viewer'), '.selected-name-button');
    expect(declarations.has('color')).toBe(false);
    expect(declarations.has('background')).toBe(false);
    expect(declarations.get('white-space')).toBe('normal');
    expect(declarations.get('overflow-wrap')).toBe('anywhere');
  });

  it('contrastRatio_secondaryButton_usesAccentTextOnWhiteBackground', () => {
    const declarations = declarationsOf(BASE, '.btn.secondary');
    expect(declarations.get('background')).toBe('var(--bg)');
    expect(declarations.get('color')).toBe('var(--accent)');
    const ratio = ratioOf(resolve(declarations.get('color'), VARIABLES), resolve(declarations.get('background'), VARIABLES));
    expect(rounded(ratio)).toBe(6.7);
  });

  it('contrastRatio_dangerButton_usesWhiteTextOnDangerBackground', () => {
    const declarations = declarationsOf(readStyle('admin'), '.btn.danger');
    const background = resolve(declarations.get('background'), VARIABLES);
    const text = resolve(declarations.get('color'), VARIABLES);
    expect(declarations.get('color')).toBe('var(--bg)');
    expect(rounded(ratioOf(text, background))).toBe(6.47);
  });
});

describe('通知（admin.css の .notice.ok / .error / .info）', () => {
  it.each([
    ['.notice.ok', '--ok', '--ok-surface', 6.18],
    ['.notice.error', '--err', '--err-surface', 5.28],
    ['.notice.info', '--info', '--info-surface', 5.1],
  ])('contrastRatio_%s_textOnSurfaceMeetsThreshold', (selector, textName, surfaceName, designed) => {
    const declarations = declarationsOf(readStyle('admin'), selector);
    expect(declarations.get('color')).toBe(`var(${textName})`);
    expect(declarations.get('background')).toBe(`var(${surfaceName})`);
    const ratio = ratioOf(resolve(declarations.get('color'), VARIABLES), resolve(declarations.get('background'), VARIABLES));
    expect(rounded(ratio)).toBe(designed);
    expect(ratio).toBeGreaterThanOrEqual(TEXT_MIN);
  });
});

describe('固定色の残り（変数化されていない色）', () => {
  /** `:root` の定義を除いた CSS に残る、色の直書き（16進・rgb）を出現順に返す。 */
  function literalColors(css: string): string[] {
    const withoutRoot = css.replace(/:root\s*\{[^}]*\}/, '');
    return [...withoutRoot.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g)].map((match) => match[0]);
  }

  it.each([
    ['base', []],
    ['viewer', ['rgb(17 24 39 / 55%)']],
    ['admin', ['#fff', '#fff', 'rgb(17 24 39 / 55%)']],
  ] as const)('literalColors_%s_onlyAllowedOnesRemain', (style, expected) => {
    expect(literalColors(readStyle(style))).toEqual(expected);
  });

  it('literalColors_qrCanvas_hasWhiteMarginAndBackgroundForQrCode', () => {
    const declarations = declarationsOf(readStyle('admin'), '.qr-canvas');
    expect(declarations.get('border')).toBe('12px solid #fff');
    expect(declarations.get('background')).toBe('#fff');
  });

  it('literalColors_sheetBackdrop_isTextColorWith55PercentOpacity', () => {
    for (const style of ['viewer', 'admin'] as const) {
      expect(declarationsOf(readStyle(style), '.sheet::backdrop').get('background')).toBe('rgb(17 24 39 / 55%)');
    }
    // rgb(17 24 39) は --text（#111827）と同じ色。
    expect(colorOf('--text')).toBe('#111827');
  });
});

describe('練習の新しい部品（admin.css。T-142）', () => {
  it.each([
    ['.save-status', '--text', '--surface', 16.24],
    ['.save-status.error', '--err', '--err-surface', 5.28],
    ['.drum-roll__item.selected', '--text', '--bg', 17.74],
  ])('contrastRatio_%s_textOnBackgroundMeetsThreshold', (selector, textName, surfaceName, designed) => {
    const declarations = declarationsOf(readStyle('admin'), selector);
    expect(declarations.get('color')).toBe(`var(${textName})`);
    if (selector !== '.drum-roll__item.selected') {
      expect(declarations.get('background')).toBe(`var(${surfaceName})`);
    }
    const ratio = ratioOf(colorOf(textName), colorOf(surfaceName));
    expect(rounded(ratio)).toBe(designed);
    expect(ratio).toBeGreaterThanOrEqual(TEXT_MIN);
  });

  it('contrastRatio_drumRollUnselectedItem_blendedWithOpacityOnBackgroundMeetsTextThreshold', () => {
    const declarations = declarationsOf(readStyle('admin'), '.drum-roll__item');
    expect(declarations.get('color')).toBe('var(--sub)');
    const opacity = Number.parseFloat(declarations.get('opacity') ?? '');
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThanOrEqual(1);
    // 不透明度は文字色を背景（.drum-roll の --bg）に混ぜる。混ぜた後の色で比を取る
    const blended = [1, 3, 5].map((start) => {
      const fg = Number.parseInt(colorOf('--sub').slice(start, start + 2), 16);
      const bg = Number.parseInt(colorOf('--bg').slice(start, start + 2), 16);
      return Math.round(fg * opacity + bg * (1 - opacity));
    });
    const hex = `#${blended.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
    expect(ratioOf(hex, colorOf('--bg'))).toBeGreaterThanOrEqual(TEXT_MIN);
  });

  it('contrastRatio_toggleAndDrumRollBorders_meetPartThreshold', () => {
    for (const selector of ['.toggle__track', '.drum-roll', '.mode-toggle-option', '.name-button', '.icon-btn']) {
      expect(declarationsOf(readStyle('admin'), selector).get('border')).toBe('2px solid var(--ctl)');
    }
    expect(ratioOf(colorOf('--ctl'), colorOf('--surface'))).toBeGreaterThanOrEqual(PART_MIN);
    expect(ratioOf(colorOf('--ctl'), colorOf('--bg'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_genderButtonSelected_usesAccentBorderOnAccentSurface', () => {
    const declarations = declarationsOf(readStyle('admin'), '.gender-buttons .chip.selected');
    expect(declarations.get('border-color')).toBe('var(--accent)');
    expect(declarations.get('background')).toBe('var(--accent-surface)');
    expect(ratioOf(colorOf('--accent'), colorOf('--accent-surface'))).toBeGreaterThanOrEqual(PART_MIN);
    expect(ratioOf(colorOf('--text'), colorOf('--accent-surface'))).toBeGreaterThanOrEqual(TEXT_MIN);
  });
});

describe('ヘッダーの切替・アイコンボタン・トグル・下部タブバー（admin.css。UR-033・AC-036・074）', () => {
  it.each([['.mode-toggle-option'], ['.icon-btn'], ['.tabbar a, .tabbar button']])('contrastRatio_%s_textOnSurfaceMeetsThreshold', (selector) => {
    const declarations = declarationsOf(readStyle('admin'), selector);
    expect(declarations.get('color')).toBe('var(--text)');
    if (selector !== '.tabbar a, .tabbar button') {
      expect(declarations.get('background')).toBe('var(--surface)');
    }
    const ratio = ratioOf(colorOf('--text'), colorOf('--surface'));
    expect(rounded(ratio)).toBe(16.24);
    expect(ratio).toBeGreaterThanOrEqual(TEXT_MIN);
  });

  it('contrastRatio_tabbarBackground_isSurfaceWithLineBorderMeetingPartThreshold', () => {
    const declarations = declarationsOf(readStyle('admin'), '.tabbar');
    expect(declarations.get('background')).toBe('var(--surface)');
    expect(declarations.get('border-top')).toBe('2px solid var(--line)');
    expect(ratioOf(colorOf('--line'), colorOf('--surface'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_headerTeamNameAndBorder_textOnBackgroundMeetsThreshold_AC049', () => {
    const header = declarationsOf(readStyle('admin'), '.admin-header');
    const teamName = declarationsOf(readStyle('admin'), '.admin-header .team-name');
    expect(header.get('background')).toBe('var(--bg)');
    expect(header.get('border-bottom')).toBe('2px solid var(--line)');
    expect(teamName.get('color')).toBe('var(--text)');
    const ratio = ratioOf(colorOf('--text'), colorOf('--bg'));
    expect(rounded(ratio)).toBe(17.74);
    expect(ratio).toBeGreaterThanOrEqual(TEXT_MIN);
    expect(ratioOf(colorOf('--line'), colorOf('--bg'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_modeToggleOptionUnselected_textOnSurfaceWithControlBorder_AC045', () => {
    const declarations = declarationsOf(readStyle('admin'), '.mode-toggle-option');
    expect(declarations.get('background')).toBe('var(--surface)');
    expect(declarations.get('color')).toBe('var(--text)');
    expect(declarations.get('border')).toBe('2px solid var(--ctl)');
    expect(ratioOf(colorOf('--ctl'), colorOf('--surface'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_nameButton_unselectedTextOnWhiteAndSelectedWhiteOnAccent_AC033', () => {
    const unselected = declarationsOf(readStyle('admin'), '.name-button');
    expect(unselected.get('background')).toBe('var(--bg)');
    expect(unselected.get('color')).toBe('var(--text)');
    expect(rounded(ratioOf(colorOf('--text'), colorOf('--bg')))).toBe(17.74);
    expect(ratioOf(colorOf('--ctl'), colorOf('--bg'))).toBeGreaterThanOrEqual(PART_MIN);
    const selected = declarationsOf(readStyle('admin'), ".name-button[aria-pressed='true']");
    expect(selected.get('background')).toBe('var(--accent)');
    expect(selected.get('color')).toBe('var(--bg)');
    expect(rounded(ratioOf(colorOf('--bg'), colorOf('--accent')))).toBe(6.7);
  });

  it('contrastRatio_practiceModal_whiteBackgroundWithLineBorderFooter_AC016', () => {
    const modal = declarationsOf(readStyle('admin'), '.sheet.practice-modal');
    const footer = declarationsOf(readStyle('admin'), '.practice-modal-footer');
    expect(modal.get('background')).toBe('var(--bg)');
    expect(footer.get('background')).toBe('var(--bg)');
    expect(footer.get('border-top')).toBe('2px solid var(--line)');
    expect(rounded(ratioOf(colorOf('--text'), colorOf('--bg')))).toBe(17.74);
    expect(ratioOf(colorOf('--line'), colorOf('--bg'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_iconButtonExpanded_usesAccentBorderOnAccentSurface', () => {
    const declarations = declarationsOf(readStyle('admin'), ".icon-btn[aria-expanded='true']");
    expect(declarations.get('border-color')).toBe('var(--accent)');
    expect(declarations.get('background')).toBe('var(--accent-surface)');
    expect(ratioOf(colorOf('--accent'), colorOf('--accent-surface'))).toBeGreaterThanOrEqual(PART_MIN);
    expect(ratioOf(colorOf('--text'), colorOf('--accent-surface'))).toBeGreaterThanOrEqual(TEXT_MIN);
  });

  it('contrastRatio_toggleOff_trackAndThumbUseControlColorMeetingPartThreshold', () => {
    const track = declarationsOf(readStyle('admin'), '.toggle__track');
    const thumb = declarationsOf(readStyle('admin'), '.toggle__thumb');
    expect(track.get('background')).toBe('var(--surface)');
    expect(thumb.get('background')).toBe('var(--ctl)');
    expect(thumb.get('color')).toBe('var(--bg)');
    expect(ratioOf(colorOf('--ctl'), colorOf('--surface'))).toBeGreaterThanOrEqual(PART_MIN);
    expect(ratioOf(colorOf('--bg'), colorOf('--ctl'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_toggleOn_trackAndThumbUseOkColorMeetingPartThreshold', () => {
    const track = declarationsOf(readStyle('admin'), '.toggle.on .toggle__track');
    const thumb = declarationsOf(readStyle('admin'), '.toggle.on .toggle__thumb');
    expect(track.get('border-color')).toBe('var(--ok)');
    expect(track.get('background')).toBe('var(--ok-surface)');
    expect(thumb.get('background')).toBe('var(--ok)');
    const ratio = ratioOf(colorOf('--ok'), colorOf('--ok-surface'));
    expect(rounded(ratio)).toBe(6.18);
    expect(ratio).toBeGreaterThanOrEqual(PART_MIN);
  });
});

describe('ログインのチーム選択欄とヘッダーのパドル（admin.css。D-020・AC-010・039）', () => {
  it('contrastRatio_teamSelectEnabled_textOnWhiteWithControlBorderMeetsThreshold', () => {
    const declarations = declarationsOf(readStyle('admin'), '.team-select');
    expect(declarations.get('background')).toBe('var(--bg)');
    expect(declarations.get('color')).toBe('var(--text)');
    expect(declarations.get('border')).toBe('2px solid var(--ctl)');
    expect(declarations.get('min-height')).toBe('56px');
    expect(rounded(ratioOf(colorOf('--text'), colorOf('--bg')))).toBe(17.74);
    expect(ratioOf(colorOf('--ctl'), colorOf('--bg'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_teamSelectDisabled_keepsTextColorAtFullOpacityOnSurfaceAndMeetsThreshold', () => {
    const declarations = declarationsOf(readStyle('admin'), '.team-select:disabled');
    expect(declarations.get('background')).toBe('var(--surface)');
    expect(declarations.get('color')).toBe('var(--text)');
    // iOS Safari は無効の選択欄の文字を既定で薄くする。不透明度 1 と -webkit-text-fill-color で打ち消す。
    expect(declarations.get('opacity')).toBe('1');
    expect(declarations.get('-webkit-text-fill-color')).toBe('var(--text)');
    const ratio = ratioOf(colorOf('--text'), colorOf('--surface'));
    expect(rounded(ratio)).toBe(16.24);
    expect(ratio).toBeGreaterThanOrEqual(TEXT_MIN);
    expect(ratioOf(colorOf('--ctl'), colorOf('--surface'))).toBeGreaterThanOrEqual(PART_MIN);
  });

  it('contrastRatio_teamSelected_usesDefaultTextColorOnWhite', () => {
    const declarations = declarationsOf(readStyle('admin'), '.team-selected');
    expect(declarations.has('color')).toBe(false);
    expect(ratioOf(colorOf('--text'), colorOf('--bg'))).toBeGreaterThanOrEqual(BODY_TARGET);
  });

  it('contrastRatio_headerPaddle_linesUseTextColorOnTheWhiteHeaderAndTheButtonIsTransparent', () => {
    const declarations = declarationsOf(readStyle('admin'), '.admin-header .paddle-icon');
    expect(declarations.get('color')).toBe('var(--text)');
    expect(declarations.get('background')).toBe('transparent');
    expect(declarations.get('border')).toBe('0');
    expect(declarations.get('min-width')).toBe('48px');
    expect(declarations.get('min-height')).toBe('48px');
    expect(declarationsOf(readStyle('admin'), '.admin-header').get('background')).toBe('var(--bg)');
    expect(ratioOf(colorOf('--text'), colorOf('--bg'))).toBeGreaterThanOrEqual(TEXT_MIN);
  });
});
