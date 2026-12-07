import { afterEach, describe, expect, it } from 'vitest';
import type { DevTeamEntry } from '@/application/dev/ports/dev-gateway';
import { DisplayMode } from '@/domain/team/display-mode';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamId } from '@/domain/team/team-id';
import { h } from '@/presentation/dev/dom';
import { renderDevDialog } from '@/presentation/dev/render-dialogs';
import { DEV_PIN_INPUT_ID, renderDevLogin } from '@/presentation/dev/render-login';
import { renderQrCode } from '@/presentation/dev/render-qr-code';
import { renderDevTeams } from '@/presentation/dev/render-teams';

afterEach(() => {
  document.body.replaceChildren();
});

function mount(element: HTMLElement): HTMLElement {
  document.body.append(element);
  return element;
}

function entry(id: string, name: string): DevTeamEntry {
  return { id: TeamId.create(id), displayName: TeamDisplayName.create(name), mode: DisplayMode.fromServer(null) };
}

describe('dom h（開発者側）', () => {
  it('h_scriptText_isPlainText', () => {
    const element = h('p', { text: '<script>x</script>' });
    expect(element.children).toHaveLength(0);
  });
  it('h_onAttributeOrJavascriptHref_throws', () => {
    expect(() => h('a', { attrs: { onclick: 'x' } })).toThrow();
    expect(() => h('a', { attrs: { href: ' java\nscript:alert(1)' } })).toThrow();
  });
});

describe('renderDevLogin（AC-084・AC-116）', () => {
  it('renderDevLogin_default_hasPasswordInputAndNoMessage', () => {
    const root = mount(renderDevLogin({ message: null, verifying: false }));
    const input = root.querySelector<HTMLInputElement>(`#${DEV_PIN_INPUT_ID}`);
    expect(input?.type).toBe('password');
    expect(input?.value).toBe('');
    expect(root.querySelector<HTMLElement>('#dev-login-message')?.hidden).toBe(true);
    expect(root.querySelector('h1')?.textContent).toBe('開発者ページ');
  });
  it('renderDevLogin_errorMessage_isShownAsAlert', () => {
    const root = mount(renderDevLogin({ message: { severity: 'error', text: '開発者PINが正しくありません' }, verifying: false }));
    const message = root.querySelector<HTMLElement>('#dev-login-message');
    expect(message?.hidden).toBe(false);
    expect(message?.getAttribute('role')).toBe('alert');
    expect(message?.textContent).toBe('開発者PINが正しくありません');
  });
  it('renderDevLogin_verifying_disablesSubmit', () => {
    const root = mount(renderDevLogin({ message: null, verifying: true }));
    const submit = root.querySelector<HTMLButtonElement>('#dev-login-submit');
    expect(submit?.disabled).toBe(true);
    expect(submit?.textContent).toBe('確認中…');
  });
});

describe('renderDevTeams（AC-086・AC-087）', () => {
  it('renderDevTeams_empty_showsEmptyText', () => {
    const root = mount(renderDevTeams({ teams: [], listFailed: false, notice: null }));
    expect(root.textContent).toContain('チームはまだありません');
    expect(root.querySelector('[data-action="create"]')).not.toBeNull();
  });
  it('renderDevTeams_rows_haveFourActionsAndNoModeColumn', () => {
    const root = mount(renderDevTeams({ teams: [entry('alpha', '朝練'), entry('beta', '夜練')], listFailed: false, notice: null }));
    const rows = root.querySelectorAll('li.team-row');
    expect(rows).toHaveLength(2);
    const actions = Array.from(rows[0]!.querySelectorAll('button')).map((button) => button.textContent);
    expect(actions).toEqual(['QR', '表示名を変更', '運営PINを再設定', '削除']);
    expect(rows[0]!.querySelector('button[data-action="delete"]')?.classList.contains('danger')).toBe(true);
    expect(rows[0]!.textContent).toContain('alpha');
    expect(rows[0]!.textContent).toContain('朝練');
    expect(root.textContent).not.toMatch(/モード/);
  });
  it('renderDevTeams_teamNameWithHtml_isNotInterpreted', () => {
    const root = mount(renderDevTeams({ teams: [entry('alpha', '<b>x</b>')], listFailed: false, notice: null }));
    expect(root.querySelector('li b')).toBeNull();
  });
  it('renderDevTeams_notice_isShown', () => {
    const root = mount(renderDevTeams({ teams: [], listFailed: false, notice: 'チームを作成しました' }));
    expect(root.querySelector<HTMLElement>('.notice')?.hidden).toBe(false);
  });
  it('renderDevTeams_listFailed_showsErrorInsteadOfEmpty', () => {
    const root = mount(renderDevTeams({ teams: [], listFailed: true, notice: null }));
    expect(root.textContent).toContain('チーム一覧を取得できませんでした');
    expect(root.textContent).not.toContain('チームはまだありません');
  });
});

