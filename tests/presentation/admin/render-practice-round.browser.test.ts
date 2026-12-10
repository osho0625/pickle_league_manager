import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { DRUM_COMMIT_DELAY_MS } from '@/presentation/admin/drum-roll';
import { commitScore } from '@/presentation/admin/handler-practice-play';
import { renderDrum, renderOperations, renderRoundCard, type ScoreCommit } from '@/presentation/admin/render-practice-round';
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

function draw(kit: Kit, overrides: { swapFirst?: string | null; isLatest?: boolean } = {}): HTMLElement {
  const record = kit.practice.workspace.model().record;
  const round = record.rounds[0]!;
  const card = renderRoundCard({ round, roster: record.roster, isLatest: overrides.isLatest ?? true, swapFirst: overrides.swapFirst ?? null });
  document.body.replaceChildren(card);
  return card;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => document.body.replaceChildren());

describe('組み合わせだけの表示（D-012）', () => {
  it('renderRoundCard_eachMatch_hasPairAVsPairBInOrderWithoutDrum_AC022_AC023', async () => {
    const card = draw(await kitWithRound());
    const matches = card.querySelectorAll('.practice-match');
    expect(matches).toHaveLength(2);
    for (const match of matches) {
      expect(match.classList.contains('card')).toBe(true);
      expect(match.classList.contains('court-card')).toBe(true);
      expect(match.querySelector('.practice-match-head .court-badge')).not.toBeNull();
      expect(match.querySelector('.practice-score-row')).toBeNull();
      const pairs = match.querySelector('.practice-pairs');
      expect(pairs).not.toBeNull();
      const parts = [...pairs!.children].map((child) => {
        if (child.classList.contains('practice-side')) {
          return `side:${child.getAttribute('data-side')}`;
        }
        return child.classList.contains('practice-vs') ? `vs:${child.textContent}` : 'other';
      });
      expect(parts).toEqual(['side:A', 'vs:vs', 'side:B']);
    }
  });

  it('renderRoundCard_latest_noDrumNoResultTextNoOperations_AC023_AC024_AC030_AC031', async () => {
    const kit = await kitWithRound();
    const id = kit.practice.workspace.model().record.rounds[0]!.matches[0]!.id!;
    expect(commitScore(kit.practice.workspace, id, 'A', 11)).toEqual({ ok: true });
    expect(commitScore(kit.practice.workspace, id, 'B', 5)).toEqual({ ok: true });
    const card = draw(kit);
    expect(card.querySelectorAll('[role="spinbutton"]')).toHaveLength(0);
    expect(card.querySelector('.drum-roll')).toBeNull();
    for (const text of ['結果あり', '結果なし', '結果を消す', '引き分け', '作り直し', '入れ替え', '取消', '点']) {
      expect(card.textContent).not.toContain(text);
    }
    for (const selector of ['#practice-redo', '#practice-swap-start', '#practice-swap-cancel', '[data-action="practice-redo"]', '[data-action="practice-swap-start"]', '[data-action="practice-swap-cancel"]', '.practice-round-ops', '.practice-match-head .badge']) {
      expect(card.querySelector(selector)).toBeNull();
    }
  });

  it('renderRoundCard_pair_isTwoNamesWithoutSeparator_AC022', async () => {
    const card = draw(await kitWithRound());
    for (const pair of card.querySelectorAll('.practice-match .practice-pair')) {
      expect(pair.querySelectorAll('.name-button')).toHaveLength(2);
      expect(pair.children).toHaveLength(2);
      expect(pair.textContent).not.toContain('・');
    }
    const side = card.querySelector('.practice-side[data-side="A"]')!;
    expect(side.getAttribute('aria-label')).toMatch(/^選手\d+・選手\d+$/);
  });
});

describe('名前のボタン（D-012）', () => {
  it('renderRoundCard_latest_allCourtNamesAndRestingAreButtonsWithAttributes_AC033', async () => {
    const kit = await kitWithRound();
    const card = draw(kit);
    const round = kit.practice.workspace.model().record.rounds[0]!;
    const buttons = card.querySelectorAll<HTMLButtonElement>('.name-button');
    expect(buttons).toHaveLength(9);
    expect(card.querySelectorAll('.practice-match .name-button')).toHaveLength(8);
    expect(card.querySelectorAll('.practice-resting .name-button')).toHaveLength(1);
    for (const button of buttons) {
      expect(button.getAttribute('type')).toBe('button');
      expect(button.dataset['action']).toBe('practice-swap-pick');
      expect(button.getAttribute('aria-pressed')).toBe('false');
      expect(button.id).toBe(`practice-swap-r${round.number}-m${button.dataset['member']}`);
    }
    expect(card.querySelectorAll('.practice-name')).toHaveLength(0);
  });

  it('renderRoundCard_swapFirst_onlyThatMemberIsPressed_AC034', async () => {
    const kit = await kitWithRound();
    const round = kit.practice.workspace.model().record.rounds[0]!;
    for (const first of [round.matches[0]!.pairA[0]!.value, round.resting[0]!.value]) {
      const card = draw(kit, { swapFirst: first });
      const pressed = [...card.querySelectorAll<HTMLButtonElement>('.name-button')].filter((button) => button.getAttribute('aria-pressed') === 'true');
      expect(pressed.map((button) => button.dataset['member'])).toEqual([first]);
    }
  });

  it('renderRoundCard_pastRound_namesAreTextOnlyAndNoButtons_AC036', async () => {
    const card = draw(await kitWithRound(), { isLatest: false, swapFirst: 'x' });
    expect(card.tagName).toBe('DETAILS');
    expect(card.querySelectorAll('button')).toHaveLength(0);
    expect(card.querySelectorAll('.practice-name')).toHaveLength(9);
    expect(card.querySelectorAll('[role="spinbutton"]')).toHaveLength(0);
    expect(card.querySelector('#practice-redo')).toBeNull();
  });
});

