import type { PracticeOpResult } from '@/application/admin/practice/practice-workspace-model';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeDate } from '@/domain/practice/practice-date';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import type { Gender } from '@/domain/practice/gender';
import { createLogger } from '@/shared/logger';
import type { ActionContext } from '@/presentation/admin/handler-support';
import { cancelDialog, askDelete, askUpload, confirmDialog, loadRemote, refreshRemote } from '@/presentation/admin/handler-practice-remote';
import { addMember, cancelEditMember, removeMember, saveMember, startEditMember } from '@/presentation/admin/handler-practice-roster';
import { cancelSwap, clearParticipants, pickSwap, recordScore, redoRound, selectAllParticipants, startRound, startSwap, toggleParticipant } from '@/presentation/admin/handler-practice-play';
import {
  openMemberSettings,
  setFixedPartner,
  toggleAvoidOpponent,
  toggleAvoidPair,
  toggleMatchup,
  togglePairKind,
} from '@/presentation/admin/handler-practice-settings';
import { messageOfPracticeError } from '@/presentation/admin/practice-messages';
import { resetOnSessionChange, type PracticeView } from '@/presentation/admin/practice-ui-state';
const logger = createLogger('presentation/admin-practice');
const PRACTICE_PREFIX = 'practice-';
const UNEXPECTED_TEXT = '操作できませんでした。もう一度お試しください';
const VIEWS: readonly PracticeView[] = ['play', 'roster', 'settings', 'standings', 'sessions'];
const GENDERS: readonly Gender[] = ['MALE', 'FEMALE', 'UNSET'];
/** 名前・日付の入力欄を空にしたことを表す値（空文字は「まだ触っていない」を表すため、空白1つで区別する）。 */
const CLEARED_FIELD = ' ';
/** 画面の属性の文字列を、名簿の人の ID にする。整数でないものは null（属性が書き換えられても無視する）。 */
function memberIdOf(raw: string | undefined): MemberId | null {
  if (raw === undefined || !/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    return null;
  }
  try {
    return MemberId.of(Number(raw));
  } catch (error) {
    if (error instanceof DomainValidationError) {
      return null;
    }
    throw error;
  }
}
/** 画面の属性の文字列を、練習会の ID にする。形式が違うものは null。 */
function sessionIdOf(raw: string | undefined): PracticeSessionId | null {
  if (raw === undefined) {
    return null;
  }
  try {
    return PracticeSessionId.of(raw);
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
/** 開いている練習会が変わる操作（新しい練習会・端末内の練習会を開く）の結果を反映する。 */
function reflectSessionChange(ctx: ActionContext, result: PracticeOpResult): void {
  if (result.ok) {
    resetOnSessionChange(ctx.ui.practice);
  } else {
    ctx.notify({ text: messageOfPracticeError(result.error), kind: 'error' });
  }
  ctx.rerender();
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
/** 練習会を指す操作（`data-id`）。ID が不正なら何もしない。 */
function withSession(element: HTMLElement, run: (id: PracticeSessionId) => void): void {
  const id = sessionIdOf(element.dataset['id']);
  if (id !== null) {
    run(id);
  }
}
/** 試合・名簿の操作。扱ったら true。 */
function dispatchPlayAndRoster(ctx: ActionContext, action: string, element: HTMLElement): boolean {
  switch (action) {
    case 'practice-score':
      recordScore(ctx, element);
      return true;
    case 'practice-participant':
      withMember(element, (id) => toggleParticipant(ctx, id));
      return true;
    case 'practice-participants-all':
      selectAllParticipants(ctx);
      return true;
    case 'practice-participants-none':
      clearParticipants(ctx);
      return true;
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
/** 人ごとの設定を開く（開く人は data-other）。 */
function openMemberSettingsOf(ctx: ActionContext, element: HTMLElement): void {
  const id = memberIdOf(element.dataset['other']);
  if (id !== null) {
    openMemberSettings(ctx, id);
  }
}
/** 設定の操作。扱ったら true。 */
function dispatchSettings(ctx: ActionContext, action: string, element: HTMLElement): boolean {
  switch (action) {
    case 'practice-matchup':
      toggleMatchup(ctx, element.dataset['kind'] ?? '');
      return true;
    case 'practice-settings-open':
      openMemberSettingsOf(ctx, element);
      return true;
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
/** 練習会・アップロードの操作。扱ったら true。 */
function dispatchSessions(ctx: ActionContext, action: string, element: HTMLElement): boolean {
  const workspace = ctx.services.practice.workspace;
  switch (action) {
    case 'practice-session-new':
      reflectSessionChange(ctx, workspace.startNew({ carryRoster: ctx.ui.practice.carryRoster }));
      return true;
    case 'practice-session-open':
      withSession(element, (id) => reflectSessionChange(ctx, workspace.open(id)));
      return true;
    case 'practice-upload-ask':
      askUpload(ctx);
      return true;
    case 'practice-remote-refresh':
      runAsync(ctx, refreshRemote(ctx));
      return true;
    case 'practice-remote-load':
      withSession(element, (id) => runAsync(ctx, loadRemote(ctx, id)));
      return true;
    case 'practice-remote-delete':
      withSession(element, (id) => askDelete(ctx, id));
      return true;
    case 'practice-dialog-cancel':
      cancelDialog(ctx);
      return true;
    default:
      return false;
  }
}
/**
 * `data-action` が `practice-` で始まる操作を振り分ける（既存の `dispatchAction` から呼ばれる）。
 * 未知の `practice-*` と、書き換えられた属性（不正な ID・種類）は何も変えずに無視する。非同期の操作は内部で開始する。
 * @param ctx 操作の文脈
 * @param element 押された要素
 * @returns `practice-` で始まる操作なら true（既存の振り分けへ進ませない）。それ以外は false
 */
export function dispatchPracticeAction(ctx: ActionContext, element: HTMLElement): boolean {
  const action = element.dataset['action'] ?? '';
  if (!action.startsWith(PRACTICE_PREFIX)) {
    return false;
  }
  if (action === 'practice-view') {
    const view = VIEWS.find((candidate) => candidate === element.dataset['view']);
    if (view !== undefined) {
      ctx.ui.practice.view = view;
      ctx.rerender();
    }
    return true;
  }
  if (!dispatchPlayAndRoster(ctx, action, element) && !dispatchSettings(ctx, action, element)) {
    dispatchSessions(ctx, action, element);
  }
  return true;
}
/**
 * `data-input` が `practice-` で始まる入力欄の値を `ui.practice` に反映する（再描画しない。入力中のフォーカスを保つ）。
 * @param field `data-input` の値
 * @param value 入力欄の値（チェック欄は `'true'`／`'false'`）
 * @returns `practice-` で始まる欄なら true
 */
export function handlePracticeInput(ctx: ActionContext, field: string, value: string): boolean {
  if (!field.startsWith(PRACTICE_PREFIX)) {
    return false;
  }
  const practice = ctx.ui.practice;
  const gender = GENDERS.find((candidate) => candidate === value);
  switch (field) {
    case 'practice-member-name':
      practice.memberNameInput = value;
      break;
    case 'practice-member-gender':
      practice.memberGenderInput = gender ?? practice.memberGenderInput;
      break;
    case 'practice-edit-name':
      practice.editNameInput = value;
      break;
    case 'practice-edit-gender':
      practice.editGenderInput = gender ?? practice.editGenderInput;
      break;
    case 'practice-court-count':
      practice.courtCountInput = value;
      break;
    case 'practice-session-name':
      practice.sessionNameInput = value === '' ? CLEARED_FIELD : value;
      break;
    case 'practice-session-date':
      practice.sessionDateInput = value === '' ? CLEARED_FIELD : value;
      break;
    case 'practice-carry-roster':
      practice.carryRoster = value === 'true';
      break;
    case 'practice-dialog-pin':
      practice.dialogPin = value;
      break;
    default:
      break;
  }
  return true;
}
/** 練習会の名前・日付を確定する（入力欄が空のものは今の値のまま）。規則に合わなければ理由を出して変えない（AC-107・108）。 */
function submitSessionInfo(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  const current = ctx.services.practice.workspace.model().session;
  if (current === null) {
    return;
  }
  const name = PracticeSessionName.parse(practice.sessionNameInput === '' ? current.name.value : practice.sessionNameInput);
  const date = PracticeDate.parse(practice.sessionDateInput === '' ? current.date.value : practice.sessionDateInput);
  if (!name.ok || !date.ok) {
    practice.sessionInfoError = !name.ok ? name.error : date.ok ? null : date.error;
    ctx.rerender();
    return;
  }
  const result = ctx.services.practice.workspace.update((session) => ({ ok: true, value: session.withName(name.value).withDate(date.value) }));
  practice.sessionInfoError = null;
  if (result.ok) {
    practice.sessionNameInput = '';
    practice.sessionDateInput = '';
  }
  ctx.rerender();
}
/**
 * `data-form` が `practice-` で始まるフォームの確定を振り分ける。未知のフォームは無視する。
 * @param form `data-form` の値
 */
export function submitPracticeForm(ctx: ActionContext, form: string): void {
  switch (form) {
    case 'practice-member-add':
      addMember(ctx);
      break;
    case 'practice-member-edit':
      saveMember(ctx);
      break;
    case 'practice-session-info':
      submitSessionInfo(ctx);
      break;
    case 'practice-dialog':
      runAsync(ctx, confirmDialog(ctx));
      break;
    default:
      break;
  }
}
