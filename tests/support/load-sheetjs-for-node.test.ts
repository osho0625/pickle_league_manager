import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { DEFAULT_MAX_IMPORT_BYTES, SheetJsMatchTableFileParser } from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import { createLogger } from '@/shared/logger';
import { loadSheetJsForNode } from './load-sheetjs-for-node';
import { RecordingSink } from './recording-sink';

/**
 * 統合試験（Node）が使う SheetJS の読み込み補助が、実ファイルを実パーサーで読めることを確かめる。
 * これが壊れると Node の統合試験（取込サービス）が原因不明で失敗するため、先に単体で確かめておく。
 */
function fixtureBytes(fileName: string): ArrayBuffer {
  const buffer = readFileSync(new URL(`../fixtures/${fileName}`, import.meta.url));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

describe('loadSheetJsForNode', () => {
  it('loadSheetJsForNode_returnsRealSheetJsApi', async () => {
    const sheetJs = await loadSheetJsForNode();
    expect(typeof sheetJs.read).toBe('function');
    expect(typeof sheetJs.utils.sheet_to_json).toBe('function');
  });

  it.each(['match-table-utf8.csv', 'match-table-sjis.csv', 'match-table.xlsx'])('parse_%s_viaNodeLoader_returnsSixRows', async (fileName) => {
    const parser = new SheetJsMatchTableFileParser(
      loadSheetJsForNode,
      new ImportTextDecoder(),
      new ImportHeaderResolver(),
      { maxBytes: DEFAULT_MAX_IMPORT_BYTES },
      createLogger('test/load-sheetjs-for-node', { level: 'DEBUG', sink: new RecordingSink() }),
    );
    const outcome = await parser.parse({ fileName, bytes: fixtureBytes(fileName) });
    expect(outcome.ok).toBe(true);
    expect(outcome.ok ? outcome.rows.map((row) => row.pair1) : []).toEqual(['山田・佐藤', '田中/伊藤', '山田・鈴木', '佐藤・高橋', '山田・伊藤', '鈴木・田中']);
  });
});