describe('削除した人の表示（D-012）', () => {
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
    const card = renderRoundCard({ round, roster, isLatest: true, swapFirst: null });
    document.body.replaceChildren(card);
    const names = [...card.querySelectorAll('.practice-match .name-button')].map((el) => el.textContent);
    expect(names).toHaveLength(8);
    expect(names.filter((text) => text === '（削除した人）')).toHaveLength(1);
    expect(card.querySelector('.practice-side[data-side="A"]')?.getAttribute('aria-label')).toContain('（削除した人）');
    expect(card.textContent).not.toContain(removedId.value);
  });

  it('renderRoundCard_restingMemberRemoved_rendersWithPlaceholderAndRowRemains_AC076_D044', async () => {
    const kit = await kitWithRound();
    const record = kit.practice.workspace.model().record;
    const round = record.rounds[0]!;
    const restId = round.resting[0]!;
    const removed = record.removeMember(restId);
    expect(removed.ok).toBe(true);
    if (!removed.ok) {
      return;
    }
    const card = renderRoundCard({ round, roster: removed.value.roster, isLatest: false, swapFirst: null });
    document.body.replaceChildren(card);
    expect(card.querySelector('.practice-resting')?.textContent).toContain('（削除した人）');
    expect(card.querySelector('.practice-resting .badge.rest')?.textContent).toBe('休み');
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
    const card = renderRoundCard({ round, roster: removed.value.roster, formerNames: removed.value.formerNames, isLatest: true, swapFirst: null });
    document.body.replaceChildren(card);
    const names = [...card.querySelectorAll('.practice-match .name-button')].map((el) => el.textContent);
    expect(names).toContain(formerName);
    expect(names).not.toContain('（削除した人）');
    expect(card.querySelector('.practice-side[data-side="A"]')?.getAttribute('aria-label')).toContain(formerName);
  });
});

describe('残したコード（renderDrum・renderOperations。D-012・AC-026）', () => {
  it('renderDrum_withMatchId_returnsDrumRollWithAriaLabelAndSide', async () => {
    const kit = await kitWithRound();
    const match = kit.practice.workspace.model().record.rounds[0]!.matches[0]!;
    const roll = renderDrum({ onScore: () => undefined, reducedMotion: true }, match, 'A');
    expect(roll?.getAttribute('role')).toBe('spinbutton');
    expect(roll?.getAttribute('aria-label')).toBe('ペアAの得点');
    expect(roll?.dataset['side']).toBe('A');
  });

  it('renderDrum_commit_passesMatchSideAndValueToOnScore_AC054', async () => {
    const kit = await kitWithRound();
    const match = kit.practice.workspace.model().record.rounds[0]!.matches[0]!;
    const calls: [string, string, number][] = [];
    const onScore = vi.fn<ScoreCommit>((matchId, side, value) => {
      calls.push([matchId, side, value]);
    });
    const rollB = renderDrum({ onScore, reducedMotion: true }, match, 'B')!;
    document.body.replaceChildren(rollB);
    rollB.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    rollB.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    expect(onScore).not.toHaveBeenCalled();
    await sleep(DRUM_COMMIT_DELAY_MS + 150);
    expect(calls).toEqual([[match.id!, 'B', 2]]);
  });

  it('renderOperations_normal_returnsRedoAndSwapStartButtons', () => {
    const ops = renderOperations({ swapMode: false, swapFirst: null });
    expect(ops.className).toBe('practice-round-ops');
    expect([...ops.querySelectorAll('button')].map((button) => button.id)).toEqual(['practice-redo', 'practice-swap-start']);
    expect([...ops.querySelectorAll('button')].map((button) => button.textContent)).toEqual(['作り直し', '入れ替え']);
  });

  it('renderOperations_swapMode_returnsHintByFirstAndCancelButton', () => {
    const first = renderOperations({ swapMode: true, swapFirst: null });
    expect(first.querySelector('[role="status"]')?.textContent).toBe('入れ替える1人目を選んでください');
    expect(first.querySelector('#practice-swap-cancel')?.getAttribute('data-action')).toBe('practice-swap-cancel');
    const second = renderOperations({ swapMode: true, swapFirst: 'x' });
    expect(second.querySelector('[role="status"]')?.textContent).toBe('2人目を選んでください');
  });
});
