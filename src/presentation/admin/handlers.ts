import { createLogger } from '@/shared/logger';
import { changeDialogText, login } from '@/presentation/admin/handler-actions';
import { confirmDialog, dispatchAction } from '@/presentation/admin/handler-dispatch';
import { analyzeImport, changeSettingsField, submitSettings, syncSettingsDraft } from '@/presentation/admin/handler-forms';
import { closeDialog, openDialog, type ActionContext, type AdminServices } from '@/presentation/admin/handler-support';
import { describeLogin } from '@/presentation/admin/login-state';
import { LOGIN_SUBMIT_ID } from '@/presentation/admin/render-login';
import { ADMIN_TAB_ROUTES, parseAdminHash, type AdminRoute } from '@/presentation/admin/routing';
import { isSettingsDirty, type SettingsFormValues } from '@/presentation/admin/settings-form';
import type { AdminNotice, AdminUiState } from '@/presentation/admin/ui-state';

/** `bindAdminHandlers` に渡す部品。 */
export interface AdminHandlerContext {
  readonly root: HTMLElement;
  readonly services: AdminServices;
  readonly ui: AdminUiState;
  /** 画面全体を描き直す（`ui`・サービスの現在値と、表示する画面で描く）。 */
  readonly render: (route: AdminRoute) => void;
  /** 現在時刻（既定は `new Date()`）。 */
  readonly now?: () => Date;
  /** 新規イベントのID採番（既定は `crypto.randomUUID()`）。 */
  readonly newEventId?: () => string;
}

/** ハンドラの登録を解除する関数。 */
export type Unbind = () => void;

const logger = createLogger('presentation/admin-handlers');
const MILLISECONDS_PER_SECOND = 1000;
const NOTICE_MS = 6_000;
const ERROR_NOTICE_MS = 10_000;
const DEFAULT_TAB_HASH = '#/progress';
const SETTINGS_FIELDS: ReadonlySet<string> = new Set<keyof SettingsFormValues>([
  'eventName',
  'team1Name',
  'team2Name',
  'startTime',
  'matchMinutes',
  'courtCount',
  'team1Roster',
  'team2Roster',
]);

/**
 * 各操作（ログイン・ラウンド切替・名前編集・取込・設定・共有・イベント管理・取り消し）のハンドラを登録し、
 * 認証状態・ワークスペースが変わるたびに描き直す。クリックは `data-action` 属性で委譲する。
 * サービスの失敗は文言に変換して画面に出し、例外を外へ送出しない（function-spec-admin-page.md 23）。
 * 描画の更新は1秒ごとにも行い、取り消しトーストの残り秒とPINロックのカウントダウンを進める。
 * @param ctx 描画先・サービス・画面の状態・描画関数
 * @returns 登録を解除する関数
 */
