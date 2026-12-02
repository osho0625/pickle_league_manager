import { afterEach, describe, expect, it } from 'vitest';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { RoundNumber } from '@/domain/schedule/round-number';
import { renderEdit } from '@/presentation/admin/render-edit';
import { buildSnapshot, ref } from '../../support/domain-builders';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const builder = new RoundOverviewBuilder();

function draw(options: { round?: number; currentRound?: number; busyRef?: ReturnType<typeof ref> | null; noTable?: boolean; statusText?: string; width?: number } = {}): HTMLElement {
  const snapshot = options.noTable === true ? buildSnapshot({ specs: null }) : buildSnapshot({ currentRound: options.currentRound ?? 2 });
  const selectedRound = options.round ?? 2;
  const overview = snapshot.matchTable === null ? null : builder.buildRound(snapshot, RoundNumber.of(selectedRound));
  const root = mountAdminRoot(options.width);
  root.append(renderEdit({ snapshot, selectedRound, overview, busyRef: options.busyRef ?? null, statusText: options.statusText ?? '' }));
  return root;
}

const slotButtons = (root: HTMLElement): HTMLButtonElement[] => [...root.querySelectorAll<HTMLButtonElement>('button.slot')];

describe('renderEdit: ラウンドチップ', () => {
  it('renderEdit_chips_listEachRoundAndMarkCurrentAndSelected', () => {
    const root = draw({ round: 1, currentRound: 2 });
    const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-action="select-edit-round"]')];
    expect(chips.map((chip) => chip.textContent)).toEqual(['R1', 'R2●', 'R3']);
    expect(chips.map((chip) => chip.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(chips.map((chip) => chip.dataset['round'])).toEqual(['1', '2', '3']);
  });

  it('renderEdit_chips_haveAtLeast48pxTapHeight', () => {
    for (const chip of draw().querySelectorAll('button')) {
      expect(sizeOf(chip).height).toBeGreaterThanOrEqual(48);
    }
  });
});

describe('renderEdit: コートカードと枠', () => {
  it('renderEdit_selectedRound_showsTitleWithTimeAndOneCardPerCourt', () => {
    const root = draw({ round: 2 });
    expect(pick(root, 'h2.round-title').textContent).toBe('R2　19:33');
    expect([...root.querySelectorAll('.court-card h3')].map((heading) => heading.textContent?.trim())).toEqual(['A コートA', 'B コートB']);
  });

  it('renderEdit_eachCourt_hasFourSlotButtonsWithPositionAttributes', () => {
    const root = draw({ round: 1 });
    const buttons = slotButtons(root);
    expect(buttons).toHaveLength(8);
    expect(buttons.slice(0, 4).map((button) => [button.dataset['round'], button.dataset['court'], button.dataset['position']])).toEqual([
      ['1', 'A', '0'],
      ['1', 'A', '1'],
      ['1', 'A', '2'],
      ['1', 'A', '3'],
    ]);
    expect(buttons.slice(0, 4).map((button) => button.textContent)).toEqual(['山田', '佐藤', '鈴木', '高橋']);
  });

  it('renderEdit_namedSlot_opensNameMenuAction', () => {
    const named = slotButtons(draw({ round: 1 }))[0];
    expect(named?.dataset['action']).toBe('slot-menu');
    expect(named?.classList.contains('open')).toBe(false);
  });

  it('renderEdit_openSlot_isWarningStyledAndOpensAssignAction', () => {
    const root = draw({ round: 2 });
    const open = slotButtons(root).filter((button) => button.classList.contains('open'));
    expect(open).toHaveLength(1);
    expect(open[0]?.textContent).toBe('OPEN ＋割当');
    expect(open[0]?.dataset['action']).toBe('assign-slot');
    expect([open[0]?.dataset['court'], open[0]?.dataset['position']]).toEqual(['B', '3']);
    expect(getComputedStyle(open[0] as HTMLElement).borderTopColor).toBe('rgb(255, 176, 32)');
  });

  it('renderEdit_slotButtons_haveAccessibleLabelsAndTapSize', () => {
    for (const button of slotButtons(draw({ round: 2 }))) {
      expect(button.getAttribute('aria-label')).toMatch(/^コート[AB] ペア[12] /);
      expect(sizeOf(button).height).toBeGreaterThanOrEqual(48);
    }
  });

  it('renderEdit_restLine_showsRestPlayersOfSelectedRound', () => {
    expect(pick(draw({ round: 2 }), '.rest-line').textContent).toContain('中村、小林');
    expect(pick(draw({ round: 1 }), '.rest-line').textContent).toContain('小林');
  });

  it('renderEdit_savingSlot_marksOnlyThatSlotBusyAndDisablesOthers', () => {
    const root = draw({ round: 1, busyRef: ref(1, 'A', 1), statusText: '保存中…' });
    const buttons = slotButtons(root);
    const busy = buttons.filter((button) => button.getAttribute('aria-busy') === 'true');
    expect(busy).toHaveLength(1);
    expect(busy[0]?.dataset['position']).toBe('1');
    expect(busy[0]?.classList.contains('saving')).toBe(true);
    expect(buttons.every((button) => button.disabled)).toBe(true);
    expect(pick(root, '.save-status').textContent).toBe('保存中…');
  });

  it('renderEdit_idle_enablesAllSlotButtons', () => {
    expect(slotButtons(draw({ round: 1 })).every((button) => !button.disabled)).toBe(true);
  });

  it('renderEdit_savedStatus_isShownAsStatusRole', () => {
    const status = pick(draw({ statusText: '保存しました 19:45' }), '.save-status');
    expect(status.textContent).toBe('保存しました 19:45');
    expect(status.getAttribute('role')).toBe('status');
  });
});

describe('renderEdit: 試合表なし・レイアウト', () => {
  it('renderEdit_withoutMatchTable_guidesToImportTab', () => {
    const root = draw({ noTable: true, round: 1 });
    expect(root.textContent).toContain('試合表がありません。取込タブから登録してください');
    expect(root.querySelectorAll('button.slot')).toHaveLength(0);
  });

  it('renderEdit_at360px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ round: 2 }))).toBe(true);
  });

  it('renderEdit_at320px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ round: 2, width: 320 }))).toBe(true);
  });
});
