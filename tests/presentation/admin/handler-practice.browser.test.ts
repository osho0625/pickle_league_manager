import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { dispatchPracticeAction, STANDINGS_REFRESH_MS, stopStandingsRefresh, syncStandingsRefresh } from '@/presentation/admin/handler-practice';
import { PRACTICE_VIEWS } from '@/presentation/admin/practice-ui-state';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';

function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}

/** `data-*` を持つ要素を作る（画面の操作ボタン相当）。 */
function button(data: Record<string, string>): HTMLElement {
  const element = document.createElement('button');
  for (const [key, value] of Object.entries(data)) {
    element.dataset[key] = value;
  }
  return element;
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
  const kit = createPracticeHandlerKit('test/handler-practice');
  kit.server.state = { record, standings: [] };
  await kit.practice.workspace.start();
  // サーバーの読み取りの回数を数える（成績の取得の開始・停止の確認用）。
  const reads = { count: 0 };
  const held = kit.server.state;
  Object.defineProperty(kit.server, 'state', {
    get: () => {
      reads.count += 1;
      return held;
    },
  });
  return { kit, reads };
}

afterEach(() => {
  stopStandingsRefresh();
  vi.useRealTimers();
});

describe('dispatchPracticeAction（D-026）', () => {
  it('practiceView_eachView_updatesViewAndRerenders_AC024', async () => {
    const { kit } = await kitWithMembers();
    for (const view of PRACTICE_VIEWS) {
      const before = kit.renders.count;
      expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-view', view }))).toBe(true);
      expect(kit.ui.practice.view).toBe(view);
      expect(kit.renders.count).toBe(before + 1);
    }
  });

  it('practiceView_share_isAcceptedAndStandingsIsIgnored_AC025', async () => {
    const { kit } = await kitWithMembers();
    expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-view', view: 'share' }))).toBe(true);
    expect(kit.ui.practice.view).toBe('share');
    expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-view', view: 'standings' }))).toBe(true);
    expect(kit.ui.practice.view).toBe('share');
  });

  it('practiceView_invalidView_isIgnored', async () => {
    const { kit } = await kitWithMembers();
    const before = kit.renders.count;
    expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-view', view: 'bogus' }))).toBe(true);
    expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-view', view: 'toString' }))).toBe(true);
    expect(kit.ui.practice.view).toBe('play');
    expect(kit.renders.count).toBe(before);
  });

  it.each(['practice-participation-all', 'practice-participation-none', 'practice-clear-result', 'practice-clear-open', 'practice-clear-cancel', 'practice-clear-confirm'])(
    'removedAction_%s_isIgnoredWithoutChange_AC047_AC066',
    async (action) => {
      const { kit } = await kitWithMembers();
      const before = kit.practice.workspace.model().record.roster.members.map((m) => m.isParticipating());
      const renders = kit.renders.count;
      expect(dispatchPracticeAction(kit.practiceCtx, button({ action, match: 'm1' }))).toBe(true);
      expect(kit.practice.workspace.model().record.roster.members.map((m) => m.isParticipating())).toEqual(before);
      expect(kit.enqueued).toEqual([]);
      expect(kit.calls).toEqual([]);
      expect(kit.renders.count).toBe(renders);
      expect(kit.notices).toEqual([]);
    },
  );

  it('unknownPracticeAction_isHandledAndIgnored', async () => {
    const { kit } = await kitWithMembers();
    expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-unknown' }))).toBe(true);
    expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'other-action' }))).toBe(false);
  });

  it('settingsOpen_usesDataMember_isNotAToggle_AC037', async () => {
    const { kit } = await kitWithMembers();
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-settings-open', member: uuid(2) }));
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(2));
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-settings-open', member: uuid(2) }));
    expect(kit.ui.practice.settingsMemberId).toBe(uuid(2));
  });

  it('modalClose_settingsOpen_closesAndRerenders_AC013', async () => {
    const { kit } = await kitWithMembers();
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-settings-open', member: uuid(2) }));
    const before = kit.renders.count;
    expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-modal-close' }))).toBe(true);
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    expect(kit.renders.count).toBe(before + 1);
  });

  it('modalClose_editOpen_discardsInput_AC015', async () => {
    const { kit } = await kitWithMembers();
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-member-edit-start', member: uuid(1) }));
    expect(kit.ui.practice.editingMemberId).toBe(uuid(1));
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-modal-close' }));
    expect(kit.ui.practice.editingMemberId).toBeNull();
  });

  it('modalClose_nothingOpen_doesNothing', async () => {
    const { kit } = await kitWithMembers();
    const before = kit.renders.count;
    expect(dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-modal-close' }))).toBe(true);
    expect(kit.renders.count).toBe(before);
  });

  it.each(['practice-redo', 'practice-swap-start', 'practice-swap-cancel', 'practice-member-edit-cancel'])(
    'removedAction_%s_isIgnoredWithoutChange_AC030_AC031',
    async (action) => {
      const { kit } = await kitWithMembers();
      kit.ui.practice.swapFirst = uuid(1);
      kit.ui.practice.editingMemberId = uuid(2);
      const renders = kit.renders.count;
      expect(dispatchPracticeAction(kit.practiceCtx, button({ action }))).toBe(true);
      expect(kit.ui.practice.swapFirst).toBe(uuid(1));
      expect(kit.ui.practice.editingMemberId).toBe(uuid(2));
      expect(kit.renders.count).toBe(renders);
      expect(kit.enqueued).toEqual([]);
    },
  );

  it('practiceView_standings_isIgnored_AC018', async () => {
    const { kit } = await kitWithMembers();
    const before = kit.renders.count;
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-view', view: 'standings' }));
    expect(kit.ui.practice.view).toBe('play');
    expect(kit.renders.count).toBe(before);
  });

  it('practiceView_switching_clearsSwapSelection_AC040', async () => {
    const { kit } = await kitWithMembers();
    kit.ui.practice.swapFirst = uuid(1);
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-view', view: 'roster' }));
    expect(kit.ui.practice.swapFirst).toBeNull();
  });

  it('settingsOpen_dataOtherOnly_isIgnored_AC037', async () => {
    const { kit } = await kitWithMembers();
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-settings-open', other: uuid(2) }));
    expect(kit.ui.practice.settingsMemberId).toBeNull();
  });

  it('settingsOpen_invalidOrUnknownMember_isIgnored', async () => {
    const { kit } = await kitWithMembers();
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-settings-open', member: 'not-a-uuid' }));
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-settings-open', member: uuid(99) }));
    expect(kit.ui.practice.settingsMemberId).toBeNull();
  });

  it('syncRetry_stillResumesSync', async () => {
    const { kit } = await kitWithMembers();
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-sync-retry' }));
    dispatchPracticeAction(kit.practiceCtx, button({ action: 'practice-discard-rejected' }));
    expect(kit.calls).toEqual(['resume', 'discardRejected']);
  });
});

