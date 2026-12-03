import { afterEach, describe, expect, it } from 'vitest';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { RoundNumber } from '@/domain/schedule/round-number';
import { renderProgress } from '@/presentation/admin/render-progress';
import { buildSnapshot } from '../../support/domain-builders';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const builder = new RoundOverviewBuilder();

function draw(options: { currentRound?: number; busy?: boolean; noTable?: boolean; width?: number } = {}): HTMLElement {
  const snapshot = options.noTable === true ? buildSnapshot({ specs: null }) : buildSnapshot({ currentRound: options.currentRound ?? 2 });
  const current = snapshot.event.currentRound.roundNumber();
  const overview = current === null || snapshot.matchTable === null ? null : builder.buildRound(snapshot, current);
  const root = mountAdminRoot(options.width);
  root.append(renderProgress({ snapshot, overview, busy: options.busy ?? false }));
  return root;
}

const button = (root: HTMLElement, action: string): HTMLButtonElement => pick<HTMLButtonElement>(root, `[data-action="${action}"]`);
const chips = (root: HTMLElement): HTMLButtonElement[] => [...root.querySelectorAll<HTMLButtonElement>('[data-action="jump-round"]')];

describe('renderProgress: 現在ラウンド表示', () => {
  it('renderProgress_currentRound2_showsLargeRoundAndStartTime', () => {
    const root = draw({ currentRound: 2 });
    expect(pick(root, 'output.big').textContent).toBe('R2');
    expect(pick(root, '.bigt').textContent).toBe('19:33');
    expect(getComputedStyle(pick(root, 'output.big')).fontSize).toBe('72px');
  });

  it('renderProgress_currentCard_headingIsCurrentRoundWithoutOldWording', () => {
    const root = draw({ currentRound: 2 });
    expect(pick(root, '.current-card .sub').textContent).toBe('現在ラウンド');
    expect(root.textContent).not.toContain('今ここ');
  });

  it('renderProgress_notStarted_showsNotStartedLabelWithoutTime', () => {
    const root = draw({ currentRound: 0 });
    expect(pick(root, 'output.big').textContent).toBe('未開始');
    expect(pick(root, '.bigt').textContent).toBe('');
  });
});

describe('renderProgress: 前へ・次へ', () => {
  it('renderProgress_middleRound_enablesBothButtons', () => {
    const root = draw({ currentRound: 2 });
    expect(button(root, 'previous-round').disabled).toBe(false);
    expect(button(root, 'next-round').disabled).toBe(false);
    expect(button(root, 'previous-round').textContent).toBe('◀ 前へ');
    expect(button(root, 'next-round').textContent).toBe('次へ ▶');
  });

  it('renderProgress_lastRound_disablesNext', () => {
    const root = draw({ currentRound: 3 });
    expect(button(root, 'next-round').disabled).toBe(true);
    expect(button(root, 'previous-round').disabled).toBe(false);
  });

  it('renderProgress_notStarted_disablesPreviousOnly', () => {
    const root = draw({ currentRound: 0 });
    expect(button(root, 'previous-round').disabled).toBe(true);
    expect(button(root, 'next-round').disabled).toBe(false);
  });

  it('renderProgress_busy_disablesAllControlsAndShowsSaving', () => {
    const root = draw({ currentRound: 2, busy: true });
    expect(button(root, 'previous-round').disabled).toBe(true);
    expect(button(root, 'next-round').disabled).toBe(true);
    expect(chips(root).every((chip) => chip.disabled)).toBe(true);
    expect(root.textContent).toContain('保存中…');
  });

  it('renderProgress_switchButtons_are72pxHighAndHalfWidth', () => {
    const root = draw({ currentRound: 2 });
    const previous = sizeOf(button(root, 'previous-round'));
    const next = sizeOf(button(root, 'next-round'));
    expect(previous.height).toBeGreaterThanOrEqual(72);
    expect(next.height).toBeGreaterThanOrEqual(72);
    expect(Math.abs(previous.width - next.width)).toBeLessThan(2);
  });
});

describe('renderProgress: ラウンドチップ', () => {
  it('renderProgress_chips_areNotStartedPlusEachRound', () => {
    const root = draw({ currentRound: 2 });
    expect(chips(root).map((chip) => chip.dataset['round'])).toEqual(['0', '1', '2', '3']);
    expect(chips(root)[0]?.textContent).toBe('未開始');
  });

  it('renderProgress_currentChip_isMarkedAndPressed', () => {
    const root = draw({ currentRound: 2 });
    const current = chips(root).filter((chip) => chip.getAttribute('aria-pressed') === 'true');
    expect(current).toHaveLength(1);
    expect(current[0]?.textContent).toBe('2●');
    expect(current[0]?.classList.contains('on')).toBe(true);
  });

  it('renderProgress_notStarted_marksNotStartedChip', () => {
    const root = draw({ currentRound: 0 });
    expect(chips(root)[0]?.textContent).toBe('未開始●');
  });

  it('renderProgress_chips_haveAtLeast48pxTapSize', () => {
    for (const chip of chips(draw())) {
      const size = sizeOf(chip);
      expect(size.height).toBeGreaterThanOrEqual(48);
      expect(size.width).toBeGreaterThanOrEqual(48);
    }
  });
});

describe('renderProgress: 組み合わせの表示', () => {
  it('renderProgress_currentRound_listsCourtsPairsAndRestPlayers', () => {
    const root = draw({ currentRound: 2 });
    const rows = [...root.querySelectorAll('.court-row')];
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('A');
    expect(rows[0]?.textContent).toContain('山田・鈴木');
    expect(rows[0]?.textContent).toContain('田中・渡辺');
    expect(pick(root, '.rest-line').textContent).toContain('中村、小林');
  });

  it('renderProgress_openSlot_isShownWithOpenBadge', () => {
    const root = draw({ currentRound: 2 });
    expect(pick(root, '.court-row:nth-of-type(2) .open').textContent).toBe('OPEN');
  });

  it('renderProgress_notStarted_explainsHowToStartInsteadOfListing', () => {
    const root = draw({ currentRound: 0 });
    expect(root.querySelectorAll('.court-row')).toHaveLength(0);
    expect(root.textContent).toContain('「次へ」でR1を開始');
  });

  it('renderProgress_namesWithEntityText_areRenderedAsLiteralText', () => {
    const snapshot = buildSnapshot({ currentRound: 1, specs: [[1, 'A', ['山&amp;田', '佐藤'], ['鈴木', '高橋']]] });
    const current = snapshot.event.currentRound.roundNumber() as RoundNumber;
    const root = mountAdminRoot();
    root.append(renderProgress({ snapshot, overview: builder.buildRound(snapshot, current), busy: false }));
    expect(root.textContent).toContain('山&amp;田');
    expect(root.querySelector('.pair')?.innerHTML).toContain('&amp;amp;');
  });
});

describe('renderProgress: 試合表なし・レイアウト', () => {
  it('renderProgress_withoutMatchTable_guidesToImportTab', () => {
    const root = draw({ noTable: true });
    expect(root.textContent).toContain('試合表がありません。取込タブから登録してください');
    expect(pick<HTMLAnchorElement>(root, 'a').getAttribute('href')).toBe('#/import');
    expect(root.querySelector('[data-action="next-round"]')).toBeNull();
  });

  it('renderProgress_at360px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ currentRound: 2 }))).toBe(true);
  });

  it('renderProgress_at320px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ currentRound: 2, width: 320 }))).toBe(true);
  });
});
