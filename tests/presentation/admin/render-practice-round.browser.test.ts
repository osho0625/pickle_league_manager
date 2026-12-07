import { describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { renderRoundCard, type RoundCardInput } from '@/presentation/admin/render-practice-round';
import { buildSession } from '../../support/practice-builders';
function inputFor(session: PracticeSession, roundIndex: number, override: Partial<RoundCardInput> = {}): RoundCardInput {
  const round = session.rounds[roundIndex];
  if (round === undefined) {
    throw new Error('ラウンドがありません');
  }
  return { round, roster: session.roster, isLatest: roundIndex === session.rounds.length - 1, swapMode: false, swapFirst: null, ...override };
}
const buttonTexts = (element: HTMLElement): string[] => [...element.querySelectorAll('button')].map((b) => b.textContent ?? '');
describe('renderRoundCard', () => {
  it('renderRoundCard_latestRound_showsRedoAndSwapAndIsExpanded_AC089', () => {
    const session = buildSession({ members: 9, rounds: 2 });
    const card = renderRoundCard(inputFor(session, 1));
    expect(card.tagName).toBe('SECTION');
    expect(card.querySelector('h3')?.textContent).toBe('ラウンド 2');
    expect(card.querySelector('#practice-redo')?.textContent).toBe('作り直し');
    expect(card.querySelector('#practice-swap-start')?.textContent).toBe('入れ替え');
  });
  it('renderRoundCard_pastRound_isClosedDetailsWithoutRedoOrSwap_AC089', () => {
    const session = buildSession({ members: 9, rounds: 2 });
    const card = renderRoundCard(inputFor(session, 0));
    expect(card.tagName).toBe('DETAILS');
    expect((card as HTMLDetailsElement).open).toBe(false);
    expect(card.querySelector('summary')?.textContent).toBe('ラウンド 1');
    expect(card.querySelector('[data-action="practice-redo"], [data-action^="practice-swap"]')).toBeNull();
  });
  it('renderRoundCard_pastRound_keepsScoreControlsSoScoresCanBeFixedLater_AC040', () => {
    const session = buildSession({ members: 8, rounds: 2 });
    const card = renderRoundCard(inputFor(session, 0));
    expect(card.querySelectorAll('[data-action="practice-score"]').length).toBe(session.rounds[0]!.matches.length * 2 * 4);
  });
  it('renderRoundCard_swapModeOnLatest_turnsNamesIntoButtonsAndMarksFirstPressed_AC037', () => {
    const session = buildSession({ members: 9, rounds: 1 });
    const round = session.rounds[0]!;
    const first = round.matches[0]!.pairA[0];
    const card = renderRoundCard(inputFor(session, 0, { swapMode: true, swapFirst: first.value }));
    const picks = [...card.querySelectorAll<HTMLButtonElement>('[data-action="practice-swap-pick"]')];
    expect(picks.length).toBe(round.playing().length + round.resting.length);
    const pressed = picks.filter((b) => b.getAttribute('aria-pressed') === 'true');
    expect(pressed.map((b) => b.dataset['member'])).toEqual([String(first.value)]);
    expect(card.querySelector('#practice-swap-cancel')?.textContent).toBe('取消');
    expect(card.querySelector('[role="status"]')?.textContent).toBe('2人目を選んでください');
    expect(card.querySelector('#practice-redo')).toBeNull();
  });
  it('renderRoundCard_swapModeWithoutFirst_showsFirstPickHint', () => {
    const session = buildSession({ members: 8, rounds: 1 });
    const card = renderRoundCard(inputFor(session, 0, { swapMode: true }));
    expect(card.querySelector('[role="status"]')?.textContent).toBe('入れ替える1人目を選んでください');
    expect(card.querySelectorAll('[aria-pressed="true"]').length).toBe(0);
  });
  it('renderRoundCard_swapModeOnPastRound_doesNotMakeNamesButtons', () => {
    const session = buildSession({ members: 8, rounds: 2 });
    const card = renderRoundCard(inputFor(session, 0, { swapMode: true }));
    expect(card.querySelector('[data-action="practice-swap-pick"]')).toBeNull();
  });
  it('renderRoundCard_withoutSwapMode_namesAreNotButtons', () => {
    const session = buildSession({ members: 8, rounds: 1 });
    expect(buttonTexts(renderRoundCard(inputFor(session, 0))).some((text) => /^P\d+$/.test(text))).toBe(false);
  });
  it('renderRoundCard_withRestingMembers_listsThemWithRestBadge', () => {
    const session = buildSession({ members: 9, rounds: 1 });
    const resting = renderRoundCard(inputFor(session, 0)).querySelector('.practice-resting');
    expect(resting?.querySelector('.badge')?.textContent).toBe('休み');
    expect(resting?.textContent).toContain(session.roster.nameOf(session.rounds[0]!.resting[0]!));
  });
  it('renderRoundCard_withoutRestingMembers_hasNoRestingLine', () => {
    const session = buildSession({ members: 8, rounds: 1 });
    expect(renderRoundCard(inputFor(session, 0)).querySelector('.practice-resting')).toBeNull();
  });
  it('renderRoundCard_scoredMatch_showsRecordedBadge', () => {
    const session = buildSession({ members: 8, rounds: 1, scored: true });
    const card = renderRoundCard(inputFor(session, 0));
    expect(card.querySelector('.practice-match .badge')?.textContent).toBe('記録済み');
    expect(card.querySelector('output')?.textContent).toBe('11');
  });
  it('renderRoundCard_unscoredMatch_hasNoRecordedBadgeAndShowsDash', () => {
    const session = buildSession({ members: 8, rounds: 1 });
    const card = renderRoundCard(inputFor(session, 0));
    expect(card.querySelector('.practice-match .badge')).toBeNull();
    expect(card.querySelector('output')?.textContent).toBe('—');
  });
  it('renderRoundCard_drawScore_showsRecordedAndDraw', () => {
    const base = buildSession({ members: 8, rounds: 1 });
    let session = base;
    for (const side of ['A', 'B'] as const) {
      const next = session.recordScore(1, 1, side, 5);
      if (!next.ok) {
        throw new Error(next.error.code);
      }
      session = next.value;
    }
    expect(renderRoundCard(inputFor(session, 0)).querySelector('.practice-match .badge')?.textContent).toBe('記録済み・同点');
  });
  it('renderRoundCard_showsCourtNumberAndVs', () => {
    const session = buildSession({ members: 8, rounds: 1 });
    const matches = [...renderRoundCard(inputFor(session, 0)).querySelectorAll('.practice-match')];
    expect(matches.map((m) => m.querySelector('.court-badge')?.textContent)).toEqual(['1', '2']);
    expect(matches[0]?.querySelector('.practice-vs')?.textContent).toBe('vs');
  });
  it('renderRoundCard_nameWithHtml_isShownAsPlainText', () => {
    const base = buildSession({ members: 8, rounds: 1 });
    const renamed = base.renameMember(MemberId.of(1), '&lt;i&gt;x');
    if (!renamed.ok) {
      throw new Error(renamed.error.code);
    }
    const card = renderRoundCard(inputFor(renamed.value, 0, { swapMode: true }));
    expect(card.querySelector('script')).toBeNull();
    expect(card.textContent).toContain('&lt;i&gt;x');
  });
  it('renderRoundCard_allIdsAreUniqueWithinACard', () => {
    const session = buildSession({ members: 9, rounds: 1 });
    const ids = [...renderRoundCard(inputFor(session, 0, { swapMode: true })).querySelectorAll('[id]')].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
