/**
 * 配信物（dist/）の検査。`npm run build` の後に `npm run check:dist` で実行する。
 * (1) 秘密情報の禁止パターン、(2) 閲覧・運営・開発者ページのバンドル分離、(3) アイコンの参照先と容量、(4) ソースマップの不在、を調べ、1件でも見つかれば終了コード1にする。
 * 設計: program-structure.md 9章、infra-interface-design.md 2.7。
 * 使い方: node scripts/check-dist.mjs [distディレクトリ]（既定は dist）
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { checkAdminBundle, checkDevBundle, checkIconLinks, checkNoSourceMaps, checkViewerBundle, scanForbiddenPatterns } from './lib/dist-check.mjs';

/** 配信物に必ずある HTML（閲覧・運営・開発者）。 */
const PAGE_ENTRIES = ['index.html', 'admin/index.html', 'dev/index.html'];
const TEXT_EXTENSIONS = new Set(['.js', '.mjs', '.css', '.html', '.json', '.txt', '.svg', '.map', '.webmanifest', '.xml']);

/** @param {string} dir */
function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

/** @param {string} path */
function extensionOf(path) {
  const dot = path.lastIndexOf('.');
  return dot < 0 ? '' : path.slice(dot).toLowerCase();
}

/** @param {string} distDir */
function run(distDir) {
  if (!existsSync(distDir)) throw new Error(`${distDir} がありません。先に npm run build を実行してください`);
  const manifestPath = join(distDir, '.vite', 'manifest.json');
  if (!existsSync(manifestPath)) throw new Error('dist/.vite/manifest.json がありません（vite.config.ts の build.manifest を確認）');
  for (const entry of PAGE_ENTRIES) {
    if (!existsSync(join(distDir, entry))) throw new Error(`dist/${entry} がありません`);
  }
  const allPaths = listFiles(distDir);
  const files = allPaths
    .filter((path) => TEXT_EXTENSIONS.has(extensionOf(path)))
    .map((path) => ({ path: relative(distDir, path).replaceAll('\\', '/'), text: readFileSync(path, 'utf8') }));
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const readChunk = (file) => readFileSync(join(distDir, file), 'utf8');
  const pages = files.filter((file) => PAGE_ENTRIES.includes(file.path));
  const fileInfo = (distPath) => {
    const path = join(distDir, distPath);
    return existsSync(path) && statSync(path).isFile() ? { exists: true, bytes: statSync(path).size } : { exists: false, bytes: 0 };
  };
  const findings = [
    ...scanForbiddenPatterns(files),
    ...checkViewerBundle(manifest, readChunk),
    ...checkAdminBundle(manifest, readChunk),
    ...checkDevBundle(manifest, readChunk),
    ...checkIconLinks(pages, fileInfo),
    ...checkNoSourceMaps(allPaths.map((path) => relative(distDir, path).replaceAll('\\', '/'))),
  ];
  return { scanned: files.length, findings };
}

try {
  const { scanned, findings } = run(resolve(process.argv[2] ?? 'dist'));
  if (findings.length > 0) {
    for (const f of findings) {
      console.error(`NG ${f.file}${f.line > 0 ? `:${f.line}` : ''} [${f.rule}] ${f.description}`);
    }
    console.error(`check:dist 失敗: ${findings.length}件（検査ファイル ${scanned}件）。値は表示しません`);
    process.exitCode = 1;
  } else {
    console.log(`check:dist 成功: 禁止パターンなし・閲覧/運営/開発者ページのバンドル分離OK・アイコンの参照OK・ソースマップなし（検査ファイル ${scanned}件）`);
  }
} catch (error) {
  console.error(`check:dist エラー: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}
