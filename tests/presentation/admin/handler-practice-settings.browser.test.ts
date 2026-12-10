import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import { PracticeRecord } from '@/domain/practice/practice-record';
import * as settings from '@/presentation/admin/handler-practice-settings';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';

function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}

async function kitWithMembers(count = 3) {
  let record = PracticeRecord.empty();
  for (let i = 1; i <= count; i += 1) {
    const added = record.addMember(`選手${String(i)}`, i % 2 === 0 ? 'FEMALE' : 'MALE', MemberId.of(uuid(i)));
    if (!added.ok) {
      throw new Error('setup');
    }
    record = added.value;
  }
  const kit = createPracticeHandlerKit('test/handler-practice-settings');
  kit.server.state = { record, standings: [] };
  await kit.practice.workspace.start();
  return kit;
}

function settingOf(kit: Awaited<ReturnType<typeof kitWithMembers>>, n: number) {
  return kit.practice.workspace.model().record.settings.get(MemberId.of(uuid(n)));
}

describe('openMemberSettings', () => {
  it('openMemberSettings_withMember_setsIdAndRecordsReturnFocusKeyAndRerendersOnce', async () => {
    const kit = await kitWithMembers();
    kit.ui.practice.settingsError = { code: 'MEMBER_NOT_FOUND' };
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(2));
    expect(kit.ui.practice.settingsError).toBeNull();
    expect(kit.ui.returnFocusKey).toBe(`#practice-member-gear-${uuid(2)}`);
    expect(kit.renders.count).toBe(1);
  });

  it('openMemberSettings_calledAgainForSamePerson_staysOpen', async () => {
    const kit = await kitWithMembers();
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(2)));
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(2));
  });

  it('openMemberSettings_forAnotherPerson_switchesToThatPerson', async () => {
    const kit = await kitWithMembers();
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(1)));
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(3)));
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(3));
    expect(kit.ui.returnFocusKey).toBe(`#practice-member-gear-${uuid(3)}`);
  });

  it('openMemberSettings_whileEditing_discardsEditState', async () => {
    const kit = await kitWithMembers();
    const practice = kit.ui.practice;
    practice.editingMemberId = uuid(1);
    practice.editNameInput = '途中の入力';
    practice.editGenderInput = 'FEMALE';
    practice.editError = { code: 'MEMBER_NOT_FOUND' };
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(practice.editingMemberId).toBeNull();
    expect(practice.editNameInput).toBe('');
    expect(practice.editGenderInput).toBe('UNSET');
    expect(practice.editError).toBeNull();
    expect(practice.settingsMemberId).toBe(uuid(2));
  });

  it('openMemberSettings_withPersonNotInRoster_isIgnored', async () => {
    const kit = await kitWithMembers();
    kit.ui.returnFocusKey = null;
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(99)));
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    expect(kit.ui.returnFocusKey).toBeNull();
    expect(kit.renders.count).toBe(0);
  });
});

describe('closeMemberSettings', () => {
  it('closeMemberSettings_whenOpen_clearsIdAndErrorAndRerendersOnce', async () => {
    const kit = await kitWithMembers();
    kit.ui.practice.settingsMemberId = uuid(2);
    kit.ui.practice.settingsError = { code: 'MEMBER_NOT_FOUND' };
    settings.closeMemberSettings(kit.practiceCtx);
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    expect(kit.ui.practice.settingsError).toBeNull();
    expect(kit.renders.count).toBe(1);
  });

  it('closeMemberSettings_keepsSavedSettings', async () => {
    const kit = await kitWithMembers();
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(1)));
    settings.toggleAvoidPair(kit.practiceCtx, MemberId.of(uuid(1)), MemberId.of(uuid(2)));
    settings.closeMemberSettings(kit.practiceCtx);
    expect(settingOf(kit, 1).avoidPair.map((m) => m.value)).toEqual([uuid(2)]);
  });

  it('closeMemberSettings_doesNotChangeReturnFocusKey', async () => {
    const kit = await kitWithMembers();
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(1)));
    const key = kit.ui.returnFocusKey;
    settings.closeMemberSettings(kit.practiceCtx);
    expect(kit.ui.returnFocusKey).toBe(key);
  });
});

describe('他の設定操作（変更なしの確認）', () => {
  it('togglePairKind_togglesTheKindOffAndOn', async () => {
    const kit = await kitWithMembers();
    const kind = PAIR_KINDS[0] as (typeof PAIR_KINDS)[number];
    const before = settingOf(kit, 1).allowedPairKinds.includes(kind);
    settings.togglePairKind(kit.practiceCtx, MemberId.of(uuid(1)), kind);
    expect(settingOf(kit, 1).allowedPairKinds.includes(kind)).toBe(!before);
    settings.togglePairKind(kit.practiceCtx, MemberId.of(uuid(1)), kind);
    expect(settingOf(kit, 1).allowedPairKinds.includes(kind)).toBe(before);
  });

  it('toggleAvoidPair_addsAndRemovesOtherOnBothSides', async () => {
    const kit = await kitWithMembers();
    settings.toggleAvoidPair(kit.practiceCtx, MemberId.of(uuid(1)), MemberId.of(uuid(2)));
    expect(settingOf(kit, 1).avoidPair.map((m) => m.value)).toEqual([uuid(2)]);
    expect(settingOf(kit, 2).avoidPair.map((m) => m.value)).toEqual([uuid(1)]);
    settings.toggleAvoidPair(kit.practiceCtx, MemberId.of(uuid(1)), MemberId.of(uuid(2)));
    expect(settingOf(kit, 1).avoidPair).toHaveLength(0);
  });

  it('toggleAvoidOpponent_addsOther', async () => {
    const kit = await kitWithMembers();
    settings.toggleAvoidOpponent(kit.practiceCtx, MemberId.of(uuid(1)), MemberId.of(uuid(3)));
    expect(settingOf(kit, 1).avoidOpponent.map((m) => m.value)).toEqual([uuid(3)]);
  });

  it('setFixedPartner_setsThenClearsWhenSamePartnerIsGivenAgain', async () => {
    const kit = await kitWithMembers();
    settings.setFixedPartner(kit.practiceCtx, MemberId.of(uuid(1)), MemberId.of(uuid(2)));
    expect(settingOf(kit, 1).fixedPartner?.value).toBe(uuid(2));
    settings.setFixedPartner(kit.practiceCtx, MemberId.of(uuid(1)), MemberId.of(uuid(2)));
    expect(settingOf(kit, 1).fixedPartner).toBeNull();
  });

  it('toggleMatchup_withUnknownKind_isIgnored', async () => {
    const kit = await kitWithMembers();
    settings.toggleMatchup(kit.practiceCtx, 'unknown-kind');
    expect(kit.renders.count).toBe(0);
  });
});
