import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import type { WorkspaceModel } from '@/application/admin/admin-workspace-model';
import type { SchedulePreview } from '@/application/admin/event-admin-service';
import type { PracticeRecordWorkspaceModel } from '@/application/admin/practice/practice-record-workspace-model';
import type { TeamChoiceModel } from '@/application/admin/team-choice-service';
import type { PendingUndo } from '@/application/admin/undo/undo-registry';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { DisplayMode } from '@/domain/team/display-mode';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { RoundNumber } from '@/domain/schedule/round-number';
import { PlayDate } from '@/domain/practice/play-date';
import { createLogger } from '@/shared/logger';
import { h } from '@/presentation/admin/dom';
import { renderIconButton } from '@/presentation/admin/icon-button';
import { describeLogin, resolveSelectedTeamId } from '@/presentation/admin/login-state';
import { renderPaddleIcon } from '@/presentation/admin/paddle-icon';
import { captureFocus, restoreFocus } from '@/presentation/admin/focus-memory';
import { renderDialog } from '@/presentation/admin/render-dialog';
import { renderEdit } from '@/presentation/admin/render-edit';
import { renderEvents } from '@/presentation/admin/render-events';
import { renderImport } from '@/presentation/admin/render-import';
import { renderLogin } from '@/presentation/admin/render-login';
import { renderPractice } from '@/presentation/admin/render-practice';
import { renderPracticeModal } from '@/presentation/admin/render-practice-modal';
import { renderProgress } from '@/presentation/admin/render-progress';
import { renderSettings } from '@/presentation/admin/render-settings';
import { QR_CANVAS_ID, QR_ERROR_SELECTOR, renderShare } from '@/presentation/admin/render-share';
import { MATCH_TAB_ITEMS, PRACTICE_TAB_ITEMS, renderBottomTabBar, renderModeToggle } from '@/presentation/admin/render-tab-bars';
import type { AdminRoute } from '@/presentation/admin/routing';
import type { AdminNotice, AdminUiState } from '@/presentation/admin/ui-state';

/** `renderAdminApp` に渡す、描画に必要な部品と画面の状態。 */
export interface AdminRenderContext {
  readonly session: AdminSessionModel;
  readonly workspace: WorkspaceModel;
  readonly route: AdminRoute;
  /** 現在の表示モード（上部タブの選択）。省略時は未確定。 */
  readonly mode?: DisplayMode;
  /** サーバーのモードを取得できなかったか（未確定のとき、読み込み中ではなく案内を出す）。 */
  readonly modeLoadFailed?: boolean;
  /** ログイン中のチームの表示名（共通ヘッダーに出す。AC-088）。省略・空のときは出さない。 */
  readonly teamName?: string;
  readonly now: Date;
  readonly pending: PendingUndo | null;
  readonly ui: AdminUiState;
  /** 練習会の作業場の現在値（練習の画面）。 */
  readonly practice: PracticeRecordWorkspaceModel;
  /** 練習の画面が使う今日（JST。YYYY-MM-DD）。省略時は今日をローカル日付。 */
  readonly practiceActions?: { readonly today: string };
  /** 閲覧ページの固定URL（A-SHARE）。 */
  readonly publicUrl: string;
  /** ログイン画面のチーム一覧と読み込み状態。省略時は未読み込み（Idle）として描く。 */
  readonly teamChoices?: TeamChoiceModel;
  /** 時刻プレビューの計算（`EventAdminService.previewSchedule`）。 */
  readonly previewSchedule: (draft: { startTime: string; matchMinutes: string }, roundCount: number) => SchedulePreview;
  /** QRコードを描く（`renderQrCode`。コンポジションルートから注入する）。 */
  readonly drawQr: (canvas: HTMLCanvasElement, url: string) => Promise<void>;
}

const logger = createLogger('presentation/admin-render-app');
const overviewBuilder = new RoundOverviewBuilder();
const MILLISECONDS_PER_SECOND = 1000;
const IDLE_TEAM_CHOICES: TeamChoiceModel = { status: 'Idle', choices: [] };

