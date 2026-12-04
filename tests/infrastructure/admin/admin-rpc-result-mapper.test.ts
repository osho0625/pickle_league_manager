import { describe, expect, it } from 'vitest';
import type { GatewayErrorCode } from '@/application/admin/ports/admin-command-gateway';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';

const mapper = new AdminRpcResultMapper();
const noValue = (): void => undefined;

const ALL_CODES: readonly GatewayErrorCode[] = [
  'PIN_INVALID',
  'LOCKED',
  'PIN_NOT_SET',
  'VALIDATION',
  'NOT_FOUND',
  'SLOT_NOT_OPEN',
  'NOT_REST_PLAYER',
  'COURT_IN_USE',
  'ROUND_OUT_OF_RANGE',
  'NAME_ALREADY_IN_ROUND',
  'NAME_ABSENT_IN_ROUND',
  'ROSTER_FULL',
  'COMMUNICATION',
  'TIMEOUT',
  'SERVICE_UNAVAILABLE',
  'UNEXPECTED',
];

describe('AdminRpcResultMapper.toResult（成功）', () => {
  it('toResult_withOkTrue_returnsPickedValue', () => {
    const result = mapper.toResult({ ok: true, round_count: 3, current_round_reset: false }, (envelope) => envelope['round_count']);
    expect(result).toEqual({ ok: true, value: 3 });
  });

  it('toResult_withOkTrueAndVoidPick_returnsOkResult', () => {
    expect(mapper.toResult({ ok: true }, noValue)).toEqual({ ok: true, value: undefined });
  });

  it('toResult_whenPickThrows_returnsUnexpected', () => {
    const result = mapper.toResult({ ok: true }, () => {
      throw new Error('形が違う');
    });
    expect(result).toEqual({ ok: false, code: 'UNEXPECTED' });
  });
});

