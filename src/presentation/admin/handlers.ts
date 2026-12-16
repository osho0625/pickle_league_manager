import { createLogger } from '@/shared/logger';
import { changeDialogText, login } from '@/presentation/admin/handler-actions';
import { confirmDialog, dispatchAction } from '@/presentation/admin/handler-dispatch';
import { analyzeImport, changeSettingsField, submitSettings, syncSettingsDraft } from '@/presentation/admin/handler-forms';
import { closePracticeModal } from '@/presentation/admin/handler-practice-modal';
import { handlePracticeInput, stopStandingsRefresh, submitPracticeForm, syncStandingsRefresh } from '@/presentation/admin/handler-practice';
import { importCsv } from '@/presentation/admin/handler-practice-roster';
import { closeDialog, openDialog, type ActionContext, type AdminServices } from '@/presentation/admin/handler-support';
import { retryModeSync } from '@/presentation/admin/handler-tabs';
import { selectTeam, updateLoginSubmit } from '@/presentation/admin/handler-login';
import { TEAM_CHOICES_RELOAD_ID } from '@/presentation/admin/render-login';
import { PRACTICE_MODAL_ID } from '@/presentation/admin/render-practice-modal';
import { rememberedMatchScreen, rememberedPracticeView, rememberScreens } from '@/presentation/admin/screen-memory';
import { ADMIN_TAB_ROUTES, hashOfRoute, isKnownAdminHash, parseAdminHash, type AdminRoute } from '@/presentation/admin/routing';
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
/** 押している途中の描き直しを待たせる上限（離したことを検知できなかったときに画面が止まらないようにする）。 */
const PRESS_GUARD_MS = 1_000;
const DEFAULT_TAB_HASH = '#/progress';
/** 保存待ちのモードを再送する間隔（tick の回数。tick は1秒ごと。AC-076）。 */
const MODE_RETRY_TICKS = 15;
/** 練習の入力欄・フォームの data-input・data-form の接頭辞。 */
const PRACTICE_PREFIX = 'practice-';
const SETTINGS_FIELDS: ReadonlySet<string> = new Set<keyof SettingsFormValues>([
  'eventName',
  'team1Name',
  'team2Name',
  'startTime',
  'matchMinutes',
  'courtCount',
]);

