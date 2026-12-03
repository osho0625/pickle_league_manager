import { describe, expect, it } from 'vitest';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import type { RawMatchRow } from '@/domain/match-table-import/raw-match-row';
import { RosterExtractor } from '@/domain/event/roster-extractor';
import { EventSettings } from '@/domain/schedule/event-settings';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import { EVENT_ID } from '../../support/domain-builders';

const validator = new MatchTableImportValidator();

/** ファイルの行番号はヘッダー行が 1 なので、データ行は 2 から始まる。 */
function row(rowNumber: number, round: string, court: string, pair1: string, pair2: string): RawMatchRow {
  return { rowNumber, round, court, pair1, pair2 };
}

const VALID_ROWS: readonly RawMatchRow[] = [
  row(2, '1', 'A', '山田・佐藤', '鈴木・高橋'),
  row(3, '1', 'B', '田中・伊藤', '渡辺・中村'),
  row(4, '2', 'A', '山田・鈴木', '田中・渡辺'),
];

function issueCodes(issues: readonly ImportIssue[]): string[] {
  return issues.map((issue) => issue.code);
}

function validate(rows: readonly RawMatchRow[], settings: EventSettings = EventSettings.DEFAULT) {
  return validator.validate(EVENT_ID, rows, settings);
}

describe('MatchTableImportValidator.validate: 正常系', () => {
  it('validate_withValidRows_returnsTableWithoutIssues', () => {
    const report = validate(VALID_ROWS);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.canImport()).toBe(true);
    expect(report.summary).toEqual({ rowCount: 3, roundCount: 2, usedCourtCount: 2, rosterCount: 8 });
    expect(report.matchTable?.matches.map((m) => `${m.round.value}${m.court.letter}`)).toEqual(['1A', '1B', '2A']);
    expect(report.matchTable?.eventId).toBe(EVENT_ID);
  });

  it('validate_withValidRows_buildsPairsFromCells', () => {
    const table = validate(VALID_ROWS).matchTable;
    expect(table?.matches[0]?.pair2.names().map((n) => n.value)).toEqual(['鈴木', '高橋']);
  });

  it('validate_withUnorderedRows_sortsMatchesByRoundAndCourt', () => {
    const report = validate([VALID_ROWS[2] as RawMatchRow, VALID_ROWS[1] as RawMatchRow, VALID_ROWS[0] as RawMatchRow]);
    expect(report.matchTable?.matches.map((m) => `${m.round.value}${m.court.letter}`)).toEqual(['1A', '1B', '2A']);
  });

  it('validate_withFullWidthRoundAndCourtAndLowerCase_normalizes', () => {
    const report = validate([row(2, '１', 'ａ', '山田・佐藤', '鈴木・高橋')]);
    expect(report.errors).toEqual([]);
    expect(report.matchTable?.matches[0]?.court.letter).toBe('A');
  });

  it('validate_withThirtyRounds_isAcceptedAtUpperBound', () => {
    const rows = Array.from({ length: 30 }, (_, i) => row(i + 2, String(i + 1), 'A', 'a1・a2', 'b1・b2'));
    const report = validate(rows);
    expect(report.errors).toEqual([]);
    expect(report.summary.roundCount).toBe(30);
  });
});

describe('MatchTableImportValidator.validate: ファイル全体', () => {
  it('validate_withNoRows_returnsEmptyFileOnly', () => {
    const report = validate([]);
    expect(report.errors).toEqual([{ rowNumber: null, column: null, code: 'EMPTY_FILE' }]);
    expect(report.warnings).toEqual([]);
    expect(report.matchTable).toBeNull();
    expect(report.canImport()).toBe(false);
    expect(report.summary).toEqual({ rowCount: 0, roundCount: 0, usedCourtCount: 0, rosterCount: 0 });
  });

  it('validate_withMissingMiddleRound_returnsRoundMissing', () => {
    const report = validate([row(2, '1', 'A', 'a・b', 'c・d'), row(3, '3', 'A', 'a・b', 'c・d')]);
    expect(report.errors).toEqual([{ rowNumber: null, column: 'ラウンド', code: 'ROUND_MISSING', params: { round: 2 } }]);
  });

  it('validate_withRoundsNotStartingAtOne_returnsRoundMissingForRoundOne', () => {
    const report = validate([row(2, '2', 'A', 'a・b', 'c・d')]);
    expect(report.errors).toEqual([{ rowNumber: null, column: 'ラウンド', code: 'ROUND_MISSING', params: { round: 1 } }]);
  });

  it('validate_withSameCourtTwiceInRound_flagsLaterRow', () => {
    const report = validate([row(2, '1', 'A', 'a・b', 'c・d'), row(3, '1', 'A', 'e・f', 'g・h')]);
    expect(report.errors).toEqual([{ rowNumber: 3, column: 'コート', code: 'COURT_DUPLICATE' }]);
  });

  it('validate_withSameCourtInDifferentRounds_hasNoDuplicate', () => {
    const report = validate([row(2, '1', 'A', 'a・b', 'c・d'), row(3, '2', 'A', 'a・b', 'c・d')]);
    expect(issueCodes(report.errors)).toEqual([]);
  });
});

