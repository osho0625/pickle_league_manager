import { describe, expect, it } from 'vitest';
import { PracticeUploadResultMapper } from '@/infrastructure/admin/practice-upload-result-mapper';

const mapper = new PracticeUploadResultMapper();

describe('PracticeUploadResultMapper.toUploadResult', () => {
  it.each([true, false])('toUploadResult_withOkCreated%s_returnsSuccess', (created) => {
    expect(mapper.toUploadResult({ ok: true, created })).toEqual({ ok: true, value: { created } });
  });

  it.each(['PIN_INVALID', 'LOCKED', 'PIN_NOT_SET', 'VALIDATION', 'LIMIT_EXCEEDED'] as const)('toUploadResult_withKnownCode%s_returnsFailureWithSameCode', (code) => {
    expect(mapper.toUploadResult({ ok: false, code })).toEqual({ ok: false, code });
  });

  it('toUploadResult_withRemainingAttempts_keepsThem', () => {
    expect(mapper.toUploadResult({ ok: false, code: 'PIN_INVALID', remaining_attempts: 2 })).toEqual({ ok: false, code: 'PIN_INVALID', remainingAttempts: 2 });
    expect(mapper.toUploadResult({ ok: false, code: 'PIN_INVALID', remaining_attempts: 0 })).toEqual({ ok: false, code: 'PIN_INVALID', remainingAttempts: 0 });
  });

  it('toUploadResult_withRetryAfterSeconds_keepsThem', () => {
    expect(mapper.toUploadResult({ ok: false, code: 'LOCKED', retry_after_seconds: 45 })).toEqual({ ok: false, code: 'LOCKED', retryAfterSeconds: 45 });
  });

  it('toUploadResult_withInvalidNumbers_dropsThem', () => {
    expect(mapper.toUploadResult({ ok: false, code: 'LOCKED', retry_after_seconds: -1, remaining_attempts: 1.5 })).toEqual({ ok: false, code: 'LOCKED' });
    expect(mapper.toUploadResult({ ok: false, code: 'LOCKED', retry_after_seconds: '45' })).toEqual({ ok: false, code: 'LOCKED' });
  });

  it.each([
    ['unknownCode', { ok: false, code: 'SOMETHING_NEW' }],
    ['codeMissing', { ok: false }],
    ['codeNotString', { ok: false, code: 7 }],
    ['createdMissing', { ok: true }],
    ['createdNotBoolean', { ok: true, created: 'yes' }],
    ['okMissing', { created: true }],
    ['okNotBoolean', { ok: 'true', created: true }],
    ['null', null],
    ['array', []],
    ['text', 'ok'],
    ['undefined', undefined],
  ])('toUploadResult_with%s_returnsUnexpected', (_label, data) => {
    expect(mapper.toUploadResult(data)).toEqual({ ok: false, code: 'UNEXPECTED' });
  });

  it('toUploadResult_withCommunicationCodesFromServer_returnsUnexpected', () => {
    expect(mapper.toUploadResult({ ok: false, code: 'TIMEOUT' })).toEqual({ ok: false, code: 'UNEXPECTED' });
  });
});

describe('PracticeUploadResultMapper.toRemoveResult', () => {
  it.each([true, false])('toRemoveResult_withOkDeleted%s_returnsSuccess', (deleted) => {
    expect(mapper.toRemoveResult({ ok: true, deleted })).toEqual({ ok: true, value: { deleted } });
  });

  it('toRemoveResult_withFailure_returnsSameAsUpload', () => {
    expect(mapper.toRemoveResult({ ok: false, code: 'PIN_INVALID', remaining_attempts: 1 })).toEqual({ ok: false, code: 'PIN_INVALID', remainingAttempts: 1 });
  });

  it('toRemoveResult_withCreatedInsteadOfDeleted_returnsUnexpected', () => {
    expect(mapper.toRemoveResult({ ok: true, created: true })).toEqual({ ok: false, code: 'UNEXPECTED' });
  });

  it('toRemoveResult_withMalformedData_returnsUnexpected', () => {
    expect(mapper.toRemoveResult(42)).toEqual({ ok: false, code: 'UNEXPECTED' });
  });
});
