import { DevOperationError } from '@/application/dev/dev-operation-error';
import type { DevSession } from '@/application/dev/dev-session';
import type { TeamAdminService } from '@/application/dev/team-admin-service';
import {
  closeDialog,
  isDeleteConfirmed,
  openDialog,
  resetToLoggedOut,
  type DevUiState,
} from '@/presentation/dev/dev-ui-state';
import {
  describeLogin,
  describeOperationError,
  SUCCESS_TEXT,
  type DevOperationMessage,
} from '@/presentation/dev/messages';
import {
  CONFIRM_FIELD_ID,
  DISPLAY_NAME_FIELD_ID,
  NEW_PIN_FIELD_ID,
  QR_CANVAS_ID,
  TEAM_ID_FIELD_ID,
} from '@/presentation/dev/render-dialogs';
import { DEV_PIN_INPUT_ID } from '@/presentation/dev/render-login';

/** ハンドラの依存。 */
export interface DevHandlerDeps {
  readonly root: HTMLElement;
  readonly session: DevSession;
  readonly admin: TeamAdminService;
  readonly ui: DevUiState;
  /** 画面状態から全体を描き直す。 */
  readonly render: () => void;
  /** QR を描く（`render-qr-code.ts`）。 */
  readonly drawQr: (canvas: HTMLCanvasElement, url: string) => Promise<void>;
  /** クリップボードへ書く。失敗は例外。 */
  readonly copyText: (text: string) => Promise<void>;
}

function inputValue(root: HTMLElement, id: string): string {
  const element = root.querySelector<HTMLInputElement>(`#${id}`);
  return element?.value ?? '';
}

/** PIN 欄を空にする（成功・失敗にかかわらず、送信後に残さない）。 */
function clearPinFields(root: HTMLElement): void {
  for (const id of [DEV_PIN_INPUT_ID, NEW_PIN_FIELD_ID]) {
    const element = root.querySelector<HTMLInputElement>(`#${id}`);
    if (element !== null) {
      element.value = '';
    }
  }
}

/**
 * 開発者ページのイベント（クリック・送信・入力）を束ねる。
 * 操作の失敗は `DevOperationError` で受け、文言は `messages.ts` に任せる。PIN は状態に残さない。
 * @param deps 依存
 */
