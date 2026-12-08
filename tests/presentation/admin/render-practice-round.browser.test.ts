import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { DRUM_COMMIT_DELAY_MS } from '@/presentation/admin/drum-roll';
import { commitScore } from '@/presentation/admin/handler-practice-play';
import { renderRoundCard, type ScoreCommit } from '@/presentation/admin/render-practice-round';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';

function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}

/** 9名参加・2コートで1ラウンドを組んだ状態（1名が休み）を作る。 */
async function kitWithRound() {
  let record = PracticeRecord.empty();
  for (let i = 1; i <= 9; i += 1) {
    const added = record.addMember(`選手${String(i)}`, i % 2 === 0 ? 'FEMALE' : 'MALE', MemberId.of(uuid(i)));
    if (!added.ok) {
      throw new Error('setup');
    }
    record = added.value;
  }
  const kit = createPracticeHandlerKit('test/render-practice-round');
  kit.server.state = { record: record.setAllParticipation(true), standings: [] };
  await kit.practice.workspace.start();
  const created = kit.practice.rounds.createNextRound(2);
  if (!created.ok) {
    throw new Error('round');
  }
  return kit;
}

type Kit = Awaited<ReturnType<typeof kitWithRound>>;

function draw(kit: Kit, overrides: { swapMode?: boolean; swapFirst?: string | null; isLatest?: boolean; onScore?: ScoreCommit } = {}): HTMLElement {
  const record = kit.practice.workspace.model().record;
  const round = record.rounds[0]!;
  const card = renderRoundCard({
    round,
    roster: record.roster,
    isLatest: overrides.isLatest ?? true,
    swapMode: overrides.swapMode ?? false,
    swapFirst: overrides.swapFirst ?? null,
    onScore: overrides.onScore ?? (() => undefined),
    reducedMotion: true,
  });
  document.body.replaceChildren(card);
  return card;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => document.body.replaceChildren());

