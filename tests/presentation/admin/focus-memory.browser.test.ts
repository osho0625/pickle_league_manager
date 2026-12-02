import { afterEach, describe, expect, it } from 'vitest';
import { captureFocus, findByFocusKey, focusKeyOf, restoreFocus } from '@/presentation/admin/focus-memory';
import { cleanupAdminDom, mountAdminRoot } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

function addButton(root: HTMLElement, dataset: Readonly<Record<string, string>>, id = ''): HTMLButtonElement {
  const button = document.createElement('button');
  for (const [key, value] of Object.entries(dataset)) {
    button.dataset[key] = value;
  }
  if (id !== '') {
    button.id = id;
  }
  root.append(button);
  return button;
}

describe('focusKeyOf', () => {
  it('focusKeyOf_elementWithId_returnsIdSelector', () => {
    const element = document.createElement('input');
    element.id = 'pin-input';
    expect(focusKeyOf(element)).toBe('#pin-input');
  });

  it('focusKeyOf_idStartingWithDigit_isEscapedSoItStillMatches', () => {
    const root = mountAdminRoot();
    const button = addButton(root, {}, '1st');
    expect(findByFocusKey(root, focusKeyOf(button))).toBe(button);
  });

  it('focusKeyOf_actionWithDataAttributes_includesThemInOrder', () => {
    const element = document.createElement('button');
    element.dataset['action'] = 'slot-menu';
    element.dataset['round'] = '2';
    element.dataset['court'] = 'B';
    element.dataset['position'] = '1';
    expect(focusKeyOf(element)).toBe('[data-action="slot-menu"][data-round="2"][data-court="B"][data-position="1"]');
  });

  it('focusKeyOf_eventIdAndName_useKebabCaseAttributeNames', () => {
    const element = document.createElement('button');
    element.dataset['action'] = 'make-current';
    element.dataset['eventId'] = 'abc';
    element.dataset['name'] = '山田';
    expect(focusKeyOf(element)).toBe('[data-action="make-current"][data-event-id="abc"][data-name="山田"]');
  });

  it('focusKeyOf_valueWithQuoteAndBackslash_isEscapedSoSelectorStaysValid', () => {
    const root = mountAdminRoot();
    const button = addButton(root, { action: 'pick-candidate', name: 'a"b\\c' });
    expect(findByFocusKey(root, focusKeyOf(button))).toBe(button);
  });

  it('focusKeyOf_nullPlainElementOrNonHtml_returnsEmpty', () => {
    expect(focusKeyOf(null)).toBe('');
    expect(focusKeyOf(document.createElement('div'))).toBe('');
    expect(focusKeyOf(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))).toBe('');
  });
});

describe('findByFocusKey', () => {
  it('findByFocusKey_emptyKey_returnsNull', () => {
    expect(findByFocusKey(document.body, '')).toBeNull();
  });

  it('findByFocusKey_noMatch_returnsNull', () => {
    expect(findByFocusKey(mountAdminRoot(), '[data-action="none"]')).toBeNull();
  });

  it('findByFocusKey_sameActionDifferentRound_findsTheRightOne', () => {
    const root = mountAdminRoot();
    addButton(root, { action: 'jump-round', round: '1' });
    const second = addButton(root, { action: 'jump-round', round: '2' });
    expect(findByFocusKey(root, '[data-action="jump-round"][data-round="2"]')).toBe(second);
  });
});

describe('captureFocus・restoreFocus', () => {
  it('captureFocus_noFocusInsideRoot_returnsEmptyMemory', () => {
    expect(captureFocus(mountAdminRoot())).toEqual({ key: '', selection: null });
  });

  it('captureFocus_focusOutsideRoot_isIgnored', () => {
    const root = mountAdminRoot();
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    expect(captureFocus(root).key).toBe('');
  });

  it('captureFocus_textInput_keepsKeyAndSelection', () => {
    const root = mountAdminRoot();
    const input = document.createElement('input');
    input.id = 'field';
    input.value = 'こんにちは';
    root.append(input);
    input.focus();
    input.setSelectionRange(1, 3);
    expect(captureFocus(root)).toEqual({ key: '#field', selection: [1, 3] });
  });

  it('restoreFocus_sameElementReplaced_focusesNewOneAndRestoresSelection', () => {
    const root = mountAdminRoot();
    const makeInput = (): HTMLInputElement => {
      const input = document.createElement('input');
      input.id = 'field';
      input.value = 'こんにちは';
      return input;
    };
    const first = makeInput();
    root.append(first);
    first.focus();
    first.setSelectionRange(2, 4);
    const memory = captureFocus(root);
    const second = makeInput();
    root.replaceChildren(second);
    restoreFocus(root, memory, null, false);
    expect(document.activeElement).toBe(second);
    expect([second.selectionStart, second.selectionEnd]).toEqual([2, 4]);
  });

  it('restoreFocus_elementGone_andNoDialog_focusesReturnTarget', () => {
    const root = mountAdminRoot();
    const opener = addButton(root, { action: 'new-event' });
    restoreFocus(root, { key: '#gone', selection: null }, focusKeyOf(opener), false);
    expect(document.activeElement).toBe(opener);
  });

  it('restoreFocus_elementGone_butDialogOpen_doesNotMoveFocusToReturnTarget', () => {
    const root = mountAdminRoot();
    const opener = addButton(root, { action: 'new-event' });
    restoreFocus(root, { key: '#gone', selection: null }, focusKeyOf(opener), true);
    expect(document.activeElement).not.toBe(opener);
  });

  it('restoreFocus_timeInputThatCannotSelect_doesNotThrow', () => {
    const root = mountAdminRoot();
    const input = document.createElement('input');
    input.type = 'time';
    input.id = 'time';
    root.append(input);
    expect(() => restoreFocus(root, { key: '#time', selection: [0, 1] }, null, false)).not.toThrow();
    expect(document.activeElement).toBe(input);
  });

  it('restoreFocus_nothingToRestore_leavesFocusAlone', () => {
    const root = mountAdminRoot();
    const other = addButton(root, {}, 'other');
    other.focus();
    restoreFocus(root, { key: '', selection: null }, null, false);
    expect(document.activeElement).toBe(other);
  });
});
