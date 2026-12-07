import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import type { WorkspaceModel } from '@/application/admin/admin-workspace-model';
import type { SchedulePreview } from '@/application/admin/event-admin-service';
import type { PracticeRecordWorkspaceModel } from '@/application/admin/practice/practice-record-workspace-model';
import type { PendingUndo } from '@/application/admin/undo/undo-registry';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { DisplayMode } from '@/domain/team/display-mode';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { RoundNumber } from '@/domain/schedule/round-number';
import { formatClock } from '@/shared/format-clock';
import { PlayDate } from '@/domain/practice/play-date';
import { createLogger } from '@/shared/logger';
import { h } from '@/presentation/admin/dom';
import { describeLogin } from '@/presentation/admin/login-state';
import { captureFocus, restoreFocus } from '@/presentation/admin/focus-memory';
import { renderDialog } from '@/presentation/admin/render-dialog';
import { renderEdit } from '@/presentation/admin/render-edit';
import { renderEvents } from '@/presentation/admin/render-events';
import { renderImport } from '@/presentation/admin/render-import';
import { renderLogin } from '@/presentation/admin/render-login';
import { renderModeSelect } from '@/presentation/admin/render-mode-select';
import { renderPractice } from '@/presentation/admin/render-practice';
import { renderPracticeClearConfirm } from '@/presentation/admin/render-practice-clear-confirm';
import type { ScoreCommit } from '@/presentation/admin/render-practice-round';
import { renderProgress } from '@/presentation/admin/render-progress';
import { renderSettings } from '@/presentation/admin/render-settings';
import { QR_CANVAS_ID, QR_ERROR_SELECTOR, renderShare } from '@/presentation/admin/render-share';
import { ADMIN_TAB_ROUTES, type AdminRoute } from '@/presentation/admin/routing';
import type { AdminNotice, AdminUiState } from '@/presentation/admin/ui-state';

/** `renderAdminApp` に渡す、描画に必要な部品と画面の状態。 */
export interface AdminRenderContext {
  readonly session: AdminSessionModel;
  readonly workspace: WorkspaceModel;
  readonly route: AdminRoute;
  /** 現在の表示モード（A-MODE の「選択中」表示用）。省略時は未選択。 */
  readonly mode?: DisplayMode;
  /** ログイン中のチームの表示名（共通ヘッダーに出す。AC-088）。省略・空のときは出さない。 */
  readonly teamName?: string;
  readonly now: Date;
  readonly pending: PendingUndo | null;
  readonly ui: AdminUiState;
  /** 練習会の作業場の現在値（練習の画面）。 */
  readonly practice: PracticeRecordWorkspaceModel;
  /** 練習の画面が使う今日（JST。YYYY-MM-DD）とドラムロール確定の保存。省略時は今日をローカル日付、保存なし。 */
  readonly practiceActions?: { readonly today: string; readonly onScore: ScoreCommit };
  /** 閲覧ページの固定URL（A-SHARE）。 */
  readonly publicUrl: string;
  /** 時刻プレビューの計算（`EventAdminService.previewSchedule`）。 */
  readonly previewSchedule: (draft: { startTime: string; matchMinutes: string }, roundCount: number) => SchedulePreview;
  /** QRコードを描く（`renderQrCode`。コンポジションルートから注入する）。 */
  readonly drawQr: (canvas: HTMLCanvasElement, url: string) => Promise<void>;
}

const logger = createLogger('presentation/admin-render-app');
const overviewBuilder = new RoundOverviewBuilder();
const TAB_LABELS: Readonly<Record<(typeof ADMIN_TAB_ROUTES)[number], { icon: string; text: string }>> = {
  progress: { icon: '▶', text: '進行' },
  edit: { icon: '✎', text: '編集' },
  import: { icon: '⇪', text: '取込' },
  settings: { icon: '⚙', text: '設定' },
  share: { icon: '▣', text: '共有' },
};
const MILLISECONDS_PER_SECOND = 1000;

