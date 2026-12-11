import { afterEach, describe, expect, it } from 'vitest';
import '@/presentation/styles/base.css';
import '@/presentation/styles/admin.css';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { dispatchPracticeAction, handlePracticeInput, stopStandingsRefresh, submitPracticeForm, syncStandingsRefresh } from '@/presentation/admin/handler-practice';
import { commitScore } from '@/presentation/admin/handler-practice-play';
import { renderPractice } from '@/presentation/admin/render-practice';
import { renderPracticeModal } from '@/presentation/admin/render-practice-modal';
import { PRACTICE_TAB_ITEMS, renderBottomTabBar } from '@/presentation/admin/render-tab-bars';
import { createPracticeHandlerKit } from '../support/practice-handler-kit';
import { PRACTICE_TEST_TODAY } from '../support/practice-services-kit';

/**
 * 練習の一連の流れ（名簿に8人を追加 → 名簿のトグルで参加 → ⚙のモーダルで個人設定 → ✐のモーダル → 下部タブバーで試合へ →
 * 試合を組む → 名前を2回タップして入れ替える → 結果入力の手段がないことの確認 → 成績の表示コードを直接呼ぶ）を、
 * 実ブラウザで 360px 幅の画面を描きながら通す（AC-007〜016・023〜025・033〜040・019）。
 * 全員参加・全消去の操作は使わない（新仕様で廃止）。操作は描いた画面の実際のボタン（トグル・アイコン・名前）を押す形で行う。
 * 成績は下部タブから開けなくなったため、`ui.practice.view = 'standings'` を直接設定して描く（残したコードの確認）。
 */
const FIRST_NAMES = ['山口', '田中', '鈴木', '佐藤', '高橋', '伊藤', '渡辺', '中村'];
type Kit = ReturnType<typeof createPracticeHandlerKit>;

/** 描いた画面の中の要素を押す（`data-action` と `data-*` をそのままハンドラへ渡す）。見つからなければ試験を失敗させる。 */
function press(kit: Kit, frame: HTMLElement, selector: string): void {
  const element = frame.querySelector<HTMLElement>(selector);
  expect(element, selector).not.toBeNull();
  expect(dispatchPracticeAction(kit.ctx, element as HTMLElement)).toBe(true);
}

