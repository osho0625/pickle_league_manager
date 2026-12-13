import { afterEach, describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { dispatchPracticeAction, handlePracticeInput, stopStandingsRefresh, submitPracticeForm, syncStandingsRefresh } from '@/presentation/admin/handler-practice';
import { commitScore } from '@/presentation/admin/handler-practice-play';
import { describeGender, messageOfPracticeError } from '@/presentation/admin/practice-messages';
import { renderPractice } from '@/presentation/admin/render-practice';
import { renderPracticeModal } from '@/presentation/admin/render-practice-modal';
import { renderStandings } from '@/presentation/admin/render-practice-standings';
import { renderSaveStatus } from '@/presentation/admin/render-save-status';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';
import { PRACTICE_TEST_TODAY } from '../../support/practice-services-kit';
function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}
function recordOf(count: number, participating: boolean): PracticeRecord {
  let record = PracticeRecord.empty();
  for (let i = 1; i <= count; i += 1) {
    const added = record.addMember(`選手${String(i)}`, i % 2 === 0 ? 'FEMALE' : 'MALE', MemberId.of(uuid(i)));
    if (!added.ok) {
      throw new Error('setup');
    }
    record = added.value;
  }
  return participating ? record.setAllParticipation(true) : record;
}
async function kitWith(record: PracticeRecord) {
  const kit = createPracticeHandlerKit('test/practice-screens');
  kit.server.state = { record, standings: [] };
  await kit.practice.workspace.start();
  return kit;
}
type Kit = Awaited<ReturnType<typeof kitWith>>;
function click(kit: Kit, dataset: Record<string, string>): void {
  const button = document.createElement('button');
  for (const [key, value] of Object.entries(dataset)) {
    button.dataset[key] = value;
  }
  dispatchPracticeAction(kit.ctx, button);
}
function draw(kit: Kit): HTMLElement {
  const root = renderPractice({ model: kit.practice.workspace.model(), ui: kit.ui.practice, today: PRACTICE_TEST_TODAY, publicUrl: 'https://example.test/view/' });
  document.body.replaceChildren(root);
  return root;
}
/** ⚙・✐のモーダル（renderAdminApp が足すもの）を、画面の状態から描く。開いていなければ null。 */
function drawModal(kit: Kit): HTMLDialogElement | null {
  const record = kit.practice.workspace.model().record;
  const modal = renderPracticeModal({ roster: record.roster, settings: record.settings, ui: kit.ui.practice });
  if (modal !== null) {
    document.body.append(modal);
  }
  return modal;
}
const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));
afterEach(() => {
  stopStandingsRefresh();
  document.body.replaceChildren();
});
describe('練習の名簿（T-101・T-102・T-105）', () => {
  it('addMember_withGenderButton_addsNonParticipatingAndEnqueuesUpsert_AC061', async () => {
    const kit = await kitWith(PracticeRecord.empty());
    click(kit, { action: 'practice-gender', field: 'add', gender: 'FEMALE' });
    expect(kit.ui.practice.memberGenderInput).toBe('FEMALE');
    handlePracticeInput(kit.ctx, 'practice-member-name', '山口');
    submitPracticeForm(kit.ctx, 'practice-member-add');
    const members = kit.practice.workspace.model().record.roster.members;
    expect(members.map((m) => [m.name.value, m.gender, m.isParticipating()])).toEqual([['山口', 'FEMALE', false]]);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['upsertMember']);
    expect(kit.ui.practice.memberNameInput).toBe('');
  });
  it('addMember_duplicateName_showsError', async () => {
    const kit = await kitWith(recordOf(1, false));
    handlePracticeInput(kit.ctx, 'practice-member-name', '選手1');
    submitPracticeForm(kit.ctx, 'practice-member-add');
    expect(kit.ui.practice.rosterError?.code).toBe('NAME_DUPLICATE');
    expect(messageOfPracticeError(kit.ui.practice.rosterError!)).toBe('同じ名前の人がすでにいます');
  });
  it('participationToggle_switchesOnce_AC048', async () => {
    const kit = await kitWith(recordOf(2, false));
    click(kit, { action: 'practice-participation', member: uuid(1) });
    expect(kit.practice.workspace.model().record.roster.find(MemberId.of(uuid(1)))?.isParticipating()).toBe(true);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['setParticipation']);
    kit.ui.practice.view = 'roster';
    const toggle = draw(kit).querySelector<HTMLElement>(`#practice-participation-${uuid(1)}`);
    expect(toggle?.getAttribute('role')).toBe('switch');
    expect(toggle?.getAttribute('aria-checked')).toBe('true');
    expect(toggle?.getAttribute('aria-label')).toContain('選手1');
    expect(toggle?.textContent).not.toContain('参加');
  });
  it('allParticipationActions_areIgnored_AC047', async () => {
    const kit = await kitWith(recordOf(3, false));
    click(kit, { action: 'practice-participation-all' });
    click(kit, { action: 'practice-participation-none' });
    expect(kit.practice.workspace.model().record.roster.participants()).toHaveLength(0);
    expect(kit.enqueued).toEqual([]);
  });
  it('rosterScreen_hasNoBulkButtons_andShowsCount_AC047', async () => {
    const kit = await kitWith(PracticeRecord.empty());
    kit.ui.practice.view = 'roster';
    const root = draw(kit);
    expect(root.querySelector('#practice-participation-all')).toBeNull();
    expect(root.querySelector('#practice-participation-none')).toBeNull();
    expect(root.querySelector('.practice-roster-count')?.textContent).toBe('0 / 100名（参加 0 名）');
    expect(describeGender('UNSET')).toBe('未設定');
  });
  it('rosterRow_hasIconButtonsWithNamedLabelsAndNoVisibleText_AC030_AC031', async () => {
    const kit = await kitWith(recordOf(2, false));
    kit.ui.practice.view = 'roster';
    const row = draw(kit).querySelector<HTMLElement>('.practice-member');
    const buttons = Array.from(row?.querySelectorAll<HTMLElement>('.icon-btn') ?? []);
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['選手1の対戦設定', '選手1を修正', '選手1を名簿から削除']);
    expect(buttons.map((b) => b.textContent)).toEqual(['', '', '']);
  });
  it('removeMember_removesFromRoster', async () => {
    const kit = await kitWith(recordOf(2, false));
    click(kit, { action: 'practice-member-remove', member: uuid(1) });
    expect(kit.practice.workspace.model().record.roster.members).toHaveLength(1);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['deleteMember']);
  });
});
describe('練習の試合（T-106）', () => {
  it('startRound_withEightParticipants_createsRoundWithNameButtonsAndNoResultInput_AC049', async () => {
    const kit = await kitWith(recordOf(8, true));
    handlePracticeInput(kit.ctx, 'practice-court-count', '2');
    click(kit, { action: 'practice-round-start' });
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(1);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound']);
    kit.ui.practice.view = 'play';
    const root = draw(kit);
    expect(root.querySelectorAll('.practice-match')).toHaveLength(2);
    expect(root.querySelectorAll('.practice-pairs')).toHaveLength(2);
    expect(root.querySelectorAll('.name-button[data-action="practice-swap-pick"][aria-pressed="false"]')).toHaveLength(8);
    expect(root.querySelector('#practice-round-start')?.textContent).toBe('次の試合を組む');
    expect(root.querySelectorAll('[role="spinbutton"]')).toHaveLength(0);
    expect(root.querySelector('.drum-roll')).toBeNull();
    expect(root.querySelector('[aria-label="ペアAの得点"]')).toBeNull();
    expect(root.querySelector('.practice-round-ops')).toBeNull();
    expect(root.textContent).not.toContain('結果なし');
    expect(root.textContent).not.toContain('作り直し');
  });
  it('startRound_withThreeParticipants_showsError_AC078', async () => {
    const kit = await kitWith(recordOf(3, true));
    click(kit, { action: 'practice-round-start' });
    expect(kit.ui.practice.roundError?.code).toBe('NOT_ENOUGH_PARTICIPANTS');
    kit.ui.practice.view = 'play';
    expect(draw(kit).querySelector('#practice-round-error')?.textContent).toBe('参加者が4人未満のため、ラウンドを作れません');
  });
  it('startRound_courtCountOutOfRange_isRejected_AC119', async () => {
    const kit = await kitWith(recordOf(8, true));
    handlePracticeInput(kit.ctx, 'practice-court-count', '26');
    click(kit, { action: 'practice-round-start' });
    expect(kit.ui.practice.roundError?.code).toBe('COURT_COUNT_INVALID');
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(0);
  });
  it('commitScore_recordsResultAndNoClearAction_AC054_AC056', async () => {
    const kit = await kitWith(recordOf(8, true));
    click(kit, { action: 'practice-round-start' });
    const id = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.id!;
    expect(commitScore(kit.practice.workspace, id, 'A', 11)).toEqual({ ok: true });
    let current = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.result;
    expect([current.a, current.b]).toEqual([11, 0]);
    commitScore(kit.practice.workspace, id, 'B', 9);
    current = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.result;
    expect([current.a, current.b]).toEqual([11, 9]);
    kit.ui.practice.view = 'play';
    const text = draw(kit).textContent ?? '';
    expect(text).not.toContain('結果あり');
    expect(text).not.toContain('結果を消す');
    click(kit, { action: 'practice-clear-result', match: id });
    expect(kit.practice.workspace.model().record.rounds[0]!.matches[0]!.result.isScored()).toBe(true);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound', 'setResult', 'setResult']);
  });
  it('swapByTappingNames_withoutStartingAMode_replacesLatestRound_AC033_AC035', async () => {
    const kit = await kitWith(recordOf(8, true));
    click(kit, { action: 'practice-round-start' });
    click(kit, { action: 'practice-swap-pick', member: uuid(1) });
    expect(kit.ui.practice.swapFirst).toBe(uuid(1));
    click(kit, { action: 'practice-swap-pick', member: uuid(1) });
    expect(kit.ui.practice.swapFirst).toBeNull();
    click(kit, { action: 'practice-swap-pick', member: uuid(1) });
    click(kit, { action: 'practice-swap-pick', member: uuid(2) });
    expect(kit.ui.practice.swapFirst).toBeNull();
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(1);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound', 'saveRound']);
  });
  it('redoAndSwapModeActions_areIgnored_AC030_AC031', async () => {
    const kit = await kitWith(recordOf(8, true));
    click(kit, { action: 'practice-round-start' });
    for (const action of ['practice-redo', 'practice-swap-start', 'practice-swap-cancel']) {
      click(kit, { action });
    }
    expect(kit.ui.practice.swapMode).toBe(false);
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(1);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound']);
  });
});
describe('練習の対戦設定（T-107）', () => {
  it('settingsScreen_showsOnlySixMatchupSwitches_AC042_AC043_AC044', async () => {
    const kit = await kitWith(recordOf(3, true));
    kit.ui.practice.view = 'settings';
    const root = draw(kit);
    expect(root.querySelectorAll('[id^="practice-switch-"]')).toHaveLength(6);
    expect(Array.from(root.querySelectorAll('[id^="practice-switch-"]')).every((el) => el.getAttribute('aria-pressed') === 'true')).toBe(true);
    expect(root.querySelector('[id^="practice-settings-member-"]')).toBeNull();
    expect(root.textContent).not.toContain('不参加の人の設定は残っています');
  });
  it('gearOpensModalWithoutExpandingTheRow_withEveryoneElseAsCandidates_AC009_AC078', async () => {
    const kit = await kitWith(recordOf(3, false));
    kit.ui.practice.view = 'roster';
    click(kit, { action: 'practice-settings-open', member: uuid(1) });
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(1));
    const root = draw(kit);
    expect(root.querySelector('.practice-member-setting')).toBeNull();
    expect(root.querySelector(`#practice-member-gear-${uuid(1)}`)?.getAttribute('aria-haspopup')).toBe('dialog');
    const modal = drawModal(kit);
    expect(modal?.getAttribute('data-modal-kind')).toBe('settings');
    const panel = modal?.querySelector('.practice-member-setting');
    expect(panel?.querySelectorAll('[id^="practice-avoid-pair-"]')).toHaveLength(2);
    expect(panel?.textContent).not.toContain('参加者だけ');
    expect(modal?.querySelector('#practice-modal-title')?.textContent).toBe('選手1さんの設定');
  });
  it('settingsModal_closeButton_closesButKeepsSettings_AC015', async () => {
    const kit = await kitWith(recordOf(3, false));
    kit.ui.practice.view = 'roster';
    click(kit, { action: 'practice-avoid-pair', member: uuid(1), other: uuid(2) });
    click(kit, { action: 'practice-settings-open', member: uuid(1) });
    expect(drawModal(kit)).not.toBeNull();
    click(kit, { action: 'practice-modal-close' });
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    expect(drawModal(kit)).toBeNull();
    expect(kit.practice.workspace.model().record.settings.get(MemberId.of(uuid(2))).avoidPair).toHaveLength(1);
  });
  it('editModal_pencilOpensAndCloseDiscardsInput_AC010_AC015', async () => {
    const kit = await kitWith(recordOf(2, false));
    kit.ui.practice.view = 'roster';
    click(kit, { action: 'practice-member-edit-start', member: uuid(1) });
    expect(kit.ui.practice.editingMemberId).toBe(uuid(1));
    const root = draw(kit);
    expect(root.querySelector('.practice-member form')).toBeNull();
    expect(root.querySelector(`#practice-member-edit-${uuid(1)}`)?.getAttribute('aria-haspopup')).toBe('dialog');
    const modal = drawModal(kit);
    expect(modal?.getAttribute('data-modal-kind')).toBe('edit');
    expect(modal?.querySelector<HTMLInputElement>('#practice-edit-name')?.value).toBe('選手1');
    handlePracticeInput(kit.ctx, 'practice-edit-name', '変えた名前');
    click(kit, { action: 'practice-modal-close' });
    expect(kit.ui.practice.editingMemberId).toBeNull();
    expect(kit.practice.workspace.model().record.roster.find(MemberId.of(uuid(1)))?.name.value).toBe('選手1');
    expect(kit.enqueued).toEqual([]);
  });
  it('avoidPairAndFixedPartner_conflictShowsError_AC086', async () => {
    const kit = await kitWith(recordOf(4, true));
    click(kit, { action: 'practice-avoid-pair', member: uuid(1), other: uuid(2) });
    expect(kit.practice.workspace.model().record.settings.get(MemberId.of(uuid(2))).avoidPair).toHaveLength(1);
    click(kit, { action: 'practice-fixed-partner', member: uuid(1), other: uuid(2) });
    expect(kit.ui.practice.settingsError?.code).toBe('FIXED_AND_AVOID_PAIR');
    click(kit, { action: 'practice-matchup', kind: 'MM_FF' });
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['setMemberSettings', 'setMemberSettings', 'setMatchups']);
  });
});
describe('練習の成績・全消去・保存状態（T-100・T-108・T-109・T-110）', () => {
  it('renderStandings_showsDrawsColumn_AC070', () => {
    const table = renderStandings({ rows: [{ name: '山口', wins: 1, losses: 0, draws: 2, pointsFor: 30, pointsAgainst: 20, pointDiff: 10 }] });
    expect(Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent)).toContain('分');
    expect(table.querySelector('tbody tr')?.textContent).toContain('+10');
  });
  it('standingsView_refreshesProgressWhileShown_AC024', async () => {
    const kit = await kitWith(recordOf(8, true));
    click(kit, { action: 'practice-round-start' });
    kit.server.state = { record: kit.server.state.record, standings: [{ name: '選手1', wins: 2, losses: 1, draws: 1, pointsFor: 40, pointsAgainst: 30, pointDiff: 10 }] };
    click(kit, { action: 'practice-view', view: 'standings' });
    expect(kit.ui.practice.view).toBe('play');
    kit.ui.practice.view = 'standings';
    syncStandingsRefresh(kit.ctx, 'practice');
    await wait();
    expect(kit.practice.workspace.model().progress.fromServer).toBe(true);
    expect(draw(kit).querySelector('table')?.textContent).toContain('選手1');
    click(kit, { action: 'practice-view', view: 'play' });
    expect(kit.ui.practice.view).toBe('play');
    syncStandingsRefresh(kit.ctx, 'practice');
  });
  it('clearAllActions_areIgnoredAndStandingsHasNoClearButton_AC066', async () => {
    const kit = await kitWith(recordOf(2, false));
    kit.ui.practice.view = 'standings';
    expect(draw(kit).querySelector('[data-action^="practice-clear"]')).toBeNull();
    for (const action of ['practice-clear-open', 'practice-clear-confirm', 'practice-clear-cancel']) {
      click(kit, { action });
    }
    await wait();
    expect(kit.calls).not.toContain('clearAll');
    expect(kit.practice.workspace.model().record.roster.members).toHaveLength(2);
  });
  it('renderSaveStatus_rejected_showsAlertWithDiscardAndReload_AC041', () => {
    const node = renderSaveStatus({ syncState: { kind: 'Rejected', rejected: [{ changeId: 'c', rpc: 'setResult', reason: 'Validation' }] }, loadStatus: 'Ready' });
    if (node === null) {
      throw new Error('拒否された変更の表示が出ませんでした');
    }
    expect(node.getAttribute('role')).toBe('alert');
    expect(node.textContent).toContain('保存できなかった変更が 1 件あります');
    expect(node.querySelector('[data-action="practice-discard-rejected"]')?.textContent).toBe('破棄');
    expect(node.querySelector('[data-action="practice-reload"]')?.textContent).toBe('サーバーの状態を読み込み直す');
  });
  it('renderSaveStatus_pendingAndAwaitingLoginShow_savedAndSendingShowNothing_AC060_AC061_AC063_AC064', () => {
    const pending = renderSaveStatus({ syncState: { kind: 'Pending', count: 3 }, loadStatus: 'Ready' });
    expect(pending?.textContent).toContain('未送信 3 件（通信できていません）');
    expect(pending?.querySelector('[data-action="practice-sync-retry"]')?.textContent).toBe('再送する');
    expect(renderSaveStatus({ syncState: { kind: 'Saved' }, loadStatus: 'Ready' })).toBeNull();
    expect(renderSaveStatus({ syncState: { kind: 'Sending' }, loadStatus: 'Ready' })).toBeNull();
    expect(renderSaveStatus({ syncState: { kind: 'AwaitingLogin', count: 1 }, loadStatus: 'Ready' })?.textContent).toBe('ログインが必要です');
  });
  it('renderPractice_hasNoTabButtonsAndNoSaveStatusWhenSaved_AC023_AC064', async () => {
    const kit = await kitWith(PracticeRecord.empty());
    const root = draw(kit);
    expect(root.querySelector('[role="tab"]')).toBeNull();
    expect(root.querySelector('[data-action="practice-view"]')).toBeNull();
    const panel = root.querySelector('#practice-panel');
    expect(panel?.getAttribute('role')).toBe('tabpanel');
    expect(panel?.getAttribute('aria-labelledby')).toBe('practice-tab-play');
    expect(root.querySelector('#practice-save-status')).toBeNull();
  });
});
