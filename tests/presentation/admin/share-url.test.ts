import { describe, expect, it } from 'vitest';
import { buildPublicViewerUrl } from '@/presentation/admin/share-url';

describe('buildPublicViewerUrl', () => {
  it.each([
    ['https://user.github.io/pickle_league_manager/admin/', 'https://user.github.io/pickle_league_manager/'],
    ['https://user.github.io/pickle_league_manager/admin/#/share', 'https://user.github.io/pickle_league_manager/'],
    ['https://user.github.io/pickle_league_manager/admin/?x=1#/edit', 'https://user.github.io/pickle_league_manager/'],
    ['https://user.github.io/pickle_league_manager/admin/index.html', 'https://user.github.io/pickle_league_manager/'],
    ['https://user.github.io/pickle_league_manager/admin/index.html#/share', 'https://user.github.io/pickle_league_manager/'],
    ['https://user.github.io/pickle_league_manager/admin', 'https://user.github.io/pickle_league_manager/'],
  ])('buildPublicViewerUrl_production_%s', (href, expected) => {
    expect(buildPublicViewerUrl(href)).toBe(expected);
  });

  it('buildPublicViewerUrl_localDevelopment_returnsRootWithSlash', () => {
    expect(buildPublicViewerUrl('http://localhost:5173/admin/')).toBe('http://localhost:5173/');
    expect(buildPublicViewerUrl('http://localhost:5173/pickle_league_manager/admin/#/share')).toBe('http://localhost:5173/pickle_league_manager/');
  });

  it('buildPublicViewerUrl_alwaysEndsWithSlash', () => {
    expect(buildPublicViewerUrl('https://example.com/app/admin')).toMatch(/\/$/);
  });

  it('buildPublicViewerUrl_adminOnlyAsPartOfOtherSegment_keepsThatSegment', () => {
    expect(buildPublicViewerUrl('https://example.com/superadmin/admin/')).toBe('https://example.com/superadmin/');
    expect(buildPublicViewerUrl('https://example.com/pickle_league_manager/')).toBe('https://example.com/pickle_league_manager/');
  });

  it('buildPublicViewerUrl_invalidUrl_throwsTypeError', () => {
    expect(() => buildPublicViewerUrl('not a url')).toThrow(TypeError);
  });
});