describe('MatchTableImportValidator.validate: ラウンド・コート欄', () => {
  it.each(['0', 'abc', '', '-1', '1.5', '1a'])('validate_withRound%j_returnsRoundInvalidWithRowAndColumn', (round) => {
    const report = validate([row(5, round, 'A', 'a・b', 'c・d')]);
    expect(report.errors).toContainEqual({ rowNumber: 5, column: 'ラウンド', code: 'ROUND_INVALID' });
  });

  it.each(['31', '99999999999'])('validate_withRound%s_returnsRoundTooLarge', (round) => {
    const report = validate([row(2, round, 'A', 'a・b', 'c・d')]);
    expect(report.errors).toContainEqual({ rowNumber: 2, column: 'ラウンド', code: 'ROUND_TOO_LARGE' });
  });

  it('validate_withInvalidCourt_returnsCourtInvalidAtRowThree', () => {
    const report = validate([VALID_ROWS[0] as RawMatchRow, row(3, '1', 'Z', '田中・伊藤', '渡辺・中村')]);
    expect(report.errors).toEqual([{ rowNumber: 3, column: 'コート', code: 'COURT_INVALID' }]);
  });

  it('validate_withCourtBeyondSettingsCourtCount_returnsCourtOverLimit', () => {
    const settings = EventSettings.of(TimeOfDay.of(19, 25), 8, 2);
    const report = validate([row(2, '1', 'C', 'a・b', 'c・d')], settings);
    expect(report.errors).toEqual([{ rowNumber: 2, column: 'コート', code: 'COURT_OVER_LIMIT', params: { courtCount: 2 } }]);
  });

  it('validate_withCourtEqualToSettingsCourtCount_isAccepted', () => {
    const settings = EventSettings.of(TimeOfDay.of(19, 25), 8, 2);
    expect(validate([row(2, '1', 'B', 'a・b', 'c・d')], settings).errors).toEqual([]);
  });
});

describe('MatchTableImportValidator.validate: ペアセル', () => {
  const names = (report: ReturnType<typeof validate>): (string | null)[] =>
    (report.matchTable?.matches[0]?.pair1.slots() ?? []).map((slot) => slot.name()?.value ?? null);

  it.each([
    ['中黒', '山田・佐藤'],
    ['スラッシュ', '山田/佐藤'],
    ['全角スラッシュ', '山田／佐藤'],
    ['カンマ', '山田,佐藤'],
    ['全角カンマ', '山田，佐藤'],
    ['読点', '山田、佐藤'],
    ['区切り前後の空白', ' 山田 ・ 佐藤 '],
  ])('validate_withSeparator%s_splitsIntoTwoNames', (_label, cell) => {
    const report = validate([row(2, '1', 'A', cell, '鈴木・高橋')]);
    expect(report.errors).toEqual([]);
    expect(names(report)).toEqual(['山田', '佐藤']);
  });

  it.each(['OPEN', 'open', 'ＯＰＥＮ', ' Open '])('validate_withSingleOpenToken%j_makesBothSlotsOpen', (cell) => {
    const report = validate([row(2, '1', 'A', cell, '鈴木・高橋')]);
    expect(report.errors).toEqual([]);
    expect(names(report)).toEqual([null, null]);
    expect(report.matchTable?.matches[0]?.pair1.isFullyOpen()).toBe(true);
  });

  it('validate_withOpenOnOneSide_makesOnlyThatSlotOpen', () => {
    const report = validate([row(2, '1', 'A', '山田・OPEN', 'open/高橋')]);
    expect(names(report)).toEqual(['山田', null]);
    expect(report.matchTable?.matches[0]?.pair2.names().map((n) => n.value)).toEqual(['高橋']);
  });

  it('validate_withOpenOpenCell_makesBothSlotsOpen', () => {
    const report = validate([row(2, '1', 'A', 'OPEN・OPEN', '鈴木・高橋')]);
    expect(names(report)).toEqual([null, null]);
  });

  it.each([
    ['名前1件', '山田'],
    ['名前3件', '山田・佐藤・鈴木'],
    ['空セル', ''],
    ['区切りのみ', '・'],
    ['空白のみ', '   '],
  ])('validate_withPairCell%s_returnsPairNotTwoNamesOnPair1', (_label, cell) => {
    const report = validate([row(7, '1', 'A', cell, '鈴木・高橋')]);
    expect(report.errors).toEqual([{ rowNumber: 7, column: 'ペア1', code: 'PAIR_NOT_TWO_NAMES' }]);
    expect(report.matchTable).toBeNull();
  });

  it('validate_withInvalidPair2_reportsPair2Column', () => {
    const report = validate([row(4, '1', 'A', '山田・佐藤', '高橋')]);
    expect(report.errors).toEqual([{ rowNumber: 4, column: 'ペア2', code: 'PAIR_NOT_TWO_NAMES' }]);
  });

  it('validate_withTooLongName_returnsNameInvalidWithReason', () => {
    const report = validate([row(2, '1', 'A', `${'あ'.repeat(21)}・佐藤`, '鈴木・高橋')]);
    expect(report.errors).toEqual([{ rowNumber: 2, column: 'ペア1', code: 'NAME_INVALID', params: { reason: 'TOO_LONG' } }]);
  });

  it('validate_withForbiddenCharInSecondName_returnsNameInvalidWithReason', () => {
    const report = validate([row(2, '1', 'A', '山田・佐<藤', '鈴木・高橋')]);
    expect(report.errors).toEqual([{ rowNumber: 2, column: 'ペア1', code: 'NAME_INVALID', params: { reason: 'INVALID_CHAR' } }]);
  });

  it('validate_withEmptyNameAfterNormalization_isTreatedAsMissingName', () => {
    const report = validate([row(2, '1', 'A', '山田　・　', '鈴木・高橋')]);
    expect(issueCodes(report.errors)).toEqual(['PAIR_NOT_TWO_NAMES']);
  });
});

