import { describe, expect, it } from 'vitest';
import type { MemberId } from '@/domain/practice/member-id';
import {
  openMemberSettings,
  setFixedPartner,
  toggleAvoidOpponent,
  toggleAvoidPair,
  toggleMatchup,
  togglePairKind,
} from '@/presentation/admin/handler-practice-settings';
import { createPracticeHandlerKit, type PracticeHandlerKit } from '../../support/practice-handler-kit';
import { memberIdOf } from '../../support/member-ids';
const id = (n: number): MemberId => memberIdOf(n);
function kitWithMembers(count: number): PracticeHandlerKit {
  const kit = createPracticeHandlerKit('practice-settings');
  const entries = Array.from({ length: count }, (_, i) => ({ name: `P${i + 1}`, gender: 'UNSET' as const }));
  kit.practice.workspace.update((session) => ({ ok: true, value: session.addMembers(entries).session }));
  return kit;
}
const session = (kit: PracticeHandlerKit) => kit.practice.workspace.model().session!;
describe('handler-practice-settings', () => {
  it('toggleMatchup_withKnownKind_switchesAllowedAndBack_AC024', () => {
    const kit = kitWithMembers(4);
    toggleMatchup(kit.practiceCtx, 'MM_FF');
    expect(session(kit).matchupRules.isAllowed('MM_FF')).toBe(false);
    expect(session(kit).matchupRules.isAllowed('MM_MM')).toBe(true);
    toggleMatchup(kit.practiceCtx, 'MM_FF');
    expect(session(kit).matchupRules.isAllowed('MM_FF')).toBe(true);
    expect(kit.renders.count).toBe(2);
  });
  it.each([['XX'], [''], ['mm_mm'], ['MM_MM '], ['__proto__']])('toggleMatchup_withTamperedKind%s_changesNothing', (kind) => {
    const kit = kitWithMembers(4);
    const before = session(kit);
    toggleMatchup(kit.practiceCtx, kind);
    expect(session(kit)).toBe(before);
    expect(kit.renders.count).toBe(0);
  });
  it('openMemberSettings_withMember_opensAndSecondTapCloses', () => {
    const kit = kitWithMembers(4);
    openMemberSettings(kit.practiceCtx, id(2));
    expect(kit.ui.practice.settingsMemberId).toBe(2);
    openMemberSettings(kit.practiceCtx, id(2));
    expect(kit.ui.practice.settingsMemberId).toBeNull();
  });
  it('openMemberSettings_withOtherMember_switchesAndClearsError', () => {
    const kit = kitWithMembers(4);
    kit.ui.practice.settingsError = { code: 'SELF_REFERENCE' };
    openMemberSettings(kit.practiceCtx, id(1));
    openMemberSettings(kit.practiceCtx, id(3));
    expect(kit.ui.practice.settingsMemberId).toBe(3);
    expect(kit.ui.practice.settingsError).toBeNull();
  });
  it('openMemberSettings_withUnknownMember_isIgnored', () => {
    const kit = kitWithMembers(2);
    openMemberSettings(kit.practiceCtx, id(9));
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    expect(kit.renders.count).toBe(0);
  });
  it('togglePairKind_withKnownKind_switchesAllowedForThatMemberOnly_AC028', () => {
    const kit = kitWithMembers(4);
    togglePairKind(kit.practiceCtx, id(1), 'MX');
    expect(session(kit).settings.get(id(1)).allowedPairKinds).toEqual(expect.not.arrayContaining(['MX']));
    expect(session(kit).settings.get(id(1)).allowedPairKinds).toEqual(expect.arrayContaining(['MM', 'FF']));
    expect(session(kit).settings.get(id(2)).allowedPairKinds).toEqual(expect.arrayContaining(['MM', 'FF', 'MX']));
    togglePairKind(kit.practiceCtx, id(1), 'MX');
    expect(session(kit).settings.get(id(1)).allowedPairKinds).toEqual(expect.arrayContaining(['MX']));
  });
  it.each([['XX'], [''], ['mm'], ['MM_MM']])('togglePairKind_withTamperedKind%s_changesNothing', (kind) => {
    const kit = kitWithMembers(4);
    const before = session(kit);
    togglePairKind(kit.practiceCtx, id(1), kind);
    expect(session(kit)).toBe(before);
  });
  it('togglePairKind_withUnknownMember_changesNothing', () => {
    const kit = kitWithMembers(2);
    const before = session(kit);
    togglePairKind(kit.practiceCtx, id(9), 'MM');
    expect(session(kit)).toBe(before);
  });
  it('toggleAvoidPair_onAndOff_appliesToBothSides_AC030_AC084', () => {
    const kit = kitWithMembers(4);
    toggleAvoidPair(kit.practiceCtx, id(1), id(2));
    expect(session(kit).settings.get(id(1)).avoidPair.map((m) => m.value)).toEqual([2]);
    expect(session(kit).settings.get(id(2)).avoidPair.map((m) => m.value)).toEqual([1]);
    toggleAvoidPair(kit.practiceCtx, id(1), id(2));
    expect(session(kit).settings.get(id(1)).avoidPair).toEqual([]);
    expect(session(kit).settings.get(id(2)).avoidPair).toEqual([]);
  });
  it('toggleAvoidOpponent_onAndOff_appliesToBothSides_AC031_AC084', () => {
    const kit = kitWithMembers(4);
    toggleAvoidOpponent(kit.practiceCtx, id(3), id(4));
    expect(session(kit).settings.get(id(3)).avoidOpponent.map((m) => m.value)).toEqual([4]);
    expect(session(kit).settings.get(id(4)).avoidOpponent.map((m) => m.value)).toEqual([3]);
    toggleAvoidOpponent(kit.practiceCtx, id(3), id(4));
    expect(session(kit).settings.get(id(4)).avoidOpponent).toEqual([]);
  });
  it('toggleAvoidPair_withSelf_setsSelfReferenceError', () => {
    const kit = kitWithMembers(4);
    toggleAvoidPair(kit.practiceCtx, id(1), id(1));
    expect(kit.ui.practice.settingsError?.code).toBe('SELF_REFERENCE');
    expect(session(kit).settings.get(id(1)).avoidPair).toEqual([]);
  });
  it('setFixedPartner_withPartner_setsBothSidesAndSecondSameTapReleases_AC032', () => {
    const kit = kitWithMembers(4);
    setFixedPartner(kit.practiceCtx, id(1), id(2));
    expect(session(kit).settings.get(id(1)).fixedPartner?.value).toBe(2);
    expect(session(kit).settings.get(id(2)).fixedPartner?.value).toBe(1);
    setFixedPartner(kit.practiceCtx, id(1), id(2));
    expect(session(kit).settings.get(id(1)).fixedPartner).toBeNull();
    expect(session(kit).settings.get(id(2)).fixedPartner).toBeNull();
  });
  it('setFixedPartner_withNull_releasesExistingFixedPartner_AC032', () => {
    const kit = kitWithMembers(4);
    setFixedPartner(kit.practiceCtx, id(1), id(2));
    setFixedPartner(kit.practiceCtx, id(1), null);
    expect(session(kit).settings.get(id(1)).fixedPartner).toBeNull();
    expect(session(kit).settings.get(id(2)).fixedPartner).toBeNull();
  });
  it('setFixedPartner_whenPartnerAlreadyFixedWithOther_setsRejectionReason_AC086', () => {
    const kit = kitWithMembers(4);
    setFixedPartner(kit.practiceCtx, id(1), id(2));
    setFixedPartner(kit.practiceCtx, id(3), id(2));
    expect(kit.ui.practice.settingsError?.code).toBe('FIXED_PARTNER_TAKEN');
    expect(session(kit).settings.get(id(2)).fixedPartner?.value).toBe(1);
  });
  it('setFixedPartner_withAvoidPairConflict_setsRejectionReasonAndChangesNothing_AC086', () => {
    const kit = kitWithMembers(4);
    toggleAvoidPair(kit.practiceCtx, id(1), id(2));
    setFixedPartner(kit.practiceCtx, id(1), id(2));
    expect(kit.ui.practice.settingsError?.code).toBe('FIXED_AND_AVOID_PAIR');
    expect(session(kit).settings.get(id(1)).fixedPartner).toBeNull();
  });
  it('toggleAvoidPair_withFixedPartnerConflict_setsRejectionReason_AC086', () => {
    const kit = kitWithMembers(4);
    setFixedPartner(kit.practiceCtx, id(1), id(2));
    toggleAvoidPair(kit.practiceCtx, id(1), id(2));
    expect(kit.ui.practice.settingsError?.code).toBe('FIXED_AND_AVOID_PAIR');
    expect(session(kit).settings.get(id(1)).avoidPair).toEqual([]);
  });
  it('anySuccessfulChange_clearsPreviousRejectionReason', () => {
    const kit = kitWithMembers(4);
    toggleAvoidPair(kit.practiceCtx, id(1), id(1));
    expect(kit.ui.practice.settingsError).not.toBeNull();
    toggleMatchup(kit.practiceCtx, 'MM_MM');
    expect(kit.ui.practice.settingsError).toBeNull();
  });
});
