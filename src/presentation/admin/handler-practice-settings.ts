import { MATCHUP_KINDS, type MatchupKind } from '@/domain/practice/matchup-kind';
import type { MemberId } from '@/domain/practice/member-id';
import { PAIR_KINDS, type PairKind } from '@/domain/practice/pair-kind';
import type { PracticeResult } from '@/domain/practice/practice-error';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { ActionContext } from '@/presentation/admin/handler-support';
/** 画面の属性（`data-kind`）の文字列が、対戦種類の定数に含まれるときだけ型を与える。 */
function matchupKindOf(raw: string): MatchupKind | null {
  return MATCHUP_KINDS.find((kind) => kind === raw) ?? null;
}
/** 画面の属性（`data-kind`）の文字列が、ペア種類の定数に含まれるときだけ型を与える。 */
function pairKindOf(raw: string): PairKind | null {
  return PAIR_KINDS.find((kind) => kind === raw) ?? null;
}
/** 開いている練習会に名簿の人 `id` がいるか。 */
function hasMember(ctx: ActionContext, id: MemberId): boolean {
  return ctx.services.practice.workspace.model().session?.roster.find(id) !== undefined;
}
/** 設定の変更を練習会へ反映し、矛盾の拒否理由を画面の状態へ入れる（AC-086）。 */
function applyChange(ctx: ActionContext, change: (session: PracticeSession) => PracticeResult<PracticeSession>): void {
  const result = ctx.services.practice.workspace.update(change);
  ctx.ui.practice.settingsError = result.ok ? null : result.error;
  ctx.rerender();
}
/**
 * 試合全体の対戦種類の許可・禁止を切り替える（AC-024）。
 * @param kind `data-kind` の値。対戦種類の定数に含まれないものは無視する
 */
export function toggleMatchup(ctx: ActionContext, kind: string): void {
  const matchup = matchupKindOf(kind);
  if (matchup === null) {
    return;
  }
  applyChange(ctx, (session) => ({ ok: true, value: session.withMatchupAllowed(matchup, !session.matchupRules.isAllowed(matchup)) }));
}
/**
 * 人ごとの設定を開く。すでに開いている人をもう一度選ぶと閉じる。名簿にいない人は無視する。
 * @param id 開く人
 */
export function openMemberSettings(ctx: ActionContext, id: MemberId): void {
  if (!hasMember(ctx, id)) {
    return;
  }
  const practice = ctx.ui.practice;
  practice.settingsMemberId = practice.settingsMemberId === id.value ? null : id.value;
  practice.settingsError = null;
  ctx.rerender();
}
/**
 * その人が組めるペアの種類の許可・禁止を切り替える（AC-028）。
 * @param kind `data-kind` の値。ペア種類の定数に含まれないものは無視する
 */
export function togglePairKind(ctx: ActionContext, id: MemberId, kind: string): void {
  const pair = pairKindOf(kind);
  if (pair === null || !hasMember(ctx, id)) {
    return;
  }
  applyChange(ctx, (session) => ({ ok: true, value: session.withPairKindAllowed(id, pair, !session.settings.get(id).allowedPairKinds.includes(pair)) }));
}
/**
 * 「ペアにしない」相手を切り替える（相手側にも同じ扱いで効く。AC-030・084）。固定ペアとの矛盾は理由を出して拒否する。
 * @param other 相手
 */
export function toggleAvoidPair(ctx: ActionContext, id: MemberId, other: MemberId): void {
  applyChange(ctx, (session) => session.withAvoidPair(id, other, !session.settings.get(id).avoidPair.some((item) => item.equals(other))));
}
/**
 * 「対戦させない」相手を切り替える（相手側にも同じ扱いで効く。AC-031・084）。
 * @param other 相手
 */
export function toggleAvoidOpponent(ctx: ActionContext, id: MemberId, other: MemberId): void {
  applyChange(ctx, (session) => session.withAvoidOpponent(id, other, !session.settings.get(id).avoidOpponent.some((item) => item.equals(other))));
}
/**
 * 固定ペアの相手を設定する（AC-032）。すでにその相手と固定されているときは解除する。`null` は解除。
 * 相手が別の人と固定ペアのとき・「ペアにしない」と矛盾するときは理由を出して拒否する（AC-086）。
 * @param other 固定ペアの相手。`null` で解除
 */
export function setFixedPartner(ctx: ActionContext, id: MemberId, other: MemberId | null): void {
  applyChange(ctx, (session) => {
    const current = session.settings.get(id).fixedPartner;
    const unchanged = other !== null && current !== null && current.equals(other);
    return session.withFixedPartner(id, unchanged ? null : other);
  });
}
