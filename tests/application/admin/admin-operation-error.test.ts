import { describe, expect, it } from 'vitest';
import { AdminOperationError, type AdminOperationErrorKind } from '@/application/admin/admin-operation-error';

const ALL_KINDS: readonly AdminOperationErrorKind[] = [
  'NotLoggedIn',
  'PinRejected',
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