describe('MatchTableImportValidator.validate: 警告', () => {
  it('validate_withNamesAnywhere_doesNotWarnAboutRosterMembership', () => {
    const rows = [
      row(2, '1', 'A', '山田・佐藤', '鈴木・名簿外'),
      row(3, '2', 'A', '名簿外・山田', '鈴木・高橋'),
    ];
    const report = validate(rows);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.canImport()).toBe(true);
  });

  it('validate_withAnyRows_neverReturnsRemovedRosterIssueCodes', () => {
    const codes = issueCodes([...validate(VALID_ROWS).warnings, ...validate([row(2, '1', 'A', '甘・乙', '甘・丙')]).warnings]);
    expect(codes).not.toContain('NAME_NOT_IN_ROSTER');
    expect(codes).not.toContain('ROSTER_EMPTY_SKIPPED');
  });

  it('validate_withSameNameTwiceInRound_returnsDuplicateWarningOnceAtSecondOccurrence', () => {
    const rows = [row(2, '1', 'A', '山田・佐藤', '鈴木・高橋'), row(3, '1', 'B', '田中・山田', '山田・伊藤')];
    const report = validate(rows);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([
      { rowNumber: 3, column: 'ペア1', code: 'NAME_DUPLICATE_IN_ROUND', params: { round: 1, name: '山田' } },
    ]);
    expect(report.canImport()).toBe(true);
  });

  it('validate_withSameNameInDifferentRounds_doesNotWarnDuplicate', () => {
    const report = validate(VALID_ROWS);
    expect(issueCodes(report.warnings)).not.toContain('NAME_DUPLICATE_IN_ROUND');
  });

  it('validate_withSameNameTwiceInSamePair_returnsDuplicateWarning', () => {
    const report = validate([row(2, '1', 'A', '山田・山田', '鈴木・高橋')]);
    expect(issueCodes(report.warnings)).toContain('NAME_DUPLICATE_IN_ROUND');
  });

  it('validate_withOpenSlots_doesNotCountOpenAsDuplicate', () => {
    const rows = [row(2, '1', 'A', 'OPEN', 'OPEN'), row(3, '1', 'B', 'OPEN', '山田・佐藤')];
    const report = validate(rows);
    expect(report.warnings).toEqual([]);
  });
});

/** 名前が `count` 人になる行を作る（1行に4名。コートは A〜F、ラウンドは1から連続）。 */
function rowsWithPlayers(count: number): RawMatchRow[] {
  const names = Array.from({ length: count }, (_, index) => `選手${index + 1}`);
  const rows: RawMatchRow[] = [];
  for (let start = 0; start < count; start += 4) {
    const slice = [...names.slice(start, start + 4)];
    while (slice.length < 4) {
      slice.push('OPEN');
    }
    rows.push(row(rows.length + 2, String(rows.length + 1), 'A', `${slice[0]}・${slice[1]}`, `${slice[2]}・${slice[3]}`));
  }
  return rows;
}

