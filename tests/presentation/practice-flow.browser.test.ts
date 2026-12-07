import { afterEach, describe, expect, it } from 'vitest';
import '@/presentation/styles/base.css';
import '@/presentation/styles/admin.css';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { dispatchPracticeAction, handlePracticeInput, submitPracticeForm } from '@/presentation/admin/handler-practice';
import { commitScore } from '@/presentation/admin/handler-practice-play';
import { renderPractice } from '@/presentation/admin/render-practice';
import { createPracticeHandlerKit } from '../support/practice-handler-kit';
import { PRACTICE_TEST_TODAY } from '../support/practice-services-kit';

/**
 * 練習の一連の流れ（名簿に8人を追加 → 全員参加 → 試合を組む → 結果を入れる → 成績を見る → 全消去）を、
 * 実ブラウザで 360px 幅の画面を描きながら通す（AC-044・049・061・069・070・099）。
 */
const FIRST_NAMES = ['山口', '田中', '鈴木', '佐藤', '高橋', '伊藤', '渡辺', '中村'];
type Kit = ReturnType<typeof createPracticeHandlerKit>;

function click(kit: Kit, dataset: Record<string, string>): void {
  const button = document.createElement('button');
  for (const [key, value] of Object.entries(dataset)) {
    button.dataset[key] = value;
  }
  dispatchPracticeAction(kit.ctx, button);
}

function draw(kit: Kit): HTMLElement {
  const frame = document.createElement('div');
  frame.className = 'app';
  frame.style.width = '360px';
  const root = renderPractice({ model: kit.practice.workspace.model(), ui: kit.ui.practice, today: PRACTICE_TEST_TODAY, onScore: () => undefined, reducedMotion: true });
  frame.append(root);
  document.body.replaceChildren(frame);
  return frame;
}

/** 横にはみ出す要素がないこと（360px 幅）。 */
function expectNoHorizontalOverflow(frame: HTMLElement): void {
  expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
}

afterEach(() => document.body.replaceChildren());

describe('練習の一連の流れ（運営・360px）', () => {
  it('practiceFlow_rosterToRoundToResultToStandingsToClear_works_AC044', async () => {
    const kit = createPracticeHandlerKit('test/practice-flow');
    kit.server.state = { record: PracticeRecord.empty(), standings: [] };
    await kit.practice.workspace.start();

    kit.ui.practice.view = 'roster';
    for (const name of FIRST_NAMES) {
      handlePracticeInput(kit.ctx, 'practice-member-name', name);
      submitPracticeForm(kit.ctx, 'practice-member-add');
    }
    expect(kit.practice.workspace.model().record.roster.members).toHaveLength(8);
    expect(kit.practice.workspace.model().record.roster.participants()).toHaveLength(0);
    expectNoHorizontalOverflow(draw(kit));

    click(kit, { action: 'practice-participation-all' });
    expect(kit.practice.workspace.model().record.roster.participants()).toHaveLength(8);

    kit.ui.practice.view = 'play';
    handlePracticeInput(kit.ctx, 'practice-court-count', '2');
    click(kit, { action: 'practice-round-start' });
    const frame = draw(kit);
    expect(frame.querySelectorAll('.practice-match')).toHaveLength(2);
    expect(frame.querySelectorAll('[role="spinbutton"]')).toHaveLength(4);
    expectNoHorizontalOverflow(frame);

    const match = kit.practice.workspace.model().record.rounds[0]?.matches[0];
    expect(match?.id).not.toBeNull();
    commitScore(kit.practice.workspace, match!.id!, 'A', 11);
    commitScore(kit.practice.workspace, match!.id!, 'B', 7);
    expect(kit.practice.workspace.model().record.standings().length).toBeGreaterThan(0);

    kit.server.state = { record: kit.server.state.record, standings: [{ name: '山口', wins: 1, losses: 0, draws: 0, pointsFor: 11, pointsAgainst: 7, pointDiff: 4 }] };
    click(kit, { action: 'practice-view', view: 'standings' });
    await new Promise((resolve) => setTimeout(resolve, 30));
    const standings = draw(kit);
    expect(standings.querySelector('table')).not.toBeNull();
    expectNoHorizontalOverflow(standings);

    click(kit, { action: 'practice-clear-open' });
    click(kit, { action: 'practice-clear-confirm' });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(kit.calls).toContain('clearAll');
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(0);
  });
});
