import { describe, expect, it } from 'vitest';
import type { DisplayMode } from '@/domain/team/display-mode';
import { ADMIN_TAB_ROUTES, hashOfRoute, isKnownAdminHash, parseAdminHash, type AdminRoute, type MatchScreenRoute } from '@/presentation/admin/routing';

const TAB_HASHES = ['#/progress', '#/edit', '#/import', '#/settings', '#/share'] as const;
const UNKNOWN_HASHES = ['', '#', '#/', '#/unknown', '#/login', '#/mode', '#/EDIT', '#/edit/extra', '#/constructor', '#/__proto__'];

describe('parseAdminHash: 規則1 未認証', () => {
  it.each(['', '#/progress', '#/edit', '#/import', '#/settings', '#/share', '#/events', '#/practice', '#/login', '#/mode', '#/unknown'])(
    'parseAdminHash_notLoggedIn_%j_returnsLoginForAnyMode',
    (hash) => {
      for (const mode of ['practice', 'match', 'unselected'] as const) {
        expect(parseAdminHash(hash, false, mode)).toBe('login');
      }
    },
  );
});

describe('parseAdminHash: 規則2 モード未確定', () => {
  it.each([
    ['#/progress', 'progress'],
    ['#/edit', 'edit'],
    ['#/import', 'import'],
    ['#/settings', 'settings'],
    ['#/share', 'share'],
    ['#/practice', 'practice'],
  ] as const)('parseAdminHash_unselectedKnownHash_%s_returns_%s', (hash, expected) => {
    expect(parseAdminHash(hash, true, 'unselected')).toBe(expected);
  });
  it.each(UNKNOWN_HASHES)('parseAdminHash_unselectedUnknownHash_%j_returnsProgress', (hash) => {
    expect(parseAdminHash(hash, true, 'unselected')).toBe('progress');
    expect(parseAdminHash(hash, true, 'unselected', 'share')).toBe('progress');
  });
});

describe('parseAdminHash: 規則3 練習モードは常に practice', () => {
  it.each([...TAB_HASHES, '#/events', '#/practice', ...UNKNOWN_HASHES])('parseAdminHash_practiceMode_%j_returnsPractice', (hash) => {
    expect(parseAdminHash(hash, true, 'practice')).toBe('practice');
    expect(parseAdminHash(hash, true, 'practice', 'edit')).toBe('practice');
  });
});

describe('parseAdminHash: 規則4 交流戦モード', () => {
  it.each([
    ['#/progress', 'progress'],
    ['#/edit', 'edit'],
    ['#/import', 'import'],
    ['#/settings', 'settings'],
    ['#/share', 'share'],
  ] as const)('parseAdminHash_matchModeKnownHash_%s_returns_%s_ignoringMatchScreen', (hash, expected) => {
    expect(parseAdminHash(hash, true, 'match')).toBe(expected);
    expect(parseAdminHash(hash, true, 'match', 'share')).toBe(expected);
  });
  it.each(['#/practice', '#/events', ...UNKNOWN_HASHES])('parseAdminHash_matchModeOppositeOrUnknownHash_%j_returnsMatchScreen', (hash) => {
    expect(parseAdminHash(hash, true, 'match')).toBe('progress');
    for (const screen of ADMIN_TAB_ROUTES) {
      expect(parseAdminHash(hash, true, 'match', screen)).toBe(screen);
    }
  });
  it('parseAdminHash_oldEventsHash_isNotEventsInAnyMode_AC053', () => {
    expect(parseAdminHash('#/events', true, 'match')).toBe('progress');
    for (const screen of ADMIN_TAB_ROUTES) {
      expect(parseAdminHash('#/events', true, 'match', screen)).toBe(screen);
    }
    expect(parseAdminHash('#/events', true, 'practice')).toBe('practice');
    expect(parseAdminHash('#/events', true, 'unselected')).toBe('progress');
    expect(parseAdminHash('#/events', true, 'unselected', 'share')).toBe('progress');
  });
  it('parseAdminHash_oldModeHash_isTreatedAsUnknown', () => {
    expect(parseAdminHash('#/mode', true, 'match', 'import')).toBe('import');
    expect(parseAdminHash('#/mode', true, 'practice')).toBe('practice');
    expect(isKnownAdminHash('#/mode')).toBe(false);
  });
});

describe('parseAdminHash: 表（ハッシュ×モード）の全組み合わせ', () => {
  const hashes = [...TAB_HASHES, '#/events', '#/practice', '#/mode', ''];
  const modes: readonly DisplayMode[] = ['practice', 'match', 'unselected'];
  it('parseAdminHash_allCombinations_neverReturnsModeOrLoginWhenLoggedIn', () => {
    for (const hash of hashes) {
      for (const mode of modes) {
        const route: AdminRoute = parseAdminHash(hash, true, mode);
        expect(route).not.toBe('login');
        expect(route as string).not.toBe('mode');
      }
    }
  });
});

describe('ADMIN_TAB_ROUTES', () => {
  it('ADMIN_TAB_ROUTES_listsFiveMatchTabsInDisplayOrder', () => {
    expect([...ADMIN_TAB_ROUTES]).toEqual(['progress', 'edit', 'import', 'settings', 'share']);
  });
  it('MatchScreenRoute_acceptsEveryTabRoute', () => {
    const screens: readonly MatchScreenRoute[] = ADMIN_TAB_ROUTES;
    expect(screens).toHaveLength(5);
  });
});

describe('hashOfRoute', () => {
  it.each([
    ['login', '#/login'],
    ['progress', '#/progress'],
    ['edit', '#/edit'],
    ['import', '#/import'],
    ['settings', '#/settings'],
    ['share', '#/share'],
    ['events', '#/events'],
    ['practice', '#/practice'],
  ] as const)('hashOfRoute_%s_returns_%s', (route, expected) => {
    expect(hashOfRoute(route)).toBe(expected);
  });
  it.each(['progress', 'edit', 'import', 'settings', 'share', 'practice'] as const)('hashOfRoute_%s_roundTripsThroughParse', (route) => {
    expect(isKnownAdminHash(hashOfRoute(route))).toBe(true);
    expect(parseAdminHash(hashOfRoute(route), true, 'unselected')).toBe(route);
  });
});

describe('isKnownAdminHash', () => {
  it.each([...TAB_HASHES, '#/practice'])('isKnownAdminHash_%s_returnsTrue', (hash) => {
    expect(isKnownAdminHash(hash)).toBe(true);
  });
  it.each(['', '#', '#/', '#/events', '#/login', '#/mode', '#/unknown', '#/PRACTICE', '#/practice/', '#practice', '#/constructor', '#/__proto__', '#/toString'])(
    'isKnownAdminHash_%j_returnsFalse',
    (hash) => {
      expect(isKnownAdminHash(hash)).toBe(false);
    },
  );
});
