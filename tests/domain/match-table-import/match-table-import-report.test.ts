import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import { MatchTableImportReport } from '@/domain/match-table-import/match-table-import-report';
import { buildMatchTable } from '../../support/domain-builders';

const SUMMARY = { rowCount: 6, roundCount: 3, usedCourtCount: 2 };
const ERROR: ImportIssue = { rowNumber: 3, column: 'コート', code: 'COURT_INVALID' };
const WARNING: ImportIssue = { rowNumber: 2, column: 'ペア1', code: 'NAME_NOT_IN_ROSTER', params: { name: '山田' } };

describe('MatchTableImportReport.of', () => {
  it('of_withTableAndNoErrors_keepsAllProperties', () => {
    const table = buildMatchTable();
    const report = MatchTableImportReport.of({ errors: [], warnings: [WARNING], summary: SUMMARY, matchTable: table });
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([WARNING]);
    expect(report.summary).toEqual(SUMMARY);
    expect(report.matchTable).toBe(table);
  });

  it('of_withErrorsAndNoTable_keepsErrors', () => {
    const report = MatchTableImportReport.of({ errors: [ERROR], warnings: [], summary: SUMMARY, matchTable: null });
    expect(report.errors).toEqual([ERROR]);
    expect(report.matchTable).toBeNull();
  });

  it('of_withErrorsAndTable_throwsDomainValidationError', () => {
    expect(() =>
      MatchTableImportReport.of({ errors: [ERROR], warnings: [], summary: SUMMARY, matchTable: buildMatchTable() }),
    ).toThrow(DomainValidationError);
  });
});

describe('MatchTableImportReport.canImport', () => {
  it('canImport_withNoErrorsAndTable_returnsTrue', () => {
    expect(MatchTableImportReport.of({ errors: [], warnings: [], summary: SUMMARY, matchTable: buildMatchTable() }).canImport()).toBe(true);
  });

  it('canImport_withWarningsOnly_returnsTrue', () => {
    expect(
      MatchTableImportReport.of({ errors: [], warnings: [WARNING, WARNING], summary: SUMMARY, matchTable: buildMatchTable() }).canImport(),
    ).toBe(true);
  });

  it('canImport_withErrors_returnsFalse', () => {
    expect(MatchTableImportReport.of({ errors: [ERROR], warnings: [], summary: SUMMARY, matchTable: null }).canImport()).toBe(false);
  });

  it('canImport_withNoErrorsButNoTable_returnsFalse', () => {
    expect(MatchTableImportReport.of({ errors: [], warnings: [], summary: SUMMARY, matchTable: null }).canImport()).toBe(false);
  });
});
