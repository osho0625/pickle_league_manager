import { describe, expect, it } from 'vitest';
import { ADMIN_TAB_ROUTES, parseAdminHash } from '@/presentation/admin/routing';

describe('parseAdminHash: 認証済み', () => {
  it.each([
    ['#/progress', 'progress'],
    ['#/edit', 'edit'],
    ['#/import', 'import'],
    ['#/settings', 'settings'],
    ['#/share', 'share'],
    ['#/events', 'events'],
  ] as const)('parseAdminHash_loggedIn_%s_returns_%s', (hash, expected) => {
    expect(parseAdminHash(hash, true)).toBe(expected);
  });

  it.each(['', '#', '#/', '#/unknown', '#/login', '#/EDIT', '#/edit/extra', '#/constructor', '#/__proto__'])(
    'parseAdminHash_loggedIn_unknownHash_%j_returnsProgress',
    (hash) => {
      expect(parseAdminHash(hash, true)).toBe('progress');
    },
  );
});

describe('parseAdminHash: 未認証', () => {
  it.each(['', '#/progress', '#/edit', '#/import', '#/settings', '#/share', '#/events', '#/login', '#/unknown'])(
    'parseAdminHash_notLoggedIn_%j_returnsLogin',
    (hash) => {
      expect(parseAdminHash(hash, false)).toBe('login');
    },
  );
});

describe('ADMIN_TAB_ROUTES', () => {
  it('ADMIN_TAB_ROUTES_listsFiveTabsInDisplayOrder', () => {
    expect([...ADMIN_TAB_ROUTES]).toEqual(['progress', 'edit', 'import', 'settings', 'share']);
  });
});
