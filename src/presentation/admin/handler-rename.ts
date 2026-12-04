import type { EditOutcome, EditWarning } from '@/application/admin/match-table-edit-service';
import type { RenameScope } from '@/domain/match-table/rename-plan';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import { PlayerName } from '@/domain/names/player-name';
import {
  attempt,
  closeDialog,
  requireSnapshot,
  settleInputDialog,
  slotLabelOf,
  withBusy,
  type ActionContext,
  type Attempt,
} from '@/presentation/admin/handler-support';
import { messageOfOperationError } from '@/presentation/admin/messages';
import type { AdminNotice } from '@/presentation/admin/ui-state';

/** 名前変更で、入れる名前がそのラウンドで欠席として記録されているときの文言（DLG-5 の警告・保存後の通知で共有）。 */
export const ABSENT_TEXT = 'この人は欠席として記録されています';

/** 名前変更で、同じラウンドに同じ名前があるときの文言。 */
const DUPLICATE_TEXT = '同じラウンドに同じ名前があります';

/**
 * 保存後の通知に添える警告の文言。名簿に無い名前（NOT_IN_ROSTER）は「名簿に加えました」で伝えるため、重ねて出さない（null）。
 * `Record` にして、警告の種類が増えたとき型検査で漏れに気づけるようにする。
 */
const RENAME_WARNING_TEXT: Readonly<Record<EditWarning, string | null>> = {
  NOT_IN_ROSTER: null,
  ABSENT_PLAYER: ABSENT_TEXT,
  DUPLICATE_IN_ROUND: DUPLICATE_TEXT,
};

/** DLG-9 の選択肢として受け付ける範囲（画面の属性から来た値を検証する）。 */
const SCOPES: readonly RenameScope[] = ['SLOT', 'FROM_ROUND', 'ALL'];

/** 名前変更の対象（通知の文言に使う）。 */
export interface RenameTarget {
  /** 選んだ範囲。 */
  readonly scope: RenameScope;
  /** 変更前の名前（DLG-5・DLG-9 に出した旧名）。 */
  readonly originalName: string;
  /** 新しい名前（正規化済み）。 */
  readonly newName: string;
  /** 起点の枠のラウンド。 */
  readonly originRound: number;
}

function isRenameScope(value: string | undefined): value is RenameScope {
  return SCOPES.some((scope) => scope === value);
}

/** 範囲の文（「この枠だけ」では無し）。 */
function scopeSentenceOf(target: RenameTarget, outcome: EditOutcome): string | null {
  const { originalName: old, newName, originRound } = target;
  const count = outcome.renamedSlotCount;
  switch (target.scope) {
    case 'SLOT':
      return null;
    case 'FROM_ROUND': {
      const absence = outcome.absenceRecorded ? `。${old}はR${originRound}から欠席になりました` : '';
      return `R${originRound}以降の${old}の枠を${count}件、${newName}に変更しました${absence}`;
    }
    case 'ALL': {
      const removal = outcome.rosterRemoved ? `。${old}を名簿から外しました` : '';
      return `すべてのラウンドの${old}の枠を${count}件、${newName}に変更しました${removal}`;
    }
  }
}

/**
 * 名前変更の保存後に出す通知を組み立てる（純粋。delta-design-presentation.md E-3）。
 * 範囲の文・名簿への追加・警告（欠席・同じラウンドの重複の先頭1件）を「。」でつなぐ。「この枠だけ」で伝えることが無ければ null。
 * @param target 選んだ範囲・旧名・新しい名前・起点のラウンド
 * @param outcome 名前変更の結果（実際に変わった件数・名簿・欠席の記録・警告）
 * @returns 通知。範囲の文があれば `ok`、この枠だけなら `info`。変更が無かったときも null
 */
export function renameNoticeOf(target: RenameTarget, outcome: EditOutcome): AdminNotice | null {
  if (outcome.renamedSlotCount === 0) {
    return null;
  }
  const scopeSentence = scopeSentenceOf(target, outcome);
  const warning = outcome.warnings.map((code) => RENAME_WARNING_TEXT[code]).find((text) => text !== null) ?? null;
  const parts = [scopeSentence, outcome.rosterAdded ? `${target.newName}を名簿に加えました` : null, warning].filter(
    (part): part is string => part !== null,
  );
  if (parts.length === 0) {
    return null;
  }
  return { text: parts.join('。'), kind: scopeSentence === null ? 'info' : 'ok' };
}

