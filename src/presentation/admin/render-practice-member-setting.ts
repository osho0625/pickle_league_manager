import type { MemberId } from '@/domain/practice/member-id';
import type { MemberSetting } from '@/domain/practice/member-settings';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PracticeError } from '@/domain/practice/practice-error';
import type { PracticeMember } from '@/domain/practice/practice-member';
import { h } from '@/presentation/admin/dom';
import { describePairKind, messageOfPracticeError } from '@/presentation/admin/practice-messages';
import { renderMemberButtons, renderSwitch } from '@/presentation/admin/render-practice-controls';
const SYMMETRY_NOTE = '指定は相手側にも同じ扱いで効きます。';
const ERROR_ID = 'practice-settings-error';
function has(list: readonly MemberId[], id: MemberId): boolean {
  return list.some((item) => item.equals(id));
}
/**
 * 名簿の⚙で開く、1人分の設定のパネルを作る（AC-009・015・038〜040・045・078）。
 * 見出しは出さない（モーダルの `h2#practice-modal-title` が持つ）。
 * @param options 対象の人・その人の設定・相手の候補（名簿の全員から本人を除いたもの）・直前の拒否理由
 * @returns パネルの要素
 */
export function renderMemberSetting(options: { member: PracticeMember; setting: MemberSetting; others: readonly PracticeMember[]; error: PracticeError | null }): HTMLElement {
  const { member, setting, others, error } = options;
  const own = String(member.id.value);
  const pairKinds = PAIR_KINDS.map((kind) =>
    renderSwitch({
      id: `practice-pairkind-${own}-${kind}`,
      action: 'practice-pair-kind',
      label: describePairKind(kind),
      on: setting.allowedPairKinds.includes(kind),
      data: { 'data-member': own, 'data-kind': kind },
    }),
  );
  // 開いたとき、本文を飛ばして先頭の操作部品（最初のスイッチ）にフォーカスを移す。本文はスクロールできるため、何も指定しないと本文の div が受けてしまう。
  pairKinds[0]?.setAttribute('autofocus', '');
  const fixed = setting.fixedPartner;
  const clear =
    fixed === null
      ? []
      : [h('button', { class: 'btn secondary', text: '固定ペアを解除', attrs: { type: 'button', id: `practice-fixed-clear-${own}`, 'data-action': 'practice-fixed-clear', 'data-member': own } })];
  const errorPart = error === null ? [] : [h('p', { class: 'err small', text: messageOfPracticeError(error), attrs: { id: ERROR_ID, role: 'alert' } })];
  return h('div', { class: 'practice-member-setting' }, [
    ...errorPart,
    h('p', { class: 'sub small', text: SYMMETRY_NOTE }),
    h('h4', { text: 'ペアの種類' }),
    ...pairKinds,
    h('h4', { text: 'この人とはペアにしない' }),
    renderMemberButtons({ members: others, idPrefix: `practice-avoid-pair-${own}`, action: 'practice-avoid-pair', extra: { 'data-member': own }, pressed: (id) => has(setting.avoidPair, id) }),
    h('h4', { text: 'この人とは対戦させない' }),
    renderMemberButtons({ members: others, idPrefix: `practice-avoid-opponent-${own}`, action: 'practice-avoid-opponent', extra: { 'data-member': own }, pressed: (id) => has(setting.avoidOpponent, id) }),
    h('h4', { text: 'この人とは必ずペアにする' }),
    renderMemberButtons({ members: others, idPrefix: `practice-fixed-${own}`, action: 'practice-fixed-partner', extra: { 'data-member': own }, pressed: (id) => fixed !== null && fixed.equals(id) }),
    ...clear,
  ]);
}
