import { afterEach, describe, expect, it } from 'vitest';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import { describeLogin } from '@/presentation/admin/login-state';
import { LOGIN_SUBMIT_ID, PIN_INPUT_ID, renderLogin, TEAM_ID_INPUT_ID, type LoginProps } from '@/presentation/admin/render-login';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const NOW = new Date('2026-12-05T10:00:00.000Z');
const LOGGED_OUT: AdminSessionModel = { state: 'LoggedOut', lockedUntil: null, notice: null };

function draw(overrides: Partial<LoginProps> & { model?: AdminSessionModel; communicationError?: boolean; rejected?: boolean } = {}): HTMLElement {
  const model = overrides.model ?? LOGGED_OUT;
  const pinInput = overrides.pinInput ?? '';
  const teamIdInput = overrides.teamIdInput ?? 'bay-team';
  const root = mountAdminRoot();
  root.append(
    renderLogin({
      description: overrides.description ?? describeLogin(model, NOW, pinInput, overrides.communicationError ?? false, { teamIdInput, rejected: overrides.rejected ?? false }),
      teamIdInput,
      pinInput,
      showPin: overrides.showPin ?? false,
      verifying: overrides.verifying ?? false,
    }),
  );
  return root;
}

describe('renderLogin: 構成要素', () => {
  it('renderLogin_initial_hasHeadingMaskedInputToggleSubmitAndViewerLink', () => {
    const root = draw();
    expect(pick(root, 'h1').textContent).toBe('運営ログイン');
    const input = pick<HTMLInputElement>(root, `#${PIN_INPUT_ID}`);
    expect(input.type).toBe('password');
    expect(input.autocomplete).toBe('off');
    expect(pick(root, 'button.pin-toggle').textContent).toBe('表示');
    expect(pick(root, `#${LOGIN_SUBMIT_ID}`).textContent).toBe('ログイン');
    expect(pick<HTMLAnchorElement>(root, 'a[href="../"]').textContent).toBe('参加者向けページへ戻る');
  });

  it('renderLogin_initial_hasPracticeLinkToPracticeRouteBelowTheForm', () => {
    const root = draw();
    const link = pick<HTMLAnchorElement>(root, 'a[href="#/practice"]');
    expect(link.textContent).toBe('練習（PINなしで使えます）');
    expect(root.querySelectorAll('a')).toHaveLength(2);
    expect(pick(root, 'form').compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renderLogin_withPracticeLink_keepsLoginFormAndHeadingUnchanged', () => {
    const root = draw({ pinInput: 'abcdefgh' });
    expect(pick(root, 'h1').textContent).toBe('運営ログイン');
    expect(pick(root, 'form').dataset['form']).toBe('login');
    expect(pick(root, 'form').querySelectorAll('a')).toHaveLength(0);
  });

  it('renderLogin_inputIsLabelledForAccessibility', () => {
    const root = draw();
    const labels = Array.from(root.querySelectorAll('label'));
    expect(labels.map((label) => label.htmlFor)).toEqual([TEAM_ID_INPUT_ID, PIN_INPUT_ID]);
    expect(labels[0]!.textContent).toBe('チームID');
    expect(labels[1]!.textContent).toContain('8文字以上');
  });

  it('renderLogin_showPin_usesTextTypeAndHideLabel', () => {
    const root = draw({ showPin: true, pinInput: 'abcdefgh' });
    expect(pick<HTMLInputElement>(root, `#${PIN_INPUT_ID}`).type).toBe('text');
    expect(pick(root, 'button.pin-toggle').textContent).toBe('隠す');
    expect(pick(root, 'button.pin-toggle').getAttribute('aria-pressed')).toBe('true');
  });

  it('renderLogin_teamIdInput_isPlainTextFieldKeepingTheValue', () => {
    const input = pick<HTMLInputElement>(draw({ teamIdInput: 'kpc-team' }), `#${TEAM_ID_INPUT_ID}`);
    expect(input.type).toBe('text');
    expect(input.autocomplete).toBe('off');
    expect(input.value).toBe('kpc-team');
  });

  it('renderLogin_withPinInput_keepsTheValueInTheField', () => {
    expect(pick<HTMLInputElement>(draw({ pinInput: 'abcdefgh' }), `#${PIN_INPUT_ID}`).value).toBe('abcdefgh');
  });

  it('renderLogin_pinValue_isNotWrittenIntoAnyAttributeOrText', () => {
    const root = draw({ pinInput: 'secret-pin-value' });
    expect(root.innerHTML).not.toContain('secret-pin-value');
  });
});

describe('renderLogin: 送信ボタンの状態', () => {
  it('renderLogin_shortPin_disablesSubmit', () => {
    expect(pick<HTMLButtonElement>(draw({ pinInput: 'abc' }), `#${LOGIN_SUBMIT_ID}`).disabled).toBe(true);
  });

  it('renderLogin_invalidTeamId_disablesSubmit', () => {
    expect(pick<HTMLButtonElement>(draw({ pinInput: 'abcdefgh', teamIdInput: 'Bad ID' }), `#${LOGIN_SUBMIT_ID}`).disabled).toBe(true);
  });

  it('renderLogin_validPin_enablesSubmit', () => {
    expect(pick<HTMLButtonElement>(draw({ pinInput: 'abcdefgh' }), `#${LOGIN_SUBMIT_ID}`).disabled).toBe(false);
  });

  it('renderLogin_verifying_showsConfirmingLabelAndDisablesSubmit', () => {
    const root = draw({ pinInput: 'abcdefgh', verifying: true, model: { ...LOGGED_OUT, state: 'Verifying' } });
    const button = pick<HTMLButtonElement>(root, `#${LOGIN_SUBMIT_ID}`);
    expect(button.textContent).toBe('確認中…');
    expect(button.disabled).toBe(true);
  });

  it('renderLogin_submitButton_isAFormSubmitForEnterKey', () => {
    const root = draw({ pinInput: 'abcdefgh' });
    expect(pick<HTMLButtonElement>(root, `#${LOGIN_SUBMIT_ID}`).type).toBe('submit');
    expect(pick(root, 'form').dataset['form']).toBe('login');
  });
});

describe('renderLogin: メッセージ', () => {
  it('renderLogin_noMessage_hidesMessageArea', () => {
    expect(pick(draw(), '#login-message').hidden).toBe(true);
  });

  it('renderLogin_rejected_showsTeamIdOrPinMessageAsAlert', () => {
    const root = draw({ rejected: true, pinInput: 'abcdefgh' });
    const message = pick(root, '#login-message');
    expect(message.hidden).toBe(false);
    expect(message.textContent).toBe('チームIDまたはPINが正しくありません');
    expect(message.getAttribute('role')).toBe('alert');
  });

  it('renderLogin_tokenRejectedNotice_showsReloginMessageAsStatus', () => {
    const root = draw({ model: { ...LOGGED_OUT, notice: 'TokenRejected' } });
    expect(pick(root, '#login-message').textContent).toBe('ログインの有効期限が切れました。もう一度ログインしてください');
    expect(pick(root, '#login-message').getAttribute('role')).toBe('status');
  });

  it('renderLogin_locked_showsCountdownAndDisablesSubmit', () => {
    const model: AdminSessionModel = { state: 'Locked', lockedUntil: new Date(NOW.getTime() + 45_000), notice: null };
    const root = draw({ model, pinInput: 'abcdefgh' });
    expect(pick(root, '#login-message').textContent).toBe('PINの入力に複数回失敗したため、45秒後に再試行してください');
    expect(pick<HTMLButtonElement>(root, `#${LOGIN_SUBMIT_ID}`).disabled).toBe(true);
  });

  it('renderLogin_communicationError_showsConnectionMessage', () => {
    const root = draw({ communicationError: true, pinInput: 'abcdefgh' });
    expect(pick(root, '#login-message').textContent).toBe('接続できませんでした。通信を確認して再試行してください');
  });

  it('renderLogin_messageText_isNotInterpretedAsHtml', () => {
    const root = draw({
      description: { message: '<img src=x onerror="window.__loginPwned = true">', severity: 'error', lockSeconds: 0, canSubmit: true },
    });
    expect(root.querySelector('img')).toBeNull();
    expect(pick(root, '#login-message').textContent).toContain('<img');
  });
});

describe('renderLogin: レイアウト・操作性', () => {
  it('renderLogin_at360px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ pinInput: 'abcdefgh' }))).toBe(true);
  });

  it('renderLogin_at320px_hasNoHorizontalOverflow', () => {
    const root = mountAdminRoot(320);
    root.append(renderLogin({ description: describeLogin(LOGGED_OUT, NOW, 'abcdefgh', false, { teamIdInput: 'bay-team' }), teamIdInput: 'bay-team', pinInput: 'abcdefgh', showPin: false, verifying: false }));
    expect(noHorizontalOverflow(root)).toBe(true);
  });

  it('renderLogin_interactiveControls_haveAtLeast48pxTapHeight', () => {
    const root = draw({ pinInput: 'abcdefgh' });
    for (const selector of [`#${TEAM_ID_INPUT_ID}`, `#${PIN_INPUT_ID}`, 'button.pin-toggle', `#${LOGIN_SUBMIT_ID}`]) {
      expect(sizeOf(pick(root, selector)).height).toBeGreaterThanOrEqual(48);
    }
    expect(sizeOf(pick(root, `#${PIN_INPUT_ID}`)).height).toBeGreaterThanOrEqual(56);
  });
});