export function bindDevHandlers(deps: DevHandlerDeps): void {
  const { root, session, admin, ui } = deps;

  const loadTeams = async (): Promise<void> => {
    try {
      ui.teams = await admin.list();
      ui.listFailed = false;
    } catch (error) {
      ui.listFailed = true;
      if (error instanceof DevOperationError && (error.kind === 'DevPinRejected' || error.kind === 'DevLocked')) {
        resetToLoggedOut(ui, describeLogin({ kind: 'Rejected' }));
      }
    }
  };

  const showDialogError = (message: DevOperationMessage): void => {
    ui.dialogError = message;
    const target = message.field === 'teamId' ? 'dev-team-id-error' : 'dev-dialog-error';
    const element = root.querySelector<HTMLElement>(`#${target}`);
    if (element !== null) {
      element.textContent = message.text;
      element.hidden = false;
    }
    const other = root.querySelector<HTMLElement>(message.field === 'teamId' ? '#dev-dialog-error' : '#dev-team-id-error');
    if (other !== null) {
      other.textContent = '';
      other.hidden = true;
    }
  };

  const setBusy = (busy: boolean): void => {
    ui.busy = busy;
    const submit = root.querySelector<HTMLButtonElement>('[data-role="dialog-submit"]');
    if (submit !== null) {
      submit.disabled = busy;
    }
  };

  /** ダイアログの操作を実行する。成功したら閉じて一覧を読み直す。 */
  const runOperation = async (operation: () => Promise<void>, successText: string): Promise<void> => {
    if (ui.busy) {
      return;
    }
    setBusy(true);
    try {
      await operation();
      closeDialog(ui);
      ui.notice = successText;
      await loadTeams();
    } catch (error) {
      if (!(error instanceof DevOperationError)) {
        setBusy(false);
        throw error;
      }
      if (error.kind === 'DevPinRejected' || error.kind === 'DevLocked') {
        session.logout();
        resetToLoggedOut(ui, describeLogin(error.kind === 'DevLocked' ? { kind: 'Locked', retryAfterSeconds: error.retryAfterSeconds ?? 60 } : { kind: 'Rejected' }));
      } else {
        if (error.kind === 'Communication' || error.kind === 'TeamNotFound') {
          // 通信失敗の後は実行済みか不明なため、一覧を読み直して確認できるようにする。
          await loadTeams();
        }
        showDialogError(describeOperationError(error));
        clearPinFields(root);
        setBusy(false);
        return;
      }
    }
    deps.render();
  };

  const login = async (): Promise<void> => {
    if (ui.verifying) {
      return;
    }
    const pin = inputValue(root, DEV_PIN_INPUT_ID);
    clearPinFields(root);
    ui.verifying = true;
    ui.loginMessage = null;
    deps.render();
    const outcome = await session.login(pin);
    ui.verifying = false;
    const message = describeLogin(outcome);
    if (message !== null) {
      ui.loginMessage = message;
      deps.render();
      return;
    }
    ui.screen = 'LoggedIn';
    ui.loginMessage = null;
    ui.notice = null;
    await loadTeams();
    deps.render();
  };

  const submitForm = async (name: string): Promise<void> => {
    const dialog = ui.dialog;
    if (dialog === null) {
      return;
    }
    if (name === 'create' && dialog.kind === 'Create') {
      const id = inputValue(root, TEAM_ID_FIELD_ID);
      const display = inputValue(root, DISPLAY_NAME_FIELD_ID);
      const pin = inputValue(root, NEW_PIN_FIELD_ID);
      clearPinFields(root);
      await runOperation(() => admin.create(id, display, pin), SUCCESS_TEXT.create);
    } else if (name === 'rename' && dialog.kind === 'Rename') {
      const display = inputValue(root, DISPLAY_NAME_FIELD_ID);
      await runOperation(() => admin.rename(dialog.teamId, display), SUCCESS_TEXT.rename);
    } else if (name === 'reset-pin' && dialog.kind === 'ResetPin') {
      const pin = inputValue(root, NEW_PIN_FIELD_ID);
      clearPinFields(root);
      await runOperation(() => admin.resetPin(dialog.teamId, pin), SUCCESS_TEXT.resetPin);
    } else if (name === 'delete' && dialog.kind === 'Delete') {
      await runOperation(() => admin.remove(dialog.teamId, inputValue(root, CONFIRM_FIELD_ID)), SUCCESS_TEXT.remove);
    }
  };

  const drawQrIfOpen = async (): Promise<void> => {
    const canvas = root.querySelector<HTMLCanvasElement>(`#${QR_CANVAS_ID}`);
    if (canvas === null || ui.dialog?.kind !== 'Qr') {
      return;
    }
    try {
      await deps.drawQr(canvas, ui.dialog.url);
    } catch {
      const status = root.querySelector<HTMLElement>('#dev-qr-status');
      if (status !== null) {
        status.textContent = 'QRコードを表示できませんでした。URLを使ってください';
      }
    }
  };

  const openForTeam = (action: string, teamId: string): void => {
    if (action === 'rename') {
      const team = ui.teams.find((entry) => entry.id.value === teamId);
      openDialog(ui, { kind: 'Rename', teamId, currentName: team?.displayName.value ?? '' });
    } else if (action === 'reset-pin') {
      openDialog(ui, { kind: 'ResetPin', teamId });
    } else if (action === 'delete') {
      openDialog(ui, { kind: 'Delete', teamId });
    } else if (action === 'show-qr') {
      openDialog(ui, { kind: 'Qr', teamId, url: admin.publicUrl(teamId) });
    }
  };

  const onAction = async (action: string, teamId: string | null): Promise<void> => {
    if (action === 'close-dialog') {
      closeDialog(ui);
      deps.render();
    } else if (action === 'create') {
      openDialog(ui, { kind: 'Create' });
      deps.render();
    } else if (action === 'reload') {
      await loadTeams();
      deps.render();
    } else if (action === 'copy-url' && ui.dialog?.kind === 'Qr') {
      const status = root.querySelector<HTMLElement>('#dev-qr-status');
      try {
        await deps.copyText(ui.dialog.url);
        if (status !== null) {
          status.textContent = 'コピーしました';
        }
      } catch {
        if (status !== null) {
          status.textContent = 'コピーできませんでした。URLを手動で選択してください';
        }
      }
    } else if (teamId !== null) {
      openForTeam(action, teamId);
      deps.render();
      await drawQrIfOpen();
    }
  };

  root.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-action]');
    if (button === null) {
      return;
    }
    void onAction(button.dataset['action'] ?? '', button.dataset['teamId'] ?? null);
  });
  root.addEventListener('submit', (event) => {
    const formElement = event.target as HTMLFormElement;
    event.preventDefault();
    const name = formElement.dataset['form'];
    if (name === 'login') {
      void login();
    } else if (name !== undefined) {
      void submitForm(name);
    }
  });
  root.addEventListener('input', (event) => {
    const dialog = ui.dialog;
    const target = event.target as HTMLElement;
    if (dialog?.kind === 'Delete' && target.id === CONFIRM_FIELD_ID) {
      const submit = root.querySelector<HTMLButtonElement>('[data-role="dialog-submit"]');
      if (submit !== null) {
        submit.disabled = ui.busy || !isDeleteConfirmed(dialog.teamId, (target as HTMLInputElement).value);
      }
    }
  });
}
