import { afterEach, describe, expect, it } from 'vitest';
import '@/presentation/styles/base.css';
import '@/presentation/styles/admin.css';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { dispatchPracticeAction, handlePracticeInput, stopStandingsRefresh, submitPracticeForm, syncStandingsRefresh } from '@/presentation/admin/handler-practice';
import { commitScore } from '@/presentation/admin/handler-practice-play';
import { renderPractice } from '@/presentation/admin/render-practice';
import { PRACTICE_TAB_ITEMS, renderBottomTabBar } from '@/presentation/admin/render-tab-bars';
import { createPracticeHandlerKit } from '../support/practice-handler-kit';
import { PRACTICE_TEST_TODAY } from '../support/practice-services-kit';

/**
 * 練習の一連の流れ（名簿に8人を追加 → 名簿のトグルで参加 → ⚙で個人設定 → 下部タブバーで試合へ → 試合を組む →
 * 結果を入れる → 下部タブバーで成績を見る）を、実ブラウザで 360px 幅の画面を描きながら通す（AC-044・049・061・069・070・099）。
 * 全員参加・全消去の操作は使わない（新仕様で廃止）。操作は描いた画面の実際のボタン（トグル・アイコン・タブ）を押す形で行う。
 */
const FIRST_NAMES = ['山口', '田中', '鈴木', '佐藤', '高橋', '伊藤', '渡辺', '中村'];
type Kit = ReturnType<typeof createPracticeHandlerKit>;

/** 描いた画面の中の要素を押す（`data-action` と `data-*` をそのままハンドラへ渡す）。見つからなければ試験を失敗させる。 */
function press(kit: Kit, frame: HTMLElement, selector: string): void {
  const element = frame.querySelector<HTMLElement>(selector);
  expect(element, selector).not.toBeNull();
  expect(dispatchPracticeAction(kit.ctx, element as HTMLElement)).toBe(true);
}

/** 練習の画面と、下部タブバー（練習の4項目）を 360px 幅の枠に描く。 */
function draw(kit: Kit): HTMLElement {
  const frame = document.createElement('div');
  frame.className = 'app';
  frame.style.width = '360px';
  const root = renderPractice({ model: kit.practice.workspace.model(), ui: kit.ui.practice, today: PRACTICE_TEST_TODAY, onScore: () => undefined, reducedMotion: true });
  frame.append(root, renderBottomTabBar(PRACTICE_TAB_ITEMS, kit.ui.practice.view, '練習メニュー'));
  document.body.replaceChildren(frame);
  return frame;
}

/** 横にはみ出す要素がないこと（360px 幅）。 */
function expectNoHorizontalOverflow(frame: HTMLElement): void {
  expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
}

afterEach(() => {
  stopStandingsRefresh();
  document.body.replaceChildren();
});

describe('練習の一連の流れ（運営・360px）', () => {
  it('practiceFlow_rosterToggleToSettingsToRoundToResultToStandings_works_AC044', async () => {
    const kit = createPracticeHandlerKit('test/practice-flow');
    kit.server.state = { record: PracticeRecord.empty(), standings: [] };
    await kit.practice.workspace.start();

    kit.ui.practice.view = 'roster';
    for (const name of FIRST_NAMES) {
      handlePracticeInput(kit.ctx, 'practice-member-name', name);
      submitPracticeForm(kit.ctx, 'practice-member-add');
    }
    const members = kit.practice.workspace.model().record.roster.members;
    expect(members).toHaveLength(8);
    expect(kit.practice.workspace.model().record.roster.participants()).toHaveLength(0);
    const roster = draw(kit);
    expect(roster.querySelector('[data-action="practice-participation-all"]')).toBeNull();
    expect(roster.querySelectorAll('.toggle[aria-checked="false"]')).toHaveLength(8);
    expectNoHorizontalOverflow(roster);

    // 名簿のトグルで1人ずつ参加にする（全員参加ボタンは使わない）
    for (const member of members) {
      press(kit, draw(kit), `#practice-participation-${member.id.value}`);
    }
    expect(kit.practice.workspace.model().record.roster.participants()).toHaveLength(8);
    const afterToggle = draw(kit);
    expect(afterToggle.querySelectorAll('.toggle[aria-checked="true"]')).toHaveLength(8);
    expectNoHorizontalOverflow(afterToggle);

    // ⚙ で個人設定のパネルを開く
    const firstId = members[0]?.id.value ?? '';
    press(kit, afterToggle, `#practice-member-gear-${firstId}`);
    expect(kit.ui.practice.settingsMemberId).toBe(firstId);
    const withPanel = draw(kit);
    expect(withPanel.querySelector(`#practice-member-gear-${firstId}`)?.getAttribute('aria-expanded')).toBe('true');
    expectNoHorizontalOverflow(withPanel);

    // 下部タブバーの「試合」で試合の画面へ → 次の試合を組む
    press(kit, withPanel, '.tabbar #practice-tab-play');
    expect(kit.ui.practice.view).toBe('play');
    expect(draw(kit).querySelector('.tabbar button.on')?.getAttribute('data-view')).toBe('play');
    handlePracticeInput(kit.ctx, 'practice-court-count', '2');
    press(kit, draw(kit), '#practice-round-start');
    const frame = draw(kit);
    expect(frame.querySelectorAll('.practice-match')).toHaveLength(2);
    expect(frame.querySelectorAll('[role="spinbutton"]')).toHaveLength(4);
    expectNoHorizontalOverflow(frame);

    const match = kit.practice.workspace.model().record.rounds[0]?.matches[0];
    expect(match?.id).not.toBeNull();
    commitScore(kit.practice.workspace, match!.id!, 'A', 11);
    commitScore(kit.practice.workspace, match!.id!, 'B', 7);
    expect(kit.practice.workspace.model().record.standings().length).toBeGreaterThan(0);

    // 下部タブバーの「成績」で成績の画面へ
    kit.server.state = { record: kit.server.state.record, standings: [{ name: '山口', wins: 1, losses: 0, draws: 0, pointsFor: 11, pointsAgainst: 7, pointDiff: 4 }] };
    press(kit, frame, '.tabbar #practice-tab-standings');
    syncStandingsRefresh(kit.ctx, 'practice');
    await new Promise((resolve) => setTimeout(resolve, 30));
    const standings = draw(kit);
    expect(standings.querySelector('table')).not.toBeNull();
    expect(standings.querySelector('.tabbar button.on')?.getAttribute('data-view')).toBe('standings');
    expect(standings.querySelector('[data-action="practice-clear-open"]')).toBeNull();
    expectNoHorizontalOverflow(standings);
    expect(kit.calls).not.toContain('clearAll');
  });
});
