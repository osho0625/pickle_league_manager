import { describe, expect, it } from 'vitest';
import { DevOperationError, type DevOperationErrorKind } from '@/application/dev/dev-operation-error';
import { describeLogin, describeOperationError, lockedText, PIN_ADVICE } from '@/presentation/dev/messages';

describe('describeLogin', () => {
  it('describeLogin_success_returnsNull', () => {
    expect(describeLogin({ kind: 'Success' })).toBeNull();
  });
  it('describeLogin_rejected_hasNoRemainingCount', () => {
    const message = describeLogin({ kind: 'Rejected' });
    expect(message?.text).toBe('開発者PINが正しくありません');
    expect(message?.text).not.toMatch(/残り|\d/);
  });
  it('describeLogin_locked_roundsSecondsUpToMinutes', () => {
    expect(describeLogin({ kind: 'Locked', retryAfterSeconds: 60 })?.text).toBe('1分後に再試行してください');
    expect(describeLogin({ kind: 'Locked', retryAfterSeconds: 61 })?.text).toBe('2分後に再試行してください');
    expect(lockedText(0)).toBe('1分後に再試行してください');
  });
  it('describeLogin_notSet_saysNotConfigured', () => {
    expect(describeLogin({ kind: 'NotSet' })?.text).toBe('開発者PINが設定されていません');
  });
  it('describeLogin_communicationError_isError', () => {
    expect(describeLogin({ kind: 'CommunicationError' })?.severity).toBe('error');
  });
});

describe('describeOperationError', () => {
  it('describeOperationError_teamIdProblems_attachToTeamIdField', () => {
    expect(describeOperationError(new DevOperationError('TeamIdTaken')).field).toBe('teamId');
    expect(describeOperationError(new DevOperationError('TeamIdReserved')).field).toBe('teamId');
  });
  it('describeOperationError_otherKinds_attachToForm', () => {
    const kinds: DevOperationErrorKind[] = ['TeamNotFound', 'ConfirmMismatch', 'Validation', 'Communication', 'ServiceUnavailable', 'Unexpected'];
    for (const kind of kinds) {
      const message = describeOperationError(new DevOperationError(kind));
      expect(message.field).toBe('form');
      expect(message.text.length).toBeGreaterThan(0);
    }
  });
  it('describeOperationError_locked_usesMinutes', () => {
    expect(describeOperationError(new DevOperationError('DevLocked', 120)).text).toBe('2分後に再試行してください');
  });
});

describe('PIN_ADVICE', () => {
  it('pinAdvice_mentionsRecommendedLengthAndMinimum', () => {
    expect(PIN_ADVICE).toContain('12文字以上を推奨');
    expect(PIN_ADVICE).toContain('8文字未満は受け付けません');
  });
});
