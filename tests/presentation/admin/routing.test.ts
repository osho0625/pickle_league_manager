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
    ['#/practice', 'practice'],
    ['#/mode', 'mode'],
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

describe('parseAdminHash: 練習（ログイン必須。AC-035）', () => {
  it('parseAdminHash_practiceHashLoggedOut_returnsLogin', () => {
    expect(parseAdminHash('#/practice', false)).toBe('login');
  });
  it('parseAdminHash_practiceHashLoggedIn_returnsPractice', () => {
    expect(parseAdminHash('#/practice', true)).toBe('practice');
  });
  it.each(['#/practice/', '#/PRACTICE', '#/practice/extra', '#practice', '#/practices'])('parseAdminHash_similarHash_%j_isNotPractice', (hash) => {
    expect(parseAdminHash(hash, true)).toBe('progress');
    expect(parseAdminHash(hash, false)).toBe('login');
  });
});
describe('ADMIN_TAB_ROUTES', () => {
  it('ADMIN_TAB_ROUTES_listsFiveMatchTabsInDisplayOrder', () => {
    expect([...ADMIN_TAB_ROUTES]).toEqual(['progress', 'edit', 'import', 'settings', 'share']);
  });
});
describe('parseAdminHash: ログイン直後と復元（entry・mode）', () => {
  it.each(['', '#/unknown', '#/login'])('parseAdminHash_freshLogin_%j_alwaysReturnsMode_AC031', (hash) => {
    expect(parseAdminHash(hash, true, 'FreshLogin', 'match')).toBe('mode');
    expect(parseAdminHash(hash, true, 'FreshLogin', 'practice')).toBe('mode');
  });

  it.each([
    ['practice', 'practice'],
    ['match', 'progress'],
    ['unselected', 'mode'],
  ] as const)('parseAdminHash_restoredWithMode_%s_opensScreenOfPreviousMode_%s', (mode, expected) => {
    expect(parseAdminHash('', true, 'Restored', mode)).toBe(expected);
  });

  it('parseAdminHash_restoredWithExplicitHash_keepsRequestedScreen', () => {
    expect(parseAdminHash('#/edit', true, 'Restored', 'practice')).toBe('edit');
    expect(parseAdminHash('#/mode', true, 'Restored', 'match')).toBe('mode');
  });

  it('parseAdminHash_notLoggedIn_ignoresEntryAndMode', () => {
    expect(parseAdminHash('#/mode', false, 'FreshLogin', 'match')).toBe('login');
    expect(parseAdminHash('', false, 'Restored', 'practice')).toBe('login');
  });
});
