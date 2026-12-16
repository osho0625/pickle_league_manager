import { afterEach, describe, expect, it } from 'vitest';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import type { TeamChoiceStatus } from '@/application/admin/team-choice-service';
import { describeLogin } from '@/presentation/admin/login-state';
import {
  LOGIN_SUBMIT_ID,
  PIN_INPUT_ID,
  TEAM_CHOICE_STATUS_ID,
  TEAM_CHOICES_RELOAD_ID,
  TEAM_SELECTED_ID,
  TEAM_SELECT_ID,
  renderLogin,
  type LoginProps,
  type LoginTeamOption,
} from '@/presentation/admin/render-login';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const NOW = new Date('2026-12-05T10:00:00.000Z');
const LOGGED_OUT: AdminSessionModel = { state: 'LoggedOut', lockedUntil: null, notice: null };
const TEAMS: readonly LoginTeamOption[] = [
  { id: 'bay-team', name: 'ベイチーム' },
  { id: 'kpc-yokohama', name: 'KPC' },
];

interface DrawOptions {
  readonly model?: AdminSessionModel;
  readonly communicationError?: boolean;
  readonly rejected?: boolean;
  readonly pinInput?: string;
  readonly showPin?: boolean;
  readonly verifying?: boolean;
  readonly status?: TeamChoiceStatus;
  readonly options?: readonly LoginTeamOption[];
  readonly selectedTeamId?: string;
  readonly description?: LoginProps['description'];
  readonly width?: number;
}

function draw(overrides: DrawOptions = {}): HTMLElement {
  const model = overrides.model ?? LOGGED_OUT;
  const pinInput = overrides.pinInput ?? '';
  const status = overrides.status ?? 'Loaded';
  const options = status === 'Loaded' ? (overrides.options ?? TEAMS) : [];
  const selectedTeamId = overrides.selectedTeamId ?? 'bay-team';
  const root = mountAdminRoot(overrides.width);
  root.append(
    renderLogin({
      description:
        overrides.description ??
        describeLogin(model, NOW, pinInput, overrides.communicationError ?? false, {
          teamSelected: options.some((team) => team.id === selectedTeamId),
          rejected: overrides.rejected ?? false,
        }),
      teams: { status, options },
      selectedTeamId,
      pinInput,
      showPin: overrides.showPin ?? false,
      verifying: overrides.verifying ?? false,
    }),
  );
  return root;
}

function selectOf(root: HTMLElement): HTMLSelectElement {
  return pick<HTMLSelectElement>(root, `#${TEAM_SELECT_ID}`);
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

  it('renderLogin_initial_hasNoPracticeLink_AC035', () => {
    const root = draw();
    expect(root.querySelector('a[href="#/practice"]')).toBeNull();
    expect(root.querySelectorAll('a')).toHaveLength(1);
  });

  it('renderLogin_pinEntered_keepsLoginFormAndHeadingUnchanged', () => {
    const root = draw({ pinInput: 'abcdefgh' });
    expect(pick(root, 'h1').textContent).toBe('運営ログイン');
    expect(pick(root, 'form').dataset['form']).toBe('login');
    expect(pick(root, 'form').querySelectorAll('a')).toHaveLength(0);
  });

  it('renderLogin_inputIsLabelledForAccessibility', () => {
    const root = draw();
    const labels = Array.from(root.querySelectorAll('label'));
    expect(labels.map((label) => label.htmlFor)).toEqual([TEAM_SELECT_ID, PIN_INPUT_ID]);
    expect(labels[0]!.textContent).toBe('チーム');
    expect(labels[1]!.textContent).toContain('8文字以上');
    expect(selectOf(root).labels?.[0]).toBe(labels[0]);
  });

  it('renderLogin_always_hasNoTeamIdTextField', () => {
    const root = draw();
    expect(root.querySelector('#team-id-input')).toBeNull();
    expect(root.querySelectorAll('input[type="text"]')).toHaveLength(0);
    expect(root.querySelectorAll('input')).toHaveLength(1);
  });

  it('renderLogin_showPin_usesTextTypeAndHideLabel', () => {
    const root = draw({ showPin: true, pinInput: 'abcdefgh' });
    expect(pick<HTMLInputElement>(root, `#${PIN_INPUT_ID}`).type).toBe('text');
    expect(pick(root, 'button.pin-toggle').textContent).toBe('隠す');
    expect(pick(root, 'button.pin-toggle').getAttribute('aria-pressed')).toBe('true');
  });

  it('renderLogin_withPinInput_keepsTheValueInTheField', () => {
    expect(pick<HTMLInputElement>(draw({ pinInput: 'abcdefgh' }), `#${PIN_INPUT_ID}`).value).toBe('abcdefgh');
  });

  it('renderLogin_pinValue_isNotWrittenIntoAnyAttributeOrText', () => {
    const root = draw({ pinInput: 'secret-pin-value' });
    expect(root.innerHTML).not.toContain('secret-pin-value');
  });
});