describe('結果入力の1行（D-017）', () => {
  it('renderRoundCard_eachMatch_hasFiveParts_inOrder_AC049', async () => {
    const card = draw(await kitWithRound());
    const rows = card.querySelectorAll('.practice-match');
    expect(rows).toHaveLength(2);
    for (const match of rows) {
      const row = match.querySelector('.practice-score-row');
      expect(row).not.toBeNull();
      const parts = [...row!.children].map((child) => {
        if (child.classList.contains('practice-side')) {
          return `side:${child.getAttribute('data-side')}`;
        }
        if (child.classList.contains('drum-roll')) {
          return `drum:${(child as HTMLElement).dataset['side']}`;
        }
        return child.classList.contains('practice-vs') ? `vs:${child.textContent}` : 'other';
      });
      expect(parts).toEqual(['side:A', 'drum:A', 'vs:vs', 'drum:B', 'side:B']);
    }
  });

  it('renderRoundCard_noResultTextOrClearButton_AC053_AC055_AC056', async () => {
    const kit = await kitWithRound();
    const id = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.id!;
    expect(commitScore(kit.practice.workspace, id, 'A', 11)).toEqual({ ok: true });
    expect(commitScore(kit.practice.workspace, id, 'B', 11)).toEqual({ ok: true });
    const card = draw(kit);
    for (const text of ['結果あり', '結果なし', '結果を消す', '引き分け']) {
      expect(card.textContent).not.toContain(text);
    }
    expect(card.querySelector('[data-action="practice-clear-result"]')).toBeNull();
    expect(card.querySelector('[id^="practice-clear-result"]')).toBeNull();
    expect(card.querySelector('.practice-match-head .badge')).toBeNull();
  });

  it('renderRoundCard_drumRolls_haveAriaLabelOfPair_AC053', async () => {
    const card = draw(await kitWithRound());
    const first = card.querySelector('.practice-match')!;
    expect(first.querySelector('[role="spinbutton"][data-side="A"]')?.getAttribute('aria-label')).toBe('ペアAの得点');
    expect(first.querySelector('[role="spinbutton"][data-side="B"]')?.getAttribute('aria-label')).toBe('ペアBの得点');
    expect(card.querySelectorAll('[role="spinbutton"]')).toHaveLength(4);
  });

  it('renderRoundCard_pair_isTwoNamesWithoutSeparator_AC049', async () => {
    const card = draw(await kitWithRound());
    for (const pair of card.querySelectorAll('.practice-match .practice-pair')) {
      expect(pair.querySelectorAll('.practice-name')).toHaveLength(2);
      expect(pair.children).toHaveLength(2);
      expect(pair.textContent).not.toContain('・');
    }
    const side = card.querySelector('.practice-side[data-side="A"]')!;
    expect(side.getAttribute('aria-label')).toMatch(/^選手\d+・選手\d+$/);
  });

  it('renderRoundCard_swapMode_makesNamesButtonsAndMarksFirst', async () => {
    const kit = await kitWithRound();
    const first = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.pairA[0]!.value;
    const card = draw(kit, { swapMode: true, swapFirst: first });
    const buttons = card.querySelectorAll<HTMLButtonElement>('.practice-score-row .name-button');
    expect(buttons).toHaveLength(8);
    const pressed = [...buttons].filter((button) => button.getAttribute('aria-pressed') === 'true');
    expect(pressed.map((button) => button.dataset['member'])).toEqual([first]);
  });

  it('renderRoundCard_pastRound_hasDrumRollsButNoOperations', async () => {
    const card = draw(await kitWithRound(), { isLatest: false });
    expect(card.tagName).toBe('DETAILS');
    expect(card.querySelectorAll('[role="spinbutton"]')).toHaveLength(4);
    expect(card.querySelector('#practice-redo')).toBeNull();
  });

  it('renderRoundCard_memberRemovedFromRoster_rendersWithPlaceholderAndNoUuid_AC076_D044', async () => {
    const kit = await kitWithRound();
    const round = kit.practice.workspace.model().record.rounds[0]!;
    const removedId = round.matches[0]!.pairA[0]!;
    const removed = kit.practice.workspace.model().record.removeMember(removedId);
    expect(removed.ok).toBe(true);
    if (!removed.ok) {
      return;
    }
    const roster = removed.value.roster;
    expect(roster.find(removedId)).toBeUndefined();
    const card = renderRoundCard({ round, roster, isLatest: true, swapMode: false, swapFirst: null, onScore: () => undefined, reducedMotion: true });
    document.body.replaceChildren(card);
    const names = [...card.querySelectorAll('.practice-match .practice-name')].map((el) => el.textContent);
    expect(names).toHaveLength(8);
    expect(names.filter((text) => text === '（削除した人）')).toHaveLength(1);
    expect(card.querySelector('.practice-side[data-side="A"]')?.getAttribute('aria-label')).toContain('（削除した人）');
    expect(card.textContent).not.toContain(removedId.value);
    const swap = renderRoundCard({ round, roster, isLatest: true, swapMode: true, swapFirst: null, onScore: () => undefined, reducedMotion: true });
    document.body.replaceChildren(swap);
    expect(swap.querySelectorAll('.practice-score-row .name-button')).toHaveLength(8);
  });

  it('renderRoundCard_restingMemberRemoved_rendersWithPlaceholder_AC076_D044', async () => {
    const kit = await kitWithRound();
    const record = kit.practice.workspace.model().record;
    const round = record.rounds[0]!;
    const restId = round.resting[0]!;
    const removed = record.removeMember(restId);
    expect(removed.ok).toBe(true);
    if (!removed.ok) {
      return;
    }
    const card = renderRoundCard({ round, roster: removed.value.roster, isLatest: false, swapMode: false, swapFirst: null, onScore: () => undefined, reducedMotion: true });
    document.body.replaceChildren(card);
    expect(card.querySelector('.practice-resting')?.textContent).toContain('（削除した人）');
  });

  it('renderRoundCard_memberRemovedWithFormerName_rendersFormerNameNotPlaceholder_D045', async () => {
    const kit = await kitWithRound();
    const record = kit.practice.workspace.model().record;
    const round = record.rounds[0]!;
    const removedId = round.matches[0]!.pairA[0]!;
    const formerName = record.roster.nameOf(removedId);
    const removed = record.removeMember(removedId);
    expect(removed.ok).toBe(true);
    if (!removed.ok) {
      return;
    }
    const card = renderRoundCard({ round, roster: removed.value.roster, formerNames: removed.value.formerNames, isLatest: true, swapMode: false, swapFirst: null, onScore: () => undefined, reducedMotion: true });
    document.body.replaceChildren(card);
    const names = [...card.querySelectorAll('.practice-match .practice-name')].map((el) => el.textContent);
    expect(names).toContain(formerName);
    expect(names).not.toContain('（削除した人）');
    expect(card.querySelector('.practice-side[data-side="A"]')?.getAttribute('aria-label')).toContain(formerName);
  });

  it('renderRoundCard_drumRollCommit_passesMatchSideAndValueToOnScore_AC054', async () => {
    const kit = await kitWithRound();
    const calls: [string, string, number][] = [];
    const onScore = vi.fn<ScoreCommit>((matchId, side, value) => {
      calls.push([matchId, side, value]);
    });
    const card = draw(kit, { onScore });
    const matchId = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.id!;
    const rollB = card.querySelector<HTMLElement>('.practice-match [role="spinbutton"][data-side="B"]')!;
    rollB.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    rollB.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    expect(onScore).not.toHaveBeenCalled();
    await sleep(DRUM_COMMIT_DELAY_MS + 150);
    expect(calls).toEqual([[matchId, 'B', 2]]);
  });
});
