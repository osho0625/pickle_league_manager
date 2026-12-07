import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeDate } from '@/domain/practice/practice-date';

describe('PracticeDate.parse', () => {
  it('parse_withValidDate_succeeds', () => {
    const result = PracticeDate.parse('2026-12-05');
    expect(result.ok && result.value.value).toBe('2026-12-05');
  });

  it('parse_withLeapDay_succeedsOnlyInLeapYear', () => {
    expect(PracticeDate.parse('2028-02-29').ok).toBe(true);
    expect(PracticeDate.parse('2026-02-29').ok).toBe(false);
    expect(PracticeDate.parse('2100-02-29').ok).toBe(false);
    expect(PracticeDate.parse('2000-02-29').ok).toBe(true);
  });

  it.each(['2026-02-30', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00', '2026-01-32'])(
    'parse_withNonexistentDate_%s_returnsInvalidFormat',
    (raw) => {
      expect(PracticeDate.parse(raw)).toEqual({ ok: false, error: { field: 'practiceDate', code: 'INVALID_FORMAT' } });
    },
  );

  it.each(['', '2026/12/05', '2026-1-5', '20261205', '2026-12-05 ', ' 2026-12-05', '２０２６-12-05', '2026-12-05T00:00'])(
    'parse_withBadShape_%s_returnsInvalidFormat',
    (raw) => {
      expect(PracticeDate.parse(raw).ok).toBe(false);
    },
  );
});

describe('PracticeDate.of / equals', () => {
  it('of_withInvalid_throwsDomainValidationError', () => {
    expect(() => PracticeDate.of('2026-02-30')).toThrow(DomainValidationError);
  });

  it('equals_comparesByValue', () => {
    expect(PracticeDate.of('2026-12-05').equals(PracticeDate.of('2026-12-05'))).toBe(true);
    expect(PracticeDate.of('2026-12-05').equals(PracticeDate.of('2026-12-06'))).toBe(false);
  });
});

describe('PracticeDate.compareDesc', () => {
  it('compareDesc_sortsNewestFirst', () => {
    const dates = ['2026-01-05', '2026-12-05', '2025-12-31', '2026-12-04'].map((raw) => PracticeDate.of(raw));
    const sorted = [...dates].sort((x, y) => x.compareDesc(y)).map((d) => d.value);
    expect(sorted).toEqual(['2026-12-05', '2026-12-04', '2026-01-05', '2025-12-31']);
  });

  it('compareDesc_withSameDate_returnsZero', () => {
    expect(PracticeDate.of('2026-12-05').compareDesc(PracticeDate.of('2026-12-05'))).toBe(0);
  });

  it('compareDesc_signsAreOppositeForSwappedArguments', () => {
    const newer = PracticeDate.of('2026-12-05');
    const older = PracticeDate.of('2026-12-04');
    expect(newer.compareDesc(older)).toBeLessThan(0);
    expect(older.compareDesc(newer)).toBeGreaterThan(0);
  });
});