import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import type { SheetJsModule } from '@/infrastructure/admin/sheetjs-match-table-file-parser';

/**
 * Node の統合試験で、vendor の SheetJS（UMD）を実物のまま読み込む。
 * package.json が `type: module` のため `import`・`require` では公開APIが得られないので、スクリプトとして評価して取り出す
 * （実ブラウザでは `loadSheetJsModule` が `globalThis.XLSX` から取得する。試験の対象は同じ実物のライブラリ）。
 */
export async function loadSheetJsForNode(): Promise<SheetJsModule> {
  const source = readFileSync(new URL('../../vendor/sheetjs/xlsx.mini.min.js', import.meta.url), 'utf8');
  return Promise.resolve(runInNewContext(`${source}\n;XLSX`) as SheetJsModule);
}
