import { describe, expect, it } from 'vitest';
import { AdminOperationError, fromDataAccessError, fromDomainError, type AdminOperationErrorKind } from '@/application/admin/admin-operation-error';
import { DataAccessError, type DataAccessErrorKind } from '@/domain/errors/data-access-error';
import {
  CourtInUseError,
  DomainError,
  DomainValidationError,
  NotRestPlayerError,
  RoundOutOfRangeError,
  SlotNotFoundError,
  SlotNotOpenError,
} from '@/domain/errors/domain-errors';
import { ref, name } from '../../support/domain-builders';
import { CourtId } from '@/domain/schedule/court-id';

const ALL_KINDS: readonly AdminOperationErrorKind[] = [
  'NotLoggedIn',
  'PinRejected',
  'TokenRejected',
  'Locked',
  'Validation',
  'Conflict',
  'Communication',
  'ServiceUnavailable',
  'Unexpected',
];

describe('AdminOperationError', () => {
  it('constructor_withKindOnly_hasDefaultsAndFixedName', () => {
    const error = new AdminOperationError('Conflict');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('AdminOperationError');
    expect(error.kind).toBe('Conflict');
    expect(error.serviceSuspected).toBe(false);
    expect(error.issues).toBeUndefined();
    expect(error.code).toBeUndefined();
    expect(error.retryAfterSeconds).toBeUndefined();
    expect(error.remainingAttempts).toBeUndefined();
    expect(error.cause).toBeUndefined();
  });

  it('constructor_withAllDetails_keepsEveryDetail', () => {
    const cause = new Error('原因');
    const issues = [{ field: 'courtCount', code: 'OUT_OF_RANGE' as const, params: { min: 1, max: 6 } }];
    const error = new AdminOperationError('Validation', {
      issues,
      code: 'VALIDATION',
      retryAfterSeconds: 42,
      remainingAttempts: 3,
      serviceSuspected: true,
      cause,
    });
    expect(error.issues).toEqual(issues);
    expect(error.code).toBe('VALIDATION');
    expect(error.retryAfterSeconds).toBe(42);
    expect(error.remainingAttempts).toBe(3);
    expect(error.serviceSuspected).toBe(true);
    expect(error.cause).toBe(cause);
  });

  it('constructor_forEveryKind_hasNonEmptyJapaneseMessageWithoutInternalCodes', () => {
    for (const kind of ALL_KINDS) {
      const error = new AdminOperationError(kind, { code: 'UNEXPECTED' });
      expect(error.kind).toBe(kind);
      expect(error.message).toMatch(/[ぁ-んァ-ン一-龥]/u);
      expect(error.message).not.toContain('UNEXPECTED');
      expect(error.message).not.toContain('PIN_');
    }
  });

  it('constructor_forDifferentKinds_hasDifferentMessages', () => {
    const messages = new Set(ALL_KINDS.map((kind) => new AdminOperationError(kind).message));
    expect(messages.size).toBe(ALL_KINDS.length);
  });

  it('constructor_withZeroValuedDetails_keepsZeroInsteadOfDroppingIt', () => {
    const error = new AdminOperationError('PinRejected', { remainingAttempts: 0, retryAfterSeconds: 0 });
    expect(error.remainingAttempts).toBe(0);
    expect(error.retryAfterSeconds).toBe(0);
  });

  it('constructor_withCauseMentioningSecret_doesNotCopyCauseTextIntoMessage', () => {
    const error = new AdminOperationError('Unexpected', { cause: new Error('pin=sb_secret_abcdefghij') });
    expect(error.message).not.toContain('sb_secret_');
  });
});

