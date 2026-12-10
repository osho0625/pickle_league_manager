import { MATCHUP_KINDS, type MatchupKind } from '@/domain/practice/matchup-kind';
import type { MemberId } from '@/domain/practice/member-id';
import type { MemberSetting } from '@/domain/practice/member-settings';
import { PAIR_KINDS, type PairKind } from '@/domain/practice/pair-kind';
import type { ActionContext } from '@/presentation/admin/handler-support';
/** 画面の属性（`data-kind`）の文字列が、対戦種類の定数に含まれるときだけ型を与える。 */
function matchupKindOf(raw: string): MatchupKind | null {
  return MATCHUP_KINDS.find((kind) => kind === raw) ?? null;
}
/** 画面の属性（`data-kind`）の文字列が、ペア種類の定数に含まれるときだけ型を与える。 */
function pairKindOf(raw: string): PairKind | null {
  return PAIR_KINDS.find((kind) => kind === raw) ?? null;
}
/** 名簿にその人がいるか。 */
function hasMember(ctx: ActionContext, id: MemberId): boolean {
  return ctx.services.practice.workspace.model().record.roster.find(id) !== undefined;
}
/**
 * 人ごとの設定を差し替える。お互いに効く指定は設定の検査が相手側にも反映するため、影響を受ける人（`affected`）をまとめて送る。
 * 矛盾（固定ペアとペアにしないの同時指定など）は理由を画面の状態へ入れる。
 */
function changeSetting(ctx: ActionContext, id: MemberId, affected: readonly MemberId[], change: (current: MemberSetting) => MemberSetting): void {
  const result = ctx.services.practice.workspace.apply((record) => {
    const next = record.setMemberSetting(id, change(record.settings.get(id)));
    return next.ok ? { ok: true, value: { record: next.value, operation: { kind: 'setMemberSetting', ids: [id, ...affected] } } } : next;
  });
  ctx.ui.practice.settingsError = result.ok ? null : result.error;
  ctx.rerender();
}
/** ID の集合に1件足す・外す。 */
function toggled(list: readonly MemberId[], other: MemberId): readonly MemberId[] {
  return list.some((item) => item.equals(other)) ? list.filter((item) => !item.equals(other)) : [...list, other];
}
/** 試合全体の対戦種類の許可・禁止を切り替える。範囲外の `data-kind` は無視する。 */
export function toggleMatchup(ctx: ActionContext, kind: string): void {
  const matchup = matchupKindOf(kind);
  if (matchup === null) {
    return;
  }
  ctx.services.practice.workspace.apply((record) => ({
    ok: true,
    value: { record: record.setMatchup(matchup, !record.matchups.isAllowed(matchup)), operation: { kind: 'setMatchups' } },
  }));
  ctx.ui.practice.settingsError = null;
  ctx.rerender();
}
/** 人ごとの設定（⚙のモーダル）を開く。トグルしない。✐の状態は捨てる。名簿にいない人は無視する。 */
export function openMemberSettings(ctx: ActionContext, id: MemberId): void {
  if (!hasMember(ctx, id)) {
    return;
  }
  const practice = ctx.ui.practice;
  practice.settingsMemberId = id.value;
  practice.settingsError = null;
  practice.editingMemberId = null;
  practice.editNameInput = '';
  practice.editGenderInput = 'UNSET';
  practice.editError = null;
  ctx.ui.returnFocusKey = `#practice-member-gear-${id.value}`;
  ctx.rerender();
}
/** 人ごとの設定（⚙のモーダル）を閉じる。設定の内容は自動保存済みのため残る。 */
export function closeMemberSettings(ctx: ActionContext): void {
  ctx.ui.practice.settingsMemberId = null;
  ctx.ui.practice.settingsError = null;
  ctx.rerender();
}
/** その人が組めるペアの種類の許可・禁止を切り替える。 */
export function togglePairKind(ctx: ActionContext, id: MemberId, kind: string): void {
  const pair = pairKindOf(kind);
  if (pair === null || !hasMember(ctx, id)) {
    return;
  }
  changeSetting(ctx, id, [], (current) => ({
    ...current,
    allowedPairKinds: PAIR_KINDS.filter((k) => (k === pair ? !current.allowedPairKinds.includes(k) : current.allowedPairKinds.includes(k))),
  }));
}
/** 「ペアにしない」相手を切り替える（相手側にも同じ扱いで効く）。 */
export function toggleAvoidPair(ctx: ActionContext, id: MemberId, other: MemberId): void {
  changeSetting(ctx, id, [other], (current) => ({ ...current, avoidPair: toggled(current.avoidPair, other) }));
}
/** 「対戦させない」相手を切り替える（相手側にも同じ扱いで効く）。 */
export function toggleAvoidOpponent(ctx: ActionContext, id: MemberId, other: MemberId): void {
  changeSetting(ctx, id, [other], (current) => ({ ...current, avoidOpponent: toggled(current.avoidOpponent, other) }));
}
/** 固定ペアの相手を設定する。すでにその相手なら解除する。`null` は解除。 */
export function setFixedPartner(ctx: ActionContext, id: MemberId, other: MemberId | null): void {
  const current = ctx.services.practice.workspace.model().record.settings.get(id).fixedPartner;
  const target = other !== null && current !== null && current.equals(other) ? null : other;
  const affected = [current, target].filter((member): member is MemberId => member !== null);
  changeSetting(ctx, id, affected, (setting) => ({ ...setting, fixedPartner: target }));
}