describe('renderLogin: チームの選択欄（一覧あり）', () => {
  it('renderLogin_loaded_hasPlaceholderThenAllTeamsByDisplayName', () => {
    const select = selectOf(draw());
    expect(select.tagName).toBe('SELECT');
    expect(select.dataset['input']).toBe('team-id');
    expect(select.disabled).toBe(false);
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(['チームを選んでください', 'ベイチーム', 'KPC']);
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'bay-team', 'kpc-yokohama']);
  });

  it('renderLogin_loaded_neverShowsTeamIdInVisibleTextOrOptionText', () => {
    const root = draw();
    expect(root.textContent).not.toContain('bay-team');
    expect(root.textContent).not.toContain('kpc-yokohama');
  });

  it('renderLogin_sameDisplayNameTeams_areSeparateRowsAndSelectedRowIdIsTheValue', () => {
    const options = [
      { id: 'dup-a', name: '同名' },
      { id: 'dup-b', name: '同名' },
    ];
    const select = selectOf(draw({ options, selectedTeamId: 'dup-b' }));
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'dup-a', 'dup-b']);
    expect(select.value).toBe('dup-b');
    expect(select.selectedIndex).toBe(2);
  });

  it('renderLogin_selectedTeamIdInList_opensWithThatRowSelected', () => {
    expect(selectOf(draw({ selectedTeamId: 'kpc-yokohama' })).value).toBe('kpc-yokohama');
  });

  it('renderLogin_selectedTeamIdEmpty_opensWithPlaceholderRow', () => {
    const select = selectOf(draw({ selectedTeamId: '' }));
    expect(select.value).toBe('');
    expect(select.selectedIndex).toBe(0);
  });

  it('renderLogin_teamNameWithHtml_isShownAsTextNotInterpreted', () => {
    const options = [{ id: 'x-team', name: '<img src=x onerror="window.__teamPwned = true">' }];
    const root = draw({ options, selectedTeamId: 'x-team' });
    expect(root.querySelector('img')).toBeNull();
    expect(selectOf(root).options[1]!.textContent).toContain('<img');
    expect(pick(root, `#${TEAM_SELECTED_ID}`).textContent).toContain('<img');
  });

  it('renderLogin_loaded_hasNoStatusTextAndNoReloadButton', () => {
    const root = draw();
    expect(root.querySelector(`#${TEAM_CHOICE_STATUS_ID}`)).toBeNull();
    expect(root.querySelector(`#${TEAM_CHOICES_RELOAD_ID}`)).toBeNull();
    expect(selectOf(root).hasAttribute('aria-busy')).toBe(false);
  });
});

describe('renderLogin: 「選択中」の行', () => {
  it('renderLogin_teamSelected_showsFullNameAndIsVisible', () => {
    const line = pick(draw({ selectedTeamId: 'bay-team' }), `#${TEAM_SELECTED_ID}`);
    expect(line.textContent).toBe('選択中: ベイチーム');
    expect(line.hidden).toBe(false);
    expect(line.getAttribute('aria-live')).toBe('polite');
  });

  it('renderLogin_noSelection_rendersLineButHidden', () => {
    const line = pick(draw({ selectedTeamId: '' }), `#${TEAM_SELECTED_ID}`);
    expect(line.hidden).toBe(true);
    expect(line.textContent).toBe('');
  });

  it.each<TeamChoiceStatus>(['Idle', 'Loading', 'Failed'])('renderLogin_%s_rendersSelectedLineHidden', (status) => {
    expect(pick(draw({ status }), `#${TEAM_SELECTED_ID}`).hidden).toBe(true);
  });

  it('renderLogin_emptyLoaded_rendersSelectedLineHidden', () => {
    expect(pick(draw({ options: [] }), `#${TEAM_SELECTED_ID}`).hidden).toBe(true);
  });

  it('renderLogin_twentyCharName_isFullyShownInTheLineAtWidth320', () => {
    const name = 'あ'.repeat(20);
    const root = draw({ options: [{ id: 'long-team', name }], selectedTeamId: 'long-team', width: 320 });
    const line = pick(root, `#${TEAM_SELECTED_ID}`);
    expect(line.textContent).toBe(`選択中: ${name}`);
    expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
    expect(noHorizontalOverflow(root)).toBe(true);
  });
});

