import { describe, expect, it } from 'vitest';
import iconButtonSource from '@/presentation/admin/icon-button.ts?raw';
import { renderIconButton, type IconKind } from '@/presentation/admin/icon-button';

const KINDS: readonly IconKind[] = ['gear', 'pencil', 'trash'];

function build(icon: IconKind, extra: { expanded?: boolean } = {}): HTMLElement {
  return renderIconButton({ icon, label: `${icon}の操作`, id: `btn-${icon}`, action: 'test-action', data: { 'data-member': '7' }, ...extra });
}

describe('renderIconButton', () => {
  it.each(KINDS)('renderIconButton_%s_hasAriaLabelAndNoVisibleText', (icon) => {
    const button = build(icon);
    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-label')).toBe(`${icon}の操作`);
    expect(button.textContent).toBe('');
    expect(button.classList.contains('icon-btn')).toBe(true);
  });

  it.each(KINDS)('renderIconButton_%s_hasAriaHiddenSvgWithDrawing', (icon) => {
    const svg = build(icon).querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg?.getAttribute('fill')).toBe('none');
    expect(svg?.getAttribute('stroke')).toBe('currentColor');
    expect(svg?.getAttribute('stroke-width')).toBe('2');
    expect(svg?.children.length).toBeGreaterThan(0);
    for (const shape of Array.from(svg?.children ?? [])) {
      expect(shape.namespaceURI).toBe('http://www.w3.org/2000/svg');
    }
  });

  it('renderIconButton_passesIdActionAndDataAttributes', () => {
    const button = build('gear');
    expect(button.id).toBe('btn-gear');
    expect(button.getAttribute('data-action')).toBe('test-action');
    expect(button.getAttribute('data-member')).toBe('7');
  });

  it.each([true, false])('renderIconButton_expanded_%s_setsAriaExpanded', (expanded) => {
    expect(build('gear', { expanded }).getAttribute('aria-expanded')).toBe(String(expanded));
  });

  it('renderIconButton_expandedOmitted_hasNoAriaExpanded', () => {
    expect(build('pencil').hasAttribute('aria-expanded')).toBe(false);
  });

  it('renderIconButton_labelWithMarkup_isTextNotHtml', () => {
    const button = renderIconButton({ icon: 'trash', label: '<img src=x onerror=alert(1)>を削除', id: 'x', action: 'a', data: {} });
    expect(button.getAttribute('aria-label')).toBe('<img src=x onerror=alert(1)>を削除');
    expect(button.querySelector('img')).toBeNull();
  });

  it('renderIconButton_dataWithEventAttribute_isRejectedByH', () => {
    expect(() => renderIconButton({ icon: 'gear', label: 'x', id: 'x', action: 'a', data: { onclick: 'alert(1)' } })).toThrow();
  });

  it('renderIconButton_sourceDoesNotUseInnerHtml', () => {
    expect(iconButtonSource.includes('innerHTML')).toBe(false);
  });
});