/** 入力欄の値。チェック欄は 'true'／'false'、それ以外は入力された文字列。 */
function practiceValueOf(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): string {
  return target instanceof HTMLInputElement && target.type === 'checkbox' ? String(target.checked) : target.value;
}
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
  let pressing = false;
  let redrawAfterPress = false;
  let pressGuardTimer: ReturnType<typeof setTimeout> | null = null;
  /** 押し始めが練習用モーダルの dialog 自身（背景）だったか。中身の欄で押し始めて背景で離したときに閉じないための判定に使う。 */
  let pressStartedOnPracticeModal = false;
  /** 練習の下部画面を記憶から復元済みのチーム（未ログイン・未復元は null）。 */
  let restoredFor: string | null = null;
  let tickCount = 0;
  /** 「再読み込み」を押した直後で、描き直しのあとにボタンへフォーカスを返す必要があるか。 */
  let reloadFocusPending = false;
  const teamIdOrNull = (): string | null => services.session.current()?.teamId.value ?? null;
  const currentRoute = (): AdminRoute =>
    parseAdminHash(
      location.hash,
      services.session.model().state === 'LoggedIn',
      services.mode.current(),
      rememberedMatchScreen(services.screenMemory, teamIdOrNull()),
    );

  /**
   * 画面全体を描き直す。ボタンを押している間（押してから離して click が起きるまで）は、描き直しを待たせる。
   * 欄に入力したまま直接ボタンを押すと、押した瞬間に欄の change が起き、状態の更新から描き直しが走る。
   * そこで押された要素が作り直されると、離したときの要素が別物になり click が起きない（SG-05）。
   */
  const refresh = (): void => {
    if (pressing) {
      redrawAfterPress = true;
      return;
    }
    redrawAfterPress = false;
    try {
      const teamId = teamIdOrNull();
      if (teamId === null) {
        if (restoredFor !== null) {
          // ログイン中だった状態から未ログインになった最初の描き直しでは、次のログイン画面で一覧を取り直す（AC-012）。
          services.teamChoices.invalidate();
        }
        services.teamChoices.ensureLoaded();
        restoredFor = null;
        ui.practice.view = 'play';
      } else if (restoredFor !== teamId) {
        ui.practice.view = rememberedPracticeView(services.screenMemory, teamId);
        restoredFor = teamId;
      }
      const route = currentRoute();
      const mode = services.mode.current();
      if (mode !== 'unselected' && isKnownAdminHash(location.hash) && location.hash !== hashOfRoute(route)) {
        // 反対側の画面を指すハッシュは、履歴を増やさずに今の画面へ書き換える（AC-012）。
        history.replaceState(null, '', hashOfRoute(route));
      }
      if (route !== 'practice' || ui.practice.view !== 'play') {
        // 名前の選択は、他の画面へ移る・練習から離れると解除する（AC-040）。
        ui.practice.swapFirst = null;
      }
      rememberScreens(services.screenMemory, teamId, mode, route, ui.practice.view);
      syncStandingsRefresh(actionContext, route);
      if ((ADMIN_TAB_ROUTES as readonly string[]).includes(route)) {
        lastTabHash = `#/${route}`;
      }
      syncSettingsDraft(actionContext, route);
      ctx.render(route);
      restoreReloadFocus();
    } catch (cause) {
      logger.error('画面の更新で例外が発生しました', cause);
    }
  };

  /**
   * 「再読み込み」を押したあと、読み込み中は押したボタンが消えるため、再び失敗してボタンが戻ったらそこへフォーカスを返す。
   * 読み込みが終わった（Loading 以外になった）時点で役目を終える。
   */
  const restoreReloadFocus = (): void => {
    if (!reloadFocusPending) {
      return;
    }
    const button = document.getElementById(TEAM_CHOICES_RELOAD_ID);
    if (button instanceof HTMLElement) {
      button.focus();
    }
    if (services.teamChoices.model().status !== 'Loading') {
      reloadFocusPending = false;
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

  /** 押している状態を終える。待たせていた描き直しがあれば 
edraw が true のときに行う。 */
  const endPress = (redraw: boolean): void => {
    pressing = false;
    if (pressGuardTimer !== null) {
      clearTimeout(pressGuardTimer);
      pressGuardTimer = null;
    }
    if (redraw && redrawAfterPress) {
      refresh();
    }
  };
  /** 練習用モーダルの dialog 自身か（余白 0 のため、背景のクリックだけが dialog 自身を target にする）。 */
  const isPracticeModal = (target: EventTarget | null): boolean =>
    target instanceof HTMLDialogElement && target.id === PRACTICE_MODAL_ID;

  const onPressStart = (event: Event): void => {
    pressStartedOnPracticeModal = isPracticeModal(event.target);
    pressing = true;
    if (pressGuardTimer !== null) {
      clearTimeout(pressGuardTimer);
    }
    pressGuardTimer = setTimeout(() => endPress(true), PRESS_GUARD_MS);
  };
  /** 離した直後は、同じ操作の click が続くため、その後で待たせていた描き直しを行う。 */
  const onPressEnd = (): void => {
    setTimeout(() => endPress(true), 0);
  };
  /** click の処理（操作による描き直し）の前に、押している状態を終える。 */
  const onClickCapture = (): void => {
    endPress(false);
    setTimeout(() => endPress(true), 0);
  };

  const onClick = (event: Event): void => {
    if (isPracticeModal(event.target)) {
      // 押し始めも背景のときだけ閉じる（欄で文字を選ぼうと押し始めて背景で離したときは、入力を壊さないため閉じない）。
      const pressedOnBackdrop = pressStartedOnPracticeModal;
      pressStartedOnPracticeModal = false;
      if (pressedOnBackdrop) {
        run(() => closePracticeModal(actionContext));
      }
      return;
    }
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null;
    if (element === null || !root.contains(element)) {
      return;
    }
    if (element.dataset['action'] === 'team-choices-reload') {
      reloadFocusPending = true;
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
      default: {
        const practiceForm = form.dataset['form'] ?? '';
        if (practiceForm.startsWith(PRACTICE_PREFIX)) {
          run(() => submitPracticeForm(actionContext, practiceForm));
        }
        return;
      }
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
        updateLoginSubmit(actionContext);
      } else if (field === 'dialog-text') {
        changeDialogText(actionContext, target.value);
      } else if (SETTINGS_FIELDS.has(field)) {
        changeSettingsField(actionContext, field as keyof SettingsFormValues, target.value);
      } else if (field.startsWith(PRACTICE_PREFIX)) {
        handlePracticeInput(actionContext, field, practiceValueOf(target));
      }
    });
  };

  const onChange = (event: Event): void => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.dataset['input'] === 'team-id') {
      const value = target.value;
      run(() => selectTeam(actionContext, value));
      return;
    }
    if (target instanceof HTMLInputElement && target.dataset['input'] === 'import-file' && target.files?.[0] !== undefined) {
      const file = target.files[0];
      run(() => analyzeImport(actionContext, file));
      return;
    }
    if ((target instanceof HTMLInputElement || target instanceof HTMLSelectElement) && (target.dataset['input'] ?? '').startsWith(PRACTICE_PREFIX)) {
      onPracticeChange(target);
    }
  };
  /** 練習の入力欄の確定（コート数・日付・取込ファイル・選択欄）。 */
  const onPracticeChange = (target: HTMLInputElement | HTMLSelectElement): void => {
    const field = target.dataset['input'] ?? '';
    if (target instanceof HTMLInputElement && field === 'practice-roster-file') {
      const file = target.files?.[0];
      if (file !== undefined) {
        run(async () => {
          await importCsv(actionContext, file);
          target.value = '';
        });
      }
      return;
    }
    handlePracticeInput(actionContext, field, practiceValueOf(target));
  };

  /** Escape で閉じる。練習用モーダルは closePracticeModal、確認ダイアログは closeDialog（取り消し扱い）。 */
  const onCancel = (event: Event): void => {
    if (!(event.target instanceof HTMLDialogElement)) {
      return;
    }
    event.preventDefault();
    if (isPracticeModal(event.target)) {
      run(() => closePracticeModal(actionContext));
    } else {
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
    tickCount += 1;
    if (tickCount % MODE_RETRY_TICKS === 0) {
      run(() => retryModeSync(actionContext));
    }
  };
  /** 通信が戻ったとき、保存待ちのモードを再送する（AC-076）。 */
  const onOnline = (): void => {
    run(() => retryModeSync(actionContext));
  };
  root.addEventListener('pointerdown', onPressStart, true);
  root.addEventListener('mousedown', onPressStart, true);
  root.addEventListener('pointerup', onPressEnd, true);
  root.addEventListener('mouseup', onPressEnd, true);
  root.addEventListener('pointercancel', onPressEnd, true);
  root.addEventListener('click', onClickCapture, true);
  root.addEventListener('click', onClick);
  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('cancel', onCancel, true);
  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('online', onOnline);
  const unsubscribeSession = services.session.subscribe(() => refresh());
  const unsubscribeWorkspace = services.workspace.subscribe(() => refresh());
  const unsubscribePractice = services.practice.workspace.subscribe(() => refresh());
  const unsubscribeTeamChoices = services.teamChoices.subscribe(() => refresh());
  const tickTimer = setInterval(onTick, MILLISECONDS_PER_SECOND);
  refresh();

  return () => {
    unsubscribeSession();
    unsubscribeWorkspace();
    unsubscribePractice();
    unsubscribeTeamChoices();
    clearInterval(tickTimer);
    stopStandingsRefresh();
    if (noticeTimer !== null) {
      clearTimeout(noticeTimer);
    }
    endPress(false);
    root.removeEventListener('pointerdown', onPressStart, true);
    root.removeEventListener('mousedown', onPressStart, true);
    root.removeEventListener('pointerup', onPressEnd, true);
    root.removeEventListener('mouseup', onPressEnd, true);
    root.removeEventListener('pointercancel', onPressEnd, true);
    root.removeEventListener('click', onClickCapture, true);
    root.removeEventListener('click', onClick);
    root.removeEventListener('submit', onSubmit);
    root.removeEventListener('input', onInput);
    root.removeEventListener('change', onChange);
    root.removeEventListener('cancel', onCancel, true);
    window.removeEventListener('hashchange', onHashChange);
    window.removeEventListener('online', onOnline);
  };
}
