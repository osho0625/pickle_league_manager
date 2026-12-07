import { afterEach, describe, expect, it, vi } from 'vitest';
import { DevSession } from '@/application/dev/dev-session';
import type { DevGateway, DevResult, DevTeamEntry, DevErrorCode } from '@/application/dev/ports/dev-gateway';
import { TeamAdminService } from '@/application/dev/team-admin-service';
import { DisplayMode } from '@/domain/team/display-mode';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamId } from '@/domain/team/team-id';
import { createDevUiState } from '@/presentation/dev/dev-ui-state';
import { bindDevHandlers } from '@/presentation/dev/handlers';
import { renderDevApp } from '@/presentation/dev/render-dev-app';

const OK: DevResult<void> = { ok: true, value: undefined };
const DEV_PIN = 'test-dev-pin-value';
const OPERATOR_PIN = 'test-operator-pin-12345';

function fail(code: DevErrorCode, retryAfterSeconds?: number): DevResult<never> {
  return retryAfterSeconds === undefined ? { ok: false, code } : { ok: false, code, retryAfterSeconds };
}

class FakeGateway implements DevGateway {
  teams: DevTeamEntry[] = [];
  calls: string[] = [];
  loginResult: DevResult<void> = OK;
  nextFailure: DevResult<never> | null = null;
  lastNewPin: string | null = null;
  login(pin: string): Promise<DevResult<void>> {
    return Promise.resolve(pin === DEV_PIN ? this.loginResult : fail('DEV_PIN_INVALID'));
  }
  listTeams(): Promise<DevResult<readonly DevTeamEntry[]>> {
    this.calls.push('list');
    return Promise.resolve({ ok: true, value: [...this.teams] });
  }
  createTeam(_pin: string, teamId: TeamId, displayName: TeamDisplayName, newPin: string): Promise<DevResult<void>> {
    this.calls.push(`create:${teamId.value}`);
    this.lastNewPin = newPin;
    if (this.nextFailure !== null) {
      return Promise.resolve(this.nextFailure);
    }
    this.teams.push({ id: teamId, displayName, mode: DisplayMode.fromServer(null) });
    return Promise.resolve(OK);
  }
  renameTeam(_pin: string, teamId: TeamId, displayName: TeamDisplayName): Promise<DevResult<void>> {
    this.calls.push(`rename:${teamId.value}:${displayName.value}`);
    this.teams = this.teams.map((team) => (team.id.value === teamId.value ? { ...team, displayName } : team));
    return Promise.resolve(OK);
  }
  resetOperatorPin(_pin: string, teamId: TeamId): Promise<DevResult<void>> {
    this.calls.push(`reset:${teamId.value}`);
    return Promise.resolve(this.nextFailure ?? OK);
  }
  deleteTeam(_pin: string, teamId: TeamId): Promise<DevResult<void>> {
    this.calls.push(`delete:${teamId.value}`);
    this.teams = this.teams.filter((team) => team.id.value !== teamId.value);
    return Promise.resolve(OK);
  }
}

afterEach(() => {
  document.body.replaceChildren();
});

function setup(gateway = new FakeGateway()) {
  const root = document.createElement('div');
  document.body.append(root);
  const session = new DevSession(gateway);
  const admin = new TeamAdminService(session, gateway, 'https://example.github.io/pickle_league_manager/');
  const ui = createDevUiState();
  const drawQr = vi.fn(() => Promise.resolve());
  const copyText = vi.fn(() => Promise.resolve());
  const render = (): void => renderDevApp(root, ui);
  bindDevHandlers({ root, session, admin, ui, render, drawQr, copyText });
  render();
  return { root, gateway, ui, drawQr, copyText };
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 30));
}