/**
 * 共通ヘッダー。パドル・チーム名・練習/交流戦の切替・ログアウトのアイコンの4部品だけを、この順に並べる（AC-043・AC-032）。
 * チーム名は長いと CSS で1行に省略するため、全文を `title` と `aria-label` に持たせる。空のときは要素を作らない（AC-044）。
 */
function header(ctx: AdminRenderContext): HTMLElement {
  const teamName = ctx.teamName ?? '';
  const logout = renderIconButton({ icon: 'logout', label: 'ログアウト', id: 'admin-logout', action: 'logout', data: {} });
  logout.classList.add('header-logout');
  return h('header', { class: 'admin-header' }, [
    renderPaddleIcon(),
    ...(teamName === '' ? [] : [h('div', { class: 'team-name', text: teamName, attrs: { title: teamName, 'aria-label': teamName } })]),
    renderModeToggle(ctx.mode ?? 'unselected'),
    logout,
  ]);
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

type MessageAction = 'reload' | 'create-event' | 'none';

function messageActionElements(action: MessageAction): HTMLElement[] {
  if (action === 'reload') {
    return [h('button', { class: 'btn secondary', text: '再読み込み', attrs: { type: 'button', 'data-action': 'reload' } })];
  }
  if (action === 'create-event') {
    return [h('button', { class: 'btn', text: 'イベントを作る', attrs: { type: 'button', 'data-action': 'new-event' } })];
  }
  return [];
}

function messageScreen(text: string, action: MessageAction): HTMLElement {
  const actionElement = messageActionElements(action);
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
    default: {
      const current = snapshot.event.currentRound.roundNumber();
      const overview = current === null || snapshot.matchTable === null ? null : overviewBuilder.buildRound(snapshot, current);
      return renderProgress({ snapshot, overview, busy: ui.busy });
    }
  }
}

function body(ctx: AdminRenderContext): HTMLElement {
  if (ctx.route === 'share') {
    // QR と URL はチームIDだけから作れるため、イベントの有無・試合表の読み込み状態に関係なく出す（DD-QR-3）。
    return renderShare({ publicUrl: ctx.publicUrl });
  }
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
    return messageScreen('現在のイベントがありません', 'create-event');
  }
  if (status === 'Error') {
    return messageScreen('試合表を取得できませんでした。通信を確認して再読み込みしてください', 'reload');
  }
  return loadingScreen();
}

function loginScreen(ctx: AdminRenderContext): HTMLElement[] {
  const choices = ctx.teamChoices ?? IDLE_TEAM_CHOICES;
  const options = choices.choices.map((team) => ({ id: team.id.value, name: team.displayName.value }));
  const selectedTeamId = resolveSelectedTeamId(
    options.map((option) => option.id),
    ctx.ui.teamIdInput,
  );
  const description = describeLogin(ctx.session, ctx.now, ctx.ui.pinInput, ctx.ui.loginCommunicationError, {
    teamSelected: selectedTeamId !== '',
    rejected: ctx.ui.loginRejected,
  });
  return [
    renderLogin({
      description,
      teams: { status: choices.status, options },
      selectedTeamId,
      pinInput: ctx.ui.pinInput,
      showPin: ctx.ui.showPin,
      verifying: ctx.session.state === 'Verifying',
    }),
  ];
}

function isModeUnresolved(ctx: AdminRenderContext): boolean {
  return ctx.mode === undefined || ctx.mode === 'unselected';
}
/** モードが決まるまでの本文。取得に失敗していれば案内、そうでなければ読み込み中（A-MODE は出さない。AC-004）。 */
function modeUnresolvedScreen(ctx: AdminRenderContext): HTMLElement {
  return ctx.modeLoadFailed === true
    ? messageScreen('現在の表示を確認できませんでした。上のタブから「練習」か「交流戦」を選んでください', 'none')
    : loadingScreen();
}
function appScreen(ctx: AdminRenderContext): HTMLElement[] {
  const toast = renderUndoToast(ctx.pending);
  const toastElements = toast === null ? [] : [toast];
  if (isModeUnresolved(ctx)) {
    return [header(ctx), noticeElement(ctx.ui.notice), modeUnresolvedScreen(ctx), ...toastElements];
  }
  return [header(ctx), noticeElement(ctx.ui.notice), body(ctx), ...toastElements, renderBottomTabBar(MATCH_TAB_ITEMS, ctx.route, '運営メニュー')];
}
/**
 * 練習の画面（練習モード）。ヘッダー・トースト・練習の下部タブバーを付ける（ログイン必須。AC-035）。
 */
