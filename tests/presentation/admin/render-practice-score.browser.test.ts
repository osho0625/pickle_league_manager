import { describe, expect, it } from 'vitest';
import { renderScoreControl } from '@/presentation/admin/render-practice-score';

const base = { round: 2, court: 1, side: 'A' as const, label: '山口・田中', value: 11 as number | null };

describe('renderScoreControl', () => {
  it('renderScoreControl_hasFourButtonsInOrderAndOutputInMiddle', () => {
    const element = renderScoreControl(base);
    expect([...element.children].map((child) => child.tagName)).toEqual(['BUTTON', 'BUTTON', 'OUTPUT', 'BUTTON', 'BUTTON']);
    expect([...element.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['−5', '−1', '＋1', '＋5']);
  });

  it('renderScoreControl_hasNoTextInputs', () => {
    const element = renderScoreControl(base);
    expect(element.querySelector('input, textarea, select')).toBeNull();
  });

  it('renderScoreControl_showsValueInOutput', () => {
    expect(renderScoreControl(base).querySelector('output')?.textContent).toBe('11');
    expect(renderScoreControl({ ...base, value: 0 }).querySelector('output')?.textContent).toBe('0');
  });

  it('renderScoreControl_withNull_showsDash', () => {
    expect(renderScoreControl({ ...base, value: null }).querySelector('output')?.textContent).toBe('—');
  });

  it('renderScoreControl_buttonsCarryDataAttributes', () => {
    const buttons = [...renderScoreControl({ ...base, round: 3, court: 2, side: 'B' }).querySelectorAll('button')];
    expect(buttons.map((b) => b.dataset['delta'])).toEqual(['-5', '-1', '1', '5']);
    for (const button of buttons) {
      expect(button.dataset['action']).toBe('practice-score');
      expect(button.dataset['round']).toBe('3');
      expect(button.dataset['court']).toBe('2');
      expect(button.dataset['side']).toBe('B');
      expect(button.type).toBe('button');
    }
  });

  it('renderScoreControl_hasGroupRoleAndLabels', () => {
    const element = renderScoreControl(base);
    expect(element.getAttribute('role')).toBe('group');
    expect(element.getAttribute('aria-label')).toBe('山口・田中の点数');
    expect(element.querySelector('button')?.getAttribute('aria-label')).toBe('山口・田中の点数を5減らす');
  });

  it('renderScoreControl_hasStableUniqueIdsFromArguments', () => {
    const element = renderScoreControl(base);
    const ids = [...element.querySelectorAll('[id]')].map((node) => node.id);
    expect(ids).toEqual([
      'practice-score-r2-c1-A-m5',
      'practice-score-r2-c1-A-m1',
      'practice-score-r2-c1-A-value',
      'practice-score-r2-c1-A-p1',
      'practice-score-r2-c1-A-p5',
    ]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(renderScoreControl({ ...base, side: 'B' }).querySelector('output')?.id).toBe('practice-score-r2-c1-B-value');
  });

  it('renderScoreControl_doesNotDisableButtonsAtEnds', () => {
    for (const value of [0, 99]) {
      const buttons = [...renderScoreControl({ ...base, value }).querySelectorAll('button')];
      expect(buttons.every((b) => !b.disabled)).toBe(true);
    }
  });

  it('renderScoreControl_treatsLabelAsPlainText', () => {
    const element = renderScoreControl({ ...base, label: '<img src=x onerror=alert(1)>' });
    expect(element.querySelector('img')).toBeNull();
    expect(element.getAttribute('aria-label')).toBe('<img src=x onerror=alert(1)>の点数');
  });
});