export function bindAdminHandlers(ctx: AdminHandlerContext): Unbind {
  const { root, services, ui } = ctx;
  const now = ctx.now ?? ((): Date => new Date());
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;
  let hadPending = false;
  let lastTabHash = DEFAULT_TAB_HASH;
  const currentRoute = (): AdminRoute => parseAdminHash(location.hash, services.session.model().state === 'LoggedIn');

  const refresh = (): void => {
    try {
      const route = currentRoute();
      if ((ADMIN_TAB_ROUTES as readonly string[]).includes(route)) {
        lastTabHash = `#/${route}`;
      }
      syncSettingsDraft(actionContext, route);
      ctx.render(route);
    } catch (cause) {
      logger.error('画面の更新で例外が発生しました', cause);
    }
  };

  const notify = (notice: AdminNotice | null): void => {
    if (noticeTimer !== null) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    ui.notice = notice;
    if (notice !== null) {
      noticeTimer = setTimeout(() => {
        ui.notice = null;
        refresh();
      }, notice.kind === 'error' ? ERROR_NOTICE_MS : NOTICE_MS);
    }
    refresh();
  };

  const navigate = (hash: string): void => {
    if (location.hash === hash) {
      refresh();
    } else {
      location.hash = hash;
    }
  };

  const actionContext: ActionContext = {
    services,
    ui,
    now,
    snapshot: () => services.workspace.model().snapshot,
    rerender: refresh,
    navigate,
    newEventId: ctx.newEventId ?? ((): string => crypto.randomUUID()),
    notify,
  };

  const run = (work: () => void | Promise<void>): void => {
    try {
      const result = work();
      if (result instanceof Promise) {
        result.catch((cause: unknown) => logger.error('操作の処理で例外が発生しました', cause));
      }
    } catch (cause) {
      logger.error('操作の処理で例外が発生しました', cause);
    }
  };

  const onClick = (event: Event): void => {
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null;
    if (element === null || !root.contains(element)) {
      return;
    }
    run(() => dispatchAction(actionContext, element, () => navigate(lastTabHash)));
  };

  const onSubmit = (event: Event): void => {
    const form = event.target instanceof HTMLFormElement ? event.target : null;
    if (form === null || !root.contains(form)) {
      return;
    }
    event.preventDefault();
    switch (form.dataset['form']) {
      case 'login':
        run(() => login(actionContext));
        return;
      case 'settings':
        run(() => submitSettings(actionContext));
        return;
      case 'dialog-input':
        run(() => confirmDialog(actionContext));
        return;
      default:
        return;
    }
  };

  const onInput = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
      return;
    }
    const field = target.dataset['input'] ?? '';
    run(() => {
      if (field === 'pin') {
        ui.pinInput = target.value;
        const button = document.getElementById(LOGIN_SUBMIT_ID);
        if (button instanceof HTMLButtonElement) {
          button.disabled = !describeLogin(services.session.model(), now(), target.value, ui.loginCommunicationError).canSubmit;
        }
      } else if (field === 'dialog-text') {
        changeDialogText(actionContext, target.value);
      } else if (SETTINGS_FIELDS.has(field)) {
        changeSettingsField(actionContext, field as keyof SettingsFormValues, target.value);
      }
    });
  };

  const onChange = (event: Event): void => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.dataset['input'] === 'import-file' && target.files?.[0] !== undefined) {
      const file = target.files[0];
      run(() => analyzeImport(actionContext, file));
    }
  };

  /** Escape で閉じる（取り消し扱い）。 */
  const onCancel = (event: Event): void => {
    if (event.target instanceof HTMLDialogElement) {
      event.preventDefault();
      run(() => closeDialog(actionContext));
    }
  };

  /**
   * 設定タブに未保存の変更があるまま別の画面へ移ろうとしたら、移動を取り消して確認（DLG-8）を出す。
   * 入力状態（`ui.settings`）は設定タブを開いている間だけ存在する。
   */
  const onHashChange = (): void => {
    const state = ui.settings;
    const next = currentRoute();
    const { snapshot } = services.workspace.model();
    if (state !== null && snapshot !== null && next !== 'settings' && next !== 'login' && isSettingsDirty(state.values, snapshot.event)) {
      const destination = location.hash;
      history.replaceState(null, '', '#/settings');
      openDialog(actionContext, { kind: 'DLG-8' }, { kind: 'unsaved', destination }, '');
      return;
    }
    if (next !== 'settings') {
      ui.settings = null;
    }
    ui.notice = null;
    refresh();
  };

  /** 1秒ごと: 取り消しトーストの残り秒と、ロック中のカウントダウンを進める（ロック解除は `tick` が行う）。 */
  const onTick = (): void => {
    const locked = services.session.model().state === 'Locked';
    if (locked) {
      services.session.tick(now());
    }
    const pending = services.undo.pending(now()) !== null;
    if (pending || hadPending || locked) {
      refresh();
    }
    hadPending = pending;
  };

  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('cancel', onCancel, true);
  window.addEventListener('hashchange', onHashChange);
  const unsubscribeSession = services.session.subscribe(() => refresh());
  const unsubscribeWorkspace = services.workspace.subscribe(() => refresh());
  const tickTimer = setInterval(onTick, MILLISECONDS_PER_SECOND);
  refresh();

  return () => {
    unsubscribeSession();
    unsubscribeWorkspace();
    clearInterval(tickTimer);
    if (noticeTimer !== null) {
      clearTimeout(noticeTimer);
    }
    root.removeEventListener('click', onClick);
    root.removeEventListener('submit', onSubmit);
    root.removeEventListener('input', onInput);
    root.removeEventListener('change', onChange);
    root.removeEventListener('cancel', onCancel, true);
    window.removeEventListener('hashchange', onHashChange);
  };
}