describe('MatchTableImportValidator.validate: 出場者の上限と人数', () => {
  it('validate_withExactlyHundredPlayers_isAcceptedWithRosterCount100', () => {
    const report = validate(rowsWithPlayers(100));
    expect(report.errors).toEqual([]);
    expect(report.summary.rosterCount).toBe(100);
    expect(report.canImport()).toBe(true);
  });

  it('validate_withHundredAndOnePlayers_returnsRosterTooLargeWithCountAndMax', () => {
    const report = validate(rowsWithPlayers(101));
    expect(report.errors).toEqual([{ rowNumber: null, column: null, code: 'ROSTER_TOO_LARGE', params: { count: 101, max: 100 } }]);
    expect(report.summary.rosterCount).toBe(101);
    expect(report.canImport()).toBe(false);
    expect(report.matchTable).toBeNull();
  });

  it('validate_withNinetyNinePlayers_isAccepted', () => {
    expect(validate(rowsWithPlayers(99)).errors).toEqual([]);
  });

  it('validate_withTooManyPlayersAndOtherErrors_reportsBothInOneValidation', () => {
    const rows = [...rowsWithPlayers(101), row(200, 'x', 'A', 'a・b', 'c・d')];
    const codes = issueCodes(validate(rows).errors);
    expect(codes).toContain('ROSTER_TOO_LARGE');
    expect(codes).toContain('ROUND_INVALID');
  });

  it('validate_withSamePlayerInManyRows_countsEachPlayerOnce', () => {
    expect(validate(VALID_ROWS).summary.rosterCount).toBe(8);
  });

  it('validate_withOnlyOpenSlots_hasRosterCountZero', () => {
    expect(validate([row(2, '1', 'A', 'OPEN', 'OPEN')]).summary.rosterCount).toBe(0);
  });

  it('validate_withNoCompleteRows_hasRosterCountZero', () => {
    expect(validate([row(2, 'x', 'A', '山田', '佐藤')]).summary.rosterCount).toBe(0);
  });

  it('validate_withInjectedRosterExtractor_givesSameResultAsDefault', () => {
    const injected = new MatchTableImportValidator(new RosterExtractor());
    expect(injected.validate(EVENT_ID, VALID_ROWS, EventSettings.DEFAULT).summary).toEqual(validate(VALID_ROWS).summary);
  });
});

describe('MatchTableImportValidator.validate: 複数の指摘を一度に返す', () => {
  const rows = [
    row(2, '1', 'A', '山田・佐藤', '鈴木・高橋'),
    row(3, 'x', 'A', '田中', '渡辺・中村'),
    row(4, '3', 'Z', '伊藤・小林', 'ああ・いい'),
    row(5, '4', 'A', 'a<b・c', 'd・e'),
  ];

  it('validate_withManyProblems_reportsAllInRowOrderThenFileLevel', () => {
    const report = validate(rows);
    expect(report.errors).toEqual([
      { rowNumber: 3, column: 'ラウンド', code: 'ROUND_INVALID' },
      { rowNumber: 3, column: 'ペア1', code: 'PAIR_NOT_TWO_NAMES' },
      { rowNumber: 4, column: 'コート', code: 'COURT_INVALID' },
      { rowNumber: 5, column: 'ペア1', code: 'NAME_INVALID', params: { reason: 'INVALID_CHAR' } },
      { rowNumber: null, column: 'ラウンド', code: 'ROUND_MISSING', params: { round: 2 } },
    ]);
  });

  it('validate_withManyProblems_returnsNoTableAndCannotImport', () => {
    const report = validate(rows);
    expect(report.matchTable).toBeNull();
    expect(report.canImport()).toBe(false);
  });

  it('validate_withManyProblems_summarizesRowsAndValidRoundsAndCourts', () => {
    expect(validate(rows).summary).toEqual({ rowCount: 4, roundCount: 4, usedCourtCount: 1, rosterCount: 4 });
  });

  it('validate_withErrorsAndDuplicateNameInRound_stillReportsWarnings', () => {
    const withDuplicate = [...rows, row(6, '1', 'B', '山田・田中', '伊藤・渡辺')];
    expect(issueCodes(validate(withDuplicate).warnings)).toContain('NAME_DUPLICATE_IN_ROUND');
  });
});