describe('AdminRpcResultMapper.toResult（失敗）', () => {
  it.each(ALL_CODES)('toResult_withKnownCode_%s_keepsCode', (code) => {
    expect(mapper.toResult({ ok: false, code }, noValue)).toEqual({ ok: false, code });
  });

  it('toResult_withPinInvalid_keepsRemainingAttempts', () => {
    expect(mapper.toResult({ ok: false, code: 'PIN_INVALID', remaining_attempts: 4 }, noValue)).toEqual({
      ok: false,
      code: 'PIN_INVALID',
      remainingAttempts: 4,
    });
  });

  it('toResult_withRemainingAttemptsZero_keepsZero', () => {
    const result = mapper.toResult({ ok: false, code: 'PIN_INVALID', remaining_attempts: 0 }, noValue);
    expect(result).toMatchObject({ remainingAttempts: 0 });
  });

  it('toResult_withLocked_keepsRetryAfterSeconds', () => {
    expect(mapper.toResult({ ok: false, code: 'LOCKED', retry_after_seconds: 60 }, noValue)).toEqual({
      ok: false,
      code: 'LOCKED',
      retryAfterSeconds: 60,
    });
  });

  it('toResult_withNonIntegerCounts_dropsThem', () => {
    const result = mapper.toResult({ ok: false, code: 'LOCKED', retry_after_seconds: 1.5, remaining_attempts: '3' }, noValue);
    expect(result).toEqual({ ok: false, code: 'LOCKED' });
  });

  it('toResult_withValidationIssues_keepsWellFormedIssuesAndParams', () => {
    const result = mapper.toResult(
      {
        ok: false,
        code: 'VALIDATION',
        issues: [
          { field: 'matchMinutes', code: 'OUT_OF_RANGE', params: { min: 1, max: 60, ignored: { nested: true } } },
          { field: 'eventName', code: 'REQUIRED' },
        ],
      },
      noValue,
    );
    expect(result).toEqual({
      ok: false,
      code: 'VALIDATION',
      issues: [
        { field: 'matchMinutes', code: 'OUT_OF_RANGE', params: { min: 1, max: 60 } },
        { field: 'eventName', code: 'REQUIRED' },
      ],
    });
  });

  it('toResult_withMalformedIssues_dropsThoseIssuesOnly', () => {
    const result = mapper.toResult(
      {
        ok: false,
        code: 'VALIDATION',
        issues: [{ field: 1, code: 'REQUIRED' }, { field: 'x', code: 'NOT_A_CODE' }, 'text', null, { field: 'ok', code: 'DUPLICATE' }],
      },
      noValue,
    );
    expect(result).toEqual({ ok: false, code: 'VALIDATION', issues: [{ field: 'ok', code: 'DUPLICATE' }] });
  });

  it('toResult_withIssuesNotArray_omitsIssues', () => {
    expect(mapper.toResult({ ok: false, code: 'VALIDATION', issues: 'x' }, noValue)).toEqual({ ok: false, code: 'VALIDATION' });
  });

  it.each(['NAME_ALREADY_IN_ROUND', 'NAME_ABSENT_IN_ROUND'] as const)('toResult_with%s_keepsNameAndRoundsAsConflict', (code) => {
    expect(mapper.toResult({ ok: false, code, name: '佐々木', rounds: [5, 7, 9] }, noValue)).toEqual({
      ok: false,
      code,
      conflict: { name: '佐々木', rounds: [5, 7, 9] },
    });
  });

  it.each([
    ['name が無い', { rounds: [1] }],
    ['name が文字列でない', { name: 5, rounds: [1] }],
    ['rounds が無い', { name: '山田' }],
    ['rounds が配列でない', { name: '山田', rounds: '1' }],
    ['rounds に整数でない値がある', { name: '山田', rounds: [1, 2.5] }],
    ['rounds に数値でない値がある', { name: '山田', rounds: [1, '2'] }],
  ])('toResult_withNameConflictWhere_%s_omitsConflictButKeepsCode', (_label, extra) => {
    expect(mapper.toResult({ ok: false, code: 'NAME_ALREADY_IN_ROUND', ...extra }, noValue)).toEqual({ ok: false, code: 'NAME_ALREADY_IN_ROUND' });
  });

  it('toResult_withRosterFull_doesNotAttachConflictEvenIfNameAndRoundsArePresent', () => {
    expect(mapper.toResult({ ok: false, code: 'ROSTER_FULL', max: 100, name: '山田', rounds: [1] }, noValue)).toEqual({ ok: false, code: 'ROSTER_FULL' });
  });

  it('toResult_withEmptyRounds_keepsEmptyConflictRounds', () => {
    expect(mapper.toResult({ ok: false, code: 'NAME_ABSENT_IN_ROUND', name: '山田', rounds: [] }, noValue)).toEqual({
      ok: false,
      code: 'NAME_ABSENT_IN_ROUND',
      conflict: { name: '山田', rounds: [] },
    });
  });

  it('toResult_withOtherCodeCarryingNameAndRounds_ignoresThem', () => {
    expect(mapper.toResult({ ok: false, code: 'NOT_FOUND', name: '山田', rounds: [1] }, noValue)).toEqual({ ok: false, code: 'NOT_FOUND' });
  });

  it('toResult_withUnknownCode_returnsUnexpected', () => {
    expect(mapper.toResult({ ok: false, code: 'SOMETHING_NEW' }, noValue)).toEqual({ ok: false, code: 'UNEXPECTED' });
  });

  it('toResult_withPrototypeKeyAsCode_returnsUnexpected', () => {
    expect(mapper.toResult({ ok: false, code: 'toString' }, noValue)).toEqual({ ok: false, code: 'UNEXPECTED' });
    expect(mapper.toResult({ ok: false, code: '__proto__' }, noValue)).toEqual({ ok: false, code: 'UNEXPECTED' });
  });

  it('toResult_withMissingCode_returnsUnexpected', () => {
    expect(mapper.toResult({ ok: false }, noValue)).toEqual({ ok: false, code: 'UNEXPECTED' });
  });
});

describe('AdminRpcResultMapper.toResult（想定外の形）', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['文字列', 'ok'],
    ['数値', 1],
    ['配列', [{ ok: true }]],
    ['okがない', {}],
    ['okが文字列', { ok: 'true' }],
  ])('toResult_withUnexpectedShape_%s_returnsUnexpected', (_label, data) => {
    expect(mapper.toResult(data, noValue)).toEqual({ ok: false, code: 'UNEXPECTED' });
  });

  it('toResult_withFailure_doesNotCopyUnknownFieldsIntoResult', () => {
    const result = mapper.toResult({ ok: false, code: 'PIN_INVALID', p_pin: 'secret-pin-123', sql: 'select 1' }, noValue);
    expect(JSON.stringify(result)).not.toContain('secret-pin-123');
    expect(JSON.stringify(result)).not.toContain('select');
  });
});
