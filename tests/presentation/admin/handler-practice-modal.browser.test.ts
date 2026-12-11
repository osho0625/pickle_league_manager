import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { closePracticeModal } from '@/presentation/admin/handler-practice-modal';
import * as roster from '@/presentation/admin/handler-practice-roster';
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
  const kit = createPracticeHandlerKit('test/handler-practice-modal');
  kit.server.state = { record, standings: [] };
  await kit.practice.workspace.start();
  return kit;
}

function memberOf(kit: Awaited<ReturnType<typeof kitWithMembers>>, n: number) {
  return kit.practice.workspace.model().record.roster.find(MemberId.of(uuid(n)));
}

describe('closePracticeModal', () => {
  it('closePracticeModal_whileEditing_discardsInputWithoutChangingMember_AC015', async () => {
    const kit = await kitWithMembers();
    roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(2)));
    kit.ui.practice.editNameInput = '書き換え中';
    kit.ui.practice.editGenderInput = 'MALE';
    kit.ui.practice.editError = { code: 'MEMBER_NOT_FOUND' };
    const before = memberOf(kit, 2);
    closePracticeModal(kit.practiceCtx);
    expect(kit.ui.practice.editingMemberId).toBeNull();
    expect(kit.ui.practice.editNameInput).toBe('');
    expect(kit.ui.practice.editGenderInput).toBe('UNSET');
    expect(kit.ui.practice.editError).toBeNull();
    expect(memberOf(kit, 2)?.name.value).toBe('選手2');
    expect(memberOf(kit, 2)?.gender).toBe(before?.gender);
    expect(kit.ui.dialog).toBeNull();
  });

  it('closePracticeModal_whileSettingsOpen_closesAndKeepsSavedSetting_AC013_AC015', async () => {
    const kit = await kitWithMembers();
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(1)));
    settings.toggleAvoidPair(kit.practiceCtx, MemberId.of(uuid(1)), MemberId.of(uuid(3)));
    closePracticeModal(kit.practiceCtx);
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    expect(kit.ui.practice.settingsError).toBeNull();
    const saved = kit.practice.workspace.model().record.settings.get(MemberId.of(uuid(1)));
    expect(saved.avoidPair.some((id) => id.equals(MemberId.of(uuid(3))))).toBe(true);
  });

  it('closePracticeModal_whenSettingsErrorIsShown_clearsError', async () => {
    const kit = await kitWithMembers();
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(1)));
    kit.ui.practice.settingsError = { code: 'MEMBER_NOT_FOUND' };
    closePracticeModal(kit.practiceCtx);
    expect(kit.ui.practice.settingsError).toBeNull();
  });

  it('closePracticeModal_whenNothingIsOpen_changesNeitherStateNorRender', async () => {
    const kit = await kitWithMembers();
    kit.ui.practice.editNameInput = '追加フォームの途中';
    kit.ui.practice.view = 'roster';
    const rendersBefore = kit.renders.count;
    closePracticeModal(kit.practiceCtx);
    expect(kit.renders.count).toBe(rendersBefore);
    expect(kit.ui.practice.editNameInput).toBe('追加フォームの途中');
    expect(kit.ui.practice.view).toBe('roster');
  });

  it('closePracticeModal_rerendersExactlyOnce', async () => {
    const kit = await kitWithMembers();
    settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(1)));
    const rendersBefore = kit.renders.count;
    closePracticeModal(kit.practiceCtx);
    expect(kit.renders.count).toBe(rendersBefore + 1);
  });

  it.each([
    ['settings', (kit: Awaited<ReturnType<typeof kitWithMembers>>) => settings.openMemberSettings(kit.practiceCtx, MemberId.of(uuid(1))), `#practice-member-gear-${uuid(1)}`],
    ['edit', (kit: Awaited<ReturnType<typeof kitWithMembers>>) => roster.startEditMember(kit.practiceCtx, MemberId.of(uuid(1))), `#practice-member-edit-${uuid(1)}`],
  ] as const)('closePracticeModal_%s_keepsReturnFocusKeyForFocusRestore_AC012', async (_kind, open, key) => {
    const kit = await kitWithMembers();
    open(kit);
    expect(kit.ui.returnFocusKey).toBe(key);
    closePracticeModal(kit.practiceCtx);
    expect(kit.ui.returnFocusKey).toBe(key);
  });
});