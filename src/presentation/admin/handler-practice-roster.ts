import type { PracticeApplyResult } from '@/application/admin/practice/practice-record-workspace-model';
import type { Gender } from '@/domain/practice/gender';
import { MemberId } from '@/domain/practice/member-id';
import type { ActionContext } from '@/presentation/admin/handler-support';
import { createLogger } from '@/shared/logger';
const logger = createLogger('presentation/admin-practice-roster');
/** 修正中の状態を空に戻す。 */
function clearEditing(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  practice.editingMemberId = null;
  practice.editNameInput = '';
  practice.editGenderInput = 'UNSET';
  practice.editError = null;
}
/**
 * 名簿に1人追加する（追加フォームの入力を使う。不参加で入る）。失敗の理由は追加欄の下に出す。
 * 成功したら名前の入力欄を空にする（性別の選択は残す）。
 */
export function addMember(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  const { workspace } = ctx.services.practice;
  const id = MemberId.of(workspace.newId());
  const result = workspace.apply((record) => {
    const added = record.addMember(practice.memberNameInput, practice.memberGenderInput, id);
    return added.ok ? { ok: true, value: { record: added.value, operation: { kind: 'upsertMember', id } } } : added;
  });
  practice.rosterError = result.ok ? null : result.error;
  if (result.ok) {
    practice.memberNameInput = '';
  }
  ctx.rerender();
}
/**
 * 選んだ CSV を名簿に取り込み、結果（追加 N 件・飛ばした M 件。または読めなかった理由）を画面に出す（AC-065・135）。
 * ファイルを読めなかったときも例外を出さず「読めなかった」と表示する。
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
/** 名簿の1人の修正を始める（その人の名前・性別を入力欄に入れる）。名簿にいない人は無視する。 */
export function startEditMember(ctx: ActionContext, id: MemberId): void {
  const member = ctx.services.practice.workspace.model().record.roster.find(id);
  if (member === undefined) {
    return;
  }
  const practice = ctx.ui.practice;
  practice.editingMemberId = id.value;
  practice.editNameInput = member.name.value;
  practice.editGenderInput = member.gender;
  practice.editError = null;
  ctx.rerender();
}
/** 修正中の人の名前・性別を保存する。失敗の理由は修正欄に出し、修正は続ける。 */
export function saveMember(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  const target = practice.editingMemberId;
  if (target === null) {
    return;
  }
  const { workspace } = ctx.services.practice;
  const id = workspace.model().record.roster.members.find((candidate) => candidate.id.value === target)?.id;
  if (id === undefined) {
    clearEditing(ctx);
    ctx.rerender();
    return;
  }
  const result = workspace.apply((record) => {
    const modified = record.modifyMember(id, practice.editNameInput, practice.editGenderInput);
    return modified.ok ? { ok: true, value: { record: modified.value, operation: { kind: 'upsertMember', id } } } : modified;
  });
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
/** 名簿から1人外す（確認なし。作成済みのラウンドの表示には残る。AC-076）。 */
export function removeMember(ctx: ActionContext, id: MemberId): void {
  const practice = ctx.ui.practice;
  const result = ctx.services.practice.workspace.apply((record) => {
    const removed = record.removeMember(id);
    return removed.ok ? { ok: true, value: { record: removed.value, operation: { kind: 'deleteMember', id } } } : removed;
  });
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
/** 参加・不参加を1回で切り替える（AC-048）。作成済みのラウンドは変えない。 */
export function toggleParticipation(ctx: ActionContext, id: MemberId): void {
  const result: PracticeApplyResult = ctx.services.practice.workspace.apply((record) => {
    const member = record.roster.find(id);
    if (member === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    const next = record.setParticipation(id, !member.isParticipating());
    return next.ok ? { ok: true, value: { record: next.value, operation: { kind: 'setParticipation', id } } } : next;
  });
  ctx.ui.practice.rosterError = result.ok ? null : result.error;
  ctx.rerender();
}
/** 全員の参加状態を1回の操作で変える（バッチ RPC 1回）。 */
export function setAllParticipation(ctx: ActionContext, participating: boolean): void {
  ctx.services.practice.workspace.apply((record) => ({
    ok: true,
    value: { record: record.setAllParticipation(participating), operation: { kind: 'setAllParticipation', participating } },
  }));
  ctx.ui.practice.rosterError = null;
  ctx.rerender();
}
/** 性別ボタンの選択を画面の状態に入れる（追加フォームか修正中の行）。 */
export function pickGender(ctx: ActionContext, field: string | undefined, gender: Gender): void {
  if (field === 'edit') {
    ctx.ui.practice.editGenderInput = gender;
  } else if (field === 'add') {
    ctx.ui.practice.memberGenderInput = gender;
  } else {
    return;
  }
  ctx.rerender();
}