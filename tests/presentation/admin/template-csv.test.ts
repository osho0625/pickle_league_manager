import { describe, expect, it } from 'vitest';
import { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import { EventSettings } from '@/domain/schedule/event-settings';
import { Roster } from '@/domain/event/roster';
import { DEFAULT_MAX_IMPORT_BYTES, SheetJsMatchTableFileParser } from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { createLogger } from '@/shared/logger';
import { buildTemplateCsv } from '@/presentation/admin/template-csv';
import { loadSheetJsForNode } from '../../support/load-sheetjs-for-node';
import { EVENT_ID } from '../../support/domain-builders';
import { RecordingSink } from '../../support/recording-sink';

describe('buildTemplateCsv: 形式', () => {
  it('buildTemplateCsv_startsWithUtf8Bom', () => {
    expect(buildTemplateCsv().startsWith('\uFEFF')).toBe(true);
  });

  it('buildTemplateCsv_hasHeaderThenTwoExampleRowsWithCrlf', () => {
    const lines = buildTemplateCsv().slice(1).split('\r\n');
    expect(lines).toEqual(['ラウンド,コート,ペア1,ペア2', '1,A,選手A・選手B,選手C・選手D', '1,B,選手E・選手F,OPEN', '']);
  });

  it('buildTemplateCsv_calledTwice_returnsSameText', () => {
    expect(buildTemplateCsv()).toBe(buildTemplateCsv());
  });
});

describe('buildTemplateCsv: 取込仕様との一致', () => {
  const parser = new SheetJsMatchTableFileParser(
    loadSheetJsForNode,
    new ImportTextDecoder(),
    new ImportHeaderResolver(),
    { maxBytes: DEFAULT_MAX_IMPORT_BYTES },
    createLogger('template-csv-test', { level: 'DEBUG', sink: new RecordingSink() }),
  );
  const bytesOfTemplate = (): ArrayBuffer => new TextEncoder().encode(buildTemplateCsv()).buffer as ArrayBuffer;

  it('buildTemplateCsv_parsedByRealParser_recognizesHeaderAndTwoRows', async () => {
    const outcome = await parser.parse({ fileName: 'template.csv', bytes: bytesOfTemplate() });
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.rows).toHaveLength(2);
      expect(outcome.detectedEncoding).toBe('UTF-8');
    }
  });

  it('buildTemplateCsv_validatedWithRealValidator_hasNoErrorsAndCanImport', async () => {
    const outcome = await parser.parse({ fileName: 'template.csv', bytes: bytesOfTemplate() });
    if (!outcome.ok) {
      throw new Error('雛形が解析できませんでした');
    }
    const report = new MatchTableImportValidator().validate(EVENT_ID, outcome.rows, EventSettings.DEFAULT, Roster.EMPTY);
    expect(report.errors).toEqual([]);
    expect(report.canImport()).toBe(true);
    expect(report.summary).toMatchObject({ rowCount: 2, roundCount: 1, usedCourtCount: 2 });
  });
});
