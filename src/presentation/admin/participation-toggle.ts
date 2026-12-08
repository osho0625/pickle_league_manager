import type { PracticeMember } from '@/domain/practice/practice-member';
import { h } from '@/presentation/admin/dom';
/** 参加のときだけつまみに出す印。 */
const PARTICIPATING_MARK = '✓';
/**
 * 参加・不参加のトグルスイッチ（`role="switch"`）。1回のタップで切り替わる（AC-048）。
 * 見える文字は持たない。状態はつまみの位置と、参加のときだけの「✓」で示し、読み上げは `aria-label`（名前を含む）と `aria-checked` で伝える。
 * 押下は `data-action="practice-participation"`。
 * @param member 名簿の1人
 */
export function renderParticipationToggle(member: PracticeMember): HTMLElement {
  const on = member.isParticipating();
  const thumb = h('span', { class: 'toggle__thumb', ...(on ? { text: PARTICIPATING_MARK } : {}) });
  const track = h('span', { class: 'toggle__track', attrs: { 'aria-hidden': 'true' } }, [thumb]);
  return h(
    'button',
    {
      class: on ? 'toggle on' : 'toggle',
      attrs: {
        type: 'button',
        role: 'switch',
        'aria-checked': String(on),
        'aria-label': `${member.name.value}の参加`,
        id: `practice-participation-${member.id.value}`,
        'data-action': 'practice-participation',
        'data-member': member.id.value,
      },
    },
    [track],
  );
}
