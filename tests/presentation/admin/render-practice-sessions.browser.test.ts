import { describe, expect, it } from 'vitest';
import type { PracticeWorkspaceModel } from '@/application/admin/practice/practice-workspace-model';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { createPracticeUiState, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderSessions } from '@/presentation/admin/render-practice-sessions';
import { buildSession } from '../../support/practice-builders';
const OTHER_ID = '22222222-2222-4222-8222-222222222222';
function modelOf(session: PracticeSession | null, others: readonly PracticeSession[] = []): PracticeWorkspaceModel {
  const all = session === null ? others : [session, ...others];
  return { session, localSessions: all.map((s) => s.summarize(null)), saveStatus: 'Saved', saveFailure: null, storageAvailable: true, restoreIssue: null };
}
function render(session: PracticeSession | null, patch: Partial<PracticeUiState> = {}, others: readonly PracticeSession[] = []): HTMLElement {
  return renderSessions({ model: modelOf(session, others), ui: { ...createPracticeUiState(), ...patch } });
}
const current = (): PracticeSession => buildSession({ members: 4, rounds: 1, name: '土曜練習', date: '2026-12-05' });
const remoteSummary = (name: string, id = OTHER_ID) => buildSession({ members: 8, rounds: 2, name, id, date: '2026-12-01' }).summarize(null);
describe('renderSessions', () => {
  it('renderSessions_withoutSession_showsPreparingStatus', () => {
    const element = render(null);
    expect(element.textContent).toBe('練習会を準備しています…');
    expect(element.getAttribute('role')).toBe('status');
  });
  it('renderSessions_infoForm_showsSessionNameAndDateWhenInputsAreEmpty_AC107', () => {
    const element = render(current());
    expect(element.querySelector('form[data-form="practice-session-info"]')).not.toBeNull();
    expect((element.querySelector('#practice-session-name') as HTMLInputElement).value).toBe('土曜練習');
    const date = element.querySelector('#practice-session-date') as HTMLInputElement;
    expect(date.type).toBe('date');
    expect(date.value).toBe('2026-12-05');
  });
  it('renderSessions_infoForm_prefersTypedInputs', () => {
    const element = render(current(), { sessionNameInput: '日曜練習', sessionDateInput: '2026-12-06' });
    expect((element.querySelector('#practice-session-name') as HTMLInputElement).value).toBe('日曜練習');
    expect((element.querySelector('#practice-session-date') as HTMLInputElement).value).toBe('2026-12-06');
  });
  it('renderSessions_infoIssue_showsDayAndNameReasonsAsAlert_AC108', () => {
    const date = render(current(), { sessionInfoError: { field: 'practiceDate', code: 'INVALID_FORMAT' } });
    expect(date.querySelector('[role="alert"]')?.textContent).toBe('日付は 2026-12-05 の形式の実在する日付で入力してください');
    expect(date.querySelector('#practice-session-date')?.getAttribute('aria-invalid')).toBe('true');
    const name = render(current(), { sessionInfoError: { field: 'practiceSessionName', code: 'TOO_LONG', params: { max: 40, actual: 41 } } });
    expect(name.querySelector('[role="alert"]')?.textContent).toBe('練習会の名前は40文字以内にしてください');
    const empty = render(current(), { sessionInfoError: { field: 'practiceSessionName', code: 'REQUIRED' } });
    expect(empty.querySelector('[role="alert"]')?.textContent).toBe('練習会の名前を入力してください');
  });
  it('renderSessions_withoutInfoIssue_hasNoAlert', () => {
    expect(render(current()).querySelector('[role="alert"]')).toBeNull();
  });
  it('renderSessions_startNew_hasCarryRosterCheckboxFollowingState_AC111', () => {
    expect((render(current()).querySelector('#practice-carry-roster') as HTMLInputElement).checked).toBe(true);
    expect((render(current(), { carryRoster: false }).querySelector('#practice-carry-roster') as HTMLInputElement).checked).toBe(false);
    expect(render(current()).querySelector('[data-action="practice-session-new"]')?.textContent).toBe('新しい練習会を始める');
  });
  it('renderSessions_localList_showsOpenButtonsExceptForTheOpenedSession_AC110', () => {
    const element = render(current(), {}, [buildSession({ members: 8, rounds: 2, name: '前回', id: OTHER_ID, date: '2026-12-01' })]);
    const rows = [...element.querySelectorAll('.practice-local-sessions .practice-session-row')];
    expect(rows.map((r) => r.querySelector('.practice-name')?.textContent)).toEqual(['2026-12-05 土曜練習（4名・1ラウンド）', '2026-12-01 前回（8名・2ラウンド）']);
    expect(rows[0]!.querySelector('.badge')?.textContent).toBe('開いています');
    expect(rows[0]!.querySelector('button')).toBeNull();
    const open = rows[1]!.querySelector<HTMLElement>('[data-action="practice-session-open"]')!;
    expect(open.dataset['id']).toBe(OTHER_ID);
    expect(open.textContent).toBe('開く');
  });
  it('renderSessions_upload_showsNicknameNoteAndAskButton_UR027', () => {
    const element = render(current());
    expect(element.textContent).toContain('ニックネームの使用をおすすめします');
    expect(element.querySelector('[data-action="practice-upload-ask"]')?.textContent).toBe('アップロード（運営PIN）');
  });
  it('renderSessions_remoteIdle_showsRefreshHint', () => {
    const element = render(current());
    expect(element.querySelector('#practice-remote-refresh')?.textContent).toBe('更新');
    expect(element.querySelector('.practice-remote')?.textContent).toContain('「更新」を押すと');
  });
  it('renderSessions_remoteLoading_showsStatus', () => {
    const element = render(current(), { remote: { status: 'Loading', sessions: [], failure: null } });
    expect(element.querySelector('.practice-remote [role="status"]')?.textContent).toBe('読み込み中…');
  });
  it('renderSessions_remoteFailed_showsReasonAndRetryButton', () => {
    const element = render(current(), { remote: { status: 'Failed', sessions: [], failure: { kind: 'Communication' } } });
    expect(element.querySelector('.practice-remote [role="alert"]')?.textContent).toBe('接続できませんでした。端末の内容は変わっていません。もう一度お試しください');
    expect(element.querySelector('#practice-remote-refresh')?.textContent).toBe('もう一度読み込む');
  });
  it('renderSessions_remoteFailedWithoutFailure_showsGenericReason', () => {
    const element = render(current(), { remote: { status: 'Failed', sessions: [], failure: null } });
    expect(element.querySelector('.practice-remote [role="alert"]')?.textContent).toBe('読み込めませんでした');
  });
  it('renderSessions_remoteLoadedEmpty_showsZeroItemsMessage', () => {
    const element = render(current(), { remote: { status: 'Loaded', sessions: [], failure: null } });
    expect(element.querySelector('.practice-remote .practice-empty')?.textContent).toBe('アップロード済みの練習会はありません');
  });
  it('renderSessions_remoteLoaded_showsLoadAndDeleteButtonsPerRow_AC054_AC055', () => {
    const element = render(current(), { remote: { status: 'Loaded', sessions: [remoteSummary('前回')], failure: null } });
    const row = element.querySelector('.practice-remote .practice-session-row')!;
    expect(row.querySelector('.practice-name')?.textContent).toBe('2026-12-01 前回（8名・2ラウンド）');
    const load = row.querySelector<HTMLElement>('[data-action="practice-remote-load"]')!;
    const remove = row.querySelector<HTMLElement>('[data-action="practice-remote-delete"]')!;
    expect([load.dataset['id'], remove.dataset['id']]).toEqual([OTHER_ID, OTHER_ID]);
    expect([load.textContent, remove.textContent]).toEqual(['読み込む', '削除']);
  });
  it('renderSessions_names_areShownAsTextAndIdsAreUnique', () => {
    const element = render(current(), { remote: { status: 'Loaded', sessions: [remoteSummary('&lt;b&gt;前回')], failure: null } });
    expect(element.querySelector('b')).toBeNull();
    expect(element.textContent).toContain('&lt;b&gt;前回');
    const ids = [...element.querySelectorAll('[id]')].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
