import { describe, expect, it } from 'vitest';
import { DevOperationError, type DevOperationErrorKind } from '@/application/dev/dev-operation-error';

const ALL_KINDS: readonly DevOperationErrorKind[] = [
  'DevPinRejected',
  'DevLocked',
  'TeamIdTaken',
  'TeamIdReserved',
  'TeamNotFound',
  'Validation',
  'ConfirmMismatch',
  'Communication',
  'ServiceUnavailable',
  'Unexpected',
];

describe('DevOperationError', () => {
  it('constructor_forEveryKind_hasDistinctNonEmptyMessage', () => {
    const messages = new Set(ALL_KINDS.map((kind) => new DevOperationError(kind).message));
    expect(messages.size).toBe(ALL_KINDS.length);
    for (const message of messages) {
      expect(message.length).toBeGreaterThan(0);
    }
  });

  it('constructor_withRetryAfter_keepsSeconds', () => {
    const error = new DevOperationError('DevLocked', 30);
    expect(error.kind).toBe('DevLocked');
    expect(error.retryAfterSeconds).toBe(30);
    expect(error.name).toBe('DevOperationError');
    expect(error).toBeInstanceOf(Error);
  });

  it('constructor_withoutRetryAfter_leavesItUndefined', () => {
    expect(new DevOperationError('TeamNotFound').retryAfterSeconds).toBeUndefined();
  });
});