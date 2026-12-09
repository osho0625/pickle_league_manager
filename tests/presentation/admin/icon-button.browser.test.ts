import { afterEach, describe, expect, it } from 'vitest';
import iconButtonSource from '@/presentation/admin/icon-button.ts?raw';
import { renderIconButton, type IconKind } from '@/presentation/admin/icon-button';
import { cleanupAdminDom, mountAdminRoot, sizeOf } from '../../support/admin-browser-dom';

const KINDS: readonly IconKind[] = ['gear', 'pencil', 'trash', 'logout'];

function build(icon: IconKind, extra: { expanded?: boolean; haspopup?: 'dialog' } = {}): HTMLElement {
  return renderIconButton({ icon, label: `${icon}の操作`, id: `btn-${icon}`, action: 'test-action', data: { 'data-member': '7' }, ...extra });
}

describe('renderIconButton', () => {
  afterEach(() => {
    cleanupAdminDom();
  });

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

  it('renderIconButton_logout_is48by48WithAriaHiddenSvgAndNoVisibleText_AC047', () => {
    const root = mountAdminRoot();
    const button = build('logout');
    root.append(button);
    expect(sizeOf(button)).toEqual({ width: 48, height: 48 });
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(button.textContent).toBe('');
  });

  it('renderIconButton_logout_drawsDoorAndArrow', () => {
    const shapes = Array.from(build('logout').querySelectorAll('svg > *'));
    expect(shapes.map((s) => s.tagName.toLowerCase())).toEqual(['path', 'path', 'line']);
    expect(shapes[0]?.getAttribute('d')).toBe('M9 4H5v16h4');
    expect(shapes[1]?.getAttribute('d')).toBe('M16 8l4 4-4 4');
  });

  it('renderIconButton_haspopupDialog_setsAriaHaspopupDialog', () => {
    expect(build('gear', { haspopup: 'dialog' }).getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('renderIconButton_haspopupOmitted_hasNoAriaHaspopup', () => {
    for (const icon of KINDS) {
      expect(build(icon).hasAttribute('aria-haspopup')).toBe(false);
    }
  });

  it.each([true, false])('renderIconButton_haspopupWithExpanded_%s_keepsBothAttributes', (expanded) => {
    const button = build('pencil', { haspopup: 'dialog', expanded });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.getAttribute('aria-expanded')).toBe(String(expanded));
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
