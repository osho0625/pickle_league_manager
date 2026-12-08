import { describe, expect, it } from 'vitest';
import { buildPublicBaseUrl } from '@/presentation/dev/public-url';

describe('buildPublicBaseUrl', () => {
  const root = 'https://example.github.io/pickle_league_manager/';
  it.each([
    'https://example.github.io/pickle_league_manager/dev/',
    'https://example.github.io/pickle_league_manager/dev',
    'https://example.github.io/pickle_league_manager/dev/index.html',
    'https://example.github.io/pickle_league_manager/dev/?x=1#/y',
  ])('buildPublicBaseUrl_%s_returnsPublicRoot', (href) => {
    expect(buildPublicBaseUrl(href)).toBe(root);
  });
  it('buildPublicBaseUrl_invalidUrl_throwsTypeError', () => {
    expect(() => buildPublicBaseUrl('not a url')).toThrow(TypeError);
  });
});
