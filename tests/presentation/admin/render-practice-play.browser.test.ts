import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { createPracticeUiState, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import { renderPlay } from '@/presentation/admin/render-practice-play';
import { buildSession } from '../../support/practice-builders';
function render(session: PracticeSession, patch: Partial<PracticeUiState> = {}): HTMLElement {
  return renderPlay({ session, ui: { ...createPracticeUiState(), ...patch } });
}
describe('renderPlay', () => {
  it('renderPlay_withoutRounds_expandsParticipantsAndShowsStartLabel', () => {
    const element = render(buildSession({ members: 8 }));
    const details = element.querySelector('details')!;
    expect(details.open).toBe(true);
    expect(details.querySelector('summary')?.textContent).toBe('参加者 8名を選択中');
    expect(element.querySelector('#practice-round-start')?.textContent).toBe('試合を始める');
  });
  it('renderPlay_withRounds_closesParticipantsAndShowsNextRoundLabel', () => {
    const element = render(buildSession({ members: 8, rounds: 1 }));
    expect(element.querySelector('details#practice-participants')!.hasAttribute('open')).toBe(false);
    expect(element.querySelector('#practice-round-start')?.textContent).toBe('次のラウンド');
  });
  it('renderPlay_participants_marksSelectedWithPressedAndCheckMark_AC010', () => {
    const base = buildSession({ members: 4 });
    const removed = base.removeParticipant(MemberId.of(2));
    if (!removed.ok) {
      throw new Error(removed.error.code);
    }
    const buttons = [...render(removed.value).querySelectorAll<HTMLElement>('[data-action="practice-participant"]')];
    expect(buttons.map((b) => b.dataset['member'])).toEqual(['1', '2', '3', '4']);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'true', 'true']);
    expect(buttons.map((b) => b.textContent)).toEqual(['✓ P1', 'P2', '✓ P3', '✓ P4']);
    expect(buttons[1]!.getAttribute('aria-label')).toBe('P2');
    expect(buttons[0]!.id).toBe('practice-participant-1');
  });
  it('renderPlay_participantsPanel_hasSelectAllAndClearButtons', () => {
    const element = render(buildSession({ members: 4 }));
    expect(element.querySelector('[data-action="practice-participants-all"]')?.textContent).toBe('全員を選ぶ');
    expect(element.querySelector('[data-action="practice-participants-none"]')?.textContent).toBe('選択を解除');
  });
  it('renderPlay_withEmptyRoster_showsGuidanceAndNoButtons', () => {
    const element = render(buildSession({ members: 0 }));
    expect(element.querySelector('.practice-empty')?.textContent).toBe('名簿タブで人を追加してください');
    expect(element.querySelector('[data-action="practice-participant"]')).toBeNull();
    expect(element.querySelector('[data-action="practice-participants-all"]')).toBeNull();
  });
  it('renderPlay_courtCount_isNumberInputWithSessionValueAndRange_AC011', () => {
    const input = render(buildSession({ members: 8, courtCount: 3 })).querySelector<HTMLInputElement>('#practice-court-count')!;
    expect(input.type).toBe('number');
    expect(input.value).toBe('3');
    expect([input.min, input.max]).toEqual(['1', '25']);
    expect(input.dataset['input']).toBe('practice-court-count');
    expect(input.getAttribute('aria-describedby')).toBe('practice-court-hint');
  });
  it('renderPlay_courtCount_prefersTypedValue', () => {
    expect(render(buildSession({ members: 8 }), { courtCountInput: '7' }).querySelector<HTMLInputElement>('#practice-court-count')!.value).toBe('7');
  });
  it('renderPlay_courtCount_explainsAutomaticReduction', () => {
    expect(render(buildSession({ members: 8 })).textContent).toContain('参加者が足りないときは自動で減ります');
  });
  it('renderPlay_withFewerThanFourParticipants_showsReasonStatusButKeepsButtonEnabled_AC078', () => {
    const element = render(buildSession({ members: 3 }));
    expect(element.querySelector('[role="status"].sub')?.textContent).toBe('参加者が4人未満のため、ラウンドを作れません');
    expect((element.querySelector('#practice-round-start') as HTMLButtonElement).disabled).toBe(false);
  });
  it('renderPlay_withFourParticipants_hasNoShortageHint', () => {
    expect(render(buildSession({ members: 4 })).querySelector('[role="status"].sub')).toBeNull();
  });
  it('renderPlay_withRoundError_showsReasonAsAlert_AC078', () => {
    const element = render(buildSession({ members: 3 }), { roundError: { code: 'NOT_ENOUGH_PARTICIPANTS' } });
    expect(element.querySelector('[role="alert"]')?.textContent).toBe('参加者が4人未満のため、ラウンドを作れません');
  });
  it('renderPlay_withoutRoundError_hasNoAlert', () => {
    expect(render(buildSession({ members: 8 })).querySelector('[role="alert"]')).toBeNull();
  });
  it('renderPlay_rounds_areNewestFirstAndOnlyLatestHasOperations_AC089', () => {
    const element = render(buildSession({ members: 9, rounds: 3 }));
    const cards = [...element.querySelectorAll<HTMLElement>('.practice-round')];
    expect(cards.map((c) => c.dataset['roundNumber'])).toEqual(['3', '2', '1']);
    expect(cards.map((c) => c.tagName)).toEqual(['SECTION', 'DETAILS', 'DETAILS']);
    expect(element.querySelectorAll('#practice-redo').length).toBe(1);
  });
  it('renderPlay_withoutRounds_showsNoRoundCards', () => {
    expect(render(buildSession({ members: 8 })).querySelector('.practice-round')).toBeNull();
  });
  it('renderPlay_swapMode_passesSwapStateToLatestRound_AC037', () => {
    const session = buildSession({ members: 8, rounds: 1 });
    const first = session.rounds[0]!.matches[0]!.pairA[0].value;
    const element = render(session, { swapMode: true, swapFirst: first });
    expect(element.querySelectorAll('[data-action="practice-swap-pick"][aria-pressed="true"]').length).toBe(1);
  });
  it('renderPlay_idsAreUnique', () => {
    const ids = [...render(buildSession({ members: 9, rounds: 2 }), { swapMode: true }).querySelectorAll('[id]')].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
