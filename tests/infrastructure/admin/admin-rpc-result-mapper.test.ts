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
