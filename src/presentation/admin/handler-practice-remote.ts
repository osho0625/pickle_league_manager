import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { createLogger } from '@/shared/logger';
import type { ActionContext } from '@/presentation/admin/handler-support';
import { messageOfRemoteFailure } from '@/presentation/admin/practice-messages';
import { resetOnSessionChange } from '@/presentation/admin/practice-ui-state';
const logger = createLogger('presentation/admin-practice-remote');
const UNEXPECTED_TEXT = '操作できませんでした。もう一度お試しください';
const PIN_REQUIRED_TEXT = '運営PINを入力してください';
const NOT_FOUND_TEXT = 'その練習会は見つかりませんでした（削除された可能性があります）';
/** 練習のダイアログを閉じて、PIN・エラー・送信中の状態を空に戻す（ログアウトからも使う。端末内の練習の内容には触れない）。 */
export function closeDialog(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  practice.dialog = null;
  practice.dialogContext = null;
  practice.dialogPin = '';
  practice.dialogError = null;
  practice.dialogBusy = false;
}
/** アップロード済みの一覧にある練習会の概要（ダイアログの表示用）。見つからなければ null。 */
function remoteSummaryOf(ctx: ActionContext, id: PracticeSessionId): PracticeSessionSummary | null {
  return ctx.ui.practice.remote.sessions.find((summary) => summary.id.equals(id)) ?? null;
}

/** アップロード済みの一覧にある練習会の名前。見つからなければ null。 */
function remoteNameOf(ctx: ActionContext, id: PracticeSessionId): string | null {
  return remoteSummaryOf(ctx, id)?.name.value ?? null;
}
/** アップロード済みの練習会を端末に読み込んだあとの状態の初期化と通知。 */
function reflectLoaded(ctx: ActionContext): void {
  resetOnSessionChange(ctx.ui.practice);
  ctx.notify({ text: '読み込みました。続きから記録できます', kind: 'ok' });
}
/** PIN 入力のダイアログを開く（アップロード）。PIN は毎回入力する（ログイン済みでも）。 */
export function askUpload(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  practice.dialog = { kind: 'PRACTICE-PIN-UPLOAD' };
  practice.dialogContext = { kind: 'upload' };
  practice.dialogPin = '';
  practice.dialogError = null;
  practice.dialogBusy = false;
  ctx.rerender();
}
/**
 * PIN 入力のダイアログを開く（削除）。一覧にない練習会は無視する。
 * @param id 削除する練習会
 */
export function askDelete(ctx: ActionContext, id: PracticeSessionId): void {
  const summary = remoteSummaryOf(ctx, id);
  if (summary === null) {
    return;
  }
  const practice = ctx.ui.practice;
  practice.dialog = { kind: 'PRACTICE-PIN-DELETE', sessionName: summary.name.value, sessionDate: summary.date.value };
  practice.dialogContext = { kind: 'delete', id };
  practice.dialogPin = '';
  practice.dialogError = null;
  practice.dialogBusy = false;
  ctx.rerender();
}
/** アップロード済みの練習会の一覧を読み込む（PIN なし。AC-053）。失敗は一覧の欄に出す。 */
export async function refreshRemote(ctx: ActionContext): Promise<void> {
  const remote = ctx.ui.practice.remote;
  remote.status = 'Loading';
  ctx.rerender();
  const outcome = await ctx.services.practice.remote.listRemote();
  if (outcome.ok) {
    remote.status = 'Loaded';
    remote.sessions = outcome.sessions;
    remote.failure = null;
  } else {
    remote.status = 'Failed';
    remote.failure = outcome.failure;
  }
  ctx.rerender();
}
/** 読み込みの結果を反映する。上書きの確認が要るときだけダイアログを開く。 */
async function loadAndReflect(ctx: ActionContext, id: PracticeSessionId, confirmedOverwrite: boolean): Promise<boolean> {
  const outcome = await ctx.services.practice.remote.loadRemote(id, confirmedOverwrite);
  if (outcome.ok) {
    reflectLoaded(ctx);
    return true;
  }
  if ('needsConfirm' in outcome) {
    const practice = ctx.ui.practice;
    practice.dialog = { kind: 'PRACTICE-OVERWRITE', sessionName: remoteNameOf(ctx, id) ?? '' };
    practice.dialogContext = { kind: 'overwrite', id };
    practice.dialogPin = '';
    practice.dialogError = null;
    practice.dialogBusy = false;
    return false;
  }
  const text = 'notFound' in outcome ? NOT_FOUND_TEXT : messageOfRemoteFailure(outcome.failure);
  ctx.notify({ text, kind: 'error' });
  return false;
}
/**
 * アップロード済みの練習会を端末に読み込む（PIN なし。AC-054）。同じ ID の練習会が端末にあるときは上書きの確認を出す（AC-102）。
 * @param id 読み込む練習会
 */
