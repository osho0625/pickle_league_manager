import { describe, expect, it } from 'vitest';
import { DataAccessError, type DataAccessErrorKind } from '@/domain/errors/data-access-error';
import { DomainError } from '@/domain/errors/domain-errors';

describe('DataAccessError', () => {
  it.each(['Communication', 'Timeout', 'ServiceUnavailable', 'Unexpected'] as const satisfies readonly DataAccessErrorKind[])(
    'constructor_withKind%s_keepsKindAndMessage',
    (kind) => {
      const error = new DataAccessError(kind, '取得に失敗しました');
      expect(error).toBeInstanceOf(DomainError);
      expect(error).toBeInstanceOf(Error);
      expect(error.kind).toBe(kind);
      expect(error.code).toBe('DATA_ACCESS');
      expect(error.message).toBe('取得に失敗しました');
      expect(error.name).toBe('DataAccessError');
    },
  );

  it('constructor_withCause_keepsCause', () => {
    const cause = new TypeError('network');
    expect(new DataAccessError('Communication', 'm', cause).cause).toBe(cause);
  });

  it('constructor_withNonErrorCause_keepsValue', () => {
    expect(new DataAccessError('Unexpected', 'm', { status: 500 }).cause).toEqual({ status: 500 });
  });

  it('constructor_withoutCause_hasNoCause', () => {
    expect('cause' in new DataAccessError('Timeout', 'm')).toBe(false);
  });
});