describe('syncStandingsRefresh（D-026）', () => {
  it('standingsOnPractice_fetchesOnceThenEveryInterval_AC024', async () => {
    const { kit, reads } = await kitWithMembers();
    vi.useFakeTimers();
    kit.ui.practice.view = 'standings';
    const base = reads.count;
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    await vi.advanceTimersByTimeAsync(0);
    expect(reads.count).toBe(base + 1);
    await vi.advanceTimersByTimeAsync(STANDINGS_REFRESH_MS);
    expect(reads.count).toBe(base + 2);
  });

  it('calledAgainWhileRunning_doesNotRefetch', async () => {
    const { kit, reads } = await kitWithMembers();
    vi.useFakeTimers();
    kit.ui.practice.view = 'standings';
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    await vi.advanceTimersByTimeAsync(0);
    const after = reads.count;
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    await vi.advanceTimersByTimeAsync(0);
    expect(reads.count).toBe(after);
  });

  it.each(['play', 'roster', 'settings'] as const)('otherPracticeView_%s_stopsRefresh', async (view) => {
    const { kit, reads } = await kitWithMembers();
    vi.useFakeTimers();
    kit.ui.practice.view = 'standings';
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    await vi.advanceTimersByTimeAsync(0);
    kit.ui.practice.view = view;
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    const stopped = reads.count;
    await vi.advanceTimersByTimeAsync(STANDINGS_REFRESH_MS * 3);
    expect(reads.count).toBe(stopped);
  });

  it.each(['progress', 'events', 'login'] as const)('nonPracticeRoute_%s_neverStarts', async (route) => {
    const { kit, reads } = await kitWithMembers();
    vi.useFakeTimers();
    kit.ui.practice.view = 'standings';
    const base = reads.count;
    syncStandingsRefresh(kit.practiceCtx, route);
    await vi.advanceTimersByTimeAsync(STANDINGS_REFRESH_MS * 2);
    expect(reads.count).toBe(base);
  });

  it('routeLeavesPractice_stopsRefresh', async () => {
    const { kit, reads } = await kitWithMembers();
    vi.useFakeTimers();
    kit.ui.practice.view = 'standings';
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    await vi.advanceTimersByTimeAsync(0);
    syncStandingsRefresh(kit.practiceCtx, 'progress');
    const stopped = reads.count;
    await vi.advanceTimersByTimeAsync(STANDINGS_REFRESH_MS * 3);
    expect(reads.count).toBe(stopped);
  });

  it('afterStop_canStartAgain', async () => {
    const { kit, reads } = await kitWithMembers();
    vi.useFakeTimers();
    kit.ui.practice.view = 'standings';
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    await vi.advanceTimersByTimeAsync(0);
    syncStandingsRefresh(kit.practiceCtx, 'events');
    const stopped = reads.count;
    syncStandingsRefresh(kit.practiceCtx, 'practice');
    await vi.advanceTimersByTimeAsync(0);
    expect(reads.count).toBe(stopped + 1);
  });
});
