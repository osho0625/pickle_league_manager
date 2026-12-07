import type { Gender } from '@/domain/practice/gender';
import type { MemberId } from '@/domain/practice/member-id';
import type { PracticeResult } from '@/domain/practice/practice-error';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { createLogger } from '@/shared/logger';
import type { ActionContext } from '@/presentation/admin/handler-support';
const logger = createLogger('presentation/admin-practice-roster');
/** 修正の保存: 名前と性別を1回の更新で変える（片方だけ変わって保存されることがない）。 */
function renameAndChangeGender(session: PracticeSession, id: MemberId, name: string, gender: Gender): PracticeResult<PracticeSession> {
  const renamed = session.renameMember(id, name);
  return renamed.ok ? renamed.value.changeGender(id, gender) : renamed;
}
/** 修正中の状態を空に戻す。 */
function clearEditing(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  practice.editingMemberId = null;
  practice.editNameInput = '';
  practice.editGenderInput = 'UNSET';
  practice.editError = null;
}
/**
 * 名簿に1人追加する（追加フォームの入力を使う）。失敗の理由は追加欄の下に出す（同名・文字数・100名。AC-072・074）。
 * 成功したら名前の入力欄を空にする（性別の選択は残す）。
 */
export function addMember(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  const result = ctx.services.practice.workspace.update((session) => session.addMember(practice.memberNameInput, practice.memberGenderInput));
  practice.rosterError = result.ok ? null : result.error;
  if (result.ok) {
    practice.memberNameInput = '';
  }
  ctx.rerender();
}
/**
 * 選んだ CSV を名簿に取り込み、結果（追加 N 件・飛ばした M 件。または読めなかった理由）を画面に出す（AC-073）。
 * ファイルを読めなかったときも例外を出さず「読めなかった」と表示する。
 * @param file 選んだファイル
 */
export async function importCsv(ctx: ActionContext, file: File): Promise<void> {
  const practice = ctx.ui.practice;
  let bytes: ArrayBuffer | null = null;
  try {
    bytes = await file.arrayBuffer();
  } catch (error) {
    logger.warning(`CSV ファイルを読み取れませんでした（${error instanceof Error ? error.name : 'unknown'}）`);
  }
  if (bytes === null) {
    practice.importSummary = { error: 'UNREADABLE' };
  } else {
    const outcome = ctx.services.practice.rosterImport.importCsv(bytes);
    practice.importSummary = outcome.ok ? { added: outcome.added, skipped: outcome.skipped } : { error: outcome.reason };
  }
  ctx.rerender();
}
/**
 * 名簿の1人の修正を始める（その人の名前・性別を入力欄に入れる）。名簿にいない人は無視する。
 * @param id 修正する人
 */
export function startEditMember(ctx: ActionContext, id: MemberId): void {
  const member = ctx.services.practice.workspace.model().session?.roster.find(id);
  if (member === undefined || !member.active) {
    return;
  }
  const practice = ctx.ui.practice;
  practice.editingMemberId = id.value;
  practice.editNameInput = member.name.value;
  practice.editGenderInput = member.gender;
  practice.editError = null;
  ctx.rerender();
}
/** 修正中の人の名前・性別を保存する（AC-075）。失敗の理由は修正欄に出し、修正は続ける。 */
export function saveMember(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  const target = practice.editingMemberId;
  if (target === null) {
    return;
  }
  const session = ctx.services.practice.workspace.model().session;
  const member = session?.roster.members.find((candidate) => candidate.id.value === target);
  if (member === undefined) {
    clearEditing(ctx);
    ctx.rerender();
    return;
  }
  const result = ctx.services.practice.workspace.update((current) => renameAndChangeGender(current, member.id, practice.editNameInput, practice.editGenderInput));
  if (result.ok) {
    clearEditing(ctx);
  } else {
    practice.editError = result.error;
  }
  ctx.rerender();
}
/** 修正を取り消す（入力欄の値と失敗の理由を捨てる）。 */
export function cancelEditMember(ctx: ActionContext): void {
  clearEditing(ctx);
  ctx.rerender();
}
/**
 * 名簿から1人外す（確認なし。作成済みのラウンドの表示には残る。AC-076）。
 * @param id 外す人
 */
export function removeMember(ctx: ActionContext, id: MemberId): void {
  const result = ctx.services.practice.workspace.update((session) => session.removeMember(id));
  const practice = ctx.ui.practice;
  if (result.ok) {
    if (practice.editingMemberId === id.value) {
      clearEditing(ctx);
    }
    practice.rosterError = null;
  } else {
    practice.rosterError = result.error;
  }
  ctx.rerender();
}