function type(root: HTMLElement, id: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function click(root: HTMLElement, selector: string): void {
  root.querySelector<HTMLElement>(selector)!.click();
}

async function loginAs(root: HTMLElement, pin = DEV_PIN): Promise<void> {
  type(root, 'dev-pin-input', pin);
  root.querySelector<HTMLFormElement>('form[data-form="login"]')!.requestSubmit();
  await settle();
}

describe('開発者ページ handlers: ログイン（AC-084・AC-116）', () => {
  it('login_wrongPin_showsErrorWithoutRemainingCountAndClearsInput', async () => {
    const { root } = setup();
    await loginAs(root, 'wrong');
    expect(root.querySelector('#dev-login-message')?.textContent).toBe('開発者PINが正しくありません');
    expect(root.querySelector<HTMLInputElement>('#dev-pin-input')?.value).toBe('');
    expect(root.querySelector('.team-list, [data-action="create"]')).toBeNull();
  });
  it('login_locked_showsMinutes', async () => {
    const gateway = new FakeGateway();
    gateway.loginResult = fail('DEV_LOCKED', 120);
    const { root } = setup(gateway);
    await loginAs(root);
    expect(root.querySelector('#dev-login-message')?.textContent).toBe('2分後に再試行してください');
  });
  it('login_success_showsTeamsAndStoresNothingInWebStorage', async () => {
    const gateway = new FakeGateway();
    gateway.teams.push({ id: TeamId.create('alpha'), displayName: TeamDisplayName.create('朝練'), mode: DisplayMode.fromServer(null) });
    const { root } = setup(gateway);
    await loginAs(root);
    expect(root.querySelectorAll('li.team-row')).toHaveLength(1);
    expect(JSON.stringify({ ...localStorage })).not.toContain(DEV_PIN);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(DEV_PIN);
  });
});

describe('開発者ページ handlers: チーム操作', () => {
  it('create_valid_closesDialogReloadsAndNeverEchoesPin', async () => {
    const { root, gateway } = setup();
    await loginAs(root);
    click(root, '[data-action="create"]');
    type(root, 'dev-team-id', 'alpha');
    type(root, 'dev-display-name', '朝練');
    type(root, 'dev-new-pin', OPERATOR_PIN);
    root.querySelector<HTMLFormElement>('form[data-form="create"]')!.requestSubmit();
    await settle();
    expect(gateway.calls).toContain('create:alpha');
    expect(gateway.lastNewPin).toBe(OPERATOR_PIN);
    expect(root.querySelector('#dev-dialog')).toBeNull();
    expect(root.querySelectorAll('li.team-row')).toHaveLength(1);
    expect(root.querySelector('.notice')?.textContent).toBe('チームを作成しました');
    expect(document.body.textContent).not.toContain(OPERATOR_PIN);
  });
  it('create_idTaken_showsErrorUnderTeamIdAndKeepsDialog', async () => {
    const gateway = new FakeGateway();
    gateway.nextFailure = fail('TEAM_ID_TAKEN');
    const { root } = setup(gateway);
    await loginAs(root);
    click(root, '[data-action="create"]');
    type(root, 'dev-team-id', 'alpha');
    type(root, 'dev-display-name', '朝練');
    type(root, 'dev-new-pin', OPERATOR_PIN);
    root.querySelector<HTMLFormElement>('form[data-form="create"]')!.requestSubmit();
    await settle();
    expect(root.querySelector('#dev-team-id-error')?.textContent).toBe('このチームIDはすでに使われています');
    expect(root.querySelector<HTMLInputElement>('#dev-team-id')?.value).toBe('alpha');
    expect(root.querySelector<HTMLInputElement>('#dev-new-pin')?.value).toBe('');
  });
  it('create_invalidInput_doesNotCallGateway', async () => {
    const { root, gateway } = setup();
    await loginAs(root);
    click(root, '[data-action="create"]');
    type(root, 'dev-team-id', 'ab');
    type(root, 'dev-display-name', 'x');
    type(root, 'dev-new-pin', 'short');
    root.querySelector<HTMLFormElement>('form[data-form="create"]')!.requestSubmit();
    await settle();
    expect(gateway.calls.some((call) => call.startsWith('create:'))).toBe(false);
    expect(root.querySelector('#dev-dialog-error')?.textContent).toContain('入力内容を確認してください');
  });
  it('rename_changesDisplayName', async () => {
    const gateway = new FakeGateway();
    gateway.teams.push({ id: TeamId.create('alpha'), displayName: TeamDisplayName.create('朝練'), mode: DisplayMode.fromServer(null) });
    const { root } = setup(gateway);
    await loginAs(root);
    click(root, 'button[data-action="rename"]');
    expect(root.querySelector<HTMLInputElement>('#dev-display-name')?.value).toBe('朝練');
    type(root, 'dev-display-name', '夜練');
    root.querySelector<HTMLFormElement>('form[data-form="rename"]')!.requestSubmit();
    await settle();
    expect(gateway.calls).toContain('rename:alpha:夜練');
    expect(root.querySelector('.team-name')?.textContent).toBe('夜練');
  });
  it('resetPin_success_notifiesWithoutPin', async () => {
    const gateway = new FakeGateway();
    gateway.teams.push({ id: TeamId.create('alpha'), displayName: TeamDisplayName.create('朝練'), mode: DisplayMode.fromServer(null) });
    const { root } = setup(gateway);
    await loginAs(root);
    click(root, 'button[data-action="reset-pin"]');
    type(root, 'dev-new-pin', OPERATOR_PIN);
    root.querySelector<HTMLFormElement>('form[data-form="reset-pin"]')!.requestSubmit();
    await settle();
    expect(gateway.calls).toContain('reset:alpha');
    expect(root.querySelector('.notice')?.textContent).toBe('運営PINを再設定しました');
    expect(document.body.textContent).not.toContain(OPERATOR_PIN);
  });
  it('delete_enabledOnlyWhenTeamIdTyped', async () => {
    const gateway = new FakeGateway();
    gateway.teams.push({ id: TeamId.create('alpha'), displayName: TeamDisplayName.create('朝練'), mode: DisplayMode.fromServer(null) });
    const { root } = setup(gateway);
    await loginAs(root);
    click(root, 'button[data-action="delete"]');
    const submit = root.querySelector<HTMLButtonElement>('[data-role="dialog-submit"]')!;
    expect(submit.disabled).toBe(true);
    type(root, 'dev-confirm-id', 'alph');
    expect(submit.disabled).toBe(true);
    type(root, 'dev-confirm-id', 'alpha');
    expect(submit.disabled).toBe(false);
    root.querySelector<HTMLFormElement>('form[data-form="delete"]')!.requestSubmit();
    await settle();
    expect(gateway.calls).toContain('delete:alpha');
    expect(root.querySelectorAll('li.team-row')).toHaveLength(0);
    expect(root.textContent).toContain('チームはまだありません');
  });
  it('qr_opensDialogWithPublicUrlAndDrawsCanvas', async () => {
    const gateway = new FakeGateway();
    gateway.teams.push({ id: TeamId.create('alpha'), displayName: TeamDisplayName.create('朝練'), mode: DisplayMode.fromServer(null) });
    const { root, drawQr, copyText } = setup(gateway);
    await loginAs(root);
    click(root, 'button[data-action="show-qr"]');
    await settle();
    expect(root.querySelector('#dev-qr-url')?.textContent).toBe('https://example.github.io/pickle_league_manager/?team=alpha');
    expect(drawQr).toHaveBeenCalledOnce();
    click(root, '[data-action="copy-url"]');
    await settle();
    expect(copyText).toHaveBeenCalledWith('https://example.github.io/pickle_league_manager/?team=alpha');
    click(root, '[data-action="close-dialog"]');
    expect(root.querySelector('#dev-dialog')).toBeNull();
  });
  it('operation_devPinRejected_returnsToLogin', async () => {
    const gateway = new FakeGateway();
    gateway.teams.push({ id: TeamId.create('alpha'), displayName: TeamDisplayName.create('朝練'), mode: DisplayMode.fromServer(null) });
    const { root } = setup(gateway);
    await loginAs(root);
    gateway.nextFailure = fail('DEV_PIN_INVALID');
    click(root, 'button[data-action="reset-pin"]');
    type(root, 'dev-new-pin', OPERATOR_PIN);
    root.querySelector<HTMLFormElement>('form[data-form="reset-pin"]')!.requestSubmit();
    await settle();
    expect(root.querySelector('#dev-pin-input')).not.toBeNull();
    expect(root.querySelector('.team-list')).toBeNull();
  });
});