describe('renderLogin: 一覧の状態（読み込み中・失敗・0件）', () => {
  it.each<TeamChoiceStatus>(['Idle', 'Loading'])('renderLogin_%s_disablesSelectAndShowsBusyStatus', (status) => {
    const root = draw({ status });
    const select = selectOf(root);
    expect(select.disabled).toBe(true);
    expect(select.getAttribute('aria-busy')).toBe('true');
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(['チームの一覧を読み込み中…']);
    const message = pick(root, `#${TEAM_CHOICE_STATUS_ID}`);
    expect(message.textContent).toBe('チームの一覧を読み込んでいます…');
    expect(message.getAttribute('role')).toBe('status');
    expect(root.querySelector(`#${TEAM_CHOICES_RELOAD_ID}`)).toBeNull();
  });

  it('renderLogin_failed_showsAlertAndReloadButtonWithTapHeight', () => {
    const root = draw({ status: 'Failed' });
    const select = selectOf(root);
    expect(select.disabled).toBe(true);
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(['チームを選べません']);
    const message = pick(root, `#${TEAM_CHOICE_STATUS_ID}`);
    expect(message.textContent).toBe('チームの一覧を読み込めませんでした');
    expect(message.getAttribute('role')).toBe('alert');
    const reload = pick<HTMLButtonElement>(root, `#${TEAM_CHOICES_RELOAD_ID}`);
    expect(reload.type).toBe('button');
    expect(reload.dataset['action']).toBe('team-choices-reload');
    expect(sizeOf(reload).height).toBeGreaterThanOrEqual(48);
  });

  it('renderLogin_emptyLoaded_showsNoTeamsMessageWithoutReload', () => {
    const root = draw({ options: [] });
    const select = selectOf(root);
    expect(select.disabled).toBe(true);
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(['選べるチームがありません']);
    expect(pick(root, `#${TEAM_CHOICE_STATUS_ID}`).textContent).toBe('選べるチームがありません');
    expect(root.querySelector(`#${TEAM_CHOICES_RELOAD_ID}`)).toBeNull();
  });

  it.each<TeamChoiceStatus>(['Idle', 'Loading', 'Failed'])('renderLogin_%s_selectValueIsEmpty', (status) => {
    expect(selectOf(draw({ status, selectedTeamId: 'bay-team' })).value).toBe('');
  });

  it('renderLogin_statusShown_selectIsDescribedByTheStatusText', () => {
    expect(selectOf(draw({ status: 'Failed' })).getAttribute('aria-describedby')).toBe(TEAM_CHOICE_STATUS_ID);
    expect(selectOf(draw()).hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('renderLogin: 送信ボタンの状態', () => {
  it('renderLogin_shortPin_disablesSubmit', () => {
    expect(pick<HTMLButtonElement>(draw({ pinInput: 'abc' }), `#${LOGIN_SUBMIT_ID}`).disabled).toBe(true);
  });

  it('renderLogin_noTeamSelected_disablesSubmitEvenWithValidPin', () => {
    expect(pick<HTMLButtonElement>(draw({ pinInput: 'abcdefgh', selectedTeamId: '' }), `#${LOGIN_SUBMIT_ID}`).disabled).toBe(true);
  });

  it('renderLogin_validPinAndTeamSelected_enablesSubmit', () => {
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
  it.each([360, 320])('renderLogin_at%ipx_hasNoHorizontalOverflow', (width) => {
    for (const status of ['Loaded', 'Failed', 'Loading'] as const) {
      expect(noHorizontalOverflow(draw({ pinInput: 'abcdefgh', width, status }))).toBe(true);
      cleanupAdminDom();
    }
  });

  it('renderLogin_interactiveControls_haveAtLeast48pxTapHeight', () => {
    const root = draw({ pinInput: 'abcdefgh' });
    // 選択欄の高さ（56px）は admin.css の `.team-select` で決まるため、D-020 の試験で検査する。
    for (const selector of [`#${PIN_INPUT_ID}`, 'button.pin-toggle', `#${LOGIN_SUBMIT_ID}`]) {
      expect(sizeOf(pick(root, selector)).height).toBeGreaterThanOrEqual(48);
    }
    expect(sizeOf(pick(root, `#${PIN_INPUT_ID}`)).height).toBeGreaterThanOrEqual(56);
  });
});