/** 名前変更を保存し、成功したらダイアログを閉じて通知を出す。失敗は呼び出し側が扱う。 */
async function save(ctx: ActionContext, ref: SlotRef, target: RenameTarget): Promise<Attempt<EditOutcome>> {
  const snapshot = requireSnapshot(ctx);
  if (snapshot === null) {
    return { ok: false, error: null };
  }
  const onUndoSkipped = (): void => {
    ctx.ui.undoSkipped = true;
  };
  const result = await withBusy(ctx, ref, () =>
    ctx.services.editService.renameSlot(snapshot, ref, target.newName, target.scope, onUndoSkipped),
  );
  if (result.ok) {
    closeDialog(ctx);
    const notice = renameNoticeOf(target, result.value);
    if (notice !== null) {
      ctx.notify(notice);
    }
  }
  return result;
}

/**
 * DLG-5（名前変更）の保存。新しい名前＝旧名なら閉じるだけ、旧名の枠が1つだけなら「この枠だけ」で保存、
 * 同じ名前の枠がほかにもあれば DLG-9（どこまで変更しますか）へ進む（保存はまだしない）。名前の不正は入力欄の下に出す。
 * @param ctx 操作の部品
 */
export async function saveRename(ctx: ActionContext): Promise<void> {
  const { dialog, dialogContext } = ctx.ui;
  const snapshot = requireSnapshot(ctx);
  if (dialog?.kind !== 'DLG-5' || dialogContext?.kind !== 'slot' || snapshot === null) {
    return;
  }
  const { ref } = dialogContext;
  const decision = await attempt(ctx, () => Promise.resolve().then(() => ctx.services.editService.planRename(snapshot, ref, dialog.draft)));
  if (!decision.ok) {
    settleInputDialog(ctx, decision.error, '名前');
    return;
  }
  const plan = decision.value;
  switch (plan.kind) {
    case 'unchanged':
      closeDialog(ctx);
      return;
    case 'direct': {
      const parsed = PlayerName.parse(dialog.draft);
      const newName = parsed.ok ? parsed.value.value : dialog.draft;
      const target: RenameTarget = { scope: 'SLOT', originalName: dialog.currentName, newName, originRound: ref.round.value };
      const result = await save(ctx, ref, target);
      if (!result.ok) {
        settleInputDialog(ctx, result.error, '名前');
      }
      return;
    }
    case 'choose':
      ctx.ui.dialog = {
        kind: 'DLG-9',
        slotLabel: slotLabelOf(ref),
        originalName: plan.originalName,
        newName: plan.newName,
        originRound: ref.round.value,
        fromRoundCount: plan.fromRoundCount,
        allCount: plan.allCount,
        busy: false,
      };
      ctx.ui.dialogContext = { kind: 'rename-scope', ref, newName: plan.newName };
      ctx.rerender();
      return;
  }
}

/**
 * DLG-9 の選択肢（この枠だけ／このラウンド以降／すべてのラウンド）。選んだ範囲で保存する。
 * `data-scope` が3つの値以外なら無視する。保存中の二重確定は無視する。
 * 拒否（重複・欠席・名簿が上限）などの失敗は通知欄に出してダイアログを閉じる。通信の失敗は開いたままにして再試行できるようにする。
 * @param ctx 操作の部品
 * @param element 押された選択肢（`data-scope` を持つ）
 */
export async function chooseRenameScope(ctx: ActionContext, element: HTMLElement): Promise<void> {
  const { dialog, dialogContext } = ctx.ui;
  const scope = element.dataset['scope'];
  if (dialog?.kind !== 'DLG-9' || dialogContext?.kind !== 'rename-scope' || dialog.busy || ctx.ui.busy || !isRenameScope(scope)) {
    return;
  }
  ctx.ui.dialog = { ...dialog, busy: true };
  const target: RenameTarget = { scope, originalName: dialog.originalName, newName: dialogContext.newName, originRound: dialog.originRound };
  const result = await save(ctx, dialogContext.ref, target);
  if (result.ok) {
    return;
  }
  if (result.error !== null && messageOfOperationError(result.error).action === 'retry') {
    ctx.ui.dialog = { ...dialog, busy: false };
    ctx.rerender();
    return;
  }
  closeDialog(ctx);
}
