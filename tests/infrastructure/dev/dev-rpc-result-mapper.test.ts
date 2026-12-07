import { describe, expect, it } from 'vitest';
import { DevRpcResultMapper } from '@/infrastructure/dev/dev-rpc-result-mapper';
const mapper = new DevRpcResultMapper();
const noValue = (): void => undefined;
describe('DevRpcResultMapper.toResult', () => {
  it('toResult_withOk_returnsPickedValue', () => {
    expect(mapper.toResult({ ok: true, team_id: 'abc' }, (e) => e['team_id'])).toEqual({ ok: true, value: 'abc' });
  });
  it.each(['DEV_PIN_INVALID', 'DEV_PIN_NOT_SET', 'TEAM_ID_TAKEN', 'TEAM_ID_RESERVED', 'TEAM_NOT_FOUND', 'CONFIRM_MISMATCH', 'VALIDATION'])(
    'toResult_withKnownFailureCode_%s_returnsFailure',
    (code) => {
      expect(mapper.toResult({ ok: false, code }, noValue)).toEqual({
        ok: false,
        code,
      });
    },
  );
  it('toResult_withLocked_keepsRetryAfterSeconds', () => {
    expect(mapper.toResult({ ok: false, code: 'DEV_LOCKED', retry_after_seconds: 600 }, noValue)).toEqual({
      ok: false,
      code: 'DEV_LOCKED',
      retryAfterSeconds: 600,
    });
  });
  it('toResult_withNonIntegerRetryAfter_dropsIt', () => {
    expect(mapper.toResult({ ok: false, code: 'DEV_LOCKED', retry_after_seconds: 1.5 }, noValue)).toEqual({
      ok: false,
      code: 'DEV_LOCKED',
    });
  });
  it.each([null, undefined, 'x', 1, [], {}, { ok: 'yes' }, { ok: false }, { ok: false, code: 'NOPE' }, { ok: false, code: 42 }])(
    'toResult_withMalformedEnvelope_%j_returnsUnexpected',
    (data) => {
      expect(mapper.toResult(data, noValue)).toEqual({
        ok: false,
        code: 'UNEXPECTED',
      });
    },
  );
  it('toResult_whenPickThrows_returnsUnexpectedWithoutLeakingMessage', () => {
    const result = mapper.toResult({ ok: true }, () => {
      throw new Error('secret-detail');
    });
    expect(result).toEqual({ ok: false, code: 'UNEXPECTED' });
  });
});
