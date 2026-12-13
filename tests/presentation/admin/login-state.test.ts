import { describe, expect, it } from 'vitest';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import { describeLogin, resolveSelectedTeamId } from '@/presentation/admin/login-state';

const NOW = new Date('2026-12-05T10:00:00.000Z');
const VALID_PIN = 'abcdefgh';

function model(change: Partial<AdminSessionModel> = {}): AdminSessionModel {
  return { state: 'LoggedOut', lockedUntil: null, notice: null, ...change };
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

describe('describeLogin: チームの選択', () => {
  it.each([
    ['選んだチームが一覧にある', true, VALID_PIN, true],
    ['選んでいない（案内の行・一覧にない）', false, VALID_PIN, false],
    ['選んでいないとき PIN が正しくても', false, '12345678', false],
    ['選んでいても PIN が7文字', true, 'abcdefg', false],
  ])('describeLogin_teamSelected_%s_decidesCanSubmit', (_label, teamSelected, pin, expected) => {
    expect(describeLogin(model(), NOW, pin, false, { teamSelected }).canSubmit).toBe(expected);
  });

  it('describeLogin_withoutTeamSelected_doesNotCheckTeam', () => {
    expect(describeLogin(model(), NOW, VALID_PIN, false).canSubmit).toBe(true);
    expect(describeLogin(model(), NOW, VALID_PIN, false, {}).canSubmit).toBe(true);
  });

  it.each([
    ['ロック', model({ state: 'Locked', lockedUntil: new Date(NOW.getTime() + 5000) })],
    ['送信中', model({ state: 'Verifying' })],
  ])('describeLogin_teamSelectedButSession%s_cannotSubmit', (_label, session) => {
    expect(describeLogin(session, NOW, VALID_PIN, false, { teamSelected: true }).canSubmit).toBe(false);
  });
});

describe('resolveSelectedTeamId', () => {
  const ids = ['bay-team', 'kpc-yokohama', 'night-owl'];

  it('resolveSelectedTeamId_inputInChoices_returnsInput', () => {
    expect(resolveSelectedTeamId(ids, 'kpc-yokohama')).toBe('kpc-yokohama');
  });

  it('resolveSelectedTeamId_inputNotInChoices_returnsEmpty', () => {
    expect(resolveSelectedTeamId(ids, 'deleted-team')).toBe('');
    expect(resolveSelectedTeamId(ids, 'Bay-Team')).toBe('');
  });

  it('resolveSelectedTeamId_emptyInput_returnsEmpty', () => {
    expect(resolveSelectedTeamId(ids, '')).toBe('');
  });

  it('resolveSelectedTeamId_emptyChoices_returnsEmpty', () => {
    expect(resolveSelectedTeamId([], 'bay-team')).toBe('');
    expect(resolveSelectedTeamId([], '')).toBe('');
  });
});

describe('describeLogin: 失敗・通知・通信エラー', () => {
  it('describeLogin_rejected_showsSameMessageWithoutRevealingTeamExistenceOrRemainingCount', () => {
    const result = describeLogin(model(), NOW, VALID_PIN, false, { teamSelected: true, rejected: true });
    expect(result.message).toBe('チームIDまたはPINが正しくありません');
    expect(result.severity).toBe('error');
    expect(result.message).not.toMatch(/残り|あと\d+回/);
  });

  it('describeLogin_tokenRejectedNotice_showsExpiredMessageAsInfo', () => {
    const result = describeLogin(model({ notice: 'TokenRejected' }), NOW, '', false);
    expect(result.message).toBe('ログインの有効期限が切れました。もう一度ログインしてください');
    expect(result.severity).toBe('info');
  });

  it('describeLogin_communicationError_showsConnectionMessage', () => {
    const result = describeLogin(model(), NOW, VALID_PIN, true);
    expect(result.message).toBe('接続できませんでした。通信を確認して再試行してください');
    expect(result.severity).toBe('error');
    expect(result.canSubmit).toBe(true);
  });

  it('describeLogin_noticeAndRejected_prefersNotice', () => {
    expect(describeLogin(model({ notice: 'TokenRejected' }), NOW, VALID_PIN, false, { rejected: true }).message).toBe(
      'ログインの有効期限が切れました。もう一度ログインしてください',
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
