import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';
import { ALLOWED_TEXT, FORBIDDEN_TEXT, renderMemberButtons, renderSwitch } from '@/presentation/admin/render-practice-controls';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';

function member(id: string, name: string): PracticeMember {
  return PracticeMember.of(MemberId.of(id), PracticeMemberName.of(name), 'FEMALE');
}

describe('renderSwitch', () => {
  it('renderSwitch_allowed_showsAllowedTextAndPressedTrue', () => {
    const button = renderSwitch({ id: 'sw-1', action: 'practice-matchup', label: '男女ペア', on: true, data: { 'data-kind': 'MIXED' } });
    expect(button.tagName).toBe('BUTTON');
    expect(button.textContent).toBe(`男女ペア: ${ALLOWED_TEXT}`);
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('renderSwitch_forbidden_showsForbiddenTextAndPressedFalse', () => {
    const button = renderSwitch({ id: 'sw-1', action: 'practice-matchup', label: '男女ペア', on: false, data: {} });
    expect(button.textContent).toBe(`男女ペア: ${FORBIDDEN_TEXT}`);
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('renderSwitch_keepsClassIdActionTypeAndData', () => {
    const button = renderSwitch({ id: 'sw-9', action: 'practice-pair-kind', label: 'x', on: true, data: { 'data-member': ID_A, 'data-kind': 'K' } });
    expect(button.className).toBe('btn secondary practice-switch');
    expect(button.id).toBe('sw-9');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('data-action')).toBe('practice-pair-kind');
    expect(button.getAttribute('data-member')).toBe(ID_A);
    expect(button.getAttribute('data-kind')).toBe('K');
  });

  it('renderSwitch_symbols_arePresentSoColorIsNotTheOnlyCue', () => {
    expect(ALLOWED_TEXT).toBe('○ 許可');
    expect(FORBIDDEN_TEXT).toBe('× 禁止');
  });
});

describe('renderMemberButtons', () => {
  const members = [member(ID_A, '山田'), member(ID_B, '鈴木')];
  const build = (pressedId: string | null) =>
    renderMemberButtons({
      members,
      idPrefix: 'pick',
      action: 'practice-avoid-pair',
      extra: { 'data-member': ID_A },
      pressed: (id) => id.value === pressedId,
    });

  it('renderMemberButtons_members_rendersOneNameButtonEachInContainer', () => {
    const container = build(null);
    expect(container.tagName).toBe('DIV');
    expect(container.className).toBe('choice-list practice-member-buttons');
    const buttons = Array.from(container.querySelectorAll('button'));
    expect(buttons.map((b) => b.textContent)).toEqual(['山田', '鈴木']);
    expect(buttons.every((b) => b.className === 'name-button')).toBe(true);
  });

  it('renderMemberButtons_keepsIdActionOtherAndExtraAttributes', () => {
    const [first] = Array.from(build(null).querySelectorAll('button'));
    expect(first?.id).toBe(`pick-${ID_A}`);
    expect(first?.getAttribute('type')).toBe('button');
    expect(first?.getAttribute('data-action')).toBe('practice-avoid-pair');
    expect(first?.getAttribute('data-other')).toBe(ID_A);
    expect(first?.getAttribute('data-member')).toBe(ID_A);
  });

  it('renderMemberButtons_pressedPredicate_setsAriaPressedPerButton', () => {
    const buttons = Array.from(build(ID_B).querySelectorAll('button'));
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  });

  it('renderMemberButtons_noMembers_rendersEmptyContainer', () => {
    const container = renderMemberButtons({ members: [], idPrefix: 'p', action: 'a', extra: {}, pressed: () => false });
    expect(container.children.length).toBe(0);
  });
});
