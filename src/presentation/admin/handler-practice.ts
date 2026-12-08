import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { Gender } from '@/domain/practice/gender';
import { MemberId } from '@/domain/practice/member-id';
import { addMember, cancelEditMember, pickGender, removeMember, saveMember, startEditMember, toggleParticipation } from '@/presentation/admin/handler-practice-roster';
import { cancelSwap, pickSwap, redoRound, startRound, startSwap } from '@/presentation/admin/handler-practice-play';
import {
  openMemberSettings,
  setFixedPartner,
  toggleAvoidOpponent,
  toggleAvoidPair,
  toggleMatchup,
  togglePairKind,
} from '@/presentation/admin/handler-practice-settings';
import type { ActionContext } from '@/presentation/admin/handler-support';
import { PRACTICE_VIEWS } from '@/presentation/admin/practice-ui-state';
import type { AdminRoute } from '@/presentation/admin/routing';
import { createLogger } from '@/shared/logger';
const logger = createLogger('presentation/admin-practice');
const PRACTICE_PREFIX = 'practice-';
const UNEXPECTED_TEXT = '操作できませんでした。もう一度お試しください';
const GENDERS: readonly Gender[] = ['MALE', 'FEMALE', 'UNSET'];
/** 成績を取り直す間隔（表示中のみ。ミリ秒）。 */
export const STANDINGS_REFRESH_MS = 30_000;
let standingsTimer: ReturnType<typeof setInterval> | null = null;
/** 画面の属性の文字列を、名簿の人の ID にする。uuid でないものは null（属性が書き換えられても無視する）。 */
function memberIdOf(raw: string | undefined): MemberId | null {
  if (raw === undefined) {
    return null;
  }
  try {
    return MemberId.of(raw);
  } catch (error) {
    if (error instanceof DomainValidationError) {
      return null;
    }
    throw error;
  }
}
/** 非同期の操作を開始する。想定外の失敗はログ（種別だけ）に残し、通知を出す。 */
function runAsync(ctx: ActionContext, task: Promise<void>): void {
  task.catch((error: unknown) => {
    logger.error(`練習の操作で想定外の失敗（${error instanceof Error ? error.name : 'unknown'}）`);
    ctx.notify({ text: UNEXPECTED_TEXT, kind: 'error' });
    ctx.rerender();
  });
}
/** 成績の再取得の周期を止める。 */
export function stopStandingsRefresh(): void {
  if (standingsTimer !== null) {
    clearInterval(standingsTimer);
    standingsTimer = null;
  }
}
/** 成績の画面を開いたとき・開いている間の再取得（開いたとき1回＋表示中は30秒ごと）。 */
function startStandingsRefresh(ctx: ActionContext): void {
  stopStandingsRefresh();
  const { workspace } = ctx.services.practice;
  runAsync(ctx, workspace.refreshProgress());
  standingsTimer = setInterval(() => {
    if (document.visibilityState === 'visible') {
      runAsync(ctx, workspace.refreshProgress());
    }
  }, STANDINGS_REFRESH_MS);
}
/**
 * 成績の定期取得を、いま表示している画面に合わせる。練習の成績を表示している間だけ動かし（開いたとき1回＋30秒ごと）、
 * 下部画面の切替・上部タブの切替・ログアウトなどでそれ以外になったら止める。動いている間は何度呼んでも取り直さない。
 * @param ctx 操作の部品
 * @param route いま表示する画面
 */
