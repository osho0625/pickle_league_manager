import { afterEach, describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { DEFAULT_COURT_COUNT, MAX_COURTS, MIN_PARTICIPANTS, renderPlay } from '@/presentation/admin/render-practice-play';
import { createPracticeUiState, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';
import { PRACTICE_TEST_TODAY } from '../../support/practice-services-kit';

function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}

/** n 名の名簿（全員参加または全員不参加）を持つ記録。 */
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

/** 9名参加・2コートで、今日のラウンドを2つ組んだ作業場の記録（実サービス）。 */
async function recordWithTwoRounds(): Promise<PracticeRecord> {
  const kit = createPracticeHandlerKit('test/render-practice-play');
  kit.server.state = { record: recordOf(9, true), standings: [] };
  await kit.practice.workspace.start();
  for (let i = 0; i < 2; i += 1) {
    if (!kit.practice.rounds.createNextRound(2).ok) {
      throw new Error('round');
    }
  }
  return kit.practice.workspace.model().record;
}

function draw(record: PracticeRecord, overrides: Partial<PracticeUiState> = {}): HTMLElement {
  const root = renderPlay({ record, today: PRACTICE_TEST_TODAY, ui: { ...createPracticeUiState(), ...overrides } });
  document.body.replaceChildren(root);
  return root;
}

afterEach(() => document.body.replaceChildren());

describe('renderPlay', () => {
  it('renderPlay_todayRounds_newestFirstAndOnlyLatestHasNameButtons_AC036', async () => {
    const record = await recordWithTwoRounds();
    const root = draw(record);
    const rounds = [...root.querySelectorAll<HTMLElement>('[data-round-number]')];
    expect(rounds.map((round) => round.getAttribute('data-round-number'))).toEqual(['2', '1']);
    expect(rounds[0]?.classList.contains('latest')).toBe(true);
    expect(rounds[0]?.querySelectorAll('button.name-button').length).toBeGreaterThan(0);
    expect(rounds[1]?.tagName.toLowerCase()).toBe('details');
    expect(rounds[1]?.querySelector('button')).toBeNull();
  });

  it('renderPlay_swapFirst_marksOnlyThatPersonPressed_AC036', async () => {
    const record = await recordWithTwoRounds();
    const first = record.rounds[1]!.matches[0]!.pairA[0]!.value;
    const root = draw(record, { swapFirst: first });
    const buttons = [...root.querySelectorAll<HTMLElement>('button.name-button')];
    const pressed = buttons.filter((button) => button.getAttribute('aria-pressed') === 'true');
    expect(pressed).toHaveLength(1);
    expect(pressed[0]?.getAttribute('data-member')).toBe(first);
    expect(pressed[0]?.getAttribute('data-action')).toBe('practice-swap-pick');
  });

  it('renderPlay_swapMode_stillShowsNoModeUiAndNoPressedWhenNoFirst_AC030_AC031', async () => {
    const record = await recordWithTwoRounds();
    const root = draw(record, { swapMode: true });
    expect([...root.querySelectorAll('button.name-button')].every((button) => button.getAttribute('aria-pressed') === 'false')).toBe(true);
    expect(root.querySelector('#practice-swap-cancel')).toBeNull();
    expect(root.querySelector('[data-action="practice-swap-cancel"]')).toBeNull();
  });

  it('renderPlay_latestRound_hasNoDrumRedoSwapOrResultText_AC023_AC030_AC031', async () => {
    const record = await recordWithTwoRounds();
    const root = draw(record);
    expect(root.querySelector('.drum-roll, [data-drum], .practice-score-row')).toBeNull();
    expect(root.querySelector('#practice-redo')).toBeNull();
    expect(root.querySelector('#practice-swap-start')).toBeNull();
    expect(root.querySelector('[data-action="practice-redo"]')).toBeNull();
    expect(root.querySelector('[data-action="practice-swap-start"]')).toBeNull();
    expect(root.querySelector('.practice-round-ops')).toBeNull();
    expect(root.textContent).not.toContain('作り直し');
    expect(root.textContent).not.toContain('入れ替え');
    expect(root.textContent).not.toContain('結果あり');
    expect(root.textContent).not.toContain('結果なし');
  });

  it('renderPlay_always_hasRoundStartButtonAndCourtCountInput_AC029', () => {
    const root = draw(recordOf(8, true));
    expect(root.querySelector('#practice-round-start')?.getAttribute('data-action')).toBe('practice-round-start');
    const courts = root.querySelector<HTMLInputElement>('#practice-court-count');
    expect(courts?.type).toBe('number');
    expect(courts?.max).toBe(String(MAX_COURTS));
    expect(courts?.value).toBe('3');
  });

  it('renderPlay_courtCountInitialValue_isThreeForAnyParticipantCount_AC013', () => {
    expect(DEFAULT_COURT_COUNT).toBe(3);
    for (const count of [0, 1, 4, 8, 12, 30]) {
      const root = draw(recordOf(count, true));
      expect(root.querySelector<HTMLInputElement>('#practice-court-count')?.value).toBe('3');
    }
  });

  it('renderPlay_courtCountInputEmptyAgain_showsThree_AC013', () => {
    const root = draw(recordOf(20, true), { courtCountInput: '' });
    expect(root.querySelector<HTMLInputElement>('#practice-court-count')?.value).toBe('3');
  });

  it('renderPlay_courtCountTypedValue_isNotResetToThreeOnRedraw_AC016', () => {
    const record = recordOf(8, true);
    const ui = { ...createPracticeUiState(), courtCountInput: '5' };
    for (let i = 0; i < 2; i += 1) {
      const root = renderPlay({ record, today: PRACTICE_TEST_TODAY, ui });
      document.body.replaceChildren(root);
      expect(root.querySelector<HTMLInputElement>('#practice-court-count')?.value).toBe('5');
    }
  });

  it('renderPlay_courtCountFieldLimits_areUnchanged', () => {
    const courts = draw(recordOf(8, true)).querySelector<HTMLInputElement>('#practice-court-count');
    expect(courts?.min).toBe('1');
    expect(courts?.max).toBe('25');
    expect(MIN_PARTICIPANTS).toBe(4);
  });

  it('renderPlay_courtCountInput_usesTypedValueWhenPresent', () => {
    const root = draw(recordOf(8, true), { courtCountInput: '3' });
    expect(root.querySelector<HTMLInputElement>('#practice-court-count')?.value).toBe('3');
  });

  it('renderPlay_fewerThanFourParticipants_showsReasonAndBoundaryAtFour_AC029', () => {
    const short = draw(recordOf(MIN_PARTICIPANTS - 1, true));
    expect(short.textContent).toContain(`参加者が${String(MIN_PARTICIPANTS)}人未満`);
    expect(short.querySelector('p[role="status"]')).not.toBeNull();
    const enough = draw(recordOf(MIN_PARTICIPANTS, true));
    expect(enough.textContent).not.toContain('人未満');
  });

  it('renderPlay_emptyRoster_showsGuideToRosterScreen', () => {
    const root = draw(PracticeRecord.empty());
    expect(root.querySelector('.practice-empty')?.textContent).toBe('名簿の画面で人を追加し、参加にしてください');
  });

  it('renderPlay_rosterWithoutParticipants_showsNoEmptyGuideButShowsReason', () => {
    const root = draw(recordOf(5, false));
    expect(root.querySelector('.practice-empty')).toBeNull();
    expect(root.textContent).toContain('人未満');
  });

  it('renderPlay_roundError_showsAlert', () => {
    const root = draw(recordOf(8, true), { roundError: { code: 'SELF_REFERENCE' } });
    expect(root.querySelector('#practice-round-error')?.getAttribute('role')).toBe('alert');
  });

  it('renderPlay_roundsOfOtherDays_areNotShown', async () => {
    const record = await recordWithTwoRounds();
    const root = renderPlay({ record, today: '1999-01-01', ui: createPracticeUiState() });
    expect(root.querySelector('[data-round-number]')).toBeNull();
  });
});
