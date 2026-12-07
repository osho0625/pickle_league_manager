import { afterEach, describe, expect, it } from 'vitest';
import { MODE_NOTE_TEXT, renderModeSelect, SAVING_TEXT, SELECTED_BADGE_TEXT, type ModeSelectProps } from '@/presentation/admin/render-mode-select';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

function draw(overrides: Partial<ModeSelectProps> = {}, width?: number): HTMLElement {
  const root = mountAdminRoot(width);
  root.append(renderModeSelect({ current: 'unselected', saving: false, errorMessage: null, ...overrides }));
  return root;
}

const buttonOf = (root: HTMLElement, mode: string): HTMLButtonElement => pick<HTMLButtonElement>(root, `button[data-mode="${mode}"]`);

describe('renderModeSelect', () => {
  it('renderModeSelect_initial_hasHeadingTwoModeButtonsAndNote', () => {
    const root = draw();
    expect(pick(root, 'h1').textContent).toBe('モードを選んでください');
    expect(buttonOf(root, 'practice').textContent).toBe('練習');
    expect(buttonOf(root, 'match').textContent).toBe('交流戦');
    expect(root.querySelectorAll('button[data-action="select-mode"]')).toHaveLength(2);
    expect(root.textContent).toContain(MODE_NOTE_TEXT);
  });

  it.each([
    ['practice', 'match'],
    ['match', 'practice'],
  ] as const)('renderModeSelect_current%s_marksOnlyThatButtonSelectedWithBadgeText', (current, other) => {
    const root = draw({ current });
    expect(buttonOf(root, current).getAttribute('aria-pressed')).toBe('true');
    expect(buttonOf(root, current).textContent).toContain(SELECTED_BADGE_TEXT);
    expect(buttonOf(root, other).getAttribute('aria-pressed')).toBe('false');
    expect(buttonOf(root, other).textContent).not.toContain(SELECTED_BADGE_TEXT);
  });

  it('renderModeSelect_unselected_showsNoBadge', () => {
    const root = draw({ current: 'unselected' });
    expect(root.textContent).not.toContain(SELECTED_BADGE_TEXT);
  });

  it('renderModeSelect_saving_disablesBothButtonsAndShowsSavingText', () => {
    const root = draw({ saving: true });
    for (const mode of ['practice', 'match']) {
      expect(buttonOf(root, mode).disabled).toBe(true);
      expect(buttonOf(root, mode).textContent).toContain(SAVING_TEXT);
    }
  });

  it('renderModeSelect_notSaving_enablesBothButtons', () => {
    const root = draw();
    expect(buttonOf(root, 'practice').disabled).toBe(false);
    expect(buttonOf(root, 'match').disabled).toBe(false);
  });

  it('renderModeSelect_withoutError_hidesAlertArea', () => {
    expect(pick(draw(), '[role="alert"]').hidden).toBe(true);
  });

  it('renderModeSelect_withError_showsMessageAsAlert', () => {
    const alert = pick(draw({ errorMessage: '切り替えできませんでした' }), '[role="alert"]');
    expect(alert.hidden).toBe(false);
    expect(alert.textContent).toBe('切り替えできませんでした');
  });

  it('renderModeSelect_errorMessage_isNotInterpretedAsHtml', () => {
    const root = draw({ errorMessage: '<img src=x onerror="window.__modePwned = true">' });
    expect(root.querySelector('img')).toBeNull();
  });

  it('renderModeSelect_at320px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ current: 'match' }, 320))).toBe(true);
  });

  it('renderModeSelect_buttons_haveAtLeast48pxTapHeight', () => {
    const root = draw({ current: 'practice' });
    for (const mode of ['practice', 'match']) {
      expect(sizeOf(buttonOf(root, mode)).height).toBeGreaterThanOrEqual(48);
    }
  });
});
