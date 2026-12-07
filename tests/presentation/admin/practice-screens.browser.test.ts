import { afterEach, describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { dispatchPracticeAction, handlePracticeInput, submitPracticeForm } from '@/presentation/admin/handler-practice';
import { commitScore } from '@/presentation/admin/handler-practice-play';
import { describeGender, messageOfPracticeError } from '@/presentation/admin/practice-messages';
import { renderPractice } from '@/presentation/admin/render-practice';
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
  const root = renderPractice({ model: kit.practice.workspace.model(), ui: kit.ui.practice, today: PRACTICE_TEST_TODAY, onScore: () => undefined, reducedMotion: true });
  document.body.replaceChildren(root);
  return root;
}
const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));
afterEach(() => document.body.replaceChildren());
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
    expect(toggle?.textContent).toContain('参加');
  });
  it('allParticipation_isOneBatchChange_AC144', async () => {
    const kit = await kitWith(recordOf(3, false));
    click(kit, { action: 'practice-participation-all' });
    expect(kit.practice.workspace.model().record.roster.participants()).toHaveLength(3);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['setAllParticipation']);
    click(kit, { action: 'practice-participation-none' });
    expect(kit.practice.workspace.model().record.roster.participants()).toHaveLength(0);
  });
  it('rosterScreen_emptyRoster_disablesBulkButtons_andShowsCount', async () => {
    const kit = await kitWith(PracticeRecord.empty());
    kit.ui.practice.view = 'roster';
    const root = draw(kit);
    expect(root.querySelector<HTMLButtonElement>('#practice-participation-all')?.disabled).toBe(true);
    expect(root.querySelector('.practice-roster-count')?.textContent).toBe('0 / 100名（参加 0 名）');
    expect(describeGender('UNSET')).toBe('未設定');
  });
  it('removeMember_removesFromRoster', async () => {
    const kit = await kitWith(recordOf(2, false));
    click(kit, { action: 'practice-member-remove', member: uuid(1) });
    expect(kit.practice.workspace.model().record.roster.members).toHaveLength(1);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['deleteMember']);
  });
});
describe('練習の試合（T-106）', () => {
  it('startRound_withEightParticipants_createsRoundWithDrumRolls_AC049', async () => {
    const kit = await kitWith(recordOf(8, true));
    handlePracticeInput(kit.ctx, 'practice-court-count', '2');
    click(kit, { action: 'practice-round-start' });
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(1);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound']);
    kit.ui.practice.view = 'play';
    const root = draw(kit);
    expect(root.querySelectorAll('.practice-match')).toHaveLength(2);
    expect(root.querySelectorAll('[role="spinbutton"]')).toHaveLength(4);
    expect(root.querySelector('#practice-round-start')?.textContent).toBe('次の試合を組む');
    expect(root.textContent).toContain('結果なし');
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
  it('commitScore_thenClear_recordsAndClearsResult_AC069_AC105', async () => {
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
    expect(draw(kit).textContent).toContain('結果あり');
    click(kit, { action: 'practice-clear-result', match: id });
    expect(kit.practice.workspace.model().record.rounds[0]!.matches[0]!.result.isScored()).toBe(false);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound', 'setResult', 'setResult', 'clearResult']);
  });
  it('redoAndSwap_replaceLatestRound', async () => {
    const kit = await kitWith(recordOf(8, true));
    click(kit, { action: 'practice-round-start' });
    click(kit, { action: 'practice-redo' });
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(1);
    click(kit, { action: 'practice-swap-start' });
    expect(kit.ui.practice.swapMode).toBe(true);
    click(kit, { action: 'practice-swap-pick', member: uuid(1) });
    click(kit, { action: 'practice-swap-pick', member: uuid(2) });
    expect(kit.ui.practice.swapMode).toBe(false);
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['saveRound', 'saveRound', 'saveRound']);
  });
});
describe('練習の対戦設定（T-107）', () => {
  it('settingsScreen_listsOnlyParticipants_AC122', async () => {
    const joined = recordOf(3, false).setParticipation(MemberId.of(uuid(1)), true);
    const kit = await kitWith(joined.ok ? joined.value : PracticeRecord.empty());
    kit.ui.practice.view = 'settings';
    const root = draw(kit);
    expect(root.querySelectorAll('[id^="practice-settings-member-"]')).toHaveLength(1);
    expect(root.textContent).toContain('不参加の人の設定は残っています。参加にすると再び効きます');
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
  it('standingsView_refreshesProgressWhenOpened_andClearConfirmFlows_AC130', async () => {
    const kit = await kitWith(recordOf(8, true));
    click(kit, { action: 'practice-round-start' });
    kit.server.state = { record: kit.server.state.record, standings: [{ name: '選手1', wins: 2, losses: 1, draws: 1, pointsFor: 40, pointsAgainst: 30, pointDiff: 10 }] };
    click(kit, { action: 'practice-view', view: 'standings' });
    await wait();
    expect(kit.practice.workspace.model().progress.fromServer).toBe(true);
    expect(draw(kit).querySelector('table')?.textContent).toContain('選手1');
    click(kit, { action: 'practice-view', view: 'play' });
    click(kit, { action: 'practice-clear-open' });
    expect(kit.ui.practice.clearConfirmOpen).toBe(true);
    click(kit, { action: 'practice-clear-cancel' });
    expect(kit.ui.practice.clearConfirmOpen).toBe(false);
    click(kit, { action: 'practice-clear-open' });
    click(kit, { action: 'practice-clear-confirm' });
    await wait();
    expect(kit.calls).toContain('clearAll');
    expect(kit.ui.practice.clearConfirmOpen).toBe(false);
  });
  it('renderSaveStatus_rejected_showsAlertWithDiscardAndReload_AC041', () => {
    const node = renderSaveStatus({ syncState: { kind: 'Rejected', rejected: [{ changeId: 'c', rpc: 'setResult', reason: 'Validation' }] }, loadStatus: 'Ready' });
    expect(node.getAttribute('role')).toBe('alert');
    expect(node.textContent).toContain('保存できなかった変更が 1 件あります');
    expect(node.querySelector('[data-action="practice-discard-rejected"]')?.textContent).toBe('破棄');
    expect(node.querySelector('[data-action="practice-reload"]')?.textContent).toBe('サーバーの状態を読み込み直す');
  });
  it('renderSaveStatus_pendingAndSaved_AC038_AC039', () => {
    const pending = renderSaveStatus({ syncState: { kind: 'Pending', count: 3 }, loadStatus: 'Ready' });
    expect(pending.textContent).toContain('未送信 3 件（通信できていません）');
    expect(pending.querySelector('[data-action="practice-sync-retry"]')?.textContent).toBe('再送する');
    expect(renderSaveStatus({ syncState: { kind: 'Saved' }, loadStatus: 'Ready' }).textContent).toBe('保存しました');
    expect(renderSaveStatus({ syncState: { kind: 'AwaitingLogin', count: 1 }, loadStatus: 'Ready' }).textContent).toBe('ログインが必要です');
  });
  it('renderPractice_hasFourTabsAndSaveStatusAtBottom_AC044', async () => {
    const kit = await kitWith(PracticeRecord.empty());
    const root = draw(kit);
    expect(Array.from(root.querySelectorAll('[role="tab"]')).map((t) => t.textContent)).toEqual(['名簿', '試合', '対戦設定', '成績']);
    expect(root.lastElementChild?.id).toBe('practice-save-status');
  });
});
