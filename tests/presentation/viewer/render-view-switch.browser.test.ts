import { afterEach, describe, expect, it } from 'vitest';
import { MATCH_VIEW_ITEMS, renderViewSwitch } from '@/presentation/viewer/render-view-switch';
import { cleanupDom, heightOf, mountRoot, must } from '../../support/browser-dom';

afterEach(cleanupDom);

function draw(current: 'home' | 'round', width = 360): HTMLElement {
  const root = mountRoot(width);
  root.append(renderViewSwitch(MATCH_VIEW_ITEMS, current));
  return root;
}

describe('renderViewSwitch', () => {
  it('renderViewSwitch_always_hasTwoLinksInOrderWithHrefAndLabel', () => {
    const nav = must(draw('home'), 'nav.view-switch');
    expect(nav.getAttribute('aria-label')).toBe('表示の切り替え');
    const links = [...nav.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/', '#/round']);
    expect(links.map((a) => a.textContent)).toEqual(['自分の試合', 'ドロー表']);
    expect(nav.children).toHaveLength(2);
  });

  it.each([
    ['home', '自分の試合'],
    ['round', 'ドロー表'],
  ] as const)('renderViewSwitch_whenCurrentIs%s_marksOnlyThatItem', (current, label) => {
    const root = draw(current);
    const marked = [...root.querySelectorAll('[aria-current]')];
    expect(marked.map((a) => a.textContent)).toEqual([label]);
    expect(marked[0]?.getAttribute('aria-current')).toBe('page');
  });

  it('renderViewSwitch_withMarkupLabel_rendersAsText', () => {
    const root = mountRoot(360);
    root.append(renderViewSwitch([{ route: 'home', hash: '#/', label: '<img src=x>' }], 'home'));
    expect(root.querySelector('img')).toBeNull();
    expect(must(root, 'a').textContent).toBe('<img src=x>');
  });

  it.each([320, 360])('renderViewSwitch_at%dpx_isOneRowWithItemsAtLeast48pxHighAnd8pxApart', (width) => {
    const links = [...draw('round', width).querySelectorAll('a')];
    expect(links[0]?.getBoundingClientRect().top).toBeCloseTo(links[1]?.getBoundingClientRect().top ?? -1, 0);
    for (const link of links) {
      expect(heightOf(link)).toBeGreaterThanOrEqual(48);
    }
    const gap = (links[1]?.getBoundingClientRect().left ?? 0) - (links[0]?.getBoundingClientRect().right ?? 0);
    expect(gap).toBeGreaterThanOrEqual(8);
  });
});