function headerStatusText(snapshot: EventSnapshot | null): string {
  if (snapshot === null) {
    return '現在ラウンド: --';
  }
  const round = snapshot.event.currentRound;
  const roundText = round.isNotStarted() ? '未開始' : `R${round.toInt()} ${snapshot.schedule().startTimeOf(RoundNumber.of(round.toInt())).format()}`;
  const updated = snapshot.event.matchTableUpdatedAt === null ? '試合表なし' : `試合表更新 ${formatClock(snapshot.event.matchTableUpdatedAt)}`;
  return `現在ラウンド: ${roundText} ・ ${updated}`;
}

/**
 * 交流戦のイベント管理への入口を出すか。練習モードの画面と、練習が選択中のモード選択画面（A-MODE）では出さない（AC-033）。
 * 交流戦・未選択のときは出す。
 */
function showEventEntry(ctx: AdminRenderContext): boolean {
  return ctx.route !== 'practice' && !(ctx.route === 'mode' && ctx.mode === 'practice');
}

function header(ctx: AdminRenderContext): HTMLElement {
  const snapshot = ctx.workspace.snapshot;
  const eventName = snapshot === null ? 'イベント未選択' : snapshot.event.name.value;
  const teamName = ctx.teamName ?? '';
  const eventButton = !showEventEntry(ctx)
    ? []
    : [h('a', { class: 'event-button', text: `${eventName} ▼`, attrs: { href: '#/events', 'aria-label': `イベント管理（現在: ${eventName}）` } })];
  return h('header', { class: 'admin-header' }, [
    ...(teamName === '' ? [] : [h('div', { class: 'team-name', text: teamName })]),
    h('div', { class: 'row' }, [
      ...eventButton,
      h('a', { class: 'btn secondary header-button', text: 'モード切替', attrs: { href: '#/mode' } }),
      h('button', { class: 'btn secondary header-button', text: 'ログアウト', attrs: { type: 'button', 'data-action': 'logout' } }),
    ]),
    h('div', { class: 'status-row', text: headerStatusText(snapshot), attrs: { role: 'status' } }),
  ]);
}

function tabBar(route: AdminRoute): HTMLElement {
  const tabs = ADMIN_TAB_ROUTES.map((target) =>
    h('a', { class: target === route ? 'on' : '', attrs: { role: 'tab', href: `#/${target}`, 'aria-selected': String(target === route) } }, [
      h('b', { text: TAB_LABELS[target].icon, attrs: { 'aria-hidden': 'true' } }),
      document.createTextNode(TAB_LABELS[target].text),
    ]),
  );
  return h('nav', { class: 'tabbar', attrs: { role: 'tablist', 'aria-label': '運営メニュー' } }, tabs);
}

/**
 * 「元に戻す」トーストを描く（gui-design.md 2.8・2.10）。取り消せる操作がなければ null。
 * @param pending 取り消せる直前の操作と残り時間
 * @returns トースト要素。取り消しは `data-action="undo"` で受ける
 */
export function renderUndoToast(pending: PendingUndo | null): HTMLElement | null {
  if (pending === null) {
    return null;
  }
  const seconds = Math.ceil(pending.remainingMs / MILLISECONDS_PER_SECOND);
  return h('div', { class: 'toast', attrs: { role: 'status' } }, [
    h('span', { text: `「${pending.label}」を取り消せます（あと${seconds}秒）` }),
    h('button', { class: 'btn secondary toast-button', text: '元に戻す', attrs: { type: 'button', 'data-action': 'undo' } }),
  ]);
}

function noticeElement(notice: AdminNotice | null): HTMLElement {
  const element = h('p', {
    class: notice === null ? 'notice' : `notice ${notice.kind}`,
    text: notice?.text ?? '',
    attrs: { role: notice?.kind === 'error' ? 'alert' : 'status' },
  });
  element.hidden = notice === null;
  return element;
}

type MessageAction = 'events' | 'reload' | 'none';

function messageScreen(text: string, action: MessageAction): HTMLElement {
  const actionElement =
    action === 'events'
      ? [h('a', { class: 'btn secondary link-button', text: 'イベント管理へ', attrs: { href: '#/events' } })]
      : action === 'reload'
        ? [h('button', { class: 'btn secondary', text: '再読み込み', attrs: { type: 'button', 'data-action': 'reload' } })]
        : [];
  return h('main', { class: 'admin-main' }, [h('section', { class: 'card' }, [h('p', { class: 'warn', text, attrs: { role: 'status' } }), ...actionElement])]);
}

