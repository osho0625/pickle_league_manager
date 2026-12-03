import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { Roster } from '@/domain/event/roster';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { renderPickerSheet } from '@/presentation/viewer/render-picker';
import { buildRoster, buildSnapshot, name } from '../../support/domain-builders';
import { cleanupDom, heightOf, mountRoot, must } from '../../support/browser-dom';

afterEach(cleanupDom);

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());

function draw(options: { selected?: string | null; emptyRoster?: boolean; open?: boolean } = {}): { root: HTMLElement; dialog: HTMLDialogElement } {
  const snapshot = options.emptyRoster === true ? buildSnapshot({ roster: Roster.EMPTY, specs: null }) : buildSnapshot();
  const selected = options.selected === undefined || options.selected === null ? null : name(options.selected);
  const root = mountRoot();
  const dialog = renderPickerSheet(query.buildPicker(snapshot, selected)) as HTMLDialogElement;
  root.append(dialog);
  if (options.open !== false) {
    dialog.showModal();
  }
  return { root, dialog };
}

const buttons = (dialog: HTMLElement): HTMLButtonElement[] => [...dialog.querySelectorAll<HTMLButtonElement>('button[data-action="pick-name"]')];

describe('renderPickerSheet: 構成', () => {
  it('renderPickerSheet_returnsLabelledDialogWithTitleAndCloseButton', () => {
    const { dialog } = draw();
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.getAttribute('aria-labelledby')).toBe('picker-title');
    expect(must(dialog, '#picker-title').textContent).toBe('自分の名前を選んでください');
    const close = must<HTMLButtonElement>(dialog, '[data-action="close-picker"]');
    expect(close.textContent).toBe('閉じる');
    expect(heightOf(close)).toBeGreaterThanOrEqual(48);
  });

  it('renderPickerSheet_withRoster_rendersAllNamesInOneGridWithoutTeamHeadings', () => {
    const { dialog } = draw();
    expect(dialog.querySelectorAll('h3')).toHaveLength(0);
    expect(dialog.querySelector('.team-heading')).toBeNull();
    const lists = [...dialog.querySelectorAll('ul.name-grid')];
    expect(lists).toHaveLength(1);
    expect(lists[0]!.querySelectorAll('button')).toHaveLength(9);
  });

  it('renderPickerSheet_withAbsentMember_stillListsTheAbsentName', () => {
    const roster = buildRoster(['山田', '佐藤', '鈴木'], [['佐藤', 2]]);
    const root = mountRoot();
    const dialog = renderPickerSheet(query.buildPicker(buildSnapshot({ roster }), null)) as HTMLDialogElement;
    root.append(dialog);
    expect(buttons(dialog).map((button) => button.dataset['name'])).toEqual(['山田', '佐藤', '鈴木']);
  });

  it('renderPickerSheet_nameButtons_carryNameAndActionAndUniqueIds', () => {
    const { dialog } = draw();
    const all = buttons(dialog);
    expect(all.map((button) => button.dataset['name'])).toEqual(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林']);
    expect(new Set(all.map((button) => button.id)).size).toBe(all.length);
    expect(all.every((button) => button.type === 'button')).toBe(true);
  });

  it('renderPickerSheet_nameButtons_areAtLeast48pxTallInTwoColumns', () => {
    const { dialog } = draw();
    const [first, second] = buttons(dialog);
    expect(heightOf(first!)).toBeGreaterThanOrEqual(48);
    expect(Math.abs(first!.getBoundingClientRect().top - second!.getBoundingClientRect().top)).toBeLessThan(2);
    expect(second!.getBoundingClientRect().left).toBeGreaterThan(first!.getBoundingClientRect().right);
  });
});

describe('renderPickerSheet: 選択中の表示', () => {
  it('renderPickerSheet_withSelectedName_marksItWithCheckAndAriaPressed', () => {
    const { dialog } = draw({ selected: '佐藤' });
    const pressed = buttons(dialog).filter((button) => button.getAttribute('aria-pressed') === 'true');
    expect(pressed.map((button) => button.textContent)).toEqual(['✓ 佐藤']);
    expect(buttons(dialog).filter((button) => !pressed.includes(button)).every((button) => !button.textContent.includes('✓'))).toBe(true);
  });

  it('renderPickerSheet_withoutSelection_marksNothing', () => {
    const { dialog } = draw();
    expect(buttons(dialog).some((button) => button.getAttribute('aria-pressed') === 'true')).toBe(false);
  });

  it('renderPickerSheet_selectedButton_isVisuallyInverted', () => {
    const { dialog } = draw({ selected: '佐藤' });
    const [selected, other] = [buttons(dialog)[1]!, buttons(dialog)[0]!];
    expect(getComputedStyle(selected).backgroundColor).not.toBe(getComputedStyle(other).backgroundColor);
  });
});

describe('renderPickerSheet: 名簿が空・ダイアログの動作', () => {
  it('renderPickerSheet_withEmptyRoster_showsMessageAndNoNameButtons', () => {
    const { dialog } = draw({ emptyRoster: true });
    expect(must(dialog, '[role="status"]').textContent).toBe('名簿が登録されていません。運営にお問い合わせください');
    expect(buttons(dialog)).toHaveLength(0);
    expect(dialog.querySelector('[data-action="close-picker"]')).not.toBeNull();
  });

  it('renderPickerSheet_whenShownModally_movesFocusInsideDialog', () => {
    const { dialog } = draw();
    expect(dialog.open).toBe(true);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('renderPickerSheet_whenEscapePressed_closesDialog', async () => {
    const { dialog } = draw();
    await userEvent.keyboard('{Escape}');
    expect(dialog.open).toBe(false);
  });

  it('renderPickerSheet_whenShown_isBottomSheetNoTallerThan80PercentOfViewport', () => {
    const { dialog } = draw();
    const rect = dialog.getBoundingClientRect();
    expect(rect.height).toBeLessThanOrEqual(window.innerHeight * 0.8 + 1);
    expect(Math.abs(rect.bottom - window.innerHeight)).toBeLessThan(2);
    expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
  });

  it('renderPickerSheet_withMarkupInName_rendersAsText', () => {
    // 名称型は < > を禁止するため、HTMLエンティティ文字列（innerHTMLなら別の文字に化ける値）で textContent 描画を確認する
    const snapshot = buildSnapshot({ specs: null });
    const root = mountRoot();
    const view = query.buildPicker(snapshot, null);
    const dialog = renderPickerSheet({ ...view, names: [{ name: name('&lt;svg onload=1&gt;'), isSelected: false }] });
    root.append(dialog);
    expect(dialog.querySelector('svg')).toBeNull();
    expect(buttons(dialog)[0]?.textContent).toBe('&lt;svg onload=1&gt;');
  });
});
