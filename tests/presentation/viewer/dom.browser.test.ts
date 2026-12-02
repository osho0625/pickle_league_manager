import { describe, expect, it } from 'vitest';
import { h } from '@/presentation/viewer/dom';

describe('h: テキストの安全な扱い', () => {
  it('h_withScriptTagText_treatsItAsPlainText', () => {
    const element = h('p', { text: '<script>window.__pwned = true</script>' });
    expect(element.textContent).toBe('<script>window.__pwned = true</script>');
    expect(element.children).toHaveLength(0);
    expect(element.innerHTML).toBe('&lt;script&gt;window.__pwned = true&lt;/script&gt;');
  });

  it('h_withImgOnerrorText_doesNotCreateElementNorRunHandler', async () => {
    const holder = h('div', {}, [h('span', { text: '<img src=x onerror="window.__pwned = true">' })]);
    document.body.append(holder);
    await new Promise((resolve) => setTimeout(resolve, 50));
    holder.remove();
    expect(holder.querySelector('img')).toBeNull();
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined();
  });

  it('h_withEmptyText_createsEmptyElement', () => {
    expect(h('p', { text: '' }).textContent).toBe('');
  });
});

describe('h: 要素の組み立て', () => {
  it('h_withTagOnly_createsDetachedElementOfThatTag', () => {
    const element = h('section');
    expect(element.tagName).toBe('SECTION');
    expect(element.isConnected).toBe(false);
  });

  it('h_withClassAndAttrs_setsThem', () => {
    const element = h('a', { class: 'card now', attrs: { href: '#/all', 'aria-label': '全コート' } });
    expect(element.className).toBe('card now');
    expect(element.getAttribute('href')).toBe('#/all');
    expect(element.getAttribute('aria-label')).toBe('全コート');
  });

  it('h_withChildren_appendsInOrder', () => {
    const element = h('ul', {}, [h('li', { text: '一' }), h('li', { text: '二' }), h('li', { text: '三' })]);
    expect([...element.children].map((child) => child.textContent)).toEqual(['一', '二', '三']);
  });

  it('h_withTextAndChildren_keepsTextBeforeChildren', () => {
    const element = h('p', { text: '前' }, [h('b', { text: '後' })]);
    expect(element.textContent).toBe('前後');
    expect(element.firstChild?.nodeType).toBe(Node.TEXT_NODE);
  });

  it('h_withOnListener_registersListenerWithoutAttribute', () => {
    let clicks = 0;
    const element = h('button', {
      text: '押す',
      on: {
        click: () => {
          clicks += 1;
        },
      },
    });
    element.click();
    element.click();
    expect(clicks).toBe(2);
    expect(element.hasAttribute('onclick')).toBe(false);
  });
});

describe('h: 危険な属性の拒否', () => {
  it.each(['onclick', 'onerror', 'ONCLICK', 'onload', 'onmouseover'])('h_withEventAttribute_%s_throws', (name) => {
    expect(() => h('button', { attrs: { [name]: 'window.__pwned = true' } })).toThrow(/イベント属性/);
  });

  it.each([
    ['javascript:alert(1)'],
    ['JavaScript:alert(1)'],
    ['  javascript:alert(1)'],
    ['java\tscript:alert(1)'],
    ['\njavascript:alert(1)'],
  ])('h_withJavascriptHref_%j_throws', (href) => {
    expect(() => h('a', { attrs: { href } })).toThrow(/javascript:/);
  });

  it.each([['https://example.com/pickle'], ['#/all'], ['/pickle_league_manager/'], ['mailto:a@example.com']])(
    'h_withSafeHref_%s_isAccepted',
    (href) => {
      expect(h('a', { attrs: { href } }).getAttribute('href')).toBe(href);
    },
  );

  it('h_withOnPrefixedButNotEventAttribute_throwsAsWell', () => {
    // `on` で始まる名前は、イベント属性か判定せずに拒否する（安全側。意図した属性は data-* や aria-* を使う）
    expect(() => h('div', { attrs: { 'one-off': 'x' } })).toThrow(/イベント属性/);
  });
});