export function syncStandingsRefresh(ctx: ActionContext, route: AdminRoute): void {
  if (route === 'practice' && ctx.ui.practice.view === 'standings') {
    if (standingsTimer === null) {
      startStandingsRefresh(ctx);
    }
    return;
  }
  stopStandingsRefresh();
}
/** 人を指す操作（`data-member` を使うもの）。ID が不正なら何もしない。 */
function withMember(element: HTMLElement, run: (id: MemberId) => void): void {
  const id = memberIdOf(element.dataset['member']);
  if (id !== null) {
    run(id);
  }
}
/** 人と相手を指す操作（`data-member` と `data-other`）。どちらかが不正なら何もしない。 */
function withMemberAndOther(element: HTMLElement, run: (id: MemberId, other: MemberId) => void): void {
  const id = memberIdOf(element.dataset['member']);
  const other = memberIdOf(element.dataset['other']);
  if (id !== null && other !== null) {
    run(id, other);
  }
}
/** 名簿の操作。扱ったら true。 */
function dispatchRoster(ctx: ActionContext, action: string, element: HTMLElement): boolean {
  switch (action) {
    case 'practice-participation':
      withMember(element, (id) => toggleParticipation(ctx, id));
      return true;
    case 'practice-gender': {
      const gender = GENDERS.find((candidate) => candidate === element.dataset['gender']);
      if (gender !== undefined) {
        pickGender(ctx, element.dataset['field'], gender);
      }
      return true;
    }
    case 'practice-member-edit-start':
      withMember(element, (id) => startEditMember(ctx, id));
      return true;
    case 'practice-member-edit-cancel':
      cancelEditMember(ctx);
      return true;
    case 'practice-member-remove':
      withMember(element, (id) => removeMember(ctx, id));
      return true;
    default:
      return false;
  }
}
/** 試合の操作。扱ったら true。 */
function dispatchPlay(ctx: ActionContext, action: string, element: HTMLElement): boolean {
  switch (action) {
    case 'practice-round-start':
      startRound(ctx);
      return true;
    case 'practice-redo':
      redoRound(ctx);
      return true;
    case 'practice-swap-start':
      startSwap(ctx);
      return true;
    case 'practice-swap-pick':
      withMember(element, (id) => pickSwap(ctx, id));
      return true;
    case 'practice-swap-cancel':
      cancelSwap(ctx);
      return true;
    default:
      return false;
  }
}
/** 対戦設定の操作。扱ったら true。 */
function dispatchSettings(ctx: ActionContext, action: string, element: HTMLElement): boolean {
  switch (action) {
    case 'practice-matchup':
      toggleMatchup(ctx, element.dataset['kind'] ?? '');
      return true;
    case 'practice-settings-open': {
      const id = memberIdOf(element.dataset['member']);
      if (id !== null) {
        openMemberSettings(ctx, id);
      }
      return true;
    }
    case 'practice-pair-kind':
      withMember(element, (id) => togglePairKind(ctx, id, element.dataset['kind'] ?? ''));
      return true;
    case 'practice-avoid-pair':
      withMemberAndOther(element, (id, other) => toggleAvoidPair(ctx, id, other));
      return true;
    case 'practice-avoid-opponent':
      withMemberAndOther(element, (id, other) => toggleAvoidOpponent(ctx, id, other));
      return true;
    case 'practice-fixed-partner':
      withMemberAndOther(element, (id, other) => setFixedPartner(ctx, id, other));
      return true;
    case 'practice-fixed-clear':
      withMember(element, (id) => setFixedPartner(ctx, id, null));
      return true;
    default:
      return false;
  }
}
/** 保存状態バーの操作。扱ったら true。 */
function dispatchStatus(ctx: ActionContext, action: string): boolean {
  const { workspace, sync } = ctx.services.practice;
  switch (action) {
    case 'practice-sync-retry':
      sync.resume();
      return true;
    case 'practice-discard-rejected':
      sync.discardRejected();
      return true;
    case 'practice-reload':
      runAsync(ctx, workspace.reload());
      return true;
    default:
      return false;
  }
}
/**
 * `data-action` が `practice-` で始まる操作を振り分ける（既存の `dispatchAction` から呼ばれる）。
 * 未知の `practice-*` と、書き換えられた属性（不正な ID・種類）は何も変えずに無視する。非同期の操作は内部で開始する。
 * @returns `practice-` で始まる操作なら true（既存の振り分けへ進ませない）。それ以外は false
 */
export function dispatchPracticeAction(ctx: ActionContext, element: HTMLElement): boolean {
  const action = element.dataset['action'] ?? '';
  if (!action.startsWith(PRACTICE_PREFIX)) {
    return false;
  }
  if (action === 'practice-view') {
    const view = PRACTICE_VIEWS.find((candidate) => candidate === element.dataset['view']);
    if (view !== undefined) {
      ctx.ui.practice.view = view;
      ctx.rerender();
    }
    return true;
  }
  if (!dispatchRoster(ctx, action, element) && !dispatchPlay(ctx, action, element) && !dispatchSettings(ctx, action, element)) {
    dispatchStatus(ctx, action);
  }
  return true;
}
/**
 * `data-input` が `practice-` で始まる入力欄の値を `ui.practice` に反映する（再描画しない。入力中のフォーカスを保つ）。
 * @returns `practice-` で始まる欄なら true
 */
export function handlePracticeInput(ctx: ActionContext, field: string, value: string): boolean {
  if (!field.startsWith(PRACTICE_PREFIX)) {
    return false;
  }
  const practice = ctx.ui.practice;
  switch (field) {
    case 'practice-member-name':
      practice.memberNameInput = value;
      break;
    case 'practice-edit-name':
      practice.editNameInput = value;
      break;
    case 'practice-court-count':
      practice.courtCountInput = value;
      break;
    default:
      break;
  }
  return true;
}
/** `data-form` が `practice-` で始まるフォームの確定を振り分ける。未知のフォームは無視する。 */
export function submitPracticeForm(ctx: ActionContext, form: string): void {
  switch (form) {
    case 'practice-member-add':
      addMember(ctx);
      break;
    case 'practice-member-edit':
      saveMember(ctx);
      break;
    default:
      break;
  }
}