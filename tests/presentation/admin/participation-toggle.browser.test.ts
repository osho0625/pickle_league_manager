import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { Participation } from '@/domain/practice/participation';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { renderParticipationToggle } from '@/presentation/admin/participation-toggle';

const ID = '11111111-1111-4111-8111-111111111111';

function memberOf(participating: boolean, name = '山田'): PracticeMember {
  return PracticeMember.of(MemberId.of(ID), PracticeMemberName.of(name), 'MALE', Participation.fromBoolean(participating));
}

describe('renderParticipationToggle', () => {
  it.each([true, false])('renderParticipationToggle_participating_%s_hasSwitchRoleAndAriaChecked', (on) => {
    const toggle = renderParticipationToggle(memberOf(on));
    expect(toggle.tagName).toBe('BUTTON');
    expect(toggle.getAttribute('type')).toBe('button');
    expect(toggle.getAttribute('role')).toBe('switch');
    expect(toggle.getAttribute('aria-checked')).toBe(String(on));
    expect(toggle.classList.contains('toggle')).toBe(true);
    expect(toggle.classList.contains('on')).toBe(on);
  });

  it('renderParticipationToggle_ariaLabel_containsMemberName', () => {
    expect(renderParticipationToggle(memberOf(true, '鈴木')).getAttribute('aria-label')).toBe('鈴木の参加');
  });

  it.each([true, false])('renderParticipationToggle_participating_%s_hasNoParticipationWords', (on) => {
    const text = renderParticipationToggle(memberOf(on)).textContent ?? '';
    expect(text).not.toContain('参加');
    expect(text).not.toContain('不参加');
  });

  it.each([true, false])('renderParticipationToggle_participating_%s_hasAriaHiddenTrackWithThumb', (on) => {
    const toggle = renderParticipationToggle(memberOf(on));
    const track = toggle.querySelector('.toggle__track');
    expect(track).not.toBeNull();
    expect(track?.getAttribute('aria-hidden')).toBe('true');
    expect(track?.parentElement).toBe(toggle);
    const thumb = track?.querySelector('.toggle__thumb');
    expect(thumb).not.toBeNull();
    expect(thumb?.parentElement).toBe(track);
  });

  it('renderParticipationToggle_participating_showsCheckMarkOnThumb', () => {
    const toggle = renderParticipationToggle(memberOf(true));
    expect(toggle.querySelector('.toggle__thumb')?.textContent).toBe('✓');
    expect(toggle.textContent).toBe('✓');
  });

  it('renderParticipationToggle_notParticipating_hasNoCheckMark', () => {
    const toggle = renderParticipationToggle(memberOf(false));
    expect(toggle.querySelector('.toggle__thumb')?.textContent).toBe('');
    expect(toggle.textContent).toBe('');
  });

  it('renderParticipationToggle_keepsIdAndDataAttributes', () => {
    const toggle = renderParticipationToggle(memberOf(true));
    expect(toggle.id).toBe(`practice-participation-${ID}`);
    expect(toggle.getAttribute('data-action')).toBe('practice-participation');
    expect(toggle.getAttribute('data-member')).toBe(ID);
  });
});
