import type { PracticeMember } from '@/domain/practice/practice-member';
import { h } from '@/presentation/admin/dom';
/**
 * 参加・不参加の切り替え（`role="switch"`）。1回のタップで切り替わる（AC-048）。
 * 「参加」「不参加」の文字を常に出し、色だけに頼らない。押下は `data-action="practice-participation"`。
 * @param member 名簿の1人
 */
export function renderParticipationToggle(member: PracticeMember): HTMLElement {
  const on = member.isParticipating();
  return h('button', {
    class: on ? 'toggle on' : 'toggle',
    text: on ? '✓ 参加' : '不参加',
    attrs: {
      type: 'button',
      role: 'switch',
      'aria-checked': String(on),
      'aria-label': `${member.name.value}の参加`,
      id: `practice-participation-${member.id.value}`,
      'data-action': 'practice-participation',
      'data-member': member.id.value,
    },
  });
}