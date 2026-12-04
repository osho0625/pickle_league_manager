/**
 * アプリのアイコン画像（PNG 6枚）を作る。`npm run make:icons` で実行する（開発者が手元で実行。CI・ビルドでは実行しない）。
 * 実ブラウザ（Google Chrome）に HTML/CSS の図形と Windows のシステムフォントで描かせ、スクリーンショットを PNG にする。
 * 設計: gui-design.md 4.10。使い方: node scripts/make-icons.mjs [--out <dir>] [--preview <dir>] [--dry-run]
 * 終了コード: 0＝成功、1＝フォント・ブラウザなど実行環境の問題、2＝引数の誤り。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  ALLOWED_GLYPH_FONTS,
  buildIconHtml,
  ICON_KINDS,
  ICON_SIZES,
  iconFileName,
} from './lib/icon-design.mjs';

const DEFAULT_OUT = resolve(import.meta.dirname, '..', 'public', 'icons');
/** 作成時の目視確認用に、追加で書き出す大きさ（px）。48 は 32 の絵を 1.5 倍で描いたもの。 */
const PREVIEW_SIZES = [32, 48, 180];
/** 48px の確認用画像の元になる設計上の大きさ。 */
const PREVIEW_SCALED_FROM = 32;
const PREVIEW_SCALED_SIZE = 48;
const EXIT_ENVIRONMENT = 1;
const EXIT_USAGE = 2;

/** 引数の誤り。 */
class UsageError extends Error {}
/** フォント・ブラウザなど実行環境の問題。 */
class EnvironmentError extends Error {}

/**
 * @param {string[]} argv
 * @returns {{ out: string, preview: string | null, dryRun: boolean }}
 */
function parseArgs(argv) {
  const options = { out: DEFAULT_OUT, preview: null, dryRun: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--out' || arg === '--preview') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) throw new UsageError(`${arg} には出力先のフォルダを指定してください`);
      options[arg === '--out' ? 'out' : 'preview'] = resolve(value);
      index += 1;
    } else {
      throw new UsageError(`不明な引数です: ${String(arg)}`);
    }
  }
  return options;
}

/** 作る予定の（用途・サイズ）の一覧。 */
function plannedIcons() {
  return ICON_KINDS.flatMap((kind) => ICON_SIZES.map((size) => ({ kind, size })));
}

/**
 * 運営用の文字が許可したフォントで描かれたことを確かめ、使われたフォント名を返す。
 * @param {import('playwright').Page} page
 * @returns {Promise<string[]>}
 */
async function usedGlyphFonts(page) {
  const client = await page.context().newCDPSession(page);
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  const { root } = await client.send('DOM.getDocument');
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#glyph' });
  const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId });
  const names = fonts.map((font) => font.familyName);
  if (names.length === 0 || names.some((name) => !ALLOWED_GLYPH_FONTS.includes(name))) {
    throw new EnvironmentError(
      `「運」が許可したフォントで描かれませんでした（使われたフォント: ${names.join('、') || 'なし'}）。Yu Gothic UI または Meiryo が必要です`,
    );
  }
  return names;
}

/**
 * 1枚を描いて PNG のバイト列にする。
 * @param {import('playwright').Browser} browser
 * @param {string} kind
 * @param {number} size 設計上の一辺（HTML の大きさ）
 * @param {number} scale 描画の倍率（既定は1。48px の確認用だけ 1.5）
 * @returns {Promise<{ png: Buffer, fonts: string[] }>}
 */
async function renderIcon(browser, kind, size, scale = 1) {
  const context = await browser.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: scale });
  try {
    const page = await context.newPage();
    await page.setContent(buildIconHtml(kind, size));
    await page.evaluate(() => document.fonts.ready);
    const fonts = kind === 'admin' ? await usedGlyphFonts(page) : [];
    const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size, height: size } });
    return { png, fonts };
  } finally {
    await context.close();
  }
}

/** @param {{ out: string, preview: string | null }} options */
async function generate(options) {
  const { chromium } = await import('playwright');
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome' });
  } catch (error) {
    throw new EnvironmentError(`Google Chrome を起動できません: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    mkdirSync(options.out, { recursive: true });
    const used = new Set();
    for (const { kind, size } of plannedIcons()) {
      const { png, fonts } = await renderIcon(browser, kind, size);
      const path = join(options.out, iconFileName(kind, size));
      writeFileSync(path, png);
      fonts.forEach((font) => used.add(font));
      console.log(`作成: ${path}（${png.length} バイト）`);
    }
    if (options.preview !== null) {
      mkdirSync(options.preview, { recursive: true });
      for (const kind of ICON_KINDS) {
        for (const previewSize of PREVIEW_SIZES) {
          const designSize = previewSize === PREVIEW_SCALED_SIZE ? PREVIEW_SCALED_FROM : previewSize;
          const { png } = await renderIcon(browser, kind, designSize, previewSize / designSize);
          const path = join(options.preview, `preview-${kind}-${previewSize}.png`);
          writeFileSync(path, png);
          console.log(`確認用: ${path}（${png.length} バイト）`);
        }
      }
    }
    console.log(`使われたフォント: ${used.size === 0 ? '（なし）' : [...used].join('、')}`);
  } finally {
    await browser.close();
  }
}

try {
  const options = parseArgs(process.argv.slice(2));
  if (options.dryRun) {
    for (const { kind, size } of plannedIcons()) console.log(`作る予定: ${join(options.out, iconFileName(kind, size))}`);
  } else {
    await generate(options);
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof UsageError) {
    console.error(`make:icons 引数エラー: ${message}`);
    process.exitCode = EXIT_USAGE;
  } else {
    console.error(`make:icons エラー: ${message}`);
    process.exitCode = EXIT_ENVIRONMENT;
  }
}