export async function loadRemote(ctx: ActionContext, id: PracticeSessionId): Promise<void> {
  try {
    await loadAndReflect(ctx, id, false);
  } catch (error) {
    logger.error(`練習会の読み込みで想定外の失敗（${error instanceof Error ? error.name : 'unknown'}）`);
    ctx.notify({ text: UNEXPECTED_TEXT, kind: 'error' });
  }
  ctx.rerender();
}
/** ダイアログの確定の中身（種類ごと）。PIN は引数だけで受け、保持しない。成功なら true。 */
async function runConfirmed(ctx: ActionContext, pin: string): Promise<boolean> {
  const practice = ctx.ui.practice;
  const context = practice.dialogContext;
  if (context === null) {
    return false;
  }
  if (context.kind === 'overwrite') {
    return loadAndReflect(ctx, context.id, true);
  }
  if (pin === '') {
    practice.dialogError = PIN_REQUIRED_TEXT;
    return false;
  }
  const outcome = context.kind === 'upload' ? await ctx.services.practice.remote.upload(pin) : await ctx.services.practice.remote.remove(pin, context.id);
  if (!outcome.ok) {
    practice.dialogError = messageOfRemoteFailure(outcome.failure);
    return false;
  }
  ctx.notify({ text: context.kind === 'upload' ? 'アップロードしました' : '削除しました', kind: 'ok' });
  if (context.kind === 'delete') {
    closeDialog(ctx);
    await refreshRemote(ctx);
  }
  return true;
}
/**
 * ダイアログの確定。PIN 入力欄の値を取り出して即座に欄を空にし、アップロード・削除・上書き読み込みを行う（AC-050）。
 * 失敗（誤PIN・ロック・通信失敗）はダイアログ内に出し、ダイアログは閉じない（AC-052・100）。成功したら閉じる。
 */
export async function confirmDialog(ctx: ActionContext): Promise<void> {
  const practice = ctx.ui.practice;
  if (practice.dialog === null || practice.dialogBusy) {
    return;
  }
  const pin = practice.dialogPin;
  practice.dialogPin = '';
  practice.dialogBusy = true;
  practice.dialogError = null;
  ctx.rerender();
  let succeeded = false;
  try {
    succeeded = await runConfirmed(ctx, pin);
  } catch (error) {
    logger.error(`練習のダイアログの確定で想定外の失敗（${error instanceof Error ? error.name : 'unknown'}）`);
    practice.dialogError = UNEXPECTED_TEXT;
  }
  practice.dialogBusy = false;
  if (succeeded) {
    closeDialog(ctx);
  }
  ctx.rerender();
}
/** ダイアログを閉じる（何も変えない）。送信中は閉じない。 */
export function cancelDialog(ctx: ActionContext): void {
  if (ctx.ui.practice.dialogBusy) {
    return;
  }
  closeDialog(ctx);
  ctx.rerender();
}