describe('fromDataAccessError', () => {
  it.each<[DataAccessErrorKind, AdminOperationErrorKind]>([
    ['Communication', 'Communication'],
    ['Timeout', 'Communication'],
    ['ServiceUnavailable', 'ServiceUnavailable'],
    ['Unexpected', 'Unexpected'],
  ])('fromDataAccessError_%s_mapsTo%s', (dataKind, expected) => {
    const cause = new DataAccessError(dataKind, '読み取りに失敗');
    const error = fromDataAccessError(cause);
    expect(error).toBeInstanceOf(AdminOperationError);
    expect(error.kind).toBe(expected);
    expect(error.cause).toBe(cause);
  });

  it('fromDataAccessError_withNonDataAccessError_mapsToUnexpectedAndKeepsCause', () => {
    const cause = new TypeError('想定外');
    const error = fromDataAccessError(cause);
    expect(error.kind).toBe('Unexpected');
    expect(error.cause).toBe(cause);
  });

  it('fromDataAccessError_withNonErrorValue_mapsToUnexpected', () => {
    expect(fromDataAccessError('文字列').kind).toBe('Unexpected');
  });
});

describe('fromDomainError', () => {
  it('fromDomainError_validationError_mapsToValidationWithIssues', () => {
    const cause = new DomainValidationError([{ field: 'playerName', code: 'REQUIRED' }]);
    const error = fromDomainError(cause);
    expect(error.kind).toBe('Validation');
    expect(error.code).toBe('VALIDATION');
    expect(error.issues).toEqual([{ field: 'playerName', code: 'REQUIRED' }]);
    expect(error.cause).toBe(cause);
  });

  it.each([
    ['SlotNotFoundError', new SlotNotFoundError(ref(1, 'A', 0)), 'NOT_FOUND'],
    ['SlotNotOpenError', new SlotNotOpenError(ref(1, 'A', 0)), 'SLOT_NOT_OPEN'],
    ['NotRestPlayerError', new NotRestPlayerError(ref(1, 'A', 0), name('山田')), 'NOT_REST_PLAYER'],
    ['CourtInUseError', new CourtInUseError(CourtId.of('C')), 'COURT_IN_USE'],
    ['RoundOutOfRangeError', new RoundOutOfRangeError(4, 3), 'ROUND_OUT_OF_RANGE'],
  ])('fromDomainError_%s_mapsToConflictWithSameCode', (_label, cause, code) => {
    const error = fromDomainError(cause);
    expect(error.kind).toBe('Conflict');
    expect(error.code).toBe(code);
    expect(error.cause).toBe(cause);
  });

  it('fromDomainError_unknownDomainErrorCode_mapsToUnexpected', () => {
    expect(fromDomainError(new DomainError('constructor', '想定外のコード')).kind).toBe('Unexpected');
  });

  it('fromDomainError_nonDomainError_mapsToUnexpectedAndKeepsCause', () => {
    const cause = new RangeError('想定外');
    const error = fromDomainError(cause);
    expect(error.kind).toBe('Unexpected');
    expect(error.cause).toBe(cause);
  });
});
﻿
describe('AdminOperationError.conflict', () => {
  it('constructor_withConflictDetail_keepsNameAndRounds', () => {
    const error = new AdminOperationError('Conflict', {
      code: 'NAME_ALREADY_IN_ROUND',
      conflict: { name: '佐々木', rounds: [5, 7, 9] },
    });
    expect(error.kind).toBe('Conflict');
    expect(error.code).toBe('NAME_ALREADY_IN_ROUND');
    expect(error.conflict).toEqual({ name: '佐々木', rounds: [5, 7, 9] });
  });

  it('constructor_withoutConflictDetail_leavesConflictUndefinedAndKeepsOtherDetails', () => {
    const error = new AdminOperationError('Conflict', { code: 'NOT_FOUND', retryAfterSeconds: 0 });
    expect(error.conflict).toBeUndefined();
    expect(error.code).toBe('NOT_FOUND');
    expect(error.retryAfterSeconds).toBe(0);
  });

  it('constructor_withEmptyRounds_keepsConflictInsteadOfDroppingIt', () => {
    const error = new AdminOperationError('Conflict', { conflict: { name: '山田', rounds: [] } });
    expect(error.conflict).toEqual({ name: '山田', rounds: [] });
  });

  it('constructor_withConflictDetail_doesNotCopyNameIntoMessage', () => {
    const error = new AdminOperationError('Conflict', { conflict: { name: '山田', rounds: [1] } });
    expect(error.message).not.toContain('山田');
  });
});
