import { describe, expect, it } from 'vitest';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import { describeLogin } from '@/presentation/admin/login-state';

const NOW = new Date('2026-12-05T10:00:00.000Z');
const VALID_PIN = 'abcdefgh';

function model(change: Partial<AdminSessionModel> = {}): AdminSessionModel {
  return { state: 'LoggedOut', lockedUntil: null, remainingAttempts: null, notice: null, ...change };
}

describe('describeLogin: 通常', () => {
  it('describeLogin_initialAndValidPin_hasNoMessageAndCanSubmit', () => {
    expect(describeLogin(model(), NOW, VALID_PIN, false)).toEqual({ message: null, severity: null, lockSeconds: 0, canSubmit: true });
  });

  it('describeLogin_pinShorterThanEight_cannotSubmit', () => {
    expect(describeLogin(model(), NOW, 'abcdefg', false).canSubmit).toBe(false);
    expect(describeLogin(model(), NOW, '', false).canSubmit).toBe(false);
  });

  it('describeLogin_pinOfExactlyEight_canSubmit', () => {
    expect(describeLogin(model(), NOW, '12345678', false).canSubmit).toBe(true);
  });

  it('describeLogin_verifying_cannotSubmit', () => {
    expect(describeLogin(model({ state: 'Verifying' }), NOW, VALID_PIN, false).canSubmit).toBe(false);
  });
});

describe('describeLogin: 失敗・通知・通信エラー', () => {
  it('describeLogin_withRemainingAttempts_showsRemainingCountMessage', () => {
    const result = describeLogin(model({ remainingAttempts: 3 }), NOW, VALID_PIN, false);
    expect(result.message).toBe('PINが正しくありません（あと3回で60秒間ロックされます）');
    expect(result.severity).toBe('error');
  });

  it('describeLogin_pinRejectedNotice_showsReloginMessageAsInfo', () => {
    const result = describeLogin(model({ notice: 'PinRejected' }), NOW, '', false);
    expect(result.message).toBe('PINが確認できませんでした。再度入力してください');
    expect(result.severity).toBe('info');
  });

  it('describeLogin_communicationError_showsConnectionMessage', () => {
    const result = describeLogin(model(), NOW, VALID_PIN, true);
    expect(result.message).toBe('接続できませんでした。通信を確認して再試行してください');
    expect(result.severity).toBe('error');
    expect(result.canSubmit).toBe(true);
  });

  it('describeLogin_noticeAndRemainingAttempts_prefersNotice', () => {
    expect(describeLogin(model({ notice: 'PinRejected', remainingAttempts: 2 }), NOW, VALID_PIN, false).message).toBe(
      'PINが確認できませんでした。再度入力してください',
    );
  });
});

describe('describeLogin: ロック', () => {
  const locked = (seconds: number): AdminSessionModel => model({ state: 'Locked', lockedUntil: new Date(NOW.getTime() + seconds * 1000) });

  it('describeLogin_locked_showsSecondsAndDisablesSubmitEvenWithValidPin', () => {
    const result = describeLogin(locked(60), NOW, VALID_PIN, false);
    expect(result).toEqual({
      message: 'PINの入力に複数回失敗したため、60秒後に再試行してください',
      severity: 'error',
      lockSeconds: 60,
      canSubmit: false,
    });
  });

  it('describeLogin_locked_roundsRemainingSecondsUp', () => {
    expect(describeLogin(model({ state: 'Locked', lockedUntil: new Date(NOW.getTime() + 1500) }), NOW, VALID_PIN, false).lockSeconds).toBe(2);
  });

  it('describeLogin_lockedPastDeadline_showsZeroSecondsAndStillCannotSubmit', () => {
    const result = describeLogin(model({ state: 'Locked', lockedUntil: new Date(NOW.getTime() - 5000) }), NOW, VALID_PIN, false);
    expect(result.lockSeconds).toBe(0);
    expect(result.canSubmit).toBe(false);
  });

  it('describeLogin_lockedWithoutDeadline_showsZeroSeconds', () => {
    expect(describeLogin(model({ state: 'Locked' }), NOW, VALID_PIN, false).lockSeconds).toBe(0);
  });
});
