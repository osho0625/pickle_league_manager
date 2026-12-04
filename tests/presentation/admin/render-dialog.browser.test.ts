import { afterEach, describe, expect, it } from 'vitest';
import { DIALOG_ERROR_ID, DIALOG_ID, DIALOG_INPUT_ID, DIALOG_WARNING_ID, renderDialog, type DialogProps } from '@/presentation/admin/render-dialog';
import { cleanupAdminDom, mountAdminRoot, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

function open(props: DialogProps, width?: number): HTMLDialogElement {
  const root = mountAdminRoot(width);
  const dialog = renderDialog(props);
  root.append(dialog);
  dialog.showModal();
  return dialog;
}

const action = (dialog: HTMLElement, name: string): HTMLButtonElement => pick<HTMLButtonElement>(dialog, `[data-action="${name}"]`);
const buttonTexts = (dialog: HTMLElement): string[] => [...dialog.querySelectorAll('.dialog-actions button')].map((button) => button.textContent ?? '');

describe('renderDialog: 共通', () => {
  it('renderDialog_anyKind_isAModalDialogWithTitleLabel', () => {
    const dialog = open({ kind: 'DLG-8' });
    expect(dialog.id).toBe(DIALOG_ID);
    expect(dialog.open).toBe(true);
    expect(dialog.matches(':modal')).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe('dialog-title');
    expect(pick(dialog, '#dialog-title').textContent).toBe('保存していない変更があります');
  });

  it('renderDialog_escape_firesCancelEventOnDialog', () => {
    const dialog = open({ kind: 'DLG-8' });
    let cancelled = false;
    dialog.addEventListener('cancel', (event) => {
      cancelled = true;
      event.preventDefault();
    });
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(cancelled).toBe(true);
  });

  it('renderDialog_actionButtons_haveAtLeast56pxHeight', () => {
    const dialog = open({ kind: 'DLG-2', target: 7, busy: false });
    for (const button of dialog.querySelectorAll('.dialog-actions button')) {
      expect(sizeOf(button).height).toBeGreaterThanOrEqual(56);
    }
  });
});

describe('renderDialog: DLG-1 取込上書き確認', () => {
  const props: DialogProps = { kind: 'DLG-1', existing: { roundCount: 3, updatedAt: new Date(2026, 10, 30, 19, 12) }, incomingRoundCount: 5, busy: false };

  it('renderDialog_dlg1_showsDiscardWarningAndBothTableSummaries', () => {
    const dialog = open(props);
    expect(dialog.textContent).toContain('画面上の修正（名前変更・OPEN・休憩者割当・欠席者の記録）は破棄されて上書きされます');
    expect(dialog.textContent).toContain('3ラウンド（最終更新 19:12）');
    expect(dialog.textContent).toContain('5ラウンド');
  });

  it('renderDialog_dlg1_cancelIsDefaultFocusAndOverwriteIsDangerStyle', () => {
    const dialog = open(props);
    expect(document.activeElement).toBe(action(dialog, 'dialog-cancel'));
    expect(buttonTexts(dialog)).toEqual(['キャンセル', '上書きする']);
    expect(action(dialog, 'dialog-confirm').classList.contains('danger')).toBe(true);
    expect(getComputedStyle(action(dialog, 'dialog-confirm')).backgroundColor).toBe('rgb(185, 28, 28)');
  });

  it('renderDialog_dlg1WithoutUpdateTime_omitsTimeText', () => {
    const dialog = open({ ...props, existing: { roundCount: 2, updatedAt: null } });
    expect(dialog.textContent).toContain('2ラウンド');
    expect(dialog.textContent).not.toContain('最終更新');
  });

  it('renderDialog_dlg1Busy_disablesConfirm', () => {
    expect(action(open({ ...props, busy: true }), 'dialog-confirm').disabled).toBe(true);
  });
});

describe('renderDialog: DLG-2・DLG-3・DLG-8 確認', () => {
  it('renderDialog_dlg2_showsTargetRoundMessage', () => {
    const dialog = open({ kind: 'DLG-2', target: 7, busy: false });
    expect(dialog.textContent).toContain('現在ラウンドをR7に切り替えます。全員の画面が変わります');
    expect(dialog.textContent).not.toContain('今ここ');
    expect(buttonTexts(dialog)).toEqual(['キャンセル', '切り替える']);
    expect(document.activeElement).toBe(action(dialog, 'dialog-cancel'));
  });

  it('renderDialog_dlg2ToNotStarted_namesNotStarted', () => {
    expect(open({ kind: 'DLG-2', target: 0, busy: false }).textContent).toContain('現在ラウンドを未開始に切り替えます');
  });

  it('renderDialog_dlg3_showsEventNameMessage', () => {
    const dialog = open({ kind: 'DLG-3', eventName: '2026秋 交流戦', busy: false });
    expect(dialog.textContent).toContain('参加者の画面が『2026秋 交流戦』に切り替わります');
    expect(buttonTexts(dialog)).toEqual(['キャンセル', '切り替える']);
  });

  it('renderDialog_dlg3EventNameWithMarkup_isText', () => {
    const dialog = open({ kind: 'DLG-3', eventName: '&lt;u&gt;x', busy: false });
    expect(dialog.querySelector('u')).toBeNull();
  });

  it('renderDialog_dlg8_hasStayAsDefaultFocusAndDiscardDanger', () => {
    const dialog = open({ kind: 'DLG-8' });
    expect(buttonTexts(dialog)).toEqual(['とどまる', '破棄して移動']);
    expect(document.activeElement).toBe(action(dialog, 'dialog-cancel'));
    expect(action(dialog, 'dialog-confirm').classList.contains('danger')).toBe(true);
  });
});

describe('renderDialog: DLG-4 名前操作メニュー', () => {
  it('renderDialog_dlg4_offersRenameOpenAndClose', () => {
    const dialog = open({ kind: 'DLG-4', slotLabel: 'R2 コートA ペア1', currentName: '山田', busy: false });
    expect(pick(dialog, '#dialog-title').textContent).toBe('R2 コートA ペア1');
    expect(dialog.textContent).toContain('山田');
    expect(buttonTexts(dialog)).toEqual(['名前を変更', '消してOPENにする', '閉じる']);
    expect(action(dialog, 'slot-rename')).toBeTruthy();
    expect(action(dialog, 'slot-open')).toBeTruthy();
    expect(action(dialog, 'dialog-cancel').textContent).toBe('閉じる');
  });

  it('renderDialog_dlg4_openButtonIsDescribedByNoteOutsideTheButtonGroup', () => {
    const dialog = open({ kind: 'DLG-4', slotLabel: 'R2 コートA ペア1', currentName: '山田', busy: false });
    const note = pick(dialog, '#dlg4-open-note');
    expect(note.textContent).toBe('以降のラウンドの同じ名前も OPEN になります');
    expect(note.closest('.dialog-actions')).toBeNull();
    expect(action(dialog, 'slot-open').getAttribute('aria-describedby')).toBe('dlg4-open-note');
    expect(action(dialog, 'slot-rename').hasAttribute('aria-describedby')).toBe(false);
    expect(action(dialog, 'dialog-cancel').hasAttribute('aria-describedby')).toBe(false);
  });

  it('renderDialog_dlg4Busy_disablesOperations', () => {
    const dialog = open({ kind: 'DLG-4', slotLabel: 'R1', currentName: '山田', busy: true });
    expect(action(dialog, 'slot-rename').disabled).toBe(true);
    expect(action(dialog, 'slot-open').disabled).toBe(true);
  });
});

describe('renderDialog: DLG-5 名前変更入力', () => {
  const props: Extract<DialogProps, { kind: 'DLG-5' }> = {
    kind: 'DLG-5',
    currentName: '山田',
    draft: '山田',
    rosterNames: ['山田', '佐藤', '鈴木'],
    warning: null,
    error: null,
    busy: false,
  };

  it('renderDialog_dlg5_hasLabelledInputWithDraftAndRosterCandidates', () => {
    const dialog = open(props);
    const input = pick<HTMLInputElement>(dialog, `#${DIALOG_INPUT_ID}`);
    expect(input.value).toBe('山田');
    expect(input.labels?.[0]?.textContent).toBe('新しい名前');
    expect(dialog.textContent).toContain('現在の名前: 山田');
    expect([...dialog.querySelectorAll('[data-action="pick-candidate"]')].map((button) => button.textContent)).toEqual(['山田', '佐藤', '鈴木']);
    expect(dialog.querySelector('form[data-form="dialog-input"]')).not.toBeNull();
  });

  it('renderDialog_dlg5_inputIsInitialFocusAndSaveIsSubmitButton', () => {
    const dialog = open(props);
    expect(document.activeElement).toBe(pick(dialog, `#${DIALOG_INPUT_ID}`));
    expect(action(dialog, 'dialog-confirm').type).toBe('submit');
    expect(buttonTexts(dialog)).toEqual(['キャンセル', '保存']);
  });

  it('renderDialog_dlg5_alwaysHasWarningAndErrorRegionsForInPlaceUpdates', () => {
    const dialog = open(props);
    expect(pick(dialog, `#${DIALOG_WARNING_ID}`).textContent).toBe('');
    expect(pick(dialog, `#${DIALOG_ERROR_ID}`).textContent).toBe('');
    expect(pick(dialog, `#${DIALOG_ERROR_ID}`).getAttribute('role')).toBe('alert');
  });

  it('renderDialog_dlg5WithWarningAndError_showsThem', () => {
    const dialog = open({ ...props, warning: '名簿にない名前です', error: '20文字以内で入力してください' });
    expect(pick(dialog, `#${DIALOG_WARNING_ID}`).textContent).toBe('名簿にない名前です');
    expect(pick(dialog, `#${DIALOG_ERROR_ID}`).textContent).toBe('20文字以内で入力してください');
    expect(pick(dialog, `#${DIALOG_INPUT_ID}`).getAttribute('aria-invalid')).toBe('true');
  });

  it('renderDialog_dlg5EmptyRoster_hasNoCandidateButtons', () => {
    expect(open({ ...props, rosterNames: [] }).querySelectorAll('[data-action="pick-candidate"]')).toHaveLength(0);
  });

  it('renderDialog_dlg5CandidateButtons_haveAtLeast48pxHeightAndCarryName', () => {
    const button = pick(open(props), '[data-action="pick-candidate"]');
    expect(sizeOf(button).height).toBeGreaterThanOrEqual(48);
    expect(button.dataset['name']).toBe('山田');
  });
});

describe('renderDialog: DLG-6 休憩者割当', () => {
  const props: Extract<DialogProps, { kind: 'DLG-6' }> = { kind: 'DLG-6', slotLabel: 'R2 コートB ペア2', candidates: ['中村', '小林'], selected: null, busy: false };

  it('renderDialog_dlg6_listsRestPlayersAndDisablesAssignUntilSelected', () => {
    const dialog = open(props);
    expect([...dialog.querySelectorAll('[data-action="select-rest"]')].map((button) => button.textContent)).toEqual(['中村', '小林']);
    expect(buttonTexts(dialog)).toEqual(['キャンセル', '割り当てる']);
    expect(action(dialog, 'dialog-confirm').disabled).toBe(true);
  });

  it('renderDialog_dlg6Selected_marksPressedAndEnablesAssign', () => {
    const dialog = open({ ...props, selected: '小林' });
    const pressed = [...dialog.querySelectorAll('[data-action="select-rest"]')].filter((button) => button.getAttribute('aria-pressed') === 'true');
    expect(pressed.map((button) => button.textContent)).toEqual(['小林']);
    expect(action(dialog, 'dialog-confirm').disabled).toBe(false);
  });

  it('renderDialog_dlg6NoCandidates_showsNoRestPlayerMessageAndKeepsAssignDisabled', () => {
    const dialog = open({ ...props, candidates: [] });
    expect(dialog.textContent).toContain('割り当て可能な休憩者がいません');
    expect(dialog.querySelectorAll('[data-action="select-rest"]')).toHaveLength(0);
    expect(action(dialog, 'dialog-confirm').disabled).toBe(true);
  });

  it('renderDialog_dlg6Busy_disablesAssignEvenIfSelected', () => {
    expect(action(open({ ...props, selected: '中村', busy: true }), 'dialog-confirm').disabled).toBe(true);
  });
});

describe('renderDialog: DLG-7 新規イベント名入力', () => {
  it('renderDialog_dlg7_hasLabelledEventNameInputAndCreateButton', () => {
    const dialog = open({ kind: 'DLG-7', draft: '', error: null, busy: false });
    expect(pick<HTMLInputElement>(dialog, `#${DIALOG_INPUT_ID}`).labels?.[0]?.textContent).toBe('イベント名');
    expect(buttonTexts(dialog)).toEqual(['キャンセル', '作成']);
    expect(action(dialog, 'dialog-confirm').type).toBe('submit');
    expect(dialog.querySelector(`#${DIALOG_WARNING_ID}`)).toBeNull();
  });

  it('renderDialog_dlg7WithError_showsErrorBelowInput', () => {
    const dialog = open({ kind: 'DLG-7', draft: '', error: '入力してください', busy: false });
    expect(pick(dialog, `#${DIALOG_ERROR_ID}`).textContent).toBe('入力してください');
  });

  it('renderDialog_dlg7DraftWithMarkup_staysInInputValue', () => {
    const dialog = open({ kind: 'DLG-7', draft: '"><img src=x onerror=alert(1)>', error: null, busy: false });
    expect(dialog.querySelector('img')).toBeNull();
    expect(pick<HTMLInputElement>(dialog, `#${DIALOG_INPUT_ID}`).value).toContain('<img');
  });
});

describe('renderDialog: 360px幅', () => {
  it('renderDialog_dlg5At360px_fitsInViewportWidth', () => {
    const dialog = open(
      { kind: 'DLG-5', currentName: '山田', draft: '山田', rosterNames: ['山田', '佐藤', '鈴木', '高橋'], warning: null, error: null, busy: false },
      360,
    );
    expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
  });
});
﻿
describe('renderDialog: DLG-9 どこまで変更しますか', () => {
  const props: Extract<DialogProps, { kind: 'DLG-9' }> = {
    kind: 'DLG-9',
    slotLabel: 'R3 コートB ペア2',
    originalName: '山田',
    newName: '佐々木',
    originRound: 3,
    fromRoundCount: 4,
    allCount: 9,
    busy: false,
  };
  const choiceButtons = (dialog: HTMLElement): HTMLButtonElement[] => [...dialog.querySelectorAll<HTMLButtonElement>('[data-action="rename-scope"]')];

  it('renderDialog_dlg9_showsTitleNamesAndSlotLabel', () => {
    const dialog = open(props);
    expect(pick(dialog, '#dialog-title').textContent).toBe('どこまで変更しますか');
    expect(pick(dialog, 'p.selected-name').textContent).toBe('山田 → 佐々木');
    expect(dialog.textContent).toContain('R3 コートB ペア2。同じ名前の枠がほかにもあります');
  });

  it('renderDialog_dlg9_offersThreeScopesWithCountsInOrder', () => {
    const dialog = open(props);
    expect(choiceButtons(dialog).map((button) => [button.dataset['scope'], button.textContent])).toEqual([
      ['SLOT', 'この枠だけ'],
      ['FROM_ROUND', 'このラウンド以降の山田（4件）'],
      ['ALL', 'すべてのラウンドの山田（9件）'],
    ]);
  });

  it('renderDialog_dlg9_eachChoiceIsDescribedByItsOwnNoteLine', () => {
    const dialog = open(props);
    const notes = choiceButtons(dialog).map((button) => {
      const note = pick(dialog, `#${button.getAttribute('aria-describedby')}`);
      expect(note.closest('.dialog-actions')).toBeNull();
      return note.textContent;
    });
    expect(notes).toEqual([
      'ほかの山田の枠・名簿・欠席の記録は変わりません',
      '山田はR3から欠席になります',
      '山田は名簿から外れます',
    ]);
    expect(new Set(choiceButtons(dialog).map((button) => button.getAttribute('aria-describedby'))).size).toBe(3);
  });

  it('renderDialog_dlg9_cancelIsTheOnlyActionAndDefaultFocus', () => {
    const dialog = open(props);
    expect(buttonTexts(dialog)).toEqual(['キャンセル']);
    expect(action(dialog, 'dialog-cancel').hasAttribute('autofocus')).toBe(true);
    expect(document.activeElement).toBe(action(dialog, 'dialog-cancel'));
    expect(dialog.querySelector('[data-action="dialog-confirm"]')).toBeNull();
  });

  it('renderDialog_dlg9_choiceButtonsAreFullWidthAndAtLeast56pxHigh', () => {
    const dialog = open(props, 360);
    const list = pick(dialog, '.choice-list');
    for (const button of choiceButtons(dialog)) {
      expect(sizeOf(button).height).toBeGreaterThanOrEqual(56);
      expect(sizeOf(button).width).toBeGreaterThanOrEqual(sizeOf(list).width - 1);
    }
    expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
  });

  it('renderDialog_dlg9Busy_disablesEveryChoiceButKeepsCancelEnabled', () => {
    const dialog = open({ ...props, busy: true });
    expect(choiceButtons(dialog).every((button) => button.disabled)).toBe(true);
    expect(action(dialog, 'dialog-cancel').disabled).toBe(false);
  });

  it('renderDialog_dlg9NamesWithMarkup_areTextNotElements', () => {
    const dialog = open({ ...props, originalName: '<img src=x onerror=alert(1)>', newName: '<b>太</b>' });
    expect(dialog.querySelector('img')).toBeNull();
    expect(dialog.querySelector('b')).toBeNull();
    expect(pick(dialog, 'p.selected-name').textContent).toBe('<img src=x onerror=alert(1)> → <b>太</b>');
    expect(choiceButtons(dialog)[1]?.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('renderDialog_dlg9_isAModalDialogLabelledByTitle', () => {
    const dialog = open(props);
    expect(dialog.matches(':modal')).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe('dialog-title');
  });
});
