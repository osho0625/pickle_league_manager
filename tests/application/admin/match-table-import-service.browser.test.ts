import { afterEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { MatchTableImportService, type ImportPreview } from '@/application/admin/match-table-import-service';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import {
  DEFAULT_MAX_IMPORT_BYTES,
  loadSheetJsModule,
  SheetJsMatchTableFileParser,
} from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import { EventSettings } from '@/domain/schedule/event-settings';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import invalidCsvUrl from '../../fixtures/match-table-invalid.csv?url';
import sjisCsvUrl from '../../fixtures/match-table-sjis.csv?url';
import utf8CsvUrl from '../../fixtures/match-table-utf8.csv?url';
import xlsxUrl from '../../fixtures/match-table.xlsx?url';
import { createServiceKit, disposeServiceKits, type ServiceKit } from '../../support/admin-service-kit';
import { buildEvent, buildRoster, buildSnapshot } from '../../support/domain-builders';
import { TeamId } from '@/domain/team/team-id';
const TEAM = TeamId.create('service-kit');

/**
 * 取込サービスの、サーバーの応答を要しない部分を実ブラウザで確かめる。
 * 実パーサー（実SheetJS）・実検証・実ファイル（Excel 保存相当の UTF-8/Shift_JIS CSV・xlsx）を使い、
 * ゲートウェイ・リポジトリは接続できないホストを向く（保存系の成功・復元は *.integration.test.ts で確かめる）。
 */
async function fixtureBytes(url: string): Promise<ArrayBuffer> {
  return (await fetch(url)).arrayBuffer();
}

function newService(kit: ServiceKit): MatchTableImportService {
  const parser = new SheetJsMatchTableFileParser(
    () => loadSheetJsModule(() => import('@vendor/sheetjs/xlsx.mini.min.js')),
    new ImportTextDecoder(),
    new ImportHeaderResolver(),
    { maxBytes: DEFAULT_MAX_IMPORT_BYTES },
    kit.logger,
  );
  return new MatchTableImportService(
    parser,
    new MatchTableImportValidator(),
    kit.repository,
    kit.gateway,
    kit.executor,
    kit.undo,
    kit.logger,
    () => new Date('2026-12-03T10:00:00.000Z'),
  );
}

function textBytes(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

function codesOf(issues: readonly { code: string }[]): string[] {
  return issues.map((issue) => issue.code);
}

afterEach(async () => {
  await disposeServiceKits();
});

describe('MatchTableImportService.analyze', () => {
  it.each([
    ['UTF-8 CSV', 'match-table-utf8.csv', utf8CsvUrl],
    ['Shift_JIS CSV', 'match-table-sjis.csv', sjisCsvUrl],
    ['xlsx', 'match-table.xlsx', xlsxUrl],
  ])('analyze_%s_returnsCommittableNewPreviewWithThreeRounds', async (_label, fileName, url) => {
    const kit = createServiceKit('test/import-service');
    const preview = await newService(kit).analyze({ fileName, bytes: await fixtureBytes(url) }, buildSnapshot({ specs: null }));
    expect(preview.canCommit).toBe(true);
    expect(preview.mode).toBe('New');
    expect(preview.existing).toBeNull();
    expect(preview.report.errors).toEqual([]);
    expect(preview.report.warnings).toEqual([]);
    expect(preview.report.summary).toEqual({ rowCount: 6, roundCount: 3, usedCourtCount: 2, rosterCount: 8 });
    expect(preview.report.matchTable?.roundCount()).toBe(3);
    expect(preview.fileName).toBe(fileName);
  });

  it('analyze_allThreeFormats_produceSameMatchTable', async () => {
    const kit = createServiceKit('test/import-service');
    const service = newService(kit);
    const snapshot = buildSnapshot({ specs: null });
    const tables = await Promise.all(
      [
        ['a.csv', utf8CsvUrl],
        ['b.csv', sjisCsvUrl],
        ['c.xlsx', xlsxUrl],
      ].map(async ([fileName, url]) => (await service.analyze({ fileName: fileName!, bytes: await fixtureBytes(url!) }, snapshot)).report.matchTable),
    );
    const flatten = (table: (typeof tables)[number]): string[] =>
      table!.matches.map((match) => `${match.round.value}${match.court.letter}:${match.participants().map((name) => name.value).join('/')}`);
    expect(flatten(tables[1])).toEqual(flatten(tables[0]));
    expect(flatten(tables[2])).toEqual(flatten(tables[0]));
  });

  it('analyze_whenMatchTableExists_returnsOverwritePreviewWithExistingInfo', async () => {
    const kit = createServiceKit('test/import-service');
    const snapshot = buildSnapshot();
    const preview = await newService(kit).analyze({ fileName: 'a.csv', bytes: await fixtureBytes(utf8CsvUrl) }, snapshot);
    expect(preview.mode).toBe('Overwrite');
    expect(preview.existing).toEqual({ roundCount: 3, updatedAt: snapshot.event.matchTableUpdatedAt });
    expect(preview.canCommit).toBe(true);
  });

  it('analyze_whenEventRosterDiffersFromFile_doesNotCompareAndHasNoRosterWarnings', async () => {
    const kit = createServiceKit('test/import-service');
    const snapshot = buildSnapshot({ specs: null, roster: buildRoster(['山田', '佐藤', '田中'], [['田中', 2]]) });
    const preview = await newService(kit).analyze({ fileName: 'a.csv', bytes: await fixtureBytes(utf8CsvUrl) }, snapshot);
    expect(preview.canCommit).toBe(true);
    expect(preview.report.warnings).toEqual([]);
    expect(preview.report.summary.rosterCount).toBe(8);
  });

  it.each([
    ['100名ちょうど', 100, true],
    ['101名', 101, false],
  ])('analyze_%sOfPlayers_decidesRosterLimit', async (_label, playerCount, expectedCommit) => {
    const kit = createServiceKit('test/import-service');
    const slots = Array.from({ length: Math.ceil(playerCount / 4) * 4 }, (_unused, index) =>
      index < playerCount ? `選手${String(index + 1).padStart(3, '0')}` : 'OPEN',
    );
    const lines = Array.from(
      { length: slots.length / 4 },
      (_unused, round) => `${round + 1},A,${slots[round * 4]}・${slots[round * 4 + 1]},${slots[round * 4 + 2]}・${slots[round * 4 + 3]}`,
    );
    const csv = ['ラウンド,コート,ペア1,ペア2', ...lines].join('\n');
    const preview = await newService(kit).analyze({ fileName: 'a.csv', bytes: textBytes(csv) }, buildSnapshot({ specs: null }));
    expect(preview.report.summary.rosterCount).toBe(playerCount);
    expect(preview.canCommit).toBe(expectedCommit);
    expect(codesOf(preview.report.errors).includes('ROSTER_TOO_LARGE')).toBe(!expectedCommit);
  });

  it('analyze_invalidContentCsv_returnsAllErrorsAndCannotCommit', async () => {
    const kit = createServiceKit('test/import-service');
    const preview = await newService(kit).analyze({ fileName: 'invalid.csv', bytes: await fixtureBytes(invalidCsvUrl) }, buildSnapshot({ specs: null }));
    expect(preview.canCommit).toBe(false);
    expect(preview.report.matchTable).toBeNull();
    const codes = codesOf(preview.report.errors);
    expect(codes).toEqual(expect.arrayContaining(['ROUND_INVALID', 'COURT_INVALID', 'PAIR_NOT_TWO_NAMES', 'COURT_DUPLICATE', 'ROUND_MISSING']));
  });

  it('analyze_courtBeyondSettings_returnsCourtOverLimitError', async () => {
    const kit = createServiceKit('test/import-service');
    const oneCourt = buildEvent({ settings: EventSettings.of(TimeOfDay.of(19, 25), 8, 1) });
    const snapshot = EventSnapshot.of(oneCourt, null);
    const preview = await newService(kit).analyze({ fileName: 'a.csv', bytes: await fixtureBytes(utf8CsvUrl) }, snapshot);
    expect(preview.canCommit).toBe(false);
    expect(codesOf(preview.report.errors)).toContain('COURT_OVER_LIMIT');
  });

  it('analyze_missingColumns_returnsParseFailurePreviewWithZeroSummary', async () => {
    const kit = createServiceKit('test/import-service');
    const preview = await newService(kit).analyze({ fileName: 'a.csv', bytes: textBytes('ラウンド,ペア1\n1,山田・佐藤\n') }, buildSnapshot({ specs: null }));
    expect(preview.canCommit).toBe(false);
    expect(codesOf(preview.report.errors)).toEqual(['MISSING_COLUMN', 'MISSING_COLUMN']);
    expect(preview.report.summary).toEqual({ rowCount: 0, roundCount: 0, usedCourtCount: 0, rosterCount: 0 });
    expect(preview.report.matchTable).toBeNull();
  });

  it('analyze_unsupportedFile_returnsFileUnsupportedErrorAndKeepsOverwriteMode', async () => {
    const kit = createServiceKit('test/import-service');
    const preview = await newService(kit).analyze({ fileName: 'a.xls', bytes: textBytes('x') }, buildSnapshot());
    expect(codesOf(preview.report.errors)).toEqual(['FILE_UNSUPPORTED']);
    expect(preview.canCommit).toBe(false);
    expect(preview.mode).toBe('Overwrite');
  });

  it('analyze_headerOnlyFile_returnsEmptyFileError', async () => {
    const kit = createServiceKit('test/import-service');
    const preview = await newService(kit).analyze({ fileName: 'a.csv', bytes: textBytes('ラウンド,コート,ペア1,ペア2\n') }, buildSnapshot({ specs: null }));
    expect(codesOf(preview.report.errors)).toEqual(['EMPTY_FILE']);
    expect(preview.canCommit).toBe(false);
  });

  it('analyze_doesNotWriteAndKeepsUndoRegistryEmpty', async () => {
    const kit = createServiceKit('test/import-service');
    await newService(kit).analyze({ fileName: 'a.csv', bytes: await fixtureBytes(utf8CsvUrl) }, buildSnapshot());
    expect(kit.undo.pending(new Date('2026-12-03T10:00:01.000Z'))).toBeNull();
    expect(kit.sink.includes('admin_')).toBe(false);
  });
});

async function previewOf(kit: ServiceKit, fileUrl: string, specs: null | undefined): Promise<ImportPreview> {
  return newService(kit).analyze({ fileName: 'a.csv', bytes: await fixtureBytes(fileUrl) }, buildSnapshot(specs === null ? { specs: null } : {}));
}

describe('MatchTableImportService.commit（保存前の拒否・読み取り失敗）', () => {
  it('commit_whenPreviewCannotCommit_throwsPlainError', async () => {
    const kit = createServiceKit('test/import-service');
    const preview = await previewOf(kit, invalidCsvUrl, null);
    await expect(newService(kit).commit(TEAM, preview, true)).rejects.toThrow('取込できない');
  });

  it('commit_overwriteWithoutConfirmation_throwsPlainErrorBeforeAnyAccess', async () => {
    const kit = createServiceKit('test/import-service');
    const preview = await previewOf(kit, utf8CsvUrl, undefined);
    expect(preview.mode).toBe('Overwrite');
    const rejection = newService(kit).commit(TEAM, preview, false);
    await expect(rejection).rejects.toThrow('上書きの確認');
    await expect(rejection).rejects.not.toBeInstanceOf(AdminOperationError);
    expect(kit.undo.pending(new Date('2026-12-03T10:00:01.000Z'))).toBeNull();
  });

  it('commit_whenPreviousTableCannotBeRead_throwsCommunicationAndRegistersNoUndo', async () => {
    const kit = createServiceKit('test/import-service');
    const preview = await previewOf(kit, utf8CsvUrl, undefined);
    const error = await newService(kit).commit(TEAM, preview, true).catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(AdminOperationError);
    expect((error as AdminOperationError).kind).toBe('Communication');
    expect(kit.undo.pending(new Date('2026-12-03T10:00:01.000Z'))).toBeNull();
    expect(kit.sink.includes('[ERROR]')).toBe(true);
  }, 30_000);

  it('commit_newImportWhenPreviousTableCannotBeRead_throwsCommunicationWithoutWriting', async () => {
    const kit = createServiceKit('test/import-service');
    const preview = await previewOf(kit, utf8CsvUrl, null);
    expect(preview.mode).toBe('New');
    const error = await newService(kit).commit(TEAM, preview, false).catch((cause: unknown) => cause);
    expect((error as AdminOperationError).kind).toBe('Communication');
    expect(kit.sink.includes('試合表を取り込みました')).toBe(false);
  }, 30_000);
});