describe('renderDevDialog（AC-088〜AC-092・AC-111・AC-133）', () => {
  it('renderDevDialog_create_showsHintsAndPinAdvice', () => {
    const root = mount(renderDevDialog({ dialog: { kind: 'Create' }, error: null, busy: false }));
    expect(root.textContent).toContain('英小文字・数字・ハイフン。3〜30文字。作成後は変更できません');
    expect(root.textContent).toContain('12文字以上を推奨');
    expect(root.querySelector<HTMLInputElement>('#dev-new-pin')?.type).toBe('password');
  });
  it('renderDevDialog_createTeamIdError_isUnderTeamIdField', () => {
    const root = mount(renderDevDialog({ dialog: { kind: 'Create' }, error: { field: 'teamId', text: '使用済み' }, busy: false }));
    expect(root.querySelector<HTMLElement>('#dev-team-id-error')?.textContent).toBe('使用済み');
    expect(root.querySelector<HTMLElement>('#dev-dialog-error')?.hidden).toBe(true);
  });
  it('renderDevDialog_rename_prefillsCurrentNameWithoutIdField', () => {
    const root = mount(renderDevDialog({ dialog: { kind: 'Rename', teamId: 'alpha', currentName: '朝練' }, error: null, busy: false }));
    expect(root.querySelector<HTMLInputElement>('#dev-display-name')?.value).toBe('朝練');
    expect(root.querySelector('#dev-team-id')).toBeNull();
  });
  it('renderDevDialog_resetPin_showsLogoutNoteAndAdvice', () => {
    const root = mount(renderDevDialog({ dialog: { kind: 'ResetPin', teamId: 'alpha' }, error: null, busy: false }));
    expect(root.textContent).toContain('このチームの全端末のログインが切れます');
    expect(root.textContent).toContain('12文字以上を推奨');
  });
  it('renderDevDialog_delete_submitStartsDisabled', () => {
    const root = mount(renderDevDialog({ dialog: { kind: 'Delete', teamId: 'alpha' }, error: null, busy: false }));
    expect(root.querySelector<HTMLButtonElement>('[data-role="dialog-submit"]')?.disabled).toBe(true);
    expect(root.querySelector('#dev-confirm-id')).not.toBeNull();
  });
  it('renderDevDialog_busy_disablesSubmit', () => {
    const root = mount(renderDevDialog({ dialog: { kind: 'Create' }, error: null, busy: true }));
    expect(root.querySelector<HTMLButtonElement>('[data-role="dialog-submit"]')?.disabled).toBe(true);
  });
  it('renderDevDialog_qr_showsUrlCanvasAndCopy', () => {
    const root = mount(renderDevDialog({ dialog: { kind: 'Qr', teamId: 'alpha', url: 'https://e.example/p/?team=alpha' }, error: null, busy: false }));
    expect(root.querySelector('#dev-qr-url')?.textContent).toBe('https://e.example/p/?team=alpha');
    expect(root.querySelector('canvas')).not.toBeNull();
    expect(root.querySelector('[data-action="copy-url"]')).not.toBeNull();
  });
});

describe('renderQrCode（開発者側。AC-091）', () => {
  it('renderQrCode_url_drawsBlackAndWhitePixels', async () => {
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    await renderQrCode(canvas, 'https://example.github.io/pickle_league_manager/?team=alpha');
    expect(canvas.width).toBeGreaterThanOrEqual(280);
    const context = canvas.getContext('2d')!;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let black = 0;
    for (let index = 0; index < data.length; index += 4) {
      if (data[index] === 0 && data[index + 1] === 0 && data[index + 2] === 0 && data[index + 3] === 255) {
        black += 1;
      }
    }
    expect(black).toBeGreaterThan(100);
  });
});