function practiceScreen(ctx: AdminRenderContext): HTMLElement[] {
  const main = h('main', { class: 'admin-main' }, [renderPractice({ model: ctx.practice, ui: ctx.ui.practice, today: ctx.practiceActions?.today ?? PlayDate.fromInstant(ctx.now).value, publicUrl: ctx.publicUrl })]);
  const toast = renderUndoToast(ctx.pending);
  return [header(ctx), noticeElement(ctx.ui.notice), main, ...(toast === null ? [] : [toast]), renderBottomTabBar(PRACTICE_TAB_ITEMS, ctx.ui.practice.view, '練習メニュー')];
}
/** ログイン済みで、モードが決まった練習の画面か。 */
function isPracticeScreen(ctx: AdminRenderContext): boolean {
  return ctx.session.state === 'LoggedIn' && ctx.route === 'practice' && !isModeUnresolved(ctx);
}
/** 練習のモーダルの本文（`.practice-modal-body`）のスクロール位置。描き直しで先頭へ戻らないよう、描く前に覚える。なければ 0。 */
function practiceModalScrollTop(root: HTMLElement): number {
  return root.querySelector<HTMLElement>('.practice-modal-body')?.scrollTop ?? 0;
}
/**
 * 練習のモーダル（⚙・✐）を `root` に足して `showModal()` で開き、本文のスクロール位置を戻す。
 * @param root 描画先
 * @param ctx 描画の状態
 * @param scrollTop 描き直す前に覚えたスクロール位置
 * @returns モーダルを描いたか
 */
function showPracticeModal(root: HTMLElement, ctx: AdminRenderContext, scrollTop: number): boolean {
  const { record } = ctx.practice;
  const dialog = renderPracticeModal({ roster: record.roster, settings: record.settings, ui: ctx.ui.practice });
  if (dialog === null) {
    return false;
  }
  root.append(dialog);
  dialog.showModal();
  const modalBody = dialog.querySelector<HTMLElement>('.practice-modal-body');
  if (modalBody !== null) {
    modalBody.scrollTop = scrollTop;
  }
  return true;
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
  const modalScrollTop = practiceModalScrollTop(root);
  let modalShown = false;
  try {
    const loggedIn = ctx.session.state === 'LoggedIn' && ctx.route !== 'login';
    const isPractice = loggedIn && ctx.route === 'practice' && !isModeUnresolved(ctx);
    if (isPractice) {
      root.replaceChildren(...practiceScreen(ctx));
    } else {
      root.replaceChildren(...(loggedIn ? appScreen(ctx) : loginScreen(ctx)));
    }
    if (loggedIn && ctx.ui.dialog !== null && (!isPractice || ctx.ui.dialog.kind === 'DLG-10')) {
      const dialog = renderDialog(ctx.ui.dialog);
      root.append(dialog);
      dialog.showModal();
    }
    if (isPractice) {
      modalShown = showPracticeModal(root, ctx, modalScrollTop);
    }
    if (loggedIn) {
      drawQrIfShown(root, ctx);
    }
  } catch (cause) {
    logger.error('画面の描画に失敗しました', cause);
    root.replaceChildren(
      h('main', { class: 'admin-main' }, [h('section', { class: 'card', attrs: { role: 'alert' } }, [h('h2', { text: '画面を表示できませんでした。ページを再読み込みしてください' })])]),
    );
    return;
  }
  const overlayOpen = ctx.ui.dialog !== null || modalShown;
  restoreFocus(root, previous, ctx.ui.returnFocusKey, overlayOpen);
  if (isPracticeScreen(ctx) && !overlayOpen) {
    // 復帰は1回で使い切る（残すと、あとの描き直しで⚙・✐へフォーカスが勝手に戻る）。
    ctx.ui.returnFocusKey = null;
  }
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