function loadingScreen(): HTMLElement {
  return h('main', { class: 'admin-main' }, [h('div', { class: 'skeleton' }), h('div', { class: 'skeleton', attrs: { style: 'width:70%' } }), h('p', { class: 'sub small', text: '読み込み中…', attrs: { role: 'status' } })]);
}

function clampRound(ctx: AdminRenderContext, snapshot: EventSnapshot): number {
  const roundCount = snapshot.roundCount();
  const wanted = ctx.ui.editRound ?? Math.max(1, snapshot.event.currentRound.toInt());
  return Math.min(Math.max(1, wanted), Math.max(1, roundCount));
}

function snapshotBody(ctx: AdminRenderContext, snapshot: EventSnapshot): HTMLElement {
  const { ui } = ctx;
  switch (ctx.route) {
    case 'edit': {
      const selected = clampRound(ctx, snapshot);
      const overview = snapshot.matchTable === null ? null : overviewBuilder.buildRound(snapshot, RoundNumber.of(selected));
      return renderEdit({ snapshot, selectedRound: selected, overview, busyRef: ui.busyRef, statusText: ui.editStatusText });
    }
    case 'import':
      return renderImport({ preview: ui.importPreview, state: ui.importState, snapshot, result: ui.importResult });
    case 'settings': {
      if (ui.settings === null) {
        return loadingScreen();
      }
      const remoteChanged = snapshot.event.revision !== ui.settings.baseRevision;
      const preview = ctx.previewSchedule(ui.settings.values, snapshot.roundCount());
      return renderSettings({
        draft: ui.settings.values,
        issues: ui.settings.issues,
        preview,
        remoteChanged,
        busy: ui.busy,
        statusText: ui.settings.statusText,
      });
    }
    case 'share':
      return renderShare({ publicUrl: ctx.publicUrl });
    default: {
      const current = snapshot.event.currentRound.roundNumber();
      const overview = current === null || snapshot.matchTable === null ? null : overviewBuilder.buildRound(snapshot, current);
      return renderProgress({ snapshot, overview, busy: ui.busy });
    }
  }
}

function body(ctx: AdminRenderContext): HTMLElement {
  if (ctx.route === 'events') {
    return renderEvents({ summaries: ctx.workspace.summaries, reviewing: ctx.ui.reviewing, targetEventId: ctx.workspace.targetEventId, busy: ctx.ui.busy });
  }
  const { snapshot, status, error } = ctx.workspace;
  if (snapshot !== null) {
    const main = snapshotBody(ctx, snapshot);
    if (error === 'Communication') {
      main.prepend(h('p', { class: 'banner', text: '最新の情報を取得できていません。自動で再試行しています', attrs: { role: 'status' } }));
    }
    return main;
  }
  if (status === 'Error' && error === 'NoEvent') {
    return messageScreen('現在のイベントがありません。イベント管理から新規作成してください', showEventEntry(ctx) ? 'events' : 'none');
  }
  if (status === 'Error') {
    return messageScreen('試合表を取得できませんでした。通信を確認して再読み込みしてください', 'reload');
  }
  return loadingScreen();
}

function loginScreen(ctx: AdminRenderContext): HTMLElement[] {
  const description = describeLogin(ctx.session, ctx.now, ctx.ui.pinInput, ctx.ui.loginCommunicationError, {
    teamIdInput: ctx.ui.teamIdInput,
    rejected: ctx.ui.loginRejected,
  });
  return [renderLogin({ description, teamIdInput: ctx.ui.teamIdInput, pinInput: ctx.ui.pinInput, showPin: ctx.ui.showPin, verifying: ctx.session.state === 'Verifying' })];
}

function appScreen(ctx: AdminRenderContext): HTMLElement[] {
  const toast = renderUndoToast(ctx.pending);
  if (ctx.route === 'mode') {
    const modeBody = renderModeSelect({ current: ctx.mode ?? 'unselected', saving: ctx.ui.modeSaving, errorMessage: ctx.ui.modeError });
    return [header(ctx), noticeElement(ctx.ui.notice), modeBody, ...(toast === null ? [] : [toast])];
  }
  return [header(ctx), noticeElement(ctx.ui.notice), body(ctx), ...(toast === null ? [] : [toast]), tabBar(ctx.route)];
}

