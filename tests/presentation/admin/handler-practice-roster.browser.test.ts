import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import * as roster from '@/presentation/admin/handler-practice-roster';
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
  const kit = createPracticeHandlerKit('test/handler-practice-roster');
  kit.server.state = { record, standings: [] };
  await kit.practice.workspace.start();
  return kit;
}

function memberNames(kit: Awaited<ReturnType<typeof kitWithMembers>>): string[] {
  return kit.practice.workspace.model().record.roster.members.map((m) => m.name.value);
}

describe('handler-practice-roster（D-024）', () => {
  it('module_doesNotExportSetAllParticipation_AC047', () => {
    expect('setAllParticipation' in roster).toBe(false);
  });

  it('removeMember_closesSettingsPanelOfRemovedMember_AC056', async () => {
    const kit = await kitWithMembers();
    kit.ui.practice.settingsMemberId = uuid(2);
    kit.ui.practice.settingsError = { code: 'MEMBER_NOT_FOUND' };
    roster.removeMember(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    expect(kit.ui.practice.settingsError).toBeNull();
    expect(memberNames(kit)).toEqual(['選手1', '選手3']);
  });

  it('removeMember_keepsSettingsPanelOfAnotherMember', async () => {
    const kit = await kitWithMembers();
    kit.ui.practice.settingsMemberId = uuid(1);
    roster.removeMember(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(1));
    expect(memberNames(kit)).toEqual(['選手1', '選手3']);
  });

  it('removeMember_whileEditingTheSameMember_stillClosesEditing', async () => {
    const kit = await kitWithMembers();
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(kit.ui.practice.editingMemberId).toBe(uuid(2));
    roster.removeMember(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(kit.ui.practice.editingMemberId).toBeNull();
    expect(kit.ui.practice.editNameInput).toBe('');
  });

  it('removeMember_unknownMember_keepsSettingsPanelAndSetsRosterError', async () => {
    const kit = await kitWithMembers();
    kit.ui.practice.settingsMemberId = uuid(1);
    roster.removeMember(kit.practiceCtx, MemberId.of(uuid(99)));
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(1));
    expect(kit.ui.practice.rosterError).not.toBeNull();
    expect(memberNames(kit)).toHaveLength(3);
  });

  it('toggleParticipation_flipsOneMemberAsBefore_AC029', async () => {
    const kit = await kitWithMembers();
    const id = MemberId.of(uuid(1));
    const before = kit.practice.workspace.model().record.roster.find(id)?.isParticipating();
    roster.toggleParticipation(kit.practiceCtx, id);
    expect(kit.practice.workspace.model().record.roster.find(id)?.isParticipating()).toBe(!before);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['setParticipation']);
    expect(kit.ui.practice.rosterError).toBeNull();
  });

  it('toggleParticipation_unknownMember_setsRosterError', async () => {
    const kit = await kitWithMembers();
    roster.toggleParticipation(kit.practiceCtx, MemberId.of(uuid(99)));
    expect(kit.ui.practice.rosterError).toEqual({ code: 'MEMBER_NOT_FOUND' });
  });

  it('startEditMember_fillsInputsAsBefore_AC033', async () => {
    const kit = await kitWithMembers();
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(kit.ui.practice.editingMemberId).toBe(uuid(2));
    expect(kit.ui.practice.editNameInput).toBe('選手2');
    expect(kit.ui.practice.editGenderInput).toBe('FEMALE');
  });

  it('startEditMember_whileSettingsOpen_discardsSettingsStateAndRecordsFocusReturn', async () => {
    const kit = await kitWithMembers();
    kit.ui.practice.settingsMemberId = uuid(1);
    kit.ui.practice.settingsError = { code: 'MEMBER_NOT_FOUND' };
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(2)));
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    expect(kit.ui.practice.settingsError).toBeNull();
    expect(kit.ui.practice.editingMemberId).toBe(uuid(2));
    expect(kit.ui.returnFocusKey).toBe(`#practice-member-edit-${uuid(2)}`);
  });

  it('startEditMember_unknownMember_keepsSettingsAndFocusKey', async () => {
    const kit = await kitWithMembers();
    kit.ui.practice.settingsMemberId = uuid(1);
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(99)));
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(1));
    expect(kit.ui.returnFocusKey).toBeNull();
  });

  it('saveMember_success_closesEditing_AC015', async () => {
    const kit = await kitWithMembers();
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(1)));
    kit.ui.practice.editNameInput = '新しい名前';
    roster.saveMember(kit.practiceCtx);
    expect(kit.ui.practice.editingMemberId).toBeNull();
    expect(kit.ui.practice.editError).toBeNull();
    expect(memberNames(kit)[0]).toBe('新しい名前');
  });

  it('saveMember_emptyName_keepsEditingOpenWithReason', async () => {
    const kit = await kitWithMembers();
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(1)));
    kit.ui.practice.editNameInput = '';
    roster.saveMember(kit.practiceCtx);
    expect(kit.ui.practice.editingMemberId).toBe(uuid(1));
    expect(kit.ui.practice.editError).not.toBeNull();
    expect(memberNames(kit)).toEqual(['選手1', '選手2', '選手3']);
  });

  it('cancelEditMember_discardsInputAndKeepsMember_AC015', async () => {
    const kit = await kitWithMembers();
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(2)));
    kit.ui.practice.editNameInput = '書きかけ';
    kit.ui.practice.editGenderInput = 'MALE';
    roster.cancelEditMember(kit.practiceCtx);
    expect(kit.ui.practice.editingMemberId).toBeNull();
    expect(kit.ui.practice.editNameInput).toBe('');
    expect(kit.ui.practice.editGenderInput).toBe('UNSET');
    expect(kit.ui.practice.editError).toBeNull();
    expect(memberNames(kit)).toEqual(['選手1', '選手2', '選手3']);
    expect(kit.practice.workspace.model().record.roster.find(MemberId.of(uuid(2)))?.gender).toBe('FEMALE');
  });

  it('startEditMember_unknownMember_isIgnored', async () => {
    const kit = await kitWithMembers();
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(99)));
    expect(kit.ui.practice.editingMemberId).toBeNull();
  });
});