/** 練習の画面と、下部タブバー（練習の4項目）を 360px 幅の枠に描く。⚙・✐が開いているときは練習用モーダルも開いて足す。 */
function draw(kit: Kit): HTMLElement {
  const frame = document.createElement('div');
  frame.className = 'app';
  frame.style.width = '360px';
  const root = renderPractice({ model: kit.practice.workspace.model(), ui: kit.ui.practice, today: PRACTICE_TEST_TODAY, publicUrl: 'https://example.test/view/' });
  frame.append(root, renderBottomTabBar(PRACTICE_TAB_ITEMS, kit.ui.practice.view, '練習メニュー'));
  document.body.replaceChildren(frame);
  const record = kit.practice.workspace.model().record;
  const modal = renderPracticeModal({ roster: record.roster, settings: record.settings, ui: kit.ui.practice });
  if (modal !== null) {
    document.body.append(modal);
    modal.showModal();
  }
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
  it('practiceFlow_rosterToggleToModalsToRoundToNameSwapToStandings_works_AC044', async () => {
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

    // ⚙ で個人設定のモーダルを開く（行の下には展開しない）→「閉じる」で閉じる
    const firstId = members[0]?.id.value ?? '';
    press(kit, afterToggle, `#practice-member-gear-${firstId}`);
    expect(kit.ui.practice.settingsMemberId).toBe(firstId);
    const withModal = draw(kit);
    const gear = withModal.querySelector(`#practice-member-gear-${firstId}`);
    expect(gear?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(gear?.hasAttribute('aria-expanded')).toBe(false);
    expect(withModal.querySelector('.practice-member-setting')).toBeNull();
    const settingsModal = document.querySelector<HTMLDialogElement>('dialog#practice-modal');
    expect(settingsModal?.open).toBe(true);
    expect(settingsModal?.getAttribute('data-modal-kind')).toBe('settings');
    expect(settingsModal?.querySelector('h2')?.textContent).toContain('山口');
    expect(settingsModal?.querySelector('.practice-member-setting')).not.toBeNull();
    expect(settingsModal?.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
    press(kit, document.body, '#practice-modal-close');
    expect(kit.ui.practice.settingsMemberId).toBeNull();
    draw(kit);
    expect(document.querySelector('dialog#practice-modal')).toBeNull();

    // ✐ で名前の修正のモーダルを開く → 入力を変えて「閉じる」と、名前は変わらない
    press(kit, draw(kit), `#practice-member-edit-${firstId}`);
    expect(kit.ui.practice.editingMemberId).toBe(firstId);
    draw(kit);
    const editModal = document.querySelector<HTMLDialogElement>('dialog#practice-modal');
    expect(editModal?.getAttribute('data-modal-kind')).toBe('edit');
    expect(editModal?.querySelector('#practice-edit-name')).not.toBeNull();
    handlePracticeInput(kit.ctx, 'practice-edit-name', '変えた名前');
    press(kit, document.body, '#practice-modal-close');
    expect(kit.ui.practice.editingMemberId).toBeNull();
    expect(kit.practice.workspace.model().record.roster.members[0]?.name.value).toBe('山口');

    // 下部タブバーの「試合」で試合の画面へ → 次の試合を組む
    press(kit, draw(kit), '.tabbar #practice-tab-play');
    expect(kit.ui.practice.view).toBe('play');
    const play = draw(kit);
    expect(play.querySelectorAll('.tabbar button')).toHaveLength(4);
    expect(Array.from(play.querySelectorAll('.tabbar button')).map((button) => button.getAttribute('data-view'))).toEqual(['play', 'roster', 'settings', 'share']);
    expect(play.querySelector('#practice-tab-standings')).toBeNull();
    expect(play.querySelector('.tabbar button.on')?.getAttribute('data-view')).toBe('play');
    handlePracticeInput(kit.ctx, 'practice-court-count', '2');
    press(kit, draw(kit), '#practice-round-start');
    const frame = draw(kit);
    expect(frame.querySelectorAll('.practice-match')).toHaveLength(2);
    expectNoHorizontalOverflow(frame);

    // 組み合わせだけが出る。結果を入れる手段（ドラムロール・点数・作り直し・入れ替えの開始）が画面にない
    expect(frame.querySelectorAll('[role="spinbutton"]')).toHaveLength(0);
    expect(frame.querySelector('.drum-roll')).toBeNull();
    expect(frame.querySelector('.practice-round-ops')).toBeNull();
    for (const action of ['practice-redo', 'practice-swap-start', 'practice-swap-cancel']) {
      expect(frame.querySelector(`[data-action="${action}"]`), action).toBeNull();
    }
    expect(frame.textContent).not.toContain('結果');

    // 名前を2回タップして入れ替える（1回目で選択、別の名前で入れ替え）
    const names = Array.from(frame.querySelectorAll<HTMLElement>('.name-button[data-action="practice-swap-pick"]'));
    expect(names).toHaveLength(8);
    expect(names.every((button) => button.getAttribute('aria-pressed') === 'false')).toBe(true);
    const roundBefore = kit.practice.workspace.model().record.rounds[0];
    const firstPair = roundBefore?.matches[0]?.pairA[0]?.value ?? '';
    const secondPair = roundBefore?.matches[1]?.pairA[0]?.value ?? '';
    press(kit, frame, `.name-button[data-member="${firstPair}"]`);
    expect(kit.ui.practice.swapFirst).toBe(firstPair);
    const selected = draw(kit);
    expect(selected.querySelector(`.name-button[data-member="${firstPair}"]`)?.getAttribute('aria-pressed')).toBe('true');
    press(kit, selected, `.name-button[data-member="${secondPair}"]`);
    expect(kit.ui.practice.swapFirst).toBeNull();
    const roundAfter = kit.practice.workspace.model().record.rounds[0];
    expect(roundAfter?.matches[0]?.pairA.map((id) => id.value)).toContain(secondPair);
    expect(roundAfter?.matches[1]?.pairA.map((id) => id.value)).toContain(firstPair);
    expectNoHorizontalOverflow(draw(kit));

    // 結果の入力は画面からはできないが、関数としては残っている（commitScore）
    const match = kit.practice.workspace.model().record.rounds[0]?.matches[0];
    expect(match?.id).not.toBeNull();
    commitScore(kit.practice.workspace, match!.id!, 'A', 11);
    commitScore(kit.practice.workspace, match!.id!, 'B', 7);
    expect(kit.practice.workspace.model().record.standings().length).toBeGreaterThan(0);

    // 成績は下部タブから開けない。表示コードは残っているので、画面の状態を直接設定して描く
    kit.server.state = { record: kit.server.state.record, standings: [{ name: '山口', wins: 1, losses: 0, draws: 0, pointsFor: 11, pointsAgainst: 7, pointDiff: 4 }] };
    kit.ui.practice.view = 'standings';
    syncStandingsRefresh(kit.ctx, 'practice');
    await new Promise((resolve) => setTimeout(resolve, 30));
    const standings = draw(kit);
    expect(standings.querySelector('table')).not.toBeNull();
    expect(standings.querySelector('.tabbar button.on')).toBeNull();
    expect(standings.querySelector('[data-action="practice-clear-open"]')).toBeNull();
    expectNoHorizontalOverflow(standings);
    expect(kit.calls).not.toContain('clearAll');
  });
});