/**
 * 練習の画面（練習モード）。ヘッダーとトーストを付け、交流戦のタブバーは付けない（ログイン必須。AC-035）。
 */
function practiceScreen(ctx: AdminRenderContext): HTMLElement[] {
  const main = h('main', { class: 'admin-main' }, [renderPractice({ model: ctx.practice, ui: ctx.ui.practice, today: ctx.practiceActions?.today ?? PlayDate.fromInstant(ctx.now).value, onScore: ctx.practiceActions?.onScore ?? (() => undefined), reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches })]);
  const toast = renderUndoToast(ctx.pending);
  return [header(ctx), noticeElement(ctx.ui.notice), main, ...(toast === null ? [] : [toast])];
}
function drawQrIfShown(root: HTMLElement, ctx: AdminRenderContext): void {
  const canvas = root.querySelector<HTMLCanvasElement>(`#${QR_CANVAS_ID}`);
  if (canvas === null) {
    return;
  }
  ctx.drawQr(canvas, ctx.publicUrl).catch((cause: unknown) => {
    logger.error('QRコードを作成できませんでした', cause);
    canvas.hidden = true;
    const message = root.querySelector<HTMLElement>(QR_ERROR_SELECTOR);
    if (message !== null) {
      message.hidden = false;
    }
  });
}

/**
 * ヘッダー・ステータス行・タブバー・本文・トースト・ダイアログを描き直す（function-spec-admin-page.md 12）。
 * 未認証はA-LOGINだけを描く。フォーカス（入力欄の選択範囲を含む）とスクロール位置は維持する。
 * 描画中の例外はログに残し、全画面のエラー表示で代替する（画面を真っ白にしない）。
 * @param root 描画先（`#app`）
 * @param ctx 認証状態・ワークスペース・画面の状態・描画に必要な関数
 */
export function renderAdminApp(root: HTMLElement, ctx: AdminRenderContext): void {
  const previous = captureFocus(root);
  const scrollY = window.scrollY;
  try {
    const loggedIn = ctx.session.state === 'LoggedIn' && ctx.route !== 'login';
    const isPractice = loggedIn && ctx.route === 'practice';
    if (isPractice) {
      root.replaceChildren(...practiceScreen(ctx));
    } else {
      root.replaceChildren(...(loggedIn ? appScreen(ctx) : loginScreen(ctx)));
    }
    if (isPractice && ctx.ui.practice.clearConfirmOpen) {
      const dialog = renderPracticeClearConfirm({ busy: ctx.ui.practice.clearBusy });
      root.append(dialog);
      dialog.showModal();
    } else if (loggedIn && ctx.ui.dialog !== null && (!isPractice || ctx.ui.dialog.kind === 'DLG-10')) {
      const dialog = renderDialog(ctx.ui.dialog);
      root.append(dialog);
      dialog.showModal();
    }
    if (loggedIn && !isPractice) {
      drawQrIfShown(root, ctx);
    }
  } catch (cause) {
    logger.error('画面の描画に失敗しました', cause);
    root.replaceChildren(
      h('main', { class: 'admin-main' }, [h('section', { class: 'card', attrs: { role: 'alert' } }, [h('h2', { text: '画面を表示できませんでした。ページを再読み込みしてください' })])]),
    );
    return;
  }
  restoreFocus(root, previous, ctx.ui.returnFocusKey, ctx.ui.dialog !== null || ctx.ui.practice.clearConfirmOpen);
  window.scrollTo(0, scrollY);
}

/**
 * 設定不備などで起動できないときの、全画面メッセージを描く。接続情報（キー・URL）の値は表示しない。
 * @param root 描画先（`#app`）
 * @param kind `config`＝接続設定の不備、`unexpected`＝想定外のエラー
 */
export function renderAdminConfigError(root: HTMLElement, kind: 'config' | 'unexpected'): void {
  const message = kind === 'config' ? '接続設定が不足しているため、運営ページを開始できません。運営の管理者に連絡してください' : '運営ページを開始できませんでした。ページを再読み込みしてください';
  root.replaceChildren(h('main', { class: 'admin-main' }, [h('section', { class: 'card', attrs: { role: 'alert' } }, [h('h2', { text: message })])]));